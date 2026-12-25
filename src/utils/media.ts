export function isVideoMediaUrl(url?: string, mimeType?: string): boolean {
  if (mimeType && mimeType.toLowerCase().startsWith('video/')) {
    return true;
  }
  if (!url) return false;
  const trimmed = url.trim().toLowerCase();
  if (trimmed.startsWith('data:video/')) {
    return true;
  }
  try {
    const cleanUrl = trimmed.split('?')[0].split('#')[0];
    return /\.(mp4|webm|mov|m4v|ogv)$/i.test(cleanUrl);
  } catch {
    return false;
  }
}

export function isImageMediaFile(file: { name?: string; type?: string }): boolean {
  if (file.type && /^image\//i.test(file.type)) {
    return true;
  }
  if (!file.name) return false;
  return /\.(jpe?g|png|webp|avif|gif|heic|heif)$/i.test(file.name.trim());
}

export function inferImageMimeType(fileName?: string, mimeType?: string): string {
  const cleanType = (mimeType || '').split(';')[0].trim().toLowerCase();
  if (cleanType === 'image/jpg') return 'image/jpeg';
  if (cleanType.startsWith('image/')) return cleanType;
  const lower = (fileName || '').trim().toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.avif')) return 'image/avif';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.heic')) return 'image/heic';
  if (lower.endsWith('.heif')) return 'image/heif';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return '';
}

export function inferVideoMimeType(fileName?: string, mimeType?: string): string {
  const cleanType = (mimeType || '').split(';')[0].trim().toLowerCase();
  if (cleanType === 'video/mp4' || cleanType === 'video/webm' || cleanType === 'video/quicktime') {
    return cleanType;
  }
  if (cleanType === 'video/x-m4v' || cleanType === 'video/m4v') {
    return 'video/mp4';
  }
  const lower = (fileName || '').trim().toLowerCase();
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mp4') || lower.endsWith('.m4v')) return 'video/mp4';
  if (cleanType.startsWith('video/')) return cleanType;
  return '';
}

export interface VideoProbeResult {
  durationSeconds: number | null;
  rawDurationSeconds?: number | null;
  width?: number | null;
  height?: number | null;
  posterFile: File | null;
  posterDataUrl: string | null;
}

export async function probeVideoFile(file: File): Promise<VideoProbeResult> {
  if (typeof document === 'undefined' || !isVideoMediaUrl(file.name, file.type)) {
    return {
      durationSeconds: null,
      rawDurationSeconds: null,
      width: null,
      height: null,
      posterFile: null,
      posterDataUrl: null,
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const result = await new Promise<VideoProbeResult>((resolve) => {
      const video = document.createElement('video');
      let settled = false;

      const finish = (payload: VideoProbeResult) => {
        if (settled) return;
        settled = true;
        video.removeAttribute('src');
        video.load();
        resolve(payload);
      };

      const timeoutId = window.setTimeout(() => {
        finish({
          durationSeconds: null,
          rawDurationSeconds: null,
          width: null,
          height: null,
          posterFile: null,
          posterDataUrl: null,
        });
      }, 4500);

      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;

      video.onloadedmetadata = () => {
        const rawDuration = video.duration;
        const rawDurationSeconds =
          Number.isFinite(rawDuration) && rawDuration > 0
            ? Math.round(rawDuration)
            : null;
        const durationSeconds =
          rawDurationSeconds !== null
            ? Math.min(300, Math.max(1, rawDurationSeconds))
            : null;
        const width = video.videoWidth || null;
        const height = video.videoHeight || null;
        const seekTime =
          Number.isFinite(rawDuration) && rawDuration > 0
            ? Math.min(0.5, rawDuration * 0.25)
            : 0.2;
        try {
          video.currentTime = seekTime;
        } catch {
          window.clearTimeout(timeoutId);
          finish({
            durationSeconds,
            rawDurationSeconds,
            width,
            height,
            posterFile: null,
            posterDataUrl: null,
          });
        }
      };

      video.onseeked = () => {
        window.clearTimeout(timeoutId);
        const rawDuration = video.duration;
        const rawDurationSeconds =
          Number.isFinite(rawDuration) && rawDuration > 0
            ? Math.round(rawDuration)
            : null;
        const durationSeconds =
          rawDurationSeconds !== null
            ? Math.min(300, Math.max(1, rawDurationSeconds))
            : null;

        try {
          const width = video.videoWidth || 720;
          const height = video.videoHeight || 1280;
          const maxDim = 720;
          const scale = Math.min(1, maxDim / Math.max(width, height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(width * scale));
          canvas.height = Math.max(1, Math.round(height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            finish({
              durationSeconds,
              rawDurationSeconds,
              width: video.videoWidth || null,
              height: video.videoHeight || null,
              posterFile: null,
              posterDataUrl: null,
            });
            return;
          }
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const posterDataUrl = canvas.toDataURL('image/jpeg', 0.8);
          canvas.toBlob(
            (blob) => {
              const posterFile = blob
                ? new File([blob], 'clip-poster.jpg', { type: 'image/jpeg' })
                : null;
              finish({
                durationSeconds,
                rawDurationSeconds,
                width: video.videoWidth || null,
                height: video.videoHeight || null,
                posterFile,
                posterDataUrl,
              });
            },
            'image/jpeg',
            0.8
          );
        } catch {
          finish({
            durationSeconds,
            rawDurationSeconds,
            width: video.videoWidth || null,
            height: video.videoHeight || null,
            posterFile: null,
            posterDataUrl: null,
          });
        }
      };

      video.onerror = () => {
        window.clearTimeout(timeoutId);
        finish({
          durationSeconds: null,
          rawDurationSeconds: null,
          width: null,
          height: null,
          posterFile: null,
          posterDataUrl: null,
        });
      };

      video.src = objectUrl;
    });

    return result;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
