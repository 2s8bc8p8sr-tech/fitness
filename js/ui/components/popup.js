// Confirmation and error popups (spec §6.10, §22.2, §22.3): centered over a
// black 0.10 backdrop; tapping the backdrop is the same as cancel.

import { h } from '../dom.js';
import { popIn, popOut, fadeIn, fadeOut } from '../motion.js';
import { createDone } from './cells.js';
import { isTime } from '../../core/timeline.js';

function layer() {
  return document.getElementById('layer');
}

function open(buildPanel, onBackdrop) {
  const backdrop = h('div.backdrop.over');
  const panel = buildPanel();
  panel.classList.add('panel', 'popup');
  panel.setAttribute('role', 'alertdialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', panel.querySelector('p')?.textContent ?? '');
  backdrop.append(panel);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) onBackdrop(); });
  layer().append(backdrop);
  fadeIn(backdrop, 'popupOpen');
  popIn(panel, 'center');
  panel.querySelector('textarea, button')?.focus({ preventScroll: true });
  return async function close() {
    backdrop.style.pointerEvents = 'none';
    await Promise.all([popOut(panel), fadeOut(backdrop, 'popupClose')]);
    backdrop.remove();
  };
}

/** Ask first (§3.9). Resolves true for the action, false for cancel (or `no`). */
export function confirm({ question, action, kind = 'destructive', cancel = 'cancel' }) {
  return new Promise((resolve) => {
    let close;
    const done = (result) => { close(); resolve(result); };
    close = open(() => h('div', {},
      h('p', {}, question),
      h('div.popup-buttons', {},
        h(`button.btn.${kind}`, { type: 'button', onclick: () => done(true) }, action),
        h('button.btn', { type: 'button', onclick: () => done(false) }, cancel),
      ),
    ), () => done(false));
  });
}

/** A popup with a text area. Resolves the text for the action, null for cancel. */
export function textPopup({ prompt, placeholder, action, kind = 'primary' }) {
  return new Promise((resolve) => {
    let close;
    const area = h('textarea.input', {
      placeholder, 'aria-label': prompt, autocomplete: 'off', autocapitalize: 'none', spellcheck: false,
    });
    const done = (result) => { close(); resolve(result); };
    close = open(() => h('div', {},
      h('p', {}, prompt),
      area,
      h('div.popup-buttons', {},
        h(`button.btn.${kind}`, { type: 'button', onclick: () => done(area.value) }, action),
        h('button.btn', { type: 'button', onclick: () => done(null) }, 'cancel'),
      ),
    ), () => done(null));
  });
}

/** Edit a timeline entry (§14.2). Resolves { time, label }, or null for cancel. */
export function entryPopup({ prompt, time, label }) {
  return new Promise((resolve) => {
    let close;
    const timeInput = h('input.input', { type: 'time', 'aria-label': 'time', value: time });
    const labelInput = h('input.input', { type: 'text', 'aria-label': 'label', placeholder: 'label', value: label, maxLength: 80, autocomplete: 'off', autocapitalize: 'none', enterKeyHint: 'done' });
    const save = h('button.btn.primary', { type: 'button' }, 'save');
    const valid = () => isTime(timeInput.value) && labelInput.value.trim() !== '';
    const check = () => { save.disabled = !valid(); };
    const done = (result) => { close(); resolve(result); };
    const submit = () => { if (valid()) done({ time: timeInput.value, label: labelInput.value.trim() }); };
    save.addEventListener('click', submit);
    for (const input of [timeInput, labelInput]) input.addEventListener('input', check);
    labelInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    check();
    close = open(() => h('div', {},
      h('p', {}, prompt),
      h('div.entry-fields', {}, timeInput, labelInput),
      h('div.popup-buttons', {}, save, h('button.btn', { type: 'button', onclick: () => done(null) }, 'cancel')),
    ), () => done(null));
  });
}

/** Tick any of the options. Resolves the ticked values, or null for skip. */
export function pickPopup({ prompt, options, action }) {
  return new Promise((resolve) => {
    let close;
    const picked = new Set(options.filter((o) => o.selected).map((o) => o.value));
    const done = (result) => { close(); resolve(result); };
    const buttons = options.map((o) => {
      const btn = createDone({ label: o.label, onToggle: () => {
        if (!picked.delete(o.value)) picked.add(o.value);
        btn.update(picked.has(o.value));
      } });
      btn.update(picked.has(o.value));
      return btn.el;
    });
    close = open(() => h('div', {},
      h('p', {}, prompt),
      h('div.btn-row.pick', {}, buttons),
      h('div.popup-buttons', {},
        h('button.btn.primary', { type: 'button', onclick: () => done([...picked]) }, action),
        h('button.btn', { type: 'button', onclick: () => done(null) }, 'skip'),
      ),
    ), () => {}); // a stray tap must not lose the list
  });
}

/** Error popup with `ok`, and optionally one extra button that doesn't close it. */
export function errorPopup(message, extra) {
  return new Promise((resolve) => {
    let close;
    const done = () => { close(); resolve(); };
    close = open(() => h('div', {},
      h('p', {}, message),
      h('div.popup-buttons', {},
        extra ? h('button.btn', { type: 'button', onclick: extra.onClick }, extra.label) : null,
        h('button.btn.primary', { type: 'button', onclick: done }, 'ok'),
      ),
    ), done);
  });
}
