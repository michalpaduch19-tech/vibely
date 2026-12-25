import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Hash,
  Settings,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { filterAndExplainCreators } from '../../services/recommendations/recommendationEngine';
import { getWatchProfile } from '../../services/recommendations/watchHistory';
import { TrendingTagItem, UserProfile } from '../../types/vibe';
import { Avatar } from '../ui/Avatar';
import { Skeleton } from '../ui/FeedbackStates';

export function RightContextRail() {
  const {
    firebaseUser,
    profile,
    followingIds,
    pendingFollowIds,
    hiddenAuthorIds,
    recommendationPreferences,
    fetchExploreFeed,
    toggleFollow,
  } = useWorkspace();
  const { navigate, navigateToPath } = useRouter();
  const { t, format } = useLanguage();

  const [creators, setCreators] = useState<UserProfile[]>([]);
  const [trendingTags, setTrendingTags] = useState<TrendingTagItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseUser?.uid) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    void fetchExploreFeed()
      .then((res) => {
        if (!active) return;
        setCreators(res.creators);
        setTrendingTags(res.trendingTags);
      })
      .catch(() => {
        // Keep empty gracefully when offline or unavailable
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchExploreFeed, firebaseUser?.uid]);

  const watchProfile = useMemo(
    () => getWatchProfile(firebaseUser?.uid),
    [firebaseUser?.uid]
  );

  const suggestedCreators = useMemo(() => {
    const ranked = filterAndExplainCreators({
      creators,
      currentUserId: firebaseUser?.uid,
      preferences: recommendationPreferences,
      followingIds,
      hiddenAuthorIds,
      fallbackProfileMood: profile?.preferredMood,
      watchedMoodCounts: watchProfile.moodCounts,
      watchedTagCounts: watchProfile.tagCounts,
      watchedCreatorCounts: watchProfile.creatorCounts,
    });
    return ranked.creators.slice(0, 5);
  }, [
    creators,
    firebaseUser?.uid,
    followingIds,
    hiddenAuthorIds,
    profile?.preferredMood,
    recommendationPreferences,
    watchProfile.creatorCounts,
    watchProfile.moodCounts,
    watchProfile.tagCounts,
  ]);

  const visibleTags = useMemo(() => trendingTags.slice(0, 6), [trendingTags]);

  const handleFollow = async (creator: UserProfile) => {
    setBusyUid(creator.uid);
    try {
      await toggleFollow(creator.uid, creator.handle);
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <aside
      aria-label={t.rail.ariaLabel}
      className="hidden xl:flex flex-col w-[308px] shrink-0 py-6 pr-6 pl-2 gap-6"
    >
      {/* Current User Row */}
      {profile && (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('profile')}
            className="flex items-center gap-3 min-w-0 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] rounded-xl"
          >
            <Avatar
              name={profile.displayName}
              src={profile.avatarUrl}
              preset={profile.avatarPreset}
              size="md"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--vs-ink)] truncate group-hover:underline">
                {profile.displayName}
              </p>
              <p className="text-xs text-[var(--vs-ink-muted)] truncate">
                @{profile.handle}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigateToPath('/creator')}
            className="text-xs font-semibold text-[var(--vs-accent-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.creator.navLabel}
          </button>
        </div>
      )}

      {/* Suggested Accounts */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--vs-ink-muted)]">
            {t.rail.suggestedCreatorsTitle}
          </h2>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="flex items-center gap-3">
                <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-2.5 w-16" />
                </div>
              </div>
            ))}
          </div>
        ) : suggestedCreators.length === 0 ? (
          <p className="text-xs text-[var(--vs-ink-muted)] leading-relaxed">
            {t.rail.suggestedCreatorsEmpty}
          </p>
        ) : (
          <div className="space-y-2.5">
            {suggestedCreators.map((creator) => {
              const isFollowing = followingIds.has(creator.uid);
              const isRequested = pendingFollowIds.has(creator.uid);
              const isBusy = busyUid === creator.uid;
              return (
                <div
                  key={creator.uid}
                  className="flex items-center justify-between gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() =>
                      navigateToPath(`/profile?uid=${encodeURIComponent(creator.uid)}`)
                    }
                    className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer"
                  >
                    <Avatar
                      name={creator.displayName}
                      src={creator.avatarUrl}
                      preset={creator.avatarPreset}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--vs-ink)] truncate group-hover:underline">
                        {creator.displayName}
                      </p>
                      <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                        @{creator.handle}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleFollow(creator)}
                    className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isFollowing
                        ? 'text-[var(--vs-mint)]'
                        : isRequested
                        ? 'text-[var(--vs-ink-muted)]'
                        : 'text-[var(--vs-accent-ink)] hover:underline'
                    }`}
                  >
                    {isFollowing ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{t.profile.followingBtn}</span>
                      </>
                    ) : isRequested ? (
                      <span>{t.profile.requestedBtn}</span>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{t.profile.followBtn}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Trending Hashtags from Real Public Posts */}
      {visibleTags.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-[var(--vs-border)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--vs-ink-muted)]">
              {t.rail.trendingTagsTitle}
            </h2>
          </div>

          <div className="space-y-1.5">
            {visibleTags.map((tagItem) => (
              <button
                key={tagItem.tag}
                type="button"
                onClick={() =>
                  navigateToPath(`/hashtag?tag=${encodeURIComponent(tagItem.tag)}`)
                }
                className="w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vs-ink)] truncate">
                  <Hash className="w-3.5 h-3.5 text-[var(--vs-accent-ink)] shrink-0" />
                  <span>{tagItem.tag}</span>
                </span>
                <span className="text-[11px] text-[var(--vs-ink-muted)] font-mono-tabular shrink-0">
                  {format(t.rail.trendingPostsCount, { count: tagItem.count })}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Subtle Footer Links */}
      <footer className="pt-4 border-t border-[var(--vs-border)] space-y-2.5 text-[11px] text-[var(--vs-ink-muted)]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <button
            type="button"
            onClick={() => navigateToPath('/creator')}
            className="inline-flex items-center gap-1 hover:text-[var(--vs-ink)] cursor-pointer"
          >
            <BarChart3 className="w-3 h-3" />
            <span>{t.creator.navLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => navigateToPath('/settings')}
            className="inline-flex items-center gap-1 hover:text-[var(--vs-ink)] cursor-pointer"
          >
            <Settings className="w-3 h-3" />
            <span>{t.settings.pageTitle}</span>
          </button>
          <button
            type="button"
            onClick={() => navigateToPath('/safety')}
            className="inline-flex items-center gap-1 hover:text-[var(--vs-ink)] cursor-pointer"
          >
            <ShieldCheck className="w-3 h-3" />
            <span>{t.safety.navLabel}</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => navigateToPath('/info')}
          className="block hover:text-[var(--vs-ink)] cursor-pointer"
        >
          Vibely · {t.infoCenter.navLabel}
        </button>
      </footer>
    </aside>
  );
}
