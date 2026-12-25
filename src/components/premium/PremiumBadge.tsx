import React from 'react';
import { Crown } from 'lucide-react';

interface PremiumBadgeProps {
  compact?: boolean;
  label?: string;
  className?: string;
}

export const PremiumBadge = React.memo(function PremiumBadge({
  compact = false,
  label = 'PREMIUM',
  className = '',
}: PremiumBadgeProps) {
  return (
    <span
      title={label}
      aria-label={label}
      className={`vs-premium-sheen inline-flex items-center gap-1 rounded-md border border-[#D4AF37]/50 bg-gradient-to-r from-[#120F07] via-[#1E180B] to-[#120F07] text-[#F7DF8A] font-display font-bold uppercase tracking-[0.08em] shadow-[0_2px_10px_rgba(212,175,55,0.22)] select-none shrink-0 ${
        compact
          ? 'px-1.5 py-[1.5px] text-[9px] leading-none'
          : 'px-2 py-[2.5px] text-[10px] leading-none'
      } ${className}`}
    >
      <Crown
        className={`${compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} text-[#F5D061] fill-[#D4AF37]/30 shrink-0`}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
});
