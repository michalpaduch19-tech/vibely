import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Captions,
  Eye,
  Film,
  FolderPlus,
  Heart,
  Info,
  Maximize2,
  MessageCircle,
  Minimize2,
  Music2,
  Pause,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ClipPoll, VibeItem } from '../../types/vibe';
import { formatDisplayNameOnly } from '../../utils/formatters';
import { renderTextWithHashtags } from '../../utils/hashtags';
import { isVideoMediaUrl } from '../../utils/media';
import {
  buildSegmentFilterCss,
  buildTextLayerStyleProps,
  computeSegmentMediaTransform,
  computeStudioTimeline,
  findActiveTimelineSlot,
  getTextFontClass,
} from '../../utils/studio';
import { isStudioSynthTrackId, studioAudioSynth } from '../../utils/studioAudio';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { DropdownMenu, DropdownMenuItem } from '../ui/Dropdown';
import { VibeLoader } from '../ui/FeedbackStates';
import { ClipInfoOverlay } from './ClipInfoOverlay';
import { ClipPollOverlay } from './ClipPollOverlay';

interface CaptionCue {
  startSeconds: number | null;
  text: string;
}

function parseCaptionLines(raw?: string): CaptionCue[] {
  if (!raw || !raw.trim()) return [];
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((line) => {
    const match = line.match(/^\[(\d{1,2}):(\d{2})(?::(\d{2}))?\]\s*(.+)$/);
    if (!match) {
      return { startSeconds: null, text: line };
    }
    const first = Number(match[1]);
    const second = Number(match[2]);
    const third = match[3] !== undefined ? Number(match[3]) : null;
    const startSeconds =
      third !== null ? first * 3600 + second * 60 + third : first * 60 + second;
    return {
      startSeconds,
      text: match[4].trim(),
    };
  });
}

export interface ClipPlayerStageProps {
  clip: VibeItem;
  isActive: boolean;
  shouldLoadVideo: boolean;
  preloadPriority?: 'auto' | 'metadata' | 'none';
  isOwnClip: boolean;
  isLimitedRevealed: boolean;
  onRevealLimited: (clipId: string) => void;
  autoplay: boolean;
  dataSaver: boolean;
  captionsEnabled: boolean;
  onToggleCaptions: () => void;
  muted: boolean;
  volume: number;
  onToggleMute: () => void;
  onChangeVolume: (next: number) => void;
  isBreakPaused: boolean;
  onPlaybackActiveChange?: (playing: boolean) => void;
  initialTimeSeconds?: number;
  onSavePlaybackTime?: (clipId: string, seconds: number) => void;
  onOpenAuthorProfile: (authorId: string) => void;
  onHashtagClick?: (tag: string) => void;
  onToggleLike?: () => void;
  onEnsureLike?: () => void;
  onOpenComments?: () => void;
  onToggleSave?: () => void;
  isSaved?: boolean;
  onShare?: () => void;
  onToggleFollow?: () => void;
  isFollowing?: boolean;
  isPendingFollow?: boolean;
  isFollowBusy?: boolean;
  moreMenuItems?: DropdownMenuItem[];
  onReportPoll?: (poll: ClipPoll) => void;
  breakOverlay?: React.ReactNode;
  infoOverlayOpen?: boolean;
  onOpenInfoOverlay?: () => void;
  onCloseInfoOverlay?: () => void;
  onOpenAudioPage?: () => void;
  onOpenCollections?: () => void;
  playerCommand?: {
    type: 'toggle-play' | 'seek-delta';
    deltaSeconds?: number;
    seq: number;
  } | null;
  topInsetMobileClass?: string;
}

const BACKDROP_FALLBACK_CLASS: Record<VibeItem['backdropVariant'], string> = {
  'violet-blue':
    'bg-[radial-gradient(circle_at_24%_20%,rgba(109,74,255,0.34),transparent_56%),radial-gradient(circle_at_80%_78%,rgba(140,200,255,0.22),transparent_54%),#080C17]',
  'mint-navy':
    'bg-[radial-gradient(circle_at_24%_22%,rgba(110,231,183,0.28),transparent_56%),radial-gradient(circle_at_80%_82%,rgba(109,74,255,0.22),transparent_54%),#080C17]',
  'lavender-mist':
    'bg-[radial-gradient(circle_at_30%_22%,rgba(184,169,255,0.34),transparent_56%),radial-gradient(circle_at_75%_80%,rgba(109,74,255,0.24),transparent_54%),#0B1121]',
  none: 'bg-[#080C17]',
};

function ClipPlayerStageInner({
  clip,
  isActive,
  shouldLoadVideo,
  preloadPriority,
  isOwnClip,
  isLimitedRevealed,
  onRevealLimited,
  autoplay,
  dataSaver,
  captionsEnabled,
  onToggleCaptions,
  muted,
  volume,
  onToggleMute,
  onChangeVolume,
  isBreakPaused,
  onPlaybackActiveChange,
  initialTimeSeconds = 0,
  onSavePlaybackTime,
  onOpenAuthorProfile,
  onHashtagClick,
  onToggleLike,
  onEnsureLike,
  onOpenComments,
  onToggleSave,
  isSaved = false,
  onShare,
  onToggleFollow,
  isFollowing = false,
  isPendingFollow = false,
  isFollowBusy = false,
  moreMenuItems,
  onReportPoll,
  breakOverlay,
  infoOverlayOpen = false,
  onOpenInfoOverlay,
  onCloseInfoOverlay,
  onOpenAudioPage,
  onOpenCollections,
  playerCommand,
  topInsetMobileClass = 'pt-3',
}: ClipPlayerStageProps) {
  const { language, t, format } = useLanguage();
  const { isLowPower } = useTheme();
  const { getAuthorPremiumState } = useWorkspace();
  const authorPremium = getAuthorPremiumState(clip.authorId);
  const authorPremiumFrame = authorPremium.active
    ? authorPremium.customization?.frameId
    : undefined;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const restoredSeekRef = useRef<string | null>(null);
  const lastSavedTimeRef = useRef<number>(initialTimeSeconds);
  const lastUiTimeCommitRef = useRef<number>(0);
  const currentTimeRef = useRef<number>(initialTimeSeconds);
  const wasPlayingBeforeInfoRef = useRef(false);
  const prevInfoOverlayOpenRef = useRef(false);

  const reducedMotion =
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('vs-reduced-motion');

  const studioTimeline = useMemo(() => {
    if (!clip.segments || clip.segments.length === 0) return null;
    return computeStudioTimeline(clip.segments);
  }, [clip.segments]);

  const rawVideoUrl =
    clip.videoUrl ||
    (isVideoMediaUrl(clip.mediaPreviewUrl) ? clip.mediaPreviewUrl : undefined);
  const posterSrc =
    clip.posterUrl ||
    (!isVideoMediaUrl(clip.mediaPreviewUrl) ? clip.mediaPreviewUrl : undefined);

  const hasStudioSegments = Boolean(studioTimeline && studioTimeline.slots.length > 0);
  const hasRealVideo = hasStudioSegments
    ? Boolean(studioTimeline?.slots.some((s) => s.segment.kind === 'video'))
    : Boolean(rawVideoUrl);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [studioLoopTick, setStudioLoopTick] = useState(0);
  const [dataSaverUnlocked, setDataSaverUnlocked] = useState(!dataSaver);
  const [currentTime, setCurrentTime] = useState(initialTimeSeconds);
  const [duration, setDuration] = useState(
    studioTimeline?.totalDuration ?? clip.durationSeconds ?? 15
  );
  const [posterError, setPosterError] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [showVolumePopover, setShowVolumePopover] = useState(false);
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('cover');
  const [tapPulse, setTapPulse] = useState<'play' | 'pause' | null>(null);
  const [heartBursts, setHeartBursts] = useState<
    Array<{ id: number; x: number; y: number }>
  >([]);
  const heartBurstSeqRef = useRef(0);
  const lastStageTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const singleTapTimerRef = useRef<number | null>(null);
  const heartTimersRef = useRef<number[]>([]);

  const isLimitedBlocked =
    clip.moderationStatus === 'limited' && !isOwnClip && !isLimitedRevealed;

  const parsedCaptions = useMemo(() => parseCaptionLines(clip.captions), [clip.captions]);
  const hasTimedCaptions = useMemo(
    () => parsedCaptions.some((c) => c.startSeconds !== null),
    [parsedCaptions]
  );
  const needsLiveTimeState =
    isActive ||
    hasStudioSegments ||
    Boolean(clip.textLayers?.length) ||
    Boolean(clip.stickerLayers?.length) ||
    Boolean(clip.pollId) ||
    (captionsEnabled && hasTimedCaptions);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  // Reset / restore state when switching to this clip or toggling active state
  useEffect(() => {
    const total = studioTimeline?.totalDuration ?? clip.durationSeconds ?? 15;
    const safeInitial =
      initialTimeSeconds > 0.5 && initialTimeSeconds < Math.max(1, total - 0.8)
        ? initialTimeSeconds
        : 0;

    restoredSeekRef.current = null;
    lastSavedTimeRef.current = safeInitial;
    lastUiTimeCommitRef.current = 0;
    currentTimeRef.current = safeInitial;
    setCurrentTime(safeInitial);
    setDuration(total);
    setVideoError(false);
    setIsBuffering(false);
    setPosterError(false);
    setCaptionExpanded(false);
    setShowVolumePopover(false);
    setDataSaverUnlocked(!dataSaver);
    setIsPlaying(
      isActive && autoplay && !dataSaver && !isBreakPaused && !isLimitedBlocked
    );
  }, [
    clip.id,
    clip.durationSeconds,
    studioTimeline?.totalDuration,
    dataSaver,
    isActive,
    autoplay,
    isBreakPaused,
    isLimitedBlocked,
    initialTimeSeconds,
  ]);

  // Persist playback position when deactivated or unmounted, and guarantee video stops on unmount
  useEffect(() => {
    const vid = videoRef.current;
    return () => {
      if (vid) {
        vid.pause();
      }
      if (lastSavedTimeRef.current > 0.5) {
        onSavePlaybackTime?.(clip.id, lastSavedTimeRef.current);
      }
    };
  }, [clip.id, onSavePlaybackTime]);

  useEffect(() => {
    const timersRef = heartTimersRef;
    return () => {
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      timersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!isActive || infoOverlayOpen) {
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastStageTapRef.current = null;
    }
    if (!isActive) {
      setIsPlaying(false);
      setHeartBursts([]);
      if (videoRef.current) {
        videoRef.current.pause();
      }
      if (lastSavedTimeRef.current > 0.5) {
        onSavePlaybackTime?.(clip.id, lastSavedTimeRef.current);
      }
    }
  }, [isActive, infoOverlayOpen, clip.id, onSavePlaybackTime]);

  useEffect(() => {
    if (isBreakPaused && isPlaying) {
      setIsPlaying(false);
    }
  }, [isBreakPaused, isPlaying]);

  // Pause cleanly while the long-press info inspector is open, and restore when closed
  useEffect(() => {
    const prevOpen = prevInfoOverlayOpenRef.current;
    prevInfoOverlayOpenRef.current = infoOverlayOpen;

    if (!prevOpen && infoOverlayOpen) {
      wasPlayingBeforeInfoRef.current = isPlaying;
      if (isPlaying) {
        setIsPlaying(false);
      }
      videoRef.current?.pause();
    } else if (prevOpen && !infoOverlayOpen) {
      if (
        wasPlayingBeforeInfoRef.current &&
        isActive &&
        !isBreakPaused &&
        !isLimitedBlocked
      ) {
        setIsPlaying(true);
      }
      wasPlayingBeforeInfoRef.current = false;
    }
  }, [infoOverlayOpen, isActive, isBreakPaused, isLimitedBlocked, isPlaying]);

  // Auto-pause video/timeline when browser tab goes to background
  useEffect(() => {
    if (!isActive) return;
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        setIsPlaying(false);
        videoRef.current?.pause();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [isActive]);

  // Handle keyboard play/pause and ±5s seek commands
  useEffect(() => {
    if (!playerCommand || !isActive || isLimitedBlocked || isBreakPaused || infoOverlayOpen) return;
    if (playerCommand.type === 'toggle-play') {
      if (hasRealVideo && dataSaver && !dataSaverUnlocked) {
        setDataSaverUnlocked(true);
        setIsPlaying(true);
      } else {
        setIsPlaying((prev) => !prev);
      }
    } else if (playerCommand.type === 'seek-delta') {
      const delta = playerCommand.deltaSeconds ?? 0;
      const base = lastSavedTimeRef.current;
      const target = Math.max(0, Math.min(duration, base + delta));
      lastSavedTimeRef.current = target;
      currentTimeRef.current = target;
      onSavePlaybackTime?.(clip.id, target);
      setCurrentTime(target);
      if (videoRef.current && !hasStudioSegments && rawVideoUrl) {
        try {
          videoRef.current.currentTime = target;
        } catch {
          // Ignore seek before metadata
        }
      }
    }
  }, [
    playerCommand,
    isActive,
    isLimitedBlocked,
    isBreakPaused,
    hasRealVideo,
    dataSaver,
    dataSaverUnlocked,
    duration,
    hasStudioSegments,
    rawVideoUrl,
    clip.id,
    onSavePlaybackTime,
  ]);

  useEffect(() => {
    if (!isActive) return;
    onPlaybackActiveChange?.(
      isPlaying && !videoError && !isBreakPaused && !isLimitedBlocked && !infoOverlayOpen
    );
  }, [
    isActive,
    isPlaying,
    videoError,
    isBreakPaused,
    isLimitedBlocked,
    infoOverlayOpen,
    onPlaybackActiveChange,
  ]);

  const activeStudioFrame = useMemo(() => {
    if (!studioTimeline || studioTimeline.slots.length === 0) return null;
    return findActiveTimelineSlot(studioTimeline.slots, currentTime);
  }, [studioTimeline, currentTime]);

  const activeStudioFrameRef = useRef(activeStudioFrame);
  activeStudioFrameRef.current = activeStudioFrame;

  const activeSegment = activeStudioFrame?.slot?.segment ?? null;
  const activeSegmentId = activeSegment?.id ?? null;
  const activeSegmentRate =
    activeSegment?.kind === 'video'
      ? Math.min(2, Math.max(0.25, activeSegment.playbackRate ?? 1))
      : 1;
  const activeSegmentTrimStart = activeSegment?.trimStart ?? 0;

  const currentVideoSrc = hasStudioSegments
    ? activeSegment?.kind === 'video'
      ? activeSegment.url
      : undefined
    : rawVideoUrl;

  const canAttachVideoSrc =
    Boolean(currentVideoSrc) &&
    shouldLoadVideo &&
    (!dataSaver || dataSaverUnlocked) &&
    !isLimitedBlocked;

  // Apply volume * clip.originalAudioVolume (with optional ducking when background synth music plays)
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !canAttachVideoSrc) return;
    const baseClipAudio =
      typeof clip.originalAudioVolume === 'number'
        ? Math.min(1, Math.max(0, clip.originalAudioVolume))
        : 1;
    const duckFactor =
      clip.musicAttribution?.duckOriginalAudio && clip.musicAttribution?.title ? 0.55 : 1;
    videoEl.volume = Math.min(1, Math.max(0, volume * baseClipAudio * duckFactor));
    videoEl.muted = !isActive || muted;
  }, [isActive, volume, muted, canAttachVideoSrc, clip.originalAudioVolume, clip.musicAttribution]);

  // Play built-in Vibely Studio synth music when active clip uses a synth track
  useEffect(() => {
    const trackId = clip.musicAttribution?.trackId;
    if (!isStudioSynthTrackId(trackId)) return;

    if (isActive && isPlaying && !muted && !isBreakPaused && !isLimitedBlocked && !infoOverlayOpen) {
      const musicVol = Math.min(1, Math.max(0, (clip.musicAttribution?.volume ?? 0.6) * volume));
      studioAudioSynth.start(
        trackId,
        musicVol,
        clip.musicAttribution?.fadeInSeconds ?? 0.4
      );
    } else if (isActive) {
      studioAudioSynth.stop(clip.musicAttribution?.fadeOutSeconds ?? 0.25);
    }

    return () => {
      if (isActive) {
        studioAudioSynth.stop(0.1);
      }
    };
  }, [
    isActive,
    isPlaying,
    muted,
    volume,
    isBreakPaused,
    isLimitedBlocked,
    infoOverlayOpen,
    clip.musicAttribution,
  ]);

  // Video play/pause & segment rate sync — NEVER depends on 100ms activeStudioFrame ticks!
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !canAttachVideoSrc) return;

    if (Math.abs(videoEl.playbackRate - activeSegmentRate) > 0.01) {
      videoEl.playbackRate = activeSegmentRate;
    }

    if (activeSegmentId && activeStudioFrameRef.current?.slot?.segment.kind === 'video') {
      const targetTime =
        activeSegmentTrimStart + activeStudioFrameRef.current.localTime * activeSegmentRate;
      if (studioLoopTick > 0 && videoEl.ended) {
        try {
          videoEl.currentTime = targetTime;
        } catch {
          // Ignore seek before metadata
        }
      } else if (Math.abs(videoEl.currentTime - targetTime) > 0.45) {
        try {
          videoEl.currentTime = targetTime;
        } catch {
          // Ignore seek before metadata
        }
      }
    }

    if (isActive && isPlaying && !isBreakPaused && !isLimitedBlocked && !infoOverlayOpen) {
      if (videoEl.paused) {
        const playPromise = videoEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            if (!videoEl.muted) {
              videoEl.muted = true;
              void videoEl.play().catch(() => {
                setIsPlaying(false);
              });
            } else {
              setIsPlaying(false);
            }
          });
        }
      }
    } else if (!videoEl.paused) {
      videoEl.pause();
    }
  }, [
    isActive,
    isPlaying,
    canAttachVideoSrc,
    isBreakPaused,
    isLimitedBlocked,
    infoOverlayOpen,
    reloadNonce,
    studioLoopTick,
    activeSegmentId,
    activeSegmentRate,
    activeSegmentTrimStart,
  ]);

  // Unified timeline clock ONLY for Studio multi-segment clips or photo/backdrop clips
  const usesTimelineClock =
    hasStudioSegments || (!rawVideoUrl && !hasStudioSegments);

  useEffect(() => {
    if (!usesTimelineClock || !isActive || !isPlaying || isBreakPaused || isLimitedBlocked || infoOverlayOpen) {
      return;
    }
    const totalSeconds = Math.max(1.5, duration);
    const stepSeconds = 0.16;
    const interval = window.setInterval(() => {
      const next = Number((currentTimeRef.current + stepSeconds).toFixed(2));
      if (next >= totalSeconds) {
        currentTimeRef.current = 0;
        lastSavedTimeRef.current = 0;
        onSavePlaybackTime?.(clip.id, 0);
        setCurrentTime(0);
        setStudioLoopTick((tick) => tick + 1);
      } else {
        currentTimeRef.current = next;
        lastSavedTimeRef.current = next;
        setCurrentTime(next);
      }
    }, 160);
    return () => window.clearInterval(interval);
  }, [
    usesTimelineClock,
    isActive,
    isPlaying,
    isBreakPaused,
    isLimitedBlocked,
    infoOverlayOpen,
    duration,
    clip.id,
    onSavePlaybackTime,
  ]);

  const activeCaptionText = useMemo(() => {
    if (!captionsEnabled || parsedCaptions.length === 0) return null;
    const timed = parsedCaptions.filter((c) => c.startSeconds !== null);
    if (timed.length > 0) {
      let chosen = timed[0].text;
      for (const cue of timed) {
        if ((cue.startSeconds ?? 0) <= currentTime) {
          chosen = cue.text;
        }
      }
      return chosen;
    }
    return parsedCaptions.map((c) => c.text).join(' ');
  }, [captionsEnabled, parsedCaptions, currentTime]);

  const activeTextLayers = useMemo(() => {
    if (!clip.textLayers || clip.textLayers.length === 0) return [];
    return clip.textLayers.filter(
      (layer) => currentTime >= layer.startTime && currentTime <= layer.endTime
    );
  }, [clip.textLayers, currentTime]);

  const activeStickerLayers = useMemo(() => {
    if (!clip.stickerLayers || clip.stickerLayers.length === 0) return [];
    return clip.stickerLayers.filter(
      (st) => currentTime >= st.startTime && currentTime <= st.endTime
    );
  }, [clip.stickerLayers, currentTime]);

  const activeTransform = useMemo(() => {
    if (!activeSegment || !activeStudioFrame) {
      return { transform: 'none', opacity: 1 };
    }
    return computeSegmentMediaTransform({
      segment: activeSegment,
      progress: activeStudioFrame.progress,
      localTime: activeStudioFrame.localTime,
      reducedMotion,
    });
  }, [activeSegment, activeStudioFrame, reducedMotion]);

  // Extra hashtags defined on doc but not already present inline in content
  const extraHashtags = useMemo(() => {
    if (!clip.hashtags || clip.hashtags.length === 0) return [];
    const lowerContent = clip.content.toLowerCase();
    return clip.hashtags.filter(
      (tag) => !lowerContent.includes(`#${tag.toLowerCase()}`)
    );
  }, [clip.hashtags, clip.content]);

  const triggerTapPulse = (state: 'play' | 'pause') => {
    if (reducedMotion) return;
    setTapPulse(state);
    window.setTimeout(() => {
      setTapPulse((prev) => (prev === state ? null : prev));
    }, 420);
  };

  const handleTogglePlay = () => {
    if (!isActive || isLimitedBlocked || isBreakPaused) return;
    if (hasRealVideo && dataSaver && !dataSaverUnlocked) {
      setDataSaverUnlocked(true);
      setIsPlaying(true);
      triggerTapPulse('play');
      return;
    }
    setIsPlaying((prev) => {
      const next = !prev;
      triggerTapPulse(next ? 'play' : 'pause');
      return next;
    });
  };

  const spawnDoubleTapHeart = (
    clientX: number,
    clientY: number,
    surfaceEl: HTMLElement
  ) => {
    const rect = surfaceEl.getBoundingClientRect();
    const rawX = rect.width > 0 ? clientX - rect.left : 160;
    const rawY = rect.height > 0 ? clientY - rect.top : 240;
    const x =
      rect.width > 96 ? Math.min(rect.width - 48, Math.max(48, rawX)) : rect.width / 2;
    const y =
      rect.height > 152 ? Math.min(rect.height - 96, Math.max(56, rawY)) : rect.height / 2;
    const id = ++heartBurstSeqRef.current;

    setHeartBursts((prev) => [...prev.slice(-4), { id, x, y }]);
    const timerId = window.setTimeout(() => {
      setHeartBursts((prev) => prev.filter((item) => item.id !== id));
      heartTimersRef.current = heartTimersRef.current.filter((tId) => tId !== timerId);
    }, 1000);
    heartTimersRef.current.push(timerId);
  };

  const handleStageSurfaceClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!isActive || isLimitedBlocked || isBreakPaused || infoOverlayOpen) return;

    if (e.detail === 0) {
      handleTogglePlay();
      return;
    }

    const now = performance.now();
    const prev = lastStageTapRef.current;
    if (prev && now - prev.time <= 290) {
      const dist = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
      if (dist <= 56) {
        if (singleTapTimerRef.current !== null) {
          window.clearTimeout(singleTapTimerRef.current);
          singleTapTimerRef.current = null;
        }
        lastStageTapRef.current = null;
        spawnDoubleTapHeart(e.clientX, e.clientY, e.currentTarget);
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(10);
          } catch {
            // Ignore vibration restrictions
          }
        }
        if (onEnsureLike) {
          onEnsureLike();
        } else if (!clip.likedByMe) {
          onToggleLike?.();
        }
        return;
      }
    }

    lastStageTapRef.current = { time: now, x: e.clientX, y: e.clientY };
    if (singleTapTimerRef.current !== null) {
      window.clearTimeout(singleTapTimerRef.current);
    }
    singleTapTimerRef.current = window.setTimeout(() => {
      singleTapTimerRef.current = null;
      handleTogglePlay();
    }, 250);
  };

  const handleRetryVideo = () => {
    setVideoError(false);
    setIsBuffering(true);
    setReloadNonce((n) => n + 1);
    setIsPlaying(true);
  };

  const resolvedPreload =
    preloadPriority ?? (isLowPower || dataSaver ? 'none' : isActive ? 'auto' : 'metadata');

  const isLongContent = clip.content.length > 96 || clip.content.includes('\n');
  const videoFitClass = fitMode === 'contain' ? 'object-contain' : 'object-cover';

  return (
    <div
      role="region"
      aria-label={format(t.a11y.clipVideoAria, {
        title: clip.title || t.clips.untitledClip,
      })}
      onContextMenu={(e) => e.preventDefault()}
      className="vs-no-callout relative w-full h-full overflow-hidden bg-[#060913] select-none"
    >
      {/* Crisp 9:16 Video / Studio Slideshow Layer (hardware-promoted to eliminate mobile stutter) */}
      {canAttachVideoSrc && !videoError ? (
        <video
          key={`${clip.id}-${activeSegment?.id ?? 'main'}-${reloadNonce}`}
          ref={videoRef}
          src={currentVideoSrc}
          poster={posterSrc}
          preload={resolvedPreload}
          aria-label={format(t.a11y.clipVideoAria, {
            title: clip.title || t.clips.untitledClip,
          })}
          playsInline
          loop={!hasStudioSegments}
          muted={!isActive || muted}
          style={
            hasStudioSegments
              ? {
                  transform: activeTransform.transform,
                  opacity: activeTransform.opacity,
                  filter: buildSegmentFilterCss(activeSegment),
                }
              : { transform: 'translateZ(0)' }
          }
          onLoadedMetadata={(e) => {
            if (!hasStudioSegments) {
              const vidEl = e.currentTarget;
              const vidDuration = vidEl.duration;
              if (Number.isFinite(vidDuration) && vidDuration > 0) {
                setDuration(vidDuration);
                if (
                  restoredSeekRef.current !== clip.id &&
                  initialTimeSeconds > 0.5 &&
                  initialTimeSeconds < vidDuration - 0.8
                ) {
                  restoredSeekRef.current = clip.id;
                  try {
                    vidEl.currentTime = initialTimeSeconds;
                    currentTimeRef.current = initialTimeSeconds;
                    setCurrentTime(initialTimeSeconds);
                  } catch {
                    // Ignore initial seek error
                  }
                }
              }
            }
          }}
          onCanPlay={() => setIsBuffering(false)}
          onTimeUpdate={(e) => {
            if (!hasStudioSegments && isActive) {
              const tSec = e.currentTarget.currentTime;
              lastSavedTimeRef.current = tSec;
              currentTimeRef.current = tSec;
              onSavePlaybackTime?.(clip.id, tSec);

              if (needsLiveTimeState) {
                const nowMs = performance.now();
                if (nowMs - lastUiTimeCommitRef.current >= 180) {
                  lastUiTimeCommitRef.current = nowMs;
                  setCurrentTime(tSec);
                }
              }
            }
          }}
          onEnded={(e) => {
            if (!isActive) return;
            if (hasStudioSegments) {
              if ((studioTimeline?.slots.length ?? 0) <= 1 && activeSegment?.kind === 'video') {
                const vidEl = e.currentTarget;
                try {
                  vidEl.currentTime = activeSegmentTrimStart;
                } catch {
                  // Ignore seek errors
                }
                if (isPlaying && !isBreakPaused && !isLimitedBlocked && !infoOverlayOpen) {
                  void vidEl.play().catch(() => {
                    // Ignore transient play block
                  });
                }
              }
              return;
            }
            lastSavedTimeRef.current = 0;
            currentTimeRef.current = 0;
            onSavePlaybackTime?.(clip.id, 0);
            if (videoRef.current) {
              videoRef.current.currentTime = 0;
              void videoRef.current.play().catch(() => {
                setIsPlaying(false);
              });
            }
          }}
          onWaiting={() => {
            if (isActive) setIsBuffering(true);
          }}
          onPlaying={() => {
            setIsBuffering(false);
            if (isActive) setIsPlaying(true);
          }}
          onPause={(e) => {
            if (!hasStudioSegments && isActive && !e.currentTarget.ended) {
              setIsPlaying(false);
            }
          }}
          onError={() => {
            setIsBuffering(false);
            setVideoError(true);
            setIsPlaying(false);
          }}
          className={`w-full h-full ${videoFitClass} bg-[#060913]`}
        />
      ) : hasStudioSegments && activeSegment?.kind === 'image' ? (
        <img
          key={`${clip.id}-${activeSegment.id}`}
          src={activeSegment.url}
          alt={clip.title || t.clips.previewAlt}
          decoding="async"
          referrerPolicy="no-referrer"
          style={{
            transform: activeTransform.transform,
            opacity: activeTransform.opacity,
            filter: buildSegmentFilterCss(activeSegment),
          }}
          className={`w-full h-full ${videoFitClass} bg-[#060913] will-change-transform`}
        />
      ) : posterSrc && !posterError ? (
        <img
          src={posterSrc}
          alt={clip.title || t.clips.previewAlt}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setPosterError(true)}
          className={`w-full h-full ${videoFitClass} bg-[#060913]`}
        />
      ) : (
        <div
          className={`w-full h-full flex items-center justify-center ${BACKDROP_FALLBACK_CLASS[clip.backdropVariant]}`}
        >
          <Film className="w-12 h-12 text-[#B8A9FF]/25" aria-hidden="true" />
        </div>
      )}

      {/* Cover Overlay Title when paused at 0s */}
      {!isPlaying &&
        currentTime < 0.15 &&
        clip.coverOverlay?.text?.trim() && (
          <div
            style={{
              top: `${Math.min(78, Math.max(22, clip.coverOverlay.positionY ?? 50))}%`,
            }}
            className="pointer-events-none absolute inset-x-5 -translate-y-1/2 z-15 flex justify-center"
          >
            <span
              style={{ color: clip.coverOverlay.textColor || '#F8FAFC' }}
              className={`px-3.5 py-2 rounded-2xl text-center font-display text-lg font-bold leading-snug max-w-full break-words ${
                clip.coverOverlay.bgStyle === 'solid'
                  ? 'bg-[#080C17] border border-white/20 shadow-xl'
                  : clip.coverOverlay.bgStyle === 'glass'
                  ? 'bg-[#0C1224]/88 border border-white/20 shadow-lg'
                  : 'drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]'
              }`}
            >
              {clip.coverOverlay.text}
            </span>
          </div>
        )}

      {/* Slim Top/Bottom Edge Scrims — keep video center clear and bright */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#060913]/60 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#060913]/88 via-[#060913]/35 to-transparent"
        aria-hidden="true"
      />

      {/* Studio Sticker Layers */}
      {!isLimitedBlocked &&
        activeStickerLayers.map((st) => (
          <div
            key={st.id}
            style={{
              left: `${Math.min(76, Math.max(12, st.posX))}%`,
              top: `${Math.min(74, Math.max(12, st.posY))}%`,
              opacity: typeof st.opacity === 'number' ? Math.min(1, Math.max(0.2, st.opacity)) : 1,
              transform: `translate(-50%, -50%) scale(${st.scale}) rotate(${st.rotation}deg)`,
            }}
            className="pointer-events-none absolute z-18 select-none"
          >
            {st.category === 'vibely' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#0C1224]/88 border border-[#B8A9FF]/50 text-[11px] font-display font-bold tracking-wider text-white shadow-lg">
                <Sparkles className="w-3 h-3 text-[#6EE7B7]" />
                {st.glyph}
              </span>
            ) : (
              <span className="text-3xl leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
                {st.glyph}
              </span>
            )}
          </div>
        ))}

      {/* Studio Timed Text Overlays */}
      {!isLimitedBlocked &&
        activeTextLayers.map((layer) => {
          const styleProps = buildTextLayerStyleProps(layer);
          const bgClasses =
            layer.bgStyle === 'pill'
              ? 'px-3 py-1 rounded-xl bg-[#0B1121]/88 border border-white/20 shadow-lg'
              : layer.bgStyle === 'card'
              ? 'px-3.5 py-2 rounded-xl bg-[#0F172A] border border-white/20 shadow-xl'
              : layer.bgStyle === 'outline'
              ? 'px-2.5 py-1 rounded-lg border-2 border-white/75 bg-[#070B16]/45'
              : '';

          return (
            <div
              key={layer.id}
              style={{
                left: `${Math.min(74, Math.max(14, layer.posX))}%`,
                top: `${Math.min(74, Math.max(14, layer.posY))}%`,
                color: layer.color,
                fontSize: `${layer.fontSize}px`,
                opacity: styleProps.opacity,
                textAlign: styleProps.textAlign,
                textShadow: styleProps.textShadow,
                letterSpacing: styleProps.letterSpacing,
                textTransform: styleProps.textTransform,
                transform: `translate(-50%, -50%) rotate(${styleProps.rotation}deg)`,
              }}
              className={`pointer-events-none absolute z-18 max-w-[74%] break-words leading-tight ${getTextFontClass(
                layer.fontStyle
              )} ${bgClasses}`}
            >
              {layer.text}
            </div>
          );
        })}

      {/* Live Interactive Poll Overlay */}
      {isActive && !isLimitedBlocked && !breakOverlay && clip.pollId && (
        <ClipPollOverlay
          pollId={clip.pollId}
          clipAuthorId={clip.authorId}
          currentTime={currentTime}
          onReportPoll={onReportPoll}
        />
      )}

      {/* Minimal Top-Right Audio Quick Toggle (sits cleanly beneath top overlay bar) */}
      {hasRealVideo && (
        <div
          className="absolute top-[max(52px,calc(env(safe-area-inset-top)+44px))] right-0 z-20 px-2.5 flex items-center justify-end pointer-events-none"
        >
          <div data-no-swipe="true" className="relative pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleMute}
              onContextMenu={(e) => {
                e.preventDefault();
                setShowVolumePopover((prev) => !prev);
              }}
              aria-label={muted ? t.clips.unmuteAria : t.clips.muteAria}
              title={muted ? t.clips.unmuteAria : t.clips.muteAria}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white/95 hover:text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] transition-transform active:scale-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8A9FF] rounded-full"
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-5 h-5" strokeWidth={2} />
              ) : (
                <Volume2 className="w-5 h-5" strokeWidth={2} />
              )}
            </button>

            {showVolumePopover && (
              <div className="absolute right-0 top-11 px-3 py-2 rounded-2xl bg-[#070B16]/90 backdrop-blur-md border border-white/15 shadow-xl flex items-center gap-2 z-30">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  aria-label={t.clips.volumeAria}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  className="w-24 h-1.5 accent-[#B8A9FF] cursor-pointer"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Long-Press / Inspector Info Overlay */}
      {isActive && infoOverlayOpen && !isLimitedBlocked && !breakOverlay && onCloseInfoOverlay && (
        <ClipInfoOverlay
          clip={clip}
          durationSeconds={duration}
          isOwnClip={isOwnClip}
          isFollowing={isFollowing}
          isPendingFollow={isPendingFollow}
          isFollowBusy={isFollowBusy}
          onClose={onCloseInfoOverlay}
          onOpenAuthorProfile={onOpenAuthorProfile}
          onToggleFollow={onToggleFollow}
          onOpenComments={onOpenComments}
          onHashtagClick={onHashtagClick}
        />
      )}

      {/* Center Interactive Tap-to-Play/Pause Layer */}
      {isLimitedBlocked ? (
        <div className="absolute inset-0 z-30 bg-[#080C17]/94 p-6 flex flex-col items-center justify-center text-center gap-3">
          <ShieldAlert className="w-8 h-8 text-amber-400" />
          <p className="text-sm font-semibold text-white">
            {t.safety.limitedContentTitle}
          </p>
          <p className="text-xs text-[#C5D1EA] max-w-[260px]">
            {t.safety.limitedContentDesc}
          </p>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => onRevealLimited(clip.id)}
          >
            {t.safety.limitedContentRevealBtn}
          </Button>
        </div>
      ) : breakOverlay ? (
        <div className="absolute inset-0 z-30">{breakOverlay}</div>
      ) : hasRealVideo && dataSaver && !dataSaverUnlocked ? (
        <div className="absolute inset-0 z-20 bg-[#070B16]/80 p-6 flex flex-col items-center justify-center text-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#8CC8FF]/15 border border-[#8CC8FF]/30 flex items-center justify-center text-[#8CC8FF]">
            <Wifi className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-white">
            {t.clips.dataSaverGateTitle}
          </p>
          <p className="text-xs text-[#D3DCF0] max-w-[240px]">
            {t.clips.dataSaverGateDesc}
          </p>
          <Button
            size="sm"
            leftIcon={<Play className="w-3.5 h-3.5" />}
            onClick={() => {
              setDataSaverUnlocked(true);
              setIsPlaying(true);
            }}
          >
            {t.clips.dataSaverLoadBtn}
          </Button>
        </div>
      ) : videoError ? (
        <div className="absolute inset-0 z-20 bg-[#080C17]/92 p-6 flex flex-col items-center justify-center text-center gap-3">
          <AlertCircle className="w-8 h-8 text-rose-400" />
          <p className="text-sm font-semibold text-white">
            {t.clips.videoErrorTitle}
          </p>
          <p className="text-xs text-[#C5D1EA] max-w-[250px]">
            {t.clips.videoErrorDesc}
          </p>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            onClick={handleRetryVideo}
          >
            {t.clips.retryVideoBtn}
          </Button>
        </div>
      ) : (
        <button
          type="button"
          data-swipe-surface="true"
          onClick={handleStageSurfaceClick}
          aria-label={isPlaying ? t.clips.pauseClipAria : t.clips.playClipAria}
          className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer group focus:outline-none"
        >
          {isBuffering && isPlaying ? (
            <div className="w-14 h-14 rounded-full bg-[#070B16]/75 border border-white/20 flex items-center justify-center">
              <VibeLoader size="md" />
            </div>
          ) : tapPulse ? (
            <span className="w-14 h-14 rounded-full bg-[#070B16]/75 border border-white/25 flex items-center justify-center text-white scale-105 transition-transform duration-150">
              {tapPulse === 'play' ? (
                <Play className="w-6 h-6 ml-0.5" />
              ) : (
                <Pause className="w-6 h-6" />
              )}
            </span>
          ) : (
            <span
              className={`w-14 h-14 rounded-full bg-[#070B16]/65 border border-white/25 flex items-center justify-center text-white transition-opacity duration-150 group-focus-visible:ring-2 group-focus-visible:ring-[#B8A9FF] ${
                isPlaying ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              <Play className="w-6 h-6 ml-0.5" />
            </span>
          )}
        </button>
      )}

      {/* Double-Tap Heart Emoji Burst (1s) */}
      {heartBursts.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-22 overflow-hidden"
        >
          {heartBursts.map((burst) => (
            <span
              key={burst.id}
              style={{ left: `${burst.x}px`, top: `${burst.y}px` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 text-[72px] sm:text-[84px] leading-none select-none drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)] ${
                reducedMotion ? '' : 'vs-clip-doubletap-heart'
              }`}
            >
              ❤️
            </span>
          ))}
        </div>
      )}

      {/* Centered Lower-Middle Outlined Video Captions */}
      {activeCaptionText && (
        <div
          role="region"
          aria-live="polite"
          aria-label={t.a11y.captionsLivePrefix}
          className={`pointer-events-none absolute left-4 right-[68px] sm:left-10 sm:right-[78px] ${
            captionExpanded ? 'bottom-[max(236px,41%)]' : 'bottom-[max(148px,28%)]'
          } z-20 flex justify-center transition-[bottom] duration-150`}
        >
          <p className="text-center text-base sm:text-[17px] font-semibold text-white leading-snug max-w-[300px] break-words [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_0_3px_rgba(0,0,0,0.95),-1px_-1px_0_rgba(0,0,0,0.85),1px_-1px_0_rgba(0,0,0,0.85),-1px_1px_0_rgba(0,0,0,0.85),1px_1px_0_rgba(0,0,0,0.85)]">
            <span className="sr-only">{t.a11y.captionsLivePrefix} </span>
            {activeCaptionText}
          </p>
        </div>
      )}

      {/* Right Vertical Action Rail (unboxed outline icons + tabular counts + bottom-right square cover) */}
      <div
        data-no-swipe="true"
        className="absolute right-2 sm:right-2.5 bottom-4 sm:bottom-5 z-25 flex flex-col items-center gap-1.5 sm:gap-2"
      >
        {/* Like */}
        {onToggleLike && (
          <button
            type="button"
            onClick={onToggleLike}
            aria-label={clip.likedByMe ? t.clips.unvoteClipAria : t.clips.voteClipAria}
            aria-pressed={clip.likedByMe}
            className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] py-0.5 flex flex-col items-center justify-center gap-0.5 group cursor-pointer focus-visible:outline-none"
          >
            <Heart
              className={`w-[25px] h-[25px] transition-transform active:scale-90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] ${
                clip.likedByMe
                  ? `text-[#FF3B5C]${reducedMotion ? '' : ' vs-heart-pop'}`
                  : 'text-white group-hover:scale-105'
              }`}
              strokeWidth={1.9}
              fill={clip.likedByMe ? 'currentColor' : 'none'}
            />
            <span className="text-[11px] font-semibold font-mono-tabular tabular-nums text-white leading-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              {new Intl.NumberFormat(t.time.locale).format(clip.likesCount ?? 0)}
            </span>
          </button>
        )}

        {/* Comments */}
        {onOpenComments && (
          <button
            type="button"
            onClick={onOpenComments}
            aria-label={t.clips.commentsAction}
            className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] py-0.5 flex flex-col items-center justify-center gap-0.5 group cursor-pointer focus-visible:outline-none"
          >
            <MessageCircle
              className="w-[24px] h-[24px] text-white transition-transform group-hover:scale-105 active:scale-90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
              strokeWidth={1.9}
            />
            <span className="text-[11px] font-semibold font-mono-tabular tabular-nums text-white leading-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              {new Intl.NumberFormat(t.time.locale).format(clip.commentsCount ?? 0)}
            </span>
          </button>
        )}

        {/* Share (Paper-Plane icon + tabular share count) */}
        {onShare && (
          <button
            type="button"
            onClick={onShare}
            aria-label={t.clips.shareAction}
            title={t.clips.shareAction}
            className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] py-0.5 flex flex-col items-center justify-center gap-0.5 group cursor-pointer focus-visible:outline-none"
          >
            <Send
              className="w-[23px] h-[23px] text-white transition-transform group-hover:scale-105 active:scale-90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
              strokeWidth={1.9}
            />
            <span className="text-[11px] font-semibold font-mono-tabular tabular-nums text-white leading-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              {new Intl.NumberFormat(t.time.locale).format(clip.sharesCount ?? 0)}
            </span>
          </button>
        )}

        {/* Save / Bookmark (+ tabular save count) */}
        {onToggleSave && (
          <button
            type="button"
            onClick={onToggleSave}
            aria-label={t.clips.saveClipAria}
            title={isSaved ? t.clips.savedAction : t.clips.saveAction}
            aria-pressed={isSaved}
            className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] py-0.5 flex flex-col items-center justify-center gap-0.5 group cursor-pointer focus-visible:outline-none"
          >
            <Bookmark
              className={`w-[24px] h-[24px] transition-transform group-hover:scale-105 active:scale-90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] ${
                isSaved ? 'text-[#B8A9FF]' : 'text-white'
              }`}
              strokeWidth={1.9}
              fill={isSaved ? 'currentColor' : 'none'}
            />
            <span className="text-[11px] font-semibold font-mono-tabular tabular-nums text-white leading-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              {new Intl.NumberFormat(t.time.locale).format(clip.savesCount ?? 0)}
            </span>
          </button>
        )}

        {/* More Options (= menu icon matching screenshot, holds CC, Fit, Sound, Info & Moderation) */}
        <DropdownMenu
          items={[
            {
              id: 'captions',
              label: captionsEnabled ? t.clips.captionsOffAria : t.clips.captionsOnAria,
              icon: <Captions className="w-3.5 h-3.5" />,
              onSelect: onToggleCaptions,
            },
            {
              id: 'fit-mode',
              label: t.clips.fitModeToggleAria,
              icon:
                fitMode === 'contain' ? (
                  <Maximize2 className="w-3.5 h-3.5" />
                ) : (
                  <Minimize2 className="w-3.5 h-3.5" />
                ),
              onSelect: () => setFitMode((prev) => (prev === 'cover' ? 'contain' : 'cover')),
            },
            ...(onOpenCollections
              ? [
                  {
                    id: 'collections',
                    label: language === 'pl' ? 'Zapisz w kolekcji' : 'Save to collection',
                    icon: <FolderPlus className="w-3.5 h-3.5" />,
                    onSelect: onOpenCollections,
                  } as DropdownMenuItem,
                ]
              : []),
            ...(onOpenInfoOverlay
              ? [
                  {
                    id: 'clip-info',
                    label: t.clips.clipInfoTitle,
                    icon: <Info className="w-3.5 h-3.5" />,
                    onSelect: onOpenInfoOverlay,
                  } as DropdownMenuItem,
                ]
              : []),
            ...(moreMenuItems ?? []),
          ]}
          align="right"
          placement="top"
          trigger={({ toggle, triggerRef, isOpen, menuId }) => (
            <button
              ref={triggerRef}
              type="button"
              aria-label={t.clips.moreActionsAria}
              aria-haspopup="menu"
              aria-expanded={isOpen}
              aria-controls={isOpen ? menuId : undefined}
              onClick={toggle}
              className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center text-white transition-transform active:scale-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8A9FF] rounded-full"
            >
              <span
                aria-hidden="true"
                className="flex flex-col gap-[5px] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]"
              >
                <span className="w-5 h-[2px] rounded-full bg-white block" />
                <span className="w-5 h-[2px] rounded-full bg-white block" />
              </span>
            </button>
          )}
        />

        {/* Bottom-right Rounded Square Cover / Sound Page Trigger */}
        <button
          type="button"
          onClick={onOpenAudioPage ?? onOpenInfoOverlay ?? (() => onOpenAuthorProfile(clip.authorId))}
          aria-label={clip.musicAttribution?.title || t.clips.clipInfoTitle}
          title={clip.musicAttribution?.title || t.clips.clipInfoTitle}
          className="mt-0.5 w-8 h-8 sm:w-9 sm:h-9 rounded-lg border-[1.5px] border-white/85 overflow-hidden bg-[#111827] shadow-md flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8A9FF]"
        >
          {posterSrc && !posterError ? (
            <img
              src={posterSrc}
              alt={clip.title || clip.authorName}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : clip.authorAvatarUrl ? (
            <img
              src={clip.authorAvatarUrl}
              alt={clip.authorName}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <Music2 className="w-4 h-4 text-[#B8A9FF]" />
          )}
        </button>
      </div>

      {/* Bottom Left Creator Avatar + Display Name + Outlined Follow + Caption + Real Context */}
      <div className="absolute bottom-4 sm:bottom-5 left-3.5 right-[68px] sm:right-[78px] z-20 space-y-2 pointer-events-none">
        {/* Row 1: Creator Avatar + Display Name + Outlined Follow button */}
        <div
          data-no-swipe="true"
          className="flex items-center gap-2.5 min-w-0 pointer-events-auto"
        >
          <button
            type="button"
            onClick={() => onOpenAuthorProfile(clip.authorId)}
            className="flex items-center gap-2 min-w-0 text-left group cursor-pointer focus-visible:outline-none"
          >
            <span className={authorPremiumFrame && authorPremiumFrame !== 'none' ? 'shrink-0 block' : 'rounded-full ring-1 ring-white/75 shrink-0 block'}>
              <Avatar
                name={formatDisplayNameOnly(clip.authorName, t.profile.defaultCreatorName)}
                src={clip.authorAvatarUrl}
                preset={clip.authorAvatarPreset}
                premiumFrame={authorPremiumFrame}
                size="xs"
                className="!w-8 !h-8"
              />
            </span>
            <span className="text-sm font-semibold text-white truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] group-hover:text-[#B8A9FF] transition-colors">
              {formatDisplayNameOnly(clip.authorName, t.profile.defaultCreatorName)}
            </span>
          </button>

          {!isOwnClip && onToggleFollow && (
            <button
              type="button"
              onClick={onToggleFollow}
              disabled={isFollowBusy}
              className={`min-h-[28px] px-2.5 py-0.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 backdrop-blur-[2px] ${
                isFollowing || isPendingFollow
                  ? 'border-white/40 bg-white/20 text-white hover:bg-white/30'
                  : 'border-white/75 bg-black/25 text-white hover:bg-white/15'
              }`}
            >
              {isFollowing
                ? t.clips.followingCreator
                : isPendingFollow
                ? t.clips.requestedCreator
                : t.clips.followCreator}
            </button>
          )}
        </div>

        {/* Row 2: Caption & expandable inline details */}
        <div data-no-swipe="true" className="pointer-events-auto space-y-1">
          {(clip.title || clip.content) && (
            <div className="flex items-end gap-1.5">
              <p
                className={`text-[13px] text-white/95 leading-snug break-words drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] [&_button]:!text-[#B8A9FF] ${
                  captionExpanded
                    ? 'max-h-28 overflow-y-auto rounded-xl bg-[#060913]/65 backdrop-blur-sm px-2.5 py-1.5'
                    : 'line-clamp-1'
                }`}
              >
                {clip.title && (
                  <span className="font-semibold text-white mr-1.5">{clip.title}</span>
                )}
                {clip.content &&
                  (onHashtagClick
                    ? renderTextWithHashtags(clip.content, onHashtagClick)
                    : clip.content)}
              </p>
              {isLongContent && (
                <button
                  type="button"
                  onClick={() => setCaptionExpanded((prev) => !prev)}
                  className="shrink-0 text-[12px] font-semibold text-white/80 hover:text-white cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
                >
                  {captionExpanded ? t.clips.collapseCaption : '...'}
                </button>
              )}
            </div>
          )}

          {extraHashtags.length > 0 && captionExpanded && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {extraHashtags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onHashtagClick?.(tag)}
                  className="text-xs font-semibold text-[#B8A9FF] hover:text-white hover:underline cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Row 3: Clickable Sound / Audio Page Attribution */}
        <button
          type="button"
          data-no-swipe="true"
          onClick={onOpenAudioPage ?? onOpenInfoOverlay}
          className="pointer-events-auto flex items-center gap-1.5 text-[11px] text-white/90 hover:text-white max-w-full text-left cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] group"
        >
          <Music2
            className={`w-3 h-3 shrink-0 text-[#B8A9FF] ${
              isPlaying && !reducedMotion ? 'animate-pulse' : ''
            }`}
            aria-hidden="true"
          />
          <span className="truncate group-hover:underline">
            {clip.musicAttribution?.title
              ? `${clip.musicAttribution.title}${
                  clip.musicAttribution.artist ? ` · ${clip.musicAttribution.artist}` : ''
                }`
              : `@${clip.authorHandle}`}
          </span>
        </button>
      </div>

      {/* Animated Scrubbable Bottom Progress Bar */}
      {isActive && (
        <div
          ref={progressBarRef}
          data-no-swipe="true"
          role="slider"
          aria-label={t.clips.playClipAria}
          aria-valuemin={0}
          aria-valuemax={Math.max(1, Math.round(duration))}
          aria-valuenow={Math.round(Math.min(duration, Math.max(0, currentTime)))}
          tabIndex={0}
          onPointerDown={(e) => {
            e.stopPropagation();
            const bar = progressBarRef.current;
            if (!bar) return;
            setIsScrubbing(true);
            bar.setPointerCapture?.(e.pointerId);
            const rect = bar.getBoundingClientRect();
            const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
            const target = ratio * Math.max(1, duration);
            lastSavedTimeRef.current = target;
            currentTimeRef.current = target;
            setCurrentTime(target);
            if (videoRef.current && !hasStudioSegments && rawVideoUrl) {
              try {
                videoRef.current.currentTime = target;
              } catch {
                // Ignore seek error before metadata
              }
            }
            onSavePlaybackTime?.(clip.id, target);
          }}
          onPointerMove={(e) => {
            if (!isScrubbing) return;
            e.stopPropagation();
            const bar = progressBarRef.current;
            if (!bar) return;
            const rect = bar.getBoundingClientRect();
            const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
            const target = ratio * Math.max(1, duration);
            lastSavedTimeRef.current = target;
            currentTimeRef.current = target;
            setCurrentTime(target);
            if (videoRef.current && !hasStudioSegments && rawVideoUrl) {
              try {
                videoRef.current.currentTime = target;
              } catch {
                // Ignore seek error
              }
            }
          }}
          onPointerUp={(e) => {
            if (!isScrubbing) return;
            e.stopPropagation();
            setIsScrubbing(false);
            progressBarRef.current?.releasePointerCapture?.(e.pointerId);
          }}
          onPointerCancel={() => setIsScrubbing(false)}
          onKeyDown={(e) => {
            const delta = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0;
            if (!delta) return;
            e.preventDefault();
            e.stopPropagation();
            const target = Math.max(0, Math.min(duration, currentTimeRef.current + delta));
            lastSavedTimeRef.current = target;
            currentTimeRef.current = target;
            setCurrentTime(target);
            if (videoRef.current && !hasStudioSegments && rawVideoUrl) {
              try {
                videoRef.current.currentTime = target;
              } catch {
                // Ignore seek error
              }
            }
            onSavePlaybackTime?.(clip.id, target);
          }}
          className="absolute inset-x-0 bottom-0 z-30 h-5 flex items-end cursor-pointer group touch-none focus-visible:outline-none"
        >
          <div className="relative w-full h-[3px] group-hover:h-[5px] bg-white/25 transition-[height] duration-150">
            <div
              className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#B8A9FF] transition-[width] duration-150 ease-linear"
              style={{
                width: `${Math.min(
                  100,
                  Math.max(0, (currentTime / Math.max(1, duration)) * 100)
                )}%`,
              }}
            />
            <span
              className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-white shadow-md transition-all duration-150 ${
                isScrubbing ? 'w-3.5 h-3.5 opacity-100' : 'w-2.5 h-2.5 opacity-0 group-hover:opacity-100'
              }`}
              style={{
                left: `${Math.min(
                  100,
                  Math.max(0, (currentTime / Math.max(1, duration)) * 100)
                )}%`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export const ClipPlayerStage = memo(ClipPlayerStageInner);
