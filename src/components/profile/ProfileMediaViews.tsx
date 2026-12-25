import React, { useState } from 'react';
import {
  Bookmark,
  Edit3,
  Eye,
  Film,
  FolderHeart,
  Globe,
  Heart,
  Lock,
  MessageCircle,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { UserCollection, VibeItem } from '../../types/vibe';
import { isVideoMediaUrl } from '../../utils/media';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState, Skeleton, VibeCardSkeleton } from '../ui/FeedbackStates';
import { Select } from '../ui/FormControls';
import { VibeCard } from '../vibe/VibeCard';
import { CollectionCover } from './CollectionCover';

const TILE_BACKDROP: Record<VibeItem['backdropVariant'], string> = {
  none: 'bg-gradient-to-br from-[#EEF2FA] to-[#E2E8F5] dark:from-[#121A2F] dark:to-[#0B101E]',
  'violet-blue':
    'bg-gradient-to-br from-[#6D4AFF]/30 via-[#8CC8FF]/20 to-[#101627]',
  'mint-navy':
    'bg-gradient-to-br from-[#6EE7B7]/28 via-[#151D33] to-[#080C17]',
  'lavender-mist':
    'bg-gradient-to-br from-[#B8A9FF]/35 via-[#6D4AFF]/22 to-[#101627]',
};

interface ProfilePostsGridProps {
  posts: VibeItem[];
  onSelectPost: (post: VibeItem) => void;
  onSelectClip?: (clip: VibeItem) => void;
}

export function ProfilePostsGrid({
  posts,
  onSelectPost,
  onSelectClip,
}: ProfilePostsGridProps) {
  const { t } = useLanguage();
  const { isLowPower } = useTheme();
  const { likeOverrides } = useWorkspace();
  const [brokenImages, setBrokenImages] = useState<Set<string>>(() => new Set());

  return (
    <div className="grid grid-cols-3 gap-[2px] sm:gap-2">
      {posts.map((post) => {
        const isClip = post.format === 'clip';
        const effectiveLiked = likeOverrides[post.id]?.likedByMe ?? post.likedByMe;
        const effectiveLikesCount = likeOverrides[post.id]?.likesCount ?? post.likesCount;
        const previewSrc = isClip
          ? post.posterUrl || post.mediaPreviewUrl || post.videoUrl
          : post.mediaPreviewUrl;
        const hasMedia = Boolean(previewSrc) && !brokenImages.has(post.id);
        const isVideoSrc = isClip && isVideoMediaUrl(previewSrc) && !post.posterUrl;

        return (
          <button
            key={post.id}
            type="button"
            onClick={() => (isClip && onSelectClip ? onSelectClip(post) : onSelectPost(post))}
            className="group relative aspect-[4/5] sm:rounded-xl overflow-hidden border-0 sm:border sm:border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] cursor-pointer"
          >
            {hasMedia ? (
              isVideoSrc ? (
                <video
                  src={previewSrc}
                  muted
                  playsInline
                  preload={isLowPower ? 'none' : 'metadata'}
                  onError={() =>
                    setBrokenImages((prev) => new Set(prev).add(post.id))
                  }
                  className="w-full h-full object-cover bg-[#080C17] transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <img
                  src={previewSrc}
                  alt={post.title || (isClip ? t.clips.previewAlt : t.vibeCard.mediaAlt)}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenImages((prev) => new Set(prev).add(post.id))
                  }
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
              )
            ) : (
              <div
                className={`w-full h-full p-2.5 sm:p-3.5 flex flex-col justify-between ${TILE_BACKDROP[post.backdropVariant]}`}
              >
                {post.visibility === 'draft' && (
                  <div className="flex items-center justify-end text-[10px] sm:text-[11px] font-medium text-[#28334E] dark:text-[#D7E0F2]">
                    <Lock className="w-3 h-3 shrink-0" />
                  </div>
                )}
                <div className="space-y-1">
                  {post.title && (
                    <p className="text-[11px] sm:text-xs font-semibold text-[#0C1224] dark:text-[#F1F5FB] line-clamp-1">
                      {post.title}
                    </p>
                  )}
                  <p className="text-[11px] sm:text-xs text-[#28334E] dark:text-[#D7E0F2] line-clamp-3 sm:line-clamp-4 leading-snug sm:leading-relaxed">
                    {post.content}
                  </p>
                </div>
              </div>
            )}

            {/* Top-right video badge for clips (matches screenshot) */}
            {isClip && (
              <span
                aria-hidden="true"
                className="absolute top-2 right-2 w-6 h-6 rounded-lg bg-black/45 border border-white/75 flex items-center justify-center text-white shadow-sm"
              >
                <Play className="w-3 h-3 ml-0.5" fill="currentColor" />
              </span>
            )}

            {/* Desktop Hover Metrics Overlay */}
            <div className="absolute inset-0 bg-black/40 opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 hidden sm:flex items-center justify-center gap-4 text-xs font-semibold text-white tabular-nums">
              {isClip ? (
                <span className="inline-flex items-center gap-1.5">
                  <Eye className="w-4 h-4" />
                  {new Intl.NumberFormat(t.time.locale).format(post.viewsCount ?? 0)}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Heart
                    className="w-4 h-4"
                    fill={effectiveLiked ? 'currentColor' : 'none'}
                  />
                  {effectiveLikesCount}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4" />
                {post.commentsCount}
              </span>
            </div>

            {/* Bottom-left Eye count (clips) or Heart count (posts) */}
            <div className="absolute inset-x-0 bottom-0 px-2 py-1.5 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex items-center justify-between text-[11px] font-semibold text-white tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
              {isClip ? (
                <span className="inline-flex items-center gap-1 font-mono-tabular">
                  <Eye className="w-3.5 h-3.5" strokeWidth={2} />
                  {new Intl.NumberFormat(t.time.locale).format(post.viewsCount ?? 0)}
                </span>
              ) : (
                <span className="sm:hidden inline-flex items-center gap-1 font-mono-tabular">
                  <Heart
                    className="w-3 h-3"
                    fill={effectiveLiked ? 'currentColor' : 'none'}
                  />
                  {effectiveLikesCount}
                </span>
              )}
              {post.visibility === 'followers' && (
                <Lock className="w-2.5 h-2.5 text-[#B8A9FF] ml-auto" />
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}

interface ProfileClipsSectionProps {
  clips: VibeItem[];
  isOwnProfile: boolean;
  onOpenClipsStage: (clipId?: string) => void;
  onGoCreate: () => void;
}

export function ProfileClipsSection({
  clips,
  isOwnProfile,
  onOpenClipsStage,
  onGoCreate,
}: ProfileClipsSectionProps) {
  const { t } = useLanguage();
  const { isLowPower } = useTheme();
  const [brokenPosters, setBrokenPosters] = useState<Set<string>>(() => new Set());

  if (clips.length === 0) {
    return (
      <EmptyState
        icon={<Film className="w-6 h-6" />}
        title={t.profile.emptyClipsTitle}
        description={
          isOwnProfile
            ? t.profile.emptyClipsDesc
            : t.profile.emptyClipsVisitorDesc
        }
        actionLabel={isOwnProfile ? t.profile.emptyClipsCta : undefined}
        onAction={isOwnProfile ? onGoCreate : undefined}
      />
    );
  }

  return (
    <div className="grid grid-cols-3 gap-[2px] sm:gap-2">
      {clips.map((clip) => {
        const previewSrc = clip.posterUrl || clip.mediaPreviewUrl || clip.videoUrl;
        const hasMedia = Boolean(previewSrc) && !brokenPosters.has(clip.id);
        const isVideoSrc = isVideoMediaUrl(previewSrc) && !clip.posterUrl;
        return (
          <button
            key={clip.id}
            type="button"
            onClick={() => onOpenClipsStage(clip.id)}
            aria-label={clip.title || t.clips.previewAlt}
            className="relative aspect-[9/16] w-full sm:rounded-xl overflow-hidden border-0 sm:border sm:border-[var(--vs-border)] bg-[#080C17] text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)]"
          >
            {hasMedia ? (
              isVideoSrc ? (
                <video
                  src={previewSrc}
                  muted
                  playsInline
                  preload={isLowPower ? 'none' : 'metadata'}
                  onError={() =>
                    setBrokenPosters((prev) => new Set(prev).add(clip.id))
                  }
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <img
                  src={previewSrc}
                  alt={clip.title || t.clips.previewAlt}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenPosters((prev) => new Set(prev).add(clip.id))
                  }
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              )
            ) : (
              <div
                className={`w-full h-full p-3 flex flex-col justify-end ${TILE_BACKDROP[clip.backdropVariant]}`}
              >
                <p className="text-[11px] text-[#F1F5FB] line-clamp-4 leading-snug">
                  {clip.title || clip.content}
                </p>
              </div>
            )}

            <span
              aria-hidden="true"
              className="absolute top-2 right-2 w-6 h-6 rounded-lg bg-black/45 border border-white/75 flex items-center justify-center text-white shadow-sm"
            >
              <Play className="w-3 h-3 ml-0.5" fill="currentColor" />
            </span>

            <div className="absolute inset-x-0 bottom-0 px-2 py-1.5 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex items-center justify-between text-[11px] font-semibold text-white tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
              <span className="inline-flex items-center gap-1 font-mono-tabular">
                <Eye className="w-3.5 h-3.5" strokeWidth={2} />
                {new Intl.NumberFormat(t.time.locale).format(clip.viewsCount ?? 0)}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

interface OwnerSavedSectionProps {
  savedPosts: VibeItem[];
  loading: boolean;
  collections: UserCollection[];
  savedCollectionMap: Record<string, string | null>;
  onAssignCollection: (postId: string, collectionId: string | null) => Promise<void>;
  onToggleBookmark: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
  onOpenClips: () => void;
  onBrowseHome: () => void;
}

export function OwnerSavedSection({
  savedPosts,
  loading,
  collections,
  savedCollectionMap,
  onAssignCollection,
  onToggleBookmark,
  onDelete,
  onOpenClips,
  onBrowseHome,
}: OwnerSavedSectionProps) {
  const { t } = useLanguage();
  const [filterColId, setFilterColId] = useState<string>('all');
  const [busyPostId, setBusyPostId] = useState<string | null>(null);

  const visiblePosts = savedPosts.filter((post) => {
    if (filterColId === 'all') return true;
    const assigned = savedCollectionMap[post.id] ?? null;
    if (filterColId === 'none') return !assigned;
    return assigned === filterColId;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl px-4 py-3 bg-[#EEF2FA] dark:bg-[#101627] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.14)]">
        <div className="flex items-center gap-2 text-xs text-[#465473] dark:text-[#9FB0CF]">
          <Lock className="w-3.5 h-3.5 text-[#5B37EB] dark:text-[#B8A9FF] shrink-0" />
          <span>{t.profile.savedOwnerOnlyNote}</span>
        </div>

        {collections.length > 0 && (
          <div className="sm:w-56">
            <Select
              id="saved-collection-filter"
              label={t.profile.tabCollections}
              value={filterColId}
              onChange={(e) => setFilterColId(e.target.value)}
              options={[
                { value: 'all', label: t.profile.collectionAllSavedFilter },
                { value: 'none', label: t.profile.collectionUncategorized },
                ...collections.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-4">
          <VibeCardSkeleton />
          <VibeCardSkeleton />
        </div>
      ) : visiblePosts.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="w-6 h-6" />}
          title={t.profile.emptySavedTitle}
          description={t.profile.emptySavedDesc}
          actionLabel={t.profile.emptySavedCta}
          onAction={onBrowseHome}
        />
      ) : (
        <div className="space-y-4">
          {visiblePosts.map((post) => {
            const currentColId = savedCollectionMap[post.id] ?? '';
            return (
              <div key={post.id} className="space-y-2">
                {collections.length > 0 && (
                  <div className="flex justify-end px-1">
                    <div className="w-full sm:w-64">
                      <Select
                        id={`assign-col-${post.id}`}
                        label={t.profile.assignCollectionLabel}
                        disabled={busyPostId === post.id}
                        value={currentColId}
                        onChange={async (e) => {
                          const nextVal = e.target.value || null;
                          setBusyPostId(post.id);
                          try {
                            await onAssignCollection(post.id, nextVal);
                          } finally {
                            setBusyPostId(null);
                          }
                        }}
                        options={[
                          { value: '', label: t.profile.assignCollectionNone },
                          ...collections.map((c) => ({ value: c.id, label: c.name })),
                        ]}
                      />
                    </div>
                  </div>
                )}
                <VibeCard
                  item={post}
                  onToggleBookmark={onToggleBookmark}
                  onDelete={onDelete}
                  onOpenClips={onOpenClips}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface OwnerCollectionsSectionProps {
  collections: UserCollection[];
  savedPosts: VibeItem[];
  savedCollectionMap: Record<string, string | null>;
  onCreateClick: () => void;
  onEditClick: (col: UserCollection) => void;
  onDeleteClick: (col: UserCollection) => void;
  onSelectCollection: (col: UserCollection) => void;
}

export function OwnerCollectionsSection({
  collections,
  savedPosts,
  savedCollectionMap,
  onCreateClick,
  onEditClick,
  onDeleteClick,
  onSelectCollection,
}: OwnerCollectionsSectionProps) {
  const { t, format } = useLanguage();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl px-4 py-3 bg-[#EEF2FA] dark:bg-[#101627] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.14)]">
        <div className="flex items-center gap-2 text-xs text-[#465473] dark:text-[#9FB0CF]">
          <Lock className="w-3.5 h-3.5 text-[#5B37EB] dark:text-[#B8A9FF] shrink-0" />
          <span>{t.profile.collectionsOwnerOnlyNote}</span>
        </div>
        <Button
          size="sm"
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={onCreateClick}
        >
          {t.profile.createCollectionBtn}
        </Button>
      </div>

      {collections.length === 0 ? (
        <EmptyState
          icon={<FolderHeart className="w-6 h-6" />}
          title={t.profile.collectionEmptyTitle}
          description={t.profile.collectionEmptyDesc}
          actionLabel={t.profile.createCollectionBtn}
          onAction={onCreateClick}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {collections.map((col) => {
            const liveCount = savedPosts.filter(
              (p) => savedCollectionMap[p.id] === col.id
            ).length;
            const displayCount = Math.max(
              col.itemsCount,
              col.postIds?.length ?? 0,
              liveCount
            );

            return (
              <Card
                key={col.id}
                padding="none"
                interactive
                className="overflow-hidden flex flex-col justify-between"
              >
                <button
                  type="button"
                  onClick={() => onSelectCollection(col)}
                  className="text-left w-full cursor-pointer group"
                >
                  <CollectionCover
                    coverVariant={col.coverVariant}
                    coverUrl={col.coverUrl}
                    alt={col.name}
                    className="h-32 w-full"
                  >
                    <div className="h-full p-3.5 flex flex-col justify-between text-white">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-medium">
                          {col.visibility === 'private' ? (
                            <Lock className="w-3 h-3" />
                          ) : (
                            <Globe className="w-3 h-3 text-[#6EE7B7]" />
                          )}
                          {col.visibility === 'private'
                            ? t.profile.collectionPrivateOption
                            : t.profile.collectionSpaceOption}
                        </span>
                      </div>
                      <h4 className="font-display text-base font-bold truncate group-hover:underline">
                        {col.name}
                      </h4>
                    </div>
                  </CollectionCover>

                  {col.description && (
                    <p className="px-4 pt-3 text-xs text-[#465473] dark:text-[#9FB0CF] line-clamp-2">
                      {col.description}
                    </p>
                  )}
                </button>

                <div className="px-4 py-3 mt-2 border-t border-[#DCE3F0] dark:border-[rgba(184,169,255,0.12)] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectCollection(col)}
                    className="text-xs font-medium text-[#5B37EB] dark:text-[#B8A9FF] tabular-nums hover:underline cursor-pointer"
                  >
                    {format(t.profile.collectionItemsLabel, {
                      count: displayCount,
                    })}
                  </button>

                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={t.profile.collectionModalEditTitle}
                      onClick={() => onEditClick(col)}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={t.common.delete}
                      onClick={() => onDeleteClick(col)}
                      className="text-rose-600 dark:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface PublicCollectionsSectionProps {
  collections: UserCollection[];
  loading?: boolean;
  onSelectCollection: (col: UserCollection) => void;
  emptyTitle: string;
  emptyDescription: string;
}

export function PublicCollectionsSection({
  collections,
  loading = false,
  onSelectCollection,
  emptyTitle,
  emptyDescription,
}: PublicCollectionsSectionProps) {
  const { t, format } = useLanguage();

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl hidden lg:block" />
      </div>
    );
  }

  if (collections.length === 0) {
    return (
      <EmptyState
        icon={<FolderHeart className="w-6 h-6" />}
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {collections.map((col) => {
        const displayCount = Math.max(col.itemsCount, col.postIds?.length ?? 0);
        return (
          <Card
            key={col.id}
            padding="none"
            interactive
            className="overflow-hidden flex flex-col justify-between"
          >
            <button
              type="button"
              onClick={() => onSelectCollection(col)}
              className="text-left w-full cursor-pointer group flex-1 flex flex-col"
            >
              <CollectionCover
                coverVariant={col.coverVariant}
                coverUrl={col.coverUrl}
                alt={col.name}
                className="h-32 w-full"
              >
                <div className="h-full p-3.5 flex flex-col justify-between text-white">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-medium text-[#6EE7B7]">
                      <Globe className="w-3 h-3" />
                      {t.profile.collectionSpaceOption}
                    </span>
                    <span className="tabular-nums">
                      {format(t.profile.collectionItemsLabel, {
                        count: displayCount,
                      })}
                    </span>
                  </div>
                  <h4 className="font-display text-base font-bold truncate group-hover:underline">
                    {col.name}
                  </h4>
                </div>
              </CollectionCover>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                {col.description ? (
                  <p className="text-xs text-[#465473] dark:text-[#9FB0CF] line-clamp-2 leading-relaxed">
                    {col.description}
                  </p>
                ) : (
                  <span />
                )}

                <div className="pt-2 border-t border-[#DCE3F0] dark:border-[rgba(184,169,255,0.12)] flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {col.ownerName && (
                      <>
                        <Avatar
                          name={col.ownerName}
                          src={col.ownerAvatarUrl}
                          preset={col.ownerAvatarPreset}
                          size="sm"
                        />
                        <span className="text-[#465473] dark:text-[#9FB0CF] truncate">
                          @{col.ownerHandle || 'user'}
                        </span>
                      </>
                    )}
                  </div>
                  <span className="font-semibold text-[#5B37EB] dark:text-[#B8A9FF] whitespace-nowrap shrink-0">
                    {t.profile.browseCollectionCta}
                  </span>
                </div>
              </div>
            </button>
          </Card>
        );
      })}
    </div>
  );
}
