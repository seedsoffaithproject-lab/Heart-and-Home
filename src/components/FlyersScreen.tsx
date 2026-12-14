import {
  ArrowRight,
  Check,
  CreditCard,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Store,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { Aisle, AppState, Deal, StoreBanner } from '../types';
import {
  AISLE_ORDER,
  getActiveDeals,
  getDealFlyerUrl,
  getFlippBannerSearchUrl,
  stapleMap,
  STORE_FLYER_URLS,
} from '../utils/planner';
import { ALL_BANNERS } from '../utils/storage';

interface FlyersScreenProps {
  state: AppState;
  syncingDeals: boolean;
  syncError: string | null;
  onSyncLiveDeals: (postalCode: string) => void;
  onToggleShoppingDeal: (deal: Deal) => void;
  onOpenShoppingList: () => void;
  onUpdateItemPriceCap: (cap: number) => void;
  onToggleItemPriceCapActive: () => void;
}

type FlyerViewMode = 'compare' | 'store';

export const FlyersScreen: React.FC<FlyersScreenProps> = ({
  state,
  syncingDeals,
  syncError,
  onSyncLiveDeals,
  onToggleShoppingDeal,
  onOpenShoppingList,
  onUpdateItemPriceCap,
  onToggleItemPriceCapActive,
}) => {
  const [viewMode, setViewMode] = useState<FlyerViewMode>('compare');
  const [selectedBanner, setSelectedBanner] = useState<StoreBanner>(
    state.homeStore
  );
  const [selectedAisle, setSelectedAisle] = useState<Aisle | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [exactMatchOnly, setExactMatchOnly] = useState(false);
  const [postalInput, setPostalInput] = useState(state.postalCode);
  const [cashierDeal, setCashierDeal] = useState<Deal | null>(null);

  const activeDeals = useMemo(() => getActiveDeals(state), [state]);
  const shoppingListIds = useMemo(
    () => new Set((state.shoppingList ?? []).map((item) => item.id)),
    [state.shoppingList]
  );

  const liveFlippFlyerByBanner = useMemo(() => {
    const map = new Map<StoreBanner, string>();
    for (const deal of activeDeals) {
      if (
        deal.source === 'live' &&
        deal.flyerUrl &&
        deal.flyerUrl.includes('flipp.com/en-ca/flyer/') &&
        !map.has(deal.banner)
      ) {
        // Strip item query param to open the store's full weekly flyer on Flipp
        const baseFlyerUrl = deal.flyerUrl.split('?')[0];
        map.set(deal.banner, baseFlyerUrl);
      }
    }
    return map;
  }, [activeDeals]);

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

  // Group deals by staple for side-by-side price-match comparison
  const comparisonRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const byStaple = new Map<string, Deal[]>();

    for (const deal of activeDeals) {
      if (state.itemPriceCapActive && deal.salePrice > state.itemPriceCap) {
        continue;
      }
      const staple = stapleMap[deal.stapleId];
      if (!staple) continue;
      if (selectedAisle !== 'All' && staple.aisle !== selectedAisle) continue;
      if (
        q &&
        !staple.name.toLowerCase().includes(q) &&
        !deal.brandName.toLowerCase().includes(q) &&
        !deal.banner.toLowerCase().includes(q) &&
        !(deal.flyerTitle ?? '').toLowerCase().includes(q)
      ) {
        continue;
      }
      const list = byStaple.get(deal.stapleId) ?? [];
      list.push(deal);
      byStaple.set(deal.stapleId, list);
    }

    const rows = Array.from(byStaple.entries())
      .map(([stapleId, deals]) => {
        const staple = stapleMap[stapleId]!;
        const sorted = [...deals].sort((a, b) => a.salePrice - b.salePrice);
        const lowestPrice = sorted[0]?.salePrice ?? 0;
        const homeDeal =
          deals.find((d) => d.banner === state.homeStore) ?? null;

        // Check if at least two banners carry exact same brand + size/weight
        const sigCounts = new Map<string, number>();
        for (const d of deals) {
          const sig = `${d.brandName}::${d.exactSizeWeight}`;
          sigCounts.set(sig, (sigCounts.get(sig) ?? 0) + 1);
        }
        const hasExactOverlap = Array.from(sigCounts.values()).some(
          (c) => c >= 2
        );
        const exactMatchCheaperThanHome = homeDeal
          ? deals.some(
              (d) =>
                d.banner !== state.homeStore &&
                d.brandName === homeDeal.brandName &&
                d.exactSizeWeight === homeDeal.exactSizeWeight &&
                d.salePrice < homeDeal.salePrice
            )
          : false;

        return {
          staple,
          deals: sorted,
          lowestPrice,
          hasExactOverlap,
          exactMatchCheaperThanHome,
        };
      })
      .filter((row) => !exactMatchOnly || row.hasExactOverlap)
      .sort((a, b) => a.staple.name.localeCompare(b.staple.name));

    return rows;
  }, [
    activeDeals,
    searchQuery,
    selectedAisle,
    exactMatchOnly,
    state.homeStore,
    state.itemPriceCapActive,
    state.itemPriceCap,
  ]);

  // Single-banner store flyer list
  const storeFlyerDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeDeals
      .filter((deal) => {
        if (deal.banner !== selectedBanner) return false;
        if (state.itemPriceCapActive && deal.salePrice > state.itemPriceCap) {
          return false;
        }
        const staple = stapleMap[deal.stapleId];
        if (selectedAisle !== 'All' && staple?.aisle !== selectedAisle) {
          return false;
        }
        if (
          q &&
          !(staple?.name ?? '').toLowerCase().includes(q) &&
          !deal.brandName.toLowerCase().includes(q) &&
          !(deal.flyerTitle ?? '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.salePrice - b.salePrice);
  }, [
    activeDeals,
    selectedBanner,
    selectedAisle,
    searchQuery,
    state.itemPriceCapActive,
    state.itemPriceCap,
  ]);

  return (
    <div className="space-y-5">
      {/* Flyer Sync & Controls Header */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-display text-xl font-semibold text-[#262522]">
              Weekly Ontario Flyers
            </h1>
            <p className="mt-0.5 text-xs text-[#5B574F]">
              {state.liveDealsCount > 0 && formattedSyncTime
                ? `Synced ${state.liveDealsCount} live flyer items for ${state.postalCode} (${formattedSyncTime}). Tap Show for Cashier on any item to price-match in store.`
                : 'Compare weekly flyer prices across No Frills, FreshCo, Food Basics, and Walmart, and pull up full-screen proof for price matching.'}
            </p>
          </div>

          <form
            onSubmit={handleSyncSubmit}
            className="flex shrink-0 items-center gap-2"
          >
            <label className="sr-only" htmlFor="flyers-postal-code">
              Ontario postal code
            </label>
            <input
              id="flyers-postal-code"
              type="text"
              value={postalInput}
              onChange={(e) => setPostalInput(e.target.value.toUpperCase())}
              placeholder="M5V 2T6"
              maxLength={7}
              className="min-h-[42px] w-28 rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3 text-xs font-semibold uppercase tracking-wide text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={syncingDeals}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncingDeals ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{syncingDeals ? 'Syncing...' : 'Sync live flyers'}</span>
            </button>
          </form>
        </div>

        {syncError && (
          <p className="mt-3 rounded-xl bg-[#F3E5CF] px-3 py-2 text-xs font-medium text-[#5C431E]">
            {syncError}
          </p>
        )}

        {/* View mode toggle + Search + Price filter */}
        <div className="mt-4 space-y-3 border-t border-[#EFE9DF] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex items-center rounded-xl bg-[#EFE9DF] p-1"
              role="group"
              aria-label="Flyer view mode"
            >
              <button
                type="button"
                onClick={() => setViewMode('compare')}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                  viewMode === 'compare'
                    ? 'bg-[#FFFFFF] text-[#262522] shadow-xs'
                    : 'text-[#5B574F] hover:text-[#262522]'
                }`}
              >
                Compare for Price Match
              </button>
              <button
                type="button"
                onClick={() => setViewMode('store')}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  viewMode === 'store'
                    ? 'bg-[#FFFFFF] text-[#262522] shadow-xs'
                    : 'text-[#5B574F] hover:text-[#262522]'
                }`}
              >
                <Store className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Browse by Store</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {viewMode === 'compare' && (
                <button
                  type="button"
                  onClick={() => setExactMatchOnly((prev) => !prev)}
                  aria-pressed={exactMatchOnly}
                  className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold transition-colors ${
                    exactMatchOnly
                      ? 'bg-[#5E7563] text-white'
                      : 'border border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                  }`}
                >
                  Exact brand matches only
                </button>
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleItemPriceCapActive}
                  aria-pressed={state.itemPriceCapActive}
                  className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    state.itemPriceCapActive
                      ? 'bg-[#5E7563] text-white'
                      : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
                  }`}
                >
                  {state.itemPriceCapActive
                    ? `Max $${state.itemPriceCap.toFixed(2)}`
                    : 'Max price'}
                </button>
                <input
                  type="number"
                  min={0.5}
                  max={50}
                  step={0.5}
                  value={state.itemPriceCap}
                  aria-label="Filter flyers by maximum item price"
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (Number.isFinite(val) && val >= 0.5) {
                      onUpdateItemPriceCap(Math.min(50, Number(val.toFixed(2))));
                    }
                  }}
                  className="min-h-[36px] w-16 rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-2 text-xs font-bold text-[#262522] tabular-nums focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B574F]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search item, brand, or flyer title (e.g. onions, Lactantia)..."
                aria-label="Search weekly flyers"
                className="min-h-[42px] w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] pl-9 pr-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {(['All', ...AISLE_ORDER] as const).map((aisle) => (
                <button
                  key={aisle}
                  type="button"
                  onClick={() => setSelectedAisle(aisle)}
                  className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    selectedAisle === aisle
                      ? 'bg-[#5E7563] text-white'
                      : 'bg-[#EFE9DF] text-[#5B574F] hover:text-[#262522]'
                  }`}
                >
                  {aisle}
                </button>
              ))}
            </div>
          </div>

          {viewMode === 'store' && (
            <div className="flex gap-1.5 overflow-x-auto pt-1">
              {ALL_BANNERS.map((banner) => (
                <button
                  key={banner}
                  type="button"
                  onClick={() => setSelectedBanner(banner)}
                  className={`min-h-[38px] rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    selectedBanner === banner
                      ? 'bg-[#5E7563] text-white'
                      : 'border border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                  }`}
                >
                  {banner}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Official Store Flyer Links for Price Matching */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#262522]">
              Official Weekly Store Flyers (For Price Matching)
            </h2>
            <p className="text-xs text-[#5B574F]">
              Open any store&apos;s actual weekly flyer or local Flipp circular to show the cashier at checkout.
            </p>
          </div>
          <span className="rounded-lg bg-[#E6EDE7] px-2.5 py-1 text-[11px] font-semibold text-[#2F4234]">
            Postal code: {state.postalCode}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {ALL_BANNERS.map((banner) => {
            const officialUrl = STORE_FLYER_URLS[banner];
            const liveCircularUrl =
              liveFlippFlyerByBanner.get(banner) ??
              getFlippBannerSearchUrl(banner, state.postalCode);
            const hasLiveCircular = liveFlippFlyerByBanner.has(banner);
            const isHome = state.homeStore === banner;

            return (
              <div
                key={banner}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#262522]">{banner}</p>
                  {isHome && (
                    <span className="rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#2F4234]">
                      Home store
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <a
                    href={officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center justify-between gap-2 rounded-lg bg-[#5E7563] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50]"
                  >
                    <span>Official {banner} Flyer</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                  <a
                    href={liveCircularUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[34px] items-center justify-between gap-2 rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-[11px] font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
                  >
                    <span>
                      {hasLiveCircular
                        ? `Local Flipp Flyer (${state.postalCode})`
                        : `Search ${banner} on Flipp`}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-[#5E7563]" aria-hidden="true" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {state.shoppingList.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6DFD3] bg-[#E6EDE7] px-4 py-2.5">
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
            <span>Open Shop List</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Content View */}
      {viewMode === 'compare' ? (
        comparisonRows.length === 0 ? (
          <div className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-6 text-center text-sm text-[#5B574F]">
            No flyer deals matched your current search or filters.
          </div>
        ) : (
          <div className="space-y-3.5">
            {comparisonRows.map((row) => (
              <section
                key={row.staple.id}
                className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9DF] bg-[#FAF7F2] px-4 py-2.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-semibold text-[#262522]">
                        {row.staple.name}
                      </h2>
                      <span className="text-xs text-[#5B574F]">
                        {row.staple.aisle} · {row.staple.packageSize}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {row.exactMatchCheaperThanHome && (
                      <span className="rounded-lg bg-[#E6EDE7] px-2.5 py-1 text-[11px] font-semibold text-[#2F4234]">
                        Price-match beats {state.homeStore}
                      </span>
                    )}
                    {!row.exactMatchCheaperThanHome && row.hasExactOverlap && (
                      <span className="rounded-lg bg-[#EFE9DF] px-2.5 py-1 text-[11px] font-semibold text-[#262522]">
                        Same brand &amp; size overlap
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 divide-y divide-[#EFE9DF] sm:grid-cols-2 sm:divide-y-0 sm:gap-px sm:bg-[#EFE9DF]">
                  {row.deals.map((deal) => {
                    const isLowest = deal.salePrice === row.lowestPrice;
                    const isLive = deal.source === 'live';
                    const inList = shoppingListIds.has(`deal:${deal.id}`);
                    return (
                      <div
                        key={deal.id}
                        className={`flex flex-col justify-between gap-2 bg-[#FFFFFF] p-3.5 ${
                          isLowest ? 'ring-1 ring-inset ring-[#5E7563]/35' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-bold text-[#262522]">
                                {deal.banner}
                              </span>
                              {isLowest && (
                                <span className="rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#2F4234]">
                                  Lowest price
                                </span>
                              )}
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                  isLive
                                    ? 'bg-[#E6EDE7]/70 text-[#2F4234]'
                                    : 'bg-[#EFE9DF] text-[#5B574F]'
                                }`}
                              >
                                {isLive ? 'Live flyer' : 'Estimate'}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[#5B574F]">
                              {deal.brandName} · {deal.exactSizeWeight}
                            </p>
                            <p className="text-[11px] text-[#5B574F]">
                              {deal.validDates}
                            </p>
                          </div>

                          <div className="shrink-0 text-right tabular-nums">
                            <span
                              className={`inline-block rounded-lg px-2 py-0.5 text-sm font-bold ${
                                isLowest
                                  ? 'bg-[#E6EDE7] text-[#2F4234]'
                                  : 'bg-[#EFE9DF] text-[#262522]'
                              }`}
                            >
                              ${deal.salePrice.toFixed(2)}
                            </span>
                            <p className="mt-0.5 text-[11px] text-[#5B574F] line-through">
                              Reg. ${deal.regularPrice.toFixed(2)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                          <a
                            href={getDealFlyerUrl(deal)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-[11px] font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
                          >
                            <span>Open flyer</span>
                            <ExternalLink
                              className="h-3 w-3 text-[#5E7563]"
                              aria-hidden="true"
                            />
                          </a>

                          <button
                            type="button"
                            onClick={() => setCashierDeal(deal)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-[11px] font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
                          >
                            <CreditCard
                              className="h-3.5 w-3.5 text-[#5E7563]"
                              aria-hidden="true"
                            />
                            <span>Cashier proof</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleShoppingDeal(deal)}
                            aria-pressed={inList}
                            className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                              inList
                                ? 'bg-[#5E7563] text-white hover:bg-[#4B5F50]'
                                : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#262522] hover:bg-[#EFE9DF]'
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
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )
      ) : (
        <section className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
          <div className="flex items-center justify-between border-b border-[#E6DFD3] bg-[#EFE9DF] px-4 py-2.5">
            <h2 className="text-sm font-semibold text-[#262522]">
              {selectedBanner} Weekly Flyer
            </h2>
            <span className="text-xs font-medium text-[#5B574F] tabular-nums">
              {storeFlyerDeals.length}{' '}
              {storeFlyerDeals.length === 1 ? 'deal' : 'deals'}
            </span>
          </div>

          {storeFlyerDeals.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#5B574F]">
              No {selectedBanner} deals matched your filters.
            </div>
          ) : (
            <ul className="divide-y divide-[#EFE9DF]">
              {storeFlyerDeals.map((deal) => {
                const staple = stapleMap[deal.stapleId];
                const isLive = deal.source === 'live';
                const inList = shoppingListIds.has(`deal:${deal.id}`);
                return (
                  <li
                    key={deal.id}
                    className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold text-[#262522]">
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
                        {deal.brandName} · {deal.exactSizeWeight} ·{' '}
                        {deal.validDates}
                      </p>
                      {deal.flyerTitle && (
                        <p className="mt-0.5 truncate text-[11px] text-[#5B574F]">
                          {deal.flyerTitle}
                          {deal.saleStory ? ` (${deal.saleStory})` : ''}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                      <div className="text-right tabular-nums">
                        <span className="inline-block rounded-lg bg-[#E6EDE7] px-2 py-0.5 text-sm font-bold text-[#2F4234]">
                          ${deal.salePrice.toFixed(2)}
                        </span>
                        <p className="mt-0.5 text-[11px] text-[#5B574F] line-through">
                          Reg. ${deal.regularPrice.toFixed(2)}
                        </p>
                      </div>

                      <a
                        href={getDealFlyerUrl(deal)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#262522] hover:bg-[#EFE9DF]"
                      >
                        <span>Open flyer</span>
                        <ExternalLink
                          className="h-3.5 w-3.5 text-[#5E7563]"
                          aria-hidden="true"
                        />
                      </a>

                      <button
                        type="button"
                        onClick={() => setCashierDeal(deal)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#262522] hover:bg-[#EFE9DF]"
                      >
                        <CreditCard
                          className="h-3.5 w-3.5 text-[#5E7563]"
                          aria-hidden="true"
                        />
                        <span>Cashier proof</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleShoppingDeal(deal)}
                        aria-pressed={inList}
                        className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold transition-colors ${
                          inList
                            ? 'bg-[#5E7563] text-white hover:bg-[#4B5F50]'
                            : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#262522] hover:bg-[#EFE9DF]'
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
      )}

      {/* Large Cashier Price-Match Proof Modal */}
      {cashierDeal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#262522]/70 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cashier-proof-title"
          onClick={() => setCashierDeal(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#E6DFD3] bg-[#FFFFFF] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#5E7563]">
                  Flyer Price Proof · {cashierDeal.banner}
                </p>
                <p className="mt-0.5 text-xs text-[#5B574F]">
                  Valid: {cashierDeal.validDates}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCashierDeal(null)}
                aria-label="Close flyer proof"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 rounded-2xl border border-[#E6DFD3] bg-[#FAF7F2] p-5 text-center">
              {cashierDeal.clippingImageUrl && (
                <div className="mb-3 flex justify-center">
                  <img
                    src={cashierDeal.clippingImageUrl}
                    alt={`${cashierDeal.brandName} flyer clipping`}
                    className="max-h-36 rounded-xl border border-[#E6DFD3] bg-white object-contain p-1.5"
                  />
                </div>
              )}
              <p className="text-sm font-semibold text-[#5B574F]">
                {cashierDeal.banner} Weekly Flyer
              </p>
              <h2
                id="cashier-proof-title"
                className="mt-1 font-display text-2xl font-bold text-[#262522]"
              >
                {stapleMap[cashierDeal.stapleId]?.name ?? cashierDeal.stapleId}
              </h2>
              <p className="mt-1 text-base font-semibold text-[#262522]">
                {cashierDeal.brandName} · {cashierDeal.exactSizeWeight}
              </p>
              {cashierDeal.flyerTitle && (
                <p className="mt-1 text-xs text-[#5B574F]">
                  {cashierDeal.flyerTitle}
                  {cashierDeal.saleStory ? ` (${cashierDeal.saleStory})` : ''}
                </p>
              )}

              <div className="mt-4 inline-flex items-baseline gap-3 rounded-2xl bg-[#E6EDE7] px-6 py-3">
                <span className="font-display text-4xl font-bold text-[#2F4234] tabular-nums">
                  ${cashierDeal.salePrice.toFixed(2)}
                </span>
                <span className="text-sm text-[#5B574F] line-through tabular-nums">
                  Reg. ${cashierDeal.regularPrice.toFixed(2)}
                </span>
              </div>
            </div>

            <p className="mt-3 text-center text-xs text-[#5B574F]">
              {cashierDeal.source === 'live'
                ? 'Synced from weekly Ontario flyer feed — open the live flyer below if the cashier wants to inspect the full ad.'
                : 'Sample estimate — open the store flyer below to verify the current weekly ad in store.'}
            </p>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <a
                href={getDealFlyerUrl(cashierDeal)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-4 text-sm font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
              >
                <span>Open {cashierDeal.banner} flyer</span>
                <ExternalLink className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => setCashierDeal(null)}
                className="min-h-[46px] flex-1 rounded-xl bg-[#5E7563] text-sm font-semibold text-white transition-colors hover:bg-[#4B5F50]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
