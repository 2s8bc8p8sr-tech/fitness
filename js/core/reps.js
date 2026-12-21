// Reps per set (replaces "did you hit the top?" from memory). Only the newest
// session of each exercise is kept, plus the one before it to compare with.
// Pure functions.
//
// state.reps[exerciseId] = { session, kg, sets, prev }: session names one
// workout (week, day and session), sets holds the reps of set 1, 2, 3… (null =
// not done), prev is the same for the session before, or null.

import { answerTop, isWeighted, loadOf } from './progression.js';

export const sessionId = (state, key) => `${state.checks.week}/${key}`;

/** Reps of this workout, by set. */
export function repsNow(state, exerciseId, session) {
  const r = state.reps[exerciseId];
  return r?.session === session ? r.sets : [];
}

/** The session before this workout: { kg, sets } or null. */
export function repsBefore(state, exerciseId, session) {
  const r = state.reps[exerciseId];
  return (r?.session === session ? r.prev : r) ?? null;
}

/** What a set starts at: the same set last time at this load, else the low end of the range. */
export function startReps(state, entry, session, n) {
  const before = repsBefore(state, entry.exercise.id, session);
  const same = before && before.kg === loadOf(state, entry.exercise);
  return (same ? before.sets[n - 1] : null) ?? (entry.reps === 'max' ? 1 : entry.reps[0]);
}

/**
 * Save the reps of set n (null = the set was cleared). When every set reaches
 * the top of the range, the load goes up next time (§11.6).
 */
export function saveReps(state, entry, session, n, reps, day) {
  const { exercise } = entry;
  const kg = loadOf(state, exercise);
  let r = state.reps[exercise.id];
  if (r?.session !== session) {
    if (reps === null) return;
    r = { session, kg, sets: [], prev: r ? { kg: r.kg, sets: r.sets } : null };
    state.reps[exercise.id] = r;
  }
  r.kg = kg;
  while (r.sets.length < n) r.sets.push(null);
  r.sets[n - 1] = reps;
  if (isWeighted(exercise) && entry.reps !== 'max') {
    const top = Array.from({ length: entry.sets }, (_, i) => r.sets[i] ?? 0).every((x) => x >= entry.reps[1]);
    answerTop(state, exercise, top, day);
  }
}

/** `last time — 12 kg: 10 · 9 · 8`, or ''. */
export function beforeText(state, entry, session) {
  const before = repsBefore(state, entry.exercise.id, session);
  const sets = before?.sets.filter((x) => x !== null) ?? [];
  if (!sets.length) return '';
  return `last time — ${before.kg ? `${before.kg} kg: ` : ''}${sets.join(' · ')}`;
}
