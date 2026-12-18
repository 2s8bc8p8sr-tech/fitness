// Wall-clock timers (spec §13.3), used by cook mode now and rest timers later.
// A timer stores when it ends, not a count of ticks, so the remaining time is
// right again after the screen was locked or the app was in the background.
// Paused timers store the milliseconds that were left instead.
//
// timer: { id, label, endsAt?: ms, pausedLeft?: ms, fired: bool }

let counter = 0;

export function startTimer(timers, { id, label, seconds }, now) {
  const timer = { id: id ?? `t${now}-${counter++}`, label, endsAt: now + seconds * 1000, fired: false };
  return [...timers.filter((t) => t.id !== timer.id), timer];
}

/** Milliseconds left (never negative). */
export function remaining(timer, now) {
  if (timer.pausedLeft !== undefined) return timer.pausedLeft;
  return Math.max(0, timer.endsAt - now);
}

export const isPaused = (timer) => timer.pausedLeft !== undefined;
export const isEnded = (timer, now) => !isPaused(timer) && now >= timer.endsAt;

export function pause(timer, now) {
  if (isPaused(timer) || isEnded(timer, now)) return timer;
  const { endsAt, ...rest } = timer;
  return { ...rest, pausedLeft: Math.max(0, endsAt - now) };
}

export function resume(timer, now) {
  if (!isPaused(timer)) return timer;
  const { pausedLeft, ...rest } = timer;
  return { ...rest, endsAt: now + pausedLeft };
}

/** Add time to a running or paused timer (`+1 min`). */
export function addTime(timer, ms, now) {
  if (isPaused(timer)) return { ...timer, pausedLeft: timer.pausedLeft + ms };
  return { ...timer, endsAt: Math.max(timer.endsAt, now) + ms, fired: false };
}

/**
 * Timers that ended and haven't been announced yet. When several ended while
 * the app was away, the caller plays one cue for all of them (§13.3: only the
 * latest cue plays).
 */
export function newlyEnded(timers, now) {
  return timers.filter((t) => !t.fired && isEnded(t, now));
}

/** m:ss, or h:mm:ss from an hour. Rounds up so 0:00 shows only at the end. */
export function formatClock(ms) {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
