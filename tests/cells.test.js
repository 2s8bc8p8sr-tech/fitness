import { test } from 'node:test';
import assert from 'node:assert/strict';
import { counterTap, toggleCell } from '../js/core/cells.js';

test('counter: tapping cell n fills 1..n', () => {
  assert.equal(counterTap(0, 3), 3);
  assert.equal(counterTap(3, 5), 5);
  assert.equal(counterTap(5, 2), 2);
});

test('counter: tapping the highest filled cell clears it', () => {
  assert.equal(counterTap(3, 3), 2);
  assert.equal(counterTap(1, 1), 0);
  assert.equal(counterTap(8, 8), 7);
});

test('set cells toggle one at a time', () => {
  assert.deepEqual(toggleCell([], 2), [2]);
  assert.deepEqual(toggleCell([2], 1), [1, 2]);
  assert.deepEqual(toggleCell([1, 2], 2), [1]);
});
