import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  toMinutes, toTime, minuteOf, entriesOf, entriesOn, addEntry, editEntry, deleteEntry, moveEntry, resetTimeline,
  isMarked, toggleMark, startedCount, nextEntries, unfinishedEntries, skipEntry, isSkipped,
} from '../js/core/timeline.js';
import { timelines } from '../js/data/timelines.js';
import { defaultState, applyResets } from '../js/core/state.js';

const fresh = () => defaultState(new Date(2026, 0, 5, 12));
const ids = (s, kind) => entriesOf(s, timelines, kind).map((e) => e.id);

test('minutes count from 04:00, so midnight comes last', () => {
  assert.equal(toMinutes('04:00'), 0);
  assert.equal(toMinutes('00:00'), 1200);
  assert.equal(toTime(toMinutes('18:45')), '18:45');
  assert.equal(minuteOf(new Date(2026, 0, 6, 3, 59)), 1439);
  assert.equal(ids(fresh(), 'weekend').at(-1), 'sleep');
});

test('saturday has shopping, sunday has the weigh-in and meal prep', () => {
  const all = entriesOf(fresh(), timelines, 'weekend');
  const on = (dow) => entriesOn(all, dow).map((e) => e.id);
  assert.ok(on(5).includes('shopping') && !on(5).includes('prep') && !on(5).includes('weigh-in'));
  assert.ok(on(6).includes('prep') && on(6).includes('weigh-in') && !on(6).includes('shopping'));
});

test('moving sets the time between the new neighbors, rounded to 5 min', () => {
  const s = fresh();
  // smoothie between home 18:00 and snack 18:15 → 18:07.5 → 18:10
  assert.equal(moveEntry(s, timelines, 'weekday', 'smoothie', 6), '18:10');
  assert.deepEqual(ids(s, 'weekday').slice(5, 8), ['home', 'smoothie', 'snack']);
  assert.equal(moveEntry(s, timelines, 'weekday', 'smoothie', 0), '07:00');
  assert.equal(moveEntry(s, timelines, 'weekday', 'smoothie', 12), '23:30');
  assert.equal(s.timeline.weekend, null);
});

test('a move between entries at the same or nearly the same time keeps its place', () => {
  const s = fresh();
  assert.equal(moveEntry(s, timelines, 'weekend', 'dinner', 1), '10:00');
  assert.deepEqual(ids(s, 'weekend').slice(0, 3), ['wake', 'dinner', 'weigh-in']);
  editEntry(s, timelines, 'weekend', 'wake', { time: '10:01', label: 'x' });
  editEntry(s, timelines, 'weekend', 'weigh-in', { time: '10:02', label: 'y' });
  const at = ids(s, 'weekend').indexOf('weigh-in');
  moveEntry(s, timelines, 'weekend', 'sleep', at);
  const list = ids(s, 'weekend');
  assert.equal(list.indexOf('sleep'), list.indexOf('weigh-in') - 1);
});

test('add, edit, delete and reset leave the suggested template alone', () => {
  const s = fresh();
  const before = structuredClone(timelines);
  const id = addEntry(s, timelines, 'weekday', { time: '19:00', label: 'homework' });
  assert.notEqual(addEntry(s, timelines, 'weekday', { time: '19:05', label: 'more' }), id);
  editEntry(s, timelines, 'weekday', id, { time: '06:00', label: 'early' });
  assert.equal(ids(s, 'weekday')[0], id);
  editEntry(s, timelines, 'weekday', 'training', { time: '17:00', label: 'gym' });
  assert.equal(entriesOf(s, timelines, 'weekday').find((e) => e.id === 'training').link, 'training');
  deleteEntry(s, timelines, 'weekday', id);
  assert.ok(!ids(s, 'weekday').includes(id));
  resetTimeline(s);
  assert.equal(ids(s, 'weekday').length, 13);
  assert.deepEqual(timelines, before);
});

test('now line and next entries', () => {
  const list = entriesOf(fresh(), timelines, 'weekday');
  const next = (time, done = () => false) => nextEntries(list, toMinutes(time), done).map((e) => e.id);
  assert.equal(startedCount(list, toMinutes('04:10')), 0);
  assert.equal(startedCount(list, toMinutes('18:45')), 8);
  assert.deepEqual(next('18:20'), ['training', 'smoothie']);
  assert.deepEqual(next('18:20', (e) => e.id === 'training'), ['smoothie', 'dinner']);
  assert.deepEqual(next('22:40'), ['sleep']);
  assert.deepEqual(next('01:00'), []);
});

test('marks clear daily', () => {
  const s = fresh();
  toggleMark(s, 'wake');
  assert.equal(isMarked(s, 'wake'), true);
  applyResets(s, new Date(2026, 0, 6, 4));
  assert.equal(isMarked(s, 'wake'), false);
});

test('things to do stay until done or skipped: training first, then the newest', () => {
  const s = fresh();
  const list = entriesOf(s, timelines, 'weekday');
  const left = (time) => unfinishedEntries(list, toMinutes(time), (e) => isSkipped(s, e.id)).map((e) => e.id);
  assert.deepEqual(left('07:40'), []);
  assert.deepEqual(left('13:00'), ['lunch', 'breakfast']);
  assert.deepEqual(left('20:00'), ['training', 'smoothie', 'lunch', 'breakfast'], 'no school, no optional snack');
  skipEntry(s, 'training');
  assert.deepEqual(left('20:00'), ['smoothie', 'lunch', 'breakfast']);
});
