// One timer for everything that follows the time of day: it wakes at the start
// of each minute, and only while the app is visible (§20.5).

const listeners = new Set();
let timer = null;

function schedule() {
  clearTimeout(timer);
  timer = null;
  if (document.visibilityState !== 'visible' || !listeners.size) return;
  timer = setTimeout(() => {
    for (const fn of listeners) fn();
    schedule();
  }, 60_000 - (Date.now() % 60_000) + 20);
}

/** Run fn at the start of every minute while the app is visible. */
export function onMinute(fn) {
  if (!listeners.size) document.addEventListener('visibilitychange', schedule);
  listeners.add(fn);
  if (!timer) schedule();
}
