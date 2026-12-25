import React, { useEffect, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import { Eye, EyeOff, Globe, ShieldCheck, Smartphone } from 'lucide-react';
import ambientCoverImg from '../assets/images/vibespace_ambient_cover_1796132783898.jpg';
import { AppLanguage, useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { INFO_DOC_PATHS } from '../data/infoPagesContent';
import { isFirebaseConfigured } from '../services/firebase/client';
import { VibeLogo } from '../components/brand/VibeLogo';
import { AuthModal, AuthModalMode } from '../components/onboarding/AuthModal';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/FormControls';
import { LANGUAGE_NATIVE_LABELS, SUPPORTED_LANGUAGES } from '../types/vibe';

export function WelcomeScreen() {
  const { language, setLanguage, t } = useLanguage();
  const { navigateToPath } = useRouter();
  const {
    firebaseUser,
    needsOnboarding,
    loginAccount,
    loginGoogle,
    loginApple,
  } = useWorkspace();

  const [authMode, setAuthMode] = useState<AuthModalMode>(() =>
    firebaseUser && needsOnboarding ? 'complete-google' : null
  );
  const [authChannel, setAuthChannel] = useState<'email' | 'phone'>('email');
  const [heroImageError, setHeroImageError] = useState(false);

  // Direct login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isAppleLoading, setIsAppleLoading] = useState(false);

  useEffect(() => {
    if (firebaseUser && needsOnboarding) {
      setAuthChannel('email');
      setAuthMode('complete-google');
    }
  }, [firebaseUser, needsOnboarding]);

  const handleLoginSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!isFirebaseConfigured) {
      setError(t.authModal.firebaseMissingConfig);
      return;
    }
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
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authModal.genericLoginError);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleAuth = async () => {
    setError(null);
    setIsGoogleLoading(true);
    try {
      const result = await loginGoogle();
      if (result.redirected) return;
      if (result.needsOnboarding) {
        setAuthChannel('email');
        setAuthMode('complete-google');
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
        setAuthChannel('email');
        setAuthMode('complete-google');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authModal.firebaseMissingConfig);
    } finally {
      setIsAppleLoading(false);
    }
  };

  const isAnyLoading = isSubmitting || isGoogleLoading || isAppleLoading;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh relative overflow-x-hidden flex flex-col bg-[var(--vs-bg)] text-[var(--vs-ink)]">
        {/* Subtle single-source ambient light */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 42% at 50% -6%, rgba(109, 74, 255, 0.14), rgba(140, 200, 255, 0.04) 48%, transparent 78%)',
          }}
        />

        {/* Minimalist Top Utility Controls (Language + Theme + Install) */}
        <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-[max(16px,env(safe-area-inset-top))] sm:pt-5 flex items-center justify-end gap-2">
          <div className="flex items-center gap-1.5 min-w-[148px]">
            <Globe className="w-4 h-4 text-[var(--vs-ink-muted)] shrink-0" aria-hidden="true" />
            <div className="flex-1">
              <Select
                id="welcome-language-select"
                label=""
                ariaLabel={t.welcome.languageLabel}
                value={language}
                onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                className="!min-h-[38px] !py-1.5 !text-xs !rounded-xl"
                options={SUPPORTED_LANGUAGES.map((code) => ({
                  value: code,
                  label: LANGUAGE_NATIVE_LABELS[code],
                }))}
              />
            </div>
          </div>

          <PWAInstallButton variant="topbar" />
        </div>

        {/* Main Focused Login Viewport */}
        <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
          <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
            {/* Brand Identity Column */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left space-y-5"
            >
              <div className="flex flex-col lg:flex-row items-center gap-3.5 lg:gap-4">
                <VibeLogo variant="app-icon" size={64} animated />
                <div>
                  <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[0.08em] text-[var(--vs-ink)] leading-none">
                    VIBELY
                  </h1>
                  <p className="text-sm sm:text-base font-medium text-[var(--vs-accent-ink)] mt-1.5">
                    Find Your Vibe
                  </p>
                </div>
              </div>

              {/* Clean Visual Anchor on Desktop only — keeps mobile screen crisp and instant */}
              <div className="hidden lg:block w-full">
                <div className="relative w-full aspect-[16/10] rounded-3xl overflow-hidden border border-[var(--vs-border-strong)] bg-[#070B16] shadow-[var(--vs-shadow-modal)]">
                  {!heroImageError ? (
                    <img
                      src={ambientCoverImg}
                      alt={t.welcome.heroAlt}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImageError(true)}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'radial-gradient(circle at 25% 25%, rgba(109, 74, 255, 0.35), transparent 55%), radial-gradient(circle at 80% 70%, rgba(110, 231, 183, 0.22), transparent 50%), #070B16',
                      }}
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#070B16]/90 via-[#070B16]/25 to-transparent"
                  />
                  <div className="relative z-10 h-full p-7 flex flex-col justify-end">
                    <p className="font-display text-xl font-bold tracking-tight text-white">
                      {t.welcome.headline}
                    </p>
                    <p className="text-sm text-[#D3DCF0] leading-relaxed mt-1.5 max-w-md">
                      {t.welcome.lead}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Primary Login Card Column */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 w-full max-w-[420px] mx-auto lg:ml-auto"
            >
              <div className="rounded-2xl bg-[var(--vs-surface)] border border-[var(--vs-border)] p-5 sm:p-7 shadow-[var(--vs-shadow-card)] space-y-5">
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <Input
                    id="login-email"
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

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="login-password"
                        className="text-sm font-medium text-[var(--vs-ink)]"
                      >
                        {t.authModal.passwordLabel}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthChannel('email');
                          setAuthMode('reset');
                        }}
                        className="text-xs font-medium text-[var(--vs-accent-ink)] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        {t.authModal.forgotPassword}
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder={t.authModal.passwordPlaceholder}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (error) setError(null);
                        }}
                        required
                        className="w-full min-h-[44px] rounded-xl bg-[var(--vs-bg)] border border-[var(--vs-border)] px-3.5 pr-11 py-2.5 text-sm text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] transition-colors focus:outline-none focus:border-[var(--vs-accent)] focus:ring-2 focus:ring-[var(--vs-accent)]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword
                            ? t.authModal.hidePassword
                            : t.authModal.showPassword
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <p
                      className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-300 leading-relaxed"
                      role="alert"
                    >
                      {error}
                    </p>
                  )}

                  <Button
                    type="submit"
                    fullWidth
                    size="lg"
                    isLoading={isSubmitting}
                    disabled={isGoogleLoading || isAppleLoading}
                  >
                    {t.authModal.submitLogin}
                  </Button>
                </form>

                {isFirebaseConfigured && (
                  <>
                    <div className="relative flex items-center justify-center">
                      <div className="border-t border-[var(--vs-border)] w-full" />
                      <span className="px-3 bg-[var(--vs-surface)] text-[11px] font-medium text-[var(--vs-ink-muted)] whitespace-nowrap">
                        {t.authModal.orEmailOrPhoneDivider}
                      </span>
                      <div className="border-t border-[var(--vs-border)] w-full" />
                    </div>

                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2.5">
                        <Button
                          fullWidth
                          variant="secondary"
                          isLoading={isGoogleLoading}
                          disabled={isAnyLoading}
                          leftIcon={
                            <ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-[#6EE7B7]" />
                          }
                          onClick={() => void handleGoogleAuth()}
                        >
                          {t.authModal.googleCta}
                        </Button>
                        <Button
                          fullWidth
                          variant="secondary"
                          isLoading={isAppleLoading}
                          disabled={isAnyLoading}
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

                      <Button
                        fullWidth
                        variant="ghost"
                        disabled={isAnyLoading}
                        leftIcon={<Smartphone className="w-4 h-4 text-[var(--vs-accent-ink)]" />}
                        onClick={() => {
                          setAuthChannel('phone');
                          setAuthMode('login');
                        }}
                      >
                        {t.authModal.methodPhone}
                      </Button>
                    </div>
                  </>
                )}

                <div className="pt-4 border-t border-[var(--vs-border)]">
                  <Button
                    fullWidth
                    variant="secondary"
                    disabled={isAnyLoading}
                    onClick={() => {
                      setAuthChannel('email');
                      setAuthMode('create');
                    }}
                  >
                    {t.welcome.createAccountCta}
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        </main>

        {/* Quiet Legal Links & WhatsApp-Style "from Sorp" Bottom Signature */}
        <footer className="relative z-10 px-4 pt-3 pb-[calc(20px+env(safe-area-inset-bottom,0px))] flex flex-col items-center gap-3.5 text-center">
          <PWAInstallButton variant="pill" />

          <nav
            aria-label={t.infoCenter.documentsListTitle}
            className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[var(--vs-ink-muted)]"
          >
            <button
              type="button"
              onClick={() => navigateToPath(INFO_DOC_PATHS.privacy)}
              className="hover:text-[var(--vs-ink)] transition-colors cursor-pointer"
            >
              {t.infoCenter.docTitles.privacy}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigateToPath(INFO_DOC_PATHS.terms)}
              className="hover:text-[var(--vs-ink)] transition-colors cursor-pointer"
            >
              {t.infoCenter.docTitles.terms}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigateToPath(INFO_DOC_PATHS.safety)}
              className="hover:text-[var(--vs-ink)] transition-colors cursor-pointer"
            >
              {t.infoCenter.docTitles.safety}
            </button>
          </nav>

          <div className="flex flex-col items-center justify-center gap-0.5 select-none leading-tight pt-0.5">
            <span className="text-xs sm:text-sm font-semibold tracking-[0.14em] text-[var(--vs-ink-muted)]">
              from
            </span>
            <span className="font-display text-2xl sm:text-[28px] font-extrabold tracking-[0.16em] bg-gradient-to-r from-[#4C2AD6] via-[#6D4AFF] to-[#2563EB] dark:from-[#D4C8FF] dark:via-[#9DD0FF] dark:to-[#6EE7B7] bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(91,55,235,0.2)]">
              Sorp
            </span>
          </div>
        </footer>

        <AuthModal
          mode={authMode}
          initialChannel={authChannel}
          onClose={() => setAuthMode(null)}
          onSwitchMode={(next) => {
            setAuthChannel('email');
            setAuthMode(next);
          }}
        />
      </div>
    </MotionConfig>
  );
}
