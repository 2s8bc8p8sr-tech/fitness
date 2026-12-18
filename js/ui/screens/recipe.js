// The recipe card (spec §7.3, §10.3): what it needs and what's missing, the
// steps, and `cook` / `made it` / `add missing to shopping`. After `made it`
// it asks `running low on anything?` for 10 s.
//
// Shortcuts: a prepped item opens the prep recipe that makes it, `prep X`
// starts cooking it, and an ingredient opens a menu to set its stock or add it
// to shopping.

import { h } from '../dom.js';
import { openSheet } from '../components/sheet.js';
import { createSegmented } from '../components/segmented.js';
import { openMenu } from '../components/menu.js';
import {
  availability, getRecipe, getIngredient, getComponent, stockOf, setStock, portionsOf,
  madeIt, isMade, undoMade, enjoyText, mealFor, MEAL_SLOTS, missingText, makerOf,
} from '../../core/food.js';
import { addMissing, missingIngredientsFor } from '../../core/shopping.js';
import { FOOD, STORAGE_NOTE } from '../content.js';
import { nutritionText, timeText, statusClass, today, portionsText } from '../food-ui.js';
import { openCook } from './cook.js';
import { MSG } from '../strings.js';

const LOW_PROMPT_MS = 10_000;

/** The slot `made it` marks: the one today's plan has this recipe in, else its first meal slot. */
export function slotFor(state, recipe, preferred) {
  if (preferred) return preferred;
  const day = today();
  const planned = MEAL_SLOTS.find((s) => recipe.slots.includes(s) && mealFor(state, FOOD, s, day)?.recipe.id === recipe.id);
  return planned ?? MEAL_SLOTS.find((s) => recipe.slots.includes(s)) ?? null;
}

const amountText = (q) => {
  if (q.component) return portionsText(q.amount);
  if (q.amount === undefined) return '';
  return `${q.amount}${q.unit && q.unit !== 'piece' ? ` ${q.unit}` : ''}`;
};

export function openRecipe(ctx, recipeId, { slot } = {}) {
  const { store } = ctx;
  const recipe = getRecipe(FOOD, recipeId);
  if (!recipe) return null;
  const isPrep = recipe.slots.includes('prep');

  const status = h('p');
  const prepLinks = h('div.btn-row');
  const meta = h('p.secondary', {},
    `${timeText(recipe)} · ${isPrep ? `makes ${portionsText(recipe.servings)}` : nutritionText(recipe)}`
    + (isPrep ? '' : ` · ${Math.round(recipe.estimate.fiberG)} g fiber`));
  const needs = h('div.list');
  const lowPrompt = h('div', { hidden: true });
  const steps = h('ol.steps-list', {}, recipe.steps.map((s) => h('li', {}, s.text)));
  const storage = recipe.produces?.length ? h('p.secondary', {}, `storage — ${STORAGE_NOTE}`) : null;

  const addBtn = h('button.btn', { type: 'button' }, 'add missing to shopping');
  const madeBtn = h('button.btn.done.outline', { type: 'button' }, 'made it');
  const cookBtn = h('button.btn.primary', { type: 'button' }, 'cook');

  const sheet = openSheet({
    title: recipe.name,
    body: [status, prepLinks, meta, h('h3.sub-heading', {}, 'needs'), needs, lowPrompt, h('h3.sub-heading', {}, 'steps'), steps, storage],
    foot: [addBtn, h('span.grow'), isPrep ? null : madeBtn, cookBtn].filter(Boolean),
    onClose: () => { unsubscribe(); clearTimeout(lowTimer); },
  });

  let lowTimer = null;
  const mealSlot = () => slotFor(store.get(), recipe, slot);

  function render(state) {
    const a = availability(state, FOOD, recipe);
    status.className = statusClass(a.status);
    status.textContent = a.status === 'blocked'
      ? `${a.text} — ${a.missing.map(missingText).join(' · ')}`
      : a.text;
    // `prep X` buttons for missing components that can be made right now
    prepLinks.replaceChildren(...a.missing.filter((m) => m.prepFirst).map((m) => {
      const maker = makerOf(state, FOOD, m.id);
      return h('button.btn.primary', {
        type: 'button',
        onclick: () => { sheet.close(); openCook(ctx, { kind: 'recipe', id: maker.id }); },
      }, `prep ${m.name}`);
    }));
    prepLinks.hidden = !prepLinks.childElementCount;
    needs.replaceChildren(...recipe.requires.map((q) => {
      let name;
      let right;
      let onTap = null;
      let hint = '';
      if (q.ingredient) {
        name = getIngredient(FOOD, q.ingredient)?.name ?? q.ingredient;
        const stock = stockOf(state, FOOD, q.ingredient);
        right = h(`span.${stock === 'need' && !q.optional ? 'text-destructive' : 'text-secondary'}`, {}, stock);
        onTap = (e) => ingredientMenu(q.ingredient, e);
      } else {
        name = getComponent(FOOD, q.component)?.name ?? q.component;
        const have = portionsOf(state, q.component);
        right = h(`span.${have < q.amount && !q.optional ? 'text-destructive' : 'text-secondary'}`, {}, `${have} stored`);
        const maker = makerOf(state, FOOD, q.component);
        if (maker) { onTap = () => openRecipe(ctx, maker.id); hint = 'prepped — tap for its recipe'; }
      }
      const amount = amountText(q);
      const row = h('button.row-tap', { type: 'button' },
        h('span', {}, name, h('span.meta', {}, [amount, q.optional ? 'optional' : '', hint].filter(Boolean).join(' · '))),
        right);
      if (onTap) row.addEventListener('click', onTap);
      else row.disabled = true;
      return row;
    }));
    addBtn.disabled = missingIngredientsFor(state, FOOD, recipe).length === 0;
    const s = mealSlot();
    const done = s && isMade(state, today(), s);
    madeBtn.classList.toggle('selected', !!done);
    madeBtn.setAttribute('aria-pressed', String(!!done));
  }

  // Tap an ingredient: set its stock, or add it to shopping for this recipe.
  function ingredientMenu(id, e) {
    const ing = getIngredient(FOOD, id);
    const states = ing.staple ? ['have', 'low'] : ['have', 'low', 'need'];
    const current = stockOf(store.get(), FOOD, id);
    openMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        ...states.map((v) => ({
          label: v === current ? `${v} — now` : `mark ${v}`,
          disabled: v === current,
          onSelect: () => store.update((s) => setStock(s, FOOD, id, v)),
        })),
        'separator',
        {
          label: 'add to shopping',
          onSelect: () => {
            store.update((s) => addMissing(s, FOOD, [id], recipe.name));
            ctx.message(MSG.addedToShopping);
          },
        },
      ],
    });
  }

  function showLowPrompt() {
    const ids = recipe.requires.filter((q) => q.ingredient && !q.optional).map((q) => q.ingredient);
    lowPrompt.replaceChildren(
      h('h3.sub-heading', {}, 'running low on anything?'),
      h('div.list', {}, ids.map((id) => {
        const ing = getIngredient(FOOD, id);
        const seg = createSegmented({
          options: ing.staple ? [{ value: 'have', label: 'have' }, { value: 'low', label: 'low' }]
            : [{ value: 'have', label: 'have' }, { value: 'low', label: 'low' }, { value: 'need', label: 'need' }],
          value: stockOf(store.get(), FOOD, id),
          label: `${ing.name} stock`,
          onChange: (v) => { store.update((st) => setStock(st, FOOD, id, v)); restartTimer(); },
        });
        return h('div.item', {}, h('span', {}, ing.name), seg.el);
      })),
    );
    lowPrompt.hidden = false;
    restartTimer();
  }

  function restartTimer() {
    clearTimeout(lowTimer);
    lowTimer = setTimeout(() => { lowPrompt.hidden = true; }, LOW_PROMPT_MS);
  }

  addBtn.addEventListener('click', () => {
    store.update((s) => addMissing(s, FOOD, missingIngredientsFor(s, FOOD, recipe), recipe.name));
    ctx.message(MSG.addedToShopping);
  });
  madeBtn.addEventListener('click', () => {
    const s = mealSlot();
    const day = today();
    if (isMade(store.get(), day, s)) { store.update((st) => undoMade(st, s, day)); lowPrompt.hidden = true; return; }
    let used = 0;
    store.update((st) => { used = madeIt(st, recipe, s, day); });
    ctx.message(enjoyText(used));
    showLowPrompt();
  });
  cookBtn.addEventListener('click', () => {
    sheet.close();
    openCook(ctx, { kind: 'recipe', id: recipe.id, slot: isPrep ? null : mealSlot() });
  });

  const unsubscribe = store.subscribe(render);
  render(store.get());
  return sheet;
}
