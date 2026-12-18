// health (spec §7.6). Milestone 1: an empty habits card; habits, the
// weigh-in and guidance arrive in milestone 6.

import { h, card } from '../dom.js';

export function createHealth() {
  const el = h('div', { 'aria-label': 'health' }, card('habits'));
  return { el, update() {} };
}
