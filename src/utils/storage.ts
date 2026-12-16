import type {
  AppState,
  Deal,
  GroundedSource,
  LiveSearchMode,
  StoreBanner,
  SubscriptionTier,
} from '../types';

export const APP_STATE_KEY = 'hh_app_state_v1';
export const TOUR_DISMISSED_KEY = 'hh_tour_dismissed';
export const DEALS_CACHE_KEY = 'hh_postal_deals_cache_v1';
export const DEALS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const EXACT_QUOTA_KEY = 'hh_exact_search_quota_v1';
export const DAILY_EXACT_SEARCH_CAP = 3;

export interface ExactSearchQuotaInfo {
  usedToday: number;
  limit: number;
  remaining: number;
  dateKey: string;
  isUnlimited?: boolean;
}

export interface CachedPostalDealsEntry {
  postalCode: string;
  cityArea: string;
  weekLabel: string;
  syncedAt: string;
  expiresAt: number;
  liveCount: number;
  deals: Deal[];
  sources: GroundedSource[];
  mode: LiveSearchMode;
}

export function normalizePostalCacheKey(postalCode: string): string {
  return postalCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function normalizeLiveMode(raw: unknown): LiveSearchMode {
  if (raw === 'exact_flyer') return 'exact_flyer';
  if (raw === 'estimated_regional') return 'estimated_regional';
  return 'live_search';
}

export function getExactSearchQuota(
  tier: SubscriptionTier = 'free'
): ExactSearchQuotaInfo {
  const today = getTodayISO();
  if (tier === 'pro') {
    return {
      usedToday: 0,
      limit: DAILY_EXACT_SEARCH_CAP,
      remaining: 999,
      dateKey: today,
      isUnlimited: true,
    };
  }
  try {
    const raw = window.localStorage.getItem(EXACT_QUOTA_KEY);
    if (!raw) {
      return {
        usedToday: 0,
        limit: DAILY_EXACT_SEARCH_CAP,
        remaining: DAILY_EXACT_SEARCH_CAP,
        dateKey: today,
        isUnlimited: false,
      };
    }
    const parsed = JSON.parse(raw) as { dateKey?: string; usedToday?: number };
    if (parsed?.dateKey !== today || typeof parsed.usedToday !== 'number') {
      return {
        usedToday: 0,
        limit: DAILY_EXACT_SEARCH_CAP,
        remaining: DAILY_EXACT_SEARCH_CAP,
        dateKey: today,
        isUnlimited: false,
      };
    }
    const usedToday = Math.max(0, Math.floor(parsed.usedToday));
    return {
      usedToday,
      limit: DAILY_EXACT_SEARCH_CAP,
      remaining: Math.max(0, DAILY_EXACT_SEARCH_CAP - usedToday),
      dateKey: today,
      isUnlimited: false,
    };
  } catch {
    return {
      usedToday: 0,
      limit: DAILY_EXACT_SEARCH_CAP,
      remaining: DAILY_EXACT_SEARCH_CAP,
      dateKey: today,
      isUnlimited: false,
    };
  }
}

export function incrementExactSearchQuota(): ExactSearchQuotaInfo {
  const current = getExactSearchQuota();
  const nextUsed = current.usedToday + 1;
  const next: ExactSearchQuotaInfo = {
    usedToday: nextUsed,
    limit: DAILY_EXACT_SEARCH_CAP,
    remaining: Math.max(0, DAILY_EXACT_SEARCH_CAP - nextUsed),
    dateKey: current.dateKey,
  };
  try {
    window.localStorage.setItem(
      EXACT_QUOTA_KEY,
      JSON.stringify({ dateKey: next.dateKey, usedToday: next.usedToday })
    );
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function getCachedDealsForPostal(
  postalCode: string
): CachedPostalDealsEntry | null {
  const key = normalizePostalCacheKey(postalCode);
  if (key.length < 6) return null;
  try {
    const raw = window.localStorage.getItem(DEALS_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, CachedPostalDealsEntry>;
    const entry = map?.[key];
    if (!entry || !Array.isArray(entry.deals) || entry.deals.length === 0) {
      return null;
    }
    if (typeof entry.expiresAt !== 'number' || entry.expiresAt <= Date.now()) {
      delete map[key];
      window.localStorage.setItem(DEALS_CACHE_KEY, JSON.stringify(map));
      return null;
    }
    return {
      ...entry,
      mode: normalizeLiveMode(entry.mode),
      sources: Array.isArray(entry.sources) ? entry.sources : [],
    };
  } catch {
    return null;
  }
}

export function setCachedDealsForPostal(
  postalCode: string,
  entry: Omit<CachedPostalDealsEntry, 'expiresAt'>
): void {
  const key = normalizePostalCacheKey(postalCode);
  if (key.length < 6) return;
  try {
    const raw = window.localStorage.getItem(DEALS_CACHE_KEY);
    const map: Record<string, CachedPostalDealsEntry> = raw
      ? (JSON.parse(raw) as Record<string, CachedPostalDealsEntry>)
      : {};
    const now = Date.now();
    // Prune expired entries while writing
    for (const k of Object.keys(map)) {
      if (!map[k] || map[k].expiresAt <= now) {
        delete map[k];
      }
    }
    map[key] = {
      ...entry,
      expiresAt: now + DEALS_CACHE_TTL_MS,
    };
    window.localStorage.setItem(DEALS_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export const ALL_BANNERS: StoreBanner[] = [
  'No Frills',
  'FreshCo',
  'Food Basics',
  'Walmart',
  'Giant Tiger',
  'Shoppers Drug Mart',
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
      'yellow-onions': {
        haveIt: true,
        useSoon: true,
        fromLastWeek: true,
        lastPurchasedDate: getDaysAgoISO(7),
      },
      carrots: {
        haveIt: true,
        useSoon: true,
        fromLastWeek: true,
        lastPurchasedDate: getDaysAgoISO(7),
      },
      garlic: {
        haveIt: true,
        useSoon: false,
        fromLastWeek: false,
        lastPurchasedDate: getDaysAgoISO(12),
      },
      'long-grain-rice': {
        haveIt: true,
        useSoon: false,
        fromLastWeek: false,
        lastPurchasedDate: getDaysAgoISO(14),
      },
      butter: {
        haveIt: true,
        useSoon: false,
        fromLastWeek: false,
        lastPurchasedDate: getDaysAgoISO(10),
      },
      'toilet-paper': {
        haveIt: true,
        useSoon: false,
        fromLastWeek: false,
        restockCycle: 'monthly',
        lastPurchasedDate: getDaysAgoISO(28),
      },
      'dish-soap': {
        haveIt: true,
        useSoon: false,
        fromLastWeek: false,
        restockCycle: 'monthly',
        lastPurchasedDate: getDaysAgoISO(29),
      },
      'laundry-detergent': {
        haveIt: true,
        useSoon: false,
        fromLastWeek: false,
        restockCycle: 'six_weeks',
        lastPurchasedDate: getDaysAgoISO(40),
      },
      'paper-towels': {
        haveIt: true,
        useSoon: false,
        fromLastWeek: false,
        restockCycle: 'monthly',
        lastPurchasedDate: getDaysAgoISO(27),
      },
      'dry-pet-food': {
        haveIt: true,
        useSoon: false,
        fromLastWeek: false,
        restockCycle: 'monthly',
        lastPurchasedDate: getDaysAgoISO(12),
      },
      toothpaste: {
        haveIt: true,
        useSoon: false,
        fromLastWeek: false,
        restockCycle: 'six_weeks',
        lastPurchasedDate: getDaysAgoISO(18),
      },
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
      'No Frills': ['FreshCo', 'Food Basics', 'Walmart', 'Giant Tiger', 'Shoppers Drug Mart'],
      FreshCo: ['No Frills', 'Food Basics', 'Walmart', 'Giant Tiger', 'Shoppers Drug Mart'],
      'Food Basics': ['No Frills', 'FreshCo', 'Walmart', 'Giant Tiger', 'Shoppers Drug Mart'],
      Walmart: ['No Frills', 'FreshCo', 'Food Basics', 'Giant Tiger', 'Shoppers Drug Mart'],
      'Giant Tiger': ['No Frills', 'FreshCo', 'Food Basics', 'Walmart', 'Shoppers Drug Mart'],
      'Shoppers Drug Mart': ['No Frills', 'FreshCo', 'Food Basics', 'Walmart', 'Giant Tiger'],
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
    liveSearchCity: null,
    liveSearchWeekLabel: null,
    liveSearchSources: [],
    liveDealsSyncedPostalCode: null,
    liveSearchMode: null,
    subscriptionTier: 'free',
    itemPriceCapActive: false,
    itemPriceCap: 5,
    customStaples: [],
    hiddenStapleIds: [],
    customGroceryItems: [],
    customRecipes: [],
    favoriteRecipeIds: [],
    shoppingList: [],
    autoQueueDueRestocks: true,
    dismissedAutoQueueIds: [],
    dismissedRunStapleIds: [],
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

    // Seed baseline household restock cycles if migrating from a pre-household version
    for (const seedKey of ['toilet-paper', 'dish-soap', 'laundry-detergent', 'paper-towels', 'dry-pet-food', 'toothpaste'] as const) {
      if (!migratedPantry[seedKey] && defaults.pantry[seedKey]) {
        migratedPantry[seedKey] = defaults.pantry[seedKey];
      }
    }

    const resolvedPostal =
      typeof parsed.postalCode === 'string' && parsed.postalCode.trim()
        ? parsed.postalCode
        : defaults.postalCode;
    const postalCache = getCachedDealsForPostal(resolvedPostal);
    const fallbackSyncedAt =
      typeof parsed.liveDealsLastSynced === 'string'
        ? parsed.liveDealsLastSynced
        : null;
    const fallbackNotExpired =
      fallbackSyncedAt &&
      Date.now() - new Date(fallbackSyncedAt).getTime() < DEALS_CACHE_TTL_MS;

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
      postalCode: resolvedPostal,
      liveDealsLastSynced: postalCache
        ? postalCache.syncedAt
        : fallbackNotExpired
        ? fallbackSyncedAt
        : null,
      liveDealsCount: postalCache
        ? postalCache.liveCount
        : fallbackNotExpired && typeof parsed.liveDealsCount === 'number'
        ? parsed.liveDealsCount
        : 0,
      cachedLiveDeals: postalCache
        ? postalCache.deals
        : fallbackNotExpired && Array.isArray(parsed.cachedLiveDeals)
        ? parsed.cachedLiveDeals
        : [],
      liveSearchCity: postalCache
        ? postalCache.cityArea
        : fallbackNotExpired && typeof parsed.liveSearchCity === 'string'
        ? parsed.liveSearchCity
        : null,
      liveSearchWeekLabel: postalCache
        ? postalCache.weekLabel
        : fallbackNotExpired && typeof parsed.liveSearchWeekLabel === 'string'
        ? parsed.liveSearchWeekLabel
        : null,
      liveSearchSources: postalCache
        ? postalCache.sources
        : fallbackNotExpired && Array.isArray(parsed.liveSearchSources)
        ? parsed.liveSearchSources
        : [],
      liveDealsSyncedPostalCode: postalCache
        ? postalCache.postalCode
        : fallbackNotExpired && typeof parsed.liveDealsSyncedPostalCode === 'string'
        ? parsed.liveDealsSyncedPostalCode
        : null,
      liveSearchMode: postalCache
        ? postalCache.mode
        : fallbackNotExpired &&
          (parsed.liveSearchMode === 'exact_flyer' ||
            parsed.liveSearchMode === 'live_search' ||
            parsed.liveSearchMode === 'estimated_regional')
        ? parsed.liveSearchMode
        : null,
      subscriptionTier:
        parsed.subscriptionTier === 'essential' || parsed.subscriptionTier === 'pro'
          ? parsed.subscriptionTier
          : 'free',
      itemPriceCapActive: typeof parsed.itemPriceCapActive === 'boolean' ? parsed.itemPriceCapActive : false,
      itemPriceCap: typeof parsed.itemPriceCap === 'number' && parsed.itemPriceCap > 0 ? parsed.itemPriceCap : defaults.itemPriceCap,
      customStaples: Array.isArray(parsed.customStaples) ? parsed.customStaples : [],
      hiddenStapleIds: Array.isArray(parsed.hiddenStapleIds)
        ? parsed.hiddenStapleIds
        : [],
      customGroceryItems: Array.isArray(parsed.customGroceryItems) ? parsed.customGroceryItems : [],
      customRecipes: Array.isArray(parsed.customRecipes) ? parsed.customRecipes : [],
      favoriteRecipeIds: Array.isArray(parsed.favoriteRecipeIds) ? parsed.favoriteRecipeIds : [],
      shoppingList: Array.isArray(parsed.shoppingList) ? parsed.shoppingList : [],
      autoQueueDueRestocks:
        typeof parsed.autoQueueDueRestocks === 'boolean'
          ? parsed.autoQueueDueRestocks
          : defaults.autoQueueDueRestocks,
      dismissedAutoQueueIds: Array.isArray(parsed.dismissedAutoQueueIds)
        ? parsed.dismissedAutoQueueIds
        : [],
      dismissedRunStapleIds: Array.isArray(parsed.dismissedRunStapleIds)
        ? parsed.dismissedRunStapleIds
        : [],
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
