// Timeline (spec §14): the two templates, editing them, and what comes next.
// Pure functions.
//
// state.timeline.weekday / .weekend is null while the suggested template is
// unchanged; the first edit stores a copy. Lists are always kept sorted.
// Minutes count from 04:00, so 00:00 sorts after 23:30 (an app day, §8.1).

import { DAY_START_HOUR } from './dates.js';

const DAY = 24 * 60;
const START = DAY_START_HOUR * 60;
const STEP = 5;
const EDGE = 30; // minutes before the first or after the last entry

export const isTime = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** '18:45' → minutes since 04:00. */
export function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours * 60 + minutes - START + DAY) % DAY;
}

export function toTime(minutes) {
  const m = (minutes + START) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export const minuteOf = (date) => (date.getHours() * 60 + date.getMinutes() - START + DAY) % DAY;

// Stable, so entries at the same time keep the order they were dragged into.
const sorted = (list) => [...list].sort((a, b) => toMinutes(a.time) - toMinutes(b.time));

export const entriesOf = (state, templates, kind) => state.timeline[kind] ?? sorted(templates[kind]);

/** The entries that count on a day of the week (0 = monday). */
export const entriesOn = (entries, dow) => entries.filter((e) => e.day === undefined || e.day === dow);

const write = (state, kind, list) => { state.timeline[kind] = sorted(list); };

export function addEntry(state, templates, kind, { time, label }) {
  const id = `own-${state.timeline.next}`;
  state.timeline.next += 1;
  write(state, kind, [...entriesOf(state, templates, kind), { id, time, label }]);
  return id;
}

export function editEntry(state, templates, kind, id, { time, label }) {
  write(state, kind, entriesOf(state, templates, kind).map((e) => (e.id === id ? { ...e, time, label } : e)));
}

export function deleteEntry(state, templates, kind, id) {
  write(state, kind, entriesOf(state, templates, kind).filter((e) => e.id !== id));
}

/**
 * Put an entry at `index` among the others (§14.2): its time becomes the
 * middle between its new neighbors, rounded to 5 min. Returns the new time.
 */
export function moveEntry(state, templates, kind, id, index) {
  const list = entriesOf(state, templates, kind);
  const entry = list.find((e) => e.id === id);
  const others = list.filter((e) => e.id !== id);
  const before = others[index - 1] && toMinutes(others[index - 1].time);
  const after = others[index] && toMinutes(others[index].time);
  let minutes;
  if (before === undefined && after === undefined) return entry.time;
  if (before === undefined) minutes = Math.max(0, after - EDGE);
  else if (after === undefined) minutes = Math.min(DAY - STEP, before + EDGE);
  else minutes = Math.round((before + after) / 2 / STEP) * STEP;
  // Rounding must never carry it past a neighbor.
  minutes = Math.min(after ?? DAY - 1, Math.max(before ?? 0, minutes));
  const moved = { ...entry, time: toTime(minutes) };
  write(state, kind, [...others.slice(0, index), moved, ...others.slice(index)]);
  return moved.time;
}

export function resetTimeline(state) {
  state.timeline.weekday = null;
  state.timeline.weekend = null;
}

// ---------- marks (cleared daily) ----------

export const isMarked = (state, id) => Boolean(state.checks.daily.timeline?.[id]);

export function toggleMark(state, id) {
  const marks = (state.checks.daily.timeline ??= {});
  if (marks[id]) delete marks[id];
  else marks[id] = true;
}

// ---------- now ----------

/** How many entries have started: the current-time line goes after them. */
export const startedCount = (entries, minute) => entries.filter((e) => toMinutes(e.time) <= minute).length;

// Things to do stay on `next up` after their time. Plain entries (school,
// sleep) just pass, and so does the optional snack.
const KEPT_LINKS = ['breakfast', 'lunch', 'smoothie', 'dinner', 'training', 'prep', 'shopping', 'weigh-in', 'recipe'];

export const isSkipped = (state, id) => Boolean(state.checks.daily.skipped?.[id]);
export function skipEntry(state, id) {
  (state.checks.daily.skipped ??= {})[id] = true;
}

/** Started entries that aren't finished: training first, then the newest. */
export const unfinishedEntries = (entries, minute, isDone) => entries
  .filter((e) => KEPT_LINKS.includes(e.link) && toMinutes(e.time) <= minute && !isDone(e))
  .reverse()
  .sort((a, b) => (b.link === 'training') - (a.link === 'training'));

/** The next entries after now that aren't done yet (§7.2). */
export const nextEntries = (entries, minute, isDone, count = 2) => entries
  .filter((e) => toMinutes(e.time) > minute && !isDone(e)).slice(0, count);
