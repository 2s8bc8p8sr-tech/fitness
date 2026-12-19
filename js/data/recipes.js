// Recipes (spec §9.3, §9.4). Meals are eaten now; prep recipes make
// components that are stored. Estimates are per serving and rough.
//
// requires: ingredients (stock must not be `need`) and components (enough
// portions). uses: component portions that `made it` subtracts; by default
// every required component. produces: prep recipes only.

const ing = (ingredient, amount, unit, optional = false) =>
  (optional ? { ingredient, amount, unit, optional: true } : { ingredient, amount, unit });
const comp = (component, portions = 1) => ({ component, amount: portions, unit: 'portion' });
const step = (text, timerSeconds) => (timerSeconds ? { text, timerSeconds } : { text });
const min = (m) => m * 60;

function recipe(r) {
  const uses = r.uses ?? r.requires
    .filter((q) => q.component && !q.optional)
    .map((q) => ({ component: q.component, portions: q.amount }));
  const servings = r.produces ? r.produces.reduce((n, p) => n + p.portions, 0) : 1;
  return { servings, ...r, uses };
}
const prep = (r) => recipe({ slots: ['prep'], ...r });
const keep = (component, portions) => ({ component, portions, eatWithinDays: 4 });

export const recipes = [
  // ---------------- prep recipes ----------------
  prep({
    id: 'prep-brown-rice', name: 'brown rice', activeMinutes: 5, totalMinutes: 40,
    requires: [ing('brown-rice', 500, 'g'), ing('salt', 1, 'tsp')],
    produces: [keep('cooked-rice', 4)],
    steps: [
      step('Rinse 500 g brown rice and put it in a steel pot with 1.1 l water and a pinch of salt.'),
      step('Bring to a boil, then cover and simmer on low for 35–40 min until the water is gone.', min(38)),
      step('Spread it on a tray to cool quickly, then split into containers.'),
    ],
    estimate: { kcal: 450, proteinG: 9, fiberG: 4 },
  }),
  prep({
    id: 'prep-white-rice', name: 'white rice', activeMinutes: 5, totalMinutes: 25,
    requires: [ing('white-rice', 500, 'g'), ing('salt', 1, 'tsp')],
    produces: [keep('cooked-rice', 4)],
    steps: [
      step('Rinse 500 g white rice until the water runs clear. Add it to a steel pot with 750 ml water and a pinch of salt.'),
      step('Bring to a boil, cover, and simmer on low for 15 min.', min(15)),
      step('Take it off the heat and leave it covered for 5 min, then fluff and spread out to cool.', min(5)),
    ],
    estimate: { kcal: 450, proteinG: 8, fiberG: 2 },
  }),
  prep({
    id: 'prep-roasted-potatoes', name: 'roasted potatoes', activeMinutes: 10, totalMinutes: 45,
    requires: [ing('potatoes', 1500, 'g'), ing('olive-oil', 2, 'tbsp'), ing('salt', 1, 'tsp'), ing('paprika', 1, 'tsp'), ing('garlic-powder', 1, 'tsp')],
    produces: [keep('roasted-potatoes', 6)],
    steps: [
      step('Heat the oven to 220 °C.'),
      step('Cut 1.5 kg potatoes, skins on, into 2–3 cm cubes.'),
      step('Toss with 2 tbsp oil, salt, paprika and garlic powder, and spread on a tray in one layer.'),
      step('Roast for 18–20 min, then flip.', min(19)),
      step('Roast another 18–20 min until golden.', min(19)),
    ],
    estimate: { kcal: 230, proteinG: 5, fiberG: 4 },
  }),
  prep({
    id: 'prep-browned-beef', name: 'browned beef', activeMinutes: 15, totalMinutes: 15,
    requires: [ing('ground-beef', 1200, 'g'), ing('salt', 1, 'tsp'), ing('pepper', 1, 'tsp'), ing('paprika', 1, 'tsp')],
    produces: [],
    steps: [
      step('Brown 1.2 kg lean ground beef in the cast iron pan in two batches until no pink is left.', min(10)),
      step('Season with salt, pepper and paprika.'),
      step('Split it: 600 g for the rice bowls, 200 g for the egg bake, and leave 400 g in the pan for the sauce.'),
    ],
    estimate: { kcal: 0, proteinG: 0, fiberG: 0 },
  }),
  prep({
    id: 'prep-pasta-sauce', name: 'meat and tomato pasta sauce', activeMinutes: 10, totalMinutes: 25,
    requires: [ing('ground-beef', 400, 'g'), ing('onions', 1, 'piece'), ing('garlic', 3, 'cloves'), ing('carrots', 2, 'piece'),
      ing('crushed-tomatoes', 400, 'g'), ing('tomato-paste', 1, 'tbsp'), ing('oregano', 1, 'tsp')],
    produces: [keep('pasta-sauce', 3)],
    steps: [
      step('Brown 400 g ground beef in the cast iron pan, or use the 400 g left in the pan after browning the beef.'),
      step('Add 1 diced onion, 3 minced garlic cloves and 2 grated carrots. Cook 3 min.', min(3)),
      step('Add 1 can (400 g) crushed tomatoes, 1 tbsp tomato paste and oregano.'),
      step('Simmer 15–20 min, stirring now and then.', min(18)),
    ],
    estimate: { kcal: 330, proteinG: 30, fiberG: 4 },
  }),
  prep({
    id: 'prep-egg-bake', name: 'egg bake', activeMinutes: 10, totalMinutes: 40,
    requires: [ing('eggs', 12, 'piece'), ing('milk', 50, 'ml'), ing('ground-beef', 200, 'g'), ing('spinach', 1, 'handful'),
      ing('bell-peppers', 1, 'piece', true), ing('grana-padano', 40, 'g'), ing('butter', 1, 'tsp')],
    produces: [keep('egg-bake', 4)],
    steps: [
      step('Heat the oven to 190 °C and grease an oven dish with butter.'),
      step('Whisk 12 eggs with 50 ml milk, salt and pepper.'),
      step('Spread the 200 g of beef and the chopped spinach or bell pepper in the dish, and add 40 g grated grana padano.'),
      step('Pour the eggs over and bake 25–30 min until set in the middle.', min(28)),
      step('Cool a little, then cut into 4 squares.'),
    ],
    estimate: { kcal: 340, proteinG: 28, fiberG: 1 },
  }),
  prep({
    id: 'prep-egg-bake-veg', name: 'pepper and cheese egg bake', activeMinutes: 10, totalMinutes: 40,
    requires: [ing('eggs', 12, 'piece'), ing('milk', 50, 'ml'), ing('bell-peppers', 2, 'piece'), ing('onions', 1, 'piece'),
      ing('mozzarella', 125, 'g'), ing('butter', 1, 'tsp')],
    produces: [keep('egg-bake', 4)],
    steps: [
      step('Heat the oven to 190 °C and grease an oven dish with butter.'),
      step('Soften 2 diced bell peppers and 1 diced onion in the cast iron pan for 5 min.', min(5)),
      step('Whisk 12 eggs with 50 ml milk, salt and pepper. Put the vegetables and torn mozzarella in the dish and pour the eggs over.'),
      step('Bake 25–30 min until set in the middle.', min(28)),
      step('Cool a little, then cut into 4 squares.'),
    ],
    estimate: { kcal: 320, proteinG: 24, fiberG: 2 },
  }),
  prep({
    id: 'prep-pack-beef-bowls', name: 'pack beef rice bowls', activeMinutes: 10, totalMinutes: 10,
    requires: [comp('cooked-rice', 4), ing('ground-beef', 600, 'g'), ing('peas', 600, 'g')],
    uses: [{ component: 'cooked-rice', portions: 4 }],
    produces: [keep('beef-rice-bowl', 4)],
    steps: [
      step('Microwave 600 g frozen peas until hot.'),
      step('Use 600 g browned beef. If it is still raw, brown it in a pan first until no pink is left.'),
      step('Fill 4 containers: 150 g beef, a quarter of the rice and 150 g peas each.'),
      step('Cool, close and refrigerate.'),
    ],
    estimate: { kcal: 700, proteinG: 42, fiberG: 11 },
  }),
  prep({
    id: 'prep-oven-chicken', name: 'oven chicken thighs', activeMinutes: 10, totalMinutes: 45,
    requires: [ing('chicken-thighs', 1200, 'g'), ing('olive-oil', 1, 'tbsp'), ing('paprika', 2, 'tsp'),
      ing('garlic-powder', 1, 'tsp'), ing('cumin', 1, 'tsp'), ing('salt', 1, 'tsp')],
    produces: [keep('cooked-chicken', 6)],
    steps: [
      step('Heat the oven to 210 °C.'),
      step('Rub 1.2 kg chicken thighs with oil, paprika, garlic powder, cumin and salt, and lay them in an oven dish.'),
      step('Roast 30–35 min until the juices run clear (75 °C inside).', min(33)),
      step('Rest 5 min, then slice and split into 6 portions.', min(5)),
    ],
    estimate: { kcal: 300, proteinG: 38, fiberG: 0 },
  }),
  prep({
    id: 'prep-pack-chicken-bowls', name: 'pack chicken rice bowls', activeMinutes: 10, totalMinutes: 10,
    requires: [comp('cooked-rice', 2), comp('cooked-chicken', 3), ing('broccoli', 1, 'head')],
    produces: [keep('chicken-rice-bowl', 3)],
    steps: [
      step('Cut the broccoli into florets and microwave 3 min with a splash of water.', min(3)),
      step('Fill 3 containers with rice, a portion of chicken and broccoli each.'),
      step('Cool, close and refrigerate.'),
    ],
    estimate: { kcal: 650, proteinG: 45, fiberG: 6 },
  }),
  prep({
    id: 'prep-pork-roast', name: 'roast pork loin', activeMinutes: 10, totalMinutes: 50,
    requires: [ing('pork-loin', 1000, 'g'), ing('olive-oil', 1, 'tbsp'), ing('garlic', 3, 'cloves'),
      ing('oregano', 1, 'tsp'), ing('salt', 1, 'tsp'), ing('pepper', 1, 'tsp')],
    produces: [keep('cooked-pork', 5)],
    steps: [
      step('Heat the oven to 200 °C.'),
      step('Rub 1 kg pork loin with oil, crushed garlic, oregano, salt and pepper.'),
      step('Sear it on all sides in the hot cast iron pan, about 5 min.', min(5)),
      step('Roast in the pan or an oven dish for 30–35 min (65 °C inside).', min(32)),
      step('Rest 10 min, then slice into 5 portions.', min(10)),
    ],
    estimate: { kcal: 280, proteinG: 40, fiberG: 0 },
  }),
  prep({
    id: 'prep-pack-pork-bowls', name: 'pack pork and potato bowls', activeMinutes: 10, totalMinutes: 10,
    requires: [comp('cooked-pork', 3), comp('roasted-potatoes', 3), ing('green-beans', 300, 'g')],
    produces: [keep('pork-potato-bowl', 3)],
    steps: [
      step('Microwave 300 g green beans with a splash of water for 4 min.', min(4)),
      step('Fill 3 containers with a portion of pork, a portion of potatoes and green beans each.'),
      step('Cool, close and refrigerate.'),
    ],
    estimate: { kcal: 600, proteinG: 45, fiberG: 7 },
  }),

  // ---------------- breakfasts ----------------
  recipe({
    id: 'egg-bake-potatoes', name: 'egg bake and potatoes', slots: ['breakfast'], activeMinutes: 2, totalMinutes: 2,
    requires: [comp('egg-bake'), comp('roasted-potatoes'), ing('milk', 250, 'ml'), ing('apples', 1, 'piece', true)],
    steps: [
      step('Put 1 egg bake square and 200 g roasted potatoes on a plate.'),
      step('Microwave 1.5–2 min until steaming hot.', 105),
      step('Have it with a glass of milk and an apple.'),
    ],
    estimate: { kcal: 850, proteinG: 45, fiberG: 9 },
  }),
  recipe({
    id: 'egg-potato-hash', name: 'egg and potato hash', slots: ['breakfast'], activeMinutes: 10, totalMinutes: 10,
    requires: [comp('roasted-potatoes'), ing('butter', 1, 'tbsp'), ing('eggs', 4, 'piece'), ing('grana-padano', 15, 'g'), ing('milk', 250, 'ml')],
    steps: [
      step('Fry 250 g roasted potatoes in butter in the cast iron pan until crispy, about 5 min.', min(5)),
      step('Crack in 4 eggs and stir until set.'),
      step('Top with 15 g grated grana padano. Have it with a glass of milk.'),
    ],
    estimate: { kcal: 700, proteinG: 42, fiberG: 5.5 },
  }),
  recipe({
    id: 'beef-potato-omelette', name: 'beef and potato omelette', slots: ['breakfast'], activeMinutes: 10, totalMinutes: 10,
    requires: [ing('eggs', 4, 'piece'), ing('milk', 30, 'ml'), ing('ground-beef', 75, 'g'), comp('roasted-potatoes'),
      ing('grana-padano', 15, 'g'), ing('butter', 1, 'tsp')],
    steps: [
      step('Whisk 3–4 eggs with a splash of milk.'),
      step('Warm 75 g browned beef and a handful of potatoes in buttered cast iron.'),
      step('Pour the eggs over and cook on medium-low until set, about 4 min.', min(4)),
      step('Fold, and add the cheese.'),
    ],
    estimate: { kcal: 600, proteinG: 45, fiberG: 3 },
  }),
  recipe({
    id: 'overnight-oats', name: 'overnight oats', slots: ['lunch', 'breakfast'], activeMinutes: 2, totalMinutes: 2,
    requires: [ing('oats', 80, 'g'), ing('milk', 250, 'ml'), ing('protein-powder', 1, 'scoop'), ing('peanut-butter', 1, 'tbsp'),
      ing('berries', 50, 'g', true), ing('bananas', 0.5, 'piece', true)],
    steps: [
      step('The night before, stir 80 g oats, 250 ml milk, 1 scoop protein powder and 1 tbsp peanut butter in a jar.'),
      step('Top with berries or half a banana.'),
      step('Refrigerate overnight and eat cold.'),
    ],
    estimate: { kcal: 725, proteinG: 46, fiberG: 11 },
  }),
  recipe({
    id: 'scrambled-eggs-potatoes', name: 'scrambled eggs and potatoes', slots: ['breakfast'], activeMinutes: 8, totalMinutes: 8,
    requires: [ing('eggs', 4, 'piece'), ing('butter', 1, 'tbsp'), comp('roasted-potatoes'), ing('tomatoes', 1, 'piece', true), ing('milk', 250, 'ml')],
    steps: [
      step('Microwave a portion of roasted potatoes for 1.5 min.', 90),
      step('Melt butter in the pan on low, add 4 beaten eggs and stir slowly until just set.'),
      step('Serve with the potatoes, a sliced tomato and a glass of milk.'),
    ],
    estimate: { kcal: 680, proteinG: 38, fiberG: 5 },
  }),
  recipe({
    id: 'oat-pancakes', name: 'banana oat pancakes', slots: ['breakfast'], activeMinutes: 10, totalMinutes: 10,
    requires: [ing('oats', 60, 'g'), ing('eggs', 2, 'piece'), ing('bananas', 1, 'piece'), ing('milk', 60, 'ml'),
      ing('butter', 1, 'tsp'), ing('honey', 1, 'tsp', true), ing('berries', 50, 'g', true)],
    steps: [
      step('Blend 60 g oats, 2 eggs, 1 banana and 60 ml milk until smooth.'),
      step('Cook small pancakes in buttered cast iron on medium, 1–2 min per side.'),
      step('Top with berries and a little honey.'),
    ],
    estimate: { kcal: 560, proteinG: 24, fiberG: 8 },
  }),
  recipe({
    id: 'protein-porridge', name: 'protein porridge', slots: ['breakfast'], activeMinutes: 5, totalMinutes: 5,
    requires: [ing('oats', 80, 'g'), ing('milk', 300, 'ml'), ing('protein-powder', 1, 'scoop'), ing('bananas', 1, 'piece'), ing('cinnamon', 1, 'pinch')],
    steps: [
      step('Microwave 80 g oats with 300 ml milk for 2 min, stir, then 1 more min.', 180),
      step('Stir in 1 scoop protein powder and a splash of milk if thick.'),
      step('Top with a sliced banana and cinnamon.'),
    ],
    estimate: { kcal: 720, proteinG: 48, fiberG: 10 },
  }),
  recipe({
    id: 'spinach-cheese-omelette', name: 'spinach and cheese omelette', slots: ['breakfast'], activeMinutes: 8, totalMinutes: 8,
    requires: [ing('eggs', 4, 'piece'), ing('spinach', 1, 'handful'), ing('mozzarella', 60, 'g'), ing('butter', 1, 'tsp'),
      ing('milk', 250, 'ml'), ing('apples', 1, 'piece')],
    steps: [
      step('Wilt a handful of spinach in buttered cast iron.'),
      step('Pour over 4 beaten eggs and cook on medium-low until almost set.'),
      step('Add torn mozzarella, fold, and serve with a glass of milk and an apple.'),
    ],
    estimate: { kcal: 640, proteinG: 44, fiberG: 5 },
  }),
  recipe({
    id: 'chocolate-pb-oats', name: 'chocolate peanut butter oats', slots: ['breakfast'], activeMinutes: 5, totalMinutes: 5,
    requires: [ing('oats', 80, 'g'), ing('milk', 300, 'ml'), ing('cocoa', 1, 'tbsp'), ing('peanut-butter', 1, 'tbsp'), ing('bananas', 1, 'piece')],
    steps: [
      step('Microwave 80 g oats with 300 ml milk for 3 min, stirring once.', 180),
      step('Stir in 1 tbsp cocoa and 1 tbsp peanut butter.'),
      step('Top with a sliced banana.'),
    ],
    estimate: { kcal: 760, proteinG: 28, fiberG: 12 },
  }),
  recipe({
    id: 'crispy-potato-eggs', name: 'crispy potatoes and fried eggs', slots: ['breakfast'], activeMinutes: 10, totalMinutes: 10,
    requires: [comp('roasted-potatoes'), ing('eggs', 3, 'piece'), ing('olive-oil', 1, 'tbsp'), ing('ketchup', 1, 'tbsp', true), ing('milk', 250, 'ml')],
    steps: [
      step('Fry a portion of roasted potatoes in oil in the cast iron pan until crispy, about 5 min.', min(5)),
      step('Push them aside and fry 3 eggs.'),
      step('Serve with ketchup and a glass of milk.'),
    ],
    estimate: { kcal: 650, proteinG: 32, fiberG: 4 },
  }),

  // ---------------- lunches ----------------
  recipe({
    id: 'chocolate-overnight-oats', name: 'chocolate overnight oats', slots: ['lunch'], activeMinutes: 2, totalMinutes: 2,
    requires: [ing('oats', 80, 'g'), ing('milk', 250, 'ml'), ing('protein-powder', 1, 'scoop'), ing('peanut-butter', 1, 'tbsp'),
      ing('cocoa', 1, 'tbsp'), ing('bananas', 0.5, 'piece', true)],
    steps: [
      step('The night before, stir 80 g oats, 250 ml milk, 1 scoop protein powder, 1 tbsp peanut butter and 1 tbsp cocoa in a jar.'),
      step('Top with half a sliced banana and refrigerate overnight.'),
    ],
    estimate: { kcal: 740, proteinG: 47, fiberG: 12 },
  }),
  recipe({
    id: 'warm-pb-banana-oats', name: 'warm peanut butter banana oats', slots: ['lunch'], activeMinutes: 5, totalMinutes: 5,
    requires: [ing('oats', 80, 'g'), ing('milk', 300, 'ml'), ing('protein-powder', 1, 'scoop'), ing('peanut-butter', 1, 'tbsp'), ing('bananas', 1, 'piece')],
    steps: [
      step('Microwave 80 g oats with 300 ml milk for 3 min, stirring once.', 180),
      step('Stir in 1 scoop protein powder and 1 tbsp peanut butter.'),
      step('Top with a sliced banana.'),
    ],
    estimate: { kcal: 790, proteinG: 50, fiberG: 11 },
  }),
  recipe({
    id: 'berry-protein-oats', name: 'berry protein oats', slots: ['lunch'], activeMinutes: 3, totalMinutes: 3,
    requires: [ing('oats', 80, 'g'), ing('milk', 250, 'ml'), ing('protein-powder', 1, 'scoop'), ing('peanut-butter', 1, 'tbsp'),
      ing('berries', 100, 'g'), ing('honey', 1, 'tsp', true)],
    steps: [
      step('Stir 80 g oats, 250 ml milk, 1 scoop protein powder and 1 tbsp peanut butter in a bowl or jar.'),
      step('Add 100 g berries (frozen is fine, they thaw by lunch) and a little honey.'),
      step('Eat now, or refrigerate for later.'),
    ],
    estimate: { kcal: 740, proteinG: 46, fiberG: 13 },
  }),
  recipe({
    id: 'apple-cinnamon-oats', name: 'apple cinnamon oats', slots: ['lunch'], activeMinutes: 4, totalMinutes: 4,
    requires: [ing('oats', 80, 'g'), ing('milk', 250, 'ml'), ing('protein-powder', 1, 'scoop'), ing('peanut-butter', 1, 'tbsp'),
      ing('apples', 1, 'piece'), ing('cinnamon', 1, 'pinch')],
    steps: [
      step('Grate 1 apple into a jar or bowl.'),
      step('Stir in 80 g oats, 250 ml milk, 1 scoop protein powder, 1 tbsp peanut butter and cinnamon.'),
      step('Eat now, or refrigerate overnight.'),
    ],
    estimate: { kcal: 750, proteinG: 46, fiberG: 13 },
  }),
  recipe({
    id: 'beef-rice-bowl', name: 'beef rice bowl', slots: ['lunch', 'dinner'], activeMinutes: 3, totalMinutes: 3,
    requires: [comp('beef-rice-bowl'), ing('eggs', 1, 'piece', true)],
    steps: [
      step('Microwave the bowl 2–3 min, stirring halfway.', 150),
      step('Optional: fry an egg and put it on top.'),
    ],
    estimate: { kcal: 700, proteinG: 42, fiberG: 11 },
  }),
  recipe({
    id: 'chicken-rice-bowl', name: 'chicken rice bowl', slots: ['lunch', 'dinner'], activeMinutes: 3, totalMinutes: 3,
    requires: [comp('chicken-rice-bowl'), ing('sriracha', 1, 'tsp', true)],
    steps: [
      step('Microwave the bowl 2–3 min, stirring halfway.', 150),
      step('Add a little sriracha if you like.'),
    ],
    estimate: { kcal: 650, proteinG: 45, fiberG: 6 },
  }),
  recipe({
    id: 'pork-potato-bowl', name: 'pork and potato bowl', slots: ['lunch', 'dinner'], activeMinutes: 3, totalMinutes: 3,
    requires: [comp('pork-potato-bowl'), ing('ketchup', 1, 'tbsp', true)],
    steps: [
      step('Microwave the bowl 2–3 min, stirring halfway.', 150),
      step('Have it with a little ketchup if you like.'),
    ],
    estimate: { kcal: 600, proteinG: 45, fiberG: 7 },
  }),
  recipe({
    id: 'chicken-pasta-salad', name: 'chicken pasta salad', slots: ['lunch'], activeMinutes: 12, totalMinutes: 12,
    requires: [ing('pasta', 100, 'g'), comp('cooked-chicken'), ing('tomatoes', 1, 'piece'), ing('cucumber', 0.5, 'piece'),
      ing('olive-oil', 1, 'tbsp'), ing('lemons', 0.5, 'piece', true)],
    steps: [
      step('Cook 100 g pasta in salted water as the pack says, then rinse under cold water.', min(10)),
      step('Chop a tomato and half a cucumber, and slice a portion of chicken.'),
      step('Toss everything with olive oil, salt, pepper and a squeeze of lemon.'),
    ],
    estimate: { kcal: 720, proteinG: 48, fiberG: 9 },
  }),
  recipe({
    id: 'egg-bake-fruit', name: 'egg bake and fruit', slots: ['lunch'], activeMinutes: 2, totalMinutes: 2,
    requires: [comp('egg-bake'), ing('bananas', 1, 'piece'), ing('milk', 250, 'ml')],
    steps: [
      step('Microwave 1 egg bake square for 1 min.', 60),
      step('Have it with a banana and a glass of milk.'),
    ],
    estimate: { kcal: 600, proteinG: 38, fiberG: 4 },
  }),

  // ---------------- dinners ----------------
  recipe({
    id: 'beef-pasta', name: 'beef pasta', slots: ['dinner'], activeMinutes: 10, totalMinutes: 12,
    requires: [ing('pasta', 125, 'g'), comp('pasta-sauce'), ing('grana-padano', 20, 'g')],
    steps: [
      step('Cook 125 g whole wheat pasta in salted water as the pack says.', min(10)),
      step('Heat a portion of pasta sauce in a pan or the microwave.'),
      step('Mix with the drained pasta and top with 20 g grana padano.'),
    ],
    estimate: { kcal: 800, proteinG: 50, fiberG: 12 },
  }),
  recipe({
    id: 'steak-potatoes-broccoli', name: 'steak, potatoes and broccoli', slots: ['dinner'], activeMinutes: 15, totalMinutes: 35,
    requires: [ing('beef-steak', 250, 'g'), comp('roasted-potatoes'), ing('broccoli', 150, 'g'), ing('butter', 1, 'tbsp'),
      ing('garlic', 1, 'clove'), ing('salt', 1, 'tsp')],
    steps: [
      step('Salt the steak 20 min before cooking.', min(20)),
      step('Sear it in a smoking-hot cast iron pan 3–4 min per side, adding butter and garlic for the last minute.', min(7)),
      step('Rest the steak, and reheat 300 g potatoes in the same pan meanwhile.', min(4)),
      step('Microwave 150 g broccoli or green beans with a splash of water, 3 min.', min(3)),
    ],
    estimate: { kcal: 850, proteinG: 55, fiberG: 11 },
  }),
  recipe({
    id: 'beef-egg-fried-rice', name: 'beef and egg fried rice', slots: ['dinner'], activeMinutes: 12, totalMinutes: 12,
    requires: [comp('cooked-rice'), ing('ground-beef', 100, 'g'), ing('peas', 100, 'g'), ing('eggs', 2, 'piece'),
      ing('butter', 1, 'tbsp'), ing('garlic', 1, 'clove'), ing('sriracha', 1, 'tsp', true)],
    steps: [
      step('Fry a minced garlic clove in butter in the cast iron pan.'),
      step('Add cold leftover rice and fry 3–4 min.', min(4)),
      step('Add 100 g browned beef and 100 g peas, then push aside and scramble 2 eggs in the gap.'),
      step('Mix together and season with salt, paprika and sriracha if you like.'),
    ],
    estimate: { kcal: 750, proteinG: 45, fiberG: 9 },
  }),
  recipe({
    id: 'potato-beef-bake', name: 'potato and beef bake', slots: ['dinner'], activeMinutes: 10, totalMinutes: 25,
    requires: [comp('roasted-potatoes'), comp('pasta-sauce'), ing('mozzarella', 60, 'g'), ing('green-beans', 150, 'g')],
    steps: [
      step('Heat the oven to 200 °C.'),
      step('Layer a portion of potatoes and a portion of pasta sauce in an oven dish and top with mozzarella.'),
      step('Bake 15–20 min until bubbling.', min(18)),
      step('Microwave the green beans with a splash of water, 3 min.', min(3)),
    ],
    estimate: { kcal: 800, proteinG: 45, fiberG: 10 },
  }),
  recipe({
    id: 'pan-chicken-thighs', name: 'pan chicken thighs and potatoes', slots: ['dinner'], activeMinutes: 20, totalMinutes: 25,
    requires: [ing('chicken-thighs', 250, 'g'), comp('roasted-potatoes'), ing('green-beans', 150, 'g'),
      ing('olive-oil', 1, 'tsp'), ing('paprika', 1, 'tsp')],
    steps: [
      step('Season the chicken thighs with salt and paprika.'),
      step('Cook skin or smooth side down in oiled cast iron on medium for 8 min, then flip for 6–7 min.', min(14)),
      step('Reheat a portion of potatoes in the pan next to the chicken.'),
      step('Microwave the green beans with a splash of water, 3 min.', min(3)),
    ],
    estimate: { kcal: 780, proteinG: 52, fiberG: 9 },
  }),
  recipe({
    id: 'pork-chops-rice', name: 'pork chops, rice and green beans', slots: ['dinner'], activeMinutes: 15, totalMinutes: 15,
    requires: [ing('pork-loin', 250, 'g'), comp('cooked-rice'), ing('green-beans', 150, 'g'), ing('butter', 1, 'tsp'), ing('garlic-powder', 1, 'tsp')],
    steps: [
      step('Season the pork chops with salt, pepper and garlic powder.'),
      step('Sear in buttered cast iron 4–5 min per side until 65 °C inside.', min(9)),
      step('Microwave the rice and the green beans while the pork rests.', min(3)),
    ],
    estimate: { kcal: 760, proteinG: 55, fiberG: 8 },
  }),
  recipe({
    id: 'chicken-spinach-pasta', name: 'chicken spinach pasta', slots: ['dinner'], activeMinutes: 12, totalMinutes: 12,
    requires: [ing('pasta', 125, 'g'), comp('cooked-chicken'), ing('spinach', 2, 'handful'), ing('grana-padano', 20, 'g'),
      ing('olive-oil', 1, 'tbsp'), ing('garlic', 1, 'clove')],
    steps: [
      step('Cook 125 g pasta in salted water as the pack says.', min(10)),
      step('Warm the sliced chicken and a minced garlic clove in olive oil, then wilt in the spinach.'),
      step('Toss with the drained pasta and top with grana padano.'),
    ],
    estimate: { kcal: 820, proteinG: 55, fiberG: 11 },
  }),
  recipe({
    id: 'chicken-fried-rice', name: 'chicken fried rice', slots: ['dinner'], activeMinutes: 12, totalMinutes: 12,
    requires: [comp('cooked-rice'), comp('cooked-chicken'), ing('mixed-vegetables', 150, 'g'), ing('eggs', 2, 'piece'), ing('butter', 1, 'tbsp')],
    steps: [
      step('Fry the frozen mixed vegetables in butter in the cast iron pan for 3 min.', min(3)),
      step('Add the cold rice and chopped chicken and fry 4 min.', min(4)),
      step('Push aside, scramble 2 eggs in the gap, mix, and season with salt and pepper.'),
    ],
    estimate: { kcal: 760, proteinG: 52, fiberG: 8 },
  }),
  recipe({
    id: 'pork-pepper-stir-fry', name: 'pork and pepper stir-fry with rice', slots: ['dinner'], activeMinutes: 15, totalMinutes: 15,
    requires: [ing('pork-loin', 200, 'g'), comp('cooked-rice'), ing('bell-peppers', 1, 'piece'), ing('onions', 1, 'piece'),
      ing('olive-oil', 1, 'tbsp'), ing('sriracha', 1, 'tsp', true)],
    steps: [
      step('Slice the pork, the pepper and the onion into thin strips.'),
      step('Sear the pork in very hot oiled cast iron for 3 min, then take it out.', min(3)),
      step('Fry the pepper and onion 4 min, return the pork, and season with salt, paprika and sriracha.', min(4)),
      step('Serve over the microwaved rice.'),
    ],
    estimate: { kcal: 740, proteinG: 48, fiberG: 6 },
  }),
  recipe({
    id: 'stuffed-peppers', name: 'stuffed peppers', slots: ['dinner'], activeMinutes: 10, totalMinutes: 30,
    requires: [ing('bell-peppers', 2, 'piece'), comp('pasta-sauce'), comp('cooked-rice'), ing('mozzarella', 60, 'g')],
    steps: [
      step('Heat the oven to 200 °C.'),
      step('Halve 2 peppers and remove the seeds. Mix a portion of pasta sauce with the rice and fill the halves.'),
      step('Top with mozzarella and bake 20 min.', min(20)),
    ],
    estimate: { kcal: 820, proteinG: 45, fiberG: 9 },
  }),
  recipe({
    id: 'pasta-bake', name: 'cheesy pasta bake', slots: ['dinner'], activeMinutes: 15, totalMinutes: 30,
    requires: [ing('pasta', 125, 'g'), comp('pasta-sauce'), ing('mozzarella', 60, 'g'), ing('grana-padano', 10, 'g')],
    steps: [
      step('Heat the oven to 200 °C and cook 125 g pasta for 2 min less than the pack says.', min(8)),
      step('Mix the drained pasta with a portion of pasta sauce in an oven dish.'),
      step('Top with mozzarella and grana padano and bake 15 min.', min(15)),
    ],
    estimate: { kcal: 880, proteinG: 52, fiberG: 11 },
  }),
  recipe({
    id: 'loaded-potatoes', name: 'loaded potatoes', slots: ['dinner'], activeMinutes: 15, totalMinutes: 20,
    requires: [ing('potatoes', 400, 'g'), ing('ground-beef', 150, 'g'), ing('mozzarella', 50, 'g'), ing('broccoli', 150, 'g'), ing('paprika', 1, 'tsp')],
    steps: [
      step('Prick 2 medium potatoes and microwave 8–10 min, turning once, until soft.', min(9)),
      step('Brown 150 g ground beef with salt and paprika in the cast iron pan.'),
      step('Microwave the broccoli with a splash of water, 3 min.', min(3)),
      step('Split the potatoes, fill with beef and mozzarella, and serve with the broccoli.'),
    ],
    estimate: { kcal: 820, proteinG: 50, fiberG: 10 },
  }),
  recipe({
    id: 'sheet-pan-chicken', name: 'sheet pan chicken and vegetables', slots: ['dinner'], activeMinutes: 10, totalMinutes: 40,
    requires: [ing('chicken-breast', 250, 'g'), ing('potatoes', 300, 'g'), ing('bell-peppers', 1, 'piece'), ing('onions', 1, 'piece'),
      ing('olive-oil', 1, 'tbsp'), ing('paprika', 1, 'tsp')],
    steps: [
      step('Heat the oven to 220 °C. Cut the potatoes into 2 cm cubes and the pepper and onion into chunks.'),
      step('Toss the vegetables with oil, salt and paprika on a tray and roast 15 min.', min(15)),
      step('Add the seasoned chicken breast, cut in pieces, and roast another 15 min.', min(15)),
    ],
    estimate: { kcal: 720, proteinG: 58, fiberG: 9 },
  }),
  recipe({
    id: 'pork-mash', name: 'pork chops and mashed potatoes', slots: ['dinner'], activeMinutes: 20, totalMinutes: 25,
    requires: [ing('pork-loin', 250, 'g'), ing('potatoes', 350, 'g'), ing('butter', 1, 'tbsp'), ing('milk', 50, 'ml'), ing('peas', 100, 'g')],
    steps: [
      step('Peel and cube 350 g potatoes and simmer in salted water until soft.', min(15)),
      step('Meanwhile sear the seasoned pork chops in cast iron 4–5 min per side.', min(9)),
      step('Mash the potatoes with butter and a splash of milk. Microwave the peas.'),
    ],
    estimate: { kcal: 800, proteinG: 55, fiberG: 9 },
  }),

  // ---------------- snacks and smoothies ----------------
  recipe({
    id: 'the-smoothie', name: 'the smoothie', slots: ['smoothie'], activeMinutes: 3, totalMinutes: 3,
    requires: [ing('milk', 400, 'ml'), ing('bananas', 1, 'piece'), ing('peanut-butter', 2, 'tbsp'), ing('protein-powder', 1, 'scoop'), ing('oats', 50, 'g')],
    steps: [
      step('Blend 40–60 g oats with 400 ml whole milk first, until smooth.'),
      step('Add 1 banana, 2 tbsp peanut butter and 1 scoop protein powder, and blend again.'),
    ],
    estimate: { kcal: 860, proteinG: 52, fiberG: 10 },
  }),
  recipe({
    id: 'berry-smoothie', name: 'berry smoothie', slots: ['smoothie'], activeMinutes: 3, totalMinutes: 3,
    requires: [ing('milk', 400, 'ml'), ing('berries', 100, 'g'), ing('bananas', 1, 'piece'), ing('protein-powder', 1, 'scoop'), ing('oats', 40, 'g')],
    steps: [
      step('Blend 40 g oats with 400 ml milk first.'),
      step('Add 100 g frozen berries, a banana and 1 scoop protein powder, and blend until smooth.'),
    ],
    estimate: { kcal: 700, proteinG: 48, fiberG: 10 },
  }),
  recipe({
    id: 'chocolate-pb-smoothie', name: 'chocolate peanut butter smoothie', slots: ['smoothie'], activeMinutes: 3, totalMinutes: 3,
    requires: [ing('milk', 400, 'ml'), ing('cocoa', 1, 'tbsp'), ing('peanut-butter', 2, 'tbsp'), ing('bananas', 1, 'piece'),
      ing('protein-powder', 1, 'scoop'), ing('oats', 40, 'g')],
    steps: [
      step('Blend 40 g oats with 400 ml milk first.'),
      step('Add 1 tbsp cocoa, 2 tbsp peanut butter, a banana and 1 scoop protein powder, and blend again.'),
    ],
    estimate: { kcal: 880, proteinG: 53, fiberG: 11 },
  }),
  recipe({
    id: 'apple-peanut-butter', name: 'apple and peanut butter', slots: ['snack'], activeMinutes: 2, totalMinutes: 2,
    requires: [ing('apples', 1, 'piece'), ing('peanut-butter', 2, 'tbsp')],
    steps: [step('Slice an apple and dip it in 2 tbsp peanut butter.')],
    estimate: { kcal: 290, proteinG: 8, fiberG: 6 },
  }),
  recipe({
    id: 'banana-milk', name: 'banana and a glass of milk', slots: ['snack'], activeMinutes: 1, totalMinutes: 1,
    requires: [ing('bananas', 1, 'piece'), ing('milk', 300, 'ml')],
    steps: [step('Have a banana with a big glass of whole milk.')],
    estimate: { kcal: 300, proteinG: 11, fiberG: 3 },
  }),
  recipe({
    id: 'cheese-and-apple', name: 'cheese and apple', slots: ['snack'], activeMinutes: 2, totalMinutes: 2,
    requires: [ing('grana-padano', 30, 'g'), ing('apples', 1, 'piece')],
    steps: [step('Slice an apple and have it with 30 g grana padano.')],
    estimate: { kcal: 210, proteinG: 10, fiberG: 4 },
  }),
  recipe({
    id: 'protein-milk', name: 'protein milk', slots: ['snack'], activeMinutes: 1, totalMinutes: 1,
    requires: [ing('milk', 300, 'ml'), ing('protein-powder', 1, 'scoop')],
    steps: [step('Shake 1 scoop protein powder with 300 ml milk in a jar.')],
    estimate: { kcal: 310, proteinG: 34, fiberG: 0 },
  }),
  recipe({
    id: 'mug-oat-cake', name: 'chocolate mug oat cake', slots: ['snack'], activeMinutes: 3, totalMinutes: 5,
    requires: [ing('oats', 40, 'g'), ing('eggs', 1, 'piece'), ing('bananas', 0.5, 'piece'), ing('cocoa', 1, 'tbsp'), ing('milk', 30, 'ml')],
    steps: [
      step('Mash half a banana in a big mug, then stir in 1 egg, 40 g oats, 1 tbsp cocoa and a splash of milk.'),
      step('Microwave 90 s until risen and set.', 90),
    ],
    estimate: { kcal: 320, proteinG: 14, fiberG: 6 },
  }),
  recipe({
    id: 'pb-oat-bites', name: 'peanut butter oat bites', slots: ['snack'], activeMinutes: 10, totalMinutes: 30,
    requires: [ing('oats', 80, 'g'), ing('peanut-butter', 3, 'tbsp'), ing('honey', 1, 'tbsp'), ing('cocoa', 1, 'tbsp', true)],
    steps: [
      step('Mix 80 g oats, 3 tbsp peanut butter, 1 tbsp honey and cocoa if you like into a thick dough.'),
      step('Roll into 8 balls and chill 20 min. Eat 4 as a snack and keep the rest in the fridge.', min(20)),
    ],
    estimate: { kcal: 380, proteinG: 13, fiberG: 6 },
  }),
  recipe({
    id: 'veg-sticks-cheese', name: 'vegetable sticks and mozzarella', slots: ['snack'], activeMinutes: 4, totalMinutes: 4,
    requires: [ing('carrots', 1, 'piece'), ing('cucumber', 0.5, 'piece'), ing('mozzarella', 60, 'g'), ing('mayonnaise', 1, 'tbsp', true)],
    steps: [step('Cut a carrot and half a cucumber into sticks and have them with torn mozzarella and a little mayonnaise.')],
    estimate: { kcal: 260, proteinG: 13, fiberG: 4 },
  }),
];
