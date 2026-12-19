// Runs (spec §13): which run the plan has for a day, its intervals, and the
// cues along the way. The position itself comes from timestamps, see
// intervals.js. Pure functions.

import { elapsed, positionAt, totalMs } from './intervals.js';

export const LATE_PLAN_WEEK = 11; // base and 5k goal unlock after week 10
const WALK_SECONDS = 5 * 60; // warm-up and cool-down
const ABANDONED_MS = 30 * 60_000;

export function activeRunPlan(state, plans, week) {
  const chosen = plans.find((p) => p.id === state.settings.runPlan);
  return chosen && week >= (chosen.unlockWeek ?? 1) ? chosen : plans[0];
}

/** Choosing a plan also remembers the week, so base and 5k start at their week 1. */
export function chooseRunPlan(state, id, week) {
  state.settings.runPlan = id;
  state.plan.runPlanWeek = week;
}

const steadyName = { easy: 'easy run', quality: 'easy run', long: 'long run' };

/**
 * The run for a slot of the week. slot: { role, minutes? }, isLast: the last
 * run of the week. Returns { name?, run | fast…, note }. name is left out for
 * the plans that just say `run`.
 */
export function plannedRun(state, plans, week, slot, isLast) {
  const plan = activeRunPlan(state, plans, week);
  if (slot.minutes) return { run: slot.minutes };
  if (plan.stages) {
    if (isLast && plan.final?.week === week) return plan.final;
    return plan.stages.findLast((s) => week >= s.fromWeek) ?? plan.stages[0];
  }
  const chosenIn = state.plan.runPlanWeek ?? LATE_PLAN_WEEK;
  // After a program restart the saved week can lie ahead: count from the unlock.
  const start = chosenIn <= week ? Math.max(chosenIn, LATE_PLAN_WEEK) : LATE_PLAN_WEEK;
  const run = (plan.weeks[week - start] ?? plan.after)[slot.role];
  return { ...run, name: run.name ?? (run.fast ? 'intervals' : steadyName[slot.role]) };
}

/** [{ kind, seconds }] with the warm-up and cool-down walks. */
export function runIntervals(run) {
  const list = [];
  const add = (kind, minutes) => list.push({ kind, seconds: Math.round(minutes * 60) });
  if (run.fast) {
    if (run.before) add('run', run.before);
    for (let i = 0; i < run.times; i++) { add('fast', run.fast); add('easy', run.easy); }
  } else {
    for (let i = 0; i < (run.times ?? 1); i++) { add('run', run.run); if (run.walk) add('walk', run.walk); }
  }
  return [{ kind: 'warm-up', seconds: WALK_SECONDS }, ...list, { kind: 'cool-down', seconds: WALK_SECONDS }];
}

/** `run 2 min / walk 1 min × 6 · 28 min with walks` */
export function runDetail(run) {
  const total = Math.round(totalMs(runIntervals(run)) / 60_000);
  let what = `run ${run.run} min`;
  if (run.walk) what = `run ${run.run} min / walk ${run.walk} min × ${run.times}`;
  if (run.fast) what = `fast ${run.fast} min / easy ${run.easy} min × ${run.times}`;
  return `${what} · ${total} min with warm-up and cool-down`;
}

export const INTERVAL_NAMES = { 'warm-up': 'warm-up', run: 'run', walk: 'walk', fast: 'run faster', easy: 'run easy', 'cool-down': 'cool-down' };

const CUES = {
  run: 'run now', walk: 'walk now', fast: 'run faster', easy: 'run easy', 'cool-down': 'cool down — walk five minutes',
};

/**
 * Every cue of a run: [{ at: ms, text, change }], change = the interval
 * changes there (flash). Halfway is the middle of the part between the walks;
 * when it falls on a change, both are said together.
 */
export function cueEvents(intervals) {
  const events = [];
  let at = 0;
  intervals.forEach((interval, i) => {
    if (i > 0) events.push({ at, text: CUES[interval.kind], change: true });
    at += interval.seconds * 1000;
  });
  events.push({ at, text: 'run done', change: true });
  const main = totalMs(intervals.slice(1, -1));
  const half = intervals[0].seconds * 1000 + main / 2;
  const same = events.find((e) => e.at === half);
  if (same) same.text = `halfway — ${same.text}`;
  else events.push({ at: half, text: 'halfway', change: false });
  return events.sort((a, b) => a.at - b.at);
}

/**
 * The cue to play after moving from `from` to `to` (ms into the run), or null.
 * After a long gap only the latest one is returned (§13.3).
 */
export const latestCue = (events, from, to) => events.findLast((e) => e.at > from && e.at <= to) ?? null;

/**
 * A saved run: 'none', 'open' (carry on), or 'stale' (another day, or it ended
 * long ago with nobody watching, so it shouldn't count as done).
 */
export function savedRunStatus(saved, day, now) {
  if (!saved) return 'none';
  if (saved.day !== day) return 'stale';
  const ms = elapsed(saved, now);
  return positionAt(saved.intervals, ms).done && ms - totalMs(saved.intervals) > ABANDONED_MS ? 'stale' : 'open';
}
