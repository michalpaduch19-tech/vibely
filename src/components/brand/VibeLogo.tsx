import React, { useId } from 'react';

export type VibeLogoVariant = 'app-icon' | 'glyph' | 'wordmark' | 'lockup' | 'stacked';

interface VibeLogoProps {
  variant?: VibeLogoVariant;
  size?: number;
  showSlogan?: boolean;
  animated?: boolean;
  className?: string;
}

export function VibeLogo({
  variant = 'lockup',
  size = 36,
  showSlogan = false,
  animated = false,
  className = '',
}: VibeLogoProps) {
  const uid = useId().replace(/:/g, '');

  const iconSvg = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#141D3A" />
          <stop offset="55%" stopColor="#0B1124" />
          <stop offset="100%" stopColor="#070B16" />
        </linearGradient>
        <radialGradient
          id={`${uid}-aura`}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(22 18) rotate(45) scale(44)"
        >
          <stop offset="0%" stopColor="#6D4AFF" stopOpacity="0.38" />
          <stop offset="55%" stopColor="#8CC8FF" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#6EE7B7" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-orbit`} x1="10" y1="18" x2="54" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6D4AFF" />
          <stop offset="50%" stopColor="#8CC8FF" />
          <stop offset="100%" stopColor="#6EE7B7" />
        </linearGradient>
        <linearGradient id={`${uid}-node`} x1="44" y1="15" x2="51" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B8A9FF" />
          <stop offset="100%" stopColor="#6EE7B7" />
        </linearGradient>
      </defs>

      {variant !== 'glyph' && (
        <>
          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${uid}-bg)`} />
          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${uid}-aura)`} />
          <rect
            x="2.5"
            y="2.5"
            width="59"
            height="59"
            rx="15.5"
            stroke="rgba(184,169,255,0.24)"
          />
          <rect
            x="3.5"
            y="3.5"
            width="57"
            height="57"
            rx="14.5"
            stroke="rgba(255,255,255,0.06)"
          />
        </>
      )}

      {/* Tilted orbital horizon ring */}
      <g className={animated ? 'vs-orbit-pulse origin-center' : undefined}>
        <ellipse
          cx="32"
          cy="32"
          rx="21.5"
          ry="11.5"
          transform="rotate(-24 32 32)"
          stroke={`url(#${uid}-orbit)`}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeDasharray="90 20"
        />
        <circle cx="47.5" cy="18.5" r="3.2" fill={`url(#${uid}-node)`} />
      </g>

      {/* Minimalist spatial V-aperture wave */}
      <path
        d="M21 23L30.1 41.4C30.9 43.1 33.1 43.1 33.9 41.4L43 23"
        stroke={variant === 'glyph' ? 'currentColor' : '#F8FAFC'}
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (variant === 'app-icon' || variant === 'glyph') {
    return (
      <span className={`inline-flex items-center justify-center ${className}`}>
        {iconSvg}
      </span>
    );
  }

  if (variant === 'wordmark') {
    return (
      <span
        className={`inline-flex items-baseline gap-2 font-display text-[22px] leading-none font-bold tracking-[-0.03em] text-[var(--vs-ink)] whitespace-nowrap ${className}`}
      >
        <span>
          Vibely<span className="text-[var(--vs-accent)]">.</span>
        </span>
        {showSlogan && (
          <span className="font-sans text-xs font-medium tracking-normal text-[var(--vs-ink-muted)]">
            Find your vibe.
          </span>
        )}
      </span>
    );
  }

  if (variant === 'stacked') {
    return (
      <div className={`inline-flex flex-col items-center text-center gap-3 ${className}`}>
        {iconSvg}
        <div>
          <span className="block font-display text-2xl font-bold tracking-tight text-[var(--vs-ink)] whitespace-nowrap">
            Vibely
          </span>
          {showSlogan && (
            <span className="block text-xs font-medium text-[var(--vs-accent-ink)] mt-0.5 whitespace-nowrap">
              Find your vibe.
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      {iconSvg}
      <div className="min-w-0">
        <span className="block font-display text-lg font-bold tracking-tight text-[var(--vs-ink)] whitespace-nowrap">
          Vibely
        </span>
        {showSlogan && (
          <span className="block text-xs text-[var(--vs-ink-muted)] whitespace-nowrap">
            Find your vibe.
          </span>
        )}
      </div>
    </div>
  );
}
