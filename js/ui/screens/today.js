// today (spec §7.2). Milestone 2: the update-ready card, the header, and the
// first-run setup card (§18), which replaces the header until it's finished.
// Next up, training, meals, eat soon, health checks and the backup reminder
// arrive in later milestones.

import { h, card } from '../dom.js';
import { appDay, planWeek, weekdayName, weekKey, isKey } from '../../core/dates.js';
import { createDone } from '../components/cells.js';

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
  const header = card(null, h('div.card-head', {}, headerText));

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

  const el = h('div', { 'aria-label': 'today' }, updateCard, setupCard, header);

  function update(state) {
    const now = new Date();
    const week = planWeek(state.plan.startDate, now, state.plan.repeats);
    headerText.textContent = `week ${week} · ${weekdayName(appDay(now))}`;
    updateCard.hidden = !ctx.updateReady();

    const showSetup = !setupFinished(state);
    setupCard.hidden = !showSetup;
    header.hidden = showSetup;
    step1.update(state.setup.startDate);
    step2.update(state.setup.groceries);
    if (document.activeElement !== dateInput) dateInput.value = state.plan.startDate;
    step3Block.hidden = standalone();
  }

  return { el, update };
}
