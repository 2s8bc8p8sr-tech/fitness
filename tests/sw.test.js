// The service worker's cache list must match the app files exactly, or the
// installed app breaks offline (a file missing) or fails to install (a file
// listed that doesn't exist).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

function listed() {
  const src = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const block = src.match(/const ASSETS = \[([\s\S]*?)\];/)[1];
  return [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const full = join(dir, d.name);
    return d.isDirectory() ? walk(full) : [relative(ROOT, full).split(sep).join('/')];
  });
}

test('every app file is cached by the service worker', () => {
  const assets = new Set(listed());
  const appFiles = ['index.html', 'manifest.webmanifest', ...['css', 'js', 'icons'].flatMap((d) => walk(join(ROOT, d)))];
  for (const file of appFiles) assert.ok(assets.has(file), `${file} is missing from ASSETS in sw.js`);
});

test('every cached file exists', () => {
  for (const file of listed()) {
    if (file === './') continue;
    assert.ok(existsSync(join(ROOT, file)), `sw.js lists ${file}, which doesn't exist`);
  }
});

test('the cache version is set', () => {
  assert.match(readFileSync(join(ROOT, 'sw.js'), 'utf8'), /const CACHE_VERSION = '[^']+';/);
});
