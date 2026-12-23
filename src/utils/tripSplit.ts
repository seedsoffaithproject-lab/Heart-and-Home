import type { BasketSummary, Deal, GroceryListItem, StoreBanner } from '../types';
import { getHomeStoreDeal, ONTARIO_HST_RATE } from './planner';
import { ALL_BANNERS } from './storage';

export interface SingleStoreEstimate {
  banner: StoreBanner;
  subtotal: number;
  hst: number;
  total: number;
  dealHits: number;
}

export interface TwoStoreSplitItem {
  item: GroceryListItem;
  assignedBanner: StoreBanner;
  unitPrice: number;
  lineTotal: number;
  onSale: boolean;
}

export interface TwoStoreSplitEstimate {
  storeA: StoreBanner;
  storeB: StoreBanner;
  storeACount: number;
  storeBCount: number;
  storeASubtotal: number;
  storeBSubtotal: number;
  subtotal: number;
  hst: number;
  total: number;
  items: TwoStoreSplitItem[];
}

export interface TripSplitAnalysis {
  itemCount: number;
  homeNoMatchTotal: number;
  homePriceMatchTotal: number;
  bestSingleStore: SingleStoreEstimate;
  bestTwoStoreSplit: TwoStoreSplitEstimate;
  savingsVsHomeDeals: number;
  savingsVsPriceMatch: number;
  savingsVsBestSingle: number;
}

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function getPriceAtBanner(
  item: GroceryListItem,
  banner: StoreBanner,
  activeDeals: Deal[]
): { unitPrice: number; onSale: boolean } {
  if (item.isCustom) {
    return { unitPrice: item.effectivePrice, onSale: false };
  }
  const deal = getHomeStoreDeal(item.staple.id, banner, activeDeals);
  if (deal) {
    return { unitPrice: deal.salePrice, onSale: true };
  }
  return { unitPrice: item.regularPrice, onSale: false };
}

export function computeTripSplitAnalysis(
  basket: BasketSummary,
  homeStore: StoreBanner,
  activeDeals: Deal[]
): TripSplitAnalysis | null {
  if (basket.items.length === 0) return null;

  const singleEstimates: SingleStoreEstimate[] = ALL_BANNERS.map((banner) => {
    let subtotal = 0;
    let hst = 0;
    let dealHits = 0;
    for (const item of basket.items) {
      const { unitPrice, onSale } = getPriceAtBanner(item, banner, activeDeals);
      const qty = Math.max(1, item.quantity);
      const line = unitPrice * qty;
      subtotal += line;
      if (item.staple.taxableHST) {
        hst += line * ONTARIO_HST_RATE;
      }
      if (onSale) dealHits++;
    }
    subtotal = round2(subtotal);
    hst = round2(hst);
    return {
      banner,
      subtotal,
      hst,
      total: round2(subtotal + hst),
      dealHits,
    };
  });

  const bestSingleStore = [...singleEstimates].sort(
    (a, b) => a.total - b.total || b.dealHits - a.dealHits
  )[0];

  // Evaluate every 2-store combination across the 8 Ontario banners
  let bestSplit: TwoStoreSplitEstimate | null = null;

  for (let i = 0; i < ALL_BANNERS.length; i++) {
    for (let j = i + 1; j < ALL_BANNERS.length; j++) {
      const storeA = ALL_BANNERS[i];
      const storeB = ALL_BANNERS[j];
      let storeACount = 0;
      let storeBCount = 0;
      let storeASubtotal = 0;
      let storeBSubtotal = 0;
      let subtotal = 0;
      let hst = 0;
      const items: TwoStoreSplitItem[] = [];

      for (const item of basket.items) {
        const offerA = getPriceAtBanner(item, storeA, activeDeals);
        const offerB = getPriceAtBanner(item, storeB, activeDeals);
        const qty = Math.max(1, item.quantity);

        let chosenBanner: StoreBanner;
        let chosen: { unitPrice: number; onSale: boolean };

        if (offerA.unitPrice < offerB.unitPrice) {
          chosenBanner = storeA;
          chosen = offerA;
        } else if (offerB.unitPrice < offerA.unitPrice) {
          chosenBanner = storeB;
          chosen = offerB;
        } else if (storeA === homeStore) {
          chosenBanner = storeA;
          chosen = offerA;
        } else if (storeB === homeStore) {
          chosenBanner = storeB;
          chosen = offerB;
        } else {
          chosenBanner = storeA;
          chosen = offerA;
        }

        const lineTotal = round2(chosen.unitPrice * qty);
        subtotal += chosen.unitPrice * qty;
        if (item.staple.taxableHST) {
          hst += chosen.unitPrice * qty * ONTARIO_HST_RATE;
        }
        if (chosenBanner === storeA) {
          storeACount++;
          storeASubtotal += lineTotal;
        } else {
          storeBCount++;
          storeBSubtotal += lineTotal;
        }
        items.push({
          item,
          assignedBanner: chosenBanner,
          unitPrice: chosen.unitPrice,
          lineTotal,
          onSale: chosen.onSale,
        });
      }

      subtotal = round2(subtotal);
      hst = round2(hst);
      const total = round2(subtotal + hst);

      // Prefer pairs with lower total; tie-break by preferring homeStore inclusion
      const includesHome = storeA === homeStore || storeB === homeStore;
      const bestIncludesHome =
        bestSplit &&
        (bestSplit.storeA === homeStore || bestSplit.storeB === homeStore);

      if (
        !bestSplit ||
        total < bestSplit.total ||
        (total === bestSplit.total && includesHome && !bestIncludesHome)
      ) {
        bestSplit = {
          storeA,
          storeB,
          storeACount,
          storeBCount,
          storeASubtotal: round2(storeASubtotal),
          storeBSubtotal: round2(storeBSubtotal),
          subtotal,
          hst,
          total,
          items,
        };
      }
    }
  }

  if (!bestSplit) return null;

  return {
    itemCount: basket.items.length,
    homeNoMatchTotal: basket.homeStoreTotal,
    homePriceMatchTotal: basket.priceMatchTotal,
    bestSingleStore,
    bestTwoStoreSplit: bestSplit,
    savingsVsHomeDeals: round2(basket.homeStoreTotal - bestSplit.total),
    savingsVsPriceMatch: round2(basket.priceMatchTotal - bestSplit.total),
    savingsVsBestSingle: round2(bestSingleStore.total - bestSplit.total),
  };
}
