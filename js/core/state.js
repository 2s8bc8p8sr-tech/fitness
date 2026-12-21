// The one persisted document (spec §19): defaults, migrations, resets and
// backup validation. Pure: the localStorage adapter lives in js/ui/storage.js.

import { appDay, weekKey, isKey, planWeekOn } from './dates.js';

export const SCHEMA_VERSION = 1;
export const SECTIONS = ['today', 'food', 'train', 'timeline', 'health'];
export const HABITS = ['sleep', 'water', 'creatine', 'steps', 'screens'];

/** The light preset; also the starting point for custom colors. */
export const LIGHT_COLORS = Object.freeze({
  bg: '#FFFFFF', panel: '#FFFFFF', details: '#3A3A3A', text: '#000000',
  disabled: '#A0A0A0', destructive: '#D32F2F', primary: '#2E8B57', outside: '#F0F0F0',
});

export function defaultSettings() {
  return {
    // appearance
    theme: 'follow system',
    colors: { ...LIGHT_COLORS },
    radius: 6,
    shadows: true,
    fluid: true,
    uiScale: 100,
    animations: 'follow system',
    animationSpeed: 1,
    // plan
    program: 'core-ab',
    runPlan: 'c25',
    prepPlan: 'rotate',
    restTimer: 120,
    // sections
    sections: Object.fromEntries(SECTIONS.map((s) => [s, true])),
    habits: Object.fromEntries(HABITS.map((h) => [h, true])),
    // sound
    voiceCues: true,
    beeps: true,
    overMusic: false,
  };
}

export function defaultState(now = new Date()) {
  return {
    schemaVersion: SCHEMA_VERSION,
    createdAt: appDay(now),
    settings: defaultSettings(),
    // runPlanWeek: the plan week in which the run plan was chosen.
    // repeatNext: `repeat this week` was tapped; it counts from next monday.
    plan: { startDate: weekKey(now), repeats: 0, repeatNext: false, runPlanWeek: null },
    // The week before this one, until its question is answered: { week, plan,
    // sessions }, plan being its plan week (see weekToRepeat in training.js).
    lastWeek: null,
    // The last app day of a holiday, or null (weekend timeline and meals).
    dayOffUntil: null,
    // Checks carry the day / week they belong to; resets clear them (§8.1).
    checks: { day: appDay(now), week: weekKey(now), daily: {}, weekly: {} },
    ui: { lastSection: 'today' },
    // First-run setup card (§18): which steps are finished.
    setup: { startDate: false, groceries: false },
    lastBackup: null,
    // Food (§10). stock is sparse: missing ids use the default (staples have,
    // the rest need). components are stored batches. mealPlan holds the
    // "swap always" choices per kind of day. shoppingFor holds the reason an
    // item was added (`for beef pasta`). nextBatch numbers batch ids.
    stock: {},
    components: [],
    nextBatch: 0,
    mealPlan: { weekday: {}, weekend: {} },
    shoppingFor: {},
    // Cook mode (§10.4): the open session and its running timers, kept so a
    // reload or an app switch comes back to the same step and the right time.
    cook: null,
    timers: [],
    // Training (§11, §12). loads and stages are per exercise id; hitTop holds
    // the app day of a `yes` to "hit the top of the range". exerciseSwaps are
    // the "swap always" choices per session and entry. equipment.plates counts
    // extra pairs per size. mobility is the running mobility clock.
    loads: {},
    hitTop: {},
    stages: {},
    // Reps of the newest session per exercise, and of the one before it (reps.js).
    reps: {},
    exerciseSwaps: {},
    firstPullUp: false,
    equipment: { owned: {}, plates: { 1.25: 0, 2.5: 0, 5: 0, 10: 0 } },
    mobility: null,
    // The run in progress (§13): its clock, interval list and planned day.
    run: null,
    // Timeline (§14): an edited template per kind of day, null while it's still
    // the suggested one. next numbers the ids of added entries.
    timeline: { weekday: null, weekend: null, next: 1 },
    // The two newest weigh-ins (§15.2), see js/core/health.js.
    weighIn: { lastWeek: null, thisWeek: null, week: null, weeksBetween: 1, lowBefore: false },
    // One-time notices that were shown.
    notices: {},
  };
}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Fill every field missing from `target` with the default, recursively.
 * Fields the defaults don't know about are kept (§19.2: unknown fields are kept).
 */
export function fillDefaults(target, defaults) {
  for (const [key, def] of Object.entries(defaults)) {
    if (!(key in target)) target[key] = structuredClone(def);
    else if (isPlainObject(def) && isPlainObject(target[key])) fillDefaults(target[key], def);
  }
  return target;
}

// MIGRATIONS[n] turns a version-n document into version n+1. Documents without
// a schemaVersion are treated as version 0 (pre-release data).
const MIGRATIONS = {
  0: (doc) => { doc.schemaVersion = 1; return doc; },
};

/** Run migrations up to SCHEMA_VERSION, then fill defaults. Throws on bad input. */
export function migrate(raw, now = new Date()) {
  if (!isPlainObject(raw)) throw new Error('state is not an object');
  let doc = structuredClone(raw);
  let version = doc.schemaVersion ?? 0;
  if (!Number.isInteger(version) || version < 0) throw new Error('bad schemaVersion');
  if (version > SCHEMA_VERSION) throw new Error('state is from a newer version of the app');
  while (version < SCHEMA_VERSION) {
    doc = MIGRATIONS[version](doc);
    version = doc.schemaVersion;
  }
  return fillDefaults(doc, defaultState(now));
}

/** Parse stored text. Never throws: returns { ok, state } or { ok: false, error }. */
export function parseStored(text, now = new Date()) {
  try {
    return { ok: true, state: migrate(JSON.parse(text), now) };
  } catch (error) {
    return { ok: false, error: String(error?.message ?? error) };
  }
}

/** Shape check for an imported backup (§19.3). */
export function isValidBackup(doc) {
  if (!isPlainObject(doc)) return false;
  if (!Number.isInteger(doc.schemaVersion) || doc.schemaVersion < 1 || doc.schemaVersion > SCHEMA_VERSION) return false;
  if (!isPlainObject(doc.settings) || !isPlainObject(doc.plan)) return false;
  if (!isKey(doc.plan.startDate)) return false;
  return true;
}

/** Parse and validate backup text; returns the migrated state or null. */
export function parseBackup(text, now = new Date()) {
  let doc;
  try { doc = JSON.parse(text); } catch { return null; }
  if (!isValidBackup(doc)) return null;
  try { return migrate(doc, now); } catch { return null; }
}

export function serialize(state) {
  return JSON.stringify(state);
}

/**
 * Apply the daily (04:00) and weekly (Monday 04:00) resets that are due,
 * computed from the stored keys, so nothing depends on the app being open at
 * 04:00 (§8.1). Mutates and returns what was reset.
 */
export function applyResets(state, now = new Date()) {
  const day = appDay(now);
  const week = weekKey(now);
  const checks = state.checks;
  const daily = checks.day !== day;
  const weekly = checks.week !== week;
  if (daily) { checks.daily = {}; checks.day = day; }
  if (weekly) {
    const { plan } = state;
    state.lastWeek = {
      week: checks.week,
      plan: planWeekOn(plan.startDate, checks.week, plan.repeats),
      sessions: checks.weekly.sessions ?? {},
    };
    if (plan.repeatNext) { plan.repeats += 1; plan.repeatNext = false; }
    checks.weekly = {};
    checks.week = week;
  }
  return { daily, weekly };
}
