import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tapWater, waterCount, toggleHabit, habitDone, saveWeight, weighInResult, weighedThisWeek, backupDue } from '../js/core/health.js';
import { defaultState } from '../js/core/state.js';
import { addDays } from '../js/core/dates.js';

const fresh = () => defaultState(new Date(2026, 0, 5, 12));
const W = (n) => addDays('2026-01-05', 7 * n);

test('habits and water', () => {
  const s = fresh();
  toggleHabit(s, 'sleep');
  assert.equal(habitDone(s, 'sleep'), true);
  toggleHabit(s, 'sleep');
  assert.equal(habitDone(s, 'sleep'), false);
  tapWater(s, 8);
  assert.equal(habitDone(s, 'water'), true);
  tapWater(s, 8);
  assert.equal(waterCount(s), 7);
});

test('weigh-in: first, on track, too fast', () => {
  const s = fresh();
  assert.equal(weighInResult(s), null);
  saveWeight(s, 50, W(0));
  assert.deepEqual(weighInResult(s), { change: '', text: 'first weigh-in saved' });
  saveWeight(s, 50.4, W(1));
  assert.deepEqual(weighInResult(s), { change: '+0.4 kg', text: 'on track' });
  saveWeight(s, 50.9, W(2)); // exactly 0.5, despite floating point
  assert.equal(weighInResult(s).text, 'on track');
  saveWeight(s, 51.5, W(3));
  assert.match(weighInResult(s).text, /^ease off/);
  assert.equal(s.weighIn.lastWeek, 50.9);
  assert.ok(weighedThisWeek(s, W(3)) && !weighedThisWeek(s, W(4)));
});

test('weigh-in: the extra smoothie comes after two low weeks in a row', () => {
  const s = fresh();
  saveWeight(s, 50, W(0));
  saveWeight(s, 50.1, W(1));
  assert.match(weighInResult(s).text, /^below target/);
  saveWeight(s, 50.4, W(1)); // corrected in the same week
  assert.equal(weighInResult(s).text, 'on track');
  saveWeight(s, 50.1, W(1));
  saveWeight(s, 49.9, W(2));
  assert.deepEqual(weighInResult(s), { change: '−0.2 kg', text: 'add a second smoothie or an extra glass of milk each day' });
  saveWeight(s, 50.3, W(3));
  assert.equal(weighInResult(s).text, 'on track');
});

test('weigh-in: a skipped week is judged per week', () => {
  const s = fresh();
  saveWeight(s, 50, W(0));
  saveWeight(s, 50.8, W(2));
  assert.deepEqual(weighInResult(s), { change: '+0.8 kg', text: 'on track' });
});

test('backup reminder: after the first week, then every 30 days', () => {
  const s = fresh();
  assert.equal(backupDue(s, '2026-01-11'), false);
  assert.equal(backupDue(s, '2026-01-12'), true);
  s.lastBackup = '2026-01-12';
  assert.equal(backupDue(s, '2026-02-10'), false);
  assert.equal(backupDue(s, '2026-02-11'), true);
});
