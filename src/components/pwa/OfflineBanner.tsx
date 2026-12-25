import React, { useEffect, useState } from 'react';
import { RefreshCw, WifiOff, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { Button, IconButton } from '../ui/Button';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  const { t } = useLanguage();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      setDismissed(false);
    }
  }, [isOnline]);

  if (isOnline || dismissed) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-40 border-b border-amber-500/35 bg-amber-500/12 dark:bg-[#19140a]/95 backdrop-blur-md px-4 py-2.5 text-xs text-[var(--vs-ink)]"
    >
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <WifiOff
            className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5 sm:mt-0"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <span className="font-semibold text-[var(--vs-ink)]">
              {t.pwa.offlineBannerTitle}
            </span>{' '}
            <span className="text-[var(--vs-ink-secondary)]">
              {t.pwa.offlineBannerDesc}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            onClick={() => window.location.reload()}
          >
            {t.common.retry}
          </Button>
          <IconButton
            size="sm"
            label={t.common.closeNotification}
            onClick={() => setDismissed(true)}
          >
            <X className="w-4 h-4" />
          </IconButton>
        </div>
      </div>
    </div>
  );
}
