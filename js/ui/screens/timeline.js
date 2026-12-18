// timeline (spec §7.5). Milestone 1: the template row, with the one that
// matches today selected first, and the edit button (wired in milestone 6).

import { h } from '../dom.js';
import { createSegmented } from '../components/segmented.js';
import { appDay, isWeekend } from '../../core/dates.js';

export function createTimeline() {
  const seg = createSegmented({
    options: [{ value: 'weekday', label: 'weekday' }, { value: 'weekend', label: 'weekend' }],
    value: isWeekend(appDay(new Date())) ? 'weekend' : 'weekday',
    label: 'timeline template',
  });
  const edit = h('button.btn', { type: 'button', disabled: true }, 'edit');
  const head = h('section.card', {}, h('div.card-head', {}, seg.el, edit));
  seg.el.style.flex = '1';
  const el = h('div', { 'aria-label': 'timeline' }, head);
  return { el, update() {}, onShow: () => seg.layout(false) };
}
