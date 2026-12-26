import React, { useMemo, useState } from 'react';
import { sanitizeSafeMediaHref } from '../../utils/safeUrl';
import {
  Calendar,
  CheckCircle2,
  FolderPlus,
  History,
  Kanban,
  ListChecks,
  MessageSquare,
  Paperclip,
  Plus,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  createCircleProject,
  createCircleTask,
  deleteCircleTask,
  updateCircleTask,
  uploadCircleFileBinary,
  validateCircleFile,
} from '../../services/circles/circle2Repository';
import type {
  CircleMemberRecord,
  CircleProjectRecord,
  CircleTaskPriority,
  CircleTaskRecord,
  CircleTaskStatus,
} from '../../types/circles';
import { AuroraSectionHeader, AuroraUserAvatar } from './CircleAuroraPrimitives';

interface CircleTasksSectionProps {
  circleId: string;
  circleName: string;
  currentUid: string;
  currentUserName: string;
  isStaff: boolean;
  members: CircleMemberRecord[];
  projects: CircleProjectRecord[];
  tasks: CircleTaskRecord[];
  isPl: boolean;
  onToast: (message: string, tone?: 'ok' | 'err') => void;
}

type TaskView = 'kanban' | 'my' | 'all' | 'calendar' | 'done';

const STATUS_COLUMNS: Array<{ id: CircleTaskStatus; pl: string; en: string; dot: string }> = [
  { id: 'todo', pl: 'Do zrobienia', en: 'To do', dot: 'bg-[#9CA3AF]' },
  { id: 'in_progress', pl: 'W toku', en: 'In progress', dot: 'bg-[#648BFF]' },
  { id: 'review', pl: 'Weryfikacja', en: 'Review', dot: 'bg-[#FBBF24]' },
  { id: 'done', pl: 'Ukończone', en: 'Done', dot: 'bg-[#34D399]' },
];

const PRIORITY_STYLE: Record<CircleTaskPriority, { pl: string; en: string; cls: string }> = {
  low: { pl: 'Niski', en: 'Low', cls: 'text-[var(--vc-text-secondary)]' },
  medium: { pl: 'Średni', en: 'Medium', cls: 'text-[#4C74F5] dark:text-[#648BFF]' },
  high: { pl: 'Wysoki', en: 'High', cls: 'text-[#D97706] dark:text-[#FBBF24]' },
  urgent: { pl: 'Pilny', en: 'Urgent', cls: 'text-[#DC2626] dark:text-[#F87171]' },
};

export const CircleTasksSection: React.FC<CircleTasksSectionProps> = ({
  circleId,
  circleName,
  currentUid,
  currentUserName,
  isStaff,
  members,
  projects,
  tasks,
  isPl,
  onToast,
}) => {
  const [view, setView] = useState<TaskView>('kanban');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<CircleTaskPriority>('medium');
  const [status, setStatus] = useState<CircleTaskStatus>('todo');
  const [assigneeUid, setAssigneeUid] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [projectId, setProjectId] = useState('');
  const [saving, setSaving] = useState(false);

  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [projectColor, setProjectColor] = useState('#8B5CF6');

  const [commentText, setCommentText] = useState('');
  const [uploadingAttachment, setUploadingAttachment] = useState(false);

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) || null,
    [tasks, selectedTaskId]
  );

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (projectFilter !== 'all' && t.projectId !== projectFilter) return false;
      if (view === 'my') return t.assigneeUid === currentUid || t.createdBy === currentUid;
      if (view === 'done') return t.status === 'done';
      return true;
    });
  }, [tasks, projectFilter, view, currentUid]);

  const calendarGroups = useMemo(() => {
    const map = new Map<string, CircleTaskRecord[]>();
    for (const t of filteredTasks) {
      const key = t.dueAt ? t.dueAt.slice(0, 10) : isPl ? 'Bez terminu' : 'No due date';
      map.set(key, [...(map.get(key) || []), t]);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredTasks, isPl]);

  const memberByUid = useMemo(() => {
    const map = new Map<string, CircleMemberRecord>();
    members.forEach((m) => map.set(m.uid, m));
    return map;
  }, [members]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const assignee = members.find((m) => m.uid === assigneeUid);
      await createCircleTask({
        circleId,
        circleName,
        projectId: projectId || undefined,
        title,
        description,
        priority,
        status,
        assigneeUid: assignee?.uid,
        assigneeName: assignee?.displayName,
        dueAt: dueAt || undefined,
        createdBy: currentUid,
        createdByName: currentUserName,
      });
      setTitle('');
      setDescription('');
      setPriority('medium');
      setStatus('todo');
      setAssigneeUid('');
      setDueAt('');
      setProjectId('');
      setCreateOpen(false);
      onToast(isPl ? 'Zadanie utworzone.' : 'Task created.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : isPl ? 'Nie udało się utworzyć zadania.' : 'Failed to create task.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) return;
    setSaving(true);
    try {
      await createCircleProject({
        circleId,
        name: projectName.trim(),
        description: projectDesc.trim(),
        color: projectColor,
        createdBy: currentUid,
      });
      setProjectName('');
      setProjectDesc('');
      setProjectOpen(false);
      onToast(isPl ? 'Projekt utworzony.' : 'Project created.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : isPl ? 'Błąd tworzenia projektu.' : 'Failed to create project.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const moveTaskStatus = async (task: CircleTaskRecord, nextStatus: CircleTaskStatus) => {
    if (task.status === nextStatus) return;
    const statusLabel = STATUS_COLUMNS.find((c) => c.id === nextStatus);
    try {
      await updateCircleTask(task.id, {
        status: nextStatus,
        history: [
          ...(task.history || []).slice(-19),
          {
            at: new Date().toISOString(),
            actorName: currentUserName,
            text: isPl
              ? `Zmieniono status na: ${statusLabel?.pl || nextStatus}`
              : `Status changed to: ${statusLabel?.en || nextStatus}`,
          },
        ],
      });
    } catch (err) {
      onToast(err instanceof Error ? err.message : isPl ? 'Nie udało się zaktualizować statusu.' : 'Failed to update status.', 'err');
    }
  };

  const handleAddComment = async () => {
    if (!selectedTask || !commentText.trim()) return;
    try {
      await updateCircleTask(selectedTask.id, {
        comments: [
          ...(selectedTask.comments || []),
          {
            id: `c_${Date.now()}`,
            uid: currentUid,
            name: currentUserName,
            text: commentText.trim(),
            createdAt: new Date().toISOString(),
          },
        ],
      });
      setCommentText('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : isPl ? 'Nie udało się dodać komentarza.' : 'Failed to add comment.', 'err');
    }
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedTask) return;
    const invalid = validateCircleFile(file);
    if (invalid) {
      onToast(invalid, 'err');
      return;
    }
    setUploadingAttachment(true);
    try {
      const uploaded = await uploadCircleFileBinary(file, circleId, 'tasks');
      await updateCircleTask(selectedTask.id, {
        attachments: [
          ...(selectedTask.attachments || []),
          { id: `att_${Date.now()}`, name: file.name, url: uploaded.url, mimeType: file.type },
        ],
        history: [
          ...(selectedTask.history || []).slice(-19),
          { at: new Date().toISOString(), actorName: currentUserName, text: `${isPl ? 'Dodano załącznik' : 'Attached'}: ${file.name}` },
        ],
      });
      onToast(isPl ? 'Dodano załącznik.' : 'Attachment added.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : isPl ? 'Błąd załącznika.' : 'Attachment error.', 'err');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleDeleteTask = async (task: CircleTaskRecord) => {
    try {
      await deleteCircleTask(task.id);
      if (selectedTaskId === task.id) setSelectedTaskId(null);
      onToast(isPl ? 'Zadanie usunięte.' : 'Task deleted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : isPl ? 'Brak uprawnień do usunięcia.' : 'Cannot delete task.', 'err');
    }
  };

  const projectNameFor = (id?: string) => projects.find((p) => p.id === id)?.name;

  return (
    <div className="space-y-5">
      <AuroraSectionHeader
        title={isPl ? 'Zadania i projekty' : 'Tasks & projects'}
        count={tasks.length}
        subtitle={
          isPl
            ? `${projects.length} projektów · Tablica Kanban, lista i terminarz`
            : `${projects.length} projects · Kanban, list, and schedule`
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {isStaff && (
              <button
                type="button"
                onClick={() => setProjectOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] px-3.5 text-[12px] font-medium text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] transition cursor-pointer"
              >
                <FolderPlus className="h-4 w-4 text-[var(--vs-accent-ink)]" />
                {isPl ? 'Nowy projekt' : 'New project'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="vc-cta-gradient inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-[13px] font-semibold transition hover:opacity-95 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {isPl ? 'Nowe zadanie' : 'New task'}
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center gap-1 overflow-x-auto rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-1">
          {([
            ['kanban', isPl ? 'Kanban' : 'Kanban', Kanban],
            ['my', isPl ? 'Moje' : 'My tasks', User],
            ['all', isPl ? 'Wszystkie' : 'All', ListChecks],
            ['calendar', isPl ? 'Kalendarz' : 'Calendar', Calendar],
            ['done', isPl ? 'Ukończone' : 'Done', CheckCircle2],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[12px] font-medium transition cursor-pointer ${
                view === id
                  ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]'
                  : 'text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {projects.length > 0 && (
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-9 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-[12px] text-[var(--vc-text)]"
          >
            <option value="all">{isPl ? 'Wszystkie projekty' : 'All projects'}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        )}
      </div>

      {view === 'kanban' ? (
        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-4">
          {STATUS_COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                className="flex flex-col rounded-2xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="flex items-center gap-2 text-[12px] font-semibold text-[var(--vc-text)]">
                    <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                    {isPl ? col.pl : col.en}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--vc-text-secondary)]">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colTasks.length === 0 ? (
                    <p className="py-8 text-center text-[12px] text-[var(--vc-text-secondary)]">
                      {isPl ? 'Brak zadań' : 'Empty'}
                    </p>
                  ) : (
                    colTasks.map((task) => {
                      const assignee = task.assigneeUid ? memberByUid.get(task.assigneeUid) : undefined;
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => setSelectedTaskId(task.id)}
                          className="vc-card vc-card-interactive w-full p-3.5 text-left space-y-2.5 cursor-pointer"
                        >
                          <p className="text-[13px] font-semibold text-[var(--vc-text)] line-clamp-2 leading-snug">
                            {task.title}
                          </p>
                          <p className="text-[11px] text-[var(--vc-text-secondary)]">
                            <span className={`font-medium ${PRIORITY_STYLE[task.priority].cls}`}>
                              {isPl ? PRIORITY_STYLE[task.priority].pl : PRIORITY_STYLE[task.priority].en}
                            </span>
                            {projectNameFor(task.projectId) ? ` · ${projectNameFor(task.projectId)}` : ''}
                          </p>
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--vc-border)]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {task.assigneeName ? (
                                <>
                                  <AuroraUserAvatar src={assignee?.avatarUrl} name={task.assigneeName} size="xs" />
                                  <span className="truncate text-[11px] text-[var(--vs-ink-secondary)]">{task.assigneeName}</span>
                                </>
                              ) : (
                                <span className="text-[11px] text-[var(--vc-text-secondary)]">{isPl ? 'Nieprzypisane' : 'Unassigned'}</span>
                              )}
                            </div>
                            <span className="shrink-0 font-mono text-[10px] tabular-nums text-[var(--vc-text-secondary)]">
                              {task.dueAt ? task.dueAt.slice(5, 10) : ''}
                              {(task.comments?.length || 0) > 0 ? ` · ${task.comments.length}` : ''}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : view === 'calendar' ? (
        <div className="space-y-3">
          {calendarGroups.length === 0 ? (
            <EmptyTasks isPl={isPl} onCreate={() => setCreateOpen(true)} />
          ) : (
            calendarGroups.map(([dateKey, items]) => (
              <div key={dateKey} className="vc-card overflow-hidden">
                <div className="border-b border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-4 py-2.5">
                  <h3 className="font-mono text-[12px] font-semibold tabular-nums text-[var(--vs-accent-ink)]">{dateKey}</h3>
                </div>
                <div className="divide-y divide-[var(--vc-border)]">
                  {items.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => setSelectedTaskId(task.id)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--vs-surface-hover)]/45 transition cursor-pointer"
                    >
                      <span className="text-[14px] font-medium text-[var(--vc-text)]">{task.title}</span>
                      <span className="text-[12px] text-[var(--vc-text-secondary)]">
                        {STATUS_COLUMNS.find((c) => c.id === task.status)?.[isPl ? 'pl' : 'en']}
                        {task.assigneeName ? ` · ${task.assigneeName}` : ''}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="vc-card overflow-hidden divide-y divide-[var(--vc-border)]">
          {filteredTasks.length === 0 ? (
            <EmptyTasks isPl={isPl} onCreate={() => setCreateOpen(true)} />
          ) : (
            filteredTasks.map((task) => (
              <div
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 hover:bg-[var(--vs-surface-hover)]/40 transition"
              >
                <button
                  type="button"
                  onClick={() => setSelectedTaskId(task.id)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <p className="truncate text-[14px] font-semibold text-[var(--vc-text)]">{task.title}</p>
                  <p className="mt-0.5 text-[12px] text-[var(--vc-text-secondary)] tabular-nums">
                    <span className={`font-medium ${PRIORITY_STYLE[task.priority].cls}`}>
                      {isPl ? PRIORITY_STYLE[task.priority].pl : PRIORITY_STYLE[task.priority].en}
                    </span>
                    {task.assigneeName ? ` · ${task.assigneeName}` : ''}
                    {task.dueAt ? ` · ${task.dueAt.slice(0, 10)}` : ''}
                    {projectNameFor(task.projectId) ? ` · ${projectNameFor(task.projectId)}` : ''}
                  </p>
                </button>
                <select
                  value={task.status}
                  onChange={(e) => void moveTaskStatus(task, e.target.value as CircleTaskStatus)}
                  className="h-9 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[12px] font-medium text-[var(--vc-text)]"
                >
                  {STATUS_COLUMNS.map((c) => (
                    <option key={c.id} value={c.id}>{isPl ? c.pl : c.en}</option>
                  ))}
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {/* Create Task Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreateTask} className="vc-card w-full max-w-lg p-6 shadow-2xl space-y-4 bg-[var(--vc-elevated)]">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[var(--vc-text)]">{isPl ? 'Nowe zadanie' : 'New task'}</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg p-1.5 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={isPl ? 'Tytuł zadania' : 'Task title'} className="h-11 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3.5 text-[14px] text-[var(--vc-text)]" />
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder={isPl ? 'Opis zadania (opcjonalnie)' : 'Task description (optional)'} className="w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-3 text-[14px] text-[var(--vc-text)]" />
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-[12px] text-[var(--vc-text-secondary)]">
                <span>{isPl ? 'Priorytet' : 'Priority'}</span>
                <select value={priority} onChange={(e) => setPriority(e.target.value as CircleTaskPriority)} className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]">
                  {(['low', 'medium', 'high', 'urgent'] as const).map((p) => (
                    <option key={p} value={p}>{isPl ? PRIORITY_STYLE[p].pl : PRIORITY_STYLE[p].en}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-[12px] text-[var(--vc-text-secondary)]">
                <span>{isPl ? 'Status' : 'Status'}</span>
                <select value={status} onChange={(e) => setStatus(e.target.value as CircleTaskStatus)} className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]">
                  {STATUS_COLUMNS.map((c) => (
                    <option key={c.id} value={c.id}>{isPl ? c.pl : c.en}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-[12px] text-[var(--vc-text-secondary)]">
                <span>{isPl ? 'Przypisz do' : 'Assignee'}</span>
                <select value={assigneeUid} onChange={(e) => setAssigneeUid(e.target.value)} className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]">
                  <option value="">{isPl ? 'Nieprzypisane' : 'Unassigned'}</option>
                  {members.map((m) => (
                    <option key={m.uid} value={m.uid}>{m.displayName}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-[12px] text-[var(--vc-text-secondary)]">
                <span>{isPl ? 'Termin' : 'Due date'}</span>
                <input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]" />
              </label>
            </div>
            {projects.length > 0 && (
              <label className="block space-y-1 text-[12px] text-[var(--vc-text-secondary)]">
                <span>{isPl ? 'Projekt' : 'Project'}</span>
                <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]">
                  <option value="">{isPl ? 'Bez projektu' : 'No project'}</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setCreateOpen(false)} className="h-10 rounded-xl border border-[var(--vc-border)] px-4 text-[12px] font-medium text-[var(--vc-text-secondary)] cursor-pointer">{isPl ? 'Anuluj' : 'Cancel'}</button>
              <button type="submit" disabled={saving || !title.trim()} className="vc-cta-gradient h-10 rounded-xl px-5 text-[12px] font-semibold disabled:opacity-50 cursor-pointer">
                {saving ? (isPl ? 'Zapisywanie...' : 'Saving...') : (isPl ? 'Utwórz zadanie' : 'Create task')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Project Modal */}
      {projectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreateProject} className="vc-card w-full max-w-md p-6 shadow-2xl space-y-4 bg-[var(--vc-elevated)]">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[var(--vc-text)]">{isPl ? 'Nowy projekt' : 'New project'}</h3>
              <button type="button" onClick={() => setProjectOpen(false)} className="rounded-lg p-1.5 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <input required value={projectName} onChange={(e) => setProjectName(e.target.value)} placeholder={isPl ? 'Nazwa projektu' : 'Project name'} className="h-11 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3.5 text-[14px] text-[var(--vc-text)]" />
            <textarea value={projectDesc} onChange={(e) => setProjectDesc(e.target.value)} rows={2} placeholder={isPl ? 'Krótki opis' : 'Short description'} className="w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-3 text-[14px] text-[var(--vc-text)]" />
            <label className="flex items-center justify-between text-[12px] text-[var(--vc-text-secondary)]">
              <span>{isPl ? 'Kolor projektu' : 'Project color'}</span>
              <input type="color" value={projectColor} onChange={(e) => setProjectColor(e.target.value)} className="h-8 w-12 cursor-pointer rounded bg-transparent" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setProjectOpen(false)} className="h-10 rounded-xl border border-[var(--vc-border)] px-4 text-[12px] font-medium text-[var(--vc-text-secondary)] cursor-pointer">{isPl ? 'Anuluj' : 'Cancel'}</button>
              <button type="submit" disabled={saving || !projectName.trim()} className="vc-cta-gradient h-10 rounded-xl px-5 text-[12px] font-semibold disabled:opacity-50 cursor-pointer">{isPl ? 'Utwórz' : 'Create'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Task Detail Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="vc-card max-h-[90vh] w-full max-w-xl overflow-y-auto p-6 shadow-2xl space-y-5 bg-[var(--vc-elevated)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[18px] font-semibold text-[var(--vc-text)]">{selectedTask.title}</h3>
                <p className="mt-1 text-[12px] text-[var(--vc-text-secondary)] tabular-nums">
                  {selectedTask.createdByName} · {selectedTask.createdAt.slice(0, 10)}
                  {projectNameFor(selectedTask.projectId) ? ` · ${projectNameFor(selectedTask.projectId)}` : ''}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedTaskId(null)} className="rounded-lg p-1.5 text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedTask.description && (
              <p className="text-[14px] text-[var(--vs-ink-secondary)] whitespace-pre-wrap leading-relaxed">{selectedTask.description}</p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-[12px] text-[var(--vc-text-secondary)]">
                <span>{isPl ? 'Status' : 'Status'}</span>
                <select value={selectedTask.status} onChange={(e) => void moveTaskStatus(selectedTask, e.target.value as CircleTaskStatus)} className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[12px] text-[var(--vc-text)]">
                  {STATUS_COLUMNS.map((c) => (
                    <option key={c.id} value={c.id}>{isPl ? c.pl : c.en}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-[12px] text-[var(--vc-text-secondary)]">
                <span>{isPl ? 'Priorytet' : 'Priority'}</span>
                <select value={selectedTask.priority} onChange={(e) => void updateCircleTask(selectedTask.id, { priority: e.target.value as CircleTaskPriority })} className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[12px] text-[var(--vc-text)]">
                  {(['low', 'medium', 'high', 'urgent'] as const).map((p) => (
                    <option key={p} value={p}>{isPl ? PRIORITY_STYLE[p].pl : PRIORITY_STYLE[p].en}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--vc-text)]">
                  <Paperclip className="h-3.5 w-3.5" />
                  {isPl ? 'Załączniki' : 'Attachments'} ({selectedTask.attachments?.length || 0})
                </span>
                <label className="cursor-pointer rounded-lg border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 py-1 text-[12px] font-medium text-[var(--vs-accent-ink)] hover:bg-[var(--vs-surface-hover)]">
                  {uploadingAttachment ? (isPl ? 'Wysyłanie...' : 'Uploading...') : (isPl ? 'Dodaj plik' : 'Add file')}
                  <input type="file" className="hidden" onChange={handleAttachFile} disabled={uploadingAttachment} />
                </label>
              </div>
              {(selectedTask.attachments || []).length > 0 && (
                <div className="space-y-1.5">
                  {selectedTask.attachments.map((att) => (
                    <a key={att.id} href={sanitizeSafeMediaHref(att.url) || '#'} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 py-2 text-[12px] text-[var(--vc-text)] hover:border-[var(--vc-violet)]">
                      <span className="truncate">{att.name}</span>
                      <span className="text-[var(--vs-accent-ink)]">{isPl ? 'Otwórz' : 'Open'}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--vc-text)]">
                <MessageSquare className="h-3.5 w-3.5" />
                {isPl ? 'Komentarze' : 'Comments'} ({selectedTask.comments?.length || 0})
              </span>
              <div className="max-h-40 space-y-2 overflow-y-auto">
                {(selectedTask.comments || []).map((c) => (
                  <div key={c.id} className="rounded-xl bg-[var(--vc-surface-secondary)] px-3 py-2 text-[12px]">
                    <span className="font-semibold text-[var(--vc-text)]">{c.name}</span>
                    <span className="ml-2 font-mono text-[10px] tabular-nums text-[var(--vc-text-secondary)]">{c.createdAt.slice(0, 10)}</span>
                    <p className="mt-1 text-[var(--vs-ink-secondary)]">{c.text}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input value={commentText} onChange={(e) => setCommentText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void handleAddComment(); }} placeholder={isPl ? 'Dodaj komentarz...' : 'Add a comment...'} className="h-10 flex-1 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[12px] text-[var(--vc-text)]" />
                <button type="button" onClick={() => void handleAddComment()} disabled={!commentText.trim()} className="h-10 rounded-xl bg-[var(--vc-violet)] px-4 text-[12px] font-semibold text-white disabled:opacity-50 cursor-pointer">
                  {isPl ? 'Wyślij' : 'Send'}
                </button>
              </div>
            </div>

            {(selectedTask.history || []).length > 0 && (
              <div className="space-y-1.5 border-t border-[var(--vc-border)] pt-3">
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--vc-text-secondary)]">
                  <History className="h-3.5 w-3.5" />
                  {isPl ? 'Historia zmian' : 'History'}
                </span>
                <div className="max-h-28 space-y-1 overflow-y-auto text-[11px] text-[var(--vc-text-secondary)] tabular-nums">
                  {[...selectedTask.history].reverse().map((h, i) => (
                    <p key={i}>
                      {h.at.slice(0, 16).replace('T', ' ')} · <strong className="text-[var(--vc-text)]">{h.actorName}</strong>: {h.text}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {(selectedTask.createdBy === currentUid || isStaff) && (
              <div className="flex justify-end border-t border-[var(--vc-border)] pt-3">
                <button type="button" onClick={() => void handleDeleteTask(selectedTask)} className="flex h-9 items-center gap-1.5 rounded-xl px-3 text-[12px] font-medium text-[var(--vc-danger)] hover:bg-rose-500/10 cursor-pointer">
                  <Trash2 className="h-3.5 w-3.5" />
                  {isPl ? 'Usuń zadanie' : 'Delete task'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const EmptyTasks: React.FC<{ isPl: boolean; onCreate: () => void }> = ({ isPl, onCreate }) => (
  <div className="vc-card py-12 text-center">
    <p className="text-[13px] text-[var(--vc-text-secondary)]">
      {isPl ? 'Brak zadań spełniających wybrane kryteria.' : 'No tasks match your filters.'}
    </p>
    <button type="button" onClick={onCreate} className="vc-cta-gradient mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-[12px] font-semibold cursor-pointer">
      <Plus className="h-4 w-4" />
      {isPl ? 'Dodaj pierwsze zadanie' : 'Create first task'}
    </button>
  </div>
);
