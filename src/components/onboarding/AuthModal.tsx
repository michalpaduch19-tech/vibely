import React, { useEffect, useRef, useState } from 'react';
import { ConfirmationResult, RecaptchaVerifier } from 'firebase/auth';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  Phone,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { AppLanguage, useLanguage } from '../../context/LanguageContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  clearPhoneRecaptchaVerifier,
  createPhoneRecaptchaVerifier,
  getAuthProviderType,
  mapFirebaseAuthError,
} from '../../services/firebase/authService';
import { isFirebaseConfigured } from '../../services/firebase/client';
import {
  checkUsernameAvailability,
  isValidHandleFormat,
  normalizeHandle,
} from '../../services/repositories/firebaseRepository';
import {
  AvatarPresetId,
  LANGUAGE_NATIVE_LABELS,
  SUPPORTED_LANGUAGES,
  VibeMood,
} from '../../types/vibe';
import { VibeLogo } from '../brand/VibeLogo';
import { LegalDocType, LegalModal } from '../legal/LegalModal';
import { AvatarPicker } from '../ui/AvatarPicker';
import { Button } from '../ui/Button';
import { Input, SegmentedControl, Select } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

export type AuthModalMode = 'create' | 'login' | 'reset' | 'complete-google' | null;
type AuthChannel = 'email' | 'phone';

interface AuthModalProps {
  mode: AuthModalMode;
  initialChannel?: AuthChannel;
  onClose: () => void;
  onSwitchMode: (next: Exclude<AuthModalMode, null>) => void;
}

type HandleStatus = 'idle' | 'invalid' | 'checking' | 'available' | 'taken';

function calculateAgeFromBirthDate(birthDateStr: string): number | null {
  if (!birthDateStr) return null;
  const dob = new Date(`${birthDateStr}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age;
}

function formatPhoneInputToE164(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  let cleaned = trimmed.replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('00')) {
    cleaned = `+${cleaned.slice(2).replace(/\+/g, '')}`;
  } else if (cleaned.startsWith('+')) {
    cleaned = `+${cleaned.slice(1).replace(/\+/g, '')}`;
  } else {
    const digits = cleaned.replace(/\+/g, '');
    if (/^\d{9}$/.test(digits)) {
      cleaned = `+48${digits}`;
    } else if (/^0\d{9}$/.test(digits)) {
      cleaned = `+48${digits.slice(1)}`;
    } else if (/^48\d{9}$/.test(digits)) {
      cleaned = `+${digits}`;
    } else {
      cleaned = `+${digits}`;
    }
  }
  return cleaned;
}

export function AuthModal({
  mode,
  initialChannel = 'email',
  onClose,
  onSwitchMode,
}: AuthModalProps) {
  const { language, setLanguage, t, format } = useLanguage();
  const {
    firebaseUser,
    registerAccount,
    loginAccount,
    loginGoogle,
    loginApple,
    sendPhoneVerificationCode,
    confirmPhoneVerificationCode,
    completeGoogleOnboarding,
    sendResetPassword,
    logout,
  } = useWorkspace();

  const [authChannel, setAuthChannel] = useState<AuthChannel>(initialChannel);
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [handleStatus, setHandleStatus] = useState<HandleStatus>('idle');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [birthDate, setBirthDate] = useState('');
  const preferredMood: VibeMood = 'Chill';
  const [avatarPreset, setAvatarPreset] = useState<AvatarPresetId>('orbital-violet');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);

  // Phone OTP Auth state
  const [phoneNumber, setPhoneNumber] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [phoneConfirmation, setPhoneConfirmation] = useState<ConfirmationResult | null>(null);
  const [isSendingSms, setIsSendingSms] = useState(false);
  const [resendCooldownSec, setResendCooldownSec] = useState(0);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isAppleLoading, setIsAppleLoading] = useState(false);

  // Reset transient state & clear reCAPTCHA when modal mode or channel changes
  useEffect(() => {
    setError(null);
    setResetSent(false);
    setShowPassword(false);
    setPhoneConfirmation(null);
    setSmsCode('');
    setResendCooldownSec(0);
    clearPhoneRecaptchaVerifier(recaptchaRef.current, 'vs-phone-recaptcha-container');
    recaptchaRef.current = null;

    if (mode === 'reset') {
      setAuthChannel('email');
    } else if (mode === 'login' || mode === 'create') {
      setAuthChannel(initialChannel);
    }

    if (mode === 'complete-google' && firebaseUser) {
      const explicitName = firebaseUser.displayName?.trim() || '';
      const baseName = explicitName
        ? explicitName
        : firebaseUser.phoneNumber
        ? `Vibe ${firebaseUser.phoneNumber.slice(-4)}`
        : t.profile.defaultCreatorName;
      const emailPrefix = firebaseUser.email?.split('@')[0]?.trim() || '';
      const suggestedRaw =
        emailPrefix ||
        (firebaseUser.phoneNumber
          ? `vibe_${firebaseUser.phoneNumber.slice(-6)}`
          : explicitName || `vibe_${firebaseUser.uid.slice(0, 6).toLowerCase()}`);
      const suggested = normalizeHandle(suggestedRaw).slice(0, 24);
      setDisplayName(baseName.slice(0, 60));
      setHandle(
        suggested.length >= 3
          ? suggested
          : `vibe_${firebaseUser.uid.slice(0, 6).toLowerCase()}`
      );
      setTermsAccepted(false);
      setBirthDate('');
    }
  }, [firebaseUser, initialChannel, mode, t.profile.defaultCreatorName]);

  useEffect(() => {
    if (resendCooldownSec <= 0) return;
    const id = window.setInterval(() => {
      setResendCooldownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendCooldownSec]);

  useEffect(() => {
    return () => {
      clearPhoneRecaptchaVerifier(recaptchaRef.current, 'vs-phone-recaptcha-container');
      recaptchaRef.current = null;
    };
  }, []);

  // Real-time debounced username uniqueness check
  useEffect(() => {
    if (mode !== 'create' && mode !== 'complete-google') {
      setHandleStatus('idle');
      return;
    }
    const normalized = normalizeHandle(handle);
    if (!normalized) {
      setHandleStatus('idle');
      return;
    }
    if (!isValidHandleFormat(normalized)) {
      setHandleStatus('invalid');
      return;
    }

    let cancelled = false;
    setHandleStatus('checking');
    const timer = window.setTimeout(() => {
      void checkUsernameAvailability(normalized)
        .then((res) => {
          if (cancelled) return;
          if (!res.valid) {
            setHandleStatus('invalid');
          } else {
            setHandleStatus(res.available ? 'available' : 'taken');
          }
        })
        .catch(() => {
          if (!cancelled) setHandleStatus('idle');
        });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [handle, mode]);

  if (!mode) return null;

  const isCreate = mode === 'create';
  const isLogin = mode === 'login';
  const isReset = mode === 'reset';
  const isCompleteGoogle = mode === 'complete-google';
  const isPhoneMode = (isCreate || isLogin) && authChannel === 'phone';

  const handleGoogleAuth = async () => {
    setError(null);
    setIsGoogleLoading(true);
    try {
      const result = await loginGoogle();
      if (result.redirected) return;
      if (result.needsOnboarding) {
        onSwitchMode('complete-google');
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authModal.firebaseMissingConfig);
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleAppleAuth = async () => {
    setError(null);
    setIsAppleLoading(true);
    try {
      const result = await loginApple();
      if (result.redirected) return;
      if (result.needsOnboarding) {
        onSwitchMode('complete-google');
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authModal.firebaseMissingConfig);
    } finally {
      setIsAppleLoading(false);
    }
  };

  const handleSendSmsCode = async () => {
    setError(null);
    const e164 = formatPhoneInputToE164(phoneNumber);
    if (!/^\+[1-9]\d{6,14}$/.test(e164)) {
      setError(t.authModal.validationPhone);
      return;
    }

    setIsSendingSms(true);
    try {
      clearPhoneRecaptchaVerifier(recaptchaRef.current, 'vs-phone-recaptcha-container');
      const verifier = createPhoneRecaptchaVerifier('vs-phone-recaptcha-container', 'normal');
      recaptchaRef.current = verifier;
      const result = await sendPhoneVerificationCode(e164, verifier);
      setPhoneConfirmation(result);
      setSmsCode('');
      setResendCooldownSec(30);
    } catch (err) {
      clearPhoneRecaptchaVerifier(recaptchaRef.current, 'vs-phone-recaptcha-container');
      recaptchaRef.current = null;
      setError(mapFirebaseAuthError(err, language, 'phone'));
    } finally {
      setIsSendingSms(false);
    }
  };

  const validateProfileCreationFields = (): string | null => {
    if (displayName.trim().length < 2) {
      return t.authModal.validationName;
    }
    const normalized = normalizeHandle(handle);
    if (!isValidHandleFormat(normalized)) {
      return t.authModal.validationHandle;
    }
    if (handleStatus === 'taken') {
      return t.authModal.validationHandleTaken;
    }
    if (!birthDate) {
      return t.authModal.validationBirthDateMissing;
    }
    const age = calculateAgeFromBirthDate(birthDate);
    if (age === null || age < 16) {
      return t.authModal.validationAgeTooYoung;
    }
    if (!termsAccepted) {
      return t.authModal.validationTermsRequired;
    }
    return null;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!isFirebaseConfigured) {
      setError(t.authModal.firebaseMissingConfig);
      return;
    }

    if (isPhoneMode) {
      if (!phoneConfirmation) {
        await handleSendSmsCode();
        return;
      }
      if (!/^\d{6}$/.test(smsCode.trim())) {
        setError(t.authModal.validationSmsCode);
        return;
      }
      setIsSubmitting(true);
      try {
        const res = await confirmPhoneVerificationCode(phoneConfirmation, smsCode);
        clearPhoneRecaptchaVerifier(recaptchaRef.current, 'vs-phone-recaptcha-container');
        recaptchaRef.current = null;
        if (res.needsOnboarding) {
          onSwitchMode('complete-google');
        } else {
          onClose();
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : t.authModal.genericLoginError);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (isReset) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError(t.authModal.validationEmail);
        return;
      }
      setIsSubmitting(true);
      try {
        await sendResetPassword(email);
        setResetSent(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : t.authModal.genericResetError);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (isLogin) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError(t.authModal.validationEmail);
        return;
      }
      if (password.length < 6) {
        setError(t.authModal.validationPasswordLength);
        return;
      }
      setIsSubmitting(true);
      try {
        await loginAccount(email, password);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.authModal.genericLoginError);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (isCreate) {
      const profileError = validateProfileCreationFields();
      if (profileError) {
        setError(profileError);
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError(t.authModal.validationEmail);
        return;
      }
      if (password.length < 8) {
        setError(t.authModal.validationPasswordLength);
        return;
      }
      if (password !== confirmPassword) {
        setError(t.authModal.validationPasswordMismatch);
        return;
      }

      setIsSubmitting(true);
      try {
        const availability = await checkUsernameAvailability(handle);
        if (!availability.valid) {
          setError(t.authModal.validationHandle);
          return;
        }
        if (!availability.available) {
          setHandleStatus('taken');
          setError(t.authModal.validationHandleTaken);
          return;
        }

        await registerAccount({
          email,
          password,
          displayName,
          handle: availability.normalized,
          preferredMood,
          avatarPreset,
          language,
          ageConfirmed: true,
        });
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.authModal.genericRegisterError);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (isCompleteGoogle) {
      const profileError = validateProfileCreationFields();
      if (profileError) {
        setError(profileError);
        return;
      }

      setIsSubmitting(true);
      try {
        const availability = await checkUsernameAvailability(handle);
        if (!availability.valid) {
          setError(t.authModal.validationHandle);
          return;
        }
        if (!availability.available) {
          setHandleStatus('taken');
          setError(t.authModal.validationHandleTaken);
          return;
        }

        await completeGoogleOnboarding({
          displayName,
          handle: availability.normalized,
          preferredMood,
          avatarPreset,
          language,
          ageConfirmed: true,
        });
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.authModal.genericGoogleCompleteError);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const onboardingProvider = isCompleteGoogle ? getAuthProviderType(firebaseUser) : 'other';
  const normalizedPhonePreview = formatPhoneInputToE164(phoneNumber);

  const title = isCreate
    ? t.authModal.createTitle
    : isLogin
    ? t.authModal.loginTitle
    : isReset
    ? t.authModal.resetTitle
    : t.authModal.completeGoogleTitle;

  const description = isCreate
    ? t.authModal.createDesc
    : isLogin
    ? t.authModal.loginDesc
    : isReset
    ? t.authModal.resetDesc
    : onboardingProvider === 'apple'
    ? t.authModal.completeAppleDesc || t.authModal.completeGoogleDesc
    : onboardingProvider === 'phone'
    ? t.authModal.completePhoneDesc || t.authModal.completeGoogleDesc
    : t.authModal.completeGoogleDesc;

  const todayIsoDate = new Date().toISOString().split('T')[0];

  const primarySubmitLabel = isPhoneMode
    ? phoneConfirmation
      ? t.authModal.phoneVerifyBtn
      : t.authModal.phoneSendCodeBtn
    : isCreate
    ? t.authModal.submitCreate
    : isLogin
    ? t.authModal.submitLogin
    : isReset
    ? t.authModal.submitReset
    : t.authModal.submitGoogleComplete;

  return (
    <>
      <Modal
        isOpen={Boolean(mode)}
        onClose={isCompleteGoogle ? () => void logout() : onClose}
        title={title}
        description={description}
        footer={
          <>
            {isCompleteGoogle ? (
              <Button variant="ghost" onClick={() => void logout()} disabled={isSubmitting}>
                {t.authModal.cancel}
              </Button>
            ) : (
              <Button variant="ghost" onClick={onClose} disabled={isSubmitting || isSendingSms}>
                {t.authModal.cancel}
              </Button>
            )}

            {!(isReset && resetSent) && (
              <Button
                type="submit"
                form="vs-firebase-auth-form"
                isLoading={isSubmitting || isSendingSms}
              >
                {primarySubmitLabel}
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#DCE3F0] dark:border-[rgba(184,169,255,0.12)]">
            <VibeLogo variant="lockup" size={32} showSlogan />
            {isReset && (
              <button
                type="button"
                onClick={() => onSwitchMode('login')}
                className="text-xs font-medium text-[#5B37EB] dark:text-[#B8A9FF] hover:underline whitespace-nowrap cursor-pointer"
              >
                {t.authModal.backToLogin}
              </button>
            )}
          </div>

          {/* Social & Quick Auth Providers (Google + Apple) and Email / Phone Switch */}
          {(isCreate || isLogin) && isFirebaseConfigured && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Button
                  fullWidth
                  variant="secondary"
                  isLoading={isGoogleLoading}
                  disabled={isAppleLoading || isSubmitting || isSendingSms}
                  leftIcon={<ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-[#6EE7B7]" />}
                  onClick={() => void handleGoogleAuth()}
                >
                  {t.authModal.googleCta}
                </Button>
                <Button
                  fullWidth
                  variant="secondary"
                  isLoading={isAppleLoading}
                  disabled={isGoogleLoading || isSubmitting || isSendingSms}
                  leftIcon={
                    <svg
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      className="w-4 h-4 fill-current text-[#0C1224] dark:text-[#F1F5FB]"
                    >
                      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
                    </svg>
                  }
                  onClick={() => void handleAppleAuth()}
                >
                  {t.authModal.appleCta}
                </Button>
              </div>

              <div className="relative flex items-center justify-center">
                <div className="border-t border-[#DCE3F0] dark:border-[rgba(184,169,255,0.14)] w-full" />
                <span className="px-3 bg-white dark:bg-[#101627] text-[11px] font-medium text-[#687696] dark:text-[#8E9EBE] whitespace-nowrap">
                  {t.authModal.orEmailOrPhoneDivider}
                </span>
                <div className="border-t border-[#DCE3F0] dark:border-[rgba(184,169,255,0.14)] w-full" />
              </div>

              <SegmentedControl<AuthChannel>
                ariaLabel={t.authModal.authMethodLabel}
                value={authChannel}
                onChange={(next) => {
                  setAuthChannel(next);
                  setError(null);
                  setPhoneConfirmation(null);
                  setSmsCode('');
                  clearPhoneRecaptchaVerifier(
                    recaptchaRef.current,
                    'vs-phone-recaptcha-container'
                  );
                  recaptchaRef.current = null;
                }}
                className="w-full justify-between"
                options={[
                  { value: 'email', label: t.authModal.methodEmail },
                  { value: 'phone', label: t.authModal.methodPhone },
                ]}
              />
            </div>
          )}

          {isCompleteGoogle && firebaseUser && (
            <div className="p-3 rounded-xl bg-[#EEF2FA] dark:bg-[#151D33] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.14)] flex items-center gap-2.5 text-xs text-[#28334E] dark:text-[#D7E0F2]">
              {firebaseUser.phoneNumber ? (
                <Smartphone className="w-4 h-4 text-[#0F766E] dark:text-[#6EE7B7] shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#5B37EB] dark:text-[#B8A9FF] shrink-0" />
              )}
              <span className="truncate">
                {firebaseUser.phoneNumber || firebaseUser.email || firebaseUser.uid}
              </span>
            </div>
          )}

          {isReset && resetSent ? (
            <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-[#6EE7B7]">
                <MailCheck className="w-4 h-4 shrink-0" />
                <span>{t.authModal.resetSuccessTitle}</span>
              </div>
              <p className="text-xs text-[#465473] dark:text-[#9FB0CF] leading-relaxed">
                {t.authModal.resetSuccessDesc}
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onSwitchMode('login')}
              >
                {t.authModal.backToLogin}
              </Button>
            </div>
          ) : (
            <form id="vs-firebase-auth-form" onSubmit={handleSubmit} className="space-y-4">
              {isPhoneMode && (
                <div className="space-y-3.5">
                  {!phoneConfirmation ? (
                    <div className="space-y-1.5">
                      <Input
                        id="auth-phone-number"
                        type="tel"
                        autoComplete="tel"
                        label={t.authModal.phoneLabel}
                        placeholder={t.authModal.phonePlaceholder}
                        hint={t.authModal.phoneHint}
                        value={phoneNumber}
                        onChange={(e) => {
                          setPhoneNumber(e.target.value);
                          if (error) setError(null);
                        }}
                        required
                      />
                      {normalizedPhonePreview.length >= 4 && (
                        <p className="text-[11px] font-medium text-[#5B37EB] dark:text-[#B8A9FF]">
                          {format(
                            t.authModal.phoneNormalizedPreview || 'Numer do weryfikacji: {{phone}}',
                            { phone: normalizedPhonePreview }
                          )}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2 text-xs text-emerald-700 dark:text-[#6EE7B7]">
                        <span>
                          {format(t.authModal.phoneCodeSentHint, {
                            phone: normalizedPhonePreview,
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPhoneConfirmation(null);
                            setSmsCode('');
                            setResendCooldownSec(0);
                            setError(null);
                            clearPhoneRecaptchaVerifier(
                              recaptchaRef.current,
                              'vs-phone-recaptcha-container'
                            );
                            recaptchaRef.current = null;
                          }}
                          className="font-semibold underline whitespace-nowrap cursor-pointer"
                        >
                          {t.authModal.phoneChangeBtn}
                        </button>
                      </div>
                      <Input
                        id="auth-phone-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        label={t.authModal.phoneCodeLabel}
                        placeholder="123456"
                        value={smsCode}
                        onChange={(e) => {
                          setSmsCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                          if (error) setError(null);
                        }}
                        required
                      />
                      <div className="flex items-center justify-end">
                        <button
                          type="button"
                          disabled={isSendingSms || resendCooldownSec > 0}
                          onClick={() => void handleSendSmsCode()}
                          className="text-xs font-semibold text-[#5B37EB] dark:text-[#B8A9FF] hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                        >
                          {resendCooldownSec > 0
                            ? format(
                                t.authModal.phoneResendCooldown ||
                                  'Wyślij ponownie za {{seconds}}s',
                                { seconds: resendCooldownSec }
                              )
                            : t.authModal.phoneResendCodeBtn || 'Wyślij kod ponownie'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="p-3 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.14)] space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[#465473] dark:text-[#9FB0CF]">
                      <Phone className="w-3.5 h-3.5 text-[#5B37EB] dark:text-[#B8A9FF]" />
                      <span>{t.authModal.recaptchaLabel}</span>
                    </div>
                    <div
                      id="vs-phone-recaptcha-container"
                      className="min-h-[78px] flex items-center justify-center overflow-x-auto"
                    />
                  </div>
                </div>
              )}

              {((isCreate && !isPhoneMode) || isCompleteGoogle) && (
                <>
                  <Input
                    id="auth-display-name"
                    label={t.authModal.nameLabel}
                    placeholder={t.authModal.namePlaceholder}
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      if (error) setError(null);
                    }}
                    maxLength={60}
                    required
                  />

                  <div className="space-y-1.5">
                    <Input
                      id="auth-username"
                      label={t.authModal.handleLabel}
                      placeholder={t.authModal.handlePlaceholder}
                      value={handle}
                      onChange={(e) => {
                        setHandle(e.target.value.replace(/^@+/, '').toLowerCase());
                        if (error) setError(null);
                      }}
                      maxLength={28}
                      required
                    />
                    {handle.trim().length > 0 && (
                      <div className="flex items-center gap-1.5 text-[11px]">
                        {handleStatus === 'checking' && (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5B37EB] dark:text-[#B8A9FF]" />
                            <span className="text-[#687696] dark:text-[#8E9EBE]">
                              {t.authModal.handleChecking}
                            </span>
                          </>
                        )}
                        {handleStatus === 'available' && (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-[#6EE7B7]" />
                            <span className="text-emerald-700 dark:text-[#6EE7B7]">
                              {format(t.authModal.handleAvailable, {
                                handle: normalizeHandle(handle),
                              })}
                            </span>
                          </>
                        )}
                        {handleStatus === 'taken' && (
                          <>
                            <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                            <span className="text-rose-600 dark:text-rose-400">
                              {t.authModal.handleTaken}
                            </span>
                          </>
                        )}
                        {handleStatus === 'invalid' && (
                          <>
                            <XCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            <span className="text-amber-700 dark:text-amber-300">
                              {t.authModal.handleInvalid}
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}

              {((!isPhoneMode && (isCreate || isLogin)) || isReset) && (
                <Input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  label={t.authModal.emailLabel}
                  placeholder={t.authModal.emailPlaceholder}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  required
                />
              )}

              {!isPhoneMode && (isCreate || isLogin) && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-medium text-[#465473] dark:text-[#9FB0CF]"
                    >
                      {t.authModal.passwordLabel}
                    </label>
                    {isLogin && (
                      <button
                        type="button"
                        onClick={() => onSwitchMode('reset')}
                        className="text-xs font-medium text-[#5B37EB] dark:text-[#B8A9FF] hover:underline cursor-pointer"
                      >
                        {t.authModal.forgotPassword}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={isCreate ? 'new-password' : 'current-password'}
                      placeholder={t.authModal.passwordPlaceholder}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      required
                      className="w-full min-h-[44px] px-3.5 pr-11 py-2.5 rounded-xl text-sm bg-[#F6F8FC] dark:bg-[#0B101E] text-[#0C1224] dark:text-[#F1F5FB] placeholder:text-[#687696] dark:placeholder:text-[#7081A3] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.16)] focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]/70 focus:border-transparent transition-shadow"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? t.authModal.hidePassword
                          : t.authModal.showPassword
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-[#687696] dark:text-[#8E9EBE] hover:text-[#0C1224] dark:hover:text-[#F1F5FB] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {!isPhoneMode && isCreate && (
                <Input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  label={t.authModal.confirmPasswordLabel}
                  placeholder={t.authModal.passwordPlaceholder}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  required
                />
              )}

              {((isCreate && !isPhoneMode) || isCompleteGoogle) && (
                <>
                  <Input
                    id="auth-birth-date"
                    type="date"
                    max={todayIsoDate}
                    label={t.authModal.birthDateLabel}
                    hint={t.authModal.ageRequirementNote}
                    value={birthDate}
                    onChange={(e) => {
                      setBirthDate(e.target.value);
                      if (error) setError(null);
                    }}
                    required
                  />

                  <AvatarPicker
                    displayName={displayName || handle || 'Vibe'}
                    selectedPreset={avatarPreset}
                    onSelectPreset={setAvatarPreset}
                    label={t.authModal.avatarLabel}
                  />

                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-language-select"
                      className="block text-xs font-medium text-[#465473] dark:text-[#9FB0CF]"
                    >
                      {t.authModal.languageLabel}
                    </label>
                    <Select
                      id="auth-language-select"
                      label=""
                      ariaLabel={t.authModal.languageLabel}
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                      options={SUPPORTED_LANGUAGES.map((code) => ({
                        value: code,
                        label: `${LANGUAGE_NATIVE_LABELS[code]} (${t.languageNames[code]})`,
                      }))}
                    />
                  </div>

                  <label className="flex items-start gap-3 p-3 rounded-xl bg-[#EEF2FA] dark:bg-[#151D33] border border-[#DCE3F0] dark:border-[rgba(184,169,255,0.14)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => {
                        setTermsAccepted(e.target.checked);
                        if (error) setError(null);
                      }}
                      className="mt-0.5 w-4 h-4 rounded accent-[#6D4AFF] cursor-pointer shrink-0"
                    />
                    <span className="text-xs text-[#28334E] dark:text-[#D7E0F2] leading-relaxed">
                      {t.authModal.termsPrefix}{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setLegalDoc('terms');
                        }}
                        className="font-semibold text-[#5B37EB] dark:text-[#B8A9FF] hover:underline cursor-pointer"
                      >
                        {t.authModal.termsLink}
                      </button>{' '}
                      {t.authModal.termsAnd}{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setLegalDoc('privacy');
                        }}
                        className="font-semibold text-[#5B37EB] dark:text-[#B8A9FF] hover:underline cursor-pointer"
                      >
                        {t.authModal.privacyLink}
                      </button>
                      .
                    </span>
                  </label>
                </>
              )}

              {error && (
                <p
                  className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-300 leading-relaxed"
                  role="alert"
                >
                  {error}
                </p>
              )}

              {isLogin && (
                <p className="text-center text-xs text-[#687696] dark:text-[#8E9EBE]">
                  <button
                    type="button"
                    onClick={() => onSwitchMode('create')}
                    className="hover:text-[#5B37EB] dark:hover:text-[#B8A9FF] hover:underline cursor-pointer"
                  >
                    {t.authModal.switchToCreate}
                  </button>
                </p>
              )}
              {isCreate && (
                <p className="text-center text-xs text-[#687696] dark:text-[#8E9EBE]">
                  <button
                    type="button"
                    onClick={() => onSwitchMode('login')}
                    className="hover:text-[#5B37EB] dark:hover:text-[#B8A9FF] hover:underline cursor-pointer"
                  >
                    {t.authModal.switchToLogin}
                  </button>
                </p>
              )}
            </form>
          )}
        </div>
      </Modal>

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </>
  );
}
