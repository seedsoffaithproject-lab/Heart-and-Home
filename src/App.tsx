import {
  HelpCircle,
  ListChecks,
  Package,
  ShoppingCart,
  Tag,
  Utensils,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DealsScreen } from './components/DealsScreen';
import { GroceryListScreen } from './components/GroceryListScreen';
import { MealPlanScreen } from './components/MealPlanScreen';
import { PantryScreen } from './components/PantryScreen';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ShoppingListScreen } from './components/ShoppingListScreen';
import { TourStrip } from './components/TourStrip';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type {
  Aisle,
  AppState,
  Deal,
  DietaryTag,
  ManualShoppingItem,
  Recipe,
  ShoppingSnapshot,
  Staple,
  StoreBanner,
  TabId,
} from './types';
import {
  buildMealPlan,
  computeBasketSummary,
  getActiveDeals,
  getCheapestDealForStaple,
  getNextSwapRecipe,
  getRegularPriceEstimate,
  stapleMap,
} from './utils/planner';
import {
  isTourDismissed,
  loadAppState,
  saveAppState,
  setTourDismissed,
} from './utils/storage';

const TABS: Array<{ id: TabId; label: string; icon: typeof Package }> = [
  { id: 'pantry', label: 'Pantry', icon: Package },
  { id: 'meals', label: 'Meal Plan', icon: Utensils },
  { id: 'grocery', label: 'Grocery List', icon: ListChecks },
  { id: 'deals', label: 'Deals', icon: Tag },
  { id: 'shopping', label: 'Shop List', icon: ShoppingCart },
];

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<TabId>('pantry');
  const [tourVisible, setTourVisible] = useState<boolean>(
    () => !isTourDismissed()
  );
  const [tourStep, setTourStep] = useState<number>(0);
  const [syncingDeals, setSyncingDeals] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const syncLiveDeals = useCallback(
    async (postalCode: string, forceRefresh = true) => {
      if (!navigator.onLine) {
        setSyncError('You are offline — showing your last saved deals.');
        return;
      }
      setSyncingDeals(true);
      setSyncError(null);
      try {
        const params = new URLSearchParams({
          postalCode: postalCode.trim() || 'M5V 2T6',
        });
        if (forceRefresh) params.set('refresh', '1');
        const res = await fetch(`/api/deals?${params.toString()}`);
        const data = (await res.json()) as {
          error?: string;
          postalCode?: string;
          syncedAt?: string;
          liveCount?: number;
          deals?: Deal[];
        };

        if (!res.ok) {
          setSyncError(data.error ?? 'Could not sync weekly flyers.');
          return;
        }

        if (Array.isArray(data.deals) && data.deals.length > 0) {
          setState((prev) => ({
            ...prev,
            postalCode: data.postalCode ?? prev.postalCode,
            liveDealsLastSynced: data.syncedAt ?? new Date().toISOString(),
            liveDealsCount:
              typeof data.liveCount === 'number' ? data.liveCount : 0,
            cachedLiveDeals: data.deals ?? prev.cachedLiveDeals,
          }));
        }
      } catch {
        setSyncError(
          'Unable to reach the flyer server right now — showing saved deals.'
        );
      } finally {
        setSyncingDeals(false);
      }
    },
    []
  );

  useEffect(() => {
    const lastMs = state.liveDealsLastSynced
      ? new Date(state.liveDealsLastSynced).getTime()
      : 0;
    const isStale = Date.now() - lastMs > 60 * 60 * 1000;
    if (isOnline && (state.cachedLiveDeals.length === 0 || isStale)) {
      void syncLiveDeals(state.postalCode, false);
    }
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { dinners, budgetSwapsApplied, lowestPossibleReached } = useMemo(
    () => buildMealPlan(state),
    [state]
  );

  const isFullUnlocked = state.demoTrialUnlocked && !state.pausedForTightWeek;

  const activeRecipesForBasket = useMemo(() => {
    const visible = isFullUnlocked ? dinners : dinners.slice(0, 2);
    return visible.map((d) => d.recipe);
  }, [dinners, isFullUnlocked]);

  const basket = useMemo(
    () => computeBasketSummary(activeRecipesForBasket, state),
    [activeRecipesForBasket, state]
  );

  const lastWeekDishSuggestions = useMemo(() => {
    const historyDishes = state.shoppingHistory[0]?.dinnerTitles ?? [];
    const currentDishes = dinners.map((d) => d.recipe.title);
    const merged = Array.from(new Set([...historyDishes, ...currentDishes]));
    return merged.slice(0, 4);
  }, [state.shoppingHistory, dinners]);

  // Tour handlers
  const handleDismissTour = () => {
    setTourVisible(false);
    setTourDismissed(true);
  };

  const handleOpenTour = () => {
    setTourStep(0);
    setActiveTab('pantry');
    setTourVisible(true);
    setTourDismissed(false);
  };

  // Pantry handlers
  const handleToggleHaveIt = (stapleId: string) => {
    setState((prev) => {
      const current = prev.pantry[stapleId] ?? {
        haveIt: false,
        useSoon: false,
        fromLastWeek: false,
      };
      const nextHave = !current.haveIt;
      return {
        ...prev,
        pantry: {
          ...prev.pantry,
          [stapleId]: {
            haveIt: nextHave,
            useSoon: nextHave ? current.useSoon : false,
            fromLastWeek: nextHave ? current.fromLastWeek : false,
          },
        },
      };
    });
  };

  const handleToggleUseSoon = (stapleId: string) => {
    setState((prev) => {
      const current = prev.pantry[stapleId] ?? {
        haveIt: false,
        useSoon: false,
        fromLastWeek: false,
      };
      const nextUseSoon = !current.useSoon;
      return {
        ...prev,
        pantry: {
          ...prev.pantry,
          [stapleId]: {
            haveIt: nextUseSoon ? true : current.haveIt,
            useSoon: nextUseSoon,
            fromLastWeek: current.fromLastWeek,
          },
        },
      };
    });
  };

  const handleAddLeftover = (
    dishName: string,
    portions: 1 | 2 | 3 | 4,
    madeOn: string
  ) => {
    setState((prev) => ({
      ...prev,
      cookedLeftovers: [
        {
          id: `leftover-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          dishName,
          portions,
          madeOn,
        },
        ...prev.cookedLeftovers,
      ],
    }));
  };

  const handleUpdateLeftoverPortions = (
    id: string,
    portions: 1 | 2 | 3 | 4
  ) => {
    setState((prev) => ({
      ...prev,
      cookedLeftovers: prev.cookedLeftovers.map((item) =>
        item.id === id ? { ...item, portions } : item
      ),
    }));
  };

  const handleRemoveLeftover = (id: string) => {
    setState((prev) => ({
      ...prev,
      cookedLeftovers: prev.cookedLeftovers.filter((item) => item.id !== id),
    }));
  };

  const handleChangeEatSoonThreshold = (days: 3 | 4) => {
    setState((prev) => ({ ...prev, eatSoonThresholdDays: days }));
  };

  const handleAddCustomStaple = (
    name: string,
    aisle: Aisle,
    packageSize: string,
    useSoon: boolean
  ) => {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const id = `custom-staple-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newStaple: Staple = {
      id,
      name: trimmedName,
      aisle,
      packageSize: packageSize.trim() || '1 unit',
      isWholePackageProduce: false,
      taxableHST: false,
      isCustom: true,
    };
    setState((prev) => ({
      ...prev,
      customStaples: [newStaple, ...prev.customStaples],
      pantry: {
        ...prev.pantry,
        [id]: {
          haveIt: true,
          useSoon,
          fromLastWeek: false,
        },
      },
    }));
  };

  const handleRemoveCustomStaple = (id: string) => {
    setState((prev) => {
      const nextPantry = { ...prev.pantry };
      delete nextPantry[id];
      return {
        ...prev,
        customStaples: prev.customStaples.filter((item) => item.id !== id),
        pantry: nextPantry,
      };
    });
  };

  // Meal Plan handlers
  const handleToggleDietary = (tag: DietaryTag | 'All') => {
    setState((prev) => {
      if (tag === 'All') {
        return { ...prev, dietaryFilters: [], swappedRecipeIds: [] };
      }
      const exists = prev.dietaryFilters.includes(tag);
      const nextFilters = exists
        ? prev.dietaryFilters.filter((t) => t !== tag)
        : [...prev.dietaryFilters, tag];
      return {
        ...prev,
        dietaryFilters: nextFilters,
        swappedRecipeIds: [],
      };
    });
  };

  const handleToggleLeftoversNight = () => {
    setState((prev) => ({
      ...prev,
      useLeftoversNight: !prev.useLeftoversNight,
    }));
  };

  const handleSwapMeal = (slotIndex: number) => {
    setState((prev) => {
      const nextRecipe = getNextSwapRecipe(slotIndex, dinners, prev);
      if (!nextRecipe) return prev;
      const nextSwaps = dinners.map((d) => d.recipe.id);
      nextSwaps[slotIndex] = nextRecipe.id;
      return {
        ...prev,
        swappedRecipeIds: nextSwaps,
      };
    });
  };

  const handleSelectRecipeForSlot = (recipeId: string, slotIndex: number) => {
    setState((prev) => {
      const nextSwaps = dinners.map((d) =>
        d.recipe.id === recipeId ? '' : d.recipe.id
      );
      nextSwaps[slotIndex] = recipeId;
      return {
        ...prev,
        swappedRecipeIds: nextSwaps,
      };
    });
  };

  const handleAddCustomRecipe = (
    recipeInput: Omit<Recipe, 'id' | 'isCustom'>,
    addToSlotIndex: number | null
  ) => {
    const id = `custom-recipe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newRecipe: Recipe = {
      ...recipeInput,
      id,
      isCustom: true,
    };
    setState((prev) => {
      const nextSwaps =
        addToSlotIndex !== null
          ? dinners.map((d, idx) => (idx === addToSlotIndex ? id : d.recipe.id))
          : prev.swappedRecipeIds;
      return {
        ...prev,
        customRecipes: [newRecipe, ...prev.customRecipes],
        swappedRecipeIds: nextSwaps,
      };
    });
  };

  const handleRemoveCustomRecipe = (recipeId: string) => {
    setState((prev) => ({
      ...prev,
      customRecipes: prev.customRecipes.filter((r) => r.id !== recipeId),
      swappedRecipeIds: prev.swappedRecipeIds.filter((id) => id !== recipeId),
    }));
  };

  // Grocery List handlers
  const handleToggleCheckedGrocery = (stapleId: string) => {
    setState((prev) => {
      const exists = prev.checkedGroceryIds.includes(stapleId);
      return {
        ...prev,
        checkedGroceryIds: exists
          ? prev.checkedGroceryIds.filter((id) => id !== stapleId)
          : [...prev.checkedGroceryIds, stapleId],
      };
    });
  };

  const handleAddCustomGroceryItem = (
    name: string,
    aisle: Aisle,
    packageSize: string,
    estimatedPrice: number,
    taxableHST: boolean
  ) => {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const id = `custom-grocery-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const safePrice =
      Number.isFinite(estimatedPrice) && estimatedPrice >= 0
        ? Number(estimatedPrice.toFixed(2))
        : 0;
    setState((prev) => ({
      ...prev,
      customGroceryItems: [
        ...prev.customGroceryItems,
        {
          id,
          name: trimmedName,
          aisle,
          packageSize: packageSize.trim() || '1 unit',
          estimatedPrice: safePrice,
          taxableHST,
        },
      ],
    }));
  };

  const handleRemoveCustomGroceryItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      customGroceryItems: prev.customGroceryItems.filter((item) => item.id !== id),
      checkedGroceryIds: prev.checkedGroceryIds.filter((itemId) => itemId !== id),
    }));
  };

  const handleUpdateBudgetCap = (cap: number) => {
    setState((prev) => ({
      ...prev,
      budgetCap: cap,
      budgetCapActive: true,
    }));
  };

  const handleToggleBudgetCapActive = () => {
    setState((prev) => ({
      ...prev,
      budgetCapActive: !prev.budgetCapActive,
    }));
  };

  const handleUpdateItemPriceCap = (cap: number) => {
    setState((prev) => ({
      ...prev,
      itemPriceCap: cap,
      itemPriceCapActive: true,
    }));
  };

  const handleToggleItemPriceCapActive = () => {
    setState((prev) => ({
      ...prev,
      itemPriceCapActive: !prev.itemPriceCapActive,
    }));
  };

  // Deals & Demo handlers
  const handleSelectHomeStore = (store: StoreBanner) => {
    setState((prev) => ({ ...prev, homeStore: store }));
  };

  const handleToggleAcceptedBanner = (banner: StoreBanner) => {
    setState((prev) => {
      const current = prev.acceptedBannersByStore[prev.homeStore] ?? [];
      const exists = current.includes(banner);
      const updated = exists
        ? current.filter((b) => b !== banner)
        : [...current, banner];
      return {
        ...prev,
        acceptedBannersByStore: {
          ...prev.acceptedBannersByStore,
          [prev.homeStore]: updated,
        },
      };
    });
  };

  const handleMarkWeekShopped = () => {
    const savedThisWeek = Math.max(
      0,
      Number((basket.regularTotal - basket.priceMatchTotal).toFixed(2))
    );
    const today = new Date();
    const dateLabel = today.toLocaleDateString('en-CA', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    const snapshot: ShoppingSnapshot = {
      id: `haul-${Date.now()}`,
      shoppedAt: today.toISOString(),
      dateLabel: `Shopped ${dateLabel}`,
      homeStore: state.homeStore,
      dinnerTitles: activeRecipesForBasket.map((r) => r.title),
      regularTotal: basket.regularTotal,
      paidTotal: basket.priceMatchTotal,
      savedAmount: savedThisWeek,
      items: basket.items.map((item) => ({
        stapleId: item.staple.id,
        name: item.staple.name,
        aisle: item.staple.aisle,
        packageSize: item.staple.packageSize,
        isWholePackageProduce: item.staple.isWholePackageProduce,
        estimatedPaid: item.effectivePrice,
      })),
    };

    setState((prev) => {
      const nextPantry = { ...prev.pantry };
      for (const item of basket.items) {
        if (item.staple.isWholePackageProduce) {
          nextPantry[item.staple.id] = {
            haveIt: true,
            useSoon: true,
            fromLastWeek: true,
          };
        }
      }

      return {
        ...prev,
        pantry: nextPantry,
        monthlySavingsTotal: Number(
          (prev.monthlySavingsTotal + savedThisWeek).toFixed(2)
        ),
        shoppingHistory: [snapshot, ...prev.shoppingHistory].slice(0, 8),
        checkedGroceryIds: [],
      };
    });
  };

  const handleBoughtLastWeekAction = (
    stapleId: string,
    action: 'still-have' | 'used-up'
  ) => {
    setState((prev) => ({
      ...prev,
      pantry: {
        ...prev.pantry,
        [stapleId]:
          action === 'still-have'
            ? { haveIt: true, useSoon: true, fromLastWeek: true }
            : { haveIt: false, useSoon: false, fromLastWeek: false },
      },
    }));
  };

  const handleUnlockDemo = () => {
    setState((prev) => ({
      ...prev,
      demoTrialUnlocked: true,
      pausedForTightWeek: false,
    }));
  };

  const handleTogglePauseForTightWeek = () => {
    setState((prev) => ({
      ...prev,
      pausedForTightWeek: !prev.pausedForTightWeek,
    }));
  };

  const handleResetToFreePreview = () => {
    setState((prev) => ({
      ...prev,
      demoTrialUnlocked: false,
      pausedForTightWeek: false,
      budgetCapActive: false,
    }));
  };

  // Shopping List (5th tab) handlers
  const handleToggleShoppingStaple = (staple: Staple) => {
    setState((prev) => {
      const targetId = `pantry:${staple.id}`;
      const exists = prev.shoppingList.some((item) => item.id === targetId);
      if (exists) {
        return {
          ...prev,
          shoppingList: prev.shoppingList.filter((item) => item.id !== targetId),
        };
      }

      const activeDeals = getActiveDeals(prev);
      const cheapestDeal = staple.isCustom
        ? null
        : getCheapestDealForStaple(staple.id, activeDeals);
      const regularPrice = staple.isCustom
        ? undefined
        : getRegularPriceEstimate(staple.id, activeDeals);
      const estimatedPrice = staple.isCustom
        ? 0
        : cheapestDeal
        ? cheapestDeal.salePrice
        : regularPrice ?? 0;

      const nextItem: ManualShoppingItem = {
        id: targetId,
        source: 'pantry',
        stapleId: staple.id,
        name: staple.name,
        aisle: staple.aisle,
        packageSize: cheapestDeal ? cheapestDeal.exactSizeWeight : staple.packageSize,
        quantity: 1,
        storeBanner: cheapestDeal ? cheapestDeal.banner : undefined,
        brandName: cheapestDeal ? cheapestDeal.brandName : undefined,
        regularPrice,
        estimatedPrice,
        taxableHST: staple.taxableHST,
        checked: false,
      };

      return {
        ...prev,
        shoppingList: [...prev.shoppingList, nextItem],
      };
    });
  };

  const handleToggleShoppingDeal = (deal: Deal) => {
    setState((prev) => {
      const targetId = `deal:${deal.id}`;
      const exists = prev.shoppingList.some((item) => item.id === targetId);
      if (exists) {
        return {
          ...prev,
          shoppingList: prev.shoppingList.filter((item) => item.id !== targetId),
        };
      }

      const staple = stapleMap[deal.stapleId];
      const nextItem: ManualShoppingItem = {
        id: targetId,
        source: 'deal',
        stapleId: deal.stapleId,
        dealId: deal.id,
        name: staple?.name ?? deal.flyerTitle ?? deal.stapleId,
        aisle: staple?.aisle ?? 'Dry Goods',
        packageSize: deal.exactSizeWeight,
        quantity: 1,
        storeBanner: deal.banner,
        brandName: deal.brandName,
        regularPrice: deal.regularPrice,
        estimatedPrice: deal.salePrice,
        taxableHST: staple?.taxableHST ?? false,
        checked: false,
      };

      return {
        ...prev,
        shoppingList: [...prev.shoppingList, nextItem],
      };
    });
  };

  const handleToggleCheckedShoppingItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      ),
    }));
  };

  const handleUpdateShoppingQuantity = (id: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(1, item.quantity + delta) }
          : item
      ),
    }));
  };

  const handleUpdateShoppingItemStore = (
    id: string,
    storeBanner: StoreBanner | undefined,
    customStoreName: string | undefined,
    deal?: Deal | null,
    fallbackPrice?: number
  ) => {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.map((item) => {
        if (item.id !== id) return item;
        return {
          ...item,
          storeBanner,
          customStoreName,
          dealId: deal ? deal.id : undefined,
          brandName: deal ? deal.brandName : undefined,
          packageSize: deal ? deal.exactSizeWeight : item.packageSize,
          regularPrice: deal ? deal.regularPrice : item.regularPrice,
          estimatedPrice: deal
            ? deal.salePrice
            : typeof fallbackPrice === 'number'
            ? fallbackPrice
            : item.estimatedPrice,
        };
      }),
    }));
  };

  const handleRemoveShoppingItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.filter((item) => item.id !== id),
    }));
  };

  const handleClearCheckedShoppingItems = () => {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.filter((item) => !item.checked),
    }));
  };

  const handleClearAllShoppingItems = () => {
    setState((prev) => ({
      ...prev,
      shoppingList: [],
    }));
  };

  const handleAddCustomShoppingItem = (
    name: string,
    aisle: Aisle,
    packageSize: string,
    estimatedPrice: number,
    taxableHST: boolean
  ) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const safePrice =
      Number.isFinite(estimatedPrice) && estimatedPrice >= 0
        ? Number(estimatedPrice.toFixed(2))
        : 0;
    const newItem: ManualShoppingItem = {
      id: `custom-shop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      source: 'custom',
      name: trimmed,
      aisle,
      packageSize: packageSize.trim() || '1 item',
      quantity: 1,
      estimatedPrice: safePrice,
      taxableHST,
      checked: false,
    };
    setState((prev) => ({
      ...prev,
      shoppingList: [...prev.shoppingList, newItem],
    }));
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#262522]">
      {/* Compact Sticky Top Bar + Primary Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#E6DFD3] bg-[#FFFFFF]/95 backdrop-blur-sm">
        <div className="border-b border-[#EFE9DF]">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4">
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
              <img
                src="/icon.svg"
                alt=""
                className="h-6 w-6 sm:h-7 sm:w-7 shrink-0 rounded-lg"
              />
              <span className="font-display text-[15px] min-[380px]:text-base sm:text-lg font-semibold tracking-tight text-[#262522] truncate">
                Heart and Home
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={handleOpenTour}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#E6DFD3] bg-[#EFE9DF] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#E6DFD3] whitespace-nowrap shrink-0"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
                <span>? Tour</span>
              </button>
              <PWAInstallButton />
            </div>
          </div>
        </div>

        <nav
          aria-label="Primary navigation"
          className="mx-auto max-w-5xl px-1 sm:px-4"
        >
          <div className="grid h-14 sm:h-12 grid-cols-5">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              const badgeCount =
                tab.id === 'shopping' ? state.shoppingList.length : 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={
                    tab.id === 'shopping' ? 'Shopping List' : tab.label
                  }
                  className="relative flex min-h-[44px] flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-1 sm:px-2 text-center transition-colors hover:bg-[#FAF7F2]/70 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#5E7563]"
                >
                  <span className="relative inline-flex shrink-0">
                    <Icon
                      className={`h-4 w-4 sm:h-4 sm:w-4 transition-colors ${
                        active ? 'text-[#5E7563]' : 'text-[#5B574F]'
                      }`}
                      strokeWidth={active ? 2.25 : 1.75}
                      aria-hidden="true"
                    />
                    {badgeCount > 0 && (
                      <span className="absolute -right-2.5 -top-1.5 sm:static sm:ml-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#5E7563] px-1 text-[10px] font-bold leading-none text-white tabular-nums sm:hidden">
                        {badgeCount > 99 ? '99+' : badgeCount}
                      </span>
                    )}
                  </span>
                  <span
                    className={`text-[10px] sm:text-xs leading-none tracking-tight whitespace-nowrap ${
                      active
                        ? 'font-bold text-[#5E7563]'
                        : 'font-medium text-[#5B574F]'
                    }`}
                  >
                    {tab.label}
                  </span>
                  {badgeCount > 0 && (
                    <span className="hidden sm:inline-flex h-4 min-w-[18px] items-center justify-center rounded-full bg-[#5E7563] px-1.5 text-[10px] font-bold leading-none text-white tabular-nums">
                      {badgeCount > 99 ? '99+' : badgeCount}
                    </span>
                  )}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 h-[3px] w-10 sm:w-14 rounded-t-full bg-[#5E7563]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
        <TourStrip
          visible={tourVisible}
          stepIndex={tourStep}
          onSelectTab={setActiveTab}
          onStepChange={setTourStep}
          onDismiss={handleDismissTour}
        />

        {activeTab === 'pantry' && (
          <PantryScreen
            state={state}
            lastWeekDishSuggestions={lastWeekDishSuggestions}
            onToggleHaveIt={handleToggleHaveIt}
            onToggleUseSoon={handleToggleUseSoon}
            onToggleShoppingStaple={handleToggleShoppingStaple}
            onOpenShoppingList={() => setActiveTab('shopping')}
            onAddCustomStaple={handleAddCustomStaple}
            onRemoveCustomStaple={handleRemoveCustomStaple}
            onAddLeftover={handleAddLeftover}
            onUpdateLeftoverPortions={handleUpdateLeftoverPortions}
            onRemoveLeftover={handleRemoveLeftover}
            onChangeEatSoonThreshold={handleChangeEatSoonThreshold}
          />
        )}

        {activeTab === 'meals' && (
          <MealPlanScreen
            state={state}
            dinners={dinners}
            budgetSwapsApplied={budgetSwapsApplied}
            onToggleDietary={handleToggleDietary}
            onToggleLeftoversNight={handleToggleLeftoversNight}
            onSwapMeal={handleSwapMeal}
            onSelectRecipeForSlot={handleSelectRecipeForSlot}
            onAddCustomRecipe={handleAddCustomRecipe}
            onRemoveCustomRecipe={handleRemoveCustomRecipe}
            onUnlockDemo={handleUnlockDemo}
            onResumeFromPause={handleUnlockDemo}
          />
        )}

        {activeTab === 'grocery' && (
          <GroceryListScreen
            state={state}
            basket={basket}
            budgetSwapsApplied={budgetSwapsApplied}
            lowestPossibleReached={lowestPossibleReached}
            onToggleCheckedGrocery={handleToggleCheckedGrocery}
            onAddCustomGroceryItem={handleAddCustomGroceryItem}
            onRemoveCustomGroceryItem={handleRemoveCustomGroceryItem}
            onUpdateBudgetCap={handleUpdateBudgetCap}
            onToggleBudgetCapActive={handleToggleBudgetCapActive}
            onUpdateItemPriceCap={handleUpdateItemPriceCap}
            onToggleItemPriceCapActive={handleToggleItemPriceCapActive}
            onUnlockDemo={handleUnlockDemo}
            onResumeFromPause={handleUnlockDemo}
          />
        )}

        {activeTab === 'deals' && (
          <DealsScreen
            state={state}
            basket={basket}
            syncingDeals={syncingDeals}
            syncError={syncError}
            onSyncLiveDeals={(postal) => void syncLiveDeals(postal, true)}
            onToggleShoppingDeal={handleToggleShoppingDeal}
            onOpenShoppingList={() => setActiveTab('shopping')}
            onUpdateItemPriceCap={handleUpdateItemPriceCap}
            onToggleItemPriceCapActive={handleToggleItemPriceCapActive}
            onSelectHomeStore={handleSelectHomeStore}
            onToggleAcceptedBanner={handleToggleAcceptedBanner}
            onMarkWeekShopped={handleMarkWeekShopped}
            onBoughtLastWeekAction={handleBoughtLastWeekAction}
            onUnlockDemo={handleUnlockDemo}
            onTogglePauseForTightWeek={handleTogglePauseForTightWeek}
            onResetToFreePreview={handleResetToFreePreview}
          />
        )}

        {activeTab === 'shopping' && (
          <ShoppingListScreen
            state={state}
            onToggleCheckedItem={handleToggleCheckedShoppingItem}
            onUpdateQuantity={handleUpdateShoppingQuantity}
            onUpdateItemStore={handleUpdateShoppingItemStore}
            onRemoveItem={handleRemoveShoppingItem}
            onClearChecked={handleClearCheckedShoppingItems}
            onClearAll={handleClearAllShoppingItems}
            onAddCustomShoppingItem={handleAddCustomShoppingItem}
            onNavigateTab={setActiveTab}
          />
        )}
      </main>

      {/* Offline indicator for grocery aisle use */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#E6DFD3] bg-[#F3E5CF] px-3.5 py-1.5 text-xs font-semibold text-[#5C431E] shadow-md whitespace-nowrap"
        >
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Offline — Pantry, list &amp; price matches saved locally</span>
        </div>
      )}
    </div>
  );
}
