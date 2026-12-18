// Shopping list (spec §10.6). Pure: built from the stock, the reasons saved
// by `add missing to shopping`, and the current prep plan.

import { stockOf, setStock, getPrepPlan, ingredientsOf, getRecipe, missingFor } from './food.js';

/**
 * Every ingredient in `need` or `low`, in store-section order, each with a
 * reason: a saved `for <recipe>`, then `for <prep plan>`, then `low`.
 * Returns [{ section, items: [{ id, name, stock, reason }] }].
 */
export function buildList(state, data, planId, sections) {
  const plan = planId ? getPrepPlan(data, planId) : null;
  const planIngredients = new Set(plan ? ingredientsOf(data, plan.recipes) : []);
  const planLabel = plan ? `for prep ${plan.id}` : '';
  const groups = sections.map((section) => ({ section, items: [] }));
  const bySection = new Map(groups.map((g) => [g.section, g]));
  for (const ing of data.ingredients ?? []) {
    const stock = stockOf(state, data, ing.id);
    if (stock === 'have') continue;
    let reason = '';
    if (state.shoppingFor?.[ing.id]) reason = `for ${state.shoppingFor[ing.id]}`;
    else if (planIngredients.has(ing.id)) reason = planLabel;
    else if (stock === 'low') reason = 'low';
    (bySection.get(ing.section) ?? bySection.get('other'))?.items.push({ id: ing.id, name: ing.name, stock, reason });
  }
  return groups.filter((g) => g.items.length);
}

export const listCount = (groups) => groups.reduce((n, g) => n + g.items.length, 0);

/** `bought`: set to have, which also drops its saved reason. */
export function bought(state, data, id) {
  setStock(state, data, id, 'have');
}

/**
 * `add missing to shopping` (§10.6): set the missing ingredients to `need`
 * and remember why. Missing components add the missing ingredients of the
 * prep recipe that makes them. Returns the ids added.
 */
export function addMissing(state, data, ingredientIds, forName) {
  state.shoppingFor ??= {};
  for (const id of ingredientIds) {
    setStock(state, data, id, 'need');
    state.shoppingFor[id] = forName;
  }
  return ingredientIds;
}

/** The ingredients to add for a recipe, including what its missing components need. */
export function missingIngredientsFor(state, data, recipe) {
  const ids = new Set();
  for (const m of missingFor(state, data, recipe, { hints: false })) {
    if (m.kind === 'ingredient') ids.add(m.id);
    else {
      const maker = (data.recipes ?? []).find((r) => r.produces?.some((p) => p.component === m.id));
      if (maker) {
        for (const q of getRecipe(data, maker.id).requires) {
          if (q.ingredient && !q.optional && stockOf(state, data, q.ingredient) === 'need') ids.add(q.ingredient);
        }
      }
    }
  }
  return [...ids];
}
