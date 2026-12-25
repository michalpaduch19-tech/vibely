import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/client';
import { FIRESTORE_COLLECTIONS } from '../firebase/config';
import {
  createDefaultProfileExtended,
  DEFAULT_OVERVIEW_SECTION_ORDER,
  DEFAULT_PROFILE_PRIVACY,
  type UnlockedAchievement,
  type UserProfileExtended,
} from '../../types/profile2';

function mergeProfile(
  uid: string,
  raw: Record<string, unknown> | null | undefined
): UserProfileExtended {
  const base = createDefaultProfileExtended(uid);
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    uid,
    coverOffsetY: typeof raw.coverOffsetY === 'number' ? raw.coverOffsetY : base.coverOffsetY,
    coverZoom: typeof raw.coverZoom === 'number' ? raw.coverZoom : base.coverZoom,
    animatedCover: Boolean(raw.animatedCover),
    interests: Array.isArray(raw.interests) ? (raw.interests as string[]) : [],
    favoriteCategories: Array.isArray(raw.favoriteCategories)
      ? (raw.favoriteCategories as string[])
      : [],
    languages: Array.isArray(raw.languages) ? (raw.languages as string[]) : base.languages,
    favoriteGames: Array.isArray(raw.favoriteGames) ? (raw.favoriteGames as string[]) : [],
    socialLinks: Array.isArray(raw.socialLinks)
      ? (raw.socialLinks as UserProfileExtended['socialLinks'])
      : [],
    sectionOrder: Array.isArray(raw.sectionOrder) && raw.sectionOrder.length > 0
      ? (raw.sectionOrder as UserProfileExtended['sectionOrder'])
      : [...DEFAULT_OVERVIEW_SECTION_ORDER],
    pinnedPostIds: Array.isArray(raw.pinnedPostIds) ? (raw.pinnedPostIds as string[]) : [],
    pinnedClipIds: Array.isArray(raw.pinnedClipIds) ? (raw.pinnedClipIds as string[]) : [],
    pinnedAchievementIds: Array.isArray(raw.pinnedAchievementIds)
      ? (raw.pinnedAchievementIds as UserProfileExtended['pinnedAchievementIds'])
      : [],
    momentHighlights: Array.isArray(raw.momentHighlights)
      ? (raw.momentHighlights as UserProfileExtended['momentHighlights'])
      : [],
    widgets: Array.isArray(raw.widgets)
      ? (raw.widgets as UserProfileExtended['widgets'])
      : [],
    creatorMode: {
      ...base.creatorMode,
      ...((raw.creatorMode && typeof raw.creatorMode === 'object'
        ? raw.creatorMode
        : {}) as Partial<UserProfileExtended['creatorMode']>),
    },
    privacy: {
      ...DEFAULT_PROFILE_PRIVACY,
      ...((raw.privacy && typeof raw.privacy === 'object'
        ? raw.privacy
        : {}) as Partial<UserProfileExtended['privacy']>),
    },
  };
}

export const profile2Repository = {
  normalize: mergeProfile,

  subscribeProfileExtended(
    uid: string,
    onChange: (profile: UserProfileExtended) => void
  ): () => void {
    if (!db || !uid) {
      onChange(createDefaultProfileExtended(uid));
      return () => undefined;
    }
    const ref = doc(db, FIRESTORE_COLLECTIONS.userProfiles, uid);
    return onSnapshot(
      ref,
      (snap) => {
        onChange(mergeProfile(uid, snap.exists() ? (snap.data() as Record<string, unknown>) : null));
      },
      () => {
        onChange(createDefaultProfileExtended(uid));
      }
    );
  },

  async fetchProfileSettings(uid: string): Promise<{
    businessEmail: string;
    privacy: UserProfileExtended['privacy'];
  } | null> {
    if (!db || !uid) return null;
    try {
      const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.profileSettings, uid));
      if (!snap.exists()) return null;
      const d = snap.data() as Record<string, unknown>;
      return {
        businessEmail: typeof d.businessEmail === 'string' ? d.businessEmail : '',
        privacy: {
          ...DEFAULT_PROFILE_PRIVACY,
          ...((d.privacy && typeof d.privacy === 'object'
            ? d.privacy
            : {}) as Partial<UserProfileExtended['privacy']>),
        },
      };
    } catch {
      return null;
    }
  },

  subscribeAchievements(
    uid: string,
    onChange: (unlocked: UnlockedAchievement[]) => void
  ): () => void {
    if (!db || !uid) {
      onChange([]);
      return () => undefined;
    }
    const ref = doc(db, FIRESTORE_COLLECTIONS.profileAchievements, uid);
    return onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          onChange([]);
          return;
        }
        const data = snap.data() as Record<string, unknown>;
        onChange(Array.isArray(data.unlocked) ? (data.unlocked as UnlockedAchievement[]) : []);
      },
      () => onChange([])
    );
  },
};
