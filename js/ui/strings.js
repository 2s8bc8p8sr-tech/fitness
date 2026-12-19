// User-facing texts shared across screens (spec §22). Lowercase, except
// confirmation questions and error popups, which are sentence case.

export const MSG = {
  bought: 'bought',
  addedToShopping: 'added to shopping list',
  enjoy: 'enjoy — 1 portion used',
  prepDone: (n) => `prep done — ${n} portions stored`,
  weekRepeated: 'week repeated',
  programChanged: 'program changed',
  programRestarted: 'program restarted',
  nextSet: 'next set',
  workoutDone: 'workout done',
  runDone: 'run done',
  firstPullUp: 'first pull-up — nice',
  nextTime: (kg) => `next time — ${kg} kg`,
  timeSet: (hhmm) => `time set to ${hhmm}`,
  backupCopied: 'backup copied',
  backupImported: 'backup imported',
  copied: 'copied',
  firstWeighIn: 'first weigh-in saved',
  weighedIn: 'weigh-in saved',
  timelineReset: 'timeline reset',
  thrownOut: 'thrown out',
  noSwaps: 'no swaps available',
  locked: 'locked — unlocks after week 10',
  needsHandles: 'needs dumbbell handles',
  swapsReset: 'exercise swaps reset',
  mobilityDone: 'mobility done',
  noDaysLeft: 'no other days left this week',
  moved: (day) => `moved to ${day}`,
  copyFailed: 'couldn\u2019t copy',
};

export const CONFIRM = {
  repeatWeek: { question: 'Repeat this week?', action: 'repeat', kind: 'primary' },
  restartProgram: { question: 'Restart the program from week 1?', action: 'restart', kind: 'destructive' },
  finishSetsLeft: { question: 'Finish with sets left?', action: 'finish', kind: 'primary' },
  hitTop: { question: 'hit the top of the range on every set?', action: 'yes', kind: 'primary', cancel: 'no' },
  endRun: { question: 'End this run?', action: 'end', kind: 'destructive' },
  throwOut: { question: 'Throw out this food?', action: 'throw out', kind: 'destructive' },
  deleteEntry: { question: 'Delete this entry?', action: 'delete', kind: 'destructive' },
  resetTimeline: { question: 'Reset the timeline to the suggested times?', action: 'reset', kind: 'destructive' },
  resetTab: { question: 'Reset this tab to its defaults?', action: 'reset', kind: 'destructive' },
  importBackup: { question: 'Import this backup? It replaces everything in the app.', action: 'import', kind: 'destructive' },
  resetAll: { question: 'Reset all data? This can\u2019t be undone.', action: 'reset', kind: 'destructive' },
};

export const NOTICE = {
  runIntro: 'Keep the app open during runs. iPhone pauses web apps when the screen locks, so the app keeps the screen on and uses pocket mode instead.',
  wakeLock: 'screen may turn off — set auto-lock to never during runs',
  pace: 'easy — you could talk in full sentences',
  reflective: 'wear something reflective or a light',
};

/** Habit → [label, description]. */
export const HABIT_LABELS = {
  sleep: ['sleep 8+ h', 'tap in the morning to mark last night'],
  water: ['water', 'eight glasses a day'],
  creatine: ['creatine 3–5 g', 'with the smoothie'],
  steps: ['8,000 steps', 'a check only — the app doesn\u2019t count steps'],
  screens: ['screens off 30 min before bed', 'a calmer evening and better sleep'],
};

export const ERROR = {
  invalidBackup: 'This isn\u2019t a valid backup.',
  unreadable: 'Saved data couldn\u2019t be read. Copy it before doing anything else.',
};
