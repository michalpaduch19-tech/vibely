import React from 'react';
import { Mail, Send, X } from 'lucide-react';
import { Button } from '../ui/Button';

export interface EmailConfirmRequest {
  to: string;
  subject: string;
  previewText: string;
  actionLabel?: string;
}

interface EmailConfirmModalProps {
  request: EmailConfirmRequest | null;
  sending: boolean;
  isPl: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function EmailConfirmModal({
  request,
  sending,
  isPl,
  onCancel,
  onConfirm,
}: EmailConfirmModalProps) {
  if (!request) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isPl ? 'Potwierdź wysłanie e-maila' : 'Confirm sending email'}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--vs-border-strong)] bg-[var(--vs-surface)] text-[var(--vs-ink)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-[var(--vs-border)]">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#8B5CF6]" />
            <h3 className="font-display text-sm sm:text-base font-bold">
              {isPl ? 'Potwierdź wysłanie przez Gmail' : 'Confirm sending via Gmail'}
            </h3>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={onCancel}
            aria-label={isPl ? 'Zamknij' : 'Close'}
            className="w-8 h-8 rounded-lg hover:bg-[var(--vs-surface-subtle)] inline-flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs sm:text-sm">
          <p className="text-[var(--vs-ink-secondary)] leading-relaxed">
            {isPl
              ? 'Czy na pewno chcesz wysłać poniższą wiadomość ze swojego połączonego konta Gmail?'
              : 'Are you sure you want to send this email from your connected Gmail account?'}
          </p>

          <div className="rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-3.5 space-y-2 text-xs">
            <div>
              <span className="text-[var(--vs-ink-muted)]">{isPl ? 'Odbiorca:' : 'Recipient:'}</span>{' '}
              <strong className="text-[var(--vs-ink)] font-mono-tabular break-all">
                {request.to}
              </strong>
            </div>
            <div>
              <span className="text-[var(--vs-ink-muted)]">{isPl ? 'Temat:' : 'Subject:'}</span>{' '}
              <strong className="text-[var(--vs-ink)]">{request.subject}</strong>
            </div>
            <p className="pt-2 border-t border-[var(--vs-border)] text-[var(--vs-ink-secondary)] whitespace-pre-line leading-relaxed max-h-36 overflow-y-auto">
              {request.previewText}
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button size="sm" variant="ghost" disabled={sending} onClick={onCancel}>
              {isPl ? 'Anuluj' : 'Cancel'}
            </Button>
            <Button
              size="sm"
              isLoading={sending}
              leftIcon={<Send className="w-3.5 h-3.5" />}
              onClick={onConfirm}
            >
              {request.actionLabel || (isPl ? 'Wyślij przez Gmail' : 'Send via Gmail')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
