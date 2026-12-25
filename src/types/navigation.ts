export type AppRouteId =
  | 'home'
  | 'explore'
  | 'addReel'
  | 'clips'
  | 'profile'
  | 'create'
  | 'activity';

export interface RouteDefinition {
  id: AppRouteId;
  path: string;
}

export const APP_ROUTES: RouteDefinition[] = [
  { id: 'home', path: '/' },
  { id: 'explore', path: '/explore' },
  { id: 'addReel', path: '/add-reel' },
  { id: 'clips', path: '/clips' },
  { id: 'profile', path: '/profile' },
  { id: 'create', path: '/create' },
  { id: 'activity', path: '/activity' },
];

export function getRouteByPath(pathname: string): RouteDefinition | null {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/home') {
    return APP_ROUTES[0];
  }
  return APP_ROUTES.find((route) => route.path === normalized) ?? null;
}

export function getRouteById(id: AppRouteId): RouteDefinition {
  return APP_ROUTES.find((route) => route.id === id) ?? APP_ROUTES[0];
}
