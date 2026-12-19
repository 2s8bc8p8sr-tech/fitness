// The content files gathered into one object, in the shape js/core expects.

import { ingredients, SECTIONS } from '../data/ingredients.js';
import { components, STORAGE_NOTE } from '../data/components.js';
import { recipes } from '../data/recipes.js';
import { prepPlans } from '../data/prepplans.js';
import { exercises, PATTERNS } from '../data/exercises.js';
import { programs, trainingExtras } from '../data/programs.js';
import { runPlans } from '../data/runplans.js';

export const FOOD = { ingredients, components, recipes, prepPlans };
export const TRAINING = { exercises, programs, extras: trainingExtras, runPlans };
export { PATTERNS };
export { SECTIONS as STORE_SECTIONS, STORAGE_NOTE };
