import {
  Check,
  Clock,
  ExternalLink,
  Flame,
  Heart,
  Layers,
  Repeat2,
  ShoppingCart,
  Tag,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { AppState, BatchPrepItem, CookedLeftover, Recipe } from '../types';
import {
  getRecipeNutritionPerServing,
  getRecipeTimeBreakdown,
} from '../utils/nutrition';
import {
  getActiveDeals,
  getAllStaplesMap,
  getHomeStoreDeal,
  getRegularPriceEstimate,
} from '../utils/planner';
import { isSafeHttpUrl } from '../utils/recipeImport';
import { getTodayDateInput } from '../utils/storage';

interface RecipeSheetProps {
  recipe: Recipe | null;
  slotIndex?: number | null;
  plannedDinnerCount?: number;
  finishesBadge?: string | null;
  batchNotes?: BatchPrepItem[];
  assignedLeftovers?: CookedLeftover[];
  state: AppState;
  isFavorite?: boolean;
  initialShowNutrition?: boolean;
  initialServings?: 2 | 4 | 6 | null;
  onChangeServings?: (servings: 2 | 4 | 6) => void;
  onToggleFavorite?: (recipeId: string) => void;
  onAddLeftover?: (
    dishName: string,
    portions: 1 | 2 | 3 | 4,
    madeOn: string,
    plannedSlotIndex?: number | null
  ) => void;
  onRepeatDinnerForSlots?: (
    recipeId: string,
    recipeTitle: string,
    sourceSlotIndex: number,
    slotIndexes: number[]
  ) => void;
  onAddMissingIngredients?: (stapleIds: string[]) => number;
  onClose: () => void;
}

const SERVING_PRESETS = [2, 4, 6] as const;

export const RecipeSheet: React.FC<RecipeSheetProps> = ({
  recipe,
  slotIndex = null,
  plannedDinnerCount = 5,
  finishesBadge,
  batchNotes = [],
  assignedLeftovers = [],
  state,
  isFavorite = false,
  initialShowNutrition = false,
  initialServings = null,
  onChangeServings,
  onToggleFavorite,
  onAddLeftover,
  onRepeatDinnerForSlots,
  onAddMissingIngredients,
  onClose,
}) => {
  const [showNutrition, setShowNutrition] = useState(initialShowNutrition);
  const [scaledServings, setScaledServings] = useState<number>(
    initialServings ?? recipe?.servings ?? 4
  );
  const [showLeftoverPicker, setShowLeftoverPicker] = useState(false);
  const [leftoverTargetSlot, setLeftoverTargetSlot] = useState<string>('');
  const [leftoverSavedMsg, setLeftoverSavedMsg] = useState<string | null>(null);
  const [showRepeatPicker, setShowRepeatPicker] = useState(false);
  const [repeatSelectedSlots, setRepeatSelectedSlots] = useState<number[]>([]);
  const [repeatSavedMsg, setRepeatSavedMsg] = useState<string | null>(null);
  const [addedMissingMsg, setAddedMissingMsg] = useState<string | null>(null);

  useEffect(() => {
    setShowNutrition(initialShowNutrition);
    setScaledServings(initialServings ?? recipe?.servings ?? 4);
    setShowLeftoverPicker(false);
    setLeftoverTargetSlot('');
    setLeftoverSavedMsg(null);
    setShowRepeatPicker(false);
    setRepeatSelectedSlots([]);
    setRepeatSavedMsg(null);
    setAddedMissingMsg(null);
  }, [recipe?.id, recipe?.servings, initialServings, initialShowNutrition]);

  if (!recipe) return null;

  const safeSourceUrl = isSafeHttpUrl(recipe.sourceUrl)
    ? recipe.sourceUrl
    : null;

  const allStaplesMap = getAllStaplesMap(state);
  const activeDeals = getActiveDeals(state);
  const customExtras = recipe.customIngredients ?? [];
  const timeInfo = getRecipeTimeBreakdown(recipe);
  const nutrition = getRecipeNutritionPerServing(recipe);
  const scaleFactor =
    recipe.servings > 0 ? scaledServings / recipe.servings : 1;
  const isScaled = scaledServings !== recipe.servings;
  const formattedFactor = Number.isInteger(scaleFactor)
    ? `${scaleFactor}×`
    : `${Number(scaleFactor.toFixed(2))}×`;

  const missingStapleIds = recipe.stapleIds.filter(
    (id) => Boolean(allStaplesMap[id]) && !state.pantry[id]?.haveIt
  );

  const handleSaveLeftover = (portions: 1 | 2 | 3 | 4) => {
    if (!onAddLeftover) return;
    const assignedSlot =
      leftoverTargetSlot === '' ? null : Number(leftoverTargetSlot);
    onAddLeftover(recipe.title, portions, getTodayDateInput(), assignedSlot);
    setShowLeftoverPicker(false);
    setLeftoverTargetSlot('');
    setLeftoverSavedMsg(
      assignedSlot !== null
        ? `Saved ${portions} ${portions === 1 ? 'portion' : 'portions'} and assigned to Dinner ${assignedSlot + 1}.`
        : `Saved ${portions} leftover ${portions === 1 ? 'portion' : 'portions'} to your Food tab.`
    );
  };

  const handleAddMissing = () => {
    if (!onAddMissingIngredients || missingStapleIds.length === 0) return;
    const addedCount = onAddMissingIngredients(missingStapleIds);
    if (addedCount > 0) {
      setAddedMissingMsg(
        `Added ${addedCount} missing ${addedCount === 1 ? 'ingredient' : 'ingredients'} to your Shop List.`
      );
    } else {
      setAddedMissingMsg('All missing ingredients are already on your Shop List.');
    }
  };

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
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {scaledServings} servings
                {isScaled ? ` (${formattedFactor})` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {timeInfo.shortLabel}
                {timeInfo.cookMinutes !== null
                  ? ` (${timeInfo.totalMinutes} min total)`
                  : ''}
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

          <div className="flex shrink-0 items-center gap-2">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(recipe.id)}
                aria-pressed={isFavorite}
                aria-label={
                  isFavorite ? 'Remove from favorites' : 'Save to favorites'
                }
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors ${
                  isFavorite
                    ? 'bg-[#F3E5CF] text-[#5C431E]'
                    : 'bg-[#EFE9DF] text-[#5B574F] hover:bg-[#E6DFD3] hover:text-[#262522]'
                }`}
              >
                <Heart
                  className="h-5 w-5"
                  fill={isFavorite ? 'currentColor' : 'none'}
                />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close recipe"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EFE9DF] text-[#262522] transition-colors hover:bg-[#E6DFD3]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {safeSourceUrl && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-[#5E7563]">
                  Saved recipe link
                </p>
                <p className="truncate text-xs text-[#5B574F]">{safeSourceUrl}</p>
              </div>
              <a
                href={safeSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-[#5E7563] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50]"
              >
                <span>Open original</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          )}

          {(state.specialDietaryNotes.trim() ||
            state.avoidIngredients.length > 0) && (
            <div className="rounded-xl bg-[#F3E5CF] px-3.5 py-2.5 text-xs text-[#5C431E]">
              {state.avoidIngredients.length > 0 && (
                <p className="font-semibold">
                  Avoiding: {state.avoidIngredients.join(', ')}
                </p>
              )}
              {state.specialDietaryNotes.trim() && (
                <p className={state.avoidIngredients.length > 0 ? 'mt-0.5' : ''}>
                  Special request: {state.specialDietaryNotes}
                </p>
              )}
            </div>
          )}

          {(batchNotes.length > 0 || assignedLeftovers.length > 0) && (
            <div className="space-y-1.5 rounded-xl border border-[#E6DFD3] bg-[#E6EDE7]/70 px-3.5 py-2.5 text-xs text-[#2F4234]">
              {assignedLeftovers.map((leftover) => (
                <p key={leftover.id} className="flex items-center gap-1.5 font-semibold">
                  <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Uses leftover: {leftover.dishName} ({leftover.portions}{' '}
                    {leftover.portions === 1 ? 'portion' : 'portions'})
                  </span>
                </p>
              ))}
              {batchNotes.map((batch) => {
                const isCookDay =
                  typeof slotIndex === 'number' &&
                  batch.sourceSlotIndex === slotIndex;
                const otherSlots = batch.slotIndexes
                  .filter((s) => s !== slotIndex)
                  .map((s) => `Dinner ${s + 1}`)
                  .join(', ');
                return (
                  <p key={batch.id} className="flex items-center gap-1.5 font-semibold">
                    {batch.isFullMeal ? (
                      <Repeat2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {batch.isFullMeal
                        ? isCookDay
                          ? `Cook double today — serves ${otherSlots} too`
                          : `Leftover dinner — made with Dinner ${batch.sourceSlotIndex + 1}`
                        : isCookDay
                          ? `Batch-cook ${batch.name} today — save extra for ${otherSlots}`
                          : `Reuses ${batch.name} cooked with Dinner ${batch.sourceSlotIndex + 1}`}
                    </span>
                  </p>
                );
              })}
            </div>
          )}

          {/* Quick Meal Controls: Serving Scaler + Nutrition + Save Leftovers */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center gap-1 rounded-full border border-[#E6DFD3] bg-[#FAF7F2] p-1"
                role="group"
                aria-label="Scale servings"
              >
                <span className="pl-2 pr-1 text-[11px] font-semibold text-[#5B574F]">
                  Servings:
                </span>
                {SERVING_PRESETS.map((count) => {
                  const active = scaledServings === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => {
                        setScaledServings(count);
                        onChangeServings?.(count);
                      }}
                      aria-pressed={active}
                      className={`min-h-[30px] min-w-[30px] rounded-full px-2.5 text-xs font-bold tabular-nums transition-colors ${
                        active
                          ? 'bg-[#5E7563] text-white'
                          : 'text-[#262522] hover:bg-[#EFE9DF]'
                      }`}
                    >
                      {count}
                    </button>
                  );
                })}
              </div>

              {nutrition && (
                <button
                  type="button"
                  onClick={() => setShowNutrition((prev) => !prev)}
                  aria-expanded={showNutrition}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                    showNutrition
                      ? 'border-[#5E7563] bg-[#E6EDE7] text-[#2F4234]'
                      : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                  }`}
                >
                  <Flame
                    className="h-3.5 w-3.5 text-[#5E7563]"
                    aria-hidden="true"
                  />
                  <span>
                    {showNutrition ? 'Hide nutrition' : 'Nutrition / serving'}
                  </span>
                </button>
              )}

              {onAddLeftover && (
                <button
                  type="button"
                  onClick={() => {
                    setShowLeftoverPicker((prev) => !prev);
                    setShowRepeatPicker(false);
                    setLeftoverSavedMsg(null);
                  }}
                  aria-expanded={showLeftoverPicker}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                    showLeftoverPicker
                      ? 'border-[#5E7563] bg-[#E6EDE7] text-[#2F4234]'
                      : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                  }`}
                >
                  <UtensilsCrossed
                    className="h-3.5 w-3.5 text-[#5E7563]"
                    aria-hidden="true"
                  />
                  <span>Save leftovers</span>
                </button>
              )}

              {onRepeatDinnerForSlots &&
                typeof slotIndex === 'number' &&
                plannedDinnerCount > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowRepeatPicker((prev) => !prev);
                      setShowLeftoverPicker(false);
                      setRepeatSavedMsg(null);
                    }}
                    aria-expanded={showRepeatPicker}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                      showRepeatPicker
                        ? 'border-[#5E7563] bg-[#E6EDE7] text-[#2F4234]'
                        : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                    }`}
                  >
                    <Repeat2
                      className="h-3.5 w-3.5 text-[#5E7563]"
                      aria-hidden="true"
                    />
                    <span>Make for multiple nights</span>
                  </button>
                )}
            </div>

            {showRepeatPicker &&
              onRepeatDinnerForSlots &&
              typeof slotIndex === 'number' && (
                <div className="space-y-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3.5 py-3">
                  <p className="text-xs font-semibold text-[#262522]">
                    Also serve <strong>{recipe.title}</strong> on:
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {Array.from({ length: plannedDinnerCount }, (_, idx) =>
                      idx === slotIndex ? null : (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setRepeatSelectedSlots((prev) =>
                              prev.includes(idx)
                                ? prev.filter((s) => s !== idx)
                                : [...prev, idx].sort((a, b) => a - b)
                            )
                          }
                          aria-pressed={repeatSelectedSlots.includes(idx)}
                          className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                            repeatSelectedSlots.includes(idx)
                              ? 'bg-[#5E7563] text-white'
                              : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#5B574F] hover:text-[#262522]'
                          }`}
                        >
                          Dinner {idx + 1}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      disabled={repeatSelectedSlots.length === 0}
                      onClick={() => {
                        const allSlots = [slotIndex, ...repeatSelectedSlots].sort(
                          (a, b) => a - b
                        );
                        onRepeatDinnerForSlots(
                          recipe.id,
                          recipe.title,
                          slotIndex,
                          allSlots
                        );
                        setRepeatSavedMsg(
                          `Set Dinner ${allSlots.map((s) => s + 1).join(' & ')} to share this meal.`
                        );
                        setShowRepeatPicker(false);
                        setRepeatSelectedSlots([]);
                      }}
                      className="min-h-[34px] rounded-lg bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}

            {repeatSavedMsg && (
              <p
                role="status"
                className="flex items-center gap-1.5 rounded-xl bg-[#E6EDE7] px-3 py-2 text-xs font-semibold text-[#2F4234]"
              >
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{repeatSavedMsg}</span>
              </p>
            )}

            {isScaled && (
              <p className="rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] px-3 py-2 text-xs text-[#5B574F]">
                Scaled from {recipe.servings} to{' '}
                <strong className="text-[#262522]">{scaledServings} servings</strong> (
                {formattedFactor} batch) — adjust ingredient amounts proportionally as you cook.
              </p>
            )}

            {showLeftoverPicker && onAddLeftover && (
              <div className="space-y-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3.5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#262522]">
                    Save portions to fridge (and optionally assign to a later dinner):
                  </p>
                  {plannedDinnerCount > 1 && (
                    <select
                      value={leftoverTargetSlot}
                      onChange={(e) => setLeftoverTargetSlot(e.target.value)}
                      aria-label="Assign leftover to a later dinner"
                      className="min-h-[34px] rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2 text-xs font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none"
                    >
                      <option value="">Fridge shelf only</option>
                      {Array.from({ length: plannedDinnerCount }, (_, idx) =>
                        idx === slotIndex ? null : (
                          <option key={idx} value={String(idx)}>
                            Use on Dinner {idx + 1}
                          </option>
                        )
                      )}
                    </select>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {([1, 2, 3, 4] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleSaveLeftover(p)}
                      className="min-h-[34px] min-w-[48px] rounded-lg bg-[#5E7563] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] tabular-nums"
                    >
                      {p} {p === 1 ? 'ptn' : 'ptns'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {leftoverSavedMsg && (
              <p
                role="status"
                className="flex items-center gap-1.5 rounded-xl bg-[#E6EDE7] px-3 py-2 text-xs font-semibold text-[#2F4234]"
              >
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{leftoverSavedMsg}</span>
              </p>
            )}

            {nutrition && showNutrition && (
              <div className="rounded-2xl border border-[#E6DFD3] bg-[#FAF7F2] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E6DFD3] pb-2.5">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5E7563]">
                      Nutrition Per Serving
                    </p>
                    <p className="text-[11px] text-[#5B574F]">
                      Per 1 serving (recipe makes {scaledServings}
                      {isScaled ? `, originally ${recipe.servings}` : ''})
                    </p>
                  </div>
                  <p className="font-display text-2xl font-bold text-[#262522] tabular-nums">
                    {nutrition.info.calories}{' '}
                    <span className="font-sans text-xs font-semibold text-[#5B574F]">
                      kcal
                    </span>
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {[
                    { label: 'Protein', value: `${nutrition.info.proteinG} g` },
                    { label: 'Carbs', value: `${nutrition.info.carbsG} g` },
                    { label: 'Fat', value: `${nutrition.info.fatG} g` },
                    { label: 'Fibre', value: `${nutrition.info.fiberG} g` },
                    {
                      label: 'Sodium',
                      value: `${nutrition.info.sodiumMg} mg`,
                    },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 py-2 text-center"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5B574F]">
                        {stat.label}
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[#262522] tabular-nums">
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>

                <p className="mt-2.5 text-[11px] leading-relaxed text-[#5B574F]">
                  {nutrition.isCatalogEstimate
                    ? 'Estimated from catalog ingredients — actual nutrition varies by brand, amounts, and oil or seasoning used.'
                    : 'Estimated per-serving values — actual nutrition varies by brand, cut, and oil or seasoning used.'}
                </p>
              </div>
            )}
          </div>

          {/* Ingredients */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#262522]">
                Ingredients
              </h3>
              {onAddMissingIngredients && missingStapleIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleAddMissing}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[#E6EDE7] px-3 text-xs font-semibold text-[#2F4234] transition-colors hover:bg-[#D7E3D9] tabular-nums"
                >
                  <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Add {missingStapleIds.length} missing to Shop List
                  </span>
                </button>
              )}
            </div>
            {addedMissingMsg && (
              <p
                role="status"
                className="mt-2 flex items-center gap-1.5 rounded-xl bg-[#E6EDE7] px-3 py-2 text-xs font-semibold text-[#2F4234]"
              >
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{addedMissingMsg}</span>
              </p>
            )}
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
