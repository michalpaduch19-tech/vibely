import type {
  ActivityEntry,
  ClipDraft,
  VibeItem,
  VibeMoment,
  VibeMood,
} from '../types/vibe';

export type CreatorPeriodKey = '7d' | '30d' | '90d' | '365d' | 'all' | 'custom';

export type CreatorAccountType = 'personal' | 'creator' | 'professional';

export type CreatorSectionId =
  | 'overview'
  | 'analytics'
  | 'audience'
  | 'content'
  | 'calendar'
  | 'ideas'
  | 'growth';

export interface CreatorAccountSettings {
  accountType: CreatorAccountType;
  category: string;
  publicContactEnabled: boolean;
  publicContactEmail: string;
  publicDescription: string;
  showCreatorTools: boolean;
  showProfileStats: boolean;
}

export interface ScheduledPublication {
  id: string;
  title: string;
  contentType: 'post' | 'clip' | 'moment';
  scheduledForIso: string;
  draftId?: string;
  notes?: string;
  status: 'scheduled' | 'published';
  createdAt: string;
}

export interface SavedContentIdea {
  id: string;
  title: string;
  format: 'post' | 'clip' | 'poll' | 'series';
  hook: string;
  rationale: string;
  tags: string[];
  source: 'data' | 'ai' | 'custom';
  savedAt: string;
}

export interface UnifiedCreatorRow {
  id: string;
  entityId: string;
  rowType: 'post' | 'clip' | 'moment' | 'draft';
  title: string;
  excerpt: string;
  mood: VibeMood;
  hashtags: string[];
  visibility: 'space' | 'followers' | 'draft' | 'selected';
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  views: number;
  pollVotes: number;
  hasPoll: boolean;
  durationSeconds: number;
  hasCaptions: boolean;
  createdAt: string;
  updatedAt: string;
  thumbnailUrl?: string;
  backdropCss?: string;
  rawPost?: VibeItem;
  rawClip?: VibeItem;
  rawMoment?: VibeMoment;
  rawDraft?: ClipDraft;
}

export interface DateRangeWindow {
  startMs: number | null;
  endMs: number;
  label: string;
  daysSpan: number | null;
}

export interface MetricDelta {
  current: number;
  previous: number | null;
  diff: number | null;
  percentChange: number | null;
}

export interface CreatorPeriodSummary {
  publications: MetricDelta;
  postsCount: number;
  clipsCount: number;
  momentsCount: number;
  draftsCount: number;
  followersTotal: number;
  newFollowers: MetricDelta;
  viewsTotal: MetricDelta;
  postViews: number;
  clipViews: number;
  likes: MetricDelta;
  comments: MetricDelta;
  shares: MetricDelta;
  saves: MetricDelta;
  pollVotes: number;
  pollCount: number;
  interactions: MetricDelta;
  engagementRate: MetricDelta;
  clipInteractions: number;
  clipTotalDurationSec: number;
  clipWithCaptionsCount: number;
}

export interface CreatorTimelinePoint {
  key: string;
  label: string;
  publications: number;
  views: number;
  interactions: number;
  newFollowers: number;
  prevViews?: number;
  prevInteractions?: number;
}

export interface AudienceHeatmapData {
  /** 7 rows (0=Mon..6=Sun) x 6 time blocks (0-3, 4-7, 8-11, 12-15, 16-19, 20-23) */
  matrix: number[][];
  maxCell: number;
  totalEvents: number;
  hasSufficientData: boolean;
  activeDays: Array<{ dayIndex: number; count: number }>;
  activeHours: Array<{ hour: number; count: number }>;
  bestSlots: Array<{ dayIndex: number; blockStartHour: number; count: number; sharePct: number }>;
}

export interface InterestShiftItem {
  label: string;
  count: number;
  prevCount: number;
  diff: number;
}

export const CREATOR_CATEGORIES = [
  'Lifestyle',
  'Film & Wideo',
  'Fotografia',
  'Muzyka',
  'Technologia',
  'Edukacja',
  'Sztuka & Design',
  'Gaming',
  'Sport & Fitness',
  'Podróże',
  'Kulinarne',
  'Biznes',
  'Inne',
] as const;

export const DEFAULT_CREATOR_ACCOUNT_SETTINGS: CreatorAccountSettings = {
  accountType: 'creator',
  category: 'Lifestyle',
  publicContactEnabled: false,
  publicContactEmail: '',
  publicDescription: '',
  showCreatorTools: true,
  showProfileStats: true,
};

const STORAGE_ACCOUNT_PREFIX = 'vibely_creator_account_v1:';
const STORAGE_SCHEDULE_PREFIX = 'vibely_creator_schedule_v1:';
const STORAGE_IDEAS_PREFIX = 'vibely_creator_ideas_v1:';

function safeStorageGet<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeStorageSet<T>(key: string, value: T): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCreatorAccountSettings(uid?: string): CreatorAccountSettings {
  const saved = safeStorageGet<Partial<CreatorAccountSettings> | null>(
    `${STORAGE_ACCOUNT_PREFIX}${uid || 'anon'}`,
    null
  );
  if (!saved || typeof saved !== 'object') {
    return { ...DEFAULT_CREATOR_ACCOUNT_SETTINGS };
  }
  return {
    accountType:
      saved.accountType === 'personal' ||
      saved.accountType === 'creator' ||
      saved.accountType === 'professional'
        ? saved.accountType
        : 'creator',
    category: typeof saved.category === 'string' && saved.category.trim() ? saved.category : 'Lifestyle',
    publicContactEnabled: Boolean(saved.publicContactEnabled),
    publicContactEmail: typeof saved.publicContactEmail === 'string' ? saved.publicContactEmail : '',
    publicDescription: typeof saved.publicDescription === 'string' ? saved.publicDescription : '',
    showCreatorTools: saved.showCreatorTools !== false,
    showProfileStats: saved.showProfileStats !== false,
  };
}

export function saveCreatorAccountSettings(
  uid: string | undefined,
  settings: CreatorAccountSettings
): void {
  safeStorageSet(`${STORAGE_ACCOUNT_PREFIX}${uid || 'anon'}`, settings);
}

export function loadScheduledPublications(uid?: string): ScheduledPublication[] {
  const list = safeStorageGet<ScheduledPublication[]>(
    `${STORAGE_SCHEDULE_PREFIX}${uid || 'anon'}`,
    []
  );
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item.id === 'string' && typeof item.scheduledForIso === 'string')
    .sort((a, b) => new Date(a.scheduledForIso).getTime() - new Date(b.scheduledForIso).getTime());
}

export function saveScheduledPublications(
  uid: string | undefined,
  list: ScheduledPublication[]
): void {
  safeStorageSet(`${STORAGE_SCHEDULE_PREFIX}${uid || 'anon'}`, list);
}

export function loadSavedIdeas(uid?: string): SavedContentIdea[] {
  const list = safeStorageGet<SavedContentIdea[]>(
    `${STORAGE_IDEAS_PREFIX}${uid || 'anon'}`,
    []
  );
  return Array.isArray(list) ? list : [];
}

export function saveSavedIdeas(uid: string | undefined, list: SavedContentIdea[]): void {
  safeStorageSet(`${STORAGE_IDEAS_PREFIX}${uid || 'anon'}`, list);
}

export function resolveDateWindows(
  period: CreatorPeriodKey,
  customStart: string,
  customEnd: string,
  isPl: boolean
): { current: DateRangeWindow; previous: DateRangeWindow | null } {
  const now = new Date();
  const endOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  ).getTime();

  if (period === 'all') {
    return {
      current: {
        startMs: null,
        endMs: endOfToday,
        label: isPl ? 'Cały okres' : 'All time',
        daysSpan: null,
      },
      previous: null,
    };
  }

  if (period === 'custom') {
    const startParsed = customStart ? new Date(`${customStart}T00:00:00`).getTime() : NaN;
    const endParsed = customEnd ? new Date(`${customEnd}T23:59:59.999`).getTime() : NaN;
    const validEnd = Number.isFinite(endParsed) ? endParsed : endOfToday;
    const validStart = Number.isFinite(startParsed)
      ? Math.min(startParsed, validEnd)
      : validEnd - 29 * 86_400_000;
    const spanMs = Math.max(86_400_000, validEnd - validStart + 1);
    const daysSpan = Math.max(1, Math.round(spanMs / 86_400_000));
    return {
      current: {
        startMs: validStart,
        endMs: validEnd,
        label: `${customStart || '—'} – ${customEnd || '—'}`,
        daysSpan,
      },
      previous: {
        startMs: validStart - spanMs,
        endMs: validStart - 1,
        label: isPl ? 'Poprzedni okres' : 'Previous period',
        daysSpan,
      },
    };
  }

  const days = period === '7d' ? 7 : period === '30d' ? 30 : period === '90d' ? 90 : 365;
  const spanMs = days * 86_400_000;
  const startMs = endOfToday - spanMs + 1;
  return {
    current: {
      startMs,
      endMs: endOfToday,
      label: isPl
        ? days === 365
          ? 'Ostatni rok'
          : `Ostatnie ${days} dni`
        : days === 365
        ? 'Last year'
        : `Last ${days} days`,
      daysSpan: days,
    },
    previous: {
      startMs: startMs - spanMs,
      endMs: startMs - 1,
      label: isPl ? 'Poprzedni okres' : 'Previous period',
      daysSpan: days,
    },
  };
}

function inWindow(isoDate: string, windowRange: DateRangeWindow | null): boolean {
  if (!windowRange) return false;
  const ms = new Date(isoDate).getTime();
  if (!Number.isFinite(ms)) return false;
  if (windowRange.startMs !== null && ms < windowRange.startMs) return false;
  return ms <= windowRange.endMs;
}

function makeDelta(current: number, previous: number | null): MetricDelta {
  if (previous === null) {
    return { current, previous: null, diff: null, percentChange: null };
  }
  const diff = current - previous;
  const percentChange =
    previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null;
  return { current, previous, diff, percentChange };
}

export function computePeriodSummary(params: {
  rows: UnifiedCreatorRow[];
  activities: ActivityEntry[];
  followersTotal: number;
  currentWindow: DateRangeWindow;
  previousWindow: DateRangeWindow | null;
}): CreatorPeriodSummary {
  const { rows, activities, followersTotal, currentWindow, previousWindow } = params;

  const aggregate = (windowRange: DateRangeWindow | null) => {
    if (!windowRange) return null;
    const filteredRows = rows.filter((r) => inWindow(r.createdAt, windowRange));
    const filteredActivities = activities.filter((a) => inWindow(a.createdAt, windowRange));

    let postsCount = 0;
    let clipsCount = 0;
    let momentsCount = 0;
    let draftsCount = 0;
    let postViews = 0;
    let clipViews = 0;
    let likes = 0;
    let comments = 0;
    let shares = 0;
    let saves = 0;
    let pollVotes = 0;
    let pollCount = 0;
    let clipInteractions = 0;
    let clipTotalDurationSec = 0;
    let clipWithCaptionsCount = 0;

    for (const row of filteredRows) {
      if (row.rowType === 'draft') {
        draftsCount += 1;
      } else if (row.rowType === 'post') {
        postsCount += 1;
        postViews += row.views;
      } else if (row.rowType === 'clip') {
        clipsCount += 1;
        clipViews += row.views;
        clipInteractions += row.likes + row.comments + row.shares + row.saves + row.pollVotes;
        clipTotalDurationSec += row.durationSeconds;
        if (row.hasCaptions) clipWithCaptionsCount += 1;
      } else if (row.rowType === 'moment') {
        momentsCount += 1;
      }
      likes += row.likes;
      comments += row.comments;
      shares += row.shares;
      saves += row.saves;
      if (row.hasPoll) {
        pollCount += 1;
        pollVotes += row.pollVotes;
      }
    }

    const newFollowers = filteredActivities.filter((a) => a.type === 'follow').length;
    const viewsTotal = postViews + clipViews;
    const interactions = likes + comments + shares + saves + pollVotes;
    const engagementRate =
      viewsTotal > 0 ? Math.min(100, Math.round((interactions / viewsTotal) * 1000) / 10) : 0;

    return {
      publications: postsCount + clipsCount + momentsCount,
      postsCount,
      clipsCount,
      momentsCount,
      draftsCount,
      newFollowers,
      viewsTotal,
      postViews,
      clipViews,
      likes,
      comments,
      shares,
      saves,
      pollVotes,
      pollCount,
      interactions,
      engagementRate,
      clipInteractions,
      clipTotalDurationSec,
      clipWithCaptionsCount,
    };
  };

  const cur = aggregate(currentWindow)!;
  const prev = aggregate(previousWindow);

  return {
    publications: makeDelta(cur.publications, prev ? prev.publications : null),
    postsCount: cur.postsCount,
    clipsCount: cur.clipsCount,
    momentsCount: cur.momentsCount,
    draftsCount: cur.draftsCount,
    followersTotal,
    newFollowers: makeDelta(cur.newFollowers, prev ? prev.newFollowers : null),
    viewsTotal: makeDelta(cur.viewsTotal, prev ? prev.viewsTotal : null),
    postViews: cur.postViews,
    clipViews: cur.clipViews,
    likes: makeDelta(cur.likes, prev ? prev.likes : null),
    comments: makeDelta(cur.comments, prev ? prev.comments : null),
    shares: makeDelta(cur.shares, prev ? prev.shares : null),
    saves: makeDelta(cur.saves, prev ? prev.saves : null),
    pollVotes: cur.pollVotes,
    pollCount: cur.pollCount,
    interactions: makeDelta(cur.interactions, prev ? prev.interactions : null),
    engagementRate: makeDelta(cur.engagementRate, prev ? prev.engagementRate : null),
    clipInteractions: cur.clipInteractions,
    clipTotalDurationSec: cur.clipTotalDurationSec,
    clipWithCaptionsCount: cur.clipWithCaptionsCount,
  };
}

export function buildTimelineSeries(params: {
  rows: UnifiedCreatorRow[];
  activities: ActivityEntry[];
  currentWindow: DateRangeWindow;
  previousWindow: DateRangeWindow | null;
  locale: string;
}): CreatorTimelinePoint[] {
  const { rows, activities, currentWindow, previousWindow, locale } = params;
  const useMonthly =
    currentWindow.daysSpan === null || currentWindow.daysSpan > 62;

  const toKeyAndLabel = (ms: number): { key: string; label: string } => {
    const d = new Date(ms);
    if (useMonthly) {
      return {
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: d.toLocaleDateString(locale, { year: '2-digit', month: 'short' }),
      };
    }
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`,
      label: d.toLocaleDateString(locale, { month: 'short', day: 'numeric' }),
    };
  };

  const map = new Map<string, CreatorTimelinePoint>();
  const ensure = (ms: number) => {
    const { key, label } = toKeyAndLabel(ms);
    const existing = map.get(key);
    if (existing) return existing;
    const created: CreatorTimelinePoint = {
      key,
      label,
      publications: 0,
      views: 0,
      interactions: 0,
      newFollowers: 0,
    };
    map.set(key, created);
    return created;
  };

  // Pre-seed evenly for bounded daily windows <= 31 days so quiet days show honestly as 0
  if (
    currentWindow.startMs !== null &&
    currentWindow.daysSpan !== null &&
    currentWindow.daysSpan <= 31
  ) {
    for (let i = 0; i < currentWindow.daysSpan; i += 1) {
      const dayMs = currentWindow.startMs + i * 86_400_000;
      ensure(Math.min(dayMs, currentWindow.endMs));
    }
  }

  rows.forEach((row) => {
    if (row.rowType === 'draft') return;
    if (!inWindow(row.createdAt, currentWindow)) return;
    const ms = new Date(row.createdAt).getTime();
    const p = ensure(ms);
    p.publications += 1;
    p.views += row.views;
    p.interactions += row.likes + row.comments + row.shares + row.saves + row.pollVotes;
  });

  activities.forEach((act) => {
    if (act.type !== 'follow') return;
    if (!inWindow(act.createdAt, currentWindow)) return;
    const ms = new Date(act.createdAt).getTime();
    const p = ensure(ms);
    p.newFollowers += 1;
  });

  const sortedPoints = Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));

  // Optional previous-period alignment by bucket index when available
  if (previousWindow && currentWindow.startMs !== null && previousWindow.startMs !== null) {
    const prevRows = rows.filter((r) => r.rowType !== 'draft' && inWindow(r.createdAt, previousWindow));
    if (prevRows.length > 0) {
      const prevBuckets = new Map<string, { views: number; interactions: number }>();
      prevRows.forEach((row) => {
        const ms = new Date(row.createdAt).getTime();
        const shiftedMs = ms + (currentWindow.startMs! - previousWindow.startMs!);
        const { key } = toKeyAndLabel(shiftedMs);
        const cur = prevBuckets.get(key) ?? { views: 0, interactions: 0 };
        cur.views += row.views;
        cur.interactions += row.likes + row.comments + row.shares + row.saves + row.pollVotes;
        prevBuckets.set(key, cur);
      });
      sortedPoints.forEach((pt) => {
        const pv = prevBuckets.get(pt.key);
        if (pv) {
          pt.prevViews = pv.views;
          pt.prevInteractions = pv.interactions;
        } else {
          pt.prevViews = 0;
          pt.prevInteractions = 0;
        }
      });
    }
  }

  return sortedPoints.slice(-31);
}

export function computeAudienceActivityHeatmap(
  activities: ActivityEntry[],
  rows: UnifiedCreatorRow[]
): AudienceHeatmapData {
  // 7 days (Mon=0..Sun=6) x 6 4-hour blocks
  const matrix = Array.from({ length: 7 }, () => Array.from({ length: 6 }, () => 0));
  const dayCounts = Array.from({ length: 7 }, () => 0);
  const hourCounts = Array.from({ length: 24 }, () => 0);

  let totalEvents = 0;

  // Prefer real interaction/follow notification events (true audience timestamps!)
  activities.forEach((entry) => {
    if (
      entry.type !== 'like' &&
      entry.type !== 'comment' &&
      entry.type !== 'reply' &&
      entry.type !== 'follow' &&
      entry.type !== 'clip_vote'
    ) {
      return;
    }
    const d = new Date(entry.createdAt);
    if (Number.isNaN(d.getTime())) return;
    const dayIdx = (d.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const hour = d.getHours();
    const blockIdx = Math.floor(hour / 4);
    matrix[dayIdx][blockIdx] += 1;
    dayCounts[dayIdx] += 1;
    hourCounts[hour] += 1;
    totalEvents += 1;
  });

  // Fallback: incorporate historical publications weighted by their engagement ONLY if events are scarce
  if (totalEvents < 5) {
    rows.forEach((row) => {
      if (row.rowType === 'draft') return;
      const engagement = row.likes + row.comments + row.shares + row.saves + row.pollVotes;
      if (engagement <= 0) return;
      const d = new Date(row.createdAt);
      if (Number.isNaN(d.getTime())) return;
      const dayIdx = (d.getDay() + 6) % 7;
      const hour = d.getHours();
      const blockIdx = Math.floor(hour / 4);
      matrix[dayIdx][blockIdx] += engagement;
      dayCounts[dayIdx] += engagement;
      hourCounts[hour] += engagement;
      totalEvents += engagement;
    });
  }

  let maxCell = 0;
  const flatSlots: Array<{ dayIndex: number; blockStartHour: number; count: number; sharePct: number }> = [];
  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    for (let blockIdx = 0; blockIdx < 6; blockIdx += 1) {
      const count = matrix[dayIndex][blockIdx];
      if (count > maxCell) maxCell = count;
      if (count > 0) {
        flatSlots.push({
          dayIndex,
          blockStartHour: blockIdx * 4,
          count,
          sharePct: totalEvents > 0 ? Math.round((count / totalEvents) * 100) : 0,
        });
      }
    }
  }

  flatSlots.sort((a, b) => b.count - a.count);

  const activeDays = dayCounts
    .map((count, dayIndex) => ({ dayIndex, count }))
    .sort((a, b) => b.count - a.count);

  const activeHours = hourCounts
    .map((count, hour) => ({ hour, count }))
    .sort((a, b) => b.count - a.count);

  return {
    matrix,
    maxCell,
    totalEvents,
    hasSufficientData: totalEvents >= 5,
    activeDays,
    activeHours,
    bestSlots: totalEvents >= 5 ? flatSlots.slice(0, 4) : [],
  };
}

export function computeInterestShifts(
  rows: UnifiedCreatorRow[],
  currentWindow: DateRangeWindow,
  previousWindow: DateRangeWindow | null
): { hashtags: InterestShiftItem[]; moods: InterestShiftItem[] } {
  const tally = (win: DateRangeWindow | null) => {
    const tagMap = new Map<string, number>();
    const moodMap = new Map<string, number>();
    if (!win) return { tagMap, moodMap };
    rows.forEach((row) => {
      if (row.rowType === 'draft' || !inWindow(row.createdAt, win)) return;
      const weight = 1 + row.likes + row.comments + row.shares + row.saves;
      row.hashtags.forEach((tag) => {
        const clean = tag.replace(/^#/, '').toLowerCase();
        if (!clean) return;
        tagMap.set(clean, (tagMap.get(clean) ?? 0) + weight);
      });
      if (row.mood) {
        moodMap.set(row.mood, (moodMap.get(row.mood) ?? 0) + weight);
      }
    });
    return { tagMap, moodMap };
  };

  const cur = tally(currentWindow);
  const prev = tally(previousWindow);

  const toSorted = (cMap: Map<string, number>, pMap: Map<string, number>) =>
    Array.from(cMap.entries())
      .map(([label, count]) => {
        const prevCount = pMap.get(label) ?? 0;
        return { label, count, prevCount, diff: count - prevCount };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

  return {
    hashtags: toSorted(cur.tagMap, prev.tagMap),
    moods: toSorted(cur.moodMap, prev.moodMap),
  };
}

export function buildDataGroundedIdeas(params: {
  rows: UnifiedCreatorRow[];
  isPl: boolean;
  preferredMood?: VibeMood;
}): SavedContentIdea[] {
  const { rows, isPl, preferredMood } = params;
  const published = rows.filter((r) => r.rowType !== 'draft');
  const tagCounts = new Map<string, number>();
  const moodCounts = new Map<string, number>();

  published.forEach((row) => {
    const score = 1 + row.likes + row.comments + row.saves;
    row.hashtags.forEach((tag) => {
      const clean = tag.replace(/^#/, '').toLowerCase();
      if (clean) tagCounts.set(clean, (tagCounts.get(clean) ?? 0) + score);
    });
    if (row.mood) {
      moodCounts.set(row.mood, (moodCounts.get(row.mood) ?? 0) + score);
    }
  });

  const topTag = Array.from(tagCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
  const topMood =
    Array.from(moodCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ||
    preferredMood ||
    'Chill';
  const topRow = [...published].sort(
    (a, b) => b.likes + b.comments + b.saves - (a.likes + a.comments + a.saves)
  )[0];
  const nowIso = new Date().toISOString();

  if (isPl) {
    const list: SavedContentIdea[] = [
      {
        id: 'idea-top-followup',
        title: topRow
          ? `Kontynuacja: „${topRow.title.slice(0, 38)}”`
          : 'Kulisy Twojego najnowszego projektu',
        format: 'clip',
        hook: topRow
          ? 'Zacznij od pytania: „Pytaliście, jak to dokładnie powstało — oto 3 kroki...”'
          : 'Pokaż w pierwszych 3 sekundach efekt końcowy, a potem szybki proces.',
        rationale: topRow
          ? 'Oparte na Twojej najlepiej działającej publikacji pod względem interakcji.'
          : 'Krótkie materiały pokazujące proces zwykle łatwiej uruchamiają komentarze.',
        tags: topTag ? [topTag, 'kulisy'] : ['kulisy', 'proces'],
        source: 'data',
        savedAt: nowIso,
      },
      {
        id: 'idea-poll',
        title: topTag
          ? `Ankieta dla społeczności o #${topTag}`
          : `Ankieta w klimacie ${topMood}`,
        format: 'poll',
        hook: 'Zapytaj odbiorców o wybór między 2 konkretnymi opcjami na kolejną publikację.',
        rationale:
          'Ankiety obniżają próg interakcji i pozwalają poznać preferencje odbiorców bez zgadywania.',
        tags: topTag ? [topTag, 'ankieta'] : ['ankieta', 'spolecznosc'],
        source: 'data',
        savedAt: nowIso,
      },
      {
        id: 'idea-series',
        title: topTag
          ? `Miniseria 3 odcinków: #${topTag}`
          : 'Cotygodniowy cykl „3 wnioski z tygodnia”',
        format: 'series',
        hook: 'Oznacz każdą część stałym nagłówkiem: „Część 1/3 — co się sprawdziło”.',
        rationale:
          'Spójna seria ułatwia powrót odbiorców na profil i upraszcza planowanie w kalendarzu.',
        tags: topTag ? [topTag, 'seria'] : ['seria', 'regularnosc'],
        source: 'data',
        savedAt: nowIso,
      },
      {
        id: 'idea-post-qa',
        title: 'Krótki post Q&A lub „Najczęstsze błędy”',
        format: 'post',
        hook: 'Wypisz 3 krótkie punkty i zakończ otwartym pytaniem w ostatniej linijce.',
        rationale:
          'Konkretne listy są chętniej zapisywane i ułatwiają wartościową dyskusję w komentarzach.',
        tags: ['poradnik', 'dyskusja'],
        source: 'data',
        savedAt: nowIso,
      },
    ];
    return list;
  }

  return [
    {
      id: 'idea-top-followup',
      title: topRow
        ? `Follow-up to "${topRow.title.slice(0, 38)}"`
        : 'Behind the scenes of your latest project',
      format: 'clip',
      hook: topRow
        ? 'Open with: "Since you engaged with my last post, here are the 3 key steps..."'
        : 'Show the final result in the first 3 seconds, then walk through the process.',
      rationale: topRow
        ? 'Based on your highest-interaction publication.'
        : 'Short behind-the-scenes clips make it easy for viewers to ask questions.',
      tags: topTag ? [topTag, 'bts'] : ['bts', 'process'],
      source: 'data',
      savedAt: nowIso,
    },
    {
      id: 'idea-poll',
      title: topTag ? `Community poll about #${topTag}` : `${topMood} audience poll`,
      format: 'poll',
      hook: 'Ask your audience to vote between 2 concrete directions for your next post.',
      rationale:
        'Polls lower the barrier to interaction and surface real audience preferences.',
      tags: topTag ? [topTag, 'poll'] : ['poll', 'community'],
      source: 'data',
      savedAt: nowIso,
    },
    {
      id: 'idea-series',
      title: topTag ? `3-part mini-series: #${topTag}` : 'Weekly "3 takeaways" series',
      format: 'series',
      hook: 'Use a consistent label like "Part 1/3 — what worked best".',
      rationale:
        'Predictable series make scheduling easier and encourage repeat profile visits.',
      tags: topTag ? [topTag, 'series'] : ['series', 'consistency'],
      source: 'data',
      savedAt: nowIso,
    },
    {
      id: 'idea-post-qa',
      title: 'Concise Q&A or "3 lessons learned" post',
      format: 'post',
      hook: 'Write 3 scannable bullets and close with one direct question.',
      rationale: 'Structured lists tend to earn more saves and thoughtful comments.',
      tags: ['tips', 'discussion'],
      source: 'data',
      savedAt: nowIso,
    },
  ];
}

export function buildImprovementSuggestions(
  rows: UnifiedCreatorRow[],
  isPl: boolean
): Array<{ id: string; title: string; detail: string; actionPath?: string }> {
  const suggestions: Array<{ id: string; title: string; detail: string; actionPath?: string }> = [];
  const clips = rows.filter((r) => r.rowType === 'clip');
  const posts = rows.filter((r) => r.rowType === 'post');
  const drafts = rows.filter((r) => r.rowType === 'draft');

  const clipsMissingCaptions = clips.filter((c) => !c.hasCaptions).length;
  if (clipsMissingCaptions > 0) {
    suggestions.push({
      id: 'captions',
      title: isPl
        ? `Dodaj napisy do ${clipsMissingCaptions} ${clipsMissingCaptions === 1 ? 'rolki' : 'rolek'}`
        : `Add captions to ${clipsMissingCaptions} ${clipsMissingCaptions === 1 ? 'reel' : 'reels'}`,
      detail: isPl
        ? 'Wiele osób ogląda krótkie filmy bez dźwięku — napisy poprawiają dostępność i czytelność przekazu.'
        : 'Many viewers watch short videos muted — captions improve accessibility and clarity.',
      actionPath: '/clips/studio',
    });
  }

  const postsNoTags = posts.filter((p) => p.hashtags.length === 0).length;
  if (postsNoTags > 0) {
    suggestions.push({
      id: 'hashtags',
      title: isPl
        ? `${postsNoTags} ${postsNoTags === 1 ? 'post nie ma' : 'postów nie ma'} hashtagów`
        : `${postsNoTags} ${postsNoTags === 1 ? 'post has' : 'posts have'} no hashtags`,
      detail: isPl
        ? 'Dodanie 2–4 trafnych tagów ułatwia kategoryzację treści w sekcji Odkrywaj.'
        : 'Adding 2–4 relevant tags helps categorize your content in Explore.',
    });
  }

  if (drafts.length > 0) {
    suggestions.push({
      id: 'drafts',
      title: isPl
        ? `Masz ${drafts.length} ${drafts.length === 1 ? 'wersję roboczą' : 'wersje robocze'} do dokończenia`
        : `You have ${drafts.length} ${drafts.length === 1 ? 'draft' : 'drafts'} waiting`,
      detail: isPl
        ? 'Przejrzyj szkice i zaplanuj je w kalendarzu, żeby utrzymać spokojny rytm publikacji.'
        : 'Review your drafts and schedule them in the calendar to keep a steady cadence.',
      actionPath: '/clips/studio',
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      id: 'steady',
      title: isPl
        ? 'Dobra higiena publikacji'
        : 'Solid publishing hygiene',
      detail: isPl
        ? 'Twoje publikacje mają komplet podstawowych metadanych. Obserwuj wyniki w czasie i testuj różne formaty.'
        : 'Your posts include core metadata. Keep monitoring real outcomes and testing formats.',
    });
  }

  return suggestions;
}

export function formatDurationSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0s';
  if (sec < 60) return `${Math.round(sec)}s`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
