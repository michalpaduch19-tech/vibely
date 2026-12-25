import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'mint'
  | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--vs-accent)] text-[var(--vs-accent-fg)] hover:bg-[var(--vs-accent-hover)] shadow-sm shadow-[#6D4AFF]/15 border border-transparent',
  secondary:
    'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] hover:bg-[var(--vs-surface-hover)] border border-[var(--vs-border)]',
  outline:
    'bg-transparent text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] border border-[var(--vs-border-strong)]',
  ghost:
    'bg-transparent text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)] hover:text-[var(--vs-ink)] border border-transparent',
  mint:
    'bg-[#0F766E]/10 dark:bg-[#6EE7B7]/14 text-[#0F766E] dark:text-[#6EE7B7] hover:bg-[#0F766E]/16 dark:hover:bg-[#6EE7B7]/22 border border-[#0F766E]/25 dark:border-[#6EE7B7]/30',
  danger:
    'bg-rose-600/10 dark:bg-rose-500/14 text-rose-700 dark:text-rose-300 hover:bg-rose-600/18 dark:hover:bg-rose-500/22 border border-rose-600/25 dark:border-rose-400/30',
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] px-3.5 py-1.5 text-xs rounded-xl gap-1.5',
  md: 'min-h-[44px] px-5 py-2.5 text-sm rounded-xl gap-2',
  lg: 'min-h-[48px] px-6 py-3 text-sm rounded-2xl gap-2.5',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  className = '',
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center font-medium whitespace-nowrap shrink-0 transition-all duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vs-bg)] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${VARIANT_STYLES[variant]} ${SIZE_STYLES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && (
          <span className="shrink-0 flex items-center" aria-hidden="true">
            {leftIcon}
          </span>
        )
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && (
        <span className="shrink-0 flex items-center" aria-hidden="true">
          {rightIcon}
        </span>
      )}
    </button>
  );
}

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: 'ghost' | 'secondary' | 'primary';
  size?: 'sm' | 'md' | 'lg';
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    {
      label,
      variant = 'ghost',
      size = 'md',
      className = '',
      children,
      type = 'button',
      ...props
    },
    ref
  ) {
    const variantClasses = {
      ghost:
        'bg-transparent text-[var(--vs-ink-secondary)] hover:bg-[var(--vs-surface-subtle)] hover:text-[var(--vs-ink)]',
      secondary:
        'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink)] border border-[var(--vs-border)] hover:bg-[var(--vs-surface-hover)]',
      primary:
        'bg-[var(--vs-accent)] text-[var(--vs-accent-fg)] hover:bg-[var(--vs-accent-hover)]',
    };

    const sizeClasses = {
      sm: 'min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-[34px] rounded-lg',
      md: 'min-h-[44px] min-w-[44px] rounded-xl',
      lg: 'min-h-[48px] min-w-[48px] rounded-2xl',
    };

    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        title={label}
        className={`inline-flex items-center justify-center shrink-0 transition-all duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vs-bg)] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
        {...props}
      >
        {children}
      </button>
    );
  }
);
