// Run screen and pocket mode (spec §13.2–§13.6). The run is a saved clock plus
// its interval list, so a reload or a locked phone comes back to the right
// place. Closing the panel pauses the run; the card then offers `continue`.

import { h } from '../dom.js';
import { openSheet } from '../components/sheet.js';
import { errorPopup } from '../components/popup.js';
import { appDay, planWeek } from '../../core/dates.js';
import { findItem, setItemDone } from '../../core/training.js';
import { runIntervals, cueEvents, latestCue, savedRunStatus, INTERVAL_NAMES } from '../../core/runs.js';
import { startClock, pauseClock, resumeClock, elapsed, positionAt } from '../../core/intervals.js';
import { formatClock } from '../../core/timers.js';
import { TRAINING } from '../content.js';
import { unlock, unlockSpeech, beep, tick, speak } from '../audio.js';
import { flash } from '../flash.js';
import { keepAwake, wakeLockSupported } from '../wakelock.js';
import { MSG, CONFIRM, NOTICE } from '../strings.js';

const HOLD_MS = 1000;
const HOLD_TOLERANCE = 30;

let open = null;
let starting = false;

/** Is there a paused or running run for this planned item today? */
export function hasSavedRun(state, origin, now = new Date()) {
  return state.run?.origin === origin && savedRunStatus(state.run, appDay(now), now.getTime()) === 'open';
}

/** Start the run planned from `origin`, or continue it. Call from a tap. */
export async function openRun(ctx, origin) {
  if (open || starting) return;
  const { store } = ctx;
  unlock();
  unlockSpeech();
  if (!hasSavedRun(store.get(), origin)) {
    const state = store.get();
    const week = planWeek(state.plan.startDate, new Date(), state.plan.repeats);
    const item = findItem(state, TRAINING, week, origin);
    if (item?.type !== 'run') return;
    // One-time notices come before the clock starts.
    starting = true;
    const first = { runIntro: NOTICE.runIntro, ...(wakeLockSupported() ? {} : { wakeLock: NOTICE.wakeLock }) };
    for (const [id, text] of Object.entries(first)) {
      if (store.get().notices[id]) continue;
      await errorPopup(text);
      store.update((s) => { s.notices[id] = true; });
    }
    starting = false;
    unlock();
    const now = Date.now();
    store.update((s) => {
      s.run = { ...startClock(now), day: appDay(new Date(now)), origin, name: item.name, intervals: runIntervals(item.run) };
    });
    beep(store.get().settings.beeps);
  } else {
    store.update((s) => { s.run = { ...s.run, ...resumeClock(s.run, Date.now()) }; });
  }
  show(ctx);
}

/** After a reload in the middle of a run, go straight back to it. */
export function restoreRun(ctx) {
  const { store } = ctx;
  const saved = store.get().run;
  const status = savedRunStatus(saved, appDay(new Date()), Date.now());
  if (status === 'stale') store.update((s) => { s.run = null; });
  else if (status === 'open' && saved.pausedAt === null) show(ctx);
}

function show(ctx) {
  const { store } = ctx;
  const { origin, intervals, name: title } = store.get().run;
  const events = cueEvents(intervals);
  const position = () => positionAt(intervals, elapsed(store.get().run, Date.now()));
  let last = elapsed(store.get().run, Date.now()); // cues up to here were played
  let lastSecond = null;

  const name = h('p.run-name');
  const time = h('p.timer-big');
  const next = h('p.secondary');
  const pace = h('p.secondary', {}, NOTICE.pace);
  const pause = h('button.btn.primary', { type: 'button' });
  const end = h('button.btn', { type: 'button' }, 'end');
  const lock = h('button.btn.outline', { type: 'button' }, 'pocket mode');

  const release = keepAwake();
  const sheet = openSheet({
    title,
    body: [h('div.run', {}, name, time, next, pace)],
    foot: [end, h('span.grow'), lock, pause],
    dismissable: false,
    onClose: () => {
      open = null;
      clearInterval(ticker);
      pocket.hide();
      release();
      if (store.get().run) store.update((s) => { s.run = { ...s.run, ...pauseClock(s.run, Date.now()) }; });
    },
  });
  const pocket = createPocket();

  function render() {
    const { run } = store.get();
    if (!run || sheet.closed) return;
    const pos = position();
    const i = intervals[pos.index];
    const paused = run.pausedAt !== null;
    name.textContent = `${INTERVAL_NAMES[i.kind]}${paused ? ' — paused' : ''}`;
    time.textContent = formatClock(pos.left);
    const after = intervals[pos.index + 1];
    next.textContent = `${after ? `next — ${INTERVAL_NAMES[after.kind]} ${formatClock(after.seconds * 1000)}` : 'last part'} · ${formatClock(pos.totalLeft)} left`;
    pause.textContent = paused ? 'resume' : 'pause';
    lock.disabled = paused;
    pocket.update(INTERVAL_NAMES[i.kind], time.textContent);
  }

  function step() {
    const { run, settings } = store.get();
    // While hidden nothing is announced; on return the latest cue still is.
    if (!run || run.pausedAt !== null || document.visibilityState !== 'visible') return;
    const ms = elapsed(run, Date.now());
    const event = latestCue(events, last, ms);
    last = ms;
    const pos = position();
    const second = Math.ceil(pos.left / 1000);
    if (event) {
      beep(settings.beeps);
      if (event.change) flash();
      speak(event.text, settings.voiceCues, settings.beeps ? 400 : 0);
    } else if (second !== lastSecond && second >= 1 && second <= 3) {
      tick(settings.beeps); // the last 3 seconds of every interval
    }
    lastSecond = second;
    if (pos.done) finish();
    else render();
  }

  function finish() {
    store.update((s) => { s.run = null; setItemDone(s, origin, true); });
    ctx.message(MSG.runDone);
    sheet.close();
  }

  pause.addEventListener('click', () => {
    unlock();
    const now = Date.now();
    store.update((s) => { s.run = { ...s.run, ...(s.run.pausedAt === null ? pauseClock(s.run, now) : resumeClock(s.run, now)) }; });
    render();
  });
  lock.addEventListener('click', () => pocket.show());
  end.addEventListener('click', async () => {
    // In the cool-down the run itself is finished, so it counts.
    if (position().index === intervals.length - 1) { finish(); return; }
    if (!(await ctx.confirm(CONFIRM.endRun)) || sheet.closed) return;
    store.update((s) => { s.run = null; });
    sheet.close();
  });

  const ticker = setInterval(step, 200);
  render();
  pocket.show();
  open = sheet;
}

/**
 * Pocket mode (§13.6): a full-screen view that ignores every touch except a
 * 1 s hold, which shows a growing ring and returns to the run screen.
 */
function createPocket() {
  const name = h('p.run-name');
  const time = h('p.timer-big');
  const ring = h('div.pocket-ring', { 'aria-hidden': 'true' });
  const el = h('div.pocket', { role: 'button', 'aria-label': 'hold to unlock' }, name, time, h('p.secondary', {}, 'hold to unlock'), ring);
  let hold = null;

  function cancel() {
    if (!hold) return;
    clearTimeout(hold.timer);
    hold = null;
    ring.classList.remove('growing');
  }
  const hide = () => { cancel(); el.remove(); };

  el.addEventListener('pointerdown', (e) => {
    cancel();
    ring.style.left = `${e.clientX}px`;
    ring.style.top = `${e.clientY}px`;
    void ring.offsetWidth; // start growing from the small size
    ring.classList.add('growing');
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: setTimeout(hide, HOLD_MS) };
  });
  el.addEventListener('pointermove', (e) => {
    if (hold?.id === e.pointerId && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > HOLD_TOLERANCE) cancel();
  });
  for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, (e) => { if (hold?.id === e.pointerId) cancel(); });
  // After a reload mid-run, iOS needs a touch before sound works again.
  el.addEventListener('pointerup', () => { unlock(); unlockSpeech(); }, { once: true });
  for (const type of ['touchstart', 'touchmove', 'contextmenu']) el.addEventListener(type, (e) => e.preventDefault(), { passive: false });

  return {
    show() { document.getElementById('layer').append(el); },
    hide,
    update(n, t) { name.textContent = n; time.textContent = t; },
  };
}
