import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Maximize2,
  Music2,
  Pause,
  Play,
  Repeat,
  RotateCw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import {
  StudioAspectRatio,
  StudioCoverOverlay,
  StudioMusicAttribution,
  StudioPollConfig,
  StudioStickerLayer,
  StudioTextLayer,
  VibeItem,
} from '../../types/vibe';
import {
  buildSegmentFilterCss,
  buildTextLayerStyleProps,
  computeAudioFadeGain,
  computeSegmentMediaTransform,
  computeTextAnimationStyle,
  findActiveTimelineSlot,
  formatStudioTime,
  getAspectRatioClass,
  getTextFontClass,
  TimelineSlot,
} from '../../utils/studio';
import { isStudioSynthTrackId, studioAudioSynth } from '../../utils/studioAudio';
import {
  computeEffectiveProGrading,
  getProGradingTintOverlay,
} from '../../data/studioProFilters';
import {
  buildExtraFxFilterCss,
  StudioCaptionStyle,
  StudioVisualFx,
} from '../../utils/studioPreferences';
import {
  computeSubtitleAnimMotion,
  isRtlSubtitleLanguage,
  ProSubtitleConfig,
  ProSubtitleCue,
  resolveFontCssFamily,
} from '../../data/studioSubtitlesPro';
import { ClipPollOverlay } from '../clips/ClipPollOverlay';
import {
  interpolateMotionTrackPoint,
  MotionTrackConfig,
  PreviewQualityMode,
  SMART_CROP_PRESETS,
  SmartCropMode,
  StudioTrackId,
} from '../../utils/studioProTimeline';

interface StudioStagePreviewProps {
  slots: TimelineSlot[];
  totalDuration: number;
  currentTime: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeek: (timeSeconds: number) => void;
  aspectRatio: StudioAspectRatio;
  backdropVariant: VibeItem['backdropVariant'];
  originalAudioVolume: number;
  showSafeGrid?: boolean;
  isMutedPreview?: boolean;
  onToggleMutePreview?: () => void;
  isLooping?: boolean;
  onToggleLoop?: () => void;
  onStepTime?: (deltaSec: number) => void;
  textLayers: StudioTextLayer[];
  stickerLayers: StudioStickerLayer[];
  musicAttribution?: StudioMusicAttribution;
  pollConfig?: StudioPollConfig;
  captionsText?: string;
  posterUrl?: string;
  coverOverlay?: StudioCoverOverlay;
  coverPreviewMode: boolean;
  selectedTextId?: string | null;
  selectedStickerId?: string | null;
  onSelectTextLayer?: (id: string) => void;
  onSelectStickerLayer?: (id: string) => void;
  onMoveTextLayer?: (id: string, posX: number, posY: number) => void;
  onMoveStickerLayer?: (id: string, posX: number, posY: number) => void;
  onMovePoll?: (posX: number, posY: number) => void;
  onActiveVideoRefChange?: (videoEl: HTMLVideoElement | null) => void;
  visualFx?: StudioVisualFx;
  captionStyle?: StudioCaptionStyle;
  subtitleCues?: ProSubtitleCue[];
  subtitleConfig?: ProSubtitleConfig;
  onMoveSubtitles?: (posX: number, posY: number) => void;
  compareOriginal?: boolean;
  onPrevClip?: () => void;
  onNextClip?: () => void;
  hiddenTrackIds?: StudioTrackId[];
  smartCropMode?: SmartCropMode;
  previewQuality?: PreviewQualityMode;
  motionTrack?: MotionTrackConfig;
  onUpdateTextTransform?: (id: string, patch: { fontSize?: number; rotation?: number }) => void;
  onUpdateStickerTransform?: (id: string, patch: { scale?: number; rotation?: number }) => void;
}

const BACKDROP_CLASS: Record<VibeItem['backdropVariant'], string> = {
  'violet-blue':
    'bg-[radial-gradient(circle_at_24%_20%,rgba(109,74,255,0.38),transparent_56%),radial-gradient(circle_at_80%_78%,rgba(140,200,255,0.24),transparent_54%),#080C17]',
  'mint-navy':
    'bg-[radial-gradient(circle_at_24%_22%,rgba(110,231,183,0.3),transparent_56%),radial-gradient(circle_at_80%_82%,rgba(109,74,255,0.22),transparent_54%),#080C17]',
  'lavender-mist':
    'bg-[radial-gradient(circle_at_30%_22%,rgba(184,169,255,0.36),transparent_56%),radial-gradient(circle_at_75%_80%,rgba(109,74,255,0.24),transparent_54%),#0B1121]',
  none: 'bg-[#080C17]',
};

function parseActiveCaption(raw: string | undefined, currentTime: number): string | null {
  if (!raw || !raw.trim()) return null;
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const cues = lines.map((line) => {
    const match = line.match(/^\[(\d{1,2}):(\d{2})(?::(\d{2}))?\]\s*(.+)$/);
    if (!match) return { start: null as number | null, text: line };
    const first = Number(match[1]);
    const second = Number(match[2]);
    const third = match[3] !== undefined ? Number(match[3]) : null;
    const start = third !== null ? first * 3600 + second * 60 + third : first * 60 + second;
    return { start, text: match[4].trim() };
  });
  const timed = cues.filter((c) => c.start !== null);
  if (timed.length === 0) return cues.map((c) => c.text).join(' ');
  let chosen = timed[0].text;
  for (const cue of timed) {
    if ((cue.start ?? 0) <= currentTime) {
      chosen = cue.text;
    }
  }
  return chosen;
}

export function StudioStagePreview({
  slots,
  totalDuration,
  currentTime,
  isPlaying,
  onTogglePlay,
  onSeek,
  aspectRatio,
  backdropVariant,
  originalAudioVolume,
  showSafeGrid = false,
  isMutedPreview = false,
  onToggleMutePreview,
  isLooping = true,
  onToggleLoop,
  onStepTime,
  textLayers,
  stickerLayers,
  musicAttribution,
  pollConfig,
  captionsText,
  posterUrl,
  coverOverlay,
  coverPreviewMode,
  selectedTextId,
  selectedStickerId,
  onSelectTextLayer,
  onSelectStickerLayer,
  onMoveTextLayer,
  onMoveStickerLayer,
  onMovePoll,
  onActiveVideoRefChange,
  visualFx,
  captionStyle = 'classic',
  subtitleCues,
  subtitleConfig,
  onMoveSubtitles,
  compareOriginal = false,
  onPrevClip,
  onNextClip,
  hiddenTrackIds = [],
  smartCropMode = 'center',
  previewQuality = 'auto',
  motionTrack,
  onUpdateTextTransform,
  onUpdateStickerTransform,
}: StudioStagePreviewProps) {
  const { language, t } = useLanguage();
  const isPl = language === 'pl';
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const [swipeFeedback, setSwipeFeedback] = useState<string | null>(null);
  const swipeTimerRef = useRef<number | null>(null);
  const [snapGuide, setSnapGuide] = useState<{ x: boolean; y: boolean; dragging: boolean }>({
    x: false,
    y: false,
    dragging: false,
  });

  const flashSwipeHint = (label: string) => {
    setSwipeFeedback(label);
    if (swipeTimerRef.current) window.clearTimeout(swipeTimerRef.current);
    swipeTimerRef.current = window.setTimeout(() => setSwipeFeedback(null), 900);
  };

  useEffect(() => {
    return () => {
      if (swipeTimerRef.current) window.clearTimeout(swipeTimerRef.current);
    };
  }, []);

  const reducedMotion =
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('vs-reduced-motion');

  const { slot, localTime, progress } = useMemo(
    () => findActiveTimelineSlot(slots, currentTime),
    [slots, currentTime]
  );

  const hiddenSet = useMemo(() => new Set(hiddenTrackIds), [hiddenTrackIds]);
  const isProxyActive = previewQuality === 'proxy';
  const activeCropPosition = useMemo(
    () => SMART_CROP_PRESETS.find((p) => p.id === smartCropMode)?.objectPosition ?? '50% 50%',
    [smartCropMode]
  );
  const activeSeg = slot?.segment ?? null;
  const activeVideoUrl =
    activeSeg?.kind === 'video' && !hiddenSet.has('video') ? activeSeg.url : undefined;
  const activeImageUrl =
    activeSeg?.kind === 'image' && !hiddenSet.has('photos') ? activeSeg.url : undefined;

  useEffect(() => {
    onActiveVideoRefChange?.(activeVideoUrl ? videoRef.current : null);
  }, [activeVideoUrl, onActiveVideoRefChange]);

  const effectiveOriginalVolume = useMemo(() => {
    if (isMutedPreview) return 0;
    const base = Math.min(1, Math.max(0, originalAudioVolume));
    if (musicAttribution?.duckOriginalAudio && musicAttribution?.title) {
      return Number((base * 0.55).toFixed(2));
    }
    return base;
  }, [originalAudioVolume, musicAttribution, isMutedPreview]);

  // Keep video element synced with trim bounds, playback speed & timeline clock
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !activeSeg || activeSeg.kind !== 'video') return;
    vid.muted = Boolean(isMutedPreview);
    vid.volume = effectiveOriginalVolume;

    const rate = Math.min(2, Math.max(0.25, activeSeg.playbackRate ?? 1));
    if (Math.abs(vid.playbackRate - rate) > 0.01) {
      vid.playbackRate = rate;
    }

    const targetVideoTime = (activeSeg.trimStart ?? 0) + localTime * rate;
    if (Math.abs(vid.currentTime - targetVideoTime) > 0.34) {
      try {
        vid.currentTime = targetVideoTime;
      } catch {
        // Ignore seek errors before metadata is ready
      }
    }

    if (isPlaying && !coverPreviewMode) {
      const p = vid.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } else {
      vid.pause();
    }
  }, [activeSeg, localTime, isPlaying, effectiveOriginalVolume, isMutedPreview, coverPreviewMode]);

  // Sync optional external licensed music preview OR built-in Vibely Studio Synth audio with fade envelope
  useEffect(() => {
    const trackId = musicAttribution?.trackId;
    const fadeGain = computeAudioFadeGain(
      currentTime,
      totalDuration,
      musicAttribution?.fadeInSeconds ?? 0.5,
      musicAttribution?.fadeOutSeconds ?? 1
    );
    const desiredVol = isMutedPreview
      ? 0
      : Math.min(1, Math.max(0, (musicAttribution?.volume ?? 0.6) * fadeGain));

    if (isStudioSynthTrackId(trackId)) {
      if (isPlaying && !coverPreviewMode && !isMutedPreview) {
        studioAudioSynth.start(
          trackId,
          desiredVol,
          musicAttribution?.fadeInSeconds ?? 0.4
        );
        studioAudioSynth.setVolume(desiredVol);
      } else {
        studioAudioSynth.stop(musicAttribution?.fadeOutSeconds ?? 0.2);
      }
      return;
    }

    studioAudioSynth.stop(0.15);

    const audio = musicAudioRef.current;
    if (!audio || !musicAttribution?.previewUrl) return;
    audio.muted = Boolean(isMutedPreview);
    audio.volume = desiredVol;
    audio.loop = true;

    const rawStart = Math.max(0, musicAttribution.startSeconds ?? 0);
    const knownDuration =
      Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const safeStart =
      knownDuration > 1 ? Math.min(rawStart, Math.max(0, knownDuration - 1)) : rawStart;
    const fragmentLen = Math.max(
      1,
      Math.min(
        musicAttribution.durationSeconds ?? 30,
        knownDuration > 0 ? Math.max(1, knownDuration - safeStart) : 30
      )
    );
    const targetMusicTime = safeStart + (currentTime % fragmentLen);

    if (
      knownDuration > 0 &&
      Math.abs(audio.currentTime - targetMusicTime) > 0.55
    ) {
      try {
        audio.currentTime = Math.min(knownDuration - 0.05, Math.max(0, targetMusicTime));
      } catch {
        // Ignore seek errors before metadata finishes loading
      }
    }
    if (isPlaying && !coverPreviewMode) {
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } else {
      audio.pause();
    }
  }, [musicAttribution, currentTime, totalDuration, isPlaying, isMutedPreview, coverPreviewMode]);

  useEffect(() => {
    return () => {
      studioAudioSynth.stop(0.05);
    };
  }, []);

  const mediaTransform = useMemo(() => {
    if (!activeSeg) {
      return { transform: 'none', opacity: 1 };
    }
    return computeSegmentMediaTransform({
      segment: activeSeg,
      progress,
      localTime,
      reducedMotion,
    });
  }, [activeSeg, progress, localTime, reducedMotion]);

  const proGrading = useMemo(() => {
    if (compareOriginal) return null;
    if (!visualFx?.proFilterId && !visualFx?.colorAdjustments) return null;
    return computeEffectiveProGrading(
      visualFx.proFilterId,
      visualFx.filterIntensity ?? 100,
      visualFx.colorAdjustments
    );
  }, [compareOriginal, visualFx]);

  const proTintOverlay = useMemo(
    () => (proGrading ? getProGradingTintOverlay(proGrading) : null),
    [proGrading]
  );

  const effectiveGrain = useMemo(() => {
    if (compareOriginal || isProxyActive || hiddenSet.has('effects')) return 0;
    const legacy = visualFx?.grain ?? 0;
    const pro = ((proGrading?.adjustments.grain ?? 0) / 100) * 0.45;
    return Math.min(0.5, Math.max(legacy, pro));
  }, [compareOriginal, isProxyActive, hiddenSet, visualFx?.grain, proGrading]);

  const effectiveVignette = useMemo(() => {
    if (compareOriginal || hiddenSet.has('effects')) return 0;
    const legacy = visualFx?.vignette ?? 0;
    const pro = ((proGrading?.adjustments.vignette ?? 0) / 100) * 0.85;
    return Math.min(0.9, Math.max(legacy, pro));
  }, [compareOriginal, hiddenSet, visualFx?.vignette, proGrading]);

  const effectiveFade = useMemo(() => {
    if (compareOriginal || hiddenSet.has('effects')) return 0;
    return Math.min(0.38, ((proGrading?.adjustments.fade ?? 0) / 100) * 0.34);
  }, [compareOriginal, hiddenSet, proGrading]);

  const mediaFilterCss = useMemo(() => {
    if (compareOriginal || hiddenSet.has('effects')) return undefined;
    const base = buildSegmentFilterCss(activeSeg);
    const extra = isProxyActive ? '' : buildExtraFxFilterCss(visualFx);
    const merged = [base, extra].filter(Boolean).join(' ');
    return merged || undefined;
  }, [activeSeg, visualFx, compareOriginal, hiddenSet, isProxyActive]);

  const visibleTextLayers = useMemo(
    () =>
      hiddenSet.has('text')
        ? []
        : textLayers.filter(
            (layer) => currentTime >= layer.startTime && currentTime <= layer.endTime
          ),
    [textLayers, currentTime, hiddenSet]
  );

  const visibleStickerLayers = useMemo(
    () =>
      stickerLayers.filter(
        (layer) => currentTime >= layer.startTime && currentTime <= layer.endTime
      ),
    [stickerLayers, currentTime]
  );

  const activeCaption = useMemo(
    () => (hiddenSet.has('captions') ? null : parseActiveCaption(captionsText, currentTime)),
    [captionsText, currentTime, hiddenSet]
  );

  const activeProCue = useMemo(() => {
    if (hiddenSet.has('captions') || !subtitleCues || subtitleCues.length === 0) return null;
    return (
      subtitleCues.find(
        (c) => currentTime >= c.startTime && currentTime <= c.endTime
      ) || null
    );
  }, [subtitleCues, currentTime, hiddenSet]);

  const startDragOnStage = (
    e: React.PointerEvent,
    onMove: (x: number, y: number) => void
  ) => {
    e.stopPropagation();
    const isStylus = e.pointerType === 'pen';
    if (isStylus) {
      e.preventDefault();
    }
    const container = stageRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const snapThreshold = isStylus ? 1.4 : 2.5;
    setSnapGuide({ x: false, y: false, dragging: true });
    const handleMove = (ev: PointerEvent) => {
      const rawX = Math.min(92, Math.max(8, ((ev.clientX - rect.left) / rect.width) * 100));
      const rawY = Math.min(88, Math.max(12, ((ev.clientY - rect.top) / rect.height) * 100));
      const nearCenterX = Math.abs(rawX - 50) <= snapThreshold;
      const nearCenterY = Math.abs(rawY - 50) <= snapThreshold;
      const nextX = nearCenterX
        ? 50
        : isStylus
        ? Math.round(rawX * 2) / 2
        : Math.round(rawX);
      const nextY = nearCenterY
        ? 50
        : isStylus
        ? Math.round(rawY * 2) / 2
        : Math.round(rawY);
      setSnapGuide({ x: nearCenterX, y: nearCenterY, dragging: true });
      onMove(nextX, nextY);
    };
    const handleUp = () => {
      setSnapGuide({ x: false, y: false, dragging: false });
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const aspectMaxWidth =
    aspectRatio === '16:9'
      ? 'max-w-[460px] md:max-w-[540px] xl:max-w-[640px]'
      : aspectRatio === '1:1'
      ? 'max-w-[350px] md:max-w-[400px] xl:max-w-[440px]'
      : aspectRatio === '4:5'
      ? 'max-w-[325px] md:max-w-[365px] xl:max-w-[405px]'
      : 'max-w-[295px] md:max-w-[325px] xl:max-w-[355px]';

  const fallbackCoverUrl =
    posterUrl || slots.find((s) => s.segment.kind === 'image')?.segment.url;

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {musicAttribution?.previewUrl && (
        <audio
          key={musicAttribution.previewUrl}
          ref={musicAudioRef}
          src={musicAttribution.previewUrl}
          preload="auto"
        />
      )}

      <div
        ref={stageRef}
        onTouchStart={(e) => {
          const target = e.target as HTMLElement | null;
          if (target?.closest('[data-studio-overlay="true"]')) {
            touchStartRef.current = { x: 0, y: 0, active: false };
            return;
          }
          const touch = e.touches[0];
          if (!touch) return;
          touchStartRef.current = { x: touch.clientX, y: touch.clientY, active: true };
        }}
        onTouchEnd={(e) => {
          if (!touchStartRef.current.active) return;
          touchStartRef.current.active = false;
          const touch = e.changedTouches[0];
          if (!touch) return;
          const dx = touch.clientX - touchStartRef.current.x;
          const dy = touch.clientY - touchStartRef.current.y;
          if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.25) return;

          if (dx < 0) {
            if (slots.length > 1 && onNextClip) {
              onNextClip();
              const curIdx = slot?.index ?? 0;
              const nextIdx = Math.min(slots.length - 1, curIdx + 1);
              flashSwipeHint(`${isPl ? 'Klip' : 'Clip'} ${nextIdx + 1}/${slots.length}`);
            } else {
              const step = totalDuration >= 120 ? 15 : 5;
              onSeek(Math.min(totalDuration, Number((currentTime + step).toFixed(2))));
              flashSwipeHint(`+${step}s`);
            }
          } else {
            if (slots.length > 1 && onPrevClip) {
              onPrevClip();
              const curIdx = slot?.index ?? 0;
              const prevIdx = Math.max(0, curIdx - 1);
              flashSwipeHint(`${isPl ? 'Klip' : 'Clip'} ${prevIdx + 1}/${slots.length}`);
            } else {
              const step = totalDuration >= 120 ? 15 : 5;
              onSeek(Math.max(0, Number((currentTime - step).toFixed(2))));
              flashSwipeHint(`-${step}s`);
            }
          }
        }}
        className={`relative w-full ${aspectMaxWidth} ${getAspectRatioClass(
          aspectRatio
        )} max-h-[42dvh] sm:max-h-[54dvh] lg:max-h-none rounded-2xl overflow-hidden border border-[var(--vs-border-strong)] bg-[#080C17] shadow-2xl select-none touch-pan-y`}
      >
        {compareOriginal && !coverPreviewMode && (
          <div className="pointer-events-none absolute top-3 left-3 z-40 px-2.5 py-1 rounded-lg bg-[#09090D]/88 border border-white/25 text-[11px] font-bold tracking-wide text-white shadow-lg">
            {isPl ? 'ORYGINAŁ' : 'ORIGINAL'}
          </div>
        )}
        {swipeFeedback && (
          <div className="pointer-events-none absolute top-12 left-1/2 -translate-x-1/2 z-40 px-3 py-1 rounded-full bg-[#070B16]/90 border border-[#20D6C7]/60 text-xs font-mono-tabular font-bold text-[#20D6C7] shadow-lg">
            {swipeFeedback}
          </div>
        )}
        {/* Cover Preview Mode vs Timeline Media Playback */}
        {coverPreviewMode ? (
          <>
            {fallbackCoverUrl ? (
              <img
                src={fallbackCoverUrl}
                alt={t.studio.coverTitle}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className={`w-full h-full flex items-center justify-center ${BACKDROP_CLASS[backdropVariant]}`}>
                <Sparkles className="w-10 h-10 text-[#B8A9FF]/45" />
              </div>
            )}

            {coverOverlay?.text?.trim() && (
              <div
                style={{ top: `${Math.min(86, Math.max(14, coverOverlay.positionY ?? 50))}%` }}
                className="absolute inset-x-4 -translate-y-1/2 z-30 flex justify-center pointer-events-none"
              >
                <div
                  style={{ color: coverOverlay.textColor || '#F8FAFC' }}
                  className={`px-4 py-2 rounded-xl text-center font-display text-lg font-bold leading-snug max-w-full break-words ${
                    coverOverlay.bgStyle === 'solid'
                      ? 'bg-[#080C17] border border-white/20 shadow-xl'
                      : coverOverlay.bgStyle === 'glass'
                      ? 'bg-[#0C1224]/72 backdrop-blur-md border border-white/20 shadow-lg'
                      : 'drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]'
                  }`}
                >
                  {coverOverlay.text}
                </div>
              </div>
            )}
          </>
        ) : activeVideoUrl ? (
          <video
            key={activeSeg?.id}
            ref={videoRef}
            src={activeVideoUrl}
            playsInline
            preload="metadata"
            style={{
              transform: mediaTransform.transform,
              opacity: mediaTransform.opacity,
              filter: mediaFilterCss,
              objectPosition: activeCropPosition,
            }}
            className="w-full h-full object-cover transition-opacity duration-150"
          />
        ) : activeImageUrl ? (
          <img
            key={activeSeg?.id}
            src={activeImageUrl}
            alt={activeSeg?.label || t.studio.segmentPhotoLabel}
            style={{
              transform: mediaTransform.transform,
              opacity: mediaTransform.opacity,
              filter: mediaFilterCss,
              objectPosition: activeCropPosition,
            }}
            className="w-full h-full object-cover will-change-transform"
          />
        ) : (
          <div className={`w-full h-full flex flex-col items-center justify-center gap-2 ${BACKDROP_CLASS[backdropVariant]}`}>
            <Film className="w-10 h-10 text-[#B8A9FF]/35" />
            <span className="text-[11px] font-medium text-[#C5D1EA]/75 px-4 text-center">
              {t.studio.segmentsEmptyTitle}
            </span>
          </div>
        )}

        {/* Scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060913]/85 via-transparent to-[#060913]/45"
        />

        {/* Pro Color Grading Overlays (split-tone, temperature/tint, fade matte) */}
        {!coverPreviewMode && !compareOriginal && proGrading?.overlay && (
          <div
            aria-hidden="true"
            style={{
              backgroundColor: proGrading.overlay.color,
              opacity: proGrading.overlay.alpha,
              mixBlendMode: proGrading.overlay.blendMode,
            }}
            className="pointer-events-none absolute inset-0 z-10"
          />
        )}
        {!coverPreviewMode && !compareOriginal && proGrading?.secondaryOverlay && (
          <div
            aria-hidden="true"
            style={{
              backgroundColor: proGrading.secondaryOverlay.color,
              opacity: proGrading.secondaryOverlay.alpha,
              mixBlendMode: proGrading.secondaryOverlay.blendMode,
            }}
            className="pointer-events-none absolute inset-0 z-10"
          />
        )}
        {!coverPreviewMode && !compareOriginal && proTintOverlay && (
          <div
            aria-hidden="true"
            style={{
              backgroundColor: proTintOverlay.color,
              opacity: proTintOverlay.alpha,
              mixBlendMode: proTintOverlay.blendMode,
            }}
            className="pointer-events-none absolute inset-0 z-10"
          />
        )}
        {!coverPreviewMode && effectiveFade > 0.005 && (
          <div
            aria-hidden="true"
            style={{
              backgroundColor: '#e2e8f0',
              opacity: effectiveFade,
              mixBlendMode: 'screen',
            }}
            className="pointer-events-none absolute inset-0 z-11"
          />
        )}

        {/* Visual FX: Vignette, Film Grain & Cinematic Letterbox */}
        {!coverPreviewMode && effectiveVignette > 0 && (
          <div
            aria-hidden="true"
            style={{
              background: `radial-gradient(circle, transparent 42%, rgba(0,0,0,${effectiveVignette.toFixed(
                2
              )}) 100%)`,
            }}
            className="pointer-events-none absolute inset-0 z-12"
          />
        )}
        {!coverPreviewMode && effectiveGrain > 0 && (
          <div
            aria-hidden="true"
            style={{
              opacity: effectiveGrain,
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.45) 0.6px, transparent 0.6px), radial-gradient(rgba(0,0,0,0.45) 0.6px, transparent 0.6px)',
              backgroundSize: '4px 4px',
              backgroundPosition: '0 0, 2px 2px',
            }}
            className="pointer-events-none absolute inset-0 z-12 mix-blend-overlay"
          />
        )}
        {!coverPreviewMode && visualFx?.letterbox && (
          <>
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[11%] bg-black z-14" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[11%] bg-black z-14" />
          </>
        )}

        {/* Stacked Multi-Effect Visual Overlays (VHS, Light Leaks, Dreamy, Lens, Chromatic Aberration, Glitch, Neon, Film Grain) */}
        {!coverPreviewMode && !compareOriginal && !isProxyActive && !hiddenSet.has('effects') &&
          (visualFx?.effectStack ?? [])
            .filter((item) => item.enabled && item.intensity > 0.02)
            .map((item) => {
              const op = Math.min(0.85, item.intensity);
              const a = (item.paramA ?? 50) / 100;
              const b = (item.paramB ?? 50) / 100;
              if (item.effectId === 'vhs') {
                return (
                  <div
                    key={item.id}
                    aria-hidden="true"
                    style={{
                      opacity: op * (0.45 + a * 0.45),
                      backgroundImage:
                        'repeating-linear-gradient(0deg, rgba(0,0,0,0.32) 0px, rgba(0,0,0,0.32) 1px, transparent 1px, transparent 3px)',
                    }}
                    className="pointer-events-none absolute inset-0 z-12 mix-blend-multiply"
                  />
                );
              }
              if (item.effectId === 'light-leaks') {
                const posX = Math.round(15 + a * 70);
                return (
                  <div
                    key={item.id}
                    aria-hidden="true"
                    style={{
                      opacity: op * (0.38 + b * 0.42),
                      background: `radial-gradient(circle at ${posX}% 20%, rgba(251,146,60,0.85) 0%, rgba(244,63,94,0.35) 35%, transparent 72%)`,
                    }}
                    className="pointer-events-none absolute inset-0 z-12 mix-blend-screen"
                  />
                );
              }
              if (item.effectId === 'dreamy') {
                return (
                  <div
                    key={item.id}
                    aria-hidden="true"
                    style={{
                      opacity: op * (0.28 + a * 0.35),
                      background:
                        'radial-gradient(circle at 50% 45%, rgba(233,213,255,0.65) 0%, rgba(196,181,253,0.22) 55%, transparent 85%)',
                    }}
                    className="pointer-events-none absolute inset-0 z-12 mix-blend-screen"
                  />
                );
              }
              if (item.effectId === 'lens-effects') {
                return (
                  <div
                    key={item.id}
                    aria-hidden="true"
                    style={{
                      opacity: op * (0.4 + a * 0.4),
                      background: `linear-gradient(12deg, transparent 42%, rgba(56,189,248,0.5) 49%, rgba(255,255,255,0.55) 50%, rgba(139,92,246,0.35) 51%, transparent 58%)`,
                    }}
                    className="pointer-events-none absolute inset-0 z-12 mix-blend-screen"
                  />
                );
              }
              if (item.effectId === 'chromatic-aberration' || item.effectId === 'glitch') {
                const shift = Math.round(2 + a * 8);
                return (
                  <div
                    key={item.id}
                    aria-hidden="true"
                    style={{
                      opacity: op * (item.effectId === 'glitch' ? 0.55 : 0.42),
                      boxShadow: `inset ${shift}px 0 ${shift * 2}px rgba(239,68,68,0.7), inset -${shift}px 0 ${shift * 2}px rgba(6,182,212,0.7)`,
                    }}
                    className="pointer-events-none absolute inset-0 z-12 mix-blend-screen"
                  />
                );
              }
              if (item.effectId === 'neon') {
                return (
                  <div
                    key={item.id}
                    aria-hidden="true"
                    style={{
                      opacity: op * (0.32 + b * 0.45),
                      boxShadow: 'inset 0 0 60px rgba(139,92,246,0.75), inset 0 0 28px rgba(32,214,199,0.55)',
                    }}
                    className="pointer-events-none absolute inset-0 z-12"
                  />
                );
              }
              if (item.effectId === 'film-grain') {
                return (
                  <div
                    key={item.id}
                    aria-hidden="true"
                    style={{
                      opacity: op * (0.28 + b * 0.36),
                      backgroundImage:
                        'radial-gradient(rgba(255,255,255,0.55) 0.7px, transparent 0.7px), radial-gradient(rgba(0,0,0,0.55) 0.7px, transparent 0.7px)',
                      backgroundSize: '3px 3px',
                      backgroundPosition: '0 0, 1.5px 1.5px',
                    }}
                    className="pointer-events-none absolute inset-0 z-12 mix-blend-overlay"
                  />
                );
              }
              return null;
            })}

        {/* Frame Overlay Layer */}
        {!coverPreviewMode && visualFx?.frameId && visualFx.frameId !== 'none' && (
          <div
            aria-hidden="true"
            className={
              visualFx.frameId === 'minimal'
                ? 'pointer-events-none absolute inset-2 border-2 border-white/80 z-14'
                : visualFx.frameId === 'rounded-vignette'
                ? 'pointer-events-none absolute inset-0 rounded-[28px] border-[14px] border-[#09090D] z-14'
                : visualFx.frameId === 'polaroid'
                ? 'pointer-events-none absolute inset-0 border-x-[14px] border-t-[14px] border-b-[48px] border-stone-100 z-14 shadow-inner'
                : visualFx.frameId === 'film-strip'
                ? 'pointer-events-none absolute inset-0 border-x-[18px] border-y-[10px] border-black z-14'
                : visualFx.frameId === 'neon-glow'
                ? 'pointer-events-none absolute inset-1.5 rounded-xl border-2 border-[#20D6C7] shadow-[0_0_24px_rgba(139,92,246,0.75),inset_0_0_20px_rgba(32,214,199,0.55)] z-14'
                : 'pointer-events-none absolute inset-2 border border-[#F5C451]/85 shadow-[inset_0_0_0_10px_rgba(0,0,0,0.45)] z-14'
            }
          />
        )}

        {/* Safe-Zone & Rule-of-Thirds Overlay */}
        {showSafeGrid && !coverPreviewMode && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-15">
            <div className="absolute inset-y-0 left-1/3 w-px bg-white/20" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-white/20" />
            <div className="absolute inset-x-0 top-1/3 h-px bg-white/20" />
            <div className="absolute inset-x-0 top-2/3 h-px bg-white/20" />
            <div className="absolute inset-x-3 top-12 bottom-20 border border-dashed border-[#6EE7B7]/45 rounded-xl" />
          </div>
        )}

        {/* Magnetic Center Snap Crosshair Guides during Drag */}
        {snapGuide.dragging && (snapGuide.x || snapGuide.y) && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30">
            {snapGuide.x && (
              <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-[#6EE7B7] shadow-[0_0_8px_rgba(110,231,183,0.9)]" />
            )}
            {snapGuide.y && (
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-[#6EE7B7] shadow-[0_0_8px_rgba(110,231,183,0.9)]" />
            )}
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-[#070B16]/90 border border-[#6EE7B7]/45 text-[10px] font-medium text-[#6EE7B7] whitespace-nowrap">
              {t.studio.snapCenterHint || 'Aligned to center'}
            </div>
          </div>
        )}

        {/* Motion Tracking Target Box & Path Preview */}
        {!coverPreviewMode && motionTrack?.enabled && (() => {
          const trackRatio = totalDuration > 0 ? currentTime / totalDuration : 0;
          const pt = interpolateMotionTrackPoint(motionTrack, trackRatio);
          return (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-75">
                {motionTrack.keyframes.length >= 2 && (
                  <polyline
                    points={motionTrack.keyframes.map((k) => `${k.x},${k.y}`).join(' ')}
                    fill="none"
                    stroke="#F5C451"
                    strokeWidth="0.6"
                    strokeDasharray="2 1.5"
                  />
                )}
              </svg>
              <div
                style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-16 h-14 rounded-md border-2 border-[#F5C451] shadow-[0_0_12px_rgba(245,196,81,0.35)] flex items-end justify-center pb-0.5"
              >
                <span className="text-[8px] font-mono-tabular font-bold uppercase text-[#F5C451] bg-black/75 px-1 rounded">
                  TRACK
                </span>
              </div>
            </div>
          );
        })()}

        {/* Top HUD Status Bar */}
        <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between gap-2 text-[11px] text-white/90 pointer-events-none">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#070B16]/75 backdrop-blur-md border border-white/15 font-medium whitespace-nowrap">
              {coverPreviewMode ? t.studio.coverPreviewOn : t.studio.coverPreviewOff}
            </span>
            {isProxyActive && !coverPreviewMode && (
              <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/45 text-[9px] font-mono-tabular font-bold text-amber-300">
                PROXY
              </span>
            )}
          </div>
          <span className="px-2 py-1 rounded-lg bg-[#070B16]/70 backdrop-blur-md border border-white/15 font-mono-tabular tabular-nums whitespace-nowrap">
            {aspectRatio} · {formatStudioTime(currentTime, true)} / {formatStudioTime(totalDuration)}
          </span>
        </div>

        {/* Sticker Layers (Timeline Mode) */}
        {!coverPreviewMode &&
          visibleStickerLayers.map((st) => {
            const isSelected = selectedStickerId === st.id;
            return (
              <div
                key={st.id}
                data-studio-overlay="true"
                onPointerDown={(e) => {
                  onSelectStickerLayer?.(st.id);
                  if (onMoveStickerLayer) {
                    startDragOnStage(e, (x, y) => onMoveStickerLayer(st.id, x, y));
                  }
                }}
                style={{
                  left: `${st.posX}%`,
                  top: `${st.posY}%`,
                  opacity: typeof st.opacity === 'number' ? Math.min(1, Math.max(0.2, st.opacity)) : 1,
                  transform: `translate(-50%, -50%) scale(${st.scale}) rotate(${st.rotation}deg)`,
                }}
                className={`absolute z-25 cursor-grab active:cursor-grabbing select-none touch-none transition-shadow ${
                  isSelected ? 'ring-2 ring-[#B8A9FF] rounded-xl p-0.5' : ''
                }`}
              >
                {st.category === 'vibely' ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0C1224]/88 backdrop-blur-md border border-[#B8A9FF]/50 text-[11px] font-display font-bold tracking-wider text-white shadow-lg">
                    <Sparkles className="w-3 h-3 text-[#6EE7B7]" />
                    {st.glyph}
                  </span>
                ) : (
                  <span className="text-3xl leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
                    {st.glyph}
                  </span>
                )}
                {isSelected && onUpdateStickerTransform && (
                  <div
                    data-studio-overlay="true"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute -top-8 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-[#0D0E12]/95 border border-[#8B5CF6]/70 shadow-lg text-[10px] text-white whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => onUpdateStickerTransform(st.id, { scale: Math.max(0.4, Number((st.scale - 0.15).toFixed(2))) })}
                      className="px-1 hover:text-[#6EE7B7] cursor-pointer font-bold"
                      aria-label="Scale down"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateStickerTransform(st.id, { scale: Math.min(2.6, Number((st.scale + 0.15).toFixed(2))) })}
                      className="px-1 hover:text-[#6EE7B7] cursor-pointer font-bold"
                      aria-label="Scale up"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateStickerTransform(st.id, { rotation: (st.rotation + 15) % 360 })}
                      className="px-1 hover:text-[#F5C451] cursor-pointer"
                      aria-label="Rotate sticker"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}

        {/* Text Layers with Animated Entrance Motion */}
        {!coverPreviewMode &&
          visibleTextLayers.map((layer) => {
            const isSelected = selectedTextId === layer.id;
            const styleProps = buildTextLayerStyleProps(layer);
            const anim = computeTextAnimationStyle(
              layer.animation,
              Math.max(0, currentTime - layer.startTime),
              reducedMotion
            );
            const bgClasses =
              layer.bgStyle === 'pill'
                ? 'px-3 py-1 rounded-xl bg-[#0B1121]/84 backdrop-blur-md border border-white/20 shadow-lg'
                : layer.bgStyle === 'card'
                ? 'px-3.5 py-2 rounded-xl bg-[#0F172A] border border-white/20 shadow-xl'
                : layer.bgStyle === 'outline'
                ? 'px-2.5 py-1 rounded-lg border-2 border-white/75 bg-[#070B16]/35'
                : '';

            return (
              <div
                key={layer.id}
                data-studio-overlay="true"
                onPointerDown={(e) => {
                  onSelectTextLayer?.(layer.id);
                  if (onMoveTextLayer) {
                    startDragOnStage(e, (x, y) => onMoveTextLayer(layer.id, x, y));
                  }
                }}
                style={{
                  left: `${layer.posX}%`,
                  top: `${layer.posY}%`,
                  color: layer.color,
                  fontSize: `${layer.fontSize}px`,
                  opacity: Number((styleProps.opacity * anim.opacityFactor).toFixed(3)),
                  textAlign: styleProps.textAlign,
                  textShadow: styleProps.textShadow,
                  letterSpacing: styleProps.letterSpacing,
                  textTransform: styleProps.textTransform,
                  transform: `translate(-50%, calc(-50% + ${anim.translateYpx}px)) scale(${anim.scale}) rotate(${styleProps.rotation}deg)`,
                }}
                className={`absolute z-25 max-w-[85%] leading-tight cursor-grab active:cursor-grabbing touch-none ${getTextFontClass(
                  layer.fontStyle
                )} ${bgClasses} ${isSelected ? 'ring-2 ring-[#6EE7B7]' : ''}`}
              >
                {layer.text}
                {isSelected && onUpdateTextTransform && (
                  <div
                    data-studio-overlay="true"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute -top-8 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-[#0D0E12]/95 border border-[#6EE7B7]/70 shadow-lg text-[10px] text-white whitespace-nowrap font-sans normal-case tracking-normal"
                  >
                    <button
                      type="button"
                      onClick={() => onUpdateTextTransform(layer.id, { fontSize: Math.max(12, layer.fontSize - 2) })}
                      className="px-1 hover:text-[#6EE7B7] cursor-pointer font-bold"
                      aria-label="Decrease text size"
                    >
                      A−
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateTextTransform(layer.id, { fontSize: Math.min(48, layer.fontSize + 2) })}
                      className="px-1 hover:text-[#6EE7B7] cursor-pointer font-bold"
                      aria-label="Increase text size"
                    >
                      A+
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateTextTransform(layer.id, { rotation: ((layer.rotation ?? 0) + 15) % 360 })}
                      className="px-1 hover:text-[#F5C451] cursor-pointer"
                      aria-label="Rotate text"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}

        {/* Interactive Poll Preview Overlay */}
        {!coverPreviewMode && pollConfig?.enabled && (
          <ClipPollOverlay
            currentTime={currentTime}
            previewConfig={pollConfig}
            draggable={Boolean(onMovePoll)}
            onDragPosition={onMovePoll}
          />
        )}

        {/* Center Play/Pause Tap Target (Timeline Mode) */}
        {!coverPreviewMode && (
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? t.studio.pauseBtn : t.studio.playBtn}
            className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer group focus:outline-none"
          >
            <span
              className={`w-13 h-13 rounded-full bg-[#070B16]/60 group-hover:bg-[#070B16]/80 backdrop-blur-md border border-white/25 flex items-center justify-center text-white transition-all duration-150 ${
                isPlaying ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
              }`}
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </span>
          </button>
        )}

        {/* Safe-zone guide for TikTok / Reels / Shorts */}
        {!coverPreviewMode && showSafeGrid && subtitleConfig && subtitleConfig.safeMargin !== 'none' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 top-[10%] bottom-[16%] z-[15] border border-dashed border-[#20D6C7]/45 rounded-xl"
          >
            <span className="absolute -top-4 right-1 text-[9px] font-mono-tabular uppercase text-[#20D6C7]/80">
              {subtitleConfig.safeMargin} safe
            </span>
          </div>
        )}

        {/* Pro AI Subtitles Overlay (draggable X/Y, word-by-word karaoke, 15 animations) */}
        {!coverPreviewMode && activeProCue && subtitleConfig && (() => {
          const elapsed = Math.max(0, currentTime - activeProCue.startTime);
          const remaining = Math.max(0, activeProCue.endTime - currentTime);
          const motion = computeSubtitleAnimMotion(
            subtitleConfig.animationId,
            elapsed,
            remaining,
            subtitleConfig.animDuration,
            subtitleConfig.animIntensity,
            subtitleConfig.animSpeed
          );
          const isKaraoke =
            subtitleConfig.animationId === 'karaoke' ||
            subtitleConfig.animationId === 'word-highlight' ||
            subtitleConfig.displayMode === 'tiktok-dynamic' ||
            subtitleConfig.displayMode === 'word-by-word';
          const ov = activeProCue.styleOverride;
          const effBgOpacity = ov?.bgOpacity ?? subtitleConfig.bgOpacity;
          const bgHex = ov?.bgColor || subtitleConfig.bgColor || '#09090D';
          const bgAlpha = Math.round(Math.max(0, Math.min(1, effBgOpacity)) * 255)
            .toString(16)
            .padStart(2, '0');
          const resolvedBg = effBgOpacity > 0 ? `${bgHex}${bgAlpha}` : 'transparent';
          const effTextColor = ov?.textColor || subtitleConfig.textColor;
          const effHighlightColor = ov?.highlightColor || subtitleConfig.highlightColor;
          const effBold = ov?.bold ?? subtitleConfig.bold;
          const effUppercase = ov?.uppercase ?? subtitleConfig.uppercase;
          const maxCharsReveal =
            subtitleConfig.animationId === 'typewriter'
              ? Math.max(1, Math.round(activeProCue.text.length * motion.revealRatio))
              : Infinity;
          let runningChars = 0;

          return (
            <div
              onPointerDown={
                onMoveSubtitles
                  ? (e) => startDragOnStage(e, onMoveSubtitles)
                  : undefined
              }
              style={{
                left: `${subtitleConfig.posX}%`,
                top: `${subtitleConfig.posY}%`,
                transform: `translate(-50%, -50%) translate(${motion.translateX}px, ${motion.translateY}px) scale(${motion.scale}) rotate(${subtitleConfig.rotation}deg)`,
                opacity: subtitleConfig.opacity * motion.opacity,
                maxWidth: '88%',
                textAlign: subtitleConfig.textAlign,
              }}
              className={`absolute z-30 select-none ${
                onMoveSubtitles ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
              }`}
            >
              {subtitleConfig.showSpeakers && activeProCue.speaker && (
                <div className="mb-1 flex justify-center">
                  <span className="px-2 py-0.5 rounded-full bg-[#8B5CF6]/85 text-[9px] font-bold uppercase tracking-wider text-white shadow">
                    {activeProCue.speaker}
                  </span>
                </div>
              )}
              <div
                style={{
                  backgroundColor: resolvedBg,
                  borderRadius: `${subtitleConfig.bgRadius}px`,
                  padding: `${subtitleConfig.paddingY}px ${subtitleConfig.paddingX}px`,
                  backdropFilter:
                    effBgOpacity > 0.15 && effBgOpacity < 0.92
                      ? 'blur(8px)'
                      : undefined,
                }}
              >
                <p
                  dir={isRtlSubtitleLanguage(activeProCue.language) ? 'rtl' : 'ltr'}
                  style={{
                    fontFamily: resolveFontCssFamily(subtitleConfig.fontFamily),
                    fontSize: `${Math.max(11, Math.min(40, subtitleConfig.fontSize))}px`,
                    fontWeight: effBold ? 800 : 500,
                    fontStyle: subtitleConfig.italic ? 'italic' : 'normal',
                    textDecoration: subtitleConfig.underline ? 'underline' : 'none',
                    textTransform: effUppercase ? 'uppercase' : 'none',
                    color: effTextColor,
                    letterSpacing: `${subtitleConfig.letterSpacing}px`,
                    lineHeight: subtitleConfig.lineHeight,
                    WebkitTextStroke:
                      subtitleConfig.outlineWidth > 0
                        ? `${subtitleConfig.outlineWidth}px ${subtitleConfig.outlineColor}`
                        : undefined,
                    paintOrder: 'stroke fill',
                    textShadow:
                      subtitleConfig.shadowBlur > 0 || motion.glowBoost > 0
                        ? `0 2px ${subtitleConfig.shadowBlur + motion.glowBoost * 18}px ${
                            motion.glowBoost > 0 ? effHighlightColor : subtitleConfig.shadowColor
                          }`
                        : undefined,
                  }}
                  className="leading-snug break-words"
                >
                  {(activeProCue.words.length > 0
                    ? activeProCue.words
                    : [
                        {
                          id: activeProCue.id,
                          text: activeProCue.text,
                          startTime: activeProCue.startTime,
                          endTime: activeProCue.endTime,
                        },
                      ]
                  ).map((word, wIdx) => {
                    const startChar = runningChars;
                    runningChars += word.text.length + 1;
                    if (startChar >= maxCharsReveal) return null;
                    const visibleText =
                      runningChars > maxCharsReveal
                        ? word.text.slice(0, Math.max(1, maxCharsReveal - startChar))
                        : word.text;
                    const isActiveWord =
                      isKaraoke &&
                      currentTime >= word.startTime &&
                      currentTime <= word.endTime + 0.05;
                    const isSpokenWord =
                      subtitleConfig.animationId === 'karaoke' &&
                      currentTime > word.endTime + 0.05;
                    const wordDur = Math.max(0.08, word.endTime - word.startTime);
                    const rawFill = isActiveWord
                      ? Math.min(1, Math.max(0, (currentTime - word.startTime) / wordDur))
                      : isSpokenWord
                      ? 1
                      : 0;
                    const fillPct = Math.round(rawFill * 100);
                    const isKaraokeFill =
                      subtitleConfig.animationId === 'karaoke' && isActiveWord && !word.customColor;
                    const isWordHighlightPill =
                      isActiveWord && subtitleConfig.animationId === 'word-highlight';
                    const isWordHighlight =
                      Boolean(word.highlight) || isSpokenWord || (isActiveWord && !isKaraokeFill);
                    const wColor =
                      word.customColor ||
                      (isWordHighlight
                        ? subtitleConfig.highlightColor
                        : subtitleConfig.textColor);
                    const transitionMs = Math.round(
                      Math.max(40, Math.min(600, (subtitleConfig.wordTransitionDuration ?? 0.18) * 1000))
                    );
                    return (
                      <span
                        key={word.id || wIdx}
                        style={{
                          color: isKaraokeFill ? 'transparent' : wColor,
                          backgroundImage: isKaraokeFill
                            ? `linear-gradient(90deg, ${subtitleConfig.highlightColor} ${fillPct}%, ${subtitleConfig.textColor} ${fillPct}%)`
                            : undefined,
                          WebkitBackgroundClip: isKaraokeFill ? 'text' : undefined,
                          backgroundClip: isKaraokeFill ? 'text' : undefined,
                          backgroundColor:
                            word.customBg ||
                            (isWordHighlightPill
                              ? `${subtitleConfig.highlightColor}36`
                              : undefined),
                          boxShadow: isWordHighlightPill
                            ? `0 0 12px ${subtitleConfig.highlightColor}55`
                            : undefined,
                          borderRadius: isWordHighlightPill ? '7px' : undefined,
                          padding: isWordHighlightPill ? '1px 4px' : undefined,
                          fontWeight: word.bold ? 900 : undefined,
                          fontStyle: word.italic ? 'italic' : undefined,
                          textDecoration: word.underline ? 'underline' : undefined,
                          transform: isActiveWord
                            ? `scale(${subtitleConfig.activeWordScale})`
                            : 'scale(1)',
                          display: 'inline-block',
                          transition: `transform ${transitionMs}ms ease, color ${transitionMs}ms ease, background-color ${transitionMs}ms ease`,
                          marginRight: '0.26em',
                        }}
                      >
                        {visibleText}
                      </span>
                    );
                  })}
                </p>
              </div>
            </div>
          );
        })()}

        {/* Bottom Legacy Captions (only when no Pro cues active) & Music Attribution */}
        {!coverPreviewMode && ((!activeProCue && !subtitleCues?.length && activeCaption) || musicAttribution?.title) && (
          <div className="pointer-events-none absolute bottom-3 inset-x-3 z-20 space-y-2">
            {!activeProCue && !subtitleCues?.length && activeCaption && (
              <div
                className={`px-3 py-1.5 rounded-xl text-center shadow-lg ${
                  captionStyle === 'highlight'
                    ? 'bg-gradient-to-r from-[#6D4AFF]/90 to-[#0D9488]/90 border border-white/25'
                    : captionStyle === 'neon'
                    ? 'bg-[#050811]/85 border border-[#2EE6C5]/70 shadow-[0_0_16px_rgba(46,230,197,0.4)]'
                    : captionStyle === 'bold-box'
                    ? 'bg-white text-[#080C17] border border-black/15'
                    : captionStyle === 'minimal'
                    ? 'bg-transparent border-0 shadow-none'
                    : 'bg-[#050811]/86 backdrop-blur-md border border-white/15'
                }`}
              >
                <p
                  className={`text-xs leading-snug ${
                    captionStyle === 'bold-box'
                      ? 'font-display font-bold text-[#080C17]'
                      : captionStyle === 'highlight'
                      ? 'font-display font-bold text-white'
                      : captionStyle === 'neon'
                      ? 'font-display font-semibold text-[#2EE6C5]'
                      : captionStyle === 'minimal'
                      ? 'font-semibold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]'
                      : 'font-medium text-white'
                  }`}
                >
                  {activeCaption}
                </p>
              </div>
            )}
            {musicAttribution?.title && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#080C17]/80 backdrop-blur-md border border-white/15 text-[11px] text-[#B8A9FF] max-w-full">
                <Music2 className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {musicAttribution.title} · {musicAttribution.artist}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Stage Precision Micro-Transport Deck */}
      <div className="w-full max-w-[350px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)]">
        <div className="flex items-center gap-1">
          {onStepTime && (
            <button
              type="button"
              onClick={() => onStepTime(-0.5)}
              title="-0.5s"
              aria-label="-0.5s"
              className="h-8 px-2 rounded-lg text-[11px] font-mono-tabular text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] inline-flex items-center gap-0.5 cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>0.5s</span>
            </button>
          )}
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? t.studio.pauseBtn : t.studio.playBtn}
            className="h-8 px-2.5 rounded-lg bg-[var(--vs-accent)] text-white inline-flex items-center gap-1 text-xs font-semibold hover:opacity-92 cursor-pointer transition-opacity"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? t.studio.pauseBtn : t.studio.playBtn}</span>
          </button>
          {onStepTime && (
            <button
              type="button"
              onClick={() => onStepTime(0.5)}
              title="+0.5s"
              aria-label="+0.5s"
              className="h-8 px-2 rounded-lg text-[11px] font-mono-tabular text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] inline-flex items-center gap-0.5 cursor-pointer transition-colors"
            >
              <span>0.5s</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {onToggleMutePreview && (
            <button
              type="button"
              onClick={onToggleMutePreview}
              aria-label={isMutedPreview ? t.studio.unmutePreviewLabel || 'Unmute' : t.studio.mutePreviewLabel || 'Mute'}
              title={isMutedPreview ? t.studio.unmutePreviewLabel || 'Unmute' : t.studio.mutePreviewLabel || 'Mute'}
              className={`w-8 h-8 rounded-lg inline-flex items-center justify-center border transition-colors cursor-pointer ${
                isMutedPreview
                  ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                  : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
              }`}
            >
              {isMutedPreview ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          )}
          {onToggleLoop && (
            <button
              type="button"
              onClick={onToggleLoop}
              aria-label={t.studio.loopPreviewLabel || 'Loop'}
              title={t.studio.loopPreviewLabel || 'Loop'}
              className={`w-8 h-8 rounded-lg inline-flex items-center justify-center border transition-colors cursor-pointer ${
                isLooping
                  ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] border-[var(--vs-accent)]/40'
                  : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-muted)] border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const el = stageRef.current;
              if (!el) return;
              if (document.fullscreenElement) {
                void document.exitFullscreen().catch(() => {});
              } else if (typeof el.requestFullscreen === 'function') {
                void el.requestFullscreen().catch(() => {});
              }
            }}
            aria-label="Pełny ekran"
            title="Pełny ekran"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center border bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-white transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
