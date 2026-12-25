import React from 'react';
import {
  MomentCreativeBg,
  MomentMediaKind,
  MomentSticker,
} from '../../types/vibe';
import { MOMENT_BACKDROP_THEMES } from './momentUtils';

interface MomentArtworkProps {
  mediaKind: MomentMediaKind;
  mediaUrl?: string;
  posterUrl?: string;
  creativeBg: MomentCreativeBg;
  text: string;
  textColor: string;
  stickers: MomentSticker[];
  interactiveStickers?: boolean;
  selectedStickerId?: string | null;
  onSelectSticker?: (id: string) => void;
  onStageClick?: (posX: number, posY: number) => void;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  isVideoPlaying?: boolean;
  isVideoMuted?: boolean;
  playVideoInline?: boolean;
  compact?: boolean;
  className?: string;
}

function BackdropPatternOverlay({
  creativeBg,
  accentHex,
  secondaryHex,
}: {
  creativeBg: MomentCreativeBg;
  accentHex: string;
  secondaryHex: string;
}) {
  if (creativeBg === 'eclipse-grid') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 500"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
      >
        <defs>
          <pattern id="vs-moment-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke={accentHex}
              strokeOpacity="0.22"
              strokeWidth="0.75"
            />
          </pattern>
        </defs>
        <rect width="400" height="500" fill="url(#vs-moment-grid)" />
        <circle cx="310" cy="115" r="78" fill="none" stroke={secondaryHex} strokeOpacity="0.35" strokeWidth="1.2" />
        <circle cx="310" cy="115" r="46" fill={secondaryHex} fillOpacity="0.08" />
      </svg>
    );
  }

  if (creativeBg === 'lavender-paper' || creativeBg === 'pastel-cloud') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 500"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-65"
      >
        <circle cx="72" cy="88" r="110" fill={accentHex} fillOpacity="0.1" />
        <circle cx="340" cy="410" r="135" fill={secondaryHex} fillOpacity="0.12" />
        <path
          d="M -20 340 Q 120 270 230 330 T 430 290"
          fill="none"
          stroke={accentHex}
          strokeOpacity="0.22"
          strokeWidth="1.4"
        />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 500"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-70"
    >
      <ellipse cx="315" cy="95" rx="145" ry="110" fill={accentHex} fillOpacity="0.16" />
      <ellipse cx="75" cy="405" rx="155" ry="125" fill={secondaryHex} fillOpacity="0.2" />
      <path
        d="M 24 28 C 24 28 24 52 24 52 M 24 28 L 48 28"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.34"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M 376 472 L 376 448 M 376 472 L 352 472"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.34"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MomentArtwork({
  mediaKind,
  mediaUrl,
  posterUrl,
  creativeBg,
  text,
  textColor,
  stickers,
  interactiveStickers = false,
  selectedStickerId = null,
  onSelectSticker,
  onStageClick,
  videoRef,
  isVideoMuted = true,
  playVideoInline = false,
  compact = false,
  className = '',
}: MomentArtworkProps) {
  const theme = MOMENT_BACKDROP_THEMES[creativeBg] ?? MOMENT_BACKDROP_THEMES['midnight-aurora'];
  const hasVisualMedia =
    (mediaKind === 'photo' && Boolean(mediaUrl)) ||
    (mediaKind === 'video' && Boolean(mediaUrl || posterUrl));

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onStageClick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.min(92, Math.max(8, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(92, Math.max(8, ((e.clientY - rect.top) / rect.height) * 100));
    onStageClick(Math.round(x), Math.round(y));
  };

  return (
    <div
      onClick={handleContainerClick}
      style={{ background: theme.containerBg }}
      className={`relative overflow-hidden select-none ${
        onStageClick ? 'cursor-crosshair' : ''
      } ${className}`}
    >
      {/* Bespoke creative backdrop geometry */}
      <BackdropPatternOverlay
        creativeBg={creativeBg}
        accentHex={theme.accentHex}
        secondaryHex={theme.secondaryHex}
      />

      {/* Photo or Video visual media layer */}
      {mediaKind === 'photo' && mediaUrl && (
        <img
          src={mediaUrl}
          alt={text || 'VibeMoment'}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}

      {mediaKind === 'video' && playVideoInline && mediaUrl ? (
        <video
          ref={videoRef}
          src={mediaUrl}
          poster={posterUrl}
          muted={isVideoMuted}
          playsInline
          loop
          autoPlay
          preload="metadata"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        mediaKind === 'video' &&
        (posterUrl ? (
          <img
            src={posterUrl}
            alt={text || 'VibeMoment video poster'}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          mediaUrl && (
            <video
              src={mediaUrl}
              muted
              playsInline
              preload="none"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
          )
        ))
      )}

      {/* Subtle legibility scrim when text sits over photo/video */}
      {hasVisualMedia && text.trim().length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#070B16]/85 via-[#070B16]/40 to-transparent"
        />
      )}

      {/* Creative Typography Layer */}
      {text.trim().length > 0 && (
        <div
          className={`relative z-10 flex h-full w-full flex-col ${
            hasVisualMedia
              ? 'justify-end p-4 sm:p-5'
              : 'justify-center px-5 py-6 sm:px-7'
          }`}
        >
          <p
            style={{ color: textColor || theme.defaultTextColor }}
            className={`${
              hasVisualMedia
                ? compact
                  ? 'text-sm font-medium leading-snug line-clamp-3'
                  : 'text-base sm:text-lg font-medium leading-relaxed'
                : compact
                ? 'font-display text-lg sm:text-xl font-semibold leading-snug tracking-tight line-clamp-6'
                : 'font-display text-xl sm:text-2xl font-semibold leading-snug tracking-tight'
            } break-words whitespace-pre-wrap drop-shadow-[0_1px_1px_rgba(0,0,0,0.22)]`}
          >
            {text}
          </p>
        </div>
      )}

      {/* Positioned Stickers Layer */}
      {stickers.map((sticker) => {
        const isSelected = interactiveStickers && selectedStickerId === sticker.id;
        const isVibelyBadge = sticker.category === 'vibely';

        return (
          <div
            key={sticker.id}
            onClick={(e) => {
              if (!interactiveStickers || !onSelectSticker) return;
              e.stopPropagation();
              onSelectSticker(sticker.id);
            }}
            style={{
              left: `${sticker.posX}%`,
              top: `${sticker.posY}%`,
              transform: `translate(-50%, -50%) scale(${sticker.scale}) rotate(${sticker.rotation}deg)`,
            }}
            className={`absolute z-20 transition-transform duration-150 ${
              interactiveStickers ? 'cursor-pointer' : 'pointer-events-none'
            } ${
              isSelected
                ? 'ring-2 ring-[#6EE7B7] ring-offset-2 ring-offset-[#070B16]/60 rounded-xl'
                : ''
            }`}
          >
            {isVibelyBadge ? (
              <span className="inline-block px-2.5 py-1 rounded-lg bg-[#070B16]/75 text-[#F8FAFC] border border-[#B8A9FF]/45 font-mono-tabular text-[10px] font-semibold tracking-wider uppercase whitespace-nowrap shadow-sm">
                {sticker.glyph}
              </span>
            ) : (
              <span
                aria-label={sticker.label}
                className="inline-block text-2xl sm:text-3xl leading-none drop-shadow-[0_2px_6px_rgba(7,11,22,0.4)]"
              >
                {sticker.glyph}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
