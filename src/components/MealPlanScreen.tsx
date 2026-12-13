import {
  ChevronRight,
  Clock,
  Lock,
  RefreshCw,
  UtensilsCrossed,
} from 'lucide-react';
import React, { useState } from 'react';
import type { AppState, DietaryTag, PlannedDinner } from '../types';
import { RecipeSheet } from './RecipeSheet';
import { TrialBanner } from './TrialBanner';

interface MealPlanScreenProps {
  state: AppState;
  dinners: PlannedDinner[];
  budgetSwapsApplied: number;
  onToggleDietary: (tag: DietaryTag | 'All') => void;
  onToggleLeftoversNight: () => void;
  onSwapMeal: (slotIndex: number) => void;
  onUnlockDemo: () => void;
  onResumeFromPause: () => void;
}

const DIET_OPTIONS: Array<DietaryTag | 'All'> = [
  'All',
  'Vegetarian',
  'Halal',
  'Gluten-Free',
  'Kid-Friendly',
];

export const MealPlanScreen: React.FC<MealPlanScreenProps> = ({
  state,
  dinners,
  budgetSwapsApplied,
  onToggleDietary,
  onToggleLeftoversNight,
  onSwapMeal,
  onUnlockDemo,
  onResumeFromPause,
}) => {
  const [selectedDinner, setSelectedDinner] = useState<PlannedDinner | null>(
    null
  );
  const [showTrialPrompt, setShowTrialPrompt] = useState(false);

  const isFullUnlocked = state.demoTrialUnlocked && !state.pausedForTightWeek;
  const unlockedDinners = isFullUnlocked ? dinners : dinners.slice(0, 2);
  const lockedDinners = isFullUnlocked ? [] : dinners.slice(2);

  return (
    <div className="space-y-5">
      {/* Controls Bar */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#262522]">
              This Week&apos;s Dinners
            </h2>
            <p className="text-xs text-[#5B574F]">
              Prioritizes meals using 2+ Use soon items and {state.homeStore} flyer deals.
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleLeftoversNight}
            aria-pressed={state.useLeftoversNight}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              state.useLeftoversNight
                ? 'bg-[#5E7563] text-white hover:bg-[#4B5F50]'
                : 'border border-[#E6DFD3] bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
            }`}
          >
            <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
            <span>
              {state.useLeftoversNight
                ? 'Leftovers night active (4 dinners)'
                : 'Use cooked leftovers for a dinner night'}
            </span>
          </button>
        </div>

        {/* Dietary filter toggles */}
        <div
          className="mt-3 flex flex-wrap gap-1.5 border-t border-[#EFE9DF] pt-3"
          role="group"
          aria-label="Dietary preferences"
        >
          {DIET_OPTIONS.map((tag) => {
            const isActive =
              tag === 'All'
                ? state.dietaryFilters.length === 0
                : state.dietaryFilters.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={isActive}
                onClick={() => onToggleDietary(tag)}
                className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#5E7563] text-white'
                    : 'bg-[#EFE9DF] text-[#5B574F] hover:text-[#262522]'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        {budgetSwapsApplied > 0 && (
          <div className="mt-3 rounded-xl bg-[#E6EDE7] px-3.5 py-2 text-xs font-medium text-[#2F4234]">
            Hard Week budget cap active (${state.budgetCap}): swapped{' '}
            {budgetSwapsApplied} {budgetSwapsApplied === 1 ? 'dinner' : 'dinners'}{' '}
            to keep your basket affordable.
          </div>
        )}
      </section>

      {/* Unlocked Dinner Cards */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {unlockedDinners.map((dinner) => (
          <article
            key={`${dinner.slotIndex}-${dinner.recipe.id}`}
            className="flex flex-col justify-between rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)] transition-colors hover:border-[#5E7563]/50"
          >
            <button
              type="button"
              onClick={() => setSelectedDinner(dinner)}
              className="group w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5E7563]"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-[#5E7563]">
                  Dinner {dinner.slotIndex + 1}
                </span>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-[#5B574F] transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>

              <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-[#262522]">
                {dinner.recipe.title}
              </h3>

              {/* Unboxed quiet metadata */}
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5B574F] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {dinner.recipe.prepMinutes} min
                </span>
                <span aria-hidden="true">·</span>
                <span>{dinner.recipe.servings} servings</span>
                {dinner.useSoonCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#5C431E]">
                      {dinner.useSoonCount} Use soon
                    </span>
                  </>
                )}
                {dinner.saleCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#2F4234]">
                      {dinner.saleCount} on sale
                    </span>
                  </>
                )}
              </div>

              {/* Leftover-package solver or budget swap badges */}
              {(dinner.finishesBadge || dinner.isBudgetSwap) && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {dinner.finishesBadge && (
                    <span className="inline-block rounded-lg bg-[#E6EDE7] px-2.5 py-1 text-xs font-semibold text-[#2F4234]">
                      {dinner.finishesBadge}
                    </span>
                  )}
                  {dinner.isBudgetSwap && (
                    <span className="inline-block rounded-lg bg-[#E6EDE7] px-2.5 py-1 text-xs font-semibold text-[#2F4234]">
                      Budget-friendly pick
                    </span>
                  )}
                </div>
              )}
            </button>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#EFE9DF] pt-3">
              <button
                type="button"
                onClick={() => setSelectedDinner(dinner)}
                className="min-h-[40px] rounded-xl px-2.5 text-xs font-semibold text-[#5E7563] hover:bg-[#E6EDE7]"
              >
                View recipe &amp; steps
              </button>

              <button
                type="button"
                onClick={() => onSwapMeal(dinner.slotIndex)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#EFE9DF] px-3 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#E6DFD3]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Swap meal</span>
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Free preview section for Dinners 3-5 */}
      {lockedDinners.length > 0 && (
        <section className="space-y-3">
          {!showTrialPrompt ? (
            <button
              type="button"
              onClick={() => setShowTrialPrompt(true)}
              className="flex w-full min-h-[52px] items-center justify-between rounded-2xl border border-dashed border-[#5E7563]/50 bg-[#FFFFFF] px-4 py-3.5 text-left transition-colors hover:bg-[#E6EDE7]/40"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFE9DF] text-[#5E7563]">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#262522]">
                    Unlock Dinners 3–{dinners.length} ({lockedDinners.length} more planned meals)
                  </p>
                  <p className="text-xs text-[#5B574F]">
                    Includes leftover-package pairings across the full week.
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-xl bg-[#5E7563] px-3 py-1.5 text-xs font-semibold text-white">
                Unlock
              </span>
            </button>
          ) : (
            <TrialBanner
              pausedForTightWeek={state.pausedForTightWeek}
              onUnlockDemo={onUnlockDemo}
              onResumeFromPause={onResumeFromPause}
              contextLabel={`Unlock Dinners 3–${dinners.length} for your full week`}
            />
          )}
        </section>
      )}

      {state.useLeftoversNight && (
        <div className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] px-4 py-3.5 text-sm text-[#5B574F]">
          <strong className="font-semibold text-[#262522]">
            Night {dinners.length + 1}:
          </strong>{' '}
          Leftovers Night — enjoy cooked food already waiting in your fridge.
        </div>
      )}

      <RecipeSheet
        recipe={selectedDinner?.recipe ?? null}
        finishesBadge={selectedDinner?.finishesBadge}
        state={state}
        onClose={() => setSelectedDinner(null)}
      />
    </div>
  );
};
