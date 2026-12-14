import { PauseCircle, Sparkles } from 'lucide-react';
import React from 'react';

interface TrialBannerProps {
  pausedForTightWeek?: boolean;
  onUnlockDemo: () => void;
  onResumeFromPause?: () => void;
  contextLabel?: string;
}

export const TrialBanner: React.FC<TrialBannerProps> = ({
  pausedForTightWeek = false,
  onUnlockDemo,
  onResumeFromPause,
  contextLabel,
}) => {
  return (
    <div className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          {contextLabel && (
            <p className="text-xs font-semibold text-[#2F4234]">{contextLabel}</p>
          )}
          <p className="text-sm leading-relaxed text-[#262522]">
            {pausedForTightWeek
              ? 'Paused for a tight week — no charge while paused. Your Pantry, Cooked Leftovers, 2-dinner preview, and Grocery List stay open.'
              : 'Free preview — start your 14-day free trial, then CAD $3.99/month (or CAD $39/year). Cancel or pause for a tight week anytime.'}
          </p>
        </div>

        {pausedForTightWeek && onResumeFromPause ? (
          <button
            type="button"
            onClick={onResumeFromPause}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#5E7563] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
          >
            <PauseCircle className="h-4 w-4" aria-hidden="true" />
            <span>Resume trial (demo)</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onUnlockDemo}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#5E7563] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4B5F50] whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Preview full trial (demo)</span>
          </button>
        )}
      </div>
    </div>
  );
};
