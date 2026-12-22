import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import React, { useRef, useState } from 'react';
import type { GroceryListItem, StoreBanner } from '../types';
import { getDealFlyerUrl } from '../utils/planner';

interface PriceMatchDeckProps {
  open: boolean;
  homeStore: StoreBanner;
  items: GroceryListItem[];
  onClose: () => void;
}

export const PriceMatchDeck: React.FC<PriceMatchDeckProps> = ({
  open,
  homeStore,
  items,
  onClose,
}) => {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  if (!open) return null;

  const matchItems = items.filter((item) => item.priceMatchDeal !== null);
  const safeIndex = Math.min(index, Math.max(0, matchItems.length - 1));
  const current = matchItems[safeIndex];

  const goPrev = () => {
    setIndex((prev) => (prev > 0 ? prev - 1 : matchItems.length - 1));
  };

  const goNext = () => {
    setIndex((prev) => (prev < matchItems.length - 1 ? prev + 1 : 0));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(diff) > 48 && matchItems.length > 1) {
      if (diff < 0) goNext();
      else goPrev();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#FAF7F2]"
      role="dialog"
      aria-modal="true"
      aria-label="Checkout Price-Match Deck"
    >
      {/* Sage header */}
      <header className="flex items-center justify-between gap-4 bg-[#5E7563] px-4 py-3.5 text-white shadow-sm">
        <div className="min-w-0">
          <p className="text-xs font-medium text-white/85">
            Checkout Price-Match Deck · At {homeStore}
          </p>
          <h2 className="font-display text-lg font-semibold leading-tight">
            {matchItems.length > 0
              ? `Card ${safeIndex + 1} of ${matchItems.length}`
              : 'No active price matches'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close price-match deck"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      {/* Main swipeable card viewport */}
      <div
        className="flex flex-1 flex-col items-center justify-center p-4 sm:p-6"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {!current || !current.priceMatchDeal ? (
          <div className="w-full max-w-md rounded-3xl border border-[#E6DFD3] bg-[#FFFFFF] p-8 text-center shadow-sm">
            <h3 className="font-display text-xl font-semibold text-[#262522]">
              No price matches needed right now
            </h3>
            <p className="mt-2 text-sm text-[#5B574F]">
              Either {homeStore} already has the lowest flyer price on your list,
              or your accepted competitor checkboxes are turned off in Deals.
            </p>
          </div>
        ) : (
          <div className="w-full max-w-md rounded-3xl border-2 border-[#E6DFD3] bg-[#FFFFFF] p-6 sm:p-8 shadow-md">
            {/* Competing Banner Name */}
            <div className="flex items-center justify-between gap-3 border-b border-[#EFE9DF] pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5B574F]">
                  Competing Flyer
                </p>
                <p className="mt-0.5 font-display text-3xl font-bold text-[#262522]">
                  {current.priceMatchDeal.storeDisplayName ??
                    current.priceMatchDeal.banner}
                </p>
              </div>
              <span className="rounded-xl bg-[#E6EDE7] px-3 py-1.5 text-xs font-semibold text-[#2F4234]">
                Save ${current.priceMatchSavings.toFixed(2)}
              </span>
            </div>

            {/* Valid Dates */}
            <div className="mt-4 rounded-xl bg-[#EFE9DF] px-4 py-2.5">
              <p className="text-xs font-medium text-[#5B574F]">Valid dates</p>
              <p className="text-base font-semibold text-[#262522]">
                {current.priceMatchDeal.validDates}
              </p>
            </div>

            {/* Item + Exact Brand/Size/Weight */}
            <div className="mt-5 space-y-1">
              <p className="text-xs font-medium text-[#5B574F]">
                Exact item, brand &amp; size
              </p>
              <h3 className="font-display text-2xl font-bold leading-tight text-[#262522]">
                {current.staple.name}
              </h3>
              <p className="text-lg font-semibold text-[#262522]">
                {current.priceMatchDeal.brandName} ·{' '}
                {current.priceMatchDeal.exactSizeWeight}
              </p>
              {current.priceMatchDeal.flyerTitle && (
                <p className="pt-1 text-xs text-[#5B574F]">
                  Flyer listing: {current.priceMatchDeal.flyerTitle}
                </p>
              )}
            </div>

            {/* Cashier-Readable Sale Price */}
            <div className="mt-6 flex items-baseline justify-between gap-4 rounded-2xl bg-[#E6EDE7] p-5">
              <div>
                <p className="text-xs font-semibold text-[#2F4234]">
                  Flyer Sale Price
                </p>
                <p className="mt-0.5 text-4xl font-bold tracking-tight text-[#2F4234] tabular-nums sm:text-5xl">
                  ${current.priceMatchDeal.salePrice.toFixed(2)}
                </p>
              </div>
              <div className="text-right text-xs text-[#2F4234] tabular-nums">
                <p>vs. {homeStore}</p>
                <p className="font-semibold line-through">
                  ${current.homeStorePrice.toFixed(2)}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <a
                href={getDealFlyerUrl(current.priceMatchDeal)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-4 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
              >
                <span>Open {current.priceMatchDeal.banner} flyer</span>
                <ExternalLink className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
              </a>

              <p className="text-center text-xs text-[#5B574F]">
                {current.priceMatchDeal.source === 'live'
                  ? 'Live Ontario flyer price — tap above to view the full circular for the cashier.'
                  : 'Sample flyer estimate — open the store flyer above to verify the weekly ad in store.'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom deck controls */}
      {matchItems.length > 0 && (
        <footer className="border-t border-[#E6DFD3] bg-[#FFFFFF] px-4 py-3 pb-safe">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3">
            <button
              type="button"
              onClick={goPrev}
              disabled={matchItems.length <= 1}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#EFE9DF] px-4 text-sm font-semibold text-[#262522] transition-colors hover:bg-[#E6DFD3] disabled:opacity-45"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              <span>Previous</span>
            </button>

            <span className="px-2 text-xs font-semibold text-[#5B574F] tabular-nums">
              {safeIndex + 1} / {matchItems.length}
            </span>

            <button
              type="button"
              onClick={goNext}
              disabled={matchItems.length <= 1}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#5E7563] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
            >
              <span>Next</span>
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </footer>
      )}
    </div>
  );
};
