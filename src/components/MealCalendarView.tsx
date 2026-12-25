import {
  Calendar,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Copy,
  Plus,
  Sandwich,
  Search,
  Trash2,
  Utensils,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { BREAKFAST_PRESETS, LUNCH_PRESETS } from '../data/daytimeMeals';
import type {
  AppState,
  CalendarDayMeals,
  CalendarMealEntry,
  MealPeriod,
  PlannedDinner,
  Recipe,
} from '../types';
import {
  DAY_NAMES_SHORT,
  formatDayHeading,
  formatLocalDateKey,
  formatWeekRangeLabel,
  getWeekDateKeys,
  MEAL_PERIOD_LABEL,
  MEAL_PERIOD_ORDER,
  parseLocalDateKey,
} from '../utils/calendar';
import { getAllRecipes } from '../utils/planner';
import { daysSinceDate } from '../utils/storage';

interface MealCalendarViewProps {
  state: AppState;
  unlockedDinners: PlannedDinner[];
  weekOffset: number;
  onChangeWeekOffset: (nextOffset: number) => void;
  onAddCalendarMeal: (
    dateKey: string,
    period: MealPeriod,
    entry: Omit<CalendarMealEntry, 'id'>
  ) => void;
  onRemoveCalendarMeal: (
    dateKey: string,
    period: MealPeriod,
    entryId: string
  ) => void;
  onFillWeekFromPlan: (weekDateKeys: string[]) => void;
  onCopyWeekToNext: (sourceWeekDateKeys: string[], targetWeekDateKeys: string[]) => void;
  onOpenRecipe: (recipe: Recipe) => void;
}

const PERIOD_META: Record<
  MealPeriod,
  {
    label: string;
    icon: typeof Coffee;
    dotClass: string;
    tagClass: string;
  }
> = {
  breakfast: {
    label: 'Breakfast',
    icon: Coffee,
    dotClass: 'bg-[#C98422]',
    tagClass: 'text-[#8C5B12]',
  },
  lunch: {
    label: 'Lunch',
    icon: Sandwich,
    dotClass: 'bg-[#4E7A84]',
    tagClass: 'text-[#31555E]',
  },
  dinner: {
    label: 'Dinner',
    icon: Utensils,
    dotClass: 'bg-[#5E7563]',
    tagClass: 'text-[#2F4234]',
  },
};

export const MealCalendarView: React.FC<MealCalendarViewProps> = ({
  state,
  unlockedDinners,
  weekOffset,
  onChangeWeekOffset,
  onAddCalendarMeal,
  onRemoveCalendarMeal,
  onFillWeekFromPlan,
  onCopyWeekToNext,
  onOpenRecipe,
}) => {
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [addingSlot, setAddingSlot] = useState<{
    dateKey: string;
    period: MealPeriod;
  } | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [customMealTitle, setCustomMealTitle] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const todayKey = useMemo(() => formatLocalDateKey(new Date()), []);
  const weekDateKeys = useMemo(
    () => getWeekDateKeys(weekOffset),
    [weekOffset]
  );
  const nextWeekDateKeys = useMemo(
    () => getWeekDateKeys(weekOffset + 1),
    [weekOffset]
  );
  const weekRangeLabel = useMemo(
    () => formatWeekRangeLabel(weekDateKeys),
    [weekDateKeys]
  );

  const allRecipes = useMemo(() => getAllRecipes(state), [state]);
  const recipeById = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const r of allRecipes) {
      map.set(r.id, r);
    }
    return map;
  }, [allRecipes]);

  const calendarMeals = state.calendarMeals ?? {};

  const totalWeekMeals = useMemo(() => {
    let count = 0;
    for (const key of weekDateKeys) {
      const day = calendarMeals[key];
      if (!day) continue;
      count += day.breakfast.length + day.lunch.length + day.dinner.length;
    }
    return count;
  }, [weekDateKeys, calendarMeals]);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const filteredRecipes = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    const list = !q
      ? allRecipes
      : allRecipes.filter(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            r.tags.some((t) => t.toLowerCase().includes(q))
        );
    return list.slice(0, 12);
  }, [allRecipes, pickerSearch]);

  const quickPresets = useMemo(() => {
    if (!addingSlot) return [];
    if (addingSlot.period === 'breakfast') return BREAKFAST_PRESETS;
    if (addingSlot.period === 'lunch') return LUNCH_PRESETS;
    return [];
  }, [addingSlot]);

  const handleOpenPicker = (dateKey: string, period: MealPeriod) => {
    if (
      addingSlot &&
      addingSlot.dateKey === dateKey &&
      addingSlot.period === period
    ) {
      setAddingSlot(null);
      setPickerSearch('');
      setCustomMealTitle('');
      return;
    }
    setAddingSlot({ dateKey, period });
    setPickerSearch('');
    setCustomMealTitle('');
  };

  const handleAddCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingSlot) return;
    const trimmed = customMealTitle.trim();
    if (!trimmed) return;
    onAddCalendarMeal(addingSlot.dateKey, addingSlot.period, {
      title: trimmed,
      source: 'custom',
    });
    setCustomMealTitle('');
    setAddingSlot(null);
  };

  const visibleDayKeys =
    selectedDayKey && weekDateKeys.includes(selectedDayKey)
      ? [selectedDayKey]
      : weekDateKeys;

  const hasPlanSeedData =
    unlockedDinners.length > 0 ||
    (state.plannedBreakfasts?.length ?? 0) > 0 ||
    (state.plannedLunches?.length ?? 0) > 0;

  return (
    <div className="space-y-4">
      {/* Week Header & Controls */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6EDE7] text-[#2F4234]">
              <Calendar className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-lg font-semibold leading-tight text-[#262522]">
                {weekRangeLabel}
              </h2>
              <p className="text-xs text-[#5B574F] tabular-nums">
                {weekOffset === 0
                  ? 'This week'
                  : weekOffset === 1
                    ? 'Next week'
                    : weekOffset === -1
                      ? 'Last week'
                      : weekOffset > 0
                        ? `${weekOffset} weeks ahead`
                        : `${Math.abs(weekOffset)} weeks ago`}{' '}
                · {totalWeekMeals} {totalWeekMeals === 1 ? 'meal' : 'meals'} scheduled
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onChangeWeekOffset(weekOffset - 1);
                setSelectedDayKey(null);
              }}
              aria-label="Previous week"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] transition-colors hover:bg-[#EFE9DF]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeWeekOffset(0);
                setSelectedDayKey(null);
              }}
              disabled={weekOffset === 0 && selectedDayKey === null}
              className="min-h-[36px] rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF] disabled:opacity-45"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeWeekOffset(weekOffset + 1);
                setSelectedDayKey(null);
              }}
              aria-label="Next week"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] transition-colors hover:bg-[#EFE9DF]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Mini 7-day strip (Mon–Sun) */}
        <div
          className="mt-3.5 grid grid-cols-7 gap-1 sm:gap-1.5"
          role="group"
          aria-label="Filter calendar by day"
        >
          {weekDateKeys.map((dateKey, idx) => {
            const dayMeals: CalendarDayMeals | undefined = calendarMeals[dateKey];
            const hasB = (dayMeals?.breakfast.length ?? 0) > 0;
            const hasL = (dayMeals?.lunch.length ?? 0) > 0;
            const hasD = (dayMeals?.dinner.length ?? 0) > 0;
            const isToday = dateKey === todayKey;
            const isSelected = selectedDayKey === dateKey;
            const dayNum = parseLocalDateKey(dateKey).getDate();

            return (
              <button
                key={dateKey}
                type="button"
                onClick={() =>
                  setSelectedDayKey((prev) => (prev === dateKey ? null : dateKey))
                }
                aria-pressed={isSelected}
                aria-label={`${DAY_NAMES_SHORT[idx]} ${dayNum}`}
                className={`flex min-h-[62px] flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-center transition-colors ${
                  isSelected
                    ? 'border-[#5E7563] bg-[#5E7563] text-white'
                    : isToday
                      ? 'border-[#5E7563] bg-[#E6EDE7] text-[#2F4234]'
                      : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                }`}
              >
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wide ${
                    isSelected ? 'text-white/85' : 'text-[#5B574F]'
                  }`}
                >
                  {DAY_NAMES_SHORT[idx]}
                </span>
                <span className="text-sm font-bold leading-none tabular-nums">
                  {dayNum}
                </span>
                <div className="flex h-2 items-center gap-1" aria-hidden="true">
                  {hasB && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? 'bg-[#F3E5CF]' : PERIOD_META.breakfast.dotClass
                      }`}
                    />
                  )}
                  {hasL && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? 'bg-white/85' : PERIOD_META.lunch.dotClass
                      }`}
                    />
                  )}
                  {hasD && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? 'bg-white' : PERIOD_META.dinner.dotClass
                      }`}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Legend + quick actions */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE9DF] pt-3">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#5B574F]">
            {MEAL_PERIOD_ORDER.map((p) => (
              <span key={p} className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${PERIOD_META[p].dotClass}`}
                  aria-hidden="true"
                />
                <span>{MEAL_PERIOD_LABEL[p]}</span>
              </span>
            ))}
            {selectedDayKey && (
              <button
                type="button"
                onClick={() => setSelectedDayKey(null)}
                className="font-semibold text-[#5E7563] underline-offset-2 hover:underline"
              >
                Show all 7 days
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasPlanSeedData && (
              <button
                type="button"
                onClick={() => {
                  onFillWeekFromPlan(weekDateKeys);
                  showNotice('Filled open slots from your Meal Plan.');
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
                <span>Fill from Meal Plan</span>
              </button>
            )}
            {totalWeekMeals > 0 && (
              <button
                type="button"
                onClick={() => {
                  onCopyWeekToNext(weekDateKeys, nextWeekDateKeys);
                  showNotice('Copied this week into next week.');
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
              >
                <Copy className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
                <span>Copy to next week</span>
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <p
            role="status"
            className="mt-2.5 rounded-xl bg-[#E6EDE7] px-3 py-2 text-xs font-semibold text-[#2F4234]"
          >
            {feedback}
          </p>
        )}
      </section>

      {/* Day-by-day cards */}
      <div
        className={
          visibleDayKeys.length === 1
            ? 'grid grid-cols-1 gap-3'
            : 'grid grid-cols-1 gap-3 md:grid-cols-2'
        }
      >
        {visibleDayKeys.map((dateKey) => {
          const dayMeals: CalendarDayMeals = calendarMeals[dateKey] ?? {
            breakfast: [],
            lunch: [],
            dinner: [],
          };
          const isToday = dateKey === todayKey;

          return (
            <article
              key={dateKey}
              className={`flex flex-col rounded-2xl border bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)] ${
                isToday ? 'border-[#5E7563]/60' : 'border-[#E6DFD3]'
              }`}
            >
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#EFE9DF] pb-2">
                <h3 className="font-display text-base font-semibold text-[#262522]">
                  {formatDayHeading(dateKey)}
                </h3>
                {isToday && (
                  <span className="rounded-md bg-[#E6EDE7] px-2 py-0.5 text-[10px] font-semibold text-[#2F4234]">
                    Today
                  </span>
                )}
              </div>

              <div className="space-y-3">
                {MEAL_PERIOD_ORDER.map((period) => {
                  const meta = PERIOD_META[period];
                  const Icon = meta.icon;
                  const entries = dayMeals[period];
                  const isPickerOpen =
                    addingSlot?.dateKey === dateKey &&
                    addingSlot?.period === period;

                  return (
                    <div key={period} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide ${meta.tagClass}`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{meta.label}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenPicker(dateKey, period)}
                          aria-expanded={isPickerOpen}
                          className={`inline-flex min-h-[26px] items-center gap-1 rounded-md px-2 text-[11px] font-semibold transition-colors ${
                            isPickerOpen
                              ? 'bg-[#EFE9DF] text-[#262522]'
                              : 'text-[#5E7563] hover:bg-[#E6EDE7]'
                          }`}
                        >
                          {isPickerOpen ? (
                            <>
                              <X className="h-3 w-3" aria-hidden="true" />
                              <span>Close</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3 w-3" aria-hidden="true" />
                              <span>Add</span>
                            </>
                          )}
                        </button>
                      </div>

                      {entries.length === 0 ? (
                        !isPickerOpen && (
                          <p className="rounded-lg border border-dashed border-[#E6DFD3] px-2.5 py-1.5 text-[11px] text-[#5B574F]/80">
                            Nothing planned
                          </p>
                        )
                      ) : (
                        <ul className="space-y-1.5">
                          {entries.map((entry) => {
                            const linkedRecipe = entry.recipeId
                              ? recipeById.get(entry.recipeId)
                              : undefined;
                            return (
                              <li
                                key={entry.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 py-2"
                              >
                                <div className="min-w-0 flex-1">
                                  {linkedRecipe ? (
                                    <button
                                      type="button"
                                      onClick={() => onOpenRecipe(linkedRecipe)}
                                      className="block truncate text-left text-xs font-semibold text-[#262522] hover:text-[#5E7563]"
                                    >
                                      {entry.title}
                                    </button>
                                  ) : (
                                    <span className="block truncate text-xs font-semibold text-[#262522]">
                                      {entry.title}
                                    </span>
                                  )}
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[#5B574F]">
                                    {entry.source === 'leftover' && (
                                      <span className="font-semibold text-[#5C431E]">
                                        Leftover
                                      </span>
                                    )}
                                    {entry.servings && (
                                      <span className="tabular-nums">
                                        {entry.servings} servings
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    onRemoveCalendarMeal(dateKey, period, entry.id)
                                  }
                                  aria-label={`Remove ${entry.title} from ${meta.label}`}
                                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#5B574F] transition-colors hover:bg-[#EFE9DF] hover:text-[#262522]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      {/* Inline Quick Picker */}
                      {isPickerOpen && (
                        <div className="space-y-2.5 rounded-xl border border-[#5E7563]/40 bg-[#FAF7F2] p-2.5">
                          <form
                            onSubmit={handleAddCustomSubmit}
                            className="flex gap-1.5"
                          >
                            <input
                              type="text"
                              value={customMealTitle}
                              onChange={(e) => setCustomMealTitle(e.target.value)}
                              placeholder={`Type a ${meta.label.toLowerCase()}...`}
                              aria-label={`Custom ${meta.label}`}
                              className="min-h-[34px] flex-1 rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-xs text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
                            />
                            <button
                              type="submit"
                              disabled={!customMealTitle.trim()}
                              className="min-h-[34px] rounded-lg bg-[#5E7563] px-3 text-xs font-semibold text-white hover:bg-[#4B5F50] disabled:opacity-45"
                            >
                              Add
                            </button>
                          </form>

                          {state.cookedLeftovers.length > 0 && (
                            <div className="space-y-1">
                              <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#5C431E]">
                                <UtensilsCrossed className="h-3 w-3" aria-hidden="true" />
                                <span>Fridge leftovers</span>
                              </p>
                              <div className="flex flex-wrap gap-1">
                                {state.cookedLeftovers.map((leftover) => {
                                  const eatSoon =
                                    daysSinceDate(leftover.madeOn) >=
                                    state.eatSoonThresholdDays;
                                  return (
                                    <button
                                      key={leftover.id}
                                      type="button"
                                      onClick={() => {
                                        onAddCalendarMeal(dateKey, period, {
                                          title: leftover.dishName,
                                          source: 'leftover',
                                          leftoverId: leftover.id,
                                        });
                                        setAddingSlot(null);
                                      }}
                                      className={`min-h-[28px] rounded-lg border px-2 text-[11px] font-semibold transition-colors ${
                                        eatSoon
                                          ? 'border-[#D9BE8F] bg-[#F3E5CF] text-[#5C431E]'
                                          : 'border-[#E6DFD3] bg-[#FFFFFF] text-[#262522] hover:bg-[#EFE9DF]'
                                      }`}
                                    >
                                      + {leftover.dishName}
                                      {eatSoon ? ' (Eat soon)' : ''}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {quickPresets.length > 0 && (
                            <div className="space-y-1">
                              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5B574F]">
                                Quick ideas
                              </p>
                              <div className="flex flex-wrap gap-1">
                                {quickPresets.slice(0, 6).map((preset) => (
                                  <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => {
                                      onAddCalendarMeal(dateKey, period, {
                                        title: preset.title,
                                        source: 'quick',
                                      });
                                      setAddingSlot(null);
                                    }}
                                    className="min-h-[28px] rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2 text-[11px] font-medium text-[#262522] hover:bg-[#EFE9DF]"
                                  >
                                    + {preset.title}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="space-y-1.5">
                            <div className="relative">
                              <Search
                                className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5B574F]"
                                aria-hidden="true"
                              />
                              <input
                                type="search"
                                value={pickerSearch}
                                onChange={(e) => setPickerSearch(e.target.value)}
                                placeholder="Pick any recipe..."
                                aria-label="Search recipes to add to calendar"
                                className="min-h-[32px] w-full rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] pl-7 pr-2.5 text-xs text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
                              />
                            </div>
                            <div className="max-h-36 space-y-1 overflow-y-auto">
                              {filteredRecipes.map((recipe) => (
                                <button
                                  key={recipe.id}
                                  type="button"
                                  onClick={() => {
                                    onAddCalendarMeal(dateKey, period, {
                                      title: recipe.title,
                                      recipeId: recipe.id,
                                      servings:
                                        period === 'dinner'
                                          ? recipe.servings === 2 ||
                                            recipe.servings === 4 ||
                                            recipe.servings === 6
                                            ? recipe.servings
                                            : 4
                                          : undefined,
                                      source: 'recipe',
                                    });
                                    setAddingSlot(null);
                                  }}
                                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 py-1.5 text-left text-xs font-medium text-[#262522] transition-colors hover:bg-[#E6EDE7]"
                                >
                                  <span className="truncate">{recipe.title}</span>
                                  <Plus
                                    className="h-3.5 w-3.5 shrink-0 text-[#5E7563]"
                                    aria-hidden="true"
                                  />
                                </button>
                              ))}
                              {filteredRecipes.length === 0 && (
                                <p className="py-2 text-center text-[11px] text-[#5B574F]">
                                  No matching recipes.
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
