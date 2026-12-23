import { ChevronDown, ChevronUp, GitFork, Store } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { AppState, BasketSummary } from '../types';
import { getActiveDeals } from '../utils/planner';
import { computeTripSplitAnalysis } from '../utils/tripSplit';
import { LoyaltyBadge } from './LoyaltyBadge';

interface StoreTripSplitCardProps {
  state: AppState;
  basket: BasketSummary;
}

export const StoreTripSplitCard: React.FC<StoreTripSplitCardProps> = ({
  state,
  basket,
}) => {
  const [showBreakdown, setShowBreakdown] = useState(false);

  const activeDeals = useMemo(() => getActiveDeals(state), [state]);
  const analysis = useMemo(
    () => computeTripSplitAnalysis(basket, state.homeStore, activeDeals),
    [basket, state.homeStore, activeDeals]
  );

  if (!analysis) return null;

  const { bestSingleStore, bestTwoStoreSplit } = analysis;
  const splitBeatsPriceMatch = analysis.savingsVsPriceMatch > 0.25;
  const splitBeatsHomeDeals = analysis.savingsVsHomeDeals > 0.25;

  const storeAItems = bestTwoStoreSplit.items.filter(
    (entry) => entry.assignedBanner === bestTwoStoreSplit.storeA
  );
  const storeBItems = bestTwoStoreSplit.items.filter(
    (entry) => entry.assignedBanner === bestTwoStoreSplit.storeB
  );

  return (
    <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <GitFork className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#262522]">
              Store Trip Split: 1 Stop vs. 2 Stops
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#5B574F]">
            See whether splitting across two Ontario stores is actually worth the extra drive for your current {analysis.itemCount}-item run.
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold tabular-nums ${
            splitBeatsPriceMatch
              ? 'bg-[#E6EDE7] text-[#2F4234]'
              : 'bg-[#EFE9DF] text-[#262522]'
          }`}
        >
          {splitBeatsPriceMatch
            ? `2 stops saves $${analysis.savingsVsPriceMatch.toFixed(2)} extra`
            : '1 stop w/ price match wins'}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {/* 1 Stop Home w/ Price Match */}
        <div className="rounded-xl border border-[#E6DFD3] bg-[#E6EDE7] p-3.5">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-xs font-semibold text-[#2F4234]">
              1 Stop · {state.homeStore}
            </p>
            <LoyaltyBadge storeName={state.homeStore} compact />
          </div>
          <p className="mt-1 text-xl font-bold text-[#2F4234] tabular-nums">
            ${analysis.homePriceMatchTotal.toFixed(2)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#2F4234]">
            With price matching ({basket.priceMatchCount}{' '}
            {basket.priceMatchCount === 1 ? 'match' : 'matches'})
          </p>
        </div>

        {/* Best Single Store No Price Match */}
        <div className="rounded-xl border border-[#EFE9DF] bg-[#FAF7F2] p-3.5">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-xs font-medium text-[#5B574F]">
              1 Stop · {bestSingleStore.banner}
            </p>
            <LoyaltyBadge storeName={bestSingleStore.banner} compact />
          </div>
          <p className="mt-1 text-xl font-bold text-[#262522] tabular-nums">
            ${bestSingleStore.total.toFixed(2)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#5B574F] tabular-nums">
            No price match · {bestSingleStore.dealHits} flyer deals
          </p>
        </div>

        {/* Best 2-Store Split */}
        <div className="rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] p-3.5">
          <p className="text-xs font-semibold text-[#262522]">
            2 Stops · {bestTwoStoreSplit.storeA} + {bestTwoStoreSplit.storeB}
          </p>
          <p className="mt-1 text-xl font-bold text-[#262522] tabular-nums">
            ${bestTwoStoreSplit.total.toFixed(2)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#5B574F] tabular-nums">
            {bestTwoStoreSplit.storeACount} + {bestTwoStoreSplit.storeBCount} items
            {splitBeatsHomeDeals
              ? ` · $${analysis.savingsVsHomeDeals.toFixed(2)} below ${state.homeStore}`
              : ''}
          </p>
        </div>
      </div>

      {/* Verdict & expandable item split */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EFE9DF] bg-[#FAF7F2] px-3.5 py-2.5">
        <p className="text-xs text-[#262522]">
          {splitBeatsPriceMatch ? (
            <>
              Splitting between{' '}
              <strong>{bestTwoStoreSplit.storeA}</strong> and{' '}
              <strong>{bestTwoStoreSplit.storeB}</strong> saves{' '}
              <strong className="text-[#2F4234] tabular-nums">
                ${analysis.savingsVsPriceMatch.toFixed(2)}
              </strong>{' '}
              more than price matching at {state.homeStore} (and{' '}
              <strong className="tabular-nums">
                ${analysis.savingsVsBestSingle.toFixed(2)}
              </strong>{' '}
              vs. the cheapest single store without matching).
            </>
          ) : (
            <>
              Staying at <strong>{state.homeStore}</strong> and price matching beats or ties a 2-store split (saves gas &amp; time).
              {analysis.savingsVsBestSingle > 0.25 && (
                <>
                  {' '}
                  If you don&apos;t price match, splitting saves{' '}
                  <strong className="tabular-nums">
                    ${analysis.savingsVsBestSingle.toFixed(2)}
                  </strong>{' '}
                  vs. shopping {bestSingleStore.banner} alone.
                </>
              )}
            </>
          )}
        </p>

        <button
          type="button"
          onClick={() => setShowBreakdown((prev) => !prev)}
          aria-expanded={showBreakdown}
          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#262522] hover:bg-[#EFE9DF]"
        >
          <span>{showBreakdown ? 'Hide split' : 'View split list'}</span>
          {showBreakdown ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {showBreakdown && (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            {
              banner: bestTwoStoreSplit.storeA,
              subtotal: bestTwoStoreSplit.storeASubtotal,
              entries: storeAItems,
            },
            {
              banner: bestTwoStoreSplit.storeB,
              subtotal: bestTwoStoreSplit.storeBSubtotal,
              entries: storeBItems,
            },
          ].map((stop) => (
            <div
              key={stop.banner}
              className="rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#E6DFD3] pb-2">
                <div className="flex items-center gap-1.5">
                  <Store className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
                  <span className="text-xs font-bold text-[#262522]">
                    {stop.banner}
                  </span>
                  <LoyaltyBadge storeName={stop.banner} compact />
                </div>
                <span className="text-xs font-bold text-[#2F4234] tabular-nums">
                  ${stop.subtotal.toFixed(2)}
                </span>
              </div>
              {stop.entries.length === 0 ? (
                <p className="mt-2 text-xs text-[#5B574F]">
                  No items assigned here.
                </p>
              ) : (
                <ul className="mt-2 space-y-1 text-xs">
                  {stop.entries.map((entry) => (
                    <li
                      key={entry.item.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-[#262522]">
                        {entry.item.staple.name}
                        {entry.item.quantity > 1
                          ? ` ×${entry.item.quantity}`
                          : ''}
                      </span>
                      <span className="shrink-0 font-semibold text-[#5B574F] tabular-nums">
                        ${entry.lineTotal.toFixed(2)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
