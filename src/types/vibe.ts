export type ThemeMode = 'dark' | 'light';

export type AppLanguage =
  | 'pl'
  | 'en'
  | 'de'
  | 'es'
  | 'it'
  | 'uk'
  | 'pt'
  | 'nl'
  | 'cs'
  | 'sk'
  | 'bg'
  | 'hr'
  | 'tr'
  | 'sv'
  | 'no'
  | 'da'
  | 'fi'
  | 'el'
  | 'ro'
  | 'hu'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'hi'
  | 'vi'
  | 'id'
  | 'th'
  | 'ar'
  | 'ru'
  | 'fr'
  | 'ca'
  | 'et'
  | 'lt'
  | 'lv'
  | 'sl'
  | 'sr'
  | 'bs'
  | 'mk'
  | 'sq'
  | 'is'
  | 'ga'
  | 'ms'
  | 'tl'
  | 'he'
  | 'fa'
  | 'bn'
  | 'ur'
  | 'sw'
  | 'ta'
  | 'ka';

export const SUPPORTED_LANGUAGES: readonly AppLanguage[] = [
  'pl',
  'en',
  'de',
  'es',
  'it',
  'uk',
  'pt',
  'nl',
  'cs',
  'sk',
  'bg',
  'hr',
  'tr',
  'sv',
  'no',
  'da',
  'fi',
  'el',
  'ro',
  'hu',
  'zh',
  'ja',
  'ko',
  'hi',
  'vi',
  'id',
  'th',
  'ar',
  'ru',
  'fr',
  'ca',
  'et',
  'lt',
  'lv',
  'sl',
  'sr',
  'bs',
  'mk',
  'sq',
  'is',
  'ga',
  'ms',
  'tl',
  'he',
  'fa',
  'bn',
  'ur',
  'sw',
  'ta',
  'ka',
] as const;

export const LANGUAGE_NATIVE_LABELS: Record<AppLanguage, string> = {
  pl: 'Polski',
  en: 'English',
  de: 'Deutsch',
  es: 'Español',
  it: 'Italiano',
  uk: 'Українська',
  pt: 'Português',
  nl: 'Nederlands',
  cs: 'Čeština',
  sk: 'Slovenčina',
  bg: 'Български',
  hr: 'Hrvatski',
  tr: 'Türkçe',
  sv: 'Svenska',
  no: 'Norsk',
  da: 'Dansk',
  fi: 'Suomi',
  el: 'Ελληνικά',
  ro: 'Română',
  hu: 'Magyar',
  zh: '中文',
  ja: '日本語',
  ko: '한국어',
  hi: 'हिन्दी',
  vi: 'Tiếng Việt',
  id: 'Bahasa Indonesia',
  th: 'ไทย',
  ar: 'العربية',
  ru: 'Русский',
  fr: 'Français',
  ca: 'Català',
  et: 'Eesti',
  lt: 'Lietuvių',
  lv: 'Latviešu',
  sl: 'Slovenščina',
  sr: 'Srpski',
  bs: 'Bosanski',
  mk: 'Македонски',
  sq: 'Shqip',
  is: 'Íslenska',
  ga: 'Gaeilge',
  ms: 'Bahasa Melayu',
  tl: 'Filipino',
  he: 'עברית',
  fa: 'فارسی',
  bn: 'বাংলা',
  ur: 'اردو',
  sw: 'Kiswahili',
  ta: 'தமிழ்',
  ka: 'ქართული',
};

export type AccentColorId = 'violet' | 'blue' | 'mint' | 'lavender';

export type ChatWallpaperId =
  | 'default'
  | 'aurora'
  | 'midnight'
  | 'mint'
  | 'sunset'
  | 'geometric'
  | 'minimal'
  | 'custom';

export const CHAT_WALLPAPER_IDS: readonly ChatWallpaperId[] = [
  'default',
  'aurora',
  'midnight',
  'mint',
  'sunset',
  'geometric',
  'minimal',
  'custom',
] as const;

export type ChatThemeId =
  | 'default'
  | 'ocean'
  | 'emerald'
  | 'sunset'
  | 'berry'
  | 'graphite';

export const CHAT_THEME_IDS: readonly ChatThemeId[] = [
  'default',
  'ocean',
  'emerald',
  'sunset',
  'berry',
  'graphite',
] as const;

export type CommentPolicy = 'everyone' | 'followers' | 'nobody';

export type InteractionPolicy = 'everyone' | 'followers';

export type FontScaleOption = 'sm' | 'md' | 'lg';

export interface NotificationCategoryPreferences {
  likes: boolean;
  comments: boolean;
  replies: boolean;
  follows: boolean;
  clipVotes: boolean;
  system: boolean;
}

export interface AccessibilityPreferences {
  reducedMotion: boolean;
  highContrast: boolean;
  readableTypography: boolean;
  fontScale: FontScaleOption;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationCategoryPreferences = {
  likes: true,
  comments: true,
  replies: true,
  follows: true,
  clipVotes: true,
  system: true,
};

export const DEFAULT_ACCESSIBILITY_PREFERENCES: AccessibilityPreferences = {
  reducedMotion: false,
  highContrast: false,
  readableTypography: false,
  fontScale: 'md',
};

export type VibeMood =
  | 'Chill'
  | 'Happy'
  | 'Dreamy'
  | 'Creative'
  | 'Cozy'
  | 'Random';

export const VIBESPACE_MOODS: VibeMood[] = [
  'Chill',
  'Happy',
  'Dreamy',
  'Creative',
  'Cozy',
  'Random',
];

export function normalizeVibeMood(raw: unknown): VibeMood {
  switch (raw) {
    case 'Chill':
    case 'Calm':
      return 'Chill';
    case 'Happy':
      return 'Happy';
    case 'Dreamy':
    case 'Cosmic':
      return 'Dreamy';
    case 'Creative':
    case 'Mint':
      return 'Creative';
    case 'Cozy':
    case 'Pastel':
      return 'Cozy';
    case 'Random':
      return 'Random';
    default:
      return 'Chill';
  }
}

export type VibeFormat = 'post' | 'clip';

export type VibeVisibility = 'space' | 'followers' | 'draft';

export type HomeFeedScope = 'space' | 'following' | 'saved' | 'mine';

export type HomeFeedSort = 'newest' | 'popular' | 'discussed';

export type AvatarPresetId =
  | 'orbital-violet'
  | 'mint-horizon'
  | 'pastel-aura'
  | 'lavender-prism'
  | 'deep-navy'
  | 'solar-mint';

export type ModerationStatus = 'active' | 'limited' | 'hidden';

export type UserSafetyStatus = 'good' | 'warned' | 'restricted' | 'banned';

export type ModerationActionType =
  | 'warn'
  | 'restrict'
  | 'hide'
  | 'limit'
  | 'restore'
  | 'ban'
  | 'unban'
  | 'delete_content'
  | 'dismiss';

export type StudioAspectRatio = '9:16' | '4:5' | '1:1' | '16:9';

export type StudioTransitionType = 'cut' | 'fade' | 'slide-left' | 'slide-up' | 'zoom-fade';

export type StudioPhotoAnimation =
  | 'none'
  | 'ken-burns-in'
  | 'ken-burns-out'
  | 'pan-left'
  | 'pan-right';

export type StudioFilterPreset =
  | 'none'
  | 'vivid'
  | 'warm'
  | 'cool'
  | 'noir'
  | 'cinema'
  | 'vintage'
  | 'fade';

export interface StudioMediaSegment {
  id: string;
  kind: 'video' | 'image';
  url: string;
  storagePath?: string;
  durationSeconds: number;
  trimStart?: number;
  trimEnd?: number;
  cropZoom?: number;
  cropX?: number;
  cropY?: number;
  transition?: StudioTransitionType;
  transitionDuration?: number;
  animation?: StudioPhotoAnimation;
  volume?: number;
  label?: string;
  filterPreset?: StudioFilterPreset;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  playbackRate?: number;
  rotation?: 0 | 90 | 180 | 270;
  flipH?: boolean;
}

export type StudioTextFontStyle = 'display' | 'sans' | 'serif' | 'mono' | 'handwritten';
export type StudioTextBgStyle = 'none' | 'pill' | 'card' | 'outline';
export type StudioTextAnimation = 'none' | 'fade' | 'pop' | 'slide-up';
export type StudioTextAlign = 'left' | 'center' | 'right';
export type StudioTextShadowStyle = 'none' | 'soft' | 'hard' | 'neon';
export type StudioTextLetterSpacing = 'tight' | 'normal' | 'wide';

export interface StudioTextLayer {
  id: string;
  text: string;
  color: string;
  bgStyle: StudioTextBgStyle;
  fontStyle: StudioTextFontStyle;
  fontSize: number;
  posX: number;
  posY: number;
  startTime: number;
  endTime: number;
  animation: StudioTextAnimation;
  textAlign?: StudioTextAlign;
  opacity?: number;
  shadowStyle?: StudioTextShadowStyle;
  rotation?: number;
  letterSpacing?: StudioTextLetterSpacing;
  uppercase?: boolean;
}

export type StudioStickerCategory = 'emoji' | 'mood' | 'decorative' | 'vibely';

export interface StudioStickerLayer {
  id: string;
  category: StudioStickerCategory;
  glyph: string;
  label: string;
  mood?: VibeMood;
  scale: number;
  rotation: number;
  opacity?: number;
  posX: number;
  posY: number;
  startTime: number;
  endTime: number;
}

export interface StudioMusicAttribution {
  trackId?: string;
  title: string;
  artist: string;
  license: string;
  attributionText?: string;
  previewUrl?: string;
  startSeconds?: number;
  durationSeconds?: number;
  volume: number;
  sourceProvider?: string;
  fadeInSeconds?: number;
  fadeOutSeconds?: number;
  duckOriginalAudio?: boolean;
}

export type StudioPollStyle = 'glass' | 'solid' | 'neon-border' | 'minimal';
export type StudioPollCardRadius = 'soft' | 'sharp' | 'pill';
export type StudioPollOptionId = 'opt_0' | 'opt_1' | 'opt_2' | 'opt_3';

export interface StudioPollOption {
  id: StudioPollOptionId;
  label: string;
}

export interface StudioPollConfig {
  enabled: boolean;
  question: string;
  options: StudioPollOption[];
  styleVariant: StudioPollStyle;
  accentColor: AccentColorId;
  customBgHex?: string;
  customAccentHex?: string;
  customTextHex?: string;
  cardOpacity?: number;
  cardRadius?: StudioPollCardRadius;
  showResultsAlways?: boolean;
  posX: number;
  posY: number;
  startTime: number;
  endTime: number;
}

export interface ClipPoll {
  id: string;
  clipId: string;
  authorId: string;
  question: string;
  options: StudioPollOption[];
  counts: Partial<Record<StudioPollOptionId, number>>;
  totalVotes: number;
  styleVariant: StudioPollStyle;
  accentColor: AccentColorId;
  customBgHex?: string;
  customAccentHex?: string;
  customTextHex?: string;
  cardOpacity?: number;
  cardRadius?: StudioPollCardRadius;
  showResultsAlways?: boolean;
  posX: number;
  posY: number;
  startTime: number;
  endTime: number;
  moderationStatus?: ModerationStatus;
  sensitiveReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudioCoverOverlay {
  text?: string;
  textColor?: string;
  bgStyle?: 'none' | 'glass' | 'solid';
  positionY?: number;
  sourceType?: 'auto-frame' | 'photo' | 'custom-upload';
  timestampSeconds?: number;
}

export interface ClipDraft {
  id: string;
  ownerId: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface VibeItem {
  id: string;
  authorId: string;
  format: VibeFormat;
  title: string;
  content: string;
  mood: VibeMood;
  visibility: VibeVisibility;
  previousVisibility?: VibeVisibility;
  backdropVariant: 'none' | 'violet-blue' | 'mint-navy' | 'lavender-mist';
  hashtags: string[];
  mediaPreviewUrl?: string;
  videoUrl?: string;
  posterUrl?: string;
  captions?: string;
  allowComments?: boolean;
  storagePath?: string;
  durationSeconds?: number;
  aspectRatio?: StudioAspectRatio;
  originalAudioVolume?: number;
  segments?: StudioMediaSegment[];
  textLayers?: StudioTextLayer[];
  stickerLayers?: StudioStickerLayer[];
  musicAttribution?: StudioMusicAttribution;
  coverOverlay?: StudioCoverOverlay;
  pollId?: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  authorAvatarPreset?: AvatarPresetId;
  likesCount: number;
  viewsCount?: number;
  commentsCount: number;
  sharesCount?: number;
  savesCount?: number;
  likedByMe: boolean;
  bookmarked: boolean;
  isEdited?: boolean;
  moderationStatus?: ModerationStatus;
  sensitiveReason?: string;
  moderatedAt?: string;
  moderatedBy?: string;
  dailyVibeDate?: string;
  dailyVibeTitle?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateVibeInput {
  format: VibeFormat;
  title: string;
  content: string;
  mood: VibeMood;
  visibility: VibeVisibility;
  backdropVariant: 'none' | 'violet-blue' | 'mint-navy' | 'lavender-mist';
  hashtags?: string[];
  mediaPreviewUrl?: string;
  mediaFile?: File;
  posterFile?: File;
  posterUrlOverride?: string;
  captions?: string;
  allowComments?: boolean;
  durationSeconds?: number;
  aspectRatio?: StudioAspectRatio;
  originalAudioVolume?: number;
  segments?: StudioMediaSegment[];
  textLayers?: StudioTextLayer[];
  stickerLayers?: StudioStickerLayer[];
  musicAttribution?: StudioMusicAttribution;
  coverOverlay?: StudioCoverOverlay;
  pollConfig?: StudioPollConfig;
  draftIdToDelete?: string;
  dailyVibeDate?: string;
  dailyVibeTitle?: string;
  onUploadProgress?: (percent: number) => void;
}

export interface UpdatePostInput {
  title: string;
  content: string;
  mood: VibeMood;
  visibility: VibeVisibility;
  backdropVariant: 'none' | 'violet-blue' | 'mint-navy' | 'lavender-mist';
  hashtags?: string[];
  mediaFile?: File;
  removeMedia?: boolean;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  authorAvatarPreset?: AvatarPresetId;
  parentCommentId?: string;
  replyToAuthorId?: string;
  replyToHandle?: string;
  text: string;
  moderationStatus?: ModerationStatus;
  sensitiveReason?: string;
  createdAt: string;
  updatedAt: string;
  isEdited?: boolean;
}

export interface BlockedUserRecord {
  id: string;
  blockerId: string;
  blockedUserId: string;
  blockedUserName: string;
  blockedUserHandle: string;
  createdAt: string;
}

export type ActivityCategory = 'creation' | 'profile' | 'system';

export type NotificationType =
  | 'like'
  | 'comment'
  | 'reply'
  | 'follow'
  | 'follow_request'
  | 'follow_accepted'
  | 'clip_vote'
  | 'poll'
  | 'post_action'
  | 'system';

export type NotificationEntityType =
  | 'post'
  | 'clip'
  | 'moment'
  | 'profile'
  | 'poll'
  | 'settings'
  | 'system';

export interface ActivityEntry {
  id: string;
  category: ActivityCategory;
  type: NotificationType;
  recipientId?: string;
  actorId?: string;
  actorName?: string;
  actorHandle?: string;
  actorAvatarUrl?: string;
  actorAvatarPreset?: AvatarPresetId;
  entityType?: NotificationEntityType;
  entityId?: string;
  previewText?: string;
  read: boolean;
  title: string;
  description: string;
  createdAt: string;
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  statusText?: string;
  location: string;
  preferredMood: VibeMood;
  profileAccent?: AccentColorId;
  avatarPreset?: AvatarPresetId;
  avatarUrl?: string;
  isPrivate?: boolean;
  acceptsMessages?: boolean;
  commentPolicy?: CommentPolicy;
  interactionPolicy?: InteractionPolicy;
  discoverable?: boolean;
  followersCount?: number;
  followingCount?: number;
  postsCount?: number;
  safetyStatus?: UserSafetyStatus;
  warningCount?: number;
  safetyReason?: string;
  safetyUpdatedAt?: string;
  ageConfirmed?: boolean;
  termsAcceptedAt?: string;
  privacyAcceptedAt?: string;
  premiumPlan?: PremiumPlanId;
  premiumStatus?: PremiumSubscriptionStatus;
  premiumStartedAt?: string;
  premiumExpiresAt?: string;
  premiumAutoRenew?: boolean;
  premiumTrialUsed?: boolean;
  premiumStripeSessionId?: string;
  premiumCustomization?: PremiumCustomization;
  updatedAt: string;
}

export interface UpdateProfileInput {
  displayName: string;
  handle: string;
  bio: string;
  statusText?: string;
  location: string;
  preferredMood: VibeMood;
  profileAccent?: AccentColorId;
  isPrivate?: boolean;
  avatarPreset?: AvatarPresetId;
  avatarFile?: File;
  removeAvatarUrl?: boolean;
}

export type CollectionCoverVariant =
  | 'aurora-violet'
  | 'mint-tide'
  | 'cosmic-indigo'
  | 'sunset-lavender'
  | 'midnight-slate';

export interface UserCollection {
  id: string;
  ownerId: string;
  ownerName?: string;
  ownerHandle?: string;
  ownerAvatarUrl?: string;
  ownerAvatarPreset?: AvatarPresetId;
  name: string;
  description: string;
  visibility: 'private' | 'space';
  coverVariant: CollectionCoverVariant;
  coverUrl?: string;
  postIds: string[];
  itemsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DailyVibePrompt {
  id: string;
  dateKey: string;
  topic: { pl: string; en: string };
  title: { pl: string; en: string };
  subtitle: { pl: string; en: string };
  questions: { pl: string[]; en: string[] };
  photoIdea: { pl: string; en: string };
  textIdea: { pl: string; en: string };
  creativeTwist: { pl: string; en: string };
  suggestedMood: VibeMood;
  suggestedHashtags: string[];
}

export interface DailyVibeEntry {
  id: string;
  userId: string;
  promptId: string;
  promptDate: string;
  promptTitle: string;
  status: 'answered' | 'skipped';
  postId?: string;
  notePreview?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FollowRequestItem {
  id: string;
  requesterId: string;
  targetUserId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
  requesterProfile: UserProfile | null;
}

export type ReportTargetType =
  | 'post'
  | 'clip'
  | 'moment'
  | 'comment'
  | 'poll'
  | 'user'
  | 'message'
  | 'security';

export type ReportReason =
  | 'spam'
  | 'harassment'
  | 'inappropriate'
  | 'youth_safety'
  | 'self_harm'
  | 'scam_phishing'
  | 'hate_speech'
  | 'copyright'
  | 'security_issue'
  | 'other';

export type DirectMessageKind = 'text' | 'image' | 'video' | 'audio';

export interface ConversationRecord {
  id: string;
  participantIds: [string, string];
  partnerId: string;
  partnerProfile: UserProfile | null;
  createdBy: string;
  lastMessagePreview?: string;
  lastMessageCiphertext?: string;
  lastMessageIv?: string;
  lastMessageEncrypted?: boolean;
  lastMessageEncryptionVersion?: number;
  lastMessageKind?: DirectMessageKind;
  lastMessageAt?: string;
  pinnedBy?: string[];
  hiddenBy?: string[];
  customNames?: Record<string, string>;
  chatThemes?: Record<string, ChatThemeId>;
  unreadCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface MessageReplyMeta {
  id: string;
  senderId: string;
  snippet: string;
  kind?: DirectMessageKind;
}

export interface DirectMessageRecord {
  id: string;
  conversationId: string;
  senderId: string;
  recipientId: string;
  body: string;
  replyTo?: MessageReplyMeta;
  isEncrypted?: boolean;
  ciphertext?: string;
  iv?: string;
  encryptionVersion?: number;
  decryptionFailed?: boolean;
  messageKind?: DirectMessageKind;
  mediaUrl?: string;
  mediaStoragePath?: string;
  mediaEncrypted?: boolean;
  mediaIv?: string;
  mediaMimeType?: string;
  audioDurationSec?: number;
  reactions?: Record<string, string>;
  read: boolean;
  delivered?: boolean;
  deliveredAt?: string;
  readAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatPresenceRecord {
  uid: string;
  isOnline: boolean;
  lastActiveAt: string;
  typingToConversationId?: string;
  typingUpdatedAt?: string;
  updatedAt: string;
}

export type ClipFeedOrder = 'recommended' | 'chronological';

export type ClipBreakReminderInterval = 0 | 10 | 15 | 30;

export interface ClipPreferences {
  autoplay: boolean;
  dataSaver: boolean;
  feedOrder: ClipFeedOrder;
  preferredMoods: VibeMood[];
  hiddenMoods: VibeMood[];
  breakReminderMinutes: ClipBreakReminderInterval;
  showCaptionsByDefault: boolean;
}

export const DEFAULT_CLIP_PREFERENCES: ClipPreferences = {
  autoplay: true,
  dataSaver: false,
  feedOrder: 'recommended',
  preferredMoods: [],
  hiddenMoods: [],
  breakReminderMinutes: 0,
  showCaptionsByDefault: false,
};

export type RecommendationFeedMode = 'chronological' | 'recommended';

export type RecommendationReasonType =
  | 'chronological'
  | 'following'
  | 'mood'
  | 'profile_mood'
  | 'topic'
  | 'hashtag'
  | 'recent';

export interface RecommendationReason {
  type: RecommendationReasonType;
  detail?: string;
}

export interface RecommendationPreferences {
  mode: RecommendationFeedMode;
  personalizedEnabled: boolean;
  hideSpamAndLowQuality: boolean;
  preferredTopics: string[];
  hiddenTopics: string[];
  preferredMoods: VibeMood[];
  hiddenMoods: VibeMood[];
  mutedCreatorIds: string[];
  notInterestedIds: string[];
}

export const DEFAULT_RECOMMENDATION_PREFERENCES: RecommendationPreferences = {
  mode: 'recommended',
  personalizedEnabled: true,
  hideSpamAndLowQuality: true,
  preferredTopics: [],
  hiddenTopics: [],
  preferredMoods: [],
  hiddenMoods: [],
  mutedCreatorIds: [],
  notInterestedIds: [],
};

export interface SettingsV3Preferences {
  // Appearance & Personalization
  cardDensity?: 'comfortable' | 'compact';
  iconStyle?: 'outline' | 'bold';
  navLabelsVisible?: boolean;
  subtleAnimations?: boolean;
  gradientSurface?: boolean;
  // Privacy & Control
  profileVisibility?: 'public' | 'followers' | 'private';
  showOnlineStatus?: boolean;
  showLastActive?: boolean;
  tagPolicy?: 'everyone' | 'followers' | 'nobody';
  sharePolicy?: 'everyone' | 'followers' | 'nobody';
  contentFilterLevel?: 'standard' | 'strict' | 'minimal';
  // Messages & Chats
  readReceipts?: boolean;
  typingIndicator?: boolean;
  messageInvitesPolicy?: 'everyone' | 'followers' | 'nobody';
  mediaQuality?: 'auto' | 'high' | 'data_saver';
  autoDeleteMessages?: 'off' | '24h' | '7d' | '30d';
  autoArchiveMuted?: boolean;
  // Notifications
  focusMode?: boolean;
  quietHoursEnabled?: boolean;
  quietHoursStart?: string;
  quietHoursEnd?: string;
  smartGrouping?: boolean;
  vibeCircleNotifications?: boolean;
  vibeClipsNotifications?: boolean;
  // VibeClips
  clipsAutoplay?: boolean;
  clipsVideoQuality?: 'auto' | 'hd' | 'saver';
  clipsDefaultMuted?: boolean;
  clipsDefaultCaptions?: boolean;
  clipsAllowDownloads?: boolean;
  clipsAllowRemixes?: boolean;
  // Community & VibeCircle
  circleInvitePolicy?: 'everyone' | 'followers' | 'manual';
  circleCoCreationEnabled?: boolean;
  // Creator Tools
  creatorModeEnabled?: boolean;
  creatorAllowCollabRequests?: boolean;
  // Security & Data
  securityAlertsEnabled?: boolean;
  dataRetentionDays?: 90 | 180 | 365 | 730;
  // Account Status
  accountDeactivated?: boolean;
}

export const DEFAULT_SETTINGS_V3: Required<SettingsV3Preferences> = {
  cardDensity: 'comfortable',
  iconStyle: 'outline',
  navLabelsVisible: true,
  subtleAnimations: true,
  gradientSurface: true,
  profileVisibility: 'public',
  showOnlineStatus: true,
  showLastActive: true,
  tagPolicy: 'everyone',
  sharePolicy: 'everyone',
  contentFilterLevel: 'standard',
  readReceipts: true,
  typingIndicator: true,
  messageInvitesPolicy: 'followers',
  mediaQuality: 'auto',
  autoDeleteMessages: 'off',
  autoArchiveMuted: false,
  focusMode: false,
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  smartGrouping: true,
  vibeCircleNotifications: true,
  vibeClipsNotifications: true,
  clipsAutoplay: true,
  clipsVideoQuality: 'auto',
  clipsDefaultMuted: false,
  clipsDefaultCaptions: true,
  clipsAllowDownloads: true,
  clipsAllowRemixes: true,
  circleInvitePolicy: 'followers',
  circleCoCreationEnabled: true,
  creatorModeEnabled: false,
  creatorAllowCollabRequests: true,
  securityAlertsEnabled: true,
  dataRetentionDays: 365,
  accountDeactivated: false,
};

export interface UserSettings {
  userId: string;
  theme: ThemeMode;
  language: AppLanguage;
  privateAccount: boolean;
  allowDirectMessages: boolean;
  emailNotifications: boolean;
  pushNotifications: boolean;
  accentColor?: AccentColorId;
  commentPolicy?: CommentPolicy;
  interactionPolicy?: InteractionPolicy;
  defaultPostVisibility?: VibeVisibility;
  autoApproveFollowRequests?: boolean;
  discoverable?: boolean;
  youthSafeMode?: boolean;
  dailyVibeNotifications?: boolean;
  notificationPreferences?: NotificationCategoryPreferences;
  accessibility?: AccessibilityPreferences;
  clipPreferences?: ClipPreferences;
  recommendationPreferences?: RecommendationPreferences;
  chatWallpaper?: ChatWallpaperId;
  chatWallpaperImage?: string;
  chatTheme?: ChatThemeId;
  settingsV3?: SettingsV3Preferences;
  updatedAt: string;
}

export interface UserReportRecord {
  id: string;
  reporterId?: string;
  targetType: ReportTargetType;
  targetId: string;
  targetAuthorId?: string;
  targetLabel?: string;
  targetSnippet?: string;
  screeningFlag?: string;
  reason: ReportReason;
  details: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  reviewedBy?: string;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ModerationActionRecord {
  id: string;
  reportId?: string;
  targetType: ReportTargetType;
  targetId: string;
  targetAuthorId?: string;
  action: ModerationActionType;
  moderatorId: string;
  actorRole?: 'admin' | 'moderator';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type AdminLogEventType =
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
  | 'stripe_connect_update';

export interface AdminLogRecord {
  id: string;
  actorId: string;
  actorRole: 'admin' | 'moderator';
  eventType: AdminLogEventType;
  targetType: ReportTargetType | 'role' | 'report' | 'premium';
  targetId: string;
  reportId?: string;
  summary: string;
  details?: string;
  verifiedBackend: boolean;
  createdAt: string;
}

export interface ModeratorRoleRecord {
  uid: string;
  handle: string;
  displayName: string;
  assignedBy: string;
  role?: 'admin' | 'moderator';
  createdAt: string;
}

export interface StaffRoleInfo {
  isAdmin: boolean;
  isModerator: boolean;
  canModerate: boolean;
}

export interface AdminSessionInfo {
  authenticated: boolean;
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName?: string;
  handle?: string;
  avatarUrl?: string;
  avatarPreset?: AvatarPresetId;
  isBootstrapAdmin: boolean;
  isAdmin: boolean;
  isModerator: boolean;
  canModerate: boolean;
  roleLabel: 'admin' | 'moderator' | 'member';
  verifiedBackend: boolean;
  verifiedAt: string;
  projectId: string;
  databaseId: string;
}

export interface AdminDashboardSummary {
  totals: {
    totalReports: number;
    openReports: number;
    reviewingReports: number;
    resolvedReports: number;
    dismissedReports: number;
    totalModerationActions: number;
    totalAdminLogs: number;
    totalUsers?: number;
    moderatorsCount: number;
    adminsCount: number;
  };
  platformStats?: {
    totalUsers: number;
    totalPosts: number;
    totalClips: number;
    totalMoments: number;
    safetyBreakdown: Record<UserSafetyStatus, number>;
  };
  byStatus: Record<UserReportRecord['status'], number>;
  byTargetType: Record<ReportTargetType, number>;
  byReason: Record<string, number>;
  dailySeries: Array<{
    date: string;
    reports: number;
    actions: number;
  }>;
  recentReports: UserReportRecord[];
  recentActions: ModerationActionRecord[];
}

export interface AdminTargetPreview {
  exists: boolean;
  targetType: ReportTargetType;
  targetId: string;
  privacyScoped?: boolean;
  authorId?: string;
  recipientId?: string;
  authorHandle?: string;
  authorName?: string;
  title?: string;
  body?: string;
  mediaUrl?: string;
  visibility?: string;
  moderationStatus?: ModerationStatus;
  safetyStatus?: UserSafetyStatus;
  warningCount?: number;
  safetyReason?: string;
  createdAt?: string;
}

export interface AdminContentItem {
  id: string;
  targetType: 'post' | 'clip' | 'moment' | 'comment';
  authorId: string;
  authorHandle: string;
  authorName: string;
  title?: string;
  body: string;
  visibility: string;
  moderationStatus: ModerationStatus;
  sensitiveReason?: string;
  likesCount: number;
  commentsCount: number;
  mediaUrl?: string;
  createdAt: string;
}

export interface AdminAccountSummary {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  avatarUrl?: string;
  avatarPreset?: AvatarPresetId;
  isPrivate: boolean;
  safetyStatus: UserSafetyStatus;
  warningCount: number;
  safetyReason?: string;
  safetyUpdatedAt?: string;
  followersCount: number;
  postsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAccountDossier {
  account: AdminAccountSummary;
  staffRole: 'admin' | 'moderator' | 'member';
  recentContent: AdminContentItem[];
  reportsAgainst: UserReportRecord[];
  reportsFiledCount: number;
  moderationHistory: ModerationActionRecord[];
}

export interface TrendingTagItem {
  tag: string;
  count: number;
  dominantMood: VibeMood;
}

export interface ExploreDiscoveryResult {
  posts: VibeItem[];
  clips: VibeItem[];
  creators: UserProfile[];
  trendingTags: TrendingTagItem[];
}

export interface AsyncState<T> {
  data: T;
  isLoading: boolean;
  error: string | null;
}

export type MomentMediaKind = 'text' | 'photo' | 'video';

export type MomentCreativeBg =
  | 'midnight-aurora'
  | 'violet-silk'
  | 'mint-horizon'
  | 'pastel-cloud'
  | 'lavender-paper'
  | 'eclipse-grid';

export type MomentDurationPreset = 'none' | '6h' | '12h' | '24h' | '48h';

export type MomentVisibility = 'space' | 'followers' | 'selected';

export interface MomentSticker {
  id: string;
  category: StudioStickerCategory;
  glyph: string;
  label: string;
  mood?: VibeMood;
  posX: number;
  posY: number;
  scale: number;
  rotation: number;
}

export interface VibeMoment {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  authorAvatarPreset?: AvatarPresetId;
  mediaKind: MomentMediaKind;
  mediaUrl?: string;
  posterUrl?: string;
  storagePath?: string;
  text: string;
  textColor: string;
  creativeBg: MomentCreativeBg;
  mood: VibeMood;
  stickers: MomentSticker[];
  visibility: MomentVisibility;
  previousVisibility?: MomentVisibility;
  audienceUids?: string[];
  durationPreset: MomentDurationPreset;
  expiresAt?: string;
  linkedPostId?: string;
  moderationStatus?: ModerationStatus;
  sensitiveReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMomentInput {
  mediaKind: MomentMediaKind;
  mediaFile?: File;
  posterUrlOverride?: string;
  text: string;
  textColor: string;
  creativeBg: MomentCreativeBg;
  mood: VibeMood;
  stickers: MomentSticker[];
  visibility: MomentVisibility;
  selectedAudienceUids?: string[];
  durationPreset: MomentDurationPreset;
  alsoPublishAsPost?: boolean;
  onUploadProgress?: (percent: number) => void;
}

export interface UpdateClipInput {
  title: string;
  description: string;
  mood: VibeMood;
  visibility: VibeVisibility;
  backdropVariant: VibeItem['backdropVariant'];
  hashtags?: string[];
  captions?: string;
  allowComments: boolean;
}

export interface UpdateMomentInput {
  text: string;
  textColor: string;
  creativeBg: MomentCreativeBg;
  mood: VibeMood;
  visibility: MomentVisibility;
  durationPreset: MomentDurationPreset;
}

export interface MomentLikeRecord {
  id: string;
  momentId: string;
  momentAuthorId: string;
  userId: string;
  likerName: string;
  likerHandle: string;
  likerAvatarUrl?: string;
  likerAvatarPreset?: AvatarPresetId;
  createdAt: string;
}

export interface CreatorWorkspaceSnapshot {
  posts: VibeItem[];
  clips: VibeItem[];
  moments: VibeMoment[];
  drafts: ClipDraft[];
  clipPolls: ClipPoll[];
  viewMeasurementConfigured: boolean;
  loadedAt: string;
}

export type PremiumPlanId = 'monthly' | 'quarterly' | 'yearly';

export type PremiumSubscriptionStatus =
  | 'none'
  | 'active'
  | 'cancelled'
  | 'expired';

export type PremiumAccentColorId =
  | 'gold'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'red'
  | 'green'
  | 'turquoise'
  | 'black'
  | 'custom';

export type PremiumProfileThemeId =
  | 'default'
  | 'royal-gold'
  | 'obsidian-amber'
  | 'imperial-rose'
  | 'emerald-sovereign'
  | 'sapphire-noir'
  | 'amethyst-velvet'
  | 'golden-monarch'
  | 'diamond-obsidian'
  | 'aurora-prism'
  | 'cyber-gold'
  | 'crimson-velvet';

export type PremiumAvatarFrameId =
  | 'none'
  | 'golden-glow'
  | 'diamond'
  | 'neon'
  | 'rainbow'
  | 'galaxy'
  | 'fire'
  | 'ice'
  | 'purple-light'
  | 'royal-gold'
  | 'minimal-silver'
  | 'gold-orbit'
  | 'solar-pulse'
  | 'prismatic-crown'
  | 'obsidian-spark'
  | 'emerald-luxe';

export type PremiumProfileBackgroundId =
  | 'default'
  | 'galaxy'
  | 'golden-luxury'
  | 'dark-mode'
  | 'ocean'
  | 'sunset'
  | 'purple-dream'
  | 'neon-city'
  | 'minimal-white'
  | 'black-gold'
  | 'aurora'
  | 'pink-clouds'
  | 'blue-sky'
  | 'diamond'
  | 'abstract'
  | 'custom'
  | 'obsidian-velvet'
  | 'gilded-aurora'
  | 'champagne-grid'
  | 'starlight-onyx'
  | 'imperial-silk';

export type PremiumProfileStyleId =
  | 'classic'
  | 'obsidian-editorial'
  | 'gilded-showcase'
  | 'monarch-atelier';

export type PremiumDecorationId =
  | 'none'
  | 'gold-aura'
  | 'corner-filigree'
  | 'diamond-shimmer'
  | 'crown-ribbon';

export type PremiumBadgeStyleId =
  | 'diamond-gold'
  | 'royal-crown'
  | 'obsidian-gem';

export interface PremiumCustomization {
  themeId: PremiumProfileThemeId;
  frameId: PremiumAvatarFrameId;
  backgroundId: PremiumProfileBackgroundId;
  profileStyleId: PremiumProfileStyleId;
  showBadge: boolean;
  accentColorId?: PremiumAccentColorId;
  customAccentHex?: string;
  customBackgroundUrl?: string;
  decorationId?: PremiumDecorationId;
  badgeStyleId?: PremiumBadgeStyleId;
  customCatalogFrameId?: string;
  customCatalogBgId?: string;
}

export interface PremiumSubscriptionRecord {
  uid: string;
  planId: PremiumPlanId;
  status: PremiumSubscriptionStatus;
  provider: 'stripe' | 'admin_test' | 'trial';
  paymentStatus?: 'paid' | 'pending' | 'failed' | 'refunded' | 'test_grant' | 'trial';
  providerTransactionId?: string;
  currency: 'PLN';
  amountGrosze: number;
  autoRenew: boolean;
  stripeSessionId?: string;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  receiptSignature?: string;
  grantedByAdminId?: string;
  grantReason?: string;
  startedAt: string;
  expiresAt: string;
  cancelledAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PremiumPaymentRecord {
  id: string;
  uid: string;
  planId: PremiumPlanId;
  amountGrosze: number;
  currency: 'PLN';
  provider: 'stripe' | 'admin_test' | 'trial';
  stripeSessionId: string;
  providerTransactionId?: string;
  failureReason?: string;
  status: 'paid' | 'refunded' | 'failed';
  periodStart: string;
  periodEnd: string;
  createdAt: string;
}

export interface PremiumPlanMeta {
  id: PremiumPlanId;
  durationDays: number;
  amountGrosze: number;
  priceFormattedPln: string;
  savingsPercent?: number;
  recommended?: boolean;
}

export interface PremiumPaymentConfig {
  configured: boolean;
  webhookConfigured: boolean;
  livemode?: boolean;
  payoutMode?: 'direct' | 'connect';
  appUrlConfigured?: boolean;
  emailConfigured?: boolean;
  emailProvider?: 'resend' | 'smtp' | 'none';
  missingEmailEnvVars?: string[];
  trialDays?: number;
  provider: 'stripe';
  currency: 'PLN';
  missingEnvVars: string[];
  plans: PremiumPlanMeta[];
}

export type PremiumCatalogCategory = 'frame' | 'background' | 'theme';

export interface PremiumCatalogItem {
  id: string;
  category: PremiumCatalogCategory;
  name: string;
  description: string;
  primaryHex: string;
  secondaryHex?: string;
  previewImageUrl?: string;
  active: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PremiumPaymentErrorRecord {
  id: string;
  uid: string;
  planId?: PremiumPlanId;
  provider: 'stripe';
  stripeSessionId?: string;
  errorCode: string;
  errorMessage: string;
  createdAt: string;
}

export type PremiumEmailEventType =
  | 'purchase_success'
  | 'trial_started'
  | 'trial_ending_soon'
  | 'subscription_renewed'
  | 'subscription_cancelled'
  | 'payment_failed'
  | 'test_preview';

export type PremiumEmailDeliveryStatus =
  | 'sent'
  | 'skipped_unconfigured'
  | 'failed';

export interface PremiumEmailLogRecord {
  id: string;
  uid: string;
  eventType: PremiumEmailEventType;
  planId?: PremiumPlanId;
  recipientMasked: string;
  subject: string;
  provider: 'resend' | 'smtp' | 'none';
  status: PremiumEmailDeliveryStatus;
  providerMessageId?: string;
  errorMessage?: string;
  createdAt: string;
}

export interface AdminPremiumOverview {
  stats: {
    activeCount: number;
    cancelledCount: number;
    expiredCount: number;
    testGrantsCount: number;
    totalRevenueGrosze: number;
    paymentErrorsCount: number;
  };
  emailStats?: {
    configured: boolean;
    provider: 'resend' | 'smtp' | 'none';
    missingEnvVars: string[];
    sentCount: number;
    skippedCount: number;
    failedCount: number;
  };
  subscriptions: Array<
    PremiumSubscriptionRecord & {
      userDisplayName?: string;
      userHandle?: string;
    }
  >;
  recentPayments: PremiumPaymentRecord[];
  paymentErrors: PremiumPaymentErrorRecord[];
  catalogItems: PremiumCatalogItem[];
  emailLogs?: PremiumEmailLogRecord[];
}

export interface AdminGrantPremiumInput {
  targetIdentifier: string;
  durationDays: 7 | 14 | 30 | 0;
  planId?: PremiumPlanId;
  reason: string;
}

export interface StripeExternalBankSummary {
  id: string;
  object: 'bank_account' | 'card';
  bankName?: string;
  currency: string;
  country?: string;
  last4: string;
  defaultForCurrency: boolean;
  status?: string;
}

export interface StripeConnectAccountSummary {
  id: string;
  type?: string;
  email?: string;
  displayName?: string;
  country?: string;
  defaultCurrency?: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  externalAccounts: StripeExternalBankSummary[];
}

export interface StripeWebhookEndpointSummary {
  id: string;
  url: string;
  status: string;
  enabledEvents: string[];
}

export interface EffectiveStripePayoutRouting {
  mode: 'direct' | 'connect';
  source: 'env' | 'admin_config' | 'default';
  destinationAccountId?: string;
  applicationFeePercent: number;
  updatedAt?: string;
}

export interface StripeLiveDiagnostics {
  configured: boolean;
  webhookConfigured: boolean;
  livemode: boolean;
  expectedWebhookUrl: string;
  webhookRegistered: boolean;
  webhookEndpoints: StripeWebhookEndpointSummary[];
  platformAccount: StripeConnectAccountSummary | null;
  balance: {
    available: Array<{ amount: number; currency: string }>;
    pending: Array<{ amount: number; currency: string }>;
  } | null;
  recentPayouts: Array<{
    id: string;
    amount: number;
    currency: string;
    status: string;
    arrivalDate: string;
    method?: string;
  }>;
  routing: EffectiveStripePayoutRouting;
  connectedDestinationAccount: StripeConnectAccountSummary | null;
  diagnosticsError?: string;
}


