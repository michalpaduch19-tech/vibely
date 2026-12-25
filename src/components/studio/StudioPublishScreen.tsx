import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Download,
  Eye,
  Film,
  Globe,
  Grid3X3,
  Heart,
  ImagePlus,
  Lock,
  MapPin,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Plus,
  Rocket,
  Save,
  Share2,
  Smartphone,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  StudioAspectRatio,
  StudioCoverOverlay,
  StudioMusicAttribution,
  StudioPollConfig,
  StudioPollOptionId,
  VibeVisibility,
} from '../../types/vibe';
import {
  StudioDraftSegment,
  captureVideoElementFrame,
  formatStudioTime,
} from '../../utils/studio';
import { extractHashtags } from '../../services/repositories/firebaseRepository';
import { ProSubtitleCue } from '../../data/studioSubtitlesPro';
import { Button } from '../ui/Button';

type PreviewTab = 'video' | 'feed' | 'profile';

interface QualityCheckItem {
  id: string;
  severity: 'ok' | 'warn';
  label: string;
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface StudioPublishScreenProps {
  open: boolean;
  language: 'pl' | 'en';
  savedStatusText: string;
  segments: StudioDraftSegment[];
  totalDuration: number;
  aspectRatio: StudioAspectRatio;
  onChangeAspectRatio: (ratio: StudioAspectRatio) => void;
  originalAudioVolume: number;
  musicAttribution?: StudioMusicAttribution;
  subtitleCues: ProSubtitleCue[];
  captionsText: string;
  title: string;
  onChangeTitle: (value: string) => void;
  description: string;
  onChangeDescription: (value: string) => void;
  hashtagsInput: string;
  onChangeHashtagsInput: (value: string) => void;
  mentionsText: string;
  onChangeMentionsText: (value: string) => void;
  locationText: string;
  onChangeLocationText: (value: string) => void;
  allowComments: boolean;
  onChangeAllowComments: (next: boolean) => void;
  pollConfig: StudioPollConfig;
  onChangePollConfig: (next: StudioPollConfig) => void;
  visibility: VibeVisibility;
  onChangeVisibility: (next: VibeVisibility) => void;
  isPrivateAccount?: boolean;
  posterUrl?: string;
  onSetPoster: (url: string, file?: File) => void;
  coverOverlay: StudioCoverOverlay;
  onChangeCoverOverlay: (next: StudioCoverOverlay) => void;
  profileName: string;
  profileHandle: string;
  profileAvatarUrl?: string;
  savingDraft: boolean;
  publishing: boolean;
  uploadProgressLabel: string | null;
  publishError: string | null;
  onSaveDraft: () => Promise<void>;
  onPublish: () => Promise<void>;
  onClose: () => void;
  onOpenExportModal: () => void;
  onJumpToTool: (tool: 'captions' | 'volume' | 'music' | 'media') => void;
}

function getPreviewAspectClass(ratio: StudioAspectRatio): string {
  switch (ratio) {
    case '16:9':
      return 'aspect-[16/9] max-h-[260px] w-full';
    case '1:1':
      return 'aspect-square max-h-[320px]';
    case '4:5':
      return 'aspect-[4/5] max-h-[360px]';
    default:
      return 'aspect-[9/16] max-h-[400px]';
  }
}

export function StudioPublishScreen({
  open,
  language,
  savedStatusText,
  segments,
  totalDuration,
  aspectRatio,
  onChangeAspectRatio,
  originalAudioVolume,
  musicAttribution,
  subtitleCues,
  captionsText,
  title,
  onChangeTitle,
  description,
  onChangeDescription,
  hashtagsInput,
  onChangeHashtagsInput,
  mentionsText,
  onChangeMentionsText,
  locationText,
  onChangeLocationText,
  allowComments,
  onChangeAllowComments,
  pollConfig,
  onChangePollConfig,
  visibility,
  onChangeVisibility,
  isPrivateAccount = false,
  posterUrl,
  onSetPoster,
  coverOverlay,
  onChangeCoverOverlay,
  profileName,
  profileHandle,
  profileAvatarUrl,
  savingDraft,
  publishing,
  uploadProgressLabel,
  publishError,
  onSaveDraft,
  onPublish,
  onClose,
  onOpenExportModal,
  onJumpToTool,
}: StudioPublishScreenProps) {
  const isPl = language === 'pl';
  const [previewTab, setPreviewTab] = useState<PreviewTab>('video');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [scrubTime, setScrubTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [coverNotice, setCoverNotice] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const primaryVideo = useMemo(
    () => segments.find((s) => s.kind === 'video') ?? null,
    [segments]
  );
  const photoSegments = useMemo(
    () => segments.filter((s) => s.kind === 'image'),
    [segments]
  );
  const effectiveCoverUrl = posterUrl || photoSegments[0]?.url || undefined;
  const parsedHashtags = useMemo(
    () => extractHashtags(description, hashtagsInput),
    [description, hashtagsInput]
  );

  useEffect(() => {
    if (!open) {
      setIsPlaying(false);
      return;
    }
    setCoverNotice(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !publishing) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, publishing]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (isPlaying && previewTab === 'video') {
      void el.play().catch(() => setIsPlaying(false));
    } else {
      el.pause();
    }
  }, [isPlaying, previewTab]);

  // Pre-publish quality checks (non-blocking, actionable)
  const qualityChecks = useMemo<QualityCheckItem[]>(() => {
    const items: QualityCheckItem[] = [];

    // Media check
    if (segments.length === 0) {
      items.push({
        id: 'media',
        severity: 'warn',
        label: isPl ? 'Brak wideo lub zdjęć' : 'No media added',
        detail: isPl
          ? 'Dodaj klip lub zdjęcie, albo opublikuj wpis tekstowy.'
          : 'Add a clip or photo, or publish as a text note.',
        actionLabel: isPl ? 'Dodaj media' : 'Add media',
        onAction: () => {
          onClose();
          onJumpToTool('media');
        },
      });
    } else {
      items.push({
        id: 'media',
        severity: 'ok',
        label: isPl ? `Media gotowe (${segments.length})` : `Media ready (${segments.length})`,
        detail: isPl
          ? `Czas trwania: ${formatStudioTime(totalDuration)}`
          : `Duration: ${formatStudioTime(totalDuration)}`,
      });
    }

    // Audio check
    const hasMusic = Boolean(musicAttribution?.title);
    const originalMuted = originalAudioVolume <= 0.01;
    if (primaryVideo && originalMuted && !hasMusic) {
      items.push({
        id: 'audio',
        severity: 'warn',
        label: isPl ? 'Film jest wyciszony' : 'Video is muted',
        detail: isPl
          ? 'Oryginalny dźwięk jest na 0% i nie dodano muzyki.'
          : 'Original audio is 0% and no music track is attached.',
        actionLabel: isPl ? 'Ustaw dźwięk' : 'Fix audio',
        onAction: () => {
          onClose();
          onJumpToTool('volume');
        },
      });
    } else if (primaryVideo && !hasMusic && originalAudioVolume < 0.25) {
      items.push({
        id: 'audio',
        severity: 'warn',
        label: isPl ? 'Niski poziom dźwięku' : 'Low audio level',
        detail: isPl
          ? `Głośność nagrania wynosi ${Math.round(originalAudioVolume * 100)}%.`
          : `Clip audio volume is ${Math.round(originalAudioVolume * 100)}%.`,
        actionLabel: isPl ? 'Głośność' : 'Volume',
        onAction: () => {
          onClose();
          onJumpToTool('volume');
        },
      });
    } else {
      items.push({
        id: 'audio',
        severity: 'ok',
        label: isPl ? 'Dźwięk w porządku' : 'Audio looks good',
        detail: hasMusic
          ? isPl
            ? `Muzyka: ${musicAttribution?.title}`
            : `Music: ${musicAttribution?.title}`
          : isPl
          ? `Głośność oryginalna: ${Math.round(originalAudioVolume * 100)}%`
          : `Original audio: ${Math.round(originalAudioVolume * 100)}%`,
      });
    }

    // Aspect ratio check
    if (aspectRatio !== '9:16') {
      items.push({
        id: 'ratio',
        severity: 'warn',
        label: isPl ? `Format ${aspectRatio} (nie 9:16)` : `Format ${aspectRatio} (not 9:16)`,
        detail: isPl
          ? 'Rolki pełnoekranowe najlepiej wyglądają w proporcjach 9:16.'
          : 'Full-screen Reels perform best in 9:16.',
        actionLabel: '9:16',
        onAction: () => onChangeAspectRatio('9:16'),
      });
    } else {
      items.push({
        id: 'ratio',
        severity: 'ok',
        label: isPl ? 'Proporcje 9:16 optymalne' : '9:16 aspect ratio ready',
        detail: isPl ? 'Idealne pod pełnoekranowy feed.' : 'Ready for full-screen feed.',
      });
    }

    // Captions check
    const hasCaptions = subtitleCues.length > 0 || captionsText.trim().length > 0;
    if (!hasCaptions && primaryVideo) {
      items.push({
        id: 'captions',
        severity: 'warn',
        label: isPl ? 'Brak napisów' : 'No captions added',
        detail: isPl
          ? 'Napisy zwiększają utrzymanie uwagi u widzów bez dźwięku.'
          : 'Captions improve retention for muted viewers.',
        actionLabel: isPl ? 'Dodaj napisy' : 'Add captions',
        onAction: () => {
          onClose();
          onJumpToTool('captions');
        },
      });
    } else if (hasCaptions) {
      items.push({
        id: 'captions',
        severity: 'ok',
        label: isPl
          ? `Napisy gotowe${subtitleCues.length > 0 ? ` (${subtitleCues.length})` : ''}`
          : `Captions ready${subtitleCues.length > 0 ? ` (${subtitleCues.length})` : ''}`,
        detail: isPl ? 'Widzowie zobaczą tekst także bez dźwięku.' : 'Accessible for muted playback.',
      });
    }

    // Cover check
    if (!effectiveCoverUrl && primaryVideo) {
      items.push({
        id: 'cover',
        severity: 'warn',
        label: isPl ? 'Nie wybrano okładki' : 'No cover selected',
        detail: isPl
          ? 'Wybierz klatkę z filmu lub prześlij własną grafikę.'
          : 'Pick a frame from the video or upload a custom cover.',
      });
    }

    return items;
  }, [
    aspectRatio,
    captionsText,
    effectiveCoverUrl,
    isPl,
    musicAttribution?.title,
    onChangeAspectRatio,
    onClose,
    onJumpToTool,
    originalAudioVolume,
    primaryVideo,
    segments.length,
    subtitleCues.length,
    totalDuration,
  ]);

  if (!open) return null;

  const warningCount = qualityChecks.filter((c) => c.severity === 'warn').length;

  const handleCaptureCurrentFrame = () => {
    setCoverNotice(null);
    if (!videoRef.current) {
      setCoverNotice(
        isPl
          ? 'Najpierw przełącz na podgląd „Film” i wybierz klatkę z nagrania.'
          : 'Switch to Video preview first to pick a frame.'
      );
      return;
    }
    const captured = captureVideoElementFrame(videoRef.current);
    if (!captured) {
      setCoverNotice(
        isPl
          ? 'Nie udało się pobrać klatki — możesz przesłać własną okładkę.'
          : 'Could not grab frame — you can upload a custom cover instead.'
      );
      return;
    }
    onSetPoster(captured.dataUrl, captured.file ?? undefined);
    onChangeCoverOverlay({
      ...coverOverlay,
      sourceType: 'auto-frame',
      timestampSeconds: Number(scrubTime.toFixed(1)),
    });
    setCoverNotice(
      isPl
        ? `Ustawiono okładkę z ${formatStudioTime(scrubTime, true)}.`
        : `Cover set from ${formatStudioTime(scrubTime, true)}.`
    );
  };

  const handleUploadCover = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setCoverNotice(isPl ? 'Wybierz plik graficzny (JPG, PNG, WebP).' : 'Select an image file.');
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    onSetPoster(objectUrl, file);
    onChangeCoverOverlay({
      ...coverOverlay,
      sourceType: 'custom-upload',
    });
    setCoverNotice(isPl ? 'Przesłano własną okładkę.' : 'Custom cover uploaded.');
  };

  const updatePollOption = (id: StudioPollOptionId, label: string) => {
    onChangePollConfig({
      ...pollConfig,
      options: pollConfig.options.map((opt) => (opt.id === id ? { ...opt, label } : opt)),
    });
  };

  const addPollOption = () => {
    if (pollConfig.options.length >= 4) return;
    const ids: StudioPollOptionId[] = ['opt_0', 'opt_1', 'opt_2', 'opt_3'];
    const nextId = ids.find((id) => !pollConfig.options.some((o) => o.id === id));
    if (!nextId) return;
    onChangePollConfig({
      ...pollConfig,
      options: [...pollConfig.options, { id: nextId, label: '' }],
    });
  };

  const removePollOption = (id: StudioPollOptionId) => {
    if (pollConfig.options.length <= 2) return;
    onChangePollConfig({
      ...pollConfig,
      options: pollConfig.options.filter((o) => o.id !== id),
    });
  };

  const visibilityOptions: Array<{
    id: VibeVisibility;
    label: string;
    desc: string;
    icon: React.ReactNode;
    disabled?: boolean;
  }> = [
    {
      id: 'space',
      label: isPl ? 'Publiczne' : 'Public',
      desc: isPrivateAccount
        ? isPl
          ? 'Wyłączone dla konta prywatnego'
          : 'Disabled on private account'
        : isPl
        ? 'Widoczne w feedzie dla wszystkich'
        : 'Visible to everyone in feed',
      icon: <Globe className="w-4 h-4" />,
      disabled: isPrivateAccount,
    },
    {
      id: 'followers',
      label: isPl ? 'Obserwujący' : 'Followers',
      desc: isPl ? 'Tylko dla osób, które Cię obserwują' : 'Only people who follow you',
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'draft',
      label: isPl ? 'Prywatne (tylko ja)' : 'Private (only me)',
      desc: isPl ? 'Zapisane prywatnie na Twoim profilu' : 'Visible only to you',
      icon: <Lock className="w-4 h-4" />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0D0E12] text-[#F4F5F8] flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={isPl ? 'Przygotowanie publikacji' : 'Prepare publication'}
    >
      {/* Top Bar */}
      <header className="h-14 px-3 sm:px-5 border-b border-[#262A36] bg-[#111318] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            disabled={publishing}
            onClick={onClose}
            aria-label={isPl ? 'Wróć do edycji' : 'Back to editor'}
            className="min-w-[38px] min-h-[38px] px-2 rounded-[10px] hover:bg-[#1B1E26] text-[#F4F5F8] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline text-xs font-medium">
              {isPl ? 'Edytuj' : 'Edit'}
            </span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-bold text-[#F4F5F8] truncate">
              {isPl ? 'Nowa rolka' : 'New Reel'}
            </h1>
            <p className="text-[10px] text-[#9AA2B2] truncate">{savedStatusText}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenExportModal}
          className="min-h-[36px] px-3 rounded-[10px] border border-[#262A36] bg-[#1B1E26] hover:border-[#8B5CF6]/60 text-xs font-medium text-[#E2E8F0] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#A78BFA]" />
          <span className="hidden sm:inline">{isPl ? 'Eksportuj plik' : 'Export file'}</span>
          <span className="sm:hidden">{isPl ? 'Eksport' : 'Export'}</span>
        </button>
      </header>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-5xl mx-auto p-3 sm:p-5 pb-28 grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-5">
          {/* LEFT: Preview + Cover Selector */}
          <section className="space-y-3">
            {/* Switcher: Video / Feed / Profile */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-[12px] bg-[#14161C] border border-[#262A36]">
              {[
                { id: 'video' as PreviewTab, label: isPl ? 'Film' : 'Video', icon: <Film className="w-3.5 h-3.5" /> },
                { id: 'feed' as PreviewTab, label: isPl ? 'W feedzie' : 'In feed', icon: <Smartphone className="w-3.5 h-3.5" /> },
                { id: 'profile' as PreviewTab, label: isPl ? 'Na profilu' : 'Profile', icon: <Grid3X3 className="w-3.5 h-3.5" /> },
              ].map((tab) => {
                const active = previewTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setPreviewTab(tab.id);
                    }}
                    className={`min-h-[36px] px-2 rounded-[9px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#8B5CF6] text-white'
                        : 'text-[#9AA2B2] hover:text-white'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Preview Viewport */}
            <div className="rounded-[16px] border border-[#262A36] bg-[#111318] p-3 flex flex-col items-center gap-3">
              {previewTab === 'video' && (
                <>
                  <div
                    className={`relative mx-auto rounded-[14px] overflow-hidden bg-[#0D0E12] border border-[#262A36] ${getPreviewAspectClass(
                      aspectRatio
                    )} flex items-center justify-center`}
                  >
                    {primaryVideo ? (
                      <video
                        ref={videoRef}
                        src={primaryVideo.url}
                        poster={effectiveCoverUrl}
                        playsInline
                        loop
                        muted={originalAudioVolume <= 0.01}
                        onLoadedMetadata={(e) => {
                          setVideoDuration(e.currentTarget.duration || totalDuration || 0);
                        }}
                        onTimeUpdate={(e) => {
                          setScrubTime(e.currentTarget.currentTime);
                        }}
                        onClick={() => setIsPlaying((v) => !v)}
                        className="w-full h-full object-cover cursor-pointer"
                      />
                    ) : effectiveCoverUrl ? (
                      <img
                        src={effectiveCoverUrl}
                        alt={title || 'Cover'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="p-6 text-center text-xs text-[#9AA2B2]">
                        {isPl ? 'Brak podglądu wideo' : 'No video preview'}
                      </div>
                    )}

                    {primaryVideo && (
                      <button
                        type="button"
                        onClick={() => setIsPlaying((v) => !v)}
                        aria-label={isPlaying ? (isPl ? 'Pauza' : 'Pause') : (isPl ? 'Odtwórz' : 'Play')}
                        className="absolute bottom-3 left-3 w-9 h-9 rounded-full bg-black/65 hover:bg-black/80 text-white inline-flex items-center justify-center cursor-pointer"
                      >
                        {isPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        )}
                      </button>
                    )}

                    {primaryVideo && (
                      <span className="absolute bottom-3 right-3 px-2 py-0.5 rounded-md bg-black/65 text-[10px] font-mono-tabular text-white inline-flex items-center gap-1">
                        {originalAudioVolume <= 0.01 && !musicAttribution?.title ? (
                          <VolumeX className="w-3 h-3 text-amber-400" />
                        ) : (
                          <Volume2 className="w-3 h-3 text-white/80" />
                        )}
                        <span>{formatStudioTime(scrubTime, true)}</span>
                      </span>
                    )}
                  </div>

                  {/* Frame scrubber for selecting cover frame */}
                  {primaryVideo && videoDuration > 0 && (
                    <div className="w-full space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-[#9AA2B2]">
                        <span>{isPl ? 'Przewiń, aby wybrać klatkę okładki' : 'Scrub to pick cover frame'}</span>
                        <span className="font-mono-tabular">
                          {formatStudioTime(scrubTime, true)} / {formatStudioTime(videoDuration, true)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0.1, videoDuration)}
                        step={0.05}
                        value={Math.min(scrubTime, videoDuration)}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          setIsPlaying(false);
                          setScrubTime(next);
                          if (videoRef.current) {
                            videoRef.current.currentTime = next;
                          }
                        }}
                        className="w-full accent-[#8B5CF6] cursor-pointer"
                      />
                    </div>
                  )}
                </>
              )}

              {previewTab === 'feed' && (
                <div className="relative w-full max-w-[270px] aspect-[9/16] rounded-[16px] overflow-hidden border border-[#262A36] bg-[#0D0E12]">
                  {effectiveCoverUrl ? (
                    <img
                      src={effectiveCoverUrl}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : primaryVideo ? (
                    <video
                      src={primaryVideo.url}
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#2e1065] via-[#111318] to-[#0D0E12]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/25" />

                  {/* Right action rail mockup */}
                  <div className="absolute right-2.5 bottom-14 flex flex-col items-center gap-3.5 text-white/95">
                    <div className="flex flex-col items-center gap-0.5 text-[9px]">
                      <Heart className="w-5 h-5" />
                      <span>124</span>
                    </div>
                    <div className="flex flex-col items-center gap-0.5 text-[9px]">
                      <MessageCircle className="w-5 h-5" />
                      <span>{allowComments ? '18' : isPl ? 'Wył.' : 'Off'}</span>
                    </div>
                    <div className="flex flex-col items-center gap-0.5 text-[9px]">
                      <Share2 className="w-5 h-5" />
                    </div>
                  </div>

                  {/* Bottom feed caption overlay */}
                  <div className="absolute inset-x-3 bottom-3 pr-10 space-y-1 text-left">
                    <div className="flex items-center gap-1.5">
                      <div className="w-6 h-6 rounded-full bg-[#1B1E26] border border-white/40 overflow-hidden flex items-center justify-center shrink-0">
                        {profileAvatarUrl ? (
                          <img src={profileAvatarUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-[10px] font-bold text-white">
                            {profileName.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-white truncate">
                        @{profileHandle}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-white line-clamp-1">
                      {title || (isPl ? 'Tytuł Twojej rolki' : 'Your reel title')}
                    </p>
                    <p className="text-[10px] text-white/85 line-clamp-2 leading-snug">
                      {description || (isPl ? 'Opis i hashtagi pojawią się tutaj…' : 'Caption and hashtags appear here…')}
                    </p>
                    {parsedHashtags.length > 0 && (
                      <p className="text-[10px] text-[#C4B5FD] line-clamp-1">
                        {parsedHashtags.map((t) => `#${t}`).join(' ')}
                      </p>
                    )}
                    {locationText.trim() && (
                      <p className="text-[9px] text-white/75 inline-flex items-center gap-1">
                        <MapPin className="w-2.5 h-2.5" />
                        <span>{locationText.trim()}</span>
                      </p>
                    )}
                    {pollConfig.enabled && pollConfig.question.trim() && (
                      <p className="text-[9px] text-[#FDE68A] inline-flex items-center gap-1">
                        <BarChart3 className="w-2.5 h-2.5" />
                        <span className="truncate">{pollConfig.question.trim()}</span>
                      </p>
                    )}
                    {musicAttribution?.title && (
                      <p className="text-[9px] text-white/80 inline-flex items-center gap-1 pt-0.5">
                        <Music2 className="w-2.5 h-2.5" />
                        <span className="truncate">{musicAttribution.title}</span>
                      </p>
                    )}
                  </div>
                </div>
              )}

              {previewTab === 'profile' && (
                <div className="w-full space-y-2">
                  <p className="text-[11px] text-[#9AA2B2] text-center">
                    {isPl ? 'Podgląd okładki na siatce Twojego profilu' : 'Cover preview on your profile grid'}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="relative aspect-[3/4] rounded-[10px] overflow-hidden border-2 border-[#8B5CF6] bg-[#1B1E26]">
                      {effectiveCoverUrl ? (
                        <img src={effectiveCoverUrl} alt="" className="w-full h-full object-cover" />
                      ) : primaryVideo ? (
                        <video src={primaryVideo.url} muted playsInline className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#8B5CF6]/40 to-[#111318]" />
                      )}
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#8B5CF6] text-[8px] font-bold text-white">
                        {isPl ? 'NOWA' : 'NEW'}
                      </span>
                      <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/65 text-[8px] font-mono-tabular text-white">
                        {formatStudioTime(totalDuration)}
                      </span>
                    </div>
                    {[1, 2, 3, 4, 5].map((idx) => (
                      <div
                        key={idx}
                        className="aspect-[3/4] rounded-[10px] border border-[#262A36] bg-[#171922]"
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Cover Picker Actions */}
              <div className="w-full grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCaptureCurrentFrame}
                  disabled={!primaryVideo}
                  className="min-h-[38px] px-2.5 rounded-[10px] border border-[#262A36] bg-[#1B1E26] hover:border-[#8B5CF6]/60 disabled:opacity-40 text-[11px] font-semibold text-[#E2E8F0] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
                  <span className="truncate">{isPl ? 'Klatka z filmu' : 'From video'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[38px] px-2.5 rounded-[10px] border border-[#262A36] bg-[#1B1E26] hover:border-[#8B5CF6]/60 text-[11px] font-semibold text-[#E2E8F0] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
                  <span className="truncate">{isPl ? 'Własna okładka' : 'Upload cover'}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadCover}
                  className="hidden"
                />
              </div>

              {photoSegments.length > 0 && (
                <div className="w-full flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {photoSegments.slice(0, 6).map((seg) => (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => {
                        onSetPoster(seg.url, seg.localFile);
                        onChangeCoverOverlay({ ...coverOverlay, sourceType: 'photo' });
                        setCoverNotice(isPl ? 'Wybrano zdjęcie jako okładkę.' : 'Photo set as cover.');
                      }}
                      className={`w-10 h-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                        effectiveCoverUrl === seg.url ? 'border-[#8B5CF6]' : 'border-[#262A36]'
                      }`}
                    >
                      <img src={seg.url} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {coverNotice && (
                <p className="w-full text-[11px] text-[#A78BFA] text-center">{coverNotice}</p>
              )}
            </div>
          </section>

          {/* RIGHT: Quality Check + Basic Settings + Collapsible Advanced */}
          <section className="space-y-4">
            {/* Quality Verification */}
            <div className="rounded-[16px] border border-[#262A36] bg-[#14161C] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#F4F5F8] inline-flex items-center gap-1.5">
                  {warningCount > 0 ? (
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  )}
                  <span>
                    {isPl ? 'Weryfikacja przed publikacją' : 'Pre-publish check'}
                  </span>
                </span>
                <span className="text-[11px] text-[#9AA2B2]">
                  {warningCount > 0
                    ? isPl
                      ? `${warningCount} uwag`
                      : `${warningCount} notes`
                    : isPl
                    ? 'Wszystko gotowe'
                    : 'All set'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {qualityChecks.map((check) => (
                  <div
                    key={check.id}
                    className={`rounded-[11px] border p-2.5 flex items-start justify-between gap-2 ${
                      check.severity === 'warn'
                        ? 'border-amber-400/35 bg-amber-400/5'
                        : 'border-[#262A36] bg-[#111318]'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[11px] font-semibold text-[#F4F5F8] inline-flex items-center gap-1">
                        {check.severity === 'warn' ? (
                          <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                        )}
                        <span className="truncate">{check.label}</span>
                      </p>
                      <p className="text-[10px] text-[#9AA2B2] leading-snug">{check.detail}</p>
                    </div>
                    {check.actionLabel && check.onAction && (
                      <button
                        type="button"
                        onClick={check.onAction}
                        className="px-2 py-1 rounded-md bg-[#1B1E26] border border-[#262A36] hover:border-[#8B5CF6] text-[10px] font-semibold text-[#C4B5FD] shrink-0 cursor-pointer"
                      >
                        {check.actionLabel}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Basic Settings */}
            <div className="rounded-[16px] border border-[#262A36] bg-[#14161C] p-4 space-y-3.5">
              <h2 className="font-display text-sm font-bold text-[#F4F5F8]">
                {isPl ? 'Podstawowe informacje' : 'Basic details'}
              </h2>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#CBD5E1]">
                  {isPl ? 'Tytuł' : 'Title'}
                </span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => onChangeTitle(e.target.value)}
                  maxLength={80}
                  placeholder={isPl ? 'Krótki, chwytliwy tytuł rolki…' : 'Short catchy reel title…'}
                  className="w-full h-10 px-3 rounded-[10px] bg-[#0D0E12] border border-[#262A36] text-sm text-[#F4F5F8] placeholder:text-[#6B7280] focus:outline-none focus:border-[#8B5CF6]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#CBD5E1]">
                    {isPl ? 'Opis' : 'Description'}
                  </span>
                  <span className="text-[10px] font-mono-tabular text-[#6B7280]">
                    {description.length}/500
                  </span>
                </div>
                <textarea
                  value={description}
                  onChange={(e) => onChangeDescription(e.target.value.slice(0, 500))}
                  rows={3}
                  placeholder={
                    isPl
                      ? 'Opowiedz krótko, o czym jest ten film…'
                      : 'Tell viewers what this video is about…'
                  }
                  className="w-full p-3 rounded-[10px] bg-[#0D0E12] border border-[#262A36] text-sm text-[#F4F5F8] placeholder:text-[#6B7280] focus:outline-none focus:border-[#8B5CF6] resize-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#CBD5E1]">
                  {isPl ? 'Hashtagi' : 'Hashtags'}
                </span>
                <input
                  type="text"
                  value={hashtagsInput}
                  onChange={(e) => onChangeHashtagsInput(e.target.value)}
                  placeholder={isPl ? '#rolki #podroze #montaz' : '#reels #travel #editing'}
                  className="w-full h-10 px-3 rounded-[10px] bg-[#0D0E12] border border-[#262A36] text-sm text-[#F4F5F8] placeholder:text-[#6B7280] focus:outline-none focus:border-[#8B5CF6]"
                />
                {parsedHashtags.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {parsedHashtags.slice(0, 8).map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md bg-[#8B5CF6]/15 text-[10px] text-[#C4B5FD] font-medium"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </label>

              {/* Visibility */}
              <div className="space-y-1.5 pt-1">
                <span className="text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[#A78BFA]" />
                  <span>{isPl ? 'Widoczność publikacji' : 'Visibility'}</span>
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {visibilityOptions.map((opt) => {
                    const active = visibility === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={opt.disabled}
                        onClick={() => onChangeVisibility(opt.id)}
                        className={`p-2.5 rounded-[11px] border text-left space-y-0.5 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                          active
                            ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-white'
                            : 'border-[#262A36] bg-[#0D0E12] text-[#CBD5E1] hover:border-[#8B5CF6]/50'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          <span className={active ? 'text-[#C4B5FD]' : 'text-[#9AA2B2]'}>
                            {opt.icon}
                          </span>
                          <span>{opt.label}</span>
                        </div>
                        <p className="text-[10px] text-[#9AA2B2] leading-snug">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Collapsible Advanced Settings */}
            <div className="rounded-[16px] border border-[#262A36] bg-[#14161C] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer hover:bg-[#1B1E26]/60 transition-colors"
              >
                <div>
                  <h3 className="text-xs font-bold text-[#F4F5F8]">
                    {isPl ? 'Ustawienia zaawansowane' : 'Advanced settings'}
                  </h3>
                  <p className="text-[10px] text-[#9AA2B2]">
                    {isPl
                      ? 'Oznaczanie użytkowników, lokalizacja, komentarze i ankieta'
                      : 'Mentions, location, comments, and poll'}
                  </p>
                </div>
                {showAdvanced ? (
                  <ChevronUp className="w-4 h-4 text-[#9AA2B2]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#9AA2B2]" />
                )}
              </button>

              {showAdvanced && (
                <div className="px-4 pb-4 pt-2 border-t border-[#262A36] space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5">
                        <UserPlus className="w-3.5 h-3.5 text-[#A78BFA]" />
                        <span>{isPl ? 'Oznacz użytkowników' : 'Tag users'}</span>
                      </span>
                      <input
                        type="text"
                        value={mentionsText}
                        onChange={(e) => onChangeMentionsText(e.target.value)}
                        placeholder="@ania @kuba"
                        className="w-full h-9 px-3 rounded-[10px] bg-[#0D0E12] border border-[#262A36] text-xs text-[#F4F5F8] placeholder:text-[#6B7280] focus:outline-none focus:border-[#8B5CF6]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#A78BFA]" />
                        <span>{isPl ? 'Lokalizacja' : 'Location'}</span>
                      </span>
                      <input
                        type="text"
                        value={locationText}
                        onChange={(e) => onChangeLocationText(e.target.value)}
                        placeholder={isPl ? 'np. Warszawa, Kraków' : 'e.g. Warsaw, London'}
                        className="w-full h-9 px-3 rounded-[10px] bg-[#0D0E12] border border-[#262A36] text-xs text-[#F4F5F8] placeholder:text-[#6B7280] focus:outline-none focus:border-[#8B5CF6]"
                      />
                    </label>
                  </div>

                  {/* Comments toggle */}
                  <div className="rounded-[12px] border border-[#262A36] bg-[#0D0E12] px-3 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F4F5F8] inline-flex items-center gap-1.5">
                        <MessageCircle className="w-3.5 h-3.5 text-[#A78BFA]" />
                        <span>{isPl ? 'Zezwalaj na komentarze' : 'Allow comments'}</span>
                      </p>
                      <p className="text-[10px] text-[#9AA2B2]">
                        {isPl ? 'Widzowie mogą odpowiadać pod filmem.' : 'Viewers can comment on this reel.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={allowComments}
                      onClick={() => onChangeAllowComments(!allowComments)}
                      className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                        allowComments ? 'bg-[#8B5CF6]' : 'bg-[#262A36]'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${
                          allowComments ? 'left-6' : 'left-1'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Poll builder */}
                  <div className="rounded-[12px] border border-[#262A36] bg-[#0D0E12] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#F4F5F8] inline-flex items-center gap-1.5">
                        <BarChart3 className="w-3.5 h-3.5 text-[#A78BFA]" />
                        <span>{isPl ? 'Ankieta dla widzów' : 'Viewer poll'}</span>
                      </p>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={pollConfig.enabled}
                        onClick={() =>
                          onChangePollConfig({ ...pollConfig, enabled: !pollConfig.enabled })
                        }
                        className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                          pollConfig.enabled ? 'bg-[#8B5CF6]' : 'bg-[#262A36]'
                        }`}
                      >
                        <span
                          className={`block w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${
                            pollConfig.enabled ? 'left-6' : 'left-1'
                          }`}
                        />
                      </button>
                    </div>

                    {pollConfig.enabled && (
                      <div className="space-y-2 pt-1">
                        <input
                          type="text"
                          value={pollConfig.question}
                          onChange={(e) =>
                            onChangePollConfig({ ...pollConfig, question: e.target.value })
                          }
                          placeholder={isPl ? 'Pytanie ankiety…' : 'Poll question…'}
                          className="w-full h-9 px-3 rounded-[9px] bg-[#14161C] border border-[#262A36] text-xs text-[#F4F5F8] placeholder:text-[#6B7280] focus:outline-none focus:border-[#8B5CF6]"
                        />
                        <div className="space-y-1.5">
                          {pollConfig.options.map((opt, idx) => {
                            const letter = String.fromCharCode(65 + idx);
                            return (
                              <div key={opt.id} className="flex items-center gap-1.5">
                                <span className="w-5 text-[10px] font-mono-tabular text-[#A78BFA] font-bold text-center">
                                  {letter}
                                </span>
                                <input
                                  type="text"
                                  value={opt.label}
                                  onChange={(e) => updatePollOption(opt.id, e.target.value)}
                                  placeholder={isPl ? `Opcja ${letter}` : `Option ${letter}`}
                                  className="flex-1 h-8 px-2.5 rounded-[8px] bg-[#14161C] border border-[#262A36] text-xs text-[#F4F5F8] placeholder:text-[#6B7280] focus:outline-none focus:border-[#8B5CF6]"
                                />
                                {pollConfig.options.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() => removePollOption(opt.id)}
                                    aria-label={isPl ? 'Usuń opcję' : 'Remove option'}
                                    className="w-7 h-7 rounded-md hover:bg-[#1B1E26] text-[#9AA2B2] hover:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                        {pollConfig.options.length < 4 && (
                          <button
                            type="button"
                            onClick={addPollOption}
                            className="text-[11px] font-medium text-[#A78BFA] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{isPl ? 'Dodaj opcję' : 'Add option'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Prominent Bottom Action Bar */}
      <footer className="sticky bottom-0 z-20 border-t border-[#262A36] bg-[#111318]/98 backdrop-blur-md px-3 sm:px-5 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
        <div className="max-w-5xl mx-auto space-y-2">
          {publishError && (
            <div className="rounded-[10px] border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{publishError}</span>
            </div>
          )}

          {uploadProgressLabel && (
            <p className="text-[11px] text-[#A78BFA] inline-flex items-center gap-1.5">
              <Upload className="w-3 h-3 animate-pulse" />
              <span>{uploadProgressLabel}</span>
            </p>
          )}

          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              size="md"
              isLoading={savingDraft}
              disabled={publishing}
              leftIcon={<Save className="w-4 h-4" />}
              onClick={() => void onSaveDraft()}
              className="flex-1 sm:flex-none sm:min-w-[190px] rounded-[12px] border-[#262A36] bg-[#1B1E26] text-[#F4F5F8] hover:border-[#8B5CF6]/60"
            >
              {isPl ? 'Zapisz bez publikacji' : 'Save draft'}
            </Button>

            <Button
              size="md"
              isLoading={publishing}
              disabled={savingDraft}
              leftIcon={<Rocket className="w-4 h-4" />}
              onClick={() => void onPublish()}
              className="flex-[1.5] sm:flex-1 rounded-[12px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-bold border-0 shadow-lg shadow-[#8B5CF6]/20"
            >
              {isPl ? 'Opublikuj' : 'Publish'}
            </Button>
          </div>
        </div>
      </footer>
    </div>
  );
}
