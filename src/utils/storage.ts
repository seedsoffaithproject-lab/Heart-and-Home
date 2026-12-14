import type { AppState, StoreBanner } from '../types';

export const APP_STATE_KEY = 'hh_app_state_v1';
export const TOUR_DISMISSED_KEY = 'hh_tour_dismissed';

export const ALL_BANNERS: StoreBanner[] = [
  'No Frills',
  'FreshCo',
  'Food Basics',
  'Walmart',
];

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDaysAgoISO(daysAgo: number): string {
  const now = new Date();
  now.setDate(now.getDate() - daysAgo);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function createDefaultState(): AppState {
  return {
    pantry: {
      'yellow-onions': { haveIt: true, useSoon: true, fromLastWeek: true },
      carrots: { haveIt: true, useSoon: true, fromLastWeek: true },
      garlic: { haveIt: true, useSoon: false, fromLastWeek: false },
      'long-grain-rice': { haveIt: true, useSoon: false, fromLastWeek: false },
      butter: { haveIt: true, useSoon: false, fromLastWeek: false },
    },
    cookedLeftovers: [
      {
        id: 'leftover-seed-1',
        dishName: 'Sheet-Pan Herb Chicken & Rice',
        portions: 2,
        madeOn: getDaysAgoISO(3),
      },
    ],
    eatSoonThresholdDays: 3,
    dietaryFilters: [],
    useLeftoversNight: false,
    homeStore: 'No Frills',
    acceptedBannersByStore: {
      'No Frills': ['FreshCo', 'Food Basics', 'Walmart'],
      FreshCo: ['No Frills', 'Food Basics', 'Walmart'],
      'Food Basics': ['No Frills', 'FreshCo', 'Walmart'],
      Walmart: ['No Frills', 'FreshCo', 'Food Basics'],
    },
    budgetCap: 60,
    budgetCapActive: false,
    swappedRecipeIds: [],
    demoTrialUnlocked: false,
    pausedForTightWeek: false,
    monthlySavingsTotal: 18.4,
    monthlySavingsMonth: getCurrentMonthKey(),
    shoppingHistory: [
      {
        id: 'hist-seed-1',
        shoppedAt: getDaysAgoISO(7),
        dateLabel: 'Last Week Haul',
        homeStore: 'No Frills',
        dinnerTitles: [
          'Sheet-Pan Herb Chicken & Roasted Potatoes',
          'Warming Red Lentil, Carrot & Celery Soup',
        ],
        regularTotal: 42.65,
        paidTotal: 24.25,
        savedAmount: 18.4,
        items: [
          {
            stapleId: 'yellow-onions',
            name: 'Yellow Onions',
            aisle: 'Produce',
            packageSize: '3 lb bag',
            isWholePackageProduce: true,
            estimatedPaid: 1.49,
          },
          {
            stapleId: 'carrots',
            name: 'Carrots',
            aisle: 'Produce',
            packageSize: '2 lb bag',
            isWholePackageProduce: true,
            estimatedPaid: 1.28,
          },
          {
            stapleId: 'red-lentils',
            name: 'Dried Red Lentils',
            aisle: 'Dry Goods',
            packageSize: '900 g bag',
            isWholePackageProduce: false,
            estimatedPaid: 1.99,
          },
        ],
      },
    ],
    checkedGroceryIds: [],
    postalCode: 'M5V 2T6',
    liveDealsLastSynced: null,
    liveDealsCount: 0,
    cachedLiveDeals: [],
    itemPriceCapActive: false,
    itemPriceCap: 5,
    customStaples: [],
    customGroceryItems: [],
    customRecipes: [],
    favoriteRecipeIds: [],
    shoppingList: [],
    dietaryRestrictions: [],
    avoidIngredients: [],
    specialDietaryNotes: '',
  };
}

export function loadAppState(): AppState {
  const defaults = createDefaultState();
  try {
    const raw = window.localStorage.getItem(APP_STATE_KEY);
    if (!raw) {
      return defaults;
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const currentMonth = getCurrentMonthKey();
    const sameMonth = parsed.monthlySavingsMonth === currentMonth;

    const sanitizedDietaryFilters = Array.isArray(parsed.dietaryFilters)
      ? parsed.dietaryFilters.filter(
          (t): t is AppState['dietaryFilters'][number] =>
            t === 'Vegetarian' || t === 'Gluten-Free' || t === 'Kid-Friendly'
        )
      : [];

    const rawPantry = parsed.pantry ?? defaults.pantry;
    const migratedPantry = { ...rawPantry };
    if (migratedPantry['halal-chicken-breast']) {
      if (!migratedPantry['chicken-breasts']) {
        migratedPantry['chicken-breasts'] = migratedPantry['halal-chicken-breast'];
      }
      delete migratedPantry['halal-chicken-breast'];
    }

    return {
      ...defaults,
      ...parsed,
      pantry: migratedPantry,
      cookedLeftovers: Array.isArray(parsed.cookedLeftovers)
        ? parsed.cookedLeftovers
        : defaults.cookedLeftovers,
      acceptedBannersByStore: {
        ...defaults.acceptedBannersByStore,
        ...(parsed.acceptedBannersByStore ?? {}),
      },
      dietaryFilters: sanitizedDietaryFilters,
      swappedRecipeIds: Array.isArray(parsed.swappedRecipeIds) ? parsed.swappedRecipeIds : [],
      shoppingHistory: Array.isArray(parsed.shoppingHistory)
        ? parsed.shoppingHistory.slice(0, 8)
        : defaults.shoppingHistory,
      checkedGroceryIds: Array.isArray(parsed.checkedGroceryIds) ? parsed.checkedGroceryIds : [],
      postalCode: typeof parsed.postalCode === 'string' && parsed.postalCode.trim() ? parsed.postalCode : defaults.postalCode,
      liveDealsLastSynced: typeof parsed.liveDealsLastSynced === 'string' ? parsed.liveDealsLastSynced : null,
      liveDealsCount: typeof parsed.liveDealsCount === 'number' ? parsed.liveDealsCount : 0,
      cachedLiveDeals: Array.isArray(parsed.cachedLiveDeals) ? parsed.cachedLiveDeals : [],
      itemPriceCapActive: typeof parsed.itemPriceCapActive === 'boolean' ? parsed.itemPriceCapActive : false,
      itemPriceCap: typeof parsed.itemPriceCap === 'number' && parsed.itemPriceCap > 0 ? parsed.itemPriceCap : defaults.itemPriceCap,
      customStaples: Array.isArray(parsed.customStaples) ? parsed.customStaples : [],
      customGroceryItems: Array.isArray(parsed.customGroceryItems) ? parsed.customGroceryItems : [],
      customRecipes: Array.isArray(parsed.customRecipes) ? parsed.customRecipes : [],
      favoriteRecipeIds: Array.isArray(parsed.favoriteRecipeIds) ? parsed.favoriteRecipeIds : [],
      shoppingList: Array.isArray(parsed.shoppingList) ? parsed.shoppingList : [],
      dietaryRestrictions: Array.isArray(parsed.dietaryRestrictions)
        ? parsed.dietaryRestrictions
        : [],
      avoidIngredients: Array.isArray(parsed.avoidIngredients)
        ? parsed.avoidIngredients
        : [],
      specialDietaryNotes:
        typeof parsed.specialDietaryNotes === 'string'
          ? parsed.specialDietaryNotes
          : '',
      monthlySavingsTotal: sameMonth
        ? typeof parsed.monthlySavingsTotal === 'number'
          ? parsed.monthlySavingsTotal
          : defaults.monthlySavingsTotal
        : 0,
      monthlySavingsMonth: currentMonth,
    };
  } catch {
    return defaults;
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(APP_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function isTourDismissed(): boolean {
  try {
    return window.localStorage.getItem(TOUR_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setTourDismissed(dismissed: boolean): void {
  try {
    if (dismissed) {
      window.localStorage.setItem(TOUR_DISMISSED_KEY, 'true');
    } else {
      window.localStorage.removeItem(TOUR_DISMISSED_KEY);
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getTodayDateInput(): string {
  return getTodayISO();
}

export function daysSinceDate(dateStr: string): number {
  if (!dateStr) return 0;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const made = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = today.getTime() - made.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}
