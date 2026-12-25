import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from './Button';
import { Card } from './Card';

export function VibeLoader({
  size = 'md',
  label,
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
}) {
  const { t } = useLanguage();
  const dimensions =
    size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-11 h-11' : 'w-8 h-8';
  const coreSize =
    size === 'sm' ? 'w-1.5 h-1.5' : size === 'lg' ? 'w-3 h-3' : 'w-2 h-2';

  return (
    <div
      role="status"
      aria-label={label || t.common.loading}
      className={`inline-flex flex-col items-center justify-center gap-2.5 ${className}`}
    >
      <div className={`relative flex items-center justify-center ${dimensions}`}>
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-[var(--vs-border-strong)] opacity-45"
        />
        <span
          aria-hidden="true"
          className="vs-loader-spin absolute inset-0 rounded-full border-2 border-transparent border-t-[#6D4AFF] border-r-[#8CC8FF]"
        />
        <span
          aria-hidden="true"
          className={`vs-loader-pulse rounded-full bg-[#6EE7B7] ${coreSize}`}
        />
      </div>
      {label && (
        <span className="text-xs text-[var(--vs-ink-muted)] font-medium">
          {label}
        </span>
      )}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`vs-skeleton rounded-xl ${className}`} aria-hidden="true" />;
}

export function VibeCardSkeleton() {
  return (
    <Card padding="md" className="space-y-4">
      <div className="flex items-center gap-3">
        <Skeleton className="w-10 h-10 rounded-full shrink-0" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
      <div className="space-y-2">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
      <div className="flex items-center justify-between pt-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-8 w-20" />
      </div>
    </Card>
  );
}

export function ClipStageSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 flex justify-center">
        <Skeleton className="w-full max-w-[360px] aspect-[9/16] rounded-3xl" />
      </div>
      <div className="lg:col-span-5 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-11 w-40 rounded-xl" />
      </div>
    </div>
  );
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
}: EmptyStateProps) {
  return (
    <Card tone="subtle" padding="lg" className="relative overflow-hidden text-center">
      <div
        aria-hidden="true"
        className="pointer-events-none mx-auto mb-4 relative w-14 h-14 flex items-center justify-center"
      >
        <span className="absolute inset-0 rounded-2xl border border-[var(--vs-border-strong)] opacity-60 rotate-6" />
        <div className="relative w-12 h-12 rounded-2xl bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] flex items-center justify-center border border-[var(--vs-border)]">
          {icon}
        </div>
      </div>
      <h3 className="font-display text-base sm:text-lg font-semibold text-[var(--vs-ink)] text-balance">
        {title}
      </h3>
      <p className="text-sm text-[var(--vs-ink-secondary)] max-w-md mx-auto mt-2 leading-relaxed">
        {description}
      </p>
      {(actionLabel || secondaryActionLabel) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <Button onClick={onAction}>{actionLabel}</Button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <Button variant="secondary" onClick={onSecondaryAction}>
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  isRetrying?: boolean;
}

export function ErrorState({
  title,
  message,
  onRetry,
  isRetrying = false,
}: ErrorStateProps) {
  const { t } = useLanguage();
  const resolvedTitle = title ?? t.errors.errorStateTitle;

  return (
    <Card
      tone="default"
      padding="lg"
      className="border-rose-500/30 dark:border-rose-400/30 text-center"
      role="alert"
    >
      <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/10 dark:bg-rose-400/15 text-rose-600 dark:text-rose-300 border border-rose-500/20 flex items-center justify-center mb-4">
        <AlertTriangle className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="font-display text-base sm:text-lg font-semibold text-[var(--vs-ink)]">
        {resolvedTitle}
      </h3>
      <p className="text-sm text-[var(--vs-ink-secondary)] max-w-md mx-auto mt-2 leading-relaxed">
        {message}
      </p>
      {onRetry && (
        <div className="mt-6 flex justify-center">
          <Button
            variant="secondary"
            onClick={onRetry}
            isLoading={isRetrying}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            {t.common.retry}
          </Button>
        </div>
      )}
    </Card>
  );
}
