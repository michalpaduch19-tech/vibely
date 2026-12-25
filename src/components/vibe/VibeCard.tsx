import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  Edit3,
  Eye,
  EyeOff,
  Film,
  Flag,
  Globe,
  Heart,
  ImagePlus,
  Link2,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Pin,
  PinOff,
  RefreshCw,
  Send,
  Share2,
  ShieldAlert,
  ThumbsDown,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  getPrimaryTopicTokenForItem,
  isCuratedTopicKey,
} from '../../services/recommendations/recommendationEngine';
import {
  PostComment,
  RecommendationReason,
  ReportTargetType,
  VibeItem,
  VibeVisibility,
} from '../../types/vibe';
import {
  formatDisplayNameOnly,
  formatFullDateTime,
  formatRelativeTime,
} from '../../utils/formatters';
import { renderTextWithHashtags } from '../../utils/hashtags';
import { isVideoMediaUrl } from '../../utils/media';
import { RecommendationReasonNotice } from '../recommendations/RecommendationReasonNotice';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { DropdownMenu, DropdownMenuItem } from '../ui/Dropdown';
import { Skeleton } from '../ui/FeedbackStates';
import { Input, Select, Textarea } from '../ui/FormControls';
import { Modal } from '../ui/Modal';
import { PostReactionButton } from './PostReactionPicker';
import { PostShareSheet } from './PostShareSheet';
import { ReportModal } from './ReportModal';

const TOP_LEVEL_COMMENTS_PAGE_SIZE = 10;
const REPLIES_PREVIEW_LIMIT = 3;

const BACKDROP_STYLES: Record<VibeItem['backdropVariant'], string> = {
  none: '',
  'violet-blue':
    'bg-gradient-to-br from-[#6D4AFF]/25 via-[#8CC8FF]/18 to-[#101627]/10 dark:from-[#6D4AFF]/30 dark:via-[#8CC8FF]/15 dark:to-[#101627]',
  'mint-navy':
    'bg-gradient-to-br from-[#6EE7B7]/25 via-[#8CC8FF]/15 to-[#0C1224]/10 dark:from-[#6EE7B7]/25 dark:via-[#151D33] dark:to-[#080C17]',
  'lavender-mist':
    'bg-gradient-to-br from-[#B8A9FF]/30 via-[#6D4AFF]/15 to-[#EEF2FA] dark:from-[#B8A9FF]/25 dark:via-[#6D4AFF]/18 dark:to-[#101627]',
};

function formatCompactCount(count: number, locale: string): string {
  const safe = Math.max(0, Math.round(count));
  if (safe < 1000) return String(safe);
  try {
    return new Intl.NumberFormat(locale, {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(safe);
  } catch {
    return String(safe);
  }
}

function formatStreamDate(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const sameYear = d.getFullYear() === new Date().getFullYear();
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      ...(sameYear ? {} : { year: 'numeric' }),
    }).format(d);
  } catch {
    return '';
  }
}

interface VibeCardProps {
  item: VibeItem;
  variant?: 'card' | 'stream';
  onToggleBookmark?: (id: string) => void;
  onDelete?: (id: string) => Promise<void>;
  onOpenClips?: () => void;
  onHashtagClick?: (tag: string) => void;
  defaultCommentsOpen?: boolean;
  recommendationReasons?: RecommendationReason[];
  onOpenRecommendationPreferences?: () => void;
}

export const VibeCard = React.memo(function VibeCard({
  item,
  variant = 'card',
  onToggleBookmark,
  onDelete,
  onOpenClips,
  onHashtagClick,
  defaultCommentsOpen = false,
  recommendationReasons,
  onOpenRecommendationPreferences,
}: VibeCardProps) {
  const { navigateToPath } = useRouter();
  const { language, t, format } = useLanguage();
  const {
    firebaseUser,
    profile,
    followingIds,
    pendingFollowIds,
    hiddenAuthorIds,
    moments,
    youthSafeMode,
    toggleBookmark,
    likeOverrides,
    saveOverrides,
    shareOverrides,
    toggleLike,
    toggleClipVote,
    updatePost,
    deleteVibe,
    toggleFollow,
    blockUser,
    fetchPostComments,
    submitPostComment,
    editPostComment,
    removePostComment,
    copyPostLink,
    sharePostLink,
    getAuthorInteractionStatus,
    getAuthorPremiumState,
    ensureAuthorPremiumLoaded,
    markItemNotInterested,
    hideTopicPreference,
    muteCreatorRecommendations,
    openComposerWithPreset,
  } = useWorkspace();

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmBlockOpen, setConfirmBlockOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    targetLabel?: string;
    targetAuthorId?: string;
    targetAuthorHandle?: string;
    targetAuthorName?: string;
    targetSnippet?: string;
  } | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [imageZoomOpen, setImageZoomOpen] = useState(false);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [commentSortMode, setCommentSortMode] = useState<'newest' | 'oldest' | 'replies'>('newest');
  const pinStorageKey = `vs_post_pinned_comment_${item.id}`;
  const [pinnedCommentId, setPinnedCommentId] = useState<string | null>(() => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(pinStorageKey) : null;
    } catch {
      return null;
    }
  });
  const [revealedLimited, setRevealedLimited] = useState(false);
  const [revealedCommentIds, setRevealedCommentIds] = useState<Set<string>>(
    () => new Set()
  );
  const isPl = language === 'pl';

  const [isDeleting, setIsDeleting] = useState(false);
  const [isBlocking, setIsBlocking] = useState(false);
  const [isFollowBusy, setIsFollowBusy] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const [mediaMuted, setMediaMuted] = useState(true);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [doubleTapHeartVisible, setDoubleTapHeartVisible] = useState(false);
  const lastMediaTapRef = useRef<number>(0);
  const singleTapTimerRef = useRef<number | null>(null);
  const doubleTapTimerRef = useRef<number | null>(null);

  // Comments state
  const [commentsOpen, setCommentsOpen] = useState(defaultCommentsOpen);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentInput, setCommentInput] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [confirmDeleteCommentId, setConfirmDeleteCommentId] = useState<string | null>(
    null
  );
  const [isDeletingComment, setIsDeletingComment] = useState(false);
  const [visibleTopLevelCount, setVisibleTopLevelCount] = useState(
    TOP_LEVEL_COMMENTS_PAGE_SIZE
  );
  const [expandedReplyParents, setExpandedReplyParents] = useState<Set<string>>(
    () => new Set()
  );
  const [replyTarget, setReplyTarget] = useState<{
    parentCommentId: string;
    replyToAuthorId: string;
    replyToHandle: string;
  } | null>(null);
  const commentInputRef = useRef<HTMLInputElement>(null);
  const [commentPolicyBlock, setCommentPolicyBlock] = useState<string | null>(null);

  // Edit Post form state
  const [editTitle, setEditTitle] = useState(item.title);
  const [editContent, setEditContent] = useState(item.content);
  const [editVisibility, setEditVisibility] = useState<VibeVisibility>(item.visibility);
  const [editBackdrop, setEditBackdrop] = useState<VibeItem['backdropVariant']>(
    item.backdropVariant
  );
  const [editHashtags, setEditHashtags] = useState(
    item.hashtags.map((tag) => `#${tag}`).join(' ')
  );
  const [editMediaFile, setEditMediaFile] = useState<File | undefined>(undefined);
  const [editMediaPreview, setEditMediaPreview] = useState<string | undefined>(
    item.mediaPreviewUrl
  );
  const [removeMedia, setRemoveMedia] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const isOwnPost = Boolean(firebaseUser?.uid && item.authorId === firebaseUser.uid);
  const isPost = item.format === 'post';
  const liveLikeOverride = likeOverrides[item.id];
  const effectiveLikedByMe = liveLikeOverride?.likedByMe ?? item.likedByMe;
  const effectiveLikesCount = liveLikeOverride?.likesCount ?? item.likesCount;
  const liveSaveOverride = saveOverrides[item.id];
  const effectiveBookmarked = liveSaveOverride?.bookmarked ?? item.bookmarked;
  const effectiveSavesCount = liveSaveOverride?.savesCount ?? item.savesCount ?? 0;
  const effectiveSharesCount = shareOverrides[item.id] ?? item.sharesCount ?? 0;
  const isFollowing = followingIds.has(item.authorId);
  const isRequested = pendingFollowIds.has(item.authorId);

  const handleHeartToggle = (onlyIfUnliked = false) => {
    if (onlyIfUnliked && effectiveLikedByMe) return;
    if (item.format === 'clip') {
      void toggleClipVote(item.id, {
        authorId: item.authorId,
        preview: (item.title || item.content).slice(0, 80),
        fallbackClip: item,
      });
      return;
    }
    void toggleLike(item.id, item);
  };

  useEffect(() => {
    setMediaError(false);
  }, [item.mediaPreviewUrl]);

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
      }
      if (doubleTapTimerRef.current !== null) {
        window.clearTimeout(doubleTapTimerRef.current);
      }
      if (editMediaPreview && editMediaPreview.startsWith('blob:')) {
        URL.revokeObjectURL(editMediaPreview);
      }
    };
  }, [editMediaPreview]);

  useEffect(() => {
    if (!commentsOpen || !isPost || isOwnPost || !item.authorId) {
      setCommentPolicyBlock(null);
      return;
    }
    let active = true;
    void getAuthorInteractionStatus(item.authorId).then((status) => {
      if (active) {
        setCommentPolicyBlock(status.canComment ? null : status.commentReason);
      }
    });
    return () => {
      active = false;
    };
  }, [commentsOpen, getAuthorInteractionStatus, isOwnPost, isPost, item.authorId]);

  const loadCommentsList = async () => {
    setCommentsLoading(true);
    setCommentError(null);
    try {
      const loaded = await fetchPostComments(item.id);
      setComments(loaded);
      setCommentsLoaded(true);
      const commentUids = loaded.map((c) => c.authorId).filter(Boolean);
      if (commentUids.length > 0) {
        ensureAuthorPremiumLoaded(commentUids);
      }
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : t.errors.commentError);
    } finally {
      setCommentsLoading(false);
    }
  };

  useEffect(() => {
    if (!defaultCommentsOpen || !isPost) return;
    setCommentsOpen(true);
    if (!commentsLoaded && !commentsLoading) {
      setCommentsLoading(true);
      setCommentError(null);
      void fetchPostComments(item.id)
        .then((loaded) => {
          setComments(loaded);
          setCommentsLoaded(true);
        })
        .catch((err) => {
          setCommentError(
            err instanceof Error ? err.message : t.errors.commentError
          );
        })
        .finally(() => {
          setCommentsLoading(false);
        });
    }
  }, [
    commentsLoaded,
    commentsLoading,
    defaultCommentsOpen,
    fetchPostComments,
    isPost,
    item.id,
    t.errors.commentError,
  ]);

  const handleToggleComments = async () => {
    if (!isPost) {
      onOpenClips?.();
      return;
    }
    const nextOpen = !commentsOpen;
    setCommentsOpen(nextOpen);
    if (nextOpen) {
      window.setTimeout(() => {
        commentInputRef.current?.focus();
      }, 45);
      if (!commentsLoaded) {
        await loadCommentsList();
        window.setTimeout(() => {
          commentInputRef.current?.focus();
        }, 30);
      }
    }
  };

  const handleAddComment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!commentInput.trim()) return;
    setCommentSubmitting(true);
    setCommentError(null);
    try {
      const created = await submitPostComment(
        item.id,
        commentInput,
        replyTarget ?? undefined
      );
      setComments((prev) => [...prev, created]);
      setCommentsLoaded(true);
      setCommentInput('');
      if (replyTarget) {
        setExpandedReplyParents((prev) => new Set(prev).add(replyTarget.parentCommentId));
      }
      setReplyTarget(null);
    } catch (err) {
      setCommentError(
        err instanceof Error ? err.message : t.errors.commentError
      );
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleSaveCommentEdit = async (commentId: string) => {
    if (!editingCommentText.trim()) return;
    try {
      const updatedText = await editPostComment(commentId, editingCommentText);
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? { ...c, text: updatedText, isEdited: true, updatedAt: new Date().toISOString() }
            : c
        )
      );
      setEditingCommentId(null);
      setEditingCommentText('');
    } catch (err) {
      setCommentError(
        err instanceof Error ? err.message : t.errors.commentError
      );
    }
  };

  const handleConfirmDeleteComment = async () => {
    if (!confirmDeleteCommentId) return;
    setIsDeletingComment(true);
    try {
      await removePostComment(item.id, confirmDeleteCommentId);
      setComments((prev) => prev.filter((c) => c.id !== confirmDeleteCommentId));
      setConfirmDeleteCommentId(null);
    } catch (err) {
      setCommentError(
        err instanceof Error ? err.message : t.errors.commentError
      );
    } finally {
      setIsDeletingComment(false);
    }
  };

  const openEditModal = () => {
    setEditTitle(item.title);
    setEditContent(item.content);
    setEditVisibility(item.visibility);
    setEditBackdrop(item.backdropVariant);
    setEditHashtags(item.hashtags.map((tag) => `#${tag}`).join(' '));
    setEditMediaFile(undefined);
    setEditMediaPreview(item.mediaPreviewUrl);
    setRemoveMedia(false);
    setEditError(null);
    setEditOpen(true);
  };

  const handleEditMediaChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (editMediaPreview && editMediaPreview.startsWith('blob:')) {
      URL.revokeObjectURL(editMediaPreview);
    }
    setEditMediaFile(file);
    setEditMediaPreview(URL.createObjectURL(file));
    setRemoveMedia(false);
  };

  const handleRemoveEditMedia = () => {
    if (editMediaPreview && editMediaPreview.startsWith('blob:')) {
      URL.revokeObjectURL(editMediaPreview);
    }
    setEditMediaFile(undefined);
    setEditMediaPreview(undefined);
    setRemoveMedia(true);
  };

  const handleSaveEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (editContent.trim().length < 3) {
      setEditError(t.create.validationContent);
      return;
    }
    setIsSavingEdit(true);
    setEditError(null);
    try {
      await updatePost(item.id, {
        title: editTitle,
        content: editContent,
        mood: item.mood,
        visibility: editVisibility,
        backdropVariant: editBackdrop,
        hashtags: editHashtags
          .split(/[\s,;]+/)
          .map((tag) => tag.replace(/^#+/, '').trim())
          .filter(Boolean),
        mediaFile: editMediaFile,
        removeMedia,
      });
      setEditOpen(false);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : t.composer.saveError);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    try {
      if (onDelete) {
        await onDelete(item.id);
      } else {
        await deleteVibe(item.id);
      }
      setConfirmDeleteOpen(false);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmBlock = async () => {
    if (!item.authorId) return;
    setIsBlocking(true);
    try {
      await blockUser(item.authorId, item.authorName, item.authorHandle);
      setConfirmBlockOpen(false);
    } finally {
      setIsBlocking(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!item.authorId || isOwnPost) return;
    setIsFollowBusy(true);
    try {
      await toggleFollow(item.authorId, item.authorHandle);
    } finally {
      setIsFollowBusy(false);
    }
  };

  const openAuthorProfile = (authorUid?: string) => {
    if (!authorUid) return;
    if (firebaseUser?.uid && authorUid === firebaseUser.uid) {
      navigateToPath('/profile');
    } else {
      navigateToPath(`/profile?uid=${encodeURIComponent(authorUid)}`);
    }
  };

  const handleBookmark = () => {
    if (onToggleBookmark) {
      onToggleBookmark(item.id);
    } else {
      void toggleBookmark(item.id, item);
    }
  };

  const handleTagClick = useMemo(
    () => (cleanTag: string) => {
      if (onHashtagClick) {
        onHashtagClick(cleanTag);
      } else {
        navigateToPath(`/hashtag?tag=${encodeURIComponent(cleanTag)}`);
      }
    },
    [navigateToPath, onHashtagClick]
  );

  const visibilityLabel =
    item.visibility === 'draft'
      ? t.vibeCard.draftLabel
      : item.visibility === 'followers'
      ? t.vibeCard.followersLabel
      : t.vibeCard.spaceLabel;
  const VisibilityIcon =
    item.visibility === 'draft'
      ? Lock
      : item.visibility === 'followers'
      ? Users
      : Globe;
  const itemPreviewTitle = item.title || item.content.slice(0, 48);

  // Render inline clickable hashtags cleanly inside post body
  const renderedContent = useMemo(
    () => renderTextWithHashtags(item.content, handleTagClick),
    [handleTagClick, item.content]
  );

  // Deduplicated tags not already visibly inline (or show compact tag list)
  const extraHashtags = useMemo(() => {
    if (!item.hashtags || item.hashtags.length === 0) return [];
    const lowerContent = item.content.toLowerCase();
    return item.hashtags.filter(
      (tag) => !lowerContent.includes(`#${tag.toLowerCase()}`)
    );
  }, [item.content, item.hashtags]);

  const visibleComments = useMemo(
    () =>
      comments.filter((c) => {
        if (hiddenAuthorIds.has(c.authorId)) return false;
        const isMyComment = c.authorId === firebaseUser?.uid;
        if (c.moderationStatus === 'hidden' && !isMyComment && !isOwnPost) {
          return false;
        }
        if (c.moderationStatus === 'limited' && youthSafeMode && !isMyComment) {
          return false;
        }
        return true;
      }),
    [comments, firebaseUser?.uid, hiddenAuthorIds, isOwnPost, youthSafeMode]
  );

  const { topLevelComments, repliesByParentId } = useMemo(() => {
    const visibleIds = new Set(visibleComments.map((c) => c.id));
    const parents: PostComment[] = [];
    const replyMap = new Map<string, PostComment[]>();
    for (const c of visibleComments) {
      if (c.parentCommentId && visibleIds.has(c.parentCommentId)) {
        const list = replyMap.get(c.parentCommentId) ?? [];
        list.push(c);
        replyMap.set(c.parentCommentId, list);
      } else {
        parents.push(c);
      }
    }
    parents.sort((a, b) => {
      if (pinnedCommentId) {
        if (a.id === pinnedCommentId && b.id !== pinnedCommentId) return -1;
        if (b.id === pinnedCommentId && a.id !== pinnedCommentId) return 1;
      }
      if (commentSortMode === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (commentSortMode === 'replies') {
        const diff = (replyMap.get(b.id)?.length ?? 0) - (replyMap.get(a.id)?.length ?? 0);
        if (diff !== 0) return diff;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return { topLevelComments: parents, repliesByParentId: replyMap };
  }, [commentSortMode, pinnedCommentId, visibleComments]);

  const handleTogglePinComment = (commentId: string) => {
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

  const displayedTopLevelComments = useMemo(
    () => topLevelComments.slice(0, visibleTopLevelCount),
    [topLevelComments, visibleTopLevelCount]
  );

  const primaryTopic = useMemo(() => getPrimaryTopicTokenForItem(item), [item]);

  const authorHasActiveMoment = useMemo(() => {
    if (!item.authorId) return false;
    const nowMs = Date.now();
    return moments.some((m) => {
      if (m.authorId !== item.authorId) return false;
      if (m.moderationStatus === 'hidden') return false;
      if (
        youthSafeMode &&
        m.moderationStatus === 'limited' &&
        m.authorId !== firebaseUser?.uid
      ) {
        return false;
      }
      if (m.expiresAt) {
        const expMs = new Date(m.expiresAt).getTime();
        if (!Number.isNaN(expMs) && expMs <= nowMs) return false;
      }
      return true;
    });
  }, [firebaseUser?.uid, item.authorId, moments, youthSafeMode]);

  const overflowItems = useMemo<DropdownMenuItem[]>(() => {
    const entries: DropdownMenuItem[] = [];
    if (isPost) {
      entries.push({
        id: 'copy-link',
        label: t.vibeCard.copyLinkAction,
        icon: <Link2 className="w-3.5 h-3.5" />,
        onSelect: () => void copyPostLink(item),
      });
    }
    if (isOwnPost && isPost) {
      entries.push({
        id: 'edit',
        label: t.vibeCard.editAction,
        icon: <Edit3 className="w-3.5 h-3.5" />,
        onSelect: openEditModal,
      });
    }
    if (isOwnPost) {
      entries.push({
        id: 'delete',
        label: t.vibeCard.deleteAria,
        icon: <Trash2 className="w-3.5 h-3.5" />,
        tone: 'danger',
        dividerBefore: entries.length > 0,
        onSelect: () => setConfirmDeleteOpen(true),
      });
    }
    if (!isOwnPost && item.authorId) {
      entries.push({
        id: 'not-interested',
        label: t.recommendations.quickActions.notInterested,
        icon: <ThumbsDown className="w-3.5 h-3.5" />,
        dividerBefore: entries.length > 0,
        onSelect: () => void markItemNotInterested(item.id),
      });
      if (primaryTopic) {
        entries.push({
          id: 'hide-topic',
          label: isCuratedTopicKey(primaryTopic)
            ? t.recommendations.quickActions.hideTopic
            : format(t.recommendations.quickActions.hideNamedTopic, {
                topic: primaryTopic,
              }),
          icon: <EyeOff className="w-3.5 h-3.5" />,
          onSelect: () => void hideTopicPreference(primaryTopic),
        });
      }
      entries.push({
        id: 'mute-creator',
        label: format(t.recommendations.quickActions.muteCreator, {
          handle: item.authorHandle,
        }),
        icon: <UserMinus className="w-3.5 h-3.5" />,
        onSelect: () =>
          void muteCreatorRecommendations(item.authorId, item.authorHandle),
      });
      entries.push({
        id: 'report',
        label: t.vibeCard.reportPostAction,
        icon: <Flag className="w-3.5 h-3.5 text-rose-500" />,
        dividerBefore: true,
        onSelect: () =>
          setReportTarget({
            targetType: isPost ? 'post' : 'clip',
            targetId: item.id,
            targetLabel: `@${item.authorHandle}`,
            targetAuthorId: item.authorId,
            targetAuthorHandle: item.authorHandle,
            targetAuthorName: item.authorName,
            targetSnippet: (item.title || item.content).slice(0, 140),
          }),
      });
      entries.push({
        id: 'block',
        label: format(t.vibeCard.blockUserAction, { handle: item.authorHandle }),
        icon: <Ban className="w-3.5 h-3.5" />,
        tone: 'danger',
        onSelect: () => setConfirmBlockOpen(true),
      });
    }
    return entries;
  }, [
    copyPostLink,
    format,
    hideTopicPreference,
    isOwnPost,
    isPost,
    item,
    markItemNotInterested,
    muteCreatorRecommendations,
    primaryTopic,
    t.recommendations.quickActions,
    t.vibeCard.blockUserAction,
    t.vibeCard.copyLinkAction,
    t.vibeCard.deleteAria,
    t.vibeCard.editAction,
    t.vibeCard.reportPostAction,
  ]);

  if (!isOwnPost && hiddenAuthorIds.has(item.authorId)) {
    return null;
  }
  if (!isOwnPost && item.moderationStatus === 'limited' && youthSafeMode) {
    return null;
  }

  const isLimitedCollapsed =
    !isOwnPost && item.moderationStatus === 'limited' && !revealedLimited;
  const isStream = variant === 'stream';
  const authorPremium = getAuthorPremiumState(item.authorId);
  const authorPremiumFrame = authorPremium.active
    ? authorPremium.customization?.frameId
    : undefined;
  const safeAuthorDisplayName =
    formatDisplayNameOnly(item.authorName, t.profile.defaultCreatorName) ||
    t.profile.defaultCreatorName;
  const resolvedMediaSrc = item.mediaPreviewUrl || item.videoUrl || undefined;
  const isVideoMedia = Boolean(resolvedMediaSrc && isVideoMediaUrl(resolvedMediaSrc));
  const hasStreamMedia = Boolean(resolvedMediaSrc && !mediaError);
  const streamSubtitle =
    item.visibility === 'followers'
      ? t.vibeCard.followersLabel
      : item.visibility === 'draft'
      ? t.vibeCard.draftLabel
      : undefined;
  const fullCaptionLength = (item.title ? item.title.length + 3 : 0) + item.content.length;
  const shouldClampCaption = isStream && !captionExpanded && (fullCaptionLength > 105 || item.content.includes('\n'));
  const moreCaptionLabel = language === 'pl' ? 'więcej' : 'more';

  const handleStreamMediaTap = () => {
    const now = Date.now();
    if (now - lastMediaTapRef.current < 270) {
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastMediaTapRef.current = 0;
      handleHeartToggle(true);
      setDoubleTapHeartVisible(true);
      if (doubleTapTimerRef.current !== null) {
        window.clearTimeout(doubleTapTimerRef.current);
      }
      doubleTapTimerRef.current = window.setTimeout(() => {
        setDoubleTapHeartVisible(false);
      }, 950);
      return;
    }
    lastMediaTapRef.current = now;
    if (!isVideoMedia) {
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
      }
      singleTapTimerRef.current = window.setTimeout(() => {
        setImageZoomOpen(true);
        singleTapTimerRef.current = null;
      }, 280);
    } else {
      setMediaMuted((m) => !m);
    }
  };

  const commentsSection =
    isPost && commentsOpen ? (
      <div className="px-3.5 sm:px-4 pb-4 pt-3 border-t border-[var(--vs-border)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#465473] dark:text-[#9FB0CF]">
            {t.vibeCard.commentsTitle}
          </p>
          {visibleComments.length > 1 && (
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
              {(
                [
                  { id: 'newest', label: isPl ? 'Najnowsze' : 'Newest' },
                  { id: 'oldest', label: isPl ? 'Najstarsze' : 'Oldest' },
                  { id: 'replies', label: isPl ? 'Wątki' : 'Top' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCommentSortMode(opt.id)}
                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-medium transition-colors cursor-pointer ${
                    commentSortMode === opt.id
                      ? 'bg-[var(--vs-accent)] text-white'
                      : 'text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {commentsLoading ? (
          <div className="space-y-2.5" aria-label={t.vibeCard.commentsLoading}>
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 rounded-xl px-3 py-2.5 border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]"
              >
                <Skeleton className="w-8 h-8 rounded-full shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-3.5 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : commentError && !commentsLoaded ? (
          <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300">
            <span role="alert">{commentError}</span>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<RefreshCw className="w-3 h-3" />}
              onClick={() => void loadCommentsList()}
            >
              {t.vibeCard.commentsRetryBtn}
            </Button>
          </div>
        ) : visibleComments.length === 0 ? (
          <p className="text-xs text-[#687696] dark:text-[#8E9EBE]">
            {t.vibeCard.commentsEmpty}
          </p>
        ) : (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {displayedTopLevelComments.map((parentComment) => {
              const replies = repliesByParentId.get(parentComment.id) ?? [];
              const isRepliesExpanded = expandedReplyParents.has(parentComment.id);
              const shownReplies = isRepliesExpanded
                ? replies
                : replies.slice(0, REPLIES_PREVIEW_LIMIT);
              const hiddenRepliesCount = Math.max(
                0,
                replies.length - REPLIES_PREVIEW_LIMIT
              );

              const renderCommentBox = (comment: PostComment, isReply: boolean) => {
                const isMyComment = comment.authorId === firebaseUser?.uid;
                const canDeleteComment = isMyComment || isOwnPost;
                const isEditingThis = editingCommentId === comment.id;
                const isLimitedCommentCollapsed =
                  !isMyComment &&
                  comment.moderationStatus === 'limited' &&
                  !revealedCommentIds.has(comment.id);
                const commentAuthorPrem = getAuthorPremiumState(comment.authorId);
                const commentAuthorFrame = commentAuthorPrem.active
                  ? commentAuthorPrem.customization?.frameId
                  : undefined;

                return (
                  <div
                    key={comment.id}
                    className={`flex items-start gap-2.5 rounded-xl px-3 py-2.5 border border-[var(--vs-border)] ${
                      isReply
                        ? 'bg-[var(--vs-surface)]'
                        : 'bg-[var(--vs-surface-subtle)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openAuthorProfile(comment.authorId)}
                      className="shrink-0 rounded-full cursor-pointer"
                      aria-label={`${comment.authorName} (@${comment.authorHandle})`}
                    >
                      <Avatar
                        name={comment.authorName}
                        src={comment.authorAvatarUrl}
                        preset={comment.authorAvatarPreset}
                        premiumFrame={commentAuthorFrame}
                        size="sm"
                      />
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs min-w-0 flex-wrap">
                          <button
                            type="button"
                            onClick={() => openAuthorProfile(comment.authorId)}
                            className="inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                          >
                            <span className="font-semibold text-[#0C1224] dark:text-[#F1F5FB] truncate">
                              {formatDisplayNameOnly(
                                comment.authorName,
                                t.profile.defaultCreatorName
                              )}
                            </span>
                            {!isStream && (
                              <span className="text-[#687696] dark:text-[#7081A3]">
                                @{comment.authorHandle}
                              </span>
                            )}
                          </button>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#687696] dark:text-[#7081A3] tabular-nums">
                            {formatRelativeTime(comment.createdAt, language)}
                          </span>
                          {comment.isEdited && (
                            <span className="text-[#687696] dark:text-[#7081A3] italic">
                              ({t.vibeCard.editedLabel})
                            </span>
                          )}
                          {!isReply && pinnedCommentId === comment.id && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--vs-accent-ink)]">
                              <Pin className="w-2.5 h-2.5" />
                              {isPl ? 'Przypięty' : 'Pinned'}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {isOwnPost && !isReply && !isEditingThis && (
                            <button
                              type="button"
                              aria-label={
                                pinnedCommentId === comment.id
                                  ? isPl
                                    ? 'Odepnij komentarz'
                                    : 'Unpin comment'
                                  : isPl
                                  ? 'Przypnij komentarz'
                                  : 'Pin comment'
                              }
                              onClick={() => handleTogglePinComment(comment.id)}
                              className={`p-1 rounded-lg cursor-pointer ${
                                pinnedCommentId === comment.id
                                  ? 'text-[var(--vs-accent-ink)]'
                                  : 'text-[#687696] dark:text-[#8E9EBE] hover:text-[#5B37EB] dark:hover:text-[#B8A9FF]'
                              }`}
                            >
                              {pinnedCommentId === comment.id ? (
                                <PinOff className="w-3.5 h-3.5" />
                              ) : (
                                <Pin className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          {!isEditingThis && (
                            <button
                              type="button"
                              onClick={() => {
                                setReplyTarget({
                                  parentCommentId:
                                    comment.parentCommentId || comment.id,
                                  replyToAuthorId: comment.authorId,
                                  replyToHandle: comment.authorHandle,
                                });
                                window.setTimeout(() => {
                                  commentInputRef.current?.focus();
                                }, 20);
                              }}
                              className="px-1.5 py-0.5 rounded-lg inline-flex items-center gap-1 text-[11px] font-medium text-[#687696] dark:text-[#8E9EBE] hover:text-[#5B37EB] dark:hover:text-[#B8A9FF] whitespace-nowrap cursor-pointer"
                            >
                              <CornerDownRight className="w-3 h-3" />
                              <span>{t.vibeCard.commentReplyAction}</span>
                            </button>
                          )}
                          {isMyComment && !isEditingThis && (
                            <button
                              type="button"
                              aria-label={t.vibeCard.commentEditAria}
                              onClick={() => {
                                setEditingCommentId(comment.id);
                                setEditingCommentText(comment.text);
                              }}
                              className="p-1 rounded-lg text-[#687696] dark:text-[#8E9EBE] hover:text-[#5B37EB] dark:hover:text-[#B8A9FF] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDeleteComment && (
                            <button
                              type="button"
                              aria-label={t.vibeCard.commentDeleteAria}
                              onClick={() => setConfirmDeleteCommentId(comment.id)}
                              className="p-1 rounded-lg text-[#687696] dark:text-[#8E9EBE] hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {!isMyComment && (
                            <button
                              type="button"
                              aria-label={t.vibeCard.commentReportAria}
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
                              className="p-1 rounded-lg text-[#687696] dark:text-[#8E9EBE] hover:text-rose-500 cursor-pointer"
                            >
                              <Flag className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isLimitedCommentCollapsed ? (
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[#687696] dark:text-[#8E9EBE]">
                          <span>{t.safety.limitedContentTitle}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedCommentIds((prev) =>
                                new Set(prev).add(comment.id)
                              )
                            }
                            className="font-semibold text-[var(--vs-accent-ink)] hover:underline cursor-pointer"
                          >
                            {t.safety.limitedContentRevealBtn}
                          </button>
                        </div>
                      ) : isEditingThis ? (
                        <div className="mt-2 space-y-2">
                          <input
                            type="text"
                            value={editingCommentText}
                            onChange={(e) => setEditingCommentText(e.target.value)}
                            maxLength={1200}
                            className="w-full px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#151D33] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.2)] text-[#0C1224] dark:text-[#F1F5FB]"
                          />
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              leftIcon={<Check className="w-3 h-3" />}
                              onClick={() => void handleSaveCommentEdit(comment.id)}
                            >
                              {t.vibeCard.commentSaveEdit}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditingCommentId(null);
                                setEditingCommentText('');
                              }}
                            >
                              {t.vibeCard.commentCancelEdit}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs sm:text-sm text-[#28334E] dark:text-[#D7E0F2] mt-1 leading-relaxed break-words">
                          {comment.replyToHandle && (
                            <span className="font-semibold text-[#5B37EB] dark:text-[#B8A9FF] mr-1.5">
                              @{comment.replyToHandle}
                            </span>
                          )}
                          {renderTextWithHashtags(comment.text, handleTagClick)}
                        </p>
                      )}
                    </div>
                  </div>
                );
              };

              return (
                <div key={parentComment.id} className="space-y-2">
                  {renderCommentBox(parentComment, false)}
                  {replies.length > 0 && (
                    <div className="space-y-2 pl-6 sm:pl-9">
                      {shownReplies.map((reply) => renderCommentBox(reply, true))}
                      {hiddenRepliesCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedReplyParents((prev) => {
                              const next = new Set(prev);
                              if (next.has(parentComment.id)) {
                                next.delete(parentComment.id);
                              } else {
                                next.add(parentComment.id);
                              }
                              return next;
                            })
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5B37EB] dark:text-[#B8A9FF] hover:underline px-1 cursor-pointer"
                        >
                          {isRepliesExpanded ? (
                            <>
                              <ChevronUp className="w-3 h-3" />
                              <span>{t.vibeCard.hideExtraReplies}</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3 h-3" />
                              <span>
                                {format(t.vibeCard.showMoreReplies, {
                                  count: hiddenRepliesCount,
                                })}
                              </span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {topLevelComments.length > visibleTopLevelCount && (
              <div className="pt-1 flex justify-center">
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<ChevronDown className="w-3.5 h-3.5" />}
                  onClick={() =>
                    setVisibleTopLevelCount(
                      (count) => count + TOP_LEVEL_COMMENTS_PAGE_SIZE
                    )
                  }
                >
                  {format(t.vibeCard.showMoreComments, {
                    count: topLevelComments.length - visibleTopLevelCount,
                  })}
                </Button>
              </div>
            )}
          </div>
        )}

        {commentError && commentsLoaded && (
          <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
            {commentError}
          </p>
        )}

        {replyTarget && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#6D4AFF]/10 dark:bg-[#6D4AFF]/18 text-xs text-[#5B37EB] dark:text-[#B8A9FF]">
            <span className="inline-flex items-center gap-1.5 font-medium truncate">
              <CornerDownRight className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {format(t.vibeCard.commentReplyingTo, {
                  handle: replyTarget.replyToHandle,
                })}
              </span>
            </span>
            <button
              type="button"
              aria-label={t.vibeCard.commentCancelReplyAria}
              onClick={() => setReplyTarget(null)}
              className="p-0.5 rounded hover:bg-[#6D4AFF]/15 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {commentPolicyBlock ? (
          <p className="text-xs text-[#687696] dark:text-[#8E9EBE] px-3 py-2.5 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[#DCE3F0]/80 dark:border-[rgba(184,169,255,0.12)]">
            {commentPolicyBlock}
          </p>
        ) : (
          <form onSubmit={handleAddComment} className="flex items-center gap-2">
            <input
              ref={commentInputRef}
              type="text"
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder={t.vibeCard.commentPlaceholder}
              maxLength={1200}
              className="flex-1 min-h-[40px] px-3.5 py-2 rounded-full text-xs sm:text-sm bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] border border-[var(--vs-border)] focus:outline-none focus:ring-2 focus:ring-[var(--vs-accent)]/70"
            />
            <Button
              type="submit"
              size="sm"
              isLoading={commentSubmitting}
              disabled={!commentInput.trim()}
              leftIcon={<Send className="w-3.5 h-3.5" />}
            >
              {t.vibeCard.commentSubmit}
            </Button>
          </form>
        )}
      </div>
    ) : null;

  return (
    <>
      {isStream ? (
        <article className="-mx-3.5 sm:mx-0 bg-transparent sm:rounded-2xl sm:border sm:border-[var(--vs-border)]/75 sm:bg-[var(--vs-surface)] overflow-visible relative group">
          {/* Stream Header above body ONLY when post has no photo/video */}
          {!hasStreamMedia && (
            <div className="px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => openAuthorProfile(item.authorId)}
                  className={
                    authorHasActiveMoment
                      ? 'shrink-0 rounded-full p-[1.5px] bg-gradient-to-tr from-[var(--vs-accent)] via-[#8CC8FF] to-[var(--vs-mint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] cursor-pointer'
                      : 'shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] cursor-pointer'
                  }
                  aria-label={safeAuthorDisplayName}
                >
                  {authorHasActiveMoment ? (
                    <div className="rounded-full bg-[var(--vs-bg)] p-[1.5px]">
                      <Avatar
                        name={safeAuthorDisplayName}
                        src={item.authorAvatarUrl}
                        preset={item.authorAvatarPreset}
                        premiumFrame={authorPremiumFrame}
                        size="sm"
                      />
                    </div>
                  ) : (
                    <Avatar
                      name={safeAuthorDisplayName}
                      src={item.authorAvatarUrl}
                      preset={item.authorAvatarPreset}
                      premiumFrame={authorPremiumFrame}
                      size="sm"
                    />
                  )}
                </button>
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => openAuthorProfile(item.authorId)}
                    className="flex items-center gap-1.5 min-w-0 hover:underline cursor-pointer text-left leading-tight"
                  >
                    <span className="text-[13.5px] font-bold text-[var(--vs-ink)] truncate">
                      {safeAuthorDisplayName}
                    </span>
                  </button>
                  {streamSubtitle && (
                    <p className="text-[11.5px] text-[var(--vs-ink-muted)] truncate leading-tight mt-0.5">
                      {streamSubtitle}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!isOwnPost && item.authorId && (
                  <button
                    type="button"
                    disabled={isFollowBusy}
                    onClick={() => void handleFollowToggle()}
                    className={`min-h-[32px] px-3.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      isFollowing
                        ? 'bg-transparent border-[var(--vs-border)] text-[var(--vs-ink-secondary)]'
                        : isRequested
                        ? 'bg-[var(--vs-surface-subtle)] border-[var(--vs-border)] text-[var(--vs-ink-muted)]'
                        : 'bg-[var(--vs-surface-subtle)] border-[var(--vs-border)] text-[var(--vs-ink)] hover:bg-[var(--vs-surface-hover)]'
                    }`}
                  >
                    {isFollowing
                      ? t.vibeCard.followingAction
                      : isRequested
                      ? t.vibeCard.followRequestedAction
                      : t.vibeCard.followAction}
                  </button>
                )}

                {overflowItems.length > 0 && (
                  <DropdownMenu
                    align="right"
                    items={overflowItems}
                    trigger={({ isOpen, toggle, triggerRef, menuId }) => (
                      <button
                        ref={triggerRef}
                        type="button"
                        aria-label={t.vibeCard.moreAria}
                        title={t.vibeCard.moreAria}
                        aria-haspopup="menu"
                        aria-expanded={isOpen}
                        aria-controls={isOpen ? menuId : undefined}
                        onClick={toggle}
                        className="min-h-[36px] min-w-[36px] rounded-full inline-flex items-center justify-center shrink-0 bg-transparent text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] cursor-pointer"
                      >
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 18 18"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M3.25 6.5H14.75M3.25 11.5H14.75"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                          />
                        </svg>
                      </button>
                    )}
                  />
                )}
              </div>
            </div>
          )}

          {item.moderationStatus === 'hidden' && (
            <div className="mx-3.5 sm:mx-4 mb-2.5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{t.safety.hiddenByModeratorNotice}</span>
            </div>
          )}

          {isLimitedCollapsed ? (
            <div className="mx-3.5 sm:mx-4 mb-3 p-4 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-2.5">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[var(--vs-ink)]">
                    {t.safety.limitedContentTitle}
                  </p>
                  <p className="text-xs text-[var(--vs-ink-secondary)]">
                    {t.safety.limitedContentDesc}
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Eye className="w-3.5 h-3.5" />}
                onClick={() => setRevealedLimited(true)}
              >
                {t.safety.limitedContentRevealBtn}
              </Button>
            </div>
          ) : (
            <>
              {/* Edge-to-Edge Media Stage with Overlaid Header */}
              {hasStreamMedia && resolvedMediaSrc ? (
                <div
                  className="relative w-full bg-[#060913] select-none sm:rounded-t-2xl"
                  onClick={handleStreamMediaTap}
                >
                  <div className="overflow-hidden sm:rounded-t-2xl">
                    {isVideoMedia ? (
                      <video
                        src={resolvedMediaSrc}
                        poster={item.posterUrl}
                        autoPlay
                        loop
                        muted={mediaMuted}
                        playsInline
                        preload="metadata"
                        onError={() => setMediaError(true)}
                        className="w-full min-h-[160px] max-h-[580px] object-cover block cursor-pointer"
                      />
                    ) : (
                      <img
                        src={resolvedMediaSrc}
                        alt={item.title || t.vibeCard.mediaAlt}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() => setMediaError(true)}
                        className="w-full min-h-[160px] max-h-[580px] object-cover block cursor-pointer"
                      />
                    )}
                  </div>

                  {/* Author Avatar + Display Name + Follow + 2-Bar Menu Overlaid on Photo */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute top-0 inset-x-0 z-20 px-3.5 sm:px-4 pt-3 pb-7 bg-gradient-to-b from-black/75 via-black/35 to-transparent flex items-center justify-between gap-2.5 sm:rounded-t-2xl"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => openAuthorProfile(item.authorId)}
                        className={
                          authorHasActiveMoment
                            ? 'shrink-0 rounded-full p-[1.5px] bg-gradient-to-tr from-[var(--vs-accent)] via-[#8CC8FF] to-[var(--vs-mint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer'
                            : 'shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer'
                        }
                        aria-label={safeAuthorDisplayName}
                      >
                        {authorHasActiveMoment ? (
                          <div className="rounded-full bg-[#060913] p-[1.5px]">
                            <Avatar
                              name={safeAuthorDisplayName}
                              src={item.authorAvatarUrl}
                              preset={item.authorAvatarPreset}
                              premiumFrame={authorPremiumFrame}
                              size="sm"
                            />
                          </div>
                        ) : (
                          <Avatar
                            name={safeAuthorDisplayName}
                            src={item.authorAvatarUrl}
                            preset={item.authorAvatarPreset}
                            premiumFrame={authorPremiumFrame}
                            size="sm"
                          />
                        )}
                      </button>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => openAuthorProfile(item.authorId)}
                          className="flex items-center gap-1.5 min-w-0 hover:underline cursor-pointer text-left leading-tight"
                        >
                          <span className="text-[13.5px] font-bold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] truncate">
                            {safeAuthorDisplayName}
                          </span>
                        </button>
                        {streamSubtitle && (
                          <p className="text-[11px] text-white/85 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] truncate leading-tight mt-0.5">
                            {streamSubtitle}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!isOwnPost && item.authorId && (
                        <button
                          type="button"
                          disabled={isFollowBusy}
                          onClick={() => void handleFollowToggle()}
                          className={`min-h-[32px] px-3.5 py-1 rounded-lg text-xs font-semibold border backdrop-blur-md transition-colors cursor-pointer ${
                            isFollowing
                              ? 'bg-white/20 border-white/40 text-white hover:bg-white/30'
                              : isRequested
                              ? 'bg-black/35 border-white/30 text-white/80'
                              : 'bg-black/40 border-white/55 text-white hover:bg-white/20'
                          }`}
                        >
                          {isFollowing
                            ? t.vibeCard.followingAction
                            : isRequested
                            ? t.vibeCard.followRequestedAction
                            : t.vibeCard.followAction}
                        </button>
                      )}

                      {overflowItems.length > 0 && (
                        <DropdownMenu
                          align="right"
                          items={overflowItems}
                          trigger={({ isOpen, toggle, triggerRef, menuId }) => (
                            <button
                              ref={triggerRef}
                              type="button"
                              aria-label={t.vibeCard.moreAria}
                              title={t.vibeCard.moreAria}
                              aria-haspopup="menu"
                              aria-expanded={isOpen}
                              aria-controls={isOpen ? menuId : undefined}
                              onClick={toggle}
                              className="min-h-[38px] min-w-[38px] rounded-full inline-flex items-center justify-center shrink-0 bg-transparent text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] hover:bg-white/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                            >
                              <svg
                                width="18"
                                height="18"
                                viewBox="0 0 18 18"
                                fill="none"
                                aria-hidden="true"
                              >
                                <path
                                  d="M3.25 6.5H14.75M3.25 11.5H14.75"
                                  stroke="currentColor"
                                  strokeWidth="1.85"
                                  strokeLinecap="round"
                                />
                              </svg>
                            </button>
                          )}
                        />
                      )}
                    </div>
                  </div>

                  {doubleTapHeartVisible && (
                    <div
                      className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
                      aria-hidden="true"
                    >
                      <span className="vs-heart-pop inline-flex items-center justify-center rounded-full bg-black/25 p-4 backdrop-blur-xs">
                        <Heart className="w-16 h-16 text-rose-500 fill-rose-500 drop-shadow-xl" />
                      </span>
                    </div>
                  )}

                  {isVideoMedia && (
                    <button
                      type="button"
                      aria-label={mediaMuted ? 'Włącz dźwięk' : 'Wycisz'}
                      onClick={(e) => {
                        e.stopPropagation();
                        setMediaMuted((m) => !m);
                      }}
                      className="absolute bottom-3 right-3 z-10 w-8 h-8 rounded-full bg-black/60 backdrop-blur-sm text-white inline-flex items-center justify-center hover:bg-black/75 transition-colors cursor-pointer"
                    >
                      {mediaMuted ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              ) : item.backdropVariant !== 'none' ? (
                <div
                  className={`w-full px-5 py-8 border-y border-[var(--vs-border)]/70 flex items-center justify-between gap-4 ${BACKDROP_STYLES[item.backdropVariant]}`}
                  onClick={handleStreamMediaTap}
                >
                  <p className="font-display text-lg sm:text-xl font-semibold text-[var(--vs-ink)] leading-snug">
                    {item.title || item.content}
                  </p>
                  {item.format === 'clip' && onOpenClips && (
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<Film className="w-3.5 h-3.5" />}
                      onClick={onOpenClips}
                    >
                      {t.vibeCard.openInClips}
                    </Button>
                  )}
                </div>
              ) : null}

              {/* Clean Single-Row Action Bar */}
              <div className="px-3.5 sm:px-4 pt-2 pb-1 flex items-center gap-3 sm:gap-4">
                <PostReactionButton
                  userId={firebaseUser?.uid}
                  postId={item.id}
                  likedByMe={effectiveLikedByMe}
                  likesCountLabel={formatCompactCount(effectiveLikesCount, t.time.locale)}
                  variant="stream"
                  onToggleLike={() => handleHeartToggle(false)}
                />

                <button
                  type="button"
                  aria-label={t.vibeCard.commentsAria}
                  aria-expanded={isPost ? commentsOpen : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleToggleComments();
                  }}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 pr-1 text-[13px] font-semibold tabular-nums transition-colors cursor-pointer ${
                    commentsOpen
                      ? 'text-[var(--vs-accent-ink)]'
                      : 'text-[var(--vs-ink)] hover:opacity-80'
                  }`}
                >
                  <MessageCircle className="w-[21px] h-[21px]" strokeWidth={1.9} />
                  <span>{formatCompactCount(item.commentsCount, t.time.locale)}</span>
                </button>

                <button
                  type="button"
                  aria-label={t.vibeCard.shareAria}
                  onClick={(e) => {
                    e.stopPropagation();
                    setShareSheetOpen(true);
                  }}
                  className="min-h-[44px] inline-flex items-center gap-1.5 pr-1 text-[13px] font-semibold tabular-nums text-[var(--vs-ink)] hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <Send className="w-[20px] h-[20px]" strokeWidth={1.85} />
                  <span>{formatCompactCount(effectiveSharesCount, t.time.locale)}</span>
                </button>

                <button
                  type="button"
                  aria-label={
                    effectiveBookmarked
                      ? t.vibeCard.removeBookmarkAria
                      : t.vibeCard.addBookmarkAria
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    handleBookmark();
                  }}
                  className={`ml-auto min-h-[44px] inline-flex items-center gap-1.5 pl-2 text-[13px] font-semibold tabular-nums transition-colors cursor-pointer ${
                    effectiveBookmarked
                      ? 'text-[var(--vs-accent-ink)]'
                      : 'text-[var(--vs-ink)] hover:opacity-80'
                  }`}
                >
                  <Bookmark
                    className="w-[21px] h-[21px]"
                    strokeWidth={1.9}
                    fill={effectiveBookmarked ? 'currentColor' : 'none'}
                  />
                  <span>{formatCompactCount(effectiveSavesCount, t.time.locale)}</span>
                </button>
              </div>

              {/* Inline Handle + Caption + More + Quiet Date */}
              <div className="px-3.5 sm:px-4 pb-3.5 pt-0.5 space-y-1">
                <div className="text-[13.5px] text-[var(--vs-ink)] leading-snug break-words">
                  <p className={shouldClampCaption ? 'line-clamp-2' : 'whitespace-pre-wrap'}>
                    <button
                      type="button"
                      onClick={() => openAuthorProfile(item.authorId)}
                      className="font-bold text-[var(--vs-ink)] hover:underline mr-1.5 cursor-pointer"
                    >
                      {safeAuthorDisplayName}
                    </button>
                    {item.title ? (
                      <span className="font-semibold mr-1.5">{item.title}</span>
                    ) : null}
                    <span className="text-[var(--vs-ink-secondary)] dark:text-[#DCE4F4]">
                      {renderedContent}
                    </span>
                  </p>
                  {shouldClampCaption && (
                    <button
                      type="button"
                      onClick={() => setCaptionExpanded(true)}
                      className="text-xs font-medium text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] cursor-pointer mt-0.5"
                    >
                      ... {moreCaptionLabel}
                    </button>
                  )}
                </div>

                {(!shouldClampCaption || !isStream) && extraHashtags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    {extraHashtags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleTagClick(tag)}
                        className="font-medium text-[var(--vs-accent-ink)] hover:underline cursor-pointer"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                )}

                <p className="text-[11.5px] text-[var(--vs-ink-muted)] pt-0.5">
                  <time
                    dateTime={item.createdAt}
                    title={formatFullDateTime(item.createdAt, language)}
                  >
                    {formatStreamDate(item.createdAt, t.time.locale) ||
                      formatRelativeTime(item.createdAt, language)}
                  </time>
                </p>
              </div>
              {commentsSection}
            </>
          )}
        </article>
      ) : (
        <Card
          padding="none"
          className="overflow-hidden relative group transition-colors duration-150 hover:border-[var(--vs-border-strong)]"
        >
          {/* Card Header */}
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => openAuthorProfile(item.authorId)}
              className={
                authorHasActiveMoment
                  ? 'shrink-0 rounded-full p-[1.5px] bg-gradient-to-tr from-[var(--vs-accent)] via-[#8CC8FF] to-[var(--vs-mint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] cursor-pointer'
                  : 'shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] cursor-pointer'
              }
              aria-label={safeAuthorDisplayName}
            >
              {authorHasActiveMoment ? (
                <div className="rounded-full bg-[var(--vs-bg)] p-[1.5px]">
                  <Avatar
                    name={safeAuthorDisplayName}
                    src={item.authorAvatarUrl}
                    preset={item.authorAvatarPreset}
                    premiumFrame={authorPremiumFrame}
                    size="md"
                  />
                </div>
              ) : (
                <Avatar
                  name={safeAuthorDisplayName}
                  src={item.authorAvatarUrl}
                  preset={item.authorAvatarPreset}
                  premiumFrame={authorPremiumFrame}
                  size="md"
                />
              )}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => openAuthorProfile(item.authorId)}
                  className="inline-flex items-center gap-1.5 min-w-0 hover:underline cursor-pointer text-left"
                >
                  <span className="text-sm font-semibold text-[var(--vs-ink)] truncate">
                    {safeAuthorDisplayName}
                  </span>
                  <span className="text-xs text-[var(--vs-ink-muted)] truncate">
                    @{item.authorHandle}
                  </span>
                </button>
                {!isOwnPost && item.authorId && (
                  <button
                    type="button"
                    disabled={isFollowBusy}
                    onClick={() => void handleFollowToggle()}
                    className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer ${
                      isFollowing
                        ? 'text-[var(--vs-mint)]'
                        : isRequested
                        ? 'text-[var(--vs-ink-muted)]'
                        : 'text-[var(--vs-accent-ink)] hover:underline'
                    }`}
                  >
                    <span aria-hidden="true">·</span>
                    {isFollowing ? (
                      <>
                        <UserCheck className="w-3 h-3" />
                        <span>{t.vibeCard.followingAction}</span>
                      </>
                    ) : isRequested ? (
                      <span>{t.vibeCard.followRequestedAction}</span>
                    ) : (
                      <>
                        <UserPlus className="w-3 h-3" />
                        <span>{t.vibeCard.followAction}</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-[var(--vs-ink-muted)] mt-0.5 tabular-nums flex-wrap">
                <span className="inline-flex items-center gap-1">
                  <VisibilityIcon className="w-3 h-3" />
                  <span>{visibilityLabel}</span>
                </span>
                <span aria-hidden="true">·</span>
                <time
                  dateTime={item.createdAt}
                  title={formatFullDateTime(item.createdAt, language)}
                >
                  {formatRelativeTime(item.createdAt, language)}
                </time>
                {item.isEdited && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="italic">{t.vibeCard.editedLabel}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Overflow Menu */}
          {overflowItems.length > 0 && (
            <div className="shrink-0">
              <DropdownMenu
                align="right"
                items={overflowItems}
                trigger={({ isOpen, toggle, triggerRef, menuId }) => (
                  <button
                    ref={triggerRef}
                    type="button"
                    aria-label={t.vibeCard.moreAria}
                    title={t.vibeCard.moreAria}
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    aria-controls={isOpen ? menuId : undefined}
                    onClick={toggle}
                    className="min-h-[38px] min-w-[38px] rounded-full inline-flex items-center justify-center shrink-0 bg-transparent text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)] hover:text-[var(--vs-ink)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] cursor-pointer"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                )}
              />
            </div>
          )}
        </div>

        {item.moderationStatus === 'hidden' && (
          <div className="mx-4 mb-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{t.safety.hiddenByModeratorNotice}</span>
          </div>
        )}

        {isLimitedCollapsed ? (
          <div className="mx-4 mb-4 p-4 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-2.5">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[var(--vs-ink)]">
                  {t.safety.limitedContentTitle}
                </p>
                <p className="text-xs text-[var(--vs-ink-secondary)]">
                  {t.safety.limitedContentDesc}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Eye className="w-3.5 h-3.5" />}
              onClick={() => setRevealedLimited(true)}
            >
              {t.safety.limitedContentRevealBtn}
            </Button>
          </div>
        ) : (
          <>
            {!isOwnPost && recommendationReasons && recommendationReasons.length > 0 && (
              <div className="px-4 pb-2.5">
                <RecommendationReasonNotice
                  reasons={recommendationReasons}
                  primaryTopic={primaryTopic}
                  authorHandle={item.authorHandle}
                  onNotInterested={() => void markItemNotInterested(item.id)}
                  onHideTopic={(topic) => void hideTopicPreference(topic)}
                  onMuteCreator={() =>
                    void muteCreatorRecommendations(item.authorId, item.authorHandle)
                  }
                  onOpenPreferences={onOpenRecommendationPreferences}
                />
              </div>
            )}

            {/* Photo-First Edge-to-Edge Visual Stage */}
            {item.mediaPreviewUrl && !mediaError && (
              <button
                type="button"
                onClick={() => setImageZoomOpen(true)}
                aria-label={t.vibeCard.imageZoomAlt}
                className="block w-full overflow-hidden bg-[var(--vs-surface-subtle)] border-y border-[var(--vs-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vs-accent)] cursor-zoom-in"
              >
                <img
                  src={item.mediaPreviewUrl}
                  alt={item.title || t.vibeCard.mediaAlt}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setMediaError(true)}
                  className="w-full max-h-[540px] object-cover transition-transform duration-300 group-hover:scale-[1.008]"
                />
              </button>
            )}

            {/* Atmospheric Backdrop for Text Posts without Photo */}
            {item.backdropVariant !== 'none' && (!item.mediaPreviewUrl || mediaError) && (
              <div
                className={`mx-4 rounded-2xl border border-[var(--vs-border)] px-4 py-3.5 flex items-center justify-between gap-4 ${BACKDROP_STYLES[item.backdropVariant]}`}
              >
                <div className="text-xs text-[var(--vs-ink-secondary)]">
                  {item.format === 'clip'
                    ? t.vibeCard.clipBackdropHint
                    : t.vibeCard.postBackdropHint}
                </div>
                {item.format === 'clip' && onOpenClips && (
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Film className="w-3.5 h-3.5" />}
                    onClick={onOpenClips}
                  >
                    {t.vibeCard.openInClips}
                  </Button>
                )}
              </div>
            )}

            {/* Instagram-style Engagement Icon Row */}
            {isPost && (
              <div className="px-4 pt-3 pb-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <PostReactionButton
                    userId={firebaseUser?.uid}
                    postId={item.id}
                    likedByMe={effectiveLikedByMe}
                    likesCountLabel={String(effectiveLikesCount)}
                    variant="card"
                    onToggleLike={() => handleHeartToggle(false)}
                  />

                  <button
                    type="button"
                    aria-label={t.vibeCard.commentsAria}
                    aria-expanded={commentsOpen}
                    onClick={() => void handleToggleComments()}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      commentsOpen
                        ? 'text-[var(--vs-accent-ink)] bg-[var(--vs-accent-soft)]'
                        : 'text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)]'
                    }`}
                  >
                    <MessageCircle className="w-[21px] h-[21px]" strokeWidth={1.85} />
                    <span>{item.commentsCount}</span>
                  </button>

                  <button
                    type="button"
                    aria-label={t.vibeCard.shareAria}
                    onClick={() => setShareSheetOpen(true)}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer"
                  >
                    <Share2 className="w-[19px] h-[19px]" strokeWidth={1.85} />
                    <span>{formatCompactCount(effectiveSharesCount, t.time.locale)}</span>
                  </button>
                </div>

                <button
                  type="button"
                  aria-label={
                    effectiveBookmarked
                      ? t.vibeCard.removeBookmarkAria
                      : t.vibeCard.addBookmarkAria
                  }
                  onClick={handleBookmark}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                    effectiveBookmarked
                      ? 'text-[var(--vs-accent-ink)]'
                      : 'text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)]'
                  }`}
                >
                  <Bookmark
                    className="w-[20px] h-[20px]"
                    strokeWidth={1.85}
                    fill={effectiveBookmarked ? 'currentColor' : 'none'}
                  />
                  <span>{formatCompactCount(effectiveSavesCount, t.time.locale)}</span>
                </button>
              </div>
            )}

            {/* Caption & Hashtags */}
            <div className="px-4 pb-4 pt-1.5 space-y-1.5">
              {item.title && (
                <h3 className="font-display text-[15px] sm:text-base font-semibold text-[var(--vs-ink)] text-balance">
                  {item.title}
                </h3>
              )}
              <p className="text-sm text-[var(--vs-ink-secondary)] dark:text-[#D7E0F2] leading-relaxed whitespace-pre-wrap break-words">
                <button
                  type="button"
                  onClick={() => openAuthorProfile(item.authorId)}
                  className="font-semibold text-[var(--vs-ink)] hover:underline mr-1.5 cursor-pointer"
                >
                  @{item.authorHandle}
                </button>
                {renderedContent}
              </p>

              {extraHashtags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-xs">
                  {extraHashtags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleTagClick(tag)}
                      className="font-medium text-[var(--vs-accent-ink)] hover:underline cursor-pointer"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* Expandable Comments Drawer */}
        {commentsSection}
      </Card>
      )}

      {/* Edit Post Modal */}
      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title={t.vibeCard.editModalTitle}
        description={t.vibeCard.editModalDesc}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" form={`edit-post-form-${item.id}`} isLoading={isSavingEdit}>
              {t.vibeCard.editSaveBtn}
            </Button>
          </>
        }
      >
        <form id={`edit-post-form-${item.id}`} onSubmit={handleSaveEdit} className="space-y-4">
          <Input
            id={`edit-title-${item.id}`}
            label={t.create.titleLabel}
            placeholder={t.create.titlePlaceholderPost}
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            maxLength={160}
          />

          <Textarea
            id={`edit-content-${item.id}`}
            label={t.create.contentLabelPost}
            placeholder={t.create.contentPlaceholder}
            value={editContent}
            onChange={(e) => {
              setEditContent(e.target.value);
              if (editError) setEditError(null);
            }}
            rightMeta={`${editContent.length}/3000`}
            maxLength={3000}
          />

          <Input
            id={`edit-hashtags-${item.id}`}
            label={t.create.hashtagsLabel}
            placeholder={t.create.hashtagsPlaceholder}
            hint={t.create.hashtagsHint}
            value={editHashtags}
            onChange={(e) => setEditHashtags(e.target.value)}
          />

          <Select
            id={`edit-visibility-${item.id}`}
            label={t.create.visibilityLabel}
            value={editVisibility}
            onChange={(e) => setEditVisibility(e.target.value as VibeVisibility)}
            options={[
              ...(profile?.isPrivate
                ? []
                : [{ value: 'space', label: t.create.visibilitySpace }]),
              { value: 'followers', label: t.create.visibilityFollowers },
              { value: 'draft', label: t.create.visibilityDraft },
            ]}
          />

          <Select
            id={`edit-backdrop-${item.id}`}
            label={t.create.backdropLabel}
            value={editBackdrop}
            onChange={(e) =>
              setEditBackdrop(e.target.value as VibeItem['backdropVariant'])
            }
            options={[
              { value: 'violet-blue', label: t.create.backdropOptions['violet-blue'] },
              { value: 'mint-navy', label: t.create.backdropOptions['mint-navy'] },
              { value: 'lavender-mist', label: t.create.backdropOptions['lavender-mist'] },
              { value: 'none', label: t.create.backdropOptions.none },
            ]}
          />

          <div className="space-y-2">
            <span className="block text-sm font-medium text-[#0C1224] dark:text-[#F1F5FB]">
              {t.create.mediaLabel}
            </span>
            {editMediaPreview && (
              <div className="relative overflow-hidden rounded-xl border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.16)]">
                <img
                  src={editMediaPreview}
                  alt={t.vibeCard.mediaAlt}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-48 object-cover"
                />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#EEF2FA] dark:bg-[#151D33] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.16)] text-xs font-medium text-[#0C1224] dark:text-[#F1F5FB] cursor-pointer">
                <ImagePlus className="w-4 h-4 text-[#5B37EB] dark:text-[#B8A9FF]" />
                <span>{editMediaFile ? editMediaFile.name : t.create.chooseFile}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleEditMediaChange}
                  className="sr-only"
                />
              </label>
              {editMediaPreview && (
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<X className="w-3.5 h-3.5" />}
                  onClick={handleRemoveEditMedia}
                >
                  {t.create.removeImage}
                </Button>
              )}
            </div>
          </div>

          {editError && (
            <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
              {editError}
            </p>
          )}
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title={t.vibeCard.deleteModalTitle}
        description={t.vibeCard.deleteModalDesc}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDeleteOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button
              variant="danger"
              isLoading={isDeleting}
              onClick={() => void handleConfirmDelete()}
            >
              {t.vibeCard.deleteModalConfirm}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#465473] dark:text-[#9FB0CF]">
          {format(t.vibeCard.deleteModalBody, { title: itemPreviewTitle })}
        </p>
      </Modal>

      {/* Delete Comment Confirmation Modal */}
      <Modal
        isOpen={Boolean(confirmDeleteCommentId)}
        onClose={() => setConfirmDeleteCommentId(null)}
        title={t.vibeCard.commentDeleteConfirmTitle}
        description={t.vibeCard.commentDeleteConfirmDesc}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDeleteCommentId(null)}>
              {t.common.cancel}
            </Button>
            <Button
              variant="danger"
              isLoading={isDeletingComment}
              onClick={() => void handleConfirmDeleteComment()}
            >
              {t.vibeCard.commentDeleteConfirmBtn}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#465473] dark:text-[#9FB0CF]">
          {t.vibeCard.commentDeleteConfirmDesc}
        </p>
      </Modal>

      {/* Block User Confirmation Modal */}
      <Modal
        isOpen={confirmBlockOpen}
        onClose={() => setConfirmBlockOpen(false)}
        title={format(t.vibeCard.blockModalTitle, { handle: item.authorHandle })}
        description={format(t.vibeCard.blockModalDesc, { handle: item.authorHandle })}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmBlockOpen(false)}>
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
        <p className="text-sm text-[#465473] dark:text-[#9FB0CF]">
          {item.authorName} (@{item.authorHandle})
        </p>
      </Modal>

      {/* Content Report Modal */}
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

      {/* Photo Zoom Lightbox Modal */}
      {item.mediaPreviewUrl && !mediaError && (
        <Modal
          isOpen={imageZoomOpen}
          onClose={() => setImageZoomOpen(false)}
          title={item.title || item.authorName}
          footer={
            <Button variant="secondary" onClick={() => setImageZoomOpen(false)}>
              {t.vibeCard.closeImageAria}
            </Button>
          }
        >
          <div className="overflow-hidden rounded-2xl bg-[#080C17]">
            <img
              src={item.mediaPreviewUrl}
              alt={item.title || t.vibeCard.imageZoomAlt}
              referrerPolicy="no-referrer"
              className="w-full max-h-[70vh] object-contain mx-auto"
            />
          </div>
        </Modal>
      )}
      {/* Privacy-aware Post Share Sheet */}
      <PostShareSheet
        isOpen={shareSheetOpen}
        onClose={() => setShareSheetOpen(false)}
        item={item}
        onCopyLink={copyPostLink}
        onShareLink={sharePostLink}
        onRepostWithComment={(post, commentary) => {
          const shareUrl = `${window.location.origin}/home?post=${encodeURIComponent(post.id)}`;
          const quote = [
            commentary,
            `„${(post.title || post.content).slice(0, 180)}” — @${post.authorHandle}`,
            shareUrl,
          ]
            .filter(Boolean)
            .join('\n\n');
          openComposerWithPreset({
            content: quote,
            hashtags: post.hashtags.slice(0, 5),
            mood: post.mood,
          });
        }}
        onSendDirectMessage={() => navigateToPath('/messages')}
        onShareToStory={() => navigateToPath('/create')}
      />
    </>
  );
});
