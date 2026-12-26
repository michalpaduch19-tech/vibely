import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { FirebaseError } from 'firebase/app';
import {
  ConfirmationResult,
  onAuthStateChanged,
  RecaptchaVerifier,
  User as FirebaseAuthUser,
} from 'firebase/auth';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  AuthProviderType,
  changeAccountPassword,
  confirmPhoneOtp,
  consumePendingAuthRedirectResult,
  deleteFirebaseAuthAccount,
  getAuthProviderType,
  isAccountVerified,
  isPhoneSessionRecent,
  loginWithApple,
  loginWithEmail,
  loginWithGoogle,
  logoutFirebase,
  mapFirebaseAuthError,
  reauthenticateCurrentUser,
  registerWithEmail,
  reloadCurrentUser,
  resendVerificationEmail,
  sendPasswordReset,
  sendPhoneOtp,
} from '../services/firebase/authService';
import { getTranslations, interpolate, TRANSLATIONS } from '../i18n';
import { auth, isFirebaseConfigured } from '../services/firebase/client';
import {
  addClipComment,
  addPostComment,
  assignSavedPostToCollection,
  blockFirebaseUser,
  castClipPollVote,
  checkStaffRole,
  clearFirebaseNotifications,
  clearRepositoryMemoryCache,
  createAccountProfileWithUsername,
  createFirebaseMoment,
  createFirebaseVibeItem,
  createSocialNotification,
  createUserCollection,
  deleteClipComment,
  deleteClipDraft,
  deleteConversationForUser as deleteFirebaseConversationForUser,
  deleteDirectMessage,
  deleteFirebaseMoment,
  deleteFirebaseVibeItem,
  deletePostComment,
  deleteUserAccountData,
  deleteUserCollection,
  ensurePremiumExpiringNotification,
  executeModerationDecision,
  exportUserAccountData,
  fetchClipPollWithMyVote,
  fetchCreatorWorkspace,
  fetchExploreDiscovery,
  fetchModerationTargetPreview,
  fetchPaginatedClipsFeed,
  fetchPaginatedHashtagPosts,
  fetchPaginatedHomePosts,
  followOrRequestUser,
  getAuthorPrivacyPolicies,
  getClipByIdSecure,
  getClipDraftById,
  getOrCreateConversation,
  getPostByIdSecure,
  getProfileByUidOrHandle,
  getUserPremiumSubscription,
  getUserPublicProfile,
  getUserPublicProfilesBatch,
  getUserSettings,
  grantModeratorByHandleOrUid,
  incrementClipShareCount,
  incrementClipViewCount,
  incrementPostShareCount,
  invalidateUserProfileCache,
  listActivePremiumCatalogItems,
  listAudienceCandidateProfiles,
  listClipComments,
  listClipDrafts,
  listCollectionPosts,
  listFirebaseNotifications,
  listFirebaseWorkspaceItems,
  listIncomingFollowRequests,
  listModerationAuditLogs,
  listModerationQueue,
  listModerators,
  listMomentLikers,
  listMomentsFeed,
  listOwnerConnections,
  listOwnerPostDrafts,
  listPostComments,
  listProfileConnections,
  listPublicCollections,
  listUserCollections,
  listUserConversations,
  listUserPremiumPayments,
  listUserReports,
  loadProfileItems,
  loadUserSocialState,
  markAllFirebaseNotificationsRead,
  markAllConversationMessagesReadInFirestore,
  markAllIncomingMessagesReadInFirestore,
  deleteFirebaseNotification,
  markConversationMessagesDelivered,
  markConversationMessagesRead,
  markFirebaseNotificationRead,
  markFirebaseNotificationUnread,
  ModerationTargetPreview,
  primeUserProfileCache,
  removeFollowerRelation,
  removeUserPushToken,
  renameConversationForUser as renameFirebaseConversationForUser,
  respondToFollowRequest,
  revokeModeratorRole,
  saveClipDraft,
  saveUserPremiumCustomization,
  saveUserPushToken,
  searchCreators,
  sendDirectMessage,
  submitContentReport,
  subscribeConversationMessages,
  subscribeFirebaseNotifications,
  subscribeUnreadIncomingMessages,
  subscribeUserConversations,
  subscribeUserPresence,
  syncExpiredPremiumIfNeeded,
  toggleClipVote as toggleFirebaseClipVote,
  toggleConversationPin as toggleFirebaseConversationPin,
  toggleDirectMessageReaction,
  toggleFirebaseMomentLike,
  toggleFirebaseSavedClip,
  toggleFirebaseSavedPost,
  togglePostLike,
  unblockFirebaseUser,
  unfollowOrCancelRequest,
  updateClipComment,
  updateConversationThemeForUser as updateFirebaseConversationThemeForUser,
  updateFirebaseClipMetadata,
  updateFirebaseMoment,
  updateFirebasePost,
  updateFirebaseProfile,
  updateMyChatPresence,
  updatePostComment,
  updateReportStatusByModerator,
  updateUserCollection,
  updateUserSettings,
} from '../services/repositories/firebaseRepository';
import {
  loadLocalNotificationSettings,
  shouldAllowToastDuringQuietHours,
} from '../utils/notificationPrefs';
import {
  isWebPushConfigured,
  isWebPushSupported,
  registerWebPushToken,
  subscribeForegroundPushMessages,
} from '../services/firebase/messagingService';
import {
  dispatchPushEvent,
  loadLocalPushPreferences,
  subscribeDeviceToWebPush,
  subscribeServiceWorkerPushMessages,
} from '../services/pushService';
import {
  clearE2EESessionCaches,
  decryptTextForConversation,
  ensureMyE2EEIdentity,
} from '../services/crypto/e2eeService';
import { analyzeContentSafety } from '../services/safety/contentSafety';
import { getCreatorViewsConfig } from '../utils/creatorViewsConfig';
import {
  ActivityEntry,
  AdminSessionInfo,
  AppLanguage,
  AvatarPresetId,
  BlockedUserRecord,
  ChatPresenceRecord,
  ChatThemeId,
  ClipDraft,
  ClipPoll,
  ClipPreferences,
  CollectionCoverVariant,
  CommentPolicy,
  ConversationRecord,
  CreateMomentInput,
  CreateVibeInput,
  CreatorWorkspaceSnapshot,
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  DEFAULT_CLIP_PREFERENCES,
  DEFAULT_NOTIFICATION_PREFERENCES,
  DEFAULT_RECOMMENDATION_PREFERENCES,
  DirectMessageKind,
  DirectMessageRecord,
  ExploreDiscoveryResult,
  FollowRequestItem,
  HomeFeedScope,
  HomeFeedSort,
  InteractionPolicy,
  MessageReplyMeta,
  ModerationActionRecord,
  ModerationActionType,
  ModeratorRoleRecord,
  MomentLikeRecord,
  NotificationCategoryPreferences,
  PostComment,
  PremiumCatalogItem,
  PremiumCustomization,
  PremiumEmailLogRecord,
  PremiumPaymentConfig,
  PremiumPaymentRecord,
  PremiumSubscriptionRecord,
  RecommendationPreferences,
  ReportReason,
  ReportTargetType,
  StaffRoleInfo,
  StudioPollOptionId,
  UpdateClipInput,
  UpdateMomentInput,
  UpdatePostInput,
  UpdateProfileInput,
  UserCollection,
  UserProfile,
  UserReportRecord,
  UserSettings,
  VibeItem,
  VibeMoment,
  VibeMood,
} from '../types/vibe';

export interface AuthorPremiumState {
  active: boolean;
  customization: PremiumCustomization | null;
}
import {
  fetchAdminSession,
} from '../services/admin/adminApi';
import {
  cancelPremiumSubscriptionApi,
  checkPremiumTrialEmailReminderApi,
  fetchPremiumEmailLogsApi,
  fetchPremiumPaymentConfig,
  sendPremiumTestEmailApi,
  startPremiumTrialApi,
  syncPremiumStripeStatus,
  verifyPremiumCheckoutSession,
} from '../services/premium/premiumApi';
import {
  getEffectivePremiumCustomization,
  getRemainingDays,
  isPremiumActive,
  sanitizePremiumCustomization,
} from '../utils/premium';
import {
  normalizeTopicToken,
} from '../services/recommendations/recommendationEngine';
import { decodeMessagePayload } from '../utils/messagePayload';
import { useLanguage } from './LanguageContext';
import { useRouter } from './RouterContext';
import { useTheme } from './ThemeContext';
import { useToast } from './ToastContext';

export interface RegisterEmailAccountInput {
  email: string;
  password: string;
  displayName: string;
  handle: string;
  preferredMood: VibeMood;
  avatarPreset: AvatarPresetId;
  language: AppLanguage;
  ageConfirmed: boolean;
}

export interface CompleteGoogleOnboardingInput {
  displayName: string;
  handle: string;
  preferredMood: VibeMood;
  avatarPreset: AvatarPresetId;
  language: AppLanguage;
  ageConfirmed: boolean;
}

export interface HomeFeedQueryOptions {
  scope: HomeFeedScope;
  mood: 'All' | VibeMood;
  hashtag: string | null;
  sort: HomeFeedSort;
}

export interface ClipsFeedQueryOptions {
  scope: 'all' | 'following' | 'saved' | 'mine';
  moodFilter: 'All' | VibeMood;
  hashtag: string | null;
}

export interface ComposerPreset {
  title?: string;
  content?: string;
  mood?: VibeMood;
  hashtags?: string[];
  dailyVibeDate?: string;
  dailyVibeTitle?: string;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand in sandboxed iframes
    }
  }
  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(textarea);
    if (ok) return true;
  }
  throw new Error('Clipboard unavailable');
}

interface WorkspaceContextValue {
  items: VibeItem[];
  activities: ActivityEntry[];
  activitiesLoading: boolean;
  activitiesError: string | null;
  profile: UserProfile | null;
  userSettings: UserSettings | null;
  firebaseUser: FirebaseAuthUser | null;
  isFirebaseMode: boolean;
  isAuthReady: boolean;
  isInitialWorkspaceReady: boolean;
  needsOnboarding: boolean;
  isLoading: boolean;
  error: string | null;
  isComposerModalOpen: boolean;
  setComposerModalOpen: (open: boolean) => void;
  composerPreset: ComposerPreset | null;
  openComposerWithPreset: (preset: ComposerPreset) => void;
  clearComposerPreset: () => void;
  // Home Feed & Social Graph
  feedPosts: VibeItem[];
  feedHasMore: boolean;
  feedLoading: boolean;
  feedLoadingMore: boolean;
  feedError: string | null;
  // VibeClips Feed, Bookmarks, Comments & Wellbeing Preferences
  clipFeed: VibeItem[];
  clipFeedHasMore: boolean;
  clipFeedLoading: boolean;
  clipFeedLoadingMore: boolean;
  clipFeedError: string | null;
  savedClipIds: Set<string>;
  clipPreferences: ClipPreferences;
  recommendationPreferences: RecommendationPreferences;
  updateRecommendationPreferences: (
    patch: Partial<RecommendationPreferences>,
    options?: { silent?: boolean; toastTitle?: string }
  ) => Promise<void>;
  resetRecommendationPreferences: () => Promise<void>;
  markItemNotInterested: (itemId: string) => Promise<void>;
  undoItemNotInterested: (itemId: string) => Promise<void>;
  hideTopicPreference: (topic: string) => Promise<void>;
  unhideTopicPreference: (topic: string) => Promise<void>;
  muteCreatorRecommendations: (creatorId: string, creatorHandle?: string) => Promise<void>;
  unmuteCreatorRecommendations: (creatorId: string) => Promise<void>;
  // VibeMoments
  moments: VibeMoment[];
  momentsLoading: boolean;
  momentsError: string | null;
  likedMomentIds: Set<string>;
  loadMoments: () => Promise<void>;
  createMoment: (input: CreateMomentInput) => Promise<VibeMoment>;
  updateMoment: (moment: VibeMoment, input: UpdateMomentInput) => Promise<VibeMoment>;
  deleteMoment: (moment: VibeMoment) => Promise<void>;
  toggleMomentLike: (moment: VibeMoment) => Promise<boolean>;
  fetchMomentLikers: (momentId: string) => Promise<MomentLikeRecord[]>;
  fetchAudienceCandidates: () => Promise<UserProfile[]>;
  loadClipsFeed: (options?: ClipsFeedQueryOptions) => Promise<void>;
  loadMoreClipsFeed: () => Promise<void>;
  toggleClipSave: (clipId: string, fallbackClip?: VibeItem) => Promise<void>;
  fetchClipComments: (clipId: string) => Promise<PostComment[]>;
  submitClipComment: (
    clipId: string,
    text: string,
    replyTo?: {
      parentCommentId: string;
      replyToAuthorId?: string;
      replyToHandle?: string;
    }
  ) => Promise<PostComment>;
  editClipComment: (commentId: string, text: string) => Promise<string>;
  removeClipComment: (clipId: string, commentId: string) => Promise<void>;
  fetchSharedClip: (clipId: string) => Promise<VibeItem | null>;
  shareClipLink: (clip: VibeItem) => Promise<void>;
  updateClipPreferences: (patch: Partial<ClipPreferences>) => Promise<void>;
  // VibeClips Studio Drafts & Interactive Polls
  fetchClipDrafts: () => Promise<ClipDraft[]>;
  fetchClipDraft: (draftId: string) => Promise<ClipDraft | null>;
  saveStudioDraft: (
    draftInput: Parameters<typeof saveClipDraft>[1]
  ) => Promise<ClipDraft>;
  removeClipDraft: (draftId: string) => Promise<void>;
  fetchClipPoll: (
    pollId: string
  ) => Promise<{ poll: ClipPoll | null; myVotedOptionId: StudioPollOptionId | null }>;
  voteOnClipPoll: (
    poll: ClipPoll,
    optionId: StudioPollOptionId
  ) => Promise<{ poll: ClipPoll; myVotedOptionId: StudioPollOptionId }>;
  followingIds: Set<string>;
  pendingFollowIds: Set<string>;
  blockedUsers: BlockedUserRecord[];
  blockedIdsSet: Set<string>;
  hiddenAuthorIds: Set<string>;
  savedIds: Set<string>;
  savedCollectionMap: Record<string, string | null>;
  collections: UserCollection[];
  incomingFollowRequests: FollowRequestItem[];
  loadHomeFeed: (options: HomeFeedQueryOptions) => Promise<void>;
  loadMoreHomeFeed: () => Promise<void>;
  refreshAll: () => Promise<void>;
  refreshActivities: () => Promise<void>;
  createVibe: (input: CreateVibeInput) => Promise<VibeItem>;
  updatePost: (postId: string, input: UpdatePostInput) => Promise<VibeItem>;
  updateClipMetadata: (clip: VibeItem, input: UpdateClipInput) => Promise<VibeItem>;
  loadCreatorWorkspace: () => Promise<CreatorWorkspaceSnapshot>;
  toggleBookmark: (id: string, fallbackItem?: VibeItem) => Promise<void>;
  likeOverrides: Record<string, { likedByMe: boolean; likesCount: number }>;
  saveOverrides: Record<string, { bookmarked: boolean; savesCount: number }>;
  shareOverrides: Record<string, number>;
  toggleLike: (postId: string, fallbackItem?: VibeItem) => Promise<void>;
  toggleClipVote: (
    clipId: string,
    meta?: { authorId?: string; preview?: string; fallbackClip?: VibeItem }
  ) => Promise<void>;
  recordClipViewCount: (clipId: string) => void;
  deleteVibe: (id: string) => Promise<void>;
  toggleFollow: (targetUserId: string, targetHandle?: string) => Promise<void>;
  blockUser: (
    targetUserId: string,
    targetName: string,
    targetHandle: string
  ) => Promise<void>;
  unblockUser: (targetUserId: string, targetHandle?: string) => Promise<void>;
  fetchPostComments: (postId: string) => Promise<PostComment[]>;
  submitPostComment: (
    postId: string,
    text: string,
    replyTo?: {
      parentCommentId: string;
      replyToAuthorId?: string;
      replyToHandle?: string;
    }
  ) => Promise<PostComment>;
  editPostComment: (commentId: string, text: string) => Promise<string>;
  removePostComment: (postId: string, commentId: string) => Promise<void>;
  fetchSharedPost: (postId: string) => Promise<VibeItem | null>;
  sharePostLink: (item: VibeItem) => Promise<void>;
  copyPostLink: (item: VibeItem) => Promise<void>;
  fetchOwnerPostDrafts: () => Promise<VibeItem[]>;
  fetchHashtagPosts: (params: {
    tag: string;
    pageSize?: number;
    cursor?: QueryDocumentSnapshot<DocumentData> | null;
  }) => Promise<{
    items: VibeItem[];
    nextCursor: QueryDocumentSnapshot<DocumentData> | null;
    hasMore: boolean;
  }>;
  // Full User Profile, Collections & Social Controls
  fetchUserProfileView: (params: { uid?: string; handle?: string }) => Promise<{
    profile: UserProfile | null;
    blockedByTarget: boolean;
    posts: VibeItem[];
    clips: VibeItem[];
  }>;
  fetchSavedPostsList: () => Promise<VibeItem[]>;
  fetchOwnerConnections: () => Promise<{
    followers: UserProfile[];
    following: UserProfile[];
  }>;
  fetchProfileConnections: (targetProfile: UserProfile) => Promise<{
    followers: UserProfile[];
    following: UserProfile[];
    restricted: boolean;
  }>;
  respondFollowRequest: (
    requesterId: string,
    requesterHandle: string,
    action: 'accept' | 'decline'
  ) => Promise<void>;
  removeFollower: (followerId: string, followerHandle: string) => Promise<void>;
  createCollection: (input: {
    name: string;
    description: string;
    visibility: 'private' | 'space';
    coverVariant?: CollectionCoverVariant;
    coverFile?: File | null;
  }) => Promise<UserCollection>;
  editCollection: (
    collectionId: string,
    input: {
      name: string;
      description: string;
      visibility: 'private' | 'space';
      coverVariant?: CollectionCoverVariant;
      coverFile?: File | null;
      removeCoverUrl?: boolean;
    }
  ) => Promise<void>;
  removeCollection: (collectionId: string) => Promise<void>;
  assignPostCollection: (postId: string, nextCollectionId: string | null) => Promise<void>;
  fetchPublicCollections: (ownerUid?: string) => Promise<UserCollection[]>;
  fetchCollectionPosts: (col: UserCollection) => Promise<VibeItem[]>;
  reportUserProfile: (
    targetUserId: string,
    reason: ReportReason,
    details: string,
    meta?: { targetLabel?: string; targetSnippet?: string }
  ) => Promise<{ reportId: string; createdAt: string }>;
  reportContent: (params: {
    targetType: ReportTargetType;
    targetId: string;
    targetAuthorId?: string;
    targetLabel?: string;
    targetSnippet?: string;
    screeningFlag?: string;
    reason: ReportReason;
    details: string;
  }) => Promise<{ reportId: string; createdAt: string }>;
  discoverCreators: (queryText: string) => Promise<UserProfile[]>;
  fetchExploreFeed: () => Promise<ExploreDiscoveryResult>;
  shareProfileLink: (targetProfile: UserProfile) => Promise<void>;
  // Notifications & Private Messaging
  unreadNotificationsCount: number;
  unreadMessagesCount: number;
  unreadByConversation: Record<string, number>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markNotificationUnread: (notificationId: string) => Promise<void>;
  deleteNotification: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  fetchConversations: () => Promise<ConversationRecord[]>;
  subscribeConversations: (
    onConversations: (conversations: ConversationRecord[]) => void,
    onError?: (err: unknown) => void
  ) => () => void;
  startConversation: (partnerUid: string) => Promise<ConversationRecord>;
  subscribeMessages: (
    conversationId: string,
    onMessages: (messages: DirectMessageRecord[]) => void,
    onError?: (err: unknown) => void
  ) => () => void;
  sendMessage: (params: {
    conversationId: string;
    recipientUid: string;
    body: string;
    replyTo?: MessageReplyMeta;
    mediaFile?: Blob;
    mediaKind?: DirectMessageKind;
    fileName?: string;
    audioDurationSec?: number;
    onProgress?: (percent: number) => void;
  }) => Promise<DirectMessageRecord>;
  deleteMessage: (params: {
    conversationId: string;
    messageId: string;
    mediaStoragePath?: string;
    nextLatestMessage?: DirectMessageRecord | null;
  }) => Promise<void>;
  togglePinConversation: (conversationId: string, currentlyPinned: boolean) => Promise<void>;
  deleteConversationForUser: (conversationId: string, partnerUid?: string) => Promise<void>;
  renameConversation: (conversationId: string, customName: string) => Promise<void>;
  updateConversationTheme: (conversationId: string, theme: ChatThemeId) => Promise<void>;
  toggleMessageReaction: (params: {
    messageId: string;
    emoji: string;
    currentReactions?: Record<string, string>;
  }) => Promise<void>;
  fetchMessagingConnections: () => Promise<UserProfile[]>;
  markMessagesRead: (
    items: Array<string | { id: string; delivered?: boolean; deliveredAt?: string }>
  ) => Promise<{ succeededIds: string[]; failedIds: string[] }>;
  markConversationAllRead: (
    conversationId: string,
    partnerUid?: string
  ) => Promise<{ succeededIds: string[]; failedIds: string[] }>;
  markAllMessagesRead: () => Promise<{ succeededIds: string[]; failedIds: string[] }>;
  activeChatConversationId: string | null;
  setActiveChatConversationId: (
    conversationId: string | null,
    partnerUid?: string | null
  ) => void;
  setTypingConversation: (conversationId: string | null) => void;
  subscribePartnerPresence: (
    partnerUid: string,
    onPresence: (presence: ChatPresenceRecord | null) => void
  ) => () => void;
  pushWebConfigured: boolean;
  pushWebSupported: boolean;
  pushPermissionState: NotificationPermission | 'unsupported';
  pushTokenRegistered: boolean;
  enableWebPushNotifications: () => Promise<boolean>;
  // Safety Center & Server-Verified Moderation
  staffRole: StaffRoleInfo;
  adminSession: AdminSessionInfo | null;
  isRestrictedAccount: boolean;
  youthSafeMode: boolean;
  refreshStaffRole: () => Promise<StaffRoleInfo>;
  fetchModerationQueue: (
    statusFilter?: 'all' | UserReportRecord['status']
  ) => Promise<UserReportRecord[]>;
  fetchModerationLogs: () => Promise<ModerationActionRecord[]>;
  fetchTargetPreview: (
    targetType: ReportTargetType,
    targetId: string
  ) => Promise<ModerationTargetPreview>;
  performModerationAction: (params: {
    report?: UserReportRecord;
    targetType: ReportTargetType;
    targetId: string;
    action: ModerationActionType;
    notes: string;
    targetAuthorId?: string;
  }) => Promise<ModerationActionRecord>;
  updateReportStatus: (
    reportId: string,
    status: UserReportRecord['status'],
    note?: string
  ) => Promise<void>;
  fetchModeratorsList: () => Promise<ModeratorRoleRecord[]>;
  grantModeratorRole: (identifier: string) => Promise<ModeratorRoleRecord>;
  removeModeratorRole: (uid: string) => Promise<void>;
  // Profile & Settings
  updateProfile: (input: UpdateProfileInput) => Promise<UserProfile>;
  saveUserSettings: (
    patch: Partial<Omit<UserSettings, 'userId' | 'updatedAt'>>
  ) => Promise<UserSettings | null>;
  acceptAllFollowRequests: () => Promise<number>;
  getAuthorInteractionStatus: (authorId: string) => Promise<{
    commentPolicy: CommentPolicy;
    interactionPolicy: InteractionPolicy;
    canComment: boolean;
    commentReason: string | null;
    canInteract: boolean;
    interactReason: string | null;
  }>;
  exportMyData: () => Promise<Record<string, unknown>>;
  fetchMyReports: () => Promise<UserReportRecord[]>;
  clearLocalCache: () => void;
  clearActivities: () => Promise<void>;
  triggerSimulatedError: () => Promise<void>;
  // Vibely Premium Subscription & Profile Customization
  premiumSubscription: PremiumSubscriptionRecord | null;
  premiumPayments: PremiumPaymentRecord[];
  premiumPaymentConfig: PremiumPaymentConfig | null;
  premiumCatalog: PremiumCatalogItem[];
  premiumEmailLogs: PremiumEmailLogRecord[];
  premiumLoading: boolean;
  isMyPremiumActive: boolean;
  effectiveMyPremiumCustomization: PremiumCustomization | null;
  authorPremiumMap: Record<string, AuthorPremiumState>;
  getAuthorPremiumState: (uid?: string | null) => AuthorPremiumState;
  ensureAuthorPremiumLoaded: (uids: string[]) => void;
  refreshPremiumState: () => Promise<void>;
  refreshPremiumEmailLogs: () => Promise<void>;
  sendPremiumTestEmail: () => Promise<{
    ok: boolean;
    status?: string;
    errorMessage?: string;
  }>;
  startPremiumTrial: () => Promise<void>;
  verifyPremiumCheckout: (sessionId: string) => Promise<void>;
  savePremiumCustomization: (customization: PremiumCustomization) => Promise<UserProfile>;
  applyPremiumCustomizationPatch: (
    patch: Partial<PremiumCustomization>
  ) => Promise<UserProfile>;
  cancelPremiumSubscription: () => Promise<void>;
  // Auth
  registerAccount: (input: RegisterEmailAccountInput) => Promise<void>;
  loginAccount: (email: string, password: string) => Promise<void>;
  loginGoogle: () => Promise<{ needsOnboarding: boolean; redirected?: boolean }>;
  loginApple: () => Promise<{ needsOnboarding: boolean; redirected?: boolean }>;
  sendPhoneVerificationCode: (
    phoneNumber: string,
    verifier: RecaptchaVerifier
  ) => Promise<ConfirmationResult>;
  confirmPhoneVerificationCode: (
    confirmationResult: ConfirmationResult,
    code: string
  ) => Promise<{ needsOnboarding: boolean }>;
  completeGoogleOnboarding: (input: CompleteGoogleOnboardingInput) => Promise<void>;
  sendResetPassword: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshEmailVerification: () => Promise<boolean>;
  logout: () => Promise<void>;
  deleteAccount: (password?: string, phoneReauthConfirmed?: boolean) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const DEFAULT_FEED_QUERY: HomeFeedQueryOptions = {
  scope: 'space',
  mood: 'All',
  hashtag: null,
  sort: 'newest',
};

const DEFAULT_CLIPS_QUERY: ClipsFeedQueryOptions = {
  scope: 'all',
  moodFilter: 'All',
  hashtag: null,
};

const CLIP_PREFS_STORAGE_KEY = 'vibely-clip-prefs';
const REC_PREFS_STORAGE_KEY = 'vibely-rec-prefs';

function readInitialClipPreferences(): ClipPreferences {
  try {
    const raw =
      window.localStorage.getItem(CLIP_PREFS_STORAGE_KEY) ||
      window.localStorage.getItem('vibespace-clip-prefs');
    if (!raw) return { ...DEFAULT_CLIP_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<ClipPreferences>;
    return {
      ...DEFAULT_CLIP_PREFERENCES,
      ...parsed,
      preferredMoods: Array.isArray(parsed.preferredMoods) ? parsed.preferredMoods : [],
      hiddenMoods: Array.isArray(parsed.hiddenMoods) ? parsed.hiddenMoods : [],
    };
  } catch {
    return { ...DEFAULT_CLIP_PREFERENCES };
  }
}

function readInitialRecommendationPreferences(): RecommendationPreferences {
  try {
    const raw = window.localStorage.getItem(REC_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RECOMMENDATION_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<RecommendationPreferences>;
    return {
      mode: parsed.mode === 'chronological' ? 'chronological' : 'recommended',
      personalizedEnabled: parsed.personalizedEnabled !== false,
      hideSpamAndLowQuality: parsed.hideSpamAndLowQuality !== false,
      preferredTopics: Array.isArray(parsed.preferredTopics)
        ? parsed.preferredTopics.slice(0, 16)
        : [],
      hiddenTopics: Array.isArray(parsed.hiddenTopics)
        ? parsed.hiddenTopics.slice(0, 24)
        : [],
      preferredMoods: Array.isArray(parsed.preferredMoods)
        ? parsed.preferredMoods.slice(0, 6)
        : [],
      hiddenMoods: Array.isArray(parsed.hiddenMoods)
        ? parsed.hiddenMoods.slice(0, 6)
        : [],
      mutedCreatorIds: Array.isArray(parsed.mutedCreatorIds)
        ? parsed.mutedCreatorIds.slice(0, 50)
        : [],
      notInterestedIds: Array.isArray(parsed.notInterestedIds)
        ? parsed.notInterestedIds.slice(0, 100)
        : [],
    };
  } catch {
    return { ...DEFAULT_RECOMMENDATION_PREFERENCES };
  }
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const { theme, setTheme, setAccentColor, setAccessibility } = useTheme();
  const { language, setLanguage, t, format } = useLanguage();
  const { navigate, navigateToPath } = useRouter();

  const [items, setItems] = useState<VibeItem[]>([]);
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState<boolean>(false);
  const [activitiesError, setActivitiesError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [userSettings, setUserSettings] = useState<UserSettings | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseAuthUser | null>(null);
  const [, setAuthRefreshTick] = useState(0);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(!isFirebaseConfigured);
  const [isInitialWorkspaceReady, setIsInitialWorkspaceReady] = useState<boolean>(
    !isFirebaseConfigured
  );
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [isComposerModalOpen, setComposerModalOpenState] = useState<boolean>(false);
  const [composerPreset, setComposerPreset] = useState<ComposerPreset | null>(null);
  const loadedWorkspaceUidRef = useRef<string | null>(null);

  const setComposerModalOpen = useCallback(
    (open: boolean) => {
      if (
        open &&
        typeof window !== 'undefined' &&
        window.matchMedia('(max-width: 767px)').matches
      ) {
        setComposerModalOpenState(false);
        navigate('create');
        return;
      }
      setComposerModalOpenState(open);
    },
    [navigate]
  );

  // Social sets & Home Feed state
  const [savedSet, setSavedSet] = useState<Set<string>>(() => new Set());
  const [savedClipsSet, setSavedClipsSet] = useState<Set<string>>(() => new Set());
  const [savedCollectionMap, setSavedCollectionMap] = useState<Record<string, string | null>>({});
  const [collections, setCollections] = useState<UserCollection[]>([]);
  const [incomingFollowRequests, setIncomingFollowRequests] = useState<FollowRequestItem[]>([]);
  const [likedSet, setLikedSet] = useState<Set<string>>(() => new Set());
  const [likedMomentSet, setLikedMomentSet] = useState<Set<string>>(() => new Set());
  const [clipVotedSet, setClipVotedSet] = useState<Set<string>>(() => new Set());
  const [likeOverrides, setLikeOverrides] = useState<
    Record<string, { likedByMe: boolean; likesCount: number }>
  >({});
  const likeOverridesRef = useRef<
    Record<string, { likedByMe: boolean; likesCount: number }>
  >({});
  const [saveOverrides, setSaveOverrides] = useState<
    Record<string, { bookmarked: boolean; savesCount: number }>
  >({});
  const saveOverridesRef = useRef<
    Record<string, { bookmarked: boolean; savesCount: number }>
  >({});
  const [shareOverrides, setShareOverrides] = useState<Record<string, number>>({});
  const shareOverridesRef = useRef<Record<string, number>>({});
  const likeQueueRef = useRef<Map<string, Promise<void>>>(new Map());
  const likeSeqRef = useRef<Map<string, number>>(new Map());
  const [followingIds, setFollowingIds] = useState<Set<string>>(() => new Set());
  const [pendingFollowIds, setPendingFollowIds] = useState<Set<string>>(() => new Set());
  const [blockedUsers, setBlockedUsers] = useState<BlockedUserRecord[]>([]);
  const [blockedByIds, setBlockedByIds] = useState<Set<string>>(() => new Set());
  const [staffRole, setStaffRole] = useState<StaffRoleInfo>({
    isAdmin: false,
    isModerator: false,
    canModerate: false,
  });
  const [adminSession, setAdminSession] = useState<AdminSessionInfo | null>(null);
  const [premiumSubscription, setPremiumSubscription] =
    useState<PremiumSubscriptionRecord | null>(null);
  const [premiumPayments, setPremiumPayments] = useState<PremiumPaymentRecord[]>([]);
  const [premiumPaymentConfig, setPremiumPaymentConfig] =
    useState<PremiumPaymentConfig | null>(null);
  const [premiumCatalog, setPremiumCatalog] = useState<PremiumCatalogItem[]>([]);
  const [premiumEmailLogs, setPremiumEmailLogs] = useState<PremiumEmailLogRecord[]>([]);
  const [premiumLoading, setPremiumLoading] = useState<boolean>(false);
  const [authorPremiumMap, setAuthorPremiumMap] = useState<
    Record<string, AuthorPremiumState>
  >({});
  const requestedAuthorPremiumRef = useRef<Set<string>>(new Set());

  const [feedPosts, setFeedPosts] = useState<VibeItem[]>([]);
  const [feedHasMore, setFeedHasMore] = useState<boolean>(false);
  const [feedLoading, setFeedLoading] = useState<boolean>(false);
  const [feedLoadingMore, setFeedLoadingMore] = useState<boolean>(false);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [clipFeed, setClipFeed] = useState<VibeItem[]>([]);
  const [clipFeedHasMore, setClipFeedHasMore] = useState<boolean>(false);
  const [clipFeedLoading, setClipFeedLoading] = useState<boolean>(false);
  const [clipFeedLoadingMore, setClipFeedLoadingMore] = useState<boolean>(false);
  const [clipFeedError, setClipFeedError] = useState<string | null>(null);
  const [clipPreferences, setClipPreferences] = useState<ClipPreferences>(
    readInitialClipPreferences
  );
  const [recommendationPreferences, setRecommendationPreferences] =
    useState<RecommendationPreferences>(readInitialRecommendationPreferences);
  const [moments, setMoments] = useState<VibeMoment[]>([]);
  const [momentsLoading, setMomentsLoading] = useState<boolean>(false);
  const [momentsError, setMomentsError] = useState<string | null>(null);
  const [unreadIncomingMessages, setUnreadIncomingMessages] = useState<DirectMessageRecord[]>([]);
  const [pushWebSupported, setPushWebSupported] = useState<boolean>(false);
  const [pushPermissionState, setPushPermissionState] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );
  const [pushTokenRegistered, setPushTokenRegistered] = useState<boolean>(false);

  const feedCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const activeFeedQueryRef = useRef<HomeFeedQueryOptions>(DEFAULT_FEED_QUERY);
  const clipCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const activeClipsQueryRef = useRef<ClipsFeedQueryOptions>(DEFAULT_CLIPS_QUERY);
  const isRegisteringRef = useRef<boolean>(false);
  const emittedNotifKeysRef = useRef<Set<string>>(new Set());
  const [activeChatConversationId, setActiveChatConversationIdState] = useState<string | null>(null);
  const activeChatConversationIdRef = useRef<string | null>(null);
  const activeChatPartnerUidRef = useRef<string | null>(null);
  const unreadIncomingRef = useRef<DirectMessageRecord[]>(unreadIncomingMessages);
  unreadIncomingRef.current = unreadIncomingMessages;
  const seenIncomingMessageIdsRef = useRef<Set<string>>(new Set());
  const deliveredAckedIdsRef = useRef<Set<string>>(new Set());
  const unreadListenerInitializedRef = useRef<boolean>(false);
  const seenActivityIdsRef = useRef<Set<string>>(new Set());
  const activitiesListenerInitializedRef = useRef<boolean>(false);
  const dmAlertConvTsRef = useRef<Map<string, number>>(new Map());
  const dmAlertGlobalTsRef = useRef<number[]>([]);
  const activeTypingConvRef = useRef<string | null>(null);
  const lastTypingSyncAtRef = useRef<number>(0);
  const typingClearTimerRef = useRef<number | null>(null);
  const senderNameCacheRef = useRef<Map<string, string>>(new Map());
  const authorPolicyCacheRef = useRef<
    Map<string, { commentPolicy: CommentPolicy; interactionPolicy: InteractionPolicy }>
  >(new Map());

  const isFirebaseMode = Boolean(isFirebaseConfigured && firebaseUser && !needsOnboarding);
  const youthSafeMode = Boolean(userSettings?.youthSafeMode);
  const isRestrictedAccount = profile?.safetyStatus === 'restricted';

  const blockedIdsSet = useMemo(() => {
    const set = new Set<string>();
    blockedUsers.forEach((b) => set.add(b.blockedUserId));
    return set;
  }, [blockedUsers]);

  const hiddenAuthorIds = useMemo(() => {
    const set = new Set<string>(blockedByIds);
    blockedUsers.forEach((b) => set.add(b.blockedUserId));
    return set;
  }, [blockedByIds, blockedUsers]);
  const hiddenAuthorIdsRef = useRef<Set<string>>(hiddenAuthorIds);
  hiddenAuthorIdsRef.current = hiddenAuthorIds;
  const pushNotificationsEnabledRef = useRef<boolean>(
    userSettings?.pushNotifications !== false
  );
  pushNotificationsEnabledRef.current = userSettings?.pushNotifications !== false;

  const activeNotifPrefs = useMemo(
    () => userSettings?.notificationPreferences ?? DEFAULT_NOTIFICATION_PREFERENCES,
    [userSettings?.notificationPreferences]
  );
  const activeNotifPrefsRef = useRef<NotificationCategoryPreferences>(activeNotifPrefs);
  activeNotifPrefsRef.current = activeNotifPrefs;

  const visibleActivities = useMemo(() => {
    return activities.filter((entry) => {
      if (
        entry.actorId &&
        entry.actorId !== firebaseUser?.uid &&
        hiddenAuthorIds.has(entry.actorId)
      ) {
        return false;
      }
      switch (entry.type) {
        case 'like':
          return activeNotifPrefs.likes;
        case 'comment':
          return activeNotifPrefs.comments;
        case 'reply':
          return activeNotifPrefs.replies;
        case 'follow':
        case 'follow_request':
        case 'follow_accepted':
          return activeNotifPrefs.follows;
        case 'clip_vote':
          return activeNotifPrefs.clipVotes;
        case 'system':
        case 'post_action':
        case 'poll':
          return activeNotifPrefs.system;
        default:
          return true;
      }
    });
  }, [activeNotifPrefs, activities, firebaseUser?.uid, hiddenAuthorIds]);

  const visibleIncomingFollowRequests = useMemo(() => {
    return incomingFollowRequests.filter(
      (req) => !hiddenAuthorIds.has(req.requesterId)
    );
  }, [hiddenAuthorIds, incomingFollowRequests]);

  const loadAuthenticatedWorkspace = useCallback(
    async (activeUser: FirebaseAuthUser | null) => {
      if (!activeUser || !isFirebaseConfigured) {
        setProfile(null);
        setUserSettings(null);
        setItems([]);
        setActivities([]);
        setFeedPosts([]);
        setClipFeed([]);
        setSavedSet(new Set());
        setSavedClipsSet(new Set());
        setSavedCollectionMap({});
        setCollections([]);
        setComposerPreset(null);
        setIncomingFollowRequests([]);
        setLikedSet(new Set());
        setLikedMomentSet(new Set());
        setClipVotedSet(new Set());
        setFollowingIds(new Set());
        setPendingFollowIds(new Set());
        setBlockedUsers([]);
        setBlockedByIds(new Set());
        setStaffRole({ isAdmin: false, isModerator: false, canModerate: false });
        setAdminSession(null);
        setPremiumSubscription(null);
        setPremiumPayments([]);
        setPremiumCatalog([]);
        setAuthorPremiumMap({});
        requestedAuthorPremiumRef.current.clear();
        feedCursorRef.current = null;
        clipCursorRef.current = null;
        setFeedHasMore(false);
        setClipFeedHasMore(false);
        setNeedsOnboarding(false);
        setError(null);
        loadedWorkspaceUidRef.current = null;
        setIsLoading(false);
        setIsInitialWorkspaceReady(true);
        return;
      }

      setIsLoading(true);
      setError(null);
      try {
        const rawFbProfile = await getUserPublicProfile(activeUser.uid);
        if (!rawFbProfile) {
          setProfile(null);
          setUserSettings(null);
          setItems([]);
          setActivities([]);
          setFeedPosts([]);
          setClipFeed([]);
          setStaffRole({ isAdmin: false, isModerator: false, canModerate: false });
          setPremiumSubscription(null);
          setPremiumPayments([]);
          setPremiumCatalog([]);
          setNeedsOnboarding(true);
          return;
        }

        const fbProfile =
          (await syncExpiredPremiumIfNeeded(activeUser.uid, rawFbProfile)) ?? rawFbProfile;
        setNeedsOnboarding(false);
        setProfile(fbProfile);
        if (isAccountVerified(activeUser)) {
          void ensureMyE2EEIdentity(activeUser.uid);
        }
        void Promise.all([
          getUserPremiumSubscription(activeUser.uid).catch(() => null),
          listUserPremiumPayments(activeUser.uid).catch(() => []),
          fetchPremiumPaymentConfig().catch(() => null),
          listActivePremiumCatalogItems().catch(() => []),
        ]).then(([subRecord, paymentRecords, paymentConfig, catalogItems]) => {
          setPremiumSubscription(subRecord);
          setPremiumPayments(paymentRecords);
          if (paymentConfig) {
            setPremiumPaymentConfig(paymentConfig);
          }
          setPremiumCatalog(catalogItems);
          if (isPremiumActive(fbProfile) && fbProfile.premiumExpiresAt) {
            const remaining = getRemainingDays(fbProfile.premiumExpiresAt);
            if (remaining >= 1 && remaining <= 5) {
              void ensurePremiumExpiringNotification({
                uid: activeUser.uid,
                expiresAt: fbProfile.premiumExpiresAt,
                remainingDays: remaining,
                language,
              });
            }
          }
          if (subRecord?.stripeSubscriptionId) {
            void syncPremiumStripeStatus()
              .then((syncRes) => {
                if (syncRes.renewed) {
                  void getUserPublicProfile(activeUser.uid, { bypassCache: true }).then((p) => {
                    if (p) setProfile(p);
                  });
                  void getUserPremiumSubscription(activeUser.uid).then((s) => {
                    if (s) setPremiumSubscription(s);
                  });
                  void listUserPremiumPayments(activeUser.uid).then(setPremiumPayments);
                }
              })
              .catch(() => {});
          }
        });

        const [
          fbSettings,
          social,
          fbNotifs,
          fbCollections,
          fbFollowRequests,
          fbStaffRole,
        ] = await Promise.all([
          getUserSettings(activeUser.uid),
          loadUserSocialState(activeUser.uid),
          listFirebaseNotifications(activeUser.uid),
          listUserCollections(activeUser.uid).catch(() => []),
          listIncomingFollowRequests(activeUser.uid).catch(() => []),
          Promise.race([
            fetchAdminSession().then((session) => ({
              role: {
                isAdmin: session.isAdmin,
                isModerator: session.isModerator,
                canModerate: session.canModerate,
              },
              session,
            })),
            new Promise<never>((_, reject) =>
              window.setTimeout(() => reject(new Error('admin_session_timeout')), 1200)
            ),
          ]).catch(async () => ({
            role: await checkStaffRole(activeUser.uid, activeUser.email).catch(() => ({
              isAdmin: false,
              isModerator: false,
              canModerate: false,
            })),
            session: null as AdminSessionInfo | null,
          })),
        ]);

        setStaffRole(fbStaffRole.role);
        setAdminSession(fbStaffRole.session);

        const hiddenIds = new Set<string>([
          ...social.blockedIdsSet,
          ...social.blockedByIdsSet,
        ]);

        let resolvedFollowRequests = fbFollowRequests;
        if (
          fbSettings?.autoApproveFollowRequests &&
          isAccountVerified(activeUser) &&
          fbFollowRequests.length > 0
        ) {
          let approvedCount = 0;
          const remaining: FollowRequestItem[] = [];
          for (const req of fbFollowRequests) {
            try {
              await respondToFollowRequest(activeUser.uid, req.requesterId, 'accept');
              approvedCount += 1;
            } catch {
              remaining.push(req);
            }
          }
          resolvedFollowRequests = remaining;
          if (approvedCount > 0) {
            setProfile((prev) =>
              prev
                ? {
                    ...prev,
                    followersCount: (prev.followersCount ?? 0) + approvedCount,
                  }
                : prev
            );
          }
        }

        setSavedSet(social.savedSet);
        setSavedClipsSet(social.savedClipsSet);
        setSavedCollectionMap(social.savedCollectionMap);
        setCollections(fbCollections);
        setIncomingFollowRequests(resolvedFollowRequests);
        setLikedSet(social.likedSet);
        setLikedMomentSet(social.likedMomentSet);
        setClipVotedSet(social.clipVotedSet);
        likeOverridesRef.current = {};
        setLikeOverrides({});
        saveOverridesRef.current = {};
        setSaveOverrides({});
        shareOverridesRef.current = {};
        setShareOverrides({});
        setFollowingIds(social.followingSet);
        setPendingFollowIds(social.pendingFollowSet);
        setBlockedUsers(social.blockedUsers);
        setBlockedByIds(social.blockedByIdsSet);

        const resolvedClipPrefs =
          fbSettings?.clipPreferences ?? readInitialClipPreferences();
        setClipPreferences(resolvedClipPrefs);
        const resolvedRecPrefs =
          fbSettings?.recommendationPreferences ??
          readInitialRecommendationPreferences();
        setRecommendationPreferences(resolvedRecPrefs);
        try {
          window.localStorage.setItem(
            CLIP_PREFS_STORAGE_KEY,
            JSON.stringify(resolvedClipPrefs)
          );
          window.localStorage.setItem(
            REC_PREFS_STORAGE_KEY,
            JSON.stringify(resolvedRecPrefs)
          );
        } catch {
          // Ignore storage errors
        }

        if (fbSettings) {
          setUserSettings(fbSettings);
          setTheme(fbSettings.theme);
          setLanguage(fbSettings.language);
          if (fbSettings.accentColor) {
            setAccentColor(fbSettings.accentColor);
          }
          if (fbSettings.accessibility) {
            setAccessibility(fbSettings.accessibility);
          }
        }

        const [fbItems, initialFeed, initialClips, initialMoments] = await Promise.all([
          listFirebaseWorkspaceItems(activeUser.uid, {
            savedSet: social.savedSet,
            savedClipsSet: social.savedClipsSet,
            likedSet: social.likedSet,
            clipVotedSet: social.clipVotedSet,
            hiddenAuthorIds: hiddenIds,
          }),
          fetchPaginatedHomePosts({
            uid: activeUser.uid,
            ...activeFeedQueryRef.current,
            pageSize: 8,
            cursor: null,
            savedSet: social.savedSet,
            likedSet: social.likedSet,
            followingSet: social.followingSet,
            hiddenAuthorIds: hiddenIds,
          }),
          fetchPaginatedClipsFeed({
            uid: activeUser.uid,
            ...activeClipsQueryRef.current,
            feedOrder: resolvedClipPrefs.feedOrder,
            preferredMoods: resolvedClipPrefs.preferredMoods,
            hiddenMoods: resolvedClipPrefs.hiddenMoods,
            pageSize: 12,
            cursor: null,
            clipVotedSet: social.clipVotedSet,
            savedClipsSet: social.savedClipsSet,
            followingSet: social.followingSet,
            hiddenAuthorIds: hiddenIds,
          }),
          listMomentsFeed({
            uid: activeUser.uid,
            hiddenAuthorIds: hiddenIds,
            followingIds: social.followingSet,
          }),
        ]);

        setItems(fbItems);
        setActivities(fbNotifs);
        setFeedPosts(initialFeed.items);
        feedCursorRef.current = initialFeed.nextCursor;
        setFeedHasMore(initialFeed.hasMore);
        setFeedError(null);
        setClipFeed(initialClips.items);
        clipCursorRef.current = initialClips.nextCursor;
        setClipFeedHasMore(initialClips.hasMore);
        setClipFeedError(null);
        setMoments(initialMoments);
        setMomentsError(null);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : getTranslations().errors.workspaceLoadFailed;
        setError(message);
      } finally {
        loadedWorkspaceUidRef.current = activeUser.uid;
        setIsLoading(false);
        setIsInitialWorkspaceReady(true);
      }
    },
    [setAccentColor, setAccessibility, setLanguage, setTheme]
  );

  useEffect(() => {
    if (!auth || !isFirebaseConfigured) {
      setIsAuthReady(true);
      setIsLoading(false);
      setIsInitialWorkspaceReady(true);
      return;
    }

    let redirectUnsubscribed = false;
    void consumePendingAuthRedirectResult()
      .then((redirectOutcome) => {
        if (redirectUnsubscribed || !redirectOutcome.user) return;
        setFirebaseUser(redirectOutcome.user);
      })
      .catch((err) => {
        if (redirectUnsubscribed) return;
        const providerCtx =
          err && typeof err === 'object'
            ? (err as { __vibelyProvider?: AuthProviderType }).__vibelyProvider
            : undefined;
        showToast({
          variant: 'error',
          title: t.authModal.genericLoginError,
          description: mapFirebaseAuthError(err, language, providerCtx),
        });
      });

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setIsAuthReady(true);
      if (isRegisteringRef.current) {
        return;
      }
      if (!user) {
        loadedWorkspaceUidRef.current = null;
      } else if (loadedWorkspaceUidRef.current !== user.uid) {
        setIsInitialWorkspaceReady(false);
      }
      void loadAuthenticatedWorkspace(user);
    });

    return () => {
      redirectUnsubscribed = true;
      unsubscribe();
    };
  }, [language, loadAuthenticatedWorkspace, showToast, t.authModal.genericLoginError]);

  useEffect(() => {
    seenActivityIdsRef.current.clear();
    activitiesListenerInitializedRef.current = false;

    if (!isFirebaseConfigured || !isAccountVerified(firebaseUser) || needsOnboarding || !firebaseUser) {
      return;
    }
    const uid = firebaseUser.uid;
    const unsubscribe = subscribeFirebaseNotifications(
      uid,
      (entries) => {
        setActivities(entries);
        setActivitiesError(null);

        if (activitiesListenerInitializedRef.current && pushNotificationsEnabledRef.current) {
          const prefs = activeNotifPrefsRef.current;
          const hiddenIds = hiddenAuthorIdsRef.current;
          const fresh = entries.filter((entry) => {
            if (entry.read || seenActivityIdsRef.current.has(entry.id)) return false;
            if (entry.actorId && entry.actorId !== uid && hiddenIds.has(entry.actorId)) {
              return false;
            }
            switch (entry.type) {
              case 'like':
                return prefs.likes;
              case 'comment':
                return prefs.comments;
              case 'reply':
                return prefs.replies;
              case 'follow':
              case 'follow_request':
              case 'follow_accepted':
                return prefs.follows;
              case 'clip_vote':
                return prefs.clipVotes;
              case 'system':
              case 'post_action':
              case 'poll':
                return prefs.system;
              default:
                return true;
            }
          });

          if (fresh.length > 0) {
            const latest = fresh[0];
            if (shouldAllowToastDuringQuietHours(uid, latest.type)) {
              const localPrefs = loadLocalNotificationSettings(uid);
              const hidePreview = localPrefs.hideLockScreenPreview;
              const title = hidePreview
                ? 'Vibely'
                : latest.actorName
                ? `${latest.actorName} · Vibely`
                : 'Vibely';
              const body = hidePreview
                ? 'Masz nowe powiadomienie'
                : latest.previewText
                ? `${latest.title}: ${latest.previewText}`
                : latest.title;
              showToast({
                variant: 'info',
                title,
                description: body,
              });
              if (
                typeof window !== 'undefined' &&
                'Notification' in window &&
                document.hidden &&
                window.Notification.permission === 'granted'
              ) {
                try {
                  new window.Notification(title, {
                    body,
                    icon:
                      !hidePreview &&
                      latest.actorAvatarUrl &&
                      (latest.actorAvatarUrl.startsWith('https://') ||
                        latest.actorAvatarUrl.startsWith('/'))
                        ? latest.actorAvatarUrl
                        : '/pwa-192x192.png',
                    tag: `vibely-notif-${latest.id}`,
                  });
                } catch {
                  // Ignore browser notification errors in restricted iframes
                }
              }
            }
          }
        }

        entries.forEach((entry) => seenActivityIdsRef.current.add(entry.id));
        activitiesListenerInitializedRef.current = true;
      },
      (err) => {
        setActivitiesError(
          err instanceof Error
            ? err.message
            : getTranslations().errors.workspaceLoadFailed
        );
      }
    );
    return () => unsubscribe();
  }, [firebaseUser, needsOnboarding, showToast]);

  // Global real-time unread messages, delivery acknowledgements & new-message notifications
  useEffect(() => {
    seenIncomingMessageIdsRef.current.clear();
    deliveredAckedIdsRef.current.clear();
    locallyMarkedReadIdsRef.current.clear();
    queuedAllReadConvsRef.current.clear();
    unreadListenerInitializedRef.current = false;

    if (!isFirebaseConfigured || !isAccountVerified(firebaseUser) || needsOnboarding || !firebaseUser) {
      setUnreadIncomingMessages([]);
      return;
    }

    const uid = firebaseUser.uid;
    const unsubscribe = subscribeUnreadIncomingMessages(
      uid,
      (messages) => {
        const hiddenIds = hiddenAuthorIdsRef.current;
        const isDocVisible =
          typeof document === 'undefined' || document.visibilityState === 'visible';
        const activeConvId = activeChatConversationIdRef.current;
        const activePartnerUid = activeChatPartnerUidRef.current;
        const matchesActiveChat = (msg: DirectMessageRecord) =>
          Boolean(activeConvId) &&
          (msg.conversationId === activeConvId ||
            (Boolean(activePartnerUid) && msg.senderId === activePartnerUid));

        const activeAutoReadTargets = isDocVisible && activeConvId
          ? messages.filter(
              (msg) =>
                matchesActiveChat(msg) &&
                !pendingReadIdsRef.current.has(msg.id) &&
                !locallyMarkedReadIdsRef.current.has(msg.id)
            )
          : [];

        if (activeAutoReadTargets.length > 0) {
          activeAutoReadTargets.forEach((msg) => {
            pendingReadIdsRef.current.add(msg.id);
            locallyMarkedReadIdsRef.current.add(msg.id);
            seenIncomingMessageIdsRef.current.add(msg.id);
          });
          window.setTimeout(() => {
            void markConversationMessagesRead(
              activeAutoReadTargets.map((msg) => ({
                id: msg.id,
                delivered: msg.delivered,
                deliveredAt: msg.deliveredAt,
              }))
            )
              .then((res) => {
                const failedSet = new Set(res.failedIds);
                failedSet.forEach((id) => locallyMarkedReadIdsRef.current.delete(id));
              })
              .catch(() => {
                activeAutoReadTargets.forEach((msg) =>
                  locallyMarkedReadIdsRef.current.delete(msg.id)
                );
              })
              .finally(() => {
                activeAutoReadTargets.forEach((msg) =>
                  pendingReadIdsRef.current.delete(msg.id)
                );
              });
          }, 0);
        }

        const effectiveUnread = messages.filter(
          (msg) =>
            !pendingReadIdsRef.current.has(msg.id) &&
            !locallyMarkedReadIdsRef.current.has(msg.id) &&
            !(isDocVisible && matchesActiveChat(msg))
        );

        setUnreadIncomingMessages(effectiveUnread);

        const undeliveredIds = effectiveUnread
          .filter(
            (msg) =>
              !msg.delivered &&
              !deliveredAckedIdsRef.current.has(msg.id) &&
              !hiddenIds.has(msg.senderId)
          )
          .map((msg) => msg.id);

        if (undeliveredIds.length > 0) {
          undeliveredIds.forEach((id) => deliveredAckedIdsRef.current.add(id));
          window.setTimeout(() => {
            void markConversationMessagesDelivered(undeliveredIds)
              .then((res) => {
                if (res.failedIds.length > 0) {
                  res.failedIds.forEach((id) => deliveredAckedIdsRef.current.delete(id));
                }
              })
              .catch(() => {
                undeliveredIds.forEach((id) => deliveredAckedIdsRef.current.delete(id));
              });
          }, 0);
        }

        if (unreadListenerInitializedRef.current) {
          const newlyArrived = effectiveUnread.filter(
            (msg) =>
              !seenIncomingMessageIdsRef.current.has(msg.id) &&
              !hiddenIds.has(msg.senderId) &&
              msg.conversationId !== activeChatConversationIdRef.current
          );
          if (
            newlyArrived.length > 0 &&
            pushNotificationsEnabledRef.current &&
            loadLocalPushPreferences().dm !== false
          ) {
            const latest = newlyArrived[0];
            const nowMs = Date.now();
            const lastConvAlert = dmAlertConvTsRef.current.get(latest.conversationId) ?? 0;
            const recentGlobalAlerts = dmAlertGlobalTsRef.current.filter(
              (ts) => nowMs - ts < 60_000
            );
            const lastGlobalAlert = recentGlobalAlerts[recentGlobalAlerts.length - 1] ?? 0;
            const canShowDmPopup =
              nowMs - lastConvAlert >= 20_000 &&
              nowMs - lastGlobalAlert >= 5_000 &&
              recentGlobalAlerts.length < 3;

            if (canShowDmPopup) {
              dmAlertConvTsRef.current.set(latest.conversationId, nowMs);
              dmAlertGlobalTsRef.current = [...recentGlobalAlerts, nowMs];
              void (async () => {
              let senderName = senderNameCacheRef.current.get(latest.senderId);
              if (!senderName) {
                const senderProfile = await getUserPublicProfile(latest.senderId).catch(
                  () => null
                );
                senderName =
                  senderProfile?.displayName ||
                  (senderProfile?.handle ? `@${senderProfile.handle}` : 'Vibely');
                senderNameCacheRef.current.set(latest.senderId, senderName);
              }
              const title = interpolate(getTranslations().activity.newMessageFrom, {
                name: senderName,
              });
              let preview = decodeMessagePayload(latest.body).body.trim().slice(0, 90);
              if (
                latest.isEncrypted &&
                latest.ciphertext &&
                latest.iv &&
                (!preview || latest.decryptionFailed)
              ) {
                const dec = await decryptTextForConversation({
                  myUid: uid,
                  partnerUid: latest.senderId,
                  conversationId: latest.conversationId,
                  ciphertext: latest.ciphertext,
                  iv: latest.iv,
                  encryptionVersion: latest.encryptionVersion,
                });
                const cleanDecrypted = dec.ok ? decodeMessagePayload(dec.text).body.trim() : '';
                if (cleanDecrypted) {
                  preview = cleanDecrypted.slice(0, 90);
                } else if (latest.messageKind === 'image') {
                  preview = `📷 ${getTranslations().messages.photoPreviewLabel}`;
                } else if (latest.messageKind === 'video') {
                  preview = `🎬 ${getTranslations().messages.videoPreviewLabel}`;
                } else if (latest.messageKind === 'audio') {
                  preview = `🎤 ${getTranslations().messages.voicePreviewLabel}`;
                } else {
                  preview = `🔒 ${getTranslations().messages.e2eeLockedPreview || 'Encrypted message'}`;
                }
              } else if (!preview && latest.messageKind && latest.messageKind !== 'text') {
                preview =
                  latest.messageKind === 'image'
                    ? `📷 ${getTranslations().messages.photoPreviewLabel}`
                    : latest.messageKind === 'video'
                    ? `🎬 ${getTranslations().messages.videoPreviewLabel}`
                    : `🎤 ${getTranslations().messages.voicePreviewLabel}`;
              }
              if (!shouldAllowToastDuringQuietHours(uid, 'dm')) {
                return;
              }
              const localPrefs = loadLocalNotificationSettings(uid);
              const hidePreview = localPrefs.hideLockScreenPreview;
              const displayTitle = hidePreview ? 'Vibely' : title;
              const displayBody = hidePreview ? 'Nowa prywatna wiadomość' : preview;
              showToast({
                variant: 'info',
                title: displayTitle,
                description: displayBody,
              });
              if (
                typeof window !== 'undefined' &&
                'Notification' in window &&
                document.hidden &&
                window.Notification.permission === 'granted'
              ) {
                try {
                  new window.Notification(displayTitle, {
                    body: displayBody,
                    icon: '/pwa-192x192.png',
                    tag: `vibely-dm-${latest.conversationId}`,
                  });
                } catch {
                  // Ignore browser notification errors in restricted iframes
                }
                }
              })();
            }
          }
        }

        messages.forEach((m) => seenIncomingMessageIdsRef.current.add(m.id));
        unreadListenerInitializedRef.current = true;
      },
      () => {
        // Ignore transient unread subscription errors silently
      }
    );

    return () => unsubscribe();
  }, [firebaseUser, needsOnboarding, showToast]);

  // Live online & last-active heartbeat in Firestore chatPresence/{uid}
  useEffect(() => {
    if (!isFirebaseConfigured || !isAccountVerified(firebaseUser) || needsOnboarding || !firebaseUser) {
      return;
    }

    const uid = firebaseUser.uid;
    const syncPresence = (online: boolean) => {
      void updateMyChatPresence({
        uid,
        isOnline: online,
        typingToConversationId: online ? activeTypingConvRef.current : null,
      });
    };

    syncPresence(!document.hidden);

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        syncPresence(true);
      }
    }, 30000);

    const handleVisibility = () => {
      if (document.hidden) {
        activeTypingConvRef.current = null;
        syncPresence(false);
      } else {
        syncPresence(true);
      }
    };

    const handlePageHide = () => {
      activeTypingConvRef.current = null;
      syncPresence(false);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      if (typingClearTimerRef.current !== null) {
        window.clearTimeout(typingClearTimerRef.current);
        typingClearTimerRef.current = null;
      }
      activeTypingConvRef.current = null;
      syncPresence(false);
    };
  }, [firebaseUser, needsOnboarding]);

  // Check optional Web Push capability & subscribe to foreground FCM payloads
  useEffect(() => {
    let cancelled = false;
    void isWebPushSupported().then((supported) => {
      if (cancelled) return;
      setPushWebSupported(supported);
      if ('Notification' in window) {
        setPushPermissionState(window.Notification.permission);
      }
    });

    if (!isFirebaseConfigured || !isAccountVerified(firebaseUser) || needsOnboarding) {
      return () => {
        cancelled = true;
      };
    }

    // Always listen to server W3C Web Push messages and notification deep links
    // from /firebase-messaging-sw.js (independent of Firebase FCM VAPID key).
    const uidForPush = firebaseUser?.uid || '';
    const unsubSwPush = subscribeServiceWorkerPushMessages({
      onPushReceived: (payload) => {
        if (!pushNotificationsEnabledRef.current) return;
        const convId = payload.data?.conversationId;
        if (convId && convId === activeChatConversationIdRef.current) return;
        const pushType = convId ? 'dm' : 'system';
        if (uidForPush && !shouldAllowToastDuringQuietHours(uidForPush, pushType)) return;
        const hidePreview = uidForPush
          ? loadLocalNotificationSettings(uidForPush).hideLockScreenPreview
          : false;
        showToast({
          variant: 'info',
          title: hidePreview ? 'Vibely' : payload.title || 'Vibely',
          description: hidePreview ? 'Masz nowe powiadomienie' : payload.body || undefined,
        });
      },
      onNavigate: (url) => {
        if (typeof window !== 'undefined' && url.startsWith('/')) {
          window.history.pushState({}, '', url);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }
      },
      onSubscriptionChanged: () => {
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          window.Notification.permission === 'granted' &&
          pushNotificationsEnabledRef.current
        ) {
          void subscribeDeviceToWebPush({
            user: firebaseUser,
            preferences: loadLocalPushPreferences(),
          }).catch(() => {});
        }
      },
    });

    // Silently register/sync Web Push subscription on login/install when permission is already granted
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted' &&
      pushNotificationsEnabledRef.current
    ) {
      void subscribeDeviceToWebPush({
        user: firebaseUser,
        preferences: loadLocalPushPreferences(),
      }).catch(() => {});
    }

    let unsubPush: (() => void) | null = null;
    if (isWebPushConfigured) {
      void subscribeForegroundPushMessages((payload) => {
        if (!pushNotificationsEnabledRef.current) return;
        const convId = payload.data?.conversationId;
        if (convId && convId === activeChatConversationIdRef.current) return;
        const pushType = convId ? 'dm' : 'system';
        if (uidForPush && !shouldAllowToastDuringQuietHours(uidForPush, pushType)) return;
        const hidePreview = uidForPush
          ? loadLocalNotificationSettings(uidForPush).hideLockScreenPreview
          : false;
        const title = hidePreview ? 'Vibely' : payload.notification?.title || 'Vibely';
        const description = hidePreview
          ? 'Masz nowe powiadomienie'
          : payload.notification?.body;
        showToast({
          variant: 'info',
          title,
          description,
        });
      }).then((unsub) => {
        if (cancelled) {
          unsub();
        } else {
          unsubPush = unsub;
        }
      });
    }

    return () => {
      cancelled = true;
      unsubPush?.();
      unsubSwPush();
    };
  }, [firebaseUser, needsOnboarding, showToast]);

  const refreshActivities = useCallback(async () => {
    if (!firebaseUser?.uid || !isFirebaseConfigured) return;
    setActivitiesLoading(true);
    setActivitiesError(null);
    try {
      const [fbNotifs, fbReqs] = await Promise.all([
        listFirebaseNotifications(firebaseUser.uid),
        listIncomingFollowRequests(firebaseUser.uid).catch(() => []),
      ]);
      setActivities(fbNotifs);
      setIncomingFollowRequests(fbReqs);
    } catch (err) {
      setActivitiesError(
        err instanceof Error
          ? err.message
          : getTranslations().errors.workspaceLoadFailed
      );
    } finally {
      setActivitiesLoading(false);
    }
  }, [firebaseUser?.uid]);

  const loadHomeFeed = useCallback(
    async (options: HomeFeedQueryOptions) => {
      activeFeedQueryRef.current = options;
      if (!firebaseUser) return;
      setFeedLoading(true);
      setFeedError(null);
      feedCursorRef.current = null;
      try {
        const result = await fetchPaginatedHomePosts({
          uid: firebaseUser.uid,
          ...options,
          pageSize: 8,
          cursor: null,
          savedSet,
          likedSet,
          followingSet: followingIds,
          hiddenAuthorIds,
        });
        setFeedPosts(result.items);
        feedCursorRef.current = result.nextCursor;
        setFeedHasMore(result.hasMore);
      } catch (err) {
        setFeedError(
          err instanceof Error ? err.message : getTranslations().errors.workspaceLoadFailed
        );
      } finally {
        setFeedLoading(false);
      }
    },
    [firebaseUser, followingIds, hiddenAuthorIds, likedSet, savedSet]
  );

  const loadMoreHomeFeed = useCallback(async () => {
    if (!firebaseUser || !feedHasMore || feedLoadingMore || !feedCursorRef.current) return;
    setFeedLoadingMore(true);
    try {
      const result = await fetchPaginatedHomePosts({
        uid: firebaseUser.uid,
        ...activeFeedQueryRef.current,
        pageSize: 8,
        cursor: feedCursorRef.current,
        savedSet,
        likedSet,
        followingSet: followingIds,
        hiddenAuthorIds,
      });
      setFeedPosts((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const additions = result.items.filter((item) => !existingIds.has(item.id));
        return [...prev, ...additions];
      });
      feedCursorRef.current = result.nextCursor;
      setFeedHasMore(result.hasMore);
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.errors.errorStateTitle,
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setFeedLoadingMore(false);
    }
  }, [
    feedHasMore,
    feedLoadingMore,
    firebaseUser,
    followingIds,
    hiddenAuthorIds,
    likedSet,
    savedSet,
    showToast,
    t.errors.errorStateTitle,
  ]);

  const loadClipsFeed = useCallback(
    async (options?: ClipsFeedQueryOptions) => {
      const nextQuery = options ?? activeClipsQueryRef.current;
      activeClipsQueryRef.current = nextQuery;
      if (!firebaseUser) return;
      setClipFeedLoading(true);
      setClipFeedError(null);
      clipCursorRef.current = null;
      try {
        const result = await fetchPaginatedClipsFeed({
          uid: firebaseUser.uid,
          ...nextQuery,
          feedOrder: clipPreferences.feedOrder,
          preferredMoods: clipPreferences.preferredMoods,
          hiddenMoods: clipPreferences.hiddenMoods,
          pageSize: 12,
          cursor: null,
          clipVotedSet,
          savedClipsSet,
          followingSet: followingIds,
          hiddenAuthorIds,
        });
        setClipFeed(result.items);
        clipCursorRef.current = result.nextCursor;
        setClipFeedHasMore(result.hasMore);
      } catch (err) {
        setClipFeedError(
          err instanceof Error ? err.message : getTranslations().errors.workspaceLoadFailed
        );
      } finally {
        setClipFeedLoading(false);
      }
    },
    [
      clipPreferences.feedOrder,
      clipPreferences.hiddenMoods,
      clipPreferences.preferredMoods,
      clipVotedSet,
      firebaseUser,
      followingIds,
      hiddenAuthorIds,
      savedClipsSet,
    ]
  );

  const loadMoreClipsFeed = useCallback(async () => {
    if (!firebaseUser || !clipFeedHasMore || clipFeedLoadingMore || !clipCursorRef.current) {
      return;
    }
    setClipFeedLoadingMore(true);
    try {
      const result = await fetchPaginatedClipsFeed({
        uid: firebaseUser.uid,
        ...activeClipsQueryRef.current,
        feedOrder: clipPreferences.feedOrder,
        preferredMoods: clipPreferences.preferredMoods,
        hiddenMoods: clipPreferences.hiddenMoods,
        pageSize: 12,
        cursor: clipCursorRef.current,
        clipVotedSet,
        savedClipsSet,
        followingSet: followingIds,
        hiddenAuthorIds,
      });
      setClipFeed((prev) => {
        const existing = new Set(prev.map((c) => c.id));
        const additions = result.items.filter((c) => !existing.has(c.id));
        return [...prev, ...additions];
      });
      clipCursorRef.current = result.nextCursor;
      setClipFeedHasMore(result.hasMore);
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.errors.errorStateTitle,
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setClipFeedLoadingMore(false);
    }
  }, [
    clipFeedHasMore,
    clipFeedLoadingMore,
    clipPreferences.feedOrder,
    clipPreferences.hiddenMoods,
    clipPreferences.preferredMoods,
    clipVotedSet,
    firebaseUser,
    followingIds,
    hiddenAuthorIds,
    savedClipsSet,
    showToast,
    t.errors.errorStateTitle,
  ]);

  const loadMoments = useCallback(async () => {
    if (!firebaseUser) return;
    setMomentsLoading(true);
    setMomentsError(null);
    try {
      const list = await listMomentsFeed({
        uid: firebaseUser.uid,
        hiddenAuthorIds,
        followingIds,
      });
      setMoments(list);
    } catch (err) {
      setMomentsError(
        err instanceof Error ? err.message : getTranslations().errors.workspaceLoadFailed
      );
    } finally {
      setMomentsLoading(false);
    }
  }, [firebaseUser, followingIds, hiddenAuthorIds]);

  const fetchAudienceCandidates = useCallback(async (): Promise<UserProfile[]> => {
    if (!firebaseUser) return [];
    return listAudienceCandidateProfiles(firebaseUser.uid, hiddenAuthorIds);
  }, [firebaseUser, hiddenAuthorIds]);

  const createMoment = useCallback(
    async (input: CreateMomentInput): Promise<VibeMoment> => {
      if (!firebaseUser || !profile) {
        throw new Error(t.errors.loginRequiredToPublish);
      }
      const { moment, linkedPost } = await createFirebaseMoment(input, profile);
      setMoments((prev) => [moment, ...prev]);

      if (linkedPost) {
        setItems((prev) => [linkedPost, ...prev]);
        setProfile((prev) =>
          prev ? { ...prev, postsCount: (prev.postsCount ?? 0) + 1 } : prev
        );
        const q = activeFeedQueryRef.current;
        const matchesScope = q.scope === 'space' || q.scope === 'mine';
        const matchesMood = q.mood === 'All' || linkedPost.mood === q.mood;
        const matchesTag =
          !q.hashtag || linkedPost.hashtags.includes(q.hashtag.toLowerCase());
        if (matchesScope && matchesMood && matchesTag) {
          setFeedPosts((prev) => [linkedPost, ...prev]);
        }
      }

      showToast({
        variant: 'success',
        title: t.toasts.momentPublishedTitle,
        description: linkedPost ? t.toasts.momentAlsoPostedDesc : undefined,
      });
      return moment;
    },
    [firebaseUser, profile, showToast, t]
  );

  const deleteMoment = useCallback(
    async (moment: VibeMoment) => {
      if (!firebaseUser) return;
      await deleteFirebaseMoment(moment);
      setMoments((prev) => prev.filter((m) => m.id !== moment.id));
      showToast({
        variant: 'info',
        title: t.toasts.momentDeletedTitle,
      });
    },
    [firebaseUser, showToast, t.toasts.momentDeletedTitle]
  );

  const updateMoment = useCallback(
    async (moment: VibeMoment, input: UpdateMomentInput): Promise<VibeMoment> => {
      if (!firebaseUser || !profile) {
        throw new Error(t.errors.loginRequiredToPublish);
      }
      const updated = await updateFirebaseMoment(moment, profile, input);
      setMoments((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      showToast({
        variant: 'success',
        title: t.toasts.momentUpdated,
      });
      return updated;
    },
    [firebaseUser, profile, showToast, t.errors.loginRequiredToPublish, t.toasts.momentUpdated]
  );

  const toggleMomentLike = useCallback(
    async (moment: VibeMoment): Promise<boolean> => {
      if (!firebaseUser || !profile) {
        showToast({
          variant: 'info',
          title: t.errors.loginRequiredToPublish,
        });
        return likedMomentSet.has(moment.id);
      }
      if (!isAccountVerified(firebaseUser)) {
        showToast({
          variant: 'info',
          title: t.errors.verifyEmailToInteract,
        });
        return likedMomentSet.has(moment.id);
      }

      const wasLiked = likedMomentSet.has(moment.id);
      const nextLiked = !wasLiked;

      setLikedMomentSet((prev) => {
        const next = new Set(prev);
        if (nextLiked) next.add(moment.id);
        else next.delete(moment.id);
        return next;
      });

      try {
        const confirmed = await toggleFirebaseMomentLike(moment, profile, wasLiked);
        setLikedMomentSet((prev) => {
          const next = new Set(prev);
          if (confirmed) next.add(moment.id);
          else next.delete(moment.id);
          return next;
        });
        return confirmed;
      } catch (err) {
        setLikedMomentSet((prev) => {
          const next = new Set(prev);
          if (wasLiked) next.add(moment.id);
          else next.delete(moment.id);
          return next;
        });
        showToast({
          variant: 'error',
          title: t.errors.likeError,
          description: err instanceof Error ? err.message : undefined,
        });
        return wasLiked;
      }
    },
    [
      firebaseUser,
      likedMomentSet,
      profile,
      showToast,
      t.errors.likeError,
      t.errors.loginRequiredToPublish,
      t.errors.verifyEmailToInteract,
    ]
  );

  const fetchMomentLikers = useCallback(
    async (momentId: string): Promise<MomentLikeRecord[]> => {
      if (!firebaseUser || !momentId) return [];
      return listMomentLikers(momentId, firebaseUser.uid);
    },
    [firebaseUser]
  );

  const loadCreatorWorkspace = useCallback(async (): Promise<CreatorWorkspaceSnapshot> => {
    if (!firebaseUser) {
      throw new Error(t.errors.noActiveSession);
    }
    return fetchCreatorWorkspace(firebaseUser.uid);
  }, [firebaseUser, t.errors.noActiveSession]);

  const refreshAll = useCallback(async () => {
    await loadAuthenticatedWorkspace(firebaseUser);
  }, [firebaseUser, loadAuthenticatedWorkspace]);

  const registerAccount = useCallback(
    async (input: RegisterEmailAccountInput) => {
      isRegisteringRef.current = true;
      try {
        const { user, verificationSent } = await registerWithEmail({
          email: input.email,
          password: input.password,
          displayName: input.displayName,
          language: input.language,
        });

        const { profile: createdProfile, settings: createdSettings } =
          await createAccountProfileWithUsername({
            user,
            displayName: input.displayName,
            handle: input.handle,
            preferredMood: input.preferredMood,
            avatarPreset: input.avatarPreset,
            language: input.language,
            theme,
            ageConfirmed: input.ageConfirmed,
          });

        setFirebaseUser(user);
        setProfile(createdProfile);
        setUserSettings(createdSettings);
        setNeedsOnboarding(false);
        setLanguage(input.language);

        await loadAuthenticatedWorkspace(user);

        navigate('home');
        const targetDict = TRANSLATIONS[input.language];
        showToast({
          variant: 'success',
          title: interpolate(targetDict.toasts.welcomeUserTitle, {
            name: createdProfile.displayName,
          }),
          description: verificationSent
            ? targetDict.toasts.verificationSentDesc
            : targetDict.toasts.verificationPendingDesc,
        });
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err, language, 'password'));
      } finally {
        isRegisteringRef.current = false;
      }
    },
    [language, loadAuthenticatedWorkspace, navigate, setLanguage, showToast, theme]
  );

  const loginAccount = useCallback(
    async (email: string, password: string) => {
      try {
        const user = await loginWithEmail(email, password);
        setFirebaseUser(user);
        await loadAuthenticatedWorkspace(user);
        navigate('home');
        showToast({
          variant: 'success',
          title: t.toasts.loggedInTitle,
          description: user.email ?? undefined,
        });
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err, language, 'password'));
      }
    },
    [language, loadAuthenticatedWorkspace, navigate, showToast, t]
  );

  const handleExternalAuthUser = useCallback(
    async (user: FirebaseAuthUser): Promise<{ needsOnboarding: boolean }> => {
      setFirebaseUser(user);
      const existingProfile = await getUserPublicProfile(user.uid);
      if (!existingProfile) {
        setProfile(null);
        setUserSettings(null);
        setNeedsOnboarding(true);
        loadedWorkspaceUidRef.current = user.uid;
        setIsLoading(false);
        setIsInitialWorkspaceReady(true);
        return { needsOnboarding: true };
      }

      await loadAuthenticatedWorkspace(user);
      navigate('home');
      showToast({
        variant: 'success',
        title: format(t.toasts.welcomeBackTitle, {
          name: existingProfile.displayName,
        }),
      });
      return { needsOnboarding: false };
    },
    [format, loadAuthenticatedWorkspace, navigate, showToast, t]
  );

  const loginGoogle = useCallback(async (): Promise<{
    needsOnboarding: boolean;
    redirected?: boolean;
  }> => {
    isRegisteringRef.current = true;
    try {
      const outcome = await loginWithGoogle();
      if (outcome.redirected || !outcome.user) {
        return { needsOnboarding: false, redirected: true };
      }
      return await handleExternalAuthUser(outcome.user);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err, language, 'google'));
    } finally {
      isRegisteringRef.current = false;
    }
  }, [handleExternalAuthUser, language]);

  const loginApple = useCallback(async (): Promise<{
    needsOnboarding: boolean;
    redirected?: boolean;
  }> => {
    isRegisteringRef.current = true;
    try {
      const outcome = await loginWithApple();
      if (outcome.redirected || !outcome.user) {
        return { needsOnboarding: false, redirected: true };
      }
      return await handleExternalAuthUser(outcome.user);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err, language, 'apple'));
    } finally {
      isRegisteringRef.current = false;
    }
  }, [handleExternalAuthUser, language]);

  const sendPhoneVerificationCode = useCallback(
    async (phoneNumber: string, verifier: RecaptchaVerifier): Promise<ConfirmationResult> => {
      try {
        return await sendPhoneOtp(phoneNumber, verifier);
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err, language, 'phone'));
      }
    },
    [language]
  );

  const confirmPhoneVerificationCode = useCallback(
    async (
      confirmationResult: ConfirmationResult,
      code: string
    ): Promise<{ needsOnboarding: boolean }> => {
      isRegisteringRef.current = true;
      try {
        const user = await confirmPhoneOtp(confirmationResult, code);
        return await handleExternalAuthUser(user);
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err, language, 'phone'));
      } finally {
        isRegisteringRef.current = false;
      }
    },
    [handleExternalAuthUser, language]
  );

  const completeGoogleOnboarding = useCallback(
    async (input: CompleteGoogleOnboardingInput) => {
      const currentUser = auth?.currentUser ?? firebaseUser;
      if (!currentUser) {
        throw new Error(t.errors.noActiveSession);
      }

      isRegisteringRef.current = true;
      try {
        const { profile: createdProfile, settings: createdSettings } =
          await createAccountProfileWithUsername({
            user: currentUser,
            displayName: input.displayName,
            handle: input.handle,
            preferredMood: input.preferredMood,
            avatarPreset: input.avatarPreset,
            language: input.language,
            theme,
            ageConfirmed: input.ageConfirmed,
          });

        setProfile(createdProfile);
        setUserSettings(createdSettings);
        setNeedsOnboarding(false);
        setLanguage(input.language);

        await loadAuthenticatedWorkspace(currentUser);

        navigate('home');
        const targetDict = TRANSLATIONS[input.language];
        showToast({
          variant: 'success',
          title: interpolate(targetDict.toasts.accountReadyTitle, {
            name: createdProfile.displayName,
          }),
        });
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err, language, getAuthProviderType(currentUser)));
      } finally {
        isRegisteringRef.current = false;
      }
    },
    [firebaseUser, language, loadAuthenticatedWorkspace, navigate, setLanguage, showToast, t, theme]
  );

  const sendResetPassword = useCallback(
    async (email: string) => {
      try {
        await sendPasswordReset(email);
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err, language, 'password'));
      }
    },
    [language]
  );

  const resendVerification = useCallback(async () => {
    try {
      await resendVerificationEmail();
      showToast({
        variant: 'success',
        title: t.toasts.verificationResentTitle,
        description: t.toasts.verificationResentDesc,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.toasts.verificationSendErrorTitle,
        description: mapFirebaseAuthError(err, language),
      });
    }
  }, [language, showToast, t]);

  const refreshEmailVerification = useCallback(async (): Promise<boolean> => {
    try {
      const updatedUser = await reloadCurrentUser();
      if (!updatedUser) return false;
      setFirebaseUser(updatedUser);
      setAuthRefreshTick((tick) => tick + 1);
      if (updatedUser.emailVerified) {
        await loadAuthenticatedWorkspace(updatedUser);
        showToast({
          variant: 'success',
          title: t.toasts.emailVerifiedTitle,
          description: t.toasts.emailVerifiedDesc,
        });
        return true;
      }

      showToast({
        variant: 'info',
        title: t.toasts.emailStillUnverifiedTitle,
        description: t.toasts.emailStillUnverifiedDesc,
      });
      return false;
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.toasts.statusCheckErrorTitle,
        description: mapFirebaseAuthError(err, language),
      });
      return false;
    }
  }, [language, loadAuthenticatedWorkspace, showToast, t]);

  const logout = useCallback(async () => {
    if (firebaseUser?.uid) {
      activeTypingConvRef.current = null;
      await updateMyChatPresence({
        uid: firebaseUser.uid,
        isOnline: false,
        typingToConversationId: null,
      }).catch(() => undefined);
      await removeUserPushToken(firebaseUser.uid).catch(() => undefined);
    }
    await logoutFirebase();
    clearE2EESessionCaches();
    setFirebaseUser(null);
    setProfile(null);
    setUserSettings(null);
    setItems([]);
    setFeedPosts([]);
    setClipFeed([]);
    setMoments([]);
    setActivities([]);
    setUnreadIncomingMessages([]);
    setPushTokenRegistered(false);
    setSavedSet(new Set());
    setSavedClipsSet(new Set());
    setSavedCollectionMap({});
    setCollections([]);
    setComposerPreset(null);
    setIncomingFollowRequests([]);
    setLikedSet(new Set());
    setClipVotedSet(new Set());
    likeOverridesRef.current = {};
    setLikeOverrides({});
    saveOverridesRef.current = {};
    setSaveOverrides({});
    shareOverridesRef.current = {};
    setShareOverrides({});
    setFollowingIds(new Set());
    setPendingFollowIds(new Set());
    setBlockedUsers([]);
    setBlockedByIds(new Set());
    setStaffRole({ isAdmin: false, isModerator: false, canModerate: false });
    setNeedsOnboarding(false);
    loadedWorkspaceUidRef.current = null;
    setIsInitialWorkspaceReady(true);
    setComposerModalOpenState(false);
    navigateToPath('/');
    showToast({
      variant: 'info',
      title: t.toasts.loggedOutTitle,
    });
  }, [firebaseUser?.uid, navigateToPath, showToast, t]);

  const deleteAccount = useCallback(
    async (password?: string, phoneReauthConfirmed?: boolean) => {
      const currentUser = auth?.currentUser ?? firebaseUser;
      if (!currentUser) {
        throw new Error(t.errors.noActiveSession);
      }

      try {
        const providerType = getAuthProviderType(currentUser);
        if (
          providerType === 'phone' &&
          !phoneReauthConfirmed &&
          !isPhoneSessionRecent(currentUser)
        ) {
          throw new FirebaseError(
            'auth/requires-recent-login',
            t.errors.authRequiresRecentLogin
          );
        }

        await reauthenticateCurrentUser(password);
        await deleteUserAccountData(currentUser.uid, profile?.handle);
        await deleteFirebaseAuthAccount();
        clearE2EESessionCaches({ purgeLocalUid: currentUser.uid });

        setFirebaseUser(null);
        setProfile(null);
        setUserSettings(null);
        setItems([]);
        setFeedPosts([]);
        setClipFeed([]);
        setMoments([]);
        setActivities([]);
        setSavedSet(new Set());
        setSavedClipsSet(new Set());
        likeOverridesRef.current = {};
        setLikeOverrides({});
        saveOverridesRef.current = {};
        setSaveOverrides({});
        shareOverridesRef.current = {};
        setShareOverrides({});
        setCollections([]);
        setComposerPreset(null);
        setStaffRole({ isAdmin: false, isModerator: false, canModerate: false });
        setNeedsOnboarding(false);
        loadedWorkspaceUidRef.current = null;
        setIsInitialWorkspaceReady(true);
        setComposerModalOpenState(false);
        navigateToPath('/');
        showToast({
          variant: 'info',
          title: t.toasts.accountDeletedTitle,
        });
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err, language, getAuthProviderType(currentUser)));
      }
    },
    [firebaseUser, language, navigateToPath, profile?.handle, showToast, t]
  );

  const saveUserSettings = useCallback(
    async (
      patch: Partial<Omit<UserSettings, 'userId' | 'updatedAt'>>
    ): Promise<UserSettings | null> => {
      if (!firebaseUser) return null;
      const previousSettings = userSettings;
      if (
        patch.chatWallpaper !== undefined ||
        patch.chatWallpaperImage !== undefined ||
        patch.chatTheme !== undefined
      ) {
        setUserSettings((prev) => {
          const base: UserSettings = prev ?? {
            userId: firebaseUser.uid,
            theme: theme === 'dark' ? 'dark' : 'light',
            language,
            privateAccount: Boolean(profile?.isPrivate),
            allowDirectMessages: profile?.acceptsMessages !== false,
            emailNotifications: true,
            pushNotifications: true,
            accentColor: 'violet',
            notificationPreferences: { ...DEFAULT_NOTIFICATION_PREFERENCES },
            accessibility: { ...DEFAULT_ACCESSIBILITY_PREFERENCES },
            clipPreferences,
            recommendationPreferences,
            chatWallpaper: 'default',
            chatTheme: 'default',
            updatedAt: new Date().toISOString(),
          };
          const nextWallpaper = patch.chatWallpaper ?? base.chatWallpaper ?? 'default';
          return {
            ...base,
            ...patch,
            chatWallpaper: nextWallpaper,
            chatWallpaperImage:
              nextWallpaper === 'custom'
                ? patch.chatWallpaperImage ?? base.chatWallpaperImage
                : undefined,
            chatTheme: patch.chatTheme ?? base.chatTheme ?? 'default',
          };
        });
      }
      let updated: UserSettings;
      try {
        updated = await updateUserSettings(firebaseUser.uid, previousSettings, patch);
      } catch (err) {
        setUserSettings(previousSettings);
        throw err;
      }
      setUserSettings(updated);
      if (patch.theme) setTheme(patch.theme);
      if (patch.language) setLanguage(patch.language);
      if (patch.accentColor) setAccentColor(patch.accentColor);
      if (patch.accessibility) setAccessibility(patch.accessibility);
      if (patch.clipPreferences) {
        setClipPreferences(updated.clipPreferences ?? patch.clipPreferences);
        try {
          window.localStorage.setItem(
            CLIP_PREFS_STORAGE_KEY,
            JSON.stringify(updated.clipPreferences ?? patch.clipPreferences)
          );
        } catch {
          // Ignore storage error
        }
      }
      if (patch.recommendationPreferences) {
        const nextRec =
          updated.recommendationPreferences ?? patch.recommendationPreferences;
        setRecommendationPreferences(nextRec);
        try {
          window.localStorage.setItem(
            REC_PREFS_STORAGE_KEY,
            JSON.stringify(nextRec)
          );
        } catch {
          // Ignore storage error
        }
      }

      if (
        profile &&
        (patch.privateAccount !== undefined ||
          patch.allowDirectMessages !== undefined ||
          patch.commentPolicy !== undefined ||
          patch.interactionPolicy !== undefined ||
          patch.discoverable !== undefined)
      ) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                ...(patch.privateAccount !== undefined
                  ? { isPrivate: patch.privateAccount }
                  : {}),
                ...(patch.allowDirectMessages !== undefined
                  ? { acceptsMessages: patch.allowDirectMessages }
                  : {}),
                ...(patch.commentPolicy !== undefined
                  ? { commentPolicy: patch.commentPolicy }
                  : {}),
                ...(patch.interactionPolicy !== undefined
                  ? { interactionPolicy: patch.interactionPolicy }
                  : {}),
                ...(patch.discoverable !== undefined
                  ? { discoverable: patch.discoverable }
                  : {}),
              }
            : prev
        );
        authorPolicyCacheRef.current.set(firebaseUser.uid, {
          commentPolicy: updated.commentPolicy ?? 'everyone',
          interactionPolicy: updated.interactionPolicy ?? 'everyone',
        });

        if (patch.privateAccount) {
          setItems((prev) =>
            prev.map((it) =>
              it.authorId === firebaseUser.uid && it.visibility === 'space'
                ? { ...it, visibility: 'followers' }
                : it
            )
          );
          setFeedPosts((prev) =>
            prev.map((it) =>
              it.authorId === firebaseUser.uid && it.visibility === 'space'
                ? { ...it, visibility: 'followers' }
                : it
            )
          );
          setClipFeed((prev) =>
            prev.map((it) =>
              it.authorId === firebaseUser.uid && it.visibility === 'space'
                ? { ...it, visibility: 'followers' }
                : it
            )
          );
          setMoments((prev) =>
            prev.map((m) =>
              m.authorId === firebaseUser.uid && m.visibility === 'space'
                ? { ...m, visibility: 'followers' }
                : m
            )
          );
        }
      }
      return updated;
    },
    [
      firebaseUser,
      profile,
      setAccentColor,
      setAccessibility,
      setLanguage,
      setTheme,
      userSettings,
    ]
  );

  const updateClipPreferences = useCallback(
    async (patch: Partial<ClipPreferences>) => {
      const nextPrefs: ClipPreferences = {
        ...clipPreferences,
        ...patch,
      };
      setClipPreferences(nextPrefs);
      try {
        window.localStorage.setItem(CLIP_PREFS_STORAGE_KEY, JSON.stringify(nextPrefs));
      } catch {
        // Ignore localStorage error
      }
      const syncedRecPatch: Partial<RecommendationPreferences> = {};
      if (patch.feedOrder !== undefined) syncedRecPatch.mode = patch.feedOrder;
      if (patch.preferredMoods !== undefined) {
        syncedRecPatch.preferredMoods = patch.preferredMoods;
      }
      if (patch.hiddenMoods !== undefined) {
        syncedRecPatch.hiddenMoods = patch.hiddenMoods;
      }
      const hasRecSync = Object.keys(syncedRecPatch).length > 0;
      const nextRecPrefs: RecommendationPreferences | undefined = hasRecSync
        ? { ...recommendationPreferences, ...syncedRecPatch }
        : undefined;
      if (nextRecPrefs) {
        setRecommendationPreferences(nextRecPrefs);
        try {
          window.localStorage.setItem(
            REC_PREFS_STORAGE_KEY,
            JSON.stringify(nextRecPrefs)
          );
        } catch {
          // Ignore localStorage error
        }
      }
      if (firebaseUser) {
        try {
          await saveUserSettings({
            clipPreferences: nextPrefs,
            ...(nextRecPrefs ? { recommendationPreferences: nextRecPrefs } : {}),
          });
        } catch {
          // Non-fatal: already applied locally
        }
      }
    },
    [clipPreferences, firebaseUser, recommendationPreferences, saveUserSettings]
  );

  const updateRecommendationPreferences = useCallback(
    async (
      patch: Partial<RecommendationPreferences>,
      options?: { silent?: boolean; toastTitle?: string }
    ) => {
      const nextRecPrefs: RecommendationPreferences = {
        ...recommendationPreferences,
        ...patch,
        preferredTopics: Array.from(
          new Set(patch.preferredTopics ?? recommendationPreferences.preferredTopics)
        ).slice(0, 30),
        hiddenTopics: Array.from(
          new Set(patch.hiddenTopics ?? recommendationPreferences.hiddenTopics)
        ).slice(0, 50),
        preferredMoods: Array.from(
          new Set(patch.preferredMoods ?? recommendationPreferences.preferredMoods)
        ).slice(0, 10),
        hiddenMoods: Array.from(
          new Set(patch.hiddenMoods ?? recommendationPreferences.hiddenMoods)
        ).slice(0, 10),
        mutedCreatorIds: Array.from(
          new Set(patch.mutedCreatorIds ?? recommendationPreferences.mutedCreatorIds)
        ).slice(0, 150),
        notInterestedIds: Array.from(
          new Set(patch.notInterestedIds ?? recommendationPreferences.notInterestedIds)
        ).slice(0, 250),
      };

      setRecommendationPreferences(nextRecPrefs);
      try {
        window.localStorage.setItem(REC_PREFS_STORAGE_KEY, JSON.stringify(nextRecPrefs));
      } catch {
        // Ignore storage error
      }

      const clipSync: Partial<ClipPreferences> = {};
      if (patch.mode !== undefined || patch.personalizedEnabled !== undefined) {
        clipSync.feedOrder =
          nextRecPrefs.mode === 'chronological' || !nextRecPrefs.personalizedEnabled
            ? 'chronological'
            : 'recommended';
      }
      if (patch.preferredMoods !== undefined) {
        clipSync.preferredMoods = nextRecPrefs.preferredMoods;
      }
      if (patch.hiddenMoods !== undefined) {
        clipSync.hiddenMoods = nextRecPrefs.hiddenMoods;
      }
      const hasClipSync = Object.keys(clipSync).length > 0;
      const nextClipPrefs: ClipPreferences | undefined = hasClipSync
        ? { ...clipPreferences, ...clipSync }
        : undefined;
      if (nextClipPrefs) {
        setClipPreferences(nextClipPrefs);
        try {
          window.localStorage.setItem(
            CLIP_PREFS_STORAGE_KEY,
            JSON.stringify(nextClipPrefs)
          );
        } catch {
          // Ignore storage error
        }
      }

      if (firebaseUser) {
        try {
          await saveUserSettings({
            recommendationPreferences: nextRecPrefs,
            ...(nextClipPrefs ? { clipPreferences: nextClipPrefs } : {}),
          });
        } catch {
          // Non-fatal: already applied locally
        }
      }

      if (!options?.silent) {
        showToast({
          variant: 'success',
          title: options?.toastTitle || t.toasts.recPreferencesSaved,
        });
      }
    },
    [
      clipPreferences,
      firebaseUser,
      recommendationPreferences,
      saveUserSettings,
      showToast,
      t.toasts.recPreferencesSaved,
    ]
  );

  const resetRecommendationPreferences = useCallback(async () => {
    const cleanRec: RecommendationPreferences = {
      ...DEFAULT_RECOMMENDATION_PREFERENCES,
      preferredTopics: [],
      hiddenTopics: [],
      preferredMoods: [],
      hiddenMoods: [],
      mutedCreatorIds: [],
      notInterestedIds: [],
    };
    const nextClip: ClipPreferences = {
      ...clipPreferences,
      feedOrder: cleanRec.mode,
      preferredMoods: [],
      hiddenMoods: [],
    };
    setRecommendationPreferences(cleanRec);
    setClipPreferences(nextClip);
    try {
      window.localStorage.setItem(REC_PREFS_STORAGE_KEY, JSON.stringify(cleanRec));
      window.localStorage.setItem(CLIP_PREFS_STORAGE_KEY, JSON.stringify(nextClip));
    } catch {
      // Ignore storage error
    }
    if (firebaseUser) {
      try {
        await saveUserSettings({
          recommendationPreferences: cleanRec,
          clipPreferences: nextClip,
        });
      } catch {
        // Non-fatal
      }
    }
    showToast({
      variant: 'info',
      title: t.toasts.recPreferencesReset,
    });
  }, [clipPreferences, firebaseUser, saveUserSettings, showToast, t.toasts.recPreferencesReset]);

  const markItemNotInterested = useCallback(
    async (itemId: string) => {
      if (!itemId) return;
      const nextIds = [
        itemId,
        ...recommendationPreferences.notInterestedIds.filter((id) => id !== itemId),
      ].slice(0, 250);
      await updateRecommendationPreferences(
        { notInterestedIds: nextIds },
        { toastTitle: t.toasts.notInterestedSaved }
      );
    },
    [
      recommendationPreferences.notInterestedIds,
      t.toasts.notInterestedSaved,
      updateRecommendationPreferences,
    ]
  );

  const undoItemNotInterested = useCallback(
    async (itemId: string) => {
      const nextIds = recommendationPreferences.notInterestedIds.filter(
        (id) => id !== itemId
      );
      await updateRecommendationPreferences({ notInterestedIds: nextIds }, { silent: true });
    },
    [recommendationPreferences.notInterestedIds, updateRecommendationPreferences]
  );

  const hideTopicPreference = useCallback(
    async (topic: string) => {
      const clean = normalizeTopicToken(topic);
      if (!clean) return;
      const nextHidden = [
        clean,
        ...recommendationPreferences.hiddenTopics.filter(
          (item) => normalizeTopicToken(item) !== clean
        ),
      ].slice(0, 50);
      const nextPreferred = recommendationPreferences.preferredTopics.filter(
        (item) => normalizeTopicToken(item) !== clean
      );
      await updateRecommendationPreferences(
        { hiddenTopics: nextHidden, preferredTopics: nextPreferred },
        {
          toastTitle: format(t.toasts.topicHidden, { topic: `#${clean}` }),
        }
      );
    },
    [
      format,
      recommendationPreferences.hiddenTopics,
      recommendationPreferences.preferredTopics,
      t.toasts.topicHidden,
      updateRecommendationPreferences,
    ]
  );

  const unhideTopicPreference = useCallback(
    async (topic: string) => {
      const clean = normalizeTopicToken(topic);
      const nextHidden = recommendationPreferences.hiddenTopics.filter(
        (item) => normalizeTopicToken(item) !== clean
      );
      await updateRecommendationPreferences({ hiddenTopics: nextHidden }, { silent: true });
    },
    [recommendationPreferences.hiddenTopics, updateRecommendationPreferences]
  );

  const muteCreatorRecommendations = useCallback(
    async (creatorId: string, creatorHandle?: string) => {
      if (!creatorId || creatorId === firebaseUser?.uid) return;
      const nextMuted = [
        creatorId,
        ...recommendationPreferences.mutedCreatorIds.filter((id) => id !== creatorId),
      ].slice(0, 150);
      await updateRecommendationPreferences(
        { mutedCreatorIds: nextMuted },
        {
          toastTitle: format(t.toasts.creatorMuted, {
            handle: creatorHandle || creatorId.slice(0, 8),
          }),
        }
      );
    },
    [
      firebaseUser?.uid,
      format,
      recommendationPreferences.mutedCreatorIds,
      t.toasts.creatorMuted,
      updateRecommendationPreferences,
    ]
  );

  const unmuteCreatorRecommendations = useCallback(
    async (creatorId: string) => {
      const nextMuted = recommendationPreferences.mutedCreatorIds.filter(
        (id) => id !== creatorId
      );
      await updateRecommendationPreferences(
        { mutedCreatorIds: nextMuted },
        { toastTitle: t.toasts.creatorUnmuted }
      );
    },
    [
      recommendationPreferences.mutedCreatorIds,
      t.toasts.creatorUnmuted,
      updateRecommendationPreferences,
    ]
  );

  const createVibe = useCallback(
    async (input: CreateVibeInput): Promise<VibeItem> => {
      if (!firebaseUser || !profile) {
        throw new Error(t.errors.loginRequiredToPublish);
      }
      const hasMedia = Boolean(
        input.mediaFile ||
          input.mediaPreviewUrl?.trim() ||
          input.posterUrlOverride?.trim() ||
          (Array.isArray(input.segments) &&
            input.segments.some((s) => Boolean(s.url)))
      );
      if (input.visibility !== 'draft' && !hasMedia) {
        throw new Error('Aby opublikować post lub rolkę, dodaj zdjęcie albo film.');
      }
      const created = await createFirebaseVibeItem(input, profile, input.mediaFile);

      setItems((prev) => [created, ...prev]);
      if (created.format === 'post') {
        if (created.visibility !== 'draft') {
          setProfile((prev) =>
            prev ? { ...prev, postsCount: (prev.postsCount ?? 0) + 1 } : prev
          );
          const q = activeFeedQueryRef.current;
          const matchesScope = q.scope === 'space' || q.scope === 'mine';
          const matchesMood = q.mood === 'All' || created.mood === q.mood;
          const matchesTag =
            !q.hashtag || created.hashtags.includes(q.hashtag.toLowerCase());
          if (matchesScope && matchesMood && matchesTag) {
            setFeedPosts((prev) => [created, ...prev]);
          }
        }
      } else {
        const cq = activeClipsQueryRef.current;
        const matchesScope = cq.scope === 'all' || cq.scope === 'mine';
        const matchesMood = cq.moodFilter === 'All' || created.mood === cq.moodFilter;
        const matchesTag =
          !cq.hashtag || created.hashtags.includes(cq.hashtag.toLowerCase());
        if (matchesScope && matchesMood && matchesTag) {
          setClipFeed((prev) => [created, ...prev]);
        }
      }
      showToast({
        variant: 'success',
        title:
          created.visibility === 'draft'
            ? t.create.draftSavedToast
            : created.format === 'clip'
            ? t.toasts.clipSavedTitle
            : t.toasts.postPublishedTitle,
        description: input.mediaFile ? t.toasts.mediaUploadedDesc : undefined,
      });
      return created;
    },
    [firebaseUser, profile, showToast, t]
  );

  const updatePost = useCallback(
    async (postId: string, input: UpdatePostInput): Promise<VibeItem> => {
      if (!firebaseUser || !profile) {
        throw new Error(t.errors.loginRequiredToPublish);
      }
      const current =
        feedPosts.find((i) => i.id === postId) ??
        items.find((i) => i.id === postId) ??
        (await getPostByIdSecure(
          postId,
          firebaseUser.uid,
          savedSet,
          likedSet,
          hiddenAuthorIds
        ));
      if (!current) {
        throw new Error(t.errors.workspaceLoadFailed);
      }
      const updated = await updateFirebasePost(current, profile, input);
      const wasDraft = current.visibility === 'draft';
      const isNowDraft = updated.visibility === 'draft';

      setItems((prev) =>
        prev.some((it) => it.id === postId)
          ? prev.map((it) => (it.id === postId ? updated : it))
          : [updated, ...prev]
      );

      if (wasDraft && !isNowDraft) {
        setProfile((prev) =>
          prev ? { ...prev, postsCount: (prev.postsCount ?? 0) + 1 } : prev
        );
        const q = activeFeedQueryRef.current;
        const matchesScope = q.scope === 'space' || q.scope === 'mine';
        const matchesMood = q.mood === 'All' || updated.mood === q.mood;
        const matchesTag =
          !q.hashtag || updated.hashtags.includes(q.hashtag.toLowerCase());
        if (matchesScope && matchesMood && matchesTag) {
          setFeedPosts((prev) =>
            prev.some((it) => it.id === postId)
              ? prev.map((it) => (it.id === postId ? updated : it))
              : [updated, ...prev]
          );
        }
      } else if (!wasDraft && isNowDraft) {
        setProfile((prev) =>
          prev ? { ...prev, postsCount: Math.max(0, (prev.postsCount ?? 1) - 1) } : prev
        );
        setFeedPosts((prev) => prev.filter((it) => it.id !== postId));
      } else {
        setFeedPosts((prev) => prev.map((it) => (it.id === postId ? updated : it)));
      }

      showToast({
        variant: 'success',
        title: isNowDraft
          ? t.create.draftUpdatedToast
          : wasDraft
          ? t.create.draftPublishedToast
          : t.toasts.postUpdated,
      });
      return updated;
    },
    [
      feedPosts,
      firebaseUser,
      hiddenAuthorIds,
      items,
      likedSet,
      profile,
      savedSet,
      showToast,
      t,
    ]
  );

  const updateClipMetadata = useCallback(
    async (clip: VibeItem, input: UpdateClipInput): Promise<VibeItem> => {
      if (!firebaseUser || !profile) {
        throw new Error(t.errors.loginRequiredToPublish);
      }
      const updated = await updateFirebaseClipMetadata(clip, profile, input);
      setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
      setClipFeed((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
      showToast({
        variant: 'success',
        title: t.toasts.clipUpdated,
      });
      return updated;
    },
    [firebaseUser, profile, showToast, t.errors.loginRequiredToPublish, t.toasts.clipUpdated]
  );

  const toggleClipSave = useCallback(
    async (clipId: string, fallbackClip?: VibeItem) => {
      if (!firebaseUser) return;
      const target =
        clipFeed.find((item) => item.id === clipId) ??
        items.find((item) => item.id === clipId && item.format === 'clip') ??
        fallbackClip;
      const prevOverride = saveOverridesRef.current[clipId];
      const currentlySaved =
        prevOverride?.bookmarked ?? (target ? target.bookmarked : savedClipsSet.has(clipId));
      const baseSavesCount = prevOverride?.savesCount ?? target?.savesCount ?? 0;
      const nextOptimisticSaved = !currentlySaved;
      const nextOptimisticCount = Math.max(0, baseSavesCount + (nextOptimisticSaved ? 1 : -1));

      saveOverridesRef.current = {
        ...saveOverridesRef.current,
        [clipId]: { bookmarked: nextOptimisticSaved, savesCount: nextOptimisticCount },
      };
      setSaveOverrides(saveOverridesRef.current);

      setSavedClipsSet((prev) => {
        const next = new Set(prev);
        if (nextOptimisticSaved) next.add(clipId);
        else next.delete(clipId);
        return next;
      });
      setItems((prev) =>
        prev.map((it) =>
          it.id === clipId
            ? {
                ...it,
                bookmarked: nextOptimisticSaved,
                savesCount: nextOptimisticCount,
              }
            : it
        )
      );
      setClipFeed((prev) => {
        if (activeClipsQueryRef.current.scope === 'saved' && !nextOptimisticSaved) {
          return prev.filter((it) => it.id !== clipId);
        }
        return prev.map((it) =>
          it.id === clipId
            ? {
                ...it,
                bookmarked: nextOptimisticSaved,
                savesCount: nextOptimisticCount,
              }
            : it
        );
      });

      try {
        await toggleFirebaseSavedClip(firebaseUser.uid, clipId, currentlySaved);
        showToast({
          variant: 'info',
          title: nextOptimisticSaved ? t.toasts.savedAdded : t.toasts.savedRemoved,
        });
      } catch (err) {
        saveOverridesRef.current = {
          ...saveOverridesRef.current,
          [clipId]: { bookmarked: currentlySaved, savesCount: baseSavesCount },
        };
        setSaveOverrides(saveOverridesRef.current);
        setSavedClipsSet((prev) => {
          const next = new Set(prev);
          if (currentlySaved) next.add(clipId);
          else next.delete(clipId);
          return next;
        });
        setItems((prev) =>
          prev.map((it) =>
            it.id === clipId
              ? {
                  ...it,
                  bookmarked: currentlySaved,
                  savesCount: baseSavesCount,
                }
              : it
          )
        );
        setClipFeed((prev) =>
          prev.map((it) =>
            it.id === clipId
              ? {
                  ...it,
                  bookmarked: currentlySaved,
                  savesCount: baseSavesCount,
                }
              : it
          )
        );
        showToast({
          variant: 'error',
          title: t.toasts.saveStateError,
          description: err instanceof Error ? err.message : undefined,
        });
      }
    },
    [clipFeed, firebaseUser, items, savedClipsSet, showToast, t.toasts.saveStateError, t.toasts.savedAdded, t.toasts.savedRemoved]
  );

  const fetchClipDrafts = useCallback(async (): Promise<ClipDraft[]> => {
    if (!firebaseUser) return [];
    return listClipDrafts(firebaseUser.uid);
  }, [firebaseUser]);

  const fetchClipDraft = useCallback(
    async (draftId: string): Promise<ClipDraft | null> => {
      if (!firebaseUser) return null;
      return getClipDraftById(draftId);
    },
    [firebaseUser]
  );

  const saveStudioDraft = useCallback(
    async (draftInput: Parameters<typeof saveClipDraft>[1]): Promise<ClipDraft> => {
      if (!firebaseUser) {
        throw new Error(t.errors.loginRequiredToPublish);
      }
      const saved = await saveClipDraft(firebaseUser.uid, draftInput);
      showToast({
        variant: 'success',
        title: t.toasts.draftSaved,
      });
      return saved;
    },
    [firebaseUser, showToast, t.errors.loginRequiredToPublish, t.toasts.draftSaved]
  );

  const removeClipDraft = useCallback(
    async (draftId: string): Promise<void> => {
      if (!firebaseUser) return;
      await deleteClipDraft(draftId);
      showToast({
        variant: 'info',
        title: t.toasts.draftDeleted,
      });
    },
    [firebaseUser, showToast, t.toasts.draftDeleted]
  );

  const fetchClipPoll = useCallback(
    async (pollId: string) => {
      return fetchClipPollWithMyVote(pollId, firebaseUser?.uid);
    },
    [firebaseUser?.uid]
  );

  const voteOnClipPoll = useCallback(
    async (poll: ClipPoll, optionId: StudioPollOptionId) => {
      if (!firebaseUser) {
        throw new Error(t.errors.noActiveSession);
      }
      const res = await castClipPollVote({
        poll,
        optionId,
        voterUid: firebaseUser.uid,
      });
      showToast({
        variant: 'success',
        title: t.toasts.pollVoteSubmitted,
      });
      return res;
    },
    [firebaseUser, showToast, t.errors.noActiveSession, t.toasts.pollVoteSubmitted]
  );

  const toggleBookmark = useCallback(
    async (id: string, fallbackItem?: VibeItem) => {
      if (!firebaseUser) return;
      const target =
        feedPosts.find((item) => item.id === id) ??
        clipFeed.find((item) => item.id === id) ??
        items.find((item) => item.id === id) ??
        fallbackItem;
      if (!target) {
        showToast({
          variant: 'info',
          title: t.toasts.savedPostsOnlyNotice,
        });
        return;
      }
      if (target.format === 'clip') {
        await toggleClipSave(id, target);
        return;
      }
      const prevOverride = saveOverridesRef.current[id];
      const currentlySaved = prevOverride?.bookmarked ?? target.bookmarked;
      const baseSavesCount = prevOverride?.savesCount ?? target.savesCount ?? 0;
      const nextOptimisticSaved = !currentlySaved;
      const nextOptimisticCount = Math.max(0, baseSavesCount + (nextOptimisticSaved ? 1 : -1));

      saveOverridesRef.current = {
        ...saveOverridesRef.current,
        [id]: { bookmarked: nextOptimisticSaved, savesCount: nextOptimisticCount },
      };
      setSaveOverrides(saveOverridesRef.current);

      setSavedSet((prev) => {
        const next = new Set(prev);
        if (nextOptimisticSaved) next.add(id);
        else next.delete(id);
        return next;
      });
      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                bookmarked: nextOptimisticSaved,
                savesCount: nextOptimisticCount,
              }
            : item
        )
      );
      setFeedPosts((prev) => {
        if (activeFeedQueryRef.current.scope === 'saved' && !nextOptimisticSaved) {
          return prev.filter((item) => item.id !== id);
        }
        return prev.map((item) =>
          item.id === id
            ? {
                ...item,
                bookmarked: nextOptimisticSaved,
                savesCount: nextOptimisticCount,
              }
            : item
        );
      });

      try {
        if (currentlySaved && savedCollectionMap[id]) {
          const prevColId = savedCollectionMap[id];
          await assignSavedPostToCollection(firebaseUser.uid, id, prevColId, null).catch(
            () => {}
          );
          if (prevColId) {
            setCollections((prev) =>
              prev.map((c) =>
                c.id === prevColId
                  ? {
                      ...c,
                      postIds: c.postIds.filter((pid) => pid !== id),
                      itemsCount: Math.max(0, c.itemsCount - 1),
                    }
                  : c
              )
            );
          }
        }
        const nextSaved = await toggleFirebaseSavedPost(
          firebaseUser.uid,
          id,
          currentlySaved
        );
        setSavedCollectionMap((prev) => {
          const next = { ...prev };
          if (!nextSaved) delete next[id];
          else if (!(id in next)) next[id] = null;
          return next;
        });
        showToast({
          variant: 'info',
          title: nextSaved ? t.toasts.savedAdded : t.toasts.savedRemoved,
        });
      } catch (err) {
        saveOverridesRef.current = {
          ...saveOverridesRef.current,
          [id]: { bookmarked: currentlySaved, savesCount: baseSavesCount },
        };
        setSaveOverrides(saveOverridesRef.current);
        setSavedSet((prev) => {
          const next = new Set(prev);
          if (currentlySaved) next.add(id);
          else next.delete(id);
          return next;
        });
        setItems((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  bookmarked: currentlySaved,
                  savesCount: baseSavesCount,
                }
              : item
          )
        );
        setFeedPosts((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  bookmarked: currentlySaved,
                  savesCount: baseSavesCount,
                }
              : item
          )
        );
        showToast({
          variant: 'error',
          title: t.toasts.saveStateError,
          description: err instanceof Error ? err.message : undefined,
        });
      }
    },
    [clipFeed, feedPosts, firebaseUser, items, savedCollectionMap, showToast, t, toggleClipSave]
  );

  const getAuthorInteractionStatus = useCallback(
    async (authorId: string) => {
      if (!firebaseUser || !authorId || authorId === firebaseUser.uid) {
        return {
          commentPolicy: 'everyone' as CommentPolicy,
          interactionPolicy: 'everyone' as InteractionPolicy,
          canComment: true,
          commentReason: null,
          canInteract: true,
          interactReason: null,
        };
      }

      let policy = authorPolicyCacheRef.current.get(authorId);
      if (!policy) {
        policy = await getAuthorPrivacyPolicies(authorId).catch(() => ({
          commentPolicy: 'everyone' as CommentPolicy,
          interactionPolicy: 'everyone' as InteractionPolicy,
        }));
        authorPolicyCacheRef.current.set(authorId, policy);
      }

      const isFollower = followingIds.has(authorId);
      const canComment =
        policy.commentPolicy === 'everyone' ||
        (policy.commentPolicy === 'followers' && isFollower);
      const commentReason =
        policy.commentPolicy === 'nobody'
          ? t.settings.commentDisabledByOwner
          : policy.commentPolicy === 'followers' && !isFollower
          ? t.settings.commentFollowersOnlyNotice
          : null;

      const canInteract = policy.interactionPolicy === 'everyone' || isFollower;
      const interactReason =
        policy.interactionPolicy === 'followers' && !isFollower
          ? t.settings.interactionFollowersOnlyNotice
          : null;

      return {
        commentPolicy: policy.commentPolicy,
        interactionPolicy: policy.interactionPolicy,
        canComment,
        commentReason,
        canInteract,
        interactReason,
      };
    },
    [
      firebaseUser,
      followingIds,
      t.settings.commentDisabledByOwner,
      t.settings.commentFollowersOnlyNotice,
      t.settings.interactionFollowersOnlyNotice,
    ]
  );

  const toggleClipVote = useCallback(
    async (
      clipId: string,
      meta?: { authorId?: string; preview?: string; fallbackClip?: VibeItem }
    ) => {
      if (!firebaseUser) {
        showToast({
          variant: 'info',
          title: t.errors.loginRequiredToPublish,
        });
        return;
      }
      if (!isAccountVerified(firebaseUser)) {
        showToast({
          variant: 'info',
          title: t.errors.verifyEmailToInteract,
        });
        return;
      }

      const target =
        clipFeed.find((item) => item.id === clipId) ??
        items.find((item) => item.id === clipId && item.format === 'clip') ??
        meta?.fallbackClip;
      const currentOverride = likeOverridesRef.current[clipId];
      const wasVoted =
        currentOverride?.likedByMe ??
        (target ? target.likedByMe : clipVotedSet.has(clipId));
      const prevCount = currentOverride?.likesCount ?? target?.likesCount ?? 0;
      const nextVoted = !wasVoted;
      const nextCount = Math.max(0, prevCount + (nextVoted ? 1 : -1));
      const clipAuthorId = meta?.authorId || target?.authorId;
      const clipPreview = meta?.preview || target?.title || target?.content;

      // Apply optimistic UI state synchronously so there is zero lag or stalling
      const nextOverride = { likedByMe: nextVoted, likesCount: nextCount };
      likeOverridesRef.current = {
        ...likeOverridesRef.current,
        [clipId]: nextOverride,
      };
      setLikeOverrides((prev) => ({ ...prev, [clipId]: nextOverride }));

      const applyVote = (list: VibeItem[]) =>
        list.map((it) =>
          it.id === clipId
            ? { ...it, likedByMe: nextVoted, likesCount: nextCount }
            : it
        );
      setItems(applyVote);
      setClipFeed(applyVote);
      setClipVotedSet((prev) => {
        const next = new Set(prev);
        if (nextVoted) next.add(clipId);
        else next.delete(clipId);
        return next;
      });

      const seq = (likeSeqRef.current.get(clipId) ?? 0) + 1;
      likeSeqRef.current.set(clipId, seq);

      const previousTask = likeQueueRef.current.get(clipId) ?? Promise.resolve();
      const currentTask = previousTask
        .catch(() => undefined)
        .then(async () => {
          let interactionDeniedReason: string | null = null;
          if (clipAuthorId && clipAuthorId !== firebaseUser.uid && nextVoted) {
            const status = await getAuthorInteractionStatus(clipAuthorId);
            if (!status.canInteract) {
              interactionDeniedReason =
                status.interactReason || t.settings.interactionFollowersOnlyNotice;
              showToast({
                variant: 'info',
                title: interactionDeniedReason,
              });
              throw new Error(interactionDeniedReason);
            }
          }

          await toggleFirebaseClipVote(firebaseUser.uid, clipId, wasVoted);
          const dedupeKey = `clip_vote:${clipId}`;
          if (
            nextVoted &&
            profile &&
            clipAuthorId &&
            clipAuthorId !== firebaseUser.uid &&
            !hiddenAuthorIds.has(clipAuthorId) &&
            !emittedNotifKeysRef.current.has(dedupeKey)
          ) {
            emittedNotifKeysRef.current.add(dedupeKey);
            void createSocialNotification({
              recipientId: clipAuthorId,
              actor: profile,
              type: 'clip_vote',
              entityType: 'clip',
              entityId: clipId,
              previewText: clipPreview ? clipPreview.slice(0, 140) : undefined,
              title: format(t.activity.notifVotedClip, { name: profile.displayName }),
            });
          }
        })
        .catch((err) => {
          if (likeSeqRef.current.get(clipId) === seq) {
            const revertedOverride = { likedByMe: wasVoted, likesCount: prevCount };
            likeOverridesRef.current = {
              ...likeOverridesRef.current,
              [clipId]: revertedOverride,
            };
            setLikeOverrides((prev) => ({ ...prev, [clipId]: revertedOverride }));

            const revertVote = (list: VibeItem[]) =>
              list.map((it) =>
                it.id === clipId
                  ? { ...it, likedByMe: wasVoted, likesCount: prevCount }
                  : it
              );
            setItems(revertVote);
            setClipFeed(revertVote);
            setClipVotedSet((prev) => {
              const next = new Set(prev);
              if (wasVoted) next.add(clipId);
              else next.delete(clipId);
              return next;
            });
          }
          const msg = err instanceof Error ? err.message : undefined;
          if (msg && msg !== t.settings.interactionFollowersOnlyNotice) {
            showToast({
              variant: 'error',
              title: t.errors.clipVoteError,
              description: msg,
            });
          } else if (!msg) {
            showToast({
              variant: 'error',
              title: t.errors.clipVoteError,
            });
          }
        });

      likeQueueRef.current.set(clipId, currentTask);
      await currentTask;
    },
    [
      clipFeed,
      clipVotedSet,
      firebaseUser,
      format,
      getAuthorInteractionStatus,
      hiddenAuthorIds,
      items,
      profile,
      showToast,
      t.activity.notifVotedClip,
      t.errors.clipVoteError,
      t.errors.loginRequiredToPublish,
      t.errors.verifyEmailToInteract,
      t.settings.interactionFollowersOnlyNotice,
    ]
  );

  const toggleLike = useCallback(
    async (postId: string, fallbackItem?: VibeItem) => {
      if (!firebaseUser) {
        showToast({
          variant: 'info',
          title: t.errors.loginRequiredToPublish,
        });
        return;
      }
      if (!isAccountVerified(firebaseUser)) {
        showToast({
          variant: 'info',
          title: t.errors.verifyEmailToInteract,
        });
        return;
      }

      const target =
        feedPosts.find((item) => item.id === postId) ??
        items.find((item) => item.id === postId) ??
        fallbackItem;

      if (target?.format === 'clip') {
        await toggleClipVote(postId, {
          authorId: target.authorId,
          preview: (target.title || target.content).slice(0, 80),
          fallbackClip: target,
        });
        return;
      }

      const currentOverride = likeOverridesRef.current[postId];
      const wasLiked =
        currentOverride?.likedByMe ??
        (target ? target.likedByMe : likedSet.has(postId));
      const prevLikesCount = currentOverride?.likesCount ?? target?.likesCount ?? 0;
      const nextLiked = !wasLiked;
      const nextLikesCount = Math.max(0, prevLikesCount + (nextLiked ? 1 : -1));

      // Optimistic UI update synchronously before any network call
      const nextOverride = { likedByMe: nextLiked, likesCount: nextLikesCount };
      likeOverridesRef.current = {
        ...likeOverridesRef.current,
        [postId]: nextOverride,
      };
      setLikeOverrides((prev) => ({ ...prev, [postId]: nextOverride }));

      const applyPatch = (list: VibeItem[]) =>
        list.map((it) =>
          it.id === postId
            ? { ...it, likedByMe: nextLiked, likesCount: nextLikesCount }
            : it
        );
      setItems(applyPatch);
      setFeedPosts(applyPatch);
      setLikedSet((prev) => {
        const next = new Set(prev);
        if (nextLiked) next.add(postId);
        else next.delete(postId);
        return next;
      });

      const seq = (likeSeqRef.current.get(postId) ?? 0) + 1;
      likeSeqRef.current.set(postId, seq);

      const previousTask = likeQueueRef.current.get(postId) ?? Promise.resolve();
      const currentTask = previousTask
        .catch(() => undefined)
        .then(async () => {
          if (target?.authorId && target.authorId !== firebaseUser.uid && nextLiked) {
            const status = await getAuthorInteractionStatus(target.authorId);
            if (!status.canInteract) {
              const reason =
                status.interactReason || t.settings.interactionFollowersOnlyNotice;
              showToast({
                variant: 'info',
                title: reason,
              });
              throw new Error(reason);
            }
          }

          await togglePostLike(firebaseUser.uid, postId, wasLiked);
          const dedupeKey = `like:${postId}`;
          if (
            nextLiked &&
            profile &&
            target?.authorId &&
            target.authorId !== firebaseUser.uid &&
            !hiddenAuthorIds.has(target.authorId) &&
            !emittedNotifKeysRef.current.has(dedupeKey)
          ) {
            emittedNotifKeysRef.current.add(dedupeKey);
            void createSocialNotification({
              recipientId: target.authorId,
              actor: profile,
              type: 'like',
              entityType: 'post',
              entityId: postId,
              previewText: (target.title || target.content).slice(0, 140),
              title: format(t.activity.notifLikedPost, { name: profile.displayName }),
            });
          }
        })
        .catch((err) => {
          if (likeSeqRef.current.get(postId) === seq) {
            const revertedOverride = { likedByMe: wasLiked, likesCount: prevLikesCount };
            likeOverridesRef.current = {
              ...likeOverridesRef.current,
              [postId]: revertedOverride,
            };
            setLikeOverrides((prev) => ({ ...prev, [postId]: revertedOverride }));

            const revertPatch = (list: VibeItem[]) =>
              list.map((it) =>
                it.id === postId
                  ? { ...it, likedByMe: wasLiked, likesCount: prevLikesCount }
                  : it
              );
            setItems(revertPatch);
            setFeedPosts(revertPatch);
            setLikedSet((prev) => {
              const next = new Set(prev);
              if (wasLiked) next.add(postId);
              else next.delete(postId);
              return next;
            });
          }
          const msg = err instanceof Error ? err.message : undefined;
          if (msg && msg !== t.settings.interactionFollowersOnlyNotice) {
            showToast({
              variant: 'error',
              title: t.errors.likeError,
              description: msg,
            });
          } else if (!msg) {
            showToast({
              variant: 'error',
              title: t.errors.likeError,
            });
          }
        });

      likeQueueRef.current.set(postId, currentTask);
      await currentTask;
    },
    [
      feedPosts,
      firebaseUser,
      format,
      getAuthorInteractionStatus,
      hiddenAuthorIds,
      items,
      likedSet,
      profile,
      showToast,
      t.activity.notifLikedPost,
      t.errors.likeError,
      t.errors.loginRequiredToPublish,
      t.errors.verifyEmailToInteract,
      t.settings.interactionFollowersOnlyNotice,
      toggleClipVote,
    ]
  );

  const viewedClipsSessionRef = useRef<Set<string>>(new Set());

  const recordClipViewCount = useCallback(
    (clipId: string) => {
      if (!firebaseUser || !clipId) return;
      const viewsCfg = getCreatorViewsConfig(firebaseUser.uid);
      if (!viewsCfg.trackingEnabled) return;
      if (viewsCfg.ignoreOwnViews) {
        const targetClip =
          clipFeed.find((c) => c.id === clipId) ??
          items.find((c) => c.id === clipId);
        if (targetClip?.authorId === firebaseUser.uid) {
          return;
        }
      }
      const sessionKey = `${firebaseUser.uid}:${clipId}`;
      if (viewedClipsSessionRef.current.has(sessionKey)) return;
      try {
        const storageKey = `vibely_clip_viewed_${sessionKey}`;
        if (typeof window !== 'undefined' && window.sessionStorage.getItem(storageKey)) {
          viewedClipsSessionRef.current.add(sessionKey);
          return;
        }
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem(storageKey, '1');
        }
      } catch {
        // Ignore sessionStorage restrictions
      }
      viewedClipsSessionRef.current.add(sessionKey);

      const bumpView = (list: VibeItem[]) =>
        list.map((it) =>
          it.id === clipId
            ? { ...it, viewsCount: (it.viewsCount ?? 0) + 1 }
            : it
        );
      setClipFeed(bumpView);
      setItems(bumpView);

      if (isAccountVerified(firebaseUser)) {
        void incrementClipViewCount(clipId);
      }
    },
    [clipFeed, firebaseUser, items]
  );

  const deleteVibe = useCallback(
    async (id: string) => {
      const target =
        feedPosts.find((item) => item.id === id) ??
        clipFeed.find((item) => item.id === id) ??
        items.find((item) => item.id === id);
      if (!firebaseUser) return;
      const itemToDelete = target ?? ({ id, format: 'post', authorId: firebaseUser.uid } as VibeItem);
      await deleteFirebaseVibeItem(itemToDelete);
      if (
        itemToDelete.format === 'post' &&
        itemToDelete.authorId === firebaseUser.uid &&
        itemToDelete.visibility !== 'draft'
      ) {
        setProfile((prev) =>
          prev ? { ...prev, postsCount: Math.max(0, (prev.postsCount ?? 1) - 1) } : prev
        );
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
      setFeedPosts((prev) => prev.filter((item) => item.id !== id));
      setClipFeed((prev) => prev.filter((item) => item.id !== id));
      showToast({
        variant: 'info',
        title: t.toasts.itemDeleted,
      });
    },
    [clipFeed, feedPosts, firebaseUser, items, showToast, t]
  );

  const toggleFollow = useCallback(
    async (targetUserId: string, targetHandle?: string) => {
      if (!firebaseUser || targetUserId === firebaseUser.uid) return;
      const isFollowing = followingIds.has(targetUserId);
      const isRequested = pendingFollowIds.has(targetUserId);
      const displayHandle = targetHandle || 'user';

      try {
        if (isFollowing) {
          await unfollowOrCancelRequest(firebaseUser.uid, targetUserId, 'following');
          setFollowingIds((prev) => {
            const next = new Set(prev);
            next.delete(targetUserId);
            return next;
          });
          setProfile((prev) =>
            prev
              ? { ...prev, followingCount: Math.max(0, (prev.followingCount ?? 1) - 1) }
              : prev
          );
          showToast({
            variant: 'info',
            title: format(t.toasts.unfollowedUser, { handle: displayHandle }),
          });
        } else if (isRequested) {
          await unfollowOrCancelRequest(firebaseUser.uid, targetUserId, 'requested');
          setPendingFollowIds((prev) => {
            const next = new Set(prev);
            next.delete(targetUserId);
            return next;
          });
          showToast({
            variant: 'info',
            title: format(t.toasts.unfollowedUser, { handle: displayHandle }),
          });
        } else {
          const status = await followOrRequestUser(firebaseUser.uid, targetUserId);
          if (status === 'requested') {
            setPendingFollowIds((prev) => new Set(prev).add(targetUserId));
            const dedupeKey = `follow_req:${targetUserId}`;
            if (
              profile &&
              !hiddenAuthorIds.has(targetUserId) &&
              !emittedNotifKeysRef.current.has(dedupeKey)
            ) {
              emittedNotifKeysRef.current.add(dedupeKey);
              void createSocialNotification({
                recipientId: targetUserId,
                actor: profile,
                type: 'follow_request',
                entityType: 'profile',
                entityId: firebaseUser.uid,
                title: format(t.activity.notifFollowRequest, {
                  name: profile.displayName,
                }),
              });
            }
            showToast({
              variant: 'info',
              title: format(t.toasts.followRequestSent, { handle: displayHandle }),
            });
          } else {
            setFollowingIds((prev) => new Set(prev).add(targetUserId));
            setProfile((prev) =>
              prev ? { ...prev, followingCount: (prev.followingCount ?? 0) + 1 } : prev
            );
            const dedupeKey = `follow:${targetUserId}`;
            if (
              profile &&
              !hiddenAuthorIds.has(targetUserId) &&
              !emittedNotifKeysRef.current.has(dedupeKey)
            ) {
              emittedNotifKeysRef.current.add(dedupeKey);
              void createSocialNotification({
                recipientId: targetUserId,
                actor: profile,
                type: 'follow',
                entityType: 'profile',
                entityId: firebaseUser.uid,
                title: format(t.activity.notifFollowedYou, {
                  name: profile.displayName,
                }),
              });
            }
            showToast({
              variant: 'success',
              title: format(t.toasts.followedUser, { handle: displayHandle }),
            });
          }
        }
      } catch (err) {
        showToast({
          variant: 'error',
          title: t.errors.followError,
          description: err instanceof Error ? err.message : undefined,
        });
      }
    },
    [firebaseUser, followingIds, format, hiddenAuthorIds, pendingFollowIds, profile, showToast, t]
  );

  const blockUser = useCallback(
    async (targetUserId: string, targetName: string, targetHandle: string) => {
      if (!firebaseUser || targetUserId === firebaseUser.uid) return;
      const wasFollowing = followingIds.has(targetUserId);
      try {
        const record = await blockFirebaseUser(
          firebaseUser.uid,
          targetUserId,
          targetName,
          targetHandle
        );
        setBlockedUsers((prev) => [
          record,
          ...prev.filter((u) => u.blockedUserId !== targetUserId),
        ]);
        setFollowingIds((prev) => {
          const next = new Set(prev);
          next.delete(targetUserId);
          return next;
        });
        if (wasFollowing) {
          setProfile((prev) =>
            prev
              ? { ...prev, followingCount: Math.max(0, (prev.followingCount ?? 1) - 1) }
              : prev
          );
        }
        setPendingFollowIds((prev) => {
          const next = new Set(prev);
          next.delete(targetUserId);
          return next;
        });
        setItems((prev) => prev.filter((item) => item.authorId !== targetUserId));
        setFeedPosts((prev) => prev.filter((item) => item.authorId !== targetUserId));
        setClipFeed((prev) => prev.filter((item) => item.authorId !== targetUserId));
        setMoments((prev) => prev.filter((m) => m.authorId !== targetUserId));
        showToast({
          variant: 'info',
          title: format(t.toasts.userBlocked, { handle: targetHandle }),
        });
      } catch (err) {
        showToast({
          variant: 'error',
          title: t.errors.blockError,
          description: err instanceof Error ? err.message : undefined,
        });
      }
    },
    [firebaseUser, followingIds, format, showToast, t]
  );

  const unblockUser = useCallback(
    async (targetUserId: string, targetHandle?: string) => {
      if (!firebaseUser) return;
      const entry = blockedUsers.find((u) => u.blockedUserId === targetUserId);
      const handleLabel = targetHandle || entry?.blockedUserHandle || 'user';
      try {
        await unblockFirebaseUser(firebaseUser.uid, targetUserId);
        setBlockedUsers((prev) =>
          prev.filter((u) => u.blockedUserId !== targetUserId)
        );
        showToast({
          variant: 'success',
          title: format(t.toasts.userUnblocked, { handle: handleLabel }),
        });
        void loadHomeFeed(activeFeedQueryRef.current);
        void loadClipsFeed(activeClipsQueryRef.current);
        void loadMoments();
      } catch (err) {
        showToast({
          variant: 'error',
          title: t.errors.blockError,
          description: err instanceof Error ? err.message : undefined,
        });
      }
    },
    [blockedUsers, firebaseUser, format, loadClipsFeed, loadHomeFeed, loadMoments, showToast, t]
  );

  const fetchPostComments = useCallback(
    async (postId: string): Promise<PostComment[]> => {
      return listPostComments(postId, hiddenAuthorIds);
    },
    [hiddenAuthorIds]
  );

  const submitPostComment = useCallback(
    async (
      postId: string,
      text: string,
      replyTo?: {
        parentCommentId: string;
        replyToAuthorId?: string;
        replyToHandle?: string;
      }
    ): Promise<PostComment> => {
      if (!firebaseUser || !profile) {
        throw new Error(t.errors.verifyEmailToInteract);
      }

      let postAuthorId =
        feedPosts.find((p) => p.id === postId)?.authorId ??
        items.find((p) => p.id === postId)?.authorId;
      if (!postAuthorId) {
        const fetched = await getPostByIdSecure(
          postId,
          firebaseUser.uid,
          savedSet,
          likedSet,
          hiddenAuthorIds
        ).catch(() => null);
        postAuthorId = fetched?.authorId;
      }

      if (postAuthorId && postAuthorId !== firebaseUser.uid) {
        const policyStatus = await getAuthorInteractionStatus(postAuthorId);
        if (!policyStatus.canComment) {
          throw new Error(
            policyStatus.commentReason || t.settings.commentDisabledByOwner
          );
        }
      }

      const created = await addPostComment(postId, profile, text, replyTo);
      const bumpCount = (list: VibeItem[]) =>
        list.map((it) =>
          it.id === postId ? { ...it, commentsCount: it.commentsCount + 1 } : it
        );
      setItems(bumpCount);
      setFeedPosts(bumpCount);
      showToast({ variant: 'success', title: t.toasts.commentAdded });

      const snippet = text.trim().slice(0, 140);
      const replyTargetId = replyTo?.replyToAuthorId;

      if (
        replyTargetId &&
        replyTargetId !== firebaseUser.uid &&
        !hiddenAuthorIds.has(replyTargetId)
      ) {
        void createSocialNotification({
          recipientId: replyTargetId,
          actor: profile,
          type: 'reply',
          entityType: 'post',
          entityId: postId,
          previewText: snippet,
          title: format(t.activity.notifRepliedComment, {
            name: profile.displayName,
          }),
        });
      }

      if (
        postAuthorId &&
        postAuthorId !== firebaseUser.uid &&
        postAuthorId !== replyTargetId &&
        !hiddenAuthorIds.has(postAuthorId)
      ) {
        void createSocialNotification({
          recipientId: postAuthorId,
          actor: profile,
          type: 'comment',
          entityType: 'post',
          entityId: postId,
          previewText: snippet,
          title: format(t.activity.notifCommentedPost, {
            name: profile.displayName,
          }),
        });
      }

      return created;
    },
    [
      feedPosts,
      firebaseUser,
      format,
      getAuthorInteractionStatus,
      hiddenAuthorIds,
      items,
      likedSet,
      profile,
      savedSet,
      showToast,
      t,
    ]
  );

  const editPostComment = useCallback(
    async (commentId: string, text: string): Promise<string> => {
      return updatePostComment(commentId, text);
    },
    []
  );

  const removePostComment = useCallback(
    async (postId: string, commentId: string): Promise<void> => {
      await deletePostComment(postId, commentId);
      const dropCount = (list: VibeItem[]) =>
        list.map((it) =>
          it.id === postId
            ? { ...it, commentsCount: Math.max(0, it.commentsCount - 1) }
            : it
        );
      setItems(dropCount);
      setFeedPosts(dropCount);
      showToast({ variant: 'info', title: t.toasts.commentDeleted });
    },
    [showToast, t.toasts.commentDeleted]
  );

  const fetchSharedPost = useCallback(
    async (postId: string): Promise<VibeItem | null> => {
      if (!firebaseUser) return null;
      return getPostByIdSecure(
        postId,
        firebaseUser.uid,
        savedSet,
        likedSet,
        hiddenAuthorIds
      );
    },
    [firebaseUser, hiddenAuthorIds, likedSet, savedSet]
  );

  const recordLocalPostShare = useCallback(
    (postId: string, baseCount = 0) => {
      const prevCount =
        shareOverridesRef.current[postId] ??
        feedPosts.find((it) => it.id === postId)?.sharesCount ??
        items.find((it) => it.id === postId)?.sharesCount ??
        baseCount;
      const nextCount = prevCount + 1;
      shareOverridesRef.current = {
        ...shareOverridesRef.current,
        [postId]: nextCount,
      };
      setShareOverrides(shareOverridesRef.current);

      const bump = (list: VibeItem[]) =>
        list.map((it) =>
          it.id === postId ? { ...it, sharesCount: (it.sharesCount ?? 0) + 1 } : it
        );
      setItems(bump);
      setFeedPosts(bump);
      void incrementPostShareCount(postId);
    },
    [feedPosts, items]
  );

  const copyPostLink = useCallback(
    async (item: VibeItem) => {
      const url = `${window.location.origin}/home?post=${encodeURIComponent(item.id)}`;
      try {
        await copyTextToClipboard(url);
        recordLocalPostShare(item.id, item.sharesCount ?? 0);
        showToast({ variant: 'success', title: t.toasts.linkCopied });
      } catch (err) {
        showToast({
          variant: 'error',
          title: t.errors.shareError,
          description: err instanceof Error ? err.message : undefined,
        });
      }
    },
    [recordLocalPostShare, showToast, t.errors.shareError, t.toasts.linkCopied]
  );

  const sharePostLink = useCallback(
    async (item: VibeItem) => {
      const url = `${window.location.origin}/home?post=${encodeURIComponent(item.id)}`;
      try {
        if (navigator.share) {
          try {
            await navigator.share({
              title: item.title || `${item.authorName} · Vibely`,
              text: item.content.slice(0, 100),
              url,
            });
            recordLocalPostShare(item.id, item.sharesCount ?? 0);
            return;
          } catch {
            // Fall back to clipboard if user cancels native share or it's blocked in iframe
          }
        }
        await copyTextToClipboard(url);
        recordLocalPostShare(item.id, item.sharesCount ?? 0);
        showToast({ variant: 'success', title: t.toasts.linkCopied });
      } catch (err) {
        showToast({
          variant: 'error',
          title: t.errors.shareError,
          description: err instanceof Error ? err.message : undefined,
        });
      }
    },
    [recordLocalPostShare, showToast, t.errors.shareError, t.toasts.linkCopied]
  );

  const fetchOwnerPostDrafts = useCallback(async (): Promise<VibeItem[]> => {
    if (!firebaseUser) return [];
    return listOwnerPostDrafts({
      uid: firebaseUser.uid,
      savedSet,
      likedSet,
    });
  }, [firebaseUser, likedSet, savedSet]);

  const fetchHashtagPosts = useCallback(
    async (params: {
      tag: string;
      pageSize?: number;
      cursor?: QueryDocumentSnapshot<DocumentData> | null;
    }) => {
      if (!firebaseUser) {
        return { items: [], nextCursor: null, hasMore: false };
      }
      return fetchPaginatedHashtagPosts({
        tag: params.tag,
        uid: firebaseUser.uid,
        pageSize: params.pageSize ?? 10,
        cursor: params.cursor ?? null,
        savedSet,
        likedSet,
        hiddenAuthorIds,
      });
    },
    [firebaseUser, hiddenAuthorIds, likedSet, savedSet]
  );

  const fetchClipComments = useCallback(
    async (clipId: string): Promise<PostComment[]> => {
      return listClipComments(clipId, hiddenAuthorIds);
    },
    [hiddenAuthorIds]
  );

  const submitClipComment = useCallback(
    async (
      clipId: string,
      text: string,
      replyTo?: {
        parentCommentId: string;
        replyToAuthorId?: string;
        replyToHandle?: string;
      }
    ): Promise<PostComment> => {
      if (!firebaseUser || !profile) {
        throw new Error(t.errors.verifyEmailToInteract);
      }
      const targetClip =
        clipFeed.find((c) => c.id === clipId) ??
        items.find((c) => c.id === clipId && c.format === 'clip') ??
        (await getClipByIdSecure(
          clipId,
          firebaseUser.uid,
          clipVotedSet,
          savedClipsSet,
          hiddenAuthorIds
        ).catch(() => null));

      if (targetClip && targetClip.allowComments === false) {
        throw new Error(t.settings.commentDisabledByOwner);
      }

      const clipAuthorId = targetClip?.authorId;
      if (clipAuthorId && clipAuthorId !== firebaseUser.uid) {
        const policyStatus = await getAuthorInteractionStatus(clipAuthorId);
        if (!policyStatus.canComment) {
          throw new Error(
            policyStatus.commentReason || t.settings.commentDisabledByOwner
          );
        }
      }

      const created = await addClipComment(clipId, profile, text, replyTo);
      const bumpCount = (list: VibeItem[]) =>
        list.map((it) =>
          it.id === clipId ? { ...it, commentsCount: it.commentsCount + 1 } : it
        );
      setItems(bumpCount);
      setClipFeed(bumpCount);
      showToast({ variant: 'success', title: t.toasts.commentAdded });

      const snippet = text.trim().slice(0, 140);
      const replyTargetId = replyTo?.replyToAuthorId;

      if (
        replyTargetId &&
        replyTargetId !== firebaseUser.uid &&
        !hiddenAuthorIds.has(replyTargetId)
      ) {
        void createSocialNotification({
          recipientId: replyTargetId,
          actor: profile,
          type: 'reply',
          entityType: 'clip',
          entityId: clipId,
          previewText: snippet,
          title: format(t.activity.notifRepliedComment, {
            name: profile.displayName,
          }),
        });
      }

      if (
        clipAuthorId &&
        clipAuthorId !== firebaseUser.uid &&
        clipAuthorId !== replyTargetId &&
        !hiddenAuthorIds.has(clipAuthorId)
      ) {
        void createSocialNotification({
          recipientId: clipAuthorId,
          actor: profile,
          type: 'comment',
          entityType: 'clip',
          entityId: clipId,
          previewText: snippet,
          title: format(t.activity.notifCommentedPost, {
            name: profile.displayName,
          }),
        });
      }

      return created;
    },
    [
      clipFeed,
      clipVotedSet,
      firebaseUser,
      format,
      getAuthorInteractionStatus,
      hiddenAuthorIds,
      items,
      profile,
      savedClipsSet,
      showToast,
      t,
    ]
  );

  const editClipComment = useCallback(
    async (commentId: string, text: string): Promise<string> => {
      return updateClipComment(commentId, text);
    },
    []
  );

  const removeClipComment = useCallback(
    async (clipId: string, commentId: string): Promise<void> => {
      await deleteClipComment(clipId, commentId);
      const dropCount = (list: VibeItem[]) =>
        list.map((it) =>
          it.id === clipId
            ? { ...it, commentsCount: Math.max(0, it.commentsCount - 1) }
            : it
        );
      setItems(dropCount);
      setClipFeed(dropCount);
      showToast({ variant: 'info', title: t.toasts.commentDeleted });
    },
    [showToast, t.toasts.commentDeleted]
  );

  const fetchSharedClip = useCallback(
    async (clipId: string): Promise<VibeItem | null> => {
      if (!firebaseUser) return null;
      return getClipByIdSecure(
        clipId,
        firebaseUser.uid,
        clipVotedSet,
        savedClipsSet,
        hiddenAuthorIds
      );
    },
    [clipVotedSet, firebaseUser, hiddenAuthorIds, savedClipsSet]
  );

  const recordLocalClipShare = useCallback(
    (clipId: string, baseCount = 0) => {
      const prevCount =
        shareOverridesRef.current[clipId] ??
        clipFeed.find((it) => it.id === clipId)?.sharesCount ??
        items.find((it) => it.id === clipId)?.sharesCount ??
        baseCount;
      const nextCount = prevCount + 1;
      shareOverridesRef.current = {
        ...shareOverridesRef.current,
        [clipId]: nextCount,
      };
      setShareOverrides(shareOverridesRef.current);

      const bump = (list: VibeItem[]) =>
        list.map((it) =>
          it.id === clipId ? { ...it, sharesCount: (it.sharesCount ?? 0) + 1 } : it
        );
      setItems(bump);
      setClipFeed(bump);
      void incrementClipShareCount(clipId);
    },
    [clipFeed, items]
  );

  const shareClipLink = useCallback(
    async (clip: VibeItem) => {
      const url = `${window.location.origin}/clips?id=${encodeURIComponent(clip.id)}`;
      try {
        if (navigator.share) {
          try {
            await navigator.share({
              title: clip.title || `${clip.authorName} · VibeClips`,
              text: clip.content.slice(0, 100),
              url,
            });
            recordLocalClipShare(clip.id, clip.sharesCount ?? 0);
            return;
          } catch {
            // Fall back to clipboard
          }
        }
        await copyTextToClipboard(url);
        recordLocalClipShare(clip.id, clip.sharesCount ?? 0);
        showToast({ variant: 'success', title: t.toasts.linkCopied });
      } catch (err) {
        showToast({
          variant: 'error',
          title: t.errors.shareError,
          description: err instanceof Error ? err.message : undefined,
        });
      }
    },
    [recordLocalClipShare, showToast, t.errors.shareError, t.toasts.linkCopied]
  );

  const fetchUserProfileView = useCallback(
    async (params: { uid?: string; handle?: string }) => {
      if (!firebaseUser) {
        return { profile: null, blockedByTarget: false, posts: [], clips: [] };
      }
      const { profile: resolved, blockedByTarget } = await getProfileByUidOrHandle(params);
      if (!resolved) {
        return { profile: null, blockedByTarget, posts: [], clips: [] };
      }
      const isOwner = resolved.uid === firebaseUser.uid;
      const isFollowing = followingIds.has(resolved.uid);
      const { posts, clips } = await loadProfileItems({
        targetUid: resolved.uid,
        viewerUid: firebaseUser.uid,
        isOwner,
        isFollowing,
        isPrivate: Boolean(resolved.isPrivate),
        savedSet,
        savedClipsSet,
        likedSet,
        clipVotedSet,
      });
      return {
        profile: resolved,
        blockedByTarget: false,
        posts,
        clips,
      };
    },
    [clipVotedSet, firebaseUser, followingIds, likedSet, savedClipsSet, savedSet]
  );

  const fetchSavedPostsList = useCallback(async (): Promise<VibeItem[]> => {
    if (!firebaseUser) return [];
    const savedIds = Array.from(savedSet);
    if (savedIds.length === 0) return [];
    const results = await Promise.all(
      savedIds
        .slice(0, 50)
        .map((postId) =>
          getPostByIdSecure(
            postId,
            firebaseUser.uid,
            savedSet,
            likedSet,
            hiddenAuthorIds
          )
        )
    );
    return results
      .filter((item): item is VibeItem => Boolean(item))
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [firebaseUser, hiddenAuthorIds, likedSet, savedSet]);

  const fetchOwnerConnections = useCallback(async () => {
    if (!firebaseUser) return { followers: [], following: [] };
    return listOwnerConnections(firebaseUser.uid);
  }, [firebaseUser]);

  const fetchProfileConnections = useCallback(
    async (targetProfile: UserProfile) => {
      if (!firebaseUser) return { followers: [], following: [], restricted: false };
      return listProfileConnections({
        targetProfile,
        viewerUid: firebaseUser.uid,
        isFollowing: followingIds.has(targetProfile.uid),
        hiddenAuthorIds,
      });
    },
    [firebaseUser, followingIds, hiddenAuthorIds]
  );

  const respondFollowRequest = useCallback(
    async (
      requesterId: string,
      requesterHandle: string,
      action: 'accept' | 'decline'
    ) => {
      if (!firebaseUser) return;
      await respondToFollowRequest(firebaseUser.uid, requesterId, action);
      setIncomingFollowRequests((prev) =>
        prev.filter((r) => r.requesterId !== requesterId)
      );

      // Mark corresponding unread follow_request notification(s) as read
      const matchingNotifIds = activities
        .filter(
          (a) =>
            !a.read &&
            a.type === 'follow_request' &&
            (a.actorId === requesterId || a.entityId === requesterId)
        )
        .map((a) => a.id);
      if (matchingNotifIds.length > 0) {
        setActivities((prev) =>
          prev.map((a) =>
            matchingNotifIds.includes(a.id) ? { ...a, read: true } : a
          )
        );
        void markAllFirebaseNotificationsRead(matchingNotifIds).catch(() => {});
      }

      if (action === 'accept') {
        setProfile((prev) =>
          prev ? { ...prev, followersCount: (prev.followersCount ?? 0) + 1 } : prev
        );
        if (profile && !hiddenAuthorIds.has(requesterId)) {
          void createSocialNotification({
            recipientId: requesterId,
            actor: profile,
            type: 'follow_accepted',
            entityType: 'profile',
            entityId: firebaseUser.uid,
            title: format(t.activity.notifFollowAccepted, {
              name: profile.displayName,
            }),
          });
        }
        showToast({
          variant: 'success',
          title: format(t.toasts.followRequestAccepted, { handle: requesterHandle }),
        });
      } else {
        showToast({ variant: 'info', title: t.toasts.followRequestDeclined });
      }
    },
    [activities, firebaseUser, format, hiddenAuthorIds, profile, showToast, t]
  );

  const removeFollower = useCallback(
    async (followerId: string, followerHandle: string) => {
      if (!firebaseUser) return;
      await removeFollowerRelation(firebaseUser.uid, followerId);
      setProfile((prev) =>
        prev
          ? { ...prev, followersCount: Math.max(0, (prev.followersCount ?? 1) - 1) }
          : prev
      );
      showToast({
        variant: 'info',
        title: format(t.toasts.followerRemoved, { handle: followerHandle }),
      });
    },
    [firebaseUser, format, showToast, t]
  );

  const createCollection = useCallback(
    async (input: {
      name: string;
      description: string;
      visibility: 'private' | 'space';
      coverVariant?: CollectionCoverVariant;
      coverFile?: File | null;
    }) => {
      if (!firebaseUser) throw new Error(t.errors.noActiveSession);
      const created = await createUserCollection(firebaseUser.uid, input);
      setCollections((prev) => [created, ...prev]);
      showToast({
        variant: 'success',
        title: format(t.toasts.collectionCreated, { name: created.name }),
      });
      return created;
    },
    [firebaseUser, format, showToast, t]
  );

  const editCollection = useCallback(
    async (
      collectionId: string,
      input: {
        name: string;
        description: string;
        visibility: 'private' | 'space';
        coverVariant?: CollectionCoverVariant;
        coverFile?: File | null;
        removeCoverUrl?: boolean;
      }
    ) => {
      const updated = await updateUserCollection(collectionId, input);
      setCollections((prev) =>
        prev.map((col) =>
          col.id === collectionId
            ? {
                ...col,
                name: input.name.trim(),
                description: input.description.trim(),
                visibility: input.visibility,
                coverVariant: updated.coverVariant,
                coverUrl: input.removeCoverUrl
                  ? undefined
                  : updated.coverUrl ?? col.coverUrl,
                updatedAt: new Date().toISOString(),
              }
            : col
        )
      );
      showToast({ variant: 'success', title: t.toasts.collectionUpdated });
    },
    [showToast, t]
  );

  const removeCollection = useCallback(
    async (collectionId: string) => {
      if (!firebaseUser) return;
      await deleteUserCollection(firebaseUser.uid, collectionId);
      setCollections((prev) => prev.filter((c) => c.id !== collectionId));
      setSavedCollectionMap((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((postId) => {
          if (next[postId] === collectionId) {
            next[postId] = null;
          }
        });
        return next;
      });
      showToast({ variant: 'info', title: t.toasts.collectionDeleted });
    },
    [firebaseUser, showToast, t]
  );

  const assignPostCollection = useCallback(
    async (postId: string, nextCollectionId: string | null) => {
      if (!firebaseUser) return;
      const prevCollectionId = savedCollectionMap[postId] ?? null;
      if (prevCollectionId === nextCollectionId) return;

      await assignSavedPostToCollection(
        firebaseUser.uid,
        postId,
        prevCollectionId,
        nextCollectionId
      );

      setSavedCollectionMap((prev) => ({ ...prev, [postId]: nextCollectionId }));
      setCollections((prev) =>
        prev.map((col) => {
          if (col.id === prevCollectionId) {
            return {
              ...col,
              postIds: col.postIds.filter((pid) => pid !== postId),
              itemsCount: Math.max(0, col.itemsCount - 1),
            };
          }
          if (col.id === nextCollectionId) {
            const nextIds = col.postIds.includes(postId)
              ? col.postIds
              : [...col.postIds, postId];
            return {
              ...col,
              postIds: nextIds,
              itemsCount: Math.max(col.itemsCount + 1, nextIds.length),
            };
          }
          return col;
        })
      );

      if (nextCollectionId) {
        const colName =
          collections.find((c) => c.id === nextCollectionId)?.name || '';
        showToast({
          variant: 'success',
          title: format(t.toasts.postAddedToCollection, { name: colName }),
        });
      } else {
        showToast({ variant: 'info', title: t.toasts.postRemovedFromCollection });
      }
    },
    [collections, firebaseUser, format, savedCollectionMap, showToast, t]
  );

  const fetchPublicCollections = useCallback(
    async (ownerUid?: string): Promise<UserCollection[]> => {
      return listPublicCollections(hiddenAuthorIds, ownerUid);
    },
    [hiddenAuthorIds]
  );

  const fetchCollectionPosts = useCallback(
    async (col: UserCollection): Promise<VibeItem[]> => {
      if (!firebaseUser) return [];
      return listCollectionPosts({
        collection: col,
        viewerUid: firebaseUser.uid,
        savedSet,
        likedSet,
        hiddenAuthorIds,
      });
    },
    [firebaseUser, hiddenAuthorIds, likedSet, savedSet]
  );

  const openComposerWithPreset = useCallback(
    (preset: ComposerPreset) => {
      setComposerPreset(preset);
      setComposerModalOpen(true);
    },
    [setComposerModalOpen]
  );

  const clearComposerPreset = useCallback(() => {
    setComposerPreset(null);
  }, []);

  const reportContent = useCallback(
    async (params: {
      targetType: ReportTargetType;
      targetId: string;
      targetAuthorId?: string;
      targetLabel?: string;
      targetSnippet?: string;
      screeningFlag?: string;
      reason: ReportReason;
      details: string;
    }): Promise<{ reportId: string; createdAt: string }> => {
      if (!firebaseUser) throw new Error(t.errors.noActiveSession);
      let computedFlag = params.screeningFlag;
      if (!computedFlag && params.targetSnippet) {
        const screened = analyzeContentSafety({ text: params.targetSnippet });
        if (screened.flags.length > 0) {
          computedFlag = screened.flags.join(',');
        }
      }
      const result = await submitContentReport({
        reporterId: firebaseUser.uid,
        targetType: params.targetType,
        targetId: params.targetId,
        targetAuthorId: params.targetAuthorId,
        targetLabel: params.targetLabel,
        targetSnippet: params.targetSnippet,
        screeningFlag: computedFlag,
        reason: params.reason,
        details: params.details,
      });
      showToast({ variant: 'success', title: t.toasts.reportSubmitted });
      return result;
    },
    [firebaseUser, showToast, t]
  );

  const reportUserProfile = useCallback(
    async (
      targetUserId: string,
      reason: ReportReason,
      details: string,
      meta?: { targetLabel?: string; targetSnippet?: string }
    ): Promise<{ reportId: string; createdAt: string }> => {
      return reportContent({
        targetType: 'user',
        targetId: targetUserId,
        targetAuthorId: targetUserId,
        targetLabel: meta?.targetLabel,
        targetSnippet: meta?.targetSnippet,
        reason,
        details,
      });
    },
    [reportContent]
  );

  const discoverCreators = useCallback(
    async (queryText: string) => {
      if (!firebaseUser) return [];
      return searchCreators(queryText, firebaseUser.uid, hiddenAuthorIds);
    },
    [firebaseUser, hiddenAuthorIds]
  );

  const fetchExploreFeed = useCallback(async (): Promise<ExploreDiscoveryResult> => {
    if (!firebaseUser) {
      return { posts: [], clips: [], creators: [], trendingTags: [] };
    }
    return fetchExploreDiscovery({
      viewerUid: firebaseUser.uid,
      savedSet,
      savedClipsSet,
      likedSet,
      clipVotedSet,
      followingSet: followingIds,
      hiddenAuthorIds,
    });
  }, [clipVotedSet, firebaseUser, followingIds, hiddenAuthorIds, likedSet, savedClipsSet, savedSet]);

  const shareProfileLink = useCallback(
    async (targetProfile: UserProfile) => {
      const url = `${window.location.origin}/profile?handle=${encodeURIComponent(
        targetProfile.handle
      )}`;
      try {
        if (navigator.share) {
          try {
            await navigator.share({
              title: `${targetProfile.displayName} (@${targetProfile.handle}) · Vibely`,
              text: targetProfile.bio || `${targetProfile.displayName} on Vibely`,
              url,
            });
            return;
          } catch {
            // Fall back to clipboard
          }
        }
        await copyTextToClipboard(url);
        showToast({ variant: 'success', title: t.toasts.profileLinkCopied });
      } catch (err) {
        showToast({
          variant: 'error',
          title: t.errors.shareError,
          description: err instanceof Error ? err.message : undefined,
        });
      }
    },
    [showToast, t.errors.shareError, t.toasts.profileLinkCopied]
  );

  const updateProfile = useCallback(
    async (input: UpdateProfileInput): Promise<UserProfile> => {
      if (!firebaseUser) {
        throw new Error(t.errors.noActiveSession);
      }
      const updated = await updateFirebaseProfile(firebaseUser.uid, profile, input);
      setProfile(updated);
      if (input.isPrivate !== undefined) {
        setUserSettings((prev) =>
          prev ? { ...prev, privateAccount: Boolean(input.isPrivate) } : prev
        );
      }
      showToast({
        variant: 'success',
        title: t.toasts.profileUpdated,
      });
      return updated;
    },
    [firebaseUser, profile, showToast, t]
  );

  const unreadNotificationsCount = useMemo(() => {
    if (userSettings?.pushNotifications === false) return 0;
    return (
      visibleActivities.filter((item) => !item.read).length +
      (activeNotifPrefs.follows ? visibleIncomingFollowRequests.length : 0)
    );
  }, [
    activeNotifPrefs.follows,
    userSettings?.pushNotifications,
    visibleActivities,
    visibleIncomingFollowRequests.length,
  ]);

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      setActivities((prev) =>
        prev.map((a) => (a.id === notificationId ? { ...a, read: true } : a))
      );
      try {
        await markFirebaseNotificationRead(notificationId);
      } catch {
        // Non-fatal optimistic read sync
      }
    },
    []
  );

  const markNotificationUnread = useCallback(
    async (notificationId: string) => {
      setActivities((prev) =>
        prev.map((a) => (a.id === notificationId ? { ...a, read: false } : a))
      );
      try {
        await markFirebaseNotificationUnread(notificationId);
      } catch {
        setActivities((prev) =>
          prev.map((a) => (a.id === notificationId ? { ...a, read: true } : a))
        );
      }
    },
    []
  );

  const deleteNotification = useCallback(
    async (notificationId: string) => {
      const snapshot: { entry: ActivityEntry | null } = { entry: null };
      setActivities((prev) => {
        snapshot.entry = prev.find((a) => a.id === notificationId) || null;
        return prev.filter((a) => a.id !== notificationId);
      });
      try {
        await deleteFirebaseNotification(notificationId);
      } catch {
        const fallbackEntry = snapshot.entry;
        if (fallbackEntry) {
          setActivities((prev) => {
            if (prev.some((a) => a.id === fallbackEntry.id)) return prev;
            return [fallbackEntry, ...prev].sort(
              (a, b) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
          });
        }
        throw new Error(
          language === 'pl'
            ? 'Nie udało się usunąć powiadomienia.'
            : 'Could not delete notification.'
        );
      }
    },
    [language]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const unreadIds = visibleActivities.filter((a) => !a.read).map((a) => a.id);
    if (unreadIds.length === 0) return;
    setActivities((prev) => prev.map((a) => ({ ...a, read: true })));
    try {
      await markAllFirebaseNotificationsRead(unreadIds);
    } catch {
      // Non-fatal optimistic batch read sync
    }
  }, [visibleActivities]);

  const clearActivities = useCallback(async () => {
    if (firebaseUser) {
      await clearFirebaseNotifications(firebaseUser.uid);
    }
    setActivities([]);
    showToast({
      variant: 'info',
      title: t.toasts.activitiesCleared,
    });
  }, [firebaseUser, showToast, t]);

  const unreadMessagesCount = useMemo(() => {
    return unreadIncomingMessages.filter((msg) => !hiddenAuthorIds.has(msg.senderId)).length;
  }, [hiddenAuthorIds, unreadIncomingMessages]);

  const unreadByConversation = useMemo(() => {
    const counts: Record<string, number> = {};
    unreadIncomingMessages.forEach((msg) => {
      if (hiddenAuthorIds.has(msg.senderId)) return;
      counts[msg.conversationId] = (counts[msg.conversationId] || 0) + 1;
    });
    return counts;
  }, [hiddenAuthorIds, unreadIncomingMessages]);

  const firebaseUid = firebaseUser?.uid ?? null;

  const fetchConversations = useCallback(async (): Promise<ConversationRecord[]> => {
    if (!firebaseUid) return [];
    return listUserConversations(firebaseUid);
  }, [firebaseUid]);

  const subscribeConversations = useCallback(
    (
      onConversations: (conversations: ConversationRecord[]) => void,
      onErr?: (err: unknown) => void
    ) => {
      if (!firebaseUid) {
        onConversations([]);
        return () => {};
      }
      return subscribeUserConversations(firebaseUid, onConversations, onErr);
    },
    [firebaseUid]
  );

  const startConversation = useCallback(
    async (partnerUid: string): Promise<ConversationRecord> => {
      if (!firebaseUid) {
        throw new Error(t.errors.messagingRequiresVerifiedEmail);
      }
      return getOrCreateConversation(firebaseUid, partnerUid);
    },
    [firebaseUid, t.errors.messagingRequiresVerifiedEmail]
  );

  const subscribeMessages = useCallback(
    (
      conversationId: string,
      onMessages: (messages: DirectMessageRecord[]) => void,
      onErr?: (err: unknown) => void
    ) => {
      if (!firebaseUid) {
        onMessages([]);
        return () => {};
      }
      return subscribeConversationMessages(
        conversationId,
        firebaseUid,
        onMessages,
        onErr
      );
    },
    [firebaseUid]
  );

  const sendMessage = useCallback(
    async (params: {
      conversationId: string;
      recipientUid: string;
      body: string;
      replyTo?: MessageReplyMeta;
      mediaFile?: Blob;
      mediaKind?: DirectMessageKind;
      fileName?: string;
      audioDurationSec?: number;
      onProgress?: (percent: number) => void;
    }): Promise<DirectMessageRecord> => {
      if (!firebaseUser) {
        throw new Error(t.errors.messagingRequiresVerifiedEmail);
      }
      if (profile?.safetyStatus === 'banned') {
        throw new Error(t.safety.accountBannedError);
      }
      if (profile?.safetyStatus === 'restricted') {
        throw new Error(t.safety.accountRestrictedError);
      }
      if (!followingIds.has(params.recipientUid)) {
        throw new Error(t.errors.messagingFollowRequired);
      }
      activeTypingConvRef.current = null;
      if (typingClearTimerRef.current !== null) {
        window.clearTimeout(typingClearTimerRef.current);
        typingClearTimerRef.current = null;
      }
      void updateMyChatPresence({
        uid: firebaseUser.uid,
        isOnline: true,
        typingToConversationId: null,
      });
      const sentRecord = await sendDirectMessage({
        ...params,
        senderUid: firebaseUser.uid,
        senderSafetyStatus: profile?.safetyStatus,
      });

      const senderName = profile?.displayName?.trim() || 'Vibely';
      const snippet =
        params.mediaKind === 'image'
          ? '📷 Zdjęcie'
          : params.mediaKind === 'video'
          ? '🎬 Wideo'
          : params.mediaKind === 'audio'
          ? '🎤 Wiadomość głosowa'
          : (params.body || '').trim().slice(0, 120) || 'Nowa wiadomość prywatna';

      const dmPushIcon =
        profile?.avatarUrl &&
        (profile.avatarUrl.startsWith('https://') ||
          profile.avatarUrl.startsWith('/'))
          ? profile.avatarUrl
          : '/pwa-192x192.png';

      void dispatchPushEvent({
        recipientId: params.recipientUid,
        category: 'dm',
        title: `${senderName} · Vibely`,
        body: snippet,
        url: `/messages?chatWith=${encodeURIComponent(firebaseUser.uid)}`,
        icon: dmPushIcon,
        conversationId: params.conversationId || sentRecord?.conversationId || undefined,
      });

      return sentRecord;
    },
    [
      firebaseUser,
      followingIds,
      profile?.avatarUrl,
      profile?.displayName,
      profile?.safetyStatus,
      t.errors.messagingFollowRequired,
      t.errors.messagingRequiresVerifiedEmail,
      t.safety.accountBannedError,
      t.safety.accountRestrictedError,
    ]
  );

  const deleteMessage = useCallback(
    async (params: {
      conversationId: string;
      messageId: string;
      mediaStoragePath?: string;
      nextLatestMessage?: DirectMessageRecord | null;
    }) => {
      if (!firebaseUser) {
        throw new Error(t.errors.messagingRequiresVerifiedEmail);
      }
      await deleteDirectMessage(params);
    },
    [firebaseUser, t.errors.messagingRequiresVerifiedEmail]
  );

  const togglePinConversation = useCallback(
    async (conversationId: string, currentlyPinned: boolean) => {
      if (!firebaseUser) {
        throw new Error(t.errors.messagingRequiresVerifiedEmail);
      }
      await toggleFirebaseConversationPin({
        conversationId,
        uid: firebaseUser.uid,
        pinned: currentlyPinned,
      });
    },
    [firebaseUser, t.errors.messagingRequiresVerifiedEmail]
  );

  const deleteConversationForUser = useCallback(
    async (conversationId: string, partnerUid?: string) => {
      if (!firebaseUser) {
        throw new Error(t.errors.messagingRequiresVerifiedEmail);
      }
      const resolvedPartnerUid =
        partnerUid ||
        (conversationId.startsWith(`${firebaseUser.uid}_`)
          ? conversationId.slice(firebaseUser.uid.length + 1)
          : conversationId.endsWith(`_${firebaseUser.uid}`)
          ? conversationId.slice(0, -(firebaseUser.uid.length + 1))
          : undefined);
      const unreadIds = unreadIncomingRef.current
        .filter(
          (m) =>
            m.conversationId === conversationId ||
            (Boolean(resolvedPartnerUid) && m.senderId === resolvedPartnerUid)
        )
        .map((m) => m.id);
      if (unreadIds.length > 0) {
        const unreadIdSet = new Set(unreadIds);
        unreadIds.forEach((id) => {
          locallyMarkedReadIdsRef.current.add(id);
          seenIncomingMessageIdsRef.current.add(id);
        });
        setUnreadIncomingMessages((prev) => prev.filter((m) => !unreadIdSet.has(m.id)));
      }
      await deleteFirebaseConversationForUser({
        conversationId,
        uid: firebaseUser.uid,
        partnerUid: resolvedPartnerUid,
        unreadMessageIds: unreadIds,
      });
    },
    [firebaseUser, t.errors.messagingRequiresVerifiedEmail]
  );

  const renameConversation = useCallback(
    async (conversationId: string, customName: string) => {
      if (!firebaseUser) {
        throw new Error(t.errors.messagingRequiresVerifiedEmail);
      }
      await renameFirebaseConversationForUser({
        conversationId,
        uid: firebaseUser.uid,
        customName,
      });
    },
    [firebaseUser, t.errors.messagingRequiresVerifiedEmail]
  );

  const updateConversationTheme = useCallback(
    async (conversationId: string, theme: ChatThemeId) => {
      if (!firebaseUser) {
        throw new Error(t.errors.messagingRequiresVerifiedEmail);
      }
      await updateFirebaseConversationThemeForUser({
        conversationId,
        uid: firebaseUser.uid,
        theme,
      });
    },
    [firebaseUser, t.errors.messagingRequiresVerifiedEmail]
  );

  const toggleMessageReaction = useCallback(
    async (params: {
      messageId: string;
      emoji: string;
      currentReactions?: Record<string, string>;
    }) => {
      if (!firebaseUser) {
        throw new Error(t.errors.messagingRequiresVerifiedEmail);
      }
      await toggleDirectMessageReaction({
        ...params,
        uid: firebaseUser.uid,
      });
    },
    [firebaseUser, t.errors.messagingRequiresVerifiedEmail]
  );

  const fetchMessagingConnections = useCallback(async (): Promise<UserProfile[]> => {
    if (!firebaseUser) return [];
    try {
      const { following } = await listOwnerConnections(firebaseUser.uid);
      const seen = new Set<string>();
      const merged: UserProfile[] = [];
      for (const candidate of following) {
        if (!candidate?.uid || candidate.uid === firebaseUser.uid) continue;
        if (hiddenAuthorIds.has(candidate.uid)) continue;
        if (candidate.acceptsMessages === false) continue;
        if (!seen.has(candidate.uid)) {
          seen.add(candidate.uid);
          merged.push(candidate);
        }
      }
      return merged.slice(0, 50);
    } catch {
      return [];
    }
  }, [firebaseUser, hiddenAuthorIds]);

  const pendingReadIdsRef = useRef<Set<string>>(new Set());
  const locallyMarkedReadIdsRef = useRef<Set<string>>(new Set());
  const pendingAllReadConvsRef = useRef<Set<string>>(new Set());
  const queuedAllReadConvsRef = useRef<Set<string>>(new Set());

  const markMessagesRead = useCallback(
    async (
      items: Array<string | { id: string; delivered?: boolean; deliveredAt?: string }>
    ): Promise<{ succeededIds: string[]; failedIds: string[] }> => {
      if (items.length === 0) return { succeededIds: [], failedIds: [] };
      const freshItems = items.filter((item) => {
        const id = typeof item === 'string' ? item : item.id;
        return Boolean(id) && !pendingReadIdsRef.current.has(id);
      });
      if (freshItems.length === 0) return { succeededIds: [], failedIds: [] };

      const idSet = new Set(
        freshItems.map((item) => (typeof item === 'string' ? item : item.id))
      );
      const removedBackup = unreadIncomingRef.current.filter((msg) => idSet.has(msg.id));
      idSet.forEach((id) => {
        pendingReadIdsRef.current.add(id);
        locallyMarkedReadIdsRef.current.add(id);
        seenIncomingMessageIdsRef.current.add(id);
      });
      setUnreadIncomingMessages((prev) => prev.filter((msg) => !idSet.has(msg.id)));

      try {
        const result = await markConversationMessagesRead(freshItems);
        result.succeededIds.forEach((id) => {
          locallyMarkedReadIdsRef.current.add(id);
          seenIncomingMessageIdsRef.current.add(id);
        });
        if (result.failedIds.length > 0) {
          const failedSet = new Set(result.failedIds);
          failedSet.forEach((id) => locallyMarkedReadIdsRef.current.delete(id));
          if (removedBackup.length > 0) {
            const toRestore = removedBackup.filter((msg) => failedSet.has(msg.id));
            if (toRestore.length > 0) {
              setUnreadIncomingMessages((prev) => {
                const existingIds = new Set(prev.map((m) => m.id));
                return [...toRestore.filter((m) => !existingIds.has(m.id)), ...prev];
              });
            }
          }
        }
        return result;
      } catch {
        const failedIds = Array.from(idSet);
        failedIds.forEach((id) => locallyMarkedReadIdsRef.current.delete(id));
        if (removedBackup.length > 0) {
          setUnreadIncomingMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            return [...removedBackup.filter((m) => !existingIds.has(m.id)), ...prev];
          });
        }
        return { succeededIds: [], failedIds };
      } finally {
        idSet.forEach((id) => pendingReadIdsRef.current.delete(id));
      }
    },
    []
  );

  const markConversationAllRead = useCallback(
    async (
      conversationId: string,
      partnerUid?: string
    ): Promise<{ succeededIds: string[]; failedIds: string[] }> => {
      if (!conversationId || !firebaseUser?.uid) {
        return { succeededIds: [], failedIds: [] };
      }

      const inferredPartnerUid =
        partnerUid ||
        (conversationId.startsWith(`${firebaseUser.uid}_`)
          ? conversationId.slice(firebaseUser.uid.length + 1)
          : conversationId.endsWith(`_${firebaseUser.uid}`)
          ? conversationId.slice(0, -(firebaseUser.uid.length + 1))
          : undefined);

      const matching = unreadIncomingRef.current.filter(
        (msg) =>
          (msg.conversationId === conversationId ||
            (Boolean(inferredPartnerUid) && msg.senderId === inferredPartnerUid)) &&
          !msg.read &&
          !pendingReadIdsRef.current.has(msg.id)
      );

      const idSet = new Set(matching.map((m) => m.id));
      idSet.forEach((id) => {
        pendingReadIdsRef.current.add(id);
        locallyMarkedReadIdsRef.current.add(id);
        seenIncomingMessageIdsRef.current.add(id);
      });
      if (matching.length > 0) {
        setUnreadIncomingMessages((prev) => prev.filter((msg) => !idSet.has(msg.id)));
      }

      const succeededSet = new Set<string>();
      const failedSet = new Set<string>();
      const runConvSweep = !pendingAllReadConvsRef.current.has(conversationId);
      if (runConvSweep) {
        pendingAllReadConvsRef.current.add(conversationId);
      } else {
        queuedAllReadConvsRef.current.add(conversationId);
      }

      try {
        const [localResult, sweepResult] = await Promise.all([
          matching.length > 0
            ? markConversationMessagesRead(
                matching.map((m) => ({
                  id: m.id,
                  delivered: m.delivered,
                  deliveredAt: m.deliveredAt,
                }))
              )
            : Promise.resolve({ succeededIds: [], failedIds: [] }),
          runConvSweep
            ? markAllConversationMessagesReadInFirestore(
                conversationId,
                firebaseUser.uid,
                inferredPartnerUid
              )
            : Promise.resolve({ succeededIds: [], failedIds: [] }),
        ]);

        localResult.succeededIds.forEach((id) => succeededSet.add(id));
        sweepResult.succeededIds.forEach((id) => succeededSet.add(id));
        succeededSet.forEach((id) => {
          locallyMarkedReadIdsRef.current.add(id);
          seenIncomingMessageIdsRef.current.add(id);
        });
        if (succeededSet.size > 0) {
          setUnreadIncomingMessages((prev) =>
            prev.filter((msg) => !succeededSet.has(msg.id))
          );
        }

        localResult.failedIds.forEach((id) => {
          if (!succeededSet.has(id)) failedSet.add(id);
        });
        sweepResult.failedIds.forEach((id) => {
          if (!succeededSet.has(id)) failedSet.add(id);
        });

        if (failedSet.size > 0) {
          failedSet.forEach((id) => locallyMarkedReadIdsRef.current.delete(id));
          if (matching.length > 0) {
            const toRestore = matching.filter((m) => failedSet.has(m.id));
            if (toRestore.length > 0) {
              setUnreadIncomingMessages((prev) => {
                const existingIds = new Set(prev.map((m) => m.id));
                return [...toRestore.filter((m) => !existingIds.has(m.id)), ...prev];
              });
            }
          }
        }

        return {
          succeededIds: Array.from(succeededSet),
          failedIds: Array.from(failedSet),
        };
      } catch {
        idSet.forEach((id) => {
          if (!succeededSet.has(id)) locallyMarkedReadIdsRef.current.delete(id);
        });
        if (matching.length > 0) {
          setUnreadIncomingMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            return [...matching.filter((m) => !existingIds.has(m.id)), ...prev];
          });
        }
        return { succeededIds: Array.from(succeededSet), failedIds: Array.from(idSet) };
      } finally {
        idSet.forEach((id) => pendingReadIdsRef.current.delete(id));
        if (runConvSweep) {
          pendingAllReadConvsRef.current.delete(conversationId);
          if (queuedAllReadConvsRef.current.has(conversationId)) {
            queuedAllReadConvsRef.current.delete(conversationId);
            window.setTimeout(() => {
              void markConversationAllRead(conversationId, inferredPartnerUid);
            }, 0);
          }
        }
      }
    },
    [firebaseUser?.uid]
  );

  const markAllMessagesRead = useCallback(async (): Promise<{
    succeededIds: string[];
    failedIds: string[];
  }> => {
    if (!firebaseUser?.uid) {
      return { succeededIds: [], failedIds: [] };
    }
    const currentUnread = unreadIncomingRef.current.filter((m) => !m.read);
    const idSet = new Set(currentUnread.map((m) => m.id));
    idSet.forEach((id) => {
      pendingReadIdsRef.current.add(id);
      locallyMarkedReadIdsRef.current.add(id);
      seenIncomingMessageIdsRef.current.add(id);
    });
    if (currentUnread.length > 0) {
      setUnreadIncomingMessages([]);
    }

    try {
      const [globalSweep, localResult] = await Promise.all([
        markAllIncomingMessagesReadInFirestore(firebaseUser.uid),
        currentUnread.length > 0
          ? markConversationMessagesRead(
              currentUnread.map((m) => ({
                id: m.id,
                delivered: m.delivered,
                deliveredAt: m.deliveredAt,
              }))
            )
          : Promise.resolve({ succeededIds: [], failedIds: [] }),
      ]);

      const succeededSet = new Set<string>([
        ...globalSweep.succeededIds,
        ...localResult.succeededIds,
      ]);
      succeededSet.forEach((id) => {
        locallyMarkedReadIdsRef.current.add(id);
        seenIncomingMessageIdsRef.current.add(id);
      });

      const failedSet = new Set<string>();
      globalSweep.failedIds.forEach((id) => {
        if (!succeededSet.has(id)) failedSet.add(id);
      });
      localResult.failedIds.forEach((id) => {
        if (!succeededSet.has(id)) failedSet.add(id);
      });

      if (failedSet.size > 0) {
        failedSet.forEach((id) => locallyMarkedReadIdsRef.current.delete(id));
        const toRestore = currentUnread.filter((m) => failedSet.has(m.id));
        if (toRestore.length > 0) {
          setUnreadIncomingMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            return [...toRestore.filter((m) => !existingIds.has(m.id)), ...prev];
          });
        }
      }

      return {
        succeededIds: Array.from(succeededSet),
        failedIds: Array.from(failedSet),
      };
    } catch {
      idSet.forEach((id) => locallyMarkedReadIdsRef.current.delete(id));
      if (currentUnread.length > 0) {
        setUnreadIncomingMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m.id));
          return [...currentUnread.filter((m) => !existingIds.has(m.id)), ...prev];
        });
      }
      return { succeededIds: [], failedIds: Array.from(idSet) };
    } finally {
      idSet.forEach((id) => pendingReadIdsRef.current.delete(id));
    }
  }, [firebaseUser?.uid]);

  const setActiveChatConversationId = useCallback(
    (conversationId: string | null, partnerUid?: string | null) => {
      activeChatConversationIdRef.current = conversationId;
      const myUid = firebaseUser?.uid;
      const inferredPartner =
        partnerUid ||
        (conversationId && myUid
          ? conversationId.startsWith(`${myUid}_`)
            ? conversationId.slice(myUid.length + 1)
            : conversationId.endsWith(`_${myUid}`)
            ? conversationId.slice(0, -(myUid.length + 1))
            : null
          : null);
      activeChatPartnerUidRef.current = conversationId ? inferredPartner : null;
      setActiveChatConversationIdState(conversationId);
      if (conversationId) {
        const immediateIds = unreadIncomingRef.current
          .filter(
            (msg) =>
              msg.conversationId === conversationId ||
              (Boolean(inferredPartner) && msg.senderId === inferredPartner)
          )
          .map((msg) => msg.id);
        if (immediateIds.length > 0) {
          const immediateSet = new Set(immediateIds);
          immediateIds.forEach((id) => {
            locallyMarkedReadIdsRef.current.add(id);
            seenIncomingMessageIdsRef.current.add(id);
          });
          setUnreadIncomingMessages((prev) => prev.filter((msg) => !immediateSet.has(msg.id)));
        }
      }
    },
    [firebaseUser?.uid]
  );

  const setTypingConversation = useCallback(
    (conversationId: string | null) => {
      if (!firebaseUser || !isAccountVerified(firebaseUser)) return;
      const uid = firebaseUser.uid;

      if (!conversationId) {
        const hadTyping = activeTypingConvRef.current !== null;
        activeTypingConvRef.current = null;
        if (typingClearTimerRef.current !== null) {
          window.clearTimeout(typingClearTimerRef.current);
          typingClearTimerRef.current = null;
        }
        if (hadTyping) {
          lastTypingSyncAtRef.current = Date.now();
          void updateMyChatPresence({
            uid,
            isOnline: !document.hidden,
            typingToConversationId: null,
          });
        }
        return;
      }

      if (typingClearTimerRef.current !== null) {
        window.clearTimeout(typingClearTimerRef.current);
      }
      typingClearTimerRef.current = window.setTimeout(() => {
        activeTypingConvRef.current = null;
        typingClearTimerRef.current = null;
        void updateMyChatPresence({
          uid,
          isOnline: !document.hidden,
          typingToConversationId: null,
        });
      }, 4200);

      const now = Date.now();
      const changedConv = activeTypingConvRef.current !== conversationId;
      activeTypingConvRef.current = conversationId;
      if (changedConv || now - lastTypingSyncAtRef.current > 1800) {
        lastTypingSyncAtRef.current = now;
        void updateMyChatPresence({
          uid,
          isOnline: true,
          typingToConversationId: conversationId,
        });
      }
    },
    [firebaseUser]
  );

  const subscribePartnerPresence = useCallback(
    (partnerUid: string, onPresence: (presence: ChatPresenceRecord | null) => void) => {
      if (!firebaseUser || !partnerUid) {
        onPresence(null);
        return () => {};
      }
      return subscribeUserPresence(partnerUid, onPresence);
    },
    [firebaseUser]
  );

  const enableWebPushNotifications = useCallback(async (): Promise<boolean> => {
    if (!firebaseUser) return false;
    if (!isWebPushConfigured) {
      showToast({
        variant: 'info',
        title: t.settings.webPushTitle,
        description: t.settings.webPushMissingVapidDesc,
      });
      return false;
    }
    try {
      const supported = await isWebPushSupported();
      if (!supported) {
        setPushPermissionState('unsupported');
        showToast({
          variant: 'info',
          title: t.settings.webPushTitle,
          description: t.settings.webPushUnsupportedDesc,
        });
        return false;
      }
      if ('Notification' in window && window.Notification.permission === 'denied') {
        setPushPermissionState('denied');
        showToast({
          variant: 'error',
          title: t.settings.webPushTitle,
          description: t.settings.webPushDeniedDesc,
        });
        return false;
      }
      const token = await registerWebPushToken();
      if ('Notification' in window) {
        setPushPermissionState(window.Notification.permission);
      }
      if (!token) {
        const perm = 'Notification' in window ? window.Notification.permission : 'default';
        showToast({
          variant: perm === 'denied' ? 'error' : 'info',
          title: t.settings.webPushTitle,
          description:
            perm === 'denied'
              ? t.settings.webPushDeniedDesc
              : t.settings.webPushUnsupportedDesc,
        });
        return false;
      }
      await saveUserPushToken(firebaseUser.uid, token);
      setPushTokenRegistered(true);
      showToast({
        variant: 'success',
        title: t.activity.pushEnabledBadge,
      });
      return true;
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.settings.webPushTitle,
        description: err instanceof Error ? err.message : t.settings.webPushUnsupportedDesc,
      });
      return false;
    }
  }, [firebaseUser, showToast, t]);

  const acceptAllFollowRequests = useCallback(async (): Promise<number> => {
    if (!firebaseUser || visibleIncomingFollowRequests.length === 0) return 0;
    let acceptedCount = 0;
    const acceptedRequesterIds: string[] = [];

    for (const req of visibleIncomingFollowRequests) {
      try {
        await respondToFollowRequest(firebaseUser.uid, req.requesterId, 'accept');
        acceptedCount += 1;
        acceptedRequesterIds.push(req.requesterId);
        if (profile && !hiddenAuthorIds.has(req.requesterId)) {
          void createSocialNotification({
            recipientId: req.requesterId,
            actor: profile,
            type: 'follow_accepted',
            entityType: 'profile',
            entityId: firebaseUser.uid,
            title: format(t.activity.notifFollowAccepted, {
              name: profile.displayName,
            }),
          });
        }
      } catch {
        // Continue remaining requests
      }
    }

    if (acceptedCount > 0) {
      const acceptedSet = new Set(acceptedRequesterIds);
      setIncomingFollowRequests((prev) =>
        prev.filter((r) => !acceptedSet.has(r.requesterId))
      );
      setProfile((prev) =>
        prev
          ? { ...prev, followersCount: (prev.followersCount ?? 0) + acceptedCount }
          : prev
      );
      const matchingNotifIds = activities
        .filter(
          (a) =>
            !a.read &&
            a.type === 'follow_request' &&
            ((a.actorId && acceptedSet.has(a.actorId)) ||
              (a.entityId && acceptedSet.has(a.entityId)))
        )
        .map((a) => a.id);
      if (matchingNotifIds.length > 0) {
        setActivities((prev) =>
          prev.map((a) =>
            matchingNotifIds.includes(a.id) ? { ...a, read: true } : a
          )
        );
        void markAllFirebaseNotificationsRead(matchingNotifIds).catch(() => {});
      }
      showToast({
        variant: 'success',
        title: format(t.settings.acceptAllRequestsDone, { count: acceptedCount }),
      });
    }
    return acceptedCount;
  }, [
    activities,
    firebaseUser,
    format,
    hiddenAuthorIds,
    profile,
    showToast,
    t.activity.notifFollowAccepted,
    t.settings.acceptAllRequestsDone,
    visibleIncomingFollowRequests,
  ]);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      try {
        await changeAccountPassword(currentPassword, newPassword);
        showToast({
          variant: 'success',
          title: t.settings.passwordChangedToast,
        });
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err, language, 'password'));
      }
    },
    [language, showToast, t.settings.passwordChangedToast]
  );

  const exportMyData = useCallback(async () => {
    if (!firebaseUser) {
      throw new Error(t.errors.noActiveSession);
    }
    return exportUserAccountData(firebaseUser.uid);
  }, [firebaseUser, t.errors.noActiveSession]);

  const fetchMyReports = useCallback(async () => {
    if (!firebaseUser) return [];
    return listUserReports(firebaseUser.uid);
  }, [firebaseUser]);

  const refreshStaffRole = useCallback(async (): Promise<StaffRoleInfo> => {
    if (!firebaseUser) {
      const empty = { isAdmin: false, isModerator: false, canModerate: false };
      setStaffRole(empty);
      setAdminSession(null);
      return empty;
    }
    try {
      const session = await fetchAdminSession();
      const next: StaffRoleInfo = {
        isAdmin: session.isAdmin,
        isModerator: session.isModerator,
        canModerate: session.canModerate,
      };
      setStaffRole(next);
      setAdminSession(session);
      return next;
    } catch {
      const next = await checkStaffRole(firebaseUser.uid, firebaseUser.email);
      setStaffRole(next);
      setAdminSession(null);
      return next;
    }
  }, [firebaseUser]);

  const fetchModerationQueue = useCallback(
    async (statusFilter?: 'all' | UserReportRecord['status']) => {
      if (!firebaseUser || !staffRole.canModerate) return [];
      return listModerationQueue(statusFilter);
    },
    [firebaseUser, staffRole.canModerate]
  );

  const fetchModerationLogs = useCallback(async () => {
    if (!firebaseUser || !staffRole.canModerate) return [];
    return listModerationAuditLogs();
  }, [firebaseUser, staffRole.canModerate]);

  const fetchTargetPreview = useCallback(
    async (targetType: ReportTargetType, targetId: string) => {
      return fetchModerationTargetPreview(targetType, targetId);
    },
    []
  );

  const performModerationAction = useCallback(
    async (params: {
      report?: UserReportRecord;
      targetType: ReportTargetType;
      targetId: string;
      action: ModerationActionType;
      notes: string;
      targetAuthorId?: string;
    }) => {
      if (!firebaseUser || !staffRole.canModerate) {
        throw new Error(t.safety.moderatorAccessRequired);
      }
      if (params.action === 'ban' && !staffRole.isAdmin) {
        throw new Error(t.safety.adminAccessRequired);
      }
      const record = await executeModerationDecision({
        moderatorUid: firebaseUser.uid,
        ...params,
      });
      if (params.action === 'hide') {
        setItems((prev) =>
          prev.map((it) =>
            it.id === params.targetId ? { ...it, moderationStatus: 'hidden' } : it
          )
        );
        setFeedPosts((prev) => prev.filter((it) => it.id !== params.targetId));
        setClipFeed((prev) => prev.filter((it) => it.id !== params.targetId));
      } else if (params.action === 'limit') {
        const applyLimit = (list: VibeItem[]) =>
          list.map((it) =>
            it.id === params.targetId
              ? {
                  ...it,
                  moderationStatus: 'limited' as const,
                  sensitiveReason: params.notes || it.sensitiveReason,
                }
              : it
          );
        setItems(applyLimit);
        setFeedPosts(applyLimit);
        setClipFeed(applyLimit);
      } else if (params.action === 'restore') {
        const applyRestore = (list: VibeItem[]) =>
          list.map((it) =>
            it.id === params.targetId
              ? { ...it, moderationStatus: 'active' as const, sensitiveReason: undefined }
              : it
          );
        setItems(applyRestore);
        setFeedPosts(applyRestore);
        setClipFeed(applyRestore);
      }
      showToast({
        variant: 'success',
        title: t.safety.moderationActionApplied,
      });
      return record;
    },
    [
      firebaseUser,
      showToast,
      staffRole.canModerate,
      staffRole.isAdmin,
      t.safety.adminAccessRequired,
      t.safety.moderationActionApplied,
      t.safety.moderatorAccessRequired,
    ]
  );

  const updateReportStatus = useCallback(
    async (reportId: string, status: UserReportRecord['status'], note?: string) => {
      if (!firebaseUser || !staffRole.canModerate) {
        throw new Error(t.safety.moderatorAccessRequired);
      }
      await updateReportStatusByModerator(reportId, firebaseUser.uid, status, note);
    },
    [firebaseUser, staffRole.canModerate, t.safety.moderatorAccessRequired]
  );

  const fetchModeratorsList = useCallback(async () => {
    if (!firebaseUser || !staffRole.isAdmin) return [];
    return listModerators();
  }, [firebaseUser, staffRole.isAdmin]);

  const grantModeratorRole = useCallback(
    async (identifier: string) => {
      if (!firebaseUser || !staffRole.isAdmin) {
        throw new Error(t.safety.adminAccessRequired);
      }
      const created = await grantModeratorByHandleOrUid(firebaseUser.uid, identifier);
      showToast({
        variant: 'success',
        title: format(t.safety.modGrantSuccess, { handle: created.handle }),
      });
      return created;
    },
    [firebaseUser, format, showToast, staffRole.isAdmin, t.safety.adminAccessRequired, t.safety.modGrantSuccess]
  );

  const removeModeratorRole = useCallback(
    async (uid: string) => {
      if (!firebaseUser || !staffRole.isAdmin) {
        throw new Error(t.safety.adminAccessRequired);
      }
      await revokeModeratorRole(uid);
      showToast({
        variant: 'info',
        title: t.safety.modRevokeSuccess,
      });
    },
    [firebaseUser, showToast, staffRole.isAdmin, t.safety.adminAccessRequired, t.safety.modRevokeSuccess]
  );

  const clearLocalCache = useCallback(() => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && (key.startsWith('vibely-') || key.startsWith('vibespace-'))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => window.localStorage.removeItem(key));
      authorPolicyCacheRef.current.clear();
      emittedNotifKeysRef.current.clear();
      clearRepositoryMemoryCache();
    } catch {
      // Ignore storage access errors in restricted environments
    }
    showToast({
      variant: 'success',
      title: t.settings.clearCacheSuccess,
    });
  }, [showToast, t.settings.clearCacheSuccess]);

  const triggerSimulatedError = useCallback(async () => {
    setError(t.errors.simulatedError);
  }, [t]);

  const isMyPremiumActive = useMemo(() => isPremiumActive(profile), [profile]);
  const effectiveMyPremiumCustomization = useMemo(
    () => getEffectivePremiumCustomization(profile),
    [profile]
  );

  const ensureAuthorPremiumLoaded = useCallback((uids: string[]) => {
    const missing = Array.from(
      new Set(
        uids.filter(
          (id) => Boolean(id) && !requestedAuthorPremiumRef.current.has(id)
        )
      )
    );
    if (missing.length === 0) return;
    missing.forEach((id) => requestedAuthorPremiumRef.current.add(id));
    void getUserPublicProfilesBatch(missing)
      .then((profileMap) => {
        setAuthorPremiumMap((prev) => {
          const next = { ...prev };
          profileMap.forEach((prof, id) => {
            if (!prof) {
              next[id] = { active: false, customization: null };
              return;
            }
            const active = isPremiumActive(prof);
            next[id] = {
              active,
              customization: active ? getEffectivePremiumCustomization(prof) : null,
            };
          });
          return next;
        });
      })
      .catch(() => {
        // Allow retry if transient error occurred
        missing.forEach((id) => requestedAuthorPremiumRef.current.delete(id));
      });
  }, []);

  useEffect(() => {
    const authorIds: string[] = [];
    feedPosts.forEach((post) => {
      if (post.authorId) authorIds.push(post.authorId);
    });
    clipFeed.forEach((clip) => {
      if (clip.authorId) authorIds.push(clip.authorId);
    });
    moments.forEach((moment) => {
      if (moment.authorId) authorIds.push(moment.authorId);
    });
    if (authorIds.length > 0) {
      ensureAuthorPremiumLoaded(authorIds);
    }
  }, [clipFeed, ensureAuthorPremiumLoaded, feedPosts, moments]);

  const getAuthorPremiumState = useCallback(
    (uid?: string | null): AuthorPremiumState => {
      if (!uid) return { active: false, customization: null };
      if (profile && uid === profile.uid) {
        const active = isPremiumActive(profile);
        return {
          active,
          customization: active ? getEffectivePremiumCustomization(profile) : null,
        };
      }
      return authorPremiumMap[uid] ?? { active: false, customization: null };
    },
    [authorPremiumMap, profile]
  );

  const refreshPremiumState = useCallback(async () => {
    if (!firebaseUser) return;
    setPremiumLoading(true);
    try {
      invalidateUserProfileCache(firebaseUser.uid);
      const [freshProfile, subRecord, paymentRecords, paymentConfig, catalogItems, emailLogsRes] =
        await Promise.all([
          getUserPublicProfile(firebaseUser.uid, { bypassCache: true }).catch(
            () => null
          ),
          getUserPremiumSubscription(firebaseUser.uid).catch(() => null),
          listUserPremiumPayments(firebaseUser.uid).catch(() => []),
          fetchPremiumPaymentConfig().catch(() => null),
          listActivePremiumCatalogItems().catch(() => []),
          fetchPremiumEmailLogsApi().catch(() => ({ logs: [] })),
        ]);
      setPremiumCatalog(catalogItems);
      setPremiumEmailLogs(emailLogsRes.logs);
      if (subRecord?.stripeSubscriptionId) {
        const syncRes = await syncPremiumStripeStatus().catch(() => ({
          synced: false,
          renewed: false,
        }));
        if (syncRes.renewed) {
          invalidateUserProfileCache(firebaseUser.uid);
          const [renewedProf, renewedSub, renewedPays, renewedEmailLogs] = await Promise.all([
            getUserPublicProfile(firebaseUser.uid, { bypassCache: true }).catch(() => null),
            getUserPremiumSubscription(firebaseUser.uid).catch(() => null),
            listUserPremiumPayments(firebaseUser.uid).catch(() => []),
            fetchPremiumEmailLogsApi().catch(() => ({ logs: [] })),
          ]);
          if (renewedProf) {
            setProfile(renewedProf);
            primeUserProfileCache(renewedProf);
          }
          setPremiumSubscription(renewedSub);
          setPremiumPayments(renewedPays);
          setPremiumEmailLogs(renewedEmailLogs.logs);
          if (paymentConfig) {
            setPremiumPaymentConfig(paymentConfig);
          }
          return;
        }
      }
      if (freshProfile) {
        const synced =
          (await syncExpiredPremiumIfNeeded(firebaseUser.uid, freshProfile)) ??
          freshProfile;
        setProfile(synced);
        primeUserProfileCache(synced);
        const active = isPremiumActive(synced);
        setAuthorPremiumMap((prev) => ({
          ...prev,
          [synced.uid]: {
            active,
            customization: active ? getEffectivePremiumCustomization(synced) : null,
          },
        }));
        if (active && synced.premiumExpiresAt) {
          const remaining = getRemainingDays(synced.premiumExpiresAt);
          if (remaining >= 1 && remaining <= 5) {
            void ensurePremiumExpiringNotification({
              uid: synced.uid,
              expiresAt: synced.premiumExpiresAt,
              remainingDays: remaining,
              language,
            });
          }
          const isTrialSub =
            subRecord?.provider === 'trial' || subRecord?.paymentStatus === 'trial';
          if (isTrialSub && remaining >= 1 && remaining <= 3) {
            void checkPremiumTrialEmailReminderApi()
              .then((checkRes) => {
                if (checkRes.eligible && !checkRes.alreadySent) {
                  void fetchPremiumEmailLogsApi()
                    .then((res) => setPremiumEmailLogs(res.logs))
                    .catch(() => null);
                }
              })
              .catch(() => null);
          }
        }
      }
      setPremiumSubscription(subRecord);
      setPremiumPayments(paymentRecords);
      if (paymentConfig) {
        setPremiumPaymentConfig(paymentConfig);
      }
    } finally {
      setPremiumLoading(false);
    }
  }, [firebaseUser, language]);

  const refreshPremiumEmailLogs = useCallback(async () => {
    if (!firebaseUser) return;
    const res = await fetchPremiumEmailLogsApi().catch(() => ({ logs: [] }));
    setPremiumEmailLogs(res.logs);
  }, [firebaseUser]);

  const sendPremiumTestEmail = useCallback(async () => {
    if (!firebaseUser) {
      throw new Error(t.errors.noActiveSession);
    }
    const res = await sendPremiumTestEmailApi();
    await refreshPremiumEmailLogs();
    return {
      ok: res.ok,
      status: res.result?.status,
      errorMessage: res.result?.errorMessage,
    };
  }, [firebaseUser, refreshPremiumEmailLogs, t.errors.noActiveSession]);

  const startPremiumTrial = useCallback(async () => {
    if (!firebaseUser) {
      throw new Error(t.errors.noActiveSession);
    }
    setPremiumLoading(true);
    try {
      const result = await startPremiumTrialApi();
      if (result.subscription) {
        setPremiumSubscription(result.subscription);
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                premiumPlan: result.subscription!.planId,
                premiumStatus: result.subscription!.status,
                premiumStartedAt: result.subscription!.startedAt,
                premiumExpiresAt: result.subscription!.expiresAt,
                premiumAutoRenew: false,
                premiumTrialUsed: true,
              }
            : prev
        );
      }
      await refreshPremiumState();
    } finally {
      setPremiumLoading(false);
    }
  }, [firebaseUser, refreshPremiumState, t.errors.noActiveSession]);

  const verifyPremiumCheckout = useCallback(
    async (sessionId: string) => {
      if (!firebaseUser || !sessionId) {
        throw new Error(t.errors.noActiveSession);
      }
      setPremiumLoading(true);
      try {
        const result = await verifyPremiumCheckoutSession(sessionId);
        if (result.subscription) {
          setPremiumSubscription(result.subscription);
        }
        await refreshPremiumState();
      } finally {
        setPremiumLoading(false);
      }
    },
    [firebaseUser, refreshPremiumState, t.errors.noActiveSession]
  );

  const savePremiumCustomization = useCallback(
    async (customization: PremiumCustomization): Promise<UserProfile> => {
      if (!firebaseUser || !profile) {
        throw new Error(t.errors.noActiveSession);
      }
      if (!isPremiumActive(profile)) {
        throw new Error('Vibely Premium subscription required');
      }
      const clean = sanitizePremiumCustomization(customization);
      const updated = await saveUserPremiumCustomization(
        firebaseUser.uid,
        profile,
        clean
      );
      setProfile(updated);
      setAuthorPremiumMap((prev) => ({
        ...prev,
        [updated.uid]: {
          active: isPremiumActive(updated),
          customization: getEffectivePremiumCustomization(updated),
        },
      }));
      return updated;
    },
    [firebaseUser, profile, t.errors.noActiveSession]
  );

  const applyPremiumCustomizationPatch = useCallback(
    async (patch: Partial<PremiumCustomization>): Promise<UserProfile> => {
      if (!firebaseUser || !profile) {
        throw new Error(t.errors.noActiveSession);
      }
      const current = sanitizePremiumCustomization(profile.premiumCustomization);
      return savePremiumCustomization({
        ...current,
        ...patch,
      });
    },
    [firebaseUser, profile, savePremiumCustomization, t.errors.noActiveSession]
  );

  const cancelPremiumSubscription = useCallback(async () => {
    if (!firebaseUser) {
      throw new Error(t.errors.noActiveSession);
    }
    setPremiumLoading(true);
    try {
      await cancelPremiumSubscriptionApi();
      setProfile((prev) => {
        if (!prev) return prev;
        const next: UserProfile = {
          ...prev,
          premiumStatus: 'cancelled',
          premiumAutoRenew: false,
          updatedAt: new Date().toISOString(),
        };
        primeUserProfileCache(next);
        return next;
      });
      setPremiumSubscription((prev) =>
        prev
          ? {
              ...prev,
              status: 'cancelled',
              autoRenew: false,
              cancelledAt: new Date().toISOString(),
            }
          : prev
      );
      await refreshPremiumState();
    } finally {
      setPremiumLoading(false);
    }
  }, [firebaseUser, refreshPremiumState, t.errors.noActiveSession]);

  return (
    <WorkspaceContext.Provider
      value={{
        items,
        activities: visibleActivities,
        activitiesLoading,
        activitiesError,
        profile,
        userSettings,
        firebaseUser,
        isFirebaseMode,
        isAuthReady,
        isInitialWorkspaceReady,
        needsOnboarding,
        isLoading,
        error,
        isComposerModalOpen,
        setComposerModalOpen,
        composerPreset,
        openComposerWithPreset,
        clearComposerPreset,
        feedPosts,
        feedHasMore,
        feedLoading,
        feedLoadingMore,
        feedError,
        clipFeed,
        clipFeedHasMore,
        clipFeedLoading,
        clipFeedLoadingMore,
        clipFeedError,
        savedClipIds: savedClipsSet,
        clipPreferences,
        recommendationPreferences,
        updateRecommendationPreferences,
        resetRecommendationPreferences,
        markItemNotInterested,
        undoItemNotInterested,
        hideTopicPreference,
        unhideTopicPreference,
        muteCreatorRecommendations,
        unmuteCreatorRecommendations,
        moments,
        momentsLoading,
        momentsError,
        likedMomentIds: likedMomentSet,
        loadMoments,
        createMoment,
        updateMoment,
        deleteMoment,
        toggleMomentLike,
        fetchMomentLikers,
        fetchAudienceCandidates,
        loadClipsFeed,
        loadMoreClipsFeed,
        toggleClipSave,
        fetchClipComments,
        submitClipComment,
        editClipComment,
        removeClipComment,
        fetchSharedClip,
        shareClipLink,
        updateClipPreferences,
        fetchClipDrafts,
        fetchClipDraft,
        saveStudioDraft,
        removeClipDraft,
        fetchClipPoll,
        voteOnClipPoll,
        followingIds,
        pendingFollowIds,
        blockedUsers,
        blockedIdsSet,
        hiddenAuthorIds,
        savedIds: savedSet,
        savedCollectionMap,
        collections,
        incomingFollowRequests: visibleIncomingFollowRequests,
        loadHomeFeed,
        loadMoreHomeFeed,
        refreshAll,
        refreshActivities,
        createVibe,
        updatePost,
        updateClipMetadata,
        loadCreatorWorkspace,
        toggleBookmark,
        likeOverrides,
        saveOverrides,
        shareOverrides,
        toggleLike,
        toggleClipVote,
        recordClipViewCount,
        deleteVibe,
        toggleFollow,
        blockUser,
        unblockUser,
        fetchPostComments,
        submitPostComment,
        editPostComment,
        removePostComment,
        fetchSharedPost,
        sharePostLink,
        copyPostLink,
        fetchOwnerPostDrafts,
        fetchHashtagPosts,
        fetchUserProfileView,
        fetchSavedPostsList,
        fetchOwnerConnections,
        fetchProfileConnections,
        respondFollowRequest,
        removeFollower,
        createCollection,
        editCollection,
        removeCollection,
        assignPostCollection,
        fetchPublicCollections,
        fetchCollectionPosts,
        reportUserProfile,
        reportContent,
        discoverCreators,
        fetchExploreFeed,
        shareProfileLink,
        unreadNotificationsCount,
        unreadMessagesCount,
        unreadByConversation,
        markNotificationRead,
        markNotificationUnread,
        deleteNotification,
        markAllNotificationsRead,
        fetchConversations,
        subscribeConversations,
        startConversation,
        subscribeMessages,
        sendMessage,
        deleteMessage,
        togglePinConversation,
        deleteConversationForUser,
        renameConversation,
        updateConversationTheme,
        toggleMessageReaction,
        fetchMessagingConnections,
        markMessagesRead,
        markConversationAllRead,
        markAllMessagesRead,
        activeChatConversationId,
        setActiveChatConversationId,
        setTypingConversation,
        subscribePartnerPresence,
        pushWebConfigured: isWebPushConfigured,
        pushWebSupported,
        pushPermissionState,
        pushTokenRegistered,
        enableWebPushNotifications,
        staffRole,
        adminSession,
        isRestrictedAccount,
        youthSafeMode,
        refreshStaffRole,
        fetchModerationQueue,
        fetchModerationLogs,
        fetchTargetPreview,
        performModerationAction,
        updateReportStatus,
        fetchModeratorsList,
        grantModeratorRole,
        removeModeratorRole,
        updateProfile,
        saveUserSettings,
        acceptAllFollowRequests,
        getAuthorInteractionStatus,
        exportMyData,
        fetchMyReports,
        clearLocalCache,
        clearActivities,
        triggerSimulatedError,
        premiumSubscription,
        premiumPayments,
        premiumPaymentConfig,
        premiumCatalog,
        premiumEmailLogs,
        premiumLoading,
        isMyPremiumActive,
        effectiveMyPremiumCustomization,
        authorPremiumMap,
        getAuthorPremiumState,
        ensureAuthorPremiumLoaded,
        refreshPremiumState,
        refreshPremiumEmailLogs,
        sendPremiumTestEmail,
        startPremiumTrial,
        verifyPremiumCheckout,
        savePremiumCustomization,
        applyPremiumCustomizationPatch,
        cancelPremiumSubscription,
        registerAccount,
        loginAccount,
        loginGoogle,
        loginApple,
        sendPhoneVerificationCode,
        confirmPhoneVerificationCode,
        completeGoogleOnboarding,
        sendResetPassword,
        changePassword,
        resendVerification,
        refreshEmailVerification,
        logout,
        deleteAccount,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within WorkspaceProvider.');
  }
  return ctx;
}
