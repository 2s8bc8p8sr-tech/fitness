// All durations and the easing live here (spec §5), mirrored into CSS
// variables so CSS transitions use the same values.

export const EASE = 'cubic-bezier(0.33, 1, 0.68, 1)';

/** Milliseconds at animation speed 1.0 (§5.2). */
export const DURATIONS = Object.freeze({
  pressIn: 60,
  pressOut: 60,
  glowIn: 150,
  glowOut: 150,
  popupOpen: 150,
  popupClose: 100,
  slide: 180,
  switch: 150,
  relayout: 180,
  appear: 150,
  disappear: 120,
  theme: 250,
  enable: 120,
  messageIn: 120,
  messageOut: 300,
  flash: 400,
  fluid: 900, // the day's level rising (not in §5.2)
  slosh: 2600,
});

let speed = 1;
let enabled = true;

const reduceQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

export function reduceMotion() {
  return reduceQuery?.matches ?? false;
}

export function onReduceMotionChange(fn) {
  reduceQuery?.addEventListener('change', fn);
}

/** Apply the animations and animation speed settings. */
export function configure(settings) {
  const mode = settings.animations;
  enabled = mode === 'on' || (mode === 'follow system' && !reduceMotion());
  speed = Math.min(2, Math.max(0.5, Number(settings.animationSpeed) || 1));
  const root = document.documentElement.style;
  for (const name of Object.keys(DURATIONS)) root.setProperty(`--d-${name}`, `${dur(name)}ms`);
}

/** A duration in ms after the speed setting; 0 when animations are off. */
export function dur(name) {
  return enabled ? Math.round(DURATIONS[name] / speed) : 0;
}

/**
 * Animate opacity / transform from wherever the element is right now to
 * `to`, so an animation interrupted halfway continues without a jump (§5.1).
 * The end values are written as inline style, so the result holds after the
 * animation is gone. Resolves when done (or immediately when animations are off).
 */
export function animateTo(el, to, name, easing = EASE) {
  const cs = getComputedStyle(el);
  const from = {};
  for (const key of Object.keys(to)) from[key] = cs[key];
  for (const a of el.getAnimations()) a.cancel();
  Object.assign(el.style, to);
  const ms = dur(name);
  if (ms === 0) return Promise.resolve();
  const anim = el.animate([from, to], { duration: ms, easing });
  return anim.finished.then(() => {}, () => {});
}

/** Popup / menu open: opacity 0 → 1, scale 0.95 → 1, growing from an origin. */
export function popIn(el, origin) {
  if (origin) el.style.transformOrigin = origin;
  el.style.opacity = '0';
  el.style.transform = 'scale(0.95)';
  return animateTo(el, { opacity: '1', transform: 'scale(1)' }, 'popupOpen');
}

/** Popup / menu close: opacity → 0, scale → 0.97 (faster than opening). */
export function popOut(el) {
  return animateTo(el, { opacity: '0', transform: 'scale(0.97)' }, 'popupClose');
}

export function fadeIn(el, name = 'appear') {
  el.style.opacity = '0';
  return animateTo(el, { opacity: '1' }, name);
}

export function fadeOut(el, name = 'disappear') {
  return animateTo(el, { opacity: '0' }, name);
}
