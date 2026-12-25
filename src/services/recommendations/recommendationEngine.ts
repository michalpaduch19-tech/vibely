import {
  DEFAULT_RECOMMENDATION_PREFERENCES,
  RecommendationFeedMode,
  RecommendationPreferences,
  RecommendationReason,
  UserProfile,
  VibeItem,
  VibeMood,
} from '../../types/vibe';
import { analyzeContentSafety } from '../safety/contentSafety';

export interface CuratedTopicMeta {
  key:
    | 'photography'
    | 'sound'
    | 'design'
    | 'nightThoughts'
    | 'rituals'
    | 'nature'
    | 'tech'
    | 'wellness';
  suggestedMoods: VibeMood[];
  keywords: string[];
  primaryTag: string;
}

export const RECOMMENDATION_TOPICS: CuratedTopicMeta[] = [
  {
    key: 'photography',
    suggestedMoods: ['Dreamy', 'Creative'],
    primaryTag: 'photography',
    keywords: [
      'photography',
      'photo',
      'fotografia',
      'foto',
      'zdjecie',
      'zdjęcie',
      'analog',
      'streetphoto',
      'portrait',
      'goldenhour',
      'kadr',
      'obiektyw',
    ],
  },
  {
    key: 'sound',
    suggestedMoods: ['Chill', 'Dreamy'],
    primaryTag: 'sound',
    keywords: [
      'sound',
      'music',
      'muzyka',
      'lofi',
      'ambient',
      'vinyl',
      'synth',
      'playlist',
      'dzwiek',
      'dźwięk',
      'audio',
    ],
  },
  {
    key: 'design',
    suggestedMoods: ['Creative', 'Chill'],
    primaryTag: 'design',
    keywords: [
      'design',
      'art',
      'sztuka',
      'sketch',
      'szkic',
      'illustration',
      'ilustracja',
      'grafika',
      'typography',
      'minimalism',
      'kreatywnosc',
    ],
  },
  {
    key: 'nightThoughts',
    suggestedMoods: ['Dreamy', 'Cozy'],
    primaryTag: 'nightthoughts',
    keywords: [
      'nightthoughts',
      'night',
      'noc',
      'nocne',
      'thoughts',
      'mysli',
      'myśli',
      'journal',
      'dziennik',
      'refleksja',
      'midnight',
    ],
  },
  {
    key: 'rituals',
    suggestedMoods: ['Cozy', 'Happy'],
    primaryTag: 'cozy',
    keywords: [
      'rituals',
      'cozy',
      'coffee',
      'kawa',
      'tea',
      'herbata',
      'morning',
      'poranek',
      'reading',
      'ksiazki',
      'książki',
      'rytual',
    ],
  },
  {
    key: 'nature',
    suggestedMoods: ['Chill', 'Happy'],
    primaryTag: 'nature',
    keywords: [
      'nature',
      'natura',
      'walk',
      'spacer',
      'forest',
      'las',
      'sky',
      'niebo',
      'sunset',
      'plants',
      'rosliny',
      'rośliny',
    ],
  },
  {
    key: 'tech',
    suggestedMoods: ['Creative', 'Random'],
    primaryTag: 'tech',
    keywords: [
      'tech',
      'code',
      'coding',
      'programowanie',
      'indie',
      'workspace',
      'desk',
      'setup',
      'craft',
    ],
  },
  {
    key: 'wellness',
    suggestedMoods: ['Chill', 'Cozy'],
    primaryTag: 'calm',
    keywords: [
      'wellness',
      'calm',
      'spokoj',
      'spokój',
      'mindful',
      'offline',
      'balance',
      'oddech',
      'rownowaga',
      'slow',
    ],
  },
];

export const CURATED_TOPIC_KEYS = new Set<string>(
  RECOMMENDATION_TOPICS.map((topic) => topic.key)
);

export function normalizeTopicToken(raw: string): string {
  return raw
    .trim()
    .replace(/^[#@]+/, '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .slice(0, 40);
}

export function isCuratedTopicKey(token: string): token is CuratedTopicMeta['key'] {
  return CURATED_TOPIC_KEYS.has(token);
}

function normalizeSearchableText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '');
}

function getTopicKeywordsForToken(token: string): string[] {
  const curated = RECOMMENDATION_TOPICS.find(
    (topic) => topic.key.toLowerCase() === token.toLowerCase()
  );
  if (curated) return curated.keywords;
  const clean = normalizeTopicToken(token);
  return clean ? [clean] : [];
}

function extractInlineHashtags(text: string): string[] {
  const matches = text.match(/#[\p{L}\p{N}_]{1,32}/gu) ?? [];
  return matches.map((tag) => normalizeTopicToken(tag)).filter(Boolean);
}

export function getItemHashtagTokens(item: VibeItem): string[] {
  const combined = new Set<string>();
  (item.hashtags ?? []).forEach((tag) => {
    const clean = normalizeTopicToken(tag);
    if (clean) combined.add(clean);
  });
  extractInlineHashtags(`${item.title} ${item.content}`).forEach((tag) => {
    combined.add(tag);
  });
  return Array.from(combined);
}

export function getPrimaryTopicTokenForItem(item: VibeItem): string | null {
  const tags = getItemHashtagTokens(item);
  if (tags.length > 0) return tags[0];

  const text = normalizeSearchableText(`${item.title} ${item.content}`);
  for (const topic of RECOMMENDATION_TOPICS) {
    if (topic.keywords.some((kw) => text.includes(kw))) {
      return topic.key;
    }
  }
  return null;
}

function itemMatchesTopicToken(item: VibeItem, token: string): boolean {
  const clean = normalizeTopicToken(token);
  if (!clean) return false;

  const hashtags = getItemHashtagTokens(item);
  const keywords = getTopicKeywordsForToken(token);
  const text = normalizeSearchableText(`${item.title} ${item.content}`);

  for (const kw of keywords) {
    if (hashtags.some((tag) => tag === kw || tag.includes(kw))) {
      return true;
    }
    if (text.includes(kw)) {
      return true;
    }
  }

  return false;
}

export interface SpamEvaluation {
  isSpam: boolean;
  reason?: string;
}

export function evaluateItemSpamRisk(
  item: VibeItem,
  options?: {
    seenSnippets?: Map<string, number>;
    authorCounts?: Map<string, number>;
    currentUserId?: string;
  }
): SpamEvaluation {
  if (options?.currentUserId && item.authorId === options.currentUserId) {
    return { isSpam: false };
  }

  const safety = analyzeContentSafety({
    title: item.title,
    text: item.content,
  });

  if (
    safety.flags.includes('spam') ||
    safety.flags.includes('scam_phishing') ||
    safety.riskLevel === 'blocked'
  ) {
    return { isSpam: true, reason: safety.sensitiveReason || 'spam_pattern' };
  }

  const hashtags = getItemHashtagTokens(item);
  if (hashtags.length > 8) {
    return { isSpam: true, reason: 'excessive_hashtags' };
  }

  const body = `${item.title} ${item.content}`.trim();
  if (/[!?]{5,}/.test(body)) {
    return { isSpam: true, reason: 'punctuation_flood' };
  }

  const letters = body.replace(/[^a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, '');
  if (letters.length >= 28) {
    const upperCount = (letters.match(/[A-ZĄĆĘŁŃÓŚŹŻ]/g) ?? []).length;
    if (upperCount / letters.length > 0.72) {
      return { isSpam: true, reason: 'all_caps_shout' };
    }
  }

  if (options?.seenSnippets) {
    const snippet = normalizeSearchableText(body).replace(/\s+/g, ' ').trim();
    if (snippet.length >= 60) {
      const prevCount = options.seenSnippets.get(snippet) ?? 0;
      options.seenSnippets.set(snippet, prevCount + 1);
      if (prevCount >= 2) {
        return { isSpam: true, reason: 'duplicate_content' };
      }
    }
  }

  if (options?.authorCounts && item.authorId) {
    const prevAuthorCount = options.authorCounts.get(item.authorId) ?? 0;
    options.authorCounts.set(item.authorId, prevAuthorCount + 1);
    if (prevAuthorCount >= 30) {
      return { isSpam: true, reason: 'burst_flood' };
    }
  }

  return { isSpam: false };
}

export interface RankContentParams {
  items: VibeItem[];
  currentUserId?: string;
  preferences?: RecommendationPreferences;
  followingIds: Set<string>;
  hiddenAuthorIds: Set<string>;
  youthSafeMode: boolean;
  fallbackProfileMood?: VibeMood;
  allowOwnDrafts?: boolean;
  enforceDiversity?: boolean;
  respectMutedCreators?: boolean;
  respectNotInterested?: boolean;
  respectHiddenTopics?: boolean;
  respectHiddenMoods?: boolean;
  demotedIds?: Set<string>;
  likedMoodCounts?: Record<string, number>;
  likedTagCounts?: Record<string, number>;
  watchedMoodCounts?: Record<string, number>;
  watchedTagCounts?: Record<string, number>;
  watchedCreatorCounts?: Record<string, number>;
  watchedSearchCounts?: Record<string, number>;
  refreshSeed?: number;
}

export interface RankedContentResult {
  items: VibeItem[];
  reasonsById: Record<string, RecommendationReason[]>;
  hiddenByPreferencesCount: number;
  spamFilteredCount: number;
  effectiveMode: RecommendationFeedMode;
}

function parseTimestampMs(iso: string): number {
  const ts = new Date(iso).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

function diversifyAuthorOrder<T extends { authorId: string }>(sorted: T[]): T[] {
  if (sorted.length <= 3) return sorted;
  const remaining = [...sorted];
  const output: T[] = [];

  while (remaining.length > 0) {
    const len = output.length;
    const prevOne = len >= 1 ? output[len - 1].authorId : null;
    const prevTwo = len >= 2 ? output[len - 2].authorId : null;

    if (prevOne && prevTwo && prevOne === prevTwo) {
      const altIndex = remaining.findIndex((candidate) => candidate.authorId !== prevOne);
      if (altIndex >= 0) {
        output.push(remaining.splice(altIndex, 1)[0]);
        continue;
      }
    }
    output.push(remaining.shift()!);
  }
  return output;
}

/**
 * Deterministic, transparent, non-manipulative content ranking & filtering.
 * Does NOT optimize for compulsive session length, outrage, or clickbait.
 */
export function filterAndRankContent(params: RankContentParams): RankedContentResult {
  const prefs = params.preferences ?? DEFAULT_RECOMMENDATION_PREFERENCES;
  const mutedSet = new Set(prefs.mutedCreatorIds);
  const notInterestedSet = new Set(prefs.notInterestedIds);
  const hiddenTopics = prefs.hiddenTopics.map(normalizeTopicToken).filter(Boolean);
  const preferredTopics = prefs.preferredTopics
    .map((t) => t.trim())
    .filter(Boolean);

  const effectiveMode: RecommendationFeedMode =
    prefs.mode === 'chronological' || !prefs.personalizedEnabled
      ? 'chronological'
      : 'recommended';

  const seenSnippets = new Map<string, number>();
  const authorCounts = new Map<string, number>();
  let hiddenByPreferencesCount = 0;
  let spamFilteredCount = 0;

  const eligible: VibeItem[] = [];

  for (const item of params.items) {
    const isOwn = Boolean(params.currentUserId && item.authorId === params.currentUserId);

    // 1. Privacy & moderation safeguards
    if (!isOwn) {
      if (params.hiddenAuthorIds.has(item.authorId)) continue;
      if (item.visibility === 'draft') continue;
      if (
        item.visibility === 'followers' &&
        !params.followingIds.has(item.authorId)
      ) {
        continue;
      }
      if (item.moderationStatus === 'hidden') continue;
      if (item.moderationStatus === 'limited' && params.youthSafeMode) continue;
    } else if (item.visibility === 'draft' && !params.allowOwnDrafts) {
      continue;
    }

    // 2. Explicit user recommendation filters
    if (!isOwn) {
      if (params.respectNotInterested !== false && notInterestedSet.has(item.id)) {
        hiddenByPreferencesCount += 1;
        continue;
      }
      if (params.respectMutedCreators !== false && mutedSet.has(item.authorId)) {
        hiddenByPreferencesCount += 1;
        continue;
      }
      if (
        params.respectHiddenTopics !== false &&
        hiddenTopics.some((topic) => itemMatchesTopicToken(item, topic))
      ) {
        hiddenByPreferencesCount += 1;
        continue;
      }
    }

    // 3. Anti-spam & low-quality guard
    if (prefs.hideSpamAndLowQuality) {
      const spamEval = evaluateItemSpamRisk(item, {
        seenSnippets,
        authorCounts,
        currentUserId: params.currentUserId,
      });
      if (spamEval.isSpam) {
        spamFilteredCount += 1;
        continue;
      }
    }

    eligible.push(item);
  }

  const reasonsById: Record<string, RecommendationReason[]> = {};

  if (effectiveMode === 'chronological') {
    const chronoSorted = [...eligible].sort(
      (a, b) => parseTimestampMs(b.createdAt) - parseTimestampMs(a.createdAt)
    );
    chronoSorted.forEach((item) => {
      reasonsById[item.id] = [{ type: 'chronological' }];
    });
    return {
      items: chronoSorted,
      reasonsById,
      hiddenByPreferencesCount,
      spamFilteredCount,
      effectiveMode,
    };
  }

  const nowMs = Date.now();
  const scored = eligible.map((item) => {
    const reasons: RecommendationReason[] = [];
    let score = 0;

    if (params.followingIds.has(item.authorId)) {
      score += 4.2;
      reasons.push({ type: 'following', detail: item.authorHandle });
    }

    const hashtags = getItemHashtagTokens(item);
    let topicHits = 0;
    for (const topicToken of preferredTopics) {
      if (topicHits >= 2) break;
      const cleanToken = normalizeTopicToken(topicToken);
      if (isCuratedTopicKey(topicToken)) {
        if (itemMatchesTopicToken(item, topicToken)) {
          score += 2.8;
          topicHits += 1;
          reasons.push({ type: 'topic', detail: topicToken });
        }
      } else if (cleanToken) {
        const directTag = hashtags.find((h) => h === cleanToken || h.includes(cleanToken));
        if (directTag) {
          score += 2.6;
          topicHits += 1;
          reasons.push({ type: 'hashtag', detail: directTag });
        } else if (itemMatchesTopicToken(item, cleanToken)) {
          score += 2.2;
          topicHits += 1;
          reasons.push({ type: 'topic', detail: cleanToken });
        }
      }
    }

    // Gentle affinity from user's own likes (hashtags and moods)
    if (params.likedTagCounts && hashtags.length > 0) {
      let tagAffinityBonus = 0;
      for (const h of hashtags) {
        const hits = params.likedTagCounts[h] ?? 0;
        if (hits > 0) {
          tagAffinityBonus += Math.min(1.0, hits * 0.4);
        }
      }
      score += Math.min(1.8, tagAffinityBonus);
    }
    const likedMoodHits = item.mood ? (params.likedMoodCounts?.[item.mood] ?? 0) : 0;
    if (likedMoodHits > 0) {
      score += Math.min(1.2, likedMoodHits * 0.25);
    }

    // Watch-history personalization (watched creators, hashtags, and most-watched clip moods)
    const watchedCreatorHits = params.watchedCreatorCounts?.[item.authorId] ?? 0;
    if (watchedCreatorHits > 0) {
      score += Math.min(2.0, watchedCreatorHits * 0.45);
    }
    const watchedMoodHits = item.mood ? (params.watchedMoodCounts?.[item.mood] ?? 0) : 0;
    if (watchedMoodHits > 0) {
      score += Math.min(1.8, watchedMoodHits * 0.3);
      if (reasons.length === 0 && watchedMoodHits >= 2) {
        reasons.push({ type: 'topic', detail: item.mood });
      }
    }
    if (params.watchedTagCounts && hashtags.length > 0) {
      let watchedTagBonus = 0;
      for (const h of hashtags) {
        const hits = params.watchedTagCounts[h] ?? 0;
        if (hits > 0) {
          watchedTagBonus += Math.min(1.2, hits * 0.45);
        }
      }
      score += Math.min(2.4, watchedTagBonus);
    }

    if (params.watchedSearchCounts) {
      const searchEntries = Object.entries(params.watchedSearchCounts)
        .filter(([term, hits]) => term.length >= 2 && hits > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15);
      if (searchEntries.length > 0) {
        const itemHaystack = normalizeSearchableText(
          `${item.title} ${item.content} ${item.authorName} ${item.authorHandle} ${item.mood}`
        );
        let searchBonus = 0;
        let topMatchedTerm: string | null = null;
        for (const [term, hits] of searchEntries) {
          const cleanTerm = normalizeSearchableText(term);
          if (!cleanTerm) continue;
          const tagHit = hashtags.some((h) => h === cleanTerm || h.includes(cleanTerm));
          if (tagHit || itemHaystack.includes(cleanTerm)) {
            searchBonus += Math.min(1.6, hits * 0.6);
            if (!topMatchedTerm) topMatchedTerm = term;
          }
        }
        if (searchBonus > 0) {
          score += Math.min(3.4, searchBonus);
          if (topMatchedTerm && reasons.length < 2) {
            reasons.push({
              type: hashtags.includes(topMatchedTerm) ? 'hashtag' : 'topic',
              detail: topMatchedTerm,
            });
          }
        }
      }
    }

    // Gentle recency decay (max +2.0 for items < 24h, declining smoothly over 14 days).
    // Intentionally excludes engagement-bait multipliers so calm posts aren't buried.
    const createdMs = parseTimestampMs(item.createdAt);
    const ageHours = Math.max(0, (nowMs - createdMs) / 3_600_000);
    const recencyScore = Math.max(0, 2.0 * Math.exp(-ageHours / 96));
    score += recencyScore;

    // Demote previously watched items so unseen clips appear first across feed refreshes
    if (params.demotedIds?.has(item.id)) {
      score -= 6.5;
    }

    // Deterministic tie-breaker jitter when refreshing feed
    if (typeof params.refreshSeed === 'number' && params.refreshSeed > 0) {
      let hash = params.refreshSeed;
      for (let i = 0; i < item.id.length; i += 1) {
        hash = (hash * 31 + item.id.charCodeAt(i)) % 1000003;
      }
      score += (hash % 100) / 140;
    }

    if (reasons.length === 0) {
      reasons.push({ type: 'recent' });
    }

    reasonsById[item.id] = reasons;
    return { item, score, createdMs };
  });

  scored.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 0.05) {
      return b.score - a.score;
    }
    return b.createdMs - a.createdMs;
  });

  const ordered =
    params.enforceDiversity !== false
      ? diversifyAuthorOrder(scored.map((entry) => entry.item))
      : scored.map((entry) => entry.item);

  return {
    items: ordered,
    reasonsById,
    hiddenByPreferencesCount,
    spamFilteredCount,
    effectiveMode,
  };
}

export interface SuggestedCreatorsResult {
  creators: UserProfile[];
  reasonsByUid: Record<string, RecommendationReason[]>;
}

export function filterAndExplainCreators(params: {
  creators: UserProfile[];
  currentUserId?: string;
  preferences?: RecommendationPreferences;
  followingIds: Set<string>;
  hiddenAuthorIds: Set<string>;
  fallbackProfileMood?: VibeMood;
  watchedMoodCounts?: Record<string, number>;
  watchedTagCounts?: Record<string, number>;
  watchedCreatorCounts?: Record<string, number>;
  watchedSearchCounts?: Record<string, number>;
}): SuggestedCreatorsResult {
  const prefs = params.preferences ?? DEFAULT_RECOMMENDATION_PREFERENCES;
  const mutedSet = new Set(prefs.mutedCreatorIds);
  const preferredTopics = prefs.preferredTopics.map(normalizeTopicToken).filter(Boolean);

  const reasonsByUid: Record<string, RecommendationReason[]> = {};
  const personalized = prefs.mode === 'recommended' && prefs.personalizedEnabled;

  const eligible = params.creators.filter((creator) => {
    if (params.currentUserId && creator.uid === params.currentUserId) return false;
    if (params.hiddenAuthorIds.has(creator.uid)) return false;
    if (mutedSet.has(creator.uid)) return false;
    if (creator.discoverable === false) return false;
    return true;
  });

  const watchedTagEntries = Object.entries(params.watchedTagCounts ?? {})
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);

  const watchedSearchEntries = Object.entries(params.watchedSearchCounts ?? {})
    .filter(([term, count]) => term.length >= 2 && count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15);

  const scored = eligible.map((creator) => {
    const reasons: RecommendationReason[] = [];
    let score = params.followingIds.has(creator.uid) ? -1.0 : 1.0;

    if (personalized) {
      // Watch-history matching for creators
      const watchedCreatorHits = params.watchedCreatorCounts?.[creator.uid] ?? 0;
      if (watchedCreatorHits > 0) {
        score += Math.min(2.2, watchedCreatorHits * 0.55);
      }

      if (!creator.isPrivate && creator.bio) {
        const bioLower = normalizeSearchableText(creator.bio);
        const matchedTopic = preferredTopics.find((topic) =>
          getTopicKeywordsForToken(topic).some((kw) => bioLower.includes(kw))
        );
        if (matchedTopic) {
          score += 2.2;
          reasons.push({ type: 'topic', detail: matchedTopic });
        }

        let watchedTagBioBonus = 0;
        for (const [tag, hits] of watchedTagEntries) {
          if (bioLower.includes(tag)) {
            watchedTagBioBonus += Math.min(1.0, hits * 0.4);
          }
        }
        score += Math.min(1.6, watchedTagBioBonus);
      }

      // Search-history matching for suggested creators
      if (watchedSearchEntries.length > 0) {
        const creatorHaystack = normalizeSearchableText(
          `${creator.displayName} ${creator.handle} ${creator.preferredMood} ${!creator.isPrivate ? creator.bio || '' : ''}`
        );
        let searchCreatorBonus = 0;
        let matchedSearchTerm: string | null = null;
        for (const [term, hits] of watchedSearchEntries) {
          const cleanTerm = normalizeSearchableText(term);
          if (cleanTerm && creatorHaystack.includes(cleanTerm)) {
            searchCreatorBonus += Math.min(1.8, hits * 0.65);
            if (!matchedSearchTerm) matchedSearchTerm = term;
          }
        }
        if (searchCreatorBonus > 0) {
          score += Math.min(3.4, searchCreatorBonus);
          if (matchedSearchTerm && !reasons.some((r) => r.type === 'topic')) {
            reasons.push({ type: 'topic', detail: matchedSearchTerm });
          }
        }
      }
    }

    if (reasons.length === 0) {
      reasons.push({
        type: personalized ? 'recent' : 'chronological',
      });
    }

    reasonsByUid[creator.uid] = reasons;
    return { creator, score };
  });

  scored.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 0.05) {
      return b.score - a.score;
    }
    return (b.creator.followersCount ?? 0) - (a.creator.followersCount ?? 0);
  });

  return {
    creators: scored.map((entry) => entry.creator),
    reasonsByUid,
  };
}
