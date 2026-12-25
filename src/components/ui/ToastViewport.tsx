import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { ToastVariant, useToast } from '../../context/ToastContext';

const VARIANT_META: Record<
  ToastVariant,
  { icon: React.ReactNode; border: string; iconBg: string; iconColor: string }
> = {
  success: {
    icon: <CheckCircle2 className="w-4 h-4" aria-hidden="true" />,
    border: 'border-[#0F766E]/30 dark:border-[#6EE7B7]/35',
    iconBg: 'bg-[#0F766E]/10 dark:bg-[#6EE7B7]/14',
    iconColor: 'text-[#0F766E] dark:text-[#6EE7B7]',
  },
  info: {
    icon: <Info className="w-4 h-4" aria-hidden="true" />,
    border: 'border-[#3B82F6]/30 dark:border-[#8CC8FF]/35',
    iconBg: 'bg-[#3B82F6]/10 dark:bg-[#8CC8FF]/14',
    iconColor: 'text-[#2563EB] dark:text-[#8CC8FF]',
  },
  warning: {
    icon: <AlertTriangle className="w-4 h-4" aria-hidden="true" />,
    border: 'border-amber-500/35 dark:border-amber-400/35',
    iconBg: 'bg-amber-500/12 dark:bg-amber-400/14',
    iconColor: 'text-amber-600 dark:text-amber-300',
  },
  error: {
    icon: <AlertCircle className="w-4 h-4" aria-hidden="true" />,
    border: 'border-rose-500/35 dark:border-rose-400/35',
    iconBg: 'bg-rose-500/12 dark:bg-rose-400/14',
    iconColor: 'text-rose-600 dark:text-rose-300',
  },
};

export function ToastViewport() {
  const { toasts, dismissToast } = useToast();
  const { t } = useLanguage();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed z-50 bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:w-96 flex flex-col gap-2.5 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const meta = VARIANT_META[toast.variant];
        return (
          <div
            key={toast.id}
            role="status"
            style={{ boxShadow: 'var(--vs-shadow-popover)' }}
            className={`vs-toast-in pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--vs-surface)]/95 backdrop-blur-md border ${meta.border}`}
          >
            <div
              className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center ${meta.iconBg} ${meta.iconColor}`}
            >
              {meta.icon}
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-sm font-semibold text-[var(--vs-ink)]">
                {toast.title}
              </p>
              {toast.description && (
                <p className="text-xs text-[var(--vs-ink-secondary)] mt-1 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label={t.common.closeNotification}
              className="min-h-[36px] min-w-[36px] -mr-1 -mt-0.5 rounded-xl flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
