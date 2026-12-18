// Context menu (spec §6.9): opens at the touch point, flipped or clamped to
// stay 12 px inside the screen, with the popup motion. Tapping outside closes
// it without doing anything.
//
// items: [{ label, detail?, onSelect, destructive?, disabled? } | 'separator']
// detail: a second line in secondary text (e.g. a recipe's availability).

import { h } from '../dom.js';
import { popIn, popOut } from '../motion.js';

let closeCurrent = null;

export function openMenu({ x, y, items }) {
  closeCurrent?.();
  const layer = document.getElementById('layer');
  const catcher = h('div.menu-catcher');
  const panel = h('div.panel.menu', { role: 'menu' });

  for (const item of items) {
    if (item === 'separator') { panel.append(h('div.menu-sep', { role: 'separator' })); continue; }
    const row = h('button.menu-row', { type: 'button', role: 'menuitem', disabled: !!item.disabled },
      item.label, item.detail ? h('span.meta', {}, item.detail) : null);
    if (item.destructive) row.classList.add('destructive');
    row.addEventListener('click', () => { close(); item.onSelect?.(); });
    panel.append(row);
  }

  // Tap outside: close, and don't let the tap reach what's underneath.
  // The catcher stays until the click ends, so the tap never lands below.
  catcher.addEventListener('click', () => close());
  catcher.addEventListener('contextmenu', (e) => e.preventDefault());
  layer.append(catcher, panel);

  // Place at the finger; flip left / up when it would leave the screen.
  const unit = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1;
  const m = 12 * unit;
  const w = panel.offsetWidth;
  const hgt = panel.offsetHeight;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let left = x;
  let top = y;
  let ox = 'left';
  let oy = 'top';
  if (left + w > vw - m) { left = x - w; ox = 'right'; }
  if (top + hgt > vh - m) { top = y - hgt; oy = 'bottom'; }
  left = Math.min(Math.max(left, m), vw - m - w);
  top = Math.min(Math.max(top, m), vh - m - hgt);
  panel.style.left = `${Math.round(left)}px`;
  panel.style.top = `${Math.round(top)}px`;
  popIn(panel, `${ox} ${oy}`);

  let closed = false;
  async function close() {
    if (closed) return;
    closed = true;
    if (closeCurrent === close) closeCurrent = null;
    catcher.remove();
    panel.style.pointerEvents = 'none';
    await popOut(panel);
    panel.remove();
  }
  closeCurrent = close;
  return close;
}
