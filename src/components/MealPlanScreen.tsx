import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  Flame,
  Heart,
  Layers,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  Repeat2,
  Search,
  ShieldAlert,
  ShoppingCart,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import type {
  AppState,
  DietaryTag,
  PlannedDinner,
  QuickMealItem,
  QuickMealKind,
  Recipe,
} from '../types';
import {
  getRecipeNutritionPerServing,
  getRecipeTimeBreakdown,
} from '../utils/nutrition';
import {
  DIETARY_RESTRICTION_OPTIONS,
  getAllRecipes,
  getAllStaplesMap,
  isRecipeAllowedByRestrictions,
  STAPLES,
} from '../utils/planner';
import {
  fetchRecipeMetadataFromUrl,
  isSafeHttpUrl,
  normalizeHttpUrl,
  parseRecipeText,
} from '../utils/recipeImport';
import { BatchPrepCard } from './BatchPrepCard';
import { DaytimeMealsSection } from './DaytimeMealsSection';
import { KitchenMealBuilder } from './KitchenMealBuilder';
import { LiveFlyerSearchCard } from './LiveFlyerSearchCard';
import { RecipeSheet } from './RecipeSheet';
import { TrialBanner } from './TrialBanner';
import type { ExactSearchQuotaInfo } from '../utils/storage';

interface MealPlanScreenProps {
  state: AppState;
  dinners: PlannedDinner[];
  budgetSwapsApplied: number;
  liveSearchLoading: boolean;
  liveSearchError: string | null;
  exactQuota: ExactSearchQuotaInfo;
  onUpdatePostalCode: (postalCode: string) => void;
  onSearchLiveDeals: (postalCode?: string, refresh?: boolean) => Promise<void>;
  onToggleDietary: (tag: DietaryTag | 'All') => void;
  onToggleRestriction: (restrictionId: string) => void;
  onAddAvoidIngredient: (term: string) => void;
  onRemoveAvoidIngredient: (term: string) => void;
  onUpdateSpecialDietaryNotes: (notes: string) => void;
  onClearAllRestrictions: () => void;
  onToggleLeftoversNight: () => void;
  onSwapMeal: (slotIndex: number) => void;
  onSelectRecipeForSlot: (
    recipeId: string,
    slotIndex: number,
    servings?: 2 | 4 | 6
  ) => void;
  onSetDinnerServings: (slotIndex: number, servings: 2 | 4 | 6) => void;
  onToggleHaveIt: (stapleId: string) => void;
  onAddCustomRecipe: (
    recipe: Omit<Recipe, 'id' | 'isCustom'>,
    addToSlotIndex: number | null,
    saveToFavorites?: boolean
  ) => void;
  onRemoveCustomRecipe: (recipeId: string) => void;
  onToggleFavoriteRecipe: (recipeId: string) => void;
  onAddLeftover: (
    dishName: string,
    portions: 1 | 2 | 3 | 4,
    madeOn: string,
    plannedSlotIndex?: number | null
  ) => void;
  onAssignLeftoverToSlot?: (id: string, slotIndex: number | null) => void;
  onAddBatchPrep: (
    name: string,
    sourceSlotIndex: number,
    slotIndexes: number[],
    stapleId?: string,
    isFullMeal?: boolean
  ) => void;
  onRepeatDinnerForSlots: (
    recipeId: string,
    recipeTitle: string,
    sourceSlotIndex: number,
    slotIndexes: number[]
  ) => void;
  onRemoveBatchPrep: (id: string) => void;
  onAddQuickMeal: (item: Omit<QuickMealItem, 'id'>) => void;
  onUpdateQuickMealDays: (
    kind: QuickMealKind,
    id: string,
    days: number
  ) => void;
  onRemoveQuickMeal: (kind: QuickMealKind, id: string) => void;
  onAddMissingIngredients: (stapleIds: string[]) => number;
  onUnlockDemo: () => void;
  onResumeFromPause: () => void;
}

const DIET_OPTIONS: Array<DietaryTag | 'All'> = [
  'All',
  'Vegetarian',
  'Gluten-Free',
  'Kid-Friendly',
];

const CUSTOM_DIET_TAGS: DietaryTag[] = [
  'Vegetarian',
  'Gluten-Free',
  'Kid-Friendly',
];

const BROWSE_TAG_OPTIONS = [
  'All',
  'Under 25 min',
  'One-Pot',
  'Slow Cooker',
  'Sheet Pan',
  'Freezer-Friendly',
  'Vegetarian',
  'Gluten-Free',
  'Kid-Friendly',
] as const;

export const MealPlanScreen: React.FC<MealPlanScreenProps> = ({
  state,
  dinners,
  budgetSwapsApplied,
  liveSearchLoading,
  liveSearchError,
  exactQuota,
  onUpdatePostalCode,
  onSearchLiveDeals,
  onToggleDietary,
  onToggleRestriction,
  onAddAvoidIngredient,
  onRemoveAvoidIngredient,
  onUpdateSpecialDietaryNotes,
  onClearAllRestrictions,
  onToggleLeftoversNight,
  onSwapMeal,
  onSelectRecipeForSlot,
  onSetDinnerServings,
  onToggleHaveIt,
  onAddCustomRecipe,
  onRemoveCustomRecipe,
  onToggleFavoriteRecipe,
  onAddLeftover,
  onAssignLeftoverToSlot,
  onAddBatchPrep,
  onRepeatDinnerForSlots,
  onRemoveBatchPrep,
  onAddQuickMeal,
  onUpdateQuickMealDays,
  onRemoveQuickMeal,
  onAddMissingIngredients,
  onUnlockDemo,
  onResumeFromPause,
}) => {
  const [selectedDinner, setSelectedDinner] = useState<PlannedDinner | null>(
    null
  );
  const [previewRecipe, setPreviewRecipe] = useState<Recipe | null>(null);
  const [openNutritionOnSheet, setOpenNutritionOnSheet] = useState(false);
  const [showTrialPrompt, setShowTrialPrompt] = useState(false);

  // Dietary restrictions & allergies drawer
  const [restrictionsOpen, setRestrictionsOpen] = useState(false);
  const [avoidInput, setAvoidInput] = useState('');

  // Top collapsible Recipes tab (preset + user-added recipes)
  const [recipesOpen, setRecipesOpen] = useState(false);
  const [recipeSearch, setRecipeSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'preset' | 'custom'>(
    'all'
  );
  const [browseTag, setBrowseTag] = useState<string>('All');
  const [recipeSort, setRecipeSort] = useState<'pantry' | 'ready' | 'az'>(
    'pantry'
  );
  const [expandedMissingIds, setExpandedMissingIds] = useState<Set<string>>(
    () => new Set()
  );
  const [targetSlot, setTargetSlot] = useState<number>(0);
  const [assignServings, setAssignServings] = useState<2 | 4 | 6>(4);
  const [assignMultiNight, setAssignMultiNight] = useState(false);
  const [assignExtraSlots, setAssignExtraSlots] = useState<number[]>([]);

  // Per-card inline multi-dinner picker
  const [cardRepeatSlot, setCardRepeatSlot] = useState<number | null>(null);
  const [cardRepeatTargets, setCardRepeatTargets] = useState<number[]>([]);

  // Link importer state
  const [showLinkImporter, setShowLinkImporter] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [linkImporting, setLinkImporting] = useState(false);
  const [linkFeedback, setLinkFeedback] = useState<string | null>(null);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkPrep, setLinkPrep] = useState('30');
  const [linkServings, setLinkServings] = useState('4');
  const [linkMatchedStaples, setLinkMatchedStaples] = useState<string[]>([]);
  const [linkExtraIngredients, setLinkExtraIngredients] = useState('');
  const [linkStepsText, setLinkStepsText] = useState('');
  const [linkFavorite, setLinkFavorite] = useState(true);
  const [linkAddToPlan, setLinkAddToPlan] = useState(false);
  const [showPasteText, setShowPasteText] = useState(false);
  const [pastedRecipeText, setPastedRecipeText] = useState('');
  const lastAutoFetchedUrlRef = useRef<string | null>(null);

  // Custom recipe builder state
  const [showCustomBuilder, setShowCustomBuilder] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customSourceUrl, setCustomSourceUrl] = useState('');
  const [customPrep, setCustomPrep] = useState('25');
  const [customServings, setCustomServings] = useState('4');
  const [customTags, setCustomTags] = useState<DietaryTag[]>([]);
  const [customStapleIds, setCustomStapleIds] = useState<string[]>([]);
  const [customExtraIngredients, setCustomExtraIngredients] = useState('');
  const [customStepsText, setCustomStepsText] = useState('');
  const [addToPlanNow, setAddToPlanNow] = useState(true);
  const [saveCustomToFavorites, setSaveCustomToFavorites] = useState(true);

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

  const presetCount = useMemo(
    () => allRecipes.filter((r) => !r.isCustom).length,
    [allRecipes]
  );
  const customCount = useMemo(
    () => allRecipes.filter((r) => Boolean(r.isCustom)).length,
    [allRecipes]
  );

  const shoppingListStapleIds = useMemo(
    () =>
      new Set(
        state.shoppingList
          .map((item) => item.stapleId)
          .filter((id): id is string => Boolean(id))
      ),
    [state.shoppingList]
  );

  const pantryMatchByRecipeId = useMemo(() => {
    const map = new Map<
      string,
      {
        haveCount: number;
        useSoonCount: number;
        totalTracked: number;
        matchRatio: number;
        missingStaples: Array<{ id: string; name: string; inList: boolean }>;
      }
    >();
    for (const r of allRecipes) {
      let haveCount = 0;
      let useSoonCount = 0;
      const missingStaples: Array<{ id: string; name: string; inList: boolean }> =
        [];
      const seen = new Set<string>();
      for (const id of r.stapleIds) {
        if (seen.has(id)) continue;
        seen.add(id);
        const staple = allStaplesMap[id];
        if (!staple) continue;
        const entry = state.pantry[id];
        if (entry?.haveIt) {
          haveCount += 1;
          if (entry.useSoon) useSoonCount += 1;
        } else {
          missingStaples.push({
            id,
            name: staple.name,
            inList: shoppingListStapleIds.has(id),
          });
        }
      }
      const totalTracked = haveCount + missingStaples.length;
      const matchRatio = totalTracked > 0 ? haveCount / totalTracked : 0;
      map.set(r.id, {
        haveCount,
        useSoonCount,
        totalTracked,
        matchRatio,
        missingStaples,
      });
    }
    return map;
  }, [allRecipes, allStaplesMap, state.pantry, shoppingListStapleIds]);

  const readyNowCount = useMemo(() => {
    let count = 0;
    for (const stats of pantryMatchByRecipeId.values()) {
      if (stats.totalTracked > 0 && stats.missingStaples.length === 0) {
        count += 1;
      }
    }
    return count;
  }, [pantryMatchByRecipeId]);

  const recommendedCount = useMemo(() => {
    let count = 0;
    for (const stats of pantryMatchByRecipeId.values()) {
      if (stats.totalTracked > 0 && stats.matchRatio >= 0.5) {
        count += 1;
      }
    }
    return count;
  }, [pantryMatchByRecipeId]);

  const searchResults = useMemo(() => {
    const q = recipeSearch.trim().toLowerCase();
    const filtered = allRecipes.filter((r) => {
      if (sourceFilter === 'preset' && r.isCustom) return false;
      if (sourceFilter === 'custom' && !r.isCustom) return false;
      if (browseTag !== 'All' && !r.tags.includes(browseTag)) return false;
      if (recipeSort === 'ready') {
        const stats = pantryMatchByRecipeId.get(r.id);
        if (!stats || stats.totalTracked === 0 || stats.missingStaples.length > 0) {
          return false;
        }
      }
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

    if (recipeSort === 'az') {
      return [...filtered].sort((a, b) => a.title.localeCompare(b.title));
    }

    return [...filtered].sort((a, b) => {
      const sa = pantryMatchByRecipeId.get(a.id);
      const sb = pantryMatchByRecipeId.get(b.id);
      const ratioDiff = (sb?.matchRatio ?? 0) - (sa?.matchRatio ?? 0);
      if (Math.abs(ratioDiff) > 0.001) return ratioDiff;
      const missingDiff =
        (sa?.missingStaples.length ?? 99) - (sb?.missingStaples.length ?? 99);
      if (missingDiff !== 0) return missingDiff;
      const useSoonDiff = (sb?.useSoonCount ?? 0) - (sa?.useSoonCount ?? 0);
      if (useSoonDiff !== 0) return useSoonDiff;
      const haveDiff = (sb?.haveCount ?? 0) - (sa?.haveCount ?? 0);
      if (haveDiff !== 0) return haveDiff;
      return a.title.localeCompare(b.title);
    });
  }, [
    allRecipes,
    allStaplesMap,
    recipeSearch,
    sourceFilter,
    browseTag,
    recipeSort,
    pantryMatchByRecipeId,
  ]);

  const handleAssignRecipeFromTab = (recipe: Recipe) => {
    const primarySlot = Math.min(targetSlot, availableSlotsCount - 1);
    const validExtras = assignMultiNight
      ? assignExtraSlots.filter(
          (s) => s !== primarySlot && s >= 0 && s < availableSlotsCount
        )
      : [];
    if (validExtras.length > 0) {
      const allSlots = [primarySlot, ...validExtras].sort((a, b) => a - b);
      onSetDinnerServings(primarySlot, assignServings);
      for (const s of validExtras) {
        onSetDinnerServings(s, assignServings);
      }
      onRepeatDinnerForSlots(recipe.id, recipe.title, primarySlot, allSlots);
      setAssignExtraSlots([]);
      setAssignMultiNight(false);
    } else {
      onSelectRecipeForSlot(recipe.id, primarySlot, assignServings);
    }
  };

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

  const favoriteSet = useMemo(
    () => new Set(state.favoriteRecipeIds ?? []),
    [state.favoriteRecipeIds]
  );

  const handleFetchRecipeLink = async (overrideUrl?: string) => {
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
          }${draft.steps.length > 0 ? `, ${draft.steps.length} steps` : ''}) — review below and tap Save recipe.`
      );
    } catch (err) {
      setLinkFeedback(
        err instanceof Error
          ? err.message
          : 'Please paste a valid web link (https://...).'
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
          void handleFetchRecipeLink(normalized);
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

  const handleSaveLinkRecipe = (e: React.FormEvent) => {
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
      linkAddToPlan ? Math.min(targetSlot, availableSlotsCount - 1) : null,
      linkFavorite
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
    setShowLinkImporter(false);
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
    const safeUrl = normalizeHttpUrl(customSourceUrl) ?? undefined;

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
        sourceUrl: safeUrl,
      },
      addToPlanNow ? Math.min(targetSlot, availableSlotsCount - 1) : null,
      saveCustomToFavorites
    );

    setCustomTitle('');
    setCustomSourceUrl('');
    setCustomPrep('25');
    setCustomServings('4');
    setCustomTags([]);
    setCustomStapleIds([]);
    setCustomExtraIngredients('');
    setCustomStepsText('');
    setShowCustomBuilder(false);
  };

  const activeSheetRecipe = selectedDinner?.recipe ?? previewRecipe;

  const safeTargetSlot = Math.min(targetSlot, availableSlotsCount - 1);
  const assignValidExtras = assignMultiNight
    ? assignExtraSlots.filter(
        (s) => s !== safeTargetSlot && s >= 0 && s < availableSlotsCount
      )
    : [];
  const assignTargetSlots = [safeTargetSlot, ...assignValidExtras].sort(
    (a, b) => a - b
  );
  const assignButtonLabel =
    assignTargetSlots.length > 1
      ? `Use in ${assignTargetSlots.map((s) => `D${s + 1}`).join(' & ')}`
      : `Use in Dinner ${safeTargetSlot + 1}`;

  return (
    <div className="space-y-5">
      {/* 1. Collapsible Recipes tab at the top (all preset + user-added recipes) */}
      <section
        aria-labelledby="recipes-tab-heading"
        className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)] overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setRecipesOpen((prev) => !prev)}
          aria-expanded={recipesOpen}
          aria-controls="recipes-tab-panel"
          className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF7F2]"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E6EDE7] text-[#2F4234]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2
              id="recipes-tab-heading"
              className="truncate font-display text-base font-semibold text-[#262522]"
            >
              Recipes
            </h2>
            <span className="shrink-0 rounded-full bg-[#EFE9DF] px-2.5 py-0.5 text-[11px] font-semibold text-[#5B574F] tabular-nums">
              {presetCount} preset{customCount > 0 ? ` · ${customCount} yours` : ''}
            </span>
          </div>

          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFE9DF] text-[#5B574F]">
            {recipesOpen ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {recipesOpen && (
          <div
            id="recipes-tab-panel"
            className="space-y-3 border-t border-[#EFE9DF] px-4 pb-4 pt-3.5"
          >
            {/* Search + add recipe actions */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
                  onClick={() => {
                    setShowLinkImporter((prev) => !prev);
                    setShowCustomBuilder(false);
                  }}
                  aria-expanded={showLinkImporter}
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    showLinkImporter
                      ? 'border-[#5E7563] bg-[#E6EDE7] text-[#2F4234]'
                      : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
                  <span>Paste recipe link</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowCustomBuilder((prev) => !prev);
                    setShowLinkImporter(false);
                  }}
                  aria-expanded={showCustomBuilder}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add custom recipe</span>
                </button>
              </div>
            </div>

            {/* Paste Recipe Link importer */}
            {showLinkImporter && (
              <form
                onSubmit={handleSaveLinkRecipe}
                className="space-y-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#262522]">
                      Add a Recipe by Link
                    </h3>
                    <p className="text-xs text-[#5B574F]">
                      Paste the URL to a favorite online recipe to import details and save the link.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowLinkImporter(false)}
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
                    aria-label="Favorite recipe link URL"
                    className="min-h-[42px] flex-1 rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleFetchRecipeLink()}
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
                    placeholder="Recipe title (auto-fills on fetch, or type here)"
                    aria-label="Linked recipe title"
                    className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-6"
                  />
                  <div className="flex items-center gap-2 sm:col-span-3">
                    <label
                      htmlFor="link-prep-min"
                      className="whitespace-nowrap text-xs font-medium text-[#5B574F]"
                    >
                      Prep (min)
                    </label>
                    <input
                      id="link-prep-min"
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
                      htmlFor="link-servings"
                      className="whitespace-nowrap text-xs font-medium text-[#5B574F]"
                    >
                      Servings
                    </label>
                    <input
                      id="link-servings"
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
                    aria-label="Linked recipe extra ingredients"
                    className="min-h-[42px] w-full rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
                  />
                  <textarea
                    rows={3}
                    value={linkStepsText}
                    onChange={(e) => setLinkStepsText(e.target.value)}
                    placeholder="Steps or notes (optional)"
                    aria-label="Linked recipe steps"
                    className="min-h-[88px] w-full resize-y rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 py-2.5 text-sm leading-relaxed text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#262522]">
                      <input
                        type="checkbox"
                        checked={linkFavorite}
                        onChange={(e) => setLinkFavorite(e.target.checked)}
                        className="h-4 w-4 accent-[#5E7563]"
                      />
                      <span>Save to Favorites</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#262522]">
                      <input
                        type="checkbox"
                        checked={linkAddToPlan}
                        onChange={(e) => setLinkAddToPlan(e.target.checked)}
                        className="h-4 w-4 accent-[#5E7563]"
                      />
                      <span>Put into Dinner {safeTargetSlot + 1}</span>
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={!linkTitle.trim() || !normalizeHttpUrl(linkUrlInput)}
                    className="min-h-[42px] rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
                  >
                    Save recipe &amp; link
                  </button>
                </div>
              </form>
            )}

            {/* Custom recipe builder */}
            {showCustomBuilder && (
              <form
                onSubmit={handleSaveCustomRecipe}
                className="space-y-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-4"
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
                      className="whitespace-nowrap text-xs font-medium text-[#5B574F]"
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
                      className="whitespace-nowrap text-xs font-medium text-[#5B574F]"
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
                  <input
                    type="url"
                    value={customSourceUrl}
                    onChange={(e) => setCustomSourceUrl(e.target.value)}
                    placeholder="Recipe link URL (optional, https://...)"
                    aria-label="Optional recipe source URL"
                    className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
                  />
                </div>

                <textarea
                  rows={2}
                  value={customStepsText}
                  onChange={(e) => setCustomStepsText(e.target.value)}
                  placeholder="Cooking steps (one step per line, optional)"
                  aria-label="Cooking steps"
                  className="w-full rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 py-2 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#262522]">
                      <input
                        type="checkbox"
                        checked={saveCustomToFavorites}
                        onChange={(e) => setSaveCustomToFavorites(e.target.checked)}
                        className="h-4 w-4 accent-[#5E7563]"
                      />
                      <span>Save to Favorites</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#262522]">
                      <input
                        type="checkbox"
                        checked={addToPlanNow}
                        onChange={(e) => setAddToPlanNow(e.target.checked)}
                        className="h-4 w-4 accent-[#5E7563]"
                      />
                      <span>Put right into Dinner {safeTargetSlot + 1}</span>
                    </label>
                  </div>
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

            {/* Assignment options: target dinner, 2/4/6 servings, and multi-dinner toggle */}
            <div className="space-y-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="assign-dinner-slot"
                    className="text-xs font-medium text-[#5B574F]"
                  >
                    Assign to:
                  </label>
                  <select
                    id="assign-dinner-slot"
                    value={safeTargetSlot}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setTargetSlot(next);
                      setAssignExtraSlots((prev) => prev.filter((s) => s !== next));
                    }}
                    className="min-h-[34px] rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2 text-xs font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none"
                  >
                    {unlockedDinners.map((d) => (
                      <option key={d.slotIndex} value={d.slotIndex}>
                        Dinner {d.slotIndex + 1}
                      </option>
                    ))}
                  </select>
                </div>

                <div
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] p-0.5"
                  role="group"
                  aria-label="Servings when adding recipe"
                >
                  <span className="pl-2 pr-1 text-[11px] font-medium text-[#5B574F]">
                    Servings:
                  </span>
                  {([2, 4, 6] as const).map((count) => {
                    const active = assignServings === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setAssignServings(count)}
                        aria-pressed={active}
                        className={`min-h-[28px] min-w-[28px] rounded-md px-2 text-xs font-bold tabular-nums transition-colors ${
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

                {unlockedDinners.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAssignMultiNight((prev) => !prev);
                      setAssignExtraSlots([]);
                    }}
                    aria-pressed={assignMultiNight}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                      assignMultiNight
                        ? 'border-[#5E7563] bg-[#E6EDE7] text-[#2F4234]'
                        : 'border-[#E6DFD3] bg-[#FFFFFF] text-[#262522] hover:bg-[#EFE9DF]'
                    }`}
                  >
                    <Repeat2 className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
                    <span>Multiple dinners</span>
                  </button>
                )}
              </div>

              {assignMultiNight && unlockedDinners.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 border-t border-[#E6DFD3] pt-2">
                  <span className="text-[11px] font-medium text-[#5B574F]">
                    Also use for:
                  </span>
                  {unlockedDinners.map((d) =>
                    d.slotIndex === safeTargetSlot ? null : (
                      <button
                        key={d.slotIndex}
                        type="button"
                        onClick={() =>
                          setAssignExtraSlots((prev) =>
                            prev.includes(d.slotIndex)
                              ? prev.filter((s) => s !== d.slotIndex)
                              : [...prev, d.slotIndex].sort((a, b) => a - b)
                          )
                        }
                        aria-pressed={assignExtraSlots.includes(d.slotIndex)}
                        className={`min-h-[30px] rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                          assignExtraSlots.includes(d.slotIndex)
                            ? 'bg-[#5E7563] text-white'
                            : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#5B574F] hover:text-[#262522]'
                        }`}
                      >
                        Dinner {d.slotIndex + 1}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>

            {/* Source filter + tag chips */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter recipe source">
                  {(
                    [
                      { id: 'all', label: `All (${allRecipes.length})` },
                      { id: 'preset', label: `Preset (${presetCount})` },
                      { id: 'custom', label: `My Recipes (${customCount})` },
                    ] as const
                  ).map((opt) => {
                    const active = sourceFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSourceFilter(opt.id)}
                        className={`min-h-[32px] rounded-lg px-3 text-xs font-semibold transition-colors tabular-nums ${
                          active
                            ? 'bg-[#5E7563] text-white'
                            : 'bg-[#EFE9DF] text-[#5B574F] hover:text-[#262522]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <span className="text-xs font-semibold text-[#5B574F] tabular-nums">
                  {searchResults.length}{' '}
                  {searchResults.length === 1 ? 'recipe' : 'recipes'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label="Recommend recipes from pantry">
                <span className="shrink-0 text-[11px] font-semibold text-[#5B574F]">
                  Sort:
                </span>
                {(
                  [
                    {
                      id: 'pantry',
                      label:
                        recommendedCount > 0
                          ? `Pantry match (${recommendedCount})`
                          : 'Pantry match',
                    },
                    { id: 'ready', label: `Ready now (${readyNowCount})` },
                    { id: 'az', label: 'A–Z' },
                  ] as const
                ).map((opt) => {
                  const active = recipeSort === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setRecipeSort(opt.id)}
                      className={`min-h-[30px] shrink-0 rounded-full px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap tabular-nums ${
                        active
                          ? 'bg-[#2F4234] text-white'
                          : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#5B574F] hover:text-[#262522]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {BROWSE_TAG_OPTIONS.map((tag) => {
                  const active = browseTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setBrowseTag(tag)}
                      className={`min-h-[30px] shrink-0 rounded-full px-3 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#5E7563] text-white'
                          : 'border border-[#E6DFD3] bg-[#FAF7F2] text-[#5B574F] hover:text-[#262522]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {searchResults.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#E6DFD3] bg-[#FAF7F2] px-3 py-4 text-center text-xs text-[#5B574F]">
                {recipeSort === 'ready'
                  ? 'No recipes have 100% of their ingredients in your pantry yet. Switch to "Pantry match" to see recipes missing just 1–2 items.'
                  : sourceFilter === 'custom' && customCount === 0
                    ? 'You have not added any custom recipes yet. Tap "Add custom recipe" or "Paste recipe link" above.'
                    : 'No recipes matched your search or filter. Try another ingredient or switch filters.'}
              </p>
            ) : (
              <ul className="max-h-[28rem] divide-y divide-[#E6DFD3] overflow-y-auto rounded-xl border border-[#E6DFD3] bg-[#FAF7F2]/60">
                {searchResults.map((recipe) => {
                  const inPlan = plannedIds.has(recipe.id);
                  const allowed = isRecipeAllowedByRestrictions(recipe, state);
                  const match = pantryMatchByRecipeId.get(recipe.id);
                  const missingStaples = match?.missingStaples ?? [];
                  const totalTracked = match?.totalTracked ?? 0;
                  const haveCount = match?.haveCount ?? 0;
                  const useSoonCount = match?.useSoonCount ?? 0;
                  const isReady = totalTracked > 0 && missingStaples.length === 0;
                  const isMissingExpanded = expandedMissingIds.has(recipe.id);
                  const visibleMissing = isMissingExpanded
                    ? missingStaples
                    : missingStaples.slice(0, 3);
                  const hiddenMissingCount = Math.max(
                    0,
                    missingStaples.length - visibleMissing.length
                  );
                  const missingNotOnListIds = missingStaples
                    .filter((m) => !m.inList)
                    .map((m) => m.id);

                  return (
                    <li
                      key={recipe.id}
                      className="space-y-2.5 bg-[#FFFFFF] p-3.5"
                    >
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                        <div className="w-full min-w-0 sm:flex-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDinner(null);
                              setOpenNutritionOnSheet(false);
                              setPreviewRecipe(recipe);
                            }}
                            className="block w-full text-left text-sm font-semibold leading-snug text-[#262522] hover:text-[#5E7563]"
                          >
                            {recipe.title}
                          </button>

                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-[#EFE9DF] px-2 py-0.5 text-[10px] font-semibold text-[#5B574F] whitespace-nowrap">
                              {recipe.isCustom ? 'My Recipe' : 'Preset'}
                            </span>
                            {isReady && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-[#E6EDE7] px-2 py-0.5 text-[10px] font-semibold text-[#2F4234] whitespace-nowrap">
                                <Check className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                                <span>Ready from pantry</span>
                              </span>
                            )}
                            {!isReady && totalTracked > 0 && (
                              <span className="rounded-md bg-[#F3E5CF]/80 px-2 py-0.5 text-[10px] font-semibold text-[#5C431E] tabular-nums whitespace-nowrap">
                                {haveCount}/{totalTracked} in pantry
                              </span>
                            )}
                            {useSoonCount > 0 && (
                              <span className="rounded-md bg-[#F3E5CF] px-2 py-0.5 text-[10px] font-semibold text-[#5C431E] tabular-nums whitespace-nowrap">
                                {useSoonCount} Use soon
                              </span>
                            )}
                            {isSafeHttpUrl(recipe.sourceUrl) && (
                              <a
                                href={recipe.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 rounded-md bg-[#E6EDE7] px-2 py-0.5 text-[10px] font-semibold text-[#2F4234] hover:underline whitespace-nowrap"
                              >
                                <span>Link</span>
                                <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                              </a>
                            )}
                            {inPlan && (
                              <span className="rounded-md bg-[#E6EDE7] px-2 py-0.5 text-[10px] font-semibold text-[#2F4234] whitespace-nowrap">
                                In this week
                              </span>
                            )}
                            {!allowed && (
                              <span className="rounded-md bg-[#F3E5CF] px-2 py-0.5 text-[10px] font-semibold text-[#5C431E] whitespace-nowrap">
                                Matches restriction
                              </span>
                            )}
                          </div>

                          <p className="mt-1.5 text-xs leading-relaxed text-[#5B574F] tabular-nums">
                            {getRecipeTimeBreakdown(recipe).shortLabel} ·{' '}
                            {recipe.servings} servings
                            {recipe.tags.filter((t) => t !== 'All-Purpose').length > 0
                              ? ` · ${recipe.tags
                                  .filter((t) => t !== 'All-Purpose')
                                  .join(', ')}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:shrink-0 sm:flex-nowrap sm:justify-end">
                          <button
                            type="button"
                            onClick={() => onToggleFavoriteRecipe(recipe.id)}
                            aria-pressed={favoriteSet.has(recipe.id)}
                            aria-label={
                              favoriteSet.has(recipe.id)
                                ? `Remove ${recipe.title} from favorites`
                                : `Save ${recipe.title} to favorites`
                            }
                            className={`flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-xl transition-colors ${
                              favoriteSet.has(recipe.id)
                                ? 'bg-[#F3E5CF] text-[#5C431E]'
                                : 'border border-[#E6DFD3] bg-[#FAF7F2] text-[#5B574F] hover:text-[#262522]'
                            }`}
                          >
                            <Heart
                              className="h-3.5 w-3.5"
                              fill={favoriteSet.has(recipe.id) ? 'currentColor' : 'none'}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDinner(null);
                              setOpenNutritionOnSheet(false);
                              setPreviewRecipe(recipe);
                            }}
                            className="min-h-[36px] shrink-0 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#262522] hover:bg-[#EFE9DF] whitespace-nowrap"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAssignRecipeFromTab(recipe)}
                            className="min-h-[36px] flex-1 sm:flex-none rounded-xl bg-[#5E7563] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
                          >
                            {assignButtonLabel}
                          </button>
                          {recipe.isCustom && (
                            <button
                              type="button"
                              onClick={() => onRemoveCustomRecipe(recipe.id)}
                              aria-label={`Remove ${recipe.title}`}
                              className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-xl bg-[#EFE9DF] text-[#5B574F] hover:bg-[#E6DFD3] hover:text-[#262522]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Flashing missing pantry ingredients strip with quick actions */}
                      {missingStaples.length > 0 && (
                        <div className="rounded-xl border border-[#E5C996] bg-[#FAF2E4] px-2.5 py-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5C431E]">
                              <span
                                className="h-2 w-2 rounded-full bg-[#C98422] animate-pulse"
                                aria-hidden="true"
                              />
                              <AlertTriangle
                                className="h-3.5 w-3.5 shrink-0 text-[#9B6214]"
                                aria-hidden="true"
                              />
                              <span>
                                Missing from pantry ({missingStaples.length})
                              </span>
                            </p>

                            {missingNotOnListIds.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  onAddMissingIngredients(missingNotOnListIds)
                                }
                                className="inline-flex min-h-[26px] items-center gap-1 rounded-lg bg-[#5E7563] px-2 text-[11px] font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
                              >
                                <ShoppingCart
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                <span>
                                  Add all {missingNotOnListIds.length} to list
                                </span>
                              </button>
                            )}
                          </div>

                          <div className="mt-2 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap">
                            {visibleMissing.map((item) => (
                              <div
                                key={item.id}
                                className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#E5C996] bg-[#FFFFFF] px-2.5 py-1.5 text-[11px] sm:w-auto sm:inline-flex"
                              >
                                <span className="min-w-0 truncate font-semibold text-[#262522]">
                                  {item.name}
                                </span>
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => onToggleHaveIt(item.id)}
                                    className="min-h-[26px] rounded-md bg-[#EFE9DF] px-2 font-semibold text-[#262522] transition-colors hover:bg-[#E6EDE7] hover:text-[#2F4234] whitespace-nowrap"
                                  >
                                    Have it
                                  </button>
                                  {item.inList ? (
                                    <span className="inline-flex min-h-[26px] items-center gap-0.5 rounded-md bg-[#E6EDE7] px-2 font-semibold text-[#2F4234] whitespace-nowrap">
                                      <Check className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                                      <span>On list</span>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onAddMissingIngredients([item.id])
                                      }
                                      className="min-h-[26px] rounded-md bg-[#5E7563] px-2 font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
                                    >
                                      Add to list
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}

                            {(hiddenMissingCount > 0 || isMissingExpanded) && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedMissingIds((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(recipe.id)) {
                                      next.delete(recipe.id);
                                    } else {
                                      next.add(recipe.id);
                                    }
                                    return next;
                                  })
                                }
                                className="inline-flex min-h-[28px] items-center self-start rounded-lg px-2 text-[11px] font-semibold text-[#5C431E] underline-offset-2 hover:underline whitespace-nowrap"
                              >
                                {isMissingExpanded
                                  ? 'Show fewer'
                                  : `+${hiddenMissingCount} more`}
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* 2. Collapsible Build From What I Have tab */}
      <KitchenMealBuilder
        state={state}
        unlockedDinners={unlockedDinners}
        onAddCustomRecipe={onAddCustomRecipe}
        onSelectRecipeForSlot={onSelectRecipeForSlot}
      />

      {/* 3. Collapsible Breakfast & Lunch planning tabs */}
      <DaytimeMealsSection
        state={state}
        unlockedDinners={unlockedDinners}
        onAddQuickMeal={onAddQuickMeal}
        onUpdateQuickMealDays={onUpdateQuickMealDays}
        onRemoveQuickMeal={onRemoveQuickMeal}
        onToggleHaveIt={onToggleHaveIt}
        onAddMissingIngredients={onAddMissingIngredients}
      />

      <LiveFlyerSearchCard
        state={state}
        searching={liveSearchLoading}
        error={liveSearchError}
        exactQuota={exactQuota}
        onUpdatePostalCode={onUpdatePostalCode}
        onSearchLiveDeals={onSearchLiveDeals}
        compact
        actionLabel="Generate Meal Plan"
      />

      {/* Controls Bar */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#262522]">
              This Week&apos;s Dinners
            </h2>
            <p className="text-xs text-[#5B574F]">
              {state.liveDealsCount > 0 && state.liveDealsLastSynced
                ? state.liveSearchMode === 'estimated_regional'
                  ? `Prioritizes meals built around estimated local Ontario flyer deals near ${
                      state.liveDealsSyncedPostalCode || state.postalCode
                    } plus 2+ Use soon items.`
                  : `Prioritizes meals built around exact weekly flyer deals near ${
                      state.liveDealsSyncedPostalCode || state.postalCode
                    } plus 2+ Use soon items.`
                : `Prioritizes meals using 2+ Use soon items and ${state.homeStore} flyer deals.`}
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
          <button
            type="button"
            onClick={() => setRestrictionsOpen((prev) => !prev)}
            aria-expanded={restrictionsOpen}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              restrictionsOpen ||
              state.dietaryRestrictions.length > 0 ||
              state.avoidIngredients.length > 0 ||
              state.specialDietaryNotes.trim()
                ? 'border-[#5E7563] bg-[#E6EDE7] text-[#2F4234]'
                : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Allergies &amp; Restrictions
              {state.dietaryRestrictions.length + state.avoidIngredients.length >
                0 &&
                ` (${
                  state.dietaryRestrictions.length +
                  state.avoidIngredients.length
                })`}
            </span>
          </button>
        </div>

        {/* Dedicated Dietary Restrictions, Allergies & Special Requests Section */}
        {(restrictionsOpen ||
          state.dietaryRestrictions.length > 0 ||
          state.avoidIngredients.length > 0 ||
          state.specialDietaryNotes.trim() !== '') && (
          <div className="mt-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#262522]">
                  Allergies, Dietary Restrictions &amp; Special Requests
                </h3>
                <p className="text-xs text-[#5B574F]">
                  Dinners containing selected allergens or avoided ingredients are
                  automatically excluded from your weekly plan.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(state.dietaryRestrictions.length > 0 ||
                  state.avoidIngredients.length > 0 ||
                  state.specialDietaryNotes.trim() !== '') && (
                  <button
                    type="button"
                    onClick={onClearAllRestrictions}
                    className="text-xs font-semibold text-[#5B574F] hover:text-[#262522]"
                  >
                    Clear all
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRestrictionsOpen((prev) => !prev)}
                  className="rounded-lg bg-[#EFE9DF] px-2.5 py-1 text-xs font-semibold text-[#262522] hover:bg-[#E6DFD3]"
                >
                  {restrictionsOpen ? 'Done' : 'Edit'}
                </button>
              </div>
            </div>

            {!restrictionsOpen ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {state.dietaryRestrictions.map((rId) => {
                  const opt = DIETARY_RESTRICTION_OPTIONS.find(
                    (o) => o.id === rId
                  );
                  return (
                    <span
                      key={rId}
                      className="rounded-lg bg-[#F3E5CF] px-2.5 py-1 text-xs font-semibold text-[#5C431E]"
                    >
                      {opt?.label ?? rId}
                    </span>
                  );
                })}
                {state.avoidIngredients.map((term) => (
                  <span
                    key={term}
                    className="rounded-lg bg-[#F3E5CF] px-2.5 py-1 text-xs font-semibold text-[#5C431E]"
                  >
                    No {term}
                  </span>
                ))}
                {state.specialDietaryNotes.trim() && (
                  <span className="rounded-lg bg-[#FFFFFF] border border-[#E6DFD3] px-2.5 py-1 text-xs text-[#262522]">
                    Note: {state.specialDietaryNotes}
                  </span>
                )}
              </div>
            ) : (
              <div className="mt-3 space-y-3 border-t border-[#E6DFD3] pt-3">
                <div>
                  <p className="mb-1.5 text-xs font-medium text-[#5B574F]">
                    Common allergies &amp; restrictions
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {DIETARY_RESTRICTION_OPTIONS.map((opt) => {
                      const active = state.dietaryRestrictions.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onToggleRestriction(opt.id)}
                          aria-pressed={active}
                          className={`min-h-[34px] rounded-xl px-3 text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-[#5E7563] text-white'
                              : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#262522] hover:bg-[#EFE9DF]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-medium text-[#5B574F]">
                    Specific ingredients to avoid (e.g. peanuts, mushrooms, garlic)
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={avoidInput}
                      onChange={(e) => setAvoidInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const trimmed = avoidInput.trim();
                          if (trimmed) {
                            onAddAvoidIngredient(trimmed);
                            setAvoidInput('');
                          }
                        }
                      }}
                      placeholder="Type ingredient to avoid..."
                      aria-label="Ingredient to avoid"
                      className="min-h-[40px] flex-1 rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!avoidInput.trim()}
                      onClick={() => {
                        const trimmed = avoidInput.trim();
                        if (trimmed) {
                          onAddAvoidIngredient(trimmed);
                          setAvoidInput('');
                        }
                      }}
                      className="min-h-[40px] rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
                    >
                      Avoid
                    </button>
                  </div>

                  {state.avoidIngredients.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {state.avoidIngredients.map((term) => (
                        <span
                          key={term}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#F3E5CF] px-2.5 py-1 text-xs font-semibold text-[#5C431E]"
                        >
                          <span>No {term}</span>
                          <button
                            type="button"
                            onClick={() => onRemoveAvoidIngredient(term)}
                            aria-label={`Stop avoiding ${term}`}
                            className="rounded-full p-0.5 hover:bg-[#E6DFD3]"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="special-dietary-notes"
                    className="mb-1.5 block text-xs font-medium text-[#5B574F]"
                  >
                    Special dietary requests &amp; household notes (e.g. low
                    sodium, mild spice for toddlers, lactose-free)
                  </label>
                  <textarea
                    id="special-dietary-notes"
                    rows={2}
                    value={state.specialDietaryNotes}
                    onChange={(e) =>
                      onUpdateSpecialDietaryNotes(e.target.value)
                    }
                    placeholder="Add any special dietary requests (e.g., low sodium, mild spice for toddlers, lactose-free)..."
                    className="w-full rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 py-2 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
                  />
                </div>
              </div>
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

      {unlockedDinners.length === 0 && (
        <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-6 text-center shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
          <p className="font-display text-base font-semibold text-[#262522]">
            No built-in dinners match all active dietary filters &amp;
            restrictions
          </p>
          <p className="mt-1 text-xs text-[#5B574F]">
            Loosen a restriction above or tap <strong>Add custom recipe</strong>{' '}
            to create your own meal.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={onClearAllRestrictions}
              className="min-h-[40px] rounded-xl bg-[#EFE9DF] px-4 text-xs font-semibold text-[#262522] hover:bg-[#E6DFD3]"
            >
              Clear restrictions
            </button>
            <button
              type="button"
              onClick={() => {
                setRecipesOpen(true);
                setShowCustomBuilder(true);
                setShowLinkImporter(false);
              }}
              className="min-h-[40px] rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white hover:bg-[#4B5F50]"
            >
              Add custom recipe
            </button>
          </div>
        </section>
      )}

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
                setOpenNutritionOnSheet(false);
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
                  {isSafeHttpUrl(dinner.recipe.sourceUrl) && (
                    <span className="rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#2F4234]">
                      Saved link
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
                  {getRecipeTimeBreakdown(dinner.recipe).shortLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {state.dinnerServingsBySlot?.[dinner.slotIndex] ??
                    dinner.recipe.servings}{' '}
                  servings
                </span>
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

              {/* Leftover-package solver, assigned leftovers, batch-prep, flyer match, or budget swap badges */}
              {(() => {
                const slotLeftovers = state.cookedLeftovers.filter(
                  (l) => l.plannedSlotIndex === dinner.slotIndex
                );
                const slotBatches = (state.batchPrepItems ?? []).filter((b) =>
                  b.slotIndexes.includes(dinner.slotIndex)
                );
                if (
                  !dinner.finishesBadge &&
                  !dinner.isBudgetSwap &&
                  dinner.liveSaleCount === 0 &&
                  slotLeftovers.length === 0 &&
                  slotBatches.length === 0
                ) {
                  return null;
                }
                return (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {slotLeftovers.map((leftover) => (
                      <span
                        key={leftover.id}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#F3E5CF] px-2.5 py-1 text-xs font-semibold text-[#5C431E]"
                      >
                        <UtensilsCrossed className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          Uses leftover: {leftover.dishName} ({leftover.portions}{' '}
                          {leftover.portions === 1 ? 'ptn' : 'ptns'})
                        </span>
                      </span>
                    ))}
                    {slotBatches.map((batch) => {
                      const isCook = batch.sourceSlotIndex === dinner.slotIndex;
                      const others = batch.slotIndexes
                        .filter((s) => s !== dinner.slotIndex)
                        .map((s) => `D${s + 1}`)
                        .join(', ');
                      return (
                        <span
                          key={batch.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#E6EDE7] px-2.5 py-1 text-xs font-semibold text-[#2F4234]"
                        >
                          {batch.isFullMeal ? (
                            <Repeat2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          ) : (
                            <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {batch.isFullMeal
                              ? isCook
                                ? `Cook double for D${dinner.slotIndex + 1} + ${others}`
                                : `Same meal as Dinner ${batch.sourceSlotIndex + 1}`
                              : isCook
                                ? `Batch-cook ${batch.name} (for D${dinner.slotIndex + 1} + ${others})`
                                : `Reuses ${batch.name} (from Dinner ${batch.sourceSlotIndex + 1})`}
                          </span>
                        </span>
                      );
                    })}
                    {dinner.liveSaleCount > 0 && (
                      <span className="inline-block rounded-lg bg-[#E6EDE7] px-2.5 py-1 text-xs font-semibold text-[#2F4234]">
                        {dinner.liveSaleCount}{' '}
                        {dinner.liveSaleCount === 1
                          ? 'discounted flyer ingredient'
                          : 'discounted flyer ingredients'}
                      </span>
                    )}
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
                );
              })()}
            </button>

            {/* Quick clear row if leftovers were assigned to this dinner */}
            {onAssignLeftoverToSlot &&
              state.cookedLeftovers.some(
                (l) => l.plannedSlotIndex === dinner.slotIndex
              ) && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {state.cookedLeftovers
                    .filter((l) => l.plannedSlotIndex === dinner.slotIndex)
                    .map((leftover) => (
                      <button
                        key={`clear-${leftover.id}`}
                        type="button"
                        onClick={() => onAssignLeftoverToSlot(leftover.id, null)}
                        className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-[#E6DFD3] bg-[#FAF7F2] px-2 text-[11px] font-medium text-[#5B574F] hover:bg-[#EFE9DF] hover:text-[#262522]"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                        <span>Unassign {leftover.dishName}</span>
                      </button>
                    ))}
                </div>
              )}

            {/* Quick meal options: 2/4/6 servings + multi-dinner selector */}
            {(() => {
              const currentServings =
                state.dinnerServingsBySlot?.[dinner.slotIndex] ??
                (dinner.recipe.servings === 2 ||
                dinner.recipe.servings === 4 ||
                dinner.recipe.servings === 6
                  ? dinner.recipe.servings
                  : 4);
              const repeatOpen = cardRepeatSlot === dinner.slotIndex;
              return (
                <div className="mt-3 space-y-2 border-t border-[#EFE9DF] pt-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD3] bg-[#FAF7F2] p-0.5"
                      role="group"
                      aria-label={`Servings for Dinner ${dinner.slotIndex + 1}`}
                    >
                      <span className="pl-2 pr-1 text-[11px] font-medium text-[#5B574F]">
                        Servings:
                      </span>
                      {([2, 4, 6] as const).map((count) => {
                        const active = currentServings === count;
                        return (
                          <button
                            key={count}
                            type="button"
                            onClick={() =>
                              onSetDinnerServings(dinner.slotIndex, count)
                            }
                            aria-pressed={active}
                            className={`min-h-[28px] min-w-[28px] rounded-md px-2 text-xs font-bold tabular-nums transition-colors ${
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

                    {unlockedDinners.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (repeatOpen) {
                            setCardRepeatSlot(null);
                            setCardRepeatTargets([]);
                          } else {
                            setCardRepeatSlot(dinner.slotIndex);
                            setCardRepeatTargets([]);
                          }
                        }}
                        aria-expanded={repeatOpen}
                        className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                          repeatOpen
                            ? 'border-[#5E7563] bg-[#E6EDE7] text-[#2F4234]'
                            : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                        }`}
                      >
                        <Repeat2
                          className="h-3.5 w-3.5 text-[#5E7563]"
                          aria-hidden="true"
                        />
                        <span>Multi-dinner</span>
                      </button>
                    )}
                  </div>

                  {repeatOpen && unlockedDinners.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 py-2">
                      <span className="text-[11px] font-medium text-[#5B574F]">
                        Also serve on:
                      </span>
                      {unlockedDinners.map((other) =>
                        other.slotIndex === dinner.slotIndex ? null : (
                          <button
                            key={other.slotIndex}
                            type="button"
                            onClick={() =>
                              setCardRepeatTargets((prev) =>
                                prev.includes(other.slotIndex)
                                  ? prev.filter((s) => s !== other.slotIndex)
                                  : [...prev, other.slotIndex].sort((a, b) => a - b)
                              )
                            }
                            aria-pressed={cardRepeatTargets.includes(other.slotIndex)}
                            className={`min-h-[30px] rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                              cardRepeatTargets.includes(other.slotIndex)
                                ? 'bg-[#5E7563] text-white'
                                : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#5B574F] hover:text-[#262522]'
                            }`}
                          >
                            Dinner {other.slotIndex + 1}
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        disabled={cardRepeatTargets.length === 0}
                        onClick={() => {
                          const allSlots = [
                            dinner.slotIndex,
                            ...cardRepeatTargets,
                          ].sort((a, b) => a - b);
                          onRepeatDinnerForSlots(
                            dinner.recipe.id,
                            dinner.recipe.title,
                            dinner.slotIndex,
                            allSlots
                          );
                          setCardRepeatSlot(null);
                          setCardRepeatTargets([]);
                        }}
                        className="min-h-[30px] rounded-lg bg-[#5E7563] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
                      >
                        Save
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#EFE9DF] pt-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewRecipe(null);
                    setOpenNutritionOnSheet(false);
                    setSelectedDinner(dinner);
                  }}
                  className="min-h-[40px] rounded-xl px-2.5 text-xs font-semibold text-[#5E7563] hover:bg-[#E6EDE7]"
                >
                  View recipe &amp; steps
                </button>
                {getRecipeNutritionPerServing(dinner.recipe) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewRecipe(null);
                      setOpenNutritionOnSheet(true);
                      setSelectedDinner(dinner);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
                  >
                    <Flame
                      className="h-3.5 w-3.5 text-[#5E7563]"
                      aria-hidden="true"
                    />
                    <span>Nutrition</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleFavoriteRecipe(dinner.recipe.id)}
                  aria-pressed={favoriteSet.has(dinner.recipe.id)}
                  aria-label={
                    favoriteSet.has(dinner.recipe.id)
                      ? `Remove ${dinner.recipe.title} from favorites`
                      : `Save ${dinner.recipe.title} to favorites`
                  }
                  className={`flex h-[38px] w-[38px] items-center justify-center rounded-xl transition-colors ${
                    favoriteSet.has(dinner.recipe.id)
                      ? 'bg-[#F3E5CF] text-[#5C431E]'
                      : 'bg-[#FAF7F2] text-[#5B574F] hover:bg-[#EFE9DF] hover:text-[#262522]'
                  }`}
                >
                  <Heart
                    className="h-4 w-4"
                    fill={favoriteSet.has(dinner.recipe.id) ? 'currentColor' : 'none'}
                  />
                </button>
              </div>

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

      {/* Shared Batch-Cooking & Component Reuse Card */}
      <BatchPrepCard
        state={state}
        dinners={unlockedDinners}
        onAddBatchPrep={onAddBatchPrep}
        onRepeatDinnerForSlots={onRepeatDinnerForSlots}
        onRemoveBatchPrep={onRemoveBatchPrep}
      />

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
        slotIndex={selectedDinner ? selectedDinner.slotIndex : null}
        plannedDinnerCount={unlockedDinners.length}
        finishesBadge={selectedDinner?.finishesBadge}
        batchNotes={
          selectedDinner
            ? (state.batchPrepItems ?? []).filter((b) =>
                b.slotIndexes.includes(selectedDinner.slotIndex)
              )
            : []
        }
        assignedLeftovers={
          selectedDinner
            ? state.cookedLeftovers.filter(
                (l) => l.plannedSlotIndex === selectedDinner.slotIndex
              )
            : []
        }
        state={state}
        isFavorite={
          activeSheetRecipe ? favoriteSet.has(activeSheetRecipe.id) : false
        }
        initialShowNutrition={openNutritionOnSheet}
        initialServings={
          selectedDinner
            ? (state.dinnerServingsBySlot?.[selectedDinner.slotIndex] ?? null)
            : null
        }
        onChangeServings={
          selectedDinner
            ? (servings) =>
                onSetDinnerServings(selectedDinner.slotIndex, servings)
            : undefined
        }
        onToggleFavorite={onToggleFavoriteRecipe}
        onAddLeftover={onAddLeftover}
        onRepeatDinnerForSlots={onRepeatDinnerForSlots}
        onAddMissingIngredients={onAddMissingIngredients}
        onClose={() => {
          setSelectedDinner(null);
          setPreviewRecipe(null);
          setOpenNutritionOnSheet(false);
        }}
      />
    </div>
  );
};
