export type ProFilterCategory =
  | 'cinematic'
  | 'portrait'
  | 'vintage'
  | 'aesthetic'
  | 'moody'
  | 'warm'
  | 'cool'
  | 'bw'
  | 'landscape'
  | 'food';

export interface StudioColorAdjustments {
  brightness: number;  // -100 to 100
  contrast: number;    // -100 to 100
  saturation: number;  // -100 to 100
  exposure: number;    // -100 to 100
  temperature: number; // -100 to 100
  tint: number;        // -100 to 100 (- green, + magenta)
  highlights: number;  // -100 to 100
  shadows: number;     // -100 to 100
  whites: number;      // -100 to 100
  blacks: number;      // -100 to 100
  sharpness: number;   // 0 to 100
  clarity: number;     // 0 to 100
  fade: number;        // 0 to 100
  grain: number;       // 0 to 100
  vignette: number;    // 0 to 100
}

export const DEFAULT_COLOR_ADJUSTMENTS: StudioColorAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  exposure: 0,
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  sharpness: 0,
  clarity: 0,
  fade: 0,
  grain: 0,
  vignette: 0,
};

export interface ProFilterOverlay {
  color: string;
  alpha: number; // 0 to 0.5
  blendMode: 'soft-light' | 'overlay' | 'screen' | 'multiply' | 'color';
}

export interface ProFilterDefinition {
  id: string;
  name: string;
  category: ProFilterCategory;
  fallbackPreset: 'none' | 'vivid' | 'warm' | 'cool' | 'noir' | 'cinema' | 'vintage' | 'fade';
  swatchGradient: string;
  adjustments: Partial<StudioColorAdjustments>;
  grayscale?: number; // 0 to 1
  sepia?: number;     // 0 to 1
  hueRotate?: number; // degrees
  overlay?: ProFilterOverlay;
  secondaryOverlay?: ProFilterOverlay;
}

export interface ProFilterCategoryMeta {
  id: ProFilterCategory;
  labelPl: string;
  labelEn: string;
}

export const PRO_FILTER_CATEGORIES: ProFilterCategoryMeta[] = [
  { id: 'cinematic', labelPl: 'Cinematic', labelEn: 'Cinematic' },
  { id: 'portrait', labelPl: 'Portrait', labelEn: 'Portrait' },
  { id: 'vintage', labelPl: 'Vintage', labelEn: 'Vintage' },
  { id: 'aesthetic', labelPl: 'Aesthetic', labelEn: 'Aesthetic' },
  { id: 'moody', labelPl: 'Moody', labelEn: 'Moody' },
  { id: 'warm', labelPl: 'Warm', labelEn: 'Warm' },
  { id: 'cool', labelPl: 'Cool', labelEn: 'Cool' },
  { id: 'bw', labelPl: 'Black & White', labelEn: 'Black & White' },
  { id: 'landscape', labelPl: 'Landscape', labelEn: 'Landscape' },
  { id: 'food', labelPl: 'Food', labelEn: 'Food' },
];

export const STUDIO_PRO_FILTERS: ProFilterDefinition[] = [
  // ============ 1. CINEMATIC (5) ============
  {
    id: 'cin_teal_orange',
    name: 'Teal & Amber',
    category: 'cinematic',
    fallbackPreset: 'cinema',
    swatchGradient: 'from-cyan-700 via-slate-800 to-amber-500',
    adjustments: {
      contrast: 22,
      saturation: 6,
      temperature: 14,
      highlights: -12,
      shadows: -16,
      blacks: -10,
      clarity: 22,
      vignette: 26,
    },
    overlay: { color: '#0e7490', alpha: 0.22, blendMode: 'soft-light' },
    secondaryOverlay: { color: '#f59e0b', alpha: 0.14, blendMode: 'overlay' },
  },
  {
    id: 'cin_anamorphic',
    name: 'Anamorphic 35',
    category: 'cinematic',
    fallbackPreset: 'cinema',
    swatchGradient: 'from-indigo-900 via-slate-800 to-teal-500',
    adjustments: {
      contrast: 18,
      saturation: -12,
      exposure: -6,
      temperature: -14,
      highlights: -18,
      shadows: 10,
      fade: 16,
      grain: 18,
      vignette: 30,
    },
    overlay: { color: '#1e3a5f', alpha: 0.24, blendMode: 'soft-light' },
  },
  {
    id: 'cin_blade_dusk',
    name: 'Blade Dusk',
    category: 'cinematic',
    fallbackPreset: 'cool',
    swatchGradient: 'from-fuchsia-700 via-slate-900 to-cyan-500',
    adjustments: {
      contrast: 26,
      saturation: 18,
      exposure: -8,
      temperature: -18,
      tint: 20,
      blacks: -14,
      clarity: 24,
      vignette: 28,
    },
    overlay: { color: '#7e22ce', alpha: 0.18, blendMode: 'soft-light' },
    secondaryOverlay: { color: '#06b6d4', alpha: 0.14, blendMode: 'screen' },
  },
  {
    id: 'cin_silver_screen',
    name: 'Silver Screen',
    category: 'cinematic',
    fallbackPreset: 'cinema',
    swatchGradient: 'from-stone-600 via-slate-800 to-zinc-900',
    adjustments: {
      contrast: 16,
      saturation: -24,
      exposure: -4,
      highlights: -10,
      shadows: -8,
      clarity: 18,
      fade: 10,
      grain: 16,
      vignette: 24,
    },
    overlay: { color: '#334155', alpha: 0.16, blendMode: 'soft-light' },
  },
  {
    id: 'cin_dune_gold',
    name: 'Dune Gold',
    category: 'cinematic',
    fallbackPreset: 'warm',
    swatchGradient: 'from-amber-700 via-orange-600 to-stone-900',
    adjustments: {
      contrast: 20,
      saturation: -8,
      temperature: 34,
      tint: 6,
      highlights: -16,
      shadows: -12,
      clarity: 26,
      fade: 12,
      grain: 14,
    },
    sepia: 0.18,
    overlay: { color: '#b45309', alpha: 0.18, blendMode: 'soft-light' },
  },

  // ============ 2. PORTRAIT (5) ============
  {
    id: 'por_velvet_skin',
    name: 'Velvet Skin',
    category: 'portrait',
    fallbackPreset: 'warm',
    swatchGradient: 'from-rose-200 via-amber-200 to-stone-400',
    adjustments: {
      brightness: 10,
      contrast: -6,
      saturation: -6,
      exposure: 8,
      temperature: 8,
      tint: 4,
      highlights: -14,
      shadows: 18,
      fade: 6,
    },
    overlay: { color: '#fda4af', alpha: 0.1, blendMode: 'soft-light' },
  },
  {
    id: 'por_porcelain',
    name: 'Porcelain',
    category: 'portrait',
    fallbackPreset: 'fade',
    swatchGradient: 'from-slate-100 via-rose-100 to-slate-400',
    adjustments: {
      brightness: 14,
      contrast: -8,
      saturation: -16,
      exposure: 10,
      temperature: -6,
      highlights: -10,
      shadows: 20,
      whites: 10,
      fade: 8,
    },
  },
  {
    id: 'por_soft_glow',
    name: 'Soft Glow',
    category: 'portrait',
    fallbackPreset: 'warm',
    swatchGradient: 'from-amber-100 via-rose-300 to-purple-300',
    adjustments: {
      brightness: 12,
      contrast: -10,
      saturation: 6,
      temperature: 14,
      highlights: 8,
      shadows: 14,
      fade: 10,
      vignette: 12,
    },
    overlay: { color: '#fde68a', alpha: 0.12, blendMode: 'screen' },
  },
  {
    id: 'por_studio_natural',
    name: 'Natural Studio',
    category: 'portrait',
    fallbackPreset: 'none',
    swatchGradient: 'from-stone-200 via-amber-100 to-stone-500',
    adjustments: {
      brightness: 6,
      contrast: 8,
      saturation: 4,
      highlights: -8,
      shadows: 12,
      sharpness: 18,
      clarity: 8,
    },
  },
  {
    id: 'por_editorial_peach',
    name: 'Editorial Peach',
    category: 'portrait',
    fallbackPreset: 'warm',
    swatchGradient: 'from-orange-200 via-rose-300 to-amber-500',
    adjustments: {
      brightness: 8,
      contrast: 6,
      saturation: 8,
      temperature: 18,
      tint: 10,
      highlights: -12,
      shadows: 14,
      clarity: 10,
    },
    overlay: { color: '#fb923c', alpha: 0.12, blendMode: 'soft-light' },
  },

  // ============ 3. VINTAGE (5) ============
  {
    id: 'vin_kodak_portra',
    name: 'Kodak Portra',
    category: 'vintage',
    fallbackPreset: 'vintage',
    swatchGradient: 'from-amber-200 via-rose-200 to-stone-500',
    adjustments: {
      brightness: 6,
      contrast: -6,
      saturation: -8,
      temperature: 18,
      tint: 8,
      highlights: -14,
      shadows: 16,
      fade: 22,
      grain: 24,
      vignette: 14,
    },
    sepia: 0.14,
    overlay: { color: '#fef3c7', alpha: 0.14, blendMode: 'soft-light' },
  },
  {
    id: 'vin_fuji_superia',
    name: 'Fuji Superia',
    category: 'vintage',
    fallbackPreset: 'vintage',
    swatchGradient: 'from-emerald-300 via-amber-200 to-teal-700',
    adjustments: {
      contrast: 6,
      saturation: 10,
      temperature: -6,
      tint: -16,
      shadows: 10,
      fade: 18,
      grain: 26,
      vignette: 12,
    },
    sepia: 0.1,
    overlay: { color: '#10b981', alpha: 0.12, blendMode: 'soft-light' },
  },
  {
    id: 'vin_kodak_gold',
    name: 'Kodak Gold 200',
    category: 'vintage',
    fallbackPreset: 'warm',
    swatchGradient: 'from-yellow-300 via-amber-500 to-stone-700',
    adjustments: {
      contrast: 10,
      saturation: 14,
      temperature: 30,
      highlights: -10,
      shadows: 6,
      fade: 16,
      grain: 28,
      vignette: 16,
    },
    sepia: 0.22,
    overlay: { color: '#d97706', alpha: 0.14, blendMode: 'soft-light' },
  },
  {
    id: 'vin_polaroid_74',
    name: 'Polaroid 74',
    category: 'vintage',
    fallbackPreset: 'fade',
    swatchGradient: 'from-yellow-100 via-cyan-200 to-stone-600',
    adjustments: {
      brightness: 10,
      contrast: -16,
      saturation: -22,
      temperature: 14,
      tint: -8,
      blacks: 22,
      fade: 36,
      grain: 30,
      vignette: 22,
    },
    sepia: 0.26,
    overlay: { color: '#0f766e', alpha: 0.12, blendMode: 'screen' },
  },
  {
    id: 'vin_super8',
    name: 'Super 8mm',
    category: 'vintage',
    fallbackPreset: 'vintage',
    swatchGradient: 'from-amber-600 via-stone-700 to-zinc-900',
    adjustments: {
      contrast: 14,
      saturation: -16,
      temperature: 26,
      highlights: -18,
      shadows: -6,
      clarity: 10,
      fade: 26,
      grain: 44,
      vignette: 38,
    },
    sepia: 0.34,
  },

  // ============ 4. AESTHETIC (5) ============
  {
    id: 'aes_oslo_matte',
    name: 'Oslo Matte',
    category: 'aesthetic',
    fallbackPreset: 'fade',
    swatchGradient: 'from-slate-300 via-stone-300 to-slate-600',
    adjustments: {
      brightness: 8,
      contrast: -12,
      saturation: -20,
      temperature: -6,
      shadows: 18,
      fade: 30,
      grain: 10,
    },
  },
  {
    id: 'aes_tokyo_pastel',
    name: 'Tokyo Pastel',
    category: 'aesthetic',
    fallbackPreset: 'vivid',
    swatchGradient: 'from-pink-300 via-violet-300 to-sky-300',
    adjustments: {
      brightness: 10,
      contrast: -8,
      saturation: 12,
      tint: 16,
      temperature: -8,
      highlights: -10,
      shadows: 20,
      fade: 18,
    },
    overlay: { color: '#c4b5fd', alpha: 0.16, blendMode: 'soft-light' },
  },
  {
    id: 'aes_clean_minimal',
    name: 'Clean Feed',
    category: 'aesthetic',
    fallbackPreset: 'none',
    swatchGradient: 'from-white via-zinc-200 to-zinc-400',
    adjustments: {
      brightness: 10,
      contrast: 8,
      saturation: -10,
      exposure: 6,
      whites: 14,
      sharpness: 20,
      clarity: 12,
    },
  },
  {
    id: 'aes_cotton_cloud',
    name: 'Cotton Cloud',
    category: 'aesthetic',
    fallbackPreset: 'fade',
    swatchGradient: 'from-sky-200 via-rose-200 to-indigo-200',
    adjustments: {
      brightness: 14,
      contrast: -10,
      saturation: 6,
      temperature: -4,
      tint: 12,
      highlights: -8,
      shadows: 22,
      fade: 20,
    },
    overlay: { color: '#f9a8d4', alpha: 0.12, blendMode: 'screen' },
  },
  {
    id: 'aes_vibe_violet',
    name: 'Vibe Violet',
    category: 'aesthetic',
    fallbackPreset: 'vivid',
    swatchGradient: 'from-[#8B5CF6] via-indigo-600 to-[#20D6C7]',
    adjustments: {
      contrast: 14,
      saturation: 16,
      tint: 18,
      temperature: -12,
      shadows: 6,
      clarity: 16,
      vignette: 14,
    },
    overlay: { color: '#8b5cf6', alpha: 0.16, blendMode: 'soft-light' },
    secondaryOverlay: { color: '#20d6c7', alpha: 0.08, blendMode: 'screen' },
  },

  // ============ 5. MOODY (5) ============
  {
    id: 'moo_dark_academia',
    name: 'Dark Academia',
    category: 'moody',
    fallbackPreset: 'cinema',
    swatchGradient: 'from-amber-900 via-stone-800 to-black',
    adjustments: {
      brightness: -14,
      contrast: 20,
      saturation: -28,
      exposure: -12,
      temperature: 16,
      highlights: -20,
      shadows: -16,
      blacks: -18,
      clarity: 22,
      fade: 16,
      grain: 20,
      vignette: 34,
    },
    sepia: 0.2,
  },
  {
    id: 'moo_forest_noir',
    name: 'Forest Shade',
    category: 'moody',
    fallbackPreset: 'cinema',
    swatchGradient: 'from-emerald-950 via-teal-900 to-stone-900',
    adjustments: {
      brightness: -10,
      contrast: 18,
      saturation: -22,
      temperature: -10,
      tint: -14,
      highlights: -18,
      shadows: -12,
      clarity: 20,
      fade: 14,
      vignette: 30,
    },
    overlay: { color: '#064e3b', alpha: 0.24, blendMode: 'soft-light' },
  },
  {
    id: 'moo_rainy_berlin',
    name: 'Rainy Berlin',
    category: 'moody',
    fallbackPreset: 'cool',
    swatchGradient: 'from-slate-600 via-slate-800 to-zinc-950',
    adjustments: {
      brightness: -12,
      contrast: 16,
      saturation: -34,
      exposure: -8,
      temperature: -18,
      shadows: -14,
      clarity: 26,
      fade: 18,
      grain: 24,
      vignette: 28,
    },
    overlay: { color: '#1e293b', alpha: 0.22, blendMode: 'soft-light' },
  },
  {
    id: 'moo_espresso',
    name: 'Espresso Matte',
    category: 'moody',
    fallbackPreset: 'vintage',
    swatchGradient: 'from-stone-700 via-amber-950 to-neutral-950',
    adjustments: {
      brightness: -10,
      contrast: 12,
      saturation: -20,
      temperature: 20,
      highlights: -14,
      shadows: -10,
      fade: 24,
      grain: 16,
      vignette: 28,
    },
    sepia: 0.22,
  },
  {
    id: 'moo_midnight_velvet',
    name: 'Midnight Velvet',
    category: 'moody',
    fallbackPreset: 'cool',
    swatchGradient: 'from-indigo-950 via-slate-900 to-black',
    adjustments: {
      brightness: -18,
      contrast: 26,
      saturation: -10,
      exposure: -14,
      temperature: -20,
      tint: 10,
      blacks: -22,
      clarity: 20,
      vignette: 38,
    },
    overlay: { color: '#312e81', alpha: 0.24, blendMode: 'soft-light' },
  },

  // ============ 6. WARM (5) ============
  {
    id: 'wrm_golden_hour',
    name: 'Golden Hour',
    category: 'warm',
    fallbackPreset: 'warm',
    swatchGradient: 'from-yellow-300 via-amber-500 to-orange-700',
    adjustments: {
      brightness: 6,
      contrast: 10,
      saturation: 18,
      temperature: 42,
      tint: 6,
      highlights: 10,
      shadows: 8,
      vignette: 14,
    },
    overlay: { color: '#f59e0b', alpha: 0.16, blendMode: 'soft-light' },
  },
  {
    id: 'wrm_honey_sun',
    name: 'Honey Sun',
    category: 'warm',
    fallbackPreset: 'warm',
    swatchGradient: 'from-amber-200 via-yellow-400 to-amber-600',
    adjustments: {
      brightness: 10,
      contrast: 4,
      saturation: 12,
      temperature: 32,
      highlights: -6,
      shadows: 16,
      fade: 10,
    },
    sepia: 0.14,
  },
  {
    id: 'wrm_terracotta',
    name: 'Terracotta',
    category: 'warm',
    fallbackPreset: 'warm',
    swatchGradient: 'from-orange-300 via-red-400 to-amber-800',
    adjustments: {
      contrast: 14,
      saturation: 10,
      temperature: 36,
      tint: 16,
      highlights: -10,
      shadows: -4,
      clarity: 16,
      vignette: 18,
    },
    overlay: { color: '#ea580c', alpha: 0.14, blendMode: 'soft-light' },
  },
  {
    id: 'wrm_amber_sunset',
    name: 'Amber Sunset',
    category: 'warm',
    fallbackPreset: 'warm',
    swatchGradient: 'from-rose-400 via-orange-500 to-purple-800',
    adjustments: {
      contrast: 16,
      saturation: 22,
      temperature: 40,
      tint: 20,
      highlights: -12,
      shadows: 4,
      vignette: 20,
    },
    overlay: { color: '#f97316', alpha: 0.18, blendMode: 'overlay' },
  },
  {
    id: 'wrm_candlelight',
    name: 'Candlelight',
    category: 'warm',
    fallbackPreset: 'warm',
    swatchGradient: 'from-amber-400 via-orange-700 to-stone-900',
    adjustments: {
      brightness: -6,
      contrast: 14,
      saturation: 8,
      temperature: 48,
      highlights: -16,
      shadows: -8,
      fade: 12,
      grain: 16,
      vignette: 32,
    },
    sepia: 0.24,
  },

  // ============ 7. COOL (5) ============
  {
    id: 'col_nordic_ice',
    name: 'Nordic Ice',
    category: 'cool',
    fallbackPreset: 'cool',
    swatchGradient: 'from-sky-100 via-cyan-300 to-slate-600',
    adjustments: {
      brightness: 8,
      contrast: 10,
      saturation: -14,
      temperature: -36,
      tint: -4,
      whites: 12,
      clarity: 14,
    },
    overlay: { color: '#38bdf8', alpha: 0.14, blendMode: 'soft-light' },
  },
  {
    id: 'col_arctic_blue',
    name: 'Arctic Slate',
    category: 'cool',
    fallbackPreset: 'cool',
    swatchGradient: 'from-blue-300 via-slate-500 to-indigo-900',
    adjustments: {
      contrast: 14,
      saturation: -18,
      temperature: -42,
      highlights: -8,
      shadows: -6,
      clarity: 18,
      vignette: 18,
    },
    overlay: { color: '#0284c7', alpha: 0.18, blendMode: 'soft-light' },
  },
  {
    id: 'col_mint_breeze',
    name: 'Mint Breeze',
    category: 'cool',
    fallbackPreset: 'cool',
    swatchGradient: 'from-teal-200 via-emerald-300 to-slate-600',
    adjustments: {
      brightness: 6,
      contrast: 6,
      saturation: 6,
      temperature: -22,
      tint: -18,
      shadows: 12,
      fade: 10,
    },
    overlay: { color: '#2dd4bf', alpha: 0.14, blendMode: 'soft-light' },
  },
  {
    id: 'col_steel_night',
    name: 'Steel Night',
    category: 'cool',
    fallbackPreset: 'cool',
    swatchGradient: 'from-slate-400 via-blue-900 to-slate-950',
    adjustments: {
      brightness: -8,
      contrast: 22,
      saturation: -20,
      temperature: -34,
      blacks: -12,
      clarity: 24,
      vignette: 26,
    },
  },
  {
    id: 'col_crystal_cyan',
    name: 'Crystal Cyan',
    category: 'cool',
    fallbackPreset: 'cool',
    swatchGradient: 'from-cyan-300 via-sky-500 to-blue-800',
    adjustments: {
      brightness: 4,
      contrast: 14,
      saturation: 16,
      temperature: -28,
      tint: -8,
      sharpness: 20,
      clarity: 18,
    },
    overlay: { color: '#06b6d4', alpha: 0.14, blendMode: 'soft-light' },
  },

  // ============ 8. BLACK & WHITE (5) ============
  {
    id: 'bw_noir_classic',
    name: 'Noir Classic',
    category: 'bw',
    fallbackPreset: 'noir',
    swatchGradient: 'from-zinc-200 via-zinc-600 to-black',
    grayscale: 1,
    adjustments: {
      contrast: 28,
      brightness: -4,
      blacks: -18,
      whites: 10,
      clarity: 24,
      vignette: 26,
    },
  },
  {
    id: 'bw_leica_silver',
    name: 'Leica Silver',
    category: 'bw',
    fallbackPreset: 'noir',
    swatchGradient: 'from-neutral-100 via-neutral-400 to-neutral-800',
    grayscale: 1,
    adjustments: {
      contrast: 16,
      brightness: 4,
      highlights: -10,
      shadows: 12,
      sharpness: 28,
      clarity: 22,
      grain: 14,
    },
  },
  {
    id: 'bw_ilford_hp5',
    name: 'Ilford HP5',
    category: 'bw',
    fallbackPreset: 'noir',
    swatchGradient: 'from-stone-200 via-stone-500 to-stone-900',
    grayscale: 1,
    adjustments: {
      contrast: 12,
      brightness: 6,
      shadows: 14,
      fade: 20,
      grain: 38,
      vignette: 14,
    },
  },
  {
    id: 'bw_graphite_matte',
    name: 'Graphite Matte',
    category: 'bw',
    fallbackPreset: 'noir',
    swatchGradient: 'from-zinc-300 via-zinc-500 to-zinc-700',
    grayscale: 1,
    adjustments: {
      contrast: -10,
      brightness: 8,
      blacks: 20,
      shadows: 18,
      fade: 34,
      grain: 16,
    },
  },
  {
    id: 'bw_dramatic_ink',
    name: 'Dramatic Ink',
    category: 'bw',
    fallbackPreset: 'noir',
    swatchGradient: 'from-white via-zinc-700 to-black',
    grayscale: 1,
    adjustments: {
      contrast: 46,
      brightness: -8,
      highlights: 16,
      blacks: -28,
      clarity: 38,
      sharpness: 30,
      vignette: 34,
    },
  },

  // ============ 9. LANDSCAPE (5) ============
  {
    id: 'lnd_alpine_crisp',
    name: 'Alpine Crisp',
    category: 'landscape',
    fallbackPreset: 'vivid',
    swatchGradient: 'from-sky-400 via-emerald-500 to-slate-800',
    adjustments: {
      contrast: 16,
      saturation: 22,
      temperature: -8,
      highlights: -14,
      shadows: 16,
      sharpness: 32,
      clarity: 30,
    },
  },
  {
    id: 'lnd_emerald_wild',
    name: 'Emerald Wild',
    category: 'landscape',
    fallbackPreset: 'vivid',
    swatchGradient: 'from-emerald-400 via-green-600 to-teal-900',
    adjustments: {
      contrast: 14,
      saturation: 24,
      temperature: -4,
      tint: -16,
      shadows: 14,
      clarity: 26,
      vignette: 14,
    },
    overlay: { color: '#059669', alpha: 0.14, blendMode: 'soft-light' },
  },
  {
    id: 'lnd_coastal_breeze',
    name: 'Coastal Breeze',
    category: 'landscape',
    fallbackPreset: 'cool',
    swatchGradient: 'from-cyan-300 via-sky-400 to-amber-200',
    adjustments: {
      brightness: 6,
      contrast: 10,
      saturation: 18,
      temperature: -12,
      highlights: -12,
      shadows: 18,
      clarity: 20,
    },
    overlay: { color: '#0ea5e9', alpha: 0.12, blendMode: 'soft-light' },
  },
  {
    id: 'lnd_autumn_ridge',
    name: 'Autumn Ridge',
    category: 'landscape',
    fallbackPreset: 'warm',
    swatchGradient: 'from-amber-400 via-orange-600 to-stone-800',
    adjustments: {
      contrast: 16,
      saturation: 26,
      temperature: 30,
      tint: 8,
      highlights: -10,
      shadows: 10,
      clarity: 24,
    },
  },
  {
    id: 'lnd_vivid_horizon',
    name: 'Vivid Horizon',
    category: 'landscape',
    fallbackPreset: 'vivid',
    swatchGradient: 'from-indigo-400 via-sky-500 to-emerald-400',
    adjustments: {
      contrast: 20,
      saturation: 32,
      exposure: 4,
      highlights: -16,
      shadows: 20,
      whites: 10,
      sharpness: 28,
      clarity: 28,
    },
  },

  // ============ 10. FOOD (5) ============
  {
    id: 'foo_artisan_bistro',
    name: 'Artisan Bistro',
    category: 'food',
    fallbackPreset: 'warm',
    swatchGradient: 'from-amber-300 via-orange-400 to-stone-700',
    adjustments: {
      brightness: 6,
      contrast: 14,
      saturation: 22,
      temperature: 22,
      highlights: -10,
      shadows: 14,
      sharpness: 30,
      clarity: 24,
      vignette: 12,
    },
  },
  {
    id: 'foo_fresh_market',
    name: 'Fresh Market',
    category: 'food',
    fallbackPreset: 'vivid',
    swatchGradient: 'from-lime-300 via-emerald-400 to-amber-300',
    adjustments: {
      brightness: 10,
      contrast: 12,
      saturation: 26,
      temperature: 6,
      whites: 10,
      sharpness: 28,
      clarity: 20,
    },
  },
  {
    id: 'foo_bakery_warm',
    name: 'Bakery Warm',
    category: 'food',
    fallbackPreset: 'warm',
    swatchGradient: 'from-yellow-200 via-amber-400 to-amber-700',
    adjustments: {
      brightness: 8,
      contrast: 10,
      saturation: 18,
      temperature: 34,
      highlights: -8,
      shadows: 12,
      sharpness: 22,
      clarity: 16,
    },
    overlay: { color: '#f59e0b', alpha: 0.1, blendMode: 'soft-light' },
  },
  {
    id: 'foo_espresso_bar',
    name: 'Espresso Bar',
    category: 'food',
    fallbackPreset: 'vintage',
    swatchGradient: 'from-amber-700 via-stone-800 to-neutral-950',
    adjustments: {
      brightness: -6,
      contrast: 20,
      saturation: 6,
      temperature: 24,
      shadows: -8,
      clarity: 26,
      sharpness: 26,
      vignette: 26,
    },
    sepia: 0.12,
  },
  {
    id: 'foo_patisserie',
    name: 'Patisserie',
    category: 'food',
    fallbackPreset: 'fade',
    swatchGradient: 'from-rose-200 via-amber-100 to-stone-300',
    adjustments: {
      brightness: 14,
      contrast: 4,
      saturation: 14,
      temperature: 10,
      tint: 8,
      highlights: -6,
      shadows: 20,
      sharpness: 24,
      fade: 8,
    },
  },
  // ============ EXTRA CURATED PACK (10) -> 60 FILTERS TOTAL ============
  {
    id: 'cin_imax_slate',
    name: 'IMAX Slate',
    category: 'cinematic',
    fallbackPreset: 'cinema',
    swatchGradient: 'from-sky-900 via-zinc-900 to-amber-600',
    adjustments: { contrast: 28, saturation: -6, exposure: -4, highlights: -14, shadows: -10, clarity: 30, sharpness: 18, vignette: 24 },
    overlay: { color: '#0c4a6e', alpha: 0.2, blendMode: 'soft-light' },
  },
  {
    id: 'por_magazine_glow',
    name: 'Magazine Glow',
    category: 'portrait',
    fallbackPreset: 'warm',
    swatchGradient: 'from-amber-100 via-pink-200 to-stone-500',
    adjustments: { brightness: 12, contrast: 4, saturation: 6, temperature: 12, highlights: -10, shadows: 18, clarity: 10, fade: 8 },
    overlay: { color: '#fecdd3', alpha: 0.12, blendMode: 'soft-light' },
  },
  {
    id: 'vin_cine_800t',
    name: 'CineStill 800T',
    category: 'vintage',
    fallbackPreset: 'cool',
    swatchGradient: 'from-cyan-600 via-rose-500 to-zinc-950',
    adjustments: { contrast: 18, saturation: 8, temperature: -16, tint: 10, highlights: 12, shadows: 8, fade: 18, grain: 32, vignette: 20 },
    overlay: { color: '#0891b2', alpha: 0.16, blendMode: 'soft-light' },
    secondaryOverlay: { color: '#e11d48', alpha: 0.1, blendMode: 'screen' },
  },
  {
    id: 'aes_dreamy_haze',
    name: 'Dreamy Haze',
    category: 'aesthetic',
    fallbackPreset: 'fade',
    swatchGradient: 'from-violet-200 via-fuchsia-200 to-cyan-200',
    adjustments: { brightness: 14, contrast: -14, saturation: 8, tint: 14, shadows: 24, fade: 26, grain: 8 },
    overlay: { color: '#e9d5ff', alpha: 0.18, blendMode: 'screen' },
  },
  {
    id: 'moo_neon_alley',
    name: 'Neon Alley',
    category: 'moody',
    fallbackPreset: 'cool',
    swatchGradient: 'from-purple-900 via-fuchsia-700 to-cyan-600',
    adjustments: { brightness: -12, contrast: 30, saturation: 20, temperature: -20, tint: 24, blacks: -18, clarity: 22, vignette: 32 },
    overlay: { color: '#6b21a8', alpha: 0.22, blendMode: 'soft-light' },
  },
  {
    id: 'wrm_desert_rose',
    name: 'Desert Rose',
    category: 'warm',
    fallbackPreset: 'warm',
    swatchGradient: 'from-rose-300 via-amber-400 to-stone-700',
    adjustments: { brightness: 8, contrast: 10, saturation: 12, temperature: 30, tint: 14, highlights: -10, shadows: 12, fade: 10 },
    overlay: { color: '#fb7185', alpha: 0.12, blendMode: 'soft-light' },
  },
  {
    id: 'col_glacier_mint',
    name: 'Glacier Mint',
    category: 'cool',
    fallbackPreset: 'cool',
    swatchGradient: 'from-teal-100 via-sky-300 to-slate-700',
    adjustments: { brightness: 10, contrast: 12, saturation: -4, temperature: -30, tint: -12, whites: 10, clarity: 16 },
    overlay: { color: '#5eead4', alpha: 0.14, blendMode: 'soft-light' },
  },
  {
    id: 'bw_tri_x_400',
    name: 'Tri-X 400',
    category: 'bw',
    fallbackPreset: 'noir',
    swatchGradient: 'from-zinc-100 via-stone-600 to-black',
    grayscale: 1,
    adjustments: { contrast: 32, brightness: 0, blacks: -20, clarity: 30, grain: 42, vignette: 18 },
  },
  {
    id: 'lnd_misty_fjord',
    name: 'Misty Fjord',
    category: 'landscape',
    fallbackPreset: 'cool',
    swatchGradient: 'from-slate-200 via-teal-400 to-slate-800',
    adjustments: { brightness: 4, contrast: 14, saturation: -6, temperature: -16, highlights: -16, shadows: 18, clarity: 24, fade: 14 },
    overlay: { color: '#0f766e', alpha: 0.12, blendMode: 'soft-light' },
  },
  {
    id: 'foo_matcha_latte',
    name: 'Matcha Latte',
    category: 'food',
    fallbackPreset: 'fade',
    swatchGradient: 'from-lime-200 via-emerald-300 to-stone-500',
    adjustments: { brightness: 12, contrast: 8, saturation: 16, temperature: 6, tint: -14, highlights: -8, shadows: 16, sharpness: 24, fade: 8 },
    overlay: { color: '#84cc16', alpha: 0.1, blendMode: 'soft-light' },
  },
];

export function getProFilterById(id?: string | null): ProFilterDefinition | null {
  if (!id || id === 'original' || id === 'none') return null;
  return STUDIO_PRO_FILTERS.find((f) => f.id === id) ?? null;
}

export interface ComputedProGrading {
  adjustments: StudioColorAdjustments;
  grayscale: number;
  sepia: number;
  hueRotate: number;
  overlay: ProFilterOverlay | null;
  secondaryOverlay: ProFilterOverlay | null;
}

const clamp = (val: number, min: number, max: number) => Math.min(max, Math.max(min, val));

export function computeEffectiveProGrading(
  proFilterId?: string | null,
  filterIntensity = 100,
  manual?: Partial<StudioColorAdjustments> | null
): ComputedProGrading {
  const def = getProFilterById(proFilterId);
  const k = clamp(filterIntensity, 0, 100) / 100;
  const m = manual ?? {};

  const adj: StudioColorAdjustments = {
    brightness: clamp((def?.adjustments.brightness ?? 0) * k + (m.brightness ?? 0), -100, 100),
    contrast: clamp((def?.adjustments.contrast ?? 0) * k + (m.contrast ?? 0), -100, 100),
    saturation: clamp((def?.adjustments.saturation ?? 0) * k + (m.saturation ?? 0), -100, 100),
    exposure: clamp((def?.adjustments.exposure ?? 0) * k + (m.exposure ?? 0), -100, 100),
    temperature: clamp((def?.adjustments.temperature ?? 0) * k + (m.temperature ?? 0), -100, 100),
    tint: clamp((def?.adjustments.tint ?? 0) * k + (m.tint ?? 0), -100, 100),
    highlights: clamp((def?.adjustments.highlights ?? 0) * k + (m.highlights ?? 0), -100, 100),
    shadows: clamp((def?.adjustments.shadows ?? 0) * k + (m.shadows ?? 0), -100, 100),
    whites: clamp((def?.adjustments.whites ?? 0) * k + (m.whites ?? 0), -100, 100),
    blacks: clamp((def?.adjustments.blacks ?? 0) * k + (m.blacks ?? 0), -100, 100),
    sharpness: clamp((def?.adjustments.sharpness ?? 0) * k + (m.sharpness ?? 0), 0, 100),
    clarity: clamp((def?.adjustments.clarity ?? 0) * k + (m.clarity ?? 0), 0, 100),
    fade: clamp((def?.adjustments.fade ?? 0) * k + (m.fade ?? 0), 0, 100),
    grain: clamp((def?.adjustments.grain ?? 0) * k + (m.grain ?? 0), 0, 100),
    vignette: clamp((def?.adjustments.vignette ?? 0) * k + (m.vignette ?? 0), 0, 100),
  };

  return {
    adjustments: adj,
    grayscale: clamp((def?.grayscale ?? 0) * k, 0, 1),
    sepia: clamp((def?.sepia ?? 0) * k, 0, 1),
    hueRotate: (def?.hueRotate ?? 0) * k,
    overlay:
      def?.overlay && k > 0.01
        ? { ...def.overlay, alpha: Number((def.overlay.alpha * k).toFixed(3)) }
        : null,
    secondaryOverlay:
      def?.secondaryOverlay && k > 0.01
        ? { ...def.secondaryOverlay, alpha: Number((def.secondaryOverlay.alpha * k).toFixed(3)) }
        : null,
  };
}

export function buildProGradingCssFilter(grading: ComputedProGrading): string {
  const a = grading.adjustments;
  const parts: string[] = [];

  // Combine exposure, brightness, whites, highlights, shadows into perceptual luminance multiplier
  const brightnessMul =
    1 +
    a.brightness * 0.0042 +
    a.exposure * 0.0052 +
    a.whites * 0.0018 +
    a.highlights * 0.0016 +
    a.shadows * 0.0018 +
    a.fade * 0.0012;

  // Combine contrast, clarity, sharpness, blacks, highlights, fade
  const contrastMul =
    1 +
    a.contrast * 0.0052 +
    a.clarity * 0.0022 +
    a.sharpness * 0.0016 -
    a.blacks * 0.0016 +
    a.highlights * 0.0009 -
    a.shadows * 0.0008 -
    a.fade * 0.0026;

  // Saturation
  const satMul = Math.max(0, 1 + a.saturation * 0.0095 + a.clarity * 0.0012 - a.fade * 0.0018);

  if (Math.abs(brightnessMul - 1) > 0.005) {
    parts.push(`brightness(${clamp(brightnessMul, 0.35, 2.2).toFixed(3)})`);
  }
  if (Math.abs(contrastMul - 1) > 0.005) {
    parts.push(`contrast(${clamp(contrastMul, 0.45, 2.2).toFixed(3)})`);
  }
  if (Math.abs(satMul - 1) > 0.005) {
    parts.push(`saturate(${clamp(satMul, 0, 2.4).toFixed(3)})`);
  }

  // Sepia & temperature warm shift
  const sepiaTotal = clamp(
    grading.sepia + (a.temperature > 0 ? a.temperature * 0.0032 : 0),
    0,
    1
  );
  if (sepiaTotal > 0.01) {
    parts.push(`sepia(${sepiaTotal.toFixed(3)})`);
  }

  // Hue shift from cool temperature, tint (green <-> magenta), and filter preset
  const hueDeg =
    grading.hueRotate +
    (a.temperature < 0 ? a.temperature * 0.22 : a.temperature * -0.05) +
    a.tint * -0.18;
  if (Math.abs(hueDeg) > 0.4) {
    parts.push(`hue-rotate(${hueDeg.toFixed(1)}deg)`);
  }

  if (grading.grayscale > 0.01) {
    parts.push(`grayscale(${grading.grayscale.toFixed(3)})`);
  }

  return parts.join(' ');
}

export function buildProFilterThumbnailCss(filter: ProFilterDefinition): string {
  return buildProGradingCssFilter(computeEffectiveProGrading(filter.id, 100));
}

export function getProGradingTintOverlay(grading: ComputedProGrading): ProFilterOverlay | null {
  const a = grading.adjustments;
  if (Math.abs(a.tint) < 4 && Math.abs(a.temperature) < 6) return null;

  // Magenta/green tint shift takes precedence if stronger
  if (Math.abs(a.tint) >= Math.abs(a.temperature)) {
    return {
      color: a.tint > 0 ? '#d946ef' : '#22c55e',
      alpha: clamp((Math.abs(a.tint) / 100) * 0.22, 0, 0.22),
      blendMode: 'soft-light',
    };
  }
  return {
    color: a.temperature > 0 ? '#f59e0b' : '#38bdf8',
    alpha: clamp((Math.abs(a.temperature) / 100) * 0.22, 0, 0.22),
    blendMode: 'soft-light',
  };
}

export function hasAnyColorAdjustments(
  proFilterId?: string | null,
  manual?: Partial<StudioColorAdjustments> | null
): boolean {
  if (proFilterId && proFilterId !== 'original' && proFilterId !== 'none') return true;
  if (!manual) return false;
  return Object.values(manual).some((v) => typeof v === 'number' && Math.abs(v) > 0.1);
}
