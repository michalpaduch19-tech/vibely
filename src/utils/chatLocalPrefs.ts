export interface ChatLocalPrefs {
  mutedConvIds: string[];
  archivedConvIds: string[];
  starredConvIds: string[];
  manualUnreadConvIds: string[];
  acceptedRequestConvIds: string[];
  pinnedMessageIdsByConv: Record<string, string[]>;
  searchHistory: string[];
  messageDraftsByConv: Record<string, string>;
  typingIndicatorEnabled: boolean;
}

const DEFAULT_PREFS: ChatLocalPrefs = {
  mutedConvIds: [],
  archivedConvIds: [],
  starredConvIds: [],
  manualUnreadConvIds: [],
  acceptedRequestConvIds: [],
  pinnedMessageIdsByConv: {},
  searchHistory: [],
  messageDraftsByConv: {},
  typingIndicatorEnabled: true,
};

const STORAGE_PREFIX = 'vibely_chat_prefs_v1:';
const MAX_SEARCH_HISTORY = 6;

function getStorageKey(uid: string): string {
  return `${STORAGE_PREFIX}${uid}`;
}

export function loadChatLocalPrefs(uid: string): ChatLocalPrefs {
  if (!uid || typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_PREFS };
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<ChatLocalPrefs>;
    return {
      mutedConvIds: Array.isArray(parsed.mutedConvIds)
        ? parsed.mutedConvIds.filter((x): x is string => typeof x === 'string')
        : [],
      archivedConvIds: Array.isArray(parsed.archivedConvIds)
        ? parsed.archivedConvIds.filter((x): x is string => typeof x === 'string')
        : [],
      starredConvIds: Array.isArray(parsed.starredConvIds)
        ? parsed.starredConvIds.filter((x): x is string => typeof x === 'string')
        : [],
      manualUnreadConvIds: Array.isArray(parsed.manualUnreadConvIds)
        ? parsed.manualUnreadConvIds.filter((x): x is string => typeof x === 'string')
        : [],
      acceptedRequestConvIds: Array.isArray(parsed.acceptedRequestConvIds)
        ? parsed.acceptedRequestConvIds.filter((x): x is string => typeof x === 'string')
        : [],
      pinnedMessageIdsByConv:
        parsed.pinnedMessageIdsByConv && typeof parsed.pinnedMessageIdsByConv === 'object'
          ? parsed.pinnedMessageIdsByConv
          : {},
      searchHistory: Array.isArray(parsed.searchHistory)
        ? parsed.searchHistory
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .slice(0, MAX_SEARCH_HISTORY)
        : [],
      messageDraftsByConv:
        parsed.messageDraftsByConv && typeof parsed.messageDraftsByConv === 'object'
          ? parsed.messageDraftsByConv
          : {},
      typingIndicatorEnabled:
        typeof parsed.typingIndicatorEnabled === 'boolean'
          ? parsed.typingIndicatorEnabled
          : true,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveChatLocalPrefs(uid: string, prefs: ChatLocalPrefs): void {
  if (!uid || typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function toggleIdInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export function pushSearchHistory(history: string[], query: string): string[] {
  const cleaned = query.trim();
  if (cleaned.length < 2) return history;
  const lower = cleaned.toLowerCase();
  const deduped = history.filter((item) => item.toLowerCase() !== lower);
  return [cleaned, ...deduped].slice(0, MAX_SEARCH_HISTORY);
}
