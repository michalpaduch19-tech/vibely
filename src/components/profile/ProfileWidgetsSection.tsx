import React from 'react';
import {
  Award,
  BarChart3,
  ExternalLink,
  Film,
  Gamepad2,
  Globe,
  Headphones,
  Heart,
  Link2,
  Music,
  Quote,
  Sparkles,
  Users,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { UserProfile, VibeItem } from '../../types/vibe';
import {
  canViewerSeeField,
  getCardStyleClass,
  PROFILE_ACHIEVEMENT_CATALOG,
  sanitizeExternalUrl,
  type ProfileWidgetConfig,
  type ProfileWidgetType,
  type UnlockedAchievement,
  type UserProfileExtended,
} from '../../types/profile2';

export const WIDGET_CATALOG: Array<{
  type: ProfileWidgetType;
  labelPl: string;
  labelEn: string;
}> = [
  { type: 'favorite_music', labelPl: 'Ulubiona muzyka', labelEn: 'Favorite music' },
  { type: 'currently_playing', labelPl: 'Teraz słucham (ręcznie)', labelEn: 'Currently playing (manual)' },
  { type: 'favorite_games', labelPl: 'Ulubione gry', labelEn: 'Favorite games' },
  { type: 'interests', labelPl: 'Zainteresowania', labelEn: 'Interests' },
  { type: 'daily_quote', labelPl: 'Cytat dnia', labelEn: 'Daily quote' },
  { type: 'featured_post', labelPl: 'Wyróżniony post', labelEn: 'Featured post' },
  { type: 'featured_clip', labelPl: 'Wyróżniona rolka', labelEn: 'Featured clip' },
  { type: 'social_links', labelPl: 'Linki społecznościowe', labelEn: 'Social links' },
  { type: 'vibecircle_communities', labelPl: 'Społeczności VibeCircle', labelEn: 'VibeCircle communities' },
  { type: 'achievements', labelPl: 'Osiągnięcia', labelEn: 'Achievements' },
  { type: 'creator_stats', labelPl: 'Statystyki twórcy', labelEn: 'Creator stats' },
];

interface ProfileWidgetsSectionProps {
  ext: UserProfileExtended;
  displayProfile: UserProfile;
  isOwnProfile: boolean;
  isFollowing: boolean;
  posts: VibeItem[];
  clips: VibeItem[];
  circlesCount: number;
  unlockedAchievements: UnlockedAchievement[];
  accentHex: string;
  onSelectPost: (post: VibeItem) => void;
  onSelectClip: (clip: VibeItem) => void;
  onOpenAchievements: () => void;
  onOpenCircles: () => void;
  onLinkClick: (target: string) => void;
}

export function ProfileWidgetsSection({
  ext,
  displayProfile,
  isOwnProfile,
  isFollowing,
  posts,
  clips,
  circlesCount,
  unlockedAchievements,
  accentHex,
  onSelectPost,
  onSelectClip,
  onOpenAchievements,
  onOpenCircles,
  onLinkClick,
}: ProfileWidgetsSectionProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const cardCls = getCardStyleClass(ext.cardStyle);

  const visibleWidgets: ProfileWidgetConfig[] = [...ext.widgets]
    .filter((w) => w.visible && canViewerSeeField(w.privacy, isOwnProfile, isFollowing))
    .sort((a, b) => a.order - b.order);

  if (visibleWidgets.length === 0) return null;

  const renderBody = (w: ProfileWidgetConfig) => {
    switch (w.type) {
      case 'favorite_music': {
        const val = w.content || ext.favoriteMusic;
        if (!val) return null;
        return (
          <div className="flex items-center gap-2.5 text-sm text-[var(--vs-text-primary)]">
            <Music className="w-4 h-4 shrink-0" style={{ color: accentHex }} />
            <span className="truncate">{val}</span>
          </div>
        );
      }
      case 'currently_playing': {
        if (!ext.currentlyPlayingOptIn || (!ext.currentlyPlaying && !w.content)) return null;
        return (
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 text-sm text-[var(--vs-text-primary)]">
              <Headphones className="w-4 h-4 shrink-0" style={{ color: accentHex }} />
              <span className="truncate">{w.content || ext.currentlyPlaying}</span>
            </div>
            <p className="text-[11px] text-[var(--vs-text-muted)]">
              {isPl ? 'Ustawione ręcznie przez użytkownika' : 'Manually set by user'}
            </p>
          </div>
        );
      }
      case 'favorite_games': {
        const items =
          ext.favoriteGames.length > 0
            ? ext.favoriteGames
            : (w.content || '')
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean);
        if (items.length === 0) return null;
        return (
          <div className="flex items-start gap-2 text-sm text-[var(--vs-text-primary)]">
            <Gamepad2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: accentHex }} />
            <p className="leading-relaxed">{items.join(' · ')}</p>
          </div>
        );
      }
      case 'interests': {
        const items =
          ext.interests.length > 0
            ? ext.interests
            : (w.content || '')
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean);
        if (items.length === 0) return null;
        return (
          <div className="flex items-start gap-2 text-sm text-[var(--vs-text-primary)]">
            <Heart className="w-4 h-4 shrink-0 mt-0.5" style={{ color: accentHex }} />
            <p className="leading-relaxed">{items.join(' · ')}</p>
          </div>
        );
      }
      case 'daily_quote': {
        const quote = w.content || ext.dailyQuote;
        if (!quote) return null;
        return (
          <div className="flex items-start gap-2.5">
            <Quote className="w-4 h-4 shrink-0 mt-0.5" style={{ color: accentHex }} />
            <p className="text-sm italic text-[var(--vs-text-secondary)] leading-relaxed">
              „{quote}”
            </p>
          </div>
        );
      }
      case 'featured_post': {
        const target =
          posts.find((p) => p.id === (w.linkedId || ext.featuredPostId)) || posts[0];
        if (!target) return null;
        return (
          <button
            type="button"
            onClick={() => onSelectPost(target)}
            className="w-full text-left flex items-center gap-3 hover:opacity-85 transition-opacity cursor-pointer"
          >
            {target.mediaPreviewUrl && (
              <img
                src={target.mediaPreviewUrl}
                alt={target.title || 'Post'}
                className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[var(--vs-border)]"
              />
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--vs-text-primary)] truncate">
                {target.title || (isPl ? 'Wyróżniony post' : 'Featured post')}
              </p>
              <p className="text-xs text-[var(--vs-text-muted)] line-clamp-2">{target.content}</p>
            </div>
          </button>
        );
      }
      case 'featured_clip': {
        const target =
          clips.find((c) => c.id === (w.linkedId || ext.featuredClipId)) || clips[0];
        if (!target) return null;
        const preview = target.posterUrl || target.mediaPreviewUrl;
        return (
          <button
            type="button"
            onClick={() => onSelectClip(target)}
            className="w-full text-left flex items-center gap-3 hover:opacity-85 transition-opacity cursor-pointer"
          >
            {preview ? (
              <img
                src={preview}
                alt={target.title || 'Clip'}
                className="w-11 h-16 rounded-lg object-cover shrink-0 border border-[var(--vs-border)]"
              />
            ) : (
              <div className="w-11 h-16 rounded-lg bg-[var(--vs-surface-subtle)] flex items-center justify-center shrink-0">
                <Film className="w-4 h-4 text-[var(--vs-text-muted)]" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--vs-text-primary)] truncate">
                {target.title || 'VibeClip'}
              </p>
              <p className="text-xs text-[var(--vs-text-muted)]">
                {target.viewsCount ?? 0} {isPl ? 'wyświetleń' : 'views'}
              </p>
            </div>
          </button>
        );
      }
      case 'social_links': {
        if (
          ext.socialLinks.length === 0 ||
          !canViewerSeeField(ext.privacy.socialLinks, isOwnProfile, isFollowing)
        ) {
          return null;
        }
        return (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {ext.socialLinks.map((l) => {
              const safe = sanitizeExternalUrl(l.url);
              if (!safe) return null;
              return (
                <a
                  key={l.id}
                  href={safe}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onLinkClick(safe)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline"
                  style={{ color: accentHex }}
                >
                  {l.platform === 'website' ? (
                    <Globe className="w-3.5 h-3.5" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5" />
                  )}
                  {l.label || l.platform}
                  <ExternalLink className="w-3 h-3 opacity-65" />
                </a>
              );
            })}
          </div>
        );
      }
      case 'vibecircle_communities': {
        if (!canViewerSeeField(ext.privacy.circles, isOwnProfile, isFollowing)) return null;
        return (
          <button
            type="button"
            onClick={onOpenCircles}
            className="w-full flex items-center justify-between text-sm text-[var(--vs-text-primary)] hover:opacity-80 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Users className="w-4 h-4" style={{ color: accentHex }} />
              {circlesCount} {isPl ? 'aktywnych grup VibeCircle' : 'active VibeCircle groups'}
            </span>
            <span className="text-xs text-[var(--vs-text-muted)]">
              {isPl ? 'Zobacz →' : 'View →'}
            </span>
          </button>
        );
      }
      case 'achievements': {
        if (unlockedAchievements.length === 0) return null;
        const labels = unlockedAchievements
          .slice(0, 4)
          .map((u) => {
            const meta = PROFILE_ACHIEVEMENT_CATALOG.find((m) => m.id === u.id);
            return meta ? (isPl ? meta.titlePl : meta.titleEn) : u.id;
          })
          .join(' · ');
        return (
          <button
            type="button"
            onClick={onOpenAchievements}
            className="w-full text-left flex items-start gap-2.5 hover:opacity-85 cursor-pointer"
          >
            <Award className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span className="text-sm text-[var(--vs-text-primary)] leading-snug">{labels}</span>
          </button>
        );
      }
      case 'creator_stats': {
        const allow =
          isOwnProfile ||
          (ext.creatorMode.showPublicStats &&
            canViewerSeeField(ext.privacy.creatorStats, isOwnProfile, isFollowing));
        if (!allow) return null;
        return (
          <div className="flex items-center gap-4 text-xs text-[var(--vs-text-secondary)]">
            <BarChart3 className="w-4 h-4 shrink-0" style={{ color: accentHex }} />
            <span>
              <strong className="text-[var(--vs-text-primary)]">
                {displayProfile.followersCount ?? 0}
              </strong>{' '}
              {isPl ? 'obs.' : 'followers'}
            </span>
            <span>
              <strong className="text-[var(--vs-text-primary)]">{posts.length}</strong>{' '}
              {isPl ? 'postów' : 'posts'}
            </span>
            <span>
              <strong className="text-[var(--vs-text-primary)]">{clips.length}</strong> VibeClips
            </span>
          </div>
        );
      }
      default:
        return null;
    }
  };

  const rendered = visibleWidgets
    .map((w) => ({ w, body: renderBody(w) }))
    .filter((x) => Boolean(x.body));

  if (rendered.length === 0) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {rendered.map(({ w, body }) => (
        <div
          key={w.id}
          className={`rounded-2xl transition-colors ${
            w.styleVariant === 'compact' ? 'p-3' : 'p-4'
          } ${cardCls}`}
          style={
            w.styleVariant === 'accent'
              ? { borderColor: `${accentHex}55`, backgroundColor: `${accentHex}0D` }
              : undefined
          }
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vs-text-muted)] mb-2 inline-flex items-center gap-1.5">
            {w.styleVariant === 'accent' && (
              <Sparkles className="w-3 h-3" style={{ color: accentHex }} />
            )}
            {w.title}
          </p>
          {body}
        </div>
      ))}
    </div>
  );
}
