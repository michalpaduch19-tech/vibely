import {
  StudioAspectRatio,
  StudioFilterPreset,
  StudioTransitionType,
  VibeItem,
} from '../types/vibe';
import { StudioSynthTrackId } from '../utils/studioAudio';
import { StudioCaptionStyle, StudioEffectId } from '../utils/studioPreferences';

export type StudioTemplateCategory =
  | 'All'
  | 'Trending'
  | 'Lifestyle'
  | 'Travel'
  | 'Music'
  | 'Fashion'
  | 'Gaming'
  | 'Vlog'
  | 'Cinematic'
  | 'Photo Slideshow'
  | 'Daily Moments';

export const STUDIO_TEMPLATE_CATEGORIES: StudioTemplateCategory[] = [
  'All',
  'Trending',
  'Lifestyle',
  'Travel',
  'Music',
  'Fashion',
  'Gaming',
  'Vlog',
  'Cinematic',
  'Photo Slideshow',
  'Daily Moments',
];

export interface StudioTemplateDefinition {
  id: string;
  namePl: string;
  nameEn: string;
  category: Exclude<StudioTemplateCategory, 'All'>;
  durationSeconds: number;
  requiredClips: number;
  aspectRatio: StudioAspectRatio;
  backdropVariant: VibeItem['backdropVariant'];
  filterPreset: StudioFilterPreset;
  effectId: StudioEffectId;
  transition: StudioTransitionType;
  captionStyle: StudioCaptionStyle;
  synthTrackId?: StudioSynthTrackId;
  gradientClass: string;
  hookTextPl: string;
  hookTextEn: string;
  hashtags: string[];
  letterbox?: boolean;
  vignette?: number;
  grain?: number;
}

export const STUDIO_TEMPLATES: StudioTemplateDefinition[] = [
  {
    id: 'tpl-viral-beat',
    namePl: 'Pulsująca Rolka 9:16',
    nameEn: 'Pulse Beat Reel',
    category: 'Trending',
    durationSeconds: 15,
    requiredClips: 4,
    aspectRatio: '9:16',
    backdropVariant: 'violet-blue',
    filterPreset: 'vivid',
    effectId: 'neon',
    transition: 'zoom-fade',
    captionStyle: 'highlight',
    synthTrackId: 'vibely-synth-pulse',
    gradientClass: 'from-[#8B5CF6] via-[#2b1758] to-[#20D6C7]',
    hookTextPl: 'Zobacz do końca ⚡',
    hookTextEn: 'Watch till the end ⚡',
    hashtags: ['#trending', '#vibely', '#rolka', '#montaz'],
  },
  {
    id: 'tpl-daily-aesthetic',
    namePl: 'Poranny Lifestyle',
    nameEn: 'Morning Lifestyle',
    category: 'Lifestyle',
    durationSeconds: 18,
    requiredClips: 3,
    aspectRatio: '9:16',
    backdropVariant: 'lavender-mist',
    filterPreset: 'warm',
    effectId: 'glow',
    transition: 'fade',
    captionStyle: 'minimal',
    synthTrackId: 'vibely-synth-lofi',
    gradientClass: 'from-[#f59e0b]/80 via-[#3b2540] to-[#8B5CF6]',
    hookTextPl: 'Mój spokojny poranek ✨',
    hookTextEn: 'My calm morning routine ✨',
    hashtags: ['#lifestyle', '#morning', '#aesthetic'],
    vignette: 0.2,
  },
  {
    id: 'tpl-travel-diary',
    namePl: 'Dziennik Podróży',
    nameEn: 'Travel Diary',
    category: 'Travel',
    durationSeconds: 24,
    requiredClips: 5,
    aspectRatio: '9:16',
    backdropVariant: 'mint-navy',
    filterPreset: 'cinema',
    effectId: 'cinematic',
    transition: 'slide-left',
    captionStyle: 'classic',
    synthTrackId: 'vibely-synth-chime',
    gradientClass: 'from-[#0ea5e9] via-[#0f172a] to-[#20D6C7]',
    hookTextPl: 'Nowe miejsce na mapie 🌍',
    hookTextEn: 'New stop on the map 🌍',
    hashtags: ['#travel', '#podroze', '#explore'],
    letterbox: true,
    vignette: 0.3,
  },
  {
    id: 'tpl-music-drop',
    namePl: 'Klubowy Drop',
    nameEn: 'Music Drop Cut',
    category: 'Music',
    durationSeconds: 12,
    requiredClips: 4,
    aspectRatio: '9:16',
    backdropVariant: 'violet-blue',
    filterPreset: 'cool',
    effectId: 'glitch',
    transition: 'zoom-fade',
    captionStyle: 'neon',
    synthTrackId: 'vibely-synth-pulse',
    gradientClass: 'from-[#7c3aed] via-[#09090d] to-[#ec4899]',
    hookTextPl: 'Włącz dźwięk 🎧',
    hookTextEn: 'Turn sound on 🎧',
    hashtags: ['#music', '#beatdrop', '#soundon'],
  },
  {
    id: 'tpl-fashion-lookbook',
    namePl: 'Lookbook & Styl',
    nameEn: 'Fashion Lookbook',
    category: 'Fashion',
    durationSeconds: 16,
    requiredClips: 3,
    aspectRatio: '4:5',
    backdropVariant: 'lavender-mist',
    filterPreset: 'fade',
    effectId: 'beauty',
    transition: 'slide-up',
    captionStyle: 'bold-box',
    synthTrackId: 'vibely-synth-midnight',
    gradientClass: 'from-[#e879f9]/70 via-[#1f1635] to-[#8B5CF6]',
    hookTextPl: 'Outfit dnia ✦',
    hookTextEn: 'Outfit of the day ✦',
    hashtags: ['#fashion', '#ootd', '#styl'],
  },
  {
    id: 'tpl-gaming-clutch',
    namePl: 'Gaming Highlight',
    nameEn: 'Gaming Highlight',
    category: 'Gaming',
    durationSeconds: 20,
    requiredClips: 3,
    aspectRatio: '16:9',
    backdropVariant: 'mint-navy',
    filterPreset: 'vivid',
    effectId: 'neon',
    transition: 'cut',
    captionStyle: 'neon',
    synthTrackId: 'vibely-synth-pulse',
    gradientClass: 'from-[#20D6C7] via-[#111827] to-[#8B5CF6]',
    hookTextPl: 'Najlepsza akcja 🎮',
    hookTextEn: 'Best clutch moment 🎮',
    hashtags: ['#gaming', '#highlight', '#clutch'],
  },
  {
    id: 'tpl-mini-vlog',
    namePl: 'Szybki Mini Vlog',
    nameEn: 'Quick Mini Vlog',
    category: 'Vlog',
    durationSeconds: 30,
    requiredClips: 5,
    aspectRatio: '9:16',
    backdropVariant: 'violet-blue',
    filterPreset: 'warm',
    effectId: 'light',
    transition: 'fade',
    captionStyle: 'highlight',
    synthTrackId: 'vibely-synth-lofi',
    gradientClass: 'from-[#fb923c]/70 via-[#1b1b26] to-[#20D6C7]/70',
    hookTextPl: 'Dzień ze mną w 30 sekund',
    hookTextEn: 'A day with me in 30s',
    hashtags: ['#vlog', '#dzienzemna', '#daily'],
  },
  {
    id: 'tpl-cinema-noir',
    namePl: 'Kinowy Noir',
    nameEn: 'Cinema Noir',
    category: 'Cinematic',
    durationSeconds: 18,
    requiredClips: 3,
    aspectRatio: '16:9',
    backdropVariant: 'none',
    filterPreset: 'noir',
    effectId: 'cinematic',
    transition: 'fade',
    captionStyle: 'minimal',
    synthTrackId: 'vibely-synth-midnight',
    gradientClass: 'from-zinc-400/50 via-[#09090D] to-zinc-800',
    hookTextPl: 'Historia w ciszy',
    hookTextEn: 'A quiet visual story',
    hashtags: ['#cinematic', '#film', '#noir'],
    letterbox: true,
    vignette: 0.45,
    grain: 0.25,
  },
  {
    id: 'tpl-photo-slideshow',
    namePl: 'Pokaz Zdjęć',
    nameEn: 'Photo Slideshow',
    category: 'Photo Slideshow',
    durationSeconds: 15,
    requiredClips: 5,
    aspectRatio: '1:1',
    backdropVariant: 'lavender-mist',
    filterPreset: 'vintage',
    effectId: 'vintage',
    transition: 'fade',
    captionStyle: 'classic',
    synthTrackId: 'vibely-synth-rain',
    gradientClass: 'from-[#a78bfa] via-[#1c1917] to-[#f59e0b]/60',
    hookTextPl: 'Wspomnienia w kadrach 📸',
    hookTextEn: 'Memories in frames 📸',
    hashtags: ['#slideshow', '#wspomnienia', '#zdjecia'],
    grain: 0.15,
  },
  {
    id: 'tpl-daily-moments',
    namePl: 'Chwile Dnia',
    nameEn: 'Daily Moments',
    category: 'Daily Moments',
    durationSeconds: 12,
    requiredClips: 3,
    aspectRatio: '9:16',
    backdropVariant: 'mint-navy',
    filterPreset: 'none',
    effectId: 'retro',
    transition: 'slide-up',
    captionStyle: 'bold-box',
    synthTrackId: 'vibely-synth-chime',
    gradientClass: 'from-[#20D6C7]/75 via-[#14141c] to-[#8B5CF6]/75',
    hookTextPl: 'Małe momenty, wielka radość',
    hookTextEn: 'Small moments, big joy',
    hashtags: ['#moments', '#dailylife', '#vibely'],
  },
];
