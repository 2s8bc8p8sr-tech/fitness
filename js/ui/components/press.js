// Press feedback for every button (spec §6.1): there is no hover, the press
// effect starts on pointerdown and ends on pointerup / pointercancel. Also
// remembers the last touch point, where messages appear (§6.8).

const PRESSABLE = '.btn, .seg-btn, .row-tap, .menu-row';

export const lastPointer = { x: 0, y: 0, time: 0 };

let active = null;

function release() {
  active?.classList.remove('is-pressed');
  active = null;
}

/** End the press look early (a long press turned into a menu). */
export function cancelPress() {
  release();
}

export function installPress() {
  document.addEventListener('pointerdown', (e) => {
    lastPointer.x = e.clientX;
    lastPointer.y = e.clientY;
    lastPointer.time = performance.now();
    const el = e.target.closest?.(PRESSABLE);
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true' || el.classList.contains('disabled')) return;
    release();
    active = el;
    el.classList.add('is-pressed');
  }, { passive: true, capture: true });
  document.addEventListener('pointerup', release, { passive: true, capture: true });
  document.addEventListener('pointercancel', release, { passive: true, capture: true });
  // A scroll that starts during a press cancels the press look.
  document.addEventListener('scroll', release, { passive: true, capture: true });
}
