import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellOff,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Compass,
  FolderOpen,
  Grid2X2,
  Home,
  KeyRound,
  List,
  LogOut,
  Menu,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pin,
  Plus,
  Search,
  Settings,
  Share2,
  ShieldAlert,
  Sparkles,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Select, Textarea } from '../components/ui/FormControls';
import { EmptyState } from '../components/ui/FeedbackStates';
import { CircleCreateModal } from '../components/circles/CircleCreateModal';
import { CircleChannelsChat } from '../components/circles/CircleChannelsChat';
import { CircleFeedSection } from '../components/circles/CircleFeedSection';
import { CircleAlbumSection } from '../components/circles/CircleAlbumSection';
import { CirclePollsSection } from '../components/circles/CirclePollsSection';
import { CircleEventsSection } from '../components/circles/CircleEventsSection';
import { CircleAdminModal, type CircleAdminTab } from '../components/circles/CircleAdminModal';
import { CircleHomeDashboard } from '../components/circles/CircleHomeDashboard';
import { CircleGlobalSearch } from '../components/circles/CircleGlobalSearch';
import { CircleTasksSection } from '../components/circles/CircleTasksSection';
import { CircleFilesSection } from '../components/circles/CircleFilesSection';
import { CircleVoiceSection } from '../components/circles/CircleVoiceSection';
import { CircleAnalyticsSection } from '../components/circles/CircleAnalyticsSection';
import {
  AuroraCommunityCard,
  AuroraRoleLabel,
  AuroraSectionHeader,
  AuroraStatCard,
  AuroraUserAvatar,
  VC_DEFAULT_COMMUNITY_COVER,
  VC_DISCOVER_COVER,
} from '../components/circles/CircleAuroraPrimitives';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { circleApi } from '../services/circles/circleApi';
import {
  leaveCircle,
  markAllCircleNotificationsRead,
  markCircleNotificationRead,
  submitCircleReport,
  subscribeCircleAlbums,
  subscribeCircleChannels,
  subscribeCircleDetail,
  subscribeCircleEvents,
  subscribeCircleMedia,
  subscribeCircleMembers,
  subscribeCircleNotifications,
  subscribeCirclePolls,
  subscribeCirclePosts,
  subscribePublicCircles,
  subscribeUserCircleMemberships,
  subscribeUserCircleVotes,
  updateMyMembershipPrefs,
} from '../services/circles/circleRepository';
import {
  defaultCircleSettings,
  subscribeCircleFiles,
  subscribeCircleProjects,
  subscribeCircleRoles,
  subscribeCircleSettings,
  subscribeCircleTasks,
  subscribeCircleThreads,
  subscribeCircleVoiceRooms,
} from '../services/circles/circle2Repository';
import {
  CIRCLE_ACCENT_STYLES,
  CIRCLE_CATEGORIES,
  DEFAULT_VISIBLE_TABS,
  getCircleCategoryLabel,
  getCirclePrivacyLabel,
  isCircleStaffRole,
  type CircleAlbumRecord,
  type CircleCategory,
  type CircleChannelRecord,
  type CircleCustomRoleRecord,
  type CircleEventRecord,
  type CircleFileRecord,
  type CircleMediaRecord,
  type CircleMemberRecord,
  type CircleNotificationRecord,
  type CirclePollRecord,
  type CirclePostRecord,
  type CircleProjectRecord,
  type CircleRecord,
  type CircleReportTargetType,
  type CircleSettingsRecord,
  type CircleTabId,
  type CircleTaskRecord,
  type CircleThreadRecord,
  type CircleVoiceRoomRecord,
  type CircleVoteRecord,
} from '../types/circles';

type HubView = 'home' | 'discover' | 'my' | 'notifications';
type FilterChip = 'all' | 'public' | 'private' | CircleCategory;

const SIDEBAR_COLLAPSED_KEY = 'vc_aurora_sidebar_collapsed';
const RIGHT_PANEL_KEY = 'vc_aurora_right_panel_open';

const TAB_LABELS: Record<CircleTabId, { pl: string; en: string }> = {
  overview: { pl: 'Przegląd', en: 'Overview' },
  posts: { pl: 'Dyskusja', en: 'Discussion' },
  featured: { pl: 'Wyróżnione', en: 'Featured' },
  channels: { pl: 'Kanały', en: 'Channels' },
  members: { pl: 'Członkowie', en: 'Members' },
  events: { pl: 'Wydarzenia', en: 'Events' },
  tasks: { pl: 'Zadania', en: 'Tasks' },
  files: { pl: 'Pliki', en: 'Files' },
  media: { pl: 'Zdjęcia', en: 'Photos' },
  videos: { pl: 'Filmy', en: 'Videos' },
  voice: { pl: 'Głos i wideo', en: 'Voice' },
  polls: { pl: 'Ankiety', en: 'Polls' },
  analytics: { pl: 'Analityka', en: 'Analytics' },
  about: { pl: 'Informacje', en: 'About' },
};

export function VibeCirclePage() {
  const { currentPath, currentSearch, navigateToPath } = useRouter();
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const { showToast } = useToast();
  const { firebaseUser, profile } = useWorkspace();

  // Apply Aurora Design tokens across <html> (including portals/toasts/body) while inside VibeCircle
  useEffect(() => {
    document.documentElement.classList.add('vc-aurora');
    return () => {
      document.documentElement.classList.remove('vc-aurora');
    };
  }, []);

  const normalizedPath = currentPath.replace(/\/+$/, '');
  const circleId = normalizedPath.startsWith('/circles/')
    ? normalizedPath.slice('/circles/'.length).split('/')[0]
    : '';

  const currentUser = useMemo(
    () => ({
      uid: firebaseUser?.uid || '',
      displayName: profile?.displayName || firebaseUser?.displayName || 'Użytkownik',
      handle: profile?.handle || (firebaseUser?.uid || '').slice(0, 10),
      avatarUrl: profile?.avatarUrl,
      avatarPreset: profile?.avatarPreset,
    }),
    [firebaseUser, profile]
  );

  // Shell UI state
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(RIGHT_PANEL_KEY);
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [discoverView, setDiscoverView] = useState<'grid' | 'list'>('grid');
  const [membersView, setMembersView] = useState<'grid' | 'table'>('grid');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberRoleFilter, setMemberRoleFilter] = useState<'all' | 'staff' | 'new' | 'muted' | CircleMemberRecord['role']>('all');
  const [joiningCircleId, setJoiningCircleId] = useState<string | null>(null);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<CircleAdminTab | undefined>(undefined);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleRightPanel = () => {
    setRightPanelOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(RIGHT_PANEL_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Hub state
  const [hubView, setHubView] = useState<HubView>('home');
  const [publicCircles, setPublicCircles] = useState<CircleRecord[]>([]);
  const [myMemberships, setMyMemberships] = useState<CircleMemberRecord[]>([]);
  const [hiddenJoinedCircles, setHiddenJoinedCircles] = useState<Record<string, CircleRecord>>({});
  const [circleNotifs, setCircleNotifs] = useState<CircleNotificationRecord[]>([]);
  const [hubLoading, setHubLoading] = useState(true);
  const [hubError, setHubError] = useState('');
  const [filterChip, setFilterChip] = useState<FilterChip>('all');
  const [sortDiscover, setSortDiscover] = useState<'popular' | 'newest' | 'active'>('popular');
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  // Detail state
  const [detailCircle, setDetailCircle] = useState<CircleRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailTab, setDetailTab] = useState<CircleTabId>('overview');
  const [members, setMembers] = useState<CircleMemberRecord[]>([]);
  const [channels, setChannels] = useState<CircleChannelRecord[]>([]);
  const [posts, setPosts] = useState<CirclePostRecord[]>([]);
  const [albums, setAlbums] = useState<CircleAlbumRecord[]>([]);
  const [media, setMedia] = useState<CircleMediaRecord[]>([]);
  const [polls, setPolls] = useState<CirclePollRecord[]>([]);
  const [myVotes, setMyVotes] = useState<Record<string, CircleVoteRecord>>({});
  const [events, setEvents] = useState<CircleEventRecord[]>([]);
  const [settings, setSettings] = useState<CircleSettingsRecord>(() => defaultCircleSettings(''));
  const [customRoles, setCustomRoles] = useState<CircleCustomRoleRecord[]>([]);
  const [threads, setThreads] = useState<CircleThreadRecord[]>([]);
  const [projects, setProjects] = useState<CircleProjectRecord[]>([]);
  const [tasks, setTasks] = useState<CircleTaskRecord[]>([]);
  const [files, setFiles] = useState<CircleFileRecord[]>([]);
  const [voiceRooms, setVoiceRooms] = useState<CircleVoiceRoomRecord[]>([]);

  const [joinBusy, setJoinBusy] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ type: CircleReportTargetType; id: string } | null>(null);
  const [reportReason, setReportReason] = useState('spam');
  const [reportDetails, setReportDetails] = useState('');

  const pushToast = (message: string, tone: 'ok' | 'err' = 'ok') => {
    showToast({ title: message, variant: tone === 'err' ? 'error' : 'success' });
  };

  // Subscribe hub lists
  useEffect(() => {
    if (!currentUser.uid) return;
    setHubLoading(true);
    const u1 = subscribePublicCircles(
      (items) => {
        setPublicCircles(items);
        setHubLoading(false);
        setHubError('');
      },
      (err) => {
        setHubError(err.message);
        setHubLoading(false);
      }
    );
    const u2 = subscribeUserCircleMemberships(currentUser.uid, setMyMemberships);
    const u3 = subscribeCircleNotifications(currentUser.uid, setCircleNotifs);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [currentUser.uid]);

  // Hydrate hidden joined circles
  useEffect(() => {
    const publicIds = new Set(publicCircles.map((c) => c.id));
    const missingIds = myMemberships
      .map((m) => m.circleId)
      .filter((id) => id && !publicIds.has(id) && !hiddenJoinedCircles[id]);
    if (missingIds.length === 0) return;
    const unsubs = missingIds.slice(0, 12).map((id) =>
      subscribeCircleDetail(id, (circle) => {
        if (!circle) return;
        setHiddenJoinedCircles((prev) => ({ ...prev, [id]: circle }));
      })
    );
    return () => unsubs.forEach((u) => u());
  }, [myMemberships, publicCircles, hiddenJoinedCircles]);

  // Handle ?invite=CODE & ?tab=
  useEffect(() => {
    const params = new URLSearchParams(currentSearch);
    const code = params.get('invite')?.trim().toUpperCase();
    if (code) {
      setInviteCodeInput(code);
      setInviteModalOpen(true);
    }
    const tabParam = params.get('tab') as CircleTabId | null;
    if (tabParam && DEFAULT_VISIBLE_TABS.includes(tabParam)) {
      setDetailTab(tabParam);
    }
  }, [currentSearch]);

  // Subscribe detail circle
  useEffect(() => {
    if (!circleId || !currentUser.uid) {
      setDetailCircle(null);
      return;
    }
    setDetailLoading(true);
    setDetailError('');
    setSettings(defaultCircleSettings(circleId));
    const unsubs: Array<() => void> = [];
    unsubs.push(
      subscribeCircleDetail(
        circleId,
        (c) => {
          setDetailCircle(c);
          setDetailLoading(false);
          if (!c) {
            setDetailError(isPl ? 'Nie znaleziono społeczności lub brak uprawnień.' : 'Community not found.');
          }
        },
        (err) => {
          setDetailError(err.message);
          setDetailLoading(false);
        }
      )
    );
    unsubs.push(subscribeCircleMembers(circleId, setMembers));
    unsubs.push(subscribeCircleChannels(circleId, setChannels));
    unsubs.push(subscribeCirclePosts(circleId, setPosts));
    unsubs.push(subscribeCircleAlbums(circleId, setAlbums));
    unsubs.push(subscribeCircleMedia(circleId, setMedia));
    unsubs.push(subscribeCirclePolls(circleId, setPolls));
    unsubs.push(subscribeUserCircleVotes(circleId, currentUser.uid, setMyVotes));
    unsubs.push(subscribeCircleEvents(circleId, setEvents));
    unsubs.push(subscribeCircleSettings(circleId, setSettings));
    unsubs.push(subscribeCircleRoles(circleId, setCustomRoles));
    unsubs.push(subscribeCircleThreads(circleId, setThreads));
    unsubs.push(subscribeCircleProjects(circleId, setProjects));
    unsubs.push(subscribeCircleTasks(circleId, setTasks));
    unsubs.push(subscribeCircleFiles(circleId, setFiles));
    unsubs.push(subscribeCircleVoiceRooms(circleId, setVoiceRooms));
    return () => unsubs.forEach((u) => u());
  }, [circleId, currentUser.uid, isPl]);

  const membershipByCircle = useMemo(() => {
    const map: Record<string, CircleMemberRecord> = {};
    for (const m of myMemberships) map[m.circleId] = m;
    return map;
  }, [myMemberships]);

  const allAccessibleCircles = useMemo(() => {
    const byId = new Map<string, CircleRecord>();
    for (const c of publicCircles) byId.set(c.id, c);
    for (const c of Object.values(hiddenJoinedCircles)) byId.set(c.id, c);
    return Array.from(byId.values());
  }, [publicCircles, hiddenJoinedCircles]);

  const myCircles = useMemo(() => {
    return allAccessibleCircles
      .filter((c) => Boolean(membershipByCircle[c.id]))
      .sort((a, b) => {
        const pinA = Number(Boolean(membershipByCircle[a.id]?.pinned));
        const pinB = Number(Boolean(membershipByCircle[b.id]?.pinned));
        if (pinA !== pinB) return pinB - pinA;
        return b.lastActivityAt.localeCompare(a.lastActivityAt);
      });
  }, [allAccessibleCircles, membershipByCircle]);

  const pinnedCircles = useMemo(
    () => myCircles.filter((c) => membershipByCircle[c.id]?.pinned),
    [myCircles, membershipByCircle]
  );

  const recommendedCircles = useMemo(
    () => publicCircles.filter((c) => !membershipByCircle[c.id]).slice(0, 6),
    [publicCircles, membershipByCircle]
  );

  const popularCircles = useMemo(
    () => [...publicCircles].sort((a, b) => b.membersCount - a.membersCount).slice(0, 6),
    [publicCircles]
  );

  const discoveredCircles = useMemo(() => {
    const filtered = publicCircles.filter((c) => {
      if (filterChip === 'public' && c.privacy !== 'public') return false;
      if (filterChip === 'private' && c.privacy !== 'private') return false;
      if (filterChip !== 'all' && filterChip !== 'public' && filterChip !== 'private' && c.category !== filterChip) return false;
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (sortDiscover === 'newest') return b.createdAt.localeCompare(a.createdAt);
      if (sortDiscover === 'active') return b.lastActivityAt.localeCompare(a.lastActivityAt);
      return b.membersCount - a.membersCount;
    });
  }, [publicCircles, filterChip, sortDiscover]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const list = members.filter((m) => {
      if (memberRoleFilter === 'staff' && !isCircleStaffRole(m.role)) return false;
      if (memberRoleFilter === 'new') {
        const joinedMs = Date.parse(m.joinedAt);
        if (!Number.isFinite(joinedMs) || joinedMs < thirtyDaysAgo) return false;
      }
      if (memberRoleFilter === 'muted' && m.status === 'active') return false;
      if (
        memberRoleFilter !== 'all' &&
        memberRoleFilter !== 'staff' &&
        memberRoleFilter !== 'new' &&
        memberRoleFilter !== 'muted' &&
        m.role !== memberRoleFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.handle.toLowerCase().includes(q) ||
        (m.customRoleName || '').toLowerCase().includes(q)
      );
    });
    if (memberRoleFilter === 'new') {
      list.sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
    }
    return list;
  }, [members, memberSearch, memberRoleFilter]);

  const openAdminOnTab = (tab?: CircleAdminTab) => {
    setAdminInitialTab(tab);
    setHeaderMenuOpen(false);
    setShowAdminModal(true);
  };

  const openMemberProfile = (uid: string) => {
    if (!uid) return;
    navigateToPath(`/profile?uid=${encodeURIComponent(uid)}`);
  };

  const communityVideos = useMemo(() => {
    const fromMedia = media
      .filter((m) => m.mediaType === 'video')
      .map((m) => ({
        id: `media_${m.id}`,
        url: m.mediaUrl,
        title: m.caption || (isPl ? 'Film w albumie' : 'Album video'),
        authorName: m.authorName,
        authorId: m.authorId,
        createdAt: m.createdAt,
      }));
    const fromPosts: typeof fromMedia = [];
    posts.forEach((p) => {
      const items =
        p.mediaUrls && p.mediaUrls.length > 0
          ? p.mediaUrls
          : p.mediaUrl
          ? [{ url: p.mediaUrl, type: p.mediaType || 'image' }]
          : [];
      items.forEach((item, idx) => {
        if (item.type === 'video') {
          fromPosts.push({
            id: `post_${p.id}_${idx}`,
            url: item.url,
            title: p.title || p.content.slice(0, 70) || (isPl ? 'Film z posta' : 'Post video'),
            authorName: p.authorName,
            authorId: p.authorId,
            createdAt: p.createdAt,
          });
        }
      });
    });
    return [...fromPosts, ...fromMedia].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [media, posts, isPl]);

  useEffect(() => {
    if (!headerMenuOpen) return;
    const close = () => setHeaderMenuOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [headerMenuOpen]);

  const unreadNotifsCount = circleNotifs.filter((n) => !n.read).length;

  const handleRedeemCode = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;
    setRedeeming(true);
    try {
      const res = await circleApi.redeemInvite(code);
      setInviteCodeInput('');
      setInviteModalOpen(false);
      showToast({
        title: res.circleName
          ? isPl ? `Dołączono do „${res.circleName}”` : `Joined "${res.circleName}"`
          : isPl ? 'Dołączono przez zaproszenie' : 'Joined via invite',
        variant: 'success',
      });
      navigateToPath(`/circles/${res.circleId}`);
    } catch (err) {
      showToast({
        title: isPl ? 'Nieprawidłowy kod zaproszenia' : 'Invalid invite code',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setRedeeming(false);
    }
  };

  const handleQuickJoin = async (targetCircleId: string) => {
    setJoiningCircleId(targetCircleId);
    try {
      const res = await circleApi.joinCircle(targetCircleId);
      showToast({
        title:
          res.status === 'requested'
            ? isPl ? 'Wysłano prośbę o dołączenie' : 'Join request sent'
            : isPl ? 'Dołączono do społeczności!' : 'Joined community!',
        variant: res.status === 'requested' ? 'info' : 'success',
      });
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się dołączyć' : 'Could not join',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setJoiningCircleId(null);
    }
  };

  const handleJoinDetail = async () => {
    if (!detailCircle) return;
    setJoinBusy(true);
    try {
      const res = await circleApi.joinCircle(detailCircle.id);
      showToast({
        title:
          res.status === 'requested'
            ? isPl ? 'Wysłano prośbę o dołączenie' : 'Join request sent'
            : isPl ? 'Dołączono do społeczności!' : 'Joined community!',
        variant: res.status === 'requested' ? 'info' : 'success',
      });
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się dołączyć' : 'Could not join',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setJoinBusy(false);
    }
  };

  const handleSubmitReport = async () => {
    if (!reportTarget || !detailCircle) return;
    try {
      await submitCircleReport({
        circleId: detailCircle.id,
        reporterId: currentUser.uid,
        targetType: reportTarget.type,
        targetId: reportTarget.id,
        reason: reportReason,
        details: reportDetails.trim(),
      });
      setReportTarget(null);
      setReportDetails('');
      showToast({ title: isPl ? 'Wysłano zgłoszenie' : 'Report sent', variant: 'success' });
    } catch (err) {
      showToast({ title: err instanceof Error ? err.message : 'Report failed', variant: 'error' });
    }
  };

  const openCircleAndTab = (id: string, tab?: CircleTabId) => {
    setDetailTab(tab || 'overview');
    setMobileDrawerOpen(false);
    navigateToPath(`/circles/${id}`);
  };

  const goHubView = (view: HubView) => {
    setHubView(view);
    setMobileDrawerOpen(false);
    if (circleId) navigateToPath('/circles');
  };

  const myMember = circleId ? membershipByCircle[circleId] || null : null;
  const isStaff = isCircleStaffRole(myMember?.role);
  const isOwner = myMember?.role === 'owner' || detailCircle?.ownerId === currentUser.uid;
  const activeVisibleTabs = settings.visibleTabs?.length ? settings.visibleTabs : DEFAULT_VISIBLE_TABS;

  const pinnedAnnouncements = useMemo(
    () => posts.filter((p) => p.type === 'announcement' || p.pinned),
    [posts]
  );

  // Sidebar content renderer (reused in desktop aside & mobile slide-over drawer)
  const renderSidebarInner = (compact: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand Lockup */}
      <div className={`flex items-center ${compact ? 'justify-center px-2' : 'justify-between px-3.5'} h-16 border-b border-[var(--vc-border)] shrink-0`}>
        <button
          type="button"
          onClick={() => goHubView('home')}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer"
        >
          <div className="vc-brand-mark flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          {!compact && (
            <div className="min-w-0 text-left">
              <p className="vc-display truncate text-[15px] font-bold tracking-tight text-[var(--vc-text)] leading-none">
                VibeCircle
              </p>
              <p className="mt-1 text-[10px] font-medium text-[var(--vc-text-secondary)] leading-none">
                {isPl ? 'Aurora Workspace' : 'Aurora Workspace'}
              </p>
            </div>
          )}
        </button>

        {!compact && (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            title={isPl ? 'Zwiń panel boczny' : 'Collapse sidebar'}
            className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] transition cursor-pointer"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Scrollable Nav */}
      <div className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {compact && (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            title={isPl ? 'Rozwiń panel boczny' : 'Expand sidebar'}
            className="hidden lg:flex h-9 w-full items-center justify-center rounded-xl text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] transition cursor-pointer"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}

        {/* Back to Vibely */}
        <button
          type="button"
          onClick={() => {
            setMobileDrawerOpen(false);
            navigateToPath('/');
          }}
          title={isPl ? 'Wróć do Vibely' : 'Back to Vibely'}
          className={`flex h-9 w-full items-center ${compact ? 'justify-center px-0' : 'gap-2.5 px-3'} rounded-xl text-[12px] font-medium text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] transition cursor-pointer`}
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          {!compact && <span className="truncate">{isPl ? 'Wróć do Vibely' : 'Back to Vibely'}</span>}
        </button>

        {/* Primary Navigation */}
        <nav className="space-y-1">
          {!compact && (
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
              {isPl ? 'Nawigacja' : 'Navigation'}
            </p>
          )}
          {(
            [
              { id: 'home', label: isPl ? 'Start' : 'Home', icon: Home },
              { id: 'discover', label: isPl ? 'Odkrywaj' : 'Discover', icon: Compass },
              { id: 'my', label: isPl ? 'Moje społeczności' : 'My communities', icon: Users },
              { id: 'notifications', label: isPl ? 'Powiadomienia' : 'Notifications', icon: Bell, badge: unreadNotifsCount },
            ] as Array<{ id: HubView; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }>
          ).map((item) => {
            const Icon = item.icon;
            const active = !circleId && hubView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => goHubView(item.id)}
                title={compact ? item.label : undefined}
                className={`relative flex h-10 w-full items-center ${compact ? 'justify-center px-0' : 'justify-between px-3'} rounded-xl text-[13px] font-medium transition cursor-pointer ${
                  active
                    ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                    : 'text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)]'
                }`}
              >
                <span className={`flex items-center ${compact ? '' : 'gap-2.5'} min-w-0`}>
                  <Icon className="h-4 w-4 shrink-0" />
                  {!compact && <span className="truncate">{item.label}</span>}
                </span>
                {!compact && item.badge ? (
                  <span className="rounded-md bg-[var(--vc-violet)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white leading-none">
                    {item.badge}
                  </span>
                ) : null}
                {compact && item.badge ? (
                  <span className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-[var(--vc-violet)]" />
                ) : null}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setMobileDrawerOpen(false);
              navigateToPath('/messages');
            }}
            title={compact ? (isPl ? 'Wiadomości' : 'Messages') : undefined}
            className={`flex h-10 w-full items-center ${compact ? 'justify-center px-0' : 'gap-2.5 px-3'} rounded-xl text-[13px] font-medium text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] transition cursor-pointer`}
          >
            <MessageSquare className="h-4 w-4 shrink-0" />
            {!compact && <span className="truncate">{isPl ? 'Wiadomości' : 'Messages'}</span>}
          </button>
        </nav>

        {/* Active Community Shortcuts */}
        {circleId && (
          <div className="space-y-1 border-t border-[var(--vc-border)] pt-4">
            {!compact && (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                {isPl ? 'Narzędzia grupy' : 'Workspace'}
              </p>
            )}
            {(
              [
                { id: 'events', label: isPl ? 'Kalendarz' : 'Calendar', icon: Calendar },
                { id: 'tasks', label: isPl ? 'Zadania' : 'Tasks', icon: CheckSquare },
                { id: 'files', label: isPl ? 'Pliki' : 'Files', icon: FolderOpen },
              ] as Array<{ id: CircleTabId; label: string; icon: React.ComponentType<{ className?: string }> }>
            ).map((s) => {
              const Icon = s.icon;
              const active = detailTab === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setDetailTab(s.id);
                    setMobileDrawerOpen(false);
                  }}
                  title={compact ? s.label : undefined}
                  className={`flex h-9 w-full items-center ${compact ? 'justify-center px-0' : 'gap-2.5 px-3'} rounded-xl text-[13px] font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                      : 'text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!compact && <span className="truncate">{s.label}</span>}
                </button>
              );
            })}
          </div>
        )}

        {/* Primary CTA + Invite Code */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setMobileDrawerOpen(false);
              setShowCreate(true);
            }}
            title={compact ? (isPl ? 'Nowa społeczność' : 'New community') : undefined}
            className={`vc-cta-gradient flex h-10 w-full items-center justify-center ${compact ? 'px-0' : 'gap-2 px-3'} rounded-xl text-[13px] font-semibold transition hover:opacity-95 cursor-pointer`}
          >
            <Plus className="h-4 w-4 shrink-0" />
            {!compact && <span className="truncate">{isPl ? 'Utwórz społeczność' : 'New community'}</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileDrawerOpen(false);
              setInviteModalOpen(true);
            }}
            title={compact ? (isPl ? 'Dołącz kodem' : 'Redeem code') : undefined}
            className={`flex h-9 w-full items-center justify-center ${compact ? 'px-0' : 'gap-2 px-3'} rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[12px] font-medium text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] transition cursor-pointer`}
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0" />
            {!compact && <span className="truncate">{isPl ? 'Dołącz kodem' : 'Redeem code'}</span>}
          </button>
        </div>

        {/* Pinned / My Communities */}
        {(pinnedCircles.length > 0 || myCircles.length > 0) && (
          <div className="space-y-1 border-t border-[var(--vc-border)] pt-4">
            {!compact && (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                {pinnedCircles.length > 0
                  ? isPl ? 'Przypięte' : 'Pinned'
                  : isPl ? 'Twoje społeczności' : 'Your communities'}
              </p>
            )}
            {(pinnedCircles.length > 0 ? pinnedCircles : myCircles).slice(0, 7).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => openCircleAndTab(c.id)}
                title={compact ? c.name : undefined}
                className={`flex h-9 w-full items-center ${compact ? 'justify-center px-0' : 'gap-2.5 px-2.5'} rounded-xl text-[12px] font-medium transition cursor-pointer ${
                  circleId === c.id
                    ? 'bg-[var(--vs-accent-soft)] text-[var(--vc-text)]'
                    : 'text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)]'
                }`}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--vc-surface-secondary)] border border-[var(--vc-border)] text-[10px] font-bold overflow-hidden">
                  {c.avatarUrl ? (
                    <img src={c.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                  ) : (
                    c.name.slice(0, 1).toUpperCase()
                  )}
                </span>
                {!compact && <span className="truncate">{c.name}</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bottom User Card */}
      <button
        type="button"
        onClick={() => navigateToPath('/profile')}
        className={`border-t border-[var(--vc-border)] p-3 hover:bg-[var(--vs-surface-hover)]/50 transition cursor-pointer w-full text-left ${compact ? 'flex justify-center' : 'flex items-center gap-2.5 min-w-0'}`}
      >
        <AuroraUserAvatar src={currentUser.avatarUrl} name={currentUser.displayName} size="sm" />
        {!compact && (
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold text-[var(--vc-text)]">
              {currentUser.displayName}
            </p>
            <p className="truncate text-[11px] text-[var(--vc-text-secondary)]">
              @{currentUser.handle}
            </p>
          </div>
        )}
      </button>
    </div>
  );

  // RIGHT CONTEXT PANEL
  const rightPanel = rightPanelOpen ? (
    <aside className="hidden xl:flex w-76 shrink-0 flex-col gap-4 border-l border-[var(--vc-border)] bg-[var(--vc-sidebar)]/55 p-4 overflow-y-auto h-[calc(100vh-4rem)] sticky top-16">
      {circleId && detailCircle ? (
        <>
          <div className="vc-card p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                {isPl ? 'O społeczności' : 'About'}
              </h3>
              <button type="button" onClick={() => setDetailTab('about')} className="text-[11px] font-medium text-[var(--vs-accent-ink)] hover:underline cursor-pointer">
                {isPl ? 'Więcej' : 'More'}
              </button>
            </div>
            {detailCircle.description && (
              <p className="text-[12px] text-[var(--vs-ink-secondary)] line-clamp-3 leading-relaxed">
                {detailCircle.description}
              </p>
            )}
            <p className="text-[11px] text-[var(--vc-text-secondary)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
              <span>{getCirclePrivacyLabel(detailCircle.privacy, isPl)}</span>
              <span>·</span>
              <span>{detailCircle.membersCount} {isPl ? 'członków' : 'members'}</span>
              <span>·</span>
              <span>{posts.length} {isPl ? 'postów' : 'posts'}</span>
            </p>
            {myMember && (
              <Button
                size="sm"
                variant="outline"
                className="w-full"
                leftIcon={<UserPlus className="w-3.5 h-3.5" />}
                onClick={() => openAdminOnTab(isStaff ? 'invites' : 'prefs')}
              >
                {isStaff ? (isPl ? 'Zaproś członków' : 'Invite members') : (isPl ? 'Powiadomienia' : 'Notifications')}
              </Button>
            )}
          </div>

          <div className="vc-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                {isPl ? 'Nadchodzące wydarzenia' : 'Upcoming events'}
              </h3>
              <button type="button" onClick={() => setDetailTab('events')} className="text-[11px] font-medium text-[var(--vs-accent-ink)] hover:underline cursor-pointer">
                {isPl ? 'Wszystkie' : 'All'}
              </button>
            </div>
            {events.length === 0 ? (
              <p className="text-[12px] text-[var(--vc-text-secondary)]">{isPl ? 'Brak wydarzeń.' : 'No events yet.'}</p>
            ) : (
              <div className="space-y-2.5">
                {events.slice(0, 3).map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setDetailTab('events')}
                    className="flex w-full items-center gap-2.5 text-left rounded-lg p-1.5 -mx-1.5 hover:bg-[var(--vs-surface-hover)]/60 transition cursor-pointer"
                  >
                    <div className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] tabular-nums">
                      <span className="text-[9px] font-semibold text-[var(--vs-accent-ink)] leading-none">{ev.startsAt.slice(5, 7)}</span>
                      <span className="text-[12px] font-bold text-[var(--vc-text)] leading-tight">{ev.startsAt.slice(8, 10)}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium text-[var(--vc-text)] truncate">{ev.title}</p>
                      <p className="text-[11px] text-[var(--vc-text-secondary)] tabular-nums">{ev.startsAt.slice(11, 16)}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="vc-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                {isPl ? 'Członkowie' : 'Members'}
              </h3>
              <button type="button" onClick={() => setDetailTab('members')} className="text-[11px] font-medium text-[var(--vs-accent-ink)] hover:underline cursor-pointer">
                {members.length}
              </button>
            </div>
            <div className="space-y-2.5">
              {members.slice(0, 6).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => openMemberProfile(m.uid)}
                  className="flex w-full items-center gap-2.5 text-left text-[12px] rounded-lg p-1 -mx-1 hover:bg-[var(--vs-surface-hover)]/60 transition cursor-pointer"
                >
                  <AuroraUserAvatar src={m.avatarUrl} name={m.displayName} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--vc-text)]">{m.displayName}</p>
                    <p className="truncate text-[11px]">
                      <AuroraRoleLabel role={m.role} isPl={isPl} />
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="vc-card p-4 space-y-2.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
              {isPl ? 'Przypięte i ogłoszenia' : 'Announcements'}
            </h3>
            {pinnedAnnouncements.slice(0, 3).length === 0 ? (
              <p className="text-[12px] text-[var(--vc-text-secondary)]">{isPl ? 'Brak ogłoszeń.' : 'No announcements.'}</p>
            ) : (
              pinnedAnnouncements.slice(0, 3).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDetailTab('posts')}
                  className="block w-full text-left rounded-lg p-2 -mx-2 hover:bg-[var(--vs-surface-hover)]/60 transition cursor-pointer"
                >
                  <p className="text-[12px] font-medium text-[var(--vc-text)] line-clamp-2">{p.title || p.content.slice(0, 56)}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--vc-text-secondary)]">{p.authorName}</p>
                </button>
              ))
            )}
          </div>
        </>
      ) : (
        <>
          <div className="vc-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                {isPl ? 'Polecane społeczności' : 'Recommended'}
              </h3>
              <button type="button" onClick={() => goHubView('discover')} className="text-[11px] font-medium text-[var(--vs-accent-ink)] hover:underline cursor-pointer">
                {isPl ? 'Więcej' : 'More'}
              </button>
            </div>
            {recommendedCircles.length === 0 ? (
              <p className="text-[12px] text-[var(--vc-text-secondary)]">{isPl ? 'Brak nowych propozycji.' : 'No suggestions yet.'}</p>
            ) : (
              recommendedCircles.slice(0, 4).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => openCircleAndTab(c.id)}
                  className="flex w-full items-center gap-2.5 text-left rounded-lg p-1.5 -mx-1.5 hover:bg-[var(--vs-surface-hover)]/60 transition cursor-pointer"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--vc-surface-secondary)] border border-[var(--vc-border)] text-[11px] font-bold overflow-hidden">
                    {c.avatarUrl ? <img src={c.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : c.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold text-[var(--vc-text)]">{c.name}</p>
                    <p className="text-[11px] text-[var(--vc-text-secondary)] tabular-nums">{c.membersCount} {isPl ? 'czł.' : 'members'}</p>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="vc-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                {isPl ? 'Ostatnia aktywność' : 'Recent activity'}
              </h3>
              {unreadNotifsCount > 0 && (
                <span className="text-[11px] font-semibold tabular-nums text-[var(--vs-accent-ink)]">
                  {unreadNotifsCount}
                </span>
              )}
            </div>
            {circleNotifs.length === 0 ? (
              <p className="text-[12px] text-[var(--vc-text-secondary)]">{isPl ? 'Brak powiadomień.' : 'Quiet for now.'}</p>
            ) : (
              circleNotifs.slice(0, 5).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    void markCircleNotificationRead(n.id);
                    openCircleAndTab(n.circleId);
                  }}
                  className="flex w-full items-start gap-2.5 text-left rounded-lg p-1.5 -mx-1.5 hover:bg-[var(--vs-surface-hover)]/60 transition cursor-pointer"
                >
                  <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${!n.read ? 'bg-[var(--vc-violet)]' : 'bg-[var(--vc-border-strong)]'}`} />
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-[var(--vc-text)] line-clamp-2">{n.title}</p>
                    <p className="font-mono text-[10px] text-[var(--vc-text-secondary)] tabular-nums">{n.createdAt.slice(5, 10)}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </>
      )}
    </aside>
  ) : null;

  // Breadcrumb label
  const breadcrumbLabel = circleId
    ? detailCircle?.name || (isPl ? 'Społeczność' : 'Community')
    : hubView === 'home'
      ? isPl ? 'Start' : 'Home'
      : hubView === 'discover'
        ? isPl ? 'Odkrywaj' : 'Discover'
        : hubView === 'my'
          ? isPl ? 'Moje społeczności' : 'My communities'
          : isPl ? 'Powiadomienia' : 'Notifications';

  // MAIN CONTENT
  const mainContent = circleId ? (
    detailLoading ? (
      <div className="space-y-4">
        <div className="h-52 rounded-2xl bg-[var(--vc-card)] border border-[var(--vc-border)] animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-[var(--vc-card)] border border-[var(--vc-border)] animate-pulse" />
          ))}
        </div>
      </div>
    ) : !detailCircle || detailError ? (
      <EmptyState
        icon={<Users className="w-7 h-7" />}
        title={isPl ? 'Społeczność niedostępna' : 'Community unavailable'}
        description={detailError || (isPl ? 'Nie znaleziono społeczności.' : 'Not found.')}
        actionLabel={isPl ? 'Wróć do VibeCircle' : 'Back to VibeCircle'}
        onAction={() => navigateToPath('/circles')}
      />
    ) : (
      <div className="space-y-5 vc-tab-fade">
        <button
          type="button"
          onClick={() => navigateToPath('/circles')}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isPl ? 'Wszystkie społeczności' : 'All communities'}</span>
        </button>

        {/* Atmospheric Dark-Violet Community Hero */}
        <section className="vc-card overflow-hidden">
          <div className={`relative min-h-[210px] sm:min-h-[248px] flex flex-col justify-end bg-gradient-to-br ${(CIRCLE_ACCENT_STYLES[detailCircle.accentColor] || CIRCLE_ACCENT_STYLES.violet).gradient}`}>
            <img
              src={detailCircle.bannerUrl || VC_DEFAULT_COMMUNITY_COVER}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D1A] via-[#0D0D1A]/55 to-[#1E103C]/25" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0D0D1A]/80 via-[#0D0D1A]/25 to-transparent" />

            <div className="relative z-10 p-5 sm:p-7 flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
                <div className="vc-avatar-ring h-20 w-20 sm:h-24 sm:w-24 rounded-full overflow-hidden bg-[#191532] flex items-center justify-center text-3xl font-bold text-white shrink-0">
                  {detailCircle.avatarUrl ? (
                    <img src={detailCircle.avatarUrl} alt={detailCircle.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : (
                    (detailCircle.name[0] || 'V').toUpperCase()
                  )}
                </div>
                <div className="min-w-0 space-y-1">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2 truncate">
                    <span className="truncate">{detailCircle.name}</span>
                    {detailCircle.verified && <CheckCircle2 className="w-5 h-5 text-[#a78bfa] shrink-0" />}
                  </h1>
                  {detailCircle.description && (
                    <p className="text-[13px] sm:text-[14px] text-white/80 line-clamp-1 max-w-2xl">
                      {detailCircle.description}
                    </p>
                  )}
                  <p className="text-[12px] text-white/65 tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span>{detailCircle.membersCount} {isPl ? 'członków' : 'members'}</span>
                    <span>·</span>
                    <span>{getCirclePrivacyLabel(detailCircle.privacy, isPl)}</span>
                    <span>·</span>
                    <span>{getCircleCategoryLabel(detailCircle.category, isPl)}</span>
                    {detailCircle.username && (
                      <>
                        <span>·</span>
                        <span>@{detailCircle.username}</span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!myMember ? (
                  <button
                    type="button"
                    disabled={joinBusy}
                    onClick={() => void handleJoinDetail()}
                    className="vc-cta-gradient min-h-[42px] flex-1 sm:flex-none rounded-xl px-5 text-[13px] font-semibold transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
                  >
                    {joinBusy
                      ? isPl ? 'Łączenie...' : 'Joining...'
                      : detailCircle.privacy === 'public'
                        ? isPl ? 'Dołącz do grupy' : 'Join group'
                        : isPl ? 'Poproś o dostęp' : 'Request join'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openAdminOnTab(isStaff ? 'invites' : 'prefs')}
                      className="vc-cta-gradient inline-flex min-h-[42px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl px-5 text-[13px] font-semibold transition hover:brightness-110 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{isStaff ? (isPl ? 'Zaproś' : 'Invite') : (isPl ? 'Powiadomienia' : 'Alerts')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openAdminOnTab()}
                      className="hidden sm:inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#1a1a2f]/80 px-4 text-[13px] font-medium text-white hover:bg-[#242442] transition backdrop-blur cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>{isPl ? 'Zarządzaj' : 'Manage'}</span>
                    </button>
                  </>
                )}

                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setHeaderMenuOpen((v) => !v);
                    }}
                    aria-label={isPl ? 'Więcej opcji społeczności' : 'More community actions'}
                    className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-white/15 bg-[#1a1a2f]/80 text-white hover:bg-[#242442] transition backdrop-blur cursor-pointer"
                  >
                    <MoreHorizontal className="w-4.5 h-4.5" />
                  </button>
                  {headerMenuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-12 z-30 w-56 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-1.5 shadow-xl space-y-0.5 text-[13px]"
                    >
                      {myMember && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              void updateMyMembershipPrefs(detailCircle.id, currentUser.uid, { pinned: !myMember.pinned });
                            }}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                          >
                            <Pin className="w-4 h-4 text-[var(--vc-text-secondary)]" />
                            <span>{myMember.pinned ? (isPl ? 'Odepnij społeczność' : 'Unpin community') : (isPl ? 'Przypnij społeczność' : 'Pin community')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setHeaderMenuOpen(false);
                              void updateMyMembershipPrefs(detailCircle.id, currentUser.uid, { notificationsMuted: !myMember.notificationsMuted });
                            }}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                          >
                            {myMember.notificationsMuted ? (
                              <Bell className="w-4 h-4 text-[var(--vc-text-secondary)]" />
                            ) : (
                              <BellOff className="w-4 h-4 text-[var(--vc-warning)]" />
                            )}
                            <span>{myMember.notificationsMuted ? (isPl ? 'Włącz powiadomienia' : 'Unmute alerts') : (isPl ? 'Wycisz powiadomienia' : 'Mute alerts')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openAdminOnTab()}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                          >
                            <Settings className="w-4 h-4 text-[var(--vc-text-secondary)]" />
                            <span>{isPl ? 'Zarządzaj społecznością' : 'Manage community'}</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setHeaderMenuOpen(false);
                          void navigator.clipboard?.writeText(`${window.location.origin}/circles/${detailCircle.id}`);
                          showToast({ title: isPl ? 'Skopiowano link' : 'Link copied', variant: 'info' });
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                      >
                        <Share2 className="w-4 h-4 text-[var(--vc-text-secondary)]" />
                        <span>{isPl ? 'Kopiuj link do grupy' : 'Copy group link'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHeaderMenuOpen(false);
                          setReportTarget({ type: 'circle', id: detailCircle.id });
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--vc-warning)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                      >
                        <ShieldAlert className="w-4 h-4" />
                        <span>{isPl ? 'Zgłoś społeczność' : 'Report community'}</span>
                      </button>
                      {myMember && !isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            setHeaderMenuOpen(false);
                            void leaveCircle(detailCircle.id, currentUser.uid).then(() => navigateToPath('/circles'));
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--vc-danger)] hover:bg-rose-500/10 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>{isPl ? 'Opuść społeczność' : 'Leave community'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Underline Navigation Tabs directly below Hero */}
          <div className="flex items-center gap-1 overflow-x-auto border-t border-[var(--vc-border)] bg-[var(--vc-card)] px-3 sm:px-5">
            {activeVisibleTabs.map((tid) => {
              const active = detailTab === tid;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => setDetailTab(tid)}
                  className={`min-h-[46px] px-3.5 text-[13px] font-medium whitespace-nowrap border-b-2 transition cursor-pointer ${
                    active
                      ? 'border-[var(--vc-violet)] text-white'
                      : 'border-transparent text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                  }`}
                >
                  {isPl ? TAB_LABELS[tid].pl : TAB_LABELS[tid].en}
                </button>
              );
            })}
          </div>
        </section>

        {/* TAB BODIES */}
        <div key={detailTab} className="vc-tab-fade">
          {detailTab === 'overview' && (
            <div className="space-y-5">
              <div className="grid gap-3.5 grid-cols-2 sm:grid-cols-4">
                <AuroraStatCard label={isPl ? 'Członkowie' : 'Members'} value={detailCircle.membersCount} icon={<Users className="h-4 w-4" />} />
                <AuroraStatCard label={isPl ? 'Posty' : 'Posts'} value={posts.length} icon={<MessageSquare className="h-4 w-4" />} />
                <AuroraStatCard label={isPl ? 'Zadania' : 'Tasks'} value={tasks.length} icon={<CheckSquare className="h-4 w-4" />} />
                <AuroraStatCard label={isPl ? 'Wydarzenia' : 'Events'} value={events.length} icon={<Calendar className="h-4 w-4" />} />
              </div>

              {pinnedAnnouncements.length > 0 && (
                <div className="vc-card p-4 sm:p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--vs-accent-ink)]">
                      <Pin className="h-3.5 w-3.5" />
                      {isPl ? 'Przypięte ogłoszenie' : 'Pinned announcement'}
                    </span>
                    <button type="button" onClick={() => setDetailTab('posts')} className="text-[12px] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer">
                      {isPl ? 'Zobacz wszystkie' : 'View all'}
                    </button>
                  </div>
                  <p className="text-[15px] font-semibold text-[var(--vc-text)]">
                    {pinnedAnnouncements[0].title || pinnedAnnouncements[0].content.slice(0, 80)}
                  </p>
                  {pinnedAnnouncements[0].title && (
                    <p className="text-[13px] text-[var(--vs-ink-secondary)] line-clamp-2">
                      {pinnedAnnouncements[0].content}
                    </p>
                  )}
                </div>
              )}

              <CircleFeedSection
                circle={detailCircle}
                posts={posts.slice(0, 6)}
                members={members}
                currentUser={currentUser}
                myMember={myMember}
                isPl={isPl}
                onReportPost={(id) => setReportTarget({ type: 'post', id })}
                onReportComment={(id) => setReportTarget({ type: 'comment', id })}
                onOpenPollsTab={() => setDetailTab('polls')}
                onOpenEventsTab={() => setDetailTab('events')}
                onNavigateProfile={openMemberProfile}
              />
            </div>
          )}

          {detailTab === 'posts' && (
            <div className="flex flex-col lg:flex-row gap-5 items-start">
              {/* Left Community Highlights Column (inspired by desktop layout) */}
              <div className="hidden lg:flex w-64 shrink-0 flex-col gap-4 sticky top-20">
                <div className="vc-card p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[13px] font-semibold text-[var(--vc-text)]">
                      {isPl ? 'Nadchodzące wydarzenia' : 'Upcoming events'}
                    </h3>
                    <button type="button" onClick={() => setDetailTab('events')} className="text-[11px] font-medium text-[var(--vs-accent-ink)] hover:underline cursor-pointer shrink-0">
                      {isPl ? 'Wszystkie →' : 'All →'}
                    </button>
                  </div>
                  {events.length === 0 ? (
                    <p className="text-[12px] text-[var(--vc-text-secondary)]">{isPl ? 'Brak nadchodzących wydarzeń.' : 'No events yet.'}</p>
                  ) : (
                    <div className="space-y-3">
                      {events.slice(0, 2).map((ev) => (
                        <div key={ev.id} className="space-y-2">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-[var(--vc-surface-secondary)] border border-[var(--vc-border)] tabular-nums">
                              <span className="text-[9px] font-semibold text-[var(--vs-accent-ink)] leading-none">{ev.startsAt.slice(5, 7)}</span>
                              <span className="text-[14px] font-bold text-white leading-tight">{ev.startsAt.slice(8, 10)}</span>
                            </div>
                            <div className="min-w-0">
                              <p className="text-[12px] font-semibold text-[var(--vc-text)] truncate">{ev.title}</p>
                              <p className="text-[11px] text-[var(--vc-text-secondary)] tabular-nums">{ev.startsAt.slice(0, 10)} · {ev.startsAt.slice(11, 16)}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDetailTab('events')}
                            className="w-full h-8 rounded-lg bg-[var(--vc-surface-secondary)] hover:bg-[var(--vs-surface-hover)] border border-[var(--vc-border)] text-[12px] font-medium text-white transition cursor-pointer"
                          >
                            {isPl ? 'Zobacz szczegóły' : 'View details'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="vc-card p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[13px] font-semibold text-[var(--vc-text)]">
                      {isPl ? 'Ostatnia aktywność' : 'Recent activity'}
                    </h3>
                    <button type="button" onClick={() => setDetailTab('members')} className="text-[11px] font-medium text-[var(--vs-accent-ink)] hover:underline cursor-pointer">
                      {members.length}
                    </button>
                  </div>
                  <div className="flex items-center -space-x-2">
                    {members.slice(0, 6).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => openMemberProfile(m.uid)}
                        title={m.displayName}
                        className="rounded-full ring-2 ring-[var(--vc-card)] transition hover:z-10 hover:scale-105 cursor-pointer"
                      >
                        <AuroraUserAvatar src={m.avatarUrl} name={m.displayName} size="sm" />
                      </button>
                    ))}
                  </div>
                  {detailCircle.lastActivityText && (
                    <p className="text-[11px] text-[var(--vc-text-secondary)] leading-snug">
                      {detailCircle.lastActivityText}
                    </p>
                  )}
                </div>

                {((detailCircle.hashtags && detailCircle.hashtags.length > 0) || detailCircle.category) && (
                  <div className="vc-card p-4 space-y-2.5">
                    <h3 className="text-[13px] font-semibold text-[var(--vc-text)]">
                      {isPl ? 'Popularne tematy' : 'Topics'}
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded-lg bg-[var(--vc-surface-secondary)] border border-[var(--vc-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--vs-accent-ink)]">
                        {getCircleCategoryLabel(detailCircle.category, isPl)}
                      </span>
                      {(detailCircle.hashtags || []).slice(0, 6).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-lg bg-[var(--vc-surface-secondary)] border border-[var(--vc-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--vs-ink-secondary)]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 w-full">
                <CircleFeedSection
                  circle={detailCircle}
                  posts={posts}
                  members={members}
                  currentUser={currentUser}
                  myMember={myMember}
                  isPl={isPl}
                  onReportPost={(id) => setReportTarget({ type: 'post', id })}
                  onReportComment={(id) => setReportTarget({ type: 'comment', id })}
                  onOpenPollsTab={() => setDetailTab('polls')}
                  onOpenEventsTab={() => setDetailTab('events')}
                  onNavigateProfile={openMemberProfile}
                />
              </div>
            </div>
          )}

          {detailTab === 'featured' && (
            <CircleFeedSection
              circle={detailCircle}
              posts={posts}
              members={members}
              currentUser={currentUser}
              myMember={myMember}
              isPl={isPl}
              filterFeaturedOnly
              onReportPost={(id) => setReportTarget({ type: 'post', id })}
              onReportComment={(id) => setReportTarget({ type: 'comment', id })}
              onNavigateProfile={openMemberProfile}
            />
          )}

          {detailTab === 'channels' && (
            <CircleChannelsChat
              circle={detailCircle}
              channels={channels}
              members={members}
              threads={threads}
              voiceRooms={voiceRooms}
              settings={settings}
              customRoles={customRoles}
              currentUser={currentUser}
              myMember={myMember}
              isPl={isPl}
              onReportMessage={(id) => setReportTarget({ type: 'message', id })}
              onOpenVoiceTab={() => setDetailTab('voice')}
            />
          )}

          {detailTab === 'members' && (
            <div className="space-y-4">
              <div className="vc-card p-3.5 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--vc-text-secondary)]" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder={isPl ? 'Szukaj członków...' : 'Search members...'}
                      className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] pl-9 pr-3 text-[13px] text-[var(--vc-text)] placeholder:text-[var(--vc-text-secondary)]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-0.5">
                      <button
                        type="button"
                        onClick={() => setMembersView('grid')}
                        aria-label={isPl ? 'Widok siatki' : 'Grid view'}
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition cursor-pointer ${membersView === 'grid' ? 'bg-[var(--vc-card)] text-[var(--vc-text)] shadow-sm' : 'text-[var(--vc-text-secondary)]'}`}
                      >
                        <Grid2X2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMembersView('table')}
                        aria-label={isPl ? 'Widok tabeli' : 'Table view'}
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition cursor-pointer ${membersView === 'table' ? 'bg-[var(--vc-card)] text-[var(--vc-text)] shadow-sm' : 'text-[var(--vc-text-secondary)]'}`}
                      >
                        <List className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Quick filter tabs + staff shortcuts */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {(
                      [
                        { id: 'all', label: isPl ? `Wszyscy (${members.length})` : `All (${members.length})` },
                        { id: 'staff', label: isPl ? 'Administracja' : 'Admins & mods' },
                        { id: 'admin', label: isPl ? 'Administratorzy' : 'Admins' },
                        { id: 'moderator', label: isPl ? 'Moderatorzy' : 'Moderators' },
                        { id: 'new', label: isPl ? 'Nowi (30 dni)' : 'New (30d)' },
                        ...(isStaff ? [{ id: 'muted', label: isPl ? 'Wyciszeni / zabl.' : 'Muted / banned' }] : []),
                      ] as Array<{ id: typeof memberRoleFilter; label: string }>
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setMemberRoleFilter(f.id)}
                        className={`min-h-[34px] shrink-0 rounded-xl px-3 text-[12px] font-medium transition cursor-pointer ${
                          memberRoleFilter === f.id
                            ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] border border-[var(--vc-violet)]/40'
                            : 'border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  {isStaff && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => openAdminOnTab('requests')}>
                        {isPl ? 'Prośby' : 'Requests'}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openAdminOnTab('invites')}>
                        {isPl ? 'Zaproszenia' : 'Invites'}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openAdminOnTab('reports')}>
                        {isPl ? 'Zgłoszenia' : 'Reports'}
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {filteredMembers.length === 0 ? (
                <div className="vc-card p-8 text-center text-[13px] text-[var(--vc-text-secondary)]">
                  {isPl ? 'Brak członków pasujących do filtra.' : 'No members match this filter.'}
                </div>
              ) : membersView === 'grid' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filteredMembers.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => openMemberProfile(m.uid)}
                      className="vc-card p-4 flex items-center gap-3.5 text-left hover:border-[var(--vc-violet)]/45 transition cursor-pointer"
                    >
                      <AuroraUserAvatar src={m.avatarUrl} name={m.displayName} size="lg" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-[var(--vc-text)]">{m.displayName}</p>
                        <p className="truncate text-[12px] text-[var(--vc-text-secondary)]">@{m.handle}</p>
                        <p className="mt-1 text-[12px]">
                          <AuroraRoleLabel role={m.role} isPl={isPl} customName={m.customRoleName} />
                        </p>
                      </div>
                      <span className="shrink-0 self-start font-mono text-[10px] tabular-nums text-[var(--vc-text-secondary)]">
                        {m.joinedAt.slice(0, 10)}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="vc-card overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead className="border-b border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[11px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                      <tr>
                        <th className="px-4 py-3">{isPl ? 'Członek' : 'Member'}</th>
                        <th className="px-4 py-3">{isPl ? 'Rola' : 'Role'}</th>
                        <th className="px-4 py-3 text-right">{isPl ? 'Dołączył' : 'Joined'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--vc-border)]">
                      {filteredMembers.map((m) => (
                        <tr
                          key={m.id}
                          onClick={() => openMemberProfile(m.uid)}
                          className="hover:bg-[var(--vs-surface-hover)]/40 transition cursor-pointer"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <AuroraUserAvatar src={m.avatarUrl} name={m.displayName} size="sm" />
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-[var(--vc-text)]">{m.displayName}</p>
                                <p className="truncate text-[12px] text-[var(--vc-text-secondary)]">@{m.handle}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[12px]">
                            <AuroraRoleLabel role={m.role} isPl={isPl} customName={m.customRoleName} />
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-[12px] tabular-nums text-[var(--vc-text-secondary)]">
                            {m.joinedAt.slice(0, 10)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {detailTab === 'events' && (
            <CircleEventsSection circle={detailCircle} events={events} currentUser={currentUser} myMember={myMember} isPl={isPl} />
          )}

          {detailTab === 'tasks' && (
            myMember ? (
              <CircleTasksSection
                circleId={detailCircle.id}
                circleName={detailCircle.name}
                currentUid={currentUser.uid}
                currentUserName={currentUser.displayName}
                isStaff={isStaff}
                members={members}
                projects={projects}
                tasks={tasks}
                isPl={isPl}
                onToast={pushToast}
              />
            ) : (
              <EmptyState icon={<CheckSquare className="w-6 h-6" />} title={isPl ? 'Tylko dla członków' : 'Members only'} description={isPl ? 'Dołącz do społeczności, aby zarządzać zadaniami.' : 'Join to access tasks.'} />
            )
          )}

          {detailTab === 'files' && (
            myMember ? (
              <CircleFilesSection
                circleId={detailCircle.id}
                currentUid={currentUser.uid}
                currentUserName={currentUser.displayName}
                isStaff={isStaff}
                files={files}
                isPl={isPl}
                onToast={pushToast}
              />
            ) : (
              <EmptyState icon={<FolderOpen className="w-6 h-6" />} title={isPl ? 'Tylko dla członków' : 'Members only'} description={isPl ? 'Dołącz, aby przeglądać pliki.' : 'Join to access files.'} />
            )
          )}

          {detailTab === 'media' && (
            <CircleAlbumSection circle={detailCircle} albums={albums} media={media} currentUser={currentUser} myMember={myMember} isPl={isPl} onReportMedia={(id) => setReportTarget({ type: 'media', id })} />
          )}

          {detailTab === 'videos' && (
            <div className="space-y-4">
              {communityVideos.length === 0 ? (
                <EmptyState
                  icon={<Video className="w-6 h-6" />}
                  title={isPl ? 'Brak filmów' : 'No videos yet'}
                  description={isPl ? 'Dodaj wideo w poście w zakładce Dyskusja lub w albumie Zdjęcia.' : 'Upload a video in Discussion or Photos.'}
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {communityVideos.map((v) => (
                    <article key={v.id} className="vc-card overflow-hidden">
                      <video
                        src={v.url}
                        controls
                        className="w-full max-h-[340px] bg-black object-contain"
                      />
                      <div className="p-3.5 space-y-1">
                        <p className="text-[14px] font-semibold text-[var(--vc-text)] line-clamp-2">{v.title}</p>
                        <p className="text-[12px] text-[var(--vc-text-secondary)] flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openMemberProfile(v.authorId)}
                            className="hover:underline cursor-pointer"
                          >
                            {v.authorName}
                          </button>
                          <span>·</span>
                          <span className="tabular-nums">{new Date(v.createdAt).toLocaleDateString(isPl ? 'pl-PL' : 'en-US')}</span>
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {detailTab === 'voice' && (
            myMember ? (
              <CircleVoiceSection
                circleId={detailCircle.id}
                currentUid={currentUser.uid}
                currentUserName={currentUser.displayName}
                currentUserHandle={currentUser.handle}
                currentUserAvatarUrl={currentUser.avatarUrl}
                isStaff={isStaff}
                rooms={voiceRooms}
                channels={channels}
                members={members}
                isPl={isPl}
                onToast={pushToast}
              />
            ) : (
              <EmptyState icon={<Users className="w-6 h-6" />} title={isPl ? 'Tylko dla członków' : 'Members only'} description={isPl ? 'Dołącz do społeczności, aby wejść do pokoju głosowego.' : 'Join to enter voice rooms.'} />
            )
          )}

          {detailTab === 'polls' && (
            <CirclePollsSection circle={detailCircle} polls={polls} myVotes={myVotes} currentUser={currentUser} myMember={myMember} isPl={isPl} />
          )}

          {detailTab === 'analytics' && (
            isStaff ? (
              <CircleAnalyticsSection circleId={detailCircle.id} isPl={isPl} />
            ) : (
              <EmptyState icon={<ShieldAlert className="w-6 h-6" />} title={isPl ? 'Analityka dla administracji' : 'Staff only'} description={isPl ? 'Statystyki są dostępne dla właściciela, administratorów i moderatorów.' : 'Analytics require staff role.'} />
            )
          )}

          {detailTab === 'about' && (
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="vc-card p-5 sm:p-6 space-y-5 lg:col-span-2">
                <div>
                  <h3 className="text-[15px] font-semibold text-[var(--vc-text)]">{isPl ? 'Opis społeczności' : 'About this community'}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[var(--vs-ink-secondary)] whitespace-pre-wrap">
                    {detailCircle.description || (isPl ? 'Brak opisu.' : 'No description.')}
                  </p>
                </div>
                {(settings.rules || detailCircle.rules) && (
                  <div className="border-t border-[var(--vc-border)] pt-5">
                    <h3 className="text-[15px] font-semibold text-[var(--vc-text)]">{isPl ? 'Regulamin i zasady' : 'Community rules'}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-[var(--vs-ink-secondary)] whitespace-pre-wrap">
                      {settings.rules || detailCircle.rules}
                    </p>
                  </div>
                )}
              </div>

              <div className="vc-card p-5 space-y-3 h-fit">
                <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                  {isPl ? 'Informacje' : 'Details'}
                </h3>
                <dl className="divide-y divide-[var(--vc-border)] text-[13px]">
                  <div className="flex justify-between gap-3 py-2.5">
                    <dt className="text-[var(--vc-text-secondary)]">{isPl ? 'Kategoria' : 'Category'}</dt>
                    <dd className="font-medium text-[var(--vc-text)]">{getCircleCategoryLabel(detailCircle.category, isPl)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 py-2.5">
                    <dt className="text-[var(--vc-text-secondary)]">{isPl ? 'Prywatność' : 'Privacy'}</dt>
                    <dd className="font-medium text-[var(--vc-text)]">{getCirclePrivacyLabel(detailCircle.privacy, isPl)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 py-2.5">
                    <dt className="text-[var(--vc-text-secondary)]">{isPl ? 'Limit osób' : 'Member limit'}</dt>
                    <dd className="font-mono tabular-nums font-medium text-[var(--vc-text)]">{detailCircle.membersCount}/{detailCircle.memberLimit}</dd>
                  </div>
                  <div className="flex justify-between gap-3 py-2.5">
                    <dt className="text-[var(--vc-text-secondary)]">{isPl ? 'Utworzono' : 'Created'}</dt>
                    <dd className="font-mono tabular-nums font-medium text-[var(--vc-text)]">{detailCircle.createdAt.slice(0, 10)}</dd>
                  </div>
                </dl>
                {detailCircle.hashtags && detailCircle.hashtags.length > 0 && (
                  <div className="pt-2 border-t border-[var(--vc-border)] flex flex-wrap gap-x-2 gap-y-1 text-[12px] font-medium text-[var(--vs-accent-ink)]">
                    {detailCircle.hashtags.map((h) => (
                      <span key={h}>#{h}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    )
  ) : hubView === 'home' ? (
    <CircleHomeDashboard
      isPl={isPl}
      userName={currentUser.displayName}
      myCircles={myCircles}
      recommendedCircles={recommendedCircles}
      popularCircles={popularCircles}
      membershipByCircle={membershipByCircle}
      invitations={[]}
      notifications={circleNotifs}
      upcomingEvents={events}
      joiningCircleId={joiningCircleId}
      onOpenCircle={(id) => openCircleAndTab(id)}
      onQuickJoin={(id) => void handleQuickJoin(id)}
      onCreateCircle={() => setShowCreate(true)}
      onOpenDiscover={() => setHubView('discover')}
      onOpenRedeem={() => setInviteModalOpen(true)}
      onRedeemInvite={(code) => void handleRedeemCode(code)}
    />
  ) : hubView === 'my' ? (
    <div className="space-y-5 vc-tab-fade">
      <AuroraSectionHeader
        title={isPl ? 'Moje społeczności' : 'My communities'}
        count={myCircles.length}
        subtitle={isPl ? 'Przypięte i aktywne grupy, do których należysz.' : 'Pinned and active communities you belong to.'}
        action={
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="vc-cta-gradient inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-[13px] font-semibold transition hover:opacity-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {isPl ? 'Nowa społeczność' : 'New community'}
          </button>
        }
      />
      {myCircles.length === 0 ? (
        <EmptyState icon={<Users className="w-6 h-6" />} title={isPl ? 'Brak społeczności' : 'No communities yet'} description={isPl ? 'Utwórz pierwszą lub odkryj istniejące.' : 'Create one or discover communities.'} actionLabel={isPl ? 'Odkrywaj' : 'Discover'} onAction={() => setHubView('discover')} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {myCircles.map((c) => (
            <AuroraCommunityCard
              key={c.id}
              circle={c}
              membership={membershipByCircle[c.id]}
              isPl={isPl}
              onOpen={() => openCircleAndTab(c.id)}
            />
          ))}
        </div>
      )}
    </div>
  ) : hubView === 'notifications' ? (
    <div className="space-y-5 vc-tab-fade">
      <AuroraSectionHeader
        title={isPl ? 'Powiadomienia' : 'Notifications'}
        count={unreadNotifsCount}
        subtitle={isPl ? 'Wzmianki, odpowiedzi, wydarzenia i zaproszenia z Twoich społeczności.' : 'Mentions, replies, events, and invitations.'}
        action={
          unreadNotifsCount > 0 ? (
            <Button size="sm" variant="outline" onClick={() => void markAllCircleNotificationsRead(circleNotifs)}>
              {isPl ? 'Oznacz wszystkie' : 'Mark all read'}
            </Button>
          ) : undefined
        }
      />
      {circleNotifs.length === 0 ? (
        <EmptyState icon={<Bell className="w-6 h-6" />} title={isPl ? 'Brak powiadomień' : 'No notifications'} description={isPl ? 'Tutaj pojawią się wzmianki, odpowiedzi i zaproszenia.' : 'Mentions and replies appear here.'} />
      ) : (
        <div className="vc-card overflow-hidden divide-y divide-[var(--vc-border)]">
          {circleNotifs.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                void markCircleNotificationRead(n.id);
                openCircleAndTab(n.circleId);
              }}
              className={`flex w-full items-start justify-between gap-4 p-4 text-left transition cursor-pointer hover:bg-[var(--vs-surface-hover)]/50 ${!n.read ? 'bg-[var(--vs-accent-soft)]/55' : ''}`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${!n.read ? 'bg-[var(--vc-violet)]' : 'bg-[var(--vc-border-strong)]'}`} />
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[var(--vc-text)]">{n.title}</p>
                  {n.preview && <p className="text-[12px] text-[var(--vc-text-secondary)] mt-0.5">{n.preview}</p>}
                </div>
              </div>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--vc-text-secondary)]">
                {n.createdAt.slice(5, 10)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  ) : (
    // DISCOVER VIEW
    <div className="space-y-6 vc-tab-fade">
      {/* Discover Aurora Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-[var(--vc-border)] bg-[#0B0D14]">
        <img
          src={VC_DISCOVER_COVER}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0D14]/90 via-[#0B0D14]/65 to-[#0B0D14]/35" />
        <div className="relative p-6 sm:p-8 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
              {isPl ? 'Odkrywaj społeczności' : 'Discover communities'}
            </h1>
            <p className="text-[14px] text-[#CBD5E1]">
              {isPl
                ? '10 kategorii tematycznych. Grupy ukryte są chronione i wymagają kodu zaproszenia.'
                : '10 categories. Hidden communities are protected and require an invite code.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={sortDiscover}
              onChange={(e) => setSortDiscover(e.target.value as typeof sortDiscover)}
              className="h-10 rounded-xl border border-white/20 bg-[#0B0D14]/70 px-3 text-[12px] font-medium text-[#F8FAFC] backdrop-blur-sm"
            >
              <option value="popular">{isPl ? 'Najpopularniejsze' : 'Popular'}</option>
              <option value="active">{isPl ? 'Ostatnio aktywne' : 'Active'}</option>
              <option value="newest">{isPl ? 'Najnowsze' : 'Newest'}</option>
            </select>
            <div className="inline-flex rounded-xl border border-white/20 bg-[#0B0D14]/70 p-0.5 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => setDiscoverView('grid')}
                aria-label={isPl ? 'Widok siatki' : 'Grid view'}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition cursor-pointer ${discoverView === 'grid' ? 'bg-[var(--vc-violet)] text-white' : 'text-[#CBD5E1] hover:text-white'}`}
              >
                <Grid2X2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setDiscoverView('list')}
                aria-label={isPl ? 'Widok listy' : 'List view'}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition cursor-pointer ${discoverView === 'list' ? 'bg-[var(--vc-violet)] text-white' : 'text-[#CBD5E1] hover:text-white'}`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'all', label: isPl ? 'Wszystkie' : 'All' },
            { id: 'public', label: isPl ? 'Publiczne' : 'Public' },
            { id: 'private', label: isPl ? 'Prywatne' : 'Private' },
            ...CIRCLE_CATEGORIES.map((c) => ({ id: c.id as FilterChip, label: isPl ? c.labelPl : c.labelEn })),
          ] as Array<{ id: FilterChip; label: string }>
        ).map((chip) => {
          const active = filterChip === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilterChip(chip.id)}
              className={`min-h-[36px] px-3.5 rounded-xl text-[12px] font-medium whitespace-nowrap border transition cursor-pointer ${
                active
                  ? 'border-[var(--vc-violet)] bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                  : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] hover:border-[var(--vc-border-strong)]'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {hubLoading ? (
        <div className={discoverView === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4' : 'space-y-3'}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className={`${discoverView === 'grid' ? 'h-56' : 'h-20'} rounded-2xl bg-[var(--vc-card)] border border-[var(--vc-border)] animate-pulse`} />
          ))}
        </div>
      ) : hubError ? (
        <EmptyState icon={<ShieldAlert className="w-6 h-6" />} title={isPl ? 'Błąd ładowania' : 'Load failed'} description={hubError} />
      ) : discoveredCircles.length === 0 ? (
        <EmptyState icon={<Users className="w-6 h-6" />} title={isPl ? 'Brak wyników' : 'No communities'} description={isPl ? 'Zmień filtry lub utwórz nową społeczność.' : 'Try different filters.'} actionLabel={isPl ? 'Utwórz społeczność' : 'Create'} onAction={() => setShowCreate(true)} />
      ) : discoverView === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {discoveredCircles.map((c) => (
            <AuroraCommunityCard
              key={c.id}
              circle={c}
              membership={membershipByCircle[c.id]}
              isPl={isPl}
              view="grid"
              joining={joiningCircleId === c.id}
              onOpen={() => openCircleAndTab(c.id)}
              onQuickJoin={() => void handleQuickJoin(c.id)}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {discoveredCircles.map((c) => (
            <AuroraCommunityCard
              key={c.id}
              circle={c}
              membership={membershipByCircle[c.id]}
              isPl={isPl}
              view="list"
              joining={joiningCircleId === c.id}
              onOpen={() => openCircleAndTab(c.id)}
              onQuickJoin={() => void handleQuickJoin(c.id)}
            />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--vc-bg)] text-[var(--vc-text)] flex">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`vc-sidebar hidden lg:block shrink-0 border-r border-[var(--vc-border)] sticky top-0 h-screen transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[252px]'
        }`}
      >
        {renderSidebarInner(sidebarCollapsed)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="vc-sidebar relative z-10 w-[276px] max-w-[85vw] h-full border-r border-[var(--vc-border)] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label={isPl ? 'Zamknij menu' : 'Close menu'}
              className="absolute top-4 right-3 z-20 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarInner(false)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Glass Top Bar */}
        <header className="vc-glass sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[var(--vc-border)] px-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label={isPl ? 'Otwórz menu' : 'Open menu'}
              className="inline-flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] cursor-pointer"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="hidden sm:flex items-center gap-1.5 text-[13px] min-w-0">
              <button
                type="button"
                onClick={() => goHubView('home')}
                className="font-medium text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] transition cursor-pointer shrink-0"
              >
                VibeCircle
              </button>
              <span className="text-[var(--vc-border-strong)]">/</span>
              <span className="font-semibold text-[var(--vc-text)] truncate max-w-[180px]">
                {breadcrumbLabel}
              </span>
            </div>
          </div>

          <div className="flex-1 max-w-xl min-w-0">
            <CircleGlobalSearch
              isPl={isPl}
              circles={allAccessibleCircles}
              activeCircleId={circleId || null}
              channels={channels}
              members={members}
              posts={posts}
              messages={[]}
              files={files}
              events={events}
              tasks={tasks}
              onOpenCircle={openCircleAndTab}
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              title={isPl ? 'Nowa społeczność' : 'New community'}
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--vc-violet)] text-white hover:bg-[var(--vs-accent-hover)] transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => goHubView('notifications')}
              title={isPl ? 'Powiadomienia' : 'Notifications'}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] transition cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--vc-violet)]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => navigateToPath('/messages')}
              title={isPl ? 'Wiadomości' : 'Messages'}
              className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] transition cursor-pointer"
            >
              <MessageSquare className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleRightPanel}
              title={rightPanelOpen ? (isPl ? 'Ukryj panel boczny' : 'Hide context panel') : (isPl ? 'Pokaż panel boczny' : 'Show context panel')}
              className="hidden xl:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] transition cursor-pointer"
            >
              {rightPanelOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => navigateToPath('/profile')}
              className="hidden sm:inline-flex cursor-pointer"
              title={currentUser.displayName}
            >
              <AuroraUserAvatar src={currentUser.avatarUrl} name={currentUser.displayName} size="sm" />
            </button>
          </div>
        </header>

        {/* Body + Optional Right Panel */}
        <div className="flex flex-1 min-w-0">
          <main className="flex-1 min-w-0 px-3 sm:px-6 py-5 sm:py-6 pb-24 lg:pb-10">
            <div className="mx-auto max-w-[1160px]">{mainContent}</div>
          </main>
          {rightPanel}
        </div>
      </div>

      {/* Mobile Bottom Navigation with centered violet + button */}
      <nav className="vc-glass fixed bottom-0 left-0 right-0 z-30 flex lg:hidden items-center justify-around border-t border-[var(--vc-border)] px-2 py-1.5">
        <button
          type="button"
          onClick={() => goHubView('home')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-medium transition cursor-pointer ${
            !circleId && hubView === 'home' ? 'text-[var(--vs-accent-ink)]' : 'text-[var(--vc-text-secondary)]'
          }`}
        >
          <Home className="h-5 w-5" />
          <span>{isPl ? 'Start' : 'Home'}</span>
        </button>
        <button
          type="button"
          onClick={() => goHubView('discover')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-medium transition cursor-pointer ${
            !circleId && hubView === 'discover' ? 'text-[var(--vs-accent-ink)]' : 'text-[var(--vc-text-secondary)]'
          }`}
        >
          <Compass className="h-5 w-5" />
          <span>{isPl ? 'Odkrywaj' : 'Discover'}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          aria-label={isPl ? 'Nowa społeczność' : 'New community'}
          className="vc-cta-gradient -mt-5 flex h-12 w-12 items-center justify-center rounded-full border-4 border-[var(--vc-bg)] text-white shadow-lg cursor-pointer"
        >
          <Plus className="h-6 w-6" />
        </button>
        <button
          type="button"
          onClick={() => goHubView('notifications')}
          className={`relative flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-medium transition cursor-pointer ${
            !circleId && hubView === 'notifications' ? 'text-[var(--vs-accent-ink)]' : 'text-[var(--vc-text-secondary)]'
          }`}
        >
          <Bell className="h-5 w-5" />
          {unreadNotifsCount > 0 && (
            <span className="absolute top-0.5 right-2.5 h-2 w-2 rounded-full bg-[var(--vc-violet)]" />
          )}
          <span>{isPl ? 'Info' : 'Alerts'}</span>
        </button>
        <button
          type="button"
          onClick={() => navigateToPath('/profile')}
          className="flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-medium text-[var(--vc-text-secondary)] hover:text-white transition cursor-pointer"
        >
          <AuroraUserAvatar src={currentUser.avatarUrl} name={currentUser.displayName} size="xs" />
          <span>{isPl ? 'Profil' : 'Profile'}</span>
        </button>
      </nav>

      {/* Modals */}
      <CircleCreateModal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        isPl={isPl}
        onCreated={(newId) => openCircleAndTab(newId)}
      />

      <Modal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title={isPl ? 'Dołącz kodem zaproszenia' : 'Redeem invite code'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setInviteModalOpen(false)}>{isPl ? 'Anuluj' : 'Cancel'}</Button>
            <Button variant="primary" isLoading={redeeming} onClick={() => void handleRedeemCode(inviteCodeInput)}>
              {isPl ? 'Dołącz' : 'Redeem'}
            </Button>
          </div>
        }
      >
        <div className="space-y-2.5">
          <p className="text-[13px] text-[var(--vc-text-secondary)]">
            {isPl
              ? 'Wpisz kod otrzymany od właściciela lub administratora społeczności.'
              : 'Enter the invite code shared by a community owner or admin.'}
          </p>
          <input
            type="text"
            value={inviteCodeInput}
            onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
            placeholder={isPl ? 'NP. ABCD1234' : 'E.G. ABCD1234'}
            className="h-11 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-4 font-mono text-sm tracking-widest uppercase text-[var(--vc-text)] placeholder:text-[var(--vc-text-secondary)]"
          />
        </div>
      </Modal>

      {detailCircle && (
        <>
          <CircleAdminModal
            isOpen={showAdminModal}
            onClose={() => {
              setShowAdminModal(false);
              setAdminInitialTab(undefined);
            }}
            circle={detailCircle}
            settings={settings}
            customRoles={customRoles}
            members={members}
            myMember={myMember}
            currentUid={currentUser.uid}
            isPl={isPl}
            initialTab={adminInitialTab}
            onDeleted={() => navigateToPath('/circles')}
          />

          <Modal
            isOpen={Boolean(reportTarget)}
            onClose={() => setReportTarget(null)}
            title={isPl ? 'Zgłoś naruszenie' : 'Report violation'}
            footer={
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setReportTarget(null)}>{isPl ? 'Anuluj' : 'Cancel'}</Button>
                <Button variant="danger" onClick={() => void handleSubmitReport()}>{isPl ? 'Wyślij zgłoszenie' : 'Submit'}</Button>
              </div>
            }
          >
            <div className="space-y-3">
              <Select
                id="circle-report-reason"
                label={isPl ? 'Powód' : 'Reason'}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                options={[
                  { value: 'spam', label: 'Spam' },
                  { value: 'harassment', label: isPl ? 'Nękanie / hejt' : 'Harassment' },
                  { value: 'inappropriate', label: isPl ? 'Nieodpowiednie treści' : 'Inappropriate' },
                  { value: 'scam', label: isPl ? 'Oszustwo' : 'Scam' },
                  { value: 'other', label: isPl ? 'Inne' : 'Other' },
                ]}
              />
              <Textarea id="circle-report-details" label={isPl ? 'Szczegóły (opcjonalnie)' : 'Details (optional)'} value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} rows={3} maxLength={400} />
            </div>
          </Modal>
        </>
      )}
    </div>
  );
}
