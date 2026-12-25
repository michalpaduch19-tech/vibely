import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Crown,
  Eye,
  Library,
  Music,
  Play,
  Search,
  Sparkles,
  Square,
  Star,
  X,
} from 'lucide-react';
import {
  CREATIVE_ANIMATIONS,
  CREATIVE_BACKGROUNDS,
  CREATIVE_FONTS,
  CREATIVE_LIBRARY_CATEGORIES,
  CREATIVE_STICKERS,
  CREATIVE_TRANSITIONS,
  CreativeLibraryCategoryId,
  STUDIO_EFFECT_SPECS,
  STUDIO_FRAMES,
} from '../../data/studioCreativeLibrary';
import { buildProFilterThumbnailCss, STUDIO_PRO_FILTERS } from '../../data/studioProFilters';
import { PREMIUM_TEMPLATE_IDS, StudioPremiumFeatureId } from '../../data/studioSubscription';
import { STUDIO_TEMPLATES, StudioTemplateDefinition } from '../../data/studioTemplates';
import { studioAudioSynth, STUDIO_SYNTH_TRACKS, StudioSynthTrackPreset } from '../../utils/studioAudio';
import {
  loadCreativeFavs,
  loadCreativeRecents,
  pushCreativeRecent,
  StudioEffectId,
  StudioFrameId,
  toggleCreativeFav,
} from '../../utils/studioPreferences';
import {
  StudioTextAnimation,
  StudioTextFontStyle,
  StudioTransitionType,
  VibeItem,
} from '../../types/vibe';

interface UnifiedLibraryItem {
  key: string;
  category: CreativeLibraryCategoryId;
  id: string;
  title: string;
  subtitle: string;
  description: string;
  gradient?: string;
  filterCss?: string;
  glyph?: string;
  fontClass?: string;
  fontSample?: string;
  isPremium: boolean;
  raw?: unknown;
}

interface StudioCreativeLibraryModalProps {
  open: boolean;
  language: 'pl' | 'en';
  isPremium: boolean;
  initialCategory?: CreativeLibraryCategoryId;
  previewImageUrl?: string | null;
  onClose: () => void;
  onInspectPremiumFeature?: (featureId: StudioPremiumFeatureId) => void;
  onApplyEffect: (effectId: Exclude<StudioEffectId, 'none'>) => void;
  onApplyFilter: (filterId: string) => void;
  onApplyTransition: (transition: StudioTransitionType) => void;
  onAddSticker: (glyph: string, label: string, category: 'emoji' | 'mood' | 'decorative' | 'vibely') => void;
  onApplyAnimation: (animation: StudioTextAnimation) => void;
  onApplyFont: (fontStyle: StudioTextFontStyle) => void;
  onApplyBackground: (variant: VibeItem['backdropVariant']) => void;
  onApplyFrame: (frameId: StudioFrameId) => void;
  onApplyMusicTrack: (track: StudioSynthTrackPreset) => void;
  onApplyTemplate: (template: StudioTemplateDefinition) => void;
}

const PREMIUM_FILTER_CATS = new Set(['cinematic', 'moody', 'vintage']);

export function StudioCreativeLibraryModal({
  open,
  language,
  isPremium,
  initialCategory = 'effects',
  previewImageUrl,
  onClose,
  onInspectPremiumFeature,
  onApplyEffect,
  onApplyFilter,
  onApplyTransition,
  onAddSticker,
  onApplyAnimation,
  onApplyFont,
  onApplyBackground,
  onApplyFrame,
  onApplyMusicTrack,
  onApplyTemplate,
}: StudioCreativeLibraryModalProps) {
  const isPl = language === 'pl';
  const [category, setCategory] = useState<CreativeLibraryCategoryId>(initialCategory);
  const [filterMode, setFilterMode] = useState<'all' | 'favorites' | 'recent'>('all');
  const [search, setSearch] = useState('');
  const [favKeys, setFavKeys] = useState<string[]>(() => loadCreativeFavs());
  const [recentKeys, setRecentKeys] = useState<string[]>(() => loadCreativeRecents());
  const [previewItem, setPreviewItem] = useState<UnifiedLibraryItem | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [justAppliedKey, setJustAppliedKey] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setCategory(initialCategory);
      setPreviewItem(null);
    } else {
      studioAudioSynth.stop();
      setPlayingTrackId(null);
    }
  }, [open, initialCategory]);

  const allItems: UnifiedLibraryItem[] = useMemo(() => {
    const out: UnifiedLibraryItem[] = [];

    // 1. Effects (15)
    STUDIO_EFFECT_SPECS.forEach((fx) => {
      out.push({
        key: `effects:${fx.id}`,
        category: 'effects',
        id: fx.id,
        title: isPl ? fx.labelPl : fx.labelEn,
        subtitle: isPl ? 'Efekt wizualny' : 'Visual effect',
        description: isPl ? fx.descPl : fx.descEn,
        gradient: fx.gradient,
        isPremium: fx.isPremium,
      });
    });

    // 2. Filters (60)
    STUDIO_PRO_FILTERS.forEach((f) => {
      out.push({
        key: `filters:${f.id}`,
        category: 'filters',
        id: f.id,
        title: f.name,
        subtitle: f.category,
        description: isPl
          ? `Preset kolorystyczny z kategorii ${f.category}. Regulacja intensywności 0–100%.`
          : `Color grading preset in ${f.category}. Adjustable 0–100% intensity.`,
        gradient: f.swatchGradient,
        filterCss: buildProFilterThumbnailCss(f),
        isPremium: PREMIUM_FILTER_CATS.has(f.category),
      });
    });

    // 3. Transitions
    CREATIVE_TRANSITIONS.forEach((tr) => {
      out.push({
        key: `transitions:${tr.id}`,
        category: 'transitions',
        id: tr.id,
        title: tr.label,
        subtitle: isPl ? 'Przejście między klipami' : 'Clip transition',
        description: isPl ? tr.descPl : tr.descEn,
        gradient: tr.gradient,
        isPremium: tr.isPremium,
      });
    });

    // 4. Stickers
    CREATIVE_STICKERS.forEach((st) => {
      out.push({
        key: `stickers:${st.id}`,
        category: 'stickers',
        id: st.id,
        title: isPl ? st.labelPl : st.labelEn,
        subtitle: st.category,
        description: isPl
          ? 'Interaktywna naklejka — możesz ją przeciągać, skalować i obracać na ekranie.'
          : 'Interactive sticker — drag, scale, and rotate directly on stage.',
        glyph: st.glyph,
        isPremium: st.isPremium,
        raw: st,
      });
    });

    // 5. Animations
    CREATIVE_ANIMATIONS.forEach((an) => {
      out.push({
        key: `animations:${an.id}`,
        category: 'animations',
        id: an.id,
        title: isPl ? an.labelPl : an.labelEn,
        subtitle: isPl ? 'Animacja tekstu' : 'Text animation',
        description: isPl ? an.descPl : an.descEn,
        gradient: an.gradient,
        isPremium: an.isPremium,
      });
    });

    // 6. Fonts
    CREATIVE_FONTS.forEach((fn) => {
      out.push({
        key: `fonts:${fn.id}`,
        category: 'fonts',
        id: fn.id,
        title: fn.label,
        subtitle: isPl ? 'Typografia' : 'Typography',
        description: isPl
          ? 'Zastosuj ten krój pisma do wybranej warstwy tekstu lub nagłówka.'
          : 'Apply this font style to your active text layer.',
        fontClass: fn.cssClass,
        fontSample: isPl ? fn.samplePl : fn.sampleEn,
        isPremium: fn.isPremium,
      });
    });

    // 7. Backgrounds
    CREATIVE_BACKGROUNDS.forEach((bg) => {
      out.push({
        key: `backgrounds:${bg.id}`,
        category: 'backgrounds',
        id: bg.id,
        title: isPl ? bg.labelPl : bg.labelEn,
        subtitle: isPl ? 'Tło projektu' : 'Project backdrop',
        description: isPl ? bg.descPl : bg.descEn,
        gradient: bg.gradient,
        isPremium: bg.isPremium,
      });
    });

    // 8. Frames
    STUDIO_FRAMES.forEach((fr) => {
      out.push({
        key: `frames:${fr.id}`,
        category: 'frames',
        id: fr.id,
        title: isPl ? fr.labelPl : fr.labelEn,
        subtitle: isPl ? 'Ramka kadru' : 'Frame overlay',
        description: isPl ? fr.descPl : fr.descEn,
        gradient: fr.gradient,
        isPremium: fr.isPremium,
      });
    });

    // 9. Music
    STUDIO_SYNTH_TRACKS.forEach((tr) => {
      out.push({
        key: `music:${tr.id}`,
        category: 'music',
        id: tr.id,
        title: tr.fallbackLabel,
        subtitle: `${tr.bpm} BPM · ${tr.artist}`,
        description: isPl
          ? `Wbudowana ścieżka audio z licencją ${tr.license}. Odsłuchaj przed dodaniem.`
          : `Built-in synth soundtrack (${tr.license}). Preview before adding.`,
        gradient: 'from-[#8B5CF6]/70 via-[#1B1E26] to-[#20D6C7]/50',
        isPremium: false,
        raw: tr,
      });
    });

    // 10. Templates
    STUDIO_TEMPLATES.forEach((tpl) => {
      out.push({
        key: `templates:${tpl.id}`,
        category: 'templates',
        id: tpl.id,
        title: isPl ? tpl.namePl : tpl.nameEn,
        subtitle: `${tpl.aspectRatio} · ${tpl.durationSeconds}s`,
        description: isPl
          ? `Gotowy szablon (${tpl.category}) z dobranym efektem, przejściem i muzyką.`
          : `Ready template (${tpl.category}) with paired effect, transition, and audio.`,
        gradient: tpl.gradientClass,
        isPremium: PREMIUM_TEMPLATE_IDS.has(tpl.id),
        raw: tpl,
      });
    });

    return out;
  }, [isPl]);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allItems.filter((item) => {
      if (filterMode === 'all' && item.category !== category) return false;
      if (filterMode === 'favorites' && !favKeys.includes(item.key)) return false;
      if (filterMode === 'recent' && !recentKeys.includes(item.key)) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.subtitle.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allItems, category, filterMode, favKeys, recentKeys, search]);

  if (!open) return null;

  const handleToggleFav = (key: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setFavKeys(toggleCreativeFav(key));
  };

  const handleToggleAudioPreview = (track: StudioSynthTrackPreset, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (playingTrackId === track.id) {
      studioAudioSynth.stop();
      setPlayingTrackId(null);
    } else {
      studioAudioSynth.start(track.id, 0.55);
      setPlayingTrackId(track.id);
    }
  };

  const handleApply = (item: UnifiedLibraryItem) => {
    setRecentKeys(pushCreativeRecent(item.key));
    setJustAppliedKey(item.key);
    window.setTimeout(() => setJustAppliedKey(null), 1500);

    switch (item.category) {
      case 'effects':
        onApplyEffect(item.id as Exclude<StudioEffectId, 'none'>);
        break;
      case 'filters':
        onApplyFilter(item.id);
        break;
      case 'transitions':
        onApplyTransition(item.id as StudioTransitionType);
        break;
      case 'stickers': {
        const raw = item.raw as { glyph: string; labelPl: string; labelEn: string; category: 'emoji' | 'mood' | 'decorative' | 'vibely' };
        onAddSticker(raw.glyph, isPl ? raw.labelPl : raw.labelEn, raw.category);
        break;
      }
      case 'animations':
        onApplyAnimation(item.id as StudioTextAnimation);
        break;
      case 'fonts':
        onApplyFont(item.id as StudioTextFontStyle);
        break;
      case 'backgrounds':
        onApplyBackground(item.id as VibeItem['backdropVariant']);
        break;
      case 'frames':
        onApplyFrame(item.id as StudioFrameId);
        break;
      case 'music':
        onApplyMusicTrack(item.raw as StudioSynthTrackPreset);
        break;
      case 'templates':
        onApplyTemplate(item.raw as StudioTemplateDefinition);
        break;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isPl ? 'Biblioteka kreatywna' : 'Creative Library'}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
    >
      <div className="w-full max-w-5xl max-h-[90dvh] rounded-[20px] border border-[#262A36] bg-[#111318] text-[#F4F5F8] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#262A36] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Library className="w-4 h-4 text-[#8B5CF6] shrink-0" />
            <h3 className="font-display text-sm sm:text-base font-bold truncate">
              {isPl ? 'Biblioteka kreatywna (10 kategorii)' : 'Creative Library (10 categories)'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isPl ? 'Zamknij' : 'Close'}
            className="w-8 h-8 rounded-lg hover:bg-[#1B1E26] text-[#9AA2B2] hover:text-white inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search + Filter Pills */}
        <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-[#262A36] space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[#9AA2B2] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isPl ? 'Szukaj efektów, filtrów, muzyki, czcionek...' : 'Search effects, filters, music, fonts...'}
                className="w-full h-9 pl-8 pr-3 rounded-[10px] bg-[#0D0E12] border border-[#262A36] text-xs text-white placeholder:text-[#7E8799] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: isPl ? 'Wszystkie' : 'All', icon: null },
                  { id: 'favorites', label: `${isPl ? 'Ulubione' : 'Favorites'} (${favKeys.length})`, icon: <Star className="w-3 h-3 text-amber-400" /> },
                  { id: 'recent', label: `${isPl ? 'Ostatnie' : 'Recent'} (${recentKeys.length})`, icon: <Clock className="w-3 h-3 text-[#20D6C7]" /> },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilterMode(pill.id)}
                  className={`h-9 px-3 rounded-[10px] border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    filterMode === pill.id
                      ? 'bg-[#8B5CF6] text-white border-transparent'
                      : 'bg-[#14161C] text-[#9AA2B2] border-[#262A36] hover:text-white'
                  }`}
                >
                  {pill.icon}
                  <span>{pill.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 10 Category Strip */}
          {filterMode === 'all' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar studio-scroll-x">
              {CREATIVE_LIBRARY_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategory(cat.id);
                      setPreviewItem(null);
                    }}
                    className={`h-8 px-3 rounded-[10px] border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#1B1E26] border-[#8B5CF6] text-white'
                        : 'bg-[#0D0E12] border-[#262A36] text-[#9AA2B2] hover:text-white'
                    }`}
                  >
                    {isPl ? cat.labelPl : cat.labelEn}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Body: Grid + Live Preview-Before-Apply Pane */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
            {visibleItems.length === 0 ? (
              <div className="py-16 text-center text-xs text-[#9AA2B2]">
                {isPl ? 'Brak elementów spełniających wybrane kryteria.' : 'No matching items found.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {visibleItems.map((item) => {
                  const isFav = favKeys.includes(item.key);
                  const isSelected = previewItem?.key === item.key;
                  const applied = justAppliedKey === item.key;
                  const locked = !isPremium && item.isPremium;
                  return (
                    <div
                      key={item.key}
                      role="button"
                      tabIndex={0}
                      onClick={() => setPreviewItem(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setPreviewItem(item);
                        }
                      }}
                      className={`group rounded-[14px] border overflow-hidden cursor-pointer transition-all flex flex-col ${
                        isSelected
                          ? 'border-[#8B5CF6] bg-[#1B1E26] ring-1 ring-[#8B5CF6]/50'
                          : 'border-[#262A36] bg-[#14161C] hover:border-[#8B5CF6]/50'
                      }`}
                    >
                      {/* Thumbnail */}
                      <div className={`relative h-20 overflow-hidden flex items-center justify-center ${item.gradient ? `bg-gradient-to-br ${item.gradient}` : 'bg-[#0D0E12]'}`}>
                        {item.category === 'filters' && previewImageUrl ? (
                          <img
                            src={previewImageUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            style={{ filter: item.filterCss || undefined }}
                            className="w-full h-full object-cover"
                          />
                        ) : item.glyph ? (
                          <span className="text-3xl">{item.glyph}</span>
                        ) : item.fontSample ? (
                          <span className={`px-2 text-center text-xs text-white ${item.fontClass || ''}`}>
                            {item.fontSample}
                          </span>
                        ) : item.category === 'music' ? (
                          <button
                            type="button"
                            onClick={(e) => handleToggleAudioPreview(item.raw as StudioSynthTrackPreset, e)}
                            className="w-9 h-9 rounded-full bg-black/60 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                          >
                            {playingTrackId === item.id ? (
                              <Square className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            )}
                          </button>
                        ) : (
                          <Sparkles className="w-4 h-4 text-white/75" />
                        )}

                        {/* Subtle FREE / Crown indicator */}
                        {item.isPremium ? (
                          <span
                            title="Premium"
                            aria-label="Premium"
                            className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-[#0D0E12]/80 border border-[#F5C451]/45 inline-flex items-center justify-center text-[#F5C451]"
                          >
                            <Crown className="w-3 h-3" />
                          </span>
                        ) : (
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#0D0E12]/75 text-[8px] font-semibold text-[#C7CDD8]">
                            FREE
                          </span>
                        )}

                        {/* Favorite button */}
                        <button
                          type="button"
                          onClick={(e) => handleToggleFav(item.key, e)}
                          aria-label={isPl ? 'Ulubiony' : 'Favorite'}
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 flex items-center justify-center cursor-pointer"
                        >
                          <Star className={`w-3 h-3 ${isFav ? 'fill-amber-400 text-amber-400' : 'text-white/70'}`} />
                        </button>
                      </div>

                      <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">{item.title}</p>
                          <p className="text-[10px] text-[#9AA2B2] truncate capitalize">{item.subtitle}</p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleApply(item);
                          }}
                          className={`w-full h-7 rounded-lg text-[10px] font-semibold cursor-pointer inline-flex items-center justify-center gap-1 ${
                            applied
                              ? 'bg-[#22C55E] text-[#09090D]'
                              : 'bg-[#1B1E26] border border-[#262A36] hover:border-[#8B5CF6] text-white'
                          }`}
                        >
                          {applied ? <Check className="w-3 h-3" /> : null}
                          <span>{applied ? (isPl ? 'Zastosowano' : 'Applied') : (isPl ? 'Zastosuj' : 'Apply')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Side: Live Inspect / Preview-Before-Apply Pane */}
          <div className="lg:w-[290px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#262A36] bg-[#0D0E12] p-4 flex flex-col gap-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#C4B5FD]">
              <Eye className="w-3.5 h-3.5" />
              <span>{isPl ? 'Podgląd przed zastosowaniem' : 'Preview before apply'}</span>
            </div>

            {previewItem ? (
              <div className="space-y-3">
                <div className={`h-36 rounded-[14px] border border-[#262A36] overflow-hidden flex items-center justify-center relative ${previewItem.gradient ? `bg-gradient-to-br ${previewItem.gradient}` : 'bg-[#14161C]'}`}>
                  {previewItem.category === 'filters' && previewImageUrl ? (
                    <img
                      src={previewImageUrl}
                      alt={previewItem.title}
                      referrerPolicy="no-referrer"
                      style={{ filter: previewItem.filterCss || undefined }}
                      className="w-full h-full object-cover"
                    />
                  ) : previewItem.glyph ? (
                    <span className="text-6xl">{previewItem.glyph}</span>
                  ) : previewItem.fontSample ? (
                    <span className={`px-3 text-center text-lg text-white ${previewItem.fontClass || ''}`}>
                      {previewItem.fontSample}
                    </span>
                  ) : previewItem.category === 'music' ? (
                    <button
                      type="button"
                      onClick={(e) => handleToggleAudioPreview(previewItem.raw as StudioSynthTrackPreset, e)}
                      className="px-4 py-2 rounded-xl bg-black/70 border border-white/25 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      {playingTrackId === previewItem.id ? <Square className="w-4 h-4 fill-current" /> : <Music className="w-4 h-4" />}
                      <span>{playingTrackId === previewItem.id ? (isPl ? 'Zatrzymaj' : 'Stop') : (isPl ? 'Odsłuchaj' : 'Listen')}</span>
                    </button>
                  ) : (
                    <span className="px-3 py-1.5 rounded-lg bg-black/50 text-white text-xs font-semibold">
                      {previewItem.title}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-white truncate">{previewItem.title}</h4>
                    <span
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                        previewItem.isPremium
                          ? 'bg-[#F5C451]/15 text-[#F5C451]'
                          : 'bg-[#6EE7B7]/15 text-[#6EE7B7]'
                      }`}
                    >
                      {previewItem.isPremium && <Crown className="w-2.5 h-2.5" />}
                      {previewItem.isPremium ? 'PREMIUM' : 'FREE'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9AA2B2] leading-relaxed">{previewItem.description}</p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleApply(previewItem)}
                    className="flex-1 h-9 rounded-[10px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-xs font-semibold text-white cursor-pointer"
                  >
                    {isPl ? 'Zastosuj do projektu' : 'Apply to project'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleFav(previewItem.key)}
                    className="w-9 h-9 rounded-[10px] border border-[#262A36] bg-[#14161C] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Star className={`w-4 h-4 ${favKeys.includes(previewItem.key) ? 'fill-amber-400 text-amber-400' : 'text-[#9AA2B2]'}`} />
                  </button>
                </div>

                {!isPremium && previewItem.isPremium && (
                  <button
                    type="button"
                    onClick={() => onInspectPremiumFeature?.('premium_library')}
                    className="w-full h-8 rounded-[10px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-[11px] font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>{isPl ? 'Odblokuj Premium' : 'Unlock Premium'}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-[12px] border border-dashed border-[#262A36] p-5 text-center text-[11px] text-[#9AA2B2]">
                {isPl
                  ? 'Kliknij dowolny element po lewej, aby sprawdzić jego wygląd i opis przed zastosowaniem.'
                  : 'Click any item on the left to inspect its preview and details before applying.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
