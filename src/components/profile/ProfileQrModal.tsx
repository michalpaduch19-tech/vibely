import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Download, ShieldCheck } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';

interface ProfileQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  displayName: string;
  handle: string;
  profileUrl: string;
  accentHex?: string;
  isPrivate?: boolean;
}

export function ProfileQrModal({
  isOpen,
  onClose,
  displayName,
  handle,
  profileUrl,
  accentHex = '#6D4AFF',
  isPrivate = false,
}: ProfileQrModalProps) {
  const { language } = useLanguage();
  const { showToast } = useToast();
  const isPl = language === 'pl';
  const [dataUrl, setDataUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !profileUrl) return;
    let active = true;
    setError('');
    QRCode.toDataURL(profileUrl, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0B1020',
        light: '#FFFFFF',
      },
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
  }, [isOpen, profileUrl, isPl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(profileUrl);
      showToast({
        title: isPl ? 'Skopiowano link' : 'Link copied',
        description: profileUrl,
        variant: 'success',
      });
    } catch {
      showToast({
        title: isPl ? 'Nie udało się skopiować linku' : 'Could not copy link',
        variant: 'error',
      });
    }
  };

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `vibely-${handle || 'profile'}-qr.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPl ? 'Kod QR profilu' : 'Profile QR Code'}
      description={
        isPl
          ? 'Zeskanuj aparatem, aby szybko otworzyć profil w Vibely.'
          : 'Scan with your camera to open this Vibely profile.'
      }
      maxWidthClass="max-w-sm"
      footer={
        <div className="flex w-full items-center gap-2">
          <Button variant="secondary" className="flex-1" onClick={handleCopy}>
            <Copy className="w-4 h-4 mr-1.5" />
            {isPl ? 'Kopiuj link' : 'Copy link'}
          </Button>
          <Button className="flex-1" onClick={handleDownload} disabled={!dataUrl}>
            <Download className="w-4 h-4 mr-1.5" />
            {isPl ? 'Pobierz PNG' : 'Save PNG'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 py-2">
        <div
          className="p-4 rounded-3xl bg-white shadow-lg border-4"
          style={{ borderColor: accentHex }}
        >
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR @${handle}`}
              className="w-56 h-56 rounded-xl object-contain"
            />
          ) : (
            <div className="w-56 h-56 flex items-center justify-center text-xs text-slate-500">
              {error || (isPl ? 'Generowanie...' : 'Generating...')}
            </div>
          )}
        </div>

        <div className="text-center space-y-0.5">
          <p className="text-base font-bold text-[var(--vs-text-primary)]">{displayName}</p>
          <p className="text-sm text-[var(--vs-text-muted)]">@{handle}</p>
        </div>

        <div className="w-full rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] p-3 flex items-start gap-2.5 text-xs text-[var(--vs-text-muted)]">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[var(--vs-accent)]" />
          <span>
            {isPrivate
              ? isPl
                ? 'Kod QR nie omija prywatności. Konto prywatne nadal wymaga Twojej akceptacji.'
                : 'QR codes never bypass privacy. Private accounts still require approval.'
              : isPl
                ? 'Link prowadzi bezpośrednio do Twojego publicznego profilu Vibely.'
                : 'This link directs straight to your Vibely profile with existing privacy rules.'}
          </span>
        </div>
      </div>
    </Modal>
  );
}
