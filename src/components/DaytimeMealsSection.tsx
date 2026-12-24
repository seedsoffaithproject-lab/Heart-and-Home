import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  Minus,
  Plus,
  Sandwich,
  ShoppingCart,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  BREAKFAST_PRESETS,
  LUNCH_PRESETS,
  type QuickMealPreset,
} from '../data/daytimeMeals';
import type {
  AppState,
  PlannedDinner,
  QuickMealItem,
  QuickMealKind,
} from '../types';
import { getAllStaplesMap } from '../utils/planner';
import { daysSinceDate } from '../utils/storage';

interface DaytimeMealsSectionProps {
  state: AppState;
  unlockedDinners: PlannedDinner[];
  onAddQuickMeal: (item: Omit<QuickMealItem, 'id'>) => void;
  onUpdateQuickMealDays: (
    kind: QuickMealKind,
    id: string,
    days: number
  ) => void;
  onRemoveQuickMeal: (kind: QuickMealKind, id: string) => void;
  onToggleHaveIt: (stapleId: string) => void;
  onAddMissingIngredients: (stapleIds: string[]) => number;
}

function getMissingStaples(
  stapleIds: string[],
  pantry: AppState['pantry'],
  shoppingIds: Set<string>,
  staplesMap: Record<string, { id: string; name: string }>
) {
  const missing: Array<{ id: string; name: string; inList: boolean }> = [];
  const seen = new Set<string>();
  for (const id of stapleIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const staple = staplesMap[id];
    if (!staple) continue;
    if (!pantry[id]?.haveIt) {
      missing.push({
        id,
        name: staple.name,
        inList: shoppingIds.has(id),
      });
    }
  }
  return missing;
}

export const DaytimeMealsSection: React.FC<DaytimeMealsSectionProps> = ({
  state,
  unlockedDinners,
  onAddQuickMeal,
  onUpdateQuickMealDays,
  onRemoveQuickMeal,
  onToggleHaveIt,
  onAddMissingIngredients,
}) => {
  const [breakfastOpen, setBreakfastOpen] = useState(false);
  const [lunchOpen, setLunchOpen] = useState(false);

  const [customBreakfastTitle, setCustomBreakfastTitle] = useState('');
  const [customBreakfastDays, setCustomBreakfastDays] = useState(3);

  const [customLunchTitle, setCustomLunchTitle] = useState('');
  const [customLunchDays, setCustomLunchDays] = useState(2);

  const allStaplesMap = useMemo(() => getAllStaplesMap(state), [state]);
  const shoppingIds = useMemo(
    () =>
      new Set(
        state.shoppingList
          .map((item) => item.stapleId)
          .filter((id): id is string => Boolean(id))
      ),
    [state.shoppingList]
  );

  const breakfasts = state.plannedBreakfasts ?? [];
  const lunches = state.plannedLunches ?? [];

  const breakfastTotalDays = breakfasts.reduce((sum, m) => sum + m.days, 0);
  const lunchTotalDays = lunches.reduce((sum, m) => sum + m.days, 0);

  const assignedLeftoverIds = useMemo(
    () =>
      new Set(
        lunches
          .map((l) => l.leftoverId)
          .filter((id): id is string => Boolean(id))
      ),
    [lunches]
  );

  const unassignedFridgeLeftovers = useMemo(
    () =>
      state.cookedLeftovers.filter(
        (item) => !assignedLeftoverIds.has(item.id)
      ),
    [state.cookedLeftovers, assignedLeftoverIds]
  );

  const unassignedEatSoonCount = useMemo(
    () =>
      unassignedFridgeLeftovers.filter(
        (item) => daysSinceDate(item.madeOn) >= state.eatSoonThresholdDays
      ).length,
    [unassignedFridgeLeftovers, state.eatSoonThresholdDays]
  );

  const dinnerLeftoverKeys = useMemo(
    () =>
      new Set(
        lunches
          .filter((l) => l.source === 'dinner-leftover')
          .map((l) => `${l.dinnerSlotIndex ?? -1}:${l.title.toLowerCase()}`)
      ),
    [lunches]
  );

  const getAllMissingIds = (items: QuickMealItem[]) => {
    const ids = new Set<string>();
    for (const item of items) {
      for (const m of getMissingStaples(
        item.stapleIds,
        state.pantry,
        shoppingIds,
        allStaplesMap
      )) {
        if (!m.inList) ids.add(m.id);
      }
    }
    return Array.from(ids);
  };

  const missingBreakfastIds = useMemo(
    () => getAllMissingIds(breakfasts),
    [breakfasts, state.pantry, shoppingIds, allStaplesMap]
  );
  const missingLunchIds = useMemo(
    () => getAllMissingIds(lunches),
    [lunches, state.pantry, shoppingIds, allStaplesMap]
  );

  const handleTogglePreset = (preset: QuickMealPreset) => {
    const list = preset.kind === 'breakfast' ? breakfasts : lunches;
    const existing = list.find(
      (item) =>
        item.source === 'preset' &&
        item.title.toLowerCase() === preset.title.toLowerCase()
    );
    if (existing) {
      onRemoveQuickMeal(preset.kind, existing.id);
      return;
    }
    onAddQuickMeal({
      kind: preset.kind,
      title: preset.title,
      days: preset.defaultDays,
      stapleIds: preset.stapleIds,
      source: 'preset',
    });
  };

  const handleAddCustom = (
    e: React.FormEvent,
    kind: QuickMealKind
  ) => {
    e.preventDefault();
    const title =
      kind === 'breakfast'
        ? customBreakfastTitle.trim()
        : customLunchTitle.trim();
    if (!title) return;
    const days =
      kind === 'breakfast' ? customBreakfastDays : customLunchDays;
    onAddQuickMeal({
      kind,
      title,
      days,
      stapleIds: [],
      source: 'custom',
    });
    if (kind === 'breakfast') {
      setCustomBreakfastTitle('');
    } else {
      setCustomLunchTitle('');
    }
  };

  const renderPlannedList = (
    kind: QuickMealKind,
    items: QuickMealItem[],
    allMissingIds: string[]
  ) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5B574F]">
            Planned {kind === 'breakfast' ? 'breakfasts' : 'lunches'}
          </h3>
          {allMissingIds.length > 0 && (
            <button
              type="button"
              onClick={() => onAddMissingIngredients(allMissingIds)}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#E6DFD3] bg-[#F3E5CF] px-2.5 text-xs font-semibold text-[#5C431E] transition-colors hover:bg-[#EBDCBF] whitespace-nowrap"
            >
              <ShoppingCart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Add {allMissingIds.length} missing to list
              </span>
            </button>
          )}
        </div>

        <ul className="divide-y divide-[#EFE9DF] rounded-xl border border-[#E6DFD3] bg-[#FAF7F2]">
          {items.map((item) => {
            const missing = getMissingStaples(
              item.stapleIds,
              state.pantry,
              shoppingIds,
              allStaplesMap
            );
            const hasTrackedStaples = item.stapleIds.length > 0;
            const isLeftover =
              item.source === 'leftover' || item.source === 'dinner-leftover';

            return (
              <li
                key={item.id}
                className="flex flex-col gap-2 px-3 py-2.5"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-[#262522]">
                        {item.title}
                      </span>
                      {item.source === 'leftover' && (
                        <span className="rounded-md bg-[#F3E5CF] px-2 py-0.5 text-[10px] font-semibold text-[#5C431E] whitespace-nowrap">
                          From fridge
                        </span>
                      )}
                      {item.source === 'dinner-leftover' && (
                        <span className="rounded-md bg-[#F3E5CF] px-2 py-0.5 text-[10px] font-semibold text-[#5C431E] whitespace-nowrap">
                          Dinner leftover
                        </span>
                      )}
                      {hasTrackedStaples && !isLeftover && missing.length === 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#E6EDE7] px-2 py-0.5 text-[10px] font-semibold text-[#2F4234] whitespace-nowrap">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Ready</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <div
                      className="inline-flex items-center rounded-lg border border-[#E6DFD3] bg-[#FFFFFF]"
                      role="group"
                      aria-label={`Days per week for ${item.title}`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuickMealDays(
                            kind,
                            item.id,
                            Math.max(1, item.days - 1)
                          )
                        }
                        disabled={item.days <= 1}
                        aria-label={`Decrease days for ${item.title}`}
                        className="flex h-8 w-8 items-center justify-center text-[#5B574F] hover:text-[#262522] disabled:opacity-35"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="min-w-[48px] text-center text-xs font-semibold text-[#262522] tabular-nums whitespace-nowrap">
                        {item.days} {item.days === 1 ? 'day' : 'days'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuickMealDays(
                            kind,
                            item.id,
                            Math.min(7, item.days + 1)
                          )
                        }
                        disabled={item.days >= 7}
                        aria-label={`Increase days for ${item.title}`}
                        className="flex h-8 w-8 items-center justify-center text-[#5B574F] hover:text-[#262522] disabled:opacity-35"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveQuickMeal(kind, item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5B574F] transition-colors hover:bg-[#EFE9DF] hover:text-[#262522]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {missing.length > 0 && (
                  <div className="flex flex-col gap-1.5 rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] p-2">
                    <span className="text-[11px] font-semibold text-[#5C431E]">
                      Missing from pantry (optional — not auto-added):
                    </span>
                    <div className="space-y-1.5">
                      {missing.map((m) => (
                        <div
                          key={m.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-medium text-[#262522]">
                            {m.name}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onToggleHaveIt(m.id)}
                              className="inline-flex min-h-[28px] items-center rounded-md border border-[#E6DFD3] bg-[#FAF7F2] px-2 text-[11px] font-semibold text-[#262522] hover:bg-[#EFE9DF] whitespace-nowrap"
                            >
                              Have it
                            </button>
                            <button
                              type="button"
                              disabled={m.inList}
                              onClick={() => onAddMissingIngredients([m.id])}
                              className={`inline-flex min-h-[28px] items-center rounded-md px-2 text-[11px] font-semibold whitespace-nowrap ${
                                m.inList
                                  ? 'bg-[#E6EDE7] text-[#2F4234]'
                                  : 'bg-[#5E7563] text-white hover:bg-[#4B5F50]'
                              }`}
                            >
                              {m.inList ? 'On list' : 'Add to list'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  const renderPresetGrid = (
    kind: QuickMealKind,
    presets: QuickMealPreset[],
    activeList: QuickMealItem[]
  ) => (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5B574F]">
        {kind === 'breakfast' ? 'Quick repeating picks' : 'Easy lunch picks'}
      </h3>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {presets.map((preset) => {
          const isPicked = activeList.some(
            (item) =>
              item.source === 'preset' &&
              item.title.toLowerCase() === preset.title.toLowerCase()
          );
          const missing = getMissingStaples(
            preset.stapleIds,
            state.pantry,
            shoppingIds,
            allStaplesMap
          );

          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleTogglePreset(preset)}
              aria-pressed={isPicked}
              className={`flex min-h-[60px] w-full flex-col justify-between gap-1 rounded-xl border p-3 text-left transition-colors ${
                isPicked
                  ? 'border-[#5E7563] bg-[#E6EDE7]/70'
                  : 'border-[#E6DFD3] bg-[#FAF7F2] hover:bg-[#EFE9DF]/70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm font-semibold leading-snug text-[#262522]">
                  {preset.title}
                </span>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                    isPicked
                      ? 'bg-[#5E7563] text-white'
                      : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#5B574F]'
                  }`}
                >
                  {isPicked ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#5B574F]">
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {preset.prepMinutes} min
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-semibold whitespace-nowrap ${
                    missing.length === 0 ? 'text-[#2F4234]' : 'text-[#5C431E]'
                  }`}
                >
                  {missing.length === 0
                    ? 'Have all'
                    : `Need ${missing.length}`}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{preset.note}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderCustomForm = (kind: QuickMealKind) => {
    const titleValue =
      kind === 'breakfast' ? customBreakfastTitle : customLunchTitle;
    const daysValue =
      kind === 'breakfast' ? customBreakfastDays : customLunchDays;
    const setTitle =
      kind === 'breakfast' ? setCustomBreakfastTitle : setCustomLunchTitle;
    const setDays =
      kind === 'breakfast' ? setCustomBreakfastDays : setCustomLunchDays;

    return (
      <form
        onSubmit={(e) => handleAddCustom(e, kind)}
        className="flex flex-col gap-2 border-t border-[#EFE9DF] pt-3 sm:flex-row sm:items-center"
      >
        <input
          type="text"
          value={titleValue}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            kind === 'breakfast'
              ? 'Add your own (e.g. Oatmeal & berries, toast)...'
              : 'Add your own (e.g. Turkey sandwich, tuna salad)...'
          }
          aria-label={`Add custom ${kind}`}
          className="min-h-[42px] flex-1 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
        />
        <div className="flex items-center gap-2">
          <select
            value={daysValue}
            onChange={(e) => setDays(Number(e.target.value))}
            aria-label={`Days per week for custom ${kind}`}
            className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <option key={d} value={d}>
                {d} {d === 1 ? 'day' : 'days'}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!titleValue.trim()}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1 rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
      </form>
    );
  };

  return (
    <div className="space-y-3">
      {/* Collapsible Breakfast tab */}
      <section
        aria-labelledby="breakfast-tab-heading"
        className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
      >
        <button
          type="button"
          onClick={() => setBreakfastOpen((prev) => !prev)}
          aria-expanded={breakfastOpen}
          aria-controls="breakfast-tab-panel"
          className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF7F2]"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E6EDE7] text-[#2F4234]">
              <Coffee className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2
              id="breakfast-tab-heading"
              className="font-display text-base font-semibold text-[#262522]"
            >
              Breakfast
            </h2>
            <span className="shrink-0 rounded-full bg-[#EFE9DF] px-2.5 py-0.5 text-[11px] font-semibold text-[#5B574F] tabular-nums whitespace-nowrap">
              {breakfasts.length === 0
                ? 'Optional'
                : `${breakfasts.length} picked · ${breakfastTotalDays}d`}
            </span>
          </div>

          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFE9DF] text-[#5B574F]">
            {breakfastOpen ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {breakfastOpen && (
          <div
            id="breakfast-tab-panel"
            className="space-y-4 border-t border-[#EFE9DF] px-4 pb-4 pt-3.5"
          >
            <p className="text-xs text-[#5B574F]">
              Pick a few simple repeating breakfasts for the week. Nothing is
              added to your shopping list unless you tap Add to list.
            </p>
            {renderPlannedList('breakfast', breakfasts, missingBreakfastIds)}
            {renderPresetGrid('breakfast', BREAKFAST_PRESETS, breakfasts)}
            {renderCustomForm('breakfast')}
          </div>
        )}
      </section>

      {/* Collapsible Lunch tab */}
      <section
        aria-labelledby="lunch-tab-heading"
        className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
      >
        <button
          type="button"
          onClick={() => setLunchOpen((prev) => !prev)}
          aria-expanded={lunchOpen}
          aria-controls="lunch-tab-panel"
          className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF7F2]"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E6EDE7] text-[#2F4234]">
              <Sandwich className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2
              id="lunch-tab-heading"
              className="font-display text-base font-semibold text-[#262522]"
            >
              Lunch
            </h2>
            <span className="shrink-0 rounded-full bg-[#EFE9DF] px-2.5 py-0.5 text-[11px] font-semibold text-[#5B574F] tabular-nums whitespace-nowrap">
              {lunches.length === 0
                ? 'Optional'
                : `${lunches.length} picked · ${lunchTotalDays}d`}
            </span>
            {unassignedEatSoonCount > 0 && (
              <span className="shrink-0 rounded-full bg-[#F3E5CF] px-2.5 py-0.5 text-[11px] font-semibold text-[#5C431E] tabular-nums whitespace-nowrap">
                {unassignedEatSoonCount} leftover Eat soon
              </span>
            )}
          </div>

          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFE9DF] text-[#5B574F]">
            {lunchOpen ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {lunchOpen && (
          <div
            id="lunch-tab-panel"
            className="space-y-4 border-t border-[#EFE9DF] px-4 pb-4 pt-3.5"
          >
            <p className="text-xs text-[#5B574F]">
              Assign cooked leftovers or dinner extras straight to lunch, or
              pick a few easy daytime meals. Nothing hits your shopping list
              unless you add it.
            </p>

            {/* Leftovers -> Lunch bridge */}
            {(unassignedFridgeLeftovers.length > 0 ||
              unlockedDinners.length > 0) && (
              <div className="space-y-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3">
                {unassignedFridgeLeftovers.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5C431E]">
                      <UtensilsCrossed
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>From your Cooked Leftovers shelf</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {unassignedFridgeLeftovers.map((leftover) => {
                        const isEatSoon =
                          daysSinceDate(leftover.madeOn) >=
                          state.eatSoonThresholdDays;
                        return (
                          <button
                            key={leftover.id}
                            type="button"
                            onClick={() =>
                              onAddQuickMeal({
                                kind: 'lunch',
                                title: leftover.dishName,
                                days: Math.min(7, leftover.portions),
                                stapleIds: [],
                                source: 'leftover',
                                leftoverId: leftover.id,
                              })
                            }
                            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                              isEatSoon
                                ? 'border-[#D9BE8F] bg-[#F3E5CF] text-[#5C431E] hover:bg-[#EBDCBF]'
                                : 'border-[#E6DFD3] bg-[#FFFFFF] text-[#262522] hover:bg-[#EFE9DF]'
                            }`}
                          >
                            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{leftover.dishName}</span>
                            <span className="font-normal opacity-80 whitespace-nowrap">
                              ({leftover.portions}{' '}
                              {leftover.portions === 1 ? 'ptn' : 'ptns'})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {unlockedDinners.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#5B574F]">
                      Save dinner leftovers for lunch:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {unlockedDinners.map((d) => {
                        const key = `${d.slotIndex}:${d.recipe.title.toLowerCase()}`;
                        const alreadyAdded = dinnerLeftoverKeys.has(key);
                        return (
                          <button
                            key={`dl-${d.slotIndex}`}
                            type="button"
                            disabled={alreadyAdded}
                            onClick={() =>
                              onAddQuickMeal({
                                kind: 'lunch',
                                title: d.recipe.title,
                                days: 1,
                                stapleIds: [],
                                source: 'dinner-leftover',
                                dinnerSlotIndex: d.slotIndex,
                              })
                            }
                            className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                              alreadyAdded
                                ? 'border-[#5E7563]/30 bg-[#E6EDE7] text-[#2F4234]'
                                : 'border-[#E6DFD3] bg-[#FFFFFF] text-[#262522] hover:bg-[#EFE9DF]'
                            }`}
                          >
                            {alreadyAdded ? (
                              <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                            ) : (
                              <Plus className="h-3 w-3 shrink-0 text-[#5E7563]" aria-hidden="true" />
                            )}
                            <span className="whitespace-nowrap">
                              D{d.slotIndex + 1}:
                            </span>
                            <span className="max-w-[190px] truncate">
                              {d.recipe.title}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {renderPlannedList('lunch', lunches, missingLunchIds)}
            {renderPresetGrid('lunch', LUNCH_PRESETS, lunches)}
            {renderCustomForm('lunch')}
          </div>
        )}
      </section>
    </div>
  );
};
