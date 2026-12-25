import { Coffee, Sandwich, Utensils, X } from 'lucide-react';
import React from 'react';
import type { MealPeriod, MealSlotSelection } from '../types';
import {
  formatSlotLongLabel,
  makeSlotKey,
  sortMealSlots,
} from '../utils/calendar';

interface MealSlotPickerProps {
  selectedSlots: MealSlotSelection[];
  onChangeSlots: (next: MealSlotSelection[]) => void;
  dinnerCount: number;
  /** When compact, uses tighter spacing (ideal inside dinner cards or drawers). */
  compact?: boolean;
  /** Optional header label. */
  label?: string;
  /** Optional servings control shown beside header when dinner slot(s) selected. */
  servings?: 2 | 4 | 6;
  onChangeServings?: (servings: 2 | 4 | 6) => void;
  /** Optional clear action label override. */
  showSummary?: boolean;
}

const PERIOD_ROWS: Array<{
  period: MealPeriod;
  label: string;
  shortPrefix: string;
  icon: typeof Coffee;
}> = [
  { period: 'breakfast', label: 'Breakfast', shortPrefix: 'B', icon: Coffee },
  { period: 'lunch', label: 'Lunch', shortPrefix: 'L', icon: Sandwich },
  { period: 'dinner', label: 'Dinner', shortPrefix: 'D', icon: Utensils },
];

export const MealSlotPicker: React.FC<MealSlotPickerProps> = ({
  selectedSlots,
  onChangeSlots,
  dinnerCount,
  compact = false,
  label = 'Assign to any meal combo:',
  servings,
  onChangeServings,
  showSummary = true,
}) => {
  const selectedKeySet = new Set(
    selectedSlots.map((s) => makeSlotKey(s.period, s.index))
  );

  const toggleSlot = (period: MealPeriod, index: number) => {
    const key = makeSlotKey(period, index);
    if (selectedKeySet.has(key)) {
      const next = selectedSlots.filter(
        (s) => !(s.period === period && s.index === index)
      );
      // Allow emptying so user can rebuild a custom combo cleanly
      onChangeSlots(sortMealSlots(next));
      return;
    }
    onChangeSlots(sortMealSlots([...selectedSlots, { period, index }]));
  };

  const hasDinnerSelected = selectedSlots.some((s) => s.period === 'dinner');
  const safeDinnerCount = Math.max(1, Math.min(7, dinnerCount));
  const sorted = sortMealSlots(selectedSlots);

  return (
    <div
      className={`rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] ${
        compact ? 'space-y-2 p-2.5' : 'space-y-2.5 p-3'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#262522]">{label}</span>

        <div className="flex flex-wrap items-center gap-2">
          {onChangeServings && servings && hasDinnerSelected && (
            <div
              className="inline-flex items-center gap-0.5 rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] p-0.5"
              role="group"
              aria-label="Servings for selected dinner meals"
            >
              <span className="pl-1.5 pr-1 text-[10px] font-medium text-[#5B574F]">
                Servings:
              </span>
              {([2, 4, 6] as const).map((count) => {
                const active = servings === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => onChangeServings(count)}
                    aria-pressed={active}
                    className={`min-h-[26px] min-w-[26px] rounded-md px-1.5 text-[11px] font-bold tabular-nums transition-colors ${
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
          )}

          {selectedSlots.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeSlots([])}
              className="inline-flex min-h-[26px] items-center gap-0.5 rounded-md px-1.5 text-[11px] font-medium text-[#5B574F] transition-colors hover:bg-[#EFE9DF] hover:text-[#262522]"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        {PERIOD_ROWS.map((row) => {
          const Icon = row.icon;
          const count = row.period === 'dinner' ? safeDinnerCount : 7;
          const indices = Array.from({ length: count }, (_, idx) => idx);

          return (
            <div
              key={row.period}
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="inline-flex w-[84px] shrink-0 items-center gap-1.5 text-[11px] font-semibold text-[#5B574F]">
                <Icon className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
                <span>{row.label}</span>
              </span>

              <div
                className="flex flex-wrap gap-1"
                role="group"
                aria-label={`${row.label} slots`}
              >
                {indices.map((idx) => {
                  const key = makeSlotKey(row.period, idx);
                  const active = selectedKeySet.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleSlot(row.period, idx)}
                      aria-pressed={active}
                      aria-label={`${row.label} ${idx + 1}`}
                      className={`min-h-[30px] min-w-[34px] rounded-lg px-2 text-xs font-semibold tabular-nums transition-colors ${
                        active
                          ? 'bg-[#5E7563] text-white'
                          : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#5B574F] hover:border-[#5E7563]/60 hover:text-[#262522]'
                      }`}
                    >
                      {row.shortPrefix}
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {showSummary && (
        <div className="border-t border-[#E6DFD3] pt-2 text-[11px] text-[#5B574F]">
          {sorted.length === 0 ? (
            <span>Tap one or more slots above (e.g., D1, D2, L3, L4) to assign recipes.</span>
          ) : (
            <div className="flex flex-wrap items-center gap-1">
              <span className="font-medium text-[#5B574F]">Selected:</span>
              {sorted.map((slot) => (
                <button
                  key={makeSlotKey(slot.period, slot.index)}
                  type="button"
                  onClick={() => toggleSlot(slot.period, slot.index)}
                  className="inline-flex items-center gap-1 rounded-md bg-[#E6EDE7] px-2 py-0.5 text-[11px] font-semibold text-[#2F4234] hover:bg-[#DCE5DD]"
                  title={`Remove ${formatSlotLongLabel(slot)}`}
                >
                  <span>{formatSlotLongLabel(slot)}</span>
                  <X className="h-2.5 w-2.5" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
