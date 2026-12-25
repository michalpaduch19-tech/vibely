import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Bell,
  BellOff,
  CheckCheck,
  Clock,
  Inbox,
  Lock,
  MailOpen,
  MessageSquare,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  SquarePen,
  Star,
  Trash2,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { ConversationRecord, UserProfile } from '../../types/vibe';
import { getConversationDisplayName } from '../../utils/chatThemes';
import { formatRelativeTime } from '../../utils/formatters';
import { getEffectivePremiumCustomization } from '../../utils/premium';
import { Avatar } from '../ui/Avatar';
import { Button, IconButton } from '../ui/Button';
import { VibeLoader } from '../ui/FeedbackStates';

type InboxTab = 'all' | 'unread' | 'important' | 'requests' | 'archived';
type SearchScope = 'all' | 'chats' | 'people';

interface MessagesInboxProps {
  currentUid: string;
  conversations: ConversationRecord[];
  convsLoading: boolean;
  activeConvId: string | null;
  unreadByConversation: Record<string, number>;
  unreadTotal: number;
  activeFriends: UserProfile[];
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  creatorResults: UserProfile[];
  creatorSearching: boolean;
  openingPartnerUid: string | null;
  isUserOnline: (uid: string) => boolean;
  isPartnerTypingInConv: (conv: ConversationRecord) => boolean;
  onSelectConversation: (convId: string) => void;
  onOpenUserChat: (uid: string) => void;
  onOpenNewMessage: () => void;
  onOpenChatSettings: () => void;
  onTogglePin: (conv: ConversationRecord) => void;
  onRequestRenameConversation: (conv: ConversationRecord) => void;
  onRequestDeleteConversation: (conv: ConversationRecord) => void;
  onMarkConversationRead?: (conv: ConversationRecord) => void;
  onMarkAllRead?: () => void;
  markingAllRead?: boolean;
  pushWebConfigured: boolean;
  pushWebSupported: boolean;
  pushPermissionState: NotificationPermission | 'unsupported';
  pushTokenRegistered: boolean;
  enablingPush: boolean;
  onEnablePush: () => void;
  followingIds?: Set<string>;
  pendingFollowIds?: Set<string>;
  followBusyUid?: string | null;
  onToggleFollowCreator?: (person: UserProfile) => void;
  isOnline?: boolean;
  mutedConvIds?: Set<string>;
  archivedConvIds?: Set<string>;
  starredConvIds?: Set<string>;
  manualUnreadConvIds?: Set<string>;
  requestConvIds?: Set<string>;
  onToggleMute?: (conv: ConversationRecord) => void;
  onToggleArchive?: (conv: ConversationRecord) => void;
  onToggleStar?: (conv: ConversationRecord) => void;
  onToggleManualUnread?: (conv: ConversationRecord) => void;
  searchHistory?: string[];
  onCommitSearchQuery?: (query: string) => void;
  onRemoveSearchHistory?: (query: string) => void;
  onClearSearchHistory?: () => void;
}

function renderHighlightedText(text: string, query: string): React.ReactNode {
  const q = query.trim().replace(/^@+/, '');
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-[var(--vs-accent)]/25 text-[var(--vs-ink)] rounded px-0.5">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export function MessagesInbox({
  currentUid,
  conversations,
  convsLoading,
  activeConvId,
  unreadByConversation,
  unreadTotal,
  activeFriends,
  searchQuery,
  onSearchQueryChange,
  creatorResults,
  creatorSearching,
  openingPartnerUid,
  isUserOnline,
  isPartnerTypingInConv,
  onSelectConversation,
  onOpenUserChat,
  onOpenNewMessage,
  onOpenChatSettings,
  onTogglePin,
  onRequestRenameConversation,
  onRequestDeleteConversation,
  onMarkConversationRead,
  onMarkAllRead,
  markingAllRead = false,
  pushWebConfigured,
  pushWebSupported,
  pushPermissionState,
  pushTokenRegistered,
  enablingPush,
  onEnablePush,
  followingIds,
  pendingFollowIds,
  followBusyUid,
  onToggleFollowCreator,
  isOnline = true,
  mutedConvIds,
  archivedConvIds,
  starredConvIds,
  manualUnreadConvIds,
  requestConvIds,
  onToggleMute,
  onToggleArchive,
  onToggleStar,
  onToggleManualUnread,
  searchHistory = [],
  onCommitSearchQuery,
  onRemoveSearchHistory,
  onClearSearchHistory,
}: MessagesInboxProps) {
  const { language, t, format } = useLanguage();
  const { navigateToPath } = useRouter();
  const [openMenuConvId, setOpenMenuConvId] = useState<string | null>(null);
  const [inboxFilter, setInboxFilter] = useState<InboxTab>('all');
  const [searchScope, setSearchScope] = useState<SearchScope>('all');
  const [searchFocused, setSearchFocused] = useState(false);

  const isPl = language === 'pl';

  useEffect(() => {
    if (!openMenuConvId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuConvId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openMenuConvId]);

  const normalizedQuery = searchQuery.trim().toLowerCase().replace(/^@+/, '');

  const isConvUnread = (conv: ConversationRecord): boolean => {
    const hasManual = Boolean(manualUnreadConvIds?.has(conv.id));
    if (hasManual) return true;
    if (conv.id === activeConvId) return false;
    return (unreadByConversation[conv.id] || 0) > 0;
  };

  const mainConvs = useMemo(
    () =>
      conversations.filter(
        (c) => !archivedConvIds?.has(c.id) && !requestConvIds?.has(c.id)
      ),
    [archivedConvIds, conversations, requestConvIds]
  );

  const archivedConvs = useMemo(
    () => conversations.filter((c) => Boolean(archivedConvIds?.has(c.id))),
    [archivedConvIds, conversations]
  );

  const requestConvs = useMemo(
    () =>
      conversations.filter(
        (c) => Boolean(requestConvIds?.has(c.id)) && !archivedConvIds?.has(c.id)
      ),
    [archivedConvIds, conversations, requestConvIds]
  );

  const importantConvs = useMemo(
    () =>
      mainConvs.filter(
        (c) => Boolean(c.pinnedBy?.includes(currentUid)) || Boolean(starredConvIds?.has(c.id))
      ),
    [currentUid, mainConvs, starredConvIds]
  );

  const unreadMainCount = useMemo(
    () => mainConvs.filter((c) => isConvUnread(c)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeConvId, mainConvs, manualUnreadConvIds, unreadByConversation]
  );

  const filteredConversations = useMemo(() => {
    if (normalizedQuery) {
      return conversations.filter((conv) => {
        const customName = conv.customNames?.[currentUid]?.toLowerCase() || '';
        const name = conv.partnerProfile?.displayName?.toLowerCase() || '';
        const handle = conv.partnerProfile?.handle?.toLowerCase() || '';
        const preview = conv.lastMessagePreview?.toLowerCase() || '';
        return (
          customName.includes(normalizedQuery) ||
          name.includes(normalizedQuery) ||
          handle.includes(normalizedQuery) ||
          preview.includes(normalizedQuery)
        );
      });
    }

    if (inboxFilter === 'archived') return archivedConvs;
    if (inboxFilter === 'requests') return requestConvs;
    if (inboxFilter === 'important') return importantConvs;
    if (inboxFilter === 'unread') {
      return mainConvs.filter((conv) => isConvUnread(conv));
    }
    return mainConvs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeConvId,
    archivedConvs,
    conversations,
    currentUid,
    importantConvs,
    inboxFilter,
    mainConvs,
    manualUnreadConvIds,
    normalizedQuery,
    requestConvs,
    unreadByConversation,
  ]);

  const sortedFriends = useMemo(() => {
    return [...activeFriends].sort((a, b) => {
      const aOnline = isUserOnline(a.uid) ? 1 : 0;
      const bOnline = isUserOnline(b.uid) ? 1 : 0;
      return bOnline - aOnline;
    });
  }, [activeFriends, isUserOnline]);

  const pinnedConvs = useMemo(
    () =>
      inboxFilter === 'all' || inboxFilter === 'important'
        ? filteredConversations.filter((c) => c.pinnedBy?.includes(currentUid))
        : [],
    [currentUid, filteredConversations, inboxFilter]
  );
  const regularConvs = useMemo(
    () =>
      inboxFilter === 'all' || inboxFilter === 'important'
        ? filteredConversations.filter((c) => !c.pinnedBy?.includes(currentUid))
        : filteredConversations,
    [currentUid, filteredConversations, inboxFilter]
  );

  const renderConversationRow = (conv: ConversationRecord, openUpward = false) => {
    const isActive = conv.id === activeConvId;
    const isPinned = Boolean(conv.pinnedBy?.includes(currentUid));
    const isMuted = Boolean(mutedConvIds?.has(conv.id));
    const isArchived = Boolean(archivedConvIds?.has(conv.id));
    const isStarred = Boolean(starredConvIds?.has(conv.id));
    const isManualUnread = Boolean(manualUnreadConvIds?.has(conv.id));
    const isRequest = Boolean(requestConvIds?.has(conv.id));
    const partner = conv.partnerProfile;
    const displayName = getConversationDisplayName(
      conv,
      currentUid,
      t.messages.unavailablePartner
    );
    const handle = partner?.handle || conv.partnerId.slice(0, 8);
    const realUnread = isActive ? 0 : unreadByConversation[conv.id] || 0;
    const showUnreadState = realUnread > 0 || isManualUnread;
    const online = isUserOnline(conv.partnerId);
    const typingHere = isPartnerTypingInConv(conv);
    const menuOpen = openMenuConvId === conv.id;
    const hasEncryptedFallback =
      Boolean(conv.lastMessageEncrypted) && !conv.lastMessagePreview;
    const previewText = typingHere
      ? t.messages.typingStatus
      : conv.lastMessagePreview
      ? conv.lastMessagePreview
      : hasEncryptedFallback
      ? t.messages.e2eeLockedPreview
      : `@${handle}`;
    const partnerPrem = getEffectivePremiumCustomization(partner);

    return (
      <div
        key={conv.id}
        className={`group relative flex items-center gap-1.5 px-3 sm:px-4 py-2.5 transition-colors ${
          isActive
            ? 'bg-[var(--vs-accent-soft)]'
            : showUnreadState
            ? 'bg-[var(--vs-accent)]/[0.045] hover:bg-[var(--vs-surface-subtle)]'
            : 'hover:bg-[var(--vs-surface-subtle)]'
        }`}
      >
        {isActive && (
          <span
            aria-hidden="true"
            className="absolute start-0 top-2 bottom-2 w-[3px] rounded-e-full bg-[var(--vs-accent)]"
          />
        )}

        <button
          type="button"
          onClick={() => {
            setOpenMenuConvId(null);
            if (normalizedQuery && onCommitSearchQuery) {
              onCommitSearchQuery(searchQuery);
            }
            onSelectConversation(conv.id);
          }}
          className="flex items-center gap-3.5 min-w-0 flex-1 text-start cursor-pointer py-1"
        >
          <div className="relative shrink-0">
            <Avatar
              name={displayName}
              src={partner?.avatarUrl}
              preset={partner?.avatarPreset}
              premiumFrame={partnerPrem?.frameId}
              size="md"
            />
            {online && (
              <span
                aria-label={t.messages.onlineStatus}
                className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-[var(--vs-surface)]"
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <p
                  className={`text-sm truncate ${
                    showUnreadState
                      ? 'font-bold text-[var(--vs-ink)]'
                      : 'font-semibold text-[var(--vs-ink)]'
                  }`}
                >
                  {normalizedQuery
                    ? renderHighlightedText(displayName, normalizedQuery)
                    : displayName}
                </p>
                {isPinned && (
                  <Pin
                    className="w-3 h-3 text-[var(--vs-accent)] shrink-0 rotate-45"
                    aria-label={t.messages.pinnedSectionLabel}
                  />
                )}
                {isStarred && (
                  <Star
                    className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0"
                    aria-label={isPl ? 'Ważna rozmowa' : 'Important conversation'}
                  />
                )}
                {isMuted && (
                  <BellOff
                    className="w-3 h-3 text-[var(--vs-ink-muted)] shrink-0"
                    aria-label={isPl ? 'Wyciszona rozmowa' : 'Muted conversation'}
                  />
                )}
              </div>

              {conv.lastMessageAt && (
                <span
                  className={`text-[11px] font-mono-tabular whitespace-nowrap shrink-0 ${
                    showUnreadState
                      ? 'font-bold text-[var(--vs-accent)]'
                      : 'text-[var(--vs-ink-muted)]'
                  }`}
                >
                  {formatRelativeTime(conv.lastMessageAt, language)}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 mt-0.5 min-w-0">
              <p
                className={`text-xs truncate min-w-0 flex items-center gap-1 ${
                  typingHere
                    ? 'font-semibold text-[var(--vs-accent)]'
                    : showUnreadState
                    ? 'font-semibold text-[var(--vs-ink)]'
                    : 'text-[var(--vs-ink-secondary)]'
                }`}
              >
                {hasEncryptedFallback && !typingHere && (
                  <Lock className="w-3 h-3 shrink-0 text-[var(--vs-ink-muted)]" />
                )}
                {isRequest && !typingHere && (
                  <span className="text-[10px] font-bold uppercase tracking-wide text-amber-400 shrink-0">
                    {isPl ? 'Prośba ·' : 'Request ·'}
                  </span>
                )}
                <span className="truncate">
                  {normalizedQuery
                    ? renderHighlightedText(previewText, normalizedQuery)
                    : previewText}
                </span>
              </p>

              {realUnread > 0 ? (
                <span
                  aria-label={format(t.messages.unreadBadgeLabel, { count: realUnread })}
                  className={`min-w-[21px] h-[21px] px-1.5 rounded-full text-white text-[11px] font-bold font-mono-tabular inline-flex items-center justify-center shrink-0 shadow-2xs ${
                    isMuted ? 'bg-[var(--vs-ink-muted)]/70' : 'bg-[var(--vs-accent)]'
                  }`}
                >
                  {realUnread > 99 ? '99+' : realUnread}
                </span>
              ) : isManualUnread ? (
                <span
                  aria-label={isPl ? 'Oznaczono jako nieprzeczytaną' : 'Marked as unread'}
                  className="w-2.5 h-2.5 rounded-full bg-[var(--vs-accent)] shrink-0"
                />
              ) : null}
            </div>
          </div>
        </button>

        {/* Full Safe Row Context Menu */}
        <div className="relative shrink-0">
          <button
            type="button"
            aria-label={t.messages.conversationMenuAria}
            aria-expanded={menuOpen}
            onClick={(e) => {
              e.stopPropagation();
              setOpenMenuConvId((prev) => (prev === conv.id ? null : conv.id));
            }}
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface-hover)] transition-colors cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className={`vs-dropdown-in absolute end-0 ${
                openUpward ? 'bottom-11 origin-bottom-right' : 'top-10 origin-top-right'
              } z-30 w-56 rounded-2xl bg-[var(--vs-surface-elevated)] border border-[var(--vs-border)] shadow-xl p-1.5 space-y-0.5`}
            >
              {(realUnread > 0 || isManualUnread) && onMarkConversationRead && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuConvId(null);
                    if (isManualUnread && onToggleManualUnread) {
                      onToggleManualUnread(conv);
                    }
                    if (realUnread > 0) {
                      onMarkConversationRead(conv);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-[var(--vs-accent)]" />
                  <span>{t.messages.markAsRead}</span>
                </button>
              )}

              {!isManualUnread && realUnread === 0 && onToggleManualUnread && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuConvId(null);
                    onToggleManualUnread(conv);
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
                >
                  <MailOpen className="w-3.5 h-3.5 text-[var(--vs-accent)]" />
                  <span>{isPl ? 'Oznacz jako nieprzeczytaną' : 'Mark as unread'}</span>
                </button>
              )}

              {onToggleStar && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuConvId(null);
                    onToggleStar(conv);
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      isStarred ? 'text-amber-400 fill-amber-400' : 'text-amber-400'
                    }`}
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
                    setOpenMenuConvId(null);
                    onToggleMute(conv);
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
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

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuConvId(null);
                  onTogglePin(conv);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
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
                  setOpenMenuConvId(null);
                  onRequestRenameConversation(conv);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-[var(--vs-accent)]" />
                <span>{t.messages.renameChatMenuOption}</span>
              </button>

              {onToggleArchive && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuConvId(null);
                    onToggleArchive(conv);
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] flex items-center gap-2.5 cursor-pointer"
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

              <div className="my-1 border-t border-[var(--vs-border)]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuConvId(null);
                  onRequestDeleteConversation(conv);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.messages.deleteConversation}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const showChatsInSearch = searchScope === 'all' || searchScope === 'chats';
  const showPeopleInSearch = searchScope === 'all' || searchScope === 'people';

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[var(--vs-surface)] relative overflow-hidden">
      {openMenuConvId && (
        <div
          aria-hidden="true"
          onClick={() => setOpenMenuConvId(null)}
          className="fixed inset-0 z-20"
        />
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="shrink-0 px-4 py-2 bg-amber-500/15 border-b border-amber-500/30 text-amber-200 text-xs font-medium flex items-center gap-2"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {isPl
              ? 'Brak połączenia z internetem. Wyświetlane są zapisane rozmowy.'
              : 'You are offline. Showing cached conversations.'}
          </span>
        </div>
      )}

      {/* Header */}
      <div className="shrink-0 px-4 pt-[max(14px,env(safe-area-inset-top))] lg:pt-3.5 pb-3 border-b border-[var(--vs-border)] bg-[var(--vs-surface)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--vs-ink-muted)] font-medium">
              <span className="font-display text-sm font-extrabold tracking-tight text-[var(--vs-accent)]">
                Vibely
              </span>
              <span>·</span>
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--vs-accent)] shrink-0" />
              <span className="truncate">{t.messages.e2eeBadgeActive}</span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <h2 className="font-display text-xl font-bold tracking-tight text-[var(--vs-ink)]">
                {t.messages.inboxHeaderTitle}
              </h2>
              {unreadTotal > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold font-mono-tabular bg-[var(--vs-accent)] text-white">
                  {unreadTotal > 99 ? '99+' : unreadTotal}
                </span>
              )}
              {openingPartnerUid && <VibeLoader size="sm" />}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {unreadTotal > 0 && onMarkAllRead && (
              <IconButton
                label={t.messages.markAllAsRead}
                onClick={onMarkAllRead}
                disabled={markingAllRead}
                className="!rounded-xl text-[var(--vs-accent)]"
              >
                <CheckCheck className="w-4 h-4" />
              </IconButton>
            )}

            {pushWebConfigured &&
            pushWebSupported &&
            pushPermissionState === 'granted' &&
            pushTokenRegistered ? (
              <IconButton
                label={t.activity.pushEnabledBadge}
                onClick={onEnablePush}
                disabled={enablingPush}
                className="!rounded-xl bg-[var(--vs-accent-soft)] text-[var(--vs-accent)]"
              >
                <Bell className="w-4 h-4" />
              </IconButton>
            ) : (
              <IconButton
                label={
                  pushPermissionState === 'denied'
                    ? t.settings.webPushDeniedDesc
                    : t.messages.enablePushBtn
                }
                onClick={onEnablePush}
                disabled={enablingPush}
                className={`!rounded-xl ${
                  pushPermissionState === 'denied'
                    ? 'text-amber-500 hover:text-amber-600'
                    : ''
                }`}
              >
                <Bell className="w-4 h-4" />
              </IconButton>
            )}

            <IconButton
              label={t.messages.chatSettingsTitle}
              onClick={onOpenChatSettings}
              className="!rounded-xl"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </IconButton>

            <button
              type="button"
              onClick={onOpenNewMessage}
              aria-label={t.messages.newMessageBtnAria}
              title={t.messages.newMessageBtnAria}
              className="min-w-[44px] min-h-[44px] rounded-2xl bg-gradient-to-br from-[#5B37EB] to-[#6D4AFF] hover:brightness-110 text-white shadow-[0_6px_16px_rgba(91,55,235,0.28)] active:scale-95 transition-all flex items-center justify-center cursor-pointer"
            >
              <SquarePen className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--vs-ink-muted)] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => window.setTimeout(() => setSearchFocused(false), 150)}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchQuery.trim() && onCommitSearchQuery) {
                onCommitSearchQuery(searchQuery);
              }
            }}
            placeholder={t.messages.searchPlaceholder}
            className="w-full min-h-[44px] ps-10 pe-9 py-2 rounded-2xl text-sm bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] border border-[var(--vs-border)] focus:bg-[var(--vs-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label={t.common.close}
              onClick={() => {
                onSearchQueryChange('');
                setSearchScope('all');
              }}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Search History Chips */}
        {!normalizedQuery && searchFocused && searchHistory.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[var(--vs-ink-muted)] px-1">
              <span className="inline-flex items-center gap-1 font-medium">
                <Clock className="w-3 h-3" />
                {isPl ? 'Ostatnie wyszukiwania' : 'Recent searches'}
              </span>
              {onClearSearchHistory && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onClearSearchHistory}
                  className="text-[var(--vs-accent)] hover:underline font-medium cursor-pointer"
                >
                  {isPl ? 'Wyczyść' : 'Clear'}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {searchHistory.map((term) => (
                <div
                  key={term}
                  className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-xs text-[var(--vs-ink)]"
                >
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onSearchQueryChange(term)}
                    className="hover:text-[var(--vs-accent)] cursor-pointer truncate max-w-[140px]"
                  >
                    {term}
                  </button>
                  {onRemoveSearchHistory && (
                    <button
                      type="button"
                      aria-label={isPl ? `Usuń ${term}` : `Remove ${term}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onRemoveSearchHistory(term)}
                      className="w-4 h-4 rounded-full flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Search Result Filter Chips */}
        {normalizedQuery && (
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: isPl ? 'Wszystkie' : 'All' },
                { id: 'chats', label: isPl ? 'Rozmowy' : 'Chats' },
                { id: 'people', label: isPl ? 'Osoby' : 'People' },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setSearchScope(chip.id)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  searchScope === chip.id
                    ? 'bg-[var(--vs-accent)] text-white'
                    : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}

        {/* Inbox Filter Tabs */}
        {!normalizedQuery && conversations.length > 0 && (
          <div
            role="tablist"
            aria-label={t.messages.inboxHeaderTitle}
            className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inboxFilter === 'all'}
              onClick={() => setInboxFilter('all')}
              className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1 shrink-0 flex-1 ${
                inboxFilter === 'all'
                  ? 'bg-[var(--vs-surface-elevated)] text-[var(--vs-ink)] shadow-2xs border border-[var(--vs-border)]'
                  : 'text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)]'
              }`}
            >
              <span>{t.messages.filterAll ?? (isPl ? 'Wszystkie' : 'All')}</span>
              <span className="text-[10px] font-mono-tabular text-[var(--vs-ink-muted)]">
                {mainConvs.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={inboxFilter === 'unread'}
              onClick={() => setInboxFilter('unread')}
              className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1 shrink-0 flex-1 ${
                inboxFilter === 'unread'
                  ? 'bg-[var(--vs-surface-elevated)] text-[var(--vs-ink)] shadow-2xs border border-[var(--vs-border)]'
                  : 'text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)]'
              }`}
            >
              <span>{isPl ? 'Nieprzecz.' : 'Unread'}</span>
              {unreadMainCount > 0 && (
                <span className="min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--vs-accent)] text-white text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center">
                  {unreadMainCount > 99 ? '99+' : unreadMainCount}
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={inboxFilter === 'important'}
              onClick={() => setInboxFilter('important')}
              className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1 shrink-0 flex-1 ${
                inboxFilter === 'important'
                  ? 'bg-[var(--vs-surface-elevated)] text-[var(--vs-ink)] shadow-2xs border border-[var(--vs-border)]'
                  : 'text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)]'
              }`}
            >
              <span>{isPl ? 'Ważne' : 'Important'}</span>
              {importantConvs.length > 0 && (
                <span className="text-[10px] font-mono-tabular text-amber-400">
                  {importantConvs.length}
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={inboxFilter === 'requests'}
              onClick={() => setInboxFilter('requests')}
              className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1 shrink-0 flex-1 ${
                inboxFilter === 'requests'
                  ? 'bg-[var(--vs-surface-elevated)] text-[var(--vs-ink)] shadow-2xs border border-[var(--vs-border)]'
                  : 'text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)]'
              }`}
            >
              <span>{isPl ? 'Prośby' : 'Requests'}</span>
              {requestConvs.length > 0 && (
                <span className="min-w-[17px] h-[17px] px-1 rounded-full bg-amber-500 text-black text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center">
                  {requestConvs.length}
                </span>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Compact Archived Switcher */}
      {!normalizedQuery && (archivedConvs.length > 0 || inboxFilter === 'archived') && (
        <button
          type="button"
          onClick={() => setInboxFilter((prev) => (prev === 'archived' ? 'all' : 'archived'))}
          className="shrink-0 w-full px-4 py-2 border-b border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/70 hover:bg-[var(--vs-surface-subtle)] flex items-center justify-between text-xs font-medium text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            {inboxFilter === 'archived' ? (
              <Inbox className="w-3.5 h-3.5 text-[var(--vs-accent)]" />
            ) : (
              <Archive className="w-3.5 h-3.5 text-[var(--vs-ink-muted)]" />
            )}
            <span>
              {inboxFilter === 'archived'
                ? isPl
                  ? 'Wróć do skrzynki głównej'
                  : 'Back to inbox'
                : isPl
                ? 'Zarchiwizowane rozmowy'
                : 'Archived conversations'}
            </span>
          </span>
          {inboxFilter !== 'archived' && (
            <span className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)]">
              {archivedConvs.length}
            </span>
          )}
        </button>
      )}

      {/* Active Friends Horizontal Strip */}
      {!normalizedQuery && inboxFilter === 'all' && sortedFriends.length > 0 && (
        <div className="shrink-0 px-4 py-3 border-b border-[var(--vs-border)] bg-[var(--vs-surface)]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vs-ink-muted)] mb-2.5">
            {t.messages.activeFriendsTitle}
          </p>
          <div className="flex items-start gap-3 overflow-x-auto no-scrollbar pb-0.5">
            {sortedFriends.map((friend) => {
              const online = isUserOnline(friend.uid);
              return (
                <button
                  key={friend.uid}
                  type="button"
                  onClick={() => onOpenUserChat(friend.uid)}
                  className="flex flex-col items-center gap-1.5 w-[74px] shrink-0 group cursor-pointer"
                >
                  <div className="relative">
                    <div
                      className={`p-[2px] rounded-full transition-transform duration-150 group-hover:scale-105 ${
                        online
                          ? 'bg-gradient-to-tr from-[#5B37EB] via-[#6D4AFF] to-emerald-400'
                          : 'bg-[var(--vs-border-strong)]'
                      }`}
                    >
                      <div className="p-[2px] rounded-full bg-[var(--vs-surface)]">
                        <Avatar
                          name={friend.displayName}
                          src={friend.avatarUrl}
                          preset={friend.avatarPreset}
                          premiumFrame={getEffectivePremiumCustomization(friend)?.frameId}
                          size="md"
                        />
                      </div>
                    </div>
                    {online && (
                      <span
                        aria-label={t.messages.onlineStatus}
                        className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-[var(--vs-surface)]"
                      />
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-[var(--vs-ink)] truncate w-full text-center">
                    {friend.displayName.split(' ')[0] || friend.handle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search Results OR Conversations List */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        {normalizedQuery ? (
          <div className="divide-y divide-[var(--vs-border)]">
            {showChatsInSearch && filteredConversations.length > 0 && (
              <div>
                <div className="px-4 py-2 bg-[var(--vs-surface-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--vs-ink-muted)]">
                  {t.messages.allChatsSectionLabel}
                </div>
                <div className="divide-y divide-[var(--vs-border)]">
                  {filteredConversations.map((conv, idx) =>
                    renderConversationRow(
                      conv,
                      (!showPeopleInSearch || creatorResults.length === 0) &&
                        filteredConversations.length >= 2 &&
                        idx >= filteredConversations.length - 1
                    )
                  )}
                </div>
              </div>
            )}

            {showPeopleInSearch && (
              <div>
                <div className="px-4 py-2 bg-[var(--vs-surface-subtle)] flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--vs-ink-muted)]">
                  <span>{t.messages.searchResultsHeader}</span>
                  {creatorSearching && <VibeLoader size="sm" />}
                </div>

                {!creatorSearching &&
                creatorResults.length === 0 &&
                (!showChatsInSearch || filteredConversations.length === 0) ? (
                  <p className="p-6 text-xs text-center text-[var(--vs-ink-muted)]">
                    {t.messages.noSearchResults}
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--vs-border)]">
                    {creatorResults.map((person) => {
                      const online = isUserOnline(person.uid);
                      const isFollowing = !followingIds || followingIds.has(person.uid);
                      const isPendingFollow = Boolean(pendingFollowIds?.has(person.uid));
                      return (
                        <div
                          key={person.uid}
                          className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--vs-surface-subtle)] transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (onCommitSearchQuery) onCommitSearchQuery(searchQuery);
                              navigateToPath(`/profile?uid=${encodeURIComponent(person.uid)}`);
                            }}
                            aria-label={format(t.messages.viewProfileAria, {
                              handle: person.handle,
                            })}
                            className="flex items-center gap-3.5 min-w-0 flex-1 text-start cursor-pointer group"
                          >
                            <div className="relative shrink-0">
                              <Avatar
                                name={person.displayName}
                                src={person.avatarUrl}
                                preset={person.avatarPreset}
                                premiumFrame={getEffectivePremiumCustomization(person)?.frameId}
                                size="md"
                              />
                              {online && (
                                <span
                                  aria-label={t.messages.onlineStatus}
                                  className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-[var(--vs-surface)]"
                                />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[var(--vs-ink)] group-hover:text-[var(--vs-accent)] truncate transition-colors">
                                {renderHighlightedText(person.displayName, normalizedQuery)}
                              </p>
                              <p className="text-xs text-[var(--vs-ink-muted)] truncate">
                                @{renderHighlightedText(person.handle, normalizedQuery)}
                              </p>
                            </div>
                          </button>

                          {isFollowing || !onToggleFollowCreator ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              isLoading={openingPartnerUid === person.uid}
                              leftIcon={<MessageSquare className="w-3.5 h-3.5" />}
                              onClick={() => {
                                if (onCommitSearchQuery) onCommitSearchQuery(searchQuery);
                                onOpenUserChat(person.uid);
                              }}
                              className="!rounded-xl shrink-0"
                            >
                              {t.messages.sendMessageBtn}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant={isPendingFollow ? 'secondary' : 'primary'}
                              isLoading={followBusyUid === person.uid}
                              leftIcon={<UserPlus className="w-3.5 h-3.5" />}
                              onClick={() => onToggleFollowCreator(person)}
                              className="!rounded-xl shrink-0"
                            >
                              {isPendingFollow
                                ? t.profile.requestedBtn
                                : t.messages.followToMessageBtn}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {searchScope === 'chats' && filteredConversations.length === 0 && (
              <p className="p-6 text-xs text-center text-[var(--vs-ink-muted)]">
                {t.messages.noSearchResults}
              </p>
            )}
          </div>
        ) : convsLoading && conversations.length === 0 ? (
          <div className="py-12 flex justify-center">
            <VibeLoader size="sm" label={t.messages.loadingConversations} />
          </div>
        ) : conversations.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--vs-accent-soft)] text-[var(--vs-accent)] flex items-center justify-center">
              <MessageSquare className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-[var(--vs-ink)]">
              {t.messages.emptyInboxTitle}
            </p>
            <p className="text-xs text-[var(--vs-ink-secondary)] max-w-xs mx-auto leading-relaxed">
              {t.messages.emptyInboxDesc}
            </p>
            <Button
              size="sm"
              onClick={onOpenNewMessage}
              leftIcon={<SquarePen className="w-3.5 h-3.5" />}
              className="!rounded-xl"
            >
              {t.messages.newMessageBtnAria}
            </Button>
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--vs-accent-soft)] text-[var(--vs-accent)] flex items-center justify-center">
              {inboxFilter === 'unread' ? (
                <CheckCheck className="w-6 h-6" />
              ) : inboxFilter === 'important' ? (
                <Star className="w-6 h-6" />
              ) : inboxFilter === 'requests' ? (
                <Inbox className="w-6 h-6" />
              ) : inboxFilter === 'archived' ? (
                <Archive className="w-6 h-6" />
              ) : (
                <MessageSquare className="w-6 h-6" />
              )}
            </div>
            <p className="text-sm font-semibold text-[var(--vs-ink)]">
              {inboxFilter === 'unread'
                ? t.messages.noUnreadTitle ?? (isPl ? 'Wszystko przeczytane' : 'All caught up')
                : inboxFilter === 'important'
                ? isPl
                  ? 'Brak ważnych rozmów'
                  : 'No important chats'
                : inboxFilter === 'requests'
                ? isPl
                  ? 'Brak próśb o wiadomości'
                  : 'No message requests'
                : inboxFilter === 'archived'
                ? isPl
                  ? 'Archiwum jest puste'
                  : 'Archive is empty'
                : t.messages.emptyInboxTitle}
            </p>
            <p className="text-xs text-[var(--vs-ink-secondary)] max-w-xs mx-auto leading-relaxed">
              {inboxFilter === 'unread'
                ? t.messages.noUnreadDesc ??
                  (isPl
                    ? 'Nie masz żadnych nieprzeczytanych rozmów.'
                    : 'You have no unread conversations.')
                : inboxFilter === 'important'
                ? isPl
                  ? 'Przypnij rozmowę lub oznacz ją gwiazdką w menu kontekstowym.'
                  : 'Pin or star a conversation from its menu.'
                : inboxFilter === 'requests'
                ? isPl
                  ? 'Nowe wiadomości od osób, których nie obserwujesz, pojawią się tutaj.'
                  : 'Messages from people you do not follow appear here.'
                : inboxFilter === 'archived'
                ? isPl
                  ? 'Zarchiwizowane rozmowy znajdziesz w tym miejscu.'
                  : 'Archived conversations will appear here.'
                : t.messages.emptyInboxDesc}
            </p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setInboxFilter('all')}
              className="!rounded-xl"
            >
              {t.messages.filterAll ?? (isPl ? 'Wszystkie' : 'All')}
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-[var(--vs-border)]/80">
            {inboxFilter === 'requests' && (
              <div className="px-4 py-2.5 bg-amber-500/10 border-b border-amber-500/20 text-[11px] text-amber-200 leading-snug">
                {isPl
                  ? 'Osoby poniżej nie znajdują się na liście obserwowanych. Podgląd nie oznacza wiadomości jako przeczytanych.'
                  : 'Previewing a request will not mark messages as read until you accept it.'}
              </div>
            )}

            {pinnedConvs.length > 0 && (
              <div>
                <div className="px-4 py-2 bg-[var(--vs-accent)]/[0.06] flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--vs-accent)]">
                  <Pin className="w-3 h-3" />
                  <span>{t.messages.pinnedSectionLabel}</span>
                </div>
                <div className="divide-y divide-[var(--vs-border)]/80">
                  {pinnedConvs.map((conv, idx) => {
                    const totalRows = pinnedConvs.length + regularConvs.length;
                    return renderConversationRow(
                      conv,
                      totalRows >= 2 && idx >= totalRows - 2
                    );
                  })}
                </div>
              </div>
            )}

            {regularConvs.length > 0 && (
              <div>
                {pinnedConvs.length > 0 && (
                  <div className="px-4 py-2 bg-[var(--vs-surface-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--vs-ink-muted)]">
                    {t.messages.allChatsSectionLabel}
                  </div>
                )}
                <div className="divide-y divide-[var(--vs-border)]/80">
                  {regularConvs.map((conv, idx) => {
                    const totalRows = pinnedConvs.length + regularConvs.length;
                    const globalIdx = pinnedConvs.length + idx;
                    return renderConversationRow(
                      conv,
                      totalRows >= 2 && globalIdx >= totalRows - 2
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
