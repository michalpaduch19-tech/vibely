import React, { useEffect, useMemo, useState } from 'react';
import {
  AtSign,
  Bell,
  Clock,
  EyeOff,
  Film,
  Heart,
  MessageCircle,
  Moon,
  Shield,
  ShieldAlert,
  UserCheck,
  Users,
  CornerDownRight,
  ExternalLink,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useToast } from '../../context/ToastContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationCategoryPreferences,
} from '../../types/vibe';
import {
  isQuietHoursActive,
  loadLocalNotificationSettings,
  saveLocalNotificationSettings,
  type LocalNotificationSettings,
  type MentionPolicy,
} from '../../utils/notificationPrefs';
import { PushNotificationsCard } from '../settings/PushNotificationsCard';
import { Button } from '../ui/Button';
import { SegmentedControl, Switch } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

export type NotificationSettingsTab = 'categories' | 'quiet' | 'privacy';

interface NotificationSettingsModalProps {
  isOpen: boolean;
  initialTab?: NotificationSettingsTab;
  onClose: () => void;
  onLocalSettingsChange?: (settings: LocalNotificationSettings) => void;
}

const WEEKDAY_ORDER: Array<{ day: number; pl: string; en: string }> = [
  { day: 1, pl: 'Pn', en: 'Mon' },
  { day: 2, pl: 'Wt', en: 'Tue' },
  { day: 3, pl: 'Śr', en: 'Wed' },
  { day: 4, pl: 'Cz', en: 'Thu' },
  { day: 5, pl: 'Pt', en: 'Fri' },
  { day: 6, pl: 'So', en: 'Sat' },
  { day: 0, pl: 'Nd', en: 'Sun' },
];

export function NotificationSettingsModal({
  isOpen,
  initialTab = 'categories',
  onClose,
  onLocalSettingsChange,
}: NotificationSettingsModalProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const { navigateToPath } = useRouter();
  const { showToast } = useToast();
  const { profile, userSettings, saveUserSettings } = useWorkspace();
  const uid = profile?.uid || '';

  const [activeTab, setActiveTab] = useState<NotificationSettingsTab>(initialTab);
  const [savingCategory, setSavingCategory] = useState<string | null>(null);
  const [localSettings, setLocalSettings] = useState<LocalNotificationSettings>(() =>
    loadLocalNotificationSettings(uid)
  );

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setLocalSettings(loadLocalNotificationSettings(uid));
    }
  }, [initialTab, isOpen, uid]);

  const prefs: NotificationCategoryPreferences = useMemo(
    () => ({
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      ...(userSettings?.notificationPreferences || {}),
    }),
    [userSettings?.notificationPreferences]
  );

  const masterEnabled = userSettings?.pushNotifications !== false;
  const quietNow = isQuietHoursActive(localSettings.quietHours);

  const persistLocal = (next: LocalNotificationSettings) => {
    setLocalSettings(next);
    saveLocalNotificationSettings(uid, next);
    onLocalSettingsChange?.(next);
  };

  const handleToggleMaster = async (checked: boolean) => {
    setSavingCategory('master');
    try {
      await saveUserSettings({ pushNotifications: checked });
      showToast({
        variant: 'success',
        title: isPl
          ? checked
            ? 'Powiadomienia włączone'
            : 'Powiadomienia wyciszone'
          : checked
          ? 'Notifications enabled'
          : 'Notifications muted',
      });
    } catch {
      showToast({
        variant: 'error',
        title: isPl ? 'Nie udało się zapisać ustawień' : 'Could not save settings',
      });
    } finally {
      setSavingCategory(null);
    }
  };

  const handleToggleCategory = async (
    key: keyof NotificationCategoryPreferences,
    checked: boolean
  ) => {
    setSavingCategory(key);
    try {
      await saveUserSettings({
        notificationPreferences: {
          ...prefs,
          [key]: checked,
        },
      });
    } catch {
      showToast({
        variant: 'error',
        title: isPl ? 'Nie udało się zapisać kategorii' : 'Could not save category',
      });
    } finally {
      setSavingCategory(null);
    }
  };

  const toggleQuietDay = (day: number) => {
    const exists = localSettings.quietHours.days.includes(day);
    const nextDays = exists
      ? localSettings.quietHours.days.filter((d) => d !== day)
      : [...localSettings.quietHours.days, day];
    persistLocal({
      ...localSettings,
      quietHours: { ...localSettings.quietHours, days: nextDays },
    });
  };

  const mentionOptions: Array<{
    value: MentionPolicy;
    label: string;
    desc: string;
  }> = isPl
    ? [
        {
          value: 'everyone',
          label: 'Wszyscy',
          desc: 'Każdy użytkownik może Cię oznaczyć przez @nick.',
        },
        {
          value: 'followers',
          label: 'Obserwowani i znajomi',
          desc: 'Tylko osoby z Twojej sieci mogą Cię oznaczać.',
        },
        {
          value: 'nobody',
          label: 'Nikt',
          desc: 'Wyłącza powiadomienia i alerty o oznaczeniach.',
        },
      ]
    : [
        {
          value: 'everyone',
          label: 'Everyone',
          desc: 'Anyone can mention you with @handle.',
        },
        {
          value: 'followers',
          label: 'Following & mutuals',
          desc: 'Only people in your network can mention you.',
        },
        {
          value: 'nobody',
          label: 'Nobody',
          desc: 'Turns off mention notifications and alerts.',
        },
      ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPl ? 'Ustawienia powiadomień' : 'Notification settings'}
      description={
        isPl
          ? 'Zarządzaj kategoriami w aplikacji, trybem ciszy, prywatnością i powiadomieniami push.'
          : 'Manage in-app categories, quiet hours, privacy, and push notifications.'
      }
      maxWidthClass="md:max-w-2xl"
      footer={
        <div className="flex items-center justify-end w-full">
          <Button variant="secondary" onClick={onClose}>
            {isPl ? 'Gotowe' : 'Done'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <SegmentedControl<NotificationSettingsTab>
          ariaLabel={
            isPl ? 'Sekcje ustawień powiadomień' : 'Notification settings sections'
          }
          value={activeTab}
          onChange={setActiveTab}
          className="w-full justify-start"
          options={[
            {
              value: 'categories',
              label: isPl ? 'Kategorie i Push' : 'Categories & Push',
              icon: <Bell className="w-3.5 h-3.5" />,
            },
            {
              value: 'quiet',
              label: isPl ? 'Tryb ciszy' : 'Quiet hours',
              icon: <Moon className="w-3.5 h-3.5" />,
            },
            {
              value: 'privacy',
              label: isPl ? 'Prywatność' : 'Privacy',
              icon: <Shield className="w-3.5 h-3.5" />,
            },
          ]}
        />

        {activeTab === 'categories' && (
          <div className="space-y-5">
            {/* Master toggle */}
            <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4">
              <Switch
                id="notif-master-switch"
                checked={masterEnabled}
                disabled={savingCategory === 'master'}
                onChange={(val) => void handleToggleMaster(val)}
                label={
                  isPl ? 'Powiadomienia w aplikacji' : 'In-app notifications'
                }
                description={
                  isPl
                    ? 'Wyłączenie ukrywa licznik nieprzeczytanych i blokuje alerty na żywo.'
                    : 'Turning this off hides the unread counter and pauses live alerts.'
                }
              />
            </div>

            {/* Category switches persisted to Firestore */}
            <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] divide-y divide-[var(--vs-border)] overflow-hidden">
              <div className="px-4 py-3 bg-[var(--vs-surface-subtle)]/70">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--vs-ink-muted)]">
                  {isPl ? 'Kategorie aktywności (Firestore)' : 'Activity categories'}
                </h3>
              </div>

              <div className="p-4 flex items-center gap-3">
                <Heart className="w-4 h-4 text-rose-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <Switch
                    id="notif-cat-likes"
                    checked={prefs.likes}
                    disabled={!masterEnabled || savingCategory === 'likes'}
                    onChange={(v) => void handleToggleCategory('likes', v)}
                    label={isPl ? 'Polubienia i reakcje' : 'Likes & reactions'}
                    description={
                      isPl
                        ? 'Gdy ktoś polubi Twój post lub relację.'
                        : 'When someone likes your post or story.'
                    }
                  />
                </div>
              </div>

              <div className="p-4 flex items-center gap-3">
                <MessageCircle className="w-4 h-4 text-[#B8A9FF] shrink-0" />
                <div className="flex-1 min-w-0">
                  <Switch
                    id="notif-cat-comments"
                    checked={prefs.comments}
                    disabled={!masterEnabled || savingCategory === 'comments'}
                    onChange={(v) => void handleToggleCategory('comments', v)}
                    label={isPl ? 'Komentarze' : 'Comments'}
                    description={
                      isPl
                        ? 'Nowe komentarze pod Twoimi treściami.'
                        : 'New comments under your posts and reels.'
                    }
                  />
                </div>
              </div>

              <div className="p-4 flex items-center gap-3">
                <CornerDownRight className="w-4 h-4 text-[#8CC8FF] shrink-0" />
                <div className="flex-1 min-w-0">
                  <Switch
                    id="notif-cat-replies"
                    checked={prefs.replies}
                    disabled={!masterEnabled || savingCategory === 'replies'}
                    onChange={(v) => void handleToggleCategory('replies', v)}
                    label={isPl ? 'Odpowiedzi i oznaczenia' : 'Replies & mentions'}
                    description={
                      isPl
                        ? 'Odpowiedzi na Twoje komentarze i wzmianki.'
                        : 'Replies to your comments and mentions.'
                    }
                  />
                </div>
              </div>

              <div className="p-4 flex items-center gap-3">
                <UserCheck className="w-4 h-4 text-[#6EE7B7] shrink-0" />
                <div className="flex-1 min-w-0">
                  <Switch
                    id="notif-cat-follows"
                    checked={prefs.follows}
                    disabled={!masterEnabled || savingCategory === 'follows'}
                    onChange={(v) => void handleToggleCategory('follows', v)}
                    label={
                      isPl
                        ? 'Społeczność i obserwujący'
                        : 'Community & followers'
                    }
                    description={
                      isPl
                        ? 'Nowi obserwujący, prośby o obserwowanie i akceptacje.'
                        : 'New followers, follow requests, and acceptances.'
                    }
                  />
                </div>
              </div>

              <div className="p-4 flex items-center gap-3">
                <Film className="w-4 h-4 text-[#6EE7B7] shrink-0" />
                <div className="flex-1 min-w-0">
                  <Switch
                    id="notif-cat-clips"
                    checked={prefs.clipVotes}
                    disabled={!masterEnabled || savingCategory === 'clipVotes'}
                    onChange={(v) => void handleToggleCategory('clipVotes', v)}
                    label={isPl ? 'Rolki i Studio' : 'Reels & Studio'}
                    description={
                      isPl
                        ? 'Głosy, reakcje i aktywność dotycząca Twoich rolek.'
                        : 'Votes, reactions, and activity on your reels.'
                    }
                  />
                </div>
              </div>

              <div className="p-4 flex items-center gap-3">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <Switch
                    id="notif-cat-system"
                    checked={prefs.system}
                    disabled={!masterEnabled || savingCategory === 'system'}
                    onChange={(v) => void handleToggleCategory('system', v)}
                    label={isPl ? 'System i bezpieczeństwo' : 'System & security'}
                    description={
                      isPl
                        ? 'Status zgłoszeń, moderacja, konto i ankiety.'
                        : 'Report updates, moderation, account, and polls.'
                    }
                  />
                </div>
              </div>
            </div>

            {/* Real W3C Web Push card */}
            <div className="space-y-2">
              <PushNotificationsCard />
              <p className="text-[11px] text-[var(--vs-ink-muted)] px-1 leading-relaxed">
                {isPl
                  ? 'Uwaga: powiadomienia grupowe i połączenia wideo nie są jeszcze dostępne — aplikacja obsługuje czaty 1:1 oraz połączenia głosowe.'
                  : 'Note: group chats and video calls are not yet available — the app supports 1:1 chats and voice calls.'}
              </p>
            </div>
          </div>
        )}

        {activeTab === 'quiet' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4 space-y-3">
              <Switch
                id="quiet-hours-enabled"
                checked={localSettings.quietHours.enabled}
                onChange={(checked) =>
                  persistLocal({
                    ...localSettings,
                    quietHours: { ...localSettings.quietHours, enabled: checked },
                  })
                }
                label={isPl ? 'Tryb ciszy (Nie przeszkadzać)' : 'Quiet hours (Do not disturb)'}
                description={
                  isPl
                    ? 'Wycisza alerty i powiadomienia na żywo w wybranych godzinach — nic nie jest usuwane.'
                    : 'Suppresses live alert popups during chosen hours without deleting anything.'
                }
              />

              {localSettings.quietHours.enabled && (
                <div className="flex items-center gap-2 text-xs pt-1">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      quietNow ? 'bg-[#6EE7B7]' : 'bg-[var(--vs-ink-muted)]'
                    }`}
                  />
                  <span className="text-[var(--vs-ink-secondary)]">
                    {quietNow
                      ? isPl
                        ? `Aktywny teraz (do ${localSettings.quietHours.endTime})`
                        : `Active right now (until ${localSettings.quietHours.endTime})`
                      : isPl
                      ? `Zaplanowano: ${localSettings.quietHours.startTime}–${localSettings.quietHours.endTime}`
                      : `Scheduled: ${localSettings.quietHours.startTime}–${localSettings.quietHours.endTime}`}
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-4 space-y-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--vs-ink)]">
                <Clock className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                <span>{isPl ? 'Harmonogram' : 'Schedule'}</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5 text-xs text-[var(--vs-ink-secondary)]">
                  <span>{isPl ? 'Początek' : 'Start time'}</span>
                  <input
                    type="time"
                    value={localSettings.quietHours.startTime}
                    onChange={(e) =>
                      persistLocal({
                        ...localSettings,
                        quietHours: {
                          ...localSettings.quietHours,
                          startTime: e.target.value || '22:00',
                        },
                      })
                    }
                    className="w-full min-h-[42px] rounded-xl border border-[var(--vs-border)] bg-[var(--vs-bg)] px-3 text-sm text-[var(--vs-ink)] focus:outline-none focus:border-[var(--vs-accent)]"
                  />
                </label>

                <label className="space-y-1.5 text-xs text-[var(--vs-ink-secondary)]">
                  <span>{isPl ? 'Koniec' : 'End time'}</span>
                  <input
                    type="time"
                    value={localSettings.quietHours.endTime}
                    onChange={(e) =>
                      persistLocal({
                        ...localSettings,
                        quietHours: {
                          ...localSettings.quietHours,
                          endTime: e.target.value || '07:00',
                        },
                      })
                    }
                    className="w-full min-h-[42px] rounded-xl border border-[var(--vs-border)] bg-[var(--vs-bg)] px-3 text-sm text-[var(--vs-ink)] focus:outline-none focus:border-[var(--vs-accent)]"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <span className="text-xs text-[var(--vs-ink-secondary)]">
                  {isPl ? 'Dni tygodnia' : 'Days of week'}
                </span>
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEKDAY_ORDER.map(({ day, pl, en }) => {
                    const active = localSettings.quietHours.days.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleQuietDay(day)}
                        className={`min-h-[38px] rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--vs-accent)] text-white border-[var(--vs-accent)]'
                            : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
                        }`}
                      >
                        {isPl ? pl : en}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] divide-y divide-[var(--vs-border)] overflow-hidden">
              <div className="px-4 py-3 bg-[var(--vs-surface-subtle)]/70">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--vs-ink-muted)]">
                  {isPl ? 'Wyjątki (przepuszczaj w trybie ciszy)' : 'Exceptions'}
                </h3>
              </div>

              <div className="p-4">
                <Switch
                  id="quiet-allow-system"
                  checked={localSettings.quietHours.allowSystem}
                  onChange={(v) =>
                    persistLocal({
                      ...localSettings,
                      quietHours: { ...localSettings.quietHours, allowSystem: v },
                    })
                  }
                  label={isPl ? 'System i bezpieczeństwo' : 'System & security'}
                  description={
                    isPl
                      ? 'Alerty o koncie i zgłoszeniach moderacyjnych.'
                      : 'Account and moderation security alerts.'
                  }
                />
              </div>

              <div className="p-4">
                <Switch
                  id="quiet-allow-messages"
                  checked={localSettings.quietHours.allowMessages}
                  onChange={(v) =>
                    persistLocal({
                      ...localSettings,
                      quietHours: { ...localSettings.quietHours, allowMessages: v },
                    })
                  }
                  label={isPl ? 'Wiadomości prywatne' : 'Direct messages'}
                  description={
                    isPl
                      ? 'Pokazuj alerty o nowych wiadomościach 1:1.'
                      : 'Still show alerts for new 1:1 direct messages.'
                  }
                />
              </div>

              <div className="p-4">
                <Switch
                  id="quiet-allow-follows"
                  checked={localSettings.quietHours.allowFollows}
                  onChange={(v) =>
                    persistLocal({
                      ...localSettings,
                      quietHours: { ...localSettings.quietHours, allowFollows: v },
                    })
                  }
                  label={isPl ? 'Nowi obserwujący' : 'New followers'}
                  description={
                    isPl
                      ? 'Pokazuj alerty o obserwujących i prośbach.'
                      : 'Still show follower and request alerts.'
                  }
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'privacy' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4">
              <div className="flex items-start gap-3">
                <EyeOff className="w-4 h-4 text-[var(--vs-accent-ink)] shrink-0 mt-1" />
                <div className="flex-1 min-w-0">
                  <Switch
                    id="notif-hide-preview"
                    checked={localSettings.hideLockScreenPreview}
                    onChange={(v) =>
                      persistLocal({
                        ...localSettings,
                        hideLockScreenPreview: v,
                      })
                    }
                    label={
                      isPl
                        ? 'Ukryj treść na podglądzie'
                        : 'Hide notification preview'
                    }
                    description={
                      isPl
                        ? 'Maskuje nazwę nadawcy i fragment wiadomości/komentarza w powiadomieniach na żywo i przeglądarkowych.'
                        : 'Masks sender name and snippet text in live toast and browser alerts.'
                    }
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--vs-ink)]">
                <AtSign className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                <span>
                  {isPl ? 'Kto może Cię oznaczać' : 'Who can mention you'}
                </span>
              </div>

              <div className="space-y-2">
                {mentionOptions.map((opt) => {
                  const selected = localSettings.mentionPolicy === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        persistLocal({ ...localSettings, mentionPolicy: opt.value })
                      }
                      className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                        selected
                          ? 'border-[var(--vs-accent)] bg-[var(--vs-accent-soft)]/50'
                          : 'border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/50 hover:border-[var(--vs-border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-[var(--vs-ink)]">
                          {opt.label}
                        </span>
                        <span
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                            selected
                              ? 'border-[var(--vs-accent)]'
                              : 'border-[var(--vs-border-strong)]'
                          }`}
                        >
                          {selected && (
                            <span className="w-2 h-2 rounded-full bg-[var(--vs-accent)]" />
                          )}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <Users className="w-4 h-4 text-[var(--vs-ink-secondary)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--vs-ink)]">
                    {isPl
                      ? 'Zablokowani i wyciszeni użytkownicy'
                      : 'Blocked & muted accounts'}
                  </p>
                  <p className="text-xs text-[var(--vs-ink-muted)]">
                    {isPl
                      ? 'Powiadomienia od zablokowanych osób są automatycznie ukrywane.'
                      : 'Notifications from blocked accounts are automatically hidden.'}
                  </p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                rightIcon={<ExternalLink className="w-3.5 h-3.5" />}
                onClick={() => {
                  onClose();
                  navigateToPath('/safety');
                }}
              >
                {isPl ? 'Zarządzaj' : 'Manage'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
