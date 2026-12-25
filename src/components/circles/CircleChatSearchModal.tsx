import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Clock,
  Hash,
  History,
  Paperclip,
  Pin,
  Search,
  Star,
  X,
} from 'lucide-react';
import {
  type CircleChannelRecord,
  type CircleMemberRecord,
  type CircleMessageRecord,
  type CircleRecord,
} from '../../types/circles';
import {
  fetchCircleMessagesForSearch,
  updateMyMembershipPrefs,
} from '../../services/circles/circleRepository';
import { AuroraUserAvatar } from './CircleAuroraPrimitives';

interface CircleChatSearchModalProps {
  open: boolean;
  onClose: () => void;
  circle: CircleRecord;
  channels: CircleChannelRecord[];
  members: CircleMemberRecord[];
  myMember?: CircleMemberRecord;
  currentUid: string;
  currentHandle: string;
  isStaff: boolean;
  isPl: boolean;
  onJumpToMessage: (channelId: string, messageId: string) => void;
}

const RECENT_KEY_PREFIX = 'vibely_vc_chat_recent_';

function loadRecent(circleId: string): string[] {
  try {
    const raw = window.localStorage.getItem(`${RECENT_KEY_PREFIX}${circleId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}

function saveRecent(circleId: string, items: string[]) {
  try {
    window.localStorage.setItem(`${RECENT_KEY_PREFIX}${circleId}`, JSON.stringify(items.slice(0, 8)));
  } catch {
    // ignore storage errors
  }
}

export const CircleChatSearchModal: React.FC<CircleChatSearchModalProps> = ({
  open,
  onClose,
  circle,
  channels,
  members,
  myMember,
  currentUid,
  currentHandle,
  isStaff,
  isPl,
  onJumpToMessage,
}) => {
  const [queryText, setQueryText] = useState('');
  const [channelFilter, setChannelFilter] = useState('all');
  const [authorFilter, setAuthorFilter] = useState('all');
  const [dateRange, setDateRange] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [onlyAttachments, setOnlyAttachments] = useState(false);
  const [onlyMentions, setOnlyMentions] = useState(false);
  const [onlyPinned, setOnlyPinned] = useState(false);
  const [onlyImportant, setOnlyImportant] = useState(false);
  const [onlySaved, setOnlySaved] = useState(false);

  const [messages, setMessages] = useState<CircleMessageRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [recentQueries, setRecentQueries] = useState<string[]>([]);
  const [favoriteQueries, setFavoriteQueries] = useState<string[]>(myMember?.favoriteSearchQueries || []);

  useEffect(() => {
    setFavoriteQueries(myMember?.favoriteSearchQueries || []);
  }, [myMember?.favoriteSearchQueries]);

  const accessibleChannels = useMemo(
    () =>
      channels.filter((ch) => {
        if (ch.archived) return false;
        if (ch.visibility === 'staff' && !isStaff) return false;
        if (ch.inviteOnly && !isStaff && !(ch.allowedMemberIds || []).includes(currentUid)) return false;
        return true;
      }),
    [channels, isStaff, currentUid]
  );

  const accessibleChannelMap = useMemo(() => {
    const map = new Map<string, CircleChannelRecord>();
    for (const ch of accessibleChannels) map.set(ch.id, ch);
    return map;
  }, [accessibleChannels]);

  useEffect(() => {
    if (!open) return;
    setRecentQueries(loadRecent(circle.id));
    setLoading(true);
    void fetchCircleMessagesForSearch(circle.id, 250)
      .then((list) => setMessages(list.filter((m) => !m.deleted)))
      .catch(() => setMessages([]))
      .finally(() => setLoading(false));
  }, [open, circle.id]);

  const recordQuery = (q: string) => {
    const clean = q.trim();
    if (!clean || clean.length < 2) return;
    const next = [clean, ...recentQueries.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
    setRecentQueries(next);
    saveRecent(circle.id, next);
  };

  const toggleFavoriteQuery = async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    const exists = favoriteQueries.some((x) => x.toLowerCase() === clean.toLowerCase());
    const next = exists
      ? favoriteQueries.filter((x) => x.toLowerCase() !== clean.toLowerCase())
      : [clean, ...favoriteQueries].slice(0, 12);
    setFavoriteQueries(next);
    await updateMyMembershipPrefs(circle.id, currentUid, { favoriteSearchQueries: next }).catch(() => {});
  };

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const now = Date.now();
    const minTs =
      dateRange === 'today'
        ? now - 24 * 3600_000
        : dateRange === '7d'
          ? now - 7 * 24 * 3600_000
          : dateRange === '30d'
            ? now - 30 * 24 * 3600_000
            : 0;
    const myHandleLower = (currentHandle || '').toLowerCase();

    return messages.filter((m) => {
      // Strictly respect channel access permissions
      if (!accessibleChannelMap.has(m.channelId)) return false;
      if (channelFilter !== 'all' && m.channelId !== channelFilter) return false;
      if (authorFilter !== 'all' && m.senderId !== authorFilter) return false;
      if (minTs > 0 && Date.parse(m.createdAt) < minTs) return false;
      if (onlyAttachments && !m.mediaUrl && !(m.attachments && m.attachments.length > 0)) return false;
      if (
        onlyMentions &&
        !(
          (myHandleLower && m.mentions.some((x) => x.toLowerCase() === myHandleLower)) ||
          (m.roleMentions && m.roleMentions.length > 0)
        )
      ) {
        return false;
      }
      if (onlyPinned && !m.pinned) return false;
      if (onlyImportant && !m.important) return false;
      if (onlySaved && !(m.savedBy || []).includes(currentUid)) return false;
      if (q) {
        const hay = `${m.text} ${m.senderName} ${m.senderHandle} ${m.fileName || ''} ${(m.attachments || []).map((a) => a.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    messages,
    accessibleChannelMap,
    channelFilter,
    authorFilter,
    dateRange,
    onlyAttachments,
    onlyMentions,
    onlyPinned,
    onlyImportant,
    onlySaved,
    queryText,
    currentUid,
    currentHandle,
  ]);

  if (!open) return null;

  const trimmedQuery = queryText.trim();
  const isFav = trimmedQuery
    ? favoriteQueries.some((x) => x.toLowerCase() === trimmedQuery.toLowerCase())
    : false;

  const resetFilters = () => {
    setQueryText('');
    setChannelFilter('all');
    setAuthorFilter('all');
    setDateRange('all');
    setOnlyAttachments(false);
    setOnlyMentions(false);
    setOnlyPinned(false);
    setOnlyImportant(false);
    setOnlySaved(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D14]/70 p-4 backdrop-blur-sm">
      <div className="flex w-full max-w-3xl max-h-[88vh] flex-col overflow-hidden rounded-2xl border border-[var(--vc-border)] bg-[var(--vc-card)] shadow-2xl">
        {/* Header & Search input */}
        <div className="border-b border-[var(--vc-border)] p-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--vc-text-secondary)]" />
              <input
                autoFocus
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') recordQuery(queryText);
                }}
                placeholder={
                  isPl
                    ? 'Szukaj we wszystkich dostępnych kanałach (treść, autor, pliki)...'
                    : 'Search across accessible channels...'
                }
                className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] pl-9 pr-10 text-[13px] text-[var(--vc-text)] placeholder:text-[var(--vc-text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--vc-violet)]/40"
              />
              {trimmedQuery && (
                <button
                  type="button"
                  onClick={() => void toggleFavoriteQuery(trimmedQuery)}
                  title={isFav ? (isPl ? 'Usuń z ulubionych' : 'Remove favorite') : isPl ? 'Zapisz wyszukiwanie' : 'Save search'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[var(--vc-text-secondary)] hover:text-[var(--vc-warning)] cursor-pointer"
                >
                  <Star className={`h-4 w-4 ${isFav ? 'fill-[#FBBF24] text-[#FBBF24]' : ''}`} />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isPl ? 'Zamknij' : 'Close'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Dropdown filters */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="h-8 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]"
            >
              <option value="all">{isPl ? 'Wszystkie kanały' : 'All channels'}</option>
              {accessibleChannels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  #{ch.name}
                </option>
              ))}
            </select>

            <select
              value={authorFilter}
              onChange={(e) => setAuthorFilter(e.target.value)}
              className="h-8 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]"
            >
              <option value="all">{isPl ? 'Każdy autor' : 'Any author'}</option>
              {members.map((m) => (
                <option key={m.uid} value={m.uid}>
                  {m.displayName} (@{m.handle})
                </option>
              ))}
            </select>

            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as typeof dateRange)}
              className="h-8 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]"
            >
              <option value="all">{isPl ? 'Cały okres' : 'Any time'}</option>
              <option value="today">{isPl ? 'Ostatnie 24h' : 'Last 24h'}</option>
              <option value="7d">{isPl ? 'Ostatnie 7 dni' : 'Last 7 days'}</option>
              <option value="30d">{isPl ? 'Ostatnie 30 dni' : 'Last 30 days'}</option>
            </select>

            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto text-[11px] font-medium text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer"
            >
              {isPl ? 'Wyczyść filtry' : 'Reset'}
            </button>
          </div>

          {/* Toggle chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'att', active: onlyAttachments, toggle: () => setOnlyAttachments((v) => !v), labelPl: 'Załączniki', labelEn: 'Files', icon: Paperclip },
                { key: 'men', active: onlyMentions, toggle: () => setOnlyMentions((v) => !v), labelPl: 'Wzmianki @', labelEn: 'Mentions', icon: Hash },
                { key: 'pin', active: onlyPinned, toggle: () => setOnlyPinned((v) => !v), labelPl: 'Przypięte', labelEn: 'Pinned', icon: Pin },
                { key: 'imp', active: onlyImportant, toggle: () => setOnlyImportant((v) => !v), labelPl: 'Ważne', labelEn: 'Important', icon: Star },
                { key: 'sav', active: onlySaved, toggle: () => setOnlySaved((v) => !v), labelPl: 'Zapisane', labelEn: 'Saved', icon: Bookmark },
              ] as const
            ).map(({ key, active, toggle, labelPl, labelEn, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={toggle}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                  active
                    ? 'border-[var(--vc-violet)] bg-[var(--vc-violet)]/15 text-[var(--vc-violet)] dark:text-[#C4B5FD]'
                    : 'border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/60 text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{isPl ? labelPl : labelEn}</span>
              </button>
            ))}
          </div>

          {/* Saved & Recent queries */}
          {(favoriteQueries.length > 0 || recentQueries.length > 0) && !trimmedQuery && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
              {favoriteQueries.map((fq) => (
                <button
                  key={`fav-${fq}`}
                  type="button"
                  onClick={() => setQueryText(fq)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-2 py-0.5 text-[#D97706] dark:text-[#FBBF24] cursor-pointer"
                >
                  <Star className="h-2.5 w-2.5 fill-current" />
                  <span>{fq}</span>
                </button>
              ))}
              {recentQueries.slice(0, 5).map((rq) => (
                <button
                  key={`rec-${rq}`}
                  type="button"
                  onClick={() => setQueryText(rq)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2 py-0.5 text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer"
                >
                  <History className="h-2.5 w-2.5" />
                  <span>{rq}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-[var(--vc-text-secondary)] pb-1">
            <span>
              {loading
                ? isPl ? 'Przeszukiwanie kanałów...' : 'Searching...'
                : `${filtered.length} ${isPl ? 'wyników' : 'results'}`}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {isPl ? 'Ostatnie 250 wiadomości' : 'Latest 250 messages'}
            </span>
          </div>

          {!loading && filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--vc-border)] p-8 text-center text-[13px] text-[var(--vc-text-secondary)]">
              {isPl ? 'Brak wiadomości spełniających wybrane kryteria.' : 'No messages match these filters.'}
            </div>
          ) : (
            filtered.slice(0, 60).map((m) => {
              const ch = accessibleChannelMap.get(m.channelId);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    if (trimmedQuery) recordQuery(trimmedQuery);
                    onJumpToMessage(m.channelId, m.id);
                    onClose();
                  }}
                  className="flex w-full items-start gap-3 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/50 p-3 text-left transition hover:border-[var(--vc-violet)]/50 hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                >
                  <AuroraUserAvatar src={m.senderAvatarUrl} name={m.senderName} size="sm" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                      <span className="font-semibold text-[var(--vc-text)]">{m.senderName}</span>
                      <span className="text-[var(--vc-text-secondary)]">@{m.senderHandle}</span>
                      <span className="rounded-md bg-[var(--vc-card)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--vc-violet)] dark:text-[#C4B5FD]">
                        #{ch?.name || 'kanał'}
                      </span>
                      {m.pinned && <Pin className="h-3 w-3 text-[var(--vc-warning)]" />}
                      {m.important && <Star className="h-3 w-3 fill-[#FBBF24] text-[#FBBF24]" />}
                      {(m.savedBy || []).includes(currentUid) && (
                        <Bookmark className="h-3 w-3 fill-[#648BFF] text-[#648BFF]" />
                      )}
                      <span className="ml-auto font-mono text-[10px] tabular-nums text-[var(--vc-text-secondary)]">
                        {new Date(m.createdAt).toLocaleDateString(isPl ? 'pl-PL' : 'en-US', {
                          day: '2-digit',
                          month: 'short',
                        })}{' '}
                        {new Date(m.createdAt).toLocaleTimeString(isPl ? 'pl-PL' : 'en-US', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-[13px] text-[var(--vs-ink-secondary)]">
                      {m.text || m.fileName || (isPl ? '[Załącznik]' : '[Attachment]')}
                    </p>
                    {m.attachments && m.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {m.attachments.map((att) => (
                          <span
                            key={att.id}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--vc-border)] bg-[var(--vc-card)] px-1.5 py-0.5 text-[10px] text-[var(--vc-text-secondary)]"
                          >
                            <Paperclip className="h-2.5 w-2.5" />
                            {att.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
