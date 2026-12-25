import { auth } from '../firebase/client';
import type {
  ProfileAnalyticsDailyBucket,
  UnlockedAchievement,
  UserProfileExtended,
} from '../../types/profile2';

export interface ProfileAnalyticsResponse {
  days: number;
  totalViews: number;
  uniqueVisits: number;
  totalLinkClicks: number;
  totalInteractions: number;
  newFollowers: number;
  followersCount: number;
  daily: ProfileAnalyticsDailyBucket[];
  topPosts: Array<{
    id: string;
    title: string;
    likesCount: number;
    commentsCount: number;
    imageUrl?: string;
  }>;
  topClips: Array<{
    id: string;
    title: string;
    viewsCount: number;
    likesCount: number;
    thumbnailUrl?: string;
  }>;
}

async function profileFetch<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: Record<string, unknown> } = {}
): Promise<T> {
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('Zaloguj się, aby wykonać tę akcję.');
  }
  const token = await user.getIdToken();
  const res = await fetch(`/api/profile${path}`, {
    method: options.method || 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const err = new Error(String(payload.error || `Błąd serwera (${res.status})`)) as Error & {
      code?: string;
      status?: number;
    };
    err.code = typeof payload.code === 'string' ? payload.code : undefined;
    err.status = res.status;
    throw err;
  }
  return payload as T;
}

export const profile2Api = {
  getPublicProfile(uid: string) {
    return profileFetch<{
      profile: Partial<UserProfileExtended> | null;
      isOwner: boolean;
      isFollowing: boolean;
    }>(`/${encodeURIComponent(uid)}/public`, { method: 'GET' });
  },

  saveCustomization(
    payload: Partial<UserProfileExtended> & { useCustomAccent?: boolean; clearCover?: boolean }
  ) {
    return profileFetch<{ ok: boolean; profile: UserProfileExtended }>('/customization', {
      method: 'POST',
      body: payload as Record<string, unknown>,
    });
  },

  recordVisit(targetUid: string) {
    return profileFetch<{ ok: boolean; skipped?: boolean }>(
      `/${encodeURIComponent(targetUid)}/visit`,
      { method: 'POST', body: {} }
    );
  },

  recordLinkClick(targetUid: string, target: string) {
    return profileFetch<{ ok: boolean; skipped?: boolean }>(
      `/${encodeURIComponent(targetUid)}/link-click`,
      { method: 'POST', body: { target } }
    );
  },

  evaluateAchievements(targetUid: string) {
    return profileFetch<{ ok: boolean; unlocked: UnlockedAchievement[]; evaluatedAt: string }>(
      `/${encodeURIComponent(targetUid)}/achievements/evaluate`,
      { method: 'POST', body: {} }
    );
  },

  getAnalytics(days: 7 | 30 | 90) {
    return profileFetch<ProfileAnalyticsResponse>(`/analytics?days=${days}`, {
      method: 'GET',
    });
  },
};
