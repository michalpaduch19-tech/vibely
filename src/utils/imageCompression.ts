/**
 * Client-side Canvas image compression utility for VibeSpace.
 * Keeps compressed Data URLs safely below Firestore's 1 MB document limit
 * so photo posts, wallpapers, and avatars work 100% free on the Firebase Spark plan
 * even when Firebase Storage / Blaze billing is not enabled.
 */

export interface CompressedImageOptions {
  maxDimension: number;
  maxDataUrlLength: number;
  initialQuality?: number;
}

let cachedWebpEncodeSupported: boolean | null = null;

function supportsWebpEncoding(): boolean {
  if (cachedWebpEncodeSupported !== null) return cachedWebpEncodeSupported;
  if (typeof document === 'undefined') {
    cachedWebpEncodeSupported = false;
    return false;
  }
  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const out = probe.toDataURL('image/webp', 0.8);
    cachedWebpEncodeSupported = out.startsWith('data:image/webp;base64,');
  } catch {
    cachedWebpEncodeSupported = false;
  }
  return cachedWebpEncodeSupported;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // Image onload already succeeded; proceed with element dimensions
        }
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error('Failed to decode image file.'));
    img.src = src;
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

interface DecodedImageHandle {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

async function normalizeGraphicFileForDecode(file: File): Promise<File> {
  if (file.type && file.type.startsWith('image/')) return file;
  const nameLower = file.name.toLowerCase();
  let inferredType = '';
  if (nameLower.endsWith('.svg')) inferredType = 'image/svg+xml';
  else if (nameLower.endsWith('.png')) inferredType = 'image/png';
  else if (/\.(jpe?g|jfif|pjp|pjpeg)$/.test(nameLower)) inferredType = 'image/jpeg';
  else if (nameLower.endsWith('.webp')) inferredType = 'image/webp';
  else if (nameLower.endsWith('.gif')) inferredType = 'image/gif';
  else if (nameLower.endsWith('.bmp')) inferredType = 'image/bmp';
  else if (/\.(ico|cur)$/.test(nameLower)) inferredType = 'image/x-icon';
  else if (/\.tiff?$/.test(nameLower)) inferredType = 'image/tiff';
  else if (nameLower.endsWith('.avif')) inferredType = 'image/avif';
  else if (nameLower.endsWith('.heic')) inferredType = 'image/heic';
  else if (nameLower.endsWith('.heif')) inferredType = 'image/heif';

  if (!inferredType) {
    try {
      const headText = await file.slice(0, 512).text();
      if (/<svg[\s>]/i.test(headText)) {
        inferredType = 'image/svg+xml';
      }
    } catch {
      // Ignore snippet inspect failure
    }
  }

  return inferredType
    ? new File([file], file.name || 'image', { type: inferredType })
    : file;
}

async function decodeImageForCanvas(rawFile: File): Promise<DecodedImageHandle> {
  const file = await normalizeGraphicFileForDecode(rawFile);
  const isSvg =
    file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');

  if (!isSvg && typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: 'from-image',
      });
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => {
            try {
              bitmap.close();
            } catch {
              // Ignore cleanup errors
            }
          },
        };
      }
      bitmap.close();
    } catch {
      // Fall back to HTMLImageElement below
    }
  }

  let objectUrl: string | null = null;
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await loadImageElement(objectUrl);
    const w = img.naturalWidth || img.width || (isSvg ? 960 : 0);
    const h = img.naturalHeight || img.height || (isSvg ? 960 : 0);
    if (w <= 0 || h <= 0) {
      throw new Error('Decoded image has invalid dimensions.');
    }
    return {
      source: img,
      width: w,
      height: h,
      cleanup: () => {
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
          objectUrl = null;
        }
      },
    };
  } catch {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    const rawDataUrl = await fileToDataUrl(file);
    const img = await loadImageElement(rawDataUrl);
    const w = img.naturalWidth || img.width || (isSvg ? 960 : 0);
    const h = img.naturalHeight || img.height || (isSvg ? 960 : 0);
    if (w <= 0 || h <= 0) {
      throw new Error('Decoded image has invalid dimensions.');
    }
    return {
      source: img,
      width: w,
      height: h,
      cleanup: () => {},
    };
  }
}

export async function compressImageToDataUrl(
  file: File,
  options: CompressedImageOptions
): Promise<string> {
  const { maxDimension, maxDataUrlLength, initialQuality = 0.84 } = options;

  // Preserve small GIF/WebP/JPEG/PNG directly if already comfortably within bounds
  if (
    /^image\/(jpeg|png|webp|gif)$/i.test(file.type) &&
    file.size > 0 &&
    file.size * 1.38 <= maxDataUrlLength * 0.85
  ) {
    try {
      const direct = await fileToDataUrl(file);
      if (direct.length <= maxDataUrlLength && direct.startsWith('data:image/')) {
        return direct;
      }
    } catch {
      // Continue with canvas decode pipeline
    }
  }

  const decoded = await decodeImageForCanvas(file);
  try {
    let targetW = decoded.width || maxDimension;
    let targetH = decoded.height || maxDimension;
    const isSvg =
      file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');

    // Upscale tiny SVGs so vector chat wallpapers stay razor-sharp on screen
    if (isSvg && Math.max(targetW, targetH) < Math.min(maxDimension, 960)) {
      const upscaleTo = Math.min(maxDimension, 960);
      const ratio = upscaleTo / Math.max(targetW, targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    if (targetW > maxDimension || targetH > maxDimension) {
      const ratio = Math.min(maxDimension / targetW, maxDimension / targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }

    const mimeCandidates: ReadonlyArray<'image/webp' | 'image/jpeg'> = supportsWebpEncoding()
      ? ['image/webp', 'image/jpeg']
      : ['image/jpeg'];

    // Iteratively downscale & lower quality until Data URL fits target limit
    for (let scaleAttempt = 0; scaleAttempt < 4; scaleAttempt++) {
      const scaleFactor = Math.pow(0.78, scaleAttempt);
      const w = Math.max(48, Math.round(targetW * scaleFactor));
      const h = Math.max(48, Math.round(targetH * scaleFactor));
      canvas.width = w;
      canvas.height = h;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(decoded.source, 0, 0, w, h);

      for (const mime of mimeCandidates) {
        for (
          let q = initialQuality;
          q >= 0.44;
          q = Number((q - 0.12).toFixed(2))
        ) {
          const dataUrl = canvas.toDataURL(mime, q);
          if (
            dataUrl.startsWith(`data:${mime};base64,`) &&
            dataUrl.length <= maxDataUrlLength
          ) {
            return dataUrl;
          }
        }
      }
    }

    // Final aggressive passes for high-detail mobile photos
    for (const scale of [0.42, 0.3, 0.2, 0.14, 0.1]) {
      const fallbackW = Math.max(48, Math.round(targetW * scale));
      const fallbackH = Math.max(48, Math.round(targetH * scale));
      canvas.width = fallbackW;
      canvas.height = fallbackH;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, fallbackW, fallbackH);
      ctx.drawImage(decoded.source, 0, 0, fallbackW, fallbackH);
      for (const mime of mimeCandidates) {
        for (const quality of [0.5, 0.36]) {
          const finalUrl = canvas.toDataURL(mime, quality);
          if (
            finalUrl.startsWith(`data:${mime};base64,`) &&
            finalUrl.length <= maxDataUrlLength
          ) {
            return finalUrl;
          }
        }
      }
    }

    throw new Error('Compressed image still exceeds document size limit.');
  } finally {
    decoded.cleanup();
  }
}
