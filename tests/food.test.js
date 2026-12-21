import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState } from '../js/core/state.js';
import {
  stockOf, setStock, availability, madeIt, portionsOf, addBatch, ageOf, freshness, eatSoon,
  suggest, mealFor, swapToday, swapAlways, resetMeal, swapOptions, finishPrep, currentPrepPlan,
  cookSteps, planYield, isMade, enjoyText, getRecipe, throwOut, undoMade, makerOf, recipesUsing, missingText,
  isDayOff, dayTotal, mealToday, prepUsed, needsPrep, ingredientCount, byIngredientCount,
} from '../js/core/food.js';

// A small fixture library so the tests don't depend on the real content.
const data = {
  ingredients: [
    { id: 'pasta', name: 'pasta', section: 'pantry', carb: true },
    { id: 'onions', name: 'onions', section: 'produce' },
    { id: 'beef', name: 'beef', section: 'meat' },
    { id: 'cheese', name: 'cheese', section: 'dairy & eggs' },
    { id: 'rice', name: 'rice', section: 'pantry', carb: true },
    { id: 'salt', name: 'salt', section: 'pantry', staple: true },
  ],
  components: [
    { id: 'sauce', name: 'pasta sauce', tag: 'sauce' },
    { id: 'cooked-rice', name: 'cooked rice' },
    { id: 'bowl', name: 'rice bowl' },
  ],
  recipes: [
    { id: 'make-sauce', name: 'sauce', slots: ['prep'], requires: [{ ingredient: 'beef', amount: 1 }, { ingredient: 'onions', amount: 1 }],
      produces: [{ component: 'sauce', portions: 3 }], uses: [], steps: [{ text: 'Cook.', timerSeconds: 600 }] },
    { id: 'make-rice', name: 'rice', slots: ['prep'], requires: [{ ingredient: 'rice', amount: 1 }],
      produces: [{ component: 'cooked-rice', portions: 4 }], uses: [], steps: [{ text: 'Boil.' }, { text: 'Cool.' }] },
    { id: 'pack', name: 'pack', slots: ['prep'], requires: [{ component: 'cooked-rice', amount: 4 }, { ingredient: 'beef', amount: 1 }],
      produces: [{ component: 'bowl', portions: 4 }], uses: [{ component: 'cooked-rice', portions: 4 }], steps: [{ text: 'Pack.' }] },
    { id: 'beef-pasta', name: 'beef pasta', slots: ['dinner'], requires: [{ ingredient: 'pasta', amount: 1 }, { component: 'sauce', amount: 1 }, { ingredient: 'cheese', amount: 1, optional: true }],
      uses: [{ component: 'sauce', portions: 1 }], steps: [{ text: 'Boil.' }] },
    { id: 'bowl-dinner', name: 'bowl', slots: ['dinner', 'lunch'], requires: [{ component: 'bowl', amount: 1 }],
      uses: [{ component: 'bowl', portions: 1 }], steps: [{ text: 'Heat.' }] },
    { id: 'plain-pasta', name: 'plain pasta', slots: ['dinner'], requires: [{ ingredient: 'pasta', amount: 1 }, { ingredient: 'salt', amount: 1 }],
      uses: [], steps: [{ text: 'Boil.' }] },
    { id: 'big', name: 'big', slots: ['dinner'], requires: [{ ingredient: 'beef', amount: 1 }, { ingredient: 'onions', amount: 1 }, { ingredient: 'rice', amount: 1 }],
      uses: [], steps: [{ text: 'Cook.' }] },
  ],
  prepPlans: [{ id: 'a', name: 'prep a', recipes: ['make-rice', 'make-sauce', 'pack'] }],
};

const fresh = () => defaultState(new Date(2026, 0, 5, 12)); // Monday 5 Jan 2026
const r = (id) => getRecipe(data, id);

test('stock defaults: staples have, the rest need; staples never need', () => {
  const s = fresh();
  assert.equal(stockOf(s, data, 'salt'), 'have');
  assert.equal(stockOf(s, data, 'pasta'), 'need');
  setStock(s, data, 'salt', 'need');
  assert.equal(stockOf(s, data, 'salt'), 'low');
});

test('availability: ready, almost, blocked; low counts; optional ignored', () => {
  const s = fresh();
  assert.equal(availability(s, data, r('plain-pasta')).status, 'almost');
  assert.equal(availability(s, data, r('plain-pasta')).text, 'almost — needs pasta');
  setStock(s, data, 'pasta', 'low');
  assert.equal(availability(s, data, r('plain-pasta')).status, 'ready');
  const big = availability(s, data, r('big'));
  assert.equal(big.status, 'blocked');
  assert.equal(big.text, 'needs 3 things');
  addBatch(s, 'sauce', 1, '2026-01-05');
  // cheese is optional and `need`, so beef pasta is ready
  assert.equal(availability(s, data, r('beef-pasta')).status, 'ready');
});

test('availability: "prep first" hint when the component can be made now', () => {
  const s = fresh();
  setStock(s, data, 'pasta', 'have');
  // the sauce has to be made, and beef and onions bought
  assert.equal(availability(s, data, r('beef-pasta')).text, 'needs 3 things');
  setStock(s, data, 'beef', 'have');
  setStock(s, data, 'onions', 'have');
  assert.equal(availability(s, data, r('beef-pasta')).text, 'almost — prep pasta sauce first');
});

test('availability: a packed bowl counts all the prep behind it', () => {
  const s = fresh();
  const bowl = () => availability(s, data, r('bowl-dinner'));
  // bowl, cooked rice, rice, beef
  assert.equal(bowl().status, 'blocked');
  assert.equal(bowl().missing.length, 4);
  setStock(s, data, 'rice', 'have');
  setStock(s, data, 'beef', 'have');
  // everything is in stock, but there are still two preps to do
  assert.deepEqual(bowl().missing.map(missingText), ['prep cooked rice first', 'then prep rice bowl']);
  assert.equal(bowl().status, 'blocked');
  addBatch(s, 'cooked-rice', 4, '2026-01-05');
  assert.equal(bowl().text, 'almost — prep rice bowl first');
  addBatch(s, 'bowl', 1, '2026-01-05');
  assert.equal(bowl().status, 'ready');
});

test('made it: subtracts portions oldest first, removes empty batches, marks the slot', () => {
  const s = fresh();
  addBatch(s, 'sauce', 2, '2026-01-04');
  addBatch(s, 'sauce', 1, '2026-01-02');
  const used = madeIt(s, r('beef-pasta'), 'dinner', '2026-01-05');
  assert.equal(used, 1);
  assert.equal(portionsOf(s, 'sauce'), 2);
  assert.equal(s.components.length, 1, 'the older batch hit 0 and is gone');
  assert.equal(s.components[0].prepDate, '2026-01-04');
  assert.ok(isMade(s, '2026-01-05', 'dinner'));
  assert.equal(enjoyText(1), 'enjoy — 1 portion used');
  assert.equal(enjoyText(0), 'enjoy');
});

test('eat soon ages', () => {
  assert.equal(freshness(0), 'fresh');
  assert.equal(freshness(2), 'fresh');
  assert.equal(freshness(3), 'eat soon');
  assert.equal(freshness(4), 'eat today');
  assert.equal(freshness(5), 'check');
  assert.equal(freshness(9), 'check');
  const s = fresh();
  addBatch(s, 'sauce', 1, '2026-01-01');
  addBatch(s, 'bowl', 1, '2026-01-04');
  assert.equal(ageOf(s.components[0], '2026-01-05'), 4);
  assert.deepEqual(eatSoon(s, '2026-01-05').map((b) => b.component), ['sauce']);
  throwOut(s, s.components[0].id);
  assert.equal(eatSoon(s, '2026-01-05').length, 0);
});

test('the suggester prefers recipes using the oldest components', () => {
  const s = fresh();
  setStock(s, data, 'pasta', 'have');
  addBatch(s, 'bowl', 2, '2026-01-04');
  addBatch(s, 'sauce', 2, '2026-01-01');
  assert.deepEqual(suggest(s, data, 'dinner', '2026-01-05').map((x) => x.id), ['beef-pasta', 'bowl-dinner', 'plain-pasta']);
  s.components = [];
  addBatch(s, 'bowl', 2, '2026-01-01');
  addBatch(s, 'sauce', 2, '2026-01-04');
  assert.deepEqual(suggest(s, data, 'dinner', '2026-01-05').map((x) => x.id), ['bowl-dinner', 'beef-pasta', 'plain-pasta']);
});

test('meal plan: today swap, always swap, reset, suggested', () => {
  const s = fresh();
  const day = '2026-01-05';
  // no stored components and nothing in stock: dinner falls back to the closest recipe
  setStock(s, data, 'pasta', 'have');
  const dinner = mealFor(s, data, 'dinner', day);
  assert.equal(dinner.recipe.id, 'plain-pasta');
  assert.equal(dinner.source, 'suggested');
  swapToday(s, 'dinner', 'big');
  assert.equal(mealFor(s, data, 'dinner', day).recipe.id, 'big');
  assert.equal(mealFor(s, data, 'dinner', day).source, 'today');
  swapAlways(s, 'dinner', 'bowl-dinner', day);
  assert.equal(s.mealPlan.weekday.dinner, 'bowl-dinner');
  assert.equal(mealFor(s, data, 'dinner', day).source, 'always');
  assert.equal(mealFor(s, data, 'dinner', '2026-01-10').source, 'suggested', 'weekend plan is separate');
  resetMeal(s, 'dinner', day);
  assert.equal(mealFor(s, data, 'dinner', day).recipe.id, 'plain-pasta');
  const options = swapOptions(s, data, 'dinner', 'plain-pasta').map((x) => x.id);
  assert.equal(options[0], 'beef-pasta', 'almost comes before blocked');
  assert.ok(!options.includes('plain-pasta'));
});

test('prep plans: rotation, steps, finishing stores net portions', () => {
  assert.equal(currentPrepPlan('rotate', 1), 'a');
  assert.equal(currentPrepPlan('rotate', 2), 'b');
  assert.equal(currentPrepPlan('rotate', 3), 'c');
  assert.equal(currentPrepPlan('rotate', 4), 'a');
  assert.equal(currentPrepPlan('b', 1), 'b');
  const steps = cookSteps(data, data.prepPlans[0].recipes);
  assert.equal(steps.length, 4);
  assert.equal(steps[0].recipe, 'make-rice');
  assert.equal(steps[2].timerSeconds, 600);
  const s = fresh();
  const net = finishPrep(s, data, data.prepPlans[0].recipes, '2026-01-04');
  assert.equal(net, 7, '4 rice + 3 sauce + 4 bowls − 4 rice packed');
  assert.equal(portionsOf(s, 'cooked-rice'), 0);
  assert.equal(portionsOf(s, 'bowl'), 4);
  assert.deepEqual(planYield(data, 'a'), [{ component: 'sauce', portions: 3 }, { component: 'bowl', portions: 4 }]);
});

test('real content: prep a stores 17 portions, as in the spec', async () => {
  const { loadData } = await import('../tools/validate-data.js');
  const real = await loadData();
  const s = fresh();
  assert.equal(finishPrep(s, real, real.prepPlans.find((p) => p.id === 'a').recipes, '2026-01-04'), 17);
});

test('made it can be undone: the portions go back to their batch', () => {
  const s = fresh();
  addBatch(s, 'sauce', 1, '2026-01-02');
  madeIt(s, r('beef-pasta'), 'dinner', '2026-01-05');
  assert.equal(portionsOf(s, 'sauce'), 0);
  undoMade(s, 'dinner', '2026-01-05');
  assert.equal(portionsOf(s, 'sauce'), 1);
  assert.equal(s.components[0].prepDate, '2026-01-02');
  assert.ok(!isMade(s, '2026-01-05', 'dinner'));
});
test('links: the prep recipe for a component, and the meals that use it', () => {
  const s = fresh();
  assert.equal(makerOf(s, data, 'sauce').id, 'make-sauce');
  assert.equal(makerOf(s, data, 'nothing'), null);
  setStock(s, data, 'pasta', 'have');
  addBatch(s, 'sauce', 1, '2026-01-05');
  assert.deepEqual(recipesUsing(s, data, 'sauce').map((x) => x.id), ['beef-pasta']);
  assert.deepEqual(recipesUsing(s, data, 'bowl').map((x) => x.id), ['bowl-dinner']);
});

test('food of 5 or more days old is never counted, suggested or used', () => {
  const s = fresh();
  setStock(s, data, 'pasta', 'have');
  addBatch(s, 'sauce', 2, '2025-12-31'); // 5 days
  assert.equal(portionsOf(s, 'sauce'), 0);
  assert.notEqual(availability(s, data, r('beef-pasta')).status, 'ready');
  assert.equal(mealFor(s, data, 'dinner', '2026-01-05').recipe.id, 'plain-pasta');
  addBatch(s, 'sauce', 1, '2026-01-01'); // 4 days
  assert.equal(mealFor(s, data, 'dinner', '2026-01-05').recipe.id, 'beef-pasta');
  madeIt(s, r('beef-pasta'), 'dinner', '2026-01-05');
  assert.deepEqual(s.components.map((b) => [b.prepDate, b.portions]), [['2025-12-31', 2]], 'the old batch is left to throw out');
});

test('a day off uses the weekend meals until its last day', () => {
  const s = fresh();
  swapAlways(s, 'dinner', 'big', '2026-01-10');
  assert.notEqual(mealFor(s, data, 'dinner', '2026-01-05').recipe.id, 'big');
  s.dayOffUntil = '2026-01-06';
  assert.equal(mealFor(s, data, 'dinner', '2026-01-05').recipe.id, 'big');
  assert.ok(isDayOff(s, '2026-01-06'));
  assert.ok(!isDayOff(s, '2026-01-07'));
});

test('a made meal keeps showing, even when it used the last portion', () => {
  const s = fresh();
  addBatch(s, 'bowl', 1, '2026-01-05');
  madeIt(s, r('bowl-dinner'), 'dinner', '2026-01-05');
  assert.equal(mealToday(s, data, 'dinner', '2026-01-05').recipe.id, 'bowl-dinner');
});

test('real content: totals leave the snack out until it is made; library order', async () => {
  const { loadData } = await import('../tools/validate-data.js');
  const real = await loadData();
  const day = '2026-01-05';
  const s = fresh();
  for (const i of real.ingredients) setStock(s, real, i.id, 'have');
  const before = dayTotal(s, real, day).kcal;
  const snack = mealFor(s, real, 'snack', day).recipe;
  madeIt(s, snack, 'snack', day);
  assert.equal(dayTotal(s, real, day).kcal, before + snack.estimate.kcal);

  const meals = real.recipes.filter((x) => !x.slots.includes('prep'));
  assert.equal(needsPrep(getRecipe(real, 'beef-rice-bowl')), true);
  assert.equal(needsPrep(getRecipe(real, 'the-smoothie')), false);
  assert.equal(ingredientCount(real, getRecipe(real, 'the-smoothie')), 5);
  assert.ok(ingredientCount(real, getRecipe(real, 'beef-rice-bowl')) >= 4, 'a bowl counts what is in it');
  const counts = byIngredientCount(real, meals).map((x) => ingredientCount(real, x));
  assert.deepEqual(counts, [...counts].sort((a, b) => a - b));
});

test('after a prep, large fresh amounts are ticked as run out, small ones are not', async () => {
  const { loadData } = await import('../tools/validate-data.js');
  const real = await loadData();
  const used = prepUsed(real, real.prepPlans.find((p) => p.id === 'a').recipes);
  const likely = used.filter((x) => x.likely).map((x) => x.id);
  for (const id of ['ground-beef', 'potatoes', 'eggs']) assert.ok(likely.includes(id), id);
  for (const id of ['milk', 'brown-rice', 'spinach']) assert.ok(used.some((x) => x.id === id) && !likely.includes(id), id);
  assert.ok(!used.some((x) => x.id === 'salt'), 'staples are left out');
});
