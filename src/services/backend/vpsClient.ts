import { resolveBackendApiUrl } from './config';

const ACCESS_TOKEN_KEY = 'vibely_vps_access_token';
const REFRESH_TOKEN_KEY = 'vibely_vps_refresh_token';

export interface VpsAuthUser {
  uid: string;
  email: string | null;
  displayName: string;
  handle: string;
  role: 'user' | 'moderator' | 'admin';
}

export function getVpsAccessToken(): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(ACCESS_TOKEN_KEY) : null;
  } catch {
    return null;
  }
}

export function getVpsRefreshToken(): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(REFRESH_TOKEN_KEY) : null;
  } catch {
    return null;
  }
}

export function saveVpsTokens(accessToken: string, refreshToken?: string): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken) {
      window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function clearVpsTokens(): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // Ignore
  }
}

async function vpsRequest<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true
): Promise<T> {
  const token = getVpsAccessToken();
  const headers = new Headers(options.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(resolveBackendApiUrl(path), {
    ...options,
    headers,
  });

  if (res.status === 401 && retryOn401) {
    const refreshToken = getVpsRefreshToken();
    if (refreshToken) {
      const refreshRes = await fetch(resolveBackendApiUrl('/api/vps/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (refreshRes.ok) {
        const data = (await refreshRes.json()) as { accessToken?: string };
        if (data.accessToken) {
          saveVpsTokens(data.accessToken);
          return vpsRequest<T>(path, options, false);
        }
      }
    }
    clearVpsTokens();
  }

  if (!res.ok) {
    const errPayload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errPayload.error || `HTTP ${res.status}`);
  }

  return (await res.json()) as T;
}

export const vpsClient = {
  auth: {
    register: async (params: {
      email: string;
      password: string;
      displayName: string;
      handle?: string;
    }) => {
      const data = await vpsRequest<{
        accessToken: string;
        refreshToken: string;
        user: VpsAuthUser;
      }>(
        '/api/vps/auth/register',
        { method: 'POST', body: JSON.stringify(params) },
        false
      );
      saveVpsTokens(data.accessToken, data.refreshToken);
      return data.user;
    },
    login: async (params: { email: string; password: string }) => {
      const data = await vpsRequest<{
        accessToken: string;
        refreshToken: string;
        user: VpsAuthUser;
      }>(
        '/api/vps/auth/login',
        { method: 'POST', body: JSON.stringify(params) },
        false
      );
      saveVpsTokens(data.accessToken, data.refreshToken);
      return data.user;
    },
    logout: async () => {
      const refreshToken = getVpsRefreshToken();
      await fetch(resolveBackendApiUrl('/api/vps/auth/logout'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      }).catch(() => {});
      clearVpsTokens();
    },
    me: () => vpsRequest<{ user: Record<string, unknown> }>('/api/vps/auth/me'),
  },
  media: {
    upload: async (
      folder: 'posts' | 'clips' | 'moments' | 'avatars' | 'messages',
      file: File | Blob
    ) => {
      const token = getVpsAccessToken();
      const res = await fetch(resolveBackendApiUrl(`/api/vps/media/upload/${folder}`), {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: file,
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || `Upload failed (${res.status})`);
      }
      return (await res.json()) as { downloadUrl: string; storagePath: string };
    },
    delete: (storagePath: string) =>
      vpsRequest<{ ok: boolean }>('/api/vps/media/file', {
        method: 'DELETE',
        body: JSON.stringify({ storagePath }),
      }),
  },
  data: {
    health: () =>
      vpsRequest<{ provider: string; database: string; timestamp: string }>(
        '/api/vps/health',
        {},
        false
      ),
    searchUsers: (q: string) =>
      vpsRequest<{ users: Array<Record<string, unknown>> }>(
        `/api/vps/users/search?q=${encodeURIComponent(q)}`
      ),
    listPosts: (limit = 20) =>
      vpsRequest<{ posts: Array<Record<string, unknown>> }>(`/api/vps/posts?limit=${limit}`),
    listClips: (limit = 20) =>
      vpsRequest<{ clips: Array<Record<string, unknown>> }>(`/api/vps/clips?limit=${limit}`),
    createClip: (payload: Record<string, unknown>) =>
      vpsRequest<{ clip: Record<string, unknown> }>('/api/vps/clips', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    listClipComments: (clipId: string) =>
      vpsRequest<{ comments: Array<Record<string, unknown>> }>(
        `/api/vps/clips/${encodeURIComponent(clipId)}/comments`
      ),
    listFollowRequests: () =>
      vpsRequest<{ requests: Array<Record<string, unknown>> }>('/api/vps/follow-requests'),
    respondFollowRequest: (requesterId: string, action: 'accept' | 'decline') =>
      vpsRequest<{ ok: boolean; action: string }>(
        `/api/vps/follow-requests/${encodeURIComponent(requesterId)}/respond`,
        {
          method: 'POST',
          body: JSON.stringify({ action }),
        }
      ),
    listNotifications: () =>
      vpsRequest<{ notifications: Array<Record<string, unknown>> }>('/api/vps/notifications'),
  },
};
