import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface PartnerEntryAdOverlayProps {
  onDismiss: () => void;
  durationSeconds?: number;
}

const POSTER_IMAGE_SRC = '/assets/aistudio/Nowa_wsp__praca_z_Entropic_Company_ca1935e0.png';
const CREST_IMAGE_SRC = '/assets/aistudio/pobrane_6bd00b80.webp';

export function PartnerEntryAdOverlay({
  onDismiss,
  durationSeconds = 3,
}: PartnerEntryAdOverlayProps) {
  const { t, format } = useLanguage();
  const [secondsLeft, setSecondsLeft] = useState<number>(durationSeconds);
  const [posterFailed, setPosterFailed] = useState(false);

  const canSkip = secondsLeft <= 0;

  useEffect(() => {
    setSecondsLeft(durationSeconds);
  }, [durationSeconds]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && canSkip) {
        event.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canSkip, onDismiss]);

  const progressRatio =
    durationSeconds > 0
      ? Math.min(1, Math.max(0, (durationSeconds - secondsLeft) / durationSeconds))
      : 1;
  const circleRadius = 19;
  const circleCircumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset = circleCircumference * (1 - progressRatio);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.entryAd.dialogAria}
      className="fixed inset-0 z-[120] bg-[#02040a] flex items-center justify-center overflow-hidden select-none"
    >
      {/* Ambient desktop backdrop using partner crest */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={CREST_IMAGE_SRC}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-18 blur-3xl scale-110"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(37,99,235,0.22),rgba(2,4,10,0.92)_68%)]"
        />
      </div>

      {/* Exact 9:16 portrait stage matching the partner ad graphic */}
      <div className="relative z-10 w-[min(100vw,calc(100dvh*941/1672))] sm:w-[min(92vw,calc(92dvh*941/1672))] aspect-[941/1672] sm:rounded-3xl overflow-hidden bg-black sm:border sm:border-sky-400/25 sm:shadow-[0_0_90px_rgba(37,99,235,0.3)]">
        {!posterFailed ? (
          <img
            src={POSTER_IMAGE_SRC}
            alt={t.entryAd.posterAlt}
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setPosterFailed(true)}
            className="h-full w-full object-cover block"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center px-6 py-12 text-center bg-[radial-gradient(circle_at_50%_35%,rgba(37,99,235,0.35),#02040a_72%)]">
            <img
              src={CREST_IMAGE_SRC}
              alt={t.entryAd.posterAlt}
              referrerPolicy="no-referrer"
              className="w-64 max-w-[78%] aspect-square object-contain drop-shadow-[0_0_32px_rgba(96,165,250,0.55)]"
            />
            <h2 className="mt-6 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {t.entryAd.fallbackTitle}
            </h2>
            <p className="mt-2 text-sm text-sky-100/85">
              {t.entryAd.fallbackSubtitle}
            </p>
          </div>
        )}

        {/* Top-left countdown / skip status pill */}
        <div className="absolute top-[1.2%] left-[2.2%] z-20">
          {canSkip ? (
            <button
              type="button"
              onClick={onDismiss}
              className="min-w-[84px] min-h-[40px] px-3.5 rounded-full bg-[#040711]/95 border border-white/60 text-white text-xs sm:text-sm font-semibold whitespace-nowrap backdrop-blur-md shadow-[0_4px_20px_rgba(0,0,0,0.85)] hover:bg-white/15 active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              {t.entryAd.skipReady}
            </button>
          ) : (
            <div
              aria-live="polite"
              aria-label={format(t.entryAd.countdownAria, { seconds: secondsLeft })}
              className="min-w-[80px] min-h-[38px] px-3.5 rounded-full bg-[#040711]/96 border border-white/25 text-white text-sm font-semibold tabular-nums whitespace-nowrap backdrop-blur-md shadow-[0_4px_20px_rgba(0,0,0,0.85)] flex items-center justify-center"
            >
              {secondsLeft} s
            </div>
          )}
        </div>

        {/* Top-right circular X skip button (unlocks after 3 seconds) */}
        <button
          type="button"
          onClick={() => {
            if (canSkip) onDismiss();
          }}
          disabled={!canSkip}
          aria-disabled={!canSkip}
          aria-label={
            canSkip
              ? t.entryAd.skipButtonAria
              : format(t.entryAd.waitSecondsAria, { seconds: secondsLeft })
          }
          title={
            canSkip
              ? t.entryAd.skipButtonAria
              : format(t.entryAd.waitSecondsAria, { seconds: secondsLeft })
          }
          className={`absolute top-[1.0%] right-[2.0%] z-20 w-[44px] h-[44px] min-w-[44px] min-h-[44px] rounded-full bg-[#040711]/96 backdrop-blur-md flex items-center justify-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
            canSkip
              ? 'text-white border-2 border-white/85 hover:bg-white/15 hover:scale-105 active:scale-95 cursor-pointer shadow-[0_0_24px_rgba(96,165,250,0.45)]'
              : 'text-white/45 border border-white/20 cursor-not-allowed shadow-[0_4px_20px_rgba(0,0,0,0.85)]'
          }`}
        >
          {!canSkip && (
            <svg
              aria-hidden="true"
              viewBox="0 0 44 44"
              className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
            >
              <circle
                cx="22"
                cy="22"
                r={circleRadius}
                fill="none"
                stroke="rgba(96, 165, 250, 0.85)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={circleCircumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-700 ease-linear"
              />
            </svg>
          )}
          <X className="w-5 h-5 relative z-10" strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}
