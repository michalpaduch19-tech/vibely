import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
  uploadBytesResumable,
  UploadTask,
} from 'firebase/storage';
import { getTranslations } from '../../i18n';
import { compressImageToDataUrl } from '../../utils/imageCompression';
import {
  inferImageMimeType,
  inferVideoMimeType,
  isImageMediaFile,
} from '../../utils/media';
import { isAccountVerified } from './authService';
import { auth, storage } from './client';

export interface UploadedMediaResult {
  downloadUrl: string;
  storagePath?: string;
  usedInlineFallback: boolean;
}

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_CLIP_BYTES = 150 * 1024 * 1024;
const STORAGE_UPLOAD_TIMEOUT_MS = 6000;
const STORAGE_STALL_TIMEOUT_MS = 20000;
const FULL_IMAGE_MIME_RE = /^image\/(jpeg|png|webp|avif|gif)$/;
const CLIP_IMAGE_MIME_RE = /^image\/(jpeg|png|webp)$/;
const VIDEO_MIME_RE = /^video\/(mp4|webm|quicktime)$/;
const AUDIO_MIME_RE = /^audio\/(webm|mp4|mpeg|ogg|wav|x-m4a)/;

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64) || 'media';
}

function replaceFileExt(name: string, newExt: string): string {
  const base = name.replace(/\.[^/.]+$/, '') || 'media';
  return `${base}.${newExt}`;
}

async function normalizeImageFileForRules(
  file: File,
  allowedRegex: RegExp,
  errorMsg: string
): Promise<{ file: File; mimeType: string }> {
  const inferred = inferImageMimeType(file.name, file.type);
  if (inferred && allowedRegex.test(inferred)) {
    return { file, mimeType: inferred };
  }
  if (!isImageMediaFile(file) && !inferred.startsWith('image/')) {
    throw new Error(errorMsg);
  }
  try {
    const dataUrl = await compressImageToDataUrl(file, {
      maxDimension: 1920,
      maxDataUrlLength: 1_800_000,
      initialQuality: 0.9,
    });
    const res = await fetch(dataUrl);
    const convertedBlob = await res.blob();
    const convertedMime = convertedBlob.type || 'image/jpeg';
    if (!allowedRegex.test(convertedMime)) {
      throw new Error(errorMsg);
    }
    const ext = convertedMime === 'image/webp' ? 'webp' : 'jpg';
    const normalizedFile = new File([convertedBlob], replaceFileExt(file.name, ext), {
      type: convertedMime,
    });
    return { file: normalizedFile, mimeType: convertedMime };
  } catch {
    throw new Error(errorMsg);
  }
}

async function uploadWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: number | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => {
          reject(new Error('storage/timeout'));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      window.clearTimeout(timer);
    }
  }
}

function uploadTaskWithStallDetection(
  task: UploadTask,
  onProgress?: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    let stallTimer: number | undefined;
    let lastBytes = -1;

    const resetStallTimer = () => {
      if (stallTimer !== undefined) {
        window.clearTimeout(stallTimer);
      }
      stallTimer = window.setTimeout(() => {
        try {
          task.cancel();
        } catch {
          // Ignore cancel error
        }
        reject(new Error('storage/timeout'));
      }, STORAGE_STALL_TIMEOUT_MS);
    };

    resetStallTimer();

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.bytesTransferred !== lastBytes) {
          lastBytes = snapshot.bytesTransferred;
          resetStallTimer();
        }
        if (onProgress && snapshot.totalBytes > 0) {
          const pct = Math.min(
            99,
            Math.max(1, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100))
          );
          onProgress(pct);
        }
      },
      (err) => {
        if (stallTimer !== undefined) window.clearTimeout(stallTimer);
        reject(err);
      },
      () => {
        if (stallTimer !== undefined) window.clearTimeout(stallTimer);
        onProgress?.(100);
        resolve();
      }
    );
  });
}

export async function deleteStorageObject(storagePath?: string): Promise<void> {
  if (!storage || !storagePath) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Non-fatal if already removed or Storage is disabled on Spark plan
  }
}

export async function uploadVibeMedia(params: {
  userId: string;
  itemId: string;
  format: 'post' | 'clip';
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<UploadedMediaResult> {
  const t = getTranslations();
  if (auth?.currentUser && !isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.storageRequiresVerifiedEmail);
  }

  const { userId, itemId, format, file, onProgress } = params;
  const maxBytes = format === 'clip' ? MAX_CLIP_BYTES : MAX_IMAGE_BYTES;

  if (file.size <= 0 || file.size > maxBytes) {
    throw new Error(
      format === 'clip'
        ? t.errors.storageClipSizeExceeded
        : t.errors.storageImageSizeExceeded
    );
  }

  const inferredVideoMime = inferVideoMimeType(file.name, file.type);
  const isAllowedVideo = VIDEO_MIME_RE.test(inferredVideoMime);

  if (format === 'post' && isAllowedVideo) {
    throw new Error(t.errors.storageInvalidImageFormat);
  }

  let uploadFile = file;
  let uploadMime = inferredVideoMime;

  if (!isAllowedVideo) {
    const allowedImageRegex = format === 'clip' ? CLIP_IMAGE_MIME_RE : FULL_IMAGE_MIME_RE;
    const formatError =
      format === 'clip' ? t.errors.storageInvalidClipFormat : t.errors.storageInvalidImageFormat;
    const normalized = await normalizeImageFileForRules(file, allowedImageRegex, formatError);
    uploadFile = normalized.file;
    uploadMime = normalized.mimeType;
  }

  // Try Firebase Storage first if configured; gracefully fall back to compressed Data URL for images
  // on Spark plan projects where Firebase Storage bucket is not provisioned without Blaze billing.
  if (storage) {
    try {
      const folder = format === 'clip' ? 'clips' : 'posts';
      const safeName = sanitizeFileName(uploadFile.name);
      const storagePath = `${folder}/${userId}/${itemId}/${Date.now()}_${safeName}`;
      const storageRef = ref(storage, storagePath);

      const uploadTask = uploadBytesResumable(storageRef, uploadFile, {
        contentType: uploadMime,
      });
      await uploadTaskWithStallDetection(uploadTask, onProgress);
      const downloadUrl = await getDownloadURL(storageRef);
      return { downloadUrl, storagePath, usedInlineFallback: false };
    } catch {
      if (isAllowedVideo) {
        throw new Error(t.errors.storageVideoRequiresBlaze);
      }
    }
  } else if (isAllowedVideo) {
    throw new Error(t.errors.storageVideoRequiresBlaze);
  }

  try {
    const compressedUrl = await compressImageToDataUrl(uploadFile, {
      maxDimension: 1280,
      maxDataUrlLength: 520_000,
      initialQuality: 0.84,
    });
    onProgress?.(100);
    return {
      downloadUrl: compressedUrl,
      usedInlineFallback: true,
    };
  } catch {
    throw new Error(t.errors.storageImageSizeExceeded);
  }
}

export async function uploadUserAvatar(
  userId: string,
  file: File
): Promise<UploadedMediaResult> {
  const t = getTranslations();
  if (auth?.currentUser && !isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.storageAvatarRequiresVerified);
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    throw new Error(t.errors.storageImageSizeExceeded);
  }
  const normalized = await normalizeImageFileForRules(
    file,
    FULL_IMAGE_MIME_RE,
    t.errors.storageInvalidImageFormat
  );

  if (storage) {
    try {
      const safeName = sanitizeFileName(normalized.file.name);
      const storagePath = `users/${userId}/avatar/${Date.now()}_${safeName}`;
      const storageRef = ref(storage, storagePath);

      await uploadWithTimeout(
        uploadBytes(storageRef, normalized.file, { contentType: normalized.mimeType }),
        STORAGE_UPLOAD_TIMEOUT_MS
      );
      const downloadUrl = await getDownloadURL(storageRef);
      return { downloadUrl, storagePath, usedInlineFallback: false };
    } catch {
      // Fall back to compressed avatar Data URL stored safely in Firestore
    }
  }

  try {
    const compressedAvatar = await compressImageToDataUrl(normalized.file, {
      maxDimension: 400,
      maxDataUrlLength: 190_000,
      initialQuality: 0.82,
    });
    return {
      downloadUrl: compressedAvatar,
      usedInlineFallback: true,
    };
  } catch {
    throw new Error(t.errors.storageImageSizeExceeded);
  }
}

export async function uploadStudioSegmentMedia(params: {
  userId: string;
  clipId: string;
  segmentId: string;
  file: File;
  inlineLimitBytes?: number;
  onProgress?: (percent: number) => void;
}): Promise<UploadedMediaResult> {
  const t = getTranslations();
  if (auth?.currentUser && !isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.storageRequiresVerifiedEmail);
  }

  const { userId, clipId, segmentId, file, inlineLimitBytes = 72_000, onProgress } = params;
  const inferredVideoMime = inferVideoMimeType(file.name, file.type);
  const isAllowedVideo = VIDEO_MIME_RE.test(inferredVideoMime);

  if (file.size <= 0 || file.size > MAX_CLIP_BYTES) {
    throw new Error(
      isAllowedVideo ? t.errors.storageClipSizeExceeded : t.errors.storageImageSizeExceeded
    );
  }

  let uploadFile = file;
  let uploadMime = inferredVideoMime;

  if (!isAllowedVideo) {
    const normalized = await normalizeImageFileForRules(
      file,
      CLIP_IMAGE_MIME_RE,
      t.errors.storageInvalidClipFormat
    );
    uploadFile = normalized.file;
    uploadMime = normalized.mimeType;
  }

  if (storage) {
    try {
      const safeName = sanitizeFileName(uploadFile.name);
      const storagePath = `clips/${userId}/${clipId}/${segmentId}_${Date.now()}_${safeName}`;
      const storageRef = ref(storage, storagePath);
      const uploadTask = uploadBytesResumable(storageRef, uploadFile, {
        contentType: uploadMime,
      });
      await uploadTaskWithStallDetection(uploadTask, onProgress);
      const downloadUrl = await getDownloadURL(storageRef);
      return { downloadUrl, storagePath, usedInlineFallback: false };
    } catch {
      if (isAllowedVideo) {
        throw new Error(t.errors.storageVideoRequiresBlaze);
      }
    }
  } else if (isAllowedVideo) {
    throw new Error(t.errors.storageVideoRequiresBlaze);
  }

  try {
    const compressedUrl = await compressImageToDataUrl(uploadFile, {
      maxDimension: 900,
      maxDataUrlLength: inlineLimitBytes,
      initialQuality: 0.78,
    });
    onProgress?.(100);
    return {
      downloadUrl: compressedUrl,
      usedInlineFallback: true,
    };
  } catch {
    throw new Error(t.errors.storageImageSizeExceeded);
  }
}

export async function uploadMomentMedia(params: {
  userId: string;
  momentId: string;
  mediaKind: 'photo' | 'video';
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<UploadedMediaResult> {
  const t = getTranslations();
  if (auth?.currentUser && !isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.storageRequiresVerifiedEmail);
  }

  const { userId, momentId, mediaKind, file, onProgress } = params;
  const maxBytes = mediaKind === 'video' ? MAX_CLIP_BYTES : MAX_IMAGE_BYTES;

  if (file.size <= 0 || file.size > maxBytes) {
    throw new Error(
      mediaKind === 'video'
        ? t.errors.storageClipSizeExceeded
        : t.errors.storageImageSizeExceeded
    );
  }

  const inferredVideoMime = inferVideoMimeType(file.name, file.type);
  const isAllowedVideo = VIDEO_MIME_RE.test(inferredVideoMime);

  if (mediaKind === 'video' && !isAllowedVideo) {
    throw new Error(t.errors.storageInvalidClipFormat);
  }

  let uploadFile = file;
  let uploadMime = inferredVideoMime;

  if (mediaKind === 'photo') {
    const normalized = await normalizeImageFileForRules(
      file,
      CLIP_IMAGE_MIME_RE,
      t.errors.storageInvalidImageFormat
    );
    uploadFile = normalized.file;
    uploadMime = normalized.mimeType;
  }

  if (storage) {
    try {
      const safeName = sanitizeFileName(uploadFile.name);
      const storagePath = `moments/${userId}/${momentId}/${Date.now()}_${safeName}`;
      const storageRef = ref(storage, storagePath);

      const uploadTask = uploadBytesResumable(storageRef, uploadFile, {
        contentType: uploadMime,
      });
      await uploadTaskWithStallDetection(uploadTask, onProgress);
      const downloadUrl = await getDownloadURL(storageRef);
      return { downloadUrl, storagePath, usedInlineFallback: false };
    } catch {
      if (mediaKind === 'video') {
        throw new Error(t.errors.storageVideoRequiresBlaze);
      }
    }
  } else if (mediaKind === 'video') {
    throw new Error(t.errors.storageVideoRequiresBlaze);
  }

  try {
    const compressedUrl = await compressImageToDataUrl(uploadFile, {
      maxDimension: 1280,
      maxDataUrlLength: 520_000,
      initialQuality: 0.84,
    });
    onProgress?.(100);
    return {
      downloadUrl: compressedUrl,
      usedInlineFallback: true,
    };
  } catch {
    throw new Error(t.errors.storageImageSizeExceeded);
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read audio blob'));
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

const MAX_DM_MEDIA_BYTES = 35 * 1024 * 1024;

export async function prepareDirectMessageMediaBlob(params: {
  mediaKind: 'image' | 'video' | 'audio';
  file: Blob;
}): Promise<{ blob: Blob; mimeType: string }> {
  const { mediaKind, file } = params;
  const t = getTranslations();
  if (file.size <= 0 || file.size > MAX_DM_MEDIA_BYTES) {
    throw new Error(
      mediaKind === 'video'
        ? t.errors.storageClipSizeExceeded
        : t.errors.storageImageSizeExceeded
    );
  }

  const rawName = file instanceof File ? file.name : '';
  const inferredImgMime = mediaKind === 'image' ? inferImageMimeType(rawName, file.type) : '';
  const inferredVidMime = mediaKind === 'video' ? inferVideoMimeType(rawName, file.type) : '';
  const mime =
    mediaKind === 'image'
      ? inferredImgMime
      : mediaKind === 'video'
      ? inferredVidMime
      : file.type || '';

  let workingBlob: Blob = file;
  let effectiveMime = mime;

  if (mediaKind === 'image') {
    if (file instanceof File) {
      const normalized = await normalizeImageFileForRules(
        file,
        FULL_IMAGE_MIME_RE,
        t.errors.storageInvalidImageFormat
      );
      workingBlob = normalized.file;
      effectiveMime = normalized.mimeType;
    } else if (!FULL_IMAGE_MIME_RE.test(mime)) {
      throw new Error(t.errors.storageInvalidImageFormat);
    }
  } else if (mediaKind === 'video') {
    if (!VIDEO_MIME_RE.test(mime)) {
      throw new Error(t.errors.storageInvalidClipFormat);
    }
  } else if (mediaKind === 'audio') {
    if (mime && !AUDIO_MIME_RE.test(mime)) {
      throw new Error(t.errors.messagingSendError);
    }
  }

  if (mediaKind === 'image' && effectiveMime !== 'image/gif' && workingBlob.size > 320_000) {
    try {
      const dataUrl = await compressImageToDataUrl(
        workingBlob instanceof File
          ? workingBlob
          : new File([workingBlob], 'photo.jpg', { type: effectiveMime || 'image/jpeg' }),
        {
          maxDimension: 1440,
          maxDataUrlLength: 420_000,
          initialQuality: 0.85,
        }
      );
      const res = await fetch(dataUrl);
      const compressedBlob = await res.blob();
      return {
        blob: compressedBlob,
        mimeType: compressedBlob.type || 'image/webp',
      };
    } catch {
      // Keep original file if canvas compression is unavailable
    }
  }

  const finalMime =
    effectiveMime ||
    (mediaKind === 'audio'
      ? 'audio/webm'
      : mediaKind === 'video'
      ? 'video/mp4'
      : 'image/jpeg');

  return { blob: workingBlob, mimeType: finalMime };
}

export async function uploadDirectMessageMedia(params: {
  userId: string;
  conversationId: string;
  mediaKind: 'image' | 'video' | 'audio';
  file: Blob;
  originalMimeType?: string;
  isEncrypted?: boolean;
  fileName?: string;
  onProgress?: (percent: number) => void;
}): Promise<UploadedMediaResult> {
  const t = getTranslations();
  if (auth?.currentUser && !isAccountVerified(auth.currentUser)) {
    throw new Error(t.errors.storageRequiresVerifiedEmail);
  }

  const {
    userId,
    conversationId,
    mediaKind,
    file,
    originalMimeType,
    isEncrypted,
    fileName,
    onProgress,
  } = params;

  if (file.size <= 0 || file.size > MAX_DM_MEDIA_BYTES) {
    throw new Error(
      mediaKind === 'video'
        ? t.errors.storageClipSizeExceeded
        : t.errors.storageImageSizeExceeded
    );
  }

  const rawName = fileName || (file instanceof File ? file.name : '');
  const mime =
    originalMimeType ||
    (mediaKind === 'image'
      ? inferImageMimeType(rawName, file.type)
      : mediaKind === 'video'
      ? inferVideoMimeType(rawName, file.type)
      : file.type) ||
    '';
  if (!isEncrypted) {
    const isAllowedImage = FULL_IMAGE_MIME_RE.test(mime);
    const isAllowedVideo = VIDEO_MIME_RE.test(mime);
    const isAllowedAudio = AUDIO_MIME_RE.test(mime);

    if (mediaKind === 'image' && !isAllowedImage) {
      throw new Error(t.errors.storageInvalidImageFormat);
    }
    if (mediaKind === 'video' && !isAllowedVideo) {
      throw new Error(t.errors.storageInvalidClipFormat);
    }
    if (mediaKind === 'audio' && mime && !isAllowedAudio) {
      throw new Error(t.errors.messagingSendError);
    }
  }

  const effectiveMime = isEncrypted
    ? 'application/octet-stream'
    : mime ||
      (mediaKind === 'audio'
        ? 'audio/webm'
        : mediaKind === 'video'
        ? 'video/mp4'
        : 'image/jpeg');

  if (storage) {
    try {
      const defaultExt = isEncrypted
        ? 'enc'
        : mediaKind === 'audio'
        ? 'webm'
        : mediaKind === 'video'
        ? 'mp4'
        : 'jpg';
      const safeName = sanitizeFileName(
        fileName || (file instanceof File ? file.name : `dm_${mediaKind}.${defaultExt}`)
      );
      const storagePath = `messages/${userId}/${conversationId}/${Date.now()}_${safeName}`;
      const storageRef = ref(storage, storagePath);
      const uploadTask = uploadBytesResumable(storageRef, file, {
        contentType: effectiveMime,
      });
      await uploadTaskWithStallDetection(uploadTask, onProgress);
      const downloadUrl = await getDownloadURL(storageRef);
      return { downloadUrl, storagePath, usedInlineFallback: false };
    } catch {
      if (mediaKind === 'video') {
        throw new Error(t.errors.storageVideoRequiresBlaze);
      }
    }
  } else if (mediaKind === 'video') {
    throw new Error(t.errors.storageVideoRequiresBlaze);
  }

  if (mediaKind === 'image') {
    if (isEncrypted) {
      const dataUrl = await blobToDataUrl(file);
      if (dataUrl.length > 570_000) {
        throw new Error(t.errors.storageImageSizeExceeded);
      }
      onProgress?.(100);
      return {
        downloadUrl: dataUrl,
        usedInlineFallback: true,
      };
    }
    const imageFile =
      file instanceof File
        ? file
        : new File([file], rawName || 'photo.jpg', { type: effectiveMime });
    try {
      const compressedUrl = await compressImageToDataUrl(imageFile, {
        maxDimension: 1200,
        maxDataUrlLength: 480_000,
        initialQuality: 0.82,
      });
      onProgress?.(100);
      return {
        downloadUrl: compressedUrl,
        usedInlineFallback: true,
      };
    } catch {
      throw new Error(t.errors.storageImageSizeExceeded);
    }
  }

  if (mediaKind === 'audio') {
    const dataUrl = await blobToDataUrl(file);
    if (dataUrl.length > 570_000) {
      throw new Error(t.errors.storageVideoRequiresBlaze);
    }
    onProgress?.(100);
    return {
      downloadUrl: dataUrl,
      usedInlineFallback: true,
    };
  }

  throw new Error(t.errors.storageVideoRequiresBlaze);
}



