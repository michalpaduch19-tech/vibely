export type CirclePrivacy = 'public' | 'private' | 'hidden';
export type CircleStatus = 'active' | 'archived';
export type CircleRole = 'owner' | 'admin' | 'moderator' | 'member' | 'guest';
export type CircleMemberStatus = 'active' | 'muted' | 'banned';
export type CircleNotificationLevel = 'all' | 'mentions' | 'none';
export type CirclePresenceStatus = 'online' | 'busy' | 'dnd' | 'invisible';
export type CircleChannelIconName =
  | 'hash'
  | 'megaphone'
  | 'lock'
  | 'message'
  | 'help'
  | 'image'
  | 'sparkles'
  | 'code'
  | 'calendar'
  | 'bookmark'
  | 'volume';
export type CircleThemeStyle = 'glass' | 'minimal' | 'gradient' | 'classic';

export type CircleCategory =
  | 'gaming'
  | 'music'
  | 'technology'
  | 'education'
  | 'photography'
  | 'sport'
  | 'art'
  | 'entertainment'
  | 'lifestyle'
  | 'other';

export type CircleAccentColor =
  | 'violet'
  | 'indigo'
  | 'blue'
  | 'cyan'
  | 'emerald'
  | 'rose'
  | 'amber';

export type CircleChannelType =
  | 'general'
  | 'announcements'
  | 'discussions'
  | 'introductions'
  | 'media'
  | 'questions'
  | 'voice'
  | 'private'
  | 'events'
  | 'polls'
  | 'custom';

export type CirclePostType =
  | 'text'
  | 'photo'
  | 'video'
  | 'announcement'
  | 'event'
  | 'poll'
  | 'question'
  | 'shared';

export type CircleTabId =
  | 'overview'
  | 'posts'
  | 'featured'
  | 'channels'
  | 'members'
  | 'events'
  | 'tasks'
  | 'files'
  | 'media'
  | 'videos'
  | 'voice'
  | 'polls'
  | 'analytics'
  | 'about';

export type CircleEventRsvp = 'going' | 'maybe' | 'not_going';

export type CircleReportTargetType =
  | 'circle'
  | 'post'
  | 'comment'
  | 'message'
  | 'media'
  | 'file'
  | 'member';

export interface CirclePermissionSet {
  manageCommunity: boolean;
  manageChannels: boolean;
  manageMembers: boolean;
  managePosts: boolean;
  manageMessages: boolean;
  manageEvents: boolean;
  manageFiles: boolean;
  sendMessages: boolean;
  createPosts: boolean;
  uploadMedia: boolean;
  createPolls: boolean;
}

export const CIRCLE_PERMISSION_KEYS: Array<{
  key: keyof CirclePermissionSet;
  labelPl: string;
  labelEn: string;
}> = [
  { key: 'manageCommunity', labelPl: 'Zarządzanie społecznością', labelEn: 'Manage Community' },
  { key: 'manageChannels', labelPl: 'Zarządzanie kanałami', labelEn: 'Manage Channels' },
  { key: 'manageMembers', labelPl: 'Zarządzanie członkami', labelEn: 'Manage Members' },
  { key: 'managePosts', labelPl: 'Zarządzanie postami', labelEn: 'Manage Posts' },
  { key: 'manageMessages', labelPl: 'Zarządzanie wiadomościami', labelEn: 'Manage Messages' },
  { key: 'manageEvents', labelPl: 'Zarządzanie wydarzeniami', labelEn: 'Manage Events' },
  { key: 'manageFiles', labelPl: 'Zarządzanie plikami', labelEn: 'Manage Files' },
  { key: 'sendMessages', labelPl: 'Wysyłanie wiadomości', labelEn: 'Send Messages' },
  { key: 'createPosts', labelPl: 'Tworzenie postów', labelEn: 'Create Posts' },
  { key: 'uploadMedia', labelPl: 'Wgrywanie multimediów', labelEn: 'Upload Media' },
  { key: 'createPolls', labelPl: 'Tworzenie ankiet', labelEn: 'Create Polls' },
];

export interface CircleCustomRoleRecord {
  id: string;
  circleId: string;
  name: string;
  color: string;
  permissions: CirclePermissionSet;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CircleAutomationConfig {
  welcomeMessageEnabled: boolean;
  welcomeMessageText: string;
  autoRoleId: string;
  notifyNewMember: boolean;
  eventRemindersEnabled: boolean;
  autoArchiveChannelsDays: number;
  blockedWords: string[];
  autoPinAnnouncements: boolean;
}

export interface CircleSettingsRecord {
  id: string; // equals circleId
  circleId: string;
  rules: string;
  requireApproval: boolean;
  defaultRole: 'member' | 'guest';
  visibleTabs: CircleTabId[];
  allowMemberPosts: boolean;
  allowComments: boolean;
  allowMediaUploads: boolean;
  allowAnonymousPolls: boolean;
  notificationsPush: boolean;
  notificationsEmail: boolean;
  notificationsMentions: boolean;
  notificationsActivity: boolean;
  themeStyle: CircleThemeStyle;
  automations: CircleAutomationConfig;
  updatedAt: string;
}

export const DEFAULT_VISIBLE_TABS: CircleTabId[] = [
  'overview',
  'posts',
  'featured',
  'channels',
  'members',
  'events',
  'media',
  'videos',
  'files',
  'polls',
  'tasks',
  'voice',
  'analytics',
  'about',
];

export interface CircleRecord {
  id: string;
  name: string;
  username?: string;
  description: string;
  category: CircleCategory;
  hashtags?: string[];
  privacy: CirclePrivacy;
  accentColor: CircleAccentColor;
  iconName?: string;
  themeStyle?: CircleThemeStyle;
  requireApproval?: boolean;
  rules?: string;
  visibleTabs?: CircleTabId[];
  avatarUrl?: string;
  bannerUrl?: string;
  memberLimit: number;
  membersCount: number;
  postsCount: number;
  status: CircleStatus;
  verified: boolean;
  showOnMemberProfiles: boolean;
  ownerId: string;
  ownerName?: string;
  ownerHandle?: string;
  lastActivityText?: string;
  lastActivityAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface CircleMemberRecord {
  id: string;
  circleId: string;
  uid: string;
  displayName: string;
  handle: string;
  avatarUrl?: string;
  avatarPreset?: string;
  role: CircleRole;
  customRoleId?: string;
  customRoleName?: string;
  status: CircleMemberStatus;
  mutedUntil?: string;
  warningsCount: number;
  pinned: boolean;
  notificationsMuted: boolean;
  notificationLevel: CircleNotificationLevel;
  mutedChannelIds: string[];
  typingChannelId?: string;
  typingAt?: string;
  viewingChannelId?: string;
  viewingAt?: string;
  presenceStatus?: CirclePresenceStatus;
  customStatusText?: string;
  dndEnabled?: boolean;
  favoriteChannelIds?: string[];
  channelNotifications?: Record<string, CircleNotificationLevel>;
  mutedChannelUntil?: Record<string, string>;
  lastReadByChannel?: Record<string, string>;
  blockedUserIds?: string[];
  savedMessageIds?: string[];
  favoriteSearchQueries?: string[];
  inviteCode?: string;
  showActivity?: boolean;
  joinedAt: string;
  lastVisitedAt: string;
}

export interface CircleInvitationRecord {
  id: string;
  circleId: string;
  circleName?: string;
  code: string;
  createdBy: string;
  targetUid?: string;
  maxUses: number;
  usesCount: number;
  singleUse: boolean;
  expiresAt?: string;
  revoked: boolean;
  createdAt: string;
}

export interface CircleJoinRequestRecord {
  id: string;
  circleId: string;
  uid: string;
  displayName: string;
  handle: string;
  avatarUrl?: string;
  message?: string;
  status: 'pending' | 'approved' | 'declined';
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CircleChannelRecord {
  id: string;
  circleId: string;
  slug: string;
  name: string;
  description: string;
  type: CircleChannelType;
  categoryGroup?: string;
  topic?: string;
  iconName?: string;
  order: number;
  pinned?: boolean;
  readonly?: boolean;
  inviteOnly?: boolean;
  allowedMemberIds?: string[];
  slowModeSec?: number;
  linkedVoiceRoomId?: string;
  lastMessageAt?: string;
  lastMessagePreview?: string;
  archived: boolean;
  visibility: 'all' | 'staff';
  postingPolicy: 'all' | 'staff';
  moderatorIds?: string[];
  pinnedMessageIds: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CircleMessageAttachment {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'image' | 'video' | 'audio' | 'file';
  storagePath?: string;
}

export interface CircleMessageRecord {
  id: string;
  circleId: string;
  channelId: string;
  threadId?: string;
  senderId: string;
  senderName: string;
  senderHandle: string;
  senderAvatarUrl?: string;
  senderAvatarPreset?: string;
  text: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'audio' | 'file';
  attachments?: CircleMessageAttachment[];
  fileName?: string;
  fileSize?: number;
  fileMime?: string;
  voiceDurationSec?: number;
  replyToId?: string;
  replyPreview?: string;
  sharedFromId?: string;
  sharedFromChannelName?: string;
  sharedFromSenderName?: string;
  repliesCount?: number;
  reactions: Record<string, string>;
  mentions: string[];
  roleMentions?: string[];
  readBy: string[];
  savedBy?: string[];
  important?: boolean;
  flaggedForReview?: boolean;
  flaggedBy?: string[];
  edited: boolean;
  pinned: boolean;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CircleThreadRecord {
  id: string;
  circleId: string;
  channelId: string;
  rootMessageId: string;
  rootSenderName: string;
  rootTextPreview: string;
  title: string;
  repliesCount: number;
  participantIds: string[];
  followerIds?: string[];
  lastReplyPreview?: string;
  lastReplySenderName?: string;
  pinned: boolean;
  resolved: boolean;
  resolvedBy?: string;
  closed?: boolean;
  closedBy?: string;
  movedToChannelId?: string;
  createdBy: string;
  lastReplyAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface CirclePostMediaItem {
  url: string;
  type: 'image' | 'video';
  name?: string;
}

export interface CirclePostAttachment {
  name: string;
  url: string;
  sizeBytes?: number;
  mimeType?: string;
}

export interface CirclePostRecord {
  id: string;
  circleId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  authorAvatarPreset?: string;
  type: CirclePostType;
  title?: string;
  content: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  mediaUrls?: CirclePostMediaItem[];
  attachments?: CirclePostAttachment[];
  commentsDisabled?: boolean;
  featured?: boolean;
  linkedEntityType?: 'post' | 'clip' | 'moment' | 'poll' | 'event' | 'task';
  linkedEntityId?: string;
  pinned: boolean;
  edited?: boolean;
  savedBy?: string[];
  reactions: Record<string, string>;
  likesCount: number;
  commentsCount: number;
  lastActivityAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CircleCommentRecord {
  id: string;
  circleId: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  authorAvatarPreset?: string;
  parentCommentId?: string;
  text: string;
  reactions?: Record<string, string>;
  pinned?: boolean;
  edited?: boolean;
  mentions?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CircleAlbumRecord {
  id: string;
  circleId: string;
  name: string;
  description: string;
  coverUrl?: string;
  createdBy: string;
  itemsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CircleMediaRecord {
  id: string;
  circleId: string;
  albumId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  allowDownload: boolean;
  reactions: Record<string, string>;
  commentsCount: number;
  createdAt: string;
}

export interface CirclePollOption {
  id: string;
  label: string;
}

export interface CirclePollRecord {
  id: string;
  circleId: string;
  authorId: string;
  authorName: string;
  question: string;
  options: CirclePollOption[];
  counts: Record<string, number>;
  totalVotes: number;
  allowMultiple: boolean;
  anonymous: boolean;
  expiresAt?: string;
  closed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CircleVoteRecord {
  id: string;
  circleId: string;
  pollId: string;
  uid: string;
  optionIds: string[];
  createdAt: string;
}

export interface CircleEventRecord {
  id: string;
  circleId: string;
  authorId: string;
  authorName: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt?: string;
  coverUrl?: string;
  locationText?: string;
  cancelled: boolean;
  rsvps: Record<string, CircleEventRsvp>;
  goingCount: number;
  maybeCount: number;
  remindersBy: string[];
  createdAt: string;
  updatedAt: string;
}

export type CircleTaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type CircleTaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface CircleProjectRecord {
  id: string;
  circleId: string;
  name: string;
  description: string;
  color: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CircleTaskComment {
  id: string;
  uid: string;
  name: string;
  text: string;
  createdAt: string;
}

export interface CircleTaskAttachment {
  id: string;
  name: string;
  url: string;
  mimeType: string;
}

export interface CircleTaskHistoryEntry {
  at: string;
  actorName: string;
  text: string;
}

export interface CircleTaskRecord {
  id: string;
  circleId: string;
  projectId?: string;
  title: string;
  description: string;
  assigneeUid?: string;
  assigneeName?: string;
  dueAt?: string;
  priority: CircleTaskPriority;
  status: CircleTaskStatus;
  comments: CircleTaskComment[];
  attachments: CircleTaskAttachment[];
  history: CircleTaskHistoryEntry[];
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export type CircleFileCategory = 'document' | 'image' | 'video' | 'audio' | 'archive' | 'other';

export interface CircleFileHistoryEntry {
  at: string;
  actorName: string;
  action: string;
}

export interface CircleFileRecord {
  id: string;
  circleId: string;
  folder: string;
  category: CircleFileCategory;
  name: string;
  description: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  storagePath?: string;
  visibility: 'all' | 'staff';
  uploaderId: string;
  uploaderName: string;
  downloadsCount: number;
  version: number;
  history: CircleFileHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface CircleVoiceParticipant {
  uid: string;
  displayName: string;
  handle: string;
  avatarUrl?: string;
  muted: boolean;
  cameraOn: boolean;
  screenSharing: boolean;
  mutedByMod?: boolean;
  joinedAt: string;
}

export interface CircleVoiceRoomRecord {
  id: string;
  circleId: string;
  title: string;
  description: string;
  createdBy: string;
  createdByName: string;
  active: boolean;
  maxParticipants: number;
  isPrivate?: boolean;
  allowedMemberIds?: string[];
  scheduledAt?: string;
  linkedChannelId?: string;
  participants: Record<string, CircleVoiceParticipant>;
  signals: Record<string, { type: string; sdp?: string; candidate?: string; fromUid: string; toUid: string; at: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface CircleNotificationRecord {
  id: string;
  circleId: string;
  circleName?: string;
  recipientId: string;
  actorId: string;
  actorName: string;
  type:
    | 'invite'
    | 'join_approved'
    | 'join_request'
    | 'new_member'
    | 'mention'
    | 'reply'
    | 'thread_reply'
    | 'reaction'
    | 'new_post'
    | 'announcement'
    | 'pinned'
    | 'new_file'
    | 'channel_invite'
    | 'event'
    | 'task'
    | 'voice_invite'
    | 'role_change'
    | 'moderation';
  title: string;
  preview?: string;
  entityId?: string;
  read: boolean;
  createdAt: string;
}

export interface CircleReportResolutionEntry {
  status: 'open' | 'resolved' | 'dismissed' | 'appealed';
  actorId: string;
  note: string;
  at: string;
}

export interface CircleReportRecord {
  id: string;
  circleId: string;
  reporterId: string;
  targetType: CircleReportTargetType;
  targetId: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  reviewedBy?: string;
  resolutionNote?: string;
  appealText?: string;
  appealedAt?: string;
  resolutionHistory?: CircleReportResolutionEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface CircleAuditLogRecord {
  id: string;
  circleId: string;
  actorId: string;
  actorName: string;
  actorRole: CircleRole | 'system';
  action: string;
  targetId?: string;
  summary: string;
  createdAt: string;
}

export interface CircleAnalyticsResponse {
  rangeDays: number;
  membersTotal: number;
  newMembers: number;
  postsTotal: number;
  postsInRange: number;
  commentsInRange: number;
  messagesInRange: number;
  eventsInRange: number;
  tasksDone: number;
  tasksTotal: number;
  engagementRate: number;
  topPosts: Array<{ id: string; title: string; authorName: string; likesCount: number; commentsCount: number }>;
  channelActivity: Array<{ channelId: string; channelName: string; messagesCount: number }>;
  activityByDay: Array<{ date: string; posts: number; messages: number }>;
}

export const CIRCLE_CATEGORIES: Array<{
  id: CircleCategory;
  labelPl: string;
  labelEn: string;
}> = [
  { id: 'gaming', labelPl: 'Gaming', labelEn: 'Gaming' },
  { id: 'music', labelPl: 'Muzyka', labelEn: 'Music' },
  { id: 'technology', labelPl: 'Technologia', labelEn: 'Technology' },
  { id: 'education', labelPl: 'Edukacja', labelEn: 'Education' },
  { id: 'photography', labelPl: 'Fotografia', labelEn: 'Photography' },
  { id: 'sport', labelPl: 'Sport', labelEn: 'Sports' },
  { id: 'art', labelPl: 'Sztuka', labelEn: 'Art' },
  { id: 'entertainment', labelPl: 'Rozrywka', labelEn: 'Entertainment' },
  { id: 'lifestyle', labelPl: 'Lifestyle', labelEn: 'Lifestyle' },
  { id: 'other', labelPl: 'Inne', labelEn: 'Other' },
];

export const CIRCLE_ACCENT_STYLES: Record<
  CircleAccentColor,
  {
    labelPl: string;
    labelEn: string;
    swatch: string;
    gradient: string;
    softBg: string;
    ring: string;
    text: string;
  }
> = {
  violet: {
    labelPl: 'Fioletowy',
    labelEn: 'Violet',
    swatch: '#7C3AED',
    gradient: 'from-violet-600/80 via-indigo-600/60 to-slate-950/90',
    softBg: 'bg-violet-500/15',
    ring: 'ring-violet-500/40',
    text: 'text-violet-300',
  },
  indigo: {
    labelPl: 'Indygo',
    labelEn: 'Indigo',
    swatch: '#4F46E5',
    gradient: 'from-indigo-600/80 via-blue-700/60 to-slate-950/90',
    softBg: 'bg-indigo-500/15',
    ring: 'ring-indigo-500/40',
    text: 'text-indigo-300',
  },
  blue: {
    labelPl: 'Niebieski',
    labelEn: 'Blue',
    swatch: '#2563EB',
    gradient: 'from-blue-600/80 via-sky-700/55 to-slate-950/90',
    softBg: 'bg-blue-500/15',
    ring: 'ring-blue-500/40',
    text: 'text-blue-300',
  },
  cyan: {
    labelPl: 'Cyjan',
    labelEn: 'Cyan',
    swatch: '#0891B2',
    gradient: 'from-cyan-600/75 via-blue-800/55 to-slate-950/90',
    softBg: 'bg-cyan-500/15',
    ring: 'ring-cyan-500/40',
    text: 'text-cyan-300',
  },
  emerald: {
    labelPl: 'Szmaragd',
    labelEn: 'Emerald',
    swatch: '#059669',
    gradient: 'from-emerald-600/75 via-teal-800/55 to-slate-950/90',
    softBg: 'bg-emerald-500/15',
    ring: 'ring-emerald-500/40',
    text: 'text-emerald-300',
  },
  rose: {
    labelPl: 'Różany',
    labelEn: 'Rose',
    swatch: '#E11D48',
    gradient: 'from-rose-600/75 via-fuchsia-800/55 to-slate-950/90',
    softBg: 'bg-rose-500/15',
    ring: 'ring-rose-500/40',
    text: 'text-rose-300',
  },
  amber: {
    labelPl: 'Bursztyn',
    labelEn: 'Amber',
    swatch: '#D97706',
    gradient: 'from-amber-600/75 via-orange-800/55 to-slate-950/90',
    softBg: 'bg-amber-500/15',
    ring: 'ring-amber-500/40',
    text: 'text-amber-300',
  },
};

export const ROLE_RANK: Record<CircleRole, number> = {
  owner: 5,
  admin: 4,
  moderator: 3,
  member: 2,
  guest: 1,
};

export function isCircleStaffRole(role?: CircleRole | null): boolean {
  return role === 'owner' || role === 'admin' || role === 'moderator';
}

export function isCircleAdminRole(role?: CircleRole | null): boolean {
  return role === 'owner' || role === 'admin';
}

export function getCircleCategoryLabel(category: CircleCategory, isPl: boolean): string {
  const found = CIRCLE_CATEGORIES.find((c) => c.id === category);
  return found ? (isPl ? found.labelPl : found.labelEn) : category;
}

export function getCircleRoleLabel(role: CircleRole, isPl: boolean): string {
  if (role === 'owner') return isPl ? 'Właściciel' : 'Owner';
  if (role === 'admin') return 'Admin';
  if (role === 'moderator') return 'Moderator';
  if (role === 'guest') return isPl ? 'Gość' : 'Guest';
  return isPl ? 'Członek' : 'Member';
}

export function getCirclePrivacyLabel(privacy: CirclePrivacy, isPl: boolean): string {
  if (privacy === 'public') return isPl ? 'Publiczna' : 'Public';
  if (privacy === 'private') return isPl ? 'Prywatna' : 'Private';
  return isPl ? 'Ukryta' : 'Hidden';
}

export function getDefaultPermissionsForRole(role: CircleRole): CirclePermissionSet {
  if (role === 'owner' || role === 'admin') {
    return {
      manageCommunity: true,
      manageChannels: true,
      manageMembers: true,
      managePosts: true,
      manageMessages: true,
      manageEvents: true,
      manageFiles: true,
      sendMessages: true,
      createPosts: true,
      uploadMedia: true,
      createPolls: true,
    };
  }
  if (role === 'moderator') {
    return {
      manageCommunity: false,
      manageChannels: false,
      manageMembers: true,
      managePosts: true,
      manageMessages: true,
      manageEvents: true,
      manageFiles: true,
      sendMessages: true,
      createPosts: true,
      uploadMedia: true,
      createPolls: true,
    };
  }
  if (role === 'guest') {
    return {
      manageCommunity: false,
      manageChannels: false,
      manageMembers: false,
      managePosts: false,
      manageMessages: false,
      manageEvents: false,
      manageFiles: false,
      sendMessages: true,
      createPosts: false,
      uploadMedia: false,
      createPolls: false,
    };
  }
  return {
    manageCommunity: false,
    manageChannels: false,
    manageMembers: false,
    managePosts: false,
    manageMessages: false,
    manageEvents: false,
    manageFiles: false,
    sendMessages: true,
    createPosts: true,
    uploadMedia: true,
    createPolls: true,
  };
}
