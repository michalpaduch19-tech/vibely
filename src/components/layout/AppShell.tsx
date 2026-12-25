import React from 'react';
import { Bell, MessageCircle, RefreshCw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { resolveInfoDocFromPath } from '../../data/infoPagesContent';
import { Avatar } from '../ui/Avatar';
import { IconButton } from '../ui/Button';
import { DesktopSidebar } from './DesktopSidebar';
import { MobileBottomNav, MobileTopBar } from './MobileNav';
import { RightContextRail } from './RightContextRail';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { activeRoute, activeRouteId, currentPath, currentSearch, navigate, navigateToPath } =
    useRouter();
  const { t } = useLanguage();
  const {
    profile,
    activeChatConversationId,
    unreadNotificationsCount,
    unreadMessagesCount,
    refreshAll,
    isLoading,
  } = useWorkspace();

  const normalizedPath = currentPath.replace(/\/+$/, '');
  const isSettingsPath = normalizedPath === '/settings';
  const isSafetyPath = normalizedPath === '/safety';
  const isCreatorPath = normalizedPath === '/creator';
  const isAdminPath = normalizedPath === '/admin';
  const isStudioPath = normalizedPath === '/clips/studio' || normalizedPath === '/studio';
  const isMessagesPath = normalizedPath === '/messages';
  const infoDocId = resolveInfoDocFromPath(normalizedPath);
  const searchParams = new URLSearchParams(currentSearch);
  const isMessagesTab =
    activeRouteId === 'activity' &&
    (searchParams.get('tab') === 'messages' || Boolean(searchParams.get('chatWith')));
  const isMessagesRoute = isMessagesPath || isMessagesTab;

  const activeRouteText = isAdminPath
    ? { label: t.adminPanel.pageTitle, subtitle: t.adminPanel.pageSubtitle }
    : isStudioPath
    ? { label: t.studio.headerTitle, subtitle: t.studio.headerSubtitle }
    : isCreatorPath
    ? { label: t.creator.pageTitle, subtitle: t.creator.pageSubtitle }
    : isSettingsPath
    ? { label: t.settings.pageTitle, subtitle: t.settings.pageSubtitle }
    : isSafetyPath
    ? { label: t.safety.navLabel, subtitle: t.safety.pageSubtitle }
    : infoDocId
    ? { label: t.infoCenter.docTitles[infoDocId], subtitle: t.infoCenter.hubSubtitle }
    : isMessagesRoute
    ? { label: t.nav.messages, subtitle: t.messages.brandSubtitle }
    : activeRoute
    ? t.nav.routes[activeRoute.id]
    : null;

  const isWideWorkspace = isStudioPath || isCreatorPath || isAdminPath;
  const isClipsImmersive =
    activeRouteId === 'clips' &&
    !isStudioPath &&
    !isCreatorPath &&
    !isAdminPath &&
    !isSettingsPath &&
    !isSafetyPath &&
    !infoDocId;
  const isHomeFeed =
    activeRouteId === 'home' &&
    !isWideWorkspace &&
    !isSettingsPath &&
    !isSafetyPath &&
    !infoDocId;
  const isProfileImmersive =
    activeRouteId === 'profile' &&
    !isWideWorkspace &&
    !isSettingsPath &&
    !isSafetyPath &&
    !isMessagesPath &&
    !infoDocId;

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-[var(--vs-bg)] text-[var(--vs-ink)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[var(--vs-accent)] focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        {t.a11y.skipToContent}
      </a>

      <DesktopSidebar />

      <div className="flex-1 min-w-0 flex flex-col">
        <MobileTopBar />

        {/* Slim Desktop Workspace Top Bar */}
        <header className="hidden md:flex sticky top-0 z-20 h-14 px-6 lg:px-8 items-center justify-between gap-6 bg-[var(--vs-bg)]/88 backdrop-blur-md border-b border-[var(--vs-border)]">
          <div className="min-w-0 flex items-baseline gap-3">
            <h1 className="font-display text-lg font-bold text-[var(--vs-ink)] truncate">
              {activeRouteText ? activeRouteText.label : t.nav.notFoundHeading}
            </h1>
            {activeRouteText && (
              <p className="hidden lg:block text-xs text-[var(--vs-ink-muted)] truncate">
                {activeRouteText.subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <IconButton
              label={t.common.refresh}
              variant="ghost"
              size="sm"
              onClick={() => void refreshAll()}
              disabled={isLoading}
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </IconButton>

            <button
              type="button"
              aria-label={
                unreadMessagesCount > 0
                  ? `${t.nav.messages} (${unreadMessagesCount > 99 ? '99+' : unreadMessagesCount})`
                  : t.nav.messages
              }
              title={t.nav.messages}
              onClick={() => navigateToPath('/messages')}
              className={`relative min-h-[34px] min-w-[34px] rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
                isMessagesRoute
                  ? 'text-[var(--vs-accent)] bg-[var(--vs-accent-soft)]'
                  : 'text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)] hover:text-[var(--vs-ink)]'
              }`}
            >
              <MessageCircle className="w-[18px] h-[18px]" />
              {unreadMessagesCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--vs-accent)] text-white text-[9px] font-bold font-mono-tabular flex items-center justify-center ring-2 ring-[var(--vs-bg)]"
                >
                  {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              aria-label={
                unreadNotificationsCount > 0
                  ? `${t.nav.notifications} (${unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount})`
                  : t.nav.notifications
              }
              title={t.nav.notifications}
              onClick={() => navigateToPath('/activity')}
              className={`relative min-h-[34px] min-w-[34px] rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
                activeRouteId === 'activity' && !isMessagesRoute && !isWideWorkspace
                  ? 'text-[var(--vs-accent)] bg-[var(--vs-accent-soft)]'
                  : 'text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)] hover:text-[var(--vs-ink)]'
              }`}
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadNotificationsCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center ring-2 ring-[var(--vs-bg)] shadow-sm"
                >
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('profile')}
              aria-label={t.nav.routes.profile.label}
              title={profile?.displayName ?? t.nav.routes.profile.label}
              className="ml-1 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)]"
            >
              <Avatar
                name={profile?.displayName ?? 'Vibely'}
                src={profile?.avatarUrl}
                preset={profile?.avatarPreset}
                size="xs"
              />
            </button>
          </div>
        </header>

        <div className="flex-1 flex justify-center">
          <main
            id="main-content"
            tabIndex={-1}
            className={`flex-1 min-w-0 outline-none ${
              isClipsImmersive
                ? 'max-w-none p-0 md:px-4 lg:px-6 md:py-2 h-[calc(100dvh-60px-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-56px)] overflow-hidden'
                : isStudioPath
                ? 'max-w-none p-0 md:px-2 lg:px-3 md:py-2'
                : isMessagesPath
                ? 'max-w-6xl p-0 md:px-6 lg:px-8 md:py-5 h-dvh md:h-auto overflow-hidden md:overflow-visible'
                : isMessagesTab && activeChatConversationId
                ? 'max-w-4xl p-0 md:px-6 lg:px-8 md:py-6 h-dvh md:h-auto overflow-hidden md:overflow-visible'
                : isProfileImmersive
                ? 'max-w-4xl px-0 sm:px-6 lg:px-8 pt-0 sm:py-6 pb-[calc(88px+env(safe-area-inset-bottom,0px))] md:pb-10'
                : `${
                    isWideWorkspace
                      ? 'max-w-6xl'
                      : isHomeFeed
                      ? 'max-w-[660px]'
                      : 'max-w-4xl'
                  } px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-[calc(88px+env(safe-area-inset-bottom,0px))] md:pb-10`
            }`}
          >
            {children}
          </main>

          {!isWideWorkspace && !isClipsImmersive && !isMessagesRoute && <RightContextRail />}
        </div>
      </div>

      <MobileBottomNav />
    </div>
  );
}
