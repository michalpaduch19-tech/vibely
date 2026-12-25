import { VibeItem, VibeMoment } from '../../types/vibe';
import { getItemHashtagTokens, normalizeTopicToken } from './recommendationEngine';

export interface WatchHistoryProfile {
  watchedClipIds: string[];
  watchedMomentIds: string[];
  moodCounts: Record<string, number>;
  tagCounts: Record<string, number>;
  creatorCounts: Record<string, number>;
  searchCounts: Record<string, number>;
  updatedAt: number;
}

const WATCH_PROFILE_PREFIX = 'vibely_watch_profile_v1_';
const LEGACY_WATCHED_CLIPS_PREFIX = 'vibely_watched_clips_v1_';
const MAX_WATCHED_CLIP_IDS = 1000;
const MAX_WATCHED_MOMENT_IDS = 500;
const MAX_MAP_KEYS = 120;

function emptyWatchProfile(): WatchHistoryProfile {
  return {
    watchedClipIds: [],
    watchedMomentIds: [],
    moodCounts: {},
    tagCounts: {},
    creatorCounts: {},
    searchCounts: {},
    updatedAt: 0,
  };
}

function sanitizeCountMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const entries = Object.entries(raw as Record<string, unknown>)
    .filter(
      ([key, val]) =>
        typeof key === 'string' &&
        key.length > 0 &&
        typeof val === 'number' &&
        Number.isFinite(val) &&
        val > 0
    )
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, MAX_MAP_KEYS);

  const out: Record<string, number> = {};
  for (const [k, v] of entries) {
    out[k] = Number(v);
  }
  return out;
}

function bumpCount(map: Record<string, number>, key: string | undefined, weight: number) {
  if (!key) return;
  const current = map[key] ?? 0;
  map[key] = Math.min(50, Number((current + weight).toFixed(2)));
}

function pruneCountMap(map: Record<string, number>): Record<string, number> {
  return sanitizeCountMap(map);
}

export function getWatchProfile(uid?: string): WatchHistoryProfile {
  if (!uid || typeof window === 'undefined') return emptyWatchProfile();
  try {
    const raw = window.localStorage.getItem(`${WATCH_PROFILE_PREFIX}${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WatchHistoryProfile>;
      return {
        watchedClipIds: Array.isArray(parsed.watchedClipIds)
          ? parsed.watchedClipIds.filter((id) => typeof id === 'string').slice(-MAX_WATCHED_CLIP_IDS)
          : [],
        watchedMomentIds: Array.isArray(parsed.watchedMomentIds)
          ? parsed.watchedMomentIds
              .filter((id) => typeof id === 'string')
              .slice(-MAX_WATCHED_MOMENT_IDS)
          : [],
        moodCounts: sanitizeCountMap(parsed.moodCounts),
        tagCounts: sanitizeCountMap(parsed.tagCounts),
        creatorCounts: sanitizeCountMap(parsed.creatorCounts),
        searchCounts: sanitizeCountMap(parsed.searchCounts),
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
      };
    }

    // Migrate legacy watched clip IDs if present
    const legacyRaw = window.localStorage.getItem(`${LEGACY_WATCHED_CLIPS_PREFIX}${uid}`);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw);
      if (Array.isArray(legacyParsed)) {
        return {
          ...emptyWatchProfile(),
          watchedClipIds: legacyParsed
            .filter((id) => typeof id === 'string')
            .slice(-MAX_WATCHED_CLIP_IDS),
        };
      }
    }
  } catch {
    // Ignore malformed storage entries
  }
  return emptyWatchProfile();
}

function saveWatchProfile(uid: string, profile: WatchHistoryProfile): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: WatchHistoryProfile = {
      watchedClipIds: profile.watchedClipIds.slice(-MAX_WATCHED_CLIP_IDS),
      watchedMomentIds: profile.watchedMomentIds.slice(-MAX_WATCHED_MOMENT_IDS),
      moodCounts: pruneCountMap(profile.moodCounts),
      tagCounts: pruneCountMap(profile.tagCounts),
      creatorCounts: pruneCountMap(profile.creatorCounts),
      searchCounts: pruneCountMap(profile.searchCounts),
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(`${WATCH_PROFILE_PREFIX}${uid}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordClipWatch(
  uid: string | undefined,
  clip: Pick<VibeItem, 'id' | 'mood' | 'hashtags' | 'title' | 'content' | 'authorId'>,
  weight = 1
): WatchHistoryProfile {
  const current = getWatchProfile(uid);
  if (!uid || !clip.id) return current;

  const alreadyWatched = current.watchedClipIds.includes(clip.id);
  const nextClipIds = alreadyWatched
    ? current.watchedClipIds
    : [...current.watchedClipIds, clip.id].slice(-MAX_WATCHED_CLIP_IDS);

  const nextMoods = { ...current.moodCounts };
  const nextTags = { ...current.tagCounts };
  const nextCreators = { ...current.creatorCounts };

  // Add affinity weight on first watch or stronger explicit boost (e.g. >0.5 completion / re-watch)
  if (!alreadyWatched || weight > 1) {
    const effectiveWeight = alreadyWatched ? Math.max(0.5, weight - 1) : weight;
    bumpCount(nextMoods, clip.mood, effectiveWeight);
    if (clip.authorId && clip.authorId !== uid) {
      bumpCount(nextCreators, clip.authorId, effectiveWeight);
    }
    const tokens = getItemHashtagTokens(clip as VibeItem);
    for (const tag of tokens.slice(0, 6)) {
      bumpCount(nextTags, tag, effectiveWeight);
    }
  }

  const next: WatchHistoryProfile = {
    watchedClipIds: nextClipIds,
    watchedMomentIds: current.watchedMomentIds,
    moodCounts: pruneCountMap(nextMoods),
    tagCounts: pruneCountMap(nextTags),
    creatorCounts: pruneCountMap(nextCreators),
    searchCounts: current.searchCounts,
    updatedAt: Date.now(),
  };

  saveWatchProfile(uid, next);
  return next;
}

export function recordMomentWatch(
  uid: string | undefined,
  moment: Pick<VibeMoment, 'id' | 'mood' | 'text' | 'authorId'>
): WatchHistoryProfile {
  const current = getWatchProfile(uid);
  if (!uid || !moment.id || moment.authorId === uid) return current;

  const alreadyWatched = current.watchedMomentIds.includes(moment.id);
  const nextMomentIds = alreadyWatched
    ? current.watchedMomentIds
    : [...current.watchedMomentIds, moment.id].slice(-MAX_WATCHED_MOMENT_IDS);

  const nextMoods = { ...current.moodCounts };
  const nextTags = { ...current.tagCounts };
  const nextCreators = { ...current.creatorCounts };

  if (!alreadyWatched) {
    bumpCount(nextMoods, moment.mood, 0.85);
    bumpCount(nextCreators, moment.authorId, 0.9);
    const inlineTags = moment.text?.match(/#[\p{L}\p{N}_]{1,32}/gu) ?? [];
    for (const rawTag of inlineTags.slice(0, 5)) {
      const clean = normalizeTopicToken(rawTag);
      if (clean) bumpCount(nextTags, clean, 0.75);
    }
  }

  const next: WatchHistoryProfile = {
    watchedClipIds: current.watchedClipIds,
    watchedMomentIds: nextMomentIds,
    moodCounts: pruneCountMap(nextMoods),
    tagCounts: pruneCountMap(nextTags),
    creatorCounts: pruneCountMap(nextCreators),
    searchCounts: current.searchCounts,
    updatedAt: Date.now(),
  };

  saveWatchProfile(uid, next);
  return next;
}

export function recordSearchInterest(
  uid: string | undefined,
  rawQuery: string,
  weight = 1.2
): WatchHistoryProfile {
  const current = getWatchProfile(uid);
  if (!uid) return current;
  const trimmed = rawQuery.trim();
  if (trimmed.length < 2) return current;

  const nextSearches = { ...current.searchCounts };
  const nextTags = { ...current.tagCounts };
  const wholeToken = normalizeTopicToken(trimmed);
  if (wholeToken.length >= 2) {
    bumpCount(nextSearches, wholeToken, weight);
  }
  const parts = trimmed
    .toLowerCase()
    .split(/[\s,]+/)
    .map((p) => p.replace(/^[#@]+/, '').trim())
    .filter((p) => p.length >= 2)
    .slice(0, 5);
  for (const part of parts) {
    if (part !== wholeToken) {
      bumpCount(nextSearches, part, weight * 0.75);
    }
    if (trimmed.includes('#')) {
      bumpCount(nextTags, part, weight * 0.65);
    }
  }

  const next: WatchHistoryProfile = {
    watchedClipIds: current.watchedClipIds,
    watchedMomentIds: current.watchedMomentIds,
    moodCounts: current.moodCounts,
    tagCounts: pruneCountMap(nextTags),
    creatorCounts: current.creatorCounts,
    searchCounts: pruneCountMap(nextSearches),
    updatedAt: Date.now(),
  };

  saveWatchProfile(uid, next);
  return next;
}

export function clearWatchProfile(uid?: string): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${WATCH_PROFILE_PREFIX}${uid}`);
    window.localStorage.removeItem(`${LEGACY_WATCHED_CLIPS_PREFIX}${uid}`);
  } catch {
    // Ignore storage errors
  }
}
