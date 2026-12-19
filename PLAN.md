# Plan

Maps every milestone in the spec (§24) to files and modules. Layout follows §20.1.
Each milestone ends with: no console errors, `node --test` green, `node tools/validate-data.js` green,
a summary plus manual test checklist, a `milestone N: <name>` commit, and a stop for confirmation.

## Milestone 1: Foundation and publishing

| Piece | Files |
|---|---|
| Repo setup | `.gitignore`, `README.md`, `PLAN.md`, `DECISIONS.md` |
| Shell | `index.html` (viewport-fit=cover, robots noindex, apple meta tags, theme-color, loads `js/main.js`) |
| Install / offline | `manifest.webmanifest`, `sw.js` (CACHE_VERSION, cache-first, old caches deleted on activate, update-ready signal) |
| Icons | `tools/make-icons.js` (zlib + raw PNG) → `icons/apple-touch-icon.png`, `icons/icon-192.png`, `icons/icon-512.png` |
| Tokens and theme | `css/styles.css` (CSS variables for colors, radius, shadows, spacing, type, motion), `js/ui/theme.js` (4 presets, follow system, custom colors, derived colors, theme-color + color-scheme, crossfade) |
| Motion | `js/ui/motion.js` (all §5.2 durations, easing, speed, animations on/off/follow system, mirrored to CSS variables) |
| Store | `js/core/state.js` (defaults, schemaVersion 1, migrations, import validation), `js/ui/storage.js` (localStorage adapter, 300 ms debounce, flush on hidden, `storage.persist()`), `js/ui/store.js` (the one mutable store, subscribe/update) |
| Dates | `js/core/dates.js` (app day at 04:00, week at Mon 04:00, plan week with repeats, reset detection), needed by state keys from the start |
| Navigation | `js/ui/router.js` (last section, per-section scroll and sub-tab), `js/ui/components/toolbar.js` (equal-width cells, sliding highlight, hidden sections) |
| Screens | `js/ui/screens/{today,food,train,timeline,health}.js` as empty card scrolls |
| Settings shell | `js/ui/components/settings.js` (modal, title strip, search, wrapping tab row, rows with bold-when-changed, footer), `js/ui/settings-schema.js` (rows per tab, defaults); appearance tab fully working (theme, colors, radius, shadows, ui scale, animations, speed) |
| Tooling | `tools/serve.js` (Node http, port 8080), `tools/validate-data.js` (runs on whatever data exists; grows in M3/M4) |
| Tests | `tests/dates.test.js`, `tests/state.test.js`, `tests/validate-data.test.js` |
| Publishing | §21.2 walkthrough with the owner, first push, Pages, install on iPhone |

## Milestone 2: Components

| Piece | Files |
|---|---|
| Buttons, cards, segmented rows, switches, done states, counters, title strips | `js/ui/components/{button,card,segmented,switch,done,counter,titlestrip}.js`, styles in `css/styles.css` |
| Number fields with hold-repeat | `js/ui/components/numberfield.js` |
| Messages at the touch point | `js/ui/components/message.js` (tracks last pointer position) |
| Long-press context menus | `js/ui/components/longpress.js` (450 ms, 10 px / scroll cancel), `js/ui/components/menu.js` |
| Confirmations and error popups | `js/ui/components/popup.js`, texts in `js/ui/strings.js` |
| Backup copy / import | settings → data tab; validation in `js/core/state.js` |
| First-run setup card | `js/ui/screens/today.js` |
| Tests | `tests/state.test.js` (backup round trip, invalid import) |

## Milestone 3: Food

| Piece | Files |
|---|---|
| Content | `js/data/ingredients.js`, `js/data/recipes.js` (10 breakfasts, 10 lunches, 15 dinners, 10 snacks/smoothies, 1 sauce, prep recipes), `js/data/prepplans.js` (A, B, C) |
| Engine | `js/core/food.js` (availability, prep-first hints, made it, components, ages, eat soon, suggester, meal plan defaults, swaps), `js/core/shopping.js` |
| Screens | `js/ui/screens/food.js` (meals, prep, groceries, shopping sub-tabs), recipe card, `js/ui/screens/cook.js` (cook mode, multiple wall-clock timers), meals today + eat soon on `today.js` |
| Validator | food rules in `tools/validate-data.js` |
| Tests | `tests/food.test.js`, `tests/shopping.test.js` |

## Milestone 4: Training

| Piece | Files |
|---|---|
| Content | `js/data/exercises.js` (≈ 50), `js/data/programs.js` (core a/b, kettlebell 3-day, short on time, phase 2) |
| Engine | `js/core/training.js` (schedule by week, A/B alternation, sets, pull-up stage, swaps, unlocks, moves), `js/core/progression.js` (load step, plate calculator, warm-up sets, hints) |
| Screens | `js/ui/screens/train.js` (today, program, library, equipment), `js/ui/screens/workout.js` (warm-up, cards, set cells, auto rest timer), mobility timed list, training card on today |
| Tests | `tests/training.test.js`, `tests/progression.test.js` |

## Milestone 5: Running

| Piece | Files |
|---|---|
| Content | `js/data/runplans.js` (couch to 25 min, base, 5k goal) |
| Engine | `js/core/runs.js` (interval lists, position from timestamps with pauses) |
| Screens | `js/ui/screens/run.js` (run screen, pocket mode, hold to unlock, first-run notice, dark-evening note) |
| Device | `js/ui/audio.js` (Web Audio beeps, speechSynthesis, audioSession, sound test), `js/ui/wakelock.js`, flash overlay |
| Tests | `tests/runs.test.js` |

## Milestone 6: Timeline, today and health

| Piece | Files |
|---|---|
| Content | `js/data/timelines.js` (weekday and weekend templates) |
| Engine | `js/core/timeline.js` (day filtering, reorder → time, current entry, next up), `js/core/health.js` (weigh-in guidance) |
| Screens | `js/ui/screens/timeline.js` (current-time line, links, edit mode: drag, edit, add, delete), `js/ui/screens/health.js`, today: next up, habits, backup reminder, update-ready card |
| Tests | `tests/timeline.test.js`, `tests/health.test.js` |

## Milestone 7: Finish

Every setting wired; motion pass over §5; accessibility (labels, contrast check per preset); performance pass; README; full manual test checklist (`TESTING.md`); final publish.
