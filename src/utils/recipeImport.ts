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
  { stapleId: 'halal-chicken-breast', keywords: ['chicken breast'] },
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

function matchIngredientsToStaples(lines: string[]): {
  matchedStapleIds: string[];
  extraIngredients: string[];
} {
  const validStapleIds = new Set(STAPLES.map((s) => s.id));
  const matched = new Set<string>();
  const extras: string[] = [];

  for (const line of lines) {
    const lower = line.toLowerCase();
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
      extras.push(line);
    }
  }

  return {
    matchedStapleIds: Array.from(matched),
    extraIngredients: extras,
  };
}

export async function fetchRecipeMetadataFromUrl(
  rawUrl: string
): Promise<ImportedRecipeDraft> {
  const normalized = normalizeHttpUrl(rawUrl);
  if (!normalized) {
    throw new Error('Please paste a valid recipe link (for example, https://...).');
  }

  try {
    const res = await fetch(
      `/api/recipe-from-url?url=${encodeURIComponent(normalized)}`
    );
    const data = (await res.json()) as {
      error?: string;
      sourceUrl?: string;
      title?: string;
      prepMinutes?: number;
      servings?: number;
      ingredients?: string[];
      steps?: string[];
    };

    if (!res.ok) {
      let hostLabel = 'Saved Web Recipe';
      try {
        hostLabel = new URL(normalized).hostname.replace(/^www\./, '');
      } catch {
        // ignore
      }
      return {
        sourceUrl: normalized,
        title: hostLabel,
        prepMinutes: 30,
        servings: 4,
        matchedStapleIds: [],
        extraIngredients: [],
        steps: [],
        warning:
          data.error ??
          'Could not auto-fill from that link — enter a name below and save it anyway!',
      };
    }

    const rawIngs = Array.isArray(data.ingredients) ? data.ingredients : [];
    const { matchedStapleIds, extraIngredients } =
      matchIngredientsToStaples(rawIngs);

    return {
      sourceUrl: data.sourceUrl ?? normalized,
      title: data.title?.trim() || 'Saved Web Recipe',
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
      steps: Array.isArray(data.steps) ? data.steps : [],
      warning:
        rawIngs.length === 0
          ? 'Link read! Add any key ingredients or steps below if needed.'
          : undefined,
    };
  } catch {
    return {
      sourceUrl: normalized,
      title: '',
      prepMinutes: 30,
      servings: 4,
      matchedStapleIds: [],
      extraIngredients: [],
      steps: [],
      warning:
        'Offline or site unreachable — type a recipe title below and save the link to Favorites.',
    };
  }
}
