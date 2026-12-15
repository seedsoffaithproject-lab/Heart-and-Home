import { ExternalLink, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';

const FLASHFOOD_TIP_DISMISSED_KEY = 'hh_flashfood_tip_dismissed';
const FLASHFOOD_DISMISS_EVENT = 'hh-flashfood-tip-dismissed';

const PARTICIPATING_LOBLAW_PATTERNS = [
  'no frills',
  'loblaws',
  'real canadian superstore',
  'superstore',
  'zehrs',
  'your independent grocer',
  'independent grocer',
  'wholesale club',
];

export function isFlashfoodParticipatingStore(
  storeName?: string | null
): boolean {
  if (!storeName) return false;
  const normalized = storeName.trim().toLowerCase();
  if (!normalized) return false;
  return PARTICIPATING_LOBLAW_PATTERNS.some((pattern) =>
    normalized.includes(pattern)
  );
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(FLASHFOOD_TIP_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

interface FlashfoodTipBannerProps {
  storeName?: string | null;
  className?: string;
}

export const FlashfoodTipBanner: React.FC<FlashfoodTipBannerProps> = ({
  storeName,
  className = '',
}) => {
  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed());

  useEffect(() => {
    const syncDismissed = () => setDismissed(readDismissed());
    window.addEventListener(FLASHFOOD_DISMISS_EVENT, syncDismissed);
    return () => {
      window.removeEventListener(FLASHFOOD_DISMISS_EVENT, syncDismissed);
    };
  }, []);

  if (dismissed || !isFlashfoodParticipatingStore(storeName)) {
    return null;
  }

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(FLASHFOOD_TIP_DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage quota errors
    }
    setDismissed(true);
    window.dispatchEvent(new Event(FLASHFOOD_DISMISS_EVENT));
  };

  return (
    <aside
      aria-label="Flashfood Zone Tip"
      className={`flex items-start justify-between gap-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3.5 py-2.5 text-xs text-[#262522] ${className}`.trim()}
    >
      <p className="min-w-0 leading-relaxed text-[#5B574F]">
        <span className="font-semibold text-[#262522]">
          💡 Flashfood Tip:
        </span>{' '}
        Check the Flashfood app before shopping here for up to 50% off meat,
        dairy &amp; $5 produce boxes{' '}
        <a
          href="https://www.flashfood.com"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 font-semibold text-[#5E7563] underline decoration-[#5E7563]/40 underline-offset-2 hover:text-[#4B5F50] whitespace-nowrap"
        >
          <span>Check Locations</span>
          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
        </a>
      </p>

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss Flashfood Zone Tip"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[#5B574F] transition-colors hover:bg-[#EFE9DF] hover:text-[#262522]"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </aside>
  );
};
