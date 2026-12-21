import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayParts, dayProgress } from '../js/core/progress.js';
import { tapWater, toggleHabit } from '../js/core/health.js';
import { weekSchedule, setItemDone } from '../js/core/training.js';
import { defaultState } from '../js/core/state.js';
import { exercises } from '../js/data/exercises.js';
import { programs, trainingExtras } from '../js/data/programs.js';
import { runPlans } from '../js/data/runplans.js';

const data = { exercises, programs, extras: trainingExtras, runPlans };
const at = (dow) => new Date(2026, 0, 5 + dow, 12); // 2026-01-05 is a monday
const fresh = () => defaultState(at(0));

test('an untouched day is empty', () => {
  for (let d = 0; d < 7; d++) assert.equal(dayProgress(fresh(), data, at(d)), 0);
});

test('a rest day counts mobility', () => {
  const s = fresh();
  const rest = weekSchedule(s, data, 1).findIndex((d) => !d.items.length);
  s.checks.daily.mobility = true;
  const parts = dayParts(s, data, at(rest));
  assert.equal(parts.length, 10); // 4 meals (the snack is optional), mobility, 5 habits
  assert.equal(parts[4], 1);
  s.checks.weekly.made = { [`2026-01-${String(5 + rest).padStart(2, '0')}:snack`]: {} };
  assert.equal(dayParts(s, data, at(rest)).length, 11, 'a snack that was eaten counts');
});

test('water counts per glass, hidden habits do not count', () => {
  const s = fresh();
  tapWater(s, 4);
  toggleHabit(s, 'sleep');
  const all = dayParts(s, data, at(0));
  assert.equal(all.reduce((a, b) => a + b, 0), 1.5);
  s.settings.habits.water = false;
  assert.equal(dayParts(s, data, at(0)).length, all.length - 1);
});

test('everything done is exactly full', () => {
  const s = fresh();
  s.checks.weekly.made = {};
  for (const slot of ['breakfast', 'lunch', 'snack', 'smoothie', 'dinner']) s.checks.weekly.made[`2026-01-05:${slot}`] = [];
  for (const item of weekSchedule(s, data, 1)[0].items) setItemDone(s, item.origin, true);
  for (const id of ['sleep', 'creatine', 'steps', 'screens']) toggleHabit(s, id);
  tapWater(s, 8);
  assert.equal(dayProgress(s, data, at(0)), 1);
});
