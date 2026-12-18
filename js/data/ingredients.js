// Ingredients (spec §9.2). Things you buy, each with a store section.
// staple: assumed in stock; it can only be set to `low`.
// carb: a carb side — the validator allows only potatoes, rice, pasta and oats.

export const SECTIONS = ['produce', 'meat', 'dairy & eggs', 'pantry', 'frozen', 'other'];

const I = (id, name, section, extra = {}) => ({ id, name, section, ...extra });
const S = (id, name, section) => ({ id, name, section, staple: true });

export const ingredients = [
  // produce
  I('bananas', 'bananas', 'produce'),
  I('apples', 'apples', 'produce'),
  I('lemons', 'lemons', 'produce'),
  I('onions', 'onions', 'produce'),
  I('carrots', 'carrots', 'produce'),
  I('potatoes', 'potatoes', 'produce', { carb: true }),
  I('spinach', 'spinach', 'produce'),
  I('bell-peppers', 'bell peppers', 'produce'),
  I('broccoli', 'broccoli', 'produce'),
  I('green-beans', 'green beans', 'produce'),
  I('tomatoes', 'tomatoes', 'produce'),
  I('cucumber', 'cucumber', 'produce'),
  // meat
  I('ground-beef', 'lean ground beef (90/10)', 'meat'),
  I('beef-steak', 'beef steak', 'meat'),
  I('chicken-breast', 'chicken breast', 'meat'),
  I('chicken-thighs', 'chicken thighs', 'meat'),
  I('pork-loin', 'pork loin or chops', 'meat'),
  // dairy & eggs
  I('eggs', 'eggs', 'dairy & eggs'),
  I('milk', 'whole milk', 'dairy & eggs'),
  I('cream', 'cream', 'dairy & eggs'),
  I('grana-padano', 'grana padano', 'dairy & eggs'),
  I('mozzarella', 'mozzarella', 'dairy & eggs'),
  // pantry
  I('brown-rice', 'brown rice', 'pantry', { carb: true }),
  I('white-rice', 'white rice', 'pantry', { carb: true }),
  I('pasta', 'pasta (whole wheat)', 'pantry', { carb: true }),
  I('oats', 'rolled oats', 'pantry', { carb: true }),
  I('crushed-tomatoes', 'crushed tomatoes (can)', 'pantry'),
  I('tomato-paste', 'tomato paste', 'pantry'),
  I('peanut-butter', 'peanut butter', 'pantry'),
  I('protein-powder', 'protein powder', 'pantry'),
  I('honey', 'honey', 'pantry'),
  I('cocoa', 'cocoa powder', 'pantry'),
  // frozen
  I('peas', 'peas', 'frozen'),
  I('mixed-vegetables', 'mixed vegetables', 'frozen'),
  I('berries', 'mixed berries', 'frozen'),
  // other
  I('creatine', 'creatine monohydrate', 'other'),
  // staples
  S('salt', 'salt', 'pantry'),
  S('pepper', 'black pepper', 'pantry'),
  S('olive-oil', 'olive oil', 'pantry'),
  S('butter', 'butter', 'dairy & eggs'),
  S('garlic', 'garlic', 'produce'),
  S('paprika', 'paprika', 'pantry'),
  S('garlic-powder', 'garlic powder', 'pantry'),
  S('oregano', 'oregano', 'pantry'),
  S('cumin', 'cumin', 'pantry'),
  S('chili-flakes', 'chili flakes', 'pantry'),
  S('cinnamon', 'cinnamon', 'pantry'),
  S('ketchup', 'ketchup', 'pantry'),
  S('mayonnaise', 'mayonnaise', 'pantry'),
  S('sriracha', 'sriracha', 'pantry'),
];

/** The only carb ingredients allowed (§9.1). */
export const ALLOWED_CARBS = ['potatoes', 'brown-rice', 'white-rice', 'pasta', 'oats'];
