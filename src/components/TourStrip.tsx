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
    tab: 'food',
    label: '1 of 7 · Food',
    title: 'See kitchen food & leftovers on hand',
    body: 'Track cooked leftovers and food items currently on hand, mark Use soon items, tap Ran out to send anything to your Shop List, or open + Add / Browse Food Staples.',
  },
  {
    tab: 'supplies',
    label: '2 of 7 · Supplies',
    title: 'Track household supplies & restock timers',
    body: 'Keep cleaning supplies, toiletries, and paper goods separate from food with restock timers, Stock-up deal! alerts, and one-tap Ran out.',
  },
  {
    tab: 'meals',
    label: '3 of 7 · Meal Plan',
    title: 'Cook around your allergies, pantry & recipe links',
    body: 'Set allergies and restrictions, search or paste links to your favorite online recipes, and rank dinners using 2+ Use soon items.',
  },
  {
    tab: 'favorites',
    label: '4 of 7 · Favorites',
    title: 'Keep your favorite recipes & links in one place',
    body: 'Heart any dinner or paste recipe links to store them here, open the original webpage anytime, and drop any favorite into a dinner slot.',
  },
  {
    tab: 'shopping',
    label: '5 of 7 · Shop List',
    title: 'Food & General Supplies to Buy',
    body: 'Subtracting everything on hand in Food and Supplies, this unified list splits Food to Buy and General Supplies to Buy with Next Run Estimate, store pickers, and Bought.',
  },
  {
    tab: 'deals',
    label: '6 of 7 · Deals',
    title: 'Compare 8 stores & track monthly savings',
    body: 'Pick your home store across 8 banners, compare deals side-by-side, open official weekly flyers to price-match, and log bought items.',
  },
  {
    tab: 'flyers',
    label: '7 of 7 · Flyers',
    title: 'Open live Flipp & official store flyers',
    body: 'Jump straight to live Flipp flyers for your postal code or any of the 8 official Ontario store flyers, and compare offline deals for cashier price matching.',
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
