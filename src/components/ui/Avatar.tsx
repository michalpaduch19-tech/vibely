import React, { useEffect, useState } from 'react';
import { AvatarPresetId, PremiumAvatarFrameId } from '../../types/vibe';
import { getInitials } from '../../utils/formatters';
import { getPremiumFrameMeta } from '../../utils/premium';

export interface AvatarPresetMeta {
  id: AvatarPresetId;
  label: string;
  gradientClass: string;
}

export const AVATAR_PRESETS: AvatarPresetMeta[] = [
  {
    id: 'orbital-violet',
    label: 'Cosmic Violet',
    gradientClass: 'bg-gradient-to-br from-[#6D4AFF] via-[#8B6FFF] to-[#8CC8FF]',
  },
  {
    id: 'mint-horizon',
    label: 'Mint Horizon',
    gradientClass: 'bg-gradient-to-br from-[#0F766E] via-[#34D399] to-[#6EE7B7]',
  },
  {
    id: 'pastel-aura',
    label: 'Pastel Aura',
    gradientClass: 'bg-gradient-to-br from-[#5B37EB] via-[#8CC8FF] to-[#B8A9FF]',
  },
  {
    id: 'lavender-prism',
    label: 'Lavender Prism',
    gradientClass: 'bg-gradient-to-br from-[#9370FF] via-[#B8A9FF] to-[#6EE7B7]',
  },
  {
    id: 'deep-navy',
    label: 'Dark Navy',
    gradientClass: 'bg-gradient-to-br from-[#0B132B] via-[#1C2541] to-[#6D4AFF]',
  },
  {
    id: 'solar-mint',
    label: 'Solar Mint',
    gradientClass: 'bg-gradient-to-br from-[#1D4ED8] via-[#6EE7B7] to-[#8CC8FF]',
  },
];

export function getAvatarPresetClass(preset?: AvatarPresetId): string {
  const found = AVATAR_PRESETS.find((item) => item.id === preset);
  return found?.gradientClass ?? AVATAR_PRESETS[0].gradientClass;
}

interface AvatarProps {
  name: string;
  preset?: AvatarPresetId;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  shape?: 'circle' | 'rounded';
  ring?: 'none' | 'story' | 'status' | 'subtle';
  premiumFrame?: PremiumAvatarFrameId;
  premiumFrameHex?: {
    primaryHex: string;
    secondaryHex?: string;
  };
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-9 h-9 text-xs',
  sm: 'w-12 h-12 text-xs',
  md: 'w-14 h-14 text-sm',
  lg: 'w-[76px] h-[76px] text-lg',
  xl: 'w-28 h-28 text-xl',
  '2xl': 'w-32 h-32 sm:w-36 sm:h-36 text-2xl',
};

export const Avatar = React.memo(function Avatar({
  name,
  preset = 'orbital-violet',
  src,
  size = 'md',
  shape = 'circle',
  ring = 'none',
  premiumFrame,
  premiumFrameHex,
  className = '',
}: AvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const radiusClass = 'rounded-full';

  const core =
    src && !imgFailed ? (
      <div
        className={`${radiusClass} overflow-hidden shrink-0 border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] ${SIZE_CLASSES[size]} ${className}`}
      >
        <img
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    ) : (
      <div
        className={`${radiusClass} ${getAvatarPresetClass(preset)} text-white font-display font-semibold flex items-center justify-center shrink-0 select-none ${SIZE_CLASSES[size]} ${className}`}
        aria-hidden="true"
      >
        {getInitials(name)}
      </div>
    );

  if (premiumFrame && premiumFrame !== 'none') {
    const frameMeta = getPremiumFrameMeta(premiumFrame);
    const paddingClass =
      size === 'xs' || size === 'sm' ? 'p-[2px]' : size === 'md' ? 'p-[2.5px]' : 'p-[3.5px]';
    const innerPadClass =
      size === 'xs' || size === 'sm' ? 'p-[1.5px]' : 'p-[2px]';
    const customRingStyle = premiumFrameHex
      ? {
          background: `conic-gradient(from 0deg, ${premiumFrameHex.primaryHex}, ${
            premiumFrameHex.secondaryHex || '#FFD700'
          }, ${premiumFrameHex.primaryHex})`,
          boxShadow: `0 0 18px ${premiumFrameHex.primaryHex}66`,
        }
      : undefined;
    return (
      <span
        className={`inline-flex ${paddingClass} ${radiusClass} ${
          customRingStyle ? '' : frameMeta.ringClass
        } shrink-0 relative`}
        style={customRingStyle}
      >
        <span className={`inline-flex ${innerPadClass} ${radiusClass} bg-[#09090C] relative z-10`}>
          {core}
        </span>
        {ring === 'status' ? (
          <span
            aria-hidden="true"
            className="absolute -bottom-0.5 -right-0.5 z-20 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#09090C] shadow-sm"
          />
        ) : null}
      </span>
    );
  }

  if (ring === 'story' || ring === 'status') {
    const ringClass = ring === 'status' ? 'vs-whatsapp-ring' : 'vs-story-ring';
    return (
      <span className={`inline-flex p-[2.5px] ${radiusClass} ${ringClass} shrink-0`}>
        <span className={`inline-flex p-[2px] ${radiusClass} bg-[var(--vs-surface)]`}>
          {core}
        </span>
      </span>
    );
  }

  if (ring === 'subtle') {
    return (
      <span className={`inline-flex p-[2px] ${radiusClass} bg-[var(--vs-border-strong)] shrink-0`}>
        <span className={`inline-flex p-[2px] ${radiusClass} bg-[var(--vs-surface)]`}>
          {core}
        </span>
      </span>
    );
  }

  return core;
});
