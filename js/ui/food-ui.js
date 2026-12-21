// Food views shared by the food section and today: recipe rows and the meal
// swap menus. Each function only renders and wires events; the logic lives in
// js/core/food.js.

import { h } from './dom.js';
import { appDay } from '../core/dates.js';
import {
  availability, swapOptions, swapToday, swapAlways, resetMeal, getRecipe, portionsOf, ingredientCount,
  isMade, undoMade, madeIt, mealFor, enjoyText,
} from '../core/food.js';
import { openMenu } from './components/menu.js';
import { FOOD } from './content.js';
import { MSG } from './strings.js';

export const today = () => appDay(new Date());

/** `≈ 800 kcal · 50 g protein` (§3.12: rounded estimates with ≈). */
export function nutritionText(recipe) {
  const e = recipe.estimate;
  const kcal = Math.round(e.kcal / 10) * 10;
  return `≈ ${kcal} kcal · ${Math.round(e.proteinG)} g protein`;
}

export function timeText(recipe) {
  return recipe.totalMinutes > recipe.activeMinutes
    ? `${recipe.activeMinutes} min · ${recipe.totalMinutes} min total`
    : `${recipe.activeMinutes} min`;
}

/** The colored class for an availability status. */
export const statusClass = (status) => (status === 'ready' ? 'text-primary' : status === 'blocked' ? 'text-secondary' : '');

/** A recipe row for the meals tab: name, time and nutrition, what's missing. */
export function recipeRow(state, recipe, { onOpen } = {}) {
  const a = availability(state, FOOD, recipe);
  const right = h(`span.${statusClass(a.status) || 'text-secondary'}`, {}, a.status === 'ready' ? 'ready' : a.status === 'almost' ? 'almost' : `${a.missing.length} missing`);
  const count = ingredientCount(FOOD, recipe);
  const detail = a.status === 'ready' ? '' : ` · ${a.text.replace(/^almost — /, '')}`;
  const row = h('button.row-tap', { type: 'button', 'data-recipe': recipe.id },
    h('span', {}, recipe.name, h('span.meta', {}, `${count} ingredient${count === 1 ? '' : 's'} · ${timeText(recipe)} · ${nutritionText(recipe)}${detail}`)),
    right,
  );
  row.addEventListener('click', () => onOpen?.(recipe));
  return row;
}

/** `made it` for a slot of today; a second tap takes it back. */
export function toggleMade(ctx, slot) {
  const { store } = ctx;
  const day = today();
  if (isMade(store.get(), day, slot)) { store.update((s) => undoMade(s, slot, day)); return; }
  const meal = mealFor(store.get(), FOOD, slot, day);
  if (!meal) return;
  let used = 0;
  store.update((s) => { used = madeIt(s, meal.recipe, slot, day); });
  ctx.message(enjoyText(used));
}

/** `pasta sauce — 3 portions` */
export function portionsText(n) {
  return `${n} portion${n === 1 ? '' : 's'}`;
}

/**
 * Long press on a meal in meals today (§10.7): swap today / swap always /
 * reset to default. Swaps open a second menu listing the other recipes for the
 * slot, sorted by availability.
 */
export function openMealMenu(ctx, slot, currentId, { x, y }) {
  const { store } = ctx;
  const day = today();
  const pick = (apply) => {
    const options = swapOptions(store.get(), FOOD, slot, currentId);
    if (!options.length) { ctx.message(MSG.noSwaps); return; }
    openMenu({
      x, y,
      items: options.slice(0, 12).map((r) => {
        const a = availability(store.get(), FOOD, r);
        return { label: r.name, detail: a.status === 'ready' ? 'ready' : a.text, onSelect: () => store.update((s) => apply(s, r.id)) };
      }),
    });
  };
  openMenu({
    x, y,
    items: [
      { label: 'swap today', onSelect: () => pick((s, id) => swapToday(s, slot, id)) },
      { label: 'swap always', onSelect: () => pick((s, id) => swapAlways(s, slot, id, day)) },
      'separator',
      { label: 'reset to default', onSelect: () => store.update((s) => resetMeal(s, slot, day)) },
    ],
  });
}

export { getRecipe, portionsOf };
