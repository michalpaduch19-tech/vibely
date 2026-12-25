import React, { useState } from 'react';
import { MailCheck, RefreshCw, Send } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { isAccountVerified } from '../../services/firebase/authService';
import { Button } from '../ui/Button';

export function EmailVerificationBanner() {
  const { t } = useLanguage();
  const { firebaseUser, resendVerification, refreshEmailVerification } = useWorkspace();
  const [isSending, setIsSending] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  if (!firebaseUser || isAccountVerified(firebaseUser) || !firebaseUser.email) {
    return null;
  }

  const handleResend = async () => {
    setIsSending(true);
    try {
      await resendVerification();
    } finally {
      setIsSending(false);
    }
  };

  const handleCheck = async () => {
    setIsChecking(true);
    try {
      await refreshEmailVerification();
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div
      role="status"
      className="mb-5 p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 dark:bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
          <MailCheck className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
            {t.verification.bannerTitle}
          </p>
          <p className="text-xs text-[#465473] dark:text-[#9FB0CF] mt-0.5 leading-relaxed">
            {t.verification.bannerDesc}{' '}
            {firebaseUser.email && (
              <span className="font-medium text-[#0C1224] dark:text-[#F1F5FB]">
                ({firebaseUser.email})
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <Button
          size="sm"
          variant="secondary"
          leftIcon={<Send className="w-3.5 h-3.5" />}
          isLoading={isSending}
          onClick={() => void handleResend()}
        >
          {t.verification.resendBtn}
        </Button>
        <Button
          size="sm"
          variant="primary"
          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          isLoading={isChecking}
          onClick={() => void handleCheck()}
        >
          {t.verification.checkBtn}
        </Button>
      </div>
    </div>
  );
}
