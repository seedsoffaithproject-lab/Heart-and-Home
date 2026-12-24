import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShoppingCart,
  Tag,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type {
  Aisle,
  AppState,
  CookedLeftover,
  RestockCycle,
  Staple,
} from '../types';
import {
  FOOD_AISLES,
  getActiveDeals,
  getStockUpDeal,
  getVisibleStaples,
  isHouseholdAisle,
  RECIPES,
  STAPLES,
} from '../utils/planner';
import { daysSinceDate, getTodayDateInput } from '../utils/storage';

interface FoodScreenProps {
  state: AppState;
  lastWeekDishSuggestions: string[];
  onToggleHaveIt: (stapleId: string) => void;
  onToggleUseSoon: (stapleId: string) => void;
  onRanOut: (staple: Staple) => void;
  onHideStarterStaple: (stapleId: string) => void;
  onRestoreHiddenStaples: (aisles: Aisle[]) => void;
  onToggleShoppingStaple: (staple: Staple) => void;
  onOpenShoppingList: () => void;
  onAddCustomStaple: (
    name: string,
    aisle: Aisle,
    packageSize: string,
    useSoon: boolean,
    restockCycle?: RestockCycle
  ) => void;
  onUpdateCustomStaple: (
    id: string,
    updates: {
      name: string;
      aisle: Aisle;
      packageSize: string;
      restockCycle?: RestockCycle;
    }
  ) => void;
  onRemoveCustomStaple: (id: string) => void;
  plannedDinnerCount?: number;
  onAddLeftover: (
    dishName: string,
    portions: 1 | 2 | 3 | 4,
    madeOn: string,
    plannedSlotIndex?: number | null
  ) => void;
  onUpdateLeftoverPortions: (id: string, portions: 1 | 2 | 3 | 4) => void;
  onAssignLeftoverToSlot?: (id: string, slotIndex: number | null) => void;
  onRemoveLeftover: (id: string) => void;
  onChangeEatSoonThreshold: (days: 3 | 4) => void;
}

export const FoodScreen: React.FC<FoodScreenProps> = ({
  state,
  lastWeekDishSuggestions,
  onToggleHaveIt,
  onToggleUseSoon,
  onRanOut,
  onHideStarterStaple,
  onRestoreHiddenStaples,
  onToggleShoppingStaple,
  onOpenShoppingList,
  onAddCustomStaple,
  onUpdateCustomStaple,
  onRemoveCustomStaple,
  plannedDinnerCount = 5,
  onAddLeftover,
  onUpdateLeftoverPortions,
  onAssignLeftoverToSlot,
  onRemoveLeftover,
  onChangeEatSoonThreshold,
}) => {
  const [leftoversOpen, setLeftoversOpen] = useState(false);
  const [dishInput, setDishInput] = useState('');
  const [portionsInput, setPortionsInput] = useState<1 | 2 | 3 | 4>(2);
  const [madeOnInput, setMadeOnInput] = useState(getTodayDateInput);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAisle, setSelectedAisle] = useState<Aisle | 'All'>('All');
  const [browseOpen, setBrowseOpen] = useState(false);
  const [browseSearch, setBrowseSearch] = useState('');

  const [customName, setCustomName] = useState('');
  const [customAisle, setCustomAisle] = useState<Aisle>('Dry Goods');
  const [customSize, setCustomSize] = useState('');
  const [customUseSoon, setCustomUseSoon] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAisle, setEditAisle] = useState<Aisle>('Dry Goods');
  const [editSize, setEditSize] = useState('');

  const activeDeals = useMemo(() => getActiveDeals(state), [state]);

  const quickAddChips = useMemo(() => {
    const base =
      lastWeekDishSuggestions.length > 0
        ? lastWeekDishSuggestions
        : RECIPES.slice(0, 4).map((r) => r.title);
    return base.slice(0, 4);
  }, [lastWeekDishSuggestions]);

  const visibleFoodStaples = useMemo(
    () =>
      getVisibleStaples(state).filter((s) => !isHouseholdAisle(s.aisle)),
    [state]
  );

  const onHandFood = useMemo(
    () => visibleFoodStaples.filter((s) => Boolean(state.pantry[s.id]?.haveIt)),
    [visibleFoodStaples, state.pantry]
  );

  const notOnHandFood = useMemo(() => {
    const q = browseSearch.trim().toLowerCase();
    return visibleFoodStaples.filter((s) => {
      if (state.pantry[s.id]?.haveIt) return false;
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.aisle.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [visibleFoodStaples, state.pantry, browseSearch]);

  const hiddenFoodCount = useMemo(() => {
    const hiddenSet = new Set(state.hiddenStapleIds ?? []);
    return STAPLES.filter(
      (s) => !isHouseholdAisle(s.aisle) && hiddenSet.has(s.id)
    ).length;
  }, [state.hiddenStapleIds]);

  const shoppingListStapleIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of state.shoppingList ?? []) {
      if (item.stapleId) ids.add(item.stapleId);
    }
    return ids;
  }, [state.shoppingList]);

  const useSoonCount = useMemo(
    () => onHandFood.filter((s) => state.pantry[s.id]?.useSoon).length,
    [onHandFood, state.pantry]
  );

  const eatSoonLeftoversCount = useMemo(
    () =>
      state.cookedLeftovers.filter(
        (item) => daysSinceDate(item.madeOn) >= state.eatSoonThresholdDays
      ).length,
    [state.cookedLeftovers, state.eatSoonThresholdDays]
  );

  const onHandByAisle = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const groups: Record<Aisle, Staple[]> = {
      Produce: [],
      Dairy: [],
      Meat: [],
      'Dry Goods': [],
      Frozen: [],
      'Cooking Supplies': [],
      Sauces: [],
      'Cleaning & Laundry': [],
      'Toiletries & Paper': [],
      'Household & Pet': [],
    };
    for (const staple of onHandFood) {
      if (selectedAisle !== 'All' && staple.aisle !== selectedAisle) continue;
      if (
        q &&
        !staple.name.toLowerCase().includes(q) &&
        !staple.aisle.toLowerCase().includes(q)
      ) {
        continue;
      }
      groups[staple.aisle].push(staple);
    }
    for (const aisle of FOOD_AISLES) {
      groups[aisle].sort((a, b) => a.name.localeCompare(b.name));
    }
    return groups;
  }, [onHandFood, searchQuery, selectedAisle]);

  const handleAddCustomLeftover = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = dishInput.trim();
    if (!trimmed) return;
    onAddLeftover(trimmed, portionsInput, madeOnInput || getTodayDateInput());
    setDishInput('');
  };

  const handleAddCustomFoodSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) return;
    onAddCustomStaple(
      trimmed,
      customAisle,
      customSize.trim() || '1 item',
      customUseSoon,
      'as_needed'
    );
    setCustomName('');
    setCustomSize('');
    setCustomUseSoon(false);
  };

  const startEditing = (staple: Staple) => {
    setEditingId(staple.id);
    setEditName(staple.name);
    setEditAisle(staple.aisle);
    setEditSize(staple.packageSize);
    setConfirmDeleteId(null);
  };

  const saveEdit = (stapleId: string) => {
    const trimmed = editName.trim();
    if (!trimmed) return;
    onUpdateCustomStaple(stapleId, {
      name: trimmed,
      aisle: editAisle,
      packageSize: editSize.trim() || '1 item',
    });
    setEditingId(null);
  };

  const renderLeftoverAge = (item: CookedLeftover) => {
    const days = daysSinceDate(item.madeOn);
    if (days === 0) return 'Made today';
    if (days === 1) return 'Made yesterday';
    return `Made ${days} days ago`;
  };

  return (
    <div className="space-y-6">
      {/* Collapsible Cooked Leftovers Shelf */}
      <section
        aria-labelledby="leftovers-heading"
        className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
      >
        <button
          type="button"
          onClick={() => setLeftoversOpen((prev) => !prev)}
          aria-expanded={leftoversOpen}
          aria-controls="leftovers-shelf-panel"
          className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF7F2]"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E6EDE7] text-[#2F4234]">
              <Utensils className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2
              id="leftovers-heading"
              className="truncate font-display text-base font-semibold text-[#262522]"
            >
              Cooked Leftovers Shelf
            </h2>
            {state.cookedLeftovers.length > 0 && (
              <span className="shrink-0 rounded-full bg-[#EFE9DF] px-2 py-0.5 text-[11px] font-semibold text-[#5B574F] tabular-nums whitespace-nowrap">
                {state.cookedLeftovers.length}
              </span>
            )}
            {eatSoonLeftoversCount > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F3E5CF] px-2 py-0.5 text-[11px] font-semibold text-[#5C431E] tabular-nums whitespace-nowrap">
                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{eatSoonLeftoversCount} Eat soon</span>
              </span>
            )}
          </div>

          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFE9DF] text-[#5B574F]">
            {leftoversOpen ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {leftoversOpen && (
          <div
            id="leftovers-shelf-panel"
            className="border-t border-[#EFE9DF] px-4 pb-4 pt-3.5 sm:px-5 sm:pb-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#5B574F]">
                Log fridge containers so nothing gets forgotten at the back.
              </p>

              <div
                className="inline-flex items-center rounded-xl bg-[#EFE9DF] p-1"
                role="group"
                aria-label="Eat soon reminder threshold"
              >
                <span className="px-2 text-xs font-medium text-[#5B574F]">
                  Eat soon:
                </span>
                {([3, 4] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => onChangeEatSoonThreshold(days)}
                    className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      state.eatSoonThresholdDays === days
                        ? 'bg-[#FFFFFF] text-[#262522] shadow-xs'
                        : 'text-[#5B574F] hover:text-[#262522]'
                    }`}
                  >
                    {days} days
                  </button>
                ))}
              </div>
            </div>

        {/* Quick-add chips from planned dinners */}
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-medium text-[#5B574F]">
            Quick-add from your dinners:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {quickAddChips.map((title) => (
              <button
                key={title}
                type="button"
                onClick={() => onAddLeftover(title, 2, getTodayDateInput())}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3 py-1.5 text-xs font-medium text-[#262522] transition-colors hover:bg-[#E6DFD3]"
              >
                <Plus className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
                <span className="truncate max-w-[210px]">{title}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Custom leftover add form */}
        <form
          onSubmit={handleAddCustomLeftover}
          className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-12"
        >
          <input
            type="text"
            value={dishInput}
            onChange={(e) => setDishInput(e.target.value)}
            placeholder="Custom dish (e.g. Baked Pasta)"
            aria-label="Custom cooked leftover dish name"
            className="min-h-[44px] rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3.5 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none sm:col-span-5"
          />
          <div className="flex items-center gap-2 sm:col-span-5">
            <label className="sr-only" htmlFor="leftover-made-on">
              Made on date
            </label>
            <input
              id="leftover-made-on"
              type="date"
              value={madeOnInput}
              onChange={(e) => setMadeOnInput(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3 text-sm text-[#262522] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
            />
            <label className="sr-only" htmlFor="leftover-portions">
              Portions remaining
            </label>
            <select
              id="leftover-portions"
              value={portionsInput}
              onChange={(e) =>
                setPortionsInput(Number(e.target.value) as 1 | 2 | 3 | 4)
              }
              className="min-h-[44px] shrink-0 rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-2.5 text-sm font-medium text-[#262522] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
            >
              <option value={1}>1 portion</option>
              <option value={2}>2 portions</option>
              <option value={3}>3 portions</option>
              <option value={4}>4 portions</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={!dishInput.trim()}
            className="min-h-[44px] rounded-xl bg-[#5E7563] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45 sm:col-span-2"
          >
            Add
          </button>
        </form>

        {/* Leftovers list */}
        {state.cookedLeftovers.length === 0 ? (
          <div className="mt-4 rounded-xl bg-[#FAF7F2] px-4 py-3 text-sm text-[#5B574F]">
            No cooked leftovers logged right now.
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-[#EFE9DF]">
            {state.cookedLeftovers.map((item) => {
              const days = daysSinceDate(item.madeOn);
              const isEatSoon = days >= state.eatSoonThresholdDays;
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-[#262522]">
                        {item.dishName}
                      </span>
                      {isEatSoon && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#F3E5CF] px-2 py-0.5 text-xs font-semibold text-[#5C431E]">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          Eat soon
                        </span>
                      )}
                      {typeof item.plannedSlotIndex === 'number' && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#E6EDE7] px-2 py-0.5 text-xs font-semibold text-[#2F4234]">
                          Planned for Dinner {item.plannedSlotIndex + 1}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[#5B574F]">
                      {renderLeftoverAge(item)} · Made {item.madeOn}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onAssignLeftoverToSlot && plannedDinnerCount > 0 && (
                      <select
                        value={
                          typeof item.plannedSlotIndex === 'number'
                            ? String(item.plannedSlotIndex)
                            : ''
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          onAssignLeftoverToSlot(
                            item.id,
                            val === '' ? null : Number(val)
                          );
                        }}
                        aria-label={`Assign ${item.dishName} leftover to a dinner`}
                        className="min-h-[36px] rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none"
                      >
                        <option value="">Fridge only</option>
                        {Array.from({ length: plannedDinnerCount }, (_, idx) => (
                          <option key={idx} value={String(idx)}>
                            Use on Dinner {idx + 1}
                          </option>
                        ))}
                      </select>
                    )}
                    <div
                      className="inline-flex items-center rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-0.5"
                      role="group"
                      aria-label={`Portions remaining for ${item.dishName}`}
                    >
                      {([1, 2, 3, 4] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => onUpdateLeftoverPortions(item.id, p)}
                          className={`min-h-[34px] min-w-[32px] rounded-lg px-2 text-xs font-semibold tabular-nums transition-colors ${
                            item.portions === p
                              ? 'bg-[#5E7563] text-white'
                              : 'text-[#5B574F] hover:text-[#262522]'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveLeftover(item.id)}
                      aria-label={`Delete ${item.dishName}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFE9DF] text-[#5B574F] transition-colors hover:bg-[#E6DFD3] hover:text-[#262522]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
          </div>
        )}
      </section>

      {/* Food On Hand */}
      <section aria-labelledby="food-on-hand-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1
              id="food-on-hand-heading"
              className="font-display text-xl font-semibold text-[#262522]"
            >
              Food in Your Kitchen
            </h1>
            <p className="text-xs text-[#5B574F] tabular-nums">
              {onHandFood.length} food{' '}
              {onHandFood.length === 1 ? 'item' : 'items'} on hand · {useSoonCount}{' '}
              Use soon · Tap &ldquo;Ran out&rdquo; to send directly to Shop List
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B574F]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search food on hand..."
                aria-label="Search food on hand"
                className="min-h-[44px] w-full rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] pl-9 pr-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
              />
            </div>
            {(state.shoppingList?.length ?? 0) > 0 && (
              <button
                type="button"
                onClick={onOpenShoppingList}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#E6EDE7] px-3.5 text-xs font-semibold text-[#2F4234] transition-colors hover:bg-[#D7E3D9] whitespace-nowrap"
              >
                <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Shop List</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Food Aisle Filter Buttons */}
        <div
          className="flex gap-1.5 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Filter food by aisle"
        >
          {(['All', ...FOOD_AISLES] as const).map((aisle) => (
            <button
              key={aisle}
              type="button"
              role="tab"
              aria-selected={selectedAisle === aisle}
              onClick={() => setSelectedAisle(aisle)}
              className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedAisle === aisle
                  ? 'bg-[#5E7563] text-white'
                  : 'bg-[#EFE9DF] text-[#5B574F] hover:text-[#262522]'
              }`}
            >
              {aisle}
            </button>
          ))}
        </div>

        {/* Food On Hand Cards */}
        {onHandFood.length === 0 ? (
          <div className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-6 text-center shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
            <p className="font-display text-base font-semibold text-[#262522]">
              No food items marked on hand yet
            </p>
            <p className="mt-1 text-sm text-[#5B574F]">
              Open &ldquo;+ Add / Browse Food Staples&rdquo; below to mark ingredients currently in your kitchen.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {FOOD_AISLES.map((aisle) => {
              const list = onHandByAisle[aisle];
              if (list.length === 0) return null;

              return (
                <div
                  key={aisle}
                  className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
                >
                  <div className="flex items-center justify-between border-b border-[#E6DFD3] bg-[#EFE9DF] px-4 py-2.5">
                    <h3 className="text-sm font-semibold text-[#262522]">
                      {aisle}
                    </h3>
                    <span className="text-xs font-medium text-[#5B574F] tabular-nums">
                      {list.length} on hand
                    </span>
                  </div>

                  <ul className="divide-y divide-[#EFE9DF]">
                    {list.map((staple) => {
                      const entry = state.pantry[staple.id];
                      const stockUpDeal = staple.isCustom
                        ? null
                        : getStockUpDeal(staple, entry, activeDeals);
                      const isConfirmingDelete = confirmDeleteId === staple.id;
                      const isEditing = editingId === staple.id;

                      return (
                        <li key={staple.id} className="px-4 py-3 space-y-2.5">
                          {isEditing ? (
                            <div className="space-y-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3">
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  aria-label="Edit food item name"
                                  className="min-h-[38px] rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-sm text-[#262522] focus:border-[#5E7563] focus:outline-none"
                                />
                                <select
                                  value={editAisle}
                                  onChange={(e) =>
                                    setEditAisle(e.target.value as Aisle)
                                  }
                                  aria-label="Edit food item aisle"
                                  className="min-h-[38px] rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none"
                                >
                                  {FOOD_AISLES.map((a) => (
                                    <option key={a} value={a}>
                                      {a}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  value={editSize}
                                  onChange={(e) => setEditSize(e.target.value)}
                                  placeholder="Package size"
                                  aria-label="Edit food item size"
                                  className="min-h-[38px] rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-xs text-[#262522] focus:border-[#5E7563] focus:outline-none"
                                />
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="min-h-[34px] rounded-lg bg-[#EFE9DF] px-3 text-xs font-semibold text-[#5B574F]"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => saveEdit(staple.id)}
                                  disabled={!editName.trim()}
                                  className="min-h-[34px] rounded-lg bg-[#5E7563] px-3 text-xs font-semibold text-white disabled:opacity-45"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-medium text-[#262522]">
                                    {staple.name}
                                  </span>
                                  {staple.isCustom && (
                                    <span className="text-[11px] font-medium text-[#5B574F]">
                                      · Custom
                                    </span>
                                  )}
                                  {entry?.fromLastWeek && (
                                    <span className="rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[11px] font-semibold text-[#2F4234]">
                                      From last week
                                    </span>
                                  )}
                                  {stockUpDeal && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[11px] font-semibold text-[#2F4234]">
                                      <Tag className="h-3 w-3" aria-hidden="true" />
                                      <span>
                                        Stock-up deal! ($
                                        {stockUpDeal.salePrice.toFixed(2)}{' '}
                                        {stockUpDeal.banner})
                                      </span>
                                    </span>
                                  )}
                                </div>
                                <p className="mt-0.5 text-xs text-[#5B574F]">
                                  {staple.packageSize}
                                </p>
                              </div>

                              <div className="flex flex-wrap shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onToggleUseSoon(staple.id)}
                                  aria-pressed={Boolean(entry?.useSoon)}
                                  className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                                    entry?.useSoon
                                      ? 'bg-[#F3E5CF] text-[#5C431E]'
                                      : 'border border-[#E6DFD3] bg-[#FAF7F2] text-[#5B574F] hover:bg-[#EFE9DF]'
                                  }`}
                                >
                                  <Utensils className="h-3 w-3" aria-hidden="true" />
                                  <span>Use soon</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteId(null);
                                    onRanOut(staple);
                                  }}
                                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#EFE9DF] px-3 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#E6DFD3] whitespace-nowrap"
                                >
                                  <span>Ran out</span>
                                </button>

                                {staple.isCustom && (
                                  <button
                                    type="button"
                                    onClick={() => startEditing(staple)}
                                    aria-label={`Edit ${staple.name}`}
                                    className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-[#5B574F] transition-colors hover:bg-[#EFE9DF] hover:text-[#262522]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDeleteId(
                                      isConfirmingDelete ? null : staple.id
                                    )
                                  }
                                  aria-expanded={isConfirmingDelete}
                                  aria-label={`Delete options for ${staple.name}`}
                                  className="flex h-[38px] w-[38px] items-center justify-center rounded-xl bg-[#EFE9DF] text-[#5B574F] transition-colors hover:bg-[#E6DFD3] hover:text-[#262522]"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          )}

                          {isConfirmingDelete && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 py-2 text-xs">
                              <span className="font-medium text-[#5B574F]">
                                Remove {staple.name}?
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteId(null);
                                    onRanOut(staple);
                                  }}
                                  className="min-h-[32px] rounded-lg bg-[#5E7563] px-2.5 font-semibold text-white hover:bg-[#4B5F50]"
                                >
                                  Ran out → Move to Shopping List
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteId(null);
                                    if (staple.isCustom) {
                                      onRemoveCustomStaple(staple.id);
                                    } else {
                                      onHideStarterStaple(staple.id);
                                    }
                                  }}
                                  className="min-h-[32px] rounded-lg bg-[#F3E5CF] px-2.5 font-semibold text-[#5C431E] hover:bg-[#E6DFD3]"
                                >
                                  {staple.isCustom
                                    ? 'Delete item'
                                    : 'Remove from my catalog'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  aria-label="Cancel remove"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFE9DF] text-[#5B574F]"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Collapsible "+ Add / Browse Food Staples" Drawer */}
      <section className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <button
          type="button"
          onClick={() => setBrowseOpen((prev) => !prev)}
          aria-expanded={browseOpen}
          className="flex w-full items-center justify-between gap-3 bg-[#EFE9DF]/70 px-4 py-3.5 text-left transition-colors hover:bg-[#EFE9DF]"
        >
          <div>
            <p className="font-display text-base font-semibold text-[#262522]">
              + Add / Browse Food Staples
            </p>
            <p className="text-xs text-[#5B574F]">
              Add your own food item or mark {notOnHandFood.length} more pantry staples as on hand.
            </p>
          </div>
          {browseOpen ? (
            <ChevronUp className="h-5 w-5 shrink-0 text-[#5E7563]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 shrink-0 text-[#5E7563]" aria-hidden="true" />
          )}
        </button>

        {browseOpen && (
          <div className="space-y-5 border-t border-[#E6DFD3] p-4 sm:p-5">
            {/* Add Custom Food Form */}
            <form
              onSubmit={handleAddCustomFoodSubmit}
              className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3.5 sm:grid-cols-12"
            >
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Add custom food item (e.g. Olive Oil, Oats)"
                aria-label="Custom food item name"
                className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-4"
              />
              <select
                value={customAisle}
                onChange={(e) => setCustomAisle(e.target.value as Aisle)}
                aria-label="Custom food item aisle"
                className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm font-medium text-[#262522] focus:border-[#5E7563] focus:outline-none sm:col-span-3"
              >
                {FOOD_AISLES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={customSize}
                onChange={(e) => setCustomSize(e.target.value)}
                placeholder="Size (optional, e.g. 1 L)"
                aria-label="Custom food item size"
                className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-3"
              />
              <div className="flex items-center justify-between gap-2 sm:col-span-2">
                <label className="inline-flex items-center gap-1 text-xs font-medium text-[#5B574F]">
                  <input
                    type="checkbox"
                    checked={customUseSoon}
                    onChange={(e) => setCustomUseSoon(e.target.checked)}
                    className="h-4 w-4 accent-[#5E7563]"
                  />
                  <span>Use soon</span>
                </label>
                <button
                  type="submit"
                  disabled={!customName.trim()}
                  className="min-h-[40px] rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
                >
                  Save
                </button>
              </div>
            </form>

            {/* Browse Food Catalog Not Currently On Hand */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#262522]">
                  Food Staples Not Currently On Hand ({notOnHandFood.length})
                </h3>
                <input
                  type="search"
                  value={browseSearch}
                  onChange={(e) => setBrowseSearch(e.target.value)}
                  placeholder="Filter catalog..."
                  aria-label="Filter food staples catalog"
                  className="min-h-[38px] w-full sm:w-52 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 text-xs text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>

              {notOnHandFood.length === 0 ? (
                <p className="rounded-xl bg-[#FAF7F2] px-4 py-3 text-xs text-[#5B574F]">
                  {browseSearch.trim()
                    ? 'No matching food staples found.'
                    : 'Every food staple in your catalog is currently on hand!'}
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {notOnHandFood.map((staple) => {
                    const inShopList = shoppingListStapleIds.has(staple.id);
                    return (
                      <li
                        key={staple.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#262522] truncate">
                            {staple.name}
                          </p>
                          <p className="text-[11px] text-[#5B574F]">
                            {staple.aisle} · {staple.packageSize}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onToggleHaveIt(staple.id)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#5E7563] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50]"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Have it</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleShoppingStaple(staple)}
                            aria-pressed={inShopList}
                            className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                              inShopList
                                ? 'bg-[#E6EDE7] text-[#2F4234]'
                                : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#262522] hover:bg-[#EFE9DF]'
                            }`}
                          >
                            <span>{inShopList ? 'In list' : '+ Buy'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              staple.isCustom
                                ? onRemoveCustomStaple(staple.id)
                                : onHideStarterStaple(staple.id)
                            }
                            aria-label={`Remove ${staple.name} from catalog`}
                            className="flex h-[34px] w-[34px] items-center justify-center rounded-lg bg-[#EFE9DF] text-[#5B574F] hover:bg-[#E6DFD3] hover:text-[#262522]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Restore removed catalog items link */}
      {hiddenFoodCount > 0 && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => onRestoreHiddenStaples(FOOD_AISLES)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#5B574F] underline decoration-[#E6DFD3] underline-offset-4 transition-colors hover:text-[#262522]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Restore removed items ({hiddenFoodCount})</span>
          </button>
        </div>
      )}
    </div>
  );
};
