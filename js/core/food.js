// Food engine (spec §10): stock, availability, made it, components, eat soon,
// the meal plan with swaps, prep plans and cook steps. Pure: every function
// takes the state and the content (`data` = { ingredients, components,
// recipes, prepPlans }) and either reads or mutates the state it is given.

import { daysBetween, isWeekend, dayIndex } from './dates.js';

export const STOCK_STATES = ['have', 'low', 'need'];
export const MEAL_SLOTS = ['breakfast', 'lunch', 'snack', 'smoothie', 'dinner'];
/** Extras: they only count toward the day once they're made. */
export const OPTIONAL_SLOTS = ['snack'];
/** A day's target (§9.1), shown next to the planned total. */
export const DAY_TARGET = { kcal: [2800, 3200], proteinG: [140, 190] };

/** §9.5. Weekday dinner rotates, weekend dinner is any ready dinner: both null here. */
export const DEFAULT_MEALS = {
  weekday: { breakfast: 'egg-bake-potatoes', lunch: 'overnight-oats', snack: 'apple-peanut-butter', smoothie: 'the-smoothie', dinner: null },
  weekend: { breakfast: 'egg-potato-hash', lunch: 'beef-rice-bowl', snack: 'apple-peanut-butter', smoothie: 'the-smoothie', dinner: null },
};

const byId = (list) => new Map(list.map((x) => [x.id, x]));
const lookups = new WeakMap();
/** Cached id → item maps for a data object. */
function index(data) {
  let ix = lookups.get(data);
  if (!ix) {
    ix = {
      ingredients: byId(data.ingredients ?? []),
      components: byId(data.components ?? []),
      recipes: byId(data.recipes ?? []),
      prepPlans: byId(data.prepPlans ?? []),
    };
    lookups.set(data, ix);
  }
  return ix;
}
export const getRecipe = (data, id) => index(data).recipes.get(id);
export const getIngredient = (data, id) => index(data).ingredients.get(id);
export const getComponent = (data, id) => index(data).components.get(id);
export const getPrepPlan = (data, id) => index(data).prepPlans.get(id);

// ---------------------------------------------------------------- stock

/**
 * Stock is stored sparsely: only changed ingredients are saved. The default is
 * `have` for staples and `need` for everything else (§10.1).
 */
export function stockOf(state, data, id) {
  const ing = getIngredient(data, id);
  const saved = state.stock?.[id];
  if (ing?.staple) return saved === 'low' ? 'low' : 'have';
  return STOCK_STATES.includes(saved) ? saved : 'need';
}

export function setStock(state, data, id, value) {
  const ing = getIngredient(data, id);
  if (!ing || !STOCK_STATES.includes(value)) return;
  if (ing.staple && value === 'need') value = 'low'; // staples only have / low
  state.stock ??= {};
  state.stock[id] = value;
  if (value === 'have') delete state.shoppingFor?.[id];
}

/** `low` counts as available (§10.1); only `need` is missing. */
export const hasIngredient = (state, data, id) => stockOf(state, data, id) !== 'need';

// ---------------------------------------------------------------- components

/** Food this old is only good for throwing out: no meal counts or uses it. */
export const TOO_OLD_DAYS = 5;
/** Still good to eat today. checks.day is the current app day. */
const isUsable = (state, batch) => ageOf(batch, state.checks.day) < TOO_OLD_DAYS;

/** Portions that can still be eaten. */
export function portionsOf(state, componentId) {
  return (state.components ?? [])
    .filter((c) => c.component === componentId && isUsable(state, c))
    .reduce((n, c) => n + c.portions, 0);
}

/** Age in app days since the prep date (§10.5). */
export const ageOf = (batch, today) => Math.max(0, daysBetween(batch.prepDate, today));

/** §10.5: fresh (0–2), eat soon (3), eat today (4), check (5+). */
export function freshness(age) {
  if (age >= TOO_OLD_DAYS) return 'check';
  if (age === 4) return 'eat today';
  if (age === 3) return 'eat soon';
  return 'fresh';
}

export const FRESHNESS_TEXT = {
  'eat soon': 'eat soon',
  'eat today': 'eat today',
  check: 'older than 4 days — not used for meals',
};

/** Stored batches, oldest first. */
export function batches(state) {
  return [...(state.components ?? [])].sort((a, b) => (a.prepDate < b.prepDate ? -1 : a.prepDate > b.prepDate ? 1 : 0));
}

/** Batches aged 3 or more, oldest first (the eat soon card). */
export function eatSoon(state, today) {
  return batches(state).filter((b) => ageOf(b, today) >= 3);
}

export function addBatch(state, component, portions, prepDate) {
  state.components ??= [];
  state.nextBatch = (state.nextBatch ?? 0) + 1;
  const batch = { id: `b${state.nextBatch}`, component, portions, prepDate };
  state.components.push(batch);
  return batch;
}

/**
 * Take portions of a component, oldest batch first. Batches at 0 disappear
 * (§10.3). Returns how many portions were actually taken.
 */
export function takePortions(state, componentId, portions, taken = []) {
  let left = portions;
  for (const batch of batches(state)) {
    if (left <= 0) break;
    if (batch.component !== componentId || !isUsable(state, batch)) continue;
    const take = Math.min(batch.portions, left);
    batch.portions -= take;
    left -= take;
    if (take) taken.push({ id: batch.id, component: batch.component, prepDate: batch.prepDate, portions: take });
  }
  state.components = (state.components ?? []).filter((b) => b.portions > 0);
  return portions - left;
}

/** Put taken portions back, into their batch or a recreated one with the same date. */
export function returnPortions(state, taken) {
  state.components ??= [];
  for (const t of taken ?? []) {
    const batch = state.components.find((b) => b.id === t.id);
    if (batch) batch.portions += t.portions;
    else state.components.push({ id: t.id, component: t.component, portions: t.portions, prepDate: t.prepDate });
  }
}

export function throwOut(state, batchId) {
  state.components = (state.components ?? []).filter((b) => b.id !== batchId);
}

// ---------------------------------------------------------------- availability

/** A prep recipe that makes this component and could be cooked right now. */
export function prepThatMakes(state, data, componentId) {
  return (data.recipes ?? []).find((r) => r.produces?.some((p) => p.component === componentId)
    && missingFor(state, data, r, { hints: false }).length === 0);
}

/**
 * Missing requirements of a recipe (§10.2): ingredients in `need`, and
 * components with too few portions. Optional requirements never count.
 * Each entry: { kind, id, name, prepFirst? }.
 */
export function missingFor(state, data, recipe, { hints = true, extra = {} } = {}) {
  const missing = [];
  for (const q of recipe.requires ?? []) {
    if (q.optional) continue;
    if (q.ingredient) {
      if (!hasIngredient(state, data, q.ingredient)) {
        missing.push({ kind: 'ingredient', id: q.ingredient, name: getIngredient(data, q.ingredient)?.name ?? q.ingredient });
      }
    } else if (q.component) {
      const have = portionsOf(state, q.component) + (extra[q.component] ?? 0);
      if (have < q.amount) {
        const item = { kind: 'component', id: q.component, name: getComponent(data, q.component)?.name ?? q.component };
        if (hints) item.prepFirst = Boolean(prepThatMakes(state, data, q.component));
        missing.push(item);
      }
    }
  }
  return missing;
}

/**
 * Everything missing to eat this, down the whole chain: a missing component
 * counts itself (it has to be prepped) plus whatever its prep recipe is
 * missing, and so on. Each thing counts once, in the order to do them. `then`
 * marks a component whose own prep has to wait for the things before it.
 */
export function missingChain(state, data, recipe) {
  const seen = new Set();
  const list = [];
  const walk = (r) => {
    for (const m of missingFor(state, data, r)) {
      const key = `${m.kind}:${m.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const maker = m.kind === 'component' ? makerOf(state, data, m.id) : null;
      if (maker) walk(maker);
      list.push(maker && !m.prepFirst ? { ...m, then: true } : m);
    }
  };
  walk(recipe);
  return list;
}

/** The text for one missing item: `needs onions`, `prep cooked rice first` or `then prep beef rice bowl`. */
export const missingText = (m) => (m.prepFirst ? `prep ${m.name} first` : `${m.then ? 'then prep' : 'needs'} ${m.name}`);

/**
 * §10.2: 0 missing → ready, 1 → almost, 2+ → blocked. Counts the whole chain,
 * so a packed bowl isn't "almost there" when its rice and meat aren't made.
 * Returns { status, missing, text }.
 */
export function availability(state, data, recipe) {
  const missing = missingChain(state, data, recipe);
  if (missing.length === 0) return { status: 'ready', missing, text: 'ready' };
  if (missing.length === 1) return { status: 'almost', missing, text: `almost — ${missingText(missing[0])}` };
  return { status: 'blocked', missing, text: `needs ${missing.length} things` };
}

const STATUS_ORDER = { ready: 0, almost: 1, blocked: 2 };
export const statusRank = (status) => STATUS_ORDER[status] ?? 3;

// ---------------------------------------------------------------- meal plan

/** A day off (settable on today) follows the weekend timeline and meals. */
export const isDayOff = (state, day) => Boolean(state.dayOffUntil) && day <= state.dayOffUntil;
export const dayKind = (state, day) => (isWeekend(day) || isDayOff(state, day) ? 'weekend' : 'weekday');

/**
 * How urgent a recipe's components are: the age of the oldest batch it would
 * use, or -1 when it uses no stored components. The suggester prefers high.
 */
export function urgency(state, recipe, today) {
  let oldest = -1;
  for (const u of recipe.uses ?? []) {
    const first = batches(state).find((b) => b.component === u.component && isUsable(state, b));
    if (first) oldest = Math.max(oldest, ageOf(first, today));
  }
  return oldest;
}

/** Ready recipes for a slot, most urgent components first (§9.5, §10.5). */
export function suggest(state, data, slot, today, { exclude = [] } = {}) {
  const ready = (data.recipes ?? []).filter((r) => r.slots.includes(slot) && !exclude.includes(r.id)
    && availability(state, data, r).status === 'ready');
  // Stable sort keeps library order for equal urgency.
  return ready
    .map((r, i) => ({ r, i, u: urgency(state, r, today) }))
    .sort((a, b) => b.u - a.u || a.i - b.i)
    .map((x) => x.r);
}

/**
 * Weekday dinner default (§9.5): rotate through the ready dinners that use
 * this week's components, by weekday. Null when none is ready.
 */
export function rotatingDinner(state, data, today) {
  const options = (data.recipes ?? []).filter((r) => r.slots.includes('dinner') && (r.uses ?? []).length
    && availability(state, data, r).status === 'ready');
  if (!options.length) return null;
  return options[dayIndex(today) % options.length].id;
}

/** The default recipe id for a slot today, before swaps. */
export function defaultMeal(state, data, slot, today) {
  const kind = dayKind(state, today);
  if (slot === 'dinner' && kind === 'weekday') return rotatingDinner(state, data, today);
  return DEFAULT_MEALS[kind][slot];
}

/**
 * The meal for a slot today (§9.5, §10.7). Order: today-only swap → always
 * swap for this kind of day → default. A default that isn't ready is replaced
 * by the best ready suggestion, marked `suggested`.
 * Returns { recipe, source: 'today'|'always'|'default'|'suggested', status }.
 */
export function mealFor(state, data, slot, today) {
  const todaySwap = state.checks?.daily?.swaps?.[slot];
  if (todaySwap && getRecipe(data, todaySwap)) return withStatus(state, data, getRecipe(data, todaySwap), 'today');
  const always = state.mealPlan?.[dayKind(state, today)]?.[slot];
  if (always && getRecipe(data, always)) return withStatus(state, data, getRecipe(data, always), 'always');
  const defId = defaultMeal(state, data, slot, today);
  const def = defId ? getRecipe(data, defId) : null;
  if (def && availability(state, data, def).status === 'ready') return withStatus(state, data, def, 'default');
  const best = varied(state, data, slot, today);
  if (best) return withStatus(state, data, best, 'suggested');
  if (def) return withStatus(state, data, def, 'default');
  // Nothing ready and no fixed default: show the closest recipe for the slot.
  const closest = swapOptions(state, data, slot, null)[0];
  return closest ? withStatus(state, data, closest, 'default') : null;
}

/**
 * The suggestion for a slot. Stored food decides first (oldest batch); without
 * any, the ready recipes take turns by day. Breakfast and lunch never repeat
 * each other (overnight oats fit both) when there is something else.
 */
function varied(state, data, slot, today) {
  let other = null;
  if (slot === 'breakfast') other = state.mealPlan?.[dayKind(state, today)]?.lunch ?? defaultMeal(state, data, 'lunch', today);
  if (slot === 'lunch') other = mealToday(state, data, 'breakfast', today)?.recipe.id;
  const options = suggest(state, data, slot, today);
  const fresh = options.filter((r) => r.id !== other);
  const list = fresh.length ? fresh : options;
  if (!list.length || urgency(state, list[0], today) >= 0) return list[0] ?? null;
  return list[daysBetween('2026-01-05', today) % list.length] ?? list[0];
}

function withStatus(state, data, recipe, source) {
  return { recipe, source, ...availability(state, data, recipe) };
}

/** What a slot shows today: the meal that was made, else the planned one. */
export function mealToday(state, data, slot, today) {
  const made = getRecipe(data, state.checks.weekly.made?.[madeKey(today, slot)]?.recipe);
  return made ? withStatus(state, data, made, 'made') : mealFor(state, data, slot, today);
}

/** Estimated { kcal, proteinG } of today's meals. Optional slots count once made. */
export function dayTotal(state, data, today) {
  const total = { kcal: 0, proteinG: 0 };
  for (const slot of MEAL_SLOTS) {
    if (OPTIONAL_SLOTS.includes(slot) && !isMade(state, today, slot)) continue;
    const meal = mealToday(state, data, slot, today);
    total.kcal += meal?.recipe.estimate.kcal ?? 0;
    total.proteinG += meal?.recipe.estimate.proteinG ?? 0;
  }
  return total;
}

// ---------------------------------------------------------------- library order

/** Meals made from prepped food, whether or not it's stored right now. */
export const needsPrep = (recipe) => recipe.requires.some((q) => q.component && !q.optional);

/** Different ingredients behind a meal, including those in its prep. Optional ones don't count. */
export function ingredientCount(data, recipe) {
  const ids = new Set();
  const visited = new Set();
  const walk = (r) => {
    if (!r || visited.has(r.id)) return;
    visited.add(r.id);
    for (const q of r.requires) {
      if (q.optional) continue;
      if (q.ingredient) ids.add(q.ingredient);
      else walk(data.recipes.find((x) => x.produces?.some((p) => p.component === q.component)));
    }
  };
  walk(recipe);
  return ids.size;
}

/** Fewest ingredients first; the quicker one on a tie. */
export const byIngredientCount = (data, recipes) => recipes
  .map((r) => ({ r, n: ingredientCount(data, r) }))
  .sort((a, b) => a.n - b.n || a.r.activeMinutes - b.r.activeMinutes)
  .map((x) => x.r);

/** The prep recipe that makes a component: one that can be made now first. */
export function makerOf(state, data, componentId) {
  return prepThatMakes(state, data, componentId)
    ?? (data.recipes ?? []).find((r) => r.produces?.some((p) => p.component === componentId)) ?? null;
}

/** `what can I make with this`: meals that use a component, ready → almost → blocked. */
export function recipesUsing(state, data, componentId) {
  return (data.recipes ?? [])
    .filter((r) => !r.slots.includes('prep') && (r.uses ?? []).some((u) => u.component === componentId))
    .map((r, i) => ({ r, i, rank: statusRank(availability(state, data, r).status) }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map((x) => x.r);
}

/** Other recipes for a slot, sorted ready → almost → blocked (§10.7). */
export function swapOptions(state, data, slot, currentId) {
  return (data.recipes ?? [])
    .filter((r) => r.slots.includes(slot) && r.id !== currentId)
    .map((r, i) => ({ r, i, rank: statusRank(availability(state, data, r).status) }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map((x) => x.r);
}

export function swapToday(state, slot, recipeId) {
  state.checks.daily.swaps ??= {};
  state.checks.daily.swaps[slot] = recipeId;
}

export function swapAlways(state, slot, recipeId, today) {
  const kind = dayKind(state, today);
  state.mealPlan ??= { weekday: {}, weekend: {} };
  state.mealPlan[kind] ??= {};
  state.mealPlan[kind][slot] = recipeId;
  if (state.checks.daily.swaps) delete state.checks.daily.swaps[slot];
}

/** Restore §9.5 for this slot on this kind of day, and drop today's swap. */
export function resetMeal(state, slot, today) {
  delete state.mealPlan?.[dayKind(state, today)]?.[slot];
  if (state.checks.daily.swaps) delete state.checks.daily.swaps[slot];
}

// ---------------------------------------------------------------- made it

const madeKey = (today, slot) => `${today}:${slot}`;
export const isMade = (state, today, slot) => Boolean(state.checks?.weekly?.made?.[madeKey(today, slot)]);

/**
 * §10.3: subtract the recipe's `uses` (oldest batch first) and mark the slot
 * done for today. Ingredient stock never changes. Returns portions used.
 */
export function madeIt(state, recipe, slot, today) {
  let used = 0;
  const taken = [];
  for (const u of recipe.uses ?? []) used += takePortions(state, u.component, u.portions, taken);
  if (slot) {
    state.checks.weekly.made ??= {};
    state.checks.weekly.made[madeKey(today, slot)] = { recipe: recipe.id, taken };
  }
  return used;
}

/** Tapping `made it` again reverts it (§3.9): the portions go back. */
export function undoMade(state, slot, today) {
  const entry = state.checks?.weekly?.made?.[madeKey(today, slot)];
  if (!entry) return;
  returnPortions(state, entry.taken);
  delete state.checks.weekly.made[madeKey(today, slot)];
}

/** `enjoy — 1 portion used` (§22.1), with the count when it isn't 1. */
export function enjoyText(used) {
  if (used === 0) return 'enjoy';
  return `enjoy — ${used} portion${used === 1 ? '' : 's'} used`;
}

// ---------------------------------------------------------------- prep plans and cook mode

export const PLAN_ROTATION = ['a', 'b', 'c'];

/** `rotate` → A, B, C by plan week; otherwise the fixed plan (§10.4). */
export function currentPrepPlan(settingsPrepPlan, week) {
  if (PLAN_ROTATION.includes(settingsPrepPlan)) return settingsPrepPlan;
  return PLAN_ROTATION[(Math.max(1, week) - 1) % PLAN_ROTATION.length];
}

/** Every non-optional ingredient a list of recipes needs, in first-use order. */
export function ingredientsOf(data, recipeIds) {
  const seen = new Set();
  for (const id of recipeIds) {
    for (const q of getRecipe(data, id)?.requires ?? []) {
      if (q.ingredient && !q.optional) seen.add(q.ingredient);
    }
  }
  return [...seen];
}

/** Ingredients of a prep plan that are `need`. */
export function planMissing(state, data, planId) {
  const plan = getPrepPlan(data, planId);
  return plan ? ingredientsOf(data, plan.recipes).filter((id) => !hasIngredient(state, data, id)) : [];
}

/** Flatten recipes into cook-mode steps, in order. */
export function cookSteps(data, recipeIds) {
  const steps = [];
  for (const id of recipeIds) {
    const r = getRecipe(data, id);
    if (!r) continue;
    r.steps.forEach((s, i) => steps.push({
      recipe: r.id, recipeName: r.name, index: i, count: r.steps.length,
      text: s.text, timerSeconds: s.timerSeconds ?? 0,
    }));
  }
  return steps;
}

/**
 * Finish cook mode for prep recipes (§10.4): replay them in order, taking the
 * components each one uses (which may have been made earlier in the same
 * plan) and storing what it produces with today's prep date.
 * Returns the net portions stored.
 */
export function finishPrep(state, data, recipeIds, today) {
  let net = 0;
  for (const id of recipeIds) {
    const r = getRecipe(data, id);
    if (!r?.produces) continue;
    for (const u of r.uses ?? []) net -= takePortions(state, u.component, u.portions);
    for (const p of r.produces) {
      addBatch(state, p.component, p.portions, today);
      net += p.portions;
    }
  }
  return net;
}

// Using this much of something in one prep probably finishes it, so it starts
// out ticked in the `what ran out?` list. Pantry packs last longer.
const RAN_OUT_FROM = { g: 100, ml: 500, piece: 6, head: 1 };
const LONG_LASTING = ['pantry', 'other'];

/** After a prep: [{ id, name, likely }] for every ingredient it used, staples left out. */
export function prepUsed(data, recipeIds) {
  const amounts = new Map(); // id → { unit: total }
  for (const id of recipeIds) {
    for (const q of getRecipe(data, id)?.requires ?? []) {
      if (!q.ingredient || q.optional || getIngredient(data, q.ingredient)?.staple) continue;
      const units = amounts.get(q.ingredient) ?? {};
      units[q.unit] = (units[q.unit] ?? 0) + q.amount;
      amounts.set(q.ingredient, units);
    }
  }
  return [...amounts].map(([id, units]) => {
    const { name, section } = getIngredient(data, id);
    const likely = !LONG_LASTING.includes(section)
      && Object.entries(units).some(([unit, n]) => n >= (RAN_OUT_FROM[unit] ?? Infinity));
    return { id, name, likely };
  }).sort((a, b) => b.likely - a.likely);
}

/** Components a prep plan stores, netted (for the prep card summary). */
export function planYield(data, planId) {
  const plan = getPrepPlan(data, planId);
  const totals = {};
  for (const id of plan?.recipes ?? []) {
    const r = getRecipe(data, id);
    for (const u of r?.uses ?? []) totals[u.component] = (totals[u.component] ?? 0) - u.portions;
    for (const p of r?.produces ?? []) totals[p.component] = (totals[p.component] ?? 0) + p.portions;
  }
  return Object.entries(totals).filter(([, n]) => n > 0).map(([component, portions]) => ({ component, portions }));
}
