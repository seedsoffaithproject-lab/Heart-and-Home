import { Check, Sparkles, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { SubscriptionTier } from '../types';

interface PlansModalProps {
  open: boolean;
  currentTier: SubscriptionTier;
  onSelectTier: (tier: SubscriptionTier) => void;
  onClose: () => void;
}

interface TierConfig {
  id: SubscriptionTier;
  name: string;
  monthlyPrice: string;
  monthlySub: string;
  annualPrice: string;
  annualSub: string;
  badge?: string;
  features: string[];
}

const TIERS: TierConfig[] = [
  {
    id: 'free',
    name: 'Free Starter',
    monthlyPrice: '$0/mo',
    monthlySub: 'CAD · Always free',
    annualPrice: '$0/mo',
    annualSub: 'CAD · Always free',
    features: [
      'Full Food & Household Supplies tracker',
      'Leftover shelf & restock cycle timers',
      'Breakfast, Lunch & 2-dinner weekly preview',
      'Custom recipes, link import & Build From What I Have',
      'Reminder notifications & offline aisle use',
      'Manual backup/sync links & Flipp/store flyer links',
    ],
  },
  {
    id: 'essential',
    name: 'Essential',
    monthlyPrice: '$3.99/mo CAD',
    monthlySub: 'Billed monthly · Pause anytime',
    annualPrice: '$3.25/mo CAD',
    annualSub: 'Billed $39/yr CAD · Save 19%',
    features: [
      'Everything in Free Starter',
      'Full 7-dinner weekly plan + flexible B/L/D calendar',
      'Real-time Household Sync across family phones',
      'Batch-cook planner & pantry-match recommendations',
      'Allergy/dietary exclusions & nutrition breakdown',
      'Price Watchlist, savings history & 2-stop trip split',
    ],
  },
  {
    id: 'pro',
    name: 'Heart & Home Pro',
    monthlyPrice: '$8.99/mo CAD',
    monthlySub: 'Billed monthly · Pause anytime',
    annualPrice: '$7.42/mo CAD',
    annualSub: 'Billed $89/yr CAD · Save 17%',
    badge: 'Best Value',
    features: [
      'Everything in Essential',
      'Guaranteed live weekly flyer updates (8 ON stores)',
      'Auto-matched postal-code sales every Thursday',
      'Live watchlist price-drop alerts from real flyers',
      'Deals-first weekly dinner planning',
      'Unlimited live price refreshes & exact match totals',
    ],
  },
];

export const PlansModal: React.FC<PlansModalProps> = ({
  open,
  currentTier,
  onSelectTier,
  onClose,
}) => {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>(
    'annual'
  );

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  if (!open) return null;

  const handleSubscribeClick = (tier: SubscriptionTier) => {
    onSelectTier(tier);
    setToastMessage('Coming Soon — Free Demo Mode Active');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="plans-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#262522]/45 p-3 sm:p-5 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[#E6DFD3] bg-[#FAF7F2] p-4 sm:p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5E7563]">
              Ontario Household Plans
            </p>
            <h2
              id="plans-modal-title"
              className="mt-0.5 font-display text-xl sm:text-2xl font-semibold text-[#262522]"
            >
              Simple, Honest Grocery Planning
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#5B574F]">
              Compare Ontario flyer plans in CAD. Cancel or pause for a tight week anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close plans modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E6DFD3] bg-[#FFFFFF] text-[#5B574F] transition-colors hover:bg-[#EFE9DF] hover:text-[#262522]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Free All-Access Demo Banner */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#5E7563]/30 bg-[#E6EDE7] px-3.5 py-2.5 text-xs text-[#2F4234]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Free All-Access Demo Mode is active</strong> — all Pro
              features are unlocked so testers can try everything freely.
            </span>
          </div>
        </div>

        {/* Billing Cycle Toggle + Demo Tier Switcher */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] px-3.5 py-2.5">
          <div
            className="inline-flex items-center rounded-xl bg-[#EFE9DF] p-0.5"
            role="group"
            aria-label="Billing cycle"
          >
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              aria-pressed={billingCycle === 'monthly'}
              className={`min-h-[30px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                billingCycle === 'monthly'
                  ? 'bg-[#FFFFFF] text-[#262522] shadow-xs'
                  : 'text-[#5B574F] hover:text-[#262522]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              aria-pressed={billingCycle === 'annual'}
              className={`min-h-[30px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                billingCycle === 'annual'
                  ? 'bg-[#FFFFFF] text-[#262522] shadow-xs'
                  : 'text-[#5B574F] hover:text-[#262522]'
              }`}
            >
              Annual (Save up to 19%)
            </button>
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Demo tier switcher"
          >
            <span className="text-[11px] font-medium text-[#5B574F]">
              Test tier:
            </span>
            {(
              [
                { id: 'free', label: 'Free' },
                { id: 'essential', label: 'Essential' },
                { id: 'pro', label: 'Pro (All Access)' },
              ] as const
            ).map((opt) => {
              const active = currentTier === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectTier(opt.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#5E7563] text-white'
                      : 'border border-[#E6DFD3] bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Floating Toast Notification */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-[#5E7563] bg-[#2F4234] px-4 py-2.5 text-xs font-semibold text-white shadow-lg whitespace-nowrap"
          >
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="Dismiss notification"
              className="rounded-full p-0.5 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Three Tiers Grid */}
        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {TIERS.map((tier) => {
            const isPro = tier.id === 'pro';
            const isCurrent = currentTier === tier.id;
            return (
              <div
                key={tier.id}
                className={`relative flex flex-col justify-between rounded-2xl border p-4 sm:p-5 transition-colors ${
                  isPro
                    ? 'border-[#5E7563] bg-[#FFFFFF] shadow-sm ring-1 ring-[#5E7563]/20'
                    : 'border-[#E6DFD3] bg-[#FFFFFF]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-[#262522]">
                      {tier.name}
                    </h3>
                    {tier.badge && (
                      <span className="rounded-full bg-[#E6EDE7] px-2.5 py-0.5 text-[11px] font-bold text-[#2F4234] whitespace-nowrap">
                        {tier.badge}
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5">
                    <p className="font-display text-2xl font-bold text-[#262522] tabular-nums">
                      {billingCycle === 'annual'
                        ? tier.annualPrice
                        : tier.monthlyPrice}
                    </p>
                    <p className="text-[11px] text-[#5B574F]">
                      {billingCycle === 'annual'
                        ? tier.annualSub
                        : tier.monthlySub}
                    </p>
                  </div>

                  <ul className="mt-4 space-y-2 border-t border-[#EFE9DF] pt-3.5">
                    {tier.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2 text-xs text-[#262522] leading-snug"
                      >
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5E7563]"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 pt-2">
                  <button
                    type="button"
                    onClick={() => handleSubscribeClick(tier.id)}
                    className={`inline-flex min-h-[40px] w-full items-center justify-center rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isCurrent
                        ? 'bg-[#2F4234] text-white hover:bg-[#26362B]'
                        : 'bg-[#5E7563] text-white hover:bg-[#4B5F50]'
                    }`}
                  >
                    {isCurrent ? 'Subscribe (Active Preview)' : 'Subscribe'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
