import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CornerDownRight,
  Edit3,
  Eye,
  Flag,
  Lock,
  MessageCircle,
  Pin,
  PinOff,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { PostComment, ReportTargetType, UserProfile, VibeItem } from '../../types/vibe';
import { formatDisplayNameOnly, formatRelativeTime } from '../../utils/formatters';
import { renderTextWithHashtags } from '../../utils/hashtags';
import { Avatar } from '../ui/Avatar';
import { Button, IconButton } from '../ui/Button';
import { VibeLoader } from '../ui/FeedbackStates';
import { ReportModal } from '../vibe/ReportModal';

interface ClipCommentsPanelProps {
  clip: VibeItem;
}

export function ClipCommentsPanel({ clip }: ClipCommentsPanelProps) {
  const { navigateToPath } = useRouter();
  const { language, t, format } = useLanguage();
  const {
    firebaseUser,
    hiddenAuthorIds,
    youthSafeMode,
    fetchClipComments,
    submitClipComment,
    editClipComment,
    removeClipComment,
    getAuthorInteractionStatus,
    discoverCreators,
  } = useWorkspace();

  const [comments, setComments] = useState<PostComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [replyTarget, setReplyTarget] = useState<{
    parentCommentId: string;
    replyToAuthorId: string;
    replyToHandle: string;
  } | null>(null);
  const [policyBlock, setPolicyBlock] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
  const [sortMode, setSortMode] = useState<'newest' | 'oldest' | 'replies'>('newest');
  const [visibleCount, setVisibleCount] = useState(15);
  const pinStorageKey = `vs_clip_pinned_comment_${clip.id}`;
  const [pinnedCommentId, setPinnedCommentId] = useState<string | null>(() => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(pinStorageKey) : null;
    } catch {
      return null;
    }
  });
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    targetLabel?: string;
    targetAuthorId?: string;
    targetAuthorHandle?: string;
    targetAuthorName?: string;
    targetSnippet?: string;
  } | null>(null);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionResults, setMentionResults] = useState<UserProfile[]>([]);
  const [mentionLoading, setMentionLoading] = useState(false);
  const commentInputRef = useRef<HTMLInputElement>(null);

  const isPl = language === 'pl';
  const isOwnClip = Boolean(firebaseUser?.uid && clip.authorId === firebaseUser.uid);
  const clipCommentsDisabled = clip.allowComments === false;

  useEffect(() => {
    if (mentionQuery === null) {
      setMentionResults([]);
      setMentionLoading(false);
      return;
    }
    const q = mentionQuery.trim().toLowerCase();
    // Instant local matches from clip author & existing commenters
    const localMap = new Map<string, UserProfile>();
    for (const c of comments) {
      if (!c.authorId || localMap.has(c.authorId) || hiddenAuthorIds.has(c.authorId)) continue;
      const handleLower = c.authorHandle.toLowerCase();
      const nameLower = c.authorName.toLowerCase();
      if (!q || handleLower.startsWith(q) || nameLower.startsWith(q) || nameLower.includes(` ${q}`)) {
        localMap.set(c.authorId, {
          uid: c.authorId,
          displayName: c.authorName,
          handle: c.authorHandle,
          avatarUrl: c.authorAvatarUrl,
          avatarPreset: c.authorAvatarPreset,
        } as UserProfile);
      }
    }
    if (clip.authorId && !localMap.has(clip.authorId)) {
      const aHandle = (clip.authorHandle || '').toLowerCase();
      const aName = (clip.authorName || '').toLowerCase();
      if (!q || aHandle.startsWith(q) || aName.startsWith(q)) {
        localMap.set(clip.authorId, {
          uid: clip.authorId,
          displayName: clip.authorName,
          handle: clip.authorHandle,
          avatarUrl: clip.authorAvatarUrl,
          avatarPreset: clip.authorAvatarPreset,
        } as UserProfile);
      }
    }
    const localList = Array.from(localMap.values()).slice(0, 6);
    setMentionResults(localList);

    if (!q) {
      setMentionLoading(false);
      return;
    }

    let active = true;
    setMentionLoading(true);
    const timer = window.setTimeout(() => {
      void discoverCreators(q)
        .then((remote) => {
          if (!active) return;
          const merged = new Map<string, UserProfile>();
          for (const u of localList) merged.set(u.uid, u);
          for (const u of remote) {
            if (!hiddenAuthorIds.has(u.uid)) {
              const h = (u.handle || '').toLowerCase();
              const n = (u.displayName || '').toLowerCase();
              if (h.startsWith(q) || n.startsWith(q) || h.includes(q) || n.includes(q)) {
                merged.set(u.uid, u);
              }
            }
          }
          const sorted = Array.from(merged.values()).sort((a, b) => {
            const aStarts =
              (a.handle || '').toLowerCase().startsWith(q) ||
              (a.displayName || '').toLowerCase().startsWith(q)
                ? 0
                : 1;
            const bStarts =
              (b.handle || '').toLowerCase().startsWith(q) ||
              (b.displayName || '').toLowerCase().startsWith(q)
                ? 0
                : 1;
            return aStarts - bStarts;
          });
          setMentionResults(sorted.slice(0, 8));
        })
        .catch(() => {})
        .finally(() => {
          if (active) setMentionLoading(false);
        });
    }, 150);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [mentionQuery, comments, clip.authorId, clip.authorHandle, clip.authorName, clip.authorAvatarUrl, clip.authorAvatarPreset, hiddenAuthorIds, discoverCreators]);

  const handleInputChange = (val: string) => {
    setInput(val);
    const match = /(?:^|\s)@([a-zA-Z0-9._-]{0,28})$/.exec(val);
    if (match) {
      setMentionQuery(match[1]);
    } else {
      setMentionQuery(null);
    }
  };

  const handleSelectMention = (user: UserProfile) => {
    const cleanHandle = (user.handle || '').replace(/^@+/, '');
    if (!cleanHandle) return;
    setInput((prev) => prev.replace(/(^|\s)@([a-zA-Z0-9._-]{0,28})$/, `$1@${cleanHandle} `));
    setMentionQuery(null);
    setMentionResults([]);
    commentInputRef.current?.focus();
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setReplyTarget(null);
    setEditingId(null);
    setVisibleCount(15);
    try {
      setPinnedCommentId(
        typeof window !== 'undefined' ? window.localStorage.getItem(`vs_clip_pinned_comment_${clip.id}`) : null
      );
    } catch {
      setPinnedCommentId(null);
    }

    void fetchClipComments(clip.id)
      .then((loaded) => {
        if (active) setComments(loaded);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : t.errors.commentError);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    if (!isOwnClip && !clipCommentsDisabled && clip.authorId) {
      void getAuthorInteractionStatus(clip.authorId).then((status) => {
        if (active) {
          setPolicyBlock(status.canComment ? null : status.commentReason);
        }
      });
    } else {
      setPolicyBlock(null);
    }

    return () => {
      active = false;
    };
  }, [clip.id, clip.authorId, clipCommentsDisabled, isOwnClip, fetchClipComments, getAuthorInteractionStatus, t.errors.commentError]);

  const visibleComments = useMemo(() => {
    const filtered = comments.filter((c) => {
      const isMine = c.authorId === firebaseUser?.uid;
      if (!isMine && hiddenAuthorIds.has(c.authorId)) return false;
      if (!isMine && c.moderationStatus === 'hidden') return false;
      if (!isMine && c.moderationStatus === 'limited' && youthSafeMode) return false;
      return true;
    });

    const replyCountMap = new Map<string, number>();
    for (const c of filtered) {
      if (c.parentCommentId) {
        replyCountMap.set(c.parentCommentId, (replyCountMap.get(c.parentCommentId) ?? 0) + 1);
      }
    }

    const roots = filtered.filter((c) => !c.parentCommentId);
    const repliesByParent = new Map<string, PostComment[]>();
    for (const c of filtered) {
      if (!c.parentCommentId) continue;
      const bucket = repliesByParent.get(c.parentCommentId) ?? [];
      bucket.push(c);
      repliesByParent.set(c.parentCommentId, bucket);
    }

    roots.sort((a, b) => {
      if (pinnedCommentId) {
        if (a.id === pinnedCommentId && b.id !== pinnedCommentId) return -1;
        if (b.id === pinnedCommentId && a.id !== pinnedCommentId) return 1;
      }
      if (sortMode === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortMode === 'replies') {
        const diff = (replyCountMap.get(b.id) ?? 0) - (replyCountMap.get(a.id) ?? 0);
        if (diff !== 0) return diff;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const ordered: PostComment[] = [];
    for (const root of roots) {
      ordered.push(root);
      const children = repliesByParent.get(root.id);
      if (children) {
        children.sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        ordered.push(...children);
      }
    }

    // Include orphaned replies safely if parent was hidden
    const included = new Set(ordered.map((c) => c.id));
    for (const c of filtered) {
      if (!included.has(c.id)) ordered.push(c);
    }

    return ordered;
  }, [comments, firebaseUser?.uid, hiddenAuthorIds, pinnedCommentId, sortMode, youthSafeMode]);

  const displayedComments = visibleComments.slice(0, visibleCount);
  const hasMoreComments = visibleComments.length > visibleCount;

  const handleTogglePin = (commentId: string) => {
    const next = pinnedCommentId === commentId ? null : commentId;
    setPinnedCommentId(next);
    try {
      if (typeof window !== 'undefined') {
        if (next) {
          window.localStorage.setItem(pinStorageKey, next);
        } else {
          window.localStorage.removeItem(pinStorageKey);
        }
      }
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || clipCommentsDisabled || policyBlock) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await submitClipComment(
        clip.id,
        input,
        replyTarget ?? undefined
      );
      setComments((prev) => [...prev, created]);
      setInput('');
      setMentionQuery(null);
      setMentionResults([]);
      setReplyTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.commentError);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    if (!editingText.trim()) return;
    try {
      const updated = await editClipComment(commentId, editingText);
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? { ...c, text: updated, isEdited: true, updatedAt: new Date().toISOString() }
            : c
        )
      );
      setEditingId(null);
      setEditingText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.commentError);
    }
  };

  const handleDelete = async (commentId: string) => {
    try {
      await removeClipComment(clip.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.commentError);
    }
  };

  return (
    <div className="space-y-4">
      {clipCommentsDisabled ? (
        <div className="p-3.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex items-center gap-2.5 text-xs text-[var(--vs-ink-secondary)]">
          <Lock className="w-4 h-4 shrink-0 text-[var(--vs-ink-muted)]" />
          <span>{t.clips.commentsDisabledByClip}</span>
        </div>
      ) : policyBlock ? (
        <div className="p-3.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex items-center gap-2.5 text-xs text-[var(--vs-ink-secondary)]">
          <Lock className="w-4 h-4 shrink-0 text-[var(--vs-ink-muted)]" />
          <span>{policyBlock}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-2">
          {replyTarget && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[var(--vs-accent-soft)] text-xs text-[var(--vs-accent-ink)]">
              <span className="inline-flex items-center gap-1.5 truncate">
                <CornerDownRight className="w-3.5 h-3.5 shrink-0" />
                {format(t.vibeCard.commentReplyingTo, {
                  handle: replyTarget.replyToHandle,
                })}
              </span>
              <button
                type="button"
                aria-label={t.vibeCard.commentCancelReplyAria}
                onClick={() => setReplyTarget(null)}
                className="p-1 hover:opacity-75 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="relative flex items-center gap-2">
            {mentionQuery !== null && (mentionResults.length > 0 || mentionLoading) && (
              <div
                role="listbox"
                aria-label={isPl ? 'Oznacz użytkownika' : 'Mention user'}
                className="absolute bottom-full mb-1.5 left-0 right-0 z-40 max-h-[210px] overflow-y-auto rounded-2xl bg-[var(--vs-surface-elevated)] border border-[var(--vs-border-strong)] shadow-xl p-1.5 space-y-0.5"
              >
                {mentionResults.map((user) => (
                  <button
                    key={user.uid}
                    type="button"
                    role="option"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSelectMention(user)}
                    className="w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left hover:bg-[var(--vs-surface-subtle)] active:bg-[var(--vs-accent-soft)] transition-colors cursor-pointer"
                  >
                    <Avatar
                      name={formatDisplayNameOnly(user.displayName, t.profile.defaultCreatorName)}
                      src={user.avatarUrl}
                      preset={user.avatarPreset}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
                        {formatDisplayNameOnly(user.displayName, t.profile.defaultCreatorName)}
                      </p>
                      <p className="text-[11px] text-[var(--vs-accent-ink)] truncate">
                        @{user.handle}
                      </p>
                    </div>
                  </button>
                ))}
                {mentionLoading && mentionResults.length === 0 && (
                  <p className="px-3 py-2 text-xs text-[var(--vs-ink-muted)]">
                    {isPl ? 'Szukam użytkowników...' : 'Searching users...'}
                  </p>
                )}
              </div>
            )}
            <input
              ref={commentInputRef}
              type="text"
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && mentionQuery !== null) {
                  setMentionQuery(null);
                }
              }}
              placeholder={
                isPl
                  ? `${t.vibeCard.commentPlaceholder} (@aby oznaczyć)`
                  : `${t.vibeCard.commentPlaceholder} (@ to mention)`
              }
              maxLength={1200}
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[var(--vs-bg)] border border-[var(--vs-border)] text-sm text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)] focus:ring-2 focus:ring-[var(--vs-accent)]/20"
            />
            <Button
              type="submit"
              size="sm"
              isLoading={submitting}
              disabled={!input.trim()}
              leftIcon={<Send className="w-3.5 h-3.5" />}
            >
              {t.vibeCard.commentSubmit}
            </Button>
          </div>
        </form>
      )}

      {error && (
        <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <div className="py-6 flex justify-center">
          <VibeLoader size="sm" label={t.vibeCard.commentsLoading} />
        </div>
      ) : visibleComments.length === 0 ? (
        <div className="py-6 text-center space-y-2">
          <MessageCircle className="w-6 h-6 mx-auto text-[var(--vs-ink-muted)]" />
          <p className="text-xs text-[var(--vs-ink-muted)]">
            {clipCommentsDisabled
              ? t.clips.commentsDisabledNotice
              : t.vibeCard.commentsEmpty}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Sort bar */}
          <div className="flex items-center justify-between gap-2 pb-1">
            <span className="text-[11px] font-medium text-[var(--vs-ink-muted)] tabular-nums">
              {isPl
                ? `${visibleComments.length} ${
                    visibleComments.length === 1
                      ? 'komentarz'
                      : visibleComments.length < 5
                      ? 'komentarze'
                      : 'komentarzy'
                  }`
                : `${visibleComments.length} ${
                    visibleComments.length === 1 ? 'comment' : 'comments'
                  }`}
            </span>
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
              {(
                [
                  { id: 'newest', label: isPl ? 'Najnowsze' : 'Newest' },
                  { id: 'oldest', label: isPl ? 'Najstarsze' : 'Oldest' },
                  { id: 'replies', label: isPl ? 'Wątki' : 'Top' },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSortMode(option.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    sortMode === option.id
                      ? 'bg-[var(--vs-accent)] text-white'
                      : 'text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)]'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
          {displayedComments.map((comment) => {
            const isMine = comment.authorId === firebaseUser?.uid;
            const canDelete = isMine || isOwnClip;
            const isPinned = !comment.parentCommentId && pinnedCommentId === comment.id;
            const isLimited =
              comment.moderationStatus === 'limited' &&
              !isMine &&
              !revealedIds.has(comment.id);

            return (
              <div
                key={comment.id}
                className={`p-3 rounded-2xl border space-y-2 ${
                  isPinned
                    ? 'bg-[var(--vs-accent-soft)]/50 border-[var(--vs-accent)]/40'
                    : 'bg-[var(--vs-surface-subtle)] border-[var(--vs-border)]'
                } ${comment.parentCommentId ? 'ml-5' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      navigateToPath(
                        comment.authorId === firebaseUser?.uid
                          ? '/profile'
                          : `/profile?uid=${encodeURIComponent(comment.authorId)}`
                      )
                    }
                    className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                  >
                    <Avatar
                      name={formatDisplayNameOnly(comment.authorName, t.profile.defaultCreatorName)}
                      src={comment.authorAvatarUrl}
                      preset={comment.authorAvatarPreset}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--vs-ink)] truncate flex items-center gap-1.5">
                        <span className="truncate">
                          {formatDisplayNameOnly(comment.authorName, t.profile.defaultCreatorName)}
                        </span>
                        {isPinned && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--vs-accent-ink)] shrink-0">
                            <Pin className="w-2.5 h-2.5" />
                            {isPl ? 'Przypięty' : 'Pinned'}
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                        {formatRelativeTime(comment.createdAt, language)}
                        {comment.isEdited ? ` · ${t.vibeCard.editedLabel}` : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {!clipCommentsDisabled && !policyBlock && (
                      <button
                        type="button"
                        onClick={() =>
                          setReplyTarget({
                            parentCommentId: comment.parentCommentId || comment.id,
                            replyToAuthorId: comment.authorId,
                            replyToHandle: formatDisplayNameOnly(
                              comment.authorName,
                              t.profile.defaultCreatorName
                            ),
                          })
                        }
                        className="px-2 py-1 text-[11px] font-medium text-[var(--vs-ink-secondary)] hover:text-[var(--vs-accent-ink)] cursor-pointer"
                      >
                        {t.vibeCard.commentReplyAction}
                      </button>
                    )}
                    {isOwnClip && !comment.parentCommentId && (
                      <IconButton
                        label={
                          isPinned
                            ? isPl
                              ? 'Odepnij komentarz'
                              : 'Unpin comment'
                            : isPl
                            ? 'Przypnij komentarz'
                            : 'Pin comment'
                        }
                        size="sm"
                        onClick={() => handleTogglePin(comment.id)}
                        className={isPinned ? 'text-[var(--vs-accent-ink)]' : undefined}
                      >
                        {isPinned ? (
                          <PinOff className="w-3.5 h-3.5" />
                        ) : (
                          <Pin className="w-3.5 h-3.5" />
                        )}
                      </IconButton>
                    )}
                    {isMine && (
                      <IconButton
                        label={t.vibeCard.commentEditAria}
                        size="sm"
                        onClick={() => {
                          setEditingId(comment.id);
                          setEditingText(comment.text);
                        }}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </IconButton>
                    )}
                    {canDelete && (
                      <IconButton
                        label={t.vibeCard.commentDeleteAria}
                        size="sm"
                        onClick={() => void handleDelete(comment.id)}
                        className="hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </IconButton>
                    )}
                    {!isMine && (
                      <IconButton
                        label={t.vibeCard.commentReportAria}
                        size="sm"
                        onClick={() =>
                          setReportTarget({
                            targetType: 'comment',
                            targetId: comment.id,
                            targetLabel: `@${comment.authorHandle}`,
                            targetAuthorId: comment.authorId,
                            targetAuthorHandle: comment.authorHandle,
                            targetAuthorName: comment.authorName,
                            targetSnippet: comment.text.slice(0, 140),
                          })
                        }
                        className="hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </IconButton>
                    )}
                  </div>
                </div>

                {isLimited ? (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[var(--vs-ink-secondary)]">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      {t.safety.limitedContentTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedIds((prev) => new Set(prev).add(comment.id))
                      }
                      className="font-semibold text-[var(--vs-accent-ink)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      {t.safety.limitedContentRevealBtn}
                    </button>
                  </div>
                ) : editingId === comment.id ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      maxLength={1200}
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--vs-bg)] border border-[var(--vs-border)] text-xs text-[var(--vs-ink)]"
                    />
                    <div className="flex items-center gap-2 justify-end">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingId(null);
                          setEditingText('');
                        }}
                      >
                        {t.vibeCard.commentCancelEdit}
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => void handleSaveEdit(comment.id)}
                      >
                        {t.vibeCard.commentSaveEdit}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-[var(--vs-ink)] leading-relaxed break-words">
                    {comment.replyToHandle && (
                      <span className="text-[var(--vs-accent-ink)] font-medium mr-1">
                        @{comment.replyToHandle}
                      </span>
                    )}
                    {renderTextWithHashtags(comment.text, (tag) =>
                      navigateToPath(`/hashtag?tag=${encodeURIComponent(tag)}`)
                    )}
                  </p>
                )}
              </div>
            );
          })}
          </div>
          {hasMoreComments && (
            <div className="pt-1 flex justify-center">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setVisibleCount((prev) => prev + 15)}
              >
                {isPl
                  ? `Załaduj więcej (${visibleComments.length - visibleCount})`
                  : `Load more (${visibleComments.length - visibleCount})`}
              </Button>
            </div>
          )}
        </div>
      )}

      {reportTarget && (
        <ReportModal
          isOpen={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType={reportTarget.targetType}
          targetId={reportTarget.targetId}
          targetLabel={reportTarget.targetLabel}
          targetAuthorId={reportTarget.targetAuthorId}
          targetAuthorHandle={reportTarget.targetAuthorHandle}
          targetAuthorName={reportTarget.targetAuthorName}
          targetSnippet={reportTarget.targetSnippet}
        />
      )}
    </div>
  );
}
