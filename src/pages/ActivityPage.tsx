import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  AtSign,
  BarChart2,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  ExternalLink,
  Film,
  Heart,
  Layers,
  Mail,
  MessageCircle,
  MessageSquare,
  Moon,
  MoreVertical,
  PlusCircle,
  RefreshCw,
  Settings,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type ActivityEntry,
  type NotificationCategoryPreferences,
  type NotificationType,
} from '../types/vibe';
import { formatRelativeTime, formatShortDateTime } from '../utils/formatters';
import {
  buildDeduplicatedNotifications,
  formatBadgeCount,
  isMentionNotification,
  isQuietHoursActive,
  loadLocalNotificationSettings,
  saveLocalNotificationSettings,
  type LocalNotificationSettings,
} from '../utils/notificationPrefs';
import { MessagesView } from '../components/messages/MessagesView';
import {
  NotificationSettingsModal,
  type NotificationSettingsTab,
} from '../components/notifications/NotificationSettingsModal';
import { Avatar } from '../components/ui/Avatar';
import { Button, IconButton } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { SegmentedControl } from '../components/ui/FormControls';
import { Modal } from '../components/ui/Modal';
import {
  EmptyState,
  ErrorState,
  VibeCardSkeleton,
} from '../components/ui/FeedbackStates';

type ActivitySectionTab = 'notifications' | 'messages';
type PrimaryFilter = 'all' | 'unread' | 'mentions' | 'activity';
type ActivitySubFilter =
  | 'all'
  | 'interactions'
  | 'comments'
  | 'follows'
  | 'reels'
  | 'system';
type GroupingMode = 'grouped' | 'single';
type TimeBucketKey = 'today' | 'yesterday' | 'week' | 'earlier';

interface NotificationGroup {
  key: string;
  type: NotificationType;
  bucket: TimeBucketKey;
  items: ActivityEntry[];
  latest: ActivityEntry;
  unreadCount: number;
}

const PAGE_SIZE = 25;

function getNotificationIcon(entry: ActivityEntry): React.ReactNode {
  switch (entry.type) {
    case 'like':
      return <Heart className="w-3.5 h-3.5 text-rose-500" />;
    case 'comment':
      return <MessageCircle className="w-3.5 h-3.5 text-[#5B37EB] dark:text-[#B8A9FF]" />;
    case 'reply':
      return <CornerDownRight className="w-3.5 h-3.5 text-[#5B37EB] dark:text-[#8CC8FF]" />;
    case 'clip_vote':
      return <Film className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#6EE7B7]" />;
    case 'poll':
      return <BarChart2 className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FCD34D]" />;
    case 'follow':
    case 'follow_accepted':
      return <UserCheck className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#6EE7B7]" />;
    case 'follow_request':
      return <UserPlus className="w-3.5 h-3.5 text-[#5B37EB] dark:text-[#B8A9FF]" />;
    case 'post_action':
      return <PlusCircle className="w-3.5 h-3.5 text-[#5B37EB] dark:text-[#B8A9FF]" />;
    case 'system':
    default:
      return <Settings2 className="w-3.5 h-3.5 text-[#3B82F6] dark:text-[#8CC8FF]" />;
  }
}

function getTimeBucket(isoDate: string): TimeBucketKey {
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return 'earlier';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();

  const dayDiff = Math.round((startOfToday - startOfTarget) / (24 * 60 * 60 * 1000));
  if (dayDiff <= 0) return 'today';
  if (dayDiff === 1) return 'yesterday';
  if (dayDiff < 7) return 'week';
  return 'earlier';
}

function getPrefKeyForType(
  type: NotificationType
): keyof NotificationCategoryPreferences | null {
  switch (type) {
    case 'like':
      return 'likes';
    case 'comment':
      return 'comments';
    case 'reply':
      return 'replies';
    case 'follow':
    case 'follow_request':
    case 'follow_accepted':
      return 'follows';
    case 'clip_vote':
      return 'clipVotes';
    case 'system':
    case 'poll':
    case 'post_action':
      return 'system';
    default:
      return null;
  }
}

function matchesSubFilter(entry: ActivityEntry, sub: ActivitySubFilter): boolean {
  switch (sub) {
    case 'all':
      return true;
    case 'interactions':
      return entry.type === 'like' || entry.type === 'poll' || entry.type === 'post_action';
    case 'comments':
      return entry.type === 'comment' || entry.type === 'reply';
    case 'follows':
      return (
        entry.type === 'follow' ||
        entry.type === 'follow_request' ||
        entry.type === 'follow_accepted'
      );
    case 'reels':
      return entry.type === 'clip_vote' || entry.entityType === 'clip';
    case 'system':
      return entry.type === 'system';
    default:
      return true;
  }
}

export function ActivityPage() {
  const { currentSearch, navigate, navigateToPath } = useRouter();
  const { language, t, format } = useLanguage();
  const isPl = language === 'pl';
  const { showToast } = useToast();
  const {
    profile,
    items,
    feedPosts,
    clipFeed,
    followingIds,
    userSettings,
    activities,
    activitiesLoading,
    activitiesError,
    incomingFollowRequests,
    unreadNotificationsCount,
    unreadMessagesCount,
    activeChatConversationId,
    isLoading,
    error,
    refreshActivities,
    clearActivities,
    markNotificationRead,
    markNotificationUnread,
    deleteNotification,
    markAllNotificationsRead,
    respondFollowRequest,
    toggleFollow,
    saveUserSettings,
  } = useWorkspace();

  const uid = profile?.uid || '';
  const searchParams = useMemo(() => new URLSearchParams(currentSearch), [currentSearch]);
  const chatWithParam = searchParams.get('chatWith')?.trim() || null;
  const tabParam = searchParams.get('tab')?.trim() || null;

  const [sectionTab, setSectionTab] = useState<ActivitySectionTab>(() =>
    chatWithParam || tabParam === 'messages' ? 'messages' : 'notifications'
  );
  const [primaryFilter, setPrimaryFilter] = useState<PrimaryFilter>('all');
  const [activitySubFilter, setActivitySubFilter] = useState<ActivitySubFilter>('all');
  const [localSettings, setLocalSettings] = useState<LocalNotificationSettings>(() =>
    loadLocalNotificationSettings(uid)
  );
  const [groupingMode, setGroupingMode] = useState<GroupingMode>(() =>
    loadLocalNotificationSettings(uid).showGroupingByDefault ? 'grouped' : 'single'
  );
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => new Set());
  const [visibleGroupLimit, setVisibleGroupLimit] = useState<number>(PAGE_SIZE);
  const [busyFollowUid, setBusyFollowUid] = useState<string | null>(null);
  const [busyQuickFollowUid, setBusyQuickFollowUid] = useState<string | null>(null);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [openRowMenuKey, setOpenRowMenuKey] = useState<string | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] =
    useState<NotificationSettingsTab>('categories');
  const [confirmClearAllOpen, setConfirmClearAllOpen] = useState(false);
  const [confirmDeleteGroup, setConfirmDeleteGroup] =
    useState<NotificationGroup | null>(null);
  const [deletingIds, setDeletingIds] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const headerMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLocalSettings(loadLocalNotificationSettings(uid));
  }, [uid]);

  useEffect(() => {
    if (chatWithParam || tabParam === 'messages') {
      setSectionTab('messages');
    } else if (tabParam === 'notifications' || !currentSearch) {
      setSectionTab('notifications');
    }
  }, [chatWithParam, currentSearch, tabParam]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Close menus on outside click or Escape
  useEffect(() => {
    if (!headerMenuOpen && !openRowMenuKey) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        headerMenuOpen &&
        headerMenuRef.current &&
        target &&
        !headerMenuRef.current.contains(target)
      ) {
        setHeaderMenuOpen(false);
      }
      if (openRowMenuKey && target && !target.closest('[data-notif-row-menu]')) {
        setOpenRowMenuKey(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setHeaderMenuOpen(false);
        setOpenRowMenuKey(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [headerMenuOpen, openRowMenuKey]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleGroupLimit(PAGE_SIZE);
  }, [primaryFilter, activitySubFilter, groupingMode]);

  const deduplicatedActivities = useMemo(
    () => buildDeduplicatedNotifications(activities),
    [activities]
  );

  // Real thumbnail lookup from loaded posts & clips (never mock images)
  const mediaThumbById = useMemo(() => {
    const map = new Map<string, { url: string; isVideo: boolean }>();
    const register = (list: typeof items) => {
      list.forEach((item) => {
        if (!item?.id || map.has(item.id)) return;
        const url = item.posterUrl || item.mediaPreviewUrl;
        if (url && (url.startsWith('https://') || url.startsWith('http://') || url.startsWith('/'))) {
          map.set(item.id, { url, isVideo: item.format === 'clip' || Boolean(item.videoUrl) });
        }
      });
    };
    register(feedPosts);
    register(clipFeed);
    register(items);
    return map;
  }, [clipFeed, feedPosts, items]);

  const filterCounts = useMemo(() => {
    let unread = 0;
    let mentions = 0;
    for (const entry of deduplicatedActivities) {
      if (!entry.read) unread += 1;
      if (isMentionNotification(entry, profile?.handle)) mentions += 1;
    }
    return {
      all: deduplicatedActivities.length,
      unread,
      mentions,
      activity: deduplicatedActivities.length + incomingFollowRequests.length,
    };
  }, [deduplicatedActivities, incomingFollowRequests.length, profile?.handle]);

  const filteredNotifications = useMemo(() => {
    return deduplicatedActivities.filter((entry) => {
      if (primaryFilter === 'all') return true;
      if (primaryFilter === 'unread') return !entry.read;
      if (primaryFilter === 'mentions') {
        if (localSettings.mentionPolicy === 'nobody') return false;
        return isMentionNotification(entry, profile?.handle);
      }
      return matchesSubFilter(entry, activitySubFilter);
    });
  }, [
    activitySubFilter,
    deduplicatedActivities,
    localSettings.mentionPolicy,
    primaryFilter,
    profile?.handle,
  ]);

  const allGroupsOrdered = useMemo(() => {
    const bucketOrder: TimeBucketKey[] = ['today', 'yesterday', 'week', 'earlier'];
    const buckets: Record<TimeBucketKey, NotificationGroup[]> = {
      today: [],
      yesterday: [],
      week: [],
      earlier: [],
    };

    if (groupingMode === 'single') {
      filteredNotifications.forEach((entry) => {
        const bucket = getTimeBucket(entry.createdAt);
        buckets[bucket].push({
          key: `single:${entry.id}`,
          type: entry.type,
          bucket,
          items: [entry],
          latest: entry,
          unreadCount: entry.read ? 0 : 1,
        });
      });
    } else {
      const groupIndexMap = new Map<string, NotificationGroup>();
      filteredNotifications.forEach((entry) => {
        const bucket = getTimeBucket(entry.createdAt);
        let groupSubject: string;
        if (entry.type === 'system') {
          groupSubject = `system:${entry.id}`;
        } else if (
          entry.type === 'follow' ||
          entry.type === 'follow_request' ||
          entry.type === 'follow_accepted'
        ) {
          groupSubject = entry.type;
        } else if (entry.entityId) {
          groupSubject = `${entry.type}:${entry.entityId}`;
        } else {
          groupSubject = `single:${entry.id}`;
        }

        const key = `${bucket}:${groupSubject}`;
        const existing = groupIndexMap.get(key);
        if (existing) {
          existing.items.push(entry);
          if (!entry.read) existing.unreadCount += 1;
        } else {
          const createdGroup: NotificationGroup = {
            key,
            type: entry.type,
            bucket,
            items: [entry],
            latest: entry,
            unreadCount: entry.read ? 0 : 1,
          };
          groupIndexMap.set(key, createdGroup);
          buckets[bucket].push(createdGroup);
        }
      });
    }

    const flattened: NotificationGroup[] = [];
    for (const bucketKey of bucketOrder) {
      flattened.push(...buckets[bucketKey]);
    }
    return flattened;
  }, [filteredNotifications, groupingMode]);

  const totalGroupsCount = allGroupsOrdered.length;
  const hasMoreGroups = totalGroupsCount > visibleGroupLimit;

  const visibleBucketedGroups = useMemo(() => {
    const sliced = allGroupsOrdered.slice(0, visibleGroupLimit);
    const bucketOrder: TimeBucketKey[] = ['today', 'yesterday', 'week', 'earlier'];
    const map: Record<TimeBucketKey, NotificationGroup[]> = {
      today: [],
      yesterday: [],
      week: [],
      earlier: [],
    };
    sliced.forEach((g) => map[g.bucket].push(g));
    return bucketOrder
      .map((bucketKey) => ({ bucketKey, groups: map[bucketKey] }))
      .filter((section) => section.groups.length > 0);
  }, [allGroupsOrdered, visibleGroupLimit]);

  const showPendingRequestsCard =
    incomingFollowRequests.length > 0 &&
    (primaryFilter === 'all' ||
      primaryFilter === 'unread' ||
      (primaryFilter === 'activity' &&
        (activitySubFilter === 'all' || activitySubFilter === 'follows')));

  const quietNow = isQuietHoursActive(localSettings.quietHours);

  const openSettings = (tab: NotificationSettingsTab) => {
    setSettingsInitialTab(tab);
    setSettingsModalOpen(true);
    setHeaderMenuOpen(false);
  };

  const toggleGroupingPreference = () => {
    const nextMode: GroupingMode = groupingMode === 'grouped' ? 'single' : 'grouped';
    setGroupingMode(nextMode);
    const nextLocal = {
      ...localSettings,
      showGroupingByDefault: nextMode === 'grouped',
    };
    setLocalSettings(nextLocal);
    saveLocalNotificationSettings(uid, nextLocal);
    setHeaderMenuOpen(false);
  };

  const toggleGroupExpanded = (groupKey: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  };

  const getNotificationTarget = useCallback(
    (entry: ActivityEntry): { path: string; label: string } | null => {
      if ((entry.type === 'comment' || entry.type === 'reply') && entry.entityId) {
        return {
          path: `/home?post=${encodeURIComponent(entry.entityId)}&openComments=1`,
          label: t.activity.openPostLabel,
        };
      }
      if ((entry.type === 'like' || entry.type === 'poll') && entry.entityId) {
        return {
          path: `/home?post=${encodeURIComponent(entry.entityId)}`,
          label: t.activity.openPostLabel,
        };
      }
      if (entry.type === 'clip_vote' && entry.entityId) {
        return {
          path: `/clips?id=${encodeURIComponent(entry.entityId)}`,
          label: t.activity.openClipLabel,
        };
      }
      if (entry.type === 'post_action' && entry.entityId) {
        if (entry.entityType === 'clip') {
          return {
            path: `/clips?id=${encodeURIComponent(entry.entityId)}`,
            label: t.activity.openClipLabel,
          };
        }
        return {
          path: `/home?post=${encodeURIComponent(entry.entityId)}`,
          label: t.activity.openPostLabel,
        };
      }
      if (
        (entry.type === 'follow' ||
          entry.type === 'follow_request' ||
          entry.type === 'follow_accepted') &&
        (entry.actorId || entry.entityId)
      ) {
        return {
          path: `/profile?uid=${encodeURIComponent(entry.actorId || entry.entityId || '')}`,
          label: t.activity.openProfileLabel,
        };
      }
      if (entry.type === 'system') {
        return {
          path: '/profile?tab=settings',
          label: t.activity.openSettingsLabel,
        };
      }
      return null;
    },
    [
      t.activity.openClipLabel,
      t.activity.openPostLabel,
      t.activity.openProfileLabel,
      t.activity.openSettingsLabel,
    ]
  );

  const handleNotificationClick = async (entry: ActivityEntry) => {
    if (!entry.read) {
      await markNotificationRead(entry.id);
    }
    const target = getNotificationTarget(entry);
    if (target) navigateToPath(target.path);
  };

  const handleGroupClick = async (group: NotificationGroup) => {
    const unreadIds = group.items.filter((i) => !i.read).map((i) => i.id);
    if (unreadIds.length > 0) {
      await Promise.all(unreadIds.map((id) => markNotificationRead(id)));
    }
    const target = getNotificationTarget(group.latest);
    if (target) navigateToPath(target.path);
  };

  const handleMarkGroupRead = async (group: NotificationGroup) => {
    const unreadIds = group.items.filter((i) => !i.read).map((i) => i.id);
    if (unreadIds.length === 0) return;
    await Promise.all(unreadIds.map((id) => markNotificationRead(id)));
    setOpenRowMenuKey(null);
  };

  const handleMarkGroupUnread = async (group: NotificationGroup) => {
    const targetIds = group.items.filter((i) => i.read).map((i) => i.id);
    if (targetIds.length === 0) return;
    await Promise.all(targetIds.map((id) => markNotificationUnread(id)));
    setOpenRowMenuKey(null);
  };

  const handleMuteType = async (type: NotificationType) => {
    setOpenRowMenuKey(null);
    const prefKey = getPrefKeyForType(type);
    if (!prefKey) return;
    const currentPrefs: NotificationCategoryPreferences = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      ...(userSettings?.notificationPreferences || {}),
    };
    try {
      await saveUserSettings({
        notificationPreferences: {
          ...currentPrefs,
          [prefKey]: false,
        },
      });
      showToast({
        variant: 'info',
        title: isPl ? 'Wyciszono ten typ powiadomień' : 'Muted this notification type',
        description: isPl
          ? 'Możesz go ponownie włączyć w ustawieniach powiadomień.'
          : 'You can re-enable it anytime in notification settings.',
      });
    } catch {
      showToast({
        variant: 'error',
        title: isPl ? 'Nie udało się zapisać ustawień' : 'Could not update preference',
      });
    }
  };

  const handleConfirmDeleteGroup = async () => {
    if (!confirmDeleteGroup) return;
    setDeletingIds(true);
    try {
      await Promise.all(confirmDeleteGroup.items.map((item) => deleteNotification(item.id)));
      showToast({
        variant: 'info',
        title: isPl
          ? confirmDeleteGroup.items.length > 1
            ? 'Usunięto powiadomienia'
            : 'Usunięto powiadomienie'
          : confirmDeleteGroup.items.length > 1
          ? 'Notifications deleted'
          : 'Notification deleted',
      });
      setConfirmDeleteGroup(null);
    } catch (err) {
      showToast({
        variant: 'error',
        title:
          err instanceof Error
            ? err.message
            : isPl
            ? 'Nie udało się usunąć powiadomienia.'
            : 'Failed to delete notification.',
      });
    } finally {
      setDeletingIds(false);
    }
  };

  const handleConfirmClearAll = async () => {
    setDeletingIds(true);
    try {
      await clearActivities();
      setConfirmClearAllOpen(false);
    } finally {
      setDeletingIds(false);
    }
  };

  const handleFollowRequestDecision = async (
    requesterId: string,
    requesterHandle: string,
    action: 'accept' | 'decline'
  ) => {
    setBusyFollowUid(requesterId);
    try {
      await respondFollowRequest(requesterId, requesterHandle, action);
    } finally {
      setBusyFollowUid(null);
    }
  };

  const handleQuickFollowToggle = async (targetUid: string, targetHandle?: string) => {
    setBusyQuickFollowUid(targetUid);
    try {
      await toggleFollow(targetUid, targetHandle);
    } finally {
      setBusyQuickFollowUid(null);
    }
  };

  const getBucketLabel = (key: TimeBucketKey): string => {
    switch (key) {
      case 'today':
        return t.activity.timeToday;
      case 'yesterday':
        return t.activity.timeYesterday;
      case 'week':
        return t.activity.timeThisWeek;
      case 'earlier':
      default:
        return t.activity.timeEarlier;
    }
  };

  const getGroupHeadline = (group: NotificationGroup): string => {
    const uniqueActors = Array.from(
      new Map(
        group.items
          .filter((item) => item.actorName || item.actorHandle)
          .map((item) => [
            item.actorId || item.actorHandle || item.id,
            item.actorName || `@${item.actorHandle}`,
          ])
      ).values()
    );

    const others = Math.max(uniqueActors.length - 1, 0);
    const first = uniqueActors[0] || '';
    const isClip = group.latest.entityType === 'clip' || group.type === 'clip_vote';

    if (uniqueActors.length <= 1) {
      return group.latest.title;
    }

    if (isPl) {
      if (group.type === 'like') {
        return others === 1
          ? `${first} i ${uniqueActors[1]} polubili Twój ${isClip ? 'film' : 'post'}`
          : `${first} i ${others} innych osób polubiło Twój ${isClip ? 'film' : 'post'}`;
      }
      if (group.type === 'comment') {
        return `${uniqueActors.length} osoby skomentowały ${
          isClip ? 'Twoją rolkę' : 'Twój post'
        }`;
      }
      if (group.type === 'reply') {
        return `${uniqueActors.length} osoby odpowiedziały w wątku`;
      }
      if (group.type === 'follow') {
        return `${uniqueActors.length} nowych osób zaczęło Cię obserwować`;
      }
      if (group.type === 'clip_vote') {
        return `${first} i ${others} innych osób zareagowało na Twoją rolkę`;
      }
    } else {
      if (group.type === 'like') {
        return others === 1
          ? `${first} and ${uniqueActors[1]} liked your ${isClip ? 'reel' : 'post'}`
          : `${first} and ${others} others liked your ${isClip ? 'reel' : 'post'}`;
      }
      if (group.type === 'comment') {
        return `${uniqueActors.length} people commented on your ${isClip ? 'reel' : 'post'}`;
      }
      if (group.type === 'follow') {
        return `${uniqueActors.length} new people started following you`;
      }
      if (group.type === 'clip_vote') {
        return `${first} and ${others} others reacted to your reel`;
      }
    }

    const actorSummary =
      uniqueActors.length === 2
        ? format(t.activity.groupActorsTwo, {
            first: uniqueActors[0],
            second: uniqueActors[1],
          })
        : format(t.activity.groupActorsMany, {
            first: uniqueActors[0],
            others,
          });
    return `${actorSummary} · ${t.activity.typeLabels[group.type]}`;
  };

  const primaryFilterItems: Array<{
    id: PrimaryFilter;
    label: string;
    count: number;
    badge?: string;
  }> = [
    {
      id: 'all',
      label: isPl ? 'Wszystkie' : 'All',
      count: filterCounts.all,
    },
    {
      id: 'unread',
      label: isPl ? 'Nieprzeczytane' : 'Unread',
      count: filterCounts.unread,
      badge: formatBadgeCount(filterCounts.unread),
    },
    {
      id: 'mentions',
      label: isPl ? 'Oznaczenia' : 'Mentions',
      count: filterCounts.mentions,
    },
    {
      id: 'activity',
      label: isPl ? 'Aktywność' : 'Activity',
      count: filterCounts.activity,
    },
  ];

  const subFilterItems: Array<{ id: ActivitySubFilter; label: string }> = isPl
    ? [
        { id: 'all', label: 'Wszystkie' },
        { id: 'interactions', label: 'Interakcje' },
        { id: 'comments', label: 'Komentarze' },
        { id: 'follows', label: 'Obserwujący' },
        { id: 'reels', label: 'Rolki' },
        { id: 'system', label: 'System' },
      ]
    : [
        { id: 'all', label: 'All' },
        { id: 'interactions', label: 'Interactions' },
        { id: 'comments', label: 'Comments' },
        { id: 'follows', label: 'Follows' },
        { id: 'reels', label: 'Reels' },
        { id: 'system', label: 'System' },
      ];

  const hasUnreadNotifications = deduplicatedActivities.some((item) => !item.read);
  const unreadNotifBadge = formatBadgeCount(unreadNotificationsCount);
  const unreadMsgBadge = formatBadgeCount(unreadMessagesCount);
  const effectiveError = error || activitiesError;

  return (
    <div
      className={
        sectionTab === 'messages' && activeChatConversationId
          ? 'space-y-0 lg:space-y-6'
          : 'space-y-5'
      }
    >
      {/* Top Header + Section Switcher */}
      <div
        className={`flex-col gap-3 ${
          sectionTab === 'messages' && activeChatConversationId
            ? 'hidden lg:flex'
            : 'flex'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--vs-ink)] truncate">
              {sectionTab === 'notifications'
                ? isPl
                  ? 'Powiadomienia'
                  : 'Notifications'
                : t.activity.tabMessages}
            </h1>
            {sectionTab === 'notifications' && unreadNotifBadge && (
              <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full bg-[var(--vs-accent)] text-white text-xs font-semibold font-mono-tabular">
                {unreadNotifBadge}
              </span>
            )}
          </div>

          {sectionTab === 'notifications' && (
            <div className="flex items-center gap-1.5 shrink-0">
              {hasUnreadNotifications && (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<CheckCheck className="w-3.5 h-3.5" />}
                  onClick={() => void markAllNotificationsRead()}
                  className="hidden sm:inline-flex"
                >
                  {isPl ? 'Oznacz wszystkie' : 'Mark all read'}
                </Button>
              )}

              {hasUnreadNotifications && (
                <IconButton
                  label={t.activity.markAllRead}
                  onClick={() => void markAllNotificationsRead()}
                  className="sm:hidden"
                >
                  <CheckCheck className="w-4 h-4" />
                </IconButton>
              )}

              <IconButton
                label={isPl ? 'Ustawienia powiadomień' : 'Notification settings'}
                onClick={() => openSettings('categories')}
              >
                <Settings className="w-4 h-4" />
              </IconButton>

              <div className="relative" ref={headerMenuRef}>
                <IconButton
                  label={isPl ? 'Więcej opcji' : 'More options'}
                  aria-expanded={headerMenuOpen}
                  onClick={() => setHeaderMenuOpen((v) => !v)}
                >
                  <MoreVertical className="w-4 h-4" />
                </IconButton>

                {headerMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-1.5 w-60 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] shadow-xl z-40 py-1.5 overflow-hidden"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        void refreshActivities();
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-sm text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-4 h-4 text-[var(--vs-ink-secondary)] ${
                          activitiesLoading ? 'animate-spin' : ''
                        }`}
                      />
                      <span>{t.common.refresh}</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={toggleGroupingPreference}
                      className="w-full px-3.5 py-2.5 text-left text-sm text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center justify-between gap-2.5 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Layers className="w-4 h-4 text-[var(--vs-ink-secondary)]" />
                        <span>
                          {groupingMode === 'grouped'
                            ? isPl
                              ? 'Pokaż pojedynczo'
                              : 'Show individually'
                            : isPl
                            ? 'Grupuj podobne'
                            : 'Group similar'}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openSettings('quiet')}
                      className="w-full px-3.5 py-2.5 text-left text-sm text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center justify-between gap-2.5 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Moon className="w-4 h-4 text-[var(--vs-ink-secondary)]" />
                        <span>{isPl ? 'Tryb ciszy' : 'Quiet hours'}</span>
                      </span>
                      {quietNow && (
                        <span className="text-[11px] font-medium text-[#6EE7B7]">
                          {isPl ? 'Aktywny' : 'On'}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openSettings('categories')}
                      className="w-full px-3.5 py-2.5 text-left text-sm text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Bell className="w-4 h-4 text-[var(--vs-ink-secondary)]" />
                      <span>
                        {isPl ? 'Ustawienia PUSH' : 'Push settings'}
                      </span>
                    </button>

                    {activities.length > 0 && (
                      <>
                        <div className="my-1 border-t border-[var(--vs-border)]" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setHeaderMenuOpen(false);
                            setConfirmClearAllOpen(true);
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-sm text-rose-500 hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>
                            {isPl ? 'Wyczyść wszystkie' : 'Clear all'}
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Section switcher (Powiadomienia vs Wiadomości) */}
        <div className="flex items-center justify-between gap-3">
          <SegmentedControl<ActivitySectionTab>
            ariaLabel={t.activity.tabAria}
            value={sectionTab}
            onChange={setSectionTab}
            options={[
              {
                value: 'notifications',
                label: unreadNotifBadge
                  ? `${t.activity.tabNotifications} (${unreadNotifBadge})`
                  : t.activity.tabNotifications,
                icon: <Bell className="w-3.5 h-3.5" />,
              },
              {
                value: 'messages',
                label: unreadMsgBadge
                  ? `${t.activity.tabMessages} (${unreadMsgBadge})`
                  : t.activity.tabMessages,
                icon: <MessageSquare className="w-3.5 h-3.5" />,
              },
            ]}
          />
        </div>
      </div>

      {/* Notifications Tab */}
      {sectionTab === 'notifications' && (
        <div className="space-y-4">
          {/* Offline Banner */}
          {!isOnline && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-200 min-w-0">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {isPl
                    ? 'Brak połączenia z internetem. Wyświetlane są zapisane powiadomienia.'
                    : 'You are offline. Showing previously synced notifications.'}
                </span>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void refreshActivities()}
              >
                {isPl ? 'Ponów' : 'Retry'}
              </Button>
            </div>
          )}

          {/* Active Quiet Hours Banner */}
          {quietNow && (
            <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-[var(--vs-ink-secondary)] min-w-0">
                <Moon className="w-4 h-4 text-[var(--vs-accent-ink)] shrink-0" />
                <span className="truncate">
                  {isPl
                    ? `Tryb ciszy jest aktywny do ${localSettings.quietHours.endTime}. Powiadomienia zapisują się na liście bez alertów.`
                    : `Quiet hours active until ${localSettings.quietHours.endTime}. Notifications are saved quietly.`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openSettings('quiet')}
                className="text-xs font-semibold text-[var(--vs-accent-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPl ? 'Zmień' : 'Edit'}
              </button>
            </div>
          )}

          {/* Instant Filter Tabs */}
          <div className="space-y-2.5">
            <div
              role="tablist"
              aria-label={t.activity.filterAria}
              className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
            >
              {primaryFilterItems.map((item) => {
                const active = primaryFilter === item.id;
                const displayCount =
                  item.badge || (item.id === 'all' && item.count > 0 ? formatBadgeCount(item.count) : '');
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPrimaryFilter(item.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--vs-accent)] text-white border-[var(--vs-accent)] shadow-sm shadow-[var(--vs-accent)]/20'
                        : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)] hover:border-[var(--vs-border-strong)]'
                    }`}
                  >
                    {item.id === 'mentions' && <AtSign className="w-3.5 h-3.5" />}
                    <span>{item.label}</span>
                    {displayCount && (
                      <span
                        className={`font-mono-tabular text-[11px] ${
                          active ? 'text-white/90' : 'text-[var(--vs-ink-muted)]'
                        }`}
                      >
                        {displayCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {primaryFilter === 'activity' && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {subFilterItems.map((sub) => {
                  const active = activitySubFilter === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActivitySubFilter(sub.id)}
                      className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--vs-surface)] text-[var(--vs-ink)] border border-[var(--vs-border-strong)]'
                          : 'text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)]'
                      }`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mentions disabled hint */}
          {primaryFilter === 'mentions' && localSettings.mentionPolicy === 'nobody' && (
            <Card padding="md" className="flex items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-[var(--vs-ink-secondary)]">
                {isPl
                  ? 'Powiadomienia o oznaczeniach są obecnie wyłączone w ustawieniach prywatności.'
                  : 'Mention notifications are currently turned off in privacy settings.'}
              </p>
              <Button size="sm" variant="secondary" onClick={() => openSettings('privacy')}>
                {isPl ? 'Zmień' : 'Edit'}
              </Button>
            </Card>
          )}

          {/* Pending Follow Requests */}
          {showPendingRequestsCard && (
            <Card padding="none" className="overflow-hidden">
              <div className="px-4 py-3.5 sm:px-5 border-b border-[var(--vs-border)] flex items-center justify-between gap-3 bg-[#5B37EB]/[0.05] dark:bg-[#6D4AFF]/[0.09]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#5B37EB]/12 dark:bg-[#6D4AFF]/20 text-[#5B37EB] dark:text-[#B8A9FF] flex items-center justify-center shrink-0">
                    <UserPlus className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-sm font-semibold text-[var(--vs-ink)] truncate">
                      {t.activity.followRequestsSectionTitle} ·{' '}
                      <span className="font-mono-tabular">
                        {incomingFollowRequests.length}
                      </span>
                    </h2>
                    <p className="text-xs text-[var(--vs-ink-secondary)] truncate">
                      {t.activity.followRequestsSectionDesc}
                    </p>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-[var(--vs-border)]">
                {incomingFollowRequests.map((req) => {
                  const requester = req.requesterProfile;
                  const displayName =
                    requester?.displayName || t.profile.defaultCreatorName;
                  const handle = requester?.handle || req.requesterId.slice(0, 8);
                  const isBusy = busyFollowUid === req.requesterId;

                  return (
                    <div
                      key={req.id}
                      className="px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          navigateToPath(
                            `/profile?uid=${encodeURIComponent(req.requesterId)}`
                          )
                        }
                        className="flex items-center gap-3 min-w-0 text-left hover:opacity-85 cursor-pointer"
                      >
                        <Avatar
                          name={displayName}
                          src={requester?.avatarUrl}
                          preset={requester?.avatarPreset}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
                            {displayName}
                          </p>
                          <p className="text-xs text-[var(--vs-ink-muted)] truncate">
                            @{handle} · {t.activity.followRequestPendingNote}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          isLoading={isBusy}
                          leftIcon={<Check className="w-3.5 h-3.5" />}
                          onClick={() =>
                            void handleFollowRequestDecision(
                              req.requesterId,
                              handle,
                              'accept'
                            )
                          }
                        >
                          {t.profile.acceptRequestBtn}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isBusy}
                          leftIcon={<X className="w-3.5 h-3.5" />}
                          onClick={() =>
                            void handleFollowRequestDecision(
                              req.requesterId,
                              handle,
                              'decline'
                            )
                          }
                        >
                          {t.profile.declineRequestBtn}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Main Notification List States */}
          {isLoading || activitiesLoading ? (
            <div className="space-y-3" aria-label={t.activity.loadingLabel}>
              <VibeCardSkeleton />
              <VibeCardSkeleton />
            </div>
          ) : effectiveError ? (
            <ErrorState
              message={effectiveError}
              onRetry={() => void refreshActivities()}
              isRetrying={activitiesLoading}
            />
          ) : filteredNotifications.length === 0 ? (
            deduplicatedActivities.length === 0 && !showPendingRequestsCard ? (
              <EmptyState
                icon={<Bell className="w-6 h-6" />}
                title={t.activity.emptyTitle}
                description={t.activity.emptyDesc}
                actionLabel={t.activity.emptyCta}
                onAction={() => navigate('create')}
              />
            ) : primaryFilter === 'unread' && !showPendingRequestsCard ? (
              <EmptyState
                icon={<CheckCheck className="w-6 h-6" />}
                title={t.activity.emptyUnreadTitle}
                description={t.activity.emptyUnreadDesc}
                actionLabel={t.activity.emptyFilterCta}
                onAction={() => setPrimaryFilter('all')}
              />
            ) : primaryFilter === 'mentions' ? (
              <EmptyState
                icon={<AtSign className="w-6 h-6" />}
                title={isPl ? 'Brak oznaczeń' : 'No mentions yet'}
                description={
                  isPl
                    ? 'Gdy ktoś wspomni Cię w komentarzu lub opisie przez @nick, zobaczysz to tutaj.'
                    : 'When someone mentions you with @handle, it will appear here.'
                }
                actionLabel={t.activity.emptyFilterCta}
                onAction={() => setPrimaryFilter('all')}
              />
            ) : !showPendingRequestsCard ? (
              <EmptyState
                icon={<Sparkles className="w-6 h-6" />}
                title={t.activity.emptyFilterTitle}
                description={t.activity.emptyFilterDesc}
                actionLabel={t.activity.emptyFilterCta}
                onAction={() => {
                  setPrimaryFilter('all');
                  setActivitySubFilter('all');
                }}
              />
            ) : null
          ) : (
            <div className="space-y-5">
              {visibleBucketedGroups.map(({ bucketKey, groups }) => (
                <section key={bucketKey} className="space-y-2">
                  <h3 className="text-xs font-semibold text-[var(--vs-ink-muted)] px-1">
                    {getBucketLabel(bucketKey)}
                  </h3>

                  <Card padding="none" className="divide-y divide-[var(--vs-border)] overflow-visible">
                    {groups.map((group) => {
                      const isMulti = group.items.length > 1;
                      const isExpanded = expandedGroups.has(group.key);
                      const entry = group.latest;
                      const target = getNotificationTarget(entry);
                      const hasUnread = group.unreadCount > 0;
                      const hasRead = group.items.some((i) => i.read);
                      const hasActorIdentity = Boolean(entry.actorName || entry.actorHandle);
                      const thumb = entry.entityId ? mediaThumbById.get(entry.entityId) : undefined;
                      const isMenuOpen = openRowMenuKey === group.key;
                      const canQuickFollow =
                        !isMulti &&
                        (entry.type === 'follow' || entry.type === 'follow_accepted') &&
                        Boolean(entry.actorId) &&
                        entry.actorId !== uid;
                      const isFollowingActor = entry.actorId
                        ? followingIds.has(entry.actorId)
                        : false;
                      const canQuickReply =
                        (entry.type === 'comment' || entry.type === 'reply') &&
                        Boolean(entry.entityId);
                      const mutePrefKey = getPrefKeyForType(group.type);

                      return (
                        <div
                          key={group.key}
                          className={`transition-colors ${
                            hasUnread ? 'bg-[var(--vs-accent-soft)]/45' : ''
                          }`}
                        >
                          <div className="p-3.5 sm:p-4 flex items-start gap-3">
                            {/* Avatar + Type badge + Unread dot */}
                            <button
                              type="button"
                              onClick={() => {
                                if (entry.actorId && entry.actorId !== uid) {
                                  navigateToPath(
                                    `/profile?uid=${encodeURIComponent(entry.actorId)}`
                                  );
                                } else {
                                  void handleGroupClick(group);
                                }
                              }}
                              className="relative shrink-0 mt-0.5 cursor-pointer"
                              aria-label={entry.actorName || t.activity.tabNotifications}
                            >
                              {hasActorIdentity ? (
                                <div className="relative">
                                  <Avatar
                                    name={
                                      entry.actorName ||
                                      entry.actorHandle ||
                                      t.profile.defaultCreatorName
                                    }
                                    src={entry.actorAvatarUrl}
                                    preset={entry.actorAvatarPreset}
                                    size="sm"
                                  />
                                  <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[var(--vs-surface)] border border-[var(--vs-border)] flex items-center justify-center shadow-sm">
                                    {getNotificationIcon(entry)}
                                  </span>
                                </div>
                              ) : (
                                <div className="w-9 h-9 rounded-full bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex items-center justify-center">
                                  {getNotificationIcon(entry)}
                                </div>
                              )}

                              {hasUnread && (
                                <span
                                  aria-label={t.activity.unreadBadge}
                                  className="absolute -top-0.5 -left-0.5 w-2.5 h-2.5 rounded-full bg-[var(--vs-accent)] dark:bg-[#6EE7B7] ring-2 ring-[var(--vs-surface)]"
                                />
                              )}
                            </button>

                            {/* Main Content */}
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <button
                                type="button"
                                onClick={() => void handleGroupClick(group)}
                                className={`text-left w-full space-y-0.5 ${
                                  target ? 'cursor-pointer group/row' : 'cursor-default'
                                }`}
                              >
                                <p
                                  className={`text-sm font-semibold text-[var(--vs-ink)] leading-snug break-words ${
                                    target
                                      ? 'group-hover/row:text-[var(--vs-accent-ink)] transition-colors'
                                      : ''
                                  }`}
                                >
                                  {isMulti ? getGroupHeadline(group) : entry.title}
                                </p>

                                {!isMulti && entry.description && (
                                  <p className="text-xs sm:text-sm text-[var(--vs-ink-secondary)] leading-snug break-words">
                                    {entry.actorHandle &&
                                    !entry.description.includes(`@${entry.actorHandle}`)
                                      ? `@${entry.actorHandle} · ${entry.description}`
                                      : entry.description}
                                  </p>
                                )}

                                {entry.previewText && (
                                  <p className="text-xs text-[var(--vs-ink-secondary)] line-clamp-2 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] px-3 py-1.5 mt-1 break-words">
                                    {entry.previewText}
                                  </p>
                                )}
                              </button>

                              {/* Inline metadata & quick actions */}
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs pt-0.5">
                                <span
                                  title={formatShortDateTime(entry.createdAt, language)}
                                  className="font-mono-tabular text-[var(--vs-ink-muted)] whitespace-nowrap"
                                >
                                  {formatRelativeTime(entry.createdAt, language)}
                                </span>

                                <span aria-hidden="true" className="text-[var(--vs-ink-muted)]">
                                  ·
                                </span>

                                <span className="text-[var(--vs-ink-muted)]">
                                  {t.activity.typeLabels[group.type]}
                                </span>

                                {canQuickReply && entry.entityId && (
                                  <>
                                    <span aria-hidden="true" className="text-[var(--vs-ink-muted)]">
                                      ·
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => void handleGroupClick(group)}
                                      className="inline-flex items-center gap-1 font-semibold text-[var(--vs-accent-ink)] hover:underline whitespace-nowrap cursor-pointer"
                                    >
                                      <CornerDownRight className="w-3 h-3" />
                                      <span>{isPl ? 'Odpowiedz' : 'Reply'}</span>
                                    </button>
                                  </>
                                )}

                                {!canQuickReply && target && (
                                  <>
                                    <span aria-hidden="true" className="text-[var(--vs-ink-muted)]">
                                      ·
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => void handleGroupClick(group)}
                                      className="inline-flex items-center gap-0.5 font-semibold text-[var(--vs-accent-ink)] hover:underline whitespace-nowrap cursor-pointer"
                                    >
                                      <span>{isPl ? 'Otwórz' : 'Open'}</span>
                                      <ArrowUpRight className="w-3 h-3" />
                                    </button>
                                  </>
                                )}

                                {isMulti && (
                                  <>
                                    <span aria-hidden="true" className="text-[var(--vs-ink-muted)]">
                                      ·
                                    </span>
                                    <button
                                      type="button"
                                      aria-expanded={isExpanded}
                                      onClick={() => toggleGroupExpanded(group.key)}
                                      className="inline-flex items-center gap-1 font-medium text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] whitespace-nowrap cursor-pointer"
                                    >
                                      <span>
                                        {isExpanded
                                          ? t.activity.collapseGroupAria
                                          : format(t.activity.groupSummaryCount, {
                                              count: group.items.length,
                                            })}
                                      </span>
                                      {isExpanded ? (
                                        <ChevronUp className="w-3.5 h-3.5" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </>
                                )}
                              </div>

                              {/* Expanded group items */}
                              {isMulti && isExpanded && (
                                <div className="mt-2 pt-2 border-t border-[var(--vs-border)] space-y-2">
                                  {group.items.map((sub) => (
                                    <div
                                      key={sub.id}
                                      className="flex items-center justify-between gap-2.5 py-1"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => void handleNotificationClick(sub)}
                                        className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85 cursor-pointer"
                                      >
                                        <Avatar
                                          name={
                                            sub.actorName ||
                                            sub.actorHandle ||
                                            t.profile.defaultCreatorName
                                          }
                                          src={sub.actorAvatarUrl}
                                          preset={sub.actorAvatarPreset}
                                          size="sm"
                                          className="!w-7 !h-7 !text-[10px]"
                                        />
                                        <div className="min-w-0">
                                          <p className="text-xs font-medium text-[var(--vs-ink)] truncate">
                                            {sub.title}
                                          </p>
                                          <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                                            {sub.previewText || sub.description}
                                          </p>
                                        </div>
                                      </button>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        {!sub.read && (
                                          <button
                                            type="button"
                                            aria-label={t.activity.markReadAria}
                                            onClick={() => void markNotificationRead(sub.id)}
                                            className="p-1 rounded-lg text-[var(--vs-accent-ink)] hover:bg-[var(--vs-accent-soft)] cursor-pointer"
                                          >
                                            <Check className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                        <span className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)] whitespace-nowrap">
                                          {formatRelativeTime(sub.createdAt, language)}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Right Side: Quick Follow, Real Thumbnail & Context Menu */}
                            <div className="flex items-center gap-2 shrink-0" data-notif-row-menu>
                              {canQuickFollow && entry.actorId && (
                                <Button
                                  size="sm"
                                  variant={isFollowingActor ? 'secondary' : 'primary'}
                                  isLoading={busyQuickFollowUid === entry.actorId}
                                  onClick={() =>
                                    void handleQuickFollowToggle(entry.actorId!, entry.actorHandle)
                                  }
                                  className="!px-2.5 !min-h-[32px] text-xs"
                                >
                                  {isFollowingActor
                                    ? isPl
                                      ? 'Obserwujesz'
                                      : 'Following'
                                    : isPl
                                    ? 'Obserwuj'
                                    : 'Follow'}
                                </Button>
                              )}

                              {thumb && !canQuickFollow && (
                                <button
                                  type="button"
                                  onClick={() => void handleGroupClick(group)}
                                  className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-xl overflow-hidden border border-[var(--vs-border)] shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                                  aria-label={target?.label || (isPl ? 'Podgląd' : 'Preview')}
                                >
                                  <img
                                    src={thumb.url}
                                    alt=""
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                  />
                                  {thumb.isVideo && (
                                    <span className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded bg-black/70 text-white flex items-center justify-center">
                                      <Film className="w-2.5 h-2.5" />
                                    </span>
                                  )}
                                </button>
                              )}

                              <div className="relative">
                                <button
                                  type="button"
                                  aria-label={isPl ? 'Opcje powiadomienia' : 'Notification options'}
                                  aria-expanded={isMenuOpen}
                                  onClick={() =>
                                    setOpenRowMenuKey((prev) =>
                                      prev === group.key ? null : group.key
                                    )
                                  }
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer"
                                >
                                  <MoreVertical className="w-4 h-4" />
                                </button>

                                {isMenuOpen && (
                                  <div
                                    role="menu"
                                    className="absolute right-0 top-full mt-1 w-56 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] shadow-xl z-40 py-1.5 overflow-hidden"
                                  >
                                    {hasUnread ? (
                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => void handleMarkGroupRead(group)}
                                        className="w-full px-3.5 py-2 text-left text-xs sm:text-sm text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
                                      >
                                        <Check className="w-4 h-4 text-[var(--vs-ink-secondary)]" />
                                        <span>
                                          {isPl
                                            ? 'Oznacz jako przeczytane'
                                            : 'Mark as read'}
                                        </span>
                                      </button>
                                    ) : hasRead ? (
                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => void handleMarkGroupUnread(group)}
                                        className="w-full px-3.5 py-2 text-left text-xs sm:text-sm text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
                                      >
                                        <Mail className="w-4 h-4 text-[var(--vs-ink-secondary)]" />
                                        <span>
                                          {isPl
                                            ? 'Oznacz jako nieprzeczytane'
                                            : 'Mark as unread'}
                                        </span>
                                      </button>
                                    ) : null}

                                    {target && (
                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => {
                                          setOpenRowMenuKey(null);
                                          void handleGroupClick(group);
                                        }}
                                        className="w-full px-3.5 py-2 text-left text-xs sm:text-sm text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
                                      >
                                        <ExternalLink className="w-4 h-4 text-[var(--vs-ink-secondary)]" />
                                        <span>{isPl ? 'Otwórz treść' : 'Open'}</span>
                                      </button>
                                    )}

                                    {entry.actorId && entry.actorId !== uid && (
                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => {
                                          setOpenRowMenuKey(null);
                                          navigateToPath(
                                            `/profile?uid=${encodeURIComponent(entry.actorId!)}`
                                          );
                                        }}
                                        className="w-full px-3.5 py-2 text-left text-xs sm:text-sm text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
                                      >
                                        <User className="w-4 h-4 text-[var(--vs-ink-secondary)]" />
                                        <span>{isPl ? 'Otwórz profil' : 'Open profile'}</span>
                                      </button>
                                    )}

                                    {mutePrefKey && (
                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => void handleMuteType(group.type)}
                                        className="w-full px-3.5 py-2 text-left text-xs sm:text-sm text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
                                      >
                                        <BellOff className="w-4 h-4 text-[var(--vs-ink-secondary)]" />
                                        <span>{isPl ? 'Wycisz ten typ' : 'Mute this type'}</span>
                                      </button>
                                    )}

                                    <div className="my-1 border-t border-[var(--vs-border)]" />

                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setOpenRowMenuKey(null);
                                        setConfirmDeleteGroup(group);
                                      }}
                                      className="w-full px-3.5 py-2 text-left text-xs sm:text-sm text-rose-500 hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                      <span>{isPl ? 'Usuń' : 'Delete'}</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </Card>
                </section>
              ))}

              {/* Progressive Pagination */}
              {hasMoreGroups && (
                <div className="flex justify-center pt-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setVisibleGroupLimit((prev) => prev + PAGE_SIZE)}
                  >
                    {isPl
                      ? `Załaduj starsze powiadomienia (${totalGroupsCount - visibleGroupLimit})`
                      : `Load older notifications (${totalGroupsCount - visibleGroupLimit})`}
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Privacy Assurance */}
          <div className="flex items-start gap-2 pt-1 text-xs text-[var(--vs-ink-muted)]">
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#0F766E] dark:text-[#6EE7B7] mt-0.5" />
            <span>{t.activity.privacyNotice}</span>
          </div>
        </div>
      )}

      {/* Private 1:1 Direct Messages Tab */}
      {sectionTab === 'messages' && <MessagesView embeddedInActivity />}

      {/* Dedicated Notification Settings Modal */}
      <NotificationSettingsModal
        isOpen={settingsModalOpen}
        initialTab={settingsInitialTab}
        onClose={() => setSettingsModalOpen(false)}
        onLocalSettingsChange={setLocalSettings}
      />

      {/* Confirm Delete Single / Group Notification */}
      <Modal
        isOpen={Boolean(confirmDeleteGroup)}
        onClose={() => {
          if (!deletingIds) setConfirmDeleteGroup(null);
        }}
        title={
          confirmDeleteGroup && confirmDeleteGroup.items.length > 1
            ? isPl
              ? 'Usunąć te powiadomienia?'
              : 'Delete these notifications?'
            : isPl
            ? 'Usunąć powiadomienie?'
            : 'Delete notification?'
        }
        description={
          isPl
            ? 'Ta operacja trwale usuwa wybrane powiadomienie z Twojej listy.'
            : 'This permanently removes the selected notification from your list.'
        }
        compact
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="ghost"
              disabled={deletingIds}
              onClick={() => setConfirmDeleteGroup(null)}
            >
              {isPl ? 'Anuluj' : 'Cancel'}
            </Button>
            <Button
              variant="danger"
              isLoading={deletingIds}
              leftIcon={<Trash2 className="w-4 h-4" />}
              onClick={() => void handleConfirmDeleteGroup()}
            >
              {isPl ? 'Usuń' : 'Delete'}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[var(--vs-ink-secondary)]">
          {confirmDeleteGroup?.latest.title}
        </p>
      </Modal>

      {/* Confirm Clear All Notifications */}
      <Modal
        isOpen={confirmClearAllOpen}
        onClose={() => {
          if (!deletingIds) setConfirmClearAllOpen(false);
        }}
        title={isPl ? 'Wyczyścić wszystkie powiadomienia?' : 'Clear all notifications?'}
        description={
          isPl
            ? 'Wszystkie zapisane powiadomienia zostaną trwale usunięte. Operacji nie można cofnąć.'
            : 'All saved notifications will be permanently removed. This cannot be undone.'
        }
        compact
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="ghost"
              disabled={deletingIds}
              onClick={() => setConfirmClearAllOpen(false)}
            >
              {isPl ? 'Anuluj' : 'Cancel'}
            </Button>
            <Button
              variant="danger"
              isLoading={deletingIds}
              leftIcon={<Trash2 className="w-4 h-4" />}
              onClick={() => void handleConfirmClearAll()}
            >
              {isPl ? 'Wyczyść wszystkie' : 'Clear all'}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[var(--vs-ink-secondary)]">
          {isPl
            ? `Liczba powiadomień do usunięcia: ${activities.length}.`
            : `Notifications to remove: ${activities.length}.`}
        </p>
      </Modal>
    </div>
  );
}
