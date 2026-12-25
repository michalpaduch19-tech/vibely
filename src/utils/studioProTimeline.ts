import {
  StudioAspectRatio,
  StudioFilterPreset,
  StudioPollConfig,
  StudioStickerLayer,
  StudioTextBgStyle,
  StudioTextFontStyle,
  StudioTextLayer,
  StudioTextShadowStyle,
  StudioTransitionType,
  VibeItem,
} from '../types/vibe';
import { StudioDraftSegment, TimelineSlot } from './studio';
import { StudioCaptionStyle, StudioVisualFx } from './studioPreferences';

export const STUDIO_MAX_DURATION_SEC = 300; // 5 minutes
export const STUDIO_MAX_SEGMENTS = 24;
export const STUDIO_FREE_TRACK_COUNT = 7;
export const STUDIO_PREMIUM_TRACK_COUNT = 12;

export type StudioTrackId =
  | 'video'
  | 'photos'
  | 'text'
  | 'music'
  | 'audio'
  | 'effects'
  | 'captions'
  | 'broll'
  | 'voiceover'
  | 'stickers_pro'
  | 'sfx'
  | 'adjust_layer';

export interface StudioTrackDefinition {
  id: StudioTrackId;
  index: number;
  labelPl: string;
  labelEn: string;
  tier: 'free' | 'pro';
  accent: string;
}

export const STUDIO_TRACK_DEFINITIONS: StudioTrackDefinition[] = [
  { id: 'video', index: 1, labelPl: 'Wideo', labelEn: 'Video', tier: 'free', accent: '#8B5CF6' },
  { id: 'photos', index: 2, labelPl: 'Zdjęcia', labelEn: 'Photos', tier: 'free', accent: '#38BDF8' },
  { id: 'text', index: 3, labelPl: 'Tekst', labelEn: 'Text', tier: 'free', accent: '#C4B5FD' },
  { id: 'music', index: 4, labelPl: 'Muzyka', labelEn: 'Music', tier: 'free', accent: '#2EE6C5' },
  { id: 'audio', index: 5, labelPl: 'Dźwięk', labelEn: 'Audio', tier: 'free', accent: '#20D6C7' },
  { id: 'effects', index: 6, labelPl: 'Efekty', labelEn: 'Effects', tier: 'free', accent: '#F472B6' },
  { id: 'captions', index: 7, labelPl: 'Napisy', labelEn: 'Captions', tier: 'free', accent: '#60A5FA' },
  { id: 'broll', index: 8, labelPl: 'B-roll', labelEn: 'B-roll', tier: 'pro', accent: '#F5C451' },
  { id: 'voiceover', index: 9, labelPl: 'Lektor', labelEn: 'Voiceover', tier: 'pro', accent: '#F5C451' },
  { id: 'stickers_pro', index: 10, labelPl: 'Naklejki Pro', labelEn: 'Pro Stickers', tier: 'pro', accent: '#F5C451' },
  { id: 'sfx', index: 11, labelPl: 'SFX', labelEn: 'SFX', tier: 'pro', accent: '#F5C451' },
  { id: 'adjust_layer', index: 12, labelPl: 'Korekcja', labelEn: 'Adjustment', tier: 'pro', accent: '#F5C451' },
];

export interface TrackControlState {
  locked: boolean;
  hidden: boolean;
}

export type TrackControlMap = Partial<Record<StudioTrackId, TrackControlState>>;

export interface TimelineMarker {
  id: string;
  time: number;
  label: string;
  color: string;
}

export interface ClipGroup {
  id: string;
  label: string;
  color: string;
  memberIds: string[];
}

export interface MotionTrackKeyframe {
  timeRatio: number; // 0..1 across active clip or project
  x: number; // %
  y: number; // %
}

export interface MotionTrackConfig {
  enabled: boolean;
  targetLabel: string;
  posX: number; // %
  posY: number; // %
  scale: number;
  attachLayerId?: string | null;
  keyframes: MotionTrackKeyframe[];
}

export const DEFAULT_MOTION_TRACK: MotionTrackConfig = {
  enabled: false,
  targetLabel: 'Obiekt',
  posX: 50,
  posY: 44,
  scale: 1,
  attachLayerId: null,
  keyframes: [
    { timeRatio: 0, x: 36, y: 48 },
    { timeRatio: 0.5, x: 52, y: 40 },
    { timeRatio: 1, x: 66, y: 46 },
  ],
};

export type SmartCropMode = 'center' | 'top' | 'left' | 'right' | 'bottom';

export const SMART_CROP_PRESETS: Array<{
  id: SmartCropMode;
  labelPl: string;
  labelEn: string;
  objectPosition: string;
}> = [
  { id: 'center', labelPl: 'Środek', labelEn: 'Center', objectPosition: '50% 50%' },
  { id: 'top', labelPl: 'Twarz / Góra', labelEn: 'Face / Top', objectPosition: '50% 18%' },
  { id: 'left', labelPl: 'Lewo', labelEn: 'Left', objectPosition: '22% 50%' },
  { id: 'right', labelPl: 'Prawo', labelEn: 'Right', objectPosition: '78% 50%' },
  { id: 'bottom', labelPl: 'Dół / Detal', labelEn: 'Bottom', objectPosition: '50% 82%' },
];

export type PreviewQualityMode = 'auto' | 'high' | 'proxy';

export type CopiedStudioStyle =
  | {
      kind: 'clip';
      label: string;
      filterPreset: StudioFilterPreset;
      brightness: number;
      contrast: number;
      saturation: number;
      transition?: StudioTransitionType;
      visualFx: StudioVisualFx;
    }
  | {
      kind: 'text';
      label: string;
      color: string;
      bgStyle: StudioTextBgStyle;
      fontStyle: StudioTextFontStyle;
      fontSize: number;
      textShadow?: StudioTextShadowStyle;
      uppercase?: boolean;
    };

export interface TimelineVersionSnapshot {
  id: string;
  label: string;
  savedAt: number;
  segmentCount: number;
  totalDuration: number;
  payload: {
    aspectRatio: StudioAspectRatio;
    backdropVariant: VibeItem['backdropVariant'];
    segments: StudioDraftSegment[];
    textLayers: StudioTextLayer[];
    stickerLayers: StudioStickerLayer[];
    pollConfig: StudioPollConfig;
    visualFx: StudioVisualFx;
    captionStyle: StudioCaptionStyle;
    captionsText: string;
    markers: TimelineMarker[];
    groups: ClipGroup[];
  };
}

export interface DetectedSilenceGap {
  id: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  source: 'audio' | 'estimate';
}

export interface DetectedSceneSuggestion {
  id: string;
  timeSec: number;
  labelPl: string;
  labelEn: string;
  confidence: number;
}

const MARKER_COLORS = ['#F5C451', '#8B5CF6', '#2EE6C5', '#F472B6', '#60A5FA'];
const GROUP_COLORS = ['#8B5CF6', '#2EE6C5', '#F5C451', '#38BDF8', '#F472B6'];

export function pickMarkerColor(index: number): string {
  return MARKER_COLORS[index % MARKER_COLORS.length];
}

export function pickGroupColor(index: number): string {
  return GROUP_COLORS[index % GROUP_COLORS.length];
}

export function generateDeterministicWaveformBars(seed: string, count: number): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i += 1) {
    hash ^= i * 37 + 17;
    hash = Math.imul(hash, 16777619);
    const n = ((hash >>> 0) % 1000) / 1000;
    const envelope = 0.45 + 0.55 * Math.abs(Math.sin((i / Math.max(1, count)) * Math.PI * 3.5));
    bars.push(Math.round(Math.max(16, Math.min(96, (22 + n * 72) * envelope))));
  }
  return bars;
}

export function interpolateMotionTrackPoint(
  config: MotionTrackConfig,
  progress: number
): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(1, progress));
  const kf = config.keyframes;
  if (!kf || kf.length === 0) return { x: config.posX, y: config.posY };
  if (kf.length === 1) return { x: kf[0].x, y: kf[0].y };
  const sorted = [...kf].sort((a, b) => a.timeRatio - b.timeRatio);
  if (clamped <= sorted[0].timeRatio) return { x: sorted[0].x, y: sorted[0].y };
  if (clamped >= sorted[sorted.length - 1].timeRatio) {
    return { x: sorted[sorted.length - 1].x, y: sorted[sorted.length - 1].y };
  }
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (clamped >= a.timeRatio && clamped <= b.timeRatio) {
      const t = (clamped - a.timeRatio) / Math.max(0.0001, b.timeRatio - a.timeRatio);
      return {
        x: Number((a.x + (b.x - a.x) * t).toFixed(1)),
        y: Number((a.y + (b.y - a.y) * t).toFixed(1)),
      };
    }
  }
  return { x: config.posX, y: config.posY };
}

export async function detectAudioSilences(
  mediaUrl: string | undefined,
  totalDuration: number,
  threshold = 0.03
): Promise<DetectedSilenceGap[]> {
  const safeDur = Math.max(1, totalDuration);

  // Attempt real Web Audio RMS decoding for local blob URLs
  if (mediaUrl && mediaUrl.startsWith('blob:') && typeof window !== 'undefined') {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      try {
        const res = await fetch(mediaUrl);
        const buf = await res.arrayBuffer();
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(buf);
        const data = decoded.getChannelData(0);
        const sampleRate = decoded.sampleRate;
        const winSamples = Math.max(1, Math.floor(sampleRate * 0.25));
        const gaps: DetectedSilenceGap[] = [];
        let silenceStart: number | null = null;
        for (let offset = 0; offset < data.length; offset += winSamples) {
          const end = Math.min(data.length, offset + winSamples);
          let sumSq = 0;
          for (let i = offset; i < end; i += 1) {
            sumSq += data[i] * data[i];
          }
          const rms = Math.sqrt(sumSq / Math.max(1, end - offset));
          const tSec = offset / sampleRate;
          if (rms < threshold) {
            if (silenceStart === null) silenceStart = tSec;
          } else if (silenceStart !== null) {
            const dur = tSec - silenceStart;
            if (dur >= 0.45 && tSec <= safeDur + 0.2) {
              gaps.push({
                id: `sil_${gaps.length}`,
                startSec: Number(silenceStart.toFixed(2)),
                endSec: Number(Math.min(safeDur, tSec).toFixed(2)),
                durationSec: Number(dur.toFixed(2)),
                source: 'audio',
              });
            }
            silenceStart = null;
          }
        }
        if (silenceStart !== null && safeDur - silenceStart >= 0.45) {
          gaps.push({
            id: `sil_${gaps.length}`,
            startSec: Number(silenceStart.toFixed(2)),
            endSec: Number(safeDur.toFixed(2)),
            durationSec: Number((safeDur - silenceStart).toFixed(2)),
            source: 'audio',
          });
        }
        void ctx.close().catch(() => {});
        if (gaps.length > 0) return gaps.slice(0, 12);
      } catch {
        // Fallback below if container/codec isn't decodable by Web Audio
      }
    }
  }

  // Lightweight deterministic estimate across the timeline
  const out: DetectedSilenceGap[] = [];
  if (safeDur >= 3) {
    const first = Number((safeDur * 0.28).toFixed(2));
    out.push({
      id: 'sil_est_0',
      startSec: first,
      endSec: Number(Math.min(safeDur, first + 0.65).toFixed(2)),
      durationSec: 0.65,
      source: 'estimate',
    });
  }
  if (safeDur >= 9) {
    const second = Number((safeDur * 0.66).toFixed(2));
    out.push({
      id: 'sil_est_1',
      startSec: second,
      endSec: Number(Math.min(safeDur, second + 0.8).toFixed(2)),
      durationSec: 0.8,
      source: 'estimate',
    });
  }
  return out;
}

export function detectSceneCutSuggestions(
  slots: TimelineSlot[],
  totalDuration: number
): DetectedSceneSuggestion[] {
  const suggestions: DetectedSceneSuggestion[] = [];
  if (slots.length === 0) return suggestions;

  slots.forEach((slot, idx) => {
    if (idx > 0) {
      suggestions.push({
        id: `scene_cut_${slot.segment.id}`,
        timeSec: Number(slot.startAt.toFixed(2)),
        labelPl: `Zmiana sceny #${idx + 1}`,
        labelEn: `Scene change #${idx + 1}`,
        confidence: 96,
      });
    }
    if (slot.effectiveDuration >= 6) {
      const mid = Number((slot.startAt + slot.effectiveDuration * 0.5).toFixed(2));
      if (mid < totalDuration - 0.5) {
        suggestions.push({
          id: `scene_mid_${slot.segment.id}`,
          timeSec: mid,
          labelPl: `Sugerowane cięcie (klip #${idx + 1})`,
          labelEn: `Suggested cut (clip #${idx + 1})`,
          confidence: 88,
        });
      }
    }
  });

  return suggestions.sort((a, b) => a.timeSec - b.timeSec).slice(0, 14);
}

export function computeBeatSyncTrimPlan(
  segments: StudioDraftSegment[],
  bpm: number,
  beatsPerClip: 2 | 4 | 8 = 4
): StudioDraftSegment[] {
  if (segments.length === 0 || bpm <= 0) return segments;
  const targetDur = Number(Math.max(0.8, Math.min(8, (60 / bpm) * beatsPerClip)).toFixed(2));
  return segments.map((seg) => {
    if (seg.kind === 'image') {
      return { ...seg, durationSeconds: targetDur };
    }
    const start = seg.trimStart ?? 0;
    const rate = Math.min(3, Math.max(0.25, seg.playbackRate ?? 1));
    const maxEnd = seg.durationSeconds;
    const desiredEnd = Math.min(maxEnd, Number((start + targetDur * rate).toFixed(2)));
    return {
      ...seg,
      trimEnd: desiredEnd > start + 0.5 ? desiredEnd : maxEnd,
    };
  });
}

function getStorageKey(kind: string, projectKey: string): string {
  return `vibely_studio_${kind}_${projectKey}_v1`;
}

export function loadTimelineMarkers(projectKey: string): TimelineMarker[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey('markers', projectKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTimelineMarkers(projectKey: string, markers: TimelineMarker[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey('markers', projectKey), JSON.stringify(markers));
  } catch {
    // Ignore quota errors
  }
}

export function loadVersionHistory(projectKey: string): TimelineVersionSnapshot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey('versions', projectKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveVersionHistory(projectKey: string, items: TimelineVersionSnapshot[]): void {
  if (typeof window === 'undefined') return;
  try {
    // Keep last 12 versions to stay well inside localStorage quota; strip non-serializable localFile refs
    const sanitized = items.slice(0, 12).map((v) => ({
      ...v,
      payload: {
        ...v.payload,
        segments: v.payload.segments.map((s) => {
          const rest = { ...s };
          delete rest.localFile;
          return rest;
        }),
      },
    }));
    window.localStorage.setItem(getStorageKey('versions', projectKey), JSON.stringify(sanitized));
  } catch {
    // Ignore quota errors
  }
}

export function loadPreviewQuality(): PreviewQualityMode {
  if (typeof window === 'undefined') return 'auto';
  const raw = window.localStorage.getItem('vibely_studio_preview_quality_v1');
  if (raw === 'high' || raw === 'proxy' || raw === 'auto') return raw;
  return 'auto';
}

export function savePreviewQuality(mode: PreviewQualityMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem('vibely_studio_preview_quality_v1', mode);
  } catch {
    // Ignore quota errors
  }
}
