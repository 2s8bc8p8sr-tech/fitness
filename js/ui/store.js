// The one place mutable app state lives (spec §20.2). Every change goes
// through update(), which notifies subscribers and saves (§3.8).

import * as storage from './storage.js';

let state = null;
const subscribers = new Set();

export function init(initial) {
  state = initial;
}

export function get() {
  return state;
}

/** Mutate the state in `fn`, then re-render and save. */
export function update(fn) {
  fn(state);
  notify();
  storage.scheduleSave(state);
}

/** Replace the whole state (import, reset all data). */
export function replace(next) {
  state = next;
  notify();
  storage.scheduleSave(state);
}

export function subscribe(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

function notify() {
  for (const fn of subscribers) fn(state);
}
