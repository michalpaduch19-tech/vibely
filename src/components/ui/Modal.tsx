import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { IconButton } from './Button';

const openModalStack: string[] = [];
let bodyLockCount = 0;
let savedBodyOverflow = '';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  compact?: boolean;
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidthClass = 'md:max-w-lg',
  compact = false,
}: ModalProps) {
  const { t } = useLanguage();
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    openModalStack.push(titleId);
    if (bodyLockCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    bodyLockCount += 1;

    // Move keyboard focus inside the modal on open (prefer explicit autofocus or primary input)
    const focusTimer = window.requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const preferredTarget = panel.querySelector<HTMLElement>(
        '[data-autofocus]:not([disabled]), [autofocus]:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled])'
      );
      if (preferredTarget) {
        preferredTarget.focus();
        return;
      }
      const focusables = panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        panel.focus();
      }
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openModalStack[openModalStack.length - 1] !== titleId) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab') {
        const panel = panelRef.current;
        if (!panel) return;
        const focusables = Array.from(
          panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);

        if (focusables.length === 0) {
          event.preventDefault();
          panel.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (event.shiftKey) {
          if (!active || active === first || !panel.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !panel.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      const idx = openModalStack.lastIndexOf(titleId);
      if (idx !== -1) {
        openModalStack.splice(idx, 1);
      }
      bodyLockCount = Math.max(0, bodyLockCount - 1);
      if (bodyLockCount === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
      window.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function' && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, [isOpen, titleId]);

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-center ${
        compact ? 'items-center p-4 sm:p-6' : 'items-end md:items-center p-0 md:p-6'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
    >
      <div
        className="fixed inset-0 bg-[#040711]/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        style={{ boxShadow: 'var(--vs-shadow-modal)' }}
        className={`vs-modal-in relative z-10 w-full flex flex-col bg-[var(--vs-surface)] border border-[var(--vs-border-strong)] overflow-hidden outline-none ${
          compact
            ? 'max-w-[360px] sm:max-w-[400px] max-h-[68dvh] sm:max-h-[74dvh] rounded-3xl'
            : `${maxWidthClass} max-h-[90dvh] rounded-t-3xl md:rounded-3xl`
        }`}
      >
        {!compact && (
          <div className="md:hidden pt-2.5 pb-1 flex justify-center shrink-0">
            <span className="w-10 h-1 rounded-full bg-[var(--vs-border-strong)]" />
          </div>
        )}
        <div
          className={`flex items-start justify-between gap-3 border-b border-[var(--vs-border)] shrink-0 ${
            compact
              ? 'px-4 pt-3.5 pb-2.5'
              : 'px-5 sm:px-6 pt-3 md:pt-6 pb-4'
          }`}
        >
          <div className="min-w-0">
            <h2
              id={titleId}
              className={`font-display font-semibold text-[var(--vs-ink)] text-balance ${
                compact ? 'text-base' : 'text-lg'
              }`}
            >
              {title}
            </h2>
            {description && (
              <p
                id={descId}
                className="text-sm text-[var(--vs-ink-secondary)] mt-1 leading-relaxed"
              >
                {description}
              </p>
            )}
          </div>
          <IconButton label={t.common.closeWindow} onClick={onClose} className="-mr-2 -mt-1">
            <X className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
          </IconButton>
        </div>

        <div
          className={`overflow-y-auto flex-1 ${
            compact ? 'px-4 py-3' : 'px-5 sm:px-6 py-5'
          }`}
        >
          {children}
        </div>

        {footer && (
          <div
            className={`border-t border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/70 flex flex-wrap items-center justify-end shrink-0 ${
              compact ? 'px-4 py-2.5 gap-2' : 'px-5 sm:px-6 py-4 gap-3 pb-safe'
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
