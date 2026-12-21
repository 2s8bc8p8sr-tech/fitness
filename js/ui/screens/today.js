// today (spec §7.2): the update-ready card, the header or the first-run setup
// card (§18), next up, training today, meals today, eat soon, health checks and
// the backup reminder.

import { h, card } from '../dom.js';
import { appDay, planWeek, weekdayName, weekKey, isKey, isWeekend } from '../../core/dates.js';
import { createDone } from '../components/cells.js';
import { onLongPress } from '../components/longpress.js';
import {
  MEAL_SLOTS, OPTIONAL_SLOTS, DAY_TARGET, mealToday, dayTotal, isMade, isDayOff, eatSoon, ageOf, freshness, FRESHNESS_TEXT,
  throwOut, getComponent,
} from '../../core/food.js';
import { FOOD, TRAINING } from '../content.js';
import { dayProgress } from '../../core/progress.js';
import { weekToRepeat, answerRepeat } from '../../core/training.js';
import { openMealMenu, toggleMade, portionsText, statusClass } from '../food-ui.js';
import { openRecipe } from './recipe.js';
import { openUses } from './uses.js';
import { createTrainingToday } from '../training-ui.js';
import { createNextUp } from '../timeline-ui.js';
import { createHabits } from '../health-ui.js';
import { backupDue } from '../../core/health.js';
import { MSG, CONFIRM } from '../strings.js';

const SOURCE_TEXT = { suggested: ' · suggested', today: ' · swapped today', always: ' · swapped' };

const thousands = (n) => n.toLocaleString('en-US');
const rangeText = ([low, high]) => `${thousands(low)}–${thousands(high)}`;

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
  // A day off uses the weekend timeline and meals, up to and including a date.
  const dayOff = createDone({ label: 'day off', onToggle: () => store.update((s) => {
    const day = appDay(new Date());
    s.dayOffUntil = isDayOff(s, day) ? null : day;
  }) });
  dayOff.el.classList.add('outline');
  const until = h('input.input', { type: 'date', 'aria-label': 'last day off' });
  until.addEventListener('change', () => {
    const day = appDay(new Date());
    if (isKey(until.value)) store.update((s) => { s.dayOffUntil = until.value < day ? day : until.value; });
  });
  const untilRow = h('div.btn-row', {}, h('span.text-secondary', {}, 'until'), until);
  const dayOffRow = h('div.btn-row', {}, dayOff.el, untilRow);
  const header = card(null, h('div.card-head', {}, headerText, doneText), dayOffRow);

  // ----- too little training last week -----
  const repeatText = h('p');
  const answer = (repeat) => {
    const ask = weekToRepeat(store.get(), TRAINING, new Date());
    if (!ask) return;
    store.update((s) => answerRepeat(s, repeat ? ask.repeats : 0));
    ctx.message(repeat ? MSG.weekRepeated : MSG.movedOn(ask.week + ask.repeats));
  };
  const repeatBtn = h('button.btn.primary', { type: 'button', onclick: () => answer(true) });
  const moveOnBtn = h('button.btn', { type: 'button', onclick: () => answer(false) });
  const repeatCard = card('last week', repeatText, h('div.btn-row', {}, repeatBtn, moveOnBtn));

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
    const made = createDone({ label: 'made it', onToggle: () => toggleMade(ctx, slot) });
    made.el.classList.add('outline');
    made.el.setAttribute('aria-label', `made it — ${slot}`);
    const row = h('div.item', { 'data-slot': slot }, open, made.el);
    open.addEventListener('click', () => {
      const meal = mealToday(store.get(), FOOD, slot, appDay(new Date()));
      if (meal) openRecipe(ctx, meal.recipe.id, { slot });
    });
    return { slot, row, name, meta, made };
  });
  const totalText = h('p');
  const targetText = h('p.secondary', {}, `target ≈ ${rangeText(DAY_TARGET.kcal)} kcal · ${rangeText(DAY_TARGET.proteinG)} g protein`);
  const mealsCard = card('meals today', h('div.list', {}, mealRows.map((r) => r.row)), totalText, targetText);
  onLongPress(mealsCard, ({ x, y, target }) => {
    const slot = target.closest?.('[data-slot]')?.dataset.slot;
    if (!slot) return;
    const meal = mealToday(store.get(), FOOD, slot, appDay(new Date()));
    openMealMenu(ctx, slot, meal?.recipe.id, { x, y });
  });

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

  const el = h('div', { 'aria-label': 'today' }, updateCard, setupCard, header, repeatCard, nextUp.el, training.el, mealsCard, soonCard, habits.el, backupCard);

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

    const off = isDayOff(state, appDay(now));
    dayOffRow.hidden = isWeekend(appDay(now)) && !off;
    dayOff.update(off);
    untilRow.hidden = !off;
    if (document.activeElement !== until) until.value = state.dayOffUntil ?? '';

    const ask = weekToRepeat(state, TRAINING, now);
    repeatCard.hidden = !ask;
    if (ask) {
      repeatText.textContent = `you did ${ask.done} of ${ask.planned} sessions in your last week`;
      repeatBtn.textContent = `do week ${ask.week} ${ask.week === state.lastWeek.plan ? 'again' : 'now'}`;
      moveOnBtn.textContent = `go on to week ${ask.week + ask.repeats}`;
    }

    nextUp.update(state);
    training.update(state);
    habits.update(state);

    const day = appDay(now);
    backupCard.hidden = !backupDue(state, day);
    for (const r of mealRows) {
      const meal = mealToday(state, FOOD, r.slot, day);
      r.name.textContent = meal ? `${r.slot} — ${meal.recipe.name}` : r.slot;
      const optional = OPTIONAL_SLOTS.includes(r.slot) ? ' · optional' : '';
      const ready = meal?.source === 'made' || meal?.status === 'ready';
      r.meta.textContent = !meal ? 'no recipe' : meal.source === 'made' ? 'made'
        : `${ready ? 'ready' : meal.text}${SOURCE_TEXT[meal.source] ?? ''}${optional}`;
      r.meta.className = `meta ${ready ? statusClass('ready') : ''}`;
      r.made.update(isMade(state, day, r.slot));
    }

    const total = dayTotal(state, FOOD, day);
    totalText.textContent = `today ≈ ${thousands(Math.round(total.kcal / 10) * 10)} kcal · ${Math.round(total.proteinG)} g protein`
      + (OPTIONAL_SLOTS.some((slot) => !isMade(state, day, slot)) ? ', without the snack' : '');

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
