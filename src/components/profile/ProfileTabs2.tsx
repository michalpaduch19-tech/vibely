import React, { useMemo, useState } from 'react';
import {
  Award,
  Bookmark,
  ExternalLink,
  Film,
  FolderHeart,
  Globe,
  Grid3X3,
  Info,
  LayoutList,
  Layers,
  Link2,
  List,
  Mail,
  MapPin,
  Pin,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { ProfileBadgesTab } from '../badges/ProfileBadgesTab';
import { CircleProfilePreview } from '../circles/CircleProfilePreview';
import type { BadgeCollectionId, BadgeDefinition } from '../../types/badges';
import { Button } from '../ui/Button';
import type { UserCollection, UserProfile, VibeItem, VibeMoment } from '../../types/vibe';
import {
  canViewerSeeField,
  getCardStyleClass,
  PROFILE_ACHIEVEMENT_CATALOG,
  sanitizeExternalUrl,
  type Profile2TabId,
  type UnlockedAchievement,
  type UserProfileExtended,
} from '../../types/profile2';
import {
  OwnerCollectionsSection,
  OwnerSavedSection,
  ProfileClipsSection,
  ProfilePostsGrid,
  PublicCollectionsSection,
} from './ProfileMediaViews';
import { ProfileWidgetsSection } from './ProfileWidgetsSection';

type PostLayoutMode = 'grid' | 'list' | 'masonry';
type PostSortMode = 'newest' | 'popular';

interface ProfileTabs2Props {
  activeTab: Profile2TabId;
  onChangeTab: (tab: Profile2TabId) => void;
  displayProfile: UserProfile;
  ext: UserProfileExtended;
  isOwnProfile: boolean;
  isFollowing: boolean;
  posts: VibeItem[];
  clips: VibeItem[];
  savedPosts: VibeItem[];
  savedLoading: boolean;
  savedIds: Set<string>;
  savedCollectionMap: Record<string, string | null>;
  collections: UserCollection[];
  publicCollections: UserCollection[];
  collectionsLoading: boolean;
  moments: VibeMoment[];
  circlesCount: number;
  unlockedAchievements: UnlockedAchievement[];
  accentHex: string;
  onSelectPost: (post: VibeItem) => void;
  onSelectClip: (clip: VibeItem) => void;
  onTogglePinPost: (postId: string) => void;
  onTogglePinClip: (clipId: string) => void;
  onOpenMomentComposer: () => void;
  onSelectMoment: (momentId: string) => void;
  onOpenAchievements: () => void;
  onCreateCollection: () => void;
  onEditCollection: (c: UserCollection) => void;
  onDeleteCollection: (c: UserCollection) => void;
  onViewCollection: (c: UserCollection) => void;
  onToggleBookmark: (postId: string) => Promise<void>;
  onAssignCollection: (postId: string, collectionId: string | null) => Promise<void>;
  onLinkClick: (target: string) => void;
  onOpenCreatePost?: () => void;
  youthSafeMode?: boolean;
  isDeletingPostId?: string | null;
  onDeletePost?: (postId: string) => Promise<void>;
  onOpenClipsStage: (clipId?: string) => void;
  onGoCreateClip: () => void;
  onBrowseHome: () => void;
  initialBadgeCollection?: BadgeCollectionId | null;
  onBadgesUnlocked?: (
    badges: BadgeDefinition[],
    context: {
      pinnedCount: number;
      onPin: (id: string) => void;
      onViewCollection: (colId: string) => void;
      onMute: () => void;
    },
  ) => void;
  onPinnedBadgesChange?: (pinnedIds: string[]) => void;
}

export function ProfileTabs2({
  activeTab,
  onChangeTab,
  displayProfile,
  ext,
  isOwnProfile,
  isFollowing,
  posts,
  clips,
  savedPosts,
  savedLoading,
  savedIds,
  savedCollectionMap,
  collections,
  publicCollections,
  collectionsLoading,
  moments,
  circlesCount,
  unlockedAchievements,
  accentHex,
  onSelectPost,
  onSelectClip,
  onTogglePinPost,
  onTogglePinClip,
  onOpenMomentComposer,
  onSelectMoment,
  onOpenAchievements,
  onCreateCollection,
  onEditCollection,
  onDeleteCollection,
  onViewCollection,
  onToggleBookmark,
  onAssignCollection,
  onLinkClick,
  onOpenCreatePost,
  onDeletePost,
  onOpenClipsStage,
  onGoCreateClip,
  onBrowseHome,
  initialBadgeCollection,
  onBadgesUnlocked,
  onPinnedBadgesChange,
}: ProfileTabs2Props) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const cardCls = getCardStyleClass(ext.cardStyle);

  const [postLayout, setPostLayout] = useState<PostLayoutMode>('grid');
  const [postSort, setPostSort] = useState<PostSortMode>('newest');
  const [postFilter, setPostFilter] = useState<'all' | 'media' | 'text'>('all');
  const [clipSort, setClipSort] = useState<'newest' | 'views'>('newest');
  const [collectionsMode, setCollectionsMode] = useState<'collections' | 'saved'>('collections');

  const tabs: Array<{ id: Profile2TabId; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: isPl ? 'Przegląd' : 'Overview', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'posts', label: isPl ? 'Posty' : 'Posts', icon: <Grid3X3 className="w-4 h-4" /> },
    { id: 'clips', label: 'VibeClips', icon: <Film className="w-4 h-4" /> },
    { id: 'moments', label: 'VibeMoments', icon: <Layers className="w-4 h-4" /> },
    { id: 'collections', label: isPl ? 'Kolekcje' : 'Collections', icon: <FolderHeart className="w-4 h-4" /> },
    { id: 'circles', label: 'VibeCircle', icon: <Users className="w-4 h-4" /> },
    { id: 'badges', label: isPl ? 'Odznaki' : 'Badges', icon: <Award className="w-4 h-4" /> },
    { id: 'about', label: isPl ? 'O mnie' : 'About', icon: <Info className="w-4 h-4" /> },
  ];

  const filteredPosts = useMemo(() => {
    const base = posts.filter((p) => {
      if (postFilter === 'media') return Boolean(p.mediaPreviewUrl);
      if (postFilter === 'text') return !p.mediaPreviewUrl;
      return true;
    });
    const sorted = [...base].sort((a, b) => {
      const aPinned = ext.pinnedPostIds.includes(a.id) ? 1 : 0;
      const bPinned = ext.pinnedPostIds.includes(b.id) ? 1 : 0;
      if (aPinned !== bPinned) return bPinned - aPinned;
      if (postSort === 'popular') {
        return (b.likesCount || 0) + (b.commentsCount || 0) - ((a.likesCount || 0) + (a.commentsCount || 0));
      }
      return Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '');
    });
    return sorted;
  }, [posts, postFilter, postSort, ext.pinnedPostIds]);

  const sortedClips = useMemo(() => {
    return [...clips].sort((a, b) => {
      const aPinned = ext.pinnedClipIds.includes(a.id) ? 1 : 0;
      const bPinned = ext.pinnedClipIds.includes(b.id) ? 1 : 0;
      if (aPinned !== bPinned) return bPinned - aPinned;
      if (clipSort === 'views') return (b.viewsCount || 0) - (a.viewsCount || 0);
      return Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '');
    });
  }, [clips, clipSort, ext.pinnedClipIds]);

  const pinnedPosts = useMemo(
    () => posts.filter((p) => ext.pinnedPostIds.includes(p.id)).slice(0, 3),
    [posts, ext.pinnedPostIds]
  );

  const canSeeCollections = canViewerSeeField(ext.privacy.collections, isOwnProfile, isFollowing);
  const canSeeCircles = canViewerSeeField(ext.privacy.circles, isOwnProfile, isFollowing);
  const canSeeInterests = canViewerSeeField(ext.privacy.interests, isOwnProfile, isFollowing);
  const canSeeLanguages = canViewerSeeField(ext.privacy.languages, isOwnProfile, isFollowing);
  const canSeeSocials = canViewerSeeField(ext.privacy.socialLinks, isOwnProfile, isFollowing);
  const canSeeWebsite = canViewerSeeField(ext.privacy.website, isOwnProfile, isFollowing);
  const canSeeLocation = canViewerSeeField(ext.privacy.location, isOwnProfile, isFollowing);
  const canSeeBusinessEmail = canViewerSeeField(
    ext.privacy.businessEmail,
    isOwnProfile,
    isFollowing
  );

  const renderOverviewSection = (sec: UserProfileExtended['sectionOrder'][number]) => {
    switch (sec) {
      case 'pinned':
        if (pinnedPosts.length === 0) return null;
        return (
          <div key="pinned" className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--vs-text-muted)] inline-flex items-center gap-1.5">
              <Pin className="w-3.5 h-3.5" style={{ color: accentHex }} />
              {isPl ? 'Przypięte' : 'Pinned'}
            </h3>
            <ProfilePostsGrid
              posts={pinnedPosts}
              onSelectPost={onSelectPost}
              onSelectClip={onSelectClip}
            />
          </div>
        );
      case 'widgets':
        return (
          <ProfileWidgetsSection
            key="widgets"
            ext={ext}
            displayProfile={displayProfile}
            isOwnProfile={isOwnProfile}
            isFollowing={isFollowing}
            posts={posts}
            clips={clips}
            circlesCount={circlesCount}
            unlockedAchievements={unlockedAchievements}
            accentHex={accentHex}
            onSelectPost={onSelectPost}
            onSelectClip={onSelectClip}
            onOpenAchievements={onOpenAchievements}
            onOpenCircles={() => onChangeTab('circles')}
            onLinkClick={onLinkClick}
          />
        );
      case 'posts':
        if (posts.length === 0) return null;
        return (
          <div key="posts" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--vs-text-muted)]">
                {isPl ? 'Ostatnie posty' : 'Latest posts'}
              </h3>
              <button
                type="button"
                onClick={() => onChangeTab('posts')}
                className="text-xs font-medium hover:underline cursor-pointer"
                style={{ color: accentHex }}
              >
                {isPl ? 'Wszystkie →' : 'See all →'}
              </button>
            </div>
            <ProfilePostsGrid
              posts={posts.slice(0, 6)}
              onSelectPost={onSelectPost}
              onSelectClip={onSelectClip}
            />
          </div>
        );
      case 'clips':
        if (clips.length === 0) return null;
        return (
          <div key="clips" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--vs-text-muted)]">
                VibeClips
              </h3>
              <button
                type="button"
                onClick={() => onChangeTab('clips')}
                className="text-xs font-medium hover:underline cursor-pointer"
                style={{ color: accentHex }}
              >
                {isPl ? 'Wszystkie →' : 'See all →'}
              </button>
            </div>
            <ProfileClipsSection
              clips={clips.slice(0, 3)}
              isOwnProfile={isOwnProfile}
              onOpenClipsStage={onOpenClipsStage}
              onGoCreate={onGoCreateClip}
            />
          </div>
        );
      case 'moments':
        if (moments.length === 0 && !isOwnProfile) return null;
        return (
          <div key="moments" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--vs-text-muted)]">
                VibeMoments
              </h3>
              {isOwnProfile && (
                <button
                  type="button"
                  onClick={onOpenMomentComposer}
                  className="text-xs font-medium hover:underline cursor-pointer inline-flex items-center gap-1"
                  style={{ color: accentHex }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isPl ? 'Dodaj' : 'Add'}
                </button>
              )}
            </div>
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {moments.slice(0, 8).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMoment(m.id)}
                  className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
                >
                  <div
                    className="w-16 h-16 rounded-full p-[2px]"
                    style={{ background: `linear-gradient(135deg, ${accentHex}, #38BDF8)` }}
                  >
                    <div className="w-full h-full rounded-full overflow-hidden bg-[var(--vs-surface)] border-2 border-[var(--vs-surface)]">
                      {m.mediaUrl ? (
                        <img src={m.mediaUrl} alt="Moment" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-[var(--vs-text-primary)] font-semibold">
                          {(m.text || 'VM').slice(0, 2)}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] text-[var(--vs-text-secondary)] max-w-[68px] truncate">
                    {m.text || (isPl ? 'Moment' : 'Moment')}
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      case 'circles':
        if (!canSeeCircles) return null;
        return (
          <div key="circles" className="space-y-2.5">
            <CircleProfilePreview profileUid={displayProfile.uid} isPl={isPl} />
          </div>
        );
      case 'about':
        if (!displayProfile.bio && ext.interests.length === 0) return null;
        return (
          <div key="about" className={`rounded-2xl p-4 space-y-2 ${cardCls}`}>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--vs-text-muted)]">
              {isPl ? 'O mnie' : 'About'}
            </h3>
            {displayProfile.bio && (
              <p className="text-sm text-[var(--vs-text-secondary)] leading-relaxed">
                {displayProfile.bio}
              </p>
            )}
            {canSeeInterests && ext.interests.length > 0 && (
              <p className="text-xs text-[var(--vs-text-muted)]">{ext.interests.join(' · ')}</p>
            )}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5">
      {/* Clean Instagram-inspired Icon Tab Bar */}
      <nav
        aria-label={isPl ? 'Zakładki profilu' : 'Profile tabs'}
        className="flex items-center justify-between sm:justify-start gap-0 sm:gap-1 overflow-x-auto border-b border-[var(--vs-border)]"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              title={tab.label}
              aria-label={tab.label}
              className={`relative flex-1 sm:flex-initial justify-center px-2 sm:px-3.5 py-2.5 min-h-[44px] text-sm font-medium inline-flex items-center gap-2 shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'text-[var(--vs-text-primary)]'
                  : 'text-[var(--vs-text-muted)] hover:text-[var(--vs-text-primary)]'
              }`}
            >
              <span className={active ? 'scale-105 transition-transform' : ''}>{tab.icon}</span>
              <span className="hidden sm:inline">{tab.label}</span>
              {active && (
                <span
                  className="absolute bottom-0 left-1 right-1 sm:left-2 sm:right-2 h-[2px] rounded-full bg-[var(--vs-text-primary)]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {ext.sectionOrder.map((sec) => renderOverviewSection(sec))}
          {posts.length === 0 && clips.length === 0 && ext.widgets.length === 0 && (
            <div className={`rounded-2xl p-8 text-center space-y-3 ${cardCls}`}>
              <p className="text-sm font-semibold text-[var(--vs-text-primary)]">
                {isPl ? 'Ten profil dopiero się rozwija' : 'This profile is just getting started'}
              </p>
              {isOwnProfile && onOpenCreatePost && (
                <Button size="sm" onClick={onOpenCreatePost}>
                  <Plus className="w-4 h-4 mr-1.5" />
                  {isPl ? 'Dodaj pierwszy post' : 'Create first post'}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* POSTS */}
      {activeTab === 'posts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['all', 'media', 'text'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setPostFilter(f)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                    postFilter === f
                      ? 'text-white border-transparent'
                      : 'border-[var(--vs-border)] text-[var(--vs-text-secondary)]'
                  }`}
                  style={postFilter === f ? { backgroundColor: accentHex } : undefined}
                >
                  {f === 'all'
                    ? isPl
                      ? 'Wszystkie'
                      : 'All'
                    : f === 'media'
                      ? isPl
                        ? 'Zdjęcia'
                        : 'Media'
                      : isPl
                        ? 'Tekstowe'
                        : 'Text'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <select
                value={postSort}
                onChange={(e) => setPostSort(e.target.value as PostSortMode)}
                className="rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] px-2.5 py-1.5 text-xs text-[var(--vs-text-primary)]"
              >
                <option value="newest">{isPl ? 'Najnowsze' : 'Newest'}</option>
                <option value="popular">{isPl ? 'Najpopularniejsze' : 'Popular'}</option>
              </select>
              <div className="flex items-center rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-0.5">
                {([
                  { id: 'grid', icon: <Grid3X3 className="w-3.5 h-3.5" /> },
                  { id: 'masonry', icon: <LayoutList className="w-3.5 h-3.5" /> },
                  { id: 'list', icon: <List className="w-3.5 h-3.5" /> },
                ] as const).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPostLayout(m.id)}
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      postLayout === m.id
                        ? 'bg-[var(--vs-surface)] text-[var(--vs-text-primary)]'
                        : 'text-[var(--vs-text-muted)]'
                    }`}
                  >
                    {m.icon}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredPosts.length === 0 ? (
            <div className={`rounded-2xl p-8 text-center text-sm text-[var(--vs-text-muted)] ${cardCls}`}>
              {isPl ? 'Brak postów w tym widoku.' : 'No posts in this view.'}
            </div>
          ) : postLayout === 'grid' ? (
            <ProfilePostsGrid
              posts={filteredPosts}
              onSelectPost={onSelectPost}
              onSelectClip={onSelectClip}
            />
          ) : postLayout === 'masonry' ? (
            <div className="columns-2 sm:columns-3 gap-3 space-y-3">
              {filteredPosts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPost(p)}
                  className={`w-full break-inside-avoid rounded-2xl overflow-hidden text-left transition-transform hover:-translate-y-0.5 cursor-pointer ${cardCls}`}
                >
                  {p.mediaPreviewUrl && (
                    <img
                      src={p.mediaPreviewUrl}
                      alt={p.title || 'Post'}
                      className="w-full h-auto object-cover"
                    />
                  )}
                  <div className="p-3 space-y-1">
                    {p.title && (
                      <p className="text-xs font-semibold text-[var(--vs-text-primary)]">{p.title}</p>
                    )}
                    <p className="text-xs text-[var(--vs-text-secondary)] line-clamp-3">
                      {p.content}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPosts.map((p) => {
                const isPinned = ext.pinnedPostIds.includes(p.id);
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl p-4 flex items-start gap-4 ${cardCls}`}
                  >
                    {p.mediaPreviewUrl && (
                      <img
                        src={p.mediaPreviewUrl}
                        alt={p.title || 'Post'}
                        onClick={() => onSelectPost(p)}
                        className="w-20 h-20 rounded-xl object-cover shrink-0 cursor-pointer"
                      />
                    )}
                    <div className="flex-1 min-w-0 space-y-1">
                      <button
                        type="button"
                        onClick={() => onSelectPost(p)}
                        className="text-left w-full cursor-pointer"
                      >
                        <p className="text-sm font-semibold text-[var(--vs-text-primary)] truncate">
                          {isPinned ? '📌 ' : ''}
                          {p.title || (isPl ? 'Post' : 'Post')}
                        </p>
                        <p className="text-xs text-[var(--vs-text-secondary)] line-clamp-2 mt-0.5">
                          {p.content}
                        </p>
                      </button>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-[var(--vs-text-muted)]">
                          {p.likesCount ?? 0} ♥ · {p.commentsCount ?? 0} 💬
                        </span>
                        {isOwnProfile && (
                          <button
                            type="button"
                            onClick={() => onTogglePinPost(p.id)}
                            className="text-[11px] font-medium hover:underline cursor-pointer"
                            style={{ color: accentHex }}
                          >
                            {isPinned
                              ? isPl
                                ? 'Odepnij'
                                : 'Unpin'
                              : isPl
                                ? 'Przypnij'
                                : 'Pin'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIBECLIPS */}
      {activeTab === 'clips' && (
        <div className="space-y-4">
          <div className="flex items-center justify-end gap-2">
            <select
              value={clipSort}
              onChange={(e) => setClipSort(e.target.value as 'newest' | 'views')}
              className="rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] px-2.5 py-1.5 text-xs text-[var(--vs-text-primary)]"
            >
              <option value="newest">{isPl ? 'Najnowsze' : 'Newest'}</option>
              <option value="views">{isPl ? 'Najwięcej wyświetleń' : 'Most viewed'}</option>
            </select>
          </div>
          {sortedClips.length === 0 ? (
            <div className={`rounded-2xl p-8 text-center text-sm text-[var(--vs-text-muted)] ${cardCls}`}>
              {isPl ? 'Brak rolek VibeClips.' : 'No VibeClips yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              <ProfileClipsSection
                clips={sortedClips}
                isOwnProfile={isOwnProfile}
                onOpenClipsStage={onOpenClipsStage}
                onGoCreate={onGoCreateClip}
              />
              {isOwnProfile && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {sortedClips.slice(0, 6).map((c) => {
                    const isPinned = ext.pinnedClipIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onTogglePinClip(c.id)}
                        className="text-xs px-2.5 py-1 rounded-lg border border-[var(--vs-border)] text-[var(--vs-text-secondary)] hover:text-[var(--vs-text-primary)] cursor-pointer"
                      >
                        {isPinned ? '📌 ' : ''}
                        {(c.title || 'Clip').slice(0, 18)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* VIBEMOMENTS */}
      {activeTab === 'moments' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--vs-text-primary)]">
              {isPl ? 'Wyróżnione chwile' : 'VibeMoments Highlights'}
            </h3>
            {isOwnProfile && (
              <Button size="sm" onClick={onOpenMomentComposer}>
                <Plus className="w-4 h-4 mr-1" />
                {isPl ? 'Dodaj moment' : 'Add moment'}
              </Button>
            )}
          </div>
          {moments.length === 0 ? (
            <div className={`rounded-2xl p-8 text-center text-sm text-[var(--vs-text-muted)] ${cardCls}`}>
              {isPl ? 'Brak aktywnych momentów.' : 'No active moments.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {moments.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMoment(m.id)}
                  className={`rounded-2xl overflow-hidden text-left group cursor-pointer ${cardCls}`}
                >
                  <div className="aspect-[3/4] relative overflow-hidden bg-[var(--vs-surface-subtle)]">
                    {m.mediaUrl ? (
                      <img
                        src={m.mediaUrl}
                        alt="Moment"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-3 text-center text-xs font-medium text-[var(--vs-text-primary)]">
                        {m.text || 'VibeMoment'}
                      </div>
                    )}
                  </div>
                  <p className="p-2.5 text-xs text-[var(--vs-text-secondary)] truncate">
                    {m.text || (isPl ? 'Moment' : 'Moment')}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* COLLECTIONS & SAVED */}
      {activeTab === 'collections' && (
        <div className="space-y-4">
          {isOwnProfile && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCollectionsMode('collections')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                  collectionsMode === 'collections'
                    ? 'text-white border-transparent'
                    : 'border-[var(--vs-border)] text-[var(--vs-text-secondary)]'
                }`}
                style={collectionsMode === 'collections' ? { backgroundColor: accentHex } : undefined}
              >
                <FolderHeart className="w-3.5 h-3.5 inline mr-1.5" />
                {isPl ? 'Kolekcje' : 'Collections'}
              </button>
              <button
                type="button"
                onClick={() => setCollectionsMode('saved')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                  collectionsMode === 'saved'
                    ? 'text-white border-transparent'
                    : 'border-[var(--vs-border)] text-[var(--vs-text-secondary)]'
                }`}
                style={collectionsMode === 'saved' ? { backgroundColor: accentHex } : undefined}
              >
                <Bookmark className="w-3.5 h-3.5 inline mr-1.5" />
                {isPl ? 'Zapisane (prywatne)' : 'Saved (private)'}
              </button>
            </div>
          )}
          {isOwnProfile ? (
            collectionsMode === 'collections' ? (
              <OwnerCollectionsSection
                collections={collections}
                savedPosts={savedPosts}
                savedCollectionMap={savedCollectionMap}
                onCreateClick={onCreateCollection}
                onEditClick={onEditCollection}
                onDeleteClick={onDeleteCollection}
                onSelectCollection={onViewCollection}
              />
            ) : (
              <OwnerSavedSection
                savedPosts={savedPosts}
                loading={savedLoading}
                collections={collections}
                savedCollectionMap={savedCollectionMap}
                onAssignCollection={onAssignCollection}
                onToggleBookmark={(id) => void onToggleBookmark(id)}
                onDelete={(id) => (onDeletePost ? onDeletePost(id) : Promise.resolve())}
                onOpenClips={() => onOpenClipsStage()}
                onBrowseHome={onBrowseHome}
              />
            )
          ) : canSeeCollections ? (
            <PublicCollectionsSection
              collections={publicCollections}
              loading={collectionsLoading}
              onSelectCollection={onViewCollection}
              emptyTitle={isPl ? 'Kolekcje' : 'Collections'}
              emptyDescription={
                isPl
                  ? 'Ten profil nie udostępnił jeszcze publicznych kolekcji.'
                  : 'No public collections yet.'
              }
            />
          ) : (
            <div className={`rounded-2xl p-8 text-center text-sm text-[var(--vs-text-muted)] ${cardCls}`}>
              {isPl ? 'Kolekcje tego użytkownika są prywatne.' : 'This user’s collections are private.'}
            </div>
          )}
        </div>
      )}

      {/* VIBECIRCLE */}
      {activeTab === 'circles' && (
        <div className="space-y-4">
          {canSeeCircles ? (
            <CircleProfilePreview profileUid={displayProfile.uid} isPl={isPl} />
          ) : (
            <div className={`rounded-2xl p-8 text-center text-sm text-[var(--vs-text-muted)] ${cardCls}`}>
              {isPl
                ? 'Lista społeczności tego profilu jest prywatna.'
                : 'This profile’s communities list is private.'}
            </div>
          )}
        </div>
      )}

      {/* ABOUT */}
      {activeTab === 'badges' && (
        <ProfileBadgesTab
          profileUid={displayProfile.uid}
          isOwner={isOwnProfile}
          initialCollectionFilter={initialBadgeCollection}
          onBadgesUnlocked={onBadgesUnlocked}
          onPinnedChange={onPinnedBadgesChange}
        />
      )}

      {activeTab === 'about' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className={`rounded-2xl p-5 space-y-3 ${cardCls}`}>
            <h3 className="text-sm font-semibold text-[var(--vs-text-primary)]">
              {isPl ? 'Informacje o profilu' : 'Profile details'}
            </h3>
            {displayProfile.bio && (
              <p className="text-sm text-[var(--vs-text-secondary)] leading-relaxed whitespace-pre-line">
                {displayProfile.bio}
              </p>
            )}
            <div className="space-y-2 text-xs text-[var(--vs-text-secondary)] pt-1">
              {canSeeLocation && displayProfile.location && (
                <p className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[var(--vs-text-muted)]" />
                  {displayProfile.location}
                </p>
              )}
              {canSeeWebsite && sanitizeExternalUrl(ext.website) && (
                <a
                  href={sanitizeExternalUrl(ext.website)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onLinkClick(ext.website)}
                  className="flex items-center gap-2 hover:underline"
                  style={{ color: accentHex }}
                >
                  <Globe className="w-3.5 h-3.5" />
                  {ext.website}
                  <ExternalLink className="w-3 h-3 opacity-65" />
                </a>
              )}
              {canSeeLanguages && ext.languages.length > 0 && (
                <p>
                  <span className="text-[var(--vs-text-muted)]">{isPl ? 'Języki:' : 'Languages:'}</span>{' '}
                  {ext.languages.join(' · ')}
                </p>
              )}
              {canSeeInterests && ext.interests.length > 0 && (
                <p>
                  <span className="text-[var(--vs-text-muted)]">
                    {isPl ? 'Zainteresowania:' : 'Interests:'}
                  </span>{' '}
                  {ext.interests.join(' · ')}
                </p>
              )}
              {canSeeBusinessEmail && ext.creatorMode.businessEmail && (
                <p className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[var(--vs-text-muted)]" />
                  {ext.creatorMode.businessEmail}
                </p>
              )}
            </div>
          </div>

          <div className={`rounded-2xl p-5 space-y-3 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--vs-text-primary)] inline-flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-400" />
                {isPl ? 'Osiągnięcia' : 'Achievements'}
              </h3>
              <button
                type="button"
                onClick={onOpenAchievements}
                className="text-xs font-medium hover:underline cursor-pointer"
                style={{ color: accentHex }}
              >
                {isPl ? 'Zobacz wszystkie →' : 'View all →'}
              </button>
            </div>
            {unlockedAchievements.length === 0 ? (
              <p className="text-xs text-[var(--vs-text-muted)]">
                {isPl ? 'Brak jeszcze odblokowanych odznak.' : 'No badges unlocked yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {unlockedAchievements.map((u) => {
                  const meta = PROFILE_ACHIEVEMENT_CATALOG.find((m) => m.id === u.id);
                  if (!meta) return null;
                  return (
                    <div key={u.id} className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--vs-text-primary)]">
                        {isPl ? meta.titlePl : meta.titleEn}
                      </span>
                      <span className="text-[var(--vs-text-muted)]">
                        {isPl ? 'Poz.' : 'Lv.'} {u.level}/3
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {canSeeSocials && ext.socialLinks.length > 0 && (
              <div className="pt-3 border-t border-[var(--vs-border)] space-y-1.5">
                <p className="text-xs font-semibold text-[var(--vs-text-muted)]">
                  {isPl ? 'Linki' : 'Links'}
                </p>
                {ext.socialLinks.map((l) => {
                  const safe = sanitizeExternalUrl(l.url);
                  if (!safe) return null;
                  return (
                    <a
                      key={l.id}
                      href={safe}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onLinkClick(safe)}
                      className="flex items-center gap-2 text-xs hover:underline"
                      style={{ color: accentHex }}
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      {l.label || l.platform}
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
