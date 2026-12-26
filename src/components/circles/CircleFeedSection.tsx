import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sanitizeSafeMediaHref } from '../../utils/safeUrl';
import {
  Bookmark,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Globe,
  HelpCircle,
  ImagePlus,
  Lock,
  Megaphone,
  MessageSquare,
  MessageSquareOff,
  MoreHorizontal,
  Paperclip,
  Pin,
  PieChart,
  Reply,
  Send,
  Share2,
  ShieldAlert,
  Smile,
  Star,
  ThumbsUp,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Input, Select, Textarea } from '../ui/FormControls';
import { useToast } from '../../context/ToastContext';
import {
  addCircleComment,
  createCirclePost,
  deleteCircleComment,
  deleteCirclePost,
  subscribePostComments,
  toggleCircleCommentReaction,
  toggleCirclePostReaction,
  toggleCirclePostSaved,
  togglePinCircleComment,
  updateCircleComment,
  updateCirclePost,
  uploadCircleImageFile,
} from '../../services/circles/circleRepository';
import {
  uploadCircleFileBinary,
  validateCircleFile,
} from '../../services/circles/circle2Repository';
import {
  getCirclePrivacyLabel,
  isCircleStaffRole,
  type CircleCommentRecord,
  type CircleMemberRecord,
  type CirclePostAttachment,
  type CirclePostMediaItem,
  type CirclePostRecord,
  type CirclePostType,
  type CircleRecord,
} from '../../types/circles';
import { AuroraUserAvatar } from './CircleAuroraPrimitives';

interface CircleFeedSectionProps {
  circle: CircleRecord;
  posts: CirclePostRecord[];
  members?: CircleMemberRecord[];
  currentUser: {
    uid: string;
    displayName: string;
    handle: string;
    avatarUrl?: string;
    avatarPreset?: string;
  };
  myMember: CircleMemberRecord | null;
  isPl: boolean;
  filterFeaturedOnly?: boolean;
  onReportPost: (postId: string) => void;
  onReportComment?: (commentId: string) => void;
  onOpenPollsTab?: () => void;
  onOpenEventsTab?: () => void;
  onNavigateProfile?: (uid: string) => void;
}

const POST_TYPE_LABELS: Record<CirclePostType, { pl: string; en: string }> = {
  text: { pl: 'Tekst', en: 'Text' },
  photo: { pl: 'Zdjęcie', en: 'Photo' },
  video: { pl: 'Wideo', en: 'Video' },
  announcement: { pl: 'Ogłoszenie', en: 'Announcement' },
  event: { pl: 'Wydarzenie', en: 'Event' },
  poll: { pl: 'Ankieta', en: 'Poll' },
  question: { pl: 'Pytanie', en: 'Question' },
  shared: { pl: 'Udostępniony', en: 'Shared' },
};

const POST_TYPE_TONE: Partial<Record<CirclePostType, string>> = {
  announcement: 'text-[#8B5CF6] dark:text-[#A78BFA]',
  question: 'text-[#4C74F5] dark:text-[#648BFF]',
  event: 'text-[#059669] dark:text-[#34D399]',
  poll: 'text-[#D97706] dark:text-[#FBBF24]',
};

const REACTION_OPTIONS = [
  { emoji: '👍', labelPl: 'Lubię to', labelEn: 'Like' },
  { emoji: '❤️', labelPl: 'Super', labelEn: 'Love' },
  { emoji: '😂', labelPl: 'Haha', labelEn: 'Haha' },
  { emoji: '😮', labelPl: 'Wow', labelEn: 'Wow' },
  { emoji: '😢', labelPl: 'Przykro', labelEn: 'Sad' },
  { emoji: '🔥', labelPl: 'Ogień', labelEn: 'Fire' },
];

const COMMENT_REACTIONS = ['👍', '❤️', '😂', '😮', '🔥'];

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function summarizeReactions(reactions: Record<string, string> | undefined) {
  const counts = new Map<string, number>();
  let total = 0;
  if (!reactions) return { top: [] as Array<[string, number]>, total: 0 };
  Object.values(reactions).forEach((emoji) => {
    if (!emoji) return;
    counts.set(emoji, (counts.get(emoji) || 0) + 1);
    total += 1;
  });
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  return { top, total };
}

function renderFormattedText(text: string, members?: CircleMemberRecord[]) {
  const parts = text.split(/(@[a-zA-Z0-9._-]+)/g);
  return parts.map((part, i) => {
    if (part.startsWith('@') && part.length > 1) {
      const handle = part.slice(1).toLowerCase();
      const matched = members?.some((m) => m.handle.toLowerCase() === handle);
      return (
        <span
          key={i}
          className={
            matched
              ? 'font-semibold text-[var(--vs-accent-ink)]'
              : 'font-medium text-[var(--vc-violet)]'
          }
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

function PostCommentsDrawer({
  circleId,
  postId,
  commentsDisabled,
  members,
  currentUser,
  isStaff,
  isMember,
  isPl,
  onReportComment,
  onNavigateProfile,
}: {
  circleId: string;
  postId: string;
  commentsDisabled?: boolean;
  members: CircleMemberRecord[];
  currentUser: CircleFeedSectionProps['currentUser'];
  isStaff: boolean;
  isMember: boolean;
  isPl: boolean;
  onReportComment?: (commentId: string) => void;
  onNavigateProfile?: (uid: string) => void;
}) {
  const { showToast } = useToast();
  const [comments, setComments] = useState<CircleCommentRecord[]>([]);
  const [sortMode, setSortMode] = useState<'newest' | 'oldest' | 'popular'>('newest');
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<CircleCommentRecord | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [reactPickerId, setReactPickerId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = subscribePostComments(circleId, postId, setComments);
    return () => unsub();
  }, [circleId, postId]);

  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return members
      .filter(
        (m) =>
          m.displayName.toLowerCase().includes(q) || m.handle.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [members, mentionQuery]);

  const sortComments = (list: CircleCommentRecord[]) => {
    const copy = [...list];
    copy.sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
      if (sortMode === 'popular') {
        const ac = Object.keys(a.reactions || {}).length;
        const bc = Object.keys(b.reactions || {}).length;
        if (bc !== ac) return bc - ac;
      }
      if (sortMode === 'oldest') return a.createdAt.localeCompare(b.createdAt);
      return b.createdAt.localeCompare(a.createdAt);
    });
    return copy;
  };

  const topLevel = useMemo(
    () => sortComments(comments.filter((c) => !c.parentCommentId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [comments, sortMode]
  );

  const repliesByParent = useMemo(() => {
    const map = new Map<string, CircleCommentRecord[]>();
    comments.forEach((c) => {
      if (c.parentCommentId) {
        map.set(c.parentCommentId, [...(map.get(c.parentCommentId) || []), c]);
      }
    });
    return map;
  }, [comments]);

  const extractMentions = (raw: string): string[] => {
    const handles = new Set<string>();
    const matches = raw.match(/@([a-zA-Z0-9._-]+)/g) || [];
    matches.forEach((m) => handles.add(m.slice(1).toLowerCase()));
    return members
      .filter((m) => handles.has(m.handle.toLowerCase()))
      .map((m) => m.uid);
  };

  const handleInputChange = (val: string) => {
    setText(val);
    const match = val.match(/(?:^|\s)@([a-zA-Z0-9._-]*)$/);
    setMentionQuery(match ? match[1] : null);
  };

  const insertMention = (handle: string) => {
    const next = text.replace(/@([a-zA-Z0-9._-]*)$/, `@${handle} `);
    setText(next);
    setMentionQuery(null);
    inputRef.current?.focus();
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !isMember) return;
    if (commentsDisabled && !isStaff) return;
    try {
      await addCircleComment({
        circleId,
        postId,
        authorId: currentUser.uid,
        authorName: currentUser.displayName,
        authorHandle: currentUser.handle,
        authorAvatarUrl: currentUser.avatarUrl,
        authorAvatarPreset: currentUser.avatarPreset,
        parentCommentId: replyTo?.id,
        text: text.trim(),
        mentions: extractMentions(text),
      });
      setText('');
      setReplyTo(null);
      setMentionQuery(null);
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się dodać komentarza' : 'Could not post comment',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    if (!editText.trim()) return;
    try {
      await updateCircleComment(commentId, editText.trim(), extractMentions(editText));
      setEditingId(null);
      setEditText('');
    } catch (err) {
      showToast({
        title: err instanceof Error ? err.message : isPl ? 'Błąd edycji' : 'Edit failed',
        variant: 'error',
      });
    }
  };

  const renderComment = (c: CircleCommentRecord, isReply = false) => {
    const mine = c.authorId === currentUser.uid;
    const isEditing = editingId === c.id;
    const myReaction = c.reactions?.[currentUser.uid];
    const reactionSummary = summarizeReactions(c.reactions);

    return (
      <div className={`flex items-start gap-2.5 ${isReply ? 'text-[12px]' : 'text-[13px]'}`}>
        <button
          type="button"
          onClick={() => onNavigateProfile?.(c.authorId)}
          className="mt-0.5 shrink-0 cursor-pointer"
        >
          <AuroraUserAvatar src={c.authorAvatarUrl} name={c.authorName} size="xs" />
        </button>
        <div className="min-w-0 flex-1 space-y-1">
          <div
            className={`rounded-2xl px-3.5 py-2 ${
              c.pinned
                ? 'border border-[var(--vc-violet)]/40 bg-[var(--vs-accent-soft)]/50'
                : 'bg-[var(--vc-surface-secondary)]'
            }`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onNavigateProfile?.(c.authorId)}
                  className="font-semibold text-[var(--vc-text)] hover:underline cursor-pointer truncate"
                >
                  {c.authorName}
                </button>
                {c.pinned && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[var(--vs-accent-ink)]">
                    <Pin className="w-2.5 h-2.5" />
                    {isPl ? 'Przypięty' : 'Pinned'}
                  </span>
                )}
                {c.edited && (
                  <span className="text-[10px] text-[var(--vc-text-secondary)]">
                    ({isPl ? 'edytowano' : 'edited'})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {isStaff && !isReply && (
                  <button
                    type="button"
                    onClick={() =>
                      void togglePinCircleComment(c.id, !c.pinned).catch((err: Error) =>
                        showToast({ title: err.message, variant: 'error' })
                      )
                    }
                    className={`p-1 rounded hover:bg-[var(--vs-surface-hover)] cursor-pointer ${
                      c.pinned ? 'text-[var(--vs-accent-ink)]' : 'text-[var(--vc-text-secondary)]'
                    }`}
                    title={c.pinned ? (isPl ? 'Odepnij komentarz' : 'Unpin') : (isPl ? 'Przypnij komentarz' : 'Pin')}
                  >
                    <Pin className="w-3 h-3" />
                  </button>
                )}
                {mine && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(c.id);
                      setEditText(c.text);
                    }}
                    className="p-1 rounded text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer"
                    title={isPl ? 'Edytuj' : 'Edit'}
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                )}
                {(mine || isStaff) && (
                  <button
                    type="button"
                    onClick={() =>
                      void deleteCircleComment(c.id).catch((err: Error) =>
                        showToast({ title: err.message, variant: 'error' })
                      )
                    }
                    className="p-1 rounded text-[var(--vc-text-secondary)] hover:text-[var(--vc-danger)] cursor-pointer"
                    aria-label={isPl ? 'Usuń komentarz' : 'Delete comment'}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
                {!mine && onReportComment && (
                  <button
                    type="button"
                    onClick={() => onReportComment(c.id)}
                    className="p-1 rounded text-[var(--vc-text-secondary)] hover:text-[var(--vc-warning)] cursor-pointer"
                    title={isPl ? 'Zgłoś komentarz' : 'Report comment'}
                  >
                    <ShieldAlert className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {isEditing ? (
              <div className="mt-1.5 space-y-1.5">
                <input
                  type="text"
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  maxLength={1000}
                  className="w-full h-9 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 text-[12px] text-[var(--vc-text)]"
                />
                <div className="flex justify-end gap-1.5">
                  <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                    {isPl ? 'Anuluj' : 'Cancel'}
                  </Button>
                  <Button size="sm" onClick={() => void handleSaveEdit(c.id)}>
                    {isPl ? 'Zapisz' : 'Save'}
                  </Button>
                </div>
              </div>
            ) : (
              <p className="mt-0.5 text-[var(--vs-ink-secondary)] break-words leading-relaxed">
                {renderFormattedText(c.text, members)}
              </p>
            )}
          </div>

          <div className="relative flex flex-wrap items-center gap-3 px-1 text-[11px] text-[var(--vc-text-secondary)]">
            <span className="tabular-nums">
              {new Date(c.createdAt).toLocaleDateString(isPl ? 'pl-PL' : 'en-US')}
            </span>
            {isMember && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setReactPickerId((prev) => (prev === c.id ? null : c.id))
                  }
                  className={`font-medium hover:text-[var(--vc-text)] cursor-pointer ${
                    myReaction ? 'text-[var(--vs-accent-ink)]' : ''
                  }`}
                >
                  {myReaction ? `${myReaction} ${isPl ? 'Reagujesz' : 'Reacted'}` : isPl ? 'Zareaguj' : 'React'}
                </button>
                {reactPickerId === c.id && (
                  <div className="absolute left-0 bottom-6 z-20 flex items-center gap-1 rounded-full border border-[var(--vc-border)] bg-[var(--vc-card)] px-2 py-1 shadow-lg">
                    {COMMENT_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          setReactPickerId(null);
                          void toggleCircleCommentReaction(
                            c.id,
                            currentUser.uid,
                            emoji,
                            myReaction
                          ).catch((err: Error) => showToast({ title: err.message, variant: 'error' }));
                        }}
                        className="h-7 w-7 rounded-full hover:bg-[var(--vs-surface-hover)] text-sm transition cursor-pointer"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {isMember && !isReply && (!commentsDisabled || isStaff) && (
              <button
                type="button"
                onClick={() => {
                  setReplyTo(c);
                  inputRef.current?.focus();
                }}
                className="inline-flex items-center gap-1 font-medium hover:text-[var(--vs-accent-ink)] cursor-pointer"
              >
                <Reply className="w-3 h-3" />
                {isPl ? 'Odpowiedz' : 'Reply'}
              </button>
            )}
            {reactionSummary.total > 0 && (
              <span className="inline-flex items-center gap-0.5 tabular-nums text-[var(--vc-text)]">
                {reactionSummary.top.map(([em]) => em).join('')} {reactionSummary.total}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="mt-3 pt-3.5 border-t border-[var(--vc-border)] space-y-3">
      {comments.length > 1 && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[var(--vc-text-secondary)] tabular-nums">
            {comments.length} {isPl ? 'komentarzy' : 'comments'}
          </span>
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as typeof sortMode)}
            className="h-7 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2 text-[11px] text-[var(--vc-text)]"
          >
            <option value="newest">{isPl ? 'Najnowsze' : 'Newest'}</option>
            <option value="oldest">{isPl ? 'Najstarsze' : 'Oldest'}</option>
            <option value="popular">{isPl ? 'Najpopularniejsze' : 'Most reacted'}</option>
          </select>
        </div>
      )}

      {comments.length === 0 && (
        <p className="text-[12px] text-[var(--vc-text-secondary)]">
          {isPl ? 'Brak komentarzy. Bądź pierwszą osobą, która odpowie.' : 'No comments yet. Be the first to reply.'}
        </p>
      )}

      <div className="space-y-3">
        {topLevel.map((c) => {
          const replies = repliesByParent.get(c.id) || [];
          return (
            <div key={c.id} className="space-y-2">
              {renderComment(c)}
              {replies.length > 0 && (
                <div className="ml-8 space-y-2 border-l-2 border-[var(--vc-border)] pl-3">
                  {replies.map((r) => (
                    <div key={r.id}>{renderComment(r, true)}</div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {commentsDisabled && !isStaff ? (
        <div className="flex items-center gap-2 rounded-xl bg-[var(--vc-surface-secondary)] px-3 py-2 text-[12px] text-[var(--vc-text-secondary)]">
          <MessageSquareOff className="w-4 h-4 shrink-0" />
          <span>{isPl ? 'Komentarze dla tego posta zostały wyłączone.' : 'Comments are disabled for this post.'}</span>
        </div>
      ) : (
        isMember && (
          <form onSubmit={handleAdd} className="relative space-y-1.5 pt-1">
            {replyTo && (
              <div className="flex items-center justify-between text-[11px] text-[var(--vc-text-secondary)] bg-[var(--vc-surface-secondary)] rounded-lg px-2.5 py-1.5">
                <span>
                  {isPl ? 'Odpowiedź do' : 'Replying to'}{' '}
                  <strong className="text-[var(--vc-text)]">{replyTo.authorName}</strong>
                </span>
                <button type="button" onClick={() => setReplyTo(null)} className="cursor-pointer p-0.5">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {mentionCandidates.length > 0 && (
              <div className="absolute left-9 bottom-12 z-20 w-64 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-1 shadow-xl">
                {mentionCandidates.map((m) => (
                  <button
                    key={m.uid}
                    type="button"
                    onClick={() => insertMention(m.handle)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                  >
                    <AuroraUserAvatar src={m.avatarUrl} name={m.displayName} size="xs" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--vc-text)]">{m.displayName}</p>
                      <p className="truncate text-[11px] text-[var(--vc-text-secondary)]">@{m.handle}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <AuroraUserAvatar src={currentUser.avatarUrl} name={currentUser.displayName} size="xs" />
              <input
                ref={inputRef}
                type="text"
                value={text}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder={isPl ? 'Napisz komentarz (@wzmianka)…' : 'Write a comment (@mention)…'}
                maxLength={1000}
                className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[var(--vc-surface-secondary)] border border-[var(--vc-border)] text-[13px] text-[var(--vc-text)] placeholder:text-[var(--vc-text-secondary)]"
              />
              <Button type="submit" size="sm" variant="secondary" leftIcon={<Send className="w-3.5 h-3.5" />}>
                <span className="hidden sm:inline">{isPl ? 'Wyślij' : 'Post'}</span>
              </Button>
            </div>
          </form>
        )
      )}
    </div>
  );
}

export function CircleFeedSection({
  circle,
  posts,
  members = [],
  currentUser,
  myMember,
  isPl,
  filterFeaturedOnly = false,
  onReportPost,
  onReportComment,
  onOpenPollsTab,
  onOpenEventsTab,
  onNavigateProfile,
}: CircleFeedSectionProps) {
  const { showToast } = useToast();
  const isStaff = isCircleStaffRole(myMember?.role);
  const canPost = Boolean(myMember && myMember.status === 'active');
  const draftKey = `vc_post_draft_${circle.id}_${currentUser.uid}`;

  const [postType, setPostType] = useState<CirclePostType>('text');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mediaItems, setMediaItems] = useState<CirclePostMediaItem[]>([]);
  const [attachments, setAttachments] = useState<CirclePostAttachment[]>([]);
  const [commentsDisabled, setCommentsDisabled] = useState(false);
  const [featuredOnCreate, setFeaturedOnCreate] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [composerExpanded, setComposerExpanded] = useState(false);

  const [sortMode, setSortMode] = useState<'newest' | 'popular' | 'activity'>('newest');
  const [typeFilter, setTypeFilter] = useState<'all' | 'featured' | 'saved' | CirclePostType>('all');
  const [visibleCount, setVisibleCount] = useState(12);
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [reactionPickerId, setReactionPickerId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ items: CirclePostMediaItem[]; index: number } | null>(null);

  const [editingPost, setEditingPost] = useState<CirclePostRecord | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [optimisticSaved, setOptimisticSaved] = useState<Record<string, boolean>>({});

  // Restore saved draft for this circle
  useEffect(() => {
    if (!canPost || filterFeaturedOnly) return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        title?: string;
        content?: string;
        postType?: CirclePostType;
        commentsDisabled?: boolean;
      };
      if (parsed.title || parsed.content) {
        setTitle(parsed.title || '');
        setContent(parsed.content || '');
        if (parsed.postType) setPostType(parsed.postType);
        setCommentsDisabled(Boolean(parsed.commentsDisabled));
        setDraftRestored(true);
      }
    } catch {
      // ignore corrupted drafts
    }
  }, [draftKey, canPost, filterFeaturedOnly]);

  // Auto-save draft (debounced 500ms, localStorage only)
  useEffect(() => {
    if (!canPost || filterFeaturedOnly) return;
    const timer = window.setTimeout(() => {
      if (!title.trim() && !content.trim()) {
        try {
          localStorage.removeItem(draftKey);
        } catch {
          // ignore
        }
        setDraftSavedAt(null);
        return;
      }
      try {
        localStorage.setItem(
          draftKey,
          JSON.stringify({ title, content, postType, commentsDisabled })
        );
        setDraftSavedAt(
          new Date().toLocaleTimeString(isPl ? 'pl-PL' : 'en-US', {
            hour: '2-digit',
            minute: '2-digit',
          })
        );
      } catch {
        // ignore quota errors
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [title, content, postType, commentsDisabled, draftKey, canPost, filterFeaturedOnly, isPl]);

  // Close menus on outside click
  useEffect(() => {
    if (!openMenuId && !reactionPickerId) return;
    const close = () => {
      setOpenMenuId(null);
      setReactionPickerId(null);
    };
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [openMenuId, reactionPickerId]);

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowRight') {
        setLightbox((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % prev.items.length } : null
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightbox((prev) =>
          prev ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length } : null
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  const discardDraft = () => {
    setTitle('');
    setContent('');
    setPostType('text');
    setCommentsDisabled(false);
    setDraftRestored(false);
    setDraftSavedAt(null);
    setComposerExpanded(false);
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
  };

  const isPostSaved = (post: CirclePostRecord) => {
    if (post.id in optimisticSaved) return optimisticSaved[post.id];
    return Boolean(post.savedBy?.includes(currentUser.uid));
  };

  const handleToggleSaved = async (post: CirclePostRecord) => {
    if (!currentUser.uid) return;
    const currentlySaved = isPostSaved(post);
    setOptimisticSaved((prev) => ({ ...prev, [post.id]: !currentlySaved }));
    try {
      await toggleCirclePostSaved(post.id, currentUser.uid, currentlySaved);
      showToast({
        title: !currentlySaved
          ? isPl ? 'Zapisano post' : 'Post saved'
          : isPl ? 'Usunięto z zapisanych' : 'Removed from saved',
        variant: 'info',
      });
    } catch (err) {
      setOptimisticSaved((prev) => ({ ...prev, [post.id]: currentlySaved }));
      showToast({ title: err instanceof Error ? err.message : 'Save failed', variant: 'error' });
    }
  };

  const featuredHighlights = useMemo(
    () => posts.filter((p) => p.pinned || p.featured || p.type === 'announcement').slice(0, 5),
    [posts]
  );

  const filteredPosts = useMemo(() => {
    const arr = posts.filter((p) => {
      if (filterFeaturedOnly) {
        return p.pinned || p.featured || p.type === 'announcement';
      }
      if (typeFilter === 'featured') return p.pinned || p.featured || p.type === 'announcement';
      if (typeFilter === 'saved') return isPostSaved(p);
      if (typeFilter !== 'all') return p.type === typeFilter;
      return true;
    });
    arr.sort((a, b) => {
      if (a.pinned !== b.pinned) return Number(b.pinned) - Number(a.pinned);
      if (sortMode === 'popular') return b.likesCount - a.likesCount;
      if (sortMode === 'activity') {
        const aa = a.lastActivityAt || a.updatedAt || a.createdAt;
        const ba = b.lastActivityAt || b.updatedAt || b.createdAt;
        return ba.localeCompare(aa);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
    return arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posts, typeFilter, sortMode, filterFeaturedOnly, optimisticSaved, currentUser.uid]);

  const displayedPosts = filteredPosts.slice(0, visibleCount);

  const handleMediaPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const remaining = Math.max(0, 6 - mediaItems.length);
    const batch = files.slice(0, remaining);
    if (!batch.length) {
      showToast({ title: isPl ? 'Maksymalnie 6 multimediów w poście.' : 'Max 6 media items per post.', variant: 'info' });
      return;
    }
    setUploadingMedia(true);
    try {
      const added: CirclePostMediaItem[] = [];
      for (const file of batch) {
        const url = await uploadCircleImageFile(file, circle.id, 'posts', 400_000);
        const type: 'image' | 'video' = file.type.startsWith('video/') ? 'video' : 'image';
        added.push({ url, type, name: file.name });
      }
      setMediaItems((prev) => [...prev, ...added]);
      if (postType === 'text') {
        setPostType(added.some((m) => m.type === 'video') ? 'video' : 'photo');
      }
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się załadować pliku' : 'Failed to load media',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleAttachmentPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const remaining = Math.max(0, 4 - attachments.length);
    const batch = files.slice(0, remaining);
    setUploadingFile(true);
    try {
      const added: CirclePostAttachment[] = [];
      for (const file of batch) {
        const validationErr = validateCircleFile(file);
        if (validationErr) {
          showToast({ title: validationErr, variant: 'error' });
          continue;
        }
        const uploaded = await uploadCircleFileBinary(file, circle.id, 'files');
        added.push({
          name: file.name,
          url: uploaded.url,
          sizeBytes: file.size,
          mimeType: file.type,
        });
      }
      setAttachments((prev) => [...prev, ...added]);
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się dodać załącznika' : 'Attachment upload failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setUploadingFile(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && mediaItems.length === 0 && attachments.length === 0) return;
    setSubmitting(true);
    try {
      await createCirclePost({
        circleId: circle.id,
        authorId: currentUser.uid,
        authorName: currentUser.displayName,
        authorHandle: currentUser.handle,
        authorAvatarUrl: currentUser.avatarUrl,
        authorAvatarPreset: currentUser.avatarPreset,
        type: postType,
        title: title.trim() || undefined,
        content: content.trim(),
        mediaUrl: mediaItems[0]?.url,
        mediaType: mediaItems[0]?.type,
        mediaUrls: mediaItems.length > 0 ? mediaItems : undefined,
        attachments: attachments.length > 0 ? attachments : undefined,
        commentsDisabled,
        featured: isStaff && featuredOnCreate,
      });
      setTitle('');
      setContent('');
      setMediaItems([]);
      setAttachments([]);
      setCommentsDisabled(false);
      setFeaturedOnCreate(false);
      setPostType('text');
      setPreviewMode(false);
      setDraftRestored(false);
      setDraftSavedAt(null);
      setComposerExpanded(false);
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
      showToast({ title: isPl ? 'Opublikowano w społeczności' : 'Published to community', variant: 'success' });
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się opublikować' : 'Could not publish',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingPost || !editContent.trim()) return;
    try {
      await updateCirclePost(editingPost.id, {
        title: editTitle.trim() || undefined,
        content: editContent.trim(),
        edited: true,
      });
      setEditingPost(null);
      showToast({ title: isPl ? 'Post zaktualizowany' : 'Post updated', variant: 'success' });
    } catch (err) {
      showToast({
        title: err instanceof Error ? err.message : isPl ? 'Błąd edycji' : 'Edit failed',
        variant: 'error',
      });
    }
  };

  const handleShare = async (post: CirclePostRecord) => {
    const url = `${window.location.origin}/circles/${encodeURIComponent(circle.id)}?tab=posts&post=${encodeURIComponent(post.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast({ title: isPl ? 'Skopiowano link do posta' : 'Post link copied', variant: 'info' });
    } catch {
      showToast({ title: isPl ? 'Brak dostępu do schowka' : 'Clipboard denied', variant: 'error' });
    }
  };

  const getPostMedia = (post: CirclePostRecord): CirclePostMediaItem[] => {
    if (post.mediaUrls && post.mediaUrls.length > 0) return post.mediaUrls;
    if (post.mediaUrl) {
      return [{ url: post.mediaUrl, type: post.mediaType || 'image' }];
    }
    return [];
  };

  const renderGallery = (items: CirclePostMediaItem[]) => {
    if (items.length === 0) return null;
    if (items.length === 1) {
      const m = items[0];
      return m.type === 'video' ? (
        <video
          src={m.url}
          controls
          className="w-full max-h-[480px] rounded-xl border border-[var(--vc-border)] bg-black/80"
        />
      ) : (
        <button
          type="button"
          onClick={() => setLightbox({ items, index: 0 })}
          className="block w-full overflow-hidden rounded-xl border border-[var(--vc-border)] cursor-zoom-in"
        >
          <img
            src={m.url}
            alt={m.name || ''}
            referrerPolicy="no-referrer"
            className="w-full max-h-[480px] object-cover transition hover:scale-[1.01]"
          />
        </button>
      );
    }

    const preview = items.slice(0, 4);
    const extraCount = items.length - 4;
    return (
      <div
        className={`grid gap-1.5 overflow-hidden rounded-xl border border-[var(--vc-border)] ${
          preview.length === 2 ? 'grid-cols-2' : 'grid-cols-2'
        }`}
      >
        {preview.map((m, idx) => (
          <div
            key={`${m.url}_${idx}`}
            className={`relative overflow-hidden bg-black/10 ${
              preview.length === 3 && idx === 0 ? 'col-span-2 aspect-[16/9]' : 'aspect-[4/3]'
            }`}
          >
            {m.type === 'video' ? (
              <video src={m.url} controls className="h-full w-full object-cover" />
            ) : (
              <button
                type="button"
                onClick={() => setLightbox({ items, index: idx })}
                className="h-full w-full cursor-zoom-in"
              >
                <img
                  src={m.url}
                  alt={m.name || ''}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition hover:scale-[1.02]"
                />
              </button>
            )}
            {idx === 3 && extraCount > 0 && (
              <button
                type="button"
                onClick={() => setLightbox({ items, index: idx })}
                className="absolute inset-0 flex items-center justify-center bg-black/55 text-xl font-bold text-white cursor-pointer"
              >
                +{extraCount}
              </button>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Composer — compact bar inspired by mockup, expands to full studio */}
      {canPost && !filterFeaturedOnly && !composerExpanded && !draftRestored && !title.trim() && !content.trim() && mediaItems.length === 0 && attachments.length === 0 ? (
        <div className="vc-card p-4 space-y-3">
          <div className="flex items-center gap-3">
            <AuroraUserAvatar src={currentUser.avatarUrl} name={currentUser.displayName} size="sm" />
            <button
              type="button"
              onClick={() => {
                setPostType('text');
                setComposerExpanded(true);
              }}
              className="flex-1 min-h-[42px] rounded-xl bg-[var(--vc-surface-secondary)] border border-[var(--vc-border)] px-4 text-left text-[13px] text-[var(--vc-text-secondary)] hover:border-[var(--vc-violet)]/45 hover:text-[var(--vc-text)] transition cursor-pointer"
            >
              {isPl ? 'Co słychać w tej społeczności?' : "What's happening in this community?"}
            </button>
          </div>
          <div className="flex items-center justify-between gap-1 overflow-x-auto pt-2 border-t border-[var(--vc-border)]">
            <button
              type="button"
              onClick={() => {
                setPostType('text');
                setComposerExpanded(true);
              }}
              className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[12px] font-medium text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-white transition cursor-pointer"
            >
              <Edit3 className="w-4 h-4 text-[#60a5fa]" />
              <span>{isPl ? 'Post' : 'Post'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPostType('photo');
                setComposerExpanded(true);
              }}
              className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[12px] font-medium text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-white transition cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-[#34d399]" />
              <span>{isPl ? 'Zdjęcie' : 'Photo'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPostType('video');
                setComposerExpanded(true);
              }}
              className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[12px] font-medium text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-white transition cursor-pointer"
            >
              <Video className="w-4 h-4 text-[#f472b6]" />
              <span>{isPl ? 'Wideo' : 'Video'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (onOpenPollsTab) {
                  onOpenPollsTab();
                } else {
                  setPostType('poll');
                  setComposerExpanded(true);
                }
              }}
              className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[12px] font-medium text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-white transition cursor-pointer"
            >
              <PieChart className="w-4 h-4 text-[#fbbf24]" />
              <span>{isPl ? 'Ankieta' : 'Poll'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (onOpenEventsTab) {
                  onOpenEventsTab();
                } else {
                  setPostType('event');
                  setComposerExpanded(true);
                }
              }}
              className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[12px] font-medium text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-white transition cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-[#a78bfa]" />
              <span>{isPl ? 'Wydarzenie' : 'Event'}</span>
            </button>
          </div>
        </div>
      ) : canPost && !filterFeaturedOnly && (
        <form onSubmit={handleCreatePost} className="vc-card p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <AuroraUserAvatar src={currentUser.avatarUrl} name={currentUser.displayName} size="sm" />
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[var(--vc-text)] truncate">
                  {currentUser.displayName}
                </p>
                <p className="inline-flex items-center gap-1 text-[11px] text-[var(--vc-text-secondary)]">
                  {circle.privacy === 'public' ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                  <span>{getCirclePrivacyLabel(circle.privacy, isPl)}</span>
                  {draftSavedAt && (
                    <>
                      <span>·</span>
                      <span>{isPl ? `Szkic ${draftSavedAt}` : `Draft ${draftSavedAt}`}</span>
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {(draftRestored || title.trim() || content.trim()) && (
                <button
                  type="button"
                  onClick={discardDraft}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-[12px] font-medium text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-danger)] cursor-pointer"
                >
                  {isPl ? 'Odrzuć szkic' : 'Discard'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setPreviewMode((v) => !v)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                {previewMode ? (isPl ? 'Edycja' : 'Edit') : (isPl ? 'Podgląd' : 'Preview')}
              </button>
              <button
                type="button"
                onClick={() => setComposerExpanded(false)}
                className="inline-flex min-h-[36px] items-center justify-center rounded-lg px-2 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-white cursor-pointer"
                aria-label={isPl ? 'Zwiń formularz' : 'Collapse composer'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Post Type Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'text', label: isPl ? 'Tekst' : 'Text', icon: null },
                { id: 'question', label: isPl ? 'Pytanie' : 'Question', icon: HelpCircle },
                { id: 'poll', label: isPl ? 'Ankieta' : 'Poll', icon: PieChart },
                { id: 'event', label: isPl ? 'Wydarzenie' : 'Event', icon: Calendar },
                { id: 'shared', label: isPl ? 'Udostępnij' : 'Share', icon: Share2 },
                ...(isStaff ? [{ id: 'announcement', label: isPl ? 'Ogłoszenie' : 'Announcement', icon: Megaphone }] : []),
              ] as Array<{ id: CirclePostType; label: string; icon: React.ComponentType<{ className?: string }> | null }>
            ).map((t) => {
              const Icon = t.icon;
              const active = postType === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPostType(t.id)}
                  className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-[12px] font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[var(--vc-violet)] text-white'
                      : 'border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                  }`}
                >
                  {Icon && <Icon className="w-3.5 h-3.5" />}
                  {t.label}
                </button>
              );
            })}
          </div>

          {postType === 'poll' && onOpenPollsTab && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 py-2 text-[12px]">
              <span className="text-[var(--vc-text-secondary)]">
                {isPl ? 'Chcesz dodać interaktywne głosowanie?' : 'Want an interactive vote?'}
              </span>
              <button
                type="button"
                onClick={onOpenPollsTab}
                className="font-semibold text-[var(--vs-accent-ink)] hover:underline cursor-pointer shrink-0"
              >
                {isPl ? 'Przejdź do Ankiet' : 'Open Polls'}
              </button>
            </div>
          )}

          {postType === 'event' && onOpenEventsTab && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 py-2 text-[12px]">
              <span className="text-[var(--vc-text-secondary)]">
                {isPl ? 'Dodaj wydarzenie z datą i listą RSVP.' : 'Create an event with date & RSVP.'}
              </span>
              <button
                type="button"
                onClick={onOpenEventsTab}
                className="font-semibold text-[var(--vs-accent-ink)] hover:underline cursor-pointer shrink-0"
              >
                {isPl ? 'Przejdź do Wydarzeń' : 'Open Events'}
              </button>
            </div>
          )}

          {previewMode ? (
            <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-4 space-y-3">
              {title && <h4 className="text-[15px] font-semibold text-[var(--vc-text)]">{title}</h4>}
              <p className="text-[14px] text-[var(--vs-ink-secondary)] whitespace-pre-wrap leading-relaxed">
                {content || (isPl ? 'Brak treści do podglądu.' : 'Nothing to preview.')}
              </p>
              {mediaItems.length > 0 && renderGallery(mediaItems)}
              {attachments.length > 0 && (
                <div className="space-y-1.5">
                  {attachments.map((a, idx) => (
                    <div key={`${a.name}_${idx}`} className="flex items-center gap-2 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 py-2 text-[12px]">
                      <FileText className="w-4 h-4 text-[var(--vs-accent-ink)] shrink-0" />
                      <span className="truncate flex-1">{a.name}</span>
                      <span className="text-[var(--vc-text-secondary)] tabular-nums">{formatBytes(a.sizeBytes)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <Input
                id="circle-post-title"
                label=""
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isPl ? 'Tytuł posta (opcjonalnie)…' : 'Post title (optional)…'}
                maxLength={120}
              />
              <Textarea
                id="circle-post-content"
                label=""
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={isPl ? 'Co słychać w społeczności? Napisz post, zadaj pytanie lub udostępnij materiał…' : 'Share an update, question, photo, or announcement…'}
                rows={3}
                maxLength={5000}
              />
            </div>
          )}

          {/* Uploaded media preview */}
          {!previewMode && mediaItems.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {mediaItems.map((m, idx) => (
                <div key={`${m.url}_${idx}`} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-[var(--vc-border)]">
                  {m.type === 'image' ? (
                    <img src={m.url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <video src={m.url} className="h-full w-full object-cover" />
                  )}
                  <button
                    type="button"
                    onClick={() => setMediaItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white cursor-pointer"
                    aria-label={isPl ? 'Usuń plik' : 'Remove'}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Uploaded attachments preview */}
          {!previewMode && attachments.length > 0 && (
            <div className="space-y-1.5">
              {attachments.map((a, idx) => (
                <div key={`${a.name}_${idx}`} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 py-2 text-[12px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-[var(--vs-accent-ink)] shrink-0" />
                    <span className="truncate font-medium text-[var(--vc-text)]">{a.name}</span>
                    {a.sizeBytes ? (
                      <span className="text-[var(--vc-text-secondary)] tabular-nums shrink-0">{formatBytes(a.sizeBytes)}</span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-[var(--vc-text-secondary)] hover:text-[var(--vc-danger)] cursor-pointer p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Composer options */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-[var(--vc-text-secondary)]">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={commentsDisabled}
                onChange={(e) => setCommentsDisabled(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--vc-violet)]"
              />
              <span>{isPl ? 'Wyłącz komentarze' : 'Disable comments'}</span>
            </label>
            {isStaff && (
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={featuredOnCreate}
                  onChange={(e) => setFeaturedOnCreate(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--vc-violet)]"
                />
                <span>{isPl ? 'Oznacz jako wyróżniony' : 'Feature this post'}</span>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--vc-border)]">
            <div className="flex flex-wrap items-center gap-2">
              <label className="min-h-[40px] px-3 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] inline-flex items-center gap-2 text-[12px] font-medium text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer transition">
                <ImagePlus className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                <span>{uploadingMedia ? (isPl ? 'Wgrywanie…' : 'Uploading…') : (isPl ? 'Zdjęcia / wideo' : 'Photos / video')}</span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleMediaPick(e)}
                />
              </label>
              <label className="min-h-[40px] px-3 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] inline-flex items-center gap-2 text-[12px] font-medium text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer transition">
                <Paperclip className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                <span>{uploadingFile ? (isPl ? 'Wgrywanie…' : 'Uploading…') : (isPl ? 'Załącz plik' : 'Attach file')}</span>
                <input type="file" multiple className="hidden" onChange={(e) => void handleAttachmentPick(e)} />
              </label>
            </div>
            <button
              type="submit"
              disabled={submitting || uploadingMedia || uploadingFile || (!content.trim() && mediaItems.length === 0 && attachments.length === 0)}
              className="vc-cta-gradient inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-5 text-[13px] font-semibold transition hover:opacity-95 disabled:opacity-45 cursor-pointer w-full sm:w-auto"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? (isPl ? 'Publikowanie...' : 'Publishing...') : (isPl ? 'Opublikuj' : 'Publish')}
            </button>
          </div>
        </form>
      )}

      {/* Featured highlights strip inside Discussion feed */}
      {!filterFeaturedOnly && featuredHighlights.length > 0 && (
        <section className="vc-card p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[var(--vs-accent-ink)]">
              <Star className="w-3.5 h-3.5 fill-current" />
              {isPl ? 'Wyróżnione i ogłoszenia' : 'Featured & announcements'}
            </h3>
            <span className="text-[11px] text-[var(--vc-text-secondary)] tabular-nums">
              {featuredHighlights.length}
            </span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {featuredHighlights.map((hp) => (
              <button
                key={hp.id}
                type="button"
                onClick={() => setTypeFilter('featured')}
                className="min-w-[220px] max-w-[280px] shrink-0 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-3 text-left hover:border-[var(--vc-violet)]/50 transition cursor-pointer"
              >
                <p className="text-[11px] font-medium text-[var(--vs-accent-ink)] flex items-center gap-1">
                  {hp.pinned && <Pin className="w-3 h-3" />}
                  <span>{hp.authorName}</span>
                </p>
                <p className="mt-1 text-[13px] font-semibold text-[var(--vc-text)] line-clamp-1">
                  {hp.title || hp.content.slice(0, 60)}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--vc-text-secondary)] line-clamp-2">
                  {hp.content}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Filter & Sort bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        {!filterFeaturedOnly ? (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 min-w-0">
            {(['all', 'featured', 'saved', 'announcement', 'question', 'photo', 'video', 'poll', 'event'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTypeFilter(t);
                  setVisibleCount(12);
                }}
                className={`min-h-[36px] shrink-0 rounded-xl px-3 text-[12px] font-medium transition cursor-pointer ${
                  typeFilter === t
                    ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] border border-[var(--vc-violet)]/40'
                    : 'border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                }`}
              >
                {t === 'all'
                  ? isPl ? 'Wszystkie' : 'All'
                  : t === 'featured'
                  ? isPl ? 'Wyróżnione' : 'Featured'
                  : t === 'saved'
                  ? isPl ? 'Zapisane' : 'Saved'
                  : isPl ? POST_TYPE_LABELS[t].pl : POST_TYPE_LABELS[t].en}
              </button>
            ))}
          </div>
        ) : (
          <h3 className="text-[14px] font-semibold text-[var(--vc-text)]">
            {isPl ? 'Wyróżnione posty i ogłoszenia' : 'Featured posts & announcements'} ({filteredPosts.length})
          </h3>
        )}
        <div className="w-full sm:w-48 shrink-0">
          <Select
            id="circle-feed-sort"
            label=""
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as 'newest' | 'popular' | 'activity')}
            options={[
              { value: 'newest', label: isPl ? 'Najnowsze' : 'Newest' },
              { value: 'activity', label: isPl ? 'Ostatnia aktywność' : 'Recent activity' },
              { value: 'popular', label: isPl ? 'Najpopularniejsze' : 'Most liked' },
            ]}
          />
        </div>
      </div>

      {/* Posts list */}
      {displayedPosts.length === 0 ? (
        <div className="vc-card p-10 text-center text-[13px] text-[var(--vc-text-secondary)]">
          {filterFeaturedOnly
            ? isPl ? 'Brak wyróżnionych postów lub ogłoszeń w tej społeczności.' : 'No featured posts or announcements yet.'
            : isPl ? 'Brak publikacji pasujących do wybranego filtra.' : 'No posts match your filter.'}
        </div>
      ) : (
        <div className="space-y-3.5">
          {displayedPosts.map((post) => {
            const mine = post.authorId === currentUser.uid;
            const myEmoji = post.reactions[currentUser.uid];
            const reactionSummary = summarizeReactions(post.reactions);
            const saved = isPostSaved(post);
            const isEditing = editingPost?.id === post.id;
            const isHighlighted = post.type === 'announcement' || post.pinned || post.featured;
            const postMedia = getPostMedia(post);

            return (
              <article
                key={post.id}
                className={`vc-card p-4 sm:p-5 space-y-3.5 ${
                  isHighlighted ? 'border-[var(--vc-violet)]/45' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onNavigateProfile?.(post.authorId)}
                      className="shrink-0 cursor-pointer"
                    >
                      <AuroraUserAvatar src={post.authorAvatarUrl} name={post.authorName} size="md" />
                    </button>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onNavigateProfile?.(post.authorId)}
                        className="text-[14px] font-semibold text-[var(--vc-text)] hover:underline truncate block max-w-full cursor-pointer"
                      >
                        {post.authorName}
                      </button>
                      <p className="text-[12px] text-[var(--vc-text-secondary)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>@{post.authorHandle}</span>
                        <span>·</span>
                        <span className="tabular-nums">
                          {new Date(post.createdAt).toLocaleDateString(isPl ? 'pl-PL' : 'en-US')}
                        </span>
                        {post.edited && (
                          <>
                            <span>·</span>
                            <span>{isPl ? 'edytowano' : 'edited'}</span>
                          </>
                        )}
                        {post.type !== 'text' && (
                          <>
                            <span>·</span>
                            <span className={`font-medium ${POST_TYPE_TONE[post.type] || 'text-[var(--vc-text-secondary)]'}`}>
                              {isPl ? POST_TYPE_LABELS[post.type]?.pl || post.type : POST_TYPE_LABELS[post.type]?.en || post.type}
                            </span>
                          </>
                        )}
                        {post.pinned && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5 font-medium text-[var(--vc-warning)]">
                              <Pin className="h-3 w-3" />
                              {isPl ? 'Przypięty' : 'Pinned'}
                            </span>
                          </>
                        )}
                        {post.featured && !post.pinned && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5 font-medium text-[var(--vs-accent-ink)]">
                              <Star className="h-3 w-3 fill-current" />
                              {isPl ? 'Wyróżniony' : 'Featured'}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Overflow context menu */}
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId((prev) => (prev === post.id ? null : post.id));
                      }}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
                      aria-label={isPl ? 'Więcej opcji posta' : 'Post options'}
                    >
                      <MoreHorizontal className="w-4.5 h-4.5" />
                    </button>
                    {openMenuId === post.id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-0 top-11 z-30 w-52 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-1.5 shadow-xl space-y-0.5 text-[13px]"
                      >
                        {isStaff && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                void updateCirclePost(post.id, { pinned: !post.pinned }).catch((err: Error) =>
                                  showToast({ title: err.message, variant: 'error' })
                                );
                              }}
                              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                            >
                              <Pin className="w-4 h-4 text-[var(--vc-text-secondary)]" />
                              <span>{post.pinned ? (isPl ? 'Odepnij post' : 'Unpin post') : (isPl ? 'Przypnij post' : 'Pin post')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                void updateCirclePost(post.id, { featured: !post.featured }).catch((err: Error) =>
                                  showToast({ title: err.message, variant: 'error' })
                                );
                              }}
                              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                            >
                              <Star className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                              <span>{post.featured ? (isPl ? 'Usuń z wyróżnionych' : 'Unfeature') : (isPl ? 'Wyróżnij post' : 'Feature post')}</span>
                            </button>
                          </>
                        )}
                        {(mine || isStaff) && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              void updateCirclePost(post.id, { commentsDisabled: !post.commentsDisabled }).catch((err: Error) =>
                                showToast({ title: err.message, variant: 'error' })
                              );
                            }}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                          >
                            <MessageSquareOff className="w-4 h-4 text-[var(--vc-text-secondary)]" />
                            <span>
                              {post.commentsDisabled
                                ? isPl ? 'Włącz komentarze' : 'Enable comments'
                                : isPl ? 'Wyłącz komentarze' : 'Disable comments'}
                            </span>
                          </button>
                        )}
                        {mine && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setEditingPost(post);
                              setEditTitle(post.title || '');
                              setEditContent(post.content);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4 text-[var(--vc-text-secondary)]" />
                            <span>{isPl ? 'Edytuj post' : 'Edit post'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            void handleShare(post);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                        >
                          <Copy className="w-4 h-4 text-[var(--vc-text-secondary)]" />
                          <span>{isPl ? 'Kopiuj link' : 'Copy link'}</span>
                        </button>
                        {!mine && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onReportPost(post.id);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--vc-warning)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                          >
                            <ShieldAlert className="w-4 h-4" />
                            <span>{isPl ? 'Zgłoś post' : 'Report post'}</span>
                          </button>
                        )}
                        {(mine || isStaff) && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              void deleteCirclePost(circle.id, post.id)
                                .then(() => showToast({ title: isPl ? 'Usunięto post' : 'Post deleted', variant: 'info' }))
                                .catch((err: Error) => showToast({ title: err.message, variant: 'error' }));
                            }}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--vc-danger)] hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>{isPl ? 'Usuń post' : 'Delete post'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Body */}
                {isEditing ? (
                  <div className="space-y-2">
                    <Input id={`edit-t-${post.id}`} label="" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder={isPl ? 'Tytuł' : 'Title'} />
                    <Textarea id={`edit-c-${post.id}`} label="" value={editContent} onChange={(e) => setEditContent(e.target.value)} rows={3} />
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setEditingPost(null)}>{isPl ? 'Anuluj' : 'Cancel'}</Button>
                      <Button size="sm" onClick={() => void handleSaveEdit()}>{isPl ? 'Zapisz' : 'Save'}</Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {post.title && <h3 className="text-[16px] font-semibold text-[var(--vc-text)]">{post.title}</h3>}
                    {post.content && (
                      <p className="text-[14px] text-[var(--vc-text)] whitespace-pre-wrap break-words leading-relaxed">
                        {renderFormattedText(post.content, members)}
                      </p>
                    )}
                  </div>
                )}

                {/* Media Gallery / Video */}
                {renderGallery(postMedia)}

                {/* File attachments */}
                {post.attachments && post.attachments.length > 0 && (
                  <div className="space-y-1.5">
                    {post.attachments.map((att, idx) => (
                      <a
                        key={`${att.url}_${idx}`}
                        href={sanitizeSafeMediaHref(att.url) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={att.name}
                        className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3.5 py-2.5 text-[13px] hover:border-[var(--vc-violet)]/40 transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="w-4 h-4 text-[var(--vs-accent-ink)] shrink-0" />
                          <span className="truncate font-medium text-[var(--vc-text)]">{att.name}</span>
                          {att.sizeBytes ? (
                            <span className="text-[11px] text-[var(--vc-text-secondary)] tabular-nums shrink-0">
                              {formatBytes(att.sizeBytes)}
                            </span>
                          ) : null}
                        </div>
                        <Download className="w-4 h-4 text-[var(--vc-text-secondary)] shrink-0" />
                      </a>
                    ))}
                  </div>
                )}

                {/* Summary stats row */}
                {(reactionSummary.total > 0 || post.commentsCount > 0 || post.commentsDisabled) && (
                  <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--vc-text-secondary)] pt-0.5">
                    <div className="flex items-center gap-1.5 tabular-nums">
                      {reactionSummary.total > 0 && (
                        <>
                          <span className="tracking-tight">{reactionSummary.top.map(([em]) => em).join('')}</span>
                          <span>{reactionSummary.total}</span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      {post.commentsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setOpenCommentsId((prev) => (prev === post.id ? null : post.id))}
                          className="hover:underline cursor-pointer"
                        >
                          {post.commentsCount} {isPl ? 'komentarzy' : 'comments'}
                        </button>
                      )}
                      {post.commentsDisabled && (
                        <span className="inline-flex items-center gap-1 text-[11px]">
                          <MessageSquareOff className="w-3.5 h-3.5" />
                          {isPl ? 'Wyłączone' : 'Off'}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Action Bar */}
                <div className="grid grid-cols-4 gap-1 pt-2 border-t border-[var(--vc-border)]">
                  <div className="relative">
                    <button
                      type="button"
                      disabled={!myMember}
                      onClick={(e) => {
                        e.stopPropagation();
                        setReactionPickerId((prev) => (prev === post.id ? null : post.id));
                      }}
                      className={`flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl px-2 text-[12px] font-medium transition cursor-pointer disabled:opacity-50 hover:bg-[var(--vs-surface-hover)] ${
                        myEmoji ? 'text-[var(--vs-accent-ink)]' : 'text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                      }`}
                    >
                      {myEmoji ? (
                        <span className="text-base leading-none">{myEmoji}</span>
                      ) : (
                        <ThumbsUp className="w-4 h-4 shrink-0" />
                      )}
                      <span className="hidden sm:inline truncate">
                        {myEmoji
                          ? (isPl ? REACTION_OPTIONS.find((r) => r.emoji === myEmoji)?.labelPl : REACTION_OPTIONS.find((r) => r.emoji === myEmoji)?.labelEn) || (isPl ? 'Reakcja' : 'React')
                          : isPl ? 'Zareaguj' : 'Like'}
                      </span>
                    </button>

                    {reactionPickerId === post.id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute left-0 bottom-11 z-30 flex items-center gap-1 rounded-full border border-[var(--vc-border)] bg-[var(--vc-card)] px-2 py-1.5 shadow-xl"
                      >
                        {REACTION_OPTIONS.map((opt) => (
                          <button
                            key={opt.emoji}
                            type="button"
                            title={isPl ? opt.labelPl : opt.labelEn}
                            onClick={() => {
                              setReactionPickerId(null);
                              void toggleCirclePostReaction(
                                post.id,
                                currentUser.uid,
                                opt.emoji,
                                myEmoji,
                                post.likesCount
                              ).catch((err: Error) => showToast({ title: err.message, variant: 'error' }));
                            }}
                            className={`flex h-9 w-9 items-center justify-center rounded-full text-lg transition hover:scale-125 cursor-pointer ${
                              myEmoji === opt.emoji ? 'bg-[var(--vs-accent-soft)]' : 'hover:bg-[var(--vs-surface-hover)]'
                            }`}
                          >
                            {opt.emoji}
                          </button>
                        ))}
                        <Smile className="w-3.5 h-3.5 text-[var(--vc-text-secondary)] ml-0.5 hidden sm:block" />
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpenCommentsId((prev) => (prev === post.id ? null : post.id))}
                    className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2 text-[12px] font-medium transition cursor-pointer hover:bg-[var(--vs-surface-hover)] ${
                      openCommentsId === post.id ? 'text-[var(--vs-accent-ink)]' : 'text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">{isPl ? 'Komentuj' : 'Comment'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!currentUser.uid}
                    onClick={() => void handleToggleSaved(post)}
                    className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2 text-[12px] font-medium transition cursor-pointer hover:bg-[var(--vs-surface-hover)] disabled:opacity-50 ${
                      saved ? 'text-[var(--vs-accent-ink)]' : 'text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 shrink-0 ${saved ? 'fill-current' : ''}`} />
                    <span className="hidden sm:inline">{saved ? (isPl ? 'Zapisano' : 'Saved') : (isPl ? 'Zapisz' : 'Save')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShare(post)}
                    className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2 text-[12px] font-medium text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] transition cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">{isPl ? 'Udostępnij' : 'Share'}</span>
                  </button>
                </div>

                {openCommentsId === post.id && (
                  <PostCommentsDrawer
                    circleId={circle.id}
                    postId={post.id}
                    commentsDisabled={post.commentsDisabled}
                    members={members}
                    currentUser={currentUser}
                    isStaff={isStaff}
                    isMember={Boolean(myMember)}
                    isPl={isPl}
                    onReportComment={onReportComment}
                    onNavigateProfile={onNavigateProfile}
                  />
                )}
              </article>
            );
          })}

          {filteredPosts.length > visibleCount && (
            <div className="pt-2 text-center">
              <Button variant="outline" size="sm" onClick={() => setVisibleCount((c) => c + 12)}>
                {isPl ? `Załaduj więcej (${filteredPosts.length - visibleCount})` : `Load more (${filteredPosts.length - visibleCount})`}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Gallery Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            aria-label={isPl ? 'Zamknij podgląd' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
          {lightbox.items.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) =>
                    prev ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length } : null
                  );
                }}
                className="absolute left-3 sm:left-6 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) =>
                    prev ? { ...prev, index: (prev.index + 1) % prev.items.length } : null
                  );
                }}
                className="absolute right-3 sm:right-6 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}
          <div className="max-h-[86vh] max-w-[92vw]" onClick={(e) => e.stopPropagation()}>
            {lightbox.items[lightbox.index].type === 'video' ? (
              <video src={lightbox.items[lightbox.index].url} controls autoPlay className="max-h-[86vh] max-w-[92vw] rounded-xl" />
            ) : (
              <img
                src={lightbox.items[lightbox.index].url}
                alt=""
                referrerPolicy="no-referrer"
                className="max-h-[86vh] max-w-[92vw] rounded-xl object-contain"
              />
            )}
            <p className="mt-2 text-center text-xs text-white/75 tabular-nums">
              {lightbox.index + 1} / {lightbox.items.length}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
