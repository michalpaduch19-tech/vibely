import React, { useEffect, useRef, useState } from 'react';
import { ConfirmationResult, RecaptchaVerifier } from 'firebase/auth';
import { AlertTriangle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  clearPhoneRecaptchaVerifier,
  createPhoneRecaptchaVerifier,
  getAuthProviderType,
  isPhoneSessionRecent,
  mapFirebaseAuthError,
  sendPhoneReauthOtp,
} from '../../services/firebase/authService';
import { Button } from '../ui/Button';
import { Input } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface AccountDeletionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AccountDeletionModal({ isOpen, onClose }: AccountDeletionModalProps) {
  const { language, t, format } = useLanguage();
  const { profile, firebaseUser, deleteAccount } = useWorkspace();

  const [confirmHandle, setConfirmHandle] = useState('');
  const [password, setPassword] = useState('');
  const [phoneReauthNeeded, setPhoneReauthNeeded] = useState(false);
  const [phoneConfirmResult, setPhoneConfirmResult] = useState<ConfirmationResult | null>(null);
  const [phoneCode, setPhoneCode] = useState('');
  const [isSendingSms, setIsSendingSms] = useState(false);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const providerType = getAuthProviderType(firebaseUser);
  const expectedHandle = profile?.handle ?? '';
  const phoneSessionIsFresh = providerType === 'phone' && isPhoneSessionRecent(firebaseUser);

  useEffect(() => {
    if (isOpen) {
      setConfirmHandle('');
      setPassword('');
      setPhoneReauthNeeded(providerType === 'phone' && !isPhoneSessionRecent(firebaseUser));
      setPhoneConfirmResult(null);
      setPhoneCode('');
      setError(null);
      clearPhoneRecaptchaVerifier(recaptchaRef.current, 'vs-delete-phone-recaptcha');
      recaptchaRef.current = null;
    } else {
      clearPhoneRecaptchaVerifier(recaptchaRef.current, 'vs-delete-phone-recaptcha');
      recaptchaRef.current = null;
    }
  }, [firebaseUser, isOpen, providerType]);

  const handleSendPhoneReauth = async () => {
    setError(null);
    setIsSendingSms(true);
    try {
      clearPhoneRecaptchaVerifier(recaptchaRef.current, 'vs-delete-phone-recaptcha');
      const verifier = createPhoneRecaptchaVerifier('vs-delete-phone-recaptcha', 'normal');
      recaptchaRef.current = verifier;
      const result = await sendPhoneReauthOtp(verifier);
      setPhoneConfirmResult(result);
      setPhoneCode('');
    } catch (err) {
      clearPhoneRecaptchaVerifier(recaptchaRef.current, 'vs-delete-phone-recaptcha');
      recaptchaRef.current = null;
      setError(mapFirebaseAuthError(err, language, 'phone'));
    } finally {
      setIsSendingSms(false);
    }
  };

  const handleConfirmDelete = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (
      expectedHandle &&
      confirmHandle.trim().replace(/^@+/, '').toLowerCase() !== expectedHandle.toLowerCase()
    ) {
      setError(t.accountDeletion.handleMismatch);
      return;
    }

    if (providerType === 'password' && !password) {
      setError(t.accountDeletion.passwordRequired);
      return;
    }

    if (providerType === 'phone' && !phoneSessionIsFresh && !phoneConfirmResult) {
      setPhoneReauthNeeded(true);
      setError(t.errors.authRequiresRecentLogin);
      return;
    }

    setIsDeleting(true);
    try {
      let phoneReauthConfirmed = false;
      if (providerType === 'phone' && phoneConfirmResult) {
        if (!/^\d{6}$/.test(phoneCode.trim())) {
          setError(t.authModal.validationSmsCode);
          setIsDeleting(false);
          return;
        }
        await phoneConfirmResult.confirm(phoneCode.trim());
        clearPhoneRecaptchaVerifier(recaptchaRef.current, 'vs-delete-phone-recaptcha');
        recaptchaRef.current = null;
        phoneReauthConfirmed = true;
      }

      await deleteAccount(
        providerType === 'password' ? password : undefined,
        phoneReauthConfirmed
      );
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : mapFirebaseAuthError(err, language, providerType);
      if (providerType === 'phone' && msg === t.errors.authRequiresRecentLogin) {
        setPhoneReauthNeeded(true);
      }
      setError(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t.accountDeletion.title}
      description={t.accountDeletion.description}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isDeleting || isSendingSms}>
            {t.accountDeletion.cancel}
          </Button>
          <Button
            type="submit"
            form="vs-delete-account-form"
            variant="danger"
            isLoading={isDeleting}
          >
            {providerType === 'google' || providerType === 'apple'
              ? t.accountDeletion.confirmGoogleBtn
              : t.accountDeletion.confirmBtn}
          </Button>
        </>
      }
    >
      <form id="vs-delete-account-form" onSubmit={handleConfirmDelete} className="space-y-4">
        <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs text-[#28334E] dark:text-[#D7E0F2] leading-relaxed">
            <p className="font-semibold text-rose-700 dark:text-rose-300">
              {t.accountDeletion.warningTitle}
            </p>
            <ul className="list-disc list-inside space-y-0.5 text-[#465473] dark:text-[#9FB0CF]">
              <li>{t.accountDeletion.itemProfile}</li>
              <li>{t.accountDeletion.itemUsername}</li>
              <li>{t.accountDeletion.itemContent}</li>
              <li>{t.accountDeletion.itemAuth}</li>
            </ul>
          </div>
        </div>

        {expectedHandle && (
          <Input
            id="delete-confirm-handle"
            label={format(t.accountDeletion.handlePrompt, { handle: expectedHandle })}
            placeholder={expectedHandle}
            value={confirmHandle}
            onChange={(e) => {
              setConfirmHandle(e.target.value);
              if (error) setError(null);
            }}
          />
        )}

        {providerType === 'password' ? (
          <Input
            id="delete-confirm-password"
            type="password"
            label={t.accountDeletion.passwordLabel}
            placeholder="••••••••"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError(null);
            }}
          />
        ) : providerType === 'phone' ? (
          <div className="space-y-3">
            <p className="text-xs text-[#465473] dark:text-[#9FB0CF]">
              {t.accountDeletion.phoneReauthHint}
            </p>
            {phoneReauthNeeded && (
              <div className="p-3 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.14)] space-y-3">
                {!phoneConfirmResult ? (
                  <>
                    <div
                      id="vs-delete-phone-recaptcha"
                      className="min-h-[78px] flex items-center justify-center overflow-x-auto"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      isLoading={isSendingSms}
                      onClick={() => void handleSendPhoneReauth()}
                    >
                      {t.authModal.phoneSendCodeBtn}
                    </Button>
                  </>
                ) : (
                  <div className="space-y-2">
                    <Input
                      id="delete-phone-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      label={t.authModal.phoneCodeLabel}
                      placeholder="123456"
                      value={phoneCode}
                      onChange={(e) => {
                        setPhoneCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (error) setError(null);
                      }}
                    />
                    <button
                      type="button"
                      disabled={isSendingSms}
                      onClick={() => {
                        setPhoneConfirmResult(null);
                        setPhoneCode('');
                        clearPhoneRecaptchaVerifier(
                          recaptchaRef.current,
                          'vs-delete-phone-recaptcha'
                        );
                        recaptchaRef.current = null;
                      }}
                      className="text-xs font-medium text-[#5B37EB] dark:text-[#B8A9FF] hover:underline cursor-pointer"
                    >
                      {t.authModal.phoneResendCodeBtn ?? t.authModal.phoneSendCodeBtn}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-[#465473] dark:text-[#9FB0CF]">
            {t.accountDeletion.googleReauthHint}
          </p>
        )}

        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
