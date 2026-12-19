import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  plannedRun, runIntervals, runDetail, cueEvents, latestCue, chooseRunPlan, activeRunPlan, savedRunStatus,
} from '../js/core/runs.js';
import { startClock, pauseClock, resumeClock, elapsed, positionAt, totalMs } from '../js/core/intervals.js';
import { weekSchedule, moveItem } from '../js/core/training.js';
import { runPlans } from '../js/data/runplans.js';
import { exercises } from '../js/data/exercises.js';
import { programs, trainingExtras } from '../js/data/programs.js';
import { defaultState } from '../js/core/state.js';

const data = { exercises, programs, extras: trainingExtras, runPlans };
const fresh = () => defaultState(new Date(2026, 0, 5, 12));
const runsOf = (s, week) => weekSchedule(s, data, week).flatMap((d) => d.items).filter((i) => i.type === 'run');
const MIN = 60_000;
const mainMinutes = (run) => totalMs(runIntervals(run)) / MIN - 10;

test('couch to 25 min: totals per week', () => {
  const s = fresh();
  const totals = [1, 2, 3, 5, 7, 9, 11].map((w) => mainMinutes(plannedRun(s, runPlans, w, { role: 'easy' }, false)));
  assert.deepEqual(totals, [18, 18, 20, 24, 27, 26, 25]);
});

test('intervals start and end with a 5 min walk', () => {
  const list = runIntervals({ run: 2, walk: 1, times: 6 });
  assert.equal(list.length, 14);
  assert.deepEqual(list[0], { kind: 'warm-up', seconds: 300 });
  assert.deepEqual(list.slice(1, 3), [{ kind: 'run', seconds: 120 }, { kind: 'walk', seconds: 60 }]);
  assert.deepEqual(list.at(-1), { kind: 'cool-down', seconds: 300 });
});

test('only the last run of week 10 is nonstop, also after a move', () => {
  const s = fresh();
  const nonstop = () => runsOf(s, 10).filter((i) => !i.run.walk).map((i) => i.origin);
  assert.deepEqual(nonstop(), [5]);
  moveItem(s, 3, 6);
  assert.deepEqual(nonstop(), [3]);
});

test('base and 5k are locked until week 11 and start when chosen', () => {
  const s = fresh();
  chooseRunPlan(s, 'base', 11);
  assert.equal(activeRunPlan(s, runPlans, 10).id, 'c25');
  const long = (w) => plannedRun(s, runPlans, w, { role: 'long' }, true).run;
  assert.deepEqual([11, 12, 13, 14, 15, 20].map(long), [25, 30, 35, 40, 45, 45]);
  chooseRunPlan(s, '5k', 14);
  assert.equal(long(14), 28);
  assert.equal(plannedRun(s, runPlans, 19, { role: 'long' }, true).name, '5 km run');
  assert.equal(plannedRun(s, runPlans, 14, { role: 'quality' }, false).name, 'intervals');
});

test('5k goal: 6 weeks with one interval run each', () => {
  const plan = runPlans.find((p) => p.id === '5k');
  assert.equal(plan.weeks.length, 6);
  for (const w of plan.weeks) assert.equal(Object.values(w).filter((r) => r.fast).length, 1);
});

test('phase 2 keeps its own sunday run', () => {
  const s = fresh();
  s.settings.program = 'phase2';
  const runs = runsOf(s, 11);
  assert.deepEqual(runs.map((r) => r.name), ['easy run', 'long run', 'easy run']);
  assert.equal(runs[2].run.run, 20);
  assert.equal(runs[2].optional, true);
});

test('run detail text', () => {
  assert.equal(runDetail({ run: 2, walk: 1, times: 6 }), 'run 2 min / walk 1 min × 6 · 28 min with warm-up and cool-down');
  assert.equal(runDetail({ run: 25 }), 'run 25 min · 35 min with warm-up and cool-down');
});

test('position from timestamps, with pauses and long gaps', () => {
  const list = runIntervals({ run: 2, walk: 1, times: 6 });
  let clock = startClock(0);
  assert.equal(positionAt(list, elapsed(clock, 5 * MIN - 1)).index, 0);
  assert.equal(positionAt(list, elapsed(clock, 5 * MIN)).index, 1);
  clock = pauseClock(clock, 6 * MIN);
  assert.equal(positionAt(list, elapsed(clock, 60 * MIN)).index, 1);
  clock = resumeClock(clock, 60 * MIN);
  const pos = positionAt(list, elapsed(clock, 61 * MIN + 30_000)); // 7:30 into the run
  assert.deepEqual([pos.index, pos.left], [2, 30_000]);
  assert.equal(positionAt(list, elapsed(clock, 200 * MIN)).done, true);
});

test('cues: changes, halfway, and only the latest after a gap', () => {
  const events = cueEvents(runIntervals({ run: 2, walk: 1, times: 6 }));
  assert.deepEqual(events[0], { at: 5 * MIN, text: 'run now', change: true });
  assert.equal(events.find((e) => e.at === 14 * MIN).text, 'halfway — run now');
  assert.equal(events.at(-2).text, 'cool down — walk five minutes');
  assert.equal(events.at(-1).text, 'run done');
  assert.equal(latestCue(events, 0, 4 * MIN), null);
  assert.equal(latestCue(events, 5 * MIN, 5 * MIN + 100), null);
  assert.equal(latestCue(events, 5 * MIN, 12 * MIN).at, 11 * MIN);
  const steady = cueEvents(runIntervals({ run: 25 }));
  assert.deepEqual(steady.find((e) => e.text === 'halfway'), { at: 17.5 * MIN, text: 'halfway', change: false });
});

test('a saved run continues the same day, unless it ended long ago', () => {
  const intervals = runIntervals({ run: 25 });
  const saved = { ...startClock(0), day: 'd', intervals };
  assert.equal(savedRunStatus(null, 'd', 0), 'none');
  assert.equal(savedRunStatus(saved, 'd', 10 * MIN), 'open');
  assert.equal(savedRunStatus(saved, 'd', 36 * MIN), 'open');
  assert.equal(savedRunStatus(saved, 'd', 120 * MIN), 'stale');
  assert.equal(savedRunStatus(saved, 'e', 10 * MIN), 'stale');
  assert.equal(savedRunStatus(pauseClock(saved, 10 * MIN), 'd', 300 * MIN), 'open');
});
