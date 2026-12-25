import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRightLeft,
  BarChart3,
  Camera,
  Captions,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Crown,
  Download,
  Eye,
  Film,
  FolderOpen,
  Gauge,
  Grid3X3,
  Home,
  Layers,
  LayoutGrid,
  Library,
  Cloud,
  Menu,
  Music2,
  Palette,
  Pause,
  Play,
  Plus,
  Redo2,
  Rocket,
  Save,
  Scissors,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Type,
  Undo2,
  Upload,
  User,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { StudioAiEditPanel } from '../components/studio/StudioAiEditPanel';
import { StudioCameraRecorderModal } from '../components/studio/StudioCameraRecorderModal';
import { StudioCreativeLibraryModal } from '../components/studio/StudioCreativeLibraryModal';
import { StudioDesktopLibraryPanel } from '../components/studio/StudioDesktopLibraryPanel';
import { StudioExportModal, StudioExportRenderOptions } from '../components/studio/StudioExportModal';
import { StudioHomeHub, StudioQuickToolId } from '../components/studio/StudioHomeHub';
import { StudioNavMenu, StudioTierBadge } from '../components/studio/StudioNavMenu';
import { StudioPremiumPreviewSheet } from '../components/studio/StudioPremiumPreviewSheet';
import { StudioStagePreview } from '../components/studio/StudioStagePreview';
import { StudioTemplatesView } from '../components/studio/StudioTemplatesView';
import { StudioLayersPanel } from '../components/studio/panels/StudioLayersPanel';
import { StudioPublishScreen } from '../components/studio/StudioPublishScreen';
import { CreativeLibraryCategoryId } from '../data/studioCreativeLibrary';
import { PREMIUM_TEMPLATE_IDS, StudioPremiumFeatureId } from '../data/studioSubscription';
import { StudioTimeline } from '../components/studio/StudioTimeline';
import { StudioProToolsBar } from '../components/studio/StudioProToolsBar';
import { STUDIO_SYNTH_TRACKS } from '../utils/studioAudio';
import {
  ClipGroup,
  computeBeatSyncTrimPlan,
  CopiedStudioStyle,
  DEFAULT_MOTION_TRACK,
  detectAudioSilences,
  DetectedSceneSuggestion,
  DetectedSilenceGap,
  detectSceneCutSuggestions,
  loadPreviewQuality,
  loadTimelineMarkers,
  loadVersionHistory,
  MotionTrackConfig,
  pickGroupColor,
  pickMarkerColor,
  PreviewQualityMode,
  savePreviewQuality,
  saveTimelineMarkers,
  saveVersionHistory,
  SmartCropMode,
  STUDIO_MAX_SEGMENTS,
  StudioTrackId,
  TimelineMarker,
  TimelineVersionSnapshot,
  TrackControlMap,
} from '../utils/studioProTimeline';
import { DraftsAndPublishPanel } from '../components/studio/panels/DraftsAndPublishPanel';
import { EffectsAndFramingPanel } from '../components/studio/panels/EffectsAndFramingPanel';
import { MediaPhotoVideoPanel } from '../components/studio/panels/MediaPhotoVideoPanel';
import { MusicPanel } from '../components/studio/panels/MusicPanel';
import { PollsCaptionsCoverPanel } from '../components/studio/panels/PollsCaptionsCoverPanel';
import { TextAndStickersPanel } from '../components/studio/panels/TextAndStickersPanel';
import { Button } from '../components/ui/Button';
import { VibeLoader } from '../components/ui/FeedbackStates';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { StudioTemplateDefinition } from '../data/studioTemplates';
import { uploadStudioSegmentMedia } from '../services/firebase/storageService';
import { extractHashtags } from '../services/repositories/firebaseRepository';
import { StudioAiEditVariant } from '../services/studio/studioAiService';
import {
  ClipDraft,
  StudioAspectRatio,
  StudioCoverOverlay,
  StudioMediaSegment,
  StudioMusicAttribution,
  StudioPollConfig,
  StudioStickerLayer,
  StudioTextLayer,
  VibeItem,
  VibeVisibility,
} from '../types/vibe';
import { probeVideoFile } from '../utils/media';
import { computeStudioTimeline, formatStudioTime, StudioDraftSegment } from '../utils/studio';
import {
  exportStudioFramePng,
  exportStudioImage,
  exportStudioVideoWebm,
  StudioExportResult,
  StudioImageExportFormat,
} from '../utils/studioExport';
import {
  clearStudioAutosave,
  DEFAULT_STUDIO_FX,
  loadExportQuality,
  loadStudioAutosave,
  normalizeStudioVisualFx,
  saveExportQuality,
  saveStudioAutosave,
  StudioAutosaveSnapshot,
  StudioCaptionStyle,
  StudioExportFormat,
  StudioExportFps,
  StudioExportQuality,
  StudioVisualFx,
} from '../utils/studioPreferences';
import {
  DEFAULT_PRO_SUBTITLE_CONFIG,
  parseCaptionsTextToCues,
  ProSubtitleConfig,
  ProSubtitleCue,
  serializeCuesToCaptionsText,
} from '../data/studioSubtitlesPro';

const PRO_SUBTITLE_CONFIG_KEY = 'vibely_studio_pro_subtitle_cfg_v1';

function loadSavedProSubtitleConfig(): ProSubtitleConfig {
  if (typeof window === 'undefined') return DEFAULT_PRO_SUBTITLE_CONFIG;
  try {
    const raw = window.localStorage.getItem(PRO_SUBTITLE_CONFIG_KEY);
    if (!raw) return DEFAULT_PRO_SUBTITLE_CONFIG;
    return { ...DEFAULT_PRO_SUBTITLE_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PRO_SUBTITLE_CONFIG;
  }
}

type StudioNavTab = 'studio' | 'templates' | 'music' | 'projects' | 'profile';

type StudioTabId =
  | 'media'
  | 'photoVideo'
  | 'effects'
  | 'filters'
  | 'transitions'
  | 'speed'
  | 'volume'
  | 'background'
  | 'music'
  | 'text'
  | 'stickers'
  | 'layers'
  | 'aiEdit'
  | 'polls'
  | 'captions'
  | 'cover'
  | 'drafts'
  | 'publish';

interface StudioSnapshot {
  aspectRatio: StudioAspectRatio;
  backdropVariant: VibeItem['backdropVariant'];
  segments: StudioDraftSegment[];
  textLayers: StudioTextLayer[];
  stickerLayers: StudioStickerLayer[];
  pollConfig: StudioPollConfig;
  visualFx: StudioVisualFx;
  captionStyle: StudioCaptionStyle;
}

const DEFAULT_POLL_CONFIG: StudioPollConfig = {
  enabled: false,
  question: '',
  options: [
    { id: 'opt_0', label: '' },
    { id: 'opt_1', label: '' },
  ],
  styleVariant: 'glass',
  accentColor: 'violet',
  posX: 50,
  posY: 50,
  startTime: 0,
  endTime: 10,
};

const QUICK_ASPECT_RATIOS: StudioAspectRatio[] = ['9:16', '16:9', '1:1', '4:5'];

export function VibeClipsStudioPage() {
  const { language, t, format } = useLanguage();
  const isPl = language === 'pl';
  const studioLang: 'pl' | 'en' = isPl ? 'pl' : 'en';
  const { currentSearch, navigateToPath } = useRouter();
  const { showToast } = useToast();
  const {
    firebaseUser,
    profile,
    userSettings,
    staffRole,
    isMyPremiumActive,
    fetchClipDraft,
    fetchClipDrafts,
    saveStudioDraft,
    removeClipDraft,
    createVibe,
  } = useWorkspace();

  const hasStudioPremium = Boolean(
    isMyPremiumActive ||
      staffRole.isAdmin ||
      staffRole.canModerate ||
      firebaseUser?.email?.toLowerCase() === 'michalpaduch19@gmail.com'
  );

  const initialDraftId = useMemo(() => {
    if (!currentSearch) return null;
    return new URLSearchParams(currentSearch).get('draftId')?.trim() || null;
  }, [currentSearch]);

  const [viewMode, setViewMode] = useState<'hub' | 'editor'>(() =>
    initialDraftId ? 'editor' : 'hub'
  );
  const [navTab, setNavTab] = useState<StudioNavTab>('studio');
  const [projectClipId] = useState(
    () => `studio_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
  );
  const [activeTab, setActiveTab] = useState<StudioTabId>('media');
  const [activeDraftId, setActiveDraftId] = useState<string | null>(initialDraftId);
  const [loadingDraft, setLoadingDraft] = useState(Boolean(initialDraftId));
  const [premiumPreviewFeature, setPremiumPreviewFeature] =
    useState<StudioPremiumFeatureId | null>(null);

  // Hub drafts list
  const [hubDrafts, setHubDrafts] = useState<ClipDraft[]>([]);
  const [hubDraftsLoading, setHubDraftsLoading] = useState(false);

  // Hub modal & import helpers
  const [hubRecorderOpen, setHubRecorderOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [publishScreenOpen, setPublishScreenOpen] = useState(false);
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [stageDragOver, setStageDragOver] = useState(false);
  const [timelineDragOver, setTimelineDragOver] = useState(false);

  // Resizable panel widths (Desktop 3-panel + Tablet hybrid)
  const [desktopLeftWidth, setDesktopLeftWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem('vibely_studio_left_w'));
    return Number.isFinite(saved) && saved >= 220 && saved <= 380 ? saved : 272;
  });
  const [desktopRightWidth, setDesktopRightWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem('vibely_studio_right_w'));
    return Number.isFinite(saved) && saved >= 300 && saved <= 460 ? saved : 368;
  });
  const [tabletPanelWidth, setTabletPanelWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem('vibely_studio_tablet_w'));
    return Number.isFinite(saved) && saved >= 310 && saved <= 480 ? saved : 380;
  });
  const [tabletPanelSide, setTabletPanelSide] = useState<'left' | 'right'>(() => {
    return localStorage.getItem('vibely_studio_tablet_side') === 'left' ? 'left' : 'right';
  });

  const hubFileInputRef = useRef<HTMLInputElement | null>(null);

  // Project State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [hashtagsInput, setHashtagsInput] = useState('');
  const [visibility, setVisibility] = useState<VibeVisibility>(() =>
    profile?.isPrivate && userSettings?.defaultPostVisibility === 'space'
      ? 'followers'
      : userSettings?.defaultPostVisibility ?? 'space'
  );
  const [allowComments, setAllowComments] = useState(true);
  const [aspectRatio, setAspectRatio] = useState<StudioAspectRatio>('9:16');
  const [backdropVariant, setBackdropVariant] =
    useState<VibeItem['backdropVariant']>('violet-blue');
  const [originalAudioVolume, setOriginalAudioVolume] = useState(1);

  const [segments, setSegments] = useState<StudioDraftSegment[]>([]);
  const [textLayers, setTextLayers] = useState<StudioTextLayer[]>([]);
  const [stickerLayers, setStickerLayers] = useState<StudioStickerLayer[]>([]);
  const [musicAttribution, setMusicAttribution] = useState<
    StudioMusicAttribution | undefined
  >(undefined);
  const [pollConfig, setPollConfig] = useState<StudioPollConfig>(DEFAULT_POLL_CONFIG);
  const [captionsText, setCaptionsText] = useState('');
  const [captionStyle, setCaptionStyle] = useState<StudioCaptionStyle>('classic');
  const [subtitleCues, setSubtitleCues] = useState<ProSubtitleCue[]>([]);
  const [subtitleConfig, setSubtitleConfig] = useState<ProSubtitleConfig>(() =>
    loadSavedProSubtitleConfig()
  );
  const lastSerializedCuesRef = useRef('');
  const [visualFx, setVisualFx] = useState<StudioVisualFx>(DEFAULT_STUDIO_FX);
  const [exportQuality, setExportQuality] = useState<StudioExportQuality>(() =>
    loadExportQuality()
  );
  const [locationText, setLocationText] = useState('');
  const [mentionsText, setMentionsText] = useState('');
  const [posterUrl, setPosterUrl] = useState<string | undefined>(undefined);
  const [posterFile, setPosterFile] = useState<File | undefined>(undefined);
  const [coverOverlay, setCoverOverlay] = useState<StudioCoverOverlay>({
    text: '',
    textColor: '#F8FAFC',
    bgStyle: 'glass',
    positionY: 50,
    sourceType: 'photo',
  });

  // Autosave snapshot state (localStorage, never touches Firestore schema)
  const [pendingAutosave, setPendingAutosave] = useState<StudioAutosaveSnapshot | null>(() => {
    if (initialDraftId) return null;
    const saved = loadStudioAutosave();
    if (!saved) return null;
    const hasMeaningfulData = Boolean(
      saved.title.trim() ||
        saved.description.trim() ||
        saved.captionsText.trim() ||
        saved.hashtagsInput.trim() ||
        saved.locationText.trim() ||
        saved.mentionsText.trim()
    );
    return hasMeaningfulData ? saved : null;
  });
  const [lastAutosaveAt, setLastAutosaveAt] = useState<number | null>(null);

  // Editor Interactive State
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [isMutedPreview, setIsMutedPreview] = useState(false);
  const [coverPreviewMode, setCoverPreviewMode] = useState(false);
  const [showSafeGrid, setShowSafeGrid] = useState(false);
  const [undoStack, setUndoStack] = useState<StudioSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<StudioSnapshot[]>([]);
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);

  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [uploadProgressLabel, setUploadProgressLabel] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [targetDurationSec, setTargetDurationSec] = useState<number>(60);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [quickExportBusy, setQuickExportBusy] = useState(false);
  const [creativeLibraryOpen, setCreativeLibraryOpen] = useState(false);
  const [creativeLibraryCategory, setCreativeLibraryCategory] =
    useState<CreativeLibraryCategoryId>('effects');
  const [showAdvancedTimelineMobile, setShowAdvancedTimelineMobile] = useState(false);
  const sheetDragStartYRef = useRef<number | null>(null);
  const inspectorSwipeStartRef = useRef<{ x: number; y: number } | null>(null);

  // Pro Timeline & Preview State
  const proPersistKey = activeDraftId || 'default';
  const [trackControls, setTrackControls] = useState<TrackControlMap>({});
  const [magneticSnap, setMagneticSnap] = useState(true);
  const [extraTracksExpanded, setExtraTracksExpanded] = useState(false);
  const [markers, setMarkers] = useState<TimelineMarker[]>(() => loadTimelineMarkers('default'));
  const [groups, setGroups] = useState<ClipGroup[]>([]);
  const [copiedStyle, setCopiedStyle] = useState<CopiedStudioStyle | null>(null);
  const [versions, setVersions] = useState<TimelineVersionSnapshot[]>(() => loadVersionHistory('default'));
  const [smartCropMode, setSmartCropMode] = useState<SmartCropMode>('center');
  const [previewQuality, setPreviewQuality] = useState<PreviewQualityMode>(() => loadPreviewQuality());
  const [motionTrack, setMotionTrack] = useState<MotionTrackConfig>(DEFAULT_MOTION_TRACK);
  const [sceneSuggestions, setSceneSuggestions] = useState<DetectedSceneSuggestion[]>([]);
  const [silenceGaps, setSilenceGaps] = useState<DetectedSilenceGap[]>([]);
  const [silenceScanning, setSilenceScanning] = useState(false);

  const internalMood = profile?.preferredMood ?? 'Creative';

  const loadHubDraftsList = useCallback(async () => {
    if (!firebaseUser?.uid) {
      setHubDrafts([]);
      return;
    }
    setHubDraftsLoading(true);
    try {
      const list = await fetchClipDrafts();
      setHubDrafts(list);
    } catch {
      // ignore silently
    } finally {
      setHubDraftsLoading(false);
    }
  }, [firebaseUser?.uid, fetchClipDrafts]);

  useEffect(() => {
    if (viewMode === 'hub') {
      void loadHubDraftsList();
    }
  }, [viewMode, loadHubDraftsList]);

  useEffect(() => {
    setMarkers(loadTimelineMarkers(proPersistKey));
    setVersions(loadVersionHistory(proPersistKey));
  }, [proPersistKey]);

  useEffect(() => {
    saveTimelineMarkers(proPersistKey, markers);
  }, [proPersistKey, markers]);

  useEffect(() => {
    saveVersionHistory(proPersistKey, versions);
  }, [proPersistKey, versions]);

  useEffect(() => {
    savePreviewQuality(previewQuality);
  }, [previewQuality]);

  const hiddenTrackIds = useMemo<StudioTrackId[]>(
    () =>
      (Object.entries(trackControls) as Array<[StudioTrackId, { locked: boolean; hidden: boolean } | undefined]>)
        .filter(([, v]) => Boolean(v?.hidden))
        .map(([k]) => k),
    [trackControls]
  );

  const activeBpm = useMemo(() => {
    if (!musicAttribution?.trackId) return 0;
    const preset = STUDIO_SYNTH_TRACKS.find((tr) => tr.id === musicAttribution.trackId);
    return preset?.bpm ?? 0;
  }, [musicAttribution?.trackId]);

  const handleChangeExportQuality = useCallback((q: StudioExportQuality) => {
    setExportQuality(q);
    saveExportQuality(q);
  }, []);

  const handleAppendAiHashtags = useCallback((tags: string[]) => {
    setHashtagsInput((prev) => {
      const existing = prev
        .split(/[\s,]+/)
        .map((item) => item.trim().toLowerCase().replace(/^#/, ''))
        .filter(Boolean);
      const merged = [...existing];
      for (const raw of tags) {
        const clean = raw.trim().replace(/^#/, '');
        if (clean && !merged.includes(clean.toLowerCase())) {
          merged.push(clean);
        }
      }
      return merged.map((tag) => `#${tag}`).join(' ');
    });
  }, []);

  const handleRestoreAutosave = useCallback(() => {
    if (!pendingAutosave) return;
    setActiveDraftId(pendingAutosave.activeDraftId);
    setTitle(pendingAutosave.title);
    setDescription(pendingAutosave.description);
    setHashtagsInput(pendingAutosave.hashtagsInput);
    setLocationText(pendingAutosave.locationText);
    setMentionsText(pendingAutosave.mentionsText);
    setAspectRatio(pendingAutosave.aspectRatio);
    setBackdropVariant(pendingAutosave.backdropVariant);
    setCaptionsText(pendingAutosave.captionsText);
    setCaptionStyle(pendingAutosave.captionStyle || 'classic');
    setVisualFx(normalizeStudioVisualFx(pendingAutosave.visualFx));
    setOriginalAudioVolume(
      typeof pendingAutosave.originalAudioVolume === 'number'
        ? pendingAutosave.originalAudioVolume
        : 1
    );
    setMusicAttribution(pendingAutosave.musicAttribution);
    setLastAutosaveAt(pendingAutosave.savedAt);
    setPendingAutosave(null);
    setViewMode('editor');
    showToast({
      variant: 'success',
      title: isPl ? 'Przywrócono automatyczny zapis projektu.' : 'Restored autosaved project.',
    });
  }, [pendingAutosave, isPl, showToast]);

  const handleDismissAutosave = useCallback(() => {
    clearStudioAutosave();
    setPendingAutosave(null);
  }, []);

  const makeSnapshot = useCallback(
    (): StudioSnapshot => ({
      aspectRatio,
      backdropVariant,
      segments: segments.map((s) => ({ ...s })),
      textLayers: textLayers.map((l) => ({ ...l })),
      stickerLayers: stickerLayers.map((st) => ({ ...st })),
      pollConfig: { ...pollConfig, options: pollConfig.options.map((o) => ({ ...o })) },
      visualFx: { ...visualFx },
      captionStyle,
    }),
    [
      aspectRatio,
      backdropVariant,
      segments,
      textLayers,
      stickerLayers,
      pollConfig,
      visualFx,
      captionStyle,
    ]
  );

  const pushUndoSnapshot = useCallback(() => {
    const snap = makeSnapshot();
    setUndoStack((prev) => [...prev.slice(-19), snap]);
    setRedoStack([]);
  }, [makeSnapshot]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const currentSnap = makeSnapshot();
    const prevSnap = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r.slice(-19), currentSnap]);
    setUndoStack((u) => u.slice(0, -1));
    setAspectRatio(prevSnap.aspectRatio);
    setBackdropVariant(prevSnap.backdropVariant);
    setSegments(prevSnap.segments);
    setTextLayers(prevSnap.textLayers);
    setStickerLayers(prevSnap.stickerLayers);
    setPollConfig(prevSnap.pollConfig);
    setVisualFx(prevSnap.visualFx);
    setCaptionStyle(prevSnap.captionStyle);
  }, [makeSnapshot, undoStack]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const currentSnap = makeSnapshot();
    const nextSnap = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u.slice(-19), currentSnap]);
    setRedoStack((r) => r.slice(0, -1));
    setAspectRatio(nextSnap.aspectRatio);
    setBackdropVariant(nextSnap.backdropVariant);
    setSegments(nextSnap.segments);
    setTextLayers(nextSnap.textLayers);
    setStickerLayers(nextSnap.stickerLayers);
    setPollConfig(nextSnap.pollConfig);
    setVisualFx(nextSnap.visualFx);
    setCaptionStyle(nextSnap.captionStyle);
  }, [makeSnapshot, redoStack]);

  const handleChangeSubtitleConfig = useCallback((next: ProSubtitleConfig) => {
    setSubtitleConfig(next);
    try {
      window.localStorage.setItem(PRO_SUBTITLE_CONFIG_KEY, JSON.stringify(next));
    } catch {
      // ignore quota
    }
  }, []);

  const handleChangeSubtitleCues = useCallback((next: ProSubtitleCue[]) => {
    setSubtitleCues(next);
    const serialized = serializeCuesToCaptionsText(next);
    lastSerializedCuesRef.current = serialized;
    setCaptionsText(serialized);
  }, []);

  const selectedSegment = useMemo(
    () => segments.find((s) => s.id === selectedSegmentId) || segments[0] || null,
    [segments, selectedSegmentId]
  );

  const resetToBlankProject = useCallback(() => {
    setActiveDraftId(null);
    setTitle('');
    setDescription('');
    setHashtagsInput('');
    setLocationText('');
    setMentionsText('');
    setAspectRatio('9:16');
    setBackdropVariant('violet-blue');
    setOriginalAudioVolume(1);
    setSegments([]);
    setTextLayers([]);
    setStickerLayers([]);
    setMusicAttribution(undefined);
    setPollConfig(DEFAULT_POLL_CONFIG);
    setCaptionsText('');
    setSubtitleCues([]);
    lastSerializedCuesRef.current = '';
    setCaptionStyle('classic');
    setVisualFx(DEFAULT_STUDIO_FX);
    setPosterUrl(undefined);
    setPosterFile(undefined);
    setCoverOverlay({
      text: '',
      textColor: '#F8FAFC',
      bgStyle: 'glass',
      positionY: 50,
      sourceType: 'photo',
    });
    setSelectedSegmentId(null);
    setSelectedTextId(null);
    setSelectedStickerId(null);
    setCurrentTime(0);
    setIsPlaying(false);
    setCoverPreviewMode(false);
    setUndoStack([]);
    setRedoStack([]);
    setActiveTab('media');
    setViewMode('editor');
  }, []);

  const applyDraftToStudio = useCallback(
    (draft: ClipDraft) => {
      setActiveDraftId(draft.id);
      setTitle(draft.title || '');
      setDescription(draft.description || '');
      setHashtagsInput(draft.hashtags.map((h) => `#${h}`).join(' '));
      setVisibility(
        profile?.isPrivate && draft.visibility === 'space'
          ? 'followers'
          : draft.visibility
      );
      setBackdropVariant(draft.backdropVariant);
      setAspectRatio(draft.aspectRatio || '9:16');
      setCaptionsText(draft.captions || '');
      setAllowComments(draft.allowComments !== false);
      setOriginalAudioVolume(
        typeof draft.originalAudioVolume === 'number' ? draft.originalAudioVolume : 1
      );
      setPosterUrl(draft.posterUrl);
      setPosterFile(undefined);
      setSegments(draft.segments.map((s) => ({ ...s })));
      setTextLayers(draft.textLayers.map((l) => ({ ...l })));
      setStickerLayers(draft.stickerLayers.map((s) => ({ ...s })));
      setMusicAttribution(draft.musicAttribution);
      setPollConfig(draft.pollConfig ?? DEFAULT_POLL_CONFIG);
      setCoverOverlay(
        draft.coverOverlay ?? {
          text: '',
          textColor: '#F8FAFC',
          bgStyle: 'glass',
          positionY: 50,
          sourceType: 'photo',
        }
      );
      setSelectedSegmentId(draft.segments[0]?.id ?? null);
      setSelectedTextId(draft.textLayers[0]?.id ?? null);
      setSelectedStickerId(draft.stickerLayers[0]?.id ?? null);
      setCurrentTime(0);
      setIsPlaying(false);
      setUndoStack([]);
      setRedoStack([]);
      setViewMode('editor');
    },
    [profile?.isPrivate]
  );

  const handleDuplicateDraft = useCallback(
    (draft: ClipDraft) => {
      applyDraftToStudio(draft);
      setActiveDraftId(null);
      setTitle(
        (draft.title || '').trim()
          ? `${draft.title.trim()} (${isPl ? 'kopia' : 'copy'})`
          : isPl
          ? 'Kopia projektu'
          : 'Project copy'
      );
      setActiveTab('media');
      setViewMode('editor');
      showToast({
        variant: 'info',
        title: isPl ? 'Utworzono kopię projektu do edycji.' : 'Duplicated draft into editor.',
      });
    },
    [applyDraftToStudio, isPl, showToast]
  );

  const handleRenameDraft = useCallback(
    async (draft: ClipDraft, newTitle: string) => {
      try {
        await saveStudioDraft({
          id: draft.id,
          title: newTitle,
          description: draft.description,
          mood: draft.mood,
          visibility: draft.visibility,
          backdropVariant: draft.backdropVariant,
          aspectRatio: draft.aspectRatio,
          hashtags: draft.hashtags,
          captions: draft.captions,
          allowComments: draft.allowComments,
          originalAudioVolume: draft.originalAudioVolume,
          posterUrl: draft.posterUrl,
          segments: draft.segments,
          textLayers: draft.textLayers,
          stickerLayers: draft.stickerLayers,
          musicAttribution: draft.musicAttribution,
          pollConfig: draft.pollConfig,
          coverOverlay: draft.coverOverlay,
        });
        await loadHubDraftsList();
        showToast({
          variant: 'success',
          title: isPl ? 'Zmieniono nazwę projektu.' : 'Project renamed.',
        });
      } catch (err) {
        showToast({
          variant: 'error',
          title: err instanceof Error ? err.message : isPl ? 'Nie udało się zmienić nazwy.' : 'Rename failed.',
        });
      }
    },
    [saveStudioDraft, loadHubDraftsList, isPl, showToast]
  );

  const handleDeleteHubDraft = useCallback(
    async (draftId: string) => {
      try {
        await removeClipDraft(draftId);
        if (activeDraftId === draftId) setActiveDraftId(null);
        setHubDrafts((prev) => prev.filter((d) => d.id !== draftId));
        showToast({
          variant: 'success',
          title: isPl ? 'Projekt został usunięty.' : 'Draft deleted.',
        });
      } catch (err) {
        showToast({
          variant: 'error',
          title: err instanceof Error ? err.message : isPl ? 'Nie udało się usunąć.' : 'Delete failed.',
        });
      }
    },
    [removeClipDraft, activeDraftId, isPl, showToast]
  );

  const importMediaFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;

      const added: StudioDraftSegment[] = [];
      for (const file of files) {
        const isVideo = file.type.startsWith('video/');
        const isImage = file.type.startsWith('image/');
        if (!isVideo && !isImage) continue;

        const id = `seg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        const objectUrl = URL.createObjectURL(file);
        let durationSeconds = isImage ? 3 : 8;
        if (isVideo) {
          const probe = await probeVideoFile(file).catch(() => ({
            durationSeconds: null,
            posterFile: null,
            posterDataUrl: null,
          }));
          if (probe.durationSeconds) {
            durationSeconds = probe.durationSeconds;
          }
        }
        added.push({
          id,
          kind: isVideo ? 'video' : 'image',
          url: objectUrl,
          localFile: file,
          durationSeconds,
          trimStart: isVideo ? 0 : undefined,
          trimEnd: isVideo ? durationSeconds : undefined,
          cropZoom: 1,
          cropX: 50,
          cropY: 50,
          transition: 'fade',
          transitionDuration: 0.35,
          animation: isImage ? 'ken-burns-in' : 'none',
          volume: 1,
          playbackRate: 1,
          filterPreset: 'none',
          brightness: 1,
          contrast: 1,
          saturation: 1,
          label: file.name.slice(0, 28),
        });
      }

      if (added.length === 0) {
        showToast({
          variant: 'error',
          title: isPl ? 'Wybierz pliki wideo lub zdjęcia.' : 'Please choose video or image files.',
        });
        return;
      }

      pushUndoSnapshot();
      setSegments((prev) => {
        const room = Math.max(0, STUDIO_MAX_SEGMENTS - prev.length);
        if (room <= 0) {
          showToast({
            variant: 'info',
            title: isPl
              ? `Osiągnięto limit ${STUDIO_MAX_SEGMENTS} segmentów na osi czasu.`
              : `Reached the ${STUDIO_MAX_SEGMENTS}-segment timeline limit.`,
          });
          return prev;
        }
        return [...prev, ...added.slice(0, room)];
      });
      setSelectedSegmentId(added[0].id);
      setActiveTab('media');
      setViewMode('editor');
      showToast({
        variant: 'success',
        title: isPl
          ? `Zaimportowano ${added.length} plików do edytora.`
          : `Imported ${added.length} files into editor.`,
      });
    },
    [isPl, pushUndoSnapshot, showToast]
  );

  const handleHubImportFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    await importMediaFiles(files);
  };

  const handleHubRecorderSegments = useCallback(
    (recorded: StudioDraftSegment[]) => {
      if (recorded.length === 0) return;
      pushUndoSnapshot();
      setSegments((prev) => [...prev, ...recorded]);
      setSelectedSegmentId(recorded[0].id);
      setActiveTab('media');
      setViewMode('editor');
    },
    [pushUndoSnapshot]
  );

  const handleQuickTool = useCallback((tool: StudioQuickToolId) => {
    const map: Record<StudioQuickToolId, StudioTabId> = {
      aiEdit: 'aiEdit',
      music: 'music',
      captions: 'captions',
      effects: 'effects',
      filters: 'filters',
      speed: 'speed',
      transitions: 'transitions',
      stickers: 'stickers',
    };
    setActiveTab(map[tool]);
    setViewMode('editor');
  }, []);

  const handleUseTemplate = useCallback(
    (tpl: StudioTemplateDefinition) => {
      if (!hasStudioPremium && PREMIUM_TEMPLATE_IDS.has(tpl.id)) {
        setPremiumPreviewFeature('premium_library');
        return;
      }
      pushUndoSnapshot();
      setAspectRatio(tpl.aspectRatio);
      setBackdropVariant(tpl.backdropVariant);
      setCaptionStyle(tpl.captionStyle);
      setVisualFx({
        ...DEFAULT_STUDIO_FX,
        activeEffectId: tpl.effectId,
        effectIntensity: 0.7,
        letterbox: Boolean(tpl.letterbox),
        vignette: tpl.vignette ?? 0,
        grain: tpl.grain ?? 0,
      });

      if (segments.length > 0) {
        setSegments((prev) =>
          prev.map((s) => ({
            ...s,
            filterPreset: tpl.filterPreset,
            transition: tpl.transition,
            transitionDuration: 0.35,
          }))
        );
      }

      setTextLayers([
        {
          id: `txt_${Date.now().toString(36)}`,
          text: isPl ? tpl.hookTextPl : tpl.hookTextEn,
          color: '#F8FAFC',
          bgStyle: 'card',
          fontStyle: 'display',
          fontSize: 22,
          posX: 50,
          posY: 22,
          startTime: 0,
          endTime: Math.min(Math.max(4, totalDurationPreview(segments)), 6),
          animation: 'pop',
          textAlign: 'center',
          opacity: 1,
          shadowStyle: 'soft',
        },
      ]);

      setTitle(isPl ? tpl.namePl : tpl.nameEn);
      setHashtagsInput(tpl.hashtags.join(' '));
      setActiveTab(segments.length === 0 ? 'media' : 'effects');
      setViewMode('editor');
      showToast({
        variant: 'success',
        title: isPl
          ? `Zastosowano szablon „${tpl.namePl}”. Dodaj własne klipy!`
          : `Applied template "${tpl.nameEn}". Add your clips!`,
      });
    },
    [hasStudioPremium, pushUndoSnapshot, segments, isPl, showToast]
  );

  const handleApplyAiEditVariant = useCallback(
    (variant: StudioAiEditVariant) => {
      pushUndoSnapshot();
      setAspectRatio(variant.recommendedAspectRatio);
      setCaptionStyle(variant.recommendedCaptionStyle);
      setVisualFx((prev) => ({
        ...prev,
        activeEffectId: variant.recommendedEffect,
        effectIntensity: variant.recommendedEffect === 'none' ? 0 : 0.7,
      }));

      setSegments((prev) => {
        if (prev.length === 0) return prev;
        let ordered = [...prev];
        if (
          Array.isArray(variant.segmentOrder) &&
          variant.segmentOrder.length === prev.length &&
          variant.segmentOrder.every((idx) => idx >= 0 && idx < prev.length)
        ) {
          const seen = new Set<number>();
          const reordered: StudioDraftSegment[] = [];
          for (const idx of variant.segmentOrder) {
            if (!seen.has(idx)) {
              seen.add(idx);
              reordered.push(prev[idx]);
            }
          }
          if (reordered.length === prev.length) ordered = reordered;
        }

        const trimByIdx = new Map<number, number>();
        if (Array.isArray(variant.trimAdvice)) {
          for (const item of variant.trimAdvice) {
            if (typeof item.index === 'number' && typeof item.suggestedDurationSec === 'number') {
              trimByIdx.set(item.index, Math.max(1, Math.min(30, item.suggestedDurationSec)));
            }
          }
        }

        return ordered.map((seg, i) => {
          const suggested = trimByIdx.get(i);
          const nextTrimEnd =
            seg.kind === 'video' && suggested
              ? Math.min(seg.durationSeconds, (seg.trimStart ?? 0) + suggested)
              : seg.trimEnd;
          return {
            ...seg,
            filterPreset: variant.recommendedFilter,
            transition: i === 0 ? 'cut' : variant.recommendedTransition,
            transitionDuration: 0.35,
            durationSeconds: seg.kind === 'image' && suggested ? suggested : seg.durationSeconds,
            trimEnd: seg.kind === 'video' ? nextTrimEnd : seg.trimEnd,
          };
        });
      });

      if (variant.hookTitle?.trim()) {
        setTextLayers((prev) => {
          const hookLayer: StudioTextLayer = {
            id: `txt_ai_${Date.now().toString(36)}`,
            text: variant.hookTitle.trim(),
            color: '#FFFFFF',
            bgStyle: 'card',
            fontStyle: 'display',
            fontSize: 22,
            posX: 50,
            posY: 20,
            startTime: 0,
            endTime: 4,
            animation: 'pop',
            textAlign: 'center',
            opacity: 1,
            shadowStyle: 'soft',
          };
          return [hookLayer, ...prev.filter((l) => !l.id.startsWith('txt_ai_'))];
        });
      }

      showToast({
        variant: 'success',
        title: isPl
          ? `Zastosowano wariant AI „${variant.name}”. Możesz cofnąć zmianę przyciskiem Cofnij.`
          : `Applied AI variant "${variant.name}". You can revert anytime with Undo.`,
      });
    },
    [pushUndoSnapshot, isPl, showToast]
  );

  // Debounced localStorage autosave (1.5s) while user works
  useEffect(() => {
    if (loadingDraft || pendingAutosave) return;
    const hasContent = Boolean(
      title.trim() ||
        description.trim() ||
        captionsText.trim() ||
        hashtagsInput.trim() ||
        locationText.trim() ||
        mentionsText.trim() ||
        musicAttribution
    );
    if (!hasContent) return;

    const timer = window.setTimeout(() => {
      const savedAt = Date.now();
      saveStudioAutosave({
        savedAt,
        activeDraftId,
        title,
        description,
        hashtagsInput,
        locationText,
        mentionsText,
        aspectRatio,
        backdropVariant,
        captionsText,
        captionStyle,
        visualFx,
        originalAudioVolume,
        musicAttribution,
      });
      setLastAutosaveAt(savedAt);
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [
    loadingDraft,
    pendingAutosave,
    activeDraftId,
    title,
    description,
    hashtagsInput,
    locationText,
    mentionsText,
    aspectRatio,
    backdropVariant,
    captionsText,
    captionStyle,
    visualFx,
    originalAudioVolume,
    musicAttribution,
  ]);

  useEffect(() => {
    if (profile?.isPrivate && visibility === 'space') {
      setVisibility('followers');
    }
  }, [profile?.isPrivate, visibility]);

  useEffect(() => {
    if (!initialDraftId) {
      setLoadingDraft(false);
      return;
    }
    let active = true;
    setLoadingDraft(true);
    void fetchClipDraft(initialDraftId)
      .then((draft) => {
        if (active && draft) {
          applyDraftToStudio(draft);
        }
      })
      .finally(() => {
        if (active) setLoadingDraft(false);
      });
    return () => {
      active = false;
    };
  }, [initialDraftId, fetchClipDraft, applyDraftToStudio]);

  const { slots, totalDuration } = useMemo(
    () => computeStudioTimeline(segments),
    [segments]
  );

  useEffect(() => {
    if (captionsText === lastSerializedCuesRef.current) return;
    lastSerializedCuesRef.current = captionsText;
    if (!captionsText.trim()) {
      setSubtitleCues([]);
      return;
    }
    setSubtitleCues(parseCaptionsTextToCues(captionsText, totalDuration || 15));
  }, [captionsText, totalDuration]);

  const handlePrevClip = useCallback(() => {
    if (slots.length === 0) return;
    const currentIdx = slots.findIndex(
      (slot) => currentTime >= slot.startAt - 0.05 && currentTime < slot.endAt - 0.05
    );
    const targetIdx =
      currentIdx > 0 ? currentIdx - 1 : currentIdx === -1 ? Math.max(0, slots.length - 1) : 0;
    const targetSlot = slots[targetIdx];
    if (!targetSlot) return;
    setSelectedSegmentId(targetSlot.segment.id);
    setCurrentTime(targetSlot.startAt);
  }, [slots, currentTime]);

  const handleNextClip = useCallback(() => {
    if (slots.length === 0) return;
    const currentIdx = slots.findIndex(
      (slot) => currentTime >= slot.startAt - 0.05 && currentTime < slot.endAt - 0.05
    );
    const targetIdx =
      currentIdx >= 0 && currentIdx < slots.length - 1 ? currentIdx + 1 : slots.length - 1;
    const targetSlot = slots[targetIdx];
    if (!targetSlot) return;
    setSelectedSegmentId(targetSlot.segment.id);
    setCurrentTime(targetSlot.startAt);
  }, [slots, currentTime]);

  // Timeline playback loop
  useEffect(() => {
    if (!isPlaying || coverPreviewMode || viewMode !== 'editor') return;
    const timer = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = Number((prev + 0.1).toFixed(2));
        if (next >= totalDuration) {
          if (isLooping) return 0;
          setIsPlaying(false);
          return totalDuration;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [isPlaying, coverPreviewMode, totalDuration, isLooping, viewMode]);

  useEffect(() => {
    if (currentTime > totalDuration) {
      setCurrentTime(Math.max(0, totalDuration - 0.1));
    }
  }, [currentTime, totalDuration]);

  const uploadPendingMedia = async (): Promise<{
    uploadedSegments: StudioMediaSegment[];
    resolvedPosterUrl?: string;
    resolvedPosterFile?: File;
  }> => {
    if (!firebaseUser?.uid) {
      throw new Error(t.errors.loginRequiredToPublish);
    }

    const pendingSegs = segments.filter((s) => s.localFile);
    const totalToUpload = pendingSegs.length + (posterFile ? 1 : 0);
    let doneCount = 0;

    const nextSegments: StudioDraftSegment[] = [];
    for (const seg of segments) {
      if (seg.localFile) {
        doneCount += 1;
        setUploadProgressLabel(
          format(t.studio.uploadingMediaProgress, {
            current: doneCount,
            total: totalToUpload,
          })
        );
        const uploaded = await uploadStudioSegmentMedia({
          userId: firebaseUser.uid,
          clipId: projectClipId,
          segmentId: seg.id,
          file: seg.localFile,
        });
        nextSegments.push({
          ...seg,
          url: uploaded.downloadUrl,
          storagePath: uploaded.storagePath,
          localFile: undefined,
        });
      } else {
        nextSegments.push(seg);
      }
    }
    setSegments(nextSegments);

    let finalPosterUrl = posterUrl;
    if (posterFile && (!posterUrl || posterUrl.startsWith('blob:') || posterUrl.startsWith('data:'))) {
      doneCount += 1;
      setUploadProgressLabel(
        format(t.studio.uploadingMediaProgress, {
          current: doneCount,
          total: totalToUpload,
        })
      );
      try {
        const uploadedPoster = await uploadStudioSegmentMedia({
          userId: firebaseUser.uid,
          clipId: projectClipId,
          segmentId: 'cover_poster',
          file: posterFile,
          inlineLimitBytes: 120_000,
        });
        finalPosterUrl = uploadedPoster.downloadUrl;
        setPosterUrl(finalPosterUrl);
        setPosterFile(undefined);
      } catch {
        // Fallback to repository poster handling
      }
    }

    setUploadProgressLabel(null);

    const cleanSegments: StudioMediaSegment[] = nextSegments
      .filter((s) => !s.url.startsWith('blob:'))
      .map(({ localFile: _ignored, ...rest }) => rest);

    return {
      uploadedSegments: cleanSegments,
      resolvedPosterUrl:
        finalPosterUrl && !finalPosterUrl.startsWith('blob:')
          ? finalPosterUrl
          : undefined,
      resolvedPosterFile: posterFile,
    };
  };

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    setPublishError(null);
    try {
      const { uploadedSegments, resolvedPosterUrl } = await uploadPendingMedia();
      const saved = await saveStudioDraft({
        id: activeDraftId ?? undefined,
        title,
        description,
        mood: internalMood,
        visibility,
        backdropVariant,
        aspectRatio,
        hashtags: extractHashtags(description, hashtagsInput),
        captions: captionsText,
        allowComments,
        originalAudioVolume,
        posterUrl: resolvedPosterUrl,
        segments: uploadedSegments,
        textLayers,
        stickerLayers,
        musicAttribution,
        pollConfig: pollConfig.enabled ? pollConfig : undefined,
        coverOverlay,
      });
      setActiveDraftId(saved.id);
      void loadHubDraftsList();
      showToast({
        variant: 'success',
        title: isPl ? 'Projekt został zapisany.' : 'Project saved.',
      });
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : t.composer.saveError);
    } finally {
      setSavingDraft(false);
      setUploadProgressLabel(null);
    }
  };

  const handlePublish = async () => {
    setPublishError(null);

    if (segments.length === 0) {
      setPublishError('Aby opublikować rolkę, dodaj najpierw film lub zdjęcie.');
      return;
    }
    if (pollConfig.enabled) {
      const nonEmptyOptions = pollConfig.options.filter((o) => o.label.trim().length > 0);
      if (pollConfig.question.trim().length < 2 || nonEmptyOptions.length < 2) {
        setPublishError(t.studio.validationNeedPollOptions);
        return;
      }
    }

    setPublishing(true);
    try {
      const { uploadedSegments, resolvedPosterUrl, resolvedPosterFile } =
        await uploadPendingMedia();
      const primaryVideo = uploadedSegments.find((s) => s.kind === 'video');
      const primaryPhoto = uploadedSegments.find((s) => s.kind === 'image');

      const baseContent = description.trim() || title.trim() || t.clips.untitledClip;
      const normalizedMentions = mentionsText
        .split(/[\s,]+/)
        .map((m) => m.trim())
        .filter(Boolean)
        .map((m) => (m.startsWith('@') ? m : `@${m}`))
        .join(' ');
      const cleanedLocation = locationText.trim();
      const metaLines: string[] = [];
      if (normalizedMentions) metaLines.push(normalizedMentions);
      if (cleanedLocation) metaLines.push(`📍 ${cleanedLocation}`);
      const finalContent =
        metaLines.length > 0 ? `${baseContent}\n${metaLines.join(' · ')}` : baseContent;

      await createVibe({
        format: 'clip',
        title: title.trim() || description.trim().slice(0, 60) || t.clips.untitledClip,
        content: finalContent,
        mood: internalMood,
        visibility,
        backdropVariant,
        hashtags: extractHashtags(finalContent, hashtagsInput),
        captions: captionsText.trim() || undefined,
        allowComments,
        durationSeconds: Math.min(300, Math.max(1, Math.round(totalDuration))),
        aspectRatio,
        originalAudioVolume,
        segments: uploadedSegments,
        textLayers,
        stickerLayers,
        musicAttribution,
        pollConfig: pollConfig.enabled ? pollConfig : undefined,
        coverOverlay,
        posterUrlOverride: resolvedPosterUrl ?? primaryPhoto?.url,
        posterFile: !resolvedPosterUrl ? resolvedPosterFile : undefined,
        mediaPreviewUrl: resolvedPosterUrl ?? primaryVideo?.url ?? primaryPhoto?.url,
        draftIdToDelete: activeDraftId ?? undefined,
      });
      clearStudioAutosave();
      navigateToPath('/clips');
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : t.composer.saveError);
    } finally {
      setPublishing(false);
      setUploadProgressLabel(null);
    }
  };

  const handleExportPng = async () => {
    try {
      await exportStudioFramePng({
        title: title || description || 'vibely-frame',
        aspectRatio,
        backdropVariant,
        slots,
        totalDuration,
        currentTime,
        textLayers,
        stickerLayers,
        captionsText,
        captionStyle,
        subtitleCues,
        subtitleConfig,
        burnInCaptions: subtitleConfig.burnInOnExport,
        visualFx,
        exportQuality,
        posterUrl,
        coverOverlay,
        coverPreviewMode,
        musicAttribution,
        activeVideoElement: activeVideoRef.current,
      });
      showToast({
        title: t.studio.exportDoneToast || 'PNG frame downloaded',
        variant: 'success',
      });
    } catch {
      showToast({
        title: t.studio.exportErrorToast || 'Export failed',
        variant: 'error',
      });
    }
  };

  const handleStartModalRender = async (
    opts: StudioExportRenderOptions,
    onProgress: (pct: number) => void,
    signal: AbortSignal
  ): Promise<StudioExportResult> => {
    setIsPlaying(false);
    return exportStudioVideoWebm(
      {
        title: title || description || 'vibely-clip',
        aspectRatio: opts.aspectRatioOverride ?? aspectRatio,
        backdropVariant,
        slots,
        totalDuration,
        currentTime,
        textLayers,
        stickerLayers,
        captionsText,
        captionStyle,
        subtitleCues,
        subtitleConfig,
        burnInCaptions: opts.burnInCaptions ?? subtitleConfig.burnInOnExport,
        visualFx,
        exportQuality: opts.quality,
        exportFps: opts.fps,
        exportFormat: opts.format,
        bitrateMbpsOverride: opts.bitrateMbpsOverride,
        audioBitrateKbps: opts.audioBitrateKbps,
        codecPref: opts.codecPref,
        posterUrl,
        coverOverlay,
        coverPreviewMode: false,
        musicAttribution,
        activeVideoElement: activeVideoRef.current,
      },
      onProgress,
      { signal, autoDownload: false }
    );
  };

  const handleQuickExportImage = async (format: StudioImageExportFormat) => {
    setIsPlaying(false);
    setQuickExportBusy(true);
    try {
      const res = await exportStudioImage(
        {
          title: title || description || 'vibely-photo',
          aspectRatio,
          backdropVariant,
          slots,
          totalDuration,
          currentTime,
          textLayers,
          stickerLayers,
          captionsText,
          captionStyle,
          subtitleCues,
          subtitleConfig,
          burnInCaptions: subtitleConfig.burnInOnExport,
          visualFx,
          exportQuality,
          posterUrl,
          coverOverlay,
          coverPreviewMode: false,
          musicAttribution,
          activeVideoElement: activeVideoRef.current,
        },
        format,
        0.94
      );
      showToast({
        variant: 'success',
        title: isPl
          ? `Zapisano ${format.toUpperCase()} (${res.width}×${res.height})`
          : `Saved ${format.toUpperCase()} (${res.width}×${res.height})`,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: err instanceof Error ? err.message : isPl ? 'Nie udało się zapisać obrazu.' : 'Failed to export image.',
      });
    } finally {
      setQuickExportBusy(false);
    }
  };

  const handleMoveSegment = (id: string, dir: -1 | 1) => {
    pushUndoSnapshot();
    setSegments((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleDuplicateSegment = (id: string) => {
    if (segments.length >= 24) return;
    pushUndoSnapshot();
    setSegments((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx < 0 || prev.length >= 24) return prev;
      const source = prev[idx];
      const duplicate: StudioDraftSegment = {
        ...source,
        id: `seg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      };
      const copy = [...prev];
      copy.splice(idx + 1, 0, duplicate);
      setSelectedSegmentId(duplicate.id);
      return copy;
    });
  };

  const canSplitSelectedSegment = useMemo(() => {
    if (!selectedSegmentId || segments.length >= 24) return false;
    const slot = slots.find((s) => s.segment.id === selectedSegmentId);
    if (!slot || slot.segment.kind !== 'video') return false;
    const localPlayhead = currentTime - slot.startAt;
    return localPlayhead >= 0.6 && slot.effectiveDuration - localPlayhead >= 0.6;
  }, [selectedSegmentId, segments.length, slots, currentTime]);

  const handleSplitSegmentAtPlayhead = (id: string) => {
    const slot = slots.find((s) => s.segment.id === id);
    if (!slot || slot.segment.kind !== 'video' || segments.length >= 24) return;
    const localPlayhead = currentTime - slot.startAt;
    if (localPlayhead < 0.6 || slot.effectiveDuration - localPlayhead < 0.6) return;

    const seg = slot.segment;
    const rate = Math.min(3, Math.max(0.25, seg.playbackRate ?? 1));
    const origStart = seg.trimStart ?? 0;
    const origEnd = seg.trimEnd ?? seg.durationSeconds;
    const splitPointVideoSec = Number(
      Math.min(origEnd - 0.5, Math.max(origStart + 0.5, origStart + localPlayhead * rate)).toFixed(2)
    );

    pushUndoSnapshot();
    const firstPart: StudioDraftSegment = {
      ...seg,
      trimStart: origStart,
      trimEnd: splitPointVideoSec,
    };
    const secondPart: StudioDraftSegment = {
      ...seg,
      id: `seg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      trimStart: splitPointVideoSec,
      trimEnd: origEnd,
    };

    setSegments((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx < 0) return prev;
      const copy = [...prev];
      copy.splice(idx, 1, firstPart, secondPart);
      return copy;
    });
    setSelectedSegmentId(secondPart.id);
  };

  const handleDeleteSelectedItem = () => {
    if (activeTab === 'text' && selectedTextId) {
      pushUndoSnapshot();
      setTextLayers((prev) => prev.filter((l) => l.id !== selectedTextId));
      setSelectedTextId(null);
      return;
    }
    if (activeTab === 'stickers' && selectedStickerId) {
      pushUndoSnapshot();
      setStickerLayers((prev) => prev.filter((s) => s.id !== selectedStickerId));
      setSelectedStickerId(null);
      return;
    }
    if (selectedSegmentId) {
      pushUndoSnapshot();
      setSegments((prev) => prev.filter((s) => s.id !== selectedSegmentId));
      setSelectedSegmentId(null);
      return;
    }
    if (selectedTextId) {
      pushUndoSnapshot();
      setTextLayers((prev) => prev.filter((l) => l.id !== selectedTextId));
      setSelectedTextId(null);
      return;
    }
    if (selectedStickerId) {
      pushUndoSnapshot();
      setStickerLayers((prev) => prev.filter((s) => s.id !== selectedStickerId));
      setSelectedStickerId(null);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    if (viewMode !== 'editor') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') ||
        ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveDraft();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (coverPreviewMode) setCoverPreviewMode(false);
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentTime((prev) => Math.max(0, Number((prev - 1).toFixed(1))));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentTime((prev) => Math.min(totalDuration, Number((prev + 1).toFixed(1))));
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (selectedSegmentId && canSplitSelectedSegment) {
          e.preventDefault();
          handleSplitSegmentAtPlayhead(selectedSegmentId);
        }
      } else if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setIsMutedPreview((prev) => !prev);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedSegmentId || selectedTextId || selectedStickerId) {
          e.preventDefault();
          handleDeleteSelectedItem();
        }
      } else if (e.key === 'Escape' && previewModalOpen) {
        setPreviewModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    viewMode,
    coverPreviewMode,
    handleUndo,
    handleRedo,
    totalDuration,
    selectedSegmentId,
    selectedTextId,
    selectedStickerId,
    canSplitSelectedSegment,
    handleSplitSegmentAtPlayhead,
    handleDeleteSelectedItem,
    previewModalOpen,
  ]);


  const handleApplyEffectsToAll = (source: StudioDraftSegment) => {
    pushUndoSnapshot();
    setSegments((prev) =>
      prev.map((seg) => ({
        ...seg,
        filterPreset: source.filterPreset ?? 'none',
        brightness: source.brightness ?? 1,
        contrast: source.contrast ?? 1,
        saturation: source.saturation ?? 1,
      }))
    );
  };

  const NAV_ITEMS: Array<{ id: StudioNavTab; label: string; icon: React.ReactNode }> = [
    { id: 'studio', label: 'Studio', icon: <Home className="w-4 h-4" /> },
    { id: 'templates', label: isPl ? 'Szablony' : 'Templates', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'music', label: isPl ? 'Muzyka' : 'Music', icon: <Music2 className="w-4 h-4" /> },
    { id: 'projects', label: isPl ? 'Projekty' : 'Projects', icon: <FolderOpen className="w-4 h-4" /> },
    { id: 'profile', label: isPl ? 'Profil' : 'Profile', icon: <User className="w-4 h-4" /> },
  ];

  // Exact 12-tool editor toolbar with FREE / PRO tier flags
  const EDITOR_TOOLS: Array<{
    id: StudioTabId;
    label: string;
    icon: React.ReactNode;
    tier: 'free' | 'pro';
  }> = [
    { id: 'media', label: isPl ? 'Przytnij' : 'Trim', icon: <Scissors className="w-4 h-4" />, tier: 'free' },
    { id: 'music', label: isPl ? 'Muzyka' : 'Music', icon: <Music2 className="w-4 h-4" />, tier: 'free' },
    { id: 'text', label: isPl ? 'Tekst' : 'Text', icon: <Type className="w-4 h-4" />, tier: 'free' },
    { id: 'stickers', label: isPl ? 'Naklejki' : 'Stickers', icon: <Smile className="w-4 h-4" />, tier: 'free' },
    { id: 'effects', label: isPl ? 'Efekty' : 'Effects', icon: <Sparkles className="w-4 h-4" />, tier: 'free' },
    { id: 'captions', label: isPl ? 'Napisy' : 'Captions', icon: <Captions className="w-4 h-4" />, tier: 'free' },
    { id: 'filters', label: isPl ? 'Filtry' : 'Filters', icon: <SlidersHorizontal className="w-4 h-4" />, tier: 'free' },
    { id: 'layers', label: isPl ? 'Warstwy' : 'Layers', icon: <Layers className="w-4 h-4" />, tier: 'free' },
    { id: 'background', label: isPl ? 'Tło' : 'Canvas', icon: <Palette className="w-4 h-4" />, tier: 'free' },
    { id: 'speed', label: isPl ? 'Szybkość' : 'Speed', icon: <Gauge className="w-4 h-4" />, tier: 'free' },
    { id: 'volume', label: isPl ? 'Głośność' : 'Volume', icon: <Volume2 className="w-4 h-4" />, tier: 'free' },
    { id: 'aiEdit', label: 'AI Studio', icon: <Wand2 className="w-4 h-4" />, tier: 'pro' },
  ];

  const SECONDARY_TABS: Array<{
    id: StudioTabId;
    label: string;
    icon: React.ReactNode;
    tier: 'free' | 'pro';
  }> = [
    { id: 'transitions', label: isPl ? 'Przejścia' : 'Transitions', icon: <ArrowRightLeft className="w-3.5 h-3.5" />, tier: 'free' },
    { id: 'polls', label: isPl ? 'Ankieta' : 'Poll', icon: <BarChart3 className="w-3.5 h-3.5" />, tier: 'free' },
    { id: 'cover', label: isPl ? 'Okładka' : 'Cover', icon: <Camera className="w-3.5 h-3.5" />, tier: 'free' },
    { id: 'drafts', label: isPl ? 'Projekty' : 'Drafts', icon: <FolderOpen className="w-3.5 h-3.5" />, tier: 'free' },
    { id: 'publish', label: isPl ? 'Publikuj' : 'Publish', icon: <Rocket className="w-3.5 h-3.5" />, tier: 'free' },
  ];

  const activeToolMeta =
    EDITOR_TOOLS.find((item) => item.id === activeTab) ??
    SECONDARY_TABS.find((item) => item.id === activeTab) ??
    EDITOR_TOOLS[0];

  const closeAllOverlays = () => {
    setExportModalOpen(false);
    setPublishScreenOpen(false);
    setCreativeLibraryOpen(false);
    setPreviewModalOpen(false);
    setNavMenuOpen(false);
    setPremiumPreviewFeature(null);
    setHubRecorderOpen(false);
  };

  const selectEditorTool = (toolId: StudioTabId, openMobileSheet = true) => {
    // Single-panel rule: never stack multiple panels or modals at once
    closeAllOverlays();
    setActiveTab(toolId);
    if (toolId !== 'cover' && coverPreviewMode) setCoverPreviewMode(false);
    if (openMobileSheet && typeof window !== 'undefined' && window.innerWidth < 768) {
      setMobileSheetOpen(true);
    }
  };

  // Drag resize helper for Tablet & Desktop split panels
  const startPanelResize = (
    target: 'desktop-left' | 'desktop-right' | 'tablet',
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    const startX = e.clientX;
    const initialW =
      target === 'desktop-left'
        ? desktopLeftWidth
        : target === 'desktop-right'
        ? desktopRightWidth
        : tabletPanelWidth;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (target === 'desktop-left') {
        const next = Math.max(220, Math.min(380, Math.round(initialW + dx)));
        setDesktopLeftWidth(next);
        localStorage.setItem('vibely_studio_left_w', String(next));
      } else if (target === 'desktop-right') {
        const next = Math.max(300, Math.min(460, Math.round(initialW - dx)));
        setDesktopRightWidth(next);
        localStorage.setItem('vibely_studio_right_w', String(next));
      } else {
        const delta = tabletPanelSide === 'left' ? dx : -dx;
        const next = Math.max(310, Math.min(480, Math.round(initialW + delta)));
        setTabletPanelWidth(next);
        localStorage.setItem('vibely_studio_tablet_w', String(next));
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const toggleTabletPanelSide = () => {
    setTabletPanelSide((prev) => {
      const next = prev === 'right' ? 'left' : 'right';
      localStorage.setItem('vibely_studio_tablet_side', next);
      return next;
    });
  };

  const handleInspectorTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        'input, textarea, select, [role="slider"], .studio-scroll-x, [data-no-swipe="true"]'
      )
    ) {
      inspectorSwipeStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    if (!touch) return;
    inspectorSwipeStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleInspectorTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = inspectorSwipeStartRef.current;
    inspectorSwipeStartRef.current = null;
    if (!start) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.45) return;
    const toolOrder = EDITOR_TOOLS.map((item) => item.id);
    const idx = toolOrder.indexOf(activeTab);
    if (idx === -1) return;
    const nextIdx =
      dx < 0 ? Math.min(toolOrder.length - 1, idx + 1) : Math.max(0, idx - 1);
    if (nextIdx !== idx) {
      setActiveTab(toolOrder[nextIdx]);
      if (coverPreviewMode) setCoverPreviewMode(false);
    }
  };

  const handleStageDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setStageDragOver(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) void importMediaFiles(files);
  };

  const handleTimelineDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setTimelineDragOver(false);
    const segmentId = e.dataTransfer.getData('application/x-vibely-segment');
    if (segmentId) {
      handleDuplicateSegment(segmentId);
      return;
    }
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) void importMediaFiles(files);
  };

  if (loadingDraft) {
    return (
      <div className="vibely-studio-rounded min-h-[420px] flex items-center justify-center bg-[#0D0E12] rounded-[20px] border border-[#262A36]">
        <VibeLoader size="md" label={t.studio.draftsLoading} />
      </div>
    );
  }

  const savedStatusText = lastAutosaveAt
    ? `${isPl ? 'Zapisano' : 'Saved'} ${new Date(lastAutosaveAt).toLocaleTimeString(
        isPl ? 'pl-PL' : 'en-US',
        { hour: '2-digit', minute: '2-digit' }
      )}`
    : activeDraftId
    ? isPl
      ? 'Wersja robocza'
      : 'Draft'
    : isPl
    ? 'Nowy projekt'
    : 'New project';

  // Shared Stage Preview Block (Phone, Tablet & Desktop)
  const renderStageCanvas = (isDesktopStage = false) => (
    <div
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setStageDragOver(true);
        }
      }}
      onDragLeave={() => setStageDragOver(false)}
      onDrop={handleStageDrop}
      className={`relative rounded-[16px] border transition-colors ${
        stageDragOver
          ? 'border-[#8B5CF6] bg-[#8B5CF6]/8'
          : 'border-[#262A36] bg-[#090A0D]'
      } ${
        isDesktopStage
          ? 'h-full min-h-0 flex flex-col justify-between p-3 gap-2.5'
          : 'p-2.5 sm:p-3 flex flex-col items-center gap-2.5'
      }`}
    >
      {stageDragOver && (
        <div className="pointer-events-none absolute inset-2 z-40 rounded-[12px] border-2 border-dashed border-[#8B5CF6] bg-[#0D0E12]/80 flex flex-col items-center justify-center gap-1.5 text-white">
          <Upload className="w-6 h-6 text-[#A78BFA]" />
          <span className="text-xs font-semibold">
            {isPl ? 'Upuść pliki, aby dodać do filmu' : 'Drop media to add to project'}
          </span>
        </div>
      )}

      <div className={`w-full flex items-center justify-center ${isDesktopStage ? 'flex-1 min-h-0 overflow-hidden' : ''}`}>
        <div className={`w-full flex flex-col items-center ${isDesktopStage ? 'max-h-full' : ''}`}>
          <StudioStagePreview
            slots={slots}
            totalDuration={totalDuration}
            currentTime={currentTime}
            isPlaying={isPlaying}
            onTogglePlay={() => {
              if (coverPreviewMode) setCoverPreviewMode(false);
              setIsPlaying((p) => !p);
            }}
            onSeek={(sec) => setCurrentTime(sec)}
            aspectRatio={aspectRatio}
            backdropVariant={backdropVariant}
            originalAudioVolume={originalAudioVolume}
            showSafeGrid={showSafeGrid}
            isMutedPreview={isMutedPreview}
            onToggleMutePreview={() => setIsMutedPreview((m) => !m)}
            isLooping={isLooping}
            onToggleLoop={() => setIsLooping((l) => !l)}
            onStepTime={(delta) =>
              setCurrentTime((prev) =>
                Math.max(0, Math.min(totalDuration, Number((prev + delta).toFixed(2))))
              )
            }
            textLayers={textLayers}
            stickerLayers={stickerLayers}
            musicAttribution={musicAttribution}
            pollConfig={pollConfig}
            captionsText={captionsText}
            posterUrl={posterUrl}
            coverOverlay={coverOverlay}
            coverPreviewMode={coverPreviewMode}
            selectedTextId={selectedTextId}
            selectedStickerId={selectedStickerId}
            onSelectTextLayer={(id) => {
              setSelectedTextId(id);
              selectEditorTool('text', true);
            }}
            onSelectStickerLayer={(id) => {
              setSelectedStickerId(id);
              selectEditorTool('stickers', true);
            }}
            onMoveTextLayer={(id, posX, posY) =>
              setTextLayers((prev) =>
                prev.map((l) => (l.id === id ? { ...l, posX, posY } : l))
              )
            }
            onMoveStickerLayer={(id, posX, posY) =>
              setStickerLayers((prev) =>
                prev.map((s) => (s.id === id ? { ...s, posX, posY } : s))
              )
            }
            onMovePoll={(posX, posY) =>
              setPollConfig((prev) => ({ ...prev, posX, posY }))
            }
            onActiveVideoRefChange={(el) => {
              activeVideoRef.current = el;
            }}
            onPrevClip={handlePrevClip}
            onNextClip={handleNextClip}
            visualFx={visualFx}
            captionStyle={captionStyle}
            subtitleCues={subtitleCues}
            subtitleConfig={subtitleConfig}
            onMoveSubtitles={(posX, posY) =>
              handleChangeSubtitleConfig({ ...subtitleConfig, posX, posY })
            }
            compareOriginal={compareOriginal}
            hiddenTrackIds={hiddenTrackIds}
            smartCropMode={smartCropMode}
            previewQuality={previewQuality}
            motionTrack={motionTrack}
            onUpdateTextTransform={(id, patch) =>
              setTextLayers((prev) =>
                prev.map((l) => (l.id === id ? { ...l, ...patch } : l))
              )
            }
            onUpdateStickerTransform={(id, patch) =>
              setStickerLayers((prev) =>
                prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
              )
            }
          />
        </div>
      </div>

      {/* Quick Stage Bar: Aspect Ratio + Grid + Cover */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#262A36] shrink-0">
        <div className="inline-flex items-center rounded-[10px] border border-[#262A36] bg-[#14161C] p-0.5">
          {QUICK_ASPECT_RATIOS.map((ratio) => (
            <button
              key={ratio}
              type="button"
              onClick={() => {
                if (aspectRatio !== ratio) {
                  pushUndoSnapshot();
                  setAspectRatio(ratio);
                }
              }}
              className={`min-h-[30px] px-2.5 rounded-[8px] text-[10px] font-mono-tabular font-semibold cursor-pointer transition-colors ${
                aspectRatio === ratio
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-[#9AA2B2] hover:text-white'
              }`}
            >
              {ratio}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowSafeGrid((prev) => !prev)}
            title={showSafeGrid ? t.studio.safeZoneOff : t.studio.safeZoneOn}
            className={`min-h-[32px] px-2.5 rounded-[9px] border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
              showSafeGrid
                ? 'bg-[#8B5CF6]/18 border-[#8B5CF6]/55 text-[#C4B5FD]'
                : 'bg-[#14161C] border-[#262A36] text-[#9AA2B2] hover:text-white'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span>{isPl ? 'Siatka' : 'Grid'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setCoverPreviewMode((prev) => !prev);
              setIsPlaying(false);
            }}
            className={`min-h-[32px] px-2.5 rounded-[9px] border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
              coverPreviewMode
                ? 'bg-[#8B5CF6]/22 border-[#8B5CF6] text-white'
                : 'bg-[#14161C] border-[#262A36] text-[#9AA2B2] hover:text-white'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{isPl ? 'Okładka' : 'Cover'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  // Shared Active Tool Inspector Panel Body (reused across Phone sheet, Tablet side, Desktop right)
  const renderInspectorContent = () => (
    <div
      key={activeTab}
      onTouchStart={handleInspectorTouchStart}
      onTouchEnd={handleInspectorTouchEnd}
      className="studio-tool-fade space-y-4 overflow-x-hidden"
    >
      {(activeTab === 'media' || activeTab === 'photoVideo') && (
        <MediaPhotoVideoPanel
          mode={activeTab}
          projectClipId={projectClipId}
          aspectRatio={aspectRatio}
          onChangeAspectRatio={(r) => {
            pushUndoSnapshot();
            setAspectRatio(r);
          }}
          segments={segments}
          slots={slots}
          currentTime={currentTime}
          selectedSegmentId={selectedSegmentId}
          onSelectSegment={setSelectedSegmentId}
          onAddSegments={(newSegs) => {
            pushUndoSnapshot();
            setSegments((prev) => [...prev, ...newSegs]);
            if (newSegs[0]) setSelectedSegmentId(newSegs[0].id);
          }}
          onUpdateSegment={(id, patch) =>
            setSegments((prev) =>
              prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
            )
          }
          onMoveSegment={handleMoveSegment}
          onDuplicateSegment={handleDuplicateSegment}
          onSplitSegmentAtPlayhead={handleSplitSegmentAtPlayhead}
          onRemoveSegment={(id) => {
            pushUndoSnapshot();
            setSegments((prev) => prev.filter((s) => s.id !== id));
          }}
        />
      )}

      {activeTab === 'layers' && (
        <StudioLayersPanel
          language={studioLang}
          segments={segments}
          selectedSegmentId={selectedSegmentId}
          onSelectSegment={setSelectedSegmentId}
          onRemoveSegment={(id) => {
            pushUndoSnapshot();
            setSegments((prev) => prev.filter((s) => s.id !== id));
          }}
          textLayers={textLayers}
          selectedTextId={selectedTextId}
          onSelectText={setSelectedTextId}
          onRemoveText={(id) => {
            pushUndoSnapshot();
            setTextLayers((prev) => prev.filter((l) => l.id !== id));
          }}
          stickerLayers={stickerLayers}
          selectedStickerId={selectedStickerId}
          onSelectSticker={setSelectedStickerId}
          onRemoveSticker={(id) => {
            pushUndoSnapshot();
            setStickerLayers((prev) => prev.filter((s) => s.id !== id));
          }}
          subtitleCount={subtitleCues.length}
          musicAttribution={musicAttribution}
          onRemoveMusic={() => {
            pushUndoSnapshot();
            setMusicAttribution(undefined);
          }}
          activeEffectsCount={
            (visualFx.effectStack ?? []).filter((fx) => fx.enabled).length ||
            (visualFx.activeEffectId !== 'none' ? 1 : 0)
          }
          onJumpToTool={(tool) => selectEditorTool(tool, true)}
          trackStates={trackControls}
          onToggleTrackHidden={(trackId) =>
            setTrackControls((prev) => ({
              ...prev,
              [trackId]: {
                locked: Boolean(prev[trackId]?.locked),
                hidden: !prev[trackId]?.hidden,
              },
            }))
          }
          onToggleTrackLocked={(trackId) =>
            setTrackControls((prev) => ({
              ...prev,
              [trackId]: {
                locked: !prev[trackId]?.locked,
                hidden: Boolean(prev[trackId]?.hidden),
              },
            }))
          }
          onSeekTo={(sec) => {
            setIsPlaying(false);
            setCurrentTime(Math.max(0, Math.min(totalDuration || sec, sec)));
          }}
        />
      )}

      {(activeTab === 'effects' ||
        activeTab === 'filters' ||
        activeTab === 'transitions' ||
        activeTab === 'speed' ||
        activeTab === 'volume' ||
        activeTab === 'background') && (
        <EffectsAndFramingPanel
          section={activeTab}
          segments={segments}
          selectedSegmentId={selectedSegmentId}
          onSelectSegment={setSelectedSegmentId}
          onUpdateSegment={(id, patch) =>
            setSegments((prev) =>
              prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
            )
          }
          onApplyEffectsToAll={handleApplyEffectsToAll}
          visualFx={visualFx}
          onChangeVisualFx={(next) => {
            if (
              next.proFilterId !== visualFx.proFilterId ||
              next.activeEffectId !== visualFx.activeEffectId
            ) {
              pushUndoSnapshot();
            }
            setVisualFx(next);
          }}
          originalAudioVolume={originalAudioVolume}
          onChangeOriginalAudioVolume={setOriginalAudioVolume}
          musicVolume={musicAttribution?.volume ?? 0.6}
          onChangeMusicVolume={(val) =>
            setMusicAttribution((prev) => (prev ? { ...prev, volume: val } : prev))
          }
          hasMusic={Boolean(musicAttribution)}
          aspectRatio={aspectRatio}
          onChangeAspectRatio={(r) => {
            pushUndoSnapshot();
            setAspectRatio(r);
          }}
          backdropVariant={backdropVariant}
          onChangeBackdropVariant={setBackdropVariant}
          compareOriginal={compareOriginal}
          onChangeCompareOriginal={setCompareOriginal}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onOpenExportModal={() => {
            setMobileSheetOpen(false);
            closeAllOverlays();
            setExportModalOpen(true);
          }}
          onQuickExportImage={(fmt) => void handleQuickExportImage(fmt)}
          quickExportBusy={quickExportBusy}
          activeVideoElement={activeVideoRef.current}
          onOpenCreativeLibrary={(cat) => {
            setMobileSheetOpen(false);
            closeAllOverlays();
            setCreativeLibraryCategory(cat ?? 'effects');
            setCreativeLibraryOpen(true);
          }}
          isPremium={hasStudioPremium}
          onOpenPremium={() => navigateToPath('/premium')}
          onInspectPremiumFeature={setPremiumPreviewFeature}
        />
      )}

      {activeTab === 'music' && (
        <MusicPanel
          originalAudioVolume={originalAudioVolume}
          onChangeOriginalAudioVolume={setOriginalAudioVolume}
          musicAttribution={musicAttribution}
          onChangeMusicAttribution={setMusicAttribution}
        />
      )}

      {(activeTab === 'text' || activeTab === 'stickers') && (
        <TextAndStickersPanel
          mode={activeTab}
          totalDuration={totalDuration}
          currentTime={currentTime}
          textLayers={textLayers}
          selectedTextId={selectedTextId}
          onSelectTextId={setSelectedTextId}
          onAddTextLayer={(layer) => {
            pushUndoSnapshot();
            setTextLayers((prev) => [...prev, layer]);
            setSelectedTextId(layer.id);
          }}
          onUpdateTextLayer={(id, patch) =>
            setTextLayers((prev) =>
              prev.map((l) => (l.id === id ? { ...l, ...patch } : l))
            )
          }
          onRemoveTextLayer={(id) => {
            pushUndoSnapshot();
            setTextLayers((prev) => prev.filter((l) => l.id !== id));
          }}
          stickerLayers={stickerLayers}
          selectedStickerId={selectedStickerId}
          onSelectStickerId={setSelectedStickerId}
          onAddStickerLayer={(st) => {
            pushUndoSnapshot();
            setStickerLayers((prev) => [...prev, st]);
            setSelectedStickerId(st.id);
          }}
          onUpdateStickerLayer={(id, patch) =>
            setStickerLayers((prev) =>
              prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
            )
          }
          onRemoveStickerLayer={(id) => {
            pushUndoSnapshot();
            setStickerLayers((prev) => prev.filter((s) => s.id !== id));
          }}
        />
      )}

      {activeTab === 'aiEdit' && (
        <StudioAiEditPanel
          language={studioLang}
          isPremium={hasStudioPremium}
          onOpenPremium={() => navigateToPath('/premium')}
          onInspectPremiumFeature={setPremiumPreviewFeature}
          segments={segments}
          slots={slots}
          totalDuration={totalDuration}
          aspectRatio={aspectRatio}
          showSafeGrid={showSafeGrid}
          hasTextLayers={textLayers.length > 0}
          musicAttribution={musicAttribution}
          subtitleCues={subtitleCues}
          title={title}
          description={description}
          captionsText={captionsText}
          mood={internalMood}
          targetDurationSec={targetDurationSec}
          onChangeTargetDurationSec={setTargetDurationSec}
          onApplyVariant={handleApplyAiEditVariant}
          onApplyScriptToCaptions={(formatted) => {
            setCaptionsText(formatted);
            setActiveTab('captions');
            showToast({
              variant: 'success',
              title: isPl ? 'Dodano scenariusz do napisów!' : 'Script added to captions!',
            });
          }}
          onApplyHookTextLayer={(hookText) => {
            pushUndoSnapshot();
            const id = `txt_${Date.now().toString(36)}`;
            setTextLayers((prev) => [
              ...prev,
              {
                id,
                text: hookText,
                startTime: 0,
                endTime: Math.min(Math.max(totalDuration, 3.5), 3.5),
                posX: 50,
                posY: 22,
                fontSize: 22,
                color: '#FFFFFF',
                fontStyle: 'display',
                bgStyle: 'pill',
                shadowStyle: 'soft',
                animation: 'pop',
              },
            ]);
            setSelectedTextId(id);
            showToast({
              variant: 'success',
              title: isPl ? 'Dodano hook na początek filmu!' : 'Hook added at start!',
            });
          }}
          onApplyChaptersToDescription={(chaptersText, markersList) => {
            setDescription((prev) =>
              prev.trim() ? `${prev.trim()}\n\n${chaptersText}` : chaptersText
            );
            if (markersList && markersList.length > 0) {
              setMarkers((prev) => {
                const added: TimelineMarker[] = markersList.map((m, idx) => ({
                  id: `mk_ch_${Date.now().toString(36)}_${idx}`,
                  time: Number(Math.max(0, Math.min(totalDuration || m.timeSec, m.timeSec)).toFixed(2)),
                  label: m.label,
                  color: pickMarkerColor(prev.length + idx),
                }));
                return [...prev, ...added];
              });
            }
            showToast({
              variant: 'success',
              title:
                markersList && markersList.length > 0
                  ? isPl
                    ? 'Dodano rozdziały do opisu i markery na oś czasu!'
                    : 'Chapters added to description and timeline markers!'
                  : isPl
                    ? 'Dodano rozdziały do opisu!'
                    : 'Chapters added to description!',
            });
          }}
          onApplyAiTitle={setTitle}
          onApplyAiDescription={setDescription}
          onApplyAiHashtags={handleAppendAiHashtags}
          onReorderSegmentsByIds={(orderedIds) => {
            pushUndoSnapshot();
            setSegments((prev) => {
              const byId = new Map(prev.map((s) => [s.id, s]));
              const reordered: StudioDraftSegment[] = [];
              orderedIds.forEach((id) => {
                const seg = byId.get(id);
                if (seg) {
                  reordered.push(seg);
                  byId.delete(id);
                }
              });
              byId.forEach((seg) => reordered.push(seg));
              return reordered;
            });
            showToast({
              variant: 'success',
              title: isPl
                ? 'Zastosowano nową kolejność ujęć AI!'
                : 'Applied AI shot order!',
            });
          }}
          onApplyMarker={(timeSec, label) => {
            setMarkers((prev) => [
              ...prev,
              {
                id: `mk_ai_${Date.now().toString(36)}_${prev.length}`,
                time: Number(Math.max(0, Math.min(totalDuration || timeSec, timeSec)).toFixed(2)),
                label,
                color: pickMarkerColor(prev.length),
              },
            ]);
            showToast({
              variant: 'success',
              title: isPl
                ? `Dodano marker: ${label}`
                : `Added marker: ${label}`,
            });
          }}
          onApplyAudioDucking={(musicVolume, enabled) => {
            if (!musicAttribution) {
              showToast({
                variant: 'info',
                title: isPl
                  ? 'Najpierw dodaj podkład muzyczny w zakładce Muzyka.'
                  : 'Add a music track first in the Music tab.',
              });
              return;
            }
            pushUndoSnapshot();
            setMusicAttribution((prev) =>
              prev
                ? {
                    ...prev,
                    volume: musicVolume,
                    duckOriginalAudio: enabled,
                  }
                : prev
            );
            showToast({
              variant: 'success',
              title: enabled
                ? isPl
                  ? `Włączono AI Audio Ducking (muzyka ${Math.round(musicVolume * 100)}%)`
                  : `Enabled AI Audio Ducking (music ${Math.round(musicVolume * 100)}%)`
                : isPl
                  ? 'Wyłączono AI Audio Ducking'
                  : 'Disabled AI Audio Ducking',
            });
          }}
          onApplyVoiceCleanup={(presetLabel, targetOriginalVolume) => {
            pushUndoSnapshot();
            setOriginalAudioVolume(Math.max(0, Math.min(1.5, targetOriginalVolume)));
            showToast({
              variant: 'success',
              title: isPl
                ? `Zastosowano profil głosu: ${presetLabel}`
                : `Applied voice profile: ${presetLabel}`,
            });
          }}
          onApplyReframe={(ratio, cropMode) => {
            pushUndoSnapshot();
            setAspectRatio(ratio);
            setSmartCropMode(cropMode);
            showToast({
              variant: 'success',
              title: isPl
                ? `Zmieniono kadr na ${ratio} (${cropMode})`
                : `Reframed to ${ratio} (${cropMode})`,
            });
          }}
          onOpenCaptionsTab={() => selectEditorTool('captions', true)}
          onEnableSafeGrid={() => {
            setShowSafeGrid(true);
            showToast({
              variant: 'info',
              title: isPl
                ? 'Włączono siatkę bezpiecznych stref'
                : 'Safe-zone grid enabled',
            });
          }}
        />
      )}

      {(activeTab === 'polls' || activeTab === 'captions' || activeTab === 'cover') && (
        <PollsCaptionsCoverPanel
          mode={activeTab}
          totalDuration={totalDuration}
          currentTime={currentTime}
          onSeek={(sec) => setCurrentTime(sec)}
          pollConfig={pollConfig}
          onChangePollConfig={setPollConfig}
          captionsText={captionsText}
          onChangeCaptionsText={setCaptionsText}
          captionStyle={captionStyle}
          onChangeCaptionStyle={setCaptionStyle}
          subtitleCues={subtitleCues}
          onChangeSubtitleCues={handleChangeSubtitleCues}
          subtitleConfig={subtitleConfig}
          onChangeSubtitleConfig={handleChangeSubtitleConfig}
          onOpenExportModal={() => {
            setMobileSheetOpen(false);
            closeAllOverlays();
            setExportModalOpen(true);
          }}
          selectedSegment={selectedSegment}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          segments={segments}
          title={title}
          mood={internalMood}
          musicTitle={musicAttribution?.title}
          onApplyAiTitle={setTitle}
          onApplyAiDescription={setDescription}
          onApplyAiHashtags={handleAppendAiHashtags}
          posterUrl={posterUrl}
          onSetPoster={(url, file) => {
            setPosterUrl(url);
            setPosterFile(file);
          }}
          coverOverlay={coverOverlay}
          onChangeCoverOverlay={setCoverOverlay}
          backdropVariant={backdropVariant}
          onChangeBackdropVariant={setBackdropVariant}
          coverPreviewMode={coverPreviewMode}
          onToggleCoverPreview={() => {
            setCoverPreviewMode((prev) => !prev);
            setIsPlaying(false);
          }}
          activeVideoElement={activeVideoRef.current}
          isPremium={hasStudioPremium}
          onOpenPremium={() => navigateToPath('/premium')}
          onInspectPremiumFeature={setPremiumPreviewFeature}
        />
      )}

      {(activeTab === 'drafts' || activeTab === 'publish') && (
        <DraftsAndPublishPanel
          mode={activeTab}
          activeDraftId={activeDraftId}
          savingDraft={savingDraft}
          onSaveDraft={handleSaveDraft}
          onLoadDraft={applyDraftToStudio}
          onDuplicateDraft={handleDuplicateDraft}
          onClearedDraftId={(deletedId) => {
            if (activeDraftId === deletedId) setActiveDraftId(null);
            setHubDrafts((prev) => prev.filter((d) => d.id !== deletedId));
          }}
          title={title}
          onChangeTitle={setTitle}
          description={description}
          onChangeDescription={setDescription}
          hashtagsInput={hashtagsInput}
          onChangeHashtagsInput={setHashtagsInput}
          locationText={locationText}
          onChangeLocationText={setLocationText}
          mentionsText={mentionsText}
          onChangeMentionsText={setMentionsText}
          exportQuality={exportQuality}
          onChangeExportQuality={handleChangeExportQuality}
          captionsText={captionsText}
          mood={internalMood}
          visibility={visibility}
          onChangeVisibility={setVisibility}
          allowComments={allowComments}
          onChangeAllowComments={setAllowComments}
          segments={segments}
          totalDuration={totalDuration}
          posterUrl={posterUrl}
          musicAttribution={musicAttribution}
          pollConfig={pollConfig}
          publishing={publishing}
          uploadProgressLabel={uploadProgressLabel}
          publishError={publishError}
          onPublish={handlePublish}
        />
      )}
    </div>
  );

  // Shared Multi-Track Timeline with drag-and-drop import/duplicate
  const renderTimeline = () => (
    <div
      onDragOver={(e) => {
        if (
          e.dataTransfer.types.includes('Files') ||
          e.dataTransfer.types.includes('application/x-vibely-segment')
        ) {
          e.preventDefault();
          setTimelineDragOver(true);
        }
      }}
      onDragLeave={() => setTimelineDragOver(false)}
      onDrop={handleTimelineDrop}
      className={`rounded-[16px] transition-colors ${
        timelineDragOver ? 'ring-2 ring-[#8B5CF6]' : ''
      }`}
    >
      <StudioTimeline
        slots={slots}
        totalDuration={totalDuration}
        currentTime={currentTime}
        isPlaying={isPlaying}
        onTogglePlay={() => {
          if (coverPreviewMode) setCoverPreviewMode(false);
          setIsPlaying((p) => !p);
        }}
        onSeek={(sec) => setCurrentTime(sec)}
        selectedSegmentId={selectedSegmentId}
        onSelectSegment={(segId, startAt) => {
          setSelectedSegmentId(segId);
          setCurrentTime(startAt);
        }}
        textLayers={textLayers}
        selectedTextId={selectedTextId}
        onSelectTextLayer={(id, startTime) => {
          setSelectedTextId(id);
          setCurrentTime(startTime);
          selectEditorTool('text', true);
        }}
        stickerLayers={stickerLayers}
        selectedStickerId={selectedStickerId}
        onSelectStickerLayer={(id, startTime) => {
          setSelectedStickerId(id);
          setCurrentTime(startTime);
          selectEditorTool('stickers', true);
        }}
        pollConfig={pollConfig}
        onFocusPollTab={() => selectEditorTool('polls', true)}
        musicAttribution={musicAttribution}
        captionsText={captionsText}
        subtitleCues={subtitleCues}
        onChangeSubtitleCues={handleChangeSubtitleCues}
        onFocusMusicTab={() => selectEditorTool('music', true)}
        onFocusCaptionsTab={() => selectEditorTool('captions', true)}
        onFocusEffectsTab={() => selectEditorTool('effects', true)}
        onFocusVolumeTab={() => selectEditorTool('volume', true)}
        activeEffectLabel={visualFx.activeEffectId}
        originalAudioVolume={originalAudioVolume}
        isMutedPreview={isMutedPreview}
        onToggleMutePreview={() => setIsMutedPreview((m) => !m)}
        isLooping={isLooping}
        onToggleLoop={() => setIsLooping((l) => !l)}
        canSplitSelectedSegment={canSplitSelectedSegment}
        hasSelectedSegment={Boolean(selectedSegmentId)}
        hasSelectedItem={Boolean(selectedSegmentId || selectedTextId || selectedStickerId)}
        onSplitSelectedSegment={() => {
          if (selectedSegmentId) handleSplitSegmentAtPlayhead(selectedSegmentId);
        }}
        onDuplicateSelectedSegment={() => {
          if (selectedSegmentId) handleDuplicateSegment(selectedSegmentId);
        }}
        onDeleteSelectedItem={handleDeleteSelectedItem}
        isPremium={hasStudioPremium}
        trackControls={trackControls}
        onToggleTrackLock={(trackId) =>
          setTrackControls((prev) => ({
            ...prev,
            [trackId]: {
              locked: !prev[trackId]?.locked,
              hidden: Boolean(prev[trackId]?.hidden),
            },
          }))
        }
        onToggleTrackHidden={(trackId) =>
          setTrackControls((prev) => ({
            ...prev,
            [trackId]: {
              locked: Boolean(prev[trackId]?.locked),
              hidden: !prev[trackId]?.hidden,
            },
          }))
        }
        magneticSnap={magneticSnap}
        onToggleMagneticSnap={() => setMagneticSnap((v) => !v)}
        markers={markers}
        onAddMarkerAtPlayhead={() => {
          const next: TimelineMarker = {
            id: `mk_${Date.now().toString(36)}`,
            time: Number(currentTime.toFixed(2)),
            label: `${isPl ? 'Marker' : 'Marker'} ${markers.length + 1}`,
            color: pickMarkerColor(markers.length),
          };
          setMarkers((prev) => [...prev, next]);
          showToast({
            variant: 'success',
            title: isPl ? `Dodano marker (${formatStudioTime(currentTime, true)})` : `Added marker (${formatStudioTime(currentTime, true)})`,
          });
        }}
        groups={groups}
        extraTracksExpanded={extraTracksExpanded}
        onToggleExtraTracks={() => setExtraTracksExpanded((v) => !v)}
        onOpenPremiumPreview={(featureId) => setPremiumPreviewFeature(featureId)}
        onMoveSegmentByDelta={handleMoveSegment}
        onFocusStickersTab={() => selectEditorTool('stickers', true)}
        proToolsSlot={
          <StudioProToolsBar
            language={studioLang}
            isPremium={hasStudioPremium}
            currentTime={currentTime}
            totalDuration={totalDuration}
            activeBpm={activeBpm}
            hasSelectedSegment={Boolean(selectedSegmentId)}
            hasSelectedText={Boolean(selectedTextId)}
            segmentCount={segments.length}
            onSnapToBeat={() => {
              if (activeBpm <= 0) return;
              const interval = 60 / activeBpm;
              const snapped = Math.min(totalDuration, Math.max(0, Math.round(currentTime / interval) * interval));
              setCurrentTime(Number(snapped.toFixed(2)));
            }}
            onSmartBeatSync={(beatsPerClip) => {
              if (activeBpm <= 0 || segments.length === 0) return;
              pushUndoSnapshot();
              setSegments((prev) => computeBeatSyncTrimPlan(prev, activeBpm, beatsPerClip));
              showToast({
                variant: 'success',
                title: isPl
                  ? `Zsynchronizowano cięcia co ${beatsPerClip} uderzenia (${activeBpm} BPM).`
                  : `Aligned cuts every ${beatsPerClip} beats (${activeBpm} BPM).`,
              });
            }}
            sceneSuggestions={sceneSuggestions}
            onRunSceneDetection={() => {
              const found = detectSceneCutSuggestions(slots, totalDuration);
              setSceneSuggestions(found);
              showToast({
                variant: 'info',
                title:
                  found.length > 0
                    ? isPl
                      ? `Wykryto ${found.length} potencjalnych zmian scen.`
                      : `Detected ${found.length} scene cut points.`
                    : isPl
                    ? 'Dodaj więcej klipów, aby wykryć zmiany scen.'
                    : 'Add more clips to detect scene changes.',
              });
            }}
            onApplySceneMarkers={(items) => {
              const added: TimelineMarker[] = items.map((s, idx) => ({
                id: `mk_sc_${Date.now().toString(36)}_${idx}`,
                time: s.timeSec,
                label: isPl ? s.labelPl : s.labelEn,
                color: '#F5C451',
              }));
              setMarkers((prev) => [...prev, ...added]);
              showToast({
                variant: 'success',
                title: isPl ? `Dodano ${added.length} markerów scen.` : `Added ${added.length} scene markers.`,
              });
            }}
            silenceGaps={silenceGaps}
            silenceScanning={silenceScanning}
            onRunSilenceDetection={async () => {
              setSilenceScanning(true);
              try {
                const videoSeg = segments.find((s) => s.kind === 'video');
                const found = await detectAudioSilences(videoSeg?.url, totalDuration);
                setSilenceGaps(found);
                showToast({
                  variant: 'info',
                  title:
                    found.length > 0
                      ? isPl
                        ? `Znaleziono ${found.length} fragmentów ciszy.`
                        : `Found ${found.length} silence gaps.`
                      : isPl
                      ? 'Nie wykryto dłuższej ciszy.'
                      : 'No long silence gaps found.',
                });
              } finally {
                setSilenceScanning(false);
              }
            }}
            onAddMarkerAt={(time, label) => {
              setMarkers((prev) => [
                ...prev,
                {
                  id: `mk_${Date.now().toString(36)}_${prev.length}`,
                  time: Number(time.toFixed(2)),
                  label,
                  color: pickMarkerColor(prev.length),
                },
              ]);
            }}
            smartCropMode={smartCropMode}
            onChangeSmartCropMode={(mode) => setSmartCropMode(mode)}
            motionTrack={motionTrack}
            onChangeMotionTrack={setMotionTrack}
            groups={groups}
            selectedItemId={selectedSegmentId || selectedTextId || selectedStickerId}
            onToggleGroupSelected={() => {
              const targetId = selectedSegmentId || selectedTextId || selectedStickerId;
              if (!targetId) return;
              const existing = groups.find((g) => g.memberIds.includes(targetId));
              if (existing) {
                setGroups((prev) =>
                  prev
                    .map((g) =>
                      g.id === existing.id
                        ? { ...g, memberIds: g.memberIds.filter((id) => id !== targetId) }
                        : g
                    )
                    .filter((g) => g.memberIds.length > 0)
                );
                return;
              }
              setGroups((prev) => {
                if (prev.length === 0) {
                  return [
                    {
                      id: `grp_${Date.now().toString(36)}`,
                      label: `${isPl ? 'Grupa' : 'Group'} 1`,
                      color: pickGroupColor(0),
                      memberIds: [targetId],
                    },
                  ];
                }
                const last = prev[prev.length - 1];
                return prev.map((g) =>
                  g.id === last.id ? { ...g, memberIds: [...g.memberIds, targetId] } : g
                );
              });
            }}
            onDissolveGroup={(groupId) =>
              setGroups((prev) => prev.filter((g) => g.id !== groupId))
            }
            copiedStyle={copiedStyle}
            onCopySelectedStyle={() => {
              if (activeTab === 'text' && selectedTextId) {
                const layer = textLayers.find((l) => l.id === selectedTextId);
                if (!layer) return;
                setCopiedStyle({
                  kind: 'text',
                  label: isPl ? `Tekst „${layer.text.slice(0, 14)}”` : `Text "${layer.text.slice(0, 14)}"`,
                  color: layer.color,
                  bgStyle: layer.bgStyle,
                  fontStyle: layer.fontStyle,
                  fontSize: layer.fontSize,
                  textShadow: layer.shadowStyle,
                  uppercase: layer.uppercase,
                });
                showToast({ variant: 'success', title: isPl ? 'Skopiowano styl tekstu.' : 'Copied text style.' });
                return;
              }
              const seg = segments.find((s) => s.id === selectedSegmentId);
              if (!seg) return;
              setCopiedStyle({
                kind: 'clip',
                label: isPl ? `Styl klipu (${seg.filterPreset || 'none'})` : `Clip style (${seg.filterPreset || 'none'})`,
                filterPreset: seg.filterPreset || 'none',
                brightness: seg.brightness ?? 1,
                contrast: seg.contrast ?? 1,
                saturation: seg.saturation ?? 1,
                transition: seg.transition,
                visualFx,
              });
              showToast({ variant: 'success', title: isPl ? 'Skopiowano styl klipu i kolorów.' : 'Copied clip & color style.' });
            }}
            onPasteStyleToSelected={() => {
              if (!copiedStyle) return;
              pushUndoSnapshot();
              if (copiedStyle.kind === 'text' && selectedTextId) {
                setTextLayers((prev) =>
                  prev.map((l) =>
                    l.id === selectedTextId
                      ? {
                          ...l,
                          color: copiedStyle.color,
                          bgStyle: copiedStyle.bgStyle,
                          fontStyle: copiedStyle.fontStyle,
                          fontSize: copiedStyle.fontSize,
                          shadowStyle: copiedStyle.textShadow,
                          uppercase: copiedStyle.uppercase,
                        }
                      : l
                  )
                );
                showToast({ variant: 'success', title: isPl ? 'Wklejono styl tekstu.' : 'Pasted text style.' });
                return;
              }
              if (copiedStyle.kind === 'clip' && selectedSegmentId) {
                setSegments((prev) =>
                  prev.map((s) =>
                    s.id === selectedSegmentId
                      ? {
                          ...s,
                          filterPreset: copiedStyle.filterPreset,
                          brightness: copiedStyle.brightness,
                          contrast: copiedStyle.contrast,
                          saturation: copiedStyle.saturation,
                          transition: copiedStyle.transition ?? s.transition,
                        }
                      : s
                  )
                );
                setVisualFx(copiedStyle.visualFx);
                showToast({ variant: 'success', title: isPl ? 'Wklejono styl do klipu.' : 'Pasted style to clip.' });
              }
            }}
            onPasteStyleToAllClips={() => {
              if (!copiedStyle || copiedStyle.kind !== 'clip') return;
              pushUndoSnapshot();
              setSegments((prev) =>
                prev.map((s) => ({
                  ...s,
                  filterPreset: copiedStyle.filterPreset,
                  brightness: copiedStyle.brightness,
                  contrast: copiedStyle.contrast,
                  saturation: copiedStyle.saturation,
                }))
              );
              setVisualFx(copiedStyle.visualFx);
              showToast({
                variant: 'success',
                title: isPl ? 'Zastosowano styl na wszystkich klipach.' : 'Applied style to all clips.',
              });
            }}
            markers={markers}
            onSeek={(sec) => setCurrentTime(sec)}
            onDeleteMarker={(id) => setMarkers((prev) => prev.filter((m) => m.id !== id))}
            versions={versions}
            onSaveVersion={(label) => {
              const snap: TimelineVersionSnapshot = {
                id: `ver_${Date.now().toString(36)}`,
                label,
                savedAt: Date.now(),
                segmentCount: segments.length,
                totalDuration,
                payload: {
                  aspectRatio,
                  backdropVariant,
                  segments: segments.map((s) => ({ ...s })),
                  textLayers: textLayers.map((l) => ({ ...l })),
                  stickerLayers: stickerLayers.map((s) => ({ ...s })),
                  pollConfig,
                  visualFx,
                  captionStyle,
                  captionsText,
                  markers,
                  groups,
                },
              };
              setVersions((prev) => [snap, ...prev].slice(0, 12));
              showToast({ variant: 'success', title: isPl ? `Zapisano wersję „${label}”.` : `Saved version "${label}".` });
            }}
            onRestoreVersion={(snapshot) => {
              pushUndoSnapshot();
              setAspectRatio(snapshot.payload.aspectRatio);
              setBackdropVariant(snapshot.payload.backdropVariant);
              setSegments(snapshot.payload.segments.map((s) => ({ ...s })));
              setTextLayers(snapshot.payload.textLayers.map((l) => ({ ...l })));
              setStickerLayers(snapshot.payload.stickerLayers.map((s) => ({ ...s })));
              setPollConfig(snapshot.payload.pollConfig);
              setVisualFx(snapshot.payload.visualFx);
              setCaptionStyle(snapshot.payload.captionStyle);
              setCaptionsText(snapshot.payload.captionsText);
              setMarkers(snapshot.payload.markers);
              setGroups(snapshot.payload.groups);
              showToast({
                variant: 'info',
                title: isPl ? `Przywrócono wersję „${snapshot.label}”.` : `Restored version "${snapshot.label}".`,
              });
            }}
            onDeleteVersion={(id) => setVersions((prev) => prev.filter((v) => v.id !== id))}
            previewQuality={previewQuality}
            onChangePreviewQuality={setPreviewQuality}
            onOpenPremiumPreview={(featureId) => setPremiumPreviewFeature(featureId)}
          />
        }
      />
    </div>
  );

  // Scrollable Tool Dock Buttons (used on Phone bottom dock & Tablet strip)
  const renderToolStripButtons = (compact = false) =>
    [...EDITOR_TOOLS, ...SECONDARY_TABS].map((tool) => {
      const active = activeTab === tool.id;
      const isPro = tool.tier === 'pro';
      return (
        <button
          key={tool.id}
          type="button"
          onClick={() => selectEditorTool(tool.id, true)}
          className={`relative flex flex-col items-center justify-center gap-1 rounded-[12px] font-semibold cursor-pointer active:scale-95 transition-all whitespace-nowrap shrink-0 touch-manipulation ${
            compact
              ? 'min-w-[62px] min-h-[52px] px-2 py-1.5 text-[10px]'
              : 'min-w-[64px] min-h-[52px] px-2.5 py-1.5 text-[10px]'
          } ${
            active
              ? 'bg-[#8B5CF6] text-white'
              : isPro
              ? 'text-[#F5C451] hover:bg-[#1B1E26]'
              : 'text-[#9AA2B2] hover:text-white hover:bg-[#1B1E26]'
          }`}
        >
          {isPro && (
            <span
              aria-label="Premium"
              title="Premium"
              className="absolute top-1 right-1 text-[#F5C451]"
            >
              <Crown className="w-2.5 h-2.5" />
            </span>
          )}
          {tool.icon}
          <span>{tool.label}</span>
        </button>
      );
    });

  // Vertical Tool Rail (shared by Tablet side panel & Desktop far-left rail)
  const renderVerticalToolRail = (withLabels = true) => (
    <div className="flex flex-col gap-1 p-1.5 overflow-y-auto no-scrollbar shrink-0 bg-[#111318] border-[#262A36]">
      {[...EDITOR_TOOLS, ...SECONDARY_TABS].map((tool) => {
        const active = activeTab === tool.id;
        const isPro = tool.tier === 'pro';
        return (
          <button
            key={tool.id}
            type="button"
            title={tool.label}
            aria-label={tool.label}
            onClick={() => selectEditorTool(tool.id, false)}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-[10px] font-semibold cursor-pointer transition-colors shrink-0 touch-manipulation ${
              withLabels ? 'w-[60px] min-h-[48px] px-1 py-1.5 text-[9px]' : 'w-[44px] h-[44px]'
            } ${
              active
                ? 'bg-[#8B5CF6] text-white'
                : isPro
                ? 'text-[#F5C451] hover:bg-[#1B1E26]'
                : 'text-[#9AA2B2] hover:text-white hover:bg-[#1B1E26]'
            }`}
          >
            {isPro && (
              <span
                aria-label="Premium"
                className="absolute top-1 right-1 text-[#F5C451]"
              >
                <Crown className="w-2.5 h-2.5" />
              </span>
            )}
            {tool.icon}
            {withLabels && <span className="truncate max-w-full leading-tight">{tool.label}</span>}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="vibely-studio-rounded w-full max-w-full min-h-[calc(100dvh-3.75rem)] md:min-h-[calc(100dvh-4.25rem)] md:rounded-[18px] bg-[#0D0E12] text-[#F4F5F8] md:border md:border-[#262A36] overflow-x-hidden flex flex-col">
      {/* Hidden multi-file picker shared by Hub & Library */}
      <input
        ref={hubFileInputRef}
        type="file"
        multiple
        accept="video/*,image/*"
        className="hidden"
        onChange={(e) => void handleHubImportFiles(e)}
      />

      {viewMode === 'hub' ? (
        /* ==================== HUB MODE ==================== */
        <div className="flex-1 flex flex-col">
          {/* Clean 3-zone Hub Top Bar */}
          <header className="sticky top-0 z-20 flex items-center justify-between gap-4 px-3.5 sm:px-6 h-14 bg-[#111318]/95 border-b border-[#262A36]">
            {/* Zone 1: Brand Wordmark */}
            <div className="flex items-center gap-2.5 min-w-0 shrink-0">
              <div className="w-8 h-8 rounded-[10px] bg-[#8B5CF6] flex items-center justify-center shrink-0">
                <Film className="w-4 h-4 text-white" />
              </div>
              <span className="font-display text-base font-bold tracking-tight text-[#F4F5F8] whitespace-nowrap">
                Vibely Studio
              </span>
            </div>

            {/* Zone 2: 5 Main Tabs (Tablet & Desktop) */}
            <nav
              aria-label="Vibely Studio"
              className="hidden md:flex items-center gap-1 text-sm font-medium"
            >
              {NAV_ITEMS.map((item) => {
                const active = navTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setNavTab(item.id)}
                    className={`min-h-[36px] px-3 rounded-[10px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'text-white bg-[#1B1E26] border border-[#8B5CF6]/45'
                        : 'text-[#9AA2B2] hover:text-[#F4F5F8] border border-transparent'
                    }`}
                  >
                    <span className={active ? 'text-[#A78BFA]' : ''}>{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Create + Secondary Menu */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={resetToBlankProject}
                className="hidden sm:inline-flex min-h-[36px] px-3.5 rounded-[10px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isPl ? 'Utwórz projekt' : 'Create project'}</span>
              </button>
              <button
                type="button"
                onClick={() => setNavMenuOpen(true)}
                aria-label={isPl ? 'Otwórz menu Studio' : 'Open Studio menu'}
                className="min-w-[40px] min-h-[40px] rounded-[10px] bg-[#1B1E26] border border-[#262A36] hover:border-[#8B5CF6]/60 text-[#F4F5F8] inline-flex items-center justify-center cursor-pointer transition-colors"
              >
                <Menu className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Hub Body */}
          <div className="flex-1 px-3.5 sm:px-6 pt-4 sm:pt-6 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:pb-8">
            {navTab === 'studio' && (
              <StudioHomeHub
                language={studioLang}
                drafts={hubDrafts}
                draftsLoading={hubDraftsLoading}
                autosaveSnapshot={pendingAutosave}
                onStartRecord={() => setHubRecorderOpen(true)}
                onTriggerImport={() => hubFileInputRef.current?.click()}
                onOpenTemplates={() => setNavTab('templates')}
                onNewBlankProject={resetToBlankProject}
                onOpenDraft={applyDraftToStudio}
                onDuplicateDraft={handleDuplicateDraft}
                onRenameDraft={handleRenameDraft}
                onDeleteDraft={handleDeleteHubDraft}
                onRestoreAutosave={handleRestoreAutosave}
                onDiscardAutosave={handleDismissAutosave}
                onQuickTool={handleQuickTool}
              />
            )}

            {navTab === 'templates' && (
              <StudioTemplatesView
                language={studioLang}
                isPremium={hasStudioPremium}
                onUseTemplate={handleUseTemplate}
                onInspectPremiumFeature={setPremiumPreviewFeature}
              />
            )}

            {navTab === 'music' && (
              <div className="max-w-3xl mx-auto rounded-[18px] border border-[#262A36] bg-[#14161C] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#F4F5F8]">
                      {isPl ? 'Biblioteka muzyczna' : 'Music library'}
                    </h2>
                    <p className="text-xs text-[#9AA2B2]">
                      {isPl
                        ? 'Wybierz ścieżkę ze Spotify i przejdź prosto do montażu.'
                        : 'Pick a Spotify track and jump straight into editing.'}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setActiveTab('music');
                      setViewMode('editor');
                    }}
                    className="bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold border-0"
                  >
                    {isPl ? 'Otwórz w edytorze' : 'Open in editor'}
                  </Button>
                </div>
                <MusicPanel
                  originalAudioVolume={originalAudioVolume}
                  onChangeOriginalAudioVolume={setOriginalAudioVolume}
                  musicAttribution={musicAttribution}
                  onChangeMusicAttribution={setMusicAttribution}
                />
              </div>
            )}

            {navTab === 'projects' && (
              <div className="max-w-4xl mx-auto space-y-4">
                <div className="rounded-[16px] border border-[#262A36] bg-[#14161C] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <Cloud className={`w-5 h-5 shrink-0 mt-0.5 ${hasStudioPremium ? 'text-[#A78BFA]' : 'text-[#F5C451]'}`} />
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-[#F4F5F8]">
                          {isPl ? 'Synchronizacja projektów między urządzeniami' : 'Cross-device project sync'}
                        </p>
                        <StudioTierBadge tier="pro" compact />
                      </div>
                      <p className="text-xs text-[#9AA2B2]">
                        {hasStudioPremium
                          ? isPl
                            ? 'Aktywna — Twoje projekty i szkice są gotowe na telefonie, tablecie i komputerze.'
                            : 'Active — your projects stay synced across phone, tablet, and desktop.'
                          : isPl
                          ? 'Projekty lokalne i autozapis działają zawsze w FREE. Synchronizacja w chmurze jest w PREMIUM.'
                          : 'Local projects and autosave always work on FREE. Cloud sync is part of PREMIUM.'}
                      </p>
                    </div>
                  </div>
                  {!hasStudioPremium && (
                    <button
                      type="button"
                      onClick={() => setPremiumPreviewFeature('cloud_sync')}
                      className="min-h-[34px] px-3 rounded-[10px] border border-[#F5C451]/40 bg-[#18171E] hover:border-[#F5C451] text-xs font-semibold text-[#F5C451] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>{isPl ? 'Odblokuj Premium' : 'Unlock Premium'}</span>
                    </button>
                  )}
                </div>

                <div className="rounded-[18px] border border-[#262A36] bg-[#14161C] p-4 sm:p-5">
                  <DraftsAndPublishPanel
                  mode="drafts"
                  activeDraftId={activeDraftId}
                  savingDraft={savingDraft}
                  onSaveDraft={handleSaveDraft}
                  onLoadDraft={applyDraftToStudio}
                  onDuplicateDraft={handleDuplicateDraft}
                  onClearedDraftId={(deletedId) => {
                    if (activeDraftId === deletedId) setActiveDraftId(null);
                    setHubDrafts((prev) => prev.filter((d) => d.id !== deletedId));
                  }}
                  title={title}
                  onChangeTitle={setTitle}
                  description={description}
                  onChangeDescription={setDescription}
                  hashtagsInput={hashtagsInput}
                  onChangeHashtagsInput={setHashtagsInput}
                  locationText={locationText}
                  onChangeLocationText={setLocationText}
                  mentionsText={mentionsText}
                  onChangeMentionsText={setMentionsText}
                  exportQuality={exportQuality}
                  onChangeExportQuality={handleChangeExportQuality}
                  captionsText={captionsText}
                  mood={internalMood}
                  visibility={visibility}
                  onChangeVisibility={setVisibility}
                  allowComments={allowComments}
                  onChangeAllowComments={setAllowComments}
                  segments={segments}
                  totalDuration={totalDuration}
                  posterUrl={posterUrl}
                  musicAttribution={musicAttribution}
                  pollConfig={pollConfig}
                  publishing={publishing}
                  uploadProgressLabel={uploadProgressLabel}
                  publishError={publishError}
                  onPublish={handlePublish}
                  />
                </div>
              </div>
            )}

            {navTab === 'profile' && (
              <div className="max-w-xl mx-auto rounded-[18px] border border-[#262A36] bg-[#14161C] p-6 space-y-5">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-[#1B1E26] border border-[#8B5CF6]/40 overflow-hidden flex items-center justify-center shrink-0">
                    {profile?.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt={profile.displayName || 'Profile'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-7 h-7 text-[#9AA2B2]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-xl font-bold text-[#F4F5F8] truncate">
                        {profile?.displayName || (isPl ? 'Twórca Vibely' : 'Vibely Creator')}
                      </h2>
                      <StudioTierBadge tier={hasStudioPremium ? 'pro' : 'free'} />
                    </div>
                    <p className="text-xs text-[#9AA2B2] truncate">
                      @{profile?.handle || 'creator'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[14px] bg-[#1B1E26] border border-[#262A36] p-3.5">
                    <p className="text-[11px] text-[#9AA2B2]">
                      {isPl ? 'Zapisane projekty' : 'Saved projects'}
                    </p>
                    <p className="font-display text-2xl font-bold text-[#F4F5F8] mt-0.5 tabular-nums">
                      {hubDrafts.length}
                    </p>
                  </div>
                  <div className="rounded-[14px] bg-[#1B1E26] border border-[#262A36] p-3.5">
                    <p className="text-[11px] text-[#9AA2B2]">
                      {isPl ? 'Domyślna jakość' : 'Default quality'}
                    </p>
                    <p className="font-display text-2xl font-bold text-[#A78BFA] mt-0.5 uppercase tabular-nums">
                      {exportQuality}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    className="flex-1 bg-[#8B5CF6] hover:bg-[#7C3AED] text-white border-0"
                    onClick={() => navigateToPath('/profile')}
                  >
                    {isPl ? 'Otwórz profil Vibely' : 'Open Vibely profile'}
                  </Button>
                  <Button
                    variant="secondary"
                    leftIcon={<Crown className="w-4 h-4 text-[#F5C451]" />}
                    className="border-[#F5C451]/40 bg-[#18171E] text-[#F5C451] hover:border-[#F5C451]"
                    onClick={() => setPremiumPreviewFeature('overview')}
                  >
                    {hasStudioPremium
                      ? isPl
                        ? 'Plan PREMIUM'
                        : 'PREMIUM plan'
                      : isPl
                      ? 'FREE vs PREMIUM'
                      : 'FREE vs PREMIUM'}
                  </Button>
                  <Button
                    variant="secondary"
                    className="border-[#262A36] bg-[#1B1E26] text-white"
                    onClick={() => navigateToPath('/settings')}
                  >
                    {isPl ? 'Ustawienia' : 'Settings'}
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile 5-Tab Bottom Navigation (Phone only — single clean bar) */}
          <nav
            aria-label="Vibely Studio Mobile"
            className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#262A36] bg-[#111318]/98 px-1.5 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom,0px))] grid grid-cols-5 gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const active = navTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNavTab(item.id)}
                  className={`min-h-[48px] py-1 rounded-[12px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer active:scale-95 transition-transform ${
                    active ? 'text-[#A78BFA] bg-[#1B1E26]' : 'text-[#9AA2B2]'
                  }`}
                >
                  {item.icon}
                  <span className="truncate max-w-full">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      ) : (
        /* ==================== EDITOR MODE ==================== */
        <div className="flex-1 flex flex-col min-h-0">
          {/* Shared Editor Top Bar (optimized per breakpoint) */}
          <header className="sticky top-0 z-20 flex items-center justify-between gap-2 px-2.5 sm:px-3.5 h-13 sm:h-14 bg-[#111318] border-b border-[#262A36] shrink-0">
            {/* Left: Back + Editable Title */}
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 max-w-[340px]">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setMobileSheetOpen(false);
                  setViewMode('hub');
                }}
                aria-label={isPl ? 'Powrót do Studio' : 'Back to Studio'}
                className="min-w-[38px] min-h-[38px] px-2 rounded-[10px] hover:bg-[#1B1E26] text-[#F4F5F8] inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden lg:inline text-xs font-medium">Studio</span>
              </button>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
                aria-label={t.studio.projectTitleLabel || 'Project title'}
                placeholder={isPl ? 'Nazwa projektu...' : 'Project name...'}
                className="w-full min-w-0 h-9 px-2.5 sm:px-3 rounded-[10px] bg-[#0D0E12] border border-[#262A36] text-xs sm:text-sm font-display font-semibold text-[#F4F5F8] placeholder:text-[#6B7280] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            {/* Center: Unboxed Status Metadata (Tablet & Desktop) */}
            <div className="hidden lg:flex items-center gap-2 text-xs text-[#9AA2B2] whitespace-nowrap shrink-0 tabular-nums">
              <span className="text-[#CBD5E1]">{savedStatusText}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular uppercase text-[#A78BFA] font-semibold">
                {exportQuality}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{aspectRatio}</span>
            </div>

            {/* Right: Undo, Redo, Save, Preview, Export, Menu */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                title={`${t.studio.undoBtn} (Ctrl+Z)`}
                aria-label={t.studio.undoBtn}
                className="w-9 h-9 rounded-[10px] hover:bg-[#1B1E26] text-[#F4F5F8] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                title={`${t.studio.redoBtn || 'Redo'} (Ctrl+Y)`}
                aria-label={t.studio.redoBtn || 'Redo'}
                className="w-9 h-9 rounded-[10px] hover:bg-[#1B1E26] text-[#F4F5F8] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
              >
                <Redo2 className="w-4 h-4" />
              </button>

              <Button
                size="sm"
                variant="secondary"
                isLoading={savingDraft}
                leftIcon={<Save className="w-3.5 h-3.5" />}
                onClick={() => void handleSaveDraft()}
                className="hidden md:inline-flex rounded-[10px] border-[#262A36] bg-[#1B1E26] text-[#F4F5F8] hover:bg-[#242834]"
              >
                <span className="hidden lg:inline">{isPl ? 'Zapisz' : 'Save'}</span>
              </Button>

              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Eye className="w-3.5 h-3.5" />}
                onClick={() => {
                  setMobileSheetOpen(false);
                  closeAllOverlays();
                  setPreviewModalOpen(true);
                }}
                className="hidden md:inline-flex rounded-[10px] border-[#262A36] bg-[#1B1E26] text-[#F4F5F8] hover:bg-[#242834]"
              >
                <span className="hidden lg:inline">{isPl ? 'Podgląd' : 'Preview'}</span>
              </Button>

              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Library className="w-3.5 h-3.5 text-[#A78BFA]" />}
                onClick={() => {
                  setMobileSheetOpen(false);
                  closeAllOverlays();
                  setCreativeLibraryCategory('effects');
                  setCreativeLibraryOpen(true);
                }}
                className="rounded-[10px] border-[#262A36] bg-[#1B1E26] text-[#F4F5F8] hover:border-[#8B5CF6]/60 px-2.5 sm:px-3"
              >
                <span className="hidden lg:inline">{isPl ? 'Biblioteka' : 'Library'}</span>
              </Button>

              <Button
                size="sm"
                leftIcon={<Rocket className="w-3.5 h-3.5 md:inline hidden" />}
                onClick={() => {
                  setIsPlaying(false);
                  setMobileSheetOpen(false);
                  closeAllOverlays();
                  setPublishScreenOpen(true);
                }}
                className="rounded-full sm:rounded-[10px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold border-0 px-3.5 sm:px-4"
              >
                <span>{isPl ? 'Dalej' : 'Next'}</span>
              </Button>

              <button
                type="button"
                onClick={() => {
                  setMobileSheetOpen(false);
                  closeAllOverlays();
                  setNavMenuOpen(true);
                }}
                aria-label={isPl ? 'Menu Studio' : 'Studio menu'}
                className="w-9 h-9 rounded-[10px] bg-[#1B1E26] border border-[#262A36] hover:border-[#8B5CF6]/60 text-[#F4F5F8] inline-flex items-center justify-center cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* ===== PHONE EDITOR (< md): Instagram Reels-Style Large Preview -> Simple Timeline -> 12-Tool Bottom Dock ===== */}
          <div className="md:hidden flex-1 flex flex-col gap-2 p-2 pb-[calc(5.15rem+env(safe-area-inset-bottom,0px))]">
            {/* Large Video Preview with Floating Play/Pause Tap Target */}
            <div className="relative flex-1 flex flex-col justify-center">
              {renderStageCanvas(false)}
            </div>

            {/* Reels-Style Simple Timeline Bar (Play/Pause + Scrub Strip + Expandable Pro Timeline) */}
            <div className="rounded-[14px] border border-[#262A36] bg-[#111318] p-2.5 space-y-2">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsPlaying((v) => !v)}
                  aria-label={isPlaying ? (isPl ? 'Pauza' : 'Pause') : (isPl ? 'Odtwórz' : 'Play')}
                  className="w-10 h-10 rounded-full bg-[#8B5CF6] hover:bg-[#7C3AED] text-white inline-flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform touch-manipulation"
                >
                  {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                </button>
                {selectedSegmentId && canSplitSelectedSegment && (
                  <button
                    type="button"
                    onClick={() => handleSplitSegmentAtPlayhead(selectedSegmentId)}
                    aria-label={isPl ? 'Podziel klip' : 'Split clip'}
                    title={isPl ? 'Podziel klip' : 'Split clip'}
                    className="w-10 h-10 rounded-full border border-[#262A36] bg-[#1B1E26] text-[#E2E8F0] hover:border-[#8B5CF6] inline-flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform touch-manipulation"
                  >
                    <Scissors className="w-4 h-4 text-[#A78BFA]" />
                  </button>
                )}

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[#9AA2B2]">
                    <span className="text-white font-semibold">{formatStudioTime(currentTime, true)}</span>
                    <span>{formatStudioTime(totalDuration, true)}</span>
                  </div>
                  <div className="relative h-6 rounded-lg overflow-hidden bg-[#0D0E12] border border-[#262A36] flex items-center">
                    <div className="absolute inset-0 flex">
                      {slots.length > 0 ? (
                        slots.map((slot) => (
                          <div
                            key={slot.segment.id}
                            style={{ flexGrow: Math.max(0.2, slot.effectiveDuration) }}
                            className={`h-full border-r border-black/50 overflow-hidden ${
                              selectedSegmentId === slot.segment.id
                                ? 'ring-1 ring-inset ring-[#8B5CF6]'
                                : 'opacity-85'
                            }`}
                          >
                            {slot.segment.kind === 'image' ? (
                              <img
                                src={slot.segment.url}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-gradient-to-r from-[#232734] via-[#2f3548] to-[#1e2230]" />
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="w-full h-full bg-[#1B1E26]" />
                      )}
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0.1, totalDuration)}
                      step={0.05}
                      value={Math.min(currentTime, Math.max(0.1, totalDuration))}
                      aria-label={isPl ? 'Oś czasu' : 'Timeline scrub'}
                      onChange={(e) => {
                        setIsPlaying(false);
                        setCurrentTime(Number(e.target.value));
                      }}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-none"
                    />
                    <div
                      aria-hidden="true"
                      style={{
                        left: `${Math.min(100, Math.max(0, totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0))}%`,
                      }}
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAdvancedTimelineMobile((v) => !v)}
                className="w-full pt-1 border-t border-[#262A36]/70 flex items-center justify-center gap-1 text-[10px] font-semibold text-[#9AA2B2] hover:text-white cursor-pointer"
              >
                {showAdvancedTimelineMobile ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
                <span>
                  {showAdvancedTimelineMobile
                    ? isPl ? 'Ukryj zaawansowaną oś czasu' : 'Hide advanced timeline'
                    : isPl ? 'Zaawansowana oś czasu i narzędzia Pro' : 'Advanced timeline & Pro tools'}
                </span>
              </button>
            </div>

            {showAdvancedTimelineMobile && renderTimeline()}

            {/* Fixed One-Handed Bottom Dock — Exact 12 Reels Tools */}
            <div className="fixed bottom-0 inset-x-0 z-30 border-t border-[#262A36] bg-[#0D0E12]/98 backdrop-blur-md px-2 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom,0px))] overflow-x-auto no-scrollbar studio-scroll-x">
              <div className="flex items-center gap-1 min-w-max">
                {renderToolStripButtons(true)}
              </div>
            </div>

            {/* Single Active Tool Bottom Sheet (swipe down on handle to close) */}
            {mobileSheetOpen && (
              <div className="fixed inset-0 z-40 flex flex-col justify-end" role="dialog" aria-modal="true">
                <button
                  type="button"
                  aria-label={isPl ? 'Zamknij panel' : 'Close panel'}
                  onClick={() => setMobileSheetOpen(false)}
                  className="flex-1 bg-black/30 cursor-pointer"
                />
                <div className="max-h-[60dvh] rounded-t-[24px] border-t border-[#262A36] bg-[#14161C] shadow-2xl flex flex-col studio-sheet-up">
                  {/* Swipe-Down Drag Handle + Header */}
                  <div
                    onPointerDown={(e) => {
                      sheetDragStartYRef.current = e.clientY;
                    }}
                    onPointerUp={(e) => {
                      const startY = sheetDragStartYRef.current;
                      sheetDragStartYRef.current = null;
                      if (startY !== null && e.clientY - startY > 55) {
                        setMobileSheetOpen(false);
                      }
                    }}
                    onTouchStart={(e) => {
                      sheetDragStartYRef.current = e.touches[0]?.clientY ?? null;
                    }}
                    onTouchEnd={(e) => {
                      const startY = sheetDragStartYRef.current;
                      const endY = e.changedTouches[0]?.clientY ?? null;
                      sheetDragStartYRef.current = null;
                      if (startY !== null && endY !== null && endY - startY > 55) {
                        setMobileSheetOpen(false);
                      }
                    }}
                    className="px-4 pt-2 pb-2.5 border-b border-[#262A36] shrink-0 touch-pan-x"
                  >
                    <div className="w-10 h-1 rounded-full bg-[#3A4154] mx-auto mb-2.5" />
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[#A78BFA]">{activeToolMeta.icon}</span>
                        <h3 className="font-display text-sm font-bold text-[#F4F5F8] truncate">
                          {activeToolMeta.label}
                        </h3>
                        <StudioTierBadge tier={activeToolMeta.tier} />
                      </div>
                      <button
                        type="button"
                        onClick={() => setMobileSheetOpen(false)}
                        aria-label={isPl ? 'Zamknij' : 'Close'}
                        className="w-9 h-9 rounded-full bg-[#1B1E26] border border-[#262A36] text-[#9AA2B2] hover:text-white inline-flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto p-3.5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
                    {renderInspectorContent()}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ===== TABLET EDITOR (md to xl): Larger Preview + Side Panel with Vertical Tools + Bottom Timeline ===== */}
          <div className="hidden md:flex xl:hidden flex-1 flex-col gap-2.5 p-2.5 min-h-0">
            {/* Hybrid Split Area (Side Panel houses vertical tools + settings & flips Left/Right, stylus-resizable) */}
            <div className="flex items-stretch min-h-[440px] flex-1">
              {tabletPanelSide === 'left' && (
                <>
                  <aside
                    style={{ width: tabletPanelWidth }}
                    className="shrink-0 rounded-[16px] border border-[#262A36] bg-[#14161C] flex overflow-hidden"
                  >
                    <div className="border-r border-[#262A36] flex">
                      {renderVerticalToolRail(true)}
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
                      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#262A36] bg-[#111318] shrink-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[#A78BFA]">{activeToolMeta.icon}</span>
                          <span className="font-display text-xs font-bold text-[#F4F5F8] truncate">
                            {activeToolMeta.label}
                          </span>
                          <StudioTierBadge tier={activeToolMeta.tier} compact />
                        </div>
                        <button
                          type="button"
                          onClick={toggleTabletPanelSide}
                          title={isPl ? 'Przenieś panel na prawo' : 'Move panel to right'}
                          aria-label={isPl ? 'Przenieś panel na prawo' : 'Move panel to right'}
                          className="w-8 h-8 rounded-[8px] hover:bg-[#1B1E26] text-[#9AA2B2] hover:text-white inline-flex items-center justify-center cursor-pointer touch-manipulation"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex-1 min-h-0 overflow-y-auto p-3">
                        {renderInspectorContent()}
                      </div>
                    </div>
                  </aside>
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={isPl ? 'Zmień szerokość panelu' : 'Resize side panel'}
                    onPointerDown={(e) => startPanelResize('tablet', e)}
                    className="w-3 shrink-0 flex items-center justify-center cursor-col-resize group touch-none"
                  >
                    <div className="w-0.5 h-14 rounded-full bg-[#262A36] group-hover:bg-[#8B5CF6] transition-colors" />
                  </div>
                </>
              )}

              {/* Larger Center Video Preview */}
              <div className="flex-1 min-w-0 flex flex-col justify-center">
                {renderStageCanvas(true)}
              </div>

              {tabletPanelSide === 'right' && (
                <>
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={isPl ? 'Zmień szerokość panelu' : 'Resize side panel'}
                    onPointerDown={(e) => startPanelResize('tablet', e)}
                    className="w-3 shrink-0 flex items-center justify-center cursor-col-resize group touch-none"
                  >
                    <div className="w-0.5 h-14 rounded-full bg-[#262A36] group-hover:bg-[#8B5CF6] transition-colors" />
                  </div>
                  <aside
                    style={{ width: tabletPanelWidth }}
                    className="shrink-0 rounded-[16px] border border-[#262A36] bg-[#14161C] flex overflow-hidden"
                  >
                    <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
                      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#262A36] bg-[#111318] shrink-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[#A78BFA]">{activeToolMeta.icon}</span>
                          <span className="font-display text-xs font-bold text-[#F4F5F8] truncate">
                            {activeToolMeta.label}
                          </span>
                          <StudioTierBadge tier={activeToolMeta.tier} compact />
                        </div>
                        <button
                          type="button"
                          onClick={toggleTabletPanelSide}
                          title={isPl ? 'Przenieś panel na lewo' : 'Move panel to left'}
                          aria-label={isPl ? 'Przenieś panel na lewo' : 'Move panel to left'}
                          className="w-8 h-8 rounded-[8px] hover:bg-[#1B1E26] text-[#9AA2B2] hover:text-white inline-flex items-center justify-center cursor-pointer touch-manipulation"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex-1 min-h-0 overflow-y-auto p-3">
                        {renderInspectorContent()}
                      </div>
                    </div>
                    <div className="border-l border-[#262A36] flex">
                      {renderVerticalToolRail(true)}
                    </div>
                  </aside>
                </>
              )}
            </div>

            {/* Bottom Full-Width Multi-Track Timeline */}
            {renderTimeline()}
          </div>

          {/* ===== DESKTOP EDITOR (>= xl): Left Tool Rail + Library | Center Preview | Right Settings | Bottom Timeline ===== */}
          <div className="hidden xl:flex flex-1 flex-col gap-2.5 p-2.5 min-h-0">
            {/* 3-Panel Pro Split Row */}
            <div className="flex items-stretch min-h-[480px] h-[clamp(480px,58dvh,660px)]">
              {/* Far-Left Vertical Tool Rail */}
              <div className="mr-2 rounded-[16px] border border-[#262A36] bg-[#111318] flex overflow-hidden shrink-0">
                {renderVerticalToolRail(true)}
              </div>

              {/* Left Panel: Media Library, Projects, Templates, Assets (Drag & Drop) */}
              <div style={{ width: desktopLeftWidth }} className="shrink-0 min-h-0">
                <StudioDesktopLibraryPanel
                  language={studioLang}
                  segments={segments}
                  selectedSegmentId={selectedSegmentId}
                  drafts={hubDrafts}
                  activeDraftId={activeDraftId}
                  isPremium={hasStudioPremium}
                  onSelectSegment={(id) => {
                    setSelectedSegmentId(id);
                    const slot = slots.find((s) => s.segment.id === id);
                    if (slot) setCurrentTime(slot.startAt);
                    setActiveTab('media');
                  }}
                  onDuplicateSegment={handleDuplicateSegment}
                  onImportFiles={() => hubFileInputRef.current?.click()}
                  onDropFiles={(files) => void importMediaFiles(files)}
                  onOpenCamera={() => setHubRecorderOpen(true)}
                  onNewProject={resetToBlankProject}
                  onLoadDraft={applyDraftToStudio}
                  onUseTemplate={handleUseTemplate}
                  onSelectTool={(toolId) => selectEditorTool(toolId, false)}
                />
              </div>

              {/* Left Resize Handle */}
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label={isPl ? 'Zmień szerokość biblioteki' : 'Resize library panel'}
                onPointerDown={(e) => startPanelResize('desktop-left', e)}
                className="w-2.5 shrink-0 flex items-center justify-center cursor-col-resize group touch-none"
              >
                <div className="w-0.5 h-14 rounded-full bg-[#262A36] group-hover:bg-[#8B5CF6] transition-colors" />
              </div>

              {/* Center Stage: Large Video Preview */}
              <div className="flex-1 min-w-0 min-h-0 flex flex-col justify-center">
                {renderStageCanvas(true)}
              </div>

              {/* Right Resize Handle */}
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label={isPl ? 'Zmień szerokość właściwości' : 'Resize properties panel'}
                onPointerDown={(e) => startPanelResize('desktop-right', e)}
                className="w-2.5 shrink-0 flex items-center justify-center cursor-col-resize group touch-none"
              >
                <div className="w-0.5 h-14 rounded-full bg-[#262A36] group-hover:bg-[#8B5CF6] transition-colors" />
              </div>

              {/* Right Panel: Focused Settings & Properties for Active Tool */}
              <aside
                style={{ width: desktopRightWidth }}
                className="shrink-0 min-h-0 flex flex-col rounded-[16px] border border-[#262A36] bg-[#14161C] overflow-hidden"
              >
                <div className="px-3.5 py-2.5 border-b border-[#262A36] bg-[#111318] flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[#A78BFA]">{activeToolMeta.icon}</span>
                    <h3 className="font-display text-xs font-bold text-[#F4F5F8] truncate">
                      {isPl ? 'Ustawienia' : 'Settings'} · {activeToolMeta.label}
                    </h3>
                  </div>
                  <StudioTierBadge tier={activeToolMeta.tier} />
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-3.5">
                  {renderInspectorContent()}
                </div>
              </aside>
            </div>

            {/* Bottom Full-Width Multi-Track Timeline */}
            <div className="shrink-0">{renderTimeline()}</div>

            {/* Subtle Desktop Keyboard Shortcuts Hint */}
            <div className="flex items-center justify-center gap-3 text-[10px] text-[#6B7280] font-mono-tabular shrink-0 pt-0.5">
              <span>{isPl ? 'Spacja: Odtwórz/Pauza' : 'Space: Play/Pause'}</span>
              <span aria-hidden="true">·</span>
              <span>{isPl ? 'S: Podziel' : 'S: Split'}</span>
              <span aria-hidden="true">·</span>
              <span>{isPl ? 'Ctrl+Z/Y: Cofnij/Ponów' : 'Ctrl+Z/Y: Undo/Redo'}</span>
              <span aria-hidden="true">·</span>
              <span>{isPl ? 'Ctrl+S: Zapisz' : 'Ctrl+S: Save'}</span>
              <span aria-hidden="true">·</span>
              <span>{isPl ? 'M: Wycisz' : 'M: Mute'}</span>
              <span aria-hidden="true">·</span>
              <span>{isPl ? '←/→: Przewiń' : '←/→: Seek'}</span>
              <span aria-hidden="true">·</span>
              <span>{isPl ? 'Del: Usuń' : 'Del: Delete'}</span>
            </div>
          </div>
        </div>
      )}

      {/* Secondary Studio Navigation Drawer (contains all 5 tabs + quick actions) */}
      <StudioNavMenu
        open={navMenuOpen}
        onClose={() => setNavMenuOpen(false)}
        language={studioLang}
        activeNavTab={navTab}
        viewMode={viewMode}
        isPremium={hasStudioPremium}
        onSelectNavTab={(nextTab) => {
          setIsPlaying(false);
          setMobileSheetOpen(false);
          setNavTab(nextTab);
          setViewMode('hub');
        }}
        onCreateProject={resetToBlankProject}
        onRecordVideo={() => setHubRecorderOpen(true)}
        onImportMedia={() => hubFileInputRef.current?.click()}
        onOpenExport={() => setExportModalOpen(true)}
        onOpenPremium={() => navigateToPath('/premium')}
        onComparePlans={() => setPremiumPreviewFeature('overview')}
        onOpenSettings={() => navigateToPath('/settings')}
        onBackToApp={() => navigateToPath('/clips')}
      />

      {/* Fullscreen Preview Modal (triggered from Top Bar "Podgląd") */}
      {previewModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex flex-col p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={isPl ? 'Podgląd projektu' : 'Project preview'}
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#262A36]">
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-white truncate">
                {title || (isPl ? 'Podgląd projektu' : 'Project preview')}
              </h2>
              <p className="text-xs text-[#9AA2B2] font-mono-tabular tabular-nums">
                {aspectRatio} · {exportQuality} · {formatStudioTime(totalDuration)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewModalOpen(false)}
              aria-label={isPl ? 'Zamknij podgląd' : 'Close preview'}
              className="w-10 h-10 rounded-[12px] bg-[#1B1E26] border border-[#262A36] text-white inline-flex items-center justify-center hover:border-[#8B5CF6] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 min-h-0 flex items-center justify-center py-4">
            <div className="w-full max-w-4xl">
              {renderStageCanvas(false)}
            </div>
          </div>
        </div>
      )}

      {/* Standalone Camera Recorder */}
      <StudioCameraRecorderModal
        open={hubRecorderOpen}
        aspectRatio={aspectRatio}
        onClose={() => setHubRecorderOpen(false)}
        onAddRecordedSegments={handleHubRecorderSegments}
      />

      {/* Full Video Export Modal */}
      <StudioExportModal
        open={exportModalOpen}
        language={studioLang}
        isPremium={hasStudioPremium}
        onOpenPremium={() => {
          setExportModalOpen(false);
          navigateToPath('/premium');
        }}
        onInspectPremiumFeature={(feat) => {
          setExportModalOpen(false);
          setPremiumPreviewFeature(feat);
        }}
        title={title || description || 'vibely-clip'}
        aspectRatio={aspectRatio}
        totalDuration={totalDuration}
        quality={exportQuality}
        onChangeQuality={handleChangeExportQuality}
        onClose={() => setExportModalOpen(false)}
        onExportFramePng={handleExportPng}
        onExportImage={handleQuickExportImage}
        onStartRender={handleStartModalRender}
        subtitleCues={subtitleCues}
        burnInCaptions={subtitleConfig.burnInOnExport}
        onChangeBurnInCaptions={(next) =>
          handleChangeSubtitleConfig({ ...subtitleConfig, burnInOnExport: next })
        }
        onGoToPublish={() => {
          setIsPlaying(false);
          setExportModalOpen(false);
          setPublishScreenOpen(true);
          setViewMode('editor');
        }}
      />

      {/* 10-Category Creative Library Modal */}
      <StudioCreativeLibraryModal
        open={creativeLibraryOpen}
        language={studioLang}
        isPremium={hasStudioPremium}
        initialCategory={creativeLibraryCategory}
        previewImageUrl={
          segments.find((s) => s.id === selectedSegmentId && s.kind === 'image')?.url ??
          segments.find((s) => s.kind === 'image')?.url ??
          posterUrl ??
          null
        }
        onClose={() => setCreativeLibraryOpen(false)}
        onInspectPremiumFeature={setPremiumPreviewFeature}
        onApplyEffect={(effectId) => {
          pushUndoSnapshot();
          setVisualFx((prev) => {
            const stack = prev.effectStack ?? [];
            if (stack.some((i) => i.effectId === effectId) || stack.length >= 6) return prev;
            const nextItem = {
              id: `fx_${Date.now().toString(36)}`,
              effectId,
              enabled: true,
              intensity: 0.7,
              paramA: 50,
              paramB: 50,
            };
            return {
              ...prev,
              effectStack: [...stack, nextItem],
              activeEffectId: stack.length === 0 ? effectId : prev.activeEffectId,
            };
          });
          showToast({ variant: 'success', title: isPl ? `Dodano efekt: ${effectId}` : `Added effect: ${effectId}` });
        }}
        onApplyFilter={(filterId) => {
          pushUndoSnapshot();
          setVisualFx((prev) => ({
            ...prev,
            proFilterId: filterId,
            filterIntensity: prev.filterIntensity ?? 100,
          }));
          showToast({ variant: 'success', title: isPl ? 'Zastosowano filtr!' : 'Applied filter!' });
        }}
        onApplyTransition={(transition) => {
          if (!selectedSegmentId) {
            showToast({ variant: 'info', title: isPl ? 'Zaznacz klip na osi czasu.' : 'Select a clip first.' });
            return;
          }
          pushUndoSnapshot();
          setSegments((prev) => prev.map((s) => (s.id === selectedSegmentId ? { ...s, transition } : s)));
          showToast({ variant: 'success', title: isPl ? `Zastosowano przejście: ${transition}` : `Applied transition: ${transition}` });
        }}
        onAddSticker={(glyph, label, category) => {
          pushUndoSnapshot();
          const id = `stk_${Date.now().toString(36)}`;
          setStickerLayers((prev) => [
            ...prev,
            {
              id,
              glyph,
              label,
              category,
              scale: 1,
              rotation: 0,
              opacity: 1,
              posX: 50,
              posY: 45,
              startTime: Math.max(0, currentTime),
              endTime: Math.min(Math.max(totalDuration, currentTime + 3), currentTime + 3),
            },
          ]);
          setSelectedStickerId(id);
          showToast({ variant: 'success', title: isPl ? `Dodano naklejkę: ${label}` : `Added sticker: ${label}` });
        }}
        onApplyAnimation={(animation) => {
          if (selectedTextId) {
            pushUndoSnapshot();
            setTextLayers((prev) => prev.map((l) => (l.id === selectedTextId ? { ...l, animation } : l)));
            showToast({ variant: 'success', title: isPl ? `Zastosowano animację: ${animation}` : `Applied animation: ${animation}` });
          } else {
            showToast({ variant: 'info', title: isPl ? 'Zaznacz warstwę tekstu, aby ustawić animację.' : 'Select a text layer first.' });
          }
        }}
        onApplyFont={(fontStyle) => {
          if (selectedTextId) {
            pushUndoSnapshot();
            setTextLayers((prev) => prev.map((l) => (l.id === selectedTextId ? { ...l, fontStyle } : l)));
            showToast({ variant: 'success', title: isPl ? `Zmieniono czcionkę: ${fontStyle}` : `Changed font: ${fontStyle}` });
          } else {
            showToast({ variant: 'info', title: isPl ? 'Zaznacz warstwę tekstu, aby zmienić czcionkę.' : 'Select a text layer first.' });
          }
        }}
        onApplyBackground={(variant) => {
          pushUndoSnapshot();
          setBackdropVariant(variant);
          showToast({ variant: 'success', title: isPl ? 'Zmieniono tło projektu!' : 'Updated project backdrop!' });
        }}
        onApplyFrame={(frameId) => {
          pushUndoSnapshot();
          setVisualFx((prev) => ({ ...prev, frameId }));
          showToast({ variant: 'success', title: isPl ? 'Zastosowano ramkę kadru!' : 'Applied frame overlay!' });
        }}
        onApplyMusicTrack={(track) => {
          pushUndoSnapshot();
          setMusicAttribution({
            trackId: track.id,
            title: track.fallbackLabel,
            artist: track.artist,
            license: track.license,
            volume: 0.55,
            startSeconds: 0,
            durationSeconds: track.durationSeconds,
          });
          showToast({ variant: 'success', title: isPl ? `Dodano muzykę: ${track.fallbackLabel}` : `Added track: ${track.fallbackLabel}` });
        }}
        onApplyTemplate={(tpl) => {
          handleUseTemplate(tpl);
          setCreativeLibraryOpen(false);
        }}
      />

      {/* Calm Preview-First FREE vs PREMIUM Feature Sheet */}
      <StudioPremiumPreviewSheet
        featureId={premiumPreviewFeature}
        language={studioLang}
        isPremium={hasStudioPremium}
        onClose={() => setPremiumPreviewFeature(null)}
        onUpgrade={() => navigateToPath('/premium')}
      />

      {/* Dedicated Publish Preparation Screen (opened via "Dalej") */}
      <StudioPublishScreen
        open={publishScreenOpen}
        language={studioLang}
        savedStatusText={savedStatusText}
        segments={segments}
        totalDuration={totalDuration}
        aspectRatio={aspectRatio}
        onChangeAspectRatio={(next) => {
          pushUndoSnapshot();
          setAspectRatio(next);
        }}
        originalAudioVolume={originalAudioVolume}
        musicAttribution={musicAttribution}
        subtitleCues={subtitleCues}
        captionsText={captionsText}
        title={title}
        onChangeTitle={setTitle}
        description={description}
        onChangeDescription={setDescription}
        hashtagsInput={hashtagsInput}
        onChangeHashtagsInput={setHashtagsInput}
        mentionsText={mentionsText}
        onChangeMentionsText={setMentionsText}
        locationText={locationText}
        onChangeLocationText={setLocationText}
        allowComments={allowComments}
        onChangeAllowComments={setAllowComments}
        pollConfig={pollConfig}
        onChangePollConfig={setPollConfig}
        visibility={visibility}
        onChangeVisibility={setVisibility}
        isPrivateAccount={Boolean(profile?.isPrivate)}
        posterUrl={posterUrl}
        onSetPoster={(url, file) => {
          setPosterUrl(url);
          setPosterFile(file);
        }}
        coverOverlay={coverOverlay}
        onChangeCoverOverlay={setCoverOverlay}
        profileName={profile?.displayName || (isPl ? 'Twórca Vibely' : 'Vibely Creator')}
        profileHandle={profile?.handle || 'creator'}
        profileAvatarUrl={profile?.avatarUrl}
        savingDraft={savingDraft}
        publishing={publishing}
        uploadProgressLabel={uploadProgressLabel}
        publishError={publishError}
        onSaveDraft={handleSaveDraft}
        onPublish={handlePublish}
        onClose={() => setPublishScreenOpen(false)}
        onOpenExportModal={() => {
          setPublishScreenOpen(false);
          setExportModalOpen(true);
        }}
        onJumpToTool={(tool) => selectEditorTool(tool, true)}
      />
    </div>
  );
}

function totalDurationPreview(segments: StudioDraftSegment[]): number {
  if (segments.length === 0) return 6;
  return computeStudioTimeline(segments).totalDuration;
}
