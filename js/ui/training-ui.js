// Training views shared by today and train: the card for today's session, run
// or rest day, and the `move to…` menu. The logic lives in js/core/training.js.

import { h, card } from './dom.js';
import { appDay, dayIndex, planWeek, WEEKDAYS } from '../core/dates.js';
import {
  weekSchedule, resolveSession, sessionSummary, setItemDone, moveItem, restSuggestion, practiceText,
  workoutKey, missedItem,
} from '../core/training.js';
import { openMenu } from './components/menu.js';
import { createDone } from './components/cells.js';
import { onLongPress } from './components/longpress.js';
import { dayKind } from '../core/food.js';
import { TRAINING } from './content.js';
import { openWorkout } from './screens/workout.js';
import { openMobility } from './screens/mobility.js';
import { openRun, hasSavedRun } from './screens/run.js';
import { MSG, NOTICE } from './strings.js';

/** The app day, its weekday (0 = monday) and the plan week. */
export function trainingNow(state, now = new Date()) {
  const day = appDay(now);
  return { day, dow: dayIndex(day), week: planWeek(state.plan.startDate, now, state.plan.repeats) };
}

export function itemDetail(state, item, week) {
  if (item.type === 'lift') return sessionSummary(resolveSession(state, TRAINING, item.session, week));
  return [item.detail, item.optional ? 'optional' : ''].filter(Boolean).join(' · ');
}

/** Long press on a planned item: `move to…` another day of this week (§11.1). */
export function openMoveMenu(ctx, origin, { x, y }) {
  const { store } = ctx;
  const { week, dow } = trainingNow(store.get());
  const item = weekSchedule(store.get(), TRAINING, week).flatMap((d) => d.items).find((i) => i.origin === origin);
  if (!item) return;
  const move = (day) => {
    store.update((s) => moveItem(s, origin, day));
    ctx.message(MSG.moved(WEEKDAYS[day]));
  };
  const pickDay = () => {
    const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => d >= dow && d !== item.day);
    if (!days.length) { ctx.message(MSG.noDaysLeft); return; }
    openMenu({ x, y, items: days.map((d) => ({ label: WEEKDAYS[d], detail: d === dow ? 'today' : '', onSelect: () => move(d) })) });
  };
  openMenu({
    x, y,
    items: [
      { label: 'move to…', onSelect: pickDay },
      ...(item.moved ? ['separator', { label: `back to ${WEEKDAYS[origin]}`, onSelect: () => move(origin) }] : []),
    ],
  });
}

/** Attach the move menu to every [data-origin] row inside el. */
export function attachMoveMenu(ctx, el) {
  onLongPress(el, ({ x, y, target }) => {
    const origin = target.closest?.('[data-origin]')?.dataset.origin;
    if (origin !== undefined) openMoveMenu(ctx, Number(origin), { x, y });
  });
}

/** The `training today` card (§7.2, §7.4). Returns { el, update }. */
export function createTrainingToday(ctx, heading) {
  const { store } = ctx;
  const list = h('div.list');
  const el = card(heading, list);
  attachMoveMenu(ctx, el);

  const button = (cls, label, onclick) => h(`button.btn${cls}`, { type: 'button', onclick }, label);

  function doneButton(item) {
    const done = createDone({
      label: item.done ? 'done' : 'mark as done',
      onToggle: () => {
        store.update((s) => setItemDone(s, item.origin, !item.done));
        if (!item.done) ctx.message(MSG.runDone);
      },
    });
    done.update(item.done);
    return done.el;
  }

  function liftRow(state, item, week) {
    const started = Object.values(state.checks.weekly.sets?.[workoutKey(item.origin, item.session)] ?? {}).some((sets) => sets.length);
    const open = () => openWorkout(ctx, item.origin);
    const short = createDone({
      label: 'short version',
      onToggle: () => store.update((s) => {
        if (item.short) delete s.checks.daily.shortVersion;
        else s.checks.daily.shortVersion = item.origin;
      }),
    });
    short.update(item.short);
    return h('div.item', { 'data-origin': String(item.origin) },
      h('span', {}, item.name, h('span.meta', {}, itemDetail(state, item, week))),
      item.done ? h('div.btn-row', {}, button('', 'open', open), doneButton(item))
        : button('.primary', started ? 'continue' : 'start', open),
      item.canShorten && !item.done ? h('div.btn-row.wide', {}, short.el) : null);
  }

  function runRow(state, item, week) {
    const notes = [itemDetail(state, item, week), item.run.note, item.run.fast ? '' : NOTICE.pace,
      dayKind(state, appDay(new Date())) === 'weekday' ? NOTICE.reflective : ''].filter(Boolean); // weekday evenings are dark in winter (§13.7)
    return h('div.item', { 'data-origin': String(item.origin) },
      h('span', {}, item.name, item.done ? null : notes.map((n) => h('span.meta', {}, n))),
      item.done ? doneButton(item)
        : button('.primary', hasSavedRun(state, item.origin) ? 'continue' : 'start', () => openRun(ctx, item.origin)),
      item.done ? null : h('div.btn-row.wide', {}, doneButton(item)));
  }

  const mobilityRow = (state) => h('div.item', {},
    h('span', {}, 'mobility', h('span.meta', {}, state.checks.daily.mobility ? 'done today' : '≈ 10 min · timed stretches')),
    button(state.checks.daily.mobility ? '' : '.outline', state.checks.daily.mobility ? 'again' : 'start', () => openMobility(ctx)));

  function update(state) {
    const { dow, week } = trainingNow(state);
    const { items } = weekSchedule(state, TRAINING, week)[dow];
    const rows = [];
    for (const item of items) {
      if (item.type === 'lift') { rows.push(liftRow(state, item, week)); continue; }
      rows.push(runRow(state, item, week));
    }
    if (!items.length) {
      const suggestion = restSuggestion(week);
      rows.push(h('div.item', {}, h('span', {}, `rest day — ${suggestion}`,
        suggestion === 'mobility' ? null : h('span.meta', {}, practiceText(TRAINING, week)))));
    }
    const missed = missedItem(state, TRAINING, week, dow);
    if (missed) {
      rows.push(h('div.item', { 'data-origin': String(missed.origin) },
        h('span', {}, `missed — ${missed.name}`, h('span.meta', {}, `planned for ${WEEKDAYS[missed.day]}`)),
        button('.outline', 'move to today', () => { store.update((s) => moveItem(s, missed.origin, dow)); ctx.message(MSG.moved('today')); })));
    }
    // Mobility is suggested on rest days and after runs (§12.4).
    if (!items.length || items.some((i) => i.type === 'run' && i.done)) rows.push(mobilityRow(state));
    list.replaceChildren(...rows);
  }

  return { el, update };
}
