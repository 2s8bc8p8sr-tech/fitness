# road to fitness

A personal mobile web app (installable on an iPhone home screen) for food, training, running, a daily timeline and health habits. Plain HTML, CSS and ES modules: no framework, no build step, no dependencies.

## Requirements

- Node.js (current LTS), only for the local server, tests and tools.
- Git.

## Run locally

```powershell
node tools/serve.js
```

Then open http://localhost:8080 in Chrome, DevTools device mode, 420 × 912 with touch emulation.

Every component on one page, for quick checks: http://localhost:8080/tools/components.html

The service worker is off on localhost so edits show on a normal reload. To test offline and updates, open http://localhost:8080/?sw instead.

## Content

Recipes, ingredients, prepped components and prep plans live in `js/data/`. There is no in-app editor (by design): to add a recipe, add it to `js/data/recipes.js` and run the validator, which enforces the food rules (allowed carbs, forbidden words, one homemade sauce, dinner times, library counts). New files under `js/` must also be listed in `ASSETS` in `sw.js`; a test checks this.

Exercises live in `js/data/exercises.js`; programs, pull-up stages, warm-up, mobility and equipment in `js/data/programs.js`. Run plans live in `js/data/runplans.js` and the suggested day in `js/data/timelines.js`. The validator checks the variations (same pattern), the cues and every reference.

## Icons

The home-screen icons in `icons/` are generated, with no dependencies:

```powershell
node tools/make-icons.js
```

## Test

```powershell
node --test
```

```powershell
node tools/validate-data.js
```

The full manual checklist for the iPhone is in [TESTING.md](TESTING.md).

## How it's built

- `js/core/`: all logic as pure functions, covered by the tests in `tests/`.
- `js/data/`: content only.
- `js/ui/`: rendering and events. `store.js` holds the one state document, `motion.js` every duration, `theme.js` the colors.
- Your data is one JSON document in the phone's local storage. It never leaves the phone, except as a backup you copy yourself.
- `DECISIONS.md` lists every choice the spec left open, `PLAN.md` maps the milestones to files.

## Publish

Bump `CACHE_VERSION` in `sw.js`, run the tests and validator, commit, `git push`. GitHub Pages serves the `main` branch root. On the iPhone, open the app about two minutes later and tap `reload` on the `update ready` card.

## Install on iPhone

Open the GitHub Pages address in Safari, tap Share, then Add to Home Screen, and open the app from the icon from then on.
