import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../firebase/client';
import { isAccountVerified } from '../firebase/authService';
import { FIRESTORE_COLLECTIONS } from '../firebase/config';

export interface StoredE2EEKeypair {
  uid: string;
  kty: 'EC';
  crv: 'P-256';
  x: string;
  y: string;
  d: string;
  keyVersion: number;
  fingerprint: string;
}

export interface PublicChatKeyRecord {
  uid: string;
  algorithm: 'ECDH-P256';
  kty: 'EC';
  crv: 'P-256';
  x: string;
  y: string;
  keyVersion: number;
  fingerprint: string;
}

export interface ConversationSecurityInfo {
  mode: 'ecdh' | 'sealed';
  version: 1 | 2;
  partnerHasKey: boolean;
  myFingerprint: string;
  partnerFingerprint?: string;
  safetyCode: string | null;
}

const LOCAL_KEY_PREFIX = 'vibely_e2ee_keypair_v1_';
const memoryPrivateKeyCache = new Map<
  string,
  { record: StoredE2EEKeypair; privateKey: CryptoKey; publicKey: CryptoKey }
>();
const identityInitInFlight = new Map<
  string,
  Promise<{ record: StoredE2EEKeypair; privateKey: CryptoKey; publicKey: CryptoKey } | null>
>();
const partnerKeyCache = new Map<
  string,
  { key: PublicChatKeyRecord | null; cryptoKey: CryptoKey | null; expiresAt: number }
>();
const derivedConvKeyCache = new Map<string, CryptoKey>();
const decryptedMediaUrlCache = new Map<string, string>();
const decryptedMediaInFlight = new Map<string, Promise<string>>();

const PARTNER_KEY_TTL_MS = 60_000;
const MAX_MEDIA_CACHE_ENTRIES = 120;
const reconciledLocalUids = new Set<string>();
const publishedPublicKeyUids = new Set<string>();
const e2eeKeyUpdateListeners = new Set<(uid: string) => void>();

export function subscribeE2EEKeyUpdates(listener: (uid: string) => void): () => void {
  e2eeKeyUpdateListeners.add(listener);
  return () => {
    e2eeKeyUpdateListeners.delete(listener);
  };
}

function notifyE2EEKeyUpdated(uid: string): void {
  e2eeKeyUpdateListeners.forEach((listener) => {
    try {
      listener(uid);
    } catch {
      // Ignore listener error
    }
  });
}

export function clearE2EESessionCaches(options?: { purgeLocalUid?: string }): void {
  memoryPrivateKeyCache.clear();
  identityInitInFlight.clear();
  reconciledLocalUids.clear();
  publishedPublicKeyUids.clear();
  partnerKeyCache.clear();
  derivedConvKeyCache.clear();
  decryptedMediaInFlight.clear();
  decryptedMediaUrlCache.forEach((url) => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore revoke error
    }
  });
  decryptedMediaUrlCache.clear();

  if (options?.purgeLocalUid && typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(`${LOCAL_KEY_PREFIX}${options.purgeLocalUid}`);
    } catch {
      // Ignore storage error
    }
  }
}

function clearDerivedKeysForConversation(conversationId: string): void {
  const prefixV2 = `v2:${conversationId}:`;
  for (const key of Array.from(derivedConvKeyCache.keys())) {
    if (key.startsWith(prefixV2)) {
      derivedConvKeyCache.delete(key);
    }
  }
}

export function isWebCryptoAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.crypto !== 'undefined' &&
    typeof window.crypto.subtle !== 'undefined'
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const cleaned = base64.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (cleaned.length % 4)) % 4;
  const padded = padLen > 0 ? `${cleaned}${'='.repeat(padLen)}` : cleaned;
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function computeFingerprint(x: string, y: string): Promise<string> {
  if (!isWebCryptoAvailable()) return `${x.slice(0, 8)}:${y.slice(0, 8)}`;
  const raw = new TextEncoder().encode(`ECDH:P-256:${x}:${y}`);
  const digest = await window.crypto.subtle.digest('SHA-256', raw);
  const bytes = new Uint8Array(digest);
  const digits: string[] = [];
  for (let i = 0; i < 15; i += 1) {
    digits.push(((bytes[i] % 100) + '').padStart(2, '0'));
  }
  return digits.join('').replace(/(\d{5})(?=\d)/g, '$1 ').trim();
}

async function computeSharedSafetyCode(
  recordA: { uid: string; x: string; y: string },
  recordB: { uid: string; x: string; y: string }
): Promise<string | null> {
  if (!isWebCryptoAvailable()) return null;
  const sorted = [recordA, recordB].sort((a, b) => a.uid.localeCompare(b.uid));
  const payload = new TextEncoder().encode(
    `vibely-safety-v1|${sorted[0].uid}:${sorted[0].x}:${sorted[0].y}|${sorted[1].uid}:${sorted[1].x}:${sorted[1].y}`
  );
  const digest = await window.crypto.subtle.digest('SHA-256', payload);
  const bytes = new Uint8Array(digest);
  let rawDigits = '';
  for (let i = 0; i < 20; i += 1) {
    rawDigits += String((bytes[i] * 256 + bytes[(i + 1) % bytes.length]) % 1000).padStart(
      3,
      '0'
    );
  }
  const thirty = rawDigits.slice(0, 30);
  return thirty.replace(/(\d{5})(?=\d)/g, '$1 ').trim();
}

function readLocalKeypair(uid: string): StoredE2EEKeypair | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(`${LOCAL_KEY_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredE2EEKeypair>;
    if (
      parsed.uid === uid &&
      parsed.kty === 'EC' &&
      parsed.crv === 'P-256' &&
      typeof parsed.x === 'string' &&
      typeof parsed.y === 'string' &&
      typeof parsed.d === 'string'
    ) {
      return {
        uid,
        kty: 'EC',
        crv: 'P-256',
        x: parsed.x,
        y: parsed.y,
        d: parsed.d,
        keyVersion: typeof parsed.keyVersion === 'number' ? parsed.keyVersion : 1,
        fingerprint:
          typeof parsed.fingerprint === 'string'
            ? parsed.fingerprint
            : `${parsed.x.slice(0, 8)}:${parsed.y.slice(0, 8)}`,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeLocalKeypair(record: StoredE2EEKeypair): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(`${LOCAL_KEY_PREFIX}${record.uid}`, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

async function importStoredKeypair(
  record: StoredE2EEKeypair
): Promise<{ record: StoredE2EEKeypair; privateKey: CryptoKey; publicKey: CryptoKey }> {
  const privateKey = await window.crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x: record.x,
      y: record.y,
      d: record.d,
      ext: true,
    },
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits']
  );

  const publicKey = await window.crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x: record.x,
      y: record.y,
      ext: true,
    },
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    []
  );

  return { record, privateKey, publicKey };
}

async function publishPublicKeyIfNeeded(record: StoredE2EEKeypair): Promise<boolean> {
  if (!db || !isAccountVerified(auth?.currentUser) || auth?.currentUser?.uid !== record.uid) {
    return false;
  }
  const keyRef = doc(db, FIRESTORE_COLLECTIONS.chatKeys, record.uid);
  try {
    const snap = await getDoc(keyRef);
    if (snap.exists()) {
      const d = snap.data();
      if (d.x === record.x && d.y === record.y && d.keyVersion === record.keyVersion) {
        publishedPublicKeyUids.add(record.uid);
        return true;
      }
    }
    await setDoc(keyRef, {
      uid: record.uid,
      algorithm: 'ECDH-P256',
      kty: 'EC',
      crv: 'P-256',
      x: record.x,
      y: record.y,
      keyVersion: record.keyVersion,
      fingerprint: record.fingerprint,
      createdAt: snap.exists() && snap.data()?.createdAt ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    publishedPublicKeyUids.add(record.uid);
    return true;
  } catch {
    // Non-fatal; will retry on next message/session init
    return false;
  }
}

async function syncPrivateKeyWithFirestore(
  localRecord: StoredE2EEKeypair
): Promise<{ record: StoredE2EEKeypair; synced: boolean }> {
  if (!db || !isAccountVerified(auth?.currentUser) || auth?.currentUser?.uid !== localRecord.uid) {
    return { record: localRecord, synced: false };
  }
  const privRef = doc(db, FIRESTORE_COLLECTIONS.users, localRecord.uid, 'private', 'e2ee');
  try {
    const existing = await getDoc(privRef);
    if (existing.exists()) {
      const d = existing.data();
      if (d?.x === localRecord.x && d?.y === localRecord.y && d?.d === localRecord.d) {
        return { record: localRecord, synced: true };
      }
      if (
        d?.kty === 'EC' &&
        d?.crv === 'P-256' &&
        typeof d.x === 'string' &&
        typeof d.y === 'string' &&
        typeof d.d === 'string'
      ) {
        // Adopt canonical server backup instead of overwriting cross-device identity
        const canonical: StoredE2EEKeypair = {
          uid: localRecord.uid,
          kty: 'EC',
          crv: 'P-256',
          x: d.x,
          y: d.y,
          d: d.d,
          keyVersion: typeof d.keyVersion === 'number' ? d.keyVersion : 1,
          fingerprint:
            typeof d.fingerprint === 'string'
              ? d.fingerprint
              : await computeFingerprint(d.x, d.y),
        };
        writeLocalKeypair(canonical);
        return { record: canonical, synced: true };
      }
    }

    await setDoc(privRef, {
      uid: localRecord.uid,
      kty: 'EC',
      crv: 'P-256',
      x: localRecord.x,
      y: localRecord.y,
      d: localRecord.d,
      keyVersion: localRecord.keyVersion,
      fingerprint: localRecord.fingerprint,
      createdAt:
        existing.exists() && existing.data()?.createdAt
          ? existing.data().createdAt
          : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { record: localRecord, synced: true };
  } catch {
    // Non-fatal; keep localRecord active without marking remote sync complete
    return { record: localRecord, synced: false };
  }
}

export async function refreshMyE2EEIdentityFromFirestore(
  uid: string
): Promise<{ changed: boolean }> {
  if (!uid || !isWebCryptoAvailable() || !db || !isAccountVerified(auth?.currentUser) || auth?.currentUser?.uid !== uid) {
    return { changed: false };
  }
  try {
    const privSnap = await getDoc(
      doc(db, FIRESTORE_COLLECTIONS.users, uid, 'private', 'e2ee')
    );
    if (!privSnap.exists()) return { changed: false };
    const d = privSnap.data();
    if (
      d?.kty !== 'EC' ||
      d?.crv !== 'P-256' ||
      typeof d.x !== 'string' ||
      typeof d.y !== 'string' ||
      typeof d.d !== 'string'
    ) {
      return { changed: false };
    }
    const existing = memoryPrivateKeyCache.get(uid)?.record ?? readLocalKeypair(uid);
    if (existing && existing.x === d.x && existing.y === d.y && existing.d === d.d) {
      reconciledLocalUids.add(uid);
      if (!publishedPublicKeyUids.has(uid)) {
        await publishPublicKeyIfNeeded(existing);
      }
      return { changed: false };
    }
    const restored: StoredE2EEKeypair = {
      uid,
      kty: 'EC',
      crv: 'P-256',
      x: d.x,
      y: d.y,
      d: d.d,
      keyVersion: typeof d.keyVersion === 'number' ? d.keyVersion : 1,
      fingerprint:
        typeof d.fingerprint === 'string'
          ? d.fingerprint
          : await computeFingerprint(d.x, d.y),
    };
    writeLocalKeypair(restored);
    const imported = await importStoredKeypair(restored);
    memoryPrivateKeyCache.set(uid, imported);
    reconciledLocalUids.add(uid);
    derivedConvKeyCache.clear();
    await publishPublicKeyIfNeeded(restored);
    notifyE2EEKeyUpdated(uid);
    return { changed: true };
  } catch {
    return { changed: false };
  }
}

export async function ensureMyE2EEIdentity(
  uid: string
): Promise<{ record: StoredE2EEKeypair; privateKey: CryptoKey; publicKey: CryptoKey } | null> {
  if (!uid || !isWebCryptoAvailable()) return null;

  const canSyncRemote = Boolean(
    db && isAccountVerified(auth?.currentUser) && auth?.currentUser?.uid === uid
  );
  const mem = memoryPrivateKeyCache.get(uid);
  if (mem && (!canSyncRemote || (reconciledLocalUids.has(uid) && publishedPublicKeyUids.has(uid)))) {
    return mem;
  }

  const inflight = identityInitInFlight.get(uid);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      // 1. Check in-memory / localStorage record, and reconcile with canonical Firestore backup
      const localRecord = memoryPrivateKeyCache.get(uid)?.record ?? readLocalKeypair(uid);
      if (localRecord) {
        let activeRecord = localRecord;
        let changedFromLocal = false;
        if (canSyncRemote && !reconciledLocalUids.has(uid)) {
          const syncResult = await syncPrivateKeyWithFirestore(localRecord);
          if (syncResult.synced) {
            reconciledLocalUids.add(uid);
          }
          if (syncResult.record.x !== localRecord.x || syncResult.record.d !== localRecord.d) {
            activeRecord = syncResult.record;
            changedFromLocal = true;
            derivedConvKeyCache.clear();
          }
        }
        if (canSyncRemote && (!publishedPublicKeyUids.has(uid) || changedFromLocal)) {
          await publishPublicKeyIfNeeded(activeRecord);
        }
        const cached = memoryPrivateKeyCache.get(uid);
        if (cached && !changedFromLocal) {
          return cached;
        }
        const imported = await importStoredKeypair(activeRecord);
        memoryPrivateKeyCache.set(uid, imported);
        if (changedFromLocal) {
          notifyE2EEKeyUpdated(uid);
        }
        return imported;
      }

      // 2. Check owner-only Firestore private backup (preserves decryption across devices)
      let firestoreBackupReadFailed = false;
      if (canSyncRemote && db) {
        try {
          const privSnap = await getDoc(
            doc(db, FIRESTORE_COLLECTIONS.users, uid, 'private', 'e2ee')
          );
          if (privSnap.exists()) {
            const d = privSnap.data();
            if (
              d.kty === 'EC' &&
              d.crv === 'P-256' &&
              typeof d.x === 'string' &&
              typeof d.y === 'string' &&
              typeof d.d === 'string'
            ) {
              const restored: StoredE2EEKeypair = {
                uid,
                kty: 'EC',
                crv: 'P-256',
                x: d.x,
                y: d.y,
                d: d.d,
                keyVersion: typeof d.keyVersion === 'number' ? d.keyVersion : 1,
                fingerprint:
                  typeof d.fingerprint === 'string'
                    ? d.fingerprint
                    : await computeFingerprint(d.x, d.y),
              };
              writeLocalKeypair(restored);
              const imported = await importStoredKeypair(restored);
              memoryPrivateKeyCache.set(uid, imported);
              reconciledLocalUids.add(uid);
              await publishPublicKeyIfNeeded(restored);
              notifyE2EEKeyUpdated(uid);
              return imported;
            }
          }
        } catch {
          // Never overwrite an existing server backup if the read transiently failed
          firestoreBackupReadFailed = true;
        }
      }

      if (firestoreBackupReadFailed) {
        return null;
      }

      // 3. Generate a fresh ECDH P-256 keypair only when confirmed absent
      const pair = await window.crypto.subtle.generateKey(
        { name: 'ECDH', namedCurve: 'P-256' },
        true,
        ['deriveBits']
      );
      const jwk = await window.crypto.subtle.exportKey('jwk', pair.privateKey);
      if (!jwk.x || !jwk.y || !jwk.d) return null;

      const fingerprint = await computeFingerprint(jwk.x, jwk.y);
      const freshRecord: StoredE2EEKeypair = {
        uid,
        kty: 'EC',
        crv: 'P-256',
        x: jwk.x,
        y: jwk.y,
        d: jwk.d,
        keyVersion: 1,
        fingerprint,
      };
      writeLocalKeypair(freshRecord);
      const imported = await importStoredKeypair(freshRecord);
      memoryPrivateKeyCache.set(uid, imported);
      if (canSyncRemote) {
        const [syncResult] = await Promise.all([
          syncPrivateKeyWithFirestore(freshRecord),
          publishPublicKeyIfNeeded(freshRecord),
        ]);
        if (syncResult.synced) {
          reconciledLocalUids.add(uid);
        }
        if (syncResult.record.x !== freshRecord.x || syncResult.record.d !== freshRecord.d) {
          const canonicalImported = await importStoredKeypair(syncResult.record);
          memoryPrivateKeyCache.set(uid, canonicalImported);
          derivedConvKeyCache.clear();
          await publishPublicKeyIfNeeded(syncResult.record);
          notifyE2EEKeyUpdated(uid);
          return canonicalImported;
        }
      }
      return imported;
    } catch {
      return null;
    } finally {
      identityInitInFlight.delete(uid);
    }
  })();

  identityInitInFlight.set(uid, promise);
  return promise;
}

async function importPartnerPublicRecord(
  partnerUid: string,
  d: Record<string, unknown>
): Promise<{ record: PublicChatKeyRecord; cryptoKey: CryptoKey } | null> {
  if (typeof d.x !== 'string' || typeof d.y !== 'string') return null;

  const record: PublicChatKeyRecord = {
    uid: partnerUid,
    algorithm: 'ECDH-P256',
    kty: 'EC',
    crv: 'P-256',
    x: d.x,
    y: d.y,
    keyVersion: typeof d.keyVersion === 'number' ? d.keyVersion : 1,
    fingerprint:
      typeof d.fingerprint === 'string'
        ? d.fingerprint
        : await computeFingerprint(d.x, d.y),
  };
  const cryptoKey = await window.crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x: record.x,
      y: record.y,
      ext: true,
    },
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    []
  );
  return { record, cryptoKey };
}

export function subscribePartnerChatKey(
  partnerUid: string,
  onUpdate?: () => void
): Unsubscribe {
  if (!partnerUid || !isWebCryptoAvailable() || !db || !isAccountVerified(auth?.currentUser)) {
    return () => {};
  }

  let disposed = false;
  const keyRef = doc(db, FIRESTORE_COLLECTIONS.chatKeys, partnerUid);
  return onSnapshot(
    keyRef,
    (snap) => {
      if (disposed) return;
      if (!snap.exists()) {
        partnerKeyCache.set(partnerUid, {
          key: null,
          cryptoKey: null,
          expiresAt: Date.now() + 15_000,
        });
        return;
      }
      const prev = partnerKeyCache.get(partnerUid)?.key ?? null;
      const d = snap.data() as Record<string, unknown>;
      void importPartnerPublicRecord(partnerUid, d)
        .then((imported) => {
          if (disposed || !imported) return;
          const changed =
            !prev ||
            prev.x !== imported.record.x ||
            prev.y !== imported.record.y ||
            prev.keyVersion !== imported.record.keyVersion;
          partnerKeyCache.set(partnerUid, {
            key: imported.record,
            cryptoKey: imported.cryptoKey,
            expiresAt: Date.now() + PARTNER_KEY_TTL_MS,
          });
          if (changed) {
            for (const cacheKey of Array.from(derivedConvKeyCache.keys())) {
              if (cacheKey.startsWith('v2:')) {
                derivedConvKeyCache.delete(cacheKey);
              }
            }
            notifyE2EEKeyUpdated(partnerUid);
            onUpdate?.();
          }
        })
        .catch(() => {
          // Ignore malformed key import
        });
    },
    () => {
      // Blocked or unavailable key doc is non-fatal
    }
  );
}

export async function getPartnerPublicChatKey(
  partnerUid: string,
  options?: { bypassCache?: boolean }
): Promise<{ record: PublicChatKeyRecord; cryptoKey: CryptoKey } | null> {
  if (!partnerUid || !isWebCryptoAvailable() || !db || !isAccountVerified(auth?.currentUser)) {
    return null;
  }

  const now = Date.now();
  const cached = partnerKeyCache.get(partnerUid);
  if (!options?.bypassCache && cached && cached.expiresAt > now) {
    if (cached.key && cached.cryptoKey) {
      return { record: cached.key, cryptoKey: cached.cryptoKey };
    }
    return null;
  }

  try {
    const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.chatKeys, partnerUid));
    if (!snap.exists()) {
      partnerKeyCache.set(partnerUid, {
        key: null,
        cryptoKey: null,
        expiresAt: now + 15_000,
      });
      return null;
    }
    const imported = await importPartnerPublicRecord(
      partnerUid,
      snap.data() as Record<string, unknown>
    );
    if (!imported) return null;

    partnerKeyCache.set(partnerUid, {
      key: imported.record,
      cryptoKey: imported.cryptoKey,
      expiresAt: now + PARTNER_KEY_TTL_MS,
    });
    return imported;
  } catch {
    return null;
  }
}

async function deriveConversationAesKey(params: {
  myUid: string;
  partnerUid: string;
  conversationId: string;
  preferredVersion?: 1 | 2;
  bypassCache?: boolean;
  strictV2?: boolean;
}): Promise<{ aesKey: CryptoKey; version: 1 | 2 }> {
  const { myUid, partnerUid, conversationId, preferredVersion, bypassCache, strictV2 } = params;

  if (preferredVersion !== 1) {
    const [myId, partnerPub] = await Promise.all([
      ensureMyE2EEIdentity(myUid),
      getPartnerPublicChatKey(partnerUid, { bypassCache }),
    ]);
    if (myId && partnerPub) {
      const cacheKey = `v2:${conversationId}:${myId.record.fingerprint}:${partnerPub.record.fingerprint}`;
      const existing = !bypassCache ? derivedConvKeyCache.get(cacheKey) : undefined;
      if (existing) return { aesKey: existing, version: 2 };

      const sharedBits = await window.crypto.subtle.deriveBits(
        { name: 'ECDH', public: partnerPub.cryptoKey },
        myId.privateKey,
        256
      );
      const hkdfKey = await window.crypto.subtle.importKey(
        'raw',
        sharedBits,
        'HKDF',
        false,
        ['deriveKey']
      );
      const aesKey = await window.crypto.subtle.deriveKey(
        {
          name: 'HKDF',
          hash: 'SHA-256',
          salt: new TextEncoder().encode(conversationId),
          info: new TextEncoder().encode('vibely-dm-e2ee-v2'),
        },
        hkdfKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
      derivedConvKeyCache.set(cacheKey, aesKey);
      return { aesKey, version: 2 };
    }
    if (strictV2) {
      throw new Error('ECDH key unavailable for v2 decryption');
    }
  }

  // Fallback v1 conversation-scoped AES-256-GCM key when partner has not initialized ECDH key yet
  const cacheKeyV1 = `v1:${conversationId}`;
  const cachedV1 = derivedConvKeyCache.get(cacheKeyV1);
  if (cachedV1) return { aesKey: cachedV1, version: 1 };

  const ikm = new TextEncoder().encode(`${conversationId}|vibely-sealed-session-v1`);
  const hkdfKey = await window.crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveKey']);
  const aesKey = await window.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new TextEncoder().encode(conversationId),
      info: new TextEncoder().encode('vibely-dm-sealed-v1'),
    },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  derivedConvKeyCache.set(cacheKeyV1, aesKey);
  return { aesKey, version: 1 };
}

export async function getConversationSecurityInfo(params: {
  myUid: string;
  partnerUid: string;
  conversationId: string;
}): Promise<ConversationSecurityInfo> {
  const [myId, partnerPub] = await Promise.all([
    ensureMyE2EEIdentity(params.myUid),
    getPartnerPublicChatKey(params.partnerUid, { bypassCache: true }),
  ]);

  if (myId && partnerPub) {
    const safetyCode = await computeSharedSafetyCode(myId.record, partnerPub.record);
    return {
      mode: 'ecdh',
      version: 2,
      partnerHasKey: true,
      myFingerprint: myId.record.fingerprint,
      partnerFingerprint: partnerPub.record.fingerprint,
      safetyCode,
    };
  }

  return {
    mode: 'sealed',
    version: 1,
    partnerHasKey: false,
    myFingerprint: myId?.record.fingerprint || '',
    safetyCode: null,
  };
}

export async function encryptTextForConversation(params: {
  myUid: string;
  partnerUid: string;
  conversationId: string;
  plaintext: string;
}): Promise<{ ciphertext: string; iv: string; encryptionVersion: 1 | 2 }> {
  if (!isWebCryptoAvailable()) {
    throw new Error('Web Crypto API unavailable');
  }
  const { aesKey, version } = await deriveConversationAesKey({
    myUid: params.myUid,
    partnerUid: params.partnerUid,
    conversationId: params.conversationId,
  });
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(params.plaintext);
  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoded
  );
  return {
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
    iv: bytesToBase64(iv),
    encryptionVersion: version,
  };
}

export async function decryptTextForConversation(params: {
  myUid: string;
  partnerUid: string;
  conversationId: string;
  ciphertext: string;
  iv: string;
  encryptionVersion?: number;
}): Promise<{ text: string; ok: boolean }> {
  if (!isWebCryptoAvailable() || !params.ciphertext || !params.iv) {
    return { text: '', ok: false };
  }

  const explicitVersion: 1 | 2 | undefined =
    params.encryptionVersion === 1
      ? 1
      : params.encryptionVersion === 2
      ? 2
      : undefined;
  const primaryVersion: 1 | 2 = explicitVersion === 1 ? 1 : 2;

  let ivBytes: Uint8Array;
  let cipherBytes: Uint8Array;
  try {
    ivBytes = base64ToBytes(params.iv);
    cipherBytes = base64ToBytes(params.ciphertext);
  } catch {
    return { text: '', ok: false };
  }

  const attemptDecrypt = async (
    targetVersion: 1 | 2,
    bypassCache: boolean
  ): Promise<string> => {
    const { aesKey } = await deriveConversationAesKey({
      myUid: params.myUid,
      partnerUid: params.partnerUid,
      conversationId: params.conversationId,
      preferredVersion: targetVersion,
      bypassCache,
      strictV2: targetVersion === 2,
    });
    const plainBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(ivBytes) },
      aesKey,
      new Uint8Array(cipherBytes)
    );
    return new TextDecoder().decode(plainBuffer);
  };

  try {
    return { text: await attemptDecrypt(primaryVersion, false), ok: true };
  } catch {
    if (primaryVersion === 2) {
      clearDerivedKeysForConversation(params.conversationId);
      await refreshMyE2EEIdentityFromFirestore(params.myUid);
      try {
        return { text: await attemptDecrypt(2, true), ok: true };
      } catch {
        if (explicitVersion === undefined) {
          try {
            return { text: await attemptDecrypt(1, true), ok: true };
          } catch {
            return { text: '', ok: false };
          }
        }
        return { text: '', ok: false };
      }
    }
    return { text: '', ok: false };
  }
}

export async function encryptMediaForConversation(params: {
  myUid: string;
  partnerUid: string;
  conversationId: string;
  blob: Blob;
}): Promise<{
  encryptedBlob: Blob;
  iv: string;
  mimeType: string;
  encryptionVersion: 1 | 2;
}> {
  if (!isWebCryptoAvailable()) {
    throw new Error('Web Crypto API unavailable');
  }
  const { aesKey, version } = await deriveConversationAesKey({
    myUid: params.myUid,
    partnerUid: params.partnerUid,
    conversationId: params.conversationId,
  });
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const rawBuffer = await params.blob.arrayBuffer();
  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    rawBuffer
  );
  const mimeType = params.blob.type || 'application/octet-stream';
  return {
    encryptedBlob: new Blob([cipherBuffer], { type: 'application/octet-stream' }),
    iv: bytesToBase64(iv),
    mimeType,
    encryptionVersion: version,
  };
}

async function loadEncryptedCipherBuffer(mediaUrl: string): Promise<ArrayBuffer> {
  if (mediaUrl.startsWith('data:')) {
    const commaIdx = mediaUrl.indexOf(',');
    if (commaIdx !== -1) {
      const meta = mediaUrl.slice(0, commaIdx);
      const dataPart = mediaUrl.slice(commaIdx + 1);
      if (meta.includes(';base64')) {
        const bytes = base64ToBytes(dataPart);
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        return copy.buffer;
      }
    }
  }
  const res = await fetch(mediaUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.arrayBuffer();
}

export async function decryptMediaUrlForConversation(params: {
  myUid: string;
  partnerUid: string;
  conversationId: string;
  mediaUrl: string;
  mediaIv: string;
  mediaMimeType?: string;
  encryptionVersion?: number;
}): Promise<string> {
  const cacheKey = `${params.conversationId}|${params.mediaUrl}|${params.mediaIv}`;
  const cached = decryptedMediaUrlCache.get(cacheKey);
  if (cached) return cached;

  const inflight = decryptedMediaInFlight.get(cacheKey);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const cipherBuffer = await loadEncryptedCipherBuffer(params.mediaUrl);
      const explicitVersion: 1 | 2 | undefined =
        params.encryptionVersion === 1
          ? 1
          : params.encryptionVersion === 2
          ? 2
          : undefined;
      const primaryVersion: 1 | 2 = explicitVersion === 1 ? 1 : 2;
      const ivBytes = base64ToBytes(params.mediaIv);

      const decryptWithKey = async (
        targetVersion: 1 | 2,
        bypassCache: boolean
      ): Promise<ArrayBuffer> => {
        const { aesKey } = await deriveConversationAesKey({
          myUid: params.myUid,
          partnerUid: params.partnerUid,
          conversationId: params.conversationId,
          preferredVersion: targetVersion,
          bypassCache,
          strictV2: targetVersion === 2,
        });
        return window.crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: new Uint8Array(ivBytes) },
          aesKey,
          cipherBuffer
        );
      };

      let plainBuffer: ArrayBuffer;
      try {
        plainBuffer = await decryptWithKey(primaryVersion, false);
      } catch (err) {
        if (primaryVersion !== 2) throw err;
        clearDerivedKeysForConversation(params.conversationId);
        await refreshMyE2EEIdentityFromFirestore(params.myUid);
        try {
          plainBuffer = await decryptWithKey(2, true);
        } catch (v2Err) {
          if (explicitVersion !== undefined) throw v2Err;
          plainBuffer = await decryptWithKey(1, true);
        }
      }

      const blob = new Blob([plainBuffer], {
        type: params.mediaMimeType || 'application/octet-stream',
      });
      const objectUrl = URL.createObjectURL(blob);

      if (decryptedMediaUrlCache.size >= MAX_MEDIA_CACHE_ENTRIES) {
        const oldestKey = decryptedMediaUrlCache.keys().next().value;
        if (oldestKey) {
          const oldUrl = decryptedMediaUrlCache.get(oldestKey);
          if (oldUrl) URL.revokeObjectURL(oldUrl);
          decryptedMediaUrlCache.delete(oldestKey);
        }
      }
      decryptedMediaUrlCache.set(cacheKey, objectUrl);
      return objectUrl;
    } finally {
      decryptedMediaInFlight.delete(cacheKey);
    }
  })();

  decryptedMediaInFlight.set(cacheKey, promise);
  return promise;
}
