import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckSquare,
  Clock,
  FileText,
  Hash,
  MessageSquare,
  Newspaper,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  CircleChannelRecord,
  CircleEventRecord,
  CircleFileRecord,
  CircleMemberRecord,
  CircleMessageRecord,
  CirclePostRecord,
  CircleRecord,
  CircleTabId,
  CircleTaskRecord,
} from '../../types/circles';

interface CircleGlobalSearchProps {
  isPl: boolean;
  circles: CircleRecord[];
  activeCircleId: string | null;
  channels: CircleChannelRecord[];
  members: CircleMemberRecord[];
  posts: CirclePostRecord[];
  messages: CircleMessageRecord[];
  files: CircleFileRecord[];
  events: CircleEventRecord[];
  tasks: CircleTaskRecord[];
  onOpenCircle: (circleId: string, tab?: CircleTabId) => void;
}

type SearchType = 'all' | 'communities' | 'members' | 'channels' | 'posts' | 'messages' | 'files' | 'events' | 'tasks';
const HISTORY_KEY = 'vibecircle_search_history_v1';

export const CircleGlobalSearch: React.FC<CircleGlobalSearchProps> = ({
  isPl,
  circles,
  activeCircleId,
  channels,
  members,
  posts,
  messages,
  files,
  events,
  tasks,
  onOpenCircle,
}) => {
  const [rawQuery, setRawQuery] = useState('');
  const [queryText, setQueryText] = useState('');
  const [open, setOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<SearchType>('all');
  const [history, setHistory] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]') as string[];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setQueryText(rawQuery.trim().toLowerCase()), 200);
    return () => window.clearTimeout(timer);
  }, [rawQuery]);

  const saveHistory = (term: string) => {
    const cleaned = term.trim();
    if (cleaned.length < 2) return;
    const next = [cleaned, ...history.filter((h) => h.toLowerCase() !== cleaned.toLowerCase())].slice(0, 6);
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const results = useMemo(() => {
    if (!queryText) return [];
    const list: Array<{
      id: string;
      kind: Exclude<SearchType, 'all'>;
      title: string;
      subtitle: string;
      circleId: string;
      tab: CircleTabId;
    }> = [];

    if (typeFilter === 'all' || typeFilter === 'communities') {
      circles.forEach((c) => {
        if (`${c.name} ${c.username || ''} ${c.description} ${(c.hashtags || []).join(' ')}`.toLowerCase().includes(queryText)) {
          list.push({
            id: `c_${c.id}`,
            kind: 'communities',
            title: c.name,
            subtitle: `${c.membersCount} ${isPl ? 'członków' : 'members'}`,
            circleId: c.id,
            tab: 'overview',
          });
        }
      });
    }

    if (activeCircleId) {
      if (typeFilter === 'all' || typeFilter === 'members') {
        members.forEach((m) => {
          if (`${m.displayName} ${m.handle}`.toLowerCase().includes(queryText)) {
            list.push({
              id: `m_${m.id}`,
              kind: 'members',
              title: m.displayName,
              subtitle: `@${m.handle}`,
              circleId: activeCircleId,
              tab: 'members',
            });
          }
        });
      }
      if (typeFilter === 'all' || typeFilter === 'channels') {
        channels.forEach((ch) => {
          if (`${ch.name} ${ch.description}`.toLowerCase().includes(queryText)) {
            list.push({
              id: `ch_${ch.id}`,
              kind: 'channels',
              title: `#${ch.name}`,
              subtitle: ch.description || ch.type,
              circleId: activeCircleId,
              tab: 'channels',
            });
          }
        });
      }
      if (typeFilter === 'all' || typeFilter === 'posts') {
        posts.forEach((p) => {
          if (`${p.title || ''} ${p.content} ${p.authorName}`.toLowerCase().includes(queryText)) {
            list.push({
              id: `p_${p.id}`,
              kind: 'posts',
              title: p.title || p.content.slice(0, 60),
              subtitle: p.authorName,
              circleId: activeCircleId,
              tab: 'posts',
            });
          }
        });
      }
      if (typeFilter === 'all' || typeFilter === 'messages') {
        messages.forEach((msg) => {
          if (!msg.deleted && `${msg.text} ${msg.senderName}`.toLowerCase().includes(queryText)) {
            list.push({
              id: `msg_${msg.id}`,
              kind: 'messages',
              title: msg.text.slice(0, 64),
              subtitle: msg.senderName,
              circleId: activeCircleId,
              tab: 'channels',
            });
          }
        });
      }
      if (typeFilter === 'all' || typeFilter === 'files') {
        files.forEach((f) => {
          if (`${f.name} ${f.folder} ${f.description}`.toLowerCase().includes(queryText)) {
            list.push({
              id: `f_${f.id}`,
              kind: 'files',
              title: f.name,
              subtitle: f.folder,
              circleId: activeCircleId,
              tab: 'files',
            });
          }
        });
      }
      if (typeFilter === 'all' || typeFilter === 'events') {
        events.forEach((ev) => {
          if (`${ev.title} ${ev.description} ${ev.locationText || ''}`.toLowerCase().includes(queryText)) {
            list.push({
              id: `ev_${ev.id}`,
              kind: 'events',
              title: ev.title,
              subtitle: ev.startsAt.slice(0, 10),
              circleId: activeCircleId,
              tab: 'events',
            });
          }
        });
      }
      if (typeFilter === 'all' || typeFilter === 'tasks') {
        tasks.forEach((t) => {
          if (`${t.title} ${t.description} ${t.assigneeName || ''}`.toLowerCase().includes(queryText)) {
            list.push({
              id: `t_${t.id}`,
              kind: 'tasks',
              title: t.title,
              subtitle: t.assigneeName || t.status,
              circleId: activeCircleId,
              tab: 'tasks',
            });
          }
        });
      }
    }

    return list.slice(0, 24);
  }, [queryText, typeFilter, circles, activeCircleId, members, channels, posts, messages, files, events, tasks, isPl]);

  const iconFor = (kind: Exclude<SearchType, 'all'>) => {
    if (kind === 'members') {
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#8B5CF6]/15 text-[#7650E8] dark:text-[#A78BFA]">
          <Users className="h-4 w-4" />
        </span>
      );
    }
    if (kind === 'channels') {
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#648BFF]/15 text-[#4C74F5] dark:text-[#648BFF]">
          <Hash className="h-4 w-4" />
        </span>
      );
    }
    if (kind === 'posts') {
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#34D399]/15 text-[#059669] dark:text-[#34D399]">
          <Newspaper className="h-4 w-4" />
        </span>
      );
    }
    if (kind === 'messages') {
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#648BFF]/15 text-[#4C74F5] dark:text-[#648BFF]">
          <MessageSquare className="h-4 w-4" />
        </span>
      );
    }
    if (kind === 'files') {
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FBBF24]/15 text-[#D97706] dark:text-[#FBBF24]">
          <FileText className="h-4 w-4" />
        </span>
      );
    }
    if (kind === 'events') {
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F87171]/15 text-[#DC2626] dark:text-[#F87171]">
          <Calendar className="h-4 w-4" />
        </span>
      );
    }
    if (kind === 'tasks') {
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#A78BFA]/15 text-[#7650E8] dark:text-[#A78BFA]">
          <CheckSquare className="h-4 w-4" />
        </span>
      );
    }
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]">
        <Users className="h-4 w-4" />
      </span>
    );
  };

  return (
    <div className="relative w-full">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vc-text-secondary)]" />
        <input
          value={rawQuery}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setRawQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={
            isPl
              ? 'Szukaj społeczności, postów, kanałów, plików, zadań...'
              : 'Search communities, posts, channels, files, tasks...'
          }
          className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] pl-10 pr-10 text-[13px] text-[var(--vc-text)] placeholder:text-[var(--vc-text-secondary)] outline-none transition focus:border-[var(--vc-violet)]"
        />
        {rawQuery && (
          <button
            type="button"
            onClick={() => {
              setRawQuery('');
              setQueryText('');
            }}
            aria-label={isPl ? 'Wyczyść wyszukiwanie' : 'Clear search'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="vc-card absolute left-0 right-0 top-12 z-40 rounded-2xl border border-[var(--vc-border-strong)] bg-[var(--vc-elevated)] p-3 shadow-2xl space-y-3">
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {([
                ['all', isPl ? 'Wszystko' : 'All'],
                ['communities', isPl ? 'Społeczności' : 'Communities'],
                ['posts', isPl ? 'Posty' : 'Posts'],
                ['channels', isPl ? 'Kanały' : 'Channels'],
                ['members', isPl ? 'Członkowie' : 'Members'],
                ['messages', isPl ? 'Wiadomości' : 'Messages'],
                ['files', isPl ? 'Pliki' : 'Files'],
                ['events', isPl ? 'Wydarzenia' : 'Events'],
                ['tasks', isPl ? 'Zadania' : 'Tasks'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTypeFilter(id)}
                  className={`h-7 shrink-0 rounded-lg px-2.5 text-[11px] font-medium transition cursor-pointer ${
                    typeFilter === id
                      ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                      : 'text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {!queryText ? (
              history.length > 0 ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between px-2 text-[11px] text-[var(--vc-text-secondary)]">
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3 w-3" />
                      {isPl ? 'Ostatnie wyszukiwania' : 'Recent searches'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setHistory([]);
                        localStorage.removeItem(HISTORY_KEY);
                      }}
                      className="flex items-center gap-1 hover:text-[var(--vc-danger)] transition cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      {isPl ? 'Wyczyść' : 'Clear'}
                    </button>
                  </div>
                  {history.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setRawQuery(term)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] transition cursor-pointer"
                    >
                      <Search className="h-3.5 w-3.5 text-[var(--vc-text-secondary)]" />
                      <span className="truncate">{term}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="py-5 text-center text-[12px] text-[var(--vc-text-secondary)]">
                  {isPl ? 'Wpisz frazę, aby wyszukać w VibeCircle.' : 'Type to search across VibeCircle.'}
                </p>
              )
            ) : results.length === 0 ? (
              <p className="py-5 text-center text-[12px] text-[var(--vc-text-secondary)]">
                {isPl ? 'Brak wyników.' : 'No results found.'}
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-[var(--vc-border)]">
                {results.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      saveHistory(rawQuery);
                      setOpen(false);
                      onOpenCircle(r.circleId, r.tab);
                    }}
                    className="flex w-full items-center gap-3 px-2.5 py-2.5 text-left hover:bg-[var(--vs-surface-hover)] transition rounded-xl cursor-pointer"
                  >
                    {iconFor(r.kind)}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-[var(--vc-text)]">{r.title}</p>
                      <p className="truncate text-[12px] text-[var(--vc-text-secondary)] tabular-nums">{r.subtitle}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
