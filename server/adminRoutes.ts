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
  runFirestoreChildQuery,
  runFirestoreCountAggregation,
  runFirestoreQuery,
  toFirestoreFields,
  type FirestoreConfig,
  type FirestoreDocResult,
  type FirestoreWrite,
} from './firestoreRest.ts';
import {
  buildPremiumEmailLogWrite,
  getEmailProviderConfig,
  isValidEmailAddress,
  parseEmailRecipientList,
  sanitizeEmailHtml,
  sendCustomOutboundEmail,
  sendPremiumTransactionalEmail,
} from './emailService.ts';
import {
  fetchStripeAccountSummary,
  getStripeLiveDiagnostics,
  getStripeServerConfig,
  REQUIRED_STRIPE_WEBHOOK_EVENTS,
  STRIPE_ACCOUNT_ID_REGEX,
  stripeApiRequest,
} from './stripeService.ts';

const BOOTSTRAP_ADMIN_EMAIL = 'michalpaduch19@gmail.com';
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

type ReportTargetType =
  | 'post'
  | 'clip'
  | 'moment'
  | 'comment'
  | 'poll'
  | 'user'
  | 'message'
  | 'security';

type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

type ModerationActionType =
  | 'warn'
  | 'restrict'
  | 'hide'
  | 'limit'
  | 'restore'
  | 'ban'
  | 'unban'
  | 'delete_content'
  | 'dismiss';

type AdminLogEventType =
  | 'grant_admin'
  | 'revoke_admin'
  | 'grant_moderator'
  | 'revoke_moderator'
  | 'delete_content'
  | 'delete_message'
  | 'restrict_account'
  | 'ban_account'
  | 'unban_account'
  | 'warn_account'
  | 'hide_content'
  | 'limit_content'
  | 'restore_content'
  | 'report_status_change'
  | 'dismiss_report'
  | 'premium_test_grant'
  | 'premium_test_revoke'
  | 'premium_catalog_update'
  | 'premium_trial_reminders_run'
  | 'stripe_connect_update'
  | 'admin_email_send';

interface VerifiedStaffContext {
  uid: string;
  email: string;
  emailVerified: boolean;
  isBootstrapAdmin: boolean;
  isAdmin: boolean;
  isModerator: boolean;
  canModerate: boolean;
  roleLabel: 'admin' | 'moderator' | 'member';
  idToken: string;
  verifiedAt: string;
}

interface RequestWithStaff extends Request {
  staff?: VerifiedStaffContext;
}

function makeDocId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

function sanitizeId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return SAFE_ID_REGEX.test(trimmed) ? trimmed : '';
}

function sanitizeNote(raw: unknown, maxLen = 400): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function asIsoString(val: unknown): string {
  if (typeof val === 'string' && val.trim()) return val;
  return new Date().toISOString();
}

function resolveAdminAppOrigin(req: Request): string {
  const configuredAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(configuredAppUrl)) {
    return configuredAppUrl;
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const forwardedHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim();
  const rawHost = forwardedHost || req.get('host') || 'localhost:3000';
  const safeHost = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost)
    ? rawHost
    : 'localhost:3000';
  const proto =
    forwardedProto === 'https' || forwardedProto === 'http'
      ? forwardedProto
      : safeHost.startsWith('localhost') || safeHost.startsWith('127.0.0.1')
      ? 'http'
      : 'https';
  return `${proto}://${safeHost}`;
}

function parseTargetType(raw: unknown): ReportTargetType {
  if (
    raw === 'post' ||
    raw === 'clip' ||
    raw === 'moment' ||
    raw === 'comment' ||
    raw === 'poll' ||
    raw === 'user' ||
    raw === 'message' ||
    raw === 'security'
  ) {
    return raw;
  }
  return 'post';
}

function parseReportStatus(raw: unknown): ReportStatus {
  if (raw === 'reviewing' || raw === 'resolved' || raw === 'dismissed') {
    return raw;
  }
  return 'open';
}

function mapReportDoc(docItem: FirestoreDocResult) {
  const d = docItem.data;
  return {
    id: docItem.id,
    reporterId: typeof d.reporterId === 'string' ? d.reporterId : '',
    targetType: parseTargetType(d.targetType),
    targetId: String(d.targetId || ''),
    targetAuthorId:
      typeof d.targetAuthorId === 'string' ? d.targetAuthorId : undefined,
    targetLabel: typeof d.targetLabel === 'string' ? d.targetLabel : undefined,
    targetSnippet:
      typeof d.targetSnippet === 'string' ? d.targetSnippet : undefined,
    screeningFlag:
      typeof d.screeningFlag === 'string' ? d.screeningFlag : undefined,
    reason: typeof d.reason === 'string' ? d.reason : 'other',
    details: typeof d.details === 'string' ? d.details : '',
    status: parseReportStatus(d.status),
    reviewedBy: typeof d.reviewedBy === 'string' ? d.reviewedBy : undefined,
    resolutionNote:
      typeof d.resolutionNote === 'string' ? d.resolutionNote : undefined,
    createdAt: asIsoString(d.createdAt),
    updatedAt: asIsoString(d.updatedAt),
  };
}

function mapModerationDoc(docItem: FirestoreDocResult) {
  const d = docItem.data;
  return {
    id: docItem.id,
    reportId: typeof d.reportId === 'string' ? d.reportId : undefined,
    targetType: parseTargetType(d.targetType),
    targetId: String(d.targetId || ''),
    targetAuthorId:
      typeof d.targetAuthorId === 'string' ? d.targetAuthorId : undefined,
    action: String(d.action || 'dismiss'),
    moderatorId: String(d.moderatorId || ''),
    actorRole:
      d.actorRole === 'admin' || d.actorRole === 'moderator'
        ? d.actorRole
        : undefined,
    notes: typeof d.notes === 'string' ? d.notes : '',
    createdAt: asIsoString(d.createdAt),
    updatedAt: asIsoString(d.updatedAt),
  };
}

function mapAdminLogDoc(docItem: FirestoreDocResult) {
  const d = docItem.data;
  const actorId = String(d.actorId || '');
  return {
    id: docItem.id,
    actorId,
    actorRole: d.actorRole === 'admin' ? 'admin' : 'moderator',
    eventType: String(d.eventType || 'report_status_change'),
    targetType: String(d.targetType || 'report'),
    targetId: String(d.targetId || ''),
    reportId: typeof d.reportId === 'string' ? d.reportId : undefined,
    summary: String(d.summary || ''),
    details: typeof d.details === 'string' ? d.details : undefined,
    verifiedBackend: Boolean(d.verifiedBackend),
    createdAt: asIsoString(d.createdAt),
  };
}

function mapRoleDoc(docItem: FirestoreDocResult, role: 'admin' | 'moderator') {
  const d = docItem.data;
  return {
    uid: String(d.uid || docItem.id),
    handle: String(d.handle || role),
    displayName: String(d.displayName || role),
    assignedBy: String(d.assignedBy || ''),
    role,
    createdAt: asIsoString(d.createdAt),
  };
}

function mapUserPublicDoc(docItem: FirestoreDocResult) {
  const d = docItem.data;
  return {
    uid: String(d.uid || docItem.id),
    displayName: String(d.displayName || 'Vibely User'),
    handle: String(d.handle || docItem.id.slice(0, 8)),
    bio: typeof d.bio === 'string' ? d.bio : '',
    avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : undefined,
    avatarPreset:
      typeof d.avatarPreset === 'string' ? d.avatarPreset : undefined,
    isPrivate: Boolean(d.isPrivate),
    safetyStatus:
      typeof d.safetyStatus === 'string' ? d.safetyStatus : 'good',
    warningCount: Number(d.warningCount || 0),
    safetyReason:
      typeof d.safetyReason === 'string' ? d.safetyReason : undefined,
    safetyUpdatedAt:
      typeof d.safetyUpdatedAt === 'string' ? d.safetyUpdatedAt : undefined,
    followersCount: Number(d.followersCount || 0),
    postsCount: Number(d.postsCount || 0),
    createdAt: asIsoString(d.createdAt),
    updatedAt: asIsoString(d.updatedAt),
  };
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match?.[1]?.trim() || null;
}

function handleApiError(res: Response, err: unknown) {
  if (err instanceof FirestoreRestError) {
    const status =
      err.statusCode === 401 || err.statusCode === 403 || err.statusCode === 404
        ? err.statusCode
        : err.statusCode >= 400 && err.statusCode < 500
        ? err.statusCode
        : 500;
    res.status(status).json({
      error: err.message,
      code: err.code,
    });
    return;
  }
  const msg = err instanceof Error ? err.message : 'Internal server error';
  res.status(500).json({ error: msg, code: 'INTERNAL_ERROR' });
}

function buildAdminLogWrite(params: {
  config: FirestoreConfig;
  staff: VerifiedStaffContext;
  eventType: AdminLogEventType;
  targetType:
    | ReportTargetType
    | 'role'
    | 'report'
    | 'premium'
    | 'mail';
  targetId: string;
  reportId?: string;
  summary: string;
  details?: string;
}): FirestoreWrite {
  const logId = makeDocId('alog');
  const fields: Record<string, unknown> = {
    actorId: params.staff.uid,
    actorRole: params.staff.isAdmin ? 'admin' : 'moderator',
    eventType: params.eventType,
    targetType: params.targetType,
    targetId: params.targetId.slice(0, 128) || 'target',
    ...(params.reportId ? { reportId: params.reportId.slice(0, 128) } : {}),
    summary: params.summary.slice(0, 240) || params.eventType,
    ...(params.details ? { details: params.details.slice(0, 500) } : {}),
    verifiedBackend: true,
  };
  return {
    currentDocument: { exists: false },
    update: {
      name: getFullDocumentName(params.config, 'adminLogs', logId),
      fields: toFirestoreFields(fields),
    },
    updateTransforms: [
      { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
    ],
  };
}

export function createAdminRouter(config: FirestoreConfig): Router {
  const router = Router();
  const isConfigured = Boolean(
    config.projectId && config.projectId !== 'remixed-project-id'
  );

  const adminApp = isConfigured
    ? getApps().length
      ? getApp()
      : initializeApp({ projectId: config.projectId })
    : null;
  const adminAuth = adminApp ? getAuth(adminApp) : null;

  async function resolveStaffSession(req: Request): Promise<VerifiedStaffContext> {
    if (!adminAuth || !isConfigured) {
      throw new FirestoreRestError(
        'Firebase project is not configured on backend',
        503,
        'FIREBASE_UNCONFIGURED'
      );
    }
    const idToken = extractBearerToken(req);
    if (!idToken) {
      throw new FirestoreRestError(
        'Missing Authorization Bearer token',
        401,
        'UNAUTHORIZED'
      );
    }

    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(idToken);
    } catch {
      throw new FirestoreRestError(
        'Invalid or expired Firebase ID token',
        401,
        'INVALID_TOKEN'
      );
    }

    const uid = decoded.uid;
    const email = (decoded.email || '').trim().toLowerCase();
    const emailVerified = Boolean(decoded.email_verified);
    if (!uid || !emailVerified) {
      return {
        uid: uid || '',
        email,
        emailVerified,
        isBootstrapAdmin: false,
        isAdmin: false,
        isModerator: false,
        canModerate: false,
        roleLabel: 'member',
        idToken,
        verifiedAt: new Date().toISOString(),
      };
    }

    const isBootstrapAdmin = email === BOOTSTRAP_ADMIN_EMAIL;
    const [adminDoc, modDoc] = await Promise.all([
      getFirestoreDoc(config, idToken, 'admins', uid).catch(() => null),
      getFirestoreDoc(config, idToken, 'moderators', uid).catch(() => null),
    ]);

    const isAdmin = isBootstrapAdmin || Boolean(adminDoc);
    const isModerator = isAdmin || Boolean(modDoc);
    const canModerate = isAdmin || isModerator;

    return {
      uid,
      email,
      emailVerified,
      isBootstrapAdmin,
      isAdmin,
      isModerator,
      canModerate,
      roleLabel: isAdmin ? 'admin' : isModerator ? 'moderator' : 'member',
      idToken,
      verifiedAt: new Date().toISOString(),
    };
  }

  async function requireStaff(
    req: RequestWithStaff,
    res: Response,
    next: NextFunction
  ) {
    try {
      const session = await resolveStaffSession(req);
      if (!session.emailVerified) {
        res.status(403).json({
          error: 'Verified email required for Admin Panel access.',
          code: 'EMAIL_NOT_VERIFIED',
        });
        return;
      }
      if (!session.canModerate) {
        res.status(403).json({
          error: 'Forbidden: Admin or Moderator role required.',
          code: 'STAFF_ROLE_REQUIRED',
        });
        return;
      }
      req.staff = session;
      next();
    } catch (err) {
      handleApiError(res, err);
    }
  }

  function requireAdmin(
    req: RequestWithStaff,
    res: Response,
    next: NextFunction
  ) {
    if (!req.staff?.isAdmin) {
      res.status(403).json({
        error: 'Forbidden: Administrator privileges required.',
        code: 'ADMIN_ROLE_REQUIRED',
      });
      return;
    }
    next();
  }

  async function resolveUserByIdentifier(
    idToken: string,
    identifier: string
  ): Promise<FirestoreDocResult | null> {
    const clean = identifier.trim();
    if (!clean) return null;
    if (!clean.startsWith('@') && SAFE_ID_REGEX.test(clean) && clean.length >= 16) {
      const byId = await getFirestoreDoc(config, idToken, 'users', clean).catch(
        () => null
      );
      if (byId) return byId;
    }

    const normalizedHandle = clean
      .replace(/^@+/, '')
      .toLowerCase()
      .replace(/[^a-z0-9_.]/g, '');
    if (!normalizedHandle) return null;

    const claim = await getFirestoreDoc(
      config,
      idToken,
      'usernames',
      normalizedHandle
    ).catch(() => null);
    if (claim && typeof claim.data.uid === 'string') {
      const targetUser = await getFirestoreDoc(
        config,
        idToken,
        'users',
        claim.data.uid
      ).catch(() => null);
      if (targetUser) return targetUser;
    }

    const matches = await runFirestoreQuery(config, idToken, {
      from: [{ collectionId: 'users' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'handle' },
          op: 'EQUAL',
          value: { stringValue: normalizedHandle },
        },
      },
      limit: 1,
    }).catch(() => []);

    return matches[0] || null;
  }

  // ---------------------------------------------------------------------------
  // GET /api/admin/session - Cryptographic Firebase ID Token + Role Check
  // ---------------------------------------------------------------------------
  router.get('/session', async (req, res) => {
    try {
      const session = await resolveStaffSession(req);
      let displayName: string | undefined;
      let handle: string | undefined;
      let avatarUrl: string | undefined;
      let avatarPreset: string | undefined;
      if (session.uid && session.canModerate) {
        const userDoc = await getFirestoreDoc(
          config,
          session.idToken,
          'users',
          session.uid
        ).catch(() => null);
        if (userDoc) {
          displayName =
            typeof userDoc.data.displayName === 'string' && userDoc.data.displayName.trim()
              ? userDoc.data.displayName.trim()
              : undefined;
          handle =
            typeof userDoc.data.handle === 'string' && userDoc.data.handle.trim()
              ? userDoc.data.handle.trim()
              : undefined;
          avatarUrl =
            typeof userDoc.data.avatarUrl === 'string' && userDoc.data.avatarUrl
              ? userDoc.data.avatarUrl
              : undefined;
          avatarPreset =
            typeof userDoc.data.avatarPreset === 'string' && userDoc.data.avatarPreset
              ? userDoc.data.avatarPreset
              : undefined;
        }
      }
      res.json({
        authenticated: true,
        uid: session.uid,
        email: session.email,
        emailVerified: session.emailVerified,
        ...(displayName ? { displayName } : {}),
        ...(handle ? { handle } : {}),
        ...(avatarUrl ? { avatarUrl } : {}),
        ...(avatarPreset ? { avatarPreset } : {}),
        isBootstrapAdmin: session.isBootstrapAdmin,
        isAdmin: session.isAdmin,
        isModerator: session.isModerator,
        canModerate: session.canModerate,
        roleLabel: session.roleLabel,
        verifiedBackend: true,
        verifiedAt: session.verifiedAt,
        projectId: config.projectId,
        databaseId: config.firestoreDatabaseId || '(default)',
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // GET /api/admin/dashboard - Live Statistics from Firestore
  // ---------------------------------------------------------------------------
  router.get('/dashboard', requireStaff, async (req: RequestWithStaff, res) => {
    try {
      const staff = req.staff!;
      const countStatus = (status: ReportStatus) =>
        runFirestoreCountAggregation(config, staff.idToken, {
          from: [{ collectionId: 'reports' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'status' },
              op: 'EQUAL',
              value: { stringValue: status },
            },
          },
        }).catch(() => null);

      const [
        reportsDocs,
        modDocs,
        modRoleDocs,
        adminRoleDocs,
        adminLogDocs,
        totalReportsAgg,
        openReportsAgg,
        reviewingReportsAgg,
        resolvedReportsAgg,
        dismissedReportsAgg,
        totalModAgg,
        totalAdminLogsAgg,
        totalUsersAgg,
        totalPostsAgg,
        totalClipsAgg,
        totalMomentsAgg,
        usersSampleDocs,
      ] = await Promise.all([
        runFirestoreQuery(config, staff.idToken, {
          from: [{ collectionId: 'reports' }],
          orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
          limit: 60,
        }).catch(() =>
          runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId: 'reports' }],
            limit: 60,
          })
        ),
        runFirestoreQuery(config, staff.idToken, {
          from: [{ collectionId: 'moderation' }],
          orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
          limit: 60,
        }).catch(() =>
          runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId: 'moderation' }],
            limit: 60,
          })
        ),
        staff.isAdmin
          ? runFirestoreQuery(config, staff.idToken, {
              from: [{ collectionId: 'moderators' }],
              limit: 50,
            }).catch(() => [])
          : Promise.resolve([]),
        staff.isAdmin
          ? runFirestoreQuery(config, staff.idToken, {
              from: [{ collectionId: 'admins' }],
              limit: 50,
            }).catch(() => [])
          : Promise.resolve([]),
        staff.isAdmin
          ? runFirestoreQuery(config, staff.idToken, {
              from: [{ collectionId: 'adminLogs' }],
              orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
              limit: 40,
            }).catch(() =>
              runFirestoreQuery(config, staff.idToken, {
                from: [{ collectionId: 'adminLogs' }],
                limit: 40,
              }).catch(() => [])
            )
          : Promise.resolve([]),
        runFirestoreCountAggregation(config, staff.idToken, {
          from: [{ collectionId: 'reports' }],
        }).catch(() => null),
        countStatus('open'),
        countStatus('reviewing'),
        countStatus('resolved'),
        countStatus('dismissed'),
        runFirestoreCountAggregation(config, staff.idToken, {
          from: [{ collectionId: 'moderation' }],
        }).catch(() => null),
        staff.isAdmin
          ? runFirestoreCountAggregation(config, staff.idToken, {
              from: [{ collectionId: 'adminLogs' }],
            }).catch(() => null)
          : Promise.resolve(null),
        runFirestoreCountAggregation(config, staff.idToken, {
          from: [{ collectionId: 'users' }],
        }).catch(() => null),
        runFirestoreCountAggregation(config, staff.idToken, {
          from: [{ collectionId: 'posts' }],
        }).catch(() => null),
        runFirestoreCountAggregation(config, staff.idToken, {
          from: [{ collectionId: 'clips' }],
        }).catch(() => null),
        runFirestoreCountAggregation(config, staff.idToken, {
          from: [{ collectionId: 'moments' }],
        }).catch(() => null),
        runFirestoreQuery(config, staff.idToken, {
          from: [{ collectionId: 'users' }],
          limit: 150,
        }).catch(() => []),
      ]);

      const reports = reportsDocs.map(mapReportDoc);
      const modActions = modDocs.map(mapModerationDoc);

      const sampleByStatus: Record<ReportStatus, number> = {
        open: 0,
        reviewing: 0,
        resolved: 0,
        dismissed: 0,
      };
      const byTargetType: Record<ReportTargetType, number> = {
        post: 0,
        comment: 0,
        user: 0,
        clip: 0,
        moment: 0,
        poll: 0,
        message: 0,
        security: 0,
      };
      const byReason: Record<string, number> = {};

      for (const rep of reports) {
        sampleByStatus[rep.status] += 1;
        byTargetType[rep.targetType] += 1;
        byReason[rep.reason] = (byReason[rep.reason] || 0) + 1;
      }

      const byStatus: Record<ReportStatus, number> = {
        open: openReportsAgg ?? sampleByStatus.open,
        reviewing: reviewingReportsAgg ?? sampleByStatus.reviewing,
        resolved: resolvedReportsAgg ?? sampleByStatus.resolved,
        dismissed: dismissedReportsAgg ?? sampleByStatus.dismissed,
      };

      const safetyBreakdown: Record<'good' | 'warned' | 'restricted' | 'banned', number> = {
        good: 0,
        warned: 0,
        restricted: 0,
        banned: 0,
      };
      for (const userDoc of usersSampleDocs) {
        const s = String(userDoc.data.safetyStatus || 'good');
        if (s === 'warned' || s === 'restricted' || s === 'banned') {
          safetyBreakdown[s] += 1;
        } else {
          safetyBreakdown.good += 1;
        }
      }

      const dayBuckets: Array<{
        date: string;
        reports: number;
        actions: number;
      }> = [];
      const dayMap = new Map<string, { reports: number; actions: number }>();
      for (let i = 6; i >= 0; i -= 1) {
        const dt = new Date(Date.now() - i * 86_400_000);
        const key = dt.toISOString().slice(0, 10);
        const entry = { reports: 0, actions: 0 };
        dayMap.set(key, entry);
        dayBuckets.push({ date: key, reports: 0, actions: 0 });
      }
      for (const rep of reports) {
        const key = rep.createdAt.slice(0, 10);
        const bucket = dayMap.get(key);
        if (bucket) bucket.reports += 1;
      }
      for (const act of modActions) {
        const key = act.createdAt.slice(0, 10);
        const bucket = dayMap.get(key);
        if (bucket) bucket.actions += 1;
      }
      for (const row of dayBuckets) {
        const bucket = dayMap.get(row.date);
        if (bucket) {
          row.reports = bucket.reports;
          row.actions = bucket.actions;
        }
      }

      res.json({
        totals: {
          totalReports: totalReportsAgg ?? reports.length,
          openReports: byStatus.open,
          reviewingReports: byStatus.reviewing,
          resolvedReports: byStatus.resolved,
          dismissedReports: byStatus.dismissed,
          totalModerationActions: totalModAgg ?? modActions.length,
          totalAdminLogs: totalAdminLogsAgg ?? adminLogDocs.length,
          totalUsers: totalUsersAgg ?? usersSampleDocs.length,
          moderatorsCount: modRoleDocs.length,
          adminsCount:
            adminRoleDocs.length +
            (staff.isBootstrapAdmin &&
            !adminRoleDocs.some((docItem) => docItem.id === staff.uid)
              ? 1
              : 0),
        },
        platformStats: {
          totalUsers: totalUsersAgg ?? usersSampleDocs.length,
          totalPosts: totalPostsAgg ?? 0,
          totalClips: totalClipsAgg ?? 0,
          totalMoments: totalMomentsAgg ?? 0,
          safetyBreakdown,
        },
        byStatus,
        byTargetType,
        byReason,
        dailySeries: dayBuckets,
        recentReports: reports.slice(0, 5),
        recentActions: modActions.slice(0, 5),
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // GET /api/admin/reports - Filtered & Searchable Moderation Queue
  // ---------------------------------------------------------------------------
  router.get('/reports', requireStaff, async (req: RequestWithStaff, res) => {
    try {
      const staff = req.staff!;
      const statusFilter =
        typeof req.query.status === 'string' ? req.query.status : 'all';
      const targetFilter =
        typeof req.query.targetType === 'string' ? req.query.targetType : 'all';
      const reasonFilter =
        typeof req.query.reason === 'string' ? req.query.reason : 'all';
      const search =
        typeof req.query.search === 'string'
          ? req.query.search.trim().toLowerCase()
          : '';
      const sortMode =
        typeof req.query.sort === 'string' ? req.query.sort : 'newest';

      const docs = await runFirestoreQuery(config, staff.idToken, {
        from: [{ collectionId: 'reports' }],
        orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
        limit: 180,
      }).catch(() =>
        runFirestoreQuery(config, staff.idToken, {
          from: [{ collectionId: 'reports' }],
          limit: 180,
        })
      );

      let reports = docs.map(mapReportDoc);

      if (statusFilter !== 'all') {
        reports = reports.filter((r) => r.status === statusFilter);
      }
      if (targetFilter !== 'all') {
        reports = reports.filter((r) => r.targetType === targetFilter);
      }
      if (reasonFilter !== 'all') {
        reports = reports.filter((r) => r.reason === reasonFilter);
      }
      if (search) {
        reports = reports.filter((r) => {
          const hay = [
            r.id,
            r.targetId,
            r.targetType,
            r.targetLabel || '',
            r.targetSnippet || '',
            r.targetAuthorId || '',
            r.reporterId,
            r.reason,
            r.details,
            r.screeningFlag || '',
            r.resolutionNote || '',
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(search);
        });
      }

      if (sortMode === 'oldest') {
        reports.sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      } else if (sortMode === 'open_first') {
        const weight: Record<ReportStatus, number> = {
          open: 0,
          reviewing: 1,
          resolved: 2,
          dismissed: 3,
        };
        reports.sort((a, b) => {
          const diff = weight[a.status] - weight[b.status];
          if (diff !== 0) return diff;
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });
      } else {
        reports.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }

      res.json({ reports, totalCount: reports.length });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // GET /api/admin/target-preview - Inspect Reported Entity (Privacy-Scoped DMs)
  // ---------------------------------------------------------------------------
  router.get(
    '/target-preview',
    requireStaff,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const targetType = parseTargetType(req.query.targetType);
        const targetId = sanitizeId(req.query.targetId);
        const reportId = sanitizeId(req.query.reportId);

        if (!targetId) {
          res.status(400).json({ error: 'Invalid targetId' });
          return;
        }

        if (targetType === 'security') {
          res.json({
            exists: true,
            targetType,
            targetId,
            title: 'Platform Safety / Security Incident',
            body: targetId,
          });
          return;
        }

        // Direct Message privacy policy: staff can ONLY fetch a message tied to an existing report.
        if (targetType === 'message') {
          if (!reportId) {
            res.status(403).json({
              error:
                'Direct message inspection requires an active reportId reference per privacy policy.',
              code: 'MESSAGE_REPORT_REQUIRED',
            });
            return;
          }
          const reportDoc = await getFirestoreDoc(
            config,
            staff.idToken,
            'reports',
            reportId
          );
          if (
            !reportDoc ||
            reportDoc.data.targetType !== 'message' ||
            reportDoc.data.targetId !== targetId
          ) {
            res.status(403).json({
              error:
                'Direct message inspection denied: report reference mismatch.',
              code: 'MESSAGE_PRIVACY_POLICY',
            });
            return;
          }
        }

        const colMap: Record<Exclude<ReportTargetType, 'security'>, string> = {
          post: 'posts',
          clip: 'clips',
          moment: 'moments',
          comment: 'comments',
          poll: 'clipPolls',
          user: 'users',
          message: 'messages',
        };

        let targetDoc = await getFirestoreDoc(
          config,
          staff.idToken,
          colMap[targetType],
          targetId
        );
        if (!targetDoc && targetType === 'comment') {
          targetDoc = await getFirestoreDoc(
            config,
            staff.idToken,
            'clipComments',
            targetId
          );
        }

        if (!targetDoc) {
          res.json({ exists: false, targetType, targetId });
          return;
        }

        const d = targetDoc.data;
        if (targetType === 'user') {
          res.json({
            exists: true,
            targetType,
            targetId,
            authorId: targetId,
            authorHandle: String(d.handle || ''),
            authorName: String(d.displayName || ''),
            body: String(d.bio || ''),
            safetyStatus: String(d.safetyStatus || 'good'),
            warningCount: Number(d.warningCount || 0),
            safetyReason:
              typeof d.safetyReason === 'string' ? d.safetyReason : undefined,
          });
          return;
        }

        if (targetType === 'message') {
          res.json({
            exists: true,
            targetType,
            targetId,
            privacyScoped: true,
            authorId: String(d.senderId || ''),
            recipientId: String(d.recipientId || ''),
            body: String(d.body || ''),
            createdAt: asIsoString(d.createdAt),
          });
          return;
        }

        if (targetType === 'poll') {
          const opts = Array.isArray(d.options)
            ? d.options
                .map((o) =>
                  o && typeof o === 'object'
                    ? String((o as Record<string, unknown>).label || '')
                    : ''
                )
                .filter(Boolean)
                .join(' / ')
            : '';
          res.json({
            exists: true,
            targetType,
            targetId,
            authorId: String(d.authorId || ''),
            title: String(d.question || 'Clip Poll'),
            body: opts,
            moderationStatus: String(d.moderationStatus || 'active'),
          });
          return;
        }

        res.json({
          exists: true,
          targetType,
          targetId,
          authorId: String(d.authorId || ''),
          authorHandle: String(d.authorHandle || ''),
          authorName: String(d.authorName || ''),
          title: typeof d.title === 'string' ? d.title : undefined,
          body: String(d.content ?? d.description ?? d.text ?? ''),
          mediaUrl:
            typeof d.posterUrl === 'string' && d.posterUrl
              ? d.posterUrl
              : typeof d.mediaUrl === 'string' && d.mediaUrl
              ? d.mediaUrl
              : undefined,
          visibility: typeof d.visibility === 'string' ? d.visibility : undefined,
          moderationStatus: String(d.moderationStatus || 'active'),
          createdAt: asIsoString(d.createdAt),
        });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  // ---------------------------------------------------------------------------
  // POST /api/admin/reports/:reportId/status - Update Report Workflow Status
  // ---------------------------------------------------------------------------
  router.post(
    '/reports/:reportId/status',
    requireStaff,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const reportId = sanitizeId(req.params.reportId);
        const status = parseReportStatus(req.body?.status);
        const note = sanitizeNote(req.body?.note, 400);

        if (!reportId) {
          res.status(400).json({ error: 'Invalid reportId' });
          return;
        }

        const existingReport = await getFirestoreDoc(
          config,
          staff.idToken,
          'reports',
          reportId
        );
        if (!existingReport) {
          res.status(404).json({ error: 'Report not found' });
          return;
        }

        const updateFields: Record<string, unknown> = {
          status,
          reviewedBy: staff.uid,
          ...(note ? { resolutionNote: note } : {}),
        };
        const fieldPaths = ['status', 'reviewedBy', 'updatedAt'];
        if (note) fieldPaths.push('resolutionNote');

        const writes: FirestoreWrite[] = [
          {
            currentDocument: { exists: true },
            update: {
              name: getFullDocumentName(config, 'reports', reportId),
              fields: toFirestoreFields(updateFields),
            },
            updateMask: { fieldPaths },
            updateTransforms: [
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          },
          buildAdminLogWrite({
            config,
            staff,
            eventType: 'report_status_change',
            targetType: 'report',
            targetId: reportId,
            reportId,
            summary: `Updated report ${reportId} status to ${status}`,
            details: note || undefined,
          }),
        ];

        await commitFirestoreWrites(config, staff.idToken, writes);
        res.json({ ok: true, reportId, status });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  // ---------------------------------------------------------------------------
  // POST /api/admin/moderate - Atomic Policy Moderation Decision + Audit Logs
  // ---------------------------------------------------------------------------
  router.post('/moderate', requireStaff, async (req: RequestWithStaff, res) => {
    try {
      const staff = req.staff!;
      const reportId = sanitizeId(req.body?.reportId);
      const targetType = parseTargetType(req.body?.targetType);
      const targetId = sanitizeId(req.body?.targetId);
      const action = String(req.body?.action || '') as ModerationActionType;
      const notes = sanitizeNote(req.body?.notes, 400);
      let resolvedAuthorId = sanitizeId(req.body?.targetAuthorId);

      const allowedActions: ModerationActionType[] = [
        'warn',
        'restrict',
        'hide',
        'limit',
        'restore',
        'ban',
        'unban',
        'dismiss',
      ];
      if (!targetId || !allowedActions.includes(action)) {
        res.status(400).json({ error: 'Invalid targetId or moderation action' });
        return;
      }

      if ((action === 'ban' || action === 'unban') && !staff.isAdmin) {
        res.status(403).json({
          error: 'Only verified administrators can ban or unban accounts.',
          code: 'ADMIN_ROLE_REQUIRED',
        });
        return;
      }

      const writes: FirestoreWrite[] = [];

      if (
        (targetType === 'post' ||
          targetType === 'clip' ||
          targetType === 'moment') &&
        (action === 'hide' || action === 'limit' || action === 'restore')
      ) {
        const col =
          targetType === 'clip'
            ? 'clips'
            : targetType === 'moment'
            ? 'moments'
            : 'posts';
        const targetDoc = await getFirestoreDoc(
          config,
          staff.idToken,
          col,
          targetId
        );
        if (targetDoc) {
          if (!resolvedAuthorId && typeof targetDoc.data.authorId === 'string') {
            resolvedAuthorId = sanitizeId(targetDoc.data.authorId);
          }
          const currentVis =
            typeof targetDoc.data.visibility === 'string'
              ? targetDoc.data.visibility
              : 'space';
          const prevVis =
            typeof targetDoc.data.previousVisibility === 'string'
              ? targetDoc.data.previousVisibility
              : undefined;

          if (action === 'hide') {
            writes.push({
              currentDocument: { exists: true },
              update: {
                name: getFullDocumentName(config, col, targetId),
                fields: toFirestoreFields({
                  moderationStatus: 'hidden',
                  previousVisibility: prevVis || currentVis,
                  visibility: 'draft',
                  sensitiveReason: (notes || 'hidden_by_moderator').slice(
                    0,
                    160
                  ),
                  moderatedBy: staff.uid,
                }),
              },
              updateMask: {
                fieldPaths: [
                  'moderationStatus',
                  'previousVisibility',
                  'visibility',
                  'sensitiveReason',
                  'moderatedAt',
                  'moderatedBy',
                  'updatedAt',
                ],
              },
              updateTransforms: [
                { fieldPath: 'moderatedAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            });
          } else if (action === 'limit') {
            writes.push({
              currentDocument: { exists: true },
              update: {
                name: getFullDocumentName(config, col, targetId),
                fields: toFirestoreFields({
                  moderationStatus: 'limited',
                  sensitiveReason: (notes || 'limited_by_moderator').slice(
                    0,
                    160
                  ),
                  moderatedBy: staff.uid,
                }),
              },
              updateMask: {
                fieldPaths: [
                  'moderationStatus',
                  'sensitiveReason',
                  'moderatedAt',
                  'moderatedBy',
                  'updatedAt',
                ],
              },
              updateTransforms: [
                { fieldPath: 'moderatedAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            });
          } else {
            const restoredVis =
              prevVis && prevVis !== 'draft'
                ? prevVis
                : currentVis === 'draft' && prevVis
                ? prevVis
                : currentVis === 'draft'
                ? 'space'
                : currentVis;
            writes.push({
              currentDocument: { exists: true },
              update: {
                name: getFullDocumentName(config, col, targetId),
                fields: toFirestoreFields({
                  moderationStatus: 'active',
                  visibility: restoredVis,
                  moderatedBy: staff.uid,
                }),
              },
              updateMask: {
                fieldPaths: [
                  'moderationStatus',
                  'visibility',
                  'previousVisibility',
                  'sensitiveReason',
                  'moderatedAt',
                  'moderatedBy',
                  'updatedAt',
                ],
              },
              updateTransforms: [
                { fieldPath: 'moderatedAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            });
          }
        }
      } else if (
        (targetType === 'comment' || targetType === 'poll') &&
        (action === 'hide' || action === 'limit' || action === 'restore')
      ) {
        let col = targetType === 'poll' ? 'clipPolls' : 'comments';
        let targetDoc = await getFirestoreDoc(
          config,
          staff.idToken,
          col,
          targetId
        );
        if (!targetDoc && targetType === 'comment') {
          col = 'clipComments';
          targetDoc = await getFirestoreDoc(
            config,
            staff.idToken,
            col,
            targetId
          );
        }
        if (targetDoc) {
          if (!resolvedAuthorId && typeof targetDoc.data.authorId === 'string') {
            resolvedAuthorId = sanitizeId(targetDoc.data.authorId);
          }
          const isRestore = action === 'restore';
          const fields: Record<string, unknown> = {
            moderationStatus:
              action === 'hide'
                ? 'hidden'
                : action === 'limit'
                ? 'limited'
                : 'active',
            moderatedBy: staff.uid,
            ...(isRestore
              ? {}
              : {
                  sensitiveReason: (notes || 'moderated_by_staff').slice(0, 160),
                }),
          };
          writes.push({
            currentDocument: { exists: true },
            update: {
              name: getFullDocumentName(config, col, targetId),
              fields: toFirestoreFields(fields),
            },
            updateMask: {
              fieldPaths: [
                'moderationStatus',
                'sensitiveReason',
                'moderatedAt',
                'moderatedBy',
                'updatedAt',
              ],
            },
            updateTransforms: [
              { fieldPath: 'moderatedAt', setToServerValue: 'REQUEST_TIME' },
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          });
        }
      }

      const userTargetId = targetType === 'user' ? targetId : resolvedAuthorId;
      if (
        userTargetId &&
        (action === 'warn' ||
          action === 'restrict' ||
          action === 'ban' ||
          action === 'unban' ||
          (targetType === 'user' && action === 'restore'))
      ) {
        if (userTargetId === staff.uid) {
          res.status(400).json({
            error: 'Staff cannot apply account sanctions to their own account.',
          });
          return;
        }
        const [adminTargetDoc, modTargetDoc, userDoc] = await Promise.all([
          getFirestoreDoc(config, staff.idToken, 'admins', userTargetId).catch(
            () => null
          ),
          getFirestoreDoc(
            config,
            staff.idToken,
            'moderators',
            userTargetId
          ).catch(() => null),
          getFirestoreDoc(config, staff.idToken, 'users', userTargetId),
        ]);
        if (adminTargetDoc) {
          res.status(403).json({
            error: 'Cannot apply moderation sanctions to an administrator.',
          });
          return;
        }
        if (modTargetDoc && !staff.isAdmin) {
          res.status(403).json({
            error: 'Moderators cannot apply sanctions to other moderators.',
          });
          return;
        }
        if (userDoc) {
          const currentStatus = String(userDoc.data.safetyStatus || 'good');
          const currentWarnings = Number(userDoc.data.warningCount || 0);
          if (currentStatus === 'banned' && !staff.isAdmin) {
            res.status(403).json({
              error: 'Only administrators can modify banned accounts.',
            });
            return;
          }

          let nextStatus = currentStatus;
          let nextWarnings = currentWarnings;
          let nextReason: string | undefined;

          if (action === 'warn') {
            nextStatus =
              currentStatus === 'banned'
                ? 'banned'
                : currentStatus === 'restricted'
                ? 'restricted'
                : 'warned';
            nextWarnings = currentWarnings + 1;
            nextReason = (notes || 'community_guidelines_warning').slice(0, 200);
          } else if (action === 'restrict') {
            nextStatus = 'restricted';
            nextReason = (notes || 'account_restricted_by_policy').slice(0, 200);
          } else if (action === 'ban') {
            nextStatus = 'banned';
            nextReason = (notes || 'account_suspended_by_moderation').slice(
              0,
              200
            );
          } else {
            nextStatus = 'good';
            nextReason = undefined;
          }

          writes.push({
            currentDocument: { exists: true },
            update: {
              name: getFullDocumentName(config, 'users', userTargetId),
              fields: toFirestoreFields({
                safetyStatus: nextStatus,
                warningCount: nextWarnings,
                ...(nextReason ? { safetyReason: nextReason } : {}),
              }),
            },
            updateMask: {
              fieldPaths: [
                'safetyStatus',
                'warningCount',
                'safetyReason',
                'safetyUpdatedAt',
                'updatedAt',
              ],
            },
            updateTransforms: [
              {
                fieldPath: 'safetyUpdatedAt',
                setToServerValue: 'REQUEST_TIME',
              },
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          });
        }
      }

      if (reportId) {
        const nextReportStatus: ReportStatus =
          action === 'dismiss' ? 'dismissed' : 'resolved';
        writes.push({
          currentDocument: { exists: true },
          update: {
            name: getFullDocumentName(config, 'reports', reportId),
            fields: toFirestoreFields({
              status: nextReportStatus,
              reviewedBy: staff.uid,
              ...(notes ? { resolutionNote: notes } : {}),
            }),
          },
          updateMask: {
            fieldPaths: notes
              ? ['status', 'reviewedBy', 'resolutionNote', 'updatedAt']
              : ['status', 'reviewedBy', 'updatedAt'],
          },
          updateTransforms: [
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        });
      }

      const modId = makeDocId('mod');
      writes.push({
        currentDocument: { exists: false },
        update: {
          name: getFullDocumentName(config, 'moderation', modId),
          fields: toFirestoreFields({
            ...(reportId ? { reportId } : {}),
            targetType,
            targetId,
            ...(resolvedAuthorId ? { targetAuthorId: resolvedAuthorId } : {}),
            action,
            moderatorId: staff.uid,
            actorRole: staff.isAdmin ? 'admin' : 'moderator',
            ...(notes ? { notes } : {}),
          }),
        },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      });

      const eventTypeMap: Record<ModerationActionType, AdminLogEventType> = {
        warn: 'warn_account',
        restrict: 'restrict_account',
        hide: 'hide_content',
        limit: 'limit_content',
        restore: 'restore_content',
        ban: 'ban_account',
        unban: 'unban_account',
        delete_content: 'delete_content',
        dismiss: 'dismiss_report',
      };

      writes.push(
        buildAdminLogWrite({
          config,
          staff,
          eventType: eventTypeMap[action],
          targetType,
          targetId,
          reportId: reportId || undefined,
          summary: `${action} on ${targetType}:${targetId}`,
          details: notes || undefined,
        })
      );

      await commitFirestoreWrites(config, staff.idToken, writes);

      // Best-effort user notification for moderation actions
      if (
        resolvedAuthorId &&
        resolvedAuthorId !== staff.uid &&
        (action === 'warn' ||
          action === 'restrict' ||
          action === 'ban' ||
          action === 'hide' ||
          action === 'limit')
      ) {
        const titleMap: Record<string, string> = {
          ban: 'Your Vibely account has been suspended by moderation.',
          restrict:
            'Your Vibely account interactions were limited per Community Guidelines.',
          warn: 'You received a moderation warning regarding Vibely Community Guidelines.',
          hide: 'One of your posts, clips, or comments was hidden by moderation.',
          limit: 'One of your items was marked as sensitive by moderation.',
        };
        const notifId = makeDocId('notif');
        await commitFirestoreWrites(config, staff.idToken, [
          {
            currentDocument: { exists: false },
            update: {
              name: getFullDocumentName(config, 'notifications', notifId),
              fields: toFirestoreFields({
                recipientId: resolvedAuthorId,
                actorId: staff.uid,
                actorName: 'Vibely Safety',
                type: 'system',
                entityType: 'system',
                ...(notes ? { previewText: notes.slice(0, 160) } : {}),
                title: (titleMap[action] || titleMap.warn).slice(0, 120),
                read: false,
              }),
            },
            updateTransforms: [
              { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          },
        ]).catch(() => {
          // Non-fatal notification failure
        });
      }

      const nowIso = new Date().toISOString();
      res.json({
        record: {
          id: modId,
          reportId: reportId || undefined,
          targetType,
          targetId,
          targetAuthorId: resolvedAuthorId || undefined,
          action,
          moderatorId: staff.uid,
          actorRole: staff.isAdmin ? 'admin' : 'moderator',
          notes,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // POST /api/admin/content/delete - Policy Deletion of Reported Content
  // ---------------------------------------------------------------------------
  router.post(
    '/content/delete',
    requireStaff,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const targetType = parseTargetType(req.body?.targetType);
        const targetId = sanitizeId(req.body?.targetId);
        const reportId = sanitizeId(req.body?.reportId);
        const reason = sanitizeNote(req.body?.reason, 400);

        if (
          !targetId ||
          targetType === 'user' ||
          targetType === 'security'
        ) {
          res.status(400).json({ error: 'Invalid content target for deletion' });
          return;
        }
        if (reason.length < 3) {
          res.status(400).json({
            error: 'Policy justification note is required before deleting content.',
          });
          return;
        }
        if (targetType === 'message' && !staff.isAdmin) {
          res.status(403).json({
            error:
              'Only administrators can delete reported direct messages under privacy policy.',
            code: 'ADMIN_ROLE_REQUIRED',
          });
          return;
        }
        if (targetType === 'message') {
          if (!reportId) {
            res.status(400).json({
              error: 'A valid reportId is required to delete a reported direct message.',
            });
            return;
          }
          const reportDoc = await getFirestoreDoc(config, staff.idToken, 'reports', reportId);
          if (
            !reportDoc ||
            reportDoc.data.targetType !== 'message' ||
            reportDoc.data.targetId !== targetId
          ) {
            res.status(403).json({
              error: 'Report does not authorize deletion of this direct message.',
            });
            return;
          }
        }

        const colMap: Record<
          'post' | 'clip' | 'moment' | 'comment' | 'poll' | 'message',
          string
        > = {
          post: 'posts',
          clip: 'clips',
          moment: 'moments',
          comment: 'comments',
          poll: 'clipPolls',
          message: 'messages',
        };
        let resolvedCollection = colMap[targetType];
        let existingDoc = await getFirestoreDoc(
          config,
          staff.idToken,
          resolvedCollection,
          targetId
        );
        if (!existingDoc && targetType === 'comment') {
          resolvedCollection = 'clipComments';
          existingDoc = await getFirestoreDoc(
            config,
            staff.idToken,
            resolvedCollection,
            targetId
          );
        }

        if (!existingDoc) {
          res.status(404).json({ error: 'Target content not found or already deleted.' });
          return;
        }

        const authorId = sanitizeId(
          existingDoc.data.authorId || existingDoc.data.senderId
        );
        const modId = makeDocId('mod');
        const writes: FirestoreWrite[] = [
          {
            delete: getFullDocumentName(config, resolvedCollection, targetId),
          },
          {
            currentDocument: { exists: false },
            update: {
              name: getFullDocumentName(config, 'moderation', modId),
              fields: toFirestoreFields({
                ...(reportId ? { reportId } : {}),
                targetType,
                targetId,
                ...(authorId ? { targetAuthorId: authorId } : {}),
                action: 'delete_content',
                moderatorId: staff.uid,
                actorRole: staff.isAdmin ? 'admin' : 'moderator',
                notes: reason,
              }),
            },
            updateTransforms: [
              { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          },
          buildAdminLogWrite({
            config,
            staff,
            eventType:
              targetType === 'message' ? 'delete_message' : 'delete_content',
            targetType,
            targetId,
            reportId: reportId || undefined,
            summary: `Deleted ${targetType}:${targetId} per policy`,
            details: reason,
          }),
        ];

        if (reportId) {
          writes.push({
            currentDocument: { exists: true },
            update: {
              name: getFullDocumentName(config, 'reports', reportId),
              fields: toFirestoreFields({
                status: 'resolved',
                reviewedBy: staff.uid,
                resolutionNote: reason,
              }),
            },
            updateMask: {
              fieldPaths: ['status', 'reviewedBy', 'resolutionNote', 'updatedAt'],
            },
            updateTransforms: [
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          });
        }

        await commitFirestoreWrites(config, staff.idToken, writes);

        if (authorId && authorId !== staff.uid) {
          const notifId = makeDocId('notif');
          await commitFirestoreWrites(config, staff.idToken, [
            {
              currentDocument: { exists: false },
              update: {
                name: getFullDocumentName(config, 'notifications', notifId),
                fields: toFirestoreFields({
                  recipientId: authorId,
                  actorId: staff.uid,
                  actorName: 'Vibely Safety',
                  type: 'system',
                  entityType: 'system',
                  previewText: reason.slice(0, 160),
                  title: 'Content removed by Vibely moderation per policy.',
                  read: false,
                }),
              },
              updateTransforms: [
                { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            },
          ]).catch(() => {});
        }

        res.json({ ok: true, deletedCollection: resolvedCollection, targetId });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  // ---------------------------------------------------------------------------
  // GET /api/admin/accounts - Search & List Accounts for Governance
  // ---------------------------------------------------------------------------
  router.get('/accounts', requireStaff, async (req: RequestWithStaff, res) => {
    try {
      const staff = req.staff!;
      const rawSearch =
        typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const search = rawSearch.toLowerCase();
      const statusFilter =
        typeof req.query.safetyStatus === 'string'
          ? req.query.safetyStatus
          : 'all';

      const docMap = new Map<string, FirestoreDocResult>();
      const addDocs = (list: FirestoreDocResult[]) => {
        for (const item of list) {
          if (item?.id && !docMap.has(item.id)) {
            docMap.set(item.id, item);
          }
        }
      };

      if (search) {
        const handleClean = search.replace(/^@+/, '');
        const rawClean = rawSearch.replace(/^@+/, '');
        const capPrefix =
          rawClean.length > 0
            ? rawClean.charAt(0).toUpperCase() + rawClean.slice(1)
            : rawClean;

        const searchLookups: Array<Promise<void>> = [];

        if (SAFE_ID_REGEX.test(rawClean)) {
          searchLookups.push(
            getFirestoreDoc(config, staff.idToken, 'users', rawClean)
              .then((docItem) => {
                if (docItem) addDocs([docItem]);
              })
              .catch(() => {})
          );
        }

        if (/^[a-z0-9._]{3,30}$/.test(handleClean)) {
          searchLookups.push(
            getFirestoreDoc(config, staff.idToken, 'usernames', handleClean)
              .then(async (claim) => {
                const targetUid =
                  typeof claim?.data?.uid === 'string' ? claim.data.uid : '';
                if (targetUid && SAFE_ID_REGEX.test(targetUid)) {
                  const userDoc = await getFirestoreDoc(
                    config,
                    staff.idToken,
                    'users',
                    targetUid
                  ).catch(() => null);
                  if (userDoc) addDocs([userDoc]);
                }
              })
              .catch(() => {})
          );
        }

        const runPrefixQuery = (fieldPath: string, prefix: string) =>
          runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId: 'users' }],
            where: {
              compositeFilter: {
                op: 'AND',
                filters: [
                  {
                    fieldFilter: {
                      field: { fieldPath },
                      op: 'GREATER_THAN_OR_EQUAL',
                      value: { stringValue: prefix },
                    },
                  },
                  {
                    fieldFilter: {
                      field: { fieldPath },
                      op: 'LESS_THAN_OR_EQUAL',
                      value: { stringValue: `${prefix}\uf8ff` },
                    },
                  },
                ],
              },
            },
            orderBy: [{ field: { fieldPath }, direction: 'ASCENDING' }],
            limit: 30,
          })
            .then(addDocs)
            .catch(() => {});

        searchLookups.push(runPrefixQuery('handle', handleClean));
        searchLookups.push(runPrefixQuery('displayName', rawClean));
        if (capPrefix && capPrefix !== rawClean) {
          searchLookups.push(runPrefixQuery('displayName', capPrefix));
        }

        await Promise.all(searchLookups);

        if (docMap.size < 10) {
          const fallbackDocs = await runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId: 'users' }],
            limit: 80,
          }).catch(() => []);
          addDocs(fallbackDocs);
        }
      } else {
        let baseQuery: Record<string, unknown> = {
          from: [{ collectionId: 'users' }],
          limit: 80,
        };
        if (statusFilter !== 'all') {
          baseQuery = {
            from: [{ collectionId: 'users' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'safetyStatus' },
                op: 'EQUAL',
                value: { stringValue: statusFilter },
              },
            },
            limit: 80,
          };
        } else {
          baseQuery = {
            from: [{ collectionId: 'users' }],
            orderBy: [{ field: { fieldPath: 'followersCount' }, direction: 'DESCENDING' }],
            limit: 60,
          };
        }
        const docs = await runFirestoreQuery(config, staff.idToken, baseQuery).catch(() =>
          runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId: 'users' }],
            limit: 80,
          })
        );
        addDocs(docs);
      }

      let accounts = Array.from(docMap.values()).map(mapUserPublicDoc);
      if (statusFilter !== 'all') {
        accounts = accounts.filter((u) => u.safetyStatus === statusFilter);
      }
      if (search) {
        accounts = accounts.filter((u) =>
          [u.uid, u.handle, u.displayName, u.safetyReason || '']
            .join(' ')
            .toLowerCase()
            .includes(search)
        );
      }

      accounts.sort((a, b) => {
        const order: Record<string, number> = {
          banned: 0,
          restricted: 1,
          warned: 2,
          good: 3,
        };
        return (order[a.safetyStatus] ?? 4) - (order[b.safetyStatus] ?? 4);
      });

      res.json({ accounts: accounts.slice(0, 60) });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // GET /api/admin/accounts/:uid/dossier - Full Account Governance Dossier
  // ---------------------------------------------------------------------------
  router.get(
    '/accounts/:uid/dossier',
    requireStaff,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const targetUid = sanitizeId(req.params.uid);
        if (!targetUid) {
          res.status(400).json({ error: 'Invalid account UID' });
          return;
        }

        const userDoc = await getFirestoreDoc(
          config,
          staff.idToken,
          'users',
          targetUid
        );
        if (!userDoc) {
          res.status(404).json({ error: 'Account not found' });
          return;
        }

        const queryByAuthor = (collectionId: string, limitCount: number) =>
          runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'authorId' },
                op: 'EQUAL',
                value: { stringValue: targetUid },
              },
            },
            limit: limitCount,
          }).catch(() => []);

        const [
          adminRoleDoc,
          modRoleDoc,
          postsDocs,
          clipsDocs,
          momentsDocs,
          reportsByAuthorDocs,
          reportsByTargetDocs,
          reportsFiledAgg,
          modByAuthorDocs,
          modByTargetDocs,
        ] = await Promise.all([
          getFirestoreDoc(config, staff.idToken, 'admins', targetUid).catch(() => null),
          getFirestoreDoc(config, staff.idToken, 'moderators', targetUid).catch(() => null),
          queryByAuthor('posts', 12),
          queryByAuthor('clips', 12),
          queryByAuthor('moments', 10),
          runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId: 'reports' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'targetAuthorId' },
                op: 'EQUAL',
                value: { stringValue: targetUid },
              },
            },
            limit: 25,
          }).catch(() => []),
          runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId: 'reports' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'targetId' },
                op: 'EQUAL',
                value: { stringValue: targetUid },
              },
            },
            limit: 25,
          }).catch(() => []),
          runFirestoreCountAggregation(config, staff.idToken, {
            from: [{ collectionId: 'reports' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'reporterId' },
                op: 'EQUAL',
                value: { stringValue: targetUid },
              },
            },
          }).catch(() => 0),
          runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId: 'moderation' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'targetAuthorId' },
                op: 'EQUAL',
                value: { stringValue: targetUid },
              },
            },
            limit: 25,
          }).catch(() => []),
          runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId: 'moderation' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'targetId' },
                op: 'EQUAL',
                value: { stringValue: targetUid },
              },
            },
            limit: 25,
          }).catch(() => []),
        ]);

        const normalizeMod = (raw: unknown): 'active' | 'limited' | 'hidden' =>
          raw === 'limited' || raw === 'hidden' ? raw : 'active';

        const recentContent = [
          ...postsDocs.map((docItem) => {
            const d = docItem.data;
            return {
              id: docItem.id,
              targetType: 'post' as const,
              authorId: targetUid,
              authorHandle: String(d.authorHandle || ''),
              authorName: String(d.authorName || ''),
              title: typeof d.title === 'string' && d.title ? d.title : undefined,
              body: String(d.content || ''),
              visibility: String(d.visibility || 'space'),
              moderationStatus: normalizeMod(d.moderationStatus),
              sensitiveReason:
                typeof d.sensitiveReason === 'string' ? d.sensitiveReason : undefined,
              likesCount: Number(d.likesCount || 0),
              commentsCount: Number(d.commentsCount || 0),
              mediaUrl: typeof d.mediaUrl === 'string' && d.mediaUrl ? d.mediaUrl : undefined,
              createdAt: asIsoString(d.createdAt),
            };
          }),
          ...clipsDocs.map((docItem) => {
            const d = docItem.data;
            return {
              id: docItem.id,
              targetType: 'clip' as const,
              authorId: targetUid,
              authorHandle: String(d.authorHandle || ''),
              authorName: String(d.authorName || ''),
              title: typeof d.title === 'string' && d.title ? d.title : undefined,
              body: String(d.description ?? d.captions ?? ''),
              visibility: String(d.visibility || 'space'),
              moderationStatus: normalizeMod(d.moderationStatus),
              sensitiveReason:
                typeof d.sensitiveReason === 'string' ? d.sensitiveReason : undefined,
              likesCount: Number(d.votesCount || d.likesCount || 0),
              commentsCount: Number(d.commentsCount || 0),
              mediaUrl:
                typeof d.posterUrl === 'string' && d.posterUrl
                  ? d.posterUrl
                  : typeof d.mediaUrl === 'string' && d.mediaUrl
                  ? d.mediaUrl
                  : undefined,
              createdAt: asIsoString(d.createdAt),
            };
          }),
          ...momentsDocs.map((docItem) => {
            const d = docItem.data;
            return {
              id: docItem.id,
              targetType: 'moment' as const,
              authorId: targetUid,
              authorHandle: String(d.authorHandle || ''),
              authorName: String(d.authorName || ''),
              title: undefined,
              body: String(d.text || ''),
              visibility: String(d.visibility || 'space'),
              moderationStatus: normalizeMod(d.moderationStatus),
              sensitiveReason:
                typeof d.sensitiveReason === 'string' ? d.sensitiveReason : undefined,
              likesCount: 0,
              commentsCount: 0,
              mediaUrl:
                typeof d.posterUrl === 'string' && d.posterUrl
                  ? d.posterUrl
                  : typeof d.mediaUrl === 'string' && d.mediaUrl
                  ? d.mediaUrl
                  : undefined,
              createdAt: asIsoString(d.createdAt),
            };
          }),
        ]
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )
          .slice(0, 20);

        const reportsMap = new Map<string, ReturnType<typeof mapReportDoc>>();
        for (const docItem of [...reportsByAuthorDocs, ...reportsByTargetDocs]) {
          if (!reportsMap.has(docItem.id)) {
            reportsMap.set(docItem.id, mapReportDoc(docItem));
          }
        }
        const reportsAgainst = Array.from(reportsMap.values()).sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

        const modMap = new Map<string, ReturnType<typeof mapModerationDoc>>();
        for (const docItem of [...modByAuthorDocs, ...modByTargetDocs]) {
          if (!modMap.has(docItem.id)) {
            modMap.set(docItem.id, mapModerationDoc(docItem));
          }
        }
        const moderationHistory = Array.from(modMap.values()).sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

        res.json({
          account: mapUserPublicDoc(userDoc),
          staffRole: adminRoleDoc ? 'admin' : modRoleDoc ? 'moderator' : 'member',
          recentContent,
          reportsAgainst,
          reportsFiledCount: typeof reportsFiledAgg === 'number' ? reportsFiledAgg : 0,
          moderationHistory,
        });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  // ---------------------------------------------------------------------------
  // POST /api/admin/accounts/restrict - Warn, Restrict, Ban, Unban, Restore
  // ---------------------------------------------------------------------------
  router.post(
    '/accounts/restrict',
    requireStaff,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const targetUserId = sanitizeId(req.body?.targetUserId);
        const reportId = sanitizeId(req.body?.reportId);
        const action = String(req.body?.action || '') as
          | 'warn'
          | 'restrict'
          | 'ban'
          | 'unban'
          | 'restore';
        const reason = sanitizeNote(req.body?.reason, 200);

        if (
          !targetUserId ||
          !['warn', 'restrict', 'ban', 'unban', 'restore'].includes(action)
        ) {
          res.status(400).json({ error: 'Invalid targetUserId or account action' });
          return;
        }
        if (targetUserId === staff.uid) {
          res.status(400).json({
            error: 'You cannot restrict or sanction your own account.',
          });
          return;
        }
        if ((action === 'ban' || action === 'unban') && !staff.isAdmin) {
          res.status(403).json({
            error: 'Only administrators can ban or unban accounts.',
            code: 'ADMIN_ROLE_REQUIRED',
          });
          return;
        }
        if (
          (action === 'warn' || action === 'restrict' || action === 'ban') &&
          reason.length < 3
        ) {
          res.status(400).json({
            error: 'Policy reason (min 3 characters) is required.',
          });
          return;
        }

        const [adminDoc, modDoc, userDoc] = await Promise.all([
          getFirestoreDoc(config, staff.idToken, 'admins', targetUserId).catch(
            () => null
          ),
          getFirestoreDoc(
            config,
            staff.idToken,
            'moderators',
            targetUserId
          ).catch(() => null),
          getFirestoreDoc(config, staff.idToken, 'users', targetUserId),
        ]);

        if (!userDoc) {
          res.status(404).json({ error: 'Account not found' });
          return;
        }
        if (adminDoc) {
          res.status(403).json({
            error: 'Administrator accounts cannot be sanctioned here.',
          });
          return;
        }
        if (modDoc && !staff.isAdmin) {
          res.status(403).json({
            error: 'Moderators cannot sanction other moderators.',
          });
          return;
        }

        const currentStatus = String(userDoc.data.safetyStatus || 'good');
        const currentWarnings = Number(userDoc.data.warningCount || 0);
        if (currentStatus === 'banned' && !staff.isAdmin) {
          res.status(403).json({
            error: 'Only administrators can modify banned accounts.',
          });
          return;
        }

        let nextStatus = 'good';
        let nextWarnings = currentWarnings;
        if (action === 'warn') {
          nextStatus =
            currentStatus === 'restricted' ? 'restricted' : 'warned';
          nextWarnings = currentWarnings + 1;
        } else if (action === 'restrict') {
          nextStatus = 'restricted';
        } else if (action === 'ban') {
          nextStatus = 'banned';
        } else {
          nextStatus = 'good';
        }

        const modId = makeDocId('mod');
        const eventTypeMap: Record<typeof action, AdminLogEventType> = {
          warn: 'warn_account',
          restrict: 'restrict_account',
          ban: 'ban_account',
          unban: 'unban_account',
          restore: 'restore_content',
        };

        const writes: FirestoreWrite[] = [
          {
            currentDocument: { exists: true },
            update: {
              name: getFullDocumentName(config, 'users', targetUserId),
              fields: toFirestoreFields({
                safetyStatus: nextStatus,
                warningCount: nextWarnings,
                ...(action === 'restore' || action === 'unban'
                  ? {}
                  : { safetyReason: reason }),
              }),
            },
            updateMask: {
              fieldPaths: [
                'safetyStatus',
                'warningCount',
                'safetyReason',
                'safetyUpdatedAt',
                'updatedAt',
              ],
            },
            updateTransforms: [
              {
                fieldPath: 'safetyUpdatedAt',
                setToServerValue: 'REQUEST_TIME',
              },
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          },
          {
            currentDocument: { exists: false },
            update: {
              name: getFullDocumentName(config, 'moderation', modId),
              fields: toFirestoreFields({
                ...(reportId ? { reportId } : {}),
                targetType: 'user',
                targetId: targetUserId,
                targetAuthorId: targetUserId,
                action,
                moderatorId: staff.uid,
                actorRole: staff.isAdmin ? 'admin' : 'moderator',
                notes: reason || action,
              }),
            },
            updateTransforms: [
              { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          },
          buildAdminLogWrite({
            config,
            staff,
            eventType: eventTypeMap[action],
            targetType: 'user',
            targetId: targetUserId,
            reportId: reportId || undefined,
            summary: `Account ${targetUserId} -> ${nextStatus} (${action})`,
            details: reason || undefined,
          }),
        ];

        if (reportId) {
          writes.push({
            currentDocument: { exists: true },
            update: {
              name: getFullDocumentName(config, 'reports', reportId),
              fields: toFirestoreFields({
                status: 'resolved',
                reviewedBy: staff.uid,
                ...(reason ? { resolutionNote: reason } : {}),
              }),
            },
            updateMask: {
              fieldPaths: reason
                ? ['status', 'reviewedBy', 'resolutionNote', 'updatedAt']
                : ['status', 'reviewedBy', 'updatedAt'],
            },
            updateTransforms: [
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          });
        }

        await commitFirestoreWrites(config, staff.idToken, writes);

        res.json({
          ok: true,
          targetUserId,
          safetyStatus: nextStatus,
          warningCount: nextWarnings,
        });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  // ---------------------------------------------------------------------------
  // GET /api/admin/logs - Moderator Action History & Admin Audit Logs
  // ---------------------------------------------------------------------------
  router.get('/logs', requireStaff, async (req: RequestWithStaff, res) => {
    try {
      const staff = req.staff!;
      const [modDocs, adminLogDocs] = await Promise.all([
        runFirestoreQuery(config, staff.idToken, {
          from: [{ collectionId: 'moderation' }],
          orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
          limit: 120,
        }).catch(() =>
          runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId: 'moderation' }],
            limit: 120,
          })
        ),
        staff.isAdmin
          ? runFirestoreQuery(config, staff.idToken, {
              from: [{ collectionId: 'adminLogs' }],
              orderBy: [
                { field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' },
              ],
              limit: 120,
            }).catch(() =>
              runFirestoreQuery(config, staff.idToken, {
                from: [{ collectionId: 'adminLogs' }],
                limit: 120,
              }).catch(() => [])
            )
          : Promise.resolve([]),
      ]);

      const moderationLogs = modDocs
        .map(mapModerationDoc)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      const adminLogs = adminLogDocs
        .map((docItem) => mapAdminLogDoc(docItem))
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

      res.json({
        moderationLogs,
        adminLogs,
        adminLogsRestricted: !staff.isAdmin,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // Role Management (Strictly Admin Only)
  // ---------------------------------------------------------------------------
  router.get(
    '/roles',
    requireStaff,
    requireAdmin,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const [modDocs, adminDocs] = await Promise.all([
          runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId: 'moderators' }],
            limit: 60,
          }),
          runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId: 'admins' }],
            limit: 60,
          }),
        ]);
        res.json({
          moderators: modDocs.map((d) => mapRoleDoc(d, 'moderator')),
          admins: adminDocs.map((d) => mapRoleDoc(d, 'admin')),
        });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  router.post(
    '/roles/moderators',
    requireStaff,
    requireAdmin,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const identifier = sanitizeNote(req.body?.identifier, 80);
        const target = await resolveUserByIdentifier(staff.idToken, identifier);
        if (!target) {
          res.status(404).json({ error: 'User not found for handle or UID.' });
          return;
        }
        const handle =
          String(target.data.handle || target.id.slice(0, 12))
            .toLowerCase()
            .replace(/[^a-z0-9_.]/g, '')
            .slice(0, 28) || 'mod';
        const displayName =
          String(target.data.displayName || handle).trim().slice(0, 40) ||
          'Moderator';

        const existingMod = await getFirestoreDoc(
          config,
          staff.idToken,
          'moderators',
          target.id
        ).catch(() => null);
        if (existingMod) {
          res.json({ role: mapRoleDoc(existingMod, 'moderator') });
          return;
        }

        const writes: FirestoreWrite[] = [
          {
            currentDocument: { exists: false },
            update: {
              name: getFullDocumentName(config, 'moderators', target.id),
              fields: toFirestoreFields({
                uid: target.id,
                handle,
                displayName,
                assignedBy: staff.uid,
              }),
            },
            updateTransforms: [
              { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            ],
          },
          buildAdminLogWrite({
            config,
            staff,
            eventType: 'grant_moderator',
            targetType: 'role',
            targetId: target.id,
            summary: `Granted Moderator role to @${handle}`,
            details: `UID: ${target.id}`,
          }),
        ];

        await commitFirestoreWrites(config, staff.idToken, writes);
        res.json({
          role: {
            uid: target.id,
            handle,
            displayName,
            assignedBy: staff.uid,
            role: 'moderator',
            createdAt: new Date().toISOString(),
          },
        });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  router.delete(
    '/roles/moderators/:uid',
    requireStaff,
    requireAdmin,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const uid = sanitizeId(req.params.uid);
        if (!uid) {
          res.status(400).json({ error: 'Invalid UID' });
          return;
        }
        await commitFirestoreWrites(config, staff.idToken, [
          { delete: getFullDocumentName(config, 'moderators', uid) },
          buildAdminLogWrite({
            config,
            staff,
            eventType: 'revoke_moderator',
            targetType: 'role',
            targetId: uid,
            summary: `Revoked Moderator role from ${uid}`,
          }),
        ]);
        res.json({ ok: true, uid });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  router.post(
    '/roles/admins',
    requireStaff,
    requireAdmin,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const identifier = sanitizeNote(req.body?.identifier, 80);
        const target = await resolveUserByIdentifier(staff.idToken, identifier);
        if (!target) {
          res.status(404).json({ error: 'User not found for handle or UID.' });
          return;
        }
        const handle =
          String(target.data.handle || target.id.slice(0, 12))
            .toLowerCase()
            .replace(/[^a-z0-9_.]/g, '')
            .slice(0, 28) || 'admin';
        const displayName =
          String(target.data.displayName || handle).trim().slice(0, 40) ||
          'Admin';

        const existingAdmin = await getFirestoreDoc(
          config,
          staff.idToken,
          'admins',
          target.id
        ).catch(() => null);
        if (existingAdmin) {
          res.json({ role: mapRoleDoc(existingAdmin, 'admin') });
          return;
        }

        const writes: FirestoreWrite[] = [
          {
            currentDocument: { exists: false },
            update: {
              name: getFullDocumentName(config, 'admins', target.id),
              fields: toFirestoreFields({
                uid: target.id,
                handle,
                displayName,
                assignedBy: staff.uid,
              }),
            },
            updateTransforms: [
              { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            ],
          },
          buildAdminLogWrite({
            config,
            staff,
            eventType: 'grant_admin',
            targetType: 'role',
            targetId: target.id,
            summary: `Granted Admin role to @${handle}`,
            details: `UID: ${target.id}`,
          }),
        ];

        await commitFirestoreWrites(config, staff.idToken, writes);
        res.json({
          role: {
            uid: target.id,
            handle,
            displayName,
            assignedBy: staff.uid,
            role: 'admin',
            createdAt: new Date().toISOString(),
          },
        });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  router.delete(
    '/roles/admins/:uid',
    requireStaff,
    requireAdmin,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const uid = sanitizeId(req.params.uid);
        if (!uid) {
          res.status(400).json({ error: 'Invalid UID' });
          return;
        }
        if (uid === staff.uid) {
          res.status(400).json({
            error: 'Administrators cannot revoke their own admin access.',
          });
          return;
        }
        await commitFirestoreWrites(config, staff.idToken, [
          { delete: getFullDocumentName(config, 'admins', uid) },
          buildAdminLogWrite({
            config,
            staff,
            eventType: 'revoke_admin',
            targetType: 'role',
            targetId: uid,
            summary: `Revoked Admin role from ${uid}`,
          }),
        ]);
        res.json({ ok: true, uid });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  // ---------------------------------------------------------------------------
  // POST /api/admin/reports/bulk-status - Batch Update Moderation Queue Reports
  // ---------------------------------------------------------------------------
  router.post(
    '/reports/bulk-status',
    requireStaff,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const rawIds = Array.isArray(req.body?.reportIds)
          ? req.body.reportIds
          : [];
        const uniqueIds = Array.from(
          new Set(rawIds.map((id: unknown) => sanitizeId(id)).filter(Boolean))
        ).slice(0, 25) as string[];
        const status = parseReportStatus(req.body?.status);
        const note = sanitizeNote(req.body?.note, 400);

        if (uniqueIds.length === 0) {
          res.status(400).json({ error: 'No valid reportIds provided' });
          return;
        }

        const existingDocs = await Promise.all(
          uniqueIds.map((id) =>
            getFirestoreDoc(config, staff.idToken, 'reports', id).catch(
              () => null
            )
          )
        );
        const validDocs = existingDocs.filter(
          (docItem): docItem is FirestoreDocResult => Boolean(docItem)
        );
        if (validDocs.length === 0) {
          res.status(404).json({ error: 'No matching reports found' });
          return;
        }

        const fieldPaths = ['status', 'reviewedBy', 'updatedAt'];
        if (note) fieldPaths.push('resolutionNote');

        const writes: FirestoreWrite[] = validDocs.map((docItem) => ({
          currentDocument: { exists: true },
          update: {
            name: getFullDocumentName(config, 'reports', docItem.id),
            fields: toFirestoreFields({
              status,
              reviewedBy: staff.uid,
              ...(note ? { resolutionNote: note } : {}),
            }),
          },
          updateMask: { fieldPaths },
          updateTransforms: [
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        }));

        writes.push(
          buildAdminLogWrite({
            config,
            staff,
            eventType:
              status === 'dismissed'
                ? 'dismiss_report'
                : 'report_status_change',
            targetType: 'report',
            targetId: validDocs[0].id,
            summary: `Bulk updated ${validDocs.length} reports to ${status}`,
            details: note || validDocs.map((d) => d.id).join(', ').slice(0, 480),
          })
        );

        await commitFirestoreWrites(config, staff.idToken, writes);
        res.json({
          ok: true,
          updatedCount: validDocs.length,
          reportIds: validDocs.map((d) => d.id),
          status,
        });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  // ---------------------------------------------------------------------------
  // GET /api/admin/content - Live Content Explorer (Posts, Clips, Moments, Comments)
  // ---------------------------------------------------------------------------
  router.get('/content', requireStaff, async (req: RequestWithStaff, res) => {
    try {
      const staff = req.staff!;
      const typeFilter =
        typeof req.query.type === 'string' ? req.query.type : 'all';
      const statusFilter =
        typeof req.query.status === 'string' ? req.query.status : 'all';
      const search =
        typeof req.query.search === 'string'
          ? req.query.search.trim().toLowerCase()
          : '';

      const queryCollectionSafe = async (collectionId: string, maxRows: number) =>
        runFirestoreQuery(config, staff.idToken, {
          from: [{ collectionId }],
          orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
          limit: maxRows,
        }).catch(() =>
          runFirestoreQuery(config, staff.idToken, {
            from: [{ collectionId }],
            limit: maxRows,
          }).catch(() => [])
        );

      const perCollectionLimit = typeFilter === 'all' ? 40 : 80;
      const [postDocs, clipDocs, momentDocs, commentDocs] = await Promise.all([
        typeFilter === 'all' || typeFilter === 'post'
          ? queryCollectionSafe('posts', perCollectionLimit)
          : Promise.resolve([]),
        typeFilter === 'all' || typeFilter === 'clip'
          ? queryCollectionSafe('clips', perCollectionLimit)
          : Promise.resolve([]),
        typeFilter === 'all' || typeFilter === 'moment'
          ? queryCollectionSafe('moments', perCollectionLimit)
          : Promise.resolve([]),
        typeFilter === 'all' || typeFilter === 'comment'
          ? queryCollectionSafe('comments', perCollectionLimit)
          : Promise.resolve([]),
      ]);

      const normalizeModerationStatus = (
        raw: unknown
      ): 'active' | 'limited' | 'hidden' => {
        if (raw === 'limited' || raw === 'hidden') return raw;
        return 'active';
      };

      let items = [
        ...postDocs.map((docItem) => {
          const d = docItem.data;
          return {
            id: docItem.id,
            targetType: 'post' as const,
            authorId: String(d.authorId || ''),
            authorHandle: String(d.authorHandle || ''),
            authorName: String(d.authorName || 'Vibely User'),
            title: typeof d.title === 'string' && d.title ? d.title : undefined,
            body: String(d.content || ''),
            visibility: String(d.visibility || 'space'),
            moderationStatus: normalizeModerationStatus(d.moderationStatus),
            sensitiveReason:
              typeof d.sensitiveReason === 'string'
                ? d.sensitiveReason
                : undefined,
            likesCount: Number(d.likesCount || 0),
            commentsCount: Number(d.commentsCount || 0),
            mediaUrl:
              typeof d.mediaUrl === 'string' && d.mediaUrl
                ? d.mediaUrl
                : undefined,
            createdAt: asIsoString(d.createdAt),
          };
        }),
        ...clipDocs.map((docItem) => {
          const d = docItem.data;
          return {
            id: docItem.id,
            targetType: 'clip' as const,
            authorId: String(d.authorId || ''),
            authorHandle: String(d.authorHandle || ''),
            authorName: String(d.authorName || 'Vibely Creator'),
            title: typeof d.title === 'string' && d.title ? d.title : undefined,
            body: String(d.description ?? d.captions ?? ''),
            visibility: String(d.visibility || 'space'),
            moderationStatus: normalizeModerationStatus(d.moderationStatus),
            sensitiveReason:
              typeof d.sensitiveReason === 'string'
                ? d.sensitiveReason
                : undefined,
            likesCount: Number(d.votesCount || d.likesCount || 0),
            commentsCount: Number(d.commentsCount || 0),
            mediaUrl:
              typeof d.posterUrl === 'string' && d.posterUrl
                ? d.posterUrl
                : typeof d.mediaUrl === 'string' && d.mediaUrl
                ? d.mediaUrl
                : undefined,
            createdAt: asIsoString(d.createdAt),
          };
        }),
        ...momentDocs.map((docItem) => {
          const d = docItem.data;
          return {
            id: docItem.id,
            targetType: 'moment' as const,
            authorId: String(d.authorId || ''),
            authorHandle: String(d.authorHandle || ''),
            authorName: String(d.authorName || 'Vibely User'),
            title: undefined,
            body: String(d.text || ''),
            visibility: String(d.visibility || 'space'),
            moderationStatus: normalizeModerationStatus(d.moderationStatus),
            sensitiveReason:
              typeof d.sensitiveReason === 'string'
                ? d.sensitiveReason
                : undefined,
            likesCount: 0,
            commentsCount: 0,
            mediaUrl:
              typeof d.posterUrl === 'string' && d.posterUrl
                ? d.posterUrl
                : typeof d.mediaUrl === 'string' && d.mediaUrl
                ? d.mediaUrl
                : undefined,
            createdAt: asIsoString(d.createdAt),
          };
        }),
        ...commentDocs.map((docItem) => {
          const d = docItem.data;
          return {
            id: docItem.id,
            targetType: 'comment' as const,
            authorId: String(d.authorId || ''),
            authorHandle: String(d.authorHandle || ''),
            authorName: String(d.authorName || 'Vibely User'),
            title: undefined,
            body: String(d.text || ''),
            visibility: 'space',
            moderationStatus: normalizeModerationStatus(d.moderationStatus),
            sensitiveReason:
              typeof d.sensitiveReason === 'string'
                ? d.sensitiveReason
                : undefined,
            likesCount: 0,
            commentsCount: 0,
            mediaUrl: undefined,
            createdAt: asIsoString(d.createdAt),
          };
        }),
      ];

      if (statusFilter !== 'all') {
        items = items.filter((item) => item.moderationStatus === statusFilter);
      }
      if (search) {
        items = items.filter((item) =>
          [
            item.id,
            item.authorId,
            item.authorHandle,
            item.authorName,
            item.title || '',
            item.body,
          ]
            .join(' ')
            .toLowerCase()
            .includes(search)
        );
      }

      items.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      res.json({ items: items.slice(0, 120) });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // POST /api/admin/content/bulk - Bulk Moderate Selected Content Items
  // ---------------------------------------------------------------------------
  router.post('/content/bulk', requireStaff, async (req: RequestWithStaff, res) => {
    try {
      const staff = req.staff!;
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      const action = String(req.body?.action || '') as 'limit' | 'hide' | 'restore';
      const reason = sanitizeNote(req.body?.reason, 300);

      if (!['limit', 'hide', 'restore'].includes(action)) {
        res.status(400).json({ error: 'Invalid bulk moderation action' });
        return;
      }

      const deduped = new Map<
        string,
        { targetType: 'post' | 'clip' | 'moment' | 'comment'; targetId: string }
      >();
      for (const raw of rawItems) {
        if (!raw || typeof raw !== 'object') continue;
        const tType = (raw as Record<string, unknown>).targetType;
        const tId = sanitizeId((raw as Record<string, unknown>).targetId);
        if (
          (tType === 'post' ||
            tType === 'clip' ||
            tType === 'moment' ||
            tType === 'comment') &&
          tId
        ) {
          deduped.set(`${tType}:${tId}`, { targetType: tType, targetId: tId });
        }
        if (deduped.size >= 15) break;
      }

      const targets = Array.from(deduped.values());
      if (targets.length === 0) {
        res.status(400).json({ error: 'No valid content items selected' });
        return;
      }

      const fetched = await Promise.all(
        targets.map(async (item) => {
          let col =
            item.targetType === 'post'
              ? 'posts'
              : item.targetType === 'clip'
              ? 'clips'
              : item.targetType === 'moment'
              ? 'moments'
              : 'comments';
          let docRes = await getFirestoreDoc(
            config,
            staff.idToken,
            col,
            item.targetId
          ).catch(() => null);
          if (!docRes && item.targetType === 'comment') {
            col = 'clipComments';
            docRes = await getFirestoreDoc(
              config,
              staff.idToken,
              col,
              item.targetId
            ).catch(() => null);
          }
          return docRes ? { ...item, col, docRes } : null;
        })
      );

      const valid = fetched.filter(
        (
          entry
        ): entry is {
          targetType: 'post' | 'clip' | 'moment' | 'comment';
          targetId: string;
          col: string;
          docRes: FirestoreDocResult;
        } => Boolean(entry)
      );
      if (valid.length === 0) {
        res.status(404).json({ error: 'No matching content items found' });
        return;
      }

      const writes: FirestoreWrite[] = [];
      const updatedKeys: string[] = [];

      for (const entry of valid) {
        const { targetType, targetId, col, docRes } = entry;
        const authorId = sanitizeId(docRes.data.authorId);
        updatedKeys.push(`${targetType}:${targetId}`);

        if (targetType === 'comment') {
          const isRestore = action === 'restore';
          const fields: Record<string, unknown> = {
            moderationStatus:
              action === 'hide'
                ? 'hidden'
                : action === 'limit'
                ? 'limited'
                : 'active',
            moderatedBy: staff.uid,
            ...(isRestore
              ? {}
              : {
                  sensitiveReason: (reason || `bulk_${action}`).slice(0, 160),
                }),
          };
          writes.push({
            currentDocument: { exists: true },
            update: {
              name: getFullDocumentName(config, col, targetId),
              fields: toFirestoreFields(fields),
            },
            updateMask: {
              fieldPaths: [
                'moderationStatus',
                'sensitiveReason',
                'moderatedAt',
                'moderatedBy',
                'updatedAt',
              ],
            },
            updateTransforms: [
              { fieldPath: 'moderatedAt', setToServerValue: 'REQUEST_TIME' },
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          });
        } else {
          const currentVis = String(docRes.data.visibility || 'space');
          const prevVis =
            typeof docRes.data.previousVisibility === 'string'
              ? docRes.data.previousVisibility
              : undefined;

          if (action === 'hide') {
            const fields: Record<string, unknown> = {
              moderationStatus: 'hidden',
              sensitiveReason: (reason || 'bulk_hidden_by_staff').slice(0, 160),
              moderatedBy: staff.uid,
              ...(targetType !== 'moment' ? { visibility: 'draft' } : {}),
              ...(targetType !== 'moment' && currentVis !== 'draft'
                ? { previousVisibility: currentVis }
                : {}),
            };
            writes.push({
              currentDocument: { exists: true },
              update: {
                name: getFullDocumentName(config, col, targetId),
                fields: toFirestoreFields(fields),
              },
              updateMask: {
                fieldPaths: [
                  'moderationStatus',
                  'previousVisibility',
                  'visibility',
                  'sensitiveReason',
                  'moderatedAt',
                  'moderatedBy',
                  'updatedAt',
                ],
              },
              updateTransforms: [
                { fieldPath: 'moderatedAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            });
          } else if (action === 'limit') {
            writes.push({
              currentDocument: { exists: true },
              update: {
                name: getFullDocumentName(config, col, targetId),
                fields: toFirestoreFields({
                  moderationStatus: 'limited',
                  sensitiveReason: (reason || 'bulk_limited_by_staff').slice(0, 160),
                  moderatedBy: staff.uid,
                }),
              },
              updateMask: {
                fieldPaths: [
                  'moderationStatus',
                  'sensitiveReason',
                  'moderatedAt',
                  'moderatedBy',
                  'updatedAt',
                ],
              },
              updateTransforms: [
                { fieldPath: 'moderatedAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            });
          } else {
            const restoredVis =
              prevVis && prevVis !== 'draft'
                ? prevVis
                : currentVis === 'draft' && prevVis
                ? prevVis
                : currentVis === 'draft'
                ? 'space'
                : currentVis;
            writes.push({
              currentDocument: { exists: true },
              update: {
                name: getFullDocumentName(config, col, targetId),
                fields: toFirestoreFields({
                  moderationStatus: 'active',
                  visibility: restoredVis,
                  moderatedBy: staff.uid,
                }),
              },
              updateMask: {
                fieldPaths: [
                  'moderationStatus',
                  'visibility',
                  'previousVisibility',
                  'sensitiveReason',
                  'moderatedAt',
                  'moderatedBy',
                  'updatedAt',
                ],
              },
              updateTransforms: [
                { fieldPath: 'moderatedAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            });
          }
        }

        const modId = makeDocId('mod');
        writes.push({
          currentDocument: { exists: false },
          update: {
            name: getFullDocumentName(config, 'moderation', modId),
            fields: toFirestoreFields({
              targetType,
              targetId,
              ...(authorId ? { targetAuthorId: authorId } : {}),
              action,
              moderatorId: staff.uid,
              actorRole: staff.isAdmin ? 'admin' : 'moderator',
              ...(reason ? { notes: reason } : {}),
            }),
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        });
      }

      writes.push(
        buildAdminLogWrite({
          config,
          staff,
          eventType:
            action === 'hide'
              ? 'hide_content'
              : action === 'limit'
              ? 'limit_content'
              : 'restore_content',
          targetType: valid[0].targetType,
          targetId: valid[0].targetId,
          summary: `Bulk ${action} across ${valid.length} content items`,
          details: reason || updatedKeys.join(', ').slice(0, 480),
        })
      );

      await commitFirestoreWrites(config, staff.idToken, writes);

      res.json({
        ok: true,
        updatedCount: valid.length,
        keys: updatedKeys,
        action,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // GET /api/admin/premium/overview - Admin Premium metrics, subscriptions, errors, catalog
  // ---------------------------------------------------------------------------
  router.get('/premium/overview', requireStaff, requireAdmin, async (req: RequestWithStaff, res) => {
    try {
      const staff = req.staff!;
      const [subDocs, errorDocs, catalogDocs, emailLogDocs] = await Promise.all([
        runFirestoreQuery(config, staff.idToken, {
          from: [{ collectionId: 'subscriptions' }],
          orderBy: [{ field: { fieldPath: 'updatedAt' }, direction: 'DESCENDING' }],
          limit: 100,
        }).catch(() => []),
        runFirestoreQuery(config, staff.idToken, {
          from: [{ collectionId: 'premiumPaymentErrors' }],
          orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
          limit: 50,
        }).catch(() => []),
        runFirestoreQuery(config, staff.idToken, {
          from: [{ collectionId: 'premiumCatalog' }],
          orderBy: [{ field: { fieldPath: 'updatedAt' }, direction: 'DESCENDING' }],
          limit: 80,
        }).catch(() => []),
        runFirestoreQuery(config, staff.idToken, {
          from: [{ collectionId: 'premiumEmailLogs' }],
          orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
          limit: 50,
        }).catch(() => []),
      ]);

      const nowMs = Date.now();
      let activeCount = 0;
      let cancelledCount = 0;
      let expiredCount = 0;
      let testGrantsCount = 0;

      const userLookups = await Promise.all(
        subDocs.slice(0, 40).map((docItem) =>
          getFirestoreDoc(config, staff.idToken, 'users', docItem.id).catch(() => null)
        )
      );

      const paymentsNested = await Promise.all(
        subDocs.slice(0, 25).map((docItem) =>
          runFirestoreChildQuery(config, staff.idToken, 'subscriptions', docItem.id, {
            from: [{ collectionId: 'payments' }],
            orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
            limit: 10,
          }).catch(() => [])
        )
      );

      const subscriptions = subDocs.map((docItem, idx) => {
        const d = docItem.data;
        const expiresAtStr = asIsoString(d.expiresAt);
        const expiresMs = new Date(expiresAtStr).getTime();
        const rawStatus = String(d.status || 'none');
        const effectiveActive =
          (rawStatus === 'active' || rawStatus === 'cancelled') &&
          Number.isFinite(expiresMs) &&
          expiresMs > nowMs;
        if (rawStatus === 'active' && effectiveActive) activeCount += 1;
        else if (rawStatus === 'cancelled' && effectiveActive) cancelledCount += 1;
        else expiredCount += 1;
        if (d.provider === 'admin_test' && effectiveActive) testGrantsCount += 1;

        const uData = userLookups[idx]?.data;
        return {
          uid: String(d.uid || docItem.id),
          planId:
            d.planId === 'quarterly' || d.planId === 'yearly' ? d.planId : 'monthly',
          status:
            rawStatus === 'active' || rawStatus === 'cancelled' || rawStatus === 'expired'
              ? rawStatus
              : 'none',
          provider:
            d.provider === 'admin_test'
              ? 'admin_test'
              : d.provider === 'trial'
              ? 'trial'
              : 'stripe',
          paymentStatus:
            typeof d.paymentStatus === 'string' ? d.paymentStatus : undefined,
          providerTransactionId:
            typeof d.providerTransactionId === 'string'
              ? d.providerTransactionId
              : undefined,
          currency: 'PLN',
          amountGrosze: Number(d.amountGrosze || 0),
          autoRenew: Boolean(d.autoRenew),
          stripeSessionId:
            typeof d.stripeSessionId === 'string' ? d.stripeSessionId : undefined,
          grantedByAdminId:
            typeof d.grantedByAdminId === 'string' ? d.grantedByAdminId : undefined,
          grantReason:
            typeof d.grantReason === 'string' ? d.grantReason : undefined,
          startedAt: asIsoString(d.startedAt),
          expiresAt: expiresAtStr,
          cancelledAt:
            typeof d.cancelledAt === 'string' ? d.cancelledAt : undefined,
          createdAt: asIsoString(d.createdAt),
          updatedAt: asIsoString(d.updatedAt),
          userDisplayName:
            typeof uData?.displayName === 'string' ? uData.displayName : undefined,
          userHandle: typeof uData?.handle === 'string' ? uData.handle : undefined,
        };
      });

      const recentPayments = paymentsNested
        .flat()
        .map((pDoc) => ({
          id: pDoc.id,
          uid: String(pDoc.data.uid || ''),
          planId:
            pDoc.data.planId === 'quarterly' || pDoc.data.planId === 'yearly'
              ? pDoc.data.planId
              : 'monthly',
          amountGrosze: Number(pDoc.data.amountGrosze || 0),
          currency: 'PLN',
          provider:
            pDoc.data.provider === 'admin_test'
              ? 'admin_test'
              : pDoc.data.provider === 'trial'
              ? 'trial'
              : 'stripe',
          stripeSessionId: String(pDoc.data.stripeSessionId || ''),
          providerTransactionId:
            typeof pDoc.data.providerTransactionId === 'string'
              ? pDoc.data.providerTransactionId
              : undefined,
          failureReason:
            typeof pDoc.data.failureReason === 'string'
              ? pDoc.data.failureReason
              : undefined,
          status:
            pDoc.data.status === 'refunded' || pDoc.data.status === 'failed'
              ? pDoc.data.status
              : 'paid',
          periodStart: asIsoString(pDoc.data.periodStart),
          periodEnd: asIsoString(pDoc.data.periodEnd),
          createdAt: asIsoString(pDoc.data.createdAt),
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 60);

      const totalRevenueGrosze = recentPayments
        .filter((p) => p.status === 'paid' && p.provider === 'stripe')
        .reduce((sum, p) => sum + p.amountGrosze, 0);

      const paymentErrors = errorDocs.map((eDoc) => ({
        id: eDoc.id,
        uid: String(eDoc.data.uid || ''),
        planId:
          eDoc.data.planId === 'monthly' ||
          eDoc.data.planId === 'quarterly' ||
          eDoc.data.planId === 'yearly'
            ? eDoc.data.planId
            : undefined,
        provider: 'stripe',
        stripeSessionId:
          typeof eDoc.data.stripeSessionId === 'string'
            ? eDoc.data.stripeSessionId
            : undefined,
        errorCode: String(eDoc.data.errorCode || 'ERROR'),
        errorMessage: String(eDoc.data.errorMessage || ''),
        createdAt: asIsoString(eDoc.data.createdAt),
      }));

      const catalogItems = catalogDocs.map((cDoc) => ({
        id: cDoc.id,
        category:
          cDoc.data.category === 'frame' ||
          cDoc.data.category === 'background' ||
          cDoc.data.category === 'theme'
            ? cDoc.data.category
            : 'theme',
        name: String(cDoc.data.name || ''),
        description: String(cDoc.data.description || ''),
        primaryHex: String(cDoc.data.primaryHex || '#FFD700'),
        secondaryHex:
          typeof cDoc.data.secondaryHex === 'string'
            ? cDoc.data.secondaryHex
            : undefined,
        previewImageUrl:
          typeof cDoc.data.previewImageUrl === 'string'
            ? cDoc.data.previewImageUrl
            : undefined,
        active: Boolean(cDoc.data.active),
        createdBy: String(cDoc.data.createdBy || ''),
        createdAt: asIsoString(cDoc.data.createdAt),
        updatedAt: asIsoString(cDoc.data.updatedAt),
      }));

      const emailCfg = getEmailProviderConfig();
      const emailLogs = emailLogDocs.map((lDoc) => ({
        id: lDoc.id,
        uid: String(lDoc.data.uid || ''),
        eventType: String(lDoc.data.eventType || 'test_preview'),
        planId:
          typeof lDoc.data.planId === 'string' ? lDoc.data.planId : undefined,
        recipientMasked: String(lDoc.data.recipientMasked || ''),
        subject: String(lDoc.data.subject || ''),
        provider: String(lDoc.data.provider || 'none'),
        status: String(lDoc.data.status || 'skipped_unconfigured'),
        providerMessageId:
          typeof lDoc.data.providerMessageId === 'string'
            ? lDoc.data.providerMessageId
            : undefined,
        errorMessage:
          typeof lDoc.data.errorMessage === 'string'
            ? lDoc.data.errorMessage
            : undefined,
        createdAt: asIsoString(lDoc.data.createdAt),
      }));

      res.json({
        stats: {
          activeCount,
          cancelledCount,
          expiredCount,
          testGrantsCount,
          totalRevenueGrosze,
          paymentErrorsCount: paymentErrors.length,
        },
        emailStats: {
          configured: emailCfg.configured,
          provider: emailCfg.provider,
          missingEnvVars: emailCfg.missingEnvVars,
          sentCount: emailLogs.filter((l) => l.status === 'sent').length,
          skippedCount: emailLogs.filter((l) => l.status === 'skipped_unconfigured')
            .length,
          failedCount: emailLogs.filter((l) => l.status === 'failed').length,
        },
        subscriptions,
        recentPayments,
        paymentErrors,
        catalogItems,
        emailLogs,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // POST /api/admin/premium/grant-test - Audited Admin test access grant/revoke
  // ---------------------------------------------------------------------------
  router.post('/premium/grant-test', requireStaff, requireAdmin, async (req: RequestWithStaff, res) => {
    try {
      const staff = req.staff!;
      const identifier = sanitizeNote(req.body?.targetIdentifier, 128);
      const durationRaw = Number(req.body?.durationDays);
      const durationDays: 0 | 7 | 14 | 30 =
        durationRaw === 0 || durationRaw === 7 || durationRaw === 14 || durationRaw === 30
          ? durationRaw
          : 7;
      const planId =
        req.body?.planId === 'quarterly' || req.body?.planId === 'yearly'
          ? req.body.planId
          : 'monthly';
      const reason = sanitizeNote(req.body?.reason, 280);

      if (!identifier || reason.length < 3) {
        res.status(400).json({
          error: 'Podaj poprawny @handle / UID użytkownika oraz powód audytowy (min. 3 znaki).',
        });
        return;
      }

      const targetUser = await resolveUserByIdentifier(staff.idToken, identifier);
      if (!targetUser) {
        res.status(404).json({ error: 'Nie znaleziono użytkownika o podanym @handle lub UID.' });
        return;
      }

      const targetUid = targetUser.id;
      const existingSub = await getFirestoreDoc(
        config,
        staff.idToken,
        'subscriptions',
        targetUid
      ).catch(() => null);

      const nowDate = new Date();
      const writes: FirestoreWrite[] = [];

      if (durationDays === 0) {
        if (existingSub) {
          writes.push({
            currentDocument: { exists: true },
            update: {
              name: getFullDocumentName(config, 'subscriptions', targetUid),
              fields: toFirestoreFields({
                status: 'expired',
                autoRenew: false,
                grantReason: reason,
              }),
            },
            updateMask: {
              fieldPaths: ['status', 'autoRenew', 'grantReason', 'updatedAt'],
            },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
          });
        }
        writes.push({
          currentDocument: { exists: true },
          update: {
            name: getFullDocumentName(config, 'users', targetUid),
            fields: toFirestoreFields({
              premiumStatus: 'expired',
              premiumAutoRenew: false,
            }),
          },
          updateMask: {
            fieldPaths: ['premiumStatus', 'premiumAutoRenew', 'updatedAt'],
          },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        });
        writes.push(
          buildAdminLogWrite({
            config,
            staff,
            eventType: 'premium_test_revoke',
            targetType: 'user',
            targetId: targetUid,
            summary: `Revoked test Premium access for @${String(targetUser.data.handle || targetUid)}`,
            details: reason,
          })
        );
      } else {
        const expiresDate = new Date(
          nowDate.getTime() + durationDays * 24 * 60 * 60 * 1000
        );
        const testSessionId = `admin_test_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
        const existingCustomization =
          targetUser.data.premiumCustomization &&
          typeof targetUser.data.premiumCustomization === 'object'
            ? targetUser.data.premiumCustomization
            : {
                themeId: 'royal-gold',
                frameId: 'golden-glow',
                backgroundId: 'golden-luxury',
                profileStyleId: 'obsidian-editorial',
                showBadge: true,
                accentColorId: 'gold',
                decorationId: 'gold-aura',
                badgeStyleId: 'diamond-gold',
              };

        writes.push({
          currentDocument: { exists: Boolean(existingSub) },
          update: {
            name: getFullDocumentName(config, 'subscriptions', targetUid),
            fields: toFirestoreFields({
              uid: targetUid,
              planId,
              status: 'active',
              provider: 'admin_test',
              paymentStatus: 'test_grant',
              providerTransactionId: testSessionId,
              currency: 'PLN',
              amountGrosze: 0,
              autoRenew: false,
              grantedByAdminId: staff.uid,
              grantReason: reason,
              expiresAt: expiresDate,
            }),
          },
          updateMask: existingSub
            ? {
                fieldPaths: [
                  'planId',
                  'status',
                  'provider',
                  'paymentStatus',
                  'providerTransactionId',
                  'amountGrosze',
                  'autoRenew',
                  'grantedByAdminId',
                  'grantReason',
                  'startedAt',
                  'expiresAt',
                  'updatedAt',
                ],
              }
            : undefined,
          updateTransforms: [
            { fieldPath: 'startedAt', setToServerValue: 'REQUEST_TIME' },
            ...(!existingSub
              ? [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' as const }]
              : []),
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        });

        writes.push({
          currentDocument: { exists: false },
          update: {
            name: getFullDocumentName(
              config,
              `subscriptions/${targetUid}/payments`,
              makeDocId('tpay')
            ),
            fields: toFirestoreFields({
              uid: targetUid,
              planId,
              amountGrosze: 0,
              currency: 'PLN',
              provider: 'admin_test',
              stripeSessionId: testSessionId,
              providerTransactionId: testSessionId,
              status: 'paid',
              periodStart: nowDate,
              periodEnd: expiresDate,
            }),
          },
          updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        });

        writes.push({
          currentDocument: { exists: true },
          update: {
            name: getFullDocumentName(config, 'users', targetUid),
            fields: toFirestoreFields({
              premiumPlan: planId,
              premiumStatus: 'active',
              premiumExpiresAt: expiresDate,
              premiumAutoRenew: false,
              premiumCustomization: existingCustomization,
            }),
          },
          updateMask: {
            fieldPaths: [
              'premiumPlan',
              'premiumStatus',
              'premiumStartedAt',
              'premiumExpiresAt',
              'premiumAutoRenew',
              'premiumCustomization',
              'updatedAt',
            ],
          },
          updateTransforms: [
            { fieldPath: 'premiumStartedAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        });

        writes.push({
          currentDocument: { exists: false },
          update: {
            name: getFullDocumentName(config, 'notifications', makeDocId('notif')),
            fields: toFirestoreFields({
              recipientId: targetUid,
              actorId: staff.uid,
              actorName: 'Vibely Admin',
              actorHandle: 'admin',
              type: 'system',
              entityType: 'system',
              entityId: 'premium_test_grant',
              title: 'Przyznano dostęp testowy Vibely Premium',
              previewText: `Administrator przyznał testowy dostęp Premium na ${durationDays} dni.`,
              read: false,
            }),
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        });

        writes.push(
          buildAdminLogWrite({
            config,
            staff,
            eventType: 'premium_test_grant',
            targetType: 'user',
            targetId: targetUid,
            summary: `Granted ${durationDays}d test Premium (${planId}) to @${String(targetUser.data.handle || targetUid)}`,
            details: reason,
          })
        );
      }

      await commitFirestoreWrites(config, staff.idToken, writes);

      res.json({
        ok: true,
        targetUid,
        handle: String(targetUser.data.handle || ''),
        durationDays,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // POST /api/admin/premium/catalog - Create or update Premium Gallery catalog item
  // ---------------------------------------------------------------------------
  router.post('/premium/catalog', requireStaff, requireAdmin, async (req: RequestWithStaff, res) => {
    try {
      const staff = req.staff!;
      const existingId = sanitizeId(req.body?.id);
      const itemId = existingId || makeDocId('pcat');
      const category =
        req.body?.category === 'frame' ||
        req.body?.category === 'background' ||
        req.body?.category === 'theme'
          ? req.body.category
          : 'theme';
      const name = sanitizeNote(req.body?.name, 64);
      const description = sanitizeNote(req.body?.description, 220);
      const primaryHex =
        typeof req.body?.primaryHex === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test(req.body.primaryHex.trim())
          ? req.body.primaryHex.trim().toUpperCase()
          : '#FFD700';
      const secondaryHex =
        typeof req.body?.secondaryHex === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test(req.body.secondaryHex.trim())
          ? req.body.secondaryHex.trim().toUpperCase()
          : undefined;
      const previewImageUrl =
        typeof req.body?.previewImageUrl === 'string' &&
        req.body.previewImageUrl.trim().length <= 450000 &&
        (req.body.previewImageUrl.trim().startsWith('https://') ||
          req.body.previewImageUrl.trim().startsWith('data:image/'))
          ? req.body.previewImageUrl.trim()
          : undefined;
      const active = req.body?.active !== false;

      if (name.length < 2 || description.length < 2) {
        res.status(400).json({ error: 'Nazwa i opis muszą mieć co najmniej 2 znaki.' });
        return;
      }

      const existingDoc = existingId
        ? await getFirestoreDoc(config, staff.idToken, 'premiumCatalog', existingId).catch(
            () => null
          )
        : null;

      const writes: FirestoreWrite[] = [
        {
          currentDocument: { exists: Boolean(existingDoc) },
          update: {
            name: getFullDocumentName(config, 'premiumCatalog', itemId),
            fields: toFirestoreFields({
              category,
              name,
              description,
              primaryHex,
              ...(secondaryHex ? { secondaryHex } : {}),
              ...(previewImageUrl ? { previewImageUrl } : {}),
              active,
              createdBy: existingDoc
                ? String(existingDoc.data.createdBy || staff.uid)
                : staff.uid,
            }),
          },
          updateMask: existingDoc
            ? {
                fieldPaths: [
                  'category',
                  'name',
                  'description',
                  'primaryHex',
                  ...(secondaryHex ? ['secondaryHex'] : []),
                  ...(previewImageUrl ? ['previewImageUrl'] : []),
                  'active',
                  'updatedAt',
                ],
              }
            : undefined,
          updateTransforms: [
            ...(!existingDoc
              ? [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' as const }]
              : []),
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
        buildAdminLogWrite({
          config,
          staff,
          eventType: 'premium_catalog_update',
          targetType: 'premium',
          targetId: itemId,
          summary: `${existingDoc ? 'Updated' : 'Created'} Premium catalog ${category}: ${name}`,
          details: `active=${active}, primaryHex=${primaryHex}`,
        }),
      ];

      await commitFirestoreWrites(config, staff.idToken, writes);

      res.json({
        ok: true,
        item: {
          id: itemId,
          category,
          name,
          description,
          primaryHex,
          secondaryHex,
          previewImageUrl,
          active,
          createdBy: existingDoc
            ? String(existingDoc.data.createdBy || staff.uid)
            : staff.uid,
          createdAt: existingDoc
            ? asIsoString(existingDoc.data.createdAt)
            : new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // POST /api/admin/premium/send-trial-reminders - Scan & dispatch ending trial emails
  // ---------------------------------------------------------------------------
  router.post(
    '/premium/send-trial-reminders',
    requireStaff,
    requireAdmin,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const subDocs = await runFirestoreQuery(config, staff.idToken, {
          from: [{ collectionId: 'subscriptions' }],
          limit: 100,
        }).catch(() => []);

        const nowMs = Date.now();
        const maxWindowMs = 3 * 24 * 60 * 60 * 1000;
        let eligibleCount = 0;
        let sentCount = 0;
        let skippedCount = 0;
        let alreadySentCount = 0;
        const results: Array<{
          uid: string;
          status: string;
          recipientMasked?: string;
        }> = [];

        for (const subDoc of subDocs) {
          const d = subDoc.data;
          const isTrial =
            d.provider === 'trial' || d.paymentStatus === 'trial';
          const status = String(d.status || 'none');
          const expiresIso = asIsoString(d.expiresAt);
          const expiresMs = new Date(expiresIso).getTime();
          const msLeft = expiresMs - nowMs;

          if (
            !isTrial ||
            (status !== 'active' && status !== 'cancelled') ||
            !Number.isFinite(expiresMs) ||
            msLeft <= 0 ||
            msLeft > maxWindowMs
          ) {
            continue;
          }

          eligibleCount += 1;
          const uid = String(d.uid || subDoc.id);
          const daysRemaining = Math.max(
            1,
            Math.ceil(msLeft / (24 * 60 * 60 * 1000))
          );
          const expiryDayKey =
            expiresIso.slice(0, 10).replace(/[^0-9]/g, '') || 'soon';
          const logId = `eml_trial_end_${uid.slice(0, 20)}_${expiryDayKey}`;

          const existingLog = await getFirestoreDoc(
            config,
            staff.idToken,
            'premiumEmailLogs',
            logId
          ).catch(() => null);
          if (existingLog) {
            alreadySentCount += 1;
            results.push({ uid, status: 'already_sent' });
            continue;
          }

          const [settingsDoc, privateDoc, userDoc] = await Promise.all([
            getFirestoreDoc(config, staff.idToken, 'userSettings', uid).catch(
              () => null
            ),
            getFirestoreDoc(
              config,
              staff.idToken,
              `users/${uid}/private`,
              'info'
            ).catch(() => null),
            getFirestoreDoc(config, staff.idToken, 'users', uid).catch(
              () => null
            ),
          ]);

          if (settingsDoc?.data?.emailNotifications === false) {
            skippedCount += 1;
            results.push({ uid, status: 'opted_out' });
            continue;
          }

          const targetEmail =
            typeof privateDoc?.data?.email === 'string'
              ? privateDoc.data.email.trim().toLowerCase()
              : '';
          if (!targetEmail) {
            skippedCount += 1;
            results.push({ uid, status: 'missing_email' });
            continue;
          }

          const emailRes = await sendPremiumTransactionalEmail({
            toEmail: targetEmail,
            recipientName:
              typeof userDoc?.data?.displayName === 'string'
                ? userDoc.data.displayName
                : undefined,
            eventType: 'trial_ending_soon',
            planName: 'Vibely Premium · 7 dni próbnych',
            priceFormattedPln: '0,00 zł',
            expiresAtIso: expiresIso,
            remainingDays: daysRemaining,
            transactionId:
              typeof d.providerTransactionId === 'string'
                ? d.providerTransactionId
                : undefined,
            language: settingsDoc?.data?.language === 'pl' ? 'pl' : 'en',
          });

          const writes: FirestoreWrite[] = [
            buildPremiumEmailLogWrite({
              config,
              logId,
              uid,
              eventType: 'trial_ending_soon',
              planId: 'monthly',
              result: emailRes,
            }),
          ];

          const notifId = `prem_exp_${uid.slice(0, 24)}_${expiryDayKey}`;
          const existingNotif = await getFirestoreDoc(
            config,
            staff.idToken,
            'notifications',
            notifId
          ).catch(() => null);
          if (!existingNotif) {
            writes.push({
              currentDocument: { exists: false },
              update: {
                name: getFullDocumentName(config, 'notifications', notifId),
                fields: toFirestoreFields({
                  recipientId: uid,
                  actorId: staff.uid,
                  actorName: 'Vibely Premium',
                  actorHandle: 'premium',
                  type: 'system',
                  entityType: 'system',
                  entityId: 'premium_expiring_soon',
                  title: `Okres próbny Vibely Premium kończy się za ${daysRemaining} dni`,
                  previewText:
                    'Wybierz plan Miesięczny (0,50 zł), 3 Miesiące (20,99 zł) lub Roczny (80,00 zł), aby zachować swoje motywy.',
                  read: false,
                }),
              },
              updateTransforms: [
                { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            });
          }

          await commitFirestoreWrites(config, staff.idToken, writes).catch(
            () => null
          );

          if (emailRes.status === 'sent') {
            sentCount += 1;
          } else {
            skippedCount += 1;
          }
          results.push({
            uid,
            status: emailRes.status,
            recipientMasked: emailRes.recipientMasked,
          });
        }

        await commitFirestoreWrites(config, staff.idToken, [
          buildAdminLogWrite({
            config,
            staff,
            eventType: 'premium_trial_reminders_run',
            targetType: 'premium',
            targetId: 'trial_reminders',
            summary: `Checked ${subDocs.length} subscriptions (${eligibleCount} ending soon): sent=${sentCount}, skipped=${skippedCount}, alreadySent=${alreadySentCount}`,
          }),
        ]).catch(() => null);

        res.json({
          ok: true,
          scannedCount: subDocs.length,
          eligibleCount,
          sentCount,
          skippedCount,
          alreadySentCount,
          results,
        });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  // ---------------------------------------------------------------------------
  // GET /api/admin/premium/stripe-connect/status - Live Stripe account, balance, payouts & webhook diagnostics
  // ---------------------------------------------------------------------------
  router.get(
    '/premium/stripe-connect/status',
    requireStaff,
    requireAdmin,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const origin = resolveAdminAppOrigin(req);
        const expectedWebhookUrl = `${origin}/api/premium/webhook`;
        const diagnostics = await getStripeLiveDiagnostics({
          config,
          idToken: staff.idToken,
          expectedWebhookUrl,
        });
        res.json(diagnostics);
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  // ---------------------------------------------------------------------------
  // POST /api/admin/premium/stripe-connect/onboard - Create or resume Stripe Connect Express onboarding
  // ---------------------------------------------------------------------------
  router.post(
    '/premium/stripe-connect/onboard',
    requireStaff,
    requireAdmin,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const stripeCfg = getStripeServerConfig();
        if (!stripeCfg.configured) {
          res.status(503).json({
            error:
              'Klucz STRIPE_SECRET_KEY nie jest jeszcze ustawiony w zmiennych środowiskowych serwera.',
            code: 'STRIPE_UNCONFIGURED',
          });
          return;
        }

        const existingCfgDoc = await getFirestoreDoc(
          config,
          staff.idToken,
          'premiumConfig',
          'stripe'
        ).catch(() => null);

        const requestedAccountId =
          typeof req.body?.accountId === 'string' ? req.body.accountId.trim() : '';
        const existingAccountId =
          typeof existingCfgDoc?.data?.destinationAccountId === 'string'
            ? existingCfgDoc.data.destinationAccountId.trim()
            : '';

        let accountId = STRIPE_ACCOUNT_ID_REGEX.test(requestedAccountId)
          ? requestedAccountId
          : STRIPE_ACCOUNT_ID_REGEX.test(existingAccountId)
          ? existingAccountId
          : '';

        const feeRaw = Number(
          req.body?.applicationFeePercent ??
            existingCfgDoc?.data?.applicationFeePercent ??
            0
        );
        const applicationFeePercent =
          Number.isFinite(feeRaw) && feeRaw >= 0 && feeRaw <= 50
            ? Math.round(feeRaw)
            : 0;

        if (accountId) {
          const lookup = await fetchStripeAccountSummary(stripeCfg.secretKey, accountId);
          if (!lookup.account) {
            res.status(400).json({
              error:
                lookup.error ||
                'Nie znaleziono konta Stripe Connect o podanym identyfikatorze acct_...',
            });
            return;
          }
        } else {
          const rawCountry =
            typeof req.body?.country === 'string'
              ? req.body.country.trim().toUpperCase()
              : 'PL';
          const country = /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : 'PL';
          const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
          const email = isValidEmailAddress(rawEmail) ? rawEmail.slice(0, 120) : '';

          const createParams = new URLSearchParams({
            type: 'express',
            country,
            'capabilities[card_payments][requested]': 'true',
            'capabilities[transfers][requested]': 'true',
            'metadata[source]': 'vibely_admin',
            'metadata[createdByUid]': staff.uid,
          });
          if (email) {
            createParams.set('email', email);
          }

          const createRes = await stripeApiRequest<{ id?: string }>({
            secretKey: stripeCfg.secretKey,
            method: 'POST',
            path: '/accounts',
            formParams: createParams,
          });
          if (!createRes.ok || !createRes.data.id) {
            res.status(502).json({
              error:
                createRes.data.error?.message ||
                'Stripe odrzucił utworzenie konta Connect (sprawdź czy Stripe Connect jest włączony na Twoim koncie Stripe).',
            });
            return;
          }
          accountId = createRes.data.id;
        }

        const origin = resolveAdminAppOrigin(req);
        const linkParams = new URLSearchParams({
          account: accountId,
          type: 'account_onboarding',
          refresh_url: `${origin}/admin?tab=premium&stripe_connect=refresh`,
          return_url: `${origin}/admin?tab=premium&stripe_connect=return`,
        });

        const linkRes = await stripeApiRequest<{ url?: string }>({
          secretKey: stripeCfg.secretKey,
          method: 'POST',
          path: '/account_links',
          formParams: linkParams,
        });
        if (!linkRes.ok || !linkRes.data.url) {
          res.status(502).json({
            error:
              linkRes.data.error?.message ||
              'Nie udało się wygenerować linku onboardingowego Stripe.',
          });
          return;
        }

        await commitFirestoreWrites(config, staff.idToken, [
          {
            update: {
              name: getFullDocumentName(config, 'premiumConfig', 'stripe'),
              fields: toFirestoreFields({
                mode: 'connect',
                destinationAccountId: accountId,
                applicationFeePercent,
                updatedBy: staff.uid,
              }),
            },
            updateTransforms: [
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          },
          buildAdminLogWrite({
            config,
            staff,
            eventType: 'stripe_connect_update',
            targetType: 'premium',
            targetId: accountId,
            summary: `Started Stripe Connect Express onboarding for ${accountId} (fee=${applicationFeePercent}%)`,
          }),
        ]);

        res.json({
          ok: true,
          accountId,
          onboardingUrl: linkRes.data.url,
        });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  // ---------------------------------------------------------------------------
  // POST /api/admin/premium/stripe-connect/routing - Switch between Direct & Connect payouts
  // ---------------------------------------------------------------------------
  router.post(
    '/premium/stripe-connect/routing',
    requireStaff,
    requireAdmin,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const stripeCfg = getStripeServerConfig();
        const mode = req.body?.mode === 'connect' ? 'connect' : 'direct';
        const destinationAccountId =
          typeof req.body?.destinationAccountId === 'string'
            ? req.body.destinationAccountId.trim()
            : '';
        const feeRaw = Number(req.body?.applicationFeePercent ?? 0);
        const applicationFeePercent =
          mode === 'connect' && Number.isFinite(feeRaw) && feeRaw >= 0 && feeRaw <= 50
            ? Math.round(feeRaw)
            : 0;

        if (mode === 'connect') {
          if (!STRIPE_ACCOUNT_ID_REGEX.test(destinationAccountId)) {
            res.status(400).json({
              error: 'Podaj prawidłowy identyfikator konta Stripe Connect (np. acct_1234...).',
            });
            return;
          }
          if (!stripeCfg.configured) {
            res.status(503).json({
              error:
                'Dodaj klucz STRIPE_SECRET_KEY na serwerze, aby zweryfikować docelowe konto Stripe Connect.',
            });
            return;
          }

          const [platformRes, destRes] = await Promise.all([
            fetchStripeAccountSummary(stripeCfg.secretKey),
            fetchStripeAccountSummary(stripeCfg.secretKey, destinationAccountId),
          ]);
          if (!destRes.account) {
            res.status(400).json({
              error:
                destRes.error ||
                'Stripe nie potwierdził podanego konta docelowego Connect.',
            });
            return;
          }
          if (platformRes.account && platformRes.account.id === destRes.account.id) {
            res.status(400).json({
              error:
                'To jest Twoje własne konto platformy Stripe — do bezpośrednich wpływów wybierz tryb Direct.',
            });
            return;
          }
        }

        const configFields: Record<string, unknown> =
          mode === 'connect'
            ? {
                mode: 'connect',
                destinationAccountId,
                applicationFeePercent,
                updatedBy: staff.uid,
              }
            : {
                mode: 'direct',
                applicationFeePercent: 0,
                updatedBy: staff.uid,
              };

        await commitFirestoreWrites(config, staff.idToken, [
          {
            update: {
              name: getFullDocumentName(config, 'premiumConfig', 'stripe'),
              fields: toFirestoreFields(configFields),
            },
            updateTransforms: [
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          },
          buildAdminLogWrite({
            config,
            staff,
            eventType: 'stripe_connect_update',
            targetType: 'premium',
            targetId: mode === 'connect' ? destinationAccountId : 'direct',
            summary:
              mode === 'connect'
                ? `Switched Premium payout routing to Connect (${destinationAccountId}, fee=${applicationFeePercent}%)`
                : 'Switched Premium payout routing to Direct (100% to platform Stripe account)',
          }),
        ]);

        const origin = resolveAdminAppOrigin(req);
        const diagnostics = await getStripeLiveDiagnostics({
          config,
          idToken: staff.idToken,
          expectedWebhookUrl: `${origin}/api/premium/webhook`,
        });

        res.json({
          ok: true,
          diagnostics,
        });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  // ---------------------------------------------------------------------------
  // POST /api/admin/premium/stripe-connect/webhook-setup - Verify or register webhook endpoint in Stripe
  // ---------------------------------------------------------------------------
  router.post(
    '/premium/stripe-connect/webhook-setup',
    requireStaff,
    requireAdmin,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const stripeCfg = getStripeServerConfig();
        if (!stripeCfg.configured) {
          res.status(503).json({
            error: 'Klucz STRIPE_SECRET_KEY nie jest skonfigurowany na serwerze.',
          });
          return;
        }

        const origin = resolveAdminAppOrigin(req);
        const webhookUrl = `${origin}/api/premium/webhook`;

        const listRes = await stripeApiRequest<{
          data?: Array<{ id: string; url: string; status: string }>;
        }>({
          secretKey: stripeCfg.secretKey,
          method: 'GET',
          path: '/webhook_endpoints?limit=25',
        });

        if (listRes.ok && Array.isArray(listRes.data.data)) {
          const existing = listRes.data.data.find(
            (item) =>
              item.url.replace(/\/+$/, '') === webhookUrl.replace(/\/+$/, '') &&
              item.status === 'enabled'
          );
          if (existing) {
            res.json({
              ok: true,
              alreadyExists: true,
              endpointId: existing.id,
              url: existing.url,
            });
            return;
          }
        }

        const createParams = new URLSearchParams({
          url: webhookUrl,
        });
        for (const eventName of REQUIRED_STRIPE_WEBHOOK_EVENTS) {
          createParams.append('enabled_events[]', eventName);
        }

        const createRes = await stripeApiRequest<{
          id?: string;
          url?: string;
          secret?: string;
        }>({
          secretKey: stripeCfg.secretKey,
          method: 'POST',
          path: '/webhook_endpoints',
          formParams: createParams,
        });

        if (!createRes.ok || !createRes.data.id) {
          res.status(502).json({
            error:
              createRes.data.error?.message ||
              'Stripe odrzucił rejestrację endpointu webhook.',
          });
          return;
        }

        await commitFirestoreWrites(config, staff.idToken, [
          buildAdminLogWrite({
            config,
            staff,
            eventType: 'stripe_connect_update',
            targetType: 'premium',
            targetId: createRes.data.id,
            summary: `Registered Stripe webhook endpoint ${webhookUrl}`,
          }),
        ]).catch(() => null);

        res.json({
          ok: true,
          alreadyExists: false,
          endpointId: createRes.data.id,
          url: createRes.data.url || webhookUrl,
          createdSecret: createRes.data.secret,
        });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  // ---------------------------------------------------------------------------
  // Admin Custom Email & Firestore `mail` Collection Queue
  // ---------------------------------------------------------------------------
  function mapOutboundMailDoc(docItem: FirestoreDocResult) {
    const d = docItem.data;
    const msg =
      d.message && typeof d.message === 'object'
        ? (d.message as Record<string, unknown>)
        : {};
    const delivery =
      d.delivery && typeof d.delivery === 'object'
        ? (d.delivery as Record<string, unknown>)
        : {};
    const deliveryState =
      typeof delivery.state === 'string' ? delivery.state.toUpperCase() : '';
    const rawStatus = typeof d.status === 'string' ? d.status : '';
    const derivedStatus =
      rawStatus === 'sent' || deliveryState === 'SUCCESS'
        ? 'sent'
        : rawStatus === 'failed' || deliveryState === 'ERROR'
        ? 'failed'
        : rawStatus === 'skipped_unconfigured'
        ? 'skipped_unconfigured'
        : 'queued';
    const createdBy = typeof d.createdBy === 'string' ? d.createdBy : '';
    const toList = parseEmailRecipientList(d.to, 20);
    const ccList = parseEmailRecipientList(d.cc, 20);
    const bccList = parseEmailRecipientList(d.bcc, 20);
    const rawToText = Array.isArray(d.to)
      ? d.to.filter((v) => typeof v === 'string').join(', ')
      : typeof d.to === 'string'
      ? d.to
      : '';
    return {
      id: docItem.id,
      to: toList.length > 0 ? toList : rawToText ? [rawToText] : [],
      cc: ccList,
      bcc: bccList,
      replyTo: typeof d.replyTo === 'string' ? d.replyTo : undefined,
      from: typeof d.from === 'string' ? d.from : undefined,
      subject: typeof msg.subject === 'string' ? msg.subject : '(brak tematu)',
      text: typeof msg.text === 'string' ? msg.text : '',
      hasHtml: typeof msg.html === 'string' && msg.html.trim().length > 0,
      status: derivedStatus as 'queued' | 'sent' | 'skipped_unconfigured' | 'failed',
      provider:
        typeof d.provider === 'string'
          ? d.provider
          : deliveryState === 'SUCCESS'
          ? 'firebase_extension'
          : 'none',
      providerMessageId:
        typeof d.providerMessageId === 'string' ? d.providerMessageId : undefined,
      errorMessage:
        typeof d.errorMessage === 'string'
          ? d.errorMessage
          : typeof delivery.error === 'string'
          ? delivery.error
          : undefined,
      source: createdBy ? ('admin_panel' as const) : ('console' as const),
      createdBy: createdBy || undefined,
      createdAt: asIsoString(d.createdAt || delivery.startTime),
      updatedAt: asIsoString(d.updatedAt || delivery.endTime || d.createdAt),
    };
  }

  router.get('/mail', requireStaff, requireAdmin, async (req: RequestWithStaff, res) => {
    try {
      const staff = req.staff!;
      const cfg = getEmailProviderConfig();
      const docs = await runFirestoreQuery(config, staff.idToken, {
        from: [{ collectionId: 'mail' }],
        orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
        limit: 100,
      }).catch(() =>
        runFirestoreQuery(config, staff.idToken, {
          from: [{ collectionId: 'mail' }],
          limit: 100,
        }).catch(() => [])
      );

      const items = docs
        .map(mapOutboundMailDoc)
        .sort(
          (a, b) =>
            new Date(b.updatedAt || b.createdAt).getTime() -
            new Date(a.updatedAt || a.createdAt).getTime()
        );

      res.json({
        providerStatus: {
          configured: cfg.configured,
          provider: cfg.provider,
          fromAddress: cfg.fromAddress,
          missingEnvVars: cfg.missingEnvVars,
        },
        counts: {
          total: items.length,
          queued: items.filter((i) => i.status === 'queued').length,
          sent: items.filter((i) => i.status === 'sent').length,
          failed: items.filter((i) => i.status === 'failed').length,
          skipped: items.filter((i) => i.status === 'skipped_unconfigured').length,
          fromConsole: items.filter((i) => i.source === 'console').length,
        },
        items,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  router.post(
    '/mail/send',
    requireStaff,
    requireAdmin,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const to = parseEmailRecipientList(req.body?.to, 20);
        const cc = parseEmailRecipientList(req.body?.cc, 20);
        const bcc = parseEmailRecipientList(req.body?.bcc, 20);
        const replyToRaw =
          typeof req.body?.replyTo === 'string' ? req.body.replyTo.trim() : '';
        const replyToList = parseEmailRecipientList(replyToRaw, 1);
        const replyTo = replyToList[0];
        const subject = sanitizeNote(req.body?.subject, 200);
        const text =
          typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 38000) : '';
        const rawHtml =
          typeof req.body?.html === 'string' ? req.body.html.trim().slice(0, 75000) : '';
        const useBrandedTemplate = req.body?.useBrandedTemplate !== false;
        const queueOnly = Boolean(req.body?.queueOnly);

        if (to.length === 0) {
          res.status(400).json({
            error: 'Podaj przynajmniej jeden poprawny adres e-mail odbiorcy.',
          });
          return;
        }
        if (!subject) {
          res.status(400).json({ error: 'Temat wiadomości jest wymagany.' });
          return;
        }
        if (!text && !rawHtml) {
          res.status(400).json({ error: 'Wpisz treść wiadomości e-mail.' });
          return;
        }

        const mailId = makeDocId('mail');
        const messageObj: Record<string, unknown> = {
          subject,
          text: text || '(wiadomość HTML)',
        };
        if (rawHtml && !useBrandedTemplate) {
          messageObj.html = sanitizeEmailHtml(rawHtml);
        }

        if (queueOnly) {
          await commitFirestoreWrites(config, staff.idToken, [
            {
              currentDocument: { exists: false },
              update: {
                name: getFullDocumentName(config, 'mail', mailId),
                fields: toFirestoreFields({
                  to,
                  ...(cc.length > 0 ? { cc } : {}),
                  ...(bcc.length > 0 ? { bcc } : {}),
                  ...(replyTo ? { replyTo } : {}),
                  message: messageObj,
                  status: 'queued',
                  provider: 'none',
                  useBrandedTemplate,
                  createdBy: staff.uid,
                  delivery: {
                    state: 'PENDING',
                    attempts: 0,
                  },
                }),
              },
              updateTransforms: [
                { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            },
            buildAdminLogWrite({
              config,
              staff,
              eventType: 'admin_email_send',
              targetType: 'mail',
              targetId: mailId,
              summary: `Queued email to ${to.length} recipient(s): ${subject.slice(0, 80)}`,
            }),
          ]);

          res.json({
            ok: true,
            id: mailId,
            status: 'queued',
            provider: 'none',
            to,
            subject,
          });
          return;
        }

        const origin = resolveAdminAppOrigin(req);
        const sendResult = await sendCustomOutboundEmail({
          to,
          cc,
          bcc,
          replyTo,
          subject,
          text,
          customHtml: rawHtml || undefined,
          useBrandedTemplate,
          appOrigin: origin,
        });

        const storedMessage: Record<string, unknown> = {
          subject: sendResult.subject,
          text: text || '(wiadomość HTML)',
          ...(rawHtml && !useBrandedTemplate ? { html: sanitizeEmailHtml(rawHtml) } : {}),
        };

        const deliveryState =
          sendResult.status === 'sent'
            ? 'SUCCESS'
            : sendResult.status === 'failed'
            ? 'ERROR'
            : 'PENDING';

        await commitFirestoreWrites(config, staff.idToken, [
          {
            currentDocument: { exists: false },
            update: {
              name: getFullDocumentName(config, 'mail', mailId),
              fields: toFirestoreFields({
                to,
                ...(cc.length > 0 ? { cc } : {}),
                ...(bcc.length > 0 ? { bcc } : {}),
                ...(replyTo ? { replyTo } : {}),
                message: storedMessage,
                status: sendResult.status,
                provider: sendResult.provider,
                useBrandedTemplate,
                ...(sendResult.providerMessageId
                  ? { providerMessageId: sendResult.providerMessageId }
                  : {}),
                ...(sendResult.errorMessage
                  ? { errorMessage: sendResult.errorMessage }
                  : {}),
                createdBy: staff.uid,
                delivery: {
                  state: deliveryState,
                  attempts: sendResult.status === 'skipped_unconfigured' ? 0 : 1,
                  ...(sendResult.errorMessage
                    ? { error: sendResult.errorMessage.slice(0, 380) }
                    : {}),
                },
              }),
            },
            updateTransforms: [
              { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          },
          buildAdminLogWrite({
            config,
            staff,
            eventType: 'admin_email_send',
            targetType: 'mail',
            targetId: mailId,
            summary: `Email (${sendResult.status}) to ${to.length} recipient(s): ${subject.slice(0, 80)}`,
          }),
        ]);

        res.json({
          ok: sendResult.status === 'sent',
          id: mailId,
          status: sendResult.status,
          provider: sendResult.provider,
          providerMessageId: sendResult.providerMessageId,
          errorMessage: sendResult.errorMessage,
          to,
          subject: sendResult.subject,
        });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  router.post(
    '/mail/process-queue',
    requireStaff,
    requireAdmin,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const cfg = getEmailProviderConfig();
        if (!cfg.configured) {
          res.status(503).json({
            error:
              'Dostawca poczty e-mail nie jest skonfigurowany na serwerze (ustaw RESEND_API_KEY lub SMTP_HOST/SMTP_USER/SMTP_PASS + EMAIL_FROM).',
            code: 'EMAIL_UNCONFIGURED',
          });
          return;
        }

        const docs = await runFirestoreQuery(config, staff.idToken, {
          from: [{ collectionId: 'mail' }],
          limit: 50,
        }).catch(() => []);

        const pendingDocs = docs.filter((docItem) => {
          const d = docItem.data;
          const status = typeof d.status === 'string' ? d.status : '';
          const delivery =
            d.delivery && typeof d.delivery === 'object'
              ? (d.delivery as Record<string, unknown>)
              : {};
          const state =
            typeof delivery.state === 'string' ? delivery.state.toUpperCase() : '';
          if (status === 'sent' || state === 'SUCCESS') return false;
          return true;
        });

        const origin = resolveAdminAppOrigin(req);
        let sentCount = 0;
        let failedCount = 0;
        let skippedCount = 0;
        const writes: FirestoreWrite[] = [];
        const batch = pendingDocs.slice(0, 20);

        for (const docItem of batch) {
          const d = docItem.data;
          const msg =
            d.message && typeof d.message === 'object'
              ? (d.message as Record<string, unknown>)
              : {};
          const to = parseEmailRecipientList(d.to, 20);
          const cc = parseEmailRecipientList(d.cc, 20);
          const bcc = parseEmailRecipientList(d.bcc, 20);
          const replyToList = parseEmailRecipientList(d.replyTo, 1);
          const subject = typeof msg.subject === 'string' ? msg.subject : '';
          const text = typeof msg.text === 'string' ? msg.text : '';
          const rawHtml = typeof msg.html === 'string' ? msg.html : '';
          const useBrandedTemplate =
            d.useBrandedTemplate === undefined ? !rawHtml : Boolean(d.useBrandedTemplate);

          if (to.length === 0 || !subject.trim()) {
            skippedCount += 1;
            continue;
          }

          const sendResult = await sendCustomOutboundEmail({
            to,
            cc,
            bcc,
            replyTo: replyToList[0],
            fromOverride: typeof d.from === 'string' ? d.from : undefined,
            subject,
            text,
            customHtml: rawHtml || undefined,
            useBrandedTemplate,
            appOrigin: origin,
          });

          if (sendResult.status === 'sent') sentCount += 1;
          else if (sendResult.status === 'failed') failedCount += 1;
          else skippedCount += 1;

          const prevDelivery =
            d.delivery && typeof d.delivery === 'object'
              ? (d.delivery as Record<string, unknown>)
              : {};
          const prevAttempts =
            typeof prevDelivery.attempts === 'number' ? prevDelivery.attempts : 0;

          const fields: Record<string, unknown> = {
            status: sendResult.status,
            provider: sendResult.provider,
            ...(sendResult.providerMessageId
              ? { providerMessageId: sendResult.providerMessageId }
              : {}),
            ...(sendResult.errorMessage
              ? { errorMessage: sendResult.errorMessage }
              : {}),
            delivery: {
              state:
                sendResult.status === 'sent'
                  ? 'SUCCESS'
                  : sendResult.status === 'failed'
                  ? 'ERROR'
                  : 'PENDING',
              attempts: prevAttempts + 1,
              ...(sendResult.errorMessage
                ? { error: sendResult.errorMessage.slice(0, 380) }
                : {}),
            },
          };

          const fieldPaths = ['status', 'provider', 'delivery', 'updatedAt'];
          if (sendResult.providerMessageId) fieldPaths.push('providerMessageId');
          if (sendResult.errorMessage) fieldPaths.push('errorMessage');

          writes.push({
            currentDocument: { exists: true },
            update: {
              name: getFullDocumentName(config, 'mail', docItem.id),
              fields: toFirestoreFields(fields),
            },
            updateMask: { fieldPaths },
            updateTransforms: [
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          });
        }

        if (writes.length > 0) {
          writes.push(
            buildAdminLogWrite({
              config,
              staff,
              eventType: 'admin_email_send',
              targetType: 'mail',
              targetId: 'queue_batch',
              summary: `Processed mail queue: sent=${sentCount}, failed=${failedCount}, skipped=${skippedCount}`,
            })
          );
          await commitFirestoreWrites(config, staff.idToken, writes);
        }

        res.json({
          ok: true,
          scanned: batch.length,
          sent: sentCount,
          failed: failedCount,
          skipped: skippedCount,
        });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  router.delete(
    '/mail/:mailId',
    requireStaff,
    requireAdmin,
    async (req: RequestWithStaff, res) => {
      try {
        const staff = req.staff!;
        const mailId = sanitizeId(req.params.mailId);
        if (!mailId) {
          res.status(400).json({ error: 'Invalid mailId' });
          return;
        }
        await commitFirestoreWrites(config, staff.idToken, [
          {
            delete: getFullDocumentName(config, 'mail', mailId),
          },
        ]);
        res.json({ ok: true, id: mailId });
      } catch (err) {
        handleApiError(res, err);
      }
    }
  );

  return router;
}
