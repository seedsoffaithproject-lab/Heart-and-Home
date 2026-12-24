import {
  ArrowRight,
  BellRing,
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
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { Aisle, AppState, RestockCycle, Staple } from '../types';
import {
  getActiveDeals,
  getDaysUntilRestock,
  getEffectiveRestockCycle,
  getStockUpDeal,
  getVisibleStaples,
  HOUSEHOLD_AISLES,
  isHouseholdAisle,
  isRestockDueWithinDays,
  RESTOCK_CYCLE_OPTIONS,
  STAPLES,
} from '../utils/planner';

interface SuppliesScreenProps {
  state: AppState;
  onToggleHaveIt: (stapleId: string) => void;
  onChangeRestockCycle: (stapleId: string, cycle: RestockCycle) => void;
  onToggleAutoQueueDueRestocks: () => void;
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
}

export const SuppliesScreen: React.FC<SuppliesScreenProps> = ({
  state,
  onToggleHaveIt,
  onChangeRestockCycle,
  onToggleAutoQueueDueRestocks,
  onRanOut,
  onHideStarterStaple,
  onRestoreHiddenStaples,
  onToggleShoppingStaple,
  onOpenShoppingList,
  onAddCustomStaple,
  onUpdateCustomStaple,
  onRemoveCustomStaple,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAisle, setSelectedAisle] = useState<Aisle | 'All'>('All');
  const [browseOpen, setBrowseOpen] = useState(false);
  const [browseSearch, setBrowseSearch] = useState('');

  const [customName, setCustomName] = useState('');
  const [customAisle, setCustomAisle] = useState<Aisle>('Cleaning & Laundry');
  const [customSize, setCustomSize] = useState('');
  const [customCycle, setCustomCycle] = useState<RestockCycle>('monthly');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAisle, setEditAisle] = useState<Aisle>('Cleaning & Laundry');
  const [editSize, setEditSize] = useState('');
  const [editCycle, setEditCycle] = useState<RestockCycle>('monthly');

  const activeDeals = useMemo(() => getActiveDeals(state), [state]);

  const visibleSupplies = useMemo(
    () =>
      getVisibleStaples(state).filter((s) => isHouseholdAisle(s.aisle)),
    [state]
  );

  const onHandSupplies = useMemo(
    () => visibleSupplies.filter((s) => Boolean(state.pantry[s.id]?.haveIt)),
    [visibleSupplies, state.pantry]
  );

  const notOnHandSupplies = useMemo(() => {
    const q = browseSearch.trim().toLowerCase();
    return visibleSupplies.filter((s) => {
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
  }, [visibleSupplies, state.pantry, browseSearch]);

  const hiddenSupplyCount = useMemo(() => {
    const hiddenSet = new Set(state.hiddenStapleIds ?? []);
    return STAPLES.filter(
      (s) => isHouseholdAisle(s.aisle) && hiddenSet.has(s.id)
    ).length;
  }, [state.hiddenStapleIds]);

  const dueRestockCount = useMemo(
    () =>
      onHandSupplies.filter((s) =>
        isRestockDueWithinDays(s, state.pantry[s.id], 3)
      ).length,
    [onHandSupplies, state.pantry]
  );

  const shoppingListStapleIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of state.shoppingList ?? []) {
      if (item.stapleId) ids.add(item.stapleId);
    }
    return ids;
  }, [state.shoppingList]);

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
    for (const staple of onHandSupplies) {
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
    for (const aisle of HOUSEHOLD_AISLES) {
      groups[aisle].sort((a, b) => a.name.localeCompare(b.name));
    }
    return groups;
  }, [onHandSupplies, searchQuery, selectedAisle]);

  const handleAddCustomSupplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) return;
    onAddCustomStaple(
      trimmed,
      customAisle,
      customSize.trim() || '1 pack',
      false,
      customCycle
    );
    setCustomName('');
    setCustomSize('');
    setCustomCycle('monthly');
  };

  const startEditing = (staple: Staple) => {
    const entry = state.pantry[staple.id];
    setEditingId(staple.id);
    setEditName(staple.name);
    setEditAisle(staple.aisle);
    setEditSize(staple.packageSize);
    setEditCycle(getEffectiveRestockCycle(staple, entry));
    setConfirmDeleteId(null);
  };

  const saveEdit = (stapleId: string) => {
    const trimmed = editName.trim();
    if (!trimmed) return;
    onUpdateCustomStaple(stapleId, {
      name: trimmed,
      aisle: editAisle,
      packageSize: editSize.trim() || '1 pack',
      restockCycle: editCycle,
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      {/* Supplies Header */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-xl font-semibold text-[#262522]">
              Household Supplies on Hand
            </h1>
            <p className="text-xs text-[#5B574F] tabular-nums">
              {onHandSupplies.length}{' '}
              {onHandSupplies.length === 1 ? 'supply' : 'supplies'} stocked ·{' '}
              {dueRestockCount} due within 3 days · All non-food items include 13% ON HST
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
                placeholder="Search cleaning, paper, toiletries..."
                aria-label="Search supplies on hand"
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

        {/* Restock Cycle Tracker Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] px-4 py-3 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
          <div className="flex items-center gap-2">
            <BellRing className="h-4 w-4 shrink-0 text-[#5E7563]" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-[#262522]">
                Restock Cycle Tracker ({dueRestockCount} due within 3 days)
              </p>
              <p className="text-[11px] text-[#5B574F]">
                Monthly &amp; 6-week supplies on sale show a sage Stock-up deal! badge.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleAutoQueueDueRestocks}
            aria-pressed={state.autoQueueDueRestocks}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              state.autoQueueDueRestocks
                ? 'bg-[#5E7563] text-white hover:bg-[#4B5F50]'
                : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
            }`}
          >
            {state.autoQueueDueRestocks && (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              Auto-queue due items: {state.autoQueueDueRestocks ? 'On' : 'Off'}
            </span>
          </button>
        </div>

        {/* Supplies Aisle Filter Buttons */}
        <div
          className="flex gap-1.5 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Filter supplies by aisle"
        >
          {(['All', ...HOUSEHOLD_AISLES] as const).map((aisle) => (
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

        {/* Supplies On Hand Cards */}
        {onHandSupplies.length === 0 ? (
          <div className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-6 text-center shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
            <p className="font-display text-base font-semibold text-[#262522]">
              No household supplies marked on hand yet
            </p>
            <p className="mt-1 text-sm text-[#5B574F]">
              Open &ldquo;+ Add / Browse Supplies&rdquo; below to add cleaning products, paper goods, or toiletries you have at home.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {HOUSEHOLD_AISLES.map((aisle) => {
              const list = onHandByAisle[aisle];
              if (list.length === 0) return null;

              return (
                <div
                  key={aisle}
                  className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
                >
                  <div className="flex items-center justify-between border-b border-[#E6DFD3] bg-[#EFE9DF] px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold text-[#262522]">
                        {aisle}
                      </h2>
                      <span className="rounded-md bg-[#FFFFFF] px-1.5 py-0.5 text-[10px] font-semibold text-[#5B574F]">
                        +13% HST
                      </span>
                    </div>
                    <span className="text-xs font-medium text-[#5B574F] tabular-nums">
                      {list.length} on hand
                    </span>
                  </div>

                  <ul className="divide-y divide-[#EFE9DF]">
                    {list.map((staple) => {
                      const entry = state.pantry[staple.id];
                      const cycle = getEffectiveRestockCycle(staple, entry);
                      const daysLeft = getDaysUntilRestock(staple, entry);
                      const isDue = isRestockDueWithinDays(staple, entry, 3);
                      const stockUpDeal = staple.isCustom
                        ? null
                        : getStockUpDeal(staple, entry, activeDeals);
                      const isConfirmingDelete = confirmDeleteId === staple.id;
                      const isEditing = editingId === staple.id;

                      return (
                        <li
                          key={staple.id}
                          className={`space-y-2.5 px-4 py-3 ${
                            isDue
                              ? 'border-l-4 border-l-[#B67B33] bg-[#FAF7F2]'
                              : ''
                          }`}
                        >
                          {isEditing ? (
                            <div className="space-y-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3">
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  aria-label="Edit supply item name"
                                  className="min-h-[38px] rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-sm text-[#262522] focus:border-[#5E7563] focus:outline-none"
                                />
                                <select
                                  value={editAisle}
                                  onChange={(e) =>
                                    setEditAisle(e.target.value as Aisle)
                                  }
                                  aria-label="Edit supply item aisle"
                                  className="min-h-[38px] rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none"
                                >
                                  {HOUSEHOLD_AISLES.map((a) => (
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
                                  aria-label="Edit supply item size"
                                  className="min-h-[38px] rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-xs text-[#262522] focus:border-[#5E7563] focus:outline-none"
                                />
                                <select
                                  value={editCycle}
                                  onChange={(e) =>
                                    setEditCycle(e.target.value as RestockCycle)
                                  }
                                  aria-label="Edit restock timer"
                                  className="min-h-[38px] rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none"
                                >
                                  {RESTOCK_CYCLE_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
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
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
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
                                  {isDue && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-[#F3E5CF] px-1.5 py-0.5 text-[11px] font-semibold text-[#5C431E]">
                                      <Clock className="h-3 w-3" aria-hidden="true" />
                                      <span>
                                        Due to restock
                                        {typeof daysLeft === 'number' && daysLeft > 0
                                          ? ` (${daysLeft}d)`
                                          : ''}
                                      </span>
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

                                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B574F]">
                                  <span>{staple.packageSize}</span>
                                  <label className="inline-flex items-center gap-1">
                                    <span className="text-[11px]">Timer:</span>
                                    <select
                                      value={cycle}
                                      onChange={(e) =>
                                        onChangeRestockCycle(
                                          staple.id,
                                          e.target.value as RestockCycle
                                        )
                                      }
                                      aria-label={`Restock timer for ${staple.name}`}
                                      className="rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-1.5 py-0.5 text-[11px] font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none"
                                    >
                                      {RESTOCK_CYCLE_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                          {opt.shortLabel}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  {typeof daysLeft === 'number' && !isDue && (
                                    <span className="text-[11px] text-[#5B574F] tabular-nums">
                                      · ~{daysLeft}d left
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteId(null);
                                    onRanOut(staple);
                                  }}
                                  className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                                    isDue
                                      ? 'bg-[#5E7563] text-white hover:bg-[#4B5F50]'
                                      : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
                                  }`}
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

      {/* Collapsible "+ Add / Browse Supplies" Drawer */}
      <section className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <button
          type="button"
          onClick={() => setBrowseOpen((prev) => !prev)}
          aria-expanded={browseOpen}
          className="flex w-full items-center justify-between gap-3 bg-[#EFE9DF]/70 px-4 py-3.5 text-left transition-colors hover:bg-[#EFE9DF]"
        >
          <div>
            <p className="font-display text-base font-semibold text-[#262522]">
              + Add / Browse Supplies
            </p>
            <p className="text-xs text-[#5B574F]">
              Add a custom household item or mark {notOnHandSupplies.length} more supplies as on hand.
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
            {/* Add Custom Supply Form */}
            <form
              onSubmit={handleAddCustomSupplySubmit}
              className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3.5 sm:grid-cols-12"
            >
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Add supply (e.g. Dryer Sheets, Cat Litter)"
                aria-label="Custom supply item name"
                className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-4"
              />
              <select
                value={customAisle}
                onChange={(e) => setCustomAisle(e.target.value as Aisle)}
                aria-label="Custom supply aisle"
                className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm font-medium text-[#262522] focus:border-[#5E7563] focus:outline-none sm:col-span-3"
              >
                {HOUSEHOLD_AISLES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={customSize}
                onChange={(e) => setCustomSize(e.target.value)}
                placeholder="Size (optional, e.g. 120 ct)"
                aria-label="Custom supply size"
                className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-2"
              />
              <select
                value={customCycle}
                onChange={(e) => setCustomCycle(e.target.value as RestockCycle)}
                aria-label="Custom supply restock timer"
                className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none sm:col-span-2"
              >
                {RESTOCK_CYCLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.shortLabel}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!customName.trim()}
                className="min-h-[42px] rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45 sm:col-span-1"
              >
                Save
              </button>
            </form>

            {/* Browse Supplies Catalog Not Currently On Hand */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#262522]">
                  Supplies Not Currently On Hand ({notOnHandSupplies.length})
                </h3>
                <input
                  type="search"
                  value={browseSearch}
                  onChange={(e) => setBrowseSearch(e.target.value)}
                  placeholder="Filter supplies catalog..."
                  aria-label="Filter supplies catalog"
                  className="min-h-[38px] w-full sm:w-52 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 text-xs text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>

              {notOnHandSupplies.length === 0 ? (
                <p className="rounded-xl bg-[#FAF7F2] px-4 py-3 text-xs text-[#5B574F]">
                  {browseSearch.trim()
                    ? 'No matching household supplies found.'
                    : 'Every household supply in your catalog is currently on hand!'}
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {notOnHandSupplies.map((staple) => {
                    const inShopList = shoppingListStapleIds.has(staple.id);
                    const cycleOpt = RESTOCK_CYCLE_OPTIONS.find(
                      (o) => o.value === (staple.restockCycle ?? 'monthly')
                    );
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
                            {cycleOpt ? ` · ${cycleOpt.shortLabel}` : ''}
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

      {/* Restore removed catalog supplies link */}
      {hiddenSupplyCount > 0 && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => onRestoreHiddenStaples(HOUSEHOLD_AISLES)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#5B574F] underline decoration-[#E6DFD3] underline-offset-4 transition-colors hover:text-[#262522]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Restore removed items ({hiddenSupplyCount})</span>
          </button>
        </div>
      )}
    </div>
  );
};
