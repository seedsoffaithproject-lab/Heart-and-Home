import { Layers, Plus, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { BatchPrepItem, PlannedDinner } from '../types';
import { getAllStaplesMap } from '../utils/planner';
import type { AppState } from '../types';

interface BatchPrepCardProps {
  state: AppState;
  dinners: PlannedDinner[];
  onAddBatchPrep: (
    name: string,
    sourceSlotIndex: number,
    slotIndexes: number[],
    stapleId?: string
  ) => void;
  onRemoveBatchPrep: (id: string) => void;
}

const SKIP_SUGGESTION_STAPLES = new Set([
  'garlic',
  'butter',
  'milk',
  'lemons',
  'sour-cream',
]);

export const BatchPrepCard: React.FC<BatchPrepCardProps> = ({
  state,
  dinners,
  onAddBatchPrep,
  onRemoveBatchPrep,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [batchName, setBatchName] = useState('');
  const [sourceSlot, setSourceSlot] = useState<number>(0);
  const [selectedSlots, setSelectedSlots] = useState<number[]>(
    dinners.length >= 3 ? [0, 2] : dinners.length >= 2 ? [0, 1] : [0]
  );

  const allStaplesMap = useMemo(() => getAllStaplesMap(state), [state]);
  const batchItems: BatchPrepItem[] = state.batchPrepItems ?? [];

  // Auto-detect staples shared across 2+ dinners this week (e.g. Rice in Dinner 1 & 3)
  const sharedSuggestions = useMemo(() => {
    const slotsByStaple = new Map<string, number[]>();
    for (const d of dinners) {
      for (const stapleId of d.recipe.stapleIds) {
        if (SKIP_SUGGESTION_STAPLES.has(stapleId)) continue;
        const arr = slotsByStaple.get(stapleId) ?? [];
        if (!arr.includes(d.slotIndex)) {
          arr.push(d.slotIndex);
          slotsByStaple.set(stapleId, arr);
        }
      }
    }

    const existingKeys = new Set(
      batchItems.map((b) => `${b.stapleId ?? b.name.toLowerCase()}:${b.slotIndexes.join(',')}`)
    );

    const results: Array<{ stapleId: string; name: string; slotIndexes: number[] }> = [];
    for (const [stapleId, slots] of slotsByStaple.entries()) {
      if (slots.length < 2) continue;
      const sorted = [...slots].sort((a, b) => a - b);
      const stapleName = allStaplesMap[stapleId]?.name;
      if (!stapleName) continue;
      const key = `${stapleId}:${sorted.join(',')}`;
      if (existingKeys.has(key)) continue;
      results.push({ stapleId, name: stapleName, slotIndexes: sorted });
    }
    return results.slice(0, 4);
  }, [dinners, batchItems, allStaplesMap]);

  if (dinners.length < 2) return null;

  const toggleSlot = (slotIndex: number) => {
    setSelectedSlots((prev) => {
      if (prev.includes(slotIndex)) {
        return prev.length > 1 ? prev.filter((s) => s !== slotIndex) : prev;
      }
      return [...prev, slotIndex].sort((a, b) => a - b);
    });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = batchName.trim();
    if (!trimmed) return;
    const slots = Array.from(new Set([sourceSlot, ...selectedSlots])).sort(
      (a, b) => a - b
    );
    if (slots.length < 2) return;
    onAddBatchPrep(trimmed, sourceSlot, slots);
    setBatchName('');
    setFormOpen(false);
  };

  const formatSlots = (slots: number[]) =>
    slots.map((s) => `Dinner ${s + 1}`).join(' & ');

  return (
    <section
      aria-labelledby="batch-prep-heading"
      className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E6EDE7] text-[#2F4234]">
            <Layers className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="batch-prep-heading"
              className="font-display text-base font-semibold text-[#262522]"
            >
              Cook Once, Reuse Later
            </h2>
            <p className="text-xs text-[#5B574F]">
              Link one batch (like rice, chicken, or sauce) across multiple dinners so you only cook it once.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFormOpen((prev) => !prev)}
          aria-expanded={formOpen}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-[#EFE9DF] px-3.5 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#E6DFD3]"
        >
          <Plus className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
          <span>{formOpen ? 'Close' : 'Add batch'}</span>
        </button>
      </div>

      {/* Auto-detected shared ingredient suggestions */}
      {sharedSuggestions.length > 0 && (
        <div className="mt-3 border-t border-[#EFE9DF] pt-3">
          <p className="mb-1.5 text-[11px] font-semibold text-[#5E7563]">
            Shared in this week&apos;s plan — tap to cook once:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {sharedSuggestions.map((s) => (
              <button
                key={s.stapleId}
                type="button"
                onClick={() =>
                  onAddBatchPrep(
                    s.name,
                    s.slotIndexes[0],
                    s.slotIndexes,
                    s.stapleId
                  )
                }
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#E6EDE7] hover:text-[#2F4234]"
              >
                <Plus className="h-3 w-3 text-[#5E7563]" aria-hidden="true" />
                <span>
                  1 batch of {s.name} ({formatSlots(s.slotIndexes)})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Custom batch builder */}
      {formOpen && (
        <form
          onSubmit={handleCreate}
          className="mt-3 space-y-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3.5"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <input
              type="text"
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              placeholder="What are you batch-cooking? (e.g. Rice, Pulled chicken)"
              aria-label="Batch-cooked food name"
              className="min-h-[42px] rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none sm:col-span-7"
            />
            <div className="flex items-center gap-2 sm:col-span-5">
              <label
                htmlFor="batch-cook-day"
                className="whitespace-nowrap text-xs font-medium text-[#5B574F]"
              >
                Cook on:
              </label>
              <select
                id="batch-cook-day"
                value={sourceSlot}
                onChange={(e) => {
                  const nextSource = Number(e.target.value);
                  setSourceSlot(nextSource);
                  setSelectedSlots((prev) =>
                    prev.includes(nextSource)
                      ? prev
                      : [...prev, nextSource].sort((a, b) => a - b)
                  );
                }}
                className="min-h-[42px] w-full rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-sm font-medium text-[#262522] focus:border-[#5E7563] focus:outline-none"
              >
                {dinners.map((d) => (
                  <option key={d.slotIndex} value={d.slotIndex}>
                    Dinner {d.slotIndex + 1}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-[#5B574F]">
              Share this batch with (pick at least 2 dinners):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {dinners.map((d) => {
                const isSource = d.slotIndex === sourceSlot;
                const active = isSource || selectedSlots.includes(d.slotIndex);
                return (
                  <button
                    key={d.slotIndex}
                    type="button"
                    onClick={() => !isSource && toggleSlot(d.slotIndex)}
                    aria-pressed={active}
                    className={`min-h-[34px] rounded-xl px-3 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#5E7563] text-white'
                        : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#5B574F] hover:text-[#262522]'
                    }`}
                  >
                    Dinner {d.slotIndex + 1}
                    {isSource ? ' (cook)' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={
                !batchName.trim() ||
                new Set([sourceSlot, ...selectedSlots]).size < 2
              }
              className="min-h-[40px] rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
            >
              Save batch plan
            </button>
          </div>
        </form>
      )}

      {/* Active batch plans */}
      {batchItems.length > 0 && (
        <ul className="mt-3 divide-y divide-[#EFE9DF] border-t border-[#EFE9DF] pt-2">
          {batchItems.map((item) => {
            const reuseSlots = item.slotIndexes.filter(
              (s) => s !== item.sourceSlotIndex
            );
            return (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#262522]">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#5B574F]">
                    Make double on{' '}
                    <strong className="text-[#2F4234]">
                      Dinner {item.sourceSlotIndex + 1}
                    </strong>{' '}
                    · Reuse for{' '}
                    <strong className="text-[#262522]">
                      {reuseSlots.map((s) => `Dinner ${s + 1}`).join(', ')}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveBatchPrep(item.id)}
                  aria-label={`Remove batch plan for ${item.name}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFE9DF] text-[#5B574F] transition-colors hover:bg-[#E6DFD3] hover:text-[#262522]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
