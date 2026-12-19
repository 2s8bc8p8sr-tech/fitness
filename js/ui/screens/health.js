// health (spec §7.6, §15): habits, the weekly weigh-in and short guidance.

import { h, card } from '../dom.js';
import { createNumberField } from '../components/numberfield.js';
import { createHabits } from '../health-ui.js';
import { weekKey } from '../../core/dates.js';
import { saveWeight, weighInResult, weighedThisWeek } from '../../core/health.js';
import { MSG } from '../strings.js';

const FIRST_VALUE = 60; // where − and + start while the field is empty

const GUIDANCE = [
  'sleep 8+ h on school nights',
  'use whole milk',
  'eat carbs around training',
  'have fruit and vegetables every day',
  'creatine 3–5 g a day — optional, well studied for strength',
];

export function createHealth(ctx) {
  const habits = createHabits(ctx, 'habits', { details: true });
  const weighIn = createWeighIn(ctx);
  const guidance = card('guidance', h('div.list', {}, GUIDANCE.map((text) => h('div.item', {}, text))));
  const el = h('div', { 'aria-label': 'health' }, habits.el, weighIn.el, guidance);
  return { el, update(state) { habits.update(state); weighIn.update(state); } };
}

function createWeighIn(ctx) {
  const { store } = ctx;
  let draft = null; // typed but not saved yet
  const kg = (v) => `${v.toFixed(1)} kg`;

  const field = createNumberField({
    value: null, min: 30, max: 250, step: 0.1, label: 'weight in kg',
    format: (v) => (v === null ? '' : v.toFixed(1)),
    next: (v, dir) => (v === null ? FIRST_VALUE : v + dir * 0.1),
    onChange: (v) => { draft = v; save.disabled = false; },
  });
  const save = h('button.btn.primary', { type: 'button' }, 'save');
  const values = h('p');
  const result = h('p');
  const el = card('weigh-in',
    h('p.secondary', {}, 'sunday morning, before eating'),
    h('div.item', {}, h('span', {}, 'weight in kg'), h('div.btn-row', {}, field.el, save)),
    values, result);

  save.addEventListener('click', () => {
    if (draft === null) return;
    const kilos = draft;
    const first = store.get().weighIn.thisWeek === null;
    draft = null;
    store.update((s) => saveWeight(s, kilos, weekKey(new Date())));
    ctx.message(first ? MSG.firstWeighIn : MSG.weighedIn);
  });

  function update(state) {
    const w = state.weighIn;
    const current = weighedThisWeek(state, weekKey(new Date()));
    if (draft === null) field.setValue(w.thisWeek);
    save.disabled = draft === null;
    values.hidden = w.thisWeek === null;
    result.hidden = w.thisWeek === null;
    if (w.thisWeek === null) return;
    values.textContent = [
      w.lastWeek === null ? '' : `${current && w.weeksBetween === 1 ? 'last week' : 'before'} ${kg(w.lastWeek)}`,
      `${current ? 'this week' : 'last weigh-in'} ${kg(w.thisWeek)}`,
    ].filter(Boolean).join(' · ');
    const { change, text } = weighInResult(state);
    result.textContent = [change, text].filter(Boolean).join(' — ');
  }

  return { el, update };
}
