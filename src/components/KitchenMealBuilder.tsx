import {
  BookmarkCheck,
  BookmarkPlus,
  Check,
  ChefHat,
  Clock,
  RefreshCw,
  Shuffle,
  Utensils,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { AppState, PlannedDinner, Recipe } from '../types';
import {
  type GeneratedKitchenMeal,
  generateKitchenMeals,
  type KitchenIngredient,
} from '../utils/kitchenMealGenerator';

interface KitchenMealBuilderProps {
  state: AppState;
  unlockedDinners: PlannedDinner[];
  onAddCustomRecipe: (
    recipe: Omit<Recipe, 'id' | 'isCustom'>,
    addToSlotIndex: number | null,
    saveToFavorites?: boolean
  ) => void;
  onSelectRecipeForSlot: (recipeId: string, slotIndex: number) => void;
}

export const KitchenMealBuilder: React.FC<KitchenMealBuilderProps> = ({
  state,
  unlockedDinners,
  onAddCustomRecipe,
  onSelectRecipeForSlot,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [savedMealFeedback, setSavedMealFeedback] = useState<
    Record<string, 'saved' | 'planned'>
  >({});

  const { inventory, meals } = useMemo(
    () => generateKitchenMeals(state, shuffleSeed),
    [state, shuffleSeed]
  );

  const savedCustomByTitle = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const r of state.customRecipes ?? []) {
      map.set(r.title.trim().toLowerCase(), r);
    }
    return map;
  }, [state.customRecipes]);

  const availableSlotsCount = unlockedDinners.length || 1;
  const safeSlot = Math.min(selectedSlot, availableSlotsCount - 1);

  const buildRecipePayload = (
    meal: GeneratedKitchenMeal
  ): Omit<Recipe, 'id' | 'isCustom'> => ({
    title: meal.title,
    tags: ['All-Purpose', ...meal.tags],
    servings: meal.servings,
    prepMinutes: meal.prepMinutes,
    stapleIds: meal.stapleIds,
    customIngredients: [],
    leftoverPartnerStapleId: null,
    steps: meal.steps,
  });

  const handleSaveToMyRecipes = (meal: GeneratedKitchenMeal) => {
    const lowerTitle = meal.title.trim().toLowerCase();
    if (!savedCustomByTitle.has(lowerTitle)) {
      onAddCustomRecipe(buildRecipePayload(meal), null, true);
    }
    setSavedMealFeedback((prev) => ({ ...prev, [meal.id]: 'saved' }));
  };

  const handleAddToMealPlan = (meal: GeneratedKitchenMeal) => {
    const lowerTitle = meal.title.trim().toLowerCase();
    const existing = savedCustomByTitle.get(lowerTitle);
    if (existing) {
      onSelectRecipeForSlot(existing.id, safeSlot);
    } else {
      onAddCustomRecipe(buildRecipePayload(meal), safeSlot, true);
    }
    setSavedMealFeedback((prev) => ({ ...prev, [meal.id]: 'planned' }));
  };

  const renderRoleList = (label: string, items: KitchenIngredient[]) => (
    <div className="rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#5B574F]">
          {label}
        </span>
        <span className="text-[11px] font-semibold text-[#5E7563] tabular-nums">
          {items.length}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="mt-1 text-xs text-[#5B574F]">None on hand</p>
      ) : (
        <p className="mt-1 text-xs text-[#262522] leading-relaxed">
          {items
            .slice(0, 5)
            .map((item) =>
              item.useSoon ? `${item.shortName} (Use soon)` : item.shortName
            )
            .join(', ')}
          {items.length > 5 ? ` +${items.length - 5} more` : ''}
        </p>
      )}
    </div>
  );

  return (
    <section
      aria-label="Create a Meal From My Kitchen"
      className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E6EDE7] text-[#5E7563]">
              <ChefHat className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-semibold text-[#262522]">
              Create a Meal From My Kitchen
            </h2>
            {inventory.useSoonTotal > 0 && (
              <span className="rounded-lg bg-[#F3E5CF] px-2 py-0.5 text-[11px] font-semibold text-[#5C431E]">
                {inventory.useSoonTotal} Use soon ready
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#5B574F]">
            Assembles 2–3 realistic meals offline using only the{' '}
            <strong className="font-semibold text-[#262522]">
              {inventory.totalOwnedFood} food items
            </strong>{' '}
            currently on hand in your Food tab — prioritizing Use soon ingredients.
          </p>
        </div>

        <div className="flex flex-wrap shrink-0 items-center gap-2">
          {isOpen && meals.length > 0 && (
            <button
              type="button"
              onClick={() => setShuffleSeed((s) => s + 1)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3.5 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#E6DFD3] whitespace-nowrap"
            >
              <Shuffle className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
              <span>Shuffle Combination</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (!isOpen) {
                setIsOpen(true);
              } else {
                setIsOpen(false);
              }
            }}
            aria-expanded={isOpen}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
              isOpen
                ? 'border border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                : 'bg-[#5E7563] text-white hover:bg-[#4B5F50]'
            }`}
          >
            {isOpen ? (
              <>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hide Kitchen Ideas</span>
              </>
            ) : (
              <>
                <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Build From What I Have</span>
              </>
            )}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="mt-4 space-y-4 border-t border-[#EFE9DF] pt-4">
          {/* Owned Kitchen Inventory by Role */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {renderRoleList('Proteins', inventory.proteins)}
            {renderRoleList('Bases / Carbs', inventory.bases)}
            {renderRoleList('Vegetables', inventory.vegetables)}
            {renderRoleList('Flavours / Staples', inventory.flavours)}
          </div>

          {inventory.filteredOutCount > 0 && (
            <p className="rounded-xl bg-[#FAF7F2] px-3 py-2 text-xs text-[#5B574F]">
              {inventory.filteredOutCount} owned{' '}
              {inventory.filteredOutCount === 1 ? 'item was' : 'items were'}{' '}
              excluded to respect your active dietary preferences &amp; restrictions.
            </p>
          )}

          {meals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E6DFD3] bg-[#FAF7F2] p-5 text-center">
              <p className="text-sm font-semibold text-[#262522]">
                Add at least 2 food items in the Food tab to assemble a meal
              </p>
              <p className="mt-1 text-xs text-[#5B574F]">
                Toggle &ldquo;Have it&rdquo; on proteins, veggies, rice/pasta, or pantry staples in the Food tab, then tap Shuffle Combination.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#262522]">
                  {meals.length} offline meal{' '}
                  {meals.length === 1 ? 'idea' : 'ideas'} built from your Food tab
                </p>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="kitchen-builder-slot"
                    className="text-xs text-[#5B574F]"
                  >
                    Quick-add slot:
                  </label>
                  <select
                    id="kitchen-builder-slot"
                    value={safeSlot}
                    onChange={(e) => setSelectedSlot(Number(e.target.value))}
                    className="min-h-[34px] rounded-lg border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none"
                  >
                    {unlockedDinners.map((d) => (
                      <option key={d.slotIndex} value={d.slotIndex}>
                        Dinner {d.slotIndex + 1}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
                {meals.map((meal) => {
                  const isAlreadySaved =
                    savedCustomByTitle.has(meal.title.trim().toLowerCase()) ||
                    savedMealFeedback[meal.id] === 'saved' ||
                    savedMealFeedback[meal.id] === 'planned';
                  const wasAddedToPlan = savedMealFeedback[meal.id] === 'planned';

                  return (
                    <article
                      key={meal.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#E6DFD3] bg-[#FAF7F2] p-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="rounded-lg bg-[#E6EDE7] px-2 py-0.5 text-[11px] font-semibold text-[#2F4234]">
                            {meal.templateName}
                          </span>
                          {meal.useSoonCount > 0 && (
                            <span className="rounded-lg bg-[#F3E5CF] px-2 py-0.5 text-[11px] font-semibold text-[#5C431E]">
                              {meal.useSoonCount} Use soon
                            </span>
                          )}
                        </div>

                        <h3 className="mt-2 font-display text-base font-semibold leading-snug text-[#262522]">
                          {meal.title}
                        </h3>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5B574F] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            Prep {meal.prepMinutes} min
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{meal.servings} servings</span>
                        </div>

                        {/* Owned ingredients used */}
                        <div className="mt-3 rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] p-2.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B574F]">
                            From Your Kitchen ({meal.ingredients.length})
                          </p>
                          <ul className="mt-1.5 flex flex-wrap gap-1.5">
                            {meal.ingredients.map((ing) => (
                              <li
                                key={ing.staple.id}
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium ${
                                  ing.useSoon
                                    ? 'bg-[#F3E5CF] text-[#5C431E]'
                                    : 'bg-[#EFE9DF] text-[#262522]'
                                }`}
                              >
                                <Check
                                  className="h-3 w-3 shrink-0 text-[#5E7563]"
                                  aria-hidden="true"
                                />
                                <span>{ing.staple.name}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* Plain-language steps */}
                        <div className="mt-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B574F]">
                            Cooking Steps
                          </p>
                          <ol className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-[#262522]">
                            {meal.steps.map((step, stepIdx) => (
                              <li key={stepIdx} className="flex gap-2">
                                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#EFE9DF] text-[10px] font-bold text-[#5E7563] mt-0.5">
                                  {stepIdx + 1}
                                </span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E6DFD3] pt-3">
                        <button
                          type="button"
                          onClick={() => handleSaveToMyRecipes(meal)}
                          className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
                            isAlreadySaved
                              ? 'bg-[#E6EDE7] text-[#2F4234]'
                              : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#262522] hover:bg-[#EFE9DF]'
                          }`}
                        >
                          {isAlreadySaved ? (
                            <>
                              <BookmarkCheck
                                className="h-3.5 w-3.5 text-[#5E7563]"
                                aria-hidden="true"
                              />
                              <span>Saved to My Recipes</span>
                            </>
                          ) : (
                            <>
                              <BookmarkPlus
                                className="h-3.5 w-3.5 text-[#5E7563]"
                                aria-hidden="true"
                              />
                              <span>Save to My Recipes</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAddToMealPlan(meal)}
                          className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#5E7563] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
                        >
                          {wasAddedToPlan ? (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>In Dinner {safeSlot + 1}</span>
                            </>
                          ) : (
                            <span>Add to Dinner {safeSlot + 1}</span>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShuffleSeed((s) => s + 1)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#EFE9DF] px-3.5 text-xs font-semibold text-[#262522] hover:bg-[#E6DFD3]"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
                  <span>Shuffle Combination</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
};
