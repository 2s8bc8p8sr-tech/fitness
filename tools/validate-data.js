// Content validator (spec §20.3). Run: node tools/validate-data.js
// Also run by tests/validate-data.test.js.
//
// Content files arrive milestone by milestone (food in 3, training in 4,
// runs in 5, timeline in 6). Each group of checks runs once the collections
// it needs exist.

import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DATA_DIR = new URL('../js/data/', import.meta.url);

// Every file in js/data and the named export it is expected to provide.
export const DATA_FILES = {
  'ingredients.js': 'ingredients',
  'components.js': 'components',
  'recipes.js': 'recipes',
  'prepplans.js': 'prepPlans',
  'exercises.js': 'exercises',
  'programs.js': 'programs',
  'runplans.js': 'runPlans',
  'timeline.js': 'timelineTemplates',
};

export const FORBIDDEN_WORDS = [
  'bread', 'toast', 'tortilla', 'wrap', 'couscous', 'fish', 'tuna', 'salmon', 'cod',
  'shrimp', 'seafood', 'yogurt', 'yoghurt', 'cottage', 'soy sauce', 'boiled egg',
  'hard-boiled', 'soft-boiled', 'muffin tin', 'air fryer', 'chimichurri', 'peppercorn sauce',
];

/** The only carbs (§9.1): potatoes, rice, pasta, oats. */
export const ALLOWED_CARBS = ['potatoes', 'brown-rice', 'white-rice', 'pasta', 'oats'];
/** Other grain sides that must never appear as ingredients. */
const OTHER_CARB_WORDS = ['quinoa', 'noodle', 'bulgur', 'barley', 'bagel', 'cracker', 'cereal', 'granola', 'flour', 'pita', 'naan'];

export const MEAL_SLOTS = ['breakfast', 'lunch', 'snack', 'smoothie', 'dinner'];

/** Load whatever content files exist. Missing files are simply absent. */
export async function loadData() {
  const data = {};
  for (const [file, name] of Object.entries(DATA_FILES)) {
    const url = new URL(file, DATA_DIR);
    if (!existsSync(fileURLToPath(url))) continue;
    const mod = await import(url.href);
    if (!(name in mod)) throw new Error(`js/data/${file} has no export named ${name}`);
    data[name] = mod[name];
  }
  return data;
}

const wordRe = (word) => new RegExp(`(^|[^a-z])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(s|es)?([^a-z]|$)`);

/** Find forbidden words in any text. Whole words only, so "cod" doesn't match "code". */
export function findForbidden(text) {
  const lower = String(text).toLowerCase();
  return FORBIDDEN_WORDS.filter((word) => wordRe(word).test(lower));
}

function checkUniqueIds(name, list, errors) {
  const seen = new Set();
  for (const item of list) {
    if (!item || typeof item.id !== 'string' || !item.id) errors.push(`${name}: an item has no id`);
    else if (seen.has(item.id)) errors.push(`${name}: duplicate id "${item.id}"`);
    else seen.add(item.id);
  }
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

function validateFood(data, errors) {
  const { ingredients = [], components = [], recipes = [], prepPlans = [] } = data;
  const ingIds = new Set(ingredients.map((i) => i.id));
  const compIds = new Set(components.map((c) => c.id));
  const recipeById = new Map(recipes.map((r) => [r.id, r]));

  // forbidden words anywhere in food content
  for (const [name, list] of Object.entries({ ingredients, components, recipes, prepPlans })) {
    for (const item of list) {
      for (const word of findForbidden(JSON.stringify(item))) errors.push(`${name}: "${item.id}" uses the forbidden word "${word}"`);
    }
  }

  // carbs
  for (const i of ingredients) {
    if (i.carb && !ALLOWED_CARBS.includes(i.id)) errors.push(`ingredients: "${i.id}" is a carb that isn't potatoes, rice, pasta or oats`);
    for (const word of OTHER_CARB_WORDS) {
      if (wordRe(word).test(`${i.id} ${i.name}`.toLowerCase())) errors.push(`ingredients: "${i.id}" looks like a grain side ("${word}")`);
    }
    if (i.name !== i.name.toLowerCase()) errors.push(`ingredients: "${i.id}" name isn't lowercase`);
  }

  // sauces
  for (const c of components) {
    if (c.tag === 'sauce' && c.id !== 'pasta-sauce') errors.push(`components: "${c.id}" is tagged sauce; only the pasta sauce may be`);
  }

  // recipes
  for (const r of recipes) {
    const where = `recipes: "${r.id}"`;
    if (r.name !== r.name?.toLowerCase()) errors.push(`${where} name isn't lowercase`);
    if (!Array.isArray(r.slots) || !r.slots.length) errors.push(`${where} has no slots`);
    for (const s of r.slots ?? []) if (![...MEAL_SLOTS, 'prep'].includes(s)) errors.push(`${where} has an unknown slot "${s}"`);
    if (!isNum(r.activeMinutes) || !isNum(r.totalMinutes)) errors.push(`${where} needs activeMinutes and totalMinutes`);
    else if (r.totalMinutes < r.activeMinutes) errors.push(`${where} total time is shorter than active time`);
    if (!r.estimate || !isNum(r.estimate.kcal) || !isNum(r.estimate.proteinG) || !isNum(r.estimate.fiberG)) errors.push(`${where} needs an estimate`);
    if (!Array.isArray(r.steps) || !r.steps.length) errors.push(`${where} has no steps`);
    for (const s of r.steps ?? []) {
      if (typeof s.text !== 'string' || !/^[A-Z0-9]/.test(s.text)) errors.push(`${where} has a step that isn't sentence case`);
      if (s.timerSeconds !== undefined && !(s.timerSeconds > 0)) errors.push(`${where} has a bad timer`);
    }
    for (const q of r.requires ?? []) {
      if (q.ingredient && !ingIds.has(q.ingredient)) errors.push(`${where} requires unknown ingredient "${q.ingredient}"`);
      if (q.component && !compIds.has(q.component)) errors.push(`${where} requires unknown component "${q.component}"`);
      if (!q.ingredient && !q.component) errors.push(`${where} has a requirement with no ingredient or component`);
    }
    for (const u of r.uses ?? []) if (!compIds.has(u.component)) errors.push(`${where} uses unknown component "${u.component}"`);
    for (const p of r.produces ?? []) if (!compIds.has(p.component)) errors.push(`${where} produces unknown component "${p.component}"`);
    const isPrep = r.slots?.includes('prep');
    if (isPrep && !Array.isArray(r.produces)) errors.push(`${where} is a prep recipe without produces`);
    if (!isPrep && r.produces) errors.push(`${where} is a meal but produces components`);
    if (r.slots?.includes('dinner') && r.activeMinutes > 30) errors.push(`${where} is a dinner with more than 30 active minutes`);
    if (r.slots?.includes('breakfast') && r.activeMinutes > 10) errors.push(`${where} is a breakfast with more than 10 active minutes`);
  }

  // prep plans
  for (const p of prepPlans) {
    for (const id of p.recipes ?? []) {
      const r = recipeById.get(id);
      if (!r) errors.push(`prepPlans: "${p.id}" lists unknown recipe "${id}"`);
      else if (!r.slots.includes('prep')) errors.push(`prepPlans: "${p.id}" lists "${id}", which isn't a prep recipe`);
    }
  }

  // library size (§9.3)
  if (recipes.length) {
    const inSlot = (s) => recipes.filter((r) => r.slots.includes(s)).length;
    const need = { breakfast: 10, lunch: 10, dinner: 15 };
    for (const [slot, n] of Object.entries(need)) if (inSlot(slot) < n) errors.push(`recipes: only ${inSlot(slot)} ${slot} recipes, need ${n}`);
    const snacks = recipes.filter((r) => r.slots.includes('snack') || r.slots.includes('smoothie')).length;
    if (snacks < 10) errors.push(`recipes: only ${snacks} snacks and smoothies, need 10`);
    const sauces = recipes.filter((r) => r.produces?.some((p) => components.find((c) => c.id === p.component)?.tag === 'sauce'));
    if (sauces.length !== 1) errors.push(`recipes: ${sauces.length} sauce recipes, need exactly 1`);
    const light = recipes.filter((r) => r.slots.includes('lunch')
      && ['oats', 'milk', 'peanut-butter', 'protein-powder'].every((id) => r.requires.some((q) => q.ingredient === id)));
    if (light.length < 4) errors.push(`recipes: only ${light.length} light oat lunches, need 4`);
    const prepped = recipes.filter((r) => r.slots.includes('dinner') && r.requires.some((q) => q.component));
    if (prepped.length < 4) errors.push(`recipes: only ${prepped.length} dinners use prepped components, need 4`);
  }
  if (data.prepPlans && prepPlans.length !== 3) errors.push(`prepPlans: ${prepPlans.length} plans, need 3`);
}

/** Returns a list of error strings; empty means valid. */
export function validate(data) {
  const errors = [];
  for (const [name, list] of Object.entries(data)) {
    if (Array.isArray(list)) checkUniqueIds(name, list, errors);
  }
  if (data.recipes || data.ingredients || data.prepPlans || data.components) validateFood(data, errors);
  return errors;
}

// CLI
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = await loadData();
  const errors = validate(data);
  const present = Object.keys(data);
  if (errors.length) {
    console.error(`data invalid (${errors.length} problem${errors.length === 1 ? '' : 's'}):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(`data valid — checked: ${present.length ? present.join(', ') : 'no content files yet'}`);
}
