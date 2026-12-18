// Long press (spec §6.9): 450 ms opens a context menu at the finger. The press
// is canceled if the finger moves more than 10 px or the page scrolls. The
// click that ends a long press is swallowed, so the item's tap doesn't fire too.

import { cancelPress } from './press.js';

const DELAY = 450;
const TOLERANCE = 10;

/** handler({ x, y, target }) runs after the hold. Returns a detach function. */
export function onLongPress(el, handler) {
  let timer = null;
  let start = null;
  let fired = false;

  const cancel = () => { clearTimeout(timer); timer = null; };

  const down = (e) => {
    if (e.button > 0) return;
    fired = false;
    start = { x: e.clientX, y: e.clientY };
    cancel();
    timer = setTimeout(() => {
      timer = null;
      fired = true;
      cancelPress();
      handler({ x: start.x, y: start.y, target: e.target });
    }, DELAY);
  };
  const move = (e) => {
    if (timer && Math.hypot(e.clientX - start.x, e.clientY - start.y) > TOLERANCE) cancel();
  };
  // Registered in the capture phase so it runs before the item's own click.
  const click = (e) => {
    if (!fired) return;
    fired = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const menu = (e) => e.preventDefault();

  el.classList.add('lp');
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('click', click, true);
  el.addEventListener('contextmenu', menu);
  window.addEventListener('scroll', cancel, { passive: true, capture: true });

  return () => {
    cancel();
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', cancel);
    el.removeEventListener('pointercancel', cancel);
    el.removeEventListener('click', click, true);
    el.removeEventListener('contextmenu', menu);
    window.removeEventListener('scroll', cancel, { capture: true });
  };
}
