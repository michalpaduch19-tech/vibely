import {
  buildProGradingCssFilter,
  computeEffectiveProGrading,
  DEFAULT_COLOR_ADJUSTMENTS,
  StudioColorAdjustments,
} from '../data/studioProFilters';
import { StudioAspectRatio, StudioFilterPreset, StudioMusicAttribution, VibeItem } from '../types/vibe';

export type { StudioColorAdjustments };
export { DEFAULT_COLOR_ADJUSTMENTS };

export type StudioCaptionStyle = 'classic' | 'highlight' | 'neon' | 'minimal' | 'bold-box';
export type StudioExportQuality = '720p' | '1080p' | '1440p' | '4k';
export type StudioExportFps = 24 | 25 | 30 | 50 | 60;
export type StudioExportFormat = 'mp4' | 'webm';

export type StudioEffectId =
  | 'none'
  | 'cinematic'
  | 'retro'
  | 'vintage'
  | 'beauty'
  | 'glow'
  | 'blur'
  | 'glitch'
  | 'neon'
  | 'vhs'
  | 'film-grain'
  | 'light-leaks'
  | 'motion-blur'
  | 'dreamy'
  | 'lens-effects'
  | 'chromatic-aberration'
  // Legacy IDs kept for backwards compatibility with saved drafts
  | 'color'
  | 'light'
  | 'creative';

export type StudioFrameId =
  | 'none'
  | 'minimal'
  | 'polaroid'
  | 'film-strip'
  | 'neon-glow'
  | 'gold-cinema'
  | 'rounded-vignette';

export interface StudioEffectStackItem {
  id: string;
  effectId: Exclude<StudioEffectId, 'none'>;
  enabled: boolean;
  intensity: number; // 0 to 1
  paramA: number;    // 0 to 100 (primary modifier)
  paramB: number;    // 0 to 100 (secondary modifier)
}

export interface StudioEffectHistoryEntry {
  id: string;
  effectId: Exclude<StudioEffectId, 'none'>;
  label: string;
  intensity: number;
  appliedAt: number;
}

export interface StudioEffectComboPreset {
  id: string;
  name: string;
  items: StudioEffectStackItem[];
  createdAt: number;
}

export interface StudioExportPreset {
  id: string;
  name: string;
  quality: StudioExportQuality;
  fps: StudioExportFps;
  format: StudioExportFormat;
  bitrateMbps: number;
  audioBitrateKbps: 128 | 192 | 320;
  codecPref: 'auto' | 'h264' | 'vp9' | 'vp8' | 'av1';
  createdAt: number;
}

export interface StudioVisualFx {
  blurPx: number;       // 0 - 12
  vignette: number;     // 0 - 0.85
  grain: number;        // 0 - 0.45
  letterbox: boolean;   // Cinematic 2.39:1 black bars
  // Extended color & FX controls (local/preview/export, keeps Firestore rules clean)
  temperature: number;  // -1 (cool) to 1 (warm)
  exposure: number;     // 0.6 to 1.4
  sharpness: number;    // 0 to 1
  shadows: number;      // -0.5 to 0.5
  highlights: number;   // -0.5 to 0.5
  activeEffectId: StudioEffectId;
  effectIntensity: number; // 0 to 1
  // Stacked Multi-Effect Pipeline & Frame Overlay
  effectStack?: StudioEffectStackItem[];
  frameId?: StudioFrameId;
  // Professional Instagram/VSCO-style Filter System (non-destructive)
  proFilterId?: string;
  filterIntensity?: number; // 0 to 100
  colorAdjustments?: StudioColorAdjustments;
}

export const DEFAULT_STUDIO_FX: StudioVisualFx = {
  blurPx: 0,
  vignette: 0,
  grain: 0,
  letterbox: false,
  temperature: 0,
  exposure: 1,
  sharpness: 0,
  shadows: 0,
  highlights: 0,
  activeEffectId: 'none',
  effectIntensity: 0.7,
  effectStack: [],
  frameId: 'none',
  proFilterId: 'original',
  filterIntensity: 100,
  colorAdjustments: { ...DEFAULT_COLOR_ADJUSTMENTS },
};

export interface StudioUserFilterPreset {
  id: string;
  name: string;
  proFilterId: string;
  filterIntensity: number;
  adjustments: StudioColorAdjustments;
  createdAt: number;
  updatedAt: number;
}

export interface StudioStoredTrack {
  id: string;
  title: string;
  artist: string;
  license: string;
  bpm?: number;
  durationSeconds?: number;
  previewUrl?: string;
  artworkUrl?: string;
  sourceProvider?: string;
  usedAt: number;
}

export interface StudioAutosaveSnapshot {
  savedAt: number;
  activeDraftId: string | null;
  title: string;
  description: string;
  hashtagsInput: string;
  locationText: string;
  mentionsText: string;
  aspectRatio: StudioAspectRatio;
  backdropVariant: VibeItem['backdropVariant'];
  captionsText: string;
  captionStyle: StudioCaptionStyle;
  visualFx: StudioVisualFx;
  originalAudioVolume: number;
  musicAttribution?: StudioMusicAttribution;
}

const KEYS = {
  favFilters: 'vibely_studio_fav_filters_v1',
  favProFilters: 'vibely_studio_fav_pro_filters_v1',
  recentProFilters: 'vibely_studio_recent_pro_filters_v1',
  customPresets: 'vibely_studio_custom_filter_presets_v1',
  effectHistory: 'vibely_studio_effect_history_v1',
  effectCombos: 'vibely_studio_effect_combos_v1',
  exportPresets: 'vibely_studio_export_presets_v1',
  creativeFavs: 'vibely_studio_creative_favs_v1',
  creativeRecents: 'vibely_studio_creative_recents_v1',
  favTracks: 'vibely_studio_fav_tracks_v1',
  recentTracks: 'vibely_studio_recent_tracks_v1',
  autosave: 'vibely_studio_autosave_v1',
  exportQuality: 'vibely_studio_export_quality_v1',
} as const;

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function normalizeColorAdjustments(
  raw?: Partial<StudioColorAdjustments> | null
): StudioColorAdjustments {
  return {
    ...DEFAULT_COLOR_ADJUSTMENTS,
    ...(raw ?? {}),
  };
}

export function normalizeStudioVisualFx(raw?: Partial<StudioVisualFx> | null): StudioVisualFx {
  return {
    ...DEFAULT_STUDIO_FX,
    ...(raw ?? {}),
    blurPx: typeof raw?.blurPx === 'number' ? raw.blurPx : 0,
    vignette: typeof raw?.vignette === 'number' ? raw.vignette : 0,
    grain: typeof raw?.grain === 'number' ? raw.grain : 0,
    letterbox: Boolean(raw?.letterbox),
    temperature: typeof raw?.temperature === 'number' ? raw.temperature : 0,
    exposure: typeof raw?.exposure === 'number' ? raw.exposure : 1,
    sharpness: typeof raw?.sharpness === 'number' ? raw.sharpness : 0,
    shadows: typeof raw?.shadows === 'number' ? raw.shadows : 0,
    highlights: typeof raw?.highlights === 'number' ? raw.highlights : 0,
    activeEffectId: raw?.activeEffectId ?? 'none',
    effectIntensity: typeof raw?.effectIntensity === 'number' ? raw.effectIntensity : 0.7,
    effectStack: Array.isArray(raw?.effectStack) ? raw.effectStack : [],
    frameId: raw?.frameId ?? 'none',
    proFilterId: typeof raw?.proFilterId === 'string' ? raw.proFilterId : 'original',
    filterIntensity: typeof raw?.filterIntensity === 'number' ? raw.filterIntensity : 100,
    colorAdjustments: normalizeColorAdjustments(raw?.colorAdjustments),
  };
}

export function buildExtraFxFilterCss(fx?: StudioVisualFx | null): string {
  if (!fx) return '';
  const parts: string[] = [];

  // 1. Pro Instagram/VSCO-style Filter + 15-slider Color Grading
  if (fx.proFilterId || fx.colorAdjustments) {
    const grading = computeEffectiveProGrading(
      fx.proFilterId,
      fx.filterIntensity ?? 100,
      fx.colorAdjustments
    );
    const proCss = buildProGradingCssFilter(grading);
    if (proCss) parts.push(proCss);
  }

  // 2. Legacy FX sliders (kept for backwards compatibility)
  if (fx.blurPx > 0) parts.push(`blur(${fx.blurPx.toFixed(1)}px)`);
  if (Math.abs(fx.exposure - 1) > 0.01) parts.push(`brightness(${fx.exposure.toFixed(2)})`);
  if (fx.temperature > 0.02) {
    parts.push(`sepia(${(fx.temperature * 0.35).toFixed(2)}) saturate(${(1 + fx.temperature * 0.12).toFixed(2)})`);
  } else if (fx.temperature < -0.02) {
    parts.push(`hue-rotate(${(fx.temperature * 20).toFixed(1)}deg) saturate(${(1 + Math.abs(fx.temperature) * 0.1).toFixed(2)})`);
  }
  if (fx.sharpness > 0.05) {
    parts.push(`contrast(${(1 + fx.sharpness * 0.25).toFixed(2)})`);
  }
  if (Math.abs(fx.shadows) > 0.02 || Math.abs(fx.highlights) > 0.02) {
    const toneLift = 1 + fx.highlights * 0.16 + fx.shadows * 0.14;
    const toneContrast = 1 + fx.highlights * 0.08 - fx.shadows * 0.1;
    parts.push(`brightness(${toneLift.toFixed(2)}) contrast(${toneContrast.toFixed(2)})`);
  }

  const pushEffectCss = (effectId: StudioEffectId, intensity: number, paramA = 50, paramB = 50) => {
    const a = paramA / 100;
    const b = paramB / 100;
    switch (effectId) {
      case 'beauty':
        parts.push(`brightness(${(1 + intensity * (0.06 + a * 0.08)).toFixed(2)}) contrast(${(1 - intensity * (0.04 + b * 0.06)).toFixed(2)}) saturate(${(1 + intensity * 0.08).toFixed(2)})`);
        break;
      case 'retro':
        parts.push(`sepia(${((0.35 + a * 0.25) * intensity).toFixed(2)}) contrast(${(1 - 0.08 * intensity).toFixed(2)}) hue-rotate(${((-6 - b * 12) * intensity).toFixed(1)}deg)`);
        break;
      case 'vintage':
        parts.push(`sepia(${((0.45 + a * 0.3) * intensity).toFixed(2)}) brightness(${(1 + 0.05 * intensity).toFixed(2)}) saturate(${(1 - (0.18 + b * 0.2) * intensity).toFixed(2)})`);
        break;
      case 'cinematic':
        parts.push(`contrast(${(1 + (0.16 + a * 0.22) * intensity).toFixed(2)}) saturate(${(1 - (0.1 + b * 0.16) * intensity).toFixed(2)}) brightness(${(1 - 0.05 * intensity).toFixed(2)})`);
        break;
      case 'glow':
        parts.push(`brightness(${(1 + (0.1 + a * 0.16) * intensity).toFixed(2)}) saturate(${(1 + (0.12 + b * 0.22) * intensity).toFixed(2)})`);
        break;
      case 'blur':
        parts.push(`blur(${(intensity * (1.5 + a * 8.5)).toFixed(1)}px)`);
        break;
      case 'glitch':
        parts.push(`hue-rotate(${(intensity * (25 + a * 90)).toFixed(0)}deg) contrast(${(1 + (0.2 + b * 0.35) * intensity).toFixed(2)}) saturate(${(1 + 0.38 * intensity).toFixed(2)})`);
        break;
      case 'neon':
        parts.push(`saturate(${(1 + (0.55 + a * 0.65) * intensity).toFixed(2)}) contrast(${(1 + (0.2 + b * 0.25) * intensity).toFixed(2)}) hue-rotate(${(-12 - a * 24) * intensity}deg)`);
        break;
      case 'vhs':
        parts.push(`contrast(${(1 + 0.12 * intensity).toFixed(2)}) saturate(${(1 - 0.14 * intensity + b * 0.1).toFixed(2)}) sepia(${(0.18 * intensity).toFixed(2)}) blur(${(intensity * a * 1.1).toFixed(1)}px)`);
        break;
      case 'film-grain':
        parts.push(`contrast(${(1 + (0.08 + a * 0.14) * intensity).toFixed(2)}) brightness(${(1 - 0.03 * intensity).toFixed(2)})`);
        break;
      case 'light-leaks':
        parts.push(`brightness(${(1 + (0.08 + a * 0.12) * intensity).toFixed(2)}) saturate(${(1 + (0.1 + b * 0.18) * intensity).toFixed(2)})`);
        break;
      case 'motion-blur':
        parts.push(`blur(${(intensity * (0.8 + a * 4.2)).toFixed(1)}px) brightness(${(1 + 0.04 * intensity).toFixed(2)})`);
        break;
      case 'dreamy':
        parts.push(`brightness(${(1 + (0.1 + a * 0.12) * intensity).toFixed(2)}) contrast(${(1 - (0.08 + b * 0.1) * intensity).toFixed(2)}) blur(${(intensity * 1.2).toFixed(1)}px)`);
        break;
      case 'lens-effects':
        parts.push(`contrast(${(1 + (0.1 + a * 0.18) * intensity).toFixed(2)}) saturate(${(1 + 0.1 * intensity).toFixed(2)})`);
        break;
      case 'chromatic-aberration':
        parts.push(`contrast(${(1 + (0.14 + b * 0.2) * intensity).toFixed(2)}) saturate(${(1 + (0.18 + a * 0.22) * intensity).toFixed(2)})`);
        break;
      case 'color':
        parts.push(`saturate(${(1 + 0.55 * intensity).toFixed(2)}) brightness(${(1 + 0.04 * intensity).toFixed(2)})`);
        break;
      case 'light':
        parts.push(`brightness(${(1 + 0.2 * intensity).toFixed(2)}) contrast(${(1 - 0.08 * intensity).toFixed(2)})`);
        break;
      case 'creative':
        parts.push(`hue-rotate(${(130 * intensity).toFixed(0)}deg) saturate(${(1 + 0.3 * intensity).toFixed(2)})`);
        break;
      default:
        break;
    }
  };

  if (fx.effectStack && fx.effectStack.length > 0) {
    fx.effectStack.forEach((item) => {
      if (!item.enabled || item.intensity <= 0.02) return;
      pushEffectCss(
        item.effectId,
        Math.min(1, Math.max(0, item.intensity)),
        item.paramA ?? 50,
        item.paramB ?? 50
      );
    });
  } else {
    const intensity = Math.min(1, Math.max(0, fx.effectIntensity ?? 0.7));
    if (fx.activeEffectId && fx.activeEffectId !== 'none' && intensity > 0.02) {
      pushEffectCss(fx.activeEffectId, intensity, 50, 50);
    }
  }
  return parts.join(' ');
}

export function loadFavoriteFilters(): StudioFilterPreset[] {
  const list = safeReadJson<unknown>(KEYS.favFilters, []);
  return Array.isArray(list) ? (list as StudioFilterPreset[]) : [];
}

export function toggleFavoriteFilter(presetId: StudioFilterPreset): StudioFilterPreset[] {
  const current = loadFavoriteFilters();
  const next = current.includes(presetId)
    ? current.filter((id) => id !== presetId)
    : [...current, presetId];
  safeWriteJson(KEYS.favFilters, next);
  return next;
}

export function loadFavoriteTracks(): StudioStoredTrack[] {
  const list = safeReadJson<unknown>(KEYS.favTracks, []);
  return Array.isArray(list) ? (list as StudioStoredTrack[]) : [];
}

export function toggleFavoriteTrack(track: Omit<StudioStoredTrack, 'usedAt'>): StudioStoredTrack[] {
  const current = loadFavoriteTracks();
  const exists = current.some((t) => t.id === track.id);
  const next = exists
    ? current.filter((t) => t.id !== track.id)
    : [{ ...track, usedAt: Date.now() }, ...current].slice(0, 30);
  safeWriteJson(KEYS.favTracks, next);
  return next;
}

export function loadRecentTracks(): StudioStoredTrack[] {
  const list = safeReadJson<unknown>(KEYS.recentTracks, []);
  return Array.isArray(list) ? (list as StudioStoredTrack[]) : [];
}

export function pushRecentTrack(track: Omit<StudioStoredTrack, 'usedAt'>): StudioStoredTrack[] {
  const current = loadRecentTracks().filter((t) => t.id !== track.id);
  const next = [{ ...track, usedAt: Date.now() }, ...current].slice(0, 12);
  safeWriteJson(KEYS.recentTracks, next);
  return next;
}

export function loadExportQuality(): StudioExportQuality {
  const raw = safeReadJson<string>(KEYS.exportQuality, '1080p');
  if (raw === '720p' || raw === '1080p' || raw === '1440p' || raw === '4k') return raw;
  return '1080p';
}

export function saveExportQuality(q: StudioExportQuality): void {
  safeWriteJson(KEYS.exportQuality, q);
}

export function loadStudioAutosave(): StudioAutosaveSnapshot | null {
  const snap = safeReadJson<StudioAutosaveSnapshot | null>(KEYS.autosave, null);
  if (!snap || typeof snap.savedAt !== 'number') return null;
  return snap;
}

export function saveStudioAutosave(snapshot: StudioAutosaveSnapshot): void {
  safeWriteJson(KEYS.autosave, snapshot);
}

export function clearStudioAutosave(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(KEYS.autosave);
  } catch {
    // ignore
  }
}

export function loadFavoriteProFilters(): string[] {
  const list = safeReadJson<unknown>(KEYS.favProFilters, []);
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
}

export function toggleFavoriteProFilter(filterId: string): string[] {
  const current = loadFavoriteProFilters();
  const next = current.includes(filterId)
    ? current.filter((id) => id !== filterId)
    : [...current, filterId];
  safeWriteJson(KEYS.favProFilters, next);
  return next;
}

export function loadCustomFilterPresets(): StudioUserFilterPreset[] {
  const list = safeReadJson<unknown>(KEYS.customPresets, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter(
      (item): item is StudioUserFilterPreset =>
        Boolean(item && typeof item === 'object' && typeof (item as StudioUserFilterPreset).id === 'string')
    )
    .map((p) => ({
      ...p,
      adjustments: normalizeColorAdjustments(p.adjustments),
    }));
}

export function saveCustomFilterPreset(input: {
  name: string;
  proFilterId: string;
  filterIntensity: number;
  adjustments: StudioColorAdjustments;
}): StudioUserFilterPreset[] {
  const current = loadCustomFilterPresets();
  const now = Date.now();
  const preset: StudioUserFilterPreset = {
    id: `preset_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: input.name.trim().slice(0, 48) || 'Mój preset',
    proFilterId: input.proFilterId || 'original',
    filterIntensity: Math.min(100, Math.max(0, Math.round(input.filterIntensity))),
    adjustments: normalizeColorAdjustments(input.adjustments),
    createdAt: now,
    updatedAt: now,
  };
  const next = [preset, ...current].slice(0, 50);
  safeWriteJson(KEYS.customPresets, next);
  return next;
}

export function updateCustomFilterPreset(
  presetId: string,
  patch: Partial<Pick<StudioUserFilterPreset, 'name' | 'proFilterId' | 'filterIntensity' | 'adjustments'>>
): StudioUserFilterPreset[] {
  const current = loadCustomFilterPresets();
  const next = current.map((p) =>
    p.id === presetId
      ? {
          ...p,
          ...(patch.name !== undefined ? { name: patch.name.trim().slice(0, 48) || p.name } : {}),
          ...(patch.proFilterId !== undefined ? { proFilterId: patch.proFilterId } : {}),
          ...(patch.filterIntensity !== undefined
            ? { filterIntensity: Math.min(100, Math.max(0, Math.round(patch.filterIntensity))) }
            : {}),
          ...(patch.adjustments !== undefined
            ? { adjustments: normalizeColorAdjustments(patch.adjustments) }
            : {}),
          updatedAt: Date.now(),
        }
      : p
  );
  safeWriteJson(KEYS.customPresets, next);
  return next;
}

export function deleteCustomFilterPreset(presetId: string): StudioUserFilterPreset[] {
  const current = loadCustomFilterPresets();
  const next = current.filter((p) => p.id !== presetId);
  safeWriteJson(KEYS.customPresets, next);
  return next;
}

export function loadRecentProFilters(): string[] {
  const list = safeReadJson<unknown>(KEYS.recentProFilters, []);
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
}

export function pushRecentProFilter(filterId: string): string[] {
  if (!filterId || filterId === 'original') return loadRecentProFilters();
  const current = loadRecentProFilters().filter((id) => id !== filterId);
  const next = [filterId, ...current].slice(0, 20);
  safeWriteJson(KEYS.recentProFilters, next);
  return next;
}

export function loadEffectHistory(): StudioEffectHistoryEntry[] {
  const list = safeReadJson<unknown>(KEYS.effectHistory, []);
  return Array.isArray(list) ? (list as StudioEffectHistoryEntry[]) : [];
}

export function pushEffectHistory(entry: Omit<StudioEffectHistoryEntry, 'id' | 'appliedAt'>): StudioEffectHistoryEntry[] {
  const current = loadEffectHistory().filter((x) => x.effectId !== entry.effectId);
  const next: StudioEffectHistoryEntry[] = [
    { ...entry, id: `fxh_${Date.now().toString(36)}`, appliedAt: Date.now() },
    ...current,
  ].slice(0, 20);
  safeWriteJson(KEYS.effectHistory, next);
  return next;
}

export function loadEffectCombos(): StudioEffectComboPreset[] {
  const list = safeReadJson<unknown>(KEYS.effectCombos, []);
  return Array.isArray(list) ? (list as StudioEffectComboPreset[]) : [];
}

export function saveEffectCombo(name: string, items: StudioEffectStackItem[]): StudioEffectComboPreset[] {
  const current = loadEffectCombos();
  const preset: StudioEffectComboPreset = {
    id: `fxc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    name: name.trim().slice(0, 48) || 'Moja kombinacja',
    items: items.map((i) => ({ ...i })),
    createdAt: Date.now(),
  };
  const next = [preset, ...current].slice(0, 30);
  safeWriteJson(KEYS.effectCombos, next);
  return next;
}

export function deleteEffectCombo(comboId: string): StudioEffectComboPreset[] {
  const next = loadEffectCombos().filter((c) => c.id !== comboId);
  safeWriteJson(KEYS.effectCombos, next);
  return next;
}

export function loadExportPresets(): StudioExportPreset[] {
  const list = safeReadJson<unknown>(KEYS.exportPresets, []);
  return Array.isArray(list) ? (list as StudioExportPreset[]) : [];
}

export function saveExportPreset(preset: Omit<StudioExportPreset, 'id' | 'createdAt'>): StudioExportPreset[] {
  const current = loadExportPresets();
  const next: StudioExportPreset[] = [
    { ...preset, id: `exp_${Date.now().toString(36)}`, createdAt: Date.now() },
    ...current,
  ].slice(0, 24);
  safeWriteJson(KEYS.exportPresets, next);
  return next;
}

export function deleteExportPreset(presetId: string): StudioExportPreset[] {
  const next = loadExportPresets().filter((p) => p.id !== presetId);
  safeWriteJson(KEYS.exportPresets, next);
  return next;
}

export function loadCreativeFavs(): string[] {
  const list = safeReadJson<unknown>(KEYS.creativeFavs, []);
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
}

export function toggleCreativeFav(itemKey: string): string[] {
  const current = loadCreativeFavs();
  const next = current.includes(itemKey)
    ? current.filter((id) => id !== itemKey)
    : [itemKey, ...current].slice(0, 100);
  safeWriteJson(KEYS.creativeFavs, next);
  return next;
}

export function loadCreativeRecents(): string[] {
  const list = safeReadJson<unknown>(KEYS.creativeRecents, []);
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
}

export function pushCreativeRecent(itemKey: string): string[] {
  const current = loadCreativeRecents().filter((id) => id !== itemKey);
  const next = [itemKey, ...current].slice(0, 40);
  safeWriteJson(KEYS.creativeRecents, next);
  return next;
}


