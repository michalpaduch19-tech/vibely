import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { fetchStatusStripAccounts } from '../../services/repositories/firebaseRepository';
import { normalizeTopicToken } from '../../services/recommendations/recommendationEngine';
import {
  getWatchProfile,
  recordMomentWatch,
} from '../../services/recommendations/watchHistory';
import { UserProfile, VibeMoment } from '../../types/vibe';
import { formatDisplayNameOnly } from '../../utils/formatters';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/FeedbackStates';
import { Modal } from '../ui/Modal';
import { ReportModal } from '../vibe/ReportModal';
import { MomentComposerModal } from './MomentComposerModal';
import { MomentViewerModal } from './MomentViewerModal';

export function StoriesStrip() {
  const { t, format } = useLanguage();
  const { navigateToPath } = useRouter();
  const {
    firebaseUser,
    profile,
    moments,
    momentsLoading,
    isInitialWorkspaceReady,
    loadMoments,
    deleteMoment,
    blockUser,
    followingIds,
    hiddenAuthorIds,
    youthSafeMode,
  } = useWorkspace();

  const [composerOpen, setComposerOpen] = useState(false);
  const [activeMomentId, setActiveMomentId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<VibeMoment | null>(null);
  const [blockTarget, setBlockTarget] = useState<VibeMoment | null>(null);
  const [isBlocking, setIsBlocking] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VibeMoment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const viewedStorageKey = `vs_viewed_moments_${firebaseUser?.uid ?? 'anon'}`;
  const [viewedMomentIds, setViewedMomentIds] = useState<Set<string>>(() => {
    try {
      const raw =
        typeof window !== 'undefined' ? window.localStorage.getItem(viewedStorageKey) : null;
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []);
    } catch {
      return new Set();
    }
  });
  const [stripAccounts, setStripAccounts] = useState<{
    followedProfiles: UserProfile[];
    candidateProfiles: UserProfile[];
  }>({ followedProfiles: [], candidateProfiles: [] });

  useEffect(() => {
    try {
      const raw =
        typeof window !== 'undefined' ? window.localStorage.getItem(viewedStorageKey) : null;
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      setViewedMomentIds(
        new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [])
      );
    } catch {
      setViewedMomentIds(new Set());
    }
  }, [viewedStorageKey]);

  const markMomentViewed = (momentId: string) => {
    setViewedMomentIds((prev) => {
      if (prev.has(momentId)) return prev;
      const next = new Set(prev);
      next.add(momentId);
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(
            viewedStorageKey,
            JSON.stringify(Array.from(next).slice(-200))
          );
        }
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (
      firebaseUser?.uid &&
      !isInitialWorkspaceReady &&
      moments.length === 0 &&
      !momentsLoading
    ) {
      void loadMoments();
    }
  }, [firebaseUser?.uid, isInitialWorkspaceReady, loadMoments, moments.length, momentsLoading]);

  const followingKey = useMemo(
    () => Array.from(followingIds).sort().join(','),
    [followingIds]
  );
  const hiddenKey = useMemo(
    () => Array.from(hiddenAuthorIds).sort().join(','),
    [hiddenAuthorIds]
  );

  useEffect(() => {
    let active = true;
    if (!firebaseUser?.uid) {
      setStripAccounts({ followedProfiles: [], candidateProfiles: [] });
      return;
    }

    void fetchStatusStripAccounts({
      viewerUid: firebaseUser.uid,
      followingIds,
      hiddenAuthorIds,
    }).then((result) => {
      if (active) {
        setStripAccounts(result);
      }
    });

    return () => {
      active = false;
    };
  }, [firebaseUser?.uid, followingKey, hiddenKey, followingIds, hiddenAuthorIds]);

  const activeMoments = useMemo(() => {
    const nowMs = Date.now();
    return moments.filter((m) => {
      if (hiddenAuthorIds.has(m.authorId)) return false;
      if (m.moderationStatus === 'hidden') return false;
      if (youthSafeMode && m.moderationStatus === 'limited' && m.authorId !== profile?.uid) {
        return false;
      }
      if (m.expiresAt) {
        const expMs = new Date(m.expiresAt).getTime();
        if (!Number.isNaN(expMs) && expMs <= nowMs) return false;
      }
      return true;
    });
  }, [hiddenAuthorIds, moments, profile?.uid, youthSafeMode]);

  const ownMoments = useMemo(
    () =>
      activeMoments
        .filter((m) => m.authorId === profile?.uid)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [activeMoments, profile?.uid]
  );

  // Active status tiles per creator, ranked by watch history & following
  const otherStoryAuthors = useMemo(() => {
    const watchProfile = getWatchProfile(firebaseUser?.uid);
    const byAuthor = new Map<string, VibeMoment>();
    for (const m of activeMoments) {
      if (m.authorId === profile?.uid) continue;
      if (!byAuthor.has(m.authorId)) {
        byAuthor.set(m.authorId, m);
      }
    }

    const scoreMomentAuthor = (m: VibeMoment): number => {
      let score = followingIds.has(m.authorId) ? 3.5 : 0;
      score += Math.min(3.0, (watchProfile.creatorCounts[m.authorId] ?? 0) * 0.7);
      score += Math.min(2.2, (watchProfile.moodCounts[m.mood] ?? 0) * 0.55);
      const inlineTags = m.text?.match(/#[\p{L}\p{N}_]{1,32}/gu) ?? [];
      for (const raw of inlineTags) {
        const clean = normalizeTopicToken(raw);
        if (clean) {
          score += Math.min(1.5, (watchProfile.tagCounts[clean] ?? 0) * 0.5);
        }
      }
      const ageHours = Math.max(
        0,
        (Date.now() - new Date(m.createdAt).getTime()) / 3_600_000
      );
      score += Math.max(0, 2.0 * Math.exp(-ageHours / 24));
      return score;
    };

    return Array.from(byAuthor.values()).sort((a, b) => {
      const aSeen = viewedMomentIds.has(a.id) ? 1 : 0;
      const bSeen = viewedMomentIds.has(b.id) ? 1 : 0;
      if (aSeen !== bSeen) return aSeen - bSeen;
      const diff = scoreMomentAuthor(b) - scoreMomentAuthor(a);
      if (Math.abs(diff) > 0.05) return diff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [activeMoments, firebaseUser?.uid, followingIds, profile?.uid, viewedMomentIds]);

  const activeStoryAuthorIds = useMemo(
    () => new Set(otherStoryAuthors.map((s) => s.authorId)),
    [otherStoryAuthors]
  );

  // Followed accounts without an active status (tapping opens their profile)
  const followedWithoutStatus = useMemo(() => {
    const watchProfile = getWatchProfile(firebaseUser?.uid);
    return stripAccounts.followedProfiles
      .filter((u) => !activeStoryAuthorIds.has(u.uid))
      .sort((a, b) => {
        const scoreA =
          (watchProfile.creatorCounts[a.uid] ?? 0) * 2 +
          (a.postsCount ?? 0) * 0.2;
        const scoreB =
          (watchProfile.creatorCounts[b.uid] ?? 0) * 2 +
          (b.postsCount ?? 0) * 0.2;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [activeStoryAuthorIds, firebaseUser?.uid, stripAccounts.followedProfiles]);

  // 5 suggested accounts (not followed, not already shown in active statuses)
  const suggestedAccounts = useMemo(() => {
    const watchProfile = getWatchProfile(firebaseUser?.uid);
    const seen = new Set<string>([
      ...(profile?.uid ? [profile.uid] : []),
      ...Array.from(activeStoryAuthorIds),
      ...Array.from(followingIds),
    ]);

    return stripAccounts.candidateProfiles
      .filter((u) => !seen.has(u.uid) && !hiddenAuthorIds.has(u.uid))
      .sort((a, b) => {
        const scoreProfile = (u: UserProfile) => {
          let score = Math.min(4, (watchProfile.creatorCounts[u.uid] ?? 0) * 1.1);
          score += Math.min(2.5, (watchProfile.moodCounts[u.preferredMood] ?? 0) * 0.7);
          score += Math.min(2.0, (u.followersCount ?? 0) * 0.08);
          if (u.avatarUrl) score += 0.8;
          if (u.bio?.trim()) score += 0.4;
          return score;
        };
        return scoreProfile(b) - scoreProfile(a);
      })
      .slice(0, 5);
  }, [
    activeStoryAuthorIds,
    firebaseUser?.uid,
    followingIds,
    hiddenAuthorIds,
    profile?.uid,
    stripAccounts.candidateProfiles,
  ]);

  const handleConfirmBlock = async () => {
    if (!blockTarget) return;
    setIsBlocking(true);
    try {
      await blockUser(
        blockTarget.authorId,
        blockTarget.authorName,
        blockTarget.authorHandle
      );
      if (activeMomentId === blockTarget.id) {
        setActiveMomentId(null);
      }
      setBlockTarget(null);
    } finally {
      setIsBlocking(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteMoment(deleteTarget);
      if (activeMomentId === deleteTarget.id) {
        setActiveMomentId(null);
      }
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const hasOwnStatus = ownMoments.length > 0;

  return (
    <>
      <section
        aria-label={t.home.storiesAria}
        className="py-1"
      >
        <div className="flex items-start gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory touch-pan-x pb-0.5">
          {/* First Tile: Own Status */}
          <div className="relative flex flex-col items-center gap-1.5 shrink-0 w-[86px] snap-start">
            <button
              type="button"
              onClick={() => {
                if (hasOwnStatus) {
                  setActiveMomentId(ownMoments[0].id);
                } else {
                  setComposerOpen(true);
                }
              }}
              aria-label={hasOwnStatus ? t.home.storiesMyStatus : t.home.storiesAddLabel}
              className="flex flex-col items-center gap-1.5 w-full group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] rounded-xl"
            >
              <span className="relative inline-flex">
                {hasOwnStatus ? (
                  <Avatar
                    name={profile?.displayName ?? t.profile.defaultCreatorName}
                    src={profile?.avatarUrl}
                    preset={profile?.avatarPreset}
                    ring="status"
                    size="lg"
                    className="!w-[72px] !h-[72px] !text-lg"
                  />
                ) : (
                  <span className="inline-flex p-[2.5px] rounded-full border border-dashed border-[var(--vs-border-strong)] group-hover:border-emerald-500 transition-colors">
                    <span className="p-[2px] rounded-full bg-[var(--vs-bg)]">
                      <Avatar
                        name={profile?.displayName ?? t.profile.defaultCreatorName}
                        src={profile?.avatarUrl}
                        preset={profile?.avatarPreset}
                        size="lg"
                        className="!w-[72px] !h-[72px] !text-lg"
                      />
                    </span>
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium text-[var(--vs-ink-secondary)] group-hover:text-[var(--vs-ink)] truncate max-w-full text-center leading-tight">
                {hasOwnStatus ? t.home.storiesMyStatus : t.home.storiesAddLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setComposerOpen(true);
              }}
              aria-label={t.home.storiesAddStatusBadge}
              title={t.home.storiesAddStatusBadge}
              className="absolute top-[56px] right-0.5 w-6 h-6 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center ring-2 ring-[var(--vs-bg)] shadow-sm transition-transform duration-150 hover:scale-105 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.7} />
            </button>
          </div>

          {/* Loading Skeletons */}
          {momentsLoading && otherStoryAuthors.length === 0 && followedWithoutStatus.length === 0 && (
            <>
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="flex flex-col items-center gap-1.5 shrink-0 w-[86px]"
                >
                  <Skeleton className="w-[78px] h-[78px] rounded-full" />
                  <Skeleton className="h-2.5 w-12 rounded" />
                </div>
              ))}
            </>
          )}

          {/* Other Creators' Active Statuses */}
          {otherStoryAuthors.map((story) => {
            const isViewed = viewedMomentIds.has(story.id);
            return (
              <button
                key={story.id}
                type="button"
                onClick={() => {
                  recordMomentWatch(firebaseUser?.uid, story);
                  markMomentViewed(story.id);
                  setActiveMomentId(story.id);
                }}
                aria-label={story.authorName}
                className="flex flex-col items-center gap-1.5 shrink-0 w-[86px] snap-start group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] rounded-xl"
              >
                <span className="transition-transform duration-150 group-hover:scale-[1.03]">
                  {isViewed ? (
                    <span className="inline-flex p-[2.5px] rounded-full border-2 border-[var(--vs-border-strong)] opacity-80">
                      <span className="p-[1.5px] rounded-full bg-[var(--vs-bg)]">
                        <Avatar
                          name={story.authorName}
                          src={story.authorAvatarUrl}
                          preset={story.authorAvatarPreset}
                          size="lg"
                          className="!w-[68px] !h-[68px] !text-lg"
                        />
                      </span>
                    </span>
                  ) : (
                    <Avatar
                      name={story.authorName}
                      src={story.authorAvatarUrl}
                      preset={story.authorAvatarPreset}
                      ring="status"
                      size="lg"
                      className="!w-[72px] !h-[72px] !text-lg"
                    />
                  )}
                </span>
                <span
                  className={`text-[11px] font-medium truncate max-w-full text-center leading-tight ${
                    isViewed ? 'text-[var(--vs-ink-muted)]' : 'text-[var(--vs-ink)]'
                  }`}
                >
                  {formatDisplayNameOnly(
                    story.authorName,
                    t.profile.defaultCreatorName
                  ).split(' ')[0]}
                </span>
              </button>
            );
          })}

          {/* Followed Users Without Active Status (Swipe left like Instagram) */}
          {followedWithoutStatus.map((user) => (
            <button
              key={`followed-${user.uid}`}
              type="button"
              onClick={() => navigateToPath(`/profile?uid=${encodeURIComponent(user.uid)}`)}
              aria-label={`${user.displayName} (@${user.handle})`}
              className="flex flex-col items-center gap-1.5 shrink-0 w-[86px] snap-start group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] rounded-xl"
            >
              <span className="inline-flex p-[2px] rounded-full border border-[var(--vs-border-strong)] group-hover:border-[var(--vs-accent)] transition-colors">
                <span className="p-[1.5px] rounded-full bg-[var(--vs-bg)]">
                  <Avatar
                    name={user.displayName}
                    src={user.avatarUrl}
                    preset={user.avatarPreset}
                    size="lg"
                    className="!w-[72px] !h-[72px] !text-lg"
                  />
                </span>
              </span>
              <span className="text-[11px] font-medium text-[var(--vs-ink-secondary)] group-hover:text-[var(--vs-ink)] truncate max-w-full text-center leading-tight">
                {formatDisplayNameOnly(
                  user.displayName,
                  t.profile.defaultCreatorName
                ).split(' ')[0]}
              </span>
            </button>
          ))}

          {/* 5 Suggested Accounts (Swipe left to discover) */}
          {suggestedAccounts.map((user) => (
            <button
              key={`suggested-${user.uid}`}
              type="button"
              onClick={() => navigateToPath(`/profile?uid=${encodeURIComponent(user.uid)}`)}
              aria-label={`${user.displayName} (@${user.handle})`}
              className="flex flex-col items-center gap-1 shrink-0 w-[86px] snap-start group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] rounded-xl"
            >
              <span className="inline-flex p-[2px] rounded-full border border-dashed border-[var(--vs-accent)]/45 group-hover:border-[var(--vs-accent)] transition-colors">
                <span className="p-[1.5px] rounded-full bg-[var(--vs-bg)]">
                  <Avatar
                    name={user.displayName}
                    src={user.avatarUrl}
                    preset={user.avatarPreset}
                    size="lg"
                    className="!w-[72px] !h-[72px] !text-lg"
                  />
                </span>
              </span>
              <span className="text-[11px] font-medium text-[var(--vs-ink)] truncate max-w-full text-center leading-tight">
                {formatDisplayNameOnly(
                  user.displayName,
                  t.profile.defaultCreatorName
                ).split(' ')[0]}
              </span>
              <span className="text-[10px] text-[var(--vs-ink-muted)] truncate max-w-full text-center leading-none">
                {t.home.storiesSuggestedLabel}
              </span>
            </button>
          ))}
        </div>
      </section>

      <MomentComposerModal
        isOpen={composerOpen}
        onClose={() => setComposerOpen(false)}
      />

      <MomentViewerModal
        moments={activeMoments}
        activeMomentId={activeMomentId}
        onSelectMomentId={(nextId) => {
          if (nextId) markMomentViewed(nextId);
          setActiveMomentId(nextId);
        }}
        onReport={(m) => setReportTarget(m)}
        onRequestBlock={(m) => setBlockTarget(m)}
        onRequestDelete={(m) => setDeleteTarget(m)}
      />

      {reportTarget && (
        <ReportModal
          isOpen={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType="moment"
          targetId={reportTarget.id}
          targetLabel={`@${reportTarget.authorHandle}`}
          targetAuthorId={reportTarget.authorId}
          targetAuthorHandle={reportTarget.authorHandle}
          targetAuthorName={reportTarget.authorName}
          targetSnippet={reportTarget.text.slice(0, 140)}
        />
      )}

      <Modal
        isOpen={Boolean(blockTarget)}
        onClose={() => setBlockTarget(null)}
        title={
          blockTarget
            ? format(t.vibeCard.blockModalTitle, { handle: blockTarget.authorHandle })
            : ''
        }
        description={
          blockTarget
            ? format(t.vibeCard.blockModalDesc, { handle: blockTarget.authorHandle })
            : ''
        }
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
          {blockTarget ? `${blockTarget.authorName} (@${blockTarget.authorHandle})` : ''}
        </p>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={t.moments.viewerDeleteConfirmTitle}
        description={t.moments.viewerDeleteConfirmDesc}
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
              {t.moments.viewerDeleteBtn}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--vs-ink-secondary)]">
          {deleteTarget?.text || deleteTarget?.authorName}
        </p>
      </Modal>
    </>
  );
}
