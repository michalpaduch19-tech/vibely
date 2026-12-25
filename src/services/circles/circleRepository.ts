import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '../firebase/client';
import { FIRESTORE_COLLECTIONS } from '../firebase/config';
import { compressImageToDataUrl } from '../../utils/imageCompression';
import type {
  CircleAlbumRecord,
  CircleAuditLogRecord,
  CircleChannelRecord,
  CircleChannelType,
  CircleCommentRecord,
  CircleEventRecord,
  CircleInvitationRecord,
  CircleJoinRequestRecord,
  CircleMediaRecord,
  CircleMemberRecord,
  CircleMessageAttachment,
  CircleMessageRecord,
  CircleNotificationLevel,
  CircleNotificationRecord,
  CirclePollOption,
  CirclePollRecord,
  CirclePostRecord,
  CirclePostType,
  CirclePresenceStatus,
  CircleRecord,
  CircleReportRecord,
  CircleReportTargetType,
  CircleRole,
  CircleVoteRecord,
} from '../../types/circles';

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val) return val;
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function assertDb() {
  if (!db) throw new Error('Firebase Firestore nie jest skonfigurowany.');
  return db;
}

function mapCircle(id: string, d: Record<string, unknown>): CircleRecord {
  return {
    id,
    name: String(d.name || ''),
    description: String(d.description || ''),
    category: (d.category as CircleRecord['category']) || 'other',
    privacy: (d.privacy as CircleRecord['privacy']) || 'public',
    accentColor: (d.accentColor as CircleRecord['accentColor']) || 'violet',
    avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : undefined,
    bannerUrl: typeof d.bannerUrl === 'string' ? d.bannerUrl : undefined,
    memberLimit: Number(d.memberLimit || 500),
    membersCount: Number(d.membersCount || 0),
    postsCount: Number(d.postsCount || 0),
    status: d.status === 'archived' ? 'archived' : 'active',
    verified: Boolean(d.verified),
    showOnMemberProfiles: d.showOnMemberProfiles !== false,
    ownerId: String(d.ownerId || ''),
    ownerName: typeof d.ownerName === 'string' ? d.ownerName : undefined,
    ownerHandle: typeof d.ownerHandle === 'string' ? d.ownerHandle : undefined,
    lastActivityText: typeof d.lastActivityText === 'string' ? d.lastActivityText : undefined,
    lastActivityAt: tsToIso(d.lastActivityAt || d.updatedAt || d.createdAt),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

function mapMember(id: string, d: Record<string, unknown>): CircleMemberRecord {
  return {
    id,
    circleId: String(d.circleId || ''),
    uid: String(d.uid || ''),
    displayName: String(d.displayName || 'Użytkownik'),
    handle: String(d.handle || ''),
    avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : undefined,
    avatarPreset: typeof d.avatarPreset === 'string' ? d.avatarPreset : undefined,
    role: (d.role as CircleRole) || 'member',
    status: (d.status as CircleMemberRecord['status']) || 'active',
    mutedUntil: d.mutedUntil ? tsToIso(d.mutedUntil) : undefined,
    warningsCount: Number(d.warningsCount || 0),
    pinned: Boolean(d.pinned),
    notificationsMuted: Boolean(d.notificationsMuted),
    notificationLevel: (d.notificationLevel as CircleNotificationLevel) || 'all',
    mutedChannelIds: Array.isArray(d.mutedChannelIds)
      ? d.mutedChannelIds.filter((x): x is string => typeof x === 'string')
      : [],
    typingChannelId: typeof d.typingChannelId === 'string' ? d.typingChannelId : undefined,
    typingAt: d.typingAt ? tsToIso(d.typingAt) : undefined,
    viewingChannelId: typeof d.viewingChannelId === 'string' ? d.viewingChannelId : undefined,
    viewingAt: d.viewingAt ? tsToIso(d.viewingAt) : undefined,
    presenceStatus:
      d.presenceStatus === 'online' ||
      d.presenceStatus === 'busy' ||
      d.presenceStatus === 'dnd' ||
      d.presenceStatus === 'invisible'
        ? (d.presenceStatus as CirclePresenceStatus)
        : 'online',
    customStatusText: typeof d.customStatusText === 'string' ? d.customStatusText : undefined,
    dndEnabled: Boolean(d.dndEnabled),
    favoriteChannelIds: Array.isArray(d.favoriteChannelIds)
      ? d.favoriteChannelIds.filter((x): x is string => typeof x === 'string')
      : [],
    channelNotifications:
      d.channelNotifications && typeof d.channelNotifications === 'object'
        ? (d.channelNotifications as Record<string, CircleNotificationLevel>)
        : {},
    mutedChannelUntil:
      d.mutedChannelUntil && typeof d.mutedChannelUntil === 'object'
        ? (d.mutedChannelUntil as Record<string, string>)
        : {},
    lastReadByChannel:
      d.lastReadByChannel && typeof d.lastReadByChannel === 'object'
        ? (d.lastReadByChannel as Record<string, string>)
        : {},
    blockedUserIds: Array.isArray(d.blockedUserIds)
      ? d.blockedUserIds.filter((x): x is string => typeof x === 'string')
      : [],
    savedMessageIds: Array.isArray(d.savedMessageIds)
      ? d.savedMessageIds.filter((x): x is string => typeof x === 'string')
      : [],
    favoriteSearchQueries: Array.isArray(d.favoriteSearchQueries)
      ? d.favoriteSearchQueries.filter((x): x is string => typeof x === 'string')
      : [],
    showActivity: d.showActivity !== false,
    joinedAt: tsToIso(d.joinedAt),
    lastVisitedAt: tsToIso(d.lastVisitedAt || d.joinedAt),
  };
}

function mapChannel(id: string, d: Record<string, unknown>): CircleChannelRecord {
  return {
    id,
    circleId: String(d.circleId || ''),
    slug: String(d.slug || id),
    name: String(d.name || 'general'),
    description: String(d.description || ''),
    type: (d.type as CircleChannelType) || 'custom',
    categoryGroup: typeof d.categoryGroup === 'string' ? d.categoryGroup : undefined,
    topic: typeof d.topic === 'string' ? d.topic : undefined,
    iconName: typeof d.iconName === 'string' ? d.iconName : undefined,
    order: Number(d.order || 0),
    pinned: Boolean(d.pinned),
    readonly: Boolean(d.readonly),
    inviteOnly: Boolean(d.inviteOnly),
    allowedMemberIds: Array.isArray(d.allowedMemberIds)
      ? d.allowedMemberIds.filter((x): x is string => typeof x === 'string')
      : [],
    slowModeSec: Number(d.slowModeSec || 0),
    linkedVoiceRoomId: typeof d.linkedVoiceRoomId === 'string' ? d.linkedVoiceRoomId : undefined,
    lastMessageAt: d.lastMessageAt ? tsToIso(d.lastMessageAt) : undefined,
    lastMessagePreview: typeof d.lastMessagePreview === 'string' ? d.lastMessagePreview : undefined,
    archived: Boolean(d.archived),
    visibility: d.visibility === 'staff' ? 'staff' : 'all',
    postingPolicy: d.postingPolicy === 'staff' ? 'staff' : 'all',
    moderatorIds: Array.isArray(d.moderatorIds)
      ? d.moderatorIds.filter((x): x is string => typeof x === 'string')
      : [],
    pinnedMessageIds: Array.isArray(d.pinnedMessageIds)
      ? d.pinnedMessageIds.filter((x): x is string => typeof x === 'string')
      : [],
    createdBy: String(d.createdBy || ''),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

function mapMessage(id: string, d: Record<string, unknown>): CircleMessageRecord {
  return {
    id,
    circleId: String(d.circleId || ''),
    channelId: String(d.channelId || ''),
    threadId: typeof d.threadId === 'string' ? d.threadId : undefined,
    senderId: String(d.senderId || ''),
    senderName: String(d.senderName || 'Użytkownik'),
    senderHandle: String(d.senderHandle || ''),
    senderAvatarUrl: typeof d.senderAvatarUrl === 'string' ? d.senderAvatarUrl : undefined,
    senderAvatarPreset: typeof d.senderAvatarPreset === 'string' ? d.senderAvatarPreset : undefined,
    text: String(d.text || ''),
    mediaUrl: typeof d.mediaUrl === 'string' ? d.mediaUrl : undefined,
    mediaType:
      d.mediaType === 'image' ||
      d.mediaType === 'video' ||
      d.mediaType === 'audio' ||
      d.mediaType === 'file'
        ? d.mediaType
        : undefined,
    attachments: Array.isArray(d.attachments)
      ? (d.attachments as CircleMessageAttachment[])
      : undefined,
    fileName: typeof d.fileName === 'string' ? d.fileName : undefined,
    fileSize: typeof d.fileSize === 'number' ? d.fileSize : undefined,
    fileMime: typeof d.fileMime === 'string' ? d.fileMime : undefined,
    voiceDurationSec: typeof d.voiceDurationSec === 'number' ? d.voiceDurationSec : undefined,
    replyToId: typeof d.replyToId === 'string' ? d.replyToId : undefined,
    replyPreview: typeof d.replyPreview === 'string' ? d.replyPreview : undefined,
    sharedFromId: typeof d.sharedFromId === 'string' ? d.sharedFromId : undefined,
    sharedFromChannelName:
      typeof d.sharedFromChannelName === 'string' ? d.sharedFromChannelName : undefined,
    sharedFromSenderName:
      typeof d.sharedFromSenderName === 'string' ? d.sharedFromSenderName : undefined,
    reactions:
      d.reactions && typeof d.reactions === 'object'
        ? (d.reactions as Record<string, string>)
        : {},
    mentions: Array.isArray(d.mentions)
      ? d.mentions.filter((x): x is string => typeof x === 'string')
      : [],
    roleMentions: Array.isArray(d.roleMentions)
      ? d.roleMentions.filter((x): x is string => typeof x === 'string')
      : [],
    readBy: Array.isArray(d.readBy)
      ? d.readBy.filter((x): x is string => typeof x === 'string')
      : [],
    savedBy: Array.isArray(d.savedBy)
      ? d.savedBy.filter((x): x is string => typeof x === 'string')
      : [],
    important: Boolean(d.important),
    flaggedForReview: Boolean(d.flaggedForReview),
    flaggedBy: Array.isArray(d.flaggedBy)
      ? d.flaggedBy.filter((x): x is string => typeof x === 'string')
      : [],
    edited: Boolean(d.edited),
    pinned: Boolean(d.pinned),
    deleted: Boolean(d.deleted),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

function mapPost(id: string, d: Record<string, unknown>): CirclePostRecord {
  const rawMediaUrls = Array.isArray(d.mediaUrls)
    ? d.mediaUrls
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const m = item as Record<string, unknown>;
          if (typeof m.url !== 'string' || !m.url) return null;
          return {
            url: m.url,
            type: (m.type === 'video' ? 'video' : 'image') as 'image' | 'video',
            name: typeof m.name === 'string' ? m.name : undefined,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
    : undefined;
  const rawAttachments = Array.isArray(d.attachments)
    ? d.attachments
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const a = item as Record<string, unknown>;
          if (typeof a.url !== 'string' || !a.url || typeof a.name !== 'string') return null;
          return {
            name: a.name,
            url: a.url,
            sizeBytes: typeof a.sizeBytes === 'number' ? a.sizeBytes : undefined,
            mimeType: typeof a.mimeType === 'string' ? a.mimeType : undefined,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
    : undefined;

  return {
    id,
    circleId: String(d.circleId || ''),
    authorId: String(d.authorId || ''),
    authorName: String(d.authorName || 'Użytkownik'),
    authorHandle: String(d.authorHandle || ''),
    authorAvatarUrl: typeof d.authorAvatarUrl === 'string' ? d.authorAvatarUrl : undefined,
    authorAvatarPreset: typeof d.authorAvatarPreset === 'string' ? d.authorAvatarPreset : undefined,
    type: (d.type as CirclePostType) || 'text',
    title: typeof d.title === 'string' ? d.title : undefined,
    content: String(d.content || ''),
    mediaUrl: typeof d.mediaUrl === 'string' ? d.mediaUrl : undefined,
    mediaType: d.mediaType === 'image' || d.mediaType === 'video' ? d.mediaType : undefined,
    mediaUrls: rawMediaUrls,
    attachments: rawAttachments,
    commentsDisabled: Boolean(d.commentsDisabled),
    featured: Boolean(d.featured),
    linkedEntityType:
      typeof d.linkedEntityType === 'string'
        ? (d.linkedEntityType as CirclePostRecord['linkedEntityType'])
        : undefined,
    linkedEntityId: typeof d.linkedEntityId === 'string' ? d.linkedEntityId : undefined,
    pinned: Boolean(d.pinned),
    edited: Boolean(d.edited),
    savedBy: Array.isArray(d.savedBy)
      ? d.savedBy.filter((x): x is string => typeof x === 'string')
      : [],
    reactions:
      d.reactions && typeof d.reactions === 'object'
        ? (d.reactions as Record<string, string>)
        : {},
    likesCount: Number(d.likesCount || 0),
    commentsCount: Number(d.commentsCount || 0),
    lastActivityAt: d.lastActivityAt ? tsToIso(d.lastActivityAt) : tsToIso(d.updatedAt || d.createdAt),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

export async function uploadCircleImageFile(
  file: File,
  circleId: string,
  folder: 'banners' | 'avatars' | 'posts' | 'chat' | 'albums' | 'events',
  maxDataUrlLength = 420_000
): Promise<string> {
  if (storage && file.type.startsWith('image/')) {
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 48);
      const storageRef = ref(storage, `circles/${circleId}/${folder}/${Date.now()}_${safeName}`);
      const snap = await Promise.race([
        uploadBytes(storageRef, file),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('upload_timeout')), 6500)
        ),
      ]);
      return await getDownloadURL(snap.ref);
    } catch {
      // Fall back to compressed inline image when Storage is unavailable or times out.
    }
  }
  if (!file.type.startsWith('image/')) {
    throw new Error('Przesyłanie plików wideo/audio wymaga aktywnego Firebase Storage.');
  }
  return compressImageToDataUrl(file, {
    maxDimension: folder === 'banners' ? 1280 : 960,
    maxDataUrlLength,
    initialQuality: 0.82,
  });
}

export function subscribePublicCircles(
  onData: (circles: CircleRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circles),
    where('privacy', 'in', ['public', 'private']),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((docSnap) =>
        mapCircle(docSnap.id, docSnap.data() as Record<string, unknown>)
      );
      items.sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
      onData(items);
    },
    (err) => onError?.(err)
  );
}

export function subscribeUserCircleMemberships(
  uid: string,
  onData: (memberships: CircleMemberRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleMembers),
    where('uid', '==', uid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((docSnap) => mapMember(docSnap.id, docSnap.data() as Record<string, unknown>))
        .filter((m) => m.status !== 'banned');
      onData(items);
    },
    () => onData([])
  );
}

export async function fetchUserVisibleCirclesForProfile(targetUid: string): Promise<CircleRecord[]> {
  const firestore = assertDb();
  try {
    const q = query(
      collection(firestore, FIRESTORE_COLLECTIONS.circleMembers),
      where('uid', '==', targetUid),
      limit(12)
    );
    const snap = await getDocs(q);
    const ids = snap.docs.map((d) => String(d.data().circleId || '')).filter(Boolean);
    if (ids.length === 0) return [];
    const circleSnap = await getDocs(
      query(collection(firestore, FIRESTORE_COLLECTIONS.circles), where('privacy', '==', 'public'), limit(40))
    );
    const idSet = new Set(ids);
    return circleSnap.docs
      .filter((d) => idSet.has(d.id) && d.data().showOnMemberProfiles !== false)
      .map((d) => mapCircle(d.id, d.data() as Record<string, unknown>))
      .slice(0, 6);
  } catch {
    return [];
  }
}

export function subscribeCircleDetail(
  circleId: string,
  onData: (circle: CircleRecord | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const firestore = assertDb();
  return onSnapshot(
    doc(firestore, FIRESTORE_COLLECTIONS.circles, circleId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapCircle(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => onError?.(err)
  );
}

export function subscribeCircleMembers(
  circleId: string,
  onData: (members: CircleMemberRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleMembers),
    where('circleId', '==', circleId),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => mapMember(d.id, d.data() as Record<string, unknown>));
      const order: Record<string, number> = { owner: 4, admin: 3, moderator: 2, member: 1 };
      items.sort((a, b) => (order[b.role] || 0) - (order[a.role] || 0));
      onData(items);
    },
    () => onData([])
  );
}

export function subscribeCircleChannels(
  circleId: string,
  onData: (channels: CircleChannelRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleChannels),
    where('circleId', '==', circleId),
    orderBy('order', 'asc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapChannel(d.id, d.data() as Record<string, unknown>)));
    },
    () => onData([])
  );
}

export function subscribeChannelMessages(
  circleId: string,
  channelId: string,
  onData: (messages: CircleMessageRecord[], hasMore: boolean) => void,
  limitCount = 80
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleMessages),
    where('circleId', '==', circleId),
    where('channelId', '==', channelId),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapMessage(d.id, d.data() as Record<string, unknown>))
        .reverse();
      onData(items, snap.docs.length >= limitCount);
    },
    () => onData([], false)
  );
}

export async function fetchCircleMessagesForSearch(
  circleId: string,
  maxItems = 250
): Promise<CircleMessageRecord[]> {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleMessages),
    where('circleId', '==', circleId),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => mapMessage(d.id, d.data() as Record<string, unknown>));
}

export function subscribeCirclePosts(
  circleId: string,
  onData: (posts: CirclePostRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circlePosts),
    where('circleId', '==', circleId),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => mapPost(d.id, d.data() as Record<string, unknown>));
      items.sort((a, b) => Number(b.pinned) - Number(a.pinned));
      onData(items);
    },
    () => onData([])
  );
}

export function subscribePostComments(
  circleId: string,
  postId: string,
  onData: (comments: CircleCommentRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleComments),
    where('circleId', '==', circleId),
    where('postId', '==', postId),
    orderBy('createdAt', 'asc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const x = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            circleId: String(x.circleId || ''),
            postId: String(x.postId || ''),
            authorId: String(x.authorId || ''),
            authorName: String(x.authorName || 'Użytkownik'),
            authorHandle: String(x.authorHandle || ''),
            authorAvatarUrl: typeof x.authorAvatarUrl === 'string' ? x.authorAvatarUrl : undefined,
            authorAvatarPreset:
              typeof x.authorAvatarPreset === 'string' ? x.authorAvatarPreset : undefined,
            parentCommentId: typeof x.parentCommentId === 'string' ? x.parentCommentId : undefined,
            text: String(x.text || ''),
            reactions:
              x.reactions && typeof x.reactions === 'object'
                ? (x.reactions as Record<string, string>)
                : {},
            pinned: Boolean(x.pinned),
            edited: Boolean(x.edited),
            mentions: Array.isArray(x.mentions)
              ? x.mentions.filter((m): m is string => typeof m === 'string')
              : [],
            createdAt: tsToIso(x.createdAt),
            updatedAt: tsToIso(x.updatedAt),
          };
        })
      );
    },
    () => onData([])
  );
}

export function subscribeCircleAlbums(
  circleId: string,
  onData: (albums: CircleAlbumRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleAlbums),
    where('circleId', '==', circleId),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const x = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          circleId: String(x.circleId || ''),
          name: String(x.name || 'Album'),
          description: String(x.description || ''),
          coverUrl: typeof x.coverUrl === 'string' ? x.coverUrl : undefined,
          createdBy: String(x.createdBy || ''),
          itemsCount: Number(x.itemsCount || 0),
          createdAt: tsToIso(x.createdAt),
          updatedAt: tsToIso(x.updatedAt),
        };
      });
      items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      onData(items);
    },
    () => onData([])
  );
}

export function subscribeCircleMedia(
  circleId: string,
  onData: (media: CircleMediaRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleMedia),
    where('circleId', '==', circleId),
    orderBy('createdAt', 'desc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const x = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            circleId: String(x.circleId || ''),
            albumId: String(x.albumId || ''),
            authorId: String(x.authorId || ''),
            authorName: String(x.authorName || 'Użytkownik'),
            authorHandle: String(x.authorHandle || ''),
            mediaUrl: String(x.mediaUrl || ''),
            mediaType: x.mediaType === 'video' ? 'video' : 'image',
            caption: String(x.caption || ''),
            allowDownload: x.allowDownload !== false,
            reactions:
              x.reactions && typeof x.reactions === 'object'
                ? (x.reactions as Record<string, string>)
                : {},
            commentsCount: Number(x.commentsCount || 0),
            createdAt: tsToIso(x.createdAt),
          };
        })
      );
    },
    () => onData([])
  );
}

export function subscribeCirclePolls(
  circleId: string,
  onData: (polls: CirclePollRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circlePolls),
    where('circleId', '==', circleId),
    orderBy('createdAt', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const x = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            circleId: String(x.circleId || ''),
            authorId: String(x.authorId || ''),
            authorName: String(x.authorName || 'Użytkownik'),
            question: String(x.question || ''),
            options: Array.isArray(x.options) ? (x.options as CirclePollOption[]) : [],
            counts:
              x.counts && typeof x.counts === 'object' ? (x.counts as Record<string, number>) : {},
            totalVotes: Number(x.totalVotes || 0),
            allowMultiple: Boolean(x.allowMultiple),
            anonymous: Boolean(x.anonymous),
            expiresAt: x.expiresAt ? tsToIso(x.expiresAt) : undefined,
            closed: Boolean(x.closed),
            createdAt: tsToIso(x.createdAt),
            updatedAt: tsToIso(x.updatedAt),
          };
        })
      );
    },
    () => onData([])
  );
}

export function subscribeUserCircleVotes(
  circleId: string,
  uid: string,
  onData: (votes: Record<string, CircleVoteRecord>) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleVotes),
    where('circleId', '==', circleId),
    where('uid', '==', uid),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, CircleVoteRecord> = {};
      for (const d of snap.docs) {
        const x = d.data() as Record<string, unknown>;
        const pollId = String(x.pollId || '');
        if (!pollId) continue;
        map[pollId] = {
          id: d.id,
          circleId: String(x.circleId || ''),
          pollId,
          uid: String(x.uid || ''),
          optionIds: Array.isArray(x.optionIds)
            ? x.optionIds.filter((v): v is string => typeof v === 'string')
            : [],
          createdAt: tsToIso(x.createdAt),
        };
      }
      onData(map);
    },
    () => onData({})
  );
}

export function subscribeCircleEvents(
  circleId: string,
  onData: (events: CircleEventRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleEvents),
    where('circleId', '==', circleId),
    orderBy('startsAt', 'asc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const x = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            circleId: String(x.circleId || ''),
            authorId: String(x.authorId || ''),
            authorName: String(x.authorName || 'Użytkownik'),
            title: String(x.title || ''),
            description: String(x.description || ''),
            startsAt: tsToIso(x.startsAt),
            endsAt: x.endsAt ? tsToIso(x.endsAt) : undefined,
            coverUrl: typeof x.coverUrl === 'string' ? x.coverUrl : undefined,
            locationText: typeof x.locationText === 'string' ? x.locationText : undefined,
            cancelled: Boolean(x.cancelled),
            rsvps:
              x.rsvps && typeof x.rsvps === 'object'
                ? (x.rsvps as CircleEventRecord['rsvps'])
                : {},
            goingCount: Number(x.goingCount || 0),
            maybeCount: Number(x.maybeCount || 0),
            remindersBy: Array.isArray(x.remindersBy)
              ? x.remindersBy.filter((v): v is string => typeof v === 'string')
              : [],
            createdAt: tsToIso(x.createdAt),
            updatedAt: tsToIso(x.updatedAt),
          };
        })
      );
    },
    () => onData([])
  );
}

export function subscribeCircleNotifications(
  uid: string,
  onData: (items: CircleNotificationRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleNotifications),
    where('recipientId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const x = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            circleId: String(x.circleId || ''),
            circleName: typeof x.circleName === 'string' ? x.circleName : undefined,
            recipientId: String(x.recipientId || ''),
            actorId: String(x.actorId || ''),
            actorName: String(x.actorName || ''),
            type: (x.type as CircleNotificationRecord['type']) || 'new_post',
            title: String(x.title || ''),
            preview: typeof x.preview === 'string' ? x.preview : undefined,
            entityId: typeof x.entityId === 'string' ? x.entityId : undefined,
            read: Boolean(x.read),
            createdAt: tsToIso(x.createdAt),
          };
        })
      );
    },
    () => onData([])
  );
}

export function subscribeCircleInvitations(
  circleId: string,
  onData: (invites: CircleInvitationRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleInvitations),
    where('circleId', '==', circleId),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const x = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          circleId: String(x.circleId || ''),
          circleName: typeof x.circleName === 'string' ? x.circleName : undefined,
          code: String(x.code || ''),
          createdBy: String(x.createdBy || ''),
          targetUid: typeof x.targetUid === 'string' ? x.targetUid : undefined,
          maxUses: Number(x.maxUses || 1),
          usesCount: Number(x.usesCount || 0),
          singleUse: Boolean(x.singleUse),
          expiresAt: x.expiresAt ? tsToIso(x.expiresAt) : undefined,
          revoked: Boolean(x.revoked),
          createdAt: tsToIso(x.createdAt),
        };
      });
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items);
    },
    () => onData([])
  );
}

export function subscribeCircleJoinRequests(
  circleId: string,
  onData: (requests: CircleJoinRequestRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleJoinRequests),
    where('circleId', '==', circleId),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const x = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            circleId: String(x.circleId || ''),
            uid: String(x.uid || ''),
            displayName: String(x.displayName || 'Użytkownik'),
            handle: String(x.handle || ''),
            avatarUrl: typeof x.avatarUrl === 'string' ? x.avatarUrl : undefined,
            message: typeof x.message === 'string' ? x.message : undefined,
            status: (x.status as CircleJoinRequestRecord['status']) || 'pending',
            reviewedBy: typeof x.reviewedBy === 'string' ? x.reviewedBy : undefined,
            createdAt: tsToIso(x.createdAt),
            updatedAt: tsToIso(x.updatedAt),
          };
        })
        .filter((r) => r.status === 'pending');
      onData(items);
    },
    () => onData([])
  );
}

export function subscribeCircleReports(
  circleId: string,
  onData: (reports: CircleReportRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleReports),
    where('circleId', '==', circleId),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const x = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            circleId: String(x.circleId || ''),
            reporterId: String(x.reporterId || ''),
            targetType: (x.targetType as CircleReportTargetType) || 'post',
            targetId: String(x.targetId || ''),
            reason: String(x.reason || 'other'),
            details: String(x.details || ''),
            status: (x.status as CircleReportRecord['status']) || 'open',
            reviewedBy: typeof x.reviewedBy === 'string' ? x.reviewedBy : undefined,
            resolutionNote: typeof x.resolutionNote === 'string' ? x.resolutionNote : undefined,
            createdAt: tsToIso(x.createdAt),
            updatedAt: tsToIso(x.updatedAt),
          };
        })
      );
    },
    () => onData([])
  );
}

export function subscribeCircleAuditLogs(
  circleId: string,
  onData: (logs: CircleAuditLogRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleAuditLogs),
    where('circleId', '==', circleId),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const x = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            circleId: String(x.circleId || ''),
            actorId: String(x.actorId || ''),
            actorName: String(x.actorName || ''),
            actorRole: (x.actorRole as CircleAuditLogRecord['actorRole']) || 'member',
            action: String(x.action || ''),
            targetId: typeof x.targetId === 'string' ? x.targetId : undefined,
            summary: String(x.summary || ''),
            createdAt: tsToIso(x.createdAt),
          };
        })
      );
    },
    () => onData([])
  );
}

// Mutations
export async function updateCircleSettings(
  circleId: string,
  patch: Partial<
    Pick<
      CircleRecord,
      'name' | 'description' | 'category' | 'privacy' | 'accentColor' | 'memberLimit' | 'showOnMemberProfiles' | 'avatarUrl' | 'bannerUrl' | 'status'
    >
  >
) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circles, circleId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function updateMyMembershipPrefs(
  circleId: string,
  uid: string,
  patch: Partial<
    Pick<
      CircleMemberRecord,
      | 'pinned'
      | 'notificationsMuted'
      | 'notificationLevel'
      | 'mutedChannelIds'
      | 'presenceStatus'
      | 'customStatusText'
      | 'showActivity'
      | 'dndEnabled'
      | 'favoriteChannelIds'
      | 'channelNotifications'
      | 'mutedChannelUntil'
      | 'lastReadByChannel'
      | 'blockedUserIds'
      | 'savedMessageIds'
      | 'favoriteSearchQueries'
    >
  >
) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMembers, `${circleId}_${uid}`), {
    ...patch,
    lastVisitedAt: serverTimestamp(),
  });
}

export async function setMemberTyping(circleId: string, uid: string, channelId: string | null) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMembers, `${circleId}_${uid}`), {
    typingChannelId: channelId || deleteField(),
    typingAt: channelId ? serverTimestamp() : deleteField(),
  }).catch(() => {});
}

export async function setMemberViewingChannel(
  circleId: string,
  uid: string,
  channelId: string | null,
  showActivity = true
) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMembers, `${circleId}_${uid}`), {
    viewingChannelId: showActivity && channelId ? channelId : deleteField(),
    viewingAt: showActivity && channelId ? serverTimestamp() : deleteField(),
  }).catch(() => {});
}

export async function leaveCircle(circleId: string, uid: string) {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMembers, `${circleId}_${uid}`));
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circles, circleId), {
    membersCount: increment(-1),
    updatedAt: serverTimestamp(),
  }).catch(() => {});
}

export async function createCircleChannel(params: {
  circleId: string;
  name: string;
  description: string;
  topic?: string;
  categoryGroup?: string;
  iconName?: string;
  type: CircleChannelType;
  visibility: 'all' | 'staff';
  postingPolicy: 'all' | 'staff';
  pinned?: boolean;
  readonly?: boolean;
  inviteOnly?: boolean;
  allowedMemberIds?: string[];
  slowModeSec?: number;
  order: number;
  createdBy: string;
}) {
  const firestore = assertDb();
  const slug = params.name
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32) || 'channel';
  const payload: Record<string, unknown> = {
    circleId: params.circleId,
    name: params.name.trim(),
    description: params.description.trim(),
    type: params.type,
    visibility: params.visibility,
    postingPolicy: params.postingPolicy,
    order: params.order,
    createdBy: params.createdBy,
    slug,
    archived: false,
    pinned: Boolean(params.pinned),
    readonly: Boolean(params.readonly),
    inviteOnly: Boolean(params.inviteOnly),
    allowedMemberIds: params.allowedMemberIds || (params.inviteOnly ? [params.createdBy] : []),
    slowModeSec: Math.max(0, Math.min(3600, Number(params.slowModeSec || 0))),
    pinnedMessageIds: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.topic?.trim()) payload.topic = params.topic.trim().slice(0, 200);
  if (params.categoryGroup?.trim()) payload.categoryGroup = params.categoryGroup.trim().slice(0, 32);
  if (params.iconName) payload.iconName = params.iconName;
  const refDoc = await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleChannels), payload);
  return refDoc.id;
}

export async function updateCircleChannel(
  channelId: string,
  patch: Partial<
    Pick<
      CircleChannelRecord,
      | 'name'
      | 'description'
      | 'topic'
      | 'categoryGroup'
      | 'iconName'
      | 'type'
      | 'archived'
      | 'visibility'
      | 'postingPolicy'
      | 'order'
      | 'pinned'
      | 'readonly'
      | 'inviteOnly'
      | 'allowedMemberIds'
      | 'slowModeSec'
      | 'linkedVoiceRoomId'
      | 'pinnedMessageIds'
    >
  >
) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleChannels, channelId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function inviteMemberToChannel(params: {
  circleId: string;
  circleName: string;
  channelId: string;
  channelName: string;
  targetUid: string;
  actorId: string;
  actorName: string;
}) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleChannels, params.channelId), {
    allowedMemberIds: arrayUnion(params.targetUid),
    updatedAt: serverTimestamp(),
  });
  await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleNotifications), {
    circleId: params.circleId,
    circleName: params.circleName,
    recipientId: params.targetUid,
    actorId: params.actorId,
    actorName: params.actorName,
    type: 'channel_invite',
    title: `${params.actorName} zaprosił(a) Cię do kanału #${params.channelName}`,
    preview: `Otwórz kanał #${params.channelName} w ${params.circleName}`,
    entityId: params.channelId,
    read: false,
    createdAt: serverTimestamp(),
  }).catch(() => {});
}

export async function deleteCircleChannel(channelId: string) {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleChannels, channelId));
}

export async function logCircleChatModeration(params: {
  circleId: string;
  actorId: string;
  actorName: string;
  actorRole: CircleRole;
  action: string;
  targetId?: string;
  summary: string;
}) {
  const firestore = assertDb();
  await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleAuditLogs), {
    circleId: params.circleId,
    actorId: params.actorId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: params.action,
    ...(params.targetId ? { targetId: params.targetId } : {}),
    summary: params.summary.slice(0, 240),
    createdAt: serverTimestamp(),
  }).catch(() => {});
}

export async function sendCircleMessage(params: {
  circleId: string;
  channelId: string;
  channelType?: CircleChannelType;
  channelName?: string;
  senderId: string;
  senderName: string;
  senderHandle: string;
  senderAvatarUrl?: string;
  senderAvatarPreset?: string;
  text: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'audio' | 'file';
  attachments?: CircleMessageAttachment[];
  voiceDurationSec?: number;
  replyToId?: string;
  replyPreview?: string;
  sharedFromId?: string;
  sharedFromChannelName?: string;
  sharedFromSenderName?: string;
  important?: boolean;
  mentions?: string[];
  roleMentions?: string[];
  memberListForMentions?: CircleMemberRecord[];
  circleName?: string;
}) {
  const firestore = assertDb();
  const cleanText = params.text.trim();
  const payload: Record<string, unknown> = {
    circleId: params.circleId,
    channelId: params.channelId,
    senderId: params.senderId,
    senderName: params.senderName,
    senderHandle: params.senderHandle,
    text: cleanText,
    reactions: {},
    mentions: params.mentions || [],
    roleMentions: params.roleMentions || [],
    readBy: [params.senderId],
    savedBy: [],
    important: Boolean(params.important),
    flaggedForReview: false,
    flaggedBy: [],
    edited: false,
    pinned: false,
    deleted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.senderAvatarUrl) payload.senderAvatarUrl = params.senderAvatarUrl;
  if (params.senderAvatarPreset) payload.senderAvatarPreset = params.senderAvatarPreset;
  if (params.mediaUrl) {
    payload.mediaUrl = params.mediaUrl;
    payload.mediaType = params.mediaType || 'image';
  }
  if (params.attachments && params.attachments.length > 0) {
    payload.attachments = params.attachments;
  }
  if (typeof params.voiceDurationSec === 'number' && params.voiceDurationSec > 0) {
    payload.voiceDurationSec = Math.round(params.voiceDurationSec);
  }
  if (params.replyToId) payload.replyToId = params.replyToId;
  if (params.replyPreview) payload.replyPreview = params.replyPreview.slice(0, 140);
  if (params.sharedFromId) payload.sharedFromId = params.sharedFromId;
  if (params.sharedFromChannelName) payload.sharedFromChannelName = params.sharedFromChannelName;
  if (params.sharedFromSenderName) payload.sharedFromSenderName = params.sharedFromSenderName;

  const docRef = await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleMessages), payload);
  const preview =
    cleanText.slice(0, 80) ||
    (params.attachments?.length
      ? `[${params.attachments.length} zał.]`
      : params.mediaType === 'audio'
        ? '[Notatka głosowa]'
        : '[Załącznik]');

  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circles, params.circleId), {
    lastActivityText: `${params.senderName}: ${preview.slice(0, 60)}`,
    lastActivityAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }).catch(() => {});

  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleChannels, params.channelId), {
    lastMessageAt: serverTimestamp(),
    lastMessagePreview: `${params.senderName}: ${preview}`,
    updatedAt: serverTimestamp(),
  }).catch(() => {});

  const notified = new Set<string>();
  const shouldNotify = (target: CircleMemberRecord, isMention: boolean): boolean => {
    if (target.uid === params.senderId || notified.has(target.uid)) return false;
    if (target.dndEnabled || target.presenceStatus === 'dnd') return false;
    if (target.notificationsMuted || target.notificationLevel === 'none') return false;
    if (target.mutedChannelIds?.includes(params.channelId)) return false;
    const muteUntil = target.mutedChannelUntil?.[params.channelId];
    if (muteUntil && Date.parse(muteUntil) > Date.now()) return false;
    const chLevel = target.channelNotifications?.[params.channelId] || target.notificationLevel;
    if (chLevel === 'none') return false;
    if (chLevel === 'mentions' && !isMention) return false;
    return true;
  };

  const pushNotif = (
    recipientId: string,
    type: CircleNotificationRecord['type'],
    title: string
  ) => {
    notified.add(recipientId);
    void addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleNotifications), {
      circleId: params.circleId,
      circleName: params.circleName || '',
      recipientId,
      actorId: params.senderId,
      actorName: params.senderName,
      type,
      title: title.slice(0, 120),
      preview: preview.slice(0, 120),
      entityId: docRef.id,
      read: false,
      createdAt: serverTimestamp(),
    }).catch(() => {});
  };

  if (params.memberListForMentions) {
    // Direct user mentions
    for (const handle of (params.mentions || []).slice(0, 8)) {
      const target = params.memberListForMentions.find(
        (m) => m.handle.toLowerCase() === handle.toLowerCase()
      );
      if (target && shouldNotify(target, true)) {
        pushNotif(
          target.uid,
          'mention',
          `${params.senderName} wspomniał(a) o Tobie w #${params.channelName || 'czat'}`
        );
      }
    }

    // Role mentions (@everyone, @moderator, @admin)
    for (const r of (params.roleMentions || []).slice(0, 4)) {
      const roleKey = r.toLowerCase();
      const targets = params.memberListForMentions.filter((m) => {
        if (roleKey === 'everyone' || roleKey === 'wszyscy') return true;
        if (roleKey === 'admin') return m.role === 'admin' || m.role === 'owner';
        if (roleKey === 'moderator' || roleKey === 'mod') {
          return m.role === 'moderator' || m.role === 'admin' || m.role === 'owner';
        }
        return (m.customRoleName || '').toLowerCase() === roleKey;
      });
      for (const target of targets.slice(0, 20)) {
        if (shouldNotify(target, true)) {
          pushNotif(
            target.uid,
            'mention',
            `${params.senderName} oznaczył(a) @${roleKey} w #${params.channelName || 'czat'}`
          );
        }
      }
    }

    // Announcement channel notifications
    if (params.channelType === 'announcements') {
      for (const target of params.memberListForMentions.slice(0, 25)) {
        if (shouldNotify(target, false)) {
          pushNotif(
            target.uid,
            'announcement',
            `Nowe ogłoszenie w #${params.channelName || 'ogłoszenia'}`
          );
        }
      }
    } else if (params.attachments && params.attachments.some((a) => a.kind === 'file')) {
      for (const target of params.memberListForMentions.slice(0, 12)) {
        if (shouldNotify(target, false)) {
          pushNotif(
            target.uid,
            'new_file',
            `${params.senderName} udostępnił(a) plik w #${params.channelName || 'czat'}`
          );
        }
      }
    }
  }
  return docRef.id;
}

export async function editCircleMessage(messageId: string, text: string) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMessages, messageId), {
    text: text.trim(),
    edited: true,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCircleMessage(messageId: string) {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMessages, messageId));
}

export async function toggleCircleMessageReaction(
  messageId: string,
  uid: string,
  emoji: string,
  currentEmoji?: string
) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMessages, messageId), {
    [`reactions.${uid}`]: currentEmoji === emoji ? deleteField() : emoji,
    updatedAt: serverTimestamp(),
  });
}

export async function togglePinCircleMessage(
  messageId: string,
  pinned: boolean,
  notifyContext?: {
    circleId: string;
    circleName: string;
    channelName: string;
    actorId: string;
    actorName: string;
    preview: string;
    members: CircleMemberRecord[];
  }
) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMessages, messageId), {
    pinned: !pinned,
    updatedAt: serverTimestamp(),
  });
  if (!pinned && notifyContext) {
    for (const m of notifyContext.members.filter((x) => x.uid !== notifyContext.actorId && !x.dndEnabled && !x.notificationsMuted).slice(0, 15)) {
      void addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleNotifications), {
        circleId: notifyContext.circleId,
        circleName: notifyContext.circleName,
        recipientId: m.uid,
        actorId: notifyContext.actorId,
        actorName: notifyContext.actorName,
        type: 'pinned',
        title: `Przypięto wiadomość w #${notifyContext.channelName}`,
        preview: notifyContext.preview.slice(0, 120),
        entityId: messageId,
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
  }
}

export async function toggleSaveCircleMessage(messageId: string, uid: string, currentlySaved: boolean) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMessages, messageId), {
    savedBy: currentlySaved ? arrayRemove(uid) : arrayUnion(uid),
    updatedAt: serverTimestamp(),
  });
}

export async function toggleImportantCircleMessage(messageId: string, important: boolean) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMessages, messageId), {
    important: !important,
    updatedAt: serverTimestamp(),
  });
}

export async function flagCircleMessageForReview(
  messageId: string,
  uid: string,
  currentlyFlaggedByMe: boolean
) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMessages, messageId), {
    flaggedForReview: !currentlyFlaggedByMe,
    flaggedBy: currentlyFlaggedByMe ? arrayRemove(uid) : arrayUnion(uid),
    updatedAt: serverTimestamp(),
  });
}

export async function clearMessageReviewFlag(messageId: string) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMessages, messageId), {
    flaggedForReview: false,
    flaggedBy: [],
    updatedAt: serverTimestamp(),
  });
}

export async function markMessageRead(messageId: string, uid: string) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMessages, messageId), {
    readBy: arrayUnion(uid),
  }).catch(() => {});
}

export async function createCirclePost(params: {
  circleId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  authorAvatarPreset?: string;
  type: CirclePostType;
  title?: string;
  content: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  mediaUrls?: CirclePostRecord['mediaUrls'];
  attachments?: CirclePostRecord['attachments'];
  commentsDisabled?: boolean;
  featured?: boolean;
  linkedEntityType?: CirclePostRecord['linkedEntityType'];
  linkedEntityId?: string;
}) {
  const firestore = assertDb();
  const payload: Record<string, unknown> = {
    circleId: params.circleId,
    authorId: params.authorId,
    authorName: params.authorName,
    authorHandle: params.authorHandle,
    type: params.type,
    content: params.content.trim(),
    pinned: false,
    featured: Boolean(params.featured),
    commentsDisabled: Boolean(params.commentsDisabled),
    savedBy: [],
    reactions: {},
    likesCount: 0,
    commentsCount: 0,
    lastActivityAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.authorAvatarUrl) payload.authorAvatarUrl = params.authorAvatarUrl;
  if (params.authorAvatarPreset) payload.authorAvatarPreset = params.authorAvatarPreset;
  if (params.title?.trim()) payload.title = params.title.trim().slice(0, 120);
  if (params.mediaUrl) {
    payload.mediaUrl = params.mediaUrl;
    payload.mediaType = params.mediaType || 'image';
  }
  if (params.mediaUrls && params.mediaUrls.length > 0) {
    payload.mediaUrls = params.mediaUrls;
    if (!payload.mediaUrl) {
      payload.mediaUrl = params.mediaUrls[0].url;
      payload.mediaType = params.mediaUrls[0].type;
    }
  }
  if (params.attachments && params.attachments.length > 0) {
    payload.attachments = params.attachments;
  }
  if (params.linkedEntityType) payload.linkedEntityType = params.linkedEntityType;
  if (params.linkedEntityId) payload.linkedEntityId = params.linkedEntityId;

  await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circlePosts), payload);
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circles, params.circleId), {
    postsCount: increment(1),
    lastActivityText: `${params.authorName} dodał(a) publikację`,
    lastActivityAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }).catch(() => {});
}

export async function updateCirclePost(
  postId: string,
  patch: Partial<
    Pick<
      CirclePostRecord,
      'content' | 'title' | 'pinned' | 'featured' | 'commentsDisabled' | 'edited'
    >
  >
) {
  const firestore = assertDb();
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.title !== undefined) payload.title = patch.title ? patch.title.trim().slice(0, 120) : deleteField();
  if (patch.content !== undefined) payload.content = patch.content.trim();
  if (patch.pinned !== undefined) payload.pinned = patch.pinned;
  if (patch.featured !== undefined) payload.featured = patch.featured;
  if (patch.commentsDisabled !== undefined) payload.commentsDisabled = patch.commentsDisabled;
  if (patch.edited !== undefined) payload.edited = patch.edited;
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circlePosts, postId), payload);
}

export async function deleteCirclePost(circleId: string, postId: string) {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, FIRESTORE_COLLECTIONS.circlePosts, postId));
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circles, circleId), {
    postsCount: increment(-1),
    updatedAt: serverTimestamp(),
  }).catch(() => {});
}

export async function toggleCirclePostReaction(
  postId: string,
  uid: string,
  emoji: string,
  currentEmoji: string | undefined,
  prevLikesCount: number
) {
  const firestore = assertDb();
  const removing = currentEmoji === emoji;
  const delta = removing ? -1 : currentEmoji ? 0 : 1;
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circlePosts, postId), {
    [`reactions.${uid}`]: removing ? deleteField() : emoji,
    likesCount: Math.max(0, prevLikesCount + delta),
    lastActivityAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function toggleCirclePostSaved(
  postId: string,
  uid: string,
  currentlySaved: boolean
) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circlePosts, postId), {
    savedBy: currentlySaved ? arrayRemove(uid) : arrayUnion(uid),
    updatedAt: serverTimestamp(),
  });
}

export async function addCircleComment(params: {
  circleId: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  authorAvatarPreset?: string;
  parentCommentId?: string;
  text: string;
  mentions?: string[];
  isMedia?: boolean;
}) {
  const firestore = assertDb();
  const payload: Record<string, unknown> = {
    circleId: params.circleId,
    postId: params.postId,
    authorId: params.authorId,
    authorName: params.authorName,
    authorHandle: params.authorHandle,
    text: params.text.trim(),
    reactions: {},
    pinned: false,
    edited: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.authorAvatarUrl) payload.authorAvatarUrl = params.authorAvatarUrl;
  if (params.authorAvatarPreset) payload.authorAvatarPreset = params.authorAvatarPreset;
  if (params.parentCommentId) payload.parentCommentId = params.parentCommentId;
  if (params.mentions && params.mentions.length > 0) payload.mentions = params.mentions;

  await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleComments), payload);
  const parentCol = params.isMedia
    ? FIRESTORE_COLLECTIONS.circleMedia
    : FIRESTORE_COLLECTIONS.circlePosts;
  const parentPatch: Record<string, unknown> = {
    commentsCount: increment(1),
  };
  if (!params.isMedia) {
    parentPatch.lastActivityAt = serverTimestamp();
    parentPatch.updatedAt = serverTimestamp();
  }
  await updateDoc(doc(firestore, parentCol, params.postId), parentPatch).catch(() => {});
}

export async function updateCircleComment(
  commentId: string,
  text: string,
  mentions?: string[]
) {
  const firestore = assertDb();
  const patch: Record<string, unknown> = {
    text: text.trim(),
    edited: true,
    updatedAt: serverTimestamp(),
  };
  if (mentions) patch.mentions = mentions;
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleComments, commentId), patch);
}

export async function toggleCircleCommentReaction(
  commentId: string,
  uid: string,
  emoji: string,
  currentEmoji: string | undefined
) {
  const firestore = assertDb();
  const removing = currentEmoji === emoji;
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleComments, commentId), {
    [`reactions.${uid}`]: removing ? deleteField() : emoji,
    updatedAt: serverTimestamp(),
  });
}

export async function togglePinCircleComment(commentId: string, pinned: boolean) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleComments, commentId), {
    pinned,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCircleComment(commentId: string) {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleComments, commentId));
}

export async function createCircleAlbum(params: {
  circleId: string;
  name: string;
  description: string;
  createdBy: string;
}) {
  const firestore = assertDb();
  await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleAlbums), {
    ...params,
    itemsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function addCircleMedia(params: {
  circleId: string;
  albumId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  allowDownload: boolean;
}) {
  const firestore = assertDb();
  await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleMedia), {
    ...params,
    reactions: {},
    commentsCount: 0,
    createdAt: serverTimestamp(),
  });
  const albumPatch: Record<string, unknown> = {
    itemsCount: increment(1),
    updatedAt: serverTimestamp(),
  };
  if (params.mediaType === 'image') albumPatch.coverUrl = params.mediaUrl;
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleAlbums, params.albumId), albumPatch).catch(
    () => {}
  );
}

export async function deleteCircleMedia(mediaId: string) {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMedia, mediaId));
}

export async function toggleCircleMediaReaction(
  mediaId: string,
  uid: string,
  emoji: string,
  currentEmoji?: string
) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleMedia, mediaId), {
    [`reactions.${uid}`]: currentEmoji === emoji ? deleteField() : emoji,
  });
}

export async function createCirclePoll(params: {
  circleId: string;
  authorId: string;
  authorName: string;
  question: string;
  options: string[];
  allowMultiple: boolean;
  anonymous: boolean;
  expiresAt?: string;
}) {
  const firestore = assertDb();
  const options: CirclePollOption[] = params.options
    .map((label) => label.trim())
    .filter(Boolean)
    .slice(0, 8)
    .map((label, idx) => ({ id: `opt_${idx}`, label }));
  const counts: Record<string, number> = {};
  for (const o of options) counts[o.id] = 0;

  const payload: Record<string, unknown> = {
    circleId: params.circleId,
    authorId: params.authorId,
    authorName: params.authorName,
    question: params.question.trim(),
    options,
    counts,
    totalVotes: 0,
    allowMultiple: params.allowMultiple,
    anonymous: params.anonymous,
    closed: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.expiresAt) {
    payload.expiresAt = Timestamp.fromDate(new Date(params.expiresAt));
  }
  await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circlePolls), payload);
}

export async function toggleCloseCirclePoll(pollId: string, closed: boolean) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circlePolls, pollId), {
    closed: !closed,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCirclePoll(pollId: string) {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, FIRESTORE_COLLECTIONS.circlePolls, pollId));
}

export async function createCircleEvent(params: {
  circleId: string;
  authorId: string;
  authorName: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt?: string;
  coverUrl?: string;
  locationText?: string;
}) {
  const firestore = assertDb();
  const payload: Record<string, unknown> = {
    circleId: params.circleId,
    authorId: params.authorId,
    authorName: params.authorName,
    title: params.title.trim(),
    description: params.description.trim(),
    startsAt: Timestamp.fromDate(new Date(params.startsAt)),
    cancelled: false,
    rsvps: {},
    goingCount: 0,
    maybeCount: 0,
    remindersBy: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.endsAt) payload.endsAt = Timestamp.fromDate(new Date(params.endsAt));
  if (params.coverUrl) payload.coverUrl = params.coverUrl;
  if (params.locationText?.trim()) payload.locationText = params.locationText.trim().slice(0, 160);
  await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleEvents), payload);
}

export async function toggleEventReminder(eventId: string, uid: string, enabled: boolean) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleEvents, eventId), {
    remindersBy: enabled ? arrayUnion(uid) : arrayRemove(uid),
    updatedAt: serverTimestamp(),
  });
}

export async function updateCircleEvent(
  eventId: string,
  patch: Partial<Pick<CircleEventRecord, 'cancelled' | 'title' | 'description' | 'locationText' | 'startsAt' | 'endsAt' | 'coverUrl'>>
) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleEvents, eventId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCircleEvent(eventId: string) {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleEvents, eventId));
}

export async function createCircleInvitation(params: {
  circleId: string;
  circleName: string;
  createdBy: string;
  maxUses: number;
  singleUse: boolean;
  expiresInHours?: number;
  targetUid?: string;
}) {
  const firestore = assertDb();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  const payload: Record<string, unknown> = {
    circleId: params.circleId,
    circleName: params.circleName,
    code,
    createdBy: params.createdBy,
    maxUses: params.singleUse ? 1 : Math.max(1, params.maxUses),
    usesCount: 0,
    singleUse: params.singleUse,
    revoked: false,
    createdAt: serverTimestamp(),
  };
  if (params.expiresInHours && params.expiresInHours > 0) {
    payload.expiresAt = Timestamp.fromDate(
      new Date(Date.now() + params.expiresInHours * 3600 * 1000)
    );
  }
  if (params.targetUid) payload.targetUid = params.targetUid;
  await setDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleInvitations, code), payload);
  return { id: code, code };
}

export async function revokeCircleInvitation(inviteId: string) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleInvitations, inviteId), {
    revoked: true,
  });
}

export async function submitCircleReport(params: {
  circleId: string;
  reporterId: string;
  targetType: CircleReportTargetType;
  targetId: string;
  reason: string;
  details: string;
}) {
  const firestore = assertDb();
  await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleReports), {
    ...params,
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function resolveCircleReport(
  reportId: string,
  status: 'resolved' | 'dismissed',
  reviewedBy: string,
  resolutionNote: string
) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleReports, reportId), {
    status,
    reviewedBy,
    resolutionNote,
    updatedAt: serverTimestamp(),
  });
}

export async function markCircleNotificationRead(notifId: string) {
  const firestore = assertDb();
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleNotifications, notifId), {
    read: true,
  }).catch(() => {});
}

export async function markAllCircleNotificationsRead(notifs: CircleNotificationRecord[]) {
  await Promise.all(
    notifs.filter((n) => !n.read).map((n) => markCircleNotificationRead(n.id))
  );
}
