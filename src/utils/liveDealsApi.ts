import type { Deal, GroundedSource, LiveSearchMode } from '../types';
import {
  fetchExactFlippDealsFromBrowser,
  normalizePostalCode,
} from './flippMatcher';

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
  if (!normalizePostalCode(postalCode)) {
    throw new Error(
      'Please enter a valid Canadian postal code (for example, N2H 5A5 or N0J 1V0).'
    );
  }

  let response: Response | null = null;
  let networkError: unknown = null;

  try {
    response = await fetch('/api/deals/live-search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ postalCode, refresh, mode: requestMode }),
    });
  } catch (err) {
    networkError = err;
  }

  // Static deployments (e.g. Vercel without serverless functions) return 404/405 NOT_FOUND for /api/* routes.
  // Fall back directly to Flipp's CORS-enabled Canadian flyer feed so postal searches still work everywhere.
  if (!response) {
    try {
      return await fetchExactFlippDealsFromBrowser(postalCode);
    } catch {
      throw networkError instanceof Error
        ? networkError
        : new Error('Unable to reach the flyer feed right now. Please try again.');
    }
  }

  const rawText = await response.text();
  let payload: Record<string, unknown> = {};
  let parsedJson = false;
  try {
    payload = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    parsedJson = true;
  } catch {
    // Non-JSON error body from static host / proxy (e.g. Vercel NOT_FOUND)
  }

  const isMissingApiRoute =
    response.status === 404 ||
    response.status === 405 ||
    (!parsedJson && /NOT_FOUND|page could not be found/i.test(rawText));

  if (isMissingApiRoute) {
    return fetchExactFlippDealsFromBrowser(postalCode);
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
