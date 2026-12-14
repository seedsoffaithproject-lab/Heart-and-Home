import {
  Check,
  Minus,
  Package,
  Plus,
  ShoppingCart,
  Store,
  Tag,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type {
  Aisle,
  AppState,
  Deal,
  ManualShoppingItem,
  StoreBanner,
  TabId,
} from '../types';
import {
  AISLE_ORDER,
  getActiveDeals,
  getDealsForStaple,
  getRegularPriceEstimate,
  isHouseholdAisle,
  ONTARIO_HST_RATE,
} from '../utils/planner';
import { ALL_BANNERS } from '../utils/storage';

interface ShoppingListScreenProps {
  state: AppState;
  onToggleCheckedItem: (id: string) => void;
  onUpdateQuantity: (id: string, delta: number) => void;
  onUpdateItemStore: (
    id: string,
    storeBanner: StoreBanner | undefined,
    customStoreName: string | undefined,
    deal?: Deal | null,
    fallbackPrice?: number
  ) => void;
  onRemoveItem: (id: string) => void;
  onClearChecked: () => void;
  onClearAll: () => void;
  onAddCustomShoppingItem: (
    name: string,
    aisle: Aisle,
    packageSize: string,
    estimatedPrice: number,
    taxableHST: boolean
  ) => void;
  onNavigateTab: (tab: TabId) => void;
}

type GroupMode = 'aisle' | 'store';

export const ShoppingListScreen: React.FC<ShoppingListScreenProps> = ({
  state,
  onToggleCheckedItem,
  onUpdateQuantity,
  onUpdateItemStore,
  onRemoveItem,
  onClearChecked,
  onClearAll,
  onAddCustomShoppingItem,
  onNavigateTab,
}) => {
  const [groupMode, setGroupMode] = useState<GroupMode>('aisle');
  const [showAddForm, setShowAddForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customAisle, setCustomAisle] = useState<Aisle>('Dry Goods');
  const [customSize, setCustomSize] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customHST, setCustomHST] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [editingOtherStoreId, setEditingOtherStoreId] = useState<string | null>(
    null
  );
  const [otherStoreDraft, setOtherStoreDraft] = useState('');

  const items = state.shoppingList ?? [];
  const activeDeals = useMemo(() => getActiveDeals(state), [state]);

  const summary = useMemo(() => {
    let subtotal = 0;
    let hst = 0;
    let dealSavings = 0;
    let totalUnits = 0;
    let checkedItems = 0;
    let pantryCount = 0;
    let dealCount = 0;

    for (const item of items) {
      const qty = Math.max(1, item.quantity);
      const lineTotal = item.estimatedPrice * qty;
      subtotal += lineTotal;
      totalUnits += qty;
      if (item.taxableHST) {
        hst += lineTotal * ONTARIO_HST_RATE;
      }
      if (
        typeof item.regularPrice === 'number' &&
        item.regularPrice > item.estimatedPrice
      ) {
        dealSavings += (item.regularPrice - item.estimatedPrice) * qty;
      }
      if (item.checked) checkedItems++;
      if (item.source === 'pantry') pantryCount++;
      if (item.source === 'deal') dealCount++;
    }

    const round2 = (n: number) => Number(n.toFixed(2));
    return {
      subtotal: round2(subtotal),
      hst: round2(hst),
      total: round2(subtotal + hst),
      dealSavings: round2(dealSavings),
      totalUnits,
      checkedItems,
      pantryCount,
      dealCount,
    };
  }, [items]);

  const groupedSections = useMemo(() => {
    if (groupMode === 'aisle') {
      return AISLE_ORDER.map((aisle) => ({
        key: aisle,
        label: aisle,
        list: items
          .filter((item) => item.aisle === aisle)
          .sort((a, b) => a.name.localeCompare(b.name)),
      })).filter((g) => g.list.length > 0);
    }

    const customStoreNames = Array.from(
      new Set(
        items
          .map((i) => i.customStoreName?.trim())
          .filter((name): name is string => Boolean(name))
      )
    );
    const storeOrder: string[] = [...ALL_BANNERS, ...customStoreNames, 'Any Store'];

    return storeOrder
      .map((storeKey) => ({
        key: storeKey,
        label: storeKey,
        list: items
          .filter(
            (item) =>
              (item.customStoreName?.trim() || item.storeBanner || 'Any Store') ===
              storeKey
          )
          .sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .filter((g) => g.list.length > 0);
  }, [items, groupMode]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) return;
    const parsedPrice = Number(customPrice);
    const safePrice =
      Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;
    onAddCustomShoppingItem(
      trimmed,
      customAisle,
      customSize.trim() || '1 item',
      safePrice,
      customHST
    );
    setCustomName('');
    setCustomSize('');
    setCustomPrice('');
    setCustomHST(false);
    setShowAddForm(false);
  };

  const renderSourceBadge = (item: ManualShoppingItem) => {
    const storeLabel = item.customStoreName?.trim() || item.storeBanner;
    if (item.source === 'deal') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[11px] font-semibold text-[#2F4234]">
          <Tag className="h-3 w-3" aria-hidden="true" />
          <span>{storeLabel ? `Deal · ${storeLabel}` : 'Deal'}</span>
        </span>
      );
    }
    if (item.source === 'pantry') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-[#EFE9DF] px-1.5 py-0.5 text-[11px] font-medium text-[#5B574F]">
          <Package className="h-3 w-3" aria-hidden="true" />
          <span>From Pantry</span>
        </span>
      );
    }
    return (
      <span className="rounded-md bg-[#EFE9DF] px-1.5 py-0.5 text-[11px] font-medium text-[#5B574F]">
        Custom
      </span>
    );
  };

  const handleStoreSelectChange = (
    item: ManualShoppingItem,
    value: string,
    dealsByBanner: Map<StoreBanner, Deal>,
    regEstimate: number
  ) => {
    if (value === '__other__') {
      setEditingOtherStoreId(item.id);
      setOtherStoreDraft(item.customStoreName ?? '');
      return;
    }

    setEditingOtherStoreId(null);
    if (value === '__any__') {
      onUpdateItemStore(item.id, undefined, undefined, null, regEstimate);
      return;
    }

    const banner = value as StoreBanner;
    const matchedDeal = dealsByBanner.get(banner) ?? null;
    onUpdateItemStore(
      item.id,
      banner,
      undefined,
      matchedDeal,
      matchedDeal ? matchedDeal.salePrice : regEstimate
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Totals Summary */}
      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-semibold text-[#262522]">
              Shopping List
            </h1>
            <p className="mt-0.5 text-xs text-[#5B574F]">
              Products picked from Pantry ({summary.pantryCount}) and Weekly Flyers (
              {summary.dealCount}). Defaults to the lowest flyer deal across the 6
              tracked retailers — switch any item&apos;s store below.
            </p>
          </div>

          <div className="text-right tabular-nums">
            <p className="text-xl font-bold text-[#262522]">
              CAD ${summary.total.toFixed(2)}
            </p>
            <p className="text-[11px] text-[#5B574F]">
              {summary.totalUnits} {summary.totalUnits === 1 ? 'unit' : 'units'} ·
              Incl. ${summary.hst.toFixed(2)} HST
            </p>
            {summary.dealSavings > 0 && (
              <p className="mt-0.5 text-[11px] font-semibold text-[#2F4234]">
                Est. flyer savings: ${summary.dealSavings.toFixed(2)}
              </p>
            )}
          </div>
        </div>

        {/* Quick pick from Pantry / Flyers + Add custom */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EFE9DF] pt-3">
          <button
            type="button"
            onClick={() => onNavigateTab('pantry')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
          >
            <Package className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
            <span>Pick from Pantry</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('flyers')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
          >
            <Tag className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
            <span>Pick from Flyers</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            aria-expanded={showAddForm}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add extra item</span>
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddSubmit}
            className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3.5 sm:grid-cols-12"
          >
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Item name (e.g. Paper Towels, Bananas)"
              aria-label="Extra shopping list item name"
              className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-4"
            />
            <select
              value={customAisle}
              onChange={(e) => {
                const nextAisle = e.target.value as Aisle;
                setCustomAisle(nextAisle);
                if (isHouseholdAisle(nextAisle)) setCustomHST(true);
              }}
              aria-label="Extra shopping list item aisle"
              className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-sm font-medium text-[#262522] focus:border-[#5E7563] focus:outline-none sm:col-span-2"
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
              placeholder="Size (optional)"
              aria-label="Extra shopping list item size"
              className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-2"
            />
            <input
              type="number"
              min={0}
              max={200}
              step={0.01}
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
              placeholder="Est. $"
              aria-label="Extra shopping list item estimated price"
              className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-2"
            />
            <div className="flex items-center justify-between gap-2 sm:col-span-2">
              <label className="inline-flex items-center gap-1 text-xs font-medium text-[#5B574F]">
                <input
                  type="checkbox"
                  checked={customHST}
                  onChange={(e) => setCustomHST(e.target.checked)}
                  className="h-4 w-4 accent-[#5E7563]"
                />
                <span>13% HST</span>
              </label>
              <button
                type="submit"
                disabled={!customName.trim()}
                className="min-h-[40px] rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
              >
                Add
              </button>
            </div>
          </form>
        )}
      </section>

      {items.length === 0 ? (
        <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-6 text-center shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6EDE7] text-[#2F4234]">
            <ShoppingCart className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-3 font-display text-lg font-semibold text-[#262522]">
            Your Shopping List is empty
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#5B574F]">
            Tap <strong>Buy</strong> next to any item in your Pantry, or tap{' '}
            <strong>Add</strong> on any flyer deal in Flyers to build your trip
            list here.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('pantry')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50]"
            >
              <Package className="h-4 w-4" aria-hidden="true" />
              <span>Browse Pantry staples</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('flyers')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-4 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
            >
              <Tag className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
              <span>Browse Weekly Flyers</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* View controls & Clear actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex items-center rounded-xl bg-[#EFE9DF] p-1"
              role="group"
              aria-label="Group shopping list by"
            >
              <button
                type="button"
                onClick={() => setGroupMode('aisle')}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                  groupMode === 'aisle'
                    ? 'bg-[#FFFFFF] text-[#262522] shadow-xs'
                    : 'text-[#5B574F] hover:text-[#262522]'
                }`}
              >
                By Aisle
              </button>
              <button
                type="button"
                onClick={() => setGroupMode('store')}
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  groupMode === 'store'
                    ? 'bg-[#FFFFFF] text-[#262522] shadow-xs'
                    : 'text-[#5B574F] hover:text-[#262522]'
                }`}
              >
                <Store className="h-3.5 w-3.5" aria-hidden="true" />
                <span>By Store</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {summary.checkedItems > 0 && (
                <button
                  type="button"
                  onClick={onClearChecked}
                  className="min-h-[36px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
                >
                  Clear checked ({summary.checkedItems})
                </button>
              )}

              {confirmClearAll ? (
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClearAll(false);
                  }}
                  onBlur={() => setConfirmClearAll(false)}
                  className="min-h-[36px] rounded-xl bg-[#F3E5CF] px-3 text-xs font-semibold text-[#5C431E] transition-colors hover:bg-[#E6DFD3]"
                >
                  Tap again to clear all
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="min-h-[36px] rounded-xl bg-[#EFE9DF] px-3 text-xs font-semibold text-[#5B574F] transition-colors hover:bg-[#E6DFD3] hover:text-[#262522]"
                >
                  Clear all
                </button>
              )}
            </div>
          </div>

          {/* Grouped Shopping List Cards */}
          <div className="space-y-4">
            {groupedSections.map((group) => (
              <section
                key={group.key}
                className="overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
              >
                <div className="flex items-center justify-between border-b border-[#E6DFD3] bg-[#EFE9DF] px-4 py-2.5">
                  <h2 className="text-sm font-semibold text-[#262522]">
                    {group.label}
                  </h2>
                  <span className="text-xs font-medium text-[#5B574F] tabular-nums">
                    {group.list.length}{' '}
                    {group.list.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                <ul className="divide-y divide-[#EFE9DF]">
                  {group.list.map((item) => {
                    const lineTotal = item.estimatedPrice * item.quantity;
                    const stapleDeals = item.stapleId
                      ? [...getDealsForStaple(item.stapleId, activeDeals)].sort(
                          (a, b) => a.salePrice - b.salePrice
                        )
                      : [];
                    const dealsByBanner = new Map<StoreBanner, Deal>(
                      stapleDeals.map((d) => [d.banner, d])
                    );
                    const bestDeal = stapleDeals[0] ?? null;
                    const regEstimate = item.stapleId
                      ? getRegularPriceEstimate(item.stapleId, activeDeals)
                      : item.estimatedPrice;
                    const currentStoreValue = item.customStoreName
                      ? '__other__'
                      : item.storeBanner ?? '__any__';
                    const canSwitchToBest =
                      bestDeal !== null &&
                      bestDeal.salePrice < item.estimatedPrice;

                    return (
                      <li
                        key={item.id}
                        className={`flex flex-col gap-2.5 px-4 py-3 ${
                          item.checked ? 'bg-[#FAF7F2]/80' : ''
                        }`}
                      >
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <button
                              type="button"
                              onClick={() => onToggleCheckedItem(item.id)}
                              aria-pressed={item.checked}
                              aria-label={`Mark ${item.name} as ${
                                item.checked ? 'needed' : 'in cart'
                              }`}
                              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                                item.checked
                                  ? 'border-[#5E7563] bg-[#5E7563] text-white'
                                  : 'border-[#5B574F] bg-white hover:border-[#5E7563]'
                              }`}
                            >
                              {item.checked && (
                                <Check
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                            </button>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`text-sm font-semibold ${
                                    item.checked
                                      ? 'text-[#5B574F] line-through'
                                      : 'text-[#262522]'
                                  }`}
                                >
                                  {item.name}
                                </span>
                                {renderSourceBadge(item)}
                                {item.taxableHST && (
                                  <span className="rounded-md bg-[#EFE9DF] px-1.5 py-0.5 text-[10px] font-medium text-[#5B574F]">
                                    +13% HST
                                  </span>
                                )}
                              </div>

                              <p className="mt-0.5 text-xs text-[#5B574F]">
                                {item.brandName ? `${item.brandName} · ` : ''}
                                {item.packageSize} · {item.aisle}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-3 pl-9 sm:justify-end sm:pl-0">
                            <div
                              className="inline-flex items-center rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-0.5"
                              role="group"
                              aria-label={`Quantity for ${item.name}`}
                            >
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.id, -1)}
                                disabled={item.quantity <= 1}
                                aria-label={`Decrease ${item.name} quantity`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#262522] transition-colors hover:bg-[#EFE9DF] disabled:opacity-35"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="min-w-[26px] text-center text-xs font-semibold text-[#262522] tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.id, 1)}
                                aria-label={`Increase ${item.name} quantity`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#262522] transition-colors hover:bg-[#EFE9DF]"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="min-w-[60px] text-right tabular-nums">
                              <p className="text-sm font-bold text-[#262522]">
                                ${lineTotal.toFixed(2)}
                              </p>
                              {item.quantity > 1 && (
                                <p className="text-[11px] text-[#5B574F]">
                                  ${item.estimatedPrice.toFixed(2)} ea
                                </p>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.id)}
                              aria-label={`Remove ${item.name} from shopping list`}
                              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFE9DF] text-[#5B574F] transition-colors hover:bg-[#E6DFD3] hover:text-[#262522]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {/* Per-item Store & Deal Selector */}
                        <div className="flex flex-wrap items-center gap-2 pl-9">
                          <label
                            htmlFor={`store-select-${item.id}`}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5B574F]"
                          >
                            <Store className="h-3 w-3" aria-hidden="true" />
                            <span>Buy at:</span>
                          </label>
                          <select
                            id={`store-select-${item.id}`}
                            value={currentStoreValue}
                            onChange={(e) =>
                              handleStoreSelectChange(
                                item,
                                e.target.value,
                                dealsByBanner,
                                regEstimate
                              )
                            }
                            className="min-h-[32px] max-w-full rounded-lg border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none"
                          >
                            {stapleDeals.map((d, idx) => (
                              <option key={d.banner} value={d.banner}>
                                {d.banner} — ${d.salePrice.toFixed(2)}
                                {idx === 0 ? ' (Best deal)' : ''}
                              </option>
                            ))}
                            {ALL_BANNERS.filter(
                              (b) => !dealsByBanner.has(b)
                            ).map((b) => (
                              <option key={b} value={b}>
                                {b}
                                {item.stapleId
                                  ? ` (Est. reg. $${regEstimate.toFixed(2)})`
                                  : ''}
                              </option>
                            ))}
                            <option value="__any__">
                              Any Store
                              {item.stapleId
                                ? ` (Est. $${regEstimate.toFixed(2)})`
                                : ''}
                            </option>
                            <option value="__other__">
                              {item.customStoreName
                                ? `${item.customStoreName} (Custom store)`
                                : 'Other store (e.g. Sobeys)...'}
                            </option>
                          </select>

                          {canSwitchToBest && bestDeal && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateItemStore(
                                  item.id,
                                  bestDeal.banner,
                                  undefined,
                                  bestDeal,
                                  bestDeal.salePrice
                                )
                              }
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#E6EDE7] px-2.5 text-[11px] font-semibold text-[#2F4234] transition-colors hover:bg-[#D7E3D9]"
                            >
                              <span>
                                Switch to {bestDeal.banner} ($
                                {bestDeal.salePrice.toFixed(2)})
                              </span>
                            </button>
                          )}

                          {editingOtherStoreId === item.id && (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                const trimmedStore = otherStoreDraft.trim();
                                if (!trimmedStore) return;
                                onUpdateItemStore(
                                  item.id,
                                  undefined,
                                  trimmedStore,
                                  null,
                                  regEstimate
                                );
                                setEditingOtherStoreId(null);
                              }}
                              className="flex items-center gap-1.5"
                            >
                              <input
                                type="text"
                                value={otherStoreDraft}
                                onChange={(e) =>
                                  setOtherStoreDraft(e.target.value)
                                }
                                placeholder="Store name (e.g. Sobeys)"
                                aria-label="Custom store name"
                                className="min-h-[32px] w-40 rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-xs text-[#262522] focus:border-[#5E7563] focus:outline-none"
                              />
                              <button
                                type="submit"
                                disabled={!otherStoreDraft.trim()}
                                className="min-h-[32px] rounded-lg bg-[#5E7563] px-2.5 text-xs font-semibold text-white disabled:opacity-45"
                              >
                                Save
                              </button>
                            </form>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
