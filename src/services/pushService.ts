import type { User } from 'firebase/auth';
import { auth } from './firebase/client';

export type PushCategoryKey =
  | 'dm'
  | 'follow'
  | 'like'
  | 'comment'
  | 'reply'
  | 'mention'
  | 'friend_request'
  | 'clipVotes'
  | 'system';

export type ExtendedPushPreferences = Record<PushCategoryKey, boolean>;

export const DEFAULT_EXTENDED_PUSH_PREFS: ExtendedPushPreferences = {
  dm: true,
  follow: true,
  like: true,
  comment: true,
  reply: true,
  mention: true,
  friend_request: true,
  clipVotes: true,
  system: true,
};

const PUSH_PREFS_STORAGE_KEY = 'vibely-push-prefs-v1';
const PUSH_SW_URL = '/firebase-messaging-sw.js';
const PUSH_SW_SCOPE = '/firebase-cloud-messaging-push-scope';

export interface PushPlatformInfo {
  platform: 'android' | 'ios' | 'desktop' | 'unknown';
  isIos: boolean;
  isAndroid: boolean;
  isStandalonePwa: boolean;
  needsIosHomeScreenInstall: boolean;
  supportsPushApi: boolean;
  supportsNotificationsApi: boolean;
  supportsServiceWorker: boolean;
  permission: NotificationPermission | 'unsupported';
}

export interface PushServerStatus {
  webPushConfigured: boolean;
  publicKey: string | null;
  missingEnvVars: string[];
  fcmServerConfigured: boolean;
  categories: string[];
  iosRequirementNote?: string;
}

export interface PushAccountStatus {
  subscribed: boolean;
  deviceCount: number;
  preferences: ExtendedPushPreferences;
  platforms: string[];
}

export function detectPushPlatform(): PushPlatformInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      platform: 'unknown',
      isIos: false,
      isAndroid: false,
      isStandalonePwa: false,
      needsIosHomeScreenInstall: false,
      supportsPushApi: false,
      supportsNotificationsApi: false,
      supportsServiceWorker: false,
      permission: 'unsupported',
    };
  }

  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isStandalonePwa =
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone) ||
    window.matchMedia('(display-mode: standalone)').matches;

  const supportsNotificationsApi = 'Notification' in window;
  const supportsServiceWorker = 'serviceWorker' in navigator;
  const supportsPushApi = 'PushManager' in window;

  const needsIosHomeScreenInstall = isIos && !isStandalonePwa;

  return {
    platform: isAndroid ? 'android' : isIos ? 'ios' : 'desktop',
    isIos,
    isAndroid,
    isStandalonePwa,
    needsIosHomeScreenInstall,
    supportsPushApi,
    supportsNotificationsApi,
    supportsServiceWorker,
    permission: supportsNotificationsApi ? window.Notification.permission : 'unsupported',
  };
}

export function loadLocalPushPreferences(): ExtendedPushPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_EXTENDED_PUSH_PREFS };
  try {
    const raw = window.localStorage.getItem(PUSH_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_EXTENDED_PUSH_PREFS };
    const parsed = JSON.parse(raw) as Partial<ExtendedPushPreferences>;
    return {
      ...DEFAULT_EXTENDED_PUSH_PREFS,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
    };
  } catch {
    return { ...DEFAULT_EXTENDED_PUSH_PREFS };
  }
}

export function saveLocalPushPreferences(prefs: ExtendedPushPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PUSH_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function getBearerHeaders(user?: User | null): Promise<Record<string, string>> {
  const activeUser = user ?? auth?.currentUser ?? null;
  if (!activeUser) return {};
  const token = await activeUser.getIdToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

let cachedServerStatus: { value: PushServerStatus; fetchedAt: number } | null = null;

export async function fetchPushServerStatus(forceRefresh = false): Promise<PushServerStatus> {
  if (
    !forceRefresh &&
    cachedServerStatus &&
    Date.now() - cachedServerStatus.fetchedAt < 60_000
  ) {
    return cachedServerStatus.value;
  }

  const clientPublicKey =
    (import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY as string | undefined)?.trim() || null;

  try {
    const res = await fetch('/api/push/status');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as PushServerStatus;
    cachedServerStatus = { value: data, fetchedAt: Date.now() };
    return data;
  } catch {
    return {
      webPushConfigured: Boolean(clientPublicKey),
      publicKey: clientPublicKey,
      missingEnvVars: clientPublicKey ? [] : ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY'],
      fcmServerConfigured: false,
      categories: Object.keys(DEFAULT_EXTENDED_PUSH_PREFS),
    };
  }
}

export async function fetchMyPushStatus(user?: User | null): Promise<PushAccountStatus | null> {
  try {
    const headers = await getBearerHeaders(user);
    if (!headers.Authorization) return null;
    const res = await fetch('/api/push/me', { headers });
    if (!res.ok) return null;
    const data = (await res.json()) as PushAccountStatus;
    if (data?.preferences) {
      saveLocalPushPreferences({
        ...DEFAULT_EXTENDED_PUSH_PREFS,
        ...data.preferences,
      });
    }
    return data;
  } catch {
    return null;
  }
}

export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  const registration = await navigator.serviceWorker.register(PUSH_SW_URL, {
    scope: PUSH_SW_SCOPE,
  });
  return registration;
}

export async function subscribeDeviceToWebPush(params: {
  user?: User | null;
  preferences?: ExtendedPushPreferences;
}): Promise<{
  ok: boolean;
  error?: string;
  deviceCount?: number;
  subscriptionEndpoint?: string;
}> {
  const platform = detectPushPlatform();
  if (platform.needsIosHomeScreenInstall) {
    return { ok: false, error: 'IOS_NEEDS_PWA_INSTALL' };
  }
  if (!platform.supportsNotificationsApi || !platform.supportsServiceWorker || !platform.supportsPushApi) {
    return { ok: false, error: 'UNSUPPORTED' };
  }

  const serverStatus = await fetchPushServerStatus(true);
  const publicKey =
    serverStatus.publicKey ||
    (import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY as string | undefined)?.trim() ||
    '';

  if (!serverStatus.webPushConfigured || !publicKey) {
    return { ok: false, error: 'VAPID_NOT_CONFIGURED' };
  }

  let permission = window.Notification.permission;
  if (permission === 'default') {
    permission = await window.Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return { ok: false, error: permission === 'denied' ? 'PERMISSION_DENIED' : 'PERMISSION_DISMISSED' };
  }

  try {
    const registration = await registerPushServiceWorker();
    if (!registration) {
      return { ok: false, error: 'SW_REGISTRATION_FAILED' };
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }

    const prefs = params.preferences ?? loadLocalPushPreferences();
    const headers = await getBearerHeaders(params.user);
    if (!headers.Authorization) {
      return { ok: false, error: 'UNAUTHORIZED' };
    }

    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        platform: platform.platform,
        preferences: prefs,
      }),
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      return { ok: false, error: errData.error || errData.message || `HTTP_${res.status}` };
    }

    const data = (await res.json()) as { ok: boolean; deviceCount?: number };
    saveLocalPushPreferences(prefs);
    return {
      ok: true,
      deviceCount: data.deviceCount ?? 1,
      subscriptionEndpoint: subscription.endpoint,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'SUBSCRIBE_FAILED',
    };
  }
}

export async function unsubscribeDeviceFromWebPush(user?: User | null): Promise<boolean> {
  try {
    let endpoint = '';
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration(PUSH_SW_SCOPE);
      const existing = await registration?.pushManager.getSubscription();
      if (existing) {
        endpoint = existing.endpoint;
        await existing.unsubscribe().catch(() => {});
      }
    }

    const headers = await getBearerHeaders(user);
    if (headers.Authorization) {
      await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({ endpoint }),
      });
    }
    return true;
  } catch {
    return false;
  }
}

export async function syncPushPreferencesToServer(
  preferences: ExtendedPushPreferences,
  user?: User | null
): Promise<boolean> {
  saveLocalPushPreferences(preferences);
  try {
    const headers = await getBearerHeaders(user);
    if (!headers.Authorization) return false;
    const res = await fetch('/api/push/preferences', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify({ preferences }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendTestWebPush(params?: {
  title?: string;
  body?: string;
  user?: User | null;
}): Promise<{ ok: boolean; delivered?: number; error?: string; message?: string }> {
  try {
    const headers = await getBearerHeaders(params?.user);
    if (!headers.Authorization) {
      return { ok: false, error: 'UNAUTHORIZED' };
    }
    const res = await fetch('/api/push/test', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify({
        title: params?.title || 'Vibely',
        body:
          params?.body ||
          'Powiadomienia PUSH działają na tym urządzeniu! Kliknij, aby otworzyć Powiadomienia.',
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      delivered?: number;
      error?: string;
      message?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.error, message: data.message };
    }
    return { ok: true, delivered: data.delivered ?? 0 };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'NETWORK_ERROR',
    };
  }
}

export async function dispatchPushEvent(params: {
  recipientId: string;
  category: PushCategoryKey;
  title: string;
  body?: string;
  url: string;
  icon?: string;
  image?: string;
  conversationId?: string;
  entityId?: string;
  notificationId?: string;
}): Promise<void> {
  try {
    const activeUser = auth?.currentUser;
    if (!activeUser || !params.recipientId) return;
    if (params.recipientId === activeUser.uid && params.category !== 'system') return;

    const token = await activeUser.getIdToken();
    if (!token) return;

    await fetch('/api/push/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });
  } catch {
    // Non-blocking: in-app notification already persisted in Firestore
  }
}

export function subscribeServiceWorkerPushMessages(callbacks: {
  onPushReceived?: (payload: {
    title: string;
    body: string;
    icon?: string;
    data?: Record<string, string>;
  }) => void;
  onNavigate?: (url: string) => void;
  onSubscriptionChanged?: () => void;
}): () => void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return () => {};
  }

  const handler = (event: MessageEvent) => {
    const msg = event.data as
      | { type?: string; payload?: Record<string, unknown>; url?: string }
      | undefined;
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'VIBELY_PUSH_RECEIVED' && msg.payload) {
      callbacks.onPushReceived?.({
        title: typeof msg.payload.title === 'string' ? msg.payload.title : 'Vibely',
        body: typeof msg.payload.body === 'string' ? msg.payload.body : '',
        icon: typeof msg.payload.icon === 'string' ? msg.payload.icon : undefined,
        data: (msg.payload.data as Record<string, string> | undefined) ?? undefined,
      });
    } else if (msg.type === 'VIBELY_NOTIFICATION_NAVIGATE' && typeof msg.url === 'string') {
      callbacks.onNavigate?.(msg.url);
    } else if (msg.type === 'VIBELY_PUSH_SUBSCRIPTION_CHANGED') {
      callbacks.onSubscriptionChanged?.();
    }
  };

  navigator.serviceWorker.addEventListener('message', handler);
  return () => {
    navigator.serviceWorker.removeEventListener('message', handler);
  };
}
