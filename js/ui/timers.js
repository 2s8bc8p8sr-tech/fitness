// Runs the saved timers (spec §13.3). It only ticks while a timer is running
// and the app is visible; on return, ended timers are found from the clock.
// When timers end, one beep and one flash play (several that ended while away
// still get a single cue). Views that show times subscribe to tick().

import { newlyEnded, remaining, isPaused } from '../core/timers.js';
import { beep } from './audio.js';
import { flash } from './flash.js';
import { showMessage } from './components/message.js';
import { MSG } from './strings.js';

/** The id of the rest timer between sets. It is removed when it ends. */
export const REST_ID = 'rest';

let store = null;
let interval = null;
const listeners = new Set();

export function initTimers(theStore) {
  store = theStore;
  store.subscribe(sync);
  document.addEventListener('visibilitychange', sync);
  sync();
}

/** fn(now) every 250 ms while any timer runs. Returns an unsubscribe. */
export function onTick(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function running(state) {
  return (state.timers ?? []).some((t) => !t.fired && !isPaused(t));
}

function sync() {
  const state = store.get();
  check();
  const want = running(state) && document.visibilityState === 'visible';
  if (want && !interval) interval = setInterval(tick, 250);
  if (!want && interval) { clearInterval(interval); interval = null; }
}

function tick() {
  const now = Date.now();
  for (const fn of listeners) fn(now);
  check(now);
}

function check(now = Date.now()) {
  const state = store.get();
  const ended = newlyEnded(state.timers ?? [], now);
  if (!ended.length || document.visibilityState !== 'visible') return;
  const ids = new Set(ended.map((t) => t.id));
  store.update((s) => {
    s.timers = s.timers.filter((t) => t.id !== REST_ID || !ids.has(REST_ID))
      .map((t) => (ids.has(t.id) ? { ...t, fired: true } : t));
  });
  if (ids.has(REST_ID)) showMessage(MSG.nextSet);
  beep(state.settings.beeps);
  flash();
}

export { remaining };
