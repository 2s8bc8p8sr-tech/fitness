// A section whose first card is a sub-tab row (food, train). The chosen
// sub-tab is kept while the app is open (spec §7.1). Content per sub-tab
// arrives with the milestone that builds it.

import { h } from '../dom.js';
import { createSegmented } from '../components/segmented.js';

export function createTabbedSection(name, tabs) {
  const seg = createSegmented({
    options: tabs.map((t) => ({ value: t, label: t })),
    value: tabs[0],
    label: `${name} tabs`,
    onChange: (tab) => show(tab),
  });
  const panes = Object.fromEntries(tabs.map((t) => [t, h('div.section', { hidden: t !== tabs[0] })]));
  const el = h('div', { 'aria-label': name }, h('section.card', {}, seg.el), ...Object.values(panes));

  function show(tab) {
    for (const [t, pane] of Object.entries(panes)) pane.hidden = t !== tab;
  }

  function selectTab(tab) {
    if (!panes[tab]) return;
    seg.setValue(tab);
    show(tab);
  }

  return { el, panes, selectTab, update() {}, onShow: () => seg.layout(false) };
}
