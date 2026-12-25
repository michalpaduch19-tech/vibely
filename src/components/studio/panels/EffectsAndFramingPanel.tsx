import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Copy,
  Crown,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Gauge,
  History,
  Layers,
  Library,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import { useLanguage } from '../../../context/LanguageContext';
import {
  StudioAspectRatio,
  StudioFilterPreset,
  StudioTransitionType,
  VibeItem,
} from '../../../types/vibe';
import { STUDIO_FILTER_PRESETS, StudioDraftSegment } from '../../../utils/studio';
import {
  DEFAULT_STUDIO_FX,
  deleteEffectCombo,
  loadEffectCombos,
  loadEffectHistory,
  loadFavoriteFilters,
  pushEffectHistory,
  saveEffectCombo,
  StudioEffectComboPreset,
  StudioEffectHistoryEntry,
  StudioEffectId,
  StudioEffectStackItem,
  StudioFrameId,
  StudioVisualFx,
  toggleFavoriteFilter,
} from '../../../utils/studioPreferences';
import {
  STUDIO_EFFECT_MAP,
  STUDIO_EFFECT_SPECS,
  STUDIO_FRAMES,
} from '../../../data/studioCreativeLibrary';
import { Button } from '../../ui/Button';
import { Select, Switch } from '../../ui/FormControls';
import { StudioProFilterEditor } from '../StudioProFilterEditor';
import { StudioImageExportFormat } from '../../../utils/studioExport';
import { PREMIUM_EFFECT_IDS, StudioPremiumFeatureId } from '../../../data/studioSubscription';

export type EffectsPanelSection =
  | 'all'
  | 'effects'
  | 'filters'
  | 'transitions'
  | 'speed'
  | 'volume'
  | 'background';

interface EffectsAndFramingPanelProps {
  section?: EffectsPanelSection;
  segments: StudioDraftSegment[];
  selectedSegmentId: string | null;
  onSelectSegment: (id: string) => void;
  onUpdateSegment: (id: string, patch: Partial<StudioDraftSegment>) => void;
  onApplyEffectsToAll: (source: StudioDraftSegment) => void;
  visualFx: StudioVisualFx;
  onChangeVisualFx: (next: StudioVisualFx) => void;
  // Optional props for Volume & Background sections
  originalAudioVolume?: number;
  onChangeOriginalAudioVolume?: (val: number) => void;
  musicVolume?: number;
  onChangeMusicVolume?: (val: number) => void;
  hasMusic?: boolean;
  aspectRatio?: StudioAspectRatio;
  onChangeAspectRatio?: (ratio: StudioAspectRatio) => void;
  backdropVariant?: VibeItem['backdropVariant'];
  onChangeBackdropVariant?: (variant: VibeItem['backdropVariant']) => void;
  // Pro Filter Editor controls
  compareOriginal?: boolean;
  onChangeCompareOriginal?: (val: boolean) => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onOpenExportModal?: () => void;
  onQuickExportImage?: (format: StudioImageExportFormat) => void;
  quickExportBusy?: boolean;
  activeVideoElement?: HTMLVideoElement | null;
  onOpenCreativeLibrary?: (initialCategory?: 'effects' | 'filters' | 'transitions' | 'frames' | 'backgrounds') => void;
  isPremium?: boolean;
  onOpenPremium?: () => void;
  onInspectPremiumFeature?: (featureId: StudioPremiumFeatureId) => void;
}

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3];

const TRANSITION_CARDS: Array<{
  id: StudioTransitionType;
  label: string;
  descPl: string;
  descEn: string;
}> = [
  { id: 'cut', label: 'Cut', descPl: 'Natychmiastowe cięcie', descEn: 'Instant cut' },
  { id: 'fade', label: 'Fade', descPl: 'Płynne przenikanie', descEn: 'Smooth dissolve' },
  { id: 'slide-left', label: 'Slide / Wipe', descPl: 'Przesunięcie w bok', descEn: 'Horizontal slide' },
  { id: 'slide-up', label: 'Slide Up', descPl: 'Przesunięcie w górę', descEn: 'Vertical lift' },
  { id: 'zoom-fade', label: 'Zoom / Flash', descPl: 'Dynamiczne przybliżenie', descEn: 'Dynamic zoom' },
];

export function EffectsAndFramingPanel({
  section = 'all',
  segments,
  selectedSegmentId,
  onSelectSegment,
  onUpdateSegment,
  onApplyEffectsToAll,
  visualFx,
  onChangeVisualFx,
  originalAudioVolume = 1,
  onChangeOriginalAudioVolume,
  musicVolume = 0.6,
  onChangeMusicVolume,
  hasMusic = false,
  aspectRatio = '9:16',
  onChangeAspectRatio,
  backdropVariant = 'violet-blue',
  onChangeBackdropVariant,
  compareOriginal = false,
  onChangeCompareOriginal,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onOpenExportModal,
  onQuickExportImage,
  quickExportBusy = false,
  activeVideoElement,
  onOpenCreativeLibrary,
  isPremium = true,
  onOpenPremium,
  onInspectPremiumFeature,
}: EffectsAndFramingPanelProps) {
  const { language, t } = useLanguage();
  const isPl = language === 'pl';
  const [preservePitch, setPreservePitch] = useState(true);
  const [effectHistory, setEffectHistory] = useState<StudioEffectHistoryEntry[]>(() => loadEffectHistory());
  const [effectCombos, setEffectCombos] = useState<StudioEffectComboPreset[]>(() => loadEffectCombos());
  const [newComboName, setNewComboName] = useState('');
  const [showFxHistory, setShowFxHistory] = useState(false);

  const selectedSegment =
    segments.find((s) => s.id === selectedSegmentId) ?? segments[0] ?? null;

  const effectStack: StudioEffectStackItem[] = visualFx.effectStack ?? [];
  const syncStack = (nextStack: StudioEffectStackItem[]) => {
    const firstEnabled = nextStack.find((item) => item.enabled);
    onChangeVisualFx({
      ...visualFx,
      effectStack: nextStack,
      activeEffectId: firstEnabled ? firstEnabled.effectId : 'none',
      effectIntensity: firstEnabled ? firstEnabled.intensity : visualFx.effectIntensity,
    });
  };

  const handleToggleEffectInStack = (effectId: Exclude<StudioEffectId, 'none'>) => {
    const existing = effectStack.find((item) => item.effectId === effectId);
    if (existing) {
      syncStack(effectStack.filter((item) => item.effectId !== effectId));
      return;
    }
    if (effectStack.length >= 6) return;
    const spec = STUDIO_EFFECT_MAP[effectId];
    const nextItem: StudioEffectStackItem = {
      id: `fx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      effectId,
      enabled: true,
      intensity: 0.7,
      paramA: 50,
      paramB: 50,
    };
    const nextStack = [...effectStack, nextItem];
    syncStack(nextStack);
    setEffectHistory(
      pushEffectHistory({
        effectId,
        label: spec ? (isPl ? spec.labelPl : spec.labelEn) : effectId,
        intensity: 0.7,
      })
    );
  };

  const handleUpdateStackItem = (id: string, patch: Partial<StudioEffectStackItem>) => {
    syncStack(effectStack.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleMoveStackItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= effectStack.length) return;
    const next = [...effectStack];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    syncStack(next);
  };

  const handleSaveCombo = () => {
    if (effectStack.length === 0 || !newComboName.trim()) return;
    setEffectCombos(saveEffectCombo(newComboName, effectStack));
    setNewComboName('');
  };

  const handleApplyCombo = (combo: StudioEffectComboPreset) => {
    syncStack(
      combo.items.map((item, idx) => ({
        ...item,
        id: `fx_${Date.now().toString(36)}_${idx}`,
      }))
    );
  };

  // Dedicated Volume Panel (works even before selecting media)
  if (section === 'volume') {
    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#20D6C7]" />
            {isPl ? 'Głośność i miks audio' : 'Volume & Audio Mix'}
          </h3>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            {isPl
              ? 'Balansuj dźwięk oryginalny klipów oraz ścieżkę muzyczną.'
              : 'Balance original clip audio and your background soundtrack.'}
          </p>
        </div>

        <div className="p-4 rounded-[16px] bg-[#1B1B26] border border-[#292936] space-y-4">
          <label className="block space-y-1.5 text-xs text-white">
            <span className="flex justify-between">
              <span>{isPl ? 'Oryginalny dźwięk filmów' : 'Original video audio'}</span>
              <strong className="font-mono-tabular text-[#20D6C7]">
                {Math.round(originalAudioVolume * 100)}%
              </strong>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={originalAudioVolume}
              onChange={(e) => onChangeOriginalAudioVolume?.(Number(e.target.value))}
              className="w-full accent-[#20D6C7]"
            />
          </label>

          {selectedSegment && selectedSegment.kind === 'video' && (
            <label className="block space-y-1.5 text-xs text-white">
              <span className="flex justify-between">
                <span>
                  {isPl ? 'Głośność zaznaczonego klipu' : 'Selected clip volume'}
                </span>
                <strong className="font-mono-tabular text-[#8B5CF6]">
                  {Math.round((selectedSegment.volume ?? 1) * 100)}%
                </strong>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={selectedSegment.volume ?? 1}
                onChange={(e) =>
                  onUpdateSegment(selectedSegment.id, { volume: Number(e.target.value) })
                }
                className="w-full accent-[#8B5CF6]"
              />
            </label>
          )}

          <label className="block space-y-1.5 text-xs text-white">
            <span className="flex justify-between">
              <span>{isPl ? 'Głośność muzyki' : 'Music volume'}</span>
              <strong className="font-mono-tabular text-[#C4B5FD]">
                {Math.round(musicVolume * 100)}%
              </strong>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              disabled={!hasMusic}
              value={musicVolume}
              onChange={(e) => onChangeMusicVolume?.(Number(e.target.value))}
              className="w-full accent-[#8B5CF6] disabled:opacity-40"
            />
          </label>
        </div>
      </div>
    );
  }

  // Dedicated Background & Aspect Ratio Panel
  if (section === 'background') {
    const backdrops: Array<{ id: VibeItem['backdropVariant']; label: string; css: string }> = [
      { id: 'violet-blue', label: 'Vibely Neon', css: 'from-[#8B5CF6] to-[#38BDF8]' },
      { id: 'mint-navy', label: 'Teal Midnight', css: 'from-[#20D6C7] to-[#1e1b4b]' },
      { id: 'lavender-mist', label: 'Lavender Mist', css: 'from-[#C4B5FD] to-[#312E81]' },
      { id: 'none', label: isPl ? 'Czerń #09090D' : 'Pure Dark', css: 'from-[#09090D] to-[#14141C]' },
    ];
    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#8B5CF6]" />
            {isPl ? 'Tło i proporcje kadru' : 'Background & Framing'}
          </h3>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            {isPl
              ? 'Wybierz proporcje rolki oraz kolor tła pod materiałem.'
              : 'Pick your reel aspect ratio and canvas backdrop gradient.'}
          </p>
        </div>

        <div className="p-4 rounded-[16px] bg-[#1B1B26] border border-[#292936] space-y-4">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-white">
              {isPl ? 'Proporcje wideo' : 'Aspect ratio'}
            </span>
            <div className="grid grid-cols-4 gap-2">
              {(['9:16', '16:9', '1:1', '4:5'] as StudioAspectRatio[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onChangeAspectRatio?.(r)}
                  className={`h-10 rounded-[12px] border text-xs font-mono-tabular font-bold cursor-pointer ${
                    aspectRatio === r
                      ? 'bg-[#8B5CF6] text-white border-transparent'
                      : 'bg-[#14141C] text-[#A1A1AA] border-[#292936] hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-white">
              {isPl ? 'Styl tła' : 'Backdrop style'}
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              {backdrops.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onChangeBackdropVariant?.(b.id)}
                  className={`p-2.5 rounded-[12px] border flex items-center gap-2.5 cursor-pointer text-left ${
                    backdropVariant === b.id
                      ? 'border-[#20D6C7] bg-[#20D6C7]/10 text-white'
                      : 'border-[#292936] bg-[#14141C] text-[#A1A1AA]'
                  }`}
                >
                  <span className={`w-8 h-8 rounded-lg bg-gradient-to-br ${b.css} shrink-0 border border-white/15`} />
                  <span className="text-xs font-semibold">{b.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#292936]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">
                {isPl ? 'Ramka kadru' : 'Frame overlay'}
              </span>
              {onOpenCreativeLibrary && (
                <button
                  type="button"
                  onClick={() => onOpenCreativeLibrary('frames')}
                  className="text-[11px] font-semibold text-[#A78BFA] hover:underline cursor-pointer"
                >
                  {isPl ? 'Podgląd w bibliotece' : 'Browse in library'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {STUDIO_FRAMES.map((frame) => {
                const active = (visualFx.frameId ?? 'none') === frame.id;
                const locked = !isPremium && frame.isPremium;
                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => onChangeVisualFx({ ...visualFx, frameId: frame.id as StudioFrameId })}
                    className={`p-2 rounded-[11px] border text-left space-y-1 cursor-pointer ${
                      active
                        ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-white'
                        : locked
                        ? 'border-[#F5C451]/35 bg-[#18171E] text-[#F5C451]'
                        : 'border-[#292936] bg-[#14141C] text-[#9AA2B2] hover:text-white'
                    }`}
                  >
                    <div className={`h-6 rounded bg-gradient-to-br ${frame.gradient} border border-white/10 relative`}>
                      {locked && (
                        <Crown className="w-2.5 h-2.5 text-[#F5C451] absolute top-1 right-1" />
                      )}
                    </div>
                    <p className="text-[10px] font-semibold truncate">{isPl ? frame.labelPl : frame.labelEn}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const showEffects = section === 'all' || section === 'effects';
  const showFilters = section === 'all' || section === 'filters';
  const showTransitions = section === 'all' || section === 'transitions';
  const showSpeed = section === 'all' || section === 'speed';

  const playbackRate = selectedSegment?.playbackRate ?? 1;
  const rotation = selectedSegment?.rotation ?? 0;
  const flipH = Boolean(selectedSegment?.flipH);

  const handleResetEffects = () => {
    if (selectedSegment) {
      onUpdateSegment(selectedSegment.id, {
        filterPreset: 'none',
        brightness: 1,
        contrast: 1,
        saturation: 1,
        playbackRate: 1,
        rotation: 0,
        flipH: false,
      });
    }
    onChangeVisualFx(DEFAULT_STUDIO_FX);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-white">
            {section === 'effects'
              ? isPl
                ? 'Efekty wizualne'
                : 'Visual Effects'
              : section === 'filters'
              ? isPl
                ? 'Filtry kolorystyczne'
                : 'Color Filters'
              : section === 'transitions'
              ? isPl
                ? 'Przejścia między klipami'
                : 'Clip Transitions'
              : section === 'speed'
              ? isPl
                ? 'Prędkość odtwarzania'
                : 'Playback Speed'
              : t.studio.effectsTitle}
          </h3>
          <p className="text-xs text-[#A1A1AA] mt-0.5 leading-relaxed">
            {isPl
              ? 'Wszystkie zmiany są widoczne od razu w podglądzie.'
              : 'All changes preview live on the video stage.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onOpenCreativeLibrary && (
            <button
              type="button"
              onClick={() =>
                onOpenCreativeLibrary(
                  section === 'filters'
                    ? 'filters'
                    : section === 'transitions'
                    ? 'transitions'
                    : 'effects'
                )
              }
              className="h-7 px-2.5 rounded-lg border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 hover:bg-[#8B5CF6]/25 text-[11px] font-semibold text-[#C4B5FD] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Library className="w-3 h-3" />
              <span>{isPl ? 'Biblioteka' : 'Library'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleResetEffects}
            className="text-[11px] font-medium text-[#20D6C7] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            {t.studio.resetEffectsBtn}
          </button>
        </div>
      </div>

      {/* Segment selector */}
      {segments.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {segments.map((seg, idx) => (
            <button
              key={seg.id}
              type="button"
              onClick={() => onSelectSegment(seg.id)}
              className={`min-h-[30px] px-2.5 py-1 rounded-[10px] text-xs font-medium border cursor-pointer whitespace-nowrap shrink-0 ${
                selectedSegment?.id === seg.id
                  ? 'bg-[#8B5CF6] text-white border-transparent'
                  : 'bg-[#1B1B26] text-[#A1A1AA] border-[#292936]'
              }`}
            >
              #{idx + 1} · {seg.kind === 'video' ? 'Wideo' : 'Foto'}
            </button>
          ))}
        </div>
      )}

      {/* 15 Visual Effect Categories + Multi-Effect Stack */}
      {showEffects && (
        <div className="p-3.5 rounded-[16px] bg-[#1B1B26] border border-[#292936] space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
              <Wand2 className="w-3.5 h-3.5 text-[#8B5CF6]" />
              {isPl ? '15 kategorii efektów (łącz do 6)' : '15 Effect Categories (stack up to 6)'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFxHistory((v) => !v)}
                className="text-[11px] font-medium text-[#A78BFA] hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <History className="w-3 h-3" />
                <span>{isPl ? `Historia (${effectHistory.length})` : `History (${effectHistory.length})`}</span>
              </button>
              {(effectStack.length > 0 || visualFx.activeEffectId !== 'none') && (
                <button
                  type="button"
                  onClick={() => syncStack([])}
                  className="text-[11px] text-[#EF4444] hover:underline cursor-pointer"
                >
                  {isPl ? 'Wyczyść' : 'Clear'}
                </button>
              )}
            </div>
          </div>

          {showFxHistory && (
            <div className="rounded-[12px] border border-[#292936] bg-[#0D0E12] p-2.5 space-y-1.5">
              <p className="text-[10px] font-semibold text-[#9AA2B2] uppercase tracking-wide">
                {isPl ? 'Historia zastosowanych efektów' : 'Applied effects history'}
              </p>
              {effectHistory.length === 0 ? (
                <p className="text-[11px] text-[#7E8799]">
                  {isPl ? 'Historia jest pusta — dodaj pierwszy efekt.' : 'History is empty.'}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {effectHistory.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => handleToggleEffectInStack(h.effectId)}
                      className="px-2 py-1 rounded-lg border border-[#262A36] bg-[#14161C] hover:border-[#8B5CF6] text-[10px] font-medium text-[#E2E8F0] cursor-pointer"
                    >
                      + {h.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 15 Effect Category Grid */}
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {STUDIO_EFFECT_SPECS.map((fx) => {
              const inStack = effectStack.some((item) => item.effectId === fx.id);
              const legacyActive = effectStack.length === 0 && visualFx.activeEffectId === fx.id;
              const active = inStack || legacyActive;
              const isFxPremium = fx.isPremium;
              return (
                <button
                  key={fx.id}
                  type="button"
                  onClick={() => handleToggleEffectInStack(fx.id)}
                  title={isPl ? fx.descPl : fx.descEn}
                  className={`relative p-2 rounded-[12px] border text-center space-y-1.5 cursor-pointer transition-all ${
                    active
                      ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 ring-1 ring-[#8B5CF6]/40'
                      : isFxPremium && !isPremium
                      ? 'border-[#F5C451]/30 bg-[#18171E] hover:border-[#F5C451]/60'
                      : 'border-[#292936] bg-[#14141C] hover:border-[#8B5CF6]/50'
                  }`}
                >
                  <div className={`relative h-8 rounded-lg bg-gradient-to-br ${fx.gradient} border border-white/10 overflow-hidden`}>
                    {isFxPremium && !isPremium && (
                      <span className="absolute top-1 right-1 inline-flex items-center px-1 py-0.5 rounded bg-black/75 text-[#F5C451]">
                        <Crown className="w-2.5 h-2.5" />
                      </span>
                    )}
                    {inStack && (
                      <span className="absolute bottom-0.5 left-1 px-1 rounded bg-[#8B5CF6] text-[8px] font-bold text-white">
                        ON
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] font-semibold text-white truncate">
                    {isPl ? fx.labelPl : fx.labelEn}
                  </p>
                </button>
              );
            })}
          </div>

          {!isPremium &&
            effectStack.some((item) => PREMIUM_EFFECT_IDS.has(item.effectId)) && (
              <div className="rounded-[12px] border border-[#F5C451]/35 bg-[#18171E] p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F5C451] inline-flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    <span>{isPl ? 'Podgląd efektu PREMIUM' : 'PREMIUM effect preview'}</span>
                  </p>
                  <p className="text-[11px] text-[#9AA2B2] mt-0.5">
                    {isPl
                      ? 'Testujesz efekt na żywo. Efekty bazowe pozostają darmowe.'
                      : 'Live preview enabled. Core effects remain free.'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => syncStack(effectStack.filter((i) => !PREMIUM_EFFECT_IDS.has(i.effectId)))}
                    className="min-h-[32px] px-2.5 rounded-[9px] border border-[#262A36] bg-[#14161C] text-[11px] text-[#C7CDD8] hover:text-white cursor-pointer"
                  >
                    {isPl ? 'Usuń Pro' : 'Remove Pro'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onInspectPremiumFeature
                        ? onInspectPremiumFeature('pro_effects_anim')
                        : onOpenPremium?.()
                    }
                    className="min-h-[32px] px-2.5 rounded-[9px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Crown className="w-3 h-3" />
                    <span>{isPl ? 'Odblokuj Premium' : 'Unlock Premium'}</span>
                  </button>
                </div>
              </div>
            )}

          {/* Stacked Active Effects with Reorder, Enable/Disable & Individual Parameters */}
          {effectStack.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#292936]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#E2E8F0]">
                  {isPl ? `Stos aktywnych efektów (${effectStack.length}/6)` : `Active effect stack (${effectStack.length}/6)`}
                </span>
                {segments.length > 1 && selectedSegment && (
                  <button
                    type="button"
                    onClick={() => onApplyEffectsToAll(selectedSegment)}
                    className="text-[10px] font-semibold text-[#20D6C7] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{isPl ? 'Kopiuj na klipy' : 'Copy to clips'}</span>
                  </button>
                )}
              </div>

              {effectStack.map((item, idx) => {
                const spec = STUDIO_EFFECT_MAP[item.effectId];
                return (
                  <div
                    key={item.id}
                    className={`rounded-[12px] border p-2.5 space-y-2 ${
                      item.enabled
                        ? 'border-[#8B5CF6]/45 bg-[#14141C]'
                        : 'border-[#262A36] bg-[#0D0E12] opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5 min-w-0">
                        <span className="font-mono-tabular text-[10px] text-[#9AA2B2]">#{idx + 1}</span>
                        <span className="truncate">{spec ? (isPl ? spec.labelPl : spec.labelEn) : item.effectId}</span>
                        {spec?.isPremium && <Crown className="w-3 h-3 text-[#F5C451] shrink-0" />}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveStackItem(idx, -1)}
                          aria-label={isPl ? 'Przesuń wyżej' : 'Move up'}
                          className="w-6 h-6 rounded border border-[#262A36] bg-[#1B1B26] text-[#9AA2B2] hover:text-white disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === effectStack.length - 1}
                          onClick={() => handleMoveStackItem(idx, 1)}
                          aria-label={isPl ? 'Przesuń niżej' : 'Move down'}
                          className="w-6 h-6 rounded border border-[#262A36] bg-[#1B1B26] text-[#9AA2B2] hover:text-white disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateStackItem(item.id, { enabled: !item.enabled })}
                          aria-label={item.enabled ? (isPl ? 'Wyłącz efekt' : 'Disable effect') : (isPl ? 'Włącz efekt' : 'Enable effect')}
                          className="w-6 h-6 rounded border border-[#262A36] bg-[#1B1B26] text-[#A78BFA] hover:text-white inline-flex items-center justify-center cursor-pointer"
                        >
                          {item.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-[#7E8799]" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => syncStack(effectStack.filter((x) => x.id !== item.id))}
                          aria-label={isPl ? 'Usuń efekt' : 'Remove effect'}
                          className="w-6 h-6 rounded border border-[#262A36] bg-[#1B1B26] text-rose-400 hover:bg-rose-500/20 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[10px] text-[#9AA2B2]">
                      <label className="space-y-0.5">
                        <span className="flex justify-between">
                          <span>{isPl ? 'Intensywność' : 'Intensity'}</span>
                          <strong className="font-mono-tabular text-[#20D6C7]">
                            {Math.round(item.intensity * 100)}%
                          </strong>
                        </span>
                        <input
                          type="range"
                          min={0.05}
                          max={1}
                          step={0.05}
                          value={item.intensity}
                          onChange={(e) => handleUpdateStackItem(item.id, { intensity: Number(e.target.value) })}
                          className="w-full accent-[#20D6C7]"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="flex justify-between">
                          <span className="truncate">{spec ? (isPl ? spec.paramALabelPl : spec.paramALabelEn) : 'Param A'}</span>
                          <strong className="font-mono-tabular text-[#C4B5FD]">{Math.round(item.paramA)}%</strong>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={item.paramA}
                          onChange={(e) => handleUpdateStackItem(item.id, { paramA: Number(e.target.value) })}
                          className="w-full accent-[#8B5CF6]"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="flex justify-between">
                          <span className="truncate">{spec ? (isPl ? spec.paramBLabelPl : spec.paramBLabelEn) : 'Param B'}</span>
                          <strong className="font-mono-tabular text-[#F5C451]">{Math.round(item.paramB)}%</strong>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={item.paramB}
                          onChange={(e) => handleUpdateStackItem(item.id, { paramB: Number(e.target.value) })}
                          className="w-full accent-[#F5C451]"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}

              {/* Save Custom Effect Combination */}
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newComboName}
                  onChange={(e) => setNewComboName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveCombo();
                  }}
                  placeholder={isPl ? 'Nazwij kombinację efektów...' : 'Name this effect combo...'}
                  className="flex-1 h-8 px-2.5 rounded-lg bg-[#0D0E12] border border-[#292936] text-[11px] text-white placeholder:text-[#7E8799] focus:outline-none focus:border-[#8B5CF6]"
                />
                <button
                  type="button"
                  disabled={!newComboName.trim()}
                  onClick={handleSaveCombo}
                  className="h-8 px-3 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-40 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isPl ? 'Zapisz' : 'Save'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Saved Combinations List */}
          {effectCombos.length > 0 && (
            <div className="pt-2 border-t border-[#292936] space-y-1.5">
              <p className="text-[11px] font-semibold text-[#C4B5FD] inline-flex items-center gap-1">
                <Bookmark className="w-3 h-3" />
                <span>{isPl ? 'Zapisane kombinacje' : 'Saved combinations'}</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {effectCombos.map((combo) => (
                  <div
                    key={combo.id}
                    className="inline-flex items-center rounded-lg border border-[#292936] bg-[#14141C] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => handleApplyCombo(combo)}
                      className="px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#8B5CF6]/20 cursor-pointer"
                    >
                      {combo.name} ({combo.items.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setEffectCombos(deleteEffectCombo(combo.id))}
                      aria-label={isPl ? 'Usuń kombinację' : 'Delete combo'}
                      className="px-1.5 py-1 text-[#9AA2B2] hover:text-rose-400 cursor-pointer border-l border-[#292936]"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Blur / Vignette / Grain / Letterbox */}
          <div className="pt-2 border-t border-[#292936] grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 text-[11px] text-[#A1A1AA]">
              <span className="flex justify-between">
                <span>{isPl ? 'Rozmycie' : 'Blur'}</span>
                <strong className="font-mono-tabular text-white">{visualFx.blurPx.toFixed(1)}px</strong>
              </span>
              <input
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={visualFx.blurPx}
                onChange={(e) => onChangeVisualFx({ ...visualFx, blurPx: Number(e.target.value) })}
                className="w-full accent-[#8B5CF6]"
              />
            </label>
            <label className="space-y-1 text-[11px] text-[#A1A1AA]">
              <span className="flex justify-between">
                <span>{isPl ? 'Winieta' : 'Vignette'}</span>
                <strong className="font-mono-tabular text-white">{Math.round(visualFx.vignette * 100)}%</strong>
              </span>
              <input
                type="range"
                min={0}
                max={0.85}
                step={0.05}
                value={visualFx.vignette}
                onChange={(e) => onChangeVisualFx({ ...visualFx, vignette: Number(e.target.value) })}
                className="w-full accent-[#20D6C7]"
              />
            </label>
            <label className="space-y-1 text-[11px] text-[#A1A1AA]">
              <span className="flex justify-between">
                <span>{isPl ? 'Ziarno' : 'Grain'}</span>
                <strong className="font-mono-tabular text-white">{Math.round(visualFx.grain * 100)}%</strong>
              </span>
              <input
                type="range"
                min={0}
                max={0.45}
                step={0.05}
                value={visualFx.grain}
                onChange={(e) => onChangeVisualFx({ ...visualFx, grain: Number(e.target.value) })}
                className="w-full accent-[#C4B5FD]"
              />
            </label>
          </div>
          <Switch
            id="studio-fx-letterbox"
            checked={visualFx.letterbox}
            onChange={(checked) => onChangeVisualFx({ ...visualFx, letterbox: checked })}
            label={isPl ? 'Kinowe czarne pasy (Letterbox)' : 'Cinematic letterbox bars'}
          />
        </div>
      )}

      {/* Professional Instagram/VSCO-style Filter System (50 filters, 15 adjustments, Presets, Compare) */}
      {showFilters && (
        <StudioProFilterEditor
          language={isPl ? 'pl' : 'en'}
          visualFx={visualFx}
          onChangeVisualFx={onChangeVisualFx}
          selectedSegment={selectedSegment}
          segmentsCount={segments.length}
          compareOriginal={compareOriginal}
          onChangeCompareOriginal={(val) => onChangeCompareOriginal?.(val)}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={onUndo}
          onRedo={onRedo}
          onApplyToAllClips={
            selectedSegment ? () => onApplyEffectsToAll(selectedSegment) : undefined
          }
          onResetAll={handleResetEffects}
          onOpenExportModal={onOpenExportModal}
          onQuickExportImage={onQuickExportImage}
          quickExportBusy={quickExportBusy}
          activeVideoElement={activeVideoElement}
          isPremium={isPremium}
          onOpenPremium={onOpenPremium}
          onInspectPremiumFeature={onInspectPremiumFeature}
        />
      )}

      {/* Transitions */}
      {showTransitions && (
        <div className="p-3.5 rounded-[16px] bg-[#1B1B26] border border-[#292936] space-y-3">
          {!selectedSegment ? (
            <p className="text-xs text-[#A1A1AA]">
              {isPl ? 'Dodaj klipy na oś czasu, aby ustawić przejście.' : 'Add clips to configure transitions.'}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {TRANSITION_CARDS.map((tr) => {
                  const active = (selectedSegment.transition ?? 'fade') === tr.id;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => onUpdateSegment(selectedSegment.id, { transition: tr.id })}
                      className={`p-3 rounded-[12px] border text-left cursor-pointer ${
                        active
                          ? 'border-[#20D6C7] bg-[#20D6C7]/15 text-white'
                          : 'border-[#292936] bg-[#14141C] text-[#A1A1AA] hover:text-white'
                      }`}
                    >
                      <p className="text-xs font-bold">{tr.label}</p>
                      <p className="text-[11px] opacity-80">{isPl ? tr.descPl : tr.descEn}</p>
                    </button>
                  );
                })}
              </div>

              <label className="block space-y-1 text-[11px] text-[#A1A1AA]">
                <span className="flex justify-between">
                  <span>{isPl ? 'Czas trwania przejścia' : 'Transition duration'}</span>
                  <strong className="font-mono-tabular text-[#20D6C7]">
                    {(selectedSegment.transitionDuration ?? 0.35).toFixed(2)}s
                  </strong>
                </span>
                <input
                  type="range"
                  min={0.15}
                  max={1.2}
                  step={0.05}
                  value={selectedSegment.transitionDuration ?? 0.35}
                  onChange={(e) =>
                    onUpdateSegment(selectedSegment.id, {
                      transitionDuration: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#20D6C7]"
                />
              </label>

              <Select
                id="studio-effects-transition-select"
                label={isPl ? 'Szybki wybór przejścia' : 'Quick transition select'}
                value={selectedSegment.transition ?? 'fade'}
                onChange={(e) =>
                  onUpdateSegment(selectedSegment.id, {
                    transition: e.target.value as StudioTransitionType,
                  })
                }
                options={[
                  { value: 'cut', label: 'Cut' },
                  { value: 'fade', label: 'Fade' },
                  { value: 'slide-left', label: 'Slide / Wipe' },
                  { value: 'slide-up', label: 'Slide Up' },
                  { value: 'zoom-fade', label: 'Zoom / Flash' },
                ]}
              />
            </>
          )}
        </div>
      )}

      {/* Speed & Transform */}
      {showSpeed && (
        <div className="p-3.5 rounded-[16px] bg-[#1B1B26] border border-[#292936] space-y-3">
          {!selectedSegment ? (
            <p className="text-xs text-[#A1A1AA]">
              {isPl ? 'Wybierz klip wideo, aby zmienić prędkość.' : 'Select a clip to adjust speed.'}
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs font-semibold text-white">
                <span className="inline-flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-[#20D6C7]" />
                  {isPl ? 'Prędkość (0.25x – 3x)' : 'Speed (0.25x – 3x)'}
                </span>
                <span className="text-[11px] font-mono-tabular text-[#20D6C7]">
                  {playbackRate}x
                </span>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                {SPEED_OPTIONS.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => onUpdateSegment(selectedSegment.id, { playbackRate: rate })}
                    className={`min-h-[34px] rounded-[10px] text-[11px] font-mono-tabular font-bold border cursor-pointer ${
                      Math.abs(playbackRate - rate) < 0.01
                        ? 'bg-[#8B5CF6] text-white border-transparent'
                        : 'bg-[#14141C] text-[#A1A1AA] border-[#292936] hover:text-white'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>

              <Switch
                id="studio-speed-pitch"
                checked={preservePitch}
                onChange={setPreservePitch}
                label={isPl ? 'Zachowaj wysokość dźwięku (Pitch)' : 'Preserve audio pitch'}
              />

              {playbackRate > 2 && (
                <p className="text-[11px] text-amber-300">
                  {isPl
                    ? 'Podgląd i eksport obsługują 3x; zapis w chmurze automatycznie dostosowuje wartość do limitu 2x.'
                    : 'Preview and export support 3x; cloud draft saves cap metadata at 2x.'}
                </p>
              )}

              <div className="pt-2 border-t border-[#292936] flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<RotateCw className="w-3.5 h-3.5" />}
                  onClick={() =>
                    onUpdateSegment(selectedSegment.id, {
                      rotation: (((rotation + 90) % 360) as 0 | 90 | 180 | 270),
                    })
                  }
                >
                  {isPl ? `Obróć (${rotation}°)` : `Rotate (${rotation}°)`}
                </Button>
                <Button
                  size="sm"
                  variant={flipH ? 'primary' : 'secondary'}
                  leftIcon={<FlipHorizontal2 className="w-3.5 h-3.5" />}
                  onClick={() => onUpdateSegment(selectedSegment.id, { flipH: !flipH })}
                >
                  {isPl ? 'Odbij poziomo' : 'Flip H'}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
