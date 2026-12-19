// Large panels (spec §6.12): recipe cards and cook mode. Same frame as
// settings: a title strip with `×`, a scrolling body and an optional footer,
// over the 0.10 backdrop, opening with the popup motion.

import { h } from '../dom.js';
import { popIn, popOut, fadeIn, fadeOut } from '../motion.js';
import { lastPointer } from './press.js';

/**
 * openSheet({ title, label, body: Node[], foot?: Node[], onClose, dismissable })
 * Returns { panel, body, setTitle, close }.
 */
export function openSheet({ title, body = [], foot = [], onClose, dismissable = true, className = '' }) {
  const titleEl = h('span', {}, title);
  const closeBtn = h('button.btn', { type: 'button', 'aria-label': `close ${title}` }, '×');
  const scroll = h('div.settings-scroll', {}, ...body);
  const footEl = foot.length ? h('div.settings-foot', {}, ...foot) : null;
  const panel = h(`div.panel.settings.sheet${className ? `.${className}` : ''}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div.strip', {}, titleEl, closeBtn), scroll, footEl);
  const backdrop = h('div.backdrop', {}, panel);
  document.getElementById('layer').append(backdrop);

  let closed = false;
  async function close() {
    if (closed) return;
    closed = true;
    backdrop.style.pointerEvents = 'none';
    onClose?.();
    await Promise.all([popOut(panel), fadeOut(backdrop, 'popupClose')]);
    backdrop.remove();
  }

  closeBtn.addEventListener('click', close);
  if (dismissable) backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });

  fadeIn(backdrop, 'popupOpen');
  const recent = performance.now() - lastPointer.time < 1000 && lastPointer.time > 0;
  popIn(panel, recent ? `${lastPointer.x}px ${lastPointer.y}px` : 'center');

  return {
    panel,
    body: scroll,
    foot: footEl,
    setTitle(text) { titleEl.textContent = text; panel.setAttribute('aria-label', text); },
    close,
    get closed() { return closed; },
  };
}
