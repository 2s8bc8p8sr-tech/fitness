// food (spec §7.3). Milestone 1: the sub-tab row only.

import { createTabbedSection } from './tabbed.js';

export function createFood() {
  return createTabbedSection('food', ['meals', 'prep', 'groceries', 'shopping']);
}
