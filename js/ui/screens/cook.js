// Cook mode (spec §10.4): one step per screen in large text, previous / next,
// `start timer` on steps with a time, and a strip of every running timer at
// the top (`rice — 32:10`). The session and its timers live in the state, so
// closing the panel or reloading comes back to the same step. The screen
// stays awake while it's open (§13.6).

import { h } from '../dom.js';
import { openSheet } from '../components/sheet.js';
import { onLongPress } from '../components/longpress.js';
import { openMenu } from '../components/menu.js';
import { cookSteps, getPrepPlan, getRecipe, finishPrep, madeIt, enjoyText } from '../../core/food.js';
import { startTimer, remaining, isPaused, pause, resume, formatClock } from '../../core/timers.js';
import { FOOD } from '../content.js';
import { today } from '../food-ui.js';
import { onTick } from '../timers.js';
import { unlock } from '../audio.js';
import { keepAwake } from '../wakelock.js';
import { MSG } from '../strings.js';

let open = null;

/** The recipes a session cooks, in order. */
function sessionRecipes(cook) {
  if (cook.kind === 'plan') return getPrepPlan(FOOD, cook.id)?.recipes ?? [];
  return [cook.id];
}

export function sessionTitle(cook) {
  if (cook.kind === 'plan') return getPrepPlan(FOOD, cook.id)?.name ?? 'prep';
  return getRecipe(FOOD, cook.id)?.name ?? 'cook';
}

/**
 * Open cook mode. `session` = { kind: 'plan' | 'recipe', id, slot? }. When a
 * different session is already saved, the new one replaces it (the old
 * timers are dropped).
 */
export function openCook(ctx, session) {
  const { store } = ctx;
  if (open) return open;
  const saved = store.get().cook;
  const same = saved && (!session || (saved.kind === session.kind && saved.id === session.id));
  if (!same) {
    if (!session) return null;
    store.update((s) => { s.cook = { kind: session.kind, id: session.id, slot: session.slot ?? null, step: 0 }; s.timers = []; });
  }
  const cook = () => store.get().cook;
  const steps = cookSteps(FOOD, sessionRecipes(cook()));
  if (!steps.length) return null;

  const strip = h('div.timer-strip');
  const where = h('p.secondary');
  const text = h('p.cook-text');
  const timerBtn = h('button.btn.primary', { type: 'button' });
  const prev = h('button.btn', { type: 'button' }, 'previous');
  const next = h('button.btn.primary', { type: 'button' }, 'next');

  const release = keepAwake();
  let detachLongPress = null;
  const sheet = openSheet({
    title: `cook — ${sessionTitle(cook())}`,
    body: [strip, h('div.cook-step', {}, where, text, h('div.btn-row', {}, timerBtn))],
    foot: [prev, h('span.grow'), next],
    dismissable: false,
    onClose: () => { open = null; release(); unsubscribe(); untick(); detachLongPress?.(); },
  });

  const stepIndex = () => Math.min(Math.max(0, cook()?.step ?? 0), steps.length - 1);
  const timerId = (step) => `${step.recipe}-${step.index}`;

  function renderStrip(now = Date.now()) {
    const timers = store.get().timers ?? [];
    // Keep chips in place between ticks; only their labels change.
    if (strip.childElementCount !== timers.length || [...strip.children].some((c, i) => c.dataset.id !== timers[i].id)) {
      strip.replaceChildren(...timers.map((t) => {
        const chip = h('button.btn.chip', { type: 'button', 'data-id': t.id });
        chip.addEventListener('click', () => {
          const timer = (store.get().timers ?? []).find((x) => x.id === t.id);
          if (timer?.fired) store.update((s) => { s.timers = s.timers.filter((x) => x.id !== t.id); });
        });
        return chip;
      }));
    }
    timers.forEach((t, i) => {
      const chip = strip.children[i];
      const ended = t.fired || (!isPaused(t) && remaining(t, now) === 0);
      chip.textContent = `${t.label} — ${ended ? 'done' : formatClock(remaining(t, now))}${isPaused(t) ? ' · paused' : ''}`;
      chip.classList.toggle('primary', ended);
    });
  }

  function renderTimerButton(now = Date.now()) {
    const step = steps[stepIndex()];
    if (!step.timerSeconds) { timerBtn.hidden = true; return; }
    timerBtn.hidden = false;
    const t = (store.get().timers ?? []).find((x) => x.id === timerId(step));
    if (!t) {
      timerBtn.textContent = `start timer — ${formatClock(step.timerSeconds * 1000)}`;
      timerBtn.className = 'btn primary';
    } else if (t.fired || remaining(t, now) === 0) {
      timerBtn.textContent = 'restart timer';
      timerBtn.className = 'btn';
    } else {
      timerBtn.textContent = isPaused(t) ? `resume — ${formatClock(remaining(t, now))}` : `pause — ${formatClock(remaining(t, now))}`;
      timerBtn.className = 'btn outline';
    }
  }

  function render() {
    if (!cook()) { sheet.close(); return; }
    const i = stepIndex();
    const step = steps[i];
    where.textContent = `step ${i + 1} of ${steps.length} · ${step.recipeName}${step.count > 1 ? ` ${step.index + 1}/${step.count}` : ''}`;
    text.textContent = step.text;
    prev.disabled = i === 0;
    const last = i === steps.length - 1;
    next.textContent = last ? 'done' : 'next';
    renderTimerButton();
    renderStrip();
  }

  timerBtn.addEventListener('click', () => {
    unlock();
    const step = steps[stepIndex()];
    const id = timerId(step);
    const now = Date.now();
    store.update((s) => {
      const t = (s.timers ?? []).find((x) => x.id === id);
      if (!t || t.fired || remaining(t, now) === 0) {
        s.timers = startTimer(s.timers ?? [], { id, label: step.recipeName, seconds: step.timerSeconds }, now);
      } else {
        s.timers = s.timers.map((x) => (x.id === id ? (isPaused(x) ? resume(x, now) : pause(x, now)) : x));
      }
    });
  });

  detachLongPress = onLongPress(strip, ({ x, y, target }) => {
    const id = target.closest?.('[data-id]')?.dataset.id;
    if (!id) return;
    openMenu({ x, y, items: [{ label: 'cancel timer', destructive: true, onSelect: () => store.update((s) => { s.timers = s.timers.filter((t) => t.id !== id); }) }] });
  });

  prev.addEventListener('click', () => store.update((s) => { s.cook.step = Math.max(0, stepIndex() - 1); }));
  next.addEventListener('click', () => {
    unlock();
    const i = stepIndex();
    if (i < steps.length - 1) { store.update((s) => { s.cook.step = i + 1; }); return; }
    finish();
  });

  function finish() {
    const session = cook();
    const ids = sessionRecipes(session);
    const day = today();
    const recipe = session.kind === 'recipe' ? getRecipe(FOOD, session.id) : null;
    let text;
    store.update((s) => {
      if (recipe && !recipe.produces) {
        text = enjoyText(madeIt(s, recipe, session.slot, day));
      } else {
        text = MSG.prepDone(finishPrep(s, FOOD, ids, day));
      }
      s.cook = null;
      s.timers = [];
    });
    ctx.message(text);
  }

  const unsubscribe = store.subscribe(() => { if (!sheet.closed) render(); });
  const untick = onTick((now) => { renderStrip(now); renderTimerButton(now); });
  render();

  // The × keeps the session, so it can be continued from food → prep.
  open = sheet;
  return sheet;
}

/** Drop a saved session and its timers. */
export function stopCooking(store) {
  store.update((s) => { s.cook = null; s.timers = []; });
}
