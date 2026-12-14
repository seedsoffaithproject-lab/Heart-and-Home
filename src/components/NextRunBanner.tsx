import React from 'react';
import type { BasketSummary, StoreBanner } from '../types';

interface NextRunBannerProps {
  basket: BasketSummary;
  homeStore: StoreBanner;
}

export const NextRunBanner: React.FC<NextRunBannerProps> = ({
  basket,
  homeStore,
}) => {
  const estSavings = Math.max(
    0,
    Number((basket.regularTotal - basket.priceMatchTotal).toFixed(2))
  );

  const groceryLabel =
    basket.groceryItemCount === 1 ? 'grocery' : 'groceries';
  const householdLabel =
    basket.householdItemCount === 1
      ? 'household essential'
      : 'household essentials';

  return (
    <div
      role="region"
      aria-label="Next Run Estimate"
      className="sticky top-[112px] sm:top-[104px] z-20 -mx-1 rounded-2xl border border-[#243428] bg-[#2F4234] px-4 py-3 text-white shadow-[0_6px_18px_rgba(38,37,34,0.14)] sm:mx-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 tabular-nums">
          <p className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
            Next Run Estimate: ${basket.priceMatchTotal.toFixed(2)}
          </p>
          <span className="inline-flex items-center rounded-lg bg-[#E6EDE7] px-2.5 py-0.5 text-xs font-bold text-[#2F4234]">
            Est. Savings: ${estSavings.toFixed(2)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-medium text-[#E6EDE7] tabular-nums">
          <span>
            {basket.groceryItemCount} {groceryLabel} ·{' '}
            {basket.householdItemCount} {householdLabel}
          </span>
          <span className="hidden sm:inline text-white/75">
            {homeStore} · Incl. ${basket.priceMatchHST.toFixed(2)} ON HST
          </span>
        </div>
      </div>
    </div>
  );
};
