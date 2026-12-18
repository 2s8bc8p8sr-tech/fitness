// Components (spec §2, §9.4): prepped food stored in the fridge with
// portions left and a prep date. Only the pasta sauce may be tagged `sauce`.

export const STORAGE_NOTE = 'cool quickly, refrigerate within an hour, eat within 3–4 days, freeze the rest, reheat until steaming hot';

export const components = [
  { id: 'cooked-rice', name: 'cooked rice' },
  { id: 'roasted-potatoes', name: 'roasted potatoes' },
  { id: 'pasta-sauce', name: 'pasta sauce', tag: 'sauce' },
  { id: 'egg-bake', name: 'egg bake' },
  { id: 'beef-rice-bowl', name: 'beef rice bowl' },
  { id: 'cooked-chicken', name: 'cooked chicken' },
  { id: 'chicken-rice-bowl', name: 'chicken rice bowl' },
  { id: 'cooked-pork', name: 'cooked pork' },
  { id: 'pork-potato-bowl', name: 'pork and potato bowl' },
];
