import type { AppState, BatchPrepItem, StoreBanner } from '../types';
import {
  ALL_BANNERS,
  createDefaultState,
  getCurrentMonthKey,
  getTodayDateInput,
  sanitizeDinnerServings,
  sanitizeQuickMeals,
} from './storage';
import { sanitizeCalendarMeals } from './calendar';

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
      ? rawState.cookedLeftovers.map((item) => ({
          ...item,
          plannedSlotIndex:
            typeof item.plannedSlotIndex === 'number' &&
            Number.isInteger(item.plannedSlotIndex) &&
            item.plannedSlotIndex >= 0 &&
            item.plannedSlotIndex < 10
              ? item.plannedSlotIndex
              : null,
        }))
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
    batchPrepItems: Array.isArray(rawState.batchPrepItems)
      ? rawState.batchPrepItems
          .filter(
            (item): item is BatchPrepItem =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              typeof item.name === 'string' &&
              item.name.trim().length > 0 &&
              Array.isArray(item.slotIndexes)
          )
          .map((item) => {
            const validSlots = Array.from(
              new Set(
                item.slotIndexes.filter(
                  (s): s is number =>
                    typeof s === 'number' &&
                    Number.isInteger(s) &&
                    s >= 0 &&
                    s < 10
                )
              )
            ).sort((a, b) => a - b);
            const sourceSlotIndex =
              typeof item.sourceSlotIndex === 'number' &&
              validSlots.includes(item.sourceSlotIndex)
                ? item.sourceSlotIndex
                : (validSlots[0] ?? 0);
            return {
              id: item.id,
              name: item.name.trim().slice(0, 80),
              stapleId:
                typeof item.stapleId === 'string' ? item.stapleId : undefined,
              sourceSlotIndex,
              slotIndexes: validSlots,
              isFullMeal: Boolean(item.isFullMeal),
            };
          })
          .filter((item) => item.slotIndexes.length >= 2)
      : [],
    dinnerServingsBySlot: sanitizeDinnerServings(rawState.dinnerServingsBySlot),
    plannedBreakfasts: sanitizeQuickMeals(rawState.plannedBreakfasts, 'breakfast'),
    plannedLunches: sanitizeQuickMeals(rawState.plannedLunches, 'lunch'),
    calendarMeals: sanitizeCalendarMeals(rawState.calendarMeals),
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
  if (restored.batchPrepItems.length > 0) {
    parts.push(`${restored.batchPrepItems.length} batch plans`);
  }
  const daytimeCount =
    restored.plannedBreakfasts.length + restored.plannedLunches.length;
  if (daytimeCount > 0) {
    parts.push(`${daytimeCount} breakfast/lunch picks`);
  }
  const calDays = Object.keys(restored.calendarMeals).length;
  if (calDays > 0) {
    parts.push(`${calDays} calendar days`);
  }
  return {
    state: restored,
    summary: `Restored ${parts.join(', ')}.`,
  };
}

const SYNC_HASH_PREFIX = '#sync=';
const MAX_SYNC_ENCODED_LEN = 250_000;
const MAX_SYNC_JSON_LEN = 1_000_000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function buildCompactSyncPayload(state: AppState): string {
  const { cachedLiveDeals: _omitCached, liveSearchSources: _omitSources, ...portable } = state;
  const envelope: HeartAndHomeBackupFile = {
    app: 'Heart and Home',
    version: 1,
    exportedAt: new Date().toISOString(),
    state: {
      ...portable,
      cachedLiveDeals: [],
      liveSearchSources: [],
    },
  };
  return JSON.stringify(envelope);
}

export async function createDeviceSyncCode(state: AppState): Promise<string> {
  const json = buildCompactSyncPayload(state);
  const rawBytes = new TextEncoder().encode(json);

  if (typeof CompressionStream !== 'undefined') {
    try {
      const stream = new Blob([rawBytes])
        .stream()
        .pipeThrough(new CompressionStream('gzip'));
      const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
      return `gz.${bytesToBase64Url(compressed)}`;
    } catch {
      // Fallback to uncompressed UTF-8 base64url
    }
  }

  return `js.${bytesToBase64Url(rawBytes)}`;
}

export async function createDeviceSyncLink(state: AppState): Promise<string> {
  const code = await createDeviceSyncCode(state);
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}${SYNC_HASH_PREFIX}${code}`;
}

export async function parseDeviceSyncInput(rawInput: string): Promise<{
  state: AppState;
  summary: string;
}> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Paste a Heart and Home sync link or code first.');
  }

  // Extract payload after #sync= if a full URL or hash was pasted
  let code = trimmed;
  const hashIdx = trimmed.indexOf(SYNC_HASH_PREFIX);
  if (hashIdx !== -1) {
    code = trimmed.slice(hashIdx + SYNC_HASH_PREFIX.length).trim();
  }

  if (code.length > MAX_SYNC_ENCODED_LEN) {
    throw new Error('That sync code is too large to import safely. Use JSON backup instead.');
  }

  let jsonText: string;
  if (code.startsWith('gz.')) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error(
        'This browser cannot decompress sync links. Use Export/Import Backup (.json) instead.'
      );
    }
    try {
      const bytes = base64UrlToBytes(code.slice(3));
      const stream = new Blob([bytes.buffer as ArrayBuffer])
        .stream()
        .pipeThrough(new DecompressionStream('gzip'));
      const decompressed = await new Response(stream).text();
      if (decompressed.length > MAX_SYNC_JSON_LEN) {
        throw new Error('Sync data exceeded safe size limit.');
      }
      jsonText = decompressed;
    } catch {
      throw new Error('Could not read that sync link. Make sure the full link or code was copied.');
    }
  } else if (code.startsWith('js.')) {
    try {
      const bytes = base64UrlToBytes(code.slice(3));
      jsonText = new TextDecoder('utf-8').decode(bytes);
      if (jsonText.length > MAX_SYNC_JSON_LEN) {
        throw new Error('Sync data exceeded safe size limit.');
      }
    } catch {
      throw new Error('Could not read that sync code. Make sure the full code was copied.');
    }
  } else {
    throw new Error('That does not look like a Heart and Home sync link or code.');
  }

  return parseAndValidateBackup(jsonText);
}

export async function readPendingSyncFromLocationHash(): Promise<{
  state: AppState;
  summary: string;
} | null> {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  if (!hash || !hash.startsWith(SYNC_HASH_PREFIX)) return null;
  return parseDeviceSyncInput(hash);
}
