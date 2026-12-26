import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Captions,
  Check,
  Grid,
  Lock,
  Mic,
  MicOff,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useLanguage } from '../../../context/LanguageContext';
import { useToast } from '../../../context/ToastContext';
import {
  generateAutoCaptionsFromMedia,
  getAutoCaptionsStatus,
} from '../../../services/studio/autoCaptionsService';
import {
  requestStudioAiAssist,
  StudioAiAssistResult,
} from '../../../services/studio/studioAiService';
import {
  AccentColorId,
  StudioCoverOverlay,
  StudioPollCardRadius,
  StudioPollConfig,
  StudioPollOptionId,
  StudioPollStyle,
  VibeItem,
  VibeMood,
} from '../../../types/vibe';
import {
  autoTimeCaptionLines,
  captureVideoElementFrame,
  formatStudioTime,
  parseCaptionCuesWithLineIndex,
  StudioDraftSegment,
  TEXT_COLOR_PRESETS,
} from '../../../utils/studio';
import { StudioCaptionStyle } from '../../../utils/studioPreferences';
import {
  ProSubtitleConfig,
  ProSubtitleCue,
} from '../../../data/studioSubtitlesPro';
import { StudioProSubtitlesPanel } from '../StudioProSubtitlesPanel';
import { Button } from '../../ui/Button';
import { Input, Select, Switch, Textarea } from '../../ui/FormControls';

interface PollsCaptionsCoverPanelProps {
  mode: 'polls' | 'captions' | 'cover';
  totalDuration: number;
  currentTime: number;
  onSeek: (timeSec: number) => void;
  // Polls
  pollConfig: StudioPollConfig;
  onChangePollConfig: (next: StudioPollConfig) => void;
  // Captions
  captionsText: string;
  onChangeCaptionsText: (next: string) => void;
  captionStyle?: StudioCaptionStyle;
  onChangeCaptionStyle?: (style: StudioCaptionStyle) => void;
  subtitleCues?: ProSubtitleCue[];
  onChangeSubtitleCues?: (next: ProSubtitleCue[]) => void;
  subtitleConfig?: ProSubtitleConfig;
  onChangeSubtitleConfig?: (next: ProSubtitleConfig) => void;
  onOpenExportModal?: () => void;
  selectedSegment?: StudioDraftSegment | null;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  segments: StudioDraftSegment[];
  // AI context (optional)
  title?: string;
  mood?: VibeMood;
  musicTitle?: string;
  onApplyAiTitle?: (nextTitle: string) => void;
  onApplyAiDescription?: (nextDesc: string) => void;
  onApplyAiHashtags?: (tags: string[]) => void;
  // Cover
  posterUrl?: string;
  onSetPoster: (url: string, file?: File) => void;
  coverOverlay: StudioCoverOverlay;
  onChangeCoverOverlay: (next: StudioCoverOverlay) => void;
  backdropVariant: VibeItem['backdropVariant'];
  onChangeBackdropVariant: (next: VibeItem['backdropVariant']) => void;
  coverPreviewMode: boolean;
  onToggleCoverPreview: () => void;
  activeVideoElement: HTMLVideoElement | null;
  isPremium?: boolean;
  onOpenPremium?: () => void;
  onInspectPremiumFeature?: (featureId: import('../../../data/studioSubscription').StudioPremiumFeatureId) => void;
}

interface SpeechRecognitionResultEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstanceLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const CAPTION_STYLE_OPTIONS: Array<{
  id: StudioCaptionStyle;
  labelPl: string;
  labelEn: string;
  sampleClass: string;
}> = [
  {
    id: 'classic',
    labelPl: 'Klasyczny',
    labelEn: 'Classic',
    sampleClass: 'bg-black/75 text-white border border-white/15',
  },
  {
    id: 'highlight',
    labelPl: 'Zakreślacz',
    labelEn: 'Highlight',
    sampleClass: 'bg-[#2EE6C5] text-[#060913] font-bold',
  },
  {
    id: 'neon',
    labelPl: 'Neon Vibely',
    labelEn: 'Neon',
    sampleClass: 'bg-[#0b0e1c]/85 text-[#2EE6C5] border border-[#6D4AFF]/70 shadow-[0_0_10px_rgba(109,74,255,0.45)]',
  },
  {
    id: 'minimal',
    labelPl: 'Minimal',
    labelEn: 'Minimal',
    sampleClass: 'bg-transparent text-white border border-white/25',
  },
  {
    id: 'bold-box',
    labelPl: 'Mocny boks',
    labelEn: 'Bold Box',
    sampleClass: 'bg-[#6D4AFF] text-white font-extrabold uppercase tracking-wide',
  },
];

const ACCENT_OPTIONS: AccentColorId[] = ['violet', 'blue', 'mint', 'lavender'];

export function PollsCaptionsCoverPanel({
  mode,
  totalDuration,
  currentTime,
  onSeek,
  pollConfig,
  onChangePollConfig,
  captionsText,
  onChangeCaptionsText,
  captionStyle = 'classic',
  onChangeCaptionStyle,
  subtitleCues,
  onChangeSubtitleCues,
  subtitleConfig,
  onChangeSubtitleConfig,
  onOpenExportModal,
  selectedSegment,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  segments,
  title,
  mood,
  musicTitle,
  onApplyAiTitle,
  onApplyAiDescription,
  onApplyAiHashtags,
  posterUrl,
  onSetPoster,
  coverOverlay,
  onChangeCoverOverlay,
  backdropVariant,
  onChangeBackdropVariant,
  coverPreviewMode,
  onToggleCoverPreview,
  activeVideoElement,
  isPremium = true,
  onOpenPremium,
  onInspectPremiumFeature,
}: PollsCaptionsCoverPanelProps) {
  const { language, t, format } = useLanguage();
  const isPl = language === 'pl';
  const { showToast } = useToast();
  const sttStatus = getAutoCaptionsStatus();

  const [cueInput, setCueInput] = useState('');
  const [sttBusy, setSttBusy] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);

  // Web Speech API live dictation state
  const [speechSupported] = useState(() => Boolean(getSpeechRecognitionCtor()));
  const [isDictating, setIsDictating] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const captionsLatestRef = useRef(captionsText);
  const currentTimeRef = useRef(currentTime);

  // Gemini AI Assist state
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<StudioAiAssistResult | null>(null);
  const [appliedTag, setAppliedTag] = useState<string | null>(null);

  useEffect(() => {
    captionsLatestRef.current = captionsText;
  }, [captionsText]);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop errors on unmount
      }
      recognitionRef.current = null;
    };
  }, []);

  const safeTotal = Math.max(2, totalDuration);

  if (mode === 'polls') {
    const updateOption = (index: number, label: string) => {
      const next = pollConfig.options.map((opt, idx) =>
        idx === index ? { ...opt, label } : opt
      );
      onChangePollConfig({ ...pollConfig, options: next });
    };

    const handleAddOption = () => {
      if (pollConfig.options.length >= 4) return;
      const nextIdx = pollConfig.options.length;
      const nextId = `opt_${nextIdx}` as StudioPollOptionId;
      onChangePollConfig({
        ...pollConfig,
        options: [...pollConfig.options, { id: nextId, label: '' }],
      });
    };

    const handleRemoveOption = (index: number) => {
      if (pollConfig.options.length <= 2) return;
      const remaining = pollConfig.options
        .filter((_, idx) => idx !== index)
        .map((opt, idx) => ({
          id: `opt_${idx}` as StudioPollOptionId,
          label: opt.label,
        }));
      onChangePollConfig({ ...pollConfig, options: remaining });
    };

    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-[var(--vs-ink)]">
            {t.studio.pollsTitle}
          </h3>
          <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5 leading-relaxed">
            {t.studio.pollsDesc}
          </p>
        </div>

        <Switch
          id="studio-poll-enable"
          checked={pollConfig.enabled}
          onChange={(checked) =>
            onChangePollConfig({
              ...pollConfig,
              enabled: checked,
              endTime: Math.min(safeTotal, Math.max(pollConfig.startTime + 1, pollConfig.endTime)),
            })
          }
          label={t.studio.pollEnableLabel}
        />

        {pollConfig.enabled && (
          <div className="p-3.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-3">
            <Input
              id="studio-poll-question"
              label={t.studio.pollQuestionLabel}
              placeholder={t.studio.pollQuestionPlaceholder}
              value={pollConfig.question}
              onChange={(e) =>
                onChangePollConfig({ ...pollConfig, question: e.target.value })
              }
              maxLength={140}
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--vs-ink)]">
                  {t.studio.pollOptionsLabel}
                </span>
                {pollConfig.options.length < 4 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                    onClick={handleAddOption}
                  >
                    {t.studio.pollAddOptionBtn}
                  </Button>
                )}
              </div>

              {pollConfig.options.map((opt, idx) => (
                <div key={opt.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={opt.label}
                    onChange={(e) => updateOption(idx, e.target.value)}
                    placeholder={format(t.studio.pollOptionPlaceholder, { num: idx + 1 })}
                    maxLength={60}
                    className="flex-1 min-h-[38px] px-3 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)] text-xs text-[var(--vs-ink)]"
                  />
                  {pollConfig.options.length > 2 && (
                    <button
                      type="button"
                      aria-label={t.studio.pollRemoveOptionAria}
                      onClick={() => handleRemoveOption(idx)}
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                id="studio-poll-style"
                label={t.studio.pollStyleLabel}
                value={pollConfig.styleVariant}
                onChange={(e) =>
                  onChangePollConfig({
                    ...pollConfig,
                    styleVariant: e.target.value as StudioPollStyle,
                  })
                }
                options={[
                  { value: 'glass', label: t.studio.pollStyles.glass },
                  { value: 'solid', label: t.studio.pollStyles.solid },
                  { value: 'neon-border', label: t.studio.pollStyles['neon-border'] },
                  { value: 'minimal', label: t.studio.pollStyles.minimal },
                ]}
              />

              <Select
                id="studio-poll-accent"
                label={t.studio.pollAccentLabel}
                value={pollConfig.accentColor}
                onChange={(e) =>
                  onChangePollConfig({
                    ...pollConfig,
                    accentColor: e.target.value as AccentColorId,
                    customAccentHex: undefined,
                  })
                }
                options={ACCENT_OPTIONS.map((a) => ({
                  value: a,
                  label: t.settings.accents[a],
                }))}
              />
            </div>

            {/* Pro Custom Poll Theme, Colors, Shape & Opacity */}
            <div className="p-3 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vs-ink)]">
                  <Palette className="w-3.5 h-3.5 text-[#B8A9FF]" />
                  {t.studio.pollCustomThemeLabel}
                </span>
                {(pollConfig.customBgHex || pollConfig.customAccentHex || pollConfig.customTextHex) && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangePollConfig({
                        ...pollConfig,
                        customBgHex: undefined,
                        customAccentHex: undefined,
                        customTextHex: undefined,
                        cardOpacity: undefined,
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--vs-accent-ink)] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {t.studio.pollResetCustomColorsBtn}
                  </button>
                )}
              </div>

              {/* 1-tap Pro Presets */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  [
                    {
                      key: 'midnightGlass',
                      bg: '#0C1224',
                      accent: '#7C5CFF',
                      text: '#FFFFFF',
                      opacity: 0.8,
                      radius: 'soft' as StudioPollCardRadius,
                    },
                    {
                      key: 'neonBerry',
                      bg: '#1E0924',
                      accent: '#F43F5E',
                      text: '#FFF1F2',
                      opacity: 0.88,
                      radius: 'pill' as StudioPollCardRadius,
                    },
                    {
                      key: 'crispLight',
                      bg: '#F8FAFC',
                      accent: '#4F46E5',
                      text: '#0F172A',
                      opacity: 0.94,
                      radius: 'soft' as StudioPollCardRadius,
                    },
                    {
                      key: 'goldenSunset',
                      bg: '#2A1810',
                      accent: '#F59E0B',
                      text: '#FEF3C7',
                      opacity: 0.88,
                      radius: 'sharp' as StudioPollCardRadius,
                    },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() =>
                      onChangePollConfig({
                        ...pollConfig,
                        customBgHex: preset.bg,
                        customAccentHex: preset.accent,
                        customTextHex: preset.text,
                        cardOpacity: preset.opacity,
                        cardRadius: preset.radius,
                      })
                    }
                    className="min-h-[32px] px-2 py-1 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)] flex items-center gap-1.5 text-[11px] font-medium text-[var(--vs-ink)] cursor-pointer truncate"
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                      style={{
                        background: `linear-gradient(135deg, ${preset.bg} 45%, ${preset.accent} 55%)`,
                      }}
                    />
                    <span className="truncate">{t.studio.pollPresets[preset.key]}</span>
                  </button>
                ))}
              </div>

              {/* Custom Color Pickers */}
              <div className="grid grid-cols-3 gap-2">
                <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-[11px] text-[var(--vs-ink-secondary)] cursor-pointer">
                  <span className="truncate">{t.studio.pollBgColorLabel}</span>
                  <input
                    type="color"
                    value={pollConfig.customBgHex || '#0C1224'}
                    onChange={(e) =>
                      onChangePollConfig({ ...pollConfig, customBgHex: e.target.value })
                    }
                    className="w-6 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-[11px] text-[var(--vs-ink-secondary)] cursor-pointer">
                  <span className="truncate">{t.studio.pollAccentColorHexLabel}</span>
                  <input
                    type="color"
                    value={pollConfig.customAccentHex || '#6D4AFF'}
                    onChange={(e) =>
                      onChangePollConfig({ ...pollConfig, customAccentHex: e.target.value })
                    }
                    className="w-6 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-[11px] text-[var(--vs-ink-secondary)] cursor-pointer">
                  <span className="truncate">{t.studio.pollTextColorLabel}</span>
                  <input
                    type="color"
                    value={pollConfig.customTextHex || '#FFFFFF'}
                    onChange={(e) =>
                      onChangePollConfig({ ...pollConfig, customTextHex: e.target.value })
                    }
                    className="w-6 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                  />
                </label>
              </div>

              {/* Shape & Opacity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-[var(--vs-ink-secondary)]">
                    {t.studio.pollShapeLabel}
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(['soft', 'sharp', 'pill'] as StudioPollCardRadius[]).map((shape) => {
                      const active = (pollConfig.cardRadius ?? 'soft') === shape;
                      return (
                        <button
                          key={shape}
                          type="button"
                          onClick={() =>
                            onChangePollConfig({ ...pollConfig, cardRadius: shape })
                          }
                          className={`min-h-[32px] px-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                            active
                              ? 'bg-[var(--vs-accent)] text-white border-transparent'
                              : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)]'
                          }`}
                        >
                          {t.studio.pollShapes[shape]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                  <span className="flex items-center justify-between">
                    <span>{t.studio.pollOpacityLabel}</span>
                    <strong className="font-mono-tabular">
                      {Math.round((pollConfig.cardOpacity ?? 0.82) * 100)}%
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={0.4}
                    max={1}
                    step={0.05}
                    value={pollConfig.cardOpacity ?? 0.82}
                    onChange={(e) =>
                      onChangePollConfig({
                        ...pollConfig,
                        cardOpacity: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#6D4AFF]"
                  />
                </label>
              </div>

              <Switch
                id="studio-poll-always-results"
                checked={Boolean(pollConfig.showResultsAlways)}
                onChange={(checked) =>
                  onChangePollConfig({ ...pollConfig, showResultsAlways: checked })
                }
                label={t.studio.pollShowResultsAlwaysLabel}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                <span>
                  {t.studio.layerPosXLabel}:{' '}
                  <strong className="font-mono-tabular">{pollConfig.posX}%</strong>
                </span>
                <input
                  type="range"
                  min={18}
                  max={82}
                  step={1}
                  value={pollConfig.posX}
                  onChange={(e) =>
                    onChangePollConfig({ ...pollConfig, posX: Number(e.target.value) })
                  }
                  className="w-full accent-[#8CC8FF]"
                />
              </label>
              <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                <span>
                  {t.studio.layerPosYLabel}:{' '}
                  <strong className="font-mono-tabular">{pollConfig.posY}%</strong>
                </span>
                <input
                  type="range"
                  min={22}
                  max={72}
                  step={1}
                  value={pollConfig.posY}
                  onChange={(e) =>
                    onChangePollConfig({ ...pollConfig, posY: Number(e.target.value) })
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
                    {pollConfig.startTime.toFixed(1)}s
                  </strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, pollConfig.endTime - 0.5)}
                  step={0.5}
                  value={pollConfig.startTime}
                  onChange={(e) =>
                    onChangePollConfig({ ...pollConfig, startTime: Number(e.target.value) })
                  }
                  className="w-full accent-[#6D4AFF]"
                />
              </label>
              <label className="space-y-1 text-[11px] text-[var(--vs-ink-secondary)]">
                <span>
                  {t.studio.layerEndLabel}:{' '}
                  <strong className="font-mono-tabular">
                    {pollConfig.endTime.toFixed(1)}s
                  </strong>
                </span>
                <input
                  type="range"
                  min={Math.min(safeTotal, pollConfig.startTime + 0.5)}
                  max={safeTotal}
                  step={0.5}
                  value={Math.min(safeTotal, pollConfig.endTime)}
                  onChange={(e) =>
                    onChangePollConfig({ ...pollConfig, endTime: Number(e.target.value) })
                  }
                  className="w-full accent-[#6D4AFF]"
                />
              </label>
            </div>

            <div className="p-2.5 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)] flex items-start gap-2 text-[11px] text-[var(--vs-ink-secondary)]">
              <Lock className="w-3.5 h-3.5 shrink-0 text-[#B8A9FF] mt-0.5" />
              <span>{t.studio.pollCreatorLockedHint}</span>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'captions') {
    if (subtitleCues && onChangeSubtitleCues && subtitleConfig && onChangeSubtitleConfig) {
      return (
        <StudioProSubtitlesPanel
          cues={subtitleCues}
          onChangeCues={onChangeSubtitleCues}
          config={subtitleConfig}
          onChangeConfig={onChangeSubtitleConfig}
          segments={segments}
          selectedSegment={selectedSegment}
          totalDuration={totalDuration}
          currentTime={currentTime}
          onSeek={onSeek}
          projectTitle={title}
          onOpenExportModal={onOpenExportModal}
          onUndo={onUndo}
          onRedo={onRedo}
          canUndo={canUndo}
          canRedo={canRedo}
          isPremium={isPremium}
          onOpenPremium={onOpenPremium}
          onInspectPremiumFeature={onInspectPremiumFeature}
        />
      );
    }
    const handleAddCueAtPlayhead = () => {
      if (!cueInput.trim()) return;
      const stamp = `[${formatStudioTime(currentTime)}] ${cueInput.trim()}`;
      const next = captionsText.trim() ? `${captionsText.trim()}\n${stamp}` : stamp;
      onChangeCaptionsText(next);
      setCueInput('');
    };

    const handleTriggerAutoCaptions = async () => {
      if (!sttStatus.isConfigured) {
        showToast({
          variant: 'info',
          title: t.studio.autoCaptionsInactiveBadge,
          description: t.studio.autoCaptionsUnavailableToast,
        });
        return;
      }
      setSttBusy(true);
      try {
        const videoSeg = segments.find((s) => s.kind === 'video');
        const res = await generateAutoCaptionsFromMedia({
          mediaUrl: videoSeg?.url,
          language,
        });
        if (res.captionsText) {
          onChangeCaptionsText(res.captionsText);
        } else if (res.error) {
          showToast({ variant: 'error', title: res.error });
        }
      } finally {
        setSttBusy(false);
      }
    };

    const handleToggleDictation = () => {
      setSpeechError(null);
      if (isDictating) {
        try {
          recognitionRef.current?.stop();
        } catch {
          // ignore
        }
        setIsDictating(false);
        setInterimTranscript('');
        return;
      }

      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setSpeechError(
          isPl
            ? 'Twoja przeglądarka nie obsługuje rozpoznawania mowy. Użyj Chrome lub Edge albo wpisz napisy ręcznie.'
            : 'Your browser does not support Web Speech recognition. Use Chrome/Edge or enter cues manually.'
        );
        return;
      }

      try {
        const rec = new Ctor();
        rec.lang = t.time.locale || (typeof navigator !== 'undefined' && navigator.language) || 'en-GB';
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (ev) => {
          let interim = '';
          const finals: string[] = [];
          for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
            const res = ev.results[i];
            const text = res?.[0]?.transcript?.trim();
            if (!text) continue;
            if (res.isFinal) {
              finals.push(text);
            } else {
              interim += (interim ? ' ' : '') + text;
            }
          }
          setInterimTranscript(interim);
          if (finals.length > 0) {
            const stamp = `[${formatStudioTime(currentTimeRef.current)}] ${finals.join(' ')}`;
            const current = captionsLatestRef.current.trim();
            const next = current ? `${current}\n${stamp}` : stamp;
            captionsLatestRef.current = next;
            onChangeCaptionsText(next);
          }
        };
        rec.onerror = (ev) => {
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            setSpeechError(
              isPl
                ? 'Brak dostępu do mikrofonu. Zezwól na mikrofon w przeglądarce.'
                : 'Microphone permission denied. Allow mic access in your browser.'
            );
          } else if (ev.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
            setSpeechError(
              isPl
                ? `Błąd rozpoznawania mowy: ${ev.error}`
                : `Speech recognition error: ${ev.error}`
            );
          }
          setIsDictating(false);
          setInterimTranscript('');
        };
        rec.onend = () => {
          setIsDictating(false);
          setInterimTranscript('');
        };
        recognitionRef.current = rec;
        rec.start();
        setIsDictating(true);
      } catch (err) {
        setSpeechError(
          err instanceof Error
            ? err.message
            : isPl
            ? 'Nie udało się uruchomić mikrofonu.'
            : 'Could not start microphone.'
        );
        setIsDictating(false);
      }
    };

    const handleRunAiAssist = async () => {
      setAiBusy(true);
      setAiError(null);
      try {
        const result = await requestStudioAiAssist({
          title,
          captions: captionsText,
          mood,
          musicTitle,
          language,
        });
        setAiResult(result);
      } catch (err) {
        setAiError(
          err instanceof Error
            ? err.message
            : isPl
            ? 'Nie udało się wygenerować propozycji AI.'
            : 'Failed to generate AI suggestions.'
        );
      } finally {
        setAiBusy(false);
      }
    };

    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-[var(--vs-ink)]">
            {t.studio.captionsTitle}
          </h3>
          <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5 leading-relaxed">
            {t.studio.captionsDesc}
          </p>
        </div>

        {/* Live Web Speech Recognition (Browser Mic Dictation) */}
        <div className="p-3.5 rounded-2xl border border-[#2EE6C5]/25 bg-[#0a1420]/70 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
              <Mic className={`w-3.5 h-3.5 ${isDictating ? 'text-rose-400 animate-pulse' : 'text-[#2EE6C5]'}`} />
              {isPl ? 'Rozpoznawanie mowy na żywo' : 'Live Speech-to-Text'}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                isDictating
                  ? 'bg-rose-500/20 text-rose-200 border-rose-500/40'
                  : speechSupported
                  ? 'bg-[#2EE6C5]/15 text-[#6EE7B7] border-[#2EE6C5]/35'
                  : 'bg-amber-500/15 text-amber-200 border-amber-500/35'
              }`}
            >
              {isDictating
                ? isPl
                  ? 'Nagrywanie...'
                  : 'Listening...'
                : speechSupported
                ? isPl
                  ? 'Dostępne'
                  : 'Available'
                : isPl
                ? 'Brak wsparcia'
                : 'Unsupported'}
            </span>
          </div>

          <p className="text-[11px] text-slate-300 leading-relaxed">
            {isPl
              ? 'Dyktuj tekst przez mikrofon — aplikacja automatycznie doda napisy z aktualnym czasem osi.'
              : 'Dictate through your microphone to append timestamped captions at the current playhead.'}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={isDictating ? 'danger' : 'primary'}
              disabled={!speechSupported && !isDictating}
              leftIcon={isDictating ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              onClick={handleToggleDictation}
            >
              {isDictating
                ? isPl
                  ? 'Zatrzymaj dyktowanie'
                  : 'Stop dictating'
                : isPl
                ? 'Start dyktowania'
                : 'Start dictating'}
            </Button>
            {sttStatus.isConfigured && (
              <Button
                size="sm"
                variant="secondary"
                isLoading={sttBusy}
                leftIcon={<Captions className="w-3.5 h-3.5" />}
                onClick={() => void handleTriggerAutoCaptions()}
              >
                {t.studio.autoCaptionsCardTitle}
              </Button>
            )}
          </div>

          {interimTranscript && (
            <p className="text-[11px] italic text-[#2EE6C5] bg-black/30 px-2.5 py-1.5 rounded-lg">
              „{interimTranscript}...”
            </p>
          )}
          {speechError && (
            <p className="text-[11px] text-rose-300" role="alert">
              {speechError}
            </p>
          )}
        </div>

        {/* 5 Caption Visual Styles */}
        {onChangeCaptionStyle && (
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[var(--vs-ink)]">
              {isPl ? 'Styl napisów' : 'Caption style'}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {CAPTION_STYLE_OPTIONS.map((opt) => {
                const active = captionStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeCaptionStyle(opt.id)}
                    className={`p-2 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                      active
                        ? 'border-[#6D4AFF] bg-[#6D4AFF]/15 ring-1 ring-[#6D4AFF]/40'
                        : 'border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)]'
                    }`}
                  >
                    <div className="h-6 rounded-md bg-[#060913] flex items-center justify-center px-1.5 overflow-hidden">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] leading-none truncate ${opt.sampleClass}`}>
                        Aa Vibely
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-[var(--vs-ink)] truncate">
                      {isPl ? opt.labelPl : opt.labelEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Real Server-Side Gemini AI Assist Card */}
        <div className="p-3.5 rounded-2xl border border-[#6D4AFF]/30 bg-gradient-to-br from-[#6D4AFF]/12 via-[#090d1a] to-[#2EE6C5]/8 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
              <Sparkles className="w-3.5 h-3.5 text-[#B8A9FF]" />
              {isPl ? 'Propozycje AI (tytuł, opis, hashtagi)' : 'AI Suggestions (title, caption, hashtags)'}
            </span>
            <Button
              size="sm"
              variant="secondary"
              isLoading={aiBusy}
              leftIcon={<Sparkles className="w-3.5 h-3.5" />}
              onClick={() => void handleRunAiAssist()}
            >
              {aiBusy
                ? isPl
                  ? 'Generowanie...'
                  : 'Generating...'
                : isPl
                ? 'Generuj z AI'
                : 'Generate'}
            </Button>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            {isPl
              ? 'Na podstawie napisów i tematu rolki przygotujemy gotowe propozycje tytułów, opisów i hashtagów.'
              : 'Uses your captions and project context to suggest ready-to-use titles, descriptions, and hashtags.'}
          </p>

          {aiError && (
            <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-2.5 py-1.5" role="alert">
              {aiError}
            </p>
          )}

          {aiResult && (
            <div className="space-y-2.5 pt-1">
              {aiResult.titles.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    {isPl ? 'Proponowane tytuły' : 'Suggested titles'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {aiResult.titles.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          onApplyAiTitle?.(item);
                          setAppliedTag(item);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-[#6D4AFF]/25 border border-white/10 hover:border-[#6D4AFF]/50 text-[11px] text-white text-left inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        {appliedTag === item && <Check className="w-3 h-3 text-[#2EE6C5] shrink-0" />}
                        <span>{item}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {aiResult.descriptions.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    {isPl ? 'Proponowane opisy' : 'Suggested descriptions'}
                  </span>
                  <div className="space-y-1">
                    {aiResult.descriptions.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          onApplyAiDescription?.(item);
                          setAppliedTag(item);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-[#6D4AFF]/25 border border-white/10 hover:border-[#6D4AFF]/50 text-[11px] text-slate-100 text-left cursor-pointer transition-colors"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {aiResult.hashtags.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Hashtagi
                    </span>
                    {onApplyAiHashtags && (
                      <button
                        type="button"
                        onClick={() => onApplyAiHashtags(aiResult.hashtags)}
                        className="text-[11px] font-semibold text-[#2EE6C5] hover:underline cursor-pointer"
                      >
                        {isPl ? 'Dodaj wszystkie' : 'Add all'}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {aiResult.hashtags.map((tag) => {
                      const clean = tag.startsWith('#') ? tag : `#${tag}`;
                      return (
                        <button
                          key={clean}
                          type="button"
                          onClick={() => onApplyAiHashtags?.([clean])}
                          className="px-2 py-0.5 rounded-md bg-[#2EE6C5]/10 hover:bg-[#2EE6C5]/25 border border-[#2EE6C5]/30 text-[11px] text-[#6EE7B7] font-mono-tabular cursor-pointer"
                        >
                          {clean}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Timed Cue Builder */}
        <div className="p-3.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-2.5">
          <label className="block text-xs font-medium text-[var(--vs-ink)]">
            {format(t.studio.timedCueInputLabel, {
              time: formatStudioTime(currentTime),
            })}
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={cueInput}
              onChange={(e) => setCueInput(e.target.value)}
              placeholder={t.studio.timedCuePlaceholder}
              maxLength={140}
              className="flex-1 min-w-[160px] min-h-[38px] px-3 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)] text-xs text-[var(--vs-ink)]"
            />
            <Button size="sm" onClick={handleAddCueAtPlayhead}>
              {t.studio.addCueAtPlayheadBtn}
            </Button>
          </div>
          {captionsText.trim() && (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Sparkles className="w-3.5 h-3.5" />}
              onClick={() => onChangeCaptionsText(autoTimeCaptionLines(captionsText, safeTotal))}
            >
              {t.studio.autoTimeScriptBtn}
            </Button>
          )}
        </div>

        {/* Interactive Parsed Cues */}
        {(() => {
          const parsedCues = parseCaptionCuesWithLineIndex(captionsText);
          if (parsedCues.length === 0) return null;
          return (
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-[var(--vs-ink-muted)]">
                {t.studio.cuesListLabel}
              </span>
              <div className="space-y-1 max-h-[150px] overflow-y-auto pr-1">
                {parsedCues.map((cue) => (
                  <div
                    key={`${cue.lineIndex}_${cue.timeLabel}`}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]"
                  >
                    <button
                      type="button"
                      aria-label={t.studio.jumpToCueAria}
                      onClick={() => onSeek(cue.seconds)}
                      className="flex items-center gap-2 min-w-0 text-left flex-1 cursor-pointer"
                    >
                      <span className="px-1.5 py-0.5 rounded bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] font-mono-tabular text-[10px] font-semibold shrink-0">
                        {cue.timeLabel}
                      </span>
                      <span className="text-xs text-[var(--vs-ink)] truncate">{cue.text}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={t.studio.removeCueAria}
                      onClick={() => {
                        const lines = captionsText.split(/\r?\n/);
                        lines.splice(cue.lineIndex, 1);
                        onChangeCaptionsText(lines.join('\n'));
                      }}
                      className="w-6 h-6 rounded-md inline-flex items-center justify-center text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        <Textarea
          id="studio-captions-textarea"
          label={t.studio.captionsTextareaLabel}
          placeholder={t.studio.captionsTextareaPlaceholder}
          value={captionsText}
          onChange={(e) => onChangeCaptionsText(e.target.value)}
          maxLength={6000}
          rightMeta={`${captionsText.length}/6000`}
          className="min-h-[120px] font-mono-tabular text-xs"
        />
      </div>
    );
  }

  // Cover Panel
  const photoSegments = segments.filter((s) => s.kind === 'image');

  const handleCaptureFrame = () => {
    setCoverError(null);
    if (!activeVideoElement) {
      setCoverError(t.studio.captureFrameNoVideoError);
      return;
    }
    const captured = captureVideoElementFrame(activeVideoElement);
    if (!captured) {
      setCoverError(t.studio.captureFrameNoVideoError);
      return;
    }
    onSetPoster(captured.dataUrl, captured.file ?? undefined);
    onChangeCoverOverlay({
      ...coverOverlay,
      sourceType: 'auto-frame',
      timestampSeconds: Number(currentTime.toFixed(1)),
    });
  };

  const handleCustomCoverFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCoverError(null);
    const url = URL.createObjectURL(file);
    onSetPoster(url, file);
    onChangeCoverOverlay({
      ...coverOverlay,
      sourceType: 'custom-upload',
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-[var(--vs-ink)]">
            {t.studio.coverTitle}
          </h3>
          <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5 leading-relaxed">
            {t.studio.coverDesc}
          </p>
        </div>
        <Button
          size="sm"
          variant={coverPreviewMode ? 'primary' : 'secondary'}
          onClick={onToggleCoverPreview}
        >
          {coverPreviewMode ? t.studio.coverPreviewOff : t.studio.coverPreviewOn}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          leftIcon={<Camera className="w-3.5 h-3.5" />}
          onClick={handleCaptureFrame}
        >
          {t.studio.captureCurrentFrameBtn}
        </Button>

        <label className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--vs-border-strong)] bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)] text-xs font-semibold text-[var(--vs-ink)] inline-flex items-center gap-1.5 cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          <span>{t.studio.uploadCustomCoverBtn}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={handleCustomCoverFile}
            className="sr-only"
          />
        </label>
      </div>

      {coverError && (
        <p className="text-xs text-rose-500" role="alert">
          {coverError}
        </p>
      )}

      {photoSegments.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-[var(--vs-ink)]">
            {t.studio.pickFromPhotosLabel}
          </span>
          <div className="flex flex-wrap gap-2">
            {photoSegments.map((seg) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => {
                  onSetPoster(seg.url, seg.localFile);
                  onChangeCoverOverlay({ ...coverOverlay, sourceType: 'photo' });
                }}
                className={`w-14 h-20 rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${
                  posterUrl === seg.url
                    ? 'border-[var(--vs-accent)] scale-105'
                    : 'border-[var(--vs-border)]'
                }`}
              >
                <img src={seg.url} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Cover Overlay Text */}
      <div className="p-3.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-3">
        <Input
          id="studio-cover-text"
          label={t.studio.coverTextLabel}
          placeholder={t.studio.coverTextPlaceholder}
          value={coverOverlay.text ?? ''}
          onChange={(e) =>
            onChangeCoverOverlay({ ...coverOverlay, text: e.target.value })
          }
          maxLength={80}
        />

        <div className="flex flex-wrap items-center gap-2">
          {TEXT_COLOR_PRESETS.slice(0, 5).map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => onChangeCoverOverlay({ ...coverOverlay, textColor: hex })}
              style={{ backgroundColor: hex }}
              className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                (coverOverlay.textColor || '#F8FAFC').toUpperCase() === hex.toUpperCase()
                  ? 'border-[var(--vs-accent)] scale-110'
                  : 'border-white/30'
              }`}
            />
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            id="studio-cover-bg"
            label={t.studio.coverBgStyleLabel}
            value={coverOverlay.bgStyle ?? 'glass'}
            onChange={(e) =>
              onChangeCoverOverlay({
                ...coverOverlay,
                bgStyle: e.target.value as StudioCoverOverlay['bgStyle'],
              })
            }
            options={[
              { value: 'glass', label: t.studio.pollStyles.glass },
              { value: 'solid', label: t.studio.pollStyles.solid },
              { value: 'none', label: t.studio.textBackdrops.none },
            ]}
          />
          <Select
            id="studio-cover-pos"
            label={t.studio.coverPositionLabel}
            value={
              (coverOverlay.positionY ?? 50) <= 30
                ? 'top'
                : (coverOverlay.positionY ?? 50) >= 70
                ? 'bottom'
                : 'center'
            }
            onChange={(e) => {
              const y = e.target.value === 'top' ? 22 : e.target.value === 'bottom' ? 78 : 50;
              onChangeCoverOverlay({ ...coverOverlay, positionY: y });
            }}
            options={[
              { value: 'top', label: t.studio.coverPositions.top },
              { value: 'center', label: t.studio.coverPositions.center },
              { value: 'bottom', label: t.studio.coverPositions.bottom },
            ]}
          />
        </div>

        <Select
          id="studio-cover-backdrop"
          label={t.studio.backdropFallbackLabel}
          value={backdropVariant}
          onChange={(e) =>
            onChangeBackdropVariant(e.target.value as VibeItem['backdropVariant'])
          }
          options={[
            { value: 'violet-blue', label: t.create.backdropOptions['violet-blue'] },
            { value: 'mint-navy', label: t.create.backdropOptions['mint-navy'] },
            { value: 'lavender-mist', label: t.create.backdropOptions['lavender-mist'] },
            { value: 'none', label: t.create.backdropOptions.none },
          ]}
        />
      </div>

      {/* Vibely Profile 3-Column Grid Cover Preview */}
      <div className="p-3.5 rounded-2xl bg-[#060913] border border-white/10 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
            <Grid className="w-3.5 h-3.5 text-[#2EE6C5]" />
            {isPl ? 'Podgląd okładki w profilu Vibely' : 'Vibely Profile Grid Preview'}
          </span>
          <span className="text-[10px] font-mono-tabular text-slate-400">3:4</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 max-w-[260px]">
          <div className="aspect-[3/4] rounded-lg bg-white/[0.04] border border-white/5" />
          <div className="relative aspect-[3/4] rounded-lg overflow-hidden border-2 border-[#6D4AFF] bg-gradient-to-br from-[#2a1f5f] via-[#091124] to-[#0d3b3c] shadow-[0_0_16px_rgba(109,74,255,0.35)]">
            {posterUrl && (
              <img
                src={posterUrl}
                alt={isPl ? 'Podgląd okładki rolki' : 'Reel cover preview'}
                className="w-full h-full object-cover"
              />
            )}
            {coverOverlay.text?.trim() && (
              <div
                className="absolute inset-x-1 flex justify-center px-1 -translate-y-1/2 pointer-events-none"
                style={{ top: `${coverOverlay.positionY ?? 50}%` }}
              >
                <span
                  className={`text-[9px] font-bold leading-tight text-center px-1.5 py-0.5 rounded line-clamp-2 ${
                    coverOverlay.bgStyle === 'solid'
                      ? 'bg-black/85'
                      : coverOverlay.bgStyle === 'glass'
                      ? 'bg-black/45 backdrop-blur-sm border border-white/20'
                      : ''
                  }`}
                  style={{ color: coverOverlay.textColor || '#F8FAFC' }}
                >
                  {coverOverlay.text}
                </span>
              </div>
            )}
          </div>
          <div className="aspect-[3/4] rounded-lg bg-white/[0.04] border border-white/5" />
        </div>
      </div>
    </div>
  );
}
