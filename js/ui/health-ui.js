// The habit list, shared by health and today (spec §15.1). Each habit is a
// done button; water is a row of eight glasses. Hidden habits (settings →
// sections) are left out.

import { h, card } from './dom.js';
import { HABITS } from '../core/state.js';
import { GLASSES, tapWater, waterCount, toggleHabit, habitDone } from '../core/health.js';
import { createDone, createCells } from './components/cells.js';
import { HABIT_LABELS } from './strings.js';

/** details: also show the description under each habit. */
export function createHabits(ctx, heading, { details = false } = {}) {
  const { store } = ctx;

  const rows = HABITS.map((id) => {
    const [label, desc] = HABIT_LABELS[id];
    if (id === 'water') {
      const count = h('span.text-secondary');
      const cells = createCells({ count: GLASSES, label: 'glasses of water', onTap: (n) => store.update((s) => tapWater(s, n)) });
      cells.el.classList.add('glasses');
      const el = h('div.habit', {}, h('div.section-head', {}, h('span', {}, label), count), cells.el);
      return { id, el, update(state) {
        const n = waterCount(state);
        count.textContent = `${n} of ${GLASSES}`;
        cells.update((i) => i <= n);
      } };
    }
    const done = createDone({ label, onToggle: () => store.update((s) => toggleHabit(s, id)) });
    const el = details ? h('div.habit', {}, done.el, h('p.secondary', {}, desc)) : done.el;
    return { id, el, update: (state) => done.update(habitDone(state, id)) };
  });

  const el = card(heading, h(details ? 'div.habits' : 'div.btn-row', {}, rows.map((r) => r.el)));

  function update(state) {
    for (const r of rows) {
      r.el.hidden = state.settings.habits[r.id] === false;
      r.update(state);
    }
    el.hidden = rows.every((r) => r.el.hidden);
  }

  return { el, update };
}
