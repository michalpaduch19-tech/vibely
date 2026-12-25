import React from 'react';
import { VibeLogo } from '../brand/VibeLogo';

interface VibeMarkProps {
  size?: number;
  className?: string;
  animated?: boolean;
}

export function VibeMark({ size = 32, className = '', animated = false }: VibeMarkProps) {
  return (
    <VibeLogo
      variant="app-icon"
      size={size}
      animated={animated}
      className={className}
    />
  );
}
