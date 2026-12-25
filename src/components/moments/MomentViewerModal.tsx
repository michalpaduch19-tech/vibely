import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flag,
  Heart,
  MoreVertical,
  Send,
  Share2,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useToast } from '../../context/ToastContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { recordMomentWatch } from '../../services/recommendations/watchHistory';
import { MomentLikeRecord, VibeMoment } from '../../types/vibe';
import { Avatar } from '../ui/Avatar';
import { DropdownMenu, DropdownMenuItem } from '../ui/Dropdown';
import { MomentArtwork } from './MomentArtwork';

const QUICK_REACTIONS = ['👍', '❤️', '🏳️‍🌈'] as const;

interface MomentViewerModalProps {
  moments: VibeMoment[];
  activeMomentId: string | null;
  onSelectMomentId: (id: string | null) => void;
  onReport: (moment: VibeMoment) => void;
  onRequestBlock?: (moment: VibeMoment) => void;
  onRequestDelete: (moment: VibeMoment) => void;
}

function formatMomentHeaderTimestamp(
  iso: string,
  locale: string,
  todayLabel: string,
  yesterdayLabel: string
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ).getTime();
  const diffDays = Math.round((startOfToday - startOfTarget) / 86_400_000);

  let dayPart = '';
  try {
    if (diffDays === 0) {
      dayPart = todayLabel;
    } else if (diffDays === 1) {
      dayPart = yesterdayLabel;
    } else {
      dayPart = new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
      }).format(date);
    }

    const timePart = new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);

    return `${dayPart}, ${timePart}`;
  } catch {
    return '';
  }
}

export function MomentViewerModal({
  moments,
  activeMomentId,
  onSelectMomentId,
  onReport,
  onRequestBlock,
  onRequestDelete,
}: MomentViewerModalProps) {
  const { language, t, format } = useLanguage();
  const isPl = language === 'pl';
  const { navigateToPath } = useRouter();
  const { showToast } = useToast();
  const {
    profile,
    staffRole,
    followingIds,
    likedMomentIds,
    toggleMomentLike,
    fetchMomentLikers,
    startConversation,
    sendMessage,
  } = useWorkspace();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sentQuickReactionsRef = useRef<Set<string>>(new Set());
  const burstTimersRef = useRef<number[]>([]);
  const burstSeqRef = useRef(0);

  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [likers, setLikers] = useState<MomentLikeRecord[]>([]);
  const [likersLoading, setLikersLoading] = useState(false);
  const [likersOpen, setLikersOpen] = useState(false);
  const [reactionBursts, setReactionBursts] = useState<
    Array<{ id: number; emoji: string }>
  >([]);

  useEffect(() => {
    const timersRef = burstTimersRef;
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const activeIndex = activeMomentId
    ? moments.findIndex((m) => m.id === activeMomentId)
    : -1;
  const moment = activeIndex >= 0 ? moments[activeIndex] : null;

  const hasPrev = activeIndex > 0;
  const hasNext = activeIndex >= 0 && activeIndex < moments.length - 1;

  useEffect(() => {
    setIsPlaying(true);
    setReplyText('');
    setLikersOpen(false);
  }, [activeMomentId]);

  useEffect(() => {
    if (moment && profile?.uid && moment.authorId !== profile.uid) {
      recordMomentWatch(profile.uid, moment);
    }
  }, [moment, profile?.uid]);

  const isOwner = Boolean(profile?.uid && moment && profile.uid === moment.authorId);
  const canDelete = Boolean(isOwner || staffRole.canModerate);
  const isLiked = Boolean(moment && likedMomentIds.has(moment.id));

  useEffect(() => {
    if (!moment?.id || !isOwner) {
      setLikers([]);
      setLikersLoading(false);
      return;
    }
    let cancelled = false;
    setLikersLoading(true);
    void fetchMomentLikers(moment.id)
      .then((rows) => {
        if (!cancelled) setLikers(rows);
      })
      .catch(() => {
        if (!cancelled) setLikers([]);
      })
      .finally(() => {
        if (!cancelled) setLikersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchMomentLikers, isOwner, moment?.id]);

  useEffect(() => {
    if (!moment) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') {
        if (e.key === 'Escape') {
          onSelectMomentId(null);
        }
        return;
      }
      if (e.key === 'Escape') {
        if (likersOpen) {
          setLikersOpen(false);
        } else {
          onSelectMomentId(null);
        }
      } else if (e.key === 'ArrowLeft' && hasPrev && !likersOpen) {
        onSelectMomentId(moments[activeIndex - 1].id);
      } else if (e.key === 'ArrowRight' && hasNext && !likersOpen) {
        onSelectMomentId(moments[activeIndex + 1].id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeIndex, hasNext, hasPrev, likersOpen, moment, moments, onSelectMomentId]);

  const timestampLabel = useMemo(() => {
    if (!moment) return '';
    return formatMomentHeaderTimestamp(
      moment.createdAt,
      t.time.locale,
      t.messages.todayDivider,
      t.messages.yesterdayDivider
    );
  }, [moment, t.messages.todayDivider, t.messages.yesterdayDivider, t.time.locale]);

  const toggleMute = () => {
    const vid = videoRef.current;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (vid) {
      vid.muted = nextMuted;
    }
  };

  const handleOpenAuthorProfile = () => {
    if (!moment) return;
    const targetPath =
      moment.authorId === profile?.uid
        ? '/profile'
        : `/profile?uid=${encodeURIComponent(moment.authorId)}`;
    onSelectMomentId(null);
    navigateToPath(targetPath);
  };

  const menuItems: DropdownMenuItem[] = [];
  if (moment) {
    if (moment.mediaKind === 'video') {
      menuItems.push({
        id: 'mute-toggle',
        label: isMuted ? t.moments.viewerUnmuteAria : t.moments.viewerMuteAria,
        icon: isMuted ? (
          <Volume2 className="w-3.5 h-3.5" />
        ) : (
          <VolumeX className="w-3.5 h-3.5" />
        ),
        onSelect: toggleMute,
      });
    }
    menuItems.push({
      id: 'share-moment',
      label: isPl ? 'Udostępnij relację' : 'Share story',
      icon: <Share2 className="w-3.5 h-3.5" />,
      onSelect: () => {
        const shareUrl = `${window.location.origin}/moments?id=${encodeURIComponent(moment.id)}`;
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          void navigator
            .share({
              title: moment.authorName,
              text: moment.text?.slice(0, 140) || moment.authorName,
              url: shareUrl,
            })
            .catch(() => {});
          return;
        }
        if (navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(shareUrl).then(() => {
            showToast({
              title: isPl ? 'Skopiowano link do relacji' : 'Story link copied',
              variant: 'success',
            });
          });
        }
      },
    });
    menuItems.push({
      id: 'open-profile',
      label: t.moments.viewerOpenProfile,
      icon: <User className="w-3.5 h-3.5" />,
      onSelect: handleOpenAuthorProfile,
    });
    if (!isOwner) {
      menuItems.push({
        id: 'report',
        label: t.moments.viewerReportBtn,
        icon: <Flag className="w-3.5 h-3.5" />,
        onSelect: () => onReport(moment),
      });
      if (onRequestBlock) {
        menuItems.push({
          id: 'block',
          label: t.moments.viewerBlockBtn,
          icon: <Ban className="w-3.5 h-3.5" />,
          tone: 'danger',
          dividerBefore: true,
          onSelect: () => onRequestBlock(moment),
        });
      }
    }
    if (canDelete) {
      menuItems.push({
        id: 'delete',
        label: t.moments.viewerDeleteBtn,
        icon: <Trash2 className="w-3.5 h-3.5" />,
        tone: 'danger',
        dividerBefore: !isOwner,
        onSelect: () => onRequestDelete(moment),
      });
    }
  }

  if (!moment) return null;

  const spawnReactionBurst = (emoji: string) => {
    const id = ++burstSeqRef.current;
    setReactionBursts((prev) => [...prev.slice(-5), { id, emoji }]);
    const timerId = window.setTimeout(() => {
      setReactionBursts((prev) => prev.filter((b) => b.id !== id));
      burstTimersRef.current = burstTimersRef.current.filter((tId) => tId !== timerId);
    }, 950);
    burstTimersRef.current.push(timerId);
  };

  const handleToggleLike = () => {
    const wasLiked = likedMomentIds.has(moment.id);
    if (!wasLiked) {
      spawnReactionBurst('❤️');
    }
    void toggleMomentLike(moment).then((confirmed) => {
      if (isOwner) {
        void fetchMomentLikers(moment.id)
          .then((rows) => setLikers(rows))
          .catch(() => {});
      }
      return confirmed;
    });
  };

  const handleQuickReaction = (emoji: string) => {
    spawnReactionBurst(emoji);
    if (!isOwner && followingIds.has(moment.authorId)) {
      const dedupeKey = `${moment.id}:${emoji}`;
      if (sentQuickReactionsRef.current.has(dedupeKey)) return;
      sentQuickReactionsRef.current.add(dedupeKey);
      void startConversation(moment.authorId)
        .then((conv) =>
          sendMessage({
            conversationId: conv.id,
            recipientUid: moment.authorId,
            body: emoji,
          })
        )
        .catch(() => {
          sentQuickReactionsRef.current.delete(dedupeKey);
        });
    }
  };

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed || sendingReply) return;

    if (isOwner) {
      setReplyText('');
      return;
    }

    if (!followingIds.has(moment.authorId)) {
      showToast({
        variant: 'info',
        title: t.errors.messagingFollowRequired,
      });
      return;
    }

    setSendingReply(true);
    try {
      const conv = await startConversation(moment.authorId);
      await sendMessage({
        conversationId: conv.id,
        recipientUid: moment.authorId,
        body: trimmed,
      });
      setReplyText('');
      onSelectMomentId(null);
      navigateToPath(`/messages?chatWith=${encodeURIComponent(moment.authorId)}`);
    } catch (err) {
      showToast({
        variant: 'error',
        title: err instanceof Error ? err.message : t.errors.messagingSendError,
      });
    } finally {
      setSendingReply(false);
    }
  };

  const progressSegments = moments.slice(0, 16);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${moment.authorName} — Status`}
      className="fixed inset-0 z-50 flex items-center justify-center p-0 md:p-6"
    >
      <div
        className="fixed inset-0 bg-[#040711]/92 backdrop-blur-md"
        onClick={() => onSelectMomentId(null)}
        aria-hidden="true"
      />

      <div
        style={{ boxShadow: 'var(--vs-shadow-modal)' }}
        className="vs-modal-in relative z-10 flex h-dvh md:h-[86dvh] md:max-h-[780px] w-full max-w-md flex-col overflow-hidden md:rounded-3xl bg-[#070B16] border-0 md:border md:border-white/15"
      >
        <div className="relative flex-1 w-full h-full bg-[#070B16] flex items-center justify-center">
          <MomentArtwork
            mediaKind={moment.mediaKind}
            mediaUrl={moment.mediaUrl}
            posterUrl={moment.posterUrl}
            creativeBg={moment.creativeBg}
            text={moment.text}
            textColor={moment.textColor}
            stickers={moment.stickers}
            videoRef={videoRef}
            isVideoPlaying={isPlaying}
            isVideoMuted={isMuted}
            playVideoInline
            className="h-full w-full"
          />

          {/* Tap Navigation Zones (Left / Right) kept clear of top & bottom bars */}
          {hasPrev && !likersOpen && (
            <button
              type="button"
              aria-label={t.moments.viewerPrevAria}
              onClick={() => onSelectMomentId(moments[activeIndex - 1].id)}
              className="absolute inset-y-24 left-0 w-1/4 z-20 cursor-pointer focus:outline-none"
            />
          )}
          {hasNext && !likersOpen && (
            <button
              type="button"
              aria-label={t.moments.viewerNextAria}
              onClick={() => onSelectMomentId(moments[activeIndex + 1].id)}
              className="absolute inset-y-24 right-0 w-1/4 z-20 cursor-pointer focus:outline-none"
            />
          )}

          {/* Top Edge Progress Track + Author Header + 3-Dot Menu */}
          <div className="absolute top-0 inset-x-0 z-30 pt-[max(10px,env(safe-area-inset-top))] px-2.5 pb-8 bg-gradient-to-b from-black/75 via-black/30 to-transparent pointer-events-none">
            <div className="flex items-center gap-1 px-0.5">
              {progressSegments.map((m, idx) => (
                <span
                  key={m.id}
                  className={`h-[2.5px] flex-1 rounded-full transition-colors duration-200 ${
                    idx <= activeIndex ? 'bg-white' : 'bg-white/30'
                  }`}
                />
              ))}
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div className="pointer-events-auto flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  aria-label={t.moments.viewerCloseAria}
                  onClick={() => onSelectMomentId(null)}
                  className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-5 h-5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]" />
                </button>

                <button
                  type="button"
                  onClick={handleOpenAuthorProfile}
                  className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer"
                >
                  <Avatar
                    name={moment.authorName}
                    src={moment.authorAvatarUrl}
                    preset={moment.authorAvatarPreset}
                    size="sm"
                    className="w-9 h-9 ring-1 ring-white/25 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[15px] font-bold text-white leading-tight truncate group-hover:underline drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                      {moment.authorName}
                    </p>
                    {timestampLabel && (
                      <p className="text-xs font-medium text-white/85 leading-tight mt-0.5 truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                        {timestampLabel}
                      </p>
                    )}
                  </div>
                </button>
              </div>

              <div className="pointer-events-auto shrink-0">
                <DropdownMenu
                  align="right"
                  items={menuItems}
                  trigger={({ isOpen, toggle, triggerRef, menuId }) => (
                    <button
                      ref={triggerRef}
                      type="button"
                      aria-label={t.vibeCard.moreAria}
                      aria-haspopup="menu"
                      aria-expanded={isOpen}
                      aria-controls={isOpen ? menuId : undefined}
                      onClick={toggle}
                      className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                    >
                      <MoreVertical className="w-5 h-5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]" />
                    </button>
                  )}
                />
              </div>
            </div>
          </div>

          {/* Floating Quick Reaction Burst */}
          {reactionBursts.length > 0 && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-24 z-35 flex justify-center gap-2"
              aria-hidden="true"
            >
              {reactionBursts.map((burst) => (
                <span
                  key={burst.id}
                  className="vs-heart-pop text-4xl drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)] select-none"
                >
                  {burst.emoji}
                </span>
              ))}
            </div>
          )}

          {/* Subtle Desktop Prev/Next Arrows */}
          {hasPrev && !likersOpen && (
            <button
              type="button"
              aria-label={t.moments.viewerPrevAria}
              onClick={() => onSelectMomentId(moments[activeIndex - 1].id)}
              className="hidden md:flex absolute left-3 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white border border-white/15 items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          {hasNext && !likersOpen && (
            <button
              type="button"
              aria-label={t.moments.viewerNextAria}
              onClick={() => onSelectMomentId(moments[activeIndex + 1].id)}
              className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white border border-white/15 items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          {/* Owner Likers Drawer */}
          {isOwner && likersOpen && (
            <div className="absolute inset-0 z-40 flex flex-col justify-end bg-black/60 backdrop-blur-xs">
              <div
                className="absolute inset-0"
                onClick={() => setLikersOpen(false)}
                aria-hidden="true"
              />
              <div className="relative z-10 max-h-[68%] flex flex-col rounded-t-3xl bg-[#131722]/95 border-t border-white/15 shadow-2xl overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Heart className="w-4 h-4 fill-rose-500 text-rose-500 shrink-0" />
                    <h3 className="text-sm font-bold text-white truncate">
                      {t.moments.viewerLikesTitle}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold font-mono-tabular bg-white/10 text-white/90">
                      {likers.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={t.common.close}
                    onClick={() => setLikersOpen(false)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto overscroll-contain p-2 space-y-1">
                  {likersLoading ? (
                    <p className="py-8 text-center text-xs text-white/75">
                      {t.moments.viewerLikesLoading}
                    </p>
                  ) : likers.length === 0 ? (
                    <p className="py-8 text-center text-xs text-white/75 px-4">
                      {t.moments.viewerLikesEmpty}
                    </p>
                  ) : (
                    likers.map((liker) => (
                      <button
                        key={liker.id}
                        type="button"
                        onClick={() => {
                          setLikersOpen(false);
                          onSelectMomentId(null);
                          navigateToPath(
                            liker.userId === profile?.uid
                              ? '/profile'
                              : `/profile?uid=${encodeURIComponent(liker.userId)}`
                          );
                        }}
                        className="w-full px-3 py-2.5 rounded-2xl flex items-center justify-between gap-3 hover:bg-white/10 transition-colors text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar
                            name={liker.likerName}
                            src={liker.likerAvatarUrl}
                            preset={liker.likerAvatarPreset}
                            size="sm"
                            className="w-9 h-9 ring-1 ring-white/20 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">
                              {liker.likerName}
                            </p>
                            <p className="text-xs text-white/70 truncate">
                              @{liker.likerHandle}
                            </p>
                          </div>
                        </div>
                        <Heart className="w-4 h-4 fill-rose-500 text-rose-500 shrink-0" />
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Bottom Bar: Owner Sees Heart Likers Bar; Viewer Sees Reply Pill + Quick Reactions + Heart */}
          <div className="absolute bottom-0 inset-x-0 z-30 px-3 pt-8 pb-[max(14px,env(safe-area-inset-bottom))] bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none">
            <div className="pointer-events-auto flex items-center gap-2.5">
              {isOwner ? (
                <button
                  type="button"
                  onClick={() => setLikersOpen((prev) => !prev)}
                  className="flex-1 min-w-0 h-12 rounded-full bg-[#1C1F26]/85 backdrop-blur-md border border-white/15 px-3.5 flex items-center justify-between gap-2.5 shadow-lg text-white hover:bg-[#242832]/90 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {likers.length > 0 && (
                      <div className="flex items-center -space-x-2 shrink-0">
                        {likers.slice(0, 3).map((liker) => (
                          <Avatar
                            key={liker.id}
                            name={liker.likerName}
                            src={liker.likerAvatarUrl}
                            preset={liker.likerAvatarPreset}
                            size="sm"
                            className="w-7 h-7 ring-2 ring-[#1C1F26]"
                          />
                        ))}
                      </div>
                    )}
                    <Heart className="w-4 h-4 fill-rose-500 text-rose-500 shrink-0" />
                    <span className="text-sm font-semibold truncate">
                      {likersLoading
                        ? t.moments.viewerLikesLoading
                        : format(t.moments.viewerLikesCount, { count: likers.length })}
                    </span>
                  </div>
                  <ChevronUp className="w-4 h-4 text-white/75 shrink-0" />
                </button>
              ) : (
                <form
                  onSubmit={(e) => void handleReplySubmit(e)}
                  className="flex-1 min-w-0 h-12 rounded-full bg-[#1C1F26]/85 backdrop-blur-md border border-white/12 pl-4 pr-2 flex items-center gap-1.5 shadow-lg"
                >
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={t.vibeCard.commentReplyAction}
                    maxLength={500}
                    aria-label={t.vibeCard.commentReplyAction}
                    className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-white/85 focus:outline-none"
                  />

                  {replyText.trim().length > 0 ? (
                    <button
                      type="submit"
                      disabled={sendingReply}
                      aria-label={t.vibeCard.commentSubmit}
                      className="w-9 h-9 rounded-full bg-[var(--vs-accent)] hover:brightness-110 text-white flex items-center justify-center shrink-0 transition-transform active:scale-95 disabled:opacity-60 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  ) : (
                    <div className="flex items-center gap-0.5 shrink-0">
                      {QUICK_REACTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleQuickReaction(emoji)}
                          aria-label={emoji}
                          className="w-9 h-9 rounded-full flex items-center justify-center text-[19px] leading-none hover:bg-white/10 active:scale-90 transition-transform cursor-pointer"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </form>
              )}

              <button
                type="button"
                onClick={handleToggleLike}
                aria-label={isLiked ? t.vibeCard.unlikeAria : t.vibeCard.likeAria}
                aria-pressed={isLiked}
                className={`w-12 h-12 rounded-full shrink-0 bg-[#1C1F26]/85 backdrop-blur-md border border-white/12 flex items-center justify-center shadow-lg transition-transform active:scale-90 cursor-pointer ${
                  isLiked ? 'text-rose-500' : 'text-white hover:text-white/90'
                }`}
              >
                <Heart
                  className={`w-[22px] h-[22px] ${isLiked ? 'vs-heart-pop' : ''}`}
                  strokeWidth={2}
                  fill={isLiked ? 'currentColor' : 'none'}
                />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
