import { User as FirebaseAuthUser } from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  DocumentData,
  DocumentReference,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryConstraint,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getActiveLanguage, getTranslations, interpolate } from '../../i18n';
import { dispatchPushEvent, type PushCategoryKey } from '../pushService';
import {
  AccentColorId,
  AccessibilityPreferences,
  ActivityEntry,
  AppLanguage,
  AvatarPresetId,
  BlockedUserRecord,
  CHAT_THEME_IDS,
  CHAT_WALLPAPER_IDS,
  ChatPresenceRecord,
  ChatThemeId,
  ChatWallpaperId,
  ClipBreakReminderInterval,
  ClipDraft,
  ClipFeedOrder,
  ClipPoll,
  ClipPreferences,
  CollectionCoverVariant,
  CommentPolicy,
  ConversationRecord,
  CreateMomentInput,
  CreatorWorkspaceSnapshot,
  CreateVibeInput,
  DailyVibeEntry,
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  DEFAULT_CLIP_PREFERENCES,
  DEFAULT_NOTIFICATION_PREFERENCES,
  DEFAULT_RECOMMENDATION_PREFERENCES,
  DirectMessageKind,
  DirectMessageRecord,
  ExploreDiscoveryResult,
  FollowRequestItem,
  FontScaleOption,
  HomeFeedScope,
  HomeFeedSort,
  InteractionPolicy,
  MessageReplyMeta,
  ModerationActionRecord,
  ModerationActionType,
  ModerationStatus,
  ModeratorRoleRecord,
  MomentCreativeBg,
  MomentDurationPreset,
  MomentLikeRecord,
  MomentMediaKind,
  MomentSticker,
  MomentVisibility,
  normalizeVibeMood,
  NotificationCategoryPreferences,
  NotificationEntityType,
  NotificationType,
  PostComment,
  PremiumCustomization,
  PremiumPaymentRecord,
  PremiumPlanId,
  PremiumSubscriptionRecord,
  PremiumSubscriptionStatus,
  RecommendationFeedMode,
  RecommendationPreferences,
  ReportReason,
  ReportTargetType,
  StaffRoleInfo,
  StudioAspectRatio,
  StudioCoverOverlay,
  StudioMediaSegment,
  StudioMusicAttribution,
  StudioPollConfig,
  StudioPollOption,
  StudioPollOptionId,
  StudioStickerLayer,
  StudioTextLayer,
  SUPPORTED_LANGUAGES,
  ThemeMode,
  TrendingTagItem,
  UpdateClipInput,
  UpdateMomentInput,
  UpdatePostInput,
  UpdateProfileInput,
  UserCollection,
  UserProfile,
  UserReportRecord,
  UserSafetyStatus,
  UserSettings,
  VibeItem,
  VibeMoment,
  VibeMood,
  VibeVisibility,
  VIBESPACE_MOODS,
} from '../../types/vibe';
import { formatDisplayNameOnly } from '../../utils/formatters';
import { compressImageToDataUrl } from '../../utils/imageCompression';
import { isVideoMediaUrl } from '../../utils/media';
import {
  hasPremiumRecordExpired,
  sanitizePremiumCustomization,
} from '../../utils/premium';
import {
  DELETED_MESSAGE_SENTINEL,
  decodeMessagePayload,
  encodeMessagePayload,
  isDeletedMessageBody,
} from '../../utils/messagePayload';
import { isAccountVerified } from '../firebase/authService';
import { auth, db } from '../firebase/client';
import { FIRESTORE_COLLECTIONS } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import {
  deleteStorageObject,
  prepareDirectMessageMediaBlob,
  uploadDirectMessageMedia,
  uploadMomentMedia,
  uploadUserAvatar,
  uploadVibeMedia,
} from '../firebase/storageService';
import {
  decryptTextForConversation,
  encryptMediaForConversation,
  encryptTextForConversation,
  ensureMyE2EEIdentity,
  isWebCryptoAvailable,
  subscribeE2EEKeyUpdates,
  subscribePartnerChatKey,
} from '../crypto/e2eeService';
import {
  analyzeContentSafety,
  assertWithinRateLimit,
  recordRateLimitedAction,
} from '../safety/contentSafety';

export const HANDLE_REGEX = /^[a-z0-9_.]{3,28}$/;

export function normalizeHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '_');
}

export function isValidHandleFormat(handle: string): boolean {
  return HANDLE_REGEX.test(handle);
}

function sanitizeHandle(raw: string, fallbackUid: string): string {
  const cleaned = normalizeHandle(raw);
  if (isValidHandleFormat(cleaned)) return cleaned;
  return `user_${fallbackUid.slice(0, 8).toLowerCase()}`;
}

export function extractHashtags(text: string, extraTagsInput?: string | string[]): string[] {
  const tags: string[] = [];
  const seen = new Set<string>();

  const pushTag = (raw: string) => {
    const clean = raw.trim().replace(/^#+/, '').toLowerCase();
    if (!clean || clean.length > 38) return;
    if (!/^[\p{L}\p{N}_]{1,38}$/u.test(clean)) return;
    if (!seen.has(clean) && tags.length < 20) {
      seen.add(clean);
      tags.push(clean);
    }
  };

  const inlineRegex = /(?:^|\s)#([\p{L}\p{N}_]{1,38})/gu;
  let match: RegExpExecArray | null;
  while ((match = inlineRegex.exec(text)) !== null) {
    pushTag(match[1]);
  }

  if (Array.isArray(extraTagsInput)) {
    extraTagsInput.forEach(pushTag);
  } else if (typeof extraTagsInput === 'string' && extraTagsInput.trim()) {
    extraTagsInput
      .split(/[\s,;]+/)
      .filter(Boolean)
      .forEach(pushTag);
  }

  return tags;
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function makeDocId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function isIndexPreconditionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: string }).code;
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return code === 'failed-precondition' || msg.includes('requires an index');
}

function parseAccentColor(raw: unknown): AccentColorId {
  return raw === 'blue' || raw === 'mint' || raw === 'lavender' ? raw : 'violet';
}

const CHAT_WALLPAPER_SET = new Set<string>(CHAT_WALLPAPER_IDS);

function parseChatWallpaper(raw: unknown): ChatWallpaperId {
  return typeof raw === 'string' && CHAT_WALLPAPER_SET.has(raw)
    ? (raw as ChatWallpaperId)
    : 'default';
}

const CHAT_THEME_SET = new Set<string>(CHAT_THEME_IDS);

function parseChatTheme(raw: unknown): ChatThemeId {
  return typeof raw === 'string' && CHAT_THEME_SET.has(raw)
    ? (raw as ChatThemeId)
    : 'default';
}

function parseChatWallpaperImage(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('https://') && trimmed.length <= 1024) return trimmed;
  if (trimmed.startsWith('data:image/') && trimmed.length <= 380_000) return trimmed;
  return undefined;
}

const SUPPORTED_LANGUAGE_SET = new Set<string>(SUPPORTED_LANGUAGES);

function parseAppLanguage(raw: unknown): AppLanguage {
  return typeof raw === 'string' && SUPPORTED_LANGUAGE_SET.has(raw)
    ? (raw as AppLanguage)
    : 'pl';
}

function parseCommentPolicy(raw: unknown): CommentPolicy {
  return raw === 'followers' || raw === 'nobody' ? raw : 'everyone';
}

function parseInteractionPolicy(raw: unknown): InteractionPolicy {
  return raw === 'followers' ? 'followers' : 'everyone';
}

function parseDefaultPostVisibility(raw: unknown): VibeVisibility {
  return raw === 'followers' || raw === 'draft' ? raw : 'space';
}

function parseNotificationPrefs(raw: unknown): NotificationCategoryPreferences {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    likes: obj.likes !== false,
    comments: obj.comments !== false,
    replies: obj.replies !== false,
    follows: obj.follows !== false,
    clipVotes: obj.clipVotes !== false,
    system: obj.system !== false,
  };
}

function parseAccessibilityPrefs(raw: unknown): AccessibilityPreferences {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const fontScale: FontScaleOption =
    obj.fontScale === 'sm' || obj.fontScale === 'lg' ? obj.fontScale : 'md';
  return {
    reducedMotion: Boolean(obj.reducedMotion),
    highContrast: Boolean(obj.highContrast),
    readableTypography: Boolean(obj.readableTypography),
    fontScale,
  };
}

function parseClipPreferences(raw: unknown): ClipPreferences {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const feedOrder: ClipFeedOrder =
    obj.feedOrder === 'chronological' ? 'chronological' : 'recommended';
  const rawBreak = Number(obj.breakReminderMinutes);
  const breakReminderMinutes: ClipBreakReminderInterval =
    rawBreak === 10 || rawBreak === 15 || rawBreak === 30 ? rawBreak : 0;
  const validMoodSet = new Set<string>(VIBESPACE_MOODS);
  const preferredMoods = Array.isArray(obj.preferredMoods)
    ? Array.from(
        new Set(
          obj.preferredMoods.filter(
            (m): m is VibeMood => typeof m === 'string' && validMoodSet.has(m)
          )
        )
      ).slice(0, 10)
    : [];
  const hiddenMoods = Array.isArray(obj.hiddenMoods)
    ? Array.from(
        new Set(
          obj.hiddenMoods.filter(
            (m): m is VibeMood => typeof m === 'string' && validMoodSet.has(m)
          )
        )
      ).slice(0, 10)
    : [];

  return {
    autoplay: obj.autoplay !== false,
    dataSaver: Boolean(obj.dataSaver),
    feedOrder,
    preferredMoods,
    hiddenMoods,
    breakReminderMinutes,
    showCaptionsByDefault: Boolean(obj.showCaptionsByDefault),
  };
}

function sanitizeRecommendationIdList(raw: unknown, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const validIdRegex = /^[a-zA-Z0-9_-]{1,128}$/;
  return Array.from(
    new Set(
      raw.filter((item): item is string => typeof item === 'string' && validIdRegex.test(item))
    )
  ).slice(0, maxLen);
}

function sanitizeRecommendationTopicList(raw: unknown, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .filter((item): item is string => typeof item === 'string')
        .map((s) => s.trim().slice(0, 40))
        .filter((s) => s.length >= 1)
    )
  ).slice(0, maxLen);
}

export function parseRecommendationPreferences(raw: unknown): RecommendationPreferences {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const mode: RecommendationFeedMode =
    obj.mode === 'chronological' ? 'chronological' : 'recommended';
  const validMoodSet = new Set<string>(VIBESPACE_MOODS);
  const preferredMoods = Array.isArray(obj.preferredMoods)
    ? Array.from(
        new Set(
          obj.preferredMoods.filter(
            (m): m is VibeMood => typeof m === 'string' && validMoodSet.has(m)
          )
        )
      ).slice(0, 10)
    : [];
  const hiddenMoods = Array.isArray(obj.hiddenMoods)
    ? Array.from(
        new Set(
          obj.hiddenMoods.filter(
            (m): m is VibeMood => typeof m === 'string' && validMoodSet.has(m)
          )
        )
      ).slice(0, 10)
    : [];

  return {
    mode,
    personalizedEnabled: obj.personalizedEnabled !== false,
    hideSpamAndLowQuality: obj.hideSpamAndLowQuality !== false,
    preferredTopics: sanitizeRecommendationTopicList(obj.preferredTopics, 30),
    hiddenTopics: sanitizeRecommendationTopicList(obj.hiddenTopics, 50),
    preferredMoods,
    hiddenMoods,
    mutedCreatorIds: sanitizeRecommendationIdList(obj.mutedCreatorIds, 150),
    notInterestedIds: sanitizeRecommendationIdList(obj.notInterestedIds, 250),
  };
}

function parseProfileAccent(raw: unknown): AccentColorId | undefined {
  return raw === 'violet' || raw === 'blue' || raw === 'mint' || raw === 'lavender'
    ? raw
    : undefined;
}

function parseModerationStatus(raw: unknown): ModerationStatus {
  return raw === 'limited' || raw === 'hidden' ? raw : 'active';
}

function parseUserSafetyStatus(raw: unknown): UserSafetyStatus {
  return raw === 'warned' || raw === 'restricted' || raw === 'banned' ? raw : 'good';
}

function parseReportTargetType(raw: unknown): ReportTargetType {
  if (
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

function parseReportReason(raw: unknown): ReportReason {
  if (
    raw === 'spam' ||
    raw === 'harassment' ||
    raw === 'inappropriate' ||
    raw === 'youth_safety' ||
    raw === 'self_harm' ||
    raw === 'scam_phishing' ||
    raw === 'hate_speech' ||
    raw === 'copyright' ||
    raw === 'security_issue'
  ) {
    return raw;
  }
  return 'other';
}

function parsePremiumPlanId(raw: unknown): PremiumPlanId | undefined {
  if (raw === 'monthly' || raw === 'quarterly' || raw === 'yearly') {
    return raw;
  }
  return undefined;
}

function parsePremiumStatus(raw: unknown): PremiumSubscriptionStatus | undefined {
  if (raw === 'none' || raw === 'active' || raw === 'cancelled' || raw === 'expired') {
    return raw;
  }
  return undefined;
}

function mapDocToUserProfile(
  uid: string,
  data: Record<string, unknown>,
  fallbackName?: string | null
): UserProfile {
  const t = getTranslations();
  const premiumCustomizationRaw =
    data.premiumCustomization && typeof data.premiumCustomization === 'object'
      ? sanitizePremiumCustomization(
          data.premiumCustomization as Partial<PremiumCustomization>
        )
      : undefined;

  return {
    uid,
    displayName: formatDisplayNameOnly(
      typeof data.displayName === 'string' ? data.displayName : undefined,
      fallbackName || t.profile.defaultCreatorName
    ) || t.profile.defaultCreatorName,
    handle: String(data.handle || `user_${uid.slice(0, 8).toLowerCase()}`),
    bio: String(data.bio || ''),
    statusText: typeof data.statusText === 'string' && data.statusText ? data.statusText : undefined,
    location: String(data.location || ''),
    preferredMood: normalizeVibeMood(data.preferredMood),
    profileAccent: parseProfileAccent(data.profileAccent),
    avatarPreset: (data.avatarPreset as AvatarPresetId) || 'orbital-violet',
    avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : undefined,
    isPrivate: Boolean(data.isPrivate),
    acceptsMessages: data.acceptsMessages !== false,
    commentPolicy: parseCommentPolicy(data.commentPolicy),
    interactionPolicy: parseInteractionPolicy(data.interactionPolicy),
    discoverable: data.discoverable !== false,
    followersCount: typeof data.followersCount === 'number' ? data.followersCount : 0,
    followingCount: typeof data.followingCount === 'number' ? data.followingCount : 0,
    postsCount: typeof data.postsCount === 'number' ? data.postsCount : 0,
    safetyStatus: parseUserSafetyStatus(data.safetyStatus),
    warningCount: typeof data.warningCount === 'number' ? data.warningCount : 0,
    safetyReason: typeof data.safetyReason === 'string' ? data.safetyReason : undefined,
    safetyUpdatedAt: data.safetyUpdatedAt ? timestampToIso(data.safetyUpdatedAt) : undefined,
    ageConfirmed: Boolean(data.ageConfirmed),
    termsAcceptedAt: data.termsAcceptedAt ? timestampToIso(data.termsAcceptedAt) : undefined,
    privacyAcceptedAt: data.privacyAcceptedAt ? timestampToIso(data.privacyAcceptedAt) : undefined,
    premiumPlan: parsePremiumPlanId(data.premiumPlan),
    premiumStatus: parsePremiumStatus(data.premiumStatus),
    premiumStartedAt: data.premiumStartedAt ? timestampToIso(data.premiumStartedAt) : undefined,
    premiumExpiresAt: data.premiumExpiresAt ? timestampToIso(data.premiumExpiresAt) : undefined,
    premiumAutoRenew:
      typeof data.premiumAutoRenew === 'boolean' ? data.premiumAutoRenew : undefined,
    premiumStripeSessionId:
      typeof data.premiumStripeSessionId === 'string'
        ? data.premiumStripeSessionId
        : undefined,
    premiumTrialUsed: Boolean(data.premiumTrialUsed),
    premiumCustomization: premiumCustomizationRaw,
    updatedAt: timestampToIso(data.updatedAt),
  };
}

function mapPostDocToVibeItem(
  id: string,
  d: Record<string, unknown>,
  savedSet: Set<string>,
  likedSet: Set<string>
): VibeItem {
  const t = getTranslations();
  const visibility: VibeVisibility =
    d.visibility === 'draft'
      ? 'draft'
      : d.visibility === 'followers'
      ? 'followers'
      : 'space';
  const previousVisibility: VibeVisibility | undefined =
    d.previousVisibility === 'draft' ||
    d.previousVisibility === 'followers' ||
    d.previousVisibility === 'space'
      ? d.previousVisibility
      : undefined;
  const backdrop =
    d.backdropVariant === 'none' ||
    d.backdropVariant === 'violet-blue' ||
    d.backdropVariant === 'mint-navy' ||
    d.backdropVariant === 'lavender-mist'
      ? d.backdropVariant
      : 'violet-blue';

  return {
    id,
    authorId: String(d.authorId || ''),
    format: 'post',
    title: String(d.title || ''),
    content: String(d.content || ''),
    mood: normalizeVibeMood(d.mood),
    visibility,
    previousVisibility,
    backdropVariant: backdrop,
    hashtags: Array.isArray(d.hashtags)
      ? d.hashtags.filter((tag): tag is string => typeof tag === 'string')
      : [],
    mediaPreviewUrl: typeof d.mediaUrl === 'string' ? d.mediaUrl : undefined,
    storagePath: typeof d.storagePath === 'string' ? d.storagePath : undefined,
    authorName: formatDisplayNameOnly(
      typeof d.authorName === 'string' ? d.authorName : undefined,
      t.profile.defaultCreatorName
    ) || t.profile.defaultCreatorName,
    authorHandle: String(d.authorHandle || 'vibely'),
    authorAvatarUrl:
      typeof d.authorAvatarUrl === 'string' ? d.authorAvatarUrl : undefined,
    authorAvatarPreset:
      typeof d.authorAvatarPreset === 'string'
        ? (d.authorAvatarPreset as AvatarPresetId)
        : undefined,
    likesCount: typeof d.likesCount === 'number' ? d.likesCount : 0,
    commentsCount: typeof d.commentsCount === 'number' ? d.commentsCount : 0,
    sharesCount: typeof d.sharesCount === 'number' ? d.sharesCount : 0,
    savesCount: typeof d.savesCount === 'number' ? d.savesCount : 0,
    likedByMe: likedSet.has(id),
    bookmarked: savedSet.has(id),
    isEdited: Boolean(d.isEdited),
    moderationStatus: parseModerationStatus(d.moderationStatus),
    sensitiveReason:
      typeof d.sensitiveReason === 'string' ? d.sensitiveReason : undefined,
    moderatedAt: d.moderatedAt ? timestampToIso(d.moderatedAt) : undefined,
    moderatedBy: typeof d.moderatedBy === 'string' ? d.moderatedBy : undefined,
    dailyVibeDate: typeof d.dailyVibeDate === 'string' ? d.dailyVibeDate : undefined,
    dailyVibeTitle: typeof d.dailyVibeTitle === 'string' ? d.dailyVibeTitle : undefined,
    createdAt: timestampToIso(d.createdAt),
    updatedAt: d.updatedAt ? timestampToIso(d.updatedAt) : undefined,
  };
}

function sanitizeStudioSegments(raw: unknown): StudioMediaSegment[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const sanitized = raw
    .slice(0, 24)
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx): StudioMediaSegment | null => {
      const kind = entry.kind === 'video' ? 'video' : entry.kind === 'image' ? 'image' : null;
      const url = typeof entry.url === 'string' ? entry.url.trim() : '';
      if (!kind || !url) return null;
      const duration =
        typeof entry.durationSeconds === 'number' && Number.isFinite(entry.durationSeconds)
          ? Math.min(300, Math.max(0.5, Number(entry.durationSeconds.toFixed(2))))
          : 4;
      const trimStart =
        typeof entry.trimStart === 'number' && Number.isFinite(entry.trimStart)
          ? Math.max(0, Number(entry.trimStart.toFixed(2)))
          : undefined;
      const trimEnd =
        typeof entry.trimEnd === 'number' && Number.isFinite(entry.trimEnd)
          ? Math.max((trimStart ?? 0) + 0.5, Number(entry.trimEnd.toFixed(2)))
          : undefined;

      return {
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id.trim().slice(0, 64)
            : `seg_${idx}`,
        kind,
        url,
        ...(typeof entry.storagePath === 'string' && entry.storagePath.trim()
          ? { storagePath: entry.storagePath.trim().slice(0, 256) }
          : {}),
        durationSeconds: duration,
        ...(trimStart !== undefined ? { trimStart } : {}),
        ...(trimEnd !== undefined ? { trimEnd } : {}),
        ...(typeof entry.cropZoom === 'number'
          ? { cropZoom: Math.min(2.5, Math.max(1, Number(entry.cropZoom.toFixed(2)))) }
          : {}),
        ...(typeof entry.cropX === 'number'
          ? { cropX: Math.min(100, Math.max(0, Math.round(entry.cropX))) }
          : {}),
        ...(typeof entry.cropY === 'number'
          ? { cropY: Math.min(100, Math.max(0, Math.round(entry.cropY))) }
          : {}),
        ...(entry.transition === 'cut' ||
        entry.transition === 'fade' ||
        entry.transition === 'slide-left' ||
        entry.transition === 'slide-up' ||
        entry.transition === 'zoom-fade'
          ? { transition: entry.transition }
          : {}),
        ...(typeof entry.transitionDuration === 'number'
          ? {
              transitionDuration: Math.min(
                1.5,
                Math.max(0, Number(entry.transitionDuration.toFixed(2)))
              ),
            }
          : {}),
        ...(entry.animation === 'none' ||
        entry.animation === 'ken-burns-in' ||
        entry.animation === 'ken-burns-out' ||
        entry.animation === 'pan-left' ||
        entry.animation === 'pan-right'
          ? { animation: entry.animation }
          : {}),
        ...(typeof entry.volume === 'number'
          ? { volume: Math.min(1, Math.max(0, Number(entry.volume.toFixed(2)))) }
          : {}),
        ...(typeof entry.label === 'string' && entry.label.trim()
          ? { label: entry.label.trim().slice(0, 64) }
          : {}),
        ...(entry.filterPreset === 'none' ||
        entry.filterPreset === 'vivid' ||
        entry.filterPreset === 'warm' ||
        entry.filterPreset === 'cool' ||
        entry.filterPreset === 'noir' ||
        entry.filterPreset === 'cinema' ||
        entry.filterPreset === 'vintage' ||
        entry.filterPreset === 'fade'
          ? { filterPreset: entry.filterPreset }
          : {}),
        ...(typeof entry.brightness === 'number' && Number.isFinite(entry.brightness)
          ? { brightness: Math.min(1.6, Math.max(0.4, Number(entry.brightness.toFixed(2)))) }
          : {}),
        ...(typeof entry.contrast === 'number' && Number.isFinite(entry.contrast)
          ? { contrast: Math.min(1.6, Math.max(0.4, Number(entry.contrast.toFixed(2)))) }
          : {}),
        ...(typeof entry.saturation === 'number' && Number.isFinite(entry.saturation)
          ? { saturation: Math.min(2, Math.max(0, Number(entry.saturation.toFixed(2)))) }
          : {}),
        ...(typeof entry.playbackRate === 'number' && Number.isFinite(entry.playbackRate)
          ? { playbackRate: Math.min(2, Math.max(0.25, Number(entry.playbackRate.toFixed(2)))) }
          : {}),
        ...(entry.rotation === 0 ||
        entry.rotation === 90 ||
        entry.rotation === 180 ||
        entry.rotation === 270
          ? { rotation: entry.rotation }
          : {}),
        ...(typeof entry.flipH === 'boolean' ? { flipH: entry.flipH } : {}),
      };
    })
    .filter((item): item is StudioMediaSegment => item !== null);

  return sanitized.length > 0 ? sanitized : undefined;
}

function sanitizeStudioTextLayers(raw: unknown): StudioTextLayer[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const sanitized = raw
    .slice(0, 24)
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx): StudioTextLayer | null => {
      const text = typeof entry.text === 'string' ? entry.text.trim().slice(0, 240) : '';
      if (!text) return null;
      const startTime =
        typeof entry.startTime === 'number' && Number.isFinite(entry.startTime)
          ? Math.max(0, Number(entry.startTime.toFixed(2)))
          : 0;
      const endTime =
        typeof entry.endTime === 'number' && Number.isFinite(entry.endTime)
          ? Math.max(startTime + 0.5, Math.min(300, Number(entry.endTime.toFixed(2))))
          : Math.max(startTime + 4, 4);

      return {
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id.trim().slice(0, 64)
            : `txt_${idx}`,
        text,
        color:
          typeof entry.color === 'string' && entry.color.trim()
            ? entry.color.trim().slice(0, 24)
            : '#FFFFFF',
        bgStyle:
          entry.bgStyle === 'none' ||
          entry.bgStyle === 'pill' ||
          entry.bgStyle === 'card' ||
          entry.bgStyle === 'outline'
            ? entry.bgStyle
            : 'pill',
        fontStyle:
          entry.fontStyle === 'display' ||
          entry.fontStyle === 'sans' ||
          entry.fontStyle === 'serif' ||
          entry.fontStyle === 'mono' ||
          entry.fontStyle === 'handwritten'
            ? entry.fontStyle
            : 'display',
        fontSize:
          typeof entry.fontSize === 'number'
            ? Math.min(68, Math.max(12, Math.round(entry.fontSize)))
            : 28,
        posX:
          typeof entry.posX === 'number'
            ? Math.min(92, Math.max(8, Math.round(entry.posX)))
            : 50,
        posY:
          typeof entry.posY === 'number'
            ? Math.min(88, Math.max(10, Math.round(entry.posY)))
            : 32,
        startTime,
        endTime,
        animation:
          entry.animation === 'none' ||
          entry.animation === 'fade' ||
          entry.animation === 'pop' ||
          entry.animation === 'slide-up'
            ? entry.animation
            : 'fade',
        ...(entry.textAlign === 'left' ||
        entry.textAlign === 'center' ||
        entry.textAlign === 'right'
          ? { textAlign: entry.textAlign }
          : {}),
        ...(typeof entry.opacity === 'number' && Number.isFinite(entry.opacity)
          ? { opacity: Math.min(1, Math.max(0.1, Number(entry.opacity.toFixed(2)))) }
          : {}),
        ...(entry.shadowStyle === 'none' ||
        entry.shadowStyle === 'soft' ||
        entry.shadowStyle === 'hard' ||
        entry.shadowStyle === 'neon'
          ? { shadowStyle: entry.shadowStyle }
          : {}),
        ...(typeof entry.rotation === 'number' && Number.isFinite(entry.rotation)
          ? { rotation: Math.min(45, Math.max(-45, Math.round(entry.rotation))) }
          : {}),
        ...(entry.letterSpacing === 'tight' ||
        entry.letterSpacing === 'normal' ||
        entry.letterSpacing === 'wide'
          ? { letterSpacing: entry.letterSpacing }
          : {}),
        ...(typeof entry.uppercase === 'boolean' ? { uppercase: entry.uppercase } : {}),
      };
    })
    .filter((item): item is StudioTextLayer => item !== null);

  return sanitized.length > 0 ? sanitized : undefined;
}

function sanitizeStudioStickerLayers(raw: unknown): StudioStickerLayer[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const sanitized = raw
    .slice(0, 24)
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx): StudioStickerLayer | null => {
      const label = typeof entry.label === 'string' ? entry.label.trim().slice(0, 40) : '';
      const glyph = typeof entry.glyph === 'string' ? entry.glyph.trim().slice(0, 24) : '';
      if (!label || !glyph) return null;
      const startTime =
        typeof entry.startTime === 'number' && Number.isFinite(entry.startTime)
          ? Math.max(0, Number(entry.startTime.toFixed(2)))
          : 0;
      const endTime =
        typeof entry.endTime === 'number' && Number.isFinite(entry.endTime)
          ? Math.max(startTime + 0.5, Math.min(300, Number(entry.endTime.toFixed(2))))
          : Math.max(startTime + 4, 4);

      return {
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id.trim().slice(0, 64)
            : `stk_${idx}`,
        category:
          entry.category === 'emoji' ||
          entry.category === 'mood' ||
          entry.category === 'decorative' ||
          entry.category === 'vibely'
            ? entry.category
            : 'emoji',
        glyph,
        label,
        ...(typeof entry.mood === 'string' ? { mood: normalizeVibeMood(entry.mood) } : {}),
        scale:
          typeof entry.scale === 'number'
            ? Math.min(3, Math.max(0.4, Number(entry.scale.toFixed(2))))
            : 1,
        rotation:
          typeof entry.rotation === 'number'
            ? Math.min(180, Math.max(-180, Math.round(entry.rotation)))
            : 0,
        ...(typeof entry.opacity === 'number' && Number.isFinite(entry.opacity)
          ? { opacity: Math.min(1, Math.max(0.2, Number(entry.opacity.toFixed(2)))) }
          : {}),
        posX:
          typeof entry.posX === 'number'
            ? Math.min(92, Math.max(8, Math.round(entry.posX)))
            : 50,
        posY:
          typeof entry.posY === 'number'
            ? Math.min(88, Math.max(10, Math.round(entry.posY)))
            : 50,
        startTime,
        endTime,
      };
    })
    .filter((item): item is StudioStickerLayer => item !== null);

  return sanitized.length > 0 ? sanitized : undefined;
}

function sanitizeMusicAttribution(raw: unknown): StudioMusicAttribution | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const m = raw as Record<string, unknown>;
  const title = typeof m.title === 'string' ? m.title.trim().slice(0, 120) : '';
  const artist = typeof m.artist === 'string' ? m.artist.trim().slice(0, 80) : '';
  const license = typeof m.license === 'string' ? m.license.trim().slice(0, 120) : '';
  if (!title || !artist) return undefined;
  return {
    ...(typeof m.trackId === 'string' && m.trackId.trim()
      ? { trackId: m.trackId.trim().slice(0, 128) }
      : {}),
    title,
    artist,
    license: license || 'Licensed',
    ...(typeof m.attributionText === 'string' && m.attributionText.trim()
      ? { attributionText: m.attributionText.trim().slice(0, 200) }
      : {}),
    ...(typeof m.previewUrl === 'string' && m.previewUrl.startsWith('https://')
      ? { previewUrl: m.previewUrl.slice(0, 1024) }
      : {}),
    ...(typeof m.startSeconds === 'number'
      ? { startSeconds: Math.max(0, Math.round(m.startSeconds)) }
      : {}),
    ...(typeof m.durationSeconds === 'number'
      ? { durationSeconds: Math.max(1, Math.round(m.durationSeconds)) }
      : {}),
    volume:
      typeof m.volume === 'number'
        ? Math.min(1, Math.max(0, Number(m.volume.toFixed(2))))
        : 0.7,
    ...(typeof m.sourceProvider === 'string' && m.sourceProvider.trim()
      ? { sourceProvider: m.sourceProvider.trim().slice(0, 80) }
      : {}),
    ...(typeof m.fadeInSeconds === 'number' && Number.isFinite(m.fadeInSeconds)
      ? { fadeInSeconds: Math.min(10, Math.max(0, Number(m.fadeInSeconds.toFixed(1)))) }
      : {}),
    ...(typeof m.fadeOutSeconds === 'number' && Number.isFinite(m.fadeOutSeconds)
      ? { fadeOutSeconds: Math.min(10, Math.max(0, Number(m.fadeOutSeconds.toFixed(1)))) }
      : {}),
    ...(typeof m.duckOriginalAudio === 'boolean'
      ? { duckOriginalAudio: m.duckOriginalAudio }
      : {}),
  };
}

function sanitizeCoverOverlay(raw: unknown): StudioCoverOverlay | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const c = raw as Record<string, unknown>;
  const text = typeof c.text === 'string' ? c.text.trim().slice(0, 80) : undefined;
  const sourceType =
    c.sourceType === 'auto-frame' ||
    c.sourceType === 'photo' ||
    c.sourceType === 'custom-upload'
      ? c.sourceType
      : undefined;
  if (!text && !sourceType) return undefined;
  return {
    ...(text ? { text } : {}),
    ...(typeof c.textColor === 'string' && c.textColor.trim()
      ? { textColor: c.textColor.trim().slice(0, 24) }
      : {}),
    ...(c.bgStyle === 'none' || c.bgStyle === 'glass' || c.bgStyle === 'solid'
      ? { bgStyle: c.bgStyle }
      : {}),
    ...(typeof c.positionY === 'number'
      ? { positionY: Math.min(85, Math.max(15, Math.round(c.positionY))) }
      : {}),
    ...(sourceType ? { sourceType } : {}),
    ...(typeof c.timestampSeconds === 'number'
      ? { timestampSeconds: Math.max(0, Number(c.timestampSeconds.toFixed(2))) }
      : {}),
  };
}

function parseStudioAspectRatio(raw: unknown): StudioAspectRatio | undefined {
  return raw === '9:16' || raw === '4:5' || raw === '1:1' || raw === '16:9'
    ? raw
    : undefined;
}

function mapClipDocToVibeItem(
  id: string,
  d: Record<string, unknown>,
  clipVotedSet?: Set<string>,
  savedClipsSet?: Set<string>
): VibeItem {
  const t = getTranslations();
  const visibility: VibeVisibility =
    d.visibility === 'draft'
      ? 'draft'
      : d.visibility === 'followers'
      ? 'followers'
      : 'space';
  const previousVisibility: VibeVisibility | undefined =
    d.previousVisibility === 'draft' ||
    d.previousVisibility === 'followers' ||
    d.previousVisibility === 'space'
      ? d.previousVisibility
      : undefined;
  const backdrop =
    d.backdropVariant === 'none' ||
    d.backdropVariant === 'violet-blue' ||
    d.backdropVariant === 'mint-navy' ||
    d.backdropVariant === 'lavender-mist'
      ? d.backdropVariant
      : 'violet-blue';
  const videoUrl = typeof d.videoUrl === 'string' && d.videoUrl ? d.videoUrl : undefined;
  const posterUrl = typeof d.posterUrl === 'string' && d.posterUrl ? d.posterUrl : undefined;
  const segments = sanitizeStudioSegments(d.segments);

  return {
    id,
    authorId: String(d.authorId || ''),
    format: 'clip',
    title: String(d.title || ''),
    content: String(d.description || ''),
    mood: normalizeVibeMood(d.mood),
    visibility,
    previousVisibility,
    backdropVariant: backdrop,
    hashtags: Array.isArray(d.hashtags)
      ? d.hashtags.filter((tag): tag is string => typeof tag === 'string')
      : [],
    mediaPreviewUrl: posterUrl ?? videoUrl ?? segments?.[0]?.url,
    videoUrl,
    posterUrl,
    captions: typeof d.captions === 'string' && d.captions.trim() ? d.captions : undefined,
    allowComments: d.allowComments !== false,
    storagePath: typeof d.storagePath === 'string' ? d.storagePath : undefined,
    durationSeconds: typeof d.durationSeconds === 'number' ? d.durationSeconds : 15,
    aspectRatio: parseStudioAspectRatio(d.aspectRatio),
    originalAudioVolume:
      typeof d.originalAudioVolume === 'number' ? d.originalAudioVolume : undefined,
    segments,
    textLayers: sanitizeStudioTextLayers(d.textLayers),
    stickerLayers: sanitizeStudioStickerLayers(d.stickerLayers),
    musicAttribution: sanitizeMusicAttribution(d.musicAttribution),
    coverOverlay: sanitizeCoverOverlay(d.coverOverlay),
    pollId: typeof d.pollId === 'string' && d.pollId ? d.pollId : undefined,
    authorName: formatDisplayNameOnly(
      typeof d.authorName === 'string' ? d.authorName : undefined,
      t.profile.defaultCreatorName
    ) || t.profile.defaultCreatorName,
    authorHandle: String(d.authorHandle || 'vibely'),
    authorAvatarUrl:
      typeof d.authorAvatarUrl === 'string' ? d.authorAvatarUrl : undefined,
    authorAvatarPreset:
      typeof d.authorAvatarPreset === 'string'
        ? (d.authorAvatarPreset as AvatarPresetId)
        : undefined,
    likesCount: typeof d.votesCount === 'number' ? d.votesCount : 0,
    viewsCount: typeof d.viewsCount === 'number' ? d.viewsCount : 0,
    commentsCount: typeof d.commentsCount === 'number' ? d.commentsCount : 0,
    sharesCount: typeof d.sharesCount === 'number' ? d.sharesCount : 0,
    savesCount: typeof d.savesCount === 'number' ? d.savesCount : 0,
    likedByMe: clipVotedSet ? clipVotedSet.has(id) : false,
    bookmarked: savedClipsSet ? savedClipsSet.has(id) : false,
    moderationStatus: parseModerationStatus(d.moderationStatus),
    sensitiveReason:
      typeof d.sensitiveReason === 'string' ? d.sensitiveReason : undefined,
    moderatedAt: d.moderatedAt ? timestampToIso(d.moderatedAt) : undefined,
    moderatedBy: typeof d.moderatedBy === 'string' ? d.moderatedBy : undefined,
    createdAt: timestampToIso(d.createdAt),
    updatedAt: d.updatedAt ? timestampToIso(d.updatedAt) : undefined,
  };
}

function sortVibeItems(items: VibeItem[], sort: HomeFeedSort): VibeItem[] {
  return [...items].sort((a, b) => {
    if (sort === 'popular') {
      if (b.likesCount !== a.likesCount) return b.likesCount - a.likesCount;
    } else if (sort === 'discussed') {
      if (b.commentsCount !== a.commentsCount) return b.commentsCount - a.commentsCount;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

async function getFollowerAudienceUids(authorUid: string): Promise<string[]> {
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.follows),
        where('targetUserId', '==', authorUid),
        limit(500)
      )
    );
    const uids: string[] = [];
    snap.forEach((docSnap) => {
      const fId = docSnap.data().followerId;
      if (typeof fId === 'string' && fId !== authorUid) {
        uids.push(fId);
      }
    });
    return uids;
  } catch {
    return [];
  }
}

export async function checkUsernameAvailability(rawHandle: string): Promise<{
  available: boolean;
  normalized: string;
  valid: boolean;
}> {
  const normalized = normalizeHandle(rawHandle);
  if (!isValidHandleFormat(normalized)) {
    return { available: false, normalized, valid: false };
  }
  if (!db) {
    return { available: false, normalized, valid: true };
  }

  const usernameRef = doc(db, FIRESTORE_COLLECTIONS.usernames, normalized);
  try {
    const snap = await getDoc(usernameRef);
    return {
      available: !snap.exists(),
      normalized,
      valid: true,
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.usernames}/${normalized}`
    );
  }
}

const USER_PROFILE_CACHE_TTL_MS = 120_000;
const USER_PROFILE_CACHE_MAX = 1000;

interface CachedUserProfileEntry {
  profile: UserProfile | null;
  expiresAt: number;
}

const userProfileCache = new Map<string, CachedUserProfileEntry>();
const userProfileInFlight = new Map<string, Promise<UserProfile | null>>();

export function primeUserProfileCache(profile: UserProfile): void {
  if (!profile?.uid) return;
  if (userProfileCache.has(profile.uid)) {
    userProfileCache.delete(profile.uid);
  }
  userProfileCache.set(profile.uid, {
    profile,
    expiresAt: Date.now() + USER_PROFILE_CACHE_TTL_MS,
  });
  while (userProfileCache.size > USER_PROFILE_CACHE_MAX) {
    const oldestKey = userProfileCache.keys().next().value;
    if (!oldestKey) break;
    userProfileCache.delete(oldestKey);
  }
}

export function invalidateUserProfileCache(uid?: string): void {
  if (!uid) {
    userProfileCache.clear();
    return;
  }
  userProfileCache.delete(uid);
}

export function clearRepositoryMemoryCache(): void {
  userProfileCache.clear();
  userProfileInFlight.clear();
}

export async function getUserPublicProfile(
  uid: string,
  options?: { bypassCache?: boolean }
): Promise<UserProfile | null> {
  const t = getTranslations();
  if (!db) {
    throw new Error(t.errors.firestoreNotInitialized);
  }
  if (!uid) return null;

  const now = Date.now();
  if (!options?.bypassCache) {
    const cached = userProfileCache.get(uid);
    if (cached && cached.expiresAt > now) {
      return cached.profile;
    }
    const existingFlight = userProfileInFlight.get(uid);
    if (existingFlight) {
      return existingFlight;
    }
  }

  const userRef = doc(db, FIRESTORE_COLLECTIONS.users, uid);
  const promise = (async () => {
    try {
      const snap = await getDoc(userRef);
      const profile = snap.exists()
        ? mapDocToUserProfile(uid, snap.data() as Record<string, unknown>)
        : null;
      if (userProfileCache.has(uid)) {
        userProfileCache.delete(uid);
      }
      userProfileCache.set(uid, {
        profile,
        expiresAt: Date.now() + USER_PROFILE_CACHE_TTL_MS,
      });
      while (userProfileCache.size > USER_PROFILE_CACHE_MAX) {
        const oldestKey = userProfileCache.keys().next().value;
        if (!oldestKey) break;
        userProfileCache.delete(oldestKey);
      }
      return profile;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `${FIRESTORE_COLLECTIONS.users}/${uid}`);
    } finally {
      userProfileInFlight.delete(uid);
    }
  })();

  userProfileInFlight.set(uid, promise);
  return promise;
}

export async function getUserPublicProfilesBatch(
  uids: string[],
  concurrency = 12
): Promise<Map<string, UserProfile | null>> {
  const uniqueUids = Array.from(new Set(uids.filter(Boolean)));
  const result = new Map<string, UserProfile | null>();
  if (uniqueUids.length === 0) return result;

  for (let i = 0; i < uniqueUids.length; i += concurrency) {
    const chunk = uniqueUids.slice(i, i + concurrency);
    const profiles = await Promise.all(
      chunk.map((id) => getUserPublicProfile(id).catch(() => null))
    );
    chunk.forEach((id, idx) => {
      result.set(id, profiles[idx] ?? null);
    });
  }
  return result;
}

export async function createAccountProfileWithUsername(params: {
  user: FirebaseAuthUser;
  displayName: string;
  handle: string;
  preferredMood: VibeMood;
  avatarPreset: AvatarPresetId;
  language: AppLanguage;
  theme: ThemeMode;
  ageConfirmed: boolean;
  avatarFile?: File | null;
}): Promise<{ profile: UserProfile; settings: UserSettings }> {
  const t = getTranslations(params.language);
  if (!db) {
    throw new Error(t.errors.firestoreNotInitialized);
  }
  if (!params.ageConfirmed) {
    throw new Error(t.errors.ageRequired);
  }

  const normalizedHandle = normalizeHandle(params.handle);
  if (!isValidHandleFormat(normalizedHandle)) {
    throw new Error(t.errors.invalidHandleFormat);
  }

  const safeDisplayName = params.displayName.trim().slice(0, 60);
  if (safeDisplayName.length < 2) {
    throw new Error(t.errors.invalidDisplayName);
  }

  const usernameRef = doc(db, FIRESTORE_COLLECTIONS.usernames, normalizedHandle);
  let existingClaim;
  try {
    existingClaim = await getDoc(usernameRef);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.usernames}/${normalizedHandle}`
    );
  }

  if (existingClaim.exists() && existingClaim.data()?.uid !== params.user.uid) {
    throw new Error(interpolate(t.errors.usernameTaken, { handle: normalizedHandle }));
  }

  let avatarUrl: string | undefined;
  if (params.avatarFile && isAccountVerified(params.user)) {
    const uploaded = await uploadUserAvatar(params.user.uid, params.avatarFile);
    avatarUrl = uploaded.downloadUrl;
  }

  const userRef = doc(db, FIRESTORE_COLLECTIONS.users, params.user.uid);
  const privateInfoRef = doc(
    db,
    FIRESTORE_COLLECTIONS.users,
    params.user.uid,
    'private',
    'info'
  );
  const settingsRef = doc(db, FIRESTORE_COLLECTIONS.userSettings, params.user.uid);

  const batch = writeBatch(db);
  if (!existingClaim.exists()) {
    batch.set(usernameRef, {
      uid: params.user.uid,
      handle: normalizedHandle,
      createdAt: serverTimestamp(),
    });
  }

  const publicPayload: Record<string, unknown> = {
    uid: params.user.uid,
    displayName: safeDisplayName,
    handle: normalizedHandle,
    bio: '',
    location: '',
    preferredMood: params.preferredMood,
    avatarPreset: params.avatarPreset,
    ...(avatarUrl ? { avatarUrl } : {}),
    isPrivate: false,
    acceptsMessages: true,
    commentPolicy: 'everyone',
    interactionPolicy: 'everyone',
    discoverable: true,
    ageConfirmed: true,
    termsAcceptedAt: serverTimestamp(),
    privacyAcceptedAt: serverTimestamp(),
    followersCount: 0,
    followingCount: 0,
    postsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(userRef, publicPayload);

  if (params.user.email || params.user.phoneNumber) {
    batch.set(privateInfoRef, {
      uid: params.user.uid,
      ...(params.user.email ? { email: params.user.email } : {}),
      ...(params.user.phoneNumber ? { phoneNumber: params.user.phoneNumber } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(settingsRef, {
    userId: params.user.uid,
    theme: 'dark',
    language: params.language,
    privateAccount: false,
    allowDirectMessages: true,
    emailNotifications: true,
    pushNotifications: true,
    accentColor: 'violet',
    commentPolicy: 'everyone',
    interactionPolicy: 'everyone',
    defaultPostVisibility: 'space',
    autoApproveFollowRequests: false,
    discoverable: true,
    youthSafeMode: false,
    dailyVibeNotifications: true,
    notificationPreferences: { ...DEFAULT_NOTIFICATION_PREFERENCES },
    accessibility: { ...DEFAULT_ACCESSIBILITY_PREFERENCES },
    clipPreferences: { ...DEFAULT_CLIP_PREFERENCES },
    recommendationPreferences: { ...DEFAULT_RECOMMENDATION_PREFERENCES },
    chatWallpaper: 'default',
    chatTheme: 'default',
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${FIRESTORE_COLLECTIONS.users}/${params.user.uid}`
    );
  }

  if (isAccountVerified(params.user)) {
    void ensureMyE2EEIdentity(params.user.uid);
  }

  const nowIso = new Date().toISOString();
  return {
    profile: {
      uid: params.user.uid,
      displayName: safeDisplayName,
      handle: normalizedHandle,
      bio: '',
      statusText: undefined,
      location: '',
      preferredMood: params.preferredMood,
      avatarPreset: params.avatarPreset,
      avatarUrl,
      isPrivate: false,
      acceptsMessages: true,
      commentPolicy: 'everyone',
      interactionPolicy: 'everyone',
      discoverable: true,
      followersCount: 0,
      followingCount: 0,
      postsCount: 0,
      ageConfirmed: true,
      termsAcceptedAt: nowIso,
      privacyAcceptedAt: nowIso,
      updatedAt: nowIso,
    },
    settings: {
      userId: params.user.uid,
      theme: params.theme,
      language: params.language,
      privateAccount: false,
      allowDirectMessages: true,
      emailNotifications: true,
      pushNotifications: true,
      accentColor: 'violet',
      commentPolicy: 'everyone',
      interactionPolicy: 'everyone',
      defaultPostVisibility: 'space',
      autoApproveFollowRequests: false,
      discoverable: true,
      youthSafeMode: false,
      notificationPreferences: { ...DEFAULT_NOTIFICATION_PREFERENCES },
      accessibility: { ...DEFAULT_ACCESSIBILITY_PREFERENCES },
      clipPreferences: { ...DEFAULT_CLIP_PREFERENCES },
      recommendationPreferences: { ...DEFAULT_RECOMMENDATION_PREFERENCES },
      chatWallpaper: 'default',
      chatTheme: 'default',
      updatedAt: nowIso,
    },
  };
}

export async function getUserSettings(uid: string): Promise<UserSettings | null> {
  if (!db) return null;
  const settingsRef = doc(db, FIRESTORE_COLLECTIONS.userSettings, uid);
  try {
    const snap = await getDoc(settingsRef);
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      userId: uid,
      theme: 'dark',
      language: parseAppLanguage(d.language),
      privateAccount: Boolean(d.privateAccount),
      allowDirectMessages: d.allowDirectMessages !== false,
      emailNotifications: d.emailNotifications !== false,
      pushNotifications: d.pushNotifications !== false,
      accentColor: parseAccentColor(d.accentColor),
      commentPolicy: parseCommentPolicy(d.commentPolicy),
      interactionPolicy: parseInteractionPolicy(d.interactionPolicy),
      defaultPostVisibility: parseDefaultPostVisibility(d.defaultPostVisibility),
      autoApproveFollowRequests: Boolean(d.autoApproveFollowRequests),
      discoverable: d.discoverable !== false,
      youthSafeMode: Boolean(d.youthSafeMode),
      dailyVibeNotifications: d.dailyVibeNotifications !== false,
      notificationPreferences: parseNotificationPrefs(d.notificationPreferences),
      accessibility: parseAccessibilityPrefs(d.accessibility),
      clipPreferences: parseClipPreferences(d.clipPreferences),
      recommendationPreferences: parseRecommendationPreferences(
        d.recommendationPreferences
      ),
      chatWallpaper: parseChatWallpaper(d.chatWallpaper),
      chatWallpaperImage: parseChatWallpaperImage(d.chatWallpaperImage),
      chatTheme: parseChatTheme(d.chatTheme),
      settingsV3:
        d.settingsV3 && typeof d.settingsV3 === 'object'
          ? (d.settingsV3 as UserSettings['settingsV3'])
          : undefined,
      updatedAt: timestampToIso(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.userSettings}/${uid}`
    );
  }
}

export async function updateUserSettings(
  uid: string,
  current: UserSettings | null,
  patch: Partial<Omit<UserSettings, 'userId' | 'updatedAt'>>
): Promise<UserSettings> {
  const t = getTranslations();
  if (!db) throw new Error(t.errors.firestoreNotInitialized);

  const mergedNotifPrefs: NotificationCategoryPreferences = parseNotificationPrefs({
    ...(current?.notificationPreferences ?? DEFAULT_NOTIFICATION_PREFERENCES),
    ...(patch.notificationPreferences ?? {}),
  });
  const mergedA11y: AccessibilityPreferences = parseAccessibilityPrefs({
    ...(current?.accessibility ?? DEFAULT_ACCESSIBILITY_PREFERENCES),
    ...(patch.accessibility ?? {}),
  });
  const mergedClipPrefs: ClipPreferences = parseClipPreferences({
    ...(current?.clipPreferences ?? DEFAULT_CLIP_PREFERENCES),
    ...(patch.clipPreferences ?? {}),
  });
  const mergedRecommendationPrefs: RecommendationPreferences =
    parseRecommendationPreferences({
      ...(current?.recommendationPreferences ?? DEFAULT_RECOMMENDATION_PREFERENCES),
      ...(patch.recommendationPreferences ?? {}),
    });

  const nextChatWallpaper = parseChatWallpaper(
    patch.chatWallpaper ?? current?.chatWallpaper ?? 'default'
  );
  const rawNextWallpaperImage =
    patch.chatWallpaperImage !== undefined
      ? patch.chatWallpaperImage
      : current?.chatWallpaperImage;
  const nextChatWallpaperImage =
    nextChatWallpaper === 'custom'
      ? parseChatWallpaperImage(rawNextWallpaperImage)
      : undefined;
  if (patch.chatWallpaper === 'custom' && !nextChatWallpaperImage) {
    throw new Error(t.messages.chatWallpaperUploadError);
  }
  const nextChatTheme = parseChatTheme(
    patch.chatTheme ?? current?.chatTheme ?? 'default'
  );

  const resolvedTheme: ThemeMode =
    patch.theme === 'light' || patch.theme === 'dark'
      ? patch.theme
      : current?.theme === 'light'
        ? 'light'
        : 'dark';

  const mergedV3 = {
    ...(current?.settingsV3 ?? {}),
    ...(patch.settingsV3 ?? {}),
  };

  const merged: UserSettings = {
    userId: uid,
    theme: resolvedTheme,
    language: parseAppLanguage(patch.language ?? current?.language ?? getActiveLanguage()),
    privateAccount: Boolean(patch.privateAccount ?? current?.privateAccount ?? false),
    allowDirectMessages:
      (patch.allowDirectMessages ?? current?.allowDirectMessages) !== false,
    emailNotifications:
      (patch.emailNotifications ?? current?.emailNotifications) !== false,
    pushNotifications:
      (patch.pushNotifications ?? current?.pushNotifications) !== false,
    accentColor: parseAccentColor(patch.accentColor ?? current?.accentColor ?? 'violet'),
    commentPolicy: parseCommentPolicy(
      patch.commentPolicy ?? current?.commentPolicy ?? 'everyone'
    ),
    interactionPolicy: parseInteractionPolicy(
      patch.interactionPolicy ?? current?.interactionPolicy ?? 'everyone'
    ),
    defaultPostVisibility: parseDefaultPostVisibility(
      patch.defaultPostVisibility ?? current?.defaultPostVisibility ?? 'space'
    ),
    autoApproveFollowRequests: Boolean(
      patch.autoApproveFollowRequests ??
        current?.autoApproveFollowRequests ??
        false
    ),
    discoverable: (patch.discoverable ?? current?.discoverable) !== false,
    youthSafeMode: Boolean(patch.youthSafeMode ?? current?.youthSafeMode ?? false),
    dailyVibeNotifications:
      (patch.dailyVibeNotifications ?? current?.dailyVibeNotifications) !== false,
    notificationPreferences: mergedNotifPrefs,
    accessibility: mergedA11y,
    clipPreferences: mergedClipPrefs,
    recommendationPreferences: mergedRecommendationPrefs,
    chatWallpaper: nextChatWallpaper,
    ...(nextChatWallpaperImage ? { chatWallpaperImage: nextChatWallpaperImage } : {}),
    chatTheme: nextChatTheme,
    settingsV3: mergedV3,
    updatedAt: new Date().toISOString(),
  };

  const settingsRef = doc(db, FIRESTORE_COLLECTIONS.userSettings, uid);
  const persistedFields = {
    theme: merged.theme,
    language: merged.language,
    privateAccount: merged.privateAccount,
    allowDirectMessages: merged.allowDirectMessages,
    emailNotifications: merged.emailNotifications,
    pushNotifications: merged.pushNotifications,
    accentColor: merged.accentColor,
    commentPolicy: merged.commentPolicy,
    interactionPolicy: merged.interactionPolicy,
    defaultPostVisibility: merged.defaultPostVisibility,
    autoApproveFollowRequests: merged.autoApproveFollowRequests,
    discoverable: merged.discoverable,
    youthSafeMode: merged.youthSafeMode,
    dailyVibeNotifications: merged.dailyVibeNotifications,
    notificationPreferences: mergedNotifPrefs,
    accessibility: mergedA11y,
    clipPreferences: mergedClipPrefs,
    recommendationPreferences: mergedRecommendationPrefs,
    chatWallpaper: nextChatWallpaper,
    chatTheme: nextChatTheme,
    settingsV3: mergedV3,
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(settingsRef, {
    userId: uid,
    ...persistedFields,
    ...(nextChatWallpaperImage ? { chatWallpaperImage: nextChatWallpaperImage } : {}),
  });

  if (
    patch.privateAccount !== undefined ||
    patch.allowDirectMessages !== undefined ||
    patch.commentPolicy !== undefined ||
    patch.interactionPolicy !== undefined ||
    patch.discoverable !== undefined
  ) {
    const userRef = doc(db, FIRESTORE_COLLECTIONS.users, uid);
    batch.update(userRef, {
      ...(patch.privateAccount !== undefined
        ? { isPrivate: merged.privateAccount }
        : {}),
      ...(patch.allowDirectMessages !== undefined
        ? { acceptsMessages: merged.allowDirectMessages }
        : {}),
      ...(patch.commentPolicy !== undefined
        ? { commentPolicy: merged.commentPolicy }
        : {}),
      ...(patch.interactionPolicy !== undefined
        ? { interactionPolicy: merged.interactionPolicy }
        : {}),
      ...(patch.discoverable !== undefined
        ? { discoverable: merged.discoverable }
        : {}),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    invalidateUserProfileCache(uid);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.userSettings}/${uid}`
    );
  }

  // If user switched account to private, protect their existing public posts, clips, and moments
  if (patch.privateAccount === true && isAccountVerified(auth?.currentUser)) {
    try {
      const audienceUids = await getFollowerAudienceUids(uid);
      const [publicPostsSnap, publicClipsSnap, publicMomentsSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.posts),
            where('authorId', '==', uid),
            where('visibility', '==', 'space')
          )
        ),
        getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.clips),
            where('authorId', '==', uid),
            where('visibility', '==', 'space')
          )
        ),
        getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.moments),
            where('authorId', '==', uid),
            where('visibility', '==', 'space')
          )
        ),
      ]);
      if (!publicPostsSnap.empty || !publicClipsSnap.empty || !publicMomentsSnap.empty) {
        const protectBatch = writeBatch(db);
        publicPostsSnap.forEach((docSnap) => {
          protectBatch.update(docSnap.ref, {
            visibility: 'followers',
            audienceUids,
            updatedAt: serverTimestamp(),
          });
        });
        publicClipsSnap.forEach((docSnap) => {
          protectBatch.update(docSnap.ref, {
            visibility: 'followers',
            audienceUids,
            updatedAt: serverTimestamp(),
          });
        });
        publicMomentsSnap.forEach((docSnap) => {
          protectBatch.update(docSnap.ref, {
            visibility: 'followers',
            audienceUids,
            updatedAt: serverTimestamp(),
          });
        });
        await protectBatch.commit();
      }
    } catch {
      // Non-fatal if user has no public items yet
    }
  }

  return merged;
}

export async function updateFirebaseProfile(
  uid: string,
  currentProfile: UserProfile | null,
  input: UpdateProfileInput
): Promise<UserProfile> {
  const t = getTranslations();
  if (!db) throw new Error(t.errors.firestoreNotInitialized);

  const safeDisplayName = input.displayName.trim().slice(0, 60);
  if (safeDisplayName.length < 2) {
    throw new Error(t.errors.invalidDisplayName);
  }

  const safeHandle = normalizeHandle(input.handle);
  if (!isValidHandleFormat(safeHandle)) {
    throw new Error(t.errors.invalidHandleFormat);
  }

  const safeBio = input.bio.trim().slice(0, 600);
  const safeStatusText = (input.statusText ?? '').trim().slice(0, 160);
  const safeLocation = input.location.trim().slice(0, 80);

  const oldHandle = currentProfile?.handle ? normalizeHandle(currentProfile.handle) : '';
  const handleChanged = Boolean(oldHandle && oldHandle !== safeHandle);

  const newUsernameRef = doc(db, FIRESTORE_COLLECTIONS.usernames, safeHandle);
  let shouldWriteNewClaim = false;
  if (handleChanged || !oldHandle) {
    let claimSnap;
    try {
      claimSnap = await getDoc(newUsernameRef);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.GET,
        `${FIRESTORE_COLLECTIONS.usernames}/${safeHandle}`
      );
    }
    if (claimSnap.exists() && claimSnap.data()?.uid !== uid) {
      throw new Error(interpolate(t.errors.usernameTaken, { handle: safeHandle }));
    }
    shouldWriteNewClaim = handleChanged || !claimSnap.exists();
  }

  let nextAvatarUrl = input.removeAvatarUrl ? undefined : currentProfile?.avatarUrl;
  if (input.avatarFile) {
    const uploaded = await uploadUserAvatar(uid, input.avatarFile);
    nextAvatarUrl = uploaded.downloadUrl;
  }

  const nextPrivate =
    input.isPrivate !== undefined
      ? input.isPrivate
      : currentProfile?.isPrivate ?? false;
  const nextProfileAccent = input.profileAccent ?? currentProfile?.profileAccent;

  const userRef = doc(db, FIRESTORE_COLLECTIONS.users, uid);
  const updatePayload: Record<string, unknown> = {
    displayName: safeDisplayName,
    handle: safeHandle,
    bio: safeBio,
    statusText: safeStatusText ? safeStatusText : deleteField(),
    location: safeLocation,
    preferredMood: input.preferredMood,
    ...(nextProfileAccent ? { profileAccent: nextProfileAccent } : {}),
    isPrivate: nextPrivate,
    updatedAt: serverTimestamp(),
  };

  if (input.avatarPreset) {
    updatePayload.avatarPreset = input.avatarPreset;
  }

  if (input.removeAvatarUrl) {
    updatePayload.avatarUrl = deleteField();
  } else if (input.avatarFile && nextAvatarUrl) {
    updatePayload.avatarUrl = nextAvatarUrl;
  }

  const batch = writeBatch(db);
  if (shouldWriteNewClaim) {
    batch.set(newUsernameRef, {
      uid,
      handle: safeHandle,
      createdAt: serverTimestamp(),
    });
    if (handleChanged && isValidHandleFormat(oldHandle)) {
      const oldUsernameRef = doc(db, FIRESTORE_COLLECTIONS.usernames, oldHandle);
      try {
        const oldSnap = await getDoc(oldUsernameRef);
        if (oldSnap.exists() && oldSnap.data()?.uid === uid) {
          batch.delete(oldUsernameRef);
        }
      } catch {
        // Ignore if old handle claim does not exist
      }
    }
  }
  batch.update(userRef, updatePayload);

  if (input.isPrivate !== undefined && input.isPrivate !== currentProfile?.isPrivate) {
    const settingsRef = doc(db, FIRESTORE_COLLECTIONS.userSettings, uid);
    try {
      const settingsSnap = await getDoc(settingsRef);
      if (settingsSnap.exists()) {
        batch.update(settingsRef, {
          privateAccount: input.isPrivate,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Ignore if settings doc not found
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.users}/${uid}`
    );
  }

  const updatedProfile: UserProfile = {
    uid,
    displayName: safeDisplayName,
    handle: safeHandle,
    bio: safeBio,
    statusText: safeStatusText || undefined,
    location: safeLocation,
    preferredMood: input.preferredMood,
    profileAccent: nextProfileAccent,
    avatarPreset: input.avatarPreset ?? currentProfile?.avatarPreset ?? 'orbital-violet',
    avatarUrl: nextAvatarUrl,
    isPrivate: nextPrivate,
    acceptsMessages: currentProfile?.acceptsMessages ?? true,
    commentPolicy: currentProfile?.commentPolicy,
    interactionPolicy: currentProfile?.interactionPolicy,
    discoverable: currentProfile?.discoverable,
    safetyStatus: currentProfile?.safetyStatus,
    warningCount: currentProfile?.warningCount,
    safetyReason: currentProfile?.safetyReason,
    safetyUpdatedAt: currentProfile?.safetyUpdatedAt,
    followersCount: currentProfile?.followersCount ?? 0,
    followingCount: currentProfile?.followingCount ?? 0,
    postsCount: currentProfile?.postsCount ?? 0,
    ageConfirmed: currentProfile?.ageConfirmed ?? true,
    termsAcceptedAt: currentProfile?.termsAcceptedAt,
    privacyAcceptedAt: currentProfile?.privacyAcceptedAt,
    premiumPlan: currentProfile?.premiumPlan,
    premiumStatus: currentProfile?.premiumStatus,
    premiumStartedAt: currentProfile?.premiumStartedAt,
    premiumExpiresAt: currentProfile?.premiumExpiresAt,
    premiumAutoRenew: currentProfile?.premiumAutoRenew,
    premiumStripeSessionId: currentProfile?.premiumStripeSessionId,
    premiumCustomization: currentProfile?.premiumCustomization,
    updatedAt: new Date().toISOString(),
  };
  primeUserProfileCache(updatedProfile);
  return updatedProfile;
}

async function commitDeletesChunked(refs: DocumentReference[]): Promise<void> {
  if (!db || refs.length === 0) return;
  const CHUNK_SIZE = 400;
  for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    refs.slice(i, i + CHUNK_SIZE).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

export async function deleteUserAccountData(
  uid: string,
  handle?: string
): Promise<void> {
  const t = getTranslations();
  if (!db) throw new Error(t.errors.firestoreNotInitialized);

  const storagePathsToDelete: string[] = [];

  if (isAccountVerified(auth?.currentUser)) {
    const verifiedCollections: Array<{ col: string; field: string; trackStorage?: boolean }> = [
      { col: FIRESTORE_COLLECTIONS.posts, field: 'authorId', trackStorage: true },
      { col: FIRESTORE_COLLECTIONS.clips, field: 'authorId', trackStorage: true },
      { col: FIRESTORE_COLLECTIONS.moments, field: 'authorId', trackStorage: true },
      { col: FIRESTORE_COLLECTIONS.comments, field: 'authorId' },
      { col: FIRESTORE_COLLECTIONS.clipComments, field: 'authorId' },
      { col: FIRESTORE_COLLECTIONS.savedPosts, field: 'userId' },
      { col: FIRESTORE_COLLECTIONS.savedClips, field: 'userId' },
      { col: FIRESTORE_COLLECTIONS.collections, field: 'ownerId' },
      { col: FIRESTORE_COLLECTIONS.follows, field: 'followerId' },
      { col: FIRESTORE_COLLECTIONS.follows, field: 'targetUserId' },
      { col: FIRESTORE_COLLECTIONS.followRequests, field: 'requesterId' },
      { col: FIRESTORE_COLLECTIONS.followRequests, field: 'targetUserId' },
      { col: FIRESTORE_COLLECTIONS.blockedUsers, field: 'blockerId' },
      { col: FIRESTORE_COLLECTIONS.messages, field: 'senderId' },
      { col: FIRESTORE_COLLECTIONS.notifications, field: 'recipientId' },
      { col: FIRESTORE_COLLECTIONS.dailyVibeEntries, field: 'userId' },
      { col: FIRESTORE_COLLECTIONS.momentLikes, field: 'userId' },
      { col: FIRESTORE_COLLECTIONS.momentLikes, field: 'momentAuthorId' },
    ];

    for (const entry of verifiedCollections) {
      try {
        const snap = await getDocs(
          query(collection(db, entry.col), where(entry.field, '==', uid))
        );
        if (!snap.empty) {
          const refs: DocumentReference[] = [];
          snap.forEach((docSnap) => {
            refs.push(docSnap.ref);
            if (entry.trackStorage) {
              const path = docSnap.data()?.storagePath;
              if (typeof path === 'string' && path.trim()) {
                storagePathsToDelete.push(path);
              }
            }
          });
          await commitDeletesChunked(refs);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, entry.col);
      }
    }
  }

  for (const storagePath of storagePathsToDelete) {
    await deleteStorageObject(storagePath).catch(() => {});
  }

  const normalized = handle ? normalizeHandle(handle) : '';
  const refsToDelete: DocumentReference[] = [];

  if (normalized && isValidHandleFormat(normalized)) {
    const usernameRef = doc(db, FIRESTORE_COLLECTIONS.usernames, normalized);
    try {
      const snap = await getDoc(usernameRef);
      if (snap.exists() && snap.data()?.uid === uid) {
        refsToDelete.push(usernameRef);
      }
    } catch {
      // Ignore if username claim lookup fails
    }
  }

  const privateRef = doc(db, FIRESTORE_COLLECTIONS.users, uid, 'private', 'info');
  const privateE2EERef = doc(db, FIRESTORE_COLLECTIONS.users, uid, 'private', 'e2ee');
  const chatKeyRef = doc(db, FIRESTORE_COLLECTIONS.chatKeys, uid);
  const chatPresenceRef = doc(db, FIRESTORE_COLLECTIONS.chatPresence, uid);
  const pushTokenRef = doc(db, FIRESTORE_COLLECTIONS.pushTokens, uid);
  const settingsRef = doc(db, FIRESTORE_COLLECTIONS.userSettings, uid);
  const userRef = doc(db, FIRESTORE_COLLECTIONS.users, uid);

  for (const ref of [
    privateRef,
    privateE2EERef,
    chatKeyRef,
    chatPresenceRef,
    pushTokenRef,
    settingsRef,
    userRef,
  ]) {
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        refsToDelete.push(ref);
      }
    } catch {
      // Ignore missing docs
    }
  }

  if (refsToDelete.length > 0) {
    try {
      await commitDeletesChunked(refsToDelete);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${FIRESTORE_COLLECTIONS.users}/${uid}`
      );
    }
  }
}

export async function loadUserSocialState(uid: string): Promise<{
  savedSet: Set<string>;
  savedClipsSet: Set<string>;
  savedCollectionMap: Record<string, string | null>;
  likedSet: Set<string>;
  likedMomentSet: Set<string>;
  clipVotedSet: Set<string>;
  followingSet: Set<string>;
  pendingFollowSet: Set<string>;
  blockedIdsSet: Set<string>;
  blockedByIdsSet: Set<string>;
  blockedUsers: BlockedUserRecord[];
}> {
  const savedSet = new Set<string>();
  const savedClipsSet = new Set<string>();
  const savedCollectionMap: Record<string, string | null> = {};
  const likedSet = new Set<string>();
  const likedMomentSet = new Set<string>();
  const clipVotedSet = new Set<string>();
  const followingSet = new Set<string>();
  const pendingFollowSet = new Set<string>();
  const blockedIdsSet = new Set<string>();
  const blockedByIdsSet = new Set<string>();
  const blockedUsers: BlockedUserRecord[] = [];

  if (!db) {
    return {
      savedSet,
      savedClipsSet,
      savedCollectionMap,
      likedSet,
      likedMomentSet,
      clipVotedSet,
      followingSet,
      pendingFollowSet,
      blockedIdsSet,
      blockedByIdsSet,
      blockedUsers,
    };
  }

  const tasks: Promise<void>[] = [];

  if (isAccountVerified(auth?.currentUser)) {
    tasks.push(
      getDocs(
        query(collection(db, FIRESTORE_COLLECTIONS.savedPosts), where('userId', '==', uid))
      )
        .then((snap) => {
          snap.forEach((d) => {
            const data = d.data();
            const postId = data.postId;
            if (typeof postId === 'string') {
              savedSet.add(postId);
              savedCollectionMap[postId] =
                typeof data.collectionId === 'string' && data.collectionId
                  ? data.collectionId
                  : null;
            }
          });
        })
        .catch(() => {})
    );
    tasks.push(
      getDocs(
        query(collection(db, FIRESTORE_COLLECTIONS.savedClips), where('userId', '==', uid))
      )
        .then((snap) => {
          snap.forEach((d) => {
            const clipId = d.data().clipId;
            if (typeof clipId === 'string') {
              savedClipsSet.add(clipId);
            }
          });
        })
        .catch(() => {})
    );
  }

  tasks.push(
    getDocs(query(collection(db, FIRESTORE_COLLECTIONS.likes), where('userId', '==', uid)))
      .then((snap) => {
        snap.forEach((d) => {
          const postId = d.data().postId;
          if (typeof postId === 'string') likedSet.add(postId);
        });
      })
      .catch(() => {})
  );

  tasks.push(
    getDocs(
      query(collection(db, FIRESTORE_COLLECTIONS.momentLikes), where('userId', '==', uid))
    )
      .then((snap) => {
        snap.forEach((d) => {
          const momentId = d.data().momentId;
          if (typeof momentId === 'string') likedMomentSet.add(momentId);
        });
      })
      .catch(() => {})
  );

  tasks.push(
    getDocs(query(collection(db, FIRESTORE_COLLECTIONS.clipVotes), where('userId', '==', uid)))
      .then((snap) => {
        snap.forEach((d) => {
          const clipId = d.data().clipId;
          if (typeof clipId === 'string') clipVotedSet.add(clipId);
        });
      })
      .catch(() => {})
  );

  tasks.push(
    getDocs(
      query(collection(db, FIRESTORE_COLLECTIONS.follows), where('followerId', '==', uid))
    )
      .then((snap) => {
        snap.forEach((d) => {
          const targetId = d.data().targetUserId;
          if (typeof targetId === 'string') followingSet.add(targetId);
        });
      })
      .catch(() => {})
  );

  tasks.push(
    getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.followRequests),
        where('requesterId', '==', uid)
      )
    )
      .then((snap) => {
        snap.forEach((d) => {
          const data = d.data();
          if (data.status === 'pending' && typeof data.targetUserId === 'string') {
            pendingFollowSet.add(data.targetUserId);
          }
        });
      })
      .catch(() => {})
  );

  tasks.push(
    getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.blockedUsers),
        where('blockerId', '==', uid)
      )
    )
      .then((snap) => {
        snap.forEach((d) => {
          const data = d.data();
          const targetId = String(data.blockedUserId || '');
          if (targetId) {
            blockedIdsSet.add(targetId);
            blockedUsers.push({
              id: d.id,
              blockerId: uid,
              blockedUserId: targetId,
              blockedUserName: String(data.blockedUserName || 'User'),
              blockedUserHandle: String(data.blockedUserHandle || 'user'),
              createdAt: timestampToIso(data.createdAt),
            });
          }
        });
      })
      .catch(() => {})
  );

  tasks.push(
    getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.blockedUsers),
        where('blockedUserId', '==', uid)
      )
    )
      .then((snap) => {
        snap.forEach((d) => {
          const blockerId = d.data().blockerId;
          if (typeof blockerId === 'string') blockedByIdsSet.add(blockerId);
        });
      })
      .catch(() => {})
  );

  await Promise.all(tasks);

  return {
    savedSet,
    savedClipsSet,
    savedCollectionMap,
    likedSet,
    likedMomentSet,
    clipVotedSet,
    followingSet,
    pendingFollowSet,
    blockedIdsSet,
    blockedByIdsSet,
    blockedUsers: blockedUsers.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ),
  };
}

export async function listFirebaseWorkspaceItems(
  uid: string,
  preloadedSets?: {
    savedSet: Set<string>;
    savedClipsSet?: Set<string>;
    likedSet: Set<string>;
    clipVotedSet?: Set<string>;
    hiddenAuthorIds: Set<string>;
  }
): Promise<VibeItem[]> {
  if (!db) return [];

  let savedSet = preloadedSets?.savedSet;
  let savedClipsSet = preloadedSets?.savedClipsSet;
  let likedSet = preloadedSets?.likedSet;
  let clipVotedSet = preloadedSets?.clipVotedSet;
  let hiddenAuthorIds = preloadedSets?.hiddenAuthorIds;

  if (!savedSet || !savedClipsSet || !likedSet || !clipVotedSet || !hiddenAuthorIds) {
    const social = await loadUserSocialState(uid);
    savedSet = social.savedSet;
    savedClipsSet = social.savedClipsSet;
    likedSet = social.likedSet;
    clipVotedSet = social.clipVotedSet;
    hiddenAuthorIds = new Set([...social.blockedIdsSet, ...social.blockedByIdsSet]);
  }

  const postsMap = new Map<string, VibeItem>();
  const clipsMap = new Map<string, VibeItem>();

  const [
    spacePostsResult,
    followersPostsResult,
    myPostsResult,
    spaceClipsResult,
    followersClipsResult,
    myClipsResult,
  ] = await Promise.all([
    getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.posts),
        where('visibility', '==', 'space'),
        orderBy('createdAt', 'desc'),
        limit(25)
      )
    )
      .then((snap) => ({ ok: true as const, snap }))
      .catch((error) => ({ ok: false as const, error })),
    getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.posts),
        where('visibility', '==', 'followers'),
        where('audienceUids', 'array-contains', uid),
        limit(15)
      )
    )
      .then((snap) => ({ ok: true as const, snap }))
      .catch((error) => ({ ok: false as const, error })),
    getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.posts),
        where('authorId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(25)
      )
    )
      .then((snap) => ({ ok: true as const, snap }))
      .catch((error) => ({ ok: false as const, error })),
    getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.clips),
        where('visibility', '==', 'space'),
        orderBy('createdAt', 'desc'),
        limit(18)
      )
    )
      .then((snap) => ({ ok: true as const, snap }))
      .catch((error) => ({ ok: false as const, error })),
    getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.clips),
        where('visibility', '==', 'followers'),
        where('audienceUids', 'array-contains', uid),
        limit(12)
      )
    )
      .then((snap) => ({ ok: true as const, snap }))
      .catch(() => ({ ok: false as const, error: null })),
    getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.clips),
        where('authorId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(18)
      )
    )
      .then((snap) => ({ ok: true as const, snap }))
      .catch((error) => ({ ok: false as const, error })),
  ]);

  if (spacePostsResult.ok) {
    spacePostsResult.snap.forEach((docSnap) => {
      const item = mapPostDocToVibeItem(
        docSnap.id,
        docSnap.data() as Record<string, unknown>,
        savedSet!,
        likedSet!
      );
      if (
        item.authorId === uid ||
        (!hiddenAuthorIds!.has(item.authorId) && item.moderationStatus !== 'hidden')
      ) {
        postsMap.set(docSnap.id, item);
      }
    });
  } else if (spacePostsResult.error) {
    handleFirestoreError(spacePostsResult.error, OperationType.LIST, FIRESTORE_COLLECTIONS.posts);
  }

  if (followersPostsResult.ok) {
    followersPostsResult.snap.forEach((docSnap) => {
      const item = mapPostDocToVibeItem(
        docSnap.id,
        docSnap.data() as Record<string, unknown>,
        savedSet!,
        likedSet!
      );
      if (
        item.authorId === uid ||
        (!hiddenAuthorIds!.has(item.authorId) && item.moderationStatus !== 'hidden')
      ) {
        postsMap.set(docSnap.id, item);
      }
    });
  }

  if (myPostsResult.ok) {
    myPostsResult.snap.forEach((docSnap) => {
      const item = mapPostDocToVibeItem(
        docSnap.id,
        docSnap.data() as Record<string, unknown>,
        savedSet!,
        likedSet!
      );
      postsMap.set(docSnap.id, item);
    });
  } else if (myPostsResult.error) {
    handleFirestoreError(myPostsResult.error, OperationType.LIST, FIRESTORE_COLLECTIONS.posts);
  }

  if (spaceClipsResult.ok) {
    spaceClipsResult.snap.forEach((docSnap) => {
      const item = mapClipDocToVibeItem(
        docSnap.id,
        docSnap.data() as Record<string, unknown>,
        clipVotedSet!,
        savedClipsSet!
      );
      if (
        item.authorId === uid ||
        (!hiddenAuthorIds!.has(item.authorId) && item.moderationStatus !== 'hidden')
      ) {
        clipsMap.set(docSnap.id, item);
      }
    });
  } else if (spaceClipsResult.error) {
    handleFirestoreError(spaceClipsResult.error, OperationType.LIST, FIRESTORE_COLLECTIONS.clips);
  }

  if (followersClipsResult.ok) {
    followersClipsResult.snap.forEach((docSnap) => {
      const item = mapClipDocToVibeItem(
        docSnap.id,
        docSnap.data() as Record<string, unknown>,
        clipVotedSet!,
        savedClipsSet!
      );
      if (
        item.authorId === uid ||
        (!hiddenAuthorIds!.has(item.authorId) && item.moderationStatus !== 'hidden')
      ) {
        clipsMap.set(docSnap.id, item);
      }
    });
  }

  if (myClipsResult.ok) {
    myClipsResult.snap.forEach((docSnap) => {
      const item = mapClipDocToVibeItem(
        docSnap.id,
        docSnap.data() as Record<string, unknown>,
        clipVotedSet!,
        savedClipsSet!
      );
      clipsMap.set(docSnap.id, item);
    });
  } else if (myClipsResult.error) {
    handleFirestoreError(myClipsResult.error, OperationType.LIST, FIRESTORE_COLLECTIONS.clips);
  }

  return [...postsMap.values(), ...clipsMap.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export interface PaginatedHomeFeedResult {
  items: VibeItem[];
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function fetchPaginatedHomePosts(params: {
  uid: string;
  scope: HomeFeedScope;
  mood: 'All' | VibeMood;
  hashtag: string | null;
  sort: HomeFeedSort;
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  savedSet: Set<string>;
  likedSet: Set<string>;
  followingSet: Set<string>;
  hiddenAuthorIds: Set<string>;
}): Promise<PaginatedHomeFeedResult> {
  if (!db) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  const pageSize = params.pageSize ?? 8;
  const postsCol = collection(db, FIRESTORE_COLLECTIONS.posts);
  const sortField =
    params.sort === 'popular'
      ? 'likesCount'
      : params.sort === 'discussed'
      ? 'commentsCount'
      : 'createdAt';

  const matchesFilters = (item: VibeItem): boolean => {
    if (item.authorId !== params.uid) {
      if (params.hiddenAuthorIds.has(item.authorId)) return false;
      if (item.moderationStatus === 'hidden') return false;
    }
    if (params.mood !== 'All' && item.mood !== params.mood) {
      return false;
    }
    if (
      params.hashtag &&
      !item.hashtags.some((tag) => tag.toLowerCase() === params.hashtag!.toLowerCase())
    ) {
      return false;
    }
    return true;
  };

  if (params.scope === 'saved') {
    const savedIds = Array.from(params.savedSet);
    if (savedIds.length === 0) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    const fetched: VibeItem[] = [];
    await Promise.all(
      savedIds.slice(0, 120).map(async (postId) => {
        try {
          const snap = await getDoc(doc(db!, FIRESTORE_COLLECTIONS.posts, postId));
          if (snap.exists()) {
            const item = mapPostDocToVibeItem(
              snap.id,
              snap.data() as Record<string, unknown>,
              params.savedSet,
              params.likedSet
            );
            if (matchesFilters(item)) {
              fetched.push(item);
            }
          }
        } catch {
          // Skip posts that became private/blocked/deleted
        }
      })
    );
    return {
      items: sortVibeItems(fetched, params.sort),
      nextCursor: null,
      hasMore: false,
    };
  }

  if (params.scope === 'mine') {
    const baseConstraints: QueryConstraint[] = [
      where('authorId', '==', params.uid),
      orderBy(sortField, 'desc'),
      ...(params.cursor ? [startAfter(params.cursor)] : []),
      limit(pageSize + 1),
    ];

    try {
      const snap = await getDocs(query(postsCol, ...baseConstraints));
      const docs = snap.docs;
      const hasMore = docs.length > pageSize;
      const pageDocs = hasMore ? docs.slice(0, pageSize) : docs;
      const mapped = pageDocs
        .map((d) =>
          mapPostDocToVibeItem(
            d.id,
            d.data() as Record<string, unknown>,
            params.savedSet,
            params.likedSet
          )
        )
        .filter(matchesFilters);

      return {
        items: mapped,
        nextCursor: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
        hasMore,
      };
    } catch (error) {
      if (isIndexPreconditionError(error)) {
        const fallbackSnap = await getDocs(
          query(
            postsCol,
            where('authorId', '==', params.uid),
            orderBy('createdAt', 'desc'),
            limit(100)
          )
        );
        const mapped = fallbackSnap.docs
          .map((d) =>
            mapPostDocToVibeItem(
              d.id,
              d.data() as Record<string, unknown>,
              params.savedSet,
              params.likedSet
            )
          )
          .filter(matchesFilters);
        return {
          items: sortVibeItems(mapped, params.sort),
          nextCursor: null,
          hasMore: false,
        };
      }
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.posts);
    }
  }

  if (params.scope === 'following') {
    if (params.followingSet.size === 0) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    const map = new Map<string, VibeItem>();
    try {
      const [spaceSnap, followersSnap] = await Promise.all([
        getDocs(
          query(
            postsCol,
            where('visibility', '==', 'space'),
            orderBy('createdAt', 'desc'),
            limit(120)
          )
        ),
        getDocs(
          query(
            postsCol,
            where('visibility', '==', 'followers'),
            where('audienceUids', 'array-contains', params.uid),
            limit(80)
          )
        ),
      ]);

      [...spaceSnap.docs, ...followersSnap.docs].forEach((docSnap) => {
        const item = mapPostDocToVibeItem(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
          params.savedSet,
          params.likedSet
        );
        if (params.followingSet.has(item.authorId) && matchesFilters(item)) {
          map.set(item.id, item);
        }
      });

      return {
        items: sortVibeItems([...map.values()], params.sort),
        nextCursor: null,
        hasMore: false,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.posts);
    }
  }

  // Default scope: 'space' (cursor-paginated public stream + page-1 merge of followers/own posts)
  const mergedMap = new Map<string, VibeItem>();
  let nextCursor: QueryDocumentSnapshot<DocumentData> | null = null;
  let hasMore = false;

  const queryConstraints: QueryConstraint[] = [where('visibility', '==', 'space')];
  if (params.mood !== 'All') {
    queryConstraints.push(where('mood', '==', params.mood));
  }
  if (params.hashtag) {
    queryConstraints.push(where('hashtags', 'array-contains', params.hashtag.toLowerCase()));
  }
  queryConstraints.push(orderBy(sortField, 'desc'));
  if (params.cursor) {
    queryConstraints.push(startAfter(params.cursor));
  }
  queryConstraints.push(limit(pageSize + 1));

  try {
    const spaceSnap = await getDocs(query(postsCol, ...queryConstraints));
    const docs = spaceSnap.docs;
    hasMore = docs.length > pageSize;
    const pageDocs = hasMore ? docs.slice(0, pageSize) : docs;
    nextCursor = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;

    pageDocs.forEach((docSnap) => {
      const item = mapPostDocToVibeItem(
        docSnap.id,
        docSnap.data() as Record<string, unknown>,
        params.savedSet,
        params.likedSet
      );
      if (matchesFilters(item)) {
        mergedMap.set(item.id, item);
      }
    });
  } catch (error) {
    if (isIndexPreconditionError(error)) {
      const fallbackSnap = await getDocs(
        query(
          postsCol,
          where('visibility', '==', 'space'),
          orderBy('createdAt', 'desc'),
          limit(100)
        )
      );
      fallbackSnap.docs.forEach((docSnap) => {
        const item = mapPostDocToVibeItem(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
          params.savedSet,
          params.likedSet
        );
        if (matchesFilters(item)) {
          mergedMap.set(item.id, item);
        }
      });
      hasMore = false;
      nextCursor = null;
    } else {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.posts);
    }
  }

  // On the first page of 'space', include follower-only posts shared with the viewer & viewer's own posts
  if (!params.cursor) {
    try {
      const [followersSnap, mySnap] = await Promise.all([
        getDocs(
          query(
            postsCol,
            where('visibility', '==', 'followers'),
            where('audienceUids', 'array-contains', params.uid),
            limit(60)
          )
        ),
        getDocs(
          query(
            postsCol,
            where('authorId', '==', params.uid),
            orderBy('createdAt', 'desc'),
            limit(60)
          )
        ),
      ]);

      [...followersSnap.docs, ...mySnap.docs].forEach((docSnap) => {
        if (mergedMap.has(docSnap.id)) return;
        const item = mapPostDocToVibeItem(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
          params.savedSet,
          params.likedSet
        );
        if (matchesFilters(item)) {
          mergedMap.set(item.id, item);
        }
      });
    } catch {
      // Non-fatal if secondary follower merge fails
    }
  }

  return {
    items: sortVibeItems([...mergedMap.values()], params.sort),
    nextCursor,
    hasMore,
  };
}

export async function getPostByIdSecure(
  postId: string,
  uid: string,
  savedSet: Set<string>,
  likedSet: Set<string>,
  hiddenAuthorIds: Set<string>
): Promise<VibeItem | null> {
  if (!db || !postId) return null;
  try {
    const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.posts, postId));
    if (!snap.exists()) return null;
    const item = mapPostDocToVibeItem(
      snap.id,
      snap.data() as Record<string, unknown>,
      savedSet,
      likedSet
    );
    if (
      item.authorId !== uid &&
      (hiddenAuthorIds.has(item.authorId) || item.moderationStatus === 'hidden')
    ) {
      return null;
    }
    return item;
  } catch {
    return null;
  }
}

export async function listOwnerPostDrafts(params: {
  uid: string;
  savedSet: Set<string>;
  likedSet: Set<string>;
}): Promise<VibeItem[]> {
  if (!db || !params.uid) return [];
  const col = collection(db, FIRESTORE_COLLECTIONS.posts);
  try {
    const snap = await getDocs(
      query(
        col,
        where('authorId', '==', params.uid),
        where('visibility', '==', 'draft'),
        limit(80)
      )
    );
    const items = snap.docs.map((docSnap) =>
      mapPostDocToVibeItem(
        docSnap.id,
        docSnap.data() as Record<string, unknown>,
        params.savedSet,
        params.likedSet
      )
    );
    return items.sort(
      (a, b) =>
        new Date(b.updatedAt || b.createdAt).getTime() -
        new Date(a.updatedAt || a.createdAt).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.posts);
  }
}

export async function fetchPaginatedHashtagPosts(params: {
  tag: string;
  uid: string;
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  savedSet: Set<string>;
  likedSet: Set<string>;
  hiddenAuthorIds: Set<string>;
}): Promise<PaginatedHomeFeedResult> {
  if (!db) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  const cleanTag = params.tag.trim().replace(/^#+/, '').toLowerCase();
  if (!cleanTag) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  const pageSize = params.pageSize ?? 10;
  const postsCol = collection(db, FIRESTORE_COLLECTIONS.posts);

  const filterVisible = (item: VibeItem): boolean => {
    if (item.authorId === params.uid) return item.visibility !== 'draft';
    if (params.hiddenAuthorIds.has(item.authorId)) return false;
    if (item.moderationStatus === 'hidden') return false;
    return item.visibility === 'space';
  };

  try {
    const snap = await getDocs(
      query(
        postsCol,
        where('visibility', '==', 'space'),
        where('hashtags', 'array-contains', cleanTag),
        orderBy('createdAt', 'desc'),
        ...(params.cursor ? [startAfter(params.cursor)] : []),
        limit(pageSize + 1)
      )
    );
    const docs = snap.docs;
    const hasMore = docs.length > pageSize;
    const pageDocs = hasMore ? docs.slice(0, pageSize) : docs;
    const items = pageDocs
      .map((docSnap) =>
        mapPostDocToVibeItem(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
          params.savedSet,
          params.likedSet
        )
      )
      .filter(filterVisible);

    return {
      items,
      nextCursor: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    if (isIndexPreconditionError(error)) {
      const fallbackSnap = await getDocs(
        query(
          postsCol,
          where('visibility', '==', 'space'),
          where('hashtags', 'array-contains', cleanTag),
          limit(100)
        )
      );
      const items = fallbackSnap.docs
        .map((docSnap) =>
          mapPostDocToVibeItem(
            docSnap.id,
            docSnap.data() as Record<string, unknown>,
            params.savedSet,
            params.likedSet
          )
        )
        .filter(filterVisible);
      return {
        items: sortVibeItems(items, 'newest'),
        nextCursor: null,
        hasMore: false,
      };
    }
    handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.posts);
  }
}

export async function createFirebaseVibeItem(
  input: CreateVibeInput,
  author: UserProfile,
  mediaFile?: File
): Promise<VibeItem> {
  const t = getTranslations();
  if (!db || !auth?.currentUser) {
    throw new Error(t.errors.loginRequiredToPublish);
  }
  if (!isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.verifyEmailToPublish);
  }
  if (author.safetyStatus === 'banned') {
    throw new Error(t.safety.accountBannedError);
  }
  if (author.safetyStatus === 'restricted' && input.visibility !== 'draft') {
    throw new Error(t.safety.accountRestrictedError);
  }

  const uid = auth.currentUser.uid;
  const actionType = input.format === 'clip' ? 'clip' : 'post';
  assertWithinRateLimit({ uid, action: actionType });

  const safeTitle = input.title.trim().slice(0, 160);
  const safeContent = input.content.trim().slice(0, 3000);
  const safety = analyzeContentSafety({ title: safeTitle, text: safeContent });
  if (safety.riskLevel === 'blocked') {
    throw new Error(t.safety.contentBlockedPolicyError);
  }

  const id = makeDocId(input.format);
  let uploadedUrl: string | undefined;
  let storagePath: string | undefined;

  if (mediaFile) {
    const uploaded = await uploadVibeMedia({
      userId: uid,
      itemId: id,
      format: input.format,
      file: mediaFile,
      onProgress: input.onUploadProgress,
    });
    uploadedUrl = uploaded.downloadUrl;
    storagePath = uploaded.storagePath;
  }

  const safeAuthorName =
    author.displayName.trim().slice(0, 60).length >= 2
      ? author.displayName.trim().slice(0, 60)
      : (t.profile.defaultCreatorName.trim().slice(0, 60).length >= 2
          ? t.profile.defaultCreatorName.trim().slice(0, 60)
          : 'Vibely Creator');
  const rawSanitizedHandle = sanitizeHandle(author.handle, uid).slice(0, 28);
  const safeAuthorHandle =
    rawSanitizedHandle.length >= 2 ? rawSanitizedHandle : `user_${uid.slice(0, 6)}`;

  const VALID_AVATAR_PRESETS = new Set([
    'orbital-violet',
    'mint-horizon',
    'pastel-aura',
    'lavender-prism',
    'deep-navy',
    'solar-mint',
  ]);
  const VALID_BACKDROPS = new Set([
    'none',
    'violet-blue',
    'mint-navy',
    'lavender-mist',
  ]);
  const isRuleSafeMediaRef = (val: unknown, maxDataLen: number): val is string => {
    if (typeof val !== 'string') return false;
    if (val.startsWith('https://') && val.length >= 8 && val.length <= 2048) return true;
    if (val.startsWith('data:image/') && val.length >= 11 && val.length <= maxDataLen) return true;
    return false;
  };
  const isRuleSafeId = (val: unknown): val is string =>
    typeof val === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(val);

  if (input.format === 'clip') {
    const duration = Math.min(300, Math.max(1, Math.round(input.durationSeconds ?? 15)));
    const safeMood = normalizeVibeMood(input.mood);
    const safeBackdrop = VALID_BACKDROPS.has(input.backdropVariant)
      ? input.backdropVariant
      : 'none';
    const safeClipDescription = (
      safeContent ||
      safeTitle ||
      (input.hashtags && input.hashtags.length > 0 ? `#${input.hashtags[0]}` : '') ||
      'Vibely Clip'
    ).slice(0, 3000);
    const clipVisibility: VibeVisibility =
      author.isPrivate && input.visibility === 'space' ? 'followers' : input.visibility;
    const rawAudienceUids =
      clipVisibility === 'followers' ? await getFollowerAudienceUids(uid) : undefined;
    const audienceUids = rawAudienceUids
      ? rawAudienceUids.filter(isRuleSafeId).slice(0, 500)
      : undefined;
    const hashtags = extractHashtags(`${safeTitle} ${safeContent}`, input.hashtags)
      .filter((tag) => typeof tag === 'string' && tag.length >= 1 && tag.length <= 40)
      .slice(0, 20);
    const safeCaptions = input.captions?.trim().slice(0, 6000) || undefined;
    const allowComments = input.allowComments !== false;
    const aspectRatio = parseStudioAspectRatio(input.aspectRatio);
    const originalAudioVolume =
      typeof input.originalAudioVolume === 'number' && Number.isFinite(input.originalAudioVolume)
        ? Math.min(1, Math.max(0, Number(input.originalAudioVolume.toFixed(2))))
        : undefined;
    const sanitizedSegments = sanitizeStudioSegments(input.segments);
    const sanitizedTextLayers = sanitizeStudioTextLayers(input.textLayers);
    const sanitizedStickerLayers = sanitizeStudioStickerLayers(input.stickerLayers);
    const sanitizedMusic = sanitizeMusicAttribution(input.musicAttribution);
    const sanitizedCoverOverlay = sanitizeCoverOverlay(input.coverOverlay);

    let posterUrl: string | undefined =
      isRuleSafeMediaRef(input.posterUrlOverride?.trim(), 580000)
        ? input.posterUrlOverride!.trim()
        : undefined;
    if (input.posterFile) {
      try {
        const uploadedPoster = await uploadVibeMedia({
          userId: uid,
          itemId: `${id}_poster`,
          format: 'post',
          file: input.posterFile,
        });
        if (isRuleSafeMediaRef(uploadedPoster.downloadUrl, 580000)) {
          posterUrl = uploadedPoster.downloadUrl;
        }
      } catch {
        try {
          const compressed = await compressImageToDataUrl(input.posterFile, {
            maxDimension: 720,
            maxDataUrlLength: 480_000,
            initialQuality: 0.78,
          });
          if (isRuleSafeMediaRef(compressed, 580000)) {
            posterUrl = compressed;
          }
        } catch {
          // Non-fatal: omit invalid poster rather than failing publish
        }
      }
    } else if (
      !posterUrl &&
      uploadedUrl &&
      !isVideoMediaUrl(mediaFile?.name, mediaFile?.type) &&
      isRuleSafeMediaRef(uploadedUrl, 580000)
    ) {
      posterUrl = uploadedUrl;
    } else if (
      !posterUrl &&
      sanitizedSegments?.[0]?.kind === 'image' &&
      isRuleSafeMediaRef(sanitizedSegments[0].url, 580000)
    ) {
      posterUrl = sanitizedSegments[0].url;
    }

    const candidateVideoUrl =
      uploadedUrl && isVideoMediaUrl(mediaFile?.name, mediaFile?.type)
        ? uploadedUrl
        : sanitizedSegments?.find((s) => s.kind === 'video')?.url;
    const videoUrl =
      typeof candidateVideoUrl === 'string' &&
      candidateVideoUrl.startsWith('https://') &&
      candidateVideoUrl.length <= 2048
        ? candidateVideoUrl
        : undefined;

    const validPollInput =
      input.pollConfig?.enabled &&
      input.pollConfig.question.trim().length >= 2 &&
      input.pollConfig.options.filter((o) => o.label.trim().length >= 1).length >= 2
        ? input.pollConfig
        : undefined;
    const pollId = validPollInput ? makeDocId('poll') : undefined;

    const safeAuthorAvatarUrl = isRuleSafeMediaRef(author.avatarUrl, 220000)
      ? author.avatarUrl
      : undefined;
    const safeAuthorAvatarPreset =
      typeof author.avatarPreset === 'string' && VALID_AVATAR_PRESETS.has(author.avatarPreset)
        ? author.avatarPreset
        : 'orbital-violet';
    const safeStoragePath =
      typeof storagePath === 'string' && storagePath.trim()
        ? storagePath.trim().slice(0, 512)
        : undefined;

    const payload: Record<string, unknown> = {
      authorId: uid,
      authorName: safeAuthorName,
      authorHandle: safeAuthorHandle,
      ...(safeAuthorAvatarUrl ? { authorAvatarUrl: safeAuthorAvatarUrl } : {}),
      authorAvatarPreset: safeAuthorAvatarPreset,
      description: safeClipDescription,
      mood: safeMood,
      visibility: clipVisibility,
      backdropVariant: safeBackdrop,
      hashtags,
      allowComments,
      ...(safeCaptions ? { captions: safeCaptions } : {}),
      ...(audienceUids ? { audienceUids } : {}),
      durationSeconds: duration,
      ...(aspectRatio ? { aspectRatio } : {}),
      ...(originalAudioVolume !== undefined ? { originalAudioVolume } : {}),
      ...(sanitizedSegments ? { segments: sanitizedSegments } : {}),
      ...(sanitizedTextLayers ? { textLayers: sanitizedTextLayers } : {}),
      ...(sanitizedStickerLayers ? { stickerLayers: sanitizedStickerLayers } : {}),
      ...(sanitizedMusic ? { musicAttribution: sanitizedMusic } : {}),
      ...(sanitizedCoverOverlay ? { coverOverlay: sanitizedCoverOverlay } : {}),
      ...(pollId ? { pollId } : {}),
      votesCount: 0,
      viewsCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      savesCount: 0,
      ...(safety.riskLevel === 'caution'
        ? {
            moderationStatus: 'limited',
            ...(safety.sensitiveReason
              ? { sensitiveReason: safety.sensitiveReason.slice(0, 160) }
              : {}),
          }
        : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (safeTitle) payload.title = safeTitle;
    if (videoUrl) payload.videoUrl = videoUrl;
    if (posterUrl) payload.posterUrl = posterUrl;
    if (safeStoragePath) payload.storagePath = safeStoragePath;

    const clipRef = doc(db, FIRESTORE_COLLECTIONS.clips, id);
    const batch = writeBatch(db);
    batch.set(clipRef, payload);

    if (pollId && validPollInput) {
      const cleanOptions: StudioPollOption[] = validPollInput.options
        .map((opt, idx) => ({
          id: (`opt_${idx}` as StudioPollOptionId),
          label: opt.label.trim().slice(0, 60),
        }))
        .filter((opt) => opt.label.length >= 1)
        .slice(0, 4);
      const countsMap: Partial<Record<StudioPollOptionId, number>> = {};
      cleanOptions.forEach((opt) => {
        countsMap[opt.id] = 0;
      });
      const pollStart = Math.max(0, Math.min(duration - 0.5, Number(validPollInput.startTime) || 0));
      const pollEnd = Math.max(
        pollStart + 0.5,
        Math.min(duration, Number(validPollInput.endTime) || duration)
      );

      const sanitizedPoll = sanitizePollConfig(validPollInput);
      batch.set(doc(db, FIRESTORE_COLLECTIONS.clipPolls, pollId), {
        clipId: id,
        authorId: uid,
        question: validPollInput.question.trim().slice(0, 140),
        options: cleanOptions,
        counts: countsMap,
        totalVotes: 0,
        styleVariant: validPollInput.styleVariant,
        accentColor: validPollInput.accentColor,
        ...(sanitizedPoll?.customBgHex ? { customBgHex: sanitizedPoll.customBgHex } : {}),
        ...(sanitizedPoll?.customAccentHex ? { customAccentHex: sanitizedPoll.customAccentHex } : {}),
        ...(sanitizedPoll?.customTextHex ? { customTextHex: sanitizedPoll.customTextHex } : {}),
        ...(sanitizedPoll?.cardOpacity !== undefined ? { cardOpacity: sanitizedPoll.cardOpacity } : {}),
        ...(sanitizedPoll?.cardRadius ? { cardRadius: sanitizedPoll.cardRadius } : {}),
        ...(sanitizedPoll?.showResultsAlways !== undefined
          ? { showResultsAlways: sanitizedPoll.showResultsAlways }
          : {}),
        posX: Math.min(95, Math.max(5, Math.round(validPollInput.posX))),
        posY: Math.min(95, Math.max(5, Math.round(validPollInput.posY))),
        startTime: Number(pollStart.toFixed(2)),
        endTime: Number(pollEnd.toFixed(2)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      recordRateLimitedAction(uid, 'clip');
      if (input.draftIdToDelete) {
        await deleteDoc(
          doc(db, FIRESTORE_COLLECTIONS.clipDrafts, input.draftIdToDelete)
        ).catch(() => {});
      }
    } catch (error) {
      if (storagePath) {
        await deleteStorageObject(storagePath).catch(() => {});
      }
      if (sanitizedSegments) {
        for (const seg of sanitizedSegments) {
          if (seg.storagePath) {
            await deleteStorageObject(seg.storagePath).catch(() => {});
          }
        }
      }
      handleFirestoreError(error, OperationType.CREATE, `${FIRESTORE_COLLECTIONS.clips}/${id}`);
    }

    return {
      id,
      authorId: uid,
      format: 'clip',
      title: safeTitle,
      content: safeContent,
      mood: input.mood,
      visibility: clipVisibility,
      backdropVariant: input.backdropVariant,
      hashtags,
      mediaPreviewUrl: posterUrl ?? videoUrl ?? sanitizedSegments?.[0]?.url,
      videoUrl,
      posterUrl,
      captions: safeCaptions,
      allowComments,
      storagePath,
      durationSeconds: duration,
      aspectRatio,
      originalAudioVolume,
      segments: sanitizedSegments,
      textLayers: sanitizedTextLayers,
      stickerLayers: sanitizedStickerLayers,
      musicAttribution: sanitizedMusic,
      coverOverlay: sanitizedCoverOverlay,
      pollId,
      authorName: safeAuthorName,
      authorHandle: safeAuthorHandle,
      authorAvatarUrl: author.avatarUrl,
      authorAvatarPreset: author.avatarPreset,
      likesCount: 0,
      viewsCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      savesCount: 0,
      likedByMe: false,
      bookmarked: false,
      moderationStatus: safety.riskLevel === 'caution' ? 'limited' : 'active',
      sensitiveReason: safety.riskLevel === 'caution' ? safety.sensitiveReason : undefined,
      createdAt: new Date().toISOString(),
    };
  }

  const hashtags = extractHashtags(safeContent, input.hashtags);
  const effectiveVisibility: VibeVisibility =
    author.isPrivate && input.visibility === 'space' ? 'followers' : input.visibility;
  const audienceUids =
    effectiveVisibility === 'followers' ? await getFollowerAudienceUids(uid) : undefined;

  const safeDailyVibeDate =
    input.dailyVibeDate && /^\d{4}-\d{2}-\d{2}$/.test(input.dailyVibeDate.trim())
      ? input.dailyVibeDate.trim()
      : undefined;
  const safeDailyVibeTitle = input.dailyVibeTitle?.trim().slice(0, 120) || undefined;

  const payload: Record<string, unknown> = {
    authorId: uid,
    authorName: safeAuthorName,
    authorHandle: safeAuthorHandle,
    ...(author.avatarUrl ? { authorAvatarUrl: author.avatarUrl } : {}),
    ...(author.avatarPreset ? { authorAvatarPreset: author.avatarPreset } : {}),
    content: safeContent,
    mood: input.mood,
    visibility: effectiveVisibility,
    backdropVariant: input.backdropVariant,
    hashtags,
    ...(audienceUids ? { audienceUids } : {}),
    ...(safeDailyVibeDate ? { dailyVibeDate: safeDailyVibeDate } : {}),
    ...(safeDailyVibeTitle ? { dailyVibeTitle: safeDailyVibeTitle } : {}),
    ...(safety.riskLevel === 'caution'
      ? {
          moderationStatus: 'limited',
          ...(safety.sensitiveReason ? { sensitiveReason: safety.sensitiveReason } : {}),
        }
      : {}),
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    savesCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (safeTitle) payload.title = safeTitle;
  if (uploadedUrl) payload.mediaUrl = uploadedUrl;
  if (storagePath) payload.storagePath = storagePath;

  const postRef = doc(db, FIRESTORE_COLLECTIONS.posts, id);
  try {
    await setDoc(postRef, payload);
    recordRateLimitedAction(uid, 'post');
  } catch (error) {
    if (storagePath) {
      await deleteStorageObject(storagePath).catch(() => {});
    }
    handleFirestoreError(error, OperationType.CREATE, `${FIRESTORE_COLLECTIONS.posts}/${id}`);
  }
  if (effectiveVisibility !== 'draft') {
    const userRef = doc(db, FIRESTORE_COLLECTIONS.users, uid);
    void updateDoc(userRef, { postsCount: increment(1) }).catch(() => {});
  }

  return {
    id,
    authorId: uid,
    format: 'post',
    title: safeTitle,
    content: safeContent,
    mood: input.mood,
    visibility: effectiveVisibility,
    backdropVariant: input.backdropVariant,
    hashtags,
    mediaPreviewUrl: uploadedUrl,
    storagePath,
    authorName: safeAuthorName,
    authorHandle: safeAuthorHandle,
    authorAvatarUrl: author.avatarUrl,
    authorAvatarPreset: author.avatarPreset,
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    savesCount: 0,
    likedByMe: false,
    bookmarked: false,
    moderationStatus: safety.riskLevel === 'caution' ? 'limited' : 'active',
    sensitiveReason: safety.riskLevel === 'caution' ? safety.sensitiveReason : undefined,
    dailyVibeDate: safeDailyVibeDate,
    dailyVibeTitle: safeDailyVibeTitle,
    createdAt: new Date().toISOString(),
  };
}

export async function updateFirebasePost(
  currentItem: VibeItem,
  author: UserProfile,
  input: UpdatePostInput
): Promise<VibeItem> {
  const t = getTranslations();
  if (!db || !auth?.currentUser) {
    throw new Error(t.errors.loginRequiredToPublish);
  }
  if (!isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.verifyEmailToPublish);
  }
  if (author.safetyStatus === 'banned') {
    throw new Error(t.safety.accountBannedError);
  }
  if (author.safetyStatus === 'restricted' && input.visibility !== 'draft') {
    throw new Error(t.safety.accountRestrictedError);
  }
  if (currentItem.moderationStatus === 'hidden') {
    throw new Error(t.safety.contentHiddenEditError);
  }

  const uid = auth.currentUser.uid;
  const safeTitle = input.title.trim().slice(0, 160);
  const safeContent = input.content.trim().slice(0, 3000);
  const safety = analyzeContentSafety({ title: safeTitle, text: safeContent });
  if (safety.riskLevel === 'blocked') {
    throw new Error(t.safety.contentBlockedPolicyError);
  }

  const hashtags = extractHashtags(safeContent, input.hashtags);
  const effectiveVisibility: VibeVisibility =
    author.isPrivate && input.visibility === 'space' ? 'followers' : input.visibility;
  const audienceUids =
    effectiveVisibility === 'followers' ? await getFollowerAudienceUids(uid) : undefined;

  let nextMediaUrl = input.removeMedia ? undefined : currentItem.mediaPreviewUrl;
  let nextStoragePath = input.removeMedia ? undefined : currentItem.storagePath;
  const oldStoragePathToCleanup =
    input.removeMedia || input.mediaFile ? currentItem.storagePath : undefined;

  if (input.mediaFile) {
    const uploaded = await uploadVibeMedia({
      userId: uid,
      itemId: currentItem.id,
      format: 'post',
      file: input.mediaFile,
    });
    nextMediaUrl = uploaded.downloadUrl;
    nextStoragePath = uploaded.storagePath;
  }

  const postRef = doc(db, FIRESTORE_COLLECTIONS.posts, currentItem.id);
  const updatePayload: Record<string, unknown> = {
    authorName: author.displayName.trim().slice(0, 60) || t.profile.defaultCreatorName,
    authorHandle: sanitizeHandle(author.handle, uid),
    ...(author.avatarUrl
      ? { authorAvatarUrl: author.avatarUrl }
      : { authorAvatarUrl: deleteField() }),
    ...(author.avatarPreset ? { authorAvatarPreset: author.avatarPreset } : {}),
    title: safeTitle ? safeTitle : deleteField(),
    content: safeContent,
    mood: input.mood,
    visibility: effectiveVisibility,
    backdropVariant: input.backdropVariant,
    hashtags,
    audienceUids: audienceUids ?? deleteField(),
    mediaUrl: nextMediaUrl ? nextMediaUrl : deleteField(),
    storagePath: nextStoragePath ? nextStoragePath : deleteField(),
    ...(safety.riskLevel === 'caution' && safety.sensitiveReason
      ? { sensitiveReason: safety.sensitiveReason }
      : {}),
    isEdited: true,
    updatedAt: serverTimestamp(),
  };

  const wasDraft = currentItem.visibility === 'draft';
  const isNowDraft = effectiveVisibility === 'draft';
  try {
    await updateDoc(postRef, updatePayload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.posts}/${currentItem.id}`
    );
  }
  if (wasDraft && !isNowDraft) {
    void updateDoc(doc(db, FIRESTORE_COLLECTIONS.users, uid), { postsCount: increment(1) }).catch(() => {});
  } else if (!wasDraft && isNowDraft) {
    const userRef = doc(db, FIRESTORE_COLLECTIONS.users, uid);
    void getDoc(userRef)
      .then((userSnap) => {
        if (userSnap?.exists() && Number(userSnap.data()?.postsCount || 0) > 0) {
          return updateDoc(userRef, { postsCount: increment(-1) });
        }
        return undefined;
      })
      .catch(() => {});
  }

  if (oldStoragePathToCleanup && oldStoragePathToCleanup !== nextStoragePath) {
    await deleteStorageObject(oldStoragePathToCleanup);
  }

  return {
    ...currentItem,
    title: safeTitle,
    content: safeContent,
    mood: input.mood,
    visibility: effectiveVisibility,
    backdropVariant: input.backdropVariant,
    hashtags,
    mediaPreviewUrl: nextMediaUrl,
    storagePath: nextStoragePath,
    authorName: author.displayName.trim().slice(0, 60) || t.profile.defaultCreatorName,
    authorHandle: sanitizeHandle(author.handle, uid),
    authorAvatarUrl: author.avatarUrl,
    authorAvatarPreset: author.avatarPreset,
    sensitiveReason:
      safety.riskLevel === 'caution'
        ? safety.sensitiveReason
        : currentItem.sensitiveReason,
    isEdited: true,
    updatedAt: new Date().toISOString(),
  };
}

export async function toggleFirebaseSavedPost(
  uid: string,
  postId: string,
  currentlySaved: boolean
): Promise<boolean> {
  const t = getTranslations();
  if (!db) throw new Error(t.errors.firestoreNotInitialized);
  if (auth?.currentUser && !isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.verifyEmailToSave);
  }

  const savedId = `${uid}_${postId}`;
  const savedRef = doc(db, FIRESTORE_COLLECTIONS.savedPosts, savedId);
  const postRef = doc(db, FIRESTORE_COLLECTIONS.posts, postId);

  if (currentlySaved) {
    try {
      const [existingSaved, postSnap] = await Promise.all([
        getDoc(savedRef).catch(() => null),
        getDoc(postRef).catch(() => null),
      ]);
      const assignedColId =
        existingSaved?.exists() && typeof existingSaved.data()?.collectionId === 'string'
          ? existingSaved.data()?.collectionId
          : null;
      const batch = writeBatch(db);
      batch.delete(savedRef);
      const currentSaves = Number(postSnap?.data()?.savesCount || 0);
      if (postSnap?.exists() && currentSaves > 0) {
        batch.update(postRef, { savesCount: increment(-1) });
      }
      if (assignedColId) {
        const colRef = doc(db, FIRESTORE_COLLECTIONS.collections, assignedColId);
        const colSnap = await getDoc(colRef).catch(() => null);
        if (colSnap?.exists()) {
          const curCount = Number(colSnap.data()?.itemsCount || 0);
          batch.update(colRef, {
            postIds: arrayRemove(postId),
            ...(curCount > 0 ? { itemsCount: increment(-1) } : {}),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      return false;
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${FIRESTORE_COLLECTIONS.savedPosts}/${savedId}`
      );
    }
  }

  try {
    const batch = writeBatch(db);
    batch.set(savedRef, {
      userId: uid,
      postId,
      createdAt: serverTimestamp(),
    });
    batch.update(postRef, { savesCount: increment(1) });
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.savedPosts}/${savedId}`
    );
  }
}

export async function togglePostLike(
  uid: string,
  postId: string,
  currentlyLiked: boolean
): Promise<boolean> {
  const t = getTranslations();
  if (!db) throw new Error(t.errors.firestoreNotInitialized);
  if (!isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  if (!currentlyLiked) {
    assertWithinRateLimit({ uid, action: 'reaction' });
  }

  const likeId = `${postId}_${uid}`;
  const likeRef = doc(db, FIRESTORE_COLLECTIONS.likes, likeId);
  const postRef = doc(db, FIRESTORE_COLLECTIONS.posts, postId);
  const batch = writeBatch(db);

  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(postRef, { likesCount: increment(-1) });
  } else {
    batch.set(likeRef, {
      postId,
      userId: uid,
      createdAt: serverTimestamp(),
    });
    batch.update(postRef, { likesCount: increment(1) });
  }

  try {
    await batch.commit();
    if (!currentlyLiked) {
      recordRateLimitedAction(uid, 'reaction');
    }
    return !currentlyLiked;
  } catch (error) {
    const existingSnap = await getDoc(likeRef).catch(() => null);
    if (existingSnap && existingSnap.exists() === !currentlyLiked) {
      return existingSnap.exists();
    }
    handleFirestoreError(
      error,
      currentlyLiked ? OperationType.DELETE : OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.likes}/${likeId}`
    );
  }
}

export async function toggleClipVote(
  uid: string,
  clipId: string,
  currentlyVoted: boolean
): Promise<boolean> {
  const t = getTranslations();
  if (!db) throw new Error(t.errors.firestoreNotInitialized);
  if (!isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  if (!currentlyVoted) {
    assertWithinRateLimit({ uid, action: 'reaction' });
  }

  const voteId = `${clipId}_${uid}`;
  const voteRef = doc(db, FIRESTORE_COLLECTIONS.clipVotes, voteId);
  const clipRef = doc(db, FIRESTORE_COLLECTIONS.clips, clipId);
  const batch = writeBatch(db);

  if (currentlyVoted) {
    batch.delete(voteRef);
    batch.update(clipRef, { votesCount: increment(-1) });
  } else {
    batch.set(voteRef, {
      clipId,
      userId: uid,
      value: 1,
      createdAt: serverTimestamp(),
    });
    batch.update(clipRef, { votesCount: increment(1) });
  }

  try {
    await batch.commit();
    if (!currentlyVoted) {
      recordRateLimitedAction(uid, 'reaction');
    }
    return !currentlyVoted;
  } catch (error) {
    handleFirestoreError(
      error,
      currentlyVoted ? OperationType.DELETE : OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.clipVotes}/${voteId}`
    );
  }
}

export async function incrementClipViewCount(clipId: string): Promise<void> {
  if (!db || !auth?.currentUser || !clipId) return;
  if (!isAccountVerified(auth.currentUser)) return;
  try {
    const clipRef = doc(db, FIRESTORE_COLLECTIONS.clips, clipId);
    await updateDoc(clipRef, {
      viewsCount: increment(1),
    });
  } catch {
    // Passive view counting should never interrupt playback if rules or network reject
  }
}

export async function incrementPostShareCount(postId: string): Promise<void> {
  if (!db || !auth?.currentUser || !postId) return;
  if (!isAccountVerified(auth.currentUser)) return;
  try {
    const postRef = doc(db, FIRESTORE_COLLECTIONS.posts, postId);
    await updateDoc(postRef, {
      sharesCount: increment(1),
    });
  } catch {
    // Non-blocking share telemetry
  }
}

export async function incrementClipShareCount(clipId: string): Promise<void> {
  if (!db || !auth?.currentUser || !clipId) return;
  if (!isAccountVerified(auth.currentUser)) return;
  try {
    const clipRef = doc(db, FIRESTORE_COLLECTIONS.clips, clipId);
    await updateDoc(clipRef, {
      sharesCount: increment(1),
    });
  } catch {
    // Non-blocking share telemetry
  }
}

export async function listPostComments(
  postId: string,
  hiddenAuthorIds: Set<string>
): Promise<PostComment[]> {
  if (!db) return [];
  const t = getTranslations();
  const mapComment = (docSnap: QueryDocumentSnapshot<DocumentData>): PostComment => {
    const d = docSnap.data();
    const createdAt = timestampToIso(d.createdAt);
    const updatedAt = timestampToIso(d.updatedAt);
    return {
      id: docSnap.id,
      postId: String(d.postId || postId),
      authorId: String(d.authorId || ''),
      authorName: String(d.authorName || t.profile.defaultCreatorName),
      authorHandle: String(d.authorHandle || 'vibely'),
      authorAvatarUrl:
        typeof d.authorAvatarUrl === 'string' ? d.authorAvatarUrl : undefined,
      authorAvatarPreset:
        typeof d.authorAvatarPreset === 'string'
          ? (d.authorAvatarPreset as AvatarPresetId)
          : undefined,
      parentCommentId:
        typeof d.parentCommentId === 'string' ? d.parentCommentId : undefined,
      replyToAuthorId:
        typeof d.replyToAuthorId === 'string' ? d.replyToAuthorId : undefined,
      replyToHandle:
        typeof d.replyToHandle === 'string' ? d.replyToHandle : undefined,
      text: String(d.text || ''),
      moderationStatus: parseModerationStatus(d.moderationStatus),
      sensitiveReason:
        typeof d.sensitiveReason === 'string' ? d.sensitiveReason : undefined,
      createdAt,
      updatedAt,
      isEdited:
        Math.abs(new Date(updatedAt).getTime() - new Date(createdAt).getTime()) > 2000,
    };
  };

  try {
    const snap = await getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.comments),
        where('postId', '==', postId),
        orderBy('createdAt', 'asc'),
        limit(200)
      )
    );
    return snap.docs
      .map(mapComment)
      .filter(
        (comment) =>
          !hiddenAuthorIds.has(comment.authorId) && comment.moderationStatus !== 'hidden'
      );
  } catch (error) {
    if (isIndexPreconditionError(error)) {
      const fallbackSnap = await getDocs(
        query(
          collection(db, FIRESTORE_COLLECTIONS.comments),
          where('postId', '==', postId),
          limit(200)
        )
      );
      return fallbackSnap.docs
        .map(mapComment)
        .filter(
          (comment) =>
            !hiddenAuthorIds.has(comment.authorId) && comment.moderationStatus !== 'hidden'
        )
        .sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
    }
    handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.comments);
  }
}

export async function addPostComment(
  postId: string,
  author: UserProfile,
  rawText: string,
  replyTo?: {
    parentCommentId: string;
    replyToAuthorId?: string;
    replyToHandle?: string;
  }
): Promise<PostComment> {
  const t = getTranslations();
  if (!db || !auth?.currentUser) throw new Error(t.errors.firestoreNotInitialized);
  if (!isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }
  if (author.safetyStatus === 'banned') {
    throw new Error(t.safety.accountBannedError);
  }
  if (author.safetyStatus === 'restricted') {
    throw new Error(t.safety.accountRestrictedError);
  }

  const uid = auth.currentUser.uid;
  const text = rawText.trim().slice(0, 1200);
  if (!text) {
    throw new Error(t.errors.commentError);
  }

  assertWithinRateLimit({ uid, action: 'comment', duplicateCheckText: text });
  const safety = analyzeContentSafety({ text });
  if (safety.riskLevel === 'blocked') {
    throw new Error(t.safety.contentBlockedPolicyError);
  }

  const commentId = makeDocId('cmt');
  const commentRef = doc(db, FIRESTORE_COLLECTIONS.comments, commentId);
  const postRef = doc(db, FIRESTORE_COLLECTIONS.posts, postId);
  const safeName = author.displayName.trim().slice(0, 60) || t.profile.defaultCreatorName;
  const safeHandle = sanitizeHandle(author.handle, uid);
  const safeParentId = replyTo?.parentCommentId?.trim().slice(0, 128);
  const safeReplyAuthorId = replyTo?.replyToAuthorId?.trim().slice(0, 128);
  const safeReplyHandle = replyTo?.replyToHandle
    ? sanitizeHandle(replyTo.replyToHandle, 'user')
    : undefined;

  const batch = writeBatch(db);
  batch.set(commentRef, {
    postId,
    authorId: uid,
    authorName: safeName,
    authorHandle: safeHandle,
    ...(author.avatarUrl ? { authorAvatarUrl: author.avatarUrl } : {}),
    ...(author.avatarPreset ? { authorAvatarPreset: author.avatarPreset } : {}),
    ...(safeParentId ? { parentCommentId: safeParentId } : {}),
    ...(safeReplyAuthorId ? { replyToAuthorId: safeReplyAuthorId } : {}),
    ...(safeReplyHandle ? { replyToHandle: safeReplyHandle } : {}),
    text,
    ...(safety.riskLevel === 'caution'
      ? {
          moderationStatus: 'limited',
          ...(safety.sensitiveReason ? { sensitiveReason: safety.sensitiveReason } : {}),
        }
      : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(postRef, { commentsCount: increment(1) });

  try {
    await batch.commit();
    recordRateLimitedAction(uid, 'comment');
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.comments}/${commentId}`
    );
  }

  const nowIso = new Date().toISOString();
  return {
    id: commentId,
    postId,
    authorId: uid,
    authorName: safeName,
    authorHandle: safeHandle,
    authorAvatarUrl: author.avatarUrl,
    authorAvatarPreset: author.avatarPreset,
    parentCommentId: safeParentId,
    replyToAuthorId: safeReplyAuthorId,
    replyToHandle: safeReplyHandle,
    text,
    moderationStatus: safety.riskLevel === 'caution' ? 'limited' : 'active',
    sensitiveReason: safety.riskLevel === 'caution' ? safety.sensitiveReason : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
    isEdited: false,
  };
}

export async function updatePostComment(
  commentId: string,
  rawText: string
): Promise<string> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  const text = rawText.trim().slice(0, 1200);
  if (!text) {
    throw new Error(t.errors.commentError);
  }

  const commentRef = doc(db, FIRESTORE_COLLECTIONS.comments, commentId);
  try {
    await updateDoc(commentRef, {
      text,
      updatedAt: serverTimestamp(),
    });
    return text;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.comments}/${commentId}`
    );
  }
}

export async function deletePostComment(postId: string, commentId: string): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  const commentRef = doc(db, FIRESTORE_COLLECTIONS.comments, commentId);
  const postRef = doc(db, FIRESTORE_COLLECTIONS.posts, postId);
  const postSnap = await getDoc(postRef).catch(() => null);
  const batch = writeBatch(db);
  batch.delete(commentRef);
  if (postSnap?.exists() && Number(postSnap.data()?.commentsCount || 0) > 0) {
    batch.update(postRef, { commentsCount: increment(-1) });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.comments}/${commentId}`
    );
  }
}

export interface PaginatedClipsFeedResult {
  items: VibeItem[];
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function getClipByIdSecure(
  clipId: string,
  uid: string,
  clipVotedSet: Set<string>,
  savedClipsSet: Set<string>,
  hiddenAuthorIds: Set<string>
): Promise<VibeItem | null> {
  if (!db || !clipId) return null;
  try {
    const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.clips, clipId));
    if (!snap.exists()) return null;
    const item = mapClipDocToVibeItem(
      snap.id,
      snap.data() as Record<string, unknown>,
      clipVotedSet,
      savedClipsSet
    );
    if (
      item.authorId !== uid &&
      (hiddenAuthorIds.has(item.authorId) || item.moderationStatus === 'hidden')
    ) {
      return null;
    }
    return item;
  } catch {
    return null;
  }
}

export async function fetchPaginatedClipsFeed(params: {
  uid: string;
  scope: 'all' | 'following' | 'saved' | 'mine';
  moodFilter: 'All' | VibeMood;
  hashtag: string | null;
  feedOrder: ClipFeedOrder;
  preferredMoods: VibeMood[];
  hiddenMoods: VibeMood[];
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  clipVotedSet: Set<string>;
  savedClipsSet: Set<string>;
  followingSet: Set<string>;
  hiddenAuthorIds: Set<string>;
}): Promise<PaginatedClipsFeedResult> {
  if (!db) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  const pageSize = params.pageSize ?? 12;
  const clipsCol = collection(db, FIRESTORE_COLLECTIONS.clips);
  const preferredSet = new Set(params.preferredMoods);
  const hiddenMoodSet = new Set(params.hiddenMoods);

  const matchesClipFilter = (item: VibeItem): boolean => {
    if (item.authorId !== params.uid) {
      if (params.hiddenAuthorIds.has(item.authorId)) return false;
      if (item.moderationStatus === 'hidden') return false;
    }
    if (params.moodFilter !== 'All' && item.mood !== params.moodFilter) {
      return false;
    }
    if (
      params.moodFilter === 'All' &&
      params.scope !== 'mine' &&
      params.scope !== 'saved' &&
      hiddenMoodSet.has(item.mood)
    ) {
      return false;
    }
    if (
      params.hashtag &&
      !item.hashtags.some((tag) => tag.toLowerCase() === params.hashtag!.toLowerCase())
    ) {
      return false;
    }
    return true;
  };

  const sortClipsNonManipulative = (list: VibeItem[]): VibeItem[] => {
    const now = Date.now();
    if (params.feedOrder === 'chronological') {
      return [...list].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    const scoreClip = (item: VibeItem): number => {
      const ageDays = Math.max(0, (now - new Date(item.createdAt).getTime()) / 86_400_000);
      const moodBonus = preferredSet.has(item.mood) ? 40 : 0;
      const followBonus = params.followingSet.has(item.authorId) ? 25 : 0;
      const recencyScore = Math.max(0, 15 - ageDays * 1.5);
      const captionBonus = item.captions ? 4 : 0;
      return moodBonus + followBonus + recencyScore + captionBonus;
    };
    return [...list].sort((a, b) => {
      const diff = scoreClip(b) - scoreClip(a);
      if (Math.abs(diff) > 0.001) return diff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  };

  if (params.scope === 'saved') {
    const ids = Array.from(params.savedClipsSet);
    if (ids.length === 0) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    const fetched = await Promise.all(
      ids
        .slice(0, 120)
        .map((id) =>
          getClipByIdSecure(
            id,
            params.uid,
            params.clipVotedSet,
            params.savedClipsSet,
            params.hiddenAuthorIds
          )
        )
    );
    return {
      items: sortClipsNonManipulative(
        fetched.filter((it): it is VibeItem => Boolean(it && matchesClipFilter(it)))
      ),
      nextCursor: null,
      hasMore: false,
    };
  }

  if (params.scope === 'mine') {
    try {
      const snap = await getDocs(
        query(
          clipsCol,
          where('authorId', '==', params.uid),
          orderBy('createdAt', 'desc'),
          ...(params.cursor ? [startAfter(params.cursor)] : []),
          limit(pageSize + 1)
        )
      );
      const hasMore = snap.docs.length > pageSize;
      const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
      return {
        items: sortClipsNonManipulative(
          pageDocs
            .map((d) =>
              mapClipDocToVibeItem(
                d.id,
                d.data() as Record<string, unknown>,
                params.clipVotedSet,
                params.savedClipsSet
              )
            )
            .filter(matchesClipFilter)
        ),
        nextCursor: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
        hasMore,
      };
    } catch (error) {
      if (isIndexPreconditionError(error)) {
        const fallbackSnap = await getDocs(
          query(clipsCol, where('authorId', '==', params.uid), limit(80))
        );
        return {
          items: sortClipsNonManipulative(
            fallbackSnap.docs
              .map((d) =>
                mapClipDocToVibeItem(
                  d.id,
                  d.data() as Record<string, unknown>,
                  params.clipVotedSet,
                  params.savedClipsSet
                )
              )
              .filter(matchesClipFilter)
          ),
          nextCursor: null,
          hasMore: false,
        };
      }
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.clips);
    }
  }

  if (params.scope === 'following') {
    if (params.followingSet.size === 0) {
      return { items: [], nextCursor: null, hasMore: false };
    }
    const map = new Map<string, VibeItem>();
    try {
      const [spaceSnap, followersSnap] = await Promise.all([
        getDocs(
          query(
            clipsCol,
            where('visibility', '==', 'space'),
            orderBy('createdAt', 'desc'),
            limit(80)
          )
        ),
        getDocs(
          query(
            clipsCol,
            where('visibility', '==', 'followers'),
            where('audienceUids', 'array-contains', params.uid),
            limit(60)
          )
        ).catch(() => null),
      ]);
      [...spaceSnap.docs, ...(followersSnap?.docs ?? [])].forEach((docSnap) => {
        const item = mapClipDocToVibeItem(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
          params.clipVotedSet,
          params.savedClipsSet
        );
        if (params.followingSet.has(item.authorId) && matchesClipFilter(item)) {
          map.set(item.id, item);
        }
      });
      return {
        items: sortClipsNonManipulative([...map.values()]),
        nextCursor: null,
        hasMore: false,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.clips);
    }
  }

  // Default scope: 'all' (cursor-paginated public stream + page-1 merge of followers/own clips)
  const mergedMap = new Map<string, VibeItem>();
  let nextCursor: QueryDocumentSnapshot<DocumentData> | null = null;
  let hasMore = false;

  const constraints: QueryConstraint[] = [where('visibility', '==', 'space')];
  if (params.moodFilter !== 'All') {
    constraints.push(where('mood', '==', params.moodFilter));
  }
  if (params.hashtag) {
    constraints.push(where('hashtags', 'array-contains', params.hashtag.toLowerCase()));
  }
  constraints.push(orderBy('createdAt', 'desc'));
  if (params.cursor) {
    constraints.push(startAfter(params.cursor));
  }
  constraints.push(limit(pageSize + 1));

  try {
    const spaceSnap = await getDocs(query(clipsCol, ...constraints));
    const docs = spaceSnap.docs;
    hasMore = docs.length > pageSize;
    const pageDocs = hasMore ? docs.slice(0, pageSize) : docs;
    nextCursor = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;
    pageDocs.forEach((docSnap) => {
      const item = mapClipDocToVibeItem(
        docSnap.id,
        docSnap.data() as Record<string, unknown>,
        params.clipVotedSet,
        params.savedClipsSet
      );
      if (matchesClipFilter(item)) {
        mergedMap.set(item.id, item);
      }
    });
  } catch (error) {
    if (isIndexPreconditionError(error)) {
      const fallbackSnap = await getDocs(
        query(clipsCol, where('visibility', '==', 'space'), limit(80))
      );
      fallbackSnap.docs.forEach((docSnap) => {
        const item = mapClipDocToVibeItem(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
          params.clipVotedSet,
          params.savedClipsSet
        );
        if (matchesClipFilter(item)) {
          mergedMap.set(item.id, item);
        }
      });
      hasMore = false;
      nextCursor = null;
    } else {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.clips);
    }
  }

  if (!params.cursor) {
    try {
      const [followersSnap, mySnap] = await Promise.all([
        getDocs(
          query(
            clipsCol,
            where('visibility', '==', 'followers'),
            where('audienceUids', 'array-contains', params.uid),
            limit(50)
          )
        ),
        getDocs(
          query(
            clipsCol,
            where('authorId', '==', params.uid),
            orderBy('createdAt', 'desc'),
            limit(40)
          )
        ),
      ]);
      [...followersSnap.docs, ...mySnap.docs].forEach((docSnap) => {
        if (mergedMap.has(docSnap.id)) return;
        const item = mapClipDocToVibeItem(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
          params.clipVotedSet,
          params.savedClipsSet
        );
        if (matchesClipFilter(item)) {
          mergedMap.set(item.id, item);
        }
      });
    } catch {
      // Non-fatal secondary merge
    }
  }

  return {
    items: sortClipsNonManipulative([...mergedMap.values()]),
    nextCursor,
    hasMore,
  };
}

export async function toggleFirebaseSavedClip(
  uid: string,
  clipId: string,
  currentlySaved: boolean
): Promise<boolean> {
  const t = getTranslations();
  if (!db) throw new Error(t.errors.firestoreNotInitialized);
  if (auth?.currentUser && !isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.verifyEmailToSave);
  }

  const savedId = `${uid}_${clipId}`;
  const savedRef = doc(db, FIRESTORE_COLLECTIONS.savedClips, savedId);
  const clipRef = doc(db, FIRESTORE_COLLECTIONS.clips, clipId);

  if (currentlySaved) {
    try {
      const clipSnap = await getDoc(clipRef).catch(() => null);
      const batch = writeBatch(db);
      batch.delete(savedRef);
      const currentSaves = Number(clipSnap?.data()?.savesCount || 0);
      if (clipSnap?.exists() && currentSaves > 0) {
        batch.update(clipRef, { savesCount: increment(-1) });
      }
      await batch.commit();
      return false;
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${FIRESTORE_COLLECTIONS.savedClips}/${savedId}`
      );
    }
  }

  try {
    const batch = writeBatch(db);
    batch.set(savedRef, {
      userId: uid,
      clipId,
      createdAt: serverTimestamp(),
    });
    batch.update(clipRef, { savesCount: increment(1) });
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.savedClips}/${savedId}`
    );
  }
}

export async function listClipComments(
  clipId: string,
  hiddenAuthorIds: Set<string>
): Promise<PostComment[]> {
  if (!db) return [];
  const t = getTranslations();
  const mapComment = (docSnap: QueryDocumentSnapshot<DocumentData>): PostComment => {
    const d = docSnap.data();
    const createdAt = timestampToIso(d.createdAt);
    const updatedAt = timestampToIso(d.updatedAt);
    return {
      id: docSnap.id,
      postId: String(d.clipId || clipId),
      authorId: String(d.authorId || ''),
      authorName: String(d.authorName || t.profile.defaultCreatorName),
      authorHandle: String(d.authorHandle || 'vibely'),
      authorAvatarUrl:
        typeof d.authorAvatarUrl === 'string' ? d.authorAvatarUrl : undefined,
      authorAvatarPreset:
        typeof d.authorAvatarPreset === 'string'
          ? (d.authorAvatarPreset as AvatarPresetId)
          : undefined,
      parentCommentId:
        typeof d.parentCommentId === 'string' ? d.parentCommentId : undefined,
      replyToAuthorId:
        typeof d.replyToAuthorId === 'string' ? d.replyToAuthorId : undefined,
      replyToHandle:
        typeof d.replyToHandle === 'string' ? d.replyToHandle : undefined,
      text: String(d.text || ''),
      moderationStatus: parseModerationStatus(d.moderationStatus),
      sensitiveReason:
        typeof d.sensitiveReason === 'string' ? d.sensitiveReason : undefined,
      createdAt,
      updatedAt,
      isEdited:
        Math.abs(new Date(updatedAt).getTime() - new Date(createdAt).getTime()) > 2000,
    };
  };

  try {
    const snap = await getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.clipComments),
        where('clipId', '==', clipId),
        orderBy('createdAt', 'asc'),
        limit(200)
      )
    );
    return snap.docs
      .map(mapComment)
      .filter(
        (comment) =>
          !hiddenAuthorIds.has(comment.authorId) && comment.moderationStatus !== 'hidden'
      );
  } catch (error) {
    if (isIndexPreconditionError(error)) {
      const fallbackSnap = await getDocs(
        query(
          collection(db, FIRESTORE_COLLECTIONS.clipComments),
          where('clipId', '==', clipId),
          limit(200)
        )
      );
      return fallbackSnap.docs
        .map(mapComment)
        .filter(
          (comment) =>
            !hiddenAuthorIds.has(comment.authorId) && comment.moderationStatus !== 'hidden'
        )
        .sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
    }
    handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.clipComments);
  }
}

export async function addClipComment(
  clipId: string,
  author: UserProfile,
  rawText: string,
  replyTo?: {
    parentCommentId: string;
    replyToAuthorId?: string;
    replyToHandle?: string;
  }
): Promise<PostComment> {
  const t = getTranslations();
  if (!db || !auth?.currentUser) throw new Error(t.errors.firestoreNotInitialized);
  if (!isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }
  if (author.safetyStatus === 'banned') {
    throw new Error(t.safety.accountBannedError);
  }
  if (author.safetyStatus === 'restricted') {
    throw new Error(t.safety.accountRestrictedError);
  }

  const uid = auth.currentUser.uid;
  const text = rawText.trim().slice(0, 1200);
  if (!text) {
    throw new Error(t.errors.commentError);
  }

  assertWithinRateLimit({ uid, action: 'comment', duplicateCheckText: text });
  const safety = analyzeContentSafety({ text });
  if (safety.riskLevel === 'blocked') {
    throw new Error(t.safety.contentBlockedPolicyError);
  }

  const commentId = makeDocId('ccmt');
  const commentRef = doc(db, FIRESTORE_COLLECTIONS.clipComments, commentId);
  const clipRef = doc(db, FIRESTORE_COLLECTIONS.clips, clipId);
  const safeName = author.displayName.trim().slice(0, 60) || t.profile.defaultCreatorName;
  const safeHandle = sanitizeHandle(author.handle, uid);
  const safeParentId = replyTo?.parentCommentId?.trim().slice(0, 128);
  const safeReplyAuthorId = replyTo?.replyToAuthorId?.trim().slice(0, 128);
  const safeReplyHandle = replyTo?.replyToHandle
    ? sanitizeHandle(replyTo.replyToHandle, 'user')
    : undefined;

  const batch = writeBatch(db);
  batch.set(commentRef, {
    clipId,
    authorId: uid,
    authorName: safeName,
    authorHandle: safeHandle,
    ...(author.avatarUrl ? { authorAvatarUrl: author.avatarUrl } : {}),
    ...(author.avatarPreset ? { authorAvatarPreset: author.avatarPreset } : {}),
    ...(safeParentId ? { parentCommentId: safeParentId } : {}),
    ...(safeReplyAuthorId ? { replyToAuthorId: safeReplyAuthorId } : {}),
    ...(safeReplyHandle ? { replyToHandle: safeReplyHandle } : {}),
    text,
    ...(safety.riskLevel === 'caution'
      ? {
          moderationStatus: 'limited',
          ...(safety.sensitiveReason ? { sensitiveReason: safety.sensitiveReason } : {}),
        }
      : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(clipRef, { commentsCount: increment(1) });

  try {
    await batch.commit();
    recordRateLimitedAction(uid, 'comment');
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.clipComments}/${commentId}`
    );
  }

  const nowIso = new Date().toISOString();
  return {
    id: commentId,
    postId: clipId,
    authorId: uid,
    authorName: safeName,
    authorHandle: safeHandle,
    authorAvatarUrl: author.avatarUrl,
    authorAvatarPreset: author.avatarPreset,
    parentCommentId: safeParentId,
    replyToAuthorId: safeReplyAuthorId,
    replyToHandle: safeReplyHandle,
    text,
    moderationStatus: safety.riskLevel === 'caution' ? 'limited' : 'active',
    sensitiveReason: safety.riskLevel === 'caution' ? safety.sensitiveReason : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
    isEdited: false,
  };
}

export async function updateClipComment(
  commentId: string,
  rawText: string
): Promise<string> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  const text = rawText.trim().slice(0, 1200);
  if (!text) {
    throw new Error(t.errors.commentError);
  }

  const commentRef = doc(db, FIRESTORE_COLLECTIONS.clipComments, commentId);
  try {
    await updateDoc(commentRef, {
      text,
      updatedAt: serverTimestamp(),
    });
    return text;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.clipComments}/${commentId}`
    );
  }
}

export async function deleteClipComment(clipId: string, commentId: string): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  const commentRef = doc(db, FIRESTORE_COLLECTIONS.clipComments, commentId);
  const clipRef = doc(db, FIRESTORE_COLLECTIONS.clips, clipId);
  const clipSnap = await getDoc(clipRef).catch(() => null);
  const batch = writeBatch(db);
  batch.delete(commentRef);
  if (clipSnap?.exists() && Number(clipSnap.data()?.commentsCount || 0) > 0) {
    batch.update(clipRef, { commentsCount: increment(-1) });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.clipComments}/${commentId}`
    );
  }
}

export async function followOrRequestUser(
  uid: string,
  targetUserId: string
): Promise<'following' | 'requested'> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }
  if (uid === targetUserId) {
    return 'following';
  }

  const followId = `${uid}_${targetUserId}`;
  const followRef = doc(db, FIRESTORE_COLLECTIONS.follows, followId);
  const existingFollow = await getDoc(followRef).catch(() => null);
  if (existingFollow?.exists()) {
    return 'following';
  }

  const targetRef = doc(db, FIRESTORE_COLLECTIONS.users, targetUserId);
  let targetIsPrivate = false;
  try {
    const snap = await getDoc(targetRef);
    if (snap.exists()) {
      targetIsPrivate = Boolean(snap.data()?.isPrivate);
    }
  } catch {
    targetIsPrivate = true;
  }

  if (targetIsPrivate) {
    const reqId = `${uid}_${targetUserId}`;
    const reqRef = doc(db, FIRESTORE_COLLECTIONS.followRequests, reqId);
    const existingReq = await getDoc(reqRef).catch(() => null);
    if (existingReq?.exists()) {
      const existingStatus = existingReq.data()?.status;
      if (existingStatus === 'pending') {
        return 'requested';
      }
      // Previously accepted or declined: delete old record first so create rule succeeds cleanly
      await deleteDoc(reqRef).catch(() => {});
    }
    try {
      await setDoc(reqRef, {
        requesterId: uid,
        targetUserId,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return 'requested';
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `${FIRESTORE_COLLECTIONS.followRequests}/${reqId}`
      );
    }
  }

  const selfRef = doc(db, FIRESTORE_COLLECTIONS.users, uid);
  const batch = writeBatch(db);
  batch.set(followRef, {
    followerId: uid,
    targetUserId,
    createdAt: serverTimestamp(),
  });
  batch.update(targetRef, { followersCount: increment(1) });
  batch.update(selfRef, { followingCount: increment(1) });

  try {
    await batch.commit();
    return 'following';
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.follows}/${followId}`
    );
  }
}

export async function unfollowOrCancelRequest(
  uid: string,
  targetUserId: string,
  mode: 'following' | 'requested'
): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  const docId = `${uid}_${targetUserId}`;
  if (mode === 'requested') {
    try {
      await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.followRequests, docId));
      return;
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${FIRESTORE_COLLECTIONS.followRequests}/${docId}`
      );
    }
  }

  const followRef = doc(db, FIRESTORE_COLLECTIONS.follows, docId);
  const followSnap = await getDoc(followRef).catch(() => null);
  if (!followSnap?.exists()) {
    return;
  }

  const targetRef = doc(db, FIRESTORE_COLLECTIONS.users, targetUserId);
  const selfRef = doc(db, FIRESTORE_COLLECTIONS.users, uid);

  const [targetSnap, selfSnap] = await Promise.all([
    getDoc(targetRef).catch(() => null),
    getDoc(selfRef).catch(() => null),
  ]);

  const batch = writeBatch(db);
  batch.delete(followRef);
  if (targetSnap?.exists() && Number(targetSnap.data()?.followersCount || 0) > 0) {
    batch.update(targetRef, { followersCount: increment(-1) });
  }
  if (selfSnap?.exists() && Number(selfSnap.data()?.followingCount || 0) > 0) {
    batch.update(selfRef, { followingCount: increment(-1) });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.follows}/${docId}`
    );
  }
}

export async function blockFirebaseUser(
  uid: string,
  targetUserId: string,
  targetName: string,
  targetHandle: string
): Promise<BlockedUserRecord> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  const blockId = `${uid}_${targetUserId}`;
  const blockRef = doc(db, FIRESTORE_COLLECTIONS.blockedUsers, blockId);
  const safeName = targetName.trim().slice(0, 60) || 'User';
  const safeHandle = sanitizeHandle(targetHandle, targetUserId);

  try {
    await setDoc(blockRef, {
      blockerId: uid,
      blockedUserId: targetUserId,
      blockedUserName: safeName,
      blockedUserHandle: safeHandle,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.blockedUsers}/${blockId}`
    );
  }

  // Clean up any existing follow or follow request cleanly
  const outFollowRef = doc(db, FIRESTORE_COLLECTIONS.follows, `${uid}_${targetUserId}`);
  const inFollowRef = doc(db, FIRESTORE_COLLECTIONS.follows, `${targetUserId}_${uid}`);
  const outReqRef = doc(db, FIRESTORE_COLLECTIONS.followRequests, `${uid}_${targetUserId}`);

  const [outFollowSnap, inFollowSnap] = await Promise.all([
    getDoc(outFollowRef).catch(() => null),
    getDoc(inFollowRef).catch(() => null),
  ]);

  if (outFollowSnap?.exists()) {
    await unfollowOrCancelRequest(uid, targetUserId, 'following').catch(() => {});
  }
  if (inFollowSnap?.exists()) {
    await removeFollowerRelation(uid, targetUserId).catch(() => {});
  }
  await deleteDoc(outReqRef).catch(() => {});

  return {
    id: blockId,
    blockerId: uid,
    blockedUserId: targetUserId,
    blockedUserName: safeName,
    blockedUserHandle: safeHandle,
    createdAt: new Date().toISOString(),
  };
}

export async function unblockFirebaseUser(
  uid: string,
  targetUserId: string
): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  const blockId = `${uid}_${targetUserId}`;
  try {
    await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.blockedUsers, blockId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.blockedUsers}/${blockId}`
    );
  }
}

export async function deleteFirebaseVibeItem(item: VibeItem): Promise<void> {
  const t = getTranslations();
  if (!db) throw new Error(t.errors.firestoreNotInitialized);
  const col =
    item.format === 'clip'
      ? FIRESTORE_COLLECTIONS.clips
      : FIRESTORE_COLLECTIONS.posts;
  const targetRef = doc(db, col, item.id);

  try {
    await deleteDoc(targetRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${col}/${item.id}`);
  }
  if (item.format === 'post' && item.authorId && item.visibility !== 'draft') {
    const userRef = doc(db, FIRESTORE_COLLECTIONS.users, item.authorId);
    void getDoc(userRef)
      .then((userSnap) => {
        if (userSnap?.exists() && Number(userSnap.data()?.postsCount || 0) > 0) {
          return updateDoc(userRef, { postsCount: increment(-1) });
        }
        return undefined;
      })
      .catch(() => {});
  }
  if (item.pollId) {
    await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.clipPolls, item.pollId)).catch(() => {});
  }
  if (item.storagePath) {
    await deleteStorageObject(item.storagePath);
  }
  if (item.segments) {
    for (const seg of item.segments) {
      if (seg.storagePath && seg.storagePath !== item.storagePath) {
        await deleteStorageObject(seg.storagePath);
      }
    }
  }
}

function normalizeNotificationType(raw: unknown): NotificationType {
  switch (raw) {
    case 'like':
    case 'comment':
    case 'reply':
    case 'follow':
    case 'follow_request':
    case 'follow_accepted':
    case 'clip_vote':
    case 'poll':
    case 'post_action':
      return raw;
    default:
      return 'system';
  }
}

function normalizeNotificationEntityType(raw: unknown): NotificationEntityType | undefined {
  switch (raw) {
    case 'post':
    case 'clip':
    case 'profile':
    case 'poll':
    case 'moment':
    case 'settings':
    case 'system':
      return raw;
    default:
      return undefined;
  }
}

function mapNotificationDoc(id: string, d: Record<string, unknown>): ActivityEntry {
  const t = getTranslations();
  const type = normalizeNotificationType(d.type);
  const category =
    type === 'system'
      ? 'system'
      : type === 'follow' || type === 'follow_request' || type === 'follow_accepted'
      ? 'profile'
      : 'creation';

  const previewText =
    typeof d.previewText === 'string' && d.previewText.trim()
      ? d.previewText.trim()
      : undefined;

  return {
    id,
    category,
    type,
    recipientId: typeof d.recipientId === 'string' ? d.recipientId : undefined,
    actorId: typeof d.actorId === 'string' ? d.actorId : undefined,
    actorName: typeof d.actorName === 'string' ? d.actorName : undefined,
    actorHandle: typeof d.actorHandle === 'string' ? d.actorHandle : undefined,
    actorAvatarUrl:
      typeof d.actorAvatarUrl === 'string' ? d.actorAvatarUrl : undefined,
    actorAvatarPreset:
      typeof d.actorAvatarPreset === 'string'
        ? (d.actorAvatarPreset as AvatarPresetId)
        : undefined,
    entityType: normalizeNotificationEntityType(d.entityType),
    entityId: typeof d.entityId === 'string' ? d.entityId : undefined,
    previewText,
    read: Boolean(d.read),
    title: String(d.title || t.activity.notificationFallbackTitle),
    description: previewText || t.activity.typeLabels[type] || String(type),
    createdAt: timestampToIso(d.createdAt),
    updatedAt: d.updatedAt ? timestampToIso(d.updatedAt) : undefined,
  };
}

const NOTIFICATION_RETENTION_LIMIT = 20;
const NOTIF_COOLDOWN_STORAGE_KEY = 'vibely_notif_cooldown_v1';
const NOTIF_RATE_STORAGE_KEY = 'vibely_notif_rate_v1';
const SINGLE_ACTION_NOTIF_TYPES = new Set<Exclude<NotificationType, 'system'>>([
  'like',
  'clip_vote',
  'follow',
  'follow_request',
  'follow_accepted',
]);
const SINGLE_ACTION_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const COMMENT_COOLDOWN_MS = 20 * 60 * 1000;
const RECIPIENT_BURST_WINDOW_MS = 5 * 60 * 1000;
const RECIPIENT_BURST_MAX = 2;
const RECIPIENT_HOURLY_WINDOW_MS = 60 * 60 * 1000;
const RECIPIENT_HOURLY_MAX = 5;
const GLOBAL_ACTOR_WINDOW_MS = 3 * 60 * 1000;
const GLOBAL_ACTOR_MAX = 6;
const prunedNotificationUids = new Set<string>();

function readNotifCooldownMap(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(NOTIF_COOLDOWN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

interface NotifRateLog {
  globalTs: number[];
  byRecipient: Record<string, number[]>;
}

function readNotifRateLog(): NotifRateLog {
  if (typeof window === 'undefined') return { globalTs: [], byRecipient: {} };
  try {
    const raw = window.localStorage.getItem(NOTIF_RATE_STORAGE_KEY);
    if (!raw) return { globalTs: [], byRecipient: {} };
    const parsed = JSON.parse(raw) as Partial<NotifRateLog>;
    return {
      globalTs: Array.isArray(parsed.globalTs)
        ? parsed.globalTs.filter((n): n is number => typeof n === 'number')
        : [],
      byRecipient:
        parsed.byRecipient && typeof parsed.byRecipient === 'object'
          ? parsed.byRecipient
          : {},
    };
  } catch {
    return { globalTs: [], byRecipient: {} };
  }
}

function shouldThrottleSocialNotification(
  key: string,
  cooldownMs: number,
  recipientId: string
): boolean {
  const now = Date.now();
  const map = readNotifCooldownMap();
  const prev = typeof map[key] === 'number' ? map[key] : 0;
  if (prev > 0 && now - prev < cooldownMs) {
    return true;
  }

  const rateLog = readNotifRateLog();
  const recentGlobal = rateLog.globalTs.filter((ts) => now - ts < GLOBAL_ACTOR_WINDOW_MS);
  if (recentGlobal.length >= GLOBAL_ACTOR_MAX) {
    return true;
  }

  const recipientHistory = Array.isArray(rateLog.byRecipient[recipientId])
    ? rateLog.byRecipient[recipientId].filter(
        (ts): ts is number => typeof ts === 'number' && now - ts < RECIPIENT_HOURLY_WINDOW_MS
      )
    : [];
  const recipientBurstCount = recipientHistory.filter(
    (ts) => now - ts < RECIPIENT_BURST_WINDOW_MS
  ).length;
  if (
    recipientBurstCount >= RECIPIENT_BURST_MAX ||
    recipientHistory.length >= RECIPIENT_HOURLY_MAX
  ) {
    return true;
  }

  const nextEntries = Object.entries(map)
    .filter(([, ts]) => typeof ts === 'number' && now - ts < SINGLE_ACTION_COOLDOWN_MS)
    .slice(-199);
  const nextMap: Record<string, number> = Object.fromEntries(nextEntries);
  nextMap[key] = now;

  const nextByRecipient: Record<string, number[]> = {};
  for (const [uid, timestamps] of Object.entries(rateLog.byRecipient)) {
    if (!Array.isArray(timestamps)) continue;
    const pruned = timestamps.filter(
      (ts): ts is number => typeof ts === 'number' && now - ts < RECIPIENT_HOURLY_WINDOW_MS
    );
    if (pruned.length > 0) {
      nextByRecipient[uid] = pruned.slice(-RECIPIENT_HOURLY_MAX);
    }
  }
  nextByRecipient[recipientId] = [...recipientHistory, now].slice(-RECIPIENT_HOURLY_MAX);

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(NOTIF_COOLDOWN_STORAGE_KEY, JSON.stringify(nextMap));
      window.localStorage.setItem(
        NOTIF_RATE_STORAGE_KEY,
        JSON.stringify({
          globalTs: [...recentGlobal, now].slice(-GLOBAL_ACTOR_MAX),
          byRecipient: nextByRecipient,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return false;
}

async function pruneExcessNotifications(uid: string): Promise<void> {
  if (!db || !isAccountVerified(auth?.currentUser) || prunedNotificationUids.has(uid)) {
    return;
  }
  prunedNotificationUids.add(uid);
  try {
    const snap = await getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.notifications),
        where('recipientId', '==', uid),
        limit(60)
      )
    );
    if (snap.size <= NOTIFICATION_RETENTION_LIMIT) return;
    const sortedDocs = [...snap.docs].sort((a, b) => {
      const ta = new Date(timestampToIso(a.data().createdAt)).getTime();
      const tb = new Date(timestampToIso(b.data().createdAt)).getTime();
      return tb - ta;
    });
    const toDelete = sortedDocs.slice(NOTIFICATION_RETENTION_LIMIT);
    if (toDelete.length === 0) return;
    const batch = writeBatch(db);
    toDelete.forEach((docSnap) => batch.delete(docSnap.ref));
    await batch.commit();
  } catch {
    // Non-fatal cleanup
  }
}

export async function listFirebaseNotifications(uid: string): Promise<ActivityEntry[]> {
  if (!db || !isAccountVerified(auth?.currentUser)) return [];
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.notifications),
      where('recipientId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(NOTIFICATION_RETENTION_LIMIT)
    );
    const snap = await getDocs(q);
    if (snap.size >= NOTIFICATION_RETENTION_LIMIT) {
      void pruneExcessNotifications(uid);
    }
    return snap.docs.map((docSnap) =>
      mapNotificationDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
    );
  } catch (error) {
    if (isIndexPreconditionError(error)) {
      const fallbackSnap = await getDocs(
        query(
          collection(db, FIRESTORE_COLLECTIONS.notifications),
          where('recipientId', '==', uid),
          limit(NOTIFICATION_RETENTION_LIMIT)
        )
      );
      if (fallbackSnap.size >= NOTIFICATION_RETENTION_LIMIT) {
        void pruneExcessNotifications(uid);
      }
      return fallbackSnap.docs
        .map((docSnap) =>
          mapNotificationDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
        )
        .sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
    }
    handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.notifications);
  }
}

export function subscribeFirebaseNotifications(
  uid: string,
  onData: (entries: ActivityEntry[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!db || !isAccountVerified(auth?.currentUser)) {
    return () => {};
  }
  const firestore = db;
  let activeUnsub: Unsubscribe = () => {};
  let disposed = false;

  const primaryQuery = query(
    collection(firestore, FIRESTORE_COLLECTIONS.notifications),
    where('recipientId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(NOTIFICATION_RETENTION_LIMIT)
  );

  const attachFallback = () => {
    if (disposed) return;
    const fallbackQuery = query(
      collection(firestore, FIRESTORE_COLLECTIONS.notifications),
      where('recipientId', '==', uid),
      limit(NOTIFICATION_RETENTION_LIMIT)
    );
    activeUnsub = onSnapshot(
      fallbackQuery,
      (snap) => {
        if (snap.size >= NOTIFICATION_RETENTION_LIMIT) {
          void pruneExcessNotifications(uid);
        }
        const sorted = snap.docs
          .map((docSnap) =>
            mapNotificationDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
          )
          .sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        onData(sorted);
      },
      (error) => {
        onError?.(error);
      }
    );
  };

  activeUnsub = onSnapshot(
    primaryQuery,
    (snap) => {
      if (snap.size >= NOTIFICATION_RETENTION_LIMIT) {
        void pruneExcessNotifications(uid);
      }
      onData(
        snap.docs.map((docSnap) =>
          mapNotificationDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
        )
      );
    },
    (error) => {
      if (isIndexPreconditionError(error)) {
        attachFallback();
        return;
      }
      onError?.(error);
    }
  );

  return () => {
    disposed = true;
    activeUnsub();
  };
}

export async function createSocialNotification(params: {
  recipientId: string;
  actor: UserProfile;
  type: Exclude<NotificationType, 'system'>;
  title: string;
  entityType?: NotificationEntityType;
  entityId?: string;
  previewText?: string;
}): Promise<void> {
  const currentUser = auth?.currentUser;
  if (!db || !currentUser || !isAccountVerified(currentUser)) return;
  if (!params.recipientId || params.recipientId === params.actor.uid) return;

  const isSingleAction = SINGLE_ACTION_NOTIF_TYPES.has(params.type);
  const cooldownMs = isSingleAction ? SINGLE_ACTION_COOLDOWN_MS : COMMENT_COOLDOWN_MS;
  const cooldownKey = `${currentUser.uid}:${params.recipientId}:${params.type}:${params.entityId || 'none'}`;
  if (shouldThrottleSocialNotification(cooldownKey, cooldownMs, params.recipientId)) {
    return;
  }

  const safeEntity = (params.entityId || params.recipientId)
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 56);
  const id =
    isSingleAction && safeEntity
      ? `n_${params.type}_${safeEntity}_${currentUser.uid}`.slice(0, 120)
      : makeDocId('notif');
  const notifRef = doc(db, FIRESTORE_COLLECTIONS.notifications, id);
  const safeActorName = params.actor.displayName.trim().slice(0, 60);
  const safeActorHandle = sanitizeHandle(params.actor.handle, params.actor.uid);
  const safeTitle = params.title.trim().slice(0, 160) || 'Vibely';
  const safePreview = params.previewText?.trim().slice(0, 240);

  try {
    await setDoc(notifRef, {
      recipientId: params.recipientId,
      actorId: currentUser.uid,
      ...(safeActorName ? { actorName: safeActorName } : {}),
      actorHandle: safeActorHandle,
      ...(params.actor.avatarUrl ? { actorAvatarUrl: params.actor.avatarUrl } : {}),
      ...(params.actor.avatarPreset ? { actorAvatarPreset: params.actor.avatarPreset } : {}),
      type: params.type,
      ...(params.entityType ? { entityType: params.entityType } : {}),
      ...(params.entityId ? { entityId: params.entityId } : {}),
      ...(safePreview ? { previewText: safePreview } : {}),
      title: safeTitle,
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Trigger real background Web Push (non-blocking)
    const pushCategory: PushCategoryKey =
      params.type === 'follow_request'
        ? 'friend_request'
        : params.type === 'follow' || params.type === 'follow_accepted'
        ? 'follow'
        : params.type === 'clip_vote'
        ? 'clipVotes'
        : params.type === 'like' || params.type === 'comment' || params.type === 'reply'
        ? params.type
        : 'system';

    const deepLinkUrl =
      (params.type === 'comment' || params.type === 'reply') && params.entityId
        ? `/home?post=${encodeURIComponent(params.entityId)}&openComments=1`
        : params.type === 'like' && params.entityId
        ? params.entityType === 'clip'
          ? `/clips?id=${encodeURIComponent(params.entityId)}`
          : `/home?post=${encodeURIComponent(params.entityId)}`
        : params.type === 'clip_vote' && params.entityId
        ? `/clips?id=${encodeURIComponent(params.entityId)}`
        : params.type === 'follow' ||
          params.type === 'follow_request' ||
          params.type === 'follow_accepted'
        ? `/profile?uid=${encodeURIComponent(currentUser.uid)}`
        : '/activity?tab=notifications';

    const pushIcon =
      params.actor.avatarUrl &&
      (params.actor.avatarUrl.startsWith('https://') ||
        params.actor.avatarUrl.startsWith('/'))
        ? params.actor.avatarUrl
        : '/pwa-192x192.png';

    void dispatchPushEvent({
      recipientId: params.recipientId,
      category: pushCategory,
      title: safeActorName ? `${safeActorName} · Vibely` : 'Vibely',
      body: safePreview ? `${safeTitle}: ${safePreview}` : safeTitle,
      url: deepLinkUrl,
      icon: pushIcon,
      entityId: params.entityId,
      notificationId: id,
    });
  } catch {
    // Non-fatal if deduplicated, recipient blocked actor, or user was deleted
  }
}

export async function recordFirebaseNotification(params: {
  uid: string;
  title: string;
  type?: 'post_action' | 'system';
  entityType?: NotificationEntityType;
  entityId?: string;
  previewText?: string;
  actor?: UserProfile | null;
}): Promise<ActivityEntry> {
  const t = getTranslations();
  if (!db) throw new Error(t.errors.firestoreNotInitialized);
  const id = makeDocId('notif');
  const notifRef = doc(db, FIRESTORE_COLLECTIONS.notifications, id);
  const safeTitle = params.title.trim().slice(0, 160) || t.activity.notificationFallbackTitle;
  const notifType = params.type ?? 'system';
  const safePreview = params.previewText?.trim().slice(0, 240);
  const safeActorName = params.actor?.displayName?.trim().slice(0, 60);
  const safeActorHandle = params.actor
    ? sanitizeHandle(params.actor.handle, params.uid)
    : undefined;

  try {
    await setDoc(notifRef, {
      recipientId: params.uid,
      actorId: params.uid,
      ...(safeActorName ? { actorName: safeActorName } : {}),
      ...(safeActorHandle ? { actorHandle: safeActorHandle } : {}),
      ...(params.actor?.avatarUrl ? { actorAvatarUrl: params.actor.avatarUrl } : {}),
      ...(params.actor?.avatarPreset
        ? { actorAvatarPreset: params.actor.avatarPreset }
        : {}),
      type: notifType,
      ...(params.entityType ? { entityType: params.entityType } : {}),
      ...(params.entityId ? { entityId: params.entityId } : {}),
      ...(safePreview ? { previewText: safePreview } : {}),
      title: safeTitle,
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.notifications}/${id}`
    );
  }

  return {
    id,
    category: notifType === 'post_action' ? 'creation' : 'system',
    type: notifType,
    recipientId: params.uid,
    actorId: params.uid,
    actorName: safeActorName,
    actorHandle: safeActorHandle,
    actorAvatarUrl: params.actor?.avatarUrl,
    actorAvatarPreset: params.actor?.avatarPreset,
    entityType: params.entityType,
    entityId: params.entityId,
    previewText: safePreview,
    read: false,
    title: safeTitle,
    description: safePreview || t.activity.notificationSavedDesc,
    createdAt: new Date().toISOString(),
  };
}

export async function markFirebaseNotificationRead(notificationId: string): Promise<void> {
  if (!db || !isAccountVerified(auth?.currentUser)) return;
  try {
    await updateDoc(doc(db, FIRESTORE_COLLECTIONS.notifications, notificationId), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.notifications}/${notificationId}`
    );
  }
}

export async function markFirebaseNotificationUnread(notificationId: string): Promise<void> {
  if (!db || !isAccountVerified(auth?.currentUser)) return;
  try {
    await updateDoc(doc(db, FIRESTORE_COLLECTIONS.notifications, notificationId), {
      read: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.notifications}/${notificationId}`
    );
  }
}

export async function deleteFirebaseNotification(notificationId: string): Promise<void> {
  if (!db || !isAccountVerified(auth?.currentUser)) return;
  try {
    await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.notifications, notificationId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.notifications}/${notificationId}`
    );
  }
}

export async function markAllFirebaseNotificationsRead(
  notificationIds: string[]
): Promise<void> {
  if (!db || !isAccountVerified(auth?.currentUser) || notificationIds.length === 0) return;
  const firestore = db;
  try {
    for (let i = 0; i < notificationIds.length; i += 100) {
      const chunk = notificationIds.slice(i, i + 100);
      const batch = writeBatch(firestore);
      chunk.forEach((id) => {
        batch.update(doc(firestore, FIRESTORE_COLLECTIONS.notifications, id), {
          read: true,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, FIRESTORE_COLLECTIONS.notifications);
  }
}

export async function clearFirebaseNotifications(uid: string): Promise<void> {
  if (!db || !isAccountVerified(auth?.currentUser)) return;
  try {
    const snap = await getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.notifications),
        where('recipientId', '==', uid),
        limit(200)
      )
    );
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, FIRESTORE_COLLECTIONS.notifications);
  }
}

export async function removeFollowerRelation(
  ownerUid: string,
  followerUid: string
): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  const followId = `${followerUid}_${ownerUid}`;
  const followRef = doc(db, FIRESTORE_COLLECTIONS.follows, followId);
  const followSnap = await getDoc(followRef).catch(() => null);
  if (!followSnap?.exists()) {
    return;
  }

  const ownerRef = doc(db, FIRESTORE_COLLECTIONS.users, ownerUid);
  const followerRef = doc(db, FIRESTORE_COLLECTIONS.users, followerUid);

  const [ownerSnap, followerSnap] = await Promise.all([
    getDoc(ownerRef).catch(() => null),
    getDoc(followerRef).catch(() => null),
  ]);

  const batch = writeBatch(db);
  batch.delete(followRef);
  if (ownerSnap?.exists() && Number(ownerSnap.data()?.followersCount || 0) > 0) {
    batch.update(ownerRef, { followersCount: increment(-1) });
  }
  if (followerSnap?.exists() && Number(followerSnap.data()?.followingCount || 0) > 0) {
    batch.update(followerRef, { followingCount: increment(-1) });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.follows}/${followId}`
    );
  }
}

export async function getProfileByUidOrHandle(params: {
  uid?: string;
  handle?: string;
}): Promise<{ profile: UserProfile | null; blockedByTarget: boolean }> {
  if (!db) return { profile: null, blockedByTarget: false };

  let targetUid = params.uid?.trim() || '';
  if (!targetUid && params.handle) {
    const cleanHandle = normalizeHandle(params.handle);
    if (!isValidHandleFormat(cleanHandle)) {
      return { profile: null, blockedByTarget: false };
    }
    try {
      const claimSnap = await getDoc(
        doc(db, FIRESTORE_COLLECTIONS.usernames, cleanHandle)
      );
      if (!claimSnap.exists()) {
        return { profile: null, blockedByTarget: false };
      }
      targetUid = String(claimSnap.data()?.uid || '');
    } catch {
      return { profile: null, blockedByTarget: false };
    }
  }

  if (!targetUid) {
    return { profile: null, blockedByTarget: false };
  }

  try {
    const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.users, targetUid));
    if (!snap.exists()) {
      return { profile: null, blockedByTarget: false };
    }
    return {
      profile: mapDocToUserProfile(targetUid, snap.data() as Record<string, unknown>),
      blockedByTarget: false,
    };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'permission-denied') {
      return { profile: null, blockedByTarget: true };
    }
    return { profile: null, blockedByTarget: false };
  }
}

function normalizeSearchToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[łŁ]/g, 'l')
    .toLowerCase()
    .trim();
}

export async function searchCreators(
  queryText: string,
  viewerUid: string,
  hiddenIds: Set<string>
): Promise<UserProfile[]> {
  if (!db) return [];
  const rawQuery = queryText.trim();
  const normalizedQuery = normalizeSearchToken(rawQuery.replace(/^@+/, ''));
  const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const scoredResults = new Map<string, { profile: UserProfile; score: number }>();

  const scoreCreatorMatch = (mapped: UserProfile): number => {
    if (mapped.discoverable === false) return -1;
    if (queryTokens.length === 0) {
      return 10 + Math.min(50, mapped.followersCount ?? 0);
    }

    const normName = normalizeSearchToken(mapped.displayName || '');
    const normHandle = normalizeSearchToken(mapped.handle || '');
    const normMood = normalizeSearchToken(mapped.preferredMood || '');
    const normBio = !mapped.isPrivate ? normalizeSearchToken(mapped.bio || '') : '';

    // Every typed word must match displayName, handle, mood, or public bio
    const combined = `${normName} ${normHandle} ${normMood} ${normBio}`.trim();
    const allTokensMatch = queryTokens.every((token) => combined.includes(token));
    if (!allTokensMatch) return -1;

    let score = 0;
    if (normName === normalizedQuery) score += 160;
    else if (normName.startsWith(normalizedQuery)) score += 120;
    else if (normName.split(/\s+/).some((word) => word.startsWith(normalizedQuery))) score += 95;
    else if (normName.includes(normalizedQuery)) score += 75;
    else if (queryTokens.every((token) => normName.includes(token))) score += 65;

    if (normHandle === normalizedQuery) score += 110;
    else if (normHandle.startsWith(normalizedQuery)) score += 60;
    else if (normHandle.includes(normalizedQuery)) score += 40;

    if (score === 0) {
      score = 20;
    }

    return score + Math.min(25, (mapped.followersCount ?? 0) * 0.2);
  };

  try {
    const collectProfile = (docSnap: { id: string; data: () => Record<string, unknown> }) => {
      if (docSnap.id === viewerUid || hiddenIds.has(docSnap.id)) return;
      if (scoredResults.has(docSnap.id)) return;
      const mapped = mapDocToUserProfile(docSnap.id, docSnap.data());
      primeUserProfileCache(mapped);
      const score = scoreCreatorMatch(mapped);
      if (score >= 0) {
        scoredResults.set(mapped.uid, { profile: mapped, score });
      }
    };

    if (normalizedQuery && isValidHandleFormat(normalizedQuery)) {
      const claimSnap = await getDoc(
        doc(db, FIRESTORE_COLLECTIONS.usernames, normalizedQuery)
      ).catch(() => null);
      const exactUid = claimSnap?.exists() ? String(claimSnap.data()?.uid || '') : '';
      if (exactUid && exactUid !== viewerUid && !hiddenIds.has(exactUid)) {
        const exactProfile = await getUserPublicProfile(exactUid).catch(() => null);
        if (exactProfile && exactProfile.discoverable !== false) {
          scoredResults.set(exactProfile.uid, {
            profile: exactProfile,
            score: scoreCreatorMatch(exactProfile),
          });
        }
      }
    }

    if (rawQuery.length === 0) {
      let topSnap;
      try {
        topSnap = await getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.users),
            where('ageConfirmed', '==', true),
            orderBy('followersCount', 'desc'),
            limit(24)
          )
        );
      } catch (err) {
        if (!isIndexPreconditionError(err)) throw err;
        topSnap = await getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.users),
            where('ageConfirmed', '==', true),
            limit(40)
          )
        );
      }
      topSnap.forEach((docSnap) =>
        collectProfile({ id: docSnap.id, data: () => docSnap.data() as Record<string, unknown> })
      );
    } else {
      const handlePrefix = rawQuery.replace(/^@+/, '').toLowerCase();
      const rawPrefix = rawQuery.replace(/^@+/, '');
      const capitalizedPrefix =
        rawPrefix.length > 0
          ? rawPrefix.charAt(0).toUpperCase() + rawPrefix.slice(1)
          : rawPrefix;

      const prefixPromises = [
        getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.users),
            where('ageConfirmed', '==', true),
            where('handle', '>=', handlePrefix),
            where('handle', '<=', `${handlePrefix}\uf8ff`),
            orderBy('handle'),
            limit(20)
          )
        ).catch((err) => {
          if (isIndexPreconditionError(err)) return null;
          throw err;
        }),
        getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.users),
            where('ageConfirmed', '==', true),
            where('displayName', '>=', rawPrefix),
            where('displayName', '<=', `${rawPrefix}\uf8ff`),
            orderBy('displayName'),
            limit(20)
          )
        ).catch((err) => {
          if (isIndexPreconditionError(err)) return null;
          throw err;
        }),
      ];

      if (capitalizedPrefix && capitalizedPrefix !== rawPrefix) {
        prefixPromises.push(
          getDocs(
            query(
              collection(db, FIRESTORE_COLLECTIONS.users),
              where('ageConfirmed', '==', true),
              where('displayName', '>=', capitalizedPrefix),
              where('displayName', '<=', `${capitalizedPrefix}\uf8ff`),
              orderBy('displayName'),
              limit(16)
            )
          ).catch((err) => {
            if (isIndexPreconditionError(err)) return null;
            throw err;
          })
        );
      }

      const snaps = await Promise.all(prefixPromises);
      let anyIndexSucceeded = false;
      for (const snap of snaps) {
        if (!snap) continue;
        anyIndexSucceeded = true;
        snap.forEach((docSnap) =>
          collectProfile({ id: docSnap.id, data: () => docSnap.data() as Record<string, unknown> })
        );
      }

      if (!anyIndexSucceeded || scoredResults.size < 6) {
        const fallbackSnap = await getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.users),
            where('ageConfirmed', '==', true),
            limit(60)
          )
        );
        fallbackSnap.forEach((docSnap) =>
          collectProfile({ id: docSnap.id, data: () => docSnap.data() as Record<string, unknown> })
        );
      }
    }

    return Array.from(scoredResults.values())
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.profile.displayName.localeCompare(b.profile.displayName);
      })
      .map((entry) => entry.profile)
      .slice(0, 24);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.users);
  }
}

export async function loadProfileItems(params: {
  targetUid: string;
  viewerUid: string;
  isOwner: boolean;
  isFollowing: boolean;
  isPrivate: boolean;
  savedSet: Set<string>;
  savedClipsSet?: Set<string>;
  likedSet: Set<string>;
  clipVotedSet?: Set<string>;
}): Promise<{ posts: VibeItem[]; clips: VibeItem[] }> {
  if (!db) return { posts: [], clips: [] };
  if (!params.isOwner && params.isPrivate && !params.isFollowing) {
    return { posts: [], clips: [] };
  }

  const postsMap = new Map<string, VibeItem>();
  const clipsMap = new Map<string, VibeItem>();

  const mapClipDoc = (docSnap: QueryDocumentSnapshot<DocumentData>): VibeItem =>
    mapClipDocToVibeItem(
      docSnap.id,
      docSnap.data() as Record<string, unknown>,
      params.clipVotedSet,
      params.savedClipsSet
    );

  if (params.isOwner) {
    try {
      const postsSnap = await getDocs(
        query(
          collection(db, FIRESTORE_COLLECTIONS.posts),
          where('authorId', '==', params.targetUid),
          limit(100)
        )
      );
      postsSnap.forEach((docSnap) => {
        postsMap.set(
          docSnap.id,
          mapPostDocToVibeItem(
            docSnap.id,
            docSnap.data() as Record<string, unknown>,
            params.savedSet,
            params.likedSet
          )
        );
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.posts);
    }
    try {
      const clipsSnap = await getDocs(
        query(
          collection(db, FIRESTORE_COLLECTIONS.clips),
          where('authorId', '==', params.targetUid),
          limit(80)
        )
      );
      clipsSnap.forEach((docSnap) => {
        clipsMap.set(docSnap.id, mapClipDoc(docSnap));
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.clips);
    }
  } else {
    try {
      const queries: Promise<void>[] = [
        getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.posts),
            where('authorId', '==', params.targetUid),
            where('visibility', '==', 'space'),
            limit(100)
          )
        ).then((snap) => {
          snap.forEach((docSnap) => {
            postsMap.set(
              docSnap.id,
              mapPostDocToVibeItem(
                docSnap.id,
                docSnap.data() as Record<string, unknown>,
                params.savedSet,
                params.likedSet
              )
            );
          });
        }),
        getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.clips),
            where('authorId', '==', params.targetUid),
            where('visibility', '==', 'space'),
            limit(60)
          )
        )
          .then((snap) => {
            snap.forEach((docSnap) => {
              clipsMap.set(docSnap.id, mapClipDoc(docSnap));
            });
          })
          .catch((error) => {
            handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.clips);
          }),
      ];

      if (params.isFollowing) {
        queries.push(
          getDocs(
            query(
              collection(db, FIRESTORE_COLLECTIONS.posts),
              where('authorId', '==', params.targetUid),
              where('visibility', '==', 'followers'),
              where('audienceUids', 'array-contains', params.viewerUid),
              limit(80)
            )
          )
            .then((snap) => {
              snap.forEach((docSnap) => {
                postsMap.set(
                  docSnap.id,
                  mapPostDocToVibeItem(
                    docSnap.id,
                    docSnap.data() as Record<string, unknown>,
                    params.savedSet,
                    params.likedSet
                  )
                );
              });
            })
            .catch(() => {})
        );
        queries.push(
          getDocs(
            query(
              collection(db, FIRESTORE_COLLECTIONS.clips),
              where('authorId', '==', params.targetUid),
              where('visibility', '==', 'followers'),
              where('audienceUids', 'array-contains', params.viewerUid),
              limit(60)
            )
          )
            .then((snap) => {
              snap.forEach((docSnap) => {
                clipsMap.set(docSnap.id, mapClipDoc(docSnap));
              });
            })
            .catch(() => {})
        );
      }

      await Promise.all(queries);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.trim().startsWith('{') &&
        error.message.includes('"operationType"')
      ) {
        throw error;
      }
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.posts);
    }
  }

  return {
    posts: [...postsMap.values()]
      .filter((item) => params.isOwner || item.moderationStatus !== 'hidden')
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    clips: [...clipsMap.values()]
      .filter((item) => params.isOwner || item.moderationStatus !== 'hidden')
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
  };
}

export async function listIncomingFollowRequests(
  uid: string
): Promise<FollowRequestItem[]> {
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.followRequests),
        where('targetUserId', '==', uid),
        where('status', '==', 'pending'),
        limit(40)
      )
    );
    const items = await Promise.all(
      snap.docs.map(async (docSnap) => {
        const d = docSnap.data();
        const requesterId = String(d.requesterId || '');
        const requesterProfile = requesterId
          ? await getUserPublicProfile(requesterId).catch(() => null)
          : null;
        return {
          id: docSnap.id,
          requesterId,
          targetUserId: uid,
          status: 'pending' as const,
          createdAt: timestampToIso(d.createdAt),
          requesterProfile,
        };
      })
    );
    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch {
    return [];
  }
}

export async function respondToFollowRequest(
  uid: string,
  requesterId: string,
  action: 'accept' | 'decline'
): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  const reqId = `${requesterId}_${uid}`;
  const followId = `${requesterId}_${uid}`;
  const reqRef = doc(db, FIRESTORE_COLLECTIONS.followRequests, reqId);
  const followRef = doc(db, FIRESTORE_COLLECTIONS.follows, followId);
  const selfRef = doc(db, FIRESTORE_COLLECTIONS.users, uid);
  const requesterRef = doc(db, FIRESTORE_COLLECTIONS.users, requesterId);

  const [reqSnap, followSnap, requesterSnap] = await Promise.all([
    getDoc(reqRef).catch(() => null),
    action === 'accept' ? getDoc(followRef).catch(() => null) : Promise.resolve(null),
    action === 'accept' ? getDoc(requesterRef).catch(() => null) : Promise.resolve(null),
  ]);

  if (!reqSnap?.exists()) {
    return;
  }
  const currentStatus = reqSnap.data()?.status;
  if (currentStatus !== 'pending') {
    return;
  }

  const batch = writeBatch(db);
  batch.update(reqRef, {
    status: action === 'accept' ? 'accepted' : 'declined',
    updatedAt: serverTimestamp(),
  });

  if (action === 'accept' && !followSnap?.exists()) {
    batch.set(followRef, {
      followerId: requesterId,
      targetUserId: uid,
      createdAt: serverTimestamp(),
    });
    batch.update(selfRef, {
      followersCount: increment(1),
    });
    if (requesterSnap?.exists()) {
      batch.update(requesterRef, {
        followingCount: increment(1),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    // Fallback: if batch failed due to counter drift / race on user doc, still accept follow + mark request
    if (action === 'accept' && !followSnap?.exists()) {
      const minimalBatch = writeBatch(db);
      minimalBatch.update(reqRef, {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });
      minimalBatch.set(followRef, {
        followerId: requesterId,
        targetUserId: uid,
        createdAt: serverTimestamp(),
      });
      try {
        await minimalBatch.commit();
        return;
      } catch (fallbackErr) {
        handleFirestoreError(
          fallbackErr,
          OperationType.UPDATE,
          `${FIRESTORE_COLLECTIONS.followRequests}/${reqId}`
        );
      }
    }
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.followRequests}/${reqId}`
    );
  }

  if (action === 'accept') {
    try {
      const [followersPosts, followersClips] = await Promise.all([
        getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.posts),
            where('authorId', '==', uid),
            where('visibility', '==', 'followers'),
            limit(100)
          )
        ),
        getDocs(
          query(
            collection(db, FIRESTORE_COLLECTIONS.clips),
            where('authorId', '==', uid),
            where('visibility', '==', 'followers'),
            limit(100)
          )
        ),
      ]);
      if (!followersPosts.empty || !followersClips.empty) {
        const postBatch = writeBatch(db);
        [...followersPosts.docs, ...followersClips.docs].forEach((docSnap) => {
          const existingAudience = Array.isArray(docSnap.data().audienceUids)
            ? docSnap.data().audienceUids
            : [];
          if (existingAudience.length < 500 && !existingAudience.includes(requesterId)) {
            postBatch.update(docSnap.ref, {
              audienceUids: arrayUnion(requesterId),
              updatedAt: serverTimestamp(),
            });
          }
        });
        await postBatch.commit();
      }
    } catch {
      // Non-fatal audience sync
    }
  }
}

export async function listOwnerConnections(uid: string): Promise<{
  followers: UserProfile[];
  following: UserProfile[];
}> {
  if (!db) return { followers: [], following: [] };
  try {
    const [followersSnap, followingSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, FIRESTORE_COLLECTIONS.follows),
          where('targetUserId', '==', uid),
          limit(120)
        )
      ),
      getDocs(
        query(
          collection(db, FIRESTORE_COLLECTIONS.follows),
          where('followerId', '==', uid),
          limit(120)
        )
      ),
    ]);

    const followerIds = followersSnap.docs
      .map((d) => String(d.data().followerId || ''))
      .filter(Boolean);
    const followingIds = followingSnap.docs
      .map((d) => String(d.data().targetUserId || ''))
      .filter(Boolean);

    const profileMap = await getUserPublicProfilesBatch([
      ...followerIds,
      ...followingIds,
    ]);

    return {
      followers: followerIds
        .map((id) => profileMap.get(id) ?? null)
        .filter((p): p is UserProfile => Boolean(p)),
      following: followingIds
        .map((id) => profileMap.get(id) ?? null)
        .filter((p): p is UserProfile => Boolean(p)),
    };
  } catch {
    return { followers: [], following: [] };
  }
}

export async function listProfileConnections(params: {
  targetProfile: UserProfile;
  viewerUid: string;
  isFollowing: boolean;
  hiddenAuthorIds?: Set<string>;
}): Promise<{
  followers: UserProfile[];
  following: UserProfile[];
  restricted: boolean;
}> {
  if (!db) return { followers: [], following: [], restricted: false };

  const targetUid = params.targetProfile.uid;
  const isOwner = targetUid === params.viewerUid;
  if (!isOwner && params.hiddenAuthorIds?.has(targetUid)) {
    return { followers: [], following: [], restricted: true };
  }
  if (!isOwner && params.targetProfile.isPrivate && !params.isFollowing) {
    return { followers: [], following: [], restricted: true };
  }

  const [followersSnap, followingSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.follows),
        where('targetUserId', '==', targetUid),
        limit(120)
      )
    ),
    getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.follows),
        where('followerId', '==', targetUid),
        limit(120)
      )
    ),
  ]);

  const followerIds = Array.from(
    new Set(
      followersSnap.docs
        .map((d) => String(d.data().followerId || ''))
        .filter((id) => Boolean(id) && (isOwner || !params.hiddenAuthorIds?.has(id)))
    )
  );
  const followingIds = Array.from(
    new Set(
      followingSnap.docs
        .map((d) => String(d.data().targetUserId || ''))
        .filter((id) => Boolean(id) && (isOwner || !params.hiddenAuthorIds?.has(id)))
    )
  );

  const profileMap = await getUserPublicProfilesBatch([
    ...followerIds,
    ...followingIds,
  ]);

  return {
    followers: followerIds
      .map((id) => profileMap.get(id) ?? null)
      .filter((p): p is UserProfile => Boolean(p)),
    following: followingIds
      .map((id) => profileMap.get(id) ?? null)
      .filter((p): p is UserProfile => Boolean(p)),
    restricted: false,
  };
}

function parseCoverVariant(raw: unknown): CollectionCoverVariant {
  switch (raw) {
    case 'mint-tide':
    case 'cosmic-indigo':
    case 'sunset-lavender':
    case 'midnight-slate':
      return raw;
    default:
      return 'aurora-violet';
  }
}

function mapDocToUserCollection(
  id: string,
  d: Record<string, unknown>,
  fallbackOwnerId: string
): UserCollection {
  const postIds = Array.isArray(d.postIds)
    ? d.postIds.filter((pid): pid is string => typeof pid === 'string' && pid.length > 0)
    : [];
  const itemsCount =
    typeof d.itemsCount === 'number' ? d.itemsCount : postIds.length;
  return {
    id,
    ownerId: String(d.ownerId || fallbackOwnerId),
    name: String(d.name || ''),
    description: String(d.description || ''),
    visibility: (d.visibility === 'space' ? 'space' : 'private') as 'private' | 'space',
    coverVariant: parseCoverVariant(d.coverVariant),
    coverUrl: typeof d.coverUrl === 'string' ? d.coverUrl : undefined,
    postIds,
    itemsCount,
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
}

export async function listUserCollections(uid: string): Promise<UserCollection[]> {
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.collections),
        where('ownerId', '==', uid),
        limit(100)
      )
    );
    return snap.docs
      .map((docSnap) =>
        mapDocToUserCollection(docSnap.id, docSnap.data() as Record<string, unknown>, uid)
      )
      .sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.collections);
  }
}

export async function listPublicCollections(
  hiddenAuthorIds: Set<string>,
  ownerUid?: string
): Promise<UserCollection[]> {
  if (!db) return [];
  try {
    const constraints: QueryConstraint[] = [where('visibility', '==', 'space')];
    if (ownerUid) {
      constraints.push(where('ownerId', '==', ownerUid));
    }
    constraints.push(limit(80));

    const snap = await getDocs(
      query(collection(db, FIRESTORE_COLLECTIONS.collections), ...constraints)
    );

    const rawCollections = snap.docs
      .map((docSnap) =>
        mapDocToUserCollection(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
          String(docSnap.data().ownerId || '')
        )
      )
      .filter((c) => !hiddenAuthorIds.has(c.ownerId));

    const ownerIds = Array.from(new Set(rawCollections.map((c) => c.ownerId).filter(Boolean)));
    const ownerMap = new Map<string, UserProfile | null>();
    await Promise.all(
      ownerIds.map(async (id) => {
        const prof = await getUserPublicProfile(id).catch(() => null);
        ownerMap.set(id, prof);
      })
    );

    return rawCollections
      .filter((col) => {
        const owner = ownerMap.get(col.ownerId);
        // Hide public collections belonging to private accounts unless explicitly scoped to profile owner
        if (owner && owner.isPrivate && !ownerUid) return false;
        return true;
      })
      .map((col) => {
        const owner = ownerMap.get(col.ownerId);
        return {
          ...col,
          ownerName: owner?.displayName,
          ownerHandle: owner?.handle,
          ownerAvatarUrl: owner?.avatarUrl,
          ownerAvatarPreset: owner?.avatarPreset,
        };
      })
      .sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
  } catch {
    return [];
  }
}

export async function listCollectionPosts(params: {
  collection: UserCollection;
  viewerUid: string;
  savedSet: Set<string>;
  likedSet: Set<string>;
  hiddenAuthorIds: Set<string>;
}): Promise<VibeItem[]> {
  if (!db) return [];
  const { collection: col, viewerUid, savedSet, likedSet, hiddenAuthorIds } = params;

  const targetIds = new Set<string>(col.postIds);
  if (viewerUid === col.ownerId && targetIds.size === 0) {
    try {
      const savedSnap = await getDocs(
        query(
          collection(db, FIRESTORE_COLLECTIONS.savedPosts),
          where('userId', '==', viewerUid),
          where('collectionId', '==', col.id)
        )
      );
      savedSnap.forEach((docSnap) => {
        const pid = docSnap.data().postId;
        if (typeof pid === 'string' && pid) targetIds.add(pid);
      });
    } catch {
      // Ignore fallback query issues
    }
  }

  if (targetIds.size === 0) return [];

  const fetched = await Promise.all(
    Array.from(targetIds)
      .slice(0, 200)
      .map((postId) =>
        getPostByIdSecure(postId, viewerUid, savedSet, likedSet, hiddenAuthorIds)
      )
  );

  return fetched
    .filter((p): p is VibeItem => Boolean(p))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function createUserCollection(
  uid: string,
  input: {
    name: string;
    description: string;
    visibility: 'private' | 'space';
    coverVariant?: CollectionCoverVariant;
    coverFile?: File | null;
  }
): Promise<UserCollection> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }
  const safeName = input.name.trim().slice(0, 100);
  if (!safeName) {
    throw new Error(t.profile.collectionValidationName);
  }
  const safeDesc = input.description.trim().slice(0, 600);
  const coverVariant = input.coverVariant ?? 'aurora-violet';

  let coverUrl: string | undefined;
  if (input.coverFile) {
    coverUrl = await compressImageToDataUrl(input.coverFile, {
      maxDimension: 1080,
      maxDataUrlLength: 420_000,
      initialQuality: 0.84,
    });
  }

  const id = makeDocId('col');
  const ref = doc(db, FIRESTORE_COLLECTIONS.collections, id);

  try {
    await setDoc(ref, {
      ownerId: uid,
      name: safeName,
      ...(safeDesc ? { description: safeDesc } : {}),
      visibility: input.visibility,
      coverVariant,
      ...(coverUrl ? { coverUrl } : {}),
      postIds: [],
      itemsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.collections}/${id}`
    );
  }

  const nowIso = new Date().toISOString();
  return {
    id,
    ownerId: uid,
    name: safeName,
    description: safeDesc,
    visibility: input.visibility,
    coverVariant,
    coverUrl,
    postIds: [],
    itemsCount: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function updateUserCollection(
  collectionId: string,
  input: {
    name: string;
    description: string;
    visibility: 'private' | 'space';
    coverVariant?: CollectionCoverVariant;
    coverFile?: File | null;
    removeCoverUrl?: boolean;
  }
): Promise<{ coverUrl?: string; coverVariant: CollectionCoverVariant }> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }
  const safeName = input.name.trim().slice(0, 100);
  if (!safeName) {
    throw new Error(t.profile.collectionValidationName);
  }
  const safeDesc = input.description.trim().slice(0, 600);
  const coverVariant = input.coverVariant ?? 'aurora-violet';

  let uploadedCoverUrl: string | undefined;
  if (input.coverFile) {
    uploadedCoverUrl = await compressImageToDataUrl(input.coverFile, {
      maxDimension: 1080,
      maxDataUrlLength: 420_000,
      initialQuality: 0.84,
    });
  }

  const updatePayload: Record<string, unknown> = {
    name: safeName,
    description: safeDesc ? safeDesc : deleteField(),
    visibility: input.visibility,
    coverVariant,
    updatedAt: serverTimestamp(),
  };

  if (input.removeCoverUrl) {
    updatePayload.coverUrl = deleteField();
  } else if (uploadedCoverUrl) {
    updatePayload.coverUrl = uploadedCoverUrl;
  }

  try {
    await updateDoc(doc(db, FIRESTORE_COLLECTIONS.collections, collectionId), updatePayload);
    return {
      coverVariant,
      coverUrl: uploadedCoverUrl,
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.collections}/${collectionId}`
    );
  }
}

export async function deleteUserCollection(
  uid: string,
  collectionId: string
): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  try {
    const savedSnap = await getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.savedPosts),
        where('userId', '==', uid),
        where('collectionId', '==', collectionId)
      )
    );
    const batch = writeBatch(db);
    savedSnap.forEach((docSnap) => {
      batch.update(docSnap.ref, { collectionId: deleteField() });
    });
    batch.delete(doc(db, FIRESTORE_COLLECTIONS.collections, collectionId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.collections}/${collectionId}`
    );
  }
}

export async function assignSavedPostToCollection(
  uid: string,
  postId: string,
  prevCollectionId: string | null,
  nextCollectionId: string | null
): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  const savedId = `${uid}_${postId}`;
  const savedRef = doc(db, FIRESTORE_COLLECTIONS.savedPosts, savedId);
  const batch = writeBatch(db);

  batch.update(savedRef, {
    collectionId: nextCollectionId ? nextCollectionId : deleteField(),
  });

  if (prevCollectionId && prevCollectionId !== nextCollectionId) {
    const prevColRef = doc(db, FIRESTORE_COLLECTIONS.collections, prevCollectionId);
    const prevSnap = await getDoc(prevColRef).catch(() => null);
    if (prevSnap?.exists()) {
      const curCount = Number(prevSnap.data()?.itemsCount || 0);
      batch.update(prevColRef, {
        postIds: arrayRemove(postId),
        ...(curCount > 0 ? { itemsCount: increment(-1) } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  }

  if (nextCollectionId && nextCollectionId !== prevCollectionId) {
    batch.update(doc(db, FIRESTORE_COLLECTIONS.collections, nextCollectionId), {
      postIds: arrayUnion(postId),
      itemsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.savedPosts}/${savedId}`
    );
  }
}

export async function submitContentReport(params: {
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  targetAuthorId?: string;
  targetLabel?: string;
  targetSnippet?: string;
  screeningFlag?: string;
  reason: ReportReason;
  details: string;
}): Promise<{ reportId: string; createdAt: string }> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  assertWithinRateLimit({ uid: params.reporterId, action: 'report' });

  const maxTargetLen = Math.max(
    12,
    Math.min(80, 128 - params.reporterId.length - params.targetType.length - 2)
  );
  const safeTargetId =
    params.targetId
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, maxTargetLen) || 'target';

  const lockId = `${params.reporterId}_${params.targetType}_${safeTargetId}`;
  const lockRef = doc(db, FIRESTORE_COLLECTIONS.reportLocks, lockId);

  let existingLockSnap = null;
  try {
    existingLockSnap = await getDoc(lockRef);
  } catch {
    existingLockSnap = null;
  }

  if (existingLockSnap?.exists()) {
    const lockData = existingLockSnap.data();
    const lastReportedIso = timestampToIso(lockData?.lastReportedAt);
    const elapsedMs = Date.now() - new Date(lastReportedIso).getTime();
    if (elapsedMs < 10 * 60_000) {
      throw new Error(t.safety.duplicateReportCooldownError);
    }
  }

  const reportId = makeDocId('rep');
  const safeDetails = params.details.trim().slice(0, 1000);
  const safeTargetAuthorId = params.targetAuthorId
    ?.trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  const safeTargetLabel = params.targetLabel?.trim().slice(0, 80);
  const safeTargetSnippet = params.targetSnippet?.trim().slice(0, 400);
  const safeScreeningFlag = params.screeningFlag?.trim().slice(0, 80);

  const batch = writeBatch(db);
  batch.set(doc(db, FIRESTORE_COLLECTIONS.reports, reportId), {
    reporterId: params.reporterId,
    targetType: params.targetType,
    targetId: safeTargetId,
    ...(safeTargetAuthorId ? { targetAuthorId: safeTargetAuthorId } : {}),
    ...(safeTargetLabel ? { targetLabel: safeTargetLabel } : {}),
    ...(safeTargetSnippet ? { targetSnippet: safeTargetSnippet } : {}),
    ...(safeScreeningFlag ? { screeningFlag: safeScreeningFlag } : {}),
    reason: params.reason,
    ...(safeDetails ? { details: safeDetails } : {}),
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (existingLockSnap?.exists()) {
    const prevCount = Number(existingLockSnap.data()?.reportCount || 1);
    batch.update(lockRef, {
      reportCount: prevCount + 1,
      lastReportedAt: serverTimestamp(),
    });
  } else {
    batch.set(lockRef, {
      reporterId: params.reporterId,
      targetType: params.targetType,
      targetId: safeTargetId,
      reportCount: 1,
      lastReportedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    recordRateLimitedAction(params.reporterId, 'report');
    return { reportId, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.reports}/${reportId}`
    );
  }
}

export async function submitProfileReport(
  reporterId: string,
  targetUserId: string,
  reason: ReportReason,
  details: string
): Promise<{ reportId: string; createdAt: string }> {
  return submitContentReport({
    reporterId,
    targetType: 'user',
    targetId: targetUserId,
    targetAuthorId: targetUserId,
    reason,
    details,
  });
}

// ---------------------------------------------------------------------------
// Private 1:1 Direct Messaging (conversations & messages)
// ---------------------------------------------------------------------------

export function getDeterministicConversationId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

function parseReactionsMap(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, string> = {};
  Object.entries(raw as Record<string, unknown>).forEach(([k, v]) => {
    if (typeof k === 'string' && typeof v === 'string' && v.trim()) {
      out[k] = v.trim().slice(0, 16);
    }
  });
  return Object.keys(out).length > 0 ? out : undefined;
}

function mapDirectMessageDoc(
  id: string,
  d: Record<string, unknown>,
  fallbackConversationId = ''
): DirectMessageRecord {
  const kind: DirectMessageKind =
    d.messageKind === 'image' ||
    d.messageKind === 'video' ||
    d.messageKind === 'audio'
      ? d.messageKind
      : 'text';
  return {
    id,
    conversationId: String(d.conversationId || fallbackConversationId),
    senderId: String(d.senderId || ''),
    recipientId: String(d.recipientId || ''),
    body: String(d.body || ''),
    isEncrypted: Boolean(d.isEncrypted),
    ciphertext: typeof d.ciphertext === 'string' ? d.ciphertext : undefined,
    iv: typeof d.iv === 'string' ? d.iv : undefined,
    encryptionVersion:
      typeof d.encryptionVersion === 'number' ? d.encryptionVersion : undefined,
    messageKind: kind,
    mediaUrl: typeof d.mediaUrl === 'string' ? d.mediaUrl : undefined,
    mediaStoragePath:
      typeof d.mediaStoragePath === 'string' ? d.mediaStoragePath : undefined,
    mediaEncrypted: Boolean(d.mediaEncrypted),
    mediaIv: typeof d.mediaIv === 'string' ? d.mediaIv : undefined,
    mediaMimeType:
      typeof d.mediaMimeType === 'string' ? d.mediaMimeType : undefined,
    audioDurationSec:
      typeof d.audioDurationSec === 'number' ? d.audioDurationSec : undefined,
    reactions: parseReactionsMap(d.reactions),
    read: Boolean(d.read),
    delivered: typeof d.delivered === 'boolean' ? d.delivered : undefined,
    deliveredAt: d.deliveredAt ? timestampToIso(d.deliveredAt) : undefined,
    readAt: d.readAt ? timestampToIso(d.readAt) : undefined,
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
}

function parseCustomNamesMap(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, string> = {};
  Object.entries(raw as Record<string, unknown>).forEach(([k, v]) => {
    if (typeof k === 'string' && typeof v === 'string') {
      const cleaned = v.trim().slice(0, 60);
      if (cleaned) out[k] = cleaned;
    }
  });
  return Object.keys(out).length > 0 ? out : undefined;
}

function parseChatThemesMap(raw: unknown): Record<string, ChatThemeId> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, ChatThemeId> = {};
  Object.entries(raw as Record<string, unknown>).forEach(([k, v]) => {
    if (typeof k === 'string' && typeof v === 'string' && CHAT_THEME_SET.has(v)) {
      out[k] = v as ChatThemeId;
    }
  });
  return Object.keys(out).length > 0 ? out : undefined;
}

function mapConversationDoc(
  id: string,
  d: Record<string, unknown>,
  uid: string
): Omit<ConversationRecord, 'partnerProfile'> | null {
  const participants = Array.isArray(d.participantIds)
    ? d.participantIds.filter((p): p is string => typeof p === 'string')
    : [];
  if (participants.length !== 2) return null;
  const partnerId = participants.find((p) => p !== uid) || '';
  if (!partnerId) return null;
  const pinnedBy = Array.isArray(d.pinnedBy)
    ? d.pinnedBy.filter((p): p is string => typeof p === 'string')
    : [];
  const hiddenBy = Array.isArray(d.hiddenBy)
    ? d.hiddenBy.filter((p): p is string => typeof p === 'string')
    : [];
  const customNames = parseCustomNamesMap(d.customNames);
  const chatThemes = parseChatThemesMap(d.chatThemes);
  const lastKind: DirectMessageKind | undefined =
    d.lastMessageKind === 'text' ||
    d.lastMessageKind === 'image' ||
    d.lastMessageKind === 'video' ||
    d.lastMessageKind === 'audio'
      ? d.lastMessageKind
      : undefined;
  return {
    id,
    participantIds: participants as [string, string],
    partnerId,
    createdBy: String(d.createdBy || uid),
    lastMessagePreview:
      typeof d.lastMessagePreview === 'string' ? d.lastMessagePreview : undefined,
    lastMessageCiphertext:
      typeof d.lastMessageCiphertext === 'string' ? d.lastMessageCiphertext : undefined,
    lastMessageIv:
      typeof d.lastMessageIv === 'string' ? d.lastMessageIv : undefined,
    lastMessageEncrypted: Boolean(d.lastMessageEncrypted),
    lastMessageEncryptionVersion:
      typeof d.lastMessageEncryptionVersion === 'number'
        ? d.lastMessageEncryptionVersion
        : undefined,
    lastMessageKind: lastKind,
    lastMessageAt: d.lastMessageAt ? timestampToIso(d.lastMessageAt) : undefined,
    pinnedBy,
    hiddenBy,
    customNames,
    chatThemes,
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
}

function sortConversationsForUser(
  items: ConversationRecord[],
  uid: string
): ConversationRecord[] {
  return items.sort((a, b) => {
    const aPinned = a.pinnedBy?.includes(uid) ? 1 : 0;
    const bPinned = b.pinnedBy?.includes(uid) ? 1 : 0;
    if (aPinned !== bPinned) return bPinned - aPinned;
    const tA = new Date(a.lastMessageAt || a.updatedAt).getTime();
    const tB = new Date(b.lastMessageAt || b.updatedAt).getTime();
    return tB - tA;
  });
}

function formatMessagePreviewLabel(msg: {
  body: string;
  messageKind?: DirectMessageKind;
}): string {
  const trimmed = msg.body.trim();
  const t = getTranslations();
  switch (msg.messageKind) {
    case 'image':
      return trimmed ? `📷 ${trimmed.slice(0, 200)}` : `📷 ${t.messages.photoPreviewLabel}`;
    case 'video':
      return trimmed ? `🎬 ${trimmed.slice(0, 200)}` : `🎬 ${t.messages.videoPreviewLabel}`;
    case 'audio':
      return trimmed ? `🎤 ${trimmed.slice(0, 200)}` : `🎤 ${t.messages.voicePreviewLabel}`;
    default:
      return trimmed.slice(0, 220);
  }
}

async function hydrateDecryptedConversation<
  T extends Omit<ConversationRecord, 'partnerProfile'> & { partnerProfile?: UserProfile | null }
>(conv: T, uid: string): Promise<T> {
  if (!conv.lastMessageEncrypted || !conv.lastMessageCiphertext || !conv.lastMessageIv) {
    return conv;
  }
  const decrypted = await decryptTextForConversation({
    myUid: uid,
    partnerUid: conv.partnerId,
    conversationId: conv.id,
    ciphertext: conv.lastMessageCiphertext,
    iv: conv.lastMessageIv,
    encryptionVersion: conv.lastMessageEncryptionVersion,
  });
  if (decrypted.ok) {
    const decoded = decodeMessagePayload(decrypted.text);
    return {
      ...conv,
      lastMessagePreview: formatMessagePreviewLabel({
        body: decoded.body,
        messageKind: conv.lastMessageKind,
      }),
    };
  }
  if (conv.lastMessageKind && conv.lastMessageKind !== 'text') {
    return {
      ...conv,
      lastMessagePreview: formatMessagePreviewLabel({
        body: '',
        messageKind: conv.lastMessageKind,
      }),
    };
  }
  return {
    ...conv,
    lastMessagePreview: '🔒 ' + (getTranslations().messages.e2eeLockedPreview || 'Encrypted message'),
  };
}

async function hydrateDecryptedMessage(
  msg: DirectMessageRecord,
  uid: string
): Promise<DirectMessageRecord> {
  if (isDeletedMessageBody(msg.body)) {
    return {
      ...msg,
      body: DELETED_MESSAGE_SENTINEL,
      isEncrypted: false,
      mediaUrl: undefined,
      mediaStoragePath: undefined,
      replyTo: undefined,
      reactions: undefined,
      decryptionFailed: false,
    };
  }
  if (!msg.isEncrypted || !msg.ciphertext || !msg.iv) {
    const decodedPlain = decodeMessagePayload(msg.body);
    return {
      ...msg,
      body: decodedPlain.body,
      ...(decodedPlain.replyTo ? { replyTo: decodedPlain.replyTo } : {}),
    };
  }
  const partnerUid = msg.senderId === uid ? msg.recipientId : msg.senderId;
  const decrypted = await decryptTextForConversation({
    myUid: uid,
    partnerUid,
    conversationId: msg.conversationId,
    ciphertext: msg.ciphertext,
    iv: msg.iv,
    encryptionVersion: msg.encryptionVersion,
  });
  if (!decrypted.ok) {
    return {
      ...msg,
      body: '',
      decryptionFailed: true,
    };
  }
  const decoded = decodeMessagePayload(decrypted.text);
  return {
    ...msg,
    body: decoded.body,
    ...(decoded.replyTo ? { replyTo: decoded.replyTo } : {}),
    decryptionFailed: false,
  };
}

export async function listUserConversations(uid: string): Promise<ConversationRecord[]> {
  if (!db || !isAccountVerified(auth?.currentUser)) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.conversations),
        where('participantIds', 'array-contains', uid),
        limit(50)
      )
    );

    const rawConvs = snap.docs
      .map((docSnap) =>
        mapConversationDoc(docSnap.id, docSnap.data() as Record<string, unknown>, uid)
      )
      .filter(
        (c): c is Omit<ConversationRecord, 'partnerProfile'> =>
          Boolean(c) && !c!.hiddenBy?.includes(uid)
      );

    const uniquePartnerIds = Array.from(new Set(rawConvs.map((c) => c.partnerId)));
    const profileMap = await getUserPublicProfilesBatch(uniquePartnerIds);

    const hydrated = await Promise.all(
      rawConvs.map((conv) =>
        hydrateDecryptedConversation(
          {
            ...conv,
            partnerProfile: profileMap.get(conv.partnerId) ?? null,
          },
          uid
        )
      )
    );

    return sortConversationsForUser(hydrated, uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.conversations);
  }
}

export function subscribeUserConversations(
  uid: string,
  onConversations: (conversations: ConversationRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!db || !isAccountVerified(auth?.currentUser) || !uid) {
    onConversations([]);
    return () => {};
  }

  let disposed = false;
  let emissionSeq = 0;
  const profileCache = new Map<string, UserProfile | null>();
  const partnerKeyUnsubs = new Map<string, Unsubscribe>();
  let latestRawConvs: Array<Omit<ConversationRecord, 'partnerProfile'>> = [];
  let hasSnapshot = false;

  const syncPartnerKeyListeners = (partnerIds: string[]) => {
    const activeSet = new Set(partnerIds.filter(Boolean));
    for (const [pid, unsubKey] of partnerKeyUnsubs.entries()) {
      if (!activeSet.has(pid)) {
        unsubKey();
        partnerKeyUnsubs.delete(pid);
      }
    }
    for (const pid of activeSet) {
      if (!partnerKeyUnsubs.has(pid)) {
        partnerKeyUnsubs.set(pid, subscribePartnerChatKey(pid));
      }
    }
  };

  const emitHydratedConversations = () => {
    if (!hasSnapshot || disposed) return;
    const seq = ++emissionSeq;
    const rawConvs = latestRawConvs;
    const missingPartnerIds = Array.from(
      new Set(rawConvs.map((c) => c.partnerId).filter((pid) => !profileCache.has(pid)))
    );

    void (async () => {
      try {
        if (missingPartnerIds.length > 0) {
          const batchMap = await getUserPublicProfilesBatch(missingPartnerIds);
          if (disposed || seq !== emissionSeq) return;
          batchMap.forEach((profile, partnerId) => {
            profileCache.set(partnerId, profile);
          });
        }
        const hydrated = await Promise.all(
          rawConvs.map((conv) =>
            hydrateDecryptedConversation(
              {
                ...conv,
                partnerProfile: profileCache.get(conv.partnerId) ?? null,
              },
              uid
            )
          )
        );
        if (disposed || seq !== emissionSeq) return;
        onConversations(sortConversationsForUser(hydrated, uid));
      } catch (err) {
        if (!disposed) onError?.(err);
      }
    })();
  };

  const convQuery = query(
    collection(db, FIRESTORE_COLLECTIONS.conversations),
    where('participantIds', 'array-contains', uid),
    limit(50)
  );

  const unsub = onSnapshot(
    convQuery,
    (snap) => {
      hasSnapshot = true;
      latestRawConvs = snap.docs
        .map((docSnap) =>
          mapConversationDoc(docSnap.id, docSnap.data() as Record<string, unknown>, uid)
        )
        .filter(
          (c): c is Omit<ConversationRecord, 'partnerProfile'> =>
            Boolean(c) && !c!.hiddenBy?.includes(uid)
        );
      syncPartnerKeyListeners(latestRawConvs.map((c) => c.partnerId));
      emitHydratedConversations();
    },
    (error) => {
      onError?.(error);
    }
  );

  const unsubE2EE = subscribeE2EEKeyUpdates((updatedUid) => {
    if (
      hasSnapshot &&
      !disposed &&
      (updatedUid === uid || partnerKeyUnsubs.has(updatedUid))
    ) {
      emitHydratedConversations();
    }
  });

  return () => {
    disposed = true;
    unsub();
    unsubE2EE();
    partnerKeyUnsubs.forEach((u) => u());
    partnerKeyUnsubs.clear();
  };
}

export async function isFollowingUserRelation(
  followerUid: string,
  targetUid: string
): Promise<boolean> {
  if (!db || !followerUid || !targetUid || followerUid === targetUid) return false;
  try {
    const snap = await getDoc(
      doc(db, FIRESTORE_COLLECTIONS.follows, `${followerUid}_${targetUid}`)
    );
    return snap.exists();
  } catch {
    return false;
  }
}

export async function getOrCreateConversation(
  uid: string,
  partnerUid: string
): Promise<ConversationRecord> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.messagingRequiresVerifiedEmail);
  }
  if (!partnerUid || partnerUid === uid) {
    throw new Error(t.errors.messagingSendError);
  }

  const conversationId = getDeterministicConversationId(uid, partnerUid);
  let convRef = doc(db, FIRESTORE_COLLECTIONS.conversations, conversationId);

  let existingSnap;
  try {
    existingSnap = await getDoc(convRef);
    if (!existingSnap.exists()) {
      const legacyDirectId = `${uid}_${partnerUid}`;
      const legacyReversedId = `${partnerUid}_${uid}`;
      for (const altId of [legacyDirectId, legacyReversedId]) {
        if (altId === conversationId) continue;
        const altRef = doc(db, FIRESTORE_COLLECTIONS.conversations, altId);
        const altSnap = await getDoc(altRef).catch(() => null);
        if (altSnap && altSnap.exists()) {
          convRef = altRef;
          existingSnap = altSnap;
          break;
        }
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.conversations}/${conversationId}`
    );
  }

  const partnerProfile = await getUserPublicProfile(partnerUid).catch(() => null);

  if (existingSnap.exists()) {
    const d = existingSnap.data();
    const mapped = mapConversationDoc(existingSnap.id, d as Record<string, unknown>, uid);
    if (mapped?.hiddenBy?.includes(uid)) {
      try {
        await updateDoc(convRef, {
          hiddenBy: arrayRemove(uid),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal if already cleared
      }
    }
    const participants = Array.isArray(d.participantIds)
      ? (d.participantIds as [string, string])
      : ([uid, partnerUid].sort() as [string, string]);
    const baseRecord: ConversationRecord = {
      id: existingSnap.id,
      participantIds: participants,
      partnerId: partnerUid,
      partnerProfile,
      createdBy: String(d.createdBy || uid),
      lastMessagePreview:
        typeof d.lastMessagePreview === 'string' ? d.lastMessagePreview : undefined,
      lastMessageCiphertext: mapped?.lastMessageCiphertext,
      lastMessageIv: mapped?.lastMessageIv,
      lastMessageEncrypted: mapped?.lastMessageEncrypted,
      lastMessageEncryptionVersion: mapped?.lastMessageEncryptionVersion,
      lastMessageKind: mapped?.lastMessageKind,
      lastMessageAt: d.lastMessageAt ? timestampToIso(d.lastMessageAt) : undefined,
      pinnedBy: mapped?.pinnedBy ?? [],
      hiddenBy: (mapped?.hiddenBy ?? []).filter((id) => id !== uid),
      customNames: mapped?.customNames,
      chatThemes: mapped?.chatThemes,
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt),
    };
    return hydrateDecryptedConversation(baseRecord, uid);
  }

  if (!partnerProfile) {
    throw new Error(t.errors.messagingBlockedOrUnavailable);
  }
  if (partnerProfile.acceptsMessages === false) {
    throw new Error(t.errors.messagingDisabledByUser);
  }
  const isFollowing = await isFollowingUserRelation(uid, partnerUid);
  if (!isFollowing) {
    throw new Error(t.errors.messagingFollowRequired);
  }

  const orderedParticipants = [uid, partnerUid].sort() as [string, string];
  try {
    await setDoc(convRef, {
      participantIds: orderedParticipants,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.conversations}/${conversationId}`
    );
  }

  const nowIso = new Date().toISOString();
  return {
    id: conversationId,
    participantIds: orderedParticipants,
    partnerId: partnerUid,
    partnerProfile,
    createdBy: uid,
    pinnedBy: [],
    hiddenBy: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function subscribeConversationMessages(
  conversationId: string,
  uid: string,
  onMessages: (messages: DirectMessageRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!db || !isAccountVerified(auth?.currentUser) || !conversationId) {
    onMessages([]);
    return () => {};
  }

  const firestore = db;
  let disposed = false;
  let emissionSeq = 0;
  let hasSnapshot = false;
  const sentMap = new Map<string, DirectMessageRecord>();
  const recvMap = new Map<string, DirectMessageRecord>();

  let watchedPartnerUid = conversationId.startsWith(`${uid}_`)
    ? conversationId.slice(uid.length + 1)
    : conversationId.endsWith(`_${uid}`)
    ? conversationId.slice(0, -(uid.length + 1))
    : '';
  let unsubPartnerKey: Unsubscribe = () => {};

  const ensurePartnerKeyWatch = (candidateUid: string) => {
    if (!candidateUid || candidateUid === uid || candidateUid === watchedPartnerUid) return;
    watchedPartnerUid = candidateUid;
    unsubPartnerKey();
    unsubPartnerKey = subscribePartnerChatKey(candidateUid);
  };

  if (watchedPartnerUid) {
    unsubPartnerKey = subscribePartnerChatKey(watchedPartnerUid);
  }

  const emitMerged = () => {
    if (disposed) return;
    hasSnapshot = true;
    const seq = ++emissionSeq;
    const merged = new Map<string, DirectMessageRecord>([...sentMap, ...recvMap]);
    const sortedRaw = Array.from(merged.values()).sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    const firstMsg = sortedRaw[0];
    if (firstMsg) {
      const inferredPartner =
        firstMsg.senderId === uid ? firstMsg.recipientId : firstMsg.senderId;
      ensurePartnerKeyWatch(inferredPartner);
    }
    void Promise.all(sortedRaw.map((m) => hydrateDecryptedMessage(m, uid)))
      .then((hydrated) => {
        if (disposed || seq !== emissionSeq) return;
        onMessages(hydrated);
      })
      .catch((err) => {
        if (!disposed) onError?.(err);
      });
  };

  let unsubSent: Unsubscribe = () => {};
  let unsubRecv: Unsubscribe = () => {};

  const attachListener = (
    direction: 'senderId' | 'recipientId',
    targetMap: Map<string, DirectMessageRecord>,
    useOrdered: boolean,
    assign: (u: Unsubscribe) => void
  ) => {
    if (disposed) return;
    const q = useOrdered
      ? query(
          collection(firestore, FIRESTORE_COLLECTIONS.messages),
          where('conversationId', '==', conversationId),
          where(direction, '==', uid),
          orderBy('createdAt', 'desc'),
          limit(80)
        )
      : query(
          collection(firestore, FIRESTORE_COLLECTIONS.messages),
          where('conversationId', '==', conversationId),
          where(direction, '==', uid),
          limit(80)
        );

    assign(
      onSnapshot(
        q,
        (snap) => {
          targetMap.clear();
          snap.forEach((docSnap) => {
            targetMap.set(
              docSnap.id,
              mapDirectMessageDoc(
                docSnap.id,
                docSnap.data() as Record<string, unknown>,
                conversationId
              )
            );
          });
          emitMerged();
        },
        (error) => {
          if (useOrdered && isIndexPreconditionError(error)) {
            attachListener(direction, targetMap, false, assign);
            return;
          }
          onError?.(error);
        }
      )
    );
  };

  attachListener('senderId', sentMap, true, (u) => {
    unsubSent = u;
  });
  attachListener('recipientId', recvMap, true, (u) => {
    unsubRecv = u;
  });

  const unsubE2EE = subscribeE2EEKeyUpdates((updatedUid) => {
    if (
      hasSnapshot &&
      !disposed &&
      (updatedUid === uid || (watchedPartnerUid && updatedUid === watchedPartnerUid))
    ) {
      emitMerged();
    }
  });

  return () => {
    disposed = true;
    unsubSent();
    unsubRecv();
    unsubPartnerKey();
    unsubE2EE();
  };
}

export function subscribeUnreadIncomingMessages(
  uid: string,
  onUnread: (messages: DirectMessageRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!db || !isAccountVerified(auth?.currentUser) || !uid) {
    onUnread([]);
    return () => {};
  }

  const firestore = db;
  let disposed = false;
  let emissionSeq = 0;
  let activeUnsub: Unsubscribe = () => {};
  const partnerKeyUnsubs = new Map<string, Unsubscribe>();
  let latestRawUnread: DirectMessageRecord[] = [];
  let hasSnapshot = false;

  const syncSenderKeyListeners = (senderIds: string[]) => {
    const activeSet = new Set(senderIds.filter((id) => id && id !== uid));
    for (const [sid, unsubKey] of partnerKeyUnsubs.entries()) {
      if (!activeSet.has(sid)) {
        unsubKey();
        partnerKeyUnsubs.delete(sid);
      }
    }
    for (const sid of activeSet) {
      if (!partnerKeyUnsubs.has(sid)) {
        partnerKeyUnsubs.set(sid, subscribePartnerChatKey(sid));
      }
    }
  };

  const emitHydratedUnread = (rawUnread: DirectMessageRecord[]) => {
    hasSnapshot = true;
    latestRawUnread = rawUnread;
    syncSenderKeyListeners(rawUnread.map((m) => m.senderId));
    const seq = ++emissionSeq;
    const sorted = [...rawUnread].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    void Promise.all(sorted.map((msg) => hydrateDecryptedMessage(msg, uid)))
      .then((hydrated) => {
        if (disposed || seq !== emissionSeq) return;
        onUnread(hydrated);
      })
      .catch((err) => {
        if (!disposed) onError?.(err);
      });
  };

  const attachFallback = (useOrdered: boolean) => {
    if (disposed) return;
    const fallbackQuery = useOrdered
      ? query(
          collection(firestore, FIRESTORE_COLLECTIONS.messages),
          where('recipientId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(250)
        )
      : query(
          collection(firestore, FIRESTORE_COLLECTIONS.messages),
          where('recipientId', '==', uid),
          limit(500)
        );
    activeUnsub = onSnapshot(
      fallbackQuery,
      (snap) => {
        const unread = snap.docs
          .map((docSnap) =>
            mapDirectMessageDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
          )
          .filter((msg) => !msg.read);
        emitHydratedUnread(unread);
      },
      (error) => {
        if (useOrdered && isIndexPreconditionError(error)) {
          attachFallback(false);
          return;
        }
        onError?.(error);
      }
    );
  };

  const primaryQuery = query(
    collection(firestore, FIRESTORE_COLLECTIONS.messages),
    where('recipientId', '==', uid),
    where('read', '==', false),
    orderBy('createdAt', 'desc'),
    limit(250)
  );

  activeUnsub = onSnapshot(
    primaryQuery,
    (snap) => {
      const unread = snap.docs.map((docSnap) =>
        mapDirectMessageDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
      );
      emitHydratedUnread(unread);
    },
    (error) => {
      if (isIndexPreconditionError(error)) {
        attachFallback(true);
        return;
      }
      onError?.(error);
    }
  );

  const unsubE2EE = subscribeE2EEKeyUpdates((updatedUid) => {
    if (
      hasSnapshot &&
      !disposed &&
      (updatedUid === uid ||
        partnerKeyUnsubs.has(updatedUid) ||
        latestRawUnread.some((m) => m.senderId === updatedUid))
    ) {
      emitHydratedUnread(latestRawUnread);
    }
  });

  return () => {
    disposed = true;
    activeUnsub();
    unsubE2EE();
    partnerKeyUnsubs.forEach((u) => u());
    partnerKeyUnsubs.clear();
  };
}

export async function sendDirectMessage(params: {
  conversationId: string;
  senderUid: string;
  recipientUid: string;
  body: string;
  replyTo?: MessageReplyMeta;
  mediaFile?: Blob;
  mediaKind?: DirectMessageKind;
  fileName?: string;
  audioDurationSec?: number;
  onProgress?: (percent: number) => void;
  senderSafetyStatus?: UserSafetyStatus;
}): Promise<DirectMessageRecord> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.messagingRequiresVerifiedEmail);
  }
  if (!isWebCryptoAvailable()) {
    throw new Error(t.messages.e2eeDecryptError || t.errors.messagingSendError);
  }
  if (params.senderSafetyStatus === 'banned') {
    throw new Error(t.safety.accountBannedError);
  }
  if (params.senderSafetyStatus === 'restricted') {
    throw new Error(t.safety.accountRestrictedError);
  }
  const safeBody = params.body.trim().slice(0, 4000);
  const effectiveKind: DirectMessageKind = params.mediaFile
    ? params.mediaKind === 'video' || params.mediaKind === 'audio'
      ? params.mediaKind
      : 'image'
    : 'text';

  if (!safeBody && !params.mediaFile) {
    throw new Error(t.errors.messagingSendError);
  }

  assertWithinRateLimit({
    uid: params.senderUid,
    action: 'message',
    duplicateCheckText: safeBody || effectiveKind,
  });
  if (safeBody) {
    const safety = analyzeContentSafety({ text: safeBody });
    if (safety.riskLevel === 'blocked') {
      throw new Error(t.safety.contentBlockedPolicyError);
    }
  }

  const recipientProfile = await getUserPublicProfile(params.recipientUid).catch(() => null);
  if (!recipientProfile) {
    throw new Error(t.errors.messagingBlockedOrUnavailable);
  }
  if (recipientProfile.acceptsMessages === false) {
    throw new Error(t.errors.messagingDisabledByUser);
  }
  const isFollowing = await isFollowingUserRelation(params.senderUid, params.recipientUid);
  if (!isFollowing) {
    throw new Error(t.errors.messagingFollowRequired);
  }

  await ensureMyE2EEIdentity(params.senderUid);

  let mediaUrl: string | undefined;
  let mediaStoragePath: string | undefined;
  let mediaEncrypted = false;
  let mediaIv: string | undefined;
  let mediaMimeType: string | undefined;

  if (params.mediaFile && effectiveKind !== 'text') {
    const prepared = await prepareDirectMessageMediaBlob({
      mediaKind: effectiveKind,
      file: params.mediaFile,
    });

    const encryptedMedia = await encryptMediaForConversation({
      myUid: params.senderUid,
      partnerUid: params.recipientUid,
      conversationId: params.conversationId,
      blob: prepared.blob,
    });
    const uploaded = await uploadDirectMessageMedia({
      userId: params.senderUid,
      conversationId: params.conversationId,
      mediaKind: effectiveKind,
      file: encryptedMedia.encryptedBlob,
      originalMimeType: encryptedMedia.mimeType,
      isEncrypted: true,
      fileName: params.fileName,
      onProgress: params.onProgress,
    });
    mediaUrl = uploaded.downloadUrl;
    mediaStoragePath = uploaded.storagePath;
    mediaEncrypted = true;
    mediaIv = encryptedMedia.iv;
    mediaMimeType = encryptedMedia.mimeType;
  }

  const messageId = makeDocId('msg');
  const messageRef = doc(db, FIRESTORE_COLLECTIONS.messages, messageId);
  const convRef = doc(db, FIRESTORE_COLLECTIONS.conversations, params.conversationId);
  const durationSec =
    effectiveKind === 'audio' && typeof params.audioDurationSec === 'number'
      ? Math.max(1, Math.min(600, Math.round(params.audioDurationSec)))
      : undefined;

  const plaintextPayload = encodeMessagePayload(safeBody, params.replyTo);
  const encryptedPayload = await encryptTextForConversation({
    myUid: params.senderUid,
    partnerUid: params.recipientUid,
    conversationId: params.conversationId,
    plaintext: plaintextPayload,
  });

  const messageDocPayload: Record<string, unknown> = {
    conversationId: params.conversationId,
    senderId: params.senderUid,
    recipientId: params.recipientUid,
    body: '',
    isEncrypted: true,
    ciphertext: encryptedPayload.ciphertext,
    iv: encryptedPayload.iv,
    encryptionVersion: encryptedPayload.encryptionVersion,
    read: false,
    delivered: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (effectiveKind !== 'text') {
    messageDocPayload.messageKind = effectiveKind;
  }
  if (mediaUrl) {
    messageDocPayload.mediaUrl = mediaUrl;
  }
  if (mediaStoragePath) {
    messageDocPayload.mediaStoragePath = mediaStoragePath;
  }
  if (mediaEncrypted && mediaIv) {
    messageDocPayload.mediaEncrypted = true;
    messageDocPayload.mediaIv = mediaIv;
    if (mediaMimeType) {
      messageDocPayload.mediaMimeType = mediaMimeType;
    }
  }
  if (durationSec !== undefined) {
    messageDocPayload.audioDurationSec = durationSec;
  }

  const convUpdatePayload: Record<string, unknown> = {
    lastMessagePreview: '',
    lastMessageCiphertext: encryptedPayload.ciphertext,
    lastMessageIv: encryptedPayload.iv,
    lastMessageEncrypted: true,
    lastMessageEncryptionVersion: encryptedPayload.encryptionVersion,
    lastMessageKind: effectiveKind,
    lastMessageAt: serverTimestamp(),
    hiddenBy: [],
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(messageRef, messageDocPayload);
  batch.update(convRef, convUpdatePayload);

  try {
    await batch.commit();
    recordRateLimitedAction(params.senderUid, 'message');
  } catch (error) {
    if (mediaStoragePath) {
      void deleteStorageObject(mediaStoragePath);
    }
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.messages}/${messageId}`
    );
  }

  const nowIso = new Date().toISOString();
  return {
    id: messageId,
    conversationId: params.conversationId,
    senderId: params.senderUid,
    recipientId: params.recipientUid,
    body: safeBody,
    ...(params.replyTo ? { replyTo: params.replyTo } : {}),
    isEncrypted: true,
    ciphertext: encryptedPayload.ciphertext,
    iv: encryptedPayload.iv,
    encryptionVersion: encryptedPayload.encryptionVersion,
    messageKind: effectiveKind,
    mediaUrl,
    mediaStoragePath,
    mediaEncrypted,
    mediaIv,
    mediaMimeType,
    audioDurationSec: durationSec,
    read: false,
    delivered: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function toggleConversationPin(params: {
  conversationId: string;
  uid: string;
  pinned: boolean;
}): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.messagingRequiresVerifiedEmail);
  }
  const convRef = doc(db, FIRESTORE_COLLECTIONS.conversations, params.conversationId);
  try {
    await updateDoc(convRef, {
      pinnedBy: params.pinned ? arrayRemove(params.uid) : arrayUnion(params.uid),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.conversations}/${params.conversationId}`
    );
  }
}

export async function deleteConversationForUser(params: {
  conversationId: string;
  uid: string;
  partnerUid?: string;
  unreadMessageIds?: string[];
}): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.messagingRequiresVerifiedEmail);
  }
  const convRef = doc(db, FIRESTORE_COLLECTIONS.conversations, params.conversationId);
  try {
    await updateDoc(convRef, {
      hiddenBy: arrayUnion(params.uid),
      updatedAt: serverTimestamp(),
    });
    await Promise.all([
      params.unreadMessageIds && params.unreadMessageIds.length > 0
        ? markConversationMessagesRead(params.unreadMessageIds)
        : Promise.resolve({ succeededIds: [], failedIds: [] }),
      markAllConversationMessagesReadInFirestore(
        params.conversationId,
        params.uid,
        params.partnerUid
      ),
    ]);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.conversations}/${params.conversationId}`
    );
  }
}

export async function renameConversationForUser(params: {
  conversationId: string;
  uid: string;
  customName: string;
}): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.messagingRequiresVerifiedEmail);
  }
  const cleaned = params.customName.trim().slice(0, 60);
  const convRef = doc(db, FIRESTORE_COLLECTIONS.conversations, params.conversationId);
  try {
    if (!cleaned) {
      const snap = await getDoc(convRef);
      const existingCustomNames = snap.data()?.customNames as
        | Record<string, string>
        | undefined;
      if (!snap.exists() || !existingCustomNames?.[params.uid]) {
        return;
      }
    }
    await updateDoc(convRef, {
      [`customNames.${params.uid}`]: cleaned ? cleaned : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.conversations}/${params.conversationId}`
    );
  }
}

export async function updateConversationThemeForUser(params: {
  conversationId: string;
  uid: string;
  theme: ChatThemeId;
}): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.messagingRequiresVerifiedEmail);
  }
  const validTheme = parseChatTheme(params.theme);
  const convRef = doc(db, FIRESTORE_COLLECTIONS.conversations, params.conversationId);
  try {
    await updateDoc(convRef, {
      [`chatThemes.${params.uid}`]: validTheme,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.conversations}/${params.conversationId}`
    );
  }
}

export async function toggleDirectMessageReaction(params: {
  messageId: string;
  uid: string;
  emoji: string;
  currentReactions?: Record<string, string>;
}): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.messagingRequiresVerifiedEmail);
  }
  const shouldRemove = params.currentReactions?.[params.uid] === params.emoji;
  if (shouldRemove && !params.currentReactions?.[params.uid]) {
    return;
  }
  const cleanEmoji = params.emoji.trim().slice(0, 16);
  if (!shouldRemove && !cleanEmoji) {
    return;
  }
  const msgRef = doc(db, FIRESTORE_COLLECTIONS.messages, params.messageId);
  try {
    await updateDoc(msgRef, {
      [`reactions.${params.uid}`]: shouldRemove ? deleteField() : cleanEmoji,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.messages}/${params.messageId}`
    );
  }
}

export interface MessageReceiptUpdateResult {
  succeededIds: string[];
  failedIds: string[];
}

export async function markConversationMessagesDelivered(
  messageIds: string[]
): Promise<MessageReceiptUpdateResult> {
  if (!db || !isAccountVerified(auth?.currentUser) || messageIds.length === 0) {
    return { succeededIds: [], failedIds: [] };
  }
  const firestore = db;
  const uniqueIds = Array.from(new Set(messageIds.filter(Boolean))).slice(0, 100);
  const batch = writeBatch(firestore);
  uniqueIds.forEach((id) => {
    batch.update(doc(firestore, FIRESTORE_COLLECTIONS.messages, id), {
      delivered: true,
      deliveredAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
    return { succeededIds: uniqueIds, failedIds: [] };
  } catch {
    const succeededIds: string[] = [];
    const failedIds: string[] = [];
    await Promise.all(
      uniqueIds.map(async (id) => {
        try {
          await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.messages, id), {
            delivered: true,
            deliveredAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          succeededIds.push(id);
        } catch {
          failedIds.push(id);
        }
      })
    );
    return { succeededIds, failedIds };
  }
}

export async function markConversationMessagesRead(
  items: Array<string | { id: string; delivered?: boolean; deliveredAt?: string }>
): Promise<MessageReceiptUpdateResult> {
  if (!db || !isAccountVerified(auth?.currentUser) || items.length === 0) {
    return { succeededIds: [], failedIds: [] };
  }
  const firestore = db;
  const deduped = new Map<string, { id: string; delivered?: boolean; deliveredAt?: string }>();
  items.forEach((item) => {
    const id = typeof item === 'string' ? item : item.id;
    if (!id) return;
    if (!deduped.has(id)) {
      deduped.set(
        id,
        typeof item === 'string' ? { id } : item
      );
    }
  });
  const uniqueItems = Array.from(deduped.values());
  const succeededIds: string[] = [];
  const failedIds: string[] = [];

  for (let offset = 0; offset < uniqueItems.length; offset += 100) {
    const chunk = uniqueItems.slice(offset, offset + 100);
    const batch = writeBatch(firestore);
    const buildPayload = (item: { id: string; delivered?: boolean }) => {
      const updatePayload: Record<string, unknown> = {
        read: true,
        readAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (!item.delivered) {
        updatePayload.delivered = true;
        updatePayload.deliveredAt = serverTimestamp();
      }
      return updatePayload;
    };

    chunk.forEach((item) => {
      batch.update(
        doc(firestore, FIRESTORE_COLLECTIONS.messages, item.id),
        buildPayload(item)
      );
    });
    try {
      await batch.commit();
      chunk.forEach((item) => succeededIds.push(item.id));
    } catch {
      await Promise.all(
        chunk.map(async (item) => {
          const docRef = doc(firestore, FIRESTORE_COLLECTIONS.messages, item.id);
          try {
            await updateDoc(docRef, buildPayload(item));
            succeededIds.push(item.id);
          } catch {
            try {
              await updateDoc(docRef, {
                read: true,
                readAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              succeededIds.push(item.id);
            } catch {
              try {
                const snap = await getDoc(docRef);
                if (!snap.exists() || snap.data()?.read === true) {
                  succeededIds.push(item.id);
                } else {
                  failedIds.push(item.id);
                }
              } catch {
                failedIds.push(item.id);
              }
            }
          }
        })
      );
    }
  }

  return { succeededIds, failedIds };
}

export async function markAllConversationMessagesReadInFirestore(
  conversationId: string,
  uid: string,
  partnerUid?: string
): Promise<MessageReceiptUpdateResult> {
  if (!db || !isAccountVerified(auth?.currentUser) || !conversationId || !uid) {
    return { succeededIds: [], failedIds: [] };
  }
  const firestore = db;
  const inferredPartnerUid =
    partnerUid ||
    (conversationId.startsWith(`${uid}_`)
      ? conversationId.slice(uid.length + 1)
      : conversationId.endsWith(`_${uid}`)
      ? conversationId.slice(0, -(uid.length + 1))
      : undefined);

  try {
    const targetsMap = new Map<string, boolean>();
    let query1Succeeded = false;

    // Query 1: indexed recipientId + read == false equality query
    try {
      const unreadSnap = await getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.messages),
          where('recipientId', '==', uid),
          where('read', '==', false),
          limit(500)
        )
      );
      query1Succeeded = true;
      unreadSnap.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        const msgConvId = String(data.conversationId || '');
        const msgSenderId = String(data.senderId || '');
        if (
          msgConvId === conversationId ||
          (inferredPartnerUid && msgSenderId === inferredPartnerUid)
        ) {
          targetsMap.set(docSnap.id, Boolean(data.delivered));
        }
      });
    } catch {
      query1Succeeded = false;
    }

    // Query 2: direct conversationId + recipientId and senderId + recipientId sweeps if Query 1 missed or errored
    if (!query1Succeeded || targetsMap.size === 0) {
      const sweepSnapshots: Array<Awaited<ReturnType<typeof getDocs>>> = [];
      try {
        sweepSnapshots.push(
          await getDocs(
            query(
              collection(firestore, FIRESTORE_COLLECTIONS.messages),
              where('conversationId', '==', conversationId),
              where('recipientId', '==', uid),
              orderBy('createdAt', 'desc'),
              limit(250)
            )
          )
        );
      } catch (err) {
        if (isIndexPreconditionError(err)) {
          sweepSnapshots.push(
            await getDocs(
              query(
                collection(firestore, FIRESTORE_COLLECTIONS.messages),
                where('conversationId', '==', conversationId),
                where('recipientId', '==', uid),
                limit(500)
              )
            )
          );
        }
      }

      if (inferredPartnerUid) {
        try {
          sweepSnapshots.push(
            await getDocs(
              query(
                collection(firestore, FIRESTORE_COLLECTIONS.messages),
                where('recipientId', '==', uid),
                where('senderId', '==', inferredPartnerUid),
                limit(500)
              )
            )
          );
        } catch {
          // Ignore optional partner sweep error if index missing
        }
      }

      sweepSnapshots.forEach((snap) => {
        snap.docs.forEach((docSnap) => {
          const data = docSnap.data() as Record<string, unknown>;
          if (!data.read) {
            targetsMap.set(docSnap.id, Boolean(data.delivered));
          }
        });
      });
    }

    const targets = Array.from(targetsMap.entries()).map(([id, delivered]) => ({
      id,
      delivered,
    }));

    if (targets.length === 0) {
      return { succeededIds: [], failedIds: [] };
    }
    return markConversationMessagesRead(targets);
  } catch {
    return { succeededIds: [], failedIds: [`sweep_${conversationId}`] };
  }
}

export async function markAllIncomingMessagesReadInFirestore(
  uid: string
): Promise<MessageReceiptUpdateResult> {
  if (!db || !isAccountVerified(auth?.currentUser) || !uid) {
    return { succeededIds: [], failedIds: [] };
  }
  const firestore = db;
  try {
    let snap;
    try {
      snap = await getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.messages),
          where('recipientId', '==', uid),
          where('read', '==', false),
          limit(500)
        )
      );
    } catch (err) {
      if (!isIndexPreconditionError(err)) throw err;
      try {
        snap = await getDocs(
          query(
            collection(firestore, FIRESTORE_COLLECTIONS.messages),
            where('recipientId', '==', uid),
            orderBy('createdAt', 'desc'),
            limit(500)
          )
        );
      } catch (err2) {
        if (!isIndexPreconditionError(err2)) throw err2;
        snap = await getDocs(
          query(
            collection(firestore, FIRESTORE_COLLECTIONS.messages),
            where('recipientId', '==', uid),
            limit(500)
          )
        );
      }
    }

    const targets = snap.docs
      .map((docSnap) => ({
        id: docSnap.id,
        read: Boolean(docSnap.data().read),
        delivered: Boolean(docSnap.data().delivered),
      }))
      .filter((item) => !item.read)
      .map((item) => ({ id: item.id, delivered: item.delivered }));

    if (targets.length === 0) {
      return { succeededIds: [], failedIds: [] };
    }
    return markConversationMessagesRead(targets);
  } catch {
    return { succeededIds: [], failedIds: [] };
  }
}

export async function deleteDirectMessage(params: {
  conversationId: string;
  messageId: string;
  mediaStoragePath?: string;
  nextLatestMessage?: DirectMessageRecord | null;
}): Promise<void> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.messagingRequiresVerifiedEmail);
  }
  const msgRef = doc(db, FIRESTORE_COLLECTIONS.messages, params.messageId);
  const convRef = doc(db, FIRESTORE_COLLECTIONS.conversations, params.conversationId);
  const batch = writeBatch(db);
  // Keep a tombstone message document (WhatsApp-style) using the existing sender-only
  // ['body', 'updatedAt'] Firestore update rule so both participants see it was deleted.
  batch.update(msgRef, {
    body: DELETED_MESSAGE_SENTINEL,
    updatedAt: serverTimestamp(),
  });

  if (params.nextLatestMessage !== undefined) {
    const deletedPreviewText =
      getTranslations().time.locale.startsWith('pl')
        ? 'Ta wiadomość została usunięta'
        : 'This message was deleted';
    batch.update(convRef, {
      lastMessagePreview: `🚫 ${deletedPreviewText}`,
      lastMessageCiphertext: deleteField(),
      lastMessageIv: deleteField(),
      lastMessageEncrypted: deleteField(),
      lastMessageEncryptionVersion: deleteField(),
      lastMessageKind: deleteField(),
      hiddenBy: [],
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    if (params.mediaStoragePath) {
      void deleteStorageObject(params.mediaStoragePath);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.messages}/${params.messageId}`
    );
  }
}

export async function updateMyChatPresence(params: {
  uid: string;
  isOnline: boolean;
  typingToConversationId?: string | null;
}): Promise<void> {
  if (!db || !isAccountVerified(auth?.currentUser) || auth?.currentUser?.uid !== params.uid) {
    return;
  }
  const presenceRef = doc(db, FIRESTORE_COLLECTIONS.chatPresence, params.uid);
  const payload: Record<string, unknown> = {
    uid: params.uid,
    isOnline: params.isOnline,
    lastActiveAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.typingToConversationId) {
    payload.typingToConversationId = params.typingToConversationId;
    payload.typingUpdatedAt = serverTimestamp();
  }

  try {
    await setDoc(presenceRef, payload);
  } catch {
    // Presence updates are best-effort and must never crash the UI
  }
}

export function subscribeUserPresence(
  partnerUid: string,
  onPresence: (presence: ChatPresenceRecord | null) => void
): Unsubscribe {
  if (!db || !isAccountVerified(auth?.currentUser) || !partnerUid) {
    onPresence(null);
    return () => {};
  }

  const presenceRef = doc(db, FIRESTORE_COLLECTIONS.chatPresence, partnerUid);
  return onSnapshot(
    presenceRef,
    (snap) => {
      if (!snap.exists()) {
        onPresence(null);
        return;
      }
      const d = snap.data();
      onPresence({
        uid: String(d.uid || partnerUid),
        isOnline: Boolean(d.isOnline),
        lastActiveAt: timestampToIso(d.lastActiveAt),
        typingToConversationId:
          typeof d.typingToConversationId === 'string' ? d.typingToConversationId : undefined,
        typingUpdatedAt: d.typingUpdatedAt ? timestampToIso(d.typingUpdatedAt) : undefined,
        updatedAt: timestampToIso(d.updatedAt),
      });
    },
    () => {
      // Blocked or missing presence returns null cleanly
      onPresence(null);
    }
  );
}

export async function saveUserPushToken(uid: string, token: string): Promise<void> {
  if (!db || !isAccountVerified(auth?.currentUser) || auth?.currentUser?.uid !== uid || !token) {
    return;
  }
  const ref = doc(db, FIRESTORE_COLLECTIONS.pushTokens, uid);
  try {
    const existing = await getDoc(ref);
    await setDoc(ref, {
      uid,
      token,
      platform: 'web',
      enabled: true,
      createdAt: existing.exists() ? existing.data().createdAt || serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${FIRESTORE_COLLECTIONS.pushTokens}/${uid}`
    );
  }
}

export async function removeUserPushToken(uid: string): Promise<void> {
  if (!db || !isAccountVerified(auth?.currentUser) || auth?.currentUser?.uid !== uid) {
    return;
  }
  const ref = doc(db, FIRESTORE_COLLECTIONS.pushTokens, uid);
  try {
    await deleteDoc(ref);
  } catch {
    // Non-fatal if token doc doesn't exist
  }
}

export async function fetchExploreDiscovery(params: {
  viewerUid: string;
  savedSet: Set<string>;
  savedClipsSet?: Set<string>;
  likedSet: Set<string>;
  clipVotedSet?: Set<string>;
  followingSet: Set<string>;
  hiddenAuthorIds: Set<string>;
}): Promise<ExploreDiscoveryResult> {
  if (!db) {
    return { posts: [], clips: [], creators: [], trendingTags: [] };
  }

  const firestore = db;

  const fetchSpacePostsSnap = async () => {
    try {
      return await getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.posts),
          where('visibility', '==', 'space'),
          orderBy('createdAt', 'desc'),
          limit(120)
        )
      );
    } catch (err) {
      if (isIndexPreconditionError(err)) {
        return getDocs(
          query(
            collection(firestore, FIRESTORE_COLLECTIONS.posts),
            where('visibility', '==', 'space'),
            limit(120)
          )
        );
      }
      throw err;
    }
  };

  const fetchSpaceClipsSnap = async () => {
    try {
      return await getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.clips),
          where('visibility', '==', 'space'),
          orderBy('createdAt', 'desc'),
          limit(150)
        )
      );
    } catch (err) {
      if (isIndexPreconditionError(err)) {
        return getDocs(
          query(
            collection(firestore, FIRESTORE_COLLECTIONS.clips),
            where('visibility', '==', 'space'),
            limit(150)
          )
        );
      }
      throw err;
    }
  };

  const fetchTopUsersSnap = async () => {
    try {
      return await getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.users),
          where('ageConfirmed', '==', true),
          orderBy('followersCount', 'desc'),
          limit(60)
        )
      );
    } catch (err) {
      if (isIndexPreconditionError(err)) {
        return getDocs(
          query(
            collection(firestore, FIRESTORE_COLLECTIONS.users),
            where('ageConfirmed', '==', true),
            limit(60)
          )
        );
      }
      throw err;
    }
  };

  const [postsSnap, clipsSnap, usersSnap] = await Promise.all([
    fetchSpacePostsSnap().catch((error) => {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.posts);
    }),
    fetchSpaceClipsSnap().catch((error) => {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.clips);
    }),
    fetchTopUsersSnap().catch((error) => {
      handleFirestoreError(error, OperationType.LIST, FIRESTORE_COLLECTIONS.users);
    }),
  ]);

  const privateAuthorIds = new Set<string>();
  const creators: UserProfile[] = [];

  usersSnap.forEach((docSnap) => {
    const mapped = mapDocToUserProfile(
      docSnap.id,
      docSnap.data() as Record<string, unknown>
    );
    primeUserProfileCache(mapped);
    if (mapped.isPrivate) {
      privateAuthorIds.add(mapped.uid);
    }
    if (
      mapped.uid !== params.viewerUid &&
      !params.hiddenAuthorIds.has(mapped.uid) &&
      mapped.discoverable !== false
    ) {
      creators.push(mapped);
    }
  });

  const canDisplayPublicAuthor = (authorId: string): boolean => {
    if (authorId === params.viewerUid) return true;
    if (params.hiddenAuthorIds.has(authorId)) return false;
    if (privateAuthorIds.has(authorId) && !params.followingSet.has(authorId)) {
      return false;
    }
    return true;
  };

  const posts: VibeItem[] = [];
  postsSnap.forEach((docSnap) => {
    const item = mapPostDocToVibeItem(
      docSnap.id,
      docSnap.data() as Record<string, unknown>,
      params.savedSet,
      params.likedSet
    );
    if (
      canDisplayPublicAuthor(item.authorId) &&
      (item.authorId === params.viewerUid || item.moderationStatus !== 'hidden')
    ) {
      posts.push(item);
    }
  });

  const clips: VibeItem[] = [];
  clipsSnap.forEach((docSnap) => {
    const item = mapClipDocToVibeItem(
      docSnap.id,
      docSnap.data() as Record<string, unknown>,
      params.clipVotedSet,
      params.savedClipsSet
    );
    if (!canDisplayPublicAuthor(item.authorId)) return;
    if (item.authorId !== params.viewerUid && item.moderationStatus === 'hidden') return;
    clips.push(item);
  });

  // Transparent & privacy-safe trending tag aggregation solely from visible public posts
  const tagAgg = new Map<
    string,
    { count: number; moodCounts: Partial<Record<VibeMood, number>> }
  >();

  posts.forEach((post) => {
    const uniquePostTags = new Set(
      post.hashtags
        .map((raw) => raw.trim().toLowerCase().replace(/^#+/, ''))
        .filter((tag) => tag.length >= 2 && tag.length <= 32)
    );
    uniquePostTags.forEach((tag) => {
      const current = tagAgg.get(tag) ?? { count: 0, moodCounts: {} };
      current.count += 1;
      current.moodCounts[post.mood] = (current.moodCounts[post.mood] ?? 0) + 1;
      tagAgg.set(tag, current);
    });
  });

  const trendingTags: TrendingTagItem[] = Array.from(tagAgg.entries())
    .map(([tag, info]) => {
      let dominantMood: VibeMood = 'Chill';
      let maxMoodCount = -1;
      (Object.entries(info.moodCounts) as [VibeMood, number][]).forEach(
        ([m, cnt]) => {
          if (cnt > maxMoodCount) {
            maxMoodCount = cnt;
            dominantMood = m;
          }
        }
      );
      return {
        tag,
        count: info.count,
        dominantMood,
      };
    })
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, 12);

  creators.sort((a, b) => {
    const aUnfollowed = params.followingSet.has(a.uid) ? 1 : 0;
    const bUnfollowed = params.followingSet.has(b.uid) ? 1 : 0;
    if (aUnfollowed !== bUnfollowed) return aUnfollowed - bUnfollowed;
    return (b.followersCount ?? 0) + (b.postsCount ?? 0) - ((a.followersCount ?? 0) + (a.postsCount ?? 0));
  });

  posts.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  clips.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return {
    posts,
    clips,
    creators,
    trendingTags,
  };
}

export async function getAuthorPrivacyPolicies(authorUid: string): Promise<{
  commentPolicy: CommentPolicy;
  interactionPolicy: InteractionPolicy;
}> {
  if (!db || !authorUid) {
    return { commentPolicy: 'everyone', interactionPolicy: 'everyone' };
  }
  try {
    const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.users, authorUid));
    if (!snap.exists()) {
      return { commentPolicy: 'everyone', interactionPolicy: 'everyone' };
    }
    const data = snap.data() as Record<string, unknown>;
    return {
      commentPolicy: parseCommentPolicy(data.commentPolicy),
      interactionPolicy: parseInteractionPolicy(data.interactionPolicy),
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.users}/${authorUid}`
    );
  }
}

function mapReportDocToRecord(docSnap: QueryDocumentSnapshot<DocumentData>): UserReportRecord {
  const d = docSnap.data();
  const rawStatus = d.status;
  const status: UserReportRecord['status'] =
    rawStatus === 'reviewing' ||
    rawStatus === 'resolved' ||
    rawStatus === 'dismissed'
      ? rawStatus
      : 'open';

  return {
    id: docSnap.id,
    reporterId: typeof d.reporterId === 'string' ? d.reporterId : undefined,
    targetType: parseReportTargetType(d.targetType),
    targetId: String(d.targetId || ''),
    targetAuthorId:
      typeof d.targetAuthorId === 'string' ? d.targetAuthorId : undefined,
    targetLabel: typeof d.targetLabel === 'string' ? d.targetLabel : undefined,
    targetSnippet:
      typeof d.targetSnippet === 'string' ? d.targetSnippet : undefined,
    screeningFlag:
      typeof d.screeningFlag === 'string' ? d.screeningFlag : undefined,
    reason: parseReportReason(d.reason),
    details: typeof d.details === 'string' ? d.details : '',
    status,
    reviewedBy: typeof d.reviewedBy === 'string' ? d.reviewedBy : undefined,
    resolutionNote:
      typeof d.resolutionNote === 'string' ? d.resolutionNote : undefined,
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
}

export async function listUserReports(uid: string): Promise<UserReportRecord[]> {
  if (!db) return [];
  const firestore = db;

  const mapSnap = (docs: QueryDocumentSnapshot<DocumentData>[]): UserReportRecord[] =>
    docs
      .map(mapReportDocToRecord)
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

  try {
    const snap = await getDocs(
      query(
        collection(firestore, FIRESTORE_COLLECTIONS.reports),
        where('reporterId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(40)
      )
    );
    return mapSnap(snap.docs);
  } catch (err) {
    if (isIndexPreconditionError(err)) {
      try {
        const fallbackSnap = await getDocs(
          query(
            collection(firestore, FIRESTORE_COLLECTIONS.reports),
            where('reporterId', '==', uid),
            limit(40)
          )
        );
        return mapSnap(fallbackSnap.docs);
      } catch (fallbackErr) {
        handleFirestoreError(
          fallbackErr,
          OperationType.LIST,
          FIRESTORE_COLLECTIONS.reports
        );
      }
    }
    handleFirestoreError(err, OperationType.LIST, FIRESTORE_COLLECTIONS.reports);
  }
}

function serializeFirestoreValue(value: unknown): unknown {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(serializeFirestoreValue);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = serializeFirestoreValue(v);
    }
    return out;
  }
  return value;
}

export async function exportUserAccountData(
  uid: string
): Promise<Record<string, unknown>> {
  const t = getTranslations();
  if (!db) throw new Error(t.errors.firestoreNotInitialized);
  const firestore = db;

  const mapDocs = (docs: QueryDocumentSnapshot<DocumentData>[]) =>
    docs.map((docSnap) => ({
      id: docSnap.id,
      ...(serializeFirestoreValue(docSnap.data()) as Record<string, unknown>),
    }));

  try {
    const [
      userSnap,
      privateSnap,
      settingsSnap,
      postsSnap,
      clipsSnap,
      savedSnap,
      savedClipsSnap,
      collectionsSnap,
      blockedSnap,
      followingSnap,
      followersSnap,
      reportsSnap,
      clipDraftsSnap,
      clipPollsSnap,
      momentsSnap,
    ] = await Promise.all([
      getDoc(doc(firestore, FIRESTORE_COLLECTIONS.users, uid)),
      getDoc(doc(firestore, FIRESTORE_COLLECTIONS.users, uid, 'private', 'info')).catch(
        () => null
      ),
      getDoc(doc(firestore, FIRESTORE_COLLECTIONS.userSettings, uid)),
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.posts),
          where('authorId', '==', uid),
          limit(500)
        )
      ),
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.clips),
          where('authorId', '==', uid),
          limit(300)
        )
      ),
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.savedPosts),
          where('userId', '==', uid),
          limit(500)
        )
      ),
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.savedClips),
          where('userId', '==', uid),
          limit(500)
        )
      ).catch(() => ({ docs: [] })),
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.collections),
          where('ownerId', '==', uid),
          limit(200)
        )
      ),
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.blockedUsers),
          where('blockerId', '==', uid),
          limit(200)
        )
      ),
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.follows),
          where('followerId', '==', uid),
          limit(500)
        )
      ),
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.follows),
          where('targetUserId', '==', uid),
          limit(500)
        )
      ),
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.reports),
          where('reporterId', '==', uid),
          limit(200)
        )
      ),
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.clipDrafts),
          where('ownerId', '==', uid),
          limit(100)
        )
      ).catch(() => ({ docs: [] })),
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.clipPolls),
          where('authorId', '==', uid),
          limit(200)
        )
      ).catch(() => ({ docs: [] })),
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.moments),
          where('authorId', '==', uid),
          limit(200)
        )
      ).catch(() => ({ docs: [] })),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      app: 'Vibely',
      uid,
      profile: userSnap.exists() ? serializeFirestoreValue(userSnap.data()) : null,
      privateAccountInfo:
        privateSnap && privateSnap.exists()
          ? serializeFirestoreValue(privateSnap.data())
          : null,
      settings: settingsSnap.exists()
        ? serializeFirestoreValue(settingsSnap.data())
        : null,
      posts: mapDocs(postsSnap.docs),
      clips: mapDocs(clipsSnap.docs),
      moments: mapDocs(momentsSnap.docs),
      clipDrafts: mapDocs(clipDraftsSnap.docs),
      clipPolls: mapDocs(clipPollsSnap.docs),
      savedPosts: mapDocs(savedSnap.docs),
      savedClips: mapDocs(savedClipsSnap.docs),
      collections: mapDocs(collectionsSnap.docs),
      blockedUsers: mapDocs(blockedSnap.docs),
      following: mapDocs(followingSnap.docs),
      followers: mapDocs(followersSnap.docs),
      reports: mapDocs(reportsSnap.docs),
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${FIRESTORE_COLLECTIONS.users}/${uid}`
    );
  }
}

// ---------------------------------------------------------------------------
// Server-Verified Staff Roles & Moderation Queue / Audit Log
// ---------------------------------------------------------------------------

const BOOTSTRAP_ADMIN_EMAIL_SHA256 =
  '04445e812f51ec25d0a509e304a7011abffbed64e1fb5b6a8e3fb11350c027bb';

async function isBootstrapAdminEmail(normalizedEmail: string): Promise<boolean> {
  if (!normalizedEmail || typeof window === 'undefined' || !window.crypto?.subtle) {
    return false;
  }
  try {
    const digest = await window.crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(normalizedEmail)
    );
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return hex === BOOTSTRAP_ADMIN_EMAIL_SHA256;
  } catch {
    return false;
  }
}

export async function checkStaffRole(
  uid: string,
  email?: string | null
): Promise<StaffRoleInfo> {
  if (!db || !auth?.currentUser || !auth.currentUser.emailVerified) {
    return { isAdmin: false, isModerator: false, canModerate: false };
  }

  const normalizedEmail = (email || auth.currentUser.email || '').trim().toLowerCase();
  const isBootstrapAdmin = await isBootstrapAdminEmail(normalizedEmail);

  let hasAdminDoc = false;
  let hasModDoc = false;

  try {
    const adminSnap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.admins, uid));
    hasAdminDoc = adminSnap.exists();
  } catch {
    hasAdminDoc = false;
  }

  try {
    const modSnap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.moderators, uid));
    hasModDoc = modSnap.exists();
  } catch {
    hasModDoc = false;
  }

  const isAdmin = isBootstrapAdmin || hasAdminDoc;
  const isModerator = isAdmin || hasModDoc;
  return {
    isAdmin,
    isModerator,
    canModerate: isAdmin || isModerator,
  };
}

export async function listModerationQueue(
  statusFilter?: 'all' | UserReportRecord['status']
): Promise<UserReportRecord[]> {
  if (!db || !auth?.currentUser?.emailVerified) return [];
  const firestore = db;

  const filterAndSort = (docs: QueryDocumentSnapshot<DocumentData>[]) => {
    const mapped = docs.map(mapReportDocToRecord);
    const filtered =
      statusFilter && statusFilter !== 'all'
        ? mapped.filter((r) => r.status === statusFilter)
        : mapped;
    return filtered.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  };

  try {
    const snap = await getDocs(
      query(
        collection(firestore, FIRESTORE_COLLECTIONS.reports),
        orderBy('createdAt', 'desc'),
        limit(150)
      )
    );
    return filterAndSort(snap.docs);
  } catch (err) {
    if (isIndexPreconditionError(err)) {
      const fallbackSnap = await getDocs(
        query(collection(firestore, FIRESTORE_COLLECTIONS.reports), limit(150))
      );
      return filterAndSort(fallbackSnap.docs);
    }
    handleFirestoreError(err, OperationType.LIST, FIRESTORE_COLLECTIONS.reports);
  }
}

export async function listModerationAuditLogs(): Promise<ModerationActionRecord[]> {
  if (!db || !auth?.currentUser?.emailVerified) return [];
  const firestore = db;

  const parseAction = (raw: unknown): ModerationActionType => {
    if (
      raw === 'warn' ||
      raw === 'restrict' ||
      raw === 'hide' ||
      raw === 'limit' ||
      raw === 'restore' ||
      raw === 'ban' ||
      raw === 'unban' ||
      raw === 'delete_content'
    ) {
      return raw;
    }
    return 'dismiss';
  };

  const mapDocs = (docs: QueryDocumentSnapshot<DocumentData>[]): ModerationActionRecord[] =>
    docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          reportId: typeof d.reportId === 'string' ? d.reportId : undefined,
          targetType: parseReportTargetType(d.targetType),
          targetId: String(d.targetId || ''),
          targetAuthorId:
            typeof d.targetAuthorId === 'string' ? d.targetAuthorId : undefined,
          action: parseAction(d.action),
          moderatorId: String(d.moderatorId || ''),
          actorRole:
            d.actorRole === 'admin' || d.actorRole === 'moderator'
              ? d.actorRole
              : undefined,
          notes: typeof d.notes === 'string' ? d.notes : '',
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt),
        };
      })
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

  try {
    const snap = await getDocs(
      query(
        collection(firestore, FIRESTORE_COLLECTIONS.moderation),
        orderBy('createdAt', 'desc'),
        limit(150)
      )
    );
    return mapDocs(snap.docs);
  } catch (err) {
    if (isIndexPreconditionError(err)) {
      const fallbackSnap = await getDocs(
        query(collection(firestore, FIRESTORE_COLLECTIONS.moderation), limit(150))
      );
      return mapDocs(fallbackSnap.docs);
    }
    handleFirestoreError(err, OperationType.LIST, FIRESTORE_COLLECTIONS.moderation);
  }
}

export interface ModerationTargetPreview {
  exists: boolean;
  targetType: ReportTargetType;
  targetId: string;
  authorId?: string;
  authorHandle?: string;
  authorName?: string;
  title?: string;
  body?: string;
  visibility?: string;
  moderationStatus?: ModerationStatus;
  safetyStatus?: UserSafetyStatus;
}

export async function fetchModerationTargetPreview(
  targetType: ReportTargetType,
  targetId: string
): Promise<ModerationTargetPreview> {
  if (!db || !targetId) {
    return { exists: false, targetType, targetId };
  }
  if (targetType === 'security') {
    return {
      exists: true,
      targetType,
      targetId,
      title: 'Platform Safety / Security Incident',
      body: targetId,
    };
  }

  const colMap: Record<Exclude<ReportTargetType, 'security'>, string> = {
    post: FIRESTORE_COLLECTIONS.posts,
    clip: FIRESTORE_COLLECTIONS.clips,
    moment: FIRESTORE_COLLECTIONS.moments,
    comment: FIRESTORE_COLLECTIONS.comments,
    poll: FIRESTORE_COLLECTIONS.clipPolls,
    user: FIRESTORE_COLLECTIONS.users,
    message: FIRESTORE_COLLECTIONS.messages,
  };

  try {
    let snap = await getDoc(doc(db, colMap[targetType], targetId));
    if (!snap.exists() && targetType === 'comment') {
      snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.clipComments, targetId));
    }
    if (!snap.exists()) {
      return { exists: false, targetType, targetId };
    }
    const d = snap.data() as Record<string, unknown>;
    if (targetType === 'user') {
      return {
        exists: true,
        targetType,
        targetId,
        authorId: targetId,
        authorHandle: String(d.handle || ''),
        authorName: String(d.displayName || ''),
        body: String(d.bio || ''),
        safetyStatus: parseUserSafetyStatus(d.safetyStatus),
      };
    }
    if (targetType === 'message') {
      return {
        exists: true,
        targetType,
        targetId,
        authorId: String(d.senderId || ''),
        body: String(d.body || ''),
      };
    }
    if (targetType === 'poll') {
      const opts = Array.isArray(d.options)
        ? d.options
            .map((o) => (o && typeof o === 'object' ? String((o as Record<string, unknown>).label || '') : ''))
            .filter(Boolean)
            .join(' / ')
        : '';
      return {
        exists: true,
        targetType,
        targetId,
        authorId: String(d.authorId || ''),
        title: String(d.question || 'Clip Poll'),
        body: opts,
        moderationStatus: parseModerationStatus(d.moderationStatus),
      };
    }
    return {
      exists: true,
      targetType,
      targetId,
      authorId: String(d.authorId || ''),
      authorHandle: String(d.authorHandle || ''),
      authorName: String(d.authorName || ''),
      title: typeof d.title === 'string' ? d.title : undefined,
      body: String(d.content ?? d.description ?? d.text ?? ''),
      visibility: typeof d.visibility === 'string' ? d.visibility : undefined,
      moderationStatus: parseModerationStatus(d.moderationStatus),
    };
  } catch {
    return { exists: false, targetType, targetId };
  }
}

export async function updateReportStatusByModerator(
  reportId: string,
  moderatorUid: string,
  status: UserReportRecord['status'],
  note?: string
): Promise<void> {
  const t = getTranslations();
  if (!db || !auth?.currentUser?.emailVerified) {
    throw new Error(t.errors.verifyEmailToInteract);
  }
  const safeNote = note?.trim().slice(0, 1000);
  try {
    await updateDoc(doc(db, FIRESTORE_COLLECTIONS.reports, reportId), {
      status,
      reviewedBy: moderatorUid,
      ...(safeNote ? { resolutionNote: safeNote } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.reports}/${reportId}`
    );
  }
}

export async function executeModerationDecision(params: {
  moderatorUid: string;
  report?: UserReportRecord;
  targetType: ReportTargetType;
  targetId: string;
  action: ModerationActionType;
  notes: string;
  targetAuthorId?: string;
}): Promise<ModerationActionRecord> {
  const t = getTranslations();
  if (!db || !auth?.currentUser?.emailVerified) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  const safeNote = params.notes.trim().slice(0, 1000);
  const safeTargetId =
    params.targetId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'target';
  const modId = makeDocId('mod');
  const batch = writeBatch(db);

  let resolvedAuthorId = params.targetAuthorId;

  if (
    (params.targetType === 'post' ||
      params.targetType === 'clip' ||
      params.targetType === 'moment') &&
    (params.action === 'hide' || params.action === 'limit' || params.action === 'restore')
  ) {
    const col =
      params.targetType === 'clip'
        ? FIRESTORE_COLLECTIONS.clips
        : params.targetType === 'moment'
        ? FIRESTORE_COLLECTIONS.moments
        : FIRESTORE_COLLECTIONS.posts;
    const targetRef = doc(db, col, safeTargetId);
    const snap = await getDoc(targetRef).catch(() => null);
    if (snap?.exists()) {
      const data = snap.data() as Record<string, unknown>;
      if (!resolvedAuthorId && typeof data.authorId === 'string') {
        resolvedAuthorId = data.authorId;
      }
      const currentVis = typeof data.visibility === 'string' ? data.visibility : 'space';
      const prevVis =
        typeof data.previousVisibility === 'string' ? data.previousVisibility : undefined;

      if (params.action === 'hide') {
        batch.update(targetRef, {
          moderationStatus: 'hidden',
          previousVisibility: prevVis || currentVis,
          visibility: 'draft',
          sensitiveReason: (safeNote || 'hidden_by_moderator').slice(0, 160),
          moderatedAt: serverTimestamp(),
          moderatedBy: params.moderatorUid,
          updatedAt: serverTimestamp(),
        });
      } else if (params.action === 'limit') {
        batch.update(targetRef, {
          moderationStatus: 'limited',
          sensitiveReason: (safeNote || 'limited_by_moderator').slice(0, 160),
          moderatedAt: serverTimestamp(),
          moderatedBy: params.moderatorUid,
          updatedAt: serverTimestamp(),
        });
      } else {
        const restoredVisibility =
          prevVis && prevVis !== 'draft'
            ? prevVis
            : currentVis === 'draft' && prevVis
            ? prevVis
            : currentVis === 'draft'
            ? 'space'
            : currentVis;
        batch.update(targetRef, {
          moderationStatus: 'active',
          visibility: restoredVisibility,
          previousVisibility: deleteField(),
          sensitiveReason: deleteField(),
          moderatedAt: serverTimestamp(),
          moderatedBy: params.moderatorUid,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } else if (
    (params.targetType === 'comment' || params.targetType === 'poll') &&
    (params.action === 'hide' || params.action === 'limit' || params.action === 'restore')
  ) {
    let targetRef = doc(
      db,
      params.targetType === 'poll'
        ? FIRESTORE_COLLECTIONS.clipPolls
        : FIRESTORE_COLLECTIONS.comments,
      safeTargetId
    );
    let snap = await getDoc(targetRef).catch(() => null);
    if (!snap?.exists() && params.targetType === 'comment') {
      targetRef = doc(db, FIRESTORE_COLLECTIONS.clipComments, safeTargetId);
      snap = await getDoc(targetRef).catch(() => null);
    }
    if (snap?.exists()) {
      const data = snap.data() as Record<string, unknown>;
      if (!resolvedAuthorId && typeof data.authorId === 'string') {
        resolvedAuthorId = data.authorId;
      }
      batch.update(targetRef, {
        moderationStatus:
          params.action === 'hide'
            ? 'hidden'
            : params.action === 'limit'
            ? 'limited'
            : 'active',
        sensitiveReason:
          params.action === 'restore'
            ? deleteField()
            : (safeNote || 'moderated_by_staff').slice(0, 160),
        moderatedAt: serverTimestamp(),
        moderatedBy: params.moderatorUid,
        updatedAt: serverTimestamp(),
      });
    }
  }

  const userTargetId =
    params.targetType === 'user' ? safeTargetId : resolvedAuthorId;
  if (
    userTargetId &&
    userTargetId !== params.moderatorUid &&
    (params.action === 'warn' ||
      params.action === 'ban' ||
      (params.targetType === 'user' && params.action === 'restore'))
  ) {
    const adminDocSnap = await getDoc(
      doc(db, FIRESTORE_COLLECTIONS.admins, userTargetId)
    ).catch(() => null);
    if (!adminDocSnap?.exists()) {
      const userRef = doc(db, FIRESTORE_COLLECTIONS.users, userTargetId);
      const userSnap = await getDoc(userRef).catch(() => null);
      if (userSnap?.exists()) {
        const currentWarnings = Number(userSnap.data()?.warningCount || 0);
        if (params.action === 'warn') {
          batch.update(userRef, {
            safetyStatus:
              userSnap.data()?.safetyStatus === 'banned'
                ? 'banned'
                : userSnap.data()?.safetyStatus === 'restricted'
                ? 'restricted'
                : 'warned',
            warningCount: currentWarnings + 1,
            safetyReason: (safeNote || 'community_guidelines_warning').slice(0, 300),
            safetyUpdatedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else if (params.action === 'ban') {
          batch.update(userRef, {
            safetyStatus: 'banned',
            warningCount: currentWarnings,
            safetyReason: (safeNote || 'account_suspended_by_moderation').slice(0, 300),
            safetyUpdatedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(userRef, {
            safetyStatus: 'good',
            warningCount: currentWarnings,
            safetyReason: deleteField(),
            safetyUpdatedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    }
  }

  if (params.report) {
    const nextReportStatus: UserReportRecord['status'] =
      params.action === 'dismiss' ? 'dismissed' : 'resolved';
    batch.update(doc(db, FIRESTORE_COLLECTIONS.reports, params.report.id), {
      status: nextReportStatus,
      reviewedBy: params.moderatorUid,
      ...(safeNote ? { resolutionNote: safeNote } : {}),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, FIRESTORE_COLLECTIONS.moderation, modId), {
    ...(params.report ? { reportId: params.report.id } : {}),
    targetType: params.targetType,
    targetId: safeTargetId,
    action: params.action,
    moderatorId: params.moderatorUid,
    ...(safeNote ? { notes: safeNote } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${FIRESTORE_COLLECTIONS.moderation}/${modId}`
    );
  }

  if (
    resolvedAuthorId &&
    resolvedAuthorId !== params.moderatorUid &&
    (params.action === 'warn' ||
      params.action === 'hide' ||
      params.action === 'limit' ||
      params.action === 'ban')
  ) {
    const notifTitle =
      params.action === 'ban'
        ? t.safety.notifAccountBanned
        : params.action === 'warn'
        ? t.safety.notifAccountWarned
        : params.action === 'hide'
        ? t.safety.notifContentHidden
        : t.safety.notifContentLimited;
    try {
      await setDoc(doc(db, FIRESTORE_COLLECTIONS.notifications, makeDocId('notif')), {
        recipientId: resolvedAuthorId,
        actorId: params.moderatorUid,
        actorName: 'Vibely Safety',
        type: 'system',
        entityType: 'system',
        ...(safeNote ? { previewText: safeNote.slice(0, 240) } : {}),
        title: notifTitle.slice(0, 160),
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal if recipient user doc was deleted
    }
  }

  const nowIso = new Date().toISOString();
  return {
    id: modId,
    reportId: params.report?.id,
    targetType: params.targetType,
    targetId: safeTargetId,
    action: params.action,
    moderatorId: params.moderatorUid,
    notes: safeNote,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function listModerators(): Promise<ModeratorRoleRecord[]> {
  if (!db || !auth?.currentUser?.emailVerified) return [];
  try {
    const snap = await getDocs(
      query(collection(db, FIRESTORE_COLLECTIONS.moderators), limit(50))
    );
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        uid: String(d.uid || docSnap.id),
        handle: String(d.handle || 'moderator'),
        displayName: String(d.displayName || 'Moderator'),
        assignedBy: String(d.assignedBy || ''),
        createdAt: timestampToIso(d.createdAt),
      };
    });
  } catch {
    return [];
  }
}

export async function grantModeratorByHandleOrUid(
  adminUid: string,
  identifier: string
): Promise<ModeratorRoleRecord> {
  const t = getTranslations();
  if (!db || !auth?.currentUser?.emailVerified) {
    throw new Error(t.errors.verifyEmailToInteract);
  }
  const clean = identifier.trim();
  if (!clean) {
    throw new Error(t.safety.modGrantNotFound);
  }

  let resolved = await getProfileByUidOrHandle({
    handle: clean.startsWith('@') ? clean : undefined,
    uid: !clean.startsWith('@') && clean.length >= 20 ? clean : undefined,
  });
  if (!resolved.profile) {
    resolved = await getProfileByUidOrHandle({ handle: clean });
  }
  if (!resolved.profile) {
    throw new Error(t.safety.modGrantNotFound);
  }

  const target = resolved.profile;
  const modRef = doc(db, FIRESTORE_COLLECTIONS.moderators, target.uid);
  const payload = {
    uid: target.uid,
    handle: sanitizeHandle(target.handle, target.uid),
    displayName: target.displayName.trim().slice(0, 60) || 'Moderator',
    assignedBy: adminUid,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(modRef, payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.moderators}/${target.uid}`
    );
  }

  return {
    uid: target.uid,
    handle: payload.handle,
    displayName: payload.displayName,
    assignedBy: adminUid,
    createdAt: new Date().toISOString(),
  };
}

export async function revokeModeratorRole(uid: string): Promise<void> {
  const t = getTranslations();
  if (!db || !auth?.currentUser?.emailVerified) {
    throw new Error(t.errors.verifyEmailToInteract);
  }
  try {
    await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.moderators, uid));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.moderators}/${uid}`
    );
  }
}

// ---------------------------------------------------------------------------
// Daily Vibe Prompt Responses & History (Owner-only entries + Public replies)
// ---------------------------------------------------------------------------

export async function listDailyVibeEntries(uid: string): Promise<DailyVibeEntry[]> {
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.dailyVibeEntries),
        where('userId', '==', uid),
        limit(60)
      )
    );
    return snap.docs
      .map((docSnap): DailyVibeEntry => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: String(d.userId || uid),
          promptId: String(d.promptId || ''),
          promptDate: String(d.promptDate || ''),
          promptTitle: String(d.promptTitle || ''),
          status: d.status === 'skipped' ? 'skipped' : 'answered',
          postId: typeof d.postId === 'string' ? d.postId : undefined,
          notePreview: typeof d.notePreview === 'string' ? d.notePreview : undefined,
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt),
        };
      })
      .sort((a, b) => b.promptDate.localeCompare(a.promptDate));
  } catch {
    return [];
  }
}

export async function saveDailyVibeEntry(params: {
  uid: string;
  promptId: string;
  promptDate: string;
  promptTitle: string;
  status: 'answered' | 'skipped';
  postId?: string;
  notePreview?: string;
}): Promise<DailyVibeEntry> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  const safePromptId =
    params.promptId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'prompt';
  const safeDate = params.promptDate.trim().slice(0, 10);
  const safeTitle = params.promptTitle.trim().slice(0, 120) || 'Daily Vibe';
  const safePostId = params.postId?.trim().slice(0, 128);
  const safePreview = params.notePreview?.trim().slice(0, 200);
  const entryId = `${params.uid}_${safeDate}`;
  const entryRef = doc(db, FIRESTORE_COLLECTIONS.dailyVibeEntries, entryId);

  const existingSnap = await getDoc(entryRef).catch(() => null);
  const nowIso = new Date().toISOString();

  if (existingSnap?.exists()) {
    try {
      await updateDoc(entryRef, {
        promptId: safePromptId,
        promptTitle: safeTitle,
        status: params.status,
        postId: safePostId ? safePostId : deleteField(),
        notePreview: safePreview ? safePreview : deleteField(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${FIRESTORE_COLLECTIONS.dailyVibeEntries}/${entryId}`
      );
    }

    return {
      id: entryId,
      userId: params.uid,
      promptId: safePromptId,
      promptDate: safeDate,
      promptTitle: safeTitle,
      status: params.status,
      postId: safePostId,
      notePreview: safePreview,
      createdAt: timestampToIso(existingSnap.data()?.createdAt),
      updatedAt: nowIso,
    };
  }

  try {
    await setDoc(entryRef, {
      userId: params.uid,
      promptId: safePromptId,
      promptDate: safeDate,
      promptTitle: safeTitle,
      status: params.status,
      ...(safePostId ? { postId: safePostId } : {}),
      ...(safePreview ? { notePreview: safePreview } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.dailyVibeEntries}/${entryId}`
    );
  }

  return {
    id: entryId,
    userId: params.uid,
    promptId: safePromptId,
    promptDate: safeDate,
    promptTitle: safeTitle,
    status: params.status,
    postId: safePostId,
    notePreview: safePreview,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function listDailyVibeCommunityResponses(params: {
  dateKey: string;
  uid: string;
  savedSet: Set<string>;
  likedSet: Set<string>;
  hiddenAuthorIds: Set<string>;
}): Promise<VibeItem[]> {
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.posts),
        where('visibility', '==', 'space'),
        where('dailyVibeDate', '==', params.dateKey),
        limit(24)
      )
    );
    return snap.docs
      .map((d) =>
        mapPostDocToVibeItem(
          d.id,
          d.data() as Record<string, unknown>,
          params.savedSet,
          params.likedSet
        )
      )
      .filter((item) => {
        if (item.authorId === params.uid) return true;
        if (params.hiddenAuthorIds.has(item.authorId)) return false;
        if (item.moderationStatus === 'hidden') return false;
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// VibeClips Studio Drafts & Interactive Clip Polls
// ---------------------------------------------------------------------------

function sanitizePollConfig(raw: unknown): StudioPollConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const p = raw as Record<string, unknown>;
  const rawOptions = Array.isArray(p.options) ? p.options : [];
  const options: StudioPollOption[] = rawOptions
    .slice(0, 4)
    .map((o, idx): StudioPollOption => {
      const label =
        o && typeof o === 'object' && typeof (o as Record<string, unknown>).label === 'string'
          ? String((o as Record<string, unknown>).label).slice(0, 60)
          : '';
      return {
        id: `opt_${idx}` as StudioPollOptionId,
        label,
      };
    });
  while (options.length < 2) {
    options.push({
      id: `opt_${options.length}` as StudioPollOptionId,
      label: '',
    });
  }
  const sanitizeHex = (v: unknown): string | undefined =>
    typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v.trim()) ? v.trim().slice(0, 24) : undefined;
  const customBgHex = sanitizeHex(p.customBgHex);
  const customAccentHex = sanitizeHex(p.customAccentHex);
  const customTextHex = sanitizeHex(p.customTextHex);
  const cardOpacity =
    typeof p.cardOpacity === 'number' && Number.isFinite(p.cardOpacity)
      ? Math.min(1, Math.max(0.4, Number(p.cardOpacity.toFixed(2))))
      : undefined;
  const cardRadius =
    p.cardRadius === 'soft' || p.cardRadius === 'sharp' || p.cardRadius === 'pill'
      ? p.cardRadius
      : undefined;
  const showResultsAlways =
    typeof p.showResultsAlways === 'boolean' ? p.showResultsAlways : undefined;

  return {
    enabled: Boolean(p.enabled),
    question: typeof p.question === 'string' ? p.question.slice(0, 140) : '',
    options,
    styleVariant:
      p.styleVariant === 'solid' ||
      p.styleVariant === 'neon-border' ||
      p.styleVariant === 'minimal'
        ? p.styleVariant
        : 'glass',
    accentColor: parseAccentColor(p.accentColor),
    ...(customBgHex ? { customBgHex } : {}),
    ...(customAccentHex ? { customAccentHex } : {}),
    ...(customTextHex ? { customTextHex } : {}),
    ...(cardOpacity !== undefined ? { cardOpacity } : {}),
    ...(cardRadius ? { cardRadius } : {}),
    ...(showResultsAlways !== undefined ? { showResultsAlways } : {}),
    posX: typeof p.posX === 'number' ? Math.min(95, Math.max(5, Math.round(p.posX))) : 50,
    posY: typeof p.posY === 'number' ? Math.min(95, Math.max(5, Math.round(p.posY))) : 52,
    startTime: typeof p.startTime === 'number' ? Math.max(0, Number(p.startTime.toFixed(2))) : 0,
    endTime:
      typeof p.endTime === 'number' ? Math.max(0.5, Math.min(300, Number(p.endTime.toFixed(2)))) : 10,
  };
}

function mapDocToClipDraft(id: string, d: Record<string, unknown>): ClipDraft {
  return {
    id,
    ownerId: String(d.ownerId || ''),
    title: String(d.title || ''),
    description: String(d.description || ''),
    mood: normalizeVibeMood(d.mood),
    visibility:
      d.visibility === 'followers' || d.visibility === 'draft' ? d.visibility : 'space',
    backdropVariant:
      d.backdropVariant === 'none' ||
      d.backdropVariant === 'mint-navy' ||
      d.backdropVariant === 'lavender-mist'
        ? d.backdropVariant
        : 'violet-blue',
    aspectRatio: parseStudioAspectRatio(d.aspectRatio) || '9:16',
    hashtags: Array.isArray(d.hashtags)
      ? d.hashtags.filter((h): h is string => typeof h === 'string')
      : [],
    captions: typeof d.captions === 'string' ? d.captions : undefined,
    allowComments: d.allowComments !== false,
    originalAudioVolume:
      typeof d.originalAudioVolume === 'number' ? d.originalAudioVolume : 1,
    posterUrl: typeof d.posterUrl === 'string' ? d.posterUrl : undefined,
    segments: sanitizeStudioSegments(d.segments) || [],
    textLayers: sanitizeStudioTextLayers(d.textLayers) || [],
    stickerLayers: sanitizeStudioStickerLayers(d.stickerLayers) || [],
    musicAttribution: sanitizeMusicAttribution(d.musicAttribution),
    pollConfig: sanitizePollConfig(d.pollConfig),
    coverOverlay: sanitizeCoverOverlay(d.coverOverlay),
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
}

export async function listClipDrafts(uid: string): Promise<ClipDraft[]> {
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.clipDrafts),
        where('ownerId', '==', uid),
        limit(80)
      )
    );
    return snap.docs
      .map((docSnap) => mapDocToClipDraft(docSnap.id, docSnap.data() as Record<string, unknown>))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, FIRESTORE_COLLECTIONS.clipDrafts);
  }
}

export async function getClipDraftById(draftId: string): Promise<ClipDraft | null> {
  if (!db || !draftId) return null;
  try {
    const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.clipDrafts, draftId));
    if (!snap.exists()) return null;
    return mapDocToClipDraft(snap.id, snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function saveClipDraft(
  uid: string,
  draftInput: {
    id?: string;
    title: string;
    description: string;
    mood: VibeMood;
    visibility: VibeVisibility;
    backdropVariant: 'none' | 'violet-blue' | 'mint-navy' | 'lavender-mist';
    aspectRatio: StudioAspectRatio;
    hashtags: string[];
    captions?: string;
    allowComments: boolean;
    originalAudioVolume: number;
    posterUrl?: string;
    segments: StudioMediaSegment[];
    textLayers: StudioTextLayer[];
    stickerLayers: StudioStickerLayer[];
    musicAttribution?: StudioMusicAttribution;
    pollConfig?: StudioPollConfig;
    coverOverlay?: StudioCoverOverlay;
  }
): Promise<ClipDraft> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToPublish);
  }

  const draftId = draftInput.id?.trim() || makeDocId('draft');
  const draftRef = doc(db, FIRESTORE_COLLECTIONS.clipDrafts, draftId);
  const existingSnap = draftInput.id ? await getDoc(draftRef).catch(() => null) : null;

  const segments = sanitizeStudioSegments(draftInput.segments) || [];
  const textLayers = sanitizeStudioTextLayers(draftInput.textLayers) || [];
  const stickerLayers = sanitizeStudioStickerLayers(draftInput.stickerLayers) || [];
  const musicAttribution = sanitizeMusicAttribution(draftInput.musicAttribution);
  const pollConfig = sanitizePollConfig(draftInput.pollConfig);
  const coverOverlay = sanitizeCoverOverlay(draftInput.coverOverlay);
  const safePoster =
    draftInput.posterUrl && draftInput.posterUrl.length <= 500_000
      ? draftInput.posterUrl
      : undefined;

  const basePayload: Record<string, unknown> = {
    title: draftInput.title.trim().slice(0, 160),
    description: draftInput.description.trim().slice(0, 3000),
    mood: draftInput.mood,
    visibility: draftInput.visibility,
    backdropVariant: draftInput.backdropVariant,
    aspectRatio: draftInput.aspectRatio,
    hashtags: extractHashtags('', draftInput.hashtags),
    captions: (draftInput.captions || '').trim().slice(0, 6000),
    allowComments: draftInput.allowComments,
    originalAudioVolume: Math.min(1, Math.max(0, Number(draftInput.originalAudioVolume.toFixed(2)))),
    segments,
    textLayers,
    stickerLayers,
    updatedAt: serverTimestamp(),
  };

  if (safePoster) basePayload.posterUrl = safePoster;
  if (musicAttribution) basePayload.musicAttribution = musicAttribution;
  if (pollConfig) basePayload.pollConfig = pollConfig;
  if (coverOverlay) basePayload.coverOverlay = coverOverlay;

  const nowIso = new Date().toISOString();

  if (existingSnap?.exists()) {
    try {
      await updateDoc(draftRef, {
        ...basePayload,
        ...(safePoster ? { posterUrl: safePoster } : { posterUrl: deleteField() }),
        ...(musicAttribution ? { musicAttribution } : { musicAttribution: deleteField() }),
        ...(pollConfig ? { pollConfig } : { pollConfig: deleteField() }),
        ...(coverOverlay ? { coverOverlay } : { coverOverlay: deleteField() }),
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${FIRESTORE_COLLECTIONS.clipDrafts}/${draftId}`
      );
    }

    return {
      id: draftId,
      ownerId: uid,
      title: String(basePayload.title || ''),
      description: String(basePayload.description || ''),
      mood: draftInput.mood,
      visibility: draftInput.visibility,
      backdropVariant: draftInput.backdropVariant,
      aspectRatio: draftInput.aspectRatio,
      hashtags: basePayload.hashtags as string[],
      captions: String(basePayload.captions || ''),
      allowComments: draftInput.allowComments,
      originalAudioVolume: Number(basePayload.originalAudioVolume),
      posterUrl: safePoster,
      segments,
      textLayers,
      stickerLayers,
      musicAttribution,
      pollConfig,
      coverOverlay,
      createdAt: timestampToIso(existingSnap.data()?.createdAt),
      updatedAt: nowIso,
    };
  }

  try {
    await setDoc(draftRef, {
      ownerId: uid,
      ...basePayload,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.clipDrafts}/${draftId}`
    );
  }

  return {
    id: draftId,
    ownerId: uid,
    title: String(basePayload.title || ''),
    description: String(basePayload.description || ''),
    mood: draftInput.mood,
    visibility: draftInput.visibility,
    backdropVariant: draftInput.backdropVariant,
    aspectRatio: draftInput.aspectRatio,
    hashtags: basePayload.hashtags as string[],
    captions: String(basePayload.captions || ''),
    allowComments: draftInput.allowComments,
    originalAudioVolume: Number(basePayload.originalAudioVolume),
    posterUrl: safePoster,
    segments,
    textLayers,
    stickerLayers,
    musicAttribution,
    pollConfig,
    coverOverlay,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function deleteClipDraft(draftId: string): Promise<void> {
  const t = getTranslations();
  if (!db) throw new Error(t.errors.firestoreNotInitialized);
  try {
    await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.clipDrafts, draftId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.clipDrafts}/${draftId}`
    );
  }
}

function mapDocToClipPoll(id: string, d: Record<string, unknown>): ClipPoll {
  const rawOptions = Array.isArray(d.options) ? d.options : [];
  const options: StudioPollOption[] = rawOptions
    .slice(0, 4)
    .map((o, idx) => ({
      id: (o && typeof o === 'object' && typeof (o as Record<string, unknown>).id === 'string'
        ? String((o as Record<string, unknown>).id)
        : `opt_${idx}`) as StudioPollOptionId,
      label:
        o && typeof o === 'object' && typeof (o as Record<string, unknown>).label === 'string'
          ? String((o as Record<string, unknown>).label)
          : '',
    }))
    .filter((o) => o.label.length > 0);

  const rawCounts =
    d.counts && typeof d.counts === 'object' ? (d.counts as Record<string, unknown>) : {};
  const counts: Partial<Record<StudioPollOptionId, number>> = {
    opt_0: Number(rawCounts.opt_0 || 0),
    opt_1: Number(rawCounts.opt_1 || 0),
    opt_2: Number(rawCounts.opt_2 || 0),
    opt_3: Number(rawCounts.opt_3 || 0),
  };

  return {
    id,
    clipId: String(d.clipId || ''),
    authorId: String(d.authorId || ''),
    question: String(d.question || ''),
    options,
    counts,
    totalVotes: Number(d.totalVotes || 0),
    styleVariant:
      d.styleVariant === 'solid' ||
      d.styleVariant === 'neon-border' ||
      d.styleVariant === 'minimal'
        ? d.styleVariant
        : 'glass',
    accentColor: parseAccentColor(d.accentColor),
    customBgHex: typeof d.customBgHex === 'string' ? d.customBgHex : undefined,
    customAccentHex: typeof d.customAccentHex === 'string' ? d.customAccentHex : undefined,
    customTextHex: typeof d.customTextHex === 'string' ? d.customTextHex : undefined,
    cardOpacity: typeof d.cardOpacity === 'number' ? d.cardOpacity : undefined,
    cardRadius:
      d.cardRadius === 'sharp' || d.cardRadius === 'pill' || d.cardRadius === 'soft'
        ? d.cardRadius
        : undefined,
    showResultsAlways: typeof d.showResultsAlways === 'boolean' ? d.showResultsAlways : undefined,
    posX: typeof d.posX === 'number' ? d.posX : 50,
    posY: typeof d.posY === 'number' ? d.posY : 52,
    startTime: typeof d.startTime === 'number' ? d.startTime : 0,
    endTime: typeof d.endTime === 'number' ? d.endTime : 15,
    moderationStatus: parseModerationStatus(d.moderationStatus),
    sensitiveReason: typeof d.sensitiveReason === 'string' ? d.sensitiveReason : undefined,
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
}

export async function fetchClipPollWithMyVote(
  pollId: string,
  viewerUid?: string
): Promise<{ poll: ClipPoll | null; myVotedOptionId: StudioPollOptionId | null }> {
  if (!db || !pollId) return { poll: null, myVotedOptionId: null };
  try {
    const pollSnap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.clipPolls, pollId));
    if (!pollSnap.exists()) {
      return { poll: null, myVotedOptionId: null };
    }
    const poll = mapDocToClipPoll(pollSnap.id, pollSnap.data() as Record<string, unknown>);
    let myVotedOptionId: StudioPollOptionId | null = null;
    if (viewerUid) {
      const voteSnap = await getDoc(
        doc(db, FIRESTORE_COLLECTIONS.clipPollVotes, `${pollId}_${viewerUid}`)
      ).catch(() => null);
      if (voteSnap?.exists()) {
        const rawOpt = voteSnap.data()?.optionId;
        if (
          rawOpt === 'opt_0' ||
          rawOpt === 'opt_1' ||
          rawOpt === 'opt_2' ||
          rawOpt === 'opt_3'
        ) {
          myVotedOptionId = rawOpt;
        }
      }
    }
    return { poll, myVotedOptionId };
  } catch {
    return { poll: null, myVotedOptionId: null };
  }
}

export async function castClipPollVote(params: {
  poll: ClipPoll;
  optionId: StudioPollOptionId;
  voterUid: string;
}): Promise<{ poll: ClipPoll; myVotedOptionId: StudioPollOptionId }> {
  const t = getTranslations();
  if (!db || !isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }
  if (params.poll.authorId === params.voterUid) {
    throw new Error(t.studio.pollCreatorLockedError);
  }
  const voteId = `${params.poll.id}_${params.voterUid}`;
  const voteRef = doc(db, FIRESTORE_COLLECTIONS.clipPollVotes, voteId);
  const pollRef = doc(db, FIRESTORE_COLLECTIONS.clipPolls, params.poll.id);

  const existingVote = await getDoc(voteRef).catch(() => null);
  if (existingVote?.exists()) {
    throw new Error(t.studio.pollAlreadyVotedError);
  }

  const batch = writeBatch(db);
  batch.set(voteRef, {
    pollId: params.poll.id,
    clipId: params.poll.clipId,
    userId: params.voterUid,
    optionId: params.optionId,
    createdAt: serverTimestamp(),
  });
  batch.update(pollRef, {
    totalVotes: increment(1),
    [`counts.${params.optionId}`]: increment(1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.clipPolls}/${params.poll.id}`
    );
  }

  const nextCounts = {
    ...params.poll.counts,
    [params.optionId]: Number(params.poll.counts[params.optionId] || 0) + 1,
  };

  return {
    poll: {
      ...params.poll,
      counts: nextCounts,
      totalVotes: params.poll.totalVotes + 1,
      updatedAt: new Date().toISOString(),
    },
    myVotedOptionId: params.optionId,
  };
}

// ---------------------------------------------------------------------------
// VibeMoments Repository (Creative Moments, Timed Visibility & Circle Control)
// ---------------------------------------------------------------------------

function parseMomentCreativeBg(raw: unknown): MomentCreativeBg {
  if (
    raw === 'violet-silk' ||
    raw === 'mint-horizon' ||
    raw === 'pastel-cloud' ||
    raw === 'lavender-paper' ||
    raw === 'eclipse-grid'
  ) {
    return raw;
  }
  return 'midnight-aurora';
}

function parseMomentDurationPreset(raw: unknown): MomentDurationPreset {
  if (raw === '6h' || raw === '12h' || raw === '24h' || raw === '48h') {
    return raw;
  }
  return 'none';
}

function parseMomentVisibility(raw: unknown): MomentVisibility {
  if (raw === 'followers' || raw === 'selected') {
    return raw;
  }
  return 'space';
}

function parseMomentStickers(raw: unknown): MomentSticker[] {
  if (!Array.isArray(raw)) return [];
  const valid: MomentSticker[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const label = typeof rec.label === 'string' ? rec.label.trim().slice(0, 40) : '';
    const glyph = typeof rec.glyph === 'string' ? rec.glyph.trim().slice(0, 12) : '';
    if (!label) continue;
    valid.push({
      id: typeof rec.id === 'string' && rec.id ? rec.id : makeDocId('mst'),
      category:
        rec.category === 'mood' || rec.category === 'decorative' || rec.category === 'vibely'
          ? rec.category
          : 'emoji',
      glyph: glyph || '✦',
      label,
      ...(typeof rec.mood === 'string' ? { mood: normalizeVibeMood(rec.mood) } : {}),
      posX: typeof rec.posX === 'number' ? Math.max(8, Math.min(92, rec.posX)) : 50,
      posY: typeof rec.posY === 'number' ? Math.max(8, Math.min(92, rec.posY)) : 50,
      scale: typeof rec.scale === 'number' ? Math.max(0.6, Math.min(2, rec.scale)) : 1,
      rotation: typeof rec.rotation === 'number' ? Math.max(-45, Math.min(45, rec.rotation)) : 0,
    });
    if (valid.length >= 16) break;
  }
  return valid;
}

function mapDocToMoment(id: string, d: Record<string, unknown>): VibeMoment {
  const mediaKind: MomentMediaKind =
    d.mediaKind === 'photo' || d.mediaKind === 'video' ? d.mediaKind : 'text';
  const rawExpires = d.expiresAt;
  const expiresAt = rawExpires ? timestampToIso(rawExpires) : undefined;
  const rawVisibility = d.visibility;
  const visibility: MomentVisibility =
    rawVisibility === 'followers' || rawVisibility === 'selected'
      ? rawVisibility
      : 'space';

  return {
    id,
    authorId: String(d.authorId || ''),
    authorName: String(d.authorName || 'Vibely Creator'),
    authorHandle: String(d.authorHandle || 'creator'),
    authorAvatarUrl: typeof d.authorAvatarUrl === 'string' ? d.authorAvatarUrl : undefined,
    authorAvatarPreset: (d.authorAvatarPreset as AvatarPresetId) || 'orbital-violet',
    mediaKind,
    mediaUrl: typeof d.mediaUrl === 'string' ? d.mediaUrl : undefined,
    posterUrl: typeof d.posterUrl === 'string' ? d.posterUrl : undefined,
    storagePath: typeof d.storagePath === 'string' ? d.storagePath : undefined,
    text: typeof d.text === 'string' ? d.text : '',
    textColor: typeof d.textColor === 'string' && d.textColor ? d.textColor : '#F5F3FF',
    creativeBg: parseMomentCreativeBg(d.creativeBg),
    mood: normalizeVibeMood(d.mood),
    stickers: parseMomentStickers(d.stickers),
    visibility,
    previousVisibility:
      typeof d.previousVisibility === 'string'
        ? parseMomentVisibility(d.previousVisibility)
        : undefined,
    audienceUids: Array.isArray(d.audienceUids)
      ? d.audienceUids.filter((v): v is string => typeof v === 'string')
      : undefined,
    durationPreset: parseMomentDurationPreset(d.durationPreset),
    expiresAt,
    linkedPostId: typeof d.linkedPostId === 'string' ? d.linkedPostId : undefined,
    moderationStatus: parseModerationStatus(d.moderationStatus),
    sensitiveReason: typeof d.sensitiveReason === 'string' ? d.sensitiveReason : undefined,
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
}

function durationPresetToHours(preset: MomentDurationPreset): number {
  switch (preset) {
    case '6h':
      return 6;
    case '12h':
      return 12;
    case '24h':
      return 24;
    case '48h':
      return 48;
    default:
      return 0;
  }
}

function mapCreativeBgToBackdrop(
  bg: MomentCreativeBg
): 'none' | 'violet-blue' | 'mint-navy' | 'lavender-mist' {
  switch (bg) {
    case 'mint-horizon':
      return 'mint-navy';
    case 'pastel-cloud':
    case 'lavender-paper':
      return 'lavender-mist';
    case 'midnight-aurora':
    case 'violet-silk':
    case 'eclipse-grid':
    default:
      return 'violet-blue';
  }
}

export async function listMomentsFeed(params: {
  uid: string;
  hiddenAuthorIds: Set<string>;
  followingIds: Set<string>;
}): Promise<VibeMoment[]> {
  if (!db) return [];
  const firestore = db;
  const col = collection(firestore, FIRESTORE_COLLECTIONS.moments);

  const [spaceSnap, mineSnap, followersSnap, selectedSnap] = await Promise.all([
    getDocs(query(col, where('visibility', '==', 'space'), limit(100))).catch(() => ({
      docs: [] as QueryDocumentSnapshot<DocumentData>[],
    })),
    getDocs(query(col, where('authorId', '==', params.uid), limit(100))).catch(() => ({
      docs: [] as QueryDocumentSnapshot<DocumentData>[],
    })),
    getDocs(
      query(
        col,
        where('visibility', '==', 'followers'),
        where('audienceUids', 'array-contains', params.uid),
        limit(100)
      )
    ).catch(() => ({
      docs: [] as QueryDocumentSnapshot<DocumentData>[],
    })),
    getDocs(
      query(
        col,
        where('visibility', '==', 'selected'),
        where('audienceUids', 'array-contains', params.uid),
        limit(100)
      )
    ).catch(() => ({
      docs: [] as QueryDocumentSnapshot<DocumentData>[],
    })),
  ]);

  const byId = new Map<string, VibeMoment>();
  const nowMs = Date.now();

  for (const docSnap of [
    ...spaceSnap.docs,
    ...mineSnap.docs,
    ...followersSnap.docs,
    ...selectedSnap.docs,
  ]) {
    if (byId.has(docSnap.id)) continue;
    const raw = docSnap.data() as Record<string, unknown>;
    if (raw.visibility === 'draft' && raw.authorId !== params.uid) continue;
    const mapped = mapDocToMoment(docSnap.id, raw);
    if (mapped.authorId !== params.uid && params.hiddenAuthorIds.has(mapped.authorId)) {
      continue;
    }
    if (mapped.moderationStatus === 'hidden' && mapped.authorId !== params.uid) {
      continue;
    }
    // Check live expiry (even owner sees expired items filtered out or marked; hide expired for non-owners strictly)
    if (mapped.expiresAt) {
      const expMs = new Date(mapped.expiresAt).getTime();
      if (Number.isFinite(expMs) && expMs <= nowMs) {
        continue;
      }
    }
    // Verify visibility rules client-side cleanly
    if (mapped.authorId !== params.uid) {
      if (mapped.visibility === 'selected') {
        if (!mapped.audienceUids?.includes(params.uid)) continue;
      } else if (mapped.visibility === 'followers') {
        const isFollower =
          params.followingIds.has(mapped.authorId) ||
          Boolean(mapped.audienceUids?.includes(params.uid));
        if (!isFollower) continue;
      }
    }
    byId.set(docSnap.id, mapped);
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function listAudienceCandidateProfiles(
  uid: string,
  hiddenAuthorIds: Set<string>
): Promise<UserProfile[]> {
  if (!db) return [];
  const firestore = db;
  const profilesByUid = new Map<string, UserProfile>();

  try {
    const [followersSnap, usersSnap] = await Promise.all([
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.follows),
          where('targetUserId', '==', uid),
          limit(100)
        )
      ).catch(() => ({ docs: [] as QueryDocumentSnapshot<DocumentData>[] })),
      getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.users),
          where('ageConfirmed', '==', true),
          limit(80)
        )
      ).catch(() => ({ docs: [] as QueryDocumentSnapshot<DocumentData>[] })),
    ]);

    const followerIds = followersSnap.docs
      .map((d) => String(d.data()?.followerId || ''))
      .filter((id) => id && id !== uid && !hiddenAuthorIds.has(id));

    for (const d of usersSnap.docs) {
      if (d.id === uid || hiddenAuthorIds.has(d.id)) continue;
      const data = d.data() as Record<string, unknown>;
      if (data.safetyStatus === 'banned') continue;
      profilesByUid.set(d.id, mapDocToUserProfile(d.id, data));
    }

    const missingFollowerIds = followerIds.filter((id) => !profilesByUid.has(id)).slice(0, 40);
    if (missingFollowerIds.length > 0) {
      const batchMap = await getUserPublicProfilesBatch(missingFollowerIds);
      batchMap.forEach((p) => {
        if (p && p.uid !== uid && !hiddenAuthorIds.has(p.uid)) {
          profilesByUid.set(p.uid, p);
        }
      });
    }
  } catch {
    return [];
  }

  return Array.from(profilesByUid.values()).sort((a, b) =>
    a.displayName.localeCompare(b.displayName)
  );
}

export async function fetchStatusStripAccounts(params: {
  viewerUid: string;
  followingIds: Set<string>;
  hiddenAuthorIds: Set<string>;
}): Promise<{ followedProfiles: UserProfile[]; candidateProfiles: UserProfile[] }> {
  if (!db) {
    return { followedProfiles: [], candidateProfiles: [] };
  }
  const firestore = db;
  const profilesByUid = new Map<string, UserProfile>();

  try {
    let usersSnap;
    try {
      usersSnap = await getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.users),
          where('ageConfirmed', '==', true),
          orderBy('followersCount', 'desc'),
          limit(24)
        )
      );
    } catch (err) {
      if (!isIndexPreconditionError(err)) throw err;
      usersSnap = await getDocs(
        query(
          collection(firestore, FIRESTORE_COLLECTIONS.users),
          where('ageConfirmed', '==', true),
          limit(24)
        )
      );
    }

    usersSnap.forEach((docSnap) => {
      if (docSnap.id === params.viewerUid || params.hiddenAuthorIds.has(docSnap.id)) return;
      const data = docSnap.data() as Record<string, unknown>;
      if (data.safetyStatus === 'banned') return;
      const mapped = mapDocToUserProfile(docSnap.id, data);
      primeUserProfileCache(mapped);
      profilesByUid.set(docSnap.id, mapped);
    });

    const missingFollowed = Array.from(params.followingIds)
      .filter((id) => id && id !== params.viewerUid && !params.hiddenAuthorIds.has(id) && !profilesByUid.has(id))
      .slice(0, 15);

    if (missingFollowed.length > 0) {
      const batchMap = await getUserPublicProfilesBatch(missingFollowed);
      batchMap.forEach((prof) => {
        if (prof && prof.uid !== params.viewerUid && !params.hiddenAuthorIds.has(prof.uid) && prof.safetyStatus !== 'banned') {
          profilesByUid.set(prof.uid, prof);
        }
      });
    }
  } catch {
    return { followedProfiles: [], candidateProfiles: [] };
  }

  const followedProfiles: UserProfile[] = [];
  const candidateProfiles: UserProfile[] = [];

  for (const prof of profilesByUid.values()) {
    if (params.followingIds.has(prof.uid)) {
      followedProfiles.push(prof);
    } else if (prof.discoverable !== false) {
      candidateProfiles.push(prof);
    }
  }

  return { followedProfiles, candidateProfiles };
}

export async function createFirebaseMoment(
  input: CreateMomentInput,
  author: UserProfile
): Promise<{ moment: VibeMoment; linkedPost?: VibeItem }> {
  const t = getTranslations();
  if (!db || !auth?.currentUser) {
    throw new Error(t.errors.loginRequiredToPublish);
  }
  if (!isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.verifyEmailToPublish);
  }
  if (author.safetyStatus === 'banned') {
    throw new Error(t.safety.accountBannedError);
  }
  if (author.safetyStatus === 'restricted') {
    throw new Error(t.safety.accountRestrictedError);
  }

  const uid = auth.currentUser.uid;
  const safeText = input.text.trim().slice(0, 1000);

  if (input.mediaKind === 'text' && safeText.length < 1) {
    throw new Error(t.moments.textRequiredError);
  }
  if ((input.mediaKind === 'photo' || input.mediaKind === 'video') && !input.mediaFile) {
    throw new Error(t.moments.mediaRequiredError);
  }

  const safety = analyzeContentSafety({ title: '', text: safeText || 'moment' });
  if (safety.riskLevel === 'blocked') {
    throw new Error(t.safety.contentBlockedPolicyError);
  }

  assertWithinRateLimit({ uid, action: 'post' });

  const momentId = makeDocId('moment');
  const safeAuthorName =
    author.displayName.trim().slice(0, 60) || t.profile.defaultCreatorName;
  const safeAuthorHandle = sanitizeHandle(author.handle, uid);

  const effectiveVisibility: MomentVisibility =
    author.isPrivate && input.visibility === 'space' ? 'followers' : input.visibility;

  let audienceUids: string[] | undefined;
  if (effectiveVisibility === 'followers') {
    audienceUids = await getFollowerAudienceUids(uid);
  } else if (effectiveVisibility === 'selected') {
    const unique = Array.from(
      new Set(
        (input.selectedAudienceUids ?? [])
          .filter((id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id))
          .filter((id) => id !== uid)
      )
    ).slice(0, 500);
    if (unique.length === 0) {
      throw new Error(t.moments.selectAudienceError);
    }
    audienceUids = unique;
  }

  let mediaUrl: string | undefined;
  let storagePath: string | undefined;
  if ((input.mediaKind === 'photo' || input.mediaKind === 'video') && input.mediaFile) {
    const uploaded = await uploadMomentMedia({
      userId: uid,
      momentId,
      mediaKind: input.mediaKind,
      file: input.mediaFile,
      onProgress: input.onUploadProgress,
    });
    mediaUrl = uploaded.downloadUrl;
    storagePath = uploaded.storagePath;
  }

  const safePoster =
    input.posterUrlOverride &&
    (input.posterUrlOverride.startsWith('data:image/') ||
      input.posterUrlOverride.startsWith('https://')) &&
    input.posterUrlOverride.length <= 500000
      ? input.posterUrlOverride
      : undefined;

  const safeStickers = parseMomentStickers(input.stickers);
  const safeTextColor = (input.textColor || '#F5F3FF').trim().slice(0, 24) || '#F5F3FF';
  const durationHours = durationPresetToHours(input.durationPreset);
  const expiresDate =
    durationHours > 0 ? new Date(Date.now() + durationHours * 3600 * 1000) : null;
  const expiresTimestamp = expiresDate ? Timestamp.fromDate(expiresDate) : undefined;

  const alsoPublish = Boolean(input.alsoPublishAsPost);
  const linkedPostId = alsoPublish ? makeDocId('post') : undefined;

  const momentPayload: Record<string, unknown> = {
    authorId: uid,
    authorName: safeAuthorName,
    authorHandle: safeAuthorHandle,
    ...(author.avatarUrl ? { authorAvatarUrl: author.avatarUrl } : {}),
    ...(author.avatarPreset ? { authorAvatarPreset: author.avatarPreset } : {}),
    mediaKind: input.mediaKind,
    ...(mediaUrl ? { mediaUrl } : {}),
    ...(safePoster ? { posterUrl: safePoster } : {}),
    ...(storagePath ? { storagePath } : {}),
    text: safeText,
    textColor: safeTextColor,
    creativeBg: input.creativeBg,
    mood: input.mood,
    stickers: safeStickers,
    visibility: effectiveVisibility,
    ...(audienceUids ? { audienceUids } : {}),
    durationPreset: input.durationPreset,
    ...(expiresTimestamp ? { expiresAt: expiresTimestamp } : {}),
    ...(linkedPostId ? { linkedPostId } : {}),
    ...(safety.riskLevel === 'caution'
      ? {
          moderationStatus: 'limited',
          ...(safety.sensitiveReason ? { sensitiveReason: safety.sensitiveReason } : {}),
        }
      : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(doc(db, FIRESTORE_COLLECTIONS.moments, momentId), momentPayload);

  let createdLinkedPost: VibeItem | undefined;
  if (alsoPublish && linkedPostId) {
    const postVisibility: VibeVisibility =
      effectiveVisibility === 'space' ? 'space' : 'followers';
    const postContent = (
      safeText ||
      (input.mediaKind === 'video' ? t.moments.sharedVideoPostFallback : t.moments.sharedPhotoPostFallback)
    ).slice(0, 3000);
    const paddedContent = postContent.length >= 3 ? postContent : `${postContent} ✨`;
    const postAudience =
      postVisibility === 'followers'
        ? effectiveVisibility === 'selected' && audienceUids
          ? audienceUids
          : await getFollowerAudienceUids(uid)
        : undefined;
    const postBackdrop = mapCreativeBgToBackdrop(input.creativeBg);
    const postMediaUrl =
      input.mediaKind === 'photo'
        ? mediaUrl
        : input.mediaKind === 'video' && safePoster
        ? safePoster
        : undefined;

    const postPayload: Record<string, unknown> = {
      authorId: uid,
      authorName: safeAuthorName,
      authorHandle: safeAuthorHandle,
      ...(author.avatarUrl ? { authorAvatarUrl: author.avatarUrl } : {}),
      ...(author.avatarPreset ? { authorAvatarPreset: author.avatarPreset } : {}),
      content: paddedContent,
      mood: input.mood,
      visibility: postVisibility,
      backdropVariant: postBackdrop,
      hashtags: extractHashtags(paddedContent),
      ...(postAudience ? { audienceUids: postAudience } : {}),
      ...(postMediaUrl ? { mediaUrl: postMediaUrl } : {}),
      ...(safety.riskLevel === 'caution'
        ? {
            moderationStatus: 'limited',
            ...(safety.sensitiveReason ? { sensitiveReason: safety.sensitiveReason } : {}),
          }
        : {}),
      likesCount: 0,
      commentsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, FIRESTORE_COLLECTIONS.posts, linkedPostId), postPayload);
    batch.update(doc(db, FIRESTORE_COLLECTIONS.users, uid), {
      postsCount: increment(1),
    });

    const nowIso = new Date().toISOString();
    createdLinkedPost = {
      id: linkedPostId,
      authorId: uid,
      format: 'post',
      title: '',
      content: paddedContent,
      mood: input.mood,
      visibility: postVisibility,
      backdropVariant: postBackdrop,
      hashtags: extractHashtags(paddedContent),
      mediaPreviewUrl: postMediaUrl,
      authorName: safeAuthorName,
      authorHandle: safeAuthorHandle,
      authorAvatarUrl: author.avatarUrl,
      authorAvatarPreset: author.avatarPreset,
      likesCount: 0,
      commentsCount: 0,
      likedByMe: false,
      bookmarked: false,
      moderationStatus: safety.riskLevel === 'caution' ? 'limited' : 'active',
      sensitiveReason: safety.riskLevel === 'caution' ? safety.sensitiveReason : undefined,
      createdAt: nowIso,
    };
  }

  try {
    await batch.commit();
    recordRateLimitedAction(uid, 'post');
  } catch (error) {
    if (storagePath) {
      await deleteStorageObject(storagePath).catch(() => {});
    }
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.moments}/${momentId}`
    );
  }

  const nowIso = new Date().toISOString();
  const createdMoment: VibeMoment = {
    id: momentId,
    authorId: uid,
    authorName: safeAuthorName,
    authorHandle: safeAuthorHandle,
    authorAvatarUrl: author.avatarUrl,
    authorAvatarPreset: author.avatarPreset,
    mediaKind: input.mediaKind,
    mediaUrl,
    posterUrl: safePoster,
    storagePath,
    text: safeText,
    textColor: safeTextColor,
    creativeBg: input.creativeBg,
    mood: input.mood,
    stickers: safeStickers,
    visibility: effectiveVisibility,
    audienceUids,
    durationPreset: input.durationPreset,
    expiresAt: expiresDate ? expiresDate.toISOString() : undefined,
    linkedPostId,
    moderationStatus: safety.riskLevel === 'caution' ? 'limited' : 'active',
    sensitiveReason: safety.riskLevel === 'caution' ? safety.sensitiveReason : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    moment: createdMoment,
    linkedPost: createdLinkedPost,
  };
}

export async function deleteFirebaseMoment(moment: VibeMoment): Promise<void> {
  const t = getTranslations();
  if (!db || !auth?.currentUser) {
    throw new Error(t.errors.noActiveSession);
  }
  const firestore = db;
  try {
    await deleteDoc(doc(firestore, FIRESTORE_COLLECTIONS.moments, moment.id));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FIRESTORE_COLLECTIONS.moments}/${moment.id}`
    );
  }
  try {
    const likesSnap = await getDocs(
      query(
        collection(firestore, FIRESTORE_COLLECTIONS.momentLikes),
        where('momentId', '==', moment.id),
        where('momentAuthorId', '==', moment.authorId),
        limit(500)
      )
    );
    if (!likesSnap.empty) {
      await commitDeletesChunked(likesSnap.docs.map((d) => d.ref));
    }
  } catch {
    // Best-effort cleanup of orphaned momentLikes docs
  }
  if (moment.storagePath) {
    await deleteStorageObject(moment.storagePath).catch(() => {});
  }
}

export async function toggleFirebaseMomentLike(
  moment: VibeMoment,
  profile: UserProfile,
  currentlyLiked: boolean
): Promise<boolean> {
  const t = getTranslations();
  if (!db) throw new Error(t.errors.firestoreNotInitialized);
  if (!isAccountVerified(auth?.currentUser)) {
    throw new Error(t.errors.verifyEmailToInteract);
  }

  const uid = profile.uid;
  if (!currentlyLiked) {
    assertWithinRateLimit({ uid, action: 'reaction' });
  }

  const likeId = `${moment.id}_${uid}`;
  const likeRef = doc(db, FIRESTORE_COLLECTIONS.momentLikes, likeId);

  try {
    if (currentlyLiked) {
      await deleteDoc(likeRef);
    } else {
      const rawName = (profile.displayName || profile.handle || 'User').trim().slice(0, 60);
      const likerName = rawName.length >= 2 ? rawName : `${rawName || 'U'}·`;
      const likerHandle = sanitizeHandle(
        profile.handle || profile.displayName || '',
        uid
      );
      const validAvatarUrl =
        typeof profile.avatarUrl === 'string' &&
        (profile.avatarUrl.startsWith('https://') ||
          profile.avatarUrl.startsWith('data:image/')) &&
        profile.avatarUrl.length <= 220000
          ? profile.avatarUrl
          : undefined;

      await setDoc(likeRef, {
        momentId: moment.id,
        momentAuthorId: moment.authorId,
        userId: uid,
        likerName,
        likerHandle,
        ...(validAvatarUrl ? { likerAvatarUrl: validAvatarUrl } : {}),
        ...(profile.avatarPreset ? { likerAvatarPreset: profile.avatarPreset } : {}),
        createdAt: serverTimestamp(),
      });
      recordRateLimitedAction(uid, 'reaction');
    }
    return !currentlyLiked;
  } catch (error) {
    const existingSnap = await getDoc(likeRef).catch(() => null);
    if (existingSnap && existingSnap.exists() === !currentlyLiked) {
      return existingSnap.exists();
    }
    handleFirestoreError(
      error,
      currentlyLiked ? OperationType.DELETE : OperationType.CREATE,
      `${FIRESTORE_COLLECTIONS.momentLikes}/${likeId}`
    );
  }
}

export async function listMomentLikers(
  momentId: string,
  ownerUid: string
): Promise<MomentLikeRecord[]> {
  if (!db || !momentId || !ownerUid) return [];
  const firestore = db;
  try {
    const snap = await getDocs(
      query(
        collection(firestore, FIRESTORE_COLLECTIONS.momentLikes),
        where('momentId', '==', momentId),
        where('momentAuthorId', '==', ownerUid),
        limit(200)
      )
    );
    const items: MomentLikeRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      items.push({
        id: docSnap.id,
        momentId: String(d.momentId || momentId),
        momentAuthorId: String(d.momentAuthorId || ownerUid),
        userId: String(d.userId || ''),
        likerName: String(d.likerName || 'User'),
        likerHandle: String(d.likerHandle || 'user'),
        likerAvatarUrl:
          typeof d.likerAvatarUrl === 'string' ? d.likerAvatarUrl : undefined,
        likerAvatarPreset:
          typeof d.likerAvatarPreset === 'string'
            ? (d.likerAvatarPreset as AvatarPresetId)
            : undefined,
        createdAt: timestampToIso(d.createdAt),
      });
    });
    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      `${FIRESTORE_COLLECTIONS.momentLikes}?momentId=${momentId}`
    );
  }
}

// ---------------------------------------------------------------------------
// Vibely Creator Hub Repository (Own Content, Edits, Drafts & Real Metrics)
// ---------------------------------------------------------------------------

export async function fetchCreatorWorkspace(
  uid: string
): Promise<CreatorWorkspaceSnapshot> {
  const t = getTranslations();
  if (!db) throw new Error(t.errors.firestoreNotInitialized);
  const firestore = db;

  try {
    const [postsSnap, clipsSnap, momentsSnap, draftsList, pollsSnap] =
      await Promise.all([
        getDocs(
          query(
            collection(firestore, FIRESTORE_COLLECTIONS.posts),
            where('authorId', '==', uid),
            limit(300)
          )
        ),
        getDocs(
          query(
            collection(firestore, FIRESTORE_COLLECTIONS.clips),
            where('authorId', '==', uid),
            limit(200)
          )
        ),
        getDocs(
          query(
            collection(firestore, FIRESTORE_COLLECTIONS.moments),
            where('authorId', '==', uid),
            limit(200)
          )
        ).catch(() => ({ docs: [] as QueryDocumentSnapshot<DocumentData>[] })),
        listClipDrafts(uid).catch(() => []),
        getDocs(
          query(
            collection(firestore, FIRESTORE_COLLECTIONS.clipPolls),
            where('authorId', '==', uid),
            limit(200)
          )
        ).catch(() => ({ docs: [] as QueryDocumentSnapshot<DocumentData>[] })),
      ]);

    const emptySet = new Set<string>();
    const sortByNewest = <T extends { createdAt: string }>(arr: T[]) =>
      arr.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

    const posts = sortByNewest(
      postsSnap.docs.map((d) =>
        mapPostDocToVibeItem(d.id, d.data() as Record<string, unknown>, emptySet, emptySet)
      )
    );
    const clips = sortByNewest(
      clipsSnap.docs.map((d) =>
        mapClipDocToVibeItem(d.id, d.data() as Record<string, unknown>, emptySet, emptySet)
      )
    );
    const moments = sortByNewest(
      momentsSnap.docs.map((d) =>
        mapDocToMoment(d.id, d.data() as Record<string, unknown>)
      )
    );
    const clipPolls = sortByNewest(
      pollsSnap.docs.map((d) =>
        mapDocToClipPoll(d.id, d.data() as Record<string, unknown>)
      )
    );

    return {
      posts,
      clips,
      moments,
      drafts: draftsList,
      clipPolls,
      viewMeasurementConfigured: true,
      loadedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      `${FIRESTORE_COLLECTIONS.users}/${uid}/creator`
    );
  }
}

export async function updateFirebaseClipMetadata(
  currentClip: VibeItem,
  author: UserProfile,
  input: UpdateClipInput
): Promise<VibeItem> {
  const t = getTranslations();
  if (!db || !auth?.currentUser) {
    throw new Error(t.errors.loginRequiredToPublish);
  }
  if (!isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.verifyEmailToPublish);
  }
  if (author.safetyStatus === 'banned') {
    throw new Error(t.safety.accountBannedError);
  }
  if (author.safetyStatus === 'restricted') {
    throw new Error(t.safety.accountRestrictedError);
  }
  if (currentClip.moderationStatus === 'hidden') {
    throw new Error(t.safety.contentHiddenEditError);
  }

  const uid = auth.currentUser.uid;
  const safeTitle = input.title.trim().slice(0, 160);
  const rawDesc = input.description.trim().slice(0, 3000);
  const safeDesc = rawDesc.length >= 3 ? rawDesc : `${rawDesc || 'VibeClip'} ✨`.slice(0, 3000);
  const safeCaptions = input.captions?.trim().slice(0, 6000) || '';

  const safety = analyzeContentSafety({ title: safeTitle, text: `${safeDesc} ${safeCaptions}` });
  if (safety.riskLevel === 'blocked') {
    throw new Error(t.safety.contentBlockedPolicyError);
  }

  const hashtags = extractHashtags(safeDesc, input.hashtags);
  const effectiveVisibility: VibeVisibility =
    author.isPrivate && input.visibility === 'space' ? 'followers' : input.visibility;
  const audienceUids =
    effectiveVisibility === 'followers' ? await getFollowerAudienceUids(uid) : undefined;

  const clipRef = doc(db, FIRESTORE_COLLECTIONS.clips, currentClip.id);
  const payload: Record<string, unknown> = {
    authorName: author.displayName.trim().slice(0, 60) || t.profile.defaultCreatorName,
    authorHandle: sanitizeHandle(author.handle, uid),
    ...(author.avatarUrl
      ? { authorAvatarUrl: author.avatarUrl }
      : { authorAvatarUrl: deleteField() }),
    ...(author.avatarPreset ? { authorAvatarPreset: author.avatarPreset } : {}),
    title: safeTitle ? safeTitle : deleteField(),
    description: safeDesc,
    mood: input.mood,
    visibility: effectiveVisibility,
    backdropVariant: input.backdropVariant,
    hashtags,
    captions: safeCaptions ? safeCaptions : deleteField(),
    allowComments: input.allowComments,
    audienceUids: audienceUids ?? deleteField(),
    ...(safety.riskLevel === 'caution' && safety.sensitiveReason
      ? { sensitiveReason: safety.sensitiveReason }
      : {}),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(clipRef, payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.clips}/${currentClip.id}`
    );
  }

  return {
    ...currentClip,
    title: safeTitle,
    content: safeDesc,
    mood: input.mood,
    visibility: effectiveVisibility,
    backdropVariant: input.backdropVariant,
    hashtags,
    captions: safeCaptions || undefined,
    allowComments: input.allowComments,
    authorName: author.displayName.trim().slice(0, 60) || t.profile.defaultCreatorName,
    authorHandle: sanitizeHandle(author.handle, uid),
    authorAvatarUrl: author.avatarUrl,
    authorAvatarPreset: author.avatarPreset,
    sensitiveReason:
      safety.riskLevel === 'caution'
        ? safety.sensitiveReason
        : currentClip.sensitiveReason,
    updatedAt: new Date().toISOString(),
  };
}

export async function updateFirebaseMoment(
  currentMoment: VibeMoment,
  author: UserProfile,
  input: UpdateMomentInput
): Promise<VibeMoment> {
  const t = getTranslations();
  if (!db || !auth?.currentUser) {
    throw new Error(t.errors.loginRequiredToPublish);
  }
  if (!isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.verifyEmailToPublish);
  }
  if (author.safetyStatus === 'banned') {
    throw new Error(t.safety.accountBannedError);
  }
  if (author.safetyStatus === 'restricted') {
    throw new Error(t.safety.accountRestrictedError);
  }
  if (currentMoment.moderationStatus === 'hidden') {
    throw new Error(t.safety.contentHiddenEditError);
  }

  const uid = auth.currentUser.uid;
  const safeText = input.text.trim().slice(0, 1000);
  if (currentMoment.mediaKind === 'text' && safeText.length === 0) {
    throw new Error(t.moments.textRequiredError);
  }
  const safety = analyzeContentSafety({ title: '', text: safeText || 'moment' });
  if (safety.riskLevel === 'blocked') {
    throw new Error(t.safety.contentBlockedPolicyError);
  }

  const effectiveVisibility: MomentVisibility =
    author.isPrivate && input.visibility === 'space' ? 'followers' : input.visibility;

  const audienceUids =
    effectiveVisibility === 'selected'
      ? currentMoment.audienceUids?.length
        ? currentMoment.audienceUids
        : []
      : effectiveVisibility === 'followers'
      ? await getFollowerAudienceUids(uid)
      : undefined;

  let nextExpiresAtDate: Date | undefined;
  let expiresPayload: unknown = deleteField();
  if (input.durationPreset !== 'none') {
    if (
      input.durationPreset === currentMoment.durationPreset &&
      currentMoment.expiresAt &&
      new Date(currentMoment.expiresAt).getTime() > Date.now()
    ) {
      nextExpiresAtDate = new Date(currentMoment.expiresAt);
      expiresPayload = Timestamp.fromDate(nextExpiresAtDate);
    } else {
      const hours = durationPresetToHours(input.durationPreset);
      nextExpiresAtDate = new Date(Date.now() + hours * 3600 * 1000);
      expiresPayload = Timestamp.fromDate(nextExpiresAtDate);
    }
  }

  const momentRef = doc(db, FIRESTORE_COLLECTIONS.moments, currentMoment.id);
  const payload: Record<string, unknown> = {
    text: safeText ? safeText : deleteField(),
    textColor: input.textColor.trim().slice(0, 24) || '#F8FAFC',
    creativeBg: input.creativeBg,
    mood: input.mood,
    visibility: effectiveVisibility,
    audienceUids: audienceUids ?? deleteField(),
    durationPreset: input.durationPreset,
    expiresAt: expiresPayload,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(momentRef, payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${FIRESTORE_COLLECTIONS.moments}/${currentMoment.id}`
    );
  }

  return {
    ...currentMoment,
    text: safeText,
    textColor: input.textColor.trim().slice(0, 24) || '#F8FAFC',
    creativeBg: input.creativeBg,
    mood: input.mood,
    visibility: effectiveVisibility,
    audienceUids,
    durationPreset: input.durationPreset,
    expiresAt: nextExpiresAtDate ? nextExpiresAtDate.toISOString() : undefined,
    updatedAt: new Date().toISOString(),
  };
}

export async function getUserPremiumSubscription(
  uid: string
): Promise<PremiumSubscriptionRecord | null> {
  if (!db || !isAccountVerified(auth?.currentUser) || !uid) return null;
  const subRef = doc(db, FIRESTORE_COLLECTIONS.subscriptions, uid);
  const snap = await getDoc(subRef);
  if (!snap.exists()) return null;
  const d = snap.data() as Record<string, unknown>;
  const planId = parsePremiumPlanId(d.planId) ?? 'monthly';
  const status = parsePremiumStatus(d.status) ?? 'none';
  return {
    uid: String(d.uid || uid),
    planId,
    status,
    provider:
      d.provider === 'admin_test'
        ? 'admin_test'
        : d.provider === 'trial'
        ? 'trial'
        : 'stripe',
    paymentStatus:
      typeof d.paymentStatus === 'string'
        ? (d.paymentStatus as PremiumSubscriptionRecord['paymentStatus'])
        : undefined,
    providerTransactionId:
      typeof d.providerTransactionId === 'string' ? d.providerTransactionId : undefined,
    currency: 'PLN',
    amountGrosze: typeof d.amountGrosze === 'number' ? d.amountGrosze : 50,
    autoRenew: d.autoRenew === true,
    stripeSessionId: typeof d.stripeSessionId === 'string' ? d.stripeSessionId : undefined,
    stripeCustomerId: typeof d.stripeCustomerId === 'string' ? d.stripeCustomerId : undefined,
    stripeSubscriptionId:
      typeof d.stripeSubscriptionId === 'string' ? d.stripeSubscriptionId : undefined,
    receiptSignature: typeof d.receiptSignature === 'string' ? d.receiptSignature : undefined,
    grantedByAdminId: typeof d.grantedByAdminId === 'string' ? d.grantedByAdminId : undefined,
    grantReason: typeof d.grantReason === 'string' ? d.grantReason : undefined,
    startedAt: timestampToIso(d.startedAt),
    expiresAt: timestampToIso(d.expiresAt),
    cancelledAt: d.cancelledAt ? timestampToIso(d.cancelledAt) : undefined,
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
  };
}

export async function listUserPremiumPayments(
  uid: string
): Promise<PremiumPaymentRecord[]> {
  if (!db || !isAccountVerified(auth?.currentUser) || !uid) return [];
  const q = query(
    collection(db, FIRESTORE_COLLECTIONS.subscriptions, uid, 'payments'),
    orderBy('createdAt', 'desc'),
    limit(30)
  );
  const snap = await getDocs(q);
  return snap.docs.map((item) => {
    const d = item.data() as Record<string, unknown>;
    return {
      id: item.id,
      uid: String(d.uid || uid),
      planId: parsePremiumPlanId(d.planId) ?? 'monthly',
      amountGrosze: typeof d.amountGrosze === 'number' ? d.amountGrosze : 0,
      currency: 'PLN',
      provider:
        d.provider === 'admin_test'
          ? 'admin_test'
          : d.provider === 'trial'
          ? 'trial'
          : 'stripe',
      stripeSessionId: String(d.stripeSessionId || ''),
      providerTransactionId:
        typeof d.providerTransactionId === 'string' ? d.providerTransactionId : undefined,
      failureReason: typeof d.failureReason === 'string' ? d.failureReason : undefined,
      status:
        d.status === 'refunded'
          ? 'refunded'
          : d.status === 'failed'
          ? 'failed'
          : 'paid',
      periodStart: timestampToIso(d.periodStart),
      periodEnd: timestampToIso(d.periodEnd),
      createdAt: timestampToIso(d.createdAt),
    };
  });
}

export async function listActivePremiumCatalogItems(): Promise<
  Array<{
    id: string;
    category: 'frame' | 'background' | 'theme';
    name: string;
    description: string;
    primaryHex: string;
    secondaryHex?: string;
    previewImageUrl?: string;
    active: boolean;
    createdBy: string;
    createdAt: string;
    updatedAt: string;
  }>
> {
  if (!db || !isAccountVerified(auth?.currentUser)) return [];
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.premiumCatalog),
      where('active', '==', true),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((item) => {
      const d = item.data() as Record<string, unknown>;
      return {
        id: item.id,
        category:
          d.category === 'frame' || d.category === 'background' || d.category === 'theme'
            ? d.category
            : 'theme',
        name: String(d.name || ''),
        description: String(d.description || ''),
        primaryHex: String(d.primaryHex || '#FFD700'),
        secondaryHex: typeof d.secondaryHex === 'string' ? d.secondaryHex : undefined,
        previewImageUrl:
          typeof d.previewImageUrl === 'string' ? d.previewImageUrl : undefined,
        active: Boolean(d.active),
        createdBy: String(d.createdBy || ''),
        createdAt: timestampToIso(d.createdAt),
        updatedAt: timestampToIso(d.updatedAt),
      };
    });
  } catch {
    return [];
  }
}

export async function ensurePremiumExpiringNotification(params: {
  uid: string;
  expiresAt: string;
  remainingDays: number;
  language?: 'pl' | string;
}): Promise<void> {
  const currentUser = auth?.currentUser;
  if (!db || !currentUser || currentUser.uid !== params.uid || !isAccountVerified(currentUser)) {
    return;
  }
  if (params.remainingDays < 1 || params.remainingDays > 5) return;
  const expiryDayKey = params.expiresAt.slice(0, 10).replace(/[^0-9]/g, '');
  const notifId = `prem_exp_${params.uid.slice(0, 24)}_${expiryDayKey || 'soon'}`;
  const notifRef = doc(db, FIRESTORE_COLLECTIONS.notifications, notifId);
  try {
    const existing = await getDoc(notifRef).catch(() => null);
    if (existing?.exists()) return;
    const isPl = params.language === 'pl';
    await setDoc(notifRef, {
      recipientId: params.uid,
      actorId: params.uid,
      actorName: 'Vibely Premium',
      actorHandle: 'premium',
      type: 'system',
      entityType: 'system',
      entityId: 'premium_expiring_soon',
      title: isPl
        ? `Subskrypcja Vibely Premium wygasa za ${params.remainingDays} dni`
        : `Vibely Premium expires in ${params.remainingDays} days`,
      previewText: isPl
        ? 'Odnów plan lub sprawdź ustawienia odnawiania w panelu Moje Premium, aby zachować efekty na profilu.'
        : 'Renew or review your renewal settings in My Premium to keep your active profile styling.',
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal or already sent
  }
}

export async function saveUserPremiumCustomization(
  uid: string,
  currentProfile: UserProfile | null,
  customization: PremiumCustomization
): Promise<UserProfile> {
  if (!db || !isAccountVerified(auth?.currentUser) || !uid) {
    throw new Error('Unauthorized');
  }
  const cleanCustomization = sanitizePremiumCustomization(customization);
  const userRef = doc(db, FIRESTORE_COLLECTIONS.users, uid);
  await updateDoc(userRef, {
    premiumCustomization: cleanCustomization,
    updatedAt: serverTimestamp(),
  });
  const baseProfile = currentProfile ?? (await getUserPublicProfile(uid, { bypassCache: true }));
  if (!baseProfile) {
    throw new Error('Profile not found');
  }
  const updated: UserProfile = {
    ...baseProfile,
    premiumCustomization: cleanCustomization,
    updatedAt: new Date().toISOString(),
  };
  primeUserProfileCache(updated);
  return updated;
}

export async function syncExpiredPremiumIfNeeded(
  uid: string,
  currentProfile: UserProfile | null
): Promise<UserProfile | null> {
  if (!currentProfile) return null;
  if (
    !hasPremiumRecordExpired(currentProfile) ||
    currentProfile.premiumStatus === 'expired'
  ) {
    return currentProfile;
  }

  const nextProfile: UserProfile = {
    ...currentProfile,
    premiumStatus: 'expired',
    premiumAutoRenew: false,
    updatedAt: new Date().toISOString(),
  };

  if (db && auth?.currentUser?.uid === uid) {
    try {
      const userRef = doc(db, FIRESTORE_COLLECTIONS.users, uid);
      await updateDoc(userRef, {
        premiumStatus: 'expired',
        premiumAutoRenew: false,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Clock skew vs Firestore request.time; client remains locked cleanly
    }
    try {
      if (isAccountVerified(auth?.currentUser)) {
        const subRef = doc(db, FIRESTORE_COLLECTIONS.subscriptions, uid);
        const subSnap = await getDoc(subRef);
        if (subSnap.exists()) {
          const subStatus = subSnap.data()?.status;
          if (subStatus === 'active' || subStatus === 'cancelled') {
            await updateDoc(subRef, {
              status: 'expired',
              autoRenew: false,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
    } catch {
      // Non-fatal; UI still enforces expiry immediately
    }
  }

  primeUserProfileCache(nextProfile);
  return nextProfile;
}
