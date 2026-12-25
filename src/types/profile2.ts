export type ProfileThemeId =
  | 'midnight'
  | 'aurora'
  | 'neon'
  | 'ocean'
  | 'lavender'
  | 'sunset'
  | 'minimal'
  | 'cosmic';

export type ProfileCardStyle = 'glass' | 'solid' | 'outline' | 'minimal';
export type ProfileButtonStyle = 'rounded' | 'pill' | 'sharp';
export type ProfileFontStyle = 'sans' | 'display' | 'serif' | 'mono';
export type ProfileFieldPrivacy = 'public' | 'followers' | 'private';

export type Profile2TabId =
  | 'overview'
  | 'posts'
  | 'clips'
  | 'moments'
  | 'collections'
  | 'circles'
  | 'badges'
  | 'about';

export type ProfileOverviewSectionId =
  | 'pinned'
  | 'posts'
  | 'clips'
  | 'moments'
  | 'collections'
  | 'widgets'
  | 'circles'
  | 'about';

export type ProfileWidgetType =
  | 'favorite_music'
  | 'currently_playing'
  | 'favorite_games'
  | 'interests'
  | 'daily_quote'
  | 'featured_post'
  | 'featured_clip'
  | 'social_links'
  | 'vibecircle_communities'
  | 'achievements'
  | 'creator_stats';

export type ProfileAchievementId =
  | 'early_member'
  | 'creative_creator'
  | 'community_member'
  | 'helpful_member'
  | 'video_creator'
  | 'photographer'
  | 'vibecircle_founder'
  | 'consistent_creator'
  | (string & {});

export interface ProfileSocialLink {
  id: string;
  platform: 'website' | 'instagram' | 'youtube' | 'tiktok' | 'github' | 'x' | 'discord' | 'other';
  label: string;
  url: string;
}

export interface ProfileMomentHighlight {
  id: string;
  title: string;
  coverUrl?: string;
  momentIds: string[];
  visibility: ProfileFieldPrivacy;
}

export interface ProfileWidgetConfig {
  id: string;
  type: ProfileWidgetType;
  title: string;
  content?: string;
  linkedId?: string;
  styleVariant?: 'default' | 'compact' | 'accent';
  visible: boolean;
  privacy: ProfileFieldPrivacy;
  order: number;
}

export interface ProfileFieldPrivacyMap {
  location: ProfileFieldPrivacy;
  website: ProfileFieldPrivacy;
  socialLinks: ProfileFieldPrivacy;
  interests: ProfileFieldPrivacy;
  languages: ProfileFieldPrivacy;
  circles: ProfileFieldPrivacy;
  collections: ProfileFieldPrivacy;
  followers: ProfileFieldPrivacy;
  activity: ProfileFieldPrivacy;
  creatorStats: ProfileFieldPrivacy;
  businessEmail: ProfileFieldPrivacy;
}

export interface ProfileCreatorModeConfig {
  enabled: boolean;
  category: string;
  tagline: string;
  showPublicStats: boolean;
  businessEmail: string;
  collaborationsNote: string;
  portfolioUrl: string;
}

export interface UserProfileExtended {
  uid: string;
  coverUrl?: string;
  coverOffsetY: number;
  coverZoom: number;
  animatedCover: boolean;
  pronouns: string;
  website: string;
  interests: string[];
  favoriteCategories: string[];
  languages: string[];
  favoriteMusic: string;
  currentlyPlaying: string;
  currentlyPlayingOptIn: boolean;
  favoriteGames: string[];
  dailyQuote: string;
  socialLinks: ProfileSocialLink[];
  showAvailability: boolean;
  showCircleCount: boolean;
  activeThemeId: ProfileThemeId;
  customAccentHex: string;
  cardStyle: ProfileCardStyle;
  buttonStyle: ProfileButtonStyle;
  fontStyle: ProfileFontStyle;
  sectionOrder: ProfileOverviewSectionId[];
  pinnedPostIds: string[];
  pinnedClipIds: string[];
  pinnedAchievementIds: ProfileAchievementId[];
  featuredPostId?: string;
  featuredClipId?: string;
  momentHighlights: ProfileMomentHighlight[];
  widgets: ProfileWidgetConfig[];
  creatorMode: ProfileCreatorModeConfig;
  privacy: ProfileFieldPrivacyMap;
  updatedAt?: string;
}

export interface ProfileThemeDefinition {
  id: ProfileThemeId;
  namePl: string;
  nameEn: string;
  premiumOnly: boolean;
  accentHex: string;
  secondaryHex: string;
  headerGradient: string;
  surfaceClass: string;
  swatchGradient: string;
  isLightSurface?: boolean;
}

export interface UnlockedAchievement {
  id: ProfileAchievementId;
  level: 1 | 2 | 3;
  progress: number;
  target: number;
  unlockedAt: string;
}

export interface ProfileAchievementMeta {
  id: ProfileAchievementId;
  titlePl: string;
  titleEn: string;
  descPl: string;
  descEn: string;
  color: string;
}

export interface ProfileAnalyticsDailyBucket {
  date: string;
  views: number;
  uniqueVisits: number;
  linkClicks: number;
  interactions: number;
}

export interface ProfileAnalyticsData {
  uid: string;
  totalViews: number;
  totalLinkClicks: number;
  daily: ProfileAnalyticsDailyBucket[];
  updatedAt?: string;
}

export const PROFILE_THEMES: readonly ProfileThemeDefinition[] = [
  {
    id: 'midnight',
    namePl: 'Midnight',
    nameEn: 'Midnight',
    premiumOnly: false,
    accentHex: '#7C5CFF',
    secondaryHex: '#3B82F6',
    headerGradient: 'from-[#161B33] via-[#1E1642] to-[#0B0F1E]',
    surfaceClass: 'bg-[#0C1120]/90 border-white/10',
    swatchGradient: 'linear-gradient(135deg, #1E1B4B 0%, #6D28D9 60%, #2563EB 100%)',
  },
  {
    id: 'aurora',
    namePl: 'Aurora',
    nameEn: 'Aurora',
    premiumOnly: false,
    accentHex: '#34D399',
    secondaryHex: '#6366F1',
    headerGradient: 'from-[#0F3D3E] via-[#1D2D5E] to-[#121933]',
    surfaceClass: 'bg-[#0D1824]/90 border-emerald-400/18',
    swatchGradient: 'linear-gradient(135deg, #059669 0%, #4F46E5 100%)',
  },
  {
    id: 'ocean',
    namePl: 'Ocean',
    nameEn: 'Ocean',
    premiumOnly: false,
    accentHex: '#38BDF8',
    secondaryHex: '#1D4ED8',
    headerGradient: 'from-[#0C2E4E] via-[#0B3B6B] to-[#091529]',
    surfaceClass: 'bg-[#09172A]/90 border-sky-400/18',
    swatchGradient: 'linear-gradient(135deg, #0284C7 0%, #1E3A8A 100%)',
  },
  {
    id: 'lavender',
    namePl: 'Lavender',
    nameEn: 'Lavender',
    premiumOnly: false,
    accentHex: '#A78BFA',
    secondaryHex: '#EC4899',
    headerGradient: 'from-[#2A1B4E] via-[#3A2266] to-[#141028]',
    surfaceClass: 'bg-[#17122B]/90 border-violet-300/20',
    swatchGradient: 'linear-gradient(135deg, #A78BFA 0%, #EC4899 100%)',
  },
  {
    id: 'sunset',
    namePl: 'Sunset',
    nameEn: 'Sunset',
    premiumOnly: false,
    accentHex: '#FB923C',
    secondaryHex: '#E11D48',
    headerGradient: 'from-[#4A1C2C] via-[#5C2636] to-[#1A1024]',
    surfaceClass: 'bg-[#1B121F]/90 border-orange-300/20',
    swatchGradient: 'linear-gradient(135deg, #F97316 0%, #BE123C 100%)',
  },
  {
    id: 'minimal',
    namePl: 'Minimal',
    nameEn: 'Minimal',
    premiumOnly: false,
    accentHex: '#6D4AFF',
    secondaryHex: '#64748B',
    headerGradient: 'from-[var(--vs-surface-subtle)] via-[var(--vs-surface)] to-[var(--vs-surface-subtle)]',
    surfaceClass: 'bg-[var(--vs-surface)] border-[var(--vs-border)]',
    swatchGradient: 'linear-gradient(135deg, #334155 0%, #0F172A 100%)',
    isLightSurface: false,
  },
  {
    id: 'neon',
    namePl: 'Neon',
    nameEn: 'Neon',
    premiumOnly: true,
    accentHex: '#22D3EE',
    secondaryHex: '#A855F7',
    headerGradient: 'from-[#0E172A] via-[#2B1055] to-[#082F49]',
    surfaceClass: 'bg-[#090B1A]/92 border-cyan-400/30',
    swatchGradient: 'linear-gradient(135deg, #06B6D4 0%, #A855F7 55%, #EC4899 100%)',
  },
  {
    id: 'cosmic',
    namePl: 'Cosmic',
    nameEn: 'Cosmic',
    premiumOnly: true,
    accentHex: '#C084FC',
    secondaryHex: '#60A5FA',
    headerGradient: 'from-[#0F0826] via-[#1E144D] to-[#091833]',
    surfaceClass: 'bg-[#0B091D]/92 border-fuchsia-400/28',
    swatchGradient: 'linear-gradient(135deg, #7C3AED 0%, #2563EB 50%, #F43F5E 100%)',
  },
] as const;

export const PROFILE_ACHIEVEMENT_CATALOG: readonly ProfileAchievementMeta[] = [
  {
    id: 'early_member',
    titlePl: 'Early Member',
    titleEn: 'Early Member',
    descPl: 'Jedno z pierwszych kont aktywnych w ekosystemie Vibely.',
    descEn: 'One of the early active accounts in Vibely.',
    color: '#A78BFA',
  },
  {
    id: 'creative_creator',
    titlePl: 'Creative Creator',
    titleEn: 'Creative Creator',
    descPl: 'Opublikowano co najmniej 3 oryginalne posty.',
    descEn: 'Published at least 3 original posts.',
    color: '#60A5FA',
  },
  {
    id: 'video_creator',
    titlePl: 'Video Creator',
    titleEn: 'Video Creator',
    descPl: 'Opublikowano co najmniej 1 rolkę VibeClips.',
    descEn: 'Published at least 1 VibeClip reel.',
    color: '#F472B6',
  },
  {
    id: 'photographer',
    titlePl: 'Photographer',
    titleEn: 'Photographer',
    descPl: 'Udostępniono co najmniej 3 posty ze zdjęciami.',
    descEn: 'Shared at least 3 photo posts.',
    color: '#34D399',
  },
  {
    id: 'community_member',
    titlePl: 'Community Member',
    titleEn: 'Community Member',
    descPl: 'Aktywne członkostwo w społecznościach VibeCircle.',
    descEn: 'Active member of VibeCircle communities.',
    color: '#38BDF8',
  },
  {
    id: 'vibecircle_founder',
    titlePl: 'VibeCircle Founder',
    titleEn: 'VibeCircle Founder',
    descPl: 'Utworzono własną grupę VibeCircle.',
    descEn: 'Created your own VibeCircle group.',
    color: '#FBBF24',
  },
  {
    id: 'helpful_member',
    titlePl: 'Helpful Member',
    titleEn: 'Helpful Member',
    descPl: 'Zebrano pozytywne reakcje od innych użytkowników.',
    descEn: 'Received positive reactions from the community.',
    color: '#FB923C',
  },
  {
    id: 'consistent_creator',
    titlePl: 'Consistent Creator',
    titleEn: 'Consistent Creator',
    descPl: 'Regularna aktywność i publikowanie treści w Vibely.',
    descEn: 'Consistent publishing and activity on Vibely.',
    color: '#818CF8',
  },
] as const;

export const DEFAULT_OVERVIEW_SECTION_ORDER: ProfileOverviewSectionId[] = [
  'pinned',
  'widgets',
  'posts',
  'clips',
  'moments',
  'collections',
  'circles',
  'about',
];

export const DEFAULT_PROFILE_PRIVACY: ProfileFieldPrivacyMap = {
  location: 'public',
  website: 'public',
  socialLinks: 'public',
  interests: 'public',
  languages: 'public',
  circles: 'public',
  collections: 'public',
  followers: 'public',
  activity: 'public',
  creatorStats: 'private',
  businessEmail: 'private',
};

export function createDefaultProfileExtended(uid: string): UserProfileExtended {
  return {
    uid,
    coverOffsetY: 50,
    coverZoom: 1,
    animatedCover: false,
    pronouns: '',
    website: '',
    interests: [],
    favoriteCategories: [],
    languages: ['Polski'],
    favoriteMusic: '',
    currentlyPlaying: '',
    currentlyPlayingOptIn: false,
    favoriteGames: [],
    dailyQuote: '',
    socialLinks: [],
    showAvailability: true,
    showCircleCount: true,
    activeThemeId: 'midnight',
    customAccentHex: '#7C5CFF',
    cardStyle: 'glass',
    buttonStyle: 'rounded',
    fontStyle: 'sans',
    sectionOrder: [...DEFAULT_OVERVIEW_SECTION_ORDER],
    pinnedPostIds: [],
    pinnedClipIds: [],
    pinnedAchievementIds: [],
    momentHighlights: [],
    widgets: [],
    creatorMode: {
      enabled: false,
      category: '',
      tagline: '',
      showPublicStats: false,
      businessEmail: '',
      collaborationsNote: '',
      portfolioUrl: '',
    },
    privacy: { ...DEFAULT_PROFILE_PRIVACY },
  };
}

export function getProfileThemeMeta(themeId?: string): ProfileThemeDefinition {
  return (
    PROFILE_THEMES.find((t) => t.id === themeId) || PROFILE_THEMES[0]
  );
}

export function getButtonRadiusClass(style?: ProfileButtonStyle): string {
  if (style === 'pill') return '!rounded-full';
  if (style === 'sharp') return '!rounded-md';
  return '!rounded-xl';
}

export function getCardStyleClass(style?: ProfileCardStyle): string {
  if (style === 'solid') return 'bg-[var(--vs-surface)] border border-[var(--vs-border)] shadow-sm';
  if (style === 'outline') return 'bg-transparent border border-[var(--vs-border-strong)]';
  if (style === 'minimal') return 'bg-[var(--vs-surface-subtle)]/55 border border-transparent';
  return 'bg-[var(--vs-surface)]/80 backdrop-blur-md border border-[var(--vs-border)]';
}

export function getFontStyleClass(style?: ProfileFontStyle): string {
  if (style === 'display') return 'font-display';
  if (style === 'serif') return 'font-serif';
  if (style === 'mono') return 'font-mono';
  return 'font-sans';
}

export function canViewerSeeField(
  privacy: ProfileFieldPrivacy | undefined,
  isOwner: boolean,
  isFollowing: boolean
): boolean {
  if (isOwner) return true;
  if (!privacy || privacy === 'public') return true;
  if (privacy === 'followers') return isFollowing;
  return false;
}

export function sanitizeExternalUrl(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(candidate);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    return '';
  } catch {
    return '';
  }
}
