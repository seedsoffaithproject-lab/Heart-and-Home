import { BellRing, Check, Plus, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { AppState, Deal } from '../types';
import {
  getActiveDeals,
  getAllStaplesMap,
  getCheapestDealForStaple,
  getVisibleStaples,
} from '../utils/planner';
import { LoyaltyBadge } from './LoyaltyBadge';

interface WatchlistCardProps {
  state: AppState;
  onSetWatchlistTarget: (stapleId: string, targetPrice: number) => void;
  onRemoveWatchlistTarget: (stapleId: string) => void;
  onToggleShoppingDeal: (deal: Deal) => void;
}

const PRESET_TARGETS: Array<{
  stapleId: string;
  label: string;
  target: number;
}> = [
  { stapleId: 'chicken-breasts', label: 'Chicken Breasts', target: 8.99 },
  { stapleId: 'butter', label: 'Salted Butter', target: 4.99 },
  { stapleId: 'eggs', label: 'Eggs (12)', target: 3.49 },
  { stapleId: 'ground-beef', label: 'Ground Beef', target: 7.99 },
  { stapleId: 'cheddar-cheese', label: 'Cheddar Cheese', target: 4.99 },
  { stapleId: 'laundry-detergent', label: 'Laundry Detergent', target: 9.99 },
];

export const WatchlistCard: React.FC<WatchlistCardProps> = ({
  state,
  onSetWatchlistTarget,
  onRemoveWatchlistTarget,
  onToggleShoppingDeal,
}) => {
  const [selectedStapleId, setSelectedStapleId] = useState('butter');
  const [targetInput, setTargetInput] = useState('4.99');

  const activeDeals = useMemo(() => getActiveDeals(state), [state]);
  const allStaplesMap = useMemo(() => getAllStaplesMap(state), [state]);
  const stapleOptions = useMemo(
    () =>
      getVisibleStaples(state)
        .filter((s) => !s.isCustom)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [state]
  );

  const shoppingListIds = useMemo(
    () => new Set((state.shoppingList ?? []).map((item) => item.id)),
    [state.shoppingList]
  );

  const entries = useMemo(() => {
    const map = state.watchlistTargets ?? {};
    return Object.entries(map)
      .map(([stapleId, targetPrice]) => {
        const staple = allStaplesMap[stapleId];
        if (!staple) return null;
        const bestDeal = getCheapestDealForStaple(stapleId, activeDeals);
        const isHit = bestDeal !== null && bestDeal.salePrice <= targetPrice;
        return {
          stapleId,
          staple,
          targetPrice,
          bestDeal,
          isHit,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => {
        if (a.isHit !== b.isHit) return a.isHit ? -1 : 1;
        return a.staple.name.localeCompare(b.staple.name);
      });
  }, [state.watchlistTargets, allStaplesMap, activeDeals]);

  const hitCount = entries.filter((e) => e.isHit).length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(targetInput);
    if (!selectedStapleId || !Number.isFinite(parsed) || parsed <= 0) return;
    onSetWatchlistTarget(selectedStapleId, Number(parsed.toFixed(2)));
  };

  return (
    <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <BellRing className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#262522]">
              Price-Drop &amp; Stock-Up Watchlist
            </h2>
            {hitCount > 0 && (
              <span className="rounded-full bg-[#E6EDE7] px-2.5 py-0.5 text-xs font-semibold text-[#2F4234] tabular-nums">
                {hitCount} stock-up {hitCount === 1 ? 'hit' : 'hits'}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#5B574F]">
            Pin target prices for staples you like to stock up on — we&apos;ll flag any weekly flyer deal at or below your price.
          </p>
        </div>
      </div>

      {/* Add Watchlist Form */}
      <form
        onSubmit={handleAdd}
        className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        <select
          value={selectedStapleId}
          onChange={(e) => setSelectedStapleId(e.target.value)}
          aria-label="Choose staple to watch"
          className="min-h-[40px] flex-1 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#262522] focus:border-[#5E7563] focus:outline-none"
        >
          {stapleOptions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.packageSize})
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 min-h-[40px] text-xs font-semibold text-[#5B574F]">
            <span>Target ≤ $</span>
            <input
              type="number"
              min={0.25}
              max={200}
              step={0.01}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              aria-label="Target stock-up price in CAD"
              className="w-16 bg-transparent text-xs font-bold text-[#262522] tabular-nums focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pin</span>
          </button>
        </div>
      </form>

      {/* Quick Ontario stock-up presets */}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {PRESET_TARGETS.filter(
          (p) => !(state.watchlistTargets && p.stapleId in state.watchlistTargets)
        ).map((preset) => (
          <button
            key={preset.stapleId}
            type="button"
            onClick={() => onSetWatchlistTarget(preset.stapleId, preset.target)}
            className="rounded-lg border border-[#E6DFD3] bg-[#FAF7F2] px-2.5 py-1 text-[11px] font-medium text-[#5B574F] transition-colors hover:bg-[#EFE9DF] hover:text-[#262522] tabular-nums"
          >
            + {preset.label} ≤ ${preset.target.toFixed(2)}
          </button>
        ))}
      </div>

      {/* Pinned items */}
      {entries.length === 0 ? (
        <p className="mt-3 rounded-xl bg-[#FAF7F2] px-3.5 py-3 text-xs text-[#5B574F]">
          No target prices pinned yet — pick a staple above or tap a quick preset to start tracking stock-up deals.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-[#EFE9DF] rounded-xl border border-[#E6DFD3] bg-[#FAF7F2]">
          {entries.map(({ stapleId, staple, targetPrice, bestDeal, isHit }) => {
            const inList =
              bestDeal !== null && shoppingListIds.has(`deal:${bestDeal.id}`);
            const storeLabel =
              bestDeal?.storeDisplayName ?? bestDeal?.banner ?? null;
            return (
              <li
                key={stapleId}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold text-[#262522]">
                      {staple.name}
                    </span>
                    <span className="rounded-md bg-[#FFFFFF] border border-[#E6DFD3] px-1.5 py-0.5 text-[10px] font-semibold text-[#5B574F] tabular-nums">
                      Target ≤ ${targetPrice.toFixed(2)}
                    </span>
                    {isHit && (
                      <span className="rounded-md bg-[#E6EDE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#2F4234]">
                        Stock-up hit!
                      </span>
                    )}
                  </div>

                  {bestDeal ? (
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#5B574F] tabular-nums">
                      <span>
                        Best this week:{' '}
                        <strong
                          className={
                            isHit ? 'text-[#2F4234]' : 'text-[#262522]'
                          }
                        >
                          ${bestDeal.salePrice.toFixed(2)}
                        </strong>{' '}
                        at {storeLabel}
                      </span>
                      <LoyaltyBadge storeName={storeLabel} compact />
                      {bestDeal.source === 'live' && (
                        <span className="text-[10px] font-semibold text-[#2F4234]">
                          · Live flyer
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="mt-0.5 text-xs text-[#5B574F]">
                      No matching flyer deal loaded yet this week.
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {bestDeal && isHit && (
                    <button
                      type="button"
                      onClick={() => onToggleShoppingDeal(bestDeal)}
                      aria-pressed={inList}
                      className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                        inList
                          ? 'bg-[#5E7563] text-white'
                          : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#262522] hover:bg-[#EFE9DF]'
                      }`}
                    >
                      {inList ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Plus
                          className="h-3.5 w-3.5 text-[#5E7563]"
                          aria-hidden="true"
                        />
                      )}
                      <span>{inList ? 'In list' : 'Add'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveWatchlistTarget(stapleId)}
                    aria-label={`Remove ${staple.name} from watchlist`}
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
    </section>
  );
};
