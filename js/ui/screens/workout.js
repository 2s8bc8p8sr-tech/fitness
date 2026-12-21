// Workout screen (spec §12.5): the warm-up list, one card per exercise with
// its load, hint, cues and set cells, and a floating rest bar. Everything is
// saved as it's tapped, so closing the panel or reloading loses nothing. The
// screen stays awake while it's open.

import { h, card } from '../dom.js';
import { openSheet } from '../components/sheet.js';
import { onLongPress } from '../components/longpress.js';
import { createCells, createDone } from '../components/cells.js';
import { createNumberField } from '../components/numberfield.js';
import { appDay, planWeek } from '../../core/dates.js';
import {
  findItem, resolveSession, repsText, workoutKey, setsDone, toggleSet, warmUpDone, toggleWarmUp,
  startWorkout, setsLeft, restAfter, setItemDone, variation,
} from '../../core/training.js';
import {
  possibleLoads, loadOf, setLoad, loadAbove, loadBelow, nearestLoad, plateCalc, plateText, warmUpSets,
  progressHint, kgText,
} from '../../core/progression.js';
import { sessionId, repsNow, startReps, saveReps, beforeText } from '../../core/reps.js';
import { startTimer, addTime, remaining, formatClock } from '../../core/timers.js';
import { onTick, REST_ID } from '../timers.js';
import { unlock } from '../audio.js';
import { keepAwake } from '../wakelock.js';
import { TRAINING } from '../content.js';
import { MSG, CONFIRM } from '../strings.js';
import { openPlates, openExerciseMenu } from './exercise.js';

let open = null;

/** Open the session planned from `origin` (0 = monday … 6 = sunday). */
export function openWorkout(ctx, origin) {
  if (open) return open;
  const { store } = ctx;
  unlock();
  const now = new Date();
  const week = planWeek(store.get().plan.startDate, now, store.get().plan.repeats);
  const item = findItem(store.get(), TRAINING, week, origin);
  if (!item || item.type !== 'lift') return null;

  const key = workoutKey(origin, item.session);
  const resolve = (state) => resolveSession(state, TRAINING, item.session, week);
  store.update((s) => startWorkout(s, resolve(s), appDay(now)));

  const body = h('div.workout');
  const restText = h('span.rest-text');
  const skip = h('button.btn', { type: 'button' }, 'skip');
  const more = h('button.btn', { type: 'button' }, '+30 s');
  const restBar = h('div.panel.rest-bar', { role: 'timer', hidden: true }, restText, skip, more);
  const finishBtn = h('button.btn.primary', { type: 'button' }, 'finish');

  const release = keepAwake();
  const sheet = openSheet({
    title: item.name,
    body: [body],
    foot: [h('span.grow'), finishBtn],
    dismissable: false,
    onClose: () => { open = null; release(); unsubscribe(); untick(); detach(); },
  });
  sheet.panel.append(restBar);

  // ---------- rest timer ----------

  const restTimer = () => (store.get().timers ?? []).find((t) => t.id === REST_ID);
  function renderRest(at = Date.now()) {
    const t = restTimer();
    restBar.hidden = !t;
    body.classList.toggle('resting', !!t);
    if (t) restText.textContent = `rest — ${formatClock(remaining(t, at))}`;
  }
  const clearRest = (s) => { s.timers = (s.timers ?? []).filter((t) => t.id !== REST_ID); };
  skip.addEventListener('click', () => store.update(clearRest));
  more.addEventListener('click', () => {
    const at = Date.now();
    store.update((s) => { s.timers = s.timers.map((t) => (t.id === REST_ID ? addTime(t, 30_000, at) : t)); });
  });

  // ---------- sets ----------

  const lastSet = {}; // entry id → the set its reps field edits
  const repsId = () => sessionId(store.get(), key);

  function tapSet(entry, n) {
    unlock();
    const adding = !setsDone(store.get(), key, entry.id).includes(n);
    lastSet[entry.id] = adding ? n : setsDone(store.get(), key, entry.id).findLast((x) => x !== n);
    store.update((s) => {
      toggleSet(s, key, entry.id, n);
      const id = sessionId(s, key);
      saveReps(s, entry, id, n, adding ? startReps(s, entry, id, n) : null, appDay(new Date()));
      if (!adding) return;
      const seconds = restAfter(s, key, resolve(s), n);
      if (seconds) s.timers = startTimer(s.timers ?? [], { id: REST_ID, label: 'rest', seconds }, Date.now());
      else if (!setsLeft(s, key, resolve(s))) clearRest(s);
    });
  }

  function hintFor(state, entry) {
    const harder = variation(state, TRAINING, entry.exercise, 'harder');
    return progressHint(state, entry.exercise, entry.reps === 'max' ? 0 : entry.reps[1], harder?.name);
  }

  // ---------- cards ----------

  const expanded = new Set(); // entries whose cues are open
  let updaters = [];
  let built = '';

  function warmUpCard(session) {
    const first = session.entries.find((e) => !e.test) ?? session.entries[0];
    const items = [...TRAINING.extras.warmUp, { id: 'light', text: `${first.exercise.name} — one light set` }];
    const buttons = items.map((w) => ({ id: w.id, done: createDone({ label: w.text, onToggle: () => store.update((s) => toggleWarmUp(s, key, w.id)) }) }));
    updaters.push((state) => { const done = warmUpDone(state, key); for (const b of buttons) b.done.update(done.includes(b.id)); });
    return card('warm-up — 5 min', h('div.warm-up', {}, buttons.map((b) => b.done.el)));
  }

  function loadRow(state, entry) {
    const { exercise } = entry;
    const loads = possibleLoads(exercise, state.equipment);
    if (!loads.length) return null;
    const barbell = exercise.loadType === 'barbell';
    const label = h('span.meta');
    let control;
    let setValue = () => {};
    if (loads.length === 1) {
      control = h('span', {}, `${kgText(loads[0])} kg`);
    } else {
      const field = createNumberField({
        value: loadOf(state, exercise), min: loads[0], max: Math.max(loads.at(-1), loadOf(state, exercise)), step: 0.25,
        format: kgText, label: `${exercise.name} load in kg`,
        next: (v, dir) => (dir > 0 ? loadAbove(loads, v) : loadBelow(loads, v)),
        // Any barbell weight can be typed (the plates line says what's possible);
        // dumbbells snap to one you own.
        onChange: (v) => {
          const kg = barbell ? v : nearestLoad(loads, v);
          store.update((s) => setLoad(s, exercise, kg));
          if (kg !== v) setTimeout(() => field.setValue(kg));
        },
      });
      setValue = field.setValue;
      control = h('div.load-controls', {}, field.el,
        barbell ? h('button.btn.outline', { type: 'button', onclick: () => openPlates(ctx, exercise, loadOf(store.get(), exercise)) }, 'plates') : null);
    }
    updaters.push((s) => {
      const kg = loadOf(s, exercise);
      setValue(kg);
      if (barbell) {
        const calc = plateCalc(kg, s.equipment);
        label.textContent = calc.exact ? plateText(calc.perSide)
          : `can\u2019t be made — nearest ${[calc.below, calc.above].filter((l) => l !== null).map(kgText).join(' / ')} kg`;
      } else label.textContent = kg === 0 ? 'bodyweight' : '';
    });
    return h('div.item.load-row', {}, h('span', {}, 'load, kg', label), control);
  }

  function entryCard(state, entry) {
    const { exercise } = entry;
    const swapped = { today: ' · swapped today', always: ' · swapped' }[entry.swapped] ?? '';
    const warm = warmUpSets(exercise, loadOf(state, exercise) ?? 0, state.equipment);
    const cells = createCells({
      count: warm.length + entry.sets,
      labels: [...warm.map((w) => `${kgText(w.kg)} kg × ${w.reps}`), ...Array.from({ length: entry.sets }, (_, i) => String(i + 1))],
      label: `${exercise.name} sets`,
      onTap: (n) => tapSet(entry, n - warm.length),
    });
    const hint = h('p.secondary');
    const before = h('p.secondary');
    const unit = exercise.unit === 'reps' ? 'reps' : exercise.unit === 'seconds' ? 'seconds' : `reps ${exercise.unit}`;
    const repsLabel = h('span');
    const field = createNumberField({
      value: 0, min: 0, max: 300, label: `${exercise.name} ${unit}`,
      onChange: (v) => store.update((s) => saveReps(s, entry, sessionId(s, key), lastSet[entry.id], v, appDay(new Date()))),
    });
    const repsRow = h('div.item', { hidden: true }, repsLabel, field.el);
    const cues = h('button.cues', { type: 'button' }, exercise.cues.join(' '));
    const showCues = () => {
      cues.classList.toggle('open', expanded.has(entry.id));
      cues.setAttribute('aria-expanded', String(expanded.has(entry.id)));
    };
    cues.addEventListener('click', () => {
      if (!expanded.delete(entry.id)) expanded.add(entry.id);
      showCues();
    });
    showCues();
    updaters.push((s) => {
      const done = setsDone(s, key, entry.id);
      cells.update((n) => done.includes(n - warm.length), (n) => n <= warm.length);
      const now = repsNow(s, exercise.id, repsId());
      for (let n = 1; n <= entry.sets; n++) cells.setLabel(warm.length + n, String((done.includes(n) ? now[n - 1] : null) ?? n));
      before.textContent = beforeText(s, entry, repsId());
      before.hidden = !before.textContent;
      const n = done.includes(lastSet[entry.id]) ? lastSet[entry.id] : done.at(-1);
      lastSet[entry.id] = n;
      repsRow.hidden = !n || (now[n - 1] ?? null) === null;
      if (!repsRow.hidden) { repsLabel.textContent = `set ${n} — ${unit}`; field.setValue(now[n - 1]); }
      hint.textContent = entry.test ? '' : hintFor(s, entry);
      hint.hidden = !hint.textContent;
    });
    const firstBtn = entry.test && !state.firstPullUp ? h('button.btn.outline', {
      type: 'button',
      onclick: () => { store.update((s) => { s.firstPullUp = true; }); ctx.message(MSG.firstPullUp); },
    }, 'first pull-up done') : null;
    const el = h('section.card', { 'data-entry': entry.id },
      h('div', {}, h('h2.entry-name', {}, entry.title ?? exercise.name),
        entry.test ? null : h('span.secondary', {}, `${repsText(entry)}${swapped}`)),
      entry.needs ? h('p.text-destructive', {}, entry.needs) : null,
      loadRow(state, entry), hint, cues, before, cells.el, repsRow, firstBtn);
    return el;
  }

  function render(state = store.get()) {
    const session = resolve(state);
    // Rebuild only when the list itself changes (a swap, new warm-up sets, the
    // first pull-up, equipment); sets and loads update in place.
    // Entries hold this week's reps and sets, so those are part of it too.
    const shape = JSON.stringify([state.firstPullUp, state.equipment, session.entries.map((e) =>
      [e.id, e.exercise.id, e.swapped, e.sets, e.reps, warmUpSets(e.exercise, loadOf(state, e.exercise) ?? 0, state.equipment)])]);
    if (shape !== built) {
      built = shape;
      updaters = [];
      body.replaceChildren(
        warmUpCard(session),
        session.circuit ? h('p.secondary', {}, `one set of each, then rest ${session.rest} s — 3 rounds`) : '',
        ...session.entries.map((e) => entryCard(state, e)));
    }
    for (const fn of updaters) fn(state);
    renderRest();
  }

  const detach = onLongPress(body, ({ x, y, target }) => {
    if (target.closest?.('.load-controls')) return;
    const id = target.closest?.('[data-entry]')?.dataset.entry;
    const session = resolve(store.get());
    const entry = session.entries.find((e) => e.id === id);
    if (entry) openExerciseMenu(ctx, session, entry, { x, y });
  });

  finishBtn.addEventListener('click', async () => {
    if (setsLeft(store.get(), key, resolve(store.get())) && !(await ctx.confirm(CONFIRM.finishSetsLeft))) return;
    store.update((s) => { setItemDone(s, origin, true); clearRest(s); });
    ctx.message(MSG.workoutDone);
    sheet.close();
  });

  const unsubscribe = store.subscribe((state) => { if (!sheet.closed) render(state); });
  const untick = onTick(renderRest);
  render();
  open = sheet;
  return sheet;
}
