import React from 'react';
import {
  BarChart3,
  BookOpen,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { resolveInfoDocFromPath } from '../../data/infoPagesContent';
import { VibeLogo } from '../brand/VibeLogo';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { VibeMark } from '../ui/VibeMark';
import { RouteIcon } from './NavIcons';

export function DesktopSidebar() {
  const { routes, activeRouteId, currentPath, currentSearch, navigate, navigateToPath } =
    useRouter();
  const normalizedPath = currentPath.replace(/\/+$/, '');
  const isSettingsPath = normalizedPath === '/settings';
  const isSafetyPath = normalizedPath === '/safety';
  const isCreatorPath = normalizedPath === '/creator';
  const isAdminPath = normalizedPath === '/admin';
  const isHashtagPath = normalizedPath === '/hashtag';
  const isMessagesPath = normalizedPath === '/messages';
  const isStudioPath = normalizedPath === '/clips/studio' || normalizedPath === '/studio';
  const isPremiumPath = normalizedPath === '/premium';
  const isInfoPath = resolveInfoDocFromPath(normalizedPath) !== null;
  const isUtilityPath =
    isSettingsPath ||
    isSafetyPath ||
    isCreatorPath ||
    isAdminPath ||
    isHashtagPath ||
    isMessagesPath ||
    isStudioPath ||
    isPremiumPath ||
    isInfoPath;
  const isMessagesActive =
    isMessagesPath ||
    (activeRouteId === 'activity' &&
      !isUtilityPath &&
      new URLSearchParams(currentSearch).get('tab') === 'messages');

  const { t } = useLanguage();
  const {
    profile,
    effectiveMyPremiumCustomization,
    staffRole,
    unreadNotificationsCount,
    unreadMessagesCount,
    setComposerModalOpen,
    logout,
  } = useWorkspace();

  return (
    <aside
      aria-label={t.nav.mainAriaLabel}
      className="hidden md:flex flex-col shrink-0 w-[76px] lg:w-[244px] sticky top-0 h-dvh border-r border-[var(--vs-border)] bg-[var(--vs-surface)] transition-colors"
    >
      {/* Editorial Brand Header */}
      <div className="px-3 lg:px-5 pt-6 pb-4 flex items-center justify-center lg:justify-start">
        <button
          type="button"
          onClick={() => navigate('home')}
          className="flex items-center gap-2.5 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] rounded-xl p-1"
          aria-label="Vibely Home"
        >
          <VibeMark
            size={28}
            className="lg:hidden shrink-0 transition-transform duration-150 group-hover:scale-105"
          />
          <VibeLogo variant="wordmark" className="hidden lg:inline-flex" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 px-2.5 lg:px-3.5 py-1 space-y-1 overflow-y-auto no-scrollbar">
        {routes.map((route) => {
          const isActivityRoute = route.id === 'activity';
          const isActive =
            activeRouteId === route.id &&
            !isUtilityPath &&
            !(isActivityRoute && isMessagesActive);
          const routeLabel = isActivityRoute
            ? t.nav.notifications
            : t.nav.routes[route.id].label;
          const badgeCount =
            isActivityRoute && unreadNotificationsCount > 0
              ? unreadNotificationsCount > 99
                ? '99+'
                : String(unreadNotificationsCount)
              : null;

          return (
            <React.Fragment key={route.id}>
              <button
                type="button"
                onClick={() => {
                  if (isActivityRoute) {
                    navigateToPath('/activity');
                  } else {
                    navigate(route.id);
                  }
                }}
                aria-current={isActive ? 'page' : undefined}
                title={badgeCount ? `${routeLabel} (${badgeCount})` : routeLabel}
                className={`w-full min-h-[44px] px-3 lg:px-3.5 py-2 rounded-xl flex items-center justify-center lg:justify-start gap-3.5 text-[14px] whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
                  isActive
                    ? 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] font-semibold'
                    : 'font-normal text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)]/75 hover:text-[var(--vs-ink)]'
                }`}
              >
                <span className="relative shrink-0">
                  <RouteIcon
                    routeId={route.id}
                    className={`w-[21px] h-[21px] shrink-0 ${
                      isActive ? 'text-[var(--vs-accent)]' : ''
                    }`}
                    strokeWidth={isActive ? 2.3 : 1.75}
                  />
                  {badgeCount && (
                    <span
                      aria-hidden="true"
                      className="lg:hidden absolute -top-1.5 -right-2 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center ring-2 ring-[var(--vs-surface)]"
                    >
                      {badgeCount}
                    </span>
                  )}
                </span>
                <span className="hidden lg:inline truncate">{routeLabel}</span>
                {badgeCount && (
                  <span
                    aria-label={badgeCount}
                    className="hidden lg:inline-flex ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[11px] font-bold font-mono-tabular items-center justify-center"
                  >
                    {badgeCount}
                  </span>
                )}
              </button>

              {/* Direct Messages entry right next to Activity/Notifications */}
              {route.id === 'clips' && (() => {
                const msgBadge =
                  unreadMessagesCount > 99
                    ? '99+'
                    : unreadMessagesCount > 0
                    ? String(unreadMessagesCount)
                    : null;
                return (
                  <button
                    type="button"
                    onClick={() => navigateToPath('/messages')}
                    aria-current={isMessagesActive ? 'page' : undefined}
                    title={msgBadge ? `${t.nav.messages} (${msgBadge})` : t.nav.messages}
                    className={`w-full min-h-[44px] px-3 lg:px-3.5 py-2 rounded-xl flex items-center justify-center lg:justify-start gap-3.5 text-[14px] whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
                      isMessagesActive
                        ? 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] font-semibold'
                        : 'font-normal text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)]/75 hover:text-[var(--vs-ink)]'
                    }`}
                  >
                    <span className="relative shrink-0">
                      <MessageCircle
                        className={`w-[21px] h-[21px] shrink-0 ${
                          isMessagesActive ? 'text-[var(--vs-accent)]' : ''
                        }`}
                        strokeWidth={isMessagesActive ? 2.3 : 1.75}
                      />
                      {msgBadge && (
                        <span
                          aria-hidden="true"
                          className="lg:hidden absolute -top-1.5 -right-2 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--vs-accent)] text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center ring-2 ring-[var(--vs-surface)]"
                        >
                          {msgBadge}
                        </span>
                      )}
                    </span>
                    <span className="hidden lg:inline truncate">{t.nav.messages}</span>
                    {msgBadge && (
                      <span
                        aria-label={msgBadge}
                        className="hidden lg:inline-flex ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--vs-accent)] text-white text-[11px] font-semibold font-mono-tabular items-center justify-center"
                      >
                        {msgBadge}
                      </span>
                    )}
                  </button>
                );
              })()}

            </React.Fragment>
          );
        })}

        <div className="pt-3 pb-2">
          <div className="hidden lg:block">
            <Button
              variant="primary"
              fullWidth
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setComposerModalOpen(true)}
            >
              {t.nav.quickVibe}
            </Button>
          </div>
          <div className="lg:hidden flex justify-center">
            <button
              type="button"
              onClick={() => setComposerModalOpen(true)}
              aria-label={t.nav.quickVibe}
              title={t.nav.quickVibe}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[var(--vs-accent)] hover:bg-[var(--vs-accent-hover)] text-[var(--vs-accent-fg)] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--vs-border)] space-y-1">
          <button
            type="button"
            onClick={() => navigateToPath('/creator')}
            aria-current={isCreatorPath ? 'page' : undefined}
            title={t.creator.navLabel}
            className={`w-full min-h-[42px] px-3 lg:px-3.5 py-2 rounded-xl flex items-center justify-center lg:justify-start gap-3 text-sm whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
              isCreatorPath
                ? 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] font-semibold'
                : 'font-normal text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)]/75 hover:text-[var(--vs-ink)]'
            }`}
          >
            <BarChart3
              className={`w-[19px] h-[19px] shrink-0 ${
                isCreatorPath ? 'text-[var(--vs-accent)]' : ''
              }`}
              strokeWidth={isCreatorPath ? 2.2 : 1.75}
            />
            <span className="hidden lg:inline truncate">{t.creator.navLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateToPath('/safety')}
            aria-current={isSafetyPath ? 'page' : undefined}
            title={t.safety.navLabel}
            className={`w-full min-h-[42px] px-3 lg:px-3.5 py-2 rounded-xl flex items-center justify-center lg:justify-start gap-3 text-sm whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
              isSafetyPath
                ? 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] font-semibold'
                : 'font-normal text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)]/75 hover:text-[var(--vs-ink)]'
            }`}
          >
            <ShieldCheck
              className={`w-[19px] h-[19px] shrink-0 ${
                isSafetyPath ? 'text-[var(--vs-accent)]' : ''
              }`}
              strokeWidth={isSafetyPath ? 2.2 : 1.75}
            />
            <span className="hidden lg:inline truncate">{t.safety.navLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateToPath('/info')}
            aria-current={isInfoPath ? 'page' : undefined}
            title={t.infoCenter.navLabel}
            className={`w-full min-h-[42px] px-3 lg:px-3.5 py-2 rounded-xl flex items-center justify-center lg:justify-start gap-3 text-sm whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
              isInfoPath
                ? 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] font-semibold'
                : 'font-normal text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)]/75 hover:text-[var(--vs-ink)]'
            }`}
          >
            <BookOpen
              className={`w-[19px] h-[19px] shrink-0 ${
                isInfoPath ? 'text-[var(--vs-accent)]' : ''
              }`}
              strokeWidth={isInfoPath ? 2.2 : 1.75}
            />
            <span className="hidden lg:inline truncate">{t.infoCenter.navLabel}</span>
          </button>

          {staffRole.canModerate && (
            <button
              type="button"
              onClick={() => navigateToPath('/admin')}
              aria-current={isAdminPath ? 'page' : undefined}
              title={t.adminPanel.navLabel}
              className={`w-full min-h-[42px] px-3 lg:px-3.5 py-2 rounded-xl flex items-center justify-center lg:justify-start gap-3 text-sm whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
                isAdminPath
                  ? 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] font-semibold'
                  : 'font-normal text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)]/75 hover:text-[var(--vs-ink)]'
              }`}
            >
              <Lock
                className={`w-[19px] h-[19px] shrink-0 ${
                  isAdminPath ? 'text-[var(--vs-accent)]' : ''
                }`}
                strokeWidth={isAdminPath ? 2.2 : 1.75}
              />
              <span className="hidden lg:inline truncate">{t.adminPanel.navLabel}</span>
            </button>
          )}
        </div>
      </nav>

      {/* Bottom Utility Dock */}
      <div className="p-2.5 lg:p-3.5 border-t border-[var(--vs-border)] space-y-2">
        <PWAInstallButton variant="sidebar" />

        <div className="flex flex-col lg:flex-row items-center gap-1">
          <button
            type="button"
            onClick={() => navigate('profile')}
            className="w-full lg:w-auto lg:flex-1 min-w-0 p-1.5 rounded-xl flex items-center justify-center lg:justify-start gap-2.5 hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer text-left"
          >
            <Avatar
              name={profile?.displayName ?? 'Vibely'}
              preset={profile?.avatarPreset}
              src={profile?.avatarUrl}
              premiumFrame={effectiveMyPremiumCustomization?.frameId}
              size="sm"
            />
            <div className="hidden lg:block min-w-0 flex-1">
              <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
                {profile?.displayName ?? t.profile.defaultCreatorName}
              </p>
              <p className="text-xs text-[var(--vs-ink-muted)] truncate">
                @{profile?.handle ?? 'vibely'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigateToPath('/settings')}
            aria-label={t.settings.pageTitle}
            title={t.settings.pageTitle}
            aria-current={isSettingsPath ? 'page' : undefined}
            className={`inline-flex min-h-[38px] min-w-[38px] rounded-xl items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isSettingsPath
                ? 'bg-[var(--vs-surface-subtle)] text-[var(--vs-accent)]'
                : 'text-[var(--vs-ink-muted)] hover:bg-[var(--vs-surface-subtle)] hover:text-[var(--vs-ink)]'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => void logout()}
            aria-label={t.nav.logout}
            title={t.nav.logout}
            className="hidden lg:inline-flex min-h-[38px] min-w-[38px] rounded-xl items-center justify-center text-[var(--vs-ink-muted)] hover:bg-[var(--vs-surface-subtle)] hover:text-[var(--vs-ink)] transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
