// Keep the screen on (spec §13.6) during cook mode, and later runs and
// workouts. The lock is dropped by the system when the app is hidden, so it is
// requested again when the app becomes visible. Best effort: where the API is
// missing nothing happens (the run screen shows a one-time notice).

let wanted = 0;
let sentinel = null;

async function request() {
  if (!('wakeLock' in navigator) || sentinel || document.visibilityState !== 'visible') return;
  try {
    sentinel = await navigator.wakeLock.request('screen');
    sentinel.addEventListener('release', () => { sentinel = null; });
  } catch {
    sentinel = null;
  }
}

export const wakeLockSupported = () => 'wakeLock' in navigator;

/** Hold the lock until the returned function is called. */
export function keepAwake() {
  wanted += 1;
  request();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    wanted = Math.max(0, wanted - 1);
    if (!wanted && sentinel) { sentinel.release().catch(() => {}); sentinel = null; }
  };
}

document.addEventListener('visibilitychange', () => {
  if (wanted && document.visibilityState === 'visible') request();
});
