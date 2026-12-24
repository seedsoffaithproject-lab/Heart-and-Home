import {
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Lock,
  Minus,
  Package,
  Plus,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Store,
  Tag,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type {
  Aisle,
  AppState,
  BasketSummary,
  Deal,
  GroceryListItem,
  StoreBanner,
  TabId,
} from '../types';
import {
  AISLE_ORDER,
  getActiveDeals,
  getDealsForStaple,
  getRegularPriceEstimate,
  isHouseholdAisle,
} from '../utils/planner';
import { ALL_BANNERS, type ExactSearchQuotaInfo } from '../utils/storage';
import {
  FlashfoodTipBanner,
  isFlashfoodParticipatingStore,
} from './FlashfoodTipBanner';
import { LiveFlyerSearchCard } from './LiveFlyerSearchCard';
import { LoyaltyBadge } from './LoyaltyBadge';
import { NextRunBanner } from './NextRunBanner';
import { PriceMatchDeck } from './PriceMatchDeck';
import { TrialBanner } from './TrialBanner';

interface ShoppingListScreenProps {
  state: AppState;
  basket: BasketSummary;
  budgetSwapsApplied: number;
  lowestPossibleReached: boolean;
  liveSearchLoading: boolean;
  liveSearchError: string | null;
  exactQuota: ExactSearchQuotaInfo;
  onUpdatePostalCode: (postalCode: string) => void;
  onSearchLiveDeals: (postalCode?: string, refresh?: boolean) => Promise<void>;
  onMarkItemBought: (item: GroceryListItem) => void;
  onRemoveRunItem: (item: GroceryListItem) => void;
  onRestoreDismissedRunItems: () => void;
  onUpdateQuantity: (item: GroceryListItem, delta: number) => void;
  onUpdateItemStore: (
    item: GroceryListItem,
    storeBanner: StoreBanner | undefined,
    customStoreName: string | undefined,
    deal?: Deal | null,
    fallbackPrice?: number
  ) => void;
  onAddCustomShoppingItem: (
    name: string,
    aisle: Aisle,
    packageSize: string,
    estimatedPrice: number,
    taxableHST: boolean
  ) => void;
  onUpdateBudgetCap: (cap: number) => void;
  onToggleBudgetCapActive: () => void;
  onUpdateItemPriceCap: (cap: number) => void;
  onToggleItemPriceCapActive: () => void;
  onUnlockDemo: () => void;
  onResumeFromPause: () => void;
  onNavigateTab: (tab: TabId) => void;
  onOpenFlyers?: () => void;
}

export const ShoppingListScreen: React.FC<ShoppingListScreenProps> = ({
  state,
  basket,
  budgetSwapsApplied,
  lowestPossibleReached,
  liveSearchLoading,
  liveSearchError,
  exactQuota,
  onUpdatePostalCode,
  onSearchLiveDeals,
  onMarkItemBought,
  onRemoveRunItem,
  onRestoreDismissedRunItems,
  onUpdateQuantity,
  onUpdateItemStore,
  onAddCustomShoppingItem,
  onUpdateBudgetCap,
  onToggleBudgetCapActive,
  onUpdateItemPriceCap,
  onToggleItemPriceCapActive,
  onUnlockDemo,
  onResumeFromPause,
  onNavigateTab,
  onOpenFlyers,
}) => {
  const [foodOpen, setFoodOpen] = useState(true);
  const [suppliesOpen, setSuppliesOpen] = useState(true);
  const [budgetPanelOpen, setBudgetPanelOpen] = useState(false);
  const [deckOpen, setDeckOpen] = useState(false);
  const [showDeckTrial, setShowDeckTrial] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customAisle, setCustomAisle] = useState<Aisle>('Dry Goods');
  const [customSize, setCustomSize] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customHST, setCustomHST] = useState(false);

  const [expandedCompareIds, setExpandedCompareIds] = useState<string[]>([]);
  const [editingOtherStoreId, setEditingOtherStoreId] = useState<string | null>(
    null
  );
  const [otherStoreDraft, setOtherStoreDraft] = useState('');

  const activeDeals = useMemo(() => getActiveDeals(state), [state]);
  const isFullUnlocked = state.demoTrialUnlocked && !state.pausedForTightWeek;

  const foodItems = useMemo(
    () =>
      basket.items
        .filter((item) => !isHouseholdAisle(item.staple.aisle))
        .sort((a, b) => a.staple.name.localeCompare(b.staple.name)),
    [basket.items]
  );

  const supplyItems = useMemo(
    () =>
      basket.items
        .filter((item) => isHouseholdAisle(item.staple.aisle))
        .sort((a, b) => a.staple.name.localeCompare(b.staple.name)),
    [basket.items]
  );

  const foodSubtotal = useMemo(
    () =>
      Number(
        foodItems.reduce((acc, item) => acc + item.lineTotal, 0).toFixed(2)
      ),
    [foodItems]
  );

  const suppliesSubtotal = useMemo(
    () =>
      Number(
        supplyItems.reduce((acc, item) => acc + item.lineTotal, 0).toFixed(2)
      ),
    [supplyItems]
  );

  const flashfoodStoreName = useMemo(() => {
    for (const item of basket.items) {
      const effectiveStore =
        item.customStoreName?.trim() || item.storeBanner || state.homeStore;
      if (isFlashfoodParticipatingStore(effectiveStore)) {
        return effectiveStore;
      }
    }
    if (basket.items.length === 0 && isFlashfoodParticipatingStore(state.homeStore)) {
      return state.homeStore;
    }
    return null;
  }, [basket.items, state.homeStore]);

  const toggleCompareRow = (id: string) => {
    setExpandedCompareIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleOpenDeck = () => {
    if (!isFullUnlocked) {
      setShowDeckTrial(true);
      return;
    }
    setDeckOpen(true);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) return;
    const parsedPrice = Number(customPrice);
    const safePrice =
      Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;
    onAddCustomShoppingItem(
      trimmed,
      customAisle,
      customSize.trim() || '1 item',
      safePrice,
      customHST
    );
    setCustomName('');
    setCustomSize('');
    setCustomPrice('');
    setCustomHST(false);
    setShowAddForm(false);
  };

  const handleStoreSelectChange = (
    item: GroceryListItem,
    value: string,
    dealsByBanner: Map<StoreBanner, Deal>,
    regEstimate: number
  ) => {
    if (value === '__other__') {
      setEditingOtherStoreId(item.id);
      setOtherStoreDraft(item.customStoreName ?? '');
      return;
    }

    setEditingOtherStoreId(null);
    if (value === '__any__') {
      onUpdateItemStore(item, undefined, undefined, null, regEstimate);
      return;
    }

    const banner = value as StoreBanner;
    const matchedDeal = dealsByBanner.get(banner) ?? null;
    onUpdateItemStore(
      item,
      banner,
      undefined,
      matchedDeal,
      matchedDeal ? matchedDeal.salePrice : regEstimate
    );
  };

  const renderSourceBadge = (item: GroceryListItem) => {
    const storeLabel = item.customStoreName?.trim() || item.storeBanner;
    if (item.source === 'deal') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#2F4234]">
          <Tag className="h-3 w-3" aria-hidden="true" />
          <span>{storeLabel ? `Flyer · ${storeLabel}` : 'Flyer Deal'}</span>
        </span>
      );
    }
    if (item.source === 'restock') {
      return (
        <span className="rounded-md bg-[#F3E5CF] px-1.5 py-0.5 text-[10px] font-semibold text-[#5C431E]">
          Due restock
        </span>
      );
    }
    if (item.source === 'pantry') {
      return (
        <span className="rounded-md bg-[#EFE9DF] px-1.5 py-0.5 text-[10px] font-semibold text-[#5B574F]">
          Ran out
        </span>
      );
    }
    if (item.source === 'meal') {
      return (
        <span className="rounded-md bg-[#EFE9DF] px-1.5 py-0.5 text-[10px] font-semibold text-[#5B574F]">
          Meal Plan
        </span>
      );
    }
    return (
      <span className="rounded-md bg-[#EFE9DF] px-1.5 py-0.5 text-[10px] font-semibold text-[#5B574F]">
        Custom
      </span>
    );
  };

  const renderItemRow = (item: GroceryListItem) => {
    const stapleDeals = !item.isCustom
      ? [...getDealsForStaple(item.staple.id, activeDeals)].sort(
          (a, b) => a.salePrice - b.salePrice
        )
      : [];
    const dealsByBanner = new Map<StoreBanner, Deal>();
    for (const d of stapleDeals) {
      if (!dealsByBanner.has(d.banner)) {
        dealsByBanner.set(d.banner, d);
      }
    }
    const bestDeal = stapleDeals[0] ?? null;
    const regEstimate = !item.isCustom
      ? getRegularPriceEstimate(item.staple.id, activeDeals)
      : item.effectivePrice;
    const currentStoreValue = item.customStoreName
      ? '__other__'
      : item.storeBanner ?? '__any__';
    const canSwitchToBest =
      bestDeal !== null && bestDeal.salePrice < item.effectivePrice;
    const compare = item.storeComparison;
    const isCompareExpanded = expandedCompareIds.includes(item.id);

    return (
      <li key={item.id} className="flex flex-col gap-2.5 px-4 py-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-semibold text-[#262522]">
                {item.staple.name}
              </span>
              {renderSourceBadge(item)}
              {(item.priceMatchDeal?.source === 'live' ||
                item.homeStoreDeal?.source === 'live') && (
                <span className="rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#2F4234]">
                  Exact flyer
                </span>
              )}
              {item.staple.taxableHST && (
                <span className="rounded-md bg-[#EFE9DF] px-1.5 py-0.5 text-[10px] font-medium text-[#5B574F]">
                  +13% HST
                </span>
              )}
              {item.overItemCap && (
                <span className="rounded-md bg-[#F3E5CF] px-1.5 py-0.5 text-[10px] font-semibold text-[#5C431E] tabular-nums">
                  Over ${state.itemPriceCap.toFixed(2)} cap
                </span>
              )}
              {state.watchlistTargets?.[item.staple.id] !== undefined &&
                item.effectivePrice <= state.watchlistTargets[item.staple.id] && (
                  <span className="rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#2F4234] tabular-nums">
                    Watchlist hit (≤ ${state.watchlistTargets[item.staple.id].toFixed(2)})
                  </span>
                )}
            </div>

            <p className="mt-0.5 text-xs text-[#5B574F]">
              {item.brandName ? `${item.brandName} · ` : ''}
              {item.isCustom
                ? item.staple.packageSize
                : `Need ${item.unitDisplay} · Buy ${item.staple.packageSize}`}{' '}
              · {item.staple.aisle}
            </p>

            {item.usedInRecipes.length > 0 && (
              <p className="mt-0.5 text-[11px] text-[#5B574F]">
                For: {item.usedInRecipes.join(', ')}
              </p>
            )}

            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {item.priceMatchDeal && !item.storeBanner && (
                <span className="inline-block rounded-md bg-[#E6EDE7] px-2 py-0.5 text-[11px] font-semibold text-[#2F4234] tabular-nums">
                  Match {item.priceMatchDeal.banner} $
                  {item.priceMatchDeal.salePrice.toFixed(2)}
                </span>
              )}

              {compare && (
                <button
                  type="button"
                  onClick={() => toggleCompareRow(item.id)}
                  aria-expanded={isCompareExpanded}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E6DFD3] bg-[#FAF7F2] px-2 py-0.5 text-[11px] font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF] tabular-nums"
                >
                  <Store
                    className="h-3 w-3 text-[#5E7563]"
                    aria-hidden="true"
                  />
                  <span>
                    Compare Stores:{' '}
                    {compare.cheapestStoreDisplayName ?? compare.cheapestBanner}{' '}
                    ${compare.cheapestPrice.toFixed(2)}
                  </span>
                  {compare.offers.length > 1 &&
                    (isCompareExpanded ? (
                      <ChevronUp
                        className="h-3 w-3 text-[#5B574F]"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronDown
                        className="h-3 w-3 text-[#5B574F]"
                        aria-hidden="true"
                      />
                    ))}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end">
            {/* Quantity stepper */}
            <div
              className="inline-flex items-center rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-0.5"
              role="group"
              aria-label={`Quantity for ${item.staple.name}`}
            >
              <button
                type="button"
                onClick={() => onUpdateQuantity(item, -1)}
                disabled={item.quantity <= 1}
                aria-label={`Decrease ${item.staple.name} quantity`}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#262522] transition-colors hover:bg-[#EFE9DF] disabled:opacity-35"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[26px] text-center text-xs font-semibold text-[#262522] tabular-nums">
                {item.quantity}
              </span>
              <button
                type="button"
                onClick={() => onUpdateQuantity(item, 1)}
                aria-label={`Increase ${item.staple.name} quantity`}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#262522] transition-colors hover:bg-[#EFE9DF]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Price */}
            <div className="min-w-[64px] text-right tabular-nums">
              <p className="text-sm font-bold text-[#262522]">
                ${item.lineTotal.toFixed(2)}
              </p>
              {item.quantity > 1 ? (
                <p className="text-[11px] text-[#5B574F]">
                  ${item.effectivePrice.toFixed(2)} ea
                </p>
              ) : (
                item.savingsVsRegular > 0 && (
                  <p className="text-[11px] text-[#5B574F] line-through">
                    ${item.regularPrice.toFixed(2)}
                  </p>
                )
              )}
            </div>

            {/* Bought -> Moves back into Food or Supplies tab & resets restock timer */}
            <button
              type="button"
              onClick={() => onMarkItemBought(item)}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#5E7563] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bought</span>
            </button>

            {/* Delete -> removes from current shopping run without altering master catalog */}
            <button
              type="button"
              onClick={() => onRemoveRunItem(item)}
              aria-label={`Remove ${item.staple.name} from current shopping run`}
              className="flex h-[38px] w-[38px] items-center justify-center rounded-xl bg-[#EFE9DF] text-[#5B574F] transition-colors hover:bg-[#E6DFD3] hover:text-[#262522]"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Store Picker Row */}
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor={`store-select-${item.id}`}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5B574F]"
          >
            <Store className="h-3 w-3" aria-hidden="true" />
            <span>Buy at:</span>
          </label>
          <select
            id={`store-select-${item.id}`}
            value={currentStoreValue}
            onChange={(e) =>
              handleStoreSelectChange(
                item,
                e.target.value,
                dealsByBanner,
                regEstimate
              )
            }
            className="min-h-[32px] max-w-full rounded-lg border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none"
          >
            {Array.from(dealsByBanner.values())
              .sort((a, b) => a.salePrice - b.salePrice)
              .map((d, idx) => (
                <option key={d.id} value={d.banner}>
                  {d.storeDisplayName ?? d.banner} — ${d.salePrice.toFixed(2)}
                  {idx === 0 ? ' (Best deal)' : ''}
                </option>
              ))}
            {ALL_BANNERS.filter((b) => !dealsByBanner.has(b)).map((b) => (
              <option key={b} value={b}>
                {b}
                {!item.isCustom ? ` (Est. reg. $${regEstimate.toFixed(2)})` : ''}
              </option>
            ))}
            <option value="__any__">
              {item.priceMatchDeal
                ? `Price-match ${item.priceMatchDeal.storeDisplayName ?? item.priceMatchDeal.banner} ($${item.priceMatchDeal.salePrice.toFixed(2)})`
                : `${state.homeStore} / Best Match ($${item.homeStorePrice.toFixed(2)})`}
            </option>
            <option value="__other__">
              {item.customStoreName
                ? `${item.customStoreName} (Custom store)`
                : 'Other store (e.g. Metro)...'}
            </option>
          </select>

          <LoyaltyBadge
            storeName={item.customStoreName?.trim() || item.storeBanner || state.homeStore}
            compact
          />

          {canSwitchToBest && bestDeal && (
            <button
              type="button"
              onClick={() =>
                onUpdateItemStore(
                  item,
                  bestDeal.banner,
                  undefined,
                  bestDeal,
                  bestDeal.salePrice
                )
              }
              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#E6EDE7] px-2.5 text-[11px] font-semibold text-[#2F4234] transition-colors hover:bg-[#D7E3D9]"
            >
              <span>
                Switch to {bestDeal.storeDisplayName ?? bestDeal.banner} ($
                {bestDeal.salePrice.toFixed(2)})
              </span>
            </button>
          )}

          {editingOtherStoreId === item.id && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmedStore = otherStoreDraft.trim();
                if (!trimmedStore) return;
                onUpdateItemStore(item, undefined, trimmedStore, null, regEstimate);
                setEditingOtherStoreId(null);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={otherStoreDraft}
                onChange={(e) => setOtherStoreDraft(e.target.value)}
                placeholder="Store name (e.g. Metro)"
                aria-label="Custom store name"
                className="min-h-[32px] w-40 rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-xs text-[#262522] focus:border-[#5E7563] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!otherStoreDraft.trim()}
                className="min-h-[32px] rounded-lg bg-[#5E7563] px-2.5 text-xs font-semibold text-white disabled:opacity-45"
              >
                Save
              </button>
            </form>
          )}
        </div>

        {/* Expanded multi-store price comparison pills */}
        {compare && isCompareExpanded && (
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#EFE9DF] bg-[#FAF7F2] p-2 text-[11px] tabular-nums">
            {compare.offers.map((offer, idx) => (
              <span
                key={`${offer.storeDisplayName ?? offer.banner}-${offer.brandName}`}
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  idx === 0
                    ? 'bg-[#E6EDE7] text-[#2F4234]'
                    : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#5B574F]'
                }`}
              >
                {offer.storeDisplayName ?? offer.banner}: $
                {offer.salePrice.toFixed(2)} ({offer.exactSizeWeight})
                {offer.source === 'live' ? ' · Live' : ''}
              </span>
            ))}
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-5">
      {/* Persistent Next Run Estimate Banner */}
      <NextRunBanner basket={basket} homeStore={state.homeStore} />

      {/* Local Exact Flyer Pricing for Shopping List */}
      <LiveFlyerSearchCard
        state={state}
        searching={liveSearchLoading}
        error={liveSearchError}
        exactQuota={exactQuota}
        onUpdatePostalCode={onUpdatePostalCode}
        onSearchLiveDeals={onSearchLiveDeals}
        compact
        actionLabel="Sync Exact Prices"
      />

      {/* Header & Quick Actions */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-xl font-semibold text-[#262522]">
              Grocery / Shop List
            </h1>
            <p className="mt-0.5 text-xs text-[#5B574F]">
              Items to buy only — anything currently on hand in Food or Supplies is subtracted automatically. Tap <strong>Bought</strong> to return an item home and reset its timer.
            </p>
          </div>

          <div className="flex flex-wrap shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleOpenDeck}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
            >
              {!isFullUnlocked ? (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Price-Match Deck ({basket.priceMatchCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              aria-expanded={showAddForm}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3.5 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF] whitespace-nowrap"
            >
              <Plus className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
              <span>Add extra item</span>
            </button>
          </div>
        </div>

        <FlashfoodTipBanner storeName={flashfoodStoreName} className="mt-3" />

        {showDeckTrial && !isFullUnlocked && (
          <div className="mt-3">
            <TrialBanner
              pausedForTightWeek={state.pausedForTightWeek}
              onUnlockDemo={() => {
                onUnlockDemo();
                setShowDeckTrial(false);
              }}
              onResumeFromPause={() => {
                onResumeFromPause();
                setShowDeckTrial(false);
              }}
              contextLabel="Unlock the Checkout Price-Match Deck"
            />
          </div>
        )}

        {showAddForm && (
          <form
            onSubmit={handleAddSubmit}
            className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3.5 sm:grid-cols-12"
          >
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Item name (e.g. Paper Towels, Bananas)"
              aria-label="Extra shopping list item name"
              className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-4"
            />
            <select
              value={customAisle}
              onChange={(e) => {
                const nextAisle = e.target.value as Aisle;
                setCustomAisle(nextAisle);
                setCustomHST(isHouseholdAisle(nextAisle));
              }}
              aria-label="Extra shopping list item aisle"
              className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-sm font-medium text-[#262522] focus:border-[#5E7563] focus:outline-none sm:col-span-2"
            >
              {AISLE_ORDER.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={customSize}
              onChange={(e) => setCustomSize(e.target.value)}
              placeholder="Size (optional)"
              aria-label="Extra shopping list item size"
              className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-2"
            />
            <input
              type="number"
              min={0}
              max={200}
              step={0.01}
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
              placeholder="Est. $"
              aria-label="Extra shopping list item estimated price"
              className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-2"
            />
            <div className="flex items-center justify-between gap-2 sm:col-span-2">
              <label className="inline-flex items-center gap-1 text-xs font-medium text-[#5B574F]">
                <input
                  type="checkbox"
                  checked={customHST}
                  onChange={(e) => setCustomHST(e.target.checked)}
                  className="h-4 w-4 accent-[#5E7563]"
                />
                <span>13% HST</span>
              </label>
              <button
                type="submit"
                disabled={!customName.trim()}
                className="min-h-[40px] rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
              >
                Add
              </button>
            </div>
          </form>
        )}

        {/* Quick pick shortcuts + Budget Controls Toggle */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE9DF] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('food')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
            >
              <Package className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
              <span>Food tab</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('supplies')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
            >
              <ShoppingBag
                className="h-3.5 w-3.5 text-[#5E7563]"
                aria-hidden="true"
              />
              <span>Supplies tab</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenFlyers ? onOpenFlyers() : onNavigateTab('deals')
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
            >
              <Tag className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
              <span>Flyers</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBudgetPanelOpen((prev) => !prev)}
            aria-expanded={budgetPanelOpen}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#EFE9DF] px-3 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#E6DFD3]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
            <span>Budget &amp; HST Breakdown</span>
            {budgetPanelOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Collapsible Budget & HST Controls */}
        {budgetPanelOpen && (
          <div className="mt-3 space-y-4 border-t border-[#EFE9DF] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#262522]">
                  &ldquo;Hard Week&rdquo; Weekly Price Cap
                </h2>
                <p className="text-xs text-[#5B574F]">
                  Auto-swaps pricier meat or produce dinners for beans, eggs, rice &amp; frozen veg.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleBudgetCapActive}
                aria-pressed={state.budgetCapActive}
                className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                  state.budgetCapActive
                    ? 'bg-[#5E7563] text-white'
                    : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
                }`}
              >
                {state.budgetCapActive
                  ? `Weekly cap: $${state.budgetCap}`
                  : 'Enable weekly cap'}
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#5B574F] tabular-nums">
                <span>Slider: $25–$120</span>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#262522]">
                  <span>Custom weekly cap: CAD $</span>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    step={1}
                    value={state.budgetCap}
                    aria-label="Custom weekly budget cap in Canadian dollars"
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val > 0) {
                        onUpdateBudgetCap(Math.min(500, Math.max(10, Math.round(val))));
                      }
                    }}
                    className="min-h-[34px] w-20 rounded-lg border border-[#E6DFD3] bg-[#EFE9DF] px-2.5 text-sm font-bold text-[#262522] tabular-nums focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
                  />
                </label>
              </div>
              <input
                type="range"
                min={25}
                max={120}
                step={5}
                value={Math.min(120, Math.max(25, state.budgetCap))}
                aria-label="Hard Week budget cap slider in Canadian dollars"
                onChange={(e) => onUpdateBudgetCap(Number(e.target.value))}
                className="hh-slider w-full"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE9DF] pt-3">
              <div>
                <h3 className="text-sm font-semibold text-[#262522]">
                  Max Price Per Item
                </h3>
                <p className="text-xs text-[#5B574F]">
                  Flags items above your per-item target.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleItemPriceCapActive}
                  aria-pressed={state.itemPriceCapActive}
                  className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold transition-colors ${
                    state.itemPriceCapActive
                      ? 'bg-[#5E7563] text-white'
                      : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
                  }`}
                >
                  {state.itemPriceCapActive
                    ? `Item cap: $${state.itemPriceCap.toFixed(2)}`
                    : 'Enable item cap'}
                </button>
                <input
                  type="number"
                  min={0.5}
                  max={50}
                  step={0.5}
                  value={state.itemPriceCap}
                  aria-label="Custom per-item maximum price"
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (Number.isFinite(val) && val >= 0.5) {
                      onUpdateItemPriceCap(Math.min(50, Number(val.toFixed(2))));
                    }
                  }}
                  className="min-h-[36px] w-20 rounded-lg border border-[#E6DFD3] bg-[#EFE9DF] px-2.5 text-sm font-bold text-[#262522] tabular-nums focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF7F2] p-3 text-xs tabular-nums">
              <div>
                <p className="text-[#5B574F]">Subtotal</p>
                <p className="mt-0.5 text-sm font-bold text-[#262522]">
                  ${basket.priceMatchSubtotal.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-[#5B574F]">13% ON HST</p>
                <p className="mt-0.5 text-sm font-bold text-[#262522]">
                  ${basket.priceMatchHST.toFixed(2)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[#5B574F]">Est. Total</p>
                <p className="mt-0.5 text-base font-bold text-[#2F4234]">
                  ${basket.priceMatchTotal.toFixed(2)}
                </p>
              </div>
            </div>

            {state.budgetCapActive && budgetSwapsApplied > 0 && (
              <p className="rounded-xl bg-[#E6EDE7] px-3 py-2 text-xs font-medium text-[#2F4234]">
                Automatically swapped {budgetSwapsApplied}{' '}
                {budgetSwapsApplied === 1 ? 'dinner' : 'dinners'} to fit your $
                {state.budgetCap} cap.
              </p>
            )}

            {state.budgetCapActive &&
              lowestPossibleReached &&
              basket.priceMatchTotal > state.budgetCap && (
                <p className="rounded-xl bg-[#F3E5CF] px-3 py-2 text-xs font-medium text-[#5C431E]">
                  Lowest possible total for your active dietary toggles is $
                  {basket.priceMatchTotal.toFixed(2)}.
                </p>
              )}
          </div>
        )}
      </section>

      {/* Empty State vs. Two Collapsible Sections */}
      {basket.items.length === 0 ? (
        <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-6 text-center shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6EDE7] text-[#2F4234]">
            <ShoppingCart className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-3 font-display text-lg font-semibold text-[#262522]">
            Nothing left to buy right now
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#5B574F]">
            Everything for your meal plan and household restock schedule is already on hand in Food or Supplies. Tap <strong>Ran out</strong> on any item or pick deals from Flyers to add items here.
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {/* Collapsible Section 1: Food to Buy */}
          <section
            aria-label="Food to Buy"
            className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
          >
            <button
              type="button"
              onClick={() => setFoodOpen((prev) => !prev)}
              aria-expanded={foodOpen}
              className="flex w-full items-center justify-between gap-3 bg-[#EFE9DF] px-4 py-3 text-left transition-colors hover:bg-[#E6DFD3]/80"
            >
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-[#262522]">
                  Food to Buy
                </h2>
                <span className="rounded-full bg-[#FFFFFF] px-2 py-0.5 text-xs font-bold text-[#262522] tabular-nums">
                  {foodItems.length}
                </span>
              </div>

              <div className="flex items-center gap-3 tabular-nums">
                <span className="text-xs font-bold text-[#2F4234]">
                  Est. ${foodSubtotal.toFixed(2)}
                </span>
                {foodOpen ? (
                  <ChevronUp className="h-4 w-4 text-[#5B574F]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#5B574F]" aria-hidden="true" />
                )}
              </div>
            </button>

            {foodOpen &&
              (foodItems.length === 0 ? (
                <p className="px-4 py-4 text-sm text-[#5B574F]">
                  No food items to buy right now — your kitchen has what your meal plan needs.
                </p>
              ) : (
                <ul className="divide-y divide-[#EFE9DF]">
                  {foodItems.map((item) => renderItemRow(item))}
                </ul>
              ))}
          </section>

          {/* Collapsible Section 2: General Supplies to Buy */}
          <section
            aria-label="General Supplies to Buy"
            className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
          >
            <button
              type="button"
              onClick={() => setSuppliesOpen((prev) => !prev)}
              aria-expanded={suppliesOpen}
              className="flex w-full items-center justify-between gap-3 bg-[#EFE9DF] px-4 py-3 text-left transition-colors hover:bg-[#E6DFD3]/80"
            >
              <div className="flex flex-wrap items-center gap-2">
                <ShoppingBag
                  className="h-4 w-4 text-[#5E7563]"
                  aria-hidden="true"
                />
                <h2 className="font-display text-base font-semibold text-[#262522]">
                  General Supplies to Buy
                </h2>
                <span className="rounded-full bg-[#FFFFFF] px-2 py-0.5 text-xs font-bold text-[#262522] tabular-nums">
                  {supplyItems.length}
                </span>
                <span className="rounded-md bg-[#FFFFFF] px-1.5 py-0.5 text-[10px] font-semibold text-[#5B574F]">
                  +13% ON HST
                </span>
              </div>

              <div className="flex items-center gap-3 tabular-nums">
                <span className="text-xs font-bold text-[#2F4234]">
                  Est. ${suppliesSubtotal.toFixed(2)}
                </span>
                {suppliesOpen ? (
                  <ChevronUp className="h-4 w-4 text-[#5B574F]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#5B574F]" aria-hidden="true" />
                )}
              </div>
            </button>

            {suppliesOpen &&
              (supplyItems.length === 0 ? (
                <p className="px-4 py-4 text-sm text-[#5B574F]">
                  No household supplies to buy right now — check your Supplies tab to see restock timers.
                </p>
              ) : (
                <ul className="divide-y divide-[#EFE9DF]">
                  {supplyItems.map((item) => renderItemRow(item))}
                </ul>
              ))}
          </section>
        </div>
      )}

      {/* Restore skipped run items link */}
      {(state.dismissedRunStapleIds?.length ?? 0) > 0 && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={onRestoreDismissedRunItems}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#5B574F] underline decoration-[#E6DFD3] underline-offset-4 transition-colors hover:text-[#262522]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Restore {state.dismissedRunStapleIds.length} skipped{' '}
              {state.dismissedRunStapleIds.length === 1 ? 'item' : 'items'} to this
              run
            </span>
          </button>
        </div>
      )}

      <PriceMatchDeck
        open={deckOpen}
        homeStore={state.homeStore}
        items={basket.items}
        onClose={() => setDeckOpen(false)}
      />
    </div>
  );
};
