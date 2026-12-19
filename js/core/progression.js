// Loads and progression (spec §11.6, §11.7). Pure functions.
//
// Plates come in pairs, one per side, so a barbell can only make certain loads.
// With one pair each of 2, 5 and 10 kg: 8, 12, 18, 22, 28, 32, 38, 42 kg. The
// steps are uneven, so everything here works from the list of possible loads
// instead of adding a fixed step.

export const BAR_KG = 8;
export const DUMBBELL_KG = 6;
export const KETTLEBELL_KG = 16;
/** An empty 1-inch spinlock handle with its collars. */
export const HANDLE_KG = 2;
export const WARM_UP_FROM_KG = 20;

/** Pairs that come with the barbell. */
const BASE_PAIRS = { 2: 1, 5: 1, 10: 1 };
/** Plate sizes that can be added in the equipment tab. */
export const EXTRA_PLATES = [1.25, 2.5, 5, 10];

/** { size: pairs } of every owned plate. */
export function platePairs(equipment) {
  const pairs = equipment?.owned?.barbell === false ? {} : { ...BASE_PAIRS };
  for (const size of EXTRA_PLATES) {
    const extra = equipment?.plates?.[size] ?? 0;
    if (extra > 0) pairs[size] = (pairs[size] ?? 0) + extra;
  }
  return pairs;
}

/**
 * Every weight one side can hold, with the fewest plates that make it.
 * Keys are quarter-kilos (integers), so 1.25 kg plates add up exactly.
 * Returns Map<quarters, plates (heaviest first)>.
 */
function sideOptions(pairs) {
  let options = new Map([[0, []]]);
  const sizes = Object.keys(pairs).map(Number).sort((a, b) => b - a);
  for (const size of sizes) {
    const next = new Map(options);
    for (const [sum, plates] of options) {
      for (let n = 1; n <= pairs[size]; n++) {
        const total = sum + n * size * 4;
        const used = [...plates, ...Array(n).fill(size)];
        if (!next.has(total) || next.get(total).length > used.length) next.set(total, used);
      }
    }
    options = next;
  }
  return options;
}

const sorted = (list) => [...new Set(list)].sort((a, b) => a - b);

export function barbellLoads(equipment) {
  return sorted([...sideOptions(platePairs(equipment)).keys()].map((q) => BAR_KG + (2 * q) / 4));
}

function handleLoads(equipment, pair) {
  const pairs = platePairs(equipment);
  // Two matching dumbbells need every plate size twice.
  if (pair) for (const size of Object.keys(pairs)) pairs[size] = Math.floor(pairs[size] / 2);
  return [...sideOptions(pairs).keys()].map((q) => HANDLE_KG + (2 * q) / 4);
}

/** Every load this exercise can be done with, lightest first. [] for bodyweight. */
export function possibleLoads(exercise, equipment) {
  switch (exercise.loadType) {
    case 'barbell': return barbellLoads(equipment);
    case 'kettlebell': return [KETTLEBELL_KG];
    case 'dumbbell': {
      const loads = exercise.bodyweightFirst ? [0] : [];
      if (exercise.equipment.includes('dumbbell')) loads.push(DUMBBELL_KG);
      if (equipment?.owned?.['dumbbell-handles']) loads.push(...handleLoads(equipment, exercise.pair));
      return sorted(loads);
    }
    default: return [];
  }
}

export const isWeighted = (exercise) => exercise.loadType !== 'bodyweight';

export const loadAbove = (loads, kg) => loads.find((l) => l > kg) ?? null;
export const loadBelow = (loads, kg) => loads.findLast((l) => l < kg) ?? null;

/** The possible load closest to kg; the lighter one on a tie. */
export function nearestLoad(loads, kg) {
  return loads.reduce((best, l) => (best === null || Math.abs(l - kg) < Math.abs(best - kg) ? l : best), null);
}

/**
 * Plate calculator: { exact, perSide, below, above }. perSide is null when the
 * target can't be made; below and above are the nearest loads that can.
 */
export function plateCalc(target, equipment) {
  const options = sideOptions(platePairs(equipment));
  const loads = barbellLoads(equipment);
  const perSide = options.get(Math.round(((target - BAR_KG) / 2) * 400) / 100) ?? null;
  return { exact: perSide !== null, perSide, below: loadBelow(loads, target), above: loadAbove(loads, target) };
}

/** 2.5 → "2.5", 12 → "12" */
export const kgText = (kg) => String(Number(kg.toFixed(2)));

/** `bar 8 + per side: 5 + 2` */
export function plateText(perSide) {
  return perSide.length ? `bar ${BAR_KG} + per side: ${perSide.map(kgText).join(' + ')}` : `empty bar — ${BAR_KG} kg`;
}

/** Warm-up sets for barbell lifts at 20 kg or more (§11.7). */
export function warmUpSets(exercise, kg, equipment) {
  if (exercise.loadType !== 'barbell' || kg < WARM_UP_FROM_KG) return [];
  return [
    { kg: BAR_KG, reps: 8 },
    { kg: nearestLoad(barbellLoads(equipment), kg * 0.6), reps: 5 },
  ];
}

// ---------- current load and the `hit the top` flag ----------

export function loadOf(state, exercise) {
  const loads = possibleLoads(exercise, state.equipment);
  return state.loads[exercise.id] ?? exercise.startLoad ?? loads[0] ?? null;
}

/** Changing the load by hand replaces a pending `next time` suggestion. */
export function setLoad(state, exercise, kg) {
  if (kg === loadOf(state, exercise)) return;
  state.loads[exercise.id] = kg;
  delete state.hitTop[exercise.id];
  delete state.stages[exercise.id];
}

/** Answer to `hit the top of the range on every set?`. day: the app day. */
export function answerTop(state, exercise, yes, day) {
  if (yes) state.hitTop[exercise.id] = day;
  else delete state.hitTop[exercise.id];
}

// When no heavier load exists, progress moves through these in order (§11.6).
const LAST_STAGE = 3;
function stageText(stage, high, harderName) {
  if (stage === 0) return `add reps up to ${high}`;
  if (stage === 1) return 'tempo — take 3 s to lower';
  if (stage === 2) return 'pause — 1–2 s at the bottom';
  return harderName ? `switch to ${harderName}` : 'slow tempo and a pause on every rep';
}

/**
 * When a session starts, a `yes` from an earlier day takes effect: the next
 * heavier load, or the next way to progress when there is none. Answers from
 * today stay pending, so reopening the same workout changes nothing.
 */
export function applyTop(state, exercise, day) {
  const answered = state.hitTop[exercise.id];
  if (!answered || answered === day) return;
  const heavier = loadAbove(possibleLoads(exercise, state.equipment), loadOf(state, exercise));
  if (heavier !== null) {
    state.loads[exercise.id] = heavier;
    delete state.stages[exercise.id];
  } else {
    state.stages[exercise.id] = Math.min(LAST_STAGE, (state.stages[exercise.id] ?? 0) + 1);
  }
  delete state.hitTop[exercise.id];
}

/** The progression hint under an exercise. high: the top of its rep range. */
export function progressHint(state, exercise, high, harderName) {
  if (!isWeighted(exercise)) return harderName ? `too easy? go harder — ${harderName}` : '';
  const heavier = loadAbove(possibleLoads(exercise, state.equipment), loadOf(state, exercise));
  const pending = !!state.hitTop[exercise.id];
  if (heavier !== null) {
    return pending ? `next time — ${kgText(heavier)} kg` : `reach ${high} on every set, then ${kgText(heavier)} kg`;
  }
  const stage = state.stages[exercise.id] ?? 0;
  if (pending) return `next time — ${stageText(Math.min(LAST_STAGE, stage + 1), high, harderName)}`;
  return stageText(stage, high, harderName);
}
