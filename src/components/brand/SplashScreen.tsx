import React, { useId } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { VibeLogo } from './VibeLogo';

interface SplashScreenProps {
  compact?: boolean;
  label?: string;
}

export function SplashScreen({ compact = false, label }: SplashScreenProps) {
  const { t } = useLanguage();
  const statusLabel = label ?? t.common.loading;
  const uid = useId().replace(/:/g, '');

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={statusLabel}
      className={`${
        compact
          ? 'py-14 px-6 bg-transparent'
          : 'min-h-dvh w-full px-6 bg-[#050508]'
      } relative overflow-hidden flex flex-col items-center justify-center text-white select-none`}
    >
      {/* Centered Vibely App Icon with Violet-to-Cyan Ambient Glow */}
      <div
        className={`relative z-10 flex items-center justify-center ${
          !compact ? '-translate-y-6' : ''
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-16 rounded-full blur-3xl opacity-85"
          style={{
            background:
              'radial-gradient(circle at 36% 48%, rgba(109, 74, 255, 0.42) 0%, rgba(59, 130, 246, 0.22) 42%, transparent 72%), radial-gradient(circle at 68% 54%, rgba(34, 211, 238, 0.34) 0%, rgba(45, 212, 191, 0.14) 44%, transparent 74%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-3 rounded-[28px] blur-xl opacity-75"
          style={{
            background:
              'linear-gradient(135deg, rgba(109, 74, 255, 0.45) 0%, rgba(56, 189, 248, 0.35) 55%, rgba(45, 212, 191, 0.38) 100%)',
          }}
        />
        <div className="relative drop-shadow-[0_14px_34px_rgba(0,0,0,0.75)]">
          <VibeLogo variant="app-icon" size={compact ? 56 : 96} animated />
        </div>
      </div>

      {/* Bottom "from sorp" Signature */}
      {!compact && (
        <div className="absolute bottom-[calc(32px+env(safe-area-inset-bottom,0px))] inset-x-0 z-10 flex flex-col items-center justify-center text-center leading-none">
          <span className="text-[13px] font-medium tracking-[0.02em] text-[#98A1B3]">
            from
          </span>
          <div className="mt-1.5 inline-flex items-center gap-2">
            <svg
              width="24"
              height="24"
              viewBox="0 0 28 28"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <defs>
                <linearGradient
                  id={`${uid}-sorp-s`}
                  x1="5"
                  y1="6"
                  x2="23"
                  y2="22"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#7C3AED" />
                  <stop offset="48%" stopColor="#4F7DF9" />
                  <stop offset="100%" stopColor="#2DD4BF" />
                </linearGradient>
              </defs>
              <path
                d="M20.2 7.6C18.7 6.1 16 5.5 12.7 5.7C8.8 5.9 6.6 8.1 6.8 10.6C7 12.9 9.5 14 14 14C18.5 14 21 15.1 21.2 17.5C21.4 20.1 19 22.3 15.1 22.4C11.6 22.5 8.9 21.7 7.4 20.1"
                stroke={`url(#${uid}-sorp-s)`}
                strokeWidth="3.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="font-sans text-[22px] font-semibold tracking-[-0.02em] text-white">
              sorp
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
