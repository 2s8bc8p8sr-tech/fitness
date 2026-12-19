// Run plans (spec §13.1). Times are in minutes. Every run also gets a 5 min
// warm-up walk and a 5 min cool-down walk (added by js/core/runs.js).
//
// A run is { run, walk?, times? } (run/walk repeats, or one steady run) or
// { before, fast, easy, times } (an easy start, then faster intervals).
// stages follow the plan week. weeks count from the week the plan was chosen:
// each one has a run per role (easy, quality, long); `after` follows the last.

export const runPlans = [
  {
    id: 'c25',
    name: 'couch to 25 min',
    stages: [
      { fromWeek: 1, run: 2, walk: 1, times: 6 },
      { fromWeek: 3, run: 3, walk: 1, times: 5 },
      { fromWeek: 5, run: 5, walk: 1, times: 4 },
      { fromWeek: 7, run: 8, walk: 1, times: 3 },
      { fromWeek: 9, run: 12, walk: 1, times: 2 },
      { fromWeek: 11, run: 25 },
    ],
    // The last run of week 10.
    final: { week: 10, run: 25, note: 'nonstop — 20 min is enough if you need to stop' },
  },
  {
    id: 'base',
    name: 'base',
    unlockWeek: 11,
    weeks: [25, 30, 35, 40].map((long) => ({ easy: { run: 25 }, quality: { run: 25 }, long: { run: long } })),
    after: { easy: { run: 25 }, quality: { run: 25 }, long: { run: 45 } },
  },
  {
    id: '5k',
    name: '5k goal',
    unlockWeek: 11,
    weeks: [
      { easy: { run: 25 }, quality: { before: 5, fast: 1, easy: 2, times: 5 }, long: { run: 28 } },
      { easy: { run: 25 }, quality: { before: 5, fast: 1, easy: 2, times: 6 }, long: { run: 30 } },
      { easy: { run: 28 }, quality: { before: 5, fast: 2, easy: 2, times: 4 }, long: { run: 32 } },
      { easy: { run: 28 }, quality: { before: 5, fast: 2, easy: 2, times: 5 }, long: { run: 35 } },
      { easy: { run: 30 }, quality: { before: 5, fast: 3, easy: 2, times: 4 }, long: { run: 38 } },
      { easy: { run: 25 }, quality: { before: 5, fast: 1, easy: 2, times: 4 }, long: { name: '5 km run', run: 40, note: 'pick a 5 km route first, and tap end when you finish it' } },
    ],
    after: { easy: { run: 30 }, quality: { run: 30 }, long: { run: 35 } },
  },
];
