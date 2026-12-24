import type { AppState, TabId } from '../types';
import {
  getActiveDeals,
  getCheapestDealForStaple,
  getVisibleStaples,
  isHouseholdAisle,
  isRestockDueWithinDays,
} from './planner';
import { daysSinceDate, getTodayDateInput } from './storage';

export type ReminderCategory =
  | 'leftovers'
  | 'useSoon'
  | 'restocks'
  | 'watchlist'
  | 'flyerReset';

export interface ReminderSettings {
  browserEnabled: boolean;
  categories: Record<ReminderCategory, boolean>;
  dismissedDateKey: string;
  dismissedIds: string[];
  lastBrowserNotifyDateKey: string;
}

export interface AppReminder {
  id: string;
  category: ReminderCategory;
  title: string;
  detail: string;
  tab: TabId;
  tone: 'amber' | 'sage' | 'neutral';
}

const REMINDER_SETTINGS_KEY = 'hh_reminder_settings_v1';

export function getDefaultReminderSettings(): ReminderSettings {
  return {
    browserEnabled: false,
    categories: {
      leftovers: true,
      useSoon: true,
      restocks: true,
      watchlist: true,
      flyerReset: true,
    },
    dismissedDateKey: getTodayDateInput(),
    dismissedIds: [],
    lastBrowserNotifyDateKey: '',
  };
}

export function loadReminderSettings(): ReminderSettings {
  const defaults = getDefaultReminderSettings();
  try {
    const raw = window.localStorage.getItem(REMINDER_SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ReminderSettings>;
    const today = getTodayDateInput();
    const sameDay = parsed.dismissedDateKey === today;
    return {
      browserEnabled: Boolean(parsed.browserEnabled),
      categories: {
        leftovers: parsed.categories?.leftovers ?? true,
        useSoon: parsed.categories?.useSoon ?? true,
        restocks: parsed.categories?.restocks ?? true,
        watchlist: parsed.categories?.watchlist ?? true,
        flyerReset: parsed.categories?.flyerReset ?? true,
      },
      dismissedDateKey: today,
      dismissedIds:
        sameDay && Array.isArray(parsed.dismissedIds)
          ? parsed.dismissedIds.filter((id): id is string => typeof id === 'string')
          : [],
      lastBrowserNotifyDateKey:
        typeof parsed.lastBrowserNotifyDateKey === 'string'
          ? parsed.lastBrowserNotifyDateKey
          : '',
    };
  } catch {
    return defaults;
  }
}

export function saveReminderSettings(settings: ReminderSettings): void {
  try {
    window.localStorage.setItem(REMINDER_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeActiveReminders(
  state: AppState,
  settings: ReminderSettings
): AppReminder[] {
  const reminders: AppReminder[] = [];
  const dismissed = new Set(
    settings.dismissedDateKey === getTodayDateInput()
      ? settings.dismissedIds
      : []
  );

  // 1. Cooked leftovers ready to eat soon
  if (settings.categories.leftovers) {
    for (const item of state.cookedLeftovers) {
      const days = daysSinceDate(item.madeOn);
      if (days >= state.eatSoonThresholdDays) {
        const id = `leftover:${item.id}`;
        if (!dismissed.has(id)) {
          reminders.push({
            id,
            category: 'leftovers',
            title: `Eat soon: ${item.dishName}`,
            detail: `Made ${days} day${days === 1 ? '' : 's'} ago · ${item.portions} ${
              item.portions === 1 ? 'portion' : 'portions'
            } in the fridge`,
            tab: 'food',
            tone: 'amber',
          });
        }
      }
    }
  }

  // 2. Use soon food staples
  const visibleStaples = getVisibleStaples(state);
  if (settings.categories.useSoon) {
    const useSoonItems = visibleStaples.filter(
      (s) => !isHouseholdAisle(s.aisle) && state.pantry[s.id]?.haveIt && state.pantry[s.id]?.useSoon
    );
    if (useSoonItems.length > 0) {
      const id = 'use-soon:summary';
      if (!dismissed.has(id)) {
        const names = useSoonItems
          .slice(0, 3)
          .map((s) => s.name)
          .join(', ');
        const extra =
          useSoonItems.length > 3 ? ` +${useSoonItems.length - 3} more` : '';
        reminders.push({
          id,
          category: 'useSoon',
          title: `${useSoonItems.length} food ${
            useSoonItems.length === 1 ? 'item' : 'items'
          } marked Use soon`,
          detail: `${names}${extra} — tap Meal Plan to cook them first.`,
          tab: 'meals',
          tone: 'amber',
        });
      }
    }
  }

  // 3. Due household supply restocks
  if (settings.categories.restocks) {
    const dueSupplies = visibleStaples.filter((s) => {
      if (!isHouseholdAisle(s.aisle)) return false;
      const entry = state.pantry[s.id];
      return isRestockDueWithinDays(s, entry, 3);
    });
    if (dueSupplies.length > 0) {
      const id = 'restocks:summary';
      if (!dismissed.has(id)) {
        const names = dueSupplies
          .slice(0, 3)
          .map((s) => s.name)
          .join(', ');
        const extra =
          dueSupplies.length > 3 ? ` +${dueSupplies.length - 3} more` : '';
        reminders.push({
          id,
          category: 'restocks',
          title: `${dueSupplies.length} household ${
            dueSupplies.length === 1 ? 'supply' : 'supplies'
          } due soon`,
          detail: `${names}${extra}`,
          tab: 'supplies',
          tone: 'sage',
        });
      }
    }
  }

  // 4. Watchlist price hits
  if (settings.categories.watchlist) {
    const targets = state.watchlistTargets ?? {};
    const targetIds = Object.keys(targets);
    if (targetIds.length > 0) {
      const activeDeals = getActiveDeals(state);
      const stapleById = new Map(visibleStaples.map((s) => [s.id, s]));
      for (const stapleId of targetIds) {
        const targetPrice = targets[stapleId];
        const deal = getCheapestDealForStaple(stapleId, activeDeals);
        if (deal && deal.salePrice <= targetPrice) {
          const stapleName = stapleById.get(stapleId)?.name ?? stapleId;
          const id = `watchlist:${stapleId}`;
          if (!dismissed.has(id)) {
            reminders.push({
              id,
              category: 'watchlist',
              title: `Price drop: ${stapleName} ($${deal.salePrice.toFixed(2)})`,
              detail: `Hits your $${targetPrice.toFixed(2)} target at ${deal.banner}.`,
              tab: 'deals',
              tone: 'sage',
            });
          }
        }
      }
    }
  }

  // 5. Thursday flyer reset day reminder (Wed = 3, Thu = 4)
  if (settings.categories.flyerReset) {
    const dayOfWeek = new Date().getDay();
    if (dayOfWeek === 3 || dayOfWeek === 4) {
      const id = 'flyer:reset';
      if (!dismissed.has(id)) {
        reminders.push({
          id,
          category: 'flyerReset',
          title:
            dayOfWeek === 4
              ? 'New weekly flyers are live today'
              : 'Weekly flyers reset tomorrow (Thursday)',
          detail: 'Open Deals to check fresh local sales and plan the week.',
          tab: 'deals',
          tone: 'neutral',
        });
      }
    }
  }

  return reminders;
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function sendBrowserNotification(title: string, body: string): boolean {
  if (!isBrowserNotificationSupported()) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    new Notification(title, {
      body,
      icon: '/icon.svg',
      badge: '/icon.svg',
    });
    return true;
  } catch {
    return false;
  }
}
