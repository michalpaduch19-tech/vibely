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
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const BOOTSTRAP_ADMIN_EMAIL = 'michalpaduch19@gmail.com';

const ALL_THEMES = new Set([
  'midnight',
  'aurora',
  'neon',
  'ocean',
  'lavender',
  'sunset',
  'minimal',
  'cosmic',
]);
const PREMIUM_THEMES = new Set(['neon', 'cosmic']);
const CARD_STYLES = new Set(['glass', 'solid', 'outline', 'minimal']);
const BUTTON_STYLES = new Set(['rounded', 'pill', 'sharp']);
const FONT_STYLES = new Set(['sans', 'display', 'serif', 'mono']);
const PRIVACY_LEVELS = new Set(['public', 'followers', 'private']);
const PLATFORMS = new Set([
  'website',
  'instagram',
  'youtube',
  'tiktok',
  'github',
  'x',
  'discord',
  'other',
]);
const OVERVIEW_SECTIONS = new Set([
  'pinned',
  'posts',
  'clips',
  'moments',
  'collections',
  'widgets',
  'circles',
  'about',
]);
const WIDGET_TYPES = new Set([
  'favorite_music',
  'currently_playing',
  'favorite_games',
  'interests',
  'daily_quote',
  'featured_post',
  'featured_clip',
  'social_links',
  'vibecircle_communities',
  'achievements',
  'creator_stats',
]);
const ACHIEVEMENT_IDS = new Set([
  'early_member',
  'creative_creator',
  'community_member',
  'helpful_member',
  'video_creator',
  'photographer',
  'vibecircle_founder',
  'consistent_creator',
]);

interface VerifiedUser {
  uid: string;
  email: string;
  isPlatformAdmin: boolean;
  idToken: string;
}

interface RequestWithUser extends Request {
  profileUser?: VerifiedUser;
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

function sanitizeUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 320);
    }
    return '';
  } catch {
    return '';
  }
}

function sanitizeMediaUrl(raw: unknown, maxLen = 500000): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('https://') && trimmed.length <= 1024) return trimmed;
  if (trimmed.startsWith('data:image/') && trimmed.length <= maxLen) return trimmed;
  return undefined;
}

function sanitizeStringList(raw: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const v = sanitizeText(item, maxLen);
    if (!v) continue;
    const key = v.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(v);
    if (out.length >= maxItems) break;
  }
  return out;
}

function sanitizePrivacyLevel(raw: unknown, fallback = 'public'): string {
  const v = typeof raw === 'string' ? raw.trim() : '';
  return PRIVACY_LEVELS.has(v) ? v : fallback;
}

function extractBearer(req: Request): string {
  const header = String(req.headers.authorization || '');
  if (!header.toLowerCase().startsWith('bearer ')) return '';
  return header.slice(7).trim();
}

function getDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function sendError(res: Response, err: unknown) {
  if (err instanceof FirestoreRestError) {
    res
      .status(err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500)
      .json({ error: err.message, code: err.code });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  res.status(500).json({ error: message });
}

function canViewerSee(privacy: string | undefined, isOwner: boolean, isFollowing: boolean): boolean {
  if (isOwner) return true;
  if (!privacy || privacy === 'public') return true;
  if (privacy === 'followers') return isFollowing;
  return false;
}

export function createProfileRouter(firebaseConfig: FirestoreConfig): Router {
  const router = Router();
  const app =
    getApps().length > 0 ? getApp() : initializeApp({ projectId: firebaseConfig.projectId });
  const adminAuth = getAuth(app);

  async function requireUser(req: RequestWithUser, res: Response, next: NextFunction) {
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
      const adminDoc = emailVerified
        ? await getFirestoreDoc(firebaseConfig, idToken, 'admins', uid).catch(() => null)
        : null;
      req.profileUser = {
        uid,
        email,
        isPlatformAdmin: emailVerified && (email === BOOTSTRAP_ADMIN_EMAIL || Boolean(adminDoc)),
        idToken,
      };
      next();
    } catch {
      res.status(401).json({ error: 'Invalid or expired Firebase ID token' });
    }
  }

  async function isUserPremiumServer(user: VerifiedUser): Promise<boolean> {
    if (user.isPlatformAdmin) return true;
    const subDoc = await getFirestoreDoc(
      firebaseConfig,
      user.idToken,
      'subscriptions',
      user.uid
    ).catch(() => null);
    if (!subDoc) return false;
    const status = String(subDoc.data.status || '');
    if (status !== 'active' && status !== 'trialing' && status !== 'cancelled') return false;
    const expiresRaw = subDoc.data.expiresAt;
    if (expiresRaw instanceof Date) {
      return expiresRaw.getTime() > Date.now();
    }
    if (typeof expiresRaw === 'string') {
      const parsed = Date.parse(expiresRaw);
      return Number.isFinite(parsed) && parsed > Date.now();
    }
    return false;
  }

  router.use(requireUser);

  // GET /api/profile/analytics?days=7|30|90 (owner only)
  router.get('/analytics', async (req: RequestWithUser, res: Response) => {
    try {
      const user = req.profileUser!;
      const daysRaw = Number(req.query.days || 30);
      const days = daysRaw === 7 || daysRaw === 90 ? daysRaw : 30;
      const now = new Date();
      const cutoff = new Date(now.getTime() - days * 86400_000);
      const cutoffKey = getDateKey(cutoff);

      const [visitDocs, postDocs, clipDocs, followDocs] = await Promise.all([
        runFirestoreQuery(firebaseConfig, user.idToken, {
          from: [{ collectionId: 'profileVisits' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'profileUid' },
              op: 'EQUAL',
              value: { stringValue: user.uid },
            },
          },
          limit: 1000,
        }).catch(() => []),
        runFirestoreQuery(firebaseConfig, user.idToken, {
          from: [{ collectionId: 'posts' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'authorId' },
              op: 'EQUAL',
              value: { stringValue: user.uid },
            },
          },
          limit: 120,
        }).catch(() => []),
        runFirestoreQuery(firebaseConfig, user.idToken, {
          from: [{ collectionId: 'clips' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'authorId' },
              op: 'EQUAL',
              value: { stringValue: user.uid },
            },
          },
          limit: 120,
        }).catch(() => []),
        runFirestoreQuery(firebaseConfig, user.idToken, {
          from: [{ collectionId: 'follows' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'targetUserId' },
              op: 'EQUAL',
              value: { stringValue: user.uid },
            },
          },
          limit: 500,
        }).catch(() => []),
      ]);

      const bucketMap = new Map<
        string,
        { views: number; uniqueVisitors: Set<string>; linkClicks: number; interactions: number }
      >();
      for (let i = days - 1; i >= 0; i -= 1) {
        const d = new Date(now.getTime() - i * 86400_000);
        const key = getDateKey(d);
        bucketMap.set(key, {
          views: 0,
          uniqueVisitors: new Set(),
          linkClicks: 0,
          interactions: 0,
        });
      }

      let totalViews = 0;
      let totalLinkClicks = 0;
      const allUniqueVisitors = new Set<string>();
      for (const doc of visitDocs) {
        const dateKey = String(doc.data.dateKey || '');
        const kind = String(doc.data.kind || 'visit');
        const visitorId = String(doc.data.visitorId || '');
        if (!dateKey || dateKey < cutoffKey) continue;
        const bucket = bucketMap.get(dateKey);
        if (kind === 'link_click') {
          totalLinkClicks += 1;
          if (bucket) bucket.linkClicks += 1;
        } else {
          totalViews += 1;
          if (visitorId) allUniqueVisitors.add(visitorId);
          if (bucket) {
            bucket.views += 1;
            if (visitorId) bucket.uniqueVisitors.add(visitorId);
          }
        }
      }

      let totalInteractions = 0;
      const topPosts = postDocs
        .map((p) => {
          const likes = Number(p.data.likesCount || 0);
          const comments = Number(p.data.commentsCount || 0);
          const score = likes + comments;
          totalInteractions += score;
          const created = typeof p.data.createdAt === 'string' ? p.data.createdAt.slice(0, 10) : '';
          if (created && bucketMap.has(created)) {
            bucketMap.get(created)!.interactions += score;
          }
          return {
            id: p.id,
            title: String(p.data.title || p.data.caption || 'Post').slice(0, 80),
            likesCount: likes,
            commentsCount: comments,
            imageUrl: typeof p.data.imageUrl === 'string' ? p.data.imageUrl : undefined,
          };
        })
        .sort((a, b) => b.likesCount + b.commentsCount - (a.likesCount + a.commentsCount))
        .slice(0, 5);

      const topClips = clipDocs
        .map((c) => {
          const views = Number(c.data.viewsCount || 0);
          const likes = Number(c.data.likesCount || 0);
          totalInteractions += likes;
          return {
            id: c.id,
            title: String(c.data.title || c.data.caption || 'VibeClip').slice(0, 80),
            viewsCount: views,
            likesCount: likes,
            thumbnailUrl: typeof c.data.thumbnailUrl === 'string' ? c.data.thumbnailUrl : undefined,
          };
        })
        .sort((a, b) => b.viewsCount + b.likesCount - (a.viewsCount + a.likesCount))
        .slice(0, 5);

      let newFollowers = 0;
      for (const f of followDocs) {
        const created = typeof f.data.createdAt === 'string' ? f.data.createdAt.slice(0, 10) : '';
        if (created && created >= cutoffKey) {
          newFollowers += 1;
        }
      }

      const daily = Array.from(bucketMap.entries()).map(([date, b]) => ({
        date,
        views: b.views,
        uniqueVisits: b.uniqueVisitors.size,
        linkClicks: b.linkClicks,
        interactions: b.interactions,
      }));

      // Cache owner-private snapshot in profileAnalytics/{uid}
      await commitFirestoreWrites(firebaseConfig, user.idToken, [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'profileAnalytics', user.uid),
            fields: toFirestoreFields({
              uid: user.uid,
              totalViews,
              totalLinkClicks,
              daily: daily.slice(-30),
              updatedAt: new Date(),
            }),
          },
        },
      ]).catch(() => undefined);

      res.json({
        days,
        totalViews,
        uniqueVisits: allUniqueVisitors.size,
        totalLinkClicks,
        totalInteractions,
        newFollowers,
        followersCount: followDocs.length,
        daily,
        topPosts,
        topClips,
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/profile/customization
  router.post('/customization', async (req: RequestWithUser, res: Response) => {
    try {
      const user = req.profileUser!;
      const body = (req.body || {}) as Record<string, unknown>;
      const activeThemeIdRaw = String(body.activeThemeId || 'midnight').trim();
      const activeThemeId = ALL_THEMES.has(activeThemeIdRaw) ? activeThemeIdRaw : 'midnight';
      const animatedCover = Boolean(body.animatedCover);
      const rawHex = String(body.customAccentHex || '#7C5CFF').trim();
      const customAccentHex = HEX_COLOR_REGEX.test(rawHex) ? rawHex : '#7C5CFF';

      const isPremium = await isUserPremiumServer(user);
      const requestsCustomHex =
        Boolean(body.useCustomAccent) &&
        customAccentHex.toLowerCase() !== '#7c5cff';

      if ((PREMIUM_THEMES.has(activeThemeId) || animatedCover || requestsCustomHex) && !isPremium) {
        res.status(403).json({
          error:
            'Wybrany motyw, własny kolor akcentu lub animowana okładka wymagają aktywnej subskrypcji Vibely Premium.',
          code: 'PREMIUM_REQUIRED',
        });
        return;
      }

      const cardStyle = CARD_STYLES.has(String(body.cardStyle))
        ? String(body.cardStyle)
        : 'glass';
      const buttonStyle = BUTTON_STYLES.has(String(body.buttonStyle))
        ? String(body.buttonStyle)
        : 'rounded';
      const fontStyle = FONT_STYLES.has(String(body.fontStyle))
        ? String(body.fontStyle)
        : 'sans';

      const coverOffsetRaw = Number(body.coverOffsetY ?? 50);
      const coverOffsetY = Number.isFinite(coverOffsetRaw)
        ? Math.min(100, Math.max(0, coverOffsetRaw))
        : 50;
      const coverZoomRaw = Number(body.coverZoom ?? 1);
      const coverZoom = Number.isFinite(coverZoomRaw)
        ? Math.min(1.6, Math.max(1, coverZoomRaw))
        : 1;

      const rawPrivacy = (body.privacy && typeof body.privacy === 'object'
        ? body.privacy
        : {}) as Record<string, unknown>;
      const privacy = {
        location: sanitizePrivacyLevel(rawPrivacy.location, 'public'),
        website: sanitizePrivacyLevel(rawPrivacy.website, 'public'),
        socialLinks: sanitizePrivacyLevel(rawPrivacy.socialLinks, 'public'),
        interests: sanitizePrivacyLevel(rawPrivacy.interests, 'public'),
        languages: sanitizePrivacyLevel(rawPrivacy.languages, 'public'),
        circles: sanitizePrivacyLevel(rawPrivacy.circles, 'public'),
        collections: sanitizePrivacyLevel(rawPrivacy.collections, 'public'),
        followers: sanitizePrivacyLevel(rawPrivacy.followers, 'public'),
        activity: sanitizePrivacyLevel(rawPrivacy.activity, 'public'),
        creatorStats: sanitizePrivacyLevel(rawPrivacy.creatorStats, 'private'),
        businessEmail: sanitizePrivacyLevel(rawPrivacy.businessEmail, 'private'),
      };

      const sectionOrder = Array.isArray(body.sectionOrder)
        ? body.sectionOrder
            .map((s) => String(s))
            .filter((s, idx, arr) => OVERVIEW_SECTIONS.has(s) && arr.indexOf(s) === idx)
        : [];
      for (const s of OVERVIEW_SECTIONS) {
        if (!sectionOrder.includes(s)) sectionOrder.push(s);
      }

      const socialLinks = Array.isArray(body.socialLinks)
        ? body.socialLinks
            .slice(0, 8)
            .map((item, idx) => {
              const obj = (item || {}) as Record<string, unknown>;
              const url = sanitizeUrl(obj.url);
              if (!url) return null;
              const platformRaw = String(obj.platform || 'website');
              return {
                id: sanitizeId(obj.id) || `sl_${idx}_${crypto.randomBytes(2).toString('hex')}`,
                platform: PLATFORMS.has(platformRaw) ? platformRaw : 'other',
                label: sanitizeText(obj.label, 40) || platformRaw,
                url,
              };
            })
            .filter(Boolean)
        : [];

      const widgets = Array.isArray(body.widgets)
        ? body.widgets
            .slice(0, 11)
            .map((item, idx) => {
              const obj = (item || {}) as Record<string, unknown>;
              const type = String(obj.type || '');
              if (!WIDGET_TYPES.has(type)) return null;
              const styleRaw = String(obj.styleVariant || 'default');
              return {
                id: sanitizeId(obj.id) || `w_${type}`,
                type,
                title: sanitizeText(obj.title, 48) || type,
                content: sanitizeText(obj.content, 240),
                linkedId: sanitizeId(obj.linkedId) || '',
                styleVariant:
                  styleRaw === 'compact' || styleRaw === 'accent' ? styleRaw : 'default',
                visible: obj.visible !== false,
                privacy: sanitizePrivacyLevel(obj.privacy, 'public'),
                order: typeof obj.order === 'number' ? obj.order : idx,
              };
            })
            .filter(Boolean)
        : [];

      const momentHighlights = Array.isArray(body.momentHighlights)
        ? body.momentHighlights.slice(0, 12).map((item, idx) => {
            const obj = (item || {}) as Record<string, unknown>;
            const cover = sanitizeMediaUrl(obj.coverUrl, 200000);
            return {
              id: sanitizeId(obj.id) || `mh_${idx}_${crypto.randomBytes(2).toString('hex')}`,
              title: sanitizeText(obj.title, 32) || 'Wyróżnione',
              ...(cover ? { coverUrl: cover } : {}),
              momentIds: sanitizeStringList(obj.momentIds, 24, 128),
              visibility: sanitizePrivacyLevel(obj.visibility, 'public'),
            };
          })
        : [];

      const rawCreator = (body.creatorMode && typeof body.creatorMode === 'object'
        ? body.creatorMode
        : {}) as Record<string, unknown>;
      const businessEmail = sanitizeText(rawCreator.businessEmail, 120);
      const creatorMode = {
        enabled: Boolean(rawCreator.enabled),
        category: sanitizeText(rawCreator.category, 40),
        tagline: sanitizeText(rawCreator.tagline, 140),
        showPublicStats: Boolean(rawCreator.showPublicStats),
        businessEmail: privacy.businessEmail === 'public' ? businessEmail : '',
        collaborationsNote: sanitizeText(rawCreator.collaborationsNote, 240),
        portfolioUrl: sanitizeUrl(rawCreator.portfolioUrl),
      };

      const coverUrl = sanitizeMediaUrl(body.coverUrl, 500000);
      const pinnedAchievementIds = sanitizeStringList(body.pinnedAchievementIds, 6, 64).filter(
        (id) => SAFE_ID_REGEX.test(id)
      );

      const profileDoc: Record<string, unknown> = {
        uid: user.uid,
        coverOffsetY,
        coverZoom,
        animatedCover,
        pronouns: sanitizeText(body.pronouns, 40),
        website: sanitizeUrl(body.website),
        interests: sanitizeStringList(body.interests, 16, 32),
        favoriteCategories: sanitizeStringList(body.favoriteCategories, 10, 32),
        languages: sanitizeStringList(body.languages, 8, 28),
        favoriteMusic: sanitizeText(body.favoriteMusic, 140),
        currentlyPlayingOptIn: Boolean(body.currentlyPlayingOptIn),
        currentlyPlaying: body.currentlyPlayingOptIn
          ? sanitizeText(body.currentlyPlaying, 140)
          : '',
        favoriteGames: sanitizeStringList(body.favoriteGames, 12, 40),
        dailyQuote: sanitizeText(body.dailyQuote, 220),
        socialLinks,
        showAvailability: body.showAvailability !== false,
        showCircleCount: body.showCircleCount !== false,
        activeThemeId,
        customAccentHex: isPremium ? customAccentHex : '#7C5CFF',
        cardStyle,
        buttonStyle,
        fontStyle,
        sectionOrder,
        pinnedPostIds: sanitizeStringList(body.pinnedPostIds, 3, 128),
        pinnedClipIds: sanitizeStringList(body.pinnedClipIds, 3, 128),
        pinnedAchievementIds,
        featuredPostId: sanitizeId(body.featuredPostId) || '',
        featuredClipId: sanitizeId(body.featuredClipId) || '',
        momentHighlights,
        widgets,
        creatorMode,
        privacy,
        updatedAt: new Date(),
      };
      if (coverUrl) {
        profileDoc.coverUrl = coverUrl;
      } else if (body.clearCover) {
        profileDoc.coverUrl = '';
      }

      const writes: FirestoreWrite[] = [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'userProfiles', user.uid),
            fields: toFirestoreFields(profileDoc),
          },
        },
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'profileSettings', user.uid),
            fields: toFirestoreFields({
              uid: user.uid,
              businessEmail,
              privacy,
              updatedAt: new Date(),
            }),
          },
        },
      ];

      await commitFirestoreWrites(firebaseConfig, user.idToken, writes);
      res.json({ ok: true, profile: profileDoc });
    } catch (err) {
      sendError(res, err);
    }
  });

  // GET /api/profile/:uid/public
  router.get('/:uid/public', async (req: RequestWithUser, res: Response) => {
    try {
      const user = req.profileUser!;
      const targetUid = sanitizeId(req.params.uid);
      if (!targetUid) {
        res.status(400).json({ error: 'Invalid user ID' });
        return;
      }
      const isOwner = user.uid === targetUid;
      const [profileDoc, followDoc] = await Promise.all([
        getFirestoreDoc(firebaseConfig, user.idToken, 'userProfiles', targetUid).catch(() => null),
        isOwner
          ? Promise.resolve(null)
          : getFirestoreDoc(
              firebaseConfig,
              user.idToken,
              'follows',
              `${user.uid}_${targetUid}`
            ).catch(() => null),
      ]);
      const isFollowing = isOwner || Boolean(followDoc);
      const raw = profileDoc?.data || null;
      if (!raw) {
        res.json({ profile: null, isOwner, isFollowing });
        return;
      }

      const privacy = (raw.privacy && typeof raw.privacy === 'object'
        ? raw.privacy
        : {}) as Record<string, string>;
      const filtered: Record<string, unknown> = { ...raw };
      if (!canViewerSee(privacy.website, isOwner, isFollowing)) filtered.website = '';
      if (!canViewerSee(privacy.socialLinks, isOwner, isFollowing)) filtered.socialLinks = [];
      if (!canViewerSee(privacy.interests, isOwner, isFollowing)) {
        filtered.interests = [];
        filtered.favoriteCategories = [];
      }
      if (!canViewerSee(privacy.languages, isOwner, isFollowing)) filtered.languages = [];
      if (!canViewerSee(privacy.circles, isOwner, isFollowing)) filtered.showCircleCount = false;
      if (Array.isArray(filtered.widgets)) {
        filtered.widgets = filtered.widgets.filter((w) => {
          const obj = (w || {}) as Record<string, unknown>;
          return canViewerSee(String(obj.privacy || 'public'), isOwner, isFollowing);
        });
      }
      if (filtered.creatorMode && typeof filtered.creatorMode === 'object') {
        const cm = { ...(filtered.creatorMode as Record<string, unknown>) };
        if (!canViewerSee(privacy.businessEmail, isOwner, isFollowing)) {
          cm.businessEmail = '';
        }
        if (!canViewerSee(privacy.creatorStats, isOwner, isFollowing) && !cm.showPublicStats) {
          cm.showPublicStats = false;
        }
        filtered.creatorMode = cm;
      }

      res.json({ profile: filtered, isOwner, isFollowing });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/profile/:uid/visit
  router.post('/:uid/visit', async (req: RequestWithUser, res: Response) => {
    try {
      const user = req.profileUser!;
      const targetUid = sanitizeId(req.params.uid);
      if (!targetUid || targetUid === user.uid) {
        res.json({ ok: true, skipped: true });
        return;
      }
      const dateKey = getDateKey();
      const visitId = `${targetUid}_${user.uid}_${dateKey}`.slice(0, 128);
      await commitFirestoreWrites(firebaseConfig, user.idToken, [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'profileVisits', visitId),
            fields: toFirestoreFields({
              profileUid: targetUid,
              visitorId: user.uid,
              dateKey,
              kind: 'visit',
              createdAt: new Date(),
            }),
          },
        },
      ]).catch(() => undefined);
      res.json({ ok: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/profile/:uid/link-click
  router.post('/:uid/link-click', async (req: RequestWithUser, res: Response) => {
    try {
      const user = req.profileUser!;
      const targetUid = sanitizeId(req.params.uid);
      if (!targetUid || targetUid === user.uid) {
        res.json({ ok: true, skipped: true });
        return;
      }
      const dateKey = getDateKey();
      const target = sanitizeText(req.body?.target, 120);
      const hash = crypto.createHash('sha1').update(target || 'link').digest('hex').slice(0, 8);
      const clickId = `clk_${targetUid}_${user.uid}_${dateKey}_${hash}`.slice(0, 128);
      await commitFirestoreWrites(firebaseConfig, user.idToken, [
        {
          update: {
            name: getFullDocumentName(firebaseConfig, 'profileVisits', clickId),
            fields: toFirestoreFields({
              profileUid: targetUid,
              visitorId: user.uid,
              dateKey,
              kind: 'link_click',
              linkTarget: target,
              createdAt: new Date(),
            }),
          },
        },
      ]).catch(() => undefined);
      res.json({ ok: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  // POST /api/profile/:uid/achievements/evaluate
  router.post('/:uid/achievements/evaluate', async (req: RequestWithUser, res: Response) => {
    try {
      const user = req.profileUser!;
      const targetUid = sanitizeId(req.params.uid);
      if (!targetUid) {
        res.status(400).json({ error: 'Invalid user ID' });
        return;
      }
      const [targetUserDoc, posts, clips, memberships, ownedCircles] = await Promise.all([
        getFirestoreDoc(firebaseConfig, user.idToken, 'users', targetUid).catch(() => null),
        runFirestoreQuery(firebaseConfig, user.idToken, {
          from: [{ collectionId: 'posts' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'authorId' },
              op: 'EQUAL',
              value: { stringValue: targetUid },
            },
          },
          limit: 100,
        }).catch(() => []),
        runFirestoreQuery(firebaseConfig, user.idToken, {
          from: [{ collectionId: 'clips' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'authorId' },
              op: 'EQUAL',
              value: { stringValue: targetUid },
            },
          },
          limit: 100,
        }).catch(() => []),
        runFirestoreQuery(firebaseConfig, user.idToken, {
          from: [{ collectionId: 'circleMembers' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'uid' },
              op: 'EQUAL',
              value: { stringValue: targetUid },
            },
          },
          limit: 50,
        }).catch(() => []),
        runFirestoreQuery(firebaseConfig, user.idToken, {
          from: [{ collectionId: 'circles' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'ownerId' },
              op: 'EQUAL',
              value: { stringValue: targetUid },
            },
          },
          limit: 25,
        }).catch(() => []),
      ]);

      const nowIso = new Date().toISOString();
      const postCount = posts.length;
      const photoPostCount = posts.filter((p) => Boolean(p.data.imageUrl)).length;
      const clipCount = clips.length;
      const circleCount = memberships.length;
      const foundedCount = ownedCircles.length;
      const totalLikes =
        posts.reduce((sum, p) => sum + Number(p.data.likesCount || 0), 0) +
        clips.reduce((sum, c) => sum + Number(c.data.likesCount || 0), 0);

      const createdAtStr =
        typeof targetUserDoc?.data.createdAt === 'string' ? targetUserDoc.data.createdAt : '';
      const accountAgeDays = createdAtStr
        ? Math.max(0, Math.floor((Date.now() - Date.parse(createdAtStr)) / 86400_000))
        : 0;

      const unlocked: Array<{
        id: string;
        level: 1 | 2 | 3;
        progress: number;
        target: number;
        unlockedAt: string;
      }> = [];

      const pushBadge = (id: string, value: number, t1: number, t2: number, t3: number) => {
        if (value < t1) return;
        const level: 1 | 2 | 3 = value >= t3 ? 3 : value >= t2 ? 2 : 1;
        const target = level === 1 ? t2 : level === 2 ? t3 : t3;
        unlocked.push({ id, level, progress: value, target, unlockedAt: nowIso });
      };

      if (targetUserDoc) {
        pushBadge('early_member', Math.max(1, accountAgeDays), 1, 30, 180);
      }
      pushBadge('creative_creator', postCount, 3, 10, 25);
      pushBadge('video_creator', clipCount, 1, 5, 15);
      pushBadge('photographer', photoPostCount, 3, 10, 25);
      pushBadge('community_member', circleCount, 1, 3, 8);
      pushBadge('vibecircle_founder', foundedCount, 1, 2, 5);
      pushBadge('helpful_member', totalLikes, 5, 25, 100);
      pushBadge('consistent_creator', postCount + clipCount, 5, 15, 40);

      if (user.uid === targetUid || user.isPlatformAdmin) {
        await commitFirestoreWrites(firebaseConfig, user.idToken, [
          {
            update: {
              name: getFullDocumentName(firebaseConfig, 'profileAchievements', targetUid),
              fields: toFirestoreFields({
                uid: targetUid,
                unlocked,
                evaluatedAt: new Date(),
              }),
            },
          },
        ]);
      }

      res.json({ ok: true, unlocked, evaluatedAt: nowIso });
    } catch (err) {
      sendError(res, err);
    }
  });

  return router;
}
