import React from 'react';
import {
  Calendar,
  Check,
  Clock,
  Eye,
  Heart,
  MessageCircle,
  Music2,
  Plus,
  UserCheck,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { VibeItem } from '../../types/vibe';
import {
  formatDisplayNameOnly,
  formatFullDateTime,
  formatRelativeTime,
} from '../../utils/formatters';
import { renderTextWithHashtags } from '../../utils/hashtags';
import { Avatar } from '../ui/Avatar';

export interface ClipInfoOverlayProps {
  clip: VibeItem;
  durationSeconds: number;
  isOwnClip: boolean;
  isFollowing?: boolean;
  isPendingFollow?: boolean;
  isFollowBusy?: boolean;
  onClose: () => void;
  onOpenAuthorProfile: (authorId: string) => void;
  onToggleFollow?: () => void;
  onOpenComments?: () => void;
  onHashtagClick?: (tag: string) => void;
}

function formatDurationClock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function ClipInfoOverlay({
  clip,
  durationSeconds,
  isOwnClip,
  isFollowing = false,
  isPendingFollow = false,
  isFollowBusy = false,
  onClose,
  onOpenAuthorProfile,
  onToggleFollow,
  onOpenComments,
  onHashtagClick,
}: ClipInfoOverlayProps) {
  const { language, t } = useLanguage();

  const viewsValue = Math.max(0, clip.viewsCount ?? 0);
  const likesValue = Math.max(0, clip.likesCount ?? 0);
  const commentsValue = Math.max(0, clip.commentsCount ?? 0);
  const formattedNumber = (val: number) =>
    new Intl.NumberFormat(t.time.locale).format(val);

  const createdFull = formatFullDateTime(clip.createdAt, language);
  const createdRelative = formatRelativeTime(clip.createdAt, language);

  const visibilityLabel =
    clip.visibility === 'followers'
      ? t.create.visibilityFollowers
      : clip.visibility === 'draft'
      ? t.create.visibilityDraft
      : t.create.visibilitySpace;

  const extraHashtags = (clip.hashtags ?? []).filter(
    (tag) => !clip.content.toLowerCase().includes(`#${tag.toLowerCase()}`)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.clips.clipInfoTitle}
      data-no-swipe="true"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      onContextMenu={(e) => e.preventDefault()}
      className="vs-no-callout absolute inset-0 z-35 bg-[#04070F]/65 backdrop-blur-md p-3.5 sm:p-5 flex items-center justify-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="vs-modal-in w-full max-w-[390px] rounded-[28px] bg-[#0A1020]/90 backdrop-blur-2xl border border-white/15 shadow-[0_28px_70px_-14px_rgba(2,5,14,0.92)] text-white overflow-hidden"
      >
        {/* Editorial Header */}
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-[#B8A9FF] shrink-0" aria-hidden="true" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B8A9FF] truncate">
              {t.clips.clipInfoTitle}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="min-w-[44px] min-h-[44px] -mr-2 -my-2 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          {/* Creator Attribution Row */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuthorProfile(clip.authorId);
              }}
              className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
            >
              <div className="rounded-full ring-2 ring-[#B8A9FF]/50 shrink-0">
                <Avatar
                  name={clip.authorName}
                  src={clip.authorAvatarUrl}
                  preset={clip.authorAvatarPreset}
                  size="md"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-white/55">
                  {t.clips.clipInfoCreator}
                </p>
                <p className="font-display text-sm sm:text-[15px] font-semibold text-white truncate group-hover:text-[#B8A9FF] transition-colors flex items-center gap-1.5">
                  <span className="truncate">
                    {formatDisplayNameOnly(clip.authorName, t.profile.defaultCreatorName)}
                  </span>
                  <UserCheck className="w-3.5 h-3.5 text-[#B8A9FF] opacity-85 shrink-0" />
                </p>
              </div>
            </button>

            {!isOwnClip && onToggleFollow && (
              <button
                type="button"
                onClick={onToggleFollow}
                disabled={isFollowBusy}
                className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                  isFollowing || isPendingFollow
                    ? 'bg-white/15 text-white border border-white/20 hover:bg-white/25'
                    : 'bg-[#6D4AFF] text-white hover:bg-[#5B38EE]'
                }`}
              >
                {isFollowing ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>
                  {isFollowing
                    ? t.clips.followingCreator
                    : isPendingFollow
                    ? t.clips.requestedCreator
                    : t.clips.followCreator}
                </span>
              </button>
            )}
          </div>

          {/* Architectural 3-Column Tabular Stats */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-white/[0.05] border border-white/10 px-3 py-2.5 flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5 text-[#8CC8FF]">
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span className="text-[11px] font-medium text-white/65 truncate">
                  {t.clips.clipInfoViews}
                </span>
              </div>
              <span className="font-mono-tabular tabular-nums text-lg font-bold text-white leading-tight">
                {formattedNumber(viewsValue)}
              </span>
            </div>

            <div className="rounded-2xl bg-white/[0.05] border border-white/10 px-3 py-2.5 flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5 text-rose-400">
                <Heart className="w-3.5 h-3.5 shrink-0" />
                <span className="text-[11px] font-medium text-white/65 truncate">
                  {t.clips.clipInfoLikes}
                </span>
              </div>
              <span className="font-mono-tabular tabular-nums text-lg font-bold text-white leading-tight">
                {formattedNumber(likesValue)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                if (onOpenComments) {
                  onClose();
                  onOpenComments();
                }
              }}
              disabled={!onOpenComments}
              className="rounded-2xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 px-3 py-2.5 flex flex-col gap-0.5 text-left transition-colors cursor-pointer disabled:cursor-default"
            >
              <div className="flex items-center gap-1.5 text-[#6EE7B7]">
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="text-[11px] font-medium text-white/65 truncate">
                  {t.clips.clipInfoComments}
                </span>
              </div>
              <span className="font-mono-tabular tabular-nums text-lg font-bold text-white leading-tight">
                {formattedNumber(commentsValue)}
              </span>
            </button>
          </div>

          {/* Creation Date & Technical Specs */}
          <div className="rounded-2xl bg-white/[0.035] border border-white/10 px-3.5 py-3 space-y-2">
            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-[#B8A9FF] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-white/55">{t.clips.clipInfoCreatedAt}</p>
                <p className="text-xs sm:text-[13px] font-medium text-white leading-snug">
                  {createdFull}
                  {createdRelative ? (
                    <span className="text-white/60"> · {createdRelative}</span>
                  ) : null}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/75">
              <span className="inline-flex items-center gap-1 font-mono-tabular tabular-nums text-white/90">
                <Clock className="w-3.5 h-3.5 text-[#8CC8FF]" />
                {formatDurationClock(durationSeconds)}
              </span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span>{visibilityLabel}</span>
              {clip.aspectRatio && (
                <>
                  <span className="text-white/30" aria-hidden="true">·</span>
                  <span className="font-mono-tabular tabular-nums">{clip.aspectRatio}</span>
                </>
              )}
            </div>
          </div>

          {/* Title, Full Caption, Hashtags & Music */}
          {(clip.title || clip.content || extraHashtags.length > 0 || clip.musicAttribution?.title) && (
            <div className="max-h-[24vh] overflow-y-auto no-scrollbar space-y-2 pr-0.5">
              {clip.title && (
                <h3 className="font-display text-sm sm:text-[15px] font-semibold text-white leading-snug">
                  {clip.title}
                </h3>
              )}
              {clip.content && (
                <p className="text-xs sm:text-[13px] text-white/85 leading-relaxed whitespace-pre-wrap [&_button]:!text-[#B8A9FF]">
                  {onHashtagClick
                    ? renderTextWithHashtags(clip.content, (tag) => {
                        onClose();
                        onHashtagClick(tag);
                      })
                    : clip.content}
                </p>
              )}
              {extraHashtags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {extraHashtags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        onClose();
                        onHashtagClick?.(tag);
                      }}
                      className="text-xs font-semibold text-[#B8A9FF] hover:text-white hover:underline cursor-pointer"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}
              {clip.musicAttribution?.title && (
                <div className="pt-1 flex items-center gap-2 text-xs text-[#B8A9FF]">
                  <Music2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {clip.musicAttribution.title}
                    {clip.musicAttribution.artist
                      ? ` · ${clip.musicAttribution.artist}`
                      : ''}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Subtle Dismiss Hint */}
          <p className="text-center text-[11px] text-white/50 pt-0.5">
            {t.clips.clipInfoTapToClose}
          </p>
        </div>
      </div>
    </div>
  );
}
