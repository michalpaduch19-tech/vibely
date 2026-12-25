import React from 'react';
import {
  CheckCircle2,
  EyeOff,
  Globe,
  Lock,
  Pin,
  Users,
} from 'lucide-react';
import {
  CIRCLE_ACCENT_STYLES,
  getCircleCategoryLabel,
  getCirclePrivacyLabel,
  type CircleMemberRecord,
  type CircleRecord,
} from '../../types/circles';

import vcHeroBanner from '../../assets/images/vc_aurora_hero_1798101050351.jpg';
import vcDiscoverCover from '../../assets/images/vc_aurora_discover_1798101050105.jpg';
import vcDefaultCommunityCover from '../../assets/images/vc_aurora_community_1798101050652.jpg';

export const VC_HERO_BANNER = vcHeroBanner;
export const VC_DISCOVER_COVER = vcDiscoverCover;
export const VC_DEFAULT_COMMUNITY_COVER = vcDefaultCommunityCover;

export function AuroraUserAvatar({
  src,
  name,
  size = 'md',
  className = '',
}: {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const dims =
    size === 'xs'
      ? 'h-6 w-6 text-[10px]'
      : size === 'sm'
        ? 'h-8 w-8 text-[11px]'
        : size === 'lg'
          ? 'h-12 w-12 text-base'
          : 'h-9 w-9 text-xs';
  const initial = (name.trim()[0] || 'U').toUpperCase();
  return (
    <div
      className={`${dims} shrink-0 overflow-hidden rounded-full border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] font-semibold text-[var(--vc-text)] flex items-center justify-center ${className}`}
    >
      {src ? (
        <img src={src} alt={name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
      ) : (
        initial
      )}
    </div>
  );
}

export function AuroraRoleLabel({
  role,
  isPl,
  customName,
}: {
  role: CircleMemberRecord['role'];
  isPl: boolean;
  customName?: string;
}) {
  const labels: Record<CircleMemberRecord['role'], { pl: string; en: string; tone: string }> = {
    owner: { pl: 'Właściciel', en: 'Owner', tone: 'text-[#8B5CF6] dark:text-[#A78BFA]' },
    admin: { pl: 'Administrator', en: 'Admin', tone: 'text-[#4C74F5] dark:text-[#648BFF]' },
    moderator: { pl: 'Moderator', en: 'Moderator', tone: 'text-[#059669] dark:text-[#34D399]' },
    member: { pl: 'Członek', en: 'Member', tone: 'text-[var(--vc-text-secondary)]' },
    guest: { pl: 'Gość', en: 'Guest', tone: 'text-[var(--vc-text-secondary)]' },
  };
  const info = labels[role] || labels.member;
  return (
    <span className={`font-medium ${info.tone}`}>
      {isPl ? info.pl : info.en}
      {customName ? ` · ${customName}` : ''}
    </span>
  );
}

export function AuroraStatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="vc-card px-4 py-4 flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2 text-[var(--vc-text-secondary)]">
        <span className="text-[12px] font-medium truncate">{label}</span>
        {icon && <span className="shrink-0 text-[var(--vs-accent-ink)]">{icon}</span>}
      </div>
      <p className="text-2xl font-bold tracking-tight tabular-nums text-[var(--vc-text)] leading-none">
        {value}
      </p>
      {hint && <p className="text-[12px] text-[var(--vc-text-secondary)] truncate">{hint}</p>}
    </div>
  );
}

export function AuroraSectionHeader({
  title,
  count,
  subtitle,
  action,
}: {
  title: string;
  count?: number;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-[18px] sm:text-[20px] font-semibold tracking-tight text-[var(--vc-text)]">
            {title}
          </h2>
          {typeof count === 'number' && (
            <span className="text-[13px] font-mono tabular-nums text-[var(--vc-text-secondary)]">
              {count}
            </span>
          )}
        </div>
        {subtitle && (
          <p className="mt-0.5 text-[13px] text-[var(--vc-text-secondary)]">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function AuroraCommunityCard({
  circle,
  membership,
  isPl,
  view = 'grid',
  onOpen,
  onQuickJoin,
  joining,
}: {
  circle: CircleRecord;
  membership?: CircleMemberRecord;
  isPl: boolean;
  view?: 'grid' | 'list';
  onOpen: () => void;
  onQuickJoin?: () => void;
  joining?: boolean;
}) {
  const accent = CIRCLE_ACCENT_STYLES[circle.accentColor] || CIRCLE_ACCENT_STYLES.violet;
  const PrivacyIcon =
    circle.privacy === 'public' ? Globe : circle.privacy === 'private' ? Lock : EyeOff;

  if (view === 'list') {
    return (
      <div className="vc-card vc-card-interactive p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-4">
        <button
          type="button"
          onClick={onOpen}
          className="flex min-w-0 flex-1 items-center gap-3.5 text-left cursor-pointer"
        >
          <div
            className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br ${accent.gradient}`}
          >
            <img
              src={circle.bannerUrl || VC_DEFAULT_COMMUNITY_COVER}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-85"
            />
          </div>
          <div className="flex h-11 w-11 shrink-0 -ml-8 relative z-10 items-center justify-center overflow-hidden rounded-xl border-2 border-[var(--vc-card)] bg-[var(--vc-surface-secondary)] text-sm font-bold text-[var(--vc-text)]">
            {circle.avatarUrl ? (
              <img src={circle.avatarUrl} alt={circle.name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
            ) : (
              (circle.name[0] || 'V').toUpperCase()
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-[15px] font-semibold text-[var(--vc-text)]">
                {circle.name}
              </h3>
              {circle.verified && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--vc-violet)]" />
              )}
              {membership?.pinned && (
                <Pin className="h-3.5 w-3.5 shrink-0 text-[var(--vc-warning)]" />
              )}
            </div>
            <p className="mt-0.5 truncate text-[12px] text-[var(--vc-text-secondary)] tabular-nums">
              {getCircleCategoryLabel(circle.category, isPl)} · {getCirclePrivacyLabel(circle.privacy, isPl)} · {circle.membersCount} {isPl ? 'czł.' : 'members'} · {circle.postsCount} {isPl ? 'postów' : 'posts'}
            </p>
            {circle.description && (
              <p className="mt-1 line-clamp-1 text-[13px] text-[var(--vc-text-secondary)]">
                {circle.description}
              </p>
            )}
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0 sm:pl-2">
          {!membership && onQuickJoin ? (
            <button
              type="button"
              disabled={joining}
              onClick={onQuickJoin}
              className="h-9 px-4 rounded-xl text-[12px] font-semibold bg-[var(--vc-violet)] hover:bg-[var(--vs-accent-hover)] text-white transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {joining
                ? isPl ? 'Dołączanie...' : 'Joining...'
                : circle.privacy === 'public'
                  ? isPl ? 'Dołącz' : 'Join'
                  : isPl ? 'Poproś' : 'Request'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpen}
              className="h-9 px-4 rounded-xl text-[12px] font-medium border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] hover:bg-[var(--vs-surface-hover)] text-[var(--vc-text)] transition cursor-pointer whitespace-nowrap"
            >
              {isPl ? 'Otwórz' : 'Open'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="vc-card vc-card-interactive group flex flex-col overflow-hidden h-full">
      <button type="button" onClick={onOpen} className="flex flex-col flex-1 text-left cursor-pointer">
        <div className={`relative h-28 w-full overflow-hidden bg-gradient-to-br ${accent.gradient}`}>
          <img
            src={circle.bannerUrl || VC_DEFAULT_COMMUNITY_COVER}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-85 transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D14]/80 via-[#0B0D14]/25 to-transparent" />
          <div className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-lg bg-[#0B0D14]/60 px-2 py-1 text-[11px] font-medium text-white/90 backdrop-blur-sm">
            <PrivacyIcon className="h-3 w-3" />
            <span>{getCirclePrivacyLabel(circle.privacy, isPl)}</span>
          </div>
          {membership?.pinned && (
            <div className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-lg bg-[#0B0D14]/60 px-2 py-1 text-[11px] font-medium text-[#FBBF24] backdrop-blur-sm">
              <Pin className="h-3 w-3" />
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-2 p-4 pt-3">
          <div className="flex items-end gap-3 -mt-9 relative">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border-[3px] border-[var(--vc-card)] bg-[var(--vc-surface-secondary)] flex items-center justify-center text-base font-bold text-[var(--vc-text)] shadow-sm">
              {circle.avatarUrl ? (
                <img src={circle.avatarUrl} alt={circle.name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
              ) : (
                (circle.name[0] || 'V').toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1 pb-0.5">
              <h3 className="flex items-center gap-1.5 text-[15px] font-semibold text-[var(--vc-text)] truncate">
                <span className="truncate">{circle.name}</span>
                {circle.verified && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--vc-violet)]" />
                )}
              </h3>
            </div>
          </div>

          <p className="text-[12px] text-[var(--vc-text-secondary)] truncate">
            {getCircleCategoryLabel(circle.category, isPl)}
            {circle.username ? ` · @${circle.username}` : ''}
          </p>

          {circle.description && (
            <p className="line-clamp-2 text-[13px] leading-relaxed text-[var(--vs-ink-secondary)]">
              {circle.description}
            </p>
          )}
        </div>
      </button>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--vc-border)] px-4 py-3">
        <span className="inline-flex items-center gap-1.5 text-[12px] tabular-nums text-[var(--vc-text-secondary)]">
          <Users className="h-3.5 w-3.5" />
          {circle.membersCount} · {circle.postsCount} {isPl ? 'postów' : 'posts'}
        </span>
        {!membership && onQuickJoin ? (
          <button
            type="button"
            disabled={joining}
            onClick={onQuickJoin}
            className="h-8 px-3 rounded-lg text-[12px] font-semibold bg-[var(--vc-violet)] hover:bg-[var(--vs-accent-hover)] text-white transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {joining
              ? '...'
              : circle.privacy === 'public'
                ? isPl ? 'Dołącz' : 'Join'
                : isPl ? 'Poproś' : 'Request'}
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            className="text-[12px] font-medium text-[var(--vs-accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
          >
            {isPl ? 'Otwórz' : 'Open'}
          </button>
        )}
      </div>
    </div>
  );
}
