// today (spec §7.2). Milestone 1: the header and the update-ready card.
// Next up, training, meals, eat soon, health checks and the setup and backup
// cards arrive in later milestones.

import { h, card } from '../dom.js';
import { appDay, planWeek, weekdayName } from '../../core/dates.js';

export function createToday(ctx) {
  const updateCard = card(null,
    h('div.card-head', {},
      h('span', {}, 'update ready'),
      h('button.btn.primary', { type: 'button', onclick: () => ctx.applyUpdate() }, 'reload'),
    ),
  );
  const headerText = h('span');
  const header = card(null, h('div.card-head', {}, headerText));
  const el = h('div', { 'aria-label': 'today' }, updateCard, header);

  function update(state) {
    const now = new Date();
    const week = planWeek(state.plan.startDate, now, state.plan.repeats);
    headerText.textContent = `week ${week} · ${weekdayName(appDay(now))}`;
    updateCard.hidden = !ctx.updateReady();
  }

  return { el, update };
}
