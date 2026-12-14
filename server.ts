import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type StoreBanner =
  | 'No Frills'
  | 'FreshCo'
  | 'Food Basics'
  | 'Walmart'
  | 'Giant Tiger'
  | 'Shoppers Drug Mart';

interface StapleRecord {
  id: string;
  name: string;
  aisle: string;
  packageSize: string;
}

interface DealRecord {
  id: string;
  stapleId: string;
  banner: StoreBanner;
  brandName: string;
  exactSizeWeight: string;
  regularPrice: number;
  salePrice: number;
  validDates: string;
  source?: 'live' | 'estimate';
  flyerTitle?: string;
  saleStory?: string;
  flyerUrl?: string;
  clippingImageUrl?: string;
}

interface FlippItem {
  id?: string | number;
  flyer_id?: string | number;
  flyer_item_id?: string | number;
  name?: string;
  merchant_name?: string;
  current_price?: number | null;
  pre_price_text?: string | null;
  sale_story?: string | null;
  valid_from?: string | null;
  valid_to?: string | null;
  item_type?: string | null;
  clipping_image_url?: string | null;
  clean_image_url?: string | null;
}

interface CacheEntry {
  postalCode: string;
  syncedAt: string;
  expiresAt: number;
  liveCount: number;
  deals: DealRecord[];
}

const PORT = 3000;
const CACHE_TTL_MS = 15 * 60 * 1000;
const UPSTREAM_SEARCH_BASE = 'https://backflipp.wishabi.com/flipp/items/search';
const ALLOWED_BANNERS = new Set<StoreBanner>([
  'No Frills',
  'FreshCo',
  'Food Basics',
  'Walmart',
  'Giant Tiger',
  'Shoppers Drug Mart',
]);

const OFFICIAL_STORE_FLYER_URLS: Record<StoreBanner, string> = {
  'No Frills': 'https://www.nofrills.ca/en/print-flyer',
  FreshCo: 'https://www.freshco.com/flyer',
  'Food Basics': 'https://www.foodbasics.ca/flyer',
  Walmart: 'https://www.walmart.ca/flyer',
  'Giant Tiger': 'https://www.gianttiger.com/collections/flyers-and-deals',
  'Shoppers Drug Mart': 'https://www.shoppersdrugmart.ca/en/offers-and-flyers',
};

const CANADIAN_POSTAL_REGEX =
  /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\s?\d[ABCEGHJ-NPRSTV-Z]\d$/i;

const staplesJson: StapleRecord[] = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'src/data/staples.json'), 'utf-8')
);
const baselineDealsJson: DealRecord[] = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'src/data/deals.json'), 'utf-8')
);

const stapleById = new Map<string, StapleRecord>(
  staplesJson.map((s) => [s.id, s])
);

const SEARCH_QUERIES = [
  'yellow onions',
  'carrots',
  'celery',
  'cabbage',
  'russet potatoes',
  'garlic',
  'baby spinach',
  'bell peppers',
  'lemons',
  'tofu',
  'large eggs',
  'milk',
  'butter',
  'cheddar cheese',
  'greek yogurt',
  'sour cream',
  'chicken',
  'ground beef',
  'italian sausage',
  'white rice',
  'spaghetti',
  'black beans',
  'chickpeas',
  'lentils',
  'diced tomatoes',
  'broth',
  'tortillas',
  'tostitos',
  'frozen vegetables',
  'toilet paper',
  'paper towels',
  'dish soap',
  'laundry detergent',
  'toothpaste',
  'shampoo',
  'garbage bags',
  'cat litter',
  'pet food',
];

interface StapleMatchRule {
  stapleId: string;
  includeAll: RegExp[];
  excludeAny?: RegExp[];
}

const STAPLE_RULES: StapleMatchRule[] = [
  {
    stapleId: 'yellow-onions',
    includeAll: [/\byellow onion|\bonions?\b/i],
    excludeAny: [
      /green onion|scallion|onion ring|french onion|dip|soup|chips|powder|crispy|bun|bagel|burger/i,
    ],
  },
  {
    stapleId: 'carrots',
    includeAll: [/\bcarrots?\b/i],
    excludeAny: [/cake|juice|baby food|pouch|muffin|soup/i],
  },
  {
    stapleId: 'celery',
    includeAll: [/\bcelery\b/i],
    excludeAny: [/salt|seed|soup|juice/i],
  },
  {
    stapleId: 'green-cabbage',
    includeAll: [/\bcabbage\b/i],
    excludeAny: [/roll|rolls|coleslaw kit|salad kit|soup|kimchi/i],
  },
  {
    stapleId: 'russet-potatoes',
    includeAll: [/\brusset|\bpotato(es)?\b/i],
    excludeAny: [/chips|fries|french fr|hash|mash|salad|scalloped|gnocchi|sweet potato/i],
  },
  {
    stapleId: 'garlic',
    includeAll: [/\bgarlic\b/i],
    excludeAny: [/bread|butter|sauce|powder|salt|naan|baguette|sausage|seasoning|knot/i],
  },
  {
    stapleId: 'spinach',
    includeAll: [/\bspinach\b/i],
    excludeAny: [/dip|quiche|ravioli|pasta|artichoke|pizza/i],
  },
  {
    stapleId: 'bell-peppers',
    includeAll: [/\bbell pepper|\bsweet pepper/i],
    excludeAny: [/sauce|stuffed|jelly|flake/i],
  },
  {
    stapleId: 'lemons',
    includeAll: [/\blemons?\b/i],
    excludeAny: [/juice|lemonade|tea|pie|cake|cookie|pepper|herb|cleaner|soap|dish/i],
  },
  {
    stapleId: 'extra-firm-tofu',
    includeAll: [/\btofu\b/i],
    excludeAny: [/sauce|noodle/i],
  },
  {
    stapleId: 'eggs',
    includeAll: [/\blarge.*eggs\b|\bwhite eggs\b|\bdozen.*eggs\b|\b12.*eggs\b/i],
    excludeAny: [/chocolate|creme|kinder|cadbury|noodle|roll|salad|sandwich|liquid/i],
  },
  {
    stapleId: 'milk',
    includeAll: [/\b2%\s*milk\b|\bmilk\s*4\s*l\b|\b4\s*l.*milk\b/i],
    excludeAny: [/chocolate|almond|oat|coconut|condensed|evaporated|powder|formula|milkshake/i],
  },
  {
    stapleId: 'butter',
    includeAll: [/\bbutter\b/i],
    excludeAny: [
      /peanut|almond|cookie|chicken|popcorn|garlic|bread|butterball|croissant|shortbread|toffee|cup|tart|icing/i,
    ],
  },
  {
    stapleId: 'cheddar-cheese',
    includeAll: [/\bcheddar\b/i],
    excludeAny: [/cracker|goldfish|cheez|puff|chips|mac|soup|dip|sauce|bun|sausage/i],
  },
  {
    stapleId: 'plain-yogurt',
    includeAll: [/\bgreek yogurt\b/i],
    excludeAny: [/drink|bar|tube|straw|bite/i],
  },
  {
    stapleId: 'sour-cream',
    includeAll: [/\bsour cream\b/i],
    excludeAny: [/chips|pringles|dip|onion|seasoning/i],
  },
  {
    stapleId: 'chicken-breasts',
    includeAll: [/\bchicken breast/i],
    excludeAny: [/nugget|strip|wing|burger|sausage|broth|deli|sliced/i],
  },
  {
    stapleId: 'chicken-thighs',
    includeAll: [/\bchicken thigh/i],
    excludeAny: [/dog|cat|frozen meal/i],
  },
  {
    stapleId: 'chicken-drumsticks',
    includeAll: [/\bchicken drumstick/i],
    excludeAny: [/ice cream|cone|nestle/i],
  },
  {
    stapleId: 'ground-beef',
    includeAll: [/\bground beef\b/i],
    excludeAny: [/burger patty|patty|pie|lasagna|chili/i],
  },
  {
    stapleId: 'mild-sausages',
    includeAll: [/\bitalian sausage|\bmild.*sausage|\bsausage\b/i],
    excludeAny: [/breakfast|patty|egg|mcmuffin|dog|pizza|bun|roll/i],
  },
  {
    stapleId: 'long-grain-rice',
    includeAll: [/\brice\b/i],
    excludeAny: [
      /crispy|krispie|cake|pudding|cracker|milk|noodle|a roni|minute|sidekick|vinegar|wine|bowl|cup/i,
    ],
  },
  {
    stapleId: 'spaghetti-pasta',
    includeAll: [/\bspaghetti\b|\bpasta\b/i],
    excludeAny: [/sauce|canned|chef boyardee|frozen|sidekick|salad|kit/i],
  },
  {
    stapleId: 'black-beans',
    includeAll: [/\bblack beans\b/i],
    excludeAny: [/sauce|burger|soup|dip|garlic/i],
  },
  {
    stapleId: 'chickpeas',
    includeAll: [/\bchickpeas\b|\bgarbanzo\b/i],
    excludeAny: [/hummus|snack|puff|chips|flour/i],
  },
  {
    stapleId: 'red-lentils',
    includeAll: [/\blentils\b/i],
    excludeAny: [/soup|chips|snack|pasta/i],
  },
  {
    stapleId: 'diced-tomatoes',
    includeAll: [/\bdiced tomatoes\b|\bcrushed tomatoes\b|\btomatoes\b.*\b796/i],
    excludeAny: [/paste|ketchup|soup|juice|fresh|vine|cherry|grape/i],
  },
  {
    stapleId: 'vegetable-broth',
    includeAll: [/\bvegetable broth\b|\bchicken broth\b|\bbroth\b/i],
    excludeAny: [/ramen|noodle|cube|bouillon/i],
  },
  {
    stapleId: 'flour-tortillas',
    includeAll: [/\bflour tortillas\b|\btortillas\b/i],
    excludeAny: [/corn tortilla|chips|soup|tostitos|bowl/i],
  },
  {
    stapleId: 'corn-tortillas',
    includeAll: [/\bcorn tortillas\b/i],
    excludeAny: [/chips|tostitos/i],
  },
  {
    stapleId: 'tortilla-chips',
    includeAll: [/\btortilla chips\b|\btostitos\b/i],
    excludeAny: [/salsa|dip|queso/i],
  },
  {
    stapleId: 'frozen-peas',
    includeAll: [/\bfrozen\b.*\bpeas\b|\bgreen giant\b.*\bpeas\b|\bpeas\b.*\b750\s*g/i],
    excludeAny: [/soup|canned|split|snow|snap/i],
  },
  {
    stapleId: 'frozen-mixed-veg',
    includeAll: [/\bfrozen\b.*\bvegetables\b|\bmixed vegetables\b/i],
    excludeAny: [/canned|soup|tray|steamed/i],
  },
  {
    stapleId: 'frozen-corn',
    includeAll: [/\bfrozen\b.*\bcorn\b|\bkernel corn\b/i],
    excludeAny: [/canned|popcorn|chips|dog|starch|meal|tortilla|syrup|flake/i],
  },
  {
    stapleId: 'frozen-broccoli',
    includeAll: [/\bfrozen\b.*\bbroccoli\b|\bbroccoli florets\b/i],
    excludeAny: [/cheese|sauce|soup|fresh|crown|slaw/i],
  },
  {
    stapleId: 'toilet-paper',
    includeAll: [/\btoilet paper|\bbathroom tissue|\broyale\b.*\broll|\bcharmin\b|\bcashmere\b/i],
    excludeAny: [/paper towel|facial/i],
  },
  {
    stapleId: 'paper-towels',
    includeAll: [/\bpaper towel|\bspongetowels\b|\bbounty\b/i],
    excludeAny: [/napkin|toilet/i],
  },
  {
    stapleId: 'facial-tissue',
    includeAll: [/\bfacial tissue|\bscotties\b|\bkleenex\b/i],
    excludeAny: [/toilet|bath/i],
  },
  {
    stapleId: 'toothpaste',
    includeAll: [/\btoothpaste\b/i],
    excludeAny: [/brush|mouthwash/i],
  },
  {
    stapleId: 'shampoo',
    includeAll: [/\bshampoo\b/i],
    excludeAny: [/pet|dog|carpet/i],
  },
  {
    stapleId: 'bar-soap',
    includeAll: [/\bbar soap\b|\bdove\b.*\bbar|\birish spring\b/i],
    excludeAny: [/dish|laundry/i],
  },
  {
    stapleId: 'deodorant',
    includeAll: [/\bdeodorant\b|\bantiperspirant\b/i],
    excludeAny: [/room|carpet/i],
  },
  {
    stapleId: 'dish-soap',
    includeAll: [/\bdish.*soap|\bdishwashing liquid|\bdawn\b|\bpalmolive\b/i],
    excludeAny: [/dishwasher|pod|tab/i],
  },
  {
    stapleId: 'laundry-detergent',
    includeAll: [/\blaundry detergent|\btide\b|\bgain\b|\bpurex\b/i],
    excludeAny: [/dryer sheet|softener/i],
  },
  {
    stapleId: 'dishwasher-tabs',
    includeAll: [/\bdishwasher.*pod|\bdishwasher.*tab|\bcascade\b|\bfinish\b/i],
    excludeAny: [/rinse aid|soap/i],
  },
  {
    stapleId: 'all-purpose-cleaner',
    includeAll: [/\ball[- ]purpose cleaner|\blysol.*spray|\bmr\.? clean\b/i],
    excludeAny: [/wipes|laundry/i],
  },
  {
    stapleId: 'kitchen-sponges',
    includeAll: [/\bsponges\b|\bscotch-brite\b/i],
    excludeAny: [/cake|candy/i],
  },
  {
    stapleId: 'dryer-sheets',
    includeAll: [/\bdryer sheets\b|\bbounce\b/i],
    excludeAny: [/detergent/i],
  },
  {
    stapleId: 'disinfecting-wipes',
    includeAll: [/\bdisinfecting wipes\b|\blysol wipes\b|\bclorox wipes\b/i],
    excludeAny: [/baby|flushable/i],
  },
  {
    stapleId: 'garbage-bags',
    includeAll: [/\bgarbage bags\b|\bglad\b.*\bbag/i],
    excludeAny: [/sandwich|freezer/i],
  },
  {
    stapleId: 'freezer-bags',
    includeAll: [/\bfreezer bags\b|\bsandwich bags\b|\bziploc\b/i],
    excludeAny: [/garbage/i],
  },
  {
    stapleId: 'aluminum-foil',
    includeAll: [/\baluminum foil\b|\balcan\b/i],
    excludeAny: [/pan|tray/i],
  },
  {
    stapleId: 'dry-pet-food',
    includeAll: [/\bdog food\b|\bcat food\b|\bpurina\b/i],
    excludeAny: [/treat|litter/i],
  },
  {
    stapleId: 'cat-litter',
    includeAll: [/\bcat litter\b|\barm & hammer\b.*\blitter/i],
    excludeAny: [/box|scoop/i],
  },
  {
    stapleId: 'aa-batteries',
    includeAll: [/\baa batteries\b|\benergizer\b|\bduracell\b/i],
    excludeAny: [/charger/i],
  },
];

const KNOWN_BRANDS: Array<[RegExp, string]> = [
  [/\bfarmer'?s market\b/i, "Farmer's Market"],
  [/\bno name\b/i, 'No Name'],
  [/\bcompliments\b/i, 'Compliments'],
  [/\bselection\b/i, 'Selection'],
  [/\bgreat value\b/i, 'Great Value'],
  [/\byour fresh market\b/i, 'Your Fresh Market'],
  [/\blactantia\b/i, 'Lactantia'],
  [/\bgay lea\b/i, 'Gay Lea'],
  [/\barmstrong\b/i, 'Armstrong'],
  [/\bcracker barrel\b/i, 'Cracker Barrel'],
  [/\bburnbrae\b/i, 'Burnbrae Farms'],
  [/\bneilson\b/i, 'Neilson'],
  [/\bnatrel\b/i, 'Natrel'],
  [/\blibert[eé]\b/i, 'Liberté'],
  [/\boikos\b/i, 'Oikos'],
  [/\bbarilla\b/i, 'Barilla'],
  [/\bunico\b/i, 'Unico'],
  [/\bcampbell'?s\b/i, "Campbell's"],
  [/\btostitos\b/i, 'Tostitos'],
  [/\bold el paso\b/i, 'Old El Paso'],
  [/\bcasa mendosa\b/i, 'Casa Mendosa'],
  [/\bgreen giant\b/i, 'Green Giant'],
  [/\bmaple leaf\b/i, 'Maple Leaf'],
  [/\bmarc ?angelo\b/i, 'Marc Angelo'],
  [/\bsunrise\b/i, 'Sunrise'],
  [/\bdainty\b/i, 'Dainty'],
  [/\bcedar\b/i, 'Cedar'],
  [/\broyale\b/i, 'Royale'],
  [/\bcashmere\b/i, 'Cashmere'],
  [/\bcharmin\b/i, 'Charmin'],
  [/\bspongetowels\b/i, 'SpongeTowels'],
  [/\bbounty\b/i, 'Bounty'],
  [/\bscotties\b/i, 'Scotties'],
  [/\bcolgate\b/i, 'Colgate'],
  [/\bdove\b/i, 'Dove'],
  [/\bdegree\b/i, 'Degree'],
  [/\bdawn\b/i, 'Dawn'],
  [/\btide\b/i, 'Tide'],
  [/\bcascade\b/i, 'Cascade'],
  [/\blysol\b/i, 'Lysol'],
  [/\bscotch-?brite\b/i, 'Scotch-Brite'],
  [/\bbounce\b/i, 'Bounce'],
  [/\bglad\b/i, 'Glad'],
  [/\bziploc\b/i, 'Ziploc'],
  [/\balcan\b/i, 'Alcan'],
  [/\bpurina\b/i, 'Purina'],
  [/\barm ?& ?hammer\b/i, 'Arm & Hammer'],
  [/\benergizer\b/i, 'Energizer'],
];

const cache = new Map<string, CacheEntry>();

function normalizePostalCode(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!CANADIAN_POSTAL_REGEX.test(cleaned)) return null;
  return cleaned;
}

function formatPostalDisplay(compact: string): string {
  return `${compact.slice(0, 3)} ${compact.slice(3)}`;
}

function extractBrand(title: string, fallbackBanner: StoreBanner): string {
  for (const [regex, label] of KNOWN_BRANDS) {
    if (regex.test(title)) return label;
  }
  return `${fallbackBanner} Flyer`;
}

function extractSizeWeight(title: string, fallbackSize: string): string {
  const m = title.match(
    /\b(\d+(?:\.\d+)?\s*(?:kg|g|lb|lbs|mL|ml|L|l|pack|pk|dozen))\b/i
  );
  if (m) return m[1].replace(/\s+/g, ' ').trim();
  return fallbackSize;
}

function formatValidDates(validFrom?: string | null, validTo?: string | null): string {
  if (!validFrom || !validTo) return 'Current weekly flyer';
  const start = new Date(validFrom);
  const end = new Date(validTo);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 'Current weekly flyer';
  }
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-CA', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  return `${fmt(start)} – ${fmt(end)}`;
}

function matchStapleId(itemName: string): string | null {
  for (const rule of STAPLE_RULES) {
    const matchesAll = rule.includeAll.every((rx) => rx.test(itemName));
    if (!matchesAll) continue;
    const excluded = rule.excludeAny?.some((rx) => rx.test(itemName));
    if (excluded) continue;
    return rule.stapleId;
  }
  return null;
}

async function fetchLiveFlippQuery(
  postalCode: string,
  query: string
): Promise<FlippItem[]> {
  const url = new URL(UPSTREAM_SEARCH_BASE);
  url.searchParams.set('locale', 'en-ca');
  url.searchParams.set('postal_code', postalCode);
  url.searchParams.set('q', query);

  const response = await fetch(url.toString(), {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'HeartAndHomeOntarioFlyerSync/1.0',
    },
    signal: AbortSignal.timeout(7500),
  });

  if (!response.ok) {
    throw new Error(`Upstream status ${response.status}`);
  }

  const data = (await response.json()) as { items?: unknown };
  return Array.isArray(data.items) ? (data.items as FlippItem[]) : [];
}

async function syncDealsForPostalCode(
  postalCode: string,
  forceRefresh: boolean
): Promise<CacheEntry> {
  const existing = cache.get(postalCode);
  if (!forceRefresh && existing && existing.expiresAt > Date.now()) {
    return existing;
  }

  const settled = await Promise.allSettled(
    SEARCH_QUERIES.map((q) => fetchLiveFlippQuery(postalCode, q))
  );

  const liveByKey = new Map<string, DealRecord>();

  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    for (const raw of result.value) {
      if (raw.item_type !== 'flyer') continue;
      if (typeof raw.name !== 'string' || typeof raw.merchant_name !== 'string') {
        continue;
      }
      if (!ALLOWED_BANNERS.has(raw.merchant_name as StoreBanner)) continue;
      if (
        typeof raw.current_price !== 'number' ||
        !Number.isFinite(raw.current_price) ||
        raw.current_price <= 0 ||
        raw.current_price > 45
      ) {
        continue;
      }

      const stapleId = matchStapleId(raw.name);
      if (!stapleId) continue;

      const staple = stapleById.get(stapleId);
      if (!staple) continue;

      const banner = raw.merchant_name as StoreBanner;
      const key = `${stapleId}::${banner}`;
      const salePrice = Number(raw.current_price.toFixed(2));
      const existingDeal = liveByKey.get(key);

      if (existingDeal && existingDeal.salePrice <= salePrice) {
        continue;
      }

      // Estimate regular price conservatively using baseline regular price or +25%
      const baseline = baselineDealsJson.find(
        (d) => d.stapleId === stapleId && d.banner === banner
      );
      const regularPrice = baseline
        ? Math.max(baseline.regularPrice, salePrice)
        : Number((salePrice * 1.25).toFixed(2));

      const rawFlyerId =
        raw.flyer_id !== undefined && raw.flyer_id !== null
          ? String(raw.flyer_id).trim()
          : '';
      const rawItemId =
        raw.flyer_item_id !== undefined && raw.flyer_item_id !== null
          ? String(raw.flyer_item_id).trim()
          : '';
      const flyerUrl = /^\d+$/.test(rawFlyerId)
        ? `https://flipp.com/en-ca/flyer/${rawFlyerId}${
            /^\d+$/.test(rawItemId) ? `?flyer_item_id=${rawItemId}` : ''
          }`
        : OFFICIAL_STORE_FLYER_URLS[banner];

      const rawImg = raw.clipping_image_url || raw.clean_image_url || '';
      const clippingImageUrl =
        typeof rawImg === 'string' && /^https:\/\//i.test(rawImg)
          ? rawImg
          : undefined;

      liveByKey.set(key, {
        id: `live-${stapleId}-${banner.toLowerCase().replace(/\s+/g, '-')}`,
        stapleId,
        banner,
        brandName: extractBrand(raw.name, banner),
        exactSizeWeight: extractSizeWeight(raw.name, staple.packageSize),
        regularPrice,
        salePrice,
        validDates: formatValidDates(raw.valid_from, raw.valid_to),
        source: 'live',
        flyerTitle: raw.name.trim(),
        saleStory:
          typeof raw.sale_story === 'string' && raw.sale_story.trim()
            ? raw.sale_story.trim()
            : undefined,
        flyerUrl,
        clippingImageUrl,
      });
    }
  }

  // Merge live flyer hits over baseline sample deals so every staple retains a fallback
  const merged: DealRecord[] = [];
  const seenKeys = new Set<string>();

  for (const [key, liveDeal] of liveByKey.entries()) {
    merged.push(liveDeal);
    seenKeys.add(key);
  }

  for (const baseDeal of baselineDealsJson) {
    const key = `${baseDeal.stapleId}::${baseDeal.banner}`;
    if (!seenKeys.has(key)) {
      merged.push({
        ...baseDeal,
        source: 'estimate',
        flyerUrl: OFFICIAL_STORE_FLYER_URLS[baseDeal.banner],
      });
    }
  }

  const entry: CacheEntry = {
    postalCode,
    syncedAt: new Date().toISOString(),
    expiresAt: Date.now() + CACHE_TTL_MS,
    liveCount: liveByKey.size,
    deals: merged,
  };

  cache.set(postalCode, entry);
  return entry;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/deals', async (req: Request, res: Response) => {
    const rawPostal =
      typeof req.query.postalCode === 'string' && req.query.postalCode.trim()
        ? req.query.postalCode
        : 'M5V2T6';

    const normalized = normalizePostalCode(rawPostal);
    if (!normalized) {
      res.status(400).json({
        error: 'Please enter a valid Canadian postal code (for example, M5V 2T6).',
      });
      return;
    }

    const forceRefresh = req.query.refresh === '1';

    try {
      const result = await syncDealsForPostalCode(normalized, forceRefresh);
      res.json({
        postalCode: formatPostalDisplay(result.postalCode),
        syncedAt: result.syncedAt,
        liveCount: result.liveCount,
        deals: result.deals,
      });
    } catch {
      res.status(502).json({
        error:
          'Unable to reach the online flyer feed right now. Using saved deals.',
        postalCode: formatPostalDisplay(normalized),
        deals: baselineDealsJson.map((d) => ({
          ...d,
          source: 'estimate',
          flyerUrl: OFFICIAL_STORE_FLYER_URLS[d.banner],
        })),
      });
    }
  });

  app.get('/api/recipe-from-url', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Please paste a valid recipe web link starting with https:// or http://.' });
      return;
    }

    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      res.status(400).json({ error: 'Only http:// and https:// recipe links are supported.' });
      return;
    }

    const host = parsedUrl.hostname.toLowerCase();
    const isBlockedHost =
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);

    if (isBlockedHost) {
      res.status(400).json({ error: 'That link cannot be fetched.' });
      return;
    }

    const parseIsoDurationMinutes = (val: unknown): number | null => {
      if (typeof val !== 'string') return null;
      const m = val.match(/PT(?:(\d+)H)?(?:(\d+)M)?/i);
      if (!m) return null;
      const hours = Number(m[1] ?? 0);
      const mins = Number(m[2] ?? 0);
      const total = hours * 60 + mins;
      return total > 0 ? Math.min(240, total) : null;
    };

    const parseServings = (val: unknown): number | null => {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        return Math.min(16, Math.round(val));
      }
      const str = Array.isArray(val) ? String(val[0] ?? '') : typeof val === 'string' ? val : '';
      const m = str.match(/\d+/);
      if (!m) return null;
      const n = Number(m[0]);
      return n > 0 ? Math.min(16, n) : null;
    };

    const decodeEntities = (str: string): string =>
      str
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const extractInstructions = (raw: unknown): string[] => {
      const out: string[] = [];
      const visit = (node: unknown) => {
        if (!node) return;
        if (typeof node === 'string') {
          const cleaned = decodeEntities(node.replace(/<[^>]+>/g, ''));
          if (cleaned) out.push(cleaned);
          return;
        }
        if (Array.isArray(node)) {
          node.forEach(visit);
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
    };

    const findRecipeNode = (node: unknown): Record<string, unknown> | null => {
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
      if (types.some((x) => typeof x === 'string' && x.toLowerCase() === 'recipe')) {
        return obj;
      }
      if (Array.isArray(obj['@graph'])) {
        return findRecipeNode(obj['@graph']);
      }
      return null;
    };

    try {
      const response = await fetch(parsedUrl.toString(), {
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'User-Agent':
            'Mozilla/5.0 (compatible; HeartAndHomeRecipeImporter/1.0)',
        },
        signal: AbortSignal.timeout(7000),
      });

      if (!response.ok) {
        res.status(422).json({
          error:
            'Could not auto-read that page (some sites block automated readers). You can still enter the recipe name below and save the link!',
          sourceUrl: parsedUrl.toString(),
        });
        return;
      }

      const html = (await response.text()).slice(0, 1024 * 1024);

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
        html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i) ??
        html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:title["']/i);
      const htmlTitleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const fallbackTitle = decodeEntities(
        (ogTitleMatch?.[1] ?? htmlTitleMatch?.[1] ?? '').replace(/<[^>]+>/g, '')
      );

      if (!recipeObj) {
        res.json({
          imported: Boolean(fallbackTitle),
          sourceUrl: parsedUrl.toString(),
          title: fallbackTitle || parsedUrl.hostname.replace(/^www\./, ''),
          prepMinutes: 30,
          servings: 4,
          ingredients: [],
          steps: [],
        });
        return;
      }

      const title =
        typeof recipeObj.name === 'string' && recipeObj.name.trim()
          ? decodeEntities(recipeObj.name)
          : fallbackTitle || 'Saved Web Recipe';

      const prepMinutes =
        parseIsoDurationMinutes(recipeObj.totalTime) ??
        parseIsoDurationMinutes(recipeObj.cookTime) ??
        parseIsoDurationMinutes(recipeObj.prepTime) ??
        30;

      const servings = parseServings(recipeObj.recipeYield) ?? 4;

      const rawIngredients = Array.isArray(recipeObj.recipeIngredient)
        ? recipeObj.recipeIngredient
        : [];
      const ingredients = rawIngredients
        .filter((x): x is string => typeof x === 'string')
        .map((x) => decodeEntities(x.replace(/<[^>]+>/g, '')))
        .filter(Boolean)
        .slice(0, 35);

      const steps = extractInstructions(recipeObj.recipeInstructions);

      res.json({
        imported: true,
        sourceUrl: parsedUrl.toString(),
        title,
        prepMinutes,
        servings,
        ingredients,
        steps,
      });
    } catch {
      res.status(422).json({
        error:
          'Could not reach that recipe link right now. You can still type a recipe name and save the link!',
        sourceUrl: parsedUrl.toString(),
      });
    }
  });

  app.get('/manifest.json', (_req: Request, res: Response) => {
    const manifestPath =
      process.env.NODE_ENV === 'production'
        ? path.join(__dirname, 'dist', 'manifest.json')
        : path.join(__dirname, 'public', 'manifest.json');
    res.type('application/manifest+json');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(manifestPath);
  });

  app.get('/sw.js', (_req: Request, res: Response) => {
    const swPath =
      process.env.NODE_ENV === 'production'
        ? path.join(__dirname, 'dist', 'sw.js')
        : path.join(__dirname, 'public', 'sw.js');
    res.type('application/javascript');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Service-Worker-Allowed', '/');
    res.sendFile(swPath);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Heart and Home server listening on http://localhost:${PORT}`);
  });
}

createApp();
