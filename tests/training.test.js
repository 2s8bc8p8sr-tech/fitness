import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/core/training.js';
import { exercises } from '../js/data/exercises.js';
import { programs, trainingExtras } from '../js/data/programs.js';
import { runPlans } from '../js/data/runplans.js';
import { defaultState } from '../js/core/state.js';
import { startClock, pauseClock, resumeClock, elapsed, positionAt, seekClock, totalMs } from '../js/core/intervals.js';

const data = { exercises, programs, extras: trainingExtras, runPlans };
const fresh = (program = 'core-ab') => {
  const s = defaultState(new Date(2026, 0, 5, 12));
  s.settings.program = program;
  return s;
};
const names = (s, week) => T.weekSchedule(s, data, week).map((d) => d.items.map((i) => i.name).join('+') || 'rest');
const entry = (s, session, week, id) => T.resolveSession(s, data, session, week).entries.find((e) => e.id === id);

test('a/b alternates by plan week', () => {
  const s = fresh();
  assert.deepEqual(names(s, 1), ['strength a', 'run', 'strength b', 'rest', 'strength a', 'run', 'rest']);
  assert.deepEqual(names(s, 2), ['strength b', 'run', 'strength a', 'rest', 'strength b', 'run', 'rest']);
});

test('the thursday run starts in week 5', () => {
  const s = fresh();
  assert.equal(names(s, 4)[3], 'rest');
  assert.equal(names(s, 5)[3], 'run');
});

test('2 sets in weeks 1–2, 3 from week 3', () => {
  const s = fresh();
  assert.equal(entry(s, 'strength-a', 2, 'row').sets, 2);
  assert.equal(entry(s, 'strength-a', 3, 'row').sets, 3);
});

test('pull-up stage by week, with the test from week 6', () => {
  const s = fresh();
  const stage = (w) => entry(s, 'strength-a', w, 'pull').exercise.id;
  assert.deepEqual([1, 2, 3, 5, 6, 20].map(stage),
    ['flexed-arm-hang', 'flexed-arm-hang', 'negative-pull-up', 'negative-pull-up', 'chair-pull-up', 'chair-pull-up']);
  assert.equal(entry(s, 'strength-a', 1, 'pull').sets, 3);
  assert.equal(T.resolveSession(s, data, 'strength-a', 5).entries[0].id, 'squat');
  assert.match(T.resolveSession(s, data, 'strength-a', 6).entries[0].title, /pull-up test/);
  s.firstPullUp = true;
  assert.match(T.resolveSession(s, data, 'strength-a', 6).entries[0].title, /as many as possible/);
  assert.equal(entry(s, 'strength-a', 6, 'pull').exercise.id, 'chair-pull-up');
});

test('phase 2 is locked until week 11', () => {
  const s = fresh('phase2');
  assert.equal(T.activeProgram(s, data, 10).id, 'core-ab');
  assert.equal(T.activeProgram(s, data, 11).id, 'phase2');
  assert.deepEqual(names(s, 11), ['upper a', 'lower a', 'easy run', 'upper b', 'lower b', 'long run', 'easy run']);
});

test('every session of every program resolves in every stage', () => {
  for (const p of programs) {
    for (const session of p.sessions) {
      for (const week of [1, 3, 6, 11]) {
        for (const e of T.resolveSession(fresh(), data, session.id, week).entries) {
          assert.ok(e.exercise && e.sets > 0 && T.repsText(e), `${session.id} ${e.id}`);
        }
      }
    }
  }
});

test('moving a session keeps its sets and done state', () => {
  const s = fresh();
  T.setItemDone(s, 1, true);
  T.moveItem(s, 1, 3);
  const week = T.weekSchedule(s, data, 1);
  assert.equal(week[1].items.length, 0);
  assert.equal(week[3].items[0].origin, 1);
  assert.equal(week[3].items[0].done, true);
  T.moveItem(s, 1, 1);
  assert.deepEqual(s.checks.weekly.moves, {});
});

test('the short version replaces today only', () => {
  const s = fresh();
  s.checks.daily.shortVersion = 0;
  const [mon, , wed] = T.weekSchedule(s, data, 1);
  assert.equal(mon.items[0].name, 'short a');
  assert.equal(wed.items[0].name, 'strength b');
  s.checks.daily = {};
  assert.equal(T.weekSchedule(s, data, 1)[0].items[0].name, 'strength a');
});

test('swaps: same pattern and owned equipment only', () => {
  const s = fresh();
  const rdl = T.getExercise(data, 'barbell-rdl');
  const ids = T.swapTargets(s, data, rdl).map((e) => e.id);
  assert.ok(ids.includes('kettlebell-rdl'));
  assert.ok(!ids.includes('barbell-rdl'));
  assert.ok(!ids.includes('dumbbell-rdl'));
  assert.ok(T.swapTargets(s, data, rdl).every((e) => e.pattern === 'hinge'));
  assert.equal(T.needsText(s, data, T.getExercise(data, 'dumbbell-rdl')), 'needs dumbbell handles');
  s.equipment.owned['dumbbell-handles'] = true;
  assert.ok(T.swapTargets(s, data, rdl).some((e) => e.id === 'dumbbell-rdl'));
});

test('swap today wins over swap always; reset restores the default', () => {
  const s = fresh();
  T.swapExerciseAlways(s, 'strength-b', 'hinge', 'kettlebell-rdl');
  T.swapExerciseToday(s, 'strength-b', 'hinge', 'glute-bridge');
  assert.equal(entry(s, 'strength-b', 1, 'hinge').exercise.id, 'glute-bridge');
  s.checks.daily = {};
  const e = entry(s, 'strength-b', 1, 'hinge');
  assert.equal(e.exercise.id, 'kettlebell-rdl');
  assert.equal(e.swapped, 'always');
  assert.deepEqual(e.reps, [8, 12]); // the program's reps stay
  T.resetExercise(s, 'strength-b', 'hinge');
  assert.equal(entry(s, 'strength-b', 1, 'hinge').exercise.id, 'barbell-rdl');
});

test('a timed exercise swapped for a counted one uses its own reps', () => {
  const s = fresh();
  T.swapExerciseAlways(s, 'strength-a', 'core', 'hanging-knee-raise');
  assert.deepEqual(entry(s, 'strength-a', 1, 'core').reps, [8, 12]);
});

test('easier and harder respect owned equipment', () => {
  const s = fresh();
  const row = T.getExercise(data, 'barbell-row');
  assert.equal(T.variation(s, data, row, 'harder').id, 'kettlebell-row');
  s.equipment.owned.kettlebell = false;
  assert.equal(T.variation(s, data, row, 'harder'), null);
});

test('sets left and rest after a set', () => {
  const s = fresh();
  const session = T.resolveSession(s, data, 'strength-a', 1);
  const key = T.workoutKey(0, 'strength-a');
  T.toggleSet(s, key, 'squat', 1);
  assert.equal(T.restAfter(s, key, session, 1), 120);
  assert.equal(T.setsLeft(s, key, session), true);
  for (const e of session.entries) for (let n = 1; n <= e.sets; n++) if (!T.setsDone(s, key, e.id).includes(n)) T.toggleSet(s, key, e.id, n);
  assert.equal(T.setsLeft(s, key, session), false);
  assert.equal(T.restAfter(s, key, session, 2), 0);
});

test('one try is enough for the pull-up test', () => {
  const s = fresh();
  const session = T.resolveSession(s, data, 'strength-a', 6);
  const key = 'k';
  for (const e of session.entries) for (let n = 1; n <= e.minSets; n++) T.toggleSet(s, key, e.id, n);
  assert.equal(T.setsLeft(s, key, session), false);
});

test('a circuit rests 60 s after each full round', () => {
  const s = fresh();
  const session = T.resolveSession(s, data, 'short-b', 1);
  const key = 'k';
  T.toggleSet(s, key, 'swing', 1);
  T.toggleSet(s, key, 'push', 1);
  assert.equal(T.restAfter(s, key, session, 1), 0);
  T.toggleSet(s, key, 'hinge', 1);
  assert.equal(T.restAfter(s, key, session, 1), 60);
});

test('mobility: both sides, and the position survives pauses and gaps', () => {
  const list = T.mobilityIntervals(data);
  assert.equal(list.length, 13);
  assert.deepEqual([list[1].side, list[2].side], ['left', 'right']);
  let clock = startClock(1000);
  assert.equal(positionAt(list, elapsed(clock, 1000 + 61_000)).index, 1);
  clock = pauseClock(clock, 11_000);
  assert.equal(elapsed(clock, 999_000), 10_000);
  clock = resumeClock(clock, 500_000);
  assert.equal(elapsed(clock, 501_000), 11_000);
  assert.equal(positionAt(list, totalMs(list)).done, true);
  assert.equal(positionAt(list, elapsed(seekClock(list, 4, 9000, false), 9000)).index, 4);
});
