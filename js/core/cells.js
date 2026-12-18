// Cell rows (spec §6.7). Pure logic for set cells and counters.

/**
 * Counter (water glasses): tapping cell n fills cells 1..n; tapping the
 * highest filled cell clears it, so the count drops by one.
 */
export function counterTap(value, n) {
  return n === value ? n - 1 : n;
}

/** Set cells: each cell toggles on its own. Returns a new sorted array. */
export function toggleCell(done, n) {
  const set = new Set(done);
  if (set.has(n)) set.delete(n);
  else set.add(n);
  return [...set].sort((a, b) => a - b);
}
