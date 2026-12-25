import React from 'react';
import {
  Bell,
  Compass,
  Film,
  Home,
  PlusCircle,
  PlusSquare,
  User,
} from 'lucide-react';
import { AppRouteId } from '../../types/navigation';

export function RouteIcon({
  routeId,
  className = 'w-5 h-5',
  strokeWidth = 1.9,
}: {
  routeId: AppRouteId;
  className?: string;
  strokeWidth?: number;
}) {
  switch (routeId) {
    case 'home':
      return <Home className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'explore':
      return <Compass className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'addReel':
      return <PlusCircle className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'create':
      return <PlusSquare className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'clips':
      return <Film className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'activity':
      return <Bell className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'profile':
      return <User className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
}
