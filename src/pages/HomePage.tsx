import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Film,
  Hash,
  Heart,
  ImagePlus,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useTheme } from '../context/ThemeContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  filterAndExplainCreators,
  filterAndRankContent,
} from '../services/recommendations/recommendationEngine';
import {
  getWatchProfile,
  recordSearchInterest,
} from '../services/recommendations/watchHistory';
import { formatDisplayNameOnly } from '../utils/formatters';
import { isVideoMediaUrl } from '../utils/media';
import { scrollWindowToTop } from '../utils/scroll';
import {
  UserProfile,
  VibeItem,
  VibeMood,
} from '../types/vibe';
import { StoriesStrip } from '../components/moments/StoriesStrip';
import { Avatar } from '../components/ui/Avatar';
import { Button, IconButton } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import {
  EmptyState,
  ErrorState,
  Skeleton,
  VibeCardSkeleton,
} from '../components/ui/FeedbackStates';
import { VibeCard } from '../components/vibe/VibeCard';

type MoodFilter = 'All' | VibeMood;

const SEARCH_STOP_WORDS = new Set([
  'jest',
  'oraz',
  'albo',
  'ktory',
  'ktora',
  'ktore',
  'przez',
  'tutaj',
  'dzisiaj',
  'bardzo',
  'jeszcze',
  'tylko',
  'wszystko',
  'this',
  'that',
  'with',
  'from',
  'have',
  'your',
  'about',
  'just',
  'what',
  'when',
  'where',
]);

function getHomeSearchCopy(language: string) {
  const isPl = language === 'pl';
  return {
    placeholder: isPl ? 'Szukaj' : 'Search',
    keywordsSection: isPl ? 'Sugerowane słowa' : 'Suggested keywords',
    postsSection: isPl ? 'Popularne i pasujące posty' : 'Popular & matching posts',
    usersSection: isPl ? 'Użytkownicy' : 'People',
    searchFeedAction: isPl ? 'Filtruj posty dla:' : 'Search posts for:',
    activeKeywordPrefix: isPl ? 'Filtr postów:' : 'Post filter:',
    clearKeywordAria: isPl ? 'Wyczyść filtr słów kluczowych' : 'Clear keyword filter',
    noMatches: isPl ? 'Brak pasujących wyników' : 'No matching results',
  };
}

export function HomePage() {
  const { navigate, navigateToPath, currentSearch } = useRouter();
  const { language, t, format } = useLanguage();
  const searchCopy = useMemo(() => getHomeSearchCopy(language), [language]);
  const {
    profile,
    firebaseUser,
    isLoading,
    isInitialWorkspaceReady,
    feedPosts,
    feedHasMore,
    feedLoading,
    feedLoadingMore,
    feedError,
    followingIds,
    pendingFollowIds,
    hiddenAuthorIds,
    youthSafeMode,
    recommendationPreferences,
    likeOverrides,
    discoverCreators,
    fetchExploreFeed,
    toggleFollow,
    loadHomeFeed,
    loadMoreHomeFeed,
    fetchSharedPost,
    setComposerModalOpen,
  } = useWorkspace();

  const scope = 'space' as const;
  const moodFilter: MoodFilter = 'All';
  const sort = 'newest' as const;
  const [feedMode, setFeedMode] = useState<'for-you' | 'following' | 'latest'>('for-you');
  const [hashtagFilter, setHashtagFilter] = useState<string | null>(null);
  const [keywordFilter, setKeywordFilter] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const [pullOffset, setPullOffset] = useState(0);
  const pullStartYRef = useRef<number | null>(null);
  const isPl = language === 'pl';

  // Live post, keyword & user search
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userSearchResults, setUserSearchResults] = useState<UserProfile[]>([]);
  const [userSearchLoading, setUserSearchLoading] = useState(false);
  const [userSearchOpen, setUserSearchOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  // Personalized suggested reels & profiles driven by watch + search history
  const [suggestedRawClips, setSuggestedRawClips] = useState<VibeItem[]>([]);
  const [suggestedRawCreators, setSuggestedRawCreators] = useState<UserProfile[]>([]);
  const [followBusyUid, setFollowBusyUid] = useState<string | null>(null);
  const [searchBoostTick, setSearchBoostTick] = useState(0);

  // Shared post deep-link state (?post=postId&openComments=1)
  const sharedPostId = useMemo(() => {
    const params = new URLSearchParams(currentSearch);
    return params.get('post');
  }, [currentSearch]);
  const openCommentsParam = useMemo(() => {
    const params = new URLSearchParams(currentSearch);
    const val = params.get('openComments');
    return val === '1' || val === 'true';
  }, [currentSearch]);
  const [sharedPost, setSharedPost] = useState<VibeItem | null>(null);
  const [sharedPostLoading, setSharedPostLoading] = useState(false);

  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);
  const initialFeedConsumedUidRef = useRef<string | null>(null);

  useEffect(() => {
    if (!firebaseUser?.uid || sharedPostId) return;
    const isDefaultQuery = !hashtagFilter;
    if (
      isDefaultQuery &&
      isInitialWorkspaceReady &&
      !feedError &&
      initialFeedConsumedUidRef.current !== firebaseUser.uid
    ) {
      initialFeedConsumedUidRef.current = firebaseUser.uid;
      return;
    }
    initialFeedConsumedUidRef.current = firebaseUser.uid;
    void loadHomeFeed({
      scope,
      mood: moodFilter,
      hashtag: hashtagFilter,
      sort,
    });
  }, [
    feedError,
    firebaseUser?.uid,
    hashtagFilter,
    isInitialWorkspaceReady,
    loadHomeFeed,
    moodFilter,
    scope,
    sharedPostId,
    sort,
  ]);

  useEffect(() => {
    if (!sharedPostId || !firebaseUser?.uid) {
      setSharedPost(null);
      return;
    }
    let cancelled = false;
    setSharedPostLoading(true);
    void fetchSharedPost(sharedPostId)
      .then((found) => {
        if (!cancelled) setSharedPost(found);
      })
      .finally(() => {
        if (!cancelled) setSharedPostLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchSharedPost, firebaseUser?.uid, sharedPostId]);

  useEffect(() => {
    if (!firebaseUser?.uid || sharedPostId) return;
    let active = true;
    void fetchExploreFeed()
      .then((res) => {
        if (!active) return;
        setSuggestedRawClips(res.clips);
        setSuggestedRawCreators(res.creators);
      })
      .catch(() => {
        // Non-fatal suggestion fetch
      });
    return () => {
      active = false;
    };
  }, [fetchExploreFeed, firebaseUser?.uid, sharedPostId]);

  const watchProfile = useMemo(
    () => getWatchProfile(firebaseUser?.uid),
    [firebaseUser?.uid, searchBoostTick]
  );

  useEffect(() => {
    const trimmed = userSearchQuery.trim();
    if (!trimmed) {
      setUserSearchResults([]);
      setUserSearchLoading(false);
      return;
    }
    let cancelled = false;
    setUserSearchLoading(true);
    const timer = window.setTimeout(() => {
      void discoverCreators(trimmed)
        .then((results) => {
          if (!cancelled) {
            setUserSearchResults(results);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setUserSearchResults([]);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setUserSearchLoading(false);
          }
        });
    }, 240);

    const searchHistoryTimer = window.setTimeout(() => {
      if (trimmed.length >= 2) {
        recordSearchInterest(firebaseUser?.uid, trimmed, 1.0);
        setSearchBoostTick((tick) => tick + 1);
      }
    }, 650);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearTimeout(searchHistoryTimer);
    };
  }, [discoverCreators, firebaseUser?.uid, userSearchQuery]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(event.target as Node)
      ) {
        setUserSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  // Online / offline status tracking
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

  // Restore scroll position when returning to Home
  useEffect(() => {
    if (sharedPostId || feedLoading) return;
    try {
      const raw = window.sessionStorage.getItem('vs_home_scroll_y');
      const savedY = raw ? Number(raw) : 0;
      if (savedY > 80) {
        window.requestAnimationFrame(() => window.scrollTo(0, savedY));
      }
    } catch {
      // Ignore sessionStorage errors
    }
    const handleScroll = () => {
      try {
        window.sessionStorage.setItem('vs_home_scroll_y', String(window.scrollY));
      } catch {
        // Ignore sessionStorage errors
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [feedLoading, sharedPostId]);

  const rankedSpaceFeed = useMemo(() => {
    return filterAndRankContent({
      items: feedPosts,
      currentUserId: firebaseUser?.uid,
      preferences: recommendationPreferences,
      followingIds,
      hiddenAuthorIds,
      youthSafeMode,
      fallbackProfileMood: profile?.preferredMood,
      watchedMoodCounts: watchProfile.moodCounts,
      watchedTagCounts: watchProfile.tagCounts,
      watchedCreatorCounts: watchProfile.creatorCounts,
      watchedSearchCounts: watchProfile.searchCounts,
      allowOwnDrafts: false,
      enforceDiversity: true,
    });
  }, [
    feedPosts,
    firebaseUser?.uid,
    followingIds,
    hiddenAuthorIds,
    profile?.preferredMood,
    recommendationPreferences,
    watchProfile.creatorCounts,
    watchProfile.moodCounts,
    watchProfile.searchCounts,
    watchProfile.tagCounts,
    youthSafeMode,
  ]);

  const { isLowPower } = useTheme();

  const visibleFeedPosts = useMemo(() => {
    let base = rankedSpaceFeed.items;
    if (feedMode === 'following') {
      base = base.filter(
        (post) => followingIds.has(post.authorId) || post.authorId === firebaseUser?.uid
      );
    } else if (feedMode === 'latest') {
      base = [...base].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    if (!keywordFilter) return base;
    const tokens = keywordFilter
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (tokens.length === 0) return base;
    return base.filter((post) => {
      const searchable = [
        post.title || '',
        post.content || '',
        post.hashtags.join(' '),
        formatDisplayNameOnly(post.authorName, ''),
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((tok) => searchable.includes(tok));
    });
  }, [feedMode, firebaseUser?.uid, followingIds, keywordFilter, rankedSpaceFeed.items]);

  const keywordSuggestions = useMemo(() => {
    const scoreMap = new Map<string, number>();
    const addTerm = (raw: string, weight: number) => {
      const clean = raw
        .trim()
        .replace(/^#+/, '')
        .replace(/[.,!?;:()"'„”]+$/g, '')
        .toLowerCase();
      if (clean.length < 3 || SEARCH_STOP_WORDS.has(clean)) return;
      scoreMap.set(clean, (scoreMap.get(clean) ?? 0) + weight);
    };

    Object.entries(watchProfile.searchCounts).forEach(([term, weight]) => {
      addTerm(term, Number(weight) * 3 + 2);
    });

    rankedSpaceFeed.items.forEach((post) => {
      const popBoost = Math.min(8, Math.floor((post.likesCount + post.commentsCount) / 3)) + 2;
      post.hashtags.forEach((tag) => addTerm(tag, popBoost * 1.4));
      `${post.title || ''} ${post.content || ''}`
        .split(/\s+/)
        .slice(0, 18)
        .forEach((w) => {
          if (w.length >= 4) addTerm(w, 1.5);
        });
    });

    suggestedRawClips.forEach((clip) => {
      clip.hashtags.forEach((tag) => addTerm(tag, 2));
    });

    const normQuery = userSearchQuery.trim().toLowerCase().replace(/^#+/, '');
    const entries = Array.from(scoreMap.entries())
      .filter(([term]) => (!normQuery ? true : term.includes(normQuery)))
      .sort((a, b) => {
        if (normQuery) {
          const aStarts = a[0].startsWith(normQuery) ? 1 : 0;
          const bStarts = b[0].startsWith(normQuery) ? 1 : 0;
          if (aStarts !== bStarts) return bStarts - aStarts;
        }
        return b[1] - a[1];
      })
      .slice(0, 6)
      .map(([term]) => term);

    return entries;
  }, [rankedSpaceFeed.items, suggestedRawClips, userSearchQuery, watchProfile.searchCounts]);

  const popularOrMatchingPosts = useMemo(() => {
    const normQuery = userSearchQuery.trim().toLowerCase();
    const tokens = normQuery.split(/\s+/).filter(Boolean);
    const candidates = rankedSpaceFeed.items
      .map((post) => {
        const likes = likeOverrides[post.id]?.likesCount ?? post.likesCount;
        const popularity = likes * 2 + post.commentsCount * 3;
        if (tokens.length === 0) {
          return { post, likes, score: popularity };
        }
        const hay = [
          post.title || '',
          post.content || '',
          post.hashtags.join(' '),
          formatDisplayNameOnly(post.authorName, ''),
        ]
          .join(' ')
          .toLowerCase();
        const matchCount = tokens.reduce(
          (acc, tok) => (hay.includes(tok) ? acc + 1 : acc),
          0
        );
        if (matchCount === 0) return null;
        return { post, likes, score: matchCount * 100 + popularity };
      })
      .filter((entry): entry is { post: VibeItem; likes: number; score: number } => Boolean(entry))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
    return candidates;
  }, [likeOverrides, rankedSpaceFeed.items, userSearchQuery]);

  const suggestedReels = useMemo(() => {
    if (suggestedRawClips.length === 0) return [];
    return filterAndRankContent({
      items: suggestedRawClips,
      currentUserId: firebaseUser?.uid,
      preferences: recommendationPreferences,
      followingIds,
      hiddenAuthorIds,
      youthSafeMode,
      fallbackProfileMood: profile?.preferredMood,
      watchedMoodCounts: watchProfile.moodCounts,
      watchedTagCounts: watchProfile.tagCounts,
      watchedCreatorCounts: watchProfile.creatorCounts,
      watchedSearchCounts: watchProfile.searchCounts,
      allowOwnDrafts: false,
      enforceDiversity: true,
    }).items.slice(0, 8);
  }, [
    firebaseUser?.uid,
    followingIds,
    hiddenAuthorIds,
    profile?.preferredMood,
    recommendationPreferences,
    suggestedRawClips,
    watchProfile.creatorCounts,
    watchProfile.moodCounts,
    watchProfile.searchCounts,
    watchProfile.tagCounts,
    youthSafeMode,
  ]);

  const suggestedCreators = useMemo(() => {
    if (suggestedRawCreators.length === 0) return [];
    return filterAndExplainCreators({
      creators: suggestedRawCreators,
      currentUserId: firebaseUser?.uid,
      preferences: recommendationPreferences,
      followingIds,
      hiddenAuthorIds,
      fallbackProfileMood: profile?.preferredMood,
      watchedMoodCounts: watchProfile.moodCounts,
      watchedTagCounts: watchProfile.tagCounts,
      watchedCreatorCounts: watchProfile.creatorCounts,
      watchedSearchCounts: watchProfile.searchCounts,
    })
      .creators.filter((c) => !followingIds.has(c.uid))
      .slice(0, 8);
  }, [
    firebaseUser?.uid,
    followingIds,
    hiddenAuthorIds,
    profile?.preferredMood,
    recommendationPreferences,
    suggestedRawCreators,
    watchProfile.creatorCounts,
    watchProfile.moodCounts,
    watchProfile.searchCounts,
    watchProfile.tagCounts,
  ]);

  const activeSharedItem = useMemo(() => {
    if (!sharedPost) return null;
    const candidate = feedPosts.find((p) => p.id === sharedPost.id) ?? sharedPost;
    const isOwn = Boolean(firebaseUser?.uid && candidate.authorId === firebaseUser.uid);
    if (!isOwn && hiddenAuthorIds.has(candidate.authorId)) return null;
    if (!isOwn && candidate.moderationStatus === 'hidden') return null;
    if (!isOwn && candidate.moderationStatus === 'limited' && youthSafeMode) return null;
    return candidate;
  }, [feedPosts, firebaseUser?.uid, hiddenAuthorIds, sharedPost, youthSafeMode]);

  useEffect(() => {
    const target = loadMoreSentinelRef.current;
    if (!target || !feedHasMore || feedLoadingMore || feedLoading || sharedPostId) {
      return;
    }
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadMoreHomeFeed();
        }
      },
      { rootMargin: '220px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [feedHasMore, feedLoading, feedLoadingMore, loadMoreHomeFeed, sharedPostId]);

  const handleHashtagClick = (tag: string) => {
    const normalized = tag.replace(/^#+/, '').toLowerCase();
    if (!normalized) return;
    navigateToPath(`/hashtag?tag=${encodeURIComponent(normalized)}`);
    scrollWindowToTop();
  };

  const displayedUserSuggestions = useMemo(() => {
    if (userSearchQuery.trim().length > 0) {
      return userSearchResults.slice(0, 4);
    }
    return suggestedCreators.slice(0, 4);
  }, [suggestedCreators, userSearchQuery, userSearchResults]);

  const applyKeywordSearch = (rawTerm: string) => {
    const cleaned = rawTerm.trim();
    if (!cleaned) {
      setKeywordFilter(null);
      setUserSearchOpen(false);
      return;
    }
    setUserSearchQuery(cleaned);
    setKeywordFilter(cleaned);
    setUserSearchOpen(false);
    recordSearchInterest(firebaseUser?.uid, cleaned, 1.4);
    setSearchBoostTick((tick) => tick + 1);
  };

  const handleRefreshHome = async () => {
    setIsPullRefreshing(true);
    try {
      await loadHomeFeed({
        scope,
        mood: moodFilter,
        hashtag: hashtagFilter,
        sort,
      });
    } finally {
      setIsPullRefreshing(false);
      setPullOffset(0);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (window.scrollY <= 4 && !isPullRefreshing && !sharedPostId) {
      pullStartYRef.current = e.touches[0]?.clientY ?? null;
    } else {
      pullStartYRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (pullStartYRef.current === null) return;
    const delta = (e.touches[0]?.clientY ?? 0) - pullStartYRef.current;
    if (delta > 0 && window.scrollY <= 4) {
      setPullOffset(Math.min(72, delta * 0.45));
    }
  };

  const handleTouchEnd = () => {
    if (pullOffset >= 52 && !isPullRefreshing) {
      void handleRefreshHome();
    } else {
      setPullOffset(0);
    }
    pullStartYRef.current = null;
  };

  const renderEmptyState = () => {
    const isFiltered = Boolean(hashtagFilter || keywordFilter);
    if (feedMode === 'following' && !isFiltered) {
      return (
        <EmptyState
          icon={<Sparkles className="w-6 h-6" />}
          title={
            isPl
              ? 'Brak postów od obserwowanych osób'
              : 'No posts from people you follow yet'
          }
          description={
            isPl
              ? 'Obserwuj znajomych i twórców, aby ich wpisy pojawiały się tutaj.'
              : 'Follow friends and creators so their posts appear here.'
          }
          actionLabel={isPl ? 'Przejdź do Dla Ciebie' : 'Go to For You'}
          onAction={() => setFeedMode('for-you')}
        />
      );
    }
    return (
      <EmptyState
        icon={<Sparkles className="w-6 h-6" />}
        title={isFiltered ? t.home.emptyTitleFiltered : t.home.emptyTitleNoItems}
        description={
          isFiltered ? t.home.emptyDescFiltered : t.home.emptyDescNoItems
        }
        actionLabel={
          isFiltered ? t.home.emptyCtaShowAll : t.home.emptyCtaOpenComposer
        }
        onAction={() => {
          if (isFiltered) {
            setHashtagFilter(null);
            setKeywordFilter(null);
            setUserSearchQuery('');
          } else {
            setComposerModalOpen(true);
          }
        }}
        secondaryActionLabel={!isFiltered ? t.home.emptyCtaGoCreate : undefined}
        onSecondaryAction={!isFiltered ? () => navigate('create') : undefined}
      />
    );
  };

  return (
    <div
      className="space-y-4 sm:space-y-5"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull-to-refresh feedback */}
      {(pullOffset > 10 || isPullRefreshing) && (
        <div className="flex items-center justify-center py-1 text-xs text-[var(--vs-accent-ink)] gap-1.5">
          <RefreshCw
            className={`w-3.5 h-3.5 ${isPullRefreshing ? 'animate-spin' : ''}`}
          />
          <span>
            {isPullRefreshing
              ? isPl
                ? 'Odświeżanie feedu...'
                : 'Refreshing feed...'
              : pullOffset >= 52
              ? isPl
                ? 'Puść, aby odświeżyć'
                : 'Release to refresh'
              : isPl
              ? 'Przeciągnij w dół, aby odświeżyć'
              : 'Pull down to refresh'}
          </span>
        </div>
      )}

      {/* Offline status notice */}
      {!isOnline && (
        <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2 text-xs text-amber-700 dark:text-amber-300">
          <span className="inline-flex items-center gap-2 min-w-0">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {isPl
                ? 'Brak połączenia z internetem. Niektóre dane mogą być nieaktualne.'
                : 'You are offline. Some posts may not be up to date.'}
            </span>
          </span>
          <button
            type="button"
            onClick={() => void handleRefreshHome()}
            className="font-semibold hover:underline shrink-0 cursor-pointer"
          >
            {isPl ? 'Ponów' : 'Retry'}
          </button>
        </div>
      )}
      {/* Shared Post Deep-Link Mode */}
      {sharedPostId ? (
        <div className="space-y-4">
          <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-medium text-[var(--vs-ink)]">
              {t.home.sharedPostBannerTitle}
            </span>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={() => navigateToPath('/home')}
            >
              {t.home.sharedPostBackToFeed}
            </Button>
          </Card>

          {sharedPostLoading ? (
            <VibeCardSkeleton />
          ) : activeSharedItem ? (
            <VibeCard
              item={activeSharedItem}
              defaultCommentsOpen={openCommentsParam}
              onOpenClips={() => navigate('clips')}
              onHashtagClick={handleHashtagClick}
            />
          ) : (
            <EmptyState
              icon={<Sparkles className="w-6 h-6" />}
              title={t.home.sharedPostUnavailableTitle}
              description={t.home.sharedPostUnavailableDesc}
              actionLabel={t.home.sharedPostBackToFeed}
              onAction={() => navigateToPath('/home')}
            />
          )}
        </div>
      ) : (
        <>
          {/* Top Profile Avatars & Status Strip */}
          <StoriesStrip />

          {/* Facebook-style Create Post Card */}
          <Card padding="sm" className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate('profile')}
                className="shrink-0 rounded-full cursor-pointer"
                aria-label={t.nav.routes.profile.label}
              >
                <Avatar
                  name={profile?.displayName ?? t.profile.defaultCreatorName}
                  src={profile?.avatarUrl}
                  preset={profile?.avatarPreset}
                  size="sm"
                />
              </button>
              <button
                type="button"
                onClick={() => setComposerModalOpen(true)}
                className="flex-1 min-h-[42px] px-4 rounded-full bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] hover:border-[var(--vs-border-strong)] text-left text-xs sm:text-sm text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink-secondary)] transition-colors cursor-pointer truncate"
              >
                {isPl
                  ? `Co u Ciebie${profile?.displayName ? `, ${profile.displayName.split(' ')[0]}` : ''}?`
                  : `What's on your mind${profile?.displayName ? `, ${profile.displayName.split(' ')[0]}` : ''}?`}
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1 pt-1.5 border-t border-[var(--vs-border)]/70">
              <button
                type="button"
                onClick={() => setComposerModalOpen(true)}
                className="min-h-[38px] px-1.5 rounded-xl hover:bg-[var(--vs-surface-subtle)] flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-medium text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] transition-colors cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">{isPl ? 'Zdjęcie' : 'Photo'}</span>
              </button>
              <button
                type="button"
                onClick={() => setComposerModalOpen(true)}
                className="min-h-[38px] px-1.5 rounded-xl hover:bg-[var(--vs-surface-subtle)] flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-medium text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="truncate">{isPl ? 'Film' : 'Video'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigateToPath('/add-reel')}
                className="min-h-[38px] px-1.5 rounded-xl hover:bg-[var(--vs-surface-subtle)] flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-medium text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] transition-colors cursor-pointer"
              >
                <Film className="w-4 h-4 text-violet-400 shrink-0" />
                <span className="truncate">{isPl ? 'Rolka' : 'Reel'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('create')}
                className="min-h-[38px] px-1.5 rounded-xl hover:bg-[var(--vs-surface-subtle)] flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-medium text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] transition-colors cursor-pointer"
              >
                <BarChart3 className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="truncate">{isPl ? 'Ankieta' : 'Poll'}</span>
              </button>
            </div>
          </Card>

          {/* Feed Mode Switcher: Dla Ciebie / Obserwowani / Najnowsze */}
          <div
            role="tablist"
            aria-label={isPl ? 'Tryb wyświetlania feedu' : 'Feed sort mode'}
            className="flex items-center gap-2 border-b border-[var(--vs-border)]"
          >
            {(
              [
                { id: 'for-you', label: isPl ? 'Dla Ciebie' : 'For You' },
                { id: 'following', label: isPl ? 'Obserwowani' : 'Following' },
                { id: 'latest', label: isPl ? 'Najnowsze' : 'Latest' },
              ] as const
            ).map((tab) => {
              const active = feedMode === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setFeedMode(tab.id)}
                  className={`relative px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-[var(--vs-ink)]'
                      : 'text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink-secondary)]'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-full bg-[var(--vs-accent)]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Compact Post, Keyword & User Search + Quick Create Bar */}
          <div ref={searchBoxRef} className="relative flex items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyKeywordSearch(userSearchQuery);
              }}
              className="relative flex-1 flex items-center"
            >
              <Search
                className="w-4 h-4 text-[var(--vs-ink-muted)] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={userSearchQuery}
                onFocus={() => setUserSearchOpen(true)}
                onChange={(e) => {
                  const val = e.target.value;
                  setUserSearchQuery(val);
                  if (!val.trim() && keywordFilter) {
                    setKeywordFilter(null);
                  }
                  setUserSearchOpen(true);
                }}
                aria-label={t.home.userSearchAria}
                placeholder={searchCopy.placeholder}
                className="w-full min-h-[44px] pl-9 pr-9 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]/80 text-xs sm:text-sm text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)] focus:ring-2 focus:ring-[var(--vs-accent)]/15 transition-colors"
              />
              {(userSearchQuery || keywordFilter) && (
                <button
                  type="button"
                  aria-label={t.common.clear}
                  onClick={() => {
                    setUserSearchQuery('');
                    setUserSearchResults([]);
                    setKeywordFilter(null);
                    setUserSearchOpen(false);
                  }}
                  className="absolute right-2 w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            <IconButton
              label={t.home.quickComposerPrompt}
              variant="secondary"
              size="sm"
              onClick={() => setComposerModalOpen(true)}
              className="min-h-[44px] min-w-[44px] shrink-0"
            >
              <Plus className="w-4 h-4" />
            </IconButton>

            {userSearchOpen && (
              <div
                role="listbox"
                aria-label={t.home.userSearchAria}
                style={{ boxShadow: 'var(--vs-shadow-popover)' }}
                className="vs-dropdown-in absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-2xl border border-[var(--vs-border-strong)] bg-[var(--vs-surface)] overflow-hidden max-h-[430px] overflow-y-auto divide-y divide-[var(--vs-border)]/70"
              >
                {userSearchQuery.trim().length >= 2 && (
                  <button
                    type="button"
                    onClick={() => applyKeywordSearch(userSearchQuery)}
                    className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-xs sm:text-sm font-semibold text-[var(--vs-accent-ink)] bg-[var(--vs-accent-soft)]/50 hover:bg-[var(--vs-accent-soft)] transition-colors cursor-pointer"
                  >
                    <Search className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {searchCopy.searchFeedAction} „{userSearchQuery.trim()}”
                    </span>
                  </button>
                )}

                {keywordSuggestions.length > 0 && (
                  <div className="px-3.5 py-2.5 space-y-2">
                    <p className="text-[11px] font-semibold text-[var(--vs-ink-muted)]">
                      {searchCopy.keywordsSection}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {keywordSuggestions.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => applyKeywordSearch(term)}
                          className="min-h-[34px] px-2.5 py-1 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] hover:border-[var(--vs-accent)] hover:bg-[var(--vs-accent-soft)] text-xs font-medium text-[var(--vs-ink)] transition-colors cursor-pointer"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {popularOrMatchingPosts.length > 0 && (
                  <div className="py-1.5">
                    <p className="px-3.5 pt-1 pb-1.5 text-[11px] font-semibold text-[var(--vs-ink-muted)]">
                      {searchCopy.postsSection}
                    </p>
                    <div className="divide-y divide-[var(--vs-border)]/50">
                      {popularOrMatchingPosts.map(({ post, likes }) => {
                        const snippet =
                          post.title?.trim() ||
                          post.content.trim() ||
                          post.hashtags.map((h) => `#${h}`).join(' ');
                        return (
                          <button
                            key={post.id}
                            type="button"
                            onClick={() => {
                              setUserSearchOpen(false);
                              recordSearchInterest(
                                firebaseUser?.uid,
                                post.title || post.hashtags[0] || post.authorName,
                                1.2
                              );
                              setSearchBoostTick((tick) => tick + 1);
                              navigateToPath(`/home?post=${encodeURIComponent(post.id)}`);
                            }}
                            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-xs sm:text-sm font-medium text-[var(--vs-ink)] truncate">
                                {snippet}
                              </p>
                              <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                                {formatDisplayNameOnly(
                                  post.authorName,
                                  t.profile.defaultCreatorName
                                )}
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono-tabular text-[var(--vs-ink-secondary)] shrink-0">
                              <Heart className="w-3 h-3 text-rose-500" />
                              <span>{likes}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(userSearchLoading || displayedUserSuggestions.length > 0) && (
                  <div className="py-1.5">
                    <p className="px-3.5 pt-1 pb-1 text-[11px] font-semibold text-[var(--vs-ink-muted)]">
                      {searchCopy.usersSection}
                    </p>
                    {userSearchLoading ? (
                      <div className="p-3 space-y-2.5">
                        {[0, 1].map((idx) => (
                          <div key={idx} className="flex items-center gap-2.5">
                            <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                            <div className="space-y-1.5 flex-1">
                              <Skeleton className="h-3 w-32" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="divide-y divide-[var(--vs-border)]/50">
                        {displayedUserSuggestions.map((creator) => (
                          <button
                            key={creator.uid}
                            type="button"
                            role="option"
                            aria-selected="false"
                            onClick={() => {
                              recordSearchInterest(firebaseUser?.uid, creator.handle, 1.5);
                              setSearchBoostTick((tick) => tick + 1);
                              setUserSearchOpen(false);
                              navigateToPath(
                                creator.uid === firebaseUser?.uid
                                  ? '/profile'
                                  : `/profile?uid=${encodeURIComponent(creator.uid)}`
                              );
                            }}
                            className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer"
                          >
                            <Avatar
                              name={creator.displayName}
                              src={creator.avatarUrl}
                              preset={creator.avatarPreset}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs sm:text-sm font-semibold text-[var(--vs-ink)] truncate">
                                {formatDisplayNameOnly(
                                  creator.displayName,
                                  t.profile.defaultCreatorName
                                )}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {!userSearchLoading &&
                  userSearchQuery.trim().length > 0 &&
                  keywordSuggestions.length === 0 &&
                  popularOrMatchingPosts.length === 0 &&
                  displayedUserSuggestions.length === 0 && (
                    <p className="px-4 py-3 text-xs text-[var(--vs-ink-muted)]">
                      {searchCopy.noMatches}
                    </p>
                  )}
              </div>
            )}
          </div>

          {keywordFilter && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[var(--vs-accent-soft)] border border-[var(--vs-accent)]/25 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--vs-accent-ink)] truncate">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {searchCopy.activeKeywordPrefix} „{keywordFilter}”
                </span>
              </span>
              <button
                type="button"
                aria-label={searchCopy.clearKeywordAria}
                onClick={() => {
                  setKeywordFilter(null);
                  setUserSearchQuery('');
                }}
                className="p-1 rounded-lg text-[var(--vs-accent-ink)] hover:bg-[var(--vs-accent)]/15 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {hashtagFilter && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[var(--vs-accent-soft)] border border-[var(--vs-accent)]/25 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--vs-accent-ink)]">
                <Hash className="w-3.5 h-3.5" />
                {format(t.home.activeHashtagLabel, { tag: hashtagFilter })}
              </span>
              <button
                type="button"
                aria-label={t.home.clearHashtagAria}
                onClick={() => setHashtagFilter(null)}
                className="p-1 rounded-lg text-[var(--vs-accent-ink)] hover:bg-[var(--vs-accent)]/15 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Main Home Stream */}
          {isLoading || feedLoading ? (
            <div className="space-y-4" aria-label={t.home.loadingStreamAria}>
              <VibeCardSkeleton />
              <VibeCardSkeleton />
              <VibeCardSkeleton />
            </div>
          ) : feedError ? (
            <ErrorState
              message={feedError}
              onRetry={() =>
                void loadHomeFeed({
                  scope,
                  mood: moodFilter,
                  hashtag: hashtagFilter,
                  sort,
                })
              }
              isRetrying={feedLoading}
            />
          ) : visibleFeedPosts.length === 0 ? (
            renderEmptyState()
          ) : (
            <div className="divide-y divide-[var(--vs-border)]/70 sm:divide-y-0 sm:space-y-5">
              {visibleFeedPosts.map((item, idx) => {
                const insertAfterIndex = Math.min(1, visibleFeedPosts.length - 1);
                const showRecShelvesHere =
                  idx === insertAfterIndex &&
                  (suggestedReels.length > 0 || suggestedCreators.length > 0);

                return (
                  <React.Fragment key={item.id}>
                    <VibeCard
                      item={item}
                      variant="stream"
                      onOpenClips={() => navigate('clips')}
                      onHashtagClick={handleHashtagClick}
                    />

                    {showRecShelvesHere && (
                      <section className="py-4 space-y-5">
                        {suggestedReels.length > 0 && (
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <h2 className="font-display text-sm sm:text-base font-bold text-[var(--vs-ink)]">
                                {t.explore.recommendedClipsTitle}
                              </h2>
                              <button
                                type="button"
                                onClick={() => navigate('clips')}
                                className="text-xs font-semibold text-[var(--vs-accent-ink)] hover:underline cursor-pointer"
                              >
                                {t.home.storiesSeeAll}
                              </button>
                            </div>
                            <div className="-mx-3.5 sm:mx-0 px-3.5 sm:px-0 flex gap-2.5 overflow-x-auto pb-1 snap-x snap-mandatory">
                              {suggestedReels.map((clip) => {
                                const mediaSrc =
                                  clip.posterUrl || clip.mediaPreviewUrl || clip.videoUrl;
                                return (
                                  <button
                                    key={clip.id}
                                    type="button"
                                    onClick={() =>
                                      navigateToPath(`/clips?id=${encodeURIComponent(clip.id)}`)
                                    }
                                    className="snap-start shrink-0 w-[132px] sm:w-[150px] aspect-[9/16] relative rounded-2xl overflow-hidden bg-[#080C17] border border-[var(--vs-border)] text-left group cursor-pointer"
                                  >
                                    {mediaSrc ? (
                                      isVideoMediaUrl(mediaSrc) ? (
                                        <video
                                          src={mediaSrc}
                                          muted
                                          playsInline
                                          preload={isLowPower ? 'none' : 'metadata'}
                                          className="w-full h-full object-cover"
                                        />
                                      ) : (
                                        <img
                                          src={mediaSrc}
                                          alt={clip.title || clip.content}
                                          loading="lazy"
                                          referrerPolicy="no-referrer"
                                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                        />
                                      )
                                    ) : (
                                      <div className="w-full h-full p-3 flex items-end bg-gradient-to-br from-[#6D4AFF]/35 via-[#151D33] to-[#080C17]">
                                        <p className="text-[11px] text-white line-clamp-3">
                                          {clip.title || clip.content}
                                        </p>
                                      </div>
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 p-2.5 flex flex-col justify-between">
                                      <span className="self-end w-6 h-6 rounded-full bg-black/45 text-white inline-flex items-center justify-center">
                                        <Play className="w-3 h-3 ml-0.5" />
                                      </span>
                                      <div className="space-y-0.5 min-w-0">
                                        <p className="text-[11px] font-semibold text-white truncate">
                                          {formatDisplayNameOnly(
                                            clip.authorName,
                                            t.profile.defaultCreatorName
                                          )}
                                        </p>
                                        <p className="inline-flex items-center gap-1 text-[10px] text-white/80 tabular-nums">
                                          <Heart
                                            className="w-2.5 h-2.5"
                                            fill={
                                              (likeOverrides[clip.id]?.likedByMe ?? clip.likedByMe)
                                                ? 'currentColor'
                                                : 'none'
                                            }
                                          />
                                          <span>{likeOverrides[clip.id]?.likesCount ?? clip.likesCount}</span>
                                        </p>
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {suggestedCreators.length > 0 && (
                          <div className="space-y-2.5">
                            <h2 className="font-display text-sm sm:text-base font-bold text-[var(--vs-ink)]">
                              {t.explore.recommendedCreatorsTitle}
                            </h2>
                            <div className="-mx-3.5 sm:mx-0 px-3.5 sm:px-0 flex gap-2.5 overflow-x-auto pb-1 snap-x snap-mandatory">
                              {suggestedCreators.map((creator) => {
                                const isFollowing = followingIds.has(creator.uid);
                                const isRequested = pendingFollowIds.has(creator.uid);
                                const isBusy = followBusyUid === creator.uid;
                                return (
                                  <div
                                    key={creator.uid}
                                    className="snap-start shrink-0 w-[156px] p-3 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] flex flex-col items-center text-center gap-2"
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        navigateToPath(
                                          `/profile?uid=${encodeURIComponent(creator.uid)}`
                                        )
                                      }
                                      className="flex flex-col items-center gap-1.5 min-w-0 w-full cursor-pointer group"
                                    >
                                      <Avatar
                                        name={creator.displayName}
                                        src={creator.avatarUrl}
                                        preset={creator.avatarPreset}
                                        size="md"
                                      />
                                      <p className="text-xs font-semibold text-[var(--vs-ink)] truncate w-full group-hover:underline">
                                        {formatDisplayNameOnly(
                                          creator.displayName,
                                          t.profile.defaultCreatorName
                                        )}
                                      </p>
                                    </button>
                                    <Button
                                      size="sm"
                                      variant={
                                        isFollowing
                                          ? 'secondary'
                                          : isRequested
                                          ? 'ghost'
                                          : 'primary'
                                      }
                                      disabled={isBusy}
                                      className="w-full"
                                      leftIcon={
                                        isFollowing ? (
                                          <UserCheck className="w-3 h-3" />
                                        ) : (
                                          <UserPlus className="w-3 h-3" />
                                        )
                                      }
                                      onClick={() => {
                                        setFollowBusyUid(creator.uid);
                                        void toggleFollow(
                                          creator.uid,
                                          creator.handle
                                        ).finally(() => setFollowBusyUid(null));
                                      }}
                                    >
                                      {isFollowing
                                        ? t.vibeCard.followingAction
                                        : isRequested
                                        ? t.vibeCard.followRequestedAction
                                        : t.vibeCard.followAction}
                                    </Button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </section>
                    )}
                  </React.Fragment>
                );
              })}

              <div ref={loadMoreSentinelRef} className="pt-2 flex flex-col items-center gap-3">
                {feedHasMore ? (
                  <Button
                    variant="secondary"
                    isLoading={feedLoadingMore}
                    onClick={() => void loadMoreHomeFeed()}
                  >
                    {feedLoadingMore ? t.home.loadingMore : t.home.loadMoreBtn}
                  </Button>
                ) : (
                  <p className="text-xs text-[var(--vs-ink-muted)] py-2">
                    {t.home.endOfFeed}
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
