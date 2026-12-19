// A section whose first card is a sub-tab row (food, train). The chosen
// sub-tab is kept while the app is open (spec §7.1). Content per sub-tab
// arrives with the milestone that builds it.

import { h } from '../dom.js';
import { createSegmented } from '../components/segmented.js';

export function createTabbedSection(name, tabs, { onSwipe } = {}) {
  const seg = createSegmented({
    options: tabs.map((t) => ({ value: t, label: t })),
    value: tabs[0],
    wrap: true, // only wraps at a large ui scale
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

  // Swipe left / right on the content to change sub-tab (shortcut). Only a
  // quick, clearly sideways swipe counts, and never one that starts on a
  // control that slides or scrolls itself.
  let start = null;
  el.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    start = e.touches.length === 1 && !e.target.closest('.seg, input, textarea, .menu')
      ? { x: t.clientX, y: t.clientY, time: performance.now() } : null;
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const quick = performance.now() - start.time < 600;
    start = null;
    if (!quick || Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.5) return;
    const i = tabs.indexOf(seg.value) + (dx < 0 ? 1 : -1);
    if (i < 0 || i >= tabs.length) return;
    selectTab(tabs[i]);
    onSwipe?.(tabs[i]);
  }, { passive: true });

  return { el, panes, selectTab, update() {}, onShow: () => seg.layout(false) };
}
