import { TranslationDictionary } from '../../i18n/types';
import { interpolate } from '../../i18n';
import {
  MomentCreativeBg,
  MomentDurationPreset,
  MomentSticker,
  MomentVisibility,
  VibeMoment,
} from '../../types/vibe';

export interface MomentBackdropTheme {
  id: MomentCreativeBg;
  containerBg: string;
  swatchBg: string;
  defaultTextColor: string;
  isLightSurface: boolean;
  accentHex: string;
  secondaryHex: string;
}

export const MOMENT_BACKDROP_THEMES: Record<MomentCreativeBg, MomentBackdropTheme> = {
  'midnight-aurora': {
    id: 'midnight-aurora',
    containerBg: 'linear-gradient(155deg, #070B16 0%, #141B38 55%, #0F2734 100%)',
    swatchBg: 'linear-gradient(135deg, #070B16 0%, #6D4AFF 65%, #6EE7B7 100%)',
    defaultTextColor: '#F8FAFC',
    isLightSurface: false,
    accentHex: '#6EE7B7',
    secondaryHex: '#6D4AFF',
  },
  'violet-silk': {
    id: 'violet-silk',
    containerBg: 'linear-gradient(150deg, #1E1348 0%, #3E239B 55%, #12162F 100%)',
    swatchBg: 'linear-gradient(135deg, #4C28DB 0%, #B8A9FF 100%)',
    defaultTextColor: '#F8FAFC',
    isLightSurface: false,
    accentHex: '#B8A9FF',
    secondaryHex: '#8CC8FF',
  },
  'mint-horizon': {
    id: 'mint-horizon',
    containerBg: 'linear-gradient(160deg, #0A2229 0%, #0F4B4A 52%, #0B1121 100%)',
    swatchBg: 'linear-gradient(135deg, #0F766E 0%, #6EE7B7 100%)',
    defaultTextColor: '#F1F5FB',
    isLightSurface: false,
    accentHex: '#6EE7B7',
    secondaryHex: '#8CC8FF',
  },
  'pastel-cloud': {
    id: 'pastel-cloud',
    containerBg: 'linear-gradient(155deg, #E8F1FF 0%, #D9E9FF 50%, #E7F9F2 100%)',
    swatchBg: 'linear-gradient(135deg, #8CC8FF 0%, #6EE7B7 100%)',
    defaultTextColor: '#0B1121',
    isLightSurface: true,
    accentHex: '#2563EB',
    secondaryHex: '#0F766E',
  },
  'lavender-paper': {
    id: 'lavender-paper',
    containerBg: 'linear-gradient(155deg, #F3F0FF 0%, #E7E0FF 52%, #F7F8FC 100%)',
    swatchBg: 'linear-gradient(135deg, #B8A9FF 0%, #EDE9FE 100%)',
    defaultTextColor: '#0C1224',
    isLightSurface: true,
    accentHex: '#5B37EB',
    secondaryHex: '#7C5CFF',
  },
  'eclipse-grid': {
    id: 'eclipse-grid',
    containerBg: 'linear-gradient(160deg, #0B1121 0%, #141D35 60%, #1B183B 100%)',
    swatchBg: 'linear-gradient(135deg, #0C1224 0%, #3B82F6 100%)',
    defaultTextColor: '#F8FAFC',
    isLightSurface: false,
    accentHex: '#8CC8FF',
    secondaryHex: '#B8A9FF',
  },
};

export const MOMENT_BACKDROP_ORDER: MomentCreativeBg[] = [
  'midnight-aurora',
  'violet-silk',
  'mint-horizon',
  'pastel-cloud',
  'lavender-paper',
  'eclipse-grid',
];

export const MOMENT_DURATION_OPTIONS: MomentDurationPreset[] = [
  'none',
  '6h',
  '12h',
  '24h',
  '48h',
];

export const MOMENT_AUDIENCE_OPTIONS: MomentVisibility[] = [
  'space',
  'followers',
  'selected',
];

export const MOMENT_TEXT_COLOR_PALETTE = [
  '#F8FAFC',
  '#0B1121',
  '#B8A9FF',
  '#8CC8FF',
  '#6EE7B7',
  '#FDE68A',
  '#FDA4AF',
];

export function formatMomentExpiry(
  moment: Pick<VibeMoment, 'durationPreset' | 'expiresAt'>,
  t: TranslationDictionary
): string {
  if (moment.durationPreset === 'none' || !moment.expiresAt) {
    return t.moments.permanentLabel;
  }
  const expiresMs = new Date(moment.expiresAt).getTime();
  if (Number.isNaN(expiresMs)) {
    return t.moments.permanentLabel;
  }
  const diffMs = expiresMs - Date.now();
  if (diffMs <= 0) {
    return t.moments.expiringSoon;
  }
  const totalMinutes = Math.ceil(diffMs / 60000);
  if (totalMinutes < 60) {
    return interpolate(t.moments.minutesLeft, { count: Math.max(1, totalMinutes) });
  }
  const totalHours = Math.ceil(totalMinutes / 60);
  return interpolate(t.moments.hoursLeft, { count: totalHours });
}

export function sanitizeMomentStickers(stickers: MomentSticker[]): MomentSticker[] {
  return stickers.slice(0, 16).map((s) => ({
    ...s,
    posX: Math.min(92, Math.max(8, Math.round(s.posX))),
    posY: Math.min(92, Math.max(8, Math.round(s.posY))),
    scale: Math.min(2, Math.max(0.6, Number(s.scale) || 1)),
    rotation: Math.min(45, Math.max(-45, Math.round(s.rotation || 0))),
  }));
}

/**
 * Extracts a single crisp JPEG Data URL cover frame from a local video File
 * so video moments have an immediate preview frame and Home linked posts have a valid image cover.
 */
export async function captureMomentVideoPoster(file: File): Promise<string | undefined> {
  if (typeof document === 'undefined') return undefined;
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    let settled = false;

    const cleanup = (result?: string) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      resolve(result);
    };

    const timer = window.setTimeout(() => cleanup(undefined), 3500);

    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    video.onloadeddata = () => {
      try {
        video.currentTime = Math.min(0.4, (video.duration || 1) * 0.15);
      } catch {
        window.clearTimeout(timer);
        cleanup(undefined);
      }
    };

    video.onseeked = () => {
      try {
        const vw = video.videoWidth || 540;
        const vh = video.videoHeight || 960;
        const maxDim = 720;
        const scale = Math.min(1, maxDim / Math.max(vw, vh));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(180, Math.round(vw * scale));
        canvas.height = Math.max(180, Math.round(vh * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          window.clearTimeout(timer);
          cleanup(undefined);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        window.clearTimeout(timer);
        cleanup(dataUrl);
      } catch {
        window.clearTimeout(timer);
        cleanup(undefined);
      }
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      cleanup(undefined);
    };

    video.src = objectUrl;
  });
}
