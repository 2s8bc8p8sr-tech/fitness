// Messages / toasts (spec §6.8): a floating card 16 px above the last touch
// point, clamped 12 px inside the screen; otherwise bottom center above the
// toolbar. Fades in only when none is showing; a new one replaces the text in
// place. Stays 2 s, then fades out over 300 ms, linear.

import { h } from '../dom.js';
import { animateTo, dur } from '../motion.js';
import { lastPointer } from './press.js';

const STAY_MS = 2000;
const ACTION_STAY_MS = 4000; // a message with a button (undo) stays longer
const RECENT_TOUCH_MS = 3000;

let el = null;
let hideTimer = null;
let showing = false;

/** action: optional { label, onClick } shown as a small button (e.g. undo). */
export function showMessage(text, action) {
  if (!el) {
    el = h('div.message.panel', { role: 'status', 'aria-live': 'polite' });
    el.style.opacity = '0';
    document.getElementById('layer').append(el);
  }
  el.textContent = text;
  el.classList.toggle('has-action', !!action);
  if (action) {
    const btn = h('button.btn.small', { type: 'button' }, action.label);
    btn.addEventListener('click', () => { clearTimeout(hideTimer); hide(); action.onClick(); });
    el.append(' ', btn);
  }
  place();
  if (!showing) {
    showing = true;
    animateTo(el, { opacity: '1' }, 'messageIn');
  } else {
    // Interrupt a running fade-out: back to fully visible from where it is.
    animateTo(el, { opacity: '1' }, 'messageIn');
  }
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hide, action ? ACTION_STAY_MS : STAY_MS);
}

function hide() {
  el.classList.remove('has-action'); // stop catching taps while it fades
  animateTo(el, { opacity: '0' }, 'messageOut', 'linear').then(() => {
    if (el.style.opacity === '0') showing = false;
  });
  if (dur('messageOut') === 0) showing = false;
}

function place() {
  const unit = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1;
  const margin = 12 * unit;
  const w = el.offsetWidth;
  const hgt = el.offsetHeight;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let x;
  let y;
  if (performance.now() - lastPointer.time < RECENT_TOUCH_MS && lastPointer.time > 0) {
    x = lastPointer.x - w / 2;
    y = lastPointer.y - 16 * unit - hgt;
  } else {
    const bar = document.getElementById('toolbar').getBoundingClientRect();
    x = (vw - w) / 2;
    y = bar.top - margin - hgt;
  }
  x = Math.min(Math.max(x, margin), vw - margin - w);
  y = Math.min(Math.max(y, margin), vh - margin - hgt);
  el.style.left = `${Math.round(x)}px`;
  el.style.top = `${Math.round(y)}px`;
}
