// today (spec §7.2): the update-ready card, the header or the first-run setup
// card (§18), next up, training today, meals today, eat soon, health checks and
// the backup reminder.

import { h, card } from '../dom.js';
import { appDay, planWeek, weekdayName, weekKey, isKey } from '../../core/dates.js';
import { createDone } from '../components/cells.js';
import { onLongPress } from '../components/longpress.js';
import {
  MEAL_SLOTS, mealFor, isMade, madeIt, undoMade, enjoyText, eatSoon, ageOf, freshness, FRESHNESS_TEXT,
  throwOut, getComponent,
} from '../../core/food.js';
import { FOOD, TRAINING } from '../content.js';
import { dayProgress } from '../../core/progress.js';
import { openMealMenu, portionsText, statusClass } from '../food-ui.js';
import { openRecipe } from './recipe.js';
import { openUses } from './uses.js';
import { createTrainingToday } from '../training-ui.js';
import { createNextUp } from '../timeline-ui.js';
import { createHabits } from '../health-ui.js';
import { backupDue } from '../../core/health.js';
import { MSG, CONFIRM } from '../strings.js';

const SOURCE_TEXT = { suggested: ' · suggested', today: ' · swapped today', always: ' · swapped' };

/** Running from the home-screen icon (set on <html> by main.js). */
const standalone = () => document.documentElement.classList.contains('standalone');

export function setupFinished(state) {
  return state.setup.startDate && state.setup.groceries;
}

export function createToday(ctx) {
  const { store } = ctx;

  const updateCard = card(null,
    h('div.card-head', {},
      h('span', {}, 'update ready'),
      h('button.btn.primary', { type: 'button', onclick: () => ctx.applyUpdate() }, 'reload'),
    ),
  );

  const headerText = h('span');
  const doneText = h('span.text-secondary');
  const header = card(null, h('div.card-head', {}, headerText, doneText));

  // ----- setup card -----
  const step1 = createDone({
    label: '1 · start date',
    onToggle: () => store.update((s) => { s.setup.startDate = !s.setup.startDate; }),
  });
  const dateInput = h('input.input', { type: 'date', 'aria-label': 'start date' });
  const setDate = h('button.btn.primary', { type: 'button' }, 'set start date');
  setDate.addEventListener('click', () => {
    const value = isKey(dateInput.value) ? dateInput.value : weekKey(new Date());
    store.update((s) => { s.plan.startDate = value; s.setup.startDate = true; });
  });

  const step2 = createDone({
    label: '2 · groceries',
    onToggle: () => {
      const wasDone = store.get().setup.groceries;
      store.update((s) => { s.setup.groceries = !wasDone; });
      if (!wasDone) ctx.navigate('food', 'groceries');
    },
  });

  const step3Block = h('div.step', {},
    h('span.heading', {}, '3 · add to home screen'),
    h('p.secondary', {}, 'In Safari, tap Share, then Add to Home Screen. Open the app from the home screen icon from then on.'),
  );

  const setupCard = card('set up',
    h('div.step', {},
      step1.el,
      h('p.secondary', {}, 'plan weeks count from this date — this monday is the default'),
      h('div.step-controls', {}, dateInput, setDate),
    ),
    h('div.step', {},
      step2.el,
      h('p.secondary', {}, 'mark what you have — have / low / need'),
    ),
    step3Block,
  );

  // ----- meals today (§7.2, §10.3, §10.7) -----
  const mealRows = MEAL_SLOTS.map((slot) => {
    const name = h('span');
    const meta = h('span.meta');
    const open = h('button.row-tap', { type: 'button' }, h('span', {}, name, meta), h('span'));
    const made = createDone({ label: 'made it', onToggle: () => toggleMade(slot) });
    made.el.classList.add('outline');
    made.el.setAttribute('aria-label', `made it — ${slot}`);
    const row = h('div.item', { 'data-slot': slot }, open, made.el);
    open.addEventListener('click', () => {
      const meal = mealFor(store.get(), FOOD, slot, appDay(new Date()));
      if (meal) openRecipe(ctx, meal.recipe.id, { slot });
    });
    return { slot, row, name, meta, made };
  });
  const mealsCard = card('meals today', h('div.list', {}, mealRows.map((r) => r.row)));
  onLongPress(mealsCard, ({ x, y, target }) => {
    const slot = target.closest?.('[data-slot]')?.dataset.slot;
    if (!slot) return;
    const meal = mealFor(store.get(), FOOD, slot, appDay(new Date()));
    openMealMenu(ctx, slot, meal?.recipe.id, { x, y });
  });

  function toggleMade(slot) {
    const day = appDay(new Date());
    const state = store.get();
    if (isMade(state, day, slot)) { store.update((s) => undoMade(s, slot, day)); return; }
    const meal = mealFor(state, FOOD, slot, day);
    if (!meal) return;
    let used = 0;
    store.update((s) => { used = madeIt(s, meal.recipe, slot, day); });
    ctx.message(enjoyText(used));
  }

  // ----- eat soon (§10.5) -----
  const soonList = h('div.list');
  const soonCard = card('eat soon', soonList);

  async function askThrowOut(id) {
    if (!(await ctx.confirm(CONFIRM.throwOut))) return;
    store.update((s) => throwOut(s, id));
    ctx.message(MSG.thrownOut);
  }

  const nextUp = createNextUp(ctx);
  const training = createTrainingToday(ctx, 'training today');
  const habits = createHabits(ctx, 'health checks');
  const backupCard = card('backup', h('div.item', {},
    h('span', {}, 'back up your data — it only lives on this phone'),
    h('button.btn.primary', { type: 'button', onclick: () => ctx.copyBackup() }, 'copy backup')));

  const el = h('div', { 'aria-label': 'today' }, updateCard, setupCard, header, nextUp.el, training.el, mealsCard, soonCard, habits.el, backupCard);

  function update(state) {
    const now = new Date();
    const week = planWeek(state.plan.startDate, now, state.plan.repeats);
    headerText.textContent = `week ${week} · ${weekdayName(appDay(now))}`;
    doneText.textContent = `${Math.round(dayProgress(state, TRAINING, now) * 100)} % done`;
    updateCard.hidden = !ctx.updateReady();

    const showSetup = !setupFinished(state);
    setupCard.hidden = !showSetup;
    header.hidden = showSetup;
    step1.update(state.setup.startDate);
    step2.update(state.setup.groceries);
    if (document.activeElement !== dateInput) dateInput.value = state.plan.startDate;
    step3Block.hidden = standalone();

    nextUp.update(state);
    training.update(state);
    habits.update(state);

    const day = appDay(now);
    backupCard.hidden = !backupDue(state, day);
    for (const r of mealRows) {
      const meal = mealFor(state, FOOD, r.slot, day);
      r.name.textContent = meal ? `${r.slot} — ${meal.recipe.name}` : r.slot;
      r.meta.textContent = meal ? `${meal.status === 'ready' ? 'ready' : meal.text}${SOURCE_TEXT[meal.source] ?? ''}` : 'no recipe';
      r.meta.className = `meta ${meal && meal.status === 'ready' ? statusClass('ready') : ''}`;
      r.made.update(isMade(state, day, r.slot));
    }

    const soon = eatSoon(state, day);
    soonCard.hidden = !soon.length;
    soonList.replaceChildren(...soon.map((b) => {
      const age = ageOf(b, day);
      const fresh = freshness(age);
      const name = getComponent(FOOD, b.component)?.name ?? b.component;
      if (fresh === 'check') {
        return h('div.item', {},
          h('button.row-tap', { type: 'button', onclick: () => openUses(ctx, b.component) }, name, h('span.meta.text-destructive', {}, `${portionsText(b.portions)} · ${FRESHNESS_TEXT.check}`)),
          h('button.btn.destructive', { type: 'button', onclick: () => askThrowOut(b.id) }, 'throw out'));
      }
      return h('div.item', {}, h('button.row-tap', { type: 'button', onclick: () => openUses(ctx, b.component) }, name, h('span.meta', {}, portionsText(b.portions))),
        h('span', {}, FRESHNESS_TEXT[fresh]));
    }));
  }

  return { el, update };
}
