import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowLeft,
  Ban,
  Bell,
  BellOff,
  Camera,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Flag,
  Forward,
  ImagePlus,
  Images,
  KeyRound,
  Link2,
  Lock,
  MapPin,
  MessageSquare,
  Mic,
  MoreVertical,
  Palette,
  Pause,
  Pencil,
  Pin,
  PinOff,
  Play,
  Plus,
  Reply,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Smile,
  SmilePlus,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useToast } from '../../context/ToastContext';
import {
  ConversationSecurityInfo,
  decryptMediaUrlForConversation,
  getConversationSecurityInfo,
  subscribeE2EEKeyUpdates,
} from '../../services/crypto/e2eeService';
import {
  ChatPresenceRecord,
  ChatThemeId,
  ChatWallpaperId,
  ConversationRecord,
  DirectMessageKind,
  DirectMessageRecord,
  MessageReplyMeta,
} from '../../types/vibe';
import { getChatThemeMeta, getConversationDisplayName } from '../../utils/chatThemes';
import { getChatWallpaperClass } from '../../utils/chatWallpapers';
import { formatRelativeTime } from '../../utils/formatters';
import { isVideoMediaUrl } from '../../utils/media';
import { isDeletedMessageBody } from '../../utils/messagePayload';
import { getEffectivePremiumCustomization } from '../../utils/premium';
import { CameraCapturePanel } from '../media/CameraCapturePanel';
import { Avatar } from '../ui/Avatar';
import { Button, IconButton } from '../ui/Button';
import { EmojiReactionPicker } from '../ui/EmojiReactionPicker';
import { VibeLoader } from '../ui/FeedbackStates';
import { Modal } from '../ui/Modal';
import { VoiceMessagePlayer } from './VoiceMessagePlayer';

const PRIMARY_REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '🙏'];
const COMPOSER_EMOJIS = [
  '❤️',
  '👍',
  '😂',
  '😮',
  '😢',
  '🙏',
  '🔥',
  '✨',
  '💜',
  '😍',
  '👏',
  '🎉',
  '🙌',
  '🫶',
  '😎',
  '🥳',
];

const RECORDING_PULSE_HEIGHTS = [35, 65, 90, 50, 80, 45, 95, 60, 40, 75, 55, 85];

interface PendingMediaDraft {
  file: File;
  kind: 'image' | 'video';
  previewUrl: string;
}

interface MessageThreadProps {
  currentUid: string;
  conversation: ConversationRecord | null;
  messages: DirectMessageRecord[];
  messagesLoading: boolean;
  partnerPresence: ChatPresenceRecord | null;
  isPartnerOnline: boolean;
  isPartnerTyping: boolean;
  onBack: () => void;
  onTypingChange: (typing: boolean) => void;
  onSendMessage: (params: {
    body: string;
    replyTo?: MessageReplyMeta;
    mediaFile?: Blob;
    mediaKind?: DirectMessageKind;
    fileName?: string;
    audioDurationSec?: number;
    onProgress?: (pct: number) => void;
  }) => Promise<void>;
  onDeleteMessage: (msg: DirectMessageRecord) => void;
  onToggleReaction: (msg: DirectMessageRecord, emoji: string) => void;
  onReportPartner: () => void;
  onBlockPartner: () => void;
  onTogglePinConversation: () => void;
  onDeleteConversation: () => void;
  onOpenRenameConversation: () => void;
  onOpenChatThemeModal: () => void;
  chatWallpaper?: ChatWallpaperId;
  chatWallpaperImage?: string;
  defaultChatTheme?: ChatThemeId;
  onOpenChatSettings: () => void;
  isFollowingPartner?: boolean;
  isPendingFollowPartner?: boolean;
  followPartnerBusy?: boolean;
  onFollowPartner?: () => void;
  sendError: string | null;
  onClearSendError: () => void;
  isOnline?: boolean;
  isMuted?: boolean;
  isArchived?: boolean;
  isStarred?: boolean;
  isMessageRequest?: boolean;
  pinnedMessageIds?: string[];
  initialDraft?: string;
  onDraftChange?: (convId: string, body: string) => void;
  onToggleMute?: () => void;
  onToggleArchive?: () => void;
  onToggleStar?: () => void;
  onAcceptRequest?: () => void;
  onDeclineRequest?: () => void;
  onTogglePinMessage?: (msgId: string) => void;
  onForwardMessage?: (msg: DirectMessageRecord) => void;
}

function formatRecordingSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function getDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatMessageTimeOnly(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(locale || 'pl-PL', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function formatDayChip(
  iso: string,
  locale: string,
  todayLabel: string,
  yesterdayLabel: string
): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  const yestKey = `${yest.getFullYear()}-${yest.getMonth()}-${yest.getDate()}`;
  const targetKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  if (targetKey === todayKey) return todayLabel;
  if (targetKey === yestKey) return yesterdayLabel;
  return new Intl.DateTimeFormat(locale || 'pl-PL', {
    day: 'numeric',
    month: 'long',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  }).format(d);
}

async function copySafetyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

interface EncryptedMediaContentProps {
  currentUid: string;
  partnerUid: string;
  conversationId: string;
  msg: DirectMessageRecord;
  isMine: boolean;
  chatTheme?: ChatThemeId;
  onOpenLightbox: (url: string) => void;
}

const EncryptedMediaContent = React.memo(function EncryptedMediaContent({
  currentUid,
  partnerUid,
  conversationId,
  msg,
  isMine,
  chatTheme = 'default',
  onOpenLightbox,
}: EncryptedMediaContentProps) {
  const { t } = useLanguage();
  const isEncryptedMedia = Boolean(msg.mediaEncrypted && msg.mediaUrl && msg.mediaIv);

  const [resolvedUrl, setResolvedUrl] = useState<string | null>(
    isEncryptedMedia ? null : msg.mediaUrl ?? null
  );
  const [loading, setLoading] = useState<boolean>(isEncryptedMedia);
  const [failed, setFailed] = useState<boolean>(false);
  const [keyRetryNonce, setKeyRetryNonce] = useState(0);

  useEffect(() => {
    if (!isEncryptedMedia) return;
    return subscribeE2EEKeyUpdates((updatedUid) => {
      if (updatedUid === currentUid || updatedUid === partnerUid) {
        setKeyRetryNonce((n) => n + 1);
      }
    });
  }, [currentUid, isEncryptedMedia, partnerUid]);

  useEffect(() => {
    if (!msg.mediaUrl) {
      setResolvedUrl(null);
      setLoading(false);
      setFailed(false);
      return;
    }

    if (!msg.mediaEncrypted || !msg.mediaIv) {
      setResolvedUrl(msg.mediaUrl);
      setLoading(false);
      setFailed(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setFailed(false);

    void decryptMediaUrlForConversation({
      myUid: currentUid,
      partnerUid,
      conversationId,
      mediaUrl: msg.mediaUrl,
      mediaIv: msg.mediaIv,
      mediaMimeType: msg.mediaMimeType,
      encryptionVersion: msg.encryptionVersion,
    })
      .then((url) => {
        if (!cancelled) {
          setResolvedUrl(url);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedUrl(null);
          setLoading(false);
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    conversationId,
    currentUid,
    keyRetryNonce,
    msg.encryptionVersion,
    msg.mediaEncrypted,
    msg.mediaIv,
    msg.mediaMimeType,
    msg.mediaUrl,
    partnerUid,
  ]);

  if (!msg.mediaUrl) return null;

  if (loading) {
    return (
      <div
        className={`flex items-center gap-2 px-3 py-3 text-xs ${
          isMine ? 'text-white/85' : 'text-[var(--vs-ink-muted)]'
        }`}
      >
        <Lock className="w-3.5 h-3.5 animate-pulse shrink-0" />
        <span>{t.messages.e2eeLoadingMedia}</span>
      </div>
    );
  }

  if (failed || !resolvedUrl) {
    return (
      <div
        className={`flex items-center gap-2 px-3 py-2.5 text-xs ${
          isMine ? 'text-white/85' : 'text-[var(--vs-ink-muted)]'
        }`}
      >
        <Lock className="w-3.5 h-3.5 shrink-0" />
        <span>{t.messages.e2eeMediaError}</span>
      </div>
    );
  }

  if (msg.messageKind === 'image') {
    return (
      <button
        type="button"
        onClick={() => onOpenLightbox(resolvedUrl)}
        className="block w-full overflow-hidden cursor-zoom-in p-1 pb-0"
      >
        <img
          src={resolvedUrl}
          alt={msg.body || t.messages.photoPreviewLabel}
          loading="lazy"
          className="w-full max-h-[340px] rounded-xl object-cover"
        />
      </button>
    );
  }

  if (msg.messageKind === 'video') {
    return (
      <div className="p-1 pb-0">
        <div className="bg-black rounded-xl overflow-hidden">
          <video
            src={resolvedUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-[340px] object-contain"
          />
        </div>
      </div>
    );
  }

  if (msg.messageKind === 'audio') {
    return (
      <div className="px-3.5 pt-2.5">
        <VoiceMessagePlayer
          key={msg.id}
          src={resolvedUrl}
          durationSec={msg.audioDurationSec}
          isMine={isMine}
          chatTheme={chatTheme}
        />
      </div>
    );
  }

  return null;
});

export function MessageThread({
  currentUid,
  conversation,
  messages,
  messagesLoading,
  partnerPresence,
  isPartnerOnline,
  isPartnerTyping,
  onBack,
  onTypingChange,
  onSendMessage,
  onDeleteMessage,
  onToggleReaction,
  onReportPartner,
  onBlockPartner,
  onTogglePinConversation,
  onDeleteConversation,
  onOpenRenameConversation,
  onOpenChatThemeModal,
  chatWallpaper = 'default',
  chatWallpaperImage,
  defaultChatTheme = 'default',
  onOpenChatSettings,
  isFollowingPartner = true,
  isPendingFollowPartner = false,
  followPartnerBusy = false,
  onFollowPartner,
  sendError,
  onClearSendError,
  isOnline = true,
  isMuted = false,
  isArchived = false,
  isStarred = false,
  isMessageRequest = false,
  pinnedMessageIds = [],
  initialDraft = '',
  onDraftChange,
  onToggleMute,
  onToggleArchive,
  onToggleStar,
  onAcceptRequest,
  onDeclineRequest,
  onTogglePinMessage,
  onForwardMessage,
}: MessageThreadProps) {
  const { language, t, format } = useLanguage();
  const isPl = language === 'pl';
  const { navigateToPath } = useRouter();
  const { showToast } = useToast();

  const [draftBody, setDraftBody] = useState(initialDraft);
  const [replyingTo, setReplyingTo] = useState<DirectMessageRecord | null>(null);
  const [sending, setSending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState<string | null>(null);
  const [activeMobileActionMsgId, setActiveMobileActionMsgId] = useState<string | null>(null);
  const [expandedReactions, setExpandedReactions] = useState(false);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [pendingMedia, setPendingMedia] = useState<PendingMediaDraft | null>(null);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const [threadSearchOpen, setThreadSearchOpen] = useState(false);
  const [threadSearchQuery, setThreadSearchQuery] = useState('');
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [mediaDrawerOpen, setMediaDrawerOpen] = useState(false);
  const [mediaDrawerTab, setMediaDrawerTab] = useState<'media' | 'voice' | 'links'>('media');
  const [activePinnedIdx, setActivePinnedIdx] = useState(0);
  const [locatingBusy, setLocatingBusy] = useState(false);
  const [pendingLocation, setPendingLocation] = useState<{ lat: number; lng: number } | null>(null);

  // E2EE Security modal state
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [securityInfo, setSecurityInfo] = useState<ConversationSecurityInfo | null>(null);
  const [securityLoading, setSecurityLoading] = useState(false);

  // Voice recording & preview-before-send state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [recordedPreview, setRecordedPreview] = useState<{
    blob: Blob;
    url: string;
    ext: string;
    durationSec: number;
  } | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const recordedPreviewUrlRef = useRef<string | null>(null);
  recordedPreviewUrlRef.current = recordedPreview?.url ?? null;

  const lastFailedPayloadRef = useRef<{
    body: string;
    replyTo?: MessageReplyMeta;
    mediaFile?: Blob;
    mediaKind?: DirectMessageKind;
    fileName?: string;
    audioDurationSec?: number;
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const cancelRecordingFlagRef = useRef(false);
  const recordingSecRef = useRef(0);
  const recordingSessionRef = useRef(0);
  const isMountedRef = useRef(true);

  const pendingMediaUrlRef = useRef<string | null>(null);
  pendingMediaUrlRef.current = pendingMedia?.previewUrl ?? null;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const threadSearchInputRef = useRef<HTMLInputElement | null>(null);
  const messagesScrollRef = useRef<HTMLDivElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const scrolledInitialConvRef = useRef<string | null>(null);
  const prevMsgCountRef = useRef(0);
  const messageElementMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const highlightTimerRef = useRef<number | null>(null);

  const stopAndCleanupStream = () => {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    setDraftBody(initialDraft || '');
    setReplyingTo(null);
    setShowEmojiPicker(false);
    setReactionPickerMsgId(null);
    setActiveMobileActionMsgId(null);
    setExpandedReactions(false);
    setHeaderMenuOpen(false);
    setCameraModalOpen(false);
    setSecurityModalOpen(false);
    setSecurityInfo(null);
    setThreadSearchOpen(false);
    setThreadSearchQuery('');
    setActiveMatchIndex(0);
    setHighlightedMsgId(null);
    setShowScrollToBottom(false);
    setMediaDrawerOpen(false);
    setActivePinnedIdx(0);
    setPendingLocation(null);
    lastFailedPayloadRef.current = null;
    isNearBottomRef.current = true;
    scrolledInitialConvRef.current = null;
    prevMsgCountRef.current = 0;
    if (composerTextareaRef.current) {
      composerTextareaRef.current.style.height = 'auto';
    }
    setPendingMedia((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    setRecordedPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
    setPreviewPlaying(false);
    recordingSessionRef.current += 1;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      cancelRecordingFlagRef.current = true;
      mediaRecorderRef.current.stop();
    }
    stopAndCleanupStream();
    setIsRecording(false);
    setRecordingSec(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation?.id]);

  // Fetch E2EE session state when active conversation changes, security modal opens, or E2EE keys sync
  useEffect(() => {
    if (!conversation?.id || !currentUid) {
      setSecurityInfo(null);
      return;
    }
    let active = true;
    const loadInfo = () => {
      setSecurityLoading(true);
      void getConversationSecurityInfo({
        myUid: currentUid,
        partnerUid: conversation.partnerId,
        conversationId: conversation.id,
      })
        .then((info) => {
          if (active) setSecurityInfo(info);
        })
        .catch(() => {
          if (active) setSecurityInfo(null);
        })
        .finally(() => {
          if (active) setSecurityLoading(false);
        });
    };
    loadInfo();
    const unsubKeys = subscribeE2EEKeyUpdates((updatedUid) => {
      if (updatedUid === currentUid || updatedUid === conversation.partnerId) {
        loadInfo();
      }
    });
    return () => {
      active = false;
      unsubKeys();
    };
  }, [conversation?.id, conversation?.partnerId, currentUid, securityModalOpen]);

  // Cleanup stream and pending draft preview URL on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      recordingSessionRef.current += 1;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        cancelRecordingFlagRef.current = true;
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore recorder stop error on unmount
        }
      }
      stopAndCleanupStream();
      if (pendingMediaUrlRef.current) {
        URL.revokeObjectURL(pendingMediaUrlRef.current);
      }
      if (recordedPreviewUrlRef.current) {
        URL.revokeObjectURL(recordedPreviewUrlRef.current);
      }
    };
  }, []);

  // Close overlays on Escape key
  useEffect(() => {
    if (
      !lightboxImageUrl &&
      !headerMenuOpen &&
      !reactionPickerMsgId &&
      !activeMobileActionMsgId &&
      !threadSearchOpen &&
      !replyingTo
    ) {
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (lightboxImageUrl) {
        setLightboxImageUrl(null);
      } else if (reactionPickerMsgId) {
        setReactionPickerMsgId(null);
        setExpandedReactions(false);
      } else if (activeMobileActionMsgId) {
        setActiveMobileActionMsgId(null);
      } else if (headerMenuOpen) {
        setHeaderMenuOpen(false);
      } else if (threadSearchOpen) {
        setThreadSearchOpen(false);
        setThreadSearchQuery('');
      } else if (replyingTo) {
        setReplyingTo(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    activeMobileActionMsgId,
    headerMenuOpen,
    lightboxImageUrl,
    reactionPickerMsgId,
    replyingTo,
    threadSearchOpen,
  ]);

  const scrollToMessage = useCallback((msgId: string) => {
    const el = messageElementMapRef.current.get(msgId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(msgId);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedMsgId((prev) => (prev === msgId ? null : prev));
    }, 1800);
  }, []);

  const searchMatches = useMemo(() => {
    const q = threadSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return messages
      .filter(
        (m) =>
          m.body.toLowerCase().includes(q) ||
          Boolean(m.replyTo?.snippet.toLowerCase().includes(q))
      )
      .map((m) => m.id);
  }, [messages, threadSearchQuery]);

  const searchMatchesSet = useMemo(() => new Set(searchMatches), [searchMatches]);

  useEffect(() => {
    if (searchMatches.length === 0) {
      setActiveMatchIndex(0);
      return;
    }
    const latestIdx = searchMatches.length - 1;
    setActiveMatchIndex(latestIdx);
    scrollToMessage(searchMatches[latestIdx]);
  }, [searchMatches, scrollToMessage]);

  const handleMessagesScroll = () => {
    const el = messagesScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isNearBottomRef.current = distanceFromBottom <= 140;
    setShowScrollToBottom(distanceFromBottom > 260);
  };

  useEffect(() => {
    const container = messagesScrollRef.current;
    if (!container || !conversation?.id) return;

    const isInitialConvScroll =
      !messagesLoading && scrolledInitialConvRef.current !== conversation.id;
    const hasNewMessage = messages.length > prevMsgCountRef.current;
    const latestMsg = messages[messages.length - 1];
    const sentByMe = Boolean(latestMsg && latestMsg.senderId === currentUid);

    if (isInitialConvScroll) {
      scrolledInitialConvRef.current = conversation.id;
      prevMsgCountRef.current = messages.length;
      const rafId = window.requestAnimationFrame(() => {
        container.scrollTop = container.scrollHeight;
        isNearBottomRef.current = true;
        setShowScrollToBottom(false);
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    prevMsgCountRef.current = messages.length;
    if ((hasNewMessage && (sentByMe || isNearBottomRef.current)) || (isPartnerTyping && isNearBottomRef.current)) {
      const rafId = window.requestAnimationFrame(() => {
        container.scrollTop = container.scrollHeight;
      });
      return () => window.cancelAnimationFrame(rafId);
    }
  }, [conversation?.id, currentUid, isPartnerTyping, messages, messagesLoading]);

  const { lastReadMineId, lastMineId } = useMemo(() => {
    let lastMine: string | null = null;
    let lastReadMine: string | null = null;
    for (let i = 0; i < messages.length; i += 1) {
      const m = messages[i];
      if (m.senderId === currentUid) {
        lastMine = m.id;
        if (m.read) {
          lastReadMine = m.id;
        }
      }
    }
    return { lastReadMineId: lastReadMine, lastMineId: lastMine };
  }, [currentUid, messages]);

  const pinnedMessages = useMemo(() => {
    if (!pinnedMessageIds || pinnedMessageIds.length === 0) return [];
    const idSet = new Set(pinnedMessageIds);
    return messages.filter((m) => idSet.has(m.id) && !isDeletedMessageBody(m.body));
  }, [messages, pinnedMessageIds]);

  const sharedMediaItems = useMemo(
    () =>
      messages.filter(
        (m) =>
          !isDeletedMessageBody(m.body) &&
          (m.messageKind === 'image' || m.messageKind === 'video') &&
          Boolean(m.mediaUrl)
      ),
    [messages]
  );

  const sharedVoiceItems = useMemo(
    () =>
      messages.filter(
        (m) =>
          !isDeletedMessageBody(m.body) && m.messageKind === 'audio' && Boolean(m.mediaUrl)
      ),
    [messages]
  );

  const sharedLinkItems = useMemo(() => {
    const regex = /https?:\/\/[^\s<>'"]+/gi;
    const items: Array<{ id: string; url: string; createdAt: string; body: string }> = [];
    messages.forEach((m) => {
      if (isDeletedMessageBody(m.body) || !m.body) return;
      const matches = m.body.match(regex);
      if (!matches) return;
      matches.forEach((url, idx) => {
        items.push({ id: `${m.id}-${idx}`, url, createdAt: m.createdAt, body: m.body });
      });
    });
    return items.reverse();
  }, [messages]);

  const wallpaperClass = getChatWallpaperClass(chatWallpaper);
  const hasCustomWallpaper = chatWallpaper === 'custom' && Boolean(chatWallpaperImage);

  if (!conversation) {
    return (
      <div
        className={`relative overflow-hidden flex-1 min-h-0 flex flex-col items-center justify-center p-8 text-center ${wallpaperClass}`}
      >
        {hasCustomWallpaper && chatWallpaperImage && (
          <>
            <img
              src={chatWallpaperImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[#070b16]/45 pointer-events-none"
            />
          </>
        )}
        <div className="relative z-10 max-w-sm rounded-3xl bg-[var(--vs-surface)]/95 backdrop-blur-sm border border-[var(--vs-border)] p-7 shadow-sm space-y-3.5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#5B37EB]/15 to-[#3B82F6]/15 text-[var(--vs-accent)] flex items-center justify-center">
            <MessageSquare className="w-7 h-7" />
          </div>
          <h3 className="font-display text-lg font-bold text-[var(--vs-ink)]">
            {t.messages.inboxHeaderTitle}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--vs-ink-secondary)] leading-relaxed">
            {t.messages.newChatHint}
          </p>
          <div className="pt-1 flex flex-col items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              leftIcon={<Palette className="w-3.5 h-3.5" />}
              onClick={onOpenChatSettings}
              className="!rounded-xl"
            >
              {t.messages.chatWallpaperMenuOption}
            </Button>
            <p className="inline-flex items-center justify-center gap-1.5 text-[11px] font-medium text-[var(--vs-accent)]">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>{t.messages.e2eeBadgeActive}</span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  const partner = conversation.partnerProfile;
  const partnerName = partner?.displayName || t.messages.unavailablePartner;
  const partnerHandle = partner?.handle || conversation.partnerId.slice(0, 8);
  const customChatName = conversation.customNames?.[currentUid]?.trim() || '';
  const chatDisplayName = getConversationDisplayName(conversation, currentUid, partnerName);
  const activeChatTheme: ChatThemeId =
    conversation.chatThemes?.[currentUid] ?? defaultChatTheme;
  const themeMeta = getChatThemeMeta(activeChatTheme);
  const acceptsDms = partner?.acceptsMessages !== false;
  const canCompose = acceptsDms && isFollowingPartner !== false;
  const isPinned = Boolean(conversation.pinnedBy?.includes(currentUid));

  const setDraftFile = (file: File, kind: 'image' | 'video') => {
    const previewUrl = URL.createObjectURL(file);
    setPendingMedia((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return {
        file,
        kind,
        previewUrl,
      };
    });
    if (sendError) onClearSendError();
  };

  const handlePickGalleryFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const mime = (file.type || '').toLowerCase();
    const isVideo = isVideoMediaUrl(file.name, file.type);
    const isImage =
      /^image\//i.test(mime) ||
      /\.(jpe?g|png|webp|avif|gif|bmp|heic|heif)$/i.test(file.name) ||
      (!mime && !/\.[a-z0-9]{1,8}$/i.test(file.name));
    if (!isVideo && !isImage) {
      showToast({
        variant: 'error',
        title: t.errors.storageInvalidClipFormat,
      });
      return;
    }
    setDraftFile(file, isVideo ? 'video' : 'image');
  };

  const clearPendingMedia = () => {
    setPendingMedia((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  };

  const buildReplySnippet = (msg: DirectMessageRecord): string => {
    if (msg.body.trim()) return msg.body.trim().slice(0, 140);
    if (msg.messageKind === 'audio') return `🎤 ${t.messages.voicePreviewLabel}`;
    if (msg.messageKind === 'video') return `🎬 ${t.messages.videoPreviewLabel}`;
    if (msg.messageKind === 'image') return `📷 ${t.messages.photoPreviewLabel}`;
    return '';
  };

  const submitCurrentDraft = async () => {
    if (sending || !canCompose) return;
    if (!draftBody.trim() && !pendingMedia && !pendingLocation) return;

    setSending(true);
    setUploadProgress(pendingMedia ? 5 : null);
    const locationText = pendingLocation
      ? `📍 ${isPl ? 'Moja lokalizacja' : 'My location'}: https://maps.google.com/?q=${pendingLocation.lat.toFixed(6)},${pendingLocation.lng.toFixed(6)}`
      : '';
    const bodySnapshot = locationText
      ? draftBody.trim()
        ? `${draftBody.trim()}\n${locationText}`
        : locationText
      : draftBody;
    const mediaSnapshot = pendingMedia;
    const replySnapshot: MessageReplyMeta | undefined = replyingTo
      ? {
          id: replyingTo.id,
          senderId: replyingTo.senderId,
          snippet: buildReplySnippet(replyingTo),
          kind: replyingTo.messageKind,
        }
      : undefined;

    lastFailedPayloadRef.current = {
      body: bodySnapshot,
      replyTo: replySnapshot,
      mediaFile: mediaSnapshot?.file,
      mediaKind: mediaSnapshot ? mediaSnapshot.kind : 'text',
      fileName: mediaSnapshot?.file.name,
    };

    try {
      await onSendMessage({
        body: bodySnapshot,
        replyTo: replySnapshot,
        mediaFile: mediaSnapshot?.file,
        mediaKind: mediaSnapshot ? mediaSnapshot.kind : 'text',
        fileName: mediaSnapshot?.file.name,
        onProgress: mediaSnapshot ? (pct) => setUploadProgress(pct) : undefined,
      });
      lastFailedPayloadRef.current = null;
      setDraftBody('');
      onDraftChange?.(conversation.id, '');
      setReplyingTo(null);
      setShowEmojiPicker(false);
      setPendingLocation(null);
      clearPendingMedia();
      onTypingChange(false);
      if (composerTextareaRef.current) {
        composerTextareaRef.current.style.height = 'auto';
      }
    } catch {
      // Handled & surfaced via sendError banner with retry button
    } finally {
      setSending(false);
      setUploadProgress(null);
    }
  };

  const handleRetryLastFailed = async () => {
    const payload = lastFailedPayloadRef.current;
    if (!payload || sending) return;
    setSending(true);
    onClearSendError();
    try {
      await onSendMessage({
        ...payload,
        onProgress: payload.mediaFile ? (pct) => setUploadProgress(pct) : undefined,
      });
      lastFailedPayloadRef.current = null;
      setDraftBody('');
      onDraftChange?.(conversation.id, '');
      setReplyingTo(null);
      setPendingLocation(null);
      clearPendingMedia();
    } catch {
      // sendError updated by parent
    } finally {
      setSending(false);
      setUploadProgress(null);
    }
  };

  const handlePickLocation = () => {
    if (locatingBusy || !canCompose || sending) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast({
        variant: 'error',
        title: isPl
          ? 'Geolokalizacja nie jest wspierana przez tę przeglądarkę.'
          : 'Geolocation is not supported in this browser.',
      });
      return;
    }
    setLocatingBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingBusy(false);
        setPendingLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setLocatingBusy(false);
        showToast({
          variant: 'error',
          title: isPl
            ? 'Nie udało się pobrać lokalizacji. Sprawdź uprawnienia.'
            : 'Could not get your location. Check permissions.',
        });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitCurrentDraft();
  };

  const startVoiceRecording = async () => {
    if (sending || !canCompose || isRecording) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      showToast({ variant: 'error', title: t.messages.micUnsupported });
      return;
    }

    const sessionId = ++recordingSessionRef.current;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!isMountedRef.current || recordingSessionRef.current !== sessionId) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      mediaStreamRef.current = stream;

      const isAppleTouch =
        typeof navigator !== 'undefined' &&
        (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
          (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
      const preferredTypes = isAppleTouch
        ? ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']
        : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
      const mimeType =
        preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      cancelRecordingFlagRef.current = false;
      recordingSecRef.current = 0;
      setRecordingSec(0);
      setIsRecording(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const shouldCancel = cancelRecordingFlagRef.current;
        const durationSnapshot = Math.max(1, recordingSecRef.current);
        const chunks = [...audioChunksRef.current];
        const recordedMime = recorder.mimeType || mimeType || 'audio/webm';
        const ext = recordedMime.includes('mp4')
          ? 'm4a'
          : recordedMime.includes('ogg')
          ? 'ogg'
          : recordedMime.includes('wav')
          ? 'wav'
          : 'webm';

        stopAndCleanupStream();
        if (isMountedRef.current) {
          setIsRecording(false);
          setRecordingSec(0);
        }

        if (!isMountedRef.current || shouldCancel || chunks.length === 0) return;

        const audioBlob = new Blob(chunks, { type: recordedMime });
        const previewUrl = URL.createObjectURL(audioBlob);
        setRecordedPreview((prev) => {
          if (prev) URL.revokeObjectURL(prev.url);
          return {
            blob: audioBlob,
            url: previewUrl,
            ext,
            durationSec: durationSnapshot,
          };
        });
        setPreviewPlaying(false);
      };

      recorder.start(250);
      recordingTimerRef.current = window.setInterval(() => {
        recordingSecRef.current += 1;
        setRecordingSec(recordingSecRef.current);
        if (recordingSecRef.current >= 120 && mediaRecorderRef.current?.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
      }, 1000);
    } catch {
      stopAndCleanupStream();
      if (isMountedRef.current) {
        setIsRecording(false);
        showToast({ variant: 'error', title: t.messages.micPermissionDenied });
      }
    }
  };

  const stopVoiceRecording = (cancel: boolean) => {
    if (cancel) {
      recordingSessionRef.current += 1;
    }
    cancelRecordingFlagRef.current = cancel;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      stopAndCleanupStream();
      setIsRecording(false);
      setRecordingSec(0);
    }
  };

  const discardRecordedPreview = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    setPreviewPlaying(false);
    setRecordedPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const sendRecordedPreview = async () => {
    if (!recordedPreview || sending) return;
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    setPreviewPlaying(false);
    const snapshot = recordedPreview;
    setSending(true);
    setUploadProgress(10);
    lastFailedPayloadRef.current = {
      body: '',
      mediaFile: snapshot.blob,
      mediaKind: 'audio',
      fileName: `voice_${Date.now()}.${snapshot.ext}`,
      audioDurationSec: snapshot.durationSec,
    };
    try {
      await onSendMessage({
        body: '',
        mediaFile: snapshot.blob,
        mediaKind: 'audio',
        fileName: `voice_${Date.now()}.${snapshot.ext}`,
        audioDurationSec: snapshot.durationSec,
        onProgress: (pct) => {
          if (isMountedRef.current) setUploadProgress(pct);
        },
      });
      lastFailedPayloadRef.current = null;
      discardRecordedPreview();
    } catch {
      // Surfacing via sendError banner
    } finally {
      if (isMountedRef.current) {
        setSending(false);
        setUploadProgress(null);
      }
    }
  };

  const isEcdhActive = securityInfo?.mode !== 'sealed';

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[var(--vs-surface)] relative overflow-hidden">
      {(headerMenuOpen || reactionPickerMsgId || activeMobileActionMsgId) && (
        <div
          aria-hidden="true"
          onClick={() => {
            setHeaderMenuOpen(false);
            setReactionPickerMsgId(null);
            setActiveMobileActionMsgId(null);
            setExpandedReactions(false);
          }}
          className="fixed inset-0 z-20"
        />
      )}

      {/* Vibely Sleek Thread Header */}
      <div className={`shrink-0 px-3 sm:px-4 pt-[max(10px,env(safe-area-inset-top))] md:pt-2.5 pb-2.5 border-b border-[var(--vs-border)] flex items-center justify-between gap-2 backdrop-blur-md z-30 ${themeMeta.headerTintClass}`}>
        <div className="flex items-center gap-2 min-w-0">
          <IconButton
            label={t.messages.backToConversations}
            onClick={onBack}
            className="lg:hidden !min-w-[44px] !min-h-[44px] !rounded-xl"
          >
            <ArrowLeft className="w-5 h-5 rtl:rotate-180" />
          </IconButton>

          <button
            type="button"
            onClick={() =>
              navigateToPath(`/profile?uid=${encodeURIComponent(conversation.partnerId)}`)
            }
            aria-label={format(t.messages.openProfileAria, { handle: partnerHandle })}
            className="flex items-center gap-3 min-w-0 text-start hover:opacity-90 cursor-pointer rounded-2xl p-1 -m-1"
          >
            <div className="relative shrink-0">
              <Avatar
                name={chatDisplayName}
                src={partner?.avatarUrl}
                preset={partner?.avatarPreset}
                premiumFrame={getEffectivePremiumCustomization(partner)?.frameId}
                size="md"
              />
              {isPartnerOnline && (
                <span
                  aria-label={t.messages.onlineStatus}
                  className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-[var(--vs-surface)]"
                />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="text-sm font-bold text-[var(--vs-ink)] truncate">
                  {chatDisplayName}
                </p>
                {isStarred && (
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
                )}
                {isMuted && (
                  <BellOff className="w-3.5 h-3.5 text-[var(--vs-ink-muted)] shrink-0" />
                )}
              </div>
              <p className="text-[11px] truncate flex items-center gap-1.5">
                {isPartnerTyping ? (
                  <span className={`font-semibold animate-pulse ${themeMeta.accentTextClass}`}>
                    {t.messages.typingStatus}
                  </span>
                ) : isPartnerOnline ? (
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {t.messages.onlineStatus}
                  </span>
                ) : partnerPresence?.lastActiveAt ? (
                  <span className="text-[var(--vs-ink-muted)]">
                    {format(t.messages.lastActiveLabel, {
                      time: formatRelativeTime(partnerPresence.lastActiveAt, language),
                    })}
                  </span>
                ) : customChatName ? (
                  <span className="text-[var(--vs-ink-muted)]">
                    {partnerName} · @{partnerHandle}
                  </span>
                ) : (
                  <span className="text-[var(--vs-ink-muted)]">@{partnerHandle}</span>
                )}
              </p>
            </div>
          </button>
        </div>

        {/* Thread Header Actions (Search, Voice Call, E2EE Verification, Report, Block, Pin, Delete) */}
        <div className="flex items-center gap-1 shrink-0 relative">
          <IconButton
            label={t.messages.searchThreadAria ?? 'Szukaj w rozmowie'}
            onClick={() => {
              setThreadSearchOpen((prev) => {
                const next = !prev;
                if (next) {
                  window.setTimeout(() => threadSearchInputRef.current?.focus(), 40);
                } else {
                  setThreadSearchQuery('');
                }
                return next;
              });
            }}
            className={`!min-w-[40px] !min-h-[40px] !rounded-xl ${
              threadSearchOpen
                ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent)]'
                : 'text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)]'
            }`}
          >
            <Search className="w-[17px] h-[17px]" />
          </IconButton>

          <IconButton
            label={t.messages.e2eeSecurityTitle}
            onClick={() => setSecurityModalOpen(true)}
            className="!min-w-[40px] !min-h-[40px] !rounded-xl text-[var(--vs-accent)] hover:bg-[var(--vs-accent-soft)]"
          >
            <ShieldCheck className="w-[18px] h-[18px]" />
          </IconButton>

          <IconButton
            label={t.safety.dmReportUserBtn}
            onClick={onReportPartner}
            className="hidden sm:inline-flex !min-w-[40px] !min-h-[40px] !rounded-xl"
          >
            <Flag className="w-4 h-4" />
          </IconButton>

          <IconButton
            label={t.safety.dmBlockUserBtn}
            onClick={onBlockPartner}
            className="hidden sm:inline-flex !min-w-[40px] !min-h-[40px] !rounded-xl text-rose-500 hover:bg-rose-500/10"
          >
            <Ban className="w-4 h-4" />
          </IconButton>

          <IconButton
            label={t.messages.threadMenuAria}
            onClick={() => setHeaderMenuOpen((prev) => !prev)}
            className="!min-w-[40px] !min-h-[40px] !rounded-xl"
          >
            <MoreVertical className="w-4 h-4" />
          </IconButton>

          {headerMenuOpen && (
            <div
              role="menu"
              className="vs-dropdown-in absolute end-0 top-11 z-40 w-56 rounded-2xl bg-[var(--vs-surface-elevated)] border border-[var(--vs-border)] shadow-xl p-1.5 space-y-0.5"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHeaderMenuOpen(false);
                  setSecurityModalOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--vs-accent)]" />
                <span>{t.messages.e2eeSecurityTitle}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHeaderMenuOpen(false);
                  onOpenRenameConversation();
                }}
                className="w-full px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-[var(--vs-accent)]" />
                <span>{t.messages.renameChatMenuOption}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHeaderMenuOpen(false);
                  onOpenChatThemeModal();
                }}
                className="w-full px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--vs-accent)]" />
                <span>{t.messages.chatThemeMenuOption}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHeaderMenuOpen(false);
                  onOpenChatSettings();
                }}
                className="w-full px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5 text-[var(--vs-accent)]" />
                <span>{t.messages.chatWallpaperMenuOption}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHeaderMenuOpen(false);
                  setMediaDrawerOpen(true);
                }}
                className="w-full px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
              >
                <Images className="w-3.5 h-3.5 text-[var(--vs-accent)]" />
                <span>{isPl ? 'Multimedia i linki' : 'Media & links'}</span>
              </button>

              {onToggleStar && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    onToggleStar();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
                >
                  <Star
                    className={`w-3.5 h-3.5 text-amber-400 ${isStarred ? 'fill-amber-400' : ''}`}
                  />
                  <span>
                    {isStarred
                      ? isPl
                        ? 'Usuń z ważnych'
                        : 'Remove from important'
                      : isPl
                      ? 'Oznacz jako ważną'
                      : 'Mark as important'}
                  </span>
                </button>
              )}

              {onToggleMute && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    onToggleMute();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
                >
                  {isMuted ? (
                    <>
                      <Bell className="w-3.5 h-3.5 text-[var(--vs-accent)]" />
                      <span>{isPl ? 'Odcisz rozmowę' : 'Unmute conversation'}</span>
                    </>
                  ) : (
                    <>
                      <BellOff className="w-3.5 h-3.5 text-[var(--vs-ink-secondary)]" />
                      <span>{isPl ? 'Wycisz rozmowę' : 'Mute conversation'}</span>
                    </>
                  )}
                </button>
              )}

              {onToggleArchive && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    onToggleArchive();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
                >
                  {isArchived ? (
                    <>
                      <ArchiveRestore className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{isPl ? 'Przywróć z archiwum' : 'Unarchive'}</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-3.5 h-3.5 text-[var(--vs-ink-secondary)]" />
                      <span>{isPl ? 'Archiwizuj rozmowę' : 'Archive'}</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHeaderMenuOpen(false);
                  onTogglePinConversation();
                }}
                className="w-full px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
              >
                {isPinned ? (
                  <>
                    <PinOff className="w-3.5 h-3.5 text-[var(--vs-accent)]" />
                    <span>{t.messages.unpinConversation}</span>
                  </>
                ) : (
                  <>
                    <Pin className="w-3.5 h-3.5 text-[var(--vs-accent)]" />
                    <span>{t.messages.pinConversation}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHeaderMenuOpen(false);
                  onReportPartner();
                }}
                className="w-full px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5 text-amber-500" />
                <span>{t.safety.dmReportUserBtn}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHeaderMenuOpen(false);
                  onBlockPartner();
                }}
                className="w-full px-3 py-2.5 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>{t.safety.dmBlockUserBtn}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHeaderMenuOpen(false);
                  onDeleteConversation();
                }}
                className="w-full px-3 py-2.5 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.messages.deleteConversation}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Slim In-Thread Search Bar */}
      {threadSearchOpen && (
        <div className="shrink-0 px-3 sm:px-4 py-2 border-b border-[var(--vs-border)] bg-[var(--vs-surface-elevated)] flex items-center gap-2 z-20">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-[var(--vs-ink-muted)] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={threadSearchInputRef}
              type="search"
              value={threadSearchQuery}
              onChange={(e) => setThreadSearchQuery(e.target.value)}
              placeholder={t.messages.searchThreadPlaceholder ?? 'Szukaj w tej rozmowie...'}
              className="w-full min-h-[38px] ps-9 pe-3 py-1.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-xs text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)]"
            />
          </div>

          {threadSearchQuery.trim() && (
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)] px-1.5">
                {searchMatches.length > 0
                  ? `${activeMatchIndex + 1}/${searchMatches.length}`
                  : t.messages.searchThreadNoMatches ?? '0'}
              </span>
              <button
                type="button"
                disabled={searchMatches.length === 0}
                aria-label="Previous match"
                onClick={() => {
                  if (searchMatches.length === 0) return;
                  const nextIdx =
                    (activeMatchIndex - 1 + searchMatches.length) % searchMatches.length;
                  setActiveMatchIndex(nextIdx);
                  scrollToMessage(searchMatches[nextIdx]);
                }}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] disabled:opacity-40 cursor-pointer"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={searchMatches.length === 0}
                aria-label="Next match"
                onClick={() => {
                  if (searchMatches.length === 0) return;
                  const nextIdx = (activeMatchIndex + 1) % searchMatches.length;
                  setActiveMatchIndex(nextIdx);
                  scrollToMessage(searchMatches[nextIdx]);
                }}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] disabled:opacity-40 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            aria-label={t.common.close}
            onClick={() => {
              setThreadSearchOpen(false);
              setThreadSearchQuery('');
            }}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="shrink-0 px-4 py-2 bg-amber-500/15 border-b border-amber-500/30 text-amber-200 text-xs font-medium flex items-center gap-2 z-20"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {isPl
              ? 'Jesteś offline. Nowe wiadomości możesz wysłać po odzyskaniu połączenia.'
              : 'You are offline. You can send messages again once reconnected.'}
          </span>
        </div>
      )}

      {/* Pinned Message Banner */}
      {pinnedMessages.length > 0 && (() => {
        const safeIdx = activePinnedIdx % pinnedMessages.length;
        const activePinned = pinnedMessages[safeIdx];
        if (!activePinned) return null;
        return (
          <div className="shrink-0 px-3 sm:px-4 py-2 border-b border-[var(--vs-border)] bg-[var(--vs-surface-elevated)]/95 flex items-center gap-2.5 z-20">
            <Pin className="w-3.5 h-3.5 text-[var(--vs-accent)] shrink-0 rotate-45" />
            <button
              type="button"
              onClick={() => {
                scrollToMessage(activePinned.id);
                if (pinnedMessages.length > 1) {
                  setActivePinnedIdx((prev) => (prev + 1) % pinnedMessages.length);
                }
              }}
              className="flex-1 min-w-0 text-start cursor-pointer"
            >
              <p className="text-[10.5px] font-bold text-[var(--vs-accent)]">
                {isPl ? 'Przypięta wiadomość' : 'Pinned message'}
                {pinnedMessages.length > 1 ? ` (${safeIdx + 1}/${pinnedMessages.length})` : ''}
              </p>
              <p className="text-xs text-[var(--vs-ink-secondary)] truncate">
                {activePinned.body ||
                  (activePinned.messageKind === 'audio'
                    ? `🎤 ${t.messages.voicePreviewLabel}`
                    : activePinned.messageKind === 'video'
                    ? `🎬 ${t.messages.videoPreviewLabel}`
                    : `📷 ${t.messages.photoPreviewLabel}`)}
              </p>
            </button>
            {onTogglePinMessage && (
              <button
                type="button"
                aria-label={isPl ? 'Odepnij wiadomość' : 'Unpin message'}
                onClick={() => onTogglePinMessage(activePinned.id)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      })()}

      {/* Vibely High-Contrast Messages Canvas */}
      <div className={`relative flex-1 min-h-0 flex flex-col overflow-hidden ${wallpaperClass}`}>
        {hasCustomWallpaper && chatWallpaperImage && (
          <>
            <img
              src={chatWallpaperImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[#070b16]/45 pointer-events-none"
            />
          </>
        )}
        <div
          ref={messagesScrollRef}
          onScroll={handleMessagesScroll}
          className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-5 py-4 flex flex-col"
        >
        {/* Clickable End-to-End Encryption Verification Notice */}
        <div className="flex justify-center pb-2.5">
          <button
            type="button"
            onClick={() => setSecurityModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[var(--vs-surface)]/90 backdrop-blur-sm border border-[var(--vs-border)] text-[11px] text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] hover:border-[var(--vs-accent)]/40 transition-colors shadow-2xs cursor-pointer text-center max-w-md"
          >
            <Lock className="w-3.5 h-3.5 text-[var(--vs-accent)] shrink-0" />
            <span>
              <strong className="font-semibold text-[var(--vs-ink)]">
                {isEcdhActive ? t.messages.e2eeBadgeActive : t.messages.e2eeBadgeSealed}
              </strong>{' '}
              · {t.messages.e2eeTapToInspect}
            </span>
          </button>
        </div>

        {messagesLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <VibeLoader size="md" label={t.messages.loadingThread} />
          </div>
        ) : sendError && messages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
            <div
              role="alert"
              className="max-w-xs rounded-3xl bg-[var(--vs-surface)]/95 backdrop-blur-sm border border-rose-500/30 p-5 shadow-sm space-y-2"
            >
              <p className="text-xs sm:text-sm font-medium text-rose-600 dark:text-rose-400">
                {sendError}
              </p>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
            <div className="max-w-xs rounded-3xl bg-[var(--vs-surface)]/95 backdrop-blur-sm border border-[var(--vs-border)] p-6 shadow-sm space-y-3">
              <div className="flex justify-center">
                <Avatar
                  name={chatDisplayName}
                  src={partner?.avatarUrl}
                  preset={partner?.avatarPreset}
                  size="xl"
                />
              </div>
              <p className="text-base font-bold text-[var(--vs-ink)]">
                {format(t.messages.emptyThreadTitle, { name: chatDisplayName })}
              </p>
              <p className="text-xs text-[var(--vs-ink-secondary)] leading-relaxed">
                {t.messages.emptyThreadDesc}
              </p>
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isMine = msg.senderId === currentUid;
            const isDeletedMsg = isDeletedMessageBody(msg.body);
            const prevMsg = idx > 0 ? messages[idx - 1] : null;
            const nextMsg = idx < messages.length - 1 ? messages[idx + 1] : null;
            const showDateChip =
              !prevMsg || getDateKey(prevMsg.createdAt) !== getDateKey(msg.createdAt);
            const nextShowsDateChip =
              !nextMsg || getDateKey(nextMsg.createdAt) !== getDateKey(msg.createdAt);
            const reactionEntries = isDeletedMsg ? [] : Object.entries(msg.reactions ?? {});
            const prevReactionCount = prevMsg ? Object.keys(prevMsg.reactions ?? {}).length : 0;

            const msgMs = new Date(msg.createdAt).getTime();
            const prevMs = prevMsg ? new Date(prevMsg.createdAt).getTime() : 0;
            const nextMs = nextMsg ? new Date(nextMsg.createdAt).getTime() : 0;
            const groupedWithPrev =
              !showDateChip &&
              Boolean(prevMsg) &&
              prevMsg!.senderId === msg.senderId &&
              prevReactionCount === 0 &&
              Math.abs(msgMs - prevMs) < 300_000;
            const groupedWithNext =
              !nextShowsDateChip &&
              Boolean(nextMsg) &&
              nextMsg!.senderId === msg.senderId &&
              reactionEntries.length === 0 &&
              Math.abs(nextMs - msgMs) < 300_000;

            const bubbleCornerClass = isMine
              ? groupedWithPrev && groupedWithNext
                ? 'rounded-[22px] rounded-se-[6px] rounded-ee-[6px]'
                : groupedWithPrev
                ? 'rounded-[22px] rounded-se-[6px] rounded-ee-[5px]'
                : groupedWithNext
                ? 'rounded-[22px] rounded-ee-[6px]'
                : 'rounded-[22px] rounded-ee-[5px]'
              : groupedWithPrev && groupedWithNext
              ? 'rounded-[22px] rounded-ss-[6px] rounded-es-[6px]'
              : groupedWithPrev
              ? 'rounded-[22px] rounded-ss-[6px] rounded-es-[5px]'
              : groupedWithNext
              ? 'rounded-[22px] rounded-es-[6px]'
              : 'rounded-[22px] rounded-es-[5px]';

            const formattedTime = formatMessageTimeOnly(msg.createdAt, t.time.locale);
            const myReaction = msg.reactions?.[currentUid];
            const showReactionTray = reactionPickerMsgId === msg.id;
            const isLastReadMine = isMine && msg.id === lastReadMineId;
            const isLastMineUnread = isMine && msg.id === lastMineId && !msg.read;

            return (
              <React.Fragment key={msg.id}>
                {showDateChip && (
                  <div className="flex justify-center py-3">
                    <span className="px-3.5 py-1 rounded-xl bg-[var(--vs-surface)]/95 backdrop-blur-sm border border-[var(--vs-border)] text-[11px] font-semibold text-[var(--vs-ink-secondary)] shadow-2xs">
                      {formatDayChip(
                        msg.createdAt,
                        t.time.locale,
                        t.messages.todayDivider,
                        t.messages.yesterdayDivider
                      )}
                    </span>
                  </div>
                )}

                <div
                  ref={(node) => {
                    if (node) {
                      messageElementMapRef.current.set(msg.id, node);
                    } else {
                      messageElementMapRef.current.delete(msg.id);
                    }
                  }}
                  className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'} ${
                    groupedWithPrev ? 'mt-1' : showDateChip ? 'mt-0.5' : 'mt-3'
                  } ${reactionEntries.length > 0 ? 'mb-2' : ''}`}
                >
                  <div
                    className={`relative flex items-end gap-1.5 max-w-full ${
                      isMine ? 'flex-row' : 'flex-row-reverse'
                    }`}
                  >
                    {/* Mobile compact trigger + floating pill when expanded */}
                    {!isDeletedMsg && (
                    <button
                      type="button"
                      aria-label={t.messages.threadMenuAria}
                      aria-expanded={activeMobileActionMsgId === msg.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setReactionPickerMsgId(null);
                        setActiveMobileActionMsgId((prev) =>
                          prev === msg.id ? null : msg.id
                        );
                      }}
                      className={`sm:hidden w-6 h-6 mb-1 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        activeMobileActionMsgId === msg.id
                          ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent)]'
                          : 'text-[var(--vs-ink-muted)]/75 hover:text-[var(--vs-ink)]'
                      }`}
                    >
                      <MoreVertical className="w-3.5 h-3.5" />
                    </button>
                    )}

                    {!isDeletedMsg && activeMobileActionMsgId === msg.id && (
                      <div
                        className={`sm:hidden vs-dropdown-in absolute ${
                          idx <= 1 ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                        } ${
                          isMine ? 'end-0' : 'start-0'
                        } z-30 flex items-center gap-1 px-2 py-1.5 rounded-full bg-[var(--vs-surface-elevated)] border border-[var(--vs-border)] shadow-xl`}
                      >
                        <button
                          type="button"
                          aria-label={t.messages.replyMessageAria ?? 'Odpowiedz na wiadomość'}
                          onClick={() => {
                            setActiveMobileActionMsgId(null);
                            setReplyingTo(msg);
                            window.setTimeout(() => composerTextareaRef.current?.focus(), 20);
                          }}
                          className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] hover:text-[var(--vs-accent)] cursor-pointer"
                        >
                          <Reply className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          aria-label={t.messages.reactToMessageAria}
                          onClick={() => {
                            setActiveMobileActionMsgId(null);
                            setExpandedReactions(false);
                            setReactionPickerMsgId((prev) =>
                              prev === msg.id ? null : msg.id
                            );
                          }}
                          className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] hover:text-[var(--vs-accent)] cursor-pointer"
                        >
                          <SmilePlus className="w-3.5 h-3.5" />
                        </button>

                        {msg.body.trim().length > 0 && (
                          <button
                            type="button"
                            aria-label={t.messages.copyMessageAria ?? 'Kopiuj wiadomość'}
                            onClick={async () => {
                              setActiveMobileActionMsgId(null);
                              const ok = await copySafetyText(msg.body);
                              if (ok) {
                                showToast({
                                  variant: 'success',
                                  title:
                                    t.messages.messageCopiedToast ??
                                    'Skopiowano treść wiadomości.',
                                });
                              }
                            }}
                            className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {onTogglePinMessage && (
                          <button
                            type="button"
                            aria-label={
                              pinnedMessageIds.includes(msg.id)
                                ? isPl
                                  ? 'Odepnij wiadomość'
                                  : 'Unpin message'
                                : isPl
                                ? 'Przypnij wiadomość'
                                : 'Pin message'
                            }
                            onClick={() => {
                              setActiveMobileActionMsgId(null);
                              onTogglePinMessage(msg.id);
                            }}
                            className={`w-8 h-8 rounded-full flex items-center justify-center bg-[var(--vs-surface-subtle)] cursor-pointer ${
                              pinnedMessageIds.includes(msg.id)
                                ? 'text-[var(--vs-accent)]'
                                : 'text-[var(--vs-ink)]'
                            }`}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {onForwardMessage && (
                          <button
                            type="button"
                            aria-label={isPl ? 'Przekaż wiadomość' : 'Forward message'}
                            onClick={() => {
                              setActiveMobileActionMsgId(null);
                              onForwardMessage(msg);
                            }}
                            className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] cursor-pointer"
                          >
                            <Forward className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {isMine && (
                          <button
                            type="button"
                            aria-label={t.messages.deleteMessageAria}
                            onClick={() => {
                              setActiveMobileActionMsgId(null);
                              onDeleteMessage(msg);
                            }}
                            className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--vs-surface-subtle)] text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Desktop Quick Reply, Reaction, Copy & Outgoing Delete Action Cluster */}
                    {!isDeletedMsg && (
                    <div className="hidden sm:flex items-center gap-1 shrink-0 pb-1">
                      <button
                        type="button"
                        aria-label={t.messages.replyMessageAria ?? 'Odpowiedz na wiadomość'}
                        onClick={() => {
                          setReplyingTo(msg);
                          window.setTimeout(() => composerTextareaRef.current?.focus(), 20);
                        }}
                        className="w-7 h-7 rounded-full flex items-center justify-center sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 bg-[var(--vs-surface)]/95 text-[var(--vs-ink-secondary)] hover:text-[var(--vs-accent)] shadow-2xs border border-[var(--vs-border)] transition-all cursor-pointer"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        aria-label={t.messages.reactToMessageAria}
                        onClick={() => {
                          setExpandedReactions(false);
                          setReactionPickerMsgId((prev) =>
                            prev === msg.id ? null : msg.id
                          );
                        }}
                        className="w-7 h-7 rounded-full flex items-center justify-center sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 bg-[var(--vs-surface)]/95 text-[var(--vs-ink-secondary)] hover:text-[var(--vs-accent)] shadow-2xs border border-[var(--vs-border)] transition-all cursor-pointer"
                      >
                        <SmilePlus className="w-3.5 h-3.5" />
                      </button>

                      {msg.body.trim().length > 0 && (
                        <button
                          type="button"
                          aria-label={t.messages.copyMessageAria ?? 'Kopiuj wiadomość'}
                          onClick={async () => {
                            const ok = await copySafetyText(msg.body);
                            if (ok) {
                              showToast({
                                variant: 'success',
                                title:
                                  t.messages.messageCopiedToast ??
                                  'Skopiowano treść wiadomości.',
                              });
                            }
                          }}
                          className="w-7 h-7 rounded-full flex items-center justify-center sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 bg-[var(--vs-surface)]/95 text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] shadow-2xs border border-[var(--vs-border)] transition-all cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {onTogglePinMessage && (
                        <button
                          type="button"
                          aria-label={
                            pinnedMessageIds.includes(msg.id)
                              ? isPl
                                ? 'Odepnij wiadomość'
                                : 'Unpin message'
                              : isPl
                              ? 'Przypnij wiadomość'
                              : 'Pin message'
                          }
                          onClick={() => onTogglePinMessage(msg.id)}
                          className={`w-7 h-7 rounded-full flex items-center justify-center sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 bg-[var(--vs-surface)]/95 shadow-2xs border border-[var(--vs-border)] transition-all cursor-pointer ${
                            pinnedMessageIds.includes(msg.id)
                              ? 'text-[var(--vs-accent)] sm:opacity-100'
                              : 'text-[var(--vs-ink-secondary)] hover:text-[var(--vs-accent)]'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {onForwardMessage && (
                        <button
                          type="button"
                          aria-label={isPl ? 'Przekaż wiadomość' : 'Forward message'}
                          onClick={() => onForwardMessage(msg)}
                          className="w-7 h-7 rounded-full flex items-center justify-center sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 bg-[var(--vs-surface)]/95 text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] shadow-2xs border border-[var(--vs-border)] transition-all cursor-pointer"
                        >
                          <Forward className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {isMine && (
                        <button
                          type="button"
                          aria-label={t.messages.deleteMessageAria}
                          onClick={() => onDeleteMessage(msg)}
                          className="w-7 h-7 rounded-full flex items-center justify-center sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 bg-[var(--vs-surface)]/95 text-[var(--vs-ink-muted)] hover:text-rose-500 shadow-2xs border border-[var(--vs-border)] transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    )}

                    {!isDeletedMsg && showReactionTray && (
                      <div
                        className={`vs-reaction-tray-in absolute ${
                          idx <= 1 ? 'top-full mt-1.5 origin-top' : 'bottom-full mb-1.5 origin-bottom'
                        } z-40 ${isMine ? 'end-0' : 'start-0'}`}
                      >
                        {expandedReactions ? (
                          <EmojiReactionPicker
                            selectedEmoji={myReaction}
                            onSelect={(emoji) => {
                              setReactionPickerMsgId(null);
                              setExpandedReactions(false);
                              onToggleReaction(msg, emoji);
                            }}
                            onClose={() => {
                              setExpandedReactions(false);
                              setReactionPickerMsgId(null);
                            }}
                          />
                        ) : (
                          <div className="flex flex-wrap items-center gap-1 w-max max-w-[min(280px,calc(100vw-2rem))] px-2.5 py-1.5 rounded-2xl bg-[var(--vs-surface-elevated)] border border-[var(--vs-border)] shadow-xl">
                            {PRIMARY_REACTIONS.map((emoji, emojiIdx) => (
                              <button
                                key={emoji}
                                type="button"
                                style={{ animationDelay: `${Math.min(emojiIdx, 10) * 18}ms` }}
                                onClick={() => {
                                  setReactionPickerMsgId(null);
                                  setExpandedReactions(false);
                                  onToggleReaction(msg, emoji);
                                }}
                                className={`vs-reaction-emoji-pop w-8 h-8 rounded-full flex items-center justify-center text-lg transition-transform duration-150 hover:scale-125 active:scale-90 cursor-pointer ${
                                  myReaction === emoji
                                    ? 'bg-[var(--vs-accent-soft)] ring-1 ring-[var(--vs-accent)]'
                                    : 'hover:bg-[var(--vs-surface-subtle)]'
                                }`}
                              >
                                {emoji}
                              </button>
                            ))}
                            <button
                              type="button"
                              aria-label={t.messages.moreReactionsAria}
                              onClick={() => setExpandedReactions(true)}
                              className="vs-reaction-emoji-pop w-7 h-7 rounded-full bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)] text-[var(--vs-ink-secondary)] flex items-center justify-center transition-transform duration-150 hover:scale-110 active:scale-90 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Polished High-Contrast Vibely Message Bubble */}
                    {isDeletedMsg ? (
                      <div
                        className={`max-w-[82%] sm:max-w-[74%] ${bubbleCornerClass} px-3.5 py-2.5 border border-dashed text-[13.5px] leading-[1.4] italic ${
                          isMine
                            ? 'bg-white/[0.06] border-white/25 text-white/70'
                            : 'bg-[var(--vs-surface)]/80 border-[var(--vs-border-strong)] text-[var(--vs-ink-muted)]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Ban className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                          <span>
                            {isMine
                              ? language === 'pl'
                                ? 'Usunąłeś(-aś) tę wiadomość'
                                : 'You deleted this message'
                              : language === 'pl'
                              ? 'Ta wiadomość została usunięta'
                              : 'This message was deleted'}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-end gap-1 text-[10px] not-italic font-mono-tabular opacity-75">
                          <time dateTime={msg.createdAt}>{formattedTime}</time>
                        </div>
                      </div>
                    ) : (
                    <div
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('button, a, video, audio, input')) {
                          return;
                        }
                        if (typeof window !== 'undefined' && window.innerWidth < 640) {
                          setReactionPickerMsgId(null);
                          setActiveMobileActionMsgId((prev) =>
                            prev === msg.id ? null : msg.id
                          );
                        }
                      }}
                      onDoubleClick={() => {
                        setActiveMobileActionMsgId(null);
                        onToggleReaction(msg, '❤️');
                      }}
                      className={`max-w-[82%] sm:max-w-[74%] ${bubbleCornerClass} overflow-hidden text-[14.5px] leading-[1.45] break-words transition-[border-radius,box-shadow] duration-150 ${
                        isMine ? themeMeta.outgoingBubbleClass : themeMeta.incomingBubbleClass
                      } ${
                        highlightedMsgId === msg.id || searchMatchesSet.has(msg.id)
                          ? searchMatches[activeMatchIndex] === msg.id ||
                            highlightedMsgId === msg.id
                            ? 'ring-2 ring-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                            : 'ring-1 ring-amber-400/60'
                          : ''
                      }`}
                    >
                      {/* Quoted Reply Header Inside Bubble */}
                      {msg.replyTo && (
                        <button
                          type="button"
                          onClick={() => scrollToMessage(msg.replyTo!.id)}
                          className={`w-full text-start px-3 py-2 border-s-[3px] transition-colors cursor-pointer ${
                            isMine
                              ? 'bg-black/20 hover:bg-black/30 border-white/80 text-white/95'
                              : 'bg-white/[0.06] hover:bg-white/[0.1] border-[var(--vs-accent)] text-[var(--vs-ink)]'
                          }`}
                        >
                          <p
                            className={`text-[10.5px] font-bold truncate ${
                              isMine ? 'text-white/90' : themeMeta.accentTextClass
                            }`}
                          >
                            {msg.replyTo.senderId === currentUid
                              ? language === 'pl'
                                ? 'Ty'
                                : 'You'
                              : chatDisplayName}
                          </p>
                          <p
                            className={`text-[11.5px] truncate mt-0.5 ${
                              isMine ? 'text-white/75' : 'text-[var(--vs-ink-secondary)]'
                            }`}
                          >
                            {msg.replyTo.snippet ||
                              (msg.replyTo.kind === 'audio'
                                ? `🎤 ${t.messages.voicePreviewLabel}`
                                : msg.replyTo.kind === 'video'
                                ? `🎬 ${t.messages.videoPreviewLabel}`
                                : `📷 ${t.messages.photoPreviewLabel}`)}
                          </p>
                        </button>
                      )}

                      {/* Decrypted / Direct Media Attachment (Photo, Video, or Voice Note) */}
                      {msg.mediaUrl && (
                        <EncryptedMediaContent
                          key={`${conversation.id}:${msg.id}`}
                          currentUid={currentUid}
                          partnerUid={conversation.partnerId}
                          conversationId={conversation.id}
                          msg={msg}
                          isMine={isMine}
                          chatTheme={activeChatTheme}
                          onOpenLightbox={(url) => setLightboxImageUrl(url)}
                        />
                      )}

                      {/* Text Body + Decryption Fallback + Timestamp */}
                      <div
                        className={
                          msg.messageKind === 'image' || msg.messageKind === 'video'
                            ? msg.body
                              ? 'px-4 py-2.5'
                              : 'px-3 py-1.5'
                            : msg.messageKind === 'audio' && !msg.body
                            ? 'px-4 pb-2 pt-0.5'
                            : 'px-4 py-2.5'
                        }
                      >
                        {msg.decryptionFailed && !msg.body ? (
                          <p
                            className={`flex items-center gap-1.5 text-xs italic ${
                              isMine ? 'text-white/85' : 'text-[var(--vs-ink-muted)]'
                            }`}
                          >
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.messages.e2eeDecryptError}</span>
                          </p>
                        ) : (
                          msg.body && <p className="whitespace-pre-wrap">{msg.body}</p>
                        )}

                        <div
                          className={`mt-1 flex items-center justify-end gap-1 text-[10.5px] font-mono-tabular ${
                            isMine ? 'text-white/85' : 'text-[var(--vs-ink-muted)]'
                          }`}
                        >
                          {msg.isEncrypted && (
                            <Lock
                              className="w-2.5 h-2.5 opacity-80 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <time dateTime={msg.createdAt}>{formattedTime}</time>
                          {isMine && (
                            <span className="inline-flex items-center">
                              {msg.read ? (
                                <CheckCheck className={`w-3.5 h-3.5 ${themeMeta.seenCheckClass}`} />
                              ) : msg.delivered ? (
                                <CheckCheck className="w-3.5 h-3.5" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    )}
                  </div>

                  {/* Floating Reaction Counts under Bubble */}
                  {reactionEntries.length > 0 && (
                    <div
                      className={`flex items-center gap-1 -mt-1.5 z-10 px-2.5 ${
                        isMine ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <div className="vs-reaction-pill-in inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[var(--vs-surface-elevated)] border border-[var(--vs-border)] shadow-sm text-xs">
                        {Array.from(new Set(reactionEntries.map(([, emoji]) => emoji))).map(
                          (emoji, pillIdx) => {
                            const count = reactionEntries.filter(
                              ([, e]) => e === emoji
                            ).length;
                            const mine = myReaction === emoji;
                            return (
                              <button
                                key={emoji}
                                type="button"
                                style={{ animationDelay: `${pillIdx * 24}ms` }}
                                onClick={() => onToggleReaction(msg, emoji)}
                                className={`vs-reaction-emoji-pop px-1 rounded-full flex items-center gap-0.5 transition-transform duration-150 hover:scale-115 active:scale-90 cursor-pointer ${
                                  mine
                                    ? `${themeMeta.accentTextClass} font-bold`
                                    : 'text-[var(--vs-ink)]'
                                }`}
                              >
                                <span
                                  key={`${emoji}-${count}-${mine ? '1' : '0'}`}
                                  className="vs-reaction-emoji-pop inline-block"
                                >
                                  {emoji}
                                </span>
                                {count > 1 && (
                                  <span className="text-[10px] font-mono-tabular">
                                    {count}
                                  </span>
                                )}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  )}

                  {/* Read / Delivered / Sent Status under latest outgoing */}
                  {isLastReadMine && (
                    <p className={`text-[11px] font-semibold mt-1 px-1 flex items-center gap-1 ${themeMeta.accentTextClass}`}>
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>{t.messages.seenReceipt}</span>
                    </p>
                  )}
                  {isLastMineUnread && (
                    <p className="text-[11px] font-medium text-[var(--vs-ink-secondary)] mt-0.5 px-1">
                      {msg.delivered
                        ? t.messages.deliveredReceipt
                        : t.messages.sentReceipt}
                    </p>
                  )}
                </div>
              </React.Fragment>
            );
          })
        )}

        {isPartnerTyping && (
          <div className="flex items-end gap-1.5 justify-start pt-2">
            <div className={`rounded-[20px] rounded-es-[5px] px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 ${themeMeta.incomingBubbleClass} ${themeMeta.accentTextClass}`}>
              <span className="flex items-center gap-1" aria-hidden="true">
                <span className={`w-1.5 h-1.5 rounded-full animate-bounce ${themeMeta.typingDotClass}`} />
                <span
                  className={`w-1.5 h-1.5 rounded-full animate-bounce ${themeMeta.typingDotClass}`}
                  style={{ animationDelay: '120ms' }}
                />
                <span
                  className={`w-1.5 h-1.5 rounded-full animate-bounce ${themeMeta.typingDotClass}`}
                  style={{ animationDelay: '240ms' }}
                />
              </span>
              <span>{t.messages.typingStatus}</span>
            </div>
          </div>
        )}

        <div ref={threadEndRef} />
        </div>

        {/* Floating Scroll to Bottom Button */}
        {showScrollToBottom && (
          <button
            type="button"
            aria-label={t.messages.scrollToBottomAria ?? 'Przewiń na dół'}
            onClick={() => {
              const el = messagesScrollRef.current;
              if (!el) return;
              el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
            }}
            className="absolute bottom-3 end-4 z-20 w-10 h-10 rounded-full bg-[var(--vs-surface-elevated)]/95 border border-[var(--vs-border-strong)] text-[var(--vs-ink)] shadow-lg hover:bg-[var(--vs-surface-hover)] active:scale-95 transition-all flex items-center justify-center cursor-pointer"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Ergonomic Vibely Composer */}
      <div className="shrink-0 px-2.5 sm:px-4 pt-2 pb-[calc(10px+env(safe-area-inset-bottom,0px))] md:pb-3 border-t border-[var(--vs-border)] bg-[var(--vs-surface)] space-y-2 z-30">
        {!acceptsDms && (
          <p className="text-xs text-rose-600 dark:text-rose-400 px-1">
            {t.errors.messagingDisabledByUser}
          </p>
        )}
        {acceptsDms && isFollowingPartner === false && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <div className="w-8 h-8 rounded-xl bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--vs-ink)]">
                  {t.messages.followToMessageTitle}
                </p>
                <p className="text-[11px] text-[var(--vs-ink-secondary)] leading-snug">
                  {t.messages.followToMessageDesc}
                </p>
              </div>
            </div>
            {onFollowPartner && (
              <Button
                size="sm"
                variant={isPendingFollowPartner ? 'secondary' : 'primary'}
                isLoading={Boolean(followPartnerBusy)}
                leftIcon={<UserPlus className="w-3.5 h-3.5" />}
                onClick={onFollowPartner}
                className="shrink-0"
              >
                {isPendingFollowPartner
                  ? t.profile.requestedBtn
                  : t.messages.followToMessageBtn}
              </Button>
            )}
          </div>
        )}
        {/* Message Request Accept / Decline Banner */}
        {isMessageRequest && (
          <div className="px-3.5 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
            <div>
              <p className="text-xs font-bold text-amber-200">
                {isPl ? 'Prośba o wiadomość' : 'Message request'}
              </p>
              <p className="text-[11px] text-amber-100/80 leading-snug mt-0.5">
                {isPl
                  ? 'Nie obserwujesz tej osoby. Wiadomości nie zostały oznaczone jako przeczytane.'
                  : 'You do not follow this person. Messages remain unread until you accept.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onAcceptRequest && (
                <Button size="sm" onClick={onAcceptRequest} className="!rounded-xl">
                  {isPl ? 'Zaakceptuj' : 'Accept'}
                </Button>
              )}
              {onDeclineRequest && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={onDeclineRequest}
                  className="!rounded-xl"
                >
                  {isPl ? 'Usuń' : 'Delete'}
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={onBlockPartner}
                className="!rounded-xl text-rose-400 hover:bg-rose-500/10"
              >
                {t.safety.dmBlockUserBtn}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={onReportPartner}
                className="!rounded-xl text-amber-300"
              >
                {t.safety.dmReportUserBtn}
              </Button>
            </div>
          </div>
        )}

        {sendError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300"
          >
            <span className="min-w-0 flex-1">{sendError}</span>
            {lastFailedPayloadRef.current && (
              <button
                type="button"
                disabled={sending}
                onClick={() => void handleRetryLastFailed()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-semibold cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                {isPl ? 'Ponów' : 'Retry'}
              </button>
            )}
          </div>
        )}

        {/* Pending Voluntary Location Share */}
        {pendingLocation && (
          <div className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="w-4 h-4 text-[var(--vs-accent)] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
                  {isPl ? 'Gotowa do udostępnienia lokalizacja' : 'Location ready to share'}
                </p>
                <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)] truncate">
                  {pendingLocation.lat.toFixed(4)}, {pendingLocation.lng.toFixed(4)}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label={isPl ? 'Usuń lokalizację' : 'Remove location'}
              onClick={() => setPendingLocation(null)}
              className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-rose-400 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Pending Attachment Preview */}
        {pendingMedia && (
          <div className="flex items-center gap-3 p-2 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
            <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-black/10 shrink-0">
              {pendingMedia.kind === 'image' ? (
                <img
                  src={pendingMedia.previewUrl}
                  alt={pendingMedia.file.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <video
                  src={pendingMedia.previewUrl}
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
                {pendingMedia.kind === 'video'
                  ? t.messages.videoPreviewLabel
                  : t.messages.photoPreviewLabel}
              </p>
              <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                {uploadProgress !== null
                  ? format(t.messages.uploadingMediaStatus, { percent: uploadProgress })
                  : pendingMedia.file.name}
              </p>
            </div>
            {!sending && (
              <button
                type="button"
                aria-label={t.messages.removeAttachmentAria}
                onClick={clearPendingMedia}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-rose-500 hover:bg-[var(--vs-surface)] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Replying-To Preview Bar */}
        {replyingTo && (
          <div className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] border-s-[3px] border-s-[var(--vs-accent)]">
            <div className="min-w-0 flex-1">
              <p className={`text-[11px] font-bold truncate ${themeMeta.accentTextClass}`}>
                {format(t.messages.replyingToLabel ?? 'Odpowiedź do {{name}}', {
                  name:
                    replyingTo.senderId === currentUid
                      ? language === 'pl'
                        ? 'Siebie'
                        : 'Yourself'
                      : chatDisplayName,
                })}
              </p>
              <p className="text-xs text-[var(--vs-ink-secondary)] truncate">
                {buildReplySnippet(replyingTo)}
              </p>
            </div>
            <button
              type="button"
              aria-label={t.messages.cancelReplyAria ?? 'Anuluj odpowiedź'}
              onClick={() => setReplyingTo(null)}
              className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface)] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Emoji Picker Strip */}
        {showEmojiPicker && !isRecording && (
          <div className="vs-emoji-strip-in flex flex-wrap items-center gap-1.5 pb-1">
            {COMPOSER_EMOJIS.map((emoji, idx) => (
              <button
                key={emoji}
                type="button"
                style={{ animationDelay: `${Math.min(idx, 12) * 14}ms` }}
                onClick={() => {
                  setDraftBody((prev) => `${prev}${emoji}`);
                  onTypingChange(true);
                  composerTextareaRef.current?.focus();
                }}
                className="vs-reaction-emoji-pop w-8 h-8 rounded-xl bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-accent-soft)] flex items-center justify-center text-base transition-all duration-150 hover:scale-115 active:scale-90 cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          onChange={handlePickGalleryFile}
          className="sr-only"
          tabIndex={-1}
        />

        {isRecording ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 flex items-center justify-between gap-3 rounded-full bg-[var(--vs-surface-subtle)] border border-rose-500/35 px-3 py-1.5">
              <button
                type="button"
                aria-label={t.messages.cancelRecordingAria}
                onClick={() => stopVoiceRecording(true)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-rose-400 hover:bg-rose-500/15 cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
                <span className="text-xs font-mono-tabular font-bold text-[var(--vs-ink)] shrink-0">
                  {formatRecordingSeconds(recordingSec)}
                </span>
                <div className="flex items-center gap-[3px] h-5 flex-1 overflow-hidden">
                  {RECORDING_PULSE_HEIGHTS.map((pct, i) => (
                    <span
                      key={i}
                      style={{ height: `${pct}%` }}
                      className="w-[3px] rounded-full bg-rose-500/75 animate-pulse"
                    />
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              aria-label={t.messages.sendVoiceAria}
              onClick={() => stopVoiceRecording(false)}
              className={`w-11 h-11 rounded-full ${themeMeta.primaryButtonClass} hover:brightness-110 text-white flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0`}
            >
              <Send className="w-[18px] h-[18px]" />
            </button>
          </div>
        ) : recordedPreview ? (
          <div className="flex items-center justify-between gap-2">
            <audio
              ref={previewAudioRef}
              src={recordedPreview.url}
              onEnded={() => setPreviewPlaying(false)}
              onPause={() => setPreviewPlaying(false)}
              onPlay={() => setPreviewPlaying(true)}
              className="hidden"
            />
            <div className="flex-1 flex items-center justify-between gap-2.5 rounded-full bg-[var(--vs-surface-subtle)] border border-[var(--vs-accent)]/40 px-2.5 py-1.5">
              <button
                type="button"
                aria-label={isPl ? 'Usuń nagranie' : 'Discard recording'}
                disabled={sending}
                onClick={discardRecordedPreview}
                className="w-9 h-9 rounded-full flex items-center justify-center text-rose-400 hover:bg-rose-500/15 cursor-pointer shrink-0 disabled:opacity-40"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-label={previewPlaying ? t.messages.pauseVoiceAria : t.messages.playVoiceAria}
                onClick={() => {
                  const el = previewAudioRef.current;
                  if (!el) return;
                  if (previewPlaying) {
                    el.pause();
                  } else {
                    void el.play().catch(() => setPreviewPlaying(false));
                  }
                }}
                className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--vs-accent)] text-white hover:brightness-110 cursor-pointer shrink-0"
              >
                {previewPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current translate-x-[1px]" />
                )}
              </button>

              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
                  {isPl ? 'Podgląd nagrania' : 'Voice preview'}
                </p>
                <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)]">
                  {uploadProgress !== null
                    ? format(t.messages.uploadingMediaStatus, { percent: uploadProgress })
                    : formatRecordingSeconds(recordedPreview.durationSec)}
                </p>
              </div>
            </div>

            <button
              type="button"
              aria-label={t.messages.sendVoiceAria}
              disabled={sending}
              onClick={() => void sendRecordedPreview()}
              className={`w-11 h-11 rounded-full ${themeMeta.primaryButtonClass} hover:brightness-110 text-white flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0 disabled:opacity-40`}
            >
              {sending ? <VibeLoader size="sm" /> : <Send className="w-[18px] h-[18px]" />}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex items-end gap-2">
            <div className="flex-1 min-w-0 flex items-end gap-0.5 rounded-[24px] bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] px-1.5 py-1 focus-within:border-[var(--vs-accent)] focus-within:ring-2 focus-within:ring-[var(--vs-accent)]/15 transition-all">
              <button
                type="button"
                aria-label={t.messages.emojiPickerAria}
                onClick={() => setShowEmojiPicker((prev) => !prev)}
                disabled={!canCompose || sending}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--vs-ink-secondary)] hover:text-[var(--vs-accent)] transition-colors cursor-pointer shrink-0 disabled:opacity-40"
              >
                <Smile className="w-[19px] h-[19px]" />
              </button>

              <textarea
                ref={composerTextareaRef}
                rows={1}
                value={draftBody}
                onChange={(e) => {
                  const el = e.target;
                  const val = el.value;
                  setDraftBody(val);
                  onDraftChange?.(conversation.id, val);
                  el.style.height = 'auto';
                  el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
                  if (sendError) onClearSendError();
                  onTypingChange(val.trim().length > 0);
                }}
                onKeyDown={(e) => {
                  if (
                    e.key === 'Enter' &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    void submitCurrentDraft();
                  }
                }}
                onBlur={() => onTypingChange(false)}
                placeholder={
                  pendingMedia
                    ? t.messages.attachMediaCaptionPlaceholder
                    : t.messages.composerPlaceholder
                }
                maxLength={4000}
                disabled={!canCompose || sending}
                className="flex-1 min-w-0 min-h-[36px] max-h-[120px] px-1.5 py-1.5 bg-transparent text-sm leading-snug text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] resize-none overflow-y-auto focus:outline-none disabled:opacity-50"
              />

              <button
                type="button"
                aria-label={t.messages.attachMediaAria}
                title={t.messages.attachMediaAria}
                onClick={() => fileInputRef.current?.click()}
                disabled={!canCompose || sending}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--vs-ink-secondary)] hover:text-[var(--vs-accent)] transition-colors cursor-pointer shrink-0 disabled:opacity-40"
              >
                <ImagePlus className="w-[19px] h-[19px]" />
              </button>

              <button
                type="button"
                aria-label={isPl ? 'Udostępnij lokalizację' : 'Share location'}
                title={isPl ? 'Udostępnij lokalizację' : 'Share location'}
                onClick={handlePickLocation}
                disabled={!canCompose || sending || locatingBusy}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--vs-ink-secondary)] hover:text-[var(--vs-accent)] transition-colors cursor-pointer shrink-0 disabled:opacity-40"
              >
                <MapPin className={`w-[18px] h-[18px] ${locatingBusy ? 'animate-pulse text-[var(--vs-accent)]' : ''}`} />
              </button>

              <button
                type="button"
                aria-label={t.messages.cameraPhotoAria}
                title={t.messages.cameraPhotoAria}
                onClick={() => setCameraModalOpen(true)}
                disabled={!canCompose || sending}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--vs-ink-secondary)] hover:text-[var(--vs-accent)] transition-colors cursor-pointer shrink-0 disabled:opacity-40"
              >
                <Camera className="w-[19px] h-[19px]" />
              </button>
            </div>

            {!draftBody.trim() && !pendingMedia && !pendingLocation ? (
              <button
                type="button"
                aria-label={t.messages.recordVoiceAria}
                title={t.messages.voiceHoldHint}
                onClick={() => void startVoiceRecording()}
                disabled={!canCompose || sending}
                className={`w-11 h-11 rounded-full ${themeMeta.primaryButtonClass} hover:brightness-110 text-white flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0 disabled:opacity-40`}
              >
                <Mic className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={sending || !canCompose || (!draftBody.trim() && !pendingMedia && !pendingLocation)}
                aria-label={t.messages.sendBtn}
                className={`w-11 h-11 rounded-full ${themeMeta.primaryButtonClass} hover:brightness-110 text-white flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0 disabled:opacity-40`}
              >
                {sending ? (
                  <VibeLoader size="sm" />
                ) : (
                  <Send className="w-[18px] h-[18px] translate-x-[1px] rtl:translate-x-[-1px] rtl:rotate-180" />
                )}
              </button>
            )}
          </form>
        )}
      </div>

      {/* E2EE Security Verification Modal */}
      <Modal
        isOpen={securityModalOpen}
        onClose={() => setSecurityModalOpen(false)}
        title={t.messages.e2eeSecurityTitle}
        maxWidthClass="md:max-w-md"
        footer={
          <Button variant="secondary" onClick={() => setSecurityModalOpen(false)}>
            {t.common.close}
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--vs-accent-soft)] border border-[var(--vs-accent)]/20">
            <div className="w-10 h-10 rounded-xl bg-[var(--vs-accent)] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <p className="text-sm font-bold text-[var(--vs-ink)]">
                {isEcdhActive ? t.messages.e2eeBadgeActive : t.messages.e2eeBadgeSealed}
              </p>
              <p className="text-xs text-[var(--vs-ink-secondary)] leading-relaxed">
                {isEcdhActive
                  ? t.messages.e2eeSecurityDescEcdh
                  : t.messages.e2eeSecurityDescSealed}
              </p>
            </div>
          </div>

          {securityLoading ? (
            <div className="py-6 flex justify-center">
              <VibeLoader size="sm" />
            </div>
          ) : securityInfo?.safetyCode ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--vs-ink)]">
                <KeyRound className="w-3.5 h-3.5 text-[var(--vs-accent)]" />
                <span>{t.messages.e2eeSafetyCodeLabel}</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] font-mono-tabular text-sm sm:text-base font-semibold tracking-widest text-center text-[var(--vs-ink)] select-all leading-relaxed">
                {securityInfo.safetyCode}
              </div>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Copy className="w-3.5 h-3.5" />}
                onClick={async () => {
                  if (!securityInfo.safetyCode) return;
                  const copied = await copySafetyText(securityInfo.safetyCode);
                  if (copied) {
                    showToast({
                      variant: 'success',
                      title: t.messages.e2eeSafetyCodeCopied,
                    });
                  }
                }}
                className="w-full !rounded-xl"
              >
                {t.messages.e2eeCopySafetyCodeBtn}
              </Button>
            </div>
          ) : null}
        </div>
      </Modal>

      {/* Direct Camera Photo Modal inside Chat */}
      <Modal
        isOpen={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        title={t.moments.cameraTitle}
        maxWidthClass="md:max-w-lg"
      >
        {cameraModalOpen && (
          <CameraCapturePanel
            onCapture={(file) => {
              setDraftFile(file, 'image');
              setCameraModalOpen(false);
            }}
            onCancel={() => setCameraModalOpen(false)}
            onPickFromGallery={() => fileInputRef.current?.click()}
          />
        )}
      </Modal>

      {/* Image Lightbox Preview */}
      {lightboxImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImageUrl(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label={t.messages.imageLightboxCloseAria}
            onClick={() => setLightboxImageUrl(null)}
            className="absolute top-4 end-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImageUrl}
            alt={t.messages.photoPreviewLabel}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90dvh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
      {/* Shared Media, Voice & Links Modal */}
      <Modal
        isOpen={mediaDrawerOpen}
        onClose={() => setMediaDrawerOpen(false)}
        title={isPl ? 'Multimedia i linki' : 'Media & links'}
        description={chatDisplayName}
        maxWidthClass="md:max-w-lg"
        footer={
          <Button variant="secondary" onClick={() => setMediaDrawerOpen(false)}>
            {t.common.close}
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
            {(
              [
                { id: 'media', label: isPl ? `Zdjęcia (${sharedMediaItems.length})` : `Media (${sharedMediaItems.length})` },
                { id: 'voice', label: isPl ? `Głos (${sharedVoiceItems.length})` : `Voice (${sharedVoiceItems.length})` },
                { id: 'links', label: isPl ? `Linki (${sharedLinkItems.length})` : `Links (${sharedLinkItems.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMediaDrawerTab(tab.id)}
                className={`min-h-[34px] px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  mediaDrawerTab === tab.id
                    ? 'bg-[var(--vs-surface-elevated)] text-[var(--vs-ink)] shadow-2xs border border-[var(--vs-border)]'
                    : 'text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="max-h-[340px] overflow-y-auto">
            {mediaDrawerTab === 'media' && (
              sharedMediaItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--vs-ink-muted)]">
                  {isPl ? 'Brak udostępnionych zdjęć ani filmów w tej rozmowie.' : 'No shared photos or videos yet.'}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {sharedMediaItems.map((m) => (
                    <div key={m.id} className="rounded-xl overflow-hidden border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]">
                      <EncryptedMediaContent
                        currentUid={currentUid}
                        partnerUid={conversation.partnerId}
                        conversationId={conversation.id}
                        msg={m}
                        isMine={m.senderId === currentUid}
                        chatTheme={activeChatTheme}
                        onOpenLightbox={(url) => setLightboxImageUrl(url)}
                      />
                    </div>
                  ))}
                </div>
              )
            )}

            {mediaDrawerTab === 'voice' && (
              sharedVoiceItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--vs-ink-muted)]">
                  {isPl ? 'Brak wiadomości głosowych.' : 'No voice messages yet.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {sharedVoiceItems.map((m) => (
                    <div
                      key={m.id}
                      className="p-2.5 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] space-y-1"
                    >
                      <EncryptedMediaContent
                        currentUid={currentUid}
                        partnerUid={conversation.partnerId}
                        conversationId={conversation.id}
                        msg={m}
                        isMine={false}
                        chatTheme={activeChatTheme}
                        onOpenLightbox={(url) => setLightboxImageUrl(url)}
                      />
                      <p className="px-3.5 text-[10px] text-[var(--vs-ink-muted)] font-mono-tabular">
                        {formatRelativeTime(m.createdAt, language)}
                      </p>
                    </div>
                  ))}
                </div>
              )
            )}

            {mediaDrawerTab === 'links' && (
              sharedLinkItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--vs-ink-muted)]">
                  {isPl ? 'Brak udostępnionych linków.' : 'No shared links yet.'}
                </p>
              ) : (
                <div className="divide-y divide-[var(--vs-border)] rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]">
                  {sharedLinkItems.map((item) => (
                    <a
                      key={item.id}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:bg-[var(--vs-surface-hover)] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Link2 className="w-4 h-4 text-[var(--vs-accent)] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[var(--vs-ink)] truncate">
                            {item.url}
                          </p>
                          <p className="text-[10.5px] text-[var(--vs-ink-muted)]">
                            {formatRelativeTime(item.createdAt, language)}
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[var(--vs-ink-muted)] shrink-0" />
                    </a>
                  ))}
                </div>
              )
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
