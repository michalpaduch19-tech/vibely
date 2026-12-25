import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  MoreVertical,
  Share,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { Button, IconButton } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'topbar' | 'card' | 'pill';
}

export function PWAInstallButton({ variant = 'sidebar' }: PWAInstallButtonProps) {
  const { t } = useLanguage();
  const {
    canPromptInstall,
    showIOSGuideOption,
    showAndroidGuideOption,
    showInstallGuideOption,
    isInstalled,
    isIOS,
    isIOSSafari,
    isInstalling,
    promptInstall,
  } = usePWAInstall();
  const [guideModalOpen, setGuideModalOpen] = useState(false);

  const handleAction = () => {
    if (canPromptInstall) {
      void promptInstall();
    } else if (showInstallGuideOption || variant === 'card') {
      setGuideModalOpen(true);
    }
  };

  if (variant === 'card') {
    return (
      <>
        <div className="p-4 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <h4 className="text-sm font-semibold text-[var(--vs-ink)]">
                    {t.pwa.cardTitle}
                  </h4>
                  <span className="text-[11px] font-medium text-[var(--vs-accent-ink)]">
                    {t.pwa.platformSupportLabel}
                  </span>
                </div>
                <p className="text-xs text-[var(--vs-ink-secondary)] leading-relaxed">
                  {isInstalled
                    ? t.pwa.installedDesc
                    : canPromptInstall || showInstallGuideOption
                    ? t.pwa.installReadyDesc
                    : t.pwa.browserHintDesc}
                </p>
              </div>
            </div>

            {isInstalled ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-xs font-semibold text-emerald-700 dark:text-[#6EE7B7] shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                {t.pwa.installedBadge}
              </span>
            ) : (canPromptInstall || showInstallGuideOption) ? (
              <Button
                size="sm"
                leftIcon={<Download className="w-3.5 h-3.5" />}
                isLoading={isInstalling}
                onClick={handleAction}
              >
                {t.pwa.installBtn}
              </Button>
            ) : null}
          </div>

          <div className="pt-2.5 border-t border-[var(--vs-border)] flex items-start gap-2 text-xs text-[var(--vs-ink-muted)] leading-relaxed">
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#0F766E] dark:text-[#6EE7B7] mt-0.5" aria-hidden="true" />
            <span>{t.pwa.safeOfflineHonestyNote}</span>
          </div>
        </div>

        <MobileInstallModal
          isOpen={guideModalOpen}
          onClose={() => setGuideModalOpen(false)}
          mode={isIOS ? 'ios' : 'android'}
          isIOSSafari={isIOSSafari}
        />
      </>
    );
  }

  // In standalone or when neither native prompt nor mobile guide applies, stay hidden
  if (isInstalled || (!canPromptInstall && !showIOSGuideOption && !showAndroidGuideOption)) {
    return null;
  }

  if (variant === 'pill') {
    return (
      <>
        <button
          type="button"
          onClick={handleAction}
          disabled={isInstalling}
          className="min-h-[40px] px-4 py-1.5 rounded-full inline-flex items-center gap-2 text-xs font-semibold text-[var(--vs-ink)] bg-[var(--vs-surface)] hover:bg-[var(--vs-surface-hover)] border border-[var(--vs-border-strong)] shadow-xs transition-all active:scale-97 cursor-pointer disabled:opacity-60"
        >
          <Smartphone className="w-3.5 h-3.5 text-[var(--vs-accent-ink)] shrink-0" aria-hidden="true" />
          <span>{t.pwa.installBtn}</span>
          <span className="text-[11px] font-medium text-[var(--vs-ink-muted)]" aria-hidden="true">
            · {t.pwa.platformSupportLabel}
          </span>
        </button>
        <MobileInstallModal
          isOpen={guideModalOpen}
          onClose={() => setGuideModalOpen(false)}
          mode={isIOS ? 'ios' : 'android'}
          isIOSSafari={isIOSSafari}
        />
      </>
    );
  }

  if (variant === 'topbar') {
    return (
      <>
        <IconButton label={t.pwa.installBtn} onClick={handleAction} disabled={isInstalling}>
          <Download className="w-4 h-4" />
        </IconButton>
        <MobileInstallModal
          isOpen={guideModalOpen}
          onClose={() => setGuideModalOpen(false)}
          mode={isIOS ? 'ios' : 'android'}
          isIOSSafari={isIOSSafari}
        />
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleAction}
        disabled={isInstalling}
        title={t.pwa.installBtn}
        aria-label={t.pwa.installBtn}
        className="w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-center lg:justify-between gap-2 text-xs font-semibold text-[var(--vs-accent-ink)] bg-[var(--vs-accent-soft)] hover:brightness-105 border border-[var(--vs-accent)]/25 transition-colors cursor-pointer disabled:opacity-60"
      >
        <span className="hidden lg:inline truncate">{t.pwa.installBtn}</span>
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
      </button>
      <MobileInstallModal
        isOpen={guideModalOpen}
        onClose={() => setGuideModalOpen(false)}
        mode={isIOS ? 'ios' : 'android'}
        isIOSSafari={isIOSSafari}
      />
    </>
  );
}

function MobileInstallModal({
  isOpen,
  onClose,
  mode,
  isIOSSafari,
}: {
  isOpen: boolean;
  onClose: () => void;
  mode: 'ios' | 'android';
  isIOSSafari: boolean;
}) {
  const { t } = useLanguage();
  const isIOS = mode === 'ios';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isIOS ? t.pwa.iosTitle : t.pwa.androidGuideTitle}
      description={isIOS ? t.pwa.iosDesc : t.pwa.androidGuideDesc}
      footer={
        <Button onClick={onClose} size="sm">
          {t.common.close}
        </Button>
      }
    >
      {isIOS ? (
        <div className="space-y-3">
          {!isIOSSafari && (
            <p className="p-3 rounded-xl bg-[var(--vs-accent-soft)] border border-[var(--vs-accent)]/25 text-xs text-[var(--vs-ink)] leading-relaxed">
              {t.pwa.iosSafariNote}
            </p>
          )}
          <ol className="space-y-3 text-sm text-[var(--vs-ink-secondary)]">
            <li className="flex items-start gap-3 p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
              <span className="w-6 h-6 rounded-lg bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] font-bold text-xs flex items-center justify-center shrink-0">
                1
              </span>
              <span className="inline-flex items-center gap-1.5 flex-wrap">
                {t.pwa.iosStep1}
                <Share className="w-4 h-4 text-[var(--vs-accent-ink)] inline" aria-hidden="true" />
              </span>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
              <span className="w-6 h-6 rounded-lg bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] font-bold text-xs flex items-center justify-center shrink-0">
                2
              </span>
              <span>{t.pwa.iosStep2}</span>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
              <span className="w-6 h-6 rounded-lg bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] font-bold text-xs flex items-center justify-center shrink-0">
                3
              </span>
              <span>{t.pwa.iosStep3}</span>
            </li>
          </ol>
        </div>
      ) : (
        <ol className="space-y-3 text-sm text-[var(--vs-ink-secondary)]">
          <li className="flex items-start gap-3 p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
            <span className="w-6 h-6 rounded-lg bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] font-bold text-xs flex items-center justify-center shrink-0">
              1
            </span>
            <span className="inline-flex items-center gap-1.5 flex-wrap">
              {t.pwa.androidStep1}
              <MoreVertical className="w-4 h-4 text-[var(--vs-accent-ink)] inline" aria-hidden="true" />
            </span>
          </li>
          <li className="flex items-start gap-3 p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
            <span className="w-6 h-6 rounded-lg bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] font-bold text-xs flex items-center justify-center shrink-0">
              2
            </span>
            <span>{t.pwa.androidStep2}</span>
          </li>
        </ol>
      )}
    </Modal>
  );
}
