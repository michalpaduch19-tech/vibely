import crypto from 'node:crypto';
import {
  VIBE_BADGE_COLLECTIONS,
  VIBE_BADGES_CATALOG,
} from '../src/data/vibeBadgesCatalog.ts';
import {
  BADGE_CATEGORY_META,
  BADGE_RARITY_META,
  LEGACY_BADGE_ID_MAP,
  MAX_PINNED_BADGES,
  type BadgeCategory,
  type BadgeCollectionDefinition,
  type BadgeCollectionId,
  type BadgeCollectionProgress,
  type BadgeDefinition,
  type BadgeMetricKey,
  type BadgeRarity,
  type BadgeSuspiciousFlag,
  type BadgeUnlockHistoryItem,
  type UserBadgeRecord,
  type UserBadgeViewItem,
  type UserVibeBadgesPayload,
} from '../src/types/badges.ts';
import {
  commitFirestoreWrites,
  getFirestoreDoc,
  getFullDocumentName,
  runFirestoreQuery,
  toFirestoreFields,
  type FirestoreConfig,
  type FirestoreDocResult,
  type FirestoreWrite,
} from './firestoreRest.ts';

function toMillis(raw: unknown): number | null {
  if (!raw) return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toIsoDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function toIsoMonth(ms: number): string {
  return new Date(ms).toISOString().slice(0, 7);
}

function normalizeMessageForSpam(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

function isQualityText(text: string, minLen = 4): boolean {
  const normalized = normalizeMessageForSpam(text);
  if (normalized.length < minLen) return false;
  // Filter pure repetition like "aaaaaa" or "!!!!!!"
  const uniqueChars = new Set(normalized.replace(/\s/g, '')).size;
  return uniqueChars >= 2;
}

function countNonSpamMessages(
  docs: FirestoreDocResult[],
  textFields: string[],
  timeField = 'createdAt',
): { count: number; timestamps: number[]; midnightCount: number; activeDays: Set<string>; burstCount: number } {
  const seenRecent = new Map<string, number>();
  const timestamps: number[] = [];
  const activeDays = new Set<string>();
  let count = 0;
  let midnightCount = 0;

  // Sort chronologically so duplicate burst detection is deterministic
  const rows = docs
    .map((doc) => {
      let text = '';
      for (const f of textFields) {
        const val = doc.data[f];
        if (typeof val === 'string' && val.trim().length > 0) {
          text = val;
          break;
        }
      }
      const ms = toMillis(doc.data[timeField]) ?? toMillis(doc.data.timestamp) ?? null;
      return { text, ms, hasMedia: Boolean(doc.data.mediaUrl || doc.data.imageUrl || doc.data.attachments) };
    })
    .sort((a, b) => (a.ms ?? 0) - (b.ms ?? 0));

  for (const row of rows) {
    const normalized = normalizeMessageForSpam(row.text);
    const quality = row.hasMedia || isQualityText(row.text, 4);
    if (!quality) continue;

    // Anti-spam: skip exact duplicate message repeated within 60 seconds
    if (normalized && row.ms !== null) {
      const prev = seenRecent.get(normalized);
      if (prev !== undefined && row.ms - prev < 60_000) {
        continue;
      }
      seenRecent.set(normalized, row.ms);
    }

    count += 1;
    if (row.ms !== null) {
      timestamps.push(row.ms);
      activeDays.add(toIsoDay(row.ms));
      const hour = new Date(row.ms).getUTCHours();
      if (hour === 0 || hour === 1) {
        midnightCount += 1;
      }
    }
  }

  // Detect suspicious burst (> 50 quality messages within any 10-minute sliding window)
  let maxInWindow = 0;
  let start = 0;
  for (let end = 0; end < timestamps.length; end += 1) {
    while (timestamps[end] - timestamps[start] > 10 * 60_000) {
      start += 1;
    }
    const windowSize = end - start + 1;
    if (windowSize > maxInWindow) maxInWindow = windowSize;
  }

  return { count, timestamps, midnightCount, activeDays, burstCount: maxInWindow };
}

function getSeasonFromMonth(month1to12: number): 'winter' | 'spring' | 'summer' | 'autumn' {
  if (month1to12 === 12 || month1to12 <= 2) return 'winter';
  if (month1to12 >= 3 && month1to12 <= 5) return 'spring';
  if (month1to12 >= 6 && month1to12 <= 8) return 'summer';
  return 'autumn';
}

function countQuery(
  config: FirestoreConfig,
  idToken: string,
  collectionId: string,
  fieldPath: string,
  value: string,
  limit = 600,
): Promise<FirestoreDocResult[]> {
  return runFirestoreQuery(config, idToken, {
    from: [{ collectionId }],
    where: {
      fieldFilter: {
        field: { fieldPath },
        op: 'EQUAL',
        value: { stringValue: value },
      },
    },
    limit,
  }).catch(() => []);
}

export async function loadEffectiveCatalog(
  config: FirestoreConfig,
  idToken: string,
): Promise<{
  badges: BadgeDefinition[];
  collections: BadgeCollectionDefinition[];
}> {
  const [customBadgeDocs, collectionOverrideDocs] = await Promise.all([
    runFirestoreQuery(config, idToken, {
      from: [{ collectionId: 'vibeBadgesCatalog' }],
      limit: 250,
    }).catch(() => []),
    runFirestoreQuery(config, idToken, {
      from: [{ collectionId: 'vibeBadgeCollections' }],
      limit: 40,
    }).catch(() => []),
  ]);

  const overrideMap = new Map<string, Partial<BadgeDefinition>>();
  const customOnly: BadgeDefinition[] = [];

  for (const doc of customBadgeDocs) {
    const d = doc.data;
    const id = String(d.id || doc.id);
    if (!id) continue;
    const patch: Partial<BadgeDefinition> = {
      id,
      ...(typeof d.name === 'string' && d.name.trim() ? { name: d.name.trim() } : {}),
      ...(typeof d.description === 'string' ? { description: d.description.trim() } : {}),
      ...(typeof d.conditionLabel === 'string' ? { conditionLabel: d.conditionLabel.trim() } : {}),
      ...(typeof d.icon === 'string' && d.icon.trim() ? { icon: d.icon.trim() } : {}),
      ...(typeof d.category === 'string' ? { category: d.category as BadgeCategory } : {}),
      ...(typeof d.rarity === 'string' ? { rarity: d.rarity as BadgeRarity } : {}),
      ...(typeof d.collectionId === 'string'
        ? { collectionId: d.collectionId as BadgeCollectionId }
        : {}),
      ...(typeof d.metricKey === 'string' ? { metricKey: d.metricKey as BadgeMetricKey } : {}),
      ...(typeof d.target === 'number' && Number.isFinite(d.target) && d.target > 0
        ? { target: Math.round(d.target) }
        : {}),
      ...(typeof d.isActive === 'boolean' ? { isActive: d.isActive } : {}),
      ...(typeof d.isSecret === 'boolean' ? { isSecret: d.isSecret } : {}),
      ...(typeof d.isSeasonal === 'boolean' ? { isSeasonal: d.isSeasonal } : {}),
      ...(typeof d.coreRequired === 'boolean' ? { coreRequired: d.coreRequired } : {}),
      ...(d.seasonWindow && typeof d.seasonWindow === 'object'
        ? { seasonWindow: d.seasonWindow as BadgeDefinition['seasonWindow'] }
        : {}),
      ...(typeof d.isCustom === 'boolean' ? { isCustom: d.isCustom } : {}),
      ...(typeof d.createdAt === 'string' ? { createdAt: d.createdAt } : {}),
      ...(typeof d.updatedAt === 'string' ? { updatedAt: d.updatedAt } : {}),
    };
    overrideMap.set(id, patch);
  }

  const baseIds = new Set(VIBE_BADGES_CATALOG.map((b) => b.id));
  const mergedBase = VIBE_BADGES_CATALOG.map((b) => {
    const ov = overrideMap.get(b.id);
    if (!ov) return b;
    return { ...b, ...ov };
  });

  for (const [id, ov] of overrideMap.entries()) {
    if (!baseIds.has(id) && ov.name && ov.metricKey && ov.target) {
      customOnly.push({
        id,
        name: ov.name,
        description: ov.description || 'Specjalna odznaka VibeBadges.',
        conditionLabel: ov.conditionLabel || `Osiągnij ${ov.target}`,
        icon: ov.icon || 'Award',
        category: ov.category || 'special',
        rarity: ov.rarity || 'rare',
        collectionId: ov.collectionId || 'anniversary_collection',
        metricKey: ov.metricKey,
        target: ov.target,
        isActive: ov.isActive !== false,
        isSecret: Boolean(ov.isSecret),
        isSeasonal: Boolean(ov.isSeasonal),
        coreRequired: ov.coreRequired ?? false,
        isCustom: true,
        createdAt: ov.createdAt,
        updatedAt: ov.updatedAt,
      });
    }
  }

  const colOverrides = new Map<string, Partial<BadgeCollectionDefinition>>();
  for (const doc of collectionOverrideDocs) {
    const d = doc.data;
    const id = String(d.id || doc.id);
    colOverrides.set(id, {
      ...(typeof d.isActive === 'boolean' ? { isActive: d.isActive } : {}),
      ...(typeof d.name === 'string' && d.name.trim() ? { name: d.name.trim() } : {}),
      ...(typeof d.description === 'string' && d.description.trim()
        ? { description: d.description.trim() }
        : {}),
    });
  }

  const collections = VIBE_BADGE_COLLECTIONS.map((col) => ({
    ...col,
    ...(colOverrides.get(col.id) ?? {}),
  }));

  return {
    badges: [...mergedBase, ...customOnly],
    collections,
  };
}

interface StoredBadgeState {
  records: Map<string, UserBadgeRecord>;
  pinnedBadgeIds: string[];
  favoriteBadgeIds: string[];
  hiddenBadgeIds: string[];
  mutedNotifications: boolean;
  history: BadgeUnlockHistoryItem[];
  evaluatedAt: string | null;
  lastMetrics: Record<string, number>;
}

export function parseStoredBadgeState(rawData: Record<string, unknown> | null): StoredBadgeState {
  const records = new Map<string, UserBadgeRecord>();
  const history: BadgeUnlockHistoryItem[] = [];

  if (rawData) {
    // 1. Parse new badgesV2 map/list
    const rawV2 = rawData.badgesV2;
    if (Array.isArray(rawV2)) {
      for (const entry of rawV2) {
        if (!entry || typeof entry !== 'object') continue;
        const obj = entry as Record<string, unknown>;
        const id = String(obj.id || '').trim();
        if (!id) continue;
        records.set(id, {
          id,
          unlockedAt: String(obj.unlockedAt || new Date().toISOString()),
          progress: Number(obj.progress || 0),
          target: Number(obj.target || 1),
          source:
            obj.source === 'manual' || obj.source === 'legacy' ? obj.source : 'auto',
          ...(typeof obj.grantedBy === 'string' ? { grantedBy: obj.grantedBy } : {}),
          ...(typeof obj.grantReason === 'string' ? { grantReason: obj.grantReason } : {}),
        });
      }
    }

    // 2. Backwards compatibility with legacy `unlocked` array
    if (Array.isArray(rawData.unlocked)) {
      for (const entry of rawData.unlocked) {
        if (!entry || typeof entry !== 'object') continue;
        const obj = entry as Record<string, unknown>;
        const rawId = String(obj.id || '').trim();
        const mappedId = LEGACY_BADGE_ID_MAP[rawId] || rawId;
        if (mappedId && !records.has(mappedId)) {
          records.set(mappedId, {
            id: mappedId,
            unlockedAt: String(obj.unlockedAt || new Date().toISOString()),
            progress: Number(obj.progress || 1),
            target: Number(obj.target || 1),
            source: 'legacy',
          });
        }
      }
    }

    if (Array.isArray(rawData.history)) {
      for (const entry of rawData.history) {
        if (!entry || typeof entry !== 'object') continue;
        const obj = entry as Record<string, unknown>;
        if (!obj.badgeId) continue;
        history.push({
          id: String(obj.id || `${obj.badgeId}_${obj.unlockedAt || ''}`),
          badgeId: String(obj.badgeId),
          badgeName: String(obj.badgeName || obj.badgeId),
          rarity: (String(obj.rarity || 'common') as BadgeRarity),
          category: (String(obj.category || 'activity') as BadgeCategory),
          unlockedAt: String(obj.unlockedAt || new Date().toISOString()),
          source: obj.source === 'manual' || obj.source === 'legacy' ? obj.source : 'auto',
          ...(typeof obj.reason === 'string' ? { reason: obj.reason } : {}),
        });
      }
    }
  }

  const cleanIds = (raw: unknown, max: number): string[] => {
    if (!Array.isArray(raw)) return [];
    const out: string[] = [];
    const seen = new Set<string>();
    for (const item of raw) {
      if (typeof item !== 'string') continue;
      const mapped = LEGACY_BADGE_ID_MAP[item] || item;
      if (!seen.has(mapped)) {
        seen.add(mapped);
        out.push(mapped);
      }
      if (out.length >= max) break;
    }
    return out;
  };

  const lastMetrics: Record<string, number> = {};
  if (rawData?.metrics && typeof rawData.metrics === 'object') {
    for (const [k, v] of Object.entries(rawData.metrics as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        lastMetrics[k] = v;
      }
    }
  }

  return {
    records,
    pinnedBadgeIds: cleanIds(rawData?.pinnedBadgeIds, MAX_PINNED_BADGES),
    favoriteBadgeIds: cleanIds(rawData?.favoriteBadgeIds, 100),
    hiddenBadgeIds: cleanIds(rawData?.hiddenBadgeIds, 250),
    mutedNotifications: Boolean(rawData?.mutedNotifications),
    history: history.slice(0, 120),
    evaluatedAt: typeof rawData?.evaluatedAt === 'string' ? rawData.evaluatedAt : null,
    lastMetrics,
  };
}

function buildPayload(params: {
  uid: string;
  isOwner: boolean;
  catalogBadges: BadgeDefinition[];
  collections: BadgeCollectionDefinition[];
  state: StoredBadgeState;
  metrics: Record<string, number>;
  fallbackPinnedIds?: string[];
  newlyUnlocked?: BadgeDefinition[];
}): UserVibeBadgesPayload {
  const { uid, isOwner, catalogBadges, collections, state, metrics } = params;
  const colActiveMap = new Map(collections.map((c) => [c.id, c.isActive !== false]));
  const activeBadges = catalogBadges.filter(
    (b) => b.isActive !== false && colActiveMap.get(b.collectionId) !== false,
  );

  const favSet = new Set(state.favoriteBadgeIds);
  const hiddenSet = new Set(state.hiddenBadgeIds);
  const effectivePinned = (
    state.pinnedBadgeIds.length > 0 ? state.pinnedBadgeIds : params.fallbackPinnedIds || []
  )
    .filter((id) => state.records.has(id))
    .slice(0, MAX_PINNED_BADGES);
  const pinnedSet = new Set(effectivePinned);

  const byRarity: Record<BadgeRarity, { unlocked: number; total: number }> = {
    common: { unlocked: 0, total: 0 },
    uncommon: { unlocked: 0, total: 0 },
    rare: { unlocked: 0, total: 0 },
    epic: { unlocked: 0, total: 0 },
    legendary: { unlocked: 0, total: 0 },
    mythic: { unlocked: 0, total: 0 },
  };
  const byCategory: Record<BadgeCategory, { unlocked: number; total: number }> = {
    activity: { unlocked: 0, total: 0 },
    creativity: { unlocked: 0, total: 0 },
    community: { unlocked: 0, total: 0 },
    explorer: { unlocked: 0, total: 0 },
    mastery: { unlocked: 0, total: 0 },
    special: { unlocked: 0, total: 0 },
    secret: { unlocked: 0, total: 0 },
    seasonal: { unlocked: 0, total: 0 },
  };

  let unlockedCount = 0;
  let inProgressCount = 0;
  let masteryScore = 0;

  const viewItems: UserBadgeViewItem[] = [];
  for (const def of activeBadges) {
    const rec = state.records.get(def.id);
    const isPublic = !hiddenSet.has(def.id);

    // Public viewers only see unlocked public badges (never reveal secret locked hints or hidden badges)
    if (!isOwner && (!rec || !isPublic)) {
      byRarity[def.rarity].total += 1;
      byCategory[def.category].total += 1;
      continue;
    }

    const rawProgress = Math.max(0, Math.round(metrics[def.metricKey] ?? rec?.progress ?? 0));
    const clampedProgress = rec ? def.target : Math.min(def.target, rawProgress);
    const percent = def.target > 0 ? Math.min(100, Math.round((clampedProgress / def.target) * 100)) : 0;
    const status = rec ? 'unlocked' : rawProgress > 0 && !def.isSecret ? 'in_progress' : 'locked';

    byRarity[def.rarity].total += 1;
    byCategory[def.category].total += 1;
    if (rec) {
      unlockedCount += 1;
      byRarity[def.rarity].unlocked += 1;
      byCategory[def.category].unlocked += 1;
      masteryScore += BADGE_RARITY_META[def.rarity].points;
    } else if (status === 'in_progress') {
      inProgressCount += 1;
    }

    // Mask secret badge details if locked (even for owner — adds delight & discovery!)
    const safeDef: BadgeDefinition =
      def.isSecret && !rec
        ? {
            ...def,
            name: 'Sekretna Odznaka',
            description: 'To osiągnięcie jest ukryte. Odkrywaj Vibely, aby je odblokować!',
            conditionLabel: 'Ukryty warunek',
            icon: 'Lock',
          }
        : def;

    viewItems.push({
      definition: safeDef,
      status,
      progress: def.isSecret && !rec ? 0 : clampedProgress,
      target: def.target,
      percent: def.isSecret && !rec ? 0 : percent,
      unlockedAt: rec?.unlockedAt ?? null,
      source: rec?.source ?? null,
      ...(rec?.grantReason ? { grantReason: rec.grantReason } : {}),
      isFavorite: favSet.has(def.id),
      isPinned: pinnedSet.has(def.id),
      isPublic,
    });
  }

  // Collections progress
  const collectionsProgress: BadgeCollectionProgress[] = collections
    .filter((c) => c.isActive !== false)
    .sort((a, b) => a.order - b.order)
    .map((collection) => {
      const colBadges = activeBadges.filter((b) => b.collectionId === collection.id);
      const coreBadges = colBadges.filter((b) => b.coreRequired !== false);
      const unlockedCol = colBadges.filter((b) => {
        const rec = state.records.get(b.id);
        return Boolean(rec) && (isOwner || !hiddenSet.has(b.id));
      }).length;
      const unlockedCore = coreBadges.filter((b) => Boolean(state.records.get(b.id))).length;
      const denom = coreBadges.length > 0 ? coreBadges.length : colBadges.length;
      const numer = coreBadges.length > 0 ? unlockedCore : unlockedCol;
      const percent = denom > 0 ? Math.min(100, Math.round((numer / denom) * 100)) : 0;
      return {
        collection,
        unlockedCount: unlockedCol,
        totalCount: colBadges.length,
        coreUnlockedCount: unlockedCore,
        coreTotalCount: coreBadges.length,
        percent,
        isCompleted: denom > 0 && numer >= denom,
      };
    });

  const recentlyUnlocked = viewItems
    .filter((item) => item.status === 'unlocked' && item.unlockedAt)
    .sort((a, b) => Date.parse(b.unlockedAt || '') - Date.parse(a.unlockedAt || ''))
    .slice(0, 8);

  const totalCount = activeBadges.length;
  const completionPercent = totalCount > 0 ? Math.min(100, Math.round((unlockedCount / totalCount) * 100)) : 0;

  return {
    uid,
    isOwner,
    summary: {
      unlockedCount,
      totalCount,
      inProgressCount,
      completionPercent,
      masteryScore,
      byRarity,
      byCategory,
    },
    badges: viewItems,
    collections: collectionsProgress,
    pinnedBadgeIds: effectivePinned,
    favoriteBadgeIds: isOwner ? state.favoriteBadgeIds : [],
    hiddenBadgeIds: isOwner ? state.hiddenBadgeIds : [],
    mutedNotifications: isOwner ? state.mutedNotifications : false,
    recentlyUnlocked,
    history: isOwner ? state.history : [],
    evaluatedAt: state.evaluatedAt,
    ...(params.newlyUnlocked ? { newlyUnlocked: params.newlyUnlocked } : {}),
  };
}

export async function getUserBadgesView(params: {
  config: FirestoreConfig;
  idToken: string;
  targetUid: string;
  isOwner: boolean;
}): Promise<UserVibeBadgesPayload> {
  const { config, idToken, targetUid, isOwner } = params;
  const [{ badges: catalogBadges, collections }, achDoc, extProfileDoc] = await Promise.all([
    loadEffectiveCatalog(config, idToken),
    getFirestoreDoc(config, idToken, 'profileAchievements', targetUid).catch(() => null),
    getFirestoreDoc(config, idToken, 'userProfiles', targetUid).catch(() => null),
  ]);

  const state = parseStoredBadgeState(achDoc?.data ?? null);
  const fallbackPinned = Array.isArray(extProfileDoc?.data?.pinnedAchievementIds)
    ? (extProfileDoc!.data.pinnedAchievementIds as unknown[])
        .map((x) => String(x || ''))
        .map((id) => LEGACY_BADGE_ID_MAP[id] || id)
        .filter(Boolean)
    : [];

  return buildPayload({
    uid: targetUid,
    isOwner,
    catalogBadges,
    collections,
    state,
    metrics: state.lastMetrics,
    fallbackPinnedIds: fallbackPinned,
  });
}

export async function evaluateAndPersistUserBadges(params: {
  config: FirestoreConfig;
  idToken: string;
  uid: string;
  isAdmin: boolean;
}): Promise<UserVibeBadgesPayload> {
  const { config, idToken, uid } = params;
  const now = new Date();
  const nowIso = now.toISOString();

  // Fetch all real user activity sources in parallel (single-field EQUAL queries — no composite index needed)
  const [
    catalogBundle,
    existingAchDoc,
    userDoc,
    extProfileDoc,
    posts,
    clips,
    moments,
    comments,
    clipComments,
    likesGivenDocs,
    messagesSent,
    followsIn,
    followsOut,
    savedPosts,
    savedClips,
    collectionsDocs,
    dailyVibes,
    visitsGiven,
    circleMembers,
    circlePosts,
    circleMessages,
    circleEvents,
    circlePolls,
    circleVotes,
    circleTasksCreated,
    circleFiles,
    socialLinks,
  ] = await Promise.all([
    loadEffectiveCatalog(config, idToken),
    getFirestoreDoc(config, idToken, 'profileAchievements', uid).catch(() => null),
    getFirestoreDoc(config, idToken, 'users', uid).catch(() => null),
    getFirestoreDoc(config, idToken, 'userProfiles', uid).catch(() => null),
    countQuery(config, idToken, 'posts', 'authorId', uid, 500),
    countQuery(config, idToken, 'clips', 'authorId', uid, 350),
    countQuery(config, idToken, 'moments', 'authorId', uid, 300),
    countQuery(config, idToken, 'comments', 'authorId', uid, 500),
    countQuery(config, idToken, 'clipComments', 'authorId', uid, 400),
    countQuery(config, idToken, 'likes', 'userId', uid, 600),
    countQuery(config, idToken, 'messages', 'senderId', uid, 800),
    countQuery(config, idToken, 'follows', 'targetUserId', uid, 600),
    countQuery(config, idToken, 'follows', 'followerId', uid, 400),
    countQuery(config, idToken, 'savedPosts', 'userId', uid, 300),
    countQuery(config, idToken, 'savedClips', 'userId', uid, 300),
    countQuery(config, idToken, 'collections', 'ownerId', uid, 100),
    countQuery(config, idToken, 'dailyVibeEntries', 'userId', uid, 400),
    countQuery(config, idToken, 'profileVisits', 'visitorId', uid, 350),
    countQuery(config, idToken, 'circleMembers', 'uid', uid, 100),
    countQuery(config, idToken, 'circlePosts', 'authorId', uid, 500),
    countQuery(config, idToken, 'circleMessages', 'senderId', uid, 800),
    countQuery(config, idToken, 'circleEvents', 'authorId', uid, 100),
    countQuery(config, idToken, 'circlePolls', 'authorId', uid, 100),
    countQuery(config, idToken, 'circleVotes', 'uid', uid, 200),
    countQuery(config, idToken, 'circleTasks', 'createdBy', uid, 150),
    countQuery(config, idToken, 'circleFiles', 'uploaderId', uid, 100),
    countQuery(config, idToken, 'userSocialLinks', 'uid', uid, 30),
  ]);

  const { badges: catalogBadges, collections } = catalogBundle;
  const state = parseStoredBadgeState(existingAchDoc?.data ?? null);

  // Anti-spam filtering on messages
  const dmStats = countNonSpamMessages(messagesSent, ['text', 'content', 'body']);
  const circleMsgStats = countNonSpamMessages(circleMessages, ['content', 'text', 'body']);

  // Track active days, seasons, hours, weekends, and monthly creator bursts
  const activeDays = new Set<string>([
    ...dmStats.activeDays,
    ...circleMsgStats.activeDays,
  ]);
  const seasonCounts = { winter: 0, spring: 0, summer: 0, autumn: 0 };
  const monthlyCreates = new Map<string, number>();
  const postDays = new Set<string>();
  const commentDays = new Set<string>();
  const circleMsgDays = new Set<string>();

  let hasNightOwlPost = false;
  let hasEarlyBirdPost = false;
  let weekendCreates = 0;
  let photoPosts = 0;
  let longCaptions = 0;
  const hashtagsSet = new Set<string>();
  let postLikesRecv = 0;
  let clipLikesRecv = 0;
  let commentsRecv = 0;
  let hasSparkPost = false;

  const trackTimestamp = (ms: number | null, bucket: 'create' | 'interact') => {
    if (ms === null) return;
    const d = new Date(ms);
    activeDays.add(toIsoDay(ms));
    const season = getSeasonFromMonth(d.getUTCMonth() + 1);
    seasonCounts[season] += 1;
    if (bucket === 'create') {
      const mKey = toIsoMonth(ms);
      monthlyCreates.set(mKey, (monthlyCreates.get(mKey) || 0) + 1);
      const dayOfWeek = d.getUTCDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) weekendCreates += 1;
      const hour = d.getUTCHours();
      if (hour >= 0 && hour < 5) hasNightOwlPost = true;
      if (hour >= 5 && hour <= 7) hasEarlyBirdPost = true;
    }
  };

  for (const p of posts) {
    const d = p.data;
    const ms = toMillis(d.createdAt);
    trackTimestamp(ms, 'create');
    if (ms !== null) postDays.add(toIsoDay(ms));

    const likes = Number(d.likesCount || 0);
    const comm = Number(d.commentsCount || 0);
    postLikesRecv += likes;
    commentsRecv += comm;
    if (likes >= 25 && comm >= 10) hasSparkPost = true;

    const media = String(d.mediaUrl || d.imageUrl || d.mediaType || '');
    if (media && !media.startsWith('video')) {
      photoPosts += 1;
    } else if (Array.isArray(d.mediaUrls) && d.mediaUrls.length > 0) {
      photoPosts += 1;
    }

    const caption = String(d.caption || d.content || d.text || '');
    if (caption.trim().length >= 120) longCaptions += 1;
    const tags = caption.match(/#[\p{L}\p{N}_]+/gu);
    if (tags) {
      for (const t of tags) hashtagsSet.add(t.toLowerCase());
    }
    if (Array.isArray(d.hashtags)) {
      for (const t of d.hashtags) {
        if (typeof t === 'string' && t.trim()) hashtagsSet.add(t.toLowerCase());
      }
    }
  }

  for (const c of clips) {
    const d = c.data;
    trackTimestamp(toMillis(d.createdAt), 'create');
    clipLikesRecv += Number(d.likesCount || d.votesCount || 0);
    commentsRecv += Number(d.commentsCount || 0);
    const caption = String(d.caption || d.title || '');
    if (caption.trim().length >= 120) longCaptions += 1;
  }

  for (const m of moments) {
    trackTimestamp(toMillis(m.data.createdAt), 'create');
  }

  for (const cm of comments) {
    const ms = toMillis(cm.data.createdAt);
    trackTimestamp(ms, 'interact');
    if (ms !== null) commentDays.add(toIsoDay(ms));
  }
  for (const cm of clipComments) {
    const ms = toMillis(cm.data.createdAt);
    trackTimestamp(ms, 'interact');
    if (ms !== null) commentDays.add(toIsoDay(ms));
  }
  for (const dv of dailyVibes) {
    trackTimestamp(toMillis(dv.data.createdAt) ?? toMillis(dv.data.date), 'interact');
  }
  for (const ms of circleMsgStats.timestamps) {
    circleMsgDays.add(toIsoDay(ms));
    seasonCounts[getSeasonFromMonth(new Date(ms).getUTCMonth() + 1)] += 1;
  }
  for (const ms of dmStats.timestamps) {
    seasonCounts[getSeasonFromMonth(new Date(ms).getUTCMonth() + 1)] += 1;
  }

  // Anti-spam: exclude self-likes (where post author is caller)
  const ownPostIds = new Set(posts.map((p) => p.id));
  const validLikesGiven = likesGivenDocs.filter((l) => {
    const targetPost = String(l.data.postId || '');
    const targetAuthor = String(l.data.postAuthorId || l.data.targetUserId || '');
    if (targetAuthor === uid) return false;
    if (targetPost && ownPostIds.has(targetPost)) return false;
    return true;
  }).length;

  // Circle aggregations
  const circlesJoined = circleMembers.length;
  const circlesFounded = circleMembers.filter((m) => String(m.data.role || '') === 'owner').length;
  const circlesAdminOf = circleMembers.filter((m) =>
    ['owner', 'admin'].includes(String(m.data.role || '')),
  ).length;
  const circleCategories = new Set(
    circleMembers
      .map((m) => String(m.data.circleCategory || m.data.category || '').trim())
      .filter(Boolean),
  ).size;
  const circleThreadsStarted = circleMessages.filter((m) => Boolean(m.data.isThreadStarter || m.data.threadId === m.id)).length;
  const circleTasksCompleted = circleTasksCreated.filter((t) => String(t.data.status || '') === 'done').length;

  // Profile completeness %
  const ud = userDoc?.data ?? {};
  const ep = extProfileDoc?.data ?? {};
  let completenessParts = 0;
  if (ud.displayName || ud.name) completenessParts += 1;
  if (ud.username) completenessParts += 1;
  if (ud.photoURL || ud.avatarUrl) completenessParts += 1;
  if (ud.bio && String(ud.bio).trim().length >= 8) completenessParts += 1;
  if (ep.coverUrl) completenessParts += 1;
  if (Array.isArray(ep.interests) && ep.interests.length > 0) completenessParts += 1;
  if (socialLinks.length > 0 || (Array.isArray(ep.socialLinks) && ep.socialLinks.length > 0)) {
    completenessParts += 1;
  }
  if (state.pinnedBadgeIds.length > 0 || (Array.isArray(ep.pinnedAchievementIds) && ep.pinnedAchievementIds.length > 0)) {
    completenessParts += 1;
  }
  const profileCompletenessPct = Math.round((completenessParts / 8) * 100);
  const customThemeSet = ep.activeThemeId && String(ep.activeThemeId) !== 'midnight' ? 1 : 0;
  const pinnedBadgesCount = Math.max(
    state.pinnedBadgeIds.length,
    Array.isArray(ep.pinnedAchievementIds) ? ep.pinnedAchievementIds.length : 0,
  );

  // Account age (days)
  const createdMs = toMillis(ud.createdAt) ?? Date.now();
  const accountAgeDays = Math.max(1, Math.floor((Date.now() - createdMs) / 86_400_000));

  // Modules explored count
  let modulesExplored = 1; // Profile
  if (posts.length > 0) modulesExplored += 1;
  if (clips.length > 0) modulesExplored += 1;
  if (moments.length > 0) modulesExplored += 1;
  if (messagesSent.length > 0) modulesExplored += 1;
  if (savedPosts.length > 0 || savedClips.length > 0) modulesExplored += 1;
  if (collectionsDocs.length > 0) modulesExplored += 1;
  if (dailyVibes.length > 0) modulesExplored += 1;
  if (circlesJoined > 0) modulesExplored += 1;
  if (circleMessages.length > 0) modulesExplored += 1;
  if (circleEvents.length > 0) modulesExplored += 1;
  if (circlePolls.length > 0 || circleVotes.length > 0) modulesExplored += 1;
  if (circleTasksCreated.length > 0) modulesExplored += 1;
  if (circleFiles.length > 0) modulesExplored += 1;

  // Triple threat check: same day has post + comment + circleMessage
  let hasTripleThreat = false;
  for (const day of postDays) {
    if (commentDays.has(day) && circleMsgDays.has(day)) {
      hasTripleThreat = true;
      break;
    }
  }

  let peakMonthlyCreates = 0;
  for (const cnt of monthlyCreates.values()) {
    if (cnt > peakMonthlyCreates) peakMonthlyCreates = cnt;
  }

  const totalMessages = dmStats.count + circleMsgStats.count;
  const totalComments = comments.length + clipComments.length;
  const totalLikesRecv = postLikesRecv + clipLikesRecv;
  const totalSaved = savedPosts.length + savedClips.length;
  const totalContent = posts.length + clips.length + moments.length;

  const isVerifiedCreator = Boolean(ud.verified || ud.isVerified);
  const totalCircleActions =
    circlePosts.length +
    circleMsgStats.count +
    circleEvents.length +
    circlePolls.length +
    circleVotes.length +
    circleTasksCreated.length +
    circleFiles.length;

  const metrics: Record<string, number> = {
    messages_sent: totalMessages,
    active_days_total: Math.max(activeDays.size, state.lastMetrics.active_days_total || 0),
    comments_written: comments.length,
    clip_comments_written: clipComments.length,
    total_comments_written: totalComments,
    likes_given: validLikesGiven,
    profile_visits_given: visitsGiven.length,
    daily_vibe_entries: dailyVibes.length,

    posts_created: posts.length,
    photo_posts_created: photoPosts,
    clips_created: clips.length,
    moments_created: moments.length,
    total_media_created: photoPosts + clips.length + moments.length,
    total_content_created: totalContent,
    hashtags_used_unique: hashtagsSet.size,
    long_captions_created: longCaptions,
    studio_projects_created: Number(ep.studioProjectsCount || 0),

    followers_count: Math.max(followsIn.length, Number(ud.followersCount || 0)),
    following_count: Math.max(followsOut.length, Number(ud.followingCount || 0)),
    likes_received: postLikesRecv,
    clip_likes_received: clipLikesRecv,
    total_likes_received: totalLikesRecv,
    comments_received: commentsRecv,
    saves_received: 0,
    shares_received: 0,

    circles_joined: circlesJoined,
    circles_founded: circlesFounded,
    circles_admin_of: circlesAdminOf,
    circle_posts_created: circlePosts.length,
    circle_messages_sent: circleMsgStats.count,
    circle_threads_started: circleThreadsStarted,
    circle_reactions_given: 0,
    circle_events_created: circleEvents.length,
    circle_events_attended: circleEvents.length,
    circle_polls_created: circlePolls.length,
    circle_poll_votes_cast: circleVotes.length,
    circle_tasks_completed: circleTasksCompleted,
    circle_files_uploaded: circleFiles.length,
    circle_albums_created: 0,
    circle_voice_joins: 0,

    saved_posts_count: savedPosts.length,
    saved_clips_count: savedClips.length,
    total_saved_items: totalSaved,
    collections_created: collectionsDocs.length,
    social_links_added: Math.max(
      socialLinks.length,
      Array.isArray(ep.socialLinks) ? ep.socialLinks.length : 0,
    ),
    profile_completeness_pct: profileCompletenessPct,
    modules_explored_count: modulesExplored,
    circle_categories_joined: Math.max(circleCategories, circlesJoined >= 2 ? 2 : circlesJoined),
    custom_theme_set: customThemeSet,
    pinned_badges_count: pinnedBadgesCount,

    account_age_days: accountAgeDays,

    secret_night_owl_post: hasNightOwlPost ? 1 : 0,
    secret_early_bird_post: hasEarlyBirdPost ? 1 : 0,
    secret_balanced_creator: posts.length >= 5 && clips.length >= 5 && moments.length >= 5 ? 1 : 0,
    secret_first_poll_vote: circleVotes.length >= 1 && circlePolls.length === 0 ? 1 : 0,
    secret_quiet_supporter: validLikesGiven >= 100 && posts.length < 5 ? 1 : 0,
    secret_profile_artisan:
      profileCompletenessPct >= 100 && customThemeSet === 1 && pinnedBadgesCount >= 1 ? 1 : 0,
    secret_circle_architect:
      circlesFounded >= 1 &&
      circleEvents.length >= 1 &&
      circlePolls.length >= 1 &&
      circleFiles.length >= 1
        ? 1
        : 0,
    secret_conversation_spark: hasSparkPost ? 1 : 0,
    secret_midnight_chat: circleMsgStats.midnightCount > 0 ? 1 : 0,
    secret_collector_mind: collectionsDocs.length >= 5 && totalSaved >= 50 ? 1 : 0,
    secret_triple_threat: hasTripleThreat ? 1 : 0,
    secret_weekend_creator: weekendCreates >= 10 ? 1 : 0,

    seasonal_winter_actions: seasonCounts.winter,
    seasonal_spring_actions: seasonCounts.spring,
    seasonal_summer_actions: seasonCounts.summer,
    seasonal_autumn_actions: seasonCounts.autumn,
    seasonal_anniversary_vibely: Math.floor(accountAgeDays / 365),
    seasonal_anniversary_vibecircle: circlesJoined >= 1 && totalCircleActions >= 25 ? 1 : 0,
    seasonal_creator_event: peakMonthlyCreates,

    verified_creator: isVerifiedCreator ? 1 : 0,
    beta_pioneer: accountAgeDays >= 30 && createdMs < Date.parse('2026-06-01T00:00:00Z') ? 1 : 0,
    founder_circle_early: circlesFounded >= 5 ? 1 : 0,
    manual_only: 0,
  };

  // Multi-pass unlock evaluation (first regular badges, then meta/mastery badges that depend on unlocked counts)
  const colActiveMap = new Map(collections.map((c) => [c.id, c.isActive !== false]));
  const activeCatalog = catalogBadges.filter(
    (b) => b.isActive !== false && colActiveMap.get(b.collectionId) !== false,
  );

  const newlyUnlocked: BadgeDefinition[] = [];
  const evalPass = () => {
    // Recompute meta metrics from currently unlocked set
    let unlockedTotal = 0;
    let epicPlus = 0;
    let masteryPts = 0;
    const catSet = new Set<string>();
    for (const def of activeCatalog) {
      if (state.records.has(def.id)) {
        unlockedTotal += 1;
        masteryPts += BADGE_RARITY_META[def.rarity].points;
        catSet.add(def.category);
        if (['epic', 'legendary', 'mythic'].includes(def.rarity)) {
          epicPlus += 1;
        }
      }
    }
    let completedCols = 0;
    for (const col of collections) {
      if (col.isActive === false || col.isSeasonal) continue;
      const core = activeCatalog.filter((b) => b.collectionId === col.id && b.coreRequired !== false);
      if (core.length > 0 && core.every((b) => state.records.has(b.id))) {
        completedCols += 1;
      }
    }
    metrics.unlocked_badges_count = unlockedTotal;
    metrics.epic_or_higher_count = epicPlus;
    metrics.mastery_score = masteryPts;
    metrics.categories_unlocked_count = catSet.size;
    metrics.collections_completed_count = completedCols;
    metrics.secret_verified_voice = catSet.size >= 6 ? 1 : 0;
    metrics.secret_double_anniversary = accountAgeDays >= 730 && unlockedTotal >= 100 ? 1 : 0;

    let added = false;
    for (const def of activeCatalog) {
      // Never revoke already earned badges!
      if (state.records.has(def.id)) continue;
      if (def.metricKey === 'manual_only') continue;

      const value = Math.max(0, Math.round(metrics[def.metricKey] ?? 0));
      if (value >= def.target) {
        state.records.set(def.id, {
          id: def.id,
          unlockedAt: nowIso,
          progress: def.target,
          target: def.target,
          source: 'auto',
        });
        state.history.unshift({
          id: `hist_${def.id}_${crypto.randomBytes(3).toString('hex')}`,
          badgeId: def.id,
          badgeName: def.name,
          rarity: def.rarity,
          category: def.category,
          unlockedAt: nowIso,
          source: 'auto',
        });
        newlyUnlocked.push(def);
        added = true;
      }
    }
    return added;
  };

  // Up to 3 passes so cascading mastery badges unlock in one single evaluation
  for (let i = 0; i < 3; i += 1) {
    if (!evalPass()) break;
  }

  state.history = state.history.slice(0, 120);
  state.evaluatedAt = nowIso;
  state.lastMetrics = metrics;

  // Persist to profileAchievements/{uid} + keep backwards-compatible `unlocked` array
  const badgesV2List = Array.from(state.records.values());
  const legacyCompatibleUnlocked = badgesV2List.slice(0, 250).map((r) => ({
    id: r.id,
    progress: r.progress,
    target: r.target,
    unlockedAt: r.unlockedAt,
  }));

  const writes: FirestoreWrite[] = [
    {
      update: {
        name: getFullDocumentName(config, 'profileAchievements', uid),
        fields: toFirestoreFields({
          uid,
          badgesV2: badgesV2List,
          unlocked: legacyCompatibleUnlocked,
          pinnedBadgeIds: state.pinnedBadgeIds,
          favoriteBadgeIds: state.favoriteBadgeIds,
          hiddenBadgeIds: state.hiddenBadgeIds,
          mutedNotifications: state.mutedNotifications,
          history: state.history,
          metrics,
          evaluatedAt: nowIso,
          unlockedCount: badgesV2List.length,
        }),
      },
    },
  ];

  // Suspicious rapid-burst detection (anti-manipulation audit alert)
  const suspiciousBurst = Math.max(dmStats.burstCount, circleMsgStats.burstCount);
  if (suspiciousBurst > 50) {
    const flagId = `flag_${uid}_${nowIso.slice(0, 13).replace(/[^0-9]/g, '')}`;
    const flag: BadgeSuspiciousFlag = {
      id: flagId,
      uid,
      reason: `Wykryto nienaturalny skok wiadomości (${suspiciousBurst} wiadomości w 10 minut)`,
      metricKey: dmStats.burstCount >= circleMsgStats.burstCount ? 'messages_sent' : 'circle_messages_sent',
      observedCount: suspiciousBurst,
      windowMinutes: 10,
      detectedAt: nowIso,
      resolved: false,
    };
    writes.push({
      update: {
        name: getFullDocumentName(config, 'vibeBadgeAuditLogs', flagId),
        fields: toFirestoreFields({
          ...flag,
          action: 'suspicious_flag',
          actorId: uid,
          targetUid: uid,
          details: flag.reason,
          createdAt: nowIso,
        }),
      },
    });
  }

  await commitFirestoreWrites(config, idToken, writes).catch((err) => {
    console.error('[badgeEvaluator] Failed to persist badges:', err);
  });

  // Notify user in-app if unlocked & not muted
  if (newlyUnlocked.length > 0 && !state.mutedNotifications) {
    const topBadge = [...newlyUnlocked].sort(
      (a, b) => BADGE_RARITY_META[b.rarity].order - BADGE_RARITY_META[a.rarity].order,
    )[0];
    const notifId = `badge_${uid}_${Date.now()}`;
    await commitFirestoreWrites(config, idToken, [
      {
        update: {
          name: getFullDocumentName(config, 'notifications', notifId),
          fields: toFirestoreFields({
            userId: uid,
            actorId: uid,
            actorName: 'VibeBadges',
            type: 'system',
            message:
              newlyUnlocked.length === 1
                ? `Zdobyłeś nową odznakę: ${topBadge.name} (${BADGE_RARITY_META[topBadge.rarity].label})!`
                : `Zdobyłeś ${newlyUnlocked.length} nowe odznaki! Najwyższa: ${topBadge.name}.`,
            read: false,
            createdAt: nowIso,
          }),
        },
      },
    ]).catch(() => undefined);
  }

  return buildPayload({
    uid,
    isOwner: true,
    catalogBadges,
    collections,
    state,
    metrics,
    newlyUnlocked,
  });
}

export { BADGE_CATEGORY_META, BADGE_RARITY_META };
