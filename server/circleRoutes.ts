import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  commitFirestoreWrites,
  FirestoreRestError,
  getFirestoreDoc,
  getFullDocumentName,
  runFirestoreQuery,
  toFirestoreFields,
  type FirestoreConfig,
  type FirestoreWrite,
} from './firestoreRest.ts';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const INVITE_CODE_REGEX = /^[A-Z0-9]{4,24}$/;
const BOOTSTRAP_ADMIN_EMAIL = 'michalpaduch19@gmail.com';
const MAX_OWNED_CIRCLES = 25;

const CATEGORIES = new Set([
  'gaming',
  'music',
  'technology',
  'education',
  'photography',
  'sport',
  'art',
  'entertainment',
  'lifestyle',
  'other',
]);
const PRIVACIES = new Set(['public', 'private', 'hidden']);
const ACCENTS = new Set(['violet', 'indigo', 'blue', 'cyan', 'emerald', 'rose', 'amber']);
const ROLES = new Set(['owner', 'admin', 'moderator', 'member', 'guest']);
const ROLE_RANK: Record<string, number> = {
  owner: 5,
  admin: 4,
  moderator: 3,
  member: 2,
  guest: 1,
};
const THEME_STYLES = new Set(['glass', 'minimal', 'gradient', 'classic']);

interface VerifiedCircleUser {
  uid: string;
  email: string;
  isPlatformAdmin: boolean;
  displayName: string;
  handle: string;
  avatarUrl?: string;
  avatarPreset?: string;
  idToken: string;
}

interface RequestWithCircleUser extends Request {
  circleUser?: VerifiedCircleUser;
}

function sanitizeId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return SAFE_ID_REGEX.test(trimmed) ? trimmed : '';
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function sanitizeMediaUrl(raw: unknown, maxLen = 500000): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('https://') && trimmed.length <= 1024) return trimmed;
  if (trimmed.startsWith('data:image/') && trimmed.length <= maxLen) return trimmed;
  return undefined;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

function extractBearer(req: Request): string {
  const header = String(req.headers.authorization || '');
  if (!header.toLowerCase().startsWith('bearer ')) return '';
  return header.slice(7).trim();
}

function sendError(res: Response, err: unknown) {
  if (err instanceof FirestoreRestError) {
    res.status(err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500).json({
      error: err.message,
      code: err.code,
    });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  res.status(500).json({ error: message });
}

function createAuditWrite(
  config: FirestoreConfig,
  circleId: string,
  actor: VerifiedCircleUser,
  actorRole: string,
  action: string,
  summary: string,
  targetId?: string
): FirestoreWrite {
  const logId = makeId('clog');
  const fields: Record<string, unknown> = {
    circleId,
    actorId: actor.uid,
    actorName: actor.displayName,
    actorRole,
    action,
    summary: summary.slice(0, 240),
    createdAt: new Date(),
  };
  if (targetId) fields.targetId = targetId;
  return {
    update: {
      name: getFullDocumentName(config, 'circleAuditLogs', logId),
      fields: toFirestoreFields(fields),
    },
  };
}

function createCircleNotifWrite(
  config: FirestoreConfig,
  params: {
    circleId: string;
    circleName?: string;
    recipientId: string;
    actorId: string;
    actorName: string;
    type: string;
    title: string;
    preview?: string;
    entityId?: string;
  }
): FirestoreWrite {
  const nid = makeId('cnotif');
  const fields: Record<string, unknown> = {
    circleId: params.circleId,
    recipientId: params.recipientId,
    actorId: params.actorId,
    actorName: params.actorName,
    type: params.type,
    title: params.title.slice(0, 120),
    read: false,
    createdAt: new Date(),
  };
  if (params.circleName) fields.circleName = params.circleName.slice(0, 80);
  if (params.preview) fields.preview = params.preview.slice(0, 160);
  if (params.entityId) fields.entityId = params.entityId;
  return {
    update: {
      name: getFullDocumentName(config, 'circleNotifications', nid),
      fields: toFirestoreFields(fields),
    },
  };
}

export function createCircleRouter(firebaseConfig: FirestoreConfig): Router {
  const router = Router();
  const app =
    getApps().length > 0 ? getApp() : initializeApp({ projectId: firebaseConfig.projectId });
  const adminAuth = getAuth(app);

  async function requireUser(req: RequestWithCircleUser, res: Response, next: NextFunction) {
    try {
      const idToken = extractBearer(req);
      if (!idToken) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      const decoded = await adminAuth.verifyIdToken(idToken);
      const uid = decoded.uid;
      const email = (decoded.email || '').trim().toLowerCase();
      const emailVerified = Boolean(decoded.email_verified);
      const hasPhone =
        typeof decoded.phone_number === 'string' && decoded.phone_number.length >= 6;
      const isApple = decoded.firebase?.sign_in_provider === 'apple.com';
      if (!uid || (!emailVerified && !hasPhone && !isApple)) {
        res.status(403).json({ error: 'Verified account required' });
        return;
      }

      const [userDoc, adminDoc] = await Promise.all([
        getFirestoreDoc(firebaseConfig, idToken, 'users', uid).catch(() => null),
        emailVerified
          ? getFirestoreDoc(firebaseConfig, idToken, 'admins', uid).catch(() => null)
          : Promise.resolve(null),
      ]);
      const ud = userDoc?.data || {};
      const displayName =
        typeof ud.displayName === 'string' && ud.displayName.trim()
          ? ud.displayName.trim().slice(0, 60)
          : (decoded.name || email.split('@')[0] || 'Użytkownik').slice(0, 60);
      const handle =
        typeof ud.handle === 'string' && ud.handle.trim()
          ? ud.handle.trim().slice(0, 32)
          : uid.slice(0, 12);

      req.circleUser = {
        uid,
        email,
        isPlatformAdmin:
          emailVerified && (email === BOOTSTRAP_ADMIN_EMAIL || Boolean(adminDoc)),
        displayName,
        handle,
        avatarUrl: typeof ud.avatarUrl === 'string' ? ud.avatarUrl : undefined,
        avatarPreset: typeof ud.avatarPreset === 'string' ? ud.avatarPreset : undefined,
        idToken,
      };
      next();
    } catch {
      res.status(401).json({ error: 'Invalid or expired Firebase ID token' });
    }
  }

  router.use(requireUser);

  // POST /api/circles/create
  router.post('/create', async (req: RequestWithCircleUser, res: Response) => {
    try {
      const user = req.circleUser!;
      const name = sanitizeText(req.body?.name, 80);
      const description = sanitizeText(req.body?.description, 600);
      const categoryRaw = String(req.body?.category || 'other').trim();
      const privacyRaw = String(req.body?.privacy || 'public').trim();
      const accentRaw = String(req.body?.accentColor || 'violet').trim();
      const memberLimitRaw = Number(req.body?.memberLimit ?? 500);
      const memberLimit = Number.isFinite(memberLimitRaw)
        ? Math.min(5000, Math.max(2, Math.floor(memberLimitRaw)))
        : 500;
      const showOnMemberProfiles = req.body?.showOnMemberProfiles !== false;
      const avatarUrl = sanitizeMediaUrl(req.body?.avatarUrl, 240000);
      const bannerUrl = sanitizeMediaUrl(req.body?.bannerUrl, 480000);
      const usernameRaw = sanitizeText(req.body?.username, 32)
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '');
      const iconName = sanitizeText(req.body?.iconName, 32) || 'Users';
      const themeRaw = String(req.body?.themeStyle || 'glass').trim();
      const themeStyle = THEME_STYLES.has(themeRaw) ? themeRaw : 'glass';
      const requireApproval = Boolean(req.body?.requireApproval);
      const rules = sanitizeText(req.body?.rules, 2000);
      const hashtagsRaw = Array.isArray(req.body?.hashtags) ? req.body.hashtags : [];
      const hashtags = Array.from(
        new Set(
          hashtagsRaw
            .map((h: unknown) =>
              String(h || '')
                .trim()
                .toLowerCase()
                .replace(/^#+/, '')
                .replace(/[^a-z0-9ąćęłńóśźż_-]/g, '')
                .slice(0, 24)
            )
            .filter(Boolean)
        )
      ).slice(0, 8);
      const defaultMemberRole = req.body?.defaultRole === 'guest' ? 'guest' : 'member';
      const welcomeMessageEnabled = Boolean(req.body?.welcomeMessageEnabled);
      const welcomeMessageText = sanitizeText(req.body?.welcomeMessageText, 300);
      const notifyNewMember = req.body?.notifyNewMember !== false;
      const autoPinAnnouncements = Boolean(req.body?.autoPinAnnouncements);

      if (name.length < 2) {
        res.status(400).json({ error: 'Nazwa grupy musi mieć co najmniej 2 znaki.' });
        return;
      }
      const category = CATEGORIES.has(categoryRaw) ? categoryRaw : 'other';
      const privacy = PRIVACIES.has(privacyRaw) ? privacyRaw : 'public';
      const accentColor = ACCENTS.has(accentRaw) ? accentRaw : 'violet';

      // Anti-spam owned group limit (query circleMembers so hidden groups never trigger 403)
      const myMemberDocs = await runFirestoreQuery(firebaseConfig, user.idToken, {
        from: [{ collectionId: 'circleMembers' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'uid' },
            op: 'EQUAL',
            value: { stringValue: user.uid },
          },
        },
        limit: 100,
      });
      const ownedCount = myMemberDocs.filter((d) => d.data.role === 'owner').length;
      if (!user.isPlatformAdmin && ownedCount >= MAX_OWNED_CIRCLES) {
        res.status(429).json({
          error: `Osiągnięto limit ${MAX_OWNED_CIRCLES} grup na konto.`,
        });
        return;
      }

      const circleId = makeId('crc');
      const now = new Date();
      const circleData: Record<string, unknown> = {
        name,
        description,
        category,
        privacy,
        accentColor,
        iconName,
        themeStyle,
        requireApproval: privacy === 'private' ? true : requireApproval,
        rules,
        hashtags,
        memberLimit,
        membersCount: 1,
        postsCount: 0,
        status: 'active',
        verified: false,
        showOnMemberProfiles,
        ownerId: user.uid,
        ownerName: user.displayName,
        ownerHandle: user.handle,
        lastActivityText: `Utworzono grupę ${name}`,
        lastActivityAt: now,
        createdAt: now,
        updatedAt: now,
      };
      if (usernameRaw) circleData.username = usernameRaw;
      if (avatarUrl) circleData.avatarUrl = avatarUrl;
      if (bannerUrl) circleData.bannerUrl = bannerUrl;

      const memberData: Record<string, unknown> = {
        circleId,
        uid: user.uid,
        displayName: user.displayName,
        handle: user.handle,
        role: 'owner',
        status: 'active',
        warningsCount: 0,
        pinned: false,
        notificationsMuted: false,
        notificationLevel: 'all',
        mutedChannelIds: [],
        joinedAt: now,
        lastVisitedAt: now,
      };
      if (user.avatarUrl) memberData.avatarUrl = user.avatarUrl;
      if (user.avatarPreset) memberData.avatarPreset = user.avatarPreset;

      const allPresetChannels = [
        { slug: 'general', name: 'general', description: 'Główna rozmowa grupy', type: 'general', categoryGroup: 'Społeczność', postingPolicy: 'all', order: 0 },
        { slug: 'announcements', name: 'announcements', description: 'Ważne ogłoszenia od zespołu', type: 'announcements', categoryGroup: 'Informacje', postingPolicy: 'staff', order: 1 },
        { slug: 'discussions', name: 'discussions', description: 'Wątki i dłuższe dyskusje', type: 'discussions', categoryGroup: 'Społeczność', postingPolicy: 'all', order: 2 },
        { slug: 'introductions', name: 'introductions', description: 'Przedstaw się nowym członkom', type: 'introductions', categoryGroup: 'Społeczność', postingPolicy: 'all', order: 3 },
        { slug: 'questions', name: 'questions', description: 'Pytania i pomoc społeczności', type: 'questions', categoryGroup: 'Pomoc', postingPolicy: 'all', order: 4 },
        { slug: 'media', name: 'media', description: 'Zdjęcia, klipy i inspiracje', type: 'media', categoryGroup: 'Twórczość', postingPolicy: 'all', order: 5 },
        { slug: 'events', name: 'events', description: 'Dyskusja o wydarzeniach grupy', type: 'events', categoryGroup: 'Aktywność', postingPolicy: 'all', order: 6 },
        { slug: 'polls', name: 'polls', description: 'Głosowania i decyzje społeczności', type: 'polls', categoryGroup: 'Aktywność', postingPolicy: 'all', order: 7 },
      ];
      const requestedSlugs = Array.isArray(req.body?.selectedChannels)
        ? new Set(req.body.selectedChannels.map((s: unknown) => String(s || '').trim().toLowerCase()))
        : null;
      const defaultChannels = requestedSlugs && requestedSlugs.size > 0
        ? allPresetChannels.filter((c) => requestedSlugs.has(c.slug) || c.slug === 'general')
        : allPresetChannels;

      // Batch 1: create circle + owner membership so pre-batch cAdm/cOk checks pass in Batch 2
      const initialWrites: FirestoreWrite[] = [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'circles', circleId),
            fields: toFirestoreFields(circleData),
          },
          currentDocument: { exists: false },
        },
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'circleMembers', `${circleId}_${user.uid}`),
            fields: toFirestoreFields(memberData),
          },
          currentDocument: { exists: false },
        },
      ];
      await commitFirestoreWrites(firebaseConfig, user.idToken, initialWrites);

      // Batch 2: create selected channels, main album, settings, and audit log (owner membership now exists)
      const seedWrites: FirestoreWrite[] = [];
      for (const ch of defaultChannels) {
        const chId = `${circleId}_${ch.slug}`;
        seedWrites.push({
          update: {
            name: getFullDocumentName(firebaseConfig, 'circleChannels', chId),
            fields: toFirestoreFields({
              circleId,
              slug: ch.slug,
              name: ch.name,
              description: ch.description,
              type: ch.type,
              categoryGroup: ch.categoryGroup,
              order: ch.order,
              archived: false,
              visibility: 'all',
              postingPolicy: ch.postingPolicy,
              pinnedMessageIds: [],
              createdBy: user.uid,
              createdAt: now,
              updatedAt: now,
            }),
          },
        });
      }

      const defaultAlbumId = `${circleId}_main_album`;
      seedWrites.push({
        update: {
          name: getFullDocumentName(firebaseConfig, 'circleAlbums', defaultAlbumId),
          fields: toFirestoreFields({
            circleId,
            name: 'Wspólne chwile',
            description: 'Główny album grupy',
            createdBy: user.uid,
            itemsCount: 0,
            createdAt: now,
            updatedAt: now,
          }),
        },
      });

      seedWrites.push({
        update: {
          name: getFullDocumentName(firebaseConfig, 'circleSettings', circleId),
          fields: toFirestoreFields({
            circleId,
            rules,
            requireApproval: privacy === 'private' ? true : requireApproval,
            defaultRole: defaultMemberRole,
            visibleTabs: [
              'overview', 'posts', 'channels', 'members', 'events',
              'tasks', 'files', 'media', 'voice', 'polls', 'analytics', 'about',
            ],
            allowMemberPosts: true,
            allowComments: true,
            allowMediaUploads: true,
            allowAnonymousPolls: true,
            notificationsPush: true,
            notificationsEmail: false,
            notificationsMentions: true,
            notificationsActivity: true,
            themeStyle,
            automations: {
              welcomeMessageEnabled,
              welcomeMessageText: welcomeMessageText || `Witaj w społeczności ${name}!`,
              autoRoleId: '',
              notifyNewMember,
              eventRemindersEnabled: true,
              autoArchiveChannelsDays: 0,
              blockedWords: [],
              autoPinAnnouncements,
            },
            updatedAt: now,
          }),
        },
      });

      seedWrites.push(
        createAuditWrite(
          firebaseConfig,
          circleId,
          user,
          'owner',
          'circle_created',
          `Utworzono społeczność „${name}” (${privacy})`,
          circleId
        )
      );

      await commitFirestoreWrites(firebaseConfig, user.idToken, seedWrites);
      res.status(201).json({ circleId, ok: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/circles/:circleId/join
  router.post('/:circleId/join', async (req: RequestWithCircleUser, res: Response) => {
    try {
      const user = req.circleUser!;
      const circleId = sanitizeId(req.params.circleId);
      const message = sanitizeText(req.body?.message, 280);
      if (!circleId) {
        res.status(400).json({ error: 'Invalid circleId' });
        return;
      }

      const [circleDoc, existingMember] = await Promise.all([
        getFirestoreDoc(firebaseConfig, user.idToken, 'circles', circleId),
        getFirestoreDoc(firebaseConfig, user.idToken, 'circleMembers', `${circleId}_${user.uid}`),
      ]);
      if (!circleDoc) {
        res.status(404).json({ error: 'Grupa nie istnieje.' });
        return;
      }
      if (existingMember) {
        if (existingMember.data.status === 'banned') {
          res.status(403).json({ error: 'Zostałeś zbanowany w tej grupie.' });
          return;
        }
        res.json({ status: 'already_member', ok: true });
        return;
      }

      const privacy = String(circleDoc.data.privacy || 'private');
      const membersCount = Number(circleDoc.data.membersCount || 0);
      const memberLimit = Number(circleDoc.data.memberLimit || 500);
      const ownerId = String(circleDoc.data.ownerId || '');
      const circleName = String(circleDoc.data.name || '');

      if (privacy === 'hidden') {
        res.status(403).json({ error: 'Ta grupa jest ukryta — dołączysz wyłącznie z zaproszenia.' });
        return;
      }
      if (membersCount >= memberLimit) {
        res.status(409).json({ error: 'Grupa osiągnęła limit członków.' });
        return;
      }

      const now = new Date();
      if (privacy === 'public') {
        const memberData: Record<string, unknown> = {
          circleId,
          uid: user.uid,
          displayName: user.displayName,
          handle: user.handle,
          role: 'member',
          status: 'active',
          warningsCount: 0,
          pinned: false,
          notificationsMuted: false,
          notificationLevel: 'all',
          mutedChannelIds: [],
          joinedAt: now,
          lastVisitedAt: now,
        };
        if (user.avatarUrl) memberData.avatarUrl = user.avatarUrl;
        if (user.avatarPreset) memberData.avatarPreset = user.avatarPreset;

        const writes: FirestoreWrite[] = [
          {
            update: {
              name: getFullDocumentName(firebaseConfig, 'circleMembers', `${circleId}_${user.uid}`),
              fields: toFirestoreFields(memberData),
            },
            currentDocument: { exists: false },
          },
          {
            update: {
              name: getFullDocumentName(firebaseConfig, 'circles', circleId),
              fields: toFirestoreFields({
                membersCount: membersCount + 1,
                lastActivityText: `${user.displayName} dołączył(a) do grupy`,
                lastActivityAt: now,
                updatedAt: now,
              }),
            },
            updateMask: {
              fieldPaths: ['membersCount', 'lastActivityText', 'lastActivityAt', 'updatedAt'],
            },
          },
        ];
        if (ownerId && ownerId !== user.uid) {
          writes.push(
            createCircleNotifWrite(firebaseConfig, {
              circleId,
              circleName,
              recipientId: ownerId,
              actorId: user.uid,
              actorName: user.displayName,
              type: 'new_member',
              title: `${user.displayName} dołączył(a) do „${circleName}”`,
              entityId: user.uid,
            })
          );
        }
        await commitFirestoreWrites(firebaseConfig, user.idToken, writes);
        res.json({ status: 'joined', ok: true });
        return;
      }

      // Private group -> create pending join request
      const reqId = `${circleId}_${user.uid}`;
      const reqFields: Record<string, unknown> = {
        circleId,
        uid: user.uid,
        displayName: user.displayName,
        handle: user.handle,
        message,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      };
      if (user.avatarUrl) reqFields.avatarUrl = user.avatarUrl;

      const writes: FirestoreWrite[] = [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'circleJoinRequests', reqId),
            fields: toFirestoreFields(reqFields),
          },
        },
      ];
      if (ownerId && ownerId !== user.uid) {
        writes.push(
          createCircleNotifWrite(firebaseConfig, {
            circleId,
            circleName,
            recipientId: ownerId,
            actorId: user.uid,
            actorName: user.displayName,
            type: 'join_request',
            title: `Nowa prośba o dołączenie do „${circleName}”`,
            preview: message || `${user.displayName} (@${user.handle})`,
            entityId: reqId,
          })
        );
      }
      await commitFirestoreWrites(firebaseConfig, user.idToken, writes);
      res.json({ status: 'requested', ok: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/circles/invite/redeem
  router.post('/invite/redeem', async (req: RequestWithCircleUser, res: Response) => {
    try {
      const user = req.circleUser!;
      const rawCode = String(req.body?.code || '').trim().toUpperCase();
      if (!INVITE_CODE_REGEX.test(rawCode)) {
        res.status(400).json({ error: 'Nieprawidłowy format kodu zaproszenia.' });
        return;
      }

      // Direct get by deterministic ID (rawCode) works for all signed-in users without allowing collection scraping
      let invDoc = await getFirestoreDoc(firebaseConfig, user.idToken, 'circleInvitations', rawCode);
      if (!invDoc) {
        // Fallback for legacy random-ID invites (only succeeds for users allowed to list)
        const legacyMatches = await runFirestoreQuery(firebaseConfig, user.idToken, {
          from: [{ collectionId: 'circleInvitations' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'code' },
              op: 'EQUAL',
              value: { stringValue: rawCode },
            },
          },
          limit: 5,
        }).catch(() => []);
        invDoc = legacyMatches.find((d) => d.data.revoked !== true) || null;
      }

      if (!invDoc || invDoc.data.revoked === true) {
        res.status(404).json({ error: 'Zaproszenie nie istnieje lub zostało unieważnione.' });
        return;
      }
      const inv = invDoc.data;
      const circleId = sanitizeId(inv.circleId);
      if (!circleId) {
        res.status(404).json({ error: 'Zaproszenie nie jest powiązane z poprawną grupą.' });
        return;
      }
      const maxUses = Number(inv.maxUses || 1);
      const usesCount = Number(inv.usesCount || 0);
      const singleUse = Boolean(inv.singleUse);
      const targetUid = typeof inv.targetUid === 'string' ? inv.targetUid : '';
      const expiresRaw = inv.expiresAt;
      const expiresAt =
        expiresRaw instanceof Date
          ? expiresRaw.getTime()
          : typeof expiresRaw === 'string'
          ? Date.parse(expiresRaw)
          : NaN;

      if (targetUid && targetUid !== user.uid) {
        res.status(403).json({ error: 'To zaproszenie jest przypisane do innego konta.' });
        return;
      }
      if (!Number.isNaN(expiresAt) && expiresAt < Date.now()) {
        res.status(410).json({ error: 'Zaproszenie wygasło.' });
        return;
      }
      if (usesCount >= maxUses || (singleUse && usesCount >= 1)) {
        res.status(410).json({ error: 'Limit użyć zaproszenia został wyczerpany.' });
        return;
      }

      const existingMember = await getFirestoreDoc(
        firebaseConfig,
        user.idToken,
        'circleMembers',
        `${circleId}_${user.uid}`
      );
      if (existingMember) {
        if (existingMember.data.status === 'banned') {
          res.status(403).json({ error: 'Zostałeś zbanowany w tej grupie.' });
          return;
        }
        res.json({ circleId, status: 'already_member', ok: true });
        return;
      }

      const now = new Date();
      const memberData: Record<string, unknown> = {
        circleId,
        uid: user.uid,
        displayName: user.displayName,
        handle: user.handle,
        role: 'member',
        status: 'active',
        warningsCount: 0,
        pinned: false,
        notificationsMuted: false,
        notificationLevel: 'all',
        mutedChannelIds: [],
        inviteCode: invDoc.id,
        joinedAt: now,
        lastVisitedAt: now,
      };
      if (user.avatarUrl) memberData.avatarUrl = user.avatarUrl;
      if (user.avatarPreset) memberData.avatarPreset = user.avatarPreset;

      const newUses = usesCount + 1;
      const shouldRevoke = singleUse || newUses >= maxUses;

      // Step 1: atomically create membership (validated by inviteCode in rules) and increment/revoke invite
      await commitFirestoreWrites(firebaseConfig, user.idToken, [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'circleMembers', `${circleId}_${user.uid}`),
            fields: toFirestoreFields(memberData),
          },
          currentDocument: { exists: false },
        },
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'circleInvitations', invDoc.id),
            fields: toFirestoreFields({
              usesCount: newUses,
              revoked: shouldRevoke,
            }),
          },
          updateMask: { fieldPaths: ['usesCount', 'revoked'] },
        },
      ]);

      // Step 2: caller is now a member, so reading even hidden circles succeeds
      const circleDoc = await getFirestoreDoc(firebaseConfig, user.idToken, 'circles', circleId).catch(() => null);
      if (circleDoc) {
        const membersCount = Number(circleDoc.data.membersCount || 0);
        const memberLimit = Number(circleDoc.data.memberLimit || 500);
        if (membersCount >= memberLimit) {
          // Roll back membership if circle is already full
          await commitFirestoreWrites(firebaseConfig, user.idToken, [
            {
              delete: getFullDocumentName(firebaseConfig, 'circleMembers', `${circleId}_${user.uid}`),
            },
          ]).catch(() => {});
          res.status(409).json({ error: 'Grupa osiągnęła limit członków.' });
          return;
        }
        await commitFirestoreWrites(firebaseConfig, user.idToken, [
          {
            update: {
              name: getFullDocumentName(firebaseConfig, 'circles', circleId),
              fields: toFirestoreFields({
                membersCount: membersCount + 1,
                lastActivityText: `${user.displayName} dołączył(a) przez zaproszenie`,
                lastActivityAt: now,
                updatedAt: now,
              }),
            },
            updateMask: {
              fieldPaths: ['membersCount', 'lastActivityText', 'lastActivityAt', 'updatedAt'],
            },
          },
          createAuditWrite(
            firebaseConfig,
            circleId,
            user,
            'member',
            'invite_redeemed',
            `${user.displayName} dołączył(a) używając kodu ${rawCode}`,
            user.uid
          ),
        ]).catch(() => {});
      }

      res.json({
        circleId,
        circleName: typeof circleDoc?.data.name === 'string' ? circleDoc.data.name : undefined,
        status: 'joined',
        ok: true,
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/circles/:circleId/requests/:uid/decide
  router.post('/:circleId/requests/:uid/decide', async (req: RequestWithCircleUser, res: Response) => {
    try {
      const user = req.circleUser!;
      const circleId = sanitizeId(req.params.circleId);
      const targetUid = sanitizeId(req.params.uid);
      const decision = String(req.body?.decision || '');
      if (!circleId || !targetUid || !['approve', 'decline'].includes(decision)) {
        res.status(400).json({ error: 'Invalid request parameters' });
        return;
      }

      const [actorMem, reqDoc, circleDoc] = await Promise.all([
        getFirestoreDoc(firebaseConfig, user.idToken, 'circleMembers', `${circleId}_${user.uid}`),
        getFirestoreDoc(firebaseConfig, user.idToken, 'circleJoinRequests', `${circleId}_${targetUid}`),
        getFirestoreDoc(firebaseConfig, user.idToken, 'circles', circleId),
      ]);
      if (!actorMem || !['owner', 'admin'].includes(String(actorMem.data.role))) {
        res.status(403).json({ error: 'Tylko właściciel lub administrator może rozpatrywać prośby.' });
        return;
      }
      if (!reqDoc || !circleDoc) {
        res.status(404).json({ error: 'Nie znaleziono prośby lub grupy.' });
        return;
      }
      if (String(reqDoc.data.status || '') !== 'pending') {
        res.status(409).json({ error: 'Ta prośba została już rozpatrzona.' });
        return;
      }

      const now = new Date();
      const circleName = String(circleDoc.data.name || '');
      const writes: FirestoreWrite[] = [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'circleJoinRequests', reqDoc.id),
            fields: toFirestoreFields({
              status: decision === 'approve' ? 'approved' : 'declined',
              reviewedBy: user.uid,
              updatedAt: now,
            }),
          },
          updateMask: { fieldPaths: ['status', 'reviewedBy', 'updatedAt'] },
        },
      ];

      if (decision === 'approve') {
        const membersCount = Number(circleDoc.data.membersCount || 0);
        const memberLimit = Number(circleDoc.data.memberLimit || 0);
        if (memberLimit > 0 && membersCount >= memberLimit) {
          res.status(409).json({ error: 'Osiągnięto limit członków tej grupy.' });
          return;
        }
        const memberData: Record<string, unknown> = {
          circleId,
          uid: targetUid,
          displayName: String(reqDoc.data.displayName || 'Użytkownik'),
          handle: String(reqDoc.data.handle || targetUid.slice(0, 10)),
          role: 'member',
          status: 'active',
          warningsCount: 0,
          pinned: false,
          notificationsMuted: false,
          notificationLevel: 'all',
          mutedChannelIds: [],
          joinedAt: now,
          lastVisitedAt: now,
        };
        if (typeof reqDoc.data.avatarUrl === 'string') {
          memberData.avatarUrl = reqDoc.data.avatarUrl;
        }
        writes.push(
          {
            update: {
              name: getFullDocumentName(firebaseConfig, 'circleMembers', `${circleId}_${targetUid}`),
              fields: toFirestoreFields(memberData),
            },
          },
          {
            update: {
              name: getFullDocumentName(firebaseConfig, 'circles', circleId),
              fields: toFirestoreFields({
                membersCount: membersCount + 1,
                lastActivityText: `${memberData.displayName} dołączył(a) do grupy`,
                lastActivityAt: now,
                updatedAt: now,
              }),
            },
            updateMask: {
              fieldPaths: ['membersCount', 'lastActivityText', 'lastActivityAt', 'updatedAt'],
            },
          },
          createCircleNotifWrite(firebaseConfig, {
            circleId,
            circleName,
            recipientId: targetUid,
            actorId: user.uid,
            actorName: user.displayName,
            type: 'join_approved',
            title: `Zaakceptowano Twoją prośbę w „${circleName}”`,
            entityId: circleId,
          })
        );
      }

      writes.push(
        createAuditWrite(
          firebaseConfig,
          circleId,
          user,
          String(actorMem.data.role),
          decision === 'approve' ? 'request_approved' : 'request_declined',
          `${decision === 'approve' ? 'Zaakceptowano' : 'Odrzucono'} prośbę ${reqDoc.data.displayName || targetUid}`,
          targetUid
        )
      );

      await commitFirestoreWrites(firebaseConfig, user.idToken, writes);
      res.json({ ok: true, decision });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/circles/:circleId/members/:uid/role
  router.post('/:circleId/members/:uid/role', async (req: RequestWithCircleUser, res: Response) => {
    try {
      const user = req.circleUser!;
      const circleId = sanitizeId(req.params.circleId);
      const targetUid = sanitizeId(req.params.uid);
      const newRole = String(req.body?.role || '');
      const transferOwnership = Boolean(req.body?.transferOwnership);
      if (!circleId || !targetUid || (!transferOwnership && !ROLES.has(newRole))) {
        res.status(400).json({ error: 'Invalid role parameters' });
        return;
      }

      const [actorMem, targetMem, circleDoc] = await Promise.all([
        getFirestoreDoc(firebaseConfig, user.idToken, 'circleMembers', `${circleId}_${user.uid}`),
        getFirestoreDoc(firebaseConfig, user.idToken, 'circleMembers', `${circleId}_${targetUid}`),
        getFirestoreDoc(firebaseConfig, user.idToken, 'circles', circleId),
      ]);
      if (!actorMem || !targetMem || !circleDoc) {
        res.status(404).json({ error: 'Nie znaleziono członka lub grupy.' });
        return;
      }

      const actorRole = String(actorMem.data.role);
      const targetRole = String(targetMem.data.role);
      const circleName = String(circleDoc.data.name || '');

      const writes: FirestoreWrite[] = [];
      if (transferOwnership) {
        if (actorRole !== 'owner') {
          res.status(403).json({ error: 'Tylko obecny właściciel może przekazać grupę.' });
          return;
        }
        writes.push(
          {
            update: {
              name: getFullDocumentName(firebaseConfig, 'circleMembers', `${circleId}_${targetUid}`),
              fields: toFirestoreFields({ role: 'owner' }),
            },
            updateMask: { fieldPaths: ['role'] },
          },
          {
            update: {
              name: getFullDocumentName(firebaseConfig, 'circleMembers', `${circleId}_${user.uid}`),
              fields: toFirestoreFields({ role: 'admin' }),
            },
            updateMask: { fieldPaths: ['role'] },
          },
          {
            update: {
              name: getFullDocumentName(firebaseConfig, 'circles', circleId),
              fields: toFirestoreFields({
                ownerId: targetUid,
                ownerName: targetMem.data.displayName || '',
                ownerHandle: targetMem.data.handle || '',
                updatedAt: new Date(),
              }),
            },
            updateMask: { fieldPaths: ['ownerId', 'ownerName', 'ownerHandle', 'updatedAt'] },
          },
          createCircleNotifWrite(firebaseConfig, {
            circleId,
            circleName,
            recipientId: targetUid,
            actorId: user.uid,
            actorName: user.displayName,
            type: 'role_change',
            title: `Zostałeś właścicielem grupy „${circleName}”`,
          }),
          createAuditWrite(
            firebaseConfig,
            circleId,
            user,
            'owner',
            'ownership_transferred',
            `Przekazano własność grupy użytkownikowi ${targetMem.data.displayName || targetUid}`,
            targetUid
          )
        );
      } else {
        if (newRole === 'owner') {
          res.status(400).json({ error: 'Użyj przekazania własności (transferOwnership).' });
          return;
        }
        if ((ROLE_RANK[actorRole] || 0) <= (ROLE_RANK[targetRole] || 0) || !['owner', 'admin'].includes(actorRole)) {
          res.status(403).json({ error: 'Brak uprawnień do zmiany tej roli.' });
          return;
        }
        if (newRole === 'admin' && actorRole !== 'owner') {
          res.status(403).json({ error: 'Tylko właściciel może nadawać rolę administratora.' });
          return;
        }

        writes.push(
          {
            update: {
              name: getFullDocumentName(firebaseConfig, 'circleMembers', `${circleId}_${targetUid}`),
              fields: toFirestoreFields({ role: newRole }),
            },
            updateMask: { fieldPaths: ['role'] },
          },
          createCircleNotifWrite(firebaseConfig, {
            circleId,
            circleName,
            recipientId: targetUid,
            actorId: user.uid,
            actorName: user.displayName,
            type: 'role_change',
            title: `Zmieniono Twoją rolę w „${circleName}” na ${newRole}`,
          }),
          createAuditWrite(
            firebaseConfig,
            circleId,
            user,
            actorRole,
            'role_changed',
            `Zmieniono rolę ${targetMem.data.displayName || targetUid} na ${newRole}`,
            targetUid
          )
        );
      }

      await commitFirestoreWrites(firebaseConfig, user.idToken, writes);
      res.json({ ok: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/circles/:circleId/members/:uid/moderate
  router.post('/:circleId/members/:uid/moderate', async (req: RequestWithCircleUser, res: Response) => {
    try {
      const user = req.circleUser!;
      const circleId = sanitizeId(req.params.circleId);
      const targetUid = sanitizeId(req.params.uid);
      const action = String(req.body?.action || '');
      const reason = sanitizeText(req.body?.reason, 240);
      if (!circleId || !targetUid || !['warn', 'mute', 'unmute', 'ban', 'remove'].includes(action)) {
        res.status(400).json({ error: 'Invalid moderation parameters' });
        return;
      }

      const [actorMem, targetMem, circleDoc] = await Promise.all([
        getFirestoreDoc(firebaseConfig, user.idToken, 'circleMembers', `${circleId}_${user.uid}`),
        getFirestoreDoc(firebaseConfig, user.idToken, 'circleMembers', `${circleId}_${targetUid}`),
        getFirestoreDoc(firebaseConfig, user.idToken, 'circles', circleId),
      ]);
      if (!actorMem || !targetMem || !circleDoc) {
        res.status(404).json({ error: 'Nie znaleziono członka lub grupy.' });
        return;
      }
      const actorRole = String(actorMem.data.role);
      const targetRole = String(targetMem.data.role);
      if ((ROLE_RANK[actorRole] || 0) <= (ROLE_RANK[targetRole] || 0) || !['owner', 'admin', 'moderator'].includes(actorRole)) {
        res.status(403).json({ error: 'Brak uprawnień do moderacji tego użytkownika.' });
        return;
      }

      const circleName = String(circleDoc.data.name || '');
      const writes: FirestoreWrite[] = [];
      let summary = '';

      if (action === 'warn') {
        const nextWarn = Number(targetMem.data.warningsCount || 0) + 1;
        writes.push({
          update: {
            name: getFullDocumentName(firebaseConfig, 'circleMembers', `${circleId}_${targetUid}`),
            fields: toFirestoreFields({ warningsCount: nextWarn }),
          },
          updateMask: { fieldPaths: ['warningsCount'] },
        });
        summary = `Ostrzeżono ${targetMem.data.displayName || targetUid} (#${nextWarn})${reason ? `: ${reason}` : ''}`;
      } else if (action === 'mute') {
        const mutedUntil = new Date(Date.now() + 24 * 60 * 60 * 1000);
        writes.push({
          update: {
            name: getFullDocumentName(firebaseConfig, 'circleMembers', `${circleId}_${targetUid}`),
            fields: toFirestoreFields({ status: 'muted', mutedUntil }),
          },
          updateMask: { fieldPaths: ['status', 'mutedUntil'] },
        });
        summary = `Wyciszono ${targetMem.data.displayName || targetUid} na 24h`;
      } else if (action === 'unmute') {
        writes.push({
          update: {
            name: getFullDocumentName(firebaseConfig, 'circleMembers', `${circleId}_${targetUid}`),
            fields: toFirestoreFields({ status: 'active' }),
          },
          updateMask: { fieldPaths: ['status'] },
        });
        summary = `Przywrócono głos dla ${targetMem.data.displayName || targetUid}`;
      } else if (action === 'ban') {
        if (!['owner', 'admin'].includes(actorRole)) {
          res.status(403).json({ error: 'Tylko właściciel lub admin może banować.' });
          return;
        }
        writes.push({
          update: {
            name: getFullDocumentName(firebaseConfig, 'circleMembers', `${circleId}_${targetUid}`),
            fields: toFirestoreFields({ status: 'banned' }),
          },
          updateMask: { fieldPaths: ['status'] },
        });
        summary = `Zbanowano ${targetMem.data.displayName || targetUid}`;
      } else if (action === 'remove') {
        writes.push(
          {
            delete: getFullDocumentName(firebaseConfig, 'circleMembers', `${circleId}_${targetUid}`),
          },
          {
            update: {
              name: getFullDocumentName(firebaseConfig, 'circles', circleId),
              fields: toFirestoreFields({
                membersCount: Math.max(0, Number(circleDoc.data.membersCount || 1) - 1),
                updatedAt: new Date(),
              }),
            },
            updateMask: { fieldPaths: ['membersCount', 'updatedAt'] },
          }
        );
        summary = `Usunięto ${targetMem.data.displayName || targetUid} z grupy`;
      }

      writes.push(
        createCircleNotifWrite(firebaseConfig, {
          circleId,
          circleName,
          recipientId: targetUid,
          actorId: user.uid,
          actorName: user.displayName,
          type: 'moderation',
          title: `Akcja moderacyjna w „${circleName}”: ${action}`,
          preview: reason || summary,
        }),
        createAuditWrite(firebaseConfig, circleId, user, actorRole, `member_${action}`, summary, targetUid)
      );

      await commitFirestoreWrites(firebaseConfig, user.idToken, writes);
      res.json({ ok: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  // DELETE /api/circles/:circleId
  router.delete('/:circleId', async (req: RequestWithCircleUser, res: Response) => {
    try {
      const user = req.circleUser!;
      const circleId = sanitizeId(req.params.circleId);
      if (!circleId) {
        res.status(400).json({ error: 'Invalid circleId' });
        return;
      }
      const circleDoc = await getFirestoreDoc(firebaseConfig, user.idToken, 'circles', circleId);
      if (!circleDoc) {
        res.status(404).json({ error: 'Grupa nie istnieje.' });
        return;
      }
      if (circleDoc.data.ownerId !== user.uid && !user.isPlatformAdmin) {
        res.status(403).json({ error: 'Tylko właściciel grupy może ją usunąć.' });
        return;
      }
      await commitFirestoreWrites(firebaseConfig, user.idToken, [
        { delete: getFullDocumentName(firebaseConfig, 'circles', circleId) },
      ]);
      res.json({ ok: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/circles/:circleId/polls/:pollId/vote
  router.post('/:circleId/polls/:pollId/vote', async (req: RequestWithCircleUser, res: Response) => {
    try {
      const user = req.circleUser!;
      const circleId = sanitizeId(req.params.circleId);
      const pollId = sanitizeId(req.params.pollId);
      const optionIdsRaw = Array.isArray(req.body?.optionIds) ? req.body.optionIds : [];
      const optionIds = Array.from(
        new Set(optionIdsRaw.map((id: unknown) => sanitizeId(id)).filter(Boolean))
      ) as string[];
      if (!circleId || !pollId || optionIds.length === 0) {
        res.status(400).json({ error: 'Wybierz przynajmniej jedną opcję.' });
        return;
      }

      const [memberDoc, pollDoc] = await Promise.all([
        getFirestoreDoc(firebaseConfig, user.idToken, 'circleMembers', `${circleId}_${user.uid}`),
        getFirestoreDoc(firebaseConfig, user.idToken, 'circlePolls', pollId),
      ]);
      if (!memberDoc || memberDoc.data.status === 'banned') {
        res.status(403).json({ error: 'Musisz być członkiem grupy, aby głosować.' });
        return;
      }
      if (!pollDoc || pollDoc.data.circleId !== circleId) {
        res.status(404).json({ error: 'Ankieta nie istnieje.' });
        return;
      }
      if (pollDoc.data.closed === true) {
        res.status(409).json({ error: 'Ta ankieta została już zamknięta.' });
        return;
      }
      const exp = typeof pollDoc.data.expiresAt === 'string' ? Date.parse(pollDoc.data.expiresAt) : NaN;
      if (!Number.isNaN(exp) && exp < Date.now()) {
        res.status(409).json({ error: 'Czas głosowania upłynął.' });
        return;
      }
      const allowMultiple = Boolean(pollDoc.data.allowMultiple);
      if (!allowMultiple && optionIds.length > 1) {
        res.status(400).json({ error: 'Ta ankieta pozwala na wybór jednej opcji.' });
        return;
      }
      const validIds = new Set(
        Array.isArray(pollDoc.data.options)
          ? pollDoc.data.options.map((o: Record<string, unknown>) => String(o.id || ''))
          : []
      );
      if (optionIds.some((id) => !validIds.has(id))) {
        res.status(400).json({ error: 'Wybrano nieprawidłową opcję.' });
        return;
      }

      const prevCounts = (pollDoc.data.counts && typeof pollDoc.data.counts === 'object'
        ? pollDoc.data.counts
        : {}) as Record<string, number>;
      const nextCounts: Record<string, number> = { ...prevCounts };
      for (const optId of optionIds) {
        nextCounts[optId] = Number(nextCounts[optId] || 0) + 1;
      }
      const nextTotal = Number(pollDoc.data.totalVotes || 0) + 1;

      const voteId = `${pollId}_${user.uid}`;
      const now = new Date();
      await commitFirestoreWrites(firebaseConfig, user.idToken, [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'circleVotes', voteId),
            fields: toFirestoreFields({
              circleId,
              pollId,
              uid: user.uid,
              optionIds,
              createdAt: now,
            }),
          },
          currentDocument: { exists: false },
        },
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'circlePolls', pollId),
            fields: toFirestoreFields({
              counts: nextCounts,
              totalVotes: nextTotal,
              updatedAt: now,
            }),
          },
          updateMask: { fieldPaths: ['counts', 'totalVotes', 'updatedAt'] },
        },
      ]);
      res.json({ ok: true, counts: nextCounts, totalVotes: nextTotal });
    } catch (err) {
      if (err instanceof FirestoreRestError && err.code === 'ALREADY_EXISTS') {
        res.status(409).json({ error: 'Już oddałeś głos w tej ankiecie.' });
        return;
      }
      sendError(res, err);
    }
  });

  // POST /api/circles/:circleId/events/:eventId/rsvp
  router.post('/:circleId/events/:eventId/rsvp', async (req: RequestWithCircleUser, res: Response) => {
    try {
      const user = req.circleUser!;
      const circleId = sanitizeId(req.params.circleId);
      const eventId = sanitizeId(req.params.eventId);
      const status = String(req.body?.status || '');
      if (!circleId || !eventId || !['going', 'maybe', 'not_going'].includes(status)) {
        res.status(400).json({ error: 'Invalid RSVP parameters' });
        return;
      }

      const [memberDoc, eventDoc] = await Promise.all([
        getFirestoreDoc(firebaseConfig, user.idToken, 'circleMembers', `${circleId}_${user.uid}`),
        getFirestoreDoc(firebaseConfig, user.idToken, 'circleEvents', eventId),
      ]);
      if (!memberDoc || memberDoc.data.status === 'banned') {
        res.status(403).json({ error: 'Dołącz do grupy, aby zapisać się na wydarzenie.' });
        return;
      }
      if (!eventDoc || eventDoc.data.circleId !== circleId) {
        res.status(404).json({ error: 'Wydarzenie nie istnieje.' });
        return;
      }

      const prevRsvps = (eventDoc.data.rsvps && typeof eventDoc.data.rsvps === 'object'
        ? eventDoc.data.rsvps
        : {}) as Record<string, string>;
      const nextRsvps: Record<string, string> = { ...prevRsvps, [user.uid]: status };
      const values = Object.values(nextRsvps);
      const goingCount = values.filter((v) => v === 'going').length;
      const maybeCount = values.filter((v) => v === 'maybe').length;

      await commitFirestoreWrites(firebaseConfig, user.idToken, [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'circleEvents', eventId),
            fields: toFirestoreFields({
              rsvps: nextRsvps,
              goingCount,
              maybeCount,
              updatedAt: new Date(),
            }),
          },
          updateMask: { fieldPaths: ['rsvps', 'goingCount', 'maybeCount', 'updatedAt'] },
        },
      ]);
      res.json({ ok: true, goingCount, maybeCount, rsvps: nextRsvps });
    } catch (err) {
      sendError(res, err);
    }
  });

  // GET /api/circles/:circleId/analytics?range=7|30|90
  router.get('/:circleId/analytics', async (req: RequestWithCircleUser, res: Response) => {
    try {
      const user = req.circleUser!;
      const circleId = sanitizeId(req.params.circleId);
      const rangeRaw = Number(req.query.range || 30);
      const rangeDays = rangeRaw === 7 || rangeRaw === 90 ? rangeRaw : 30;
      if (!circleId) {
        res.status(400).json({ error: 'Invalid circleId' });
        return;
      }
      const memberDoc = await getFirestoreDoc(firebaseConfig, user.idToken, 'circleMembers', `${circleId}_${user.uid}`);
      if (!memberDoc || memberDoc.data.status === 'banned') {
        res.status(403).json({ error: 'Brak dostępu do statystyk tej społeczności.' });
        return;
      }
      const cutoff = Date.now() - rangeDays * 24 * 60 * 60 * 1000;
      const toMs = (v: unknown) => {
        if (v instanceof Date) return v.getTime();
        if (typeof v === 'string') return Date.parse(v) || 0;
        return 0;
      };
      const eqQuery = (col: string) =>
        runFirestoreQuery(firebaseConfig, user.idToken, {
          from: [{ collectionId: col }],
          where: { fieldFilter: { field: { fieldPath: 'circleId' }, op: 'EQUAL', value: { stringValue: circleId } } },
          limit: 300,
        }).catch(() => []);

      const [members, posts, comments, messages, channels, events, tasks] = await Promise.all([
        eqQuery('circleMembers'),
        eqQuery('circlePosts'),
        eqQuery('circleComments'),
        eqQuery('circleMessages'),
        eqQuery('circleChannels'),
        eqQuery('circleEvents'),
        eqQuery('circleTasks'),
      ]);

      const newMembers = members.filter((m) => toMs(m.data.joinedAt) >= cutoff).length;
      const postsInRangeDocs = posts.filter((p) => toMs(p.data.createdAt) >= cutoff);
      const commentsInRange = comments.filter((c) => toMs(c.data.createdAt) >= cutoff).length;
      const messagesInRangeDocs = messages.filter((m) => toMs(m.data.createdAt) >= cutoff);
      const eventsInRange = events.filter((e) => toMs(e.data.startsAt) >= cutoff).length;
      const tasksDone = tasks.filter((t) => t.data.status === 'done').length;

      const totalReactions = postsInRangeDocs.reduce(
        (acc, p) => acc + Number(p.data.likesCount || 0),
        0
      );
      const engagementRate =
        members.length > 0
          ? Math.min(100, Math.round(((totalReactions + commentsInRange + messagesInRangeDocs.length) / Math.max(1, members.length)) * 10))
          : 0;

      const topPosts = [...posts]
        .sort((a, b) => Number(b.data.likesCount || 0) + Number(b.data.commentsCount || 0) - (Number(a.data.likesCount || 0) + Number(a.data.commentsCount || 0)))
        .slice(0, 5)
        .map((p) => ({
          id: p.id,
          title: String(p.data.title || p.data.content || 'Post').slice(0, 80),
          authorName: String(p.data.authorName || ''),
          likesCount: Number(p.data.likesCount || 0),
          commentsCount: Number(p.data.commentsCount || 0),
        }));

      const channelCounts = new Map<string, number>();
      for (const m of messagesInRangeDocs) {
        const chId = String(m.data.channelId || '');
        if (chId) channelCounts.set(chId, (channelCounts.get(chId) || 0) + 1);
      }
      const channelActivity = channels
        .map((c) => ({
          channelId: c.id,
          channelName: String(c.data.name || c.data.slug || 'kanal'),
          messagesCount: channelCounts.get(c.id) || 0,
        }))
        .sort((a, b) => b.messagesCount - a.messagesCount)
        .slice(0, 8);

      const dayBuckets = new Map<string, { posts: number; messages: number }>();
      const buckets = Math.min(rangeDays, 14);
      for (let i = buckets - 1; i >= 0; i--) {
        const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        dayBuckets.set(d, { posts: 0, messages: 0 });
      }
      for (const p of postsInRangeDocs) {
        const key = new Date(toMs(p.data.createdAt) || Date.now()).toISOString().slice(0, 10);
        const cur = dayBuckets.get(key);
        if (cur) cur.posts += 1;
      }
      for (const m of messagesInRangeDocs) {
        const key = new Date(toMs(m.data.createdAt) || Date.now()).toISOString().slice(0, 10);
        const cur = dayBuckets.get(key);
        if (cur) cur.messages += 1;
      }

      res.json({
        rangeDays,
        membersTotal: members.length,
        newMembers,
        postsTotal: posts.length,
        postsInRange: postsInRangeDocs.length,
        commentsInRange,
        messagesInRange: messagesInRangeDocs.length,
        eventsInRange,
        tasksDone,
        tasksTotal: tasks.length,
        engagementRate,
        topPosts,
        channelActivity,
        activityByDay: Array.from(dayBuckets.entries()).map(([date, val]) => ({
          date: date.slice(5),
          ...val,
        })),
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // GET /api/circles/:circleId/export
  router.get('/:circleId/export', async (req: RequestWithCircleUser, res: Response) => {
    try {
      const user = req.circleUser!;
      const circleId = sanitizeId(req.params.circleId);
      if (!circleId) {
        res.status(400).json({ error: 'Invalid circleId' });
        return;
      }
      const actorMem = await getFirestoreDoc(firebaseConfig, user.idToken, 'circleMembers', `${circleId}_${user.uid}`);
      if (!actorMem || !['owner', 'admin'].includes(String(actorMem.data.role))) {
        res.status(403).json({ error: 'Tylko właściciel lub admin może eksportować dane.' });
        return;
      }
      const eqQuery = (col: string) =>
        runFirestoreQuery(firebaseConfig, user.idToken, {
          from: [{ collectionId: col }],
          where: { fieldFilter: { field: { fieldPath: 'circleId' }, op: 'EQUAL', value: { stringValue: circleId } } },
          limit: 500,
        }).catch(() => []);
      const [circleDoc, members, channels, posts, events, tasks, files] = await Promise.all([
        getFirestoreDoc(firebaseConfig, user.idToken, 'circles', circleId),
        eqQuery('circleMembers'),
        eqQuery('circleChannels'),
        eqQuery('circlePosts'),
        eqQuery('circleEvents'),
        eqQuery('circleTasks'),
        eqQuery('circleFiles'),
      ]);
      res.json({
        exportedAt: new Date().toISOString(),
        circle: circleDoc?.data || null,
        membersCount: members.length,
        members: members.map((d) => ({ id: d.id, ...d.data })),
        channels: channels.map((d) => ({ id: d.id, ...d.data })),
        posts: posts.map((d) => ({ id: d.id, ...d.data })),
        events: events.map((d) => ({ id: d.id, ...d.data })),
        tasks: tasks.map((d) => ({ id: d.id, ...d.data })),
        files: files.map((d) => ({ id: d.id, name: d.data.name, category: d.data.category, folder: d.data.folder, mimeType: d.data.mimeType })),
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/circles/:circleId/reports/:reportId/appeal
  router.post('/:circleId/reports/:reportId/appeal', async (req: RequestWithCircleUser, res: Response) => {
    try {
      const user = req.circleUser!;
      const circleId = sanitizeId(req.params.circleId);
      const reportId = sanitizeId(req.params.reportId);
      const appealText = sanitizeText(req.body?.appealText, 600);
      if (!circleId || !reportId || appealText.length < 5) {
        res.status(400).json({ error: 'Opisz powód odwołania (min. 5 znaków).' });
        return;
      }
      const [reportDoc, actorMem] = await Promise.all([
        getFirestoreDoc(firebaseConfig, user.idToken, 'circleReports', reportId),
        getFirestoreDoc(firebaseConfig, user.idToken, 'circleMembers', `${circleId}_${user.uid}`),
      ]);
      if (!reportDoc || reportDoc.data.circleId !== circleId) {
        res.status(404).json({ error: 'Zgłoszenie nie istnieje.' });
        return;
      }
      if (!actorMem) {
        res.status(403).json({ error: 'Brak dostępu do tej grupy.' });
        return;
      }
      const actorRole = String(actorMem.data.role || '');
      const isCircleStaff = ['owner', 'admin', 'moderator'].includes(actorRole);
      const isReporter = String(reportDoc.data.reporterId || '') === user.uid;
      const isTarget =
        String(reportDoc.data.targetAuthorId || '') === user.uid ||
        String(reportDoc.data.targetUid || '') === user.uid;
      if (!isCircleStaff && !isReporter && !isTarget) {
        res.status(403).json({ error: 'Nie masz uprawnień do odwołania od tego zgłoszenia.' });
        return;
      }
      const prevHist = Array.isArray(reportDoc.data.resolutionHistory) ? reportDoc.data.resolutionHistory : [];
      const now = new Date();
      await commitFirestoreWrites(firebaseConfig, user.idToken, [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'circleReports', reportId),
            fields: toFirestoreFields({
              status: 'open',
              appealText,
              appealedAt: now,
              resolutionHistory: [
                ...prevHist,
                { status: 'appealed', actorId: user.uid, note: appealText, at: now.toISOString() },
              ],
              updatedAt: now,
            }),
          },
          updateMask: { fieldPaths: ['status', 'appealText', 'appealedAt', 'resolutionHistory', 'updatedAt'] },
        },
      ]);
      res.json({ ok: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/circles/:circleId/automations/check
  router.post('/:circleId/automations/check', async (req: RequestWithCircleUser, res: Response) => {
    try {
      const user = req.circleUser!;
      const circleId = sanitizeId(req.params.circleId);
      if (!circleId) {
        res.status(400).json({ error: 'Invalid circleId' });
        return;
      }
      const actorMem = await getFirestoreDoc(firebaseConfig, user.idToken, 'circleMembers', `${circleId}_${user.uid}`);
      if (!actorMem || !['owner', 'admin'].includes(String(actorMem.data.role))) {
        res.status(403).json({ error: 'Tylko właściciel lub admin może uruchomić automatyzacje.' });
        return;
      }
      const settingsDoc = await getFirestoreDoc(firebaseConfig, user.idToken, 'circleSettings', circleId);
      const days = Number((settingsDoc?.data?.automations as Record<string, unknown> | undefined)?.autoArchiveChannelsDays || 0);
      if (!days || days <= 0) {
        res.json({ ok: true, archivedCount: 0, message: 'Automatyczna archiwizacja jest wyłączona.' });
        return;
      }
      const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
      const channels = await runFirestoreQuery(firebaseConfig, user.idToken, {
        from: [{ collectionId: 'circleChannels' }],
        where: { fieldFilter: { field: { fieldPath: 'circleId' }, op: 'EQUAL', value: { stringValue: circleId } } },
        limit: 100,
      });
      const toArchive = channels.filter((c) => {
        if (c.data.archived || c.data.type !== 'custom') return false;
        const ts = c.data.updatedAt instanceof Date ? c.data.updatedAt.getTime() : Date.parse(String(c.data.updatedAt || ''));
        return Number.isFinite(ts) && ts < cutoff;
      });
      if (toArchive.length > 0) {
        await commitFirestoreWrites(
          firebaseConfig,
          user.idToken,
          toArchive.map((c) => ({
            update: {
              name: getFullDocumentName(firebaseConfig, 'circleChannels', c.id),
              fields: toFirestoreFields({ archived: true, updatedAt: new Date() }),
            },
            updateMask: { fieldPaths: ['archived', 'updatedAt'] },
          }))
        );
      }
      res.json({ ok: true, archivedCount: toArchive.length });
    } catch (err) {
      sendError(res, err);
    }
  });

  return router;
}
