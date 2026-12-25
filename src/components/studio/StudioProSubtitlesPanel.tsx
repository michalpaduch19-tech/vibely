import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Crown,
  Download,
  Film,
  Globe,
  Italic,
  Languages,
  Layers,
  Loader2,
  Merge,
  Mic,
  MicOff,
  Palette,
  Pause,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  Scissors,
  Search,
  Sparkles,
  Trash2,
  Type,
  Underline,
  Undo2,
  Upload,
  Users,
  Wand2,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import {
  applySubtitleStylePreset,
  buildWordsForCue,
  computeSubtitleAnimMotion,
  deleteCustomSubtitleStyle,
  detectEmotionStyleSuggestion,
  downloadSubtitleFile,
  getSubtitleLanguageMeta,
  isRtlSubtitleLanguage,
  loadCustomSubtitleStyles,
  loadSubtitleLanguageTracks,
  measureSpeechPaceWps,
  mergeSubtitleCues,
  normalizeSubtitleLangCode,
  PRO_SUBTITLE_STYLES,
  ProSubtitleConfig,
  ProSubtitleCue,
  ProSubtitleWord,
  reformatCuesByMode,
  resolveFontCssFamily,
  retimeCuesToSpeechPace,
  saveCustomSubtitleStyle,
  SavedCustomSubtitleStyle,
  saveSubtitleLanguageTracks,
  splitSubtitleCueAtMidpoint,
  STUDIO_SUBTITLE_LANGUAGES,
  SUBTITLE_ANIMATIONS,
  SUBTITLE_CATEGORIES,
  SUBTITLE_FONT_OPTIONS,
  SubtitleAnimationId,
  SubtitleDisplayMode,
  SubtitleEmotionSuggestion,
  SubtitleSafeMargin,
  SubtitleStyleCategory,
  syncSubtitleTrackTimestamps,
} from '../../data/studioSubtitlesPro';
import {
  CaptionEnhanceAction,
  extractAudioFromMediaFile,
  requestAiEnhanceCaptions,
  requestAiTranscribeSubtitles,
} from '../../services/studio/proSubtitlesAiService';
import { AppLanguage, LANGUAGE_NATIVE_LABELS, SUPPORTED_LANGUAGES } from '../../types/vibe';
import { formatStudioTime, StudioDraftSegment } from '../../utils/studio';
import { StudioPremiumFeatureId } from '../../data/studioSubscription';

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

type SubTabId = 'ai' | 'styles' | 'text' | 'anim' | 'export';

const LANGUAGE_OPTIONS: Array<{ id: string; labelPl: string; labelEn: string }> = [
  { id: 'auto', labelPl: 'Auto-wykrywanie (50 jęz.)', labelEn: 'Auto-detect (50 langs)' },
  ...SUPPORTED_LANGUAGES.map((code) => ({
    id: code,
    labelPl: `${LANGUAGE_NATIVE_LABELS[code]} (${code.toUpperCase()})`,
    labelEn: `${LANGUAGE_NATIVE_LABELS[code]} (${code.toUpperCase()})`,
  })),
];

const COLOR_SWATCHES = [
  '#FFFFFF',
  '#09090D',
  '#FACC15',
  '#20D6C7',
  '#8B5CF6',
  '#F472B6',
  '#38BDF8',
  '#A3E635',
  '#FB923C',
  '#EF4444',
  '#FEF3C7',
  '#1E293B',
];

const DISPLAY_MODES: Array<{ id: SubtitleDisplayMode; labelPl: string; labelEn: string }> = [
  { id: 'tiktok-dynamic', labelPl: 'TikTok (2–3 sł.)', labelEn: 'TikTok (2–3 w.)' },
  { id: 'word-by-word', labelPl: 'Słowo po słowie', labelEn: 'Word-by-word' },
  { id: 'short-chunks', labelPl: 'Krótkie (3–5 sł.)', labelEn: 'Short (3–5 w.)' },
  { id: 'sentence', labelPl: 'Pełne zdania', labelEn: 'Sentences' },
];

interface StudioProSubtitlesPanelProps {
  cues: ProSubtitleCue[];
  onChangeCues: (next: ProSubtitleCue[]) => void;
  config: ProSubtitleConfig;
  onChangeConfig: (next: ProSubtitleConfig) => void;
  segments: StudioDraftSegment[];
  selectedSegment?: StudioDraftSegment | null;
  totalDuration: number;
  currentTime: number;
  onSeek: (sec: number) => void;
  projectTitle?: string;
  onOpenExportModal?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  isPremium?: boolean;
  onOpenPremium?: () => void;
  onInspectPremiumFeature?: (featureId: StudioPremiumFeatureId) => void;
}

export function StudioProSubtitlesPanel({
  cues,
  onChangeCues,
  config,
  onChangeConfig,
  segments,
  selectedSegment,
  totalDuration,
  currentTime,
  onSeek,
  projectTitle = 'vibely-clip',
  onOpenExportModal,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  isPremium = true,
  onOpenPremium,
  onInspectPremiumFeature,
}: StudioProSubtitlesPanelProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const { showToast } = useToast();
  const notify = (message: string, variant: 'success' | 'info' | 'warning' | 'error' = 'info') => {
    showToast({ variant, title: message });
  };

  const [subTab, setSubTab] = useState<SubTabId>('ai');
  const [sourceLang, setSourceLang] = useState('auto');
  const [translateTarget, setTranslateTarget] = useState<AppLanguage>(() =>
    normalizeSubtitleLangCode(language === 'pl' ? 'en' : 'pl')
  );
  const [detectSpeakers, setDetectSpeakers] = useState(true);
  const [transcribeBusy, setTranscribeBusy] = useState(false);
  const [enhanceBusy, setEnhanceBusy] = useState<CaptionEnhanceAction | null>(null);
  const [detectedLang, setDetectedLang] = useState<string | null>(() => {
    const existingLang = cues.find((c) => c.language)?.language;
    return existingLang ? normalizeSubtitleLangCode(existingLang) : null;
  });
  const [pasteDraft, setPasteDraft] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);

  // Multi-language synchronized tracks (50 languages, instant 0ms switching for cached tracks)
  const initialStoredTracks = useMemo(
    () => loadSubtitleLanguageTracks(projectTitle),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projectTitle]
  );
  const [originLang, setOriginLang] = useState<AppLanguage>(() => {
    if (initialStoredTracks.originLang) return initialStoredTracks.originLang;
    const existingLang = cues.find((c) => c.language)?.language;
    return normalizeSubtitleLangCode(existingLang || language);
  });
  const [activeTrackLang, setActiveTrackLang] = useState<AppLanguage>(() => {
    const existingLang = cues.find((c) => c.language)?.language;
    return normalizeSubtitleLangCode(existingLang || initialStoredTracks.originLang || language);
  });
  const [languageTracks, setLanguageTracks] = useState<
    Partial<Record<AppLanguage, ProSubtitleCue[]>>
  >(() => {
    const seeded = { ...initialStoredTracks.tracks };
    if (cues.length > 0) {
      const code = normalizeSubtitleLangCode(
        cues.find((c) => c.language)?.language || initialStoredTracks.originLang || language
      );
      if (!seeded[code]) seeded[code] = cues;
    }
    return seeded;
  });
  const [autoSyncAppLang, setAutoSyncAppLang] = useState(true);
  const [showLangPicker, setShowLangPicker] = useState(false);
  const [langSearch, setLangSearch] = useState('');
  const [syncBusyLang, setSyncBusyLang] = useState<AppLanguage | null>(null);
  const lastAppLangRef = useRef<AppLanguage>(language);

  const [styleCat, setStyleCat] = useState<'all' | SubtitleStyleCategory>('all');
  const [customStyles, setCustomStyles] = useState<SavedCustomSubtitleStyle[]>(() =>
    loadCustomSubtitleStyles()
  );
  const [customStyleName, setCustomStyleName] = useState('');

  const [selectedCueId, setSelectedCueId] = useState<string | null>(null);
  const [editingWord, setEditingWord] = useState<{ cueId: string; wordId: string } | null>(null);
  const [styleCueId, setStyleCueId] = useState<string | null>(null);
  const [emotionProposal, setEmotionProposal] = useState<SubtitleEmotionSuggestion | null>(null);
  const [paceTarget, setPaceTarget] = useState<number>(1.0);
  const [paceProposalOpen, setPaceProposalOpen] = useState(false);

  const [isDictating, setIsDictating] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const [animTick, setAnimTick] = useState(0);
  const [animPreviewPlaying, setAnimPreviewPlaying] = useState(true);

  const previewWords = useMemo(
    () => (isPl ? ['Twoje', 'dynamiczne', 'napisy', 'AI'] : ['Your', 'dynamic', 'AI', 'captions']),
    [isPl]
  );
  const effectiveWordDur = Math.max(
    0.12,
    (config.karaokeWordDuration ?? 0.45) / Math.max(0.4, config.animSpeed || 1)
  );
  const isWordAnimMode =
    config.animationId === 'karaoke' || config.animationId === 'word-highlight';
  const previewCycleDur = isWordAnimMode
    ? previewWords.length * effectiveWordDur + 0.55
    : 2.4;

  useEffect(() => {
    if (subTab !== 'anim' || !animPreviewPlaying) return;
    const started = performance.now();
    const id = window.setInterval(() => {
      const elapsed = ((performance.now() - started) / 1000) % previewCycleDur;
      setAnimTick(elapsed);
    }, 40);
    return () => window.clearInterval(id);
  }, [
    subTab,
    animPreviewPlaying,
    config.animationId,
    config.animDuration,
    config.animSpeed,
    config.karaokeWordDuration,
    previewCycleDur,
  ]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  // Persist cached multi-language tracks per project
  useEffect(() => {
    if (Object.keys(languageTracks).length > 0) {
      saveSubtitleLanguageTracks(projectTitle, originLang, languageTracks);
    }
  }, [languageTracks, originLang, projectTitle]);

  // Keep active track mirror up-to-date when cues change
  useEffect(() => {
    if (cues.length === 0) return;
    setLanguageTracks((prev) => ({
      ...prev,
      [activeTrackLang]: cues,
    }));
  }, [activeTrackLang, cues]);

  // Auto-sync subtitle editor when app UI language changes (instant switch if cached!)
  useEffect(() => {
    if (!autoSyncAppLang || lastAppLangRef.current === language) return;
    lastAppLangRef.current = language;
    const nextCode = normalizeSubtitleLangCode(language);
    setTranslateTarget(nextCode);
    if (languageTracks[nextCode] && languageTracks[nextCode]!.length > 0) {
      setActiveTrackLang(nextCode);
      setDetectedLang(nextCode);
      onChangeCues(languageTracks[nextCode]!);
      notify(
        isPl
          ? `Przełączono napisy na ${getSubtitleLanguageMeta(nextCode).nativeName} (${nextCode.toUpperCase()})`
          : `Switched captions to ${getSubtitleLanguageMeta(nextCode).nativeName} (${nextCode.toUpperCase()})`,
        'info'
      );
    } else if (cues.length === 0) {
      setSourceLang(nextCode);
      setActiveTrackLang(nextCode);
    }
  }, [autoSyncAppLang, cues.length, isPl, language, languageTracks, onChangeCues]);

  const safeTotal = Math.max(2, totalDuration || 15);
  const filteredStyles = useMemo(
    () =>
      styleCat === 'all'
        ? PRO_SUBTITLE_STYLES
        : PRO_SUBTITLE_STYLES.filter((s) => s.category === styleCat),
    [styleCat]
  );

  const sortedCues = useMemo(
    () => [...cues].sort((a, b) => a.startTime - b.startTime),
    [cues]
  );

  const activeMediaForTranscribe = useMemo(() => {
    if (selectedSegment && (selectedSegment.kind === 'video' || selectedSegment.localFile)) {
      return selectedSegment;
    }
    return segments.find((s) => s.kind === 'video') || null;
  }, [selectedSegment, segments]);

  const updateConfig = <K extends keyof ProSubtitleConfig>(key: K, value: ProSubtitleConfig[K]) => {
    onChangeConfig({ ...config, [key]: value });
  };

  const handleTranscribeFromMedia = async (fileOverride?: File) => {
    const targetFile = fileOverride ?? activeMediaForTranscribe?.localFile;
    const targetUrl = !fileOverride ? activeMediaForTranscribe?.url : undefined;
    if (!targetFile && !targetUrl) {
      notify(
        isPl
          ? 'Dodaj film z dźwiękiem lub wgraj plik audio, aby wygenerować napisy AI.'
          : 'Add a video with audio or upload an audio file to generate AI captions.',
        'error'
      );
      return;
    }

    setTranscribeBusy(true);
    try {
      const extracted = await extractAudioFromMediaFile(
        targetFile ?? targetUrl!,
        Math.min(180, Math.max(15, safeTotal))
      );
      const res = await requestAiTranscribeSubtitles({
        audioBase64: extracted.audioBase64,
        mimeType: extracted.mimeType,
        durationSec: extracted.durationSec || safeTotal,
        language: sourceLang,
        mode: config.displayMode,
        detectSpeakers,
      });
      const detectedCode = normalizeSubtitleLangCode(res.detectedLanguage);
      const taggedCues = res.cues.map((c) => ({ ...c, language: detectedCode }));
      setDetectedLang(detectedCode);
      setOriginLang(detectedCode);
      setActiveTrackLang(detectedCode);
      setLanguageTracks({ [detectedCode]: taggedCues });
      onChangeCues(taggedCues);
      notify(
        isPl
          ? `Wygenerowano ${taggedCues.length} napisów AI (${getSubtitleLanguageMeta(detectedCode).nativeName} · ${detectedCode.toUpperCase()})!`
          : `Generated ${taggedCues.length} AI captions (${getSubtitleLanguageMeta(detectedCode).nativeName} · ${detectedCode.toUpperCase()})!`,
        'success'
      );
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : isPl
          ? 'Nie udało się wygenerować napisów AI.'
          : 'Failed to generate AI subtitles.',
        'error'
      );
    } finally {
      setTranscribeBusy(false);
    }
  };

  const handleSegmentRawText = async (textOverride?: string) => {
    const text = (textOverride ?? pasteDraft).trim();
    if (!text) return;
    setTranscribeBusy(true);
    try {
      const res = await requestAiTranscribeSubtitles({
        rawTranscript: text,
        durationSec: safeTotal,
        language: sourceLang,
        mode: config.displayMode,
        detectSpeakers,
      });
      const detectedCode = normalizeSubtitleLangCode(res.detectedLanguage);
      const taggedCues = res.cues.map((c) => ({ ...c, language: detectedCode }));
      setDetectedLang(detectedCode);
      setOriginLang(detectedCode);
      setActiveTrackLang(detectedCode);
      setLanguageTracks({ [detectedCode]: taggedCues });
      onChangeCues(taggedCues);
      setPasteDraft('');
      setShowPasteBox(false);
      notify(
        isPl
          ? `Utworzono ${taggedCues.length} segmentów (${getSubtitleLanguageMeta(detectedCode).nativeName}).`
          : `Created ${taggedCues.length} caption cues (${getSubtitleLanguageMeta(detectedCode).nativeName}).`,
        'success'
      );
    } catch (err) {
      // Fallback: local split so pasted text always works smoothly
      const id = `cue_${Date.now().toString(36)}`;
      const single: ProSubtitleCue = {
        id,
        startTime: 0,
        endTime: safeTotal,
        text,
        words: buildWordsForCue(id, text, 0, safeTotal),
      };
      onChangeCues(reformatCuesByMode([single], config.displayMode, config.maxCharsPerLine));
      notify(
        err instanceof Error
          ? err.message
          : isPl
          ? 'Utworzono napisy lokalnie.'
          : 'Created captions locally.',
        'info'
      );
    } finally {
      setTranscribeBusy(false);
    }
  };

  const handleToggleDictation = () => {
    if (isDictating) {
      recognitionRef.current?.stop();
      setIsDictating(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      notify(
        isPl
          ? 'Twoja przeglądarka nie obsługuje dyktowania głosowego.'
          : 'Your browser does not support voice dictation.',
        'error'
      );
      return;
    }
    const rec = new Ctor();
    const dictLangCode = sourceLang === 'auto' ? language : sourceLang;
    rec.lang = getSubtitleLanguageMeta(dictLangCode).bcp47;
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const res = ev.results[i];
        if (res.isFinal) {
          const phrase = (res[0]?.transcript || '').trim();
          if (phrase) {
            const start = Number(Math.max(0, currentTime).toFixed(2));
            const end = Number(Math.min(safeTotal + 5, start + Math.max(1.8, phrase.split(/\s+/).length * 0.45)).toFixed(2));
            const id = `mic_${Date.now().toString(36)}_${i}`;
            const nextCue: ProSubtitleCue = {
              id,
              startTime: start,
              endTime: end,
              text: phrase,
              words: buildWordsForCue(id, phrase, start, end),
            };
            onChangeCues([...cues, nextCue].sort((a, b) => a.startTime - b.startTime));
          }
        }
      }
    };
    rec.onerror = () => setIsDictating(false);
    rec.onend = () => setIsDictating(false);
    recognitionRef.current = rec;
    setIsDictating(true);
    try {
      rec.start();
    } catch {
      setIsDictating(false);
    }
  };

  const handleSwitchOrTranslateLanguage = async (targetCode: AppLanguage) => {
    const cleanCode = normalizeSubtitleLangCode(targetCode);
    const meta = getSubtitleLanguageMeta(cleanCode);
    setTranslateTarget(cleanCode);

    // 0ms instant switch when cached track exists
    const cached = languageTracks[cleanCode];
    if (cached && cached.length > 0) {
      setActiveTrackLang(cleanCode);
      setDetectedLang(cleanCode);
      onChangeCues(cached);
      setShowLangPicker(false);
      notify(
        isPl
          ? `Przełączono natychmiast na ${meta.nativeName} (${cleanCode.toUpperCase()})`
          : `Switched instantly to ${meta.nativeName} (${cleanCode.toUpperCase()})`,
        'success'
      );
      return;
    }

    // No captions yet — switch source & active language immediately for dictation/transcription
    const baseCues = languageTracks[originLang] ?? sortedCues;
    if (baseCues.length === 0) {
      setSourceLang(cleanCode);
      setActiveTrackLang(cleanCode);
      setOriginLang(cleanCode);
      setDetectedLang(cleanCode);
      setShowLangPicker(false);
      notify(
        isPl
          ? `Ustawiono język napisów: ${meta.nativeName} (${cleanCode.toUpperCase()})`
          : `Subtitle language set to ${meta.nativeName} (${cleanCode.toUpperCase()})`,
        'info'
      );
      return;
    }

    // Multi-language AI translation & sync requires Premium
    if (!isPremium) {
      if (onInspectPremiumFeature) {
        onInspectPremiumFeature('multilang_subtitles');
      } else {
        notify(
          isPl
            ? 'Tłumaczenie AI i synchronizacja w 50 językach są dostępne w planie PREMIUM.'
            : 'AI translation & 50-language sync require PREMIUM.',
          'info'
        );
        onOpenPremium?.();
      }
      return;
    }

    // Translate from source transcript & lock exact timestamps
    setSyncBusyLang(cleanCode);
    setEnhanceBusy('translate');
    try {
      const res = await requestAiEnhanceCaptions({
        action: 'translate',
        targetLanguage: cleanCode,
        cues: baseCues,
      });
      const synced = syncSubtitleTrackTimestamps(baseCues, res.cues, cleanCode);
      setLanguageTracks((prev) => ({
        ...prev,
        [originLang]: prev[originLang] ?? baseCues,
        [cleanCode]: synced,
      }));
      setActiveTrackLang(cleanCode);
      setDetectedLang(cleanCode);
      onChangeCues(synced);
      setShowLangPicker(false);
      notify(
        isPl
          ? `Zsynchronizowano i przetłumaczono na ${meta.nativeName} (${cleanCode.toUpperCase()})!`
          : `Synced & translated to ${meta.nativeName} (${cleanCode.toUpperCase()})!`,
        'success'
      );
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : isPl
          ? 'Nie udało się przetłumaczyć napisów.'
          : 'Failed to translate subtitles.',
        'error'
      );
    } finally {
      setSyncBusyLang(null);
      setEnhanceBusy(null);
    }
  };

  const handleSyncAllTracksTiming = () => {
    const baseCues = sortedCues;
    if (baseCues.length === 0) return;
    let syncedCount = 0;
    const nextTracks: Partial<Record<AppLanguage, ProSubtitleCue[]>> = {
      ...languageTracks,
      [activeTrackLang]: baseCues,
    };
    for (const [code, trackCues] of Object.entries(nextTracks)) {
      if (code === activeTrackLang || !trackCues || trackCues.length === 0) continue;
      nextTracks[code as AppLanguage] = syncSubtitleTrackTimestamps(baseCues, trackCues, code);
      syncedCount += 1;
    }
    setLanguageTracks(nextTracks);
    notify(
      isPl
        ? `Zsynchronizowano znaczniki czasu dla ${syncedCount} dodatkowych języków.`
        : `Synced timestamps across ${syncedCount} additional language track(s).`,
      'success'
    );
  };

  const handleEnhance = async (action: CaptionEnhanceAction) => {
    if (sortedCues.length === 0) {
      notify(isPl ? 'Najpierw wygeneruj lub dodaj napisy.' : 'Add or generate captions first.', 'info');
      return;
    }
    if (action === 'translate') {
      await handleSwitchOrTranslateLanguage(translateTarget);
      return;
    }
    setEnhanceBusy(action);
    try {
      const res = await requestAiEnhanceCaptions({
        action,
        targetLanguage: activeTrackLang || detectedLang || sourceLang,
        cues: sortedCues,
      });
      const tagged = res.cues.map((c) => ({ ...c, language: activeTrackLang }));
      onChangeCues(tagged);
      setLanguageTracks((prev) => ({ ...prev, [activeTrackLang]: tagged }));
      notify(
        isPl ? 'Napisy zostały ulepszone przez AI.' : 'Captions enhanced by AI.',
        'success'
      );
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : isPl
          ? 'Błąd przetwarzania AI.'
          : 'AI enhancement failed.',
        'error'
      );
    } finally {
      setEnhanceBusy(null);
    }
  };

  const handleSwitchMode = (mode: SubtitleDisplayMode) => {
    updateConfig('displayMode', mode);
    if (sortedCues.length > 0) {
      onChangeCues(reformatCuesByMode(sortedCues, mode, config.maxCharsPerLine));
    }
  };

  const availableTrackCodes = useMemo(() => {
    const codes = Object.keys(languageTracks).filter(
      (k) => (languageTracks[k as AppLanguage]?.length ?? 0) > 0
    ) as AppLanguage[];
    return codes.sort((a, b) => (a === originLang ? -1 : b === originLang ? 1 : a.localeCompare(b)));
  }, [languageTracks, originLang]);

  const filteredLanguageMetas = useMemo(() => {
    const q = langSearch.trim().toLowerCase();
    if (!q) return STUDIO_SUBTITLE_LANGUAGES;
    return STUDIO_SUBTITLE_LANGUAGES.filter(
      (m) =>
        m.code.toLowerCase().includes(q) ||
        m.nativeName.toLowerCase().includes(q) ||
        m.englishName.toLowerCase().includes(q)
    );
  }, [langSearch]);

  const activeLangMeta = getSubtitleLanguageMeta(activeTrackLang);
  const activeTrackIsRtl = isRtlSubtitleLanguage(activeTrackLang);

  const handleAddCue = () => {
    const start = Number(Math.max(0, Math.min(safeTotal - 0.5, currentTime)).toFixed(2));
    const end = Number(Math.min(safeTotal + 2, start + 2.2).toFixed(2));
    const id = `cue_${Date.now().toString(36)}`;
    const text = isPl ? 'Nowy napis' : 'New caption';
    const cue: ProSubtitleCue = {
      id,
      startTime: start,
      endTime: end,
      text,
      words: buildWordsForCue(id, text, start, end),
    };
    onChangeCues([...cues, cue].sort((a, b) => a.startTime - b.startTime));
    setSelectedCueId(id);
  };

  const handleUpdateCueText = (cueId: string, text: string) => {
    onChangeCues(
      cues.map((c) =>
        c.id === cueId
          ? { ...c, text, words: buildWordsForCue(c.id, text, c.startTime, c.endTime, c.words) }
          : c
      )
    );
  };

  const handleUpdateCueSpeaker = (cueId: string, speaker: string) => {
    onChangeCues(
      cues.map((c) => (c.id === cueId ? { ...c, speaker: speaker.trim() || undefined } : c))
    );
  };

  const handleUpdateCueTime = (cueId: string, field: 'startTime' | 'endTime', value: number) => {
    const nextSorted = cues
      .map((c) => {
        if (c.id !== cueId) return c;
        const nextStart = field === 'startTime' ? Math.max(0, value) : c.startTime;
        const nextEnd =
          field === 'endTime'
            ? Math.max(nextStart + 0.3, value)
            : Math.max(nextStart + 0.3, c.endTime);
        return {
          ...c,
          startTime: Number(nextStart.toFixed(2)),
          endTime: Number(nextEnd.toFixed(2)),
          words: buildWordsForCue(c.id, c.text, nextStart, nextEnd, c.words),
        };
      })
      .sort((a, b) => a.startTime - b.startTime);
    onChangeCues(nextSorted);

    // Propagate timing edits immediately to synchronized tracks of matching length
    setLanguageTracks((prev) => {
      const updated: Partial<Record<AppLanguage, ProSubtitleCue[]>> = {
        ...prev,
        [activeTrackLang]: nextSorted,
      };
      for (const [code, trackCues] of Object.entries(prev)) {
        if (code !== activeTrackLang && trackCues && trackCues.length === nextSorted.length) {
          updated[code as AppLanguage] = syncSubtitleTrackTimestamps(nextSorted, trackCues, code);
        }
      }
      return updated;
    });
  };

  const handleSplitCue = (cue: ProSubtitleCue) => {
    const pair = splitSubtitleCueAtMidpoint(cue);
    if (!pair) {
      notify(isPl ? 'Napis musi mieć co najmniej 2 słowa.' : 'Cue needs at least 2 words.', 'info');
      return;
    }
    const next: ProSubtitleCue[] = [];
    for (const c of sortedCues) {
      if (c.id === cue.id) {
        next.push(pair[0], pair[1]);
      } else {
        next.push(c);
      }
    }
    onChangeCues(next);
  };

  const handleMergeWithNext = (idx: number) => {
    if (idx >= sortedCues.length - 1) return;
    const merged = mergeSubtitleCues(sortedCues[idx], sortedCues[idx + 1]);
    const next = [...sortedCues];
    next.splice(idx, 2, merged);
    onChangeCues(next);
  };

  const handleDeleteCue = (cueId: string) => {
    onChangeCues(cues.filter((c) => c.id !== cueId));
    if (selectedCueId === cueId) setSelectedCueId(null);
  };

  const handleUpdateWord = (
    cueId: string,
    wordId: string,
    patch: Partial<ProSubtitleWord>
  ) => {
    onChangeCues(
      cues.map((c) => {
        if (c.id !== cueId) return c;
        return {
          ...c,
          words: c.words.map((w) => (w.id === wordId ? { ...w, ...patch } : w)),
        };
      })
    );
  };

  const handleSaveCustomStyle = () => {
    const label = customStyleName.trim() || `Styl ${customStyles.length + 1}`;
    const updated = saveCustomSubtitleStyle(label, config);
    setCustomStyles(updated);
    setCustomStyleName('');
    notify(isPl ? `Zapisano styl „${label}”.` : `Saved style "${label}".`, 'success');
  };

  const handleDeleteCustomStyle = (id: string) => {
    setCustomStyles(deleteCustomSubtitleStyle(id));
  };

  const tabItems: Array<{ id: SubTabId; label: string; icon: React.ReactNode }> = [
    { id: 'ai', label: isPl ? 'AI & Napisy' : 'AI & Cues', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'styles', label: isPl ? 'Style (33)' : 'Styles (33)', icon: <Palette className="w-3.5 h-3.5" /> },
    { id: 'text', label: isPl ? 'Tekst' : 'Style', icon: <Type className="w-3.5 h-3.5" /> },
    { id: 'anim', label: isPl ? 'Animacje' : 'Motion', icon: <Wand2 className="w-3.5 h-3.5" /> },
    { id: 'export', label: isPl ? 'Eksport' : 'Export', icon: <Download className="w-3.5 h-3.5" /> },
  ];

  const activeWordEditObj = useMemo(() => {
    if (!editingWord) return null;
    const cue = cues.find((c) => c.id === editingWord.cueId);
    const word = cue?.words.find((w) => w.id === editingWord.wordId);
    return cue && word ? { cue, word } : null;
  }, [editingWord, cues]);

  const animPreviewMotion = computeSubtitleAnimMotion(
    config.animationId,
    animTick,
    Math.max(0, 2.4 - animTick),
    config.animDuration,
    config.animIntensity,
    config.animSpeed
  );

  return (
    <div className="space-y-3 text-white min-w-0">
      {/* Header + Undo/Redo */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#20D6C7] shrink-0" />
            <span className="truncate">{isPl ? 'Napisy AI Pro' : 'Pro AI Subtitles'}</span>
            {(detectedLang || sortedCues.length > 0) && (
              <span className="px-1.5 py-0.5 rounded-md bg-[#8B5CF6]/20 text-[10px] font-mono-tabular uppercase text-[#C4B5FD] shrink-0">
                {activeLangMeta.code}
                {activeTrackIsRtl ? ' · RTL' : ''}
              </span>
            )}
          </h4>
          <p className="text-[11px] text-[#A1A1AA] truncate">
            {sortedCues.length}{' '}
            {isPl
              ? `segmentów · 50 języków (${availableTrackCodes.length} got.) · 33 style`
              : `cues · 50 langs (${availableTrackCodes.length} ready) · 33 styles`}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onUndo && (
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              aria-label={isPl ? 'Cofnij' : 'Undo'}
              className="w-9 h-9 rounded-[10px] border border-[#292936] bg-[#1B1B26] text-[#A1A1AA] hover:text-white disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
          )}
          {onRedo && (
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              aria-label={isPl ? 'Ponów' : 'Redo'}
              className="w-9 h-9 rounded-[10px] border border-[#292936] bg-[#1B1B26] text-[#A1A1AA] hover:text-white disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {tabItems.map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[38px] px-3 rounded-[11px] text-[11px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 border cursor-pointer transition-colors shrink-0 ${
                active
                  ? 'bg-[#8B5CF6] border-transparent text-white shadow-sm shadow-[#8B5CF6]/35'
                  : 'bg-[#1B1B26] border-[#292936] text-[#A1A1AA] hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: AI & CUES */}
      {subTab === 'ai' && (
        <div className="space-y-3">
          {/* AI Generation Card */}
          <div className="p-3 rounded-[16px] bg-[#1B1B26] border border-[#292936] space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-[10px] text-[#A1A1AA] font-semibold uppercase tracking-wide">
                <span className="flex items-center gap-1">
                  <Globe className="w-3 h-3 text-[#20D6C7]" />
                  {isPl ? 'Język mowy' : 'Spoken language'}
                </span>
                <select
                  value={sourceLang}
                  onChange={(e) => setSourceLang(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-[10px] bg-[#09090D] border border-[#292936] text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                >
                  {LANGUAGE_OPTIONS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {isPl ? l.labelPl : l.labelEn}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-[10px] text-[#A1A1AA] font-semibold uppercase tracking-wide">
                <span className="flex items-center gap-1">
                  <Users className="w-3 h-3 text-[#8B5CF6]" />
                  {isPl ? 'Mówcy' : 'Speakers'}
                </span>
                <button
                  type="button"
                  onClick={() => setDetectSpeakers((v) => !v)}
                  className={`w-full h-9 px-2.5 rounded-[10px] border text-xs font-semibold cursor-pointer inline-flex items-center justify-between ${
                    detectSpeakers
                      ? 'bg-[#8B5CF6]/15 border-[#8B5CF6]/60 text-white'
                      : 'bg-[#09090D] border-[#292936] text-[#A1A1AA]'
                  }`}
                >
                  <span>{detectSpeakers ? (isPl ? 'Wykrywaj' : 'Detect') : isPl ? 'Wył.' : 'Off'}</span>
                  {detectSpeakers && <Check className="w-3.5 h-3.5 text-[#20D6C7]" />}
                </button>
              </label>
            </div>

            {/* Display Mode */}
            <div className="grid grid-cols-2 gap-1.5">
              {DISPLAY_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSwitchMode(m.id)}
                  className={`min-h-[36px] px-2 rounded-[10px] border text-[11px] font-semibold cursor-pointer transition-colors ${
                    config.displayMode === m.id
                      ? 'bg-[#20D6C7]/15 border-[#20D6C7] text-[#20D6C7]'
                      : 'bg-[#09090D] border-[#292936] text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {isPl ? m.labelPl : m.labelEn}
                </button>
              ))}
            </div>

            {/* Action Buttons */}
            <button
              type="button"
              disabled={transcribeBusy}
              onClick={() => void handleTranscribeFromMedia()}
              className="w-full min-h-[42px] px-3 rounded-[12px] bg-gradient-to-r from-[#8B5CF6] to-[#20D6C7] text-[#09090D] font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
            >
              {transcribeBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>
                {transcribeBusy
                  ? isPl
                    ? 'Transkrybuję mowę AI...'
                    : 'Transcribing speech...'
                  : isPl
                  ? 'Wygeneruj napisy AI z filmu'
                  : 'Generate AI captions from clip'}
              </span>
            </button>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={transcribeBusy}
                onClick={() => audioInputRef.current?.click()}
                className="min-h-[36px] px-2 rounded-[10px] border border-[#292936] bg-[#09090D] hover:border-[#8B5CF6] text-[10px] font-semibold text-white inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Upload className="w-3 h-3 text-[#20D6C7]" />
                <span>{isPl ? 'Plik audio' : 'Audio file'}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleDictation}
                className={`min-h-[36px] px-2 rounded-[10px] border text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${
                  isDictating
                    ? 'bg-[#EF4444]/20 border-[#EF4444] text-rose-200'
                    : 'border-[#292936] bg-[#09090D] hover:border-[#8B5CF6] text-white'
                }`}
              >
                {isDictating ? (
                  <MicOff className="w-3 h-3 text-[#EF4444]" />
                ) : (
                  <Mic className="w-3 h-3 text-[#8B5CF6]" />
                )}
                <span>{isDictating ? (isPl ? 'Stop' : 'Stop') : isPl ? 'Dyktuj' : 'Dictate'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPasteBox((v) => !v)}
                className="min-h-[36px] px-2 rounded-[10px] border border-[#292936] bg-[#09090D] hover:border-[#8B5CF6] text-[10px] font-semibold text-white inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Layers className="w-3 h-3 text-[#A1A1AA]" />
                <span>{isPl ? 'Wklej tekst' : 'Paste text'}</span>
              </button>
            </div>
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*,video/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void handleTranscribeFromMedia(file);
              }}
            />

            {showPasteBox && (
              <div className="space-y-1.5 pt-1 border-t border-[#292936]">
                <textarea
                  value={pasteDraft}
                  onChange={(e) => setPasteDraft(e.target.value)}
                  placeholder={
                    isPl
                      ? 'Wklej transkrypcję, a AI podzieli ją na napisy ze znacznikami czasu...'
                      : 'Paste transcript for AI timestamped segmentation...'
                  }
                  className="w-full min-h-[72px] p-2.5 rounded-[10px] bg-[#09090D] border border-[#292936] text-xs text-white focus:outline-none focus:border-[#20D6C7]"
                />
                <button
                  type="button"
                  disabled={!pasteDraft.trim() || transcribeBusy}
                  onClick={() => void handleSegmentRawText()}
                  className="w-full h-9 rounded-[10px] bg-[#20D6C7] text-[#09090D] text-xs font-bold cursor-pointer disabled:opacity-45"
                >
                  {isPl ? 'Podziel przez AI' : 'Segment with AI'}
                </button>
              </div>
            )}
          </div>

          {/* 50-Language Instant Switcher & Synchronized Transcript Bar */}
          <div className="p-2.5 rounded-[14px] bg-[#1B1B26] border border-[#292936] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[#A1A1AA] flex items-center gap-1">
                <Languages className="w-3.5 h-3.5 text-[#20D6C7]" />
                {isPl ? 'Języki napisów (50) & Synchronizacja' : 'Subtitle languages (50) & Sync'}
              </span>
              <button
                type="button"
                onClick={() => setAutoSyncAppLang((v) => !v)}
                className={`h-6 px-2 rounded-full text-[9px] font-bold border cursor-pointer transition-colors ${
                  autoSyncAppLang
                    ? 'bg-[#20D6C7]/15 border-[#20D6C7]/60 text-[#20D6C7]'
                    : 'bg-[#09090D] border-[#292936] text-[#A1A1AA]'
                }`}
              >
                {autoSyncAppLang
                  ? isPl
                    ? 'Sync z aplikacją: WŁ.'
                    : 'App sync: ON'
                  : isPl
                  ? 'Sync z aplikacją: WYŁ.'
                  : 'App sync: OFF'}
              </button>
            </div>

            {/* Instant 0ms switching chips for all cached tracks */}
            {availableTrackCodes.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {availableTrackCodes.map((code) => {
                  const meta = getSubtitleLanguageMeta(code);
                  const active = code === activeTrackLang;
                  const isOrigin = code === originLang;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => void handleSwitchOrTranslateLanguage(code)}
                      className={`h-7 px-2.5 rounded-full border text-[10px] font-bold whitespace-nowrap inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors ${
                        active
                          ? 'bg-[#8B5CF6] border-transparent text-white shadow-sm shadow-[#8B5CF6]/40'
                          : 'bg-[#09090D] border-[#292936] text-[#D4D4D8] hover:border-[#20D6C7]'
                      }`}
                    >
                      <span className="uppercase">{code}</span>
                      <span className="font-medium opacity-85">{meta.nativeName}</span>
                      {isOrigin && (
                        <span className="text-[8px] px-1 rounded bg-white/15 uppercase">
                          {isPl ? 'oryg' : 'orig'}
                        </span>
                      )}
                      {meta.rtl && (
                        <span className="text-[8px] px-1 rounded bg-[#20D6C7]/20 text-[#20D6C7]">
                          RTL
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowLangPicker((v) => !v)}
                className="flex-1 h-8 px-2.5 rounded-[9px] bg-[#09090D] border border-[#292936] hover:border-[#8B5CF6] text-[11px] font-semibold text-white inline-flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Globe className="w-3.5 h-3.5 text-[#20D6C7] shrink-0" />
                  <span className="truncate">
                    {activeLangMeta.nativeName} ({activeLangMeta.code.toUpperCase()})
                  </span>
                </span>
                <span className="text-[10px] text-[#A1A1AA] shrink-0">
                  {showLangPicker ? '▲' : isPl ? 'Wybierz z 50 ▼' : 'Pick from 50 ▼'}
                </span>
              </button>

              {availableTrackCodes.length > 1 && (
                <button
                  type="button"
                  onClick={handleSyncAllTracksTiming}
                  title={
                    isPl
                      ? 'Zsynchronizuj czasy wszystkich ścieżek językowych z aktywną transkrypcją'
                      : 'Sync timestamps of all language tracks to active transcript'
                  }
                  className="h-8 px-2.5 rounded-[9px] bg-[#09090D] border border-[#292936] hover:border-[#20D6C7] text-[10px] font-semibold text-[#20D6C7] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{isPl ? 'Sync czasów' : 'Sync'}</span>
                </button>
              )}
            </div>

            {showLangPicker && (
              <div className="p-2 rounded-[11px] bg-[#09090D] border border-[#292936] space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#A1A1AA] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={langSearch}
                    onChange={(e) => setLangSearch(e.target.value)}
                    placeholder={
                      isPl
                        ? 'Szukaj języka (np. Polski, English, العربية, ka)...'
                        : 'Search 50 languages (e.g. Polish, Arabic, ja)...'
                    }
                    className="w-full h-8 pl-8 pr-2.5 rounded-[8px] bg-[#14141C] border border-[#292936] text-[11px] text-white focus:outline-none focus:border-[#20D6C7]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1 max-h-[190px] overflow-y-auto pr-0.5">
                  {filteredLanguageMetas.map((meta) => {
                    const cached = Boolean(languageTracks[meta.code]?.length);
                    const active = meta.code === activeTrackLang;
                    const busy = syncBusyLang === meta.code;
                    return (
                      <button
                        key={meta.code}
                        type="button"
                        disabled={syncBusyLang !== null}
                        onClick={() => void handleSwitchOrTranslateLanguage(meta.code)}
                        className={`min-h-[34px] px-2 py-1 rounded-[8px] border text-left text-[10px] inline-flex items-center justify-between gap-1 cursor-pointer transition-colors disabled:opacity-55 ${
                          active
                            ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                            : cached
                            ? 'bg-[#20D6C7]/10 border-[#20D6C7]/45 text-white'
                            : 'bg-[#14141C] border-[#292936] text-[#D4D4D8] hover:border-[#8B5CF6]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{meta.nativeName}</div>
                          <div className="text-[9px] text-[#A1A1AA] truncate">
                            {meta.code.toUpperCase()} · {meta.englishName}
                          </div>
                        </div>
                        {busy ? (
                          <Loader2 className="w-3 h-3 animate-spin text-[#20D6C7] shrink-0" />
                        ) : cached ? (
                          <Check className="w-3 h-3 text-[#20D6C7] shrink-0" />
                        ) : !isPremium && sortedCues.length > 0 ? (
                          <Crown className="w-3 h-3 text-[#F5C451] shrink-0" />
                        ) : meta.rtl ? (
                          <span className="text-[8px] text-[#20D6C7] shrink-0">RTL</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* AI Assistant Enhancement Bar */}
          {sortedCues.length > 0 && (
            <div className="p-2.5 rounded-[14px] bg-[#1B1B26] border border-[#292936] space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#A1A1AA] flex items-center gap-1">
                <Wand2 className="w-3 h-3 text-[#20D6C7]" />
                {isPl ? 'Asystent AI napisów' : 'AI Caption Assistant'}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'proofread', pl: 'Popraw błędy', en: 'Proofread' },
                    { id: 'remove-fillers', pl: 'Bez eee/yy', en: 'No fillers' },
                    { id: 'shorten', pl: 'Skróć (Reels)', en: 'Shorten' },
                  ] as const
                ).map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    disabled={enhanceBusy !== null}
                    onClick={() => void handleEnhance(act.id)}
                    className="min-h-[34px] px-2 rounded-[9px] bg-[#09090D] border border-[#292936] hover:border-[#20D6C7] text-[10px] font-semibold text-white cursor-pointer disabled:opacity-45 inline-flex items-center justify-center gap-1"
                  >
                    {enhanceBusy === act.id && <Loader2 className="w-3 h-3 animate-spin" />}
                    <span>{isPl ? act.pl : act.en}</span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={translateTarget}
                  onChange={(e) => setTranslateTarget(normalizeSubtitleLangCode(e.target.value))}
                  className="flex-1 h-8 px-2 rounded-[9px] bg-[#09090D] border border-[#292936] text-[11px] text-white"
                >
                  {LANGUAGE_OPTIONS.filter((l) => l.id !== 'auto').map((l) => (
                    <option key={l.id} value={l.id}>
                      {isPl ? l.labelPl : l.labelEn}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={enhanceBusy !== null}
                  onClick={() => void handleSwitchOrTranslateLanguage(translateTarget)}
                  className="h-8 px-3 rounded-[9px] bg-[#8B5CF6] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                >
                  {enhanceBusy === 'translate' ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : !isPremium && !languageTracks[translateTarget]?.length ? (
                    <Crown className="w-3 h-3 text-[#F5C451]" />
                  ) : (
                    <Languages className="w-3 h-3" />
                  )}
                  <span>
                    {languageTracks[translateTarget]?.length
                      ? isPl
                        ? 'Przełącz'
                        : 'Switch'
                      : isPl
                      ? 'Tłumacz'
                      : 'Translate'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Emotion Style Suggestion & Speech-Pace Matching (Always Accept / Reject) */}
          {sortedCues.length > 0 && (
            <div className="p-3 rounded-[14px] bg-[#14161C] border border-[#262A36] space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEmotionProposal(detectEmotionStyleSuggestion(sortedCues))}
                  className="flex-1 min-h-[34px] px-2.5 rounded-[9px] bg-[#0D0E12] border border-[#262A36] hover:border-[#8B5CF6] text-[10px] font-semibold text-white cursor-pointer"
                >
                  {isPl ? 'Wykryj emocje i zasugeruj styl' : 'Detect emotion & suggest style'}
                </button>
                <button
                  type="button"
                  onClick={() => setPaceProposalOpen((v) => !v)}
                  className="min-h-[34px] px-2.5 rounded-[9px] bg-[#0D0E12] border border-[#262A36] hover:border-[#20D6C7] text-[10px] font-semibold text-[#20D6C7] cursor-pointer"
                >
                  {isPl ? 'Tempo mowy' : 'Speech pace'} ({measureSpeechPaceWps(sortedCues)}/s)
                </button>
              </div>

              {emotionProposal && (
                <div className="p-2.5 rounded-[10px] bg-[#8B5CF6]/10 border border-[#8B5CF6]/45 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-white">
                      {isPl ? emotionProposal.labelPl : emotionProposal.labelEn}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-[#A78BFA]">
                      {emotionProposal.confidence}%
                    </span>
                  </div>
                  <p className="text-[11px] text-[#C7CDD8]">
                    {isPl ? emotionProposal.reasonPl : emotionProposal.reasonEn}{' '}
                    <strong className="text-white">({emotionProposal.suggestedStyleName})</strong>
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const preset = PRO_SUBTITLE_STYLES.find(
                          (s) => s.id === emotionProposal.suggestedStyleId
                        );
                        if (preset) onChangeConfig(applySubtitleStylePreset(config, preset.id));
                        setEmotionProposal(null);
                        notify(
                          isPl
                            ? `Zaakceptowano styl „${emotionProposal.suggestedStyleName}”.`
                            : `Applied style "${emotionProposal.suggestedStyleName}".`,
                          'success'
                        );
                      }}
                      className="h-7 px-2.5 rounded-lg bg-[#8B5CF6] text-white text-[10px] font-semibold cursor-pointer"
                    >
                      {isPl ? 'Akceptuj styl' : 'Accept style'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmotionProposal(null)}
                      className="h-7 px-2.5 rounded-lg bg-[#0D0E12] border border-[#262A36] text-[#9AA2B2] hover:text-white text-[10px] cursor-pointer"
                    >
                      {isPl ? 'Odrzuć' : 'Reject'}
                    </button>
                  </div>
                </div>
              )}

              {paceProposalOpen && (
                <div className="p-2.5 rounded-[10px] bg-[#0D0E12] border border-[#262A36] space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[10px] text-[#9AA2B2]">
                    <span>{isPl ? 'Dopasuj tempo napisów:' : 'Match caption pace:'}</span>
                    <span className="font-mono-tabular text-[#20D6C7]">{paceTarget.toFixed(1)}×</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {([
                      { v: 0.8, l: isPl ? 'Wolniej' : 'Slower' },
                      { v: 1.0, l: isPl ? 'Naturalne' : 'Natural' },
                      { v: 1.2, l: isPl ? 'Szybciej' : 'Faster' },
                      { v: 1.4, l: 'Ultra' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.v}
                        type="button"
                        onClick={() => setPaceTarget(opt.v)}
                        className={`h-7 rounded text-[10px] font-semibold cursor-pointer border ${
                          paceTarget === opt.v
                            ? 'bg-[#20D6C7]/20 border-[#20D6C7] text-[#20D6C7]'
                            : 'bg-[#14161C] border-[#262A36] text-[#9AA2B2]'
                        }`}
                      >
                        {opt.l}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeCues(retimeCuesToSpeechPace(sortedCues, paceTarget, totalDuration));
                        setPaceProposalOpen(false);
                        notify(
                          isPl
                            ? `Dopasowano napisy do tempa ${paceTarget.toFixed(1)}×.`
                            : `Matched captions to ${paceTarget.toFixed(1)}× pace.`,
                          'success'
                        );
                      }}
                      className="h-7 px-2.5 rounded-lg bg-[#20D6C7] text-[#09090D] text-[10px] font-bold cursor-pointer"
                    >
                      {isPl ? 'Akceptuj dopasowanie' : 'Accept retiming'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaceProposalOpen(false)}
                      className="h-7 px-2.5 rounded-lg bg-[#14161C] border border-[#262A36] text-[#9AA2B2] hover:text-white text-[10px] cursor-pointer"
                    >
                      {isPl ? 'Odrzuć' : 'Reject'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Per-word quick editor */}
          {activeWordEditObj && (
            <div className="p-2.5 rounded-[14px] bg-[#8B5CF6]/12 border border-[#8B5CF6]/45 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-white truncate">
                  {isPl ? 'Styl słowa:' : 'Word style:'}{' '}
                  <span className="text-[#20D6C7]">„{activeWordEditObj.word.text}”</span>
                </span>
                <button
                  type="button"
                  onClick={() => setEditingWord(null)}
                  className="text-[10px] text-[#A1A1AA] hover:text-white cursor-pointer"
                >
                  {isPl ? 'Gotowe' : 'Done'}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateWord(activeWordEditObj.cue.id, activeWordEditObj.word.id, {
                      highlight: !activeWordEditObj.word.highlight,
                    })
                  }
                  className={`h-8 px-2.5 rounded-[8px] border text-[11px] font-semibold cursor-pointer ${
                    activeWordEditObj.word.highlight
                      ? 'bg-[#20D6C7] text-[#09090D] border-transparent'
                      : 'bg-[#09090D] border-[#292936] text-white'
                  }`}
                >
                  {isPl ? 'Podświetl' : 'Highlight'}
                </button>
                {(
                  [
                    { key: 'bold', icon: <Bold className="w-3.5 h-3.5" /> },
                    { key: 'italic', icon: <Italic className="w-3.5 h-3.5" /> },
                    { key: 'underline', icon: <Underline className="w-3.5 h-3.5" /> },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      handleUpdateWord(activeWordEditObj.cue.id, activeWordEditObj.word.id, {
                        [item.key]: !activeWordEditObj.word[item.key],
                      })
                    }
                    className={`w-8 h-8 rounded-[8px] border inline-flex items-center justify-center cursor-pointer ${
                      activeWordEditObj.word[item.key]
                        ? 'bg-[#8B5CF6] text-white border-transparent'
                        : 'bg-[#09090D] border-[#292936] text-[#A1A1AA]'
                    }`}
                  >
                    {item.icon}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateWord(activeWordEditObj.cue.id, activeWordEditObj.word.id, {
                      customColor: undefined,
                      customBg: undefined,
                      highlight: false,
                      bold: false,
                      italic: false,
                      underline: false,
                    })
                  }
                  className="h-8 px-2 rounded-[8px] border border-[#292936] bg-[#09090D] text-[10px] text-[#A1A1AA] hover:text-white cursor-pointer"
                >
                  Reset
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_SWATCHES.slice(0, 8).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      handleUpdateWord(activeWordEditObj.cue.id, activeWordEditObj.word.id, {
                        customColor: hex,
                      })
                    }
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-full border cursor-pointer ${
                      activeWordEditObj.word.customColor === hex
                        ? 'border-white scale-110'
                        : 'border-white/25'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Cue List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#A1A1AA]">
                {isPl ? 'Segmenty napisów' : 'Caption cues'} ({sortedCues.length})
              </span>
              <button
                type="button"
                onClick={handleAddCue}
                className="h-8 px-2.5 rounded-[9px] bg-[#1B1B26] border border-[#292936] hover:border-[#20D6C7] text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#20D6C7]" />
                {isPl ? 'Dodaj' : 'Add'}
              </button>
            </div>

            {sortedCues.length === 0 ? (
              <div className="p-4 rounded-[14px] border border-dashed border-[#292936] bg-[#09090D]/60 text-center space-y-1">
                <p className="text-xs font-semibold text-white">
                  {isPl ? 'Brak napisów' : 'No captions yet'}
                </p>
                <p className="text-[11px] text-[#A1A1AA]">
                  {isPl
                    ? 'Kliknij „Wygeneruj napisy AI z filmu”, podyktuj głosowo lub dodaj segment ręcznie.'
                    : 'Generate AI captions from your video, dictate, or add a cue manually.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-0.5">
                {sortedCues.map((cue, idx) => {
                  const isActive =
                    currentTime >= cue.startTime && currentTime <= cue.endTime;
                  return (
                    <div
                      key={cue.id}
                      className={`p-2.5 rounded-[14px] border space-y-2 transition-colors ${
                        isActive || selectedCueId === cue.id
                          ? 'bg-[#1B1B26] border-[#20D6C7]/70'
                          : 'bg-[#14141C] border-[#292936]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCueId(cue.id);
                              onSeek(cue.startTime);
                            }}
                            className="h-7 px-2 rounded-[8px] bg-[#09090D] border border-[#292936] text-[10px] font-mono-tabular text-[#20D6C7] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Play className="w-2.5 h-2.5" />
                            {formatStudioTime(cue.startTime)}
                          </button>
                          <input
                            type="number"
                            step={0.1}
                            min={0}
                            value={cue.startTime}
                            onChange={(e) =>
                              handleUpdateCueTime(cue.id, 'startTime', Number(e.target.value) || 0)
                            }
                            aria-label="start"
                            className="w-14 h-7 px-1.5 rounded-[7px] bg-[#09090D] border border-[#292936] text-[10px] font-mono-tabular text-white"
                          />
                          <span className="text-[10px] text-[#A1A1AA]">–</span>
                          <input
                            type="number"
                            step={0.1}
                            min={0.3}
                            value={cue.endTime}
                            onChange={(e) =>
                              handleUpdateCueTime(cue.id, 'endTime', Number(e.target.value) || 0.5)
                            }
                            aria-label="end"
                            className="w-14 h-7 px-1.5 rounded-[7px] bg-[#09090D] border border-[#292936] text-[10px] font-mono-tabular text-white"
                          />
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title={isPl ? 'Podziel napis' : 'Split cue'}
                            onClick={() => handleSplitCue(cue)}
                            className="w-7 h-7 rounded-[7px] bg-[#09090D] border border-[#292936] text-[#A1A1AA] hover:text-white inline-flex items-center justify-center cursor-pointer"
                          >
                            <Scissors className="w-3 h-3" />
                          </button>
                          {idx < sortedCues.length - 1 && (
                            <button
                              type="button"
                              title={isPl ? 'Połącz z następnym' : 'Merge with next'}
                              onClick={() => handleMergeWithNext(idx)}
                              className="w-7 h-7 rounded-[7px] bg-[#09090D] border border-[#292936] text-[#A1A1AA] hover:text-white inline-flex items-center justify-center cursor-pointer"
                            >
                              <Merge className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            title={isPl ? 'Styl tego fragmentu' : 'Fragment style'}
                            onClick={() => setStyleCueId((prev) => (prev === cue.id ? null : cue.id))}
                            className={`h-7 px-1.5 rounded-[7px] border text-[9px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              styleCueId === cue.id || cue.styleOverride
                                ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-[#C4B5FD]'
                                : 'bg-[#09090D] border-[#292936] text-[#A1A1AA] hover:text-white'
                            }`}
                          >
                            <Palette className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title={isPl ? 'Usuń' : 'Delete'}
                            onClick={() => handleDeleteCue(cue.id)}
                            className="w-7 h-7 rounded-[7px] bg-[#09090D] border border-[#292936] text-rose-400 hover:bg-rose-500/15 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {styleCueId === cue.id && (
                        <div className="p-2 rounded-[9px] bg-[#09090D] border border-[#8B5CF6]/45 space-y-1.5">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-semibold text-[#C4B5FD]">
                              {isPl ? 'Styl tylko dla tego fragmentu' : 'Style for this cue only'}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onChangeCues(
                                  cues.map((c) =>
                                    c.id === cue.id ? { ...c, styleOverride: undefined } : c
                                  )
                                )
                              }
                              className="text-[#9AA2B2] hover:text-white cursor-pointer"
                            >
                              Reset
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {COLOR_SWATCHES.slice(0, 7).map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() =>
                                  onChangeCues(
                                    cues.map((c) =>
                                      c.id === cue.id
                                        ? { ...c, styleOverride: { ...c.styleOverride, textColor: hex } }
                                        : c
                                    )
                                  )
                                }
                                style={{ backgroundColor: hex }}
                                className={`w-5 h-5 rounded-full border cursor-pointer ${
                                  cue.styleOverride?.textColor === hex ? 'border-white scale-110' : 'border-white/20'
                                }`}
                              />
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                onChangeCues(
                                  cues.map((c) =>
                                    c.id === cue.id
                                      ? { ...c, styleOverride: { ...c.styleOverride, bold: !(c.styleOverride?.bold ?? config.bold) } }
                                      : c
                                  )
                                )
                              }
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                                cue.styleOverride?.bold ? 'bg-[#8B5CF6] text-white border-transparent' : 'border-[#292936] text-[#9AA2B2]'
                              }`}
                            >
                              B
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onChangeCues(
                                  cues.map((c) =>
                                    c.id === cue.id
                                      ? { ...c, styleOverride: { ...c.styleOverride, uppercase: !(c.styleOverride?.uppercase ?? config.uppercase) } }
                                      : c
                                  )
                                )
                              }
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                                cue.styleOverride?.uppercase ? 'bg-[#8B5CF6] text-white border-transparent' : 'border-[#292936] text-[#9AA2B2]'
                              }`}
                            >
                              AA
                            </button>
                          </div>
                        </div>
                      )}

                      {config.showSpeakers && (
                        <input
                          type="text"
                          value={cue.speaker || ''}
                          onChange={(e) => handleUpdateCueSpeaker(cue.id, e.target.value)}
                          placeholder={isPl ? 'Mówca (np. Mówca 1)...' : 'Speaker (e.g. Speaker 1)...'}
                          className="w-full h-7 px-2 rounded-[7px] bg-[#09090D] border border-[#292936] text-[10px] text-[#C4B5FD] focus:outline-none focus:border-[#8B5CF6]"
                        />
                      )}

                      <textarea
                        dir={isRtlSubtitleLanguage(cue.language || activeTrackLang) ? 'rtl' : 'ltr'}
                        value={cue.text}
                        onChange={(e) => handleUpdateCueText(cue.id, e.target.value)}
                        rows={2}
                        className="w-full px-2.5 py-1.5 rounded-[9px] bg-[#09090D] border border-[#292936] text-xs text-white focus:outline-none focus:border-[#20D6C7]"
                      />

                      {/* Clickable word chips for per-word styling */}
                      <div
                        dir={isRtlSubtitleLanguage(cue.language || activeTrackLang) ? 'rtl' : 'ltr'}
                        className="flex flex-wrap gap-1"
                      >
                        {cue.words.map((w) => {
                          const wordSelected =
                            editingWord?.cueId === cue.id && editingWord?.wordId === w.id;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() =>
                                setEditingWord(
                                  wordSelected ? null : { cueId: cue.id, wordId: w.id }
                                )
                              }
                              style={{
                                color: w.customColor || (w.highlight ? config.highlightColor : undefined),
                              }}
                              className={`px-1.5 py-0.5 rounded-md text-[10px] border cursor-pointer transition-colors ${
                                wordSelected
                                  ? 'bg-[#8B5CF6]/30 border-[#8B5CF6]'
                                  : w.highlight
                                  ? 'bg-[#20D6C7]/15 border-[#20D6C7]/45'
                                  : 'bg-[#09090D] border-[#292936] text-[#D4D4D8]'
                              } ${w.bold ? 'font-bold' : ''} ${w.italic ? 'italic' : ''} ${
                                w.underline ? 'underline' : ''
                              }`}
                            >
                              {w.text}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: 33 STYLES IN 11 CATEGORIES */}
      {subTab === 'styles' && (
        <div className="space-y-3">
          {/* Categories */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setStyleCat('all')}
              className={`h-8 px-2.5 rounded-[9px] text-[11px] font-semibold whitespace-nowrap border cursor-pointer shrink-0 ${
                styleCat === 'all'
                  ? 'bg-[#20D6C7] text-[#09090D] border-transparent'
                  : 'bg-[#1B1B26] border-[#292936] text-[#A1A1AA]'
              }`}
            >
              {isPl ? 'Wszystkie (33)' : 'All (33)'}
            </button>
            {SUBTITLE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setStyleCat(cat.id)}
                className={`h-8 px-2.5 rounded-[9px] text-[11px] font-semibold whitespace-nowrap border cursor-pointer shrink-0 ${
                  styleCat === cat.id
                    ? 'bg-[#8B5CF6] text-white border-transparent'
                    : 'bg-[#1B1B26] border-[#292936] text-[#A1A1AA] hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Preset Grid */}
          <div className="grid grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-0.5">
            {filteredStyles.map((preset) => {
              const active = config.styleId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeConfig(applySubtitleStylePreset(config, preset.id))}
                  className={`p-2 rounded-[14px] border text-left cursor-pointer transition-all space-y-1.5 ${
                    active
                      ? 'bg-[#1B1B26] border-[#20D6C7] shadow-sm shadow-[#20D6C7]/25'
                      : 'bg-[#14141C] border-[#292936] hover:border-[#8B5CF6]/70'
                  }`}
                >
                  <div className="h-14 rounded-[10px] bg-gradient-to-br from-[#272738] to-[#09090D] flex items-center justify-center px-2 overflow-hidden">
                    <span
                      style={{
                        fontFamily: resolveFontCssFamily(preset.fontFamily),
                        fontWeight: preset.bold ? 800 : 500,
                        fontStyle: preset.italic ? 'italic' : 'normal',
                        textTransform: preset.uppercase ? 'uppercase' : 'none',
                        color: preset.textColor,
                        backgroundColor:
                          preset.bgOpacity > 0
                            ? `${preset.bgColor}${Math.round(preset.bgOpacity * 255)
                                .toString(16)
                                .padStart(2, '0')}`
                            : 'transparent',
                        borderRadius: `${Math.min(10, preset.bgRadius)}px`,
                        padding: '3px 7px',
                        textShadow: `0 0 ${Math.min(12, preset.shadowBlur)}px ${preset.shadowColor}`,
                        letterSpacing: `${preset.letterSpacing}px`,
                      }}
                      className="text-[11px] leading-tight text-center truncate max-w-full"
                    >
                      <span>{isPl ? 'Twoje ' : 'Your '}</span>
                      <span style={{ color: preset.highlightColor }}>
                        {isPl ? 'SŁOWO' : 'WORD'}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-white truncate">
                      {preset.name}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 text-[#20D6C7] shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Save Custom Style */}
          <div className="p-2.5 rounded-[14px] bg-[#1B1B26] border border-[#292936] space-y-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[#A1A1AA]">
              {isPl ? 'Własne zapisane style' : 'Saved custom styles'}
            </span>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={customStyleName}
                onChange={(e) => setCustomStyleName(e.target.value)}
                placeholder={isPl ? 'Nazwa stylu...' : 'Style name...'}
                className="flex-1 h-9 px-2.5 rounded-[10px] bg-[#09090D] border border-[#292936] text-xs text-white"
              />
              <button
                type="button"
                onClick={handleSaveCustomStyle}
                className="h-9 px-3 rounded-[10px] bg-[#8B5CF6] text-white text-xs font-semibold cursor-pointer"
              >
                {isPl ? 'Zapisz' : 'Save'}
              </button>
            </div>
            {customStyles.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {customStyles.map((cs) => (
                  <div
                    key={cs.id}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-[9px] bg-[#09090D] border border-[#292936] text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => onChangeConfig({ ...config, ...cs.config })}
                      className="text-white hover:text-[#20D6C7] cursor-pointer"
                    >
                      {cs.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomStyle(cs.id)}
                      className="text-[#A1A1AA] hover:text-rose-400 cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: FULL TYPOGRAPHY & LAYOUT */}
      {subTab === 'text' && (
        <div className="space-y-3 max-h-[420px] overflow-y-auto pr-0.5">
          {/* Font & Format */}
          <div className="p-3 rounded-[14px] bg-[#1B1B26] border border-[#292936] space-y-2.5">
            <select
              value={config.fontFamily}
              onChange={(e) => updateConfig('fontFamily', e.target.value)}
              className="w-full h-9 px-2.5 rounded-[10px] bg-[#09090D] border border-[#292936] text-xs text-white"
            >
              {SUBTITLE_FONT_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-7 gap-1">
              <button
                type="button"
                onClick={() => updateConfig('bold', !config.bold)}
                className={`h-9 rounded-[9px] border inline-flex items-center justify-center cursor-pointer ${
                  config.bold ? 'bg-[#8B5CF6] text-white border-transparent' : 'bg-[#09090D] border-[#292936] text-[#A1A1AA]'
                }`}
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateConfig('italic', !config.italic)}
                className={`h-9 rounded-[9px] border inline-flex items-center justify-center cursor-pointer ${
                  config.italic ? 'bg-[#8B5CF6] text-white border-transparent' : 'bg-[#09090D] border-[#292936] text-[#A1A1AA]'
                }`}
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateConfig('underline', !config.underline)}
                className={`h-9 rounded-[9px] border inline-flex items-center justify-center cursor-pointer ${
                  config.underline ? 'bg-[#8B5CF6] text-white border-transparent' : 'bg-[#09090D] border-[#292936] text-[#A1A1AA]'
                }`}
              >
                <Underline className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateConfig('uppercase', !config.uppercase)}
                className={`h-9 rounded-[9px] border text-[11px] font-bold cursor-pointer ${
                  config.uppercase ? 'bg-[#8B5CF6] text-white border-transparent' : 'bg-[#09090D] border-[#292936] text-[#A1A1AA]'
                }`}
              >
                AA
              </button>
              {(
                [
                  { id: 'left', icon: <AlignLeft className="w-3.5 h-3.5" /> },
                  { id: 'center', icon: <AlignCenter className="w-3.5 h-3.5" /> },
                  { id: 'right', icon: <AlignRight className="w-3.5 h-3.5" /> },
                ] as const
              ).map((al) => (
                <button
                  key={al.id}
                  type="button"
                  onClick={() => updateConfig('textAlign', al.id)}
                  className={`h-9 rounded-[9px] border inline-flex items-center justify-center cursor-pointer ${
                    config.textAlign === al.id
                      ? 'bg-[#20D6C7] text-[#09090D] border-transparent'
                      : 'bg-[#09090D] border-[#292936] text-[#A1A1AA]'
                  }`}
                >
                  {al.icon}
                </button>
              ))}
            </div>
          </div>

          {/* Colors */}
          <div className="p-3 rounded-[14px] bg-[#1B1B26] border border-[#292936] space-y-2.5">
            {(
              [
                { key: 'textColor', label: isPl ? 'Kolor tekstu' : 'Text color' },
                { key: 'highlightColor', label: isPl ? 'Kolor aktywnego słowa' : 'Highlight color' },
                { key: 'bgColor', label: isPl ? 'Kolor tła' : 'Background color' },
                { key: 'outlineColor', label: isPl ? 'Kolor obrysu' : 'Outline color' },
              ] as const
            ).map((row) => (
              <div key={row.key} className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
                  <span>{row.label}</span>
                  <span className="font-mono-tabular uppercase">{config[row.key]}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 items-center">
                  {COLOR_SWATCHES.slice(0, 9).map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateConfig(row.key, hex)}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-full border cursor-pointer ${
                        config[row.key].toLowerCase() === hex.toLowerCase()
                          ? 'border-white ring-2 ring-[#20D6C7]/70'
                          : 'border-white/20'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={config[row.key]}
                    onChange={(e) => updateConfig(row.key, e.target.value)}
                    className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Sliders */}
          <div className="p-3 rounded-[14px] bg-[#1B1B26] border border-[#292936] space-y-2.5">
            {(
              [
                { key: 'fontSize', label: isPl ? 'Rozmiar czcionki' : 'Font size', min: 12, max: 44, step: 1, suffix: 'px' },
                { key: 'activeWordScale', label: isPl ? 'Skala aktywnego słowa' : 'Active word scale', min: 1, max: 1.45, step: 0.02, suffix: '×' },
                { key: 'bgOpacity', label: isPl ? 'Przezroczystość tła' : 'Bg opacity', min: 0, max: 1, step: 0.05, suffix: '' },
                { key: 'bgRadius', label: isPl ? 'Zaokrąglenie tła' : 'Bg radius', min: 0, max: 24, step: 1, suffix: 'px' },
                { key: 'paddingX', label: isPl ? 'Margines poziomy' : 'Padding X', min: 0, max: 24, step: 1, suffix: 'px' },
                { key: 'paddingY', label: isPl ? 'Margines pionowy' : 'Padding Y', min: 0, max: 16, step: 1, suffix: 'px' },
                { key: 'outlineWidth', label: isPl ? 'Grubość obrysu' : 'Outline width', min: 0, max: 5, step: 0.2, suffix: 'px' },
                { key: 'shadowBlur', label: isPl ? 'Rozmycie cienia' : 'Shadow blur', min: 0, max: 28, step: 1, suffix: 'px' },
                { key: 'letterSpacing', label: isPl ? 'Odstęp liter' : 'Letter spacing', min: -1, max: 6, step: 0.2, suffix: 'px' },
                { key: 'lineHeight', label: isPl ? 'Interlinia' : 'Line height', min: 0.95, max: 1.8, step: 0.05, suffix: '' },
                { key: 'posX', label: isPl ? 'Pozycja X' : 'Position X', min: 12, max: 88, step: 1, suffix: '%' },
                { key: 'posY', label: isPl ? 'Pozycja Y' : 'Position Y', min: 14, max: 86, step: 1, suffix: '%' },
                { key: 'rotation', label: isPl ? 'Obrót' : 'Rotation', min: -25, max: 25, step: 1, suffix: '°' },
                { key: 'opacity', label: isPl ? 'Widoczność' : 'Opacity', min: 0.2, max: 1, step: 0.05, suffix: '' },
              ] as const
            ).map((sl) => (
              <label key={sl.key} className="block space-y-1">
                <div className="flex justify-between text-[11px] text-[#A1A1AA]">
                  <span>{sl.label}</span>
                  <span className="font-mono-tabular text-white">
                    {config[sl.key]}
                    {sl.suffix}
                  </span>
                </div>
                <input
                  type="range"
                  min={sl.min}
                  max={sl.max}
                  step={sl.step}
                  value={config[sl.key]}
                  onChange={(e) => updateConfig(sl.key, Number(e.target.value))}
                  className="w-full accent-[#20D6C7]"
                />
              </label>
            ))}
          </div>

          {/* Auto-formatting & Safe Zones */}
          <div className="p-3 rounded-[14px] bg-[#1B1B26] border border-[#292936] space-y-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[#A1A1AA]">
              {isPl ? 'Auto-formatowanie i bezpieczne strefy' : 'Auto-formatting & safe zones'}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-[10px] text-[#A1A1AA]">
                <span>{isPl ? 'Znaki / linia' : 'Chars / line'}: {config.maxCharsPerLine}</span>
                <input
                  type="range"
                  min={14}
                  max={44}
                  value={config.maxCharsPerLine}
                  onChange={(e) => updateConfig('maxCharsPerLine', Number(e.target.value))}
                  className="w-full accent-[#8B5CF6]"
                />
              </label>
              <label className="space-y-1 text-[10px] text-[#A1A1AA]">
                <span>{isPl ? 'Maks. linie' : 'Max lines'}: {config.maxLines}</span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  value={config.maxLines}
                  onChange={(e) => updateConfig('maxLines', Number(e.target.value))}
                  className="w-full accent-[#8B5CF6]"
                />
              </label>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(['none', 'tiktok', 'reels', 'shorts'] as SubtitleSafeMargin[]).map((sm) => (
                <button
                  key={sm}
                  type="button"
                  onClick={() => updateConfig('safeMargin', sm)}
                  className={`h-8 rounded-[8px] border text-[10px] font-semibold uppercase cursor-pointer ${
                    config.safeMargin === sm
                      ? 'bg-[#20D6C7] text-[#09090D] border-transparent'
                      : 'bg-[#09090D] border-[#292936] text-[#A1A1AA]'
                  }`}
                >
                  {sm === 'none' ? (isPl ? 'Brak' : 'None') : sm}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const nextAvoid = !config.avoidFaces;
                  onChangeConfig({
                    ...config,
                    avoidFaces: nextAvoid,
                    posY: nextAvoid && config.posY < 68 ? 78 : config.posY,
                  });
                }}
                className={`h-9 px-2 rounded-[9px] border text-[11px] font-semibold cursor-pointer ${
                  config.avoidFaces
                    ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white'
                    : 'bg-[#09090D] border-[#292936] text-[#A1A1AA]'
                }`}
              >
                {isPl ? 'Omijaj twarze' : 'Avoid faces'}
              </button>
              <button
                type="button"
                onClick={() => updateConfig('showSpeakers', !config.showSpeakers)}
                className={`h-9 px-2 rounded-[9px] border text-[11px] font-semibold cursor-pointer ${
                  config.showSpeakers
                    ? 'bg-[#20D6C7]/20 border-[#20D6C7] text-[#20D6C7]'
                    : 'bg-[#09090D] border-[#292936] text-[#A1A1AA]'
                }`}
              >
                {isPl ? 'Etykiety mówców' : 'Speaker labels'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: 15 ANIMATIONS */}
      {subTab === 'anim' && (
        <div className="space-y-3">
          {/* Quick switch to Karaoke / Word Highlight preview */}
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'karaoke', labelPl: 'Podgląd Karaoke', labelEn: 'Karaoke Preview' },
                { id: 'word-highlight', labelPl: 'Podgląd Word Highlight', labelEn: 'Word Highlight Preview' },
              ] as const
            ).map((q) => {
              const active = config.animationId === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    updateConfig('animationId', q.id);
                    setAnimPreviewPlaying(true);
                    setAnimTick(0);
                  }}
                  className={`min-h-[36px] px-2 rounded-[10px] border text-[10px] font-bold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#20D6C7]/20 border-[#20D6C7] text-[#20D6C7]'
                      : 'bg-[#1B1B26] border-[#292936] text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {isPl ? q.labelPl : q.labelEn}
                </button>
              );
            })}
          </div>

          {/* Live mini animated preview (full word-by-word karaoke & word-highlight engine) */}
          <div className="relative rounded-[14px] bg-gradient-to-br from-[#232336] to-[#09090D] border border-[#292936] overflow-hidden">
            <div className="h-24 flex items-center justify-center px-3 pr-11">
              {isWordAnimMode ? (
                <div
                  style={{
                    fontFamily: resolveFontCssFamily(config.fontFamily),
                    fontWeight: config.bold ? 800 : 600,
                    fontStyle: config.italic ? 'italic' : 'normal',
                    textTransform: config.uppercase ? 'uppercase' : 'none',
                    letterSpacing: `${config.letterSpacing}px`,
                  }}
                  className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-base leading-snug"
                >
                  {previewWords.map((word, wIdx) => {
                    const wStart = wIdx * effectiveWordDur;
                    const wEnd = wStart + effectiveWordDur;
                    const isActive = animTick >= wStart && animTick < wEnd;
                    const isDone = config.animationId === 'karaoke' && animTick >= wEnd;
                    const fillPct = isActive
                      ? Math.round(Math.min(1, Math.max(0, (animTick - wStart) / effectiveWordDur)) * 100)
                      : isDone
                      ? 100
                      : 0;
                    const isKaraokeFill = config.animationId === 'karaoke' && isActive;
                    const isPill = config.animationId === 'word-highlight' && isActive;
                    const transMs = Math.round(
                      Math.max(40, Math.min(600, (config.wordTransitionDuration ?? 0.18) * 1000))
                    );
                    return (
                      <span
                        key={word}
                        style={{
                          color: isKaraokeFill
                            ? 'transparent'
                            : isDone || isPill
                            ? config.highlightColor
                            : config.textColor,
                          backgroundImage: isKaraokeFill
                            ? `linear-gradient(90deg, ${config.highlightColor} ${fillPct}%, ${config.textColor} ${fillPct}%)`
                            : undefined,
                          WebkitBackgroundClip: isKaraokeFill ? 'text' : undefined,
                          backgroundClip: isKaraokeFill ? 'text' : undefined,
                          backgroundColor: isPill ? `${config.highlightColor}36` : undefined,
                          boxShadow: isPill ? `0 0 12px ${config.highlightColor}55` : undefined,
                          borderRadius: isPill ? '7px' : undefined,
                          padding: isPill ? '1px 5px' : undefined,
                          transform: isActive ? `scale(${config.activeWordScale})` : 'scale(1)',
                          display: 'inline-block',
                          transition: `transform ${transMs}ms ease, color ${transMs}ms ease, background-color ${transMs}ms ease`,
                        }}
                      >
                        {word}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <span
                  style={{
                    fontFamily: resolveFontCssFamily(config.fontFamily),
                    fontWeight: config.bold ? 800 : 600,
                    color: config.textColor,
                    opacity: animPreviewMotion.opacity,
                    transform: `translate(${animPreviewMotion.translateX}px, ${animPreviewMotion.translateY}px) scale(${animPreviewMotion.scale})`,
                    textShadow:
                      animPreviewMotion.glowBoost > 0
                        ? `0 0 ${12 + animPreviewMotion.glowBoost * 18}px ${config.highlightColor}`
                        : `0 2px 8px ${config.shadowColor}`,
                  }}
                  className="text-sm text-center inline-block"
                >
                  {(isPl ? 'Podgląd animacji napisów' : 'Subtitle animation preview').slice(
                    0,
                    Math.max(1, Math.round(24 * animPreviewMotion.revealRatio))
                  )}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setAnimPreviewPlaying((p) => !p)}
              aria-label={animPreviewPlaying ? (isPl ? 'Pauza podglądu' : 'Pause preview') : isPl ? 'Odtwórz podgląd' : 'Play preview'}
              className="absolute top-2 right-2 w-8 h-8 rounded-[9px] bg-[#09090D]/80 border border-[#292936] text-white hover:border-[#20D6C7] inline-flex items-center justify-center cursor-pointer"
            >
              {animPreviewPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
            </button>

            <div className="px-3 pb-2 space-y-1">
              <div className="flex items-center justify-between text-[9px] font-mono-tabular text-[#A1A1AA]">
                <span>
                  {isWordAnimMode
                    ? `${config.animationId === 'karaoke' ? 'KARAOKE' : 'WORD HIGHLIGHT'} · ${effectiveWordDur.toFixed(2)}s/${isPl ? 'słowo' : 'word'}`
                    : config.animationId.toUpperCase()}
                </span>
                <span>
                  {animTick.toFixed(2)}s / {previewCycleDur.toFixed(2)}s
                </span>
              </div>
              <div className="h-1 rounded-full bg-[#292936] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#20D6C7]"
                  style={{ width: `${Math.min(100, (animTick / previewCycleDur) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 max-h-[220px] overflow-y-auto pr-0.5">
            {SUBTITLE_ANIMATIONS.map((anim) => {
              const active = config.animationId === anim.id;
              return (
                <button
                  key={anim.id}
                  type="button"
                  onClick={() => updateConfig('animationId', anim.id as SubtitleAnimationId)}
                  className={`p-2.5 rounded-[12px] border text-left cursor-pointer ${
                    active
                      ? 'bg-[#8B5CF6]/20 border-[#20D6C7] text-white'
                      : 'bg-[#14141C] border-[#292936] text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  <p className="text-[11px] font-bold text-white truncate">
                    {isPl ? anim.labelPl : anim.labelEn}
                  </p>
                  <p className="text-[10px] text-[#A1A1AA] truncate">
                    {isPl ? anim.descPl : anim.descEn}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Dedicated Karaoke & Word Highlight Timing Controls */}
          <div className="p-3 rounded-[14px] bg-[#1B1B26] border border-[#292936] space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-[#20D6C7]">
              {isPl ? 'Kontrola czasu Karaoke i Word Highlight' : 'Karaoke & Word Highlight Timing'}
            </div>
            {(
              [
                {
                  key: 'karaokeWordDuration',
                  label: isPl ? 'Czas trwania słowa' : 'Word duration',
                  min: 0.15,
                  max: 1.5,
                  step: 0.05,
                  s: 's',
                  val: config.karaokeWordDuration ?? 0.45,
                },
                {
                  key: 'wordTransitionDuration',
                  label: isPl ? 'Czas przejścia podświetlenia' : 'Highlight transition',
                  min: 0.05,
                  max: 0.6,
                  step: 0.01,
                  s: 's',
                  val: config.wordTransitionDuration ?? 0.18,
                },
                {
                  key: 'activeWordScale',
                  label: isPl ? 'Powiększenie aktywnego słowa' : 'Active word scale',
                  min: 1,
                  max: 1.45,
                  step: 0.02,
                  s: '×',
                  val: config.activeWordScale ?? 1.16,
                },
              ] as const
            ).map((sl) => (
              <label key={sl.key} className="block space-y-1">
                <div className="flex justify-between text-[11px] text-[#A1A1AA]">
                  <span>{sl.label}</span>
                  <span className="font-mono-tabular text-white">
                    {sl.val.toFixed(sl.step < 0.05 ? 2 : 2)}
                    {sl.s}
                  </span>
                </div>
                <input
                  type="range"
                  min={sl.min}
                  max={sl.max}
                  step={sl.step}
                  value={sl.val}
                  onChange={(e) => updateConfig(sl.key, Number(e.target.value))}
                  className="w-full accent-[#20D6C7]"
                />
              </label>
            ))}

            <div className="pt-2 border-t border-[#292936] space-y-2">
              {(
                [
                  { key: 'animDuration', label: isPl ? 'Czas wejścia animacji' : 'Entrance duration', min: 0.15, max: 1.2, step: 0.05, s: 's' },
                  { key: 'animIntensity', label: isPl ? 'Intensywność' : 'Intensity', min: 0.1, max: 1, step: 0.05, s: '' },
                  { key: 'animSpeed', label: isPl ? 'Prędkość' : 'Speed', min: 0.5, max: 2, step: 0.1, s: '×' },
                ] as const
              ).map((sl) => (
                <label key={sl.key} className="block space-y-1">
                  <div className="flex justify-between text-[11px] text-[#A1A1AA]">
                    <span>{sl.label}</span>
                    <span className="font-mono-tabular text-white">
                      {config[sl.key]}
                      {sl.s}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={sl.min}
                    max={sl.max}
                    step={sl.step}
                    value={config[sl.key]}
                    onChange={(e) => updateConfig(sl.key, Number(e.target.value))}
                    className="w-full accent-[#8B5CF6]"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: EXPORT SRT/VTT & BURN-IN */}
      {subTab === 'export' && (
        <div className="space-y-3">
          <div className="p-3.5 rounded-[14px] bg-[#1B1B26] border border-[#292936] space-y-2.5">
            <span className="text-xs font-bold text-white block">
              {isPl ? 'Tryb eksportu napisów' : 'Subtitle export mode'}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateConfig('burnInOnExport', true)}
                className={`p-3 rounded-[12px] border text-left cursor-pointer ${
                  config.burnInOnExport
                    ? 'bg-[#20D6C7]/15 border-[#20D6C7] text-white'
                    : 'bg-[#09090D] border-[#292936] text-[#A1A1AA]'
                }`}
              >
                <p className="text-[11px] font-bold">{isPl ? 'Wypalone w wideo' : 'Burned-in video'}</p>
                <p className="text-[10px] text-[#A1A1AA] mt-0.5">
                  {isPl ? 'Pełny styl, kolory i animacje' : 'Full style, colors & motion'}
                </p>
              </button>
              <button
                type="button"
                onClick={() => updateConfig('burnInOnExport', false)}
                className={`p-3 rounded-[12px] border text-left cursor-pointer ${
                  !config.burnInOnExport
                    ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white'
                    : 'bg-[#09090D] border-[#292936] text-[#A1A1AA]'
                }`}
              >
                <p className="text-[11px] font-bold">{isPl ? 'Osobny plik' : 'Separate file'}</p>
                <p className="text-[10px] text-[#A1A1AA] mt-0.5">
                  {isPl ? 'Czysty film + .SRT / .VTT' : 'Clean video + .SRT / .VTT'}
                </p>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={sortedCues.length === 0}
              onClick={() => downloadSubtitleFile(sortedCues, 'srt', projectTitle, activeTrackLang)}
              className="min-h-[42px] px-3 rounded-[12px] border border-[#292936] bg-[#1B1B26] hover:border-[#20D6C7] text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              <Download className="w-4 h-4 text-[#20D6C7]" />
              <span>
                {isPl
                  ? `Pobierz .${activeTrackLang.toUpperCase()}.SRT`
                  : `Download .${activeTrackLang.toUpperCase()}.SRT`}
              </span>
            </button>
            <button
              type="button"
              disabled={sortedCues.length === 0}
              onClick={() => downloadSubtitleFile(sortedCues, 'vtt', projectTitle, activeTrackLang)}
              className="min-h-[42px] px-3 rounded-[12px] border border-[#292936] bg-[#1B1B26] hover:border-[#8B5CF6] text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              <Download className="w-4 h-4 text-[#8B5CF6]" />
              <span>
                {isPl
                  ? `Pobierz .${activeTrackLang.toUpperCase()}.VTT`
                  : `Download .${activeTrackLang.toUpperCase()}.VTT`}
              </span>
            </button>
          </div>

          {availableTrackCodes.length > 1 && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!isPremium) {
                    if (onInspectPremiumFeature) {
                      onInspectPremiumFeature('multilang_subtitles');
                    } else {
                      notify(
                        isPl
                          ? 'Zbiorczy eksport wszystkich ścieżek .SRT jest dostępny w planie PREMIUM.'
                          : 'Batch .SRT export requires PREMIUM.',
                        'info'
                      );
                      onOpenPremium?.();
                    }
                    return;
                  }
                  availableTrackCodes.forEach((code, idx) => {
                    window.setTimeout(() => {
                      const track = languageTracks[code];
                      if (track?.length) downloadSubtitleFile(track, 'srt', projectTitle, code);
                    }, idx * 180);
                  });
                }}
                className="min-h-[38px] px-3 rounded-[10px] border border-[#292936] bg-[#09090D] hover:border-[#20D6C7] text-[11px] font-semibold text-[#20D6C7] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {!isPremium ? (
                  <Crown className="w-3.5 h-3.5 text-[#F5C451]" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>
                  {isPl
                    ? `Wszystkie .SRT (${availableTrackCodes.length})`
                    : `All .SRT (${availableTrackCodes.length})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isPremium) {
                    if (onInspectPremiumFeature) {
                      onInspectPremiumFeature('multilang_subtitles');
                    } else {
                      notify(
                        isPl
                          ? 'Zbiorczy eksport wszystkich ścieżek .VTT jest dostępny w planie PREMIUM.'
                          : 'Batch .VTT export requires PREMIUM.',
                        'info'
                      );
                      onOpenPremium?.();
                    }
                    return;
                  }
                  availableTrackCodes.forEach((code, idx) => {
                    window.setTimeout(() => {
                      const track = languageTracks[code];
                      if (track?.length) downloadSubtitleFile(track, 'vtt', projectTitle, code);
                    }, idx * 180);
                  });
                }}
                className="min-h-[38px] px-3 rounded-[10px] border border-[#292936] bg-[#09090D] hover:border-[#8B5CF6] text-[11px] font-semibold text-[#C4B5FD] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {!isPremium ? (
                  <Crown className="w-3.5 h-3.5 text-[#F5C451]" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>
                  {isPl
                    ? `Wszystkie .VTT (${availableTrackCodes.length})`
                    : `All .VTT (${availableTrackCodes.length})`}
                </span>
              </button>
            </div>
          )}

          {onOpenExportModal && (
            <button
              type="button"
              onClick={onOpenExportModal}
              className="w-full min-h-[44px] px-4 rounded-[12px] bg-gradient-to-r from-[#8B5CF6] to-[#20D6C7] text-[#09090D] font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Film className="w-4 h-4" />
              <span>
                {isPl
                  ? 'Eksportuj film (1080p / 4K · 30 / 60 FPS)'
                  : 'Export video (1080p / 4K · 30 / 60 FPS)'}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
