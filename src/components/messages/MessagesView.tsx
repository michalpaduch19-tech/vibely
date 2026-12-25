import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Forward, MailCheck } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useToast } from '../../context/ToastContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { isAccountVerified } from '../../services/firebase/authService';
import {
  ChatPresenceRecord,
  ChatThemeId,
  ConversationRecord,
  DirectMessageKind,
  DirectMessageRecord,
  MessageReplyMeta,
  UserProfile,
} from '../../types/vibe';
import {
  ChatLocalPrefs,
  loadChatLocalPrefs,
  pushSearchHistory,
  saveChatLocalPrefs,
  toggleIdInList,
} from '../../utils/chatLocalPrefs';
import { getConversationDisplayName } from '../../utils/chatThemes';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ErrorState } from '../ui/FeedbackStates';
import { Modal } from '../ui/Modal';
import { ReportModal } from '../vibe/ReportModal';
import { ChatSettingsModal } from './ChatSettingsModal';
import { ChatThemePicker } from './ChatThemePicker';
import { MessagesInbox } from './MessagesInbox';
import { MessageThread } from './MessageThread';
import { NewMessageModal } from './NewMessageModal';

function formatMessagingError(
  err: unknown,
  fallback: string,
  errorsDict: {
    messagingRequiresVerifiedEmail: string;
    messagingDisabledByUser: string;
    messagingBlockedOrUnavailable: string;
    messagingSendError: string;
  }
): string {
  if (!(err instanceof Error) || !err.message) return fallback;
  let raw = err.message.trim();
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const parsed = JSON.parse(raw) as {
        error?: string;
        authInfo?: { emailVerified?: boolean | null };
      };
      if (parsed?.authInfo?.emailVerified === false) {
        return errorsDict.messagingRequiresVerifiedEmail;
      }
      if (typeof parsed?.error === 'string' && parsed.error.trim()) {
        raw = parsed.error.trim();
      }
    } catch {
      // Preserve raw error if JSON parse fails
    }
  }
  const lower = raw.toLowerCase();
  if (
    lower.includes('permission-denied') ||
    lower.includes('missing or insufficient permissions')
  ) {
    return errorsDict.messagingBlockedOrUnavailable;
  }
  if (lower.includes('failed-precondition') || lower.includes('requires an index')) {
    return fallback;
  }
  return raw;
}

export function MessagesView({
  embeddedInActivity = false,
}: {
  embeddedInActivity?: boolean;
} = {}) {
  const { currentSearch } = useRouter();
  const { language, t, format } = useLanguage();
  const isPl = language === 'pl';
  const errorsRef = useRef(t.errors);
  errorsRef.current = t.errors;
  const { showToast } = useToast();
  const {
    unreadMessagesCount,
    unreadByConversation,
    firebaseUser,
    userSettings,
    followingIds,
    pendingFollowIds,
    hiddenAuthorIds,
    blockUser,
    toggleFollow,
    fetchConversations,
    subscribeConversations,
    startConversation,
    subscribeMessages,
    sendMessage,
    deleteMessage,
    togglePinConversation,
    deleteConversationForUser,
    renameConversation,
    updateConversationTheme,
    toggleMessageReaction,
    fetchMessagingConnections,
    markMessagesRead,
    markConversationAllRead,
    markAllMessagesRead,
    setActiveChatConversationId,
    setTypingConversation,
    subscribePartnerPresence,
    pushWebConfigured,
    pushWebSupported,
    pushPermissionState,
    pushTokenRegistered,
    enableWebPushNotifications,
    discoverCreators,
    resendVerification,
    refreshEmailVerification,
  } = useWorkspace();

  const searchParams = useMemo(() => new URLSearchParams(currentSearch), [currentSearch]);
  const chatWithParam = searchParams.get('chatWith')?.trim() || null;
  const accountVerified = isAccountVerified(firebaseUser);

  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [convsLoading, setConvsLoading] = useState(false);
  const [convsError, setConvsError] = useState<string | null>(null);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);

  const [messages, setMessages] = useState<DirectMessageRecord[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const [activeFriends, setActiveFriends] = useState<UserProfile[]>([]);
  const [presenceMap, setPresenceMap] = useState<Record<string, ChatPresenceRecord | null>>({});
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());

  const [searchQuery, setSearchQuery] = useState('');
  const [creatorResults, setCreatorResults] = useState<UserProfile[]>([]);
  const [creatorSearching, setCreatorSearching] = useState(false);
  const [openingPartnerUid, setOpeningPartnerUid] = useState<string | null>(null);

  const [newMessageModalOpen, setNewMessageModalOpen] = useState(false);
  const [chatSettingsModalOpen, setChatSettingsModalOpen] = useState(false);
  const [chatThemeModalOpen, setChatThemeModalOpen] = useState(false);
  const [savingChatTheme, setSavingChatTheme] = useState(false);
  const [enablingPush, setEnablingPush] = useState(false);
  const [markingAllRead, setMarkingAllRead] = useState(false);

  const [convPendingRename, setConvPendingRename] = useState<ConversationRecord | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [renamingConv, setRenamingConv] = useState(false);

  const [convPendingDelete, setConvPendingDelete] = useState<ConversationRecord | null>(null);
  const [deletingConv, setDeletingConv] = useState(false);
  const [messagePendingDelete, setMessagePendingDelete] =
    useState<DirectMessageRecord | null>(null);
  const [deletingMsg, setDeletingMsg] = useState(false);
  const [confirmBlockPartnerOpen, setConfirmBlockPartnerOpen] = useState(false);
  const [blockingPartner, setBlockingPartner] = useState(false);
  const [followPartnerBusyUid, setFollowPartnerBusyUid] = useState<string | null>(null);

  const [reportTarget, setReportTarget] = useState<{
    targetType: 'user';
    targetId: string;
    targetLabel?: string;
    targetAuthorId?: string;
    targetAuthorHandle?: string;
    targetAuthorName?: string;
    targetSnippet?: string;
  } | null>(null);

  const activeConvIdRef = useRef<string | null>(null);
  activeConvIdRef.current = activeConvId;
  const openedConvFallbackRef = useRef<ConversationRecord | null>(null);
  const markedReadIdsRef = useRef<Set<string>>(new Set());
  const firestoreReadSyncedConvRef = useRef<Set<string>>(new Set());

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [chatPrefs, setChatPrefs] = useState<ChatLocalPrefs>(() =>
    loadChatLocalPrefs(firebaseUser?.uid || '')
  );
  const [messagePendingForward, setMessagePendingForward] =
    useState<DirectMessageRecord | null>(null);
  const [forwardingBusyUid, setForwardingBusyUid] = useState<string | null>(null);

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

  useEffect(() => {
    markedReadIdsRef.current.clear();
    firestoreReadSyncedConvRef.current.clear();
    setChatPrefs(loadChatLocalPrefs(firebaseUser?.uid || ''));
  }, [firebaseUser?.uid]);

  const updateChatPrefs = useCallback(
    (updater: (prev: ChatLocalPrefs) => ChatLocalPrefs) => {
      const uid = firebaseUser?.uid || '';
      setChatPrefs((prev) => {
        const next = updater(prev);
        if (uid) saveChatLocalPrefs(uid, next);
        return next;
      });
    },
    [firebaseUser?.uid]
  );

  const mutedConvIdsSet = useMemo(() => new Set(chatPrefs.mutedConvIds), [chatPrefs.mutedConvIds]);
  const archivedConvIdsSet = useMemo(
    () => new Set(chatPrefs.archivedConvIds),
    [chatPrefs.archivedConvIds]
  );
  const starredConvIdsSet = useMemo(
    () => new Set(chatPrefs.starredConvIds),
    [chatPrefs.starredConvIds]
  );
  const manualUnreadConvIdsSet = useMemo(
    () => new Set(chatPrefs.manualUnreadConvIds),
    [chatPrefs.manualUnreadConvIds]
  );
  const acceptedRequestIdsSet = useMemo(
    () => new Set(chatPrefs.acceptedRequestConvIds),
    [chatPrefs.acceptedRequestConvIds]
  );
  const requestConvIdsSet = useMemo(() => {
    const set = new Set<string>();
    conversations.forEach((c) => {
      if (!followingIds.has(c.partnerId) && !acceptedRequestIdsSet.has(c.id)) {
        set.add(c.id);
      }
    });
    return set;
  }, [acceptedRequestIdsSet, conversations, followingIds]);

  const activeConversation = useMemo(() => {
    const conv = conversations.find((c) => c.id === activeConvId) ?? null;
    if (conv && hiddenAuthorIds.has(conv.partnerId)) return null;
    return conv;
  }, [activeConvId, conversations, hiddenAuthorIds]);

  const activePartnerUid = activeConversation?.partnerId;

  // Sync active conversation state with WorkspaceContext (for toast suppression & mobile bottom bar visibility)
  useEffect(() => {
    const currentId = activeConvId;
    const currentPartner = activePartnerUid;
    setActiveChatConversationId(currentId, currentPartner ?? null);
    return () => {
      if (currentId && !requestConvIdsSet.has(currentId)) {
        firestoreReadSyncedConvRef.current.delete(currentId);
        void markConversationAllRead(currentId, currentPartner);
      }
      setActiveChatConversationId(null, null);
      setTypingConversation(null);
    };
  }, [
    activeConvId,
    activePartnerUid,
    markConversationAllRead,
    requestConvIdsSet,
    setActiveChatConversationId,
    setTypingConversation,
  ]);

  useEffect(() => {
    setTypingConversation(null);
  }, [activeConvId, setTypingConversation]);

  const loadConversationsList = useCallback(async () => {
    if (!accountVerified) {
      setConversations([]);
      return;
    }
    setConvsLoading(true);
    setConvsError(null);
    try {
      const list = await fetchConversations();
      const visible = list.filter((conv) => !hiddenAuthorIds.has(conv.partnerId));
      const fallbackConv = openedConvFallbackRef.current;
      const merged =
        fallbackConv &&
        !hiddenAuthorIds.has(fallbackConv.partnerId) &&
        !visible.some((c) => c.id === fallbackConv.id)
          ? [fallbackConv, ...visible]
          : visible;
      if (fallbackConv && visible.some((c) => c.id === fallbackConv.id)) {
        openedConvFallbackRef.current = null;
      }
      setConversations(merged);
      if (
        !chatWithParam &&
        merged.length > 0 &&
        !activeConvIdRef.current &&
        typeof window !== 'undefined' &&
        window.matchMedia('(min-width: 1024px)').matches
      ) {
        setActiveConvId(merged[0].id);
      }
    } catch (err) {
      setConvsError(
        formatMessagingError(err, errorsRef.current.workspaceLoadFailed, errorsRef.current)
      );
    } finally {
      setConvsLoading(false);
    }
  }, [accountVerified, chatWithParam, fetchConversations, hiddenAuthorIds]);

  // Real-time conversations subscription
  useEffect(() => {
    if (!accountVerified) return;
    setConvsLoading(true);
    setConvsError(null);
    const unsub = subscribeConversations(
      (list) => {
        const visible = list.filter((conv) => !hiddenAuthorIds.has(conv.partnerId));
        const fallbackConv = openedConvFallbackRef.current;
        const merged =
          fallbackConv &&
          !hiddenAuthorIds.has(fallbackConv.partnerId) &&
          !visible.some((c) => c.id === fallbackConv.id)
            ? [fallbackConv, ...visible]
            : visible;
        if (fallbackConv && visible.some((c) => c.id === fallbackConv.id)) {
          openedConvFallbackRef.current = null;
        }
        setConversations(merged);
        setConvsLoading(false);
        if (
          !chatWithParam &&
          merged.length > 0 &&
          !activeConvIdRef.current &&
          typeof window !== 'undefined' &&
          window.matchMedia('(min-width: 1024px)').matches
        ) {
          setActiveConvId(merged[0].id);
        }
      },
      (err) => {
        setConvsError(
          formatMessagingError(err, errorsRef.current.workspaceLoadFailed, errorsRef.current)
        );
        setConvsLoading(false);
      }
    );
    return () => unsub();
  }, [accountVerified, chatWithParam, hiddenAuthorIds, subscribeConversations]);

  // Load followed friends for Active Friends strip + New Message modal
  useEffect(() => {
    if (!accountVerified) {
      setActiveFriends([]);
      return;
    }
    let cancelled = false;
    void fetchMessagingConnections().then((users) => {
      if (!cancelled) setActiveFriends(users);
    });
    return () => {
      cancelled = true;
    };
  }, [accountVerified, fetchMessagingConnections, followingIds]);

  // Auto-open thread when navigating with ?chatWith=UID
  useEffect(() => {
    if (!chatWithParam || !accountVerified || chatWithParam === firebaseUser?.uid) return;
    let cancelled = false;
    setOpeningPartnerUid(chatWithParam);
    setConvsError(null);
    void startConversation(chatWithParam)
      .then((conv) => {
        if (cancelled) return;
        openedConvFallbackRef.current = conv;
        setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
        setActiveConvId(conv.id);
      })
      .catch((err) => {
        if (cancelled) return;
        showToast({
          variant: 'error',
          title: errorsRef.current.messagingSendError,
          description: formatMessagingError(
            err,
            errorsRef.current.messagingSendError,
            errorsRef.current
          ),
        });
      })
      .finally(() => {
        if (!cancelled) setOpeningPartnerUid(null);
      });
    return () => {
      cancelled = true;
    };
  }, [accountVerified, chatWithParam, firebaseUser?.uid, showToast, startConversation]);

  // Search creators live
  useEffect(() => {
    if (!accountVerified) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setCreatorResults([]);
      setCreatorSearching(false);
      return;
    }

    const myUid = firebaseUser?.uid;
    const norm = trimmed.toLowerCase().replace(/^@+/, '');
    const localPool = new Map<string, UserProfile>();
    activeFriends.forEach((u) => {
      if (u.uid !== myUid) localPool.set(u.uid, u);
    });
    conversations.forEach((c) => {
      if (c.partnerProfile && c.partnerProfile.uid !== myUid) {
        localPool.set(c.partnerProfile.uid, c.partnerProfile);
      }
    });
    const localMatches = Array.from(localPool.values()).filter(
      (u) =>
        u.uid !== myUid &&
        u.acceptsMessages !== false &&
        !hiddenAuthorIds.has(u.uid) &&
        (u.handle.toLowerCase().includes(norm) ||
          u.displayName.toLowerCase().includes(norm))
    );
    if (localMatches.length > 0) setCreatorResults(localMatches);

    let cancelled = false;
    setCreatorSearching(true);
    const timer = window.setTimeout(() => {
      void discoverCreators(trimmed)
        .then((remote) => {
          if (cancelled) return;
          const merged = new Map<string, UserProfile>();
          localMatches.forEach((u) => merged.set(u.uid, u));
          remote.forEach((u) => {
            if (
              u.uid !== myUid &&
              u.acceptsMessages !== false &&
              !hiddenAuthorIds.has(u.uid)
            ) {
              merged.set(u.uid, u);
            }
          });
          setCreatorResults(Array.from(merged.values()));
        })
        .catch(() => {
          if (!cancelled) setCreatorResults(localMatches);
        })
        .finally(() => {
          if (!cancelled) setCreatorSearching(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    accountVerified,
    activeFriends,
    conversations,
    discoverCreators,
    firebaseUser?.uid,
    hiddenAuthorIds,
    searchQuery,
  ]);

  // Real-time messages subscription for active thread
  useEffect(() => {
    setMessages([]);
    if (!activeConvId || !accountVerified) {
      setMessagesLoading(false);
      return;
    }
    setMessagesLoading(true);
    setSendError(null);
    const unsub = subscribeMessages(
      activeConvId,
      (nextMsgs) => {
        setMessages(nextMsgs);
        setMessagesLoading(false);
      },
      (err) => {
        setSendError(
          formatMessagingError(
            err,
            errorsRef.current.messagingSendError,
            errorsRef.current
          )
        );
        setMessagesLoading(false);
      }
    );
    return () => unsub();
  }, [accountVerified, activeConvId, subscribeMessages]);

  // Mark incoming messages as read automatically upon entering a chat or receiving while visible
  // Do NOT auto-mark read for unaccepted message requests!
  const markActiveConversationMessagesRead = useCallback(() => {
    if (!firebaseUser?.uid || !activeConvId) return;
    if (requestConvIdsSet.has(activeConvId)) return;
    const hasSyncedInitialConv = firestoreReadSyncedConvRef.current.has(activeConvId);
    if (
      hasSyncedInitialConv &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'hidden'
    ) {
      return;
    }

    const unreadCountInConv = unreadByConversation[activeConvId] || 0;
    const needsConvSweep =
      unreadCountInConv > 0 || !hasSyncedInitialConv;

    const unreadIncoming = messages
      .filter(
        (m) =>
          m.conversationId === activeConvId &&
          m.recipientId === firebaseUser.uid &&
          !m.read &&
          !markedReadIdsRef.current.has(m.id)
      )
      .map((m) => ({
        id: m.id,
        delivered: m.delivered,
        deliveredAt: m.deliveredAt,
      }));
    const unreadIncomingIds = new Set(unreadIncoming.map((item) => item.id));

    if (unreadIncoming.length > 0) {
      unreadIncoming.forEach((item) => markedReadIdsRef.current.add(item.id));
      setMessages((prev) =>
        prev.map((m) =>
          unreadIncomingIds.has(m.id) ? { ...m, read: true, delivered: true } : m
        )
      );
      void markMessagesRead(unreadIncoming)
        .then((res) => {
          if (res?.failedIds?.length) {
            res.failedIds.forEach((id) => markedReadIdsRef.current.delete(id));
          }
        })
        .catch(() => {
          unreadIncoming.forEach((item) => markedReadIdsRef.current.delete(item.id));
        });
    }

    if (needsConvSweep) {
      firestoreReadSyncedConvRef.current.add(activeConvId);
      const targetConvId = activeConvId;
      const targetPartnerId = activePartnerUid;
      void markConversationAllRead(targetConvId, targetPartnerId)
        .then((res) => {
          if (res?.failedIds?.length) {
            firestoreReadSyncedConvRef.current.delete(targetConvId);
          }
        })
        .catch(() => {
          firestoreReadSyncedConvRef.current.delete(targetConvId);
        });
    }
  }, [
    activeConvId,
    activePartnerUid,
    firebaseUser?.uid,
    markConversationAllRead,
    markMessagesRead,
    messages,
    requestConvIdsSet,
    unreadByConversation,
  ]);

  useEffect(() => {
    markActiveConversationMessagesRead();
  }, [markActiveConversationMessagesRead]);

  useEffect(() => {
    if (!activeConvId) return;
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        firestoreReadSyncedConvRef.current.delete(activeConvId);
        markActiveConversationMessagesRead();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [activeConvId, markActiveConversationMessagesRead]);

  // Real-time presence subscriptions for active friends + top conversation partners
  const watchedUids = useMemo(() => {
    const ids = new Set<string>();
    if (activeConversation?.partnerId) ids.add(activeConversation.partnerId);
    conversations.slice(0, 16).forEach((c) => ids.add(c.partnerId));
    activeFriends.slice(0, 16).forEach((f) => ids.add(f.uid));
    return Array.from(ids).filter(Boolean).sort();
  }, [activeConversation?.partnerId, activeFriends, conversations]);

  const watchedKey = watchedUids.join(',');

  useEffect(() => {
    if (!accountVerified || watchedUids.length === 0) {
      setPresenceMap({});
      return;
    }
    const unsubs = watchedUids.map((uid) =>
      subscribePartnerPresence(uid, (presence) => {
        setPresenceMap((prev) => ({ ...prev, [uid]: presence }));
        setPresenceNowMs(Date.now());
      })
    );
    const timer = window.setInterval(() => {
      setPresenceNowMs(Date.now());
    }, 5000);

    return () => {
      unsubs.forEach((u) => u());
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountVerified, subscribePartnerPresence, watchedKey]);

  const isUserOnline = useCallback(
    (uid: string): boolean => {
      const p = presenceMap[uid];
      if (!p?.isOnline || !p.lastActiveAt) return false;
      const lastMs = new Date(p.lastActiveAt).getTime();
      return !Number.isNaN(lastMs) && presenceNowMs - lastMs < 95_000;
    },
    [presenceMap, presenceNowMs]
  );

  const isPartnerTypingInConv = useCallback(
    (conv: ConversationRecord): boolean => {
      const p = presenceMap[conv.partnerId];
      if (!p || p.typingToConversationId !== conv.id || !p.typingUpdatedAt) return false;
      const typingMs = new Date(p.typingUpdatedAt).getTime();
      return !Number.isNaN(typingMs) && presenceNowMs - typingMs < 6500;
    },
    [presenceMap, presenceNowMs]
  );

  const mergedFriendsStrip = useMemo(() => {
    const map = new Map<string, UserProfile>();
    activeFriends.forEach((f) => {
      if (followingIds.has(f.uid) && !hiddenAuthorIds.has(f.uid) && f.acceptsMessages !== false) {
        map.set(f.uid, f);
      }
    });
    conversations.forEach((c) => {
      if (
        c.partnerProfile &&
        followingIds.has(c.partnerProfile.uid) &&
        !hiddenAuthorIds.has(c.partnerProfile.uid) &&
        c.partnerProfile.acceptsMessages !== false &&
        !map.has(c.partnerProfile.uid)
      ) {
        map.set(c.partnerProfile.uid, c.partnerProfile);
      }
    });
    return Array.from(map.values());
  }, [activeFriends, conversations, followingIds, hiddenAuthorIds]);

  const handleFollowPartnerInThread = async (conv: ConversationRecord) => {
    if (!conv.partnerId || followPartnerBusyUid === conv.partnerId) return;
    setFollowPartnerBusyUid(conv.partnerId);
    try {
      await toggleFollow(conv.partnerId, conv.partnerProfile?.handle);
    } finally {
      setFollowPartnerBusyUid((prev) => (prev === conv.partnerId ? null : prev));
    }
  };

  const handleToggleFollowCreator = async (person: UserProfile) => {
    if (!person.uid || followPartnerBusyUid === person.uid) return;
    setFollowPartnerBusyUid(person.uid);
    try {
      await toggleFollow(person.uid, person.handle);
    } finally {
      setFollowPartnerBusyUid((prev) => (prev === person.uid ? null : prev));
    }
  };

  const handleOpenUserChat = async (partnerUid: string) => {
    setOpeningPartnerUid(partnerUid);
    setSendError(null);
    try {
      const conv = await startConversation(partnerUid);
      openedConvFallbackRef.current = conv;
      firestoreReadSyncedConvRef.current.delete(conv.id);
      setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
      setActiveConvId(conv.id);
      void markConversationAllRead(conv.id, partnerUid);
      setSearchQuery('');
      setCreatorResults([]);
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.errors.messagingSendError,
        description: formatMessagingError(err, t.errors.messagingSendError, t.errors),
      });
    } finally {
      setOpeningPartnerUid(null);
    }
  };

  const handleSendMessage = async (params: {
    body: string;
    replyTo?: MessageReplyMeta;
    mediaFile?: Blob;
    mediaKind?: DirectMessageKind;
    fileName?: string;
    audioDurationSec?: number;
    onProgress?: (pct: number) => void;
  }) => {
    if (!activeConversation) return;
    setSendError(null);
    try {
      const created = await sendMessage({
        conversationId: activeConversation.id,
        recipientUid: activeConversation.partnerId,
        ...params,
      });
      if (!acceptedRequestIdsSet.has(activeConversation.id)) {
        updateChatPrefs((prev) => ({
          ...prev,
          acceptedRequestConvIds: prev.acceptedRequestConvIds.includes(activeConversation.id)
            ? prev.acceptedRequestConvIds
            : [...prev.acceptedRequestConvIds, activeConversation.id],
        }));
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? {
                ...c,
                lastMessagePreview:
                  created.body.trim() ||
                  (created.messageKind === 'image'
                    ? `📷 ${t.messages.photoPreviewLabel}`
                    : created.messageKind === 'video'
                    ? `🎬 ${t.messages.videoPreviewLabel}`
                    : `🎤 ${t.messages.voicePreviewLabel}`),
                lastMessageAt: created.createdAt,
                updatedAt: created.createdAt,
              }
            : c
        )
      );
    } catch (err) {
      const msg = formatMessagingError(err, t.errors.messagingSendError, t.errors);
      setSendError(msg);
      throw err;
    }
  };

  const handleToggleMuteConv = (conv: ConversationRecord) => {
    const wasMuted = mutedConvIdsSet.has(conv.id);
    updateChatPrefs((prev) => ({
      ...prev,
      mutedConvIds: toggleIdInList(prev.mutedConvIds, conv.id),
    }));
    showToast({
      variant: 'info',
      title: wasMuted
        ? isPl
          ? 'Rozmowa odciszona'
          : 'Conversation unmuted'
        : isPl
        ? 'Rozmowa wyciszona'
        : 'Conversation muted',
    });
  };

  const handleToggleArchiveConv = (conv: ConversationRecord) => {
    const wasArchived = archivedConvIdsSet.has(conv.id);
    updateChatPrefs((prev) => ({
      ...prev,
      archivedConvIds: toggleIdInList(prev.archivedConvIds, conv.id),
    }));
    showToast({
      variant: 'info',
      title: wasArchived
        ? isPl
          ? 'Przywrócono z archiwum'
          : 'Conversation unarchived'
        : isPl
        ? 'Przeniesiono do archiwum'
        : 'Conversation archived',
    });
  };

  const handleToggleStarConv = (conv: ConversationRecord) => {
    const wasStarred = starredConvIdsSet.has(conv.id);
    updateChatPrefs((prev) => ({
      ...prev,
      starredConvIds: toggleIdInList(prev.starredConvIds, conv.id),
    }));
    showToast({
      variant: 'info',
      title: wasStarred
        ? isPl
          ? 'Usunięto z ważnych'
          : 'Removed from important'
        : isPl
        ? 'Oznaczono jako ważną'
        : 'Marked as important',
    });
  };

  const handleToggleManualUnreadConv = (conv: ConversationRecord) => {
    updateChatPrefs((prev) => ({
      ...prev,
      manualUnreadConvIds: toggleIdInList(prev.manualUnreadConvIds, conv.id),
    }));
  };

  const handleAcceptRequest = (conv: ConversationRecord) => {
    updateChatPrefs((prev) => ({
      ...prev,
      acceptedRequestConvIds: prev.acceptedRequestConvIds.includes(conv.id)
        ? prev.acceptedRequestConvIds
        : [...prev.acceptedRequestConvIds, conv.id],
    }));
    firestoreReadSyncedConvRef.current.delete(conv.id);
    void markConversationAllRead(conv.id, conv.partnerId);
    showToast({
      variant: 'success',
      title: isPl ? 'Zaakceptowano prośbę o wiadomość' : 'Message request accepted',
    });
  };

  const handleTogglePinMessage = (convId: string, msgId: string) => {
    const current = chatPrefs.pinnedMessageIdsByConv[convId] ?? [];
    const exists = current.includes(msgId);
    updateChatPrefs((prev) => {
      const list = prev.pinnedMessageIdsByConv[convId] ?? [];
      return {
        ...prev,
        pinnedMessageIdsByConv: {
          ...prev.pinnedMessageIdsByConv,
          [convId]: exists ? list.filter((x) => x !== msgId) : [...list, msgId],
        },
      };
    });
    showToast({
      variant: 'info',
      title: exists
        ? isPl
          ? 'Odpięto wiadomość'
          : 'Message unpinned'
        : isPl
        ? 'Przypięto wiadomość'
        : 'Message pinned',
    });
  };

  const handleSaveDraft = useCallback(
    (convId: string, body: string) => {
      updateChatPrefs((prev) => {
        const nextDrafts = { ...prev.messageDraftsByConv };
        if (body.length > 0) {
          nextDrafts[convId] = body;
        } else {
          delete nextDrafts[convId];
        }
        return { ...prev, messageDraftsByConv: nextDrafts };
      });
    },
    [updateChatPrefs]
  );

  const handleForwardToConversation = async (targetConv: ConversationRecord) => {
    if (!messagePendingForward || forwardingBusyUid) return;
    setForwardingBusyUid(targetConv.id);
    try {
      const text =
        messagePendingForward.body.trim() ||
        (messagePendingForward.messageKind === 'audio'
          ? `🎤 ${t.messages.voicePreviewLabel}`
          : messagePendingForward.messageKind === 'video'
          ? `🎬 ${t.messages.videoPreviewLabel}`
          : `📷 ${t.messages.photoPreviewLabel}`);
      await sendMessage({
        conversationId: targetConv.id,
        recipientUid: targetConv.partnerId,
        body: `↪ ${text}`,
      });
      setMessagePendingForward(null);
      showToast({
        variant: 'success',
        title: isPl ? 'Przekazano wiadomość' : 'Message forwarded',
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.errors.messagingSendError,
        description: formatMessagingError(err, t.errors.messagingSendError, t.errors),
      });
    } finally {
      setForwardingBusyUid(null);
    }
  };

  const handleTogglePin = async (conv: ConversationRecord) => {
    if (!firebaseUser) return;
    const currentlyPinned = Boolean(conv.pinnedBy?.includes(firebaseUser.uid));
    try {
      await togglePinConversation(conv.id, currentlyPinned);
      showToast({
        variant: 'info',
        title: currentlyPinned ? t.messages.unpinnedToast : t.messages.pinnedToast,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.errors.messagingSendError,
        description: formatMessagingError(err, t.errors.messagingSendError, t.errors),
      });
    }
  };

  const handleConfirmDeleteConversation = async () => {
    if (!convPendingDelete || deletingConv) return;
    setDeletingConv(true);
    try {
      const targetId = convPendingDelete.id;
      const targetPartnerId = convPendingDelete.partnerId;
      await deleteConversationForUser(targetId, targetPartnerId);
      setConversations((prev) => prev.filter((c) => c.id !== targetId));
      if (activeConvId === targetId) setActiveConvId(null);
      setConvPendingDelete(null);
      showToast({
        variant: 'info',
        title: t.messages.conversationDeletedToast,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.errors.messagingSendError,
        description: formatMessagingError(err, t.errors.messagingSendError, t.errors),
      });
    } finally {
      setDeletingConv(false);
    }
  };

  const handleConfirmDeleteMessage = async () => {
    if (!activeConversation || !messagePendingDelete || deletingMsg) return;
    setDeletingMsg(true);
    try {
      const remaining = messages.filter((m) => m.id !== messagePendingDelete.id);
      const isLatest = messages[messages.length - 1]?.id === messagePendingDelete.id;
      const nextLatestMessage = isLatest
        ? (remaining[remaining.length - 1] ?? null)
        : undefined;

      await deleteMessage({
        conversationId: activeConversation.id,
        messageId: messagePendingDelete.id,
        mediaStoragePath: messagePendingDelete.mediaStoragePath,
        nextLatestMessage,
      });
      setMessagePendingDelete(null);
      showToast({ variant: 'info', title: t.messages.messageDeletedToast });
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.errors.messagingSendError,
        description: formatMessagingError(err, t.errors.messagingSendError, t.errors),
      });
    } finally {
      setDeletingMsg(false);
    }
  };

  const handleToggleReaction = async (msg: DirectMessageRecord, emoji: string) => {
    try {
      await toggleMessageReaction({
        messageId: msg.id,
        emoji,
        currentReactions: msg.reactions,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.errors.messagingSendError,
        description: formatMessagingError(err, t.errors.messagingSendError, t.errors),
      });
    }
  };

  const handleConfirmBlockPartner = async () => {
    if (!activeConversation) return;
    setBlockingPartner(true);
    try {
      const partnerId = activeConversation.partnerId;
      const partnerName =
        activeConversation.partnerProfile?.displayName ||
        activeConversation.partnerProfile?.handle ||
        partnerId.slice(0, 8);
      const partnerHandle =
        activeConversation.partnerProfile?.handle || partnerId.slice(0, 8);
      await blockUser(partnerId, partnerName, partnerHandle);
      setConversations((prev) => prev.filter((c) => c.partnerId !== partnerId));
      setActiveConvId(null);
      setConfirmBlockPartnerOpen(false);
    } finally {
      setBlockingPartner(false);
    }
  };

  const handleOpenRenameModal = (conv: ConversationRecord) => {
    const uid = firebaseUser?.uid || '';
    const currentCustom = conv.customNames?.[uid] || '';
    setConvPendingRename(conv);
    setRenameDraft(currentCustom || conv.partnerProfile?.displayName || '');
  };

  const handleSaveConversationRename = async (customNameValue: string) => {
    if (!convPendingRename || !firebaseUser?.uid || renamingConv) return;
    setRenamingConv(true);
    try {
      const cleaned = customNameValue.trim().slice(0, 60);
      const hadCustomName = Boolean(convPendingRename.customNames?.[firebaseUser.uid]);
      if (!cleaned && !hadCustomName) {
        setConvPendingRename(null);
        return;
      }
      await renameConversation(convPendingRename.id, cleaned);
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convPendingRename.id) return c;
          const nextCustomNames = { ...(c.customNames ?? {}) };
          if (cleaned) {
            nextCustomNames[firebaseUser.uid] = cleaned;
          } else {
            delete nextCustomNames[firebaseUser.uid];
          }
          return {
            ...c,
            customNames:
              Object.keys(nextCustomNames).length > 0 ? nextCustomNames : undefined,
          };
        })
      );
      setConvPendingRename(null);
      showToast({
        variant: 'success',
        title: cleaned ? t.messages.renameChatSavedToast : t.messages.renameChatResetToast,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.errors.messagingSendError,
        description: formatMessagingError(err, t.errors.messagingSendError, t.errors),
      });
    } finally {
      setRenamingConv(false);
    }
  };

  const handleSelectConversationTheme = async (themeId: ChatThemeId) => {
    if (!activeConversation || !firebaseUser?.uid || savingChatTheme) return;
    setSavingChatTheme(true);
    try {
      await updateConversationTheme(activeConversation.id, themeId);
      if (openedConvFallbackRef.current?.id === activeConversation.id) {
        openedConvFallbackRef.current = {
          ...openedConvFallbackRef.current,
          chatThemes: {
            ...(openedConvFallbackRef.current.chatThemes ?? {}),
            [firebaseUser.uid]: themeId,
          },
        };
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? {
                ...c,
                chatThemes: {
                  ...(c.chatThemes ?? {}),
                  [firebaseUser.uid]: themeId,
                },
              }
            : c
        )
      );
      showToast({ variant: 'success', title: t.messages.chatThemeSavedToast });
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.errors.messagingSendError,
        description: formatMessagingError(err, t.errors.messagingSendError, t.errors),
      });
    } finally {
      setSavingChatTheme(false);
    }
  };

  const handleEnablePush = async () => {
    if (enablingPush) return;
    setEnablingPush(true);
    try {
      await enableWebPushNotifications();
    } finally {
      setEnablingPush(false);
    }
  };

  const handleMarkAllMessagesRead = async () => {
    if (markingAllRead || unreadMessagesCount === 0) return;
    setMarkingAllRead(true);
    try {
      const res = await markAllMessagesRead();
      res.succeededIds.forEach((id) => markedReadIdsRef.current.add(id));
      if (firebaseUser?.uid) {
        setMessages((prev) =>
          prev.map((m) =>
            m.recipientId === firebaseUser.uid && !m.read
              ? { ...m, read: true, delivered: true }
              : m
          )
        );
      }
      if (res.failedIds.length === 0) {
        showToast({
          variant: 'success',
          title: t.messages.allMarkedAsReadToast,
        });
      }
    } finally {
      setMarkingAllRead(false);
    }
  };

  const handleMarkConversationAsRead = async (conv: ConversationRecord) => {
    if (!firebaseUser?.uid) return;
    const res = await markConversationAllRead(conv.id, conv.partnerId);
    res.succeededIds.forEach((id) => markedReadIdsRef.current.add(id));
    if (activeConvId === conv.id) {
      setMessages((prev) =>
        prev.map((m) =>
          m.conversationId === conv.id && m.recipientId === firebaseUser.uid && !m.read
            ? { ...m, read: true, delivered: true }
            : m
        )
      );
    }
    if (res.failedIds.length === 0) {
      showToast({
        variant: 'success',
        title: t.messages.markedAsReadToast,
      });
    }
  };

  if (!accountVerified) {
    return (
      <Card padding="lg" className="text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl mx-auto bg-gradient-to-br from-violet-500/15 to-rose-500/15 text-violet-600 dark:text-violet-300 flex items-center justify-center">
          <MailCheck className="w-5 h-5" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="font-display text-lg font-semibold text-[var(--vs-ink)]">
            {t.messages.verifyEmailGateTitle}
          </h3>
          <p className="text-sm text-[var(--vs-ink-secondary)]">
            {t.messages.verifyEmailGateDesc}
          </p>
          {firebaseUser?.email && (
            <p className="text-xs font-mono-tabular text-[var(--vs-ink-muted)] pt-1">
              {firebaseUser.email}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => void resendVerification()}>
            {t.verification.resendBtn}
          </Button>
          <Button size="sm" onClick={() => void refreshEmailVerification()}>
            {t.verification.checkBtn}
          </Button>
        </div>
      </Card>
    );
  }

  if (convsError) {
    return (
      <ErrorState message={convsError} onRetry={() => void loadConversationsList()} />
    );
  }

  const currentUid = firebaseUser?.uid || '';

  return (
    <>
      <div
        className={`rounded-none md:rounded-3xl overflow-hidden border-0 md:border border-[var(--vs-border)] bg-[var(--vs-surface)] shadow-none md:shadow-sm grid grid-cols-1 grid-rows-[minmax(0,1fr)] lg:grid-cols-12 ${
          embeddedInActivity
            ? activeConversation
              ? 'h-dvh md:h-[calc(100dvh-180px)] lg:h-[calc(100dvh-176px)]'
              : 'h-[calc(100dvh-204px-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-180px)] lg:h-[calc(100dvh-176px)]'
            : activeConversation
            ? 'h-dvh md:h-[calc(100dvh-110px)] lg:h-[calc(100dvh-116px)]'
            : 'h-[calc(100dvh-64px-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-110px)] lg:h-[calc(100dvh-116px)]'
        }`}
      >
        {/* Left Pane: Messages Inbox */}
        <div
          className={`lg:col-span-5 xl:col-span-4 min-h-0 h-full overflow-hidden border-r-0 lg:border-r border-[var(--vs-border)] ${
            activeConversation ? 'hidden lg:flex lg:flex-col' : 'flex flex-col'
          }`}
        >
          <MessagesInbox
            currentUid={currentUid}
            conversations={conversations}
            convsLoading={convsLoading}
            activeConvId={activeConvId}
            unreadByConversation={unreadByConversation}
            unreadTotal={unreadMessagesCount}
            activeFriends={mergedFriendsStrip}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            creatorResults={creatorResults}
            creatorSearching={creatorSearching}
            openingPartnerUid={openingPartnerUid}
            isUserOnline={isUserOnline}
            isPartnerTypingInConv={isPartnerTypingInConv}
            onSelectConversation={(id) => {
              const selectedConv = conversations.find((c) => c.id === id);
              const isRequest = requestConvIdsSet.has(id);
              if (manualUnreadConvIdsSet.has(id)) {
                updateChatPrefs((prev) => ({
                  ...prev,
                  manualUnreadConvIds: prev.manualUnreadConvIds.filter((x) => x !== id),
                }));
              }
              setActiveChatConversationId(id, selectedConv?.partnerId ?? null);
              setActiveConvId(id);
              if (!isRequest) {
                firestoreReadSyncedConvRef.current.delete(id);
                void markConversationAllRead(id, selectedConv?.partnerId);
              }
            }}
            onOpenUserChat={(uid) => void handleOpenUserChat(uid)}
            onOpenNewMessage={() => setNewMessageModalOpen(true)}
            onOpenChatSettings={() => setChatSettingsModalOpen(true)}
            onTogglePin={(conv) => void handleTogglePin(conv)}
            onRequestRenameConversation={handleOpenRenameModal}
            onRequestDeleteConversation={(conv) => setConvPendingDelete(conv)}
            onMarkConversationRead={(conv) => void handleMarkConversationAsRead(conv)}
            onMarkAllRead={() => void handleMarkAllMessagesRead()}
            markingAllRead={markingAllRead}
            pushWebConfigured={pushWebConfigured}
            pushWebSupported={pushWebSupported}
            pushPermissionState={pushPermissionState}
            pushTokenRegistered={pushTokenRegistered}
            enablingPush={enablingPush}
            onEnablePush={() => void handleEnablePush()}
            followingIds={followingIds}
            pendingFollowIds={pendingFollowIds}
            followBusyUid={followPartnerBusyUid}
            onToggleFollowCreator={(person) => void handleToggleFollowCreator(person)}
            isOnline={isOnline}
            mutedConvIds={mutedConvIdsSet}
            archivedConvIds={archivedConvIdsSet}
            starredConvIds={starredConvIdsSet}
            manualUnreadConvIds={manualUnreadConvIdsSet}
            requestConvIds={requestConvIdsSet}
            onToggleMute={handleToggleMuteConv}
            onToggleArchive={handleToggleArchiveConv}
            onToggleStar={handleToggleStarConv}
            onToggleManualUnread={handleToggleManualUnreadConv}
            searchHistory={chatPrefs.searchHistory}
            onCommitSearchQuery={(q) =>
              updateChatPrefs((prev) => ({
                ...prev,
                searchHistory: pushSearchHistory(prev.searchHistory, q),
              }))
            }
            onRemoveSearchHistory={(q) =>
              updateChatPrefs((prev) => ({
                ...prev,
                searchHistory: prev.searchHistory.filter((item) => item !== q),
              }))
            }
            onClearSearchHistory={() =>
              updateChatPrefs((prev) => ({ ...prev, searchHistory: [] }))
            }
          />
        </div>

        {/* Right Pane: Active 1:1 Thread */}
        <div
          className={`lg:col-span-7 xl:col-span-8 min-h-0 h-full overflow-hidden ${
            activeConversation ? 'flex flex-col' : 'hidden lg:flex lg:flex-col'
          }`}
        >
          <MessageThread
            currentUid={currentUid}
            conversation={activeConversation}
            messages={messages}
            messagesLoading={messagesLoading}
            partnerPresence={
              activeConversation ? presenceMap[activeConversation.partnerId] ?? null : null
            }
            isPartnerOnline={
              activeConversation ? isUserOnline(activeConversation.partnerId) : false
            }
            isPartnerTyping={
              activeConversation ? isPartnerTypingInConv(activeConversation) : false
            }
            onBack={() => setActiveConvId(null)}
            onTypingChange={(typing) => {
              if (!chatPrefs.typingIndicatorEnabled) {
                setTypingConversation(null);
                return;
              }
              setTypingConversation(typing && activeConversation ? activeConversation.id : null);
            }}
            onSendMessage={handleSendMessage}
            onDeleteMessage={(msg) => setMessagePendingDelete(msg)}
            onToggleReaction={(msg, emoji) => void handleToggleReaction(msg, emoji)}
            onReportPartner={() => {
              if (!activeConversation) return;
              const partnerHandle =
                activeConversation.partnerProfile?.handle ||
                activeConversation.partnerId.slice(0, 8);
              setReportTarget({
                targetType: 'user',
                targetId: activeConversation.partnerId,
                targetLabel: `@${partnerHandle}`,
                targetAuthorId: activeConversation.partnerId,
                targetAuthorHandle: partnerHandle,
                targetAuthorName: activeConversation.partnerProfile?.displayName,
              });
            }}
            onBlockPartner={() => setConfirmBlockPartnerOpen(true)}
            onTogglePinConversation={() => {
              if (activeConversation) void handleTogglePin(activeConversation);
            }}
            onDeleteConversation={() => {
              if (activeConversation) setConvPendingDelete(activeConversation);
            }}
            onOpenRenameConversation={() => {
              if (activeConversation) handleOpenRenameModal(activeConversation);
            }}
            onOpenChatThemeModal={() => setChatThemeModalOpen(true)}
            chatWallpaper={userSettings?.chatWallpaper ?? 'default'}
            chatWallpaperImage={userSettings?.chatWallpaperImage}
            defaultChatTheme={userSettings?.chatTheme ?? 'default'}
            onOpenChatSettings={() => setChatSettingsModalOpen(true)}
            isFollowingPartner={
              activeConversation ? followingIds.has(activeConversation.partnerId) : true
            }
            isPendingFollowPartner={
              activeConversation ? pendingFollowIds.has(activeConversation.partnerId) : false
            }
            followPartnerBusy={Boolean(
              activeConversation && followPartnerBusyUid === activeConversation.partnerId
            )}
            onFollowPartner={() => {
              if (activeConversation) void handleFollowPartnerInThread(activeConversation);
            }}
            sendError={sendError}
            onClearSendError={() => setSendError(null)}
            isOnline={isOnline}
            isMuted={activeConversation ? mutedConvIdsSet.has(activeConversation.id) : false}
            isArchived={activeConversation ? archivedConvIdsSet.has(activeConversation.id) : false}
            isStarred={activeConversation ? starredConvIdsSet.has(activeConversation.id) : false}
            isMessageRequest={
              activeConversation ? requestConvIdsSet.has(activeConversation.id) : false
            }
            pinnedMessageIds={
              activeConversation
                ? chatPrefs.pinnedMessageIdsByConv[activeConversation.id] ?? []
                : []
            }
            initialDraft={
              activeConversation
                ? chatPrefs.messageDraftsByConv[activeConversation.id] ?? ''
                : ''
            }
            onDraftChange={handleSaveDraft}
            onToggleMute={() => {
              if (activeConversation) handleToggleMuteConv(activeConversation);
            }}
            onToggleArchive={() => {
              if (activeConversation) handleToggleArchiveConv(activeConversation);
            }}
            onToggleStar={() => {
              if (activeConversation) handleToggleStarConv(activeConversation);
            }}
            onAcceptRequest={() => {
              if (activeConversation) handleAcceptRequest(activeConversation);
            }}
            onDeclineRequest={() => {
              if (activeConversation) setConvPendingDelete(activeConversation);
            }}
            onTogglePinMessage={(msgId) => {
              if (activeConversation) handleTogglePinMessage(activeConversation.id, msgId);
            }}
            onForwardMessage={(msg) => setMessagePendingForward(msg)}
          />
        </div>
      </div>

      {/* Chat Settings & Background Wallpaper Modal */}
      <ChatSettingsModal
        isOpen={chatSettingsModalOpen}
        onClose={() => setChatSettingsModalOpen(false)}
        activeConversation={activeConversation}
        currentUid={currentUid}
        onSelectConversationTheme={handleSelectConversationTheme}
        typingIndicatorEnabled={chatPrefs.typingIndicatorEnabled}
        onToggleTypingIndicator={(checked) => {
          updateChatPrefs((prev) => ({ ...prev, typingIndicatorEnabled: checked }));
          if (!checked) setTypingConversation(null);
        }}
      />

      {/* Quick Per-Chat Theme Picker Modal */}
      {activeConversation && (
        <Modal
          isOpen={chatThemeModalOpen}
          onClose={() => setChatThemeModalOpen(false)}
          title={t.messages.chatThemeMenuOption}
          description={getConversationDisplayName(
            activeConversation,
            currentUid,
            t.messages.unavailablePartner
          )}
          maxWidthClass="md:max-w-lg"
          footer={
            <Button variant="secondary" onClick={() => setChatThemeModalOpen(false)}>
              {t.common.close}
            </Button>
          }
        >
          <ChatThemePicker
            theme={
              activeConversation.chatThemes?.[currentUid] ??
              userSettings?.chatTheme ??
              'default'
            }
            showPreview
            saving={savingChatTheme}
            onSelectTheme={(themeId) => handleSelectConversationTheme(themeId)}
          />
        </Modal>
      )}

      {/* Rename Chat Modal */}
      {convPendingRename && (
        <Modal
          isOpen={Boolean(convPendingRename)}
          onClose={() => {
            if (!renamingConv) setConvPendingRename(null);
          }}
          title={t.messages.renameChatTitle}
          description={t.messages.renameChatDesc}
          maxWidthClass="md:max-w-md"
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              {convPendingRename.customNames?.[currentUid] ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={renamingConv}
                  onClick={() => void handleSaveConversationRename('')}
                >
                  {t.messages.renameChatResetBtn}
                </Button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={renamingConv}
                  onClick={() => setConvPendingRename(null)}
                >
                  {t.common.cancel}
                </Button>
                <Button
                  type="submit"
                  form="rename-chat-form"
                  isLoading={renamingConv}
                >
                  {t.common.save}
                </Button>
              </div>
            </div>
          }
        >
          <form
            id="rename-chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSaveConversationRename(renameDraft);
            }}
            className="space-y-3"
          >
            <div>
              <label
                htmlFor="rename-chat-input"
                className="block text-xs font-semibold text-[var(--vs-ink-secondary)] mb-1.5"
              >
                {t.messages.renameChatInputLabel}
              </label>
              <input
                id="rename-chat-input"
                type="text"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                maxLength={60}
                autoFocus
                data-autofocus="true"
                placeholder={
                  convPendingRename.partnerProfile?.displayName ||
                  t.messages.renameChatPlaceholder
                }
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-sm text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)] focus:ring-2 focus:ring-[var(--vs-accent)]/15"
              />
            </div>
            {convPendingRename.partnerProfile?.displayName && (
              <p className="text-xs text-[var(--vs-ink-muted)]">
                {convPendingRename.partnerProfile.displayName} (@
                {convPendingRename.partnerProfile.handle})
              </p>
            )}
          </form>
        </Modal>
      )}

      {/* Compose New Message Modal */}
      <NewMessageModal
        isOpen={newMessageModalOpen}
        onClose={() => setNewMessageModalOpen(false)}
        suggestedUsers={mergedFriendsStrip}
        recentContacts={conversations
          .map((c) => c.partnerProfile)
          .filter((p): p is UserProfile => Boolean(p))}
        presenceMap={presenceMap}
        openingPartnerUid={openingPartnerUid}
        onSelectUser={(uid) => void handleOpenUserChat(uid)}
        isUserOnline={isUserOnline}
      />

      {/* Forward Message Modal */}
      {messagePendingForward && (
        <Modal
          isOpen={Boolean(messagePendingForward)}
          onClose={() => {
            if (!forwardingBusyUid) setMessagePendingForward(null);
          }}
          title={isPl ? 'Przekaż wiadomość' : 'Forward message'}
          description={
            messagePendingForward.body.trim().slice(0, 80) ||
            (messagePendingForward.messageKind === 'audio'
              ? t.messages.voicePreviewLabel
              : messagePendingForward.messageKind === 'video'
              ? t.messages.videoPreviewLabel
              : t.messages.photoPreviewLabel)
          }
          maxWidthClass="md:max-w-md"
          footer={
            <Button
              variant="secondary"
              disabled={Boolean(forwardingBusyUid)}
              onClick={() => setMessagePendingForward(null)}
            >
              {t.common.close}
            </Button>
          }
        >
          <div className="max-h-[320px] overflow-y-auto divide-y divide-[var(--vs-border)] rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)]">
            {conversations.filter((c) => followingIds.has(c.partnerId)).length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--vs-ink-muted)]">
                {isPl ? 'Brak dostępnych rozmów do przekazania.' : 'No conversations to forward to.'}
              </p>
            ) : (
              conversations
                .filter((c) => followingIds.has(c.partnerId))
                .map((targetConv) => {
                  const name = getConversationDisplayName(
                    targetConv,
                    currentUid,
                    t.messages.unavailablePartner
                  );
                  return (
                    <div
                      key={targetConv.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--vs-surface-subtle)] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          name={name}
                          src={targetConv.partnerProfile?.avatarUrl}
                          preset={targetConv.partnerProfile?.avatarPreset}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
                            {name}
                          </p>
                          <p className="text-xs text-[var(--vs-ink-muted)] truncate">
                            @{targetConv.partnerProfile?.handle || targetConv.partnerId.slice(0, 8)}
                          </p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        isLoading={forwardingBusyUid === targetConv.id}
                        disabled={Boolean(forwardingBusyUid)}
                        leftIcon={<Forward className="w-3.5 h-3.5" />}
                        onClick={() => void handleForwardToConversation(targetConv)}
                        className="!rounded-xl shrink-0"
                      >
                        {isPl ? 'Wyślij' : 'Send'}
                      </Button>
                    </div>
                  );
                })
            )}
          </div>
        </Modal>
      )}

      {/* Report Modal */}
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

      {/* Block Partner Modal */}
      {activeConversation && (
        <Modal
          isOpen={confirmBlockPartnerOpen}
          onClose={() => setConfirmBlockPartnerOpen(false)}
          title={format(t.vibeCard.blockModalTitle, {
            handle:
              activeConversation.partnerProfile?.handle ||
              activeConversation.partnerId.slice(0, 8),
          })}
          description={format(t.vibeCard.blockModalDesc, {
            handle:
              activeConversation.partnerProfile?.handle ||
              activeConversation.partnerId.slice(0, 8),
          })}
          footer={
            <>
              <Button variant="ghost" onClick={() => setConfirmBlockPartnerOpen(false)}>
                {t.common.cancel}
              </Button>
              <Button
                variant="danger"
                isLoading={blockingPartner}
                onClick={() => void handleConfirmBlockPartner()}
              >
                {t.vibeCard.blockModalConfirm}
              </Button>
            </>
          }
        >
          <p className="text-sm text-[var(--vs-ink-secondary)]">
            {activeConversation.partnerProfile?.displayName ||
              t.messages.unavailablePartner}{' '}
            (@
            {activeConversation.partnerProfile?.handle ||
              activeConversation.partnerId.slice(0, 8)}
            )
          </p>
        </Modal>
      )}

      {/* Delete Conversation Modal */}
      {convPendingDelete && (
        <Modal
          isOpen={Boolean(convPendingDelete)}
          onClose={() => {
            if (!deletingConv) setConvPendingDelete(null);
          }}
          title={t.messages.deleteConversationTitle}
          description={t.messages.deleteConversationDesc}
          footer={
            <>
              <Button
                variant="ghost"
                disabled={deletingConv}
                onClick={() => setConvPendingDelete(null)}
              >
                {t.common.cancel}
              </Button>
              <Button
                variant="danger"
                isLoading={deletingConv}
                onClick={() => void handleConfirmDeleteConversation()}
              >
                {t.messages.deleteConversationConfirm}
              </Button>
            </>
          }
        >
          <p className="text-sm font-semibold text-[var(--vs-ink)]">
            {getConversationDisplayName(
              convPendingDelete,
              currentUid,
              t.messages.unavailablePartner
            )}
          </p>
        </Modal>
      )}

      {/* Delete Message Modal */}
      {messagePendingDelete && (
        <Modal
          isOpen={Boolean(messagePendingDelete)}
          onClose={() => {
            if (!deletingMsg) setMessagePendingDelete(null);
          }}
          title={t.messages.deleteMessageConfirmTitle}
          description={t.messages.deleteMessageConfirmDesc}
          footer={
            <>
              <Button
                variant="ghost"
                disabled={deletingMsg}
                onClick={() => setMessagePendingDelete(null)}
              >
                {t.common.cancel}
              </Button>
              <Button
                variant="danger"
                isLoading={deletingMsg}
                onClick={() => void handleConfirmDeleteMessage()}
              >
                {t.messages.deleteMessageBtn}
              </Button>
            </>
          }
        >
          <p className="text-sm text-[var(--vs-ink-secondary)] bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] rounded-xl p-3 break-words">
            {messagePendingDelete.body ||
              (messagePendingDelete.messageKind === 'audio'
                ? t.messages.voicePreviewLabel
                : messagePendingDelete.messageKind === 'video'
                ? t.messages.videoPreviewLabel
                : t.messages.photoPreviewLabel)}
          </p>
        </Modal>
      )}
    </>
  );
}
