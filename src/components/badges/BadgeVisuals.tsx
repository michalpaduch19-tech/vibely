import {
  Aperture,
  Award,
  BadgeCheck,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Boxes,
  Bug,
  Building2,
  Cake,
  CalendarCheck2,
  CalendarHeart,
  CalendarPlus,
  Camera,
  CheckCircle2,
  CheckSquare,
  CircleDot,
  Clapperboard,
  CloudSun,
  Coffee,
  Compass,
  Crown,
  EyeOff,
  Feather,
  Film,
  Flame,
  Flower2,
  FolderHeart,
  FolderUp,
  Footprints,
  Gem,
  Gift,
  GitBranch,
  Globe2,
  Hash,
  Heart,
  HeartHandshake,
  Hourglass,
  Landmark,
  Layers,
  LayoutGrid,
  Leaf,
  Library,
  Link2,
  Lock,
  Map as MapIcon,
  Medal,
  MessageCircle,
  MessageSquarePlus,
  MessagesSquare,
  Mic,
  Moon,
  Music,
  Newspaper,
  Orbit,
  Paintbrush,
  Palette,
  Palmtree,
  PartyPopper,
  Pin,
  Rocket,
  Scale,
  Send,
  ShieldCheck,
  Snowflake,
  Sparkle,
  Sparkles,
  Spotlight,
  Sprout,
  Star,
  Sun,
  Sunrise,
  Swords,
  ThumbsUp,
  Trophy,
  UserCheck,
  UserPlus,
  UserSearch,
  Users,
  Vote,
  Wand2,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  BADGE_RARITY_META,
  type BadgeRarity,
} from '../../types/badges';

export const BADGE_ICON_MAP: Record<string, LucideIcon> = {
  Aperture,
  Award,
  BadgeCheck,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Boxes,
  Bug,
  Building2,
  Cake,
  CalendarCheck2,
  CalendarHeart,
  CalendarPlus,
  Camera,
  CheckCircle2,
  CheckSquare,
  CircleDot,
  Clapperboard,
  CloudSun,
  Coffee,
  Compass,
  Crown,
  EyeOff,
  Feather,
  Film,
  Flame,
  Flower2,
  FolderHeart,
  FolderUp,
  Footprints,
  Gem,
  Gift,
  GitBranch,
  Globe2,
  Hash,
  Heart,
  HeartHandshake,
  Hourglass,
  Landmark,
  Layers,
  LayoutGrid,
  Leaf,
  Library,
  Link2,
  Lock,
  Map: MapIcon,
  Medal,
  MessageCircle,
  MessageSquarePlus,
  MessagesSquare,
  Mic,
  Moon,
  Music,
  Newspaper,
  Orbit,
  Paintbrush,
  Palette,
  Palmtree,
  PartyPopper,
  Pin,
  Rocket,
  Scale,
  Send,
  ShieldCheck,
  Snowflake,
  Sparkle,
  Sparkles,
  Spotlight,
  Sprout,
  Star,
  Sun,
  Sunrise,
  Swords,
  ThumbsUp,
  Trophy,
  UserCheck,
  UserPlus,
  UserSearch,
  Users,
  Vote,
  Wand2,
  Wind,
  Zap,
};

export const BADGE_ICON_OPTIONS = Object.keys(BADGE_ICON_MAP).filter((k) => k !== 'Lock').sort();

export function BadgeGlyph({
  name,
  className = 'w-5 h-5',
  strokeWidth = 2,
}: {
  name: string;
  className?: string;
  strokeWidth?: number;
}) {
  const Icon = BADGE_ICON_MAP[name] || Award;
  return <Icon className={className} strokeWidth={strokeWidth} />;
}

export function BadgeMedallion({
  icon,
  rarity,
  unlocked,
  tier,
  size = 'md',
  className = '',
}: {
  icon: string;
  rarity: BadgeRarity;
  unlocked: boolean;
  tier?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const meta = BADGE_RARITY_META[rarity];
  const sizeStyles = {
    xs: 'w-7 h-7 rounded-lg border',
    sm: 'w-9 h-9 rounded-xl border',
    md: 'w-12 h-12 rounded-2xl border-2',
    lg: 'w-16 h-16 rounded-2xl border-2',
    xl: 'w-24 h-24 rounded-3xl border-2',
  }[size];
  const iconSizes = {
    xs: 'w-3.5 h-3.5',
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
    xl: 'w-12 h-12',
  }[size];

  const roman = tier && tier > 0 ? ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][tier - 1] || String(tier) : null;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none transition-transform duration-200 ${sizeStyles} ${
        unlocked
          ? `bg-gradient-to-br ${meta.gradientClass} ${meta.borderClass} ring-2 ${meta.ringClass} ${meta.animationClass} shadow-sm`
          : 'bg-slate-100 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700/80 text-slate-400 dark:text-slate-500'
      } ${className}`}
      style={
        unlocked && (rarity === 'epic' || rarity === 'legendary' || rarity === 'mythic')
          ? { boxShadow: `0 6px 20px -4px ${meta.glowColor}` }
          : undefined
      }
    >
      <BadgeGlyph
        name={unlocked ? icon : icon === 'Lock' ? 'Lock' : icon}
        className={`${iconSizes} ${
          unlocked
            ? rarity === 'common'
              ? 'text-slate-700 dark:text-slate-100'
              : 'text-white drop-shadow-sm'
            : 'opacity-45'
        }`}
        strokeWidth={unlocked ? 2.1 : 1.75}
      />
      {roman && size !== 'xs' && (
        <span
          className={`absolute -bottom-1 -right-1 px-1 min-w-[16px] h-[16px] rounded-md text-[9px] font-bold leading-none flex items-center justify-center border ${
            unlocked
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-slate-200 dark:border-slate-700 shadow-xs'
              : 'bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700'
          }`}
        >
          {roman}
        </span>
      )}
    </div>
  );
}
