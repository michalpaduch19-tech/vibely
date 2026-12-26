import React, { useRef, useState } from 'react';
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

function SwipeableToast({
  id,
  variant,
  title,
  description,
  onDismiss,
  closeLabel,
}: {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
  onDismiss: (id: string) => void;
  closeLabel: string;
}) {
  const meta = VARIANT_META[variant];
  const startXRef = useRef<number | null>(null);
  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    startXRef.current = e.clientX;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startXRef.current === null) return;
    setOffsetX(e.clientX - startXRef.current);
  };

  const handlePointerEnd = () => {
    if (startXRef.current === null) return;
    const finalOffset = offsetX;
    startXRef.current = null;
    setDragging(false);
    if (Math.abs(finalOffset) > 85) {
      onDismiss(id);
    } else {
      setOffsetX(0);
    }
  };

  const opacity = Math.max(0.25, 1 - Math.abs(offsetX) / 220);

  return (
    <div
      role="status"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={{
        boxShadow: 'var(--vs-shadow-popover)',
        transform: `translateX(${offsetX}px)`,
        opacity,
        transition: dragging ? 'none' : 'transform 180ms ease, opacity 180ms ease',
        touchAction: 'pan-y',
      }}
      className={`vs-toast-in pointer-events-auto select-none flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--vs-surface)]/95 backdrop-blur-md border cursor-grab active:cursor-grabbing ${meta.border}`}
    >
      <div
        className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center ${meta.iconBg} ${meta.iconColor}`}
      >
        {meta.icon}
      </div>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-sm font-semibold text-[var(--vs-ink)]">{title}</p>
        {description && (
          <p className="text-xs text-[var(--vs-ink-secondary)] mt-1 leading-relaxed">
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(id)}
        aria-label={closeLabel}
        className="min-h-[36px] min-w-[36px] -mr-1 -mt-0.5 rounded-xl flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)]"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function ToastViewport() {
  const { toasts, dismissToast } = useToast();
  const { t } = useLanguage();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed z-50 top-[max(12px,env(safe-area-inset-top))] right-4 left-4 md:left-auto md:w-96 flex flex-col gap-2.5 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <SwipeableToast
          key={toast.id}
          id={toast.id}
          variant={toast.variant}
          title={toast.title}
          description={toast.description}
          onDismiss={dismissToast}
          closeLabel={t.common.closeNotification}
        />
      ))}
    </div>
  );
}
