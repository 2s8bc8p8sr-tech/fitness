// Full-screen flash in the primary color (spec §13.5): opacity 0.6 → 0 over
// 400 ms. Used when a timer ends. It never takes taps.

import { h } from './dom.js';
import { dur } from './motion.js';

let el = null;

export function flash() {
  if (!el) {
    el = h('div.flash', { 'aria-hidden': 'true' });
    document.body.append(el);
  }
  el.getAnimations().forEach((a) => a.cancel());
  // Reduced motion still shows the flash briefly, since it carries meaning.
  const ms = Math.max(dur('flash'), 150);
  el.animate([{ opacity: 0.6 }, { opacity: 0 }], { duration: ms, easing: 'linear', fill: 'forwards' });
}
