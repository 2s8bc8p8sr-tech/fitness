import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  barbellLoads, possibleLoads, loadAbove, loadBelow, plateCalc, plateText, warmUpSets,
  loadOf, setLoad, answerTop, applyTop, progressHint,
} from '../js/core/progression.js';
import { exercises } from '../js/data/exercises.js';
import { defaultState } from '../js/core/state.js';

const ex = (id) => exercises.find((e) => e.id === id);
const fresh = () => defaultState(new Date(2026, 0, 5, 12));

test('barbell loads come from the owned plate pairs', () => {
  const s = fresh();
  assert.deepEqual(barbellLoads(s.equipment), [8, 12, 18, 22, 28, 32, 38, 42]);
  s.equipment.plates['1.25'] = 1;
  assert.equal(loadAbove(barbellLoads(s.equipment), 8), 10.5);
  s.equipment.plates['1.25'] = 0;
  s.equipment.plates['10'] = 1;
  assert.equal(barbellLoads(s.equipment).at(-1), 62);
});

test('load step: the next load up and down', () => {
  const loads = barbellLoads(fresh().equipment);
  assert.equal(loadAbove(loads, 8), 12);
  assert.equal(loadAbove(loads, 12), 18);
  assert.equal(loadBelow(loads, 18), 12);
  assert.equal(loadAbove(loads, 42), null);
  assert.equal(loadBelow(loads, 8), null);
});

test('plate calculator: exact and impossible loads', () => {
  const eq = fresh().equipment;
  assert.deepEqual(plateCalc(22, eq).perSide, [5, 2]);
  assert.equal(plateText(plateCalc(22, eq).perSide), 'bar 8 + per side: 5 + 2');
  assert.deepEqual(plateCalc(8, eq).perSide, []);
  const no = plateCalc(20, eq);
  assert.equal(no.exact, false);
  assert.equal(no.perSide, null);
  assert.deepEqual([no.below, no.above], [18, 22]);
  assert.deepEqual([plateCalc(50, eq).below, plateCalc(50, eq).above], [42, null]);
});

test('plate calculator uses the fewest plates', () => {
  const eq = fresh().equipment;
  eq.plates['5'] = 2; // 5 + 5 also makes 10
  assert.deepEqual(plateCalc(28, eq).perSide, [10]);
});

test('warm-up sets start at 20 kg, barbell only', () => {
  const eq = fresh().equipment;
  assert.deepEqual(warmUpSets(ex('barbell-rdl'), 18, eq), []);
  assert.deepEqual(warmUpSets(ex('barbell-rdl'), 22, eq), [{ kg: 8, reps: 8 }, { kg: 12, reps: 5 }]);
  assert.deepEqual(warmUpSets(ex('barbell-rdl'), 42, eq), [{ kg: 8, reps: 8 }, { kg: 28, reps: 5 }]);
  assert.deepEqual(warmUpSets(ex('goblet-squat'), 16, eq), []);
});

test('dumbbells: bodyweight first, handles unlock more, pairs need every plate twice', () => {
  const s = fresh();
  assert.deepEqual(possibleLoads(ex('bulgarian-split-squat'), s.equipment), [0, 6]);
  assert.deepEqual(possibleLoads(ex('dumbbell-row'), s.equipment), []);
  s.equipment.owned['dumbbell-handles'] = true;
  assert.deepEqual(possibleLoads(ex('dumbbell-row'), s.equipment), [2, 6, 12, 16, 22, 26, 32, 36]);
  assert.deepEqual(possibleLoads(ex('dumbbell-rdl'), s.equipment), [2]);
  s.equipment.plates['5'] = 1;
  assert.deepEqual(possibleLoads(ex('dumbbell-rdl'), s.equipment), [2, 12]);
});

test('hit the top: the load goes up when a later session starts', () => {
  const s = fresh();
  const row = ex('barbell-row');
  assert.equal(loadOf(s, row), 12);
  answerTop(s, row, true, '2026-01-05');
  assert.equal(progressHint(s, row, 12, 'x'), 'next time — 18 kg');
  applyTop(s, row, '2026-01-05'); // the same day: reopening changes nothing
  assert.equal(loadOf(s, row), 12);
  applyTop(s, row, '2026-01-09');
  assert.equal(loadOf(s, row), 18);
  applyTop(s, row, '2026-01-12'); // used up
  assert.equal(loadOf(s, row), 18);
});

test('no keeps the load, and a manual change clears a pending yes', () => {
  const s = fresh();
  const row = ex('barbell-row');
  answerTop(s, row, true, '2026-01-05');
  answerTop(s, row, false, '2026-01-05');
  applyTop(s, row, '2026-01-09');
  assert.equal(loadOf(s, row), 12);
  answerTop(s, row, true, '2026-01-09');
  setLoad(s, row, 22);
  applyTop(s, row, '2026-01-12');
  assert.equal(loadOf(s, row), 22);
});

test('hint order when no heavier load is possible', () => {
  const s = fresh();
  const goblet = ex('goblet-squat');
  const hints = [];
  for (const day of ['2026-01-05', '2026-01-07', '2026-01-09', '2026-01-12', '2026-01-14']) {
    applyTop(s, goblet, day);
    hints.push(progressHint(s, goblet, 12, 'bulgarian split squat'));
    answerTop(s, goblet, true, day);
  }
  assert.match(hints[0], /add reps up to 12/);
  assert.match(hints[1], /tempo/);
  assert.match(hints[2], /pause/);
  assert.match(hints[3], /switch to bulgarian split squat/);
  assert.equal(hints[4], hints[3]);
  assert.equal(loadOf(s, goblet), 16);
});
