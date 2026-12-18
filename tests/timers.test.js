import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTimer, remaining, pause, resume, isEnded, newlyEnded, formatClock, addTime } from '../js/core/timers.js';

test('remaining time comes from the wall clock, so long gaps are right', () => {
  const [t] = startTimer([], { id: 'rice', label: 'rice', seconds: 600 }, 1_000);
  assert.equal(remaining(t, 1_000), 600_000);
  assert.equal(remaining(t, 61_000), 540_000);
  // the phone was locked for an hour
  assert.equal(remaining(t, 3_601_000), 0);
  assert.ok(isEnded(t, 601_000));
});

test('pause and resume keep the time left', () => {
  let [t] = startTimer([], { id: 'x', label: 'x', seconds: 100 }, 0);
  t = pause(t, 40_000);
  assert.equal(remaining(t, 500_000), 60_000);
  assert.ok(!isEnded(t, 500_000));
  t = resume(t, 500_000);
  assert.equal(remaining(t, 530_000), 30_000);
  assert.ok(isEnded(t, 560_000));
});

test('newly ended timers, once each', () => {
  let timers = startTimer([], { id: 'a', label: 'a', seconds: 10 }, 0);
  timers = startTimer(timers, { id: 'b', label: 'b', seconds: 20 }, 0);
  timers = startTimer(timers, { id: 'c', label: 'c', seconds: 99 }, 0);
  assert.deepEqual(newlyEnded(timers, 25_000).map((t) => t.id), ['a', 'b']);
  timers = timers.map((t) => (t.id === 'a' ? { ...t, fired: true } : t));
  assert.deepEqual(newlyEnded(timers, 25_000).map((t) => t.id), ['b']);
  // starting a timer with the same id replaces it
  assert.equal(startTimer(timers, { id: 'a', label: 'a', seconds: 5 }, 0).length, 3);
});

test('clock format', () => {
  assert.equal(formatClock(0), '0:00');
  assert.equal(formatClock(1), '0:01');
  assert.equal(formatClock(32 * 60_000 + 10_000), '32:10');
  assert.equal(formatClock(3_600_000 + 65_000), '1:01:05');
});

test('+1 min adds to running and paused timers', () => {
  let [t] = startTimer([], { id: 'x', label: 'x', seconds: 30 }, 0);
  t = addTime(t, 60_000, 10_000);
  assert.equal(remaining(t, 10_000), 80_000);
  t = pause(t, 20_000);
  t = addTime(t, 60_000, 20_000);
  assert.equal(remaining(t, 99_000), 130_000);
});