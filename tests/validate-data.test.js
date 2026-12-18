import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadData, validate, findForbidden } from '../tools/validate-data.js';

test('the content validator passes', async () => {
  assert.deepEqual(validate(await loadData()), []);
});

test('forbidden words are found as whole words', () => {
  assert.deepEqual(findForbidden('Serve with toast'), ['toast']);
  assert.deepEqual(findForbidden('Greek yogurt sauce'), ['yogurt']);
  assert.deepEqual(findForbidden('two hard-boiled eggs'), ['boiled egg', 'hard-boiled']);
  assert.deepEqual(findForbidden('wraps for lunch'), ['wrap']);
  assert.deepEqual(findForbidden('Stir the code and the bacon'), []);
  assert.deepEqual(findForbidden('Fry the eggs in a cast iron pan'), []);
});

test('duplicate ids are reported', () => {
  const errors = validate({ exercises: [{ id: 'a' }, { id: 'a' }] });
  assert.equal(errors.length, 1);
});

test('food rules are enforced', async () => {
  const data = structuredClone(await loadData());
  data.ingredients.push({ id: 'quinoa', name: 'quinoa', section: 'pantry', carb: true });
  data.components.push({ id: 'garlic-sauce', name: 'garlic sauce', tag: 'sauce' });
  const dinner = data.recipes.find((r) => r.id === 'beef-pasta');
  dinner.activeMinutes = 45;
  dinner.totalMinutes = 45;
  dinner.requires.push({ ingredient: 'tuna', amount: 1, unit: 'can' });
  const errors = validate(data).join('\n');
  assert.match(errors, /quinoa/);
  assert.match(errors, /garlic-sauce/);
  assert.match(errors, /more than 30 active minutes/);
  assert.match(errors, /unknown ingredient "tuna"/);
  assert.match(errors, /forbidden word "tuna"/);
});
