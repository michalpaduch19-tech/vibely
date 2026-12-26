import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import type { Request, Response } from 'express';
import { Router } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import * as webpush from 'web-push';
import { getFirestoreDoc, type FirestoreConfig } from './firestoreRest.ts';

const BOOTSTRAP_ADMIN_EMAIL = 'michalpaduch19@gmail.com';
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const SUBSCRIPTIONS_FILE = path.resolve(process.cwd(), '.data', 'push-subscriptions.json');

export type PushCategory =
  | 'dm'
  | 'follow'
  | 'like'
  | 'comment'
  | 'reply'
  | 'mention'
  | 'friend_request'
  | 'clipVotes'
  | 'system';

export type PushCategoryPrefs = Record<PushCategory, boolean>;

export const DEFAULT_PUSH_CATEGORY_PREFS: PushCategoryPrefs = {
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

const VALID_CATEGORIES = new Set<PushCategory>(
  Object.keys(DEFAULT_PUSH_CATEGORY_PREFS) as PushCategory[]
);

interface StoredPushSubscription {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

interface StoredDeviceRecord {
  id: string;
  uid: string;
  subscription: StoredPushSubscription;
  platform: 'android' | 'ios' | 'desktop' | 'unknown';
  userAgent: string;
  preferences: PushCategoryPrefs;
  createdAt: string;
  updatedAt: string;
}

interface PushStoreShape {
  devices: Record<string, StoredDeviceRecord>;
  userPrefs: Record<string, PushCategoryPrefs>;
}

function hashEndpoint(endpoint: string): string {
  return crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 24);
}

function ensureStoreDir(): void {
  const dir = path.dirname(SUBSCRIPTIONS_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function loadStore(): PushStoreShape {
  try {
    if (!fs.existsSync(SUBSCRIPTIONS_FILE)) {
      return { devices: {}, userPrefs: {} };
    }
    const raw = fs.readFileSync(SUBSCRIPTIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PushStoreShape>;
    return {
      devices: parsed.devices && typeof parsed.devices === 'object' ? parsed.devices : {},
      userPrefs: parsed.userPrefs && typeof parsed.userPrefs === 'object' ? parsed.userPrefs : {},
    };
  } catch {
    return { devices: {}, userPrefs: {} };
  }
}

function saveStore(store: PushStoreShape): void {
  try {
    ensureStoreDir();
    const tmp = `${SUBSCRIPTIONS_FILE}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmp, SUBSCRIPTIONS_FILE);
  } catch (err) {
    console.error('[Vibely Push] Failed to persist subscriptions:', err);
  }
}

function normalizePrefs(raw: unknown, fallback: PushCategoryPrefs = DEFAULT_PUSH_CATEGORY_PREFS): PushCategoryPrefs {
  const out: PushCategoryPrefs = { ...fallback };
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const key of VALID_CATEGORIES) {
    if (typeof obj[key] === 'boolean') {
      out[key] = obj[key] as boolean;
    }
  }
  return out;
}

function isValidSubscription(raw: unknown): raw is StoredPushSubscription {
  if (!raw || typeof raw !== 'object') return false;
  const sub = raw as Record<string, unknown>;
  if (typeof sub.endpoint !== 'string' || !sub.endpoint.startsWith('https://')) return false;
  if (sub.endpoint.length > 2048) return false;
  if (!sub.keys || typeof sub.keys !== 'object') return false;
  const keys = sub.keys as Record<string, unknown>;
  if (typeof keys.p256dh !== 'string' || keys.p256dh.length < 16 || keys.p256dh.length > 512) {
    return false;
  }
  if (typeof keys.auth !== 'string' || keys.auth.length < 8 || keys.auth.length > 256) {
    return false;
  }
  return true;
}

function sanitizeSafeUrl(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '/activity?tab=notifications';
  const trimmed = raw.trim().slice(0, 320);
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return '/activity?tab=notifications';
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) return undefined;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return undefined;
  }
  return undefined;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length >= 20 ? token : null;
}

function getVapidConfig(): {
  configured: boolean;
  publicKey: string;
  privateKey: string;
  subject: string;
  missingEnvVars: string[];
} {
  const publicKey = (
    process.env.VAPID_PUBLIC_KEY ||
    process.env.VITE_WEB_PUSH_PUBLIC_KEY ||
    ''
  ).trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:michalpaduch19@gmail.com').trim();
  const missingEnvVars: string[] = [];
  if (!publicKey) missingEnvVars.push('VAPID_PUBLIC_KEY');
  if (!privateKey) missingEnvVars.push('VAPID_PRIVATE_KEY');
  const configured = Boolean(publicKey && privateKey);
  return { configured, publicKey, privateKey, subject, missingEnvVars };
}

function isFcmServerConfigured(): boolean {
  return Boolean(
    (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim() ||
      (process.env.GOOGLE_APPLICATION_CREDENTIALS || '').trim()
  );
}

function mapNotificationTypeToCategory(rawType: unknown): PushCategory {
  switch (rawType) {
    case 'dm':
    case 'message':
      return 'dm';
    case 'follow':
    case 'follow_accepted':
      return 'follow';
    case 'follow_request':
    case 'friend_request':
      return 'friend_request';
    case 'like':
      return 'like';
    case 'comment':
      return 'comment';
    case 'reply':
    case 'comment_reply':
      return 'reply';
    case 'mention':
      return 'mention';
    case 'clip_vote':
    case 'clipVotes':
      return 'clipVotes';
    case 'system':
    default:
      return 'system';
  }
}

// Per-caller send rate limit (prevents spam abuse)
const sendRateMap = new Map<string, number[]>();
const SEND_WINDOW_MS = 60_000;
const SEND_MAX_PER_WINDOW = 45;

function allowPushSend(uid: string): boolean {
  const now = Date.now();
  const list = (sendRateMap.get(uid) || []).filter((ts) => now - ts < SEND_WINDOW_MS);
  if (list.length >= SEND_MAX_PER_WINDOW) {
    sendRateMap.set(uid, list);
    return false;
  }
  list.push(now);
  sendRateMap.set(uid, list);
  return true;
}

export function createPushRouter(config: FirestoreConfig): Router {
  const router = Router();
  const isFirebaseConfigured = Boolean(config.projectId?.trim());
  const adminApp = isFirebaseConfigured
    ? getApps().length > 0
      ? getApp()
      : initializeApp({ projectId: config.projectId })
    : null;
  const adminAuth = adminApp ? getAuth(adminApp) : null;

  let store = loadStore();

  function applyVapidDetails(): boolean {
    const vapid = getVapidConfig();
    if (!vapid.configured) return false;
    try {
      webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
      return true;
    } catch (err) {
      console.error('[Vibely Push] Invalid VAPID configuration:', err);
      return false;
    }
  }

  async function requireAuthUser(req: Request): Promise<{
    uid: string;
    email: string;
    emailVerified: boolean;
    idToken: string;
  } | null> {
    if (!adminAuth) return null;
    const idToken = extractBearerToken(req);
    if (!idToken) return null;
    try {
      const decoded = await adminAuth.verifyIdToken(idToken);
      if (!decoded.uid) return null;
      return {
        uid: decoded.uid,
        email: (decoded.email || '').trim().toLowerCase(),
        emailVerified: Boolean(decoded.email_verified),
        idToken,
      };
    } catch {
      return null;
    }
  }

  async function isUserModerator(
    uid: string,
    email: string,
    emailVerified: boolean,
    idToken: string
  ): Promise<boolean> {
    if (emailVerified && email === BOOTSTRAP_ADMIN_EMAIL) return true;
    const [adminDoc, modDoc] = await Promise.all([
      getFirestoreDoc(config, idToken, 'admins', uid).catch(() => null),
      getFirestoreDoc(config, idToken, 'moderators', uid).catch(() => null),
    ]);
    return Boolean(adminDoc || modDoc);
  }

  async function dispatchWebPushToUser(params: {
    recipientId: string;
    category: PushCategory;
    title: string;
    body: string;
    url: string;
    icon?: string;
    image?: string;
    tag?: string;
    notificationId?: string;
    actorId?: string;
    conversationId?: string;
    entityId?: string;
  }): Promise<{ delivered: number; failed: number; skippedByPrefs: boolean; pruned: number }> {
    const userPrefs = store.userPrefs[params.recipientId] || DEFAULT_PUSH_CATEGORY_PREFS;
    const devices = Object.values(store.devices).filter((d) => d.uid === params.recipientId);

    if (devices.length === 0) {
      return { delivered: 0, failed: 0, skippedByPrefs: false, pruned: 0 };
    }

    if (!userPrefs[params.category]) {
      return { delivered: 0, failed: 0, skippedByPrefs: true, pruned: 0 };
    }

    if (!applyVapidDetails()) {
      return { delivered: 0, failed: 0, skippedByPrefs: false, pruned: 0 };
    }

    const payloadJson = JSON.stringify({
      title: params.title || 'Vibely',
      body: params.body || '',
      icon: params.icon || '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      image: params.image,
      tag: params.tag || `vibely-${params.category}`,
      timestamp: Date.now(),
      data: {
        url: params.url,
        category: params.category,
        type: params.category,
        notificationId: params.notificationId || '',
        actorId: params.actorId || '',
        conversationId: params.conversationId || '',
        entityId: params.entityId || '',
      },
    });

    let delivered = 0;
    let failed = 0;
    let pruned = 0;
    let mutated = false;

    for (const device of devices) {
      if (!device.preferences[params.category]) {
        continue;
      }
      try {
        await webpush.sendNotification(device.subscription, payloadJson, {
          TTL: 60 * 60 * 24, // Keep pending up to 24h for sleeping/rebooted devices
          urgency: params.category === 'dm' || params.category === 'friend_request' ? 'high' : 'normal',
        });
        delivered += 1;
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          delete store.devices[device.id];
          pruned += 1;
          mutated = true;
        }
      }
    }

    if (mutated) {
      saveStore(store);
    }

    return { delivered, failed, skippedByPrefs: false, pruned };
  }

  // Public diagnostic status (never exposes private keys or user endpoints)
  router.get('/status', (_req: Request, res: Response) => {
    const vapid = getVapidConfig();
    const fcmConfigured = isFcmServerConfigured();
    res.json({
      webPushConfigured: vapid.configured,
      publicKey: vapid.configured ? vapid.publicKey : null,
      missingEnvVars: vapid.missingEnvVars,
      fcmServerConfigured: fcmConfigured,
      categories: Array.from(VALID_CATEGORIES),
      supportsAndroidChrome: true,
      supportsIosPwa: true,
      iosRequirementNote: 'iOS 16.4+ wymaga zainstalowania aplikacji na ekranie głównym (PWA).',
    });
  });

  // Get current user's push subscription count & preferences
  router.get('/me', async (req: Request, res: Response) => {
    const user = await requireAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }
    const devices = Object.values(store.devices).filter((d) => d.uid === user.uid);
    const prefs = store.userPrefs[user.uid] || DEFAULT_PUSH_CATEGORY_PREFS;
    res.json({
      subscribed: devices.length > 0,
      deviceCount: devices.length,
      preferences: prefs,
      platforms: Array.from(new Set(devices.map((d) => d.platform))),
    });
  });

  // Register or refresh a device's W3C Web Push subscription
  router.post('/subscribe', async (req: Request, res: Response) => {
    const user = await requireAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }
    const vapid = getVapidConfig();
    if (!vapid.configured) {
      res.status(503).json({
        error: 'VAPID_NOT_CONFIGURED',
        missingEnvVars: vapid.missingEnvVars,
        message: 'Serwer nie ma jeszcze skonfigurowanych kluczy VAPID_PUBLIC_KEY i VAPID_PRIVATE_KEY.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    if (!isValidSubscription(body?.subscription)) {
      res.status(400).json({ error: 'INVALID_SUBSCRIPTION' });
      return;
    }

    const rawPlatform = typeof body.platform === 'string' ? body.platform.toLowerCase() : 'unknown';
    const platform: StoredDeviceRecord['platform'] =
      rawPlatform === 'android' || rawPlatform === 'ios' || rawPlatform === 'desktop'
        ? rawPlatform
        : 'unknown';

    const existingPrefs = store.userPrefs[user.uid] || DEFAULT_PUSH_CATEGORY_PREFS;
    const preferences = normalizePrefs(body.preferences, existingPrefs);
    const id = hashEndpoint(body.subscription.endpoint);
    const nowIso = new Date().toISOString();
    const existingDevice = store.devices[id];

    store.devices[id] = {
      id,
      uid: user.uid,
      subscription: {
        endpoint: body.subscription.endpoint,
        expirationTime:
          typeof body.subscription.expirationTime === 'number'
            ? body.subscription.expirationTime
            : null,
        keys: {
          p256dh: body.subscription.keys.p256dh,
          auth: body.subscription.keys.auth,
        },
      },
      platform,
      userAgent: sanitizeText(req.headers['user-agent'], 200),
      preferences,
      createdAt: existingDevice?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    store.userPrefs[user.uid] = preferences;
    saveStore(store);

    const deviceCount = Object.values(store.devices).filter((d) => d.uid === user.uid).length;
    res.json({
      ok: true,
      deviceId: id,
      deviceCount,
      preferences,
    });
  });

  // Update per-category push preferences for user across all subscribed devices
  router.patch('/preferences', async (req: Request, res: Response) => {
    const user = await requireAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const currentPrefs = store.userPrefs[user.uid] || DEFAULT_PUSH_CATEGORY_PREFS;
    const nextPrefs = normalizePrefs(body?.preferences ?? body, currentPrefs);
    store.userPrefs[user.uid] = nextPrefs;

    for (const device of Object.values(store.devices)) {
      if (device.uid === user.uid) {
        device.preferences = { ...nextPrefs };
        device.updatedAt = new Date().toISOString();
      }
    }
    saveStore(store);

    res.json({ ok: true, preferences: nextPrefs });
  });

  // Remove device subscription on unsubscribe or logout
  router.post('/unsubscribe', async (req: Request, res: Response) => {
    const user = await requireAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';
    let removed = 0;

    if (endpoint) {
      const id = hashEndpoint(endpoint);
      const record = store.devices[id];
      if (record && record.uid === user.uid) {
        delete store.devices[id];
        removed = 1;
      }
    } else {
      for (const [key, device] of Object.entries(store.devices)) {
        if (device.uid === user.uid) {
          delete store.devices[key];
          removed += 1;
        }
      }
    }

    if (removed > 0) saveStore(store);
    res.json({ ok: true, removed });
  });

  // Dispatch real Instagram-style push notification to a target recipient
  router.post('/send', async (req: Request, res: Response) => {
    const user = await requireAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }
    if (!allowPushSend(user.uid)) {
      res.status(429).json({ error: 'RATE_LIMITED' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const recipientId = typeof body?.recipientId === 'string' ? body.recipientId.trim() : '';
    if (!SAFE_ID_REGEX.test(recipientId)) {
      res.status(400).json({ error: 'INVALID_RECIPIENT' });
      return;
    }

    const category = mapNotificationTypeToCategory(body?.category ?? body?.type);
    const isMod = await isUserModerator(user.uid, user.email, user.emailVerified, user.idToken);
    if (category === 'system' && recipientId !== user.uid && !isMod) {
      res.status(403).json({ error: 'FORBIDDEN_SYSTEM_PUSH' });
      return;
    }

    // Never push self-triggered social events (except system test/reminder)
    if (recipientId === user.uid && category !== 'system') {
      res.json({ ok: true, delivered: 0, skippedSelf: true });
      return;
    }

    const title = sanitizeText(body?.title, 100) || 'Vibely';
    const text = sanitizeText(body?.body, 220);
    const url = sanitizeSafeUrl(body?.url);
    const icon = sanitizeImageUrl(body?.icon) || '/pwa-192x192.png';
    const image = sanitizeImageUrl(body?.image);
    const conversationId = sanitizeText(body?.conversationId, 128);
    const entityId = sanitizeText(body?.entityId, 128);
    const notificationId = sanitizeText(body?.notificationId, 128);

    // Verify caller legitimacy for cross-user pushes to prevent spoofing/spam
    if (recipientId !== user.uid && !isMod) {
      const blockedDoc = await getFirestoreDoc(
        config,
        user.idToken,
        'blockedUsers',
        `${recipientId}_${user.uid}`
      ).catch(() => null);
      if (blockedDoc) {
        res.status(403).json({ error: 'RECIPIENT_BLOCKED' });
        return;
      }

      if (category === 'dm') {
        if (!SAFE_ID_REGEX.test(conversationId)) {
          res.status(400).json({ error: 'CONVERSATION_REQUIRED' });
          return;
        }
        const convDoc = await getFirestoreDoc(
          config,
          user.idToken,
          'conversations',
          conversationId
        ).catch(() => null);
        const participants = Array.isArray(convDoc?.data?.participantIds)
          ? (convDoc!.data.participantIds as unknown[]).map((p) => String(p))
          : [];
        if (!participants.includes(user.uid) || !participants.includes(recipientId)) {
          res.status(403).json({ error: 'FORBIDDEN_CONVERSATION_PUSH' });
          return;
        }
      } else {
        if (!SAFE_ID_REGEX.test(notificationId)) {
          res.status(400).json({ error: 'NOTIFICATION_REQUIRED' });
          return;
        }
        const notifDoc = await getFirestoreDoc(
          config,
          user.idToken,
          'notifications',
          notificationId
        ).catch(() => null);
        if (
          !notifDoc ||
          String(notifDoc.data?.actorId || '') !== user.uid ||
          String(notifDoc.data?.recipientId || '') !== recipientId
        ) {
          res.status(403).json({ error: 'FORBIDDEN_NOTIFICATION_PUSH' });
          return;
        }
      }
    }

    const tag =
      sanitizeText(body?.tag, 100) ||
      (conversationId
        ? `vibely-dm-${conversationId}`
        : entityId
        ? `vibely-${category}-${entityId}`
        : `vibely-${category}`);

    const result = await dispatchWebPushToUser({
      recipientId,
      category,
      title,
      body: text,
      url,
      icon,
      image,
      tag,
      notificationId,
      actorId: user.uid,
      conversationId,
      entityId,
    });

    res.json({
      ok: true,
      ...result,
    });
  });

  // Send a live test push notification to the signed-in user's own subscribed devices
  router.post('/test', async (req: Request, res: Response) => {
    const user = await requireAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }
    const vapid = getVapidConfig();
    if (!vapid.configured) {
      res.status(503).json({
        error: 'VAPID_NOT_CONFIGURED',
        missingEnvVars: vapid.missingEnvVars,
        message: 'Dodaj VAPID_PUBLIC_KEY oraz VAPID_PRIVATE_KEY w zmiennych środowiskowych serwera.',
      });
      return;
    }

    const devices = Object.values(store.devices).filter((d) => d.uid === user.uid);
    if (devices.length === 0) {
      res.status(404).json({
        error: 'NO_DEVICE_SUBSCRIBED',
        message: 'Najpierw włącz powiadomienia PUSH na tym urządzeniu.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const title = sanitizeText(body?.title, 80) || 'Vibely';
    const text =
      sanitizeText(body?.body, 180) ||
      'Powiadomienia PUSH działają poprawnie! Kliknij, aby otworzyć powiadomienia.';

    const result = await dispatchWebPushToUser({
      recipientId: user.uid,
      category: 'system',
      title,
      body: text,
      url: '/activity?tab=notifications',
      icon: '/pwa-192x192.png',
      tag: 'vibely-test-push',
      actorId: user.uid,
    });

    res.json({ ok: true, ...result });
  });

  return router;
}
