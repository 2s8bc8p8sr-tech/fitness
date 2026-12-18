// Weekend prep plans (spec §9.4, §10.4). Each is an ordered list of prep
// recipes, in the order cook mode runs them: long passive things (rice,
// oven) start first, packing comes last. They rotate A → B → C by plan week.

export const prepPlans = [
  {
    id: 'a',
    name: 'prep a — beef',
    minutes: 90,
    recipes: [
      'prep-brown-rice',
      'prep-roasted-potatoes',
      'prep-browned-beef',
      'prep-pasta-sauce',
      'prep-egg-bake',
      'prep-pack-beef-bowls',
    ],
  },
  {
    id: 'b',
    name: 'prep b — chicken and beef',
    minutes: 90,
    recipes: [
      'prep-white-rice',
      'prep-oven-chicken',
      'prep-roasted-potatoes',
      'prep-pasta-sauce',
      'prep-pack-chicken-bowls',
    ],
  },
  {
    id: 'c',
    name: 'prep c — pork, eggs and beef',
    minutes: 90,
    recipes: [
      'prep-brown-rice',
      'prep-pork-roast',
      'prep-roasted-potatoes',
      'prep-egg-bake-veg',
      'prep-pasta-sauce',
      'prep-pack-pork-bowls',
    ],
  },
];
