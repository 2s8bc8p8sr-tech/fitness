// Exercise panels: the library card (spec §7.4), the plate calculator (§11.7)
// and the long-press swap menu used in a workout (§12.3).

import { h } from '../dom.js';
import { openSheet } from '../components/sheet.js';
import { openMenu } from '../components/menu.js';
import { createNumberField } from '../components/numberfield.js';
import {
  getExercise, needsText, swapTargets, variation, swapExerciseToday, swapExerciseAlways, resetExercise,
} from '../../core/training.js';
import {
  barbellLoads, plateCalc, plateText, loadAbove, loadBelow, kgText, setLoad, BAR_KG,
} from '../../core/progression.js';
import { TRAINING } from '../content.js';
import { MSG } from '../strings.js';

const equipmentName = (id) => TRAINING.extras.equipment.find((e) => e.id === id)?.name ?? id;

/** A library row: name, muscles, and what it needs when it's locked. */
export function exerciseRow(ctx, state, exercise, prefix = '') {
  const needs = needsText(state, TRAINING, exercise);
  return h('button.row-tap', { type: 'button', 'data-exercise': exercise.id, onclick: () => openExercise(ctx, exercise.id) },
    h('span', { className: needs ? 'text-secondary' : '' }, `${prefix}${exercise.name}`,
      h('span.meta', {}, needs || exercise.muscles.join(' · '))));
}

export function openExercise(ctx, id) {
  const exercise = getExercise(TRAINING, id);
  if (!exercise) return null;
  const state = ctx.store.get();
  const [low, high] = exercise.defaultReps;
  const unit = exercise.unit === 'seconds' ? ' s' : exercise.unit === 'reps' ? ' reps' : ` reps ${exercise.unit}`;
  const needs = needsText(state, TRAINING, exercise);
  const variations = ['easier', 'harder']
    .map((dir) => [dir, getExercise(TRAINING, exercise[dir])])
    .filter(([, e]) => e);
  return openSheet({
    title: exercise.name,
    body: [
      needs ? h('p.text-destructive', {}, needs) : null,
      h('p.secondary', {}, `${exercise.pattern} · ${low}–${high}${unit}`),
      h('h3.sub-heading', {}, 'cues'),
      h('ul.steps-list', {}, exercise.cues.map((c) => h('li', {}, c))),
      h('h3.sub-heading', {}, 'muscles'),
      h('p', {}, exercise.muscles.join(' · ')),
      h('h3.sub-heading', {}, 'equipment'),
      h('p', {}, exercise.equipment.map(equipmentName).join(' · ')),
      variations.length ? h('h3.sub-heading', {}, 'variations') : null,
      variations.length ? h('div.list', {}, variations.map(([dir, e]) => exerciseRow(ctx, state, e, `${dir} — `))) : null,
    ].filter(Boolean),
  });
}

/** Plate calculator. `use` sets the exercise's load to the shown weight. */
export function openPlates(ctx, exercise, startKg) {
  const { store } = ctx;
  const equipment = store.get().equipment;
  const loads = barbellLoads(equipment);
  let target = startKg;

  const field = createNumberField({
    value: target, min: BAR_KG, max: loads.at(-1), step: 0.25, format: kgText, label: 'target weight in kg',
    next: (v, dir) => (dir > 0 ? loadAbove(loads, v) : loadBelow(loads, v)),
    onChange: (v) => { target = v; render(); },
  });
  const result = h('p.plate-result');
  const near = h('div.btn-row');
  const use = h('button.btn.primary', { type: 'button' });

  function render() {
    const calc = plateCalc(target, equipment);
    result.textContent = calc.exact ? plateText(calc.perSide) : `${kgText(target)} kg can\u2019t be made — nearest:`;
    near.replaceChildren(...(calc.exact ? [] : [calc.below, calc.above].filter((l) => l !== null))
      .map((l) => h('button.btn.outline', { type: 'button', onclick: () => { target = l; field.setValue(l); render(); } }, `${kgText(l)} kg`)));
    near.hidden = !near.childElementCount;
    use.textContent = `use ${kgText(target)} kg`;
    use.disabled = !calc.exact;
  }

  const sheet = openSheet({
    title: `plates — ${exercise.name}`,
    body: [
      h('div.item', {}, h('span', {}, 'target', h('span.meta', {}, 'kg, bar included')), field.el),
      result, near,
      h('p.secondary', {}, `you can make ${loads.map(kgText).join(' · ')} kg`),
    ],
    foot: [h('span.grow'), use],
  });
  use.addEventListener('click', () => { store.update((s) => setLoad(s, exercise, target)); sheet.close(); });
  render();
  return sheet;
}

/** Long press on an exercise in a workout (§12.3). */
export function openExerciseMenu(ctx, session, entry, { x, y }) {
  const { store } = ctx;
  if (entry.test) {
    if (!store.get().firstPullUp) return;
    openMenu({ x, y, items: [{ label: 'undo first pull-up', onSelect: () => store.update((s) => { s.firstPullUp = false; }) }] });
    return;
  }
  const pick = (apply) => {
    const targets = swapTargets(store.get(), TRAINING, entry.exercise);
    if (!targets.length) { ctx.message(MSG.noSwaps); return; }
    openMenu({
      x, y,
      items: targets.map((e) => ({ label: e.name, detail: e.muscles.join(' · '), onSelect: () => store.update((s) => apply(s, session.id, entry.id, e.id)) })),
    });
  };
  const vary = (dir) => {
    const target = variation(store.get(), TRAINING, entry.exercise, dir);
    return { label: dir, detail: target?.name ?? 'none', disabled: !target, onSelect: () => store.update((s) => swapExerciseAlways(s, session.id, entry.id, target.id)) };
  };
  openMenu({
    x, y,
    items: [
      { label: 'swap today', onSelect: () => pick(swapExerciseToday) },
      { label: 'swap always', onSelect: () => pick(swapExerciseAlways) },
      vary('easier'),
      vary('harder'),
      'separator',
      { label: 'reset to default', disabled: !entry.swapped, onSelect: () => store.update((s) => resetExercise(s, session.id, entry.id)) },
    ],
  });
}
