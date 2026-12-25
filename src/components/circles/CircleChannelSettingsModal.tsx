import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  Bookmark,
  Calendar,
  Clock,
  Code2,
  Hash,
  HelpCircle,
  Image as ImageIcon,
  Lock,
  Megaphone,
  MessageSquare,
  Pin,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import {
  type CircleChannelIconName,
  type CircleChannelRecord,
  type CircleChannelType,
  type CircleMemberRecord,
  type CircleNotificationLevel,
  type CircleRecord,
  type CircleVoiceRoomRecord,
} from '../../types/circles';
import {
  deleteCircleChannel,
  inviteMemberToChannel,
  updateCircleChannel,
  updateMyMembershipPrefs,
} from '../../services/circles/circleRepository';
import { AuroraUserAvatar } from './CircleAuroraPrimitives';

interface CircleChannelSettingsModalProps {
  open: boolean;
  onClose: () => void;
  circle: CircleRecord;
  channel: CircleChannelRecord;
  members: CircleMemberRecord[];
  voiceRooms?: CircleVoiceRoomRecord[];
  myMember?: CircleMemberRecord;
  currentUid: string;
  currentUserName: string;
  isStaff: boolean;
  isPl: boolean;
  onDeleted?: () => void;
}

const CHANNEL_ICONS: Array<{ id: CircleChannelIconName; icon: React.FC<{ className?: string }>; label: string }> = [
  { id: 'hash', icon: Hash, label: '#' },
  { id: 'message', icon: MessageSquare, label: 'Chat' },
  { id: 'megaphone', icon: Megaphone, label: 'News' },
  { id: 'lock', icon: Lock, label: 'Lock' },
  { id: 'help', icon: HelpCircle, label: 'Q&A' },
  { id: 'image', icon: ImageIcon, label: 'Media' },
  { id: 'sparkles', icon: Sparkles, label: 'Spark' },
  { id: 'code', icon: Code2, label: 'Code' },
  { id: 'calendar', icon: Calendar, label: 'Event' },
  { id: 'bookmark', icon: Bookmark, label: 'Pin' },
  { id: 'volume', icon: Volume2, label: 'Voice' },
];

const SLOW_MODE_OPTIONS = [
  { value: 0, pl: 'Wyłączony', en: 'Off' },
  { value: 5, pl: '5 sekund', en: '5 seconds' },
  { value: 15, pl: '15 sekund', en: '15 seconds' },
  { value: 30, pl: '30 sekund', en: '30 seconds' },
  { value: 60, pl: '1 minuta', en: '1 minute' },
  { value: 300, pl: '5 minut', en: '5 minutes' },
];

export const CircleChannelSettingsModal: React.FC<CircleChannelSettingsModalProps> = ({
  open,
  onClose,
  circle,
  channel,
  members,
  voiceRooms = [],
  myMember,
  currentUid,
  currentUserName,
  isStaff,
  isPl,
  onDeleted,
}) => {
  const [name, setName] = useState(channel.name);
  const [description, setDescription] = useState(channel.description);
  const [topic, setTopic] = useState(channel.topic || '');
  const [categoryGroup, setCategoryGroup] = useState(channel.categoryGroup || '');
  const [iconName, setIconName] = useState<string>(channel.iconName || 'hash');
  const [type, setType] = useState<CircleChannelType>(channel.type);
  const [visibility, setVisibility] = useState<'all' | 'staff'>(channel.visibility);
  const [postingPolicy, setPostingPolicy] = useState<'all' | 'staff'>(channel.postingPolicy);
  const [pinned, setPinned] = useState(Boolean(channel.pinned));
  const [readonly, setReadonly] = useState(Boolean(channel.readonly));
  const [inviteOnly, setInviteOnly] = useState(Boolean(channel.inviteOnly));
  const [allowedMemberIds, setAllowedMemberIds] = useState<string[]>(channel.allowedMemberIds || []);
  const [slowModeSec, setSlowModeSec] = useState(Number(channel.slowModeSec || 0));
  const [linkedVoiceRoomId, setLinkedVoiceRoomId] = useState(channel.linkedVoiceRoomId || '');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [inviteFilter, setInviteFilter] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [notifLevel, setNotifLevel] = useState<CircleNotificationLevel>(
    myMember?.channelNotifications?.[channel.id] || myMember?.notificationLevel || 'all'
  );
  const [mutedUntil, setMutedUntil] = useState<string>(myMember?.mutedChannelUntil?.[channel.id] || '');
  const [isChannelMuted, setIsChannelMuted] = useState<boolean>(
    Boolean(myMember?.mutedChannelIds?.includes(channel.id))
  );

  useEffect(() => {
    if (!open) return;
    setName(channel.name);
    setDescription(channel.description);
    setTopic(channel.topic || '');
    setCategoryGroup(channel.categoryGroup || '');
    setIconName(channel.iconName || 'hash');
    setType(channel.type);
    setVisibility(channel.visibility);
    setPostingPolicy(channel.postingPolicy);
    setPinned(Boolean(channel.pinned));
    setReadonly(Boolean(channel.readonly));
    setInviteOnly(Boolean(channel.inviteOnly));
    setAllowedMemberIds(channel.allowedMemberIds || []);
    setSlowModeSec(Number(channel.slowModeSec || 0));
    setLinkedVoiceRoomId(channel.linkedVoiceRoomId || '');
    setNotifLevel(myMember?.channelNotifications?.[channel.id] || myMember?.notificationLevel || 'all');
    setMutedUntil(myMember?.mutedChannelUntil?.[channel.id] || '');
    setIsChannelMuted(Boolean(myMember?.mutedChannelIds?.includes(channel.id)));
    setConfirmDelete(false);
    setError(null);
  }, [open, channel, myMember]);

  if (!open) return null;

  const isTimedMuted = Boolean(mutedUntil && Date.parse(mutedUntil) > Date.now());

  const handleSaveChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isStaff) return;
    if (!name.trim()) {
      setError(isPl ? 'Nazwa kanału jest wymagana.' : 'Channel name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateCircleChannel(channel.id, {
        name: name.trim().slice(0, 48),
        description: description.trim().slice(0, 220),
        topic: topic.trim().slice(0, 200),
        categoryGroup: categoryGroup.trim().slice(0, 32),
        iconName,
        type,
        visibility,
        postingPolicy,
        pinned,
        readonly,
        inviteOnly,
        allowedMemberIds: inviteOnly
          ? Array.from(new Set([...allowedMemberIds, currentUid]))
          : allowedMemberIds,
        slowModeSec,
        linkedVoiceRoomId,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : isPl ? 'Nie udało się zapisać kanału.' : 'Failed to save channel.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotifPrefs = async (level: CircleNotificationLevel) => {
    setNotifLevel(level);
    const nextMap = { ...(myMember?.channelNotifications || {}), [channel.id]: level };
    await updateMyMembershipPrefs(circle.id, currentUid, { channelNotifications: nextMap }).catch(() => {});
  };

  const handleMuteDuration = async (hours: number | 'always' | 'off') => {
    const currentMuted = myMember?.mutedChannelIds || [];
    const currentUntil = { ...(myMember?.mutedChannelUntil || {}) };

    if (hours === 'off') {
      delete currentUntil[channel.id];
      const nextIds = currentMuted.filter((id) => id !== channel.id);
      setIsChannelMuted(false);
      setMutedUntil('');
      await updateMyMembershipPrefs(circle.id, currentUid, {
        mutedChannelIds: nextIds,
        mutedChannelUntil: currentUntil,
      }).catch(() => {});
      return;
    }

    if (hours === 'always') {
      delete currentUntil[channel.id];
      const nextIds = Array.from(new Set([...currentMuted, channel.id]));
      setIsChannelMuted(true);
      setMutedUntil('');
      await updateMyMembershipPrefs(circle.id, currentUid, {
        mutedChannelIds: nextIds,
        mutedChannelUntil: currentUntil,
      }).catch(() => {});
      return;
    }

    const untilIso = new Date(Date.now() + hours * 3600_000).toISOString();
    currentUntil[channel.id] = untilIso;
    const nextIds = currentMuted.filter((id) => id !== channel.id);
    setIsChannelMuted(false);
    setMutedUntil(untilIso);
    await updateMyMembershipPrefs(circle.id, currentUid, {
      mutedChannelIds: nextIds,
      mutedChannelUntil: currentUntil,
    }).catch(() => {});
  };

  const handleInviteMember = async (target: CircleMemberRecord) => {
    if (allowedMemberIds.includes(target.uid)) {
      const next = allowedMemberIds.filter((id) => id !== target.uid);
      setAllowedMemberIds(next);
      await updateCircleChannel(channel.id, { allowedMemberIds: next }).catch(() => {});
      return;
    }
    setAllowedMemberIds((prev) => Array.from(new Set([...prev, target.uid])));
    await inviteMemberToChannel({
      circleId: circle.id,
      circleName: circle.name,
      channelId: channel.id,
      channelName: channel.name,
      targetUid: target.uid,
      actorId: currentUid,
      actorName: currentUserName,
    }).catch(() => {});
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await deleteCircleChannel(channel.id);
      onDeleted?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : isPl ? 'Błąd usuwania kanału.' : 'Delete failed.');
    } finally {
      setSaving(false);
    }
  };

  const filteredInviteMembers = members.filter((m) => {
    if (m.uid === currentUid) return false;
    const q = inviteFilter.trim().toLowerCase();
    if (!q) return true;
    return m.displayName.toLowerCase().includes(q) || m.handle.toLowerCase().includes(q);
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D14]/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--vc-border)] bg-[var(--vc-card)] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--vc-border)] bg-[var(--vc-card)]/95 px-5 py-4 backdrop-blur-md">
          <div className="min-w-0">
            <h3 className="text-[16px] font-semibold text-[var(--vc-text)] truncate">
              {isPl ? `Ustawienia kanału #${channel.name}` : `Channel settings #${channel.name}`}
            </h3>
            <p className="text-[12px] text-[var(--vc-text-secondary)]">
              {isStaff
                ? isPl
                  ? 'Konfiguracja dostępu, uprawnień i powiadomień kanału.'
                  : 'Configure access, permissions, and notifications.'
                : isPl
                  ? 'Twoje ustawienia powiadomień dla tego kanału.'
                  : 'Your notification preferences for this channel.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isPl ? 'Zamknij' : 'Close'}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--vc-text-secondary)] transition hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 p-5">
          {/* Personal Notifications */}
          <section className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--vc-text)]">
                {isChannelMuted || isTimedMuted ? (
                  <BellOff className="h-4 w-4 text-[var(--vc-warning)]" />
                ) : (
                  <Bell className="h-4 w-4 text-[var(--vc-violet)]" />
                )}
                <span>{isPl ? 'Twoje powiadomienia z tego kanału' : 'Your notifications for this channel'}</span>
              </div>
              {(isChannelMuted || isTimedMuted) && (
                <span className="rounded-lg bg-[var(--vc-warning)]/15 px-2 py-0.5 text-[11px] font-medium text-[var(--vc-warning)]">
                  {isChannelMuted
                    ? isPl ? 'Wyciszony na stałe' : 'Muted permanently'
                    : isPl
                      ? `Wyciszony do ${new Date(mutedUntil).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}`
                      : `Muted until ${new Date(mutedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'all', pl: 'Wszystkie', en: 'All' },
                  { id: 'mentions', pl: 'Wzmianki', en: 'Mentions' },
                  { id: 'none', pl: 'Brak', en: 'None' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void handleSaveNotifPrefs(opt.id)}
                  className={`h-9 rounded-xl border text-[12px] font-medium transition cursor-pointer ${
                    notifLevel === opt.id
                      ? 'border-[var(--vc-violet)] bg-[var(--vc-violet)]/15 text-[var(--vc-violet)] dark:text-[#C4B5FD]'
                      : 'border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                  }`}
                >
                  {isPl ? opt.pl : opt.en}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="mr-1 text-[11px] text-[var(--vc-text-secondary)]">
                {isPl ? 'Wycisz tymczasowo:' : 'Mute:'}
              </span>
              {[
                { key: 1 as const, label: '1h' },
                { key: 8 as const, label: '8h' },
                { key: 24 as const, label: '24h' },
                { key: 'always' as const, label: isPl ? 'Na stałe' : 'Always' },
                { key: 'off' as const, label: isPl ? 'Odcisz' : 'Unmute' },
              ].map((btn) => (
                <button
                  key={String(btn.key)}
                  type="button"
                  onClick={() => void handleMuteDuration(btn.key)}
                  className="rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--vc-text-secondary)] transition hover:border-[var(--vc-violet)]/40 hover:text-[var(--vc-text)] cursor-pointer"
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </section>

          {isStaff && (
            <form onSubmit={handleSaveChannel} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-[var(--vc-danger)]/40 bg-[var(--vc-danger)]/10 px-3 py-2 text-[12px] text-[var(--vc-danger)]">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1">
                  <span className="text-[12px] font-medium text-[var(--vc-text-secondary)]">
                    {isPl ? 'Nazwa kanału' : 'Channel name'}
                  </span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={48}
                    className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[13px] text-[var(--vc-text)]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[12px] font-medium text-[var(--vc-text-secondary)]">
                    {isPl ? 'Kategoria / sekcja' : 'Category group'}
                  </span>
                  <input
                    value={categoryGroup}
                    onChange={(e) => setCategoryGroup(e.target.value)}
                    maxLength={32}
                    placeholder={isPl ? 'np. Dyskusje, Projekty' : 'e.g. Discussions'}
                    className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[13px] text-[var(--vc-text)]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[12px] font-medium text-[var(--vc-text-secondary)]">
                  {isPl ? 'Temat kanału (krótki opis w nagłówku)' : 'Topic (shown in header)'}
                </span>
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  maxLength={200}
                  placeholder={isPl ? 'O czym rozmawiamy w tym kanale?' : 'What is this channel about?'}
                  className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-[13px] text-[var(--vc-text)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[12px] font-medium text-[var(--vc-text-secondary)]">
                  {isPl ? 'Opis szczegółowy' : 'Description'}
                </span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  maxLength={220}
                  className="w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 py-2 text-[13px] text-[var(--vc-text)] resize-none"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-[12px] font-medium text-[var(--vc-text-secondary)]">
                  {isPl ? 'Ikona kanału' : 'Channel icon'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CHANNEL_ICONS.map(({ id, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setIconName(id)}
                      className={`flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
                        iconName === id
                          ? 'border-[var(--vc-violet)] bg-[var(--vc-violet)]/15 text-[var(--vc-violet)] dark:text-[#C4B5FD]'
                          : 'border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-[12px] font-medium text-[var(--vc-text-secondary)]">
                    {isPl ? 'Typ kanału' : 'Channel type'}
                  </span>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as CircleChannelType)}
                    className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]"
                  >
                    <option value="general">{isPl ? 'Ogólny' : 'General'}</option>
                    <option value="discussions">{isPl ? 'Dyskusyjny' : 'Discussions'}</option>
                    <option value="questions">{isPl ? 'Pytania' : 'Questions'}</option>
                    <option value="announcements">{isPl ? 'Ogłoszenia' : 'Announcements'}</option>
                    <option value="media">{isPl ? 'Media' : 'Media'}</option>
                    <option value="private">{isPl ? 'Prywatny' : 'Private'}</option>
                    <option value="custom">{isPl ? 'Tematyczny' : 'Topical'}</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[12px] font-medium text-[var(--vc-text-secondary)]">
                    {isPl ? 'Widoczność' : 'Visibility'}
                  </span>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as 'all' | 'staff')}
                    className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]"
                  >
                    <option value="all">{isPl ? 'Wszyscy członkowie' : 'All members'}</option>
                    <option value="staff">{isPl ? 'Tylko zespół' : 'Staff only'}</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[12px] font-medium text-[var(--vc-text-secondary)]">
                    {isPl ? 'Kto może pisać' : 'Who can post'}
                  </span>
                  <select
                    value={postingPolicy}
                    onChange={(e) => setPostingPolicy(e.target.value as 'all' | 'staff')}
                    className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]"
                  >
                    <option value="all">{isPl ? 'Wszyscy' : 'Everyone'}</option>
                    <option value="staff">{isPl ? 'Tylko uprawnieni' : 'Staff only'}</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--vc-text-secondary)]">
                    <Clock className="h-3.5 w-3.5" />
                    {isPl ? 'Tryb spowolniony (slow mode)' : 'Slow mode'}
                  </span>
                  <select
                    value={slowModeSec}
                    onChange={(e) => setSlowModeSec(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]"
                  >
                    {SLOW_MODE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {isPl ? o.pl : o.en}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--vc-text-secondary)]">
                    <Volume2 className="h-3.5 w-3.5" />
                    {isPl ? 'Powiązany pokój głosowy' : 'Linked voice room'}
                  </span>
                  <select
                    value={linkedVoiceRoomId}
                    onChange={(e) => setLinkedVoiceRoomId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-2.5 text-[12px] text-[var(--vc-text)]"
                  >
                    <option value="">{isPl ? 'Brak powiązania' : 'None'}</option>
                    {voiceRooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="flex items-center gap-2.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/60 px-3 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pinned}
                    onChange={(e) => setPinned(e.target.checked)}
                    className="accent-[#8B5CF6]"
                  />
                  <Pin className="h-3.5 w-3.5 text-[var(--vc-warning)]" />
                  <span className="text-[12px] font-medium text-[var(--vc-text)]">
                    {isPl ? 'Przypięty' : 'Pinned'}
                  </span>
                </label>

                <label className="flex items-center gap-2.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/60 px-3 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={readonly}
                    onChange={(e) => setReadonly(e.target.checked)}
                    className="accent-[#8B5CF6]"
                  />
                  <Shield className="h-3.5 w-3.5 text-[#648BFF]" />
                  <span className="text-[12px] font-medium text-[var(--vc-text)]">
                    {isPl ? 'Tylko do odczytu' : 'Read-only'}
                  </span>
                </label>

                <label className="flex items-center gap-2.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/60 px-3 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inviteOnly}
                    onChange={(e) => setInviteOnly(e.target.checked)}
                    className="accent-[#8B5CF6]"
                  />
                  <Lock className="h-3.5 w-3.5 text-[var(--vc-violet)]" />
                  <span className="text-[12px] font-medium text-[var(--vc-text)]">
                    {isPl ? 'Na zaproszenie' : 'Invite-only'}
                  </span>
                </label>
              </div>

              {inviteOnly && (
                <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/40 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--vc-text)]">
                      <UserPlus className="h-3.5 w-3.5 text-[var(--vc-violet)]" />
                      {isPl ? 'Zaproszeni członkowie' : 'Invited members'} ({allowedMemberIds.length})
                    </span>
                    <input
                      value={inviteFilter}
                      onChange={(e) => setInviteFilter(e.target.value)}
                      placeholder={isPl ? 'Filtruj...' : 'Filter...'}
                      className="h-7 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-2 text-[11px] text-[var(--vc-text)]"
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                    {filteredInviteMembers.map((m) => {
                      const invited = allowedMemberIds.includes(m.uid);
                      return (
                        <div
                          key={m.uid}
                          className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-[var(--vs-surface-hover)]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <AuroraUserAvatar src={m.avatarUrl} name={m.displayName} size="xs" />
                            <div className="min-w-0">
                              <p className="truncate text-[12px] font-medium text-[var(--vc-text)]">
                                {m.displayName}
                              </p>
                              <p className="truncate text-[10px] text-[var(--vc-text-secondary)]">
                                @{m.handle}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleInviteMember(m)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                              invited
                                ? 'bg-[var(--vc-violet)]/15 text-[var(--vc-violet)] dark:text-[#C4B5FD]'
                                : 'border border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] hover:border-[var(--vc-violet)]/50'
                            }`}
                          >
                            {invited ? (isPl ? 'Usunąć' : 'Remove') : isPl ? 'Zaproś' : 'Invite'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--vc-border)] pt-4">
                <div>
                  {confirmDelete ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleDelete()}
                        className="rounded-xl bg-[var(--vc-danger)] px-3 py-2 text-[12px] font-semibold text-white cursor-pointer disabled:opacity-50"
                      >
                        {isPl ? 'Potwierdź usunięcie' : 'Confirm delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="rounded-xl border border-[var(--vc-border)] px-3 py-2 text-[12px] text-[var(--vc-text-secondary)] cursor-pointer"
                      >
                        {isPl ? 'Anuluj' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-[12px] font-medium text-[var(--vc-danger)] hover:bg-[var(--vc-danger)]/10 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {isPl ? 'Usuń kanał' : 'Delete channel'}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-9 rounded-xl border border-[var(--vc-border)] px-4 text-[12px] font-medium text-[var(--vc-text-secondary)] hover:text-[var(--vc-text)] cursor-pointer"
                  >
                    {isPl ? 'Anuluj' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-9 rounded-xl bg-[var(--vc-violet)] px-5 text-[12px] font-semibold text-white hover:bg-[var(--vs-accent-hover)] transition cursor-pointer disabled:opacity-50"
                  >
                    {saving ? (isPl ? 'Zapisywanie...' : 'Saving...') : isPl ? 'Zapisz zmiany' : 'Save changes'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
