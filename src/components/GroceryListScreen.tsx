import {
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Lock,
  Plus,
  SlidersHorizontal,
  Store,
  Trash2,
} from 'lucide-react';
import React, { useState } from 'react';
import type { Aisle, AppState, BasketSummary } from '../types';
import { AISLE_ORDER, isHouseholdAisle } from '../utils/planner';
import { NextRunBanner } from './NextRunBanner';
import { PriceMatchDeck } from './PriceMatchDeck';
import { TrialBanner } from './TrialBanner';

interface GroceryListScreenProps {
  state: AppState;
  basket: BasketSummary;
  budgetSwapsApplied: number;
  lowestPossibleReached: boolean;
  onToggleCheckedGrocery: (stapleId: string) => void;
  onAddCustomGroceryItem: (
    name: string,
    aisle: Aisle,
    packageSize: string,
    estimatedPrice: number,
    taxableHST: boolean
  ) => void;
  onRemoveCustomGroceryItem: (id: string) => void;
  onUpdateBudgetCap: (cap: number) => void;
  onToggleBudgetCapActive: () => void;
  onUpdateItemPriceCap: (cap: number) => void;
  onToggleItemPriceCapActive: () => void;
  onUnlockDemo: () => void;
  onResumeFromPause: () => void;
}

export const GroceryListScreen: React.FC<GroceryListScreenProps> = ({
  state,
  basket,
  budgetSwapsApplied,
  lowestPossibleReached,
  onToggleCheckedGrocery,
  onAddCustomGroceryItem,
  onRemoveCustomGroceryItem,
  onUpdateBudgetCap,
  onToggleBudgetCapActive,
  onUpdateItemPriceCap,
  onToggleItemPriceCapActive,
  onUnlockDemo,
  onResumeFromPause,
}) => {
  const [deckOpen, setDeckOpen] = useState(false);
  const [showDeckTrial, setShowDeckTrial] = useState(false);
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customAisle, setCustomAisle] = useState<Aisle>('Dry Goods');
  const [customSize, setCustomSize] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customHST, setCustomHST] = useState(false);
  const [expandedCompareIds, setExpandedCompareIds] = useState<string[]>([]);

  const toggleCompareRow = (id: string) => {
    setExpandedCompareIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) return;
    const parsedPrice = Number(customPrice);
    const safePrice =
      Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;
    onAddCustomGroceryItem(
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
    setShowAddCustom(false);
  };

  const isFullUnlocked = state.demoTrialUnlocked && !state.pausedForTightWeek;

  const handleOpenDeck = () => {
    if (!isFullUnlocked) {
      setShowDeckTrial(true);
      return;
    }
    setDeckOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Persistent Next Run Estimate Banner */}
      <NextRunBanner basket={basket} homeStore={state.homeStore} />

      {/* Top Action: Checkout Price-Match Deck */}
      <section className="space-y-3">
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#262522]">
              Checkout Price-Match Deck
            </h2>
            <p className="text-xs text-[#5B574F]">
              {basket.priceMatchCount > 0
                ? `${basket.priceMatchCount} exact brand & size flyer ${
                    basket.priceMatchCount === 1 ? 'match' : 'matches'
                  } found for ${state.homeStore}.`
                : `Comparing exact brand & size matches for ${state.homeStore}.`}
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenDeck}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#5E7563] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
          >
            {!isFullUnlocked ? (
              <Lock className="h-4 w-4" aria-hidden="true" />
            ) : (
              <CreditCard className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              Price-Match Deck ({basket.priceMatchCount})
            </span>
          </button>
        </div>

        {showDeckTrial && !isFullUnlocked && (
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
        )}
      </section>

      {/* Optional Weekly & Per-Item Price Caps */}
      <section className="space-y-4 rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFE9DF] text-[#5E7563]">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-[#262522]">
                &ldquo;Hard Week&rdquo; Weekly Price Cap
              </h3>
              <p className="text-xs text-[#5B574F]">
                Optional — auto-swaps pricier meat or produce dinners for beans, eggs, rice &amp; frozen veg.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleBudgetCapActive}
            aria-pressed={state.budgetCapActive}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              state.budgetCapActive
                ? 'bg-[#5E7563] text-white'
                : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
            }`}
          >
            <span>
              {state.budgetCapActive
                ? `Weekly cap: $${state.budgetCap}`
                : 'Enable weekly cap'}
            </span>
          </button>
        </div>

        <div className="space-y-2 pt-1">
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
                className="min-h-[36px] w-20 rounded-lg border border-[#E6DFD3] bg-[#EFE9DF] px-2.5 text-sm font-bold text-[#262522] tabular-nums focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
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

        {/* Optional Per-Item Price Cap */}
        <div className="space-y-2.5 border-t border-[#EFE9DF] pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-[#262522]">
                Optional Max Price Per Item
              </h4>
              <p className="text-xs text-[#5B574F]">
                Prioritizes budget ingredients and flags items over your limit.
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleItemPriceCapActive}
              aria-pressed={state.itemPriceCapActive}
              className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                state.itemPriceCapActive
                  ? 'bg-[#5E7563] text-white'
                  : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
              }`}
            >
              {state.itemPriceCapActive
                ? `Item cap: $${state.itemPriceCap.toFixed(2)}`
                : 'Enable item cap'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[3, 5, 8].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onUpdateItemPriceCap(preset)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold tabular-nums transition-colors ${
                  state.itemPriceCapActive && state.itemPriceCap === preset
                    ? 'bg-[#E6EDE7] text-[#2F4234]'
                    : 'bg-[#EFE9DF] text-[#5B574F] hover:text-[#262522]'
                }`}
              >
                ${preset.toFixed(0)} max
              </button>
            ))}

            <label className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-[#5B574F]">
              <span>Custom: $</span>
              <input
                type="number"
                min={0.5}
                max={50}
                step={0.5}
                value={state.itemPriceCap}
                aria-label="Custom per-item maximum price in Canadian dollars"
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val >= 0.5) {
                    onUpdateItemPriceCap(Math.min(50, Number(val.toFixed(2))));
                  }
                }}
                className="min-h-[36px] w-20 rounded-lg border border-[#E6DFD3] bg-[#EFE9DF] px-2.5 text-sm font-bold text-[#262522] tabular-nums focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Basket total & Ontario HST breakdown */}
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

        <p className="text-xs text-[#5B574F]">
          {basket.taxableItemCount > 0
            ? `13% Ontario HST applied only to ${basket.taxableItemCount} taxable household/toiletry or snack ${
                basket.taxableItemCount === 1 ? 'item' : 'items'
              }; basic groceries are zero-rated.`
            : 'All items in this basket are zero-rated basic groceries ($0.00 HST).'}
        </p>

        {state.budgetCapActive && budgetSwapsApplied > 0 && (
          <p className="rounded-xl bg-[#E6EDE7] px-3 py-2 text-xs font-medium text-[#2F4234]">
            Automatically swapped {budgetSwapsApplied}{' '}
            {budgetSwapsApplied === 1 ? 'dinner' : 'dinners'} to keep your
            basket within your ${state.budgetCap} cap.
          </p>
        )}

        {state.budgetCapActive &&
          lowestPossibleReached &&
          basket.priceMatchTotal > state.budgetCap && (
            <p className="rounded-xl bg-[#F3E5CF] px-3 py-2 text-xs font-medium text-[#5C431E]">
              Lowest possible total for your active dietary toggles is $
              {basket.priceMatchTotal.toFixed(2)}. Toggle items you already have
              in Pantry to lower it further.
            </p>
          )}

        {state.itemPriceCapActive && (
          <p
            className={`rounded-xl px-3 py-2 text-xs font-medium ${
              basket.overItemCapCount > 0
                ? 'bg-[#F3E5CF] text-[#5C431E]'
                : 'bg-[#E6EDE7] text-[#2F4234]'
            }`}
          >
            {basket.overItemCapCount > 0
              ? `${basket.overItemCapCount} ${
                  basket.overItemCapCount === 1 ? 'item is' : 'items are'
                } above your $${state.itemPriceCap.toFixed(2)}/item cap (highlighted below).`
              : `Every item on your list is $${state.itemPriceCap.toFixed(2)} or less.`}
          </p>
        )}
      </section>

      {/* Itemized Grocery & Household Run List by Aisle */}
      <section aria-labelledby="grocery-items-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3
              id="grocery-items-heading"
              className="font-display text-lg font-semibold text-[#262522]"
            >
              Items to Buy
            </h3>
            <span className="text-xs font-medium text-[#5B574F] tabular-nums">
              {basket.groceryItemCount} groceries · {basket.householdItemCount}{' '}
              household essentials · Pantry subtracted
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowAddCustom((prev) => !prev)}
            aria-expanded={showAddCustom}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add extra item</span>
          </button>
        </div>

        {showAddCustom && (
          <form
            onSubmit={handleAddCustomSubmit}
            className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)] sm:grid-cols-12"
          >
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Extra item (e.g. Bread, Dish Soap, Apples)"
              aria-label="Custom grocery item name"
              className="min-h-[44px] rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3.5 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none sm:col-span-4"
            />
            <select
              value={customAisle}
              onChange={(e) => {
                const nextAisle = e.target.value as Aisle;
                setCustomAisle(nextAisle);
                if (isHouseholdAisle(nextAisle)) setCustomHST(true);
              }}
              aria-label="Custom grocery item aisle"
              className="min-h-[44px] rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3 text-sm font-medium text-[#262522] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none sm:col-span-2"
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
              placeholder="Size (e.g. 675 g)"
              aria-label="Custom grocery item size"
              className="min-h-[44px] rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none sm:col-span-2"
            />
            <input
              type="number"
              min={0}
              max={500}
              step={0.01}
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
              placeholder="Est. $"
              aria-label="Custom grocery item estimated price in Canadian dollars"
              className="min-h-[44px] rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] tabular-nums focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none sm:col-span-2"
            />
            <div className="flex items-center justify-between gap-2 sm:col-span-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B574F] whitespace-nowrap">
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
                className="min-h-[42px] rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
              >
                Add
              </button>
            </div>
          </form>
        )}

        {basket.items.length === 0 ? (
          <div className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-6 text-center">
            <p className="font-display text-base font-semibold text-[#262522]">
              Everything is already in your Pantry
            </p>
            <p className="mt-1 text-sm text-[#5B574F]">
              All ingredients for your active dinners and restock items are stocked.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {AISLE_ORDER.map((aisle) => {
              const aisleItems = basket.byAisle[aisle];
              if (aisleItems.length === 0) return null;

              return (
                <div
                  key={aisle}
                  className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
                >
                  <div className="flex items-center justify-between border-b border-[#E6DFD3] bg-[#EFE9DF] px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-[#262522]">
                        {aisle}
                      </h4>
                      {isHouseholdAisle(aisle) && (
                        <span className="rounded-md bg-[#FFFFFF] px-1.5 py-0.5 text-[10px] font-semibold text-[#5B574F]">
                          Household · +13% HST
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-medium text-[#5B574F] tabular-nums">
                      {aisleItems.length}{' '}
                      {aisleItems.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>

                  <ul className="divide-y divide-[#EFE9DF]">
                    {aisleItems.map((item) => {
                      const isChecked = state.checkedGroceryIds.includes(
                        item.staple.id
                      );
                      const compare = item.storeComparison;
                      const isCompareExpanded = expandedCompareIds.includes(
                        item.staple.id
                      );

                      return (
                        <li
                          key={item.staple.id}
                          className="flex flex-col gap-2 px-4 py-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleCheckedGrocery(item.staple.id)
                                }
                                aria-pressed={isChecked}
                                aria-label={`Mark ${item.staple.name} as ${
                                  isChecked ? 'needed' : 'checked'
                                }`}
                                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                                  isChecked
                                    ? 'border-[#5E7563] bg-[#5E7563] text-white'
                                    : 'border-[#E6DFD3] bg-[#FAF7F2] hover:border-[#5E7563]'
                                }`}
                              >
                                {isChecked && (
                                  <Check className="h-4 w-4" aria-hidden="true" />
                                )}
                              </button>

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p
                                    className={`text-sm font-semibold ${
                                      isChecked
                                        ? 'text-[#5B574F] line-through'
                                        : 'text-[#262522]'
                                    }`}
                                  >
                                    {item.staple.name}
                                  </p>
                                  {item.isRestock && (
                                    <span className="rounded-md bg-[#EFE9DF] px-1.5 py-0.5 text-[10px] font-semibold text-[#5B574F]">
                                      Restock
                                    </span>
                                  )}
                                </div>
                                <p className="mt-0.5 text-xs text-[#5B574F]">
                                  {item.isCustom
                                    ? `Extra item · ${item.staple.packageSize}`
                                    : `Need ${item.unitDisplay} · Buy ${item.staple.packageSize}`}
                                  {item.staple.taxableHST && ' · +13% HST'}
                                </p>

                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  {item.priceMatchDeal && (
                                    <span className="inline-block rounded-md bg-[#E6EDE7] px-2 py-0.5 text-[11px] font-semibold text-[#2F4234] tabular-nums">
                                      Match {item.priceMatchDeal.banner} $
                                      {item.priceMatchDeal.salePrice.toFixed(2)}
                                    </span>
                                  )}
                                  {item.overItemCap && (
                                    <span className="inline-block rounded-md bg-[#F3E5CF] px-2 py-0.5 text-[11px] font-semibold text-[#5C431E] tabular-nums">
                                      Over ${state.itemPriceCap.toFixed(2)} cap
                                    </span>
                                  )}
                                  {compare && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        toggleCompareRow(item.staple.id)
                                      }
                                      aria-expanded={isCompareExpanded}
                                      className="inline-flex items-center gap-1 rounded-md border border-[#E6DFD3] bg-[#FAF7F2] px-2 py-0.5 text-[11px] font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF] tabular-nums"
                                    >
                                      <Store
                                        className="h-3 w-3 text-[#5E7563]"
                                        aria-hidden="true"
                                      />
                                      <span>
                                        Compare Stores: {compare.cheapestBanner} $
                                        {compare.cheapestPrice.toFixed(2)}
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
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <div className="text-right tabular-nums">
                                <p className="text-sm font-bold text-[#262522]">
                                  ${item.effectivePrice.toFixed(2)}
                                </p>
                                {item.savingsVsRegular > 0 && (
                                  <p className="text-[11px] text-[#5B574F] line-through">
                                    ${item.regularPrice.toFixed(2)}
                                  </p>
                                )}
                              </div>

                              {item.isCustom && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRemoveCustomGroceryItem(item.staple.id)
                                  }
                                  aria-label={`Remove ${item.staple.name}`}
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EFE9DF] text-[#5B574F] transition-colors hover:bg-[#E6DFD3] hover:text-[#262522]"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          {compare && isCompareExpanded && (
                            <div className="ml-9 flex flex-wrap gap-1.5 rounded-xl border border-[#EFE9DF] bg-[#FAF7F2] p-2 text-[11px] tabular-nums">
                              {compare.offers.map((offer, idx) => (
                                <span
                                  key={`${offer.banner}-${offer.brandName}`}
                                  className={`rounded-md px-2 py-0.5 font-semibold ${
                                    idx === 0
                                      ? 'bg-[#E6EDE7] text-[#2F4234]'
                                      : 'bg-[#FFFFFF] text-[#5B574F] border border-[#E6DFD3]'
                                  }`}
                                >
                                  {offer.banner}: ${offer.salePrice.toFixed(2)} (
                                  {offer.exactSizeWeight})
                                </span>
                              ))}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <PriceMatchDeck
        open={deckOpen}
        homeStore={state.homeStore}
        items={basket.items}
        onClose={() => setDeckOpen(false)}
      />
    </div>
  );
};
