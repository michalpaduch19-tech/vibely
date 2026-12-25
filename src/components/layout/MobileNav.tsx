import React from 'react';
import {
  Bell,
  Compass,
  Film,
  Home,
  MessageCircle,
  Plus,
  Search,
  Settings,
  User,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { resolveInfoDocFromPath } from '../../data/infoPagesContent';
import { isAccountVerified } from '../../services/firebase/authService';
import { VibeLogo } from '../brand/VibeLogo';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { Avatar } from '../ui/Avatar';

export function MobileTopBar() {
  const { activeRoute, activeRouteId, currentPath, currentSearch, navigate, navigateToPath } =
    useRouter();
  const normalizedPath = currentPath.replace(/\/+$/, '');
  const isSettingsPath = normalizedPath === '/settings';
  const isSafetyPath = normalizedPath === '/safety';
  const isCreatorPath = normalizedPath === '/creator';
  const isAdminPath = normalizedPath === '/admin';
  const isHashtagPath = normalizedPath === '/hashtag';
  const isStudioPath = normalizedPath === '/clips/studio' || normalizedPath === '/studio';
  const isMessagesPath = normalizedPath === '/messages';
  const infoDocId = resolveInfoDocFromPath(normalizedPath);
  const searchParams = new URLSearchParams(currentSearch);
  const isMessagesTab =
    activeRouteId === 'activity' &&
    (searchParams.get('tab') === 'messages' || Boolean(searchParams.get('chatWith')));
  const isMessagesRoute = isMessagesPath || isMessagesTab;
  const isHome =
    activeRouteId === 'home' &&
    !isSettingsPath &&
    !isSafetyPath &&
    !isCreatorPath &&
    !isAdminPath &&
    !isHashtagPath &&
    !isMessagesPath &&
    !isStudioPath &&
    !infoDocId;

  const { t } = useLanguage();
  const {
    firebaseUser,
    profile,
    activeChatConversationId,
    unreadNotificationsCount,
    unreadMessagesCount,
  } = useWorkspace();

  const headerLabel = isAdminPath
    ? t.adminPanel.navLabel
    : isCreatorPath
    ? t.creator.navLabel
    : isHashtagPath
    ? t.hashtag.title
    : isStudioPath
    ? t.studio.headerTitle
    : isSettingsPath
    ? t.settings.pageTitle
    : isSafetyPath
    ? t.safety.navLabel
    : infoDocId
    ? t.infoCenter.docTitles[infoDocId]
    : isMessagesTab
    ? t.nav.messages
    : activeRouteId === 'activity'
    ? t.nav.notifications
    : activeRoute
    ? t.nav.routes[activeRoute.id].label
    : 'Vibely';

  const isClipsImmersive =
    activeRouteId === 'clips' &&
    !isSettingsPath &&
    !isSafetyPath &&
    !isCreatorPath &&
    !isAdminPath &&
    !isHashtagPath &&
    !isMessagesPath &&
    !isStudioPath &&
    !infoDocId;

  const isProfileImmersive =
    activeRouteId === 'profile' &&
    !isSettingsPath &&
    !isSafetyPath &&
    !isCreatorPath &&
    !isAdminPath &&
    !isHashtagPath &&
    !isMessagesPath &&
    !isStudioPath &&
    !infoDocId;

  const unreadBadge =
    unreadNotificationsCount > 99
      ? '99+'
      : unreadNotificationsCount > 0
      ? String(unreadNotificationsCount)
      : null;

  const unreadMsgBadge =
    unreadMessagesCount > 99
      ? '99+'
      : unreadMessagesCount > 0
      ? String(unreadMessagesCount)
      : null;

  if (
    isClipsImmersive ||
    isProfileImmersive ||
    ((isMessagesPath || (isMessagesTab && Boolean(activeChatConversationId))) &&
      isAccountVerified(firebaseUser))
  ) {
    return null;
  }

  return (
    <header className="md:hidden sticky top-0 z-30 pt-safe min-h-[calc(52px+env(safe-area-inset-top,0px))] px-4 flex items-center justify-between gap-3 bg-[var(--vs-surface)]/92 backdrop-blur-md border-b border-[var(--vs-border)]">
      <button
        type="button"
        onClick={() => navigate('home')}
        className="flex items-center gap-2 min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] rounded-lg"
      >
        {isHome ? (
          <VibeLogo variant="wordmark" />
        ) : (
          <span className="font-display text-lg font-bold tracking-tight text-[var(--vs-ink)] truncate">
            {headerLabel}
          </span>
        )}
      </button>

      <div className="flex items-center gap-0.5 shrink-0">
        {isHome && (
          <button
            type="button"
            aria-label={t.nav.routes.explore.label}
            title={t.nav.routes.explore.label}
            onClick={() => navigateToPath('/explore')}
            className="min-h-[38px] min-w-[38px] rounded-xl inline-flex items-center justify-center text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)] hover:text-[var(--vs-ink)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)]"
          >
            <Search className="w-[19px] h-[19px]" strokeWidth={1.85} />
          </button>
        )}

        <PWAInstallButton variant="topbar" />

        <button
          type="button"
          aria-label={
            unreadMsgBadge
              ? `${t.nav.messages} (${unreadMsgBadge})`
              : t.nav.messages
          }
          title={t.nav.messages}
          onClick={() => navigateToPath('/messages')}
          className={`relative min-h-[38px] min-w-[38px] rounded-xl inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
            isMessagesRoute
              ? 'text-[var(--vs-accent)] bg-[var(--vs-accent-soft)]'
              : 'text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)] hover:text-[var(--vs-ink)]'
          }`}
        >
          <MessageCircle className="w-[19px] h-[19px]" strokeWidth={1.85} />
          {unreadMsgBadge && (
            <span
              aria-hidden="true"
              className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--vs-accent)] text-white text-[9px] font-bold font-mono-tabular flex items-center justify-center ring-2 ring-[var(--vs-surface)]"
            >
              {unreadMsgBadge}
            </span>
          )}
        </button>

        <button
          type="button"
          aria-label={
            unreadBadge
              ? `${t.nav.notifications} (${unreadBadge})`
              : t.nav.notifications
          }
          title={t.nav.notifications}
          onClick={() => navigateToPath('/activity')}
          className={`relative min-h-[38px] min-w-[38px] rounded-xl inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
            activeRouteId === 'activity' && !isMessagesTab
              ? 'text-[var(--vs-accent)] bg-[var(--vs-accent-soft)]'
              : 'text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)] hover:text-[var(--vs-ink)]'
          }`}
        >
          <Bell className="w-[19px] h-[19px]" strokeWidth={1.85} />
          {unreadBadge && (
            <span
              aria-hidden="true"
              className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center ring-2 ring-[var(--vs-surface)] shadow-sm"
            >
              {unreadBadge}
            </span>
          )}
        </button>

        <button
          type="button"
          aria-label={t.settings.pageTitle}
          title={t.settings.pageTitle}
          onClick={() => navigateToPath('/settings')}
          className={`relative min-h-[38px] min-w-[38px] rounded-xl inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
            isSettingsPath
              ? 'text-[var(--vs-accent)] bg-[var(--vs-accent-soft)]'
              : 'text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)] hover:text-[var(--vs-ink)]'
          }`}
        >
          <Settings className="w-[19px] h-[19px]" strokeWidth={1.85} />
        </button>

        <button
          type="button"
          onClick={() => navigate('profile')}
          aria-label={t.nav.routes.profile.label}
          title={t.nav.routes.profile.label}
          className="ml-0.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] cursor-pointer"
        >
          <Avatar
            name={profile?.displayName ?? 'Vibely'}
            src={profile?.avatarUrl}
            preset={profile?.avatarPreset}
            size="xs"
            className={
              activeRouteId === 'profile'
                ? 'ring-2 ring-[var(--vs-accent)] ring-offset-1 ring-offset-[var(--vs-surface)]'
                : ''
            }
          />
        </button>
      </div>
    </header>
  );
}

export function MobileBottomNav() {
  const { activeRouteId, currentPath, currentSearch, navigate } = useRouter();
  const normalizedPath = currentPath.replace(/\/+$/, '');
  const isMessagesPath = normalizedPath === '/messages';
  const isStudioPath = normalizedPath === '/clips/studio' || normalizedPath === '/studio';
  const isUtilityPath =
    normalizedPath === '/settings' ||
    normalizedPath === '/safety' ||
    normalizedPath === '/creator' ||
    normalizedPath === '/admin' ||
    normalizedPath === '/hashtag' ||
    isMessagesPath ||
    resolveInfoDocFromPath(normalizedPath) !== null;

  const { t } = useLanguage();
  const { profile, activeChatConversationId, isComposerModalOpen } = useWorkspace();

  const isClipsImmersive = activeRouteId === 'clips' && !isUtilityPath && !isStudioPath;
  const searchParams = new URLSearchParams(currentSearch);
  const isMessagesRoute =
    isMessagesPath ||
    (activeRouteId === 'activity' &&
      (searchParams.get('tab') === 'messages' || Boolean(searchParams.get('chatWith'))));

  if (isStudioPath || (isMessagesRoute && Boolean(activeChatConversationId))) {
    return null;
  }

  const isCreationActive =
    isComposerModalOpen ||
    (!isUtilityPath &&
      (activeRouteId === 'create' || activeRouteId === 'addReel' || isStudioPath));

  const navItems = [
    {
      id: 'home' as const,
      label: t.nav.routes.home.label,
      isActive: activeRouteId === 'home' && !isUtilityPath && !isComposerModalOpen,
      onClick: () => navigate('home'),
      icon: Home,
    },
    {
      id: 'explore' as const,
      label: t.nav.routes.explore.label,
      isActive: activeRouteId === 'explore' && !isUtilityPath && !isComposerModalOpen,
      onClick: () => navigate('explore'),
      icon: Compass,
    },
    {
      id: 'create' as const,
      label: t.common.create,
      isActive: isCreationActive,
      onClick: () => navigate('create'),
      icon: Plus,
      isCenterHero: true,
    },
    {
      id: 'clips' as const,
      label: t.nav.routes.clips.label,
      isActive: activeRouteId === 'clips' && !isUtilityPath && !isStudioPath && !isComposerModalOpen,
      onClick: () => navigate('clips'),
      icon: Film,
    },
    {
      id: 'profile' as const,
      label: t.nav.routes.profile.label,
      isActive: activeRouteId === 'profile' && !isUtilityPath && !isComposerModalOpen,
      onClick: () => navigate('profile'),
      icon: User,
    },
  ];

  return (
    <nav
      aria-label={t.nav.mobileAriaLabel}
      className={`md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-md border-t pb-safe transition-colors ${
        isClipsImmersive
          ? 'bg-[#060913]/95 border-white/12 text-white'
          : 'bg-[var(--vs-surface)]/95 border-[var(--vs-border)]'
      }`}
    >
      <div className="grid grid-cols-5 items-end h-[60px] px-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isProfile = item.id === 'profile';

          if (item.isCenterHero) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                aria-current={item.isActive ? 'page' : undefined}
                aria-label={item.label}
                title={item.label}
                className="min-h-[52px] relative flex flex-col items-center justify-center gap-0.5 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] rounded-xl"
              >
                <span
                  className={`w-6 h-6 rounded-[7px] flex items-center justify-center transition-all duration-150 group-active:scale-95 shadow-[0_2px_8px_rgba(91,55,235,0.28)] ${
                    item.isActive
                      ? 'bg-gradient-to-br from-[#5B37EB] via-[#6D4AFF] to-[#3B82F6] text-white scale-[1.04]'
                      : 'bg-gradient-to-br from-[var(--vs-accent)] to-[#7C5CFF] hover:brightness-110 text-white'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
                </span>
                <span
                  className={`text-[10px] font-semibold leading-none tracking-tight whitespace-nowrap truncate max-w-full px-0.5 ${
                    item.isActive
                      ? isClipsImmersive
                        ? 'text-[#B8A9FF]'
                        : 'text-[var(--vs-accent)]'
                      : isClipsImmersive
                      ? 'text-white/95'
                      : 'text-[var(--vs-ink)]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.isActive ? 'page' : undefined}
              aria-label={item.label}
              title={item.label}
              className={`min-h-[52px] relative flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
                item.isActive
                  ? isClipsImmersive
                    ? 'text-[#B8A9FF]'
                    : 'text-[var(--vs-accent)]'
                  : isClipsImmersive
                  ? 'text-white/70 hover:text-white'
                  : 'text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)]'
              }`}
            >
              {isProfile && profile ? (
                <Avatar
                  name={profile.displayName}
                  src={profile.avatarUrl}
                  preset={profile.avatarPreset}
                  size="xs"
                  className={`!w-8 !h-8 ${
                    item.isActive
                      ? `ring-2 ring-[var(--vs-accent)] ring-offset-1 ${
                          isClipsImmersive
                            ? 'ring-offset-[#060913]'
                            : 'ring-offset-[var(--vs-surface)]'
                        }`
                      : ''
                  }`}
                />
              ) : (
                <Icon
                  className="w-[21px] h-[21px]"
                  strokeWidth={item.isActive ? 2.3 : 1.8}
                />
              )}
              <span
                className={`text-[10px] leading-none tracking-tight whitespace-nowrap truncate max-w-full px-0.5 ${
                  item.isActive ? 'font-semibold' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
