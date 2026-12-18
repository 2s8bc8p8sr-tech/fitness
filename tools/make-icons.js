// Generates the home-screen icons (spec §21.5) with no dependencies:
// raw RGB pixels → PNG chunks, compressed with node:zlib.
// The design: the light theme's panel background with a centered rounded
// rectangle in the details color, like a selected toolbar cell.
//
// node tools/make-icons.js

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BACKGROUND = [0xff, 0xff, 0xff]; // light panel background #FFFFFF
const DETAILS = [0x3a, 0x3a, 0x3a];    // light details #3A3A3A

const OUT = fileURLToPath(new URL('../icons/', import.meta.url));

// CRC-32 as PNG requires (polynomial 0xEDB88320).
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** Is point (x, y) inside a rounded rectangle? */
function inRoundedRect(x, y, left, top, w, h, r) {
  if (x < left || x > left + w || y < top || y > top + h) return false;
  const cx = Math.min(Math.max(x, left + r), left + w - r);
  const cy = Math.min(Math.max(y, top + r), top + h - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function makeIcon(size) {
  const w = size * 0.58;
  const h = size * 0.34;
  const r = h * 0.18;
  const left = (size - w) / 2;
  const top = (size - h) / 2;
  const SS = 4; // 4×4 supersampling for smooth edges

  const raw = Buffer.alloc(size * (1 + size * 3));
  let o = 0;
  for (let y = 0; y < size; y++) {
    raw[o++] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      let hits = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          if (inRoundedRect(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS, left, top, w, h, r)) hits++;
        }
      }
      const a = hits / (SS * SS);
      for (let c = 0; c < 3; c++) raw[o++] = Math.round(BACKGROUND[c] * (1 - a) + DETAILS[c] * a);
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;  // bit depth
  header[9] = 2;  // color type: RGB (no alpha; iOS rounds the corners itself)
  header[10] = 0; header[11] = 0; header[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT, { recursive: true });
for (const [name, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
  writeFileSync(OUT + name, makeIcon(size));
  console.log(`icons/${name} (${size} × ${size})`);
}
