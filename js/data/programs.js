// Lifting programs (spec §11, §12.1) and the training extras.
//
// Days: 0 = monday … 6 = sunday.
// lifts.alternate: two sessions that take turns on lifts.days, a/b/a in odd plan
//   weeks and b/a/b in even ones. lifts.fixed: { day: sessionId }.
// runs: [{ day, role, fromWeek?, name?, minutes?, optional? }]. role picks the
//   run from the run plan (easy, quality, long); minutes sets an easy run.
//
// An entry is one exercise slot of a session:
//   { id, exercise, reps: [low, high] | 'max', sets? } or
//   { id, pullUps: true } — the exercise comes from pullUpStages by plan week.
// sets: only where a program sets its own number (otherwise 2 sets in weeks
//   1–2 and 3 from week 3). A circuit does one set of everything per round.
// short: the 20-minute session that replaces this one for a day.

const CORE_RUNS = [{ day: 1, role: 'easy' }, { day: 3, role: 'quality', fromWeek: 5 }, { day: 5, role: 'long' }];

export const programs = [
  {
    id: 'core-ab',
    name: 'core a/b',
    desc: 'three full-body sessions a week that take turns',
    lifts: { days: [0, 2, 4], alternate: ['strength-a', 'strength-b'] },
    runs: CORE_RUNS,
    sessions: [
      {
        id: 'strength-a', name: 'strength a', minutes: 50, short: 'short-a', pullUpTest: true,
        entries: [
          { id: 'squat', exercise: 'bulgarian-split-squat', reps: [8, 12] },
          { id: 'press', exercise: 'barbell-overhead-press', reps: [6, 10] },
          { id: 'pull', pullUps: true },
          { id: 'row', exercise: 'barbell-row', reps: [8, 12] },
          { id: 'core', exercise: 'plank', reps: [30, 45] },
        ],
      },
      {
        id: 'strength-b', name: 'strength b', minutes: 50, short: 'short-b',
        entries: [
          { id: 'hinge', exercise: 'barbell-rdl', reps: [8, 12] },
          { id: 'push', exercise: 'push-up', reps: 'max' },
          { id: 'press', exercise: 'barbell-floor-press', reps: [8, 12] },
          { id: 'hang', exercise: 'hang-scapular-pulls', reps: [20, 40] },
          { id: 'calves', exercise: 'single-leg-calf-raise', reps: [12, 15] },
          { id: 'core', exercise: 'hanging-knee-raise', reps: [8, 12] },
          { id: 'swing', exercise: 'kettlebell-swing', reps: [15, 15] },
        ],
      },
    ],
  },
  {
    id: 'kb3',
    name: 'kettlebell 3-day',
    desc: 'squat, hinge, push, pull and core every session, around the kettlebell',
    lifts: { fixed: { 0: 'kettlebell-a', 2: 'kettlebell-b', 4: 'kettlebell-c' } },
    runs: CORE_RUNS,
    sessions: [
      {
        id: 'kettlebell-a', name: 'kettlebell a', minutes: 50, short: 'short-a', pullUpTest: true,
        entries: [
          { id: 'squat', exercise: 'goblet-squat', reps: [8, 12] },
          { id: 'hinge', exercise: 'kettlebell-swing', reps: [15, 15] },
          { id: 'push', exercise: 'barbell-overhead-press', reps: [6, 10] },
          { id: 'pull', pullUps: true },
          { id: 'core', exercise: 'suitcase-carry', reps: [30, 45] },
        ],
      },
      {
        id: 'kettlebell-b', name: 'kettlebell b', minutes: 50, short: 'short-b',
        entries: [
          { id: 'squat', exercise: 'bulgarian-split-squat', reps: [8, 12] },
          { id: 'hinge', exercise: 'barbell-rdl', reps: [8, 12] },
          { id: 'push', exercise: 'push-up', reps: 'max' },
          { id: 'pull', exercise: 'kettlebell-row', reps: [8, 12] },
          { id: 'core', exercise: 'plank', reps: [30, 45] },
        ],
      },
      {
        id: 'kettlebell-c', name: 'kettlebell c', minutes: 50, short: 'short-a',
        entries: [
          { id: 'squat', exercise: 'goblet-squat', reps: [8, 12] },
          { id: 'hinge', exercise: 'kettlebell-rdl', reps: [10, 15] },
          { id: 'push', exercise: 'barbell-floor-press', reps: [8, 12] },
          { id: 'pull', pullUps: true },
          { id: 'core', exercise: 'hanging-knee-raise', reps: [8, 12] },
        ],
      },
    ],
  },
  {
    id: 'short',
    name: 'short on time',
    desc: '20-minute circuits — 3 exercises, 3 rounds, 60 s rest between rounds',
    lifts: { days: [0, 2, 4], alternate: ['short-a', 'short-b'] },
    runs: CORE_RUNS,
    sessions: [
      {
        id: 'short-a', name: 'short a', minutes: 20, circuit: true, rest: 60,
        entries: [
          { id: 'squat', exercise: 'bulgarian-split-squat', reps: [8, 12], sets: 3 },
          { id: 'press', exercise: 'barbell-overhead-press', reps: [6, 10], sets: 3 },
          { id: 'pull', pullUps: true },
        ],
      },
      {
        id: 'short-b', name: 'short b', minutes: 20, circuit: true, rest: 60,
        entries: [
          { id: 'swing', exercise: 'kettlebell-swing', reps: [15, 15], sets: 3 },
          { id: 'push', exercise: 'push-up', reps: 'max', sets: 3 },
          { id: 'hinge', exercise: 'barbell-rdl', reps: [8, 12], sets: 3 },
        ],
      },
    ],
  },
  {
    id: 'phase2',
    name: 'phase 2 upper/lower',
    desc: 'four days with more sets — unlocks after week 10',
    unlockWeek: 11,
    lifts: { fixed: { 0: 'upper-a', 1: 'lower-a', 3: 'upper-b', 4: 'lower-b' } },
    runs: [
      { day: 2, role: 'quality', name: 'easy run' },
      { day: 5, role: 'long', name: 'long run' },
      { day: 6, role: 'easy', name: 'easy run', minutes: 20, optional: true },
    ],
    sessions: [
      {
        id: 'upper-a', name: 'upper a', minutes: 55, short: 'short-a', pullUpTest: true,
        entries: [
          { id: 'press', exercise: 'barbell-overhead-press', reps: [6, 10], sets: 4 },
          { id: 'pull', pullUps: true },
          { id: 'row', exercise: 'barbell-row', reps: [8, 12], sets: 4 },
          { id: 'push', exercise: 'push-up', reps: 'max', sets: 3 },
          { id: 'core', exercise: 'hanging-knee-raise', reps: [8, 12], sets: 3 },
        ],
      },
      {
        id: 'lower-a', name: 'lower a', minutes: 55, short: 'short-b',
        entries: [
          { id: 'squat', exercise: 'bulgarian-split-squat', reps: [8, 12], sets: 4 },
          { id: 'hinge', exercise: 'barbell-rdl', reps: [8, 12], sets: 4 },
          { id: 'swing', exercise: 'kettlebell-swing', reps: [15, 15], sets: 3 },
          { id: 'calves', exercise: 'single-leg-calf-raise', reps: [12, 15], sets: 3 },
          { id: 'core', exercise: 'plank', reps: [30, 45], sets: 3 },
        ],
      },
      {
        id: 'upper-b', name: 'upper b', minutes: 55, short: 'short-a',
        entries: [
          { id: 'press', exercise: 'barbell-floor-press', reps: [8, 12], sets: 4 },
          { id: 'row', exercise: 'kettlebell-row', reps: [8, 12], sets: 4 },
          { id: 'overhead', exercise: 'kettlebell-press', reps: [4, 8], sets: 3 },
          { id: 'pull', pullUps: true },
          { id: 'core', exercise: 'suitcase-carry', reps: [30, 45], sets: 3 },
        ],
      },
      {
        id: 'lower-b', name: 'lower b', minutes: 55, short: 'short-b',
        entries: [
          { id: 'squat', exercise: 'goblet-squat', reps: [8, 12], sets: 4 },
          { id: 'hinge', exercise: 'single-leg-rdl', reps: [6, 10], sets: 4 },
          { id: 'lunge', exercise: 'reverse-lunge', reps: [8, 12], sets: 3 },
          { id: 'calves', exercise: 'weighted-calf-raise', reps: [10, 15], sets: 3 },
          { id: 'core', exercise: 'hanging-knee-raise', reps: [8, 12], sets: 3 },
        ],
      },
    ],
  },
];

export const trainingExtras = {
  /** Pull-up progression by plan week (§11.5). Always 3 sets. */
  pullUpStages: [
    { fromWeek: 1, exercise: 'flexed-arm-hang', reps: [5, 10], sets: 3 },
    { fromWeek: 3, exercise: 'negative-pull-up', reps: [3, 5], sets: 3, note: '3–5 s each' },
    { fromWeek: 6, exercise: 'chair-pull-up', reps: [5, 8], sets: 3 },
  ],
  /** From this week, sessions with pullUpTest start with a try at a full pull-up. */
  pullUpTest: { fromWeek: 6, exercise: 'pull-up', sets: 2 },

  /** Start of every lifting session (§11.2). A light set of the first exercise is added. */
  warmUp: [
    { id: 'jacks', text: 'jumping jacks — 1 min' },
    { id: 'legs', text: 'leg swings — 10 each side' },
    { id: 'arms', text: 'arm circles — 10 each way' },
  ],

  /** Mobility, about 10 min (§12.4). perSide moves run once per side. */
  mobility: [
    { exercise: 'cat-cow', seconds: 60 },
    { exercise: 'worlds-greatest-stretch', seconds: 30, perSide: true },
    { exercise: 'hip-flexor-stretch', seconds: 45, perSide: true },
    { exercise: 'hamstring-stretch', seconds: 45, perSide: true },
    { exercise: 'calf-stretch', seconds: 30, perSide: true },
    { exercise: 'thoracic-rotation', seconds: 40, perSide: true, note: '10 rotations' },
    { exercise: 'dead-hang', seconds: 20 },
    { exercise: 'childs-pose', seconds: 60 },
  ],

  /** Rest-day pull-up practice (§11.5), by the same stages. */
  practice: [
    { fromWeek: 1, text: 'a few easy sets of hangs spread across the day — stop well before failure' },
    { fromWeek: 3, text: '2–3 slow negatives spread across the day — stop well before failure' },
  ],

  /** Equipment tab (§11.8). fixed items can't be switched off. */
  equipment: [
    { id: 'barbell', name: 'barbell', detail: '8 kg bar with plates 2 × 2, 2 × 5 and 2 × 10 kg', owned: true },
    { id: 'dumbbell', name: 'dumbbell', detail: '6 kg', owned: true },
    { id: 'kettlebell', name: 'kettlebell', detail: '16 kg', owned: true },
    { id: 'pull-up-bar', name: 'pull-up bar', owned: true },
    { id: 'bed', name: 'bed', owned: true, fixed: true },
    { id: 'chair', name: 'chair', owned: true, fixed: true },
    { id: 'floor', name: 'floor', owned: true, fixed: true },
    { id: 'dumbbell-handles', name: 'dumbbell handles', detail: 'a pair of 1-inch spinlock handles — unlocks heavier dumbbell exercises', owned: false },
    { id: 'running-shoes', name: 'running shoes', detail: 'a reminder — doesn\u2019t unlock anything', owned: false },
  ],
};
