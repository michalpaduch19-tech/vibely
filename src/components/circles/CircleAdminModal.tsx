import React, { useEffect, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  KeyRound,
  Plus,
  QrCode,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  UserMinus,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Select, Textarea } from '../ui/FormControls';
import { useToast } from '../../context/ToastContext';
import { circleApi } from '../../services/circles/circleApi';
import { MemberLimitInput } from './MemberLimitInput';
import { CircleInviteQrModal } from './CircleInviteQrModal';
import { AuroraRoleLabel, AuroraUserAvatar } from './CircleAuroraPrimitives';
import {
  assignCustomRoleToMember,
  createCircleCustomRole,
  deleteCircleCustomRole,
  saveCircleSettings,
} from '../../services/circles/circle2Repository';
import {
  createCircleInvitation,
  resolveCircleReport,
  revokeCircleInvitation,
  subscribeCircleAuditLogs,
  subscribeCircleInvitations,
  subscribeCircleJoinRequests,
  subscribeCircleReports,
  updateCircleSettings,
  updateMyMembershipPrefs,
} from '../../services/circles/circleRepository';
import {
  CIRCLE_CATEGORIES,
  CIRCLE_PERMISSION_KEYS,
  DEFAULT_VISIBLE_TABS,
  getCircleRoleLabel,
  getDefaultPermissionsForRole,
  isCircleAdminRole,
  isCircleStaffRole,
  type CircleAuditLogRecord,
  type CircleCategory,
  type CircleCustomRoleRecord,
  type CircleInvitationRecord,
  type CircleJoinRequestRecord,
  type CircleMemberRecord,
  type CircleNotificationLevel,
  type CirclePermissionSet,
  type CirclePrivacy,
  type CircleRecord,
  type CircleReportRecord,
  type CircleRole,
  type CircleSettingsRecord,
  type CircleTabId,
} from '../../types/circles';

interface CircleAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  circle: CircleRecord;
  settings: CircleSettingsRecord;
  customRoles: CircleCustomRoleRecord[];
  members: CircleMemberRecord[];
  myMember: CircleMemberRecord | null;
  currentUid: string;
  isPl: boolean;
  initialTab?: CircleAdminTab;
  onDeleted: () => void;
}

export type CircleAdminTab =
  | 'prefs'
  | 'members'
  | 'roles'
  | 'requests'
  | 'invites'
  | 'automations'
  | 'reports'
  | 'logs'
  | 'settings';

type AdminTab = CircleAdminTab;

const TAB_LABELS: Record<CircleTabId, { pl: string; en: string }> = {
  overview: { pl: 'Przegląd', en: 'Overview' },
  posts: { pl: 'Dyskusja', en: 'Discussion' },
  featured: { pl: 'Wyróżnione', en: 'Featured' },
  channels: { pl: 'Kanały', en: 'Channels' },
  members: { pl: 'Członkowie', en: 'Members' },
  events: { pl: 'Wydarzenia', en: 'Events' },
  tasks: { pl: 'Zadania', en: 'Tasks' },
  files: { pl: 'Pliki', en: 'Files' },
  media: { pl: 'Zdjęcia', en: 'Photos' },
  videos: { pl: 'Filmy', en: 'Videos' },
  voice: { pl: 'Głos i wideo', en: 'Voice' },
  polls: { pl: 'Ankiety', en: 'Polls' },
  analytics: { pl: 'Analityka', en: 'Analytics' },
  about: { pl: 'Informacje', en: 'About' },
};

export function CircleAdminModal({
  isOpen,
  onClose,
  circle,
  settings,
  customRoles,
  members,
  myMember,
  currentUid,
  isPl,
  initialTab,
  onDeleted,
}: CircleAdminModalProps) {
  const { showToast } = useToast();
  const isStaff = isCircleStaffRole(myMember?.role);
  const isAdmin = isCircleAdminRole(myMember?.role);
  const isOwner = myMember?.role === 'owner' || circle.ownerId === currentUid;

  const [tab, setTab] = useState<AdminTab>(isAdmin ? 'settings' : 'prefs');
  const [name, setName] = useState(circle.name);
  const [description, setDescription] = useState(circle.description);
  const [privacy, setPrivacy] = useState<CirclePrivacy>(circle.privacy);
  const [category, setCategory] = useState<CircleCategory>(circle.category);
  const [memberLimit, setMemberLimit] = useState(String(circle.memberLimit));
  const [rules, setRules] = useState(settings.rules || '');
  const [visibleTabs, setVisibleTabs] = useState<CircleTabId[]>(settings.visibleTabs || DEFAULT_VISIBLE_TABS);

  // Automations state
  const [welcomeEnabled, setWelcomeEnabled] = useState(settings.automations.welcomeMessageEnabled);
  const [welcomeText, setWelcomeText] = useState(settings.automations.welcomeMessageText);
  const [autoRoleId, setAutoRoleId] = useState(settings.automations.autoRoleId);
  const [notifyNewMember, setNotifyNewMember] = useState(settings.automations.notifyNewMember);
  const [eventReminders, setEventReminders] = useState(settings.automations.eventRemindersEnabled);
  const [autoArchiveDays, setAutoArchiveDays] = useState(String(settings.automations.autoArchiveChannelsDays || 0));
  const [blockedWordsRaw, setBlockedWordsRaw] = useState((settings.automations.blockedWords || []).join(', '));
  const [autoPinAnn, setAutoPinAnn] = useState(settings.automations.autoPinAnnouncements);

  // Custom role creator
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleColor, setNewRoleColor] = useState('#7C3AED');
  const [newRolePerms, setNewRolePerms] = useState<CirclePermissionSet>(() => getDefaultPermissionsForRole('member'));

  const [notifLevel, setNotifLevel] = useState<CircleNotificationLevel>(myMember?.notificationLevel || 'all');
  const [requests, setRequests] = useState<CircleJoinRequestRecord[]>([]);
  const [invites, setInvites] = useState<CircleInvitationRecord[]>([]);
  const [reports, setReports] = useState<CircleReportRecord[]>([]);
  const [logs, setLogs] = useState<CircleAuditLogRecord[]>([]);
  const [inviteMaxUses, setInviteMaxUses] = useState('10');
  const [inviteHours, setInviteHours] = useState('72');
  const [inviteSingleUse, setInviteSingleUse] = useState(false);
  const [qrCodeValue, setQrCodeValue] = useState<string | null>(null);
  const [appealDrafts, setAppealDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (initialTab) {
      setTab(initialTab);
      return;
    }
    setTab(isAdmin ? 'settings' : 'prefs');
  }, [isOpen, isAdmin, initialTab]);

  useEffect(() => {
    setName(circle.name);
    setDescription(circle.description);
    setPrivacy(circle.privacy);
    setCategory(circle.category);
    setMemberLimit(String(circle.memberLimit));
    setNotifLevel(myMember?.notificationLevel || 'all');
  }, [circle, myMember?.notificationLevel]);

  useEffect(() => {
    setRules(settings.rules || '');
    setVisibleTabs(settings.visibleTabs?.length ? settings.visibleTabs : DEFAULT_VISIBLE_TABS);
    setWelcomeEnabled(settings.automations.welcomeMessageEnabled);
    setWelcomeText(settings.automations.welcomeMessageText);
    setAutoRoleId(settings.automations.autoRoleId);
    setNotifyNewMember(settings.automations.notifyNewMember);
    setEventReminders(settings.automations.eventRemindersEnabled);
    setAutoArchiveDays(String(settings.automations.autoArchiveChannelsDays || 0));
    setBlockedWordsRaw((settings.automations.blockedWords || []).join(', '));
    setAutoPinAnn(settings.automations.autoPinAnnouncements);
  }, [settings]);

  useEffect(() => {
    if (!isOpen || !isStaff) return;
    const unsubs: Array<() => void> = [];
    unsubs.push(subscribeCircleJoinRequests(circle.id, setRequests));
    unsubs.push(subscribeCircleReports(circle.id, setReports));
    unsubs.push(subscribeCircleAuditLogs(circle.id, setLogs));
    if (isAdmin) unsubs.push(subscribeCircleInvitations(circle.id, setInvites));
    return () => unsubs.forEach((u) => u());
  }, [isOpen, isStaff, isAdmin, circle.id]);

  const handleSaveSettings = async () => {
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      showToast({ title: isPl ? 'Nazwa musi mieć min. 2 znaki' : 'Name too short', variant: 'warning' });
      return;
    }
    try {
      await updateCircleSettings(circle.id, {
        name: cleanName,
        description: description.trim(),
        privacy,
        category,
        memberLimit: Math.min(5000, Math.max(2, Math.round(Number(memberLimit) || 500))),
      });
      await saveCircleSettings(circle.id, {
        rules: rules.trim(),
        visibleTabs: visibleTabs.length > 0 ? visibleTabs : ['overview', 'posts', 'about'],
      });
      showToast({ title: isPl ? 'Zapisano ustawienia społeczności' : 'Settings saved', variant: 'success' });
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się zapisać' : 'Save failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleSaveAutomations = async () => {
    try {
      const blockedWords = blockedWordsRaw
        .split(/[\n,]+/)
        .map((w) => w.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 80);
      await saveCircleSettings(circle.id, {
        automations: {
          welcomeMessageEnabled: welcomeEnabled,
          welcomeMessageText: welcomeText.trim(),
          autoRoleId,
          notifyNewMember,
          eventRemindersEnabled: eventReminders,
          autoArchiveChannelsDays: Math.max(0, Math.min(365, Math.round(Number(autoArchiveDays) || 0))),
          blockedWords,
          autoPinAnnouncements: autoPinAnn,
        },
      });
      showToast({ title: isPl ? 'Zapisano automatyzacje' : 'Automations saved', variant: 'success' });
    } catch (err) {
      showToast({ title: err instanceof Error ? err.message : 'Error', variant: 'error' });
    }
  };

  const handleRunAutomations = async () => {
    try {
      const res = await circleApi.runAutomationsCheck(circle.id);
      showToast({
        title: isPl ? `Zarchiwizowano nieaktywnych kanałów: ${res.archivedCount}` : `Archived ${res.archivedCount} inactive channels`,
        variant: 'info',
      });
    } catch (err) {
      showToast({ title: err instanceof Error ? err.message : 'Error', variant: 'error' });
    }
  };

  const handleCreateCustomRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    try {
      await createCircleCustomRole({
        circleId: circle.id,
        name: newRoleName.trim(),
        color: newRoleColor,
        permissions: newRolePerms,
        createdBy: currentUid,
      });
      setNewRoleName('');
      setNewRolePerms(getDefaultPermissionsForRole('member'));
      showToast({ title: isPl ? 'Utworzono rolę niestandardową' : 'Custom role created', variant: 'success' });
    } catch (err) {
      showToast({ title: err instanceof Error ? err.message : 'Error', variant: 'error' });
    }
  };

  const handleExportJson = async () => {
    try {
      const payload = await circleApi.exportData(circle.id);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vibecircle-${circle.id}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast({ title: isPl ? 'Wyeksportowano dane społeczności (JSON)' : 'Exported JSON backup', variant: 'success' });
    } catch (err) {
      showToast({ title: err instanceof Error ? err.message : 'Export failed', variant: 'error' });
    }
  };

  const handleArchiveToggle = async () => {
    try {
      await updateCircleSettings(circle.id, {
        status: circle.status === 'archived' ? 'active' : 'archived',
      });
      showToast({
        title: circle.status === 'archived' ? (isPl ? 'Przywrócono społeczność' : 'Community restored') : (isPl ? 'Zarchiwizowano społeczność' : 'Community archived'),
        variant: 'info',
      });
    } catch (err) {
      showToast({ title: err instanceof Error ? err.message : 'Error', variant: 'error' });
    }
  };

  const handleCreateInvite = async () => {
    try {
      const created = await createCircleInvitation({
        circleId: circle.id,
        circleName: circle.name,
        createdBy: currentUid,
        maxUses: Number(inviteMaxUses) || 10,
        singleUse: inviteSingleUse,
        expiresInHours: Number(inviteHours) || 72,
      });
      const link = `${window.location.origin}/circles?invite=${created.code}`;
      await navigator.clipboard?.writeText(link).catch(() => {});
      showToast({
        title: isPl ? `Utworzono kod: ${created.code}` : `Invite created: ${created.code}`,
        description: isPl ? 'Link skopiowano do schowka.' : 'Link copied.',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: isPl ? 'Nie udało się wygenerować kodu' : 'Could not create invite',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleDeleteCircle = async () => {
    try {
      await circleApi.deleteCircle(circle.id);
      showToast({ title: isPl ? 'Społeczność została usunięta' : 'Community deleted', variant: 'success' });
      onClose();
      onDeleted();
    } catch (err) {
      showToast({ title: err instanceof Error ? err.message : 'Delete failed', variant: 'error' });
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; show: boolean }> = [
    { id: 'prefs', label: isPl ? 'Powiadomienia' : 'Notifications', show: Boolean(myMember) },
    { id: 'members', label: isPl ? `Członkowie (${members.length})` : `Members (${members.length})`, show: Boolean(myMember) },
    { id: 'roles', label: isPl ? `Role (${customRoles.length})` : `Roles (${customRoles.length})`, show: isAdmin },
    { id: 'requests', label: isPl ? `Prośby (${requests.length})` : `Requests (${requests.length})`, show: isStaff },
    { id: 'invites', label: isPl ? 'Zaproszenia i QR' : 'Invites & QR', show: isAdmin },
    { id: 'automations', label: isPl ? 'Automatyzacje' : 'Automations', show: isAdmin },
    { id: 'reports', label: isPl ? `Moderacja (${reports.filter((r) => r.status === 'open').length})` : `Moderation`, show: isStaff },
    { id: 'logs', label: isPl ? 'Audit' : 'Audit', show: isStaff },
    { id: 'settings', label: isPl ? 'Ustawienia' : 'Settings', show: isAdmin },
  ];

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={isPl ? `Zarządzanie: ${circle.name}` : `Manage: ${circle.name}`}
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          {/* Mobile-friendly dropdown */}
          <div className="sm:hidden">
            <select
              value={tab}
              onChange={(e) => setTab(e.target.value as AdminTab)}
              className="h-11 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[13px] font-medium text-[var(--vc-text)]"
            >
              {tabs.filter((t) => t.show).map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>
          <div className="hidden sm:flex items-center gap-1 overflow-x-auto border-b border-[var(--vc-border)]">
            {tabs.filter((t) => t.show).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`min-h-[42px] px-3 text-[12px] font-medium whitespace-nowrap tabular-nums border-b-2 transition cursor-pointer ${
                  tab === t.id
                    ? 'border-[var(--vc-violet)] text-[var(--vc-text)]'
                    : 'border-transparent text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'prefs' && (
            <div className="space-y-3">
              <Select
                id="circle-notif-pref"
                label={isPl ? 'Poziom powiadomień dla tej społeczności' : 'Notification level'}
                value={notifLevel}
                onChange={(e) => setNotifLevel(e.target.value as CircleNotificationLevel)}
                options={[
                  { value: 'all', label: isPl ? 'Wszystkie aktywności' : 'All activity' },
                  { value: 'mentions', label: isPl ? 'Tylko wzmianki i ogłoszenia' : 'Mentions & announcements' },
                  { value: 'none', label: isPl ? 'Wyciszone' : 'Muted' },
                ]}
              />
              <Button
                size="sm"
                onClick={() => {
                  if (!myMember) return;
                  void updateMyMembershipPrefs(circle.id, currentUid, {
                    notificationLevel: notifLevel,
                    notificationsMuted: notifLevel === 'none',
                  })
                    .then(() => showToast({ title: isPl ? 'Zapisano preferencje' : 'Saved', variant: 'success' }))
                    .catch((err: Error) => showToast({ title: err.message, variant: 'error' }));
                }}
              >
                {isPl ? 'Zapisz preferencje' : 'Save preferences'}
              </Button>
            </div>
          )}

          {tab === 'members' && (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <AuroraUserAvatar src={m.avatarUrl} name={m.displayName} size="sm" />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[var(--vc-text)] truncate">{m.displayName}</p>
                      <p className="text-[12px] text-[var(--vc-text-secondary)] truncate">
                        @{m.handle} ·{' '}
                        <AuroraRoleLabel role={m.role} isPl={isPl} customName={m.customRoleName} />
                        {m.status !== 'active' ? (
                          <span className="ml-1.5 text-[var(--vc-warning)]">· {m.status}</span>
                        ) : null}
                      </p>
                    </div>
                  </div>
                  {isStaff && m.uid !== currentUid && m.role !== 'owner' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isAdmin && (
                        <>
                          <select
                            value={m.role}
                            onChange={(e) =>
                              void circleApi
                                .updateMemberRole(circle.id, m.uid, { role: e.target.value as CircleRole })
                                .then(() => showToast({ title: isPl ? 'Zmieniono rolę' : 'Role updated', variant: 'success' }))
                                .catch((err: Error) => showToast({ title: err.message, variant: 'error' }))
                            }
                            className="h-8 px-2 rounded-lg bg-[var(--vc-card)] border border-[var(--vc-border)] text-xs text-[var(--vc-text)] focus:border-[var(--vc-violet)] outline-none"
                          >
                            <option value="guest">{isPl ? 'Gość' : 'Guest'}</option>
                            <option value="member">{isPl ? 'Członek' : 'Member'}</option>
                            <option value="moderator">Moderator</option>
                            {isOwner && <option value="admin">Admin</option>}
                          </select>
                          {customRoles.length > 0 && (
                            <select
                              value={m.customRoleId || ''}
                              onChange={(e) => {
                                const roleObj = customRoles.find((r) => r.id === e.target.value);
                                void assignCustomRoleToMember(circle.id, m.uid, roleObj?.id || '', roleObj?.name || '')
                                  .then(() => showToast({ title: isPl ? 'Przypisano rolę niestandardową' : 'Custom role updated', variant: 'success' }))
                                  .catch((err: Error) => showToast({ title: err.message, variant: 'error' }));
                              }}
                              className="h-8 px-2 rounded-lg bg-[var(--vc-card)] border border-[var(--vc-border)] text-xs text-[var(--vc-text)] focus:border-[var(--vc-violet)] outline-none"
                            >
                              <option value="">{isPl ? 'Brak roli dod.' : 'No custom role'}</option>
                              {customRoles.map((r) => (
                                <option key={r.id} value={r.id}>{r.name}</option>
                              ))}
                            </select>
                          )}
                        </>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => void circleApi.moderateMember(circle.id, m.uid, 'warn', 'Naruszenie zasad').then(() => showToast({ title: isPl ? 'Wysłano ostrzeżenie' : 'Warned', variant: 'info' })).catch((e: Error) => showToast({ title: e.message, variant: 'error' }))}>
                        <ShieldAlert className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void circleApi.moderateMember(circle.id, m.uid, m.status === 'muted' ? 'unmute' : 'mute').then(() => showToast({ title: isPl ? 'Zaktualizowano status' : 'Updated', variant: 'info' })).catch((e: Error) => showToast({ title: e.message, variant: 'error' }))}>
                        {m.status === 'muted' ? (isPl ? 'Odcisz' : 'Unmute') : (isPl ? 'Wycisz' : 'Mute')}
                      </Button>
                      {isAdmin && (
                        <Button size="sm" variant="danger" onClick={() => void circleApi.moderateMember(circle.id, m.uid, 'remove').then(() => showToast({ title: isPl ? 'Usunięto' : 'Removed', variant: 'info' })).catch((e: Error) => showToast({ title: e.message, variant: 'error' }))}>
                          <UserMinus className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'roles' && isAdmin && (
            <div className="space-y-4">
              <form onSubmit={handleCreateCustomRole} className="rounded-2xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] p-4 space-y-3">
                <div className="flex flex-wrap gap-2 items-end">
                  <div className="flex-1 min-w-[160px]">
                    <Input id="role-name" label={isPl ? 'Nowa rola niestandardowa' : 'New custom role'} value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} placeholder="np. Lider Projektu" />
                  </div>
                  <input type="color" value={newRoleColor} onChange={(e) => setNewRoleColor(e.target.value)} className="h-10 w-12 rounded-xl border border-[var(--vc-border)] cursor-pointer bg-transparent p-0.5" />
                  <Button type="submit" size="sm" leftIcon={<Plus className="w-4 h-4" />}>{isPl ? 'Dodaj rolę' : 'Create'}</Button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {CIRCLE_PERMISSION_KEYS.map((perm) => (
                    <label key={perm.key} className="flex items-center gap-2 text-[var(--vs-ink-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(newRolePerms[perm.key])}
                        onChange={(e) => setNewRolePerms((prev) => ({ ...prev, [perm.key]: e.target.checked }))}
                        className="w-3.5 h-3.5 rounded accent-[var(--vc-violet)]"
                      />
                      <span>{isPl ? perm.labelPl : perm.labelEn}</span>
                    </label>
                  ))}
                </div>
              </form>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {customRoles.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-3 text-xs">
                    <div>
                      <p className="font-semibold text-[var(--vc-text)] flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: r.color }} />
                        {r.name}
                      </p>
                      <p className="text-[var(--vc-text-secondary)] mt-0.5 tabular-nums">
                        {Object.values(r.permissions).filter(Boolean).length}/11 {isPl ? 'uprawnień' : 'permissions'}
                      </p>
                    </div>
                    <Button size="sm" variant="danger" onClick={() => void deleteCircleCustomRole(r.id).then(() => showToast({ title: isPl ? 'Usunięto rolę' : 'Role deleted', variant: 'info' }))}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'requests' && (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {requests.length === 0 ? (
                <p className="text-xs text-[var(--vc-text-secondary)] py-8 text-center">{isPl ? 'Brak oczekujących próśb.' : 'No pending requests.'}</p>
              ) : (
                requests.map((r) => (
                  <div key={r.id} className="p-3 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <AuroraUserAvatar src={r.avatarUrl} name={r.displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[var(--vc-text)] truncate">{r.displayName}</p>
                        <p className="text-xs text-[var(--vc-text-secondary)]">@{r.handle}</p>
                        {r.message && <p className="text-xs text-[var(--vs-ink-secondary)] mt-1">{r.message}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button size="sm" variant="mint" leftIcon={<UserCheck className="w-3.5 h-3.5" />} onClick={() => void circleApi.decideJoinRequest(circle.id, r.uid, 'approve').then(() => showToast({ title: isPl ? 'Zaakceptowano' : 'Approved', variant: 'success' })).catch((e: Error) => showToast({ title: e.message, variant: 'error' }))}>
                        {isPl ? 'Przyjmij' : 'Approve'}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void circleApi.decideJoinRequest(circle.id, r.uid, 'decline').then(() => showToast({ title: isPl ? 'Odrzucono' : 'Declined', variant: 'info' })).catch((e: Error) => showToast({ title: e.message, variant: 'error' }))}>
                        {isPl ? 'Odrzuć' : 'Decline'}
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'invites' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                <Input id="inv-max" label={isPl ? 'Maks. użyć' : 'Max uses'} type="number" min={1} max={500} value={inviteMaxUses} onChange={(e) => setInviteMaxUses(e.target.value)} disabled={inviteSingleUse} />
                <Input id="inv-hours" label={isPl ? 'Ważność (godz.)' : 'Expires (hours)'} type="number" min={1} max={720} value={inviteHours} onChange={(e) => setInviteHours(e.target.value)} />
                <Button size="md" leftIcon={<KeyRound className="w-4 h-4" />} onClick={() => void handleCreateInvite()}>{isPl ? 'Generuj kod' : 'Create code'}</Button>
              </div>
              <label className="flex items-center gap-2 text-xs text-[var(--vs-ink-secondary)] cursor-pointer">
                <input type="checkbox" checked={inviteSingleUse} onChange={(e) => setInviteSingleUse(e.target.checked)} className="w-4 h-4 rounded accent-[var(--vc-violet)]" />
                <span>{isPl ? 'Jednorazowy kod zaproszenia' : 'Single-use invite code'}</span>
              </label>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {invites.map((inv) => {
                  const link = `${window.location.origin}/circles?invite=${inv.code}`;
                  return (
                    <div key={inv.id} className="p-3 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-mono font-semibold tabular-nums tracking-wider text-[var(--vc-text)]">
                          {inv.code}{' '}
                          {inv.revoked ? (
                            <span className="font-sans font-normal tracking-normal text-[var(--vc-danger)]">
                              {isPl ? '(unieważniony)' : '(revoked)'}
                            </span>
                          ) : null}
                        </p>
                        <p className="text-[var(--vc-text-secondary)] tabular-nums mt-0.5">
                          {inv.usesCount}/{inv.maxUses} {isPl ? 'użyć' : 'uses'}
                          {inv.expiresAt ? ` · do ${new Date(inv.expiresAt).toLocaleDateString()}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button size="sm" variant="outline" leftIcon={<QrCode className="w-3.5 h-3.5" />} onClick={() => setQrCodeValue(inv.code)}>
                          QR
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(inv.code); showToast({ title: isPl ? 'Skopiowano kod' : 'Copied', variant: 'info' }); }}>
                          {isPl ? 'Kod' : 'Code'}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => { void navigator.clipboard?.writeText(link); showToast({ title: isPl ? 'Skopiowano link' : 'Copied', variant: 'info' }); }}>
                          <Copy className="w-3.5 h-3.5" />
                        </Button>
                        {!inv.revoked && (
                          <Button size="sm" variant="danger" onClick={() => void revokeCircleInvitation(inv.id).then(() => showToast({ title: isPl ? 'Unieważniono' : 'Revoked', variant: 'info' }))}>
                            {isPl ? 'Unieważnij' : 'Revoke'}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'automations' && isAdmin && (
            <div className="space-y-3 text-xs">
              <label className="flex items-center gap-2.5 text-[var(--vs-ink)] cursor-pointer">
                <input type="checkbox" checked={welcomeEnabled} onChange={(e) => setWelcomeEnabled(e.target.checked)} className="w-4 h-4 accent-[var(--vs-accent)]" />
                <span>{isPl ? 'Automatyczna wiadomość powitalna' : 'Welcome message'}</span>
              </label>
              {welcomeEnabled && (
                <Input id="auto-welcome" label="" value={welcomeText} onChange={(e) => setWelcomeText(e.target.value)} placeholder={isPl ? 'Treść wiadomości powitalnej…' : 'Welcome message text…'} />
              )}
              <label className="flex items-center gap-2.5 text-[var(--vs-ink)] cursor-pointer">
                <input type="checkbox" checked={notifyNewMember} onChange={(e) => setNotifyNewMember(e.target.checked)} className="w-4 h-4 accent-[var(--vs-accent)]" />
                <span>{isPl ? 'Powiadomienie o nowym członku' : 'Notify on new member'}</span>
              </label>
              <label className="flex items-center gap-2.5 text-[var(--vs-ink)] cursor-pointer">
                <input type="checkbox" checked={eventReminders} onChange={(e) => setEventReminders(e.target.checked)} className="w-4 h-4 accent-[var(--vs-accent)]" />
                <span>{isPl ? 'Przypomnienia o wydarzeniach' : 'Event reminders'}</span>
              </label>
              <label className="flex items-center gap-2.5 text-[var(--vs-ink)] cursor-pointer">
                <input type="checkbox" checked={autoPinAnn} onChange={(e) => setAutoPinAnn(e.target.checked)} className="w-4 h-4 accent-[var(--vs-accent)]" />
                <span>{isPl ? 'Automatyczne przypinanie ogłoszeń' : 'Auto-pin announcements'}</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <Input id="auto-arch-days" label={isPl ? 'Archiwizuj nieaktywne kanały po (dniach, 0 = wył.)' : 'Auto-archive inactive channels (days)'} type="number" min={0} max={365} value={autoArchiveDays} onChange={(e) => setAutoArchiveDays(e.target.value)} />
                <Select
                  id="auto-role"
                  label={isPl ? 'Auto-rola dla nowych członków' : 'Auto-role'}
                  value={autoRoleId}
                  onChange={(e) => setAutoRoleId(e.target.value)}
                  options={[
                    { value: '', label: isPl ? 'Brak' : 'None' },
                    ...customRoles.map((r) => ({ value: r.id, label: r.name })),
                  ]}
                />
              </div>
              <Textarea id="auto-blocked" label={isPl ? 'Zablokowane słowa (oddzielone przecinkiem)' : 'Blocked words (comma separated)'} value={blockedWordsRaw} onChange={(e) => setBlockedWordsRaw(e.target.value)} rows={2} />
              <div className="flex flex-wrap gap-2 pt-2">
                <Button size="sm" leftIcon={<Sparkles className="w-3.5 h-3.5" />} onClick={() => void handleSaveAutomations()}>
                  {isPl ? 'Zapisz automatyzacje' : 'Save automations'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => void handleRunAutomations()}>
                  {isPl ? 'Sprawdź nieaktywne kanały teraz' : 'Run channel check now'}
                </Button>
              </div>
            </div>
          )}

          {tab === 'reports' && (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {reports.length === 0 ? (
                <p className="text-xs text-[var(--vc-text-secondary)] py-8 text-center">{isPl ? 'Brak zgłoszeń.' : 'No reports.'}</p>
              ) : (
                reports.map((rep) => (
                  <div key={rep.id} className="p-3.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[var(--vc-text)]">
                          {rep.targetType} · {rep.reason}{' '}
                          <span className={rep.status === 'open' ? 'text-[var(--vc-warning)]' : 'text-[var(--vc-text-secondary)]'}>
                            · {rep.status}
                          </span>
                        </p>
                        {rep.details && <p className="text-[var(--vs-ink-secondary)] mt-0.5">{rep.details}</p>}
                        {rep.appealText && (
                          <p className="mt-1 text-[#D97706] dark:text-[#FBBF24]">{isPl ? 'Odwołanie:' : 'Appeal:'} {rep.appealText}</p>
                        )}
                      </div>
                      {rep.status === 'open' && (
                        <div className="flex gap-1.5 shrink-0">
                          <Button size="sm" variant="mint" onClick={() => void resolveCircleReport(rep.id, 'resolved', currentUid, 'Rozpatrzono').then(() => showToast({ title: isPl ? 'Zamknięto' : 'Resolved', variant: 'success' }))}>
                            {isPl ? 'Zamknij' : 'Resolve'}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => void resolveCircleReport(rep.id, 'dismissed', currentUid, 'Odrzucono').then(() => showToast({ title: isPl ? 'Odrzucono' : 'Dismissed', variant: 'info' }))}>
                            {isPl ? 'Odrzuć' : 'Dismiss'}
                          </Button>
                        </div>
                      )}
                    </div>
                    {rep.status !== 'open' && !rep.appealText && (
                      <div className="flex gap-2 pt-2 border-t border-[var(--vc-border)]">
                        <input
                          value={appealDrafts[rep.id] || ''}
                          onChange={(e) => setAppealDrafts((prev) => ({ ...prev, [rep.id]: e.target.value }))}
                          placeholder={isPl ? 'Złóż odwołanie od decyzji…' : 'Submit appeal…'}
                          className="h-8 flex-1 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 text-xs text-[var(--vc-text)] outline-none focus:border-[var(--vc-violet)]"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const txt = (appealDrafts[rep.id] || '').trim();
                            if (!txt) return;
                            void circleApi
                              .appealReport(circle.id, rep.id, txt)
                              .then(() => {
                                setAppealDrafts((prev) => ({ ...prev, [rep.id]: '' }));
                                showToast({ title: isPl ? 'Wysłano odwołanie' : 'Appeal submitted', variant: 'success' });
                              })
                              .catch((err: Error) => showToast({ title: err.message, variant: 'error' }));
                          }}
                        >
                          {isPl ? 'Odwołaj się' : 'Appeal'}
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'logs' && (
            <div className="max-h-96 overflow-y-auto divide-y divide-[var(--vc-border)] rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3">
              {logs.length === 0 ? (
                <p className="text-xs text-[var(--vc-text-secondary)] py-8 text-center">{isPl ? 'Brak wpisów audytu.' : 'No audit logs.'}</p>
              ) : (
                logs.map((l) => (
                  <div key={l.id} className="py-2.5 text-xs flex justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[var(--vc-text)]">{l.summary}</p>
                      <p className="text-[var(--vc-text-secondary)] mt-0.5">{l.actorName} ({l.actorRole}) · {l.action}</p>
                    </div>
                    <span className="text-[var(--vc-text-secondary)] tabular-nums shrink-0">{new Date(l.createdAt).toLocaleDateString()}</span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'settings' && isAdmin && (
            <div className="space-y-4">
              <Input id="cset-name" label={isPl ? 'Nazwa społeczności' : 'Community name'} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
              <Textarea id="cset-desc" label={isPl ? 'Opis' : 'Description'} value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={600} />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Select id="cset-cat" label={isPl ? 'Kategoria' : 'Category'} value={category} onChange={(e) => setCategory(e.target.value as CircleCategory)} options={CIRCLE_CATEGORIES.map((c) => ({ value: c.id, label: isPl ? c.labelPl : c.labelEn }))} />
                <Select id="cset-priv" label={isPl ? 'Prywatność' : 'Privacy'} value={privacy} onChange={(e) => setPrivacy(e.target.value as CirclePrivacy)} options={[{ value: 'public', label: isPl ? 'Publiczna' : 'Public' }, { value: 'private', label: isPl ? 'Prywatna' : 'Private' }, { value: 'hidden', label: isPl ? 'Ukryta' : 'Hidden' }]} />
                <MemberLimitInput id="cset-limit" label={isPl ? 'Limit członków' : 'Member limit'} value={memberLimit} onChange={setMemberLimit} isPl={isPl} />
              </div>
              <Textarea id="cset-rules" label={isPl ? 'Regulamin społeczności' : 'Community rules'} value={rules} onChange={(e) => setRules(e.target.value)} rows={2} maxLength={2000} />

              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--vc-text)]">
                  {isPl ? 'Kolejność i widoczność zakładek' : 'Tab order & visibility'}
                </p>
                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  {[
                    ...visibleTabs,
                    ...DEFAULT_VISIBLE_TABS.filter((tid) => !visibleTabs.includes(tid)),
                  ].map((tid) => {
                    const checked = visibleTabs.includes(tid);
                    const idx = visibleTabs.indexOf(tid);
                    return (
                      <div
                        key={tid}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                          checked
                            ? 'border-[var(--vc-violet)]/45 bg-[var(--vs-accent-soft)]/40 text-[var(--vc-text)]'
                            : 'border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)]'
                        }`}
                      >
                        <label className="flex min-h-[28px] flex-1 items-center gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setVisibleTabs((prev) =>
                                prev.includes(tid) ? prev.filter((x) => x !== tid) : [...prev, tid]
                              )
                            }
                            className="h-4 w-4 rounded accent-[var(--vc-violet)]"
                          />
                          <span className="font-medium">
                            {isPl ? TAB_LABELS[tid].pl : TAB_LABELS[tid].en}
                          </span>
                        </label>
                        {checked && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx <= 0}
                              onClick={() =>
                                setVisibleTabs((prev) => {
                                  const next = [...prev];
                                  [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                  return next;
                                })
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] disabled:opacity-35 cursor-pointer"
                              aria-label={isPl ? 'Przesuń w górę' : 'Move up'}
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx < 0 || idx >= visibleTabs.length - 1}
                              onClick={() =>
                                setVisibleTabs((prev) => {
                                  const next = [...prev];
                                  [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                                  return next;
                                })
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] disabled:opacity-35 cursor-pointer"
                              aria-label={isPl ? 'Przesuń w dół' : 'Move down'}
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--vc-border)]">
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => void handleSaveSettings()}>{isPl ? 'Zapisz zmiany' : 'Save changes'}</Button>
                  <Button size="sm" variant="outline" leftIcon={<Download className="w-3.5 h-3.5" />} onClick={() => void handleExportJson()}>
                    {isPl ? 'Eksport JSON' : 'Export JSON'}
                  </Button>
                  {isOwner && (
                    <Button size="sm" variant="outline" leftIcon={<Archive className="w-3.5 h-3.5" />} onClick={() => void handleArchiveToggle()}>
                      {circle.status === 'archived' ? (isPl ? 'Przywróć' : 'Restore') : (isPl ? 'Archiwizuj' : 'Archive')}
                    </Button>
                  )}
                </div>
                {isOwner && (
                  <Button size="sm" variant="danger" leftIcon={<Trash2 className="w-3.5 h-3.5" />} onClick={() => void handleDeleteCircle()}>
                    {isPl ? 'Usuń' : 'Delete'}
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </Modal>

      <CircleInviteQrModal
        open={Boolean(qrCodeValue)}
        onClose={() => setQrCodeValue(null)}
        circleName={circle.name}
        code={qrCodeValue || ''}
        isPl={isPl}
      />
    </>
  );
}
