import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrast, readable, onColor, mix } from '../js/core/color.js';
import { PRESETS, TEXT_CONTRAST } from '../js/ui/theme.js';

test('contrast ratio', () => {
  assert.equal(Math.round(contrast('#000000', '#FFFFFF')), 21);
  assert.equal(contrast('#123456', '#123456'), 1);
});

test('a color that already reads well stays as it is', () => {
  assert.equal(readable('#3A3A3A', '#000000', '#FFFFFF'), '#3A3A3A');
});

for (const [name, c] of Object.entries(PRESETS)) {
  test(`text contrast in ${name}`, () => {
    // also on a card tinted 8 % by the day-progress color
    for (const bg of [c.panel, c.bg, mix(c.panel, c.primary, 0.08)]) {
      assert.ok(contrast(c.text, bg) >= 7, 'text');
      for (const key of ['disabled', 'primary', 'destructive']) {
        assert.ok(contrast(readable(c[key], c.text, c.panel, TEXT_CONTRAST), bg) >= 4.5, key);
      }
    }
    assert.ok(contrast(c.panel, c.details) >= 4.5, 'selected buttons');
    for (const key of ['primary', 'destructive']) assert.ok(contrast(onColor(c[key]), c[key]) >= 3, `on ${key}`);
  });
}
