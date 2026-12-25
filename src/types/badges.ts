export type BadgeCategory =
  | 'activity'
  | 'creativity'
  | 'community'
  | 'explorer'
  | 'mastery'
  | 'special'
  | 'secret'
  | 'seasonal';

export type BadgeRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic';

export type BadgeStatus = 'locked' | 'in_progress' | 'unlocked';

export type BadgeCollectionId =
  | 'first_steps'
  | 'creative_soul'
  | 'community_builder'
  | 'vibely_explorer'
  | 'social_legend'
  | 'vibecircle_master'
  | 'hidden_treasures'
  | 'seasonal_collection'
  | 'anniversary_collection';

export type BadgeMetricKey =
  // Activity & messaging (anti-spam filtered)
  | 'messages_sent'
  | 'active_days_total'
  | 'comments_written'
  | 'clip_comments_written'
  | 'total_comments_written'
  | 'likes_given'
  | 'profile_visits_given'
  | 'daily_vibe_entries'
  // Creativity & content
  | 'posts_created'
  | 'photo_posts_created'
  | 'clips_created'
  | 'moments_created'
  | 'total_media_created'
  | 'total_content_created'
  | 'hashtags_used_unique'
  | 'long_captions_created'
  | 'studio_projects_created'
  // Social & impact
  | 'followers_count'
  | 'following_count'
  | 'likes_received'
  | 'clip_likes_received'
  | 'total_likes_received'
  | 'comments_received'
  | 'saves_received'
  | 'shares_received'
  // Community & VibeCircle
  | 'circles_joined'
  | 'circles_founded'
  | 'circles_admin_of'
  | 'circle_posts_created'
  | 'circle_messages_sent'
  | 'circle_threads_started'
  | 'circle_reactions_given'
  | 'circle_events_created'
  | 'circle_events_attended'
  | 'circle_polls_created'
  | 'circle_poll_votes_cast'
  | 'circle_tasks_completed'
  | 'circle_files_uploaded'
  | 'circle_albums_created'
  | 'circle_voice_joins'
  // Explorer & feature discovery
  | 'saved_posts_count'
  | 'saved_clips_count'
  | 'total_saved_items'
  | 'collections_created'
  | 'social_links_added'
  | 'profile_completeness_pct'
  | 'modules_explored_count'
  | 'circle_categories_joined'
  | 'custom_theme_set'
  | 'pinned_badges_count'
  // Mastery & 24-month tenure
  | 'account_age_days'
  | 'unlocked_badges_count'
  | 'collections_completed_count'
  | 'epic_or_higher_count'
  | 'categories_unlocked_count'
  | 'mastery_score'
  // Secret triggers (real hidden checks)
  | 'secret_night_owl_post'
  | 'secret_early_bird_post'
  | 'secret_balanced_creator'
  | 'secret_first_poll_vote'
  | 'secret_quiet_supporter'
  | 'secret_profile_artisan'
  | 'secret_circle_architect'
  | 'secret_conversation_spark'
  | 'secret_midnight_chat'
  | 'secret_collector_mind'
  | 'secret_triple_threat'
  | 'secret_weekend_creator'
  | 'secret_verified_voice'
  | 'secret_double_anniversary'
  // Seasonal (real activity during window OR cumulative for season participation)
  | 'seasonal_winter_actions'
  | 'seasonal_spring_actions'
  | 'seasonal_summer_actions'
  | 'seasonal_autumn_actions'
  | 'seasonal_anniversary_vibely'
  | 'seasonal_anniversary_vibecircle'
  | 'seasonal_creator_event'
  // Manual / Special admin-granted
  | 'manual_only'
  | 'verified_creator'
  | 'founder_circle_early'
  | 'beta_pioneer';

export type BadgeSeason = 'winter' | 'spring' | 'summer' | 'autumn' | 'anniversary' | 'event';

export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  conditionLabel: string;
  icon: string; // Lucide icon name mapped on client
  category: BadgeCategory;
  rarity: BadgeRarity;
  collectionId: BadgeCollectionId;
  metricKey: BadgeMetricKey;
  target: number;
  tier?: number;
  maxTier?: number;
  groupKey?: string;
  isSecret?: boolean;
  isSeasonal?: boolean;
  season?: BadgeSeason;
  seasonWindow?: {
    startMonth: number; // 1-12
    startDay: number;
    endMonth: number; // 1-12
    endDay: number;
  };
  coreRequired?: boolean; // false for seasonal/limited/manual so core collections never lock behind limited events
  isPublicDefault?: boolean;
  isActive?: boolean;
  isCustom?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface BadgeCollectionDefinition {
  id: BadgeCollectionId;
  name: string;
  description: string;
  icon: string;
  accentFrom: string;
  accentTo: string;
  isSeasonal?: boolean;
  isActive?: boolean;
  order: number;
}

export interface UserBadgeRecord {
  id: string;
  unlockedAt: string;
  progress: number;
  target: number;
  source: 'auto' | 'manual' | 'legacy';
  grantedBy?: string;
  grantReason?: string;
}

export interface BadgeUnlockHistoryItem {
  id: string;
  badgeId: string;
  badgeName: string;
  rarity: BadgeRarity;
  category: BadgeCategory;
  unlockedAt: string;
  source: 'auto' | 'manual' | 'legacy';
  reason?: string;
}

export interface BadgeSuspiciousFlag {
  id: string;
  uid: string;
  reason: string;
  metricKey: string;
  observedCount: number;
  windowMinutes: number;
  detectedAt: string;
  resolved?: boolean;
}

export interface UserBadgeViewItem {
  definition: BadgeDefinition;
  status: BadgeStatus;
  progress: number;
  target: number;
  percent: number;
  unlockedAt: string | null;
  source: 'auto' | 'manual' | 'legacy' | null;
  grantReason?: string;
  isFavorite: boolean;
  isPinned: boolean;
  isPublic: boolean;
}

export interface BadgeCollectionProgress {
  collection: BadgeCollectionDefinition;
  unlockedCount: number;
  totalCount: number;
  coreUnlockedCount: number;
  coreTotalCount: number;
  percent: number;
  isCompleted: boolean;
}

export interface UserVibeBadgesPayload {
  uid: string;
  isOwner: boolean;
  summary: {
    unlockedCount: number;
    totalCount: number;
    inProgressCount: number;
    completionPercent: number;
    masteryScore: number;
    byRarity: Record<BadgeRarity, { unlocked: number; total: number }>;
    byCategory: Record<BadgeCategory, { unlocked: number; total: number }>;
  };
  badges: UserBadgeViewItem[];
  collections: BadgeCollectionProgress[];
  pinnedBadgeIds: string[];
  favoriteBadgeIds: string[];
  hiddenBadgeIds: string[];
  mutedNotifications: boolean;
  recentlyUnlocked: UserBadgeViewItem[];
  history: BadgeUnlockHistoryItem[];
  evaluatedAt: string | null;
  newlyUnlocked?: BadgeDefinition[];
}

export interface BadgeAdminAuditLog {
  id: string;
  action:
    | 'create_badge'
    | 'update_badge'
    | 'toggle_collection'
    | 'manual_grant'
    | 'suspicious_flag'
    | 'resolve_flag';
  actorId: string;
  actorName?: string;
  targetUid?: string;
  badgeId?: string;
  collectionId?: string;
  reason?: string;
  details?: string;
  createdAt: string;
}

export interface BadgeAdminOverview {
  totalCatalogBadges: number;
  activeBadges: number;
  customBadges: number;
  seasonalBadges: number;
  collections: BadgeCollectionDefinition[];
  badgeStats: Record<string, { earnedCount: number }>;
  totalUsersEvaluated: number;
  auditLogs: BadgeAdminAuditLog[];
  suspiciousFlags: BadgeSuspiciousFlag[];
}

export const MAX_PINNED_BADGES = 6;

export const BADGE_CATEGORY_META: Record<
  BadgeCategory,
  { label: string; shortLabel: string; description: string; icon: string }
> = {
  activity: {
    label: 'Aktywność',
    shortLabel: 'Aktywność',
    description: 'Codzienna obecność, rozmowy, komentarze i regularne zaangażowanie bez presji.',
    icon: 'Zap',
  },
  creativity: {
    label: 'Kreatywność',
    shortLabel: 'Kreatywność',
    description: 'Posty, zdjęcia, VibeClips, VibeMoments i projekty twórcze.',
    icon: 'Sparkles',
  },
  community: {
    label: 'Społeczność',
    shortLabel: 'Społeczność',
    description: 'Budowanie kręgów VibeCircle, wydarzenia, ankiety, zadania i współpraca.',
    icon: 'Users',
  },
  explorer: {
    label: 'Odkrywca',
    shortLabel: 'Odkrywca',
    description: 'Poznawanie zakładek, kolekcji, personalizacji i wszystkich funkcji Vibely.',
    icon: 'Compass',
  },
  mastery: {
    label: 'Mistrzostwo',
    shortLabel: 'Mistrzostwo',
    description: 'Długoterminowe kamienie milowe na 24 miesiące rozwoju w aplikacji.',
    icon: 'Crown',
  },
  special: {
    label: 'Specjalne',
    shortLabel: 'Specjalne',
    description: 'Wyróżnienia za wyjątkowy wkład w ekosystem Vibely.',
    icon: 'Award',
  },
  secret: {
    label: 'Sekretne',
    shortLabel: 'Sekretne',
    description: 'Ukryte odkrycia i niespodzianki ujawniane dopiero po spełnieniu warunku.',
    icon: 'EyeOff',
  },
  seasonal: {
    label: 'Sezonowe',
    shortLabel: 'Sezonowe',
    description: 'Wydarzenia pór roku, rocznice Vibely i VibeCircle oraz akcje specjalne.',
    icon: 'CalendarHeart',
  },
};

export const BADGE_RARITY_META: Record<
  BadgeRarity,
  {
    label: string;
    points: number;
    order: number;
    textClass: string;
    borderClass: string;
    bgClass: string;
    ringClass: string;
    gradientClass: string;
    barClass: string;
    glowColor: string;
    animationClass: string;
  }
> = {
  common: {
    label: 'Common',
    points: 10,
    order: 1,
    textClass: 'text-slate-600 dark:text-slate-300',
    borderClass: 'border-slate-300/80 dark:border-slate-600/70',
    bgClass: 'bg-slate-100/90 dark:bg-slate-800/70',
    ringClass: 'ring-slate-400/20',
    gradientClass: 'from-slate-200 via-slate-100 to-slate-300 dark:from-slate-700 dark:via-slate-800 dark:to-slate-600',
    barClass: 'bg-slate-500 dark:bg-slate-400',
    glowColor: 'rgba(148, 163, 184, 0.22)',
    animationClass: '',
  },
  uncommon: {
    label: 'Uncommon',
    points: 25,
    order: 2,
    textClass: 'text-emerald-700 dark:text-emerald-300',
    borderClass: 'border-emerald-400/70 dark:border-emerald-500/60',
    bgClass: 'bg-emerald-50/90 dark:bg-emerald-950/40',
    ringClass: 'ring-emerald-400/25',
    gradientClass: 'from-emerald-300 via-teal-200 to-emerald-400 dark:from-emerald-700 dark:via-teal-800 dark:to-emerald-600',
    barClass: 'bg-emerald-500',
    glowColor: 'rgba(16, 185, 129, 0.28)',
    animationClass: '',
  },
  rare: {
    label: 'Rare',
    points: 50,
    order: 3,
    textClass: 'text-sky-700 dark:text-sky-300',
    borderClass: 'border-sky-400/80 dark:border-sky-400/60',
    bgClass: 'bg-sky-50/90 dark:bg-sky-950/40',
    ringClass: 'ring-sky-400/30',
    gradientClass: 'from-sky-400 via-cyan-300 to-blue-500 dark:from-sky-700 dark:via-cyan-700 dark:to-blue-600',
    barClass: 'bg-sky-500',
    glowColor: 'rgba(56, 189, 248, 0.34)',
    animationClass: 'vibe-badge-shimmer-subtle',
  },
  epic: {
    label: 'Epic',
    points: 100,
    order: 4,
    textClass: 'text-violet-700 dark:text-violet-300',
    borderClass: 'border-violet-400/85 dark:border-violet-400/70',
    bgClass: 'bg-violet-50/90 dark:bg-violet-950/45',
    ringClass: 'ring-violet-500/35',
    gradientClass: 'from-violet-500 via-purple-400 to-fuchsia-500 dark:from-violet-600 dark:via-purple-700 dark:to-fuchsia-600',
    barClass: 'bg-gradient-to-r from-violet-500 to-fuchsia-500',
    glowColor: 'rgba(139, 92, 246, 0.42)',
    animationClass: 'vibe-badge-glow-epic',
  },
  legendary: {
    label: 'Legendary',
    points: 200,
    order: 5,
    textClass: 'text-amber-700 dark:text-amber-300',
    borderClass: 'border-amber-400 dark:border-amber-400/80',
    bgClass: 'bg-amber-50/90 dark:bg-amber-950/40',
    ringClass: 'ring-amber-400/45',
    gradientClass: 'from-amber-400 via-yellow-300 to-orange-500 dark:from-amber-500 dark:via-yellow-600 dark:to-orange-600',
    barClass: 'bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500',
    glowColor: 'rgba(245, 158, 11, 0.48)',
    animationClass: 'vibe-badge-glow-legendary',
  },
  mythic: {
    label: 'Mythic',
    points: 400,
    order: 6,
    textClass: 'text-rose-700 dark:text-rose-200',
    borderClass: 'border-rose-400 dark:border-pink-400/90',
    bgClass: 'bg-gradient-to-br from-rose-50/95 via-fuchsia-50/90 to-indigo-50/95 dark:from-rose-950/50 dark:via-fuchsia-950/50 dark:to-indigo-950/50',
    ringClass: 'ring-pink-400/50',
    gradientClass: 'from-rose-500 via-fuchsia-500 to-cyan-400 dark:from-rose-500 dark:via-purple-500 dark:to-cyan-400',
    barClass: 'bg-gradient-to-r from-rose-500 via-fuchsia-500 to-cyan-400',
    glowColor: 'rgba(236, 72, 153, 0.55)',
    animationClass: 'vibe-badge-glow-mythic',
  },
};

export const LEGACY_BADGE_ID_MAP: Record<string, string> = {
  first_post: 'post_1',
  creator_10: 'post_2',
  clip_maker: 'clip_1',
  circle_joiner: 'circle_join_1',
  circle_founder: 'circle_found_1',
  social_butterfly: 'followers_2',
  liked_100: 'likes_recv_3',
  veteran_90: 'tenure_90',
};
