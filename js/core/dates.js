// Plan time (spec §8). Pure functions: no DOM, no storage, no timers.
//
// An "app day" runs 04:00 → 04:00 local time, so 01:30 on Tuesday still
// belongs to Monday. A week runs Monday 04:00 → next Monday 04:00.
//
// Days are identified by local calendar keys "YYYY-MM-DD". All arithmetic on
// keys is done in UTC (Date.UTC), where every day is exactly 24 h long, so a
// daylight-saving switch (a 23 h or 25 h local day) can never shift a key.

export const DAY_START_HOUR = 4;
export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const MS_PER_DAY = 86_400_000;

const pad = (n) => String(n).padStart(2, '0');

/** Key for a calendar date; month is 0-based and may overflow (Date.UTC normalizes). */
export function toKey(year, month, day) {
  const d = new Date(Date.UTC(year, month, day));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function isKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  return toKey(y, m - 1, d) === value;
}

function keyToUtc(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return toKey(y, m - 1, d + n);
}

/** Whole days from key a to key b (b − a). */
export function daysBetween(a, b) {
  return Math.round((keyToUtc(b) - keyToUtc(a)) / MS_PER_DAY);
}

/** 0 = Monday … 6 = Sunday. */
export function dayIndex(key) {
  return (new Date(keyToUtc(key)).getUTCDay() + 6) % 7;
}

export function weekdayName(key) {
  return WEEKDAYS[dayIndex(key)];
}

export function isWeekend(key) {
  return dayIndex(key) >= 5;
}

/** The app day a moment belongs to. Before 04:00 it is still the previous day. */
export function appDay(now) {
  const t = now instanceof Date ? now : new Date(now);
  const key = toKey(t.getFullYear(), t.getMonth(), t.getDate());
  return t.getHours() < DAY_START_HOUR ? addDays(key, -1) : key;
}

/** Monday of the week that contains this day key. */
export function mondayOf(key) {
  return addDays(key, -dayIndex(key));
}

/** The week a moment belongs to, as its Monday's key. Starts Monday 04:00. */
export function weekKey(now) {
  return mondayOf(appDay(now));
}

/**
 * plan week = floor((this Monday − start Monday) / 7) + 1 − repeats  (§8.2)
 * Never below 1: before the start date, or after more repeats than weeks
 * passed, the plan simply stays on week 1.
 */
export function planWeek(startKey, now, repeats = 0) {
  return planWeekOn(startKey, weekKey(now), repeats);
}

/** The plan week of the week that starts on this monday. */
export function planWeekOn(startKey, mondayKey, repeats = 0) {
  const weeks = Math.floor(daysBetween(mondayOf(startKey), mondayKey) / 7);
  return Math.max(1, weeks + 1 - repeats);
}

/** Which resets are due, comparing the stored day and week keys with now. */
export function resetsDue(storedDay, storedWeek, now) {
  return {
    daily: storedDay !== appDay(now),
    weekly: storedWeek !== weekKey(now),
  };
}
