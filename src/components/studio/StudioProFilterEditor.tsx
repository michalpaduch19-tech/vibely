import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Aperture,
  ArrowUpDown,
  Bookmark,
  Check,
  Contrast,
  Copy,
  Crown,
  Download,
  Droplets,
  Eye,
  Film,
  Flame,
  Focus,
  Layers,
  List,
  Moon,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  SunDim,
  Thermometer,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  buildProFilterThumbnailCss,
  buildProGradingCssFilter,
  computeEffectiveProGrading,
  DEFAULT_COLOR_ADJUSTMENTS,
  getProFilterById,
  hasAnyColorAdjustments,
  PRO_FILTER_CATEGORIES,
  ProFilterCategory,
  STUDIO_PRO_FILTERS,
  StudioColorAdjustments,
} from '../../data/studioProFilters';
import {
  deleteCustomFilterPreset,
  loadCustomFilterPresets,
  loadFavoriteProFilters,
  loadRecentProFilters,
  pushRecentProFilter,
  saveCustomFilterPreset,
  StudioUserFilterPreset,
  StudioVisualFx,
  toggleFavoriteProFilter,
  updateCustomFilterPreset,
} from '../../utils/studioPreferences';
import { StudioDraftSegment } from '../../utils/studio';
import { StudioImageExportFormat } from '../../utils/studioExport';
import { StudioPremiumFeatureId } from '../../data/studioSubscription';

type EditorTab = 'filters' | 'adjust' | 'presets';
type CategoryFilter = 'all' | 'favorites' | 'recent' | ProFilterCategory;
type FilterSortMode = 'default' | 'name' | 'favorites' | 'category' | 'recent';
type AdjustKey = keyof StudioColorAdjustments;

const PREMIUM_FILTER_CATEGORIES: ProFilterCategory[] = ['cinematic', 'moody', 'vintage'];
const FREE_ADJUST_KEYS: AdjustKey[] = [
  'brightness',
  'contrast',
  'saturation',
  'exposure',
  'vignette',
];

interface AdjustmentMeta {
  key: AdjustKey;
  labelPl: string;
  labelEn: string;
  min: number;
  max: number;
  group: 'light' | 'color' | 'detail';
  accent: string;
  icon: React.ReactNode;
}

const ADJUSTMENT_CONTROLS: AdjustmentMeta[] = [
  // Light
  { key: 'brightness', labelPl: 'Jasność', labelEn: 'Brightness', min: -100, max: 100, group: 'light', accent: '#FBBF24', icon: <Sun className="w-4 h-4" /> },
  { key: 'exposure', labelPl: 'Ekspozycja', labelEn: 'Exposure', min: -100, max: 100, group: 'light', accent: '#FDE68A', icon: <Aperture className="w-4 h-4" /> },
  { key: 'contrast', labelPl: 'Kontrast', labelEn: 'Contrast', min: -100, max: 100, group: 'light', accent: '#20D6C7', icon: <Contrast className="w-4 h-4" /> },
  { key: 'highlights', labelPl: 'Światła', labelEn: 'Highlights', min: -100, max: 100, group: 'light', accent: '#FFFFFF', icon: <SunDim className="w-4 h-4" /> },
  { key: 'shadows', labelPl: 'Cienie', labelEn: 'Shadows', min: -100, max: 100, group: 'light', accent: '#94A3B8', icon: <Moon className="w-4 h-4" /> },
  { key: 'whites', labelPl: 'Biele', labelEn: 'Whites', min: -100, max: 100, group: 'light', accent: '#E2E8F0', icon: <Sparkles className="w-4 h-4" /> },
  { key: 'blacks', labelPl: 'Czernie', labelEn: 'Blacks', min: -100, max: 100, group: 'light', accent: '#64748B', icon: <Layers className="w-4 h-4" /> },
  // Color
  { key: 'saturation', labelPl: 'Nasycenie', labelEn: 'Saturation', min: -100, max: 100, group: 'color', accent: '#8B5CF6', icon: <Droplets className="w-4 h-4" /> },
  { key: 'temperature', labelPl: 'Temperatura', labelEn: 'Temperature', min: -100, max: 100, group: 'color', accent: '#F59E0B', icon: <Thermometer className="w-4 h-4" /> },
  { key: 'tint', labelPl: 'Odcień', labelEn: 'Tint', min: -100, max: 100, group: 'color', accent: '#D946EF', icon: <Flame className="w-4 h-4" /> },
  // Detail & Film
  { key: 'sharpness', labelPl: 'Ostrość', labelEn: 'Sharpness', min: 0, max: 100, group: 'detail', accent: '#38BDF8', icon: <Focus className="w-4 h-4" /> },
  { key: 'clarity', labelPl: 'Klarowność', labelEn: 'Clarity', min: 0, max: 100, group: 'detail', accent: '#20D6C7', icon: <Eye className="w-4 h-4" /> },
  { key: 'fade', labelPl: 'Wyblaknięcie', labelEn: 'Fade', min: 0, max: 100, group: 'detail', accent: '#C4B5FD', icon: <Layers className="w-4 h-4" /> },
  { key: 'grain', labelPl: 'Ziarno', labelEn: 'Grain', min: 0, max: 100, group: 'detail', accent: '#A1A1AA', icon: <Film className="w-4 h-4" /> },
  { key: 'vignette', labelPl: 'Winieta', labelEn: 'Vignette', min: 0, max: 100, group: 'detail', accent: '#6366F1', icon: <Aperture className="w-4 h-4" /> },
];

interface StudioProFilterEditorProps {
  language: 'pl' | 'en';
  visualFx: StudioVisualFx;
  onChangeVisualFx: (next: StudioVisualFx) => void;
  selectedSegment: StudioDraftSegment | null;
  segmentsCount: number;
  compareOriginal: boolean;
  onChangeCompareOriginal: (val: boolean) => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onApplyToAllClips?: () => void;
  onResetAll: () => void;
  onOpenExportModal?: () => void;
  onQuickExportImage?: (format: StudioImageExportFormat) => void;
  quickExportBusy?: boolean;
  activeVideoElement?: HTMLVideoElement | null;
  isPremium?: boolean;
  onOpenPremium?: () => void;
  onInspectPremiumFeature?: (featureId: StudioPremiumFeatureId) => void;
}

export function StudioProFilterEditor({
  language,
  visualFx,
  onChangeVisualFx,
  selectedSegment,
  segmentsCount,
  compareOriginal,
  onChangeCompareOriginal,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onApplyToAllClips,
  onResetAll,
  onOpenExportModal,
  onQuickExportImage,
  quickExportBusy = false,
  activeVideoElement,
  isPremium = true,
  onOpenPremium,
  onInspectPremiumFeature,
}: StudioProFilterEditorProps) {
  const isPl = language === 'pl';
  const [editorTab, setEditorTab] = useState<EditorTab>('filters');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [activeAdjustKey, setActiveAdjustKey] = useState<AdjustKey>('brightness');
  const [showAllSliders, setShowAllSliders] = useState(false);

  const [favIds, setFavIds] = useState<string[]>(() => loadFavoriteProFilters());
  const [recentIds, setRecentIds] = useState<string[]>(() => loadRecentProFilters());
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<FilterSortMode>('default');
  const [presets, setPresets] = useState<StudioUserFilterPreset[]>(() => loadCustomFilterPresets());
  const [newPresetName, setNewPresetName] = useState('');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [editingPresetName, setEditingPresetName] = useState('');
  const [presetFeedback, setPresetFeedback] = useState<string | null>(null);

  // Capture a lightweight thumbnail frame if active segment is video
  const [videoThumbUrl, setVideoThumbUrl] = useState<string | null>(null);
  const lastCapturedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!selectedSegment) {
      setVideoThumbUrl(null);
      lastCapturedUrlRef.current = null;
      return;
    }
    if (selectedSegment.kind === 'image') {
      setVideoThumbUrl(selectedSegment.url);
      lastCapturedUrlRef.current = selectedSegment.url;
      return;
    }
    const vid = activeVideoElement;
    if (!vid || vid.readyState < 2 || lastCapturedUrlRef.current === selectedSegment.url) return;
    try {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 160;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const vw = vid.videoWidth || 160;
      const vh = vid.videoHeight || 160;
      const side = Math.min(vw, vh);
      ctx.drawImage(vid, (vw - side) / 2, (vh - side) / 2, side, side, 0, 0, 160, 160);
      setVideoThumbUrl(c.toDataURL('image/jpeg', 0.72));
      lastCapturedUrlRef.current = selectedSegment.url;
    } catch {
      // Ignore CORS capture issues; swatches remain crisp
    }
  }, [selectedSegment, activeVideoElement]);

  const activeFilterId = visualFx.proFilterId || 'original';
  const activeFilterDef = getProFilterById(activeFilterId);
  const filterIntensity = visualFx.filterIntensity ?? 100;
  const adjustments: StudioColorAdjustments = useMemo(
    () => ({
      ...DEFAULT_COLOR_ADJUSTMENTS,
      ...(visualFx.colorAdjustments ?? {}),
    }),
    [visualFx.colorAdjustments]
  );

  const isModified = hasAnyColorAdjustments(activeFilterId, adjustments);

  const visibleFilters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = STUDIO_PRO_FILTERS.filter((f) => {
      if (category === 'favorites' && !favIds.includes(f.id)) return false;
      if (category === 'recent' && !recentIds.includes(f.id)) return false;
      if (category !== 'all' && category !== 'favorites' && category !== 'recent' && f.category !== category) {
        return false;
      }
      if (q && !f.name.toLowerCase().includes(q) && !f.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    if (sortBy === 'name') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'category') {
      list = [...list].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
    } else if (sortBy === 'favorites') {
      list = [...list].sort((a, b) => Number(favIds.includes(b.id)) - Number(favIds.includes(a.id)));
    } else if (sortBy === 'recent') {
      list = [...list].sort((a, b) => {
        const ia = recentIds.indexOf(a.id);
        const ib = recentIds.indexOf(b.id);
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      });
    }
    return list;
  }, [category, favIds, recentIds, searchQuery, sortBy]);

  const activeAdjustMeta =
    ADJUSTMENT_CONTROLS.find((item) => item.key === activeAdjustKey) ?? ADJUSTMENT_CONTROLS[0];

  const modifiedAdjustCount = useMemo(
    () =>
      ADJUSTMENT_CONTROLS.filter((c) => Math.abs(adjustments[c.key]) > 0.1).length,
    [adjustments]
  );

  const flashPresetNotice = (msg: string) => {
    setPresetFeedback(msg);
    window.setTimeout(() => setPresetFeedback(null), 1800);
  };

  const isFilterCategoryLocked = (cat: ProFilterCategory) =>
    !isPremium && PREMIUM_FILTER_CATEGORIES.includes(cat);

  const isAdjustKeyLocked = (key: AdjustKey) =>
    !isPremium && !FREE_ADJUST_KEYS.includes(key);

  const inspectFeature = (id: StudioPremiumFeatureId) => {
    if (onInspectPremiumFeature) {
      onInspectPremiumFeature(id);
    } else {
      onOpenPremium?.();
    }
  };

  const hasPreviewedPremiumFilter = useMemo(() => {
    if (isPremium || activeFilterId === 'original') return false;
    const def = getProFilterById(activeFilterId);
    return Boolean(def && isFilterCategoryLocked(def.category));
  }, [isPremium, activeFilterId]);

  const hasPreviewedPremiumAdjust = useMemo(() => {
    if (isPremium) return false;
    return ADJUSTMENT_CONTROLS.some(
      (c) => !FREE_ADJUST_KEYS.includes(c.key) && Math.abs(adjustments[c.key]) > 0.1
    );
  }, [isPremium, adjustments]);

  const resetPreviewedPremiumToFree = () => {
    const nextAdj = { ...adjustments };
    for (const c of ADJUSTMENT_CONTROLS) {
      if (!FREE_ADJUST_KEYS.includes(c.key)) nextAdj[c.key] = 0;
    }
    onChangeVisualFx({
      ...visualFx,
      proFilterId: hasPreviewedPremiumFilter ? 'original' : activeFilterId,
      colorAdjustments: nextAdj,
    });
  };

  const handleSelectFilter = (filterId: string) => {
    if (filterId !== 'original') {
      setRecentIds(pushRecentProFilter(filterId));
      const def = getProFilterById(filterId);
      if (def && isFilterCategoryLocked(def.category)) {
        flashPresetNotice(
          isPl
            ? `Podgląd PREMIUM: ${def.name}`
            : `PREMIUM preview: ${def.name}`
        );
      }
    }
    onChangeVisualFx({
      ...visualFx,
      proFilterId: filterId,
      filterIntensity: filterId === 'original' ? 100 : visualFx.filterIntensity ?? 100,
    });
  };

  const handleSetAdjustment = (key: AdjustKey, value: number) => {
    onChangeVisualFx({
      ...visualFx,
      colorAdjustments: {
        ...adjustments,
        [key]: value,
      },
    });
  };

  const handleToggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavIds(toggleFavoriteProFilter(id));
  };

  const handleSaveNewPreset = () => {
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    const next = saveCustomFilterPreset({
      name: trimmed,
      proFilterId: activeFilterId,
      filterIntensity,
      adjustments,
    });
    setPresets(next);
    setNewPresetName('');
    flashPresetNotice(isPl ? `Zapisano preset „${trimmed}”` : `Saved "${trimmed}"`);
  };

  const handleApplyPreset = (preset: StudioUserFilterPreset) => {
    onChangeVisualFx({
      ...visualFx,
      proFilterId: preset.proFilterId,
      filterIntensity: preset.filterIntensity,
      colorAdjustments: { ...DEFAULT_COLOR_ADJUSTMENTS, ...preset.adjustments },
    });
    flashPresetNotice(isPl ? `Zastosowano „${preset.name}”` : `Applied "${preset.name}"`);
  };

  const handleStartEditPreset = (preset: StudioUserFilterPreset) => {
    setEditingPresetId(preset.id);
    setEditingPresetName(preset.name);
  };

  const handleCommitEditPreset = (presetId: string, overwriteWithCurrent: boolean) => {
    const next = updateCustomFilterPreset(presetId, {
      name: editingPresetName.trim() || undefined,
      ...(overwriteWithCurrent
        ? {
            proFilterId: activeFilterId,
            filterIntensity,
            adjustments,
          }
        : {}),
    });
    setPresets(next);
    setEditingPresetId(null);
    setEditingPresetName('');
    flashPresetNotice(isPl ? 'Zaktualizowano preset' : 'Preset updated');
  };

  const handleDeletePreset = (presetId: string) => {
    setPresets(deleteCustomFilterPreset(presetId));
    if (editingPresetId === presetId) setEditingPresetId(null);
  };

  const renderSliderRow = (meta: AdjustmentMeta, compact = false) => {
    const value = adjustments[meta.key];
    const isBipolar = meta.min < 0;
    const pct = ((value - meta.min) / (meta.max - meta.min)) * 100;
    const locked = isAdjustKeyLocked(meta.key);
    return (
      <div
        key={meta.key}
        className={`rounded-[14px] border bg-[#14141C] ${
          locked ? 'border-[#F5C451]/30' : 'border-[#292936]'
        } ${compact ? 'p-3' : 'p-3.5'} space-y-2`}
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => handleSetAdjustment(meta.key, 0)}
            title={isPl ? 'Kliknij, aby wyzerować' : 'Click to reset'}
            className="inline-flex items-center gap-1.5 text-left text-white font-semibold hover:text-[#A78BFA] cursor-pointer min-w-0"
          >
            <span style={{ color: meta.accent }}>{meta.icon}</span>
            <span className="truncate">{isPl ? meta.labelPl : meta.labelEn}</span>
            {locked && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#F5C451]/12 text-[9px] font-semibold text-[#F5C451] shrink-0">
                <Crown className="w-2.5 h-2.5" />
                <span>PREMIUM</span>
              </span>
            )}
          </button>
          <div className="flex items-center gap-1.5">
            <span
              className={`font-mono-tabular font-bold text-xs ${
                Math.abs(value) > 0.1 ? 'text-[#20D6C7]' : 'text-[#A1A1AA]'
              }`}
            >
              {isBipolar && value > 0 ? `+${Math.round(value)}` : Math.round(value)}
            </span>
            {Math.abs(value) > 0.1 && (
              <button
                type="button"
                onClick={() => handleSetAdjustment(meta.key, 0)}
                aria-label={isPl ? 'Resetuj suwak' : 'Reset slider'}
                className="w-6 h-6 rounded-md bg-[#1B1B26] border border-[#292936] text-[#A1A1AA] hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleSetAdjustment(meta.key, Math.max(meta.min, value - 5))}
            aria-label="-5"
            className="w-9 h-9 rounded-[10px] bg-[#1B1B26] border border-[#292936] text-white font-bold text-sm hover:border-[#8B5CF6]/60 active:scale-95 transition-transform shrink-0 cursor-pointer"
          >
            −
          </button>
          <div className="relative flex-1 flex items-center h-9">
            <div className="w-full h-1.5 rounded-full bg-[#292936] overflow-hidden relative">
              {isBipolar ? (
                <div
                  className="absolute top-0 bottom-0 rounded-full"
                  style={{
                    left: `${Math.min(50, pct)}%`,
                    width: `${Math.abs(pct - 50)}%`,
                    backgroundColor: meta.accent,
                  }}
                />
              ) : (
                <div
                  className="absolute top-0 bottom-0 left-0 rounded-full"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: meta.accent,
                  }}
                />
              )}
            </div>
            {isBipolar && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 w-0.5 h-3.5 bg-white/40 rounded-full"
              />
            )}
            <input
              type="range"
              min={meta.min}
              max={meta.max}
              step={1}
              value={value}
              aria-label={isPl ? meta.labelPl : meta.labelEn}
              onChange={(e) => handleSetAdjustment(meta.key, Number(e.target.value))}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-none"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none w-5 h-5 rounded-full bg-white border-2 border-[#09090D] shadow-lg -ml-2.5 absolute top-1/2 -translate-y-1/2"
              style={{ left: `${pct}%` }}
            />
          </div>
          <button
            type="button"
            onClick={() => handleSetAdjustment(meta.key, Math.min(meta.max, value + 5))}
            aria-label="+5"
            className="w-9 h-9 rounded-[10px] bg-[#1B1B26] border border-[#292936] text-white font-bold text-sm hover:border-[#8B5CF6]/60 active:scale-95 transition-transform shrink-0 cursor-pointer"
          >
            +
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3.5 w-full max-w-full min-w-0">
      {/* Top Action Bar: Compare | Undo / Redo | Reset | Export */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#292936]">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => onChangeCompareOriginal(!compareOriginal)}
            onPointerDown={() => onChangeCompareOriginal(true)}
            onPointerUp={() => onChangeCompareOriginal(false)}
            onPointerLeave={() => {
              if (compareOriginal) onChangeCompareOriginal(false);
            }}
            aria-pressed={compareOriginal}
            className={`min-h-[40px] px-3 rounded-[12px] border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 select-none ${
              compareOriginal
                ? 'bg-white text-[#09090D] border-white'
                : 'bg-[#1B1B26] text-white border-[#292936] hover:border-[#20D6C7]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{isPl ? 'Porównaj' : 'Compare'}</span>
          </button>

          {onUndo && (
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              aria-label={isPl ? 'Cofnij' : 'Undo'}
              title={isPl ? 'Cofnij' : 'Undo'}
              className="w-10 h-10 rounded-[12px] bg-[#1B1B26] border border-[#292936] text-white inline-flex items-center justify-center disabled:opacity-35 hover:border-[#8B5CF6]/60 cursor-pointer shrink-0"
            >
              <Undo2 className="w-4 h-4" />
            </button>
          )}
          {onRedo && (
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              aria-label={isPl ? 'Ponów' : 'Redo'}
              title={isPl ? 'Ponów' : 'Redo'}
              className="w-10 h-10 rounded-[12px] bg-[#1B1B26] border border-[#292936] text-white inline-flex items-center justify-center disabled:opacity-35 hover:border-[#8B5CF6]/60 cursor-pointer shrink-0"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onResetAll}
            disabled={!isModified}
            className="min-h-[40px] px-3 rounded-[12px] border border-[#292936] bg-[#1B1B26] text-xs font-semibold text-[#A1A1AA] hover:text-white disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isPl ? 'Reset' : 'Reset'}</span>
          </button>
          {onOpenExportModal && (
            <button
              type="button"
              onClick={onOpenExportModal}
              className="min-h-[40px] px-3.5 rounded-[12px] bg-gradient-to-r from-[#8B5CF6] to-[#20D6C7] text-[#09090D] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95 transition-transform"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isPl ? 'Eksportuj' : 'Export'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Mode Tabs: Filtry | Regulacje (15) | Presety */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-[14px] bg-[#09090D] border border-[#292936]">
        {(
          [
            { id: 'filters', label: isPl ? `Filtry (${STUDIO_PRO_FILTERS.length})` : `Filters (${STUDIO_PRO_FILTERS.length})`, icon: <Sparkles className="w-3.5 h-3.5" />, locked: false },
            { id: 'adjust', label: isPl ? `Regulacje${modifiedAdjustCount > 0 ? ` (${modifiedAdjustCount})` : ''}` : `Adjust${modifiedAdjustCount > 0 ? ` (${modifiedAdjustCount})` : ''}`, icon: <SlidersHorizontal className="w-3.5 h-3.5" />, locked: false },
            { id: 'presets', label: isPl ? `Presety (${presets.length})` : `Presets (${presets.length})`, icon: !isPremium ? <Crown className="w-3.5 h-3.5 text-[#F5C451]" /> : <Bookmark className="w-3.5 h-3.5" />, locked: !isPremium },
          ] as Array<{ id: EditorTab; label: string; icon: React.ReactNode; locked: boolean }>
        ).map((tab) => {
          const active = editorTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setEditorTab(tab.id)}
              className={`min-h-[42px] px-2 rounded-[10px] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#1B1E26] text-white border border-[#8B5CF6]/70'
                  : 'text-[#A1A1AA] hover:text-white border border-transparent'
              }`}
            >
              {tab.icon}
              <span className="truncate">{tab.label}</span>
              {tab.locked && (
                <span className="text-[9px] font-semibold px-1 rounded bg-[#F5C451]/15 text-[#F5C451] shrink-0">
                  PREMIUM
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Calm live PREMIUM preview notice (only when Free user actively tests a Pro filter/slider) */}
      {(hasPreviewedPremiumFilter || hasPreviewedPremiumAdjust) && (
        <div className="rounded-[12px] border border-[#F5C451]/35 bg-[#18171E] p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#F5C451] inline-flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isPl ? 'Podgląd PREMIUM na żywo' : 'Live PREMIUM preview'}
              </span>
            </p>
            <p className="text-[11px] text-[#9AA2B2] mt-0.5">
              {isPl
                ? 'Możesz testować wygląd na swoim materiale. Wróć do FREE lub sprawdź szczegóły planu.'
                : 'Test this look freely on your footage. Revert to FREE or view plan details.'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={resetPreviewedPremiumToFree}
              className="min-h-[34px] px-2.5 rounded-[9px] border border-[#262A36] bg-[#14161C] text-[11px] font-medium text-[#C7CDD8] hover:text-white cursor-pointer"
            >
              {isPl ? 'Cofnij do FREE' : 'Revert to FREE'}
            </button>
            <button
              type="button"
              onClick={() =>
                inspectFeature(
                  hasPreviewedPremiumAdjust ? 'pro_color_grading' : 'pro_filters_presets'
                )
              }
              className="min-h-[34px] px-2.5 rounded-[9px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <Crown className="w-3 h-3" />
              <span>{isPl ? 'Odblokuj Premium' : 'Unlock Premium'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Quiet feedback note */}
      {presetFeedback && (
        <div className="text-xs font-semibold text-[#A78BFA] inline-flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5" />
          <span>{presetFeedback}</span>
        </div>
      )}

      {/* ===================== TAB 1: FILTERS (50 filters / 10 categories) ===================== */}
      {editorTab === 'filters' && (
        <div className="space-y-3" data-no-swipe="true">
          {/* Search & Sort Row */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[140px]">
              <Search className="w-3.5 h-3.5 text-[#9AA2B2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isPl ? `Szukaj wśród ${STUDIO_PRO_FILTERS.length} filtrów...` : `Search ${STUDIO_PRO_FILTERS.length} filters...`}
                className="w-full h-9 pl-8 pr-3 rounded-[10px] bg-[#0D0E12] border border-[#292936] text-xs text-white placeholder:text-[#7E8799] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
            <div className="relative shrink-0 inline-flex items-center">
              <ArrowUpDown className="w-3 h-3 text-[#9AA2B2] absolute left-2.5 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as FilterSortMode)}
                aria-label={isPl ? 'Sortuj filtry' : 'Sort filters'}
                className="h-9 pl-7 pr-2.5 rounded-[10px] bg-[#0D0E12] border border-[#292936] text-[11px] font-medium text-[#E2E8F0] focus:outline-none focus:border-[#8B5CF6] cursor-pointer"
              >
                <option value="default">{isPl ? 'Domyślnie' : 'Default'}</option>
                <option value="name">{isPl ? 'Nazwa A–Z' : 'Name A–Z'}</option>
                <option value="favorites">{isPl ? 'Ulubione najpierw' : 'Favorites first'}</option>
                <option value="category">{isPl ? 'Kategoria' : 'Category'}</option>
                <option value="recent">{isPl ? 'Ostatnio używane' : 'Recently used'}</option>
              </select>
            </div>
          </div>

          {/* Horizontally Scrollable Category Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar studio-scroll-x overscroll-x-contain">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`min-h-[36px] px-3 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
                category === 'all'
                  ? 'bg-[#8B5CF6] text-white border-transparent'
                  : 'bg-[#1B1B26] text-[#A1A1AA] border-[#292936] hover:text-white'
              }`}
            >
              {isPl ? `Wszystkie (${STUDIO_PRO_FILTERS.length})` : `All (${STUDIO_PRO_FILTERS.length})`}
            </button>
            <button
              type="button"
              onClick={() => setCategory('favorites')}
              className={`min-h-[36px] px-3 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 border inline-flex items-center gap-1 cursor-pointer ${
                category === 'favorites'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-400/60'
                  : 'bg-[#1B1B26] text-[#A1A1AA] border-[#292936] hover:text-white'
              }`}
            >
              <Star className={`w-3 h-3 ${favIds.length > 0 ? 'fill-amber-400 text-amber-400' : ''}`} />
              <span className="font-mono-tabular">{favIds.length}</span>
            </button>
            {recentIds.length > 0 && (
              <button
                type="button"
                onClick={() => setCategory('recent')}
                className={`min-h-[36px] px-3 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
                  category === 'recent'
                    ? 'bg-[#20D6C7]/20 text-[#20D6C7] border-[#20D6C7]/60'
                    : 'bg-[#1B1B26] text-[#A1A1AA] border-[#292936] hover:text-white'
                }`}
              >
                {isPl ? `Ostatnie (${recentIds.length})` : `Recent (${recentIds.length})`}
              </button>
            )}
            {PRO_FILTER_CATEGORIES.map((cat) => {
              const catLocked = isFilterCategoryLocked(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategory(cat.id);
                  }}
                  className={`min-h-[36px] px-3 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 border inline-flex items-center gap-1 cursor-pointer ${
                    category === cat.id
                      ? 'bg-[#8B5CF6] text-white border-transparent font-bold'
                      : catLocked
                      ? 'bg-[#18171E] text-[#F5C451] border-[#F5C451]/35 hover:border-[#F5C451]/70'
                      : 'bg-[#1B1B26] text-[#A1A1AA] border-[#292936] hover:text-white'
                  }`}
                >
                  {catLocked && <Crown className="w-3 h-3 text-[#F5C451] shrink-0" />}
                  <span>{isPl ? cat.labelPl : cat.labelEn}</span>
                </button>
              );
            })}
          </div>

          {/* Horizontal Filter Thumbnail Carousel (Instagram/VSCO style) */}
          <div className="flex items-start gap-2.5 overflow-x-auto pb-2 pt-0.5 no-scrollbar studio-scroll-x overscroll-x-contain">
            {/* Original */}
            <button
              type="button"
              onClick={() => handleSelectFilter('original')}
              className="flex flex-col items-center gap-1.5 shrink-0 w-[76px] cursor-pointer group"
            >
              <div
                className={`w-[76px] h-[84px] rounded-[14px] overflow-hidden border-2 relative transition-transform active:scale-95 ${
                  activeFilterId === 'original'
                    ? 'border-[#20D6C7] ring-2 ring-[#20D6C7]/30'
                    : 'border-[#292936] group-hover:border-white/40'
                }`}
              >
                {videoThumbUrl ? (
                  <img
                    src={videoThumbUrl}
                    alt={isPl ? 'Oryginał' : 'Original'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#292936] to-[#09090D] flex items-center justify-center text-white/70 text-[10px] font-bold">
                    ORIG
                  </div>
                )}
              </div>
              <span
                className={`text-[11px] font-semibold truncate max-w-full ${
                  activeFilterId === 'original' ? 'text-[#20D6C7]' : 'text-[#A1A1AA]'
                }`}
              >
                {isPl ? 'Oryginał' : 'Original'}
              </span>
            </button>

            {visibleFilters.length === 0 ? (
              <div className="py-6 px-4 text-xs text-[#A1A1AA] whitespace-nowrap">
                {isPl ? 'Brak ulubionych filtrów — kliknij gwiazdkę na wybranym filtrze.' : 'No favorite filters yet.'}
              </div>
            ) : (
              visibleFilters.map((filter) => {
                const active = activeFilterId === filter.id;
                const isFav = favIds.includes(filter.id);
                const filterLocked = isFilterCategoryLocked(filter.category);
                const thumbFilterCss = buildProFilterThumbnailCss(filter);
                return (
                  <div
                    key={filter.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectFilter(filter.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectFilter(filter.id);
                      }
                    }}
                    className="flex flex-col items-center gap-1.5 shrink-0 w-[76px] cursor-pointer group"
                  >
                    <div
                      className={`w-[76px] h-[84px] rounded-[14px] overflow-hidden border-2 relative transition-transform active:scale-95 ${
                        active
                          ? 'border-[#20D6C7] ring-2 ring-[#20D6C7]/35'
                          : filterLocked
                          ? 'border-amber-400/45 group-hover:border-amber-400'
                          : 'border-[#292936] group-hover:border-[#8B5CF6]/70'
                      }`}
                    >
                      {videoThumbUrl ? (
                        <img
                          src={videoThumbUrl}
                          alt={filter.name}
                          referrerPolicy="no-referrer"
                          style={{ filter: thumbFilterCss || undefined }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className={`w-full h-full bg-gradient-to-br ${filter.swatchGradient}`}
                        />
                      )}
                      {filter.overlay && (
                        <div
                          aria-hidden="true"
                          style={{
                            backgroundColor: filter.overlay.color,
                            opacity: filter.overlay.alpha,
                            mixBlendMode: filter.overlay.blendMode,
                          }}
                          className="absolute inset-0 pointer-events-none"
                        />
                      )}
                      {filterLocked && (
                        <span
                          aria-label="PREMIUM"
                          className="absolute top-1 left-1 w-5 h-5 rounded-full bg-[#09090D]/80 border border-[#F5C451]/50 flex items-center justify-center"
                        >
                          <Crown className="w-2.5 h-2.5 text-[#F5C451]" />
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleToggleFavorite(filter.id, e)}
                        aria-label={isPl ? 'Ulubiony filtr' : 'Favorite filter'}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#09090D]/70 backdrop-blur-sm flex items-center justify-center cursor-pointer"
                      >
                        <Star
                          className={`w-3 h-3 ${
                            isFav ? 'fill-amber-400 text-amber-400' : 'text-white/75'
                          }`}
                        />
                      </button>
                    </div>
                    <span
                      className={`text-[11px] font-semibold truncate max-w-full ${
                        active ? 'text-[#20D6C7]' : 'text-[#E4E4E7]'
                      }`}
                    >
                      {filter.name}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {/* Active Filter Intensity Slider (0-100%) */}
          {activeFilterDef && (
            <div className="p-3.5 rounded-[14px] bg-[#1B1B26] border border-[#292936] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#20D6C7]" />
                  <span>{activeFilterDef.name}</span>
                  <span className="text-[#A1A1AA] font-normal">
                    · {isPl ? 'Intensywność' : 'Intensity'}
                  </span>
                </span>
                <strong className="font-mono-tabular text-[#20D6C7]">{filterIntensity}%</strong>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={filterIntensity}
                  aria-label={isPl ? 'Intensywność filtra' : 'Filter intensity'}
                  onChange={(e) =>
                    onChangeVisualFx({
                      ...visualFx,
                      filterIntensity: Number(e.target.value),
                    })
                  }
                  className="flex-1 h-2 accent-[#20D6C7] cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => handleSelectFilter('original')}
                  className="min-h-[34px] px-2.5 rounded-[10px] bg-[#14141C] border border-[#292936] text-[11px] font-semibold text-[#A1A1AA] hover:text-white cursor-pointer whitespace-nowrap"
                >
                  {isPl ? 'Oryginał' : 'Original'}
                </button>
              </div>
              {segmentsCount > 1 && onApplyToAllClips && (
                <button
                  type="button"
                  onClick={() => {
                    onApplyToAllClips();
                    flashPresetNotice(
                      isPl ? 'Skopiowano ustawienia do wszystkich klipów!' : 'Copied settings to all clips!'
                    );
                  }}
                  className="w-full h-8 rounded-[10px] border border-[#292936] bg-[#14141C] hover:border-[#8B5CF6]/60 text-[11px] font-semibold text-[#E2E8F0] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3 h-3 text-[#8B5CF6]" />
                  <span>{isPl ? 'Kopiuj ustawienia filtra na wszystkie klipy' : 'Copy filter settings to all clips'}</span>
                </button>
              )}
            </div>
          )}

          {/* Direct Quick Photo Export Formats (JPG / PNG / WebP) */}
          {onQuickExportImage && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#292936]">
              <span className="text-[11px] text-[#A1A1AA] font-medium">
                {isPl
                  ? 'Zapisz klatkę / zdjęcie (oryginalna rozdzielczość):'
                  : 'Save frame / photo (original resolution):'}
              </span>
              <div className="flex items-center gap-1.5">
                {(['jpg', 'png', 'webp'] as StudioImageExportFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    disabled={quickExportBusy || !selectedSegment}
                    onClick={() => onQuickExportImage(fmt)}
                    className="min-h-[34px] px-2.5 rounded-[10px] border border-[#292936] bg-[#1B1B26] hover:border-[#20D6C7] text-[11px] font-mono-tabular font-bold uppercase text-white disabled:opacity-35 cursor-pointer"
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================== TAB 2: 15 MANUAL ADJUSTMENTS ===================== */}
      {editorTab === 'adjust' && (
        <div className="space-y-3" data-no-swipe="true">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#A1A1AA]">
              {isPl ? '15 precyzyjnych regulacji na żywo' : '15 live precision adjustments'}
            </span>
            <button
              type="button"
              onClick={() => setShowAllSliders((v) => !v)}
              className="min-h-[34px] px-2.5 rounded-[10px] bg-[#1B1B26] border border-[#292936] text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer hover:border-[#8B5CF6]"
            >
              <List className="w-3.5 h-3.5 text-[#20D6C7]" />
              <span>
                {showAllSliders
                  ? isPl
                    ? 'Tryb karuzeli'
                    : 'Strip mode'
                  : isPl
                  ? 'Wszystkie 15'
                  : 'Show all 15'}
              </span>
            </button>
          </div>

          {!showAllSliders ? (
            <>
              {/* Instagram/VSCO Horizontal Tool Carousel */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1.5 no-scrollbar studio-scroll-x overscroll-x-contain">
                {ADJUSTMENT_CONTROLS.map((meta) => {
                  const selected = activeAdjustKey === meta.key;
                  const val = adjustments[meta.key];
                  const modified = Math.abs(val) > 0.1;
                  return (
                    <button
                      key={meta.key}
                      type="button"
                      onClick={() => setActiveAdjustKey(meta.key)}
                      className="flex flex-col items-center gap-1.5 shrink-0 w-[68px] cursor-pointer"
                    >
                      <div
                        className={`w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all relative ${
                          selected
                            ? 'bg-[#1B1B26] border-[#20D6C7] text-white scale-105'
                            : modified
                            ? 'bg-[#1B1B26] border-[#8B5CF6] text-white'
                            : isAdjustKeyLocked(meta.key)
                            ? 'bg-[#14141C] border-amber-400/40 text-[#A1A1AA]'
                            : 'bg-[#14141C] border-[#292936] text-[#A1A1AA]'
                        }`}
                      >
                        <span style={{ color: selected || modified ? meta.accent : undefined }}>
                          {meta.icon}
                        </span>
                        {isAdjustKeyLocked(meta.key) && (
                          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#09090D] border border-[#F5C451]/55 flex items-center justify-center">
                            <Crown className="w-2.5 h-2.5 text-[#F5C451]" />
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-semibold truncate max-w-full ${
                          selected ? 'text-[#20D6C7]' : modified ? 'text-white' : 'text-[#A1A1AA]'
                        }`}
                      >
                        {isPl ? meta.labelPl : meta.labelEn}
                      </span>
                      <span className="text-[10px] font-mono-tabular text-[#A1A1AA] -mt-1">
                        {meta.min < 0 && val > 0 ? `+${Math.round(val)}` : Math.round(val)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Focused Big Thumb-Friendly Slider */}
              {renderSliderRow(activeAdjustMeta)}
            </>
          ) : (
            <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
              {(
                [
                  { id: 'light', titlePl: 'Światło i ekspozycja', titleEn: 'Light & Exposure' },
                  { id: 'color', titlePl: 'Kolor i balans bieli', titleEn: 'Color & White Balance' },
                  { id: 'detail', titlePl: 'Szczegóły i styl filmowy', titleEn: 'Details & Film Look' },
                ] as const
              ).map((grp) => (
                <div key={grp.id} className="space-y-2">
                  <p className="text-[11px] font-bold text-[#A1A1AA] tracking-wide">
                    {isPl ? grp.titlePl : grp.titleEn}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ADJUSTMENT_CONTROLS.filter((c) => c.group === grp.id).map((c) =>
                      renderSliderRow(c, true)
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#292936]">
            {segmentsCount > 1 && onApplyToAllClips ? (
              <button
                type="button"
                onClick={onApplyToAllClips}
                className="min-h-[38px] px-3 rounded-[10px] bg-[#1B1B26] border border-[#292936] hover:border-[#20D6C7] text-xs font-semibold text-white cursor-pointer"
              >
                {isPl ? 'Zastosuj do wszystkich klipów' : 'Apply to all clips'}
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() =>
                onChangeVisualFx({
                  ...visualFx,
                  colorAdjustments: { ...DEFAULT_COLOR_ADJUSTMENTS },
                })
              }
              disabled={modifiedAdjustCount === 0}
              className="min-h-[38px] px-3 rounded-[10px] bg-[#1B1B26] border border-[#292936] text-xs font-semibold text-[#A1A1AA] hover:text-white disabled:opacity-35 cursor-pointer"
            >
              {isPl ? 'Wyzeruj regulacje' : 'Zero adjustments'}
            </button>
          </div>
        </div>
      )}

      {/* ===================== TAB 3: CUSTOM PRESETS CRUD ===================== */}
      {editorTab === 'presets' && !isPremium && (
        <div
          className="p-5 rounded-[16px] bg-gradient-to-br from-[#1B1B26] via-[#14141C] to-[#1B1B26] border border-amber-400/35 text-center space-y-3"
          data-no-swipe="true"
        >
          <div className="w-11 h-11 mx-auto rounded-[14px] bg-amber-400/15 border border-amber-400/40 flex items-center justify-center">
            <Crown className="w-5 h-5 text-amber-300" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-white">
              {isPl ? 'Własne presety — tylko w Premium' : 'Custom presets — Premium only'}
            </h4>
            <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto">
              {isPl
                ? 'Zapisuj własne zestawy filtrów i 15 regulacji kolorów, edytuj je oraz stosuj jednym kliknięciem na kolejnych zdjęciach i filmach. Odblokowujesz też kategorie Cinematic, Moody i Vintage.'
                : 'Save, edit, and reuse your own filter & 15-slider color grading presets. Also unlocks Cinematic, Moody, and Vintage filter packs.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => inspectFeature('pro_filters_presets')}
            className="min-h-[40px] px-4 rounded-[11px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>{isPl ? 'Odblokuj Premium' : 'Unlock Premium'}</span>
          </button>
        </div>
      )}

      {editorTab === 'presets' && isPremium && (
        <div className="space-y-3" data-no-swipe="true">
          {/* Save Current Grading as Preset */}
          <div className="p-3.5 rounded-[14px] bg-[#1B1B26] border border-[#292936] space-y-2.5">
            <div className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Save className="w-3.5 h-3.5 text-[#20D6C7]" />
              <span>{isPl ? 'Zapisz aktualne ustawienia jako preset' : 'Save current look as preset'}</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveNewPreset();
                }}
                maxLength={48}
                placeholder={isPl ? 'Np. Moje złote wieczory' : 'e.g. Warm Sunset Look'}
                className="flex-1 min-h-[42px] px-3 rounded-[12px] bg-[#09090D] border border-[#292936] text-xs text-white placeholder:text-[#A1A1AA]/70 focus:outline-none focus:border-[#20D6C7]"
              />
              <button
                type="button"
                disabled={!newPresetName.trim()}
                onClick={handleSaveNewPreset}
                className="min-h-[42px] px-4 rounded-[12px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isPl ? 'Zapisz' : 'Save'}</span>
              </button>
            </div>
            <p className="text-[11px] text-[#A1A1AA]">
              {isPl
                ? `Zapisuje filtr (${activeFilterDef?.name ?? 'Oryginał'}, ${filterIntensity}%) i wszystkie ${modifiedAdjustCount} zmienione regulacje.`
                : `Stores filter (${activeFilterDef?.name ?? 'Original'}, ${filterIntensity}%) and ${modifiedAdjustCount} adjustment(s).`}
            </p>
          </div>

          {/* Saved Presets List */}
          {presets.length === 0 ? (
            <div className="p-6 rounded-[14px] border border-dashed border-[#292936] text-center text-xs text-[#A1A1AA]">
              {isPl
                ? 'Nie masz jeszcze zapisanych presetów. Wybierz filtr, dopasuj suwaki i zapisz własny zestaw powyżej.'
                : 'No custom presets yet. Create one above to reuse across photos and videos.'}
            </div>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {presets.map((preset) => {
                const isEditing = editingPresetId === preset.id;
                const previewCss = buildProGradingCssFilter(
                  computeEffectiveProGrading(
                    preset.proFilterId,
                    preset.filterIntensity,
                    preset.adjustments
                  )
                );
                const baseFilter = getProFilterById(preset.proFilterId);
                return (
                  <div
                    key={preset.id}
                    className="p-2.5 rounded-[14px] bg-[#14141C] border border-[#292936] flex items-center gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className="w-12 h-12 rounded-[10px] overflow-hidden border border-[#292936] shrink-0 cursor-pointer"
                    >
                      {videoThumbUrl ? (
                        <img
                          src={videoThumbUrl}
                          alt={preset.name}
                          referrerPolicy="no-referrer"
                          style={{ filter: previewCss || undefined }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className={`w-full h-full bg-gradient-to-br ${
                            baseFilter?.swatchGradient || 'from-[#8B5CF6] to-[#20D6C7]'
                          }`}
                        />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <div className="space-y-1.5">
                          <input
                            type="text"
                            value={editingPresetName}
                            onChange={(e) => setEditingPresetName(e.target.value)}
                            maxLength={48}
                            className="w-full h-8 px-2.5 rounded-lg bg-[#09090D] border border-[#20D6C7] text-xs text-white focus:outline-none"
                          />
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCommitEditPreset(preset.id, false)}
                              className="px-2 py-1 rounded-md bg-[#20D6C7] text-[#09090D] text-[10px] font-bold cursor-pointer"
                            >
                              {isPl ? 'Zmień nazwę' : 'Rename'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCommitEditPreset(preset.id, true)}
                              className="px-2 py-1 rounded-md bg-[#8B5CF6] text-white text-[10px] font-bold cursor-pointer"
                            >
                              {isPl ? 'Nadpisz bieżącymi' : 'Update look'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPresetId(null)}
                              className="px-2 py-1 rounded-md bg-[#1B1B26] text-[#A1A1AA] text-[10px] font-semibold cursor-pointer inline-flex items-center"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleApplyPreset(preset)}
                          className="text-left w-full min-w-0 cursor-pointer"
                        >
                          <p className="text-xs font-bold text-white truncate">{preset.name}</p>
                          <p className="text-[11px] text-[#A1A1AA] truncate">
                            {baseFilter?.name ?? (isPl ? 'Oryginał' : 'Original')} ·{' '}
                            <span className="font-mono-tabular">{preset.filterIntensity}%</span>
                          </p>
                        </button>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditPreset(preset)}
                          aria-label={isPl ? 'Edytuj preset' : 'Edit preset'}
                          className="w-9 h-9 rounded-[10px] bg-[#1B1B26] border border-[#292936] text-[#A1A1AA] hover:text-white inline-flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePreset(preset.id)}
                          aria-label={isPl ? 'Usuń preset' : 'Delete preset'}
                          className="w-9 h-9 rounded-[10px] bg-[#1B1B26] border border-[#292936] text-[#EF4444] hover:border-[#EF4444]/60 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
