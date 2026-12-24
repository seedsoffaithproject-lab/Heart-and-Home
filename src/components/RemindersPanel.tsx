import { Bell, BellOff, Check, ChevronRight, X } from 'lucide-react';
import React, { useState } from 'react';
import type { TabId } from '../types';
import {
  type AppReminder,
  isBrowserNotificationSupported,
  type ReminderCategory,
  type ReminderSettings,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
} from '../utils/reminders';

interface RemindersButtonProps {
  reminders: AppReminder[];
  settings: ReminderSettings;
  onUpdateSettings: (next: ReminderSettings) => void;
  onDismissReminder: (id: string) => void;
  onNavigateTab: (tab: TabId) => void;
}

const CATEGORY_LABELS: Array<{ id: ReminderCategory; label: string }> = [
  { id: 'leftovers', label: 'Expiring leftovers' },
  { id: 'useSoon', label: 'Use soon food' },
  { id: 'restocks', label: 'Household restocks due' },
  { id: 'watchlist', label: 'Watchlist price drops' },
  { id: 'flyerReset', label: 'Thursday flyer reset' },
];

export const RemindersButton: React.FC<RemindersButtonProps> = ({
  reminders,
  settings,
  onUpdateSettings,
  onDismissReminder,
  onNavigateTab,
}) => {
  const [open, setOpen] = useState(false);
  const [notifyFeedback, setNotifyFeedback] = useState<string | null>(null);

  const supported = isBrowserNotificationSupported();
  const permission = supported ? Notification.permission : 'denied';

  const handleToggleBrowser = async () => {
    setNotifyFeedback(null);
    if (settings.browserEnabled) {
      onUpdateSettings({ ...settings, browserEnabled: false });
      return;
    }
    const result = await requestBrowserNotificationPermission();
    if (result === 'granted') {
      onUpdateSettings({ ...settings, browserEnabled: true });
      sendBrowserNotification(
        'Heart and Home reminders on',
        reminders.length > 0
          ? `You have ${reminders.length} active reminder${reminders.length === 1 ? '' : 's'} today.`
          : 'We will gently remind you about leftovers, restocks, and Thursday flyers.'
      );
      setNotifyFeedback('Browser notifications enabled.');
    } else if (result === 'unsupported') {
      setNotifyFeedback(
        'This browser does not support pop-up notifications — in-app reminders still work above.'
      );
    } else {
      setNotifyFeedback(
        'Notifications are blocked in browser settings — allow them for this site to turn on alerts.'
      );
    }
  };

  const handleToggleCategory = (cat: ReminderCategory) => {
    onUpdateSettings({
      ...settings,
      categories: {
        ...settings.categories,
        [cat]: !settings.categories[cat],
      },
    });
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={
          reminders.length > 0
            ? `Reminders (${reminders.length} active)`
            : 'Reminders'
        }
        className="relative inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border border-[#E6DFD3] bg-[#EFE9DF] px-2 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#E6DFD3] shrink-0"
      >
        <Bell className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
        {reminders.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#5C431E] px-1 text-[10px] font-bold leading-none text-white tabular-nums">
            {reminders.length > 9 ? '9+' : reminders.length}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <section
            role="dialog"
            aria-label="Reminders and notifications"
            className="fixed left-3 right-3 top-16 z-50 mx-auto max-w-md rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-11 sm:w-96 sm:mx-0"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#EFE9DF] pb-2.5">
              <div>
                <h2 className="font-display text-base font-semibold text-[#262522]">
                  Reminders
                </h2>
                <p className="text-[11px] text-[#5B574F]">
                  {reminders.length === 0
                    ? 'All caught up right now.'
                    : `${reminders.length} active alert${
                        reminders.length === 1 ? '' : 's'
                      }`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close reminders"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFE9DF] text-[#5B574F] hover:text-[#262522]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {reminders.length > 0 && (
              <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-0.5">
                {reminders.map((r) => (
                  <li
                    key={r.id}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 ${
                      r.tone === 'amber'
                        ? 'border-[#E6DFD3] bg-[#F3E5CF]/60'
                        : r.tone === 'sage'
                        ? 'border-[#5E7563]/25 bg-[#E6EDE7]/70'
                        : 'border-[#E6DFD3] bg-[#FAF7F2]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateTab(r.tab);
                        setOpen(false);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="text-xs font-semibold text-[#262522]">
                        {r.title}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#5B574F]">
                        {r.detail}
                      </p>
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onNavigateTab(r.tab);
                          setOpen(false);
                        }}
                        aria-label={`Open ${r.tab} tab`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFFFFF]/80 text-[#5E7563] hover:bg-[#FFFFFF]"
                      >
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDismissReminder(r.id)}
                        aria-label={`Dismiss ${r.title}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFFFFF]/80 text-[#5B574F] hover:bg-[#FFFFFF] hover:text-[#262522]"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-3 border-t border-[#EFE9DF] pt-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#262522]">
                  {settings.browserEnabled && permission === 'granted' ? (
                    <Bell className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
                  ) : (
                    <BellOff className="h-3.5 w-3.5 text-[#5B574F]" aria-hidden="true" />
                  )}
                  <span>Browser alerts</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleBrowser()}
                  className={`min-h-[32px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    settings.browserEnabled && permission === 'granted'
                      ? 'bg-[#5E7563] text-white hover:bg-[#4B5F50]'
                      : 'border border-[#E6DFD3] bg-[#FAF7F2] text-[#262522] hover:bg-[#EFE9DF]'
                  }`}
                >
                  {settings.browserEnabled && permission === 'granted'
                    ? 'On'
                    : 'Turn on'}
                </button>
              </div>

              {notifyFeedback && (
                <p className="mt-2 rounded-lg bg-[#FAF7F2] px-2.5 py-1.5 text-[11px] text-[#5B574F]">
                  {notifyFeedback}
                </p>
              )}

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {CATEGORY_LABELS.map((cat) => {
                  const active = settings.categories[cat.id];
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleToggleCategory(cat.id)}
                      aria-pressed={active}
                      className={`min-h-[28px] rounded-lg px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#E6EDE7] text-[#2F4234]'
                          : 'bg-[#EFE9DF] text-[#5B574F] line-through opacity-75'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
