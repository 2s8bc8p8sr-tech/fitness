// A list of intervals played against the clock (spec §13.3): mobility now, runs
// later. The clock stores when it started and how long it was paused, never a
// count of ticks, so the position is right after the phone was locked.
//
// clock: { startedAt: ms, pausedAt: ms | null, pausedMs: ms }

export const startClock = (now) => ({ startedAt: now, pausedAt: null, pausedMs: 0 });

export const elapsed = (clock, now) => Math.max(0, (clock.pausedAt ?? now) - clock.startedAt - clock.pausedMs);

export const pauseClock = (clock, now) => (clock.pausedAt === null ? { ...clock, pausedAt: now } : clock);

export function resumeClock(clock, now) {
  if (clock.pausedAt === null) return clock;
  return { ...clock, pausedAt: null, pausedMs: clock.pausedMs + (now - clock.pausedAt) };
}

export const totalMs = (intervals) => intervals.reduce((sum, i) => sum + i.seconds * 1000, 0);

/** Where in the list: { index, left (ms in this interval), totalLeft, done }. */
export function positionAt(intervals, ms) {
  let start = 0;
  const total = totalMs(intervals);
  for (let index = 0; index < intervals.length; index++) {
    const end = start + intervals[index].seconds * 1000;
    if (ms < end) return { index, left: end - ms, totalLeft: total - ms, done: false };
    start = end;
  }
  return { index: intervals.length - 1, left: 0, totalLeft: 0, done: true };
}

/** A clock moved to the start of interval `index` (skip and back). */
export function seekClock(intervals, index, now, paused) {
  const before = totalMs(intervals.slice(0, index));
  return { startedAt: now - before, pausedAt: paused ? now : null, pausedMs: 0 };
}
