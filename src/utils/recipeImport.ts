import { STAPLES } from './planner';

export interface ImportedRecipeDraft {
  sourceUrl: string;
  title: string;
  prepMinutes: number;
  servings: number;
  matchedStapleIds: string[];
  extraIngredients: string[];
  steps: string[];
  warning?: string;
  importedVia?: 'server' | 'reader' | 'text' | 'slug';
}

export function isSafeHttpUrl(url?: string): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractTitleFromUrlSlug(normalizedUrl: string): string {
  try {
    const parsed = new URL(normalizedUrl);
    const segments = parsed.pathname
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    const candidate = [...segments]
      .reverse()
      .find((s) => !/^\d+$/.test(s) && s.length > 2);
    if (!candidate) {
      return parsed.hostname.replace(/^www\./, '');
    }
    const cleaned = decodeURIComponent(candidate)
      .replace(/\.(html?|php|aspx?)$/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) {
      return parsed.hostname.replace(/^www\./, '');
    }
    return cleaned.replace(/\b\w/g, (c) => c.toUpperCase());
  } catch {
    return '';
  }
}

const STAPLE_MATCH_HINTS: Array<{ stapleId: string; keywords: string[] }> = [
  { stapleId: 'yellow-onions', keywords: ['yellow onion', 'onion'] },
  { stapleId: 'carrots', keywords: ['carrot'] },
  { stapleId: 'celery', keywords: ['celery'] },
  { stapleId: 'green-cabbage', keywords: ['cabbage'] },
  { stapleId: 'russet-potatoes', keywords: ['russet potato', 'potato'] },
  { stapleId: 'garlic', keywords: ['garlic'] },
  { stapleId: 'spinach', keywords: ['spinach'] },
  { stapleId: 'bell-peppers', keywords: ['bell pepper', 'sweet pepper'] },
  { stapleId: 'lemons', keywords: ['lemon'] },
  { stapleId: 'extra-firm-tofu', keywords: ['tofu'] },
  { stapleId: 'eggs', keywords: ['egg'] },
  { stapleId: 'milk', keywords: ['milk'] },
  { stapleId: 'butter', keywords: ['butter'] },
  { stapleId: 'cheddar-cheese', keywords: ['cheddar'] },
  { stapleId: 'plain-yogurt', keywords: ['greek yogurt', 'plain yogurt'] },
  { stapleId: 'sour-cream', keywords: ['sour cream'] },
  { stapleId: 'chicken-thighs', keywords: ['chicken thigh'] },
  { stapleId: 'chicken-drumsticks', keywords: ['drumstick'] },
  { stapleId: 'ground-beef', keywords: ['ground beef'] },
  { stapleId: 'chicken-breasts', keywords: ['chicken breast'] },
  { stapleId: 'mild-sausages', keywords: ['sausage'] },
  { stapleId: 'long-grain-rice', keywords: ['white rice', 'long-grain rice', 'rice'] },
  { stapleId: 'spaghetti-pasta', keywords: ['spaghetti', 'pasta'] },
  { stapleId: 'black-beans', keywords: ['black bean'] },
  { stapleId: 'chickpeas', keywords: ['chickpea', 'garbanzo'] },
  { stapleId: 'red-lentils', keywords: ['red lentil', 'lentil'] },
  { stapleId: 'diced-tomatoes', keywords: ['diced tomato', 'crushed tomato'] },
  { stapleId: 'vegetable-broth', keywords: ['vegetable broth', 'chicken broth', 'broth'] },
  { stapleId: 'flour-tortillas', keywords: ['flour tortilla'] },
  { stapleId: 'corn-tortillas', keywords: ['corn tortilla'] },
  { stapleId: 'tortilla-chips', keywords: ['tortilla chip'] },
  { stapleId: 'frozen-peas', keywords: ['peas'] },
  { stapleId: 'frozen-mixed-veg', keywords: ['mixed vegetable'] },
  { stapleId: 'frozen-corn', keywords: ['corn'] },
  { stapleId: 'frozen-broccoli', keywords: ['broccoli'] },
];

export function matchIngredientsToStaples(lines: string[]): {
  matchedStapleIds: string[];
  extraIngredients: string[];
} {
  const validStapleIds = new Set(STAPLES.map((s) => s.id));
  const matched = new Set<string>();
  const extras: string[] = [];

  for (const line of lines) {
    const cleaned = line.trim();
    if (!cleaned) continue;
    const lower = cleaned.toLowerCase();
    let hitId: string | null = null;
    for (const hint of STAPLE_MATCH_HINTS) {
      if (
        validStapleIds.has(hint.stapleId) &&
        hint.keywords.some((kw) => lower.includes(kw))
      ) {
        hitId = hint.stapleId;
        break;
      }
    }
    if (hitId) {
      matched.add(hitId);
    } else {
      extras.push(cleaned);
    }
  }

  return {
    matchedStapleIds: Array.from(matched),
    extraIngredients: extras,
  };
}

function cleanMarkdownLine(line: string): string {
  return line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/[\u25A0-\u25FF\u2610-\u2612\u2022\u2023\u25E6]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanSiteSuffix(title: string): string {
  return title
    .replace(/\s*(?:[|\u2013\u2014]|\s-\s)\s*[^|\u2013\u2014]{2,40}$/, '')
    .trim();
}

function parseMinutesFromLabel(text: string): number | null {
  const hrMin = text.match(
    /(?:(\d+)\s*(?:hours?|hrs?|hr|h))?\s*(?:(\d+)\s*(?:minutes?|mins?|min|m))?/i
  );
  if (!hrMin || (!hrMin[1] && !hrMin[2])) return null;
  const total = Number(hrMin[1] ?? 0) * 60 + Number(hrMin[2] ?? 0);
  if (total < 1 || total > 600) return null;
  return Math.min(240, total);
}

const INGREDIENTS_HEADING_RE =
  /^(?:#{1,5}\s*)?(?:recipe\s+)?ingredients(?:\s*(?:list|you'?ll\s+need))?\s*:?\s*$/i;
const INSTRUCTIONS_HEADING_RE =
  /^(?:#{1,5}\s*)?(?:instructions|directions|method|preparation|cooking\s+steps|steps|how\s+to\s+make(?:\s+it)?)\s*:?\s*$/i;
const STOP_SECTION_RE =
  /^(?:#{1,5}\s*)?(?:notes|recipe\s+notes|nutrition(?:al)?(?:\s+info(?:rmation)?)?|equipment|tools|video|rate\s+this\s+recipe|did\s+you\s+make\s+this|tried\s+this\s+recipe|more\s+recipes|related(?:\s+recipes)?|leave\s+a\s+comment|comments|share(?:\s+this)?|print\s+recipe|pin\s+recipe|storage|substitutions?|tips|faq)\b/i;

const NOISE_LINE_RE =
  /^(?:jump to recipe|print recipe|pin recipe|save recipe|rate recipe|skip to content|advertisement|cookie|sign up|subscribe|newsletter|follow us|us customary|metric|1x|2x|3x|servings?:|yield:|prep time:?|cook time:?|total time:?|course:?|cuisine:?|author:?|calories:?|keyword:?|keywords:?)/i;

const MEASURE_LINE_RE =
  /^(?:\d+(?:\s+\d+\/\d+|\/\d+|\.\d+)?|[\u00BC-\u00BE\u2150-\u215E])\s*(?:cups?|tbsp|tablespoons?|tsp|teaspoons?|oz|ounces?|lb|lbs|pounds?|g|grams?|kg|ml|l|liters?|litres?|cloves?|cans?|packages?|pkgs?|bunches?|stalks?|slices?|pieces?|sprigs?|pinch|dash|small|medium|large|fresh|dried|chopped|diced|minced|sliced|whole|to taste)?\b/i;

export function parseRecipeText(
  rawText: string,
  sourceUrl = ''
): ImportedRecipeDraft {
  const rawLines = rawText.replace(/\r\n/g, '\n').split('\n');
  let title = '';
  let totalMinutes: number | null = null;
  let prepPart = 0;
  let cookPart = 0;
  let servings: number | null = null;

  const bodyLines: string[] = [];
  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      bodyLines.push('');
      continue;
    }

    if (/^title:\s*/i.test(trimmed)) {
      if (!title) {
        title = cleanSiteSuffix(cleanMarkdownLine(trimmed.replace(/^title:\s*/i, '')));
      }
      continue;
    }
    if (/^url source:\s*/i.test(trimmed)) continue;
    if (/^published time:\s*/i.test(trimmed)) continue;
    if (/^markdown content:\s*$/i.test(trimmed)) continue;

    // Extract time/servings hints from metadata lines anywhere in the top half
    const clean = cleanMarkdownLine(trimmed);
    const totalMatch = clean.match(/total\s*time\s*:?\s*(.+)$/i);
    if (totalMatch && !totalMinutes) {
      const m = parseMinutesFromLabel(totalMatch[1]);
      if (m) totalMinutes = m;
    }
    const prepMatch = clean.match(/prep\s*time\s*:?\s*(.+)$/i);
    if (prepMatch && !prepPart) {
      const m = parseMinutesFromLabel(prepMatch[1]);
      if (m) prepPart = m;
    }
    const cookMatch = clean.match(/cook\s*time\s*:?\s*(.+)$/i);
    if (cookMatch && !cookPart) {
      const m = parseMinutesFromLabel(cookMatch[1]);
      if (m) cookPart = m;
    }
    const servMatch = clean.match(/(?:servings?|serves|yield)\s*:?\s*(\d+)/i);
    if (servMatch && !servings) {
      const n = Number(servMatch[1]);
      if (n > 0) servings = Math.min(16, n);
    }

    bodyLines.push(trimmed);
  }

  let section: 'none' | 'ingredients' | 'steps' = 'none';
  const ingredients: string[] = [];
  const steps: string[] = [];
  let bestHeadingTitle = '';

  for (const raw of bodyLines) {
    if (!raw) continue;
    // Skip markdown image-only lines
    if (/^!\[[^\]]*\]\([^)]*\)$/.test(raw)) continue;

    const clean = cleanMarkdownLine(raw);
    if (!clean) continue;

    const isHeading = /^#{1,5}\s+/.test(raw);
    const headingText = clean.replace(/^#{1,5}\s+/, '').trim();

    if (INGREDIENTS_HEADING_RE.test(headingText)) {
      section = 'ingredients';
      continue;
    }
    if (INSTRUCTIONS_HEADING_RE.test(headingText)) {
      section = 'steps';
      continue;
    }
    if (STOP_SECTION_RE.test(headingText)) {
      if (section === 'steps' && steps.length > 0) {
        section = 'none';
      } else if (section === 'ingredients' && ingredients.length > 0) {
        section = 'none';
      }
      continue;
    }
    if (isHeading && headingText.length >= 3 && headingText.length <= 90) {
      if (!bestHeadingTitle && !NOISE_LINE_RE.test(headingText)) {
        bestHeadingTitle = cleanSiteSuffix(headingText);
      }
      // A new major markdown heading after collecting steps/ingredients ends that block
      if (
        (section === 'ingredients' && ingredients.length >= 2) ||
        (section === 'steps' && steps.length >= 2)
      ) {
        // Keep subheadings like "For the sauce" inside ingredients
        if (!/^for\s+the\b/i.test(headingText)) {
          section = 'none';
        }
      }
      continue;
    }

    if (NOISE_LINE_RE.test(headingText)) continue;

    // Strip leading bullet or numbering
    const strippedBullet = headingText
      .replace(/^[-*+]\s+/, '')
      .replace(/^\[\s*[xX ]?\s*\]\s*/, '')
      .trim();
    const strippedStep = strippedBullet.replace(/^\d+[.)]\s+/, '').trim();

    if (section === 'ingredients') {
      if (
        strippedBullet.length >= 2 &&
        strippedBullet.length <= 140 &&
        !/^={3,}$|^-{3,}$/.test(strippedBullet)
      ) {
        ingredients.push(strippedBullet);
      }
    } else if (section === 'steps') {
      if (
        strippedStep.length >= 8 &&
        strippedStep.length <= 500 &&
        !/^={3,}$|^-{3,}$/.test(strippedStep)
      ) {
        steps.push(strippedStep);
      }
    }
  }

  // Fallback heuristics for pasted recipe text without explicit section headings
  if (ingredients.length === 0 && steps.length === 0) {
    for (const raw of bodyLines) {
      if (!raw || /^!\[/.test(raw)) continue;
      const clean = cleanMarkdownLine(raw).replace(/^#{1,5}\s+/, '').trim();
      if (!clean || NOISE_LINE_RE.test(clean) || /^={3,}$|^-{3,}$/.test(clean)) {
        continue;
      }

      const bulletText = clean.replace(/^[-*+]\s+/, '').trim();
      if (/^\d+[.)]\s+/.test(clean) && clean.length >= 16) {
        steps.push(clean.replace(/^\d+[.)]\s+/, '').trim());
      } else if (
        (/^[-*+]\s+/.test(raw) || MEASURE_LINE_RE.test(bulletText)) &&
        bulletText.length >= 3 &&
        bulletText.length <= 110
      ) {
        ingredients.push(bulletText);
      } else if (!title && clean.length >= 4 && clean.length <= 80) {
        title = cleanSiteSuffix(clean);
      }
    }
  }

  const finalTitle =
    title ||
    bestHeadingTitle ||
    (sourceUrl ? extractTitleFromUrlSlug(sourceUrl) : '') ||
    'Saved Web Recipe';

  const combined =
    prepPart + cookPart > 0 ? Math.min(240, prepPart + cookPart) : null;
  const prepMinutes = totalMinutes ?? combined ?? 30;
  const trimmedIngs = ingredients.slice(0, 35);
  const trimmedSteps = steps.slice(0, 20);
  const { matchedStapleIds, extraIngredients } =
    matchIngredientsToStaples(trimmedIngs);

  return {
    sourceUrl,
    title: finalTitle,
    prepMinutes,
    servings: servings ?? 4,
    matchedStapleIds,
    extraIngredients,
    steps: trimmedSteps,
    importedVia: 'text',
    warning:
      trimmedIngs.length === 0 && trimmedSteps.length === 0
        ? 'Could not spot an ingredients list — review the title and add ingredients below if needed.'
        : undefined,
  };
}

async function fetchViaCorsReader(
  normalizedUrl: string
): Promise<ImportedRecipeDraft | null> {
  try {
    const readerUrl = `https://r.jina.ai/${normalizedUrl}`;
    const res = await fetch(readerUrl, {
      method: 'GET',
      headers: { Accept: 'text/plain' },
      signal: AbortSignal.timeout(8500),
    });
    if (!res.ok) return null;
    const text = (await res.text()).slice(0, 250_000);
    if (!text.trim()) return null;

    // Avoid treating bot-check error pages as recipes
    if (
      /just a moment\.\.\.|attention required! \| cloudflare|enable javascript and cookies|access denied/i.test(
        text.slice(0, 1200)
      )
    ) {
      return null;
    }

    const parsed = parseRecipeText(text, normalizedUrl);
    return {
      ...parsed,
      importedVia: 'reader',
    };
  } catch {
    return null;
  }
}

export async function fetchRecipeMetadataFromUrl(
  rawUrl: string
): Promise<ImportedRecipeDraft> {
  const normalized = normalizeHttpUrl(rawUrl);
  if (!normalized) {
    throw new Error('Please paste a valid recipe link (for example, https://...).');
  }

  const slugTitle = extractTitleFromUrlSlug(normalized);
  let serverDraft: ImportedRecipeDraft | null = null;

  // 1. Try our server / Vercel serverless endpoint first (fast JSON-LD parser)
  try {
    const res = await fetch(
      `/api/recipe-from-url?url=${encodeURIComponent(normalized)}`,
      { signal: AbortSignal.timeout(8500) }
    );
    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    if (contentType.includes('application/json')) {
      const data = (await res.json()) as {
        error?: string;
        imported?: boolean;
        sourceUrl?: string;
        title?: string;
        prepMinutes?: number;
        servings?: number;
        ingredients?: string[];
        steps?: string[];
      };

      if (res.ok) {
        const rawIngs = Array.isArray(data.ingredients) ? data.ingredients : [];
        const rawSteps = Array.isArray(data.steps) ? data.steps : [];
        const { matchedStapleIds, extraIngredients } =
          matchIngredientsToStaples(rawIngs);
        serverDraft = {
          sourceUrl: data.sourceUrl ?? normalized,
          title: data.title?.trim() || slugTitle || 'Saved Web Recipe',
          prepMinutes:
            typeof data.prepMinutes === 'number' && data.prepMinutes > 0
              ? data.prepMinutes
              : 30,
          servings:
            typeof data.servings === 'number' && data.servings > 0
              ? data.servings
              : 4,
          matchedStapleIds,
          extraIngredients,
          steps: rawSteps,
          importedVia: 'server',
        };

        // Complete recipe extracted from JSON-LD — return right away
        if (rawIngs.length > 0) {
          return serverDraft;
        }
      }
    }
  } catch {
    // Fall through to CORS reader fallback
  }

  // 2. Fallback to browser-accessible readable-text proxy (works on static hosts & JS pages)
  const readerDraft = await fetchViaCorsReader(normalized);
  if (
    readerDraft &&
    (readerDraft.matchedStapleIds.length > 0 ||
      readerDraft.extraIngredients.length > 0 ||
      readerDraft.steps.length > 0)
  ) {
    return {
      sourceUrl: serverDraft?.sourceUrl ?? normalized,
      title:
        serverDraft?.title &&
        serverDraft.title !== slugTitle &&
        serverDraft.title !== 'Saved Web Recipe'
          ? serverDraft.title
          : readerDraft.title || slugTitle || 'Saved Web Recipe',
      prepMinutes:
        serverDraft && serverDraft.prepMinutes !== 30
          ? serverDraft.prepMinutes
          : readerDraft.prepMinutes,
      servings:
        serverDraft && serverDraft.servings !== 4
          ? serverDraft.servings
          : readerDraft.servings,
      matchedStapleIds: readerDraft.matchedStapleIds,
      extraIngredients: readerDraft.extraIngredients,
      steps:
        readerDraft.steps.length > 0
          ? readerDraft.steps
          : (serverDraft?.steps ?? []),
      importedVia: 'reader',
    };
  }

  // 3. If server gave us at least a real page title, use that
  if (serverDraft) {
    return {
      ...serverDraft,
      warning:
        'Found the title, but no ingredient list was auto-detected. Try "Paste recipe text instead" below or add ingredients manually.',
    };
  }

  // 4. Last resort: clean URL-slug title fallback so user isn't stuck with a blank field
  return {
    sourceUrl: normalized,
    title: slugTitle,
    prepMinutes: 30,
    servings: 4,
    matchedStapleIds: [],
    extraIngredients: [],
    steps: [],
    importedVia: 'slug',
    warning:
      'That site blocked automatic reading — we filled in a starter title from the link. You can also tap "Paste recipe text instead" below to auto-fill ingredients and steps.',
  };
}
