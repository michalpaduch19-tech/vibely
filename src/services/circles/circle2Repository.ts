import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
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
import {
  DEFAULT_VISIBLE_TABS,
  type CircleCustomRoleRecord,
  type CircleFileCategory,
  type CircleFileRecord,
  type CirclePermissionSet,
  type CircleProjectRecord,
  type CircleSettingsRecord,
  type CircleTaskPriority,
  type CircleTaskRecord,
  type CircleTaskStatus,
  type CircleThreadRecord,
  type CircleVoiceParticipant,
  type CircleVoiceRoomRecord,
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

export const ALLOWED_FILE_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'text/markdown',
  'application/json',
  'application/zip',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export function detectFileCategory(mime: string): CircleFileCategory {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.includes('zip') || mime.includes('tar') || mime.includes('rar')) return 'archive';
  if (
    mime.includes('pdf') ||
    mime.includes('word') ||
    mime.includes('sheet') ||
    mime.includes('presentation') ||
    mime.startsWith('text/') ||
    mime === 'application/json'
  ) {
    return 'document';
  }
  return 'other';
}

export function validateCircleFile(file: File): string | null {
  const maxBytes = 25 * 1024 * 1024;
  if (file.size <= 0) return 'Plik jest pusty.';
  if (file.size > maxBytes) return 'Maksymalny rozmiar pliku to 25 MB.';
  const ok =
    file.type.startsWith('image/') ||
    file.type.startsWith('video/') ||
    file.type.startsWith('audio/') ||
    ALLOWED_FILE_MIMES.has(file.type);
  if (!ok) {
    return 'Nieobsługiwany typ pliku. Dozwolone: obrazy, wideo, audio, PDF, TXT, CSV, DOCX, XLSX, PPTX, JSON, ZIP.';
  }
  return null;
}

export async function uploadCircleFileBinary(
  file: File,
  circleId: string,
  folder: 'files' | 'voice' | 'tasks' | 'chat-files'
): Promise<{ url: string; storagePath?: string }> {
  if (storage) {
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64);
      const storagePath = `circles/${circleId}/${folder}/${Date.now()}_${safeName}`;
      const storageRef = ref(storage, storagePath);
      const snap = await Promise.race([
        uploadBytes(storageRef, file, { contentType: file.type || 'application/octet-stream' }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 12000)),
      ]);
      const url = await getDownloadURL(snap.ref);
      return { url, storagePath };
    } catch {
      // Fallback for small inline files when Storage is unavailable
    }
  }
  if (file.size <= 450_000) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Nie udało się odczytać pliku.'));
      reader.readAsDataURL(file);
    });
    return { url: dataUrl };
  }
  throw new Error('Przesyłanie plików powyżej 450 KB wymaga aktywnego Firebase Storage.');
}

// ---------- SETTINGS & AUTOMATIONS ----------
export function defaultCircleSettings(circleId: string): CircleSettingsRecord {
  return {
    id: circleId,
    circleId,
    rules: '',
    requireApproval: false,
    defaultRole: 'member',
    visibleTabs: [...DEFAULT_VISIBLE_TABS],
    allowMemberPosts: true,
    allowComments: true,
    allowMediaUploads: true,
    allowAnonymousPolls: true,
    notificationsPush: true,
    notificationsEmail: false,
    notificationsMentions: true,
    notificationsActivity: true,
    themeStyle: 'glass',
    automations: {
      welcomeMessageEnabled: false,
      welcomeMessageText: '',
      autoRoleId: '',
      notifyNewMember: true,
      eventRemindersEnabled: true,
      autoArchiveChannelsDays: 0,
      blockedWords: [],
      autoPinAnnouncements: false,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function subscribeCircleSettings(
  circleId: string,
  onData: (settings: CircleSettingsRecord) => void
): Unsubscribe {
  const firestore = assertDb();
  return onSnapshot(
    doc(firestore, FIRESTORE_COLLECTIONS.circleSettings, circleId),
    (snap) => {
      if (!snap.exists()) {
        onData(defaultCircleSettings(circleId));
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      const auto = (d.automations && typeof d.automations === 'object'
        ? d.automations
        : {}) as Record<string, unknown>;
      const base = defaultCircleSettings(circleId);
      onData({
        id: snap.id,
        circleId,
        rules: String(d.rules || ''),
        requireApproval: Boolean(d.requireApproval),
        defaultRole: d.defaultRole === 'guest' ? 'guest' : 'member',
        visibleTabs: Array.isArray(d.visibleTabs) && d.visibleTabs.length > 0
          ? (d.visibleTabs as CircleSettingsRecord['visibleTabs'])
          : base.visibleTabs,
        allowMemberPosts: d.allowMemberPosts !== false,
        allowComments: d.allowComments !== false,
        allowMediaUploads: d.allowMediaUploads !== false,
        allowAnonymousPolls: d.allowAnonymousPolls !== false,
        notificationsPush: d.notificationsPush !== false,
        notificationsEmail: Boolean(d.notificationsEmail),
        notificationsMentions: d.notificationsMentions !== false,
        notificationsActivity: d.notificationsActivity !== false,
        themeStyle: (d.themeStyle as CircleSettingsRecord['themeStyle']) || 'glass',
        automations: {
          welcomeMessageEnabled: Boolean(auto.welcomeMessageEnabled),
          welcomeMessageText: String(auto.welcomeMessageText || ''),
          autoRoleId: String(auto.autoRoleId || ''),
          notifyNewMember: auto.notifyNewMember !== false,
          eventRemindersEnabled: auto.eventRemindersEnabled !== false,
          autoArchiveChannelsDays: Number(auto.autoArchiveChannelsDays || 0),
          blockedWords: Array.isArray(auto.blockedWords) ? auto.blockedWords.map(String) : [],
          autoPinAnnouncements: Boolean(auto.autoPinAnnouncements),
        },
        updatedAt: tsToIso(d.updatedAt),
      });
    },
    () => onData(defaultCircleSettings(circleId))
  );
}

export async function saveCircleSettings(
  circleId: string,
  patch: Partial<Omit<CircleSettingsRecord, 'id' | 'circleId' | 'updatedAt'>>
) {
  const firestore = assertDb();
  await setDoc(
    doc(firestore, FIRESTORE_COLLECTIONS.circleSettings, circleId),
    { circleId, ...patch, updatedAt: serverTimestamp() },
    { merge: true }
  );
}

export async function getCircleSettingsOnce(circleId: string): Promise<CircleSettingsRecord> {
  const firestore = assertDb();
  const snap = await getDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleSettings, circleId));
  if (!snap.exists()) return defaultCircleSettings(circleId);
  const d = snap.data() as Record<string, unknown>;
  const base = defaultCircleSettings(circleId);
  return { ...base, ...(d as Partial<CircleSettingsRecord>), id: circleId, circleId, updatedAt: tsToIso(d.updatedAt) };
}

// ---------- CUSTOM ROLES ----------
export function subscribeCircleRoles(
  circleId: string,
  onData: (roles: CircleCustomRoleRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleRoles),
    where('circleId', '==', circleId),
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
            name: String(x.name || ''),
            color: String(x.color || '#7C3AED'),
            permissions: (x.permissions || {}) as CirclePermissionSet,
            createdBy: String(x.createdBy || ''),
            createdAt: tsToIso(x.createdAt),
            updatedAt: tsToIso(x.updatedAt),
          };
        })
      );
    },
    () => onData([])
  );
}

export async function createCircleCustomRole(params: {
  circleId: string;
  name: string;
  color: string;
  permissions: CirclePermissionSet;
  createdBy: string;
}) {
  const firestore = assertDb();
  const refDoc = await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleRoles), {
    ...params,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return refDoc.id;
}

export async function deleteCircleCustomRole(roleId: string) {
  await deleteDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleRoles, roleId));
}

export async function assignCustomRoleToMember(
  circleId: string,
  uid: string,
  customRoleId: string,
  customRoleName: string
) {
  await updateDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleMembers, `${circleId}_${uid}`), {
    customRoleId: customRoleId || deleteField(),
    customRoleName: customRoleName || deleteField(),
  });
}

// ---------- THREADS ----------
export function subscribeCircleThreads(
  circleId: string,
  onData: (threads: CircleThreadRecord[]) => void
): Unsubscribe {
  const firestore = assertDb();
  const q = query(
    collection(firestore, FIRESTORE_COLLECTIONS.circleThreads),
    where('circleId', '==', circleId),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const x = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          circleId: String(x.circleId || ''),
          channelId: String(x.channelId || ''),
          rootMessageId: String(x.rootMessageId || ''),
          rootSenderName: String(x.rootSenderName || ''),
          rootTextPreview: String(x.rootTextPreview || ''),
          title: String(x.title || ''),
          repliesCount: Number(x.repliesCount || 0),
          participantIds: Array.isArray(x.participantIds) ? x.participantIds.map(String) : [],
          followerIds: Array.isArray(x.followerIds) ? x.followerIds.map(String) : [],
          lastReplyPreview: typeof x.lastReplyPreview === 'string' ? x.lastReplyPreview : undefined,
          lastReplySenderName: typeof x.lastReplySenderName === 'string' ? x.lastReplySenderName : undefined,
          pinned: Boolean(x.pinned),
          resolved: Boolean(x.resolved),
          resolvedBy: typeof x.resolvedBy === 'string' ? x.resolvedBy : undefined,
          closed: Boolean(x.closed),
          closedBy: typeof x.closedBy === 'string' ? x.closedBy : undefined,
          movedToChannelId: typeof x.movedToChannelId === 'string' ? x.movedToChannelId : undefined,
          createdBy: String(x.createdBy || ''),
          lastReplyAt: tsToIso(x.lastReplyAt || x.updatedAt),
          createdAt: tsToIso(x.createdAt),
          updatedAt: tsToIso(x.updatedAt),
        };
      });
      items.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.lastReplyAt.localeCompare(a.lastReplyAt));
      onData(items);
    },
    () => onData([])
  );
}

export async function createOrOpenThread(params: {
  circleId: string;
  channelId: string;
  rootMessageId: string;
  rootSenderName: string;
  rootTextPreview: string;
  createdBy: string;
  title?: string;
}) {
  const firestore = assertDb();
  const threadId = `thr_${params.rootMessageId}`;
  const docRef = doc(firestore, FIRESTORE_COLLECTIONS.circleThreads, threadId);
  const existing = await getDoc(docRef);
  if (!existing.exists()) {
    await setDoc(docRef, {
      ...params,
      title: params.title?.trim() || params.rootTextPreview.slice(0, 72) || 'Wątek dyskusji',
      repliesCount: 0,
      participantIds: [params.createdBy],
      followerIds: [params.createdBy],
      pinned: false,
      resolved: false,
      closed: false,
      lastReplyAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  return threadId;
}

export async function addThreadReply(params: {
  threadId: string;
  circleId: string;
  channelId: string;
  senderId: string;
  senderName: string;
  senderHandle: string;
  senderAvatarUrl?: string;
  text: string;
  participantIds: string[];
  followerIds?: string[];
  circleName?: string;
}) {
  const firestore = assertDb();
  const cleanText = params.text.trim();
  const msgPayload: Record<string, unknown> = {
    circleId: params.circleId,
    channelId: params.channelId,
    threadId: params.threadId,
    senderId: params.senderId,
    senderName: params.senderName,
    senderHandle: params.senderHandle,
    text: cleanText,
    reactions: {},
    mentions: [],
    readBy: [params.senderId],
    savedBy: [],
    important: false,
    flaggedForReview: false,
    flaggedBy: [],
    edited: false,
    pinned: false,
    deleted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.senderAvatarUrl) msgPayload.senderAvatarUrl = params.senderAvatarUrl;
  await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleMessages), msgPayload);
  await updateDoc(doc(firestore, FIRESTORE_COLLECTIONS.circleThreads, params.threadId), {
    repliesCount: increment(1),
    participantIds: arrayUnion(params.senderId),
    followerIds: arrayUnion(params.senderId),
    lastReplyPreview: cleanText.slice(0, 120),
    lastReplySenderName: params.senderName,
    lastReplyAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  const recipients = Array.from(
    new Set([...(params.participantIds || []), ...(params.followerIds || [])])
  ).filter((u) => u !== params.senderId);
  for (const uid of recipients.slice(0, 12)) {
    void addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleNotifications), {
      circleId: params.circleId,
      circleName: params.circleName || '',
      recipientId: uid,
      actorId: params.senderId,
      actorName: params.senderName,
      type: 'thread_reply',
      title: `${params.senderName} odpowiedział(a) w wątku`,
      preview: cleanText.slice(0, 120),
      entityId: params.threadId,
      read: false,
      createdAt: serverTimestamp(),
    }).catch(() => {});
  }
}

export async function updateCircleThread(
  threadId: string,
  patch: Partial<
    Pick<
      CircleThreadRecord,
      'pinned' | 'resolved' | 'resolvedBy' | 'closed' | 'closedBy' | 'channelId' | 'movedToChannelId'
    >
  >
) {
  await updateDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleThreads, threadId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function toggleFollowThread(threadId: string, uid: string, following: boolean) {
  await updateDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleThreads, threadId), {
    followerIds: following ? arrayRemove(uid) : arrayUnion(uid),
    updatedAt: serverTimestamp(),
  });
}

export async function moveThreadToChannel(threadId: string, targetChannelId: string) {
  await updateDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleThreads, threadId), {
    channelId: targetChannelId,
    movedToChannelId: targetChannelId,
    updatedAt: serverTimestamp(),
  });
}

// ---------- PROJECTS & TASKS ----------
export function subscribeCircleProjects(
  circleId: string,
  onData: (projects: CircleProjectRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(assertDb(), FIRESTORE_COLLECTIONS.circleProjects),
    where('circleId', '==', circleId),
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
            name: String(x.name || ''),
            description: String(x.description || ''),
            color: String(x.color || '#6d4aff'),
            createdBy: String(x.createdBy || ''),
            createdAt: tsToIso(x.createdAt),
            updatedAt: tsToIso(x.updatedAt),
          };
        })
      );
    },
    () => onData([])
  );
}

export async function createCircleProject(params: {
  circleId: string;
  name: string;
  description: string;
  color: string;
  createdBy: string;
}) {
  const refDoc = await addDoc(collection(assertDb(), FIRESTORE_COLLECTIONS.circleProjects), {
    ...params,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return refDoc.id;
}

export function subscribeCircleTasks(
  circleId: string,
  onData: (tasks: CircleTaskRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(assertDb(), FIRESTORE_COLLECTIONS.circleTasks),
    where('circleId', '==', circleId),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const x = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          circleId: String(x.circleId || ''),
          projectId: typeof x.projectId === 'string' && x.projectId ? x.projectId : undefined,
          title: String(x.title || ''),
          description: String(x.description || ''),
          assigneeUid: typeof x.assigneeUid === 'string' && x.assigneeUid ? x.assigneeUid : undefined,
          assigneeName: typeof x.assigneeName === 'string' && x.assigneeName ? x.assigneeName : undefined,
          dueAt: typeof x.dueAt === 'string' && x.dueAt ? x.dueAt : undefined,
          priority: (x.priority as CircleTaskPriority) || 'medium',
          status: (x.status as CircleTaskStatus) || 'todo',
          comments: Array.isArray(x.comments) ? (x.comments as CircleTaskRecord['comments']) : [],
          attachments: Array.isArray(x.attachments) ? (x.attachments as CircleTaskRecord['attachments']) : [],
          history: Array.isArray(x.history) ? (x.history as CircleTaskRecord['history']) : [],
          createdBy: String(x.createdBy || ''),
          createdByName: String(x.createdByName || ''),
          createdAt: tsToIso(x.createdAt),
          updatedAt: tsToIso(x.updatedAt),
        };
      });
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onData(items);
    },
    () => onData([])
  );
}

export async function createCircleTask(params: {
  circleId: string;
  circleName?: string;
  projectId?: string;
  title: string;
  description: string;
  assigneeUid?: string;
  assigneeName?: string;
  dueAt?: string;
  priority: CircleTaskPriority;
  status: CircleTaskStatus;
  createdBy: string;
  createdByName: string;
}) {
  const firestore = assertDb();
  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = {
    circleId: params.circleId,
    title: params.title.trim(),
    description: params.description.trim(),
    priority: params.priority,
    status: params.status,
    comments: [],
    attachments: [],
    history: [{ at: nowIso, actorName: params.createdByName, text: 'Utworzono zadanie' }],
    createdBy: params.createdBy,
    createdByName: params.createdByName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.projectId) payload.projectId = params.projectId;
  if (params.assigneeUid) {
    payload.assigneeUid = params.assigneeUid;
    payload.assigneeName = params.assigneeName || '';
  }
  if (params.dueAt) payload.dueAt = params.dueAt;

  const refDoc = await addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleTasks), payload);
  if (params.assigneeUid && params.assigneeUid !== params.createdBy) {
    void addDoc(collection(firestore, FIRESTORE_COLLECTIONS.circleNotifications), {
      circleId: params.circleId,
      circleName: params.circleName || '',
      recipientId: params.assigneeUid,
      actorId: params.createdBy,
      actorName: params.createdByName,
      type: 'task',
      title: `Przypisano Ci zadanie: ${params.title.trim().slice(0, 60)}`,
      preview: params.description.trim().slice(0, 120),
      entityId: refDoc.id,
      read: false,
      createdAt: serverTimestamp(),
    }).catch(() => {});
  }
  return refDoc.id;
}

export async function updateCircleTask(
  taskId: string,
  patch: Partial<Pick<CircleTaskRecord, 'title' | 'description' | 'status' | 'priority' | 'assigneeUid' | 'assigneeName' | 'dueAt' | 'projectId' | 'comments' | 'attachments' | 'history'>>
) {
  await updateDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleTasks, taskId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCircleTask(taskId: string) {
  await deleteDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleTasks, taskId));
}

// ---------- SHARED FILES ----------
export function subscribeCircleFiles(
  circleId: string,
  onData: (files: CircleFileRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(assertDb(), FIRESTORE_COLLECTIONS.circleFiles),
    where('circleId', '==', circleId),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const x = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          circleId: String(x.circleId || ''),
          folder: String(x.folder || 'Ogólne'),
          category: (x.category as CircleFileCategory) || 'other',
          name: String(x.name || ''),
          description: String(x.description || ''),
          mimeType: String(x.mimeType || 'application/octet-stream'),
          sizeBytes: Number(x.sizeBytes || 0),
          url: String(x.url || ''),
          storagePath: typeof x.storagePath === 'string' ? x.storagePath : undefined,
          visibility: x.visibility === 'staff' ? 'staff' : 'all',
          uploaderId: String(x.uploaderId || ''),
          uploaderName: String(x.uploaderName || ''),
          downloadsCount: Number(x.downloadsCount || 0),
          version: Number(x.version || 1),
          history: Array.isArray(x.history) ? (x.history as CircleFileRecord['history']) : [],
          createdAt: tsToIso(x.createdAt),
          updatedAt: tsToIso(x.updatedAt),
        } as CircleFileRecord;
      });
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items);
    },
    () => onData([])
  );
}

export async function createCircleFileRecord(params: {
  circleId: string;
  folder: string;
  name: string;
  description: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  storagePath?: string;
  visibility: 'all' | 'staff';
  uploaderId: string;
  uploaderName: string;
}) {
  const payload: Record<string, unknown> = {
    circleId: params.circleId,
    folder: params.folder.trim() || 'Ogólne',
    category: detectFileCategory(params.mimeType),
    name: params.name.trim(),
    description: params.description.trim(),
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
    url: params.url,
    visibility: params.visibility,
    uploaderId: params.uploaderId,
    uploaderName: params.uploaderName,
    downloadsCount: 0,
    version: 1,
    history: [{ at: new Date().toISOString(), actorName: params.uploaderName, action: 'Przesłano plik (v1)' }],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.storagePath) payload.storagePath = params.storagePath;
  const refDoc = await addDoc(collection(assertDb(), FIRESTORE_COLLECTIONS.circleFiles), payload);
  return refDoc.id;
}

export async function incrementCircleFileDownload(fileId: string) {
  await updateDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleFiles, fileId), {
    downloadsCount: increment(1),
  }).catch(() => {});
}

export async function deleteCircleFileRecord(fileId: string) {
  await deleteDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleFiles, fileId));
}

// ---------- VOICE & VIDEO ROOMS (WebRTC signaling) ----------
export function subscribeCircleVoiceRooms(
  circleId: string,
  onData: (rooms: CircleVoiceRoomRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(assertDb(), FIRESTORE_COLLECTIONS.circleVoiceRooms),
    where('circleId', '==', circleId),
    limit(20)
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
            title: String(x.title || ''),
            description: String(x.description || ''),
            createdBy: String(x.createdBy || ''),
            createdByName: String(x.createdByName || ''),
            active: x.active !== false,
            maxParticipants: Number(x.maxParticipants || 16),
            isPrivate: Boolean(x.isPrivate),
            allowedMemberIds: Array.isArray(x.allowedMemberIds)
              ? x.allowedMemberIds.filter((v): v is string => typeof v === 'string')
              : [],
            scheduledAt: typeof x.scheduledAt === 'string' && x.scheduledAt ? x.scheduledAt : undefined,
            linkedChannelId: typeof x.linkedChannelId === 'string' && x.linkedChannelId ? x.linkedChannelId : undefined,
            participants: (x.participants && typeof x.participants === 'object'
              ? x.participants
              : {}) as Record<string, CircleVoiceParticipant>,
            signals: (x.signals && typeof x.signals === 'object'
              ? x.signals
              : {}) as CircleVoiceRoomRecord['signals'],
            createdAt: tsToIso(x.createdAt),
            updatedAt: tsToIso(x.updatedAt),
          };
        })
      );
    },
    () => onData([])
  );
}

export async function createCircleVoiceRoom(params: {
  circleId: string;
  title: string;
  description: string;
  createdBy: string;
  createdByName: string;
  maxParticipants?: number;
  isPrivate?: boolean;
  allowedMemberIds?: string[];
  scheduledAt?: string;
  linkedChannelId?: string;
}) {
  const payload: Record<string, unknown> = {
    circleId: params.circleId,
    title: params.title.trim(),
    description: params.description.trim(),
    createdBy: params.createdBy,
    createdByName: params.createdByName,
    active: true,
    maxParticipants: Math.max(2, Math.min(32, Number(params.maxParticipants || 16))),
    isPrivate: Boolean(params.isPrivate),
    allowedMemberIds: params.isPrivate
      ? Array.from(new Set([params.createdBy, ...(params.allowedMemberIds || [])]))
      : [],
    participants: {},
    signals: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.scheduledAt) payload.scheduledAt = params.scheduledAt;
  if (params.linkedChannelId) payload.linkedChannelId = params.linkedChannelId;
  const refDoc = await addDoc(collection(assertDb(), FIRESTORE_COLLECTIONS.circleVoiceRooms), payload);
  return refDoc.id;
}

export async function updateVoiceRoomSettings(
  roomId: string,
  patch: Partial<Pick<CircleVoiceRoomRecord, 'title' | 'description' | 'maxParticipants' | 'isPrivate' | 'allowedMemberIds' | 'scheduledAt' | 'linkedChannelId' | 'active'>>
) {
  await updateDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleVoiceRooms, roomId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function joinVoiceRoom(roomId: string, participant: CircleVoiceParticipant) {
  await updateDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleVoiceRooms, roomId), {
    [`participants.${participant.uid}`]: participant,
    updatedAt: serverTimestamp(),
  });
}

export async function updateVoiceParticipantState(
  roomId: string,
  uid: string,
  patch: Partial<Pick<CircleVoiceParticipant, 'muted' | 'cameraOn' | 'screenSharing' | 'mutedByMod'>>
) {
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  for (const [k, v] of Object.entries(patch)) {
    updates[`participants.${uid}.${k}`] = v;
  }
  await updateDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleVoiceRooms, roomId), updates);
}

export async function leaveVoiceRoom(roomId: string, uid: string) {
  await updateDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleVoiceRooms, roomId), {
    [`participants.${uid}`]: deleteField(),
    updatedAt: serverTimestamp(),
  }).catch(() => {});
}

export async function sendVoiceSignal(
  roomId: string,
  signalKey: string,
  signal: { type: string; sdp?: string; candidate?: string; fromUid: string; toUid: string }
) {
  await updateDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleVoiceRooms, roomId), {
    [`signals.${signalKey}`]: { ...signal, at: new Date().toISOString() },
    updatedAt: serverTimestamp(),
  }).catch(() => {});
}

export async function deleteVoiceRoom(roomId: string) {
  await deleteDoc(doc(assertDb(), FIRESTORE_COLLECTIONS.circleVoiceRooms, roomId));
}
