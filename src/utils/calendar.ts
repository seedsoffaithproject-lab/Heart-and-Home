import type {
  CalendarDayMeals,
  CalendarMealEntry,
  MealPeriod,
  MealSlotSelection,
} from '../types';

export const DAY_NAMES_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const DAY_NAMES_LONG = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const MEAL_PERIOD_ORDER: MealPeriod[] = ['breakfast', 'lunch', 'dinner'];

export const MEAL_PERIOD_LABEL: Record<MealPeriod, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
};

export const MEAL_PERIOD_SHORT: Record<MealPeriod, string> = {
  breakfast: 'B',
  lunch: 'L',
  dinner: 'D',
};

/** Formats a local Date into YYYY-MM-DD without UTC shifts. */
export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parses YYYY-MM-DD into a local midnight Date. */
export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

/** Returns Monday 00:00 local time for the week containing `date` + `weekOffset`. */
export function getWeekStartMonday(weekOffset = 0, baseDate = new Date()): Date {
  const d = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate()
  );
  // JS getDay(): Sun=0, Mon=1, ..., Sat=6 -> shift so Mon=0, Sun=6
  const mondayShift = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - mondayShift + weekOffset * 7);
  return d;
}

/** Returns 7 local YYYY-MM-DD keys (Mon..Sun) for the requested week offset. */
export function getWeekDateKeys(weekOffset = 0, baseDate = new Date()): string[] {
  const monday = getWeekStartMonday(weekOffset, baseDate);
  const keys: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    keys.push(formatLocalDateKey(d));
  }
  return keys;
}

export function formatWeekRangeLabel(weekDateKeys: string[]): string {
  if (weekDateKeys.length < 7) return '';
  const start = parseLocalDateKey(weekDateKeys[0]);
  const end = parseLocalDateKey(weekDateKeys[6]);
  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();
  const startStr = start.toLocaleDateString('en-CA', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  const endStr = sameMonth
    ? `${end.getDate()}, ${end.getFullYear()}`
    : end.toLocaleDateString('en-CA', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
  return `${startStr} – ${endStr}`;
}

export function formatDayHeading(dateKey: string): string {
  const date = parseLocalDateKey(dateKey);
  return date.toLocaleDateString('en-CA', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

export function makeSlotKey(period: MealPeriod, index: number): string {
  return `${period}:${index}`;
}

export function parseSlotKey(key: string): MealSlotSelection | null {
  const [period, rawIdx] = key.split(':');
  if (period !== 'breakfast' && period !== 'lunch' && period !== 'dinner') {
    return null;
  }
  const index = Number(rawIdx);
  if (!Number.isInteger(index) || index < 0 || index > 6) return null;
  return { period, index };
}

export function formatSlotShortLabel(slot: MealSlotSelection): string {
  return `${MEAL_PERIOD_SHORT[slot.period]}${slot.index + 1}`;
}

export function formatSlotLongLabel(slot: MealSlotSelection): string {
  return `${MEAL_PERIOD_LABEL[slot.period]} ${slot.index + 1}`;
}

export function sortMealSlots(slots: MealSlotSelection[]): MealSlotSelection[] {
  const order: Record<MealPeriod, number> = {
    breakfast: 0,
    lunch: 1,
    dinner: 2,
  };
  return [...slots].sort((a, b) => {
    const pDiff = order[a.period] - order[b.period];
    return pDiff !== 0 ? pDiff : a.index - b.index;
  });
}

export function formatAssignButtonLabel(slots: MealSlotSelection[]): string {
  const sorted = sortMealSlots(slots);
  if (sorted.length === 0) return 'Pick meals';
  if (sorted.length === 1) return `Add to ${formatSlotLongLabel(sorted[0])}`;
  if (sorted.length <= 3) {
    return `Add to ${sorted.map(formatSlotShortLabel).join(', ')}`;
  }
  return `Add to ${sorted.length} meals`;
}

export function createEmptyDayMeals(): CalendarDayMeals {
  return { breakfast: [], lunch: [], dinner: [] };
}

function sanitizeMealEntry(raw: unknown): CalendarMealEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const entry = raw as Partial<CalendarMealEntry>;
  const id = typeof entry.id === 'string' ? entry.id.trim() : '';
  const title = typeof entry.title === 'string' ? entry.title.trim() : '';
  if (!id || !title) return null;
  const validSource =
    entry.source === 'recipe' ||
    entry.source === 'quick' ||
    entry.source === 'leftover' ||
    entry.source === 'custom'
      ? entry.source
      : 'custom';
  const servings =
    entry.servings === 2 || entry.servings === 4 || entry.servings === 6
      ? entry.servings
      : undefined;
  return {
    id: id.slice(0, 80),
    title: title.slice(0, 80),
    ...(typeof entry.recipeId === 'string' && entry.recipeId.trim()
      ? { recipeId: entry.recipeId.trim().slice(0, 80) }
      : {}),
    ...(servings ? { servings } : {}),
    source: validSource,
    ...(typeof entry.leftoverId === 'string' && entry.leftoverId.trim()
      ? { leftoverId: entry.leftoverId.trim().slice(0, 80) }
      : {}),
  };
}

/**
 * Sanitizes and bounds calendarMeals to YYYY-MM-DD keys (max 90 days)
 * to stay strictly aligned with firestore.rules and keep docs compact.
 */
export function sanitizeCalendarMeals(
  raw: unknown,
  maxDays = 90
): Record<string, CalendarDayMeals> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const validEntries: Array<[string, CalendarDayMeals]> = [];
  for (const [dateKey, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const dayObj = value as Partial<Record<MealPeriod, unknown>>;
    const breakfast = Array.isArray(dayObj.breakfast)
      ? dayObj.breakfast
          .map(sanitizeMealEntry)
          .filter((x): x is CalendarMealEntry => x !== null)
          .slice(0, 5)
      : [];
    const lunch = Array.isArray(dayObj.lunch)
      ? dayObj.lunch
          .map(sanitizeMealEntry)
          .filter((x): x is CalendarMealEntry => x !== null)
          .slice(0, 5)
      : [];
    const dinner = Array.isArray(dayObj.dinner)
      ? dayObj.dinner
          .map(sanitizeMealEntry)
          .filter((x): x is CalendarMealEntry => x !== null)
          .slice(0, 5)
      : [];
    if (breakfast.length === 0 && lunch.length === 0 && dinner.length === 0) {
      continue;
    }
    validEntries.push([dateKey, { breakfast, lunch, dinner }]);
  }
  // Keep the most recent / upcoming dates if over cap
  validEntries.sort((a, b) => b[0].localeCompare(a[0]));
  return Object.fromEntries(validEntries.slice(0, maxDays));
}
