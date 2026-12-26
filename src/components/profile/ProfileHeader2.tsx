import React, { useMemo } from 'react';
import {
  Award,
  BarChart3,
  ChevronRight,
  Crown,
  ExternalLink,
  Link2,
  Lock,
  MapPin,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Palette,
  Plus,
  QrCode,
  Settings,
  Share2,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { DropdownMenu } from '../ui/Dropdown';
import { useLanguage } from '../../context/LanguageContext';
import type { UserProfile } from '../../types/vibe';
import { VIBE_BADGES_BY_ID } from '../../data/vibeBadgesCatalog';
import {
  BADGE_RARITY_META,
  LEGACY_BADGE_ID_MAP,
  MAX_PINNED_BADGES,
} from '../../types/badges';
import { BadgeMedallion } from '../badges/BadgeVisuals';
import {
  canViewerSeeField,
  getFontStyleClass,
  getProfileThemeMeta,
  PROFILE_ACHIEVEMENT_CATALOG,
  sanitizeExternalUrl,
  type UnlockedAchievement,
  type UserProfileExtended,
} from '../../types/profile2';
import { isPremiumActive } from '../../utils/premium';

interface ProfileHeader2Props {
  displayProfile: UserProfile;
  ext: UserProfileExtended;
  isOwnProfile: boolean;
  isFollowing: boolean;
  isPendingFollow: boolean;
  isBlockedByMe: boolean;
  isPrivateLocked: boolean;
  postsCount: number;
  clipsCount: number;
  circlesCount: number;
  unlockedAchievements: UnlockedAchievement[];
  followRequestsCount: number;
  onFollowToggle: () => void;
  onMessageClick: () => void;
  onEditProfile: () => void;
  onOpenCustomizer: () => void;
  onOpenQr: () => void;
  onOpenAnalytics: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
  onOpenFollowRequests: () => void;
  onOpenConnections: (tab: 'followers' | 'following') => void;
  onShareProfile: () => void;
  onLinkClick: (target: string) => void;
  onMoreBlock?: () => void;
  onMoreReport?: () => void;
  onOpenCreatorHub?: () => void;
  onOpenAdminPanel?: () => void;
  onOpenPremium?: () => void;
  onLogout?: () => void;
  staffRole?: 'admin' | 'moderator' | null;
  onOpenMomentComposer?: () => void;
  onOpenCreate?: () => void;
  noteText?: string;
}

export function ProfileHeader2({
  displayProfile,
  ext,
  isOwnProfile,
  isFollowing,
  isPendingFollow,
  isBlockedByMe,
  isPrivateLocked,
  postsCount,
  clipsCount,
  circlesCount,
  unlockedAchievements,
  followRequestsCount,
  onFollowToggle,
  onMessageClick,
  onEditProfile,
  onOpenCustomizer,
  onOpenQr,
  onOpenAnalytics,
  onOpenAchievements,
  onOpenSettings,
  onOpenFollowRequests,
  onOpenConnections,
  onShareProfile,
  onLinkClick,
  onMoreBlock,
  onMoreReport,
  onOpenCreatorHub,
  onOpenAdminPanel,
  onOpenPremium,
  onLogout,
  staffRole,
  onOpenMomentComposer,
  onOpenCreate,
  noteText,
}: ProfileHeader2Props) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const theme = getProfileThemeMeta(ext.activeThemeId);
  const isPremium = isPremiumActive(displayProfile);
  const accentHex = isPremium && ext.customAccentHex ? ext.customAccentHex : theme.accentHex;
  const fontClass = getFontStyleClass(ext.fontStyle);

  const canSeeLocation = canViewerSeeField(ext.privacy.location, isOwnProfile, isFollowing);
  const canSeeWebsite = canViewerSeeField(ext.privacy.website, isOwnProfile, isFollowing);
  const canSeeFollowers = canViewerSeeField(ext.privacy.followers, isOwnProfile, isFollowing);
  const canSeeCircles =
    ext.showCircleCount && canViewerSeeField(ext.privacy.circles, isOwnProfile, isFollowing);

  const safeWebsite = sanitizeExternalUrl(ext.website);
  const websiteLabel = safeWebsite.replace(/^https?:\/\//i, '').replace(/\/$/, '');

  const totalPublications = postsCount + clipsCount;

  const badgeStripItems = useMemo(() => {
    const mapId = (rawId: string) => {
      const mapped = LEGACY_BADGE_ID_MAP[rawId] || rawId;
      const def = VIBE_BADGES_BY_ID.get(mapped) || VIBE_BADGES_BY_ID.get(rawId);
      if (def) {
        return {
          id: def.id,
          title: def.name,
          icon: def.icon,
          rarity: def.rarity,
          tier: def.tier,
        };
      }
      const legacy = PROFILE_ACHIEVEMENT_CATALOG.find((c) => c.id === rawId);
      if (legacy) {
        return {
          id: legacy.id,
          title: isPl ? legacy.titlePl : legacy.titleEn,
          icon: 'Award',
          rarity: 'rare' as const,
          tier: undefined,
        };
      }
      return null;
    };

    const pinned = ext.pinnedAchievementIds
      .slice(0, MAX_PINNED_BADGES)
      .map(mapId)
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    if (pinned.length > 0) return pinned;

    return unlockedAchievements
      .slice(0, MAX_PINNED_BADGES)
      .map((u) => mapId(u.id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [ext.pinnedAchievementIds, isPl, unlockedAchievements]);

  const ownerMenuItems = [
    {
      id: 'customize',
      label: isPl ? 'Personalizuj profil' : 'Customize profile',
      icon: <Palette className="w-4 h-4" />,
      onSelect: onOpenCustomizer,
    },
    {
      id: 'analytics',
      label: isPl ? 'Statystyki profilu' : 'Profile analytics',
      icon: <BarChart3 className="w-4 h-4" />,
      onSelect: onOpenAnalytics,
    },
    {
      id: 'qr',
      label: isPl ? 'Kod QR profilu' : 'Profile QR code',
      icon: <QrCode className="w-4 h-4" />,
      onSelect: onOpenQr,
    },
    ...(onOpenCreatorHub
      ? [
          {
            id: 'creator',
            label: isPl ? 'Panel twórcy' : 'Creator Hub',
            icon: <Sparkles className="w-4 h-4" />,
            onSelect: onOpenCreatorHub,
          },
        ]
      : []),
    ...(onOpenPremium
      ? [
          {
            id: 'premium',
            label: 'Vibely Premium',
            icon: <Crown className="w-4 h-4 text-amber-400" />,
            onSelect: onOpenPremium,
          },
        ]
      : []),
    ...(staffRole && onOpenAdminPanel
      ? [
          {
            id: 'admin',
            label: isPl ? 'Panel administracyjny' : 'Admin panel',
            icon: <Award className="w-4 h-4" />,
            onSelect: onOpenAdminPanel,
          },
        ]
      : []),
    {
      id: 'settings',
      label: isPl ? 'Ustawienia' : 'Settings',
      icon: <Settings className="w-4 h-4" />,
      onSelect: onOpenSettings,
    },
    ...(onLogout
      ? [
          {
            id: 'logout',
            label: isPl ? 'Wyloguj się' : 'Log out',
            tone: 'danger' as const,
            dividerBefore: true,
            onSelect: onLogout,
          },
        ]
      : []),
  ];

  const visitorMenuItems = [
    {
      id: 'qr',
      label: isPl ? 'Kod QR profilu' : 'Profile QR',
      icon: <QrCode className="w-4 h-4" />,
      onSelect: onOpenQr,
    },
    {
      id: 'share',
      label: isPl ? 'Udostępnij profil' : 'Share profile',
      icon: <Share2 className="w-4 h-4" />,
      onSelect: onShareProfile,
    },
    ...(onMoreReport
      ? [
          {
            id: 'report',
            label: isPl ? 'Zgłoś profil' : 'Report profile',
            onSelect: onMoreReport,
          },
        ]
      : []),
    ...(onMoreBlock
      ? [
          {
            id: 'block',
            label: isBlockedByMe
              ? isPl
                ? 'Odblokuj użytkownika'
                : 'Unblock user'
              : isPl
                ? 'Zablokuj użytkownika'
                : 'Block user',
            tone: !isBlockedByMe ? ('danger' as const) : ('default' as const),
            onSelect: onMoreBlock,
          },
        ]
      : []),
  ];

  const effectiveNote = (noteText || ext.dailyQuote || '').trim();

  return (
    <section
      className={`w-full bg-[var(--vs-bg)] sm:bg-[var(--vs-surface)]/80 sm:border sm:border-[var(--vs-border)] sm:rounded-3xl overflow-hidden ${fontClass}`}
    >
      {/* Top Handle Bar (desktop only; mobile uses sticky top bar in ProfilePage so username shows once) */}
      <div className="hidden md:flex items-center justify-between px-3 sm:px-6 pt-3 pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {isOwnProfile && onOpenCreate ? (
            <button
              type="button"
              onClick={onOpenCreate}
              aria-label={isPl ? 'Dodaj treść' : 'Create'}
              className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--vs-text-primary)] hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-6 h-6" strokeWidth={1.8} />
            </button>
          ) : (
            <div className="w-9 h-9 shrink-0" />
          )}
        </div>

        <div className="flex items-center gap-1.5 min-w-0 max-w-[65%]">
          <span className="text-[19px] sm:text-xl font-bold tracking-tight text-[var(--vs-text-primary)] truncate">
            {displayProfile.handle}
          </span>
          {isPremium && (
            <Crown className="w-4 h-4 text-amber-400 shrink-0" aria-label="Vibely Premium" />
          )}
          {displayProfile.isPrivate && (
            <Lock
              className="w-3.5 h-3.5 text-[var(--vs-text-muted)] shrink-0"
              aria-label={isPl ? 'Konto prywatne' : 'Private account'}
            />
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isOwnProfile ? (
            <DropdownMenu
              trigger={({ toggle, triggerRef, menuId, isOpen }) => (
                <button
                  ref={triggerRef}
                  type="button"
                  onClick={toggle}
                  aria-haspopup="menu"
                  aria-expanded={isOpen}
                  aria-controls={menuId}
                  aria-label={isPl ? 'Menu profilu' : 'Profile menu'}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--vs-text-primary)] hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer"
                >
                  <Menu className="w-6 h-6" strokeWidth={1.8} />
                </button>
              )}
              items={ownerMenuItems}
            />
          ) : (
            <DropdownMenu
              trigger={({ toggle, triggerRef, menuId, isOpen }) => (
                <button
                  ref={triggerRef}
                  type="button"
                  onClick={toggle}
                  aria-haspopup="menu"
                  aria-expanded={isOpen}
                  aria-controls={menuId}
                  aria-label={isPl ? 'Więcej opcji' : 'More options'}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--vs-text-primary)] hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer"
                >
                  <MoreHorizontal className="w-5 h-5" />
                </button>
              )}
              items={visitorMenuItems}
            />
          )}
        </div>
      </div>

      {/* Main Profile Identity Row: Circular Avatar Left + Name & 3-Column Stats Right */}
      <div className="px-4 sm:px-6 pt-3 pb-4 space-y-3">
        <div className="flex items-center gap-5 sm:gap-7">
          {/* Avatar with optional note bubble above & + button */}
          <div className="relative shrink-0">
            {effectiveNote && (
              <div className="absolute -top-5 left-1/2 -translate-x-1/2 z-20 max-w-[92px] rounded-2xl bg-[#262a34] dark:bg-[#232732] text-white text-[10px] leading-tight text-center px-2 py-1 shadow-md border border-white/10 line-clamp-2 pointer-events-none">
                {effectiveNote}
              </div>
            )}
            <div
              className="rounded-full p-[2px]"
              style={{
                background: isPremium
                  ? `linear-gradient(135deg, ${accentHex}, ${theme.secondaryHex})`
                  : 'transparent',
              }}
            >
              <div className="rounded-full overflow-hidden bg-[var(--vs-bg)] p-[1px]">
                <Avatar
                  name={displayProfile.displayName}
                  preset={displayProfile.avatarPreset}
                  src={displayProfile.avatarUrl}
                  size="xl"
                  className="!w-[82px] !h-[82px] sm:!w-24 sm:!h-24 !rounded-full"
                />
              </div>
            </div>
            {isOwnProfile && onOpenMomentComposer && (
              <button
                type="button"
                onClick={onOpenMomentComposer}
                aria-label={isPl ? 'Dodaj VibeMoment' : 'Add VibeMoment'}
                className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-white text-black border-2 border-[var(--vs-bg)] flex items-center justify-center shadow-sm hover:scale-105 transition-transform cursor-pointer"
              >
                <Plus className="w-4 h-4" strokeWidth={2.5} />
              </button>
            )}
          </div>

          {/* Right side: Name + inline 3-column stats */}
          <div className="flex-1 min-w-0 space-y-2.5">
            <h1 className="text-[15px] sm:text-base font-bold text-[var(--vs-text-primary)] truncate">
              {displayProfile.displayName}
            </h1>
            <div className="grid grid-cols-3 gap-2">
              <div className="text-left">
                <div className="text-[17px] sm:text-lg font-bold text-[var(--vs-text-primary)] tabular-nums leading-tight">
                  {totalPublications}
                </div>
                <div className="text-[12px] sm:text-[13px] text-[var(--vs-text-secondary)] leading-tight mt-0.5 truncate">
                  {isPl ? 'posty' : 'posts'}
                </div>
              </div>

              <button
                type="button"
                disabled={!canSeeFollowers}
                onClick={() => canSeeFollowers && onOpenConnections('followers')}
                className="text-left cursor-pointer disabled:cursor-default"
              >
                <div className="text-[17px] sm:text-lg font-bold text-[var(--vs-text-primary)] tabular-nums leading-tight">
                  {displayProfile.followersCount ?? 0}
                </div>
                <div className="text-[12px] sm:text-[13px] text-[var(--vs-text-secondary)] leading-tight mt-0.5 truncate">
                  {isPl ? 'obserwatorzy' : 'followers'}
                </div>
              </button>

              <button
                type="button"
                disabled={!canSeeFollowers}
                onClick={() => canSeeFollowers && onOpenConnections('following')}
                className="text-left cursor-pointer disabled:cursor-default"
              >
                <div className="text-[17px] sm:text-lg font-bold text-[var(--vs-text-primary)] tabular-nums leading-tight">
                  {displayProfile.followingCount ?? 0}
                </div>
                <div className="text-[12px] sm:text-[13px] text-[var(--vs-text-secondary)] leading-tight mt-0.5 truncate">
                  {isPl ? 'obserwowanie' : 'following'}
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Bio & Quiet Metadata */}
        <div className="space-y-1.5">
          {ext.creatorMode.enabled && ext.creatorMode.category && (
            <p className="text-[13px] font-medium text-[var(--vs-text-muted)]">
              {ext.creatorMode.category}
            </p>
          )}
          {displayProfile.bio && (
            <p className="text-[14px] leading-snug text-[var(--vs-text-primary)] whitespace-pre-line max-w-xl">
              {displayProfile.bio}
            </p>
          )}
          {(canSeeWebsite && safeWebsite) || (canSeeLocation && displayProfile.location) || (canSeeCircles && circlesCount > 0) ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--vs-text-muted)]">
              {canSeeWebsite && safeWebsite && (
                <a
                  href={safeWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onLinkClick(safeWebsite)}
                  className="inline-flex items-center gap-1 font-medium hover:underline"
                  style={{ color: accentHex }}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  {websiteLabel}
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
              )}
              {canSeeLocation && displayProfile.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {displayProfile.location}
                </span>
              )}
              {canSeeCircles && circlesCount > 0 && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Users className="w-3.5 h-3.5" />
                  {circlesCount} VibeCircle
                </span>
              )}
            </div>
          ) : null}
        </div>

        {/* Pasek Odznak (VibeBadges Strip) */}
        <button
          type="button"
          onClick={onOpenAchievements}
          className="w-full flex items-center justify-between gap-3 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/90 hover:border-violet-400/60 px-3 py-2.5 transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {badgeStripItems.length > 0 ? (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {badgeStripItems.slice(0, MAX_PINNED_BADGES).map((b) => (
                  <div
                    key={b.id}
                    title={`${b.title} (${BADGE_RARITY_META[b.rarity].label})`}
                    className="shrink-0"
                  >
                    <BadgeMedallion
                      icon={b.icon}
                      rarity={b.rarity}
                      unlocked
                      tier={b.tier}
                      size="sm"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="w-8 h-8 rounded-xl bg-violet-500/15 text-violet-500 flex items-center justify-center shrink-0">
                <Award className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-[12px] font-semibold text-[var(--vs-text-primary)] truncate">
                {badgeStripItems.length > 0
                  ? isPl
                    ? 'Pasek odznak'
                    : 'Badges bar'
                  : isPl
                    ? 'Odznaki VibeBadges'
                    : 'VibeBadges'}
              </div>
              <div className="text-[11px] text-[var(--vs-text-muted)] tabular-nums truncate">
                {unlockedAchievements.length > 0
                  ? isPl
                    ? `${unlockedAchievements.length} zdobytych · Zobacz kolekcje`
                    : `${unlockedAchievements.length} unlocked · View collections`
                  : isPl
                    ? 'Odkrywaj osiągnięcia i przypnij do 6 odznak'
                    : 'Unlock achievements and pin up to 6'}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--vs-text-muted)] shrink-0" />
        </button>

        {/* Dashboard Banner Card (Owner Only — matches reference "Twój pulpit") */}
        {isOwnProfile && (
          <button
            type="button"
            onClick={onOpenAnalytics}
            className="w-full rounded-xl bg-[#242833] dark:bg-[#242833] hover:bg-[#2c313f] px-4 py-3 text-left transition-colors cursor-pointer flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-white">
                {isPl ? 'Twój pulpit' : 'Your dashboard'}
              </div>
              <div className="text-[12px] text-slate-300 mt-0.5 tabular-nums truncate">
                {isPl
                  ? 'Statystyki profilu z ostatnich 30 dni'
                  : 'Profile analytics from the last 30 days'}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        )}

        {/* Side-by-side Action Buttons */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          {isOwnProfile ? (
            <>
              <button
                type="button"
                onClick={onEditProfile}
                className="min-h-[38px] px-3 rounded-xl bg-[#242833] dark:bg-[#242833] hover:bg-[#2e3342] text-white text-[13px] font-semibold transition-colors cursor-pointer truncate"
              >
                {isPl ? 'Edytuj profil' : 'Edit profile'}
              </button>
              <button
                type="button"
                onClick={onShareProfile}
                className="min-h-[38px] px-3 rounded-xl bg-[#242833] dark:bg-[#242833] hover:bg-[#2e3342] text-white text-[13px] font-semibold transition-colors cursor-pointer truncate"
              >
                {isPl ? 'Udostępnij profil' : 'Share profile'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onFollowToggle}
                className={`min-h-[38px] px-3 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 truncate ${
                  isFollowing || isPendingFollow
                    ? 'bg-[#242833] hover:bg-[#2e3342] text-white'
                    : 'text-white'
                }`}
                style={
                  !isFollowing && !isPendingFollow ? { backgroundColor: accentHex } : undefined
                }
              >
                {isFollowing ? (
                  <>
                    <UserCheck className="w-4 h-4 shrink-0" />
                    {isPl ? 'Obserwujesz' : 'Following'}
                  </>
                ) : isPendingFollow ? (
                  isPl ? 'Wysłano prośbę' : 'Requested'
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 shrink-0" />
                    {isPl ? 'Obserwuj' : 'Follow'}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onMessageClick}
                className="min-h-[38px] px-3 rounded-xl bg-[#242833] dark:bg-[#242833] hover:bg-[#2e3342] text-white text-[13px] font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 truncate"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                {isPl ? 'Wiadomość' : 'Message'}
              </button>
            </>
          )}
        </div>

        {isOwnProfile && followRequestsCount > 0 && (
          <button
            type="button"
            onClick={onOpenFollowRequests}
            className="w-full min-h-[36px] rounded-xl border border-violet-500/40 bg-violet-500/10 text-violet-600 dark:text-violet-300 text-xs font-semibold cursor-pointer"
          >
            {isPl
              ? `Prośby o obserwację (${followRequestsCount})`
              : `Follow requests (${followRequestsCount})`}
          </button>
        )}

        {/* Private Account Lock Banner */}
        {isPrivateLocked && (
          <div className="mt-2 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-[var(--vs-text-muted)]" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[var(--vs-text-primary)]">
                {isPl ? 'To konto jest prywatne' : 'This account is private'}
              </p>
              <p className="text-xs text-[var(--vs-text-muted)]">
                {isPl
                  ? 'Obserwuj ten profil, aby zobaczyć posty, rolki i szczegóły.'
                  : 'Follow this account to see posts, clips, and details.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
