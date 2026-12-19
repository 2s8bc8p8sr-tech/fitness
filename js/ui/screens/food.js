// food (spec §7.3): meals · prep · groceries · shopping.

import { h, card } from '../dom.js';
import { createTabbedSection } from './tabbed.js';
import { createSegmented } from '../components/segmented.js';
import { onLongPress } from '../components/longpress.js';
import { openMenu } from '../components/menu.js';
import { animateTo } from '../motion.js';
import { planWeek } from '../../core/dates.js';
import {
  availability, MEAL_SLOTS, stockOf, setStock, currentPrepPlan, getPrepPlan, getRecipe, getComponent,
  ingredientsOf, planMissing, planYield, batches, ageOf, freshness, FRESHNESS_TEXT, throwOut, getIngredient,
} from '../../core/food.js';
import { buildList, bought, undoBought, addMissing, missingIngredientsFor, listCount } from '../../core/shopping.js';
import { FOOD, STORE_SECTIONS } from '../content.js';
import { recipeRow, today, portionsText } from '../food-ui.js';
import { openRecipe } from './recipe.js';
import { openCook, sessionTitle, stopCooking } from './cook.js';
import { openUses } from './uses.js';
import { MSG, CONFIRM } from '../strings.js';

const GROUPS = [
  { status: 'ready', heading: 'ready now' },
  { status: 'almost', heading: 'almost there' },
  { status: 'blocked', heading: 'needs shopping or prep' },
];

export function thisWeeksPlan(state) {
  const week = planWeek(state.plan.startDate, new Date(), state.plan.repeats);
  return currentPrepPlan(state.settings.prepPlan, week);
}

export function createFood(ctx) {
  const { store } = ctx;
  const section = createTabbedSection('food', ['meals', 'prep', 'groceries', 'shopping']);
  const meals = createMeals(ctx);
  const prep = createPrep(ctx);
  const groceries = createGroceries(ctx);
  const shopping = createShopping(ctx);
  section.panes.meals.append(...meals.els);
  section.panes.prep.append(...prep.els);
  section.panes.groceries.append(...groceries.els);
  section.panes.shopping.append(...shopping.els);

  return {
    ...section,
    update(state) {
      meals.update(state);
      prep.update(state);
      groceries.update(state);
      shopping.update(state);
    },
    onShow() {
      section.onShow();
      meals.layout();
      prep.layout();
      groceries.layout();
    },
    selectTab(tab) {
      section.selectTab(tab);
      groceries.layout();
      prep.layout();
      meals.layout();
    },
  };
}

// ------------------------------------------------------------------ meals

function createMeals(ctx) {
  const { store } = ctx;
  let filter = 'all';
  const slotRow = createSegmented({
    options: ['all', ...MEAL_SLOTS].map((v) => ({ value: v, label: v })),
    value: filter,
    wrap: true,
    label: 'meal slot',
    onChange: (v) => { filter = v; update(store.get()); },
  });
  const lists = GROUPS.map((g) => ({ ...g, list: h('div.list') }));
  const cards = lists.map((g) => card(g.heading, g.list));
  const els = [card(null, slotRow.el), ...cards];

  for (const c of cards) {
    onLongPress(c, ({ x, y, target }) => {
      const id = target.closest?.('[data-recipe]')?.dataset.recipe;
      const recipe = id && getRecipe(FOOD, id);
      if (!recipe) return;
      const missing = missingIngredientsFor(store.get(), FOOD, recipe);
      openMenu({
        x, y,
        items: [
          { label: 'cook', onSelect: () => openCook(ctx, { kind: 'recipe', id }) },
          { label: 'add missing to shopping', disabled: !missing.length, onSelect: () => {
            store.update((s) => addMissing(s, FOOD, missingIngredientsFor(s, FOOD, recipe), recipe.name));
            ctx.message(MSG.addedToShopping);
          } },
        ],
      });
    });
  }

  function update(state) {
    const recipes = FOOD.recipes.filter((r) => !r.slots.includes('prep') && (filter === 'all' || r.slots.includes(filter)));
    const byStatus = { ready: [], almost: [], blocked: [] };
    for (const r of recipes) byStatus[availability(state, FOOD, r).status].push(r);
    lists.forEach((g, i) => {
      const items = byStatus[g.status];
      cards[i].hidden = !items.length;
      g.list.replaceChildren(...items.map((r) => recipeRow(state, r, { onOpen: () => openRecipe(ctx, r.id) })));
    });
  }

  return { els, update, layout: () => slotRow.layout(false) };
}

// ------------------------------------------------------------------ prep

function createPrep(ctx) {
  const { store } = ctx;

  // continue an unfinished cook-mode session
  const contText = h('span');
  const contBtn = h('button.btn.primary', { type: 'button', onclick: () => openCook(ctx, null) }, 'continue');
  const stopBtn = h('button.btn', { type: 'button', onclick: () => stopCooking(store) }, 'stop');
  const contCard = card('cooking', h('div.item', {}, contText, h('div.btn-row', {}, stopBtn, contBtn)));

  // this week's prep plan
  const picker = createSegmented({
    options: [{ value: 'rotate', label: 'rotate weekly' }, ...FOOD.prepPlans.map((p) => ({ value: p.id, label: `prep ${p.id}` }))],
    value: store.get().settings.prepPlan,
    wrap: true,
    label: 'prep plan',
    onChange: (v) => store.update((s) => { s.settings.prepPlan = v; }),
  });
  const planName = h('p');
  const planMeta = h('p.secondary');
  const yields = h('p.secondary');
  const recipesList = h('div.list');
  const ingList = h('div.list');
  const addBtn = h('button.btn', { type: 'button' }, 'add missing to shopping');
  const startBtn = h('button.btn.primary', { type: 'button' }, 'start prep');
  const planCard = card('prep plan', picker.el, planName, planMeta, yields,
    h('h3.sub-heading', {}, 'recipes'), recipesList,
    h('h3.sub-heading', {}, 'ingredients'), ingList,
    h('div.btn-row', {}, addBtn, startBtn));

  // stored components
  const stored = h('div.list');
  const storedCard = card('stored', stored);

  addBtn.addEventListener('click', () => {
    const plan = getPrepPlan(FOOD, thisWeeksPlan(store.get()));
    store.update((s) => addMissing(s, FOOD, planMissing(s, FOOD, plan.id), `prep ${plan.id}`));
    ctx.message(MSG.addedToShopping);
  });
  startBtn.addEventListener('click', () => openCook(ctx, { kind: 'plan', id: thisWeeksPlan(store.get()) }));

  async function askThrowOut(batchId) {
    if (!(await ctx.confirm(CONFIRM.throwOut))) return;
    store.update((s) => throwOut(s, batchId));
    ctx.message(MSG.thrownOut);
  }
  onLongPress(storedCard, ({ x, y, target }) => {
    const id = target.closest?.('[data-batch]')?.dataset.batch;
    if (!id) return;
    openMenu({ x, y, items: [{ label: 'throw out', destructive: true, onSelect: () => askThrowOut(id) }] });
  });

  function update(state) {
    const cook = state.cook;
    contCard.hidden = !cook;
    if (cook) contText.textContent = `${sessionTitle(cook)} — step ${(cook.step ?? 0) + 1}`;

    picker.setValue(state.settings.prepPlan);
    const plan = getPrepPlan(FOOD, thisWeeksPlan(state));
    planName.textContent = state.settings.prepPlan === 'rotate' ? `this week — ${plan.name}` : plan.name;
    const net = planYield(FOOD, plan.id);
    const total = net.reduce((n, y) => n + y.portions, 0);
    planMeta.textContent = `≈ ${plan.minutes >= 60 ? `${Math.round(plan.minutes / 6) / 10} h` : `${plan.minutes} min`} · stores ${portionsText(total)}`;
    yields.textContent = net.map((y) => `${getComponent(FOOD, y.component).name} ${y.portions}`).join(' · ');
    recipesList.replaceChildren(...plan.recipes.map((id) => {
      const r = getRecipe(FOOD, id);
      const row = h('button.row-tap', { type: 'button' },
        h('span', {}, r.name, h('span.meta', {}, `${r.activeMinutes} min active · ${r.totalMinutes} min total`)), h('span'));
      row.addEventListener('click', () => openRecipe(ctx, id));
      return row;
    }));
    const ids = ingredientsOf(FOOD, plan.recipes);
    ingList.replaceChildren(...ids.map((id) => {
      const stock = stockOf(state, FOOD, id);
      return h('div.item', {}, h('span', {}, getIngredient(FOOD, id).name),
        h(`span.${stock === 'need' ? 'text-destructive' : 'text-secondary'}`, {}, stock));
    }));
    const missing = planMissing(state, FOOD, plan.id);
    addBtn.disabled = !missing.length;
    startBtn.textContent = cook?.kind === 'plan' && cook.id === plan.id ? 'continue prep' : 'start prep';

    const day = today();
    const list = batches(state);
    stored.replaceChildren(...(list.length ? list.map((b) => {
      const age = ageOf(b, day);
      const fresh = freshness(age);
      const right = fresh === 'check'
        ? h('button.btn.destructive', { type: 'button', onclick: () => askThrowOut(b.id) }, 'throw out')
        : h('span.text-secondary', {}, FRESHNESS_TEXT[fresh] ?? '');
      return h('div.item.lp', { 'data-batch': b.id },
        h('button.row-tap', { type: 'button', onclick: () => openUses(ctx, b.component) }, getComponent(FOOD, b.component)?.name ?? b.component,
          h('span.meta', {}, `${portionsText(b.portions)} · ${age === 0 ? 'made today' : `${age} day${age === 1 ? '' : 's'} old`}`),
          fresh === 'check' ? h('span.meta.text-destructive', {}, FRESHNESS_TEXT.check) : null),
        right);
    }) : [h('p.empty', {}, 'nothing stored — finish a prep to store portions')]));
  }

  return { els: [contCard, planCard, storedCard], update, layout: () => picker.layout(false) };
}

// ------------------------------------------------------------------ groceries

function createGroceries(ctx) {
  const { store } = ctx;
  const rows = [];
  const cards = [];

  const groups = [
    ...STORE_SECTIONS.map((section) => ({ heading: section, items: FOOD.ingredients.filter((i) => i.section === section && !i.staple) })),
    { heading: 'staples', items: FOOD.ingredients.filter((i) => i.staple) },
  ];

  for (const g of groups) {
    if (!g.items.length) continue;
    const list = h('div.list');
    for (const ing of g.items) {
      const seg = createSegmented({
        options: (ing.staple ? ['have', 'low'] : ['have', 'low', 'need']).map((v) => ({ value: v, label: v })),
        value: stockOf(store.get(), FOOD, ing.id),
        label: `${ing.name} stock`,
        onChange: (v) => store.update((s) => setStock(s, FOOD, ing.id, v)),
      });
      rows.push({ ing, seg });
      list.append(h('div.item', {}, h('span', {}, ing.name), seg.el));
    }
    cards.push(card(g.heading, list));
  }

  return {
    els: cards,
    update(state) {
      for (const { ing, seg } of rows) seg.setValue(stockOf(state, FOOD, ing.id));
    },
    layout() { for (const { seg } of rows) seg.layout(false); },
  };
}

// ------------------------------------------------------------------ shopping

function createShopping(ctx) {
  const { store } = ctx;
  const summary = h('p.secondary');
  const body = h('div');
  const el = card('shopping list', summary, body);

  // `bought` (one item) and `bought all` (a store section), with undo.
  async function buy(ids, rows) {
    for (const row of rows) row.style.pointerEvents = 'none';
    await Promise.all(rows.map((row) => animateTo(row, { opacity: '0', transform: 'scale(0.95)' }, 'disappear')));
    let snapshot = [];
    store.update((s) => { snapshot = bought(s, FOOD, ids); });
    ctx.message(MSG.bought, { label: 'undo', onClick: () => store.update((s) => undoBought(s, snapshot)) });
  }

  function update(state) {
    const groups = buildList(state, FOOD, thisWeeksPlan(state), STORE_SECTIONS);
    const n = listCount(groups);
    summary.textContent = n ? `${n} item${n === 1 ? '' : 's'}` : 'nothing to buy';
    body.replaceChildren(...groups.map((g) => {
      const rows = g.items.map((item) => {
        const btn = h('button.btn.outline', { type: 'button', 'aria-label': `bought ${item.name}` }, 'bought');
        const row = h('div.item', {}, h('span', {}, item.name, item.reason ? h('span.meta', {}, item.reason) : null), btn);
        btn.addEventListener('click', () => buy([item.id], [row]));
        return row;
      });
      const all = h('button.btn.small', { type: 'button' }, 'bought all');
      all.addEventListener('click', () => buy(g.items.map((i) => i.id), rows));
      return h('div', {},
        h('div.section-head', {}, h('h3.sub-heading', {}, g.section), g.items.length > 1 ? all : null),
        h('div.list', {}, rows));
    }));
  }

  return { els: [el], update };
}
