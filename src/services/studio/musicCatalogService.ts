import { StudioMusicAttribution } from '../../types/vibe';
import { detectEuropeanCountryCode } from '../../utils/europeLocale';

export type MusicCatalogMode = 'spotify' | 'custom';

export interface MusicCatalogConfigStatus {
  isConfigured: boolean;
  providerName: string;
  mode: MusicCatalogMode;
  requiresApiKey: boolean;
  missingEnvVars: string[];
}

export interface LicensedMusicTrack {
  id: string;
  title: string;
  artist: string;
  album?: string;
  artworkUrl?: string;
  spotifyUrl?: string;
  license: string;
  attributionText: string;
  previewUrl?: string;
  durationSeconds: number;
  previewDurationSeconds?: number;
  bpm?: number;
  mood?: string;
  genre?: string;
  releaseYear?: string;
  previewAllowed: boolean;
  source?: 'spotify' | 'itunes' | 'deezer' | 'audius' | 'local';
}

const CATALOG_ENDPOINT = (
  (import.meta.env.VITE_MUSIC_CATALOG_API_URL as string | undefined) || ''
).trim();
const CATALOG_KEY = (
  (import.meta.env.VITE_MUSIC_CATALOG_API_KEY as string | undefined) || ''
).trim();
const RAW_PROVIDER = (
  (import.meta.env.VITE_MUSIC_CATALOG_PROVIDER as string | undefined) || ''
).trim();

const MUSIC_SEARCH_PROXY_ENDPOINT = '/api/music/search';
const MUSIC_FEED_PROXY_ENDPOINT = '/api/music/feed';

const CLIENT_CACHE_TTL_MS = 10 * 60 * 1000;
const clientCache = new Map<
  string,
  { expiresAt: number; provider: string; spotifyConfigured: boolean; tracks: LicensedMusicTrack[] }
>();

function resolveCatalogMode(): MusicCatalogMode {
  const normalized = RAW_PROVIDER.toLowerCase();
  if (normalized === 'custom' && CATALOG_ENDPOINT && CATALOG_KEY) {
    return 'custom';
  }
  return 'spotify';
}

export function getMusicCatalogStatus(): MusicCatalogConfigStatus {
  const mode = resolveCatalogMode();
  if (mode === 'spotify') {
    return {
      isConfigured: true,
      providerName: 'Spotify',
      mode,
      requiresApiKey: false,
      missingEnvVars: [],
    };
  }

  const missingEnvVars: string[] = [];
  if (!CATALOG_ENDPOINT) missingEnvVars.push('VITE_MUSIC_CATALOG_API_URL');
  if (!CATALOG_KEY) missingEnvVars.push('VITE_MUSIC_CATALOG_API_KEY');

  return {
    isConfigured: Boolean(CATALOG_ENDPOINT && CATALOG_KEY),
    providerName: RAW_PROVIDER || 'Custom Audio Catalog API',
    mode,
    requiresApiKey: true,
    missingEnvVars,
  };
}

function isPlayableAudioUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') || trimmed.startsWith('blob:');
}

function mapTrackPayload(list: Array<Record<string, unknown>>): LicensedMusicTrack[] {
  return list
    .filter((t) => typeof t.id === 'string' && typeof t.title === 'string')
    .map((t) => {
      const previewUrl = isPlayableAudioUrl(t.previewUrl) ? String(t.previewUrl).trim() : undefined;
      const artworkUrl =
        typeof t.artworkUrl === 'string' && t.artworkUrl.startsWith('https://')
          ? t.artworkUrl
          : undefined;
      const spotifyUrl =
        typeof t.spotifyUrl === 'string' && t.spotifyUrl.startsWith('https://')
          ? t.spotifyUrl
          : undefined;
      const source =
        t.source === 'spotify' ||
        t.source === 'itunes' ||
        t.source === 'deezer' ||
        t.source === 'audius' ||
        t.source === 'local'
          ? t.source
          : undefined;

      return {
        id: String(t.id),
        title: String(t.title),
        artist: String(t.artist || 'Unknown Artist'),
        album: typeof t.album === 'string' && t.album.trim() ? t.album : undefined,
        artworkUrl,
        spotifyUrl,
        license: String(t.license || 'Full track (2–3 min)'),
        attributionText: String(
          t.attributionText || `${String(t.title)} — ${String(t.artist || 'Artist')}`
        ),
        previewUrl,
        durationSeconds:
          typeof t.durationSeconds === 'number' && t.durationSeconds > 0
            ? Math.round(t.durationSeconds)
            : 150,
        previewDurationSeconds:
          typeof t.previewDurationSeconds === 'number' && t.previewDurationSeconds > 0
            ? Math.round(t.previewDurationSeconds)
            : previewUrl
            ? 150
            : undefined,
        bpm: typeof t.bpm === 'number' ? t.bpm : undefined,
        mood: typeof t.mood === 'string' ? t.mood : undefined,
        genre: typeof t.genre === 'string' ? t.genre : undefined,
        releaseYear: typeof t.releaseYear === 'string' ? t.releaseYear : undefined,
        previewAllowed: Boolean(t.previewAllowed !== false && previewUrl),
        source,
      };
    });
}

export async function fetchMusicFeed(
  category: string,
  options?: { limit?: number; country?: string; forceRefresh?: boolean }
): Promise<{
  status: MusicCatalogConfigStatus;
  provider: string;
  spotifyConfigured: boolean;
  tracks: LicensedMusicTrack[];
  error?: string;
}> {
  const status = getMusicCatalogStatus();
  const safeCategory = (category || 'popular').trim().toLowerCase();
  const limit = options?.limit ?? 18;
  const country = options?.country ?? detectEuropeanCountryCode();
  const cacheKey = `feed::${safeCategory}::${limit}::${country}`;

  if (!options?.forceRefresh) {
    const cached = clientCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        status,
        provider: cached.provider,
        spotifyConfigured: cached.spotifyConfigured,
        tracks: cached.tracks,
      };
    }
  }

  try {
    const url = new URL(MUSIC_FEED_PROXY_ENDPOINT, window.location.origin);
    url.searchParams.set('category', safeCategory);
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('country', country);

    const response = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
    });

    const payload = (await response.json().catch(() => ({}))) as {
      provider?: string;
      spotifyConfigured?: boolean;
      tracks?: Array<Record<string, unknown>>;
      error?: string;
    };

    if (!response.ok) {
      throw new Error(
        typeof payload.error === 'string' && payload.error.trim()
          ? payload.error
          : `HTTP ${response.status}`
      );
    }

    const tracks = mapTrackPayload(Array.isArray(payload.tracks) ? payload.tracks : []);
    const provider =
      typeof payload.provider === 'string' && payload.provider ? payload.provider : 'Spotify';
    const spotifyConfigured = Boolean(payload.spotifyConfigured);

    if (tracks.length > 0) {
      clientCache.set(cacheKey, {
        expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
        provider,
        spotifyConfigured,
        tracks,
      });
    }
    return { status, provider, spotifyConfigured, tracks };
  } catch (err) {
    return {
      status,
      provider: 'Spotify',
      spotifyConfigured: false,
      tracks: [],
      error: err instanceof Error ? err.message : 'Nie udało się załadować muzyki.',
    };
  }
}

export async function searchLicensedMusicCatalog(
  queryText: string,
  options?: { limit?: number; country?: string }
): Promise<{
  status: MusicCatalogConfigStatus;
  provider?: string;
  spotifyConfigured?: boolean;
  tracks: LicensedMusicTrack[];
  error?: string;
}> {
  const status = getMusicCatalogStatus();
  if (!status.isConfigured) {
    return { status, tracks: [] };
  }

  const trimmed = queryText.trim();
  if (!trimmed) {
    return fetchMusicFeed('popular', {
      limit: options?.limit ?? 18,
      country: options?.country ?? detectEuropeanCountryCode(),
    });
  }

  const limit = options?.limit ?? 20;
  const country = options?.country ?? detectEuropeanCountryCode();
  const cacheKey = `search::${trimmed.toLowerCase()}::${limit}::${country}`;
  const cached = clientCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      status,
      provider: cached.provider,
      spotifyConfigured: cached.spotifyConfigured,
      tracks: cached.tracks,
    };
  }

  try {
    let response: Response;

    if (status.mode === 'custom') {
      const url = new URL(CATALOG_ENDPOINT);
      url.searchParams.set('q', trimmed);
      response = await fetch(url.toString(), {
        headers: {
          Authorization: `Bearer ${CATALOG_KEY}`,
          Accept: 'application/json',
        },
      });
    } else {
      const url = new URL(MUSIC_SEARCH_PROXY_ENDPOINT, window.location.origin);
      url.searchParams.set('q', trimmed);
      url.searchParams.set('limit', String(limit));
      url.searchParams.set('country', country);
      response = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
      });
    }

    const payload = (await response.json().catch(() => ({}))) as {
      provider?: string;
      spotifyConfigured?: boolean;
      tracks?: Array<Record<string, unknown>>;
      error?: string;
    };

    if (!response.ok) {
      throw new Error(
        typeof payload.error === 'string' && payload.error.trim()
          ? payload.error
          : `HTTP ${response.status}`
      );
    }

    const tracks = mapTrackPayload(Array.isArray(payload.tracks) ? payload.tracks : []);
    const provider =
      typeof payload.provider === 'string' && payload.provider ? payload.provider : 'Spotify';
    const spotifyConfigured = Boolean(payload.spotifyConfigured);

    if (tracks.length > 0) {
      clientCache.set(cacheKey, {
        expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
        provider,
        spotifyConfigured,
        tracks,
      });
    }

    return { status, provider, spotifyConfigured, tracks };
  } catch (err) {
    return {
      status,
      tracks: [],
      error: err instanceof Error ? err.message : 'Wyszukiwanie muzyki nie powiodło się.',
    };
  }
}

export function buildMusicAttributionFromTrack(
  track: LicensedMusicTrack,
  options: {
    startSeconds: number;
    volume: number;
    durationSeconds?: number;
    fadeInSeconds?: number;
    fadeOutSeconds?: number;
    duckOriginalAudio?: boolean;
  }
): StudioMusicAttribution {
  const maxPlayable = Math.min(180, Math.max(120, track.durationSeconds || track.previewDurationSeconds || 150));
  const clipDur = options.durationSeconds ?? maxPlayable;
  return {
    trackId: track.id,
    title: track.title.slice(0, 120),
    artist: track.artist.slice(0, 80),
    license: track.license.slice(0, 120),
    attributionText: track.attributionText.slice(0, 200),
    previewUrl: track.previewAllowed ? track.previewUrl : undefined,
    startSeconds: Math.max(0, Math.round(options.startSeconds)),
    durationSeconds: Math.max(3, Math.min(180, Math.round(clipDur))),
    volume: Math.min(1, Math.max(0, options.volume)),
    sourceProvider: (track.source || 'spotify').slice(0, 80),
    fadeInSeconds: options.fadeInSeconds ?? 0.5,
    fadeOutSeconds: options.fadeOutSeconds ?? 1,
    duckOriginalAudio: options.duckOriginalAudio ?? true,
  };
}
