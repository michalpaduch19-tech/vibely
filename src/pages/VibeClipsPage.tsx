import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Film,
  Flag,
  Flame,
  Plus,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  Trash2,
  UserCheck,
  UserMinus,
  WifiOff,
  X,
} from 'lucide-react';
import { BreakReminderOverlay } from '../components/clips/BreakReminderOverlay';
import { ClipAudioSheet } from '../components/clips/ClipAudioSheet';
import { ClipCollectionSheet } from '../components/clips/ClipCollectionSheet';
import { ClipCommentsPanel } from '../components/clips/ClipCommentsPanel';
import { ClipPlayerStage } from '../components/clips/ClipPlayerStage';
import { ClipPreferencesModal } from '../components/clips/ClipPreferencesModal';
import { ClipShareSheet } from '../components/clips/ClipShareSheet';
import { Button } from '../components/ui/Button';
import { DropdownMenuItem } from '../components/ui/Dropdown';
import {
  ClipStageSkeleton,
  EmptyState,
  ErrorState,
} from '../components/ui/FeedbackStates';
import { Modal } from '../components/ui/Modal';
import { ReportModal } from '../components/vibe/ReportModal';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useTheme } from '../context/ThemeContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  filterAndRankContent,
  getItemHashtagTokens,
  getPrimaryTopicTokenForItem,
  isCuratedTopicKey,
} from '../services/recommendations/recommendationEngine';
import {
  getWatchProfile,
  recordClipWatch,
} from '../services/recommendations/watchHistory';
import { ClipPoll, VibeItem } from '../types/vibe';

const SWIPE_THRESHOLD_PX = 52;
const SWIPE_VELOCITY_THRESHOLD = 0.32; // px/ms
const TRANSITION_MS = 240;

interface MemoizedClipSlotProps {
  clip: VibeItem;
  slotClass: string;
  isCurrent: boolean;
  shouldPreloadNext: boolean;
  preloadPriority: 'auto' | 'metadata' | 'none';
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
  playerCommand: {
    type: 'toggle-play' | 'seek-delta';
    deltaSeconds?: number;
    seq: number;
  } | null;
  onPlaybackActiveChange?: (playing: boolean) => void;
  initialTimeSeconds: number;
  onSavePlaybackTime: (clipId: string, seconds: number) => void;
  onOpenAuthorProfile: (authorId: string) => void;
  onHashtagClick: (tag: string) => void;
  onToggleClipLike: (clip: VibeItem) => void;
  onEnsureClipLike: (clip: VibeItem) => void;
  onOpenComments: () => void;
  onToggleClipSave: (clip: VibeItem) => void;
  isSaved: boolean;
  onShareClip: (clip: VibeItem) => void;
  onToggleFollowClip: (clip: VibeItem) => void;
  isFollowing: boolean;
  isPendingFollow: boolean;
  isFollowBusy: boolean;
  onDeleteClip: (clip: VibeItem) => void;
  onNotInterested: (clipId: string) => void;
  onHideTopic: (topic: string) => void;
  onMuteCreator: (authorId: string, authorHandle: string) => void;
  onReportClip: (clip: VibeItem) => void;
  onBlockClipAuthor: (clip: VibeItem) => void;
  onReportPoll: (poll: ClipPoll) => void;
  breakOverlay?: React.ReactNode;
  infoOverlayOpen?: boolean;
  onOpenInfoOverlay?: () => void;
  onCloseInfoOverlay?: () => void;
  onOpenAudioPage?: () => void;
  onOpenCollections?: () => void;
  onOpenPreferences: () => void;
  onOpenAddReel: () => void;
  onOpenStudio: () => void;
}

const MemoizedClipSlot = memo(function MemoizedClipSlot({
  clip,
  slotClass,
  isCurrent,
  shouldPreloadNext,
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
  playerCommand,
  onPlaybackActiveChange,
  initialTimeSeconds,
  onSavePlaybackTime,
  onOpenAuthorProfile,
  onHashtagClick,
  onToggleClipLike,
  onEnsureClipLike,
  onOpenComments,
  onToggleClipSave,
  isSaved,
  onShareClip,
  onToggleFollowClip,
  isFollowing,
  isPendingFollow,
  isFollowBusy,
  onDeleteClip,
  onNotInterested,
  onHideTopic,
  onMuteCreator,
  onReportClip,
  onBlockClipAuthor,
  onReportPoll,
  breakOverlay,
  infoOverlayOpen,
  onOpenInfoOverlay,
  onCloseInfoOverlay,
  onOpenAudioPage,
  onOpenCollections,
  onOpenPreferences,
  onOpenAddReel,
  onOpenStudio,
}: MemoizedClipSlotProps) {
  const { t, format } = useLanguage();

  const handleLike = useCallback(() => onToggleClipLike(clip), [clip, onToggleClipLike]);
  const handleEnsureLike = useCallback(
    () => onEnsureClipLike(clip),
    [clip, onEnsureClipLike]
  );
  const handleSave = useCallback(() => onToggleClipSave(clip), [clip, onToggleClipSave]);
  const handleShare = useCallback(() => onShareClip(clip), [clip, onShareClip]);
  const handleFollow = useCallback(() => onToggleFollowClip(clip), [clip, onToggleFollowClip]);

  const moreMenuItems = useMemo<DropdownMenuItem[]>(() => {
    const primaryTopic = getPrimaryTopicTokenForItem(clip);
    const items: DropdownMenuItem[] = [
      {
        id: 'share',
        label: t.clips.shareAction,
        icon: <Share2 className="w-3.5 h-3.5" />,
        onSelect: () => onShareClip(clip),
      },
      {
        id: 'profile',
        label: t.clips.openCreatorProfile,
        icon: <UserCheck className="w-3.5 h-3.5" />,
        onSelect: () => onOpenAuthorProfile(clip.authorId),
      },
      {
        id: 'preferences',
        label: t.clips.preferencesBtn,
        icon: <SlidersHorizontal className="w-3.5 h-3.5" />,
        dividerBefore: true,
        onSelect: onOpenPreferences,
      },
      {
        id: 'add-reel',
        label: t.addReel.pageTitle,
        icon: <Plus className="w-3.5 h-3.5" />,
        onSelect: onOpenAddReel,
      },
      {
        id: 'studio',
        label: t.clips.stageStudioTitle,
        icon: <Sparkles className="w-3.5 h-3.5" />,
        onSelect: onOpenStudio,
      },
    ];

    if (isOwnClip) {
      items.push({
        id: 'delete',
        label: t.clips.deleteClipAria,
        icon: <Trash2 className="w-3.5 h-3.5" />,
        tone: 'danger',
        dividerBefore: true,
        onSelect: () => onDeleteClip(clip),
      });
    } else {
      items.push({
        id: 'not-interested',
        label: t.recommendations.quickActions.notInterested,
        icon: <ThumbsDown className="w-3.5 h-3.5" />,
        dividerBefore: true,
        onSelect: () => onNotInterested(clip.id),
      });
      if (primaryTopic) {
        items.push({
          id: 'hide-topic',
          label: isCuratedTopicKey(primaryTopic)
            ? t.recommendations.quickActions.hideTopic
            : format(t.recommendations.quickActions.hideNamedTopic, {
                topic: primaryTopic,
              }),
          icon: <EyeOff className="w-3.5 h-3.5" />,
          onSelect: () => onHideTopic(primaryTopic),
        });
      }
      items.push({
        id: 'mute-creator',
        label: format(t.recommendations.quickActions.muteCreator, {
          handle: clip.authorHandle,
        }),
        icon: <UserMinus className="w-3.5 h-3.5" />,
        onSelect: () => onMuteCreator(clip.authorId, clip.authorHandle),
      });
      items.push(
        {
          id: 'report',
          label: t.clips.reportClipAria,
          icon: <Flag className="w-3.5 h-3.5" />,
          tone: 'danger',
          dividerBefore: true,
          onSelect: () => onReportClip(clip),
        },
        {
          id: 'block',
          label: format(t.clips.blockCreatorAction, {
            handle: clip.authorHandle,
          }),
          icon: <Ban className="w-3.5 h-3.5" />,
          tone: 'danger',
          onSelect: () => onBlockClipAuthor(clip),
        }
      );
    }
    return items;
  }, [
    clip,
    format,
    isOwnClip,
    onBlockClipAuthor,
    onDeleteClip,
    onHideTopic,
    onMuteCreator,
    onNotInterested,
    onOpenAddReel,
    onOpenAuthorProfile,
    onOpenPreferences,
    onOpenStudio,
    onReportClip,
    onShareClip,
    t,
  ]);

  return (
    <div
      aria-hidden={!isCurrent}
      className={`absolute inset-0 ${slotClass}`}
    >
      <ClipPlayerStage
        clip={clip}
        isActive={isCurrent}
        shouldLoadVideo={isCurrent || shouldPreloadNext}
        preloadPriority={preloadPriority}
        isOwnClip={isOwnClip}
        isLimitedRevealed={isLimitedRevealed}
        onRevealLimited={onRevealLimited}
        autoplay={autoplay}
        dataSaver={dataSaver}
        captionsEnabled={captionsEnabled}
        onToggleCaptions={onToggleCaptions}
        muted={muted}
        volume={volume}
        onToggleMute={onToggleMute}
        onChangeVolume={onChangeVolume}
        isBreakPaused={isBreakPaused}
        playerCommand={playerCommand}
        onPlaybackActiveChange={onPlaybackActiveChange}
        initialTimeSeconds={initialTimeSeconds}
        onSavePlaybackTime={onSavePlaybackTime}
        onOpenAuthorProfile={onOpenAuthorProfile}
        onHashtagClick={onHashtagClick}
        onToggleLike={handleLike}
        onEnsureLike={handleEnsureLike}
        onOpenComments={onOpenComments}
        onToggleSave={handleSave}
        isSaved={isSaved}
        onShare={handleShare}
        onToggleFollow={handleFollow}
        isFollowing={isFollowing}
        isPendingFollow={isPendingFollow}
        isFollowBusy={isFollowBusy}
        moreMenuItems={moreMenuItems}
        onReportPoll={onReportPoll}
        topInsetMobileClass="pt-[max(12px,env(safe-area-inset-top))]"
        breakOverlay={breakOverlay}
        infoOverlayOpen={infoOverlayOpen}
        onOpenInfoOverlay={onOpenInfoOverlay}
        onCloseInfoOverlay={onCloseInfoOverlay}
        onOpenAudioPage={onOpenAudioPage}
        onOpenCollections={onOpenCollections}
      />
    </div>
  );
});

export function VibeClipsPage() {
  const { currentSearch, navigateToPath } = useRouter();
  const { language, t, format } = useLanguage();
  const isPl = language === 'pl';
  const { isLowPower } = useTheme();
  const {
    firebaseUser,
    profile,
    hiddenAuthorIds,
    followingIds,
    pendingFollowIds,
    savedClipIds,
    youthSafeMode,
    clipFeed,
    clipFeedHasMore,
    clipFeedLoading,
    clipFeedLoadingMore,
    clipFeedError,
    clipPreferences,
    recommendationPreferences,
    markItemNotInterested,
    hideTopicPreference,
    muteCreatorRecommendations,
    loadClipsFeed,
    loadMoreClipsFeed,
    likeOverrides,
    saveOverrides,
    shareOverrides,
    toggleClipVote,
    recordClipViewCount,
    toggleClipSave,
    toggleFollow,
    blockUser,
    deleteVibe,
    fetchSharedClip,
    shareClipLink,
  } = useWorkspace();

  const [activeIndex, setActiveIndex] = useState(0);
  const [feedTab, setFeedTab] = useState<'for-you' | 'following'>('for-you');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [infoClipId, setInfoClipId] = useState<string | null>(null);
  const [audioSheetClip, setAudioSheetClip] = useState<VibeItem | null>(null);
  const [shareSheetClip, setShareSheetClip] = useState<VibeItem | null>(null);
  const [collectionSheetClip, setCollectionSheetClip] = useState<VibeItem | null>(null);

  const [reportClip, setReportClip] = useState<VibeItem | null>(null);
  const [reportPoll, setReportPoll] = useState<ClipPoll | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VibeItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [blockTarget, setBlockTarget] = useState<VibeItem | null>(null);
  const [isBlocking, setIsBlocking] = useState(false);
  const [isFollowBusy, setIsFollowBusy] = useState(false);

  const [revealedLimitedIds, setRevealedLimitedIds] = useState<Set<string>>(
    () => new Set()
  );
  const [captionsEnabled, setCaptionsEnabled] = useState<boolean>(
    clipPreferences.showCaptionsByDefault
  );
  const [muted, setMuted] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0.85);

  const [isPlaybackActive, setIsPlaybackActive] = useState(false);
  const watchedSecondsRef = useRef(0);
  const [isBreakPaused, setIsBreakPaused] = useState(false);

  const [sharedClipItem, setSharedClipItem] = useState<VibeItem | null>(null);
  const [sharedClipMissing, setSharedClipMissing] = useState(false);
  const [playerCommand, setPlayerCommand] = useState<{
    type: 'toggle-play' | 'seek-delta';
    deltaSeconds?: number;
    seq: number;
  } | null>(null);

  const playbackPositionsRef = useRef<Map<string, number>>(new Map());
  const handleSavePlaybackTime = useCallback((clipId: string, seconds: number) => {
    if (seconds <= 0.25) {
      playbackPositionsRef.current.delete(clipId);
    } else {
      playbackPositionsRef.current.set(clipId, seconds);
    }
  }, []);

  const [watchProfileSnapshot, setWatchProfileSnapshot] = useState(() =>
    getWatchProfile(firebaseUser?.uid)
  );
  const demotedClipIds = useMemo(
    () => new Set(watchProfileSnapshot.watchedClipIds),
    [watchProfileSnapshot.watchedClipIds]
  );

  useEffect(() => {
    setWatchProfileSnapshot(getWatchProfile(firebaseUser?.uid));
  }, [firebaseUser?.uid]);

  const markClipWatched = useCallback(
    (clip: VibeItem | null | undefined, weight = 1) => {
      if (!clip) return;
      recordClipWatch(firebaseUser?.uid, clip, weight);
    },
    [firebaseUser?.uid]
  );

  // DOM-driven smooth drag without re-rendering React tree at 60fps
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const clipFeedRef = useRef(clipFeed);
  clipFeedRef.current = clipFeed;
  const activeClipRef = useRef<VibeItem | null>(null);
  const [slideDirection, setSlideDirection] = useState<-1 | 0 | 1>(0);
  const isTransitioningRef = useRef(false);
  const wheelCooldownRef = useRef<number>(0);
  const transitionTimerRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const dragSessionRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    engaged: boolean;
    longPressFired: boolean;
  } | null>(null);

  const reducedMotion =
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('vs-reduced-motion');

  const isTouchViewport =
    typeof window !== 'undefined' && window.innerWidth < 768;

  const targetSharedId = useMemo(() => {
    if (!currentSearch) return null;
    return new URLSearchParams(currentSearch).get('id')?.trim() || null;
  }, [currentSearch]);

  useEffect(() => {
    setCaptionsEnabled(clipPreferences.showCaptionsByDefault);
  }, [clipPreferences.showCaptionsByDefault]);

  useEffect(() => {
    void loadClipsFeed({
      scope: 'all',
      moodFilter: 'All',
      hashtag: null,
    });
  }, [
    clipPreferences.feedOrder,
    clipPreferences.preferredMoods,
    clipPreferences.hiddenMoods,
    loadClipsFeed,
  ]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!targetSharedId) {
      setSharedClipItem(null);
      setSharedClipMissing(false);
      return;
    }

    const existingIdx = clipFeed.findIndex((c) => c.id === targetSharedId);
    if (existingIdx >= 0) {
      setActiveIndex(existingIdx);
      setSharedClipItem(null);
      setSharedClipMissing(false);
      return;
    }

    let active = true;
    void fetchSharedClip(targetSharedId).then((fetched) => {
      if (!active) return;
      if (fetched) {
        setSharedClipItem(fetched);
        setSharedClipMissing(false);
      } else {
        setSharedClipItem(null);
        setSharedClipMissing(true);
      }
    });

    return () => {
      active = false;
    };
  }, [targetSharedId, clipFeed, fetchSharedClip]);

  const likedAffinity = useMemo(() => {
    const moodCounts: Record<string, number> = {};
    const tagCounts: Record<string, number> = {};
    for (const clip of clipFeed) {
      if (!clip.likedByMe) continue;
      moodCounts[clip.mood] = (moodCounts[clip.mood] ?? 0) + 1;
      for (const tag of getItemHashtagTokens(clip)) {
        tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
      }
    }
    return { moodCounts, tagCounts };
  }, [clipFeed]);

  const rankedClipsResult = useMemo(() => {
    const rawBase = sharedClipItem
      ? [sharedClipItem, ...clipFeed.filter((c) => c.id !== sharedClipItem.id)]
      : clipFeed;
    const base = rawBase.map((c) => {
      const ov = likeOverrides[c.id];
      const sv = saveOverrides[c.id];
      const sh = shareOverrides[c.id];
      if (!ov && !sv && sh === undefined) return c;
      return {
        ...c,
        ...(ov ? { likedByMe: ov.likedByMe, likesCount: ov.likesCount } : {}),
        ...(sv ? { bookmarked: sv.bookmarked, savesCount: sv.savesCount } : {}),
        ...(sh !== undefined ? { sharesCount: sh } : {}),
      };
    });
    return filterAndRankContent({
      items: base,
      currentUserId: firebaseUser?.uid,
      preferences: recommendationPreferences,
      followingIds,
      hiddenAuthorIds,
      youthSafeMode,
      fallbackProfileMood: profile?.preferredMood,
      allowOwnDrafts: false,
      enforceDiversity: true,
      respectMutedCreators: true,
      respectNotInterested: true,
      respectHiddenTopics: true,
      respectHiddenMoods: true,
      demotedIds: !targetSharedId ? demotedClipIds : undefined,
      likedMoodCounts: likedAffinity.moodCounts,
      likedTagCounts: likedAffinity.tagCounts,
      watchedMoodCounts: watchProfileSnapshot.moodCounts,
      watchedTagCounts: watchProfileSnapshot.tagCounts,
      watchedCreatorCounts: watchProfileSnapshot.creatorCounts,
      watchedSearchCounts: watchProfileSnapshot.searchCounts,
    });
  }, [
    clipFeed,
    demotedClipIds,
    firebaseUser?.uid,
    followingIds,
    hiddenAuthorIds,
    likeOverrides,
    likedAffinity,
    profile?.preferredMood,
    recommendationPreferences,
    saveOverrides,
    shareOverrides,
    sharedClipItem,
    targetSharedId,
    watchProfileSnapshot,
    youthSafeMode,
  ]);

  const visibleClips = useMemo(() => {
    if (feedTab === 'following' && !targetSharedId) {
      return rankedClipsResult.items.filter((c) => followingIds.has(c.authorId));
    }
    return rankedClipsResult.items;
  }, [feedTab, followingIds, rankedClipsResult.items, targetSharedId]);

  useEffect(() => {
    if (activeIndex >= visibleClips.length && visibleClips.length > 0) {
      setActiveIndex(visibleClips.length - 1);
    }
  }, [visibleClips.length, activeIndex]);

  const prevClip = activeIndex > 0 ? visibleClips[activeIndex - 1] ?? null : null;
  const activeClip = visibleClips[activeIndex] ?? null;
  activeClipRef.current = activeClip;
  const nextClip =
    activeIndex < visibleClips.length - 1 ? visibleClips[activeIndex + 1] ?? null : null;
  const isInfoOpenForActive = Boolean(activeClip && infoClipId === activeClip.id);
  const activeClipId = activeClip?.id ?? null;

  useEffect(() => {
    const watchedTarget = activeClipRef.current;
    if (!activeClipId || !watchedTarget || isBreakPaused) return;
    const viewTimer = window.setTimeout(() => {
      recordClipViewCount(watchedTarget.id);
      setSharedClipItem((prev) =>
        prev &&
        prev.id === watchedTarget.id &&
        !clipFeedRef.current.some((c) => c.id === prev.id)
          ? { ...prev, viewsCount: (prev.viewsCount ?? 0) + 1 }
          : prev
      );
    }, 900);
    const profileTimer = window.setTimeout(() => {
      markClipWatched(watchedTarget, 1);
    }, 2000);
    const deepWatchTimer = window.setTimeout(() => {
      markClipWatched(watchedTarget, 1.5);
    }, 6000);
    return () => {
      window.clearTimeout(viewTimer);
      window.clearTimeout(profileTimer);
      window.clearTimeout(deepWatchTimer);
    };
  }, [activeClipId, isBreakPaused, markClipWatched, recordClipViewCount]);

  useEffect(() => {
    if (
      clipFeedHasMore &&
      !clipFeedLoadingMore &&
      visibleClips.length > 0 &&
      activeIndex >= visibleClips.length - 3
    ) {
      void loadMoreClipsFeed();
    }
  }, [activeIndex, visibleClips.length, clipFeedHasMore, clipFeedLoadingMore, loadMoreClipsFeed]);

  useEffect(() => {
    const thresholdMinutes = clipPreferences.breakReminderMinutes;
    if (thresholdMinutes <= 0 || !isPlaybackActive || isBreakPaused) {
      return;
    }
    const timer = window.setInterval(() => {
      watchedSecondsRef.current += 1;
      if (watchedSecondsRef.current >= thresholdMinutes * 60) {
        setIsBreakPaused(true);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [clipPreferences.breakReminderMinutes, isPlaybackActive, isBreakPaused]);

  const resetTrackTransformInstant = useCallback(() => {
    if (!trackRef.current) return;
    trackRef.current.style.transition = 'none';
    trackRef.current.style.transform = 'translate3d(0, 0, 0)';
  }, []);

  const stepToClip = useCallback(
    (delta: -1 | 1) => {
      if (isTransitioningRef.current) return;
      const targetIndex = activeIndex + delta;
      if (targetIndex < 0 || targetIndex >= visibleClips.length) {
        if (trackRef.current) {
          trackRef.current.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)';
          trackRef.current.style.transform = 'translate3d(0, 0, 0)';
        }
        return;
      }

      if (activeClip) {
        markClipWatched(activeClip, 1);
      }
      setInfoClipId(null);
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }

      if (reducedMotion) {
        resetTrackTransformInstant();
        setSlideDirection(0);
        setActiveIndex(targetIndex);
        return;
      }

      isTransitioningRef.current = true;
      if (trackRef.current) {
        trackRef.current.style.transition = `transform ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
        trackRef.current.style.transform =
          delta === 1 ? 'translate3d(0, -100%, 0)' : 'translate3d(0, 100%, 0)';
      }
      setSlideDirection(delta);

      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      transitionTimerRef.current = window.setTimeout(() => {
        resetTrackTransformInstant();
        setSlideDirection(0);
        setActiveIndex(targetIndex);
        isTransitioningRef.current = false;
        transitionTimerRef.current = null;
      }, TRANSITION_MS);
    },
    [
      activeIndex,
      visibleClips.length,
      activeClip,
      markClipWatched,
      reducedMotion,
      resetTrackTransformInstant,
    ]
  );

  const handlePrev = useCallback(() => stepToClip(-1), [stepToClip]);
  const handleNext = useCallback(() => stepToClip(1), [stepToClip]);

  const handleRetryFeed = useCallback(() => {
    setWatchProfileSnapshot(getWatchProfile(firebaseUser?.uid));
    setActiveIndex(0);
    resetTrackTransformInstant();
    setSlideDirection(0);
    void loadClipsFeed({
      scope: 'all',
      moodFilter: 'All',
      hashtag: null,
    });
  }, [firebaseUser?.uid, loadClipsFeed, resetTrackTransformInstant]);

  const clearLongPressTimer = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    clearLongPressTimer();
    if (
      isTransitioningRef.current ||
      isInfoOpenForActive ||
      commentsOpen ||
      preferencesOpen ||
      reportClip ||
      reportPoll ||
      deleteTarget ||
      blockTarget
    ) {
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const target = e.target as HTMLElement;
    const isSwipeSurface = Boolean(target.closest('[data-swipe-surface="true"]'));
    if (
      !isSwipeSurface &&
      target.closest('button, input, textarea, select, a, [data-no-swipe="true"]')
    ) {
      dragSessionRef.current = null;
      return;
    }

    const pointerId = e.pointerId;
    dragSessionRef.current = {
      pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      engaged: false,
      longPressFired: false,
    };

    if (activeClip && !isBreakPaused) {
      const targetClipId = activeClip.id;
      longPressTimerRef.current = window.setTimeout(() => {
        const current = dragSessionRef.current;
        if (!current || current.pointerId !== pointerId || current.engaged) return;
        current.longPressFired = true;
        suppressClickRef.current = true;
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(10);
          } catch {
            // Ignore vibration permission failures
          }
        }
        setInfoClipId(targetClipId);
      }, 360);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId || isTransitioningRef.current) return;
    if (session.longPressFired) return;

    const dx = Math.abs(e.clientX - session.startX);
    const dy = e.clientY - session.startY;

    if (Math.abs(dy) >= 8 || dx >= 8) {
      clearLongPressTimer();
    }

    if (!session.engaged) {
      if (Math.abs(dy) < 10) return;
      if (dx > Math.abs(dy) * 1.15) {
        dragSessionRef.current = null;
        return;
      }
      session.engaged = true;
      suppressClickRef.current = true;
      if (trackRef.current) {
        trackRef.current.style.transition = 'none';
      }
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture edge cases
      }
    }

    const canGoNext = activeIndex < visibleClips.length - 1;
    const canGoPrev = activeIndex > 0;
    const atEdge = (dy < 0 && !canGoNext) || (dy > 0 && !canGoPrev);
    const offset = atEdge ? dy * 0.24 : dy;

    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(0, ${offset}px, 0)`;
    }
  };

  const finishStagePointer = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    clearLongPressTimer();
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    dragSessionRef.current = null;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    if (session.longPressFired) {
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 150);
      return;
    }

    if (!session.engaged) {
      return;
    }

    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 80);

    if (cancelled) {
      if (trackRef.current) {
        trackRef.current.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)';
        trackRef.current.style.transform = 'translate3d(0, 0, 0)';
      }
      return;
    }

    const dy = e.clientY - session.startY;
    const dt = Math.max(1, performance.now() - session.startTime);
    const velocity = Math.abs(dy) / dt;

    const shouldAdvance =
      Math.abs(dy) >= SWIPE_THRESHOLD_PX ||
      (velocity >= SWIPE_VELOCITY_THRESHOLD && Math.abs(dy) >= 24);

    if (shouldAdvance && dy < 0 && activeIndex < visibleClips.length - 1) {
      stepToClip(1);
    } else if (shouldAdvance && dy > 0 && activeIndex > 0) {
      stepToClip(-1);
    } else if (trackRef.current) {
      trackRef.current.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)';
      trackRef.current.style.transform = 'translate3d(0, 0, 0)';
    }
  };

  const handleTheaterWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (
      isInfoOpenForActive ||
      commentsOpen ||
      preferencesOpen ||
      reportClip ||
      reportPoll ||
      deleteTarget ||
      blockTarget
    ) {
      return;
    }
    const target = e.target as HTMLElement;
    if (target.closest('input[type="range"]')) {
      return;
    }
    if (Math.abs(e.deltaY) < 24 || isTransitioningRef.current) return;

    const now = performance.now();
    if (now - wheelCooldownRef.current < 480) return;
    wheelCooldownRef.current = now;

    if (e.deltaY > 0 && activeIndex < visibleClips.length - 1) {
      stepToClip(1);
    } else if (e.deltaY < 0 && activeIndex > 0) {
      stepToClip(-1);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isInfoOpenForActive) {
        e.preventDefault();
        setInfoClipId(null);
        return;
      }
      if (
        isInfoOpenForActive ||
        commentsOpen ||
        preferencesOpen ||
        audioSheetClip ||
        shareSheetClip ||
        collectionSheetClip ||
        reportClip ||
        reportPoll ||
        deleteTarget ||
        blockTarget
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPlayerCommand((prev) => ({
          type: 'seek-delta',
          deltaSeconds: -5,
          seq: (prev?.seq ?? 0) + 1,
        }));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPlayerCommand((prev) => ({
          type: 'seek-delta',
          deltaSeconds: 5,
          seq: (prev?.seq ?? 0) + 1,
        }));
      } else if (
        e.key === 'k' ||
        e.key === 'K' ||
        (e.key === ' ' && target?.tagName !== 'BUTTON' && target?.tagName !== 'A')
      ) {
        e.preventDefault();
        setPlayerCommand((prev) => ({
          type: 'toggle-play',
          seq: (prev?.seq ?? 0) + 1,
        }));
      } else if (e.key === 'm' || e.key === 'M') {
        setMuted((prev) => !prev);
      } else if (e.key === 'c' || e.key === 'C') {
        setCaptionsEnabled((prev) => !prev);
      } else if (e.key === 'i' || e.key === 'I') {
        if (activeClip) {
          setInfoClipId((prev) => (prev === activeClip.id ? null : activeClip.id));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeClip,
    isInfoOpenForActive,
    commentsOpen,
    preferencesOpen,
    audioSheetClip,
    shareSheetClip,
    collectionSheetClip,
    reportClip,
    reportPoll,
    deleteTarget,
    blockTarget,
    handleNext,
    handlePrev,
  ]);

  const handleOpenAuthorProfile = useCallback(
    (authorId: string) => {
      navigateToPath(
        authorId === firebaseUser?.uid
          ? '/profile'
          : `/profile?uid=${encodeURIComponent(authorId)}`
      );
    },
    [firebaseUser?.uid, navigateToPath]
  );

  const handleHashtagNavigation = useCallback(
    (tag: string) => {
      const clean = tag.replace(/^#/, '').trim().toLowerCase();
      if (!clean) return;
      navigateToPath(`/hashtag?tag=${encodeURIComponent(clean)}`);
    },
    [navigateToPath]
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteVibe(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmBlock = async () => {
    if (!blockTarget) return;
    setIsBlocking(true);
    try {
      await blockUser(
        blockTarget.authorId,
        blockTarget.authorName,
        blockTarget.authorHandle
      );
      setBlockTarget(null);
    } finally {
      setIsBlocking(false);
    }
  };

  const handleFollowToggle = useCallback(
    async (clip: VibeItem) => {
      if (!clip.authorId || clip.authorId === firebaseUser?.uid) return;
      setIsFollowBusy(true);
      try {
        await toggleFollow(clip.authorId, clip.authorHandle);
      } finally {
        setIsFollowBusy(false);
      }
    },
    [firebaseUser?.uid, toggleFollow]
  );

  const handleRevealLimited = useCallback((id: string) => {
    setRevealedLimitedIds((prev) => new Set(prev).add(id));
  }, []);

  const handleToggleCaptions = useCallback(() => {
    setCaptionsEnabled((prev) => !prev);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => !prev);
  }, []);

  const handleChangeVolume = useCallback((nextVol: number) => {
    setVolume(nextVol);
    if (nextVol > 0) {
      setMuted(false);
    }
  }, []);

  const handleToggleClipLike = useCallback(
    (clip: VibeItem) => {
      const effectiveLiked = likeOverrides[clip.id]?.likedByMe ?? clip.likedByMe;
      if (!effectiveLiked) {
        markClipWatched(clip, 2);
      }
      void toggleClipVote(clip.id, {
        authorId: clip.authorId,
        preview: (clip.title || clip.content).slice(0, 80),
        fallbackClip: clip,
      });
    },
    [likeOverrides, markClipWatched, toggleClipVote]
  );

  const handleEnsureClipLike = useCallback(
    (clip: VibeItem) => {
      const effectiveLiked = likeOverrides[clip.id]?.likedByMe ?? clip.likedByMe;
      if (effectiveLiked) return;
      markClipWatched(clip, 2);
      void toggleClipVote(clip.id, {
        authorId: clip.authorId,
        preview: (clip.title || clip.content).slice(0, 80),
        fallbackClip: clip,
      });
    },
    [likeOverrides, markClipWatched, toggleClipVote]
  );

  const handleOpenComments = useCallback(() => {
    setAudioSheetClip(null);
    setShareSheetClip(null);
    setCollectionSheetClip(null);
    setInfoClipId(null);
    setCommentsOpen(true);
  }, []);
  const handleToggleClipSave = useCallback(
    (clip: VibeItem) => {
      void toggleClipSave(clip.id, clip);
    },
    [toggleClipSave]
  );
  const handleShareClip = useCallback((clip: VibeItem) => {
    setCommentsOpen(false);
    setAudioSheetClip(null);
    setCollectionSheetClip(null);
    setInfoClipId(null);
    setShareSheetClip(clip);
  }, []);
  const handleOpenAudioSheet = useCallback((clip: VibeItem) => {
    setCommentsOpen(false);
    setShareSheetClip(null);
    setCollectionSheetClip(null);
    setInfoClipId(null);
    setAudioSheetClip(clip);
  }, []);
  const handleOpenCollectionSheet = useCallback((clip: VibeItem) => {
    setCommentsOpen(false);
    setAudioSheetClip(null);
    setShareSheetClip(null);
    setInfoClipId(null);
    setCollectionSheetClip(clip);
  }, []);
  const handleSelectClipById = useCallback(
    (clipId: string) => {
      const idx = visibleClips.findIndex((c) => c.id === clipId);
      if (idx >= 0) {
        setActiveIndex(idx);
      } else {
        setFeedTab('for-you');
        const allIdx = rankedClipsResult.items.findIndex((c) => c.id === clipId);
        if (allIdx >= 0) setActiveIndex(allIdx);
      }
    },
    [rankedClipsResult.items, visibleClips]
  );
  const handleNotInterested = useCallback(
    (clipId: string) => {
      void markItemNotInterested(clipId);
    },
    [markItemNotInterested]
  );
  const handleHideTopic = useCallback(
    (topic: string) => {
      void hideTopicPreference(topic);
    },
    [hideTopicPreference]
  );
  const handleMuteCreator = useCallback(
    (authorId: string, authorHandle: string) => {
      void muteCreatorRecommendations(authorId, authorHandle);
    },
    [muteCreatorRecommendations]
  );

  const stageSlots = useMemo(() => {
    const list: Array<{
      clip: VibeItem;
      slotClass: string;
      role: 'prev' | 'current' | 'next';
    }> = [];
    if (prevClip) {
      list.push({ clip: prevClip, slotClass: '-translate-y-full', role: 'prev' });
    }
    if (activeClip) {
      list.push({ clip: activeClip, slotClass: 'translate-y-0', role: 'current' });
    }
    if (nextClip) {
      list.push({ clip: nextClip, slotClass: 'translate-y-full', role: 'next' });
    }
    return list;
  }, [prevClip, activeClip, nextClip]);

  const activeBreakOverlay = useMemo(() => {
    if (!isBreakPaused) return undefined;
    return (
      <BreakReminderOverlay
        minutesWatched={clipPreferences.breakReminderMinutes}
        onContinue={() => {
          watchedSecondsRef.current = 0;
          setIsBreakPaused(false);
        }}
        onTakeBreak={() => {
          watchedSecondsRef.current = 0;
          setIsBreakPaused(false);
          navigateToPath('/home');
        }}
      />
    );
  }, [clipPreferences.breakReminderMinutes, isBreakPaused, navigateToPath]);

  return (
    <div
      onWheel={handleTheaterWheel}
      className="relative w-full h-full flex items-center justify-center overflow-hidden bg-[#060913] md:bg-transparent"
    >
      {clipFeedLoading && visibleClips.length === 0 ? (
        <div className="w-full h-full md:h-full md:max-h-[840px] md:w-auto md:aspect-[9/16] flex items-center justify-center p-4">
          <ClipStageSkeleton />
        </div>
      ) : clipFeedError && visibleClips.length === 0 ? (
        <div className="w-full max-w-md px-4 py-10 bg-[var(--vs-bg)] md:bg-transparent rounded-3xl">
          <ErrorState message={clipFeedError} onRetry={handleRetryFeed} />
        </div>
      ) : sharedClipMissing && visibleClips.length === 0 ? (
        <div className="w-full max-w-md px-4 py-10 bg-[var(--vs-bg)] md:bg-transparent rounded-3xl">
          <EmptyState
            icon={<Film className="w-6 h-6" />}
            title={t.clips.sharedClipUnavailableTitle}
            description={t.clips.sharedClipUnavailableDesc}
            actionLabel={t.clips.sharedClipShowFeed}
            onAction={() => navigateToPath('/clips')}
          />
        </div>
      ) : visibleClips.length === 0 ? (
        <div className="relative w-full h-full flex flex-col items-center justify-center px-4">
          <div className="absolute top-[max(12px,env(safe-area-inset-top))] inset-x-0 flex items-center justify-center gap-5 z-30">
            <button
              type="button"
              onClick={() => {
                setFeedTab('for-you');
                setActiveIndex(0);
              }}
              className={`text-sm font-semibold cursor-pointer pb-1 border-b-2 transition-colors ${
                feedTab === 'for-you'
                  ? 'text-white border-white'
                  : 'text-white/65 hover:text-white border-transparent'
              }`}
            >
              {isPl ? 'Dla Ciebie' : 'For You'}
            </button>
            <button
              type="button"
              onClick={() => {
                setFeedTab('following');
                setActiveIndex(0);
              }}
              className={`text-sm font-semibold cursor-pointer pb-1 border-b-2 transition-colors ${
                feedTab === 'following'
                  ? 'text-white border-white'
                  : 'text-white/65 hover:text-white border-transparent'
              }`}
            >
              {isPl ? 'Obserwowani' : 'Following'}
            </button>
          </div>
          <div className="w-full max-w-md py-10 bg-[var(--vs-bg)] md:bg-transparent rounded-3xl">
            <EmptyState
              icon={<Film className="w-6 h-6" />}
              title={
                feedTab === 'following'
                  ? isPl
                    ? 'Brak rolek od obserwowanych'
                    : 'No reels from followed creators'
                  : t.clips.emptyTitle
              }
              description={
                feedTab === 'following'
                  ? isPl
                    ? 'Obserwuj twórców, aby widzieć ich nowe rolki w tym miejscu.'
                    : 'Follow creators to see their latest reels right here.'
                  : t.clips.emptyDesc
              }
              actionLabel={
                feedTab === 'following'
                  ? isPl
                    ? 'Wróć do Dla Ciebie'
                    : 'Back to For You'
                  : t.addReel.pageTitle
              }
              onAction={() => {
                if (feedTab === 'following') {
                  setFeedTab('for-you');
                  setActiveIndex(0);
                } else {
                  navigateToPath('/add-reel');
                }
              }}
            />
          </div>
        </div>
      ) : (
        <div className="relative w-full h-full flex items-center justify-center gap-4">
          <div className="relative w-full h-full md:w-auto md:h-full md:max-h-[860px] md:aspect-[9/16] shrink-0 md:rounded-[26px] overflow-hidden md:border md:border-[var(--vs-border-strong)] bg-[#060913] md:shadow-2xl">
            {/* Top Safe-Area Overlay Bar: Create / Dla Ciebie | Obserwowani / Search & Trends */}
            <div className="absolute top-0 inset-x-0 z-30 pt-[max(10px,env(safe-area-inset-top))] pb-2 px-3 bg-gradient-to-b from-black/60 via-black/25 to-transparent flex items-center justify-between gap-2 pointer-events-none">
              <div className="flex items-center gap-1 pointer-events-auto min-w-[64px]">
                {targetSharedId ? (
                  <button
                    type="button"
                    onClick={() => navigateToPath('/clips')}
                    className="min-h-[34px] px-2.5 py-1 rounded-full bg-[#070B16]/80 border border-white/20 text-[11px] font-medium text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span className="truncate max-w-[90px]">{t.clips.sharedClipShowFeed}</span>
                    <X className="w-3 h-3 shrink-0" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigateToPath('/add-reel')}
                    aria-label={isPl ? 'Utwórz rolkę' : 'Create reel'}
                    title={isPl ? 'Utwórz rolkę' : 'Create reel'}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-white/95 hover:text-white hover:bg-white/10 transition-colors cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                )}
              </div>

              {!targetSharedId && (
                <div className="flex items-center gap-4 pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setFeedTab('for-you');
                      setActiveIndex(0);
                    }}
                    className={`relative pb-1 text-[13px] sm:text-sm font-semibold transition-colors cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] ${
                      feedTab === 'for-you' ? 'text-white' : 'text-white/65 hover:text-white'
                    }`}
                  >
                    {isPl ? 'Dla Ciebie' : 'For You'}
                    {feedTab === 'for-you' && (
                      <span className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-white" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFeedTab('following');
                      setActiveIndex(0);
                    }}
                    className={`relative pb-1 text-[13px] sm:text-sm font-semibold transition-colors cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] ${
                      feedTab === 'following' ? 'text-white' : 'text-white/65 hover:text-white'
                    }`}
                  >
                    {isPl ? 'Obserwowani' : 'Following'}
                    {feedTab === 'following' && (
                      <span className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-white" />
                    )}
                  </button>
                </div>
              )}

              <div className="flex items-center justify-end gap-0.5 pointer-events-auto min-w-[64px]">
                <button
                  type="button"
                  onClick={() => navigateToPath('/explore?tab=trending')}
                  aria-label={isPl ? 'Trendy' : 'Trending'}
                  title={isPl ? 'Trendy' : 'Trending'}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white/95 hover:text-white hover:bg-white/10 transition-colors cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
                >
                  <Flame className="w-[18px] h-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateToPath('/explore')}
                  aria-label={isPl ? 'Szukaj rolek' : 'Search reels'}
                  title={isPl ? 'Szukaj rolek' : 'Search reels'}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white/95 hover:text-white hover:bg-white/10 transition-colors cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
                >
                  <Search className="w-[18px] h-[18px]" />
                </button>
              </div>
            </div>

            {/* Non-blocking Offline Banner */}
            {!isOnline && (
              <div className="absolute top-[max(54px,calc(env(safe-area-inset-top)+46px))] inset-x-3 z-30 px-3 py-2 rounded-xl bg-amber-950/90 border border-amber-400/35 backdrop-blur-md flex items-center justify-between gap-2 text-xs text-amber-100 shadow-lg">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <WifiOff className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                  <span className="truncate">
                    {isPl
                      ? 'Brak internetu. Odtwarzanie może być ograniczone.'
                      : 'You are offline. Playback may be limited.'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleRetryFeed}
                  className="inline-flex items-center gap-1 font-semibold text-amber-200 hover:text-white shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  {isPl ? 'Ponów' : 'Retry'}
                </button>
              </div>
            )}

            <div
              ref={viewportRef}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={(e) => finishStagePointer(e, false)}
              onPointerCancel={(e) => finishStagePointer(e, true)}
              onContextMenu={(e) => e.preventDefault()}
              onClickCapture={(e) => {
                if (suppressClickRef.current) {
                  e.stopPropagation();
                  e.preventDefault();
                }
              }}
              style={{ touchAction: 'none' }}
              className="vs-no-callout relative w-full h-full overflow-hidden"
            >
              <div
                ref={trackRef}
                style={{
                  transform:
                    slideDirection === 1
                      ? 'translate3d(0, -100%, 0)'
                      : slideDirection === -1
                      ? 'translate3d(0, 100%, 0)'
                      : 'translate3d(0, 0, 0)',
                }}
                className="relative w-full h-full will-change-transform"
              >
                {stageSlots.map((slot) => {
                  const slotClip = slot.clip;
                  const isCurrent = slot.role === 'current';
                  const shouldPreloadNext =
                    slot.role === 'next' &&
                    !clipPreferences.dataSaver &&
                    !isLowPower;

                  return (
                    <MemoizedClipSlot
                      key={slotClip.id}
                      clip={slotClip}
                      slotClass={slot.slotClass}
                      isCurrent={isCurrent}
                      shouldPreloadNext={shouldPreloadNext}
                      preloadPriority={
                        isLowPower || clipPreferences.dataSaver
                          ? 'none'
                          : isCurrent
                          ? 'auto'
                          : shouldPreloadNext
                          ? isTouchViewport
                            ? 'metadata'
                            : 'auto'
                          : 'none'
                      }
                      isOwnClip={slotClip.authorId === firebaseUser?.uid}
                      isLimitedRevealed={revealedLimitedIds.has(slotClip.id)}
                      onRevealLimited={handleRevealLimited}
                      autoplay={clipPreferences.autoplay}
                      dataSaver={clipPreferences.dataSaver}
                      captionsEnabled={captionsEnabled}
                      onToggleCaptions={handleToggleCaptions}
                      muted={muted}
                      volume={volume}
                      onToggleMute={handleToggleMute}
                      onChangeVolume={handleChangeVolume}
                      isBreakPaused={isBreakPaused}
                      playerCommand={isCurrent ? playerCommand : null}
                      onPlaybackActiveChange={isCurrent ? setIsPlaybackActive : undefined}
                      initialTimeSeconds={
                        playbackPositionsRef.current.get(slotClip.id) ?? 0
                      }
                      onSavePlaybackTime={handleSavePlaybackTime}
                      onOpenAuthorProfile={handleOpenAuthorProfile}
                      onHashtagClick={handleHashtagNavigation}
                      onToggleClipLike={handleToggleClipLike}
                      onEnsureClipLike={handleEnsureClipLike}
                      onOpenComments={handleOpenComments}
                      onToggleClipSave={handleToggleClipSave}
                      isSaved={saveOverrides[slotClip.id]?.bookmarked ?? savedClipIds.has(slotClip.id)}
                      onShareClip={handleShareClip}
                      onToggleFollowClip={handleFollowToggle}
                      isFollowing={followingIds.has(slotClip.authorId)}
                      isPendingFollow={pendingFollowIds.has(slotClip.authorId)}
                      isFollowBusy={isFollowBusy}
                      onDeleteClip={setDeleteTarget}
                      onNotInterested={handleNotInterested}
                      onHideTopic={handleHideTopic}
                      onMuteCreator={handleMuteCreator}
                      onReportClip={setReportClip}
                      onBlockClipAuthor={setBlockTarget}
                      onReportPoll={setReportPoll}
                      breakOverlay={isCurrent ? activeBreakOverlay : undefined}
                      infoOverlayOpen={isCurrent && infoClipId === slotClip.id}
                      onOpenInfoOverlay={
                        isCurrent ? () => setInfoClipId(slotClip.id) : undefined
                      }
                      onCloseInfoOverlay={
                        isCurrent ? () => setInfoClipId(null) : undefined
                      }
                      onOpenAudioPage={
                        isCurrent ? () => handleOpenAudioSheet(slotClip) : undefined
                      }
                      onOpenCollections={
                        isCurrent ? () => handleOpenCollectionSheet(slotClip) : undefined
                      }
                      onOpenPreferences={() => setPreferencesOpen(true)}
                      onOpenAddReel={() => navigateToPath('/add-reel')}
                      onOpenStudio={() => navigateToPath('/clips/studio')}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Desktop Stage Controls (prev/next + upload & preferences, hidden on mobile) */}
          <div className="hidden md:flex flex-col items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handlePrev}
              disabled={activeIndex <= 0}
              aria-label={t.clips.prevClipAria}
              title={t.clips.prevClipAria}
              className="w-11 h-11 rounded-full bg-[var(--vs-surface)] border border-[var(--vs-border)] text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center shadow-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)]"
            >
              <ChevronUp className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              disabled={activeIndex >= visibleClips.length - 1}
              aria-label={t.clips.nextClipAria}
              title={t.clips.nextClipAria}
              className="w-11 h-11 rounded-full bg-[var(--vs-surface)] border border-[var(--vs-border)] text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center shadow-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)]"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
            <div className="my-1 w-6 border-t border-[var(--vs-border)]" aria-hidden="true" />
            <button
              type="button"
              onClick={() => navigateToPath('/add-reel')}
              aria-label={t.addReel.pageTitle}
              title={t.addReel.pageTitle}
              className="w-11 h-11 rounded-full bg-[var(--vs-surface)] border border-[var(--vs-border)] text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center justify-center shadow-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)]"
            >
              <Plus className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setPreferencesOpen(true)}
              aria-label={t.clips.preferencesBtn}
              title={t.clips.preferencesBtn}
              className="w-11 h-11 rounded-full bg-[var(--vs-surface)] border border-[var(--vs-border)] text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center justify-center shadow-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)]"
            >
              <SlidersHorizontal className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>
      )}

      <ClipPreferencesModal
        isOpen={preferencesOpen}
        onClose={() => setPreferencesOpen(false)}
      />

      {activeClip && (
        <Modal
          isOpen={commentsOpen}
          onClose={() => setCommentsOpen(false)}
          title={format(t.clips.commentsPanelTitle, {
            count: activeClip.commentsCount,
          })}
        >
          <ClipCommentsPanel clip={activeClip} />
        </Modal>
      )}

      <ClipAudioSheet
        isOpen={Boolean(audioSheetClip)}
        onClose={() => setAudioSheetClip(null)}
        clip={audioSheetClip}
        allClips={rankedClipsResult.items}
        onSelectClip={handleSelectClipById}
        onOpenAuthorProfile={handleOpenAuthorProfile}
        onUseSound={() => navigateToPath('/clips/studio')}
      />

      <ClipShareSheet
        isOpen={Boolean(shareSheetClip)}
        onClose={() => setShareSheetClip(null)}
        clip={shareSheetClip}
        onCopyOrShareLink={shareClipLink}
        onSendDirectMessage={() => navigateToPath('/messages')}
        onShareToMoment={() => navigateToPath('/create')}
      />

      <ClipCollectionSheet
        isOpen={Boolean(collectionSheetClip)}
        onClose={() => setCollectionSheetClip(null)}
        clip={collectionSheetClip}
        isSaved={
          collectionSheetClip
            ? saveOverrides[collectionSheetClip.id]?.bookmarked ??
              savedClipIds.has(collectionSheetClip.id)
            : false
        }
        onToggleSave={handleToggleClipSave}
      />

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={t.clips.deleteConfirmTitle}
        description={t.clips.deleteConfirmDesc}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              {t.common.cancel}
            </Button>
            <Button
              variant="danger"
              isLoading={isDeleting}
              onClick={() => void handleConfirmDelete()}
            >
              {t.clips.deleteConfirmBtn}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--vs-ink-secondary)]">
          {deleteTarget?.title || deleteTarget?.content}
        </p>
      </Modal>

      <Modal
        isOpen={Boolean(blockTarget)}
        onClose={() => setBlockTarget(null)}
        title={format(t.vibeCard.blockModalTitle, {
          handle: blockTarget?.authorHandle || '',
        })}
        description={t.vibeCard.blockModalDesc}
        footer={
          <>
            <Button variant="ghost" onClick={() => setBlockTarget(null)}>
              {t.common.cancel}
            </Button>
            <Button
              variant="danger"
              isLoading={isBlocking}
              onClick={() => void handleConfirmBlock()}
            >
              {t.vibeCard.blockModalConfirm}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--vs-ink-secondary)]">
          {t.vibeCard.blockModalDesc}
        </p>
      </Modal>

      {reportClip && (
        <ReportModal
          isOpen={Boolean(reportClip)}
          onClose={() => setReportClip(null)}
          targetType="clip"
          targetId={reportClip.id}
          targetLabel={`@${reportClip.authorHandle}`}
          targetAuthorId={reportClip.authorId}
          targetAuthorHandle={reportClip.authorHandle}
          targetAuthorName={reportClip.authorName}
          targetSnippet={(reportClip.title || reportClip.content).slice(0, 140)}
        />
      )}

      {reportPoll && (
        <ReportModal
          isOpen={Boolean(reportPoll)}
          onClose={() => setReportPoll(null)}
          targetType="poll"
          targetId={reportPoll.id}
          targetLabel={reportPoll.question.slice(0, 60)}
          targetAuthorId={reportPoll.authorId}
          targetSnippet={reportPoll.question.slice(0, 140)}
        />
      )}
    </div>
  );
}
