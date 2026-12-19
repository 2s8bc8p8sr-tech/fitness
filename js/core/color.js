// Readable colors (spec §24, milestone 7: contrast in every preset), using the
// WCAG contrast ratio. Pure functions on '#RRGGBB'.

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance(hex) {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 1 (the same color) to 21 (black on white). */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export const mix = (a, b, t) => `#${channels(a).map((v, i) => Math.round(v + (channels(b)[i] - v) * t)
  .toString(16).padStart(2, '0')).join('')}`.toUpperCase();

/**
 * `color`, moved toward `text` only as far as needed to read on `background`.
 * Custom colors may never get there; then it ends at the text color.
 */
export function readable(color, text, background, min = 4.5) {
  for (let step = 0; step <= 20; step++) {
    const c = mix(color, text, step / 20);
    if (contrast(c, background) >= min) return c;
  }
  return text;
}

/** White on a colored button, or near-black where white is too faint. */
export const onColor = (fill) => (contrast('#FFFFFF', fill) >= 3 ? '#FFFFFF' : '#111111');
