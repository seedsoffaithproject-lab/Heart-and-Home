import type { Deal, GroundedSource, LiveSearchMode } from '../types';

export interface LiveFlyerSearchResult {
  postalCode: string;
  cityArea: string;
  weekLabel: string;
  syncedAt: string;
  liveCount: number;
  deals: Deal[];
  sources: GroundedSource[];
  mode: LiveSearchMode;
}

export async function searchLiveFlyerDeals(
  postalCode: string,
  refresh = false,
  requestMode: 'auto' | 'estimate_only' = 'auto'
): Promise<LiveFlyerSearchResult> {
  const response = await fetch('/api/deals/live-search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ postalCode, refresh, mode: requestMode }),
  });

  const rawText = await response.text();
  let payload: Record<string, unknown> = {};
  try {
    payload = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
  } catch {
    // Non-JSON error body from upstream/proxy
  }

  if (!response.ok) {
    const errorMsg =
      typeof payload.error === 'string' && payload.error.trim()
        ? payload.error.trim()
        : rawText.trim() || `HTTP ${response.status} ${response.statusText}`.trim();
    throw new Error(errorMsg);
  }

  const mode: LiveSearchMode =
    payload.mode === 'exact_flyer'
      ? 'exact_flyer'
      : payload.mode === 'estimated_regional'
      ? 'estimated_regional'
      : 'live_search';

  return {
    postalCode:
      typeof payload.postalCode === 'string' ? payload.postalCode : postalCode,
    cityArea: typeof payload.cityArea === 'string' ? payload.cityArea : '',
    weekLabel: typeof payload.weekLabel === 'string' ? payload.weekLabel : '',
    syncedAt:
      typeof payload.syncedAt === 'string'
        ? payload.syncedAt
        : new Date().toISOString(),
    liveCount: typeof payload.liveCount === 'number' ? payload.liveCount : 0,
    deals: Array.isArray(payload.deals) ? (payload.deals as Deal[]) : [],
    sources: Array.isArray(payload.sources)
      ? (payload.sources as GroundedSource[])
      : [],
    mode,
  };
}
