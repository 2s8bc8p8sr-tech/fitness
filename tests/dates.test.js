import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  appDay, weekKey, planWeek, resetsDue, addDays, daysBetween, dayIndex,
  weekdayName, mondayOf, isKey, isWeekend,
} from '../js/core/dates.js';

// Local times. 2026-12-14 is a Monday.
const at = (y, m, d, h, min = 0) => new Date(y, m - 1, d, h, min);

test('app day across 04:00', () => {
  assert.equal(appDay(at(2026, 12, 15, 23, 59)), '2026-12-15');
  assert.equal(appDay(at(2026, 12, 16, 0, 30)), '2026-12-15');
  assert.equal(appDay(at(2026, 12, 16, 3, 59)), '2026-12-15');
  assert.equal(appDay(at(2026, 12, 16, 4, 0)), '2026-12-16');
});

test('app day across month and year ends', () => {
  assert.equal(appDay(at(2027, 1, 1, 2, 0)), '2026-12-31');
  assert.equal(appDay(at(2026, 3, 1, 1, 0)), '2026-02-28');
});

test('week starts on Monday at 04:00', () => {
  assert.equal(dayIndex('2026-12-14'), 0);
  assert.equal(weekKey(at(2026, 12, 14, 3, 59)), '2026-12-07');
  assert.equal(weekKey(at(2026, 12, 14, 4, 0)), '2026-12-14');
  assert.equal(weekKey(at(2026, 12, 20, 23, 0)), '2026-12-14');
  assert.equal(weekKey(at(2026, 12, 21, 3, 0)), '2026-12-14');
  assert.equal(weekKey(at(2026, 12, 21, 4, 0)), '2026-12-21');
});

test('day helpers', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2); // across EU DST start
  assert.equal(daysBetween('2026-10-24', '2026-10-26'), 2); // across EU DST end
  assert.equal(weekdayName('2026-12-18'), 'fri');
  assert.equal(mondayOf('2026-12-20'), '2026-12-14');
  assert.equal(isWeekend('2026-12-19'), true);
  assert.equal(isWeekend('2026-12-18'), false);
  assert.equal(isKey('2026-02-30'), false);
  assert.equal(isKey('2026-02-28'), true);
});

test('plan week counts from the start week and subtracts repeats', () => {
  const start = '2026-12-16'; // a Wednesday: its week's Monday counts
  assert.equal(planWeek(start, at(2026, 12, 14, 9)), 1);
  assert.equal(planWeek(start, at(2026, 12, 21, 3, 59)), 1);
  assert.equal(planWeek(start, at(2026, 12, 21, 4, 0)), 2);
  assert.equal(planWeek(start, at(2027, 1, 4, 12)), 4);
  assert.equal(planWeek(start, at(2027, 1, 4, 12), 1), 3);
  assert.equal(planWeek(start, at(2027, 1, 4, 12), 2), 2);
});

test('plan week never goes below 1', () => {
  assert.equal(planWeek('2026-12-14', at(2026, 12, 1, 12)), 1);
  assert.equal(planWeek('2026-12-14', at(2026, 12, 15, 12), 3), 1);
});

test('daily and weekly reset detection', () => {
  const day = '2026-12-15';
  const week = '2026-12-14';
  assert.deepEqual(resetsDue(day, week, at(2026, 12, 16, 3, 0)), { daily: false, weekly: false });
  assert.deepEqual(resetsDue(day, week, at(2026, 12, 16, 4, 0)), { daily: true, weekly: false });
  assert.deepEqual(resetsDue('2026-12-20', week, at(2026, 12, 21, 3, 59)), { daily: false, weekly: false });
  assert.deepEqual(resetsDue('2026-12-20', week, at(2026, 12, 21, 4, 0)), { daily: true, weekly: true });
});
