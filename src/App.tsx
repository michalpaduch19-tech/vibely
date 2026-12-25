/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { Suspense, lazy, useState } from 'react';
import { PartnerEntryAdOverlay } from './components/brand/PartnerEntryAdOverlay';
import { SplashScreen } from './components/brand/SplashScreen';
import { EmailVerificationBanner } from './components/auth/EmailVerificationBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { OfflineBanner } from './components/pwa/OfflineBanner';
import { ToastViewport } from './components/ui/ToastViewport';
import { QuickComposerModal } from './components/vibe/QuickComposerModal';
import { LanguageProvider } from './context/LanguageContext';
import { RouterProvider, useRouter } from './context/RouterContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { useWorkspace, WorkspaceProvider } from './context/WorkspaceContext';
import { resolveInfoDocFromPath } from './data/infoPagesContent';
import { HomePage } from './pages/HomePage';
import { WelcomeScreen } from './pages/WelcomeScreen';
const ExplorePage = lazy(() =>
  import('./pages/ExplorePage').then((m) => ({ default: m.ExplorePage }))
);
const AddReelPage = lazy(() =>
  import('./pages/AddReelPage').then((m) => ({ default: m.AddReelPage }))
);
const CreatePage = lazy(() =>
  import('./pages/CreatePage').then((m) => ({ default: m.CreatePage }))
);
const VibeClipsPage = lazy(() =>
  import('./pages/VibeClipsPage').then((m) => ({ default: m.VibeClipsPage }))
);
const VibeClipsStudioPage = lazy(() =>
  import('./pages/VibeClipsStudioPage').then((m) => ({ default: m.VibeClipsStudioPage }))
);
const ActivityPage = lazy(() =>
  import('./pages/ActivityPage').then((m) => ({ default: m.ActivityPage }))
);
const MessagesPage = lazy(() =>
  import('./pages/MessagesPage').then((m) => ({ default: m.MessagesPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const CreatorHubPage = lazy(() =>
  import('./pages/CreatorHubPage').then((m) => ({ default: m.CreatorHubPage }))
);
const AdminPanelPage = lazy(() =>
  import('./pages/AdminPanelPage').then((m) => ({ default: m.AdminPanelPage }))
);
const SafetyCenter = lazy(() =>
  import('./components/safety/SafetyCenter').then((m) => ({ default: m.SafetyCenter }))
);
const SettingsCenter = lazy(() =>
  import('./components/settings/SettingsCenter').then((m) => ({ default: m.SettingsCenter }))
);
const InfoCenterPage = lazy(() =>
  import('./components/legal/InfoCenterPage').then((m) => ({ default: m.InfoCenterPage }))
);
const HashtagPage = lazy(() =>
  import('./pages/HashtagPage').then((m) => ({ default: m.HashtagPage }))
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);
const PremiumPage = lazy(() =>
  import('./pages/PremiumPage').then((m) => ({ default: m.PremiumPage }))
);

function RouteView() {
  const { activeRouteId, currentPath } = useRouter();
  const normalizedPath = currentPath.replace(/\/+$/, '');
  if (normalizedPath === '/settings') {
    return <SettingsCenter standalone />;
  }
  if (normalizedPath === '/safety') {
    return <SafetyCenter />;
  }
  if (normalizedPath === '/creator') {
    return <CreatorHubPage />;
  }
  if (normalizedPath === '/admin') {
    return <AdminPanelPage />;
  }
  if (normalizedPath === '/clips/studio' || normalizedPath === '/studio') {
    return <VibeClipsStudioPage />;
  }
  if (normalizedPath === '/messages') {
    return <MessagesPage />;
  }
  if (normalizedPath === '/hashtag') {
    return <HashtagPage />;
  }
  if (normalizedPath === '/premium') {
    return <PremiumPage />;
  }
  const infoDocId = resolveInfoDocFromPath(normalizedPath);
  if (infoDocId) {
    return <InfoCenterPage docId={infoDocId} />;
  }

  switch (activeRouteId) {
    case 'home':
      return <HomePage />;
    case 'explore':
      return <ExplorePage />;
    case 'addReel':
      return <AddReelPage />;
    case 'create':
      return <CreatePage />;
    case 'clips':
      return <VibeClipsPage />;
    case 'activity':
      return <ActivityPage />;
    case 'profile':
      return <ProfilePage />;
    default:
      return <NotFoundPage />;
  }
}

function AppContent() {
  const {
    firebaseUser,
    isAuthReady,
    isInitialWorkspaceReady,
    needsOnboarding,
  } = useWorkspace();
  const { currentPath } = useRouter();
  const [hasDismissedEntryAd, setHasDismissedEntryAd] = useState(false);
  const [minLoadElapsed, setMinLoadElapsed] = useState(false);
  const publicInfoDocId = resolveInfoDocFromPath(currentPath);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setMinLoadElapsed(true);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, []);

  if (!isAuthReady || (!publicInfoDocId && !minLoadElapsed)) {
    return (
      <>
        <OfflineBanner />
        <SplashScreen />
        <ToastViewport />
      </>
    );
  }

  // Allow public access to Privacy Policy, Terms, Guidelines, About, Safety overview, Data & Copyright policies
  if ((!firebaseUser || needsOnboarding) && publicInfoDocId) {
    return (
      <>
        <OfflineBanner />
        <Suspense fallback={<SplashScreen />}>
          <InfoCenterPage docId={publicInfoDocId} publicStandalone />
        </Suspense>
        <ToastViewport />
      </>
    );
  }

  // Protected routes: unauthenticated users or users completing Google onboarding remain on WelcomeScreen
  if (!firebaseUser || needsOnboarding) {
    return (
      <>
        <OfflineBanner />
        <WelcomeScreen />
        <ToastViewport />
        {!hasDismissedEntryAd && (
          <PartnerEntryAdOverlay onDismiss={() => setHasDismissedEntryAd(true)} />
        )}
      </>
    );
  }

  // Wait until full initial workspace data (profile, settings, feed, clips, moments) is loaded
  if (!isInitialWorkspaceReady) {
    return (
      <>
        <OfflineBanner />
        <SplashScreen />
        <ToastViewport />
      </>
    );
  }

  return (
    <>
      <OfflineBanner />
      <AppShell>
        <EmailVerificationBanner />
        <Suspense fallback={<SplashScreen compact />}>
          <RouteView />
        </Suspense>
      </AppShell>
      <QuickComposerModal />
      <ToastViewport />
      {!hasDismissedEntryAd && (
        <PartnerEntryAdOverlay onDismiss={() => setHasDismissedEntryAd(true)} />
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <LanguageProvider>
          <ToastProvider>
            <RouterProvider>
              <WorkspaceProvider>
                <AppContent />
              </WorkspaceProvider>
            </RouterProvider>
          </ToastProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
