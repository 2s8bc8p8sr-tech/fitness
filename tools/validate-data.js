// Content validator (spec §20.3). Run: node tools/validate-data.js
// Also run by tests/validate-data.test.js.
//
// Content files arrive in later milestones (food in 3, training in 4, runs
// in 5, timeline in 6). Each check runs as soon as the collection it needs
// exists, and the library-size checks start once a collection is present.

import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DATA_DIR = new URL('../js/data/', import.meta.url);

// Every file in js/data and the named export it is expected to provide.
export const DATA_FILES = {
  'ingredients.js': 'ingredients',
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

/** Find forbidden words in any text. Whole words only, so "cod" doesn't match "code". */
export function findForbidden(text) {
  const lower = String(text).toLowerCase();
  return FORBIDDEN_WORDS.filter((word) => {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z])${escaped}(s|es)?([^a-z]|$)`).test(lower);
  });
}

function checkUniqueIds(name, list, errors) {
  const seen = new Set();
  for (const item of list) {
    if (!item || typeof item.id !== 'string' || !item.id) errors.push(`${name}: an item has no id`);
    else if (seen.has(item.id)) errors.push(`${name}: duplicate id "${item.id}"`);
    else seen.add(item.id);
  }
}

/** Returns a list of error strings; empty means valid. */
export function validate(data) {
  const errors = [];
  for (const [name, list] of Object.entries(data)) {
    if (Array.isArray(list)) checkUniqueIds(name, list, errors);
  }
  for (const recipe of data.recipes ?? []) {
    for (const word of findForbidden(JSON.stringify(recipe))) {
      errors.push(`recipes: "${recipe.id}" uses the forbidden word "${word}"`);
    }
  }
  for (const plan of data.prepPlans ?? []) {
    for (const word of findForbidden(JSON.stringify(plan))) {
      errors.push(`prepPlans: "${plan.id}" uses the forbidden word "${word}"`);
    }
  }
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
