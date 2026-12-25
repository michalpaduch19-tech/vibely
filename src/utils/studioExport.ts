import {
  StudioAspectRatio,
  StudioCoverOverlay,
  StudioMusicAttribution,
  StudioStickerLayer,
  StudioTextLayer,
  VibeItem,
} from '../types/vibe';
import {
  buildSegmentFilterCss,
  buildTextLayerStyleProps,
  computeSegmentMediaTransform,
  computeTextAnimationStyle,
  findActiveTimelineSlot,
  getAspectDimensions,
  TimelineSlot,
} from './studio';
import {
  computeEffectiveProGrading,
  getProGradingTintOverlay,
} from '../data/studioProFilters';
import {
  buildExtraFxFilterCss,
  StudioCaptionStyle,
  StudioExportFormat,
  StudioExportFps,
  StudioExportQuality,
  StudioVisualFx,
} from './studioPreferences';
import {
  computeSubtitleAnimMotion,
  isRtlSubtitleLanguage,
  ProSubtitleConfig,
  ProSubtitleCue,
  resolveFontCssFamily,
} from '../data/studioSubtitlesPro';

export interface StudioExportCapabilities {
  supportsMediaRecorder: boolean;
  supportsMp4: boolean;
  supportsWebm: boolean;
  supportsVp9: boolean;
  supportsVp8: boolean;
  supportsAv1: boolean;
  preferredFormat: StudioExportFormat;
  mp4MimeType: string | null;
  webmMimeType: string | null;
  vp9MimeType: string | null;
  vp8MimeType: string | null;
  av1MimeType: string | null;
}

export function getSupportedExportCapabilities(): StudioExportCapabilities {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return {
      supportsMediaRecorder: false,
      supportsMp4: false,
      supportsWebm: false,
      supportsVp9: false,
      supportsVp8: false,
      supportsAv1: false,
      preferredFormat: 'webm',
      mp4MimeType: null,
      webmMimeType: null,
      vp9MimeType: null,
      vp8MimeType: null,
      av1MimeType: null,
    };
  }
  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=h264',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const mp4MimeType = mp4Candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? null;
  const webmMimeType = webmCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? null;
  const vp9MimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : null;
  const vp8MimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8') ? 'video/webm;codecs=vp8' : null;
  const av1MimeType =
    ['video/webm;codecs=av01', 'video/mp4;codecs=av01.0.08M.08'].find((m) =>
      MediaRecorder.isTypeSupported(m)
    ) ?? null;
  return {
    supportsMediaRecorder: true,
    supportsMp4: Boolean(mp4MimeType),
    supportsWebm: Boolean(webmMimeType),
    supportsVp9: Boolean(vp9MimeType),
    supportsVp8: Boolean(vp8MimeType),
    supportsAv1: Boolean(av1MimeType),
    preferredFormat: mp4MimeType ? 'mp4' : 'webm',
    mp4MimeType,
    webmMimeType,
    vp9MimeType,
    vp8MimeType,
    av1MimeType,
  };
}

export function computeExportDimensions(
  aspectRatio: StudioAspectRatio,
  quality: StudioExportQuality,
  fps: StudioExportFps = 30
): { width: number; height: number; bitrate: number } {
  const shortSide =
    quality === '4k'
      ? 2160
      : quality === '1440p'
      ? 1440
      : quality === '1080p'
      ? 1080
      : 720;
  const baseBitrate =
    quality === '4k'
      ? 35_000_000
      : quality === '1440p'
      ? 20_000_000
      : quality === '1080p'
      ? 12_000_000
      : 6_000_000;
  const bitrate = Math.round(baseBitrate * (fps >= 50 ? 1.35 : 1));

  let w = shortSide;
  let h = Math.round((shortSide * 16) / 9);
  if (aspectRatio === '16:9') {
    w = Math.round((shortSide * 16) / 9);
    h = shortSide;
  } else if (aspectRatio === '1:1') {
    w = shortSide;
    h = shortSide;
  } else if (aspectRatio === '4:5') {
    w = shortSide;
    h = Math.round((shortSide * 5) / 4);
  }
  return { width: w - (w % 2), height: h - (h % 2), bitrate };
}

export function estimateExportSizeBytes(
  durationSeconds: number,
  quality: StudioExportQuality,
  fps: StudioExportFps = 30
): number {
  const { bitrate } = computeExportDimensions('9:16', quality, fps);
  return Math.max(100_000, Math.round((bitrate / 8) * Math.max(1, durationSeconds) * 0.85));
}

export interface StudioExportResult {
  blob: Blob;
  objectUrl: string;
  filename: string;
  extension: StudioExportFormat;
  mimeType: string;
  fileSizeBytes: number;
  width: number;
  height: number;
  durationSeconds: number;
}

export interface StudioExportParams {
  title: string;
  aspectRatio: StudioAspectRatio;
  backdropVariant: VibeItem['backdropVariant'];
  slots: TimelineSlot[];
  totalDuration: number;
  currentTime: number;
  textLayers: StudioTextLayer[];
  stickerLayers: StudioStickerLayer[];
  captionsText?: string;
  captionStyle?: StudioCaptionStyle;
  subtitleCues?: ProSubtitleCue[];
  subtitleConfig?: ProSubtitleConfig;
  burnInCaptions?: boolean;
  visualFx?: StudioVisualFx;
  exportQuality?: StudioExportQuality;
  exportFps?: StudioExportFps;
  exportFormat?: StudioExportFormat;
  bitrateMbpsOverride?: number;
  audioBitrateKbps?: 128 | 192 | 320;
  codecPref?: 'auto' | 'h264' | 'vp9' | 'vp8' | 'av1';
  posterUrl?: string;
  coverOverlay?: StudioCoverOverlay;
  coverPreviewMode?: boolean;
  musicAttribution?: StudioMusicAttribution;
  activeVideoElement?: HTMLVideoElement | null;
}

function parseActiveCaption(raw: string | undefined, currentTime: number): string | null {
  if (!raw || !raw.trim()) return null;
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const cues = lines.map((line) => {
    const match = line.match(/^\[(\d{1,2}):(\d{2})(?::(\d{2}))?\]\s*(.+)$/);
    if (!match) return { start: null as number | null, text: line };
    const first = Number(match[1]);
    const second = Number(match[2]);
    const third = match[3] !== undefined ? Number(match[3]) : null;
    const start = third !== null ? first * 3600 + second * 60 + third : first * 60 + second;
    return { start, text: match[4].trim() };
  });
  const timed = cues.filter((c) => c.start !== null);
  if (timed.length === 0) return cues.map((c) => c.text).join(' ');
  let chosen = timed[0].text;
  for (const cue of timed) {
    if ((cue.start ?? 0) <= currentTime) {
      chosen = cue.text;
    }
  }
  return chosen;
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  variant: VibeItem['backdropVariant']
) {
  ctx.fillStyle = variant === 'lavender-mist' ? '#0B1121' : '#080C17';
  ctx.fillRect(0, 0, w, h);

  if (variant === 'none') return;

  const g1 = ctx.createRadialGradient(w * 0.24, h * 0.2, 0, w * 0.24, h * 0.2, Math.max(w, h) * 0.65);
  if (variant === 'mint-navy') {
    g1.addColorStop(0, 'rgba(110,231,183,0.34)');
  } else if (variant === 'lavender-mist') {
    g1.addColorStop(0, 'rgba(184,169,255,0.38)');
  } else {
    g1.addColorStop(0, 'rgba(109,74,255,0.40)');
  }
  g1.addColorStop(1, 'transparent');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const g2 = ctx.createRadialGradient(w * 0.8, h * 0.8, 0, w * 0.8, h * 0.8, Math.max(w, h) * 0.6);
  if (variant === 'mint-navy') {
    g2.addColorStop(0, 'rgba(109,74,255,0.24)');
  } else if (variant === 'lavender-mist') {
    g2.addColorStop(0, 'rgba(109,74,255,0.25)');
  } else {
    g2.addColorStop(0, 'rgba(140,200,255,0.26)');
  }
  g2.addColorStop(1, 'transparent');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function resolveCanvasFont(fontStyle: StudioTextLayer['fontStyle'], fontSizePx: number): string {
  switch (fontStyle) {
    case 'display':
      return `700 ${fontSizePx}px "Space Grotesk", "Inter", system-ui, sans-serif`;
    case 'serif':
      return `600 ${fontSizePx}px Georgia, "Times New Roman", serif`;
    case 'mono':
      return `600 ${fontSizePx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    case 'handwritten':
      return `italic 500 ${fontSizePx}px Georgia, cursive, sans-serif`;
    case 'sans':
    default:
      return `600 ${fontSizePx}px "Inter", system-ui, sans-serif`;
  }
}

async function loadRenderableImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function loadRenderableVideo(url: string): Promise<HTMLVideoElement | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const cleanup = () => {
      video.onloadeddata = null;
      video.onerror = null;
    };
    video.onloadeddata = () => {
      cleanup();
      resolve(video);
    };
    video.onerror = () => {
      cleanup();
      resolve(null);
    };
    video.src = url;
  });
}

function drawCoverImageOrVideo(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  mediaW: number,
  mediaH: number,
  canvasW: number,
  canvasH: number,
  filterCss: string | undefined,
  opacity: number,
  cropZoom = 1,
  cropX = 50,
  cropY = 50,
  rotationDeg = 0,
  flipH = false
) {
  if (!mediaW || !mediaH) return;
  const coverScale = Math.max(canvasW / mediaW, canvasH / mediaH);
  const drawW = mediaW * coverScale;
  const drawH = mediaH * coverScale;
  const shiftX = ((cropX - 50) * -0.45 * canvasW) / 100;
  const shiftY = ((cropY - 50) * -0.45 * canvasH) / 100;

  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0, opacity));
  if (filterCss) {
    ctx.filter = filterCss;
  }
  ctx.translate(canvasW / 2 + shiftX, canvasH / 2 + shiftY);
  if (rotationDeg) {
    ctx.rotate((rotationDeg * Math.PI) / 180);
  }
  const zx = Math.max(1, Math.min(2.5, cropZoom)) * (flipH ? -1 : 1);
  const zy = Math.max(1, Math.min(2.5, cropZoom));
  ctx.scale(zx, zy);
  ctx.drawImage(media, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

function drawStudioFrame(params: {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  timeSec: number;
  exportParams: StudioExportParams;
  imageCache: Map<string, HTMLImageElement | null>;
  videoCache: Map<string, HTMLVideoElement | null>;
  posterImg: HTMLImageElement | null;
}) {
  const { ctx, w, h, timeSec, exportParams, imageCache, videoCache, posterImg } = params;
  const {
    backdropVariant,
    slots,
    textLayers,
    stickerLayers,
    captionsText,
    coverOverlay,
    coverPreviewMode,
    musicAttribution,
    activeVideoElement,
  } = exportParams;

  drawBackdrop(ctx, w, h, backdropVariant);

  const scaleFactor = w / 320;

  if (coverPreviewMode) {
    const firstImgSlot = slots.find((s) => s.segment.kind === 'image');
    const coverMedia = posterImg ?? (firstImgSlot ? imageCache.get(firstImgSlot.segment.url) ?? null : null);
    if (coverMedia) {
      drawCoverImageOrVideo(
        ctx,
        coverMedia,
        coverMedia.naturalWidth || w,
        coverMedia.naturalHeight || h,
        w,
        h,
        undefined,
        1
      );
    }
    const scrim = ctx.createLinearGradient(0, 0, 0, h);
    scrim.addColorStop(0, 'rgba(6,9,19,0.42)');
    scrim.addColorStop(0.5, 'rgba(6,9,19,0)');
    scrim.addColorStop(1, 'rgba(6,9,19,0.78)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);

    if (coverOverlay?.text?.trim()) {
      const yPos = ((Math.min(86, Math.max(14, coverOverlay.positionY ?? 50))) / 100) * h;
      const fontSize = Math.round(18 * scaleFactor);
      ctx.save();
      ctx.font = `700 ${fontSize}px "Space Grotesk", "Inter", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const txt = coverOverlay.text.trim();
      const metrics = ctx.measureText(txt);
      const padX = 16 * scaleFactor;
      const padY = 10 * scaleFactor;
      const boxW = Math.min(w * 0.86, metrics.width + padX * 2);
      const boxH = fontSize + padY * 2;
      if (coverOverlay.bgStyle === 'solid' || coverOverlay.bgStyle === 'glass') {
        ctx.fillStyle = coverOverlay.bgStyle === 'solid' ? '#080C17' : 'rgba(12, 18, 36, 0.78)';
        drawRoundedRect(ctx, w / 2 - boxW / 2, yPos - boxH / 2, boxW, boxH, 16 * scaleFactor);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = Math.max(1, scaleFactor);
        ctx.stroke();
      }
      ctx.fillStyle = coverOverlay.textColor || '#F8FAFC';
      ctx.fillText(txt, w / 2, yPos, w * 0.82);
      ctx.restore();
    }
    return;
  }

  // Timeline visual frame
  const { slot, localTime, progress } = findActiveTimelineSlot(slots, timeSec);
  const seg = slot?.segment ?? null;

  const proGrading =
    exportParams.visualFx?.proFilterId || exportParams.visualFx?.colorAdjustments
      ? computeEffectiveProGrading(
          exportParams.visualFx.proFilterId,
          exportParams.visualFx.filterIntensity ?? 100,
          exportParams.visualFx.colorAdjustments
        )
      : null;
  const proTintOverlay = proGrading ? getProGradingTintOverlay(proGrading) : null;

  if (seg) {
    const baseFilter = buildSegmentFilterCss(seg);
    const extraFxCss = buildExtraFxFilterCss(exportParams.visualFx);
    const filterCss = [baseFilter, extraFxCss].filter(Boolean).join(' ') || undefined;
    const trans = computeSegmentMediaTransform({ segment: seg, progress, localTime });

    if (seg.kind === 'image') {
      const img = imageCache.get(seg.url) ?? null;
      if (img) {
        drawCoverImageOrVideo(
          ctx,
          img,
          img.naturalWidth || w,
          img.naturalHeight || h,
          w,
          h,
          filterCss,
          trans.opacity,
          seg.cropZoom ?? 1,
          seg.cropX ?? 50,
          seg.cropY ?? 50,
          seg.rotation ?? 0,
          Boolean(seg.flipH)
        );
      }
    } else if (seg.kind === 'video') {
      const vid = videoCache.get(seg.url) ?? (activeVideoElement && activeVideoElement.src === seg.url ? activeVideoElement : null);
      if (vid && vid.readyState >= 2) {
        drawCoverImageOrVideo(
          ctx,
          vid,
          vid.videoWidth || w,
          vid.videoHeight || h,
          w,
          h,
          filterCss,
          trans.opacity,
          seg.cropZoom ?? 1,
          seg.cropX ?? 50,
          seg.cropY ?? 50,
          seg.rotation ?? 0,
          Boolean(seg.flipH)
        );
      }
    }
  }

  // Pro color-grade overlays (split-tone, temperature/tint, fade matte)
  const applyCanvasOverlay = (
    color: string,
    alpha: number,
    blendMode: GlobalCompositeOperation
  ) => {
    if (alpha <= 0.005) return;
    ctx.save();
    ctx.globalCompositeOperation = blendMode;
    ctx.globalAlpha = Math.min(0.6, alpha);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  };

  if (proGrading?.overlay) {
    applyCanvasOverlay(
      proGrading.overlay.color,
      proGrading.overlay.alpha,
      proGrading.overlay.blendMode
    );
  }
  if (proGrading?.secondaryOverlay) {
    applyCanvasOverlay(
      proGrading.secondaryOverlay.color,
      proGrading.secondaryOverlay.alpha,
      proGrading.secondaryOverlay.blendMode
    );
  }
  if (proTintOverlay) {
    applyCanvasOverlay(
      proTintOverlay.color,
      proTintOverlay.alpha,
      proTintOverlay.blendMode
    );
  }
  const fadeAlpha = Math.min(0.38, ((proGrading?.adjustments.fade ?? 0) / 100) * 0.34);
  if (fadeAlpha > 0.005) {
    applyCanvasOverlay('#e2e8f0', fadeAlpha, 'screen');
  }

  // Scrim overlay
  const scrim = ctx.createLinearGradient(0, 0, 0, h);
  scrim.addColorStop(0, 'rgba(6,9,19,0.45)');
  scrim.addColorStop(0.45, 'rgba(6,9,19,0)');
  scrim.addColorStop(1, 'rgba(6,9,19,0.82)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  // Vignette, Film Grain & Letterbox FX
  const vignetteStrength = Math.min(
    0.9,
    Math.max(
      exportParams.visualFx?.vignette ?? 0,
      ((proGrading?.adjustments.vignette ?? 0) / 100) * 0.85
    )
  );
  if (vignetteStrength > 0) {
    const vig = ctx.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.25,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(0,0,0,${vignetteStrength.toFixed(2)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }
  const grainStrength = Math.min(
    0.45,
    Math.max(
      exportParams.visualFx?.grain ?? 0,
      ((proGrading?.adjustments.grain ?? 0) / 100) * 0.45
    )
  );
  if (grainStrength > 0.01) {
    drawFilmGrain(ctx, w, h, grainStrength);
  }
  if (exportParams.visualFx?.letterbox) {
    const barH = Math.round(h * 0.11);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
  }

  // Stickers
  const activeStickers = stickerLayers.filter((st) => timeSec >= st.startTime && timeSec <= st.endTime);
  for (const st of activeStickers) {
    const x = (st.posX / 100) * w;
    const y = (st.posY / 100) * h;
    ctx.save();
    ctx.globalAlpha = typeof st.opacity === 'number' ? Math.min(1, Math.max(0.2, st.opacity)) : 1;
    ctx.translate(x, y);
    ctx.rotate((st.rotation * Math.PI) / 180);
    ctx.scale(st.scale, st.scale);

    if (st.category === 'vibely') {
      const fSize = Math.round(11 * scaleFactor);
      ctx.font = `700 ${fSize}px "Space Grotesk", sans-serif`;
      const tw = ctx.measureText(st.glyph).width;
      const bw = tw + 20 * scaleFactor;
      const bh = fSize + 12 * scaleFactor;
      ctx.fillStyle = 'rgba(12, 18, 36, 0.88)';
      drawRoundedRect(ctx, -bw / 2, -bh / 2, bw, bh, 10 * scaleFactor);
      ctx.fill();
      ctx.strokeStyle = 'rgba(184, 169, 255, 0.55)';
      ctx.lineWidth = Math.max(1, scaleFactor * 0.8);
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.glyph, 0, 1);
    } else {
      const eSize = Math.round(30 * scaleFactor);
      ctx.font = `${eSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.glyph, 0, 0);
    }
    ctx.restore();
  }

  // Text Layers
  const activeTexts = textLayers.filter((l) => timeSec >= l.startTime && timeSec <= l.endTime);
  for (const layer of activeTexts) {
    const props = buildTextLayerStyleProps(layer);
    const anim = computeTextAnimationStyle(layer.animation, Math.max(0, timeSec - layer.startTime), false);
    const x = (layer.posX / 100) * w;
    const y = (layer.posY / 100) * h + anim.translateYpx * scaleFactor;
    const fontSizePx = Math.round(layer.fontSize * scaleFactor);
    const displayStr = props.textTransform === 'uppercase' ? layer.text.toUpperCase() : layer.text;

    ctx.save();
    ctx.globalAlpha = props.opacity * anim.opacityFactor;
    ctx.translate(x, y);
    ctx.rotate((props.rotation * Math.PI) / 180);
    ctx.scale(anim.scale, anim.scale);
    ctx.font = resolveCanvasFont(layer.fontStyle, fontSizePx);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const measured = ctx.measureText(displayStr).width;
    const boxW = Math.min(w * 0.86, measured + 26 * scaleFactor);
    const boxH = fontSizePx + 18 * scaleFactor;

    if (layer.bgStyle === 'pill' || layer.bgStyle === 'card' || layer.bgStyle === 'outline') {
      if (layer.bgStyle === 'card') {
        ctx.fillStyle = '#0F172A';
      } else if (layer.bgStyle === 'pill') {
        ctx.fillStyle = 'rgba(11, 17, 33, 0.84)';
      } else {
        ctx.fillStyle = 'rgba(7, 11, 22, 0.42)';
      }
      drawRoundedRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 12 * scaleFactor);
      ctx.fill();
      ctx.strokeStyle = layer.bgStyle === 'outline' ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = layer.bgStyle === 'outline' ? Math.max(2, scaleFactor) : Math.max(1, scaleFactor * 0.6);
      ctx.stroke();
    } else if (layer.shadowStyle !== 'none') {
      ctx.shadowColor = layer.shadowStyle === 'neon' ? `${layer.color}CC` : 'rgba(2, 6, 23, 0.82)';
      ctx.shadowBlur = layer.shadowStyle === 'hard' ? 4 * scaleFactor : 10 * scaleFactor;
      ctx.shadowOffsetY = layer.shadowStyle === 'hard' ? 2 * scaleFactor : 1.5 * scaleFactor;
    }

    ctx.fillStyle = layer.color || '#F8FAFC';
    ctx.fillText(displayStr, 0, 0, w * 0.82);
    ctx.restore();
  }

  // Bottom / Positioned Captions (Pro AI Subtitles burned-in OR legacy fallback)
  const shouldBurnIn = exportParams.burnInCaptions !== false && exportParams.subtitleConfig?.burnInOnExport !== false;
  const proCfg = exportParams.subtitleConfig;
  const proCue =
    shouldBurnIn && exportParams.subtitleCues && exportParams.subtitleCues.length > 0
      ? exportParams.subtitleCues.find((c) => timeSec >= c.startTime && timeSec <= c.endTime) || null
      : null;

  if (proCue && proCfg) {
    const elapsed = Math.max(0, timeSec - proCue.startTime);
    const remaining = Math.max(0, proCue.endTime - timeSec);
    const motion = computeSubtitleAnimMotion(
      proCfg.animationId,
      elapsed,
      remaining,
      proCfg.animDuration,
      proCfg.animIntensity,
      proCfg.animSpeed
    );
    const fSize = Math.round(proCfg.fontSize * (scaleFactor * 0.92));
    const fontFamily = resolveFontCssFamily(proCfg.fontFamily);
    const fontWeight = proCfg.bold ? 800 : 500;
    const fontStyle = proCfg.italic ? 'italic' : 'normal';
    const words =
      proCue.words.length > 0
        ? proCue.words
        : [{ id: proCue.id, text: proCue.text, startTime: proCue.startTime, endTime: proCue.endTime }];
    const isKaraoke =
      proCfg.animationId === 'karaoke' ||
      proCfg.animationId === 'word-highlight' ||
      proCfg.displayMode === 'tiktok-dynamic' ||
      proCfg.displayMode === 'word-by-word';

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, proCfg.opacity * motion.opacity));
    ctx.translate(
      (proCfg.posX / 100) * w + motion.translateX * scaleFactor,
      (proCfg.posY / 100) * h + motion.translateY * scaleFactor
    );
    ctx.rotate((proCfg.rotation * Math.PI) / 180);
    ctx.scale(motion.scale, motion.scale);

    ctx.font = `${fontStyle} ${fontWeight} ${fSize}px ${fontFamily}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const maxCharsReveal =
      proCfg.animationId === 'typewriter'
        ? Math.max(1, Math.round(proCue.text.length * motion.revealRatio))
        : Infinity;

    const prepared = words
      .map((wd) => (proCfg.uppercase ? wd.text.toUpperCase() : wd.text))
      .reduce<Array<{ word: typeof words[number]; txt: string; width: number }>>((acc, txt, idx) => {
        const usedChars = acc.reduce((n, item) => n + item.txt.length + 1, 0);
        if (usedChars >= maxCharsReveal) return acc;
        const clipped =
          usedChars + txt.length > maxCharsReveal
            ? txt.slice(0, Math.max(1, maxCharsReveal - usedChars))
            : txt;
        acc.push({ word: words[idx], txt: clipped, width: ctx.measureText(clipped).width });
        return acc;
      }, []);

    const spaceW = ctx.measureText(' ').width * 1.15;
    const totalLineW =
      prepared.reduce((sum, item) => sum + item.width, 0) + Math.max(0, prepared.length - 1) * spaceW;
    const padX = proCfg.paddingX * scaleFactor;
    const padY = proCfg.paddingY * scaleFactor;
    const bw = Math.min(w * 0.92, totalLineW + padX * 2);
    const bh = fSize * proCfg.lineHeight + padY * 2;

    if (proCfg.bgOpacity > 0) {
      ctx.fillStyle = proCfg.bgColor || '#09090D';
      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = prevAlpha * Math.max(0, Math.min(1, proCfg.bgOpacity));
      drawRoundedRect(ctx, -bw / 2, -bh / 2, bw, bh, proCfg.bgRadius * scaleFactor);
      ctx.fill();
      ctx.globalAlpha = prevAlpha;
    }

    if (proCfg.showSpeakers && proCue.speaker) {
      const spFont = Math.max(9, Math.round(fSize * 0.48));
      ctx.save();
      ctx.font = `700 ${spFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const spLabel = proCue.speaker.toUpperCase();
      const spW = ctx.measureText(spLabel).width + 12 * scaleFactor;
      const spH = spFont + 6 * scaleFactor;
      ctx.fillStyle = 'rgba(139, 92, 246, 0.9)';
      drawRoundedRect(ctx, -spW / 2, -bh / 2 - spH - 4 * scaleFactor, spW, spH, spH / 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(spLabel, 0, -bh / 2 - spH / 2 - 4 * scaleFactor);
      ctx.restore();
    }

    const isRtlCue = isRtlSubtitleLanguage(proCue.language);
    ctx.direction = isRtlCue ? 'rtl' : 'ltr';
    const layoutItems = isRtlCue ? [...prepared].reverse() : prepared;
    let cursorX = -totalLineW / 2;
    for (const item of layoutItems) {
      const isActiveWord =
        isKaraoke && timeSec >= item.word.startTime && timeSec <= item.word.endTime + 0.05;
      const isSpokenWord =
        proCfg.animationId === 'karaoke' && timeSec > item.word.endTime + 0.05;
      const wordDur = Math.max(0.08, item.word.endTime - item.word.startTime);
      const fillRatio = isActiveWord
        ? Math.min(1, Math.max(0, (timeSec - item.word.startTime) / wordDur))
        : isSpokenWord
        ? 1
        : 0;
      const isKaraokeFill =
        proCfg.animationId === 'karaoke' && isActiveWord && !item.word.customColor;
      const wordColor =
        item.word.customColor ||
        (item.word.highlight || isSpokenWord || (isActiveWord && !isKaraokeFill)
          ? proCfg.highlightColor
          : proCfg.textColor);
      ctx.save();
      const cx = cursorX + item.width / 2;
      ctx.translate(cx, 0);
      if (isActiveWord && proCfg.activeWordScale > 1.01) {
        ctx.scale(proCfg.activeWordScale, proCfg.activeWordScale);
      }
      if (isActiveWord && proCfg.animationId === 'word-highlight') {
        ctx.save();
        ctx.fillStyle = proCfg.highlightColor || '#20D6C7';
        ctx.globalAlpha = ctx.globalAlpha * 0.28;
        const pillW = item.width + 10 * scaleFactor;
        const pillH = fSize * 1.18;
        drawRoundedRect(ctx, -pillW / 2, -pillH / 2, pillW, pillH, 7 * scaleFactor);
        ctx.fill();
        ctx.restore();
      }
      if (proCfg.shadowBlur > 0 || motion.glowBoost > 0) {
        ctx.shadowColor = motion.glowBoost > 0 ? proCfg.highlightColor : proCfg.shadowColor;
        ctx.shadowBlur = (proCfg.shadowBlur + motion.glowBoost * 16) * scaleFactor * 0.5;
      }
      ctx.textAlign = 'center';
      if (proCfg.outlineWidth > 0) {
        ctx.strokeStyle = proCfg.outlineColor || '#000000';
        ctx.lineWidth = proCfg.outlineWidth * scaleFactor * 0.8;
        ctx.lineJoin = 'round';
        ctx.strokeText(item.txt, 0, 0);
      }
      if (isKaraokeFill) {
        ctx.fillStyle = proCfg.textColor;
        ctx.fillText(item.txt, 0, 0);
        ctx.save();
        ctx.beginPath();
        ctx.rect(-item.width / 2, -fSize, item.width * fillRatio, fSize * 2);
        ctx.clip();
        ctx.fillStyle = proCfg.highlightColor;
        ctx.fillText(item.txt, 0, 0);
        ctx.restore();
      } else {
        ctx.fillStyle = wordColor;
        ctx.fillText(item.txt, 0, 0);
      }
      ctx.restore();
      cursorX += item.width + spaceW;
    }
    ctx.restore();
  } else if (shouldBurnIn && (!exportParams.subtitleCues || exportParams.subtitleCues.length === 0)) {
    const activeCaption = parseActiveCaption(captionsText, timeSec);
    if (activeCaption) {
      const style = exportParams.captionStyle ?? 'classic';
      const fSize = Math.round(12 * scaleFactor);
      ctx.save();
      ctx.font =
        style === 'bold-box' || style === 'highlight' || style === 'neon'
          ? `700 ${fSize}px "Plus Jakarta Sans", system-ui, sans-serif`
          : `500 ${fSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const bw = Math.min(w * 0.9, ctx.measureText(activeCaption).width + 24 * scaleFactor);
      const bh = fSize + 14 * scaleFactor;
      const cy = musicAttribution?.title ? h - 48 * scaleFactor : h - 24 * scaleFactor;
      if (style !== 'minimal') {
        if (style === 'highlight') {
          const grad = ctx.createLinearGradient(w / 2 - bw / 2, cy, w / 2 + bw / 2, cy);
          grad.addColorStop(0, 'rgba(109, 74, 255, 0.92)');
          grad.addColorStop(1, 'rgba(13, 148, 136, 0.92)');
          ctx.fillStyle = grad;
        } else if (style === 'bold-box') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        } else {
          ctx.fillStyle = 'rgba(5, 8, 17, 0.86)';
        }
        drawRoundedRect(ctx, w / 2 - bw / 2, cy - bh / 2, bw, bh, 10 * scaleFactor);
        ctx.fill();
        ctx.strokeStyle = style === 'neon' ? 'rgba(46, 230, 197, 0.78)' : 'rgba(255,255,255,0.16)';
        ctx.lineWidth = Math.max(1, scaleFactor * (style === 'neon' ? 1.2 : 0.5));
        ctx.stroke();
      }
      ctx.fillStyle =
        style === 'bold-box' ? '#080C17' : style === 'neon' ? '#2EE6C5' : '#FFFFFF';
      ctx.fillText(activeCaption, w / 2, cy, w * 0.84);
      ctx.restore();
    }
  }

  if (musicAttribution?.title) {
    const fSize = Math.round(10.5 * scaleFactor);
    const label = `♪ ${musicAttribution.title} · ${musicAttribution.artist}`;
    ctx.save();
    ctx.font = `500 ${fSize}px "Inter", system-ui, sans-serif`;
    const bw = Math.min(w * 0.82, ctx.measureText(label).width + 20 * scaleFactor);
    const bh = fSize + 10 * scaleFactor;
    const cy = h - 20 * scaleFactor;
    const cx = 14 * scaleFactor;
    ctx.fillStyle = 'rgba(8, 12, 23, 0.80)';
    drawRoundedRect(ctx, cx, cy - bh / 2, bw, bh, 8 * scaleFactor);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = Math.max(1, scaleFactor * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#B8A9FF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx + 10 * scaleFactor, cy, bw - 16 * scaleFactor);
    ctx.restore();
  }
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function sanitizeExportFilename(title: string, ext: string): string {
  const cleaned = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${cleaned || 'vibely-studio'}-${Date.now()}.${ext}`;
}

export async function exportStudioFramePng(params: StudioExportParams): Promise<void> {
  const { width, height } = getAspectDimensions(params.aspectRatio);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const imageCache = new Map<string, HTMLImageElement | null>();
  const videoCache = new Map<string, HTMLVideoElement | null>();

  const uniqueImageUrls = Array.from(
    new Set(params.slots.filter((s) => s.segment.kind === 'image').map((s) => s.segment.url))
  );
  await Promise.all(
    uniqueImageUrls.map(async (url) => {
      imageCache.set(url, await loadRenderableImage(url));
    })
  );

  const posterImg = params.posterUrl ? await loadRenderableImage(params.posterUrl) : null;

  drawStudioFrame({
    ctx,
    w: width,
    h: height,
    timeSec: params.currentTime,
    exportParams: params,
    imageCache,
    videoCache,
    posterImg,
  });

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) throw new Error('Failed to encode PNG');
  triggerBlobDownload(blob, sanitizeExportFilename(params.title, 'png'));
}

export async function exportStudioVideoWebm(
  params: StudioExportParams,
  onProgress?: (percent: number) => void,
  options?: { signal?: AbortSignal; autoDownload?: boolean }
): Promise<StudioExportResult> {
  const caps = getSupportedExportCapabilities();
  if (!caps.supportsMediaRecorder) {
    throw new Error('Twoja przeglądarka nie obsługuje MediaRecorder do renderowania wideo.');
  }

  const quality: StudioExportQuality = params.exportQuality ?? '1080p';
  const fps: StudioExportFps = params.exportFps ?? 30;
  const requestedFormat: StudioExportFormat = params.exportFormat ?? caps.preferredFormat;
  const codecPref = params.codecPref ?? 'auto';
  let mimeType: string;
  let actualFormat: StudioExportFormat;
  if (codecPref === 'av1' && caps.av1MimeType) {
    mimeType = caps.av1MimeType;
    actualFormat = caps.av1MimeType.startsWith('video/mp4') ? 'mp4' : 'webm';
  } else if (codecPref === 'vp9' && caps.vp9MimeType) {
    mimeType = caps.vp9MimeType;
    actualFormat = 'webm';
  } else if (codecPref === 'vp8' && caps.vp8MimeType) {
    mimeType = caps.vp8MimeType;
    actualFormat = 'webm';
  } else if (codecPref === 'h264' && caps.mp4MimeType) {
    mimeType = caps.mp4MimeType;
    actualFormat = 'mp4';
  } else {
    const useMp4 = requestedFormat === 'mp4' && caps.supportsMp4 && Boolean(caps.mp4MimeType);
    actualFormat = useMp4 ? 'mp4' : 'webm';
    mimeType = useMp4 ? caps.mp4MimeType! : caps.webmMimeType ?? 'video/webm';
  }

  const baseDims = computeExportDimensions(params.aspectRatio, quality, fps);
  const { width, height } = baseDims;
  const bitrate =
    typeof params.bitrateMbpsOverride === 'number' && params.bitrateMbpsOverride > 0
      ? Math.round(Math.min(65, Math.max(4, params.bitrateMbpsOverride)) * 1_000_000)
      : baseDims.bitrate;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof canvas.captureStream !== 'function') {
    throw new Error('Nie można uruchomić silnika renderowania Canvas w tej przeglądarce.');
  }

  onProgress?.(2);

  const imageCache = new Map<string, HTMLImageElement | null>();
  const videoCache = new Map<string, HTMLVideoElement | null>();

  const uniqueImages = Array.from(
    new Set(params.slots.filter((s) => s.segment.kind === 'image').map((s) => s.segment.url))
  );
  const uniqueVideos = Array.from(
    new Set(params.slots.filter((s) => s.segment.kind === 'video').map((s) => s.segment.url))
  );

  await Promise.all([
    ...uniqueImages.map(async (url) => {
      imageCache.set(url, await loadRenderableImage(url));
    }),
    ...uniqueVideos.map(async (url) => {
      videoCache.set(url, await loadRenderableVideo(url));
    }),
  ]);

  if (options?.signal?.aborted) {
    throw new DOMException('Eksport anulowany', 'AbortError');
  }

  const posterImg = params.posterUrl ? await loadRenderableImage(params.posterUrl) : null;

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: bitrate,
    ...(params.audioBitrateKbps ? { audioBitsPerSecond: params.audioBitrateKbps * 1000 } : {}),
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  const duration = Math.max(1, Math.min(300, params.totalDuration));
  const totalFrames = Math.ceil(duration * fps);
  const frameIntervalMs = Math.max(12, Math.round(1000 / fps));

  const completed = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      const out = new Blob(chunks, { type: mimeType });
      if (out.size === 0) {
        reject(new Error('Plik wideo jest pusty. Sprawdź, czy projekt zawiera media.'));
      } else {
        resolve(out);
      }
    };
    recorder.onerror = () => reject(new Error('Błąd kodowania MediaRecorder.'));
  });

  recorder.start(250);

  try {
    for (let frame = 0; frame < totalFrames; frame += 1) {
      if (options?.signal?.aborted) {
        recorder.stop();
        stream.getTracks().forEach((tr) => tr.stop());
        throw new DOMException('Eksport anulowany', 'AbortError');
      }

      const t = Math.min(duration, frame / fps);
      const { slot, localTime } = findActiveTimelineSlot(params.slots, t);
      if (slot?.segment.kind === 'video') {
        const vid = videoCache.get(slot.segment.url);
        if (vid) {
          const rate = Math.min(3, Math.max(0.25, slot.segment.playbackRate ?? 1));
          const target = (slot.segment.trimStart ?? 0) + localTime * rate;
          if (Math.abs(vid.currentTime - target) > 0.08) {
            vid.currentTime = target;
          }
        }
      }

      drawStudioFrame({
        ctx,
        w: width,
        h: height,
        timeSec: t,
        exportParams: { ...params, coverPreviewMode: false },
        imageCache,
        videoCache,
        posterImg,
      });

      onProgress?.(Math.min(98, Math.round(((frame + 1) / totalFrames) * 96) + 2));
      await new Promise((r) => window.setTimeout(r, frameIntervalMs));
    }
  } catch (err) {
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    stream.getTracks().forEach((tr) => tr.stop());
    throw err;
  }

  recorder.stop();
  const renderedBlob = await completed;
  stream.getTracks().forEach((tr) => tr.stop());
  onProgress?.(100);

  const filename = sanitizeExportFilename(params.title, actualFormat);
  const objectUrl = URL.createObjectURL(renderedBlob);
  if (options?.autoDownload !== false) {
    triggerBlobDownload(renderedBlob, filename);
  }

  return {
    blob: renderedBlob,
    objectUrl,
    filename,
    extension: actualFormat,
    mimeType,
    fileSizeBytes: renderedBlob.size,
    width,
    height,
    durationSeconds: duration,
  };
}

let cachedGrainCanvas: HTMLCanvasElement | null = null;

function drawFilmGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  strength: number
) {
  try {
    if (!cachedGrainCanvas) {
      const tile = document.createElement('canvas');
      tile.width = 128;
      tile.height = 128;
      const tctx = tile.getContext('2d');
      if (tctx) {
        const imgData = tctx.createImageData(128, 128);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
          const v = Math.floor(Math.random() * 255);
          data[i] = v;
          data[i + 1] = v;
          data[i + 2] = v;
          data[i + 3] = 255;
        }
        tctx.putImageData(imgData, 0, 0);
        cachedGrainCanvas = tile;
      }
    }
    if (!cachedGrainCanvas) return;
    const pattern = ctx.createPattern(cachedGrainCanvas, 'repeat');
    if (!pattern) return;
    ctx.save();
    ctx.globalAlpha = Math.min(0.45, strength * 0.55);
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } catch {
    // Ignore pattern errors on restricted canvases
  }
}

function applyUnsharpMask(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  amount: number
) {
  if (amount <= 0.02 || w * h > 4096 * 4096) return;
  try {
    const src = ctx.getImageData(0, 0, w, h);
    const out = ctx.createImageData(w, h);
    const s = src.data;
    const d = out.data;
    const k = Math.min(0.85, amount * 0.65);

    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const idx = (y * w + x) * 4;
        for (let c = 0; c < 3; c += 1) {
          const center = s[idx + c];
          const avg =
            (s[idx - 4 + c] +
              s[idx + 4 + c] +
              s[idx - w * 4 + c] +
              s[idx + w * 4 + c]) *
            0.25;
          const sharpened = center + (center - avg) * k;
          d[idx + c] = sharpened < 0 ? 0 : sharpened > 255 ? 255 : sharpened;
        }
        d[idx + 3] = s[idx + 3];
      }
    }
    ctx.putImageData(out, 0, 0);
  } catch {
    // Ignore CORS-tainted canvas pixel reads
  }
}

export type StudioImageExportFormat = 'jpg' | 'png' | 'webp';

/**
 * Exports the active edited frame/photo preserving original resolution when possible,
 * applying the full pro filter recipe, 15 color adjustments, split-tone overlays,
 * fade veil, film grain, vignette, and optional sharpness kernel.
 */
export async function exportStudioImage(
  params: StudioExportParams,
  format: StudioImageExportFormat = 'jpg',
  quality = 0.94
): Promise<{ blob: Blob; filename: string; width: number; height: number }> {
  const { slot } = findActiveTimelineSlot(params.slots, params.currentTime);
  const seg = slot?.segment ?? null;

  const imageCache = new Map<string, HTMLImageElement | null>();
  const videoCache = new Map<string, HTMLVideoElement | null>();

  if (seg?.kind === 'image') {
    imageCache.set(seg.url, await loadRenderableImage(seg.url));
  } else if (seg?.kind === 'video') {
    if (params.activeVideoElement && params.activeVideoElement.src === seg.url) {
      videoCache.set(seg.url, params.activeVideoElement);
    } else {
      videoCache.set(seg.url, await loadRenderableVideo(seg.url));
    }
  }

  let width = 1080;
  let height = 1920;
  const srcImg = seg?.kind === 'image' ? imageCache.get(seg.url) ?? null : null;
  const srcVid = seg?.kind === 'video' ? videoCache.get(seg.url) ?? null : null;

  if (srcImg && srcImg.naturalWidth > 0 && srcImg.naturalHeight > 0) {
    // Preserve original photo resolution (capped at 4096px edge for browser stability)
    const maxEdge = 4096;
    const scale = Math.min(1, maxEdge / Math.max(srcImg.naturalWidth, srcImg.naturalHeight));
    width = Math.round(srcImg.naturalWidth * scale);
    height = Math.round(srcImg.naturalHeight * scale);
  } else if (srcVid && srcVid.videoWidth > 0 && srcVid.videoHeight > 0) {
    width = srcVid.videoWidth;
    height = srcVid.videoHeight;
  } else {
    const dims = computeExportDimensions(params.aspectRatio, params.exportQuality ?? '1080p');
    width = dims.width;
    height = dims.height;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Brak dostępu do silnika Canvas.');

  const posterImg = params.posterUrl ? await loadRenderableImage(params.posterUrl) : null;
  drawStudioFrame({
    ctx,
    w: width,
    h: height,
    timeSec: params.currentTime,
    exportParams: { ...params, coverPreviewMode: false },
    imageCache,
    videoCache,
    posterImg,
  });

  // Real pixel-level sharpening kernel for high-quality image exports
  if (params.visualFx?.proFilterId || params.visualFx?.colorAdjustments) {
    const grading = computeEffectiveProGrading(
      params.visualFx.proFilterId,
      params.visualFx.filterIntensity ?? 100,
      params.visualFx.colorAdjustments
    );
    const sharpAmount = grading.adjustments.sharpness / 100;
    if (sharpAmount > 0.05) {
      applyUnsharpMask(ctx, width, height, sharpAmount);
    }
  }

  const mime =
    format === 'png'
      ? 'image/png'
      : format === 'webp'
      ? 'image/webp'
      : 'image/jpeg';

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Nie udało się wyeksportować obrazu.'))),
      mime,
      format === 'png' ? undefined : Math.min(1, Math.max(0.6, quality))
    );
  });

  const safeBase = (params.title || 'vibely-photo')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'vibely-photo';
  const filename = `${safeBase}-${Date.now()}.${format}`;
  triggerBlobDownload(blob, filename);
  return { blob, filename, width, height };
}

