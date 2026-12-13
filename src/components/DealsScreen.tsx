import {
  ArrowRight,
  Check,
  CheckCircle2,
  PauseCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { AppState, BasketSummary, Deal, StoreBanner } from '../types';
import { getActiveDeals, stapleMap } from '../utils/planner';
import { ALL_BANNERS } from '../utils/storage';

interface DealsScreenProps {
  state: AppState;
  basket: BasketSummary;
  syncingDeals: boolean;
  syncError: string | null;
  onSyncLiveDeals: (postalCode: string) => void;
  onToggleShoppingDeal: (deal: Deal) => void;
  onOpenShoppingList: () => void;
  onUpdateItemPriceCap: (cap: number) => void;
  onToggleItemPriceCapActive: () => void;
  onSelectHomeStore: (store: StoreBanner) => void;
  onToggleAcceptedBanner: (banner: StoreBanner) => void;
  onMarkWeekShopped: () => void;
  onBoughtLastWeekAction: (stapleId: string, action: 'still-have' | 'used-up') => void;
  onUnlockDemo: () => void;
  onTogglePauseForTightWeek: () => void;
  onResetToFreePreview: () => void;
}

export const DealsScreen: React.FC<DealsScreenProps> = ({
  state,
  basket,
  syncingDeals,
  syncError,
  onSyncLiveDeals,
  onToggleShoppingDeal,
  onOpenShoppingList,
  onUpdateItemPriceCap,
  onToggleItemPriceCapActive,
  onSelectHomeStore,
  onToggleAcceptedBanner,
  onMarkWeekShopped,
  onBoughtLastWeekAction,
  onUnlockDemo,
  onTogglePauseForTightWeek,
  onResetToFreePreview,
}) => {
  const [shoppedConfirmed, setShoppedConfirmed] = useState(false);
  const [postalInput, setPostalInput] = useState(state.postalCode);
  const [flyerBannerFilter, setFlyerBannerFilter] = useState<StoreBanner>(
    state.homeStore
  );

  const competingBanners = ALL_BANNERS.filter((b) => b !== state.homeStore);
  const acceptedForHome = state.acceptedBannersByStore[state.homeStore] ?? [];

  const latestHaul = state.shoppingHistory[0] ?? null;
  const totalSavedWithMatches = Math.max(
    0,
    Number((basket.regularTotal - basket.priceMatchTotal).toFixed(2))
  );

  const activeDeals = useMemo(() => getActiveDeals(state), [state]);

  const shoppingListIds = useMemo(
    () => new Set((state.shoppingList ?? []).map((item) => item.id)),
    [state.shoppingList]
  );

  const filteredFlyerDeals = useMemo(
    () =>
      activeDeals.filter(
        (d) =>
          d.banner === flyerBannerFilter &&
          (!state.itemPriceCapActive || d.salePrice <= state.itemPriceCap)
      ),
    [activeDeals, flyerBannerFilter, state.itemPriceCapActive, state.itemPriceCap]
  );

  const handleMarkShopped = () => {
    onMarkWeekShopped();
    setShoppedConfirmed(true);
    window.setTimeout(() => setShoppedConfirmed(false), 4000);
  };

  const handleSyncSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSyncLiveDeals(postalInput);
  };

  const formattedSyncTime = state.liveDealsLastSynced
    ? new Date(state.liveDealsLastSynced).toLocaleString('en-CA', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  return (
    <div className="space-y-6">
      {/* Running Monthly Savings Banner */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#E6EDE7] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#2F4234]">
              Monthly Grocery Savings
            </p>
            <p className="mt-0.5 font-display text-2xl font-bold text-[#2F4234] tabular-nums">
              CAD ${state.monthlySavingsTotal.toFixed(2)} saved this month
            </p>
          </div>
          <span className="rounded-xl bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#2F4234] tabular-nums">
            {state.shoppingHistory.length} / 8 weeks logged
          </span>
        </div>
      </section>

      {/* Home Store & Accepted Price-Match Checkboxes */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex items-center gap-2">
          <Store className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[#262522]">
            Your Home Store &amp; Price-Match Rules
          </h2>
        </div>

        <div className="mt-3">
          <p className="text-xs font-medium text-[#5B574F]">Home store</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ALL_BANNERS.map((banner) => {
              const active = state.homeStore === banner;
              return (
                <button
                  key={banner}
                  type="button"
                  onClick={() => {
                    onSelectHomeStore(banner);
                    setFlyerBannerFilter(banner);
                  }}
                  aria-pressed={active}
                  className={`min-h-[44px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#5E7563] text-white'
                      : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
                  }`}
                >
                  {banner}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 border-t border-[#EFE9DF] pt-4">
          <p className="text-xs font-medium text-[#5B574F]">
            Competing banners your local {state.homeStore} accepts for price matching:
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {competingBanners.map((banner) => {
              const checked = acceptedForHome.includes(banner);
              return (
                <button
                  key={banner}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => onToggleAcceptedBanner(banner)}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                    checked
                      ? 'border-[#5E7563] bg-[#E6EDE7] text-[#2F4234]'
                      : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#5B574F]'
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded border ${
                      checked
                        ? 'border-[#5E7563] bg-[#5E7563] text-white'
                        : 'border-[#5B574F] bg-white'
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" aria-hidden="true" />}
                  </span>
                  <span>{banner}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Side-by-side Estimated Basket Total & Mark Week Shopped */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <h2 className="font-display text-lg font-semibold text-[#262522]">
          Estimated Weekly Basket Summary
        </h2>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="rounded-xl bg-[#FAF7F2] p-3.5 border border-[#EFE9DF]">
            <p className="text-xs font-medium text-[#5B574F]">Regular Total</p>
            <p className="mt-1 text-xl font-bold text-[#262522] tabular-nums">
              ${basket.regularTotal.toFixed(2)}
            </p>
            <p className="mt-0.5 text-[11px] text-[#5B574F] tabular-nums">
              Incl. ${basket.regularHST.toFixed(2)} HST
            </p>
          </div>

          <div className="rounded-xl bg-[#EFE9DF] p-3.5">
            <p className="text-xs font-medium text-[#5B574F]">
              {state.homeStore} Deals
            </p>
            <p className="mt-1 text-xl font-bold text-[#262522] tabular-nums">
              ${basket.homeStoreTotal.toFixed(2)}
            </p>
            <p className="mt-0.5 text-[11px] text-[#5B574F] tabular-nums">
              Incl. ${basket.homeStoreHST.toFixed(2)} HST
            </p>
          </div>

          <div className="rounded-xl bg-[#E6EDE7] p-3.5">
            <p className="text-xs font-semibold text-[#2F4234]">
              With Price Matches
            </p>
            <p className="mt-1 text-xl font-bold text-[#2F4234] tabular-nums">
              ${basket.priceMatchTotal.toFixed(2)}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#2F4234] tabular-nums">
              Est. savings: ${totalSavedWithMatches.toFixed(2)}
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#5B574F]">
          Prices, 13% Ontario HST, and stock are editable sample estimates for Thu
          Dec 10 – Wed Dec 16, 2026 — please verify in store.
        </p>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={handleMarkShopped}
            disabled={basket.items.length === 0}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#5E7563] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>Mark week shopped</span>
          </button>

          {shoppedConfirmed && (
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F4234]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Saved haul &amp; carried whole-bag produce to Pantry!
            </p>
          )}
        </div>
      </section>

      {/* Bought Last Week section */}
      {latestHaul && (
        <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#262522]">
                Bought Last Week
              </h2>
              <p className="text-xs text-[#5B574F]">
                {latestHaul.dateLabel} · {latestHaul.homeStore} · Saved $
                {latestHaul.savedAmount.toFixed(2)}
              </p>
            </div>
          </div>

          <ul className="mt-3 divide-y divide-[#EFE9DF]">
            {latestHaul.items.map((item) => {
              const p = state.pantry[item.stapleId];
              const isStillInPantry = Boolean(p?.haveIt);
              return (
                <li
                  key={item.stapleId}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium text-[#262522]">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#5B574F]">
                      {item.packageSize} · Est. ${item.estimatedPaid.toFixed(2)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onBoughtLastWeekAction(item.stapleId, 'still-have')
                      }
                      className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isStillInPantry && p?.useSoon
                          ? 'bg-[#F3E5CF] text-[#5C431E]'
                          : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
                      }`}
                    >
                      Still have some
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onBoughtLastWeekAction(item.stapleId, 'used-up')
                      }
                      className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                        !isStillInPantry
                          ? 'bg-[#E6EDE7] text-[#2F4234]'
                          : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#5B574F] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      Used up
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {state.shoppingHistory.length > 1 && (
            <div className="mt-4 border-t border-[#EFE9DF] pt-3">
              <p className="text-xs font-semibold text-[#5B574F]">
                Recent Shopping History (last {state.shoppingHistory.length} weeks)
              </p>
              <ul className="mt-2 space-y-1.5">
                {state.shoppingHistory.slice(1).map((snap) => (
                  <li
                    key={snap.id}
                    className="flex items-center justify-between text-xs text-[#5B574F] tabular-nums"
                  >
                    <span>
                      {snap.dateLabel} · {snap.homeStore}
                    </span>
                    <span className="font-semibold text-[#2F4234]">
                      Saved ${snap.savedAmount.toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Weekly Flyer Deals & Live Online Sync */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#262522]">
              Weekly Flyer Deals (Online Sync)
            </h2>
            <p className="text-xs text-[#5B574F]">
              {state.liveDealsCount > 0 && formattedSyncTime
                ? `Synced ${state.liveDealsCount} live Ontario flyer deals for ${state.postalCode} (${formattedSyncTime}). Unmatched staples fall back to local estimates.`
                : 'Pulls live weekly flyer prices by Ontario postal code across No Frills, FreshCo, Food Basics, and Walmart.'}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSyncSubmit}
          className="mt-3 flex flex-wrap items-center gap-2"
        >
          <label className="sr-only" htmlFor="ontario-postal-code">
            Ontario postal code
          </label>
          <input
            id="ontario-postal-code"
            type="text"
            value={postalInput}
            onChange={(e) => setPostalInput(e.target.value.toUpperCase())}
            placeholder="M5V 2T6"
            maxLength={7}
            className="min-h-[44px] w-36 rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3.5 text-sm font-semibold uppercase tracking-wide text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
          />
          <button
            type="submit"
            disabled={syncingDeals}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${syncingDeals ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{syncingDeals ? 'Syncing flyers...' : 'Sync live flyers'}</span>
          </button>
        </form>

        {syncError && (
          <p className="mt-2 rounded-xl bg-[#F3E5CF] px-3 py-2 text-xs font-medium text-[#5C431E]">
            {syncError}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE9DF] pt-3">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {ALL_BANNERS.map((banner) => (
              <button
                key={banner}
                type="button"
                onClick={() => setFlyerBannerFilter(banner)}
                className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  flyerBannerFilter === banner
                    ? 'bg-[#5E7563] text-white'
                    : 'bg-[#EFE9DF] text-[#5B574F] hover:text-[#262522]'
                }`}
              >
                {banner}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleItemPriceCapActive}
              aria-pressed={state.itemPriceCapActive}
              className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                state.itemPriceCapActive
                  ? 'bg-[#5E7563] text-white'
                  : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
              }`}
            >
              {state.itemPriceCapActive
                ? `Max $${state.itemPriceCap.toFixed(2)}/item`
                : 'Max item price'}
            </button>
            <input
              type="number"
              min={0.5}
              max={50}
              step={0.5}
              value={state.itemPriceCap}
              aria-label="Filter flyer deals by maximum item price"
              onChange={(e) => {
                const val = Number(e.target.value);
                if (Number.isFinite(val) && val >= 0.5) {
                  onUpdateItemPriceCap(Math.min(50, Number(val.toFixed(2))));
                }
              }}
              className="min-h-[38px] w-18 rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-2.5 text-xs font-bold text-[#262522] tabular-nums focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
            />
          </div>
        </div>

        {state.shoppingList.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6DFD3] bg-[#E6EDE7] px-3.5 py-2.5">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#2F4234]">
              <ShoppingCart className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {state.shoppingList.length}{' '}
                {state.shoppingList.length === 1 ? 'item' : 'items'} in your
                Shopping List
              </span>
            </p>
            <button
              type="button"
              onClick={onOpenShoppingList}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#FFFFFF] px-3 text-xs font-semibold text-[#2F4234] transition-colors hover:bg-[#FAF7F2]"
            >
              <span>Open Shopping List</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {filteredFlyerDeals.length === 0 ? (
          <div className="mt-3 rounded-xl bg-[#FAF7F2] p-4 text-center text-xs text-[#5B574F]">
            No {flyerBannerFilter} deals at ${state.itemPriceCap.toFixed(2)} or
            less. Raise your item cap or turn off the filter to see all deals.
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-[#EFE9DF]">
            {filteredFlyerDeals.map((deal) => {
              const staple = stapleMap[deal.stapleId];
              const isLive = deal.source === 'live';
              const inList = shoppingListIds.has(`deal:${deal.id}`);
              return (
                <li
                  key={deal.id}
                  className="flex items-start justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-medium text-[#262522]">
                        {staple?.name ?? deal.stapleId}
                      </p>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          isLive
                            ? 'bg-[#E6EDE7] text-[#2F4234]'
                            : 'bg-[#EFE9DF] text-[#5B574F]'
                        }`}
                      >
                        {isLive ? 'Live flyer' : 'Estimate'}
                      </span>
                    </div>
                    <p className="text-xs text-[#5B574F]">
                      {deal.brandName} · {deal.exactSizeWeight} · {deal.validDates}
                    </p>
                    {deal.flyerTitle && (
                      <p className="mt-0.5 truncate text-[11px] text-[#5B574F]">
                        {deal.flyerTitle}
                        {deal.saleStory ? ` (${deal.saleStory})` : ''}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <div className="text-right tabular-nums">
                      <span className="inline-block rounded-lg bg-[#E6EDE7] px-2 py-0.5 text-xs font-bold text-[#2F4234]">
                        ${deal.salePrice.toFixed(2)}
                      </span>
                      <p className="mt-0.5 text-[11px] text-[#5B574F] line-through">
                        Reg. ${deal.regularPrice.toFixed(2)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleShoppingDeal(deal)}
                      aria-pressed={inList}
                      className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        inList
                          ? 'bg-[#5E7563] text-white hover:bg-[#4B5F50]'
                          : 'border border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                      }`}
                    >
                      {inList ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Plus
                          className="h-3.5 w-3.5 text-[#5E7563]"
                          aria-hidden="true"
                        />
                      )}
                      <span>{inList ? 'In list' : 'Add'}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Membership & Demo Controls Card */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#262522]">
              Membership &amp; Preview Controls
            </h2>
            <p className="mt-1 text-sm text-[#5B574F]">
              14-day free trial, then CAD $2.99/month (or CAD $29/year). Cancel
              or pause for a tight week anytime.
            </p>
          </div>
          <span
            className={`rounded-xl px-2.5 py-1 text-xs font-semibold ${
              state.pausedForTightWeek
                ? 'bg-[#F3E5CF] text-[#5C431E]'
                : state.demoTrialUnlocked
                ? 'bg-[#E6EDE7] text-[#2F4234]'
                : 'bg-[#EFE9DF] text-[#262522]'
            }`}
          >
            {state.pausedForTightWeek
              ? 'Paused for a tight week'
              : state.demoTrialUnlocked
              ? 'Full trial active (demo)'
              : 'Free preview'}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onUnlockDemo}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50]"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Preview full trial (demo)</span>
          </button>

          <button
            type="button"
            onClick={onTogglePauseForTightWeek}
            aria-pressed={state.pausedForTightWeek}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors ${
              state.pausedForTightWeek
                ? 'bg-[#F3E5CF] text-[#5C431E]'
                : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
            }`}
          >
            <PauseCircle className="h-4 w-4" aria-hidden="true" />
            <span>Pause for a tight week</span>
          </button>

          <button
            type="button"
            onClick={onResetToFreePreview}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#5B574F] transition-colors hover:bg-[#FAF7F2] hover:text-[#262522]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset to free preview</span>
          </button>
        </div>
      </section>
    </div>
  );
};
