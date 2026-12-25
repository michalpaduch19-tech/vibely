import React from 'react';
import { ChevronDown } from 'lucide-react';

interface FieldWrapperProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  rightMeta?: React.ReactNode;
  children: React.ReactNode;
}

function FieldWrapper({
  id,
  label,
  hint,
  error,
  rightMeta,
  children,
}: FieldWrapperProps) {
  return (
    <div className="space-y-1.5">
      {(label.trim().length > 0 || rightMeta) && (
        <div className="flex items-center justify-between gap-3">
          {label.trim().length > 0 ? (
            <label
              htmlFor={id}
              className="text-sm font-medium text-[var(--vs-ink)]"
            >
              {label}
            </label>
          ) : (
            <span />
          )}
          {rightMeta && (
            <span className="text-xs text-[var(--vs-ink-muted)] tabular-nums">
              {rightMeta}
            </span>
          )}
        </div>
      )}
      {children}
      {error ? (
        <p
          id={`${id}-error`}
          className="text-xs text-rose-600 dark:text-rose-400"
          role="alert"
        >
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-xs text-[var(--vs-ink-muted)]">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

function resolveDescribedBy(
  id: string,
  hint?: string,
  error?: string,
  custom?: string
): string | undefined {
  const parts: string[] = [];
  if (custom) parts.push(custom);
  if (error) parts.push(`${id}-error`);
  else if (hint) parts.push(`${id}-hint`);
  return parts.length > 0 ? parts.join(' ') : undefined;
}

const INPUT_BASE =
  'w-full rounded-xl bg-[var(--vs-bg)] border border-[var(--vs-border)] px-3.5 py-2.5 text-sm text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] transition-colors focus:outline-none focus:border-[var(--vs-accent)] focus:ring-2 focus:ring-[var(--vs-accent)]/20 disabled:opacity-50';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  rightMeta?: React.ReactNode;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
}

export function Input({
  id,
  label,
  hint,
  error,
  rightMeta,
  leftIcon,
  rightElement,
  className = '',
  'aria-describedby': ariaDescribedByProp,
  ...props
}: InputProps) {
  const describedBy = resolveDescribedBy(id, hint, error, ariaDescribedByProp);
  const inputControl = (
    <input
      id={id}
      aria-invalid={Boolean(error)}
      aria-describedby={describedBy}
      className={`${INPUT_BASE} min-h-[44px] ${leftIcon ? 'pl-10' : ''} ${
        rightElement ? 'pr-10' : ''
      } ${error ? 'border-rose-500 dark:border-rose-400' : ''} ${className}`}
      {...props}
    />
  );

  return (
    <FieldWrapper id={id} label={label} hint={hint} error={error} rightMeta={rightMeta}>
      {leftIcon || rightElement ? (
        <div className="relative flex items-center">
          {leftIcon && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 flex items-center text-[var(--vs-ink-muted)]"
            >
              {leftIcon}
            </span>
          )}
          {inputControl}
          {rightElement && (
            <span className="absolute right-2 flex items-center">
              {rightElement}
            </span>
          )}
        </div>
      ) : (
        inputControl
      )}
    </FieldWrapper>
  );
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  rightMeta?: React.ReactNode;
}

export function Textarea({
  id,
  label,
  hint,
  error,
  rightMeta,
  className = '',
  'aria-describedby': ariaDescribedByProp,
  ...props
}: TextareaProps) {
  const describedBy = resolveDescribedBy(id, hint, error, ariaDescribedByProp);
  return (
    <FieldWrapper id={id} label={label} hint={hint} error={error} rightMeta={rightMeta}>
      <textarea
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`${INPUT_BASE} min-h-[116px] resize-y leading-relaxed ${
          error ? 'border-rose-500 dark:border-rose-400' : ''
        } ${className}`}
        {...props}
      />
    </FieldWrapper>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label: string;
  ariaLabel?: string;
  options: SelectOption[];
  hint?: string;
  error?: string;
}

export function Select({
  id,
  label,
  ariaLabel,
  options,
  hint,
  error,
  className = '',
  'aria-describedby': ariaDescribedByProp,
  ...props
}: SelectProps) {
  const describedBy = resolveDescribedBy(id, hint, error, ariaDescribedByProp);
  return (
    <FieldWrapper id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <select
          id={id}
          aria-label={!label.trim() ? ariaLabel : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={`${INPUT_BASE} min-h-[44px] pr-10 appearance-none cursor-pointer ${
            error ? 'border-rose-500 dark:border-rose-400' : ''
          } ${className}`}
          {...props}
        >
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              className="bg-white dark:bg-[#0E1425] text-[#0B1121] dark:text-[#F1F5FB]"
            >
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--vs-ink-muted)]"
        />
      </div>
    </FieldWrapper>
  );
}

interface SwitchProps {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  ariaLabel?: string;
  description?: string;
  disabled?: boolean;
}

export function Switch({
  id,
  checked,
  onChange,
  label,
  ariaLabel,
  description,
  disabled = false,
}: SwitchProps) {
  const hasVisibleLabel = label.trim().length > 0;
  return (
    <div className="flex items-center justify-between gap-4">
      {(hasVisibleLabel || description) && (
        <div className="min-w-0">
          {hasVisibleLabel && (
            <label
              htmlFor={id}
              className="block text-sm font-medium text-[var(--vs-ink)] cursor-pointer"
            >
              {label}
            </label>
          )}
          {description && (
            <p className="text-xs text-[var(--vs-ink-muted)] mt-0.5 leading-relaxed">
              {description}
            </p>
          )}
        </div>
      )}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={!hasVisibleLabel ? ariaLabel : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vs-bg)] ${
          checked
            ? 'bg-[var(--vs-accent)] border-transparent'
            : 'bg-[var(--vs-surface-hover)] border-[var(--vs-border-strong)]'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] ${className}`}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] ${
              active
                ? 'bg-[var(--vs-surface)] dark:bg-[var(--vs-accent)] text-[var(--vs-ink)] dark:text-white shadow-xs'
                : 'text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)]'
            }`}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
