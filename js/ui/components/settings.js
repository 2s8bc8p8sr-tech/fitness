// Settings panel (spec §17, §6.12): a modal panel with a title strip, a
// search field that filters rows across all tabs, a wrapping tab row, the
// rows, and a footer with `reset to defaults` and `close`.
// Rows are built once per tab or search and then updated in place, so
// highlights slide and fields keep focus while values change.

import { h } from '../dom.js';
import { popIn, popOut, fadeIn, fadeOut } from '../motion.js';
import { createSegmented } from './segmented.js';
import { createNumberField } from './numberfield.js';
import { buildTabs } from '../settings-schema.js';
import { isHex } from '../theme.js';
import { CONFIRM, MSG } from '../strings.js';
import { onLongPress } from './longpress.js';
import { openMenu } from './menu.js';

let lastTab = 'appearance';

export function openSettings(ctx, origin) {
  const { store, confirm } = ctx;
  const tabs = buildTabs(ctx);
  let rows = [];
  let query = '';

  const search = h('input.input.search', {
    type: 'search', placeholder: 'search settings', 'aria-label': 'search settings',
    autocomplete: 'off', autocapitalize: 'none', spellcheck: false,
  });
  const tabRow = createSegmented({
    options: tabs.map((t) => ({ value: t.id, label: t.label })),
    value: lastTab,
    wrap: true,
    label: 'settings tabs',
    onChange: (id) => { lastTab = id; renderRows(); },
  });
  const list = h('div');
  const scrollArea = h('div.settings-scroll', {}, search, tabRow.el, list);
  const closeBtn = h('button.btn', { type: 'button', 'aria-label': 'close settings' }, '×');
  const resetBtn = h('button.btn', { type: 'button' }, 'reset to defaults');
  const footClose = h('button.btn', { type: 'button' }, 'close');

  const panel = h('div.panel.settings', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'settings' },
    h('div.strip', {}, h('span', {}, 'settings'), closeBtn),
    scrollArea,
    h('div.settings-foot', {}, resetBtn, footClose),
  );
  const backdrop = h('div.backdrop', {}, panel);
  document.getElementById('layer').append(backdrop);

  function renderRows() {
    list.replaceChildren();
    rows = [];
    const q = query.trim().toLowerCase();
    const groups = q
      ? tabs.map((t) => ({ heading: t.label, defs: t.rows.filter((r) => `${r.label} ${r.desc}`.toLowerCase().includes(q)) }))
      : [{ heading: null, defs: tabs.find((t) => t.id === lastTab).rows }];
    for (const group of groups) {
      if (!group.defs.length) continue;
      const g = h('div.settings-group');
      if (group.heading) g.append(h('h3.heading', {}, group.heading));
      for (const def of group.defs) {
        const row = renderRow(def, ctx);
        rows.push(row);
        g.append(row.el);
      }
      list.append(g);
    }
    if (!rows.length) list.append(h('p.secondary', {}, 'no settings match'));
    tabRow.setDisabled(!!q);
    resetBtn.disabled = !!q;
    update(store.get());
  }

  function update(state) {
    for (const row of rows) row.update(state);
  }

  async function resetTab() {
    if (!(await confirm(CONFIRM.resetTab))) return;
    const tab = tabs.find((t) => t.id === lastTab);
    store.update((s) => {
      for (const def of tab.rows) if (def.reset && !def.skipTabReset) def.reset(s);
    });
  }

  let closed = false;
  async function close() {
    if (closed) return;
    closed = true;
    unsubscribe();
    backdrop.style.pointerEvents = 'none';
    await Promise.all([popOut(panel), fadeOut(backdrop, 'popupClose')]);
    backdrop.remove();
    ctx.onClose?.();
  }

  search.addEventListener('input', () => { query = search.value; renderRows(); });
  closeBtn.addEventListener('click', close);
  footClose.addEventListener('click', close);
  resetBtn.addEventListener('click', resetTab);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  const unsubscribe = store.subscribe(update);

  renderRows();
  fadeIn(backdrop, 'popupOpen');
  popIn(panel, origin);
  tabRow.layout(false);

  return { close };
}

function renderRow(def, ctx) {
  const { store, message } = ctx;
  const label = h('div.row-label', {}, def.label);
  const el = h('div.row', {}, label);
  // Long press → reset to default (§17). Attached first so it can swallow
  // the click that ends the hold before the row's own tap handler sees it.
  if (def.reset) {
    onLongPress(el, ({ x, y }) => openMenu({
      x, y,
      items: [{ label: 'reset to default', onSelect: () => store.update((s) => def.reset(s)) }],
    }));
  }
  let control = null;
  let wide = false;
  let refresh = () => {};
  let setEnabled = () => {};
  let enabled = true;

  switch (def.type) {
    case 'switch': {
      control = h('span.switch', { role: 'switch', 'aria-label': def.label });
      el.classList.add('row-tap');
      el.addEventListener('click', () => {
        if (!enabled) return;
        store.update((s) => def.set(s, !def.get(s)));
      });
      refresh = (s) => {
        const on = !!def.get(s);
        control.classList.toggle('on', on);
        control.setAttribute('aria-checked', String(on));
      };
      setEnabled = (on) => { control.setAttribute('aria-disabled', String(!on)); el.classList.toggle('disabled', !on); };
      break;
    }
    case 'choice': {
      wide = true;
      const s0 = store.get();
      const seg = createSegmented({
        options: def.options(s0),
        value: def.get(s0),
        wrap: true,
        label: def.label,
        onChange: (v) => { store.update((s) => def.set(s, v)); def.onChanged?.(v); },
        onLocked: () => message(MSG.locked),
      });
      control = seg.el;
      refresh = (s) => {
        const locked = new Map(def.options(s).map((o) => [o.value, !!o.locked]));
        seg.setLocked((o) => locked.get(o.value));
        seg.setValue(def.get(s));
      };
      setEnabled = (on) => seg.setDisabled(!on);
      break;
    }
    case 'number': {
      const field = createNumberField({
        value: def.get(store.get()),
        min: def.min, max: def.max, step: def.step, format: def.format, label: def.label,
        onChange: (v) => store.update((s) => def.set(s, v)),
      });
      control = field.el;
      refresh = (s) => field.setValue(def.get(s));
      setEnabled = (on) => field.setDisabled(!on);
      break;
    }
    case 'color': {
      const hex = h('input.input', {
        type: 'text', maxLength: 7, 'aria-label': `${def.label} color`,
        autocomplete: 'off', autocapitalize: 'characters', spellcheck: false,
      });
      const swatch = h('input.swatch', { type: 'color', 'aria-label': `${def.label} color picker` });
      control = h('div.colorctl', {}, hex, swatch);
      const commit = (value) => {
        let v = value.trim();
        if (!v.startsWith('#')) v = `#${v}`;
        if (isHex(v)) store.update((s) => def.set(s, v));
        else refresh(store.get());
      };
      hex.addEventListener('change', () => commit(hex.value));
      hex.addEventListener('keydown', (e) => { if (e.key === 'Enter') hex.blur(); });
      swatch.addEventListener('input', () => commit(swatch.value));
      refresh = (s) => {
        const v = def.get(s);
        if (document.activeElement !== hex) hex.value = v;
        swatch.value = v.toLowerCase();
      };
      break;
    }
    case 'date': {
      const input = h('input.input', { type: 'date', 'aria-label': def.label });
      input.addEventListener('change', () => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(input.value)) store.update((s) => def.set(s, input.value));
      });
      control = input;
      refresh = (s) => { if (document.activeElement !== input) input.value = def.get(s); };
      setEnabled = (on) => { input.disabled = !on; };
      break;
    }
    case 'text': {
      control = h('span.row-value');
      refresh = (s) => { control.textContent = def.value(s); };
      break;
    }
    case 'action': {
      const cls = def.kind === 'destructive' ? 'button.btn.destructive' : def.kind === 'primary' ? 'button.btn.primary' : 'button.btn';
      control = h(cls, { type: 'button', onclick: () => def.run?.() }, def.button);
      setEnabled = (on) => { control.disabled = !on; };
      break;
    }
    default:
      throw new Error(`unknown settings row type ${def.type}`);
  }

  control.classList.add(wide ? 'row-wide' : 'row-control');
  el.append(control, h('div.row-desc', {}, def.desc));

  return {
    el,
    update(state) {
      const on = def.enabled ? def.enabled(state) !== false : true;
      if (on !== enabled || !el.dataset.ready) {
        enabled = on;
        el.classList.toggle('disabled', !on);
        setEnabled(on);
        el.dataset.ready = '1';
      }
      label.classList.toggle('changed', def.isDefault ? !def.isDefault(state) : false);
      refresh(state);
    },
  };
}
