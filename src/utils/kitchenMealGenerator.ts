import type { AppState, DietaryTag, Staple } from '../types';
import {
  DIETARY_RESTRICTION_OPTIONS,
  getVisibleStaples,
  isHouseholdAisle,
} from './planner';

export type KitchenRole = 'protein' | 'base' | 'vegetable' | 'flavour';

export type CookingTemplateId =
  | 'skillet'
  | 'stir-fry'
  | 'soup'
  | 'sheet-pan'
  | 'scramble-hash';

export interface KitchenIngredient {
  staple: Staple;
  role: KitchenRole;
  shortName: string;
  useSoon: boolean;
  fromLastWeek: boolean;
}

export interface KitchenInventoryByRole {
  proteins: KitchenIngredient[];
  bases: KitchenIngredient[];
  vegetables: KitchenIngredient[];
  flavours: KitchenIngredient[];
  totalOwnedFood: number;
  useSoonTotal: number;
  filteredOutCount: number;
}

export interface GeneratedKitchenMeal {
  id: string;
  templateId: CookingTemplateId;
  templateName: string;
  title: string;
  prepMinutes: number;
  servings: number;
  tags: DietaryTag[];
  ingredients: KitchenIngredient[];
  stapleIds: string[];
  useSoonCount: number;
  steps: string[];
}

const STARTER_ROLE_MAP: Record<string, KitchenRole | 'skip'> = {
  // Proteins
  'chicken-thighs': 'protein',
  'chicken-drumsticks': 'protein',
  'chicken-breasts': 'protein',
  'ground-beef': 'protein',
  'mild-sausages': 'protein',
  eggs: 'protein',
  'extra-firm-tofu': 'protein',
  'black-beans': 'protein',
  chickpeas: 'protein',
  'red-lentils': 'protein',

  // Bases / Carbs
  'long-grain-rice': 'base',
  'spaghetti-pasta': 'base',
  'russet-potatoes': 'base',
  'flour-tortillas': 'base',
  'corn-tortillas': 'base',
  'tortilla-chips': 'skip',

  // Vegetables
  'yellow-onions': 'vegetable',
  carrots: 'vegetable',
  celery: 'vegetable',
  'green-cabbage': 'vegetable',
  spinach: 'vegetable',
  'bell-peppers': 'vegetable',
  'diced-tomatoes': 'vegetable',
  'frozen-peas': 'vegetable',
  'frozen-mixed-veg': 'vegetable',
  'frozen-corn': 'vegetable',
  'frozen-broccoli': 'vegetable',

  // Flavours / Staples
  garlic: 'flavour',
  lemons: 'flavour',
  butter: 'flavour',
  'cheddar-cheese': 'flavour',
  milk: 'flavour',
  'plain-yogurt': 'flavour',
  'sour-cream': 'flavour',
  'vegetable-broth': 'flavour',
};

const SHORT_NAME_MAP: Record<string, string> = {
  'yellow-onions': 'Onion',
  carrots: 'Carrot',
  celery: 'Celery',
  'green-cabbage': 'Cabbage',
  'russet-potatoes': 'Potato',
  garlic: 'Garlic',
  spinach: 'Spinach',
  'bell-peppers': 'Bell Pepper',
  lemons: 'Lemon',
  'extra-firm-tofu': 'Tofu',
  eggs: 'Egg',
  milk: 'Milk',
  butter: 'Butter',
  'cheddar-cheese': 'Cheddar',
  'plain-yogurt': 'Yogurt',
  'sour-cream': 'Sour Cream',
  'chicken-thighs': 'Chicken',
  'chicken-drumsticks': 'Chicken Drumstick',
  'ground-beef': 'Ground Beef',
  'chicken-breasts': 'Chicken',
  'mild-sausages': 'Sausage',
  'long-grain-rice': 'Rice',
  'spaghetti-pasta': 'Pasta',
  'black-beans': 'Black Bean',
  chickpeas: 'Chickpea',
  'red-lentils': 'Red Lentil',
  'diced-tomatoes': 'Tomato',
  'vegetable-broth': 'Broth',
  'flour-tortillas': 'Tortilla',
  'corn-tortillas': 'Corn Tortilla',
  'frozen-peas': 'Pea',
  'frozen-mixed-veg': 'Mixed Veg',
  'frozen-corn': 'Corn',
  'frozen-broccoli': 'Broccoli',
};

const MEAT_IDS = new Set([
  'chicken-thighs',
  'chicken-drumsticks',
  'chicken-breasts',
  'ground-beef',
  'mild-sausages',
]);

const POULTRY_OR_MEAT_KEYWORDS = [
  'chicken',
  'beef',
  'pork',
  'turkey',
  'sausage',
  'bacon',
  'ham',
  'steak',
  'lamb',
  'fish',
  'salmon',
  'tuna',
  'shrimp',
];

const GLUTEN_STAPLE_IDS = new Set([
  'spaghetti-pasta',
  'flour-tortillas',
  'mild-sausages',
]);

const GLUTEN_KEYWORDS = [
  'pasta',
  'spaghetti',
  'penne',
  'macaroni',
  'noodle',
  'flour',
  'bread',
  'bagel',
  'bun',
  'pita',
  'wrap',
  'couscous',
  'barley',
  'soy sauce',
];

function classifyFoodStapleRole(staple: Staple): KitchenRole | 'skip' {
  const mapped = STARTER_ROLE_MAP[staple.id];
  if (mapped) return mapped;

  const lower = staple.name.toLowerCase();

  if (
    /chicken|beef|pork|turkey|salmon|tuna|fish|shrimp|egg|tofu|tempeh|bean|lentil|chickpea|sausage|bacon|ham|paneer|edamame/.test(
      lower
    )
  ) {
    return 'protein';
  }
  if (
    /rice|pasta|noodle|spaghetti|penne|macaroni|potato|yam|bread|bagel|bun|tortilla|wrap|pita|oat|quinoa|couscous|barley|gnocchi/.test(
      lower
    )
  ) {
    return 'base';
  }
  if (
    /onion|carrot|celery|cabbage|broccoli|cauliflower|spinach|kale|lettuce|pepper|tomato|zucchini|squash|mushroom|pea|corn|green bean|asparagus|eggplant|leek|scallion|veg/.test(
      lower
    )
  ) {
    return 'vegetable';
  }
  if (
    /garlic|broth|stock|soy|tamari|butter|oil|cheese|cheddar|mozzarella|parmesan|salsa|sauce|spice|herb|curry|cumin|paprika|lemon|lime|vinegar|mustard|honey|yogurt|sour cream|milk|ginger/.test(
      lower
    )
  ) {
    return 'flavour';
  }

  if (staple.aisle === 'Meat') return 'protein';
  if (staple.aisle === 'Produce') return 'vegetable';
  if (staple.aisle === 'Frozen') return 'vegetable';
  if (staple.aisle === 'Dairy') return 'flavour';
  return 'flavour';
}

function getShortName(staple: Staple): string {
  if (SHORT_NAME_MAP[staple.id]) return SHORT_NAME_MAP[staple.id];
  return staple.name
    .replace(/\([^)]*\)/g, '')
    .replace(/\b(canned|dried|frozen|boneless|large|mild|sweet|baby|fresh|extra-firm|long-grain)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isStapleAllowed(staple: Staple, state: AppState): boolean {
  const lower = staple.name.toLowerCase();

  if (state.dietaryFilters.includes('Vegetarian')) {
    if (
      MEAT_IDS.has(staple.id) ||
      POULTRY_OR_MEAT_KEYWORDS.some((kw) => lower.includes(kw))
    ) {
      return false;
    }
  }

  if (state.dietaryFilters.includes('Gluten-Free')) {
    if (
      GLUTEN_STAPLE_IDS.has(staple.id) ||
      GLUTEN_KEYWORDS.some((kw) => lower.includes(kw))
    ) {
      return false;
    }
  }

  for (const rId of state.dietaryRestrictions ?? []) {
    const opt = DIETARY_RESTRICTION_OPTIONS.find((o) => o.id === rId);
    if (!opt) continue;
    if (opt.excludedStapleIds.includes(staple.id)) return false;
    if (
      opt.excludedKeywords.some((kw) =>
        new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?\\b`, 'i').test(
          lower
        )
      )
    ) {
      return false;
    }
  }

  for (const rawAvoid of state.avoidIngredients ?? []) {
    const term = rawAvoid.trim().toLowerCase();
    if (!term) continue;
    if (lower.includes(term)) return false;
    for (const opt of DIETARY_RESTRICTION_OPTIONS) {
      if (opt.excludedKeywords.includes(term)) {
        if (opt.excludedStapleIds.includes(staple.id)) return false;
        if (
          opt.excludedKeywords.some((kw) =>
            new RegExp(
              `\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?\\b`,
              'i'
            ).test(lower)
          )
        ) {
          return false;
        }
      }
    }
  }

  return true;
}

export function getKitchenInventoryByRole(
  state: AppState
): KitchenInventoryByRole {
  const visibleFoodStaples = getVisibleStaples(state).filter(
    (s) => !isHouseholdAisle(s.aisle) && state.pantry[s.id]?.haveIt
  );

  const proteins: KitchenIngredient[] = [];
  const bases: KitchenIngredient[] = [];
  const vegetables: KitchenIngredient[] = [];
  const flavours: KitchenIngredient[] = [];

  let filteredOutCount = 0;
  let useSoonTotal = 0;

  for (const staple of visibleFoodStaples) {
    const role = classifyFoodStapleRole(staple);
    if (role === 'skip') continue;

    if (!isStapleAllowed(staple, state)) {
      filteredOutCount++;
      continue;
    }

    const entry = state.pantry[staple.id];
    const useSoon = Boolean(entry?.useSoon);
    if (useSoon) useSoonTotal++;

    const item: KitchenIngredient = {
      staple,
      role,
      shortName: getShortName(staple),
      useSoon,
      fromLastWeek: Boolean(entry?.fromLastWeek),
    };

    if (role === 'protein') proteins.push(item);
    else if (role === 'base') bases.push(item);
    else if (role === 'vegetable') vegetables.push(item);
    else flavours.push(item);
  }

  const sortOwned = (list: KitchenIngredient[]) =>
    list.sort((a, b) => {
      if (a.useSoon !== b.useSoon) return a.useSoon ? -1 : 1;
      if (a.fromLastWeek !== b.fromLastWeek) return a.fromLastWeek ? -1 : 1;
      return a.staple.name.localeCompare(b.staple.name);
    });

  sortOwned(proteins);
  sortOwned(bases);
  sortOwned(vegetables);
  sortOwned(flavours);

  return {
    proteins,
    bases,
    vegetables,
    flavours,
    totalOwnedFood:
      proteins.length + bases.length + vegetables.length + flavours.length,
    useSoonTotal,
    filteredOutCount,
  };
}

function formatNameList(names: string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

function pickFromPool(
  pool: KitchenIngredient[],
  count: number,
  seed: number,
  preferredIds?: Set<string>,
  avoidIds?: Set<string>
): KitchenIngredient[] {
  const filtered = pool.filter((item) => !avoidIds?.has(item.staple.id));
  if (filtered.length === 0) return [];

  // Rank by: useSoon first, then preferredIds, then deterministic seed rotation
  const ranked = [...filtered].sort((a, b) => {
    if (a.useSoon !== b.useSoon) return a.useSoon ? -1 : 1;
    const aPref = preferredIds?.has(a.staple.id) ? 1 : 0;
    const bPref = preferredIds?.has(b.staple.id) ? 1 : 0;
    if (aPref !== bPref) return bPref - aPref;
    return 0;
  });

  // Separate Use Soon priority items from regular items so Shuffle cycles pairings cleanly
  const useSoonPool = ranked.filter((i) => i.useSoon);
  const regularPool = ranked.filter((i) => !i.useSoon);

  const rotate = (arr: KitchenIngredient[], offset: number) => {
    if (arr.length <= 1) return arr;
    const idx = ((offset % arr.length) + arr.length) % arr.length;
    return [...arr.slice(idx), ...arr.slice(0, idx)];
  };

  const ordered = [
    ...rotate(useSoonPool, seed),
    ...rotate(regularPool, seed),
  ];

  return ordered.slice(0, count);
}

function padCookingSteps(
  steps: string[],
  prepLine: string,
  finishLine: string
): string[] {
  const result = [...steps];
  if (result.length < 4) {
    result.unshift(prepLine);
  }
  if (result.length < 4) {
    result.push(finishLine);
  }
  return result.slice(0, 5);
}

function isMeatOrPoultry(item: KitchenIngredient | null): boolean {
  if (!item) return false;
  if (MEAT_IDS.has(item.staple.id)) return true;
  const lower = item.staple.name.toLowerCase();
  return /chicken|beef|pork|turkey|sausage|bacon|ham|lamb/.test(lower);
}

function isPoultry(item: KitchenIngredient | null): boolean {
  if (!item) return false;
  return (
    item.staple.id.startsWith('chicken') ||
    /chicken|turkey|poultry/.test(item.staple.name.toLowerCase())
  );
}

function isVegetarianMeal(ingredients: KitchenIngredient[]): boolean {
  return !ingredients.some(
    (i) =>
      MEAT_IDS.has(i.staple.id) ||
      POULTRY_OR_MEAT_KEYWORDS.some((kw) =>
        i.staple.name.toLowerCase().includes(kw)
      )
  );
}

function isGlutenFreeMeal(ingredients: KitchenIngredient[]): boolean {
  return !ingredients.some(
    (i) =>
      GLUTEN_STAPLE_IDS.has(i.staple.id) ||
      GLUTEN_KEYWORDS.some((kw) => i.staple.name.toLowerCase().includes(kw))
  );
}

function buildTemplateMeal(
  templateId: CookingTemplateId,
  inventory: KitchenInventoryByRole,
  seed: number,
  alreadyFeaturedIds: Set<string>
): GeneratedKitchenMeal | null {
  const { proteins, bases, vegetables, flavours } = inventory;
  const hasId = (list: KitchenIngredient[], id: string) =>
    list.some((i) => i.staple.id === id);

  if (templateId === 'stir-fry') {
    const preferredProteins = new Set([
      'extra-firm-tofu',
      'chicken-thighs',
      'chicken-breasts',
      'eggs',
      'ground-beef',
      'chickpeas',
    ]);
    const avoidProteins = new Set(['red-lentils', 'chicken-drumsticks']);
    const protein =
      pickFromPool(proteins, 1, seed, preferredProteins, avoidProteins)[0] ??
      null;

    const preferredBases = new Set(['long-grain-rice', 'spaghetti-pasta']);
    const avoidBases = new Set([
      'russet-potatoes',
      'flour-tortillas',
      'corn-tortillas',
    ]);
    const base =
      pickFromPool(bases, 1, seed, preferredBases, avoidBases)[0] ?? null;

    const preferredVeg = new Set([
      'green-cabbage',
      'carrots',
      'bell-peppers',
      'frozen-broccoli',
      'frozen-mixed-veg',
      'frozen-peas',
      'yellow-onions',
      'spinach',
    ]);
    const avoidVeg = new Set(['diced-tomatoes']);
    const veggies = pickFromPool(
      vegetables,
      2,
      seed,
      preferredVeg,
      avoidVeg
    );

    const preferredFlavours = new Set(['garlic', 'butter', 'lemons']);
    const avoidFlavours = new Set([
      'milk',
      'plain-yogurt',
      'sour-cream',
      'cheddar-cheese',
      'vegetable-broth',
    ]);
    const flav =
      pickFromPool(flavours, 1, seed, preferredFlavours, avoidFlavours)[0] ??
      null;

    const chosen = [protein, base, ...veggies, flav].filter(
      Boolean
    ) as KitchenIngredient[];

    if (chosen.length < 2 || (!protein && veggies.length === 0)) {
      return null;
    }

    const useSoonCount = chosen.filter((i) => i.useSoon).length;
    const isFriedRice =
      base?.staple.id === 'long-grain-rice' &&
      (protein?.staple.id === 'eggs' || hasId(chosen, 'eggs'));

    const titleParts = [
      ...veggies.map((v) => v.shortName),
      ...(protein ? [protein.shortName] : []),
    ].slice(0, 3);
    const prefix = useSoonCount > 0 ? 'Use-Soon' : '15-Minute';
    const title = isFriedRice
      ? `${prefix} ${formatNameList(titleParts)} Fried Rice`
      : base
      ? `${prefix} ${formatNameList(titleParts)} & ${base.shortName} Stir-Fry`
      : `${prefix} ${formatNameList(titleParts)} Stir-Fry`;

    const vegNames = formatNameList(veggies.map((v) => v.staple.name.toLowerCase()));
    const steps: string[] = [];

    if (base) {
      if (base.staple.id === 'long-grain-rice') {
        steps.push(
          'Cook your rice according to package directions (or use chilled leftover cooked rice so the grains fry cleanly).'
        );
      } else {
        steps.push(
          `Cook ${base.staple.name.toLowerCase()} in boiling water until just tender, drain well, and set aside.`
        );
      }
    } else {
      steps.push(
        'Warm 1 tbsp oil or butter in a wide skillet or wok over medium-high heat until shimmering.'
      );
    }

    if (protein) {
      if (protein.staple.id === 'eggs') {
        steps.push(
          'Scramble the eggs in a hot, lightly oiled skillet until just set with soft curds, then transfer to a plate.'
        );
      } else if (protein.staple.id === 'extra-firm-tofu') {
        steps.push(
          'Press and cube the tofu, then sear in a hot skillet for 5–6 minutes until golden on the edges.'
        );
      } else if (isPoultry(protein)) {
        steps.push(
          `Cut ${protein.staple.name.toLowerCase()} into bite-size strips and stir-fry for 6–7 minutes until no pink remains (74°C / 165°F internal temperature).`
        );
      } else if (isMeatOrPoultry(protein)) {
        steps.push(
          `Brown ${protein.staple.name.toLowerCase()} in the skillet for 5–6 minutes until fully cooked through (74°C / 165°F) with no pink remaining.`
        );
      } else {
        steps.push(
          `Drain and rinse ${protein.staple.name.toLowerCase()} well, then warm in the skillet for 2–3 minutes.`
        );
      }
    }

    if (veggies.length > 0) {
      steps.push(
        `Toss ${vegNames}${flav ? ` and ${flav.staple.name.toLowerCase()}` : ''} into the hot pan and stir-fry for 4–5 minutes until crisp-tender and bright.`
      );
    } else if (flav) {
      steps.push(
        `Stir in ${flav.staple.name.toLowerCase()} and a splash of water or soy sauce to coat evenly.`
      );
    }

    steps.push(
      base
        ? `Fold the ${base.shortName.toLowerCase()} and ${protein ? protein.shortName.toLowerCase() : 'vegetables'} back together for 2 minutes, taste, season with salt and pepper, and serve hot.`
        : 'Season to taste with salt, black pepper, or any pantry soy sauce/spice you have on hand and serve warm.'
    );

    const finalSteps = padCookingSteps(
      steps,
      'Wash, trim, and slice all ingredients into even bite-size pieces so they cook quickly over high heat.',
      'Let rest 1 minute off the heat before serving so the flavours settle.'
    );

    return {
      id: `kitchen-stirfry-${seed}`,
      templateId: 'stir-fry',
      templateName: '15-Minute Stir-Fry',
      title,
      prepMinutes: base ? 20 : 15,
      servings: 4,
      tags: [
        ...(isVegetarianMeal(chosen) ? (['Vegetarian'] as DietaryTag[]) : []),
        ...(isGlutenFreeMeal(chosen) ? (['Gluten-Free'] as DietaryTag[]) : []),
      ],
      ingredients: chosen,
      stapleIds: chosen.map((i) => i.staple.id),
      useSoonCount,
      steps: finalSteps,
    };
  }

  if (templateId === 'soup') {
    const preferredProteins = new Set([
      'red-lentils',
      'black-beans',
      'chickpeas',
      'chicken-thighs',
      'chicken-drumsticks',
      'chicken-breasts',
      'mild-sausages',
      'ground-beef',
    ]);
    const avoidProteins = new Set(['eggs']);
    const protein =
      pickFromPool(proteins, 1, seed + 1, preferredProteins, avoidProteins)[0] ??
      null;

    const preferredBases = new Set([
      'russet-potatoes',
      'spaghetti-pasta',
      'long-grain-rice',
    ]);
    const avoidBases = new Set(['flour-tortillas', 'corn-tortillas']);
    const base =
      pickFromPool(bases, 1, seed + 1, preferredBases, avoidBases)[0] ?? null;

    const preferredVeg = new Set([
      'carrots',
      'celery',
      'yellow-onions',
      'diced-tomatoes',
      'green-cabbage',
      'spinach',
      'frozen-mixed-veg',
      'frozen-corn',
      'frozen-peas',
    ]);
    const veggies = pickFromPool(vegetables, 3, seed + 1, preferredVeg);

    const preferredFlavours = new Set(['vegetable-broth', 'garlic', 'butter']);
    const avoidFlavours = new Set(['milk']);
    const broth = flavours.find((f) => f.staple.id === 'vegetable-broth') ?? null;
    const flav =
      pickFromPool(
        flavours,
        1,
        seed + 1,
        preferredFlavours,
        new Set([
          ...avoidFlavours,
          ...(broth ? [broth.staple.id] : []),
        ])
      )[0] ?? null;

    const chosen = [protein, base, ...veggies, broth, flav].filter(
      Boolean
    ) as KitchenIngredient[];

    if (chosen.length < 3 || veggies.length === 0) {
      return null;
    }

    const useSoonCount = chosen.filter((i) => i.useSoon).length;
    const nameTokens = [
      ...(protein ? [protein.shortName] : []),
      ...veggies.slice(0, 2).map((v) => v.shortName),
    ];
    const title = `${useSoonCount > 0 ? 'Use-Soon' : 'Cozy'} ${formatNameList(
      nameTokens
    )} Pantry Soup`;

    const vegNames = formatNameList(veggies.map((v) => v.staple.name.toLowerCase()));
    const steps: string[] = [];

    steps.push(
      `Dice ${vegNames}${flav ? ` and ${flav.staple.name.toLowerCase()}` : ''} into even spoon-sized pieces and sauté in a pot over medium heat for 5 minutes until fragrant.`
    );

    if (protein) {
      if (isMeatOrPoultry(protein)) {
        steps.push(
          `Add ${protein.staple.name.toLowerCase()} to the pot and sear for 5–6 minutes until browned on the outside.`
        );
      } else if (protein.staple.id === 'red-lentils') {
        steps.push(
          'Rinse the dried red lentils under cold water and stir them right into the sautéed vegetables.'
        );
      } else {
        steps.push(
          `Drain and rinse ${protein.staple.name.toLowerCase()} and stir into the pot.`
        );
      }
    }

    steps.push(
      broth
        ? `Pour in ${broth.staple.name.toLowerCase()} (plus 1–2 cups water if needed)${base ? ` and add ${base.staple.name.toLowerCase()}` : ''}, then bring to a gentle simmer.`
        : `Pour in 4 cups water (seasoned with salt and pantry herbs)${base ? ` and add ${base.staple.name.toLowerCase()}` : ''}, then bring to a gentle simmer.`
    );

    steps.push(
      isMeatOrPoultry(protein)
        ? `Cover partially and simmer for 18–22 minutes until vegetables are fork-tender and ${protein?.shortName.toLowerCase()} reaches a safe 74°C / 165°F inside.`
        : 'Cover partially and simmer for 15–20 minutes until any potatoes, pasta, rice, or lentils are tender.'
    );

    steps.push(
      'Taste the broth, adjust with salt and black pepper, and ladle warm into bowls.'
    );

    const finalSteps = padCookingSteps(
      steps,
      'Set a heavy pot over medium heat with 1 tbsp cooking oil or butter while prepping the vegetables.',
      'Let the soup stand 3 minutes before serving so it cools slightly to a comfortable temperature.'
    );

    return {
      id: `kitchen-soup-${seed}`,
      templateId: 'soup',
      templateName: 'Cozy Pantry Soup',
      title,
      prepMinutes: 25,
      servings: 4,
      tags: [
        ...(isVegetarianMeal(chosen) ? (['Vegetarian'] as DietaryTag[]) : []),
        ...(isGlutenFreeMeal(chosen) ? (['Gluten-Free'] as DietaryTag[]) : []),
        'Kid-Friendly',
      ],
      ingredients: chosen,
      stapleIds: chosen.map((i) => i.staple.id),
      useSoonCount,
      steps: finalSteps,
    };
  }

  if (templateId === 'sheet-pan') {
    const preferredProteins = new Set([
      'chicken-thighs',
      'chicken-drumsticks',
      'chicken-breasts',
      'mild-sausages',
      'extra-firm-tofu',
      'chickpeas',
    ]);
    const avoidProteins = new Set(['eggs', 'red-lentils', 'ground-beef']);
    const protein =
      pickFromPool(proteins, 1, seed + 2, preferredProteins, avoidProteins)[0] ??
      null;

    const preferredBases = new Set(['russet-potatoes']);
    const avoidBases = new Set([
      'spaghetti-pasta',
      'long-grain-rice',
      'flour-tortillas',
      'corn-tortillas',
    ]);
    const base =
      pickFromPool(bases, 1, seed + 2, preferredBases, avoidBases)[0] ?? null;

    const preferredVeg = new Set([
      'carrots',
      'green-cabbage',
      'bell-peppers',
      'yellow-onions',
      'frozen-broccoli',
    ]);
    const avoidVeg = new Set(['diced-tomatoes', 'spinach', 'frozen-peas']);
    const veggies = pickFromPool(
      vegetables,
      2,
      seed + 2,
      preferredVeg,
      avoidVeg
    );

    const preferredFlavours = new Set(['garlic', 'lemons', 'butter']);
    const avoidFlavours = new Set([
      'milk',
      'vegetable-broth',
      'plain-yogurt',
      'sour-cream',
    ]);
    const flav =
      pickFromPool(flavours, 1, seed + 2, preferredFlavours, avoidFlavours)[0] ??
      null;

    const chosen = [protein, base, ...veggies, flav].filter(
      Boolean
    ) as KitchenIngredient[];

    if (chosen.length < 3 || (!protein && !base)) {
      return null;
    }

    const useSoonCount = chosen.filter((i) => i.useSoon).length;
    const titleParts = [
      ...(protein ? [protein.shortName] : []),
      ...(base ? [base.shortName] : []),
      ...veggies.slice(0, 2).map((v) => v.shortName),
    ].slice(0, 3);
    const title = `Sheet-Pan ${formatNameList(titleParts)} Bake`;

    const roastVegNames = formatNameList(
      [...(base ? [base] : []), ...veggies].map((v) => v.staple.name.toLowerCase())
    );

    const steps: string[] = [
      'Preheat the oven to 400°F (205°C) and line a large baking sheet with foil or parchment for easy cleanup.',
      `Cut ${roastVegNames || 'your vegetables'} into even 1-inch pieces so everything roasts at the same speed.`,
      `Toss the vegetables${flav ? ` and ${flav.staple.name.toLowerCase()}` : ''} on the sheet pan with 1–2 tbsp oil or melted butter, salt, and pepper${protein ? `, leaving space for the ${protein.shortName.toLowerCase()}` : ''}.`,
      isMeatOrPoultry(protein)
        ? `Arrange ${protein?.staple.name.toLowerCase()} on the pan and roast 25–32 minutes, flipping halfway, until vegetables are caramelized and meat reaches 74°C / 165°F inside.`
        : protein
        ? `Add ${protein.staple.name.toLowerCase()} to the pan and roast 22–28 minutes, tossing once halfway, until golden at the edges and vegetables are tender.`
        : 'Roast for 25–30 minutes, tossing once halfway, until the edges are crisp and golden.',
    ];

    return {
      id: `kitchen-sheetpan-${seed}`,
      templateId: 'sheet-pan',
      templateName: 'Sheet-Pan Roast',
      title,
      prepMinutes: 35,
      servings: 4,
      tags: [
        ...(isVegetarianMeal(chosen) ? (['Vegetarian'] as DietaryTag[]) : []),
        ...(isGlutenFreeMeal(chosen) ? (['Gluten-Free'] as DietaryTag[]) : []),
        'Kid-Friendly',
      ],
      ingredients: chosen,
      stapleIds: chosen.map((i) => i.staple.id),
      useSoonCount,
      steps,
    };
  }

  if (templateId === 'scramble-hash') {
    const preferredProteins = new Set([
      'eggs',
      'mild-sausages',
      'ground-beef',
      'black-beans',
      'extra-firm-tofu',
    ]);
    const avoidProteins = new Set([
      'chicken-drumsticks',
      'red-lentils',
      'chicken-thighs',
    ]);
    const protein =
      pickFromPool(proteins, 1, seed + 3, preferredProteins, avoidProteins)[0] ??
      null;

    const preferredBases = new Set([
      'russet-potatoes',
      'flour-tortillas',
      'corn-tortillas',
    ]);
    const avoidBases = new Set(['spaghetti-pasta']);
    const base =
      pickFromPool(bases, 1, seed + 3, preferredBases, avoidBases)[0] ?? null;

    const preferredVeg = new Set([
      'yellow-onions',
      'bell-peppers',
      'spinach',
      'frozen-corn',
      'diced-tomatoes',
    ]);
    const avoidVeg = new Set(['green-cabbage']);
    const veggies = pickFromPool(
      vegetables,
      2,
      seed + 3,
      preferredVeg,
      avoidVeg
    );

    const preferredFlavours = new Set([
      'cheddar-cheese',
      'butter',
      'garlic',
      'sour-cream',
    ]);
    const flav =
      pickFromPool(flavours, 1, seed + 3, preferredFlavours)[0] ?? null;

    const chosen = [protein, base, ...veggies, flav].filter(
      Boolean
    ) as KitchenIngredient[];

    if (chosen.length < 2 || (!protein && !base)) {
      return null;
    }

    const useSoonCount = chosen.filter((i) => i.useSoon).length;
    const isTortillaWrap =
      base?.staple.id === 'flour-tortillas' ||
      base?.staple.id === 'corn-tortillas';
    const isEggDish = protein?.staple.id === 'eggs';

    const titleParts = [
      ...(protein ? [protein.shortName] : []),
      ...(!isTortillaWrap && base ? [base.shortName] : []),
      ...veggies.slice(0, 2).map((v) => v.shortName),
    ].slice(0, 3);

    const title = isTortillaWrap
      ? `Quick ${formatNameList(titleParts)} Skillet Tacos`
      : isEggDish
      ? `Quick ${formatNameList(titleParts)} Scramble`
      : `Quick ${formatNameList(titleParts)} Hash`;

    const steps: string[] = [];
    if (base && base.staple.id === 'russet-potatoes') {
      steps.push(
        'Dice the potatoes into small 1/2-inch cubes and cook in a lightly oiled or buttered skillet over medium heat for 10 minutes until tender and lightly browned.'
      );
    } else {
      steps.push(
        'Warm 1 tbsp butter or cooking oil in a medium non-stick skillet over medium heat.'
      );
    }

    if (veggies.length > 0) {
      steps.push(
        `Stir in ${formatNameList(
          veggies.map((v) => v.staple.name.toLowerCase())
        )} and sauté 4–5 minutes until softened.`
      );
    }

    if (protein) {
      if (protein.staple.id === 'eggs') {
        steps.push(
          'Whisk the eggs with a pinch of salt and pepper, pour into the skillet, and stir gently for 2–3 minutes until cooked through and softly set (no runny whites).'
        );
      } else if (isMeatOrPoultry(protein)) {
        steps.push(
          `Cook ${protein.staple.name.toLowerCase()} in the skillet for 6–7 minutes, breaking it apart, until browned and cooked through to 74°C / 165°F.`
        );
      } else {
        steps.push(
          `Fold in ${protein.staple.name.toLowerCase()} and heat through for 3–4 minutes.`
        );
      }
    }

    steps.push(
      isTortillaWrap
        ? `Warm the ${base?.staple.name.toLowerCase()} in a dry pan, spoon the skillet filling inside${flav ? `, top with ${flav.staple.name.toLowerCase()}` : ''}, and serve immediately.`
        : `${flav ? `Top with ${flav.staple.name.toLowerCase()}, ` : ''}season to taste with salt and black pepper, and serve straight from the skillet.`
    );

    const finalSteps = padCookingSteps(
      steps,
      'Prep and chop all vegetables and toppings ahead so everything goes into the pan at the right pace.',
      'Serve warm right away while the skillet mixture is hot.'
    );

    return {
      id: `kitchen-scramble-${seed}`,
      templateId: 'scramble-hash',
      templateName: 'Quick Scramble / Hash',
      title,
      prepMinutes: base?.staple.id === 'russet-potatoes' ? 20 : 15,
      servings: 3,
      tags: [
        ...(isVegetarianMeal(chosen) ? (['Vegetarian'] as DietaryTag[]) : []),
        ...(isGlutenFreeMeal(chosen) ? (['Gluten-Free'] as DietaryTag[]) : []),
        'Kid-Friendly',
      ],
      ingredients: chosen,
      stapleIds: chosen.map((i) => i.staple.id),
      useSoonCount,
      steps: finalSteps,
    };
  }

  // Default: 'skillet' ('One-Pan Skillet')
  const preferredProteins = new Set(
    proteins
      .filter((p) => !alreadyFeaturedIds.has(p.staple.id))
      .map((p) => p.staple.id)
  );
  const protein =
    pickFromPool(proteins, 1, seed, preferredProteins)[0] ?? null;
  const preferredBases = new Set([
    'spaghetti-pasta',
    'long-grain-rice',
    'russet-potatoes',
    'flour-tortillas',
    'corn-tortillas',
  ]);
  const base = pickFromPool(bases, 1, seed, preferredBases)[0] ?? null;
  const veggies = pickFromPool(vegetables, 2, seed);
  const preferredFlavours = new Set([
    'garlic',
    'cheddar-cheese',
    'butter',
    'vegetable-broth',
    'sour-cream',
  ]);
  const flav =
    pickFromPool(flavours, 1, seed, preferredFlavours)[0] ?? null;

  const chosen = [protein, base, ...veggies, flav].filter(
    Boolean
  ) as KitchenIngredient[];

  if (chosen.length < 2) {
    return null;
  }

  const useSoonCount = chosen.filter((i) => i.useSoon).length;
  const titleParts = [
    ...(protein ? [protein.shortName] : []),
    ...veggies.slice(0, 1).map((v) => v.shortName),
    ...(base ? [base.shortName] : []),
  ].slice(0, 3);
  const title = `One-Pan ${formatNameList(
    titleParts.length > 0 ? titleParts : chosen.map((c) => c.shortName).slice(0, 2)
  )} Skillet`;

  const steps: string[] = [];
  if (protein) {
    if (isMeatOrPoultry(protein)) {
      steps.push(
        `Sear ${protein.staple.name.toLowerCase()} in a large skillet over medium-high heat for 6–7 minutes until browned and cooked to 74°C / 165°F (no pink remaining).`
      );
    } else if (protein.staple.id === 'eggs') {
      steps.push(
        'Heat 1 tbsp oil or butter in a skillet over medium heat and prepare the rest of the filling first before gently folding in the eggs at the end.'
      );
    } else {
      steps.push(
        `Warm 1 tbsp oil or butter in a large skillet over medium heat and add ${protein.staple.name.toLowerCase()} for 3–4 minutes.`
      );
    }
  } else {
    steps.push(
      'Warm 1 tbsp oil or butter in a large deep skillet over medium heat.'
    );
  }

  if (veggies.length > 0) {
    steps.push(
      `Add ${formatNameList(
        veggies.map((v) => v.staple.name.toLowerCase())
      )}${flav && flav.staple.id === 'garlic' ? ' and garlic' : ''} to the skillet and cook 5 minutes until softened.`
    );
  }

  if (base) {
    if (base.staple.id === 'spaghetti-pasta' || base.staple.id === 'long-grain-rice') {
      steps.push(
        `Cook ${base.staple.name.toLowerCase()} separately until tender (or stir cooked ${base.shortName.toLowerCase()} straight into the skillet with a splash of cooking water).`
      );
    } else if (base.staple.id === 'russet-potatoes') {
      steps.push(
        'Add finely diced potatoes with 1/4 cup water, cover, and cook 10–12 minutes until fork-tender.'
      );
    } else {
      steps.push(
        `Serve the skillet mixture with warmed ${base.staple.name.toLowerCase()} on the side or folded inside.`
      );
    }
  } else {
    steps.push(
      'Pour in 1/4 cup water or broth to deglaze the pan and let simmer 2–3 minutes so all flavours come together.'
    );
  }

  steps.push(
    `${flav && flav.staple.id !== 'garlic' ? `Finish with ${flav.staple.name.toLowerCase()}, ` : ''}season to taste with salt and black pepper, and serve hot.`
  );

  const finalSteps = padCookingSteps(
    steps,
    'Chop and measure all owned ingredients before heating the pan so dinner comes together smoothly in one skillet.',
    'Rest for 2 minutes before plating and serve warm.'
  );

  return {
    id: `kitchen-skillet-${seed}`,
    templateId: 'skillet',
    templateName: 'One-Pan Skillet',
    title,
    prepMinutes: 25,
    servings: 4,
    tags: [
      ...(isVegetarianMeal(chosen) ? (['Vegetarian'] as DietaryTag[]) : []),
      ...(isGlutenFreeMeal(chosen) ? (['Gluten-Free'] as DietaryTag[]) : []),
      'Kid-Friendly',
    ],
    ingredients: chosen,
    stapleIds: chosen.map((i) => i.staple.id),
    useSoonCount,
    steps: finalSteps,
  };
}

export function generateKitchenMeals(
  state: AppState,
  shuffleSeed = 0
): {
  inventory: KitchenInventoryByRole;
  meals: GeneratedKitchenMeal[];
} {
  const inventory = getKitchenInventoryByRole(state);
  if (inventory.totalOwnedFood < 2) {
    return { inventory, meals: [] };
  }

  const templateOrder: CookingTemplateId[] = [
    'stir-fry',
    'skillet',
    'soup',
    'sheet-pan',
    'scramble-hash',
  ];

  // Rotate template priority gently on shuffle so users get fresh combos
  const rotatedTemplates = templateOrder.map(
    (_, idx) => templateOrder[(idx + shuffleSeed) % templateOrder.length]
  );

  const candidates: GeneratedKitchenMeal[] = [];
  const featuredIds = new Set<string>();

  for (const templateId of rotatedTemplates) {
    const meal = buildTemplateMeal(
      templateId,
      inventory,
      shuffleSeed,
      featuredIds
    );
    if (!meal) continue;
    // Avoid near-duplicate titles
    if (candidates.some((c) => c.title === meal.title)) continue;
    candidates.push(meal);
    for (const ing of meal.ingredients) {
      if (ing.role === 'protein') featuredIds.add(ing.staple.id);
    }
  }

  // Sort primarily by Use Soon items consumed + ingredient richness (max 3 meals)
  const meals = [...candidates]
    .sort((a, b) => {
      if (b.useSoonCount !== a.useSoonCount) {
        return b.useSoonCount - a.useSoonCount;
      }
      return b.ingredients.length - a.ingredients.length;
    })
    .slice(0, 3);

  return { inventory, meals };
}
