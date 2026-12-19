// What a timeline entry shows and opens today, and the `next up` card (spec
// §7.2, §14). The templates and their editing live in js/core/timeline.js.

import { h, card } from './dom.js';
import { WEEKDAYS, isWeekend } from '../core/dates.js';
import { entriesOf, entriesOn, isMarked, minuteOf, nextEntries } from '../core/timeline.js';
import { MEAL_SLOTS, mealFor, isMade, getRecipe } from '../core/food.js';
import { weekSchedule, restSuggestion } from '../core/training.js';
import { weighedThisWeek } from '../core/health.js';
import { weekKey } from '../core/dates.js';
import { timelines } from '../data/timelines.js';
import { FOOD, TRAINING } from './content.js';
import { trainingNow } from './training-ui.js';
import { openRecipe } from './screens/recipe.js';
import { openCook } from './screens/cook.js';
import { openWorkout } from './screens/workout.js';
import { openMobility } from './screens/mobility.js';
import { openRun } from './screens/run.js';

export const kindOf = (day) => (isWeekend(day) ? 'weekend' : 'weekday');

/**
 * Today's view of an entry: { text, meta, done, open, action }.
 * text names the content for `next up` (`strength b`), open() is what a tap
 * does, action is the button of `next up`. done: the linked thing is done.
 */
export function describe(ctx, state, entry) {
  const { day, dow, week } = trainingNow(state);
  const info = { text: entry.label, meta: '', done: false, open: null, action: null };
  const go = (section, tab) => () => ctx.navigate(section, tab);

  if (MEAL_SLOTS.includes(entry.link)) {
    const slot = entry.link;
    const meal = mealFor(state, FOOD, slot, day);
    info.done = isMade(state, day, slot);
    if (!meal) return info;
    const { id, name } = meal.recipe;
    info.meta = name;
    info.open = () => openRecipe(ctx, id, { slot });
    info.action = meal.status === 'ready'
      ? { label: 'cook', run: () => openCook(ctx, { kind: 'recipe', id, slot }) }
      : { label: 'open recipe', run: info.open };
  } else if (entry.link === 'training') {
    const { items } = weekSchedule(state, TRAINING, week)[dow];
    const left = items.filter((i) => !i.done);
    info.open = go('train', 'today');
    if (!items.length) {
      info.meta = `rest day — ${restSuggestion(week)}`;
      info.text = info.meta;
      info.done = Boolean(state.checks.daily.mobility);
      info.action = { label: 'start mobility', run: () => openMobility(ctx) };
      return info;
    }
    info.meta = items.map((i) => i.name + (i.type === 'run' && dow >= 5 ? ', in daylight' : '')).join(' + ');
    info.done = !left.length;
    if (!left.length) return info;
    const [item] = left;
    info.text = left.map((i) => i.name).join(' + ');
    info.action = item.type === 'lift'
      ? { label: 'start workout', run: () => openWorkout(ctx, item.origin) }
      : { label: 'start run', run: () => openRun(ctx, item.origin) };
    // A tap opens the session; a run only starts from a start button.
    if (item.type === 'lift') info.open = info.action.run;
  } else if (entry.link === 'prep') {
    info.open = go('food', 'prep');
    info.action = { label: 'open prep', run: info.open };
  } else if (entry.link === 'shopping') {
    info.open = go('food', 'shopping');
    info.action = { label: 'open list', run: info.open };
  } else if (entry.link === 'weigh-in') {
    info.done = weighedThisWeek(state, weekKey(new Date()));
    info.open = go('health');
    info.action = { label: 'weigh in', run: info.open };
  } else if (entry.link === 'recipe' && getRecipe(FOOD, entry.recipe)) {
    info.open = () => openRecipe(ctx, entry.recipe);
    info.action = { label: 'open recipe', run: info.open };
  }
  return info;
}

/** `sunday only` for entries that belong to one day. */
export const dayNote = (entry) => (entry.day === undefined ? '' : `${{ 5: 'saturday', 6: 'sunday' }[entry.day] ?? WEEKDAYS[entry.day]} only`);

/** Run fn now and then while the app is visible, for things that follow the clock. */
export function onClock(fn) {
  setInterval(() => { if (document.visibilityState === 'visible') fn(); }, 15_000);
}

/** The `next up` card: the next entry with its button, and the one after it. */
export function createNextUp(ctx) {
  const { store } = ctx;
  const list = h('div.list');
  const el = card('next up', list);
  let shown = '';

  function next(state) {
    const { day, dow } = trainingNow(state);
    const entries = entriesOn(entriesOf(state, timelines, kindOf(day)), dow);
    return nextEntries(entries, minuteOf(new Date()), (e) => isMarked(state, e.id) || describe(ctx, state, e).done);
  }

  function update(state) {
    const entries = next(state);
    shown = entries.map((e) => e.id).join();
    el.hidden = !entries.length;
    list.replaceChildren(...entries.map((entry, i) => {
      const { text, meta, action } = describe(ctx, state, entry);
      return h('div.item', {},
        h('span', {}, `${i ? 'then' : 'next'} — ${entry.time} ${text}`, meta && meta !== text ? h('span.meta', {}, meta) : null),
        !i && action ? h('button.btn.primary', { type: 'button', onclick: action.run }, action.label) : null);
    }));
  }

  // Only redraw when the clock moved on to another entry.
  onClock(() => { if (el.offsetParent !== null || el.hidden) { const state = store.get(); if (next(state).map((e) => e.id).join() !== shown) update(state); } });

  return { el, update };
}
