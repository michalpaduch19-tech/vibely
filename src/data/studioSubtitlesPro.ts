import { AppLanguage, LANGUAGE_NATIVE_LABELS, SUPPORTED_LANGUAGES } from '../types/vibe';

export type SubtitleStyleCategory =
  | 'tiktok'
  | 'reels'
  | 'shorts'
  | 'cinematic'
  | 'minimal'
  | 'podcast'
  | 'gaming'
  | 'bold'
  | 'karaoke'
  | 'professional'
  | 'creator';

export type SubtitleAnimationId =
  | 'none'
  | 'fade-in'
  | 'fade-out'
  | 'pop-up'
  | 'bounce'
  | 'zoom-in'
  | 'zoom-out'
  | 'slide-up'
  | 'slide-down'
  | 'typewriter'
  | 'karaoke'
  | 'word-highlight'
  | 'smooth-reveal'
  | 'elastic'
  | 'shake'
  | 'glow';

export type SubtitleDisplayMode =
  | 'sentence'
  | 'short-chunks'
  | 'word-by-word'
  | 'tiktok-dynamic';

export type SubtitleSafeMargin = 'none' | 'tiktok' | 'reels' | 'shorts';

export interface ProSubtitleWord {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
  highlight?: boolean;
  customColor?: string;
  customBg?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

export type SubtitleEmotionTag =
  | 'energetic'
  | 'calm'
  | 'urgent'
  | 'question'
  | 'joyful'
  | 'neutral';

export interface ProSubtitleFragmentOverride {
  presetId?: string;
  textColor?: string;
  highlightColor?: string;
  bgColor?: string;
  bgOpacity?: number;
  bold?: boolean;
  uppercase?: boolean;
}

export interface ProSubtitleCue {
  id: string;
  startTime: number;
  endTime: number;
  text: string;
  speaker?: string;
  language?: string;
  emotionTag?: SubtitleEmotionTag;
  styleOverride?: ProSubtitleFragmentOverride;
  words: ProSubtitleWord[];
}

export interface ProSubtitleStylePreset {
  id: string;
  name: string;
  category: SubtitleStyleCategory;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  uppercase: boolean;
  textColor: string;
  highlightColor: string;
  bgColor: string;
  bgOpacity: number;
  bgRadius: number;
  outlineColor: string;
  outlineWidth: number;
  shadowColor: string;
  shadowBlur: number;
  letterSpacing: number;
  lineHeight: number;
  animationId: SubtitleAnimationId;
  previewBadgeBg?: string;
}

export interface ProSubtitleConfig {
  styleId: string;
  displayMode: SubtitleDisplayMode;
  fontFamily: string;
  fontSize: number;       // 12 - 56 px (on 320px stage reference)
  bold: boolean;
  italic: boolean;
  underline: boolean;
  uppercase: boolean;
  textColor: string;
  highlightColor: string;
  bgColor: string;
  bgOpacity: number;      // 0 - 1
  bgRadius: number;       // 0 - 24 px
  paddingX: number;       // 0 - 28 px
  paddingY: number;       // 0 - 18 px
  outlineColor: string;
  outlineWidth: number;   // 0 - 6 px
  shadowColor: string;
  shadowBlur: number;     // 0 - 28 px
  letterSpacing: number;  // -2 - 8 px
  lineHeight: number;     // 0.9 - 1.9
  textAlign: 'left' | 'center' | 'right';
  posX: number;           // 10 - 90 %
  posY: number;           // 12 - 88 %
  rotation: number;       // -30 - 30 deg
  opacity: number;        // 0.1 - 1
  activeWordScale: number; // 1.0 - 1.45
  animationId: SubtitleAnimationId;
  animDuration: number;          // 0.15 - 1.2 s
  animIntensity: number;         // 0.1 - 1.0
  animSpeed: number;             // 0.5 - 2.0
  karaokeWordDuration: number;   // 0.15 - 1.5 s (word pacing / preview cycle)
  wordTransitionDuration: number;// 0.05 - 0.6 s (smooth highlight transition)
  maxCharsPerLine: number;       // 14 - 48
  maxLines: number;       // 1 - 3
  safeMargin: SubtitleSafeMargin;
  avoidFaces: boolean;
  showSpeakers: boolean;
  burnInOnExport: boolean;
}

export interface SavedCustomSubtitleStyle {
  id: string;
  name: string;
  config: Partial<ProSubtitleConfig>;
  createdAt: number;
}

export const SUBTITLE_CATEGORIES: Array<{ id: SubtitleStyleCategory; label: string }> = [
  { id: 'tiktok', label: 'TikTok Viral' },
  { id: 'reels', label: 'Instagram Reels' },
  { id: 'shorts', label: 'YouTube Shorts' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'minimal', label: 'Minimalist' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'bold', label: 'Bold Captions' },
  { id: 'karaoke', label: 'Karaoke' },
  { id: 'professional', label: 'Professional' },
  { id: 'creator', label: 'Modern Creator' },
];

export const SUBTITLE_FONT_OPTIONS: Array<{ id: string; label: string; css: string }> = [
  { id: 'Plus Jakarta Sans', label: 'Jakarta Display', css: '"Plus Jakarta Sans", system-ui, sans-serif' },
  { id: 'Montserrat', label: 'Montserrat Heavy', css: '"Montserrat", "Plus Jakarta Sans", sans-serif' },
  { id: 'Oswald', label: 'Oswald Condensed', css: '"Oswald", Impact, sans-serif' },
  { id: 'Bricolage Grotesque', label: 'Bricolage Bold', css: '"Bricolage Grotesque", sans-serif' },
  { id: 'Playfair Display', label: 'Playfair Serif', css: '"Playfair Display", Georgia, serif' },
  { id: 'JetBrains Mono', label: 'JetBrains Mono', css: '"JetBrains Mono", ui-monospace, monospace' },
  { id: 'Inter', label: 'Clean Sans', css: 'system-ui, -apple-system, sans-serif' },
];

export const SUBTITLE_ANIMATIONS: Array<{
  id: SubtitleAnimationId;
  labelPl: string;
  labelEn: string;
  descPl: string;
  descEn: string;
}> = [
  { id: 'none', labelPl: 'Brak', labelEn: 'None', descPl: 'Statyczne napisy', descEn: 'Static captions' },
  { id: 'fade-in', labelPl: 'Fade In', labelEn: 'Fade In', descPl: 'Płynne pojawienie', descEn: 'Smooth fade in' },
  { id: 'fade-out', labelPl: 'Fade Out', labelEn: 'Fade Out', descPl: 'Płynne wygaszenie', descEn: 'Smooth fade out' },
  { id: 'pop-up', labelPl: 'Pop Up', labelEn: 'Pop Up', descPl: 'Dynamiczne wyskoczenie', descEn: 'Punchy pop entrance' },
  { id: 'bounce', labelPl: 'Bounce', labelEn: 'Bounce', descPl: 'Sprężyste odbicie', descEn: 'Bouncy spring' },
  { id: 'zoom-in', labelPl: 'Zoom In', labelEn: 'Zoom In', descPl: 'Przybliżenie', descEn: 'Scale zoom in' },
  { id: 'zoom-out', labelPl: 'Zoom Out', labelEn: 'Zoom Out', descPl: 'Oddalenie', descEn: 'Scale zoom out' },
  { id: 'slide-up', labelPl: 'Slide Up', labelEn: 'Slide Up', descPl: 'Wjazd z dołu', descEn: 'Slide from bottom' },
  { id: 'slide-down', labelPl: 'Slide Down', labelEn: 'Slide Down', descPl: 'Wjazd z góry', descEn: 'Slide from top' },
  { id: 'typewriter', labelPl: 'Typewriter', labelEn: 'Typewriter', descPl: 'Maszyna do pisania', descEn: 'Typed character reveal' },
  { id: 'karaoke', labelPl: 'Karaoke', labelEn: 'Karaoke', descPl: 'Wypełnianie słów', descEn: 'Word-by-word fill' },
  { id: 'word-highlight', labelPl: 'Word Highlight', labelEn: 'Word Highlight', descPl: 'Podświetlane słowo', descEn: 'Active word pill' },
  { id: 'smooth-reveal', labelPl: 'Smooth Reveal', labelEn: 'Smooth Reveal', descPl: 'Kinowe odkrycie', descEn: 'Cinematic lift' },
  { id: 'elastic', labelPl: 'Elastic', labelEn: 'Elastic', descPl: 'Elastyczny ruch', descEn: 'Elastic overshoot' },
  { id: 'shake', labelPl: 'Shake', labelEn: 'Shake', descPl: 'Energetyczne drganie', descEn: 'Energetic jitter' },
  { id: 'glow', labelPl: 'Glow', labelEn: 'Glow', descPl: 'Pulsująca poświata', descEn: 'Pulsing neon glow' },
];

// 33 Professional Caption Presets (3 per category × 11 categories)
export const PRO_SUBTITLE_STYLES: ProSubtitleStylePreset[] = [
  // TikTok Viral (3)
  {
    id: 'tt_hormozi_pop',
    name: 'Viral Punch',
    category: 'tiktok',
    fontFamily: 'Montserrat',
    fontSize: 22,
    bold: true,
    italic: false,
    uppercase: true,
    textColor: '#FFFFFF',
    highlightColor: '#FACC15',
    bgColor: '#000000',
    bgOpacity: 0,
    bgRadius: 8,
    outlineColor: '#000000',
    outlineWidth: 2.5,
    shadowColor: 'rgba(0,0,0,0.9)',
    shadowBlur: 12,
    letterSpacing: 0.4,
    lineHeight: 1.15,
    animationId: 'pop-up',
  },
  {
    id: 'tt_neon_lime',
    name: 'Electric Lime',
    category: 'tiktok',
    fontFamily: 'Oswald',
    fontSize: 24,
    bold: true,
    italic: false,
    uppercase: true,
    textColor: '#FFFFFF',
    highlightColor: '#A3E635',
    bgColor: '#09090D',
    bgOpacity: 0.72,
    bgRadius: 10,
    outlineColor: '#000000',
    outlineWidth: 1.5,
    shadowColor: 'rgba(163,230,53,0.55)',
    shadowBlur: 14,
    letterSpacing: 0.6,
    lineHeight: 1.12,
    animationId: 'bounce',
  },
  {
    id: 'tt_red_alert',
    name: 'Hook Scarlet',
    category: 'tiktok',
    fontFamily: 'Montserrat',
    fontSize: 21,
    bold: true,
    italic: false,
    uppercase: true,
    textColor: '#FFFFFF',
    highlightColor: '#FB7185',
    bgColor: '#E11D48',
    bgOpacity: 0.9,
    bgRadius: 8,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.65)',
    shadowBlur: 10,
    letterSpacing: 0.5,
    lineHeight: 1.2,
    animationId: 'zoom-in',
  },

  // Instagram Reels (3)
  {
    id: 'ig_glass_soft',
    name: 'Reels Glass',
    category: 'reels',
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 18,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#FFFFFF',
    highlightColor: '#20D6C7',
    bgColor: '#09090D',
    bgOpacity: 0.62,
    bgRadius: 14,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.5)',
    shadowBlur: 12,
    letterSpacing: 0.1,
    lineHeight: 1.3,
    animationId: 'smooth-reveal',
  },
  {
    id: 'ig_clean_white',
    name: 'Editorial White',
    category: 'reels',
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 18,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#09090D',
    highlightColor: '#8B5CF6',
    bgColor: '#FFFFFF',
    bgOpacity: 0.94,
    bgRadius: 12,
    outlineColor: '#FFFFFF',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.35)',
    shadowBlur: 10,
    letterSpacing: -0.2,
    lineHeight: 1.25,
    animationId: 'slide-up',
  },
  {
    id: 'ig_warm_cream',
    name: 'Story Cream',
    category: 'reels',
    fontFamily: 'Playfair Display',
    fontSize: 20,
    bold: false,
    italic: true,
    uppercase: false,
    textColor: '#FEF3C7',
    highlightColor: '#FBBF24',
    bgColor: '#1C1917',
    bgOpacity: 0.45,
    bgRadius: 10,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.75)',
    shadowBlur: 10,
    letterSpacing: 0.2,
    lineHeight: 1.28,
    animationId: 'fade-in',
  },

  // YouTube Shorts (3)
  {
    id: 'yt_mrbeast',
    name: 'Shorts Impact',
    category: 'shorts',
    fontFamily: 'Montserrat',
    fontSize: 23,
    bold: true,
    italic: false,
    uppercase: true,
    textColor: '#FFFFFF',
    highlightColor: '#38BDF8',
    bgColor: '#000000',
    bgOpacity: 0,
    bgRadius: 8,
    outlineColor: '#000000',
    outlineWidth: 3,
    shadowColor: 'rgba(0,0,0,0.95)',
    shadowBlur: 14,
    letterSpacing: 0.3,
    lineHeight: 1.15,
    animationId: 'elastic',
  },
  {
    id: 'yt_marker_yellow',
    name: 'Sun Marker',
    category: 'shorts',
    fontFamily: 'Bricolage Grotesque',
    fontSize: 20,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#09090D',
    highlightColor: '#7C3AED',
    bgColor: '#FACC15',
    bgOpacity: 0.96,
    bgRadius: 10,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.5)',
    shadowBlur: 8,
    letterSpacing: 0,
    lineHeight: 1.25,
    animationId: 'pop-up',
  },
  {
    id: 'yt_crimson_bar',
    name: 'Creator Red',
    category: 'shorts',
    fontFamily: 'Oswald',
    fontSize: 22,
    bold: true,
    italic: false,
    uppercase: true,
    textColor: '#FFFFFF',
    highlightColor: '#FCA5A5',
    bgColor: '#DC2626',
    bgOpacity: 0.88,
    bgRadius: 6,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.75)',
    shadowBlur: 12,
    letterSpacing: 1,
    lineHeight: 1.2,
    animationId: 'slide-up',
  },

  // Cinematic (3)
  {
    id: 'cin_letterbox',
    name: 'Cinema Gold',
    category: 'cinematic',
    fontFamily: 'Playfair Display',
    fontSize: 17,
    bold: false,
    italic: false,
    uppercase: false,
    textColor: '#FEF9C3',
    highlightColor: '#F59E0B',
    bgColor: '#000000',
    bgOpacity: 0,
    bgRadius: 0,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.95)',
    shadowBlur: 10,
    letterSpacing: 0.8,
    lineHeight: 1.35,
    animationId: 'fade-in',
  },
  {
    id: 'cin_film_sub',
    name: '35mm Subtitle',
    category: 'cinematic',
    fontFamily: 'Inter',
    fontSize: 16,
    bold: false,
    italic: false,
    uppercase: false,
    textColor: '#FDE047',
    highlightColor: '#FFFFFF',
    bgColor: '#000000',
    bgOpacity: 0.35,
    bgRadius: 4,
    outlineColor: '#000000',
    outlineWidth: 1,
    shadowColor: 'rgba(0,0,0,0.9)',
    shadowBlur: 6,
    letterSpacing: 0.3,
    lineHeight: 1.3,
    animationId: 'fade-in',
  },
  {
    id: 'cin_noir_serif',
    name: 'Noir Documentary',
    category: 'cinematic',
    fontFamily: 'Playfair Display',
    fontSize: 18,
    bold: false,
    italic: true,
    uppercase: false,
    textColor: '#F4F4F5',
    highlightColor: '#A1A1AA',
    bgColor: '#09090D',
    bgOpacity: 0.52,
    bgRadius: 6,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.85)',
    shadowBlur: 12,
    letterSpacing: 1.2,
    lineHeight: 1.35,
    animationId: 'smooth-reveal',
  },

  // Minimalist (3)
  {
    id: 'min_whisper',
    name: 'Whisper Clean',
    category: 'minimal',
    fontFamily: 'Inter',
    fontSize: 16,
    bold: false,
    italic: false,
    uppercase: false,
    textColor: '#FFFFFF',
    highlightColor: '#E4E4E7',
    bgColor: '#000000',
    bgOpacity: 0,
    bgRadius: 8,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.85)',
    shadowBlur: 8,
    letterSpacing: 0.2,
    lineHeight: 1.32,
    animationId: 'fade-in',
  },
  {
    id: 'min_frosted',
    name: 'Frosted Pill',
    category: 'minimal',
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 16,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#F8FAFC',
    highlightColor: '#20D6C7',
    bgColor: '#0F172A',
    bgOpacity: 0.58,
    bgRadius: 16,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.45)',
    shadowBlur: 10,
    letterSpacing: 0,
    lineHeight: 1.3,
    animationId: 'smooth-reveal',
  },
  {
    id: 'min_mono_note',
    name: 'Studio Mono',
    category: 'minimal',
    fontFamily: 'JetBrains Mono',
    fontSize: 14,
    bold: false,
    italic: false,
    uppercase: false,
    textColor: '#E4E4E7',
    highlightColor: '#20D6C7',
    bgColor: '#09090D',
    bgOpacity: 0.82,
    bgRadius: 6,
    outlineColor: '#27272A',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.6)',
    shadowBlur: 8,
    letterSpacing: 0.3,
    lineHeight: 1.4,
    animationId: 'typewriter',
  },

  // Podcast (3)
  {
    id: 'pod_midnight',
    name: 'Podcast Dark',
    category: 'podcast',
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 19,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#FFFFFF',
    highlightColor: '#8B5CF6',
    bgColor: '#09090D',
    bgOpacity: 0.86,
    bgRadius: 12,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.7)',
    shadowBlur: 14,
    letterSpacing: -0.1,
    lineHeight: 1.28,
    animationId: 'word-highlight',
  },
  {
    id: 'pod_teal_quote',
    name: 'Speaker Teal',
    category: 'podcast',
    fontFamily: 'Bricolage Grotesque',
    fontSize: 19,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#ECFEFF',
    highlightColor: '#20D6C7',
    bgColor: '#0F172A',
    bgOpacity: 0.78,
    bgRadius: 14,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(32,214,199,0.28)',
    shadowBlur: 12,
    letterSpacing: 0,
    lineHeight: 1.3,
    animationId: 'karaoke',
  },
  {
    id: 'pod_studio_gold',
    name: 'Talk Show Amber',
    category: 'podcast',
    fontFamily: 'Montserrat',
    fontSize: 18,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#FFFFFF',
    highlightColor: '#F59E0B',
    bgColor: '#18181B',
    bgOpacity: 0.82,
    bgRadius: 10,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.8)',
    shadowBlur: 10,
    letterSpacing: 0.1,
    lineHeight: 1.25,
    animationId: 'slide-up',
  },

  // Gaming (3)
  {
    id: 'gam_cyber_neon',
    name: 'Cyber Neon',
    category: 'gaming',
    fontFamily: 'JetBrains Mono',
    fontSize: 18,
    bold: true,
    italic: false,
    uppercase: true,
    textColor: '#20D6C7',
    highlightColor: '#F472B6',
    bgColor: '#09090D',
    bgOpacity: 0.84,
    bgRadius: 8,
    outlineColor: '#000000',
    outlineWidth: 1,
    shadowColor: 'rgba(32,214,199,0.75)',
    shadowBlur: 18,
    letterSpacing: 1.1,
    lineHeight: 1.22,
    animationId: 'glow',
  },
  {
    id: 'gam_rage_orange',
    name: 'Clip Boost',
    category: 'gaming',
    fontFamily: 'Oswald',
    fontSize: 23,
    bold: true,
    italic: true,
    uppercase: true,
    textColor: '#FFFFFF',
    highlightColor: '#FB923C',
    bgColor: '#000000',
    bgOpacity: 0,
    bgRadius: 6,
    outlineColor: '#000000',
    outlineWidth: 2.8,
    shadowColor: 'rgba(249,115,22,0.75)',
    shadowBlur: 14,
    letterSpacing: 0.8,
    lineHeight: 1.1,
    animationId: 'shake',
  },
  {
    id: 'gam_violet_arcade',
    name: 'Arcade Pulse',
    category: 'gaming',
    fontFamily: 'Montserrat',
    fontSize: 20,
    bold: true,
    italic: false,
    uppercase: true,
    textColor: '#F5F3FF',
    highlightColor: '#A78BFA',
    bgColor: '#3B0764',
    bgOpacity: 0.78,
    bgRadius: 10,
    outlineColor: '#000000',
    outlineWidth: 1.5,
    shadowColor: 'rgba(139,92,246,0.8)',
    shadowBlur: 16,
    letterSpacing: 0.7,
    lineHeight: 1.18,
    animationId: 'bounce',
  },

  // Bold Captions (3)
  {
    id: 'bld_heavy_block',
    name: 'Heavy Block',
    category: 'bold',
    fontFamily: 'Montserrat',
    fontSize: 24,
    bold: true,
    italic: false,
    uppercase: true,
    textColor: '#FFFFFF',
    highlightColor: '#22D3EE',
    bgColor: '#09090D',
    bgOpacity: 0.92,
    bgRadius: 8,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.85)',
    shadowBlur: 14,
    letterSpacing: 0.5,
    lineHeight: 1.12,
    animationId: 'pop-up',
  },
  {
    id: 'bld_inverted_ink',
    name: 'Bold Invert',
    category: 'bold',
    fontFamily: 'Oswald',
    fontSize: 24,
    bold: true,
    italic: false,
    uppercase: true,
    textColor: '#09090D',
    highlightColor: '#E11D48',
    bgColor: '#FFFFFF',
    bgOpacity: 0.96,
    bgRadius: 6,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.55)',
    shadowBlur: 12,
    letterSpacing: 0.8,
    lineHeight: 1.1,
    animationId: 'zoom-in',
  },
  {
    id: 'bld_violet_slam',
    name: 'Violet Slam',
    category: 'bold',
    fontFamily: 'Bricolage Grotesque',
    fontSize: 22,
    bold: true,
    italic: false,
    uppercase: true,
    textColor: '#FFFFFF',
    highlightColor: '#20D6C7',
    bgColor: '#7C3AED',
    bgOpacity: 0.92,
    bgRadius: 10,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(124,58,237,0.65)',
    shadowBlur: 16,
    letterSpacing: 0.4,
    lineHeight: 1.15,
    animationId: 'elastic',
  },

  // Karaoke (3)
  {
    id: 'kar_gold_fill',
    name: 'Karaoke Gold',
    category: 'karaoke',
    fontFamily: 'Montserrat',
    fontSize: 21,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#FFFFFF',
    highlightColor: '#FACC15',
    bgColor: '#09090D',
    bgOpacity: 0.6,
    bgRadius: 12,
    outlineColor: '#000000',
    outlineWidth: 2,
    shadowColor: 'rgba(0,0,0,0.85)',
    shadowBlur: 12,
    letterSpacing: 0.2,
    lineHeight: 1.24,
    animationId: 'karaoke',
  },
  {
    id: 'kar_teal_glow',
    name: 'Karaoke Mint',
    category: 'karaoke',
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 20,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#D4D4D8',
    highlightColor: '#20D6C7',
    bgColor: '#09090D',
    bgOpacity: 0.7,
    bgRadius: 14,
    outlineColor: '#000000',
    outlineWidth: 1,
    shadowColor: 'rgba(32,214,199,0.55)',
    shadowBlur: 16,
    letterSpacing: 0.1,
    lineHeight: 1.25,
    animationId: 'word-highlight',
  },
  {
    id: 'kar_pink_stage',
    name: 'Stage Sing',
    category: 'karaoke',
    fontFamily: 'Bricolage Grotesque',
    fontSize: 21,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#F4F4F5',
    highlightColor: '#F472B6',
    bgColor: '#18181B',
    bgOpacity: 0.72,
    bgRadius: 12,
    outlineColor: '#000000',
    outlineWidth: 1.5,
    shadowColor: 'rgba(244,114,182,0.5)',
    shadowBlur: 14,
    letterSpacing: 0.1,
    lineHeight: 1.24,
    animationId: 'karaoke',
  },

  // Professional (3)
  {
    id: 'pro_news_clean',
    name: 'Broadcast Bar',
    category: 'professional',
    fontFamily: 'Inter',
    fontSize: 16,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#FFFFFF',
    highlightColor: '#38BDF8',
    bgColor: '#0F172A',
    bgOpacity: 0.92,
    bgRadius: 6,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.65)',
    shadowBlur: 10,
    letterSpacing: 0.1,
    lineHeight: 1.32,
    animationId: 'slide-up',
  },
  {
    id: 'pro_keynote',
    name: 'Keynote Slate',
    category: 'professional',
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 17,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#F8FAFC',
    highlightColor: '#60A5FA',
    bgColor: '#1E293B',
    bgOpacity: 0.85,
    bgRadius: 10,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.55)',
    shadowBlur: 10,
    letterSpacing: 0,
    lineHeight: 1.3,
    animationId: 'fade-in',
  },
  {
    id: 'pro_executive',
    name: 'Executive Light',
    category: 'professional',
    fontFamily: 'Inter',
    fontSize: 16,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#0F172A',
    highlightColor: '#2563EB',
    bgColor: '#F8FAFC',
    bgOpacity: 0.94,
    bgRadius: 8,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(0,0,0,0.35)',
    shadowBlur: 8,
    letterSpacing: 0,
    lineHeight: 1.32,
    animationId: 'smooth-reveal',
  },

  // Modern Creator (3)
  {
    id: 'cre_vibely_sig',
    name: 'Vibely Signature',
    category: 'creator',
    fontFamily: 'Bricolage Grotesque',
    fontSize: 20,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#FFFFFF',
    highlightColor: '#20D6C7',
    bgColor: '#14141C',
    bgOpacity: 0.82,
    bgRadius: 14,
    outlineColor: '#000000',
    outlineWidth: 0,
    shadowColor: 'rgba(139,92,246,0.55)',
    shadowBlur: 16,
    letterSpacing: 0.1,
    lineHeight: 1.24,
    animationId: 'word-highlight',
  },
  {
    id: 'cre_pastel_pop',
    name: 'Creator Soft',
    category: 'creator',
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 19,
    bold: true,
    italic: false,
    uppercase: false,
    textColor: '#FFFFFF',
    highlightColor: '#C4B5FD',
    bgColor: '#18181B',
    bgOpacity: 0.65,
    bgRadius: 16,
    outlineColor: '#000000',
    outlineWidth: 0.5,
    shadowColor: 'rgba(0,0,0,0.7)',
    shadowBlur: 12,
    letterSpacing: 0,
    lineHeight: 1.28,
    animationId: 'pop-up',
  },
  {
    id: 'cre_kinetic',
    name: 'Kinetic Focus',
    category: 'creator',
    fontFamily: 'Montserrat',
    fontSize: 21,
    bold: true,
    italic: true,
    uppercase: true,
    textColor: '#FFFFFF',
    highlightColor: '#34D399',
    bgColor: '#09090D',
    bgOpacity: 0.45,
    bgRadius: 8,
    outlineColor: '#000000',
    outlineWidth: 1.8,
    shadowColor: 'rgba(0,0,0,0.85)',
    shadowBlur: 10,
    letterSpacing: 0.6,
    lineHeight: 1.18,
    animationId: 'zoom-in',
  },
];

export const DEFAULT_PRO_SUBTITLE_CONFIG: ProSubtitleConfig = {
  styleId: 'cre_vibely_sig',
  displayMode: 'tiktok-dynamic',
  fontFamily: 'Bricolage Grotesque',
  fontSize: 20,
  bold: true,
  italic: false,
  underline: false,
  uppercase: false,
  textColor: '#FFFFFF',
  highlightColor: '#20D6C7',
  bgColor: '#14141C',
  bgOpacity: 0.82,
  bgRadius: 14,
  paddingX: 12,
  paddingY: 6,
  outlineColor: '#000000',
  outlineWidth: 0,
  shadowColor: 'rgba(139,92,246,0.55)',
  shadowBlur: 16,
  letterSpacing: 0.1,
  lineHeight: 1.24,
  textAlign: 'center',
  posX: 50,
  posY: 78,
  rotation: 0,
  opacity: 1,
  activeWordScale: 1.16,
  animationId: 'word-highlight',
  animDuration: 0.32,
  animIntensity: 0.8,
  animSpeed: 1,
  karaokeWordDuration: 0.45,
  wordTransitionDuration: 0.18,
  maxCharsPerLine: 26,
  maxLines: 2,
  safeMargin: 'tiktok',
  avoidFaces: true,
  showSpeakers: true,
  burnInOnExport: true,
};

export function applySubtitleStylePreset(
  current: ProSubtitleConfig,
  presetId: string
): ProSubtitleConfig {
  const preset = PRO_SUBTITLE_STYLES.find((s) => s.id === presetId);
  if (!preset) return current;
  return {
    ...current,
    styleId: preset.id,
    fontFamily: preset.fontFamily,
    fontSize: preset.fontSize,
    bold: preset.bold,
    italic: preset.italic,
    uppercase: preset.uppercase,
    textColor: preset.textColor,
    highlightColor: preset.highlightColor,
    bgColor: preset.bgColor,
    bgOpacity: preset.bgOpacity,
    bgRadius: preset.bgRadius,
    outlineColor: preset.outlineColor,
    outlineWidth: preset.outlineWidth,
    shadowColor: preset.shadowColor,
    shadowBlur: preset.shadowBlur,
    letterSpacing: preset.letterSpacing,
    lineHeight: preset.lineHeight,
    animationId: preset.animationId,
  };
}

export function resolveFontCssFamily(fontId: string): string {
  return (
    SUBTITLE_FONT_OPTIONS.find((f) => f.id === fontId)?.css ??
    `"${fontId}", "Plus Jakarta Sans", system-ui, sans-serif`
  );
}

export function buildWordsForCue(
  cueId: string,
  text: string,
  startTime: number,
  endTime: number,
  existing?: ProSubtitleWord[]
): ProSubtitleWord[] {
  const tokens = text
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return [];
  const dur = Math.max(0.25, endTime - startTime);
  const totalWeight = tokens.reduce((acc, w) => acc + Math.max(2, w.length), 0);
  let cursor = startTime;

  return tokens.map((word, idx) => {
    const share = (Math.max(2, word.length) / totalWeight) * dur;
    const wStart = Number(cursor.toFixed(2));
    const wEnd = Number((idx === tokens.length - 1 ? endTime : cursor + share).toFixed(2));
    cursor += share;
    const prevMatch =
      existing && existing[idx] && existing[idx].text.toLowerCase() === word.toLowerCase()
        ? existing[idx]
        : undefined;
    return {
      id: prevMatch?.id ?? `${cueId}_w${idx}`,
      text: word,
      startTime: wStart,
      endTime: Math.max(wStart + 0.06, wEnd),
      highlight: prevMatch?.highlight,
      customColor: prevMatch?.customColor,
      customBg: prevMatch?.customBg,
      bold: prevMatch?.bold,
      italic: prevMatch?.italic,
      underline: prevMatch?.underline,
    };
  });
}

export function parseCaptionsTextToCues(
  raw: string,
  totalDuration: number
): ProSubtitleCue[] {
  if (!raw || !raw.trim()) return [];
  const safeDur = Math.max(2, totalDuration || 15);
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed: Array<{ start: number | null; text: string; speaker?: string }> = lines.map(
    (line) => {
      const m = line.match(/^\[(\d{1,2}):(\d{2})(?:\.(\d{1,2}))?\]\s*(.+)$/);
      if (m) {
        const mins = Number(m[1]);
        const secs = Number(m[2]);
        const frac = m[3] ? Number(`0.${m[3]}`) : 0;
        let body = m[4].trim();
        let speaker: string | undefined;
        const spMatch = body.match(/^([A-Za-zÀ-ž0-9 _]{2,20}):\s+(.+)$/);
        if (spMatch) {
          speaker = spMatch[1].trim();
          body = spMatch[2].trim();
        }
        return { start: mins * 60 + secs + frac, text: body, speaker };
      }
      let body = line;
      let speaker: string | undefined;
      const spMatch = body.match(/^([A-Za-zÀ-ž0-9 _]{2,20}):\s+(.+)$/);
      if (spMatch) {
        speaker = spMatch[1].trim();
        body = spMatch[2].trim();
      }
      return { start: null, text: body, speaker };
    }
  );

  const hasTimestamps = parsed.some((p) => p.start !== null);
  return parsed.map((item, idx) => {
    const id = `cue_${idx}_${Math.abs(item.text.length * 31 + idx)}`;
    const startTime = hasTimestamps
      ? item.start ?? (idx === 0 ? 0 : (parsed[idx - 1].start ?? 0) + 2)
      : Number(((idx / parsed.length) * safeDur).toFixed(2));
    const nextStart = hasTimestamps
      ? parsed[idx + 1]?.start ?? Math.min(safeDur, startTime + 3.2)
      : Number((((idx + 1) / parsed.length) * safeDur).toFixed(2));
    const endTime = Number(Math.max(startTime + 0.5, Math.min(safeDur + 2, nextStart)).toFixed(2));
    return {
      id,
      startTime,
      endTime,
      text: item.text,
      speaker: item.speaker,
      words: buildWordsForCue(id, item.text, startTime, endTime),
    };
  });
}

function formatCueStamp(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function serializeCuesToCaptionsText(cues: ProSubtitleCue[]): string {
  return [...cues]
    .sort((a, b) => a.startTime - b.startTime)
    .map((c) => {
      const prefix = c.speaker ? `${c.speaker}: ` : '';
      return `[${formatCueStamp(c.startTime)}] ${prefix}${c.text.trim()}`;
    })
    .join('\n');
}

export function reformatCuesByMode(
  cues: ProSubtitleCue[],
  mode: SubtitleDisplayMode,
  maxCharsPerLine = 26
): ProSubtitleCue[] {
  const out: ProSubtitleCue[] = [];
  cues.forEach((cue, cIdx) => {
    const words =
      cue.words.length > 0
        ? cue.words
        : buildWordsForCue(cue.id, cue.text, cue.startTime, cue.endTime);
    if (words.length === 0) return;

    if (mode === 'sentence') {
      out.push({ ...cue, words });
      return;
    }

    if (mode === 'word-by-word') {
      words.forEach((w, wIdx) => {
        const id = `${cue.id}_wbw_${wIdx}`;
        out.push({
          id,
          startTime: w.startTime,
          endTime: Math.max(w.startTime + 0.15, w.endTime),
          text: w.text,
          speaker: cue.speaker,
          language: cue.language,
          words: [{ ...w, id: `${id}_w0` }],
        });
      });
      return;
    }

    // short-chunks (3-5 words or maxCharsPerLine) | tiktok-dynamic (2-3 words)
    const maxWords = mode === 'tiktok-dynamic' ? 3 : 5;
    const maxLen = mode === 'tiktok-dynamic' ? Math.min(20, maxCharsPerLine) : maxCharsPerLine;
    let bucket: ProSubtitleWord[] = [];
    let chunkIdx = 0;

    const flush = () => {
      if (bucket.length === 0) return;
      const id = `${cue.id}_chk_${cIdx}_${chunkIdx}`;
      chunkIdx += 1;
      out.push({
        id,
        startTime: bucket[0].startTime,
        endTime: Math.max(bucket[0].startTime + 0.25, bucket[bucket.length - 1].endTime),
        text: bucket.map((b) => b.text).join(' '),
        speaker: cue.speaker,
        language: cue.language,
        words: bucket,
      });
      bucket = [];
    };

    for (const w of words) {
      const candidateLen = [...bucket.map((b) => b.text), w.text].join(' ').length;
      if (bucket.length > 0 && (bucket.length >= maxWords || candidateLen > maxLen)) {
        flush();
      }
      bucket.push(w);
    }
    flush();
  });
  return out;
}

export function splitSubtitleCueAtMidpoint(cue: ProSubtitleCue): [ProSubtitleCue, ProSubtitleCue] | null {
  const words = cue.text.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return null;
  const splitIdx = Math.ceil(words.length / 2);
  const midTime = Number(((cue.startTime + cue.endTime) / 2).toFixed(2));
  const idA = `${cue.id}_a_${Date.now().toString(36).slice(-3)}`;
  const idB = `${cue.id}_b_${Date.now().toString(36).slice(-3)}`;
  const textA = words.slice(0, splitIdx).join(' ');
  const textB = words.slice(splitIdx).join(' ');
  return [
    {
      id: idA,
      startTime: cue.startTime,
      endTime: midTime,
      text: textA,
      speaker: cue.speaker,
      words: buildWordsForCue(idA, textA, cue.startTime, midTime),
    },
    {
      id: idB,
      startTime: midTime,
      endTime: cue.endTime,
      text: textB,
      speaker: cue.speaker,
      words: buildWordsForCue(idB, textB, midTime, cue.endTime),
    },
  ];
}

export function mergeSubtitleCues(a: ProSubtitleCue, b: ProSubtitleCue): ProSubtitleCue {
  const id = a.id;
  const startTime = Math.min(a.startTime, b.startTime);
  const endTime = Math.max(a.endTime, b.endTime);
  const text = `${a.text.trim()} ${b.text.trim()}`.trim();
  return {
    id,
    startTime,
    endTime,
    text,
    speaker: a.speaker || b.speaker,
    words: buildWordsForCue(id, text, startTime, endTime),
  };
}

export function wrapCaptionLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && candidate.length > maxCharsPerLine && lines.length < maxLines - 1) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, Math.max(1, maxLines));
}

function formatSrtTime(sec: number): string {
  const safe = Math.max(0, sec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.floor((safe % 1) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function formatVttTime(sec: number): string {
  return formatSrtTime(sec).replace(',', '.');
}

export function exportCuesToSRT(cues: ProSubtitleCue[]): string {
  return [...cues]
    .sort((a, b) => a.startTime - b.startTime)
    .map((cue, idx) => {
      const prefix = cue.speaker ? `${cue.speaker}: ` : '';
      return `${idx + 1}\n${formatSrtTime(cue.startTime)} --> ${formatSrtTime(cue.endTime)}\n${prefix}${cue.text.trim()}`;
    })
    .join('\n\n');
}

export function exportCuesToVTT(cues: ProSubtitleCue[], lang?: string): string {
  const header = lang ? `WEBVTT\nLanguage: ${lang}\n\n` : 'WEBVTT\n\n';
  const body = [...cues]
    .sort((a, b) => a.startTime - b.startTime)
    .map((cue) => {
      const prefix = cue.speaker ? `<v ${cue.speaker}>` : '';
      return `${formatVttTime(cue.startTime)} --> ${formatVttTime(cue.endTime)}\n${prefix}${cue.text.trim()}`;
    })
    .join('\n\n');
  return `${header}${body}\n`;
}

export function downloadSubtitleFile(
  cues: ProSubtitleCue[],
  format: 'srt' | 'vtt',
  baseTitle = 'vibely-subtitles',
  languageCode?: string
): void {
  const safeLang = languageCode ? normalizeSubtitleLangCode(languageCode) : undefined;
  const content = format === 'vtt' ? exportCuesToVTT(cues, safeLang) : exportCuesToSRT(cues);
  const mime = format === 'vtt' ? 'text/vtt;charset=utf-8' : 'application/x-subrip;charset=utf-8';
  const blob = new Blob([content], { type: mime });
  const safeBase =
    baseTitle
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'vibely-subtitles';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeLang ? `${safeBase}.${safeLang}.${format}` : `${safeBase}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function computeSubtitleAnimMotion(
  animationId: SubtitleAnimationId,
  elapsedSec: number,
  remainingSec: number,
  durationSec = 0.32,
  intensity = 0.8,
  speed = 1
): { opacity: number; scale: number; translateX: number; translateY: number; revealRatio: number; glowBoost: number } {
  const effDur = Math.max(0.08, durationSec / Math.max(0.4, speed));
  const t = Math.min(1, Math.max(0, elapsedSec / effDur));
  const eased = 1 - Math.pow(1 - t, 3);
  const k = Math.min(1.5, Math.max(0.1, intensity));

  switch (animationId) {
    case 'fade-in':
      return { opacity: eased, scale: 1, translateX: 0, translateY: 0, revealRatio: 1, glowBoost: 0 };
    case 'fade-out': {
      const fadeOut = remainingSec < effDur ? Math.max(0, remainingSec / effDur) : 1;
      return { opacity: fadeOut, scale: 1, translateX: 0, translateY: 0, revealRatio: 1, glowBoost: 0 };
    }
    case 'pop-up': {
      const overshoot =
        t < 0.65
          ? 1 - 0.35 * k + (t / 0.65) * (0.45 * k)
          : 1 + 0.1 * k - ((t - 0.65) / 0.35) * (0.1 * k);
      return { opacity: Math.min(1, t * 3), scale: overshoot, translateX: 0, translateY: 0, revealRatio: 1, glowBoost: 0 };
    }
    case 'bounce': {
      const bounce = 1 + Math.sin(t * Math.PI * 2.5) * (1 - t) * 0.22 * k;
      return { opacity: Math.min(1, t * 2.5), scale: bounce, translateX: 0, translateY: -Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t) * 14 * k, revealRatio: 1, glowBoost: 0 };
    }
    case 'zoom-in':
      return { opacity: eased, scale: 0.72 + eased * 0.28, translateX: 0, translateY: 0, revealRatio: 1, glowBoost: 0 };
    case 'zoom-out':
      return { opacity: eased, scale: 1 + (1 - eased) * 0.35 * k, translateX: 0, translateY: 0, revealRatio: 1, glowBoost: 0 };
    case 'slide-up':
      return { opacity: eased, scale: 1, translateX: 0, translateY: (1 - eased) * 26 * k, revealRatio: 1, glowBoost: 0 };
    case 'slide-down':
      return { opacity: eased, scale: 1, translateX: 0, translateY: -(1 - eased) * 26 * k, revealRatio: 1, glowBoost: 0 };
    case 'typewriter':
      return { opacity: 1, scale: 1, translateX: 0, translateY: 0, revealRatio: Math.min(1, elapsedSec / Math.max(0.25, effDur * 2.8)), glowBoost: 0 };
    case 'smooth-reveal':
      return { opacity: eased, scale: 0.96 + eased * 0.04, translateX: 0, translateY: (1 - eased) * 14 * k, revealRatio: 1, glowBoost: 0 };
    case 'elastic': {
      const s = t === 0 || t === 1 ? t : Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
      return { opacity: Math.min(1, t * 3), scale: 0.75 + s * 0.25, translateX: 0, translateY: 0, revealRatio: 1, glowBoost: 0 };
    }
    case 'shake': {
      const wave = t < 0.85 ? Math.sin(elapsedSec * 45 * speed) * (1 - t) * 7 * k : 0;
      return { opacity: 1, scale: 1, translateX: wave, translateY: 0, revealRatio: 1, glowBoost: 0 };
    }
    case 'glow': {
      const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 5 * speed);
      return { opacity: 1, scale: 1, translateX: 0, translateY: 0, revealRatio: 1, glowBoost: pulse * k };
    }
    case 'karaoke':
    case 'word-highlight':
    case 'none':
    default:
      return { opacity: 1, scale: 1, translateX: 0, translateY: 0, revealRatio: 1, glowBoost: 0 };
  }
}

const CUSTOM_STYLE_KEY = 'vibely_studio_custom_subtitle_styles_v1';

export function loadCustomSubtitleStyles(): SavedCustomSubtitleStyle[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_STYLE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomSubtitleStyle(name: string, config: ProSubtitleConfig): SavedCustomSubtitleStyle[] {
  const current = loadCustomSubtitleStyles();
  const next: SavedCustomSubtitleStyle[] = [
    {
      id: `substyle_${Date.now().toString(36)}`,
      name: name.trim().slice(0, 40) || 'Mój styl',
      config: { ...config },
      createdAt: Date.now(),
    },
    ...current,
  ].slice(0, 30);
  try {
    window.localStorage.setItem(CUSTOM_STYLE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota
  }
  return next;
}

export function deleteCustomSubtitleStyle(id: string): SavedCustomSubtitleStyle[] {
  const next = loadCustomSubtitleStyles().filter((s) => s.id !== id);
  try {
    window.localStorage.setItem(CUSTOM_STYLE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota
  }
  return next;
}

export interface SubtitleLanguageMeta {
  code: AppLanguage;
  nativeName: string;
  englishName: string;
  bcp47: string;
  rtl?: boolean;
}

const ENGLISH_NAMES_MAP: Record<AppLanguage, string> = {
  pl: 'Polish',
  en: 'English',
  de: 'German',
  es: 'Spanish',
  it: 'Italian',
  uk: 'Ukrainian',
  pt: 'Portuguese',
  nl: 'Dutch',
  cs: 'Czech',
  sk: 'Slovak',
  bg: 'Bulgarian',
  hr: 'Croatian',
  tr: 'Turkish',
  sv: 'Swedish',
  no: 'Norwegian',
  da: 'Danish',
  fi: 'Finnish',
  el: 'Greek',
  ro: 'Romanian',
  hu: 'Hungarian',
  zh: 'Chinese (Simplified)',
  ja: 'Japanese',
  ko: 'Korean',
  hi: 'Hindi',
  vi: 'Vietnamese',
  id: 'Indonesian',
  th: 'Thai',
  ar: 'Arabic',
  ru: 'Russian',
  fr: 'French',
  ca: 'Catalan',
  et: 'Estonian',
  lt: 'Lithuanian',
  lv: 'Latvian',
  sl: 'Slovenian',
  sr: 'Serbian',
  bs: 'Bosnian',
  mk: 'Macedonian',
  sq: 'Albanian',
  is: 'Icelandic',
  ga: 'Irish',
  ms: 'Malay',
  tl: 'Filipino (Tagalog)',
  he: 'Hebrew',
  fa: 'Persian (Farsi)',
  bn: 'Bengali',
  ur: 'Urdu',
  sw: 'Swahili',
  ta: 'Tamil',
  ka: 'Georgian',
};

const BCP47_MAP: Record<AppLanguage, string> = {
  pl: 'pl-PL',
  en: 'en-US',
  de: 'de-DE',
  es: 'es-ES',
  it: 'it-IT',
  uk: 'uk-UA',
  pt: 'pt-PT',
  nl: 'nl-NL',
  cs: 'cs-CZ',
  sk: 'sk-SK',
  bg: 'bg-BG',
  hr: 'hr-HR',
  tr: 'tr-TR',
  sv: 'sv-SE',
  no: 'nb-NO',
  da: 'da-DK',
  fi: 'fi-FI',
  el: 'el-GR',
  ro: 'ro-RO',
  hu: 'hu-HU',
  zh: 'zh-CN',
  ja: 'ja-JP',
  ko: 'ko-KR',
  hi: 'hi-IN',
  vi: 'vi-VN',
  id: 'id-ID',
  th: 'th-TH',
  ar: 'ar-SA',
  ru: 'ru-RU',
  fr: 'fr-FR',
  ca: 'ca-ES',
  et: 'et-EE',
  lt: 'lt-LT',
  lv: 'lv-LV',
  sl: 'sl-SI',
  sr: 'sr-RS',
  bs: 'bs-BA',
  mk: 'mk-MK',
  sq: 'sq-AL',
  is: 'is-IS',
  ga: 'ga-IE',
  ms: 'ms-MY',
  tl: 'fil-PH',
  he: 'he-IL',
  fa: 'fa-IR',
  bn: 'bn-BD',
  ur: 'ur-PK',
  sw: 'sw-KE',
  ta: 'ta-IN',
  ka: 'ka-GE',
};

const RTL_LANGS = new Set<AppLanguage>(['ar', 'he', 'fa', 'ur']);

export const STUDIO_SUBTITLE_LANGUAGES: readonly SubtitleLanguageMeta[] = SUPPORTED_LANGUAGES.map(
  (code) => ({
    code,
    nativeName: LANGUAGE_NATIVE_LABELS[code],
    englishName: ENGLISH_NAMES_MAP[code],
    bcp47: BCP47_MAP[code],
    rtl: RTL_LANGS.has(code),
  })
);

const SUBTITLE_LANG_MAP = new Map<string, SubtitleLanguageMeta>(
  STUDIO_SUBTITLE_LANGUAGES.map((meta) => [meta.code, meta])
);

export function normalizeSubtitleLangCode(raw?: string | null): AppLanguage {
  const clean = (raw || '').trim().toLowerCase().split(/[-_]/)[0];
  if (clean && SUBTITLE_LANG_MAP.has(clean)) {
    return clean as AppLanguage;
  }
  return 'pl';
}

export function getSubtitleLanguageMeta(raw?: string | null): SubtitleLanguageMeta {
  const code = normalizeSubtitleLangCode(raw);
  return SUBTITLE_LANG_MAP.get(code) ?? STUDIO_SUBTITLE_LANGUAGES[0];
}

export function isRtlSubtitleLanguage(raw?: string | null): boolean {
  const clean = (raw || '').trim().toLowerCase().split(/[-_]/)[0];
  return Boolean(clean && RTL_LANGS.has(clean as AppLanguage));
}

export function syncSubtitleTrackTimestamps(
  sourceCues: ProSubtitleCue[],
  targetCues: ProSubtitleCue[],
  targetLang?: string
): ProSubtitleCue[] {
  const src = [...sourceCues].sort((a, b) => a.startTime - b.startTime);
  const tgt = [...targetCues].sort((a, b) => a.startTime - b.startTime);
  if (src.length === 0 || tgt.length === 0) return tgt;

  const langCode = targetLang ? normalizeSubtitleLangCode(targetLang) : undefined;

  if (src.length === tgt.length) {
    return tgt.map((cue, idx) => {
      const ref = src[idx];
      const startTime = Number(ref.startTime.toFixed(2));
      const endTime = Number(Math.max(startTime + 0.3, ref.endTime).toFixed(2));
      return {
        ...cue,
        startTime,
        endTime,
        speaker: cue.speaker || ref.speaker,
        language: langCode ?? cue.language,
        words: buildWordsForCue(cue.id, cue.text, startTime, endTime),
      };
    });
  }

  const srcStart = src[0].startTime;
  const srcEnd = Math.max(srcStart + 0.5, src[src.length - 1].endTime);
  const srcSpan = srcEnd - srcStart;
  const tgtStart = tgt[0].startTime;
  const tgtEnd = Math.max(tgtStart + 0.5, tgt[tgt.length - 1].endTime);
  const tgtSpan = Math.max(0.5, tgtEnd - tgtStart);

  return tgt.map((cue) => {
    const startRatio = Math.max(0, Math.min(1, (cue.startTime - tgtStart) / tgtSpan));
    const endRatio = Math.max(startRatio + 0.01, Math.min(1, (cue.endTime - tgtStart) / tgtSpan));
    const startTime = Number((srcStart + startRatio * srcSpan).toFixed(2));
    const endTime = Number(Math.max(startTime + 0.3, srcStart + endRatio * srcSpan).toFixed(2));
    return {
      ...cue,
      startTime,
      endTime,
      language: langCode ?? cue.language,
      words: buildWordsForCue(cue.id, cue.text, startTime, endTime),
    };
  });
}

const LANG_TRACKS_PREFIX = 'vibely_studio_subtitle_tracks_v1_';

function makeTracksStorageKey(projectKey: string): string {
  const safe =
    (projectKey || 'default')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .slice(0, 48) || 'default';
  return `${LANG_TRACKS_PREFIX}${safe}`;
}

export function loadSubtitleLanguageTracks(
  projectKey: string
): { originLang?: AppLanguage; tracks: Partial<Record<AppLanguage, ProSubtitleCue[]>> } {
  if (typeof window === 'undefined') return { tracks: {} };
  try {
    const raw = window.localStorage.getItem(makeTracksStorageKey(projectKey));
    if (!raw) return { tracks: {} };
    const parsed = JSON.parse(raw) as {
      originLang?: string;
      tracks?: Record<string, ProSubtitleCue[]>;
    };
    const tracks: Partial<Record<AppLanguage, ProSubtitleCue[]>> = {};
    if (parsed?.tracks && typeof parsed.tracks === 'object') {
      for (const [k, v] of Object.entries(parsed.tracks)) {
        if (SUBTITLE_LANG_MAP.has(k) && Array.isArray(v)) {
          tracks[k as AppLanguage] = v;
        }
      }
    }
    return {
      originLang: parsed?.originLang ? normalizeSubtitleLangCode(parsed.originLang) : undefined,
      tracks,
    };
  } catch {
    return { tracks: {} };
  }
}

export function saveSubtitleLanguageTracks(
  projectKey: string,
  originLang: AppLanguage,
  tracks: Partial<Record<AppLanguage, ProSubtitleCue[]>>
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      makeTracksStorageKey(projectKey),
      JSON.stringify({ originLang, tracks })
    );
  } catch {
    // ignore storage quota errors
  }
}

export interface SubtitleEmotionSuggestion {
  emotion: SubtitleEmotionTag;
  labelPl: string;
  labelEn: string;
  reasonPl: string;
  reasonEn: string;
  suggestedStyleId: string;
  suggestedStyleName: string;
  confidence: number;
}

export function detectEmotionStyleSuggestion(
  cues: ProSubtitleCue[]
): SubtitleEmotionSuggestion {
  if (cues.length === 0) {
    return {
      emotion: 'neutral',
      labelPl: 'Neutralny / Informacyjny',
      labelEn: 'Neutral / Informative',
      reasonPl: 'Dodaj napisy, aby AI dokładnie oceniło energię wypowiedzi.',
      reasonEn: 'Add captions so AI can assess vocal tone and pacing.',
      suggestedStyleId: PRO_SUBTITLE_STYLES[0]?.id ?? 'tt_hormozi_pop',
      suggestedStyleName: PRO_SUBTITLE_STYLES[0]?.name ?? 'Viral Punch',
      confidence: 70,
    };
  }
  const combined = cues.map((c) => c.text).join(' ');
  const exclamations = (combined.match(/!/g) || []).length;
  const questions = (combined.match(/\?/g) || []).length;
  const words = combined.trim().split(/\s+/).filter(Boolean);
  const totalSec = Math.max(
    1,
    Math.max(...cues.map((c) => c.endTime)) - Math.min(...cues.map((c) => c.startTime))
  );
  const wps = words.length / totalSec;

  const urgentHit = /(uwaga|stop|błąd|pilne|nie rób|koniec|warning|mistake|urgent|never)/i.test(combined);
  const joyfulHit = /(super|extra|genialn|kocham|wow|niesamowit|amazing|love|great|best)/i.test(combined);

  let emotion: SubtitleEmotionTag = 'neutral';
  let suggestedStyleId = 'minimal_clean';
  let labelPl = 'Spokojny / Narracyjny';
  let labelEn = 'Calm / Narrative';
  let reasonPl = 'Równe tempo wypowiedzi dobrze współgra z czytelnym stylem minimalistycznym.';
  let reasonEn = 'Steady delivery pairs well with a clean minimalist style.';
  let confidence = 82;

  if (urgentHit) {
    emotion = 'urgent';
    suggestedStyleId = 'bold_impact';
    labelPl = 'Mocny / Ostrzegawczy';
    labelEn = 'Urgent / Emphatic';
    reasonPl = 'Wykryto mocne słowa kluczowe — sugerujemy wyrazisty styl o wysokim kontraście.';
    reasonEn = 'Strong warning words detected — high-contrast bold style suggested.';
    confidence = 91;
  } else if (questions >= Math.max(1, Math.floor(cues.length / 3))) {
    emotion = 'question';
    suggestedStyleId = 'tt_hormozi_pop';
    labelPl = 'Pytający / Angażujący';
    labelEn = 'Questioning / Hooky';
    reasonPl = 'Wiele pytań sugeruje dynamiczny styl z podświetleniem kluczowych słów.';
    reasonEn = 'Frequent questions pair best with punchy word highlighting.';
    confidence = 88;
  } else if (exclamations >= 1 || wps >= 3.2 || joyfulHit) {
    emotion = joyfulHit ? 'joyful' : 'energetic';
    suggestedStyleId = joyfulHit ? 'karaoke_neon' : 'tt_neon_lime';
    labelPl = joyfulHit ? 'Entuzjastyczny / Pozytywny' : 'Energiczny / Dynamiczny';
    labelEn = joyfulHit ? 'Joyful / Upbeat' : 'Energetic / Fast';
    reasonPl = `Szybkie tempo (${wps.toFixed(1)} sł./s) lub wykrzyknienia — zalecamy żywy styl TikTok/Karaoke.`;
    reasonEn = `High energy (${wps.toFixed(1)} w/s) detected — vibrant TikTok/Karaoke preset recommended.`;
    confidence = 90;
  } else if (wps <= 2.1) {
    emotion = 'calm';
    suggestedStyleId = 'cine_gold';
    labelPl = 'Kinowy / Spokojny';
    labelEn = 'Cinematic / Calm';
    reasonPl = `Spokojne tempo (${wps.toFixed(1)} sł./s) — filmowy, elegancki styl podkreśli nastrój.`;
    reasonEn = `Relaxed cadence (${wps.toFixed(1)} w/s) — cinematic preset complements the mood.`;
    confidence = 86;
  }

  const preset =
    PRO_SUBTITLE_STYLES.find((s) => s.id === suggestedStyleId) ||
    PRO_SUBTITLE_STYLES[0];

  return {
    emotion,
    labelPl,
    labelEn,
    reasonPl,
    reasonEn,
    suggestedStyleId: preset.id,
    suggestedStyleName: preset.name,
    confidence,
  };
}

export function measureSpeechPaceWps(cues: ProSubtitleCue[]): number {
  if (cues.length === 0) return 0;
  const wordCount = cues.reduce(
    (sum, c) => sum + c.text.trim().split(/\s+/).filter(Boolean).length,
    0
  );
  const start = Math.min(...cues.map((c) => c.startTime));
  const end = Math.max(...cues.map((c) => c.endTime));
  const span = Math.max(1, end - start);
  return Number((wordCount / span).toFixed(2));
}

export function retimeCuesToSpeechPace(
  cues: ProSubtitleCue[],
  paceMultiplier: number,
  maxTotalDuration: number
): ProSubtitleCue[] {
  if (cues.length === 0) return cues;
  const mult = Math.max(0.65, Math.min(1.6, paceMultiplier));
  const sorted = [...cues].sort((a, b) => a.startTime - b.startTime);
  let cursor = sorted[0].startTime;
  const maxEnd = Math.max(5, maxTotalDuration);

  return sorted.map((cue) => {
    const baseDur = Math.max(0.5, cue.endTime - cue.startTime);
    const nextDur = Math.max(0.45, Number((baseDur / mult).toFixed(2)));
    const nextStart = Number(Math.min(maxEnd - 0.45, cursor).toFixed(2));
    const nextEnd = Number(Math.min(maxEnd, nextStart + nextDur).toFixed(2));
    cursor = nextEnd + 0.08;
    const safeEnd = Math.max(nextStart + 0.4, nextEnd);
    return {
      ...cue,
      startTime: nextStart,
      endTime: safeEnd,
      words: buildWordsForCue(cue.id, cue.text, nextStart, safeEnd, cue.words),
    };
  });
}


