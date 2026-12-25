import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  BADGE_RARITY_META,
  MAX_PINNED_BADGES,
  type BadgeAdminAuditLog,
  type BadgeCategory,
  type BadgeCollectionId,
  type BadgeMetricKey,
  type BadgeRarity,
  type BadgeSuspiciousFlag,
} from '../src/types/badges.ts';
import {
  evaluateAndPersistUserBadges,
  getUserBadgesView,
  loadEffectiveCatalog,
  parseStoredBadgeState,
} from './badgeEvaluator.ts';
import {
  commitFirestoreWrites,
  getFirestoreDoc,
  getFullDocumentName,
  runFirestoreQuery,
  toFirestoreFields,
  type FirestoreConfig,
  type FirestoreWrite,
} from './firestoreRest.ts';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const BOOTSTRAP_ADMIN_EMAIL = 'michalpaduch19@gmail.com';
const VALID_CATEGORIES = new Set<BadgeCategory>([
  'activity',
  'creativity',
  'community',
  'explorer',
  'mastery',
  'special',
  'secret',
  'seasonal',
]);
const VALID_RARITIES = new Set<BadgeRarity>([
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
]);
const VALID_COLLECTIONS = new Set<BadgeCollectionId>([
  'first_steps',
  'creative_soul',
  'community_builder',
  'vibely_explorer',
  'social_legend',
  'vibecircle_master',
  'hidden_treasures',
  'seasonal_collection',
  'anniversary_collection',
]);

interface VerifiedUser {
  uid: string;
  email: string;
  displayName: string;
  isPlatformAdmin: boolean;
  idToken: string;
}

interface RequestWithBadgeUser extends Request {
  badgeUser?: VerifiedUser;
}

function getFirebaseAdminAuth(projectId: string) {
  if (!getApps().length) {
    initializeApp({ projectId: projectId || undefined });
  }
  return getAuth(getApp());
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

export function createBadgeRouter(firebaseConfig: FirestoreConfig): Router {
  const router = Router();
  const adminAuth = getFirebaseAdminAuth(firebaseConfig.projectId);

  async function requireUser(req: RequestWithBadgeUser, res: Response, next: NextFunction) {
    try {
      const authHeader = String(req.headers.authorization || '');
      if (!authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Missing Authorization Bearer token' });
        return;
      }
      const idToken = authHeader.slice(7).trim();
      if (!idToken) {
        res.status(401).json({ error: 'Empty ID token' });
        return;
      }
      const decoded = await adminAuth.verifyIdToken(idToken);
      const uid = String(decoded.uid || '');
      const email = String(decoded.email || '').toLowerCase();
      const emailVerified = Boolean(decoded.email_verified);
      const adminDoc = emailVerified
        ? await getFirestoreDoc(firebaseConfig, idToken, 'admins', uid).catch(() => null)
        : null;
      req.badgeUser = {
        uid,
        email,
        displayName: String(decoded.name || email || uid),
        isPlatformAdmin: emailVerified && (email === BOOTSTRAP_ADMIN_EMAIL || Boolean(adminDoc)),
        idToken,
      };
      next();
    } catch {
      res.status(401).json({ error: 'Invalid or expired Firebase ID token' });
    }
  }

  function requireAdmin(req: RequestWithBadgeUser, res: Response, next: NextFunction) {
    if (!req.badgeUser?.isPlatformAdmin) {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    next();
  }

  router.use(requireUser);

  // GET /api/badges/catalog
  router.get('/catalog', async (req: RequestWithBadgeUser, res: Response) => {
    try {
      const user = req.badgeUser!;
      const catalog = await loadEffectiveCatalog(firebaseConfig, user.idToken);
      res.json(catalog);
    } catch (err) {
      console.error('[GET /api/badges/catalog]', err);
      res.status(500).json({ error: 'Failed to load badge catalog' });
    }
  });

  // GET /api/badges/user/:uid
  router.get('/user/:uid', async (req: RequestWithBadgeUser, res: Response) => {
    try {
      const user = req.badgeUser!;
      const targetUid = sanitizeId(req.params.uid);
      if (!targetUid) {
        res.status(400).json({ error: 'Invalid user ID' });
        return;
      }
      const payload = await getUserBadgesView({
        config: firebaseConfig,
        idToken: user.idToken,
        targetUid,
        isOwner: user.uid === targetUid || user.isPlatformAdmin,
      });
      res.json(payload);
    } catch (err) {
      console.error('[GET /api/badges/user/:uid]', err);
      res.status(500).json({ error: 'Failed to load user badges' });
    }
  });

  // POST /api/badges/evaluate (caller evaluates their own real activity)
  router.post('/evaluate', async (req: RequestWithBadgeUser, res: Response) => {
    try {
      const user = req.badgeUser!;
      const payload = await evaluateAndPersistUserBadges({
        config: firebaseConfig,
        idToken: user.idToken,
        uid: user.uid,
        isAdmin: user.isPlatformAdmin,
      });
      res.json(payload);
    } catch (err) {
      console.error('[POST /api/badges/evaluate]', err);
      res.status(500).json({ error: 'Failed to evaluate user badges' });
    }
  });

  // POST /api/badges/preferences (pin up to 6, favorites, public/hidden, muted notifications)
  router.post('/preferences', async (req: RequestWithBadgeUser, res: Response) => {
    try {
      const user = req.badgeUser!;
      const body = (req.body || {}) as Record<string, unknown>;

      const achDoc = await getFirestoreDoc(
        firebaseConfig,
        user.idToken,
        'profileAchievements',
        user.uid,
      ).catch(() => null);
      const state = parseStoredBadgeState(achDoc?.data ?? null);

      const cleanList = (val: unknown, max: number) => {
        if (!Array.isArray(val)) return null;
        const out: string[] = [];
        const seen = new Set<string>();
        for (const item of val) {
          const id = sanitizeId(item);
          if (id && !seen.has(id)) {
            seen.add(id);
            out.push(id);
          }
          if (out.length >= max) break;
        }
        return out;
      };

      const nextPinnedRaw = cleanList(body.pinnedBadgeIds, MAX_PINNED_BADGES);
      if (nextPinnedRaw !== null) {
        // Users can only pin badges they actually own!
        state.pinnedBadgeIds = nextPinnedRaw.filter((id) => state.records.has(id));
      }

      const nextFav = cleanList(body.favoriteBadgeIds, 100);
      if (nextFav !== null) {
        state.favoriteBadgeIds = nextFav;
      }

      const nextHidden = cleanList(body.hiddenBadgeIds, 250);
      if (nextHidden !== null) {
        state.hiddenBadgeIds = nextHidden;
      }

      if (typeof body.mutedNotifications === 'boolean') {
        state.mutedNotifications = body.mutedNotifications;
      }

      const writes: FirestoreWrite[] = [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'profileAchievements', user.uid),
            fields: toFirestoreFields({
              uid: user.uid,
              badgesV2: Array.from(state.records.values()),
              unlocked: Array.from(state.records.values()).map((r) => ({
                id: r.id,
                progress: r.progress,
                target: r.target,
                unlockedAt: r.unlockedAt,
              })),
              pinnedBadgeIds: state.pinnedBadgeIds,
              favoriteBadgeIds: state.favoriteBadgeIds,
              hiddenBadgeIds: state.hiddenBadgeIds,
              mutedNotifications: state.mutedNotifications,
              history: state.history,
              metrics: state.lastMetrics,
              evaluatedAt: state.evaluatedAt || new Date().toISOString(),
              unlockedCount: state.records.size,
            }),
          },
        },
      ];

      // Mirror pinnedBadgeIds onto userProfiles/{uid} so ProfileHeader2 reads it immediately
      if (nextPinnedRaw !== null) {
        writes.push({
          update: {
            name: getFullDocumentName(firebaseConfig, 'userProfiles', user.uid),
            fields: toFirestoreFields({
              uid: user.uid,
              pinnedAchievementIds: state.pinnedBadgeIds,
              updatedAt: new Date(),
            }),
          },
          updateMask: {
            fieldPaths: ['uid', 'pinnedAchievementIds', 'updatedAt'],
          },
        });
      }

      await commitFirestoreWrites(firebaseConfig, user.idToken, writes);
      res.json({
        ok: true,
        pinnedBadgeIds: state.pinnedBadgeIds,
        favoriteBadgeIds: state.favoriteBadgeIds,
        hiddenBadgeIds: state.hiddenBadgeIds,
        mutedNotifications: state.mutedNotifications,
      });
    } catch (err) {
      console.error('[POST /api/badges/preferences]', err);
      res.status(500).json({ error: 'Failed to update badge preferences' });
    }
  });

  // -------------------------------------------------------------------------
  // ADMIN ROUTES
  // -------------------------------------------------------------------------

  // GET /api/badges/admin/overview
  router.get('/admin/overview', requireAdmin, async (req: RequestWithBadgeUser, res: Response) => {
    try {
      const user = req.badgeUser!;
      const [{ badges, collections }, achDocs, auditDocs] = await Promise.all([
        loadEffectiveCatalog(firebaseConfig, user.idToken),
        runFirestoreQuery(firebaseConfig, user.idToken, {
          from: [{ collectionId: 'profileAchievements' }],
          limit: 500,
        }).catch(() => []),
        runFirestoreQuery(firebaseConfig, user.idToken, {
          from: [{ collectionId: 'vibeBadgeAuditLogs' }],
          limit: 120,
        }).catch(() => []),
      ]);

      const badgeStats: Record<string, { earnedCount: number }> = {};
      for (const b of badges) {
        badgeStats[b.id] = { earnedCount: 0 };
      }
      for (const doc of achDocs) {
        const parsed = parseStoredBadgeState(doc.data);
        for (const badgeId of parsed.records.keys()) {
          if (!badgeStats[badgeId]) badgeStats[badgeId] = { earnedCount: 0 };
          badgeStats[badgeId].earnedCount += 1;
        }
      }

      const auditLogs: BadgeAdminAuditLog[] = [];
      const suspiciousFlags: BadgeSuspiciousFlag[] = [];

      for (const doc of auditDocs) {
        const d = doc.data;
        const action = String(d.action || 'update_badge') as BadgeAdminAuditLog['action'];
        if (action === 'suspicious_flag') {
          suspiciousFlags.push({
            id: doc.id,
            uid: String(d.uid || d.targetUid || ''),
            reason: String(d.reason || d.details || ''),
            metricKey: String(d.metricKey || ''),
            observedCount: Number(d.observedCount || 0),
            windowMinutes: Number(d.windowMinutes || 10),
            detectedAt: String(d.detectedAt || d.createdAt || ''),
            resolved: Boolean(d.resolved),
          });
        }
        auditLogs.push({
          id: doc.id,
          action,
          actorId: String(d.actorId || ''),
          actorName: typeof d.actorName === 'string' ? d.actorName : undefined,
          targetUid: typeof d.targetUid === 'string' ? d.targetUid : undefined,
          badgeId: typeof d.badgeId === 'string' ? d.badgeId : undefined,
          collectionId: typeof d.collectionId === 'string' ? d.collectionId : undefined,
          reason: typeof d.reason === 'string' ? d.reason : undefined,
          details: typeof d.details === 'string' ? d.details : undefined,
          createdAt: String(d.createdAt || ''),
        });
      }

      auditLogs.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      suspiciousFlags.sort((a, b) => Date.parse(b.detectedAt) - Date.parse(a.detectedAt));

      res.json({
        totalCatalogBadges: badges.length,
        activeBadges: badges.filter((b) => b.isActive !== false).length,
        customBadges: badges.filter((b) => b.isCustom).length,
        seasonalBadges: badges.filter((b) => b.isSeasonal).length,
        collections,
        badgeStats,
        totalUsersEvaluated: achDocs.length,
        auditLogs: auditLogs.slice(0, 80),
        suspiciousFlags: suspiciousFlags.slice(0, 50),
      });
    } catch (err) {
      console.error('[GET /api/badges/admin/overview]', err);
      res.status(500).json({ error: 'Failed to load admin badge overview' });
    }
  });

  // POST /api/badges/admin/badge (create custom badge)
  router.post('/admin/badge', requireAdmin, async (req: RequestWithBadgeUser, res: Response) => {
    try {
      const user = req.badgeUser!;
      const body = (req.body || {}) as Record<string, unknown>;
      const name = sanitizeText(body.name, 60);
      const description = sanitizeText(body.description, 240);
      const conditionLabel = sanitizeText(body.conditionLabel, 120);
      const category = String(body.category || 'special') as BadgeCategory;
      const rarity = String(body.rarity || 'rare') as BadgeRarity;
      const collectionId = String(body.collectionId || 'anniversary_collection') as BadgeCollectionId;
      const metricKey = sanitizeText(body.metricKey, 64) as BadgeMetricKey;
      const target = Math.max(1, Math.min(1_000_000, Math.round(Number(body.target || 1))));
      const icon = sanitizeText(body.icon, 40) || 'Award';

      if (!name || !VALID_CATEGORIES.has(category) || !VALID_RARITIES.has(rarity) || !VALID_COLLECTIONS.has(collectionId)) {
        res.status(400).json({ error: 'Invalid badge fields' });
        return;
      }

      const id = sanitizeId(body.id) || `custom_${crypto.randomBytes(4).toString('hex')}`;
      const nowIso = new Date().toISOString();
      const logId = `log_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;

      const badgeDoc = {
        id,
        name,
        description: description || 'Wyjątkowa odznaka VibeBadges.',
        conditionLabel: conditionLabel || `Cel: ${target}`,
        icon,
        category,
        rarity,
        collectionId,
        metricKey: metricKey || 'manual_only',
        target,
        isSecret: Boolean(body.isSecret),
        isSeasonal: Boolean(body.isSeasonal),
        coreRequired: Boolean(body.coreRequired),
        isActive: body.isActive !== false,
        isCustom: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await commitFirestoreWrites(firebaseConfig, user.idToken, [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'vibeBadgesCatalog', id),
            fields: toFirestoreFields(badgeDoc),
          },
        },
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'vibeBadgeAuditLogs', logId),
            fields: toFirestoreFields({
              id: logId,
              action: 'create_badge',
              actorId: user.uid,
              actorName: user.displayName,
              badgeId: id,
              details: `Utworzono odznakę "${name}" (${BADGE_RARITY_META[rarity].label})`,
              createdAt: nowIso,
            }),
          },
        },
      ]);

      res.status(201).json({ ok: true, badge: badgeDoc });
    } catch (err) {
      console.error('[POST /api/badges/admin/badge]', err);
      res.status(500).json({ error: 'Failed to create badge' });
    }
  });

  // PATCH /api/badges/admin/badge/:id (edit badge override)
  router.patch('/admin/badge/:id', requireAdmin, async (req: RequestWithBadgeUser, res: Response) => {
    try {
      const user = req.badgeUser!;
      const id = sanitizeId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid badge ID' });
        return;
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const existing = await getFirestoreDoc(
        firebaseConfig,
        user.idToken,
        'vibeBadgesCatalog',
        id,
      ).catch(() => null);
      const nowIso = new Date().toISOString();
      const logId = `log_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;

      const patch: Record<string, unknown> = {
        ...(existing?.data ?? {}),
        id,
        updatedAt: nowIso,
      };
      if (typeof body.name === 'string' && body.name.trim()) patch.name = sanitizeText(body.name, 60);
      if (typeof body.description === 'string') patch.description = sanitizeText(body.description, 240);
      if (typeof body.conditionLabel === 'string') patch.conditionLabel = sanitizeText(body.conditionLabel, 120);
      if (typeof body.icon === 'string' && body.icon.trim()) patch.icon = sanitizeText(body.icon, 40);
      if (typeof body.category === 'string' && VALID_CATEGORIES.has(body.category as BadgeCategory)) {
        patch.category = body.category;
      }
      if (typeof body.rarity === 'string' && VALID_RARITIES.has(body.rarity as BadgeRarity)) {
        patch.rarity = body.rarity;
      }
      if (typeof body.collectionId === 'string' && VALID_COLLECTIONS.has(body.collectionId as BadgeCollectionId)) {
        patch.collectionId = body.collectionId;
      }
      if (typeof body.metricKey === 'string' && body.metricKey.trim()) {
        patch.metricKey = sanitizeText(body.metricKey, 64);
      }
      if (body.target !== undefined) {
        patch.target = Math.max(1, Math.min(1_000_000, Math.round(Number(body.target || 1))));
      }
      if (typeof body.isActive === 'boolean') patch.isActive = body.isActive;
      if (typeof body.isSeasonal === 'boolean') patch.isSeasonal = body.isSeasonal;
      if (typeof body.isSecret === 'boolean') patch.isSecret = body.isSecret;

      await commitFirestoreWrites(firebaseConfig, user.idToken, [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'vibeBadgesCatalog', id),
            fields: toFirestoreFields(patch),
          },
        },
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'vibeBadgeAuditLogs', logId),
            fields: toFirestoreFields({
              id: logId,
              action: 'update_badge',
              actorId: user.uid,
              actorName: user.displayName,
              badgeId: id,
              details: `Zaktualizowano ustawienia odznaki ${id}`,
              createdAt: nowIso,
            }),
          },
        },
      ]);

      res.json({ ok: true, badge: patch });
    } catch (err) {
      console.error('[PATCH /api/badges/admin/badge/:id]', err);
      res.status(500).json({ error: 'Failed to update badge' });
    }
  });

  // PATCH /api/badges/admin/collection/:id (enable/disable collection)
  router.patch('/admin/collection/:id', requireAdmin, async (req: RequestWithBadgeUser, res: Response) => {
    try {
      const user = req.badgeUser!;
      const id = sanitizeId(req.params.id) as BadgeCollectionId;
      if (!VALID_COLLECTIONS.has(id)) {
        res.status(400).json({ error: 'Invalid collection ID' });
        return;
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const isActive = body.isActive !== false;
      const nowIso = new Date().toISOString();
      const logId = `log_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;

      await commitFirestoreWrites(firebaseConfig, user.idToken, [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'vibeBadgeCollections', id),
            fields: toFirestoreFields({
              id,
              isActive,
              updatedAt: nowIso,
            }),
          },
        },
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'vibeBadgeAuditLogs', logId),
            fields: toFirestoreFields({
              id: logId,
              action: 'toggle_collection',
              actorId: user.uid,
              actorName: user.displayName,
              collectionId: id,
              details: `${isActive ? 'Włączono' : 'Wyłączono'} kolekcję ${id}`,
              createdAt: nowIso,
            }),
          },
        },
      ]);

      res.json({ ok: true, id, isActive });
    } catch (err) {
      console.error('[PATCH /api/badges/admin/collection/:id]', err);
      res.status(500).json({ error: 'Failed to update collection' });
    }
  });

  // POST /api/badges/admin/grant (manual grant with mandatory reason + audit trail)
  router.post('/admin/grant', requireAdmin, async (req: RequestWithBadgeUser, res: Response) => {
    try {
      const user = req.badgeUser!;
      const body = (req.body || {}) as Record<string, unknown>;
      const targetUid = sanitizeId(body.targetUid);
      const badgeId = sanitizeId(body.badgeId);
      const reason = sanitizeText(body.reason, 280);

      if (!targetUid || !badgeId) {
        res.status(400).json({ error: 'Valid targetUid and badgeId are required' });
        return;
      }
      if (reason.length < 5) {
        res.status(400).json({ error: 'Grant reason must be at least 5 characters' });
        return;
      }

      const [{ badges }, achDoc] = await Promise.all([
        loadEffectiveCatalog(firebaseConfig, user.idToken),
        getFirestoreDoc(firebaseConfig, user.idToken, 'profileAchievements', targetUid).catch(() => null),
      ]);
      const badgeDef = badges.find((b) => b.id === badgeId);
      if (!badgeDef) {
        res.status(404).json({ error: 'Badge not found' });
        return;
      }

      const state = parseStoredBadgeState(achDoc?.data ?? null);
      const nowIso = new Date().toISOString();
      state.records.set(badgeId, {
        id: badgeId,
        unlockedAt: nowIso,
        progress: badgeDef.target,
        target: badgeDef.target,
        source: 'manual',
        grantedBy: user.uid,
        grantReason: reason,
      });
      state.history.unshift({
        id: `hist_manual_${badgeId}_${crypto.randomBytes(3).toString('hex')}`,
        badgeId,
        badgeName: badgeDef.name,
        rarity: badgeDef.rarity,
        category: badgeDef.category,
        unlockedAt: nowIso,
        source: 'manual',
        reason,
      });
      state.history = state.history.slice(0, 120);

      const logId = `log_grant_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
      const notifId = `badge_manual_${targetUid}_${Date.now()}`;

      await commitFirestoreWrites(firebaseConfig, user.idToken, [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'profileAchievements', targetUid),
            fields: toFirestoreFields({
              uid: targetUid,
              badgesV2: Array.from(state.records.values()),
              unlocked: Array.from(state.records.values()).map((r) => ({
                id: r.id,
                progress: r.progress,
                target: r.target,
                unlockedAt: r.unlockedAt,
              })),
              pinnedBadgeIds: state.pinnedBadgeIds,
              favoriteBadgeIds: state.favoriteBadgeIds,
              hiddenBadgeIds: state.hiddenBadgeIds,
              mutedNotifications: state.mutedNotifications,
              history: state.history,
              metrics: state.lastMetrics,
              evaluatedAt: nowIso,
              unlockedCount: state.records.size,
              lastManualGrantAt: nowIso,
            }),
          },
        },
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'vibeBadgeAuditLogs', logId),
            fields: toFirestoreFields({
              id: logId,
              action: 'manual_grant',
              actorId: user.uid,
              actorName: user.displayName,
              targetUid,
              badgeId,
              reason,
              details: `Przyznano ręcznie "${badgeDef.name}" użytkownikowi ${targetUid}`,
              createdAt: nowIso,
            }),
          },
        },
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'notifications', notifId),
            fields: toFirestoreFields({
              userId: targetUid,
              actorId: user.uid,
              actorName: 'Administracja Vibely',
              type: 'system',
              message: `Otrzymałeś wyjątkową odznakę: ${badgeDef.name}! Powód: ${reason}`,
              read: false,
              createdAt: nowIso,
            }),
          },
        },
      ]);

      res.json({ ok: true, badgeId, targetUid, grantedAt: nowIso });
    } catch (err) {
      console.error('[POST /api/badges/admin/grant]', err);
      res.status(500).json({ error: 'Failed to grant badge' });
    }
  });

  // PATCH /api/badges/admin/flag/:id/resolve
  router.patch('/admin/flag/:id/resolve', requireAdmin, async (req: RequestWithBadgeUser, res: Response) => {
    try {
      const user = req.badgeUser!;
      const flagId = sanitizeId(req.params.id);
      if (!flagId) {
        res.status(400).json({ error: 'Invalid flag ID' });
        return;
      }
      const doc = await getFirestoreDoc(
        firebaseConfig,
        user.idToken,
        'vibeBadgeAuditLogs',
        flagId,
      ).catch(() => null);
      if (!doc) {
        res.status(404).json({ error: 'Flag not found' });
        return;
      }
      await commitFirestoreWrites(firebaseConfig, user.idToken, [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'vibeBadgeAuditLogs', flagId),
            fields: toFirestoreFields({
              ...doc.data,
              resolved: true,
              resolvedBy: user.uid,
              resolvedAt: new Date().toISOString(),
            }),
          },
        },
      ]);
      res.json({ ok: true, flagId });
    } catch (err) {
      console.error('[PATCH /api/badges/admin/flag/:id/resolve]', err);
      res.status(500).json({ error: 'Failed to resolve flag' });
    }
  });

  return router;
}
