// Switches between the five sections (spec §7.1). Each section is built once
// and kept in the page, so its sub-tab survives switching; its scroll
// position is remembered here. The last section used is saved in state.

import { SECTIONS } from '../core/state.js';

export function visibleSections(state) {
  return SECTIONS.filter((name) => name === 'today' || state.settings.sections[name] !== false);
}

export function createRouter({ host, screens, store }) {
  const built = new Map();
  const scroll = new Map();
  let current = null;

  function screenFor(name) {
    if (!built.has(name)) {
      const screen = screens[name]();
      screen.el.classList.add('section');
      screen.el.hidden = true;
      host.append(screen.el);
      built.set(name, screen);
    }
    return built.get(name);
  }

  /** Show a section. `save` records it as the last section used. */
  function show(name, save = true) {
    const state = store.get();
    if (!visibleSections(state).includes(name)) name = 'today';
    if (name === current) return;
    if (current) {
      scroll.set(current, window.scrollY);
      built.get(current).el.hidden = true;
    }
    current = name;
    const screen = screenFor(name);
    screen.update(state);
    screen.el.hidden = false;
    screen.onShow?.();
    window.scrollTo(0, scroll.get(name) ?? 0);
    if (save && state.ui.lastSection !== name) store.update((s) => { s.ui.lastSection = name; });
  }

  function update(state) {
    if (!visibleSections(state).includes(current)) { show('today'); return; }
    built.get(current)?.update(state);
  }

  return {
    show,
    update,
    screen: (name) => built.get(name),
    get current() { return current; },
  };
}
