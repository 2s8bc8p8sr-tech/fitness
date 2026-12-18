// Segmented row (spec §6.5) and the base of the navigation toolbar (§6.2):
// buttons 2 px apart and one details-colored highlight that slides between
// them while the labels crossfade.

import { h } from '../dom.js';

/**
 * options: [{ value, label, locked?: bool }]
 * onChange(value) runs for unlocked options; onLocked(option) for locked ones.
 * equal: every button as wide as the widest label (toolbar).
 * onReselect(value) runs when the selected option is tapped again.
 */
export function createSegmented({ options, value, onChange, onLocked, onReselect, wrap = false, equal = false, label }) {
  const el = h('div.seg', { role: 'radiogroup', 'aria-label': label });
  if (wrap) el.classList.add('wrap');
  const hl = h('div.seg-hl.no-anim', { 'aria-hidden': 'true' });
  el.append(hl);

  let current = value;
  let opts = [];
  let buttons = [];
  let disabled = false;
  let placed = false;

  function build(list) {
    opts = list.map((o) => ({ ...o }));
    for (const b of buttons) b.remove();
    buttons = opts.map((o) => {
      const b = h('button.seg-btn', { type: 'button', role: 'radio' }, h('span', {}, o.label));
      b.addEventListener('click', () => {
        if (disabled) return;
        if (o.locked) { onLocked?.(o); return; }
        if (o.value === current) { onReselect?.(o.value); return; }
        setValue(o.value);
        onChange?.(o.value);
      });
      el.append(b);
      return b;
    });
    paint();
    layout(false);
  }

  function paint() {
    buttons.forEach((b, i) => {
      const on = opts[i].value === current;
      b.classList.toggle('selected', on);
      b.classList.toggle('locked', !!opts[i].locked);
      b.setAttribute('aria-checked', String(on));
      b.setAttribute('aria-disabled', String(disabled || !!opts[i].locked));
    });
    el.classList.toggle('disabled', disabled);
  }

  /** Measure and place the highlight. Skipped while hidden (display: none). */
  function layout(animate = true) {
    if (!el.isConnected || el.offsetParent === null) { placed = false; return; }
    if (equal) {
      // Equal cells: the widest label plus padding, never narrower than tall.
      // On narrow screens the side padding shrinks (down to 4 px) so the bar fits.
      const labels = buttons.map((b) => b.firstChild.getBoundingClientRect().width);
      const widest = Math.max(0, ...labels);
      const unit = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1;
      const tall = buttons[0]?.offsetHeight || 44 * unit;
      const room = (window.innerWidth - 2 * 12 * unit - 4) / Math.max(1, buttons.length);
      const pad = Math.max(4 * unit, Math.min(10 * unit, (room - widest) / 2));
      el.style.setProperty('--cell-w', `${Math.ceil(Math.max(widest + 2 * pad, tall))}px`);
    }
    const i = opts.findIndex((o) => o.value === current);
    const b = buttons[i];
    hl.style.opacity = b ? '1' : '0';
    if (!b) return;
    if (!animate || !placed) hl.classList.add('no-anim');
    hl.style.width = `${b.offsetWidth}px`;
    hl.style.height = `${b.offsetHeight}px`;
    hl.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`;
    if (hl.classList.contains('no-anim')) {
      void hl.offsetWidth; // commit the jump before turning transitions back on
      hl.classList.remove('no-anim');
    }
    placed = true;
  }

  function setValue(v) {
    if (v === current) return;
    current = v;
    paint();
    layout(true);
  }

  function setLocked(fn) {
    let changed = false;
    opts.forEach((o) => {
      const locked = !!fn(o);
      if (locked !== !!o.locked) { o.locked = locked; changed = true; }
    });
    if (changed) paint();
  }

  function setDisabled(on) {
    if (on === disabled) return;
    disabled = on;
    paint();
  }

  // Re-place when sizes change (ui scale, first time shown, rotation).
  const ro = new ResizeObserver(() => layout(placed));
  ro.observe(el);

  build(options);

  return {
    el,
    get value() { return current; },
    setValue,
    setOptions: build,
    setLocked,
    setDisabled,
    layout,
  };
}
