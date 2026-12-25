import {
  PremiumAccentColorId,
  PremiumAvatarFrameId,
  PremiumBadgeStyleId,
  PremiumCustomization,
  PremiumDecorationId,
  PremiumPlanId,
  PremiumPlanMeta,
  PremiumProfileBackgroundId,
  PremiumProfileStyleId,
  PremiumProfileThemeId,
  PremiumSubscriptionRecord,
  UserProfile,
} from '../types/vibe';

export const PREMIUM_TRIAL_DAYS = 7;

export const PREMIUM_PLANS: readonly PremiumPlanMeta[] = [
  {
    id: 'monthly',
    durationDays: 30,
    amountGrosze: 50,
    priceFormattedPln: '0,50 zł',
    recommended: true,
  },
  {
    id: 'quarterly',
    durationDays: 90,
    amountGrosze: 2099,
    priceFormattedPln: '20,99 zł',
  },
  {
    id: 'yearly',
    durationDays: 365,
    amountGrosze: 8000,
    priceFormattedPln: '80,00 zł',
  },
] as const;

export const DEFAULT_PREMIUM_CUSTOMIZATION: PremiumCustomization = {
  themeId: 'royal-gold',
  frameId: 'golden-glow',
  backgroundId: 'golden-luxury',
  profileStyleId: 'obsidian-editorial',
  showBadge: true,
  accentColorId: 'gold',
  decorationId: 'gold-aura',
  badgeStyleId: 'diamond-gold',
};

export interface PremiumColorMeta {
  id: PremiumAccentColorId;
  primaryHex: string;
  secondaryHex: string;
  readableTextHex: string;
  buttonTextHex: string;
  glowRgba: string;
  borderRgba: string;
  swatchStyle: string;
}

export const PREMIUM_COLORS: readonly PremiumColorMeta[] = [
  {
    id: 'gold',
    primaryHex: '#FFD700',
    secondaryHex: '#B8860B',
    readableTextHex: '#FFD700',
    buttonTextHex: '#101010',
    glowRgba: 'rgba(255, 215, 0, 0.28)',
    borderRgba: 'rgba(255, 215, 0, 0.45)',
    swatchStyle: 'linear-gradient(135deg, #FFD700 0%, #B8860B 100%)',
  },
  {
    id: 'blue',
    primaryHex: '#38BDF8',
    secondaryHex: '#1D4ED8',
    readableTextHex: '#7DD3FC',
    buttonTextHex: '#07111F',
    glowRgba: 'rgba(56, 189, 248, 0.28)',
    borderRgba: 'rgba(56, 189, 248, 0.42)',
    swatchStyle: 'linear-gradient(135deg, #38BDF8 0%, #1D4ED8 100%)',
  },
  {
    id: 'purple',
    primaryHex: '#A855F7',
    secondaryHex: '#6D28D9',
    readableTextHex: '#D8B4FE',
    buttonTextHex: '#FFFFFF',
    glowRgba: 'rgba(168, 85, 247, 0.28)',
    borderRgba: 'rgba(192, 132, 252, 0.44)',
    swatchStyle: 'linear-gradient(135deg, #C084FC 0%, #6D28D9 100%)',
  },
  {
    id: 'pink',
    primaryHex: '#F472B6',
    secondaryHex: '#BE185D',
    readableTextHex: '#FBCFE8',
    buttonTextHex: '#1A0812',
    glowRgba: 'rgba(244, 114, 182, 0.28)',
    borderRgba: 'rgba(244, 114, 182, 0.44)',
    swatchStyle: 'linear-gradient(135deg, #F472B6 0%, #BE185D 100%)',
  },
  {
    id: 'red',
    primaryHex: '#EF4444',
    secondaryHex: '#991B1B',
    readableTextHex: '#FCA5A5',
    buttonTextHex: '#FFFFFF',
    glowRgba: 'rgba(239, 68, 68, 0.28)',
    borderRgba: 'rgba(248, 113, 113, 0.42)',
    swatchStyle: 'linear-gradient(135deg, #EF4444 0%, #991B1B 100%)',
  },
  {
    id: 'green',
    primaryHex: '#10B981',
    secondaryHex: '#047857',
    readableTextHex: '#6EE7B7',
    buttonTextHex: '#04140E',
    glowRgba: 'rgba(16, 185, 129, 0.28)',
    borderRgba: 'rgba(52, 211, 153, 0.42)',
    swatchStyle: 'linear-gradient(135deg, #34D399 0%, #047857 100%)',
  },
  {
    id: 'turquoise',
    primaryHex: '#2DD4BF',
    secondaryHex: '#0F766E',
    readableTextHex: '#5EEAD4',
    buttonTextHex: '#041414',
    glowRgba: 'rgba(45, 212, 191, 0.28)',
    borderRgba: 'rgba(45, 212, 191, 0.42)',
    swatchStyle: 'linear-gradient(135deg, #2DD4BF 0%, #0F766E 100%)',
  },
  {
    id: 'black',
    primaryHex: '#18181B',
    secondaryHex: '#B8860B',
    readableTextHex: '#F5E7B2',
    buttonTextHex: '#FFFFFF',
    glowRgba: 'rgba(255, 215, 0, 0.22)',
    borderRgba: 'rgba(255, 255, 255, 0.26)',
    swatchStyle: 'linear-gradient(135deg, #101010 0%, #27272A 65%, #FFD700 100%)',
  },
  {
    id: 'custom',
    primaryHex: '#FFD700',
    secondaryHex: '#B8860B',
    readableTextHex: '#FFD700',
    buttonTextHex: '#101010',
    glowRgba: 'rgba(255, 215, 0, 0.28)',
    borderRgba: 'rgba(255, 215, 0, 0.44)',
    swatchStyle: 'conic-gradient(from 0deg, #FFD700, #F472B6, #A855F7, #38BDF8, #10B981, #FFD700)',
  },
] as const;

export interface PremiumThemeMeta {
  id: PremiumProfileThemeId;
  primaryHex: string;
  secondaryHex: string;
  glowRgba: string;
  borderRgba: string;
  buttonBgClass: string;
  buttonTextClass: string;
  accentTextClass: string;
  surfaceTintClass: string;
  recommendedFrameId: PremiumAvatarFrameId;
  recommendedBackgroundId: PremiumProfileBackgroundId;
  recommendedAccentColorId: PremiumAccentColorId;
  recommendedDecorationId: PremiumDecorationId;
}

export const PREMIUM_THEMES: readonly PremiumThemeMeta[] = [
  {
    id: 'default',
    primaryHex: '#A1A1AA',
    secondaryHex: '#71717A',
    glowRgba: 'rgba(161, 161, 170, 0.16)',
    borderRgba: 'rgba(255, 255, 255, 0.16)',
    buttonBgClass: 'bg-white text-[#101010] hover:bg-zinc-200',
    buttonTextClass: 'text-[#101010]',
    accentTextClass: 'text-zinc-200',
    surfaceTintClass: 'border-white/15 bg-[#101010]/85',
    recommendedFrameId: 'none',
    recommendedBackgroundId: 'default',
    recommendedAccentColorId: 'black',
    recommendedDecorationId: 'none',
  },
  {
    id: 'royal-gold',
    primaryHex: '#FFD700',
    secondaryHex: '#B8860B',
    glowRgba: 'rgba(255, 215, 0, 0.25)',
    borderRgba: 'rgba(255, 215, 0, 0.4)',
    buttonBgClass:
      'bg-gradient-to-r from-[#B8860B] via-[#FFD700] to-[#B8860B] text-[#101010] hover:brightness-105',
    buttonTextClass: 'text-[#101010]',
    accentTextClass: 'text-[#FFD700]',
    surfaceTintClass: 'border-[#FFD700]/35 bg-[#101010]/85',
    recommendedFrameId: 'golden-glow',
    recommendedBackgroundId: 'golden-luxury',
    recommendedAccentColorId: 'gold',
    recommendedDecorationId: 'gold-aura',
  },
  {
    id: 'golden-monarch',
    primaryHex: '#FFD700',
    secondaryHex: '#FDE68A',
    glowRgba: 'rgba(255, 215, 0, 0.3)',
    borderRgba: 'rgba(255, 215, 0, 0.48)',
    buttonBgClass:
      'bg-gradient-to-r from-[#B8860B] via-[#FFE55C] to-[#D4AF37] text-[#101010] hover:brightness-105',
    buttonTextClass: 'text-[#101010]',
    accentTextClass: 'text-[#FFE55C]',
    surfaceTintClass: 'border-[#FFD700]/45 bg-[#141108]/90',
    recommendedFrameId: 'royal-gold',
    recommendedBackgroundId: 'black-gold',
    recommendedAccentColorId: 'gold',
    recommendedDecorationId: 'crown-ribbon',
  },
  {
    id: 'diamond-obsidian',
    primaryHex: '#E2E8F0',
    secondaryHex: '#FFD700',
    glowRgba: 'rgba(226, 232, 240, 0.24)',
    borderRgba: 'rgba(255, 255, 255, 0.38)',
    buttonBgClass:
      'bg-gradient-to-r from-[#CBD5E1] via-[#FFFFFF] to-[#FFD700] text-[#101010] hover:brightness-105',
    buttonTextClass: 'text-[#101010]',
    accentTextClass: 'text-slate-100',
    surfaceTintClass: 'border-white/30 bg-[#101010]/90',
    recommendedFrameId: 'diamond',
    recommendedBackgroundId: 'diamond',
    recommendedAccentColorId: 'gold',
    recommendedDecorationId: 'diamond-shimmer',
  },
  {
    id: 'obsidian-amber',
    primaryHex: '#F59E0B',
    secondaryHex: '#FDE68A',
    glowRgba: 'rgba(245, 158, 11, 0.24)',
    borderRgba: 'rgba(245, 158, 11, 0.4)',
    buttonBgClass:
      'bg-gradient-to-r from-[#D97706] via-[#FBBF24] to-[#B8860B] text-[#101010] hover:brightness-105',
    buttonTextClass: 'text-[#101010]',
    accentTextClass: 'text-amber-300',
    surfaceTintClass: 'border-amber-500/35 bg-[#140F07]/85',
    recommendedFrameId: 'fire',
    recommendedBackgroundId: 'sunset',
    recommendedAccentColorId: 'gold',
    recommendedDecorationId: 'corner-filigree',
  },
  {
    id: 'imperial-rose',
    primaryHex: '#F472B6',
    secondaryHex: '#FDE2D8',
    glowRgba: 'rgba(244, 114, 182, 0.22)',
    borderRgba: 'rgba(244, 162, 152, 0.4)',
    buttonBgClass:
      'bg-gradient-to-r from-[#DB2777] via-[#F472B6] to-[#FFD700] text-[#101010] hover:brightness-105',
    buttonTextClass: 'text-[#101010]',
    accentTextClass: 'text-pink-200',
    surfaceTintClass: 'border-pink-300/30 bg-[#160D11]/85',
    recommendedFrameId: 'purple-light',
    recommendedBackgroundId: 'pink-clouds',
    recommendedAccentColorId: 'pink',
    recommendedDecorationId: 'diamond-shimmer',
  },
  {
    id: 'emerald-sovereign',
    primaryHex: '#10B981',
    secondaryHex: '#FFD700',
    glowRgba: 'rgba(16, 185, 129, 0.22)',
    borderRgba: 'rgba(52, 211, 153, 0.36)',
    buttonBgClass:
      'bg-gradient-to-r from-[#059669] via-[#34D399] to-[#FFD700] text-[#04120D] hover:brightness-105',
    buttonTextClass: 'text-[#04120D]',
    accentTextClass: 'text-emerald-300',
    surfaceTintClass: 'border-emerald-400/30 bg-[#081410]/85',
    recommendedFrameId: 'emerald-luxe',
    recommendedBackgroundId: 'aurora',
    recommendedAccentColorId: 'green',
    recommendedDecorationId: 'corner-filigree',
  },
  {
    id: 'sapphire-noir',
    primaryHex: '#38BDF8',
    secondaryHex: '#FFD700',
    glowRgba: 'rgba(56, 189, 248, 0.22)',
    borderRgba: 'rgba(125, 211, 252, 0.36)',
    buttonBgClass:
      'bg-gradient-to-r from-[#0284C7] via-[#38BDF8] to-[#FFD700] text-[#04101A] hover:brightness-105',
    buttonTextClass: 'text-[#04101A]',
    accentTextClass: 'text-sky-300',
    surfaceTintClass: 'border-sky-400/30 bg-[#08101A]/85',
    recommendedFrameId: 'ice',
    recommendedBackgroundId: 'ocean',
    recommendedAccentColorId: 'blue',
    recommendedDecorationId: 'diamond-shimmer',
  },
  {
    id: 'amethyst-velvet',
    primaryHex: '#A855F7',
    secondaryHex: '#FFD700',
    glowRgba: 'rgba(168, 85, 247, 0.24)',
    borderRgba: 'rgba(192, 132, 252, 0.38)',
    buttonBgClass:
      'bg-gradient-to-r from-[#7E22CE] via-[#C084FC] to-[#FFD700] text-white hover:brightness-105',
    buttonTextClass: 'text-white',
    accentTextClass: 'text-purple-300',
    surfaceTintClass: 'border-purple-400/30 bg-[#110B1A]/85',
    recommendedFrameId: 'galaxy',
    recommendedBackgroundId: 'purple-dream',
    recommendedAccentColorId: 'purple',
    recommendedDecorationId: 'gold-aura',
  },
  {
    id: 'aurora-prism',
    primaryHex: '#2DD4BF',
    secondaryHex: '#C084FC',
    glowRgba: 'rgba(45, 212, 191, 0.24)',
    borderRgba: 'rgba(94, 234, 212, 0.38)',
    buttonBgClass:
      'bg-gradient-to-r from-[#0D9488] via-[#2DD4BF] to-[#A855F7] text-[#041414] hover:brightness-105',
    buttonTextClass: 'text-[#041414]',
    accentTextClass: 'text-teal-300',
    surfaceTintClass: 'border-teal-400/30 bg-[#081515]/85',
    recommendedFrameId: 'rainbow',
    recommendedBackgroundId: 'aurora',
    recommendedAccentColorId: 'turquoise',
    recommendedDecorationId: 'diamond-shimmer',
  },
  {
    id: 'cyber-gold',
    primaryHex: '#22D3EE',
    secondaryHex: '#FFD700',
    glowRgba: 'rgba(34, 211, 238, 0.24)',
    borderRgba: 'rgba(34, 211, 238, 0.42)',
    buttonBgClass:
      'bg-gradient-to-r from-[#06B6D4] via-[#FFD700] to-[#EC4899] text-[#101010] hover:brightness-105',
    buttonTextClass: 'text-[#101010]',
    accentTextClass: 'text-cyan-300',
    surfaceTintClass: 'border-cyan-400/35 bg-[#090C14]/90',
    recommendedFrameId: 'neon',
    recommendedBackgroundId: 'neon-city',
    recommendedAccentColorId: 'turquoise',
    recommendedDecorationId: 'corner-filigree',
  },
  {
    id: 'crimson-velvet',
    primaryHex: '#EF4444',
    secondaryHex: '#FFD700',
    glowRgba: 'rgba(239, 68, 68, 0.24)',
    borderRgba: 'rgba(248, 113, 113, 0.4)',
    buttonBgClass:
      'bg-gradient-to-r from-[#991B1B] via-[#EF4444] to-[#FFD700] text-white hover:brightness-105',
    buttonTextClass: 'text-white',
    accentTextClass: 'text-red-300',
    surfaceTintClass: 'border-red-500/35 bg-[#170909]/90',
    recommendedFrameId: 'fire',
    recommendedBackgroundId: 'abstract',
    recommendedAccentColorId: 'red',
    recommendedDecorationId: 'crown-ribbon',
  },
] as const;

export interface PremiumFrameMeta {
  id: PremiumAvatarFrameId;
  previewRingClass: string;
  ringClass: string;
  legacyAlias?: boolean;
}

export const PREMIUM_FRAMES: readonly PremiumFrameMeta[] = [
  {
    id: 'none',
    previewRingClass: 'border border-white/15',
    ringClass: '',
  },
  {
    id: 'golden-glow',
    previewRingClass: 'vs-premium-frame-golden-glow',
    ringClass: 'vs-premium-frame-golden-glow',
  },
  {
    id: 'diamond',
    previewRingClass: 'vs-premium-frame-diamond',
    ringClass: 'vs-premium-frame-diamond',
  },
  {
    id: 'neon',
    previewRingClass: 'vs-premium-frame-neon',
    ringClass: 'vs-premium-frame-neon',
  },
  {
    id: 'rainbow',
    previewRingClass: 'vs-premium-frame-rainbow',
    ringClass: 'vs-premium-frame-rainbow',
  },
  {
    id: 'galaxy',
    previewRingClass: 'vs-premium-frame-galaxy',
    ringClass: 'vs-premium-frame-galaxy',
  },
  {
    id: 'fire',
    previewRingClass: 'vs-premium-frame-fire',
    ringClass: 'vs-premium-frame-fire',
  },
  {
    id: 'ice',
    previewRingClass: 'vs-premium-frame-ice',
    ringClass: 'vs-premium-frame-ice',
  },
  {
    id: 'purple-light',
    previewRingClass: 'vs-premium-frame-purple-light',
    ringClass: 'vs-premium-frame-purple-light',
  },
  {
    id: 'royal-gold',
    previewRingClass: 'vs-premium-frame-royal-gold',
    ringClass: 'vs-premium-frame-royal-gold',
  },
  {
    id: 'minimal-silver',
    previewRingClass: 'vs-premium-frame-minimal-silver',
    ringClass: 'vs-premium-frame-minimal-silver',
  },
  {
    id: 'gold-orbit',
    previewRingClass: 'vs-premium-frame-gold-orbit',
    ringClass: 'vs-premium-frame-gold-orbit',
    legacyAlias: true,
  },
  {
    id: 'solar-pulse',
    previewRingClass: 'vs-premium-frame-solar-pulse',
    ringClass: 'vs-premium-frame-solar-pulse',
    legacyAlias: true,
  },
  {
    id: 'prismatic-crown',
    previewRingClass: 'vs-premium-frame-prismatic-crown',
    ringClass: 'vs-premium-frame-prismatic-crown',
    legacyAlias: true,
  },
  {
    id: 'obsidian-spark',
    previewRingClass: 'vs-premium-frame-obsidian-spark',
    ringClass: 'vs-premium-frame-obsidian-spark',
    legacyAlias: true,
  },
  {
    id: 'emerald-luxe',
    previewRingClass: 'vs-premium-frame-emerald-luxe',
    ringClass: 'vs-premium-frame-emerald-luxe',
    legacyAlias: true,
  },
] as const;

export interface PremiumBackgroundMeta {
  id: PremiumProfileBackgroundId;
  surfaceClass: string;
  swatchClass: string;
  isLightSurface?: boolean;
  legacyAlias?: boolean;
}

export const PREMIUM_BACKGROUNDS: readonly PremiumBackgroundMeta[] = [
  {
    id: 'default',
    surfaceClass: '',
    swatchClass: 'bg-[#101010] border border-white/15',
  },
  {
    id: 'galaxy',
    surfaceClass: 'vs-premium-bg-galaxy',
    swatchClass: 'vs-premium-bg-galaxy',
  },
  {
    id: 'golden-luxury',
    surfaceClass: 'vs-premium-bg-golden-luxury',
    swatchClass: 'vs-premium-bg-golden-luxury',
  },
  {
    id: 'dark-mode',
    surfaceClass: 'vs-premium-bg-dark-mode',
    swatchClass: 'vs-premium-bg-dark-mode',
  },
  {
    id: 'ocean',
    surfaceClass: 'vs-premium-bg-ocean',
    swatchClass: 'vs-premium-bg-ocean',
  },
  {
    id: 'sunset',
    surfaceClass: 'vs-premium-bg-sunset',
    swatchClass: 'vs-premium-bg-sunset',
  },
  {
    id: 'purple-dream',
    surfaceClass: 'vs-premium-bg-purple-dream',
    swatchClass: 'vs-premium-bg-purple-dream',
  },
  {
    id: 'neon-city',
    surfaceClass: 'vs-premium-bg-neon-city',
    swatchClass: 'vs-premium-bg-neon-city',
  },
  {
    id: 'minimal-white',
    surfaceClass: 'vs-premium-bg-minimal-white',
    swatchClass: 'vs-premium-bg-minimal-white',
    isLightSurface: true,
  },
  {
    id: 'black-gold',
    surfaceClass: 'vs-premium-bg-black-gold',
    swatchClass: 'vs-premium-bg-black-gold',
  },
  {
    id: 'aurora',
    surfaceClass: 'vs-premium-bg-aurora',
    swatchClass: 'vs-premium-bg-aurora',
  },
  {
    id: 'pink-clouds',
    surfaceClass: 'vs-premium-bg-pink-clouds',
    swatchClass: 'vs-premium-bg-pink-clouds',
    isLightSurface: true,
  },
  {
    id: 'blue-sky',
    surfaceClass: 'vs-premium-bg-blue-sky',
    swatchClass: 'vs-premium-bg-blue-sky',
    isLightSurface: true,
  },
  {
    id: 'diamond',
    surfaceClass: 'vs-premium-bg-diamond',
    swatchClass: 'vs-premium-bg-diamond',
  },
  {
    id: 'abstract',
    surfaceClass: 'vs-premium-bg-abstract',
    swatchClass: 'vs-premium-bg-abstract',
  },
  {
    id: 'custom',
    surfaceClass: 'vs-premium-bg-black-gold',
    swatchClass: 'bg-gradient-to-br from-[#101010] via-[#B8860B]/50 to-[#FFD700]/40',
  },
  {
    id: 'obsidian-velvet',
    surfaceClass: 'vs-premium-bg-obsidian-velvet',
    swatchClass: 'vs-premium-bg-obsidian-velvet',
    legacyAlias: true,
  },
  {
    id: 'gilded-aurora',
    surfaceClass: 'vs-premium-bg-gilded-aurora',
    swatchClass: 'vs-premium-bg-gilded-aurora',
    legacyAlias: true,
  },
  {
    id: 'champagne-grid',
    surfaceClass: 'vs-premium-bg-champagne-grid',
    swatchClass: 'vs-premium-bg-champagne-grid',
    legacyAlias: true,
  },
  {
    id: 'starlight-onyx',
    surfaceClass: 'vs-premium-bg-starlight-onyx',
    swatchClass: 'vs-premium-bg-starlight-onyx',
    legacyAlias: true,
  },
  {
    id: 'imperial-silk',
    surfaceClass: 'vs-premium-bg-imperial-silk',
    swatchClass: 'vs-premium-bg-imperial-silk',
    legacyAlias: true,
  },
] as const;

export const PREMIUM_PROFILE_STYLES: readonly PremiumProfileStyleId[] = [
  'classic',
  'obsidian-editorial',
  'gilded-showcase',
  'monarch-atelier',
] as const;

export const PREMIUM_DECORATIONS: readonly PremiumDecorationId[] = [
  'none',
  'gold-aura',
  'corner-filigree',
  'diamond-shimmer',
  'crown-ribbon',
] as const;

export const PREMIUM_BADGE_STYLES: readonly PremiumBadgeStyleId[] = [
  'diamond-gold',
  'royal-crown',
  'obsidian-gem',
] as const;

export function isValidHexColor(hex?: string | null): hex is string {
  return typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex.trim());
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function getRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getPremiumPlanMeta(planId?: PremiumPlanId | null): PremiumPlanMeta {
  return (
    PREMIUM_PLANS.find((plan) => plan.id === planId) ?? PREMIUM_PLANS[0]
  );
}

export function getPremiumColorMeta(
  colorId?: PremiumAccentColorId | null
): PremiumColorMeta {
  return (
    PREMIUM_COLORS.find((color) => color.id === colorId) ?? PREMIUM_COLORS[0]
  );
}

export function getPremiumThemeMeta(themeId?: PremiumProfileThemeId | null): PremiumThemeMeta {
  return (
    PREMIUM_THEMES.find((theme) => theme.id === themeId) ??
    PREMIUM_THEMES.find((theme) => theme.id === 'royal-gold')!
  );
}

export function getPremiumFrameMeta(frameId?: PremiumAvatarFrameId | null): PremiumFrameMeta {
  return (
    PREMIUM_FRAMES.find((frame) => frame.id === frameId) ?? PREMIUM_FRAMES[0]
  );
}

export function getPremiumBackgroundMeta(
  backgroundId?: PremiumProfileBackgroundId | null
): PremiumBackgroundMeta {
  return (
    PREMIUM_BACKGROUNDS.find((bg) => bg.id === backgroundId) ??
    PREMIUM_BACKGROUNDS[0]
  );
}

export function getResolvedAccentPalette(
  customization?: Partial<PremiumCustomization> | null
): {
  primaryHex: string;
  secondaryHex: string;
  readableTextHex: string;
  buttonTextHex: string;
  glowRgba: string;
  borderRgba: string;
} {
  const theme = getPremiumThemeMeta(customization?.themeId);
  const accentId = customization?.accentColorId;

  if (accentId === 'custom' && isValidHexColor(customization?.customAccentHex)) {
    const hex = customization!.customAccentHex!.trim().toUpperCase();
    const [r, g, b] = hexToRgb(hex);
    const luminance = getRelativeLuminance(hex);
    return {
      primaryHex: hex,
      secondaryHex: '#B8860B',
      readableTextHex: luminance < 0.14 ? '#FFD700' : hex,
      buttonTextHex: luminance > 0.48 ? '#101010' : '#FFFFFF',
      glowRgba: `rgba(${r}, ${g}, ${b}, 0.28)`,
      borderRgba: `rgba(${r}, ${g}, ${b}, 0.45)`,
    };
  }

  if (accentId) {
    const colorMeta = getPremiumColorMeta(accentId);
    return {
      primaryHex: colorMeta.primaryHex,
      secondaryHex: colorMeta.secondaryHex,
      readableTextHex: colorMeta.readableTextHex,
      buttonTextHex: colorMeta.buttonTextHex,
      glowRgba: colorMeta.glowRgba,
      borderRgba: colorMeta.borderRgba,
    };
  }

  const luminance = getRelativeLuminance(theme.primaryHex);
  return {
    primaryHex: theme.primaryHex,
    secondaryHex: theme.secondaryHex,
    readableTextHex: luminance < 0.14 ? '#FFD700' : theme.primaryHex,
    buttonTextHex: luminance > 0.48 ? '#101010' : '#FFFFFF',
    glowRgba: theme.glowRgba,
    borderRgba: theme.borderRgba,
  };
}

export function isValidCustomBackgroundUrl(url?: string | null): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 450000) return false;
  return trimmed.startsWith('https://') || trimmed.startsWith('data:image/');
}

export function sanitizePremiumCustomization(
  raw?: Partial<PremiumCustomization> | null
): PremiumCustomization {
  const validTheme = PREMIUM_THEMES.some((item) => item.id === raw?.themeId)
    ? (raw!.themeId as PremiumProfileThemeId)
    : DEFAULT_PREMIUM_CUSTOMIZATION.themeId;
  const validFrame = PREMIUM_FRAMES.some((item) => item.id === raw?.frameId)
    ? (raw!.frameId as PremiumAvatarFrameId)
    : DEFAULT_PREMIUM_CUSTOMIZATION.frameId;
  const validBg = PREMIUM_BACKGROUNDS.some((item) => item.id === raw?.backgroundId)
    ? (raw!.backgroundId as PremiumProfileBackgroundId)
    : DEFAULT_PREMIUM_CUSTOMIZATION.backgroundId;
  const validStyle = PREMIUM_PROFILE_STYLES.includes(
    raw?.profileStyleId as PremiumProfileStyleId
  )
    ? (raw!.profileStyleId as PremiumProfileStyleId)
    : DEFAULT_PREMIUM_CUSTOMIZATION.profileStyleId;
  const validAccent = PREMIUM_COLORS.some((item) => item.id === raw?.accentColorId)
    ? (raw!.accentColorId as PremiumAccentColorId)
    : DEFAULT_PREMIUM_CUSTOMIZATION.accentColorId;
  const validDecoration = PREMIUM_DECORATIONS.includes(
    raw?.decorationId as PremiumDecorationId
  )
    ? (raw!.decorationId as PremiumDecorationId)
    : DEFAULT_PREMIUM_CUSTOMIZATION.decorationId;
  const validBadgeStyle = PREMIUM_BADGE_STYLES.includes(
    raw?.badgeStyleId as PremiumBadgeStyleId
  )
    ? (raw!.badgeStyleId as PremiumBadgeStyleId)
    : DEFAULT_PREMIUM_CUSTOMIZATION.badgeStyleId;

  const result: PremiumCustomization = {
    themeId: validTheme,
    frameId: validFrame,
    backgroundId: validBg,
    profileStyleId: validStyle,
    showBadge: raw?.showBadge !== false,
    accentColorId: validAccent,
    decorationId: validDecoration,
    badgeStyleId: validBadgeStyle,
  };

  if (isValidHexColor(raw?.customAccentHex)) {
    result.customAccentHex = raw!.customAccentHex!.trim().toUpperCase();
  }
  if (isValidCustomBackgroundUrl(raw?.customBackgroundUrl)) {
    result.customBackgroundUrl = raw!.customBackgroundUrl!.trim();
  }
  if (typeof raw?.customCatalogFrameId === 'string' && raw.customCatalogFrameId.trim()) {
    result.customCatalogFrameId = raw.customCatalogFrameId.trim().slice(0, 80);
  }
  if (typeof raw?.customCatalogBgId === 'string' && raw.customCatalogBgId.trim()) {
    result.customCatalogBgId = raw.customCatalogBgId.trim().slice(0, 80);
  }

  return result;
}

export function isPremiumExpiryValid(expiresAt?: string | null, nowMs = Date.now()): boolean {
  if (!expiresAt) return false;
  const parsed = new Date(expiresAt).getTime();
  return Number.isFinite(parsed) && parsed > nowMs;
}

export function isPremiumActive(
  subject?:
    | Pick<UserProfile, 'premiumStatus' | 'premiumExpiresAt'>
    | Pick<PremiumSubscriptionRecord, 'status' | 'expiresAt'>
    | null,
  nowMs = Date.now()
): boolean {
  if (!subject) return false;
  const status =
    'status' in subject ? subject.status : subject.premiumStatus;
  const expiresAt =
    'expiresAt' in subject ? subject.expiresAt : subject.premiumExpiresAt;
  if (status !== 'active' && status !== 'cancelled') {
    return false;
  }
  return isPremiumExpiryValid(expiresAt, nowMs);
}

export function hasPremiumRecordExpired(
  subject?:
    | Pick<UserProfile, 'premiumStatus' | 'premiumExpiresAt'>
    | Pick<PremiumSubscriptionRecord, 'status' | 'expiresAt'>
    | null,
  nowMs = Date.now()
): boolean {
  if (!subject) return false;
  const status =
    'status' in subject ? subject.status : subject.premiumStatus;
  const expiresAt =
    'expiresAt' in subject ? subject.expiresAt : subject.premiumExpiresAt;
  if (status === 'expired') return true;
  if ((status === 'active' || status === 'cancelled') && expiresAt) {
    return !isPremiumExpiryValid(expiresAt, nowMs);
  }
  return false;
}

export function getEffectivePremiumCustomization(
  profile?: UserProfile | null,
  nowMs = Date.now()
): PremiumCustomization | null {
  if (!profile || !isPremiumActive(profile, nowMs)) {
    return null;
  }
  return sanitizePremiumCustomization(profile.premiumCustomization);
}

export function getRemainingDays(expiresAt?: string | null, nowMs = Date.now()): number {
  if (!expiresAt) return 0;
  const diff = new Date(expiresAt).getTime() - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return 0;
  return Math.max(1, Math.ceil(diff / (24 * 60 * 60 * 1000)));
}

export function formatPlnFromGrosze(amountGrosze: number, locale = 'pl-PL'): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'PLN',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amountGrosze / 100);
  } catch {
    return `${(amountGrosze / 100).toFixed(2).replace('.', ',')} zł`;
  }
}

