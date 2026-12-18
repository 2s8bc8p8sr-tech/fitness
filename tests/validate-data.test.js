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
  const errors = validate({ recipes: [{ id: 'a' }, { id: 'a' }] });
  assert.equal(errors.length, 1);
});
