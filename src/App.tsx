import {
  Heart,
  HelpCircle,
  Link2,
  Package,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  Utensils,
  WifiOff,
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DealsScreen, type DealsSection } from './components/DealsScreen';
import { FavoritesScreen } from './components/FavoritesScreen';
import { FoodScreen } from './components/FoodScreen';
import { MealPlanScreen } from './components/MealPlanScreen';
import { PlansModal } from './components/PlansModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RemindersButton } from './components/RemindersPanel';
import { ShoppingListScreen } from './components/ShoppingListScreen';
import { SuppliesScreen } from './components/SuppliesScreen';
import { TourStrip } from './components/TourStrip';
import { auth, googleProvider } from './firebase';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type {
  Aisle,
  AppState,
  CalendarDayMeals,
  CalendarMealEntry,
  Deal,
  DietaryTag,
  GroceryListItem,
  ManualShoppingItem,
  MealPeriod,
  MealSlotSelection,
  QuickMealItem,
  QuickMealKind,
  Recipe,
  RestockCycle,
  ShoppingSnapshot,
  Staple,
  StoreBanner,
  SubscriptionTier,
  TabId,
} from './types';
import { getWeekDateKeys } from './utils/calendar';
import {
  buildMealPlan,
  computeBasketSummary,
  getActiveDeals,
  getAllStaplesMap,
  getCheapestDealForStaple,
  getNextSwapRecipe,
  getRegularPriceEstimate,
  isHouseholdAisle,
} from './utils/planner';
import { readPendingSyncFromLocationHash } from './utils/backup';
import {
  createHousehold,
  getSyncStateFingerprint,
  type HouseholdMemberInfo,
  type HouseholdMetadata,
  joinHouseholdByCode,
  leaveHousehold,
  loadActiveHouseholdId,
  loadHouseholdMembers,
  loadHouseholdMetadata,
  mergeRemoteStateIntoLocal,
  pushHouseholdState,
  subscribeToHouseholdState,
} from './utils/householdSync';
import { searchLiveFlyerDeals } from './utils/liveDealsApi';
import {
  computeActiveReminders,
  loadReminderSettings,
  type ReminderSettings,
  saveReminderSettings,
  sendBrowserNotification,
} from './utils/reminders';
import {
  type ExactSearchQuotaInfo,
  getCachedDealsForPostal,
  getExactSearchQuota,
  getTodayDateInput,
  incrementExactSearchQuota,
  isTourDismissed,
  loadAppState,
  saveAppState,
  setCachedDealsForPostal,
  setTourDismissed,
} from './utils/storage';

const TABS: Array<{
  id: TabId;
  label: string;
  shortLabel: string;
  icon: typeof Package;
}> = [
  { id: 'food', label: 'Food', shortLabel: 'Food', icon: Package },
  { id: 'supplies', label: 'Supplies', shortLabel: 'Supplies', icon: ShoppingBag },
  { id: 'meals', label: 'Meal Plan', shortLabel: 'Meals', icon: Utensils },
  { id: 'favorites', label: 'Favorites', shortLabel: 'Favs', icon: Heart },
  { id: 'shopping', label: 'Shop List', shortLabel: 'Shop', icon: ShoppingCart },
  { id: 'deals', label: 'Deals', shortLabel: 'Deals', icon: Tag },
];

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<TabId>('food');
  const [dealsSection, setDealsSection] = useState<DealsSection>('savings');
  const [tourVisible, setTourVisible] = useState<boolean>(
    () => !isTourDismissed()
  );
  const [tourStep, setTourStep] = useState<number>(0);
  const [liveSearchLoading, setLiveSearchLoading] = useState<boolean>(false);
  const [liveSearchError, setLiveSearchError] = useState<string | null>(null);
  const [plansModalOpen, setPlansModalOpen] = useState<boolean>(false);
  const [exactQuota, setExactQuota] = useState<ExactSearchQuotaInfo>(() =>
    getExactSearchQuota(state.subscriptionTier)
  );
  const [pendingSync, setPendingSync] = useState<{
    state: AppState;
    summary: string;
  } | null>(null);
  const [syncHashError, setSyncHashError] = useState<string | null>(null);

  // Firebase Auth & Real-Time Household Sync state
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [household, setHousehold] = useState<HouseholdMetadata | null>(null);
  const [householdMembers, setHouseholdMembers] = useState<HouseholdMemberInfo[]>([]);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const lastSyncedFingerprintRef = useRef<string>('');
  const syncTimerRef = useRef<number | null>(null);

  // Smart Reminders state
  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(() =>
    loadReminderSettings()
  );

  useEffect(() => {
    saveReminderSettings(reminderSettings);
  }, [reminderSettings]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setHousehold(null);
        setHouseholdMembers([]);
        setSyncStatus('idle');
        setSyncError(null);
        lastSyncedFingerprintRef.current = '';
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !authUser) return;
    let active = true;
    void (async () => {
      try {
        const hhId = await loadActiveHouseholdId(authUser.uid);
        if (!active || !hhId) return;
        const [meta, members] = await Promise.all([
          loadHouseholdMetadata(hhId),
          loadHouseholdMembers(hhId),
        ]);
        if (!active) return;
        if (meta) {
          setHousehold(meta);
          setHouseholdMembers(members);
          setSyncStatus('synced');
        }
      } catch (err) {
        if (!active) return;
        setSyncStatus('error');
        setSyncError(
          err instanceof Error ? err.message : 'Could not load household sync info.'
        );
      }
    })();
    return () => {
      active = false;
    };
  }, [authReady, authUser]);

  const activeHouseholdId = household?.id ?? null;
  const activeUserId = authUser?.uid ?? null;

  useEffect(() => {
    if (!authReady || !activeUserId || !activeHouseholdId) return;
    const unsub = subscribeToHouseholdState(
      activeHouseholdId,
      (remoteData) => {
        setState((prev) => {
          const merged = mergeRemoteStateIntoLocal(prev, remoteData);
          const nextFp = getSyncStateFingerprint(merged);
          lastSyncedFingerprintRef.current = nextFp;
          return nextFp === getSyncStateFingerprint(prev) ? prev : merged;
        });
        setSyncStatus('synced');
        setSyncError(null);
      },
      (err) => {
        setSyncStatus('error');
        setSyncError(err.message);
      }
    );
    return unsub;
  }, [authReady, activeUserId, activeHouseholdId]);

  useEffect(() => {
    if (!authReady || !activeUserId || !activeHouseholdId) return;
    const currentFp = getSyncStateFingerprint(state);
    if (!lastSyncedFingerprintRef.current || currentFp === lastSyncedFingerprintRef.current) {
      return;
    }
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }
    setSyncStatus('syncing');
    syncTimerRef.current = window.setTimeout(() => {
      void pushHouseholdState(activeHouseholdId, activeUserId, state)
        .then(() => {
          lastSyncedFingerprintRef.current = currentFp;
          setSyncStatus('synced');
          setSyncError(null);
        })
        .catch((err) => {
          setSyncStatus('error');
          setSyncError(
            err instanceof Error ? err.message : 'Could not sync changes right now.'
          );
        });
    }, 1500);
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [state, authReady, activeUserId, activeHouseholdId]);

  const activeReminders = useMemo(
    () => computeActiveReminders(state, reminderSettings),
    [state, reminderSettings]
  );

  useEffect(() => {
    if (!reminderSettings.browserEnabled) return;
    if (activeReminders.length === 0) return;
    const today = getTodayDateInput();
    if (reminderSettings.lastBrowserNotifyDateKey === today) return;
    const top = activeReminders[0];
    const sent = sendBrowserNotification(
      `Heart and Home · ${activeReminders.length} reminder${
        activeReminders.length === 1 ? '' : 's'
      }`,
      top.title
    );
    if (sent) {
      setReminderSettings((prev) => ({
        ...prev,
        lastBrowserNotifyDateKey: today,
      }));
    }
  }, [
    reminderSettings.browserEnabled,
    reminderSettings.lastBrowserNotifyDateKey,
    activeReminders,
  ]);

  useEffect(() => {
    if (!window.location.hash.startsWith('#sync=')) return;
    let active = true;
    void readPendingSyncFromLocationHash()
      .then((result) => {
        if (!active || !result) return;
        setPendingSync(result);
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`
        );
      })
      .catch((err) => {
        if (!active) return;
        setSyncHashError(
          err instanceof Error
            ? err.message
            : 'Could not read that device sync link.'
        );
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`
        );
      });
    return () => {
      active = false;
    };
  }, []);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const handleUpdatePostalCode = (postalCode: string) => {
    const normalizedInput = postalCode.toUpperCase();
    const cached = getCachedDealsForPostal(normalizedInput);
    setLiveSearchError(null);
    setState((prev) => ({
      ...prev,
      postalCode: normalizedInput,
      ...(cached
        ? {
            cachedLiveDeals: cached.deals,
            liveDealsCount: cached.liveCount,
            liveDealsLastSynced: cached.syncedAt,
            liveSearchCity: cached.cityArea,
            liveSearchWeekLabel: cached.weekLabel,
            liveSearchSources: cached.sources,
            liveDealsSyncedPostalCode: cached.postalCode,
            liveSearchMode: cached.mode,
          }
        : {}),
    }));
  };

  const handleSearchLiveDeals = async (
    overridePostalCode?: string,
    refresh = false
  ) => {
    const targetPostal = (overridePostalCode ?? state.postalCode).trim();
    if (!targetPostal) {
      setLiveSearchError(
        'Please enter a Canadian postal code (for example, N2H 5A5 or K1P 1J1).'
      );
      return;
    }

    if (!refresh) {
      const cached = getCachedDealsForPostal(targetPostal);
      if (cached) {
        setLiveSearchError(null);
        setState((prev) => ({
          ...prev,
          postalCode: cached.postalCode,
          cachedLiveDeals: cached.deals,
          liveDealsCount: cached.liveCount,
          liveDealsLastSynced: cached.syncedAt,
          liveSearchCity: cached.cityArea,
          liveSearchWeekLabel: cached.weekLabel,
          liveSearchSources: cached.sources,
          liveDealsSyncedPostalCode: cached.postalCode,
          liveSearchMode: cached.mode,
          swappedRecipeIds: [],
        }));
        return;
      }
    }

    const latestQuota = getExactSearchQuota(state.subscriptionTier);
    setExactQuota(latestQuota);
    const requestMode: 'auto' | 'estimate_only' =
      latestQuota.isUnlimited || latestQuota.remaining > 0
        ? 'auto'
        : 'estimate_only';

    setLiveSearchLoading(true);
    setLiveSearchError(null);
    try {
      const result = await searchLiveFlyerDeals(
        targetPostal,
        refresh && requestMode === 'auto',
        requestMode
      );
      if (
        !latestQuota.isUnlimited &&
        requestMode === 'auto' &&
        (result.mode === 'exact_flyer' || result.mode === 'live_search')
      ) {
        setExactQuota(incrementExactSearchQuota());
      } else {
        setExactQuota(getExactSearchQuota(state.subscriptionTier));
      }
      if (result.deals.length > 0) {
        setCachedDealsForPostal(result.postalCode, {
          postalCode: result.postalCode,
          cityArea: result.cityArea,
          weekLabel: result.weekLabel,
          syncedAt: result.syncedAt,
          liveCount: result.liveCount,
          deals: result.deals,
          sources: result.sources,
          mode: result.mode,
        });
      }
      setState((prev) => ({
        ...prev,
        postalCode: result.postalCode,
        cachedLiveDeals: result.deals,
        liveDealsCount: result.liveCount,
        liveDealsLastSynced: result.syncedAt,
        liveSearchCity: result.cityArea,
        liveSearchWeekLabel: result.weekLabel,
        liveSearchSources: result.sources,
        liveDealsSyncedPostalCode: result.postalCode,
        liveSearchMode: result.mode,
        swappedRecipeIds: [],
      }));
      if (result.deals.length === 0) {
        setLiveSearchError(
          `Search completed for ${result.postalCode}, but no matching flyer prices were parsed yet. Try Refresh or check the official flyers below.`
        );
      }
    } catch (err) {
      const exactError =
        err instanceof Error
          ? err.message
          : typeof err === 'string' && err.trim()
          ? err.trim()
          : JSON.stringify(err) || String(err);
      setLiveSearchError(exactError);
    } finally {
      setLiveSearchLoading(false);
    }
  };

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
    setActiveTab('food');
    setTourVisible(true);
    setTourDismissed(false);
  };

  // Food & Supplies handlers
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
            restockCycle: current.restockCycle,
            lastPurchasedDate: nextHave
              ? getTodayDateInput()
              : current.lastPurchasedDate,
          },
        },
        shoppingList: nextHave
          ? prev.shoppingList.filter((item) => item.stapleId !== stapleId)
          : prev.shoppingList,
        dismissedAutoQueueIds: nextHave
          ? prev.dismissedAutoQueueIds.filter((id) => id !== stapleId)
          : prev.dismissedAutoQueueIds,
        dismissedRunStapleIds: prev.dismissedRunStapleIds.filter(
          (id) => id !== stapleId
        ),
      };
    });
  };

  const handleRanOut = (staple: Staple) => {
    setState((prev) => {
      const current = prev.pantry[staple.id] ?? {
        haveIt: false,
        useSoon: false,
        fromLastWeek: false,
      };
      const alreadyQueued = prev.shoppingList.some(
        (item) =>
          item.id === `pantry:${staple.id}` || item.stapleId === staple.id
      );

      let nextShoppingList = prev.shoppingList;
      if (!alreadyQueued) {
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

        const queuedItem: ManualShoppingItem = {
          id: `pantry:${staple.id}`,
          source: 'pantry',
          stapleId: staple.id,
          name: staple.name,
          aisle: staple.aisle,
          packageSize: cheapestDeal
            ? cheapestDeal.exactSizeWeight
            : staple.packageSize,
          quantity: 1,
          storeBanner: cheapestDeal ? cheapestDeal.banner : undefined,
          brandName: cheapestDeal ? cheapestDeal.brandName : undefined,
          regularPrice,
          estimatedPrice,
          taxableHST: staple.taxableHST,
          checked: false,
        };
        nextShoppingList = [...prev.shoppingList, queuedItem];
      }

      return {
        ...prev,
        pantry: {
          ...prev.pantry,
          [staple.id]: {
            haveIt: false,
            useSoon: false,
            fromLastWeek: false,
            restockCycle: current.restockCycle ?? staple.restockCycle,
            lastPurchasedDate: current.lastPurchasedDate,
          },
        },
        shoppingList: nextShoppingList,
        dismissedAutoQueueIds: prev.dismissedAutoQueueIds.filter(
          (id) => id !== staple.id
        ),
        dismissedRunStapleIds: prev.dismissedRunStapleIds.filter(
          (id) => id !== staple.id
        ),
      };
    });
  };

  const handleHideStarterStaple = (stapleId: string) => {
    setState((prev) => {
      const current = prev.pantry[stapleId];
      const nextHidden = prev.hiddenStapleIds.includes(stapleId)
        ? prev.hiddenStapleIds
        : [...prev.hiddenStapleIds, stapleId];
      return {
        ...prev,
        hiddenStapleIds: nextHidden,
        pantry: current
          ? {
              ...prev.pantry,
              [stapleId]: {
                ...current,
                haveIt: false,
                useSoon: false,
                fromLastWeek: false,
              },
            }
          : prev.pantry,
        shoppingList: prev.shoppingList.filter(
          (item) => item.stapleId !== stapleId
        ),
        dismissedAutoQueueIds: prev.dismissedAutoQueueIds.filter(
          (id) => id !== stapleId
        ),
        dismissedRunStapleIds: prev.dismissedRunStapleIds.filter(
          (id) => id !== stapleId
        ),
      };
    });
  };

  const handleRestoreHiddenStaples = (aisles: Aisle[]) => {
    const aisleSet = new Set(aisles);
    const allStaples = getAllStaplesMap(state);
    setState((prev) => ({
      ...prev,
      hiddenStapleIds: prev.hiddenStapleIds.filter((id) => {
        const staple = allStaples[id];
        return staple ? !aisleSet.has(staple.aisle) : false;
      }),
    }));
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
            restockCycle: current.restockCycle,
            lastPurchasedDate: current.lastPurchasedDate,
          },
        },
      };
    });
  };

  const handleChangeRestockCycle = (stapleId: string, cycle: RestockCycle) => {
    setState((prev) => {
      const current = prev.pantry[stapleId] ?? {
        haveIt: false,
        useSoon: false,
        fromLastWeek: false,
      };
      return {
        ...prev,
        pantry: {
          ...prev.pantry,
          [stapleId]: {
            ...current,
            restockCycle: cycle,
          },
        },
        dismissedAutoQueueIds: prev.dismissedAutoQueueIds.filter(
          (id) => id !== stapleId
        ),
      };
    });
  };

  const handleToggleAutoQueueDueRestocks = () => {
    setState((prev) => {
      const nextAutoQueue = !prev.autoQueueDueRestocks;
      return {
        ...prev,
        autoQueueDueRestocks: nextAutoQueue,
        dismissedAutoQueueIds: nextAutoQueue ? [] : prev.dismissedAutoQueueIds,
      };
    });
  };

  const handleAddLeftover = (
    dishName: string,
    portions: 1 | 2 | 3 | 4,
    madeOn: string,
    plannedSlotIndex: number | null = null
  ) => {
    setState((prev) => ({
      ...prev,
      cookedLeftovers: [
        {
          id: `leftover-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          dishName,
          portions,
          madeOn,
          plannedSlotIndex,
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

  const handleAssignLeftoverToSlot = (
    id: string,
    slotIndex: number | null
  ) => {
    setState((prev) => ({
      ...prev,
      cookedLeftovers: prev.cookedLeftovers.map((item) =>
        item.id === id ? { ...item, plannedSlotIndex: slotIndex } : item
      ),
    }));
  };

  const handleRemoveLeftover = (id: string) => {
    setState((prev) => ({
      ...prev,
      cookedLeftovers: prev.cookedLeftovers.filter((item) => item.id !== id),
      plannedLunches: (prev.plannedLunches ?? []).filter(
        (l) => l.leftoverId !== id
      ),
    }));
  };

  const handleAddQuickMeal = (item: Omit<QuickMealItem, 'id'>) => {
    const id = `${item.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const safeDays = Math.max(1, Math.min(7, Math.round(item.days || 1)));
    const nextItem: QuickMealItem = {
      ...item,
      id,
      title: item.title.trim().slice(0, 80),
      days: safeDays,
    };
    if (!nextItem.title) return;
    setState((prev) =>
      item.kind === 'breakfast'
        ? {
            ...prev,
            plannedBreakfasts: [...(prev.plannedBreakfasts ?? []), nextItem],
          }
        : {
            ...prev,
            plannedLunches: [...(prev.plannedLunches ?? []), nextItem],
          }
    );
  };

  const handleUpdateQuickMealDays = (
    kind: QuickMealKind,
    id: string,
    days: number
  ) => {
    const safeDays = Math.max(1, Math.min(7, Math.round(days || 1)));
    setState((prev) =>
      kind === 'breakfast'
        ? {
            ...prev,
            plannedBreakfasts: (prev.plannedBreakfasts ?? []).map((item) =>
              item.id === id ? { ...item, days: safeDays } : item
            ),
          }
        : {
            ...prev,
            plannedLunches: (prev.plannedLunches ?? []).map((item) =>
              item.id === id ? { ...item, days: safeDays } : item
            ),
          }
    );
  };

  const handleRemoveQuickMeal = (kind: QuickMealKind, id: string) => {
    setState((prev) =>
      kind === 'breakfast'
        ? {
            ...prev,
            plannedBreakfasts: (prev.plannedBreakfasts ?? []).filter(
              (item) => item.id !== id
            ),
          }
        : {
            ...prev,
            plannedLunches: (prev.plannedLunches ?? []).filter(
              (item) => item.id !== id
            ),
          }
    );
  };

  const handleAddBatchPrep = (
    name: string,
    sourceSlotIndex: number,
    slotIndexes: number[],
    stapleId?: string,
    isFullMeal = false
  ) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const uniqueSlots = Array.from(new Set([sourceSlotIndex, ...slotIndexes]))
      .filter((s) => Number.isInteger(s) && s >= 0 && s < 10)
      .sort((a, b) => a - b);
    if (uniqueSlots.length < 2) return;

    setState((prev) => ({
      ...prev,
      batchPrepItems: [
        {
          id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: trimmed.slice(0, 80),
          stapleId,
          sourceSlotIndex: uniqueSlots.includes(sourceSlotIndex)
            ? sourceSlotIndex
            : uniqueSlots[0],
          slotIndexes: uniqueSlots,
          isFullMeal,
        },
        ...(prev.batchPrepItems ?? []),
      ],
    }));
  };

  const handleRepeatDinnerForSlots = (
    recipeId: string,
    recipeTitle: string,
    sourceSlotIndex: number,
    slotIndexes: number[]
  ) => {
    const uniqueSlots = Array.from(new Set([sourceSlotIndex, ...slotIndexes]))
      .filter((s) => Number.isInteger(s) && s >= 0 && s < 10)
      .sort((a, b) => a - b);
    if (uniqueSlots.length < 2) return;

    setState((prev) => {
      const nextSwaps = [...prev.swappedRecipeIds];
      for (const slot of uniqueSlots) {
        nextSwaps[slot] = recipeId;
      }
      // Replace any earlier full-meal batch link covering the same source slot
      const remaining = (prev.batchPrepItems ?? []).filter(
        (b) => !(b.isFullMeal && b.sourceSlotIndex === sourceSlotIndex)
      );
      const sourceServings = prev.dinnerServingsBySlot?.[sourceSlotIndex];
      const nextServings = sourceServings
        ? {
            ...(prev.dinnerServingsBySlot ?? {}),
            ...Object.fromEntries(uniqueSlots.map((slot) => [slot, sourceServings])),
          }
        : prev.dinnerServingsBySlot ?? {};
      return {
        ...prev,
        swappedRecipeIds: nextSwaps,
        dinnerServingsBySlot: nextServings,
        batchPrepItems: [
          {
            id: `meal-repeat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: recipeTitle.slice(0, 80),
            sourceSlotIndex: uniqueSlots.includes(sourceSlotIndex)
              ? sourceSlotIndex
              : uniqueSlots[0],
            slotIndexes: uniqueSlots,
            isFullMeal: true,
          },
          ...remaining,
        ],
      };
    });
  };

  const handleRemoveBatchPrep = (id: string) => {
    setState((prev) => ({
      ...prev,
      batchPrepItems: (prev.batchPrepItems ?? []).filter((b) => b.id !== id),
    }));
  };

  const handleAssignRecipeToMeals = (
    recipe: Recipe,
    slots: MealSlotSelection[],
    servings: 2 | 4 | 6 = 4,
    weekOffset = 0
  ) => {
    if (slots.length === 0) return;
    const weekKeys = getWeekDateKeys(weekOffset);
    const dinnerIndexes = Array.from(
      new Set(
        slots
          .filter((s) => s.period === 'dinner')
          .map((s) => s.index)
          .filter((i) => i >= 0 && i < 7)
      )
    ).sort((a, b) => a - b);
    const breakfastIndexes = Array.from(
      new Set(
        slots
          .filter((s) => s.period === 'breakfast')
          .map((s) => s.index)
          .filter((i) => i >= 0 && i < 7)
      )
    ).sort((a, b) => a - b);
    const lunchIndexes = Array.from(
      new Set(
        slots
          .filter((s) => s.period === 'lunch')
          .map((s) => s.index)
          .filter((i) => i >= 0 && i < 7)
      )
    ).sort((a, b) => a - b);

    setState((prev) => {
      // 1. Update weekly dinner plan slots if any dinner slot is selected
      let nextSwaps = prev.swappedRecipeIds;
      let nextServings = prev.dinnerServingsBySlot ?? {};
      let nextBatchPrep = prev.batchPrepItems ?? [];
      if (dinnerIndexes.length > 0) {
        nextSwaps = dinners.map((d) =>
          dinnerIndexes.length === 1 && d.recipe.id === recipe.id
            ? ''
            : d.recipe.id
        );
        const updatedServings = { ...nextServings };
        for (const idx of dinnerIndexes) {
          nextSwaps[idx] = recipe.id;
          updatedServings[idx] = servings;
        }
        nextServings = updatedServings;
        if (dinnerIndexes.length >= 2) {
          const primary = dinnerIndexes[0];
          const remaining = nextBatchPrep.filter(
            (b) => !(b.isFullMeal && b.sourceSlotIndex === primary)
          );
          nextBatchPrep = [
            {
              id: `meal-repeat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: recipe.title.slice(0, 80),
              sourceSlotIndex: primary,
              slotIndexes: dinnerIndexes,
              isFullMeal: true,
            },
            ...remaining,
          ];
        }
      }

      // 2. Sync into calendarMeals for the target week across B/L/D
      const nextCalendar: Record<string, CalendarDayMeals> = {
        ...(prev.calendarMeals ?? {}),
      };
      const putOnCalendar = (period: MealPeriod, indexes: number[]) => {
        for (const idx of indexes) {
          const dateKey = weekKeys[idx];
          if (!dateKey) continue;
          const existingDay = nextCalendar[dateKey] ?? {
            breakfast: [],
            lunch: [],
            dinner: [],
          };
          const newEntry: CalendarMealEntry = {
            id: `cal-${period}-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
            title: recipe.title.slice(0, 80),
            recipeId: recipe.id,
            ...(period === 'dinner' ? { servings } : {}),
            source: 'recipe',
          };
          // Replace dinner slot cleanly for that day; avoid duplicate recipe entries in B/L
          const filtered =
            period === 'dinner'
              ? []
              : existingDay[period].filter((e) => e.recipeId !== recipe.id);
          nextCalendar[dateKey] = {
            ...existingDay,
            [period]: [...filtered, newEntry].slice(0, 5),
          };
        }
      };
      putOnCalendar('breakfast', breakfastIndexes);
      putOnCalendar('lunch', lunchIndexes);
      putOnCalendar('dinner', dinnerIndexes);

      // 3. Mirror breakfast/lunch recipe picks into daytime quick meals so pantry checks stay connected
      const upsertQuickMeal = (
        list: QuickMealItem[],
        kind: QuickMealKind,
        indexes: number[]
      ): QuickMealItem[] => {
        if (indexes.length === 0) return list;
        const existingIdx = list.findIndex(
          (item) =>
            item.recipeId === recipe.id ||
            item.title.toLowerCase() === recipe.title.toLowerCase()
        );
        const daysCount = Math.max(1, Math.min(7, indexes.length));
        if (existingIdx >= 0) {
          return list.map((item, idx) =>
            idx === existingIdx
              ? {
                  ...item,
                  days: Math.max(item.days, daysCount),
                  recipeId: recipe.id,
                  stapleIds:
                    item.stapleIds.length > 0 ? item.stapleIds : recipe.stapleIds,
                }
              : item
          );
        }
        return [
          ...list,
          {
            id: `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind,
            title: recipe.title.slice(0, 80),
            days: daysCount,
            stapleIds: recipe.stapleIds,
            source: 'custom',
            recipeId: recipe.id,
          },
        ];
      };

      return {
        ...prev,
        swappedRecipeIds: nextSwaps,
        dinnerServingsBySlot: nextServings,
        batchPrepItems: nextBatchPrep,
        calendarMeals: nextCalendar,
        plannedBreakfasts: upsertQuickMeal(
          prev.plannedBreakfasts ?? [],
          'breakfast',
          breakfastIndexes
        ),
        plannedLunches: upsertQuickMeal(
          prev.plannedLunches ?? [],
          'lunch',
          lunchIndexes
        ),
      };
    });
  };

  const handleAddCalendarMeal = (
    dateKey: string,
    period: MealPeriod,
    entry: Omit<CalendarMealEntry, 'id'>
  ) => {
    const newEntry: CalendarMealEntry = {
      ...entry,
      id: `cal-${period}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: entry.title.trim().slice(0, 80),
    };
    if (!newEntry.title) return;
    setState((prev) => {
      const existingDay = prev.calendarMeals?.[dateKey] ?? {
        breakfast: [],
        lunch: [],
        dinner: [],
      };
      return {
        ...prev,
        calendarMeals: {
          ...(prev.calendarMeals ?? {}),
          [dateKey]: {
            ...existingDay,
            [period]: [...existingDay[period], newEntry].slice(0, 5),
          },
        },
      };
    });
  };

  const handleRemoveCalendarMeal = (
    dateKey: string,
    period: MealPeriod,
    entryId: string
  ) => {
    setState((prev) => {
      const existingDay = prev.calendarMeals?.[dateKey];
      if (!existingDay) return prev;
      const nextPeriod = existingDay[period].filter((e) => e.id !== entryId);
      const nextDay: CalendarDayMeals = {
        ...existingDay,
        [period]: nextPeriod,
      };
      const nextCalendar = { ...(prev.calendarMeals ?? {}) };
      if (
        nextDay.breakfast.length === 0 &&
        nextDay.lunch.length === 0 &&
        nextDay.dinner.length === 0
      ) {
        delete nextCalendar[dateKey];
      } else {
        nextCalendar[dateKey] = nextDay;
      }
      return {
        ...prev,
        calendarMeals: nextCalendar,
      };
    });
  };

  const handleFillWeekFromPlan = (weekDateKeys: string[]) => {
    setState((prev) => {
      const nextCalendar: Record<string, CalendarDayMeals> = {
        ...(prev.calendarMeals ?? {}),
      };
      const activeDinners = isFullUnlocked ? dinners : dinners.slice(0, 2);
      activeDinners.forEach((d, idx) => {
        const dateKey = weekDateKeys[idx];
        if (!dateKey) return;
        const day = nextCalendar[dateKey] ?? {
          breakfast: [],
          lunch: [],
          dinner: [],
        };
        if (day.dinner.length === 0) {
          nextCalendar[dateKey] = {
            ...day,
            dinner: [
              {
                id: `cal-dinner-seed-${idx}-${Date.now()}`,
                title: d.recipe.title.slice(0, 80),
                recipeId: d.recipe.id,
                servings:
                  prev.dinnerServingsBySlot?.[d.slotIndex] ??
                  (d.recipe.servings === 2 ||
                  d.recipe.servings === 4 ||
                  d.recipe.servings === 6
                    ? d.recipe.servings
                    : 4),
                source: 'recipe',
              },
            ],
          };
        }
      });

      const expandQuickMeals = (
        period: 'breakfast' | 'lunch',
        items: QuickMealItem[]
      ) => {
        let dayCursor = 0;
        for (const item of items) {
          for (let i = 0; i < item.days && dayCursor < weekDateKeys.length; i++) {
            const dateKey = weekDateKeys[dayCursor];
            const day = nextCalendar[dateKey] ?? {
              breakfast: [],
              lunch: [],
              dinner: [],
            };
            if (day[period].length === 0) {
              nextCalendar[dateKey] = {
                ...day,
                [period]: [
                  {
                    id: `cal-${period}-seed-${dayCursor}-${Date.now()}-${i}`,
                    title: item.title.slice(0, 80),
                    ...(item.recipeId ? { recipeId: item.recipeId } : {}),
                    ...(item.leftoverId ? { leftoverId: item.leftoverId } : {}),
                    source:
                      item.source === 'leftover' ||
                      item.source === 'dinner-leftover'
                        ? 'leftover'
                        : item.recipeId
                          ? 'recipe'
                          : 'quick',
                  },
                ],
              };
            }
            dayCursor += 1;
          }
        }
      };

      expandQuickMeals('breakfast', prev.plannedBreakfasts ?? []);
      expandQuickMeals('lunch', prev.plannedLunches ?? []);

      return { ...prev, calendarMeals: nextCalendar };
    });
  };

  const handleCopyWeekToNext = (
    sourceWeekDateKeys: string[],
    targetWeekDateKeys: string[]
  ) => {
    setState((prev) => {
      const nextCalendar: Record<string, CalendarDayMeals> = {
        ...(prev.calendarMeals ?? {}),
      };
      for (let i = 0; i < Math.min(sourceWeekDateKeys.length, targetWeekDateKeys.length); i++) {
        const src = prev.calendarMeals?.[sourceWeekDateKeys[i]];
        if (!src) continue;
        const cloneList = (list: CalendarMealEntry[], p: MealPeriod) =>
          list.map((entry, idx) => ({
            ...entry,
            id: `cal-copy-${p}-${Date.now()}-${i}-${idx}`,
          }));
        nextCalendar[targetWeekDateKeys[i]] = {
          breakfast: cloneList(src.breakfast, 'breakfast'),
          lunch: cloneList(src.lunch, 'lunch'),
          dinner: cloneList(src.dinner, 'dinner'),
        };
      }
      return { ...prev, calendarMeals: nextCalendar };
    });
  };

  const handleChangeEatSoonThreshold = (days: 3 | 4) => {
    setState((prev) => ({ ...prev, eatSoonThresholdDays: days }));
  };

  const handleAddCustomStaple = (
    name: string,
    aisle: Aisle,
    packageSize: string,
    useSoon: boolean,
    restockCycle?: RestockCycle
  ) => {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const id = `custom-staple-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const household = isHouseholdAisle(aisle);
    const defaultCycle: RestockCycle =
      restockCycle ?? (household ? 'monthly' : 'as_needed');
    const newStaple: Staple = {
      id,
      name: trimmedName,
      aisle,
      packageSize: packageSize.trim() || '1 unit',
      isWholePackageProduce: false,
      taxableHST: household,
      restockCycle: defaultCycle,
      isCustom: true,
    };
    setState((prev) => ({
      ...prev,
      customStaples: [newStaple, ...prev.customStaples],
      pantry: {
        ...prev.pantry,
        [id]: {
          haveIt: true,
          useSoon: household ? false : useSoon,
          fromLastWeek: false,
          restockCycle: defaultCycle,
          lastPurchasedDate: getTodayDateInput(),
        },
      },
    }));
  };

  const handleUpdateCustomStaple = (
    id: string,
    updates: {
      name: string;
      aisle: Aisle;
      packageSize: string;
      restockCycle?: RestockCycle;
    }
  ) => {
    const trimmedName = updates.name.trim();
    if (!trimmedName) return;
    const household = isHouseholdAisle(updates.aisle);
    setState((prev) => {
      const currentEntry = prev.pantry[id];
      const nextCycle =
        updates.restockCycle ?? currentEntry?.restockCycle ?? undefined;
      return {
        ...prev,
        customStaples: prev.customStaples.map((item) =>
          item.id === id
            ? {
                ...item,
                name: trimmedName,
                aisle: updates.aisle,
                packageSize: updates.packageSize.trim() || item.packageSize,
                taxableHST: household,
                restockCycle: nextCycle ?? item.restockCycle,
              }
            : item
        ),
        pantry: currentEntry
          ? {
              ...prev.pantry,
              [id]: {
                ...currentEntry,
                useSoon: household ? false : currentEntry.useSoon,
                restockCycle: nextCycle ?? currentEntry.restockCycle,
              },
            }
          : prev.pantry,
      };
    });
  };

  const handleRemoveCustomStaple = (id: string) => {
    setState((prev) => {
      const nextPantry = { ...prev.pantry };
      delete nextPantry[id];
      return {
        ...prev,
        customStaples: prev.customStaples.filter((item) => item.id !== id),
        pantry: nextPantry,
        shoppingList: prev.shoppingList.filter((item) => item.stapleId !== id),
        dismissedAutoQueueIds: prev.dismissedAutoQueueIds.filter(
          (itemId) => itemId !== id
        ),
        dismissedRunStapleIds: prev.dismissedRunStapleIds.filter(
          (itemId) => itemId !== id
        ),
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

  const handleToggleRestriction = (restrictionId: string) => {
    setState((prev) => {
      const exists = prev.dietaryRestrictions.includes(restrictionId);
      return {
        ...prev,
        dietaryRestrictions: exists
          ? prev.dietaryRestrictions.filter((id) => id !== restrictionId)
          : [...prev.dietaryRestrictions, restrictionId],
        swappedRecipeIds: [],
      };
    });
  };

  const handleAddAvoidIngredient = (term: string) => {
    const cleaned = term.trim();
    if (!cleaned) return;
    setState((prev) => {
      const lower = cleaned.toLowerCase();
      if (prev.avoidIngredients.some((item) => item.toLowerCase() === lower)) {
        return prev;
      }
      return {
        ...prev,
        avoidIngredients: [...prev.avoidIngredients, cleaned],
        swappedRecipeIds: [],
      };
    });
  };

  const handleRemoveAvoidIngredient = (term: string) => {
    setState((prev) => ({
      ...prev,
      avoidIngredients: prev.avoidIngredients.filter((item) => item !== term),
      swappedRecipeIds: [],
    }));
  };

  const handleUpdateSpecialDietaryNotes = (notes: string) => {
    setState((prev) => ({
      ...prev,
      specialDietaryNotes: notes,
    }));
  };

  const handleClearAllRestrictions = () => {
    setState((prev) => ({
      ...prev,
      dietaryRestrictions: [],
      avoidIngredients: [],
      specialDietaryNotes: '',
      swappedRecipeIds: [],
    }));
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

  const handleSetDinnerServings = (slotIndex: number, servings: 2 | 4 | 6) => {
    setState((prev) => ({
      ...prev,
      dinnerServingsBySlot: {
        ...(prev.dinnerServingsBySlot ?? {}),
        [slotIndex]: servings,
      },
    }));
  };

  const handleSelectRecipeForSlot = (
    recipeId: string,
    slotIndex: number,
    servings?: 2 | 4 | 6
  ) => {
    setState((prev) => {
      const nextSwaps = dinners.map((d) =>
        d.recipe.id === recipeId ? '' : d.recipe.id
      );
      nextSwaps[slotIndex] = recipeId;
      return {
        ...prev,
        swappedRecipeIds: nextSwaps,
        ...(servings
          ? {
              dinnerServingsBySlot: {
                ...(prev.dinnerServingsBySlot ?? {}),
                [slotIndex]: servings,
              },
            }
          : {}),
      };
    });
  };

  const handleAddCustomRecipe = (
    recipeInput: Omit<Recipe, 'id' | 'isCustom'>,
    addToSlotIndex: number | null,
    saveToFavorites = false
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
      const nextFavorites =
        saveToFavorites && !prev.favoriteRecipeIds.includes(id)
          ? [id, ...prev.favoriteRecipeIds]
          : prev.favoriteRecipeIds;
      return {
        ...prev,
        customRecipes: [newRecipe, ...prev.customRecipes],
        favoriteRecipeIds: nextFavorites,
        swappedRecipeIds: nextSwaps,
      };
    });
  };

  const handleRemoveCustomRecipe = (recipeId: string) => {
    setState((prev) => ({
      ...prev,
      customRecipes: prev.customRecipes.filter((r) => r.id !== recipeId),
      favoriteRecipeIds: prev.favoriteRecipeIds.filter((id) => id !== recipeId),
      swappedRecipeIds: prev.swappedRecipeIds.filter((id) => id !== recipeId),
    }));
  };

  const handleToggleFavoriteRecipe = (recipeId: string) => {
    setState((prev) => {
      const exists = prev.favoriteRecipeIds.includes(recipeId);
      return {
        ...prev,
        favoriteRecipeIds: exists
          ? prev.favoriteRecipeIds.filter((id) => id !== recipeId)
          : [recipeId, ...prev.favoriteRecipeIds],
      };
    });
  };

  // Budget & price cap handlers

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

    const todayDateInput = getTodayDateInput();

    setState((prev) => {
      const nextPantry = { ...prev.pantry };
      const boughtStapleIds = new Set<string>();

      for (const item of basket.items) {
        if (item.isCustom) continue;
        boughtStapleIds.add(item.staple.id);
        const existing = nextPantry[item.staple.id];
        nextPantry[item.staple.id] = {
          haveIt: true,
          useSoon: item.staple.isWholePackageProduce,
          fromLastWeek: true,
          restockCycle: existing?.restockCycle ?? item.staple.restockCycle,
          lastPurchasedDate: todayDateInput,
        };
      }

      return {
        ...prev,
        pantry: nextPantry,
        monthlySavingsTotal: Number(
          (prev.monthlySavingsTotal + savedThisWeek).toFixed(2)
        ),
        shoppingHistory: [snapshot, ...prev.shoppingHistory].slice(0, 8),
        checkedGroceryIds: [],
        customGroceryItems: [],
        dismissedAutoQueueIds: [],
        dismissedRunStapleIds: [],
        shoppingList: prev.shoppingList.filter(
          (item) =>
            item.source === 'custom'
              ? false
              : !(item.stapleId && boughtStapleIds.has(item.stapleId))
        ),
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
      subscriptionTier: 'free',
      demoTrialUnlocked: false,
      pausedForTightWeek: false,
      budgetCapActive: false,
    }));
    setExactQuota(getExactSearchQuota('free'));
  };

  const handleSelectSubscriptionTier = (tier: SubscriptionTier) => {
    setState((prev) => ({
      ...prev,
      subscriptionTier: tier,
      demoTrialUnlocked: tier === 'essential' || tier === 'pro',
      pausedForTightWeek: false,
    }));
    setExactQuota(getExactSearchQuota(tier));
  };

  // Shopping List & Flyer Queue handlers
  const handleToggleShoppingStaple = (staple: Staple) => {
    setState((prev) => {
      const targetId = `pantry:${staple.id}`;
      const isManuallyQueued = prev.shoppingList.some(
        (item) => item.id === targetId || item.stapleId === staple.id
      );

      if (isManuallyQueued) {
        return {
          ...prev,
          shoppingList: prev.shoppingList.filter(
            (item) => item.id !== targetId && item.stapleId !== staple.id
          ),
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
        dismissedAutoQueueIds: prev.dismissedAutoQueueIds.filter(
          (id) => id !== staple.id
        ),
        dismissedRunStapleIds: prev.dismissedRunStapleIds.filter(
          (id) => id !== staple.id
        ),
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

      const allStaples = getAllStaplesMap(prev);
      const staple = allStaples[deal.stapleId];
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
        dismissedAutoQueueIds: prev.dismissedAutoQueueIds.filter(
          (id) => id !== deal.stapleId
        ),
        dismissedRunStapleIds: prev.dismissedRunStapleIds.filter(
          (id) => id !== deal.stapleId
        ),
      };
    });
  };

  const handleMarkItemBought = (item: GroceryListItem) => {
    const todayDateInput = getTodayDateInput();
    setState((prev) => {
      const allStaples = getAllStaplesMap(prev);
      const existingCatalog = allStaples[item.staple.id];
      const household = isHouseholdAisle(item.staple.aisle);

      const nextShoppingList = prev.shoppingList.filter((listItem) => {
        if (item.shoppingListItemId && listItem.id === item.shoppingListItemId) {
          return false;
        }
        if (listItem.id === item.id) return false;
        if (!item.isCustom && listItem.stapleId === item.staple.id) return false;
        return true;
      });

      const nextCustomGroceryItems = prev.customGroceryItems.filter(
        (custom) => custom.id !== item.id && custom.id !== item.staple.id
      );

      if (existingCatalog) {
        const currentEntry = prev.pantry[existingCatalog.id];
        return {
          ...prev,
          pantry: {
            ...prev.pantry,
            [existingCatalog.id]: {
              haveIt: true,
              useSoon: existingCatalog.isWholePackageProduce,
              fromLastWeek: true,
              restockCycle:
                currentEntry?.restockCycle ?? existingCatalog.restockCycle,
              lastPurchasedDate: todayDateInput,
            },
          },
          shoppingList: nextShoppingList,
          customGroceryItems: nextCustomGroceryItems,
          checkedGroceryIds: prev.checkedGroceryIds.filter(
            (id) => id !== item.staple.id && id !== item.id
          ),
          dismissedAutoQueueIds: prev.dismissedAutoQueueIds.filter(
            (id) => id !== existingCatalog.id
          ),
          dismissedRunStapleIds: prev.dismissedRunStapleIds.filter(
            (id) => id !== existingCatalog.id
          ),
        };
      }

      // Custom one-off item bought on the Shop List -> add into Food or Supplies
      const newCustomId = `custom-staple-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const defaultCycle: RestockCycle = household ? 'monthly' : 'as_needed';
      const promotedStaple: Staple = {
        id: newCustomId,
        name: item.staple.name,
        aisle: item.staple.aisle,
        packageSize: item.staple.packageSize || '1 unit',
        isWholePackageProduce: false,
        taxableHST: household || item.staple.taxableHST,
        restockCycle: defaultCycle,
        isCustom: true,
      };

      return {
        ...prev,
        customStaples: [promotedStaple, ...prev.customStaples],
        pantry: {
          ...prev.pantry,
          [newCustomId]: {
            haveIt: true,
            useSoon: false,
            fromLastWeek: true,
            restockCycle: defaultCycle,
            lastPurchasedDate: todayDateInput,
          },
        },
        shoppingList: nextShoppingList,
        customGroceryItems: nextCustomGroceryItems,
        checkedGroceryIds: prev.checkedGroceryIds.filter(
          (id) => id !== item.id && id !== item.staple.id
        ),
      };
    });
  };

  const handleRemoveRunItem = (item: GroceryListItem) => {
    setState((prev) => {
      const nextShoppingList = prev.shoppingList.filter((listItem) => {
        if (item.shoppingListItemId && listItem.id === item.shoppingListItemId) {
          return false;
        }
        if (listItem.id === item.id) return false;
        if (
          item.source !== 'custom' &&
          listItem.stapleId === item.staple.id
        ) {
          return false;
        }
        return true;
      });

      const nextCustomGroceryItems = prev.customGroceryItems.filter(
        (custom) => custom.id !== item.id && custom.id !== item.staple.id
      );

      const shouldDismissFromRun =
        item.source === 'meal' || item.source === 'restock';

      return {
        ...prev,
        shoppingList: nextShoppingList,
        customGroceryItems: nextCustomGroceryItems,
        checkedGroceryIds: prev.checkedGroceryIds.filter(
          (id) => id !== item.id && id !== item.staple.id
        ),
        dismissedRunStapleIds:
          shouldDismissFromRun &&
          !prev.dismissedRunStapleIds.includes(item.staple.id)
            ? [...prev.dismissedRunStapleIds, item.staple.id]
            : prev.dismissedRunStapleIds,
        dismissedAutoQueueIds:
          item.source === 'restock' &&
          !prev.dismissedAutoQueueIds.includes(item.staple.id)
            ? [...prev.dismissedAutoQueueIds, item.staple.id]
            : prev.dismissedAutoQueueIds,
      };
    });
  };

  const handleRestoreDismissedRunItems = () => {
    setState((prev) => ({
      ...prev,
      dismissedRunStapleIds: [],
      dismissedAutoQueueIds: [],
    }));
  };

  const handleUpdateRunQuantity = (item: GroceryListItem, delta: number) => {
    setState((prev) => {
      if (item.shoppingListItemId) {
        return {
          ...prev,
          shoppingList: prev.shoppingList.map((listItem) =>
            listItem.id === item.shoppingListItemId
              ? { ...listItem, quantity: Math.max(1, listItem.quantity + delta) }
              : listItem
          ),
        };
      }

      const nextQty = Math.max(1, item.quantity + delta);
      const materialized: ManualShoppingItem = {
        id: item.isCustom ? item.id : `pantry:${item.staple.id}`,
        source: item.isCustom ? 'custom' : 'pantry',
        stapleId: item.isCustom ? undefined : item.staple.id,
        name: item.staple.name,
        aisle: item.staple.aisle,
        packageSize: item.staple.packageSize,
        quantity: nextQty,
        storeBanner: item.storeBanner,
        customStoreName: item.customStoreName,
        brandName: item.brandName,
        regularPrice: item.regularPrice,
        estimatedPrice: item.effectivePrice,
        taxableHST: item.staple.taxableHST,
        checked: item.checked,
      };

      return {
        ...prev,
        shoppingList: [...prev.shoppingList, materialized],
        customGroceryItems: prev.customGroceryItems.filter(
          (custom) => custom.id !== item.id
        ),
      };
    });
  };

  const handleUpdateRunItemStore = (
    item: GroceryListItem,
    storeBanner: StoreBanner | undefined,
    customStoreName: string | undefined,
    deal?: Deal | null,
    fallbackPrice?: number
  ) => {
    setState((prev) => {
      const nextEstimatedPrice = deal
        ? deal.salePrice
        : typeof fallbackPrice === 'number'
        ? fallbackPrice
        : item.effectivePrice;

      if (item.shoppingListItemId) {
        return {
          ...prev,
          shoppingList: prev.shoppingList.map((listItem) => {
            if (listItem.id !== item.shoppingListItemId) return listItem;
            return {
              ...listItem,
              storeBanner,
              customStoreName,
              dealId: deal ? deal.id : undefined,
              brandName: deal ? deal.brandName : undefined,
              packageSize: deal ? deal.exactSizeWeight : listItem.packageSize,
              regularPrice: deal ? deal.regularPrice : listItem.regularPrice,
              estimatedPrice: nextEstimatedPrice,
            };
          }),
        };
      }

      const materialized: ManualShoppingItem = {
        id: item.isCustom ? item.id : `pantry:${item.staple.id}`,
        source: item.isCustom ? 'custom' : 'pantry',
        stapleId: item.isCustom ? undefined : item.staple.id,
        dealId: deal ? deal.id : undefined,
        name: item.staple.name,
        aisle: item.staple.aisle,
        packageSize: deal ? deal.exactSizeWeight : item.staple.packageSize,
        quantity: item.quantity,
        storeBanner,
        customStoreName,
        brandName: deal ? deal.brandName : undefined,
        regularPrice: deal ? deal.regularPrice : item.regularPrice,
        estimatedPrice: nextEstimatedPrice,
        taxableHST: item.staple.taxableHST,
        checked: item.checked,
      };

      return {
        ...prev,
        shoppingList: [...prev.shoppingList, materialized],
        customGroceryItems: prev.customGroceryItems.filter(
          (custom) => custom.id !== item.id
        ),
      };
    });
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

  const handleAddMissingIngredients = (stapleIds: string[]): number => {
    const allStaples = getAllStaplesMap(state);
    const activeDeals = getActiveDeals(state);
    const existingIds = new Set(
      state.shoppingList
        .map((item) => item.stapleId)
        .filter((id): id is string => Boolean(id))
    );
    const toAdd: ManualShoppingItem[] = [];
    for (const stapleId of stapleIds) {
      if (state.pantry[stapleId]?.haveIt) continue;
      if (existingIds.has(stapleId)) continue;
      const staple = allStaples[stapleId];
      if (!staple) continue;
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

      toAdd.push({
        id: `pantry:${staple.id}`,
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
      });
      existingIds.add(stapleId);
    }
    if (toAdd.length > 0) {
      setState((prev) => ({
        ...prev,
        shoppingList: [...prev.shoppingList, ...toAdd],
        dismissedAutoQueueIds: prev.dismissedAutoQueueIds.filter(
          (id) => !toAdd.some((item) => item.stapleId === id)
        ),
        dismissedRunStapleIds: prev.dismissedRunStapleIds.filter(
          (id) => !toAdd.some((item) => item.stapleId === id)
        ),
      }));
    }
    return toAdd.length;
  };

  const handleSetWatchlistTarget = (stapleId: string, targetPrice: number) => {
    if (!stapleId || !Number.isFinite(targetPrice) || targetPrice <= 0) return;
    setState((prev) => ({
      ...prev,
      watchlistTargets: {
        ...(prev.watchlistTargets ?? {}),
        [stapleId]: Number(targetPrice.toFixed(2)),
      },
    }));
  };

  const handleRemoveWatchlistTarget = (stapleId: string) => {
    setState((prev) => {
      const next = { ...(prev.watchlistTargets ?? {}) };
      delete next[stapleId];
      return { ...prev, watchlistTargets: next };
    });
  };

  const handleRestoreBackup = (restoredState: AppState) => {
    setState(restoredState);
    setExactQuota(getExactSearchQuota(restoredState.subscriptionTier));
  };

  const handleSignIn = async () => {
    setSyncError(null);
    await signInWithPopup(auth, googleProvider);
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleCreateHousehold = async (name: string) => {
    if (!authUser) throw new Error('Please sign in first.');
    setSyncStatus('syncing');
    setSyncError(null);
    const meta = await createHousehold(authUser, name, state);
    const members = await loadHouseholdMembers(meta.id);
    lastSyncedFingerprintRef.current = getSyncStateFingerprint(state);
    setHousehold(meta);
    setHouseholdMembers(members);
    setSyncStatus('synced');
  };

  const handleJoinHousehold = async (shareCode: string) => {
    if (!authUser) throw new Error('Please sign in first.');
    setSyncStatus('syncing');
    setSyncError(null);
    const meta = await joinHouseholdByCode(authUser, shareCode);
    const members = await loadHouseholdMembers(meta.id);
    lastSyncedFingerprintRef.current = '';
    setHousehold(meta);
    setHouseholdMembers(members);
    setSyncStatus('synced');
  };

  const handleLeaveHousehold = async () => {
    if (!authUser || !household) return;
    await leaveHousehold(authUser, household.id);
    setHousehold(null);
    setHouseholdMembers([]);
    setSyncStatus('idle');
    setSyncError(null);
    lastSyncedFingerprintRef.current = '';
  };

  const handleSyncNow = async () => {
    if (!authUser || !household) return;
    setSyncStatus('syncing');
    setSyncError(null);
    await pushHouseholdState(household.id, authUser.uid, state);
    lastSyncedFingerprintRef.current = getSyncStateFingerprint(state);
    setSyncStatus('synced');
  };

  const handleDismissReminder = (id: string) => {
    const today = getTodayDateInput();
    setReminderSettings((prev) => ({
      ...prev,
      dismissedDateKey: today,
      dismissedIds: prev.dismissedDateKey === today
        ? Array.from(new Set([...prev.dismissedIds, id]))
        : [id],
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
              <RemindersButton
                reminders={activeReminders}
                settings={reminderSettings}
                onUpdateSettings={setReminderSettings}
                onDismissReminder={handleDismissReminder}
                onNavigateTab={setActiveTab}
              />
              <button
                type="button"
                onClick={() => setPlansModalOpen(true)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#E6DFD3] bg-[#EFE9DF] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#E6DFD3] whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#5E7563]" aria-hidden="true" />
                <span>Plans</span>
              </button>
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
          <div className="grid h-14 sm:h-12 grid-cols-6">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              const badgeCount =
                tab.id === 'shopping'
                  ? basket.items.length
                  : tab.id === 'favorites'
                  ? state.favoriteRecipeIds.length
                  : 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={
                    tab.id === 'shopping' ? 'Shopping List' : tab.label
                  }
                  className="relative flex min-h-[44px] flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-0 sm:px-2 text-center transition-colors hover:bg-[#FAF7F2]/70 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#5E7563]"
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
                    <span className="sm:hidden">{tab.shortLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span className="hidden sm:inline-flex h-4 min-w-[18px] items-center justify-center rounded-full bg-[#5E7563] px-1.5 text-[10px] font-bold leading-none text-white tabular-nums">
                      {badgeCount > 99 ? '99+' : badgeCount}
                    </span>
                  )}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 h-[3px] w-7 sm:w-12 rounded-t-full bg-[#5E7563]"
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
        {pendingSync && (
          <section
            role="alertdialog"
            aria-label="Incoming device sync link"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#5E7563]/40 bg-[#E6EDE7] px-4 py-3.5 text-sm text-[#2F4234] shadow-[0_1px_2px_rgba(38,37,34,0.04)]"
          >
            <div className="flex items-start gap-2.5">
              <Link2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  Sync link ready from another device
                </p>
                <p className="text-xs text-[#2F4234]/90">
                  {pendingSync.summary} Replace the saved data on this device with this snapshot?
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setPendingSync(null)}
                className="min-h-[38px] rounded-xl border border-[#5E7563]/30 bg-[#FFFFFF] px-3 text-xs font-semibold text-[#262522] hover:bg-[#FAF7F2]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  handleRestoreBackup(pendingSync.state);
                  setPendingSync(null);
                }}
                className="min-h-[38px] rounded-xl bg-[#5E7563] px-3.5 text-xs font-semibold text-white hover:bg-[#4B5F50]"
              >
                Sync now
              </button>
            </div>
          </section>
        )}

        {syncHashError && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[#E6DFD3] bg-[#F3E5CF] px-4 py-3 text-xs font-medium text-[#5C431E]"
          >
            <span>{syncHashError}</span>
            <button
              type="button"
              onClick={() => setSyncHashError(null)}
              className="rounded-lg bg-[#FFFFFF]/80 px-2.5 py-1 text-xs font-semibold text-[#262522]"
            >
              Dismiss
            </button>
          </div>
        )}

        <TourStrip
          visible={tourVisible}
          stepIndex={tourStep}
          onSelectTab={setActiveTab}
          onStepChange={setTourStep}
          onDismiss={handleDismissTour}
        />

        {activeTab === 'food' && (
          <FoodScreen
            state={state}
            lastWeekDishSuggestions={lastWeekDishSuggestions}
            onToggleHaveIt={handleToggleHaveIt}
            onToggleUseSoon={handleToggleUseSoon}
            onRanOut={handleRanOut}
            onHideStarterStaple={handleHideStarterStaple}
            onRestoreHiddenStaples={handleRestoreHiddenStaples}
            onToggleShoppingStaple={handleToggleShoppingStaple}
            onOpenShoppingList={() => setActiveTab('shopping')}
            onAddCustomStaple={handleAddCustomStaple}
            onUpdateCustomStaple={handleUpdateCustomStaple}
            onRemoveCustomStaple={handleRemoveCustomStaple}
            plannedDinnerCount={
              state.demoTrialUnlocked && !state.pausedForTightWeek
                ? dinners.length
                : Math.min(2, dinners.length)
            }
            onAddLeftover={handleAddLeftover}
            onUpdateLeftoverPortions={handleUpdateLeftoverPortions}
            onAssignLeftoverToSlot={handleAssignLeftoverToSlot}
            onRemoveLeftover={handleRemoveLeftover}
            onChangeEatSoonThreshold={handleChangeEatSoonThreshold}
          />
        )}

        {activeTab === 'supplies' && (
          <SuppliesScreen
            state={state}
            onToggleHaveIt={handleToggleHaveIt}
            onChangeRestockCycle={handleChangeRestockCycle}
            onToggleAutoQueueDueRestocks={handleToggleAutoQueueDueRestocks}
            onRanOut={handleRanOut}
            onHideStarterStaple={handleHideStarterStaple}
            onRestoreHiddenStaples={handleRestoreHiddenStaples}
            onToggleShoppingStaple={handleToggleShoppingStaple}
            onOpenShoppingList={() => setActiveTab('shopping')}
            onAddCustomStaple={handleAddCustomStaple}
            onUpdateCustomStaple={handleUpdateCustomStaple}
            onRemoveCustomStaple={handleRemoveCustomStaple}
          />
        )}

        {activeTab === 'meals' && (
          <MealPlanScreen
            state={state}
            dinners={dinners}
            budgetSwapsApplied={budgetSwapsApplied}
            liveSearchLoading={liveSearchLoading}
            liveSearchError={liveSearchError}
            exactQuota={exactQuota}
            onUpdatePostalCode={handleUpdatePostalCode}
            onSearchLiveDeals={handleSearchLiveDeals}
            onToggleDietary={handleToggleDietary}
            onToggleRestriction={handleToggleRestriction}
            onAddAvoidIngredient={handleAddAvoidIngredient}
            onRemoveAvoidIngredient={handleRemoveAvoidIngredient}
            onUpdateSpecialDietaryNotes={handleUpdateSpecialDietaryNotes}
            onClearAllRestrictions={handleClearAllRestrictions}
            onToggleLeftoversNight={handleToggleLeftoversNight}
            onSwapMeal={handleSwapMeal}
            onSelectRecipeForSlot={handleSelectRecipeForSlot}
            onSetDinnerServings={handleSetDinnerServings}
            onToggleHaveIt={handleToggleHaveIt}
            onAddCustomRecipe={handleAddCustomRecipe}
            onRemoveCustomRecipe={handleRemoveCustomRecipe}
            onToggleFavoriteRecipe={handleToggleFavoriteRecipe}
            onAddLeftover={handleAddLeftover}
            onAssignLeftoverToSlot={handleAssignLeftoverToSlot}
            onAddBatchPrep={handleAddBatchPrep}
            onRepeatDinnerForSlots={handleRepeatDinnerForSlots}
            onRemoveBatchPrep={handleRemoveBatchPrep}
            onAddQuickMeal={handleAddQuickMeal}
            onUpdateQuickMealDays={handleUpdateQuickMealDays}
            onRemoveQuickMeal={handleRemoveQuickMeal}
            onAssignRecipeToMeals={handleAssignRecipeToMeals}
            onAddCalendarMeal={handleAddCalendarMeal}
            onRemoveCalendarMeal={handleRemoveCalendarMeal}
            onFillWeekFromPlan={handleFillWeekFromPlan}
            onCopyWeekToNext={handleCopyWeekToNext}
            onAddMissingIngredients={handleAddMissingIngredients}
            onUnlockDemo={handleUnlockDemo}
            onResumeFromPause={handleUnlockDemo}
          />
        )}

        {activeTab === 'favorites' && (
          <FavoritesScreen
            state={state}
            dinners={dinners}
            onToggleFavoriteRecipe={handleToggleFavoriteRecipe}
            onSelectRecipeForSlot={handleSelectRecipeForSlot}
            onAssignRecipeToMeals={handleAssignRecipeToMeals}
            onAddCustomRecipe={handleAddCustomRecipe}
            onRemoveCustomRecipe={handleRemoveCustomRecipe}
            onAddLeftover={handleAddLeftover}
            onAddMissingIngredients={handleAddMissingIngredients}
            onOpenMealPlan={() => setActiveTab('meals')}
          />
        )}

        {activeTab === 'shopping' && (
          <ShoppingListScreen
            state={state}
            basket={basket}
            budgetSwapsApplied={budgetSwapsApplied}
            lowestPossibleReached={lowestPossibleReached}
            liveSearchLoading={liveSearchLoading}
            liveSearchError={liveSearchError}
            exactQuota={exactQuota}
            onUpdatePostalCode={handleUpdatePostalCode}
            onSearchLiveDeals={handleSearchLiveDeals}
            onMarkItemBought={handleMarkItemBought}
            onRemoveRunItem={handleRemoveRunItem}
            onRestoreDismissedRunItems={handleRestoreDismissedRunItems}
            onUpdateQuantity={handleUpdateRunQuantity}
            onUpdateItemStore={handleUpdateRunItemStore}
            onAddCustomShoppingItem={handleAddCustomShoppingItem}
            onUpdateBudgetCap={handleUpdateBudgetCap}
            onToggleBudgetCapActive={handleToggleBudgetCapActive}
            onUpdateItemPriceCap={handleUpdateItemPriceCap}
            onToggleItemPriceCapActive={handleToggleItemPriceCapActive}
            onUnlockDemo={handleUnlockDemo}
            onResumeFromPause={handleUnlockDemo}
            onNavigateTab={setActiveTab}
            onOpenFlyers={() => {
              setDealsSection('flyers');
              setActiveTab('deals');
            }}
          />
        )}

        {activeTab === 'deals' && (
          <DealsScreen
            state={state}
            basket={basket}
            section={dealsSection}
            onChangeSection={setDealsSection}
            liveSearchLoading={liveSearchLoading}
            liveSearchError={liveSearchError}
            exactQuota={exactQuota}
            onUpdatePostalCode={handleUpdatePostalCode}
            onSearchLiveDeals={handleSearchLiveDeals}
            onOpenPlans={() => setPlansModalOpen(true)}
            onOpenShoppingList={() => setActiveTab('shopping')}
            onSelectHomeStore={handleSelectHomeStore}
            onToggleAcceptedBanner={handleToggleAcceptedBanner}
            onMarkWeekShopped={handleMarkWeekShopped}
            onBoughtLastWeekAction={handleBoughtLastWeekAction}
            onSetWatchlistTarget={handleSetWatchlistTarget}
            onRemoveWatchlistTarget={handleRemoveWatchlistTarget}
            onToggleShoppingDeal={handleToggleShoppingDeal}
            onUpdateItemPriceCap={handleUpdateItemPriceCap}
            onToggleItemPriceCapActive={handleToggleItemPriceCapActive}
            onRestoreBackup={handleRestoreBackup}
            onUnlockDemo={handleUnlockDemo}
            onTogglePauseForTightWeek={handleTogglePauseForTightWeek}
            onResetToFreePreview={handleResetToFreePreview}
            authReady={authReady}
            authUser={authUser}
            household={household}
            householdMembers={householdMembers}
            syncStatus={syncStatus}
            syncError={syncError}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onCreateHousehold={handleCreateHousehold}
            onJoinHousehold={handleJoinHousehold}
            onLeaveHousehold={handleLeaveHousehold}
            onSyncNow={handleSyncNow}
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

      <PlansModal
        open={plansModalOpen}
        currentTier={state.subscriptionTier}
        onSelectTier={handleSelectSubscriptionTier}
        onClose={() => setPlansModalOpen(false)}
      />
    </div>
  );
}
