// Entry point: load state, apply resets, build the shell, wire events.

import * as storage from './ui/storage.js';
import * as store from './ui/store.js';
import * as theme from './ui/theme.js';
import * as motion from './ui/motion.js';
import * as audio from './ui/audio.js';
import { applyResets, defaultState, parseBackup, serialize } from './core/state.js';
import { appDay } from './core/dates.js';
import { h } from './ui/dom.js';
import { installPress } from './ui/components/press.js';
import { showMessage } from './ui/components/message.js';
import { confirm, errorPopup, textPopup } from './ui/components/popup.js';
import { createToolbar } from './ui/components/toolbar.js';
import { openSettings } from './ui/components/settings.js';
import { createRouter, visibleSections } from './ui/router.js';
import { createToday } from './ui/screens/today.js';
import { createFood } from './ui/screens/food.js';
import { createTrain } from './ui/screens/train.js';
import { createTimeline } from './ui/screens/timeline.js';
import { createHealth } from './ui/screens/health.js';
import { MSG, CONFIRM, ERROR } from './ui/strings.js';
import { initTimers } from './ui/timers.js';
import { restoreRun } from './ui/screens/run.js';
import { createFluid } from './ui/fluid.js';
import { onMinute } from './ui/clock.js';

// Home-screen app on iOS: navigator.standalone is the reliable signal there.
if (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches) {
  document.documentElement.classList.add('standalone');
}

// ---------- state ----------

const loaded = storage.load(new Date());
store.init(loaded.state);
applyResets(store.get(), new Date());
if (loaded.firstRun) storage.scheduleSave(store.get());
storage.requestPersist();

// ---------- service worker and updates (§21.4) ----------

let waitingWorker = null;
let reloading = false;

function setUpdateReady(worker) {
  waitingWorker = worker;
  router.update(store.get());
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  // On localhost the worker is off unless ?sw is in the address, so edits show
  // up on a plain reload while developing.
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if (local && !new URLSearchParams(location.search).has('sw')) return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js');
    if (reg.waiting && navigator.serviceWorker.controller) setUpdateReady(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) setUpdateReady(worker);
      });
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) location.reload();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  } catch (error) {
    console.warn('road to fitness: service worker not registered', error);
  }
}

function applyUpdate() {
  if (!waitingWorker) return;
  reloading = true;
  waitingWorker.postMessage('skipWaiting');
}

// ---------- shared actions ----------

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

async function copyBackup() {
  if (!(await copyText(serialize(store.get())))) { showMessage(MSG.copyFailed); return; }
  store.update((s) => { s.lastBackup = appDay(new Date()); });
  showMessage(MSG.backupCopied);
}

async function resetAll() {
  if (!(await confirm(CONFIRM.resetAll))) return;
  storage.unlock();
  store.replace(defaultState(new Date()));
  storage.flush();
}

/** Settings → data → import backup (§19.3). */
async function importBackup() {
  const text = await textPopup({ prompt: 'paste your backup below', placeholder: '{ … }', action: 'import' });
  if (text === null) return;
  const next = parseBackup(text, new Date());
  if (!next) { await errorPopup(ERROR.invalidBackup); return; }
  if (!(await confirm(CONFIRM.importBackup))) return;
  storage.unlock();
  applyResets(next, new Date());
  store.replace(next);
  storage.flush();
  showMessage(MSG.backupImported);
}

/** Go to a section, optionally to one of its sub-tabs. */
function navigate(section, tab) {
  router.show(section);
  if (tab) router.screen(section)?.selectTab?.(tab);
}

const ctx = {
  store,
  message: showMessage,
  confirm,
  copyBackup,
  importBackup,
  resetAll,
  navigate,
  updateReady: () => !!waitingWorker,
  applyUpdate,
};

// ---------- shell ----------

installPress();

const router = createRouter({
  host: document.getElementById('screen'),
  store,
  screens: {
    today: () => createToday(ctx),
    food: () => createFood(ctx),
    train: () => createTrain(ctx),
    timeline: () => createTimeline(ctx),
    health: () => createHealth(ctx),
  },
});

const toolbar = createToolbar(document.getElementById('toolbar'), (name) => router.show(name),
  () => window.scrollTo({ top: 0, behavior: motion.dur('slide') ? 'smooth' : 'auto' }));

const fluid = createFluid([...document.querySelectorAll('.fluid')]);

let settingsPanel = null;
const settingsBtn = h('button.btn', { type: 'button' }, 'settings');
settingsBtn.addEventListener('click', () => {
  if (settingsPanel) return;
  const r = settingsBtn.getBoundingClientRect();
  settingsPanel = openSettings({ ...ctx, onClose: () => { settingsPanel = null; } }, `${r.left + r.width / 2}px ${r.top}px`);
});
document.getElementById('corner').append(settingsBtn);

function render(state) {
  motion.configure(state.settings);
  audio.configure(state.settings);
  theme.apply(state.settings);
  router.update(state);
  toolbar.update(visibleSections(state), router.current);
  fluid.update(state);
}

store.subscribe(render);
initTimers(store);
motion.configure(store.get().settings);
audio.configure(store.get().settings);
theme.apply(store.get().settings);
router.show(store.get().ui.lastSection, false);
toolbar.update(visibleSections(store.get()), router.current);
fluid.update(store.get());

restoreRun(ctx);

// Follow-system theme and reduce motion switch live.
theme.onSystemThemeChange(() => render(store.get()));
motion.onReduceMotionChange(() => render(store.get()));

/** Start the new day or week if it's due (§8.1). */
function resetIfDue() {
  const due = applyResets(store.get(), new Date());
  if (due.daily || due.weekly) store.update(() => {});
  return due.daily || due.weekly;
}
onMinute(resetIfDue); // the app was open at 04:00

// Save when hidden; re-check the day and week when back (§8.1, §19.1).
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { storage.flush(); return; }
  if (!resetIfDue()) render(store.get());
  fluid.slosh();
});
window.addEventListener('pagehide', () => storage.flush());

if (loaded.error) {
  errorPopup(ERROR.unreadable, loaded.raw === null ? undefined : {
    label: 'copy raw data',
    onClick: async () => showMessage((await copyText(loaded.raw)) ? MSG.copied : MSG.copyFailed),
  });
}

registerServiceWorker();
