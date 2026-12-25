export interface CreatorViewsConfig {
  trackingEnabled: boolean;
  ignoreOwnViews: boolean;
  showViewsOnChart: boolean;
}

export const DEFAULT_CREATOR_VIEWS_CONFIG: CreatorViewsConfig = {
  trackingEnabled: true,
  ignoreOwnViews: true,
  showViewsOnChart: true,
};

const STORAGE_KEY_PREFIX = 'vibely_creator_views_config_v1';

function getStorageKey(uid?: string): string {
  return uid ? `${STORAGE_KEY_PREFIX}_${uid}` : STORAGE_KEY_PREFIX;
}

export function getCreatorViewsConfig(uid?: string): CreatorViewsConfig {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_CREATOR_VIEWS_CONFIG };
  }
  try {
    const raw =
      window.localStorage.getItem(getStorageKey(uid)) ??
      window.localStorage.getItem(STORAGE_KEY_PREFIX);
    if (!raw) return { ...DEFAULT_CREATOR_VIEWS_CONFIG };
    const parsed = JSON.parse(raw) as Partial<CreatorViewsConfig> | null;
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_CREATOR_VIEWS_CONFIG };
    }
    return {
      trackingEnabled: parsed.trackingEnabled !== false,
      ignoreOwnViews: parsed.ignoreOwnViews !== false,
      showViewsOnChart: parsed.showViewsOnChart !== false,
    };
  } catch {
    return { ...DEFAULT_CREATOR_VIEWS_CONFIG };
  }
}

export function saveCreatorViewsConfig(
  config: CreatorViewsConfig,
  uid?: string
): CreatorViewsConfig {
  const normalized: CreatorViewsConfig = {
    trackingEnabled: Boolean(config.trackingEnabled),
    ignoreOwnViews: Boolean(config.ignoreOwnViews),
    showViewsOnChart: Boolean(config.showViewsOnChart),
  };
  if (typeof window !== 'undefined') {
    try {
      const serialized = JSON.stringify(normalized);
      window.localStorage.setItem(getStorageKey(uid), serialized);
      window.localStorage.setItem(STORAGE_KEY_PREFIX, serialized);
    } catch {
      // Ignore storage restrictions
    }
  }
  return normalized;
}
