export type BackendProvider = 'firebase' | 'vps';

export interface BackendConfig {
  provider: BackendProvider;
  vpsApiBaseUrl: string;
  vpsWsUrl: string;
  vpsMediaBaseUrl: string;
  isVpsMode: boolean;
}

const rawProvider = (
  (import.meta.env.VITE_BACKEND_PROVIDER as string | undefined) || 'firebase'
)
  .trim()
  .toLowerCase();

export const BACKEND_PROVIDER: BackendProvider =
  rawProvider === 'vps' ? 'vps' : 'firebase';

const vpsApiBaseUrl = (
  (import.meta.env.VITE_VPS_API_URL as string | undefined) || ''
)
  .trim()
  .replace(/\/+$/, '');

const vpsMediaBaseUrl = (
  (import.meta.env.VITE_VPS_MEDIA_URL as string | undefined) ||
  (vpsApiBaseUrl ? `${vpsApiBaseUrl}/uploads` : '')
)
  .trim()
  .replace(/\/+$/, '');

const vpsWsUrl = (
  (import.meta.env.VITE_VPS_WS_URL as string | undefined) ||
  (vpsApiBaseUrl ? vpsApiBaseUrl.replace(/^http/, 'ws') : '')
)
  .trim()
  .replace(/\/+$/, '');

export const BACKEND_CONFIG: BackendConfig = {
  provider: BACKEND_PROVIDER,
  vpsApiBaseUrl,
  vpsWsUrl,
  vpsMediaBaseUrl,
  isVpsMode: BACKEND_PROVIDER === 'vps' && Boolean(vpsApiBaseUrl),
};

export function resolveBackendApiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (BACKEND_CONFIG.isVpsMode) {
    return `${BACKEND_CONFIG.vpsApiBaseUrl}${normalized}`;
  }
  return normalized;
}

export function resolveBackendMediaUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return pathOrUrl;
  if (
    pathOrUrl.startsWith('https://') ||
    pathOrUrl.startsWith('http://') ||
    pathOrUrl.startsWith('data:') ||
    pathOrUrl.startsWith('blob:')
  ) {
    return pathOrUrl;
  }
  if (BACKEND_CONFIG.isVpsMode && BACKEND_CONFIG.vpsMediaBaseUrl) {
    const clean = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
    return `${BACKEND_CONFIG.vpsMediaBaseUrl}${clean}`;
  }
  return pathOrUrl;
}
