import {
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Globe,
  MapPin,
  Plus,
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
  getFlippLiveFlyersUrl,
  isRegionalOrLiveDeal,
  stapleMap,
  STORE_FLYER_URLS,
} from '../utils/planner';
import { ALL_BANNERS, type ExactSearchQuotaInfo } from '../utils/storage';
import { FlashfoodTipBanner } from './FlashfoodTipBanner';
import { LiveFlyerSearchCard } from './LiveFlyerSearchCard';
import { LoyaltyBadge } from './LoyaltyBadge';

interface FlyersScreenProps {
  state: AppState;
  liveSearchLoading: boolean;
  liveSearchError: string | null;
  exactQuota: ExactSearchQuotaInfo;
  onUpdatePostalCode: (postalCode: string) => void;
  onSearchLiveDeals: (postalCode?: string, refresh?: boolean) => Promise<void>;
  onToggleShoppingDeal: (deal: Deal) => void;
  onOpenShoppingList: () => void;
  onUpdateItemPriceCap: (cap: number) => void;
  onToggleItemPriceCapActive: () => void;
  hideLiveSearch?: boolean;
}

type FlyerViewMode = 'compare' | 'store';

function getOntarioRegionInfo(postalCode: string): {
  label: string;
  note: string;
} {
  const firstLetter = postalCode.trim().charAt(0).toUpperCase();
  switch (firstLetter) {
    case 'M':
      return {
        label: 'M · GTA (Greater Toronto Area)',
        note: 'Pricing is tailored for Greater Toronto Area flyers — please verify local flyer pricing in store.',
      };
    case 'N':
      return {
        label: 'N · Southwestern Ontario',
        note: 'Southwestern Ontario banner specials can vary by city — please verify local flyer pricing in store.',
      };
    case 'P':
      return {
        label: 'P · Northern Ontario',
        note: 'Northern Ontario store pricing and availability can differ slightly — please verify local flyer pricing in store.',
      };
    case 'K':
      return {
        label: 'K · Eastern Ontario',
        note: 'Eastern Ontario & Ottawa flyers may vary slightly by location — please verify local flyer pricing in store.',
      };
    case 'L':
      return {
        label: 'L · Central / Golden Horseshoe',
        note: 'Central Ontario & Golden Horseshoe flyers can vary by branch — please verify local flyer pricing in store.',
      };
    default:
      return {
        label: 'Ontario Region',
        note: 'Enter an Ontario postal code (M = GTA, N = Southwestern, P = Northern, K = Eastern, L = Central/Golden Horseshoe) and verify local flyer pricing in store.',
      };
  }
}

export const FlyersScreen: React.FC<FlyersScreenProps> = ({
  state,
  liveSearchLoading,
  liveSearchError,
  exactQuota,
  onUpdatePostalCode,
  onSearchLiveDeals,
  onToggleShoppingDeal,
  onOpenShoppingList,
  onUpdateItemPriceCap,
  onToggleItemPriceCapActive,
  hideLiveSearch = false,
}) => {
  const [viewMode, setViewMode] = useState<FlyerViewMode>('compare');
  const [selectedBanner, setSelectedBanner] = useState<StoreBanner>(
    state.homeStore
  );
  const [selectedAisle, setSelectedAisle] = useState<Aisle | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [exactMatchOnly, setExactMatchOnly] = useState(false);
  const [cashierDeal, setCashierDeal] = useState<Deal | null>(null);

  const activeDeals = useMemo(() => getActiveDeals(state), [state]);
  const liveDeals = useMemo(
    () =>
      (state.cachedLiveDeals ?? []).filter((deal) =>
        isRegionalOrLiveDeal(deal)
      ),
    [state.cachedLiveDeals]
  );
  const isEstimatedRegional =
    liveDeals.length > 0 &&
    (state.liveSearchMode === 'estimated_regional' ||
      liveDeals.every((d) => d.id.startsWith('est-gemini-')));
  const shoppingListIds = useMemo(
    () => new Set((state.shoppingList ?? []).map((item) => item.id)),
    [state.shoppingList]
  );

  const regionInfo = useMemo(
    () => getOntarioRegionInfo(state.postalCode),
    [state.postalCode]
  );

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
      {/* Live Web Flyer Search Card (shown standalone only) */}
      {!hideLiveSearch && (
        <LiveFlyerSearchCard
          state={state}
          searching={liveSearchLoading}
          error={liveSearchError}
          exactQuota={exactQuota}
          onUpdatePostalCode={onUpdatePostalCode}
          onSearchLiveDeals={onSearchLiveDeals}
        />
      )}

      {/* Flyer Status & Controls Header */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-semibold text-[#262522]">
                Weekly Flyers &amp; Price Match
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6EDE7] px-3 py-1 text-xs font-semibold text-[#2F4234]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isEstimatedRegional
                    ? 'Showing estimated local Ontario flyer deals'
                    : liveDeals.length > 0 && state.liveSearchWeekLabel
                    ? `Exact Flyers Loaded (${state.liveSearchWeekLabel})`
                    : 'Weekly Baseline + Flyer Search Ready'}
                </span>
              </span>
            </div>
            <p className="mt-1 text-xs text-[#5B574F]">
              Compare weekly flyer prices across local supermarkets (No Frills, Food Basics, FreshCo, Sobeys, Metro, Loblaws, Zehrs, Walmart, Giant Tiger, and Shoppers Drug Mart) and pull up full-screen proof for price matching.
            </p>
          </div>

          <div className="flex flex-wrap shrink-0 items-center gap-2">
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="flyers-postal-code"
                className="text-xs font-medium text-[#5B574F]"
              >
                Postal code
              </label>
              <input
                id="flyers-postal-code"
                type="text"
                value={state.postalCode}
                onChange={(e) => onUpdatePostalCode(e.target.value)}
                onBlur={(e) =>
                  onUpdatePostalCode(e.target.value.trim() || 'M5V 2T6')
                }
                placeholder="M5V 2T6"
                maxLength={7}
                className="min-h-[42px] w-28 rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3 text-xs font-semibold uppercase tracking-wide text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <a
              href={getFlippLiveFlyersUrl(state.postalCode)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
            >
              <span>Open Live Flyers on Flipp</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Ontario regional postal-code note */}
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3.5 py-2.5 text-xs text-[#5B574F]">
          <MapPin
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5E7563]"
            aria-hidden="true"
          />
          <p>
            <strong className="font-semibold text-[#262522]">
              {regionInfo.label}:
            </strong>{' '}
            {regionInfo.note}
          </p>
        </div>

        {/* Official Ontario Store Flyer Links right below Flipp button */}
        <div className="mt-3 border-t border-[#EFE9DF] pt-3">
          <p className="mb-2 text-xs font-semibold text-[#262522]">
            Official Store Flyers (Open in new tab for cashier price-matching proof):
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ALL_BANNERS.map((banner) => {
              const displayName =
                banner === 'Walmart' ? 'Walmart Canada' : banner;
              const isHome = state.homeStore === banner;
              return (
                <a
                  key={banner}
                  href={STORE_FLYER_URLS[banner]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex min-h-[40px] items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    isHome
                      ? 'border-[#5E7563]/45 bg-[#E6EDE7] text-[#2F4234] hover:bg-[#D7E3D9]'
                      : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate">{displayName}</span>
                    <LoyaltyBadge storeName={banner} compact />
                  </span>
                  <ExternalLink
                    className="h-3.5 w-3.5 shrink-0 text-[#5E7563]"
                    aria-hidden="true"
                  />
                </a>
              );
            })}
          </div>
          {viewMode === 'compare' && (
            <FlashfoodTipBanner storeName={state.homeStore} className="mt-3" />
          )}
        </div>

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
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    selectedBanner === banner
                      ? 'bg-[#5E7563] text-white'
                      : 'border border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                  }`}
                >
                  <span>{banner}</span>
                  <LoyaltyBadge storeName={banner} compact />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {liveDeals.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-[#5E7563]/35 bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DFD3] bg-[#E6EDE7] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#2F4234]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#2F4234]">
                Live Weekly Deals Near {state.liveDealsSyncedPostalCode || state.postalCode}
                {state.liveSearchCity ? ` (${state.liveSearchCity})` : ''}
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#2F4234]">
              Deals retrieved via live web search
            </span>
          </div>

          <div className="grid grid-cols-1 divide-y divide-[#EFE9DF] sm:grid-cols-2 sm:divide-y-0 sm:gap-px sm:bg-[#EFE9DF]">
            {liveDeals.map((deal) => {
              const staple = stapleMap[deal.stapleId];
              const displayTitle = staple?.name ?? deal.flyerTitle ?? deal.stapleId;
              const storeName = deal.storeDisplayName ?? deal.banner;
              const inList = shoppingListIds.has(`deal:${deal.id}`);
              return (
                <div
                  key={deal.id}
                  className="flex flex-col justify-between gap-2 bg-[#FFFFFF] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-[#262522]">
                          {displayTitle}
                        </span>
                        <span className="rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#2F4234]">
                          {storeName}
                        </span>
                        <LoyaltyBadge storeName={storeName} compact />
                        {state.watchlistTargets?.[deal.stapleId] !== undefined &&
                          deal.salePrice <= state.watchlistTargets[deal.stapleId] && (
                            <span className="rounded-md bg-[#F3E5CF] px-1.5 py-0.5 text-[10px] font-semibold text-[#5C431E]">
                              Watchlist hit!
                            </span>
                          )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#5B574F]">
                        {deal.brandName} · {deal.exactSizeWeight}
                      </p>
                      <p className="text-[11px] text-[#5B574F]">
                        {deal.validDates}
                        {deal.saleStory ? ` · ${deal.saleStory}` : ''}
                      </p>
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <span className="inline-block rounded-lg bg-[#E6EDE7] px-2 py-0.5 text-sm font-bold text-[#2F4234]">
                        ~${deal.salePrice.toFixed(2)}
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
                      <span>Open source</span>
                      <ExternalLink className="h-3 w-3 text-[#5E7563]" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setCashierDeal(deal)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-[11px] font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
                    >
                      <CreditCard className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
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
                        <Plus className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
                      )}
                      <span>{inList ? 'In list' : 'Add'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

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
                                {deal.storeDisplayName ?? deal.banner}
                              </span>
                              <LoyaltyBadge
                                storeName={deal.storeDisplayName ?? deal.banner}
                                compact
                              />
                              {state.watchlistTargets?.[deal.stapleId] !== undefined &&
                                deal.salePrice <=
                                  state.watchlistTargets[deal.stapleId] && (
                                  <span className="rounded-md bg-[#F3E5CF] px-1.5 py-0.5 text-[10px] font-semibold text-[#5C431E]">
                                    Watchlist hit!
                                  </span>
                                )}
                              {isLowest && (
                                <span className="rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#2F4234]">
                                  Lowest price
                                </span>
                              )}
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                  deal.source === 'live'
                                    ? 'bg-[#E6EDE7] text-[#2F4234]'
                                    : deal.id.startsWith('est-gemini-')
                                    ? 'bg-[#F3E5CF] text-[#5C431E]'
                                    : 'bg-[#EFE9DF] text-[#5B574F]'
                                }`}
                              >
                                {deal.source === 'live'
                                  ? 'Exact flyer'
                                  : deal.id.startsWith('est-gemini-')
                                  ? 'Est. Ontario flyer'
                                  : 'Weekly deal'}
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
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[#262522]">
                {selectedBanner} Weekly Flyer
              </h2>
              <LoyaltyBadge storeName={selectedBanner} />
            </div>
            <span className="text-xs font-medium text-[#5B574F] tabular-nums">
              {storeFlyerDeals.length}{' '}
              {storeFlyerDeals.length === 1 ? 'deal' : 'deals'}
            </span>
          </div>

          <FlashfoodTipBanner
            storeName={selectedBanner}
            className="mx-4 mt-3"
          />

          {storeFlyerDeals.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#5B574F]">
              No {selectedBanner} deals matched your filters.
            </div>
          ) : (
            <ul className="divide-y divide-[#EFE9DF]">
              {storeFlyerDeals.map((deal) => {
                const staple = stapleMap[deal.stapleId];
                const inList = shoppingListIds.has(`deal:${deal.id}`);
                return (
                  <li
                    key={deal.id}
                    className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold text-[#262522]">
                          {staple?.name ?? deal.flyerTitle ?? deal.stapleId}
                        </p>
                        {deal.storeDisplayName &&
                          deal.storeDisplayName !== deal.banner && (
                            <span className="rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#2F4234]">
                              {deal.storeDisplayName}
                            </span>
                          )}
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                            deal.source === 'live'
                              ? 'bg-[#E6EDE7] text-[#2F4234]'
                              : deal.id.startsWith('est-gemini-')
                              ? 'bg-[#F3E5CF] text-[#5C431E]'
                              : 'bg-[#EFE9DF] text-[#5B574F]'
                          }`}
                        >
                          {deal.source === 'live'
                            ? 'Exact flyer'
                            : deal.id.startsWith('est-gemini-')
                            ? 'Est. Ontario flyer'
                            : 'Weekly deal'}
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
                  Flyer Price Proof · {cashierDeal.storeDisplayName ?? cashierDeal.banner}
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
                {cashierDeal.storeDisplayName ?? cashierDeal.banner} Weekly Flyer
              </p>
              <h2
                id="cashier-proof-title"
                className="mt-1 font-display text-2xl font-bold text-[#262522]"
              >
                {stapleMap[cashierDeal.stapleId]?.name ??
                  cashierDeal.flyerTitle ??
                  cashierDeal.stapleId}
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
                ? 'Approximate price retrieved via live web search — open the official flyer below to verify local pricing at checkout.'
                : 'Weekly Ontario flyer deal — open the official store flyer below to verify local pricing at checkout.'}
            </p>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <a
                href={getDealFlyerUrl(cashierDeal)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-4 text-sm font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
              >
                <span>Open {cashierDeal.storeDisplayName ?? cashierDeal.banner} flyer</span>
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
