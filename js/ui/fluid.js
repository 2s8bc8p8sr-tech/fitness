// The color that rises as the day gets done: a solid fill in the primary color
// behind the cards, and a very faint copy in front of them, so the wavy surface
// shows across the whole screen. It sloshes when the level changes
// and once when the app opens; otherwise nothing runs (§20.5). Only transforms
// animate, so it stays off the main thread. Flat and still without animations.

import { h } from './dom.js';
import { dur, EASE } from './motion.js';
import { dayProgress } from '../core/progress.js';
import { TRAINING } from './content.js';

const SVG = 'http://www.w3.org/2000/svg';

/** Two identical waves side by side, so sliding by half its width loops. */
function createWave() {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 1200 40');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'fluid-wave');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', 'M0 20 Q150 0 300 20 T600 20 T900 20 T1200 20 V40 H0 Z');
  svg.append(path);
  return svg;
}

export function createFluid(hosts) {
  const waves = hosts.map((host) => {
    const wave = createWave();
    host.append(h('div.fluid-fill', {}, wave));
    return wave;
  });
  let hidden = true;
  let shown = null;

  function slosh() {
    const ms = dur('slosh');
    for (const wave of waves) {
      for (const a of wave.getAnimations()) a.cancel();
      if (!ms) continue;
      wave.animate([
        { transform: 'translateX(0) scaleY(1.6)' },
        { transform: 'translateX(-50%) scaleY(0.5)' },
      ], { duration: ms, easing: EASE });
    }
  }

  function update(state) {
    hidden = state.settings.fluid === false;
    for (const host of hosts) host.hidden = hidden;
    if (hidden) { shown = null; return; }
    const level = dayProgress(state, TRAINING, new Date());
    if (level === shown) return;
    shown = level;
    for (const host of hosts) host.style.setProperty('--level', level.toFixed(3));
    slosh();
  }

  return { update, slosh: () => { if (!hidden) slosh(); } };
}
