import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Film,
  Plus,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useToast } from '../../context/ToastContext';
import type { ClipDraft } from '../../types/vibe';
import {
  type ScheduledPublication,
  type UnifiedCreatorRow,
} from '../../utils/creatorDashboard';
import { formatRelativeTime } from '../../utils/formatters';
import { Button, IconButton } from '../ui/Button';
import { Card } from '../ui/Card';
import { Input, Select, Textarea } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface CreatorCalendarSectionProps {
  rows: UnifiedCreatorRow[];
  drafts: ClipDraft[];
  scheduled: ScheduledPublication[];
  onSaveScheduled: (next: ScheduledPublication[]) => void;
}

const WEEKDAYS_PL = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];
const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function CreatorCalendarSection({
  rows,
  drafts,
  scheduled,
  onSaveScheduled,
}: CreatorCalendarSectionProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const { navigateToPath } = useRouter();
  const { showToast } = useToast();

  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [contentType, setContentType] = useState<'post' | 'clip' | 'moment'>('clip');
  const [dateStr, setDateStr] = useState(() => toDateKey(new Date()));
  const [timeStr, setTimeStr] = useState('18:00');
  const [draftId, setDraftId] = useState('');
  const [notes, setNotes] = useState('');

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString(isPl ? 'pl-PL' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Mon=0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ date: Date | null; key: string }> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ date: null, key: `empty-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const date = new Date(year, month, d);
      cells.push({ date, key: toDateKey(date) });
    }
    return cells;
  }, [month, year]);

  const publishedByDay = useMemo(() => {
    const map = new Map<string, number>();
    rows.forEach((r) => {
      if (r.rowType === 'draft') return;
      const d = new Date(r.createdAt);
      if (Number.isNaN(d.getTime())) return;
      const k = toDateKey(d);
      map.set(k, (map.get(k) ?? 0) + 1);
    });
    return map;
  }, [rows]);

  const scheduledByDay = useMemo(() => {
    const map = new Map<string, ScheduledPublication[]>();
    scheduled.forEach((s) => {
      const d = new Date(s.scheduledForIso);
      if (Number.isNaN(d.getTime())) return;
      const k = toDateKey(d);
      const list = map.get(k) ?? [];
      list.push(s);
      map.set(k, list);
    });
    return map;
  }, [scheduled]);

  const openCreateModal = (presetDate?: string, presetDraft?: ClipDraft) => {
    setEditingId(null);
    setTitle(presetDraft?.title?.trim() || '');
    setContentType(presetDraft ? 'clip' : 'post');
    setDateStr(presetDate || toDateKey(new Date()));
    setTimeStr('18:00');
    setDraftId(presetDraft?.id || '');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (item: ScheduledPublication) => {
    const d = new Date(item.scheduledForIso);
    setEditingId(item.id);
    setTitle(item.title);
    setContentType(item.contentType);
    setDateStr(Number.isNaN(d.getTime()) ? toDateKey(new Date()) : toDateKey(d));
    setTimeStr(
      Number.isNaN(d.getTime())
        ? '18:00'
        : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    );
    setDraftId(item.draftId || '');
    setNotes(item.notes || '');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || !dateStr) return;
    const iso = new Date(`${dateStr}T${timeStr || '18:00'}:00`).toISOString();

    if (editingId) {
      const next = scheduled.map((item) =>
        item.id === editingId
          ? {
              ...item,
              title: cleanTitle,
              contentType,
              scheduledForIso: iso,
              draftId: draftId || undefined,
              notes: notes.trim() || undefined,
            }
          : item
      );
      onSaveScheduled(
        next.sort((a, b) => new Date(a.scheduledForIso).getTime() - new Date(b.scheduledForIso).getTime())
      );
      showToast({
        variant: 'success',
        title: isPl ? 'Zaktualizowano harmonogram' : 'Schedule updated',
      });
    } else {
      const newItem: ScheduledPublication = {
        id: `sched-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: cleanTitle,
        contentType,
        scheduledForIso: iso,
        draftId: draftId || undefined,
        notes: notes.trim() || undefined,
        status: 'scheduled',
        createdAt: new Date().toISOString(),
      };
      onSaveScheduled(
        [...scheduled, newItem].sort(
          (a, b) => new Date(a.scheduledForIso).getTime() - new Date(b.scheduledForIso).getTime()
        )
      );
      showToast({
        variant: 'success',
        title: isPl ? 'Zaplanowano publikację' : 'Publication scheduled',
      });
    }
    setModalOpen(false);
  };

  const handleDelete = (id: string) => {
    onSaveScheduled(scheduled.filter((item) => item.id !== id));
    showToast({
      variant: 'info',
      title: isPl ? 'Usunięto z kalendarza' : 'Removed from schedule',
    });
  };

  const weekdays = isPl ? WEEKDAYS_PL : WEEKDAYS_EN;
  const todayKey = toDateKey(new Date());

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Monthly Calendar Grid */}
        <Card padding="lg" className="xl:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-[var(--vs-accent-ink)]" />
              <h2 className="font-display text-base font-semibold text-[var(--vs-ink)] capitalize">
                {monthLabel}
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <IconButton
                label={isPl ? 'Poprzedni miesiąc' : 'Previous month'}
                variant="secondary"
                onClick={() => setCursor(new Date(year, month - 1, 1))}
              >
                <ChevronLeft className="w-4 h-4" />
              </IconButton>
              <IconButton
                label={isPl ? 'Następny miesiąc' : 'Next month'}
                variant="secondary"
                onClick={() => setCursor(new Date(year, month + 1, 1))}
              >
                <ChevronRight className="w-4 h-4" />
              </IconButton>
              <Button
                size="sm"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => openCreateModal()}
              >
                {isPl ? 'Zaplanuj' : 'Schedule'}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-[11px] font-medium text-[var(--vs-ink-muted)] text-center">
            {weekdays.map((d) => (
              <span key={d} className="py-1">
                {d}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map(({ date, key }) => {
              if (!date) return <div key={key} className="h-14 sm:h-16" />;
              const pubCount = publishedByDay.get(key) ?? 0;
              const schedList = scheduledByDay.get(key) ?? [];
              const isToday = key === todayKey;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => openCreateModal(key)}
                  className={`h-14 sm:h-16 rounded-xl border p-1.5 flex flex-col justify-between text-left transition-colors cursor-pointer ${
                    isToday
                      ? 'border-[var(--vs-accent)] bg-[var(--vs-accent-soft)]/50'
                      : 'border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/40 hover:border-[var(--vs-border-strong)]'
                  }`}
                >
                  <span
                    className={`text-xs font-mono-tabular ${
                      isToday ? 'font-bold text-[var(--vs-accent-ink)]' : 'text-[var(--vs-ink-secondary)]'
                    }`}
                  >
                    {date.getDate()}
                  </span>
                  <div className="flex items-center gap-1 flex-wrap">
                    {pubCount > 0 && (
                      <span
                        title={isPl ? `Opublikowane: ${pubCount}` : `Published: ${pubCount}`}
                        className="w-2 h-2 rounded-full bg-[#34D399]"
                      />
                    )}
                    {schedList.length > 0 && (
                      <span
                        title={isPl ? `Zaplanowane: ${schedList.length}` : `Scheduled: ${schedList.length}`}
                        className="w-2 h-2 rounded-full bg-[#8B5CF6]"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[var(--vs-border)] text-[11px] text-[var(--vs-ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#34D399]" />
              {isPl ? 'Opublikowane' : 'Published'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#8B5CF6]" />
              {isPl ? 'Zaplanowane (lokalny harmonogram)' : 'Scheduled (local plan)'}
            </span>
          </div>
        </Card>

        {/* Right Column: Upcoming Schedule + Studio Drafts */}
        <div className="xl:col-span-5 space-y-5">
          <Card padding="lg" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-[var(--vs-ink)]">
                {isPl ? 'Zaplanowane publikacje' : 'Scheduled publications'} ({scheduled.length})
              </h3>
            </div>
            <p className="text-[11px] text-[var(--vs-ink-muted)] leading-relaxed">
              {isPl
                ? 'Harmonogram zapisuje się lokalnie dla Twojego konta i pozwala wrócić jednym kliknięciem do Studio lub edytora. Publikacja odbywa się po Twoim potwierdzeniu.'
                : 'Your schedule saves locally per account and links directly back to Studio or the post composer. Publishing always requires your confirmation.'}
            </p>

            {scheduled.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--vs-ink-muted)] border border-dashed border-[var(--vs-border)] rounded-xl">
                {isPl ? 'Kliknij dowolny dzień w kalendarzu, aby zaplanować treść.' : 'Tap any date in the calendar to schedule a post.'}
              </div>
            ) : (
              <div className="divide-y divide-[var(--vs-border)]">
                {scheduled.map((item) => {
                  const when = new Date(item.scheduledForIso);
                  return (
                    <div key={item.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-[var(--vs-ink-muted)] flex items-center gap-1.5 font-mono-tabular">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>
                            {when.toLocaleDateString(isPl ? 'pl-PL' : 'en-US', {
                              day: 'numeric',
                              month: 'short',
                            })}{' '}
                            ·{' '}
                            {when.toLocaleTimeString(isPl ? 'pl-PL' : 'en-US', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          <span>·</span>
                          <span className="uppercase">{item.contentType}</span>
                        </p>
                        {item.notes && (
                          <p className="text-[11px] text-[var(--vs-ink-secondary)] line-clamp-1">
                            {item.notes}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {item.draftId && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => navigateToPath(`/clips/studio?draftId=${encodeURIComponent(item.draftId!)}`)}
                          >
                            Studio
                          </Button>
                        )}
                        <IconButton
                          label={isPl ? 'Edytuj termin' : 'Edit schedule'}
                          variant="ghost"
                          onClick={() => openEditModal(item)}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </IconButton>
                        <IconButton
                          label={isPl ? 'Usuń' : 'Delete'}
                          variant="ghost"
                          className="text-rose-500 hover:bg-rose-500/10"
                          onClick={() => handleDelete(item.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </IconButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card padding="lg" className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-[var(--vs-ink)] flex items-center gap-2">
              <Film className="w-4 h-4 text-[var(--vs-accent-ink)]" />
              <span>{isPl ? 'Wersje robocze ze Studio' : 'Studio drafts'} ({drafts.length})</span>
            </h3>
            {drafts.length === 0 ? (
              <p className="text-xs text-[var(--vs-ink-muted)]">
                {isPl
                  ? 'Brak zapisanych szkiców w Studio.'
                  : 'No Studio drafts saved yet.'}
              </p>
            ) : (
              <div className="divide-y divide-[var(--vs-border)]">
                {drafts.slice(0, 5).map((draft) => (
                  <div key={draft.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--vs-ink)] truncate">
                        {draft.title?.trim() || (isPl ? 'Szkic rolki' : 'Reel draft')}
                      </p>
                      <p className="text-[11px] text-[var(--vs-ink-muted)]">
                        {formatRelativeTime(draft.updatedAt || draft.createdAt, language)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openCreateModal(undefined, draft)}
                      >
                        {isPl ? 'Zaplanuj' : 'Plan'}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigateToPath(`/clips/studio?draftId=${encodeURIComponent(draft.id)}`)}
                      >
                        {isPl ? 'Otwórz' : 'Open'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Add / Edit Schedule Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingId
            ? isPl
              ? 'Edytuj zaplanowaną publikację'
              : 'Edit scheduled publication'
            : isPl
            ? 'Zaplanuj nową publikację'
            : 'Schedule publication'
        }
        maxWidthClass="md:max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            id="sched-title"
            label={isPl ? 'Tytuł / roboczy temat' : 'Title / working topic'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isPl ? 'Np. Kulisy montażu nowej rolki' : 'e.g. Behind the scenes edit'}
            required
          />

          <Select
            id="sched-type"
            label={isPl ? 'Format' : 'Format'}
            value={contentType}
            onChange={(e) => setContentType(e.target.value as 'post' | 'clip' | 'moment')}
            options={[
              { value: 'clip', label: isPl ? 'Rolka' : 'Reel' },
              { value: 'post', label: 'Post' },
              { value: 'moment', label: isPl ? 'Relacja' : 'Story' },
            ]}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              id="sched-date"
              label={isPl ? 'Data' : 'Date'}
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              required
            />
            <Input
              id="sched-time"
              label={isPl ? 'Godzina' : 'Time'}
              type="time"
              value={timeStr}
              onChange={(e) => setTimeStr(e.target.value)}
              required
            />
          </div>

          {drafts.length > 0 && (
            <Select
              id="sched-draft"
              label={isPl ? 'Powiąż z wersją roboczą Studio (opcjonalnie)' : 'Link Studio draft (optional)'}
              value={draftId}
              onChange={(e) => setDraftId(e.target.value)}
              options={[
                { value: '', label: isPl ? 'Brak powiązania' : 'None' },
                ...drafts.map((d) => ({
                  value: d.id,
                  label: d.title?.trim() || `${isPl ? 'Szkic' : 'Draft'} ${d.id.slice(0, 6)}`,
                })),
              ]}
            />
          )}

          <Textarea
            id="sched-notes"
            label={isPl ? 'Notatka / opis (opcjonalnie)' : 'Notes (optional)'}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={300}
          />

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--vs-border)]">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              {isPl ? 'Anuluj' : 'Cancel'}
            </Button>
            <Button type="submit">{isPl ? 'Zapisz w kalendarzu' : 'Save schedule'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
