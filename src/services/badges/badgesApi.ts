import { auth } from '../firebase/client';
import type {
  BadgeAdminOverview,
  BadgeCollectionDefinition,
  BadgeDefinition,
  UserVibeBadgesPayload,
} from '../../types/badges';

async function badgesFetch<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH'; body?: Record<string, unknown> } = {},
): Promise<T> {
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('Zaloguj się, aby korzystać z VibeBadges.');
  }
  const token = await user.getIdToken();
  const res = await fetch(`/api/badges${path}`, {
    method: options.method || 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(String(payload.error || `Błąd serwera (${res.status})`));
  }
  return payload as T;
}

export function fetchBadgesCatalogApi() {
  return badgesFetch<{
    badges: BadgeDefinition[];
    collections: BadgeCollectionDefinition[];
  }>('/catalog', { method: 'GET' });
}

export function fetchUserBadgesApi(uid: string) {
  return badgesFetch<UserVibeBadgesPayload>(`/user/${encodeURIComponent(uid)}`, {
    method: 'GET',
  });
}

export function evaluateMyBadgesApi() {
  return badgesFetch<UserVibeBadgesPayload>('/evaluate', { method: 'POST' });
}

export function updateBadgePreferencesApi(prefs: {
  pinnedBadgeIds?: string[];
  favoriteBadgeIds?: string[];
  hiddenBadgeIds?: string[];
  mutedNotifications?: boolean;
}) {
  return badgesFetch<{
    ok: boolean;
    pinnedBadgeIds: string[];
    favoriteBadgeIds: string[];
    hiddenBadgeIds: string[];
    mutedNotifications: boolean;
  }>('/preferences', {
    method: 'POST',
    body: prefs as Record<string, unknown>,
  });
}

// Admin APIs
export function fetchAdminBadgesOverviewApi() {
  return badgesFetch<BadgeAdminOverview>('/admin/overview', { method: 'GET' });
}

export function createAdminBadgeApi(payload: {
  id?: string;
  name: string;
  description: string;
  conditionLabel: string;
  icon: string;
  category: string;
  rarity: string;
  collectionId: string;
  metricKey: string;
  target: number;
  isSecret?: boolean;
  isSeasonal?: boolean;
  isActive?: boolean;
}) {
  return badgesFetch<{ ok: boolean; badge: BadgeDefinition }>('/admin/badge', {
    method: 'POST',
    body: payload as Record<string, unknown>,
  });
}

export function updateAdminBadgeApi(
  id: string,
  patch: Partial<BadgeDefinition>,
) {
  return badgesFetch<{ ok: boolean; badge: BadgeDefinition }>(
    `/admin/badge/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: patch as Record<string, unknown>,
    },
  );
}

export function toggleAdminCollectionApi(id: string, isActive: boolean) {
  return badgesFetch<{ ok: boolean; id: string; isActive: boolean }>(
    `/admin/collection/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: { isActive },
    },
  );
}

export function manualGrantBadgeApi(payload: {
  targetUid: string;
  badgeId: string;
  reason: string;
}) {
  return badgesFetch<{ ok: boolean; badgeId: string; targetUid: string; grantedAt: string }>(
    '/admin/grant',
    {
      method: 'POST',
      body: payload as Record<string, unknown>,
    },
  );
}

export function resolveSuspiciousFlagApi(flagId: string) {
  return badgesFetch<{ ok: boolean; flagId: string }>(
    `/admin/flag/${encodeURIComponent(flagId)}/resolve`,
    { method: 'PATCH' },
  );
}
