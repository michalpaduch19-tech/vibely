import { getActiveLanguage, getTranslations, interpolate } from '../../i18n';
import { AppLanguage } from '../../types/vibe';
import {
  firebaseConfig,
  isAppCheckConfigured,
  isFirebaseConfigured,
} from './client';

export const FIRESTORE_COLLECTIONS = {
  usernames: 'usernames',
  users: 'users',
  posts: 'posts',
  comments: 'comments',
  likes: 'likes',
  follows: 'follows',
  followRequests: 'followRequests',
  notifications: 'notifications',
  savedPosts: 'savedPosts',
  collections: 'collections',
  clips: 'clips',
  clipVotes: 'clipVotes',
  clipComments: 'clipComments',
  savedClips: 'savedClips',
  messages: 'messages',
  conversations: 'conversations',
  chatPresence: 'chatPresence',
  chatKeys: 'chatKeys',
  pushTokens: 'pushTokens',
  reports: 'reports',
  reportLocks: 'reportLocks',
  moderation: 'moderation',
  adminLogs: 'adminLogs',
  moderators: 'moderators',
  admins: 'admins',
  userSettings: 'userSettings',
  blockedUsers: 'blockedUsers',
  dailyVibeEntries: 'dailyVibeEntries',
  clipDrafts: 'clipDrafts',
  clipPolls: 'clipPolls',
  clipPollVotes: 'clipPollVotes',
  moments: 'moments',
  momentLikes: 'momentLikes',
  subscriptions: 'subscriptions',
  premiumCatalog: 'premiumCatalog',
  premiumPaymentErrors: 'premiumPaymentErrors',
  circles: 'circles',
  circleMembers: 'circleMembers',
  circleInvitations: 'circleInvitations',
  circleJoinRequests: 'circleJoinRequests',
  circleChannels: 'circleChannels',
  circleMessages: 'circleMessages',
  circlePosts: 'circlePosts',
  circleComments: 'circleComments',
  circleAlbums: 'circleAlbums',
  circleMedia: 'circleMedia',
  circlePolls: 'circlePolls',
  circleVotes: 'circleVotes',
  circleEvents: 'circleEvents',
  circleNotifications: 'circleNotifications',
  circleReports: 'circleReports',
  circleAuditLogs: 'circleAuditLogs',
  circleRoles: 'circleRoles',
  circleThreads: 'circleThreads',
  circleProjects: 'circleProjects',
  circleTasks: 'circleTasks',
  circleFiles: 'circleFiles',
  circleSettings: 'circleSettings',
  circleVoiceRooms: 'circleVoiceRooms',
  userProfiles: 'userProfiles',
  profileSettings: 'profileSettings',
  profileThemes: 'profileThemes',
  profileWidgets: 'profileWidgets',
  profileAchievements: 'profileAchievements',
  profileVisits: 'profileVisits',
  profileAnalytics: 'profileAnalytics',
  userSocialLinks: 'userSocialLinks',
  vibeBadgesCatalog: 'vibeBadgesCatalog',
  vibeBadgeCollections: 'vibeBadgeCollections',
  vibeBadgeAuditLogs: 'vibeBadgeAuditLogs',
} as const;

const CONSOLE_PROJECT_ID = firebaseConfig.projectId || 'promising-rex-5drm3';
const CONSOLE_DB_ID = firebaseConfig.firestoreDatabaseId || '(default)';

export const FIREBASE_CONSOLE_URLS = {
  overview: `https://console.firebase.google.com/project/${CONSOLE_PROJECT_ID}/overview`,
  authProviders: `https://console.firebase.google.com/project/${CONSOLE_PROJECT_ID}/authentication/providers`,
  authUsers: `https://console.firebase.google.com/project/${CONSOLE_PROJECT_ID}/authentication/users`,
  authSettings: `https://console.firebase.google.com/project/${CONSOLE_PROJECT_ID}/authentication/settings`,
  firestoreData: `https://console.firebase.google.com/project/${CONSOLE_PROJECT_ID}/firestore/databases/${CONSOLE_DB_ID}/data`,
  firestoreRules: `https://console.firebase.google.com/project/${CONSOLE_PROJECT_ID}/firestore/databases/${CONSOLE_DB_ID}/rules`,
  firestoreIndexes: `https://console.firebase.google.com/project/${CONSOLE_PROJECT_ID}/firestore/databases/${CONSOLE_DB_ID}/indexes`,
  storage: `https://console.firebase.google.com/project/${CONSOLE_PROJECT_ID}/storage`,
  fcmMessaging: `https://console.firebase.google.com/project/${CONSOLE_PROJECT_ID}/notification`,
  appCheck: `https://console.firebase.google.com/project/${CONSOLE_PROJECT_ID}/appcheck`,
} as const;

export interface FirebaseReadinessItem {
  key: string;
  label: string;
  targetModule: string;
  configured: boolean;
  statusText: string;
  description: string;
}

export interface FirebaseReadinessSummary {
  isConfigured: boolean;
  storageConfigured: boolean;
  fcmConfigured: boolean;
  appCheckConfigured: boolean;
  projectId: string | null;
  databaseId: string | null;
  modeLabel: string;
  items: FirebaseReadinessItem[];
}

export function getFirebaseReadiness(
  language: AppLanguage = getActiveLanguage()
): FirebaseReadinessSummary {
  const t = getTranslations(language);
  const configured = isFirebaseConfigured;
  const storageConfigured = Boolean(configured && firebaseConfig.storageBucket);
  const fcmVapidKey =
    (import.meta.env.VITE_FIREBASE_FCM_VAPID_KEY as string | undefined)?.trim() || '';
  const fcmConfigured = Boolean(configured && fcmVapidKey);

  return {
    isConfigured: configured,
    storageConfigured,
    fcmConfigured,
    appCheckConfigured: isAppCheckConfigured,
    projectId: configured ? firebaseConfig.projectId : null,
    databaseId: configured ? firebaseConfig.firestoreDatabaseId || '(default)' : null,
    modeLabel: configured
      ? interpolate(t.firebase.connectedMode, { projectId: firebaseConfig.projectId })
      : t.firebase.missingMode,
    items: [
      {
        key: 'auth',
        label: t.firebase.authLabel,
        targetModule: 'src/services/firebase/authService.ts',
        configured,
        statusText: configured
          ? t.firebase.authStatusActive
          : t.firebase.authStatusInactive,
        description: t.firebase.authDesc,
      },
      {
        key: 'firestore',
        label: t.firebase.firestoreLabel,
        targetModule: 'firestore.rules · firebase-blueprint.json',
        configured,
        statusText: configured
          ? t.firebase.firestoreStatusActive
          : t.firebase.firestoreStatusInactive,
        description: t.firebase.firestoreDesc,
      },
      {
        key: 'storage',
        label: t.firebase.storageLabel,
        targetModule: 'storage.rules · src/services/firebase/storageService.ts',
        configured: storageConfigured,
        statusText: storageConfigured
          ? t.firebase.storageStatusActive
          : t.firebase.storageStatusInactive,
        description: t.firebase.storageDesc,
      },
      {
        key: 'fcm',
        label: t.firebase.fcmLabel,
        targetModule: 'VITE_FIREBASE_FCM_VAPID_KEY · public/firebase-messaging-sw.js',
        configured: fcmConfigured,
        statusText: fcmConfigured
          ? t.firebase.fcmStatusActive
          : t.firebase.fcmStatusInactive,
        description: t.firebase.fcmDesc,
      },
      {
        key: 'appcheck',
        label: t.firebase.appCheckLabel,
        targetModule: 'VITE_FIREBASE_APPCHECK_SITE_KEY',
        configured: isAppCheckConfigured,
        statusText: isAppCheckConfigured
          ? t.firebase.appCheckStatusActive
          : t.firebase.appCheckStatusInactive,
        description: t.firebase.appCheckDesc,
      },
    ],
  };
}
