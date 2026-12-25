import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Compass,
  Film,
  Hash,
  Heart,
  MessageCircle,
  MessageSquare,
  Play,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import { ExploreDetailModal } from '../components/explore/ExploreDetailModal';
import { ExploreFiltersModal } from '../components/explore/ExploreFiltersModal';
import { RecommendationPreferencesModal } from '../components/recommendations/RecommendationPreferencesPanel';
import { GoogleContactsSuggestions } from '../components/workspace/GoogleContactsSuggestions';
import { Avatar } from '../components/ui/Avatar';
import { Button, IconButton } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../components/ui/FeedbackStates';
import { VibeCard } from '../components/vibe/VibeCard';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  filterAndExplainCreators,
  filterAndRankContent,
  getItemHashtagTokens,
} from '../services/recommendations/recommendationEngine';
import {
  getWatchProfile,
  recordSearchInterest,
} from '../services/recommendations/watchHistory';
import type {
  RecommendationReason,
  TrendingTagItem,
  UserProfile,
  VibeItem,
} from '../types/vibe';
import {
  computeAvailableExploreCategories,
  enrichTrendingTags,
  getEngagementScore,
  itemMatchesCategory,
  loadExploreSearchHistory,
  pushExploreSearchHistory,
  saveExploreSearchHistory,
  type ExploreCategoryId,
  type ExploreMediaFilter,
  type ExploreSortMode,
  type ExploreSourceFilter,
  type SearchResultTab,
} from '../utils/exploreHelpers';
import { formatDisplayNameOnly } from '../utils/formatters';
import { isVideoMediaUrl } from '../utils/media';
import { getEffectivePremiumCustomization, isPremiumActive } from '../utils/premium';
import { scrollWindowToTop } from '../utils/scroll';

const BACKDROP_TILE_CLASS: Record<VibeItem['backdropVariant'], string> = {
  none: 'bg-gradient-to-br from-[#1C2438] via-[#131929] to-[#0B0F1A]',
  'violet-blue': 'bg-gradient-to-br from-[#6D4AFF]/55 via-[#253263] to-[#0B0F1A]',
  'mint-navy': 'bg-gradient-to-br from-[#0F766E]/60 via-[#152B3C] to-[#0B0F1A]',
  'lavender-mist': 'bg-gradient-to-br from-[#B8A9FF]/45 via-[#3B2B72] to-[#0B0F1A]',
};

const PAGE_STEP = 18;

export function ExplorePage() {
  const { navigate, navigateToPath } = useRouter();
  const { language, t, format } = useLanguage();
  const isPl = language === 'pl';
  const { isLowPower } = useTheme();
  const { showToast } = useToast();
  const {
    firebaseUser,
    profile,
    followingIds,
    pendingFollowIds,
    hiddenAuthorIds,
    youthSafeMode,
    recommendationPreferences,
    likeOverrides,
    getAuthorPremiumState,
    ensureAuthorPremiumLoaded,
    fetchExploreFeed,
    discoverCreators,
    toggleFollow,
    updateRecommendationPreferences,
  } = useWorkspace();

  const uid = firebaseUser?.uid;

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchResultTab, setSearchResultTab] = useState<SearchResultTab>('all');
  const [searchHistory, setSearchHistory] = useState<string[]>(() =>
    loadExploreSearchHistory(uid)
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [refreshSeed, setRefreshSeed] = useState<number>(0);

  const [prefsModalOpen, setPrefsModalOpen] = useState(false);
  const [filtersModalOpen, setFiltersModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<VibeItem | null>(null);

  const [category, setCategory] = useState<ExploreCategoryId>('for_you');
  const [mediaFilter, setMediaFilter] = useState<ExploreMediaFilter>('all');
  const [sortMode, setSortMode] = useState<ExploreSortMode>('for_you');
  const [sourceFilter, setSourceFilter] = useState<ExploreSourceFilter>('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const [posts, setPosts] = useState<VibeItem[]>([]);
  const [clips, setClips] = useState<VibeItem[]>([]);
  const [creators, setCreators] = useState<UserProfile[]>([]);
  const [trendingTags, setTrendingTags] = useState<TrendingTagItem[]>([]);

  const [searchedCreators, setSearchedCreators] = useState<UserProfile[]>([]);
  const [searchingCreators, setSearchingCreators] = useState(false);
  const [followBusyUid, setFollowBusyUid] = useState<string | null>(null);
  const [brokenMedia, setBrokenMedia] = useState<Set<string>>(() => new Set());
  const [visibleTileCount, setVisibleTileCount] = useState(PAGE_STEP);

  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSearchHistory(loadExploreSearchHistory(uid));
  }, [uid]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (
        searchBoxRef.current &&
        e.target instanceof Node &&
        !searchBoxRef.current.contains(e.target)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const loadDiscovery = useCallback(async () => {
    if (!uid) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await fetchExploreFeed();
      setPosts(result.posts);
      setClips(result.clips);
      setCreators(result.creators);
      setTrendingTags(result.trendingTags);
      const authorIds = [
        ...result.posts.map((p) => p.authorId),
        ...result.clips.map((c) => c.authorId),
      ].filter(Boolean);
      if (authorIds.length > 0) {
        ensureAuthorPremiumLoaded(authorIds);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.workspaceLoadFailed);
    } finally {
      setLoading(false);
    }
  }, [ensureAuthorPremiumLoaded, fetchExploreFeed, t.errors.workspaceLoadFailed, uid]);

  useEffect(() => {
    void loadDiscovery();
  }, [loadDiscovery]);

  const trimmedQuery = query.trim();
  const normalizedQuery = trimmedQuery.toLowerCase().replace(/^[@#]+/, '');

  useEffect(() => {
    if (!trimmedQuery) {
      setSearchedCreators([]);
      setSearchingCreators(false);
      return;
    }
    let cancelled = false;
    setSearchingCreators(true);
    const timer = window.setTimeout(() => {
      void discoverCreators(trimmedQuery)
        .then((res) => {
          if (!cancelled) setSearchedCreators(res);
        })
        .catch(() => {
          if (!cancelled) setSearchedCreators([]);
        })
        .finally(() => {
          if (!cancelled) setSearchingCreators(false);
        });
    }, 200);

    const historyTimer = window.setTimeout(() => {
      if (trimmedQuery.length >= 2) {
        recordSearchInterest(uid, trimmedQuery, 1.0);
        setSearchHistory((prev) => pushExploreSearchHistory(uid, prev, trimmedQuery));
      }
    }, 750);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearTimeout(historyTimer);
    };
  }, [discoverCreators, trimmedQuery, uid]);

  useEffect(() => {
    setVisibleTileCount(PAGE_STEP);
  }, [category, mediaFilter, sortMode, sourceFilter, selectedTags]);

  const watchProfile = useMemo(
    () => getWatchProfile(uid),
    [uid, trimmedQuery, refreshSeed]
  );

  const recommendedClips = useMemo(() => {
    return filterAndRankContent({
      items: clips,
      currentUserId: uid,
      preferences: recommendationPreferences,
      followingIds,
      hiddenAuthorIds,
      youthSafeMode,
      fallbackProfileMood: profile?.preferredMood,
      watchedMoodCounts: watchProfile.moodCounts,
      watchedTagCounts: watchProfile.tagCounts,
      watchedCreatorCounts: watchProfile.creatorCounts,
      watchedSearchCounts: watchProfile.searchCounts,
      refreshSeed,
      allowOwnDrafts: false,
    }).items;
  }, [
    clips,
    followingIds,
    hiddenAuthorIds,
    profile?.preferredMood,
    recommendationPreferences,
    refreshSeed,
    uid,
    watchProfile.creatorCounts,
    watchProfile.moodCounts,
    watchProfile.searchCounts,
    watchProfile.tagCounts,
    youthSafeMode,
  ]);

  const recommendedPosts = useMemo(() => {
    return filterAndRankContent({
      items: posts,
      currentUserId: uid,
      preferences: recommendationPreferences,
      followingIds,
      hiddenAuthorIds,
      youthSafeMode,
      fallbackProfileMood: profile?.preferredMood,
      watchedMoodCounts: watchProfile.moodCounts,
      watchedTagCounts: watchProfile.tagCounts,
      watchedCreatorCounts: watchProfile.creatorCounts,
      watchedSearchCounts: watchProfile.searchCounts,
      refreshSeed,
      allowOwnDrafts: false,
    }).items;
  }, [
    followingIds,
    hiddenAuthorIds,
    posts,
    profile?.preferredMood,
    recommendationPreferences,
    refreshSeed,
    uid,
    watchProfile.creatorCounts,
    watchProfile.moodCounts,
    watchProfile.searchCounts,
    watchProfile.tagCounts,
    youthSafeMode,
  ]);

  const combinedPool = useMemo(
    () => [...recommendedPosts, ...recommendedClips],
    [recommendedClips, recommendedPosts]
  );

  // Only show categories that actually have real items
  const availableCategories = useMemo(
    () => computeAvailableExploreCategories(combinedPool),
    [combinedPool]
  );

  useEffect(() => {
    if (!availableCategories.some((c) => c.id === category)) {
      setCategory('for_you');
    }
  }, [availableCategories, category]);

  const enrichedTrendingTags = useMemo(
    () => enrichTrendingTags(trendingTags, combinedPool),
    [combinedPool, trendingTags]
  );

  const availableTagNames = useMemo(
    () => enrichedTrendingTags.map((tg) => tg.tag),
    [enrichedTrendingTags]
  );

  const followedTopicSet = useMemo(
    () => new Set(recommendationPreferences.preferredTopics.map((x) => x.toLowerCase())),
    [recommendationPreferences.preferredTopics]
  );

  // Unified filtered & sorted mosaic feed
  const exploreGridItems = useMemo(() => {
    const base =
      mediaFilter === 'post'
        ? recommendedPosts
        : mediaFilter === 'clip'
        ? recommendedClips
        : combinedPool;

    const filtered = base.filter((item) => {
      if (sourceFilter === 'following' && !followingIds.has(item.authorId)) {
        return false;
      }
      if (!itemMatchesCategory(item, category)) return false;
      if (selectedTags.length > 0) {
        const itemTags = getItemHashtagTokens(item).map((x) => x.replace(/^#+/, '').toLowerCase());
        if (!selectedTags.some((tg) => itemTags.includes(tg))) return false;
      }
      return true;
    });

    if (category === 'trending' || sortMode === 'popular') {
      return [...filtered].sort((a, b) => getEngagementScore(b) - getEngagementScore(a));
    }
    if (sortMode === 'newest') {
      return [...filtered].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    // Balanced interleaving between posts & clips for For You variety
    if (mediaFilter === 'all') {
      const onlyPosts = filtered.filter((i) => i.format !== 'clip');
      const onlyClips = filtered.filter((i) => i.format === 'clip');
      const mixed: VibeItem[] = [];
      let p = 0;
      let c = 0;
      while (p < onlyPosts.length || c < onlyClips.length) {
        if (p < onlyPosts.length) mixed.push(onlyPosts[p++]);
        if (p < onlyPosts.length) mixed.push(onlyPosts[p++]);
        if (c < onlyClips.length) mixed.push(onlyClips[c++]);
      }
      return mixed;
    }

    return filtered;
  }, [
    category,
    combinedPool,
    followingIds,
    mediaFilter,
    recommendedClips,
    recommendedPosts,
    selectedTags,
    sortMode,
    sourceFilter,
  ]);

  const rankedCreators = useMemo(() => {
    return filterAndExplainCreators({
      creators,
      currentUserId: uid,
      preferences: recommendationPreferences,
      followingIds,
      hiddenAuthorIds,
      fallbackProfileMood: profile?.preferredMood,
      watchedMoodCounts: watchProfile.moodCounts,
      watchedTagCounts: watchProfile.tagCounts,
      watchedCreatorCounts: watchProfile.creatorCounts,
      watchedSearchCounts: watchProfile.searchCounts,
    });
  }, [
    creators,
    followingIds,
    hiddenAuthorIds,
    profile?.preferredMood,
    recommendationPreferences,
    uid,
    watchProfile.creatorCounts,
    watchProfile.moodCounts,
    watchProfile.searchCounts,
    watchProfile.tagCounts,
  ]);

  // Search results (live, categorized)
  const matchingClips = useMemo(() => {
    if (!normalizedQuery) return [];
    return clips.filter((clip) => {
      if (hiddenAuthorIds.has(clip.authorId)) return false;
      const tags = getItemHashtagTokens(clip);
      const hay = `${clip.title} ${clip.content} ${formatDisplayNameOnly(clip.authorName)} ${clip.authorHandle}`.toLowerCase();
      return hay.includes(normalizedQuery) || tags.some((tg) => tg.includes(normalizedQuery));
    });
  }, [clips, hiddenAuthorIds, normalizedQuery]);

  const matchingPosts = useMemo(() => {
    if (!normalizedQuery) return [];
    return posts.filter((post) => {
      if (hiddenAuthorIds.has(post.authorId)) return false;
      const tags = getItemHashtagTokens(post);
      const hay = `${post.title} ${post.content} ${formatDisplayNameOnly(post.authorName)} ${post.authorHandle}`.toLowerCase();
      return hay.includes(normalizedQuery) || tags.some((tg) => tg.includes(normalizedQuery));
    });
  }, [hiddenAuthorIds, normalizedQuery, posts]);

  const matchingTags = useMemo(() => {
    if (!normalizedQuery) return [];
    return enrichedTrendingTags.filter((tg) => tg.tag.includes(normalizedQuery));
  }, [enrichedTrendingTags, normalizedQuery]);

  const typeaheadCreators = useMemo(() => {
    if (!normalizedQuery) return [];
    return creators
      .filter((c) => {
        if (hiddenAuthorIds.has(c.uid) || c.uid === uid) return false;
        return (
          c.displayName.toLowerCase().includes(normalizedQuery) ||
          c.handle.toLowerCase().includes(normalizedQuery)
        );
      })
      .slice(0, 4);
  }, [creators, hiddenAuthorIds, normalizedQuery, uid]);

  const activeFiltersCount =
    (mediaFilter !== 'all' ? 1 : 0) +
    (sortMode !== 'for_you' ? 1 : 0) +
    (sourceFilter !== 'all' ? 1 : 0) +
    selectedTags.length +
    (category !== 'for_you' ? 1 : 0);

  const handleOpenProfile = (targetUid: string, handleOrName?: string) => {
    if (handleOrName) {
      recordSearchInterest(uid, handleOrName, 1.5);
    }
    setSearchFocused(false);
    navigateToPath(
      targetUid === uid ? '/profile' : `/profile?uid=${encodeURIComponent(targetUid)}`
    );
    scrollWindowToTop();
  };

  const handleOpenHashtag = (tag: string) => {
    const clean = tag.replace(/^#+/, '').trim().toLowerCase();
    if (!clean) return;
    recordSearchInterest(uid, `#${clean}`, 1.3);
    setSearchHistory((prev) => pushExploreSearchHistory(uid, prev, `#${clean}`));
    setSearchFocused(false);
    navigateToPath(`/hashtag?tag=${encodeURIComponent(clean)}`);
    scrollWindowToTop();
  };

  const handleToggleFollowTag = async (tag: string) => {
    const clean = tag.replace(/^#+/, '').toLowerCase();
    const exists = followedTopicSet.has(clean);
    const nextTopics = exists
      ? recommendationPreferences.preferredTopics.filter((x) => x.toLowerCase() !== clean)
      : [...recommendationPreferences.preferredTopics, clean];
    await updateRecommendationPreferences({ preferredTopics: nextTopics });
    showToast({
      variant: 'success',
      title: exists
        ? isPl
          ? `Przestano obserwować #${clean}`
          : `Unfollowed #${clean}`
        : isPl
        ? `Obserwujesz #${clean}`
        : `Following #${clean}`,
    });
  };

  const handleFollowToggle = async (creator: UserProfile) => {
    setFollowBusyUid(creator.uid);
    try {
      await toggleFollow(creator.uid, creator.handle);
    } finally {
      setFollowBusyUid(null);
    }
  };

  const handleSelectSearchTerm = (term: string) => {
    setQuery(term);
    setSearchHistory((prev) => pushExploreSearchHistory(uid, prev, term));
    setSearchFocused(false);
  };

  const handleRemoveSearchHistory = (term: string) => {
    const next = searchHistory.filter((item) => item !== term);
    setSearchHistory(next);
    saveExploreSearchHistory(uid, next);
  };

  const handleClearSearchHistory = () => {
    setSearchHistory([]);
    saveExploreSearchHistory(uid, []);
  };

  const handleResetFilters = () => {
    setCategory('for_you');
    setMediaFilter('all');
    setSortMode('for_you');
    setSourceFilter('all');
    setSelectedTags([]);
  };

  const handleRefresh = () => {
    setVisibleTileCount(PAGE_STEP);
    setRefreshSeed((s) => s + 1);
    void loadDiscovery();
  };

  const formatCreatorReason = (reasons: RecommendationReason[] | undefined): string | null => {
    const primary = reasons?.[0];
    if (!primary) return null;
    if (primary.type === 'topic') {
      return format(t.recommendations.reasons.topic, { topic: primary.detail ?? '' });
    }
    if (primary.type === 'hashtag') {
      return format(t.recommendations.reasons.hashtag, { tag: primary.detail ?? '' });
    }
    return null;
  };

  const renderCreatorCard = (creator: UserProfile, reasonText?: string | null) => {
    const isFollowing = followingIds.has(creator.uid);
    const isRequested = pendingFollowIds.has(creator.uid);
    const isBusy = followBusyUid === creator.uid;
    const safeName =
      formatDisplayNameOnly(creator.displayName, t.profile.defaultCreatorName) ||
      t.profile.defaultCreatorName;
    const creatorPrem = isPremiumActive(creator)
      ? getEffectivePremiumCustomization(creator)
      : null;

    return (
      <div
        key={creator.uid}
        className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] hover:border-[var(--vs-border-strong)] transition-colors"
      >
        <button
          type="button"
          onClick={() => handleOpenProfile(creator.uid, safeName)}
          className="flex items-center gap-3 min-w-0 flex-1 text-left group cursor-pointer"
        >
          <Avatar
            name={safeName}
            src={creator.avatarUrl}
            preset={creator.avatarPreset}
            premiumFrame={creatorPrem?.frameId}
            size="md"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[var(--vs-ink)] truncate group-hover:underline">
              {safeName}
            </p>
            <p className="text-xs text-[var(--vs-ink-muted)] truncate">
              @{creator.handle}
              {reasonText ? ` · ${reasonText}` : ''}
            </p>
            {creator.bio && !creator.isPrivate && (
              <p className="text-xs text-[var(--vs-ink-secondary)] truncate mt-0.5">
                {creator.bio}
              </p>
            )}
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {isFollowing && creator.acceptsMessages !== false && (
            <IconButton
              label={t.profile.messageBtn}
              variant="ghost"
              size="sm"
              onClick={() =>
                navigateToPath(`/messages?chatWith=${encodeURIComponent(creator.uid)}`)
              }
            >
              <MessageSquare className="w-4 h-4" />
            </IconButton>
          )}
          <Button
            size="sm"
            variant={isFollowing ? 'secondary' : isRequested ? 'ghost' : 'primary'}
            disabled={isBusy}
            leftIcon={
              isFollowing ? (
                <UserCheck className="w-3.5 h-3.5" />
              ) : (
                <UserPlus className="w-3.5 h-3.5" />
              )
            }
            onClick={() => void handleFollowToggle(creator)}
          >
            {isFollowing
              ? t.profile.followingBtn
              : isRequested
              ? t.profile.requestedBtn
              : t.profile.followBtn}
          </Button>
        </div>
      </div>
    );
  };

  const renderClipShelfTile = (clip: VibeItem) => {
    const mediaSrc = clip.posterUrl || clip.mediaPreviewUrl || clip.videoUrl;
    const hasMedia = Boolean(mediaSrc) && !brokenMedia.has(clip.id);
    const safeAuthor = formatDisplayNameOnly(clip.authorName, t.profile.defaultCreatorName);
    const authorPrem = getAuthorPremiumState(clip.authorId);

    return (
      <button
        key={clip.id}
        type="button"
        onClick={() => navigateToPath(`/clips?id=${encodeURIComponent(clip.id)}`)}
        className="group relative aspect-[9/16] w-36 sm:w-44 shrink-0 rounded-2xl overflow-hidden border border-[var(--vs-border)] bg-[#080C17] text-left cursor-pointer"
      >
        {hasMedia ? (
          isVideoMediaUrl(mediaSrc) ? (
            <video
              src={mediaSrc}
              muted
              playsInline
              preload={isLowPower ? 'none' : 'metadata'}
              onError={() => setBrokenMedia((prev) => new Set(prev).add(clip.id))}
              className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
            />
          ) : (
            <img
              src={mediaSrc}
              alt={clip.title || clip.content}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setBrokenMedia((prev) => new Set(prev).add(clip.id))}
              className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
            />
          )
        ) : (
          <div className="w-full h-full p-3 flex flex-col justify-between bg-gradient-to-br from-[#6D4AFF]/35 via-[#151D33] to-[#080C17]">
            <Film className="w-4 h-4 text-[#B8A9FF]" />
            <p className="text-xs text-[#F1F5FB] line-clamp-3">{clip.title || clip.content}</p>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/25 p-2.5 flex flex-col justify-between">
          <div className="flex justify-end">
            <span className="w-6 h-6 rounded-full bg-black/50 backdrop-blur-sm text-white flex items-center justify-center">
              <Play className="w-3 h-3 ml-0.5" />
            </span>
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Avatar
                name={safeAuthor}
                src={clip.authorAvatarUrl}
                preset={clip.authorAvatarPreset}
                premiumFrame={authorPrem.active ? authorPrem.customization?.frameId : undefined}
                size="xs"
              />
              <span className="text-[11px] font-semibold text-white truncate">{safeAuthor}</span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-white/80 font-mono-tabular">
              <Heart
                className="w-3 h-3"
                fill={(likeOverrides[clip.id]?.likedByMe ?? clip.likedByMe) ? 'currentColor' : 'none'}
              />
              <span>{likeOverrides[clip.id]?.likesCount ?? clip.likesCount}</span>
            </div>
          </div>
        </div>
      </button>
    );
  };

  const renderMosaicTile = (item: VibeItem, idx: number) => {
    const isClip = item.format === 'clip';
    const mediaSrc = item.posterUrl || item.mediaPreviewUrl || (isClip ? item.videoUrl : undefined);
    const hasMedia = Boolean(mediaSrc) && !brokenMedia.has(item.id);
    const isVideo = isClip || isVideoMediaUrl(mediaSrc);
    // Instagram-Explore rhythm: highlight every 7th tile when desktop/tablet grid has media
    const isFeatured = hasMedia && idx > 0 && idx % 7 === 1;
    const likesCount = likeOverrides[item.id]?.likesCount ?? item.likesCount;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() =>
          isClip
            ? navigateToPath(`/clips?id=${encodeURIComponent(item.id)}`)
            : setDetailItem(item)
        }
        className={`group relative overflow-hidden rounded-xl sm:rounded-2xl border border-[var(--vs-border)] bg-[#0C1222] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
          isFeatured ? 'col-span-2 row-span-2 aspect-square' : 'aspect-square'
        }`}
      >
        {hasMedia ? (
          isVideoMediaUrl(mediaSrc) ? (
            <video
              src={mediaSrc}
              muted
              playsInline
              preload={isLowPower ? 'none' : 'metadata'}
              onError={() => setBrokenMedia((prev) => new Set(prev).add(item.id))}
              className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
            />
          ) : (
            <img
              src={mediaSrc}
              alt={item.title || item.content}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setBrokenMedia((prev) => new Set(prev).add(item.id))}
              className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
            />
          )
        ) : (
          <div
            className={`w-full h-full p-3.5 sm:p-4 flex flex-col justify-between ${
              BACKDROP_TILE_CLASS[item.backdropVariant || 'violet-blue']
            }`}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wide text-white/65">
              {item.mood}
            </span>
            <p className="text-xs sm:text-sm font-medium text-[#F1F5FB] line-clamp-4 leading-snug">
              {item.title || item.content}
            </p>
            <span className="text-[10px] text-white/60 truncate">
              @{item.authorHandle}
            </span>
          </div>
        )}

        {/* Video Indicator Badge */}
        {isVideo && (
          <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/55 backdrop-blur-sm text-white flex items-center justify-center shadow">
            <Play className="w-3.5 h-3.5 ml-0.5" />
          </span>
        )}

        {/* Hover / Focus Interaction Readout */}
        <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-4 text-white text-xs sm:text-sm font-semibold font-mono-tabular">
          <span className="inline-flex items-center gap-1.5">
            <Heart className="w-4 h-4 fill-white" />
            <span>{likesCount}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4 fill-white" />
            <span>{item.commentsCount}</span>
          </span>
        </div>
      </button>
    );
  };

  if (!uid) {
    return (
      <EmptyState
        icon={<Compass className="w-6 h-6" />}
        title={isPl ? 'Zaloguj się, aby odkrywać treści' : 'Sign in to explore'}
        description={
          isPl
            ? 'Spersonalizowane rekomendacje, obserwowanie profili i wyszukiwarka wymagają konta.'
            : 'Personalized recommendations, following profiles, and search require an account.'
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Offline Banner */}
      {!isOnline && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-200">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              {isPl
                ? 'Brak połączenia z internetem. Pokazujemy ostatnio załadowane treści.'
                : 'You are offline. Showing previously loaded content.'}
            </span>
          </div>
          <Button size="sm" variant="secondary" onClick={handleRefresh}>
            {isPl ? 'Ponów' : 'Retry'}
          </Button>
        </div>
      )}

      {/* Header + Search + Filters */}
      <header className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--vs-ink)]">
            {isPl ? 'Odkrywaj' : 'Explore'}
          </h1>
          <div className="flex items-center gap-1.5">
            <IconButton
              label={t.explore.refreshBtn}
              variant="secondary"
              disabled={loading}
              onClick={handleRefresh}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </IconButton>

            <div className="relative">
              <IconButton
                label={isPl ? 'Filtry i sortowanie' : 'Filters & sort'}
                variant="secondary"
                onClick={() => setFiltersModalOpen(true)}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </IconButton>
              {activeFiltersCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[var(--vs-accent)] ring-2 ring-[var(--vs-bg)]" />
              )}
            </div>

            <IconButton
              label={isPl ? 'Personalizacja' : 'Personalization'}
              variant="secondary"
              onClick={() => setPrefsModalOpen(true)}
            >
              <Sparkles className="w-4 h-4" />
            </IconButton>
          </div>
        </div>

        {/* Search Input with Live Dropdown (History, Suggestions, Trending) */}
        <div className="relative" ref={searchBoxRef}>
          <div className="relative flex items-center">
            <Search
              className="w-4 h-4 text-[var(--vs-ink-muted)] absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={isPl ? 'Szukaj użytkowników, postów, rolek i hashtagów' : 'Search users, posts, reels, and hashtags'}
              placeholder={
                isPl
                  ? 'Szukaj profili, postów, rolek, #hashtagów...'
                  : 'Search profiles, posts, reels, #hashtags...'
              }
              className="w-full min-h-[46px] pl-10 pr-10 rounded-2xl bg-[var(--vs-surface)] border border-[var(--vs-border)] text-sm text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)] focus:ring-2 focus:ring-[var(--vs-accent)]/15 transition-colors"
            />
            {query && (
              <button
                type="button"
                aria-label={t.common.clear}
                onClick={() => setQuery('')}
                className="absolute right-2.5 w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {searchFocused && (
            <div className="absolute left-0 right-0 top-full mt-2 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] shadow-2xl z-30 p-3 space-y-3 max-h-[380px] overflow-y-auto">
              {/* Typeahead while typing */}
              {normalizedQuery ? (
                <div className="space-y-2">
                  {matchingTags.slice(0, 4).map((tg) => (
                    <button
                      key={tg.tag}
                      type="button"
                      onClick={() => handleOpenHashtag(tg.tag)}
                      className="w-full px-3 py-2 rounded-xl hover:bg-[var(--vs-surface-subtle)] flex items-center justify-between text-sm text-[var(--vs-ink)] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <Hash className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                        {tg.tag}
                      </span>
                      <span className="text-xs text-[var(--vs-ink-muted)] font-mono-tabular">
                        {tg.count}
                      </span>
                    </button>
                  ))}
                  {typeaheadCreators.map((c) => (
                    <button
                      key={c.uid}
                      type="button"
                      onClick={() => handleOpenProfile(c.uid, c.displayName)}
                      className="w-full px-3 py-2 rounded-xl hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <Avatar name={c.displayName} src={c.avatarUrl} preset={c.avatarPreset} size="xs" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--vs-ink)] truncate">{c.displayName}</p>
                        <p className="text-xs text-[var(--vs-ink-muted)] truncate">@{c.handle}</p>
                      </div>
                    </button>
                  ))}
                  {matchingTags.length === 0 && typeaheadCreators.length === 0 && (
                    <p className="text-xs text-[var(--vs-ink-muted)] px-3 py-2">
                      {isPl ? `Szukaj „${trimmedQuery}” w postach i rolkach poniżej...` : `Searching "${trimmedQuery}" in posts and reels below...`}
                    </p>
                  )}
                </div>
              ) : (
                <>
                  {/* Recent Search History */}
                  {searchHistory.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between px-2">
                        <span className="text-xs font-semibold text-[var(--vs-ink-muted)] flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          {isPl ? 'Ostatnie wyszukiwania' : 'Recent searches'}
                        </span>
                        <button
                          type="button"
                          onClick={handleClearSearchHistory}
                          className="text-xs text-[var(--vs-accent-ink)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          {isPl ? 'Wyczyść' : 'Clear'}
                        </button>
                      </div>
                      <div className="space-y-0.5">
                        {searchHistory.map((term) => (
                          <div
                            key={term}
                            className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl hover:bg-[var(--vs-surface-subtle)]"
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectSearchTerm(term)}
                              className="flex-1 text-left text-sm text-[var(--vs-ink)] truncate cursor-pointer"
                            >
                              {term}
                            </button>
                            <button
                              type="button"
                              aria-label={isPl ? `Usuń ${term}` : `Remove ${term}`}
                              onClick={() => handleRemoveSearchHistory(term)}
                              className="p-1 text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Popular Real Trending Searches */}
                  {enrichedTrendingTags.length > 0 && (
                    <div className="space-y-2 pt-1 border-t border-[var(--vs-border)] first:border-t-0 first:pt-0">
                      <span className="px-2 text-xs font-semibold text-[var(--vs-ink-muted)] flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-[#6EE7B7]" />
                        {isPl ? 'Popularne wyszukiwania' : 'Trending searches'}
                      </span>
                      <div className="flex flex-wrap gap-1.5 px-2">
                        {enrichedTrendingTags.slice(0, 8).map((tg) => (
                          <button
                            key={tg.tag}
                            type="button"
                            onClick={() => handleOpenHashtag(tg.tag)}
                            className="px-2.5 py-1.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-xs font-medium text-[var(--vs-ink)] hover:border-[var(--vs-accent)] cursor-pointer"
                          >
                            #{tg.tag}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Horizontal Category Chips (only real non-empty categories) */}
        {!trimmedQuery && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {availableCategories.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(cat.id)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--vs-accent)] text-white border-[var(--vs-accent)]'
                      : 'bg-[var(--vs-surface)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)] hover:border-[var(--vs-border-strong)]'
                  }`}
                >
                  {isPl ? cat.labelPl : cat.labelEn}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* SEARCH RESULTS MODE */}
      {trimmedQuery ? (
        <div className="space-y-5">
          {/* Result Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {(
              [
                { id: 'all', label: isPl ? 'Wszystkie' : 'All' },
                { id: 'creators', label: `${isPl ? 'Profile' : 'Profiles'} (${searchedCreators.length})` },
                { id: 'clips', label: `${isPl ? 'Rolki' : 'Reels'} (${matchingClips.length})` },
                { id: 'posts', label: `${isPl ? 'Posty' : 'Posts'} (${matchingPosts.length})` },
                { id: 'hashtags', label: `${isPl ? 'Hashtagi' : 'Hashtags'} (${matchingTags.length})` },
              ] as Array<{ id: SearchResultTab; label: string }>
            ).map((tab) => {
              const active = searchResultTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSearchResultTab(tab.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--vs-accent)] text-white border-[var(--vs-accent)]'
                      : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {(searchResultTab === 'all' || searchResultTab === 'creators') &&
            (searchingCreators ? (
              <div className="space-y-2">
                {[0, 1].map((i) => (
                  <Card key={i} padding="sm" className="flex items-center gap-3">
                    <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                    <Skeleton className="h-4 w-40" />
                  </Card>
                ))}
              </div>
            ) : (
              searchedCreators.length > 0 && (
                <section className="space-y-2.5">
                  <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                    {t.explore.searchResultsCreators}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {searchedCreators.map((c) => renderCreatorCard(c))}
                  </div>
                </section>
              )
            ))}

          {(searchResultTab === 'all' || searchResultTab === 'hashtags') &&
            matchingTags.length > 0 && (
              <section className="space-y-2.5">
                <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                  {isPl ? 'Hashtagi' : 'Hashtags'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {matchingTags.map((tg) => (
                    <button
                      key={tg.tag}
                      type="button"
                      onClick={() => handleOpenHashtag(tg.tag)}
                      className="p-3 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] hover:border-[var(--vs-accent)] flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--vs-ink)]">
                        <Hash className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                        {tg.tag}
                      </span>
                      <span className="text-xs font-mono-tabular text-[var(--vs-ink-muted)]">
                        {tg.count}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

          {(searchResultTab === 'all' || searchResultTab === 'clips') &&
            matchingClips.length > 0 && (
              <section className="space-y-2.5">
                <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                  {t.explore.searchResultsClips}
                </h2>
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {matchingClips.map((item, idx) => renderMosaicTile(item, idx))}
                </div>
              </section>
            )}

          {(searchResultTab === 'all' || searchResultTab === 'posts') &&
            matchingPosts.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                  {t.explore.searchResultsPosts}
                </h2>
                <div className="space-y-4">
                  {matchingPosts.map((item) => (
                    <VibeCard
                      key={item.id}
                      item={item}
                      onOpenClips={() => navigate('clips')}
                      onHashtagClick={handleOpenHashtag}
                    />
                  ))}
                </div>
              </section>
            )}

          {!searchingCreators &&
            searchedCreators.length === 0 &&
            matchingClips.length === 0 &&
            matchingPosts.length === 0 &&
            matchingTags.length === 0 && (
              <EmptyState
                icon={<Search className="w-6 h-6" />}
                title={t.explore.searchResultsEmptyTitle}
                description={t.explore.searchResultsEmptyDesc}
                actionLabel={isPl ? 'Wyczyść wyszukiwanie' : 'Clear search'}
                onAction={() => setQuery('')}
              />
            )}
        </div>
      ) : loading ? (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <Skeleton key={idx} className="aspect-square rounded-2xl" />
            ))}
          </div>
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={handleRefresh} isRetrying={loading} />
      ) : combinedPool.length === 0 && rankedCreators.creators.length === 0 ? (
        <EmptyState
          icon={<Compass className="w-6 h-6" />}
          title={t.explore.emptyTitle}
          description={t.explore.emptyDesc}
          actionLabel={t.addReel.pageTitle}
          onAction={() => navigate('addReel')}
        />
      ) : (
        <div className="space-y-7">
          {/* Active Filter Pills */}
          {activeFiltersCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[var(--vs-ink-muted)]">
                {isPl ? 'Aktywne filtry:' : 'Active filters:'}
              </span>
              {selectedTags.map((tg) => (
                <button
                  key={tg}
                  type="button"
                  onClick={() => setSelectedTags((prev) => prev.filter((x) => x !== tg))}
                  className="px-2.5 py-1 rounded-lg bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>#{tg}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-[var(--vs-accent-ink)] font-semibold hover:underline cursor-pointer"
              >
                {isPl ? 'Wyczyść wszystkie' : 'Clear all'}
              </button>
            </div>
          )}

          {/* Main Explore Mosaic Grid */}
          <section className="space-y-3">
            {exploreGridItems.length === 0 ? (
              <EmptyState
                icon={<Compass className="w-6 h-6" />}
                title={isPl ? 'Brak treści dla wybranych filtrów' : 'No content matches these filters'}
                description={isPl ? 'Zmień kategorię lub wyczyść aktywne filtry.' : 'Try another category or reset active filters.'}
                actionLabel={isPl ? 'Wyczyść filtry' : 'Reset filters'}
                onAction={handleResetFilters}
              />
            ) : (
              <>
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 grid-flow-dense">
                  {exploreGridItems
                    .slice(0, visibleTileCount)
                    .map((item, idx) => renderMosaicTile(item, idx))}
                </div>

                {exploreGridItems.length > visibleTileCount && (
                  <div className="flex justify-center pt-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setVisibleTileCount((prev) => prev + PAGE_STEP)}
                    >
                      {isPl
                        ? `Pokaż więcej (${exploreGridItems.length - visibleTileCount})`
                        : `Show more (${exploreGridItems.length - visibleTileCount})`}
                    </Button>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Popular Reels Shelf */}
          {recommendedClips.length > 0 && category === 'for_you' && mediaFilter === 'all' && (
            <section className="space-y-3">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[var(--vs-ink)]">
                    {isPl ? 'Popularne rolki' : 'Popular reels'}
                  </h2>
                  <p className="text-xs text-[var(--vs-ink-muted)]">
                    {t.explore.recommendedClipsSubtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('clips')}
                  className="text-xs font-semibold text-[var(--vs-accent-ink)] hover:underline whitespace-nowrap cursor-pointer"
                >
                  {isPl ? 'Oglądaj wszystkie' : 'Watch all'}
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                {recommendedClips.slice(0, 10).map(renderClipShelfTile)}
              </div>
            </section>
          )}

          {/* Trending Hashtags with Real Follow Toggle */}
          {enrichedTrendingTags.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-[var(--vs-ink)]">
                {isPl ? 'Popularne hashtagi i tematy' : 'Trending hashtags & topics'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {enrichedTrendingTags.slice(0, 9).map((tg) => {
                  const isTagFollowed = followedTopicSet.has(tg.tag);
                  return (
                    <div
                      key={tg.tag}
                      className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-2.5 flex items-center justify-between gap-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenHashtag(tg.tag)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
                      >
                        {tg.previewUrl ? (
                          <img
                            src={tg.previewUrl}
                            alt=""
                            loading="lazy"
                            className="w-11 h-11 rounded-xl object-cover border border-[var(--vs-border)] shrink-0"
                          />
                        ) : (
                          <span className="w-11 h-11 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex items-center justify-center shrink-0">
                            <Hash className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--vs-ink)] truncate group-hover:underline">
                            #{tg.tag}
                          </p>
                          <p className="text-[11px] text-[var(--vs-ink-muted)] font-mono-tabular">
                            {tg.count} {isPl ? 'publikacji' : 'posts'}
                          </p>
                        </div>
                      </button>
                      <Button
                        size="sm"
                        variant={isTagFollowed ? 'secondary' : 'ghost'}
                        onClick={() => void handleToggleFollowTag(tg.tag)}
                        className="!px-2.5 !min-h-[32px] text-xs shrink-0"
                      >
                        {isTagFollowed ? (isPl ? 'Obserwujesz' : 'Following') : isPl ? 'Obserwuj' : 'Follow'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Google Contacts Suggestions */}
          <GoogleContactsSuggestions
            currentUid={uid}
            currentUserName={profile?.displayName}
            knownProfiles={[...creators, ...searchedCreators]}
            followingIds={followingIds}
            pendingFollowIds={pendingFollowIds}
            followBusyUid={followBusyUid}
            onToggleFollow={(targetUid) => {
              const target = [...creators, ...searchedCreators].find((c) => c.uid === targetUid);
              setFollowBusyUid(targetUid);
              void toggleFollow(targetUid, target?.handle).finally(() => setFollowBusyUid(null));
            }}
            onOpenProfile={(targetUid) => navigateToPath(`/u/${targetUid}`)}
          />

          {/* Suggested Profiles */}
          {rankedCreators.creators.length > 0 && (
            <section className="space-y-3">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[var(--vs-ink)]">
                  {isPl ? 'Profile, które mogą Cię zainteresować' : 'Suggested profiles'}
                </h2>
                <p className="text-xs text-[var(--vs-ink-muted)]">
                  {t.explore.recommendedCreatorsSubtitle}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {rankedCreators.creators
                  .slice(0, 6)
                  .map((creator) =>
                    renderCreatorCard(
                      creator,
                      formatCreatorReason(rankedCreators.reasonsByUid[creator.uid])
                    )
                  )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Detail Modal for clicked Post Tile */}
      <ExploreDetailModal
        item={detailItem}
        onClose={() => setDetailItem(null)}
        onHashtagClick={handleOpenHashtag}
        onFeedbackApplied={() => setRefreshSeed((s) => s + 1)}
      />

      {/* Filters & Sorting Modal */}
      <ExploreFiltersModal
        isOpen={filtersModalOpen}
        mediaFilter={mediaFilter}
        sortMode={sortMode}
        sourceFilter={sourceFilter}
        selectedCategory={category}
        selectedTags={selectedTags}
        availableCategories={availableCategories}
        availableTags={availableTagNames}
        onClose={() => setFiltersModalOpen(false)}
        onChangeMedia={setMediaFilter}
        onChangeSort={setSortMode}
        onChangeSource={setSourceFilter}
        onChangeCategory={setCategory}
        onToggleTag={(tag) =>
          setSelectedTags((prev) =>
            prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]
          )
        }
        onResetAll={handleResetFilters}
        onOpenPersonalization={() => setPrefsModalOpen(true)}
      />

      {/* Recommendation Preferences Modal */}
      <RecommendationPreferencesModal
        isOpen={prefsModalOpen}
        onClose={() => setPrefsModalOpen(false)}
      />
    </div>
  );
}
