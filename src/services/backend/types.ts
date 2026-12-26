import type {
  ConversationRecord,
  DirectMessageRecord,
  PostComment,
  UserProfile,
  VibeItem,
} from '../../types/vibe';

export interface BackendAuthSession {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  getToken: () => Promise<string>;
}

export interface BackendMediaUploadResult {
  downloadUrl: string;
  storagePath: string;
}

export interface BackendAuthAdapter {
  getCurrentSession: () => BackendAuthSession | null;
  onSessionChange: (cb: (session: BackendAuthSession | null) => void) => () => void;
  signOut: () => Promise<void>;
}

export interface BackendStorageAdapter {
  uploadMedia: (params: {
    userId: string;
    itemId: string;
    folder: 'posts' | 'clips' | 'moments' | 'avatars' | 'messages';
    file: File | Blob;
    onProgress?: (pct: number) => void;
  }) => Promise<BackendMediaUploadResult>;
  deleteMedia: (storagePath: string) => Promise<void>;
}

export interface BackendDataAdapter {
  getUserProfile: (uid: string) => Promise<UserProfile | null>;
  listFeedPosts: (limitCount?: number) => Promise<VibeItem[]>;
  listClips: (limitCount?: number) => Promise<VibeItem[]>;
  listClipComments: (clipId: string) => Promise<PostComment[]>;
  listConversations: (uid: string) => Promise<ConversationRecord[]>;
  listMessages: (conversationId: string) => Promise<DirectMessageRecord[]>;
  respondToFollowRequest: (
    uid: string,
    requesterId: string,
    action: 'accept' | 'decline'
  ) => Promise<void>;
}

export interface VibelyBackendAdapter {
  provider: 'firebase' | 'vps';
  auth: BackendAuthAdapter;
  storage: BackendStorageAdapter;
  data: BackendDataAdapter;
}
