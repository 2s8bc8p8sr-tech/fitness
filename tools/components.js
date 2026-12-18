// Every component on one page, for checking them in a desktop browser.
// Open http://localhost:8080/tools/components.html (node tools/serve.js).

import { h, card } from '../js/ui/dom.js';
import * as theme from '../js/ui/theme.js';
import * as motion from '../js/ui/motion.js';
import { defaultSettings } from '../js/core/state.js';
import { counterTap, toggleCell } from '../js/core/cells.js';
import { installPress } from '../js/ui/components/press.js';
import { createSegmented } from '../js/ui/components/segmented.js';
import { createNumberField } from '../js/ui/components/numberfield.js';
import { createDone, createCells } from '../js/ui/components/cells.js';
import { onLongPress } from '../js/ui/components/longpress.js';
import { openMenu } from '../js/ui/components/menu.js';
import { confirm, errorPopup, textPopup } from '../js/ui/components/popup.js';
import { showMessage } from '../js/ui/components/message.js';
import { CONFIRM, ERROR } from '../js/ui/strings.js';

const settings = defaultSettings();
installPress();
motion.configure(settings);
theme.apply(settings);

const screen = document.getElementById('screen');
screen.classList.add('section');

// theme switcher, so every component can be seen in every preset
const themeRow = createSegmented({
  options: theme.THEMES.filter((t) => t !== 'custom').map((t) => ({ value: t, label: t })),
  value: settings.theme,
  wrap: true,
  label: 'theme',
  onChange: (v) => { settings.theme = v; theme.apply(settings); },
});
screen.append(card('theme', themeRow.el));

// buttons: every role and state
screen.append(card('buttons',
  h('div.step-controls', {},
    h('button.btn', { type: 'button', onclick: () => showMessage('standard') }, 'standard'),
    h('button.btn.primary', { type: 'button', onclick: () => showMessage('primary') }, 'primary'),
    h('button.btn.destructive', { type: 'button', onclick: () => showMessage('destructive') }, 'destructive'),
    h('button.btn.selected', { type: 'button' }, 'selected'),
  ),
  h('div.step-controls', {},
    h('button.btn', { type: 'button', disabled: true }, 'disabled'),
    h('button.btn.primary', { type: 'button', disabled: true }, 'primary'),
    h('button.btn.destructive', { type: 'button', disabled: true }, 'destructive'),
  ),
));

// segmented row, with one locked option
const seg = createSegmented({
  options: [{ value: 'have', label: 'have' }, { value: 'low', label: 'low' }, { value: 'need', label: 'need' }],
  value: 'have',
  label: 'stock',
  onChange: (v) => showMessage(v),
});
const segOff = createSegmented({
  options: [{ value: 'a', label: 'enabled' }, { value: 'b', label: 'locked', locked: true }],
  value: 'a',
  label: 'locked example',
  onLocked: () => showMessage('locked — unlocks after week 10'),
});
screen.append(card('segmented rows', seg.el, segOff.el));

// switch row
let on = true;
const sw = h('span.switch.on', { role: 'switch', 'aria-checked': 'true' });
const swRow = h('div.row.row-tap', {}, h('div.row-label', {}, 'a switch'), h('div.row-control', {}, sw), h('div.row-desc', {}, 'the whole row is the tap target'));
swRow.addEventListener('click', () => { on = !on; sw.classList.toggle('on', on); sw.setAttribute('aria-checked', String(on)); });
screen.append(card('switch', swRow));

// done states, set cells with warm-up cells, counter
let habit = false;
const done = createDone({ label: 'creatine 3–5 g', onToggle: () => { habit = !habit; done.update(habit); } });
done.update(habit);

let sets = [];
const setCells = createCells({
  count: 5,
  labels: ['w', 'w', '1', '2', '3'],
  label: 'sets',
  onTap: (n) => { sets = toggleCell(sets, n); paintSets(); },
});
const paintSets = () => setCells.update((n) => sets.includes(n), (n) => n <= 2);
paintSets();

let water = 0;
const counter = createCells({
  count: 8,
  label: 'water',
  onTap: (n) => { water = counterTap(water, n); counter.update((i) => i <= water); },
});
counter.update(() => false);

screen.append(card('done states',
  done.el,
  h('p.secondary', {}, 'set cells — the dashed ones are warm-up sets'),
  setCells.el,
  h('p.secondary', {}, 'water counter'),
  counter.el,
));

// number field
let kg = 12;
const field = createNumberField({
  value: kg, min: 8, max: 48, step: 4, format: (v) => `${v} kg`, label: 'load',
  onChange: (v) => { kg = v; },
});
screen.append(card('number field — tap, hold, or type', field.el));

// long press → context menu
const target = h('div.card.tap', {}, h('span', {}, 'long press me — beef pasta'));
onLongPress(target, ({ x, y }) => openMenu({
  x, y,
  items: [
    { label: 'swap today', onSelect: () => showMessage('swap today') },
    { label: 'swap always', onSelect: () => showMessage('swap always') },
    'separator',
    { label: 'reset to default', onSelect: () => showMessage('reset to default') },
    { label: 'throw out', destructive: true, onSelect: () => showMessage('thrown out') },
  ],
}));
target.addEventListener('click', () => showMessage('tap, not a long press'));
screen.append(target);

// popups
screen.append(card('popups',
  h('div.step-controls', {},
    h('button.btn', { type: 'button', onclick: async () => showMessage((await confirm(CONFIRM.throwOut)) ? 'thrown out' : 'canceled') }, 'confirm'),
    h('button.btn', { type: 'button', onclick: async () => showMessage((await confirm(CONFIRM.repeatWeek)) ? 'week repeated' : 'canceled') }, 'primary confirm'),
    h('button.btn', { type: 'button', onclick: () => errorPopup(ERROR.invalidBackup) }, 'error'),
    h('button.btn', { type: 'button', onclick: async () => { const t = await textPopup({ prompt: 'paste your backup below', action: 'import' }); showMessage(t === null ? 'canceled' : `${t.length} characters`); } }, 'text popup'),
  ),
));

// title strip
screen.append(h('div.panel', {}, h('div.strip', {}, h('span', {}, 'strength a'), h('button.btn', { type: 'button' }, '×')), h('div', { style: { padding: '12px' } }, 'a panel with a title strip')));
