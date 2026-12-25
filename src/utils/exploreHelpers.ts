import type { TrendingTagItem, VibeItem } from '../types/vibe';
import { getItemHashtagTokens } from '../services/recommendations/recommendationEngine';

export type ExploreCategoryId =
  | 'for_you'
  | 'trending'
  | 'photo'
  | 'fashion'
  | 'tech'
  | 'gaming'
  | 'music'
  | 'sport'
  | 'travel'
  | 'art'
  | 'lifestyle';

export type ExploreMediaFilter = 'all' | 'post' | 'clip';
export type ExploreSortMode = 'for_you' | 'popular' | 'newest';
export type ExploreSourceFilter = 'all' | 'following';
export type SearchResultTab = 'all' | 'creators' | 'clips' | 'posts' | 'hashtags';

export interface ExploreCategoryDef {
  id: ExploreCategoryId;
  labelPl: string;
  labelEn: string;
  keywords: string[];
  moods?: string[];
}

export const EXPLORE_CATEGORIES: ExploreCategoryDef[] = [
  { id: 'for_you', labelPl: 'Dla Ciebie', labelEn: 'For You', keywords: [] },
  { id: 'trending', labelPl: 'Popularne', labelEn: 'Popular', keywords: [] },
  {
    id: 'photo',
    labelPl: 'Fotografia',
    labelEn: 'Photography',
    keywords: ['photo', 'foto', 'fotografia', 'photography', 'camera', 'aparat', 'portrait', 'portret', 'streetphoto', 'analog', 'zdjecie', 'zdjęcia', 'minimal'],
  },
  {
    id: 'fashion',
    labelPl: 'Moda',
    labelEn: 'Fashion',
    keywords: ['moda', 'fashion', 'style', 'styl', 'outfit', 'ootd', 'streetwear', 'lookbook', 'ubior', 'sneakers'],
  },
  {
    id: 'tech',
    labelPl: 'Technologia',
    labelEn: 'Technology',
    keywords: ['tech', 'technologia', 'ai', 'code', 'coding', 'programowanie', 'dev', 'software', 'app', 'setup', 'hardware', 'gadget', 'ios', 'android'],
  },
  {
    id: 'gaming',
    labelPl: 'Gaming',
    labelEn: 'Gaming',
    keywords: ['gaming', 'game', 'gry', 'gra', 'esport', 'playstation', 'xbox', 'nintendo', 'pcgaming', 'stream', 'fps', 'rpg'],
  },
  {
    id: 'music',
    labelPl: 'Muzyka',
    labelEn: 'Music',
    keywords: ['music', 'muzyka', 'audio', 'song', 'beat', 'koncert', 'concert', 'vinyl', 'winyl', 'playlist', 'sound', 'ambient', 'rap', 'rock', 'synth'],
    moods: ['Chill', 'Hype'],
  },
  {
    id: 'sport',
    labelPl: 'Sport',
    labelEn: 'Sport',
    keywords: ['sport', 'fitness', 'gym', 'silownia', 'siłownia', 'run', 'running', 'bieganie', 'workout', 'trening', 'football', 'pilka', 'basket', 'cycling', 'rower'],
    moods: ['Hype'],
  },
  {
    id: 'travel',
    labelPl: 'Podróże',
    labelEn: 'Travel',
    keywords: ['travel', 'podroze', 'podróże', 'trip', 'wycieczka', 'mountains', 'gory', 'góry', 'beach', 'sea', 'morze', 'city', 'miasto', 'explore', 'wakacje', 'nature', 'natura'],
  },
  {
    id: 'art',
    labelPl: 'Sztuka',
    labelEn: 'Art',
    keywords: ['art', 'sztuka', 'design', 'sketch', 'szkic', 'draw', 'drawing', 'rysunek', 'painting', 'obraz', 'illustration', 'ilustracja', 'creative', 'kreatywność', '3d'],
    moods: ['Creative'],
  },
  {
    id: 'lifestyle',
    labelPl: 'Lifestyle',
    labelEn: 'Lifestyle',
    keywords: ['lifestyle', 'daily', 'vlog', 'morning', 'coffee', 'kawa', 'home', 'dom', 'chill', 'mood', 'life', 'zycie', 'życie', 'relax', 'wellness', 'food', 'jedzenie'],
    moods: ['Chill', 'Cozy', 'Grateful'],
  },
];

export function itemMatchesCategory(
  item: VibeItem,
  categoryId: ExploreCategoryId
): boolean {
  if (categoryId === 'for_you' || categoryId === 'trending') return true;
  const def = EXPLORE_CATEGORIES.find((c) => c.id === categoryId);
  if (!def) return false;

  const tags = getItemHashtagTokens(item).map((t) => t.toLowerCase());
  const hay = `${item.title || ''} ${item.content || ''}`.toLowerCase();

  for (const kw of def.keywords) {
    if (tags.some((tag) => tag === kw || tag.includes(kw))) return true;
    if (hay.includes(kw)) return true;
  }

  if (def.moods && item.mood && def.moods.includes(item.mood)) {
    return true;
  }

  return false;
}

/** Returns only For You, Popular, and categories that have >= 1 real item. */
export function computeAvailableExploreCategories(
  items: VibeItem[]
): ExploreCategoryDef[] {
  const result: ExploreCategoryDef[] = [];
  for (const def of EXPLORE_CATEGORIES) {
    if (def.id === 'for_you' || def.id === 'trending') {
      result.push(def);
      continue;
    }
    if (items.some((item) => itemMatchesCategory(item, def.id))) {
      result.push(def);
    }
  }
  return result;
}

const SEARCH_HISTORY_PREFIX = 'vibely_explore_search_v1:';
const MAX_SEARCH_HISTORY = 10;

export function loadExploreSearchHistory(uid?: string): string[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(`${SEARCH_HISTORY_PREFIX}${uid || 'anon'}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .slice(0, MAX_SEARCH_HISTORY);
  } catch {
    return [];
  }
}

export function saveExploreSearchHistory(uid: string | undefined, list: string[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      `${SEARCH_HISTORY_PREFIX}${uid || 'anon'}`,
      JSON.stringify(list.slice(0, MAX_SEARCH_HISTORY))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function pushExploreSearchHistory(
  uid: string | undefined,
  current: string[],
  rawTerm: string
): string[] {
  const clean = rawTerm.trim().slice(0, 60);
  if (clean.length < 2) return current;
  const lower = clean.toLowerCase();
  const next = [clean, ...current.filter((item) => item.toLowerCase() !== lower)].slice(
    0,
    MAX_SEARCH_HISTORY
  );
  saveExploreSearchHistory(uid, next);
  return next;
}

export interface EnrichedTrendingTag extends TrendingTagItem {
  previewUrl?: string;
  isVideo?: boolean;
}

export function enrichTrendingTags(
  backendTags: TrendingTagItem[],
  items: VibeItem[]
): EnrichedTrendingTag[] {
  // Map real previews from loaded posts/clips matching the hashtag
  const previewByTag = new Map<string, { url: string; isVideo: boolean }>();
  for (const item of items) {
    const url = item.posterUrl || item.mediaPreviewUrl;
    if (!url) continue;
    const isVideo = item.format === 'clip' || Boolean(item.videoUrl);
    for (const rawTag of getItemHashtagTokens(item)) {
      const clean = rawTag.replace(/^#+/, '').toLowerCase();
      if (clean && !previewByTag.has(clean)) {
        previewByTag.set(clean, { url, isVideo });
      }
    }
  }

  return backendTags.map((t) => {
    const clean = t.tag.replace(/^#+/, '').toLowerCase();
    const preview = previewByTag.get(clean);
    return {
      ...t,
      tag: clean,
      previewUrl: preview?.url,
      isVideo: preview?.isVideo,
    };
  });
}

export function getEngagementScore(item: VibeItem): number {
  return (
    (item.likesCount ?? 0) * 2 +
    (item.commentsCount ?? 0) * 3 +
    (item.sharesCount ?? 0) * 3 +
    (item.savesCount ?? 0) * 2 +
    Math.min(50, Math.floor((item.viewsCount ?? 0) / 10))
  );
}
