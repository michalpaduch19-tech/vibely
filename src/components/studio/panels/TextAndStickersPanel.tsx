import React, { useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Clock,
  Copy,
  Crosshair,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import { useLanguage } from '../../../context/LanguageContext';
import {
  StudioStickerCategory,
  StudioStickerLayer,
  StudioTextAlign,
  StudioTextAnimation,
  StudioTextBgStyle,
  StudioTextFontStyle,
  StudioTextLayer,
  StudioTextLetterSpacing,
  StudioTextShadowStyle,
} from '../../../types/vibe';
import {
  STICKER_CATALOG,
  StickerCatalogItem,
  TEXT_COLOR_PRESETS,
} from '../../../utils/studio';
import { Button } from '../../ui/Button';
import { Input, Select } from '../../ui/FormControls';

interface TextAndStickersPanelProps {
  mode: 'text' | 'stickers';
  totalDuration: number;
  currentTime: number;
  textLayers: StudioTextLayer[];
  selectedTextId: string | null;
  onSelectTextId: (id: string | null) => void;
  onAddTextLayer: (layer: StudioTextLayer) => void;
  onUpdateTextLayer: (id: string, patch: Partial<StudioTextLayer>) => void;
  onRemoveTextLayer: (id: string) => void;
  stickerLayers: StudioStickerLayer[];
  selectedStickerId: string | null;
  onSelectStickerId: (id: string | null) => void;
  onAddStickerLayer: (layer: StudioStickerLayer) => void;
  onUpdateStickerLayer: (id: string, patch: Partial<StudioStickerLayer>) => void;
  onRemoveStickerLayer: (id: string) => void;
}

const STICKER_CATEGORIES: StudioStickerCategory[] = [
  'emoji',
  'mood',
  'decorative',
  'vibely',
];

const TEXT_SIZE_PRESETS: Array<{ label: string; size: number }> = [
  { label: 'S', size: 16 },
  { label: 'M', size: 28 },
  { label: 'L', size: 42 },
  { label: 'XL', size: 56 },
];

export function TextAndStickersPanel({
  mode,
  totalDuration,
  currentTime,
  textLayers,
  selectedTextId,
  onSelectTextId,
  onAddTextLayer,
  onUpdateTextLayer,
  onRemoveTextLayer,
  stickerLayers,
  selectedStickerId,
  onSelectStickerId,
  onAddStickerLayer,
  onUpdateStickerLayer,
  onRemoveStickerLayer,
}: TextAndStickersPanelProps) {
  const { t } = useLanguage();
  const [stickerCat, setStickerCat] = useState<StudioStickerCategory>('emoji');
  const [stickerSearch, setStickerSearch] = useState('');

  const safeTotal = Math.max(2, totalDuration);
  const selectedText =
    textLayers.find((l) => l.id === selectedTextId) ?? textLayers[0] ?? null;
  const selectedSticker =
    stickerLayers.find((s) => s.id === selectedStickerId) ?? stickerLayers[0] ?? null;

  const handleCreateText = (preset?: 'hookTop' | 'lowerThird' | 'centerTitle') => {
    if (textLayers.length >= 24) return;
    const start = Math.max(0, Math.min(safeTotal - 1, Number(currentTime.toFixed(1))));
    const end = Math.min(safeTotal, Number((start + Math.min(4, safeTotal)).toFixed(1)));
    const presetConfig: Partial<StudioTextLayer> =
      preset === 'hookTop'
        ? {
            posX: 50,
            posY: 20,
            fontSize: 24,
            bgStyle: 'card',
            fontStyle: 'display',
            animation: 'pop',
            textAlign: 'center',
          }
        : preset === 'lowerThird'
          ? {
              posX: 50,
              posY: 78,
              fontSize: 18,
              bgStyle: 'pill',
              fontStyle: 'sans',
              animation: 'slide-up',
              textAlign: 'center',
            }
          : preset === 'centerTitle'
            ? {
                posX: 50,
                posY: 50,
                fontSize: 28,
                bgStyle: 'none',
                fontStyle: 'serif',
                shadowStyle: 'hard',
                animation: 'fade',
                textAlign: 'center',
              }
            : {};

    const newLayer: StudioTextLayer = {
      id: `txt_${Date.now().toString(36)}`,
      text: preset ? t.studio.hookPresets[preset] : t.studio.textContentPlaceholder.slice(0, 28),
      color: '#F8FAFC',
      bgStyle: 'none',
      fontStyle: 'display',
      fontSize: 28,
      posX: 50,
      posY: 42,
      startTime: start,
      endTime: Math.max(start + 0.5, end),
      animation: 'fade',
      textAlign: 'center',
      opacity: 1,
      shadowStyle: 'hard',
      rotation: 0,
      letterSpacing: 'normal',
      uppercase: false,
      ...presetConfig,
    };
    onAddTextLayer(newLayer);
  };

  const handleDuplicateText = (layer: StudioTextLayer) => {
    if (textLayers.length >= 24) return;
    onAddTextLayer({
      ...layer,
      id: `txt_${Date.now().toString(36)}`,
      posY: Math.min(86, layer.posY + 7),
    });
  };

  const handlePickSticker = (item: StickerCatalogItem) => {
    if (stickerLayers.length >= 24) return;
    const start = Math.max(0, Math.min(safeTotal - 1, Number(currentTime.toFixed(1))));
    const end = Math.min(safeTotal, Number((start + Math.min(4, safeTotal)).toFixed(1)));
    const newSticker: StudioStickerLayer = {
      id: `stk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      category: item.category,
      glyph: item.glyph,
      label: item.label,
      ...(item.mood ? { mood: item.mood } : {}),
      scale: 1,
      rotation: 0,
      opacity: 1,
      posX: 50,
      posY: 36,
      startTime: start,
      endTime: Math.max(start + 0.5, end),
    };
    onAddStickerLayer(newSticker);
  };

  const handleDuplicateSticker = (st: StudioStickerLayer) => {
    if (stickerLayers.length >= 24) return;
    onAddStickerLayer({
      ...st,
      id: `stk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      posX: Math.min(88, st.posX + 6),
      posY: Math.min(84, st.posY + 6),
    });
  };

  if (mode === 'text') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-[var(--vs-ink)]">
              {t.studio.textTitle}
            </h3>
            <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5 leading-relaxed">
              {t.studio.textDesc}
            </p>
          </div>
          <Button
            size="sm"
            disabled={textLayers.length >= 24}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => handleCreateText()}
          >
            {t.studio.addTextBtn}
          </Button>
        </div>

        {/* Quick Hook / Lower-Third Presets */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-[var(--vs-ink-muted)]">
            {t.studio.hookPresetsLabel}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(['hookTop', 'lowerThird', 'centerTitle'] as const).map((presetKey) => (
              <button
                key={presetKey}
                type="button"
                disabled={textLayers.length >= 24}
                onClick={() => handleCreateText(presetKey)}
                className="min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)] border border-[var(--vs-border)] text-[var(--vs-ink)] cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                + {t.studio.hookPresets[presetKey]}
              </button>
            ))}
          </div>
        </div>

        {textLayers.length === 0 ? (
          <div className="p-4 rounded-2xl border border-dashed border-[var(--vs-border-strong)] bg-[var(--vs-surface-subtle)] text-center text-xs text-[var(--vs-ink-muted)]">
            {t.studio.textEmpty}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">
              {textLayers.map((layer) => (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => onSelectTextId(layer.id)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer ${
                    selectedText?.id === layer.id
                      ? 'bg-[var(--vs-accent)] text-white border-transparent'
                      : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] border-[var(--vs-border)]'
                  }`}
                >
                  <Type className="w-3 h-3" />
                  <span className="truncate max-w-[120px]">{layer.text}</span>
                </button>
              ))}
            </div>

            {selectedText && (
              <div className="p-3.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-3">
                <Input
                  id="studio-text-content"
                  label={t.studio.textContentLabel}
                  value={selectedText.text}
                  onChange={(e) =>
                    onUpdateTextLayer(selectedText.id, { text: e.target.value })
                  }
                  maxLength={240}
                />

                {/* Color Swatches */}
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-[var(--vs-ink)]">
                    {t.studio.textColorLabel}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {TEXT_COLOR_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={hex}
                        onClick={() =>
                          onUpdateTextLayer(selectedText.id, { color: hex })
                        }
                        style={{ backgroundColor: hex }}
                        className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                          selectedText.color.toUpperCase() === hex.toUpperCase()
                            ? 'border-[var(--vs-accent)] scale-110'
                            : 'border-white/30'
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label={t.studio.textColorLabel}
                      value={selectedText.color}
                      onChange={(e) =>
                        onUpdateTextLayer(selectedText.id, { color: e.target.value })
                      }
                      className="w-8 h-7 rounded cursor-pointer bg-transparent"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <Select
                    id="studio-text-font"
                    label={t.studio.textFontLabel}
                    value={selectedText.fontStyle}
                    onChange={(e) =>
                      onUpdateTextLayer(selectedText.id, {
                        fontStyle: e.target.value as StudioTextFontStyle,
                      })
                    }
                    options={[
                      { value: 'display', label: t.studio.textFontStyles.display },
                      { value: 'sans', label: t.studio.textFontStyles.sans },
                      { value: 'serif', label: t.studio.textFontStyles.serif },
                      { value: 'mono', label: t.studio.textFontStyles.mono },
                      { value: 'handwritten', label: t.studio.textFontStyles.handwritten },
                    ]}
                  />

                  <Select
                    id="studio-text-backdrop"
                    label={t.studio.textBackdropLabel}
                    value={selectedText.bgStyle}
                    onChange={(e) =>
                      onUpdateTextLayer(selectedText.id, {
                        bgStyle: e.target.value as StudioTextBgStyle,
                      })
                    }
                    options={[
                      { value: 'none', label: t.studio.textBackdrops.none },
                      { value: 'pill', label: t.studio.textBackdrops.pill },
                      { value: 'card', label: t.studio.textBackdrops.card },
                      { value: 'outline', label: t.studio.textBackdrops.outline },
                    ]}
                  />

                  <Select
                    id="studio-text-anim"
                    label={t.studio.textAnimationLabel}
                    value={selectedText.animation}
                    onChange={(e) =>
                      onUpdateTextLayer(selectedText.id, {
                        animation: e.target.value as StudioTextAnimation,
                      })
                    }
                    options={[
                      { value: 'none', label: t.studio.textAnimations.none },
                      { value: 'fade', label: t.studio.textAnimations.fade },
                      { value: 'pop', label: t.studio.textAnimations.pop },
                      { value: 'slide-up', label: t.studio.textAnimations['slide-up'] },
                    ]}
                  />
                </div>

                {/* Align, Shadow & Opacity */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-[var(--vs-ink-secondary)]">
                      {t.studio.textAlignLabel}
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['left', 'center', 'right'] as StudioTextAlign[]).map((align) => {
                        const active = (selectedText.textAlign ?? 'center') === align;
                        return (
                          <button
                            key={align}
                            type="button"
                            aria-label={t.studio.textAligns[align]}
                            onClick={() =>
                              onUpdateTextLayer(selectedText.id, { textAlign: align })
                            }
                            className={`min-h-[34px] rounded-lg border inline-flex items-center justify-center cursor-pointer ${
                              active
                                ? 'bg-[var(--vs-accent)] text-white border-transparent'
                                : 'bg-[var(--vs-surface)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)]'
                            }`}
                          >
                            {align === 'left' ? (
                              <AlignLeft className="w-3.5 h-3.5" />
                            ) : align === 'right' ? (
                              <AlignRight className="w-3.5 h-3.5" />
                            ) : (
                              <AlignCenter className="w-3.5 h-3.5" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <Select
                    id="studio-text-shadow"
                    label={t.studio.textShadowLabel}
                    value={selectedText.shadowStyle ?? 'soft'}
                    onChange={(e) =>
                      onUpdateTextLayer(selectedText.id, {
                        shadowStyle: e.target.value as StudioTextShadowStyle,
                      })
                    }
                    options={[
                      { value: 'none', label: t.studio.textShadows.none },
                      { value: 'soft', label: t.studio.textShadows.soft },
                      { value: 'hard', label: t.studio.textShadows.hard },
                      { value: 'neon', label: t.studio.textShadows.neon },
                    ]}
                  />

                  <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                    <span className="flex items-center justify-between">
                      <span>{t.studio.textOpacityLabel}</span>
                      <strong className="font-mono-tabular">
                        {Math.round((selectedText.opacity ?? 1) * 100)}%
                      </strong>
                    </span>
                    <input
                      type="range"
                      min={0.2}
                      max={1}
                      step={0.05}
                      value={selectedText.opacity ?? 1}
                      onChange={(e) =>
                        onUpdateTextLayer(selectedText.id, {
                          opacity: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#B8A9FF]"
                    />
                  </label>
                </div>

                {/* Font Size Pro Controls: Steppers, Quick Presets & Slider */}
                <div className="space-y-2 p-2.5 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[var(--vs-ink-secondary)]">
                      {t.studio.textSizeLabel}:{' '}
                      <strong className="font-mono-tabular text-[var(--vs-ink)]">
                        {selectedText.fontSize}px
                      </strong>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="-"
                        onClick={() =>
                          onUpdateTextLayer(selectedText.id, {
                            fontSize: Math.max(12, selectedText.fontSize - 2),
                          })
                        }
                        className="w-7 h-7 rounded-lg bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] inline-flex items-center justify-center text-[var(--vs-ink)] cursor-pointer hover:bg-[var(--vs-surface-hover)]"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      {TEXT_SIZE_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() =>
                            onUpdateTextLayer(selectedText.id, { fontSize: p.size })
                          }
                          className={`min-w-[28px] h-7 px-1.5 rounded-lg text-[10px] font-semibold border cursor-pointer ${
                            Math.abs(selectedText.fontSize - p.size) <= 2
                              ? 'bg-[var(--vs-accent)] text-white border-transparent'
                              : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)]'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        aria-label="+"
                        onClick={() =>
                          onUpdateTextLayer(selectedText.id, {
                            fontSize: Math.min(68, selectedText.fontSize + 2),
                          })
                        }
                        className="w-7 h-7 rounded-lg bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] inline-flex items-center justify-center text-[var(--vs-ink)] cursor-pointer hover:bg-[var(--vs-surface-hover)]"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={68}
                    step={1}
                    value={selectedText.fontSize}
                    onChange={(e) =>
                      onUpdateTextLayer(selectedText.id, {
                        fontSize: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#6D4AFF]"
                  />
                </div>

                {/* Pro Typography: Rotation, Letter Spacing, Uppercase */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                  <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                    <span className="flex items-center justify-between">
                      <span>{t.studio.textRotationLabel}</span>
                      <strong className="font-mono-tabular">
                        {selectedText.rotation ?? 0}°
                      </strong>
                    </span>
                    <input
                      type="range"
                      min={-45}
                      max={45}
                      step={1}
                      value={selectedText.rotation ?? 0}
                      onChange={(e) =>
                        onUpdateTextLayer(selectedText.id, {
                          rotation: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#8CC8FF]"
                    />
                  </label>

                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-[var(--vs-ink-secondary)]">
                      {t.studio.textSpacingLabel}
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['tight', 'normal', 'wide'] as StudioTextLetterSpacing[]).map((sp) => {
                        const active = (selectedText.letterSpacing ?? 'normal') === sp;
                        return (
                          <button
                            key={sp}
                            type="button"
                            onClick={() =>
                              onUpdateTextLayer(selectedText.id, { letterSpacing: sp })
                            }
                            className={`min-h-[34px] px-1 rounded-lg border text-[10px] font-semibold cursor-pointer truncate ${
                              active
                                ? 'bg-[var(--vs-accent)] text-white border-transparent'
                                : 'bg-[var(--vs-surface)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)]'
                            }`}
                          >
                            {t.studio.textSpacings[sp]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTextLayer(selectedText.id, {
                        uppercase: !selectedText.uppercase,
                      })
                    }
                    className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      selectedText.uppercase
                        ? 'bg-[var(--vs-accent)] text-white border-transparent'
                        : 'bg-[var(--vs-surface)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)]'
                    }`}
                  >
                    <span className="font-display tracking-wider">AA</span>
                    <span className="truncate">{t.studio.textUppercaseLabel}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                    <span>
                      {t.studio.layerPosXLabel}:{' '}
                      <strong className="font-mono-tabular">{selectedText.posX}%</strong>
                    </span>
                    <input
                      type="range"
                      min={8}
                      max={92}
                      step={1}
                      value={selectedText.posX}
                      onChange={(e) =>
                        onUpdateTextLayer(selectedText.id, { posX: Number(e.target.value) })
                      }
                      className="w-full accent-[#8CC8FF]"
                    />
                  </label>
                  <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                    <span>
                      {t.studio.layerPosYLabel}:{' '}
                      <strong className="font-mono-tabular">{selectedText.posY}%</strong>
                    </span>
                    <input
                      type="range"
                      min={12}
                      max={88}
                      step={1}
                      value={selectedText.posY}
                      onChange={(e) =>
                        onUpdateTextLayer(selectedText.id, { posY: Number(e.target.value) })
                      }
                      className="w-full accent-[#8CC8FF]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                    <span>
                      {t.studio.layerStartLabel}:{' '}
                      <strong className="font-mono-tabular">
                        {selectedText.startTime.toFixed(1)}s
                      </strong>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, selectedText.endTime - 0.5)}
                      step={0.5}
                      value={selectedText.startTime}
                      onChange={(e) =>
                        onUpdateTextLayer(selectedText.id, {
                          startTime: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#6D4AFF]"
                    />
                  </label>
                  <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                    <span>
                      {t.studio.layerEndLabel}:{' '}
                      <strong className="font-mono-tabular">
                        {selectedText.endTime.toFixed(1)}s
                      </strong>
                    </span>
                    <input
                      type="range"
                      min={Math.min(safeTotal, selectedText.startTime + 0.5)}
                      max={safeTotal}
                      step={0.5}
                      value={Math.min(safeTotal, selectedText.endTime)}
                      onChange={(e) =>
                        onUpdateTextLayer(selectedText.id, {
                          endTime: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#6D4AFF]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Crosshair className="w-3.5 h-3.5" />}
                    onClick={() =>
                      onUpdateTextLayer(selectedText.id, { posX: 50, posY: 50 })
                    }
                  >
                    {t.studio.centerLayerBtn}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Clock className="w-3.5 h-3.5" />}
                    onClick={() =>
                      onUpdateTextLayer(selectedText.id, {
                        startTime: 0,
                        endTime: safeTotal,
                      })
                    }
                  >
                    {t.studio.fullDurationBtn}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={textLayers.length >= 24}
                    leftIcon={<Copy className="w-3.5 h-3.5" />}
                    onClick={() => handleDuplicateText(selectedText)}
                  >
                    {t.studio.duplicateLayerBtn}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                    onClick={() => onRemoveTextLayer(selectedText.id)}
                  >
                    {t.studio.removeLayerBtn}
                  </Button>
                </div>
                <p className="text-[11px] text-[var(--vs-ink-muted)]">
                  {t.studio.dragOverlayHint}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // Stickers Panel
  const normalizedSearch = stickerSearch.trim().toLowerCase();
  const categoryItems = useMemo(() => {
    if (normalizedSearch) {
      return STICKER_CATALOG.filter(
        (item) =>
          item.label.toLowerCase().includes(normalizedSearch) ||
          item.glyph.toLowerCase().includes(normalizedSearch)
      );
    }
    return STICKER_CATALOG.filter((item) => item.category === stickerCat);
  }, [normalizedSearch, stickerCat]);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-base font-semibold text-[var(--vs-ink)]">
          {t.studio.stickersTitle}
        </h3>
        <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5 leading-relaxed">
          {t.studio.stickersDesc}
        </p>
      </div>

      {/* Category Tabs + Search */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {STICKER_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setStickerCat(cat);
                setStickerSearch('');
              }}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                stickerCat === cat && !normalizedSearch
                  ? 'bg-[var(--vs-accent)] text-white border-transparent'
                  : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)]'
              }`}
            >
              {t.studio.stickerCategories[cat]}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--vs-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={stickerSearch}
            onChange={(e) => setStickerSearch(e.target.value)}
            placeholder={t.studio.stickerSearchPlaceholder}
            aria-label={t.studio.stickerSearchPlaceholder}
            className="w-full min-h-[36px] pl-8 pr-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-xs text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)]"
          />
        </div>
      </div>

      {/* Sticker Grid */}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[240px] overflow-y-auto pr-1">
        {categoryItems.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={stickerLayers.length >= 24}
            onClick={() => handlePickSticker(item)}
            className="p-2.5 rounded-xl bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)] border border-[var(--vs-border)] flex flex-col items-center justify-center gap-1 text-center cursor-pointer transition-colors disabled:opacity-45"
          >
            <span className="text-lg leading-none">
              {item.category === 'vibely' ? (
                <Sparkles className="w-4 h-4 text-[#B8A9FF]" />
              ) : (
                item.glyph
              )}
            </span>
            <span className="text-[11px] font-medium text-[var(--vs-ink)] truncate max-w-full">
              {item.label}
            </span>
          </button>
        ))}
      </div>

      {/* Active Sticker Controls */}
      {stickerLayers.length === 0 ? (
        <p className="text-xs text-[var(--vs-ink-muted)]">{t.studio.stickersEmpty}</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {stickerLayers.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStickerId(st.id)}
                className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-medium border cursor-pointer ${
                  selectedSticker?.id === st.id
                    ? 'bg-[var(--vs-accent)] text-white border-transparent'
                    : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] border-[var(--vs-border)]'
                }`}
              >
                {st.glyph}
              </button>
            ))}
          </div>

          {selectedSticker && (
            <div className="p-3.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                  <div className="flex items-center justify-between gap-1">
                    <span>
                      {t.studio.stickerScaleLabel}:{' '}
                      <strong className="font-mono-tabular">
                        {selectedSticker.scale.toFixed(2)}x
                      </strong>
                    </span>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="-"
                        onClick={() =>
                          onUpdateStickerLayer(selectedSticker.id, {
                            scale: Math.max(0.4, Number((selectedSticker.scale - 0.15).toFixed(2))),
                          })
                        }
                        className="w-6 h-6 rounded-md bg-[var(--vs-surface)] border border-[var(--vs-border)] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="+"
                        onClick={() =>
                          onUpdateStickerLayer(selectedSticker.id, {
                            scale: Math.min(3, Number((selectedSticker.scale + 0.15).toFixed(2))),
                          })
                        }
                        className="w-6 h-6 rounded-md bg-[var(--vs-surface)] border border-[var(--vs-border)] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={3}
                    step={0.05}
                    value={selectedSticker.scale}
                    onChange={(e) =>
                      onUpdateStickerLayer(selectedSticker.id, {
                        scale: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#6D4AFF]"
                  />
                </div>
                <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                  <span>
                    {t.studio.stickerRotationLabel}:{' '}
                    <strong className="font-mono-tabular">
                      {selectedSticker.rotation}°
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={selectedSticker.rotation}
                    onChange={(e) =>
                      onUpdateStickerLayer(selectedSticker.id, {
                        rotation: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#8CC8FF]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                  <span>
                    {t.studio.stickerOpacityLabel}:{' '}
                    <strong className="font-mono-tabular">
                      {Math.round((selectedSticker.opacity ?? 1) * 100)}%
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={selectedSticker.opacity ?? 1}
                    onChange={(e) =>
                      onUpdateStickerLayer(selectedSticker.id, {
                        opacity: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#B8A9FF]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                  <span>
                    {t.studio.layerPosXLabel}:{' '}
                    <strong className="font-mono-tabular">{selectedSticker.posX}%</strong>
                  </span>
                  <input
                    type="range"
                    min={8}
                    max={92}
                    step={1}
                    value={selectedSticker.posX}
                    onChange={(e) =>
                      onUpdateStickerLayer(selectedSticker.id, {
                        posX: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#8CC8FF]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                  <span>
                    {t.studio.layerPosYLabel}:{' '}
                    <strong className="font-mono-tabular">{selectedSticker.posY}%</strong>
                  </span>
                  <input
                    type="range"
                    min={12}
                    max={88}
                    step={1}
                    value={selectedSticker.posY}
                    onChange={(e) =>
                      onUpdateStickerLayer(selectedSticker.id, {
                        posY: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#8CC8FF]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                  <span>
                    {t.studio.layerStartLabel}:{' '}
                    <strong className="font-mono-tabular">
                      {selectedSticker.startTime.toFixed(1)}s
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, selectedSticker.endTime - 0.5)}
                    step={0.5}
                    value={selectedSticker.startTime}
                    onChange={(e) =>
                      onUpdateStickerLayer(selectedSticker.id, {
                        startTime: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#6EE7B7]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                  <span>
                    {t.studio.layerEndLabel}:{' '}
                    <strong className="font-mono-tabular">
                      {selectedSticker.endTime.toFixed(1)}s
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={Math.min(safeTotal, selectedSticker.startTime + 0.5)}
                    max={safeTotal}
                    step={0.5}
                    value={Math.min(safeTotal, selectedSticker.endTime)}
                    onChange={(e) =>
                      onUpdateStickerLayer(selectedSticker.id, {
                        endTime: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#6EE7B7]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Crosshair className="w-3.5 h-3.5" />}
                  onClick={() =>
                    onUpdateStickerLayer(selectedSticker.id, { posX: 50, posY: 50 })
                  }
                >
                  {t.studio.centerLayerBtn}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Clock className="w-3.5 h-3.5" />}
                  onClick={() =>
                    onUpdateStickerLayer(selectedSticker.id, {
                      startTime: 0,
                      endTime: safeTotal,
                    })
                  }
                >
                  {t.studio.fullDurationBtn}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={stickerLayers.length >= 24}
                  leftIcon={<Copy className="w-3.5 h-3.5" />}
                  onClick={() => handleDuplicateSticker(selectedSticker)}
                >
                  {t.studio.duplicateLayerBtn}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={() => onRemoveStickerLayer(selectedSticker.id)}
                >
                  {t.studio.removeLayerBtn}
                </Button>
              </div>
              <p className="text-[11px] text-[var(--vs-ink-muted)]">
                {t.studio.dragOverlayHint}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
