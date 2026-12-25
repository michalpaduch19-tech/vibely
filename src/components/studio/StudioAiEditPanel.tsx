import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  Check,
  Crop,
  Crown,
  Film,
  Gauge,
  Languages,
  LayoutTemplate,
  Lightbulb,
  Loader2,
  Mic,
  ScrollText,
  Sparkles,
  TrendingUp,
  Volume2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  requestStudioAiAssist,
  requestStudioAiChapters,
  requestStudioAiEdit,
  requestStudioAiReview,
  requestStudioAiScript,
  StudioAiAssistResult,
  StudioAiChaptersResult,
  StudioAiEditResult,
  StudioAiEditVariant,
  StudioAiReviewResult,
  StudioAiScriptResult,
} from '../../services/studio/studioAiService';
import { StudioPremiumFeatureId } from '../../data/studioSubscription';
import { formatStudioTime, StudioDraftSegment, TimelineSlot } from '../../utils/studio';
import { STUDIO_SYNTH_TRACKS } from '../../utils/studioAudio';
import {
  AiScriptStyle,
  AUDIO_DUCKING_PRESETS,
  buildAiEditingSuggestions,
  buildAiReframeProposals,
  buildAiRetentionReport,
  buildAiSceneSelection,
  buildAiVideoAssistantSuggestions,
  buildLocalStoryboardProposals,
  VOICE_CLEANUP_PRESETS,
} from '../../utils/studioAiTools';
import { ProSubtitleCue } from '../../data/studioSubtitlesPro';
import { SmartCropMode } from '../../utils/studioProTimeline';
import { StudioAspectRatio, StudioMusicAttribution, VibeMood } from '../../types/vibe';
import { Button } from '../ui/Button';
import { StudioTierBadge } from './StudioNavMenu';

type AiTabId =
  | 'script'
  | 'hook'
  | 'storyboard'
  | 'scenes'
  | 'chapters'
  | 'assistant'
  | 'retention'
  | 'translation'
  | 'voice'
  | 'ducking'
  | 'reframe'
  | 'suggestions'
  | 'edit';

const DURATION_TARGETS = [30, 60, 90, 180, 300] as const;

const SCRIPT_STYLES: Array<{ id: AiScriptStyle; pl: string; en: string }> = [
  { id: 'dynamic', pl: 'Dynamiczny', en: 'Dynamic' },
  { id: 'storytelling', pl: 'Storytelling', en: 'Storytelling' },
  { id: 'tutorial', pl: 'Poradnik', en: 'Tutorial' },
  { id: 'cinematic', pl: 'Kinowy', en: 'Cinematic' },
  { id: 'comedy', pl: 'Lekki / Humor', en: 'Light / Comedy' },
];

interface StudioAiEditPanelProps {
  language: 'pl' | 'en';
  isPremium: boolean;
  onOpenPremium: () => void;
  onInspectPremiumFeature?: (featureId: StudioPremiumFeatureId) => void;
  segments: StudioDraftSegment[];
  slots: TimelineSlot[];
  totalDuration: number;
  aspectRatio: StudioAspectRatio;
  showSafeGrid: boolean;
  hasTextLayers: boolean;
  musicAttribution?: StudioMusicAttribution;
  subtitleCues: ProSubtitleCue[];
  title: string;
  description: string;
  captionsText: string;
  mood: VibeMood;
  targetDurationSec: number;
  onChangeTargetDurationSec: (sec: number) => void;
  onApplyVariant: (variant: StudioAiEditVariant) => void;
  onApplyScriptToCaptions: (formattedCaptions: string) => void;
  onApplyHookTextLayer: (hookText: string) => void;
  onApplyChaptersToDescription: (chaptersText: string, markersList?: Array<{ timeSec: number; label: string }>) => void;
  onApplyAiTitle: (t: string) => void;
  onApplyAiDescription: (d: string) => void;
  onApplyAiHashtags: (tags: string[]) => void;
  onReorderSegmentsByIds?: (orderedIds: string[]) => void;
  onApplyMarker?: (timeSec: number, label: string) => void;
  onApplyAudioDucking?: (musicVolume: number, enabled: boolean) => void;
  onApplyVoiceCleanup?: (presetLabel: string, targetOriginalVolume: number) => void;
  onApplyReframe?: (ratio: StudioAspectRatio, cropMode: SmartCropMode) => void;
  onOpenCaptionsTab?: () => void;
  onEnableSafeGrid?: () => void;
}

export function StudioAiEditPanel({
  language,
  isPremium,
  onOpenPremium,
  onInspectPremiumFeature,
  segments,
  slots,
  totalDuration,
  aspectRatio,
  showSafeGrid,
  hasTextLayers,
  musicAttribution,
  subtitleCues,
  title,
  description,
  captionsText,
  mood,
  targetDurationSec,
  onChangeTargetDurationSec,
  onApplyVariant,
  onApplyScriptToCaptions,
  onApplyHookTextLayer,
  onApplyChaptersToDescription,
  onApplyAiTitle,
  onApplyAiDescription,
  onApplyAiHashtags,
  onReorderSegmentsByIds,
  onApplyMarker,
  onApplyAudioDucking,
  onApplyVoiceCleanup,
  onApplyReframe,
  onOpenCaptionsTab,
  onEnableSafeGrid,
}: StudioAiEditPanelProps) {
  const isPl = language === 'pl';
  const [aiTab, setAiTab] = useState<AiTabId>('script');
  const [goal, setGoal] = useState('');
  const [scriptStyle, setScriptStyle] = useState<AiScriptStyle>('dynamic');

  // Dismissed / accepted proposal tracking (AI NEVER auto-overwrites)
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const [acceptedIds, setAcceptedIds] = useState<Set<string>>(() => new Set());

  // Live backend AI states
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StudioAiEditResult | null>(null);
  const [scriptBusy, setScriptBusy] = useState(false);
  const [scriptError, setScriptError] = useState<string | null>(null);
  const [scriptResult, setScriptResult] = useState<StudioAiScriptResult | null>(null);
  const [chaptersBusy, setChaptersBusy] = useState(false);
  const [chaptersError, setChaptersError] = useState<string | null>(null);
  const [chaptersResult, setChaptersResult] = useState<StudioAiChaptersResult | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewResult, setReviewResult] = useState<StudioAiReviewResult | null>(null);

  // FREE Copy Assistant
  const [copyBusy, setCopyBusy] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [copyResult, setCopyResult] = useState<StudioAiAssistResult | null>(null);

  const inspectFeature = (id: StudioPremiumFeatureId) => {
    if (onInspectPremiumFeature) onInspectPremiumFeature(id);
    else onOpenPremium();
  };

  const markAccepted = (id: string) =>
    setAcceptedIds((prev) => new Set(prev).add(id));
  const markDismissed = (id: string) =>
    setDismissedIds((prev) => new Set(prev).add(id));

  const formatTarget = (sec: number) => (sec >= 60 ? `${sec / 60}m` : `${sec}s`);
  const activeBpm = musicAttribution?.trackId
    ? STUDIO_SYNTH_TRACKS.find((tr) => tr.id === musicAttribution.trackId)?.bpm ?? 0
    : 0;

  // Derived deterministic local proposals for instant responsiveness
  const storyboardScenes = useMemo(
    () => buildLocalStoryboardProposals(goal || title, scriptStyle, targetDurationSec),
    [goal, title, scriptStyle, targetDurationSec]
  );
  const sceneRankings = useMemo(() => buildAiSceneSelection(slots), [slots]);
  const assistantSuggestions = useMemo(
    () => buildAiVideoAssistantSuggestions(slots, musicAttribution, subtitleCues, totalDuration),
    [slots, musicAttribution, subtitleCues, totalDuration]
  );
  const retentionReport = useMemo(
    () =>
      buildAiRetentionReport(
        slots,
        hasTextLayers,
        subtitleCues.length > 0 || Boolean(captionsText.trim()),
        Boolean(musicAttribution?.title),
        totalDuration
      ),
    [slots, hasTextLayers, subtitleCues.length, captionsText, musicAttribution?.title, totalDuration]
  );
  const reframeProposals = useMemo(() => buildAiReframeProposals(aspectRatio), [aspectRatio]);
  const editingSuggestions = useMemo(
    () =>
      buildAiEditingSuggestions({
        totalDuration,
        hasHookText: hasTextLayers,
        hasCaptions: subtitleCues.length > 0 || Boolean(captionsText.trim()),
        hasMusic: Boolean(musicAttribution?.title),
        isDucked: Boolean(musicAttribution?.duckOriginalAudio),
        showSafeGrid,
      }),
    [totalDuration, hasTextLayers, subtitleCues.length, captionsText, musicAttribution, showSafeGrid]
  );

  const handleRunAiEdit = async () => {
    if (!isPremium) return inspectFeature('ai_edit');
    if (segments.length === 0) {
      setError(isPl ? 'Dodaj najpierw klip do osi czasu.' : 'Add at least one clip first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await requestStudioAiEdit({
        segments: segments.map((s) => ({ kind: s.kind, durationSeconds: s.durationSeconds, label: s.label })),
        goal,
        musicTitle: musicAttribution?.title,
        bpm: activeBpm,
        targetDurationSec,
        language,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : isPl ? 'Błąd generowania montażu AI.' : 'AI edit failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunAiScript = async (featureId: StudioPremiumFeatureId) => {
    if (!isPremium) return inspectFeature(featureId);
    const topic = (goal || title || description).trim();
    if (!topic) {
      setScriptError(isPl ? 'Wpisz temat filmu powyżej.' : 'Enter a topic above.');
      return;
    }
    setScriptBusy(true);
    setScriptError(null);
    try {
      const res = await requestStudioAiScript({
        topic: `${topic} (${scriptStyle})`,
        mood,
        targetDurationSec,
        language,
      });
      setScriptResult(res);
    } catch (err) {
      setScriptError(err instanceof Error ? err.message : isPl ? 'Błąd generowania.' : 'Generation failed.');
    } finally {
      setScriptBusy(false);
    }
  };

  const handleRunAiChapters = async () => {
    if (!isPremium) return inspectFeature('ai_chapters');
    setChaptersBusy(true);
    setChaptersError(null);
    try {
      const res = await requestStudioAiChapters({
        segments: segments.map((s) => ({ kind: s.kind, durationSeconds: s.durationSeconds, label: s.label })),
        captions: captionsText,
        title,
        goal,
        totalDurationSec: Math.max(15, Math.round(totalDuration || targetDurationSec)),
        language,
      });
      setChaptersResult(res);
    } catch (err) {
      setChaptersError(err instanceof Error ? err.message : isPl ? 'Błąd rozdziałów AI.' : 'Chapters failed.');
    } finally {
      setChaptersBusy(false);
    }
  };

  const handleRunAiReview = async (featureId: StudioPremiumFeatureId) => {
    if (!isPremium) return inspectFeature(featureId);
    setReviewBusy(true);
    try {
      const res = await requestStudioAiReview({
        title,
        description,
        captions: captionsText,
        goal,
        totalDurationSec: Math.max(5, Math.round(totalDuration || targetDurationSec)),
        clipCount: segments.length,
        hasMusic: Boolean(musicAttribution?.title),
        hasTextLayers,
        language,
      });
      setReviewResult(res);
    } finally {
      setReviewBusy(false);
    }
  };

  const handleGenerateCopy = async () => {
    setCopyBusy(true);
    setCopyError(null);
    try {
      const res = await requestStudioAiAssist({
        topic: goal,
        title,
        description,
        captions: captionsText,
        mood,
        musicTitle: musicAttribution?.title,
        language,
      });
      setCopyResult(res);
    } catch (err) {
      setCopyError(err instanceof Error ? err.message : isPl ? 'Błąd opisów AI.' : 'Copy generation failed.');
    } finally {
      setCopyBusy(false);
    }
  };

  const renderAcceptReject = (
    id: string,
    acceptLabel: string,
    onAccept: () => void,
    featureId: StudioPremiumFeatureId
  ) => {
    const isAcc = acceptedIds.has(id);
    return (
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <button
          type="button"
          onClick={() => {
            if (!isPremium) return inspectFeature(featureId);
            onAccept();
            markAccepted(id);
          }}
          className={`h-7 px-2.5 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
            isAcc
              ? 'bg-[#22C55E] text-[#09090D]'
              : isPremium
              ? 'bg-[#8B5CF6] hover:bg-[#7C3AED] text-white'
              : 'bg-[#F5C451]/15 border border-[#F5C451]/45 text-[#F5C451]'
          }`}
        >
          {isPremium ? <Check className="w-3 h-3" /> : <Crown className="w-3 h-3" />}
          <span>{isAcc ? (isPl ? 'Zaakceptowano' : 'Accepted') : acceptLabel}</span>
        </button>
        <button
          type="button"
          onClick={() => markDismissed(id)}
          className="h-7 px-2.5 rounded-lg bg-[#0D0E12] border border-[#262A36] text-[10px] text-[#9AA2B2] hover:text-white inline-flex items-center gap-1 cursor-pointer"
        >
          <X className="w-3 h-3" />
          <span>{isPl ? 'Odrzuć' : 'Reject'}</span>
        </button>
      </div>
    );
  };

  const renderCalmFooter = (featureId: StudioPremiumFeatureId) => (
    <div className="pt-2 border-t border-[#262A36] flex items-center justify-between gap-2 text-[11px]">
      <span className="inline-flex items-center gap-1 text-[#9AA2B2]">
        <Crown className="w-3 h-3 text-[#F5C451]" />
        <span>{isPl ? 'Podgląd funkcji Premium' : 'Premium preview'}</span>
      </span>
      <button
        type="button"
        onClick={() => inspectFeature(featureId)}
        className="h-7 px-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
      >
        <Crown className="w-3 h-3" />
        <span>{isPl ? 'Odblokuj Premium' : 'Unlock Premium'}</span>
      </button>
    </div>
  );

  const AI_TABS: Array<{ id: AiTabId; label: string; icon: React.ReactNode }> = [
    { id: 'script', label: isPl ? 'Scenariusz' : 'Script', icon: <ScrollText className="w-3.5 h-3.5" /> },
    { id: 'hook', label: 'Hooki', icon: <Zap className="w-3.5 h-3.5" /> },
    { id: 'storyboard', label: 'Storyboard', icon: <LayoutTemplate className="w-3.5 h-3.5" /> },
    { id: 'scenes', label: isPl ? 'Sceny' : 'Scenes', icon: <Film className="w-3.5 h-3.5" /> },
    { id: 'chapters', label: isPl ? 'Rozdziały' : 'Chapters', icon: <BookMarked className="w-3.5 h-3.5" /> },
    { id: 'assistant', label: isPl ? 'Asystent' : 'Assistant', icon: <Wand2 className="w-3.5 h-3.5" /> },
    { id: 'retention', label: isPl ? 'Retencja' : 'Retention', icon: <TrendingUp className="w-3.5 h-3.5" /> },
    { id: 'translation', label: isPl ? 'Tłumacz' : 'Translate', icon: <Languages className="w-3.5 h-3.5" /> },
    { id: 'voice', label: isPl ? 'Głos' : 'Voice', icon: <Mic className="w-3.5 h-3.5" /> },
    { id: 'ducking', label: 'Ducking', icon: <Volume2 className="w-3.5 h-3.5" /> },
    { id: 'reframe', label: 'Reframe', icon: <Crop className="w-3.5 h-3.5" /> },
    { id: 'suggestions', label: isPl ? 'Sugestie' : 'Tips', icon: <Lightbulb className="w-3.5 h-3.5" /> },
    { id: 'edit', label: isPl ? 'Smart Edit' : 'Smart Edit', icon: <Gauge className="w-3.5 h-3.5" /> },
  ];

  const derivedHooks = scriptResult?.hook
    ? [
        { id: 'hk_1', label: isPl ? 'Główny hook (0–3s)' : 'Main hook (0–3s)', text: scriptResult.hook },
        { id: 'hk_2', label: isPl ? 'Kontrast' : 'Contrast', text: isPl ? `Nie rób tego: ${scriptResult.hook.slice(0, 72)}` : `Stop doing this: ${scriptResult.hook.slice(0, 72)}` },
        { id: 'hk_3', label: isPl ? 'Pytanie' : 'Question', text: isPl ? `Czy Twoje pierwsze 3 sekundy zatrzymują widza?` : `Do your first 3 seconds stop the scroll?` },
      ]
    : [
        { id: 'hk_def_1', label: isPl ? 'Ciekawość' : 'Curiosity', text: isPl ? `Ten detal w „${goal || title || 'Twoim filmie'}” zmienia cały odbiór.` : `This detail changes the whole vibe.` },
        { id: 'hk_def_2', label: isPl ? 'Kontrast' : 'Contrast', text: isPl ? 'To samo ujęcie przed i po 10 sekundach montażu.' : 'Same clip before and after 10 seconds of editing.' },
        { id: 'hk_def_3', label: isPl ? 'Pytanie' : 'Question', text: isPl ? 'Chcesz wiedzieć, dlaczego widzowie przewijają po 2 sekundach?' : 'Want to know why viewers scroll at 2 seconds?' },
      ];

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <div className="space-y-0.5">
        <h3 className="font-display text-base font-bold text-[#F4F5F8] flex items-center gap-2 flex-wrap">
          <Wand2 className="w-4 h-4 text-[#A78BFA]" />
          <span>AI Studio</span>
          <StudioTierBadge tier="pro" />
        </h3>
        <p className="text-[11px] text-[#9AA2B2] leading-relaxed">
          {isPl
            ? 'AI nigdy nie nadpisuje projektu automatycznie — każdą propozycję akceptujesz lub odrzucasz.'
            : 'AI never overwrites your project automatically — approve or reject every proposal.'}
        </p>
      </div>

      {/* Topic + Duration */}
      <div className="space-y-2">
        <input
          type="text"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder={isPl ? 'Temat filmu (np. vlog z gór, poradnik 60s)...' : 'Video topic (e.g. travel vlog, 60s tip)...'}
          className="w-full h-9 px-3 rounded-[10px] bg-[#0D0E12] border border-[#262A36] text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#8B5CF6]"
        />
        <div className="flex items-center justify-between gap-2 p-2 rounded-[10px] bg-[#0D0E12] border border-[#262A36]">
          <span className="text-[10px] text-[#9AA2B2]">{isPl ? 'Długość:' : 'Length:'}</span>
          <div className="flex items-center gap-1">
            {DURATION_TARGETS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => onChangeTargetDurationSec(sec)}
                className={`px-2 py-0.5 rounded text-[10px] font-mono-tabular font-semibold cursor-pointer ${
                  targetDurationSec === sec
                    ? 'bg-[#8B5CF6] text-white'
                    : 'bg-[#14161C] text-[#9AA2B2] border border-[#262A36]'
                }`}
              >
                {formatTarget(sec)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Scrollable 12+ AI Tool Tabs (all Crown marked) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 studio-scroll-x">
        {AI_TABS.map((tab) => {
          const active = aiTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAiTab(tab.id)}
              className={`min-h-[34px] px-2.5 rounded-[10px] border inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#1F232E] border-[#8B5CF6] text-white'
                  : 'bg-[#14161C] border-[#262A36] text-[#9AA2B2] hover:text-white'
              }`}
            >
              <span className={active ? 'text-[#A78BFA]' : ''}>{tab.icon}</span>
              <span>{tab.label}</span>
              <Crown className="w-3 h-3 text-[#F5C451] shrink-0" />
            </button>
          );
        })}
      </div>

      {/* 1. AI Script Generator */}
      {aiTab === 'script' && (
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2.5">
          <div className="flex flex-wrap gap-1">
            {SCRIPT_STYLES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setScriptStyle(st.id)}
                className={`px-2 py-1 rounded-md text-[10px] font-semibold cursor-pointer border ${
                  scriptStyle === st.id
                    ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white'
                    : 'bg-[#0D0E12] border-[#262A36] text-[#9AA2B2]'
                }`}
              >
                {isPl ? st.pl : st.en}
              </button>
            ))}
          </div>
          {isPremium ? (
            <Button
              onClick={() => void handleRunAiScript('ai_script')}
              isLoading={scriptBusy}
              leftIcon={<ScrollText className="w-4 h-4" />}
              className="w-full bg-[#8B5CF6] hover:bg-[#7C3AED] text-white border-0"
            >
              {isPl ? `Generuj scenariusz (${formatTarget(targetDurationSec)})` : `Generate script (${formatTarget(targetDurationSec)})`}
            </Button>
          ) : (
            renderCalmFooter('ai_script')
          )}
          {scriptError && <p className="text-xs text-[#EF4444]">{scriptError}</p>}
          {scriptResult && (
            <div className="space-y-2">
              {scriptResult.beats.map((b, i) => (
                <div key={i} className="p-2 rounded-lg bg-[#0D0E12] border border-[#262A36] text-xs">
                  <p className="text-[10px] font-mono-tabular text-[#A78BFA]">{b.timeLabel} · {b.visual}</p>
                  <p className="text-white/95">{b.voiceover}</p>
                </div>
              ))}
              {renderAcceptReject(
                'script_insert',
                isPl ? 'Akceptuj do napisów' : 'Accept to captions',
                () => onApplyScriptToCaptions(scriptResult.beats.map((b) => `[${b.timeLabel}] ${b.voiceover}`).join('\n')),
                'ai_script'
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. AI Hook Generator */}
      {aiTab === 'hook' && (
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2.5">
          {isPremium && (
            <Button
              onClick={() => void handleRunAiScript('ai_hook')}
              isLoading={scriptBusy}
              leftIcon={<Zap className="w-4 h-4" />}
              className="w-full bg-[#8B5CF6] hover:bg-[#7C3AED] text-white border-0"
            >
              {isPl ? 'Wygeneruj nowe hooki (0–3s)' : 'Generate new hooks (0–3s)'}
            </Button>
          )}
          <div className="space-y-2">
            {derivedHooks.filter((h) => !dismissedIds.has(h.id)).map((h) => (
              <div key={h.id} className="p-2.5 rounded-[10px] bg-[#0D0E12] border border-[#262A36] space-y-1">
                <span className="text-[10px] font-semibold text-[#A78BFA]">{h.label}</span>
                <p className="text-xs text-white">{h.text}</p>
                {renderAcceptReject(h.id, isPl ? 'Akceptuj na 00:00' : 'Accept at 00:00', () => onApplyHookTextLayer(h.text), 'ai_hook')}
              </div>
            ))}
          </div>
          {!isPremium && renderCalmFooter('ai_hook')}
        </div>
      )}

      {/* 3. AI Storyboard */}
      {aiTab === 'storyboard' && (
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2.5">
          <div className="space-y-2">
            {storyboardScenes.filter((s) => !dismissedIds.has(s.id)).map((sc) => (
              <div key={sc.id} className="p-2.5 rounded-[10px] bg-[#0D0E12] border border-[#262A36] space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-mono-tabular text-[#A78BFA]">{sc.timeLabel}</span>
                  <span className="text-[#F5C451] font-semibold">{isPl ? sc.shotTypePl : sc.shotTypeEn}</span>
                </div>
                <p className="text-[11px] text-[#C7CDD8]">{isPl ? sc.visualPl : sc.visualEn}</p>
                <p className="text-xs text-white">„{isPl ? sc.linePl : sc.lineEn}”</p>
                {renderAcceptReject(
                  sc.id,
                  isPl ? 'Dodaj marker sceny' : 'Add scene marker',
                  () => onApplyMarker?.(sc.timeSec, isPl ? sc.shotTypePl : sc.shotTypeEn),
                  'ai_storyboard'
                )}
              </div>
            ))}
          </div>
          {!isPremium && renderCalmFooter('ai_storyboard')}
        </div>
      )}

      {/* 4. AI Scene Selection */}
      {aiTab === 'scenes' && (
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2.5">
          {sceneRankings.length === 0 ? (
            <p className="text-xs text-[#9AA2B2]">{isPl ? 'Zaimportuj klipy na oś czasu, aby AI oceniło najlepsze ujęcia.' : 'Import clips so AI can rank your strongest shots.'}</p>
          ) : (
            <>
              <div className="space-y-1.5">
                {sceneRankings.map((item) => (
                  <div key={item.segmentId} className="p-2.5 rounded-[10px] bg-[#0D0E12] border border-[#262A36] flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-white">
                        #{item.index + 1} · {isPl ? item.rolePl : item.roleEn}
                      </p>
                      <p className="text-[10px] text-[#9AA2B2]">{isPl ? item.reasonPl : item.reasonEn}</p>
                    </div>
                    <span className="font-mono-tabular font-bold text-[#6EE7B7] shrink-0">{item.score}</span>
                  </div>
                ))}
              </div>
              {!dismissedIds.has('scene_reorder') && renderAcceptReject(
                'scene_reorder',
                isPl ? 'Akceptuj kolejność (najlepszy hook pierwszy)' : 'Accept reorder (best hook first)',
                () => onReorderSegmentsByIds?.(sceneRankings.map((r) => r.segmentId)),
                'ai_scene_selection'
              )}
            </>
          )}
          {!isPremium && renderCalmFooter('ai_scene_selection')}
        </div>
      )}

      {/* 5. AI Chapter Generator */}
      {aiTab === 'chapters' && (
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2.5">
          {isPremium ? (
            <Button
              onClick={() => void handleRunAiChapters()}
              isLoading={chaptersBusy}
              leftIcon={<BookMarked className="w-4 h-4" />}
              className="w-full bg-[#8B5CF6] hover:bg-[#7C3AED] text-white border-0"
            >
              {isPl ? 'Wygeneruj rozdziały filmu' : 'Generate chapters'}
            </Button>
          ) : (
            renderCalmFooter('ai_chapters')
          )}
          {chaptersError && <p className="text-xs text-[#EF4444]">{chaptersError}</p>}
          {chaptersResult && !dismissedIds.has('chapters_apply') && (
            <div className="space-y-2">
              {chaptersResult.chapters.map((ch, idx) => (
                <div key={idx} className="p-2 rounded-lg bg-[#0D0E12] border border-[#262A36] flex gap-2 text-xs">
                  <span className="font-mono-tabular text-[#A78BFA] shrink-0">{ch.timeLabel}</span>
                  <span className="text-white">{ch.title}</span>
                </div>
              ))}
              {renderAcceptReject(
                'chapters_apply',
                isPl ? 'Akceptuj (opis + markery)' : 'Accept (description + markers)',
                () =>
                  onApplyChaptersToDescription(
                    chaptersResult.chapters.map((c) => `${c.timeLabel} ${c.title}`).join('\n'),
                    chaptersResult.chapters.map((c) => ({ timeSec: c.timeSec, label: c.title }))
                  ),
                'ai_chapters'
              )}
            </div>
          )}
        </div>
      )}

      {/* 6. AI Video Assistant */}
      {aiTab === 'assistant' && (
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2">
          {assistantSuggestions.filter((s) => !dismissedIds.has(s.id)).map((s) => (
            <div key={s.id} className="p-2.5 rounded-[10px] bg-[#0D0E12] border border-[#262A36] space-y-1">
              <p className="text-xs font-semibold text-white">{isPl ? s.titlePl : s.titleEn}</p>
              <p className="text-[11px] text-[#9AA2B2]">{isPl ? s.detailPl : s.detailEn}</p>
              {renderAcceptReject(
                s.id,
                isPl ? 'Akceptuj' : 'Accept',
                () => {
                  if (s.actionType === 'duck_music') onApplyAudioDucking?.(0.3, true);
                  else if (s.actionType === 'smart_crop') onApplyReframe?.(aspectRatio, 'top');
                  else if (s.actionType === 'add_captions') onOpenCaptionsTab?.();
                  else if (s.actionType === 'add_marker' && typeof s.targetTimeSec === 'number') {
                    onApplyMarker?.(s.targetTimeSec, isPl ? 'Sugerowane cięcie' : 'Suggested cut');
                  }
                },
                'ai_assistant'
              )}
            </div>
          ))}
          {!isPremium && renderCalmFooter('ai_assistant')}
        </div>
      )}

      {/* 7. AI Retention Analysis */}
      {aiTab === 'retention' && (
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2.5">
          <svg viewBox="0 0 300 76" className="w-full h-20" aria-hidden="true">
            <polyline
              fill="none"
              stroke="#8B5CF6"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={retentionReport.points.map((p) => `${p.t * 300},${76 - p.pct * 0.66}`).join(' ')}
            />
          </svg>
          <p className="text-[11px] text-[#C7CDD8]">{isPl ? retentionReport.summaryPl : retentionReport.summaryEn}</p>
          <div className="space-y-1.5">
            {retentionReport.dropOffs.filter((d, i) => !dismissedIds.has(`ret_${i}`)).map((d, i) => (
              <div key={i} className="p-2 rounded-[9px] bg-[#0D0E12] border border-[#262A36] space-y-1 text-[11px]">
                <p>
                  <strong className="font-mono-tabular text-[#F5C451]">{formatStudioTime(d.timeSec, true)}</strong> ·{' '}
                  <span className="text-[#E4E7EE]">{isPl ? d.labelPl : d.labelEn}</span>
                </p>
                {renderAcceptReject(
                  `ret_${i}`,
                  isPl ? 'Dodaj marker poprawy' : 'Add fix marker',
                  () => onApplyMarker?.(d.timeSec, isPl ? 'Retencja' : 'Retention'),
                  'ai_retention'
                )}
              </div>
            ))}
          </div>
          {isPremium && (
            <Button
              size="sm"
              variant="secondary"
              isLoading={reviewBusy}
              onClick={() => void handleRunAiReview('ai_retention')}
            >
              {isPl ? 'Głęboka analiza AI' : 'Deep AI review'}
            </Button>
          )}
          {reviewResult && (
            <p className="text-[11px] text-[#6EE7B7]">
              {isPl ? `Ocena AI: ${reviewResult.overallScore}/100` : `AI Score: ${reviewResult.overallScore}/100`}
            </p>
          )}
          {!isPremium && renderCalmFooter('ai_retention')}
        </div>
      )}

      {/* 8. AI Translation (50 Languages) */}
      {aiTab === 'translation' && (
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2.5">
          <p className="text-xs text-[#C7CDD8]">
            {isPl
              ? 'Tłumacz napisy z pełną synchronizacją czasu na 50 języków (w tym RTL: arabski, hebrajski, perski, urdu). Przetłumaczone ścieżki możesz zaakceptować i przełączać w panelu Napisy AI Pro.'
              : 'Translate time-synced captions across 50 languages (including RTL). Switch and approve tracks inside Captions AI Pro.'}
          </p>
          {renderAcceptReject(
            'open_translate',
            isPl ? 'Otwórz tłumaczenie 50 języków' : 'Open 50-language captions',
            () => onOpenCaptionsTab?.(),
            'multilang_subtitles'
          )}
          {!isPremium && renderCalmFooter('multilang_subtitles')}
        </div>
      )}

      {/* 9. AI Voice Cleanup */}
      {aiTab === 'voice' && (
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2">
          {VOICE_CLEANUP_PRESETS.filter((p) => !dismissedIds.has(p.id)).map((p) => (
            <div key={p.id} className="p-2.5 rounded-[10px] bg-[#0D0E12] border border-[#262A36] space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">{isPl ? p.labelPl : p.labelEn}</span>
                <span className="font-mono-tabular text-[10px] text-[#20D6C7]">-{p.noiseReductionPct}% {isPl ? 'szumu' : 'noise'}</span>
              </div>
              <p className="text-[10px] text-[#9AA2B2]">{isPl ? p.descPl : p.descEn}</p>
              {renderAcceptReject(
                p.id,
                isPl ? 'Akceptuj profil' : 'Accept profile',
                () => onApplyVoiceCleanup?.(isPl ? p.labelPl : p.labelEn, p.voiceBoostVolume),
                'ai_voice_cleanup'
              )}
            </div>
          ))}
          {!isPremium && renderCalmFooter('ai_voice_cleanup')}
        </div>
      )}

      {/* 10. AI Audio Ducking */}
      {aiTab === 'ducking' && (
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2">
          {AUDIO_DUCKING_PRESETS.filter((p) => !dismissedIds.has(`dk_${p.id}`)).map((p) => (
            <div key={p.id} className="p-2.5 rounded-[10px] bg-[#0D0E12] border border-[#262A36] space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">{isPl ? p.labelPl : p.labelEn}</span>
                <span className="font-mono-tabular text-[#A78BFA]">{p.dbLabel}</span>
              </div>
              {renderAcceptReject(
                `dk_${p.id}`,
                isPl ? 'Akceptuj ducking' : 'Accept ducking',
                () => onApplyAudioDucking?.(p.musicVolume, true),
                'ai_audio_ducking'
              )}
            </div>
          ))}
          {!isPremium && renderCalmFooter('ai_audio_ducking')}
        </div>
      )}

      {/* 11. AI Reframe */}
      {aiTab === 'reframe' && (
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2">
          {reframeProposals.filter((r) => !dismissedIds.has(r.id)).map((r) => (
            <div key={r.id} className="p-2.5 rounded-[10px] bg-[#0D0E12] border border-[#262A36] space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">{r.ratio} · {isPl ? r.platformPl : r.platformEn}</span>
              </div>
              <p className="text-[10px] text-[#9AA2B2]">{isPl ? r.reasonPl : r.reasonEn}</p>
              {renderAcceptReject(
                r.id,
                isPl ? `Akceptuj kadr ${r.ratio}` : `Accept ${r.ratio} crop`,
                () => onApplyReframe?.(r.ratio, r.cropMode),
                'ai_reframe'
              )}
            </div>
          ))}
          {!isPremium && renderCalmFooter('ai_reframe')}
        </div>
      )}

      {/* 12. AI Editing Suggestions */}
      {aiTab === 'suggestions' && (
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2">
          {editingSuggestions.filter((s) => !dismissedIds.has(s.id)).map((s) => (
            <div key={s.id} className="p-2.5 rounded-[10px] bg-[#0D0E12] border border-[#262A36] space-y-1">
              <span className="text-[10px] font-semibold text-[#F5C451]">{isPl ? s.areaPl : s.areaEn}</span>
              <p className="text-xs text-white">{isPl ? s.tipPl : s.tipEn}</p>
              {renderAcceptReject(
                s.id,
                isPl ? 'Akceptuj' : 'Accept',
                () => {
                  if (s.actionType === 'enable_safe_grid') onEnableSafeGrid?.();
                  else if (s.actionType === 'open_captions') onOpenCaptionsTab?.();
                  else if (s.actionType === 'duck_music') onApplyAudioDucking?.(0.3, true);
                  else if (s.actionType === 'set_crop_top') onApplyReframe?.(aspectRatio, 'top');
                  else if (s.actionType === 'add_marker' && typeof s.timeSec === 'number') {
                    onApplyMarker?.(s.timeSec, 'CTA');
                  }
                },
                'ai_suggestions'
              )}
            </div>
          ))}
          {!isPremium && renderCalmFooter('ai_suggestions')}
        </div>
      )}

      {/* Smart Edit Variants (existing) */}
      {aiTab === 'edit' && (
        <div className="rounded-[14px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2.5">
          {isPremium ? (
            <Button
              onClick={() => void handleRunAiEdit()}
              isLoading={busy}
              leftIcon={<Wand2 className="w-4 h-4" />}
              className="w-full bg-[#8B5CF6] hover:bg-[#7C3AED] text-white border-0"
            >
              {isPl ? `Stwórz warianty montażu (${formatTarget(targetDurationSec)})` : `Build edit variants (${formatTarget(targetDurationSec)})`}
            </Button>
          ) : (
            renderCalmFooter('ai_edit')
          )}
          {error && (
            <p className="text-xs text-rose-300 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {error}
            </p>
          )}
          {result?.variants.filter((_, idx) => !dismissedIds.has(`var_${idx}`)).map((variant, idx) => (
            <div key={idx} className="p-2.5 rounded-[10px] bg-[#0D0E12] border border-[#262A36] space-y-1">
              <h4 className="text-xs font-bold text-white">{variant.name}</h4>
              <p className="text-[11px] text-[#9AA2B2]">{variant.styleDescription}</p>
              {renderAcceptReject(`var_${idx}`, isPl ? 'Akceptuj wariant' : 'Accept variant', () => onApplyVariant(variant), 'ai_edit')}
            </div>
          ))}
        </div>
      )}

      {/* FREE Companion Copy Assistant */}
      <div className="p-3 rounded-[14px] border border-[#262A36] bg-[#14161C] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#F4F5F8] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
            <span>{isPl ? 'Tytuły, opisy i hashtagi' : 'Titles & hashtags'}</span>
            <StudioTierBadge tier="free" compact />
          </span>
          <Button size="sm" variant="secondary" isLoading={copyBusy} onClick={() => void handleGenerateCopy()}>
            {isPl ? 'Generuj' : 'Generate'}
          </Button>
        </div>
        {copyError && <p className="text-[11px] text-[#EF4444]">{copyError}</p>}
        {copyResult && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-1">
              {copyResult.titles.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => onApplyAiTitle(item)}
                  className="px-2 py-1 rounded bg-[#1B1E26] border border-[#262A36] text-[10px] text-white cursor-pointer"
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {copyResult.hashtags.map((tag) => {
                const clean = tag.startsWith('#') ? tag : `#${tag}`;
                return (
                  <button
                    key={clean}
                    type="button"
                    onClick={() => onApplyAiHashtags([clean])}
                    className="px-2 py-0.5 rounded bg-[#8B5CF6]/15 text-[10px] text-[#C4B5FD] cursor-pointer"
                  >
                    {clean}
                  </button>
                );
              })}
            </div>
            {copyResult.descriptions[0] && (
              <button
                type="button"
                onClick={() => onApplyAiDescription(copyResult.descriptions[0])}
                className="w-full p-2 rounded bg-[#0D0E12] border border-[#262A36] text-[10px] text-[#9AA2B2] hover:text-white text-left cursor-pointer"
              >
                {copyResult.descriptions[0]}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
