// Settings rows per tab (spec §17). Each row knows how to read and write its
// value, whether it differs from the default (bold label), how to reset, and
// whether it applies right now (grayed out when not).
//
// Row types: choice, switch, number, color, date, text (read-only), action.

import { defaultSettings, HABITS } from '../core/state.js';
import { planWeek, weekKey } from '../core/dates.js';
import { THEMES, COLOR_KEYS, resolveColors, systemDark } from './theme.js';
import { MSG, CONFIRM, HABIT_LABELS } from './strings.js';
import { chooseRunPlan } from '../core/runs.js';
import { resetTimeline } from '../core/timeline.js';
import { unlock, beep, speak } from './audio.js';

const DEFAULTS = defaultSettings();

/** A row bound to state.settings[key]. */
function setting(key, row) {
  return {
    get: (s) => s.settings[key],
    set: (s, v) => { s.settings[key] = v; },
    isDefault: (s) => s.settings[key] === DEFAULTS[key],
    reset: (s) => { s.settings[key] = structuredClone(DEFAULTS[key]); },
    ...row,
  };
}

/** A switch bound to state.settings[group][key]. */
function groupSwitch(group, key, label, desc, extra = {}) {
  return {
    id: `${group}.${key}`,
    type: 'switch',
    label,
    desc,
    get: (s) => s.settings[group][key] !== false,
    set: (s, v) => { s.settings[group][key] = v; },
    isDefault: (s) => (s.settings[group][key] !== false) === DEFAULTS[group][key],
    reset: (s) => { s.settings[group][key] = DEFAULTS[group][key]; },
    ...extra,
  };
}

const currentWeek = (s) => planWeek(s.plan.startDate, new Date(), s.plan.repeats);
const phase2Open = (s) => currentWeek(s) >= 11;

export function buildTabs(ctx) {
  const { store, message, confirm } = ctx;

  const appearance = [
    setting('theme', {
      id: 'theme',
      type: 'choice',
      label: 'theme',
      desc: 'follow system switches between light and dark with your iphone',
      options: () => THEMES.map((t) => ({ value: t, label: t })),
      set: (s, v) => {
        // A preset overwrites every color; custom starts from the colors in use.
        s.settings.colors = resolveColors({ ...s.settings, theme: v === 'custom' ? s.settings.theme : v });
        s.settings.theme = v;
      },
      reset: (s) => { s.settings.theme = DEFAULTS.theme; s.settings.colors = { ...DEFAULTS.colors }; },
    }),
    ...COLOR_KEYS.map(([key, label]) => ({
      id: `color.${key}`,
      type: 'color',
      skipTabReset: true, // the theme row's reset already restores every color
      label,
      desc: colorDesc(key),
      get: (s) => resolveColors(s.settings)[key],
      set: (s, v) => {
        s.settings.colors = { ...resolveColors(s.settings), [key]: v.toUpperCase() };
        s.settings.theme = 'custom';
      },
      isDefault: (s) => resolveColors(s.settings)[key] === resolveColors(DEFAULTS, systemDark())[key],
      reset: (s) => {
        s.settings.colors = { ...resolveColors(s.settings), [key]: resolveColors(DEFAULTS)[key] };
        s.settings.theme = 'custom';
      },
    })),
    setting('radius', {
      id: 'radius', type: 'number', label: 'corner radius', desc: 'roundness of cards, buttons and menus',
      min: 0, max: 16, step: 1, format: (v) => `${v} px`,
    }),
    setting('shadows', {
      id: 'shadows', type: 'switch', label: 'shadows', desc: 'shadows under floating panels and glows on colored buttons',
    }),
    setting('fluid', {
      id: 'fluid', type: 'switch', label: 'day progress', desc: 'color behind the cards that rises as you finish meals, training and habits',
    }),
    setting('uiScale', {
      id: 'uiScale', type: 'number', label: 'ui scale', desc: 'size of all text and controls',
      min: 75, max: 200, step: 5, format: (v) => `${v} %`,
    }),
    setting('animations', {
      id: 'animations', type: 'choice', label: 'animations',
      desc: 'follow system turns them off when reduce motion is on',
      options: () => ['follow system', 'on', 'off'].map((v) => ({ value: v, label: v })),
    }),
    setting('animationSpeed', {
      id: 'animationSpeed', type: 'number', label: 'animation speed', desc: 'higher is faster',
      min: 0.5, max: 2, step: 0.1, format: (v) => `${v.toFixed(1)}×`,
      enabled: (s) => s.settings.animations !== 'off',
    }),
  ];

  const plan = [
    {
      id: 'startDate', type: 'date', label: 'start date', desc: 'plan weeks count from the monday of this date',
      get: (s) => s.plan.startDate,
      set: (s, v) => { s.plan.startDate = v; s.setup.startDate = true; },
    },
    {
      id: 'planWeek', type: 'text', label: 'plan week', desc: 'the week of the program you\u2019re on',
      value: (s) => `week ${currentWeek(s)}${s.plan.repeatNext ? ' · again next week' : ''}`,
    },
    {
      id: 'repeatWeek', type: 'action', label: 'repeat this week', desc: 'do the same plan week again next week',
      button: 'repeat', kind: 'standard',
      run: async () => {
        if (!(await confirm(CONFIRM.repeatWeek))) return;
        store.update((s) => { s.plan.repeatNext = true; });
        message(MSG.weekRepeated);
      },
    },
    {
      id: 'restartProgram', type: 'action', label: 'restart program', desc: 'start again from week 1 this monday',
      button: 'restart', kind: 'standard',
      run: async () => {
        if (!(await confirm(CONFIRM.restartProgram))) return;
        store.update((s) => { s.plan.startDate = weekKey(new Date()); s.plan.repeats = 0; s.plan.repeatNext = false; s.lastWeek = null; });
        message(MSG.programRestarted);
      },
    },
    setting('program', {
      id: 'program', type: 'choice', label: 'program', desc: 'your weekly lifting plan — loads and plan week are kept',
      options: (s) => [
        { value: 'core-ab', label: 'core a/b' },
        { value: 'kb3', label: 'kettlebell 3-day' },
        { value: 'short', label: 'short on time' },
        { value: 'phase2', label: 'phase 2 upper/lower', locked: !phase2Open(s) },
      ],
      onChanged: () => message(MSG.programChanged),
    }),
    setting('runPlan', {
      id: 'runPlan', type: 'choice', label: 'run plan', desc: 'your running progression',
      set: (s, v) => chooseRunPlan(s, v, currentWeek(s)),
      options: (s) => [
        { value: 'c25', label: 'couch to 25 min' },
        { value: 'base', label: 'base', locked: !phase2Open(s) },
        { value: '5k', label: '5k goal', locked: !phase2Open(s) },
      ],
    }),
    setting('prepPlan', {
      id: 'prepPlan', type: 'choice', label: 'prep plan', desc: 'rotate weekly goes a → b → c by plan week',
      options: () => [
        { value: 'rotate', label: 'rotate weekly' },
        { value: 'a', label: 'prep a' },
        { value: 'b', label: 'prep b' },
        { value: 'c', label: 'prep c' },
      ],
    }),
    setting('restTimer', {
      id: 'restTimer', type: 'number', label: 'rest timer', desc: 'rest between sets',
      min: 30, max: 300, step: 15, format: (v) => `${v} s`,
    }),
    { id: 'resetTimeline', type: 'action', label: 'reset timeline', desc: 'restore the suggested weekday and weekend times', button: 'reset', kind: 'standard',
      enabled: (s) => !!(s.timeline.weekday || s.timeline.weekend),
      run: async () => {
        if (!(await confirm(CONFIRM.resetTimeline))) return;
        store.update(resetTimeline);
        message(MSG.timelineReset);
      } },
    { id: 'resetMealPlan', type: 'action', label: 'reset meal plan', desc: 'undo every swap always for meals', button: 'reset', kind: 'standard',
      run: () => { ctx.store.update((s) => { s.mealPlan = { weekday: {}, weekend: {} }; }); ctx.message('meal plan reset'); } },
    { id: 'resetSwaps', type: 'action', label: 'reset exercise swaps', desc: 'undo every swap always for exercises', button: 'reset', kind: 'standard',
      run: () => { store.update((s) => { s.exerciseSwaps = {}; }); message(MSG.swapsReset); } },
  ];

  const sections = [
    groupSwitch('sections', 'today', 'show today', 'the home screen is always shown', { enabled: () => false, get: () => true }),
    groupSwitch('sections', 'food', 'show food', 'meals, prep, groceries and shopping'),
    groupSwitch('sections', 'train', 'show train', 'workouts, program, exercises and equipment'),
    groupSwitch('sections', 'timeline', 'show timeline', 'the suggested schedule of the day'),
    groupSwitch('sections', 'health', 'show health', 'habits and the weekly weigh-in'),
    ...HABITS.map((key) => groupSwitch('habits', key, HABIT_LABELS[key][0], HABIT_LABELS[key][1])),
  ];

  const sound = [
    setting('voiceCues', { id: 'voiceCues', type: 'switch', label: 'voice cues', desc: 'spoken cues during runs' }),
    setting('beeps', { id: 'beeps', type: 'switch', label: 'beeps', desc: 'short tones before cues and at the end of timers' }),
    setting('overMusic', { id: 'overMusic', type: 'switch', label: 'play over music', desc: 'keeps your music playing — cues are then silent in silent mode' }),
    { id: 'soundTest', type: 'action', label: 'sound test', desc: 'plays a beep and says sound test', button: 'test', kind: 'standard',
      run: () => { unlock(); beep(); speak('sound test'); } },
  ];

  const data = [
    {
      id: 'copyBackup', type: 'action', label: 'copy backup', desc: 'copies all your data as text — keep it somewhere safe',
      button: 'copy', kind: 'standard', run: () => ctx.copyBackup(),
    },
    {
      id: 'importBackup', type: 'action', label: 'import backup', desc: 'replace everything with a copied backup',
      button: 'import', kind: 'standard', run: () => ctx.importBackup(),
    },
    {
      id: 'lastBackup', type: 'text', label: 'last backup', desc: 'your data only lives on this phone',
      value: (s) => s.lastBackup ?? 'never',
    },
    {
      id: 'resetAll', type: 'action', label: 'reset all data', desc: 'start over with an empty app',
      button: 'reset', kind: 'destructive', run: () => ctx.resetAll(),
    },
  ];

  return [
    { id: 'appearance', label: 'appearance', rows: appearance },
    { id: 'plan', label: 'plan', rows: plan },
    { id: 'sections', label: 'sections', rows: sections },
    { id: 'sound', label: 'sound', rows: sound },
    { id: 'data', label: 'data', rows: data },
  ];
}

function colorDesc(key) {
  return {
    bg: 'behind full-screen views',
    panel: 'cards, menus and panels',
    details: 'borders, highlights and selection',
    text: 'all normal text',
    disabled: 'secondary and disabled text',
    destructive: 'delete and reset buttons',
    primary: 'main buttons and switches',
    outside: 'the page behind the cards',
  }[key];
}
