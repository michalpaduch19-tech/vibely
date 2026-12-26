import type { Request, Response } from 'express';
import { Router } from 'express';

export type MusicSourceKind = 'spotify' | 'itunes' | 'deezer' | 'audius';

export interface MusicSearchTrackDto {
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
  mood?: string;
  genre?: string;
  releaseYear?: string;
  previewAllowed: boolean;
  source: MusicSourceKind;
}

interface SpotifyTokenCache {
  accessToken: string;
  expiresAt: number;
}

interface SpotifyArtist {
  name?: string;
}

interface SpotifyImage {
  url?: string;
  width?: number;
}

interface SpotifyTrackItem {
  id?: string;
  name?: string;
  duration_ms?: number;
  preview_url?: string | null;
  artists?: SpotifyArtist[];
  album?: {
    name?: string;
    release_date?: string;
    images?: SpotifyImage[];
  };
  external_urls?: {
    spotify?: string;
  };
}

interface SpotifySearchResponse {
  tracks?: {
    items?: SpotifyTrackItem[];
  };
}

interface ItunesTrackItem {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  previewUrl?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  trackTimeMillis?: number;
  primaryGenreName?: string;
  releaseDate?: string;
}

interface ItunesSearchResponse {
  results?: ItunesTrackItem[];
}

interface DeezerTrackItem {
  id?: number;
  title?: string;
  title_short?: string;
  duration?: number;
  preview?: string;
  artist?: { name?: string };
  album?: { title?: string; cover_medium?: string; cover?: string };
}

interface DeezerSearchResponse {
  data?: DeezerTrackItem[];
}

interface CacheEntry {
  expiresAt: number;
  provider: string;
  spotifyConfigured: boolean;
  tracks: MusicSearchTrackDto[];
}

const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_SEARCH_URL = 'https://api.spotify.com/v1/search';
const ITUNES_SEARCH_URL = 'https://itunes.apple.com/search';
const DEEZER_SEARCH_URL = 'https://api.deezer.com/search';
const AUDIUS_API_BASE = 'https://api.audius.co/v1';
const REQUEST_TIMEOUT_MS = 7000;
const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
const FEED_CACHE_TTL_MS = 20 * 60 * 1000;
const MAX_CACHE_ENTRIES = 300;

const cache = new Map<string, CacheEntry>();
const previewLookupCache = new Map<string, { expiresAt: number; url: string | null }>();
let spotifyTokenCache: SpotifyTokenCache | null = null;

const CATEGORY_QUERIES: Record<string, string[]> = {
  popular: ['the weeknd dua lipa billie eilish', 'ed sheeran coldplay stromae'],
  latest: ['2025 pop hits', 'new music 2025'],
  polish: ['sanah dawid podsiadlo mata taco hemingway', 'sobel daria zawialow'],
  trending: ['tiktok viral hits', 'sabrina carpenter bruno mars'],
  pop: ['pop hits dua lipa harry styles'],
  'hip-hop': ['hip hop rap travis scott drake'],
  electronic: ['electronic edm calvin harris david guetta'],
  chill: ['chill lofi ambient vibes'],
  dance: ['dance club house music'],
  cinematic: ['cinematic epic soundtrack hans zimmer'],
  'lo-fi': ['lofi beats study chill'],
  instrumental: ['instrumental piano acoustic beat'],
  sfx: ['sound effect whoosh impact'],
};

function getSpotifyCredentials(): { clientId: string; clientSecret: string } | null {
  const clientId = (process.env.SPOTIFY_CLIENT_ID || '').trim();
  const clientSecret = (process.env.SPOTIFY_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

const EUROPE_LANG_TO_MARKET: Record<string, string> = {
  pl: 'PL', de: 'DE', fr: 'FR', es: 'ES', it: 'IT', pt: 'PT', nl: 'NL',
  en: 'GB', sv: 'SE', no: 'NO', nb: 'NO', nn: 'NO', da: 'DK', fi: 'FI',
  is: 'IS', fo: 'FO', ga: 'IE', cs: 'CZ', sk: 'SK', hu: 'HU', ro: 'RO',
  bg: 'BG', hr: 'HR', sl: 'SI', sr: 'RS', bs: 'BA', mk: 'MK', sq: 'AL',
  el: 'GR', mt: 'MT', et: 'EE', lv: 'LV', lt: 'LT', uk: 'UA', tr: 'TR',
  ca: 'ES', ka: 'GE',
};

function getDefaultMarket(): string {
  const raw = (process.env.SPOTIFY_MARKET || '').trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(raw)) return raw;
  return 'GB';
}

function parseAcceptLanguageMarket(header: unknown): string | null {
  if (typeof header !== 'string' || !header.trim()) return null;
  const parts = header.split(',');
  for (const part of parts) {
    const tag = part.split(';')[0]?.trim();
    if (!tag) continue;
    const subtags = tag.replace('_', '-').split('-');
    if (subtags.length >= 2) {
      const region = subtags[subtags.length - 1].toUpperCase();
      if (/^[A-Z]{2}$/.test(region)) return region;
    }
    const base = subtags[0].toLowerCase();
    if (EUROPE_LANG_TO_MARKET[base]) return EUROPE_LANG_TO_MARKET[base];
  }
  return null;
}

function resolveRequestMarket(req: Request): string {
  if (typeof req.query.country === 'string' && /^[A-Za-z]{2}$/.test(req.query.country.trim())) {
    return req.query.country.trim().toUpperCase();
  }
  return parseAcceptLanguageMarket(req.headers['accept-language']) || getDefaultMarket();
}

function getCached(key: string): CacheEntry | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry;
}

function setCached(
  key: string,
  provider: string,
  spotifyConfigured: boolean,
  tracks: MusicSearchTrackDto[],
  ttlMs: number
): void {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, {
    expiresAt: Date.now() + ttlMs,
    provider,
    spotifyConfigured,
    tracks,
  });
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init?: RequestInit
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init?.headers ?? {}),
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      const err = new Error(`Upstream HTTP ${response.status}`) as Error & { status?: number };
      err.status = response.status;
      throw err;
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function getSpotifyAccessToken(): Promise<string | null> {
  const creds = getSpotifyCredentials();
  if (!creds) return null;

  if (spotifyTokenCache && spotifyTokenCache.expiresAt > Date.now() + 30_000) {
    return spotifyTokenCache.accessToken;
  }

  const basicAuth = Buffer.from(`${creds.clientId}:${creds.clientSecret}`, 'utf8').toString('base64');
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) return null;
    spotifyTokenCache = {
      accessToken: data.access_token,
      expiresAt: Date.now() + Math.max(60, data.expires_in ?? 3600) * 1000,
    };
    return spotifyTokenCache.accessToken;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

function upgradeItunesArtwork(url?: string): string | undefined {
  if (typeof url !== 'string' || !url.startsWith('https://')) return undefined;
  return url.replace(/\/100x100bb\.(jpg|png|webp)$/i, '/200x200bb.$1');
}

function mapItunesItem(item: ItunesTrackItem): MusicSearchTrackDto | null {
  const trackId = item.trackId;
  const title = (item.trackName || '').trim().slice(0, 120);
  const artist = (item.artistName || 'Unknown Artist').trim().slice(0, 80);
  const previewUrl =
    typeof item.previewUrl === 'string' && item.previewUrl.startsWith('https://')
      ? item.previewUrl
      : undefined;
  if (!trackId || !title) return null;

  const album = (item.collectionName || '').trim().slice(0, 80) || undefined;
  const genre = (item.primaryGenreName || '').trim().slice(0, 40) || undefined;
  const rawYear = typeof item.releaseDate === 'string' ? item.releaseDate.slice(0, 4) : '';
  const releaseYear = /^\d{4}$/.test(rawYear) ? rawYear : undefined;
  const durationSeconds =
    typeof item.trackTimeMillis === 'number' && Number.isFinite(item.trackTimeMillis) && item.trackTimeMillis > 0
      ? Math.max(1, Math.min(3600, Math.round(item.trackTimeMillis / 1000)))
      : 30;
  const artworkUrl = upgradeItunesArtwork(item.artworkUrl100 || item.artworkUrl60);

  return {
    id: `it-${trackId}`,
    title,
    artist,
    ...(album ? { album } : {}),
    ...(artworkUrl ? { artworkUrl } : {}),
    license: 'Preview (30s)',
    attributionText: `${title} — ${artist}`,
    ...(previewUrl ? { previewUrl } : {}),
    durationSeconds,
    ...(previewUrl ? { previewDurationSeconds: 30 } : {}),
    ...(genre ? { mood: genre, genre } : {}),
    ...(releaseYear ? { releaseYear } : {}),
    previewAllowed: Boolean(previewUrl),
    source: 'itunes',
  };
}

function mapDeezerItem(item: DeezerTrackItem): MusicSearchTrackDto | null {
  const id = item.id;
  const title = (item.title_short || item.title || '').trim().slice(0, 120);
  const artist = (item.artist?.name || 'Unknown Artist').trim().slice(0, 80);
  const previewUrl =
    typeof item.preview === 'string' && item.preview.startsWith('https://')
      ? item.preview
      : undefined;
  if (!id || !title) return null;

  const album = (item.album?.title || '').trim().slice(0, 80) || undefined;
  const artworkUrl =
    typeof item.album?.cover_medium === 'string' && item.album.cover_medium.startsWith('https://')
      ? item.album.cover_medium
      : typeof item.album?.cover === 'string' && item.album.cover.startsWith('https://')
      ? item.album.cover
      : undefined;
  const durationSeconds =
    typeof item.duration === 'number' && Number.isFinite(item.duration) && item.duration > 0
      ? Math.max(1, Math.min(3600, Math.round(item.duration)))
      : 30;

  return {
    id: `dz-${id}`,
    title,
    artist,
    ...(album ? { album } : {}),
    ...(artworkUrl ? { artworkUrl } : {}),
    license: 'Preview (30s)',
    attributionText: `${title} — ${artist}`,
    ...(previewUrl ? { previewUrl } : {}),
    durationSeconds,
    ...(previewUrl ? { previewDurationSeconds: 30 } : {}),
    previewAllowed: Boolean(previewUrl),
    source: 'deezer',
  };
}

async function resolvePlayablePreviewForSpotify(
  title: string,
  artist: string,
  market: string
): Promise<string | undefined> {
  const key = `${title.toLowerCase()}::${artist.toLowerCase()}::${market}`;
  const cached = previewLookupCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url ?? undefined;
  }

  try {
    const q = `${title} ${artist}`.trim();
    const url = new URL(ITUNES_SEARCH_URL);
    url.searchParams.set('term', q);
    url.searchParams.set('media', 'music');
    url.searchParams.set('entity', 'song');
    url.searchParams.set('limit', '3');
    url.searchParams.set('country', market);
    const payload = await fetchJsonWithTimeout<ItunesSearchResponse>(url.toString());
    const found = (payload.results ?? []).find(
      (item) => typeof item.previewUrl === 'string' && item.previewUrl.startsWith('https://')
    );
    const resolved = found?.previewUrl ?? null;
    if (previewLookupCache.size > 500) {
      const oldest = previewLookupCache.keys().next().value;
      if (oldest) previewLookupCache.delete(oldest);
    }
    previewLookupCache.set(key, { expiresAt: Date.now() + 60 * 60 * 1000, url: resolved });
    return resolved ?? undefined;
  } catch {
    return undefined;
  }
}

async function fetchSpotify(
  query: string,
  limit: number,
  market: string
): Promise<MusicSearchTrackDto[]> {
  const token = await getSpotifyAccessToken();
  if (!token) return [];

  const url = new URL(SPOTIFY_SEARCH_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('type', 'track');
  url.searchParams.set('market', market);
  url.searchParams.set('limit', String(Math.min(25, Math.max(1, limit))));

  const payload = await fetchJsonWithTimeout<SpotifySearchResponse>(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });

  const items = Array.isArray(payload.tracks?.items) ? payload.tracks!.items! : [];
  const mapped: MusicSearchTrackDto[] = [];

  for (const item of items) {
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    const title = (item.name || '').trim().slice(0, 120);
    if (!id || !title) continue;

    const artist = (item.artists ?? [])
      .map((a) => (a.name || '').trim())
      .filter(Boolean)
      .join(', ')
      .slice(0, 80) || 'Unknown Artist';

    const album = (item.album?.name || '').trim().slice(0, 80) || undefined;
    const rawYear = typeof item.album?.release_date === 'string' ? item.album.release_date.slice(0, 4) : '';
    const releaseYear = /^\d{4}$/.test(rawYear) ? rawYear : undefined;
    const images = Array.isArray(item.album?.images) ? item.album!.images! : [];
    const artwork =
      images.find((img) => img.url && (img.width ?? 0) >= 200 && (img.width ?? 0) <= 400)?.url ||
      images[0]?.url;
    const artworkUrl =
      typeof artwork === 'string' && artwork.startsWith('https://') ? artwork : undefined;

    const spotifyUrl =
      typeof item.external_urls?.spotify === 'string' &&
      item.external_urls.spotify.startsWith('https://')
        ? item.external_urls.spotify
        : undefined;

    const durationSeconds =
      typeof item.duration_ms === 'number' && Number.isFinite(item.duration_ms) && item.duration_ms > 0
        ? Math.max(1, Math.min(3600, Math.round(item.duration_ms / 1000)))
        : 30;

    const directPreview =
      typeof item.preview_url === 'string' && item.preview_url.startsWith('https://')
        ? item.preview_url
        : undefined;

    mapped.push({
      id: `sp-${id}`,
      title,
      artist,
      ...(album ? { album } : {}),
      ...(artworkUrl ? { artworkUrl } : {}),
      ...(spotifyUrl ? { spotifyUrl } : {}),
      license: 'Spotify · Preview (30s)',
      attributionText: `${title} — ${artist}`,
      ...(directPreview ? { previewUrl: directPreview, previewDurationSeconds: 30 } : {}),
      durationSeconds,
      ...(releaseYear ? { releaseYear } : {}),
      previewAllowed: Boolean(directPreview),
      source: 'spotify',
    });
  }

  // Enrich Spotify tracks missing preview_url with matching playable 30s audio streams (in parallel, bounded)
  await Promise.all(
    mapped.map(async (track) => {
      if (track.previewUrl) return;
      const preview = await resolvePlayablePreviewForSpotify(track.title, track.artist, market);
      if (preview) {
        track.previewUrl = preview;
        track.previewAllowed = true;
        track.previewDurationSeconds = 30;
      }
    })
  );

  return mapped;
}

async function fetchItunes(query: string, limit: number, country: string): Promise<MusicSearchTrackDto[]> {
  const url = new URL(ITUNES_SEARCH_URL);
  url.searchParams.set('term', query);
  url.searchParams.set('media', 'music');
  url.searchParams.set('entity', 'song');
  url.searchParams.set('limit', String(Math.min(50, Math.max(limit * 2, 16))));
  url.searchParams.set('country', country);

  const payload = await fetchJsonWithTimeout<ItunesSearchResponse>(url.toString());
  const mapped = (Array.isArray(payload.results) ? payload.results : [])
    .map(mapItunesItem)
    .filter((t): t is MusicSearchTrackDto => t !== null);

  const seen = new Set<string>();
  const deduped: MusicSearchTrackDto[] = [];
  for (const track of [...mapped.filter((t) => t.previewAllowed), ...mapped.filter((t) => !t.previewAllowed)]) {
    const key = `${track.title.toLowerCase()}::${track.artist.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(track);
    if (deduped.length >= limit) break;
  }
  return deduped;
}

async function fetchDeezer(query: string, limit: number): Promise<MusicSearchTrackDto[]> {
  const url = new URL(DEEZER_SEARCH_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('limit', String(Math.min(30, limit)));

  const payload = await fetchJsonWithTimeout<DeezerSearchResponse>(url.toString());
  const mapped = (Array.isArray(payload.data) ? payload.data : [])
    .map(mapDeezerItem)
    .filter((t): t is MusicSearchTrackDto => t !== null);

  return [...mapped.filter((t) => t.previewAllowed), ...mapped.filter((t) => !t.previewAllowed)].slice(0, limit);
}

interface AudiusTrackItem {
  id?: string;
  title?: string;
  duration?: number;
  genre?: string;
  mood?: string;
  release_date?: string;
  artwork?: { '150x150'?: string; '480x480'?: string; '1000x1000'?: string };
  user?: { name?: string; handle?: string };
  permalink?: string;
}

interface AudiusSearchResponse {
  data?: AudiusTrackItem[];
}

async function fetchAudius(query: string, limit: number): Promise<MusicSearchTrackDto[]> {
  const url = new URL(
    query && query !== 'popular'
      ? `${AUDIUS_API_BASE}/tracks/search`
      : `${AUDIUS_API_BASE}/tracks/trending`
  );
  if (query && query !== 'popular') {
    url.searchParams.set('query', query);
  }
  url.searchParams.set('app_name', 'VibelyStudio');

  const payload = await fetchJsonWithTimeout<AudiusSearchResponse>(url.toString());
  const items = Array.isArray(payload.data) ? payload.data : [];
  const mapped: MusicSearchTrackDto[] = [];

  for (const item of items) {
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    const title = (item.title || '').trim().slice(0, 120);
    const dur =
      typeof item.duration === 'number' && Number.isFinite(item.duration)
        ? Math.round(item.duration)
        : 0;
    if (!id || !title || dur < 90 || dur > 240) continue;

    const artist = (item.user?.name || item.user?.handle || 'Audius Artist').trim().slice(0, 80);
    const artwork = item.artwork?.['480x480'] || item.artwork?.['150x150'];
    const artworkUrl =
      typeof artwork === 'string' && artwork.startsWith('https://') ? artwork : undefined;
    const rawYear = typeof item.release_date === 'string' ? item.release_date.slice(0, 4) : '';
    const releaseYear = /^\d{4}$/.test(rawYear) ? rawYear : undefined;
    const streamUrl = `${AUDIUS_API_BASE}/tracks/${encodeURIComponent(id)}/stream?app_name=VibelyStudio`;

    mapped.push({
      id: `au-${id}`,
      title,
      artist,
      ...(artworkUrl ? { artworkUrl } : {}),
      license: 'Audius · Full track',
      attributionText: `${title} — ${artist}`,
      previewUrl: streamUrl,
      durationSeconds: Math.min(240, Math.max(90, dur)),
      previewDurationSeconds: Math.min(180, Math.max(90, dur)),
      ...(item.mood ? { mood: String(item.mood).slice(0, 40) } : {}),
      ...(item.genre ? { genre: String(item.genre).slice(0, 40) } : {}),
      ...(releaseYear ? { releaseYear } : {}),
      previewAllowed: true,
      source: 'audius',
    });
    if (mapped.length >= limit) break;
  }

  return mapped;
}

async function searchPlayableMusic(
  query: string,
  limit: number,
  country: string
): Promise<{ provider: string; spotifyConfigured: boolean; tracks: MusicSearchTrackDto[] }> {
  const spotifyConfigured = Boolean(getSpotifyCredentials());

  // 1) Try Audius full-length 2-3 minute tracks first (no API key required)
  try {
    const audiusTracks = await fetchAudius(query, limit);
    if (audiusTracks.length > 0) {
      return { provider: 'Audius (2–3 min)', spotifyConfigured, tracks: audiusTracks };
    }
  } catch {
    // Fall through cleanly to Spotify / iTunes / Deezer
  }

  // 2) Spotify Web API (when configured)
  if (spotifyConfigured) {
    try {
      const spotifyTracks = await fetchSpotify(query, limit, country);
      if (spotifyTracks.length > 0) {
        return { provider: 'Spotify', spotifyConfigured: true, tracks: spotifyTracks };
      }
    } catch {
      // Fall through cleanly to playable catalog fallback
    }
  }

  // 3) Playable preview catalog fallback (iTunes -> Deezer) — looped up to 2–3 min in Studio
  try {
    const itunesTracks = await fetchItunes(query, limit, country);
    if (itunesTracks.some((t) => t.previewAllowed)) {
      return { provider: 'iTunes (loop 2–3 min)', spotifyConfigured, tracks: itunesTracks };
    }
    if (itunesTracks.length > 0) {
      return { provider: 'iTunes', spotifyConfigured, tracks: itunesTracks };
    }
  } catch {
    // Fall through to Deezer
  }

  const dzTracks = await fetchDeezer(query, limit);
  return { provider: 'Deezer (loop 2–3 min)', spotifyConfigured, tracks: dzTracks };
}

export function createMusicRouter(): Router {
  const router = Router();

  // GET /api/music/status - Safe provider status check (no secrets exposed)
  router.get('/status', (_req: Request, res: Response) => {
    const spotifyConfigured = Boolean(getSpotifyCredentials());
    res.json({
      provider: spotifyConfigured ? 'Spotify' : 'Spotify (oczekuje na klucze — działa katalog zapasowy)',
      spotifyConfigured,
      market: getDefaultMarket(),
      missingEnvVars: spotifyConfigured ? [] : ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET'],
    });
  });

  // GET /api/music/feed?category=popular&limit=20&country=PL
  router.get('/feed', async (req: Request, res: Response) => {
    const rawCat = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : 'popular';
    const category = CATEGORY_QUERIES[rawCat] ? rawCat : 'popular';
    const parsedLimit = Number(req.query.limit);
    const limit = Number.isFinite(parsedLimit) ? Math.min(30, Math.max(4, Math.round(parsedLimit))) : 18;
    const country = resolveRequestMarket(req);

    const cacheKey = `feed::${category}::${limit}::${country}`;
    const cached = getCached(cacheKey);
    if (cached) {
      res.json({
        provider: cached.provider,
        spotifyConfigured: cached.spotifyConfigured,
        category,
        tracks: cached.tracks,
        cached: true,
      });
      return;
    }

    try {
      const queries = CATEGORY_QUERIES[category];
      const perQuery = Math.max(6, Math.ceil(limit / queries.length) + 4);
      const settled = await Promise.all(
        queries.map((q) => searchPlayableMusic(q, perQuery, country).catch(() => null))
      );

      const merged: MusicSearchTrackDto[] = [];
      const seen = new Set<string>();
      const spotifyConfigured = Boolean(getSpotifyCredentials());
      let provider = spotifyConfigured ? 'Spotify' : 'iTunes';

      for (const batch of settled) {
        if (!batch) continue;
        if (batch.tracks.length > 0) provider = batch.provider;
        for (const tr of batch.tracks) {
          const key = `${tr.title.toLowerCase()}::${tr.artist.toLowerCase()}`;
          if (seen.has(key)) continue;
          seen.add(key);
          merged.push(tr);
        }
      }

      const finalTracks = merged
        .sort((a, b) => Number(b.previewAllowed) - Number(a.previewAllowed))
        .slice(0, limit);

      if (finalTracks.length > 0) {
        setCached(cacheKey, provider, spotifyConfigured, finalTracks, FEED_CACHE_TTL_MS);
      }

      res.json({
        provider,
        spotifyConfigured,
        category,
        tracks: finalTracks,
      });
    } catch (err) {
      res.status(502).json({
        provider: 'Spotify',
        spotifyConfigured: Boolean(getSpotifyCredentials()),
        category,
        tracks: [],
        error: err instanceof Error ? err.message : 'Nie udało się załadować muzyki.',
      });
    }
  });

  // GET /api/music/search?q=...&limit=20&country=PL
  router.get('/search', async (req: Request, res: Response) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const query = rawQuery.slice(0, 120);
    const parsedLimit = Number(req.query.limit);
    const limit = Number.isFinite(parsedLimit) ? Math.min(30, Math.max(1, Math.round(parsedLimit))) : 20;
    const country = resolveRequestMarket(req);

    if (!query) {
      const result = await searchPlayableMusic('top hits pop', limit, country).catch(() => ({
        provider: 'Spotify',
        spotifyConfigured: Boolean(getSpotifyCredentials()),
        tracks: [] as MusicSearchTrackDto[],
      }));
      res.json(result);
      return;
    }

    const cacheKey = `search::${query.toLowerCase()}::${limit}::${country}`;
    const cached = getCached(cacheKey);
    if (cached) {
      res.json({
        provider: cached.provider,
        spotifyConfigured: cached.spotifyConfigured,
        tracks: cached.tracks,
        cached: true,
      });
      return;
    }

    try {
      const result = await searchPlayableMusic(query, limit, country);
      if (result.tracks.length > 0) {
        setCached(cacheKey, result.provider, result.spotifyConfigured, result.tracks, SEARCH_CACHE_TTL_MS);
      }
      res.json(result);
    } catch (err) {
      res.status(502).json({
        provider: 'Spotify',
        spotifyConfigured: Boolean(getSpotifyCredentials()),
        tracks: [],
        error: err instanceof Error ? err.message : 'Wyszukiwanie muzyki nie powiodło się.',
      });
    }
  });

  return router;
}
