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
  price: string;
  priceSub: string;
  badge?: string;
  features: string[];
}

const TIERS: TierConfig[] = [
  {
    id: 'free',
    name: 'Free Starter',
    price: '$0/mo',
    priceSub: 'CAD · Always free',
    features: [
      '3 live local price combs in Month 1',
      'Unlimited estimated Ontario flyer deals',
      'Flipp & Flashfood tips',
      'Full Food & Household Supplies tracker',
      '15 starter meals',
      'Custom digital cookbook',
    ],
  },
  {
    id: 'essential',
    name: 'Essential',
    price: '$3/mo CAD',
    priceSub: 'Weekly flyer & meal planner',
    features: [
      '3 live local price combs per month (cached weekly)',
      'Full pantry & household tracking',
      'Dietary meal prep',
      'Custom cookbook',
    ],
  },
  {
    id: 'pro',
    name: 'Heart & Home Pro',
    price: '$6/mo CAD',
    priceSub: 'Full Ontario price-matching power',
    badge: 'Best Value',
    features: [
      'Unlimited live local price combs across Ontario stores',
      "Unlimited AI 'Make What You Have' recipes",
      'Multi-store deal comparisons',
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

        {/* Demo Tier Switcher */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
            <span className="text-xs font-semibold text-[#262522]">
              Demo Tier Preview:
            </span>
          </div>
          <div
            className="inline-flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Demo tier switcher"
          >
            {(
              [
                { id: 'free', label: 'Free' },
                { id: 'essential', label: 'Essential ($3)' },
                { id: 'pro', label: 'Pro ($6)' },
              ] as const
            ).map((opt) => {
              const active = currentTier === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectTier(opt.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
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
                      {tier.price}
                    </p>
                    <p className="text-[11px] text-[#5B574F]">{tier.priceSub}</p>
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
