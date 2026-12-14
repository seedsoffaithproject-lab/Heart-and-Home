import { ArrowRight, X } from 'lucide-react';
import React from 'react';
import type { TabId } from '../types';

interface TourStep {
  tab: TabId;
  label: string;
  title: string;
  body: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    tab: 'pantry',
    label: '1 of 7 · Pantry',
    title: 'Track groceries & household restock cycles',
    body: 'Track cooked leftovers, pantry food staples, and household supplies with restock timers, Stock-up deal! alerts, and one-tap + Add to List.',
  },
  {
    tab: 'meals',
    label: '2 of 7 · Meal Plan',
    title: 'Cook around your allergies, pantry & recipe links',
    body: 'Set allergies and restrictions, search or paste links to your favorite online recipes, and rank dinners using 2+ Use soon items.',
  },
  {
    tab: 'favorites',
    label: '3 of 7 · Favorites',
    title: 'Keep your favorite recipes & links in one place',
    body: 'Heart any dinner or paste recipe links to store them here, open the original webpage anytime, and drop any favorite into a dinner slot.',
  },
  {
    tab: 'grocery',
    label: '4 of 7 · Grocery List',
    title: 'Next Run Estimate & instant store comparisons',
    body: 'See groceries plus due household restocks with 13% ON HST, compare prices across 6 retailers, and open your swipeable checkout deck.',
  },
  {
    tab: 'deals',
    label: '5 of 7 · Deals',
    title: 'Compare 6 stores, open flyers & track savings',
    body: 'Pick your home store across 6 banners, compare deals side-by-side, open official weekly flyers to price-match, and log bought items.',
  },
  {
    tab: 'flyers',
    label: '6 of 7 · Flyers',
    title: 'Browse weekly flyers & price-match proof',
    body: 'Compare weekly deals across all 6 stores, save your Ontario postal code, open official flyers for price matching, and pull up large cashier proof cards.',
  },
  {
    tab: 'shopping',
    label: '7 of 7 · Shop List',
    title: 'Your custom list from Pantry & Flyers',
    body: 'Review everything you picked from Pantry and Flyers, pick which store to buy each item from, adjust quantities, and check items off in the aisle.',
  },
];

interface TourStripProps {
  visible: boolean;
  stepIndex: number;
  onSelectTab: (tab: TabId) => void;
  onStepChange: (nextIdx: number) => void;
  onDismiss: () => void;
}

export const TourStrip: React.FC<TourStripProps> = ({
  visible,
  stepIndex,
  onSelectTab,
  onStepChange,
  onDismiss,
}) => {
  if (!visible) return null;

  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const isLast = stepIndex >= TOUR_STEPS.length - 1;

  const handleNext = () => {
    if (isLast) {
      onDismiss();
      return;
    }
    const nextIdx = stepIndex + 1;
    onStepChange(nextIdx);
    onSelectTab(TOUR_STEPS[nextIdx].tab);
  };

  const handleJump = (idx: number) => {
    onStepChange(idx);
    onSelectTab(TOUR_STEPS[idx].tab);
  };

  return (
    <section
      aria-label="Quick app tour"
      className="mb-4 rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#5E7563]">{step.label}</p>
          <h2 className="mt-0.5 font-display text-base font-semibold text-[#262522]">
            {step.title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[#5B574F]">
            {step.body}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss tour"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFE9DF] text-[#5B574F] transition-colors hover:bg-[#E6DFD3] hover:text-[#262522]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE9DF] pt-3">
        <div className="flex items-center gap-1.5">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.tab}
              type="button"
              onClick={() => handleJump(idx)}
              className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                idx === stepIndex
                  ? 'bg-[#E6EDE7] text-[#2F4234]'
                  : 'bg-[#EFE9DF] text-[#5B574F] hover:text-[#262522]'
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium text-[#5B574F] hover:bg-[#EFE9DF] hover:text-[#262522]"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#5E7563] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50]"
          >
            <span>{isLast ? 'Finish tour' : 'Next tab'}</span>
            {!isLast && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </section>
  );
};
