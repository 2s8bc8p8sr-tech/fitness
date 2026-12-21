// Done states (spec §6.7): done buttons, set cells and counters.
// A done item uses the selected button style; tapping again reverts it.

import { h } from '../dom.js';

/** A done button: selected style when done. onToggle() flips it. */
export function createDone({ label, onToggle }) {
  const el = h('button.btn.done', { type: 'button', 'aria-pressed': 'false' }, label);
  el.addEventListener('click', () => onToggle?.());
  return {
    el,
    update(done) {
      el.classList.toggle('selected', !!done);
      el.setAttribute('aria-pressed', String(!!done));
    },
  };
}

/**
 * A row of numbered cells, at least 44 px each.
 * isFilled(n) and isDim(n) decide each cell's look; onTap(n) handles taps.
 * Dim cells (warm-up sets) are shown but don't take taps.
 */
export function createCells({ count, labels, onTap, label }) {
  const el = h('div.cells', { role: 'group', 'aria-label': label });
  let cells = [];

  function build(n) {
    el.replaceChildren();
    cells = Array.from({ length: n }, (_, i) => {
      const num = i + 1;
      const cell = h('button.btn.cell', { type: 'button' }, labels?.[i] ?? String(num));
      cell.addEventListener('click', () => { if (!cell.classList.contains('dim')) onTap?.(num); });
      el.append(cell);
      return cell;
    });
  }

  build(count);

  return {
    el,
    setLabel(n, text) { if (cells[n - 1].textContent !== text) cells[n - 1].textContent = text; },
    setCount(n) { if (n !== cells.length) build(n); },
    update(isFilled, isDim = () => false) {
      cells.forEach((cell, i) => {
        const filled = !!isFilled(i + 1);
        const dim = !!isDim(i + 1);
        cell.classList.toggle('selected', filled);
        cell.classList.toggle('dim', dim);
        cell.setAttribute('aria-pressed', String(filled));
        cell.setAttribute('aria-disabled', String(dim));
      });
    },
  };
}
