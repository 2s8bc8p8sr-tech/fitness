import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultState, migrate, parseStored, parseBackup, isValidBackup, serialize,
  applyResets, SCHEMA_VERSION, SECTIONS,
} from '../js/core/state.js';

const friday = new Date(2026, 11, 18, 10, 0);

test('defaults', () => {
  const s = defaultState(friday);
  assert.equal(s.schemaVersion, SCHEMA_VERSION);
  assert.equal(s.plan.startDate, '2026-12-14');
  assert.equal(s.plan.repeats, 0);
  assert.equal(s.settings.theme, 'follow system');
  assert.equal(s.settings.radius, 6);
  assert.equal(s.settings.uiScale, 100);
  assert.equal(s.settings.restTimer, 120);
  for (const name of SECTIONS) assert.equal(s.settings.sections[name], true);
  assert.equal(s.ui.lastSection, 'today');
  assert.equal(s.lastBackup, null);
});

test('migration from a document without a version keeps unknown fields and fills defaults', () => {
  const old = { settings: { radius: 10, mystery: 'kept' }, extra: [1, 2] };
  const s = migrate(old, friday);
  assert.equal(s.schemaVersion, 1);
  assert.equal(s.settings.radius, 10);
  assert.equal(s.settings.mystery, 'kept');
  assert.deepEqual(s.extra, [1, 2]);
  assert.equal(s.settings.uiScale, 100);
  assert.equal(s.plan.startDate, '2026-12-14');
  assert.equal(old.schemaVersion, undefined, 'input is not mutated');
});

test('a document from a newer app version is refused', () => {
  assert.throws(() => migrate({ schemaVersion: SCHEMA_VERSION + 1 }, friday));
});

test('stored text that cannot be read reports an error instead of throwing', () => {
  assert.equal(parseStored('{not json', friday).ok, false);
  assert.equal(parseStored('[]', friday).ok, false);
  assert.equal(parseStored('null', friday).ok, false);
  assert.equal(parseStored(serialize(defaultState(friday)), friday).ok, true);
});

test('backup round trip', () => {
  const s = defaultState(friday);
  s.settings.theme = 'dark';
  s.plan.repeats = 2;
  s.checks.weekly.sessions = { mon: true };
  const back = parseBackup(serialize(s), friday);
  assert.deepEqual(back, s);
});

test('invalid imports are rejected', () => {
  assert.equal(parseBackup('hello', friday), null);
  assert.equal(parseBackup('{}', friday), null);
  assert.equal(parseBackup('[1,2]', friday), null);
  assert.equal(parseBackup(JSON.stringify({ schemaVersion: 1, settings: {}, plan: { startDate: 'soon' } }), friday), null);
  assert.equal(isValidBackup({ schemaVersion: 99, settings: {}, plan: { startDate: '2026-12-14' } }), false);
  assert.equal(isValidBackup({ schemaVersion: 1, settings: {}, plan: { startDate: '2026-12-14' } }), true);
});

test('resets clear daily checks at 04:00 and weekly checks on Monday 04:00', () => {
  const s = defaultState(friday);
  s.checks.daily.water = 3;
  s.checks.weekly.sessions = { mon: true };

  let r = applyResets(s, new Date(2026, 11, 19, 3, 0)); // Saturday 03:00 is still Friday
  assert.deepEqual(r, { daily: false, weekly: false });
  assert.equal(s.checks.daily.water, 3);

  r = applyResets(s, new Date(2026, 11, 19, 4, 0));
  assert.deepEqual(r, { daily: true, weekly: false });
  assert.deepEqual(s.checks.daily, {});
  assert.deepEqual(s.checks.weekly, { sessions: { mon: true } });

  r = applyResets(s, new Date(2026, 11, 21, 4, 0)); // Monday
  assert.deepEqual(r, { daily: true, weekly: true });
  assert.deepEqual(s.checks.weekly, {});
  assert.equal(s.checks.week, '2026-12-21');
});
