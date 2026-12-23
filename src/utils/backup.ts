import type { AppState, StoreBanner } from '../types';
import {
  ALL_BANNERS,
  createDefaultState,
  getCurrentMonthKey,
  getTodayDateInput,
} from './storage';

export interface HeartAndHomeBackupFile {
  app: 'Heart and Home';
  version: 1;
  exportedAt: string;
  state: Partial<AppState>;
}

export function downloadAppStateBackup(state: AppState): void {
  // Exclude ephemeral cached weekly flyer payload so backup files stay compact
  const { cachedLiveDeals: _omitCached, ...portableState } = state;
  const payload: HeartAndHomeBackupFile = {
    app: 'Heart and Home',
    version: 1,
    exportedAt: new Date().toISOString(),
    state: {
      ...portableState,
      cachedLiveDeals: [],
    },
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `heart-and-home-backup-${getTodayDateInput()}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseAndValidateBackup(rawText: string): {
  state: AppState;
  summary: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('That file is not valid JSON. Please pick a Heart and Home backup file.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Backup file format is invalid.');
  }

  const record = parsed as Record<string, unknown>;
  const rawState =
    record.app === 'Heart and Home' &&
    record.state &&
    typeof record.state === 'object' &&
    !Array.isArray(record.state)
      ? (record.state as Partial<AppState>)
      : 'pantry' in record && typeof record.pantry === 'object'
      ? (record as Partial<AppState>)
      : null;

  if (!rawState) {
    throw new Error(
      'Could not find Heart and Home data in that file. Make sure you selected an exported backup.'
    );
  }

  const defaults = createDefaultState();
  const safeHomeStore: StoreBanner = ALL_BANNERS.includes(
    rawState.homeStore as StoreBanner
  )
    ? (rawState.homeStore as StoreBanner)
    : defaults.homeStore;

  const mergedAccepted = { ...defaults.acceptedBannersByStore };
  if (
    rawState.acceptedBannersByStore &&
    typeof rawState.acceptedBannersByStore === 'object'
  ) {
    for (const banner of ALL_BANNERS) {
      const saved = rawState.acceptedBannersByStore[banner];
      if (Array.isArray(saved)) {
        mergedAccepted[banner] = saved.filter(
          (b): b is StoreBanner =>
            b !== banner && ALL_BANNERS.includes(b as StoreBanner)
        );
      }
    }
  }

  const cleanedWatchlist: Record<string, number> = {};
  if (
    rawState.watchlistTargets &&
    typeof rawState.watchlistTargets === 'object' &&
    !Array.isArray(rawState.watchlistTargets)
  ) {
    for (const [key, val] of Object.entries(rawState.watchlistTargets)) {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0 && val <= 500) {
        cleanedWatchlist[key] = Number(val.toFixed(2));
      }
    }
  }

  const restored: AppState = {
    ...defaults,
    ...rawState,
    pantry:
      rawState.pantry &&
      typeof rawState.pantry === 'object' &&
      !Array.isArray(rawState.pantry)
        ? rawState.pantry
        : defaults.pantry,
    cookedLeftovers: Array.isArray(rawState.cookedLeftovers)
      ? rawState.cookedLeftovers
      : defaults.cookedLeftovers,
    homeStore: safeHomeStore,
    acceptedBannersByStore: mergedAccepted,
    dietaryFilters: Array.isArray(rawState.dietaryFilters)
      ? rawState.dietaryFilters.filter(
          (t): t is AppState['dietaryFilters'][number] =>
            t === 'Vegetarian' || t === 'Gluten-Free' || t === 'Kid-Friendly'
        )
      : [],
    swappedRecipeIds: Array.isArray(rawState.swappedRecipeIds)
      ? rawState.swappedRecipeIds
      : [],
    shoppingHistory: Array.isArray(rawState.shoppingHistory)
      ? rawState.shoppingHistory.slice(0, 8)
      : defaults.shoppingHistory,
    checkedGroceryIds: Array.isArray(rawState.checkedGroceryIds)
      ? rawState.checkedGroceryIds
      : [],
    customStaples: Array.isArray(rawState.customStaples)
      ? rawState.customStaples
      : [],
    hiddenStapleIds: Array.isArray(rawState.hiddenStapleIds)
      ? rawState.hiddenStapleIds
      : [],
    customGroceryItems: Array.isArray(rawState.customGroceryItems)
      ? rawState.customGroceryItems
      : [],
    customRecipes: Array.isArray(rawState.customRecipes)
      ? rawState.customRecipes
      : [],
    favoriteRecipeIds: Array.isArray(rawState.favoriteRecipeIds)
      ? rawState.favoriteRecipeIds
      : [],
    shoppingList: Array.isArray(rawState.shoppingList)
      ? rawState.shoppingList
      : [],
    dismissedAutoQueueIds: Array.isArray(rawState.dismissedAutoQueueIds)
      ? rawState.dismissedAutoQueueIds
      : [],
    dismissedRunStapleIds: Array.isArray(rawState.dismissedRunStapleIds)
      ? rawState.dismissedRunStapleIds
      : [],
    dietaryRestrictions: Array.isArray(rawState.dietaryRestrictions)
      ? rawState.dietaryRestrictions
      : [],
    avoidIngredients: Array.isArray(rawState.avoidIngredients)
      ? rawState.avoidIngredients
      : [],
    specialDietaryNotes:
      typeof rawState.specialDietaryNotes === 'string'
        ? rawState.specialDietaryNotes
        : '',
    watchlistTargets: cleanedWatchlist,
    monthlySavingsMonth:
      typeof rawState.monthlySavingsMonth === 'string'
        ? rawState.monthlySavingsMonth
        : getCurrentMonthKey(),
    monthlySavingsTotal:
      typeof rawState.monthlySavingsTotal === 'number' &&
      Number.isFinite(rawState.monthlySavingsTotal)
        ? Math.max(0, Number(rawState.monthlySavingsTotal.toFixed(2)))
        : 0,
    cachedLiveDeals: [],
    liveDealsCount: 0,
    liveDealsLastSynced: null,
    liveDealsSyncedPostalCode: null,
    liveSearchMode: null,
  };

  const parts: string[] = [
    `${Object.keys(restored.pantry).length} pantry items`,
    `${restored.customRecipes.length} custom recipes`,
    `${restored.shoppingList.length} list items`,
  ];
  const watchCount = Object.keys(cleanedWatchlist).length;
  if (watchCount > 0) parts.push(`${watchCount} watchlist targets`);
  return {
    state: restored,
    summary: `Restored ${parts.join(', ')}.`,
  };
}
