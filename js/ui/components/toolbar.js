// Navigation toolbar (spec §6.2): a floating pill fixed at the bottom with
// equal-width cells and a sliding highlight. Hidden sections are removed.
// Tapping the current section again scrolls it to the top (iPhone convention).

import { createSegmented } from './segmented.js';

export function createToolbar(host, onSelect, onReselect) {
  let seg = null;
  let key = '';

  function update(visible, current) {
    const nextKey = visible.join('|');
    if (nextKey !== key) {
      key = nextKey;
      const options = visible.map((name) => ({ value: name, label: name }));
      if (!seg) {
        seg = createSegmented({ options, value: current, equal: true, label: 'sections', onChange: onSelect, onReselect });
        host.append(seg.el);
      } else {
        seg.setOptions(options);
      }
    }
    seg.setValue(current);
  }

  return { update };
}
