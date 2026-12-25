export type Aisle =
  | 'Produce'
  | 'Dairy'
  | 'Meat'
  | 'Dry Goods'
  | 'Frozen'
  | 'Cooking Supplies'
  | 'Sauces'
  | 'Cleaning & Laundry'
  | 'Toiletries & Paper'
  | 'Household & Pet';

export type StoreBanner =
  | 'No Frills'
  | 'FreshCo'
  | 'Food Basics'
  | 'Walmart'
  | 'Giant Tiger'
  | 'Shoppers Drug Mart'
  | 'Sobeys'
  | 'Zehrs';

export type RestockCycle =
  | 'weekly'
  | 'biweekly'
  | 'monthly'
  | 'six_weeks'
  | 'as_needed';

export type DietaryTag = 'Vegetarian' | 'Gluten-Free' | 'Kid-Friendly';

export type TabId =
  | 'food'
  | 'supplies'
  | 'meals'
  | 'favorites'
  | 'shopping'
  | 'deals';

export interface Staple {
  id: string;
  name: string;
  aisle: Aisle;
  packageSize: string;
  isWholePackageProduce: boolean;
  taxableHST: boolean;
  restockCycle?: RestockCycle;
  isCustom?: boolean;
}

export interface CustomGroceryItem {
  id: string;
  name: string;
  aisle: Aisle;
  packageSize: string;
  estimatedPrice: number;
  taxableHST: boolean;
}

export interface ManualShoppingItem {
  id: string;
  source: 'pantry' | 'deal' | 'custom';
  stapleId?: string;
  dealId?: string;
  name: string;
  aisle: Aisle;
  packageSize: string;
  quantity: number;
  storeBanner?: StoreBanner;
  customStoreName?: string;
  brandName?: string;
  regularPrice?: number;
  estimatedPrice: number;
  taxableHST: boolean;
  checked: boolean;
}

export interface GroundedSource {
  url: string;
  title?: string;
}

export type LiveSearchMode = 'exact_flyer' | 'live_search' | 'estimated_regional';

export type SubscriptionTier = 'free' | 'essential' | 'pro';

export interface Deal {
  id: string;
  stapleId: string;
  banner: StoreBanner;
  storeDisplayName?: string;
  cityArea?: string;
  brandName: string;
  exactSizeWeight: string;
  regularPrice: number;
  salePrice: number;
  validDates: string;
  source?: 'live' | 'estimate';
  flyerTitle?: string;
  saleStory?: string;
  flyerUrl?: string;
  clippingImageUrl?: string;
}

export interface NutritionInfo {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sodiumMg: number;
}

export interface Recipe {
  id: string;
  title: string;
  tags: string[];
  servings: number;
  prepMinutes: number;
  activePrepMinutes?: number;
  cookMinutes?: number;
  nutritionPerServing?: NutritionInfo;
  stapleIds: string[];
  customIngredients?: string[];
  leftoverPartnerStapleId: string | null;
  steps: string[];
  sourceUrl?: string;
  isCustom?: boolean;
}

export interface PantryEntry {
  haveIt: boolean;
  useSoon: boolean;
  fromLastWeek: boolean;
  restockCycle?: RestockCycle;
  lastPurchasedDate?: string; // YYYY-MM-DD
}

export interface CookedLeftover {
  id: string;
  dishName: string;
  portions: 1 | 2 | 3 | 4;
  madeOn: string; // YYYY-MM-DD
  plannedSlotIndex?: number | null; // 0-based dinner slot index when assigned to a meal later in the week
  note?: string;
}

export interface BatchPrepItem {
  id: string;
  name: string;
  stapleId?: string;
  sourceSlotIndex: number; // 0-based dinner slot where the batch is cooked
  slotIndexes: number[]; // all 0-based dinner slots sharing this batch
  isFullMeal?: boolean; // true when one whole dinner is doubled across multiple nights
}

export type QuickMealKind = 'breakfast' | 'lunch';

export type MealPeriod = 'breakfast' | 'lunch' | 'dinner';

export interface MealSlotSelection {
  period: MealPeriod;
  index: number; // 0-based (0..6)
}

export interface CalendarMealEntry {
  id: string;
  title: string;
  recipeId?: string;
  servings?: 2 | 4 | 6;
  source: 'recipe' | 'quick' | 'leftover' | 'custom';
  leftoverId?: string;
}

export interface CalendarDayMeals {
  breakfast: CalendarMealEntry[];
  lunch: CalendarMealEntry[];
  dinner: CalendarMealEntry[];
}

export interface QuickMealItem {
  id: string;
  kind: QuickMealKind;
  title: string;
  days: number; // 1..7 days planned this week
  stapleIds: string[];
  source: 'preset' | 'custom' | 'leftover' | 'dinner-leftover';
  leftoverId?: string;
  dinnerSlotIndex?: number;
  recipeId?: string;
}

export interface ShoppingHistoryItem {
  stapleId: string;
  name: string;
  aisle: Aisle;
  packageSize: string;
  isWholePackageProduce: boolean;
  estimatedPaid: number;
}

export interface ShoppingSnapshot {
  id: string;
  shoppedAt: string; // ISO date string
  dateLabel: string;
  homeStore: StoreBanner;
  dinnerTitles: string[];
  regularTotal: number;
  paidTotal: number;
  savedAmount: number;
  items: ShoppingHistoryItem[];
}

export interface AppState {
  pantry: Record<string, PantryEntry>;
  cookedLeftovers: CookedLeftover[];
  eatSoonThresholdDays: 3 | 4;
  dietaryFilters: DietaryTag[];
  useLeftoversNight: boolean;
  homeStore: StoreBanner;
  acceptedBannersByStore: Record<StoreBanner, StoreBanner[]>;
  budgetCap: number;
  budgetCapActive: boolean;
  swappedRecipeIds: string[];
  demoTrialUnlocked: boolean;
  pausedForTightWeek: boolean;
  monthlySavingsTotal: number;
  monthlySavingsMonth: string; // YYYY-MM
  shoppingHistory: ShoppingSnapshot[];
  checkedGroceryIds: string[];
  postalCode: string;
  liveDealsLastSynced: string | null;
  liveDealsCount: number;
  cachedLiveDeals: Deal[];
  liveSearchCity: string | null;
  liveSearchWeekLabel: string | null;
  liveSearchSources: GroundedSource[];
  liveDealsSyncedPostalCode: string | null;
  liveSearchMode: LiveSearchMode | null;
  subscriptionTier: SubscriptionTier;
  itemPriceCapActive: boolean;
  itemPriceCap: number;
  customStaples: Staple[];
  hiddenStapleIds: string[];
  customGroceryItems: CustomGroceryItem[];
  customRecipes: Recipe[];
  favoriteRecipeIds: string[];
  shoppingList: ManualShoppingItem[];
  autoQueueDueRestocks: boolean;
  dismissedAutoQueueIds: string[];
  dismissedRunStapleIds: string[];
  dietaryRestrictions: string[];
  avoidIngredients: string[];
  specialDietaryNotes: string;
  watchlistTargets: Record<string, number>;
  batchPrepItems: BatchPrepItem[];
  dinnerServingsBySlot: Record<number, 2 | 4 | 6>;
  plannedBreakfasts: QuickMealItem[];
  plannedLunches: QuickMealItem[];
  calendarMeals: Record<string, CalendarDayMeals>;
}

export interface PlannedDinner {
  recipe: Recipe;
  slotIndex: number;
  useSoonCount: number;
  saleCount: number;
  liveSaleCount: number;
  haveCount: number;
  finishesBadge: string | null;
  isBudgetSwap: boolean;
  lockedPreview: boolean;
}

export interface StorePriceOffer {
  banner: StoreBanner;
  storeDisplayName?: string;
  brandName: string;
  exactSizeWeight: string;
  regularPrice: number;
  salePrice: number;
  source?: 'live' | 'estimate';
}

export interface StorePriceComparison {
  cheapestBanner: StoreBanner;
  cheapestStoreDisplayName?: string;
  cheapestPrice: number;
  unitSize: string;
  dealCount: number;
  offers: StorePriceOffer[];
}

export interface GroceryListItem {
  id: string;
  staple: Staple;
  mergedCount: number;
  quantity: number;
  unitDisplay: string;
  usedInRecipes: string[];
  regularPrice: number;
  homeStoreDeal: Deal | null;
  homeStorePrice: number;
  priceMatchDeal: Deal | null;
  effectivePrice: number;
  lineTotal: number;
  savingsVsRegular: number;
  priceMatchSavings: number;
  overItemCap: boolean;
  storeComparison?: StorePriceComparison | null;
  isCustom?: boolean;
  isRestock?: boolean;
  source: 'meal' | 'restock' | 'pantry' | 'deal' | 'custom';
  shoppingListItemId?: string;
  storeBanner?: StoreBanner;
  customStoreName?: string;
  brandName?: string;
  checked: boolean;
}

export interface BasketSummary {
  items: GroceryListItem[];
  byAisle: Record<Aisle, GroceryListItem[]>;
  regularSubtotal: number;
  regularHST: number;
  regularTotal: number;
  homeStoreSubtotal: number;
  homeStoreHST: number;
  homeStoreTotal: number;
  priceMatchSubtotal: number;
  priceMatchHST: number;
  priceMatchTotal: number;
  priceMatchCount: number;
  taxableItemCount: number;
  overItemCapCount: number;
  groceryItemCount: number;
  householdItemCount: number;
}
