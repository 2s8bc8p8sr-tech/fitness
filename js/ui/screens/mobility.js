// Mobility (spec §12.4): a timed list where each move counts down and the next
// one starts by itself. The position comes from the clock (§13.3). Closing the
// panel pauses it, and it continues from there on the same day.

import { h } from '../dom.js';
import { openSheet } from '../components/sheet.js';
import { appDay } from '../../core/dates.js';
import { mobilityIntervals } from '../../core/training.js';
import { startClock, pauseClock, resumeClock, elapsed, positionAt, seekClock } from '../../core/intervals.js';
import { formatClock } from '../../core/timers.js';
import { TRAINING } from '../content.js';
import { unlock, beep } from '../audio.js';
import { flash } from '../flash.js';
import { keepAwake } from '../wakelock.js';
import { MSG } from '../strings.js';

let open = null;

const label = (i) => `${i.exercise.name}${i.side ? ` — ${i.side}` : ''}`;

export function openMobility(ctx) {
  if (open) return open;
  const { store } = ctx;
  const intervals = mobilityIntervals(TRAINING);
  const day = appDay(new Date());
  unlock();

  const setClock = (clock) => store.update((s) => { s.mobility = clock && { ...clock, day }; });
  const at = Date.now();
  const saved = store.get().mobility;
  const usable = saved && saved.day === day && !positionAt(intervals, elapsed(saved, at)).done;
  setClock(usable ? resumeClock(saved, at) : startClock(at));

  const name = h('p.cook-text');
  const time = h('p.timer-big');
  const cues = h('p');
  const next = h('p.secondary');
  const back = h('button.btn', { type: 'button' }, 'back');
  const pause = h('button.btn.outline', { type: 'button' });
  const skip = h('button.btn', { type: 'button' }, 'skip');

  const release = keepAwake();
  let index = positionAt(intervals, elapsed(store.get().mobility, at)).index;
  const sheet = openSheet({
    title: 'mobility',
    body: [h('div.cook-step', {}, name, time, cues, next)],
    foot: [back, pause, skip],
    dismissable: false,
    onClose: () => {
      open = null;
      clearInterval(ticker);
      release();
      const clock = store.get().mobility;
      if (clock) setClock(pauseClock(clock, Date.now()));
    },
  });

  function render() {
    const clock = store.get().mobility;
    if (!clock || sheet.closed) return;
    const pos = positionAt(intervals, elapsed(clock, Date.now()));
    if (pos.done) { finish(); return; }
    // One cue per change, also after several moves passed in the background.
    if (pos.index > index) cue();
    index = pos.index;
    const i = intervals[index];
    name.textContent = label(i);
    time.textContent = formatClock(pos.left);
    cues.textContent = i.exercise.cues.join(' ');
    const after = intervals[index + 1];
    next.textContent = [i.note, after ? `next — ${label(after)}` : 'last one', `${formatClock(pos.totalLeft)} left`].filter(Boolean).join(' · ');
    back.disabled = index === 0;
    pause.textContent = clock.pausedAt === null ? 'pause' : 'resume';
  }

  function cue() {
    if (document.visibilityState !== 'visible') return;
    beep(store.get().settings.beeps);
    flash();
  }

  function finish() {
    cue();
    store.update((s) => { s.mobility = null; s.checks.daily.mobility = true; });
    ctx.message(MSG.mobilityDone);
    sheet.close();
  }

  function seek(to) {
    if (to >= intervals.length) { finish(); return; }
    index = to;
    setClock(seekClock(intervals, to, Date.now(), store.get().mobility.pausedAt !== null));
    render();
  }

  back.addEventListener('click', () => seek(Math.max(0, index - 1)));
  skip.addEventListener('click', () => seek(index + 1));
  pause.addEventListener('click', () => {
    const clock = store.get().mobility;
    const t = Date.now();
    setClock(clock.pausedAt === null ? pauseClock(clock, t) : resumeClock(clock, t));
    render();
  });

  // Ticks only while the clock runs; the numbers come from timestamps.
  const ticker = setInterval(() => { if (store.get().mobility?.pausedAt === null) render(); }, 250);
  render();
  open = sheet;
  return sheet;
}
