import {
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Newspaper,
  PauseCircle,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { AppState, BasketSummary, Deal, StoreBanner } from '../types';
import {
  getActiveDeals,
  getAllStaplesMap,
  getFlippLiveFlyersUrl,
  getStoreComparisonForStaple,
  isHouseholdAisle,
  STORE_FLYER_URLS,
} from '../utils/planner';
import { ALL_BANNERS, type ExactSearchQuotaInfo } from '../utils/storage';
import { BackupDataCard } from './BackupDataCard';
import { FlashfoodTipBanner } from './FlashfoodTipBanner';
import { LiveFlyerSearchCard } from './LiveFlyerSearchCard';
import { LoyaltyBadge } from './LoyaltyBadge';
import { NextRunBanner } from './NextRunBanner';
import { StoreTripSplitCard } from './StoreTripSplitCard';
import { WatchlistCard } from './WatchlistCard';

interface DealsScreenProps {
  state: AppState;
  basket: BasketSummary;
  liveSearchLoading: boolean;
  liveSearchError: string | null;
  exactQuota: ExactSearchQuotaInfo;
  onUpdatePostalCode: (postalCode: string) => void;
  onSearchLiveDeals: (postalCode?: string, refresh?: boolean) => Promise<void>;
  onOpenFlyers: () => void;
  onOpenPlans: () => void;
  onSelectHomeStore: (store: StoreBanner) => void;
  onToggleAcceptedBanner: (banner: StoreBanner) => void;
  onMarkWeekShopped: () => void;
  onBoughtLastWeekAction: (stapleId: string, action: 'still-have' | 'used-up') => void;
  onSetWatchlistTarget: (stapleId: string, targetPrice: number) => void;
  onRemoveWatchlistTarget: (stapleId: string) => void;
  onToggleShoppingDeal: (deal: Deal) => void;
  onRestoreBackup: (restoredState: AppState) => void;
  onUnlockDemo: () => void;
  onTogglePauseForTightWeek: () => void;
  onResetToFreePreview: () => void;
}

const getOfficialFlyerLinks = (
  postalCode?: string
): Array<{
  label: string;
  subtitle: string;
  url: string;
}> => [
  {
    label: 'Open Live Flyers on Flipp',
    subtitle: 'All local circulars by postal code',
    url: getFlippLiveFlyersUrl(postalCode),
  },
  {
    label: 'No Frills Flyer',
    subtitle: 'Official weekly print flyer',
    url: STORE_FLYER_URLS['No Frills'],
  },
  {
    label: 'FreshCo Flyer',
    subtitle: 'Official weekly flyer & deals',
    url: STORE_FLYER_URLS.FreshCo,
  },
  {
    label: 'Food Basics Flyer',
    subtitle: 'Official weekly specials',
    url: STORE_FLYER_URLS['Food Basics'],
  },
  {
    label: 'Walmart Canada Flyer',
    subtitle: 'Official grocery & household ad',
    url: STORE_FLYER_URLS.Walmart,
  },
  {
    label: 'Giant Tiger Flyer',
    subtitle: 'Official weekly flyers & deals',
    url: STORE_FLYER_URLS['Giant Tiger'],
  },
  {
    label: 'Shoppers Drug Mart Flyer',
    subtitle: 'Official weekly offers & flyers',
    url: STORE_FLYER_URLS['Shoppers Drug Mart'],
  },
  {
    label: 'Sobeys Flyer',
    subtitle: 'Official weekly flyer & deals',
    url: STORE_FLYER_URLS.Sobeys,
  },
  {
    label: 'Zehrs Flyer',
    subtitle: 'Official weekly print flyer',
    url: STORE_FLYER_URLS.Zehrs,
  },
];

type CompareFilter = 'basket' | 'household' | 'all';

export const DealsScreen: React.FC<DealsScreenProps> = ({
  state,
  basket,
  liveSearchLoading,
  liveSearchError,
  exactQuota,
  onUpdatePostalCode,
  onSearchLiveDeals,
  onOpenFlyers,
  onOpenPlans,
  onSelectHomeStore,
  onToggleAcceptedBanner,
  onMarkWeekShopped,
  onBoughtLastWeekAction,
  onSetWatchlistTarget,
  onRemoveWatchlistTarget,
  onToggleShoppingDeal,
  onRestoreBackup,
  onUnlockDemo,
  onTogglePauseForTightWeek,
  onResetToFreePreview,
}) => {
  const [shoppedConfirmed, setShoppedConfirmed] = useState(false);
  const [compareFilter, setCompareFilter] = useState<CompareFilter>('basket');

  const competingBanners = ALL_BANNERS.filter((b) => b !== state.homeStore);
  const acceptedForHome = state.acceptedBannersByStore[state.homeStore] ?? [];

  const latestHaul = state.shoppingHistory[0] ?? null;
  const totalSavedWithMatches = Math.max(
    0,
    Number((basket.regularTotal - basket.priceMatchTotal).toFixed(2))
  );

  const activeDeals = useMemo(() => getActiveDeals(state), [state]);
  const allStaplesMap = useMemo(() => getAllStaplesMap(state), [state]);

  const compareItems = useMemo(() => {
    const basketIds = new Set(basket.items.map((item) => item.staple.id));

    const stapleIds = Array.from(
      new Set(
        Object.keys(allStaplesMap).filter((id) => {
          const staple = allStaplesMap[id];
          if (!staple || staple.isCustom) return false;
          if (compareFilter === 'basket') return basketIds.has(id);
          if (compareFilter === 'household') return isHouseholdAisle(staple.aisle);
          return true;
        })
      )
    );

    return stapleIds
      .map((id) => {
        const staple = allStaplesMap[id]!;
        const comparison = getStoreComparisonForStaple(id, activeDeals);
        return comparison ? { staple, comparison } : null;
      })
      .filter(
        (
          entry
        ): entry is {
          staple: NonNullable<(typeof allStaplesMap)[string]>;
          comparison: NonNullable<ReturnType<typeof getStoreComparisonForStaple>>;
        } => entry !== null
      )
      .sort((a, b) => a.staple.name.localeCompare(b.staple.name));
  }, [activeDeals, allStaplesMap, basket.items, compareFilter]);

  const handleMarkShopped = () => {
    onMarkWeekShopped();
    setShoppedConfirmed(true);
    window.setTimeout(() => setShoppedConfirmed(false), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Persistent Next Run Estimate Banner */}
      <NextRunBanner basket={basket} homeStore={state.homeStore} />

      {/* Live Web Flyer Search by Postal Code */}
      <LiveFlyerSearchCard
        state={state}
        searching={liveSearchLoading}
        error={liveSearchError}
        exactQuota={exactQuota}
        onUpdatePostalCode={onUpdatePostalCode}
        onSearchLiveDeals={onSearchLiveDeals}
        compact
      />

      {/* Running Monthly Savings Banner */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#E6EDE7] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#2F4234]">
              Monthly Household &amp; Grocery Savings
            </p>
            <p className="mt-0.5 font-display text-2xl font-bold text-[#2F4234] tabular-nums">
              CAD ${state.monthlySavingsTotal.toFixed(2)} saved this month
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenPlans}
              title="View Ontario household plans & comb quota"
              className="rounded-full border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold text-[#2F4234] transition-colors hover:bg-[#FAF7F2] tabular-nums"
            >
              {exactQuota.isUnlimited
                ? 'Unlimited combs (Pro)'
                : `${exactQuota.remaining} ${
                    exactQuota.remaining === 1 ? 'comb' : 'combs'
                  } left`}
            </button>
            <span className="rounded-xl bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#2F4234] tabular-nums">
              {state.shoppingHistory.length} / 8 weeks logged
            </span>
          </div>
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
          <p className="text-xs font-medium text-[#5B574F]">Home store (8 Ontario retailers)</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ALL_BANNERS.map((banner) => {
              const active = state.homeStore === banner;
              return (
                <button
                  key={banner}
                  type="button"
                  onClick={() => onSelectHomeStore(banner)}
                  aria-pressed={active}
                  className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#5E7563] text-white'
                      : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
                  }`}
                >
                  <span>{banner}</span>
                  <LoyaltyBadge
                    storeName={banner}
                    compact
                    className={active ? 'opacity-95' : ''}
                  />
                </button>
              );
            })}
          </div>
          <FlashfoodTipBanner storeName={state.homeStore} className="mt-3" />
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
                  <LoyaltyBadge storeName={banner} compact />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Multi-Retailer Store Comparison across 6 Retailers */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#262522]">
              Compare Stores Across 8 Retailers
            </h2>
            <p className="text-xs text-[#5B574F]">
              Cheapest banner &amp; price across Walmart, No Frills, FreshCo, Food Basics, Giant Tiger, Shoppers Drug Mart, Sobeys, and Zehrs.
            </p>
          </div>

          <div
            className="inline-flex items-center rounded-xl bg-[#EFE9DF] p-1"
            role="tablist"
            aria-label="Filter store price comparison"
          >
            {(
              [
                { id: 'basket', label: 'Current Run' },
                { id: 'household', label: 'Household' },
                { id: 'all', label: 'All Deals' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={compareFilter === opt.id}
                onClick={() => setCompareFilter(opt.id)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  compareFilter === opt.id
                    ? 'bg-[#FFFFFF] text-[#262522] shadow-xs'
                    : 'text-[#5B574F] hover:text-[#262522]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {compareItems.length === 0 ? (
          <p className="mt-4 rounded-xl bg-[#FAF7F2] px-4 py-3 text-xs text-[#5B574F]">
            No active deals in this filter yet — switch to Household or All Deals to compare prices.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[#EFE9DF]">
            {compareItems.slice(0, 18).map(({ staple, comparison }) => (
              <li key={staple.id} className="py-3 first:pt-1 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-[#262522]">
                        {staple.name}
                      </span>
                      <span className="rounded-md bg-[#EFE9DF] px-1.5 py-0.5 text-[10px] font-medium text-[#5B574F]">
                        {staple.aisle}
                      </span>
                    </div>
                    <p className="text-xs text-[#5B574F]">
                      {comparison.unitSize} · {comparison.dealCount}{' '}
                      {comparison.dealCount === 1 ? 'banner' : 'banners'} tracked
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#E6EDE7] px-2.5 py-1 text-xs font-semibold text-[#2F4234] tabular-nums">
                    <Store className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Compare Stores:{' '}
                      {comparison.cheapestStoreDisplayName ?? comparison.cheapestBanner}{' '}
                      ${comparison.cheapestPrice.toFixed(2)}
                    </span>
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] tabular-nums">
                  {comparison.offers.map((offer, idx) => (
                    <span
                      key={`${offer.storeDisplayName ?? offer.banner}-${offer.brandName}`}
                      className={`rounded-lg px-2 py-0.5 font-semibold ${
                        idx === 0
                          ? 'bg-[#E6EDE7] text-[#2F4234]'
                          : 'border border-[#E6DFD3] bg-[#FAF7F2] text-[#5B574F]'
                      }`}
                    >
                      {offer.storeDisplayName ?? offer.banner}: $
                      {offer.salePrice.toFixed(2)}
                      {offer.source === 'live' ? ' · Live' : ''}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Price-Drop & Stock-Up Watchlist */}
      <WatchlistCard
        state={state}
        onSetWatchlistTarget={onSetWatchlistTarget}
        onRemoveWatchlistTarget={onRemoveWatchlistTarget}
        onToggleShoppingDeal={onToggleShoppingDeal}
      />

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
          Prices, 13% Ontario HST (on household, toiletry, and snack items), and stock are editable sample estimates for Thu Dec 10 – Wed Dec 16, 2026 — please verify in store.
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
              Saved haul &amp; reset restock timers!
            </p>
          )}
        </div>
      </section>

      {/* Store Trip Split: 1 Stop vs 2 Stops */}
      <StoreTripSplitCard state={state} basket={basket} />

      {/* Weekly Flyers (Price-Match Ready) Card */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Newspaper className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[#262522]">
                Weekly Flyers (Price-Match Ready)
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#5B574F]">
              Weekly Deals Loaded (Thu Dec 10 – Wed Dec 16, 2026) — open any official flyer below in a new tab to pull up exact ad images for checkout price matching.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenFlyers}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-4 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF] whitespace-nowrap"
          >
            <span>Open Flyers tab</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {getOfficialFlyerLinks(state.postalCode).map((link) => (
            <a
              key={link.label}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3.5 py-2.5 text-left transition-colors hover:bg-[#EFE9DF]"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#262522] truncate">
                  {link.label}
                </p>
                <p className="text-[11px] text-[#5B574F] truncate">
                  {link.subtitle}
                </p>
              </div>
              <ExternalLink
                className="h-3.5 w-3.5 shrink-0 text-[#5E7563]"
                aria-hidden="true"
              />
            </a>
          ))}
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

      {/* Membership & Demo Controls Card */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#262522]">
              Membership &amp; Preview Controls
            </h2>
            <p className="mt-1 text-sm text-[#5B574F]">
              Free preview — start your 14-day free trial, then CAD $3.99/month
              (or CAD $39/year). Cancel or pause for a tight week anytime.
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

      {/* Local-First JSON Backup & Restore */}
      <BackupDataCard state={state} onRestoreBackup={onRestoreBackup} />
    </div>
  );
};
