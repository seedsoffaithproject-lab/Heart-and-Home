import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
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
  | 'Shoppers Drug Mart'
  | 'Sobeys'
  | 'Zehrs';

interface StapleRecord {
  id: string;
  name: string;
  aisle: string;
  packageSize: string;
}

interface GroundedSource {
  url: string;
  title?: string;
}

interface DealRecord {
  id: string;
  stapleId: string;
  banner: StoreBanner;
  storeDisplayName?: string;
  cityArea?: string;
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

interface GeminiLiveSearchCacheEntry {
  postalCode: string;
  cityArea: string;
  weekLabel: string;
  syncedAt: string;
  expiresAt: number;
  liveCount: number;
  deals: DealRecord[];
  sources: GroundedSource[];
  mode: 'exact_flyer' | 'live_search' | 'estimated_regional';
}

const PORT = 3000;
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const UPSTREAM_SEARCH_BASE = 'https://backflipp.wishabi.com/flipp/items/search';

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function getTorontoWallClockParts(ms: number): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Toronto',
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date(ms));

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '0';
  const rawHour = Number(get('hour'));
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: Number(get('minute')),
    second: Number(get('second')),
    weekday: WEEKDAY_INDEX[get('weekday')] ?? 0,
  };
}

function getNextThursdayFlyerResetMs(nowMs = Date.now()): number {
  const current = getTorontoWallClockParts(nowMs);
  const daysUntilThu = current.weekday === 4 ? 7 : (4 - current.weekday + 7) % 7;

  const targetUtcAsLocal = Date.UTC(
    current.year,
    current.month - 1,
    current.day + daysUntilThu,
    0,
    0,
    0
  );
  const offsetAt = (ms: number): number => {
    const p = getTorontoWallClockParts(ms);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms;
  };
  let targetMs = targetUtcAsLocal - offsetAt(targetUtcAsLocal);
  targetMs = targetUtcAsLocal - offsetAt(targetMs);

  const maxMs = nowMs + CACHE_TTL_MS;
  const minMs = nowMs + 5 * 60 * 1000;
  return Math.min(maxMs, Math.max(minMs, targetMs));
}
const ALLOWED_BANNERS = new Set<StoreBanner>([
  'No Frills',
  'FreshCo',
  'Food Basics',
  'Walmart',
  'Giant Tiger',
  'Shoppers Drug Mart',
  'Sobeys',
  'Zehrs',
]);

const OFFICIAL_STORE_FLYER_URLS: Record<StoreBanner, string> = {
  'No Frills': 'https://www.nofrills.ca/en/print-flyer',
  FreshCo: 'https://www.freshco.com/flyer',
  'Food Basics': 'https://www.foodbasics.ca/flyer',
  Walmart: 'https://www.walmart.ca/flyer',
  'Giant Tiger': 'https://www.gianttiger.com/collections/flyers-and-deals',
  'Shoppers Drug Mart': 'https://www.shoppersdrugmart.ca/en/offers-and-flyers',
  Sobeys: 'https://www.sobeys.com/en/flyer/',
  Zehrs: 'https://www.zehrs.ca/en/print-flyer',
};

const EXTENDED_STORE_FLYER_URLS: Record<string, string> = {
  'no frills': 'https://www.nofrills.ca/en/print-flyer',
  freshco: 'https://www.freshco.com/flyer',
  'food basics': 'https://www.foodbasics.ca/flyer',
  walmart: 'https://www.walmart.ca/flyer',
  'walmart canada': 'https://www.walmart.ca/flyer',
  'giant tiger': 'https://www.gianttiger.com/collections/flyers-and-deals',
  'shoppers drug mart': 'https://www.shoppersdrugmart.ca/en/offers-and-flyers',
  sobeys: 'https://www.sobeys.com/en/flyer/',
  metro: 'https://www.metro.ca/en/flyer',
  loblaws: 'https://www.loblaws.ca/en/print-flyer',
  zehrs: 'https://www.zehrs.ca/en/print-flyer',
  'real canadian superstore': 'https://www.realcanadiansuperstore.ca/en/print-flyer',
  'your independent grocer': 'https://www.yourindependentgrocer.ca/en/print-flyer',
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
    expiresAt: getNextThursdayFlyerResetMs(),
    liveCount: liveByKey.size,
    deals: merged,
  };

  cache.set(postalCode, entry);
  return entry;
}

const geminiLiveCache = new Map<string, GeminiLiveSearchCacheEntry>();
const exactFlyerCache = new Map<string, GeminiLiveSearchCacheEntry>();
const ipDailyRequestTracker = new Map<string, { dateKey: string; count: number }>();
const SERVER_IP_DAILY_CAP = 15;
let groundedQuotaCooldownUntil = 0;
const GROUNDED_QUOTA_COOLDOWN_MS = 10 * 60 * 1000;

function checkAndConsumeServerIpQuota(ip: string): boolean {
  const dateKey = new Date().toISOString().slice(0, 10);
  const prev = ipDailyRequestTracker.get(ip);
  if (!prev || prev.dateKey !== dateKey) {
    ipDailyRequestTracker.set(ip, { dateKey, count: 1 });
    return true;
  }
  if (prev.count >= SERVER_IP_DAILY_CAP) {
    return false;
  }
  prev.count += 1;
  return true;
}

const SUPPORTED_FLIPP_MERCHANTS = new Set<string>([
  'no frills',
  'freshco',
  'food basics',
  'walmart',
  'walmart canada',
  'giant tiger',
  'shoppers drug mart',
  'sobeys',
  'metro',
  'loblaws',
  'zehrs',
  'real canadian superstore',
  'your independent grocer',
]);

async function fetchExactFlippDealsForPostal(
  compactPostal: string,
  forceRefresh: boolean
): Promise<GeminiLiveSearchCacheEntry> {
  const existing = exactFlyerCache.get(compactPostal);
  if (!forceRefresh && existing && existing.expiresAt > Date.now()) {
    return existing;
  }

  const settled = await Promise.allSettled(
    SEARCH_QUERIES.map((q) => fetchLiveFlippQuery(compactPostal, q))
  );

  const cityArea = inferCityAreaFromPostal(compactPostal);
  const { weekLabel: defaultWeekLabel } = getCurrentFlyerWeekWindow();
  const liveByKey = new Map<string, DealRecord>();
  const dateCounts = new Map<string, number>();

  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    for (const raw of result.value) {
      if (raw.item_type !== 'flyer') continue;
      if (typeof raw.name !== 'string' || typeof raw.merchant_name !== 'string') {
        continue;
      }
      const merchantLower = raw.merchant_name.trim().toLowerCase();
      if (!SUPPORTED_FLIPP_MERCHANTS.has(merchantLower)) continue;
      if (
        typeof raw.current_price !== 'number' ||
        !Number.isFinite(raw.current_price) ||
        raw.current_price <= 0 ||
        raw.current_price > 60
      ) {
        continue;
      }

      const stapleId = matchStapleId(raw.name);
      if (!stapleId) continue;

      const staple = stapleById.get(stapleId);
      if (!staple) continue;

      const { banner, storeDisplayName, defaultFlyerUrl } = resolveStoreMetadata(
        raw.merchant_name
      );
      const key = `${stapleId}::${storeDisplayName.toLowerCase()}`;
      const salePrice = Number(raw.current_price.toFixed(2));
      const existingDeal = liveByKey.get(key);

      if (existingDeal && existingDeal.salePrice <= salePrice) {
        continue;
      }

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
        : defaultFlyerUrl;

      const rawImg = raw.clipping_image_url || raw.clean_image_url || '';
      const clippingImageUrl =
        typeof rawImg === 'string' && /^https:\/\//i.test(rawImg)
          ? rawImg
          : undefined;

      const validDates = formatValidDates(raw.valid_from, raw.valid_to);
      if (validDates !== 'Current weekly flyer') {
        dateCounts.set(validDates, (dateCounts.get(validDates) ?? 0) + 1);
      }

      liveByKey.set(key, {
        id: `live-${compactPostal}-${stapleId}-${storeDisplayName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')}`,
        stapleId,
        banner,
        storeDisplayName,
        cityArea,
        brandName: extractBrand(raw.name, banner),
        exactSizeWeight: extractSizeWeight(raw.name, staple.packageSize),
        regularPrice,
        salePrice,
        validDates,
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

  let resolvedWeekLabel = defaultWeekLabel;
  let topCount = 0;
  for (const [label, count] of dateCounts.entries()) {
    if (count > topCount) {
      topCount = count;
      resolvedWeekLabel = label;
    }
  }

  const liveDeals = Array.from(liveByKey.values()).sort(
    (a, b) => a.salePrice - b.salePrice
  );

  const entry: GeminiLiveSearchCacheEntry = {
    postalCode: compactPostal,
    cityArea,
    weekLabel: resolvedWeekLabel,
    syncedAt: new Date().toISOString(),
    expiresAt: getNextThursdayFlyerResetMs(),
    liveCount: liveDeals.length,
    deals: liveDeals,
    sources: [
      {
        url: `https://flipp.com/flyers?postal_code=${encodeURIComponent(compactPostal)}`,
        title: `Flipp Local Weekly Flyers (${formatPostalDisplay(compactPostal)})`,
      },
    ],
    mode: 'exact_flyer',
  };

  if (liveDeals.length >= 4) {
    exactFlyerCache.set(compactPostal, entry);
  }
  return entry;
}

function inferCityAreaFromPostal(compactPostal: string): string {
  const fsa = compactPostal.slice(0, 3).toUpperCase();
  const p2 = fsa.slice(0, 2);
  const p1 = fsa.slice(0, 1);

  if (p2 === 'N2') return 'Kitchener-Waterloo, Ontario';
  if (p2 === 'N1') return 'Guelph, Ontario';
  if (p2 === 'N3') return 'Cambridge & Brantford, Ontario';
  if (p2 === 'N5' || p2 === 'N6') return 'London, Ontario';
  if (p2 === 'N8' || p2 === 'N9') return 'Windsor-Essex, Ontario';
  if (p2 === 'N4' || p2 === 'N7') return 'Southwestern Ontario';
  if (p2 === 'K1' || p2 === 'K2' || p2 === 'K4') return 'Ottawa, Ontario';
  if (p2 === 'K7') return 'Kingston, Ontario';
  if (p2 === 'K8' || p2 === 'K9') return 'Belleville & Peterborough, Ontario';
  if (p1 === 'K') return 'Eastern Ontario';
  if (p1 === 'M') return 'Toronto (GTA), Ontario';
  if (p2 === 'L4' || p2 === 'L5') return 'Mississauga & Vaughan, Ontario';
  if (p2 === 'L6' || p2 === 'L7') return 'Brampton, Oakville & Burlington, Ontario';
  if (p2 === 'L8' || p2 === 'L9') return 'Hamilton & Niagara, Ontario';
  if (p1 === 'L') return 'Central Ontario / Golden Horseshoe';
  if (p2 === 'P3') return 'Greater Sudbury, Ontario';
  if (p2 === 'P7') return 'Thunder Bay, Ontario';
  if (p1 === 'P') return 'Northern Ontario';
  if (p1 === 'H') return 'Montreal, Quebec';
  if (p1 === 'G') return 'Quebec City, Quebec';
  if (p1 === 'J') return 'Southern & Western Quebec';
  if (p1 === 'V') return 'Metro Vancouver & British Columbia';
  if (p1 === 'T') return 'Calgary & Edmonton, Alberta';
  if (p1 === 'R') return 'Winnipeg & Manitoba';
  if (p1 === 'S') return 'Saskatchewan';
  if (p1 === 'B') return 'Halifax & Nova Scotia';
  if (p1 === 'E') return 'New Brunswick';
  if (p1 === 'C') return 'Prince Edward Island';
  if (p1 === 'A') return 'Newfoundland and Labrador';
  return 'Canada';
}

function getCurrentFlyerWeekWindow(): { todayLabel: string; weekLabel: string } {
  const now = new Date();
  const day = now.getDay(); // 0=Sun ... 4=Thu ... 6=Sat
  const daysSinceThu = (day - 4 + 7) % 7;
  const thu = new Date(now);
  thu.setDate(now.getDate() - daysSinceThu);
  const wed = new Date(thu);
  wed.setDate(thu.getDate() + 6);

  const fmtDay = (d: Date) =>
    d.toLocaleDateString('en-CA', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  const fmtFull = (d: Date) =>
    d.toLocaleDateString('en-CA', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

  return {
    todayLabel: fmtFull(now),
    weekLabel: `${fmtDay(thu)} – ${fmtDay(wed)}`,
  };
}

function resolveStoreMetadata(rawStore: unknown): {
  banner: StoreBanner;
  storeDisplayName: string;
  defaultFlyerUrl: string;
} {
  const cleaned = typeof rawStore === 'string' ? rawStore.trim() : '';
  const lower = cleaned.toLowerCase();

  if (lower.includes('no frills') || lower.includes('nofrills')) {
    return {
      banner: 'No Frills',
      storeDisplayName: 'No Frills',
      defaultFlyerUrl: EXTENDED_STORE_FLYER_URLS['no frills'],
    };
  }
  if (lower.includes('freshco')) {
    return {
      banner: 'FreshCo',
      storeDisplayName: 'FreshCo',
      defaultFlyerUrl: EXTENDED_STORE_FLYER_URLS.freshco,
    };
  }
  if (lower.includes('food basics')) {
    return {
      banner: 'Food Basics',
      storeDisplayName: 'Food Basics',
      defaultFlyerUrl: EXTENDED_STORE_FLYER_URLS['food basics'],
    };
  }
  if (lower.includes('metro')) {
    return {
      banner: 'Food Basics',
      storeDisplayName: 'Metro',
      defaultFlyerUrl: EXTENDED_STORE_FLYER_URLS.metro,
    };
  }
  if (lower.includes('sobeys')) {
    return {
      banner: 'Sobeys',
      storeDisplayName: 'Sobeys',
      defaultFlyerUrl: EXTENDED_STORE_FLYER_URLS.sobeys,
    };
  }
  if (lower.includes('zehrs')) {
    return {
      banner: 'Zehrs',
      storeDisplayName: 'Zehrs',
      defaultFlyerUrl: EXTENDED_STORE_FLYER_URLS.zehrs,
    };
  }
  if (lower.includes('loblaws')) {
    return {
      banner: 'No Frills',
      storeDisplayName: 'Loblaws',
      defaultFlyerUrl: EXTENDED_STORE_FLYER_URLS.loblaws,
    };
  }
  if (lower.includes('superstore')) {
    return {
      banner: 'No Frills',
      storeDisplayName: 'Real Canadian Superstore',
      defaultFlyerUrl: EXTENDED_STORE_FLYER_URLS['real canadian superstore'],
    };
  }
  if (lower.includes('independent')) {
    return {
      banner: 'No Frills',
      storeDisplayName: 'Your Independent Grocer',
      defaultFlyerUrl: EXTENDED_STORE_FLYER_URLS['your independent grocer'],
    };
  }
  if (lower.includes('walmart')) {
    return {
      banner: 'Walmart',
      storeDisplayName: 'Walmart',
      defaultFlyerUrl: EXTENDED_STORE_FLYER_URLS.walmart,
    };
  }
  if (lower.includes('giant tiger')) {
    return {
      banner: 'Giant Tiger',
      storeDisplayName: 'Giant Tiger',
      defaultFlyerUrl: EXTENDED_STORE_FLYER_URLS['giant tiger'],
    };
  }
  if (lower.includes('shoppers')) {
    return {
      banner: 'Shoppers Drug Mart',
      storeDisplayName: 'Shoppers Drug Mart',
      defaultFlyerUrl: EXTENDED_STORE_FLYER_URLS['shoppers drug mart'],
    };
  }

  return {
    banner: 'No Frills',
    storeDisplayName: cleaned || 'Local Grocery Store',
    defaultFlyerUrl: EXTENDED_STORE_FLYER_URLS['no frills'],
  };
}

function fuzzyMatchStapleId(rawId: unknown, itemText: string): string | null {
  if (typeof rawId === 'string' && stapleById.has(rawId.trim())) {
    return rawId.trim();
  }
  const byRule = matchStapleId(itemText);
  if (byRule) return byRule;

  const lower = itemText.toLowerCase();
  for (const staple of staplesJson) {
    const cleanName = staple.name
      .toLowerCase()
      .replace(/\([^)]*\)/g, '')
      .trim();
    if (cleanName.length >= 4 && lower.includes(cleanName)) {
      return staple.id;
    }
  }
  return null;
}

function parseJsonObjectFromText(rawText: string): Record<string, unknown> | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const tryParse = (candidate: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(candidate);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  };

  const direct = tryParse(trimmed);
  if (direct) return direct;

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    const fenced = tryParse(fenceMatch[1].trim());
    if (fenced) return fenced;
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return tryParse(trimmed.slice(firstBrace, lastBrace + 1));
  }

  return null;
}

function extractUrlCitations(interaction: unknown): GroundedSource[] {
  const seen = new Set<string>();
  const sources: GroundedSource[] = [];

  const pushAnnotation = (ann: unknown) => {
    if (!ann || typeof ann !== 'object') return;
    const obj = ann as Record<string, unknown>;
    if (obj.type === 'url_citation' && typeof obj.url === 'string') {
      const cleanUrl = obj.url.trim();
      if (!/^https?:\/\//i.test(cleanUrl)) return;
      if (seen.has(cleanUrl)) return;
      seen.add(cleanUrl);
      sources.push({
        url: cleanUrl,
        title:
          typeof obj.title === 'string' && obj.title.trim()
            ? obj.title.trim()
            : undefined,
      });
    }
  };

  const inspectBlocks = (blocks: unknown) => {
    if (!Array.isArray(blocks)) return;
    for (const block of blocks) {
      if (!block || typeof block !== 'object') continue;
      const b = block as Record<string, unknown>;
      if (b.type === 'text' && Array.isArray(b.annotations)) {
        b.annotations.forEach(pushAnnotation);
      }
    }
  };

  if (interaction && typeof interaction === 'object') {
    const root = interaction as Record<string, unknown>;
    if (Array.isArray(root.steps)) {
      for (const step of root.steps) {
        if (!step || typeof step !== 'object') continue;
        const s = step as Record<string, unknown>;
        if (s.type === 'model_output') {
          inspectBlocks(s.content);
        }
      }
    }
    inspectBlocks(root.outputs);
  }

  return sources.slice(0, 12);
}

function parseDealsFromMarkdownText(
  rawText: string,
  defaultWeekLabel: string
): Array<Record<string, unknown>> {
  const results: Array<Record<string, unknown>> = [];
  const storeNames = [
    'No Frills',
    'Food Basics',
    'FreshCo',
    'Sobeys',
    'Metro',
    'Loblaws',
    'Zehrs',
    'Real Canadian Superstore',
    'Your Independent Grocer',
    'Walmart',
    'Giant Tiger',
    'Shoppers Drug Mart',
  ];

  const lines = rawText.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.replace(/^[-*•\d.)\s]+/, '').trim();
    if (!line) continue;

    const priceMatch = line.match(/\$\s*(\d{1,2}(?:\.\d{1,2})?)/);
    if (!priceMatch) continue;
    const salePrice = Number(priceMatch[1]);
    if (!Number.isFinite(salePrice) || salePrice <= 0 || salePrice > 80) continue;

    const matchedStore =
      storeNames.find((s) => line.toLowerCase().includes(s.toLowerCase())) ??
      'No Frills';

    // Strip markdown bold, prices, and store name to extract item description
    const cleanedTitle = line
      .replace(/\*\*/g, '')
      .replace(/\$\s*\d{1,2}(?:\.\d{1,2})?(?:\s*\/\s*[a-zA-Z]+)?/g, '')
      .replace(new RegExp(matchedStore, 'ig'), '')
      .replace(/[()[\]|—–-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleanedTitle.length < 3) continue;

    const sizeMatch = line.match(
      /\b(\d+(?:\.\d+)?\s*(?:kg|g|lb|lbs|mL|ml|L|pack|pk|dozen|rolls?))\b/i
    );

    results.push({
      itemName: cleanedTitle.slice(0, 70),
      flyerTitle: cleanedTitle.slice(0, 90),
      store: matchedStore,
      exactSizeWeight: sizeMatch ? sizeMatch[1] : undefined,
      salePrice,
      validDates: defaultWeekLabel,
    });
  }

  return results;
}

async function runGeminiLiveFlyerSearch(
  compactPostal: string,
  forceRefresh: boolean,
  estimateOnly = false
): Promise<GeminiLiveSearchCacheEntry> {
  const existing = geminiLiveCache.get(compactPostal);
  if (
    !forceRefresh &&
    existing &&
    existing.expiresAt > Date.now() &&
    (!estimateOnly || existing.mode === 'estimated_regional')
  ) {
    return existing;
  }

  const viteImportMetaEnv = (
    import.meta as unknown as { env?: Record<string, string | undefined> }
  ).env;
  const apiKey = (
    viteImportMetaEnv?.VITE_GEMINI_API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.API_KEY ||
    ''
  ).trim();
  if (!apiKey) {
    throw new Error(
      'Missing API key: neither VITE_GEMINI_API_KEY, GEMINI_API_KEY, nor API_KEY is set.'
    );
  }

  const displayPostal = formatPostalDisplay(compactPostal);
  const cityArea = inferCityAreaFromPostal(compactPostal);
  const { todayLabel, weekLabel } = getCurrentFlyerWeekWindow();

  const stapleCatalogText = staplesJson
    .map((s) => `${s.id}: ${s.name} (${s.packageSize})`)
    .join('\n');

  const prompt = `Search Google for CURRENT weekly grocery flyer deals near Canadian postal code ${displayPostal} (${cityArea}) as of ${todayLabel} (flyer week around ${weekLabel}).

Look for real current-week supermarket flyer specials in ${cityArea} at nearby stores such as No Frills, Food Basics, FreshCo, Sobeys, Metro, Loblaws, Zehrs, Real Canadian Superstore, Walmart, Giant Tiger, and Shoppers Drug Mart.

Map as many real flyer deals as possible to the exact Heart and Home catalog IDs below:
${stapleCatalogText}

Instructions:
1. Perform live Google searches for current weekly flyers in ${cityArea} / postal code ${displayPostal} across those supermarkets (meat, produce, dairy, pantry staples, frozen vegetables, and household essentials).
2. Output plain text containing a JSON block with this exact shape (do not wrap in prose other than the JSON block):
{
  "cityArea": "${cityArea}",
  "weekLabel": "Current flyer dates found or ${weekLabel}",
  "deals": [
    {
      "stapleId": "exact-id-from-catalog-or-empty-if-none",
      "itemName": "Short staple name (e.g. Boneless Chicken Breasts)",
      "store": "Store name (No Frills | Food Basics | FreshCo | Sobeys | Metro | Loblaws | Zehrs | Walmart | Giant Tiger | Shoppers Drug Mart)",
      "brandName": "Brand or flyer brand label",
      "exactSizeWeight": "Package weight/size from flyer (e.g. 800 g, 3 lb bag, 454 g)",
      "salePrice": 4.99,
      "regularPrice": 6.49,
      "flyerTitle": "Exact flyer item title",
      "saleStory": "Optional short note (e.g. Limit 4, Member price, Weekly special)",
      "validDates": "Flyer valid date range",
      "flyerUrl": "Direct flyer URL if found, otherwise omit"
    }
  ]
}
3. Include 10 to 24 real current-week flyer deals with approximate salePrice numbers in CAD (> 0). Prioritize discounted proteins, fresh produce, dairy, and pantry ingredients used for family dinners. Never invent fake URLs.`;

  const regionalPrompt = `Using regional Ontario grocery market knowledge for Canadian postal code ${displayPostal} (${cityArea}) around ${weekLabel}, estimate realistic current weekly flyer deals at nearby supermarkets in ${cityArea} (such as No Frills, Food Basics, FreshCo, Sobeys, Metro, Loblaws, Zehrs, Real Canadian Superstore, Walmart, Giant Tiger, and Shoppers Drug Mart).

Map as many deals as possible to the exact Heart and Home catalog IDs below:
${stapleCatalogText}

Instructions:
1. Output plain text containing a JSON block with this exact shape (do not include URLs or extra prose):
{
  "cityArea": "${cityArea}",
  "weekLabel": "${weekLabel}",
  "deals": [
    {
      "stapleId": "exact-id-from-catalog-or-empty-if-none",
      "itemName": "Short staple name (e.g. Boneless Chicken Breasts)",
      "store": "Store name (No Frills | Food Basics | FreshCo | Sobeys | Metro | Loblaws | Zehrs | Walmart | Giant Tiger | Shoppers Drug Mart)",
      "brandName": "Typical Ontario flyer brand label",
      "exactSizeWeight": "Package weight/size (e.g. 800 g, 3 lb bag, 454 g)",
      "salePrice": 4.99,
      "regularPrice": 6.49,
      "flyerTitle": "Flyer item title",
      "saleStory": "Estimated regional Ontario weekly deal",
      "validDates": "${weekLabel}"
    }
  ]
}
2. Include 12 to 20 realistic Ontario weekly flyer deals in CAD (> 0) tailored to ${cityArea} banners, prioritizing proteins, fresh produce, dairy, and pantry ingredients used for family dinners.`;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const isQuota429Error = (err: unknown): boolean => {
    const msg = err instanceof Error ? err.message : String(err);
    const lower = msg.toLowerCase();
    const errObj =
      err && typeof err === 'object' ? (err as Record<string, unknown>) : null;
    const status =
      typeof errObj?.status === 'number'
        ? errObj.status
        : typeof errObj?.statusCode === 'number'
        ? errObj.statusCode
        : null;
    return (
      status === 429 ||
      msg.includes('429') ||
      lower.includes('quota') ||
      lower.includes('resource_exhausted') ||
      lower.includes('rate-limit')
    );
  };

  const extractInteractionError = (
    resp: Awaited<ReturnType<typeof ai.interactions.create>>
  ): string | null => {
    const rec = resp as unknown as Record<string, unknown>;
    if (rec.status !== 'failed' && !rec.error) return null;
    const errPayload = rec.error;
    return typeof errPayload === 'string'
      ? errPayload
      : errPayload &&
        typeof errPayload === 'object' &&
        'message' in errPayload &&
        typeof (errPayload as { message?: unknown }).message === 'string'
      ? (errPayload as { message: string }).message
      : JSON.stringify(errPayload ?? rec);
  };

  let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
  let searchMode: 'live_search' | 'estimated_regional' = 'live_search';

  const skipGroundedForFreeTierCooldown =
    estimateOnly || (!forceRefresh && Date.now() < groundedQuotaCooldownUntil);

  if (skipGroundedForFreeTierCooldown) {
    searchMode = 'estimated_regional';
    const fallbackResp = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: regionalPrompt,
      store: false,
    });
    const fallbackFailedMsg = extractInteractionError(fallbackResp);
    if (fallbackFailedMsg) {
      throw new Error(fallbackFailedMsg);
    }
    interaction = fallbackResp;
  } else {
    try {
      // Do NOT combine google_search with response_format / responseMimeType / responseSchema
      const groundedResp = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: prompt,
        tools: [{ type: 'google_search' }],
        store: false,
      });
      const failedMsg = extractInteractionError(groundedResp);
      if (failedMsg) {
        throw new Error(failedMsg);
      }
      groundedQuotaCooldownUntil = 0;
      interaction = groundedResp;
    } catch (err) {
      if (!isQuota429Error(err)) {
        throw err;
      }

      // Free-tier quota fallback: automatically retry once WITHOUT google_search
      groundedQuotaCooldownUntil = Date.now() + GROUNDED_QUOTA_COOLDOWN_MS;
      console.info(
        `[live-search] Grounded search hit 429 quota for ${displayPostal}; retrying once without google_search for estimated Ontario deals.`
      );
      searchMode = 'estimated_regional';
      const fallbackResp = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: regionalPrompt,
        store: false,
      });
      const fallbackFailedMsg = extractInteractionError(fallbackResp);
      if (fallbackFailedMsg) {
        throw new Error(fallbackFailedMsg);
      }
      interaction = fallbackResp;
    }
  }

  if (!interaction) {
    throw new Error('Gemini flyer search did not return a response.');
  }

  const rawText = interaction.output_text ?? '';
  const parsed = parseJsonObjectFromText(rawText);
  const sources =
    searchMode === 'live_search' ? extractUrlCitations(interaction) : [];

  const jsonDeals = Array.isArray(parsed?.deals) ? parsed.deals : [];
  const rawDeals =
    jsonDeals.length > 0
      ? jsonDeals
      : parseDealsFromMarkdownText(rawText, weekLabel);
  const resolvedCityArea =
    typeof parsed?.cityArea === 'string' && parsed.cityArea.trim()
      ? parsed.cityArea.trim()
      : cityArea;
  const resolvedWeekLabel =
    typeof parsed?.weekLabel === 'string' && parsed.weekLabel.trim()
      ? parsed.weekLabel.trim()
      : weekLabel;

  const liveByKey = new Map<string, DealRecord>();

  for (let idx = 0; idx < rawDeals.length; idx++) {
    const row = rawDeals[idx];
    if (!row || typeof row !== 'object') continue;
    const item = row as Record<string, unknown>;

    const saleNum = Number(item.salePrice);
    if (!Number.isFinite(saleNum) || saleNum <= 0 || saleNum > 80) continue;
    const salePrice = Number(saleNum.toFixed(2));

    const itemName =
      typeof item.itemName === 'string' ? item.itemName.trim() : '';
    const flyerTitle =
      typeof item.flyerTitle === 'string' && item.flyerTitle.trim()
        ? item.flyerTitle.trim()
        : itemName;

    const matchedStapleId = fuzzyMatchStapleId(
      item.stapleId,
      `${itemName} ${flyerTitle}`
    );
    const staple = matchedStapleId ? stapleById.get(matchedStapleId) : undefined;
    const fallbackSlug = (itemName || flyerTitle)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);

    const resolvedStapleId = staple
      ? staple.id
      : fallbackSlug
      ? `extra:${fallbackSlug}`
      : '';
    if (!resolvedStapleId) continue;

    const { banner, storeDisplayName, defaultFlyerUrl } = resolveStoreMetadata(
      item.store
    );

    const regNum = Number(item.regularPrice);
    const baseline = staple
      ? baselineDealsJson.find(
          (d) => d.stapleId === staple.id && d.banner === banner
        )
      : undefined;
    const regularPrice =
      Number.isFinite(regNum) && regNum > salePrice
        ? Number(regNum.toFixed(2))
        : baseline
        ? Math.max(baseline.regularPrice, Number((salePrice * 1.15).toFixed(2)))
        : Number((salePrice * 1.25).toFixed(2));

    const brandName =
      typeof item.brandName === 'string' && item.brandName.trim()
        ? item.brandName.trim()
        : `${storeDisplayName} Flyer`;
    const exactSizeWeight =
      typeof item.exactSizeWeight === 'string' && item.exactSizeWeight.trim()
        ? item.exactSizeWeight.trim()
        : staple?.packageSize ?? '1 pack';
    const validDates =
      typeof item.validDates === 'string' && item.validDates.trim()
        ? item.validDates.trim()
        : resolvedWeekLabel;
    const rawFlyerUrl =
      searchMode === 'live_search' &&
      typeof item.flyerUrl === 'string' &&
      /^https?:\/\//i.test(item.flyerUrl.trim())
        ? item.flyerUrl.trim()
        : sources[0]?.url ?? defaultFlyerUrl;

    const key = `${resolvedStapleId}::${storeDisplayName.toLowerCase()}`;
    const existingHit = liveByKey.get(key);
    if (existingHit && existingHit.salePrice <= salePrice) continue;

    const idPrefix = searchMode === 'estimated_regional' ? 'est-gemini' : 'live-gemini';

    liveByKey.set(key, {
      id: `${idPrefix}-${compactPostal}-${resolvedStapleId.replace(/:/g, '-')}-${storeDisplayName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}-${idx}`,
      stapleId: resolvedStapleId,
      banner,
      storeDisplayName,
      cityArea: resolvedCityArea,
      brandName,
      exactSizeWeight,
      regularPrice,
      salePrice,
      validDates,
      source: searchMode === 'estimated_regional' ? 'estimate' : 'live',
      flyerTitle: flyerTitle || itemName || staple?.name || 'Weekly Flyer Special',
      saleStory:
        typeof item.saleStory === 'string' && item.saleStory.trim()
          ? item.saleStory.trim()
          : searchMode === 'estimated_regional'
          ? 'Estimated local Ontario flyer deal'
          : 'Live web search flyer deal',
      flyerUrl: rawFlyerUrl,
    });
  }

  const liveDeals = Array.from(liveByKey.values()).sort(
    (a, b) => a.salePrice - b.salePrice
  );

  const entry: GeminiLiveSearchCacheEntry = {
    postalCode: compactPostal,
    cityArea: resolvedCityArea,
    weekLabel: resolvedWeekLabel,
    syncedAt: new Date().toISOString(),
    expiresAt: getNextThursdayFlyerResetMs(),
    liveCount: liveDeals.length,
    deals: liveDeals,
    sources,
    mode: searchMode,
  };

  geminiLiveCache.set(compactPostal, entry);
  return entry;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/deals/live-search', async (req: Request, res: Response) => {
    const rawPostal =
      typeof req.body?.postalCode === 'string' ? req.body.postalCode : '';
    const normalized = normalizePostalCode(rawPostal);
    if (!normalized) {
      res.status(400).json({
        error:
          'Please enter a valid Canadian postal code (for example, N2H 5A5 for Kitchener or K1P 1J1 for Ottawa).',
      });
      return;
    }

    const forceRefresh = Boolean(req.body?.refresh);
    const estimateOnly = req.body?.mode === 'estimate_only';
    const clientIp = req.ip || 'unknown';

    // Serve cached exact/live deals without consuming daily server quota
    if (!estimateOnly && !forceRefresh) {
      const cachedExact = exactFlyerCache.get(normalized);
      if (cachedExact && cachedExact.expiresAt > Date.now()) {
        res.json({
          postalCode: formatPostalDisplay(cachedExact.postalCode),
          cityArea: cachedExact.cityArea,
          weekLabel: cachedExact.weekLabel,
          syncedAt: cachedExact.syncedAt,
          liveCount: cachedExact.liveCount,
          deals: cachedExact.deals,
          sources: cachedExact.sources,
          mode: cachedExact.mode,
        });
        return;
      }
    }

    if (!checkAndConsumeServerIpQuota(clientIp)) {
      try {
        const cappedFallback = await runGeminiLiveFlyerSearch(
          normalized,
          false,
          true
        );
        res.json({
          postalCode: formatPostalDisplay(cappedFallback.postalCode),
          cityArea: cappedFallback.cityArea,
          weekLabel: cappedFallback.weekLabel,
          syncedAt: cappedFallback.syncedAt,
          liveCount: cappedFallback.liveCount,
          deals: cappedFallback.deals,
          sources: cappedFallback.sources,
          mode: cappedFallback.mode,
        });
        return;
      } catch {
        res.status(429).json({
          error:
            'Daily exact flyer search cap reached. Please use cached postal results or try again tomorrow.',
        });
        return;
      }
    }

    try {
      if (!estimateOnly) {
        try {
          const exactResult = await fetchExactFlippDealsForPostal(
            normalized,
            forceRefresh
          );
          if (exactResult.deals.length >= 4) {
            res.json({
              postalCode: formatPostalDisplay(exactResult.postalCode),
              cityArea: exactResult.cityArea,
              weekLabel: exactResult.weekLabel,
              syncedAt: exactResult.syncedAt,
              liveCount: exactResult.liveCount,
              deals: exactResult.deals,
              sources: exactResult.sources,
              mode: exactResult.mode,
            });
            return;
          }
        } catch (exactErr) {
          console.warn(
            '[exact-flyer] Exact flyer feed fallback triggered:',
            exactErr instanceof Error ? exactErr.message : String(exactErr)
          );
        }
      }

      const result = await runGeminiLiveFlyerSearch(
        normalized,
        forceRefresh,
        estimateOnly
      );
      res.json({
        postalCode: formatPostalDisplay(result.postalCode),
        cityArea: result.cityArea,
        weekLabel: result.weekLabel,
        syncedAt: result.syncedAt,
        liveCount: result.liveCount,
        deals: result.deals,
        sources: result.sources,
        mode: result.mode,
      });
    } catch (err) {
      const errObj =
        err && typeof err === 'object' ? (err as Record<string, unknown>) : null;
      const statusProp =
        typeof errObj?.status === 'number'
          ? errObj.status
          : typeof errObj?.statusCode === 'number'
          ? errObj.statusCode
          : null;
      const rawMessage =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
          ? err
          : JSON.stringify(err);
      const exactMessage = rawMessage || 'Unknown Gemini API error.';
      console.error('[live-search error]', exactMessage);

      const lower = exactMessage.toLowerCase();
      let httpStatus = statusProp && statusProp >= 400 && statusProp < 600 ? statusProp : 502;
      if (lower.includes('missing api key')) httpStatus = 503;
      else if (lower.includes('400')) httpStatus = 400;
      else if (lower.includes('401')) httpStatus = 401;
      else if (lower.includes('403') || lower.includes('permission')) httpStatus = 403;
      else if (lower.includes('404')) httpStatus = 404;
      else if (lower.includes('429') || lower.includes('quota')) httpStatus = 429;

      res.status(httpStatus).json({
        error: exactMessage,
      });
    }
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

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      err &&
      typeof err === 'object' &&
      'status' in err &&
      typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    const msg =
      err instanceof Error ? err.message : typeof err === 'string' ? err : String(err);
    res.status(status).json({ error: msg || 'Internal server error.' });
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
