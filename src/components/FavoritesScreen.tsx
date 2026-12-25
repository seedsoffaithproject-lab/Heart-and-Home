import {
  Clock,
  ExternalLink,
  Flame,
  Heart,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import type {
  AppState,
  MealSlotSelection,
  PlannedDinner,
  Recipe,
} from '../types';
import {
  formatAssignButtonLabel,
  formatSlotShortLabel,
  sortMealSlots,
} from '../utils/calendar';
import {
  getRecipeNutritionPerServing,
  getRecipeTimeBreakdown,
} from '../utils/nutrition';
import {
  getAllRecipes,
  getAllStaplesMap,
  isRecipeAllowedByRestrictions,
} from '../utils/planner';
import {
  fetchRecipeMetadataFromUrl,
  isSafeHttpUrl,
  normalizeHttpUrl,
  parseRecipeText,
} from '../utils/recipeImport';
import { MealSlotPicker } from './MealSlotPicker';
import { RecipeSheet } from './RecipeSheet';

interface FavoritesScreenProps {
  state: AppState;
  dinners: PlannedDinner[];
  onToggleFavoriteRecipe: (recipeId: string) => void;
  onSelectRecipeForSlot: (recipeId: string, slotIndex: number) => void;
  onAssignRecipeToMeals?: (
    recipe: Recipe,
    slots: MealSlotSelection[],
    servings?: 2 | 4 | 6
  ) => void;
  onAddCustomRecipe: (
    recipe: Omit<Recipe, 'id' | 'isCustom'>,
    addToSlotIndex: number | null,
    saveToFavorites?: boolean
  ) => void;
  onRemoveCustomRecipe: (recipeId: string) => void;
  onAddLeftover: (
    dishName: string,
    portions: 1 | 2 | 3 | 4,
    madeOn: string,
    plannedSlotIndex?: number | null
  ) => void;
  onAddMissingIngredients: (stapleIds: string[]) => number;
  onOpenMealPlan: () => void;
}

type FavoritesFilter = 'all' | 'linked' | 'builtin';

export const FavoritesScreen: React.FC<FavoritesScreenProps> = ({
  state,
  dinners,
  onToggleFavoriteRecipe,
  onSelectRecipeForSlot,
  onAssignRecipeToMeals,
  onAddCustomRecipe,
  onRemoveCustomRecipe,
  onAddLeftover,
  onAddMissingIngredients,
  onOpenMealPlan,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FavoritesFilter>('all');
  const [selectedMealSlots, setSelectedMealSlots] = useState<
    MealSlotSelection[]
  >([{ period: 'dinner', index: 0 }]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [previewRecipe, setPreviewRecipe] = useState<Recipe | null>(null);
  const [openNutritionOnSheet, setOpenNutritionOnSheet] = useState(false);
  const [assignedFeedbackId, setAssignedFeedbackId] = useState<string | null>(
    null
  );

  // Quick paste-link form state
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [linkImporting, setLinkImporting] = useState(false);
  const [linkFeedback, setLinkFeedback] = useState<string | null>(null);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkPrep, setLinkPrep] = useState('30');
  const [linkServings, setLinkServings] = useState('4');
  const [linkMatchedStaples, setLinkMatchedStaples] = useState<string[]>([]);
  const [linkExtraIngredients, setLinkExtraIngredients] = useState('');
  const [linkStepsText, setLinkStepsText] = useState('');
  const [linkAddToPlan, setLinkAddToPlan] = useState(false);
  const [showPasteText, setShowPasteText] = useState(false);
  const [pastedRecipeText, setPastedRecipeText] = useState('');
  const lastAutoFetchedUrlRef = useRef<string | null>(null);

  const isFullUnlocked = state.demoTrialUnlocked && !state.pausedForTightWeek;
  const unlockedDinners = isFullUnlocked ? dinners : dinners.slice(0, 2);
  const availableSlotsCount = unlockedDinners.length || 1;
  const effectiveSelectedSlots = selectedMealSlots.filter(
    (s) => s.period !== 'dinner' || s.index < availableSlotsCount
  );
  const firstDinnerIdx = effectiveSelectedSlots.find(
    (s) => s.period === 'dinner'
  )?.index;
  const safeTargetSlot = Math.min(firstDinnerIdx ?? 0, availableSlotsCount - 1);
  const assignButtonLabel = formatAssignButtonLabel(effectiveSelectedSlots);

  const allRecipes = useMemo(() => getAllRecipes(state), [state]);
  const allStaplesMap = useMemo(() => getAllStaplesMap(state), [state]);

  const favoriteRecipes = useMemo(() => {
    const favSet = new Set(state.favoriteRecipeIds ?? []);
    return allRecipes.filter((r) => favSet.has(r.id));
  }, [allRecipes, state.favoriteRecipeIds]);

  const plannedSlotByRecipeId = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of dinners) {
      map.set(d.recipe.id, d.slotIndex);
    }
    return map;
  }, [dinners]);

  const filteredFavorites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return favoriteRecipes.filter((recipe) => {
      if (filterMode === 'linked' && !isSafeHttpUrl(recipe.sourceUrl)) {
        return false;
      }
      if (filterMode === 'builtin' && recipe.isCustom) {
        return false;
      }
      if (!q) return true;
      if (recipe.title.toLowerCase().includes(q)) return true;
      if (recipe.tags.some((t) => t.toLowerCase().includes(q))) return true;
      if (
        recipe.stapleIds.some((id) =>
          (allStaplesMap[id]?.name ?? '').toLowerCase().includes(q)
        )
      ) {
        return true;
      }
      if (
        (recipe.customIngredients ?? []).some((ing) =>
          ing.toLowerCase().includes(q)
        )
      ) {
        return true;
      }
      if ((recipe.sourceUrl ?? '').toLowerCase().includes(q)) return true;
      return false;
    });
  }, [favoriteRecipes, filterMode, searchQuery, allStaplesMap]);

  const handleFetchLink = async (overrideUrl?: string) => {
    const targetUrl = (overrideUrl ?? linkUrlInput).trim();
    if (!targetUrl) return;
    setLinkFeedback('Reading recipe details automatically...');
    setLinkImporting(true);
    lastAutoFetchedUrlRef.current = targetUrl;
    try {
      const draft = await fetchRecipeMetadataFromUrl(targetUrl);
      setLinkUrlInput(draft.sourceUrl);
      if (draft.title) setLinkTitle(draft.title);
      setLinkPrep(String(draft.prepMinutes));
      setLinkServings(String(draft.servings));
      setLinkMatchedStaples(draft.matchedStapleIds);
      setLinkExtraIngredients(draft.extraIngredients.join(', '));
      setLinkStepsText(draft.steps.join('\n'));
      const totalIngs =
        draft.matchedStapleIds.length + draft.extraIngredients.length;
      setLinkFeedback(
        draft.warning ??
          `Imported "${draft.title}" (${totalIngs} ingredient${
            totalIngs === 1 ? '' : 's'
          }${draft.steps.length > 0 ? `, ${draft.steps.length} steps` : ''}) — review below and tap Save to Favorites.`
      );
    } catch (err) {
      setLinkFeedback(
        err instanceof Error
          ? err.message
          : 'Please paste a valid recipe link (https://...).'
      );
    } finally {
      setLinkImporting(false);
    }
  };

  const handleLinkUrlPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').trim();
    if (!pasted) return;
    if (/^https?:\/\//i.test(pasted) || /^[a-z0-9-]+\.[a-z]{2,}\//i.test(pasted)) {
      const normalized = normalizeHttpUrl(pasted);
      if (normalized && normalized !== lastAutoFetchedUrlRef.current) {
        window.setTimeout(() => {
          void handleFetchLink(normalized);
        }, 0);
      }
    }
  };

  const handleParsePastedText = () => {
    if (!pastedRecipeText.trim()) return;
    const draft = parseRecipeText(
      pastedRecipeText,
      normalizeHttpUrl(linkUrlInput) ?? ''
    );
    if (draft.title) setLinkTitle(draft.title);
    setLinkPrep(String(draft.prepMinutes));
    setLinkServings(String(draft.servings));
    setLinkMatchedStaples(draft.matchedStapleIds);
    setLinkExtraIngredients(draft.extraIngredients.join(', '));
    setLinkStepsText(draft.steps.join('\n'));
    const totalIngs =
      draft.matchedStapleIds.length + draft.extraIngredients.length;
    setLinkFeedback(
      draft.warning ??
        `Filled "${draft.title}" from pasted text (${totalIngs} ingredient${
          totalIngs === 1 ? '' : 's'
        }${draft.steps.length > 0 ? `, ${draft.steps.length} steps` : ''}).`
    );
    setPastedRecipeText('');
    setShowPasteText(false);
  };

  const handleSaveLink = (e: React.FormEvent) => {
    e.preventDefault();
    const safeUrl = normalizeHttpUrl(linkUrlInput);
    const title = linkTitle.trim();
    if (!title || !safeUrl) {
      setLinkFeedback('Please include both a valid recipe link and a title.');
      return;
    }

    const prepMinutes = Math.max(5, Math.min(240, Number(linkPrep) || 30));
    const servings = Math.max(1, Math.min(16, Number(linkServings) || 4));
    const extras = linkExtraIngredients
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const steps = linkStepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    onAddCustomRecipe(
      {
        title,
        tags: ['All-Purpose'],
        servings,
        prepMinutes,
        stapleIds: linkMatchedStaples,
        customIngredients: extras,
        leftoverPartnerStapleId: null,
        steps,
        sourceUrl: safeUrl,
      },
      linkAddToPlan ? safeTargetSlot : null,
      true
    );

    setLinkUrlInput('');
    setLinkTitle('');
    setLinkPrep('30');
    setLinkServings('4');
    setLinkMatchedStaples([]);
    setLinkExtraIngredients('');
    setLinkStepsText('');
    setLinkFeedback(null);
    setPastedRecipeText('');
    setShowPasteText(false);
    lastAutoFetchedUrlRef.current = null;
    setShowLinkForm(false);
  };

  const handleAssignFavorite = (recipe: Recipe) => {
    const targets = sortMealSlots(effectiveSelectedSlots);
    if (onAssignRecipeToMeals && targets.length > 0) {
      onAssignRecipeToMeals(
        recipe,
        targets,
        recipe.servings === 2 || recipe.servings === 4 || recipe.servings === 6
          ? recipe.servings
          : 4
      );
    } else {
      onSelectRecipeForSlot(recipe.id, safeTargetSlot);
    }
    setAssignedFeedbackId(recipe.id);
    window.setTimeout(() => {
      setAssignedFeedbackId((curr) => (curr === recipe.id ? null : curr));
    }, 2500);
  };

  return (
    <div className="space-y-5">
      {/* Header & Link Adder */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-xl font-semibold text-[#262522]">
              Favorite Recipes
            </h1>
            <p className="mt-0.5 text-xs text-[#5B574F]">
              {favoriteRecipes.length === 0
                ? 'Save go-to recipes from Meal Plan or paste links to your favorite online dishes.'
                : `${favoriteRecipes.length} saved ${
                    favoriteRecipes.length === 1 ? 'recipe' : 'recipes'
                  } ready to drop into any dinner slot.`}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowLinkForm((prev) => !prev)}
            aria-expanded={showLinkForm}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{showLinkForm ? 'Close link form' : 'Paste recipe link'}</span>
          </button>
        </div>

        {showLinkForm && (
          <form
            onSubmit={handleSaveLink}
            className="mt-4 space-y-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#262522]">
                  Add a Favorite Recipe Link
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowLinkForm(false)}
                className="text-xs font-medium text-[#5B574F] hover:text-[#262522]"
              >
                Cancel
              </button>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                value={linkUrlInput}
                onChange={(e) => setLinkUrlInput(e.target.value)}
                onPaste={handleLinkUrlPaste}
                placeholder="Paste a recipe link — details fill automatically"
                aria-label="Favorite recipe URL"
                className="min-h-[42px] flex-1 rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleFetchLink()}
                disabled={!linkUrlInput.trim() || linkImporting}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-4 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#E6DFD3] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${linkImporting ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{linkImporting ? 'Reading link...' : 'Fetch details'}</span>
              </button>
            </div>

            {linkFeedback && (
              <p className="rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 py-2 text-xs text-[#5B574F]">
                {linkFeedback}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowPasteText((prev) => !prev)}
                aria-expanded={showPasteText}
                className="text-xs font-semibold text-[#5E7563] underline-offset-2 hover:underline"
              >
                {showPasteText
                  ? 'Hide recipe text box'
                  : 'Paste recipe text instead'}
              </button>
              <span className="text-[11px] text-[#5B574F]">
                Helpful for paywalled or blocked sites
              </span>
            </div>

            {showPasteText && (
              <div className="space-y-2 rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] p-3">
                <textarea
                  rows={5}
                  value={pastedRecipeText}
                  onChange={(e) => setPastedRecipeText(e.target.value)}
                  placeholder="Copy and paste the recipe's title, ingredients, and steps from the webpage here..."
                  aria-label="Paste recipe text to auto-fill"
                  className="min-h-[120px] w-full resize-y rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 py-2 text-sm leading-relaxed text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleParsePastedText}
                    disabled={!pastedRecipeText.trim()}
                    className="min-h-[38px] rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
                  >
                    Fill from pasted text
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <input
                type="text"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder="Recipe name (auto-fills on fetch, or type here)"
                aria-label="Favorite recipe title"
                className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-6"
              />
              <div className="flex items-center gap-2 sm:col-span-3">
                <label
                  htmlFor="fav-link-prep"
                  className="text-xs font-medium text-[#5B574F] whitespace-nowrap"
                >
                  Prep (min)
                </label>
                <input
                  id="fav-link-prep"
                  type="number"
                  min={5}
                  max={240}
                  value={linkPrep}
                  onChange={(e) => setLinkPrep(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-sm text-[#262522] focus:border-[#5E7563] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2 sm:col-span-3">
                <label
                  htmlFor="fav-link-servings"
                  className="text-xs font-medium text-[#5B574F] whitespace-nowrap"
                >
                  Servings
                </label>
                <input
                  id="fav-link-servings"
                  type="number"
                  min={1}
                  max={16}
                  value={linkServings}
                  onChange={(e) => setLinkServings(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-sm text-[#262522] focus:border-[#5E7563] focus:outline-none"
                />
              </div>
            </div>

            {linkMatchedStaples.length > 0 && (
              <p className="text-xs font-medium text-[#2F4234]">
                Matched {linkMatchedStaples.length} pantry{' '}
                {linkMatchedStaples.length === 1 ? 'staple' : 'staples'}:{' '}
                {linkMatchedStaples
                  .map((id) => allStaplesMap[id]?.name ?? id)
                  .join(', ')}
              </p>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:items-start">
              <input
                type="text"
                value={linkExtraIngredients}
                onChange={(e) => setLinkExtraIngredients(e.target.value)}
                placeholder="Ingredients / notes (comma-separated, optional)"
                aria-label="Extra ingredients"
                className="min-h-[42px] w-full rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
              />
              <textarea
                rows={3}
                value={linkStepsText}
                onChange={(e) => setLinkStepsText(e.target.value)}
                placeholder="Steps or personal tweaks (optional)"
                aria-label="Cooking steps"
                className="min-h-[88px] w-full resize-y rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 py-2.5 text-sm leading-relaxed text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#262522]">
                <input
                  type="checkbox"
                  checked={linkAddToPlan}
                  onChange={(e) => setLinkAddToPlan(e.target.checked)}
                  className="h-4 w-4 accent-[#5E7563]"
                />
                <span>Put right into Dinner {safeTargetSlot + 1}</span>
              </label>

              <button
                type="submit"
                disabled={!linkTitle.trim() || !normalizeHttpUrl(linkUrlInput)}
                className="min-h-[42px] rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
              >
                Save to Favorites
              </button>
            </div>
          </form>
        )}

        {favoriteRecipes.length > 0 && (
          <div className="mt-4 flex flex-col gap-2.5 border-t border-[#EFE9DF] pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B574F]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search saved recipes, ingredients, or website..."
                aria-label="Search favorite recipes"
                className="min-h-[40px] w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] pl-9 pr-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex gap-1 rounded-xl bg-[#EFE9DF] p-1">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'linked', label: 'Saved links' },
                    { id: 'builtin', label: 'Built-in' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterMode(tab.id)}
                    className={`min-h-[32px] rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                      filterMode === tab.id
                        ? 'bg-[#FFFFFF] text-[#262522] shadow-xs'
                        : 'text-[#5B574F] hover:text-[#262522]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setPickerOpen((prev) => !prev)}
                aria-expanded={pickerOpen}
                className={`min-h-[36px] rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  pickerOpen
                    ? 'border-[#5E7563] bg-[#E6EDE7] text-[#2F4234]'
                    : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                }`}
              >
                Assign to:{' '}
                {effectiveSelectedSlots.length === 0
                  ? 'Pick meals'
                  : effectiveSelectedSlots
                      .slice(0, 3)
                      .map(formatSlotShortLabel)
                      .join(', ') +
                    (effectiveSelectedSlots.length > 3
                      ? ` +${effectiveSelectedSlots.length - 3}`
                      : '')}
              </button>
            </div>
          </div>
        )}

        {favoriteRecipes.length > 0 && pickerOpen && (
          <div className="mt-3">
            <MealSlotPicker
              compact
              selectedSlots={effectiveSelectedSlots}
              onChangeSlots={setSelectedMealSlots}
              dinnerCount={availableSlotsCount}
              label="Assign favorites to any meal combo:"
            />
          </div>
        )}
      </section>

      {favoriteRecipes.length === 0 ? (
        <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-6 text-center shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3E5CF] text-[#5C431E]">
            <Heart className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-3 font-display text-lg font-semibold text-[#262522]">
            No favorite recipes saved yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#5B574F]">
            Tap the heart icon on any dinner in <strong>Meal Plan</strong>, or
            paste a link to your favorite online recipe above to keep them all in
            one place.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setShowLinkForm(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50]"
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>Paste a recipe link</span>
            </button>
            <button
              type="button"
              onClick={onOpenMealPlan}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-4 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
            >
              <Utensils className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
              <span>Browse Meal Plan</span>
            </button>
          </div>
        </section>
      ) : filteredFavorites.length === 0 ? (
        <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-6 text-center text-sm text-[#5B574F]">
          No saved recipes matched your search or filter.
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filteredFavorites.map((recipe) => {
            const safeUrl = isSafeHttpUrl(recipe.sourceUrl)
              ? recipe.sourceUrl
              : null;
            const allowed = isRecipeAllowedByRestrictions(recipe, state);
            const currentSlot = plannedSlotByRecipeId.get(recipe.id);
            const justAssigned = assignedFeedbackId === recipe.id;

            return (
              <article
                key={recipe.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {recipe.isCustom && (
                        <span className="rounded-md bg-[#EFE9DF] px-2 py-0.5 text-[11px] font-semibold text-[#5B574F]">
                          Custom
                        </span>
                      )}
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md bg-[#E6EDE7] px-2 py-0.5 text-[11px] font-semibold text-[#2F4234] hover:underline"
                        >
                          <span>Saved link</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                      {typeof currentSlot === 'number' && (
                        <span className="rounded-md bg-[#E6EDE7] px-2 py-0.5 text-[11px] font-semibold text-[#2F4234]">
                          Dinner {currentSlot + 1}
                        </span>
                      )}
                      {!allowed && (
                        <span className="rounded-md bg-[#F3E5CF] px-2 py-0.5 text-[11px] font-semibold text-[#5C431E]">
                          Matches restriction
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteRecipe(recipe.id)}
                        aria-pressed={true}
                        aria-label={`Remove ${recipe.title} from favorites`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3E5CF] text-[#5C431E] transition-colors hover:bg-[#E6DFD3]"
                      >
                        <Heart className="h-4 w-4" fill="currentColor" />
                      </button>
                      {recipe.isCustom && (
                        <button
                          type="button"
                          onClick={() => onRemoveCustomRecipe(recipe.id)}
                          aria-label={`Delete ${recipe.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFE9DF] text-[#5B574F] transition-colors hover:bg-[#E6DFD3] hover:text-[#262522]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenNutritionOnSheet(false);
                      setPreviewRecipe(recipe);
                    }}
                    className="mt-1.5 block w-full text-left"
                  >
                    <h2 className="font-display text-lg font-semibold leading-snug text-[#262522] hover:text-[#5E7563]">
                      {recipe.title}
                    </h2>
                  </button>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5B574F] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {getRecipeTimeBreakdown(recipe).shortLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      {recipe.servings} servings
                    </span>
                    {recipe.tags.filter((t) => t !== 'All-Purpose').length >
                      0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {recipe.tags
                            .filter((t) => t !== 'All-Purpose')
                            .join(', ')}
                        </span>
                      </>
                    )}
                  </div>

                  {safeUrl && (
                    <p className="mt-1.5 truncate text-[11px] text-[#5B574F]">
                      {safeUrl}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE9DF] pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenNutritionOnSheet(false);
                        setPreviewRecipe(recipe);
                      }}
                      className="min-h-[38px] rounded-xl px-2.5 text-xs font-semibold text-[#5E7563] hover:bg-[#E6EDE7]"
                    >
                      View recipe
                    </button>
                    {getRecipeNutritionPerServing(recipe) && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenNutritionOnSheet(true);
                          setPreviewRecipe(recipe);
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
                      >
                        <Flame
                          className="h-3.5 w-3.5 text-[#5E7563]"
                          aria-hidden="true"
                        />
                        <span>Nutrition</span>
                      </button>
                    )}
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#262522] hover:bg-[#EFE9DF]"
                      >
                        <span>Open link</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={effectiveSelectedSlots.length === 0}
                    onClick={() => handleAssignFavorite(recipe)}
                    className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition-colors disabled:opacity-45 ${
                      justAssigned
                        ? 'bg-[#E6EDE7] text-[#2F4234]'
                        : 'bg-[#5E7563] text-white hover:bg-[#4B5F50]'
                    }`}
                  >
                    {justAssigned
                      ? `Added to ${effectiveSelectedSlots.map(formatSlotShortLabel).join(', ')}!`
                      : assignButtonLabel}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <RecipeSheet
        recipe={previewRecipe}
        state={state}
        isFavorite={
          previewRecipe
            ? (state.favoriteRecipeIds ?? []).includes(previewRecipe.id)
            : false
        }
        initialShowNutrition={openNutritionOnSheet}
        onToggleFavorite={onToggleFavoriteRecipe}
        onAddLeftover={onAddLeftover}
        onAddMissingIngredients={onAddMissingIngredients}
        onClose={() => {
          setPreviewRecipe(null);
          setOpenNutritionOnSheet(false);
        }}
      />
    </div>
  );
};
