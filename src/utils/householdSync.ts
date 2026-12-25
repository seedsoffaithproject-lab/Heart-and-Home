import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AppState, StoreBanner } from '../types';
import {
  ALL_BANNERS,
  createDefaultState,
  getCurrentMonthKey,
  sanitizeDinnerServings,
  sanitizeQuickMeals,
} from './storage';
import { sanitizeCalendarMeals } from './calendar';

export interface HouseholdMetadata {
  id: string;
  name: string;
  ownerId: string;
  inviteCode: string;
}

export interface HouseholdMemberInfo {
  uid: string;
  displayName: string;
  role: 'owner' | 'member';
}

const MAX_DISPLAY_NAME = 40;
const MAX_HOUSEHOLD_NAME = 60;
const MAX_POSTAL_LEN = 12;
const MAX_HOME_STORE_LEN = 40;
const MAX_NOTES_LEN = 500;
const MAX_MONTH_LEN = 10;

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomChars(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return out;
}

export function generateHouseholdId(): string {
  return `HH${randomChars(8)}`;
}

export function generateInviteCode(): string {
  return randomChars(6);
}

export function formatShareCode(householdId: string, inviteCode: string): string {
  return `${householdId}-${inviteCode}`;
}

export function parseShareCode(raw: string): {
  householdId: string;
  inviteCode: string;
} | null {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  const parts = cleaned.split('-');
  if (parts.length !== 2) return null;
  const [householdId, inviteCode] = parts;
  if (!/^[A-Z0-9_]{4,64}$/.test(householdId)) return null;
  if (!/^[A-Z0-9]{4,16}$/.test(inviteCode)) return null;
  return { householdId, inviteCode };
}

function getSafeDisplayName(user: User): string {
  const raw = user.displayName?.trim() || user.email?.split('@')[0]?.trim() || 'Member';
  return raw.slice(0, MAX_DISPLAY_NAME);
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = stripUndefinedDeep(v);
    }
    return out as T;
  }
  return value;
}

/**
 * Serializes AppState into the exact strict native Map/List shape enforced
 * by firestore.rules and firebase-blueprint.json (no JSON.stringify blobs).
 */
export function buildFirestoreStatePayload(state: AppState, uid: string) {
  const clampNum = (val: unknown, fallback: number, min: number, max: number) => {
    const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
    return Math.min(max, Math.max(min, Number(n.toFixed(2))));
  };

  const strList = (val: unknown, max: number) =>
    Array.isArray(val)
      ? val.filter((x): x is string => typeof x === 'string').slice(0, max)
      : [];

  const mapList = (val: unknown, max: number) =>
    Array.isArray(val)
      ? stripUndefinedDeep(val.slice(0, max))
      : [];

  const safeAccepted = stripUndefinedDeep(state.acceptedBannersByStore ?? {});
  const safePantry = stripUndefinedDeep(state.pantry ?? {});
  const safeWatchlist = stripUndefinedDeep(state.watchlistTargets ?? {});
  const safeServings = stripUndefinedDeep(
    sanitizeDinnerServings(state.dinnerServingsBySlot)
  );

  return {
    updatedAt: serverTimestamp(),
    updatedBy: uid,
    homeStore: String(state.homeStore || 'No Frills').slice(0, MAX_HOME_STORE_LEN),
    postalCode: String(state.postalCode || '').slice(0, MAX_POSTAL_LEN),
    eatSoonThresholdDays: state.eatSoonThresholdDays === 4 ? 4 : 3,
    useLeftoversNight: Boolean(state.useLeftoversNight),
    budgetCap: clampNum(state.budgetCap, 60, 0, 5000),
    budgetCapActive: Boolean(state.budgetCapActive),
    itemPriceCap: clampNum(state.itemPriceCap, 5, 0, 500),
    itemPriceCapActive: Boolean(state.itemPriceCapActive),
    autoQueueDueRestocks: Boolean(state.autoQueueDueRestocks),
    specialDietaryNotes: String(state.specialDietaryNotes || '').slice(0, MAX_NOTES_LEN),
    monthlySavingsTotal: clampNum(state.monthlySavingsTotal, 0, 0, 100000),
    monthlySavingsMonth: String(state.monthlySavingsMonth || getCurrentMonthKey()).slice(
      0,
      MAX_MONTH_LEN
    ),
    pantry: safePantry,
    acceptedBannersByStore: safeAccepted,
    watchlistTargets: safeWatchlist,
    dinnerServingsBySlot: safeServings,
    calendarMeals: stripUndefinedDeep(sanitizeCalendarMeals(state.calendarMeals)),
    cookedLeftovers: mapList(state.cookedLeftovers, 100),
    shoppingList: mapList(state.shoppingList, 250),
    customStaples: mapList(state.customStaples, 200),
    customGroceryItems: mapList(state.customGroceryItems, 100),
    customRecipes: mapList(state.customRecipes, 150),
    batchPrepItems: mapList(state.batchPrepItems, 100),
    plannedBreakfasts: mapList(state.plannedBreakfasts, 50),
    plannedLunches: mapList(state.plannedLunches, 50),
    shoppingHistory: mapList(state.shoppingHistory, 10),
    swappedRecipeIds: strList(state.swappedRecipeIds, 20),
    favoriteRecipeIds: strList(state.favoriteRecipeIds, 200),
    hiddenStapleIds: strList(state.hiddenStapleIds, 200),
    checkedGroceryIds: strList(state.checkedGroceryIds, 300),
    dismissedAutoQueueIds: strList(state.dismissedAutoQueueIds, 200),
    dismissedRunStapleIds: strList(state.dismissedRunStapleIds, 200),
    dietaryFilters: strList(state.dietaryFilters, 10),
    dietaryRestrictions: strList(state.dietaryRestrictions, 30),
    avoidIngredients: strList(state.avoidIngredients, 50),
  };
}

export function getSyncStateFingerprint(state: AppState): string {
  return JSON.stringify({
    homeStore: state.homeStore,
    postalCode: state.postalCode,
    eatSoonThresholdDays: state.eatSoonThresholdDays,
    useLeftoversNight: state.useLeftoversNight,
    budgetCap: state.budgetCap,
    budgetCapActive: state.budgetCapActive,
    itemPriceCap: state.itemPriceCap,
    itemPriceCapActive: state.itemPriceCapActive,
    autoQueueDueRestocks: state.autoQueueDueRestocks,
    specialDietaryNotes: state.specialDietaryNotes,
    monthlySavingsTotal: state.monthlySavingsTotal,
    monthlySavingsMonth: state.monthlySavingsMonth,
    pantry: state.pantry,
    acceptedBannersByStore: state.acceptedBannersByStore,
    watchlistTargets: state.watchlistTargets,
    dinnerServingsBySlot: state.dinnerServingsBySlot,
    calendarMeals: state.calendarMeals,
    cookedLeftovers: state.cookedLeftovers,
    shoppingList: state.shoppingList,
    customStaples: state.customStaples,
    customGroceryItems: state.customGroceryItems,
    customRecipes: state.customRecipes,
    batchPrepItems: state.batchPrepItems,
    plannedBreakfasts: state.plannedBreakfasts,
    plannedLunches: state.plannedLunches,
    shoppingHistory: state.shoppingHistory,
    swappedRecipeIds: state.swappedRecipeIds,
    favoriteRecipeIds: state.favoriteRecipeIds,
    hiddenStapleIds: state.hiddenStapleIds,
    checkedGroceryIds: state.checkedGroceryIds,
    dismissedAutoQueueIds: state.dismissedAutoQueueIds,
    dismissedRunStapleIds: state.dismissedRunStapleIds,
    dietaryFilters: state.dietaryFilters,
    dietaryRestrictions: state.dietaryRestrictions,
    avoidIngredients: state.avoidIngredients,
  });
}

export function mergeRemoteStateIntoLocal(
  local: AppState,
  remote: Record<string, unknown>
): AppState {
  const defaults = createDefaultState();
  const safeHomeStore: StoreBanner = ALL_BANNERS.includes(
    remote.homeStore as StoreBanner
  )
    ? (remote.homeStore as StoreBanner)
    : local.homeStore;

  const mergedAccepted = { ...defaults.acceptedBannersByStore };
  if (
    remote.acceptedBannersByStore &&
    typeof remote.acceptedBannersByStore === 'object' &&
    !Array.isArray(remote.acceptedBannersByStore)
  ) {
    const rawAccepted = remote.acceptedBannersByStore as Record<string, unknown>;
    for (const banner of ALL_BANNERS) {
      const list = rawAccepted[banner];
      if (Array.isArray(list)) {
        mergedAccepted[banner] = list.filter(
          (b): b is StoreBanner =>
            b !== banner && ALL_BANNERS.includes(b as StoreBanner)
        );
      }
    }
  }

  return {
    ...local,
    homeStore: safeHomeStore,
    postalCode:
      typeof remote.postalCode === 'string' && remote.postalCode.trim()
        ? remote.postalCode
        : local.postalCode,
    eatSoonThresholdDays: remote.eatSoonThresholdDays === 4 ? 4 : 3,
    useLeftoversNight: Boolean(remote.useLeftoversNight),
    budgetCap:
      typeof remote.budgetCap === 'number' && Number.isFinite(remote.budgetCap)
        ? remote.budgetCap
        : local.budgetCap,
    budgetCapActive: Boolean(remote.budgetCapActive),
    itemPriceCap:
      typeof remote.itemPriceCap === 'number' && Number.isFinite(remote.itemPriceCap)
        ? remote.itemPriceCap
        : local.itemPriceCap,
    itemPriceCapActive: Boolean(remote.itemPriceCapActive),
    autoQueueDueRestocks:
      typeof remote.autoQueueDueRestocks === 'boolean'
        ? remote.autoQueueDueRestocks
        : local.autoQueueDueRestocks,
    specialDietaryNotes:
      typeof remote.specialDietaryNotes === 'string'
        ? remote.specialDietaryNotes
        : '',
    monthlySavingsTotal:
      typeof remote.monthlySavingsTotal === 'number' &&
      Number.isFinite(remote.monthlySavingsTotal)
        ? remote.monthlySavingsTotal
        : local.monthlySavingsTotal,
    monthlySavingsMonth:
      typeof remote.monthlySavingsMonth === 'string'
        ? remote.monthlySavingsMonth
        : local.monthlySavingsMonth,
    pantry:
      remote.pantry && typeof remote.pantry === 'object' && !Array.isArray(remote.pantry)
        ? (remote.pantry as AppState['pantry'])
        : local.pantry,
    acceptedBannersByStore: mergedAccepted,
    watchlistTargets:
      remote.watchlistTargets &&
      typeof remote.watchlistTargets === 'object' &&
      !Array.isArray(remote.watchlistTargets)
        ? (remote.watchlistTargets as AppState['watchlistTargets'])
        : {},
    dinnerServingsBySlot: sanitizeDinnerServings(remote.dinnerServingsBySlot),
    calendarMeals: sanitizeCalendarMeals(remote.calendarMeals),
    cookedLeftovers: Array.isArray(remote.cookedLeftovers)
      ? (remote.cookedLeftovers as AppState['cookedLeftovers'])
      : [],
    shoppingList: Array.isArray(remote.shoppingList)
      ? (remote.shoppingList as AppState['shoppingList'])
      : [],
    customStaples: Array.isArray(remote.customStaples)
      ? (remote.customStaples as AppState['customStaples'])
      : [],
    customGroceryItems: Array.isArray(remote.customGroceryItems)
      ? (remote.customGroceryItems as AppState['customGroceryItems'])
      : [],
    customRecipes: Array.isArray(remote.customRecipes)
      ? (remote.customRecipes as AppState['customRecipes'])
      : [],
    batchPrepItems: Array.isArray(remote.batchPrepItems)
      ? (remote.batchPrepItems as AppState['batchPrepItems'])
      : [],
    plannedBreakfasts: sanitizeQuickMeals(remote.plannedBreakfasts, 'breakfast'),
    plannedLunches: sanitizeQuickMeals(remote.plannedLunches, 'lunch'),
    shoppingHistory: Array.isArray(remote.shoppingHistory)
      ? (remote.shoppingHistory as AppState['shoppingHistory'])
      : local.shoppingHistory,
    swappedRecipeIds: Array.isArray(remote.swappedRecipeIds)
      ? (remote.swappedRecipeIds as string[])
      : [],
    favoriteRecipeIds: Array.isArray(remote.favoriteRecipeIds)
      ? (remote.favoriteRecipeIds as string[])
      : [],
    hiddenStapleIds: Array.isArray(remote.hiddenStapleIds)
      ? (remote.hiddenStapleIds as string[])
      : [],
    checkedGroceryIds: Array.isArray(remote.checkedGroceryIds)
      ? (remote.checkedGroceryIds as string[])
      : [],
    dismissedAutoQueueIds: Array.isArray(remote.dismissedAutoQueueIds)
      ? (remote.dismissedAutoQueueIds as string[])
      : [],
    dismissedRunStapleIds: Array.isArray(remote.dismissedRunStapleIds)
      ? (remote.dismissedRunStapleIds as string[])
      : [],
    dietaryFilters: Array.isArray(remote.dietaryFilters)
      ? (remote.dietaryFilters as AppState['dietaryFilters'])
      : [],
    dietaryRestrictions: Array.isArray(remote.dietaryRestrictions)
      ? (remote.dietaryRestrictions as string[])
      : [],
    avoidIngredients: Array.isArray(remote.avoidIngredients)
      ? (remote.avoidIngredients as string[])
      : [],
  };
}

export async function loadActiveHouseholdId(uid: string): Promise<string | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return typeof data.householdId === 'string' && data.householdId.length >= 4
      ? data.householdId
      : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadHouseholdMetadata(
  householdId: string
): Promise<HouseholdMetadata | null> {
  const path = `households/${householdId}`;
  try {
    const snap = await getDoc(doc(db, 'households', householdId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: String(d.id ?? householdId),
      name: String(d.name ?? 'Our Household'),
      ownerId: String(d.ownerId ?? ''),
      inviteCode: String(d.inviteCode ?? ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadHouseholdMembers(
  householdId: string
): Promise<HouseholdMemberInfo[]> {
  const path = `households/${householdId}/members`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(25)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? d.id),
        displayName: String(data.displayName ?? 'Member'),
        role: data.role === 'owner' ? 'owner' : 'member',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createHousehold(
  user: User,
  name: string,
  initialState: AppState
): Promise<HouseholdMetadata> {
  const householdId = generateHouseholdId();
  const inviteCode = generateInviteCode();
  const cleanName = (name.trim() || 'Our Household').slice(0, MAX_HOUSEHOLD_NAME);
  const displayName = getSafeDisplayName(user);

  const householdRef = doc(db, 'households', householdId);
  const memberRef = doc(db, 'households', householdId, 'members', user.uid);
  const userRef = doc(db, 'users', user.uid);

  // Batch 1: atomically create household + owner member + user pointer
  try {
    const batch = writeBatch(db);
    batch.set(householdRef, {
      id: householdId,
      name: cleanName,
      ownerId: user.uid,
      inviteCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(memberRef, {
      uid: user.uid,
      displayName,
      role: 'owner',
      inviteCode,
      joinedAt: serverTimestamp(),
    });
    batch.set(userRef, {
      uid: user.uid,
      householdId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `households/${householdId}`);
  }

  // Step 2: write initial state now that owner member doc exists
  await pushHouseholdState(householdId, user.uid, initialState);

  return {
    id: householdId,
    name: cleanName,
    ownerId: user.uid,
    inviteCode,
  };
}

export async function joinHouseholdByCode(
  user: User,
  rawShareCode: string
): Promise<HouseholdMetadata> {
  const parsed = parseShareCode(rawShareCode);
  if (!parsed) {
    throw new Error('Please enter a valid household code (like HH8K2P9M4Q-7X3B).');
  }
  const { householdId, inviteCode } = parsed;
  const displayName = getSafeDisplayName(user);

  const memberRef = doc(db, 'households', householdId, 'members', user.uid);
  const userRef = doc(db, 'users', user.uid);

  // Step 1: create member doc verified against household's inviteCode in rules
  try {
    await setDoc(memberRef, {
      uid: user.uid,
      displayName,
      role: 'member',
      inviteCode,
      joinedAt: serverTimestamp(),
    });
  } catch (error) {
    throw new Error(
      'Could not join that household. Double-check the code or ask the owner for a fresh invite code.'
    );
  }

  // Step 2: link active household on user's private profile
  try {
    await setDoc(userRef, {
      uid: user.uid,
      householdId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }

  const meta = await loadHouseholdMetadata(householdId);
  if (!meta) {
    throw new Error('Joined household, but could not load household details.');
  }
  return meta;
}

export async function leaveHousehold(
  user: User,
  householdId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'households', householdId, 'members', user.uid));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `households/${householdId}/members/${user.uid}`
    );
  }
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      householdId: null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
  }
}

export async function pushHouseholdState(
  householdId: string,
  uid: string,
  state: AppState
): Promise<void> {
  const path = `households/${householdId}/state/current`;
  try {
    const payload = buildFirestoreStatePayload(state, uid);
    await setDoc(doc(db, 'households', householdId, 'state', 'current'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToHouseholdState(
  householdId: string,
  onData: (data: Record<string, unknown>, updatedBy: string | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `households/${householdId}/state/current`;
  return onSnapshot(
    doc(db, 'households', householdId, 'state', 'current'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      const updatedBy =
        typeof data.updatedBy === 'string' ? data.updatedBy : null;
      onData(data, updatedBy);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}
