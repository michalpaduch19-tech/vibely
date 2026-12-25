import {
  ActivityEntry,
  CreateVibeInput,
  UpdateProfileInput,
  UserProfile,
  VibeItem,
} from '../../types/vibe';

export interface IVibeRepository {
  listAll(): Promise<VibeItem[]>;
  create(input: CreateVibeInput, author: UserProfile): Promise<VibeItem>;
  toggleBookmark(id: string): Promise<VibeItem>;
  remove(id: string): Promise<void>;
  clearAll(): Promise<void>;
}

export interface IActivityRepository {
  listAll(): Promise<ActivityEntry[]>;
  record(entry: Omit<ActivityEntry, 'id' | 'createdAt'>): Promise<ActivityEntry>;
  clearAll(): Promise<void>;
}

export interface IProfileRepository {
  getCurrent(): Promise<UserProfile>;
  update(input: UpdateProfileInput): Promise<UserProfile>;
  reset(): Promise<UserProfile>;
}

export interface VibeSpaceBackendAdapter {
  providerName: string;
  vibes: IVibeRepository;
  activities: IActivityRepository;
  profile: IProfileRepository;
  simulateNextFailure(): void;
}
