// train (spec §7.4). Milestone 1: the sub-tab row only.

import { createTabbedSection } from './tabbed.js';

export function createTrain() {
  return createTabbedSection('train', ['today', 'program', 'library', 'equipment']);
}
