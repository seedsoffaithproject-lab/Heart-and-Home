import React from 'react';
import { getStoreLoyaltyProgram } from '../utils/loyalty';

interface LoyaltyBadgeProps {
  storeName?: string | null;
  compact?: boolean;
  className?: string;
}

export const LoyaltyBadge: React.FC<LoyaltyBadgeProps> = ({
  storeName,
  compact = false,
  className = '',
}) => {
  const program = getStoreLoyaltyProgram(storeName);
  if (!program) return null;

  return (
    <span
      title={`Earn or redeem ${program.label} points at ${storeName}`}
      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold leading-none whitespace-nowrap ${program.bgClass} ${program.textClass} ${className}`}
    >
      {compact ? program.shortLabel : program.label}
    </span>
  );
};
