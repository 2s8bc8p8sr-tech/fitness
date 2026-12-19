// Habits, the weekly weigh-in and the backup reminder (spec §15, §19.4).
// Pure functions.

import { counterTap } from './cells.js';
import { daysBetween } from './dates.js';

// ---------- habits (cleared daily) ----------

export const GLASSES = 8;

export const waterCount = (state) => state.checks.daily.water ?? 0;
export function tapWater(state, n) {
  state.checks.daily.water = counterTap(waterCount(state), n);
}

export const habitDone = (state, id) => (id === 'water' ? waterCount(state) >= GLASSES : Boolean(state.checks.daily.habits?.[id]));
export function toggleHabit(state, id) {
  const habits = (state.checks.daily.habits ??= {});
  if (habits[id]) delete habits[id];
  else habits[id] = true;
}

// ---------- weigh-in (§15.2) ----------
// state.weighIn = { lastWeek, thisWeek, week, weeksBetween, lowBefore }: two
// weights, the week (monday) of the newest one, and one flag: the gain before
// this one was low too.

const round1 = (n) => Math.round(n * 10) / 10;

/** Gain per week between the two stored values, or null. */
function weeklyGain(w) {
  if (w.lastWeek === null || w.thisWeek === null) return null;
  return round1(w.thisWeek - w.lastWeek) / Math.max(1, w.weeksBetween);
}
const isLow = (w) => { const gain = weeklyGain(w); return gain !== null && gain < 0.25; };

/** Save a weight for this week. Saving again in the same week corrects it. */
export function saveWeight(state, kg, week) {
  const w = state.weighIn;
  if (w.thisWeek !== null && w.week !== week) {
    w.lowBefore = isLow(w);
    w.lastWeek = w.thisWeek;
    w.weeksBetween = Math.max(1, Math.round(daysBetween(w.week, week) / 7));
  }
  w.thisWeek = round1(kg);
  w.week = week;
}

export const weighedThisWeek = (state, week) => state.weighIn.thisWeek !== null && state.weighIn.week === week;

/** { change: '+0.4 kg' | '', text } for the newest weigh-in, or null without one. */
export function weighInResult(state) {
  const w = state.weighIn;
  if (w.thisWeek === null) return null;
  const gain = weeklyGain(w);
  if (gain === null) return { change: '', text: 'first weigh-in saved' };
  const diff = round1(w.thisWeek - w.lastWeek);
  const change = `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${Math.abs(diff).toFixed(1)} kg`;
  if (gain > 0.5) return { change, text: 'ease off — less milk or peanut butter' };
  if (gain >= 0.25) return { change, text: 'on track' };
  return { change, text: w.lowBefore ? 'add a second smoothie or an extra glass of milk each day' : 'below target — see how next week goes' };
}

// ---------- backup reminder (§19.4) ----------

export function backupDue(state, day) {
  return state.lastBackup ? daysBetween(state.lastBackup, day) >= 30 : daysBetween(state.createdAt, day) >= 7;
}
