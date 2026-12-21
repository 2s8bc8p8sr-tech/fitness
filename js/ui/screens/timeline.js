// timeline (spec §7.5, §14): the two templates with done marks and links, the
// current-time line, and edit mode.
//
// Edit mode: tap an entry to change it, hold and drag to move it. Holding
// without moving opens its context menu on release (edit, delete).

import { h } from '../dom.js';
import { createSegmented } from '../components/segmented.js';
import { createDone } from '../components/cells.js';
import { openMenu } from '../components/menu.js';
import { entryPopup } from '../components/popup.js';
import { cancelPress } from '../components/press.js';
import { animateTo } from '../motion.js';
import { appDay, dayIndex } from '../../core/dates.js';
import {
  entriesOf, entriesOn, isMarked, toggleMark, minuteOf, startedCount, addEntry, editEntry, deleteEntry, moveEntry,
} from '../../core/timeline.js';
import { timelines } from '../../data/timelines.js';
import { describe, dayNote } from '../timeline-ui.js';
import { dayKind } from '../../core/food.js';
import { onMinute } from '../clock.js';
import { MSG, CONFIRM } from '../strings.js';

const HOLD_MS = 450;
const TOLERANCE = 10;
const SCROLL_EDGE = 110;
const SCROLL_STEP = 9;

export function createTimeline(ctx) {
  const { store } = ctx;
  let kind = dayKind(store.get(), appDay(new Date()));
  let shownKind = `${appDay(new Date())} ${kind}`; // follow a new day or a day off
  let editing = false;
  let drag = null;
  let lineAt = -1;

  const seg = createSegmented({
    options: [{ value: 'weekday', label: 'weekday' }, { value: 'weekend', label: 'weekend' }],
    value: kind,
    label: 'timeline template',
    onChange: (v) => { kind = v; render(); },
  });
  seg.el.style.flex = '1';
  const edit = h('button.btn', { type: 'button' }, 'edit');
  const hint = h('p.secondary', {}, 'tap to change · hold and drag to move · hold for delete');
  const list = h('div.list.timeline');
  const add = h('button.btn.outline', { type: 'button' }, 'add entry');
  const el = h('div', { 'aria-label': 'timeline' },
    h('section.card', {}, h('div.card-head', {}, seg.el, edit), hint, list, add));

  edit.addEventListener('click', () => { editing = !editing; render(); });
  add.addEventListener('click', async () => {
    const at = kind;
    const values = await entryPopup({ prompt: 'new entry', time: '12:00', label: '' });
    if (values) store.update((s) => addEntry(s, timelines, at, values));
  });

  const entryById = (id) => entriesOf(store.get(), timelines, kind).find((e) => e.id === id);

  async function change(id) {
    const at = kind;
    const entry = entryById(id);
    if (!entry) return;
    const values = await entryPopup({ prompt: 'change entry', time: entry.time, label: entry.label });
    if (values) store.update((s) => editEntry(s, timelines, at, id, values));
  }
  async function remove(id) {
    const at = kind;
    if (await ctx.confirm(CONFIRM.deleteEntry)) store.update((s) => deleteEntry(s, timelines, at, id));
  }

  // ---------- rows ----------

  const timeEl = (entry) => h('span.tl-time', {}, entry.time);

  function viewRow(state, entry, isToday) {
    const info = isToday ? describe(ctx, state, entry) : { meta: dayNote(entry), open: null };
    const text = h('span', {}, entry.label, info.meta ? h('span.meta', {}, info.meta) : null);
    const main = info.open
      ? h('button.row-tap.tl-main', { type: 'button', onclick: info.open }, timeEl(entry), text)
      : h('div.tl-main', {}, timeEl(entry), text);
    if (!isToday) return h('div.item', {}, main);
    const done = createDone({ label: 'done', onToggle: () => store.update((s) => toggleMark(s, entry.id)) });
    done.el.setAttribute('aria-label', `${entry.label} done`);
    done.update(isMarked(state, entry.id));
    return h('div.item', {}, main, done.el);
  }

  const editRow = (entry) => h('button.row-tap.tl-main.tl-edit', { type: 'button', 'data-id': entry.id },
    timeEl(entry), h('span', {}, entry.label, entry.day === undefined ? null : h('span.meta', {}, dayNote(entry))));

  function render(state = store.get()) {
    if (drag) return; // the drop draws the new order
    const day = appDay(new Date());
    const todayKind = dayKind(state, day);
    if (`${day} ${todayKind}` !== shownKind && !editing) { shownKind = `${day} ${todayKind}`; kind = todayKind; seg.setValue(kind); }
    const isToday = kind === todayKind;
    edit.textContent = editing ? 'done' : 'edit';
    edit.classList.toggle('selected', editing);
    hint.hidden = !editing;
    add.hidden = !editing;
    list.classList.toggle('editing', editing);
    const all = entriesOf(state, timelines, kind);
    const entries = isToday && !editing ? entriesOn(all, dayIndex(day)) : all;
    if (editing) { list.replaceChildren(...entries.map(editRow)); return; }
    const rows = entries.map((e) => viewRow(state, e, isToday));
    if (isToday) {
      lineAt = startedCount(entries, minuteOf(new Date()));
      rows.splice(lineAt, 0, h('div.now-line', { role: 'separator', 'aria-label': 'now' }));
    }
    list.replaceChildren(...(rows.length ? rows : [h('p.empty', {}, 'no entries — tap edit to add one')]));
  }

  // Move the line when the next entry starts; otherwise leave the rows alone.
  onMinute(() => {
    const day = appDay(new Date());
    if (el.hidden || editing || kind !== dayKind(store.get(), day)) return;
    const entries = entriesOn(entriesOf(store.get(), timelines, kind), dayIndex(day));
    if (startedCount(entries, minuteOf(new Date())) !== lineAt) render();
  });

  // ---------- hold, drag and drop ----------

  let hold = null;
  let swallowClick = false;
  const cancelHold = () => { clearTimeout(hold?.timer); hold = null; };

  list.addEventListener('pointerdown', (e) => {
    swallowClick = false;
    const row = e.target.closest?.('[data-id]');
    if (!editing || drag || !row || e.button > 0) return;
    cancelHold();
    hold = { x: e.clientX, y: e.clientY, pointer: e.pointerId, timer: setTimeout(() => lift(row), HOLD_MS) };
  });
  list.addEventListener('click', (e) => {
    const row = e.target.closest?.('[data-id]');
    if (!editing || !row) return;
    if (swallowClick || drag) { swallowClick = false; return; }
    change(row.dataset.id);
  });
  list.addEventListener('contextmenu', (e) => { if (editing) e.preventDefault(); });
  // Once an entry is lifted, the finger moves it instead of the page.
  list.addEventListener('touchmove', (e) => { if (drag && e.cancelable) e.preventDefault(); }, { passive: false });
  window.addEventListener('scroll', () => { if (hold) cancelHold(); }, { passive: true });

  window.addEventListener('pointermove', (e) => {
    if (hold && e.pointerId === hold.pointer && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > TOLERANCE) cancelHold();
    if (drag && !drag.dropping && e.pointerId === drag.pointer) { drag.y = e.clientY; place(); }
  });
  window.addEventListener('pointerup', (e) => {
    if (hold?.pointer === e.pointerId) cancelHold();
    if (drag && !drag.dropping && e.pointerId === drag.pointer) drop(true);
  });
  window.addEventListener('pointercancel', (e) => {
    if (hold?.pointer === e.pointerId) cancelHold();
    if (drag && !drag.dropping && e.pointerId === drag.pointer) drop(false);
  });

  function lift(row) {
    const { x, y, pointer } = hold;
    hold = null;
    swallowClick = true;
    cancelPress();
    const rows = [...list.children];
    const boxes = rows.map((r) => ({ middle: r.offsetTop + r.offsetHeight / 2, height: r.offsetHeight }));
    const from = rows.indexOf(row);
    drag = { row, rows, boxes, from, to: from, pointer, x, y, startY: y, startScroll: window.scrollY, moved: false, dropping: false, frame: 0 };
    row.classList.add('lifted');
    const scroll = () => {
      if (!drag || drag.dropping) return;
      const dir = drag.y < SCROLL_EDGE ? -1 : drag.y > window.innerHeight - SCROLL_EDGE ? 1 : 0;
      if (dir && drag.moved) { window.scrollBy(0, dir * SCROLL_STEP); place(); }
      drag.frame = requestAnimationFrame(scroll);
    };
    drag.frame = requestAnimationFrame(scroll);
  }

  function place() {
    const { row, rows, boxes, from } = drag;
    const dy = drag.y - drag.startY + window.scrollY - drag.startScroll;
    if (Math.abs(dy) > TOLERANCE) drag.moved = true;
    if (!drag.moved) return;
    row.style.transform = `translateY(${dy}px)`;
    const middle = boxes[from].middle + dy;
    drag.to = boxes.filter((b, i) => i !== from && b.middle < middle).length;
    rows.forEach((r, i) => {
      if (i === from) return;
      const shift = i > from && i <= drag.to ? -1 : i < from && i >= drag.to ? 1 : 0;
      r.style.transform = shift ? `translateY(${shift * boxes[from].height}px)` : '';
    });
  }

  async function drop(commit) {
    const { row, boxes, from, to, moved, frame, x, startY } = drag;
    const id = row.dataset.id;
    const at = kind;
    drag.dropping = true;
    cancelAnimationFrame(frame);
    // Only the click of this touch is swallowed, not a later VoiceOver one.
    setTimeout(() => { swallowClick = false; }, 350);
    const target = commit ? to : from;
    if (moved) {
      // Settle into the gap first, then redraw in the new order.
      const passed = target > from ? boxes.slice(from + 1, target + 1) : boxes.slice(target, from);
      const distance = passed.reduce((sum, b) => sum + b.height, 0) * Math.sign(target - from);
      await animateTo(row, { transform: `translateY(${distance}px)` }, 'relayout');
    }
    row.classList.remove('lifted');
    drag = null;
    if (commit && !moved) {
      openMenu({ x, y: startY, items: [
        { label: 'edit', onSelect: () => change(id) },
        { label: 'delete', destructive: true, onSelect: () => remove(id) },
      ] });
    } else if (commit && to !== from) {
      let time;
      store.update((s) => { time = moveEntry(s, timelines, at, id, to); });
      ctx.message(MSG.timeSet(time));
      return; // the update has drawn it
    }
    render();
  }

  return {
    el,
    update: render,
    onShow() { editing = false; render(); seg.layout(false); },
  };
}
