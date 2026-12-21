// train (spec §7.4): today, program, library and equipment.

import { h, card } from '../dom.js';
import { WEEKDAYS } from '../../core/dates.js';
import { weekSchedule, isUnlocked, activeProgram, isOwned } from '../../core/training.js';
import { EXTRA_PLATES, kgText } from '../../core/progression.js';
import { activeRunPlan, chooseRunPlan } from '../../core/runs.js';
import { createTabbedSection } from './tabbed.js';
import { createSegmented } from '../components/segmented.js';
import { createNumberField } from '../components/numberfield.js';
import { TRAINING, PATTERNS } from '../content.js';
import { createTrainingToday, trainingNow, itemDetail, attachMoveMenu } from '../training-ui.js';
import { exerciseRow } from './exercise.js';
import { MSG, CONFIRM } from '../strings.js';

/** The week as rows: `mon — strength a — done`. Long press moves an item. */
function createWeekList(ctx, { details }) {
  const el = h('div.list');
  attachMoveMenu(ctx, el);
  function update(state) {
    const { dow, week } = trainingNow(state);
    el.replaceChildren(...weekSchedule(state, TRAINING, week).flatMap(({ day, items }) => {
      const name = WEEKDAYS[day];
      const today = day === dow ? 'today' : '';
      if (!items.length) return [h('div.item', {}, h('span', {}, `${name} — rest`, today ? h('span.meta', {}, today) : null))];
      return items.map((i) => {
        const meta = [today, details ? itemDetail(state, i, week) : '', i.moved ? `moved from ${WEEKDAYS[i.origin]}` : ''].filter(Boolean).join(' · ');
        return h('div.item', { 'data-origin': String(i.origin) },
          h('span', {}, `${name} — ${i.name}`, meta ? h('span.meta', {}, meta) : null),
          i.done ? h('span.text-primary', {}, 'done') : null);
      });
    }));
  }
  return { el, update };
}

function createTodayPane(ctx) {
  const today = createTrainingToday(ctx, 'training today');
  const week = createWeekList(ctx, { details: false });
  return {
    els: [today.el, card('this week', week.el, h('p.secondary', {}, 'long press a session to move it'))],
    update(state) { today.update(state); week.update(state); },
  };
}

function createProgramPane(ctx) {
  const { store } = ctx;
  const weekText = h('span');
  const repeat = h('button.btn', { type: 'button' }, 'repeat this week');
  repeat.addEventListener('click', async () => {
    if (!(await ctx.confirm(CONFIRM.repeatWeek))) return;
    store.update((s) => { s.plan.repeatNext = true; });
    ctx.message(MSG.weekRepeated);
  });

  const picker = (label, plans, onChange) => createSegmented({
    options: plans.map((p) => ({ value: p.id, label: p.name })), value: plans[0].id, wrap: true, label, onChange,
    onLocked: () => ctx.message(MSG.locked),
  });
  const program = picker('program', TRAINING.programs, (v) => {
    store.update((s) => { s.settings.program = v; });
    ctx.message(MSG.programChanged);
  });
  const runPlan = picker('run plan', TRAINING.runPlans, (v) => store.update((s) => chooseRunPlan(s, v, trainingNow(s).week)));
  const desc = h('p.secondary');
  const schedule = createWeekList(ctx, { details: true });

  return {
    els: [
      card('plan week', h('div.card-head', {}, weekText, repeat)),
      card('program', program.el, desc),
      card('run plan', runPlan.el),
      card('weekly schedule', schedule.el, h('p.secondary', {}, 'long press a day to move it — this week only')),
    ],
    update(state) {
      const { week } = trainingNow(state);
      weekText.textContent = `week ${week}${state.plan.repeatNext ? ' · again next week' : ''}`;
      const locked = (plans) => (o) => !isUnlocked(plans.find((p) => p.id === o.value), week);
      program.setLocked(locked(TRAINING.programs));
      runPlan.setLocked(locked(TRAINING.runPlans));
      program.setValue(activeProgram(state, TRAINING, week).id);
      runPlan.setValue(activeRunPlan(state, TRAINING.runPlans, week).id);
      desc.textContent = activeProgram(state, TRAINING, week).desc;
      schedule.update(state);
    },
  };
}

function createLibraryPane(ctx) {
  const lists = PATTERNS.map((pattern) => ({
    list: h('div.list'),
    pattern,
    exercises: TRAINING.exercises.filter((e) => e.pattern === pattern),
  }));
  let shown = '';
  return {
    els: lists.map((l) => card(l.pattern, l.list)),
    update(state) {
      // Rows only depend on what's owned.
      const owned = JSON.stringify(state.equipment.owned);
      if (owned === shown) return;
      shown = owned;
      for (const l of lists) l.list.replaceChildren(...l.exercises.map((e) => exerciseRow(ctx, state, e)));
    },
  };
}

function createEquipmentPane(ctx) {
  const { store } = ctx;
  const rows = TRAINING.extras.equipment.map((item) => {
    const control = h('span.switch', { role: 'switch', 'aria-label': item.name, 'aria-disabled': String(!!item.fixed) });
    const el = h('div.row.row-tap', {}, h('div.row-label', {}, item.name), control);
    if (item.detail) el.append(h('div.row-desc', {}, item.detail));
    if (item.fixed) el.classList.add('disabled');
    else el.addEventListener('click', () => store.update((s) => { s.equipment.owned[item.id] = !isOwned(s, TRAINING, item.id); }));
    return { item, el, control };
  });
  const plates = EXTRA_PLATES.map((size) => {
    const field = createNumberField({
      value: 0, min: 0, max: 6, label: `extra pairs of ${kgText(size)} kg plates`,
      onChange: (v) => store.update((s) => { s.equipment.plates[size] = v; }),
    });
    return { size, field, el: h('div.item', {}, h('span', {}, `${kgText(size)} kg`), field.el) };
  });
  return {
    els: [
      card('equipment', h('div.settings-group', {}, rows.map((r) => r.el))),
      card('more 1-inch plates — pairs', h('p.secondary', {}, 'extra pairs on top of the ones that came with the barbell'), h('div.list', {}, plates.map((p) => p.el))),
    ],
    update(state) {
      for (const r of rows) {
        const on = isOwned(state, TRAINING, r.item.id);
        r.control.classList.toggle('on', on);
        r.control.setAttribute('aria-checked', String(on));
      }
      for (const p of plates) p.field.setValue(state.equipment.plates[p.size] ?? 0);
    },
  };
}

export function createTrain(ctx) {
  const section = createTabbedSection('train', ['today', 'program', 'library', 'equipment']);
  const panes = {
    today: createTodayPane(ctx),
    program: createProgramPane(ctx),
    library: createLibraryPane(ctx),
    equipment: createEquipmentPane(ctx),
  };
  for (const [tab, pane] of Object.entries(panes)) section.panes[tab].append(...pane.els);
  return {
    ...section,
    update(state) { for (const pane of Object.values(panes)) pane.update(state); },
  };
}
