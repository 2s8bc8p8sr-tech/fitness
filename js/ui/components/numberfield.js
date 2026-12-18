// Number field (spec §6.11): a right-aligned field with − and + beside it.
// Tap: one step. Hold: repeats after 400 ms, then every 80 ms. Typing is
// allowed; values clamp to the range.

import { h } from '../dom.js';

const HOLD_DELAY = 400;
const HOLD_EVERY = 80;

export function createNumberField({ value, min, max, step = 1, format, onChange, label }) {
  const decimals = (String(step).split('.')[1] ?? '').length;
  const show = format ?? ((v) => v.toFixed(decimals));
  let current = value;
  let disabled = false;

  const minus = h('button.btn.small', { type: 'button', 'aria-label': `decrease ${label ?? ''}`.trim() }, '−');
  const plus = h('button.btn.small', { type: 'button', 'aria-label': `increase ${label ?? ''}`.trim() }, '+');
  const input = h('input.input', {
    type: 'text',
    inputMode: decimals ? 'decimal' : 'numeric',
    enterKeyHint: 'done',
    'aria-label': label,
    autocomplete: 'off',
  });
  const el = h('div.numfield', {}, minus, input, plus);

  const clamp = (v) => Math.min(max, Math.max(min, v));
  const round = (v) => Number(v.toFixed(decimals));

  function commit(v) {
    const next = round(clamp(v));
    input.value = show(next);
    if (next === current) return;
    current = next;
    onChange?.(next);
  }

  function nudge(dir) {
    // Snap to the step grid, then move one step.
    const snapped = min + Math.round((current - min) / step) * step;
    commit(snapped + dir * step);
  }

  function holdable(btn, dir) {
    let delay = null;
    let repeat = null;
    const stop = () => { clearTimeout(delay); clearInterval(repeat); delay = repeat = null; };
    btn.addEventListener('pointerdown', (e) => {
      if (disabled || e.button > 0) return;
      stop();
      nudge(dir);
      delay = setTimeout(() => { repeat = setInterval(() => nudge(dir), HOLD_EVERY); }, HOLD_DELAY);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(type, stop);
    // Keyboard and screen-reader activation (detail 0) still steps once.
    btn.addEventListener('click', (e) => { if (e.detail === 0 && !disabled) nudge(dir); });
  }

  holdable(minus, -1);
  holdable(plus, 1);

  input.addEventListener('focus', () => input.select());
  input.addEventListener('change', () => {
    const typed = Number(input.value.replace(',', '.').replace(/[^\d.\-]/g, ''));
    if (input.value.trim() === '' || Number.isNaN(typed)) input.value = show(current);
    else commit(typed);
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });

  function setValue(v) {
    current = v;
    if (document.activeElement !== input) input.value = show(v);
  }

  function setDisabled(on) {
    disabled = on;
    minus.disabled = on;
    plus.disabled = on;
    input.disabled = on;
  }

  setValue(value);
  return { el, setValue, setDisabled };
}
