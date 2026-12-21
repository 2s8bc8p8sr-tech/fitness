// What a timeline entry shows and opens today, and the `next up` card (spec
// §7.2, §14). The templates and their editing live in js/core/timeline.js.

import { h, card } from './dom.js';
import { WEEKDAYS, weekKey } from '../core/dates.js';
import { entriesOf, entriesOn, isMarked, toggleMark, minuteOf, nextEntries, unfinishedEntries, isSkipped, skipEntry } from '../core/timeline.js';
import { MEAL_SLOTS, OPTIONAL_SLOTS, dayKind, mealToday, isMade, getRecipe } from '../core/food.js';
import { weekSchedule, restSuggestion } from '../core/training.js';
import { weighedThisWeek } from '../core/health.js';
import { timelines } from '../data/timelines.js';
import { FOOD, TRAINING } from './content.js';
import { onMinute } from './clock.js';
import { trainingNow } from './training-ui.js';
import { toggleMade } from './food-ui.js';
import { MSG } from './strings.js';
import { openRecipe } from './screens/recipe.js';
import { openCook } from './screens/cook.js';
import { openWorkout } from './screens/workout.js';
import { openMobility } from './screens/mobility.js';
import { openRun } from './screens/run.js';

/**
 * Today's view of an entry: { text, meta, done, open, action }.
 * text names the content for `next up` (`strength b`), open() is what a tap
 * does, action is the button of `next up`. done: the linked thing is done.
 * finish: how `next up` marks it, or null when only doing it does.
 */
export function describe(ctx, state, entry) {
  const { day, dow, week } = trainingNow(state);
  const info = { text: entry.label, meta: '', done: false, open: null, action: null,
    finish: () => ctx.store.update((s) => toggleMark(s, entry.id)) };
  const go = (section, tab) => () => ctx.navigate(section, tab);

  if (MEAL_SLOTS.includes(entry.link)) {
    const slot = entry.link;
    const meal = mealToday(state, FOOD, slot, day);
    info.done = isMade(state, day, slot);
    info.finish = () => toggleMade(ctx, slot);
    if (!meal) return info;
    const { id, name } = meal.recipe;
    info.meta = name + (OPTIONAL_SLOTS.includes(slot) ? ' · optional' : '');
    info.open = () => openRecipe(ctx, id, { slot });
    info.action = meal.status === 'ready'
      ? { label: 'cook', run: () => openCook(ctx, { kind: 'recipe', id, slot }) }
      : { label: 'open recipe', run: info.open };
  } else if (entry.link === 'training') {
    const { items } = weekSchedule(state, TRAINING, week)[dow];
    const left = items.filter((i) => !i.done);
    info.finish = null;
    info.open = go('train', 'today');
    if (!items.length) {
      info.meta = `rest day — ${restSuggestion(week)}`;
      info.text = info.meta;
      info.done = Boolean(state.checks.daily.mobility);
      info.action = { label: 'start mobility', run: () => openMobility(ctx) };
      return info;
    }
    info.meta = items.map((i) => i.name + (i.type === 'run' && dayKind(state, day) === 'weekend' ? ', in daylight' : '')).join(' + ');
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
    info.done = (state.components ?? []).some((b) => b.prepDate === day);
    info.open = go('food', 'prep');
    info.action = { label: 'open prep', run: info.open };
  } else if (entry.link === 'shopping') {
    info.open = go('food', 'shopping');
    info.action = { label: 'open list', run: info.open };
  } else if (entry.link === 'weigh-in') {
    info.done = weighedThisWeek(state, weekKey(new Date()));
    info.finish = null;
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

const MAX_UNFINISHED = 2;

/**
 * The `next up` card: what should have happened by now stays on top until it's
 * done or skipped, then comes what's next.
 */
export function createNextUp(ctx) {
  const { store } = ctx;
  const list = h('div.list');
  const more = h('p.secondary');
  const el = card('next up', list, more);
  let shown = '';

  function pick(state) {
    const { day, dow, week } = trainingNow(state);
    const entries = entriesOn(entriesOf(state, timelines, dayKind(state, day)), dow);
    const minute = minuteOf(new Date());
    const settled = (e) => isMarked(state, e.id) || isSkipped(state, e.id) || describe(ctx, state, e).done;
    // On a rest day the training entry is only a suggestion.
    const rest = !weekSchedule(state, TRAINING, week)[dow].items.length;
    const unfinished = unfinishedEntries(entries, minute, (e) => settled(e) || (rest && e.link === 'training'));
    return { unfinished, next: nextEntries(entries, minute, settled, unfinished.length ? 1 : 2) };
  }
  const idsOf = ({ unfinished, next }) => [...unfinished, '|', ...next].map((e) => e.id ?? e).join();

  const actionButton = (action) => h('button.btn.primary', { type: 'button', onclick: action.run }, action.label);

  function unfinishedRow(state, entry) {
    const { text, meta, action, finish } = describe(ctx, state, entry);
    const skip = () => { store.update((s) => skipEntry(s, entry.id)); ctx.message(MSG.skipped); };
    return h('div.item', {},
      h('span', {}, `unfinished — ${entry.time} ${text}`, meta && meta !== text ? h('span.meta', {}, meta) : null),
      h('div.btn-row.wide', {},
        action ? actionButton(action) : null,
        finish ? h('button.btn.outline', { type: 'button', onclick: finish, 'aria-label': `done — ${text}` }, 'done') : null,
        h('button.btn', { type: 'button', onclick: skip, 'aria-label': `skip — ${text}` }, 'skip')));
  }

  function nextRow(state, entry, label, withAction) {
    const { text, meta, action } = describe(ctx, state, entry);
    return h('div.item', {},
      h('span', {}, `${label} — ${entry.time} ${text}`, meta && meta !== text ? h('span.meta', {}, meta) : null),
      withAction && action ? actionButton(action) : null);
  }

  function update(state) {
    const { unfinished, next } = pick(state);
    shown = idsOf({ unfinished, next });
    el.hidden = !unfinished.length && !next.length;
    const hiddenCount = unfinished.length - MAX_UNFINISHED;
    more.hidden = hiddenCount <= 0;
    more.textContent = `${hiddenCount} more unfinished`;
    list.replaceChildren(
      ...unfinished.slice(0, MAX_UNFINISHED).map((e) => unfinishedRow(state, e)),
      ...next.map((e, i) => nextRow(state, e, i ? 'then' : 'next', !i && !unfinished.length)));
  }

  // Only redraw when the clock moved on to another entry.
  onMinute(() => {
    if (el.offsetParent === null && !el.hidden) return;
    const state = store.get();
    if (idsOf(pick(state)) !== shown) update(state);
  });

  return { el, update };
}
