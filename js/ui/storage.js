// localStorage adapter (spec §19.1). Saves are debounced 300 ms and flushed
// when the app is hidden. If the stored data couldn't be read, nothing is
// written until the owner explicitly imports a backup or resets all data, so
// the unreadable data stays in place to be copied (§19.2).

import { defaultState, parseStored, serialize } from '../core/state.js';

export const KEY = 'rtf.state';
const DEBOUNCE_MS = 300;

let timer = null;
let pending = null;
let locked = false;

/** → { state, firstRun?, error?, raw? } */
export function load(now = new Date()) {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch (error) {
    return { state: defaultState(now), error: String(error), raw: null };
  }
  if (raw === null) return { state: defaultState(now), firstRun: true };
  const result = parseStored(raw, now);
  if (result.ok) return { state: result.state };
  locked = true;
  return { state: defaultState(now), error: result.error, raw };
}

export function isLocked() {
  return locked;
}

/** Allow saving again (after an import or a full reset). */
export function unlock() {
  locked = false;
}

export function scheduleSave(state) {
  if (locked) return;
  pending = state;
  clearTimeout(timer);
  timer = setTimeout(flush, DEBOUNCE_MS);
}

export function flush() {
  clearTimeout(timer);
  timer = null;
  if (!pending || locked) return;
  try {
    localStorage.setItem(KEY, serialize(pending));
  } catch (error) {
    console.warn('road to fitness: saving failed', error);
  }
  pending = null;
}

/** Ask the browser to keep our storage (best effort, once). */
export function requestPersist() {
  navigator.storage?.persist?.().catch(() => {});
}
