// Service worker (spec §21.4): cache-first for every app file below.
// Bump CACHE_VERSION on every publish. Old caches are deleted on activate.
// A new version waits until the app's `reload` button sends "skipWaiting".

const CACHE_VERSION = 'v13';
const CACHE = `rtf-${CACHE_VERSION}`;

const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'js/main.js',
  'js/core/cells.js',
  'js/core/color.js',
  'js/core/dates.js',
  'js/core/food.js',
  'js/core/health.js',
  'js/core/intervals.js',
  'js/core/progress.js',
  'js/core/progression.js',
  'js/core/reps.js',
  'js/core/runs.js',
  'js/core/shopping.js',
  'js/core/state.js',
  'js/core/timers.js',
  'js/core/timeline.js',
  'js/core/training.js',
  'js/data/components.js',
  'js/data/exercises.js',
  'js/data/ingredients.js',
  'js/data/prepplans.js',
  'js/data/programs.js',
  'js/data/recipes.js',
  'js/data/runplans.js',
  'js/data/timelines.js',
  'js/ui/audio.js',
  'js/ui/clock.js',
  'js/ui/content.js',
  'js/ui/dom.js',
  'js/ui/flash.js',
  'js/ui/fluid.js',
  'js/ui/food-ui.js',
  'js/ui/health-ui.js',
  'js/ui/motion.js',
  'js/ui/router.js',
  'js/ui/settings-schema.js',
  'js/ui/storage.js',
  'js/ui/store.js',
  'js/ui/strings.js',
  'js/ui/theme.js',
  'js/ui/timers.js',
  'js/ui/timeline-ui.js',
  'js/ui/training-ui.js',
  'js/ui/wakelock.js',
  'js/ui/components/cells.js',
  'js/ui/components/longpress.js',
  'js/ui/components/menu.js',
  'js/ui/components/message.js',
  'js/ui/components/numberfield.js',
  'js/ui/components/popup.js',
  'js/ui/components/press.js',
  'js/ui/components/segmented.js',
  'js/ui/components/settings.js',
  'js/ui/components/sheet.js',
  'js/ui/components/toolbar.js',
  'js/ui/screens/cook.js',
  'js/ui/screens/food.js',
  'js/ui/screens/exercise.js',
  'js/ui/screens/health.js',
  'js/ui/screens/mobility.js',
  'js/ui/screens/recipe.js',
  'js/ui/screens/run.js',
  'js/ui/screens/tabbed.js',
  'js/ui/screens/timeline.js',
  'js/ui/screens/today.js',
  'js/ui/screens/train.js',
  'js/ui/screens/uses.js',
  'js/ui/screens/workout.js',
];

self.addEventListener('install', (event) => {
  // cache: 'reload' skips the browser's HTTP cache. GitHub Pages lets browsers
  // keep files for 10 minutes, so without it a fresh publish could be cached
  // with the previous version's files.
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('rtf-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const shell = await caches.match('index.html');
      if (shell) return shell;
    }
    return fetch(request);
  })());
});
