import dealsData from '../data/deals.json';
import staplesData from '../data/staples.json';
import type { Deal, GroundedSource, StoreBanner } from '../types';
import { STORE_FLYER_URLS } from './planner';

export interface FlippItem {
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

const UPSTREAM_SEARCH_BASE = 'https://backflipp.wishabi.com/flipp/items/search';

const CANADIAN_POSTAL_REGEX =
  /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\s?\d[ABCEGHJ-NPRSTV-Z]\d$/i;

const EXTENDED_STORE_FLYER_URLS: Record<string, string> = {
  'no frills': STORE_FLYER_URLS['No Frills'],
  freshco: STORE_FLYER_URLS.FreshCo,
  'food basics': STORE_FLYER_URLS['Food Basics'],
  walmart: STORE_FLYER_URLS.Walmart,
  'walmart canada': STORE_FLYER_URLS.Walmart,
  'giant tiger': STORE_FLYER_URLS['Giant Tiger'],
  'shoppers drug mart': STORE_FLYER_URLS['Shoppers Drug Mart'],
  sobeys: STORE_FLYER_URLS.Sobeys,
  zehrs: STORE_FLYER_URLS.Zehrs,
  metro: 'https://www.metro.ca/en/flyer',
  loblaws: 'https://www.loblaws.ca/en/print-flyer',
  'real canadian superstore': 'https://www.realcanadiansuperstore.ca/en/print-flyer',
  'your independent grocer': 'https://www.yourindependentgrocer.ca/en/print-flyer',
};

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

const stapleById = new Map(
  (staplesData as Array<{ id: string; packageSize: string }>).map((s) => [s.id, s])
);
const baselineDeals = dealsData as Deal[];

export function normalizePostalCode(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!CANADIAN_POSTAL_REGEX.test(cleaned)) return null;
  return cleaned;
}

export function formatPostalDisplay(compact: string): string {
  return `${compact.slice(0, 3)} ${compact.slice(3)}`;
}

export function inferCityAreaFromPostal(compactPostal: string): string {
  const fsa = compactPostal.slice(0, 3).toUpperCase();
  const p2 = fsa.slice(0, 2);
  const p1 = fsa.slice(0, 1);

  if (p2 === 'N2') return 'Kitchener-Waterloo, Ontario';
  if (p2 === 'N1') return 'Guelph, Ontario';
  if (p2 === 'N3') return 'Cambridge & Brantford, Ontario';
  if (p2 === 'N5' || p2 === 'N6') return 'London, Ontario';
  if (p2 === 'N8' || p2 === 'N9') return 'Windsor-Essex, Ontario';
  if (p1 === 'N') return 'Southwestern Ontario';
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

function getCurrentFlyerWeekLabel(): string {
  const now = new Date();
  const day = now.getDay();
  const daysSinceThu = (day - 4 + 7) % 7;
  const thu = new Date(now);
  thu.setDate(now.getDate() - daysSinceThu);
  const wed = new Date(thu);
  wed.setDate(thu.getDate() + 6);
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-CA', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  return `${fmt(thu)} – ${fmt(wed)}`;
}

function resolveStoreMetadata(rawStore: string): {
  banner: StoreBanner;
  storeDisplayName: string;
  defaultFlyerUrl: string;
} {
  const cleaned = rawStore.trim();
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

async function fetchSingleFlippQuery(
  compactPostal: string,
  query: string
): Promise<FlippItem[]> {
  const url = new URL(UPSTREAM_SEARCH_BASE);
  url.searchParams.set('locale', 'en-ca');
  url.searchParams.set('postal_code', compactPostal);
  url.searchParams.set('q', query);

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) return [];
    const data = (await response.json()) as { items?: unknown };
    return Array.isArray(data.items) ? (data.items as FlippItem[]) : [];
  } catch {
    return [];
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function fetchExactFlippDealsFromBrowser(rawPostalCode: string): Promise<{
  postalCode: string;
  cityArea: string;
  weekLabel: string;
  syncedAt: string;
  liveCount: number;
  deals: Deal[];
  sources: GroundedSource[];
  mode: 'exact_flyer';
}> {
  const compactPostal = normalizePostalCode(rawPostalCode);
  if (!compactPostal) {
    throw new Error(
      'Please enter a valid Canadian postal code (for example, N2H 5A5 or N0J 1V0).'
    );
  }

  // Batch requests in groups of 8 so mobile browsers don't choke on too many concurrent connections
  const allItems: FlippItem[] = [];
  const BATCH_SIZE = 8;
  for (let i = 0; i < SEARCH_QUERIES.length; i += BATCH_SIZE) {
    const batch = SEARCH_QUERIES.slice(i, i + BATCH_SIZE);
    const settled = await Promise.allSettled(
      batch.map((q) => fetchSingleFlippQuery(compactPostal, q))
    );
    for (const res of settled) {
      if (res.status === 'fulfilled') {
        allItems.push(...res.value);
      }
    }
  }

  const cityArea = inferCityAreaFromPostal(compactPostal);
  const defaultWeekLabel = getCurrentFlyerWeekLabel();
  const liveByKey = new Map<string, Deal>();
  const dateCounts = new Map<string, number>();

  for (const raw of allItems) {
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

    const baseline = baselineDeals.find(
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
  const displayPostal = formatPostalDisplay(compactPostal);

  return {
    postalCode: displayPostal,
    cityArea,
    weekLabel: resolvedWeekLabel,
    syncedAt: new Date().toISOString(),
    liveCount: liveDeals.length,
    deals: liveDeals,
    sources: [
      {
        url: `https://flipp.com/flyers?postal_code=${encodeURIComponent(compactPostal)}`,
        title: `Flipp Local Weekly Flyers (${displayPostal})`,
      },
    ],
    mode: 'exact_flyer',
  };
}
