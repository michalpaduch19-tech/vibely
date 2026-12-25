import React from 'react';
import {
  BarChart2,
  Bookmark,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  Film,
  Heart,
  Info,
  MessageCircle,
  Share2,
  UserPlus,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import {
  formatDurationSeconds,
  type UnifiedCreatorRow,
} from '../../utils/creatorDashboard';
import { formatShortDateTime } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface CreatorPublicationModalProps {
  row: UnifiedCreatorRow | null;
  maskNumbers: boolean;
  onClose: () => void;
  onEdit: (row: UnifiedCreatorRow) => void;
}

export function CreatorPublicationModal({
  row,
  maskNumbers,
  onClose,
  onEdit,
}: CreatorPublicationModalProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const { navigateToPath } = useRouter();

  if (!row) return null;

  const isClip = row.rowType === 'clip';
  const isPost = row.rowType === 'post';
  const interactions = row.likes + row.comments + row.shares + row.saves + row.pollVotes;
  const engagementRate =
    row.views > 0 ? Math.min(100, Math.round((interactions / row.views) * 1000) / 10) : null;
  const fmt = (n: number) => (maskNumbers ? '•••' : n.toLocaleString(isPl ? 'pl-PL' : 'en-US'));

  const breakdownRows = [
    { key: 'likes', label: isPl ? 'Polubienia' : 'Likes', value: row.likes, color: 'bg-rose-500' },
    { key: 'comments', label: isPl ? 'Komentarze' : 'Comments', value: row.comments, color: 'bg-[#8B5CF6]' },
    { key: 'shares', label: isPl ? 'Udostępnienia' : 'Shares', value: row.shares, color: 'bg-[#38BDF8]' },
    { key: 'saves', label: isPl ? 'Zapisy' : 'Saves', value: row.saves, color: 'bg-[#34D399]' },
    ...(row.hasPoll
      ? [{ key: 'polls', label: isPl ? 'Głosy w ankiecie' : 'Poll votes', value: row.pollVotes, color: 'bg-amber-400' }]
      : []),
  ];
  const maxBreak = Math.max(1, ...breakdownRows.map((b) => b.value));

  const openPath = isClip
    ? `/clips?id=${encodeURIComponent(row.entityId)}`
    : isPost
    ? `/home?post=${encodeURIComponent(row.entityId)}`
    : null;

  return (
    <Modal
      isOpen={Boolean(row)}
      onClose={onClose}
      title={isPl ? 'Szczegółowa analiza publikacji' : 'Publication analytics'}
      description={formatShortDateTime(row.createdAt, language)}
      maxWidthClass="md:max-w-2xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-2">
            {openPath && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                onClick={() => {
                  onClose();
                  navigateToPath(openPath);
                }}
              >
                {isPl ? 'Otwórz' : 'Open'}
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Edit3 className="w-3.5 h-3.5" />}
              onClick={() => {
                onClose();
                onEdit(row);
              }}
            >
              {isPl ? 'Edytuj' : 'Edit'}
            </Button>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {isPl ? 'Zamknij' : 'Close'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Header preview */}
        <div className="flex items-start gap-3.5 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-3.5">
          <div
            className="w-16 h-16 rounded-xl overflow-hidden border border-[var(--vs-border)] shrink-0 flex items-center justify-center"
            style={row.thumbnailUrl ? undefined : { background: row.backdropCss }}
          >
            {row.thumbnailUrl ? (
              <img src={row.thumbnailUrl} alt={row.title} className="w-full h-full object-cover" />
            ) : (
              <span className="text-xs font-bold uppercase text-white/90">
                {row.rowType.slice(0, 2)}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-semibold text-[var(--vs-ink)] break-words">
              {row.title}
            </p>
            {row.excerpt && (
              <p className="text-xs text-[var(--vs-ink-secondary)] line-clamp-2">
                {row.excerpt}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--vs-ink-muted)]">
              <span className="font-medium text-[var(--vs-accent-ink)] uppercase">
                {isClip ? (isPl ? 'Rolka' : 'Reel') : isPost ? (isPl ? 'Post' : 'Post') : (isPl ? 'Relacja' : 'Story')}
              </span>
              <span>·</span>
              <span>{row.mood}</span>
              {row.hashtags.length > 0 && (
                <>
                  <span>·</span>
                  <span>{row.hashtags.slice(0, 4).map((h) => `#${h.replace(/^#/, '')}`).join(' ')}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Core KPI grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-3 space-y-1">
            <p className="text-[11px] text-[var(--vs-ink-muted)] flex items-center gap-1">
              <Eye className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>{isClip ? (isPl ? 'Odtworzenia' : 'Plays') : (isPl ? 'Wyświetlenia' : 'Views')}</span>
            </p>
            <p className="font-display text-xl font-bold font-mono-tabular text-[var(--vs-ink)]">
              {isPost || isClip ? fmt(row.views) : '—'}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-3 space-y-1">
            <p className="text-[11px] text-[var(--vs-ink-muted)] flex items-center gap-1">
              <BarChart2 className="w-3.5 h-3.5 text-[#34D399]" />
              <span>{isPl ? 'Interakcje' : 'Interactions'}</span>
            </p>
            <p className="font-display text-xl font-bold font-mono-tabular text-[var(--vs-ink)]">
              {fmt(interactions)}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-3 space-y-1">
            <p className="text-[11px] text-[var(--vs-ink-muted)] flex items-center gap-1">
              <Heart className="w-3.5 h-3.5 text-rose-400" />
              <span>{isPl ? 'Zaangażowanie' : 'Engagement'}</span>
            </p>
            <p className="font-display text-xl font-bold font-mono-tabular text-[var(--vs-accent-ink)]">
              {engagementRate !== null ? (maskNumbers ? '••%' : `${engagementRate}%`) : '—'}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-3 space-y-1">
            <p className="text-[11px] text-[var(--vs-ink-muted)] flex items-center gap-1">
              <UserPlus className="w-3.5 h-3.5 text-[#A78BFA]" />
              <span>{isPl ? 'Zasięg unik.' : 'Unique reach'}</span>
            </p>
            <p className="text-xs font-medium text-[var(--vs-ink-secondary)] pt-1">
              {isPl ? 'Brak danych' : 'Not tracked yet'}
            </p>
          </div>
        </div>

        {/* Interaction breakdown */}
        <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-4 space-y-3">
          <h3 className="text-sm font-semibold text-[var(--vs-ink)]">
            {isPl ? 'Rozkład interakcji' : 'Interaction breakdown'}
          </h3>
          <div className="space-y-2.5">
            {breakdownRows.map((b) => (
              <div key={b.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--vs-ink-secondary)] flex items-center gap-1.5">
                    {b.key === 'likes' && <Heart className="w-3 h-3 text-rose-400" />}
                    {b.key === 'comments' && <MessageCircle className="w-3 h-3 text-[#B8A9FF]" />}
                    {b.key === 'shares' && <Share2 className="w-3 h-3 text-[#38BDF8]" />}
                    {b.key === 'saves' && <Bookmark className="w-3 h-3 text-[#34D399]" />}
                    {b.label}
                  </span>
                  <span className="font-mono-tabular font-semibold text-[var(--vs-ink)]">
                    {fmt(b.value)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--vs-surface-subtle)] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${b.color}`}
                    style={{ width: `${b.value > 0 ? Math.max(4, Math.round((b.value / maxBreak) * 100)) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Reel-specific section */}
        {isClip && (
          <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/70 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--vs-ink)]">
              <Film className="w-4 h-4 text-[#6EE7B7]" />
              <span>{isPl ? 'Metryki rolki' : 'Reel metrics'}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <p className="text-[var(--vs-ink-muted)] flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{isPl ? 'Długość materiału' : 'Video duration'}</span>
                </p>
                <p className="font-mono-tabular font-semibold text-[var(--vs-ink)] mt-0.5">
                  {row.durationSeconds > 0 ? formatDurationSeconds(row.durationSeconds) : '—'}
                </p>
              </div>
              <div>
                <p className="text-[var(--vs-ink-muted)]">
                  {isPl ? 'Napisy tekstowe' : 'Captions'}
                </p>
                <p className="font-semibold text-[var(--vs-ink)] mt-0.5">
                  {row.hasCaptions ? (isPl ? 'Dodane' : 'Included') : (isPl ? 'Brak' : 'None')}
                </p>
              </div>
              <div>
                <p className="text-[var(--vs-ink-muted)]">
                  {isPl ? 'Śr. czas oglądania / utrzymanie' : 'Avg watch time / retention'}
                </p>
                <p className="font-medium text-[var(--vs-ink-secondary)] mt-0.5">
                  {isPl ? 'Jeszcze nie zbierane' : 'Not collected yet'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Metric definitions note */}
        <div className="flex items-start gap-2 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-3 text-[11px] text-[var(--vs-ink-muted)] leading-relaxed">
          <Info className="w-4 h-4 shrink-0 text-[var(--vs-accent-ink)] mt-0.5" />
          <span>
            {isPl
              ? 'Wyświetlenia liczą łączną liczbę otwarć/odtworzeń materiału, natomiast zasięg unikalny, atrybucja nowych obserwujących do konkretnej publikacji oraz krzywa utrzymania uwagi wymagają dodatkowej telemetrii po stronie serwera — dlatego nie są tutaj szacowane ani zmyślane.'
              : 'Views count total opens/plays. Unique reach, per-post follower attribution, and frame-level retention drop-off curves require additional server-side event telemetry and are intentionally left blank rather than estimated.'}
          </span>
        </div>
      </div>
    </Modal>
  );
}
