// Small DOM helpers.

/** h('button.btn.primary', { onclick }, 'start') → element */
export function h(spec, props = {}, ...children) {
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'style') Object.assign(el.style, value);
    else if (key in el && key !== 'list' && key !== 'type') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : String(child));
  }
  return el;
}

/** A card with a heading line and optional right-aligned buttons. */
export function card(heading, ...children) {
  const el = h('section.card');
  if (heading !== null && heading !== undefined) {
    el.append(h('div.card-head', {}, h('h2.heading', {}, heading)));
  }
  el.append(...children.flat().filter(Boolean));
  return el;
}
