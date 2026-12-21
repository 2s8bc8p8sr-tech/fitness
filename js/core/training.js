// Training engine (spec §11, §12): which session is on which day, what each
// session contains this week, swaps, equipment and unlocks. Pure functions.
//
// data = { exercises, programs, extras, runPlans }
//
// A planned session or run is identified by its origin: the day (0–6) the
// program puts it on. Moving it to another day keeps the origin, so its sets
// and done state move with it. checks.weekly holds:
//   moves: { origin: day }, sessions: { origin: true },
//   sets: { 'origin:session': { entryId: [1, 2] } }, warmUp: { same key: [ids] }
// checks.daily holds shortVersion (an origin) and exerciseSwaps.

import { toggleCell } from './cells.js';
import { planWeek, daysBetween } from './dates.js';
import { applyTop } from './progression.js';
import { plannedRun, runDetail } from './runs.js';

export const PHASE2_WEEK = 11;

export const getExercise = (data, id) => data.exercises.find((e) => e.id === id) ?? null;
export const getProgram = (data, id) => data.programs.find((p) => p.id === id) ?? null;
export function getSession(data, id) {
  for (const p of data.programs) {
    const s = p.sessions.find((x) => x.id === id);
    if (s) return s;
  }
  return null;
}

// ---------- equipment ----------

export function isOwned(state, data, id) {
  const item = data.extras.equipment.find((e) => e.id === id);
  if (!item) return false;
  return item.fixed ? true : !!(state.equipment.owned[id] ?? item.owned);
}

/** Equipment this exercise needs that isn't owned. */
export function missingEquipment(state, data, exercise) {
  return exercise.equipment.filter((id) => {
    if (isOwned(state, data, id)) return false;
    // The small dumbbell is optional where bodyweight works too.
    return !(id === 'dumbbell' && exercise.bodyweightFirst);
  });
}

/** `needs dumbbell handles`, or '' when everything is owned. */
export function needsText(state, data, exercise) {
  const names = missingEquipment(state, data, exercise)
    .map((id) => data.extras.equipment.find((e) => e.id === id)?.name ?? id);
  return names.length ? `needs ${names.join(' and ')}` : '';
}

// ---------- weekly schedule ----------

export const isUnlocked = (program, week) => week >= (program.unlockWeek ?? 1);

/** The chosen program, or the default while the chosen one is locked. */
export function activeProgram(state, data, week) {
  const chosen = getProgram(data, state.settings.program);
  return chosen && isUnlocked(chosen, week) ? chosen : data.programs[0];
}

/** What the program plans per day: an array of 7 items or null (rest). */
export function baseSchedule(program, week) {
  const days = Array(7).fill(null);
  const { lifts } = program;
  if (lifts.alternate) {
    // Odd weeks a/b/a, even weeks b/a/b.
    lifts.days.forEach((day, i) => {
      days[day] = { type: 'lift', session: lifts.alternate[(i + (week % 2 ? 0 : 1)) % 2] };
    });
  } else {
    for (const [day, session] of Object.entries(lifts.fixed)) days[day] = { type: 'lift', session };
  }
  for (const r of program.runs) {
    if (week >= (r.fromWeek ?? 1)) days[r.day] = { type: 'run', name: r.name ?? 'run', role: r.role, minutes: r.minutes, optional: !!r.optional };
  }
  return days;
}

/** The week with this week's moves and done states: 7 days, each { day, items }. */
export function weekSchedule(state, data, week) {
  const { moves = {}, sessions = {} } = state.checks.weekly;
  const days = Array.from({ length: 7 }, (_, day) => ({ day, items: [] }));
  baseSchedule(activeProgram(state, data, week), week).forEach((item, origin) => {
    if (!item) return;
    const day = moves[origin] ?? origin;
    const short = item.type === 'lift' && state.checks.daily.shortVersion === origin
      ? getSession(data, item.session).short : null;
    const session = short ?? item.session;
    days[day].items.push({
      ...item,
      session,
      origin,
      day,
      short: !!short,
      canShorten: item.type === 'lift' && !!getSession(data, item.session).short,
      moved: day !== origin,
      done: !!sessions[origin],
      name: item.type === 'lift' ? getSession(data, session).name : item.name,
    });
  });
  // Runs are filled in last: week 10 ends with a nonstop run, wherever the
  // week's last run was moved to.
  const runs = days.flatMap((d) => d.items).filter((i) => i.type === 'run');
  const last = runs.findLast((i) => !i.optional);
  for (const item of runs) {
    item.run = plannedRun(state, data.runPlans, week, item, item === last);
    item.name = item.run.name ?? item.name;
    item.detail = runDetail(item.run);
  }
  return days;
}

/** Find a planned item by its origin. */
export function findItem(state, data, week, origin) {
  return weekSchedule(state, data, week).flatMap((d) => d.items).find((i) => i.origin === origin) ?? null;
}

export function moveItem(state, origin, day) {
  const moves = (state.checks.weekly.moves ??= {});
  if (day === origin) delete moves[origin];
  else moves[origin] = day;
}

/** The newest session of this week whose day passed without it, or null. */
export const missedItem = (state, data, week, dow) => weekSchedule(state, data, week).slice(0, dow)
  .flatMap((d) => d.items).findLast((i) => !i.done && !i.optional) ?? null;

const ENOUGH = 2 / 3; // of a week's sessions, to move on

/**
 * The question after a week with too little training: { week, done, planned,
 * repeats }, or null. week is the plan week to go back to and repeats how many
 * to add for that. Weeks the app wasn't opened in count as missed.
 */
export function weekToRepeat(state, data, now) {
  const last = state.lastWeek;
  if (!last || daysBetween(state.plan.startDate, last.week) <= -7) return null;
  const planned = baseSchedule(activeProgram(state, data, last.plan), last.plan)
    .flatMap((item, origin) => (item && !item.optional ? [origin] : []));
  const done = planned.filter((origin) => last.sessions[origin]).length;
  const week = done / planned.length < ENOUGH ? last.plan : last.plan + 1;
  const repeats = planWeek(state.plan.startDate, now, state.plan.repeats) - week;
  return repeats > 0 ? { week, done, planned: planned.length, repeats } : null;
}

export function answerRepeat(state, repeats) {
  state.plan.repeats += repeats;
  state.lastWeek = null;
}

/** Rest-day suggestion: pull-up practice in weeks 1–4, then mobility (§7.2). */
export const restSuggestion = (week) => (week <= 4 ? 'pull-up practice' : 'mobility');

/** The last stage whose fromWeek has been reached. */
const stageFor = (stages, week) => stages.findLast((s) => week >= s.fromWeek) ?? stages[0];
export const pullUpStage = (data, week) => stageFor(data.extras.pullUpStages, week);
export const practiceText = (data, week) => stageFor(data.extras.practice, week).text;

// ---------- sessions ----------

/** 2 sets in weeks 1–2, 3 from week 3 (§11.1). */
export const setsForWeek = (week) => (week <= 2 ? 2 : 3);

const isTimed = (unit) => unit === 'seconds';

/**
 * A session with everything filled in for this week: pull-up stage, sets, and
 * swaps. Each entry: { id, exercise, default, reps, sets, minSets, note,
 * swapped: 'today' | 'always' | null, test, needs }.
 */
export function resolveSession(state, data, sessionId, week) {
  const session = getSession(data, sessionId);
  const { pullUpTest } = data.extras;
  const entries = [];

  if (session.pullUpTest && week >= pullUpTest.fromWeek) {
    const first = state.firstPullUp;
    entries.push({
      id: 'test',
      test: true,
      exercise: getExercise(data, pullUpTest.exercise),
      title: first ? 'pull-ups — as many as possible, 1–2 sets' : 'pull-up test — try one full pull-up, 1–2 attempts',
      reps: 'max',
      sets: pullUpTest.sets,
      minSets: 1,
      swapped: null,
      needs: needsText(state, data, getExercise(data, pullUpTest.exercise)),
    });
  }

  const today = state.checks.daily.exerciseSwaps?.[sessionId] ?? {};
  const always = state.exerciseSwaps[sessionId] ?? {};
  for (const e of session.entries) {
    const base = e.pullUps ? pullUpStage(data, week) : e;
    const original = getExercise(data, base.exercise);
    const picked = getExercise(data, today[e.id]) ?? getExercise(data, always[e.id]);
    const exercise = picked ?? original;
    // A swap keeps the program's reps, unless one is timed and the other counted.
    const reps = isTimed(exercise.unit) === isTimed(original.unit) ? base.reps : exercise.defaultReps;
    const sets = base.sets ?? setsForWeek(week);
    entries.push({
      id: e.id,
      exercise,
      default: original,
      reps,
      sets,
      minSets: sets,
      note: picked ? '' : base.note ?? '',
      swapped: !picked ? null : today[e.id] ? 'today' : 'always',
      needs: needsText(state, data, exercise),
    });
  }
  return { ...session, entries };
}

/** `3 × 8–12 per leg` · `3 × 30–45 s` · `3 × as many as possible` */
export function repsText(entry) {
  const { reps, sets, exercise } = entry;
  if (reps === 'max') return `${sets} × as many as possible`;
  const range = reps[0] === reps[1] ? `${reps[0]}` : `${reps[0]}–${reps[1]}`;
  const unit = isTimed(exercise.unit) ? ' s' : exercise.unit === 'reps' ? '' : ` ${exercise.unit}`;
  return `${sets} × ${range}${unit}${entry.note ? `, ${entry.note}` : ''}`;
}

/** `5 exercises · ≈ 50 min` */
export function sessionSummary(session) {
  const n = session.entries.filter((e) => !e.test).length;
  return `${n} exercises · ≈ ${session.minutes} min`;
}

// ---------- swaps (§12.3) ----------

/** Same pattern, owned equipment, not the current exercise. */
export function swapTargets(state, data, exercise) {
  return data.exercises.filter((e) => e.pattern === exercise.pattern && e.id !== exercise.id && !missingEquipment(state, data, e).length);
}

/** The easier or harder variation, or null when there is none or it's locked. */
export function variation(state, data, exercise, direction) {
  const target = getExercise(data, exercise[direction]);
  return target && !missingEquipment(state, data, target).length ? target : null;
}

export function swapExerciseToday(state, sessionId, entryId, exerciseId) {
  const swaps = (state.checks.daily.exerciseSwaps ??= {});
  (swaps[sessionId] ??= {})[entryId] = exerciseId;
}

export function swapExerciseAlways(state, sessionId, entryId, exerciseId) {
  (state.exerciseSwaps[sessionId] ??= {})[entryId] = exerciseId;
  delete state.checks.daily.exerciseSwaps?.[sessionId]?.[entryId];
}

export function resetExercise(state, sessionId, entryId) {
  delete state.exerciseSwaps[sessionId]?.[entryId];
  delete state.checks.daily.exerciseSwaps?.[sessionId]?.[entryId];
}

// ---------- doing a workout ----------

export const workoutKey = (origin, sessionId) => `${origin}:${sessionId}`;

export const setsDone = (state, key, entryId) => state.checks.weekly.sets?.[key]?.[entryId] ?? [];
export const warmUpDone = (state, key) => state.checks.weekly.warmUp?.[key] ?? [];

export function toggleSet(state, key, entryId, n) {
  const sets = ((state.checks.weekly.sets ??= {})[key] ??= {});
  sets[entryId] = toggleCell(sets[entryId] ?? [], n);
}

export function toggleWarmUp(state, key, id) {
  const all = (state.checks.weekly.warmUp ??= {});
  const done = all[key] ?? [];
  all[key] = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
}

/** Load changes earned in an earlier session take effect now (§11.6). */
export function startWorkout(state, session, day) {
  for (const e of session.entries) applyTop(state, e.exercise, day);
}

const countDone = (state, key, entry) => setsDone(state, key, entry.id).filter((n) => n <= entry.sets).length;

export function setsLeft(state, key, session) {
  return session.entries.some((e) => countDone(state, key, e) < e.minSets);
}

/**
 * Rest after tapping set n, in seconds, or 0. Circuits rest only when the
 * whole round is finished; nothing rests after the last set of the workout.
 */
export function restAfter(state, key, session, n) {
  if (session.entries.every((e) => countDone(state, key, e) >= e.sets)) return 0;
  if (session.circuit && !session.entries.every((e) => setsDone(state, key, e.id).includes(n))) return 0;
  return session.rest ?? state.settings.restTimer;
}

export function setItemDone(state, origin, done) {
  const sessions = (state.checks.weekly.sessions ??= {});
  if (done) sessions[origin] = true;
  else delete sessions[origin];
}

// ---------- mobility (§12.4) ----------

/** The timed list, one interval per move and side: { exercise, side, seconds, note }. */
export function mobilityIntervals(data) {
  return data.extras.mobility.flatMap((m) => {
    const exercise = getExercise(data, m.exercise);
    const sides = m.perSide ? ['left', 'right'] : [''];
    return sides.map((side) => ({ exercise, side, seconds: m.seconds, note: m.note ?? '' }));
  });
}
