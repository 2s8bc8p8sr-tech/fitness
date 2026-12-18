// The content files gathered into one object, in the shape js/core expects.

import { ingredients, SECTIONS } from '../data/ingredients.js';
import { components, STORAGE_NOTE } from '../data/components.js';
import { recipes } from '../data/recipes.js';
import { prepPlans } from '../data/prepplans.js';

export const FOOD = { ingredients, components, recipes, prepPlans };
export { SECTIONS as STORE_SECTIONS, STORAGE_NOTE };
