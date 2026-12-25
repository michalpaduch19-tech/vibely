import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  BarChart3,
  Bookmark,
  Crown,
  Film,
  FolderHeart,
  Layers,
  LayoutGrid,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MoreHorizontal,
  Plus,
  Settings,
  Share2,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { MomentComposerModal } from '../components/moments/MomentComposerModal';
import { MomentViewerModal } from '../components/moments/MomentViewerModal';
import {
  OwnerCollectionsSection,
  OwnerSavedSection,
  ProfileClipsSection,
  ProfilePostsGrid,
  PublicCollectionsSection,
} from '../components/profile/ProfileMediaViews';
import {
  CollectionDetailModal,
  CollectionFormModal,
  ConnectionsModal,
  EditProfileModal,
  FollowRequestsModal,
  ProfilePostDetailModal,
  ReportProfileModal,
} from '../components/profile/ProfileModals';
import { SettingsCenter } from '../components/settings/SettingsCenter';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { DropdownMenu } from '../components/ui/Dropdown';
import {
  EmptyState,
  ErrorState,
  Skeleton,
  VibeCardSkeleton,
} from '../components/ui/FeedbackStates';
import { Modal } from '../components/ui/Modal';
import { ReportModal } from '../components/vibe/ReportModal';
import { CircleProfilePreview } from '../components/circles/CircleProfilePreview';
import { ProfileHeader2 } from '../components/profile/ProfileHeader2';
import { ProfileTabs2 } from '../components/profile/ProfileTabs2';
import { ProfileCustomizerModal } from '../components/profile/ProfileCustomizerModal';
import { ProfileQrModal } from '../components/profile/ProfileQrModal';
import { ProfileAnalyticsModal } from '../components/profile/ProfileAnalyticsModal';
import { ProfileAchievementsModal } from '../components/profile/ProfileAchievementsModal';
import { ProfileSettings2Modal } from '../components/profile/ProfileSettings2Modal';
import { BadgeUnlockModal } from '../components/badges/BadgeUnlockModal';
import {
  MAX_PINNED_BADGES,
  type BadgeCollectionId,
  type BadgeDefinition,
} from '../types/badges';
import { fetchUserVisibleCirclesForProfile } from '../services/circles/circleRepository';
import { profile2Api } from '../services/profile/profile2Api';
import { profile2Repository } from '../services/profile/profile2Repository';
import {
  createDefaultProfileExtended,
  getProfileThemeMeta,
  type Profile2TabId,
  type ProfileAchievementId,
  type UnlockedAchievement,
  type UserProfileExtended,
} from '../types/profile2';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import { isAccountVerified } from '../services/firebase/authService';
import {
  UserCollection,
  UserProfile,
  VibeItem,
  VibeMoment,
} from '../types/vibe';
import {
  getEffectivePremiumCustomization,
  getPremiumBackgroundMeta,
  getPremiumThemeMeta,
  getResolvedAccentPalette,
  isPremiumActive,
} from '../utils/premium';

type ProfileTab = 'posts' | 'clips' | 'saved' | 'collections' | 'settings';

interface VisitorProfileState {
  loading: boolean;
  error: string | null;
  profile: UserProfile | null;
  blockedByTarget: boolean;
  posts: VibeItem[];
  clips: VibeItem[];
}

const INITIAL_VISITOR_STATE: VisitorProfileState = {
  loading: false,
  error: null,
  profile: null,
  blockedByTarget: false,
  posts: [],
  clips: [],
};

export function ProfilePage() {
  const { currentSearch, navigate, navigateToPath } = useRouter();
  const { t, format, language } = useLanguage();
  const { showToast } = useToast();
  const {
    profile,
    items,
    isLoading,
    error,
    refreshAll,
    toggleBookmark,
    deleteVibe,
    firebaseUser,
    logout,
    blockedIdsSet,
    followingIds,
    pendingFollowIds,
    savedIds,
    savedCollectionMap,
    collections,
    incomingFollowRequests,
    moments,
    momentsLoading,
    loadMoments,
    deleteMoment,
    youthSafeMode,
    toggleFollow,
    blockUser,
    unblockUser,
    fetchUserProfileView,
    fetchSavedPostsList,
    fetchPublicCollections,
    removeCollection,
    assignPostCollection,
    shareProfileLink,
    staffRole,
  } = useWorkspace();

  const searchParams = useMemo(() => new URLSearchParams(currentSearch), [currentSearch]);
  const targetUidParam = searchParams.get('uid')?.trim() || undefined;
  const targetHandleParam =
    searchParams.get('handle')?.trim().replace(/^@+/, '').toLowerCase() || undefined;

  const isOwnProfile = Boolean(
    (!targetUidParam && !targetHandleParam) ||
      (targetUidParam && firebaseUser?.uid && targetUidParam === firebaseUser.uid) ||
      (targetHandleParam &&
        profile?.handle &&
        targetHandleParam === profile.handle.toLowerCase())
  );

  const tabParam = searchParams.get('tab')?.trim() as ProfileTab | undefined;
  const [activeTab, setActiveTab] = useState<ProfileTab>(() =>
    tabParam &&
    ['posts', 'clips', 'saved', 'collections', 'settings'].includes(tabParam)
      ? tabParam
      : 'posts'
  );
  const [detailPostId, setDetailPostId] = useState<string | null>(null);

  // Modals (owner + visitor)
  const [editOpen, setEditOpen] = useState(false);
  const [followRequestsOpen, setFollowRequestsOpen] = useState(false);
  const [connectionsModal, setConnectionsModal] = useState<{
    open: boolean;
    tab: 'followers' | 'following';
  }>({ open: false, tab: 'followers' });
  const [collectionModalState, setCollectionModalState] = useState<{
    open: boolean;
    editing: UserCollection | null;
  }>({ open: false, editing: null });
  const [viewingCollection, setViewingCollection] = useState<UserCollection | null>(null);
  const [deletingCollection, setDeletingCollection] = useState<UserCollection | null>(null);
  const [isDeletingCollection, setIsDeletingCollection] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);
  const [isBlockingVisitor, setIsBlockingVisitor] = useState(false);

  // WhatsApp-style Profile Status states
  const [momentComposerOpen, setMomentComposerOpen] = useState(false);
  const [activeMomentId, setActiveMomentId] = useState<string | null>(null);
  const [reportMomentTarget, setReportMomentTarget] = useState<VibeMoment | null>(null);
  const [deleteMomentTarget, setDeleteMomentTarget] = useState<VibeMoment | null>(null);
  const [isDeletingMoment, setIsDeletingMoment] = useState(false);

  // Visitor state & Owner saved posts state
  const [visitorState, setVisitorState] = useState<VisitorProfileState>(
    INITIAL_VISITOR_STATE
  );
  const [visitorCollections, setVisitorCollections] = useState<UserCollection[]>([]);
  const [visitorCollectionsLoading, setVisitorCollectionsLoading] = useState(false);
  const [savedPosts, setSavedPosts] = useState<VibeItem[]>([]);
  const [savedPostsLoading, setSavedPostsLoading] = useState(false);

  // Profile 2.0 states
  const [p2Tab, setP2Tab] = useState<Profile2TabId>(() => {
    if (tabParam === 'clips') return 'clips';
    if (tabParam === 'collections' || tabParam === 'saved') return 'collections';
    return 'overview';
  });
  const [extProfile, setExtProfile] = useState<UserProfileExtended>(() =>
    createDefaultProfileExtended('')
  );
  const [unlockedAchievements, setUnlockedAchievements] = useState<UnlockedAchievement[]>([]);
  const [visibleCirclesCount, setVisibleCirclesCount] = useState(0);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [settings2Open, setSettings2Open] = useState(false);
  const [initialBadgeCollection, setInitialBadgeCollection] = useState<BadgeCollectionId | null>(null);
  const [unlockModalState, setUnlockModalState] = useState<{
    badges: BadgeDefinition[];
    pinnedCount: number;
    onPin: (id: string) => void;
    onViewCollection: (colId: string) => void;
    onMute: () => void;
  } | null>(null);

  useEffect(() => {
    if (firebaseUser?.uid && moments.length === 0 && !momentsLoading) {
      void loadMoments();
    }
  }, [firebaseUser?.uid, loadMoments, moments.length, momentsLoading]);

  // Sync ?tab= param on own profile or reset if switching to visitor profile
  useEffect(() => {
    if (
      !isOwnProfile &&
      activeTab !== 'posts' &&
      activeTab !== 'clips' &&
      activeTab !== 'collections'
    ) {
      setActiveTab('posts');
    } else if (
      isOwnProfile &&
      tabParam &&
      ['posts', 'clips', 'saved', 'collections', 'settings'].includes(tabParam)
    ) {
      setActiveTab(tabParam);
    }
  }, [activeTab, isOwnProfile, tabParam]);

  const loadVisitorProfile = useCallback(async () => {
    if (isOwnProfile) {
      setVisitorState(INITIAL_VISITOR_STATE);
      return;
    }
    setVisitorState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await fetchUserProfileView({
        uid: targetUidParam,
        handle: targetHandleParam,
      });
      setVisitorState({
        loading: false,
        error: null,
        profile: res.profile,
        blockedByTarget: res.blockedByTarget,
        posts: res.posts,
        clips: res.clips,
      });
    } catch (err) {
      setVisitorState((prev) => ({
        ...prev,
        loading: false,
        error:
          err instanceof Error ? err.message : t.errors.workspaceLoadFailed,
      }));
    }
  }, [
    fetchUserProfileView,
    isOwnProfile,
    t.errors.workspaceLoadFailed,
    targetHandleParam,
    targetUidParam,
  ]);

  useEffect(() => {
    void loadVisitorProfile();
  }, [loadVisitorProfile]);

  // Keep visitor saved-posts bookmarks & likes in sync when savedIds or items change
  const syncedVisitorPosts = useMemo(
    () =>
      visitorState.posts.map((post) => {
        const match = items.find((i) => i.id === post.id);
        return {
          ...post,
          bookmarked: savedIds.has(post.id),
          ...(match
            ? { likedByMe: match.likedByMe, likesCount: match.likesCount, commentsCount: match.commentsCount }
            : {}),
        };
      }),
    [items, savedIds, visitorState.posts]
  );

  // Fetch owner saved posts lazily when Saved or Collections tab is active
  useEffect(() => {
    if (!isOwnProfile || (activeTab !== 'saved' && activeTab !== 'collections')) {
      return;
    }
    let active = true;
    setSavedPostsLoading(true);
    void fetchSavedPostsList()
      .then((list) => {
        if (active) setSavedPosts(list);
      })
      .finally(() => {
        if (active) setSavedPostsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, fetchSavedPostsList, isOwnProfile, savedIds]);

  // Fetch visitor public collections when viewing visitor collections tab
  useEffect(() => {
    if (
      isOwnProfile ||
      activeTab !== 'collections' ||
      !visitorState.profile?.uid ||
      visitorState.blockedByTarget
    ) {
      return;
    }
    let active = true;
    setVisitorCollectionsLoading(true);
    void fetchPublicCollections(visitorState.profile.uid)
      .then((list) => {
        if (active) setVisitorCollections(list);
      })
      .catch(() => {
        if (active) setVisitorCollections([]);
      })
      .finally(() => {
        if (active) setVisitorCollectionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    activeTab,
    fetchPublicCollections,
    isOwnProfile,
    visitorState.blockedByTarget,
    visitorState.profile?.uid,
  ]);

  const ownPosts = useMemo(
    () =>
      items.filter(
        (i) =>
          i.format === 'post' &&
          i.visibility !== 'draft' &&
          (!firebaseUser || i.authorId === firebaseUser.uid)
      ),
    [firebaseUser, items]
  );

  const ownClips = useMemo(
    () =>
      items.filter(
        (i) => i.format === 'clip' && (!firebaseUser || i.authorId === firebaseUser.uid)
      ),
    [firebaseUser, items]
  );

  const activeProfile = isOwnProfile ? profile : visitorState.profile;
  const activePosts = isOwnProfile ? ownPosts : syncedVisitorPosts;
  const activeClips = isOwnProfile ? ownClips : visitorState.clips;

  const allPublications = useMemo(
    () =>
      [...activePosts, ...activeClips].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [activePosts, activeClips]
  );

  const creatorMetrics = useMemo(() => {
    const totalViews = allPublications.reduce(
      (sum, item) => sum + (item.viewsCount ?? 0),
      0
    );
    const totalLikes = allPublications.reduce(
      (sum, item) => sum + (item.likesCount ?? 0),
      0
    );
    return { totalViews, totalLikes };
  }, [allPublications]);

  const isVisitorBlockedByMe = Boolean(
    !isOwnProfile && activeProfile && blockedIdsSet.has(activeProfile.uid)
  );
  const isVisitorFollowing = Boolean(
    !isOwnProfile && activeProfile && followingIds.has(activeProfile.uid)
  );
  const isVisitorRequested = Boolean(
    !isOwnProfile && activeProfile && pendingFollowIds.has(activeProfile.uid)
  );
  const isPrivateLocked = Boolean(
    !isOwnProfile &&
      activeProfile &&
      !isVisitorBlockedByMe &&
      activeProfile.isPrivate &&
      !isVisitorFollowing
  );
  const canBrowseConnections =
    isOwnProfile || (!isVisitorBlockedByMe && !isPrivateLocked);

  const profileMoments = useMemo(() => {
    if (!activeProfile || isVisitorBlockedByMe || isPrivateLocked) return [];
    const nowMs = Date.now();
    return moments
      .filter((m) => {
        if (m.authorId !== activeProfile.uid) return false;
        if (m.moderationStatus === 'hidden') return false;
        if (youthSafeMode && m.moderationStatus === 'limited' && !isOwnProfile) {
          return false;
        }
        if (m.expiresAt) {
          const expMs = new Date(m.expiresAt).getTime();
          if (!Number.isNaN(expMs) && expMs <= nowMs) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [
    activeProfile,
    isOwnProfile,
    isPrivateLocked,
    isVisitorBlockedByMe,
    moments,
    youthSafeMode,
  ]);

  useEffect(() => {
    setDetailPostId(null);
    setViewingCollection(null);
    setActiveMomentId(null);
    setReportOpen(false);
    setBlockConfirmOpen(false);
    setConnectionsModal({ open: false, tab: 'followers' });
  }, [targetHandleParam, targetUidParam]);

  // Subscribe to Profile 2.0 extended profile, private settings (owner), achievements, circles count & record visit
  useEffect(() => {
    const uid = activeProfile?.uid;
    if (!uid) return;
    setExtProfile(createDefaultProfileExtended(uid));
    const unsubExt = profile2Repository.subscribeProfileExtended(uid, (next) => {
      setExtProfile(next);
      if (isOwnProfile) {
        void profile2Repository.fetchProfileSettings(uid).then((settings) => {
          if (!settings) return;
          setExtProfile((prev) => ({
            ...prev,
            privacy: settings.privacy,
            creatorMode: {
              ...prev.creatorMode,
              businessEmail: settings.businessEmail || prev.creatorMode.businessEmail,
            },
          }));
        });
      }
    });
    const unsubAch = profile2Repository.subscribeAchievements(uid, setUnlockedAchievements);
    void fetchUserVisibleCirclesForProfile(uid).then((list) =>
      setVisibleCirclesCount(list.length)
    );
    if (!isOwnProfile && firebaseUser?.uid && firebaseUser.uid !== uid) {
      void profile2Api.recordVisit(uid).catch(() => undefined);
    }
    return () => {
      unsubExt();
      unsubAch();
    };
  }, [activeProfile?.uid, firebaseUser?.uid, isOwnProfile]);

  // Load saved posts on Profile 2.0 collections tab as well
  useEffect(() => {
    if (!isOwnProfile || p2Tab !== 'collections') return;
    let active = true;
    setSavedPostsLoading(true);
    void fetchSavedPostsList()
      .then((list) => {
        if (active) setSavedPosts(list);
      })
      .finally(() => {
        if (active) setSavedPostsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchSavedPostsList, isOwnProfile, p2Tab, savedIds]);

  const handleTogglePinPost = useCallback(
    async (postId: string) => {
      if (!isOwnProfile) return;
      const exists = extProfile.pinnedPostIds.includes(postId);
      const nextIds = exists
        ? extProfile.pinnedPostIds.filter((id) => id !== postId)
        : [postId, ...extProfile.pinnedPostIds].slice(0, 3);
      try {
        const res = await profile2Api.saveCustomization({ ...extProfile, pinnedPostIds: nextIds });
        setExtProfile(res.profile);
      } catch (err) {
        showToast({
          title: language === 'pl' ? 'Nie udało się przypiąć posta' : 'Could not pin post',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        });
      }
    },
    [extProfile, isOwnProfile, language, showToast]
  );

  const handleTogglePinClip = useCallback(
    async (clipId: string) => {
      if (!isOwnProfile) return;
      const exists = extProfile.pinnedClipIds.includes(clipId);
      const nextIds = exists
        ? extProfile.pinnedClipIds.filter((id) => id !== clipId)
        : [clipId, ...extProfile.pinnedClipIds].slice(0, 3);
      try {
        const res = await profile2Api.saveCustomization({ ...extProfile, pinnedClipIds: nextIds });
        setExtProfile(res.profile);
      } catch (err) {
        showToast({
          title: language === 'pl' ? 'Nie udało się przypiąć rolki' : 'Could not pin clip',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        });
      }
    },
    [extProfile, isOwnProfile, language, showToast]
  );

  const handleTogglePinAchievement = useCallback(
    async (id: ProfileAchievementId) => {
      if (!isOwnProfile) return;
      const exists = extProfile.pinnedAchievementIds.includes(id);
      const nextIds = exists
        ? extProfile.pinnedAchievementIds.filter((x) => x !== id)
        : [id, ...extProfile.pinnedAchievementIds].slice(0, MAX_PINNED_BADGES);
      try {
        const res = await profile2Api.saveCustomization({
          ...extProfile,
          pinnedAchievementIds: nextIds,
        });
        setExtProfile(res.profile);
      } catch {
        // silent fallback
      }
    },
    [extProfile, isOwnProfile]
  );

  const handleEvaluateAchievements = useCallback(async () => {
    if (!activeProfile?.uid) return;
    try {
      const res = await profile2Api.evaluateAchievements(activeProfile.uid);
      setUnlockedAchievements(res.unlocked);
      showToast({
        title: language === 'pl' ? 'Przeliczono osiągnięcia' : 'Achievements refreshed',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: language === 'pl' ? 'Błąd przeliczania odznak' : 'Refresh failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  }, [activeProfile?.uid, language, showToast]);

  const handleRecordLinkClick = useCallback(
    (target: string) => {
      if (!activeProfile?.uid || isOwnProfile) return;
      void profile2Api.recordLinkClick(activeProfile.uid, target).catch(() => undefined);
    },
    [activeProfile?.uid, isOwnProfile]
  );

  const p2ThemeMeta = getProfileThemeMeta(extProfile.activeThemeId);
  const p2AccentHex =
    extProfile.customAccentHex && /^#[0-9a-fA-F]{6}$/.test(extProfile.customAccentHex)
      ? extProfile.customAccentHex
      : p2ThemeMeta.accentHex;
  const profileShareUrl =
    typeof window !== 'undefined' && activeProfile
      ? `${window.location.origin}/profile?handle=${encodeURIComponent(activeProfile.handle)}`
      : '';

  const detailPost = useMemo(() => {
    if (!detailPostId) return null;
    return (
      activePosts.find((p) => p.id === detailPostId) ??
      savedPosts.find((p) => p.id === detailPostId) ??
      null
    );
  }, [activePosts, detailPostId, savedPosts]);

  const handleConfirmDeleteCollection = async () => {
    if (!deletingCollection) return;
    setIsDeletingCollection(true);
    try {
      await removeCollection(deletingCollection.id);
      setDeletingCollection(null);
    } finally {
      setIsDeletingCollection(false);
    }
  };

  const handleVisitorToggleFollow = async () => {
    if (!activeProfile || isOwnProfile) return;
    const wasFollowing = followingIds.has(activeProfile.uid);
    const isPrivate = Boolean(activeProfile.isPrivate);
    await toggleFollow(activeProfile.uid, activeProfile.handle);
    if (wasFollowing) {
      setVisitorState((prev) =>
        prev.profile
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                followersCount: Math.max(0, (prev.profile.followersCount ?? 1) - 1),
              },
            }
          : prev
      );
    } else if (!isPrivate) {
      setVisitorState((prev) =>
        prev.profile
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                followersCount: (prev.profile.followersCount ?? 0) + 1,
              },
            }
          : prev
      );
    }
  };

  const handleConfirmDeleteMoment = async () => {
    if (!deleteMomentTarget) return;
    setIsDeletingMoment(true);
    try {
      await deleteMoment(deleteMomentTarget);
      if (activeMomentId === deleteMomentTarget.id) {
        setActiveMomentId(null);
      }
      setDeleteMomentTarget(null);
    } finally {
      setIsDeletingMoment(false);
    }
  };

  const handleConfirmBlockVisitor = async () => {
    if (!activeProfile || isOwnProfile) return;
    setIsBlockingVisitor(true);
    try {
      await blockUser(
        activeProfile.uid,
        activeProfile.displayName,
        activeProfile.handle
      );
      setBlockConfirmOpen(false);
    } finally {
      setIsBlockingVisitor(false);
    }
  };

  // Loading state
  if ((isOwnProfile && isLoading && !profile) || (!isOwnProfile && visitorState.loading)) {
    return (
      <div className="space-y-5">
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center gap-4">
            <Skeleton className="w-16 h-16 rounded-2xl" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <Skeleton className="h-4 w-full" />
        </Card>
        <VibeCardSkeleton />
      </div>
    );
  }

  // Error state
  if (isOwnProfile && error) {
    return <ErrorState message={error} onRetry={() => void refreshAll()} />;
  }
  if (!isOwnProfile && visitorState.error) {
    return (
      <ErrorState
        message={visitorState.error}
        onRetry={() => void loadVisitorProfile()}
      />
    );
  }

  // Visitor Not Found / Blocked by Target
  if (!isOwnProfile && (!activeProfile || visitorState.blockedByTarget)) {
    return (
      <div className="space-y-5">
        <div>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigateToPath('/profile')}
          >
            {t.profile.backToMyProfile}
          </Button>
        </div>
        <EmptyState
          icon={<UserX className="w-6 h-6" />}
          title={t.profile.profileNotFoundTitle}
          description={t.profile.profileNotFoundDesc}
          actionLabel={t.profile.backToMyProfile}
          onAction={() => navigateToPath('/profile')}
        />
      </div>
    );
  }

  // Fallback if own profile still missing somehow
  if (!activeProfile) {
    return <ErrorState message={t.errors.workspaceLoadFailed} onRetry={() => void refreshAll()} />;
  }

  const displayedPostsCount = isOwnProfile
    ? allPublications.length
    : Math.max(activeProfile.postsCount ?? 0, allPublications.length);
  const displayedFollowersCount = activeProfile.followersCount ?? 0;
  const displayedFollowingCount = activeProfile.followingCount ?? 0;

  const hasProfileStatus = profileMoments.length > 0;
  const formatCount = (n: number) => new Intl.NumberFormat(t.time.locale).format(n);

  const activePremium = isPremiumActive(activeProfile);
  const activePremiumCustom = activePremium
    ? getEffectivePremiumCustomization(activeProfile)
    : null;
  const activePremiumTheme = activePremiumCustom
    ? getPremiumThemeMeta(activePremiumCustom.themeId)
    : null;
  const activePremiumBg = activePremiumCustom
    ? getPremiumBackgroundMeta(activePremiumCustom.backgroundId)
    : null;
  const activePremiumAccent = activePremiumCustom
    ? getResolvedAccentPalette(activePremiumCustom)
    : null;
  const activePremiumStyle = activePremiumCustom?.profileStyleId ?? null;
  const activePremiumDecoration = activePremiumCustom?.decorationId ?? 'none';
  const hasCustomPremiumBgImage = Boolean(
    activePremiumCustom?.backgroundId === 'custom' &&
      activePremiumCustom?.customBackgroundUrl
  );
  const isLightPremiumSurface = Boolean(
    activePremiumCustom && activePremiumBg?.isLightSurface && !hasCustomPremiumBgImage
  );

  const ownerMenuItems = [
    {
      id: 'creator',
      label: t.creator.navLabel,
      icon: <BarChart3 className="w-4 h-4" />,
      onSelect: () => navigateToPath('/creator'),
    },
    {
      id: 'settings',
      label: t.settings.pageTitle,
      icon: <Settings className="w-4 h-4" />,
      onSelect: () => navigateToPath('/settings'),
    },
    {
      id: 'safety',
      label: t.safety.navLabel,
      icon: <ShieldCheck className="w-4 h-4" />,
      onSelect: () => navigateToPath('/safety'),
    },
    ...(staffRole.canModerate
      ? [
          {
            id: 'admin',
            label: t.adminPanel.navLabel,
            icon: <ShieldCheck className="w-4 h-4" />,
            onSelect: () => navigateToPath('/admin'),
          },
        ]
      : []),
    {
      id: 'share',
      label: t.profile.shareProfile,
      icon: <Share2 className="w-4 h-4" />,
      onSelect: () => void shareProfileLink(activeProfile),
    },
    {
      id: 'logout',
      label: t.profile.logout,
      icon: <LogOut className="w-4 h-4" />,
      tone: 'danger' as const,
      dividerBefore: true,
      onSelect: () => void logout(),
    },
  ];

  const visitorMenuItems = [
    {
      id: 'share',
      label: t.profile.shareProfile,
      icon: <Share2 className="w-4 h-4" />,
      onSelect: () => void shareProfileLink(activeProfile),
    },
    isVisitorBlockedByMe
      ? {
          id: 'unblock',
          label: t.profile.unblockBtn,
          icon: <UserCheck className="w-4 h-4" />,
          onSelect: () =>
            void unblockUser(activeProfile.uid, activeProfile.handle),
        }
      : {
          id: 'block',
          label: t.profile.blockBtn,
          icon: <Ban className="w-4 h-4" />,
          dividerBefore: true,
          onSelect: () => setBlockConfirmOpen(true),
        },
    {
      id: 'report',
      label: t.profile.reportBtn,
      icon: <ShieldCheck className="w-4 h-4" />,
      tone: 'danger' as const,
      onSelect: () => setReportOpen(true),
    },
  ];

  const visibleTabs = (
    isOwnProfile
      ? [
          {
            value: 'posts' as ProfileTab,
            label: t.profile.tabPosts,
            icon: LayoutGrid,
            desktopOnly: false,
          },
          {
            value: 'clips' as ProfileTab,
            label: t.profile.tabClips,
            icon: Film,
            desktopOnly: false,
          },
          {
            value: 'saved' as ProfileTab,
            label: t.profile.tabSaved,
            icon: Bookmark,
            desktopOnly: false,
          },
          {
            value: 'collections' as ProfileTab,
            label: t.profile.tabCollections,
            icon: FolderHeart,
            desktopOnly: false,
          },
          {
            value: 'settings' as ProfileTab,
            label: t.profile.tabSettings,
            icon: Settings,
            desktopOnly: true,
          },
        ]
      : [
          {
            value: 'posts' as ProfileTab,
            label: t.profile.tabPosts,
            icon: LayoutGrid,
            desktopOnly: false,
          },
          {
            value: 'clips' as ProfileTab,
            label: t.profile.tabClips,
            icon: Film,
            desktopOnly: false,
          },
          {
            value: 'collections' as ProfileTab,
            label: t.profile.tabCollections,
            icon: FolderHeart,
            desktopOnly: false,
          },
        ]
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Mobile Clean Instagram-Style Profile Top Bar (+ / Back · handle · menu) */}
      <header className="md:hidden sticky top-0 z-30 pt-safe min-h-[calc(48px+env(safe-area-inset-top,0px))] px-2 flex items-center justify-between gap-2 bg-[var(--vs-bg)]/95 backdrop-blur-md">
        {isOwnProfile ? (
          <button
            type="button"
            onClick={() => navigate('create')}
            aria-label={t.common.create}
            title={t.common.create}
            className="min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer"
          >
            <Plus className="w-6 h-6" strokeWidth={2} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigateToPath('/profile')}
            aria-label={t.profile.backToMyProfile}
            title={t.profile.backToMyProfile}
            className="min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" strokeWidth={2} />
          </button>
        )}

        <div className="flex items-center justify-center gap-1.5 min-w-0">
          {activeProfile.isPrivate && (
            <Lock className="w-3.5 h-3.5 text-[var(--vs-ink-secondary)] shrink-0" />
          )}
          <span className="font-display text-[17px] font-bold tracking-tight text-[var(--vs-ink)] truncate">
            {activeProfile.handle}
          </span>
        </div>

        <DropdownMenu
          align="right"
          items={isOwnProfile ? ownerMenuItems : visitorMenuItems}
          trigger={({ isOpen, toggle, triggerRef, menuId }) => (
            <button
              ref={triggerRef}
              type="button"
              aria-label={t.vibeCard.moreAria}
              aria-haspopup="menu"
              aria-expanded={isOpen}
              aria-controls={isOpen ? menuId : undefined}
              onClick={toggle}
              className="min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer"
            >
              <Menu className="w-6 h-6" strokeWidth={2} />
            </button>
          )}
        />
      </header>

      {/* Desktop Back + More Row for Visitor */}
      {!isOwnProfile && (
        <div className="hidden md:flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigateToPath('/profile')}
          >
            {t.profile.backToMyProfile}
          </Button>
          <DropdownMenu
            align="right"
            items={visitorMenuItems}
            trigger={({ isOpen, toggle, triggerRef, menuId }) => (
              <button
                ref={triggerRef}
                type="button"
                aria-label={t.vibeCard.moreAria}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                aria-controls={isOpen ? menuId : undefined}
                onClick={toggle}
                className="min-h-[38px] min-w-[38px] rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] hover:border-[var(--vs-border-strong)] text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            )}
          />
        </div>
      )}

      {/* Vibely Profile 2.0 Header */}
      <ProfileHeader2
        displayProfile={activeProfile}
        ext={extProfile}
        isOwnProfile={isOwnProfile}
        isFollowing={isVisitorFollowing}
        isPendingFollow={isVisitorRequested}
        isBlockedByMe={isVisitorBlockedByMe}
        isPrivateLocked={isPrivateLocked}
        postsCount={activePosts.length}
        clipsCount={activeClips.length}
        circlesCount={visibleCirclesCount}
        unlockedAchievements={unlockedAchievements}
        followRequestsCount={incomingFollowRequests.length}
        onFollowToggle={() => void handleVisitorToggleFollow()}
        onMessageClick={() =>
          navigateToPath(`/messages?chatWith=${encodeURIComponent(activeProfile.uid)}`)
        }
        onEditProfile={() => setEditOpen(true)}
        onOpenCustomizer={() => setCustomizerOpen(true)}
        onOpenQr={() => setQrOpen(true)}
        onOpenAnalytics={() => setAnalyticsOpen(true)}
        onOpenAchievements={() => setP2Tab('badges')}
        onOpenSettings={() => setSettings2Open(true)}
        onOpenFollowRequests={() => setFollowRequestsOpen(true)}
        onOpenConnections={(tab) => setConnectionsModal({ open: true, tab })}
        onShareProfile={() => void shareProfileLink(activeProfile)}
        onLinkClick={handleRecordLinkClick}
        onMoreBlock={
          !isOwnProfile
            ? () =>
                isVisitorBlockedByMe
                  ? void unblockUser(activeProfile.uid, activeProfile.handle)
                  : setBlockConfirmOpen(true)
            : undefined
        }
        onMoreReport={!isOwnProfile ? () => setReportOpen(true) : undefined}
        onOpenCreatorHub={() => navigateToPath('/creator')}
        onOpenAdminPanel={staffRole.canModerate ? () => navigateToPath('/admin') : undefined}
        onOpenPremium={() => navigateToPath('/premium')}
        onLogout={() => void logout()}
        staffRole={staffRole.isAdmin ? 'admin' : staffRole.isModerator ? 'moderator' : null}
        onOpenMomentComposer={() => setMomentComposerOpen(true)}
        onOpenCreate={() => navigate('create')}
        noteText={profileMoments[0]?.text || extProfile.dailyQuote || ''}
      />

      {/* Incoming Follow Requests Banner (Owner Only) */}
      {isOwnProfile && incomingFollowRequests.length > 0 && (
        <div className="px-4 sm:px-0">
          <Card
            tone="subtle"
            padding="sm"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <p className="text-sm font-medium text-[var(--vs-ink)] tabular-nums">
                {format(t.profile.followRequestsBannerTitle, {
                  count: incomingFollowRequests.length,
                })}
              </p>
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => setFollowRequestsOpen(true)}
            >
              {t.profile.followRequestsManageBtn}
            </Button>
          </Card>
        </div>
      )}

      {/* Blocked State or Private Lock State for Visitor */}
      {isVisitorBlockedByMe ? (
        <div className="px-4 sm:px-0">
          <EmptyState
            icon={<Ban className="w-6 h-6" />}
            title={t.profile.blockedProfileTitle}
            description={format(t.profile.blockedProfileDesc, {
              handle: activeProfile.handle,
            })}
            actionLabel={t.profile.unblockBtn}
            onAction={() =>
              void unblockUser(activeProfile.uid, activeProfile.handle)
            }
          />
        </div>
      ) : isPrivateLocked ? (
        <div className="px-4 sm:px-0">
          <Card padding="lg" className="text-center space-y-4">
            <div className="w-12 h-12 rounded-full mx-auto bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="font-display text-lg font-semibold text-[var(--vs-ink)]">
                {t.profile.privateProfileTitle}
              </h3>
              <p className="text-sm text-[var(--vs-ink-secondary)]">
                {format(t.profile.privateProfileDesc, {
                  handle: activeProfile.handle,
                })}
              </p>
            </div>
            <div>
              <Button
                variant={isVisitorRequested ? 'secondary' : 'primary'}
                leftIcon={<UserPlus className="w-4 h-4" />}
                onClick={() => void handleVisitorToggleFollow()}
              >
                {isVisitorRequested
                  ? t.profile.requestedBtn
                  : t.profile.requestFollowBtn}
              </Button>
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          {isOwnProfile && activeTab === 'settings' ? (
            <div className="space-y-4 px-4 sm:px-0 pt-2">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<ArrowLeft className="w-4 h-4" />}
                onClick={() => setActiveTab('posts')}
              >
                {language === 'pl' ? 'Wróć do profilu' : 'Back to profile'}
              </Button>
              <SettingsCenter
                onJumpToProfileTab={(tab) => setActiveTab(tab)}
              />
            </div>
          ) : (
            <ProfileTabs2
              activeTab={p2Tab}
              onChangeTab={setP2Tab}
              displayProfile={activeProfile}
              ext={extProfile}
              isOwnProfile={isOwnProfile}
              isFollowing={isVisitorFollowing}
              posts={activePosts}
              clips={activeClips}
              savedPosts={savedPosts}
              savedLoading={savedPostsLoading}
              savedIds={savedIds}
              savedCollectionMap={savedCollectionMap}
              collections={collections}
              publicCollections={visitorCollections}
              collectionsLoading={visitorCollectionsLoading}
              moments={profileMoments}
              circlesCount={visibleCirclesCount}
              unlockedAchievements={unlockedAchievements}
              accentHex={p2AccentHex}
              onSelectPost={(post) => setDetailPostId(post.id)}
              onSelectClip={(clip) =>
                navigateToPath(`/clips?id=${encodeURIComponent(clip.id)}`)
              }
              onTogglePinPost={(postId) => void handleTogglePinPost(postId)}
              onTogglePinClip={(clipId) => void handleTogglePinClip(clipId)}
              onOpenMomentComposer={() => setMomentComposerOpen(true)}
              onSelectMoment={(momentId) => setActiveMomentId(momentId)}
              onOpenAchievements={() => setP2Tab('badges')}
              initialBadgeCollection={initialBadgeCollection}
              onBadgesUnlocked={(badges, ctx) => setUnlockModalState({ badges, ...ctx })}
              onPinnedBadgesChange={(pinnedIds) =>
                setExtProfile((prev) => ({ ...prev, pinnedAchievementIds: pinnedIds }))
              }
              onCreateCollection={() =>
                setCollectionModalState({ open: true, editing: null })
              }
              onEditCollection={(col) =>
                setCollectionModalState({ open: true, editing: col })
              }
              onDeleteCollection={(col) => setDeletingCollection(col)}
              onViewCollection={(col) => setViewingCollection(col)}
              onToggleBookmark={toggleBookmark}
              onAssignCollection={assignPostCollection}
              onLinkClick={handleRecordLinkClick}
              onOpenCreatePost={() => navigate('create')}
              youthSafeMode={youthSafeMode}
              onDeletePost={deleteVibe}
              onOpenClipsStage={(clipId) =>
                clipId
                  ? navigateToPath(`/clips?id=${encodeURIComponent(clipId)}`)
                  : navigate('clips')
              }
              onGoCreateClip={() => navigate('addReel')}
              onBrowseHome={() => navigate('home')}
            />
          )}
        </div>
      )}

      {/* Owner Modals */}
      {isOwnProfile && profile && (
        <>
          <EditProfileModal
            isOpen={editOpen}
            onClose={() => setEditOpen(false)}
            profile={profile}
            emailVerified={isAccountVerified(firebaseUser)}
          />
          <FollowRequestsModal
            isOpen={followRequestsOpen}
            onClose={() => setFollowRequestsOpen(false)}
            requests={incomingFollowRequests}
          />
          <CollectionFormModal
            isOpen={collectionModalState.open}
            onClose={() =>
              setCollectionModalState({ open: false, editing: null })
            }
            editingCollection={collectionModalState.editing}
          />
          <Modal
            isOpen={Boolean(deletingCollection)}
            onClose={() => setDeletingCollection(null)}
            title={format(t.profile.deleteCollectionTitle, {
              name: deletingCollection?.name ?? '',
            })}
            description={t.profile.deleteCollectionDesc}
            footer={
              <>
                <Button
                  variant="ghost"
                  onClick={() => setDeletingCollection(null)}
                >
                  {t.common.cancel}
                </Button>
                <Button
                  variant="danger"
                  isLoading={isDeletingCollection}
                  onClick={() => void handleConfirmDeleteCollection()}
                >
                  {t.common.delete}
                </Button>
              </>
            }
          >
            <p className="text-sm text-[#465473] dark:text-[#9FB0CF]">
              {t.profile.deleteCollectionDesc}
            </p>
          </Modal>
          <MomentComposerModal
            isOpen={momentComposerOpen}
            onClose={() => setMomentComposerOpen(false)}
          />
          <Modal
            isOpen={Boolean(deleteMomentTarget)}
            onClose={() => setDeleteMomentTarget(null)}
            title={t.moments.viewerDeleteConfirmTitle}
            description={t.moments.viewerDeleteConfirmDesc}
            footer={
              <>
                <Button variant="ghost" onClick={() => setDeleteMomentTarget(null)}>
                  {t.common.cancel}
                </Button>
                <Button
                  variant="danger"
                  isLoading={isDeletingMoment}
                  onClick={() => void handleConfirmDeleteMoment()}
                >
                  {t.moments.viewerDeleteBtn}
                </Button>
              </>
            }
          >
            <p className="text-sm text-[var(--vs-ink-secondary)]">
              {deleteMomentTarget?.text || deleteMomentTarget?.authorName}
            </p>
          </Modal>
        </>
      )}

      {/* Visitor Modals */}
      {!isOwnProfile && activeProfile && (
        <>
          <ReportProfileModal
            isOpen={reportOpen}
            onClose={() => setReportOpen(false)}
            targetProfile={activeProfile}
          />
          <Modal
            isOpen={blockConfirmOpen}
            onClose={() => setBlockConfirmOpen(false)}
            title={format(t.vibeCard.blockModalTitle, {
              handle: activeProfile.handle,
            })}
            description={t.vibeCard.blockModalDesc}
            footer={
              <>
                <Button
                  variant="ghost"
                  onClick={() => setBlockConfirmOpen(false)}
                >
                  {t.common.cancel}
                </Button>
                <Button
                  variant="danger"
                  isLoading={isBlockingVisitor}
                  onClick={() => void handleConfirmBlockVisitor()}
                >
                  {t.vibeCard.blockModalConfirm}
                </Button>
              </>
            }
          >
            <p className="text-sm text-[#465473] dark:text-[#9FB0CF]">
              {t.vibeCard.blockModalDesc}
            </p>
          </Modal>
        </>
      )}

      {/* Profile WhatsApp-Style Status Viewer & Moment Report */}
      <MomentViewerModal
        moments={profileMoments}
        activeMomentId={activeMomentId}
        onSelectMomentId={setActiveMomentId}
        onReport={(m) => setReportMomentTarget(m)}
        onRequestBlock={() => {
          setActiveMomentId(null);
          if (!isOwnProfile) {
            setBlockConfirmOpen(true);
          }
        }}
        onRequestDelete={(m) => setDeleteMomentTarget(m)}
      />

      {reportMomentTarget && (
        <ReportModal
          isOpen={Boolean(reportMomentTarget)}
          onClose={() => setReportMomentTarget(null)}
          targetType="moment"
          targetId={reportMomentTarget.id}
          targetLabel={`@${reportMomentTarget.authorHandle}`}
          targetAuthorId={reportMomentTarget.authorId}
          targetAuthorHandle={reportMomentTarget.authorHandle}
          targetAuthorName={reportMomentTarget.authorName}
          targetSnippet={reportMomentTarget.text.slice(0, 140)}
        />
      )}

      {/* Shared Followers / Following Modal (Owner + Visitor) */}
      <ConnectionsModal
        isOpen={connectionsModal.open}
        onClose={() =>
          setConnectionsModal((prev) => ({ ...prev, open: false }))
        }
        initialTab={connectionsModal.tab}
        targetProfile={activeProfile}
        isOwnProfile={isOwnProfile}
      />

      {/* Shared Post Detail Modal (Grid -> VibeCard) */}
      <ProfilePostDetailModal
        item={detailPost}
        onClose={() => setDetailPostId(null)}
        onToggleBookmark={(id) => void toggleBookmark(id)}
        onDelete={deleteVibe}
        onOpenClips={() => navigate('clips')}
      />

      {/* Shared Collection Detail & Management Modal */}
      <CollectionDetailModal
        collection={
          viewingCollection
            ? collections.find((c) => c.id === viewingCollection.id) ??
              viewingCollection
            : null
        }
        onClose={() => setViewingCollection(null)}
        onEditCollection={(col) =>
          setCollectionModalState({ open: true, editing: col })
        }
        onOpenClips={() => navigate('clips')}
      />

      {/* Profile 2.0 Modals */}
      <ProfileQrModal
        isOpen={qrOpen}
        onClose={() => setQrOpen(false)}
        displayName={activeProfile.displayName}
        handle={activeProfile.handle}
        profileUrl={profileShareUrl}
        accentHex={p2AccentHex}
        isPrivate={activeProfile.isPrivate}
      />
      <ProfileAchievementsModal
        isOpen={achievementsOpen}
        onClose={() => setAchievementsOpen(false)}
        isOwnProfile={isOwnProfile}
        unlocked={unlockedAchievements}
        pinnedIds={extProfile.pinnedAchievementIds}
        onEvaluate={handleEvaluateAchievements}
        onTogglePin={isOwnProfile ? handleTogglePinAchievement : undefined}
      />
      {unlockModalState && (
        <BadgeUnlockModal
          badges={unlockModalState.badges}
          pinnedCount={unlockModalState.pinnedCount}
          maxPinned={MAX_PINNED_BADGES}
          onClose={() => setUnlockModalState(null)}
          onPinToProfile={(id) => {
            unlockModalState.onPin(id);
          }}
          onViewCollection={(colId) => {
            setInitialBadgeCollection(colId as BadgeCollectionId);
            setP2Tab('badges');
          }}
          onMuteNotifications={unlockModalState.onMute}
        />
      )}
      {isOwnProfile && (
        <>
          <ProfileCustomizerModal
            isOpen={customizerOpen}
            onClose={() => setCustomizerOpen(false)}
            displayProfile={activeProfile}
            ext={extProfile}
            onSaved={(next) => setExtProfile(next)}
          />
          <ProfileAnalyticsModal
            isOpen={analyticsOpen}
            onClose={() => setAnalyticsOpen(false)}
            accentHex={p2AccentHex}
          />
          <ProfileSettings2Modal
            isOpen={settings2Open}
            onClose={() => setSettings2Open(false)}
            ext={extProfile}
            onSaved={(next) => setExtProfile(next)}
            onOpenFullSettings={() => {
              setSettings2Open(false);
              setActiveTab('settings');
            }}
            onOpenCustomizer={() => setCustomizerOpen(true)}
          />
        </>
      )}
    </div>
  );
}
