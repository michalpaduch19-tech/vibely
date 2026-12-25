import {
  ActivityEntry,
  CreateVibeInput,
  UpdateProfileInput,
  UserProfile,
  VibeItem,
} from '../../types/vibe';
import {
  IActivityRepository,
  IProfileRepository,
  IVibeRepository,
  VibeSpaceBackendAdapter,
} from './interfaces';

const STORAGE_KEYS = {
  vibes: 'vibely_foundation_vibes_v1',
  activities: 'vibely_foundation_activities_v1',
  profile: 'vibely_foundation_profile_v1',
} as const;

const DEFAULT_PROFILE: UserProfile = {
  uid: 'local-workspace-user',
  displayName: 'Twórca Vibely',
  handle: 'twoj_profil',
  bio: 'Przestrzeń robocza gotowa na pierwsze wpisy, szkice VibeClips oraz integrację z Firebase.',
  location: 'Polska',
  preferredMood: 'Dreamy',
  updatedAt: new Date().toISOString(),
};

let shouldSimulateError = false;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function checkSimulatedFailure(): void {
  if (shouldSimulateError) {
    shouldSimulateError = false;
    throw new Error(
      'Symulowany błąd połączenia z warstwą danych. Sprawdź ponowienie żądania lub stan sieci.'
    );
  }
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  window.localStorage.setItem(key, JSON.stringify(value));
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

const localVibeRepository: IVibeRepository = {
  async listAll(): Promise<VibeItem[]> {
    await wait(240);
    checkSimulatedFailure();
    const items = readStorage<VibeItem[]>(STORAGE_KEYS.vibes, []);
    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async create(input: CreateVibeInput, author: UserProfile): Promise<VibeItem> {
    await wait(260);
    checkSimulatedFailure();
    const current = readStorage<VibeItem[]>(STORAGE_KEYS.vibes, []);
    const created: VibeItem = {
      id: createId(input.format),
      authorId: author.uid,
      format: input.format,
      title: input.title.trim(),
      content: input.content.trim(),
      mood: input.mood,
      visibility: input.visibility,
      backdropVariant: input.backdropVariant,
      hashtags: input.hashtags ?? [],
      mediaPreviewUrl: input.mediaPreviewUrl,
      durationSeconds: input.durationSeconds,
      authorName: author.displayName,
      authorHandle: author.handle,
      authorAvatarUrl: author.avatarUrl,
      authorAvatarPreset: author.avatarPreset,
      likesCount: 0,
      commentsCount: 0,
      likedByMe: false,
      bookmarked: false,
      createdAt: new Date().toISOString(),
    };
    writeStorage(STORAGE_KEYS.vibes, [created, ...current]);
    return created;
  },

  async toggleBookmark(id: string): Promise<VibeItem> {
    await wait(120);
    checkSimulatedFailure();
    const current = readStorage<VibeItem[]>(STORAGE_KEYS.vibes, []);
    let updatedItem: VibeItem | null = null;
    const next = current.map((item) => {
      if (item.id !== id) return item;
      updatedItem = { ...item, bookmarked: !item.bookmarked };
      return updatedItem;
    });
    if (!updatedItem) {
      throw new Error('Nie odnaleziono wybranego elementu w przestrzeni roboczej.');
    }
    writeStorage(STORAGE_KEYS.vibes, next);
    return updatedItem;
  },

  async remove(id: string): Promise<void> {
    await wait(160);
    checkSimulatedFailure();
    const current = readStorage<VibeItem[]>(STORAGE_KEYS.vibes, []);
    writeStorage(
      STORAGE_KEYS.vibes,
      current.filter((item) => item.id !== id)
    );
  },

  async clearAll(): Promise<void> {
    await wait(140);
    writeStorage(STORAGE_KEYS.vibes, []);
  },
};

const localActivityRepository: IActivityRepository = {
  async listAll(): Promise<ActivityEntry[]> {
    await wait(180);
    checkSimulatedFailure();
    const items = readStorage<ActivityEntry[]>(STORAGE_KEYS.activities, []);
    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async record(entry: Omit<ActivityEntry, 'id' | 'createdAt'>): Promise<ActivityEntry> {
    const current = readStorage<ActivityEntry[]>(STORAGE_KEYS.activities, []);
    const created: ActivityEntry = {
      id: createId('act'),
      ...entry,
      createdAt: new Date().toISOString(),
    };
    writeStorage(STORAGE_KEYS.activities, [created, ...current].slice(0, 60));
    return created;
  },

  async clearAll(): Promise<void> {
    await wait(140);
    writeStorage(STORAGE_KEYS.activities, []);
  },
};

const localProfileRepository: IProfileRepository = {
  async getCurrent(): Promise<UserProfile> {
    await wait(160);
    checkSimulatedFailure();
    return readStorage<UserProfile>(STORAGE_KEYS.profile, DEFAULT_PROFILE);
  },

  async update(input: UpdateProfileInput): Promise<UserProfile> {
    await wait(220);
    checkSimulatedFailure();
    const current = readStorage<UserProfile>(STORAGE_KEYS.profile, DEFAULT_PROFILE);
    const updated: UserProfile = {
      ...current,
      displayName: input.displayName.trim(),
      handle: input.handle.trim().replace(/^@+/, '').toLowerCase(),
      bio: input.bio.trim(),
      location: input.location.trim(),
      preferredMood: input.preferredMood,
      updatedAt: new Date().toISOString(),
    };
    writeStorage(STORAGE_KEYS.profile, updated);
    return updated;
  },

  async reset(): Promise<UserProfile> {
    await wait(140);
    const resetProfile: UserProfile = {
      ...DEFAULT_PROFILE,
      updatedAt: new Date().toISOString(),
    };
    writeStorage(STORAGE_KEYS.profile, resetProfile);
    return resetProfile;
  },
};

export const localFoundationAdapter: VibeSpaceBackendAdapter = {
  providerName: 'local-foundation',
  vibes: localVibeRepository,
  activities: localActivityRepository,
  profile: localProfileRepository,
  simulateNextFailure(): void {
    shouldSimulateError = true;
  },
};
