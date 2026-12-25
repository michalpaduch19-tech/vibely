import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  Captions,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  Lock,
  Magnet,
  Music2,
  Pause,
  Play,
  Repeat,
  Scissors,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import {
  StudioMusicAttribution,
  StudioPollConfig,
  StudioStickerLayer,
  StudioTextLayer,
} from '../../types/vibe';
import {
  formatStudioTime,
  parseCaptionCuesWithLineIndex,
  TimelineSlot,
} from '../../utils/studio';
import {
  buildWordsForCue,
  mergeSubtitleCues,
  ProSubtitleCue,
  splitSubtitleCueAtMidpoint,
} from '../../data/studioSubtitlesPro';
import { STUDIO_SYNTH_TRACKS } from '../../utils/studioAudio';
import { StudioPremiumFeatureId } from '../../data/studioSubscription';
import {
  ClipGroup,
  generateDeterministicWaveformBars,
  STUDIO_MAX_DURATION_SEC,
  STUDIO_MAX_SEGMENTS,
  STUDIO_TRACK_DEFINITIONS,
  StudioTrackId,
  TimelineMarker,
  TrackControlMap,
} from '../../utils/studioProTimeline';

interface StudioTimelineProps {
  slots: TimelineSlot[];
  totalDuration: number;
  currentTime: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  selectedSegmentId: string | null;
  onSelectSegment: (segmentId: string, startAt: number) => void;
  textLayers: StudioTextLayer[];
  selectedTextId: string | null;
  onSelectTextLayer: (id: string, startTime: number) => void;
  stickerLayers: StudioStickerLayer[];
  selectedStickerId: string | null;
  onSelectStickerLayer: (id: string, startTime: number) => void;
  pollConfig: StudioPollConfig;
  onFocusPollTab: () => void;
  musicAttribution?: StudioMusicAttribution;
  captionsText?: string;
  subtitleCues?: ProSubtitleCue[];
  onChangeSubtitleCues?: (next: ProSubtitleCue[]) => void;
  onFocusMusicTab?: () => void;
  onFocusCaptionsTab?: () => void;
  onFocusEffectsTab?: () => void;
  onFocusVolumeTab?: () => void;
  onFocusStickersTab?: () => void;
  activeEffectLabel?: string;
  originalAudioVolume?: number;
  isMutedPreview?: boolean;
  onToggleMutePreview?: () => void;
  isLooping?: boolean;
  onToggleLoop?: () => void;
  onSplitSelectedSegment?: () => void;
  onDuplicateSelectedSegment?: () => void;
  onDeleteSelectedItem?: () => void;
  canSplitSelectedSegment?: boolean;
  hasSelectedSegment?: boolean;
  hasSelectedItem?: boolean;
  // Pro Timeline Extensions
  isPremium?: boolean;
  trackControls?: TrackControlMap;
  onToggleTrackLock?: (trackId: StudioTrackId) => void;
  onToggleTrackHidden?: (trackId: StudioTrackId) => void;
  magneticSnap?: boolean;
  onToggleMagneticSnap?: () => void;
  markers?: TimelineMarker[];
  onAddMarkerAtPlayhead?: () => void;
  groups?: ClipGroup[];
  extraTracksExpanded?: boolean;
  onToggleExtraTracks?: () => void;
  onOpenPremiumPreview?: (featureId: StudioPremiumFeatureId) => void;
  onMoveSegmentByDelta?: (segmentId: string, delta: -1 | 1) => void;
  proToolsSlot?: React.ReactNode;
}

export function StudioTimeline({
  slots,
  totalDuration,
  currentTime,
  isPlaying,
  onTogglePlay,
  onSeek,
  selectedSegmentId,
  onSelectSegment,
  textLayers,
  selectedTextId,
  onSelectTextLayer,
  stickerLayers,
  selectedStickerId,
  onSelectStickerLayer,
  pollConfig,
  onFocusPollTab,
  musicAttribution,
  captionsText,
  subtitleCues,
  onChangeSubtitleCues,
  onFocusMusicTab,
  onFocusCaptionsTab,
  onFocusEffectsTab,
  onFocusVolumeTab,
  onFocusStickersTab,
  activeEffectLabel,
  originalAudioVolume = 1,
  isMutedPreview = false,
  onToggleMutePreview,
  isLooping = true,
  onToggleLoop,
  onSplitSelectedSegment,
  onDuplicateSelectedSegment,
  onDeleteSelectedItem,
  canSplitSelectedSegment = false,
  hasSelectedSegment = false,
  hasSelectedItem = false,
  isPremium = false,
  trackControls = {},
  onToggleTrackLock,
  onToggleTrackHidden,
  magneticSnap = true,
  onToggleMagneticSnap,
  markers = [],
  onAddMarkerAtPlayhead,
  groups = [],
  extraTracksExpanded = false,
  onToggleExtraTracks,
  onOpenPremiumPreview,
  onMoveSegmentByDelta,
  proToolsSlot,
}: StudioTimelineProps) {
  const { language, t } = useLanguage();
  const isPl = language === 'pl';
  const [zoomFactor, setZoomFactor] = useState<1 | 2 | 4 | 8>(1);
  const [selectedCueId, setSelectedCueId] = useState<string | null>(null);
  const trackContainerRef = useRef<HTMLDivElement | null>(null);
  const captionTrackRef = useRef<HTMLDivElement | null>(null);

  const safeDuration = Math.max(1, totalDuration);
  const playheadPct = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));

  const videoSlots = useMemo(() => slots.filter((s) => s.segment.kind === 'video'), [slots]);
  const photoSlots = useMemo(() => slots.filter((s) => s.segment.kind === 'image'), [slots]);

  const parsedCues = useMemo(
    () => parseCaptionCuesWithLineIndex(captionsText || ''),
    [captionsText]
  );

  const sortedProCues = useMemo(
    () => (subtitleCues ? [...subtitleCues].sort((a, b) => a.startTime - b.startTime) : []),
    [subtitleCues]
  );

  const selectedProCue = useMemo(
    () => sortedProCues.find((c) => c.id === selectedCueId) || null,
    [sortedProCues, selectedCueId]
  );

  const activeBpm = useMemo(() => {
    if (!musicAttribution?.trackId) return 0;
    const preset = STUDIO_SYNTH_TRACKS.find((tr) => tr.id === musicAttribution.trackId);
    return preset?.bpm ?? 0;
  }, [musicAttribution?.trackId]);

  const beatMarkersSec = useMemo(() => {
    if (!activeBpm || activeBpm <= 0) return [] as number[];
    const beatInterval = 60 / activeBpm;
    const out: number[] = [];
    for (let tSec = beatInterval; tSec < safeDuration; tSec += beatInterval) {
      out.push(Number(tSec.toFixed(2)));
      if (out.length >= 160) break;
    }
    return out;
  }, [activeBpm, safeDuration]);

  // Snap target calculator (clip edges + markers + beats)
  const applyMagneticSnap = (rawSec: number): number => {
    if (!magneticSnap) return rawSec;
    const threshold = Math.max(0.12, safeDuration * 0.015 / zoomFactor);
    const targets: number[] = [0, safeDuration];
    for (const s of slots) {
      targets.push(s.startAt, s.startAt + s.effectiveDuration);
    }
    for (const m of markers) targets.push(m.time);
    for (const b of beatMarkersSec) targets.push(b);

    let closest = rawSec;
    let bestDiff = threshold;
    for (const target of targets) {
      const d = Math.abs(rawSec - target);
      if (d < bestDiff) {
        bestDiff = d;
        closest = target;
      }
    }
    return Number(closest.toFixed(2));
  };

  const getGroupColor = (itemId: string): string | null => {
    const grp = groups.find((g) => g.memberIds.includes(itemId));
    return grp?.color ?? null;
  };

  const isTrackLocked = (id: StudioTrackId) => Boolean(trackControls[id]?.locked);
  const isTrackHidden = (id: StudioTrackId) => Boolean(trackControls[id]?.hidden);

  const musicBars = useMemo(
    () =>
      generateDeterministicWaveformBars(
        musicAttribution?.trackId || musicAttribution?.title || 'vibely_music',
        72
      ),
    [musicAttribution?.trackId, musicAttribution?.title]
  );

  const audioBars = useMemo(
    () =>
      generateDeterministicWaveformBars(
        slots.map((s) => s.segment.id).join('_') || 'orig_audio',
        64
      ),
    [slots]
  );

  const startDragCueBlock = (
    e: React.PointerEvent,
    cue: ProSubtitleCue,
    edge: 'move' | 'left' | 'right'
  ) => {
    if (isTrackLocked('captions') || !onChangeSubtitleCues || !captionTrackRef.current || !subtitleCues) return;
    e.stopPropagation();
    setSelectedCueId(cue.id);
    const rect = captionTrackRef.current.getBoundingClientRect();
    const startX = e.clientX;
    const origStart = cue.startTime;
    const origEnd = cue.endTime;
    const dur = Math.max(0.3, origEnd - origStart);

    const onMove = (ev: PointerEvent) => {
      const deltaSec = ((ev.clientX - startX) / Math.max(1, rect.width)) * safeDuration;
      let nextStart = origStart;
      let nextEnd = origEnd;
      if (edge === 'move') {
        const raw = Math.max(0, Math.min(safeDuration - 0.3, origStart + deltaSec));
        nextStart = applyMagneticSnap(raw);
        nextEnd = nextStart + dur;
      } else if (edge === 'left') {
        nextStart = Math.max(0, Math.min(origEnd - 0.3, applyMagneticSnap(origStart + deltaSec)));
      } else {
        nextEnd = Math.max(origStart + 0.3, Math.min(safeDuration + 2, applyMagneticSnap(origEnd + deltaSec)));
      }
      onChangeSubtitleCues(
        subtitleCues.map((item) =>
          item.id === cue.id
            ? {
                ...item,
                startTime: Number(nextStart.toFixed(2)),
                endTime: Number(nextEnd.toFixed(2)),
                words: buildWordsForCue(item.id, item.text, nextStart, nextEnd, item.words),
              }
            : item
        )
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const rulerTicks = useMemo(() => {
    const step =
      safeDuration <= 15
        ? 1
        : safeDuration <= 40
        ? 2
        : safeDuration <= 90
        ? 5
        : safeDuration <= 180
        ? 15
        : 30;
    const ticks: number[] = [];
    for (let s = 0; s <= Math.ceil(safeDuration); s += step) {
      if (s <= safeDuration + 0.01) ticks.push(s);
    }
    return ticks;
  }, [safeDuration]);

  const scrubFromPointerEvent = (clientX: number) => {
    const el = trackContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    onSeek(applyMagneticSnap(Number((ratio * safeDuration).toFixed(2))));
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    scrubFromPointerEvent(e.clientX);
    const onMove = (ev: PointerEvent) => scrubFromPointerEvent(ev.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const fadeInPct = musicAttribution?.title
    ? Math.min(40, ((musicAttribution.fadeInSeconds ?? 0) / safeDuration) * 100)
    : 0;
  const fadeOutPct = musicAttribution?.title
    ? Math.min(40, ((musicAttribution.fadeOutSeconds ?? 0) / safeDuration) * 100)
    : 0;

  const handleSnapToNearestBeat = () => {
    if (beatMarkersSec.length === 0) return;
    const candidates = [0, ...beatMarkersSec, safeDuration];
    let nearest = candidates[0];
    let minDiff = Math.abs(currentTime - nearest);
    for (const c of candidates) {
      const diff = Math.abs(currentTime - c);
      if (diff < minDiff) {
        minDiff = diff;
        nearest = c;
      }
    }
    onSeek(nearest);
  };

  const renderTrackHeader = (
    trackId: StudioTrackId,
    icon: React.ReactNode,
    label: string,
    extra?: React.ReactNode
  ) => {
    const locked = isTrackLocked(trackId);
    const hidden = isTrackHidden(trackId);
    const def = STUDIO_TRACK_DEFINITIONS.find((d) => d.id === trackId);
    return (
      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-[#9AA2B2]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono-tabular text-[9px] text-[#6B7280]">{def?.index ?? ''}</span>
          {icon}
          <span className={`truncate ${hidden ? 'line-through opacity-50' : ''}`}>{label}</span>
          {def?.tier === 'pro' && <Crown className="w-3 h-3 text-[#F5C451] shrink-0" />}
          {extra}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onToggleTrackLock && (
            <button
              type="button"
              onClick={() => onToggleTrackLock(trackId)}
              title={locked ? (isPl ? 'Odblokuj ścieżkę' : 'Unlock track') : isPl ? 'Zablokuj ścieżkę' : 'Lock track'}
              aria-label={locked ? 'Unlock track' : 'Lock track'}
              className={`w-5 h-5 rounded inline-flex items-center justify-center cursor-pointer transition-colors ${
                locked ? 'text-[#F5C451] bg-[#F5C451]/15' : 'text-[#6B7280] hover:text-white'
              }`}
            >
              {locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
            </button>
          )}
          {onToggleTrackHidden && (
            <button
              type="button"
              onClick={() => onToggleTrackHidden(trackId)}
              title={hidden ? (isPl ? 'Pokaż ścieżkę' : 'Show track') : isPl ? 'Ukryj ścieżkę' : 'Hide track'}
              aria-label={hidden ? 'Show track' : 'Hide track'}
              className={`w-5 h-5 rounded inline-flex items-center justify-center cursor-pointer transition-colors ${
                hidden ? 'text-rose-400 bg-rose-500/15' : 'text-[#6B7280] hover:text-white'
              }`}
            >
              {hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            </button>
          )}
        </div>
      </div>
    );
  };

  const extraTracks = STUDIO_TRACK_DEFINITIONS.filter((d) => d.tier === 'pro');
  const activeTrackCount = isPremium ? 12 : 7;

  return (
    <div className="rounded-[18px] border border-[#262A36] bg-[#14161C] p-3 space-y-2.5">
      {/* Top NLE Precision Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? t.studio.pauseBtn : t.studio.playBtn}
            className="w-9 h-9 rounded-xl bg-[#8B5CF6] text-white inline-flex items-center justify-center hover:bg-[#7C3AED] transition-colors cursor-pointer shrink-0"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <div className="px-2.5 py-1 rounded-lg bg-[#0D0E12] border border-[#262A36] font-mono-tabular tabular-nums text-xs text-[#F4F5F8]">
            <span className="text-[#6EE7B7] font-semibold">{formatStudioTime(currentTime, true)}</span>
            <span className="text-[#9AA2B2]"> / {formatStudioTime(totalDuration, true)}</span>
          </div>

          <span className="hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0D0E12] border border-[#262A36] text-[10px] font-mono-tabular text-[#9AA2B2]">
            <Layers className="w-3 h-3 text-[#A78BFA]" />
            <span>{activeTrackCount} {isPl ? 'ścieżek' : 'tracks'}</span>
            <span className="text-[#4B5563]">·</span>
            <span>{slots.length}/{STUDIO_MAX_SEGMENTS}</span>
            <span className="text-[#4B5563]">·</span>
            <span>{formatStudioTime(STUDIO_MAX_DURATION_SEC)} max</span>
          </span>
        </div>

        {/* Inline NLE Editing Tools */}
        <div className="flex flex-wrap items-center gap-1">
          {onSplitSelectedSegment && (
            <button
              type="button"
              disabled={!canSplitSelectedSegment}
              onClick={onSplitSelectedSegment}
              title={t.studio.splitSegmentBtn}
              className="h-8 px-2.5 rounded-lg border border-[#262A36] bg-[#0D0E12] hover:bg-[#1B1E26] disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-medium text-[#F4F5F8] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Scissors className="w-3.5 h-3.5 text-[#8CC8FF]" />
              <span className="hidden sm:inline">{t.studio.splitSegmentBtn}</span>
            </button>
          )}

          {onDuplicateSelectedSegment && (
            <button
              type="button"
              disabled={!hasSelectedSegment}
              onClick={onDuplicateSelectedSegment}
              title={t.studio.duplicateSegmentAria}
              aria-label={t.studio.duplicateSegmentAria}
              className="h-8 px-2 rounded-lg border border-[#262A36] bg-[#0D0E12] hover:bg-[#1B1E26] disabled:opacity-40 disabled:cursor-not-allowed text-[11px] text-[#F4F5F8] inline-flex items-center cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          )}

          {onDeleteSelectedItem && (
            <button
              type="button"
              disabled={!hasSelectedItem}
              onClick={onDeleteSelectedItem}
              title={t.common.delete}
              aria-label={t.common.delete}
              className="h-8 px-2 rounded-lg border border-[#262A36] bg-[#0D0E12] hover:border-rose-500/40 hover:text-rose-400 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] text-[#9AA2B2] inline-flex items-center cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {onToggleMagneticSnap && (
            <button
              type="button"
              onClick={onToggleMagneticSnap}
              title={isPl ? 'Magnetyczne przyciąganie' : 'Magnetic snapping'}
              aria-label={isPl ? 'Magnetyczne przyciąganie' : 'Magnetic snapping'}
              className={`h-8 px-2 rounded-lg border text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors ${
                magneticSnap
                  ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/55 text-[#C4B5FD]'
                  : 'bg-[#0D0E12] border-[#262A36] text-[#9AA2B2]'
              }`}
            >
              <Magnet className="w-3.5 h-3.5" />
            </button>
          )}

          {onAddMarkerAtPlayhead && (
            <button
              type="button"
              onClick={onAddMarkerAtPlayhead}
              title={isPl ? 'Dodaj marker tutaj' : 'Add marker at playhead'}
              aria-label={isPl ? 'Dodaj marker tutaj' : 'Add marker at playhead'}
              className="h-8 px-2 rounded-lg border border-[#262A36] bg-[#0D0E12] hover:border-[#F5C451]/60 text-[#F5C451] inline-flex items-center cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" />
            </button>
          )}

          {onToggleMutePreview && (
            <button
              type="button"
              onClick={onToggleMutePreview}
              aria-label={isMutedPreview ? 'Unmute' : 'Mute'}
              title={isMutedPreview ? 'Unmute' : 'Mute'}
              className={`h-8 px-2 rounded-lg border text-[11px] inline-flex items-center cursor-pointer ${
                isMutedPreview
                  ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                  : 'bg-[#0D0E12] border-[#262A36] text-[#9AA2B2] hover:text-white'
              }`}
            >
              {isMutedPreview ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          )}

          {onToggleLoop && (
            <button
              type="button"
              onClick={onToggleLoop}
              aria-label="Loop"
              title="Loop"
              className={`h-8 px-2 rounded-lg border text-[11px] inline-flex items-center cursor-pointer ${
                isLooping
                  ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/45 text-[#C4B5FD]'
                  : 'bg-[#0D0E12] border-[#262A36] text-[#9AA2B2] hover:text-white'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>
          )}

          {activeBpm > 0 && (
            <button
              type="button"
              onClick={handleSnapToNearestBeat}
              title={isPl ? 'Przyciągnij do najbliższego beatu' : 'Snap playhead to beat'}
              className="h-8 px-2 rounded-lg border border-[#2EE6C5]/40 bg-[#2EE6C5]/10 hover:bg-[#2EE6C5]/20 text-[11px] font-mono-tabular font-semibold text-[#2EE6C5] inline-flex items-center cursor-pointer"
            >
              {activeBpm} BPM
            </button>
          )}

          <div className="inline-flex items-center rounded-lg border border-[#262A36] bg-[#0D0E12] p-0.5">
            {[
              { delta: -0.1, label: '-0.1' },
              { delta: 0.1, label: '+0.1' },
            ].map((j) => (
              <button
                key={j.label}
                type="button"
                onClick={() =>
                  onSeek(Math.max(0, Math.min(safeDuration, Number((currentTime + j.delta).toFixed(2)))))
                }
                className="px-1.5 py-0.5 rounded text-[10px] font-mono-tabular text-[#9AA2B2] hover:text-white cursor-pointer"
                title={isPl ? 'Precyzyjne przesunięcie' : 'Fine nudge'}
              >
                {j.label}s
              </button>
            ))}
          </div>

          <div
            aria-label={t.studio.timelineZoomLabel || 'Timeline zoom'}
            className="inline-flex items-center rounded-lg border border-[#262A36] bg-[#0D0E12] p-0.5"
          >
            <ZoomIn className="w-3 h-3 text-[#9AA2B2] mx-1" />
            {([1, 2, 4, 8] as const).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoomFactor(z)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-semibold cursor-pointer transition-colors ${
                  zoomFactor === z
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-[#9AA2B2] hover:text-white'
                }`}
              >
                {z}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Pro Features Strip (Beat Sync, Scene/Silence, Smart Crop, Tracking, Groups, Copy Style, Markers, Versions, Proxy) */}
      {proToolsSlot}

      {/* Scrollable Multi-Track NLE Canvas (7 FREE + optional 5 PREMIUM = 12 Tracks) */}
      <div className="overflow-x-auto touch-pan-x overscroll-x-contain rounded-xl border border-[#262A36] bg-[#090A0D]">
        <div
          ref={trackContainerRef}
          style={{ width: `${zoomFactor * 100}%` }}
          className="relative min-w-full p-2.5 space-y-2 select-none"
        >
          {/* Global Playhead Needle */}
          <div
            aria-hidden="true"
            style={{ left: `${playheadPct}%` }}
            className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#6EE7B7] z-30 shadow-[0_0_8px_rgba(110,231,183,0.7)]"
          >
            <span className="absolute top-0 -left-[5px] w-3 h-3 rotate-45 bg-[#6EE7B7] rounded-[2px] shadow" />
          </div>

          {/* Click & Drag Second-Tick Ruler + Pinned Timeline Markers */}
          <div
            onPointerDown={handleRulerPointerDown}
            role="slider"
            aria-label={t.studio.playheadLabel}
            aria-valuemin={0}
            aria-valuemax={safeDuration}
            aria-valuenow={currentTime}
            tabIndex={0}
            className="relative h-7 border-b border-[#262A36] cursor-ew-resize flex items-end pb-1"
          >
            {rulerTicks.map((sec) => {
              const leftPct = Math.min(98, (sec / safeDuration) * 100);
              return (
                <div
                  key={sec}
                  style={{ left: `${leftPct}%` }}
                  className="absolute bottom-0 flex flex-col items-start -translate-x-1/2"
                >
                  <span className="text-[9px] font-mono-tabular tabular-nums text-[#6B7280] leading-none mb-1">
                    {formatStudioTime(sec)}
                  </span>
                  <span className="w-px h-1.5 bg-[#3A4052]" />
                </div>
              );
            })}
            {markers.map((m) => {
              const leftPct = Math.min(99, Math.max(0, (m.time / safeDuration) * 100));
              return (
                <button
                  key={m.id}
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onSeek(m.time)}
                  title={`${formatStudioTime(m.time, true)} · ${m.label}`}
                  style={{ left: `${leftPct}%`, backgroundColor: m.color }}
                  className="absolute top-0 -translate-x-1/2 w-2.5 h-2.5 rounded-sm rotate-45 border border-black/50 shadow cursor-pointer z-20"
                />
              );
            })}
          </div>

          {/* TRACK 1: VIDEO */}
          <div className={`space-y-1 ${isTrackHidden('video') ? 'opacity-40' : ''}`}>
            {renderTrackHeader(
              'video',
              <Film className="w-3 h-3 text-[#8B5CF6]" />,
              isPl ? 'Wideo' : 'Video',
              selectedSegmentId && onMoveSegmentByDelta ? (
                <span className="inline-flex items-center gap-0.5 normal-case ml-1">
                  <button
                    type="button"
                    disabled={isTrackLocked('video')}
                    onClick={() => onMoveSegmentByDelta(selectedSegmentId, -1)}
                    className="px-1 rounded bg-[#1B1E26] border border-[#262A36] text-[9px] text-[#C7CDD8] hover:text-white cursor-pointer disabled:opacity-40"
                    title={isPl ? 'Przesuń klip w lewo' : 'Move clip left'}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    disabled={isTrackLocked('video')}
                    onClick={() => onMoveSegmentByDelta(selectedSegmentId, 1)}
                    className="px-1 rounded bg-[#1B1E26] border border-[#262A36] text-[9px] text-[#C7CDD8] hover:text-white cursor-pointer disabled:opacity-40"
                    title={isPl ? 'Przesuń klip w prawo' : 'Move clip right'}
                  >
                    →
                  </button>
                </span>
              ) : undefined
            )}
            <div className="relative flex items-stretch gap-1 h-12 w-full rounded-lg bg-[#0D0E12] border border-[#262A36] p-1 overflow-hidden">
              {videoSlots.length === 0 ? (
                <div className="w-full flex items-center justify-center text-[10px] text-[#6B7280]">
                  {isPl ? 'Brak klipów wideo — zaimportuj plik MP4, MOV lub WebM' : 'No video clips yet'}
                </div>
              ) : (
                slots.map((slot, i) => {
                  if (slot.segment.kind !== 'video') {
                    const widthPct = Math.max(4, (slot.effectiveDuration / safeDuration) * 100);
                    return <div key={`gap_v_${slot.segment.id}`} style={{ width: `${widthPct}%` }} className="shrink-0 opacity-20 border border-dashed border-[#262A36] rounded" />;
                  }
                  const widthPct = Math.max(10, (slot.effectiveDuration / safeDuration) * 100);
                  const isSelected = selectedSegmentId === slot.segment.id;
                  const grpColor = getGroupColor(slot.segment.id);
                  const hasTransition = i > 0 && slot.segment.transition && slot.segment.transition !== 'cut';
                  return (
                    <button
                      key={slot.segment.id}
                      type="button"
                      disabled={isTrackLocked('video')}
                      onClick={() => onSelectSegment(slot.segment.id, slot.startAt)}
                      style={{ width: `${widthPct}%` }}
                      className={`relative rounded-md px-2 py-1 text-left overflow-hidden border transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-60 ${
                        isSelected
                          ? 'border-[#8B5CF6] ring-1 ring-[#8B5CF6]/60 bg-[#8B5CF6]/30'
                          : 'border-white/15 hover:border-white/35 bg-[#8B5CF6]/16'
                      }`}
                    >
                      {/* Thumbnail frame strip for video */}
                      <div className="w-7 h-7 rounded bg-black/50 border border-white/15 shrink-0 flex items-center justify-center overflow-hidden">
                        <Film className="w-3.5 h-3.5 text-[#C4B5FD]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-semibold text-white truncate flex items-center gap-1">
                          {grpColor && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: grpColor }} />}
                          <span>#{slot.index + 1} · {slot.effectiveDuration}s</span>
                        </p>
                        {hasTransition && (
                          <p className="text-[9px] text-[#6EE7B7] truncate">
                            {t.studio.transitions[slot.segment.transition!]}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* TRACK 2: PHOTOS */}
          <div className={`space-y-1 ${isTrackHidden('photos') ? 'opacity-40' : ''}`}>
            {renderTrackHeader('photos', <ImageIcon className="w-3 h-3 text-[#38BDF8]" />, isPl ? 'Zdjęcia' : 'Photos')}
            <div className="relative flex items-stretch gap-1 h-10 w-full rounded-lg bg-[#0D0E12] border border-[#262A36] p-1 overflow-hidden">
              {photoSlots.length === 0 ? (
                <div className="w-full flex items-center justify-center text-[10px] text-[#6B7280]">
                  {isPl ? 'Ścieżka zdjęć (JPG, PNG, WebP)' : 'Photos track (JPG, PNG, WebP)'}
                </div>
              ) : (
                slots.map((slot) => {
                  if (slot.segment.kind !== 'image') {
                    const widthPct = Math.max(4, (slot.effectiveDuration / safeDuration) * 100);
                    return <div key={`gap_p_${slot.segment.id}`} style={{ width: `${widthPct}%` }} className="shrink-0 opacity-20 border border-dashed border-[#262A36] rounded" />;
                  }
                  const widthPct = Math.max(10, (slot.effectiveDuration / safeDuration) * 100);
                  const isSelected = selectedSegmentId === slot.segment.id;
                  const grpColor = getGroupColor(slot.segment.id);
                  return (
                    <button
                      key={slot.segment.id}
                      type="button"
                      disabled={isTrackLocked('photos')}
                      onClick={() => onSelectSegment(slot.segment.id, slot.startAt)}
                      style={{ width: `${widthPct}%` }}
                      className={`relative rounded-md px-1.5 py-0.5 text-left overflow-hidden border transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-60 ${
                        isSelected
                          ? 'border-[#38BDF8] ring-1 ring-[#38BDF8]/60 bg-[#38BDF8]/25'
                          : 'border-white/15 hover:border-white/35 bg-[#38BDF8]/12'
                      }`}
                    >
                      {slot.segment.url && (
                        <img
                          src={slot.segment.url}
                          alt=""
                          aria-hidden="true"
                          className="w-6 h-6 rounded object-cover shrink-0 border border-white/15"
                        />
                      )}
                      <span className="text-[10px] font-semibold text-white truncate flex items-center gap-1">
                        {grpColor && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: grpColor }} />}
                        <span>#{slot.index + 1} · {slot.effectiveDuration}s</span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* TRACK 3: TEXT */}
          <div className={`space-y-1 ${isTrackHidden('text') ? 'opacity-40' : ''}`}>
            {renderTrackHeader('text', <Type className="w-3 h-3 text-[#C4B5FD]" />, isPl ? 'Tekst' : 'Text')}
            <div className="relative h-7 rounded-lg bg-[#0D0E12] border border-[#262A36] overflow-hidden">
              {textLayers.length === 0 && (
                <span className="absolute inset-0 flex items-center justify-center text-[10px] text-[#6B7280]">
                  {isPl ? 'Warstwy tekstu i tytuły' : 'Text overlays & titles'}
                </span>
              )}
              {textLayers.map((layer) => {
                const leftPct = Math.min(95, Math.max(0, (layer.startTime / safeDuration) * 100));
                const spanPct = Math.max(
                  6,
                  Math.min(100 - leftPct, ((layer.endTime - layer.startTime) / safeDuration) * 100)
                );
                const selected = selectedTextId === layer.id;
                const grpColor = getGroupColor(layer.id);
                return (
                  <button
                    key={layer.id}
                    type="button"
                    disabled={isTrackLocked('text')}
                    onClick={() => onSelectTextLayer(layer.id, layer.startTime)}
                    style={{ left: `${leftPct}%`, width: `${spanPct}%` }}
                    className={`absolute top-1 bottom-1 px-2 rounded-md text-[10px] font-semibold truncate border cursor-pointer transition-colors disabled:opacity-60 inline-flex items-center gap-1 ${
                      selected
                        ? 'bg-[#8B5CF6] text-white border-white/45'
                        : 'bg-[#C4B5FD]/20 text-white border-[#C4B5FD]/40'
                    }`}
                  >
                    {grpColor && <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: grpColor }} />}
                    <span className="truncate">{layer.text}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* TRACK 4: MUSIC (with real waveform bars + BPM ticks + fades) */}
          <div className={`space-y-1 ${isTrackHidden('music') ? 'opacity-40' : ''}`}>
            {renderTrackHeader('music', <Music2 className="w-3 h-3 text-[#2EE6C5]" />, isPl ? 'Muzyka' : 'Music')}
            <button
              type="button"
              onClick={onFocusMusicTab}
              className="relative w-full h-9 rounded-lg bg-[#0D0E12] border border-[#2EE6C5]/30 hover:border-[#2EE6C5]/65 overflow-hidden flex items-center px-2.5 text-left cursor-pointer transition-colors"
            >
              {/* Waveform bars */}
              {musicAttribution?.title && (
                <div aria-hidden="true" className="absolute inset-x-1 inset-y-1 flex items-end gap-[2px] opacity-35 pointer-events-none">
                  {musicBars.map((h, i) => (
                    <span
                      key={i}
                      style={{ height: `${h}%` }}
                      className="flex-1 rounded-t-xs bg-[#2EE6C5]"
                    />
                  ))}
                </div>
              )}
              {fadeInPct > 0 && (
                <span
                  aria-hidden="true"
                  style={{ width: `${fadeInPct}%` }}
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#090A0D]/90 to-transparent pointer-events-none"
                />
              )}
              {fadeOutPct > 0 && (
                <span
                  aria-hidden="true"
                  style={{ width: `${fadeOutPct}%` }}
                  className="absolute inset-y-0 right-0 bg-gradient-to-l from-[#090A0D]/90 to-transparent pointer-events-none"
                />
              )}
              {beatMarkersSec.map((sec) => (
                <span
                  key={sec}
                  aria-hidden="true"
                  style={{ left: `${(sec / safeDuration) * 100}%` }}
                  className="absolute top-0 bottom-0 w-px bg-[#F5C451]/35 pointer-events-none"
                />
              ))}
              <Music2 className="w-3 h-3 text-[#2EE6C5] shrink-0 mr-1.5 relative z-10" />
              <span className="text-[10px] font-medium text-[#E4E7EE] truncate relative z-10">
                {musicAttribution?.title
                  ? `${musicAttribution.title} · ${musicAttribution.artist} (${Math.round((musicAttribution.volume ?? 0.6) * 100)}%)${activeBpm > 0 ? ` · ${activeBpm} BPM` : ''}`
                  : isPl
                  ? 'Kliknij, aby dodać podkład muzyczny'
                  : 'Click to add background music'}
              </span>
            </button>
          </div>

          {/* TRACK 5: ORIGINAL AUDIO (with waveform bars) */}
          <div className={`space-y-1 ${isTrackHidden('audio') ? 'opacity-40' : ''}`}>
            {renderTrackHeader('audio', <Volume2 className="w-3 h-3 text-[#20D6C7]" />, isPl ? 'Dźwięk' : 'Audio')}
            <button
              type="button"
              onClick={onFocusVolumeTab}
              className="relative w-full h-8 rounded-lg bg-[#0D0E12] border border-[#262A36] hover:border-[#20D6C7]/50 overflow-hidden flex items-center px-2.5 text-[10px] text-[#C7CDD8] hover:text-white cursor-pointer"
            >
              <div aria-hidden="true" className="absolute inset-x-1 inset-y-1 flex items-center gap-[2px] opacity-28 pointer-events-none">
                {audioBars.map((h, i) => (
                  <span
                    key={i}
                    style={{ height: `${Math.max(14, h * originalAudioVolume)}%` }}
                    className="flex-1 rounded-full bg-[#20D6C7]"
                  />
                ))}
              </div>
              <span className="relative z-10 font-mono-tabular text-[#20D6C7] mr-2 font-semibold">
                {Math.round(originalAudioVolume * 100)}%
              </span>
              <span className="relative z-10 truncate">
                {isPl ? 'Oryginalna ścieżka audio klipów' : 'Original clip audio waveform'}
              </span>
            </button>
          </div>

          {/* TRACK 6: EFFECTS */}
          <div className={`space-y-1 ${isTrackHidden('effects') ? 'opacity-40' : ''}`}>
            {renderTrackHeader('effects', <Sparkles className="w-3 h-3 text-[#F472B6]" />, isPl ? 'Efekty' : 'Effects')}
            <button
              type="button"
              onClick={onFocusEffectsTab}
              className={`relative w-full h-7 rounded-lg border flex items-center px-2.5 text-[10px] cursor-pointer ${
                activeEffectLabel && activeEffectLabel !== 'none'
                  ? 'bg-[#F472B6]/18 border-[#F472B6]/50 text-white'
                  : 'bg-[#0D0E12] border-[#262A36] text-[#6B7280] hover:text-white'
              }`}
            >
              <span className="truncate font-medium">
                {activeEffectLabel && activeEffectLabel !== 'none'
                  ? `${isPl ? 'Aktywny efekt:' : 'Active FX:'} ${activeEffectLabel}`
                  : isPl
                  ? 'Kliknij, aby dodać efekt wizualny lub filtr'
                  : 'Click to add visual effect or filter'}
              </span>
            </button>
          </div>

          {/* TRACK 7: CAPTIONS */}
          <div className={`space-y-1 ${isTrackHidden('captions') ? 'opacity-40' : ''}`}>
            {renderTrackHeader(
              'captions',
              <Captions className="w-3 h-3 text-[#60A5FA]" />,
              isPl ? 'Napisy' : 'Captions',
              selectedProCue && onChangeSubtitleCues && subtitleCues ? (
                <div className="flex items-center gap-1 normal-case ml-1">
                  <button
                    type="button"
                    onClick={() => {
                      const pair = splitSubtitleCueAtMidpoint(selectedProCue);
                      if (!pair) return;
                      const next: ProSubtitleCue[] = [];
                      for (const c of sortedProCues) {
                        if (c.id === selectedProCue.id) next.push(pair[0], pair[1]);
                        else next.push(c);
                      }
                      onChangeSubtitleCues(next);
                      setSelectedCueId(pair[0].id);
                    }}
                    className="px-1.5 py-0.5 rounded bg-[#1B1E26] border border-[#262A36] text-[9px] text-white hover:border-[#20D6C7] inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Scissors className="w-2.5 h-2.5" />
                    {isPl ? 'Podziel' : 'Split'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const idx = sortedProCues.findIndex((c) => c.id === selectedProCue.id);
                      if (idx < 0 || idx >= sortedProCues.length - 1) return;
                      const merged = mergeSubtitleCues(sortedProCues[idx], sortedProCues[idx + 1]);
                      const next = [...sortedProCues];
                      next.splice(idx, 2, merged);
                      onChangeSubtitleCues(next);
                      setSelectedCueId(merged.id);
                    }}
                    className="px-1.5 py-0.5 rounded bg-[#1B1E26] border border-[#262A36] text-[9px] text-white hover:border-[#8B5CF6] cursor-pointer"
                  >
                    {isPl ? 'Połącz' : 'Merge'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSubtitleCues(subtitleCues.filter((c) => c.id !== selectedProCue.id));
                      setSelectedCueId(null);
                    }}
                    className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-[9px] text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              ) : undefined
            )}
            <div
              ref={captionTrackRef}
              className="relative h-8 rounded-lg bg-[#0D0E12] border border-[#262A36] overflow-hidden"
            >
              {sortedProCues.length === 0 && parsedCues.length === 0 && (
                <button
                  type="button"
                  onClick={onFocusCaptionsTab}
                  className="w-full h-full flex items-center justify-center text-[10px] text-[#6B7280] hover:text-white cursor-pointer"
                >
                  {isPl ? 'Dodaj napisy lub automatyczną transkrypcję AI' : 'Add captions or AI transcription'}
                </button>
              )}
              {sortedProCues.length > 0
                ? sortedProCues.map((cue) => {
                    const leftPct = Math.min(97, Math.max(0, (cue.startTime / safeDuration) * 100));
                    const widthPct = Math.max(
                      3,
                      Math.min(100 - leftPct, ((cue.endTime - cue.startTime) / safeDuration) * 100)
                    );
                    const isSel = selectedCueId === cue.id;
                    const isLive = currentTime >= cue.startTime && currentTime <= cue.endTime;
                    return (
                      <div
                        key={cue.id}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        onPointerDown={(e) => startDragCueBlock(e, cue, 'move')}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCueId(cue.id);
                          onSeek(cue.startTime);
                          onFocusCaptionsTab?.();
                        }}
                        title={`${formatStudioTime(cue.startTime)}–${formatStudioTime(cue.endTime)} · ${cue.text}`}
                        className={`absolute top-1 bottom-1 rounded-md px-1.5 flex items-center text-[9px] font-medium truncate cursor-grab active:cursor-grabbing select-none border transition-colors ${
                          isSel
                            ? 'bg-[#20D6C7]/30 border-[#20D6C7] text-white z-10'
                            : isLive
                            ? 'bg-[#8B5CF6]/35 border-[#8B5CF6] text-white'
                            : 'bg-sky-500/20 border-sky-400/45 text-sky-100 hover:bg-sky-500/30'
                        }`}
                      >
                        {onChangeSubtitleCues && (
                          <span
                            onPointerDown={(e) => startDragCueBlock(e, cue, 'left')}
                            className="w-1.5 h-full -ml-1 mr-0.5 cursor-ew-resize shrink-0"
                          />
                        )}
                        <span className="truncate flex-1">{cue.text}</span>
                        {onChangeSubtitleCues && (
                          <span
                            onPointerDown={(e) => startDragCueBlock(e, cue, 'right')}
                            className="w-1.5 h-full -mr-1 ml-0.5 cursor-ew-resize shrink-0"
                          />
                        )}
                      </div>
                    );
                  })
                : parsedCues.map((cue) => {
                    const leftPct = Math.min(96, Math.max(0, (cue.seconds / safeDuration) * 100));
                    return (
                      <button
                        key={`${cue.lineIndex}_${cue.seconds}`}
                        type="button"
                        onClick={() => {
                          onSeek(cue.seconds);
                          onFocusCaptionsTab?.();
                        }}
                        style={{ left: `${leftPct}%` }}
                        className="absolute top-1 bottom-1 max-w-[120px] px-1.5 rounded bg-sky-500/20 border border-sky-400/45 text-[9px] font-medium text-sky-200 truncate cursor-pointer hover:bg-sky-500/35"
                      >
                        {cue.timeLabel} · {cue.text}
                      </button>
                    );
                  })}
            </div>
            {selectedProCue && onChangeSubtitleCues && subtitleCues && (
              <input
                type="text"
                value={selectedProCue.text}
                onChange={(e) => {
                  const nextText = e.target.value;
                  onChangeSubtitleCues(
                    subtitleCues.map((item) =>
                      item.id === selectedProCue.id
                        ? {
                            ...item,
                            text: nextText,
                            words: buildWordsForCue(
                              item.id,
                              nextText,
                              item.startTime,
                              item.endTime,
                              item.words
                            ),
                          }
                        : item
                    )
                  );
                }}
                placeholder={isPl ? 'Edytuj zaznaczony napis...' : 'Edit selected cue...'}
                className="w-full h-7 px-2.5 rounded-lg bg-[#090A0D] border border-[#20D6C7]/50 text-[11px] text-white focus:outline-none focus:border-[#20D6C7]"
              />
            )}
          </div>

          {/* Stickers / Poll auxiliary inline strips when active */}
          {stickerLayers.length > 0 && (
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#9AA2B2]">
                <Sparkles className="w-3 h-3 text-[#6EE7B7]" />
                <span>{t.studio.tabs.stickers}</span>
              </div>
              <div className="relative h-6 rounded-lg bg-[#0D0E12] border border-[#262A36] overflow-hidden">
                {stickerLayers.map((st) => {
                  const leftPct = Math.min(95, Math.max(0, (st.startTime / safeDuration) * 100));
                  const spanPct = Math.max(
                    6,
                    Math.min(100 - leftPct, ((st.endTime - st.startTime) / safeDuration) * 100)
                  );
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onSelectStickerLayer(st.id, st.startTime)}
                      style={{ left: `${leftPct}%`, width: `${spanPct}%` }}
                      className={`absolute top-0.5 bottom-0.5 px-2 rounded text-[10px] font-semibold truncate border cursor-pointer ${
                        selectedStickerId === st.id
                          ? 'bg-[#0F766E] text-white border-[#6EE7B7]'
                          : 'bg-[#6EE7B7]/20 text-white border-[#6EE7B7]/40'
                      }`}
                    >
                      {st.glyph}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {pollConfig.enabled && (
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#9AA2B2]">
                <BarChart3 className="w-3 h-3 text-amber-300" />
                <span>{t.studio.tabs.polls}</span>
              </div>
              <div className="relative h-6 rounded-lg bg-[#0D0E12] border border-[#262A36] overflow-hidden">
                <button
                  type="button"
                  onClick={onFocusPollTab}
                  style={{
                    left: `${Math.min(95, Math.max(0, (pollConfig.startTime / safeDuration) * 100))}%`,
                    width: `${Math.max(
                      8,
                      Math.min(100, ((pollConfig.endTime - pollConfig.startTime) / safeDuration) * 100)
                    )}%`,
                  }}
                  className="absolute top-0.5 bottom-0.5 px-2 rounded bg-amber-500/25 border border-amber-400/50 text-[10px] font-semibold text-white truncate cursor-pointer text-left"
                >
                  {pollConfig.question.trim() || t.studio.tabs.polls}
                </button>
              </div>
            </div>
          )}

          {/* PREMIUM TRACKS 8–12 EXPANDER */}
          <div className="pt-1 border-t border-[#262A36]/70">
            <button
              type="button"
              onClick={() => {
                if (!isPremium) {
                  onOpenPremiumPreview?.('pro_timeline_12');
                  return;
                }
                onToggleExtraTracks?.();
              }}
              className="w-full h-7 px-2.5 rounded-lg bg-[#18171E] border border-[#F5C451]/30 hover:border-[#F5C451]/60 flex items-center justify-between text-[10px] font-semibold text-[#F5C451] cursor-pointer transition-colors"
            >
              <span className="inline-flex items-center gap-1.5">
                <Crown className="w-3 h-3" />
                <span>
                  {isPl
                    ? 'Ścieżki rozszerzone 8–12 (B-roll, Lektor, Naklejki Pro, SFX, Korekcja)'
                    : 'Expanded tracks 8–12 (B-roll, Voiceover, Pro Stickers, SFX, Adjustment)'}
                </span>
              </span>
              {isPremium ? (
                extraTracksExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#F5C451]/15">PREMIUM</span>
              )}
            </button>

            {isPremium && extraTracksExpanded && (
              <div className="mt-2 space-y-2">
                {extraTracks.map((tr) => (
                  <div key={tr.id} className={`space-y-1 ${isTrackHidden(tr.id) ? 'opacity-40' : ''}`}>
                    {renderTrackHeader(
                      tr.id,
                      <Layers className="w-3 h-3 text-[#F5C451]" />,
                      isPl ? tr.labelPl : tr.labelEn
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (tr.id === 'stickers_pro') onFocusStickersTab?.();
                        else if (tr.id === 'adjust_layer') onFocusEffectsTab?.();
                        else if (tr.id === 'voiceover' || tr.id === 'sfx') onFocusMusicTab?.();
                      }}
                      className="w-full h-6 rounded-lg bg-[#0D0E12] border border-dashed border-[#F5C451]/30 hover:border-[#F5C451]/60 text-[10px] text-[#9AA2B2] hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      {isPl ? `Gotowa ścieżka ${tr.labelPl}` : `Ready: ${tr.labelEn} track`}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
