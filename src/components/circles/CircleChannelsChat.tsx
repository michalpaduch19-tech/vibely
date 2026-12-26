import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sanitizeSafeMediaHref } from '../../utils/safeUrl';
import {
  Archive,
  ArrowRightLeft,
  BellOff,
  Bold,
  Bookmark,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Flag,
  FolderOpen,
  Forward,
  Hash,
  HelpCircle,
  Image as ImageIcon,
  ImagePlus,
  Info,
  Italic,
  Lock,
  Megaphone,
  MessageSquare,
  Mic,
  Moon,
  PanelLeft,
  PanelRight,
  Paperclip,
  Pin,
  Plus,
  Reply,
  Search,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Square,
  Star,
  Strikethrough,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/FormControls';
import { Modal } from '../ui/Modal';
import { useToast } from '../../context/ToastContext';
import {
  clearMessageReviewFlag,
  createCircleChannel,
  deleteCircleMessage,
  editCircleMessage,
  flagCircleMessageForReview,
  logCircleChatModeration,
  markMessageRead,
  sendCircleMessage,
  setMemberTyping,
  setMemberViewingChannel,
  subscribeChannelMessages,
  toggleCircleMessageReaction,
  toggleImportantCircleMessage,
  togglePinCircleMessage,
  toggleSaveCircleMessage,
  updateMyMembershipPrefs,
  uploadCircleImageFile,
} from '../../services/circles/circleRepository';
import {
  addThreadReply,
  createOrOpenThread,
  moveThreadToChannel,
  toggleFollowThread,
  updateCircleThread,
  uploadCircleFileBinary,
  validateCircleFile,
} from '../../services/circles/circle2Repository';
import {
  isCircleStaffRole,
  type CircleChannelRecord,
  type CircleChannelType,
  type CircleCustomRoleRecord,
  type CircleMemberRecord,
  type CircleMessageAttachment,
  type CircleMessageRecord,
  type CirclePresenceStatus,
  type CircleRecord,
  type CircleSettingsRecord,
  type CircleThreadRecord,
  type CircleVoiceRoomRecord,
} from '../../types/circles';
import { AuroraRoleLabel, AuroraUserAvatar } from './CircleAuroraPrimitives';
import { CircleMessageFormatter, extractMentionsAndRoles } from './CircleMessageFormatter';
import { CircleChannelSettingsModal } from './CircleChannelSettingsModal';
import { CircleChatSearchModal } from './CircleChatSearchModal';

const QUICK_REACTIONS = ['👍', '❤️', '🔥', '😂', '👏', '🎉', '🚀', '👀'];

const PRESENCE_META: Record<
  CirclePresenceStatus,
  { pl: string; en: string; dot: string }
> = {
  online: { pl: 'Dostępny', en: 'Online', dot: 'bg-[#34D399]' },
  busy: { pl: 'Zajęty', en: 'Busy', dot: 'bg-[#FBBF24]' },
  dnd: { pl: 'Nie przeszkadzać', en: 'Do not disturb', dot: 'bg-[#F87171]' },
  invisible: { pl: 'Niewidoczny', en: 'Invisible', dot: 'bg-[#64748B]' },
};

function renderChannelIcon(ch: CircleChannelRecord, className = 'h-4 w-4 shrink-0') {
  if (ch.inviteOnly || ch.type === 'private') return <Lock className={className} />;
  if (ch.visibility === 'staff') return <Shield className={className} />;
  if (ch.iconName === 'megaphone' || ch.type === 'announcements') return <Megaphone className={className} />;
  if (ch.iconName === 'message' || ch.type === 'discussions') return <MessageSquare className={className} />;
  if (ch.iconName === 'help' || ch.type === 'questions') return <HelpCircle className={className} />;
  if (ch.iconName === 'image' || ch.type === 'media') return <ImageIcon className={className} />;
  if (ch.iconName === 'sparkles') return <Sparkles className={className} />;
  if (ch.iconName === 'code') return <Code2 className={className} />;
  if (ch.iconName === 'calendar' || ch.type === 'events') return <Calendar className={className} />;
  if (ch.iconName === 'bookmark') return <Bookmark className={className} />;
  if (ch.iconName === 'volume' || ch.type === 'voice') return <Volume2 className={className} />;
  return <Hash className={className} />;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(sec?: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function isSameDay(aIso: string, bIso: string): boolean {
  const a = new Date(aIso);
  const b = new Date(bIso);
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function formatDayLabel(iso: string, isPl: boolean): string {
  const d = new Date(iso);
  const now = new Date();
  if (isSameDay(iso, now.toISOString())) return isPl ? 'Dzisiaj' : 'Today';
  const yesterday = new Date(now.getTime() - 86_400_000);
  if (isSameDay(iso, yesterday.toISOString())) return isPl ? 'Wczoraj' : 'Yesterday';
  return d.toLocaleDateString(isPl ? 'pl-PL' : 'en-US', {
    day: 'numeric',
    month: 'long',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

function getAttachmentKind(file: File): CircleMessageAttachment['kind'] {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  return 'file';
}

interface PendingAttachment {
  id: string;
  file: File;
  kind: CircleMessageAttachment['kind'];
  previewUrl?: string;
}

interface CircleChannelsChatProps {
  circle: CircleRecord;
  channels: CircleChannelRecord[];
  members: CircleMemberRecord[];
  threads: CircleThreadRecord[];
  voiceRooms?: CircleVoiceRoomRecord[];
  settings?: CircleSettingsRecord;
  customRoles?: CircleCustomRoleRecord[];
  currentUser: {
    uid: string;
    displayName: string;
    handle: string;
    avatarUrl?: string;
    avatarPreset?: string;
  };
  myMember: CircleMemberRecord | null;
  isPl: boolean;
  onReportMessage: (msgId: string) => void;
  onOpenVoiceTab?: (roomId?: string) => void;
}

export function CircleChannelsChat({
  circle,
  channels,
  members,
  threads,
  voiceRooms = [],
  settings,
  customRoles = [],
  currentUser,
  myMember,
  isPl,
  onReportMessage,
  onOpenVoiceTab,
}: CircleChannelsChatProps) {
  const { showToast: pushToast } = useToast();
  const showToast = (title: string, variant: 'success' | 'info' | 'warning' | 'error' = 'info') =>
    pushToast({ title, variant });
  const isStaff = isCircleStaffRole(myMember?.role);

  const [showLeftSidebar, setShowLeftSidebar] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [rightTab, setRightTab] = useState<'info' | 'media' | 'files' | 'threads' | 'members' | 'mod'>('info');

  const [channelSearch, setChannelSearch] = useState('');
  const [channelSort, setChannelSort] = useState<'order' | 'activity' | 'category'>('order');

  const [activeChannelId, setActiveChannelId] = useState<string>('');
  const [messages, setMessages] = useState<CircleMessageRecord[]>([]);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [msgLimit, setMsgLimit] = useState(80);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [pendingJumpMsgId, setPendingJumpMsgId] = useState<string | null>(null);
  const [pinnedIndex, setPinnedIndex] = useState(0);

  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<CircleMessageRecord | null>(null);
  const [editingMsg, setEditingMsg] = useState<CircleMessageRecord | null>(null);
  const [sending, setSending] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [reactionMenuMsgId, setReactionMenuMsgId] = useState<string | null>(null);
  const [revealedBlockedIds, setRevealedBlockedIds] = useState<Set<string>>(new Set());

  const [lastSentAtByChannel, setLastSentAtByChannel] = useState<Record<string, number>>({});
  const [slowModeRemaining, setSlowModeRemaining] = useState(0);

  const [statusTextDraft, setStatusTextDraft] = useState(myMember?.customStatusText || '');
  useEffect(() => {
    setStatusTextDraft(myMember?.customStatusText || '');
  }, [myMember?.customStatusText]);

  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordIntervalRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);

  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<CircleMessageRecord[]>([]);
  const [threadDraft, setThreadDraft] = useState('');
  const [moveThreadTarget, setMoveThreadTarget] = useState('');

  const [showNewChannel, setShowNewChannel] = useState(false);
  const [newChName, setNewChName] = useState('');
  const [newChDesc, setNewChDesc] = useState('');
  const [newChTopic, setNewChTopic] = useState('');
  const [newChGroup, setNewChGroup] = useState('');
  const [newChType, setNewChType] = useState<CircleChannelType>('custom');
  const [newChVisibility, setNewChVisibility] = useState<'all' | 'staff'>('all');
  const [newChPolicy, setNewChPolicy] = useState<'all' | 'staff'>('all');
  const [newChReadonly, setNewChReadonly] = useState(false);
  const [newChInviteOnly, setNewChInviteOnly] = useState(false);
  const [newChSlowMode, setNewChSlowMode] = useState(0);

  const [showChannelSettings, setShowChannelSettings] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [forwardMsg, setForwardMsg] = useState<CircleMessageRecord | null>(null);
  const [forwardChannelId, setForwardChannelId] = useState('');

  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const blockedUserIds = useMemo(() => new Set(myMember?.blockedUserIds || []), [myMember?.blockedUserIds]);
  const favoriteIds = useMemo(() => new Set(myMember?.favoriteChannelIds || []), [myMember?.favoriteChannelIds]);
  const customRoleNames = useMemo(() => customRoles.map((r) => r.name), [customRoles]);

  const visibleChannels = useMemo(() => {
    const q = channelSearch.trim().toLowerCase();
    const list = channels.filter((c) => {
      if (c.archived) return false;
      if (c.visibility === 'staff' && !isStaff) return false;
      if (c.inviteOnly && !isStaff && !(c.allowedMemberIds || []).includes(currentUser.uid)) return false;
      if (q && !c.name.toLowerCase().includes(q) && !(c.description || '').toLowerCase().includes(q)) return false;
      return true;
    });
    const sorted = [...list];
    if (channelSort === 'activity') {
      sorted.sort((a, b) => (b.lastMessageAt || '').localeCompare(a.lastMessageAt || ''));
    } else if (channelSort === 'category') {
      sorted.sort((a, b) =>
        (a.categoryGroup || '').localeCompare(b.categoryGroup || '') || a.name.localeCompare(b.name)
      );
    } else {
      sorted.sort((a, b) => a.order - b.order);
    }
    return sorted;
  }, [channels, isStaff, currentUser.uid, channelSearch, channelSort]);

  const pinnedChannels = useMemo(() => visibleChannels.filter((c) => c.pinned), [visibleChannels]);
  const favoriteChannels = useMemo(
    () => visibleChannels.filter((c) => favoriteIds.has(c.id) && !c.pinned),
    [visibleChannels, favoriteIds]
  );
  const groupedChannels = useMemo(() => {
    const map = new Map<string, CircleChannelRecord[]>();
    visibleChannels
      .filter((c) => !c.pinned && !favoriteIds.has(c.id))
      .forEach((ch) => {
        const grp = ch.categoryGroup || (isPl ? 'Kanały' : 'Channels');
        map.set(grp, [...(map.get(grp) || []), ch]);
      });
    return Array.from(map.entries());
  }, [visibleChannels, favoriteIds, isPl]);

  const unreadChannelIds = useMemo(() => {
    const set = new Set<string>();
    const reads = myMember?.lastReadByChannel || {};
    for (const ch of visibleChannels) {
      if (ch.id === activeChannelId) continue;
      if (ch.lastMessageAt && (!reads[ch.id] || ch.lastMessageAt > reads[ch.id])) {
        set.add(ch.id);
      }
    }
    return set;
  }, [visibleChannels, myMember?.lastReadByChannel, activeChannelId]);

  const activeVoiceByChannel = useMemo(() => {
    const map = new Map<string, { room: CircleVoiceRoomRecord; count: number }>();
    for (const room of voiceRooms) {
      const count = Object.keys(room.participants || {}).length;
      if (room.linkedChannelId) {
        map.set(room.linkedChannelId, { room, count });
      }
    }
    return map;
  }, [voiceRooms]);

  useEffect(() => {
    if (!activeChannelId && visibleChannels.length > 0) {
      setActiveChannelId(visibleChannels[0].id);
    } else if (
      activeChannelId &&
      visibleChannels.length > 0 &&
      !visibleChannels.some((c) => c.id === activeChannelId)
    ) {
      setActiveChannelId(visibleChannels[0].id);
    }
  }, [activeChannelId, visibleChannels]);

  const activeChannel = visibleChannels.find((c) => c.id === activeChannelId) || null;
  const activeChannelVoice = useMemo(() => {
    if (!activeChannel) return null;
    if (activeChannel.linkedVoiceRoomId) {
      const r = voiceRooms.find((x) => x.id === activeChannel.linkedVoiceRoomId);
      if (r) return { room: r, count: Object.keys(r.participants || {}).length };
    }
    return activeVoiceByChannel.get(activeChannel.id) || null;
  }, [activeChannel, voiceRooms, activeVoiceByChannel]);

  const isChannelMutedNow = (chId: string) => {
    if (myMember?.mutedChannelIds?.includes(chId)) return true;
    const until = myMember?.mutedChannelUntil?.[chId];
    return Boolean(until && Date.parse(until) > Date.now());
  };

  const canPostHere = Boolean(
    myMember &&
      myMember.status === 'active' &&
      activeChannel &&
      (!activeChannel.readonly || isStaff) &&
      (activeChannel.postingPolicy !== 'staff' || isStaff)
  );

  // Subscribe to channel messages
  useEffect(() => {
    if (!activeChannelId) return;
    const unsub = subscribeChannelMessages(
      circle.id,
      activeChannelId,
      (items, hasMore) => {
        setMessages(items);
        setHasMoreMessages(hasMore);
      },
      msgLimit
    );
    return () => unsub();
  }, [circle.id, activeChannelId, msgLimit]);

  // Reset limit & pinned cycler when channel changes, mark viewing & read
  useEffect(() => {
    setMsgLimit(80);
    setPinnedIndex(0);
    setReactionMenuMsgId(null);
    setReplyTo(null);
    setEditingMsg(null);
    if (!activeChannelId || !myMember) return;

    void setMemberViewingChannel(
      circle.id,
      currentUser.uid,
      activeChannelId,
      myMember.showActivity !== false
    );
    const nextReads = {
      ...(myMember.lastReadByChannel || {}),
      [activeChannelId]: new Date().toISOString(),
    };
    void updateMyMembershipPrefs(circle.id, currentUser.uid, { lastReadByChannel: nextReads }).catch(() => {});

    return () => {
      void setMemberViewingChannel(circle.id, currentUser.uid, null, false);
    };
  }, [circle.id, activeChannelId, currentUser.uid]);

  // Slow mode countdown timer
  useEffect(() => {
    const sec = Number(activeChannel?.slowModeSec || 0);
    if (sec <= 0 || isStaff) {
      setSlowModeRemaining(0);
      return;
    }
    const update = () => {
      const last = lastSentAtByChannel[activeChannelId] || 0;
      const rem = Math.max(0, Math.ceil((last + sec * 1000 - Date.now()) / 1000));
      setSlowModeRemaining(rem);
    };
    update();
    const id = window.setInterval(update, 500);
    return () => window.clearInterval(id);
  }, [activeChannel?.slowModeSec, activeChannelId, isStaff, lastSentAtByChannel]);

  // Scroll to jumped message after search
  useEffect(() => {
    if (!pendingJumpMsgId) return;
    const el = document.getElementById(`vc-msg-${pendingJumpMsgId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMsgId(pendingJumpMsgId);
      setPendingJumpMsgId(null);
      window.setTimeout(() => setHighlightedMsgId(null), 2400);
    }
  }, [messages, pendingJumpMsgId]);

  // Mark latest message read
  useEffect(() => {
    if (messages.length === 0 || !myMember) return;
    const last = messages[messages.length - 1];
    if (last && !last.readBy.includes(currentUser.uid) && !last.threadId) {
      void markMessageRead(last.id, currentUser.uid);
    }
  }, [messages, myMember, currentUser.uid]);

  // Main channel messages (excluding thread replies)
  const mainMessages = useMemo(
    () => messages.filter((m) => !m.threadId),
    [messages]
  );

  // Thread replies derived from loaded channel messages (plus live lookup for moved threads)
  const activeThread = threads.find((t) => t.id === activeThreadId) || null;
  useEffect(() => {
    if (!activeThreadId) {
      setThreadMessages([]);
      return;
    }
    setThreadMessages(messages.filter((m) => m.threadId === activeThreadId));
  }, [activeThreadId, messages]);

  const pinnedMessages = useMemo(
    () => mainMessages.filter((m) => m.pinned && !m.deleted),
    [mainMessages]
  );

  const channelMedia = useMemo(() => {
    const items: Array<{ id: string; url: string; kind: 'image' | 'video'; name: string; sender: string; msgId: string }> = [];
    for (const m of mainMessages) {
      if (m.deleted) continue;
      if (m.attachments && m.attachments.length > 0) {
        for (const a of m.attachments) {
          if (a.kind === 'image' || a.kind === 'video') {
            items.push({ id: a.id, url: a.url, kind: a.kind, name: a.name, sender: m.senderName, msgId: m.id });
          }
        }
      } else if (m.mediaUrl && (m.mediaType === 'image' || m.mediaType === 'video')) {
        items.push({
          id: m.id,
          url: m.mediaUrl,
          kind: m.mediaType,
          name: m.fileName || 'Media',
          sender: m.senderName,
          msgId: m.id,
        });
      }
    }
    return items.reverse();
  }, [mainMessages]);

  const channelFiles = useMemo(() => {
    const items: Array<{ id: string; url: string; name: string; size?: number; sender: string; createdAt: string }> = [];
    for (const m of mainMessages) {
      if (m.deleted) continue;
      if (m.attachments && m.attachments.length > 0) {
        for (const a of m.attachments) {
          if (a.kind === 'file' || a.kind === 'audio') {
            items.push({ id: a.id, url: a.url, name: a.name, size: a.sizeBytes, sender: m.senderName, createdAt: m.createdAt });
          }
        }
      } else if (m.mediaUrl && (m.mediaType === 'file' || m.mediaType === 'audio')) {
        items.push({
          id: m.id,
          url: m.mediaUrl,
          name: m.fileName || (m.mediaType === 'audio' ? 'Notatka głosowa' : 'Plik'),
          size: m.fileSize,
          sender: m.senderName,
          createdAt: m.createdAt,
        });
      }
    }
    return items.reverse();
  }, [mainMessages]);

  const channelThreads = useMemo(
    () => threads.filter((t) => t.channelId === activeChannelId),
    [threads, activeChannelId]
  );

  const flaggedMessages = useMemo(
    () => mainMessages.filter((m) => m.flaggedForReview && !m.deleted),
    [mainMessages]
  );

  const viewingMembers = useMemo(() => {
    const now = Date.now();
    return members.filter((m) => {
      if (m.uid === currentUser.uid) return false;
      if (m.showActivity === false || m.presenceStatus === 'invisible') return false;
      if (m.viewingChannelId !== activeChannelId) return false;
      return m.viewingAt && now - Date.parse(m.viewingAt) < 120_000;
    });
  }, [members, activeChannelId, currentUser.uid]);

  const typingMembers = useMemo(() => {
    const now = Date.now();
    return members.filter(
      (m) =>
        m.uid !== currentUser.uid &&
        m.typingChannelId === activeChannelId &&
        m.typingAt &&
        now - Date.parse(m.typingAt) < 8_000
    );
  }, [members, activeChannelId, currentUser.uid]);

  const onlineMembers = useMemo(() => {
    const now = Date.now();
    return members.filter((m) => {
      if (m.showActivity === false || m.presenceStatus === 'invisible') return false;
      if (m.uid === currentUser.uid) return true;
      return m.lastVisitedAt && now - Date.parse(m.lastVisitedAt) < 10 * 60_000;
    });
  }, [members, currentUser.uid]);

  const blockedWords = useMemo(
    () => (settings?.automations?.blockedWords || []).map((w) => w.trim().toLowerCase()).filter(Boolean),
    [settings?.automations?.blockedWords]
  );

  const checkBlockedWords = (text: string): string | null => {
    if (isStaff || blockedWords.length === 0) return null;
    const lower = text.toLowerCase();
    for (const w of blockedWords) {
      if (w && lower.includes(w)) return w;
    }
    return null;
  };

  // Mention autocomplete candidates
  const mentionSuggestions = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    type MentionOption = { id: string; handle: string; label: string; avatarUrl?: string; isRole: boolean };
    const roleItems: MentionOption[] = [
      { id: 'role-everyone', handle: 'everyone', label: isPl ? 'Wszyscy członkowie' : 'All members', isRole: true },
      { id: 'role-admin', handle: 'admin', label: isPl ? 'Administratorzy' : 'Admins', isRole: true },
      { id: 'role-moderator', handle: 'moderator', label: isPl ? 'Moderatorzy' : 'Moderators', isRole: true },
      ...customRoles.map((r) => ({ id: `role-${r.id}`, handle: r.name.replace(/\s+/g, '_'), label: r.name, isRole: true })),
    ].filter((r) => !q || r.handle.toLowerCase().includes(q) || r.label.toLowerCase().includes(q));

    const userItems: MentionOption[] = members
      .filter((m) => m.uid !== currentUser.uid)
      .filter((m) => !q || m.handle.toLowerCase().includes(q) || m.displayName.toLowerCase().includes(q))
      .slice(0, 6)
      .map((m) => ({
        id: m.uid,
        handle: m.handle,
        label: m.displayName,
        avatarUrl: m.avatarUrl,
        isRole: false,
      }));

    return [...roleItems.slice(0, 4), ...userItems];
  }, [mentionQuery, members, customRoles, currentUser.uid, isPl]);

  const handleDraftChange = (val: string) => {
    setDraft(val);
    const match = val.match(/(?:^|\s)@([a-zA-Z0-9._-]*)$/);
    setMentionQuery(match ? match[1] : null);
    if (!activeChannelId || !myMember) return;
    void setMemberTyping(circle.id, currentUser.uid, activeChannelId);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      void setMemberTyping(circle.id, currentUser.uid, null);
    }, 3500);
  };

  const insertMention = (handle: string) => {
    const next = draft.replace(/@([a-zA-Z0-9._-]*)$/, `@${handle} `);
    setDraft(next);
    setMentionQuery(null);
    textareaRef.current?.focus();
  };

  const wrapSelection = (prefix: string, suffix = prefix, placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      setDraft((d) => `${d}${prefix}${placeholder}${suffix}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = draft.slice(start, end) || placeholder;
    const next = `${draft.slice(0, start)}${prefix}${selected}${suffix}${draft.slice(end)}`;
    setDraft(next);
    window.setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    }, 0);
  };

  const queueFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const toAdd: PendingAttachment[] = [];
    for (const file of Array.from(fileList)) {
      if (pendingAttachments.length + toAdd.length >= 6) {
        showToast(isPl ? 'Maksymalnie 6 załączników w jednej wiadomości.' : 'Max 6 files per message.', 'warning');
        break;
      }
      const err = validateCircleFile(file);
      if (err) {
        showToast(err, 'error');
        continue;
      }
      const kind = getAttachmentKind(file);
      toAdd.push({
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        kind,
        previewUrl: kind === 'image' ? URL.createObjectURL(file) : undefined,
      });
    }
    if (toAdd.length > 0) setPendingAttachments((prev) => [...prev, ...toAdd]);
  };

  const removeQueuedAttachment = (id: string) => {
    setPendingAttachments((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeChannel || !canPostHere || sending) return;
    const text = draft.trim();
    if (!text && pendingAttachments.length === 0) return;

    if (slowModeRemaining > 0 && !isStaff) {
      showToast(
        isPl ? `Tryb spowolniony: odczekaj ${slowModeRemaining}s.` : `Slow mode: wait ${slowModeRemaining}s.`,
        'warning'
      );
      return;
    }

    const badWord = checkBlockedWords(text);
    if (badWord) {
      showToast(
        isPl
          ? `Wiadomość zawiera zablokowane słowo („${badWord}”) i nie została wysłana.`
          : `Message contains a blocked word ("${badWord}").`,
        'error'
      );
      return;
    }

    setSending(true);
    try {
      if (editingMsg) {
        await editCircleMessage(editingMsg.id, text);
        setEditingMsg(null);
        setDraft('');
        showToast(isPl ? 'Wiadomość zaktualizowana.' : 'Message updated.', 'success');
      } else {
        const uploaded: CircleMessageAttachment[] = [];
        for (const item of pendingAttachments) {
          if (item.kind === 'image') {
            const url = await uploadCircleImageFile(item.file, circle.id, 'chat');
            uploaded.push({
              id: item.id,
              name: item.file.name,
              url,
              mimeType: item.file.type || 'image/jpeg',
              sizeBytes: item.file.size,
              kind: 'image',
            });
          } else {
            const res = await uploadCircleFileBinary(item.file, circle.id, 'chat-files');
            uploaded.push({
              id: item.id,
              name: item.file.name,
              url: res.url,
              mimeType: item.file.type || 'application/octet-stream',
              sizeBytes: item.file.size,
              kind: item.kind,
              storagePath: res.storagePath,
            });
          }
        }

        const { mentions, roleMentions } = extractMentionsAndRoles(text, members, customRoleNames);
        const firstAtt = uploaded[0];

        await sendCircleMessage({
          circleId: circle.id,
          circleName: circle.name,
          channelId: activeChannel.id,
          channelType: activeChannel.type,
          channelName: activeChannel.name,
          senderId: currentUser.uid,
          senderName: currentUser.displayName,
          senderHandle: currentUser.handle,
          senderAvatarUrl: currentUser.avatarUrl,
          senderAvatarPreset: currentUser.avatarPreset,
          text,
          mediaUrl: firstAtt?.url,
          mediaType: firstAtt?.kind,
          attachments: uploaded.length > 0 ? uploaded : undefined,
          replyToId: replyTo?.id,
          replyPreview: replyTo ? `${replyTo.senderName}: ${(replyTo.text || '[załącznik]').slice(0, 90)}` : undefined,
          mentions,
          roleMentions,
          memberListForMentions: members,
        });

        pendingAttachments.forEach((p) => {
          if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
        });
        setPendingAttachments([]);
        setDraft('');
        setReplyTo(null);
        setMentionQuery(null);
        setLastSentAtByChannel((prev) => ({ ...prev, [activeChannel.id]: Date.now() }));
        void setMemberTyping(circle.id, currentUser.uid, null);
        window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : isPl ? 'Nie udało się wysłać wiadomości.' : 'Send failed.',
        'error'
      );
    } finally {
      setSending(false);
    }
  };

  const toggleRecording = async () => {
    if (!activeChannel || !canPostHere) return;
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      if (recordIntervalRef.current) window.clearInterval(recordIntervalRef.current);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      recordIntervalRef.current = window.setInterval(() => {
        setRecordSeconds(Math.floor((Date.now() - recordStartRef.current) / 1000));
      }, 500);
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordIntervalRef.current) window.clearInterval(recordIntervalRef.current);
        const durationSec = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
        try {
          setSending(true);
          const { url } = await uploadCircleFileBinary(file, circle.id, 'voice');
          await sendCircleMessage({
            circleId: circle.id,
            circleName: circle.name,
            channelId: activeChannel.id,
            channelType: activeChannel.type,
            channelName: activeChannel.name,
            senderId: currentUser.uid,
            senderName: currentUser.displayName,
            senderHandle: currentUser.handle,
            senderAvatarUrl: currentUser.avatarUrl,
            text: '',
            mediaUrl: url,
            mediaType: 'audio',
            voiceDurationSec: durationSec,
          });
          showToast(isPl ? 'Wysłano notatkę głosową.' : 'Voice note sent.', 'success');
        } catch (err) {
          showToast(err instanceof Error ? err.message : isPl ? 'Błąd nagrania.' : 'Voice upload failed.', 'error');
        } finally {
          setSending(false);
          setRecordSeconds(0);
        }
      };
      recorderRef.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      showToast(isPl ? 'Brak dostępu do mikrofonu.' : 'Microphone access denied.', 'error');
    }
  };

  const handleDeleteMessage = async (msg: CircleMessageRecord) => {
    await deleteCircleMessage(msg.id);
    if (isStaff && msg.senderId !== currentUser.uid) {
      await logCircleChatModeration({
        circleId: circle.id,
        actorId: currentUser.uid,
        actorName: currentUser.displayName,
        actorRole: myMember?.role || 'moderator',
        action: 'delete_message',
        targetId: msg.id,
        summary: `Usunięto wiadomość od ${msg.senderName} w #${activeChannel?.name || ''}`,
      });
    }
    showToast(isPl ? 'Wiadomość usunięta.' : 'Message deleted.', 'info');
  };

  const handleForwardSubmit = async () => {
    if (!forwardMsg || !forwardChannelId) return;
    const targetCh = visibleChannels.find((c) => c.id === forwardChannelId);
    if (!targetCh) return;
    try {
      await sendCircleMessage({
        circleId: circle.id,
        circleName: circle.name,
        channelId: targetCh.id,
        channelType: targetCh.type,
        channelName: targetCh.name,
        senderId: currentUser.uid,
        senderName: currentUser.displayName,
        senderHandle: currentUser.handle,
        senderAvatarUrl: currentUser.avatarUrl,
        text: forwardMsg.text,
        mediaUrl: forwardMsg.mediaUrl,
        mediaType: forwardMsg.mediaType,
        attachments: forwardMsg.attachments,
        sharedFromId: forwardMsg.id,
        sharedFromChannelName: activeChannel?.name,
        sharedFromSenderName: forwardMsg.senderName,
      });
      setForwardMsg(null);
      setForwardChannelId('');
      showToast(isPl ? `Udostępniono w #${targetCh.name}.` : `Shared to #${targetCh.name}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : isPl ? 'Błąd udostępniania.' : 'Forward failed.', 'error');
    }
  };

  const handleOpenThreadForMessage = async (msg: CircleMessageRecord) => {
    const tid = await createOrOpenThread({
      circleId: circle.id,
      channelId: msg.channelId,
      rootMessageId: msg.id,
      rootSenderName: msg.senderName,
      rootTextPreview: msg.text || msg.fileName || (isPl ? 'Dyskusja' : 'Discussion'),
      createdBy: currentUser.uid,
    });
    setActiveThreadId(tid);
    setShowRightPanel(true);
  };

  const handleSendThreadReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || activeThread.closed || !threadDraft.trim() || !canPostHere) return;
    const badWord = checkBlockedWords(threadDraft);
    if (badWord) {
      showToast(isPl ? `Zablokowane słowo: „${badWord}”.` : `Blocked word: "${badWord}".`, 'error');
      return;
    }
    try {
      await addThreadReply({
        threadId: activeThread.id,
        circleId: circle.id,
        circleName: circle.name,
        channelId: activeThread.channelId,
        senderId: currentUser.uid,
        senderName: currentUser.displayName,
        senderHandle: currentUser.handle,
        senderAvatarUrl: currentUser.avatarUrl,
        text: threadDraft.trim(),
        participantIds: activeThread.participantIds,
        followerIds: activeThread.followerIds,
      });
      setThreadDraft('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : isPl ? 'Błąd odpowiedzi.' : 'Reply failed.', 'error');
    }
  };

  const handleMoveThread = async () => {
    if (!activeThread || !moveThreadTarget || moveThreadTarget === activeThread.channelId) return;
    await moveThreadToChannel(activeThread.id, moveThreadTarget);
    const targetCh = visibleChannels.find((c) => c.id === moveThreadTarget);
    showToast(
      isPl ? `Przeniesiono wątek do #${targetCh?.name || 'kanału'}.` : `Thread moved to #${targetCh?.name || 'channel'}.`,
      'success'
    );
    setMoveThreadTarget('');
  };

  const toggleFavoriteChannel = async (chId: string) => {
    const next = favoriteIds.has(chId)
      ? Array.from(favoriteIds).filter((id) => id !== chId)
      : [...Array.from(favoriteIds), chId];
    await updateMyMembershipPrefs(circle.id, currentUser.uid, { favoriteChannelIds: next }).catch(() => {});
  };

  const toggleBlockUser = async (targetUid: string) => {
    const blocked = blockedUserIds.has(targetUid);
    const next = blocked
      ? Array.from(blockedUserIds).filter((id) => id !== targetUid)
      : [...Array.from(blockedUserIds), targetUid];
    await updateMyMembershipPrefs(circle.id, currentUser.uid, { blockedUserIds: next }).catch(() => {});
    showToast(
      blocked
        ? isPl ? 'Odblokowano użytkownika w czacie.' : 'User unblocked.'
        : isPl ? 'Zablokowano wiadomości tego użytkownika.' : 'User muted locally.',
      'info'
    );
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChName.trim()) return;
    try {
      const id = await createCircleChannel({
        circleId: circle.id,
        name: newChName.trim(),
        description: newChDesc.trim(),
        topic: newChTopic.trim(),
        categoryGroup: newChGroup.trim() || undefined,
        type: newChType,
        visibility: newChVisibility,
        postingPolicy: newChType === 'announcements' ? 'staff' : newChPolicy,
        readonly: newChReadonly,
        inviteOnly: newChInviteOnly || newChType === 'private',
        slowModeSec: newChSlowMode,
        order: channels.length + 1,
        createdBy: currentUser.uid,
      });
      setActiveChannelId(id);
      setShowNewChannel(false);
      setNewChName('');
      setNewChDesc('');
      setNewChTopic('');
      setNewChGroup('');
      setNewChType('custom');
      setNewChVisibility('all');
      setNewChPolicy('all');
      setNewChReadonly(false);
      setNewChInviteOnly(false);
      setNewChSlowMode(0);
      showToast(isPl ? 'Utworzono nowy kanał.' : 'Channel created.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : isPl ? 'Błąd tworzenia kanału.' : 'Failed.', 'error');
    }
  };

  const jumpToMessage = (channelId: string, msgId: string) => {
    if (channelId !== activeChannelId) {
      setActiveChannelId(channelId);
    }
    setPendingJumpMsgId(msgId);
  };

  const renderChannelRow = (ch: CircleChannelRecord) => {
    const isActive = ch.id === activeChannelId;
    const isFav = favoriteIds.has(ch.id);
    const muted = isChannelMutedNow(ch.id);
    const unread = unreadChannelIds.has(ch.id);
    const live = activeVoiceByChannel.get(ch.id);

    return (
      <div
        key={ch.id}
        className={`group flex items-center gap-1 rounded-xl px-2 py-1.5 transition ${
          isActive
            ? 'bg-[var(--vc-violet)]/15 text-[var(--vc-text)]'
            : 'text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)]'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setActiveChannelId(ch.id);
            setActiveThreadId(null);
          }}
          className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
        >
          <span className={isActive ? 'text-[var(--vc-violet)] dark:text-[#C4B5FD]' : 'opacity-80'}>
            {renderChannelIcon(ch, 'h-3.5 w-3.5 shrink-0')}
          </span>
          <span className={`truncate text-[13px] ${unread || isActive ? 'font-semibold text-[var(--vc-text)]' : 'font-medium'}`}>
            {ch.name}
          </span>
          {ch.readonly && <Eye className="h-3 w-3 shrink-0 opacity-60" />}
          {muted && <BellOff className="h-3 w-3 shrink-0 opacity-60" />}
          {live && live.count > 0 && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-md bg-[var(--vc-success)]/15 px-1.5 py-0.5 text-[9px] font-bold text-[var(--vc-success)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--vc-success)] animate-pulse" />
              {live.count}
            </span>
          )}
          {unread && !(live && live.count > 0) && (
            <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-[var(--vc-violet)]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => void toggleFavoriteChannel(ch.id)}
          title={isFav ? (isPl ? 'Usuń z ulubionych' : 'Unfavorite') : isPl ? 'Dodaj do ulubionych' : 'Favorite'}
          className={`shrink-0 rounded-md p-0.5 transition cursor-pointer ${
            isFav ? 'text-[#FBBF24] opacity-100' : 'opacity-0 group-hover:opacity-70 hover:!opacity-100'
          }`}
        >
          <Star className={`h-3 w-3 ${isFav ? 'fill-current' : ''}`} />
        </button>
      </div>
    );
  };

  if (!myMember) {
    return (
      <div className="vc-card p-8 text-center">
        <Lock className="mx-auto h-8 w-8 text-[var(--vc-violet)]" />
        <p className="mt-3 text-[15px] font-semibold text-[var(--vc-text)]">
          {isPl ? 'Czat grupowy jest dostępny dla członków' : 'Group chat is for members'}
        </p>
        <p className="mt-1 text-[13px] text-[var(--vc-text-secondary)]">
          {isPl ? 'Dołącz do społeczności, aby rozmawiać na kanałach.' : 'Join this community to access channels.'}
        </p>
      </div>
    );
  }

  const forwardableChannels = visibleChannels.filter(
    (c) => c.id !== activeChannelId && (!c.readonly || isStaff) && (c.postingPolicy !== 'staff' || isStaff)
  );
  const myPresence: CirclePresenceStatus = myMember.presenceStatus || 'online';

  return (
    <div className="vc-card overflow-hidden flex flex-col lg:flex-row min-h-[680px] h-[calc(100vh-200px)] max-h-[900px]">
      {/* LEFT CHANNELS SIDEBAR */}
      {showLeftSidebar && (
        <aside className="flex w-full lg:w-[260px] shrink-0 flex-col border-b lg:border-b-0 lg:border-r border-[var(--vc-border)] bg-[var(--vc-sidebar)]">
          <div className="border-b border-[var(--vc-border)] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-[13px] font-semibold text-[var(--vc-text)]">
                  {isPl ? 'Kanały czatu' : 'Chat channels'}
                </h3>
                {unreadChannelIds.size > 0 && (
                  <p className="text-[11px] font-medium text-[var(--vc-violet)] dark:text-[#C4B5FD]">
                    {unreadChannelIds.size} {isPl ? 'nieprzeczytanych' : 'unread'}
                  </p>
                )}
              </div>
              {isStaff && (
                <button
                  type="button"
                  onClick={() => setShowNewChannel(true)}
                  title={isPl ? 'Nowy kanał' : 'New channel'}
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--vc-violet)]/15 text-[var(--vc-violet)] dark:text-[#C4B5FD] hover:bg-[var(--vc-violet)]/25 transition cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--vc-text-secondary)]" />
              <input
                value={channelSearch}
                onChange={(e) => setChannelSearch(e.target.value)}
                placeholder={isPl ? 'Szukaj kanału...' : 'Find channel...'}
                className="h-8 w-full rounded-lg border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] pl-8 pr-2 text-[12px] text-[var(--vc-text)] placeholder:text-[var(--vc-text-secondary)]"
              />
            </div>

            <div className="flex items-center gap-1 text-[10px]">
              {(
                [
                  { id: 'order', pl: 'Domyślnie', en: 'Order' },
                  { id: 'activity', pl: 'Aktywność', en: 'Active' },
                  { id: 'category', pl: 'Kategorie', en: 'Group' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setChannelSort(opt.id)}
                  className={`flex-1 rounded-md px-1.5 py-1 font-medium transition cursor-pointer ${
                    channelSort === opt.id
                      ? 'bg-[var(--vc-surface-secondary)] text-[var(--vc-text)]'
                      : 'text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                  }`}
                >
                  {isPl ? opt.pl : opt.en}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
            {pinnedChannels.length > 0 && (
              <div className="space-y-0.5">
                <p className="px-2 pb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                  <Pin className="h-2.5 w-2.5" />
                  {isPl ? 'Przypięte' : 'Pinned'}
                </p>
                {pinnedChannels.map(renderChannelRow)}
              </div>
            )}

            {favoriteChannels.length > 0 && (
              <div className="space-y-0.5">
                <p className="px-2 pb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                  <Star className="h-2.5 w-2.5 text-[#FBBF24]" />
                  {isPl ? 'Ulubione' : 'Favorites'}
                </p>
                {favoriteChannels.map(renderChannelRow)}
              </div>
            )}

            {groupedChannels.map(([group, list]) => (
              <div key={group} className="space-y-0.5">
                <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                  {group}
                </p>
                {list.map(renderChannelRow)}
              </div>
            ))}
          </div>

          {/* My Presence / Status Bar */}
          <div className="border-t border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/55 p-2.5 space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative">
                <AuroraUserAvatar src={currentUser.avatarUrl} name={currentUser.displayName} size="sm" />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--vc-sidebar)] ${PRESENCE_META[myPresence].dot}`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-semibold text-[var(--vc-text)]">
                  {currentUser.displayName}
                </p>
                <select
                  value={myPresence}
                  onChange={(e) => {
                    const next = e.target.value as CirclePresenceStatus;
                    void updateMyMembershipPrefs(circle.id, currentUser.uid, {
                      presenceStatus: next,
                      dndEnabled: next === 'dnd',
                    });
                  }}
                  className="bg-transparent text-[10px] font-medium text-[var(--vc-text-secondary)] focus:outline-none cursor-pointer"
                >
                  {(Object.keys(PRESENCE_META) as CirclePresenceStatus[]).map((st) => (
                    <option key={st} value={st} className="bg-[var(--vc-card)] text-[var(--vc-text)]">
                      {isPl ? PRESENCE_META[st].pl : PRESENCE_META[st].en}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                title={myMember.dndEnabled ? (isPl ? 'Wyłącz DND' : 'Disable DND') : isPl ? 'Nie przeszkadzać' : 'Do not disturb'}
                onClick={() =>
                  void updateMyMembershipPrefs(circle.id, currentUser.uid, {
                    dndEnabled: !myMember.dndEnabled,
                    presenceStatus: !myMember.dndEnabled ? 'dnd' : 'online',
                  })
                }
                className={`rounded-lg p-1.5 transition cursor-pointer ${
                  myMember.dndEnabled
                    ? 'bg-[#F87171]/15 text-[#F87171]'
                    : 'text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title={
                  myMember.showActivity !== false
                    ? isPl ? 'Ukryj moją aktywność' : 'Hide my activity'
                    : isPl ? 'Pokazuj moją aktywność' : 'Show my activity'
                }
                onClick={() =>
                  void updateMyMembershipPrefs(circle.id, currentUser.uid, {
                    showActivity: myMember.showActivity === false,
                  })
                }
                className="rounded-lg p-1.5 text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer"
              >
                {myMember.showActivity === false ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            <input
              value={statusTextDraft}
              onChange={(e) => setStatusTextDraft(e.target.value)}
              onBlur={() => {
                if (statusTextDraft !== (myMember.customStatusText || '')) {
                  void updateMyMembershipPrefs(circle.id, currentUser.uid, {
                    customStatusText: statusTextDraft.trim().slice(0, 60),
                  });
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              placeholder={isPl ? 'Ustaw własny status...' : 'Set custom status...'}
              maxLength={60}
              className="h-7 w-full rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-2 text-[11px] text-[var(--vc-text)] placeholder:text-[var(--vc-text-secondary)]"
            />
          </div>
        </aside>
      )}

      {/* CENTER CHAT STAGE */}
      <div className="flex min-w-0 flex-1 flex-col bg-[var(--vc-card)]">
        {/* Channel Header */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--vc-border)] px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLeftSidebar((v) => !v)}
              title={isPl ? 'Pokaż/ukryj kanały' : 'Toggle channels'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--vc-border)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            {activeChannel && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--vc-violet)] dark:text-[#C4B5FD]">
                    {renderChannelIcon(activeChannel, 'h-4 w-4')}
                  </span>
                  <h2 className="truncate text-[15px] font-semibold text-[var(--vc-text)]">
                    {activeChannel.name}
                  </h2>
                  {activeChannel.slowModeSec ? (
                    <span
                      title={isPl ? `Tryb spowolniony: ${activeChannel.slowModeSec}s` : `Slow mode: ${activeChannel.slowModeSec}s`}
                      className="inline-flex items-center gap-1 rounded-md bg-[var(--vc-surface-secondary)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--vc-text-secondary)]"
                    >
                      <Clock className="h-2.5 w-2.5" />
                      {activeChannel.slowModeSec}s
                    </span>
                  ) : null}
                  {activeChannel.readonly && (
                    <span className="rounded-md bg-[#648BFF]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#648BFF]">
                      {isPl ? 'Odczyt' : 'Read-only'}
                    </span>
                  )}
                </div>
                {(activeChannel.topic || activeChannel.description) && (
                  <p className="truncate text-[11px] text-[var(--vc-text-secondary)]">
                    {activeChannel.topic || activeChannel.description}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {activeChannelVoice && (
              <button
                type="button"
                onClick={() => onOpenVoiceTab?.(activeChannelVoice.room.id)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--vc-success)]/15 px-2.5 text-[11px] font-semibold text-[var(--vc-success)] hover:bg-[var(--vc-success)]/25 transition cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline truncate max-w-[120px]">{activeChannelVoice.room.title}</span>
                <span className="tabular-nums">{activeChannelVoice.count}</span>
              </button>
            )}

            {viewingMembers.length > 0 && (
              <span
                title={viewingMembers.map((m) => m.displayName).join(', ')}
                className="hidden sm:inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--vc-border)] px-2 text-[11px] text-[var(--vc-text-secondary)]"
              >
                <Eye className="h-3 w-3 text-[var(--vc-success)]" />
                {viewingMembers.length}
              </span>
            )}

            <button
              type="button"
              onClick={() => setShowGlobalSearch(true)}
              title={isPl ? 'Szukaj we wszystkich kanałach' : 'Global search'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vc-border)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>

            {activeChannel && (
              <button
                type="button"
                onClick={() => setShowChannelSettings(true)}
                title={isPl ? 'Ustawienia kanału i powiadomień' : 'Channel settings'}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vc-border)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer"
              >
                {isChannelMutedNow(activeChannel.id) ? (
                  <BellOff className="h-4 w-4 text-[var(--vc-warning)]" />
                ) : (
                  <Settings className="h-4 w-4" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowRightPanel((v) => !v)}
              title={isPl ? 'Pokaż/ukryj panel boczny' : 'Toggle info panel'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vc-border)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer"
            >
              <PanelRight className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Pinned message cycler */}
        {pinnedMessages.length > 0 && (
          <div className="flex items-center justify-between gap-2 border-b border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/60 px-4 py-1.5 text-[12px]">
            <button
              type="button"
              onClick={() => {
                const target = pinnedMessages[pinnedIndex % pinnedMessages.length];
                if (target) jumpToMessage(target.channelId, target.id);
              }}
              className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
            >
              <Pin className="h-3.5 w-3.5 shrink-0 text-[var(--vc-warning)]" />
              <span className="font-semibold text-[var(--vc-text)] shrink-0">
                {pinnedMessages[pinnedIndex % pinnedMessages.length]?.senderName}:
              </span>
              <span className="truncate text-[var(--vc-text-secondary)]">
                {pinnedMessages[pinnedIndex % pinnedMessages.length]?.text ||
                  (isPl ? '[Załącznik]' : '[Attachment]')}
              </span>
            </button>
            {pinnedMessages.length > 1 && (
              <button
                type="button"
                onClick={() => setPinnedIndex((i) => (i + 1) % pinnedMessages.length)}
                className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-[var(--vc-violet)] hover:bg-[var(--vc-violet)]/10 cursor-pointer"
              >
                {(pinnedIndex % pinnedMessages.length) + 1}/{pinnedMessages.length}
              </button>
            )}
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-2">
          {hasMoreMessages && (
            <div className="flex justify-center pb-2">
              <button
                type="button"
                onClick={() => setMsgLimit((n) => n + 60)}
                className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-4 py-1.5 text-[11px] font-medium text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer"
              >
                {isPl ? 'Załaduj starsze wiadomości' : 'Load older messages'}
              </button>
            </div>
          )}

          {mainMessages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--vc-violet)]/15 text-[var(--vc-violet)]">
                <MessageSquare className="h-6 w-6" />
              </div>
              <p className="mt-3 text-[14px] font-semibold text-[var(--vc-text)]">
                {isPl ? 'Brak wiadomości na tym kanale' : 'No messages here yet'}
              </p>
              <p className="mt-1 text-[12px] text-[var(--vc-text-secondary)]">
                {isPl ? 'Rozpocznij rozmowę pierwszą wiadomością.' : 'Start the conversation.'}
              </p>
            </div>
          ) : (
            mainMessages.map((msg, idx) => {
              const prev = idx > 0 ? mainMessages[idx - 1] : null;
              const showDateSep = !prev || !isSameDay(prev.createdAt, msg.createdAt);
              const isMine = msg.senderId === currentUser.uid;
              const isSaved = (msg.savedBy || []).includes(currentUser.uid);
              const isBlocked = !isMine && blockedUserIds.has(msg.senderId) && !revealedBlockedIds.has(msg.id);
              const linkedThread = threads.find((t) => t.rootMessageId === msg.id);
              const reactionGroups = new Map<string, string[]>();
              Object.entries(msg.reactions || {}).forEach(([uid, emoji]) => {
                reactionGroups.set(emoji, [...(reactionGroups.get(emoji) || []), uid]);
              });

              const msgAttachments: CircleMessageAttachment[] =
                msg.attachments && msg.attachments.length > 0
                  ? msg.attachments
                  : msg.mediaUrl
                    ? [
                        {
                          id: `${msg.id}-single`,
                          name: msg.fileName || (msg.mediaType === 'audio' ? 'Notatka głosowa' : 'Załącznik'),
                          url: msg.mediaUrl,
                          mimeType: msg.fileMime || '',
                          sizeBytes: msg.fileSize || 0,
                          kind: msg.mediaType || 'file',
                        },
                      ]
                    : [];

              return (
                <React.Fragment key={msg.id}>
                  {showDateSep && (
                    <div className="my-3 flex items-center gap-3">
                      <div className="h-px flex-1 bg-[var(--vc-border)]" />
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                        {formatDayLabel(msg.createdAt, isPl)}
                      </span>
                      <div className="h-px flex-1 bg-[var(--vc-border)]" />
                    </div>
                  )}

                  <div
                    id={`vc-msg-${msg.id}`}
                    className={`group relative rounded-2xl px-3 py-2.5 transition ${
                      highlightedMsgId === msg.id
                        ? 'bg-[var(--vc-violet)]/15 ring-1 ring-[var(--vc-violet)]/50'
                        : msg.important
                          ? 'bg-[#FBBF24]/[0.07] ring-1 ring-[#FBBF24]/25'
                          : 'hover:bg-[var(--vc-surface-secondary)]/55'
                    }`}
                  >
                    {isBlocked ? (
                      <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--vc-text-secondary)]">
                        <span>{isPl ? `Ukryto wiadomość od zablokowanego użytkownika (${msg.senderName}).` : `Hidden message from ${msg.senderName}.`}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedBlockedIds((prevSet) => {
                              const next = new Set(prevSet);
                              next.add(msg.id);
                              return next;
                            })
                          }
                          className="text-[11px] font-medium text-[var(--vc-violet)] hover:underline cursor-pointer"
                        >
                          {isPl ? 'Pokaż' : 'Show'}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start gap-3">
                        <AuroraUserAvatar src={msg.senderAvatarUrl} name={msg.senderName} size="sm" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                            <span className="font-semibold text-[var(--vc-text)]">{msg.senderName}</span>
                            <span className="text-[11px] text-[var(--vc-text-secondary)]">@{msg.senderHandle}</span>
                            <span className="font-mono text-[10px] tabular-nums text-[var(--vc-text-secondary)]">
                              {new Date(msg.createdAt).toLocaleTimeString(isPl ? 'pl-PL' : 'en-US', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {msg.edited && (
                              <span className="text-[10px] text-[var(--vc-text-secondary)]">
                                ({isPl ? 'edytowano' : 'edited'})
                              </span>
                            )}
                            {msg.pinned && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[var(--vc-warning)]">
                                <Pin className="h-2.5 w-2.5" />
                                {isPl ? 'Przypięto' : 'Pinned'}
                              </span>
                            )}
                            {msg.important && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#D97706] dark:text-[#FBBF24]">
                                <Star className="h-2.5 w-2.5 fill-current" />
                                {isPl ? 'Ważne' : 'Important'}
                              </span>
                            )}
                            {msg.flaggedForReview && isStaff && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[var(--vc-danger)]">
                                <Flag className="h-2.5 w-2.5" />
                                {isPl ? 'Do sprawdzenia' : 'Flagged'}
                              </span>
                            )}
                          </div>

                          {msg.sharedFromChannelName && (
                            <div className="inline-flex items-center gap-1 rounded-md bg-[var(--vc-surface-secondary)] px-2 py-0.5 text-[10px] text-[var(--vc-text-secondary)]">
                              <Forward className="h-2.5 w-2.5" />
                              {isPl
                                ? `Przekazano z #${msg.sharedFromChannelName}${msg.sharedFromSenderName ? ` · ${msg.sharedFromSenderName}` : ''}`
                                : `Forwarded from #${msg.sharedFromChannelName}`}
                            </div>
                          )}

                          {msg.replyPreview && (
                            <button
                              type="button"
                              onClick={() => msg.replyToId && jumpToMessage(msg.channelId, msg.replyToId)}
                              className="flex items-center gap-1.5 rounded-lg bg-[var(--vc-surface-secondary)]/80 px-2.5 py-1 text-[11px] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer max-w-full"
                            >
                              <Reply className="h-3 w-3 shrink-0 text-[var(--vc-violet)]" />
                              <span className="truncate">{msg.replyPreview}</span>
                            </button>
                          )}

                          {msg.text && (
                            <CircleMessageFormatter
                              text={msg.text}
                              isPl={isPl}
                              knownRoleNames={customRoleNames}
                            />
                          )}

                          {msgAttachments.length > 0 && (
                            <div
                              className={`mt-1.5 grid gap-2 ${
                                msgAttachments.filter((a) => a.kind === 'image').length > 1
                                  ? 'grid-cols-2 max-w-lg'
                                  : 'grid-cols-1 max-w-md'
                              }`}
                            >
                              {msgAttachments.map((att) => {
                                if (att.kind === 'image') {
                                  return (
                                    <a
                                      key={att.id}
                                      href={sanitizeSafeMediaHref(att.url) || '#'}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="block overflow-hidden rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]"
                                    >
                                      <img
                                        src={att.url}
                                        alt={att.name}
                                        className="max-h-72 w-full object-cover transition hover:opacity-95"
                                      />
                                    </a>
                                  );
                                }
                                if (att.kind === 'video') {
                                  return (
                                    <video
                                      key={att.id}
                                      src={att.url}
                                      controls
                                      className="max-h-72 w-full rounded-xl border border-[var(--vc-border)] bg-black"
                                    />
                                  );
                                }
                                if (att.kind === 'audio') {
                                  return (
                                    <div
                                      key={att.id}
                                      className="flex flex-col gap-1 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-2.5"
                                    >
                                      <div className="flex items-center justify-between text-[11px] text-[var(--vc-text-secondary)]">
                                        <span className="inline-flex items-center gap-1 font-medium text-[var(--vc-text)]">
                                          <Mic className="h-3.5 w-3.5 text-[var(--vc-violet)]" />
                                          {isPl ? 'Notatka głosowa' : 'Voice note'}
                                        </span>
                                        {msg.voiceDurationSec ? (
                                          <span className="font-mono tabular-nums">
                                            {formatDuration(msg.voiceDurationSec)}
                                          </span>
                                        ) : null}
                                      </div>
                                      <audio src={att.url} controls className="h-8 w-full" />
                                    </div>
                                  );
                                }
                                return (
                                  <a
                                    key={att.id}
                                    href={sanitizeSafeMediaHref(att.url) || '#'}
                                    download={att.name}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 py-2.5 hover:border-[var(--vc-violet)]/50 transition"
                                  >
                                    <FileText className="h-5 w-5 shrink-0 text-[#648BFF]" />
                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-[12px] font-medium text-[var(--vc-text)]">
                                        {att.name}
                                      </p>
                                      {att.sizeBytes > 0 && (
                                        <p className="text-[10px] text-[var(--vc-text-secondary)]">
                                          {formatBytes(att.sizeBytes)}
                                        </p>
                                      )}
                                    </div>
                                    <Download className="h-4 w-4 shrink-0 text-[var(--vc-text-secondary)]" />
                                  </a>
                                );
                              })}
                            </div>
                          )}

                          {/* Reactions + Read receipts */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            {Array.from(reactionGroups.entries()).map(([emoji, uids]) => {
                              const reacted = uids.includes(currentUser.uid);
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() =>
                                    void toggleCircleMessageReaction(
                                      msg.id,
                                      currentUser.uid,
                                      emoji,
                                      msg.reactions?.[currentUser.uid]
                                    )
                                  }
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] transition cursor-pointer ${
                                    reacted
                                      ? 'border-[var(--vc-violet)]/50 bg-[var(--vc-violet)]/15 text-[var(--vc-text)]'
                                      : 'border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                                  }`}
                                >
                                  <span>{emoji}</span>
                                  <span className="tabular-nums font-medium">{uids.length}</span>
                                </button>
                              );
                            })}
                            {isMine && msg.readBy.length > 1 && (
                              <span
                                title={isPl ? `Przeczytano przez ${msg.readBy.length - 1} os.` : `Read by ${msg.readBy.length - 1}`}
                                className="inline-flex items-center gap-0.5 text-[10px] text-[var(--vc-text-secondary)] ml-1"
                              >
                                <CheckCheck className="h-3 w-3 text-[#648BFF]" />
                                {msg.readBy.length - 1}
                              </span>
                            )}
                          </div>

                          {/* Thread preview chip */}
                          {linkedThread && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveThreadId(linkedThread.id);
                                setShowRightPanel(true);
                              }}
                              className="mt-1 flex items-center gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/70 px-2.5 py-1.5 text-[11px] transition hover:border-[var(--vc-violet)]/50 cursor-pointer max-w-md"
                            >
                              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[var(--vc-violet)]" />
                              <span className="font-semibold text-[var(--vc-violet)] dark:text-[#C4B5FD]">
                                {linkedThread.repliesCount} {isPl ? 'odp.' : 'replies'}
                              </span>
                              {linkedThread.closed && (
                                <span className="rounded bg-[var(--vc-danger)]/15 px-1 text-[9px] text-[var(--vc-danger)]">
                                  {isPl ? 'Zamknięty' : 'Closed'}
                                </span>
                              )}
                              {linkedThread.lastReplyPreview && (
                                <span className="truncate text-[var(--vc-text-secondary)]">
                                  {linkedThread.lastReplySenderName}: {linkedThread.lastReplyPreview}
                                </span>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Floating Hover Toolbar */}
                    {!isBlocked && (
                      <div className="absolute right-2 -top-2.5 hidden group-hover:flex items-center gap-0.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-0.5 shadow-lg z-10">
                        <button
                          type="button"
                          onClick={() =>
                            setReactionMenuMsgId((cur) => (cur === msg.id ? null : msg.id))
                          }
                          title={isPl ? 'Reakcja' : 'React'}
                          className="rounded-lg px-1.5 py-1 text-[12px] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                        >
                          😊
                        </button>
                        <button
                          type="button"
                          onClick={() => setReplyTo(msg)}
                          title={isPl ? 'Odpowiedz' : 'Reply'}
                          className="rounded-lg p-1 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
                        >
                          <Reply className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOpenThreadForMessage(msg)}
                          title={isPl ? 'Otwórz wątek' : 'Thread'}
                          className="rounded-lg p-1 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(msg.text || msg.mediaUrl || '');
                            showToast(isPl ? 'Skopiowano treść.' : 'Copied.', 'success');
                          }}
                          title={isPl ? 'Kopiuj' : 'Copy'}
                          className="rounded-lg p-1 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        {forwardableChannels.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setForwardMsg(msg);
                              setForwardChannelId(forwardableChannels[0].id);
                            }}
                            title={isPl ? 'Udostępnij w innym kanale' : 'Forward'}
                            className="rounded-lg p-1 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
                          >
                            <Forward className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void toggleSaveCircleMessage(msg.id, currentUser.uid, isSaved)}
                          title={isSaved ? (isPl ? 'Usuń z zapisanych' : 'Unsave') : isPl ? 'Zapisz' : 'Save'}
                          className={`rounded-lg p-1 hover:bg-[var(--vs-surface-hover)] cursor-pointer ${
                            isSaved ? 'text-[#648BFF]' : 'text-[var(--vc-text-secondary)]'
                          }`}
                        >
                          <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                        {(isMine || isStaff) && (
                          <button
                            type="button"
                            onClick={() => void toggleImportantCircleMessage(msg.id, Boolean(msg.important))}
                            title={isPl ? 'Oznacz jako ważne' : 'Mark important'}
                            className={`rounded-lg p-1 hover:bg-[var(--vs-surface-hover)] cursor-pointer ${
                              msg.important ? 'text-[#FBBF24]' : 'text-[var(--vc-text-secondary)]'
                            }`}
                          >
                            <Star className={`h-3.5 w-3.5 ${msg.important ? 'fill-current' : ''}`} />
                          </button>
                        )}
                        {isStaff && (
                          <button
                            type="button"
                            onClick={() =>
                              void togglePinCircleMessage(msg.id, msg.pinned, {
                                circleId: circle.id,
                                circleName: circle.name,
                                channelName: activeChannel?.name || '',
                                actorId: currentUser.uid,
                                actorName: currentUser.displayName,
                                preview: msg.text || '[Załącznik]',
                                members,
                              })
                            }
                            title={msg.pinned ? (isPl ? 'Odepnij' : 'Unpin') : isPl ? 'Przypnij' : 'Pin'}
                            className={`rounded-lg p-1 hover:bg-[var(--vs-surface-hover)] cursor-pointer ${
                              msg.pinned ? 'text-[var(--vc-warning)]' : 'text-[var(--vc-text-secondary)]'
                            }`}
                          >
                            <Pin className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {isMine && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsg(msg);
                              setDraft(msg.text);
                              textareaRef.current?.focus();
                            }}
                            title={isPl ? 'Edytuj' : 'Edit'}
                            className="rounded-lg p-1 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {!isMine && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void flagCircleMessageForReview(
                                  msg.id,
                                  currentUser.uid,
                                  Boolean(msg.flaggedBy?.includes(currentUser.uid))
                                ).then(() =>
                                  showToast(isPl ? 'Oznaczono do weryfikacji.' : 'Flagged for review.', 'info')
                                )
                              }
                              title={isPl ? 'Oznacz do sprawdzenia' : 'Flag for review'}
                              className="rounded-lg p-1 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-warning)] cursor-pointer"
                            >
                              <Flag className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onReportMessage(msg.id)}
                              title={isPl ? 'Zgłoś' : 'Report'}
                              className="rounded-lg p-1 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-danger)] cursor-pointer"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleBlockUser(msg.senderId)}
                              title={isPl ? 'Ukryj użytkownika' : 'Mute user'}
                              className="rounded-lg p-1 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-danger)] cursor-pointer"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        {(isMine || isStaff) && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteMessage(msg)}
                            title={isPl ? 'Usuń' : 'Delete'}
                            className="rounded-lg p-1 text-[var(--vc-text-secondary)] hover:bg-[var(--vc-danger)]/15 hover:text-[var(--vc-danger)] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Expanded emoji picker popover */}
                    {reactionMenuMsgId === msg.id && (
                      <div className="absolute right-2 top-6 z-20 flex items-center gap-0.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-1 shadow-xl">
                        {QUICK_REACTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              void toggleCircleMessageReaction(
                                msg.id,
                                currentUser.uid,
                                emoji,
                                msg.reactions?.[currentUser.uid]
                              );
                              setReactionMenuMsgId(null);
                            }}
                            className="rounded-lg px-1.5 py-1 text-[15px] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </React.Fragment>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Typing indicator */}
        {typingMembers.length > 0 && (
          <div className="px-4 py-1 text-[11px] text-[var(--vc-text-secondary)] italic">
            {typingMembers.map((m) => m.displayName).join(', ')}{' '}
            {typingMembers.length === 1
              ? isPl ? 'pisze...' : 'is typing...'
              : isPl ? 'piszą...' : 'are typing...'}
          </div>
        )}

        {/* Composer */}
        <div className="relative border-t border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/40 p-3 space-y-2">
          {/* Mention autocomplete */}
          {mentionSuggestions.length > 0 && (
            <div className="absolute bottom-full left-3 right-3 mb-1.5 max-h-52 overflow-y-auto rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-1 shadow-xl z-20">
              {mentionSuggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => insertMention(item.handle)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                >
                  {item.isRole ? (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--vc-violet)]/15 text-[var(--vc-violet)] font-bold text-[11px]">
                      @
                    </span>
                  ) : (
                    <AuroraUserAvatar src={item.avatarUrl} name={item.label} size="xs" />
                  )}
                  <span className="font-semibold text-[var(--vc-text)]">@{item.handle}</span>
                  <span className="truncate text-[var(--vc-text-secondary)]">{item.label}</span>
                </button>
              ))}
            </div>
          )}

          {(replyTo || editingMsg) && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 py-1.5 text-[12px]">
              <span className="truncate text-[var(--vc-text-secondary)]">
                {editingMsg
                  ? isPl ? 'Edytujesz wiadomość' : 'Editing message'
                  : isPl
                    ? `Odpowiedź do ${replyTo?.senderName}: ${(replyTo?.text || '[załącznik]').slice(0, 60)}`
                    : `Replying to ${replyTo?.senderName}`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setReplyTo(null);
                  setEditingMsg(null);
                  if (editingMsg) setDraft('');
                }}
                className="text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {pendingAttachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {pendingAttachments.map((att) => (
                <div
                  key={att.id}
                  className="relative flex items-center gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 py-1.5 text-[11px]"
                >
                  {att.previewUrl ? (
                    <img src={att.previewUrl} alt={att.file.name} className="h-8 w-8 rounded-lg object-cover" />
                  ) : (
                    <Paperclip className="h-3.5 w-3.5 text-[#648BFF]" />
                  )}
                  <span className="max-w-[140px] truncate text-[var(--vc-text)]">{att.file.name}</span>
                  <button
                    type="button"
                    onClick={() => removeQueuedAttachment(att.id)}
                    className="text-[var(--vc-text-secondary)] hover:text-[var(--vc-danger)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {canPostHere ? (
            <form onSubmit={handleSend} className="space-y-2">
              {/* Formatting bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => wrapSelection('**', '**', isPl ? 'pogrubienie' : 'bold')}
                    title={isPl ? 'Pogrubienie' : 'Bold'}
                    className="rounded-lg p-1.5 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
                  >
                    <Bold className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => wrapSelection('*', '*', isPl ? 'kursywa' : 'italic')}
                    title={isPl ? 'Kursywa' : 'Italic'}
                    className="rounded-lg p-1.5 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
                  >
                    <Italic className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => wrapSelection('~~', '~~', isPl ? 'przekreślenie' : 'strike')}
                    title={isPl ? 'Przekreślenie' : 'Strikethrough'}
                    className="rounded-lg p-1.5 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
                  >
                    <Strikethrough className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => wrapSelection('`', '`', 'code')}
                    title={isPl ? 'Kod w linii' : 'Inline code'}
                    className="rounded-lg p-1.5 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => wrapSelection('```\n', '\n```', 'code')}
                    title={isPl ? 'Blok kodu' : 'Code block'}
                    className="rounded-lg px-1.5 py-1 text-[10px] font-mono font-semibold text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
                  >
                    {'</>'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft((d) => `${d}${d && !d.endsWith(' ') ? ' ' : ''}@`);
                      setMentionQuery('');
                      textareaRef.current?.focus();
                    }}
                    title={isPl ? 'Wspomnij @użytkownika lub rolę' : 'Mention'}
                    className="rounded-lg px-1.5 py-1 text-[12px] font-bold text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
                  >
                    @
                  </button>
                </div>

                {slowModeRemaining > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--vc-warning)]">
                    <Clock className="h-3 w-3" />
                    {isPl ? `Odczekaj ${slowModeRemaining}s` : `Wait ${slowModeRemaining}s`}
                  </span>
                )}
              </div>

              <div className="flex items-end gap-2">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    queueFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    queueFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  title={isPl ? 'Dodaj zdjęcia' : 'Add images'}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-violet)] cursor-pointer"
                >
                  <ImagePlus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title={isPl ? 'Dodaj pliki' : 'Attach files'}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text-secondary)] hover:text-[#648BFF] cursor-pointer"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void toggleRecording()}
                  title={recording ? (isPl ? 'Zatrzymaj i wyślij' : 'Stop & send') : isPl ? 'Nagraj głosówkę' : 'Voice note'}
                  className={`flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl border px-2.5 cursor-pointer transition ${
                    recording
                      ? 'border-[var(--vc-danger)] bg-[var(--vc-danger)]/15 text-[var(--vc-danger)]'
                      : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-violet)]'
                  }`}
                >
                  {recording ? (
                    <>
                      <Square className="h-3.5 w-3.5 fill-current" />
                      <span className="font-mono text-[11px] tabular-nums">{formatDuration(recordSeconds)}</span>
                    </>
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>

                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder={
                    isPl
                      ? `Napisz w #${activeChannel?.name || 'kanał'}... (Enter wysyła)`
                      : `Message #${activeChannel?.name || 'channel'}...`
                  }
                  className="min-h-[40px] max-h-32 flex-1 resize-none rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] px-3.5 py-2.5 text-[13px] text-[var(--vc-text)] placeholder:text-[var(--vc-text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--vc-violet)]/40"
                />

                <button
                  type="submit"
                  disabled={sending || (!draft.trim() && pendingAttachments.length === 0) || slowModeRemaining > 0}
                  className="vc-cta-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition disabled:opacity-45 cursor-pointer"
                >
                  {editingMsg ? <Check className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                </button>
              </div>
            </form>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] px-3.5 py-2.5 text-[12px] text-[var(--vc-text-secondary)]">
              <Lock className="h-4 w-4 shrink-0 text-[var(--vc-warning)]" />
              <span>
                {myMember.status === 'muted'
                  ? isPl ? 'Twoje konto jest wyciszone w tej społeczności.' : 'You are muted in this community.'
                  : activeChannel?.readonly
                    ? isPl ? 'Ten kanał jest tylko do odczytu.' : 'This channel is read-only.'
                    : activeChannel?.type === 'announcements'
                      ? isPl ? 'W tym kanale ogłoszenia publikują tylko uprawnione osoby.' : 'Only authorized staff can post announcements.'
                      : isPl ? 'Nie masz uprawnień do wysyłania wiadomości w tym kanale.' : 'You cannot post in this channel.'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT PANEL (Thread 2.0 OR Info / Media / Files / Threads / Members / Mod) */}
      {showRightPanel && (
        <aside className="flex w-full lg:w-[310px] shrink-0 flex-col border-t lg:border-t-0 lg:border-l border-[var(--vc-border)] bg-[var(--vc-sidebar)]">
          {activeThread ? (
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--vc-border)] px-3.5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-[var(--vc-text)]">
                    {isPl ? 'Wątek' : 'Thread'}: {activeThread.title}
                  </p>
                  <p className="text-[11px] text-[var(--vc-text-secondary)]">
                    {activeThread.repliesCount} {isPl ? 'odpowiedzi' : 'replies'} ·{' '}
                    {(activeThread.followerIds || []).length} {isPl ? 'obserwuje' : 'following'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveThreadId(null)}
                  className="rounded-lg p-1 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Thread controls */}
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--vc-border)] px-3 py-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const following = (activeThread.followerIds || []).includes(currentUser.uid);
                    void toggleFollowThread(activeThread.id, currentUser.uid, following);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-medium cursor-pointer ${
                    (activeThread.followerIds || []).includes(currentUser.uid)
                      ? 'border-[var(--vc-violet)]/50 bg-[var(--vc-violet)]/15 text-[var(--vc-violet)] dark:text-[#C4B5FD]'
                      : 'border-[var(--vc-border)] text-[var(--vc-text-secondary)]'
                  }`}
                >
                  <UserCheck className="h-3 w-3" />
                  {(activeThread.followerIds || []).includes(currentUser.uid)
                    ? isPl ? 'Obserwujesz' : 'Following'
                    : isPl ? 'Obserwuj' : 'Follow'}
                </button>
                {isStaff && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        void updateCircleThread(activeThread.id, { resolved: !activeThread.resolved, resolvedBy: currentUser.displayName })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--vc-border)] px-2 py-1 text-[var(--vc-text-secondary)] hover:text-[var(--vc-success)] cursor-pointer"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {activeThread.resolved ? (isPl ? 'Otwórz' : 'Reopen') : isPl ? 'Rozwiązany' : 'Resolve'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void updateCircleThread(activeThread.id, {
                          closed: !activeThread.closed,
                          closedBy: currentUser.displayName,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--vc-border)] px-2 py-1 text-[var(--vc-text-secondary)] hover:text-[var(--vc-danger)] cursor-pointer"
                    >
                      <Lock className="h-3 w-3" />
                      {activeThread.closed ? (isPl ? 'Otwórz ponownie' : 'Reopen') : isPl ? 'Zamknij' : 'Close'}
                    </button>
                  </>
                )}
              </div>

              {isStaff && visibleChannels.length > 1 && (
                <div className="flex items-center gap-1.5 border-b border-[var(--vc-border)] px-3 py-2">
                  <select
                    value={moveThreadTarget}
                    onChange={(e) => setMoveThreadTarget(e.target.value)}
                    className="h-7 flex-1 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2 text-[11px] text-[var(--vc-text)]"
                  >
                    <option value="">{isPl ? 'Przenieś do kanału...' : 'Move to channel...'}</option>
                    {visibleChannels
                      .filter((c) => c.id !== activeThread.channelId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.name}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!moveThreadTarget}
                    onClick={() => void handleMoveThread()}
                    className="flex h-7 items-center gap-1 rounded-lg bg-[var(--vc-violet)] px-2 text-[10px] font-semibold text-white disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowRightLeft className="h-3 w-3" />
                    {isPl ? 'OK' : 'Go'}
                  </button>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/60 p-2.5 text-[12px]">
                  <p className="font-semibold text-[var(--vc-text)]">{activeThread.rootSenderName}</p>
                  <p className="mt-0.5 text-[var(--vs-ink-secondary)]">{activeThread.rootTextPreview}</p>
                </div>

                {threadMessages.map((tm) => (
                  <div key={tm.id} className="flex items-start gap-2">
                    <AuroraUserAvatar src={tm.senderAvatarUrl} name={tm.senderName} size="xs" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="font-semibold text-[var(--vc-text)]">{tm.senderName}</span>
                        <span className="font-mono text-[9px] text-[var(--vc-text-secondary)]">
                          {new Date(tm.createdAt).toLocaleTimeString(isPl ? 'pl-PL' : 'en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <CircleMessageFormatter text={tm.text} isPl={isPl} knownRoleNames={customRoleNames} className="text-[12.5px]" />
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendThreadReply} className="border-t border-[var(--vc-border)] p-2.5 flex gap-1.5">
                <input
                  value={threadDraft}
                  onChange={(e) => setThreadDraft(e.target.value)}
                  disabled={Boolean(activeThread.closed) || !canPostHere}
                  placeholder={
                    activeThread.closed
                      ? isPl ? 'Wątek zamknięty' : 'Thread closed'
                      : isPl ? 'Odpowiedz w wątku...' : 'Reply in thread...'
                  }
                  className="h-9 flex-1 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-[12px] text-[var(--vc-text)] disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={Boolean(activeThread.closed) || !threadDraft.trim() || !canPostHere}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--vc-violet)] text-white disabled:opacity-40 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          ) : (
            <div className="flex h-full flex-col">
              {/* Right panel tabs */}
              <div className="grid grid-cols-5 border-b border-[var(--vc-border)] text-[10px] font-semibold">
                {(
                  [
                    { id: 'info', icon: Info, label: isPl ? 'Info' : 'Info' },
                    { id: 'media', icon: ImageIcon, label: isPl ? 'Media' : 'Media' },
                    { id: 'files', icon: FolderOpen, label: isPl ? 'Pliki' : 'Files' },
                    { id: 'threads', icon: MessageSquare, label: isPl ? 'Wątki' : 'Threads' },
                    { id: 'members', icon: Users, label: isPl ? 'Ludzie' : 'People' },
                  ] as const
                ).map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRightTab(id)}
                    className={`flex flex-col items-center gap-0.5 py-2 transition cursor-pointer ${
                      rightTab === id
                        ? 'border-b-2 border-[var(--vc-violet)] text-[var(--vc-violet)] dark:text-[#C4B5FD]'
                        : 'text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {isStaff && (
                <button
                  type="button"
                  onClick={() => setRightTab('mod')}
                  className={`flex items-center justify-between border-b border-[var(--vc-border)] px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                    rightTab === 'mod'
                      ? 'bg-[var(--vc-danger)]/10 text-[var(--vc-danger)]'
                      : 'text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {isPl ? 'Moderacja kanału' : 'Moderation'}
                  </span>
                  {flaggedMessages.length > 0 && (
                    <span className="rounded-md bg-[var(--vc-danger)] px-1.5 py-0.5 text-[9px] text-white">
                      {flaggedMessages.length}
                    </span>
                  )}
                </button>
              )}

              <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-[12px]">
                {rightTab === 'info' && activeChannel && (
                  <div className="space-y-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                        {isPl ? 'Opis kanału' : 'About'}
                      </p>
                      <p className="mt-1 text-[13px] text-[var(--vc-text)]">
                        {activeChannel.description || (isPl ? 'Brak opisu.' : 'No description.')}
                      </p>
                    </div>
                    {activeChannel.topic && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                          {isPl ? 'Temat' : 'Topic'}
                        </p>
                        <p className="mt-1 text-[var(--vs-ink-secondary)]">{activeChannel.topic}</p>
                      </div>
                    )}
                    <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/60 p-3 space-y-1.5 text-[11px]">
                      <p className="flex justify-between">
                        <span className="text-[var(--vc-text-secondary)]">{isPl ? 'Przypięte' : 'Pinned'}</span>
                        <span className="font-semibold text-[var(--vc-text)]">{pinnedMessages.length}</span>
                      </p>
                      <p className="flex justify-between">
                        <span className="text-[var(--vc-text-secondary)]">{isPl ? 'Wątki' : 'Threads'}</span>
                        <span className="font-semibold text-[var(--vc-text)]">{channelThreads.length}</span>
                      </p>
                      <p className="flex justify-between">
                        <span className="text-[var(--vc-text-secondary)]">{isPl ? 'Slow mode' : 'Slow mode'}</span>
                        <span className="font-semibold text-[var(--vc-text)]">
                          {activeChannel.slowModeSec ? `${activeChannel.slowModeSec}s` : isPl ? 'Wył.' : 'Off'}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowChannelSettings(true)}
                      className="w-full h-9 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] text-[12px] font-medium text-[var(--vc-text)] hover:border-[var(--vc-violet)]/40 cursor-pointer"
                    >
                      {isPl ? 'Ustawienia i powiadomienia' : 'Settings & notifications'}
                    </button>
                  </div>
                )}

                {rightTab === 'media' && (
                  channelMedia.length === 0 ? (
                    <p className="py-8 text-center text-[var(--vc-text-secondary)]">
                      {isPl ? 'Brak zdjęć ani filmów w tym kanale.' : 'No media shared yet.'}
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {channelMedia.map((m) => (
                        <a
                          key={m.id}
                          href={sanitizeSafeMediaHref(m.url) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="overflow-hidden rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] aspect-square"
                        >
                          {m.kind === 'video' ? (
                            <video src={m.url} className="h-full w-full object-cover" />
                          ) : (
                            <img src={m.url} alt={m.name} className="h-full w-full object-cover" />
                          )}
                        </a>
                      ))}
                    </div>
                  )
                )}

                {rightTab === 'files' && (
                  channelFiles.length === 0 ? (
                    <p className="py-8 text-center text-[var(--vc-text-secondary)]">
                      {isPl ? 'Brak udostępnionych plików.' : 'No files shared yet.'}
                    </p>
                  ) : (
                    channelFiles.map((f) => (
                      <a
                        key={f.id}
                        href={sanitizeSafeMediaHref(f.url) || '#'}
                        download={f.name}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/60 p-2.5 hover:border-[var(--vc-violet)]/50 transition"
                      >
                        <FileText className="h-4 w-4 shrink-0 text-[#648BFF]" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-[var(--vc-text)]">{f.name}</p>
                          <p className="text-[10px] text-[var(--vc-text-secondary)]">
                            {f.sender}{f.size ? ` · ${formatBytes(f.size)}` : ''}
                          </p>
                        </div>
                        <Download className="h-3.5 w-3.5 shrink-0 text-[var(--vc-text-secondary)]" />
                      </a>
                    ))
                  )
                )}

                {rightTab === 'threads' && (
                  channelThreads.length === 0 ? (
                    <p className="py-8 text-center text-[var(--vc-text-secondary)]">
                      {isPl ? 'Brak aktywnych wątków.' : 'No threads yet.'}
                    </p>
                  ) : (
                    channelThreads.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveThreadId(t.id)}
                        className="w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/60 p-2.5 text-left hover:border-[var(--vc-violet)]/50 transition cursor-pointer"
                      >
                        <p className="truncate font-semibold text-[var(--vc-text)]">{t.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--vc-text-secondary)]">
                          {t.lastReplyPreview || t.rootTextPreview}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2 text-[10px] text-[var(--vc-text-secondary)]">
                          <span>{t.repliesCount} {isPl ? 'odp.' : 'replies'}</span>
                          {t.resolved && <span className="text-[var(--vc-success)]">{isPl ? 'Rozwiązany' : 'Resolved'}</span>}
                          {t.closed && <span className="text-[var(--vc-danger)]">{isPl ? 'Zamknięty' : 'Closed'}</span>}
                        </div>
                      </button>
                    ))
                  )
                )}

                {rightTab === 'members' && (
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                      {isPl ? 'Online' : 'Online'} ({onlineMembers.length})
                    </p>
                    {members.map((m) => {
                      const isOnline = onlineMembers.some((x) => x.uid === m.uid);
                      const statusKey: CirclePresenceStatus =
                        m.showActivity === false || m.presenceStatus === 'invisible'
                          ? 'invisible'
                          : m.presenceStatus || (isOnline ? 'online' : 'invisible');
                      return (
                        <div key={m.uid} className="flex items-center gap-2.5">
                          <div className="relative">
                            <AuroraUserAvatar src={m.avatarUrl} name={m.displayName} size="sm" />
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--vc-sidebar)] ${PRESENCE_META[statusKey].dot}`}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12px] font-semibold text-[var(--vc-text)]">
                              {m.displayName}
                            </p>
                            <p className="truncate text-[10px] text-[var(--vc-text-secondary)]">
                              {m.customStatusText || <AuroraRoleLabel role={m.role} isPl={isPl} customName={m.customRoleName} />}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {rightTab === 'mod' && isStaff && (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/60 p-2.5 space-y-1">
                      <p className="font-semibold text-[var(--vc-text)]">
                        {isPl ? 'Filtr słów zablokowanych' : 'Blocked words filter'}
                      </p>
                      <p className="text-[11px] text-[var(--vc-text-secondary)]">
                        {blockedWords.length > 0
                          ? blockedWords.join(', ')
                          : isPl ? 'Brak ustawionych słów.' : 'No blocked words configured.'}
                      </p>
                    </div>

                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vc-text-secondary)]">
                      {isPl ? 'Oznaczone wiadomości' : 'Flagged messages'} ({flaggedMessages.length})
                    </p>
                    {flaggedMessages.length === 0 ? (
                      <p className="py-4 text-center text-[var(--vc-text-secondary)]">
                        {isPl ? 'Brak wiadomości do sprawdzenia.' : 'Clean queue.'}
                      </p>
                    ) : (
                      flaggedMessages.map((fm) => (
                        <div
                          key={fm.id}
                          className="rounded-xl border border-[var(--vc-danger)]/30 bg-[var(--vc-danger)]/5 p-2.5 space-y-2"
                        >
                          <p className="font-semibold text-[var(--vc-text)]">{fm.senderName}</p>
                          <p className="line-clamp-3 text-[11px] text-[var(--vs-ink-secondary)]">{fm.text}</p>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void clearMessageReviewFlag(fm.id)}
                              className="flex-1 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] py-1 text-[10px] font-medium text-[var(--vc-text)] cursor-pointer"
                            >
                              {isPl ? 'Zatwierdź' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteMessage(fm)}
                              className="flex-1 rounded-lg bg-[var(--vc-danger)] py-1 text-[10px] font-semibold text-white cursor-pointer"
                            >
                              {isPl ? 'Usuń' : 'Delete'}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      )}

      {/* Create Channel Modal */}
      <Modal
        isOpen={showNewChannel}
        onClose={() => setShowNewChannel(false)}
        title={isPl ? 'Nowy kanał czatu' : 'New chat channel'}
      >
        <form onSubmit={handleCreateChannel} className="space-y-3.5">
          <Input
            id="vc-new-ch-name"
            label={isPl ? 'Nazwa kanału' : 'Channel name'}
            value={newChName}
            onChange={(e) => setNewChName(e.target.value)}
            required
            maxLength={48}
          />
          <Input
            id="vc-new-ch-topic"
            label={isPl ? 'Temat (opcjonalny)' : 'Topic (optional)'}
            value={newChTopic}
            onChange={(e) => setNewChTopic(e.target.value)}
            maxLength={200}
          />
          <Input
            id="vc-new-ch-desc"
            label={isPl ? 'Opis' : 'Description'}
            value={newChDesc}
            onChange={(e) => setNewChDesc(e.target.value)}
            maxLength={220}
          />
          <Input
            id="vc-new-ch-group"
            label={isPl ? 'Kategoria / sekcja' : 'Category group'}
            value={newChGroup}
            onChange={(e) => setNewChGroup(e.target.value)}
            placeholder={isPl ? 'np. Projekty' : 'e.g. Projects'}
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Select
              id="vc-new-ch-type"
              label={isPl ? 'Typ' : 'Type'}
              value={newChType}
              onChange={(e) => setNewChType(e.target.value as CircleChannelType)}
              options={[
                { value: 'custom', label: isPl ? 'Tematyczny' : 'Topical' },
                { value: 'discussions', label: isPl ? 'Dyskusyjny' : 'Discussions' },
                { value: 'announcements', label: isPl ? 'Ogłoszenia' : 'Announcements' },
                { value: 'questions', label: isPl ? 'Pytania' : 'Questions' },
                { value: 'media', label: isPl ? 'Media' : 'Media' },
                { value: 'private', label: isPl ? 'Prywatny' : 'Private' },
              ]}
            />
            <Select
              id="vc-new-ch-vis"
              label={isPl ? 'Widoczność' : 'Visibility'}
              value={newChVisibility}
              onChange={(e) => setNewChVisibility(e.target.value as 'all' | 'staff')}
              options={[
                { value: 'all', label: isPl ? 'Wszyscy' : 'All' },
                { value: 'staff', label: isPl ? 'Tylko zespół' : 'Staff' },
              ]}
            />
            <Select
              id="vc-new-ch-policy"
              label={isPl ? 'Pisanie' : 'Posting'}
              value={newChPolicy}
              onChange={(e) => setNewChPolicy(e.target.value as 'all' | 'staff')}
              options={[
                { value: 'all', label: isPl ? 'Wszyscy' : 'All' },
                { value: 'staff', label: isPl ? 'Uprawnieni' : 'Staff' },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[12px] text-[var(--vc-text)]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={newChReadonly} onChange={(e) => setNewChReadonly(e.target.checked)} className="accent-[#8B5CF6]" />
              {isPl ? 'Tylko do odczytu' : 'Read-only'}
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={newChInviteOnly} onChange={(e) => setNewChInviteOnly(e.target.checked)} className="accent-[#8B5CF6]" />
              {isPl ? 'Na zaproszenie' : 'Invite-only'}
            </label>
            <label className="flex items-center gap-2">
              <span className="text-[var(--vc-text-secondary)]">Slow mode (s):</span>
              <input
                type="number"
                min={0}
                max={300}
                value={newChSlowMode}
                onChange={(e) => setNewChSlowMode(Number(e.target.value))}
                className="h-8 w-16 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2 text-[12px]"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setShowNewChannel(false)}>
              {isPl ? 'Anuluj' : 'Cancel'}
            </Button>
            <Button type="submit">{isPl ? 'Utwórz kanał' : 'Create channel'}</Button>
          </div>
        </form>
      </Modal>

      {/* Forward Message Modal */}
      <Modal
        isOpen={Boolean(forwardMsg)}
        onClose={() => setForwardMsg(null)}
        title={isPl ? 'Udostępnij wiadomość w innym kanale' : 'Share message to channel'}
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-3 text-[12px] text-[var(--vs-ink-secondary)]">
            {forwardMsg?.text || (isPl ? '[Załącznik]' : '[Attachment]')}
          </div>
          <Select
            id="vc-forward-channel"
            label={isPl ? 'Wybierz kanał docelowy' : 'Target channel'}
            value={forwardChannelId}
            onChange={(e) => setForwardChannelId(e.target.value)}
            options={forwardableChannels.map((c) => ({ value: c.id, label: `#${c.name}` }))}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setForwardMsg(null)}>
              {isPl ? 'Anuluj' : 'Cancel'}
            </Button>
            <Button type="button" onClick={() => void handleForwardSubmit()}>
              {isPl ? 'Udostępnij' : 'Share'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Channel Settings Modal */}
      {activeChannel && (
        <CircleChannelSettingsModal
          open={showChannelSettings}
          onClose={() => setShowChannelSettings(false)}
          circle={circle}
          channel={activeChannel}
          members={members}
          voiceRooms={voiceRooms}
          myMember={myMember}
          currentUid={currentUser.uid}
          currentUserName={currentUser.displayName}
          isStaff={isStaff}
          isPl={isPl}
          onDeleted={() => setActiveChannelId('')}
        />
      )}

      {/* Global Search Modal */}
      <CircleChatSearchModal
        open={showGlobalSearch}
        onClose={() => setShowGlobalSearch(false)}
        circle={circle}
        channels={channels}
        members={members}
        myMember={myMember}
        currentUid={currentUser.uid}
        currentHandle={currentUser.handle}
        isStaff={isStaff}
        isPl={isPl}
        onJumpToMessage={jumpToMessage}
      />
    </div>
  );
}
