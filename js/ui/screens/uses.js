// `what can I make with this` (shortcut): tap a stored batch to see the meals
// that use that component, ready first, and the prep recipe that makes it.

import { h } from '../dom.js';
import { openSheet } from '../components/sheet.js';
import { getComponent, makerOf, recipesUsing } from '../../core/food.js';
import { FOOD } from '../content.js';
import { recipeRow } from '../food-ui.js';
import { openRecipe } from './recipe.js';

export function openUses(ctx, componentId) {
  const { store } = ctx;
  const comp = getComponent(FOOD, componentId);
  const list = h('div.list');
  const makerList = h('div.list');
  const sheet = openSheet({
    title: `${comp?.name ?? componentId} — what you can make`,
    body: [list, h('h3.sub-heading', {}, 'prep recipe'), makerList],
    onClose: () => unsubscribe(),
  });

  function render(state) {
    const recipes = recipesUsing(state, FOOD, componentId);
    list.replaceChildren(...(recipes.length
      ? recipes.map((r) => recipeRow(state, r, { onOpen: () => openRecipe(ctx, r.id) }))
      : [h('p.empty', {}, 'no meals use this')]));
    const maker = makerOf(state, FOOD, componentId);
    makerList.replaceChildren(...(maker ? [recipeRow(state, maker, { onOpen: () => openRecipe(ctx, maker.id) })] : []));
    makerList.previousElementSibling.hidden = !maker;
  }

  const unsubscribe = store.subscribe(render);
  render(store.get());
  return sheet;
}
