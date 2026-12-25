import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, Link2, QrCode, X } from 'lucide-react';

interface CircleInviteQrModalProps {
  open: boolean;
  onClose: () => void;
  circleName: string;
  code: string;
  isPl: boolean;
}

export const CircleInviteQrModal: React.FC<CircleInviteQrModalProps> = ({
  open,
  onClose,
  circleName,
  code,
  isPl,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/circles?invite=${encodeURIComponent(code)}`
      : `https://vibely.app/circles?invite=${encodeURIComponent(code)}`;

  useEffect(() => {
    if (!open || !code) return;
    let active = true;
    setError('');
    QRCode.toDataURL(inviteUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setError(isPl ? 'Nie udało się wygenerować kodu QR.' : 'Failed to generate QR code.');
      });
    return () => {
      active = false;
    };
  }, [open, code, inviteUrl, isPl]);

  if (!open) return null;

  const copyText = async (value: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      setError(isPl ? 'Brak dostępu do schowka.' : 'Clipboard access denied.');
    }
  };

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `vibecircle-${code}.png`;
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D14]/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isPl ? 'Kod QR zaproszenia' : 'Invite QR code'}
    >
      <div className="vc-card w-full max-w-sm rounded-3xl border border-[var(--vc-border-strong)] bg-[var(--vc-elevated)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--vc-text)]">
                {isPl ? 'Kod QR zaproszenia' : 'Invite QR Code'}
              </h3>
              <p className="text-xs text-[var(--vc-text-secondary)] truncate max-w-[190px]">{circleName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--vc-text-secondary)] hover:bg-[var(--vs-surface-hover)] hover:text-[var(--vc-text)] transition cursor-pointer"
            aria-label={isPl ? 'Zamknij' : 'Close'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center">
          <div className="flex h-60 w-60 items-center justify-center overflow-hidden rounded-2xl border border-[var(--vc-border)] bg-white p-3 shadow-sm">
            {dataUrl ? (
              <img src={dataUrl} alt={`QR ${code}`} className="h-full w-full object-contain" />
            ) : error ? (
              <p className="px-4 text-center text-xs text-rose-600">{error}</p>
            ) : (
              <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-[#8B5CF6]" />
            )}
          </div>
          <p className="mt-3.5 font-mono text-lg font-bold tabular-nums tracking-[0.2em] text-[var(--vc-text)]">{code}</p>
          <p className="mt-1 text-center text-xs text-[var(--vc-text-secondary)] leading-relaxed">
            {isPl
              ? 'Zeskanuj kod aparatem lub wyślij link, aby dołączyć do społeczności.'
              : 'Scan with a camera or share the invite link to join.'}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void copyText(code, 'code')}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-xs font-medium text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] transition cursor-pointer"
          >
            {copied === 'code' ? <Check className="h-3.5 w-3.5 text-[#34D399]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied === 'code' ? (isPl ? 'Skopiowano' : 'Copied') : (isPl ? 'Kopiuj kod' : 'Copy code')}
          </button>
          <button
            type="button"
            onClick={() => void copyText(inviteUrl, 'link')}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-3 text-xs font-medium text-[var(--vc-text)] hover:bg-[var(--vs-surface-hover)] transition cursor-pointer"
          >
            {copied === 'link' ? <Check className="h-3.5 w-3.5 text-[#34D399]" /> : <Link2 className="h-3.5 w-3.5" />}
            {copied === 'link' ? (isPl ? 'Skopiowano' : 'Copied') : (isPl ? 'Kopiuj link' : 'Copy link')}
          </button>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={!dataUrl}
          className="vc-cta-gradient mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
        >
          <Download className="h-4 w-4" />
          {isPl ? 'Pobierz PNG' : 'Download PNG'}
        </button>
      </div>
    </div>
  );
};
