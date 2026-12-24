import {
  Check,
  CheckCircle2,
  Newspaper,
  PauseCircle,
  PiggyBank,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import React, { useState } from 'react';
import type { AppState, BasketSummary, Deal, StoreBanner } from '../types';
import type {
  HouseholdMemberInfo,
  HouseholdMetadata,
} from '../utils/householdSync';
import { ALL_BANNERS, type ExactSearchQuotaInfo } from '../utils/storage';
import { BackupDataCard } from './BackupDataCard';
import { FlashfoodTipBanner } from './FlashfoodTipBanner';
import { FlyersScreen } from './FlyersScreen';
import { HouseholdSyncCard } from './HouseholdSyncCard';
import { LiveFlyerSearchCard } from './LiveFlyerSearchCard';
import { LoyaltyBadge } from './LoyaltyBadge';
import { NextRunBanner } from './NextRunBanner';
import { StoreTripSplitCard } from './StoreTripSplitCard';
import { WatchlistCard } from './WatchlistCard';

export type DealsSection = 'savings' | 'flyers';

interface DealsScreenProps {
  state: AppState;
  basket: BasketSummary;
  section: DealsSection;
  onChangeSection: (section: DealsSection) => void;
  liveSearchLoading: boolean;
  liveSearchError: string | null;
  exactQuota: ExactSearchQuotaInfo;
  onUpdatePostalCode: (postalCode: string) => void;
  onSearchLiveDeals: (postalCode?: string, refresh?: boolean) => Promise<void>;
  onOpenPlans: () => void;
  onOpenShoppingList: () => void;
  onSelectHomeStore: (store: StoreBanner) => void;
  onToggleAcceptedBanner: (banner: StoreBanner) => void;
  onMarkWeekShopped: () => void;
  onBoughtLastWeekAction: (
    stapleId: string,
    action: 'still-have' | 'used-up'
  ) => void;
  onSetWatchlistTarget: (stapleId: string, targetPrice: number) => void;
  onRemoveWatchlistTarget: (stapleId: string) => void;
  onToggleShoppingDeal: (deal: Deal) => void;
  onUpdateItemPriceCap: (cap: number) => void;
  onToggleItemPriceCapActive: () => void;
  onRestoreBackup: (restoredState: AppState) => void;
  onUnlockDemo: () => void;
  onTogglePauseForTightWeek: () => void;
  onResetToFreePreview: () => void;
  authReady: boolean;
  authUser: User | null;
  household: HouseholdMetadata | null;
  householdMembers: HouseholdMemberInfo[];
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  syncError: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCreateHousehold: (name: string) => Promise<void>;
  onJoinHousehold: (shareCode: string) => Promise<void>;
  onLeaveHousehold: () => Promise<void>;
  onSyncNow: () => Promise<void>;
}

export const DealsScreen: React.FC<DealsScreenProps> = ({
  state,
  basket,
  section,
  onChangeSection,
  liveSearchLoading,
  liveSearchError,
  exactQuota,
  onUpdatePostalCode,
  onSearchLiveDeals,
  onOpenPlans,
  onOpenShoppingList,
  onSelectHomeStore,
  onToggleAcceptedBanner,
  onMarkWeekShopped,
  onBoughtLastWeekAction,
  onSetWatchlistTarget,
  onRemoveWatchlistTarget,
  onToggleShoppingDeal,
  onUpdateItemPriceCap,
  onToggleItemPriceCapActive,
  onRestoreBackup,
  onUnlockDemo,
  onTogglePauseForTightWeek,
  onResetToFreePreview,
  authReady,
  authUser,
  household,
  householdMembers,
  syncStatus,
  syncError,
  onSignIn,
  onSignOut,
  onCreateHousehold,
  onJoinHousehold,
  onLeaveHousehold,
  onSyncNow,
}) => {
  const [shoppedConfirmed, setShoppedConfirmed] = useState(false);

  const competingBanners = ALL_BANNERS.filter((b) => b !== state.homeStore);
  const acceptedForHome = state.acceptedBannersByStore[state.homeStore] ?? [];

  const latestHaul = state.shoppingHistory[0] ?? null;
  const totalSavedWithMatches = Math.max(
    0,
    Number((basket.regularTotal - basket.priceMatchTotal).toFixed(2))
  );

  const handleMarkShopped = () => {
    onMarkWeekShopped();
    setShoppedConfirmed(true);
    window.setTimeout(() => setShoppedConfirmed(false), 4000);
  };

  return (
    <div className="space-y-5">
      {/* Persistent Next Run Estimate Banner */}
      <NextRunBanner basket={basket} homeStore={state.homeStore} />

      {/* Single Shared Live Web Flyer Search by Postal Code */}
      <LiveFlyerSearchCard
        state={state}
        searching={liveSearchLoading}
        error={liveSearchError}
        exactQuota={exactQuota}
        onUpdatePostalCode={onUpdatePostalCode}
        onSearchLiveDeals={onSearchLiveDeals}
        compact
      />

      {/* Unified two-way view switch: My Savings | Browse Flyers */}
      <div
        role="tablist"
        aria-label="Deals and flyers view"
        className="grid grid-cols-2 gap-1 rounded-2xl border border-[#E6DFD3] bg-[#EFE9DF] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={section === 'savings'}
          onClick={() => onChangeSection('savings')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors whitespace-nowrap ${
            section === 'savings'
              ? 'bg-[#FFFFFF] text-[#262522] shadow-xs'
              : 'text-[#5B574F] hover:text-[#262522]'
          }`}
        >
          <PiggyBank
            className={`h-4 w-4 shrink-0 ${
              section === 'savings' ? 'text-[#5E7563]' : 'text-[#5B574F]'
            }`}
            aria-hidden="true"
          />
          <span>My Savings</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={section === 'flyers'}
          onClick={() => onChangeSection('flyers')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors whitespace-nowrap ${
            section === 'flyers'
              ? 'bg-[#FFFFFF] text-[#262522] shadow-xs'
              : 'text-[#5B574F] hover:text-[#262522]'
          }`}
        >
          <Newspaper
            className={`h-4 w-4 shrink-0 ${
              section === 'flyers' ? 'text-[#5E7563]' : 'text-[#5B574F]'
            }`}
            aria-hidden="true"
          />
          <span>Browse Flyers</span>
        </button>
      </div>

      {section === 'flyers' ? (
        <FlyersScreen
          state={state}
          liveSearchLoading={liveSearchLoading}
          liveSearchError={liveSearchError}
          exactQuota={exactQuota}
          onUpdatePostalCode={onUpdatePostalCode}
          onSearchLiveDeals={onSearchLiveDeals}
          onToggleShoppingDeal={onToggleShoppingDeal}
          onOpenShoppingList={onOpenShoppingList}
          onUpdateItemPriceCap={onUpdateItemPriceCap}
          onToggleItemPriceCapActive={onToggleItemPriceCapActive}
          hideLiveSearch
        />
      ) : (
        <div className="space-y-6">
          {/* Running Monthly Savings Banner */}
          <section className="rounded-2xl border border-[#E6DFD3] bg-[#E6EDE7] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#2F4234]">
                  Monthly Household &amp; Grocery Savings
                </p>
                <p className="mt-0.5 font-display text-2xl font-bold text-[#2F4234] tabular-nums">
                  CAD ${state.monthlySavingsTotal.toFixed(2)} saved this month
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenPlans}
                  title="View Ontario household plans & comb quota"
                  className="rounded-full border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold text-[#2F4234] transition-colors hover:bg-[#FAF7F2] tabular-nums"
                >
                  {exactQuota.isUnlimited
                    ? 'Unlimited combs (Pro)'
                    : `${exactQuota.remaining} ${
                        exactQuota.remaining === 1 ? 'comb' : 'combs'
                      } left`}
                </button>
                <span className="rounded-xl bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#2F4234] tabular-nums">
                  {state.shoppingHistory.length} / 8 weeks logged
                </span>
              </div>
            </div>
          </section>

          {/* Home Store & Accepted Price-Match Checkboxes */}
          <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
            <div className="flex items-center gap-2">
              <Store className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[#262522]">
                Your Home Store &amp; Price-Match Rules
              </h2>
            </div>

            <div className="mt-3">
              <p className="text-xs font-medium text-[#5B574F]">
                Home store (8 Ontario retailers)
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ALL_BANNERS.map((banner) => {
                  const active = state.homeStore === banner;
                  return (
                    <button
                      key={banner}
                      type="button"
                      onClick={() => onSelectHomeStore(banner)}
                      aria-pressed={active}
                      className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#5E7563] text-white'
                          : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
                      }`}
                    >
                      <span>{banner}</span>
                      <LoyaltyBadge
                        storeName={banner}
                        compact
                        className={active ? 'opacity-95' : ''}
                      />
                    </button>
                  );
                })}
              </div>
              <FlashfoodTipBanner storeName={state.homeStore} className="mt-3" />
            </div>

            <div className="mt-4 border-t border-[#EFE9DF] pt-4">
              <p className="text-xs font-medium text-[#5B574F]">
                Competing banners your local {state.homeStore} accepts for price
                matching:
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {competingBanners.map((banner) => {
                  const checked = acceptedForHome.includes(banner);
                  return (
                    <button
                      key={banner}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => onToggleAcceptedBanner(banner)}
                      className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                        checked
                          ? 'border-[#5E7563] bg-[#E6EDE7] text-[#2F4234]'
                          : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#5B574F]'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          checked
                            ? 'border-[#5E7563] bg-[#5E7563] text-white'
                            : 'border-[#5B574F] bg-white'
                        }`}
                      >
                        {checked && (
                          <Check className="h-3 w-3" aria-hidden="true" />
                        )}
                      </span>
                      <span>{banner}</span>
                      <LoyaltyBadge storeName={banner} compact />
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Price-Drop & Stock-Up Watchlist */}
          <WatchlistCard
            state={state}
            onSetWatchlistTarget={onSetWatchlistTarget}
            onRemoveWatchlistTarget={onRemoveWatchlistTarget}
            onToggleShoppingDeal={onToggleShoppingDeal}
          />

          {/* Side-by-side Estimated Basket Total & Mark Week Shopped */}
          <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
            <h2 className="font-display text-lg font-semibold text-[#262522]">
              Estimated Weekly Basket Summary
            </h2>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl border border-[#EFE9DF] bg-[#FAF7F2] p-3.5">
                <p className="text-xs font-medium text-[#5B574F]">
                  Regular Total
                </p>
                <p className="mt-1 text-xl font-bold text-[#262522] tabular-nums">
                  ${basket.regularTotal.toFixed(2)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#5B574F] tabular-nums">
                  Incl. ${basket.regularHST.toFixed(2)} HST
                </p>
              </div>

              <div className="rounded-xl bg-[#EFE9DF] p-3.5">
                <p className="text-xs font-medium text-[#5B574F]">
                  {state.homeStore} Deals
                </p>
                <p className="mt-1 text-xl font-bold text-[#262522] tabular-nums">
                  ${basket.homeStoreTotal.toFixed(2)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#5B574F] tabular-nums">
                  Incl. ${basket.homeStoreHST.toFixed(2)} HST
                </p>
              </div>

              <div className="rounded-xl bg-[#E6EDE7] p-3.5">
                <p className="text-xs font-semibold text-[#2F4234]">
                  With Price Matches
                </p>
                <p className="mt-1 text-xl font-bold text-[#2F4234] tabular-nums">
                  ${basket.priceMatchTotal.toFixed(2)}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#2F4234] tabular-nums">
                  Est. savings: ${totalSavedWithMatches.toFixed(2)}
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#5B574F]">
              Prices, 13% Ontario HST (on household, toiletry, and snack
              items), and stock are editable sample estimates — please verify in
              store or switch to <strong>Browse Flyers</strong> for live ad
              comparisons.
            </p>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={handleMarkShopped}
                disabled={basket.items.length === 0}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#5E7563] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>Mark week shopped</span>
              </button>

              {shoppedConfirmed && (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F4234]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Saved haul &amp; reset restock timers!
                </p>
              )}
            </div>
          </section>

          {/* Store Trip Split: 1 Stop vs 2 Stops */}
          <StoreTripSplitCard state={state} basket={basket} />

          {/* Bought Last Week section */}
          {latestHaul && (
            <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#262522]">
                    Bought Last Week
                  </h2>
                  <p className="text-xs text-[#5B574F]">
                    {latestHaul.dateLabel} · {latestHaul.homeStore} · Saved $
                    {latestHaul.savedAmount.toFixed(2)}
                  </p>
                </div>
              </div>

              <ul className="mt-3 divide-y divide-[#EFE9DF]">
                {latestHaul.items.map((item) => {
                  const p = state.pantry[item.stapleId];
                  const isStillInPantry = Boolean(p?.haveIt);
                  return (
                    <li
                      key={item.stapleId}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <div>
                        <p className="text-sm font-medium text-[#262522]">
                          {item.name}
                        </p>
                        <p className="text-xs text-[#5B574F]">
                          {item.packageSize} · Est. $
                          {item.estimatedPaid.toFixed(2)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onBoughtLastWeekAction(
                              item.stapleId,
                              'still-have'
                            )
                          }
                          className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            isStillInPantry && p?.useSoon
                              ? 'bg-[#F3E5CF] text-[#5C431E]'
                              : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
                          }`}
                        >
                          Still have some
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onBoughtLastWeekAction(item.stapleId, 'used-up')
                          }
                          className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            !isStillInPantry
                              ? 'bg-[#E6EDE7] text-[#2F4234]'
                              : 'border border-[#E6DFD3] bg-[#FFFFFF] text-[#5B574F] hover:bg-[#FAF7F2]'
                          }`}
                        >
                          Used up
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {state.shoppingHistory.length > 1 && (
                <div className="mt-4 border-t border-[#EFE9DF] pt-3">
                  <p className="text-xs font-semibold text-[#5B574F]">
                    Recent Shopping History (last {state.shoppingHistory.length}{' '}
                    weeks)
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {state.shoppingHistory.slice(1).map((snap) => (
                      <li
                        key={snap.id}
                        className="flex items-center justify-between text-xs text-[#5B574F] tabular-nums"
                      >
                        <span>
                          {snap.dateLabel} · {snap.homeStore}
                        </span>
                        <span className="font-semibold text-[#2F4234]">
                          Saved ${snap.savedAmount.toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Membership & Demo Controls Card */}
          <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#262522]">
                  Membership &amp; Preview Controls
                </h2>
                <p className="mt-1 text-sm text-[#5B574F]">
                  Running in <strong>Free All-Access Demo Mode</strong> for
                  testers — all features are unlocked. Planned pricing: Free
                  Starter ($0), Essential ($3.99/mo or $39/yr CAD), and Pro
                  ($8.99/mo or $89/yr CAD).
                </p>
              </div>
              <span
                className={`rounded-xl px-2.5 py-1 text-xs font-semibold ${
                  state.pausedForTightWeek
                    ? 'bg-[#F3E5CF] text-[#5C431E]'
                    : state.demoTrialUnlocked
                    ? 'bg-[#E6EDE7] text-[#2F4234]'
                    : 'bg-[#EFE9DF] text-[#262522]'
                }`}
              >
                {state.pausedForTightWeek
                  ? 'Paused for a tight week'
                  : state.demoTrialUnlocked
                  ? 'All-access demo active'
                  : 'Free preview'}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onUnlockDemo}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50]"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Preview full trial (demo)</span>
              </button>

              <button
                type="button"
                onClick={onTogglePauseForTightWeek}
                aria-pressed={state.pausedForTightWeek}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors ${
                  state.pausedForTightWeek
                    ? 'bg-[#F3E5CF] text-[#5C431E]'
                    : 'bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
                }`}
              >
                <PauseCircle className="h-4 w-4" aria-hidden="true" />
                <span>Pause for a tight week</span>
              </button>

              <button
                type="button"
                onClick={onResetToFreePreview}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#5B574F] transition-colors hover:bg-[#FAF7F2] hover:text-[#262522]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset to free preview</span>
              </button>
            </div>
          </section>

          {/* Real-Time Household Sync (Firebase) */}
          <HouseholdSyncCard
            authReady={authReady}
            user={authUser}
            household={household}
            members={householdMembers}
            syncStatus={syncStatus}
            syncError={syncError}
            onSignIn={onSignIn}
            onSignOut={onSignOut}
            onCreateHousehold={onCreateHousehold}
            onJoinHousehold={onJoinHousehold}
            onLeaveHousehold={onLeaveHousehold}
            onSyncNow={onSyncNow}
          />

          {/* Local-First JSON Backup & Restore */}
          <BackupDataCard state={state} onRestoreBackup={onRestoreBackup} />
        </div>
      )}
    </div>
  );
};
