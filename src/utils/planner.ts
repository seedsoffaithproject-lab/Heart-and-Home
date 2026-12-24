import dealsData from '../data/deals.json';
import recipesData from '../data/recipes.json';
import staplesData from '../data/staples.json';
import type {
  Aisle,
  AppState,
  BasketSummary,
  Deal,
  DietaryTag,
  GroceryListItem,
  PantryEntry,
  PlannedDinner,
  Recipe,
  RestockCycle,
  Staple,
  StoreBanner,
  StorePriceComparison,
} from '../types';

export const STAPLES: Staple[] = staplesData as Staple[];
export const DEALS: Deal[] = dealsData as Deal[];
export const RECIPES: Recipe[] = recipesData as Recipe[];

export const FOOD_AISLES: Aisle[] = [
  'Produce',
  'Meat',
  'Dairy',
  'Dry Goods',
  'Frozen',
  'Cooking Supplies',
  'Sauces',
];

export const HOUSEHOLD_AISLES: Aisle[] = [
  'Cleaning & Laundry',
  'Toiletries & Paper',
  'Household & Pet',
];

export const AISLE_ORDER: Aisle[] = [...FOOD_AISLES, ...HOUSEHOLD_AISLES];

export function isHouseholdAisle(aisle: Aisle): boolean {
  return HOUSEHOLD_AISLES.includes(aisle);
}

export const ONTARIO_HST_RATE = 0.13;

export const RESTOCK_CYCLE_OPTIONS: Array<{
  value: RestockCycle;
  shortLabel: string;
  label: string;
  days: number | null;
}> = [
  { value: 'weekly', shortLabel: 'Weekly', label: 'Weekly (7d)', days: 7 },
  { value: 'biweekly', shortLabel: '2 Wks', label: 'Every 2 weeks (14d)', days: 14 },
  { value: 'monthly', shortLabel: 'Monthly', label: 'Monthly (30d)', days: 30 },
  { value: 'six_weeks', shortLabel: '6 Wks', label: 'Every 6 weeks (42d)', days: 42 },
  { value: 'as_needed', shortLabel: 'Manual', label: 'Manual', days: null },
];

export const stapleMap: Record<string, Staple> = Object.fromEntries(
  STAPLES.map((s) => [s.id, s])
);

export function getAllRecipes(
  state?: Pick<AppState, 'customRecipes'>
): Recipe[] {
  return [...(state?.customRecipes ?? []), ...RECIPES];
}

export function getAllStaplesMap(
  state?: Pick<AppState, 'customStaples'>
): Record<string, Staple> {
  if (!state?.customStaples || state.customStaples.length === 0) {
    return stapleMap;
  }
  return {
    ...stapleMap,
    ...Object.fromEntries(state.customStaples.map((s) => [s.id, s])),
  };
}

export function getVisibleStaples(
  state?: Pick<AppState, 'customStaples' | 'hiddenStapleIds'>
): Staple[] {
  const hiddenSet = new Set(state?.hiddenStapleIds ?? []);
  return [...(state?.customStaples ?? []), ...STAPLES].filter(
    (s) => !hiddenSet.has(s.id)
  );
}

const WHOLE_PRODUCE_FINISH_COPY: Record<string, string> = {
  'yellow-onions': 'Finishes your 3 lb bag of onions',
  carrots: 'Finishes your 2 lb bag of carrots',
  celery: 'Finishes your bunch of celery',
  'green-cabbage': 'Finishes your head of cabbage',
  'russet-potatoes': 'Finishes your 5 lb bag of potatoes',
};

const RECIPE_UNIT_LABELS: Record<string, [string, string]> = {
  'yellow-onions': ['1 onion', 'onions'],
  carrots: ['2 carrots', 'carrots'],
  celery: ['2 stalks celery', 'celery portions'],
  'green-cabbage': ['1/2 head cabbage', 'cabbage portions'],
  'russet-potatoes': ['3 potatoes', 'potato batches'],
  garlic: ['3 cloves garlic', 'garlic uses'],
  spinach: ['1 handful spinach', 'spinach portions'],
  'bell-peppers': ['2 bell peppers', 'pepper portions'],
  lemons: ['1 lemon', 'lemons'],
  'extra-firm-tofu': ['1 block tofu', 'blocks tofu'],
  eggs: ['6 eggs', 'egg batches'],
  milk: ['1/4 cup milk', 'milk uses'],
  butter: ['2 tbsp butter', 'butter uses'],
  'cheddar-cheese': ['1 cup shredded cheddar', 'cheddar portions'],
  'plain-yogurt': ['1/2 cup yogurt', 'yogurt portions'],
  'sour-cream': ['1/2 cup sour cream', 'sour cream portions'],
  'chicken-thighs': ['1 pack chicken thighs', 'packs chicken thighs'],
  'chicken-drumsticks': ['1 pack drumsticks', 'packs drumsticks'],
  'ground-beef': ['1 pack ground beef', 'packs ground beef'],
  'chicken-breasts': ['1 pack chicken breasts', 'packs chicken breasts'],
  'mild-sausages': ['1 pack sausages', 'packs sausages'],
  'long-grain-rice': ['1.5 cups rice', 'rice batches'],
  'spaghetti-pasta': ['1/2 pack spaghetti', 'spaghetti batches'],
  'black-beans': ['1 can black beans', 'cans black beans'],
  chickpeas: ['1 can chickpeas', 'cans chickpeas'],
  'red-lentils': ['1 cup red lentils', 'lentil batches'],
  'diced-tomatoes': ['1 can diced tomatoes', 'cans diced tomatoes'],
  'vegetable-broth': ['1 carton broth', 'cartons broth'],
  'flour-tortillas': ['4 flour tortillas', 'tortilla batches'],
  'corn-tortillas': ['8 corn tortillas', 'tortilla batches'],
  'tortilla-chips': ['2 cups tortilla chips', 'tortilla chip portions'],
  'frozen-peas': ['1.5 cups frozen peas', 'pea portions'],
  'frozen-mixed-veg': ['2 cups frozen mixed veg', 'mixed veg portions'],
  'frozen-corn': ['1.5 cups frozen corn', 'corn portions'],
  'frozen-broccoli': ['3 cups frozen broccoli', 'broccoli portions'],
};

export function formatMergedUnit(stapleId: string, count: number): string {
  const pair = RECIPE_UNIT_LABELS[stapleId];
  if (!pair) {
    return count === 1 ? '1 portion' : `${count} portions`;
  }
  if (count === 1) return pair[0];
  // Special case for carrots (2 per recipe) and garlic (3 cloves per recipe)
  if (stapleId === 'carrots') return `${count * 2} carrots`;
  if (stapleId === 'garlic') return `${count * 3} cloves garlic`;
  if (stapleId === 'yellow-onions') return `${count} onions`;
  if (stapleId === 'lemons') return `${count} lemons`;
  return `${count} ${pair[1]}`;
}

export function isRegionalOrLiveDeal(deal: Deal): boolean {
  return deal.source === 'live' || deal.id.startsWith('est-gemini-');
}

export function getActiveDeals(
  state?: Pick<AppState, 'cachedLiveDeals'>
): Deal[] {
  const cached = state?.cachedLiveDeals;
  if (!cached || cached.length === 0) {
    return DEALS;
  }

  const merged: Deal[] = [];
  const seenKeys = new Set<string>();

  for (const deal of cached) {
    const storeKey = (deal.storeDisplayName ?? deal.banner).toLowerCase();
    const key = `${deal.stapleId}::${storeKey}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    merged.push({
      ...deal,
      source: deal.source ?? 'live',
    });
  }

  for (const baseDeal of DEALS) {
    const storeKey = baseDeal.banner.toLowerCase();
    const key = `${baseDeal.stapleId}::${storeKey}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      merged.push({
        ...baseDeal,
        source: baseDeal.source ?? 'estimate',
      });
    }
  }

  return merged;
}

export const STORE_FLYER_URLS: Record<StoreBanner, string> = {
  'No Frills': 'https://www.nofrills.ca/print-flyer',
  FreshCo: 'https://freshco.com/flyer/',
  'Food Basics': 'https://www.foodbasics.ca/flyer',
  Walmart: 'https://www.walmart.ca/en/flyer',
  'Giant Tiger': 'https://www.gianttiger.com/pages/flyer',
  'Shoppers Drug Mart': 'https://www.shoppersdrugmart.ca/en/flyer',
  Sobeys: 'https://www.sobeys.com/en/flyer/',
  Zehrs: 'https://www.zehrs.ca/print-flyer',
};

export function getFlippLiveFlyersUrl(postalCode?: string): string {
  const cleaned = (postalCode ?? '').trim().replace(/\s+/g, '') || 'M5V2T6';
  return `https://flipp.com/flyers?postal_code=${encodeURIComponent(cleaned)}`;
}

export function getFlippBannerSearchUrl(
  banner: StoreBanner,
  postalCode?: string
): string {
  const params = new URLSearchParams({ q: banner });
  if (postalCode && postalCode.trim()) {
    params.set('postal_code', postalCode.trim().replace(/\s+/g, ''));
  }
  return `https://flipp.com/en-ca/search?${params.toString()}`;
}

export function getDealFlyerUrl(deal: Deal): string {
  if (deal.flyerUrl && /^https?:\/\//i.test(deal.flyerUrl)) {
    return deal.flyerUrl;
  }
  return STORE_FLYER_URLS[deal.banner];
}

export function getDealsForStaple(
  stapleId: string,
  deals: Deal[] = DEALS
): Deal[] {
  return deals.filter((d) => d.stapleId === stapleId);
}

export function getRegularPriceEstimate(
  stapleId: string,
  deals: Deal[] = DEALS
): number {
  const matching = getDealsForStaple(stapleId, deals);
  if (matching.length === 0) return 3.49;
  const sum = matching.reduce((acc, d) => acc + d.regularPrice, 0);
  return Number((sum / matching.length).toFixed(2));
}

export function getHomeStoreDeal(
  stapleId: string,
  homeStore: StoreBanner,
  deals: Deal[] = DEALS
): Deal | null {
  return (
    deals.find(
      (d) =>
        d.stapleId === stapleId &&
        (d.storeDisplayName === homeStore ||
          (!d.storeDisplayName && d.banner === homeStore))
    ) ??
    deals.find((d) => d.stapleId === stapleId && d.banner === homeStore) ??
    null
  );
}

export function getBestPriceMatchDeal(
  stapleId: string,
  homeStore: StoreBanner,
  acceptedBanners: StoreBanner[],
  deals: Deal[] = DEALS
): Deal | null {
  const homeDeal = getHomeStoreDeal(stapleId, homeStore, deals);
  if (!homeDeal) return null;

  const candidates = deals.filter(
    (d) =>
      d.stapleId === stapleId &&
      d.banner !== homeStore &&
      acceptedBanners.includes(d.banner) &&
      d.brandName === homeDeal.brandName &&
      d.exactSizeWeight === homeDeal.exactSizeWeight &&
      d.salePrice < homeDeal.salePrice
  );

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.salePrice - b.salePrice);
  return candidates[0];
}

export function getCheapestDealForStaple(
  stapleId: string,
  deals: Deal[] = DEALS
): Deal | null {
  const matching = getDealsForStaple(stapleId, deals);
  if (matching.length === 0) return null;
  return [...matching].sort((a, b) => a.salePrice - b.salePrice)[0];
}

export function getStapleEstimatedCost(
  stapleId: string,
  homeStore: StoreBanner,
  acceptedBanners: StoreBanner[],
  deals: Deal[] = DEALS
): number {
  const homeDeal = getHomeStoreDeal(stapleId, homeStore, deals);
  const priceMatch = getBestPriceMatchDeal(
    stapleId,
    homeStore,
    acceptedBanners,
    deals
  );
  if (priceMatch) return priceMatch.salePrice;
  if (homeDeal) return homeDeal.salePrice;
  return getRegularPriceEstimate(stapleId, deals);
}

export function getStoreComparisonForStaple(
  stapleId: string,
  deals: Deal[] = DEALS
): StorePriceComparison | null {
  const matching = getDealsForStaple(stapleId, deals);
  if (matching.length === 0) return null;
  const sorted = [...matching].sort((a, b) => a.salePrice - b.salePrice);
  const cheapest = sorted[0];
  return {
    cheapestBanner: cheapest.banner,
    cheapestStoreDisplayName: cheapest.storeDisplayName ?? cheapest.banner,
    cheapestPrice: cheapest.salePrice,
    unitSize: cheapest.exactSizeWeight,
    dealCount: sorted.length,
    offers: sorted.map((d) => ({
      banner: d.banner,
      storeDisplayName: d.storeDisplayName ?? d.banner,
      brandName: d.brandName,
      exactSizeWeight: d.exactSizeWeight,
      regularPrice: d.regularPrice,
      salePrice: d.salePrice,
      source: d.source,
    })),
  };
}

export function getEffectiveRestockCycle(
  staple: Staple,
  entry?: PantryEntry
): RestockCycle {
  return entry?.restockCycle ?? staple.restockCycle ?? 'as_needed';
}

function getDaysElapsedSince(dateStr?: string): number | null {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  const bought = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.floor((today.getTime() - bought.getTime()) / (1000 * 60 * 60 * 24)));
}

export function getDaysUntilRestock(
  staple: Staple,
  entry?: PantryEntry
): number | null {
  const cycle = getEffectiveRestockCycle(staple, entry);
  const option = RESTOCK_CYCLE_OPTIONS.find((o) => o.value === cycle);
  if (!option || option.days === null) return null;
  if (!entry?.lastPurchasedDate) {
    // If not currently owned and no purchase date recorded, only due if user marks it or tracks it
    return entry?.haveIt === false ? 0 : null;
  }
  const elapsed = getDaysElapsedSince(entry.lastPurchasedDate);
  if (elapsed === null) return null;
  return option.days - elapsed;
}

export function isRestockDueWithinDays(
  staple: Staple,
  entry?: PantryEntry,
  thresholdDays = 3
): boolean {
  const daysLeft = getDaysUntilRestock(staple, entry);
  if (daysLeft === null) return false;
  return daysLeft <= thresholdDays;
}

export function getStockUpDeal(
  staple: Staple,
  entry: PantryEntry | undefined,
  deals: Deal[] = DEALS
): Deal | null {
  const cycle = getEffectiveRestockCycle(staple, entry);
  if (cycle !== 'monthly' && cycle !== 'six_weeks') return null;
  const cheapest = getCheapestDealForStaple(staple.id, deals);
  if (!cheapest) return null;
  return cheapest.salePrice < cheapest.regularPrice ? cheapest : null;
}

export interface DietaryRestrictionOption {
  id: string;
  label: string;
  excludedStapleIds: string[];
  excludedKeywords: string[];
}

export const DIETARY_RESTRICTION_OPTIONS: DietaryRestrictionOption[] = [
  {
    id: 'dairy-free',
    label: 'Dairy-Free',
    excludedStapleIds: [
      'milk',
      'butter',
      'cheddar-cheese',
      'plain-yogurt',
      'sour-cream',
    ],
    excludedKeywords: [
      'dairy',
      'milk',
      'butter',
      'cheese',
      'cheddar',
      'yogurt',
      'sour cream',
      'cream',
      'mozzarella',
      'parmesan',
    ],
  },
  {
    id: 'egg-free',
    label: 'Egg-Free',
    excludedStapleIds: ['eggs'],
    excludedKeywords: ['egg', 'eggs', 'frittata', 'mayo', 'mayonnaise'],
  },
  {
    id: 'soy-free',
    label: 'Soy-Free',
    excludedStapleIds: ['extra-firm-tofu'],
    excludedKeywords: ['soy', 'tofu', 'edamame', 'tempeh', 'soy sauce'],
  },
  {
    id: 'pork-free',
    label: 'Pork-Free',
    excludedStapleIds: ['mild-sausages'],
    excludedKeywords: [
      'pork',
      'bacon',
      'ham',
      'sausage',
      'sausages',
      'prosciutto',
      'pancetta',
      'pepperoni',
      'chorizo',
    ],
  },
  {
    id: 'beef-free',
    label: 'Beef-Free',
    excludedStapleIds: ['ground-beef'],
    excludedKeywords: ['beef', 'steak', 'brisket'],
  },
  {
    id: 'chicken-free',
    label: 'Chicken-Free',
    excludedStapleIds: [
      'chicken-thighs',
      'chicken-drumsticks',
      'chicken-breasts',
    ],
    excludedKeywords: ['chicken', 'drumstick', 'poultry'],
  },
  {
    id: 'wheat-gluten-free',
    label: 'Wheat / Gluten-Free',
    excludedStapleIds: ['spaghetti-pasta', 'flour-tortillas', 'mild-sausages'],
    excludedKeywords: [
      'wheat',
      'gluten',
      'flour',
      'pasta',
      'spaghetti',
      'noodle',
      'bread',
      'bun',
      'breadcrumbs',
    ],
  },
  {
    id: 'legume-free',
    label: 'Bean & Lentil-Free',
    excludedStapleIds: ['black-beans', 'chickpeas', 'red-lentils'],
    excludedKeywords: ['bean', 'beans', 'chickpea', 'chickpeas', 'lentil', 'lentils'],
  },
  {
    id: 'nightshade-free',
    label: 'Nightshade-Free',
    excludedStapleIds: ['diced-tomatoes', 'bell-peppers', 'russet-potatoes'],
    excludedKeywords: ['tomato', 'tomatoes', 'pepper', 'peppers', 'potato', 'potatoes', 'eggplant'],
  },
];

function containsKeyword(texts: string[], keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordRegex = new RegExp(`\\b${escaped}s?\\b`, 'i');
  return texts.some((text) => wordRegex.test(text));
}

export function isRecipeAllowedByRestrictions(
  recipe: Recipe,
  state: Pick<
    AppState,
    'dietaryRestrictions' | 'avoidIngredients' | 'customStaples'
  >
): boolean {
  const restrictions = state.dietaryRestrictions ?? [];
  const avoided = (state.avoidIngredients ?? [])
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (restrictions.length === 0 && avoided.length === 0) {
    return true;
  }

  const allStaplesMap = getAllStaplesMap(state);
  const searchable = [
    recipe.title.toLowerCase(),
    ...recipe.stapleIds.map((id) =>
      (allStaplesMap[id]?.name ?? id).toLowerCase()
    ),
    ...(recipe.customIngredients ?? []).map((ing) => ing.toLowerCase()),
  ];

  if (restrictions.length > 0) {
    const blockedStapleIds = new Set<string>();
    const blockedKeywords: string[] = [];

    for (const rId of restrictions) {
      const opt = DIETARY_RESTRICTION_OPTIONS.find((o) => o.id === rId);
      if (opt) {
        for (const sId of opt.excludedStapleIds) {
          blockedStapleIds.add(sId);
        }
        blockedKeywords.push(...opt.excludedKeywords);
      }
    }

    if (recipe.stapleIds.some((id) => blockedStapleIds.has(id))) {
      return false;
    }
    if (blockedKeywords.some((kw) => containsKeyword(searchable, kw))) {
      return false;
    }
    if (
      restrictions.includes('wheat-gluten-free') &&
      !recipe.isCustom &&
      !recipe.tags.includes('Gluten-Free')
    ) {
      return false;
    }
  }

  if (avoided.length > 0) {
    for (const term of avoided) {
      if (searchable.some((text) => text.includes(term))) {
        return false;
      }
      // Also match restriction category synonyms if user typed e.g. "pork", "dairy", "gluten"
      for (const opt of DIETARY_RESTRICTION_OPTIONS) {
        if (opt.excludedKeywords.includes(term)) {
          if (recipe.stapleIds.some((id) => opt.excludedStapleIds.includes(id))) {
            return false;
          }
          if (opt.excludedKeywords.some((kw) => containsKeyword(searchable, kw))) {
            return false;
          }
        }
      }
    }
  }

  return true;
}

export function filterRecipesByDiet(
  recipes: Recipe[],
  dietaryFilters: DietaryTag[]
): Recipe[] {
  if (dietaryFilters.length === 0) return recipes;
  return recipes.filter((r) =>
    dietaryFilters.every((tag) => r.tags.includes(tag))
  );
}

function getRecipeMetrics(recipe: Recipe, state: AppState) {
  const activeDeals = getActiveDeals(state);
  let useSoonCount = 0;
  let haveCount = 0;
  let saleCount = 0;
  let liveSaleCount = 0;
  let unownedCost = 0;

  let overItemCapPenalty = 0;

  for (const stapleId of recipe.stapleIds) {
    const p = state.pantry[stapleId];
    const hasLiveDeal = activeDeals.some(
      (d) => d.stapleId === stapleId && isRegionalOrLiveDeal(d)
    );
    const homeDeal = getHomeStoreDeal(stapleId, state.homeStore, activeDeals);

    if (hasLiveDeal) {
      liveSaleCount++;
      saleCount++;
    } else if (homeDeal) {
      saleCount++;
    }

    if (p?.haveIt) {
      haveCount++;
      if (p.useSoon) useSoonCount++;
    } else {
      const cheapestLive = hasLiveDeal
        ? getCheapestDealForStaple(
            stapleId,
            activeDeals.filter((d) => isRegionalOrLiveDeal(d))
          )
        : null;
      const itemCost = cheapestLive
        ? cheapestLive.salePrice
        : getStapleEstimatedCost(
            stapleId,
            state.homeStore,
            state.acceptedBannersByStore[state.homeStore] ?? [],
            activeDeals
          );
      unownedCost += itemCost;
      if (state.itemPriceCapActive && itemCost > state.itemPriceCap) {
        overItemCapPenalty += 240;
      }
    }
  }

  // Scoring rule: prioritize live flyer discounts + >= 2 "Use soon" pantry items + home store deals
  const meetsTwoUseSoon = useSoonCount >= 2 ? 1000 : 0;
  const score =
    meetsTwoUseSoon +
    liveSaleCount * 115 +
    useSoonCount * 180 +
    saleCount * 35 +
    haveCount * 22 -
    unownedCost * 2 -
    overItemCapPenalty;

  return { useSoonCount, haveCount, saleCount, liveSaleCount, unownedCost, score };
}

function isBudgetFallbackRecipe(recipe: Recipe): boolean {
  const hasMeat = recipe.stapleIds.some(
    (id) => stapleMap[id]?.aisle === 'Meat'
  );
  if (hasMeat) return false;
  return recipe.stapleIds.some((id) =>
    [
      'black-beans',
      'chickpeas',
      'red-lentils',
      'eggs',
      'long-grain-rice',
      'frozen-peas',
      'frozen-mixed-veg',
      'frozen-corn',
      'frozen-broccoli',
    ].includes(id)
  );
}

function getMeatProduceCost(recipe: Recipe, state: AppState): number {
  const accepted = state.acceptedBannersByStore[state.homeStore] ?? [];
  const activeDeals = getActiveDeals(state);
  let total = 0;
  for (const id of recipe.stapleIds) {
    if (state.pantry[id]?.haveIt) continue;
    const aisle = stapleMap[id]?.aisle;
    if (aisle === 'Meat' || aisle === 'Produce') {
      total += getStapleEstimatedCost(id, state.homeStore, accepted, activeDeals);
    }
  }
  return total;
}

export function buildMealPlan(state: AppState): {
  dinners: PlannedDinner[];
  budgetSwapsApplied: number;
  lowestPossibleReached: boolean;
} {
  const isFullUnlocked = state.demoTrialUnlocked && !state.pausedForTightWeek;
  const targetCount = state.useLeftoversNight ? 4 : 5;
  const eligible = filterRecipesByDiet(
    getAllRecipes(state),
    state.dietaryFilters
  ).filter((r) => isRecipeAllowedByRestrictions(r, state));

  const scored = eligible
    .map((recipe) => ({
      recipe,
      ...getRecipeMetrics(recipe, state),
    }))
    .sort((a, b) => b.score - a.score);

  const chosen: Recipe[] = [];
  const chosenIds = new Set<string>();

  const allRecipesList = getAllRecipes(state);

  // Respect swapped overrides first (explicit user picks or custom recipes)
  for (let i = 0; i < targetCount; i++) {
    const overrideId = state.swappedRecipeIds[i];
    if (overrideId) {
      const found = allRecipesList.find((r) => r.id === overrideId);
      if (found) {
        chosen[i] = found;
        chosenIds.add(found.id);
      }
    }
  }

  // Fill slots greedily using scoring + leftover-package solver
  const openWholePackagesNeeded = (): string[] => {
    const needed: string[] = [];
    for (const rec of chosen) {
      if (!rec) continue;
      for (const sId of rec.stapleIds) {
        const st = stapleMap[sId];
        if (st?.isWholePackageProduce && !state.pantry[sId]?.haveIt) {
          if (!needed.includes(sId)) needed.push(sId);
        }
      }
    }
    return needed;
  };

  for (let i = 0; i < targetCount; i++) {
    if (chosen[i]) continue;

    // Check if an already chosen dinner buys a whole-package produce item that doesn't yet have a partner finishing it
    const neededWholeIds = openWholePackagesNeeded();
    let partnerCandidate: Recipe | null = null;

    for (const wholeId of neededWholeIds) {
      const alreadyFinished = chosen.some(
        (r) => r && r.leftoverPartnerStapleId === wholeId
      );
      if (!alreadyFinished) {
        const match = scored.find(
          (item) =>
            !chosenIds.has(item.recipe.id) &&
            item.recipe.leftoverPartnerStapleId === wholeId
        );
        if (match) {
          partnerCandidate = match.recipe;
          break;
        }
      }
    }

    if (partnerCandidate) {
      chosen[i] = partnerCandidate;
      chosenIds.add(partnerCandidate.id);
    } else {
      const nextBest = scored.find((item) => !chosenIds.has(item.recipe.id));
      if (nextBest) {
        chosen[i] = nextBest.recipe;
        chosenIds.add(nextBest.recipe.id);
      }
    }
  }

  const compactChosen = chosen.filter(Boolean);

  // Track which dinners are budget-swapped when Hard Week budget cap is active
  const budgetSwappedIds = new Set<string>();
  let budgetSwapsApplied = 0;
  let lowestPossibleReached = false;

  if (state.budgetCapActive) {
    let working = [...compactChosen];
    let guard = 0;
    while (guard < 6) {
      guard++;
      const summary = computeBasketSummary(
        isFullUnlocked ? working : working.slice(0, 2),
        state
      );
      const effectiveTotal = summary.priceMatchTotal;
      if (effectiveTotal <= state.budgetCap) {
        break;
      }

      // Find priciest meat or produce dinner in working plan
      const meatOrProduceCandidates = working
        .map((r, idx) => ({
          recipe: r,
          idx,
          cost: getMeatProduceCost(r, state),
          hasMeatOrProduce: r.stapleIds.some((id) => {
            const aisle = stapleMap[id]?.aisle;
            return (
              !state.pantry[id]?.haveIt &&
              (aisle === 'Meat' || aisle === 'Produce')
            );
          }),
        }))
        .filter((x) => x.hasMeatOrProduce && !budgetSwappedIds.has(x.recipe.id))
        .sort((a, b) => b.cost - a.cost);

      if (meatOrProduceCandidates.length === 0) {
        lowestPossibleReached = true;
        break;
      }

      // Find lowest-cost beans, eggs, rice, or frozen-veg dinner matching active dietary toggles
      const workingIds = new Set(working.map((r) => r.id));
      const cheapAlternatives = eligible
        .filter((r) => !workingIds.has(r.id) && isBudgetFallbackRecipe(r))
        .map((r) => ({
          recipe: r,
          cost: getRecipeMetrics(r, state).unownedCost,
        }))
        .sort((a, b) => a.cost - b.cost);

      const bestAlt = cheapAlternatives[0];
      if (!bestAlt) {
        lowestPossibleReached = true;
        break;
      }

      const targetSlot = meatOrProduceCandidates[0];
      // Only swap if it actually reduces or keeps cost lower
      const candidatePlan = [...working];
      candidatePlan[targetSlot.idx] = bestAlt.recipe;
      const newSummary = computeBasketSummary(
        isFullUnlocked ? candidatePlan : candidatePlan.slice(0, 2),
        state
      );
      if (newSummary.priceMatchTotal >= effectiveTotal) {
        lowestPossibleReached = true;
        break;
      }

      working = candidatePlan;
      budgetSwappedIds.add(bestAlt.recipe.id);
      budgetSwapsApplied++;
    }

    const finalCheck = computeBasketSummary(
      isFullUnlocked ? working : working.slice(0, 2),
      state
    );
    if (finalCheck.priceMatchTotal > state.budgetCap) {
      lowestPossibleReached = true;
    }

    return {
      dinners: annotateDinners(working, state, budgetSwappedIds, isFullUnlocked),
      budgetSwapsApplied,
      lowestPossibleReached,
    };
  }

  return {
    dinners: annotateDinners(compactChosen, state, budgetSwappedIds, isFullUnlocked),
    budgetSwapsApplied: 0,
    lowestPossibleReached: false,
  };
}

function annotateDinners(
  recipes: Recipe[],
  state: AppState,
  budgetSwappedIds: Set<string>,
  isFullUnlocked: boolean
): PlannedDinner[] {
  // Determine which whole-package produce items are bought or marked Use Soon across the plan
  const activeWholeProduce = new Set<string>();
  for (const r of recipes) {
    for (const sId of r.stapleIds) {
      const st = stapleMap[sId];
      if (st?.isWholePackageProduce && !state.pantry[sId]?.haveIt) {
        activeWholeProduce.add(sId);
      }
    }
  }

  // Track first dinner that buys each whole produce item so the second dinner gets the "Finishes your..." badge
  const seenWholeProduce = new Set<string>();

  return recipes.map((recipe, idx) => {
    const metrics = getRecipeMetrics(recipe, state);
    let finishesBadge: string | null = null;

    const partnerId = recipe.leftoverPartnerStapleId;
    if (partnerId && activeWholeProduce.has(partnerId)) {
      if (seenWholeProduce.has(partnerId)) {
        finishesBadge =
          WHOLE_PRODUCE_FINISH_COPY[partnerId] ??
          `Finishes your ${stapleMap[partnerId]?.name.toLowerCase() ?? 'produce'}`;
      }
    }

    for (const sId of recipe.stapleIds) {
      if (activeWholeProduce.has(sId)) {
        seenWholeProduce.add(sId);
      }
    }

    // Fallback: if another recipe earlier used the partnerId even if it's in pantry as fromLastWeek
    if (
      !finishesBadge &&
      partnerId &&
      state.pantry[partnerId]?.haveIt &&
      state.pantry[partnerId]?.useSoon &&
      recipe.stapleIds.includes(partnerId)
    ) {
      finishesBadge =
        WHOLE_PRODUCE_FINISH_COPY[partnerId] ??
        `Finishes your ${stapleMap[partnerId]?.name.toLowerCase() ?? 'produce'}`;
    }

    return {
      recipe,
      slotIndex: idx,
      useSoonCount: metrics.useSoonCount,
      saleCount: metrics.saleCount,
      liveSaleCount: metrics.liveSaleCount,
      haveCount: metrics.haveCount,
      finishesBadge,
      isBudgetSwap: budgetSwappedIds.has(recipe.id),
      lockedPreview: !isFullUnlocked && idx >= 2,
    };
  });
}

export function getNextSwapRecipe(
  currentSlotIndex: number,
  currentDinners: PlannedDinner[],
  state: AppState
): Recipe | null {
  const eligible = filterRecipesByDiet(
    getAllRecipes(state),
    state.dietaryFilters
  ).filter((r) => isRecipeAllowedByRestrictions(r, state));
  const activeIds = new Set(currentDinners.map((d) => d.recipe.id));
  const currentId = currentDinners[currentSlotIndex]?.recipe.id;

  const scored = eligible
    .filter((r) => !activeIds.has(r.id) && r.id !== currentId)
    .map((r) => ({ recipe: r, ...getRecipeMetrics(r, state) }))
    .sort((a, b) => b.score - a.score);

  if (scored.length > 0) return scored[0].recipe;

  // Cycle among eligible if all recipes are in use
  const currentIdx = eligible.findIndex((r) => r.id === currentId);
  if (eligible.length > 1) {
    return eligible[(currentIdx + 1) % eligible.length];
  }
  return null;
}

export function computeBasketSummary(
  recipes: Recipe[],
  state: AppState
): BasketSummary {
  const acceptedBanners = state.acceptedBannersByStore[state.homeStore] ?? [];
  const activeDeals = getActiveDeals(state);
  const hiddenSet = new Set(state.hiddenStapleIds ?? []);
  const dismissedAutoSet = new Set(state.dismissedAutoQueueIds ?? []);
  const dismissedRunSet = new Set(state.dismissedRunStapleIds ?? []);
  const checkedSet = new Set(state.checkedGroceryIds ?? []);

  const counts: Record<string, number> = {};
  const usedIn: Record<string, string[]> = {};

  for (const recipe of recipes) {
    for (const stapleId of recipe.stapleIds) {
      if (hiddenSet.has(stapleId)) continue;
      if (state.pantry[stapleId]?.haveIt) continue;
      if (dismissedRunSet.has(stapleId)) continue;
      counts[stapleId] = (counts[stapleId] ?? 0) + 1;
      if (!usedIn[stapleId]) usedIn[stapleId] = [];
      if (!usedIn[stapleId].includes(recipe.title)) {
        usedIn[stapleId].push(recipe.title);
      }
    }
  }

  const items: GroceryListItem[] = [];
  const byAisle: Record<Aisle, GroceryListItem[]> = {
    Produce: [],
    Meat: [],
    Dairy: [],
    'Dry Goods': [],
    Frozen: [],
    'Cooking Supplies': [],
    Sauces: [],
    'Cleaning & Laundry': [],
    'Toiletries & Paper': [],
    'Household & Pet': [],
  };

  const allStaplesMap = getAllStaplesMap(state);
  const shoppingListByStapleId = new Map<
    string,
    NonNullable<AppState['shoppingList']>[number]
  >();
  const usedShoppingListIds = new Set<string>();

  for (const listItem of state.shoppingList ?? []) {
    if (listItem.stapleId && !hiddenSet.has(listItem.stapleId)) {
      if (!shoppingListByStapleId.has(listItem.stapleId)) {
        shoppingListByStapleId.set(listItem.stapleId, listItem);
      }
    }
  }

  const includedStapleIds = new Set<string>();
  const round2 = (n: number) => Number(n.toFixed(2));

  const pushCatalogItem = (
    staple: Staple,
    mergedCount: number,
    recipeTitles: string[],
    source: 'meal' | 'restock' | 'pantry' | 'deal'
  ) => {
    includedStapleIds.add(staple.id);
    const manualOverride = shoppingListByStapleId.get(staple.id);
    if (manualOverride) {
      usedShoppingListIds.add(manualOverride.id);
    }

    const regularPrice =
      manualOverride?.regularPrice ??
      getRegularPriceEstimate(staple.id, activeDeals);
    const homeStoreDeal = getHomeStoreDeal(
      staple.id,
      state.homeStore,
      activeDeals
    );
    const homeStorePrice = homeStoreDeal ? homeStoreDeal.salePrice : regularPrice;
    const priceMatchDeal = getBestPriceMatchDeal(
      staple.id,
      state.homeStore,
      acceptedBanners,
      activeDeals
    );

    const effectivePrice = manualOverride
      ? manualOverride.estimatedPrice
      : priceMatchDeal
      ? priceMatchDeal.salePrice
      : homeStorePrice;

    const quantity = manualOverride ? Math.max(1, manualOverride.quantity) : 1;
    const lineTotal = round2(effectivePrice * quantity);
    const isRestock = source === 'restock';

    const item: GroceryListItem = {
      id: manualOverride?.id ?? staple.id,
      staple,
      mergedCount,
      quantity,
      unitDisplay:
        source === 'meal'
          ? formatMergedUnit(staple.id, mergedCount)
          : isRestock
          ? 'Due to restock · 1 pack'
          : 'Restock · 1 pack',
      usedInRecipes: recipeTitles,
      regularPrice,
      homeStoreDeal,
      homeStorePrice,
      priceMatchDeal,
      effectivePrice,
      lineTotal,
      savingsVsRegular: Math.max(0, round2(regularPrice - effectivePrice)),
      priceMatchSavings: priceMatchDeal
        ? Math.max(0, round2(homeStorePrice - priceMatchDeal.salePrice))
        : 0,
      overItemCap: state.itemPriceCapActive && effectivePrice > state.itemPriceCap,
      storeComparison: staple.isCustom
        ? null
        : getStoreComparisonForStaple(staple.id, activeDeals),
      isRestock,
      source: manualOverride ? manualOverride.source : source,
      shoppingListItemId: manualOverride?.id,
      storeBanner: manualOverride?.storeBanner,
      customStoreName: manualOverride?.customStoreName,
      brandName: manualOverride?.brandName,
      checked: manualOverride
        ? manualOverride.checked
        : checkedSet.has(staple.id),
    };

    items.push(item);
    byAisle[staple.aisle].push(item);
  };

  // 1. Meal plan needed items (not on hand)
  for (const stapleId of Object.keys(counts)) {
    const staple = allStaplesMap[stapleId];
    if (!staple) continue;
    pushCatalogItem(staple, counts[stapleId], usedIn[stapleId] ?? [], 'meal');
  }

  // 2. Auto-queued due restock staples (due within 3 days, not dismissed/hidden)
  for (const staple of Object.values(allStaplesMap)) {
    if (hiddenSet.has(staple.id)) continue;
    if (includedStapleIds.has(staple.id)) continue;
    if (dismissedAutoSet.has(staple.id) || dismissedRunSet.has(staple.id)) {
      continue;
    }

    const isDueAuto =
      state.autoQueueDueRestocks &&
      isRestockDueWithinDays(staple, state.pantry[staple.id], 3);

    if (isDueAuto) {
      pushCatalogItem(staple, 1, [], 'restock');
    }
  }

  // 3. Remaining explicit shoppingList items ("Ran out", Flyers, or Custom)
  for (const listItem of state.shoppingList ?? []) {
    if (usedShoppingListIds.has(listItem.id)) continue;
    if (listItem.stapleId && hiddenSet.has(listItem.stapleId)) continue;

    const catalogStaple = listItem.stapleId
      ? allStaplesMap[listItem.stapleId]
      : undefined;

    if (catalogStaple && !includedStapleIds.has(catalogStaple.id)) {
      pushCatalogItem(
        catalogStaple,
        1,
        [],
        listItem.source === 'deal' ? 'deal' : 'pantry'
      );
      continue;
    }

    const price = Math.max(0, round2(listItem.estimatedPrice));
    const regularPrice =
      typeof listItem.regularPrice === 'number'
        ? Math.max(price, round2(listItem.regularPrice))
        : catalogStaple
        ? getRegularPriceEstimate(catalogStaple.id, activeDeals)
        : price;
    const quantity = Math.max(1, listItem.quantity);
    const aisle = catalogStaple?.aisle ?? listItem.aisle;

    const stapleObj: Staple = catalogStaple ?? {
      id: listItem.stapleId ?? listItem.id,
      name: listItem.name,
      aisle,
      packageSize: listItem.packageSize || '1 item',
      isWholePackageProduce: false,
      taxableHST: listItem.taxableHST,
      isCustom: listItem.source === 'custom',
    };

    const extraItem: GroceryListItem = {
      id: listItem.id,
      staple: stapleObj,
      mergedCount: 1,
      quantity,
      unitDisplay:
        listItem.source === 'custom'
          ? 'Custom item'
          : listItem.source === 'deal'
          ? 'Flyer deal'
          : 'Restock · 1 pack',
      usedInRecipes: [],
      regularPrice,
      homeStoreDeal: null,
      homeStorePrice: regularPrice,
      priceMatchDeal: null,
      effectivePrice: price,
      lineTotal: round2(price * quantity),
      savingsVsRegular: Math.max(0, round2(regularPrice - price)),
      priceMatchSavings: 0,
      overItemCap: state.itemPriceCapActive && price > state.itemPriceCap,
      storeComparison: catalogStaple && !catalogStaple.isCustom
        ? getStoreComparisonForStaple(catalogStaple.id, activeDeals)
        : null,
      isCustom: listItem.source === 'custom',
      isRestock: listItem.source === 'pantry',
      source: listItem.source,
      shoppingListItemId: listItem.id,
      storeBanner: listItem.storeBanner,
      customStoreName: listItem.customStoreName,
      brandName: listItem.brandName,
      checked: listItem.checked,
    };

    items.push(extraItem);
    byAisle[aisle].push(extraItem);
  }

  // 4. Legacy customGroceryItems support
  for (const custom of state.customGroceryItems ?? []) {
    const price = Math.max(0, round2(custom.estimatedPrice));
    const customItem: GroceryListItem = {
      id: custom.id,
      staple: {
        id: custom.id,
        name: custom.name,
        aisle: custom.aisle,
        packageSize: custom.packageSize || '1 item',
        isWholePackageProduce: false,
        taxableHST: custom.taxableHST,
        isCustom: true,
      },
      mergedCount: 1,
      quantity: 1,
      unitDisplay: 'Custom item',
      usedInRecipes: [],
      regularPrice: price,
      homeStoreDeal: null,
      homeStorePrice: price,
      priceMatchDeal: null,
      effectivePrice: price,
      lineTotal: price,
      savingsVsRegular: 0,
      priceMatchSavings: 0,
      overItemCap: state.itemPriceCapActive && price > state.itemPriceCap,
      storeComparison: null,
      isCustom: true,
      source: 'custom',
      checked: checkedSet.has(custom.id),
    };
    items.push(customItem);
    byAisle[custom.aisle].push(customItem);
  }

  for (const aisle of AISLE_ORDER) {
    byAisle[aisle].sort((a, b) => a.staple.name.localeCompare(b.staple.name));
  }

  let regularSubtotal = 0;
  let regularHST = 0;
  let homeStoreSubtotal = 0;
  let homeStoreHST = 0;
  let priceMatchSubtotal = 0;
  let priceMatchHST = 0;
  let priceMatchCount = 0;
  let taxableItemCount = 0;
  let overItemCapCount = 0;
  let groceryItemCount = 0;
  let householdItemCount = 0;

  for (const item of items) {
    const qty = Math.max(1, item.quantity);
    regularSubtotal += item.regularPrice * qty;
    homeStoreSubtotal += item.homeStorePrice * qty;
    priceMatchSubtotal += item.effectivePrice * qty;

    if (item.priceMatchDeal) priceMatchCount++;
    if (item.overItemCap) overItemCapCount++;

    if (isHouseholdAisle(item.staple.aisle)) {
      householdItemCount++;
    } else {
      groceryItemCount++;
    }

    if (item.staple.taxableHST) {
      taxableItemCount++;
      regularHST += item.regularPrice * qty * ONTARIO_HST_RATE;
      homeStoreHST += item.homeStorePrice * qty * ONTARIO_HST_RATE;
      priceMatchHST += item.effectivePrice * qty * ONTARIO_HST_RATE;
    }
  }

  regularSubtotal = round2(regularSubtotal);
  regularHST = round2(regularHST);
  homeStoreSubtotal = round2(homeStoreSubtotal);
  homeStoreHST = round2(homeStoreHST);
  priceMatchSubtotal = round2(priceMatchSubtotal);
  priceMatchHST = round2(priceMatchHST);

  return {
    items,
    byAisle,
    regularSubtotal,
    regularHST,
    regularTotal: round2(regularSubtotal + regularHST),
    homeStoreSubtotal,
    homeStoreHST,
    homeStoreTotal: round2(homeStoreSubtotal + homeStoreHST),
    priceMatchSubtotal,
    priceMatchHST,
    priceMatchTotal: round2(priceMatchSubtotal + priceMatchHST),
    priceMatchCount,
    taxableItemCount,
    overItemCapCount,
    groceryItemCount,
    householdItemCount,
  };
}
