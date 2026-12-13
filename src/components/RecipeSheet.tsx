import { Check, Clock, Tag, Users, X } from 'lucide-react';
import React from 'react';
import type { AppState, Recipe } from '../types';
import {
  getActiveDeals,
  getAllStaplesMap,
  getHomeStoreDeal,
  getRegularPriceEstimate,
} from '../utils/planner';

interface RecipeSheetProps {
  recipe: Recipe | null;
  finishesBadge?: string | null;
  state: AppState;
  onClose: () => void;
}

export const RecipeSheet: React.FC<RecipeSheetProps> = ({
  recipe,
  finishesBadge,
  state,
  onClose,
}) => {
  if (!recipe) return null;

  const allStaplesMap = getAllStaplesMap(state);
  const activeDeals = getActiveDeals(state);
  const customExtras = recipe.customIngredients ?? [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#262522]/45 sm:items-center sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-sheet-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle for mobile */}
        <div className="flex justify-center pt-3 sm:hidden">
          <div className="h-1.5 w-10 rounded-full bg-[#E6DFD3]" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#EFE9DF] px-5 pb-4 pt-3 sm:pt-5">
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap gap-1.5">
              {recipe.isCustom && (
                <span className="inline-block rounded-lg bg-[#EFE9DF] px-2.5 py-1 text-xs font-semibold text-[#262522]">
                  Custom recipe
                </span>
              )}
              {finishesBadge && (
                <span className="inline-block rounded-lg bg-[#E6EDE7] px-2.5 py-1 text-xs font-semibold text-[#2F4234]">
                  {finishesBadge}
                </span>
              )}
            </div>
            <h2
              id="recipe-sheet-title"
              className="font-display text-xl font-semibold leading-snug text-[#262522]"
            >
              {recipe.title}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B574F]">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {recipe.servings} servings
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {recipe.prepMinutes} min
              </span>
              {recipe.tags.filter((t) => t !== 'All-Purpose').length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {recipe.tags
                      .filter((t) => t !== 'All-Purpose')
                      .join(' · ')}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close recipe"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EFE9DF] text-[#262522] transition-colors hover:bg-[#E6DFD3]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* Ingredients */}
          <div>
            <h3 className="text-sm font-semibold text-[#262522]">
              Ingredients
            </h3>
            {recipe.stapleIds.length === 0 && customExtras.length === 0 ? (
              <p className="mt-2 text-sm text-[#5B574F]">
                No ingredients listed for this custom meal.
              </p>
            ) : (
              <ul className="mt-2.5 divide-y divide-[#EFE9DF] rounded-2xl border border-[#E6DFD3] bg-[#FAF7F2]">
                {recipe.stapleIds.map((stapleId) => {
                  const staple = allStaplesMap[stapleId];
                  if (!staple) return null;
                  const pantryEntry = state.pantry[stapleId];
                  const haveIt = pantryEntry?.haveIt;
                  const useSoon = pantryEntry?.useSoon;
                  const homeDeal = getHomeStoreDeal(
                    stapleId,
                    state.homeStore,
                    activeDeals
                  );
                  const regPrice = getRegularPriceEstimate(
                    stapleId,
                    activeDeals
                  );

                  return (
                    <li
                      key={stapleId}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                    >
                      <div>
                        <span className="font-medium text-[#262522]">
                          {staple.name}
                        </span>
                        <span className="ml-2 text-xs text-[#5B574F]">
                          ({staple.packageSize})
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {haveIt ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold ${
                              useSoon
                                ? 'bg-[#F3E5CF] text-[#5C431E]'
                                : 'bg-[#E6EDE7] text-[#2F4234]'
                            }`}
                          >
                            <Check className="h-3 w-3" aria-hidden="true" />
                            {useSoon ? 'In Pantry · Use soon' : 'In Pantry'}
                          </span>
                        ) : homeDeal ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#E6EDE7] px-2 py-0.5 text-xs font-semibold text-[#2F4234] tabular-nums">
                            <Tag className="h-3 w-3" aria-hidden="true" />
                            On sale at {state.homeStore} ($
                            {homeDeal.salePrice.toFixed(2)})
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-[#5B574F] tabular-nums">
                            Est. ${regPrice.toFixed(2)}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}

                {customExtras.map((ing, idx) => (
                  <li
                    key={`custom-ing-${idx}`}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                  >
                    <span className="font-medium text-[#262522]">{ing}</span>
                    <span className="text-xs text-[#5B574F]">Extra</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Cooking Steps */}
          <div>
            <h3 className="text-sm font-semibold text-[#262522]">
              Step-by-step instructions
            </h3>
            {recipe.steps.length === 0 ? (
              <p className="mt-2 text-sm text-[#5B574F]">
                No steps added for this recipe.
              </p>
            ) : (
              <ol className="mt-3 space-y-3">
                {recipe.steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EFE9DF] text-xs font-semibold text-[#262522] tabular-nums">
                      {idx + 1}
                    </span>
                    <p className="pt-0.5 text-sm leading-relaxed text-[#262522]">
                      {step}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Sticky footer */}
        <div className="border-t border-[#EFE9DF] bg-[#FFFFFF] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] w-full rounded-xl bg-[#5E7563] text-sm font-semibold text-white transition-colors hover:bg-[#4B5F50]"
          >
            Back to Meal Plan
          </button>
        </div>
      </div>
    </div>
  );
};
