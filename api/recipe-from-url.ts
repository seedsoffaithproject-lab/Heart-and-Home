interface ApiRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

const MAX_URL_LENGTH = 2048;
const MAX_REDIRECT_HOPS = 3;
const MAX_HTML_BYTES = 1024 * 1024;
const FETCH_TIMEOUT_MS = 7000;

function isBlockedHostname(rawHost: string): boolean {
  const host = rawHost.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::' ||
    host === 'metadata.google.internal' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return true;
  }

  // Block integer, hex, or octal IP obfuscations
  if (/^\d+$/.test(host) || /^0x/i.test(host) || /^0\d+\./.test(host)) {
    return true;
  }

  // Block private, loopback, link-local, CGNAT, and unspecified IPv4 ranges
  if (
    /^0\./.test(host) ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host)
  ) {
    return true;
  }

  // Block IPv6 private, link-local, and IPv4-mapped literals
  if (
    host.includes(':') &&
    (/^(fc|fd)/i.test(host) ||
      /^fe80:/i.test(host) ||
      /^::ffff:/i.test(host))
  ) {
    return true;
  }

  return false;
}

function parseSafeExternalUrl(raw: string): URL | null {
  if (!raw || raw.length > MAX_URL_LENGTH) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }
  if (isBlockedHostname(parsed.hostname)) {
    return null;
  }
  return parsed;
}

function parseIsoDurationMinutes(val: unknown): number | null {
  if (typeof val !== 'string') return null;
  const m = val.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!m) return null;
  const days = Number(m[1] ?? 0);
  const hours = Number(m[2] ?? 0);
  const mins = Number(m[3] ?? 0);
  const total = days * 1440 + hours * 60 + mins;
  return total > 0 ? Math.min(240, total) : null;
}

function parseServings(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
    return Math.min(16, Math.round(val));
  }
  const str = Array.isArray(val)
    ? String(val[0] ?? '')
    : typeof val === 'string'
      ? val
      : '';
  const m = str.match(/\d+/);
  if (!m) return null;
  const n = Number(m[0]);
  return n > 0 ? Math.min(16, n) : null;
}

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&ndash;|&mdash;/g, '-')
    .replace(/&frac12;/g, '1/2')
    .replace(/&frac14;/g, '1/4')
    .replace(/&frac34;/g, '3/4')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#(\d+);/g, (_, num) => {
      const code = parseInt(num, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTagsAndDecode(str: string): string {
  return decodeEntities(str.replace(/<[^>]+>/g, ' '));
}

function extractInstructions(raw: unknown): string[] {
  const out: string[] = [];
  const visit = (node: unknown) => {
    if (!node || out.length >= 25) return;
    if (typeof node === 'string') {
      const cleaned = stripTagsAndDecode(node);
      if (cleaned) out.push(cleaned);
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (typeof node === 'object') {
      const obj = node as Record<string, unknown>;
      if (typeof obj.text === 'string') {
        visit(obj.text);
      } else if (Array.isArray(obj.itemListElement)) {
        visit(obj.itemListElement);
      }
    }
  };
  visit(raw);
  return out.slice(0, 20);
}

function findRecipeNode(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const hit = findRecipeNode(item);
      if (hit) return hit;
    }
    return null;
  }
  const obj = node as Record<string, unknown>;
  const t = obj['@type'];
  const types = Array.isArray(t) ? t : [t];
  if (
    types.some((x) => typeof x === 'string' && x.toLowerCase() === 'recipe')
  ) {
    return obj;
  }
  if (Array.isArray(obj['@graph'])) {
    return findRecipeNode(obj['@graph']);
  }
  return null;
}

function titleFromUrlPath(url: URL): string {
  const segments = url.pathname
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
  const candidate = [...segments]
    .reverse()
    .find((s) => !/^\d+$/.test(s) && s.length > 2);
  if (!candidate) return url.hostname.replace(/^www\./, '');
  const cleaned = candidate
    .replace(/\.(html?|php|aspx?)$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return url.hostname.replace(/^www\./, '');
  return cleaned.replace(/\b\w/g, (c) => c.toUpperCase());
}

async function fetchHtmlSafely(
  initialUrl: URL
): Promise<{ response: Response; finalUrl: URL } | null> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    const response = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
        'Accept-Language': 'en-CA,en;q=0.8',
        'User-Agent':
          'Mozilla/5.0 (compatible; HeartAndHomeRecipeImporter/1.0)',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (
      response.status >= 300 &&
      response.status < 400 &&
      response.headers.get('location')
    ) {
      const location = response.headers.get('location')!;
      let nextUrl: URL;
      try {
        nextUrl = new URL(location, currentUrl);
      } catch {
        return null;
      }
      const safeNext = parseSafeExternalUrl(nextUrl.toString());
      if (!safeNext) return null;
      currentUrl = safeNext;
      continue;
    }

    return { response, finalUrl: currentUrl };
  }
  return null;
}

async function readCappedText(response: Response): Promise<string> {
  if (!response.body) {
    return (await response.text()).slice(0, MAX_HTML_BYTES);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let total = 0;
  let result = '';
  try {
    while (total < MAX_HTML_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        result += decoder.decode(value, { stream: true });
      }
    }
    result += decoder.decode();
  } finally {
    await reader.cancel().catch(() => {});
  }
  return result.slice(0, MAX_HTML_BYTES);
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const rawParam = req.query?.url;
  const rawUrl = (Array.isArray(rawParam) ? rawParam[0] : rawParam ?? '').trim();
  const parsedUrl = parseSafeExternalUrl(rawUrl);

  if (!parsedUrl) {
    res.status(400).json({
      error:
        'Please paste a valid public recipe link starting with https:// or http://.',
    });
    return;
  }

  try {
    const result = await fetchHtmlSafely(parsedUrl);
    if (!result || !result.response.ok) {
      res.status(422).json({
        error:
          'Could not auto-read that page (some sites block automated readers). Try pasting the recipe text below or enter a title to save the link.',
        sourceUrl: parsedUrl.toString(),
      });
      return;
    }

    const contentType = (
      result.response.headers.get('content-type') ?? ''
    ).toLowerCase();
    if (
      contentType &&
      !contentType.includes('text/html') &&
      !contentType.includes('application/xhtml') &&
      !contentType.includes('text/plain') &&
      !contentType.includes('application/xml')
    ) {
      res.status(422).json({
        error: 'That link does not appear to be a web recipe page.',
        sourceUrl: result.finalUrl.toString(),
      });
      return;
    }

    const html = await readCappedText(result.response);

    let recipeObj: Record<string, unknown> | null = null;
    const jsonLdMatches = html.matchAll(
      /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
    );
    for (const match of jsonLdMatches) {
      try {
        const parsed = JSON.parse(match[1].trim());
        const found = findRecipeNode(parsed);
        if (found) {
          recipeObj = found;
          break;
        }
      } catch {
        // Skip malformed JSON-LD blocks
      }
    }

    const ogTitleMatch =
      html.match(
        /<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i
      ) ??
      html.match(
        /<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:title["']/i
      );
    const twitterTitleMatch =
      html.match(
        /<meta[^>]*name=["']twitter:title["'][^>]*content=["']([^"']+)["']/i
      ) ??
      html.match(
        /<meta[^>]*content=["']([^"']+)["'][^>]*name=["']twitter:title["']/i
      );
    const htmlTitleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const rawFallbackTitle = stripTagsAndDecode(
      ogTitleMatch?.[1] ?? twitterTitleMatch?.[1] ?? htmlTitleMatch?.[1] ?? ''
    )
      .replace(/\s*(?:[|\u2013\u2014]|\s-\s)\s*[^|\u2013\u2014]{2,40}$/, '')
      .trim();
    const fallbackTitle = rawFallbackTitle || titleFromUrlPath(result.finalUrl);

    if (!recipeObj) {
      res.setHeader(
        'Cache-Control',
        'public, s-maxage=1800, stale-while-revalidate=86400'
      );
      res.status(200).json({
        imported: Boolean(rawFallbackTitle),
        sourceUrl: result.finalUrl.toString(),
        title: fallbackTitle,
        prepMinutes: 30,
        servings: 4,
        ingredients: [],
        steps: [],
      });
      return;
    }

    const title =
      typeof recipeObj.name === 'string' && recipeObj.name.trim()
        ? stripTagsAndDecode(recipeObj.name)
        : fallbackTitle;

    const totalMins = parseIsoDurationMinutes(recipeObj.totalTime);
    const prepPart = parseIsoDurationMinutes(recipeObj.prepTime) ?? 0;
    const cookPart = parseIsoDurationMinutes(recipeObj.cookTime) ?? 0;
    const combinedMins =
      prepPart + cookPart > 0 ? Math.min(240, prepPart + cookPart) : null;
    const prepMinutes = totalMins ?? combinedMins ?? 30;

    const servings = parseServings(recipeObj.recipeYield) ?? 4;

    const rawIngredients = Array.isArray(recipeObj.recipeIngredient)
      ? recipeObj.recipeIngredient
      : [];
    const ingredients = rawIngredients
      .filter((x): x is string => typeof x === 'string')
      .map((x) => stripTagsAndDecode(x))
      .filter(Boolean)
      .slice(0, 35);

    const steps = extractInstructions(recipeObj.recipeInstructions);

    res.setHeader(
      'Cache-Control',
      'public, s-maxage=3600, stale-while-revalidate=86400'
    );
    res.status(200).json({
      imported: true,
      sourceUrl: result.finalUrl.toString(),
      title,
      prepMinutes,
      servings,
      ingredients,
      steps,
    });
  } catch {
    res.status(422).json({
      error:
        'Could not reach that recipe link right now. Try pasting the recipe text below or enter a title to save the link.',
      sourceUrl: parsedUrl.toString(),
    });
  }
}
