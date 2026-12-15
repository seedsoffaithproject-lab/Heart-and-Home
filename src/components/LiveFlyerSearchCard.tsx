import {
  AlertCircle,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { AppState } from '../types';

interface LiveFlyerSearchCardProps {
  state: AppState;
  searching: boolean;
  error: string | null;
  onUpdatePostalCode: (postalCode: string) => void;
  onSearchLiveDeals: (postalCode?: string, refresh?: boolean) => Promise<void>;
  compact?: boolean;
}

export const LiveFlyerSearchCard: React.FC<LiveFlyerSearchCardProps> = ({
  state,
  searching,
  error,
  onUpdatePostalCode,
  onSearchLiveDeals,
  compact = false,
}) => {
  const [postalInput, setPostalInput] = useState(state.postalCode);

  useEffect(() => {
    setPostalInput(state.postalCode);
  }, [state.postalCode]);

  const liveDeals = (state.cachedLiveDeals ?? []).filter(
    (d) => d.source === 'live'
  );
  const hasLiveDeals = liveDeals.length > 0 && Boolean(state.liveDealsLastSynced);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = postalInput.trim().toUpperCase();
    if (!cleaned) return;
    onUpdatePostalCode(cleaned);
    void onSearchLiveDeals(cleaned, false);
  };

  return (
    <section
      aria-label="Live Web Flyer Search"
      className={`rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(38,37,34,0.04)] ${
        compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5'
      }`}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[#E6EDE7] text-[#2F4234]">
              <Globe className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#262522]">
              Live Local Weekly Flyers
            </h2>
            {hasLiveDeals && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E6EDE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F4234]">
                <Globe className="h-3 w-3" aria-hidden="true" />
                <span>
                  {liveDeals.length} live deals ·{' '}
                  {state.liveDealsSyncedPostalCode || state.postalCode}
                </span>
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#5B574F]">
            Enter your postal code (e.g., Kitchener <span className="font-semibold text-[#262522]">N2H 5A5</span> or Ottawa <span className="font-semibold text-[#262522]">K1P 1J1</span>) to search current-week deals at nearby supermarkets and build your meal plan around discounted ingredients.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap shrink-0 items-center gap-2"
        >
          <div className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
            <input
              type="text"
              value={postalInput}
              onChange={(e) => {
                const next = e.target.value.toUpperCase();
                setPostalInput(next);
                onUpdatePostalCode(next);
              }}
              placeholder="N2H 5A5"
              maxLength={7}
              aria-label="Canadian postal code for live flyer search"
              className="min-h-[42px] w-28 rounded-xl border border-[#E6DFD3] bg-[#EFE9DF] px-3 text-xs font-semibold uppercase tracking-wide text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:bg-[#FFFFFF] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={searching || !postalInput.trim()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-55 whitespace-nowrap"
          >
            {searching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {searching ? 'Searching live flyers...' : 'Search Live Flyers'}
            </span>
          </button>

          {hasLiveDeals && (
            <button
              type="button"
              disabled={searching}
              onClick={() => void onSearchLiveDeals(postalInput, true)}
              title="Force fresh web search"
              aria-label="Refresh live web flyer search"
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#5E7563] ${
                  searching ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          )}
        </form>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-[#E5C9A8] bg-[#F3E5CF] px-3.5 py-2.5 text-xs text-[#5C431E]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {hasLiveDeals && (
        <div className="mt-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3.5 py-2.5 text-xs text-[#5B574F]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              <strong className="font-semibold text-[#2F4234]">
                Deals retrieved via live web search
              </strong>
              {state.liveSearchCity ? ` · ${state.liveSearchCity}` : ''}
              {state.liveSearchWeekLabel ? ` · ${state.liveSearchWeekLabel}` : ''}
              {' '}· Approximate sale prices shown (verify exact store flyer in checkout).
            </p>
            {state.liveDealsLastSynced && (
              <span className="text-[11px] text-[#5B574F] tabular-nums">
                Updated{' '}
                {new Date(state.liveDealsLastSynced).toLocaleTimeString('en-CA', {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>

          {state.liveSearchSources && state.liveSearchSources.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[#5B574F]">
                Web sources:
              </span>
              {state.liveSearchSources.slice(0, 5).map((src) => {
                let host = src.url;
                try {
                  host = new URL(src.url).hostname.replace(/^www\./, '');
                } catch {
                  // keep raw
                }
                return (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-medium text-[#2F4234] transition-colors hover:bg-[#EFE9DF]"
                  >
                    <span className="max-w-[180px] truncate">
                      {src.title || host}
                    </span>
                    <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
