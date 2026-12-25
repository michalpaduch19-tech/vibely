import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  APP_ROUTES,
  AppRouteId,
  RouteDefinition,
  getRouteById,
  getRouteByPath,
} from '../types/navigation';
import { scrollWindowToTop } from '../utils/scroll';

interface RouterContextValue {
  currentPath: string;
  currentSearch: string;
  activeRoute: RouteDefinition | null;
  activeRouteId: AppRouteId | null;
  routes: RouteDefinition[];
  navigate: (routeId: AppRouteId) => void;
  navigateToPath: (path: string) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return window.location.pathname || '/';
  });
  const [currentSearch, setCurrentSearch] = useState<string>(() => {
    return window.location.search || '';
  });

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname || '/');
      setCurrentSearch(window.location.search || '');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToPath = useCallback((path: string) => {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    const [withoutHash, hashPart] = normalized.split('#');
    const [pathnameOnly, queryPart] = withoutHash.split('?');
    const nextSearch = queryPart ? `?${queryPart}` : '';
    const nextHash = hashPart ? `#${hashPart}` : '';
    const targetFull = `${pathnameOnly || '/'}${nextSearch}${nextHash}`;

    const currentFull =
      window.location.pathname + window.location.search + window.location.hash;
    if (currentFull !== targetFull) {
      window.history.pushState({}, '', targetFull);
      if (nextHash) {
        window.dispatchEvent(new Event('hashchange'));
      }
    }
    setCurrentPath(pathnameOnly || '/');
    setCurrentSearch(nextSearch);
    scrollWindowToTop();
  }, []);

  const navigate = useCallback(
    (routeId: AppRouteId) => {
      const target = getRouteById(routeId);
      navigateToPath(target.path);
    },
    [navigateToPath]
  );

  const activeRoute = getRouteByPath(currentPath);

  return (
    <RouterContext.Provider
      value={{
        currentPath,
        currentSearch,
        activeRoute,
        activeRouteId: activeRoute?.id ?? null,
        routes: APP_ROUTES,
        navigate,
        navigateToPath,
      }}
    >
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter musi być użyty wewnątrz RouterProvider.');
  }
  return ctx;
}
