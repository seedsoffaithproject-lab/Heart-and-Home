import {
  BookOpen,
  ChevronRight,
  Clock,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { AppState, DietaryTag, PlannedDinner, Recipe } from '../types';
import { getAllRecipes, getAllStaplesMap, STAPLES } from '../utils/planner';
import { RecipeSheet } from './RecipeSheet';
import { TrialBanner } from './TrialBanner';

interface MealPlanScreenProps {
  state: AppState;
  dinners: PlannedDinner[];
  budgetSwapsApplied: number;
  onToggleDietary: (tag: DietaryTag | 'All') => void;
  onToggleLeftoversNight: () => void;
  onSwapMeal: (slotIndex: number) => void;
  onSelectRecipeForSlot: (recipeId: string, slotIndex: number) => void;
  onAddCustomRecipe: (
    recipe: Omit<Recipe, 'id' | 'isCustom'>,
    addToSlotIndex: number | null
  ) => void;
  onRemoveCustomRecipe: (recipeId: string) => void;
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

const CUSTOM_DIET_TAGS: DietaryTag[] = [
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
  onSelectRecipeForSlot,
  onAddCustomRecipe,
  onRemoveCustomRecipe,
  onUnlockDemo,
  onResumeFromPause,
}) => {
  const [selectedDinner, setSelectedDinner] = useState<PlannedDinner | null>(
    null
  );
  const [previewRecipe, setPreviewRecipe] = useState<Recipe | null>(null);
  const [showTrialPrompt, setShowTrialPrompt] = useState(false);

  // Search & browse all recipes
  const [recipeSearch, setRecipeSearch] = useState('');
  const [browseAllOpen, setBrowseAllOpen] = useState(false);
  const [targetSlot, setTargetSlot] = useState<number>(0);

  // Custom recipe builder state
  const [showCustomBuilder, setShowCustomBuilder] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customPrep, setCustomPrep] = useState('25');
  const [customServings, setCustomServings] = useState('4');
  const [customTags, setCustomTags] = useState<DietaryTag[]>([]);
  const [customStapleIds, setCustomStapleIds] = useState<string[]>([]);
  const [customExtraIngredients, setCustomExtraIngredients] = useState('');
  const [customStepsText, setCustomStepsText] = useState('');
  const [addToPlanNow, setAddToPlanNow] = useState(true);

  const isFullUnlocked = state.demoTrialUnlocked && !state.pausedForTightWeek;
  const unlockedDinners = isFullUnlocked ? dinners : dinners.slice(0, 2);
  const lockedDinners = isFullUnlocked ? [] : dinners.slice(2);
  const availableSlotsCount = unlockedDinners.length || 1;

  const allRecipes = useMemo(() => getAllRecipes(state), [state]);
  const allStaples = useMemo(
    () => [...(state.customStaples ?? []), ...STAPLES],
    [state.customStaples]
  );
  const allStaplesMap = useMemo(() => getAllStaplesMap(state), [state]);

  const plannedIds = useMemo(
    () => new Set(dinners.map((d) => d.recipe.id)),
    [dinners]
  );

  const searchResults = useMemo(() => {
    const q = recipeSearch.trim().toLowerCase();
    if (!q && !browseAllOpen) return [];
    return allRecipes.filter((r) => {
      if (!q) return true;
      if (r.title.toLowerCase().includes(q)) return true;
      if (r.tags.some((t) => t.toLowerCase().includes(q))) return true;
      if (
        r.stapleIds.some((id) =>
          (allStaplesMap[id]?.name ?? '').toLowerCase().includes(q)
        )
      ) {
        return true;
      }
      if (
        (r.customIngredients ?? []).some((ing) => ing.toLowerCase().includes(q))
      ) {
        return true;
      }
      return false;
    });
  }, [allRecipes, allStaplesMap, recipeSearch, browseAllOpen]);

  const toggleCustomTag = (tag: DietaryTag) => {
    setCustomTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleCustomStaple = (id: string) => {
    setCustomStapleIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const handleSaveCustomRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    const title = customTitle.trim();
    if (!title) return;

    const prepMinutes = Math.max(5, Math.min(180, Number(customPrep) || 25));
    const servings = Math.max(1, Math.min(12, Number(customServings) || 4));
    const extras = customExtraIngredients
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const steps = customStepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    onAddCustomRecipe(
      {
        title,
        tags: ['All-Purpose', ...customTags],
        servings,
        prepMinutes,
        stapleIds: customStapleIds,
        customIngredients: extras,
        leftoverPartnerStapleId: null,
        steps,
      },
      addToPlanNow ? Math.min(targetSlot, availableSlotsCount - 1) : null
    );

    setCustomTitle('');
    setCustomPrep('25');
    setCustomServings('4');
    setCustomTags([]);
    setCustomStapleIds([]);
    setCustomExtraIngredients('');
    setCustomStepsText('');
    setShowCustomBuilder(false);
  };

  const activeSheetRecipe = selectedDinner?.recipe ?? previewRecipe;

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

        {/* Search recipes & Add custom recipe */}
        <div className="mt-3 flex flex-col gap-2 border-t border-[#EFE9DF] pt-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B574F]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={recipeSearch}
              onChange={(e) => setRecipeSearch(e.target.value)}
              placeholder="Search recipes or ingredients (e.g. chicken, lentils, tacos)..."
              aria-label="Search recipes or ingredients"
              className="min-h-[42px] w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] pl-9 pr-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBrowseAllOpen((prev) => !prev)}
              aria-expanded={browseAllOpen}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                browseAllOpen
                  ? 'border-[#5E7563] bg-[#E6EDE7] text-[#2F4234]'
                  : 'border-[#E6DFD3] bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {browseAllOpen
                  ? 'Hide all recipes'
                  : `Browse all (${allRecipes.length})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowCustomBuilder((prev) => !prev)}
              aria-expanded={showCustomBuilder}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add custom recipe</span>
            </button>
          </div>
        </div>

        {/* Custom recipe builder */}
        {showCustomBuilder && (
          <form
            onSubmit={handleSaveCustomRecipe}
            className="mt-3 space-y-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#262522]">
                Create Your Own Recipe
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomBuilder(false)}
                className="text-xs font-medium text-[#5B574F] hover:text-[#262522]"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Recipe name (e.g. Honey Garlic Chicken & Rice)"
                aria-label="Custom recipe name"
                className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-6"
              />
              <div className="flex items-center gap-2 sm:col-span-3">
                <label
                  htmlFor="custom-prep-min"
                  className="text-xs font-medium text-[#5B574F] whitespace-nowrap"
                >
                  Prep (min)
                </label>
                <input
                  id="custom-prep-min"
                  type="number"
                  min={5}
                  max={180}
                  value={customPrep}
                  onChange={(e) => setCustomPrep(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-sm text-[#262522] focus:border-[#5E7563] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2 sm:col-span-3">
                <label
                  htmlFor="custom-servings"
                  className="text-xs font-medium text-[#5B574F] whitespace-nowrap"
                >
                  Servings
                </label>
                <input
                  id="custom-servings"
                  type="number"
                  min={1}
                  max={12}
                  value={customServings}
                  onChange={(e) => setCustomServings(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-sm text-[#262522] focus:border-[#5E7563] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-medium text-[#5B574F]">
                Dietary tags (optional)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {CUSTOM_DIET_TAGS.map((tag) => {
                  const selected = customTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleCustomTag(tag)}
                      aria-pressed={selected}
                      className={`min-h-[34px] rounded-xl px-3 text-xs font-semibold transition-colors ${
                        selected
                          ? 'bg-[#5E7563] text-white'
                          : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#5B574F] hover:text-[#262522]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-medium text-[#5B574F]">
                Select staples used (missing ones auto-add to Grocery List):
              </p>
              <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] p-2.5">
                {allStaples.map((st) => {
                  const selected = customStapleIds.includes(st.id);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => toggleCustomStaple(st.id)}
                      aria-pressed={selected}
                      className={`min-h-[30px] rounded-lg px-2.5 text-xs font-medium transition-colors ${
                        selected
                          ? 'bg-[#5E7563] text-white'
                          : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
                      }`}
                    >
                      {st.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={customExtraIngredients}
                onChange={(e) => setCustomExtraIngredients(e.target.value)}
                placeholder="Extra ingredients (comma-separated, optional)"
                aria-label="Extra ingredients"
                className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
              />
              <textarea
                rows={2}
                value={customStepsText}
                onChange={(e) => setCustomStepsText(e.target.value)}
                placeholder="Cooking steps (one step per line, optional)"
                aria-label="Cooking steps"
                className="rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 py-2 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#262522]">
                <input
                  type="checkbox"
                  checked={addToPlanNow}
                  onChange={(e) => setAddToPlanNow(e.target.checked)}
                  className="h-4 w-4 accent-[#5E7563]"
                />
                <span>Put right into Dinner {Math.min(targetSlot + 1, availableSlotsCount)}</span>
              </label>
              <button
                type="submit"
                disabled={!customTitle.trim()}
                className="min-h-[42px] rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
              >
                Save recipe
              </button>
            </div>
          </form>
        )}

        {/* Search / Browse Results Panel */}
        {(recipeSearch.trim() !== '' || browseAllOpen) && (
          <div className="mt-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#262522]">
                {searchResults.length}{' '}
                {searchResults.length === 1 ? 'recipe' : 'recipes'} found
              </p>
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="assign-dinner-slot"
                  className="text-xs text-[#5B574F]"
                >
                  Assign to:
                </label>
                <select
                  id="assign-dinner-slot"
                  value={Math.min(targetSlot, availableSlotsCount - 1)}
                  onChange={(e) => setTargetSlot(Number(e.target.value))}
                  className="min-h-[34px] rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2 text-xs font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none"
                >
                  {unlockedDinners.map((d) => (
                    <option key={d.slotIndex} value={d.slotIndex}>
                      Dinner {d.slotIndex + 1}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {searchResults.length === 0 ? (
              <p className="mt-2 text-xs text-[#5B574F]">
                No recipes matched &ldquo;{recipeSearch}&rdquo;. Try another
                ingredient or add a custom recipe above.
              </p>
            ) : (
              <ul className="mt-2.5 max-h-72 divide-y divide-[#E6DFD3] overflow-y-auto rounded-xl border border-[#E6DFD3] bg-[#FFFFFF]">
                {searchResults.map((recipe) => {
                  const inPlan = plannedIds.has(recipe.id);
                  return (
                    <li
                      key={recipe.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDinner(null);
                              setPreviewRecipe(recipe);
                            }}
                            className="text-left text-sm font-semibold text-[#262522] hover:text-[#5E7563]"
                          >
                            {recipe.title}
                          </button>
                          {recipe.isCustom && (
                            <span className="rounded-md bg-[#EFE9DF] px-1.5 py-0.5 text-[10px] font-semibold text-[#5B574F]">
                              Custom
                            </span>
                          )}
                          {inPlan && (
                            <span className="rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#2F4234]">
                              In this week
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5B574F]">
                          {recipe.prepMinutes} min · {recipe.servings} servings
                          {recipe.tags.filter((t) => t !== 'All-Purpose')
                            .length > 0
                            ? ` · ${recipe.tags
                                .filter((t) => t !== 'All-Purpose')
                                .join(', ')}`
                            : ''}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDinner(null);
                            setPreviewRecipe(recipe);
                          }}
                          className="min-h-[36px] rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#262522] hover:bg-[#EFE9DF]"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSelectRecipeForSlot(
                              recipe.id,
                              Math.min(targetSlot, availableSlotsCount - 1)
                            )
                          }
                          className="min-h-[36px] rounded-xl bg-[#5E7563] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50]"
                        >
                          Use in Dinner {Math.min(targetSlot + 1, availableSlotsCount)}
                        </button>
                        {recipe.isCustom && (
                          <button
                            type="button"
                            onClick={() => onRemoveCustomRecipe(recipe.id)}
                            aria-label={`Remove ${recipe.title}`}
                            className="flex h-[36px] w-[36px] items-center justify-center rounded-xl bg-[#EFE9DF] text-[#5B574F] hover:bg-[#E6DFD3] hover:text-[#262522]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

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
              onClick={() => {
                setPreviewRecipe(null);
                setSelectedDinner(dinner);
              }}
              className="group w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5E7563]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#5E7563]">
                    Dinner {dinner.slotIndex + 1}
                  </span>
                  {dinner.recipe.isCustom && (
                    <span className="rounded-md bg-[#EFE9DF] px-1.5 py-0.5 text-[10px] font-semibold text-[#5B574F]">
                      Custom
                    </span>
                  )}
                </div>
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
                onClick={() => {
                  setPreviewRecipe(null);
                  setSelectedDinner(dinner);
                }}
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
        recipe={activeSheetRecipe}
        finishesBadge={selectedDinner?.finishesBadge}
        state={state}
        onClose={() => {
          setSelectedDinner(null);
          setPreviewRecipe(null);
        }}
      />
    </div>
  );
};
