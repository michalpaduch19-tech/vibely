import React from 'react';

export type CardTone = 'default' | 'subtle' | 'elevated' | 'ambient';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  padding?: CardPadding;
  interactive?: boolean;
}

const TONE_CLASSES: Record<CardTone, string> = {
  default:
    'bg-[var(--vs-surface)] border border-[var(--vs-border)]',
  subtle:
    'bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]',
  elevated:
    'bg-[var(--vs-surface-elevated)] border border-[var(--vs-border-strong)]',
  ambient:
    'bg-[var(--vs-surface)] vs-gradient-card border border-[var(--vs-border)]',
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6 sm:p-7',
};

export function Card({
  tone = 'default',
  padding = 'md',
  interactive = false,
  style,
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <div
      style={{ boxShadow: 'var(--vs-shadow-card)', ...style }}
      className={`rounded-2xl transition-colors duration-150 ${TONE_CLASSES[tone]} ${PADDING_CLASSES[padding]} ${
        interactive
          ? 'hover:border-[var(--vs-border-strong)] hover:bg-[var(--vs-surface-subtle)]/55 dark:hover:bg-[var(--vs-surface-elevated)]'
          : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
