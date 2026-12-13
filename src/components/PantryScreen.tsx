import {
  ArrowRight,
  Check,
  Clock,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Utensils,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { Aisle, AppState, CookedLeftover, Staple } from '../types';
import { AISLE_ORDER, RECIPES, STAPLES } from '../utils/planner';
import { daysSinceDate, getTodayDateInput } from '../utils/storage';

interface PantryScreenProps {
  state: AppState;
  lastWeekDishSuggestions: string[];
  onToggleHaveIt: (stapleId: string) => void;
  onToggleUseSoon: (stapleId: string) => void;
  onToggleShoppingStaple: (staple: Staple) => void;
  onOpenShoppingList: () => void;
  onAddCustomStaple: (
    name: string,
    aisle: Aisle,
    packageSize: string,
    useSoon: boolean
  ) => void;
  onRemoveCustomStaple: (id: string) => void;
  onAddLeftover: (dishName: string, portions: 1 | 2 | 3 | 4, madeOn: string) => void;
  onUpdateLeftoverPortions: (id: string, portions: 1 | 2 | 3 | 4) => void;
  onRemoveLeftover: (id: string) => void;
  onChangeEatSoonThreshold: (days: 3 | 4) => void;
}

export const PantryScreen: React.FC<PantryScreenProps> = ({
  state,
  lastWeekDishSuggestions,
  onToggleHaveIt,
  onToggleUseSoon,
  onToggleShoppingStaple,
  onOpenShoppingList,
  onAddCustomStaple,
  onRemoveCustomStaple,
  onAddLeftover,
  onUpdateLeftoverPortions,
  onRemoveLeftover,
  onChangeEatSoonThreshold,
}) => {
  const [dishInput, setDishInput] = useState('');
  const [portionsInput, setPortionsInput] = useState<1 | 2 | 3 | 4>(2);
  const [madeOnInput, setMadeOnInput] = useState(getTodayDateInput);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAisle, setSelectedAisle] = useState<Aisle | 'All'>('All');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customAisle, setCustomAisle] = useState<Aisle>('Dry Goods');
  const [customSize, setCustomSize] = useState('');
  const [customUseSoon, setCustomUseSoon] = useState(false);

  const quickAddChips = useMemo(() => {
    const base =
      lastWeekDishSuggestions.length > 0
        ? lastWeekDishSuggestions
        : RECIPES.slice(0, 4).map((r) => r.title);
    return base.slice(0, 4);
  }, [lastWeekDishSuggestions]);

  const handleAddCustomLeftover = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = dishInput.trim();
    if (!trimmed) return;
    onAddLeftover(trimmed, portionsInput, madeOnInput || getTodayDateInput());
    setDishInput('');
  };

  const handleQuickAddLeftover = (title: string) => {
    onAddLeftover(title, 2, getTodayDateInput());
  };

  const allStaples = useMemo(
    () => [...(state.customStaples ?? []), ...STAPLES],
    [state.customStaples]
  );

  const handleAddCustomStapleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) return;
    onAddCustomStaple(
      trimmed,
      customAisle,
      customSize.trim() || '1 item',
      customUseSoon
    );
    setCustomName('');
    setCustomSize('');
    setCustomUseSoon(false);
    setShowCustomForm(false);
  };

  const haveCount = useMemo(
    () => allStaples.filter((s) => state.pantry[s.id]?.haveIt).length,
    [allStaples, state.pantry]
  );

  const useSoonCount = useMemo(
    () =>
      allStaples.filter(
        (s) => state.pantry[s.id]?.haveIt && state.pantry[s.id]?.useSoon
      ).length,
    [allStaples, state.pantry]
  );

  const shoppingListIds = useMemo(
    () => new Set((state.shoppingList ?? []).map((item) => item.id)),
    [state.shoppingList]
  );

  const filteredByAisle = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const groups: Record<Aisle, typeof allStaples> = {
      Produce: [],
      Meat: [],
      Dairy: [],
      'Dry Goods': [],
      Frozen: [],
    };
    for (const staple of allStaples) {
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
    return groups;
  }, [allStaples, searchQuery, selectedAisle]);

  const renderLeftoverAge = (item: CookedLeftover) => {
    const days = daysSinceDate(item.madeOn);
    if (days === 0) return 'Made today';
    if (days === 1) return 'Made yesterday';
    return `Made ${days} days ago`;
  };

  return (
    <div className="space-y-6">
      {/* Cooked Leftovers Shelf */}
      <section
        aria-labelledby="leftovers-heading"
        className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="leftovers-heading"
              className="font-display text-lg font-semibold text-[#262522]"
            >
              Cooked Leftovers Shelf
            </h2>
            <p className="text-xs text-[#5B574F]">
              Log fridge containers so nothing gets forgotten at the back.
            </p>
          </div>

          <div
            className="inline-flex items-center rounded-xl bg-[#EFE9DF] p-1"
            role="group"
            aria-label="Eat soon reminder threshold"
          >
            <span className="px-2 text-xs font-medium text-[#5B574F]">
              Eat soon:
            </span>
            <button
              type="button"
              onClick={() => onChangeEatSoonThreshold(3)}
              className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                state.eatSoonThresholdDays === 3
                  ? 'bg-[#FFFFFF] text-[#262522] shadow-xs'
                  : 'text-[#5B574F] hover:text-[#262522]'
              }`}
            >
              3 days
            </button>
            <button
              type="button"
              onClick={() => onChangeEatSoonThreshold(4)}
              className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                state.eatSoonThresholdDays === 4
                  ? 'bg-[#FFFFFF] text-[#262522] shadow-xs'
                  : 'text-[#5B574F] hover:text-[#262522]'
              }`}
            >
              4 days
            </button>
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
                onClick={() => handleQuickAddLeftover(title)}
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
                    </div>
                    <p className="mt-0.5 text-xs text-[#5B574F]">
                      {renderLeftoverAge(item)} · Made {item.madeOn}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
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
                      aria-label={`Remove ${item.dishName}`}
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
      </section>

      {/* Pantry Staples Checklist */}
      <section aria-labelledby="staples-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="staples-heading"
              className="font-display text-lg font-semibold text-[#262522]"
            >
              Kitchen Staples Checklist
            </h2>
            <p className="text-xs text-[#5B574F] tabular-nums">
              {haveCount} of {allStaples.length} in kitchen · {useSoonCount} flagged Use soon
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
                placeholder="Find a staple..."
                aria-label="Filter kitchen staples"
                className="min-h-[44px] w-full rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] pl-9 pr-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowCustomForm((prev) => !prev)}
              aria-expanded={showCustomForm}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add custom item</span>
            </button>
          </div>
        </div>

        {state.shoppingList.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6DFD3] bg-[#E6EDE7] px-4 py-2.5">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#2F4234]">
              <ShoppingCart className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {state.shoppingList.length}{' '}
                {state.shoppingList.length === 1 ? 'item' : 'items'} in your
                Shopping List
              </span>
            </p>
            <button
              type="button"
              onClick={onOpenShoppingList}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#FFFFFF] px-3 text-xs font-semibold text-[#2F4234] transition-colors hover:bg-[#FAF7F2]"
            >
              <span>Open Shopping List</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {showCustomForm && (
          <form
            onSubmit={handleAddCustomStapleSubmit}
            className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)] sm:grid-cols-12"
          >
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Item name (e.g. Olive Oil, Fresh Cilantro)"
              aria-label="Custom pantry item name"
              className="min-h-[44px] rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3.5 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none sm:col-span-4"
            />
            <select
              value={customAisle}
              onChange={(e) => setCustomAisle(e.target.value as Aisle)}
              aria-label="Custom pantry item aisle"
              className="min-h-[44px] rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3 text-sm font-medium text-[#262522] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none sm:col-span-3"
            >
              {AISLE_ORDER.map((a) => (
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
              aria-label="Custom pantry item size"
              className="min-h-[44px] rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3.5 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none sm:col-span-3"
            />
            <div className="flex items-center justify-between gap-2 sm:col-span-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B574F]">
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
                className="min-h-[42px] rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
              >
                Save
              </button>
            </div>
          </form>
        )}

        {/* Aisle filter buttons */}
        <div
          className="flex gap-1.5 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Filter staples by aisle"
        >
          {(['All', ...AISLE_ORDER] as const).map((aisle) => (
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

        {/* Aisle Groups */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {AISLE_ORDER.map((aisle) => {
            const list = filteredByAisle[aisle];
            if (list.length === 0) return null;

            const aisleHave = list.filter(
              (item) => state.pantry[item.id]?.haveIt
            ).length;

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
                    {aisleHave} / {list.length} have
                  </span>
                </div>

                <ul className="divide-y divide-[#EFE9DF]">
                  {list.map((staple) => {
                    const entry = state.pantry[staple.id] ?? {
                      haveIt: false,
                      useSoon: false,
                      fromLastWeek: false,
                    };
                    const inShoppingList = shoppingListIds.has(
                      `pantry:${staple.id}`
                    );

                    return (
                      <li
                        key={staple.id}
                        className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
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
                            {entry.fromLastWeek && entry.haveIt && (
                              <span className="rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[11px] font-semibold text-[#2F4234]">
                                From last week
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#5B574F]">
                            {staple.packageSize}
                          </p>
                        </div>

                        <div className="flex flex-wrap shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onToggleHaveIt(staple.id)}
                            aria-pressed={entry.haveIt}
                            className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                              entry.haveIt
                                ? 'bg-[#5E7563] text-white hover:bg-[#4B5F50]'
                                : 'bg-[#EFE9DF] text-[#5B574F] hover:bg-[#E6DFD3] hover:text-[#262522]'
                            }`}
                          >
                            {entry.haveIt && (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>Have it</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleUseSoon(staple.id)}
                            aria-pressed={entry.useSoon}
                            className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                              entry.useSoon
                                ? 'bg-[#F3E5CF] text-[#5C431E]'
                                : 'bg-[#FAF7F2] border border-[#E6DFD3] text-[#5B574F] hover:bg-[#EFE9DF]'
                            }`}
                          >
                            <Utensils className="h-3 w-3" aria-hidden="true" />
                            <span>Use soon</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleShoppingStaple(staple)}
                            aria-pressed={inShoppingList}
                            className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                              inShoppingList
                                ? 'border border-[#5E7563] bg-[#E6EDE7] text-[#2F4234]'
                                : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#262522] hover:bg-[#EFE9DF]'
                            }`}
                          >
                            {inShoppingList ? (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ShoppingCart
                                className="h-3.5 w-3.5 text-[#5E7563]"
                                aria-hidden="true"
                              />
                            )}
                            <span>{inShoppingList ? 'In list' : 'Buy'}</span>
                          </button>

                          {staple.isCustom && (
                            <button
                              type="button"
                              onClick={() => onRemoveCustomStaple(staple.id)}
                              aria-label={`Remove ${staple.name}`}
                              className="flex h-[40px] w-[40px] items-center justify-center rounded-xl bg-[#EFE9DF] text-[#5B574F] transition-colors hover:bg-[#E6DFD3] hover:text-[#262522]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
