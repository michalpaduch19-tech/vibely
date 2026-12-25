import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Send,
  Smartphone,
  AlertTriangle,
  Share,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  DEFAULT_EXTENDED_PUSH_PREFS,
  detectPushPlatform,
  fetchMyPushStatus,
  fetchPushServerStatus,
  loadLocalPushPreferences,
  sendTestWebPush,
  subscribeDeviceToWebPush,
  syncPushPreferencesToServer,
  unsubscribeDeviceFromWebPush,
  type ExtendedPushPreferences,
  type PushCategoryKey,
  type PushServerStatus,
} from '../../services/pushService';
import { Button } from '../ui/Button';
import { Switch } from '../ui/FormControls';

interface CategoryItem {
  key: PushCategoryKey;
  labelPl: string;
  descPl: string;
  labelEn: string;
  descEn: string;
}

const PUSH_CATEGORIES: CategoryItem[] = [
  {
    key: 'dm',
    labelPl: 'Nowa wiadomość prywatna',
    descPl: 'Powiadomienia o wiadomościach od znajomych w czacie.',
    labelEn: 'New private message',
    descEn: 'Alerts when someone sends you a direct message.',
  },
  {
    key: 'follow',
    labelPl: 'Nowy obserwujący',
    descPl: 'Gdy ktoś zacznie Cię obserwować lub zaakceptuje prośbę.',
    labelEn: 'New follower',
    descEn: 'When someone starts following you or accepts your request.',
  },
  {
    key: 'like',
    labelPl: 'Polubienie posta',
    descPl: 'Gdy ktoś polubi Twój post lub VibeMoment.',
    labelEn: 'Post like',
    descEn: 'When someone likes your post or VibeMoment.',
  },
  {
    key: 'comment',
    labelPl: 'Nowy komentarz',
    descPl: 'Gdy ktoś skomentuje Twój post lub klip.',
    labelEn: 'New comment',
    descEn: 'When someone comments on your post or clip.',
  },
  {
    key: 'reply',
    labelPl: 'Odpowiedź na komentarz',
    descPl: 'Gdy ktoś odpowie bezpośrednio na Twój komentarz.',
    labelEn: 'Comment reply',
    descEn: 'When someone replies directly to your comment.',
  },
  {
    key: 'mention',
    labelPl: 'Oznaczenie użytkownika',
    descPl: 'Gdy ktoś oznaczy Twój profil za pomocą @nick.',
    labelEn: 'Mentions',
    descEn: 'When someone mentions your profile with @handle.',
  },
  {
    key: 'friend_request',
    labelPl: 'Zaproszenie do znajomych',
    descPl: 'Prośby o obserwowanie na prywatnym profilu i zaproszenia.',
    labelEn: 'Friend & follow requests',
    descEn: 'Incoming follow requests for your private account.',
  },
  {
    key: 'system',
    labelPl: 'Ważne informacje dotyczące aplikacji',
    descPl: 'Alerty bezpieczeństwa, status konta i ważne komunikaty Vibely.',
    labelEn: 'Important app updates',
    descEn: 'Security alerts, account notices, and important Vibely updates.',
  },
];

export function PushNotificationsCard() {
  const { language } = useLanguage();
  const { showToast } = useToast();
  const { firebaseUser } = useWorkspace();
  const isPl = language === 'pl';

  const [platform] = useState(() => detectPushPlatform());
  const [serverStatus, setServerStatus] = useState<PushServerStatus | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [deviceCount, setDeviceCount] = useState(0);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(
    platform.permission
  );
  const [prefs, setPrefs] = useState<ExtendedPushPreferences>(() => loadLocalPushPreferences());
  const [busyEnable, setBusyEnable] = useState(false);
  const [busyTest, setBusyTest] = useState(false);

  const refreshStatus = useCallback(async () => {
    const srv = await fetchPushServerStatus(true);
    setServerStatus(srv);
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermission(window.Notification.permission);
    }
    if (firebaseUser) {
      const acct = await fetchMyPushStatus(firebaseUser);
      if (acct) {
        setSubscribed(acct.subscribed);
        setDeviceCount(acct.deviceCount);
        setPrefs({ ...DEFAULT_EXTENDED_PUSH_PREFS, ...acct.preferences });
      }
    }
  }, [firebaseUser]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const handleEnablePush = async () => {
    setBusyEnable(true);
    try {
      const result = await subscribeDeviceToWebPush({
        user: firebaseUser,
        preferences: prefs,
      });
      if (typeof window !== 'undefined' && 'Notification' in window) {
        setPermission(window.Notification.permission);
      }
      if (!result.ok) {
        const msg =
          result.error === 'IOS_NEEDS_PWA_INSTALL'
            ? isPl
              ? 'Na iOS 16.4+ najpierw dodaj Vibely do ekranu początkowego (Udostępnij → Dodaj do ekranu początkowego).'
              : 'On iOS 16.4+, first add Vibely to your Home Screen (Share → Add to Home Screen).'
            : result.error === 'VAPID_NOT_CONFIGURED'
            ? isPl
              ? 'Serwer wymaga zmiennych VAPID_PUBLIC_KEY oraz VAPID_PRIVATE_KEY.'
              : 'Server requires VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY env vars.'
            : result.error === 'PERMISSION_DENIED'
            ? isPl
              ? 'Powiadomienia zostały zablokowane w ustawieniach przeglądarki lub telefonu.'
              : 'Notifications are blocked in your browser or device settings.'
            : result.error || (isPl ? 'Nie udało się włączyć powiadomień PUSH.' : 'Could not enable push notifications.');
        showToast({
          variant: result.error === 'IOS_NEEDS_PWA_INSTALL' ? 'info' : 'error',
          title: isPl ? 'Powiadomienia PUSH' : 'Push Notifications',
          description: msg,
        });
        return;
      }

      setSubscribed(true);
      setDeviceCount(result.deviceCount ?? 1);
      showToast({
        variant: 'success',
        title: isPl ? 'Powiadomienia PUSH włączone' : 'Push notifications enabled',
        description: isPl
          ? 'Będziesz otrzymywać alerty w tle i na ekranie blokady.'
          : 'You will receive alerts in the background and on your lock screen.',
      });
    } finally {
      setBusyEnable(false);
    }
  };

  const handleDisablePush = async () => {
    setBusyEnable(true);
    try {
      await unsubscribeDeviceFromWebPush(firebaseUser);
      setSubscribed(false);
      setDeviceCount((prev) => Math.max(0, prev - 1));
      showToast({
        variant: 'info',
        title: isPl ? 'Powiadomienia PUSH wyłączone na tym urządzeniu' : 'Push disabled on this device',
      });
    } finally {
      setBusyEnable(false);
    }
  };

  const handleSendTest = async () => {
    setBusyTest(true);
    try {
      const res = await sendTestWebPush({
        user: firebaseUser,
        title: 'Vibely',
        body: isPl
          ? 'Nowe powiadomienie testowe — kliknij, aby przejść do Powiadomień!'
          : 'Test push notification — tap to open Notifications!',
      });
      if (!res.ok) {
        showToast({
          variant: 'error',
          title: isPl ? 'Nie wysłano testu' : 'Test push failed',
          description:
            res.message ||
            (isPl
              ? 'Sprawdź, czy powiadomienia są włączone i klucze VAPID skonfigurowane.'
              : 'Make sure push is enabled and VAPID keys are configured.'),
        });
        return;
      }
      showToast({
        variant: 'success',
        title: isPl ? 'Wysłano powiadomienie testowe' : 'Test push sent',
        description: isPl
          ? `Dostarczono do urządzeń: ${res.delivered ?? 1}.`
          : `Delivered to ${res.delivered ?? 1} device(s).`,
      });
    } finally {
      setBusyTest(false);
    }
  };

  const handleCategoryToggle = async (key: PushCategoryKey, checked: boolean) => {
    const next = { ...prefs, [key]: checked };
    setPrefs(next);
    const ok = await syncPushPreferencesToServer(next, firebaseUser);
    if (ok) {
      showToast({
        variant: 'success',
        title: isPl ? 'Zapisano ustawienie powiadomień PUSH' : 'Push preference updated',
      });
    } else if (!firebaseUser) {
      showToast({
        variant: 'info',
        title: isPl
          ? 'Zapisano lokalnie na tym urządzeniu'
          : 'Saved locally on this device',
      });
    } else {
      showToast({
        variant: 'error',
        title: isPl
          ? 'Nie udało się zapisać ustawienia na serwerze'
          : 'Failed to sync push preference to server',
        description: isPl
          ? 'Zmiana została zapisana lokalnie. Sprawdź połączenie i spróbuj ponownie.'
          : 'Saved locally on this device. Check your connection and try again.',
      });
    }
  };

  const isActive = subscribed && permission === 'granted';
  const serverReady = Boolean(serverStatus?.webPushConfigured);

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-[var(--vs-ink)] flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                {isPl ? 'Powiadomienia PUSH (Android & iOS)' : 'Push Notifications (Android & iOS)'}
              </p>
              {isActive ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25">
                  <CheckCircle2 className="w-3 h-3" />
                  {isPl ? `Aktywne (${deviceCount})` : `Active (${deviceCount})`}
                </span>
              ) : permission === 'denied' ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/25">
                  <BellOff className="w-3 h-3" />
                  {isPl ? 'Zablokowane' : 'Blocked'}
                </span>
              ) : !serverReady && serverStatus !== null ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">
                  <AlertTriangle className="w-3 h-3" />
                  {isPl ? 'Wymaga kluczy VAPID' : 'VAPID keys required'}
                </span>
              ) : null}
            </div>

            <p className="text-xs text-[var(--vs-ink-muted)] leading-relaxed">
              {platform.needsIosHomeScreenInstall
                ? isPl
                  ? 'Na iPhonie/iPadzie (iOS 16.4+) powiadomienia na ekranie blokady działają po zainstalowaniu Vibely na ekranie głównym.'
                  : 'On iPhone/iPad (iOS 16.4+), lock-screen notifications require installing Vibely to your Home Screen.'
                : !serverReady && serverStatus !== null
                ? isPl
                  ? 'System PUSH (Service Worker + backend /api/push) jest gotowy. Aby wysyłać realne alerty na ekran blokady, ustaw zmienne VAPID_PUBLIC_KEY i VAPID_PRIVATE_KEY na serwerze.'
                  : 'Push infrastructure (Service Worker + /api/push backend) is ready. Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY on the server to enable live lock-screen delivery.'
                : isActive
                ? isPl
                  ? 'Otrzymujesz natychmiastowe powiadomienia na ekranie blokady i w tle — również po ponownym uruchomieniu telefonu.'
                  : 'You receive real-time lock-screen and background alerts, even after restarting your device.'
                : isPl
                ? 'Włącz powiadomienia w stylu Instagrama, aby nie przegapić wiadomości, obserwujących i reakcji nawet przy zamkniętej aplikacji.'
                : 'Enable Instagram-style push alerts for messages, followers, and reactions even when Vibely is closed.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isActive ? (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Send className="w-3.5 h-3.5" />}
                  isLoading={busyTest}
                  onClick={() => void handleSendTest()}
                >
                  {isPl ? 'Testuj PUSH' : 'Send test'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<BellOff className="w-3.5 h-3.5" />}
                  isLoading={busyEnable}
                  onClick={() => void handleDisablePush()}
                >
                  {isPl ? 'Wyłącz' : 'Disable'}
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                variant="primary"
                leftIcon={<Bell className="w-3.5 h-3.5" />}
                isLoading={busyEnable}
                disabled={permission === 'denied'}
                onClick={() => void handleEnablePush()}
              >
                {isPl ? 'Włącz PUSH' : 'Enable push'}
              </Button>
            )}
          </div>
        </div>

        {platform.needsIosHomeScreenInstall && (
          <div className="p-2.5 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)] flex items-center gap-2.5 text-xs text-[var(--vs-ink-secondary)]">
            <Share className="w-4 h-4 text-[var(--vs-accent-ink)] shrink-0" />
            <span>
              {isPl
                ? 'Safari → przycisk Udostępnij → „Dodaj do ekranu początkowego” → uruchom Vibely z ikony i włącz PUSH.'
                : 'Safari → Share button → “Add to Home Screen” → launch Vibely from the icon and enable push.'}
            </span>
          </div>
        )}
      </div>

      {/* All 8 Instagram-style PUSH Notification Category Toggles */}
      <div className="space-y-2.5 pt-1">
        <div className="px-0.5">
          <h4 className="text-xs font-bold text-[var(--vs-ink-secondary)]">
            {isPl ? 'Kategorie powiadomień PUSH (ekran blokady i centrum)' : 'Push notification categories'}
          </h4>
          <p className="text-[11px] text-[var(--vs-ink-muted)] mt-0.5">
            {isPl
              ? 'Zmiany zapisują się natychmiast i obowiązują na wszystkich Twoich urządzeniach.'
              : 'Changes sync immediately across all your subscribed devices.'}
          </p>
        </div>

        <div className="space-y-2">
          {PUSH_CATEGORIES.map((item) => (
            <Switch
              key={item.key}
              id={`push-cat-${item.key}`}
              checked={prefs[item.key]}
              onChange={(checked) => void handleCategoryToggle(item.key, checked)}
              label={isPl ? item.labelPl : item.labelEn}
              description={isPl ? item.descPl : item.descEn}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
