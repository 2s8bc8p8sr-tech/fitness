import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState } from '../js/core/state.js';
import { setStock, stockOf, getRecipe } from '../js/core/food.js';
import { buildList, bought, undoBought, addMissing, listCount, missingIngredientsFor } from '../js/core/shopping.js';

const SECTIONS = ['produce', 'meat', 'dairy & eggs', 'pantry', 'frozen', 'other'];
const data = {
  ingredients: [
    { id: 'beef', name: 'beef', section: 'meat' },
    { id: 'onions', name: 'onions', section: 'produce' },
    { id: 'pasta', name: 'pasta', section: 'pantry', carb: true },
    { id: 'milk', name: 'milk', section: 'dairy & eggs' },
    { id: 'salt', name: 'salt', section: 'pantry', staple: true },
  ],
  components: [{ id: 'sauce', name: 'pasta sauce', tag: 'sauce' }],
  recipes: [
    { id: 'make-sauce', name: 'sauce', slots: ['prep'], requires: [{ ingredient: 'beef' }, { ingredient: 'onions' }], produces: [{ component: 'sauce', portions: 3 }], uses: [], steps: [] },
    { id: 'beef-pasta', name: 'beef pasta', slots: ['dinner'], requires: [{ ingredient: 'pasta' }, { component: 'sauce', amount: 1 }], uses: [], steps: [] },
  ],
  prepPlans: [{ id: 'b', name: 'prep b', recipes: ['make-sauce'] }],
};

function stocked() {
  const s = defaultState(new Date(2026, 0, 5, 12));
  for (const i of data.ingredients) setStock(s, data, i.id, 'have');
  return s;
}

test('list holds need and low items, grouped in store-section order', () => {
  const s = stocked();
  setStock(s, data, 'pasta', 'need');
  setStock(s, data, 'beef', 'low');
  setStock(s, data, 'onions', 'need');
  setStock(s, data, 'salt', 'low');
  const groups = buildList(s, data, null, SECTIONS);
  assert.deepEqual(groups.map((g) => g.section), ['produce', 'meat', 'pantry']);
  assert.deepEqual(groups[2].items.map((i) => i.id), ['pasta', 'salt']);
  assert.equal(listCount(groups), 4);
});

test('reasons: saved recipe, then prep plan, then low', () => {
  const s = stocked();
  setStock(s, data, 'beef', 'low');
  setStock(s, data, 'milk', 'low');
  addMissing(s, data, ['pasta'], 'beef pasta');
  const items = buildList(s, data, 'b', SECTIONS).flatMap((g) => g.items);
  const reason = (id) => items.find((i) => i.id === id).reason;
  assert.equal(reason('pasta'), 'for beef pasta');
  assert.equal(reason('beef'), 'for prep b');
  assert.equal(reason('milk'), 'low');
});

test('bought sets have and clears the reason', () => {
  const s = stocked();
  addMissing(s, data, ['pasta'], 'beef pasta');
  assert.equal(stockOf(s, data, 'pasta'), 'need');
  bought(s, data, 'pasta');
  assert.equal(stockOf(s, data, 'pasta'), 'have');
  assert.equal(s.shoppingFor.pasta, undefined);
  assert.equal(listCount(buildList(s, data, null, SECTIONS)), 0);
});

test('missing ingredients for a recipe include what its missing components need', () => {
  const s = stocked();
  setStock(s, data, 'pasta', 'need');
  setStock(s, data, 'onions', 'need');
  assert.deepEqual(missingIngredientsFor(s, data, getRecipe(data, 'beef-pasta')).sort(), ['onions', 'pasta']);
});

test('bought all and undo put everything back', () => {
  const s = stocked();
  setStock(s, data, 'beef', 'low');
  addMissing(s, data, ['pasta'], 'beef pasta');
  const snap = bought(s, data, ['beef', 'pasta']);
  assert.equal(listCount(buildList(s, data, null, SECTIONS)), 0);
  undoBought(s, snap);
  assert.equal(stockOf(s, data, 'beef'), 'low');
  assert.equal(stockOf(s, data, 'pasta'), 'need');
  assert.equal(s.shoppingFor.pasta, 'beef pasta');
});