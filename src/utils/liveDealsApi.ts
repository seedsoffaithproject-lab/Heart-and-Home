import type { Deal, GroundedSource } from '../types';

export interface LiveFlyerSearchResult {
  postalCode: string;
  cityArea: string;
  weekLabel: string;
  syncedAt: string;
  liveCount: number;
  deals: Deal[];
  sources: GroundedSource[];
}

export async function searchLiveFlyerDeals(
  postalCode: string,
  refresh = false
): Promise<LiveFlyerSearchResult> {
  const response = await fetch('/api/deals/live-search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ postalCode, refresh }),
  });

  let payload: Record<string, unknown> = {};
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response
  }

  if (!response.ok) {
    const errorMsg =
      typeof payload.error === 'string' && payload.error.trim()
        ? payload.error.trim()
        : 'Unable to complete live web flyer search right now.';
    throw new Error(errorMsg);
  }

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
  };
}
