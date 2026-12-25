import {
  StudioAspectRatio,
  StudioFilterPreset,
  StudioMediaSegment,
  StudioPhotoAnimation,
  StudioStickerCategory,
  StudioTextFontStyle,
  StudioTextLayer,
  StudioTextShadowStyle,
  VibeMood,
} from '../types/vibe';

export interface StudioDraftSegment extends StudioMediaSegment {
  localFile?: File;
}

export interface TimelineSlot {
  segment: StudioDraftSegment;
  index: number;
  startAt: number;
  endAt: number;
  effectiveDuration: number;
}

export interface StickerCatalogItem {
  id: string;
  category: StudioStickerCategory;
  glyph: string;
  label: string;
  mood?: VibeMood;
}

export const STICKER_CATALOG: StickerCatalogItem[] = [
  // Emoji
  { id: 'em-sparkle', category: 'emoji', glyph: '✨', label: 'Sparkles' },
  { id: 'em-moon', category: 'emoji', glyph: '🌙', label: 'Night Moon' },
  { id: 'em-camera', category: 'emoji', glyph: '📸', label: 'Snapshot' },
  { id: 'em-coffee', category: 'emoji', glyph: '☕', label: 'Cozy Cup' },
  { id: 'em-headphones', category: 'emoji', glyph: '🎧', label: 'Listening' },
  { id: 'em-film', category: 'emoji', glyph: '🎞️', label: 'Film Frame' },
  { id: 'em-leaf', category: 'emoji', glyph: '🌿', label: 'Calm Leaf' },
  { id: 'em-heart', category: 'emoji', glyph: '💜', label: 'Violet Heart' },
  { id: 'em-fire', category: 'emoji', glyph: '🔥', label: 'Energy' },
  { id: 'em-sun', category: 'emoji', glyph: '☀️', label: 'Sunbeam' },
  { id: 'em-star', category: 'emoji', glyph: '🌟', label: 'Starburst' },
  { id: 'em-butterfly', category: 'emoji', glyph: '🦋', label: 'Butterfly' },
  { id: 'em-wave', category: 'emoji', glyph: '🌊', label: 'Ocean Wave' },
  { id: 'em-blossom', category: 'emoji', glyph: '🌸', label: 'Blossom' },
  { id: 'em-bolt', category: 'emoji', glyph: '⚡', label: 'Lightning' },
  { id: 'em-disco', category: 'emoji', glyph: '🪩', label: 'Disco Glow' },

  // Mood
  { id: 'mood-calm', category: 'mood', glyph: '😌', label: 'Calm', mood: 'Chill' },
  { id: 'mood-dreamy', category: 'mood', glyph: '☁️', label: 'Dreamy', mood: 'Dreamy' },
  { id: 'mood-creative', category: 'mood', glyph: '🎨', label: 'Creative', mood: 'Creative' },
  { id: 'mood-cozy', category: 'mood', glyph: '🕯️', label: 'Cozy', mood: 'Cozy' },
  { id: 'mood-cosmic', category: 'mood', glyph: '💫', label: 'Cosmic', mood: 'Dreamy' },
  { id: 'mood-happy', category: 'mood', glyph: '😊', label: 'Happy', mood: 'Happy' },
  { id: 'mood-chill', category: 'mood', glyph: '🧊', label: 'Chill', mood: 'Chill' },
  { id: 'mood-pastel', category: 'mood', glyph: '🍡', label: 'Pastel', mood: 'Cozy' },
  { id: 'mood-mint', category: 'mood', glyph: '🌱', label: 'Mint Fresh', mood: 'Creative' },
  { id: 'mood-random', category: 'mood', glyph: '🎲', label: 'Spontaneous', mood: 'Random' },
  { id: 'mood-warmth', category: 'mood', glyph: '🫶', label: 'Warmth' },
  { id: 'mood-focus', category: 'mood', glyph: '🎧', label: 'Deep Focus' },
  { id: 'mood-night', category: 'mood', glyph: '🌌', label: 'Late Night' },
  { id: 'mood-morning', category: 'mood', glyph: '🌅', label: 'Golden Hour' },

  // Decorative
  { id: 'dec-orbit', category: 'decorative', glyph: '✦', label: 'North Star' },
  { id: 'dec-ring', category: 'decorative', glyph: '◎', label: 'Focus Ring' },
  { id: 'dec-wave', category: 'decorative', glyph: '〰️', label: 'Soft Wave' },
  { id: 'dec-prism', category: 'decorative', glyph: '❖', label: 'Prism' },
  { id: 'dec-corner', category: 'decorative', glyph: '⌜⌟', label: 'Viewfinder' },
  { id: 'dec-note', category: 'decorative', glyph: '♫', label: 'Melody' },
  { id: 'dec-twinkle', category: 'decorative', glyph: '✧', label: 'Twinkle' },
  { id: 'dec-diamond', category: 'decorative', glyph: '◈', label: 'Diamond' },
  { id: 'dec-halo', category: 'decorative', glyph: '❂', label: 'Solar Halo' },
  { id: 'dec-arrow', category: 'decorative', glyph: '➤', label: 'Pointer' },
  { id: 'dec-frame', category: 'decorative', glyph: '⌜ ⌝', label: 'Top Frame' },
  { id: 'dec-flora', category: 'decorative', glyph: '✿', label: 'Flora' },
  { id: 'dec-ripple', category: 'decorative', glyph: '≈', label: 'Ripple' },
  { id: 'dec-spark', category: 'decorative', glyph: '✵', label: 'Starburst' },

  // Vibely Creator Tags
  { id: 'vb-vibely', category: 'vibely', glyph: 'VIBELY', label: 'Vibely Tag' },
  { id: 'vb-new', category: 'vibely', glyph: 'NEW', label: 'New Drop' },
  { id: 'vb-part1', category: 'vibely', glyph: 'PART 1', label: 'Part 1' },
  { id: 'vb-follow', category: 'vibely', glyph: 'FOLLOW', label: 'Follow' },
  { id: 'vb-protip', category: 'vibely', glyph: 'PRO TIP', label: 'Pro Tip' },
  { id: 'vb-quiet', category: 'vibely', glyph: 'QUIET HOUR', label: 'Quiet Hour' },
  { id: 'vb-studio', category: 'vibely', glyph: 'CLIP STUDIO', label: 'Clip Studio' },
  { id: 'vb-check', category: 'vibely', glyph: 'VIBE CHECK', label: 'Vibe Check' },
  { id: 'vb-bts', category: 'vibely', glyph: 'BEHIND SCENES', label: 'Behind Scenes' },
  { id: 'vb-moodboard', category: 'vibely', glyph: 'MOOD BOARD', label: 'Mood Board' },
  { id: 'vb-daily', category: 'vibely', glyph: 'DAILY VIBE', label: 'Daily Vibe' },
  { id: 'vb-soundon', category: 'vibely', glyph: 'SOUND ON', label: 'Sound On' },
];

export const TEXT_COLOR_PRESETS = [
  '#F8FAFC',
  '#B8A9FF',
  '#8CC8FF',
  '#6EE7B7',
  '#FDE68A',
  '#FDA4AF',
  '#0B1121',
];

export interface StudioFilterPresetDefinition {
  id: StudioFilterPreset;
  css: string;
  swatchGradient: string;
}

export const STUDIO_FILTER_PRESETS: StudioFilterPresetDefinition[] = [
  { id: 'none', css: '', swatchGradient: 'from-slate-500/40 to-slate-700/60' },
  {
    id: 'vivid',
    css: 'contrast(1.12) saturate(1.38) brightness(1.04)',
    swatchGradient: 'from-violet-500/70 to-sky-400/70',
  },
  {
    id: 'warm',
    css: 'sepia(0.22) saturate(1.18) brightness(1.04)',
    swatchGradient: 'from-amber-400/70 to-orange-500/70',
  },
  {
    id: 'cool',
    css: 'hue-rotate(12deg) saturate(1.1) contrast(1.06)',
    swatchGradient: 'from-cyan-400/70 to-indigo-600/70',
  },
  {
    id: 'noir',
    css: 'grayscale(1) contrast(1.24) brightness(0.96)',
    swatchGradient: 'from-zinc-200/70 to-zinc-900/90',
  },
  {
    id: 'cinema',
    css: 'contrast(1.16) saturate(0.9) brightness(0.95)',
    swatchGradient: 'from-teal-500/70 to-slate-900/80',
  },
  {
    id: 'vintage',
    css: 'sepia(0.36) contrast(0.94) brightness(1.04) saturate(0.88)',
    swatchGradient: 'from-amber-200/70 to-stone-700/80',
  },
  {
    id: 'fade',
    css: 'contrast(0.85) brightness(1.08) saturate(0.85)',
    swatchGradient: 'from-indigo-200/60 to-slate-500/70',
  },
];

export function buildSegmentFilterCss(segment?: StudioMediaSegment | null): string | undefined {
  if (!segment) return undefined;
  const parts: string[] = [];
  const preset = segment.filterPreset && segment.filterPreset !== 'none'
    ? STUDIO_FILTER_PRESETS.find((p) => p.id === segment.filterPreset)?.css
    : '';
  if (preset) parts.push(preset);

  const b = segment.brightness ?? 1;
  const c = segment.contrast ?? 1;
  const s = segment.saturation ?? 1;
  if (Math.abs(b - 1) > 0.01) parts.push(`brightness(${b.toFixed(2)})`);
  if (Math.abs(c - 1) > 0.01) parts.push(`contrast(${c.toFixed(2)})`);
  if (Math.abs(s - 1) > 0.01) parts.push(`saturate(${s.toFixed(2)})`);

  return parts.length > 0 ? parts.join(' ') : undefined;
}

export function getTextShadowCss(shadowStyle?: StudioTextShadowStyle, color?: string): string {
  switch (shadowStyle) {
    case 'none':
      return 'none';
    case 'hard':
      return '0 2px 0 rgba(2,6,23,0.92), 0 4px 12px rgba(2,6,23,0.85)';
    case 'neon':
      return `0 0 12px ${color || '#A78BFA'}CC, 0 2px 10px rgba(2,6,23,0.85)`;
    case 'soft':
    default:
      return '0 2px 10px rgba(2,6,23,0.72)';
  }
}

export function buildTextLayerStyleProps(layer: StudioTextLayer): {
  opacity: number;
  textAlign: 'left' | 'center' | 'right';
  textShadow: string;
  letterSpacing: string;
  textTransform: 'uppercase' | 'none';
  rotation: number;
} {
  const letterSpacing =
    layer.letterSpacing === 'tight'
      ? '-0.03em'
      : layer.letterSpacing === 'wide'
        ? '0.14em'
        : 'normal';
  const rotation =
    typeof layer.rotation === 'number' && Number.isFinite(layer.rotation)
      ? Math.min(45, Math.max(-45, Math.round(layer.rotation)))
      : 0;

  return {
    opacity: typeof layer.opacity === 'number' ? Math.min(1, Math.max(0.1, layer.opacity)) : 1,
    textAlign: layer.textAlign ?? 'center',
    textShadow:
      layer.bgStyle === 'none'
        ? getTextShadowCss(layer.shadowStyle, layer.color)
        : layer.shadowStyle === 'neon'
          ? getTextShadowCss('neon', layer.color)
          : 'none',
    letterSpacing,
    textTransform: layer.uppercase ? 'uppercase' : 'none',
    rotation,
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.trim().replace(/^#/, '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return `rgba(12, 18, 36, ${Math.min(1, Math.max(0.1, alpha)).toFixed(2)})`;
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const clampedAlpha = Math.min(1, Math.max(0.1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clampedAlpha.toFixed(2)})`;
}

export function formatStudioTime(seconds: number, withTenths = false): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  if (!withTenths) {
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  const tenths = Math.floor((safe % 1) * 10);
  return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function computeStudioTimeline(segments: StudioDraftSegment[]): {
  slots: TimelineSlot[];
  totalDuration: number;
} {
  let cursor = 0;
  const slots: TimelineSlot[] = segments.map((segment, index) => {
    const rawDur = Math.max(0.5, Number(segment.durationSeconds) || 3);
    const rate =
      segment.kind === 'video'
        ? Math.min(2, Math.max(0.25, Number(segment.playbackRate ?? 1)))
        : 1;
    let eff = rawDur;
    if (segment.kind === 'video') {
      const trimStart = Math.max(0, Number(segment.trimStart ?? 0));
      const trimEnd =
        segment.trimEnd !== undefined
          ? Math.max(trimStart + 0.5, Math.min(rawDur, Number(segment.trimEnd)))
          : rawDur;
      eff = Math.max(0.5, Number(((trimEnd - trimStart) / rate).toFixed(2)));
    }
    const slot: TimelineSlot = {
      segment,
      index,
      startAt: Number(cursor.toFixed(2)),
      endAt: Number((cursor + eff).toFixed(2)),
      effectiveDuration: eff,
    };
    cursor += eff;
    return slot;
  });

  return {
    slots,
    totalDuration: Number(Math.max(slots.length > 0 ? cursor : 15, 0.5).toFixed(2)),
  };
}

export function findActiveTimelineSlot(
  slots: TimelineSlot[],
  currentTime: number
): {
  slot: TimelineSlot | null;
  localTime: number;
  progress: number;
} {
  if (slots.length === 0) {
    return { slot: null, localTime: 0, progress: 0 };
  }
  const clamped = Math.max(0, currentTime);
  const found =
    slots.find((s) => clamped >= s.startAt && clamped < s.endAt) ??
    slots[slots.length - 1];
  const localTime = Math.max(0, Math.min(found.effectiveDuration, clamped - found.startAt));
  const progress =
    found.effectiveDuration > 0
      ? Math.min(1, Math.max(0, localTime / found.effectiveDuration))
      : 0;
  return { slot: found, localTime, progress };
}

export function getAspectRatioClass(ratio?: StudioAspectRatio): string {
  switch (ratio) {
    case '4:5':
      return 'aspect-[4/5]';
    case '1:1':
      return 'aspect-square';
    case '16:9':
      return 'aspect-video';
    case '9:16':
    default:
      return 'aspect-[9/16]';
  }
}

export function getTextFontClass(fontStyle: StudioTextFontStyle): string {
  switch (fontStyle) {
    case 'display':
      return 'font-display font-bold tracking-tight';
    case 'serif':
      return 'font-serif font-semibold';
    case 'mono':
      return 'font-mono-tabular font-semibold tracking-tight';
    case 'handwritten':
      return 'italic font-medium tracking-wide';
    case 'sans':
    default:
      return 'font-sans font-semibold';
  }
}

export function computeSegmentMediaTransform(params: {
  segment: StudioMediaSegment;
  progress: number;
  localTime: number;
  reducedMotion?: boolean;
}): {
  transform: string;
  opacity: number;
} {
  const { segment, progress, localTime, reducedMotion } = params;
  const baseZoom = Math.max(1, Math.min(2.5, segment.cropZoom ?? 1));
  const offsetX = ((segment.cropX ?? 50) - 50) * -0.45;
  const offsetY = ((segment.cropY ?? 50) - 50) * -0.45;
  const rotDeg = segment.rotation ?? 0;
  const scaleXSign = segment.flipH ? -1 : 1;

  let animScale = 1;
  let animTranslateX = 0;
  let animTranslateY = 0;

  if (!reducedMotion && segment.kind === 'image') {
    const anim: StudioPhotoAnimation = segment.animation ?? 'none';
    if (anim === 'ken-burns-in') {
      animScale = 1 + progress * 0.12;
    } else if (anim === 'ken-burns-out') {
      animScale = 1.12 - progress * 0.12;
    } else if (anim === 'pan-left') {
      animScale = 1.08;
      animTranslateX = 3 - progress * 6;
    } else if (anim === 'pan-right') {
      animScale = 1.08;
      animTranslateX = -3 + progress * 6;
    }
  }

  let opacity = 1;
  const transDur = Math.max(0.15, Math.min(1.5, segment.transitionDuration ?? 0.35));
  if (!reducedMotion && segment.transition && segment.transition !== 'cut' && localTime < transDur) {
    const tNorm = Math.min(1, Math.max(0, localTime / transDur));
    opacity = 0.2 + tNorm * 0.8;
    if (segment.transition === 'slide-left') {
      animTranslateX += (1 - tNorm) * 14;
    } else if (segment.transition === 'slide-up') {
      animTranslateY += (1 - tNorm) * 14;
    } else if (segment.transition === 'zoom-fade') {
      animScale *= 0.94 + tNorm * 0.06;
    }
  }

  const totalScale = Number((baseZoom * animScale).toFixed(3));
  const totalX = Number((offsetX + animTranslateX).toFixed(2));
  const totalY = Number((offsetY + animTranslateY).toFixed(2));
  const scalePart =
    scaleXSign < 0
      ? `scale(${(-totalScale).toFixed(3)}, ${totalScale.toFixed(3)})`
      : `scale(${totalScale})`;
  const rotatePart = rotDeg !== 0 ? ` rotate(${rotDeg}deg)` : '';

  return {
    transform: `translate(${totalX}%, ${totalY}%) ${scalePart}${rotatePart}`,
    opacity: Number(opacity.toFixed(2)),
  };
}

export interface StudioParsedCueLine {
  lineIndex: number;
  seconds: number;
  timeLabel: string;
  text: string;
}

export function parseCaptionCuesWithLineIndex(raw: string): StudioParsedCueLine[] {
  const lines = raw.split(/\r?\n/);
  const result: StudioParsedCueLine[] = [];
  lines.forEach((line, lineIndex) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const match = trimmed.match(/^\[(\d{1,2}):(\d{2})\]\s*(.+)$/);
    if (match) {
      const mins = Number(match[1]);
      const secs = Number(match[2]);
      const seconds = mins * 60 + secs;
      result.push({
        lineIndex,
        seconds,
        timeLabel: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
        text: match[3].trim(),
      });
    }
  });
  return result.sort((a, b) => a.seconds - b.seconds);
}

export function autoTimeCaptionLines(rawScript: string, totalDuration: number): string {
  const rawLines = rawScript
    .split(/\r?\n/)
    .map((line) => line.replace(/^\[\d{1,2}:\d{2}\]\s*/, '').trim())
    .filter(Boolean);
  if (rawLines.length === 0) return rawScript;
  const safeDuration = Math.max(2, totalDuration);
  const step = safeDuration / rawLines.length;
  return rawLines
    .map((text, idx) => `[${formatStudioTime(Math.floor(idx * step))}] ${text}`)
    .join('\n');
}

export function captureVideoElementFrame(videoEl: HTMLVideoElement): {
  dataUrl: string;
  file: File | null;
} | null {
  try {
    const width = videoEl.videoWidth || 720;
    const height = videoEl.videoHeight || 1280;
    if (!width || !height) return null;
    const maxDim = 720;
    const scale = Math.min(1, maxDim / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);

    const parts = dataUrl.split(',');
    const byteString = atob(parts[1] || '');
    const bytes = new Uint8Array(byteString.length);
    for (let i = 0; i < byteString.length; i += 1) {
      bytes[i] = byteString.charCodeAt(i);
    }
    const file = new File([bytes], `cover-frame-${Date.now()}.jpg`, {
      type: 'image/jpeg',
    });
    return { dataUrl, file };
  } catch {
    return null;
  }
}

export async function probeImageDimensions(file: File): Promise<{
  width: number;
  height: number;
}> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ width: 1080, height: 1920 });
    };
    img.src = url;
  });
}

export function getAspectDimensions(ratio?: StudioAspectRatio): {
  width: number;
  height: number;
} {
  switch (ratio) {
    case '4:5':
      return { width: 864, height: 1080 };
    case '1:1':
      return { width: 1080, height: 1080 };
    case '16:9':
      return { width: 1280, height: 720 };
    case '9:16':
    default:
      return { width: 720, height: 1280 };
  }
}

export function computeTextAnimationStyle(
  animation: StudioTextLayer['animation'] | undefined,
  elapsedSec: number,
  reducedMotion?: boolean
): {
  opacityFactor: number;
  scale: number;
  translateYpx: number;
} {
  if (reducedMotion || !animation || animation === 'none') {
    return { opacityFactor: 1, scale: 1, translateYpx: 0 };
  }
  const dur = 0.36;
  const t = Math.min(1, Math.max(0, elapsedSec / dur));
  const eased = 1 - Math.pow(1 - t, 3);

  if (animation === 'fade') {
    return { opacityFactor: eased, scale: 1, translateYpx: 0 };
  }
  if (animation === 'pop') {
    const overshot = t < 0.7 ? 0.72 + (t / 0.7) * 0.36 : 1.08 - ((t - 0.7) / 0.3) * 0.08;
    return {
      opacityFactor: Math.min(1, t * 2.2),
      scale: Number(overshot.toFixed(3)),
      translateYpx: 0,
    };
  }
  if (animation === 'slide-up') {
    return {
      opacityFactor: eased,
      scale: 1,
      translateYpx: Number(((1 - eased) * 18).toFixed(1)),
    };
  }
  return { opacityFactor: 1, scale: 1, translateYpx: 0 };
}

export function computeAudioFadeGain(
  currentTime: number,
  totalDuration: number,
  fadeInSeconds = 0,
  fadeOutSeconds = 0
): number {
  const safeDur = Math.max(0.5, totalDuration);
  const t = Math.min(safeDur, Math.max(0, currentTime));
  const fi = Math.max(0, Math.min(safeDur * 0.45, fadeInSeconds));
  const fo = Math.max(0, Math.min(safeDur * 0.45, fadeOutSeconds));

  let gain = 1;
  if (fi > 0.05 && t < fi) {
    gain = Math.min(gain, Math.max(0.05, t / fi));
  }
  if (fo > 0.05 && safeDur - t < fo) {
    gain = Math.min(gain, Math.max(0.05, (safeDur - t) / fo));
  }
  return Number(gain.toFixed(3));
}

