import React, { useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ImagePlus,
  List,
  MapPin,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Input, Textarea } from '../ui/FormControls';
import { Modal } from '../ui/Modal';
import { useToast } from '../../context/ToastContext';
import { circleApi } from '../../services/circles/circleApi';
import {
  createCircleEvent,
  deleteCircleEvent,
  toggleEventReminder,
  updateCircleEvent,
  uploadCircleImageFile,
} from '../../services/circles/circleRepository';
import {
  isCircleAdminRole,
  type CircleEventRecord,
  type CircleEventRsvp,
  type CircleMemberRecord,
  type CircleRecord,
} from '../../types/circles';
import { AuroraSectionHeader, VC_DEFAULT_COMMUNITY_COVER } from './CircleAuroraPrimitives';

interface CircleEventsSectionProps {
  circle: CircleRecord;
  events: CircleEventRecord[];
  currentUser: {
    uid: string;
    displayName: string;
  };
  myMember: CircleMemberRecord | null;
  isPl: boolean;
}

export function CircleEventsSection({
  circle,
  events,
  currentUser,
  myMember,
  isPl,
}: CircleEventsSectionProps) {
  const { showToast } = useToast();
  const isAdmin = isCircleAdminRole(myMember?.role);

  const [viewMode, setViewMode] = useState<'list' | 'agenda' | 'calendar'>('list');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [locationText, setLocationText] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [rsvpBusyId, setRsvpBusyId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setStartsAt('');
    setEndsAt('');
    setLocationText('');
    setCoverUrl('');
  };

  const openEdit = (ev: CircleEventRecord) => {
    setEditingId(ev.id);
    setTitle(ev.title);
    setDescription(ev.description);
    setStartsAt(ev.startsAt.slice(0, 16));
    setEndsAt(ev.endsAt ? ev.endsAt.slice(0, 16) : '');
    setLocationText(ev.locationText || '');
    setCoverUrl(ev.coverUrl || '');
    setShowCreate(true);
  };

  const handleCoverPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadCircleImageFile(file, circle.id, 'events', 320_000);
      setCoverUrl(url);
    } catch {
      showToast({
        title: isPl ? 'Nie udało się wczytać okładki' : 'Cover upload failed',
        variant: 'error',
      });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !startsAt) {
      showToast({
        title: isPl ? 'Podaj tytuł i datę wydarzenia' : 'Enter a title and start date',
        variant: 'warning',
      });
      return;
    }
    try {
      if (editingId) {
        const patch: Parameters<typeof updateCircleEvent>[1] = {
          title: title.trim(),
          description: description.trim(),
          startsAt,
          locationText: locationText.trim(),
        };
        if (endsAt) patch.endsAt = endsAt;
        if (coverUrl) patch.coverUrl = coverUrl;
        await updateCircleEvent(editingId, patch);
        showToast({ title: isPl ? 'Zaktualizowano wydarzenie' : 'Event updated', variant: 'success' });
      } else {
        await createCircleEvent({
          circleId: circle.id,
          authorId: currentUser.uid,
          authorName: currentUser.displayName,
          title: title.trim(),
          description: description.trim(),
          startsAt,
          endsAt: endsAt || undefined,
          coverUrl: coverUrl || undefined,
          locationText: locationText.trim() || undefined,
        });
        showToast({ title: isPl ? 'Utworzono wydarzenie' : 'Event created', variant: 'success' });
      }
      resetForm();
      setShowCreate(false);
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się zapisać wydarzenia' : 'Could not save event',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleRsvp = async (eventId: string, status: CircleEventRsvp) => {
    setRsvpBusyId(eventId);
    try {
      await circleApi.rsvpEvent(circle.id, eventId, status);
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się zapisać RSVP' : 'RSVP update failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setRsvpBusyId(null);
    }
  };

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const offset = (firstDay + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateStr: string }> = [];
    for (let i = 0; i < offset; i++) cells.push({ day: null, dateStr: '' });
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr });
    }
    return cells;
  }, [calendarMonth]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CircleEventRecord[]>();
    events.forEach((ev) => {
      const key = ev.startsAt.slice(0, 10);
      map.set(key, [...(map.get(key) || []), ev]);
    });
    return map;
  }, [events]);

  const agendaGroups = useMemo(() => {
    const sorted = [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const map = new Map<string, CircleEventRecord[]>();
    sorted.forEach((ev) => {
      const key = ev.startsAt.slice(0, 10);
      map.set(key, [...(map.get(key) || []), ev]);
    });
    return Array.from(map.entries());
  }, [events]);

  const monthLabel = calendarMonth.toLocaleDateString(isPl ? 'pl-PL' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-5">
      <AuroraSectionHeader
        title={isPl ? 'Wydarzenia i kalendarz' : 'Events & calendar'}
        count={events.length}
        subtitle={isPl ? 'Spotkania, transmisje i terminy ważne dla społeczności.' : 'Meetups, sessions, and community milestones.'}
        action={
          myMember && myMember.status === 'active' ? (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowCreate(true);
              }}
              className="vc-cta-gradient inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-[13px] font-semibold transition hover:opacity-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {isPl ? 'Nowe wydarzenie' : 'New event'}
            </button>
          ) : undefined
        }
      />

      <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-1">
        {([
          { id: 'list', label: isPl ? 'Lista' : 'List', icon: List },
          { id: 'agenda', label: isPl ? 'Agenda' : 'Agenda', icon: CalendarDays },
          { id: 'calendar', label: isPl ? 'Miesiąc' : 'Month', icon: Calendar },
        ] as const).map((item) => {
          const Icon = item.icon;
          const active = viewMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setViewMode(item.id)}
              className={`flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12px] font-medium transition cursor-pointer ${
                active
                  ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                  : 'text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {viewMode === 'calendar' ? (
        <div className="vc-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold capitalize text-[var(--vc-text)]">{monthLabel}</h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-[var(--vc-text-secondary)]">
            {(isPl ? ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb', 'Nd'] : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']).map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell, idx) => {
              const items = cell.dateStr ? eventsByDay.get(cell.dateStr) || [] : [];
              const todayStr = new Date().toISOString().slice(0, 10);
              const isToday = cell.dateStr === todayStr;
              return (
                <div
                  key={idx}
                  className={`min-h-[78px] sm:min-h-[92px] rounded-xl border p-1.5 text-xs ${
                    cell.day
                      ? isToday
                        ? 'border-[var(--vc-violet)] bg-[var(--vs-accent-soft)]/50'
                        : 'border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]'
                      : 'border-transparent'
                  }`}
                >
                  {cell.day && (
                    <>
                      <span className={`text-[11px] font-semibold tabular-nums ${isToday ? 'text-[var(--vs-accent-ink)]' : 'text-[var(--vc-text-secondary)]'}`}>
                        {cell.day}
                      </span>
                      <div className="mt-1 space-y-1">
                        {items.slice(0, 2).map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => openEdit(ev)}
                            className="block w-full truncate rounded-md bg-[var(--vc-violet)]/20 px-1.5 py-0.5 text-left text-[10px] font-medium text-[var(--vc-text)] hover:bg-[var(--vc-violet)]/35 cursor-pointer"
                            title={ev.title}
                          >
                            {ev.title}
                          </button>
                        ))}
                        {items.length > 2 && (
                          <span className="text-[10px] tabular-nums text-[var(--vc-text-secondary)]">+{items.length - 2}</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : events.length === 0 ? (
        <div className="vc-card p-10 text-center text-[13px] text-[var(--vc-text-secondary)]">
          {isPl ? 'Brak zaplanowanych wydarzeń.' : 'No upcoming events yet.'}
        </div>
      ) : viewMode === 'agenda' ? (
        <div className="space-y-3.5">
          {agendaGroups.map(([dateKey, dayEvents]) => (
            <div key={dateKey} className="vc-card overflow-hidden">
              <div className="border-b border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-4 py-2.5">
                <p className="font-mono text-[12px] font-semibold tabular-nums text-[var(--vs-accent-ink)]">
                  {new Date(`${dateKey}T12:00:00`).toLocaleDateString(isPl ? 'pl-PL' : 'en-US', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })}
                </p>
              </div>
              <div className="divide-y divide-[var(--vc-border)]">
                {dayEvents.map((ev) => {
                  const myRsvp = ev.rsvps[currentUser.uid];
                  return (
                    <div key={ev.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-semibold text-[var(--vc-text)]">
                          <span className="font-mono text-[12px] tabular-nums text-[var(--vc-text-secondary)] mr-2.5">
                            {ev.startsAt.slice(11, 16)}
                          </span>
                          {ev.title}
                        </p>
                        {ev.locationText && (
                          <p className="mt-0.5 text-[12px] text-[var(--vc-text-secondary)] flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {ev.locationText}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] tabular-nums text-[var(--vc-text-secondary)]">
                          {ev.goingCount} {isPl ? 'idzie' : 'going'}
                        </span>
                        {myMember && (
                          <button
                            type="button"
                            disabled={rsvpBusyId === ev.id || ev.cancelled}
                            onClick={() => void handleRsvp(ev.id, myRsvp === 'going' ? 'not_going' : 'going')}
                            className={`h-8 rounded-lg px-3 text-[12px] font-medium border transition cursor-pointer ${
                              myRsvp === 'going'
                                ? 'border-[var(--vc-violet)] bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                                : 'border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text)]'
                            }`}
                          >
                            {myRsvp === 'going' ? (isPl ? 'Idę' : 'Going') : (isPl ? 'Dołącz' : 'RSVP')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {events.map((ev) => {
            const myRsvp = ev.rsvps[currentUser.uid];
            const hasReminder = ev.remindersBy.includes(currentUser.uid);
            const canManage = ev.authorId === currentUser.uid || isAdmin;
            return (
              <article key={ev.id} className="vc-card overflow-hidden flex flex-col">
                <div className="relative h-36 w-full overflow-hidden border-b border-[var(--vc-border)] bg-[#0B0D14]">
                  <img
                    src={ev.coverUrl || VC_DEFAULT_COMMUNITY_COVER}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D14]/80 via-[#0B0D14]/25 to-transparent" />
                  <div className="absolute bottom-3 left-3 flex h-12 w-12 flex-col items-center justify-center rounded-xl bg-[#0B0D14]/75 border border-white/15 backdrop-blur-sm tabular-nums">
                    <span className="text-[10px] font-semibold uppercase text-[#A78BFA] leading-none">{ev.startsAt.slice(5, 7)}</span>
                    <span className="text-[16px] font-bold text-white leading-tight">{ev.startsAt.slice(8, 10)}</span>
                  </div>
                </div>

                <div className="p-4 sm:p-5 flex flex-col gap-3 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-semibold text-[var(--vc-text)]">
                        {ev.title}
                        {ev.cancelled ? (
                          <span className="ml-2 text-[12px] font-normal text-[var(--vc-danger)]">({isPl ? 'odwołane' : 'cancelled'})</span>
                        ) : null}
                      </h3>
                      <p className="text-[12px] text-[var(--vc-text-secondary)] flex items-center gap-1.5 mt-1 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>{new Date(ev.startsAt).toLocaleString(isPl ? 'pl-PL' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                      </p>
                      {ev.locationText && (
                        <p className="text-[12px] text-[var(--vc-text-secondary)] flex items-center gap-1.5 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{ev.locationText}</span>
                        </p>
                      )}
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(ev)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer"
                          title={isPl ? 'Edytuj' : 'Edit'}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void updateCircleEvent(ev.id, { cancelled: !ev.cancelled }).catch((err: Error) =>
                              showToast({ title: err.message, variant: 'error' })
                            )
                          }
                          className="text-[11px] font-medium px-2 py-1 rounded-lg border border-[var(--vc-border)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer"
                        >
                          {ev.cancelled ? (isPl ? 'Przywróć' : 'Restore') : (isPl ? 'Odwołaj' : 'Cancel')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void deleteCircleEvent(ev.id)
                              .then(() => showToast({ title: isPl ? 'Usunięto wydarzenie' : 'Event deleted', variant: 'info' }))
                              .catch((err: Error) => showToast({ title: err.message, variant: 'error' }))
                          }
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--vc-danger)] hover:bg-rose-500/10 cursor-pointer"
                          title={isPl ? 'Usuń' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {ev.description && (
                    <p className="text-[13px] text-[var(--vs-ink-secondary)] leading-relaxed whitespace-pre-wrap line-clamp-3">
                      {ev.description}
                    </p>
                  )}

                  <div className="mt-auto pt-3 border-t border-[var(--vc-border)] flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[12px] tabular-nums text-[var(--vc-text-secondary)]">
                      <Users className="w-3.5 h-3.5" />
                      {ev.goingCount} {isPl ? 'idzie' : 'going'} · {ev.maybeCount} {isPl ? 'może' : 'maybe'}
                    </span>

                    {myMember && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {([
                          ['going', isPl ? 'Idę' : 'Going'],
                          ['maybe', isPl ? 'Może' : 'Maybe'],
                          ['not_going', isPl ? 'Nie idę' : 'No'],
                        ] as const).map(([status, label]) => (
                          <button
                            key={status}
                            type="button"
                            disabled={rsvpBusyId === ev.id || ev.cancelled}
                            onClick={() => void handleRsvp(ev.id, status)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer disabled:opacity-50 ${
                              myRsvp === status
                                ? 'border-[var(--vc-violet)] bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                                : 'border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            void toggleEventReminder(ev.id, currentUser.uid, !hasReminder)
                              .then(() =>
                                showToast({
                                  title: hasReminder
                                    ? isPl ? 'Wyłączono przypomnienie' : 'Reminder removed'
                                    : isPl ? 'Ustawiono przypomnienie' : 'Reminder set',
                                  variant: 'info',
                                })
                              )
                              .catch((err: Error) => showToast({ title: err.message, variant: 'error' }))
                          }
                          className={`w-8 h-8 rounded-lg flex items-center justify-center border transition cursor-pointer ${
                            hasReminder
                              ? 'border-[var(--vc-violet)] bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                              : 'border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                          }`}
                          title={isPl ? 'Przypomnienie' : 'Reminder'}
                        >
                          <Bell className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={showCreate}
        onClose={() => {
          setShowCreate(false);
          resetForm();
        }}
        title={editingId ? (isPl ? 'Edytuj wydarzenie' : 'Edit event') : isPl ? 'Nowe wydarzenie' : 'New event'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setShowCreate(false)}>{isPl ? 'Anuluj' : 'Cancel'}</Button>
            <Button variant="primary" onClick={handleSave}>
              {editingId ? (isPl ? 'Zapisz zmiany' : 'Save changes') : isPl ? 'Utwórz wydarzenie' : 'Create event'}
            </Button>
          </div>
        }
      >
        <form onSubmit={handleSave} className="space-y-3">
          <Input id="ev-title" label={isPl ? 'Tytuł wydarzenia' : 'Event title'} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} />
          <Textarea id="ev-desc" label={isPl ? 'Opis' : 'Description'} value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={600} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input id="ev-start" label={isPl ? 'Początek' : 'Starts at'} type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            <Input id="ev-end" label={isPl ? 'Koniec (opcjonalnie)' : 'Ends at (optional)'} type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </div>
          <Input id="ev-location" label={isPl ? 'Miejsce lub link' : 'Location or link'} value={locationText} onChange={(e) => setLocationText(e.target.value)} maxLength={160} />
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[12px] font-medium text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer">
            <ImagePlus className="w-4 h-4 text-[var(--vs-accent-ink)]" />
            <span>{coverUrl ? (isPl ? 'Zmień okładkę' : 'Change cover') : isPl ? 'Dodaj okładkę' : 'Add cover'}</span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleCoverPick(e)} />
          </label>
        </form>
      </Modal>
    </div>
  );
}
