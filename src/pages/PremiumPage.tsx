import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  CalendarClock,
  Check,
  CreditCard,
  Crown,
  ExternalLink,
  Frame,
  Gift,
  ImagePlus,
  LayoutTemplate,
  Lock,
  Mail,
  Palette,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wallpaper,
} from 'lucide-react';
import { PremiumBadge } from '../components/premium/PremiumBadge';
import { PremiumProfilePreview } from '../components/premium/PremiumProfilePreview';
import { GmailNotificationsCard } from '../components/workspace/GmailNotificationsCard';
import { Button } from '../components/ui/Button';
import { VibeLoader } from '../components/ui/FeedbackStates';
import { Switch } from '../components/ui/FormControls';
import { Modal } from '../components/ui/Modal';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { getPremiumCopy, getPremiumStatusLabel } from '../i18n/premiumCopy';
import { isAccountVerified } from '../services/firebase/authService';
import {
  createPremiumCheckoutSession,
  fetchPremiumCatalogApi,
  fetchPremiumPaymentConfig,
  fetchPremiumTrialEligibilityApi,
  openStripeBillingPortalApi,
  type PremiumTrialEligibility,
} from '../services/premium/premiumApi';
import {
  PremiumCatalogItem,
  PremiumCustomization,
  PremiumPaymentConfig,
  PremiumPlanId,
} from '../types/vibe';
import {
  DEFAULT_PREMIUM_CUSTOMIZATION,
  formatPlnFromGrosze,
  getPremiumPlanMeta,
  getRemainingDays,
  isValidCustomBackgroundUrl,
  isValidHexColor,
  PREMIUM_BACKGROUNDS,
  PREMIUM_COLORS,
  PREMIUM_DECORATIONS,
  PREMIUM_FRAMES,
  PREMIUM_PLANS,
  PREMIUM_PROFILE_STYLES,
  PREMIUM_THEMES,
  sanitizePremiumCustomization,
} from '../utils/premium';

type PremiumTab = 'plans' | 'gallery' | 'customize' | 'manage';
type GalleryFilter = 'all' | 'frames' | 'backgrounds' | 'colors' | 'themes' | 'decorations';

function formatDateReadable(iso: string | undefined, locale: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return parsed.toLocaleDateString();
  }
}

async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Nie udało się odczytać pliku obrazu.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Pusty plik obrazu.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Nieprawidłowy format obrazu.'));
      img.onload = () => {
        const maxWidth = 1280;
        const maxHeight = 720;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Nie udało się przetworzyć obrazu.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.82;
        let output = canvas.toDataURL('image/jpeg', quality);
        while (output.length > 360000 && quality > 0.42) {
          quality -= 0.1;
          output = canvas.toDataURL('image/jpeg', quality);
        }
        if (output.length > 420000) {
          reject(new Error('Obraz jest zbyt duży — wybierz mniejszą grafikę.'));
          return;
        }
        resolve(output);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export interface PremiumHubContentProps {
  embedded?: boolean;
}

export function PremiumHubContent({ embedded = false }: PremiumHubContentProps) {
  const { currentSearch, navigateToPath } = useRouter();
  const { language, t } = useLanguage();
  const { showToast } = useToast();
  const {
    firebaseUser,
    profile,
    userSettings,
    saveUserSettings,
    premiumSubscription,
    premiumPayments,
    premiumPaymentConfig,
    premiumEmailLogs,
    premiumLoading,
    isMyPremiumActive,
    effectiveMyPremiumCustomization,
    refreshPremiumState,
    refreshPremiumEmailLogs,
    sendPremiumTestEmail,
    verifyPremiumCheckout,
    savePremiumCustomization,
    cancelPremiumSubscription,
    resendVerification,
    refreshEmailVerification,
  } = useWorkspace();

  const copy = useMemo(() => getPremiumCopy(language), [language]);
  const locale = t.time.locale || 'pl-PL';
  const searchParams = useMemo(() => new URLSearchParams(currentSearch), [currentSearch]);

  const initialTab = (() => {
    const raw = searchParams.get('tab');
    if (raw === 'plans' || raw === 'gallery' || raw === 'customize' || raw === 'manage') {
      return raw;
    }
    return 'plans';
  })();

  const [activeTab, setActiveTab] = useState<PremiumTab>(initialTab);
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>('all');
  const [catalogItems, setCatalogItems] = useState<PremiumCatalogItem[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<PremiumPlanId>(
    profile?.premiumPlan ?? 'yearly'
  );
  const [livePaymentConfig, setLivePaymentConfig] = useState<PremiumPaymentConfig | null>(
    premiumPaymentConfig
  );
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [trialEligibility, setTrialEligibility] = useState<PremiumTrialEligibility | null>(
    null
  );
  const [verifyingSession, setVerifyingSession] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState<{
    tone: 'error' | 'info' | 'success';
    message: string;
  } | null>(null);

  const [checkoutConfirmOpen, setCheckoutConfirmOpen] = useState(false);
  const [checkoutTermsAccepted, setCheckoutTermsAccepted] = useState(false);

  const [draftCustomization, setDraftCustomization] = useState<PremiumCustomization>(() =>
    sanitizePremiumCustomization(
      effectiveMyPremiumCustomization ??
        profile?.premiumCustomization ??
        DEFAULT_PREMIUM_CUSTOMIZATION
    )
  );
  const [customHexInput, setCustomHexInput] = useState<string>(
    profile?.premiumCustomization?.customAccentHex || '#FFD700'
  );
  const [customBgUrlInput, setCustomBgUrlInput] = useState<string>(
    profile?.premiumCustomization?.customBackgroundUrl &&
      profile.premiumCustomization.customBackgroundUrl.startsWith('https://')
      ? profile.premiumCustomization.customBackgroundUrl
      : ''
  );
  const [uploadingCustomBg, setUploadingCustomBg] = useState(false);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);

  const [savingCustomization, setSavingCustomization] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancellingSub, setCancellingSub] = useState(false);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [savingEmailPref, setSavingEmailPref] = useState(false);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [checkingVerification, setCheckingVerification] = useState(false);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (
      tabParam === 'plans' ||
      tabParam === 'gallery' ||
      tabParam === 'customize' ||
      tabParam === 'manage'
    ) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  useEffect(() => {
    if (profile?.premiumCustomization) {
      const sanitized = sanitizePremiumCustomization(profile.premiumCustomization);
      setDraftCustomization(sanitized);
      if (sanitized.customAccentHex) {
        setCustomHexInput(sanitized.customAccentHex);
      }
      if (
        sanitized.customBackgroundUrl &&
        sanitized.customBackgroundUrl.startsWith('https://')
      ) {
        setCustomBgUrlInput(sanitized.customBackgroundUrl);
      }
    }
  }, [profile?.premiumCustomization]);

  useEffect(() => {
    let cancelled = false;
    void fetchPremiumPaymentConfig()
      .then((cfg) => {
        if (!cancelled) setLivePaymentConfig(cfg);
      })
      .catch(() => {});
    void fetchPremiumCatalogApi()
      .then((items) => {
        if (!cancelled) setCatalogItems(items.filter((i) => i.active));
      })
      .catch(() => {});
    void refreshPremiumState();
    return () => {
      cancelled = true;
    };
  }, [refreshPremiumState]);

  useEffect(() => {
    const checkoutState = searchParams.get('checkout');
    const sessionId = searchParams.get('session_id');
    const baseDestination = embedded ? '/settings?section=premium' : '/premium';
    const sep = embedded ? '&' : '?';

    if (checkoutState === 'success' && sessionId) {
      let cancelled = false;
      setVerifyingSession(true);
      setCheckoutNotice(null);
      void verifyPremiumCheckout(sessionId)
        .then(() => {
          if (cancelled) return;
          setCheckoutNotice({
            tone: 'success',
            message: copy.checkout.successToast,
          });
          showToast({
            variant: 'success',
            title: copy.checkout.successToast,
          });
          setActiveTab('customize');
          navigateToPath(`${baseDestination}${sep}tab=customize`);
        })
        .catch((err) => {
          if (cancelled) return;
          const msg = err instanceof Error ? err.message : copy.checkout.errorToast;
          setCheckoutNotice({ tone: 'error', message: msg });
          showToast({ variant: 'error', title: msg });
        })
        .finally(() => {
          if (!cancelled) setVerifyingSession(false);
        });
      return () => {
        cancelled = true;
      };
    }

    if (checkoutState === 'cancelled') {
      setCheckoutNotice({
        tone: 'info',
        message: copy.checkout.cancelledToast,
      });
      showToast({
        variant: 'info',
        title: copy.checkout.cancelledToast,
      });
      navigateToPath(`${baseDestination}${sep}tab=plans`);
    }
  }, [
    copy.checkout.cancelledToast,
    copy.checkout.errorToast,
    copy.checkout.successToast,
    embedded,
    navigateToPath,
    searchParams,
    showToast,
    verifyPremiumCheckout,
  ]);

  const effectiveStatus = profile?.premiumStatus ?? premiumSubscription?.status ?? 'none';
  const effectiveExpiresAt = profile?.premiumExpiresAt ?? premiumSubscription?.expiresAt;
  const effectiveStartedAt = profile?.premiumStartedAt ?? premiumSubscription?.startedAt;
  const remainingDays = isMyPremiumActive ? getRemainingDays(effectiveExpiresAt) : 0;
  const statusLabel = getPremiumStatusLabel(copy, effectiveStatus, isMyPremiumActive);

  const isPaymentsConfigured = livePaymentConfig?.configured === true;
  const missingEnvVars = livePaymentConfig?.missingEnvVars ?? ['STRIPE_SECRET_KEY'];

  const isEmailVerified = !firebaseUser || isAccountVerified(firebaseUser);
  const hasUsedTrial = Boolean(
    profile?.premiumTrialUsed ||
      premiumSubscription?.provider === 'trial' ||
      premiumSubscription?.paymentStatus === 'trial'
  );
  const isOnActiveTrial = Boolean(
    isMyPremiumActive &&
      (premiumSubscription?.provider === 'trial' ||
        premiumSubscription?.paymentStatus === 'trial')
  );
  useEffect(() => {
    if (!firebaseUser?.uid) {
      setTrialEligibility(null);
      return;
    }
    let active = true;
    void fetchPremiumTrialEligibilityApi()
      .then((res) => {
        if (active) setTrialEligibility(res);
      })
      .catch(() => {
        if (active) setTrialEligibility(null);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser?.uid, hasUsedTrial, isMyPremiumActive]);

  const isTrialEligibleForStripe = Boolean(
    trialEligibility?.trialEligible && !hasUsedTrial && !isMyPremiumActive
  );

  const handleResendVerificationEmail = async () => {
    setSendingVerification(true);
    try {
      await resendVerification();
      showToast({
        variant: 'success',
        title:
          language === 'pl'
            ? 'Wysłano nowy link weryfikacyjny na Twój adres e-mail.'
            : 'Verification link sent to your email address.',
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: err instanceof Error ? err.message : copy.checkout.errorToast,
      });
    } finally {
      setSendingVerification(false);
    }
  };

  const handleRefreshEmailVerification = async () => {
    setCheckingVerification(true);
    try {
      const verified = await refreshEmailVerification();
      showToast({
        variant: verified ? 'success' : 'info',
        title: verified
          ? language === 'pl'
            ? 'Adres e-mail został potwierdzony! Możesz aktywować 7 dni próbnych.'
            : 'Email verified! You can now activate your 7-day trial.'
          : language === 'pl'
          ? 'Adres e-mail nie jest jeszcze potwierdzony. Sprawdź skrzynkę i kliknij link.'
          : 'Email is not verified yet. Please check your inbox and click the link.',
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: err instanceof Error ? err.message : copy.checkout.errorToast,
      });
    } finally {
      setCheckingVerification(false);
    }
  };

  const handleOpenBillingPortal = async () => {
    setOpeningPortal(true);
    try {
      const { url } = await openStripeBillingPortalApi();
      window.location.assign(url);
    } catch (err) {
      showToast({
        variant: 'error',
        title: err instanceof Error ? err.message : copy.checkout.errorToast,
      });
      setOpeningPortal(false);
    }
  };

  const openPlanConfirmation = (planId: PremiumPlanId) => {
    setSelectedPlan(planId);
    setCheckoutTermsAccepted(false);
    setCheckoutConfirmOpen(true);
  };

  const handleConfirmedCheckout = async () => {
    if (!checkoutTermsAccepted) return;
    setCheckoutNotice(null);
    if (!isPaymentsConfigured) {
      setCheckoutConfirmOpen(false);
      setCheckoutNotice({
        tone: 'info',
        message: copy.checkout.notConfiguredDesc,
      });
      return;
    }

    setCheckoutBusy(true);
    try {
      const res = await createPremiumCheckoutSession(selectedPlan);
      if (!res.configured || !res.url) {
        setCheckoutConfirmOpen(false);
        setCheckoutNotice({
          tone: 'error',
          message: res.error || copy.checkout.notConfiguredDesc,
        });
        showToast({
          variant: 'error',
          title: res.error || copy.checkout.notConfiguredTitle,
        });
        return;
      }
      window.location.assign(res.url);
    } catch (err) {
      const message = err instanceof Error ? err.message : copy.checkout.errorToast;
      setCheckoutNotice({ tone: 'error', message });
      showToast({ variant: 'error', title: message });
      setCheckoutBusy(false);
    }
  };

  const persistCustomizationPatch = async (
    next: PremiumCustomization,
    successTitle = copy.customize.savedToast
  ) => {
    const sanitized = sanitizePremiumCustomization(next);
    setDraftCustomization(sanitized);
    if (!isMyPremiumActive) {
      showToast({
        variant: 'info',
        title: copy.customize.lockedBannerTitle,
        description: copy.customize.lockedBannerDesc,
      });
      return;
    }
    setSavingCustomization(true);
    try {
      await savePremiumCustomization(sanitized);
      showToast({
        variant: 'success',
        title: successTitle,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: err instanceof Error ? err.message : copy.checkout.errorToast,
      });
    } finally {
      setSavingCustomization(false);
    }
  };

  const handleSaveCustomization = async () => {
    await persistCustomizationPatch(draftCustomization, copy.customize.savedToast);
  };

  const handleRestoreDefaultAppearance = async () => {
    const defaultCustom: PremiumCustomization = {
      ...DEFAULT_PREMIUM_CUSTOMIZATION,
      themeId: 'default',
      frameId: 'none',
      backgroundId: 'default',
      profileStyleId: 'classic',
      accentColorId: 'black',
      decorationId: 'none',
    };
    await persistCustomizationPatch(defaultCustom, copy.gallery.restoredToast);
  };

  const handleUploadCustomBackground = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingCustomBg(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setCustomBgUrlInput('');
      setDraftCustomization((prev) => ({
        ...prev,
        backgroundId: 'custom',
        customBackgroundUrl: dataUrl,
      }));
      showToast({
        variant: 'success',
        title: copy.customize.customBgLabel,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: err instanceof Error ? err.message : copy.checkout.errorToast,
      });
    } finally {
      setUploadingCustomBg(false);
    }
  };

  const handleConfirmCancelSubscription = async () => {
    setCancellingSub(true);
    try {
      await cancelPremiumSubscription();
      setCancelModalOpen(false);
      showToast({
        variant: 'info',
        title: copy.manage.cancelledToast,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: err instanceof Error ? err.message : copy.checkout.errorToast,
      });
    } finally {
      setCancellingSub(false);
    }
  };

  const handleToggleEmailNotifications = async (checked: boolean) => {
    setSavingEmailPref(true);
    try {
      await saveUserSettings({ emailNotifications: checked });
      showToast({
        variant: 'success',
        title: copy.emailNotifications.toggleLabel,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: err instanceof Error ? err.message : copy.checkout.errorToast,
      });
    } finally {
      setSavingEmailPref(false);
    }
  };

  const handleSendTestEmail = async () => {
    setSendingTestEmail(true);
    try {
      const res = await sendPremiumTestEmail();
      if (res.ok) {
        showToast({
          variant: 'success',
          title: copy.emailNotifications.testSentToast,
        });
      } else if (res.status === 'skipped_unconfigured') {
        showToast({
          variant: 'info',
          title: copy.emailNotifications.testSkippedToast,
        });
      } else {
        showToast({
          variant: 'error',
          title: res.errorMessage || copy.emailNotifications.statusFailed,
        });
      }
      await refreshPremiumEmailLogs();
    } catch (err) {
      showToast({
        variant: 'error',
        title: err instanceof Error ? err.message : copy.emailNotifications.statusFailed,
      });
    } finally {
      setSendingTestEmail(false);
    }
  };

  const featureIcons = [Palette, Frame, Crown, Wallpaper, LayoutTemplate];
  const currentPlanMeta = getPremiumPlanMeta(
    profile?.premiumPlan ?? premiumSubscription?.planId
  );
  const selectedPlanMeta = getPremiumPlanMeta(selectedPlan);

  const visibleFrames = useMemo(
    () =>
      PREMIUM_FRAMES.filter(
        (f) => !f.legacyAlias || f.id === draftCustomization.frameId
      ),
    [draftCustomization.frameId]
  );

  const visibleBackgrounds = useMemo(
    () =>
      PREMIUM_BACKGROUNDS.filter(
        (b) => !b.legacyAlias || b.id === draftCustomization.backgroundId
      ),
    [draftCustomization.backgroundId]
  );

  const providerDisplayLabel =
    premiumSubscription?.provider === 'trial'
      ? copy.trial.providerLabel
      : premiumSubscription?.provider === 'admin_test'
      ? copy.manage.testGrantLabel
      : 'Stripe';

  return (
    <div
      className={
        embedded
          ? 'space-y-5 pb-12'
          : 'max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6 pb-20'
      }
    >
      {/* Top Gold-Obsidian Hero */}
      <div className="relative rounded-3xl overflow-hidden border border-[#D4AF37]/35 bg-[#07070A] shadow-[0_24px_60px_-20px_rgba(212,175,55,0.28)]">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_18%_0%,rgba(212,175,55,0.22),transparent_62%),radial-gradient(ellipse_60%_50%_at_92%_100%,rgba(245,158,11,0.14),transparent_60%)] pointer-events-none"
        />

        <div className="relative z-10 p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!embedded ? (
              <button
                type="button"
                onClick={() => navigateToPath('/settings?section=premium')}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#D4AF37]/30 bg-black/50 hover:bg-[#17130A] text-xs font-semibold text-[#F7DF8A] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{copy.backToProfile}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
                <Crown className="w-3.5 h-3.5" />
                <span>Gold Obsidian Edition</span>
              </span>
            )}

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                  isMyPremiumActive
                    ? 'border-[#D4AF37]/55 bg-[#D4AF37]/15 text-[#F7DF8A]'
                    : effectiveStatus === 'expired'
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                    : 'border-white/15 bg-white/5 text-white/75'
                }`}
              >
                <Crown className="w-3.5 h-3.5 text-[#F5D061]" />
                <span>
                  {isOnActiveTrial ? copy.trial.bannerTag : statusLabel}
                </span>
                {isMyPremiumActive && remainingDays > 0 && (
                  <span className="font-mono-tabular text-white/90">
                    · {remainingDays}d
                  </span>
                )}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2">
                <PremiumBadge label={copy.badgeLabel} />
                {!embedded && (
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D4AF37]/90">
                    Gold Obsidian Edition
                  </span>
                )}
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight bg-gradient-to-r from-[#FFF3C4] via-[#F5D061] to-[#C89B2B] bg-clip-text text-transparent">
                {copy.pageTitle}
              </h1>
              <p className="text-sm text-white/75 leading-relaxed">
                {copy.pageSubtitle}
              </p>
            </div>

            {isMyPremiumActive && (
              <div className="rounded-2xl border border-[#D4AF37]/30 bg-black/55 px-4 py-3 text-right shrink-0">
                <p className="text-[11px] uppercase tracking-wider text-[#D4AF37]">
                  {copy.expiresAtLabel}
                </p>
                <p className="text-sm font-bold text-white tabular-nums mt-0.5">
                  {formatDateReadable(effectiveExpiresAt, locale)}
                </p>
              </div>
            )}
          </div>

          {/* 4-Tab Segmented Bar */}
          <div
            role="tablist"
            aria-label={copy.pageTitle}
            className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl border border-[#D4AF37]/25 bg-black/60"
          >
            {(
              [
                { id: 'plans', label: copy.tabs.plans },
                { id: 'gallery', label: copy.tabs.gallery },
                { id: 'customize', label: copy.tabs.customize },
                { id: 'manage', label: copy.tabs.manage },
              ] as Array<{ id: PremiumTab; label: string }>
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[40px] px-2.5 sm:px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap truncate ${
                    selected
                      ? 'bg-gradient-to-r from-[#C89B2B] via-[#E8C65B] to-[#C89B2B] text-[#09090B] shadow-[0_4px_16px_rgba(212,175,55,0.3)]'
                      : 'text-white/70 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Stripe Return Verification Banner */}
      {verifyingSession && (
        <div className="rounded-2xl border border-[#D4AF37]/40 bg-[#12100A] p-4 flex items-center gap-3">
          <VibeLoader size="sm" />
          <div>
            <p className="text-sm font-semibold text-[#F7DF8A]">
              {copy.checkout.verifyingTitle}
            </p>
            <p className="text-xs text-white/70">{copy.checkout.verifyingDesc}</p>
          </div>
        </div>
      )}

      {checkoutNotice && (
        <div
          role="status"
          className={`rounded-2xl border p-4 text-sm flex items-start gap-3 ${
            checkoutNotice.tone === 'success'
              ? 'border-[#D4AF37]/50 bg-[#17130A] text-[#F7DF8A]'
              : checkoutNotice.tone === 'error'
              ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
              : 'border-amber-500/35 bg-[#151109] text-amber-100'
          }`}
        >
          <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-[#F5D061]" />
          <p>{checkoutNotice.message}</p>
        </div>
      )}

      {/* TAB 1: PLANS, 7-DAY TRIAL & COMPARISON */}
      {activeTab === 'plans' && (
        <div className="space-y-6">
          {firebaseUser && !isEmailVerified && (
            <section className="rounded-3xl border border-amber-500/45 bg-[#171108] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-bold text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {language === 'pl'
                      ? 'Potwierdź adres e-mail, aby uruchomić 7-dniowy okres próbny lub płatność'
                      : 'Verify your email to activate the 7-day free trial or checkout'}
                  </span>
                </p>
                <p className="text-xs text-white/75 leading-relaxed">
                  {language === 'pl'
                    ? 'Ze względów bezpieczeństwa darmowy okres próbny i płatności Stripe wymagają zweryfikowanego konta.'
                    : 'For security, the free trial and Stripe checkout require a verified email address.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant="secondary"
                  isLoading={sendingVerification}
                  onClick={() => void handleResendVerificationEmail()}
                >
                  {language === 'pl' ? 'Wyślij link ponownie' : 'Resend link'}
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  isLoading={checkingVerification}
                  onClick={() => void handleRefreshEmailVerification()}
                >
                  {language === 'pl' ? 'Sprawdź ponownie' : 'Check again'}
                </Button>
              </div>
            </section>
          )}

          {/* 7-Day Free Trial Info Card (Checkout-only & New Accounts only) */}
          <section className="relative rounded-3xl overflow-hidden border border-[#FFD700]/45 bg-gradient-to-r from-[#110D05] via-[#1C1507] to-[#0B0A0E] p-5 sm:p-6 shadow-[0_14px_40px_-18px_rgba(255,215,0,0.45)]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#FFD700]/15 border border-[#FFD700]/40 text-[#FFD700] text-[11px] font-bold tracking-wide uppercase">
                  <Gift className="w-3.5 h-3.5" />
                  <span>
                    {language === 'pl'
                      ? '7 dni próbnych · tylko przy płatności dla nowych kont'
                      : '7-day trial · checkout only for new accounts'}
                  </span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                  {language === 'pl'
                    ? 'Rozpocznij Premium w płatności Stripe'
                    : 'Start Premium via Stripe checkout'}
                </h2>
                <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                  {isOnActiveTrial
                    ? copy.trial.activeNote
                    : language === 'pl'
                    ? '7-dniowy okres próbny (0,00 zł dziś) jest przyznawany automatycznie wyłącznie podczas płatności Stripe i tylko dla nowych kont utworzonych w ciągu ostatnich 7 dni, które nie korzystały wcześniej z Premium.'
                    : 'The 7-day free trial (0.00 PLN today) is granted automatically during Stripe checkout only for new accounts created within the last 7 days with no previous Premium subscription.'}
                </p>
              </div>

              <div className="shrink-0">
                {isOnActiveTrial ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('customize')}
                    className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-[#B8860B] via-[#FFD700] to-[#B8860B] text-[#101010] text-sm font-bold inline-flex items-center gap-2 hover:brightness-105 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{copy.profileCard.customizeCta}</span>
                  </button>
                ) : isTrialEligibleForStripe ? (
                  <button
                    type="button"
                    onClick={() => openPlanConfirmation(selectedPlan)}
                    className="min-h-[46px] px-5 rounded-xl bg-gradient-to-r from-[#B8860B] via-[#FFD700] to-[#B8860B] text-[#101010] text-sm font-bold inline-flex items-center justify-center gap-2 hover:brightness-105 shadow-[0_8px_26px_rgba(255,215,0,0.35)] cursor-pointer whitespace-nowrap"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {language === 'pl'
                        ? 'Przejdź do płatności (7 dni 0 zł)'
                        : 'Go to checkout (7 days free)'}
                    </span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 bg-black/50 text-xs font-semibold text-white/70">
                    <Check className="w-4 h-4 text-[#FFD700] shrink-0" />
                    <span>
                      {isMyPremiumActive
                        ? copy.statusActive
                        : hasUsedTrial || trialEligibility?.reason === 'already_used'
                        ? copy.trial.alreadyUsedLabel
                        : trialEligibility?.reason === 'existing_subscription'
                        ? language === 'pl'
                          ? 'Trial niedostępny (wcześniejsza subskrypcja)'
                          : 'Trial unavailable (prior subscription)'
                        : language === 'pl'
                        ? 'Trial tylko dla nowych kont (do 7 dni)'
                        : 'Trial for new accounts only (≤7 days)'}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* 5 Premium Features Showcase */}
          <section className="rounded-3xl border border-[#D4AF37]/25 bg-[#09090C] p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                {copy.featuresTitle}
              </h2>
              <p className="text-xs sm:text-sm text-white/65">
                {copy.featuresSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {copy.features.map((feat, idx) => {
                const Icon = featureIcons[idx] ?? Sparkles;
                return (
                  <div
                    key={feat.title}
                    className="rounded-2xl border border-[#D4AF37]/20 bg-[#111014] hover:border-[#D4AF37]/45 p-4 space-y-2 transition-colors"
                  >
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#D4AF37]/25 to-[#8C6614]/15 border border-[#D4AF37]/35 flex items-center justify-center text-[#F5D061]">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-white">{feat.title}</h3>
                    <p className="text-xs text-white/65 leading-relaxed">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Subscription Plan Cards */}
          <section className="rounded-3xl border border-[#D4AF37]/30 bg-[#09090C] p-5 sm:p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                {copy.plansTitle}
              </h2>
              <p className="text-xs sm:text-sm text-white/65">
                {copy.plansSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {PREMIUM_PLANS.map((plan) => {
                const isSelected = selectedPlan === plan.id;
                const isCurrent = isMyPremiumActive && profile?.premiumPlan === plan.id;
                const planText = copy.plans[plan.id];
                return (
                  <div
                    key={plan.id}
                    onClick={() => setSelectedPlan(plan.id)}
                    className={`relative text-left rounded-2xl p-4 sm:p-5 border transition-all duration-150 cursor-pointer flex flex-col justify-between gap-4 ${
                      isSelected
                        ? 'border-[#F5D061] bg-gradient-to-b from-[#1D170B] to-[#0D0C0F] shadow-[0_12px_32px_-12px_rgba(212,175,55,0.45)]'
                        : 'border-white/15 bg-[#101015] hover:border-[#D4AF37]/45'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 min-h-[22px]">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                          {planText.name}
                        </span>
                        {plan.recommended ? (
                          <span className="px-2 py-0.5 rounded-md bg-gradient-to-r from-[#D4AF37] to-[#F7DF8A] text-[#09090B] text-[10px] font-bold uppercase tracking-wide whitespace-nowrap">
                            {copy.recommendedTag}
                          </span>
                        ) : plan.savingsPercent ? (
                          <span className="px-2 py-0.5 rounded-md border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#F7DF8A] text-[10px] font-semibold whitespace-nowrap">
                            {copy.saveTag.replace('{percent}', String(plan.savingsPercent))}
                          </span>
                        ) : null}
                      </div>

                      <div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
                            {plan.priceFormattedPln}
                          </span>
                          <span className="text-xs text-white/60">{planText.period}</span>
                        </div>
                        <p className="text-xs font-semibold text-[#D4AF37] mt-0.5 tabular-nums">
                          {planText.perMonthHint}
                        </p>
                      </div>

                      <p className="text-xs text-white/70 leading-relaxed">
                        {planText.desc}
                      </p>

                      <ul className="space-y-1.5 pt-1 border-t border-white/10 text-xs text-white/80">
                        {copy.planBenefits.map((benefit) => (
                          <li key={benefit} className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-[#FFD700] shrink-0 mt-0.5" />
                            <span>{benefit}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-white/10">
                      <p className="text-[11px] text-white/55">
                        {isCurrent ? copy.currentPlanTag : copy.autoRenewNote}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openPlanConfirmation(plan.id);
                        }}
                        className={`w-full min-h-[42px] px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                          plan.recommended || isSelected
                            ? 'bg-gradient-to-r from-[#B8860B] via-[#FFD700] to-[#B8860B] text-[#101010] hover:brightness-105'
                            : 'bg-white/10 hover:bg-[#FFD700]/20 text-white border border-white/15 hover:border-[#FFD700]/45'
                        }`}
                      >
                        <Crown className="w-3.5 h-3.5" />
                        <span>{copy.choosePlanBtn}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Honest Payment Gate & Action Box */}
            <div
              className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
                isPaymentsConfigured
                  ? 'border-[#D4AF37]/35 bg-[#12100A]'
                  : 'border-amber-500/35 bg-[#141008]'
              }`}
            >
              <div className="flex items-start gap-3">
                {isPaymentsConfigured ? (
                  <CreditCard className="w-5 h-5 text-[#F5D061] shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1.5 flex-1">
                  <p className="text-sm font-bold text-white">
                    {isPaymentsConfigured
                      ? copy.checkout.paymentReadyTitle
                      : copy.checkout.notConfiguredTitle}
                  </p>
                  <p className="text-xs text-white/75 leading-relaxed">
                    {isPaymentsConfigured
                      ? copy.checkout.paymentReadyDesc
                      : copy.checkout.notConfiguredDesc}
                  </p>
                  <p className="text-[11px] text-[#F7DF8A]/85">
                    {copy.trial.perMonthNote}
                  </p>
                  {!isPaymentsConfigured && missingEnvVars.length > 0 && (
                    <p className="text-[11px] text-amber-200/90 font-mono pt-1">
                      {copy.checkout.notConfiguredEnvLabel} {missingEnvVars.join(', ')}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-white/10">
                <div className="text-xs text-white/75">
                  <span className="font-semibold text-white">
                    {copy.plans[selectedPlan].name}
                  </span>{' '}
                  ·{' '}
                  <span className="font-bold text-[#F5D061] tabular-nums">
                    {selectedPlanMeta.priceFormattedPln}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={checkoutBusy || !isPaymentsConfigured}
                  onClick={() => openPlanConfirmation(selectedPlan)}
                  className={`min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
                    isPaymentsConfigured
                      ? 'bg-gradient-to-r from-[#C89B2B] via-[#F2D16B] to-[#C89B2B] text-[#09090B] hover:brightness-105 shadow-[0_6px_22px_rgba(212,175,55,0.35)] cursor-pointer'
                      : 'bg-white/10 text-white/50 border border-white/15 cursor-not-allowed'
                  }`}
                >
                  <Crown className="w-4 h-4" />
                  <span>
                    {checkoutBusy
                      ? copy.checkout.processingBtn
                      : !isPaymentsConfigured
                      ? copy.checkout.notConfiguredBtn
                      : isMyPremiumActive
                      ? copy.checkout.renewBtn
                      : copy.checkout.subscribeBtn}
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* Free Account vs Premium Comparison */}
          <section className="rounded-3xl border border-[#D4AF37]/25 bg-[#09090C] p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                {copy.comparison.title}
              </h2>
              <p className="text-xs sm:text-sm text-white/65">
                {copy.comparison.subtitle}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-white/15">
                    <th className="py-3 pr-4 font-semibold text-white/70">Funkcja</th>
                    <th className="py-3 px-4 font-semibold text-white/75">
                      {copy.comparison.freeColumnTitle}
                    </th>
                    <th className="py-3 pl-4 font-bold text-[#FFD700]">
                      {copy.comparison.premiumColumnTitle}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {copy.comparison.rows.map((row) => (
                    <tr key={row.feature}>
                      <td className="py-3 pr-4 font-medium text-white">
                        {row.feature}
                      </td>
                      <td className="py-3 px-4 text-white/65">{row.free}</td>
                      <td className="py-3 pl-4 font-semibold text-[#F7DF8A]">
                        {row.premium}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-white/55">{copy.comparison.freeNote}</p>
          </section>
        </div>
      )}

      {/* TAB 2: PREMIUM GALLERY */}
      {activeTab === 'gallery' && (
        <div className="space-y-5">
          <section className="rounded-3xl border border-[#D4AF37]/25 bg-[#09090C] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                  {copy.gallery.title}
                </h2>
                <p className="text-xs sm:text-sm text-white/65 mt-0.5">
                  {copy.gallery.subtitle}
                </p>
              </div>
              <button
                type="button"
                disabled={savingCustomization}
                onClick={() => void handleRestoreDefaultAppearance()}
                className="min-h-[38px] px-3.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{copy.gallery.restoreDefaultBtn}</span>
              </button>
            </div>

            {/* Category Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              {(
                [
                  { id: 'all', label: 'Wszystkie' },
                  { id: 'frames', label: copy.gallery.categories.frames },
                  { id: 'backgrounds', label: copy.gallery.categories.backgrounds },
                  { id: 'colors', label: copy.gallery.categories.colors },
                  { id: 'themes', label: copy.gallery.categories.themes },
                  { id: 'decorations', label: copy.gallery.categories.decorations },
                ] as Array<{ id: GalleryFilter; label: string }>
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setGalleryFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap cursor-pointer transition ${
                    galleryFilter === cat.id
                      ? 'bg-[#FFD700] text-[#101010] border-[#FFD700]'
                      : 'bg-[#111015] text-white/75 border-white/15 hover:border-[#D4AF37]/45'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* 1. Avatar Frames */}
            {(galleryFilter === 'all' || galleryFilter === 'frames') && (
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                  {copy.gallery.categories.frames}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {visibleFrames
                    .filter((f) => f.id !== 'none')
                    .map((frame) => {
                      const active = draftCustomization.frameId === frame.id;
                      return (
                        <div
                          key={frame.id}
                          className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${
                            active
                              ? 'border-[#FFD700] bg-[#19140A]'
                              : 'border-white/15 bg-[#111015]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-11 h-11 rounded-full p-[3px] shrink-0 flex items-center justify-center ${frame.previewRingClass}`}
                            >
                              <span className="w-full h-full rounded-full bg-[#09090C]" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-white truncate">
                                {copy.customize.frames[frame.id]}
                              </p>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#FFD700]">
                                {active ? copy.gallery.activeTag : copy.gallery.premiumTag}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={savingCustomization}
                            onClick={() =>
                              void persistCustomizationPatch({
                                ...draftCustomization,
                                frameId: frame.id,
                              })
                            }
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${
                              active
                                ? 'bg-[#FFD700] text-[#101010]'
                                : 'bg-white/10 hover:bg-[#FFD700]/20 text-white border border-white/15'
                            }`}
                          >
                            {active ? copy.gallery.activeTag : copy.gallery.applyBtn}
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* 2. Profile Backgrounds */}
            {(galleryFilter === 'all' || galleryFilter === 'backgrounds') && (
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                  {copy.gallery.categories.backgrounds}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {visibleBackgrounds
                    .filter((b) => b.id !== 'default')
                    .map((bg) => {
                      const active = draftCustomization.backgroundId === bg.id;
                      return (
                        <div
                          key={bg.id}
                          className={`rounded-2xl border p-3.5 space-y-2.5 ${
                            active
                              ? 'border-[#FFD700] bg-[#19140A]'
                              : 'border-white/15 bg-[#111015]'
                          }`}
                        >
                          <div
                            className={`h-14 w-full rounded-xl border border-white/15 ${bg.swatchClass}`}
                          />
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">
                                {copy.customize.backgrounds[bg.id]}
                              </p>
                              <span className="text-[10px] font-bold uppercase text-[#FFD700]">
                                {active ? copy.gallery.activeTag : copy.gallery.premiumTag}
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={savingCustomization}
                              onClick={() => {
                                if (bg.id === 'custom') {
                                  setActiveTab('customize');
                                } else {
                                  void persistCustomizationPatch({
                                    ...draftCustomization,
                                    backgroundId: bg.id,
                                  });
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${
                                active
                                  ? 'bg-[#FFD700] text-[#101010]'
                                  : 'bg-white/10 hover:bg-[#FFD700]/20 text-white border border-white/15'
                              }`}
                            >
                              {bg.id === 'custom'
                                ? copy.profileCard.customizeCta
                                : active
                                ? copy.gallery.activeTag
                                : copy.gallery.applyBtn}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* 3. Profile Colors */}
            {(galleryFilter === 'all' || galleryFilter === 'colors') && (
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                  {copy.gallery.categories.colors}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {PREMIUM_COLORS.map((col) => {
                    const active = draftCustomization.accentColorId === col.id;
                    return (
                      <div
                        key={col.id}
                        className={`rounded-2xl border p-3.5 space-y-2.5 ${
                          active
                            ? 'border-[#FFD700] bg-[#19140A]'
                            : 'border-white/15 bg-[#111015]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-7 h-7 rounded-full border border-white/25 shrink-0"
                            style={{ background: col.swatchStyle }}
                          />
                          <p className="text-xs font-bold text-white truncate">
                            {copy.customize.colors[col.id]}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={savingCustomization}
                          onClick={() => {
                            if (col.id === 'custom') {
                              setActiveTab('customize');
                            } else {
                              void persistCustomizationPatch({
                                ...draftCustomization,
                                accentColorId: col.id,
                              });
                            }
                          }}
                          className={`w-full py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                            active
                              ? 'bg-[#FFD700] text-[#101010]'
                              : 'bg-white/10 hover:bg-[#FFD700]/20 text-white border border-white/15'
                          }`}
                        >
                          {col.id === 'custom'
                            ? copy.profileCard.customizeCta
                            : active
                            ? copy.gallery.activeTag
                            : copy.gallery.applyBtn}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. Exclusive Themes */}
            {(galleryFilter === 'all' || galleryFilter === 'themes') && (
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                  {copy.gallery.categories.themes}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {PREMIUM_THEMES.map((themeItem) => {
                    const active = draftCustomization.themeId === themeItem.id;
                    return (
                      <div
                        key={themeItem.id}
                        className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${
                          active
                            ? 'border-[#FFD700] bg-[#19140A]'
                            : 'border-white/15 bg-[#111015]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-8 h-8 rounded-xl border border-white/25 shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${themeItem.primaryHex}, ${themeItem.secondaryHex})`,
                            }}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {copy.customize.themes[themeItem.id]}
                            </p>
                            <span className="text-[10px] font-bold uppercase text-[#FFD700]">
                              {active ? copy.gallery.activeTag : copy.gallery.premiumTag}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={savingCustomization}
                          onClick={() =>
                            void persistCustomizationPatch({
                              ...draftCustomization,
                              themeId: themeItem.id,
                              frameId: themeItem.recommendedFrameId,
                              backgroundId: themeItem.recommendedBackgroundId,
                              accentColorId: themeItem.recommendedAccentColorId,
                              decorationId: themeItem.recommendedDecorationId,
                            })
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${
                            active
                              ? 'bg-[#FFD700] text-[#101010]'
                              : 'bg-white/10 hover:bg-[#FFD700]/20 text-white border border-white/15'
                          }`}
                        >
                          {active ? copy.gallery.activeTag : copy.gallery.applyBtn}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. Decorations */}
            {(galleryFilter === 'all' || galleryFilter === 'decorations') && (
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                  {copy.gallery.categories.decorations}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {PREMIUM_DECORATIONS.map((decId) => {
                    const active = (draftCustomization.decorationId ?? 'gold-aura') === decId;
                    const meta = copy.customize.decorations[decId];
                    return (
                      <div
                        key={decId}
                        className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${
                          active
                            ? 'border-[#FFD700] bg-[#19140A]'
                            : 'border-white/15 bg-[#111015]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {meta.label}
                          </p>
                          <p className="text-[11px] text-white/60 line-clamp-2 mt-0.5">
                            {meta.desc}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={savingCustomization}
                          onClick={() =>
                            void persistCustomizationPatch({
                              ...draftCustomization,
                              decorationId: decId,
                            })
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${
                            active
                              ? 'bg-[#FFD700] text-[#101010]'
                              : 'bg-white/10 hover:bg-[#FFD700]/20 text-white border border-white/15'
                          }`}
                        >
                          {active ? copy.gallery.activeTag : copy.gallery.applyBtn}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Admin-added Dynamic Catalog Releases */}
            {catalogItems.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-white/10">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                  {copy.gallery.adminCatalogTag}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {catalogItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[#D4AF37]/30 bg-[#111015] p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-8 h-8 rounded-xl border border-white/25 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${item.primaryHex}, ${item.secondaryHex || '#101010'})`,
                          }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-white/60 truncate">
                            {item.description}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={savingCustomization}
                        onClick={() =>
                          void persistCustomizationPatch({
                            ...draftCustomization,
                            accentColorId: 'custom',
                            customAccentHex: isValidHexColor(item.primaryHex)
                              ? item.primaryHex
                              : '#FFD700',
                            ...(item.category === 'background' &&
                            isValidCustomBackgroundUrl(item.previewImageUrl)
                              ? {
                                  backgroundId: 'custom',
                                  customBackgroundUrl: item.previewImageUrl,
                                }
                              : {}),
                          })
                        }
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-[#FFD700]/20 text-white border border-white/15 cursor-pointer shrink-0"
                      >
                        {copy.gallery.applyBtn}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: PROFILE STUDIO (LIVE PREVIEW + ALL CUSTOMIZATION CONTROLS) */}
      {activeTab === 'customize' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-6 space-y-4">
            <div className="rounded-3xl border border-[#D4AF37]/30 bg-[#09090C] p-4 sm:p-5 space-y-4">
              <PremiumProfilePreview
                profile={profile}
                customization={draftCustomization}
                language={language}
                locked={!isMyPremiumActive}
              />

              {!isMyPremiumActive ? (
                <div className="rounded-2xl border border-amber-500/35 bg-[#151008] p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-amber-200">
                        {copy.customize.lockedBannerTitle}
                      </p>
                      <p className="text-xs text-white/70 leading-relaxed">
                        {copy.customize.lockedBannerDesc}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('plans')}
                    className="w-full min-h-[40px] rounded-xl bg-gradient-to-r from-[#C89B2B] via-[#F2D16B] to-[#C89B2B] text-[#09090B] text-xs font-bold cursor-pointer hover:brightness-105 transition"
                  >
                    {copy.customize.lockedGoPlansBtn}
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={savingCustomization}
                    onClick={() => void handleSaveCustomization()}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#C89B2B] via-[#F2D16B] to-[#C89B2B] text-[#09090B] text-sm font-bold inline-flex items-center justify-center gap-2 hover:brightness-105 transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <BadgeCheck className="w-4 h-4" />
                    <span>
                      {savingCustomization
                        ? copy.customize.savingBtn
                        : copy.customize.saveBtn}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={savingCustomization}
                    onClick={() =>
                      setDraftCustomization({ ...DEFAULT_PREMIUM_CUSTOMIZATION })
                    }
                    title={copy.customize.resetBtn}
                    aria-label={copy.customize.resetBtn}
                    className="min-h-[44px] px-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-white/80 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-3xl border border-[#D4AF37]/25 bg-[#09090C] p-5 space-y-6">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  {copy.customize.title}
                </h2>
                <p className="text-xs text-white/65 mt-0.5">
                  {copy.customize.subtitle}
                </p>
              </div>

              {/* A. Profile Colors (8 presets + Custom HEX) */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                  {copy.customize.colorSection}
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {PREMIUM_COLORS.map((col) => {
                    const selected = draftCustomization.accentColorId === col.id;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() =>
                          setDraftCustomization((prev) => ({
                            ...prev,
                            accentColorId: col.id,
                            ...(col.id === 'custom' && isValidHexColor(customHexInput)
                              ? { customAccentHex: customHexInput.toUpperCase() }
                              : {}),
                          }))
                        }
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-2 ${
                          selected
                            ? 'border-[#F5D061] bg-[#19140A]'
                            : 'border-white/15 bg-[#111015] hover:border-[#D4AF37]/40'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-full shrink-0 border border-white/25"
                          style={{ background: col.swatchStyle }}
                        />
                        <span className="text-[11px] font-semibold text-white truncate">
                          {copy.customize.colors[col.id]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {draftCustomization.accentColorId === 'custom' && (
                  <div className="p-3 rounded-2xl border border-[#D4AF37]/30 bg-[#12100A] flex flex-wrap items-center gap-3">
                    <label
                      htmlFor="premium-custom-hex-picker"
                      className="text-xs font-semibold text-white/85"
                    >
                      {copy.customize.customHexLabel}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="premium-custom-hex-picker"
                        type="color"
                        value={
                          isValidHexColor(customHexInput) ? customHexInput : '#FFD700'
                        }
                        onChange={(e) => {
                          const hex = e.target.value.toUpperCase();
                          setCustomHexInput(hex);
                          setDraftCustomization((prev) => ({
                            ...prev,
                            accentColorId: 'custom',
                            customAccentHex: hex,
                          }));
                        }}
                        className="w-9 h-9 rounded-lg border border-white/20 bg-transparent cursor-pointer"
                      />
                      <input
                        type="text"
                        value={customHexInput}
                        maxLength={7}
                        onChange={(e) => {
                          const val = e.target.value.trim().toUpperCase();
                          setCustomHexInput(val);
                          if (isValidHexColor(val)) {
                            setDraftCustomization((prev) => ({
                              ...prev,
                              accentColorId: 'custom',
                              customAccentHex: val,
                            }));
                          }
                        }}
                        placeholder="#FFD700"
                        className="w-28 h-9 px-2.5 rounded-lg border border-white/15 bg-black/50 text-xs font-mono text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* B. Color Themes */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                  {copy.customize.themeSection}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {PREMIUM_THEMES.map((themeItem) => {
                    const selected = draftCustomization.themeId === themeItem.id;
                    return (
                      <button
                        key={themeItem.id}
                        type="button"
                        onClick={() =>
                          setDraftCustomization((prev) => ({
                            ...prev,
                            themeId: themeItem.id,
                          }))
                        }
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                          selected
                            ? 'border-[#F5D061] bg-[#19140A]'
                            : 'border-white/15 bg-[#111015] hover:border-[#D4AF37]/40'
                        }`}
                      >
                        <span
                          className="w-6 h-6 rounded-full shrink-0 border border-white/25"
                          style={{
                            background: `linear-gradient(135deg, ${themeItem.primaryHex}, ${themeItem.secondaryHex})`,
                          }}
                        />
                        <span className="text-xs font-semibold text-white truncate">
                          {copy.customize.themes[themeItem.id]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* C. Animated Avatar Frames (10+ styles, frame-only highlight) */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                  {copy.customize.frameSection}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {visibleFrames.map((frame) => {
                    const selected = draftCustomization.frameId === frame.id;
                    return (
                      <button
                        key={frame.id}
                        type="button"
                        onClick={() =>
                          setDraftCustomization((prev) => ({
                            ...prev,
                            frameId: frame.id,
                          }))
                        }
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                          selected
                            ? 'border-[#F5D061] bg-[#19140A]'
                            : 'border-white/15 bg-[#111015] hover:border-[#D4AF37]/40'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-full p-[2.5px] shrink-0 flex items-center justify-center ${frame.previewRingClass}`}
                        >
                          <span className="w-full h-full rounded-full bg-[#09090C]" />
                        </span>
                        <span className="text-xs font-semibold text-white truncate">
                          {copy.customize.frames[frame.id]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* D. Profile Backgrounds (15+ presets + Custom Upload/URL) */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                  {copy.customize.backgroundSection}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {visibleBackgrounds.map((bg) => {
                    const selected = draftCustomization.backgroundId === bg.id;
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() =>
                          setDraftCustomization((prev) => ({
                            ...prev,
                            backgroundId: bg.id,
                          }))
                        }
                        className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer space-y-2 ${
                          selected
                            ? 'border-[#F5D061] bg-[#19140A]'
                            : 'border-white/15 bg-[#111015] hover:border-[#D4AF37]/40'
                        }`}
                      >
                        <div
                          className={`h-10 w-full rounded-xl border border-white/10 ${bg.swatchClass}`}
                        />
                        <p className="text-xs font-semibold text-white truncate">
                          {copy.customize.backgrounds[bg.id]}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {draftCustomization.backgroundId === 'custom' && (
                  <div className="p-3.5 rounded-2xl border border-[#D4AF37]/30 bg-[#12100A] space-y-3">
                    <div>
                      <p className="text-xs font-bold text-white">
                        {copy.customize.customBgLabel}
                      </p>
                      <p className="text-[11px] text-white/60 mt-0.5">
                        {copy.customize.customBgHint}
                      </p>
                    </div>
                    <input
                      ref={bgFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleUploadCustomBackground(e)}
                      className="hidden"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingCustomBg}
                        onClick={() => bgFileInputRef.current?.click()}
                        className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-[#B8860B] via-[#FFD700] to-[#B8860B] text-[#101010] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>{copy.customize.customBgUploadBtn}</span>
                      </button>

                      {draftCustomization.customBackgroundUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomBgUrlInput('');
                            setDraftCustomization((prev) => ({
                              ...prev,
                              customBackgroundUrl: undefined,
                            }));
                          }}
                          className="min-h-[38px] px-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-white/80 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{copy.customize.customBgClearBtn}</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        value={customBgUrlInput}
                        onChange={(e) => {
                          const val = e.target.value.trim();
                          setCustomBgUrlInput(val);
                          if (val.startsWith('https://')) {
                            setDraftCustomization((prev) => ({
                              ...prev,
                              backgroundId: 'custom',
                              customBackgroundUrl: val,
                            }));
                          }
                        }}
                        placeholder="https://..."
                        className="flex-1 h-9 px-3 rounded-lg border border-white/15 bg-black/50 text-xs text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* E. Exclusive Profile Styles */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                  {copy.customize.styleSection}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PREMIUM_PROFILE_STYLES.map((styleId) => {
                    const selected = draftCustomization.profileStyleId === styleId;
                    const styleMeta = copy.customize.styles[styleId];
                    return (
                      <button
                        key={styleId}
                        type="button"
                        onClick={() =>
                          setDraftCustomization((prev) => ({
                            ...prev,
                            profileStyleId: styleId,
                          }))
                        }
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1 ${
                          selected
                            ? 'border-[#F5D061] bg-[#19140A]'
                            : 'border-white/15 bg-[#111015] hover:border-[#D4AF37]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white">
                            {styleMeta.label}
                          </span>
                          {selected && <Check className="w-4 h-4 text-[#F5D061]" />}
                        </div>
                        <p className="text-xs text-white/65 leading-relaxed">
                          {styleMeta.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* F. Extra Profile Decorations */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                  {copy.customize.decorationSection}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PREMIUM_DECORATIONS.map((decId) => {
                    const selected =
                      (draftCustomization.decorationId ?? 'gold-aura') === decId;
                    const meta = copy.customize.decorations[decId];
                    return (
                      <button
                        key={decId}
                        type="button"
                        onClick={() =>
                          setDraftCustomization((prev) => ({
                            ...prev,
                            decorationId: decId,
                          }))
                        }
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer space-y-1 ${
                          selected
                            ? 'border-[#F5D061] bg-[#19140A]'
                            : 'border-white/15 bg-[#111015] hover:border-[#D4AF37]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">
                            {meta.label}
                          </span>
                          {selected && <Check className="w-3.5 h-3.5 text-[#F5D061]" />}
                        </div>
                        <p className="text-[11px] text-white/60 leading-relaxed">
                          {meta.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MOJE PREMIUM / SUBSCRIPTION MANAGEMENT */}
      {activeTab === 'manage' && (
        <div className="space-y-5">
          <section className="rounded-3xl border border-[#D4AF37]/25 bg-[#09090C] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  {copy.manage.title}
                </h2>
                <p className="text-xs text-white/65 mt-0.5">{copy.manage.subtitle}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                isLoading={premiumLoading}
                onClick={() => void refreshPremiumState()}
              >
                {t.common.refresh}
              </Button>
            </div>

            {effectiveStatus === 'none' && !premiumSubscription ? (
              <div className="rounded-2xl border border-white/15 bg-[#111015] p-5 space-y-3">
                <p className="text-sm font-bold text-white">{copy.manage.noSubTitle}</p>
                <p className="text-xs text-white/70">{copy.manage.noSubDesc}</p>
                <button
                  type="button"
                  onClick={() => setActiveTab('plans')}
                  className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-[#C89B2B] via-[#F2D16B] to-[#C89B2B] text-[#09090B] text-xs font-bold cursor-pointer hover:brightness-105"
                >
                  {copy.customize.lockedGoPlansBtn}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {!isMyPremiumActive && effectiveStatus !== 'none' && (
                  <div className="rounded-2xl border border-amber-500/40 bg-[#171108] p-4 flex items-start gap-3">
                    <Lock className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-amber-200">
                        {copy.manage.expiredTitle}
                      </p>
                      <p className="text-xs text-white/70">{copy.manage.expiredDesc}</p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  <div className="rounded-2xl border border-white/10 bg-[#111015] p-3.5">
                    <p className="text-[11px] text-white/55">{copy.manage.planLabel}</p>
                    <p className="text-sm font-bold text-white mt-1">
                      {isOnActiveTrial
                        ? copy.trial.bannerTag
                        : copy.plans[currentPlanMeta.id].name}
                    </p>
                    <p className="text-xs text-[#F5D061] font-semibold tabular-nums mt-0.5">
                      {isOnActiveTrial ? '0,00 zł' : currentPlanMeta.priceFormattedPln}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-[#111015] p-3.5">
                    <p className="text-[11px] text-white/55">{copy.manage.statusLabel}</p>
                    <p className="text-sm font-bold text-[#F5D061] mt-1">{statusLabel}</p>
                    <p className="text-xs text-white/60 tabular-nums mt-0.5">
                      {isMyPremiumActive ? `${remainingDays} dni` : '0 dni'}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-[#111015] p-3.5">
                    <p className="text-[11px] text-white/55">{copy.startedAtLabel}</p>
                    <p className="text-sm font-bold text-white tabular-nums mt-1">
                      {formatDateReadable(effectiveStartedAt, locale)}
                    </p>
                    <p className="text-xs text-white/60 mt-0.5">{copy.expiresAtLabel}</p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-[#111015] p-3.5">
                    <p className="text-[11px] text-white/55">{copy.manage.autoRenewLabel}</p>
                    <p className="text-sm font-bold text-white mt-1">
                      {profile?.premiumAutoRenew || premiumSubscription?.autoRenew
                        ? copy.manage.autoRenewOn
                        : copy.manage.autoRenewOff}
                    </p>
                    <p className="text-xs text-white/60 tabular-nums mt-0.5">
                      {formatDateReadable(effectiveExpiresAt, locale)}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-[#111015] p-3.5 col-span-2 sm:col-span-1">
                    <p className="text-[11px] text-white/55">{copy.manage.providerLabel}</p>
                    <p className="text-sm font-bold text-white mt-1">
                      {providerDisplayLabel}
                    </p>
                    <p className="text-xs text-white/60 mt-0.5 truncate">
                      {premiumSubscription?.providerTransactionId || '—'}
                    </p>
                  </div>
                </div>

                {isMyPremiumActive && (
                  <div className="rounded-2xl border border-white/10 bg-[#111015] p-4 space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                      {copy.manage.unlockedFeaturesTitle}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-white/80">
                      {copy.planBenefits.map((item) => (
                        <div key={item} className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-[#FFD700] shrink-0" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('plans')}
                    className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#C89B2B] via-[#F2D16B] to-[#C89B2B] text-[#09090B] text-xs font-bold cursor-pointer hover:brightness-105 whitespace-nowrap"
                  >
                    {copy.manage.manageActionBtn}
                  </button>

                  {premiumSubscription?.stripeCustomerId && isPaymentsConfigured && (
                    <button
                      type="button"
                      disabled={openingPortal}
                      onClick={() => void handleOpenBillingPortal()}
                      className="min-h-[42px] px-4 rounded-xl border border-[#D4AF37]/45 bg-[#19140A] hover:bg-[#241C0E] text-[#F7DF8A] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap disabled:opacity-60"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>
                        {openingPortal
                          ? language === 'pl'
                            ? 'Otwieranie portalu Stripe...'
                            : 'Opening Stripe portal...'
                          : language === 'pl'
                          ? 'Zarządzaj kartą i fakturami w Stripe'
                          : 'Manage Card & Invoices in Stripe'}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {isMyPremiumActive && effectiveStatus === 'active' && (
                    <button
                      type="button"
                      onClick={() => setCancelModalOpen(true)}
                      className="min-h-[42px] px-4 rounded-xl border border-rose-500/40 bg-rose-950/30 hover:bg-rose-950/55 text-rose-200 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                    >
                      {copy.manage.cancelBtn}
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Payment History Ledger */}
          <section className="rounded-3xl border border-[#D4AF37]/20 bg-[#09090C] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#F5D061]" />
              <h3 className="font-display text-base font-bold text-white">
                {copy.manage.historyTitle}
              </h3>
            </div>

            {premiumPayments.length === 0 ? (
              <p className="text-xs text-white/60">{copy.manage.historyEmpty}</p>
            ) : (
              <div className="space-y-2">
                {premiumPayments.map((pay) => (
                  <div
                    key={pay.id}
                    className="rounded-2xl border border-white/10 bg-[#111015] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-white">
                        {pay.provider === 'trial'
                          ? copy.trial.providerLabel
                          : copy.plans[pay.planId].name}
                      </p>
                      <p className="text-white/55 tabular-nums">
                        {formatDateReadable(pay.periodStart, locale)} →{' '}
                        {formatDateReadable(pay.periodEnd, locale)}
                      </p>
                    </div>
                    <div className="text-right space-y-0.5">
                      <p className="font-bold text-[#F5D061] tabular-nums">
                        {formatPlnFromGrosze(pay.amountGrosze, locale)}
                      </p>
                      <p
                        className={`text-[11px] ${
                          pay.status === 'failed'
                            ? 'text-rose-300'
                            : pay.status === 'refunded'
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                        }`}
                      >
                        {pay.status === 'failed'
                          ? copy.manage.historyFailed
                          : pay.status === 'refunded'
                          ? copy.manage.historyRefunded
                          : pay.provider === 'trial'
                          ? copy.trial.bannerTag
                          : copy.manage.historyPaid}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Premium Email Notifications & Delivery History */}
          <section className="rounded-3xl border border-[#D4AF37]/25 bg-[#09090C] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#F5D061]" />
                  <h3 className="font-display text-base font-bold text-white">
                    {copy.emailNotifications.title}
                  </h3>
                </div>
                <p className="text-xs text-white/65 max-w-2xl">
                  {copy.emailNotifications.subtitle}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
                  (livePaymentConfig ?? premiumPaymentConfig)?.emailConfigured
                    ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                    : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    (livePaymentConfig ?? premiumPaymentConfig)?.emailConfigured
                      ? 'bg-emerald-400'
                      : 'bg-amber-400'
                  }`}
                />
                {(livePaymentConfig ?? premiumPaymentConfig)?.emailConfigured
                  ? `${copy.emailNotifications.gatewayReadyLabel} (${((livePaymentConfig ?? premiumPaymentConfig)?.emailProvider || 'smtp').toUpperCase()})`
                  : copy.emailNotifications.gatewayUnconfiguredLabel}
              </span>
            </div>

            {!(livePaymentConfig ?? premiumPaymentConfig)?.emailConfigured && (
              <div className="rounded-2xl border border-amber-500/30 bg-[#171108] p-3.5 text-xs text-amber-200/90 leading-relaxed">
                {copy.emailNotifications.gatewayUnconfiguredHint}
              </div>
            )}

            <div className="rounded-2xl border border-white/10 bg-[#111015] p-4 space-y-3">
              <Switch
                id="premium-email-notifications-toggle"
                checked={userSettings?.emailNotifications ?? true}
                disabled={savingEmailPref}
                onChange={(checked) => void handleToggleEmailNotifications(checked)}
                label={copy.emailNotifications.toggleLabel}
                description={copy.emailNotifications.toggleDesc}
              />

              <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="text-white/70">
                  <span>{copy.emailNotifications.recipientLabel}: </span>
                  <span className="font-semibold text-white font-mono-tabular">
                    {firebaseUser?.email || '—'}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Send className="w-3.5 h-3.5" />}
                  isLoading={sendingTestEmail}
                  onClick={() => void handleSendTestEmail()}
                >
                  {copy.emailNotifications.testBtn}
                </Button>
              </div>
            </div>

            <GmailNotificationsCard
              variant="dark-gold"
              recipientEmail={firebaseUser?.email}
              recipientName={profile?.displayName}
              planId={
                (profile?.premiumPlan ?? premiumSubscription?.planId ?? selectedPlan) as
                  | 'monthly'
                  | 'quarterly'
                  | 'yearly'
              }
              expiresAt={premiumSubscription?.expiresAt}
            />

            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#F5D061]">
                {copy.emailNotifications.logsTitle}
              </p>
              {premiumEmailLogs.length === 0 ? (
                <p className="text-xs text-white/60">
                  {copy.emailNotifications.logsEmpty}
                </p>
              ) : (
                <div className="space-y-2">
                  {premiumEmailLogs.map((logItem) => (
                    <div
                      key={logItem.id}
                      className="rounded-2xl border border-white/10 bg-[#111015] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-semibold text-white truncate">
                          {logItem.subject}
                        </p>
                        <p className="text-white/55 truncate">
                          {copy.emailNotifications.events[logItem.eventType]} ·{' '}
                          {logItem.recipientMasked} ·{' '}
                          {formatDateReadable(logItem.createdAt, locale)}
                        </p>
                        {logItem.errorMessage && (
                          <p className="text-[11px] text-amber-300/85">
                            {logItem.errorMessage}
                          </p>
                        )}
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                          logItem.status === 'sent'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : logItem.status === 'failed'
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {logItem.status === 'sent'
                          ? copy.emailNotifications.statusSent
                          : logItem.status === 'failed'
                          ? copy.emailNotifications.statusFailed
                          : copy.emailNotifications.statusSkipped}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Pre-Checkout Confirmation Modal */}
      <Modal
        isOpen={checkoutConfirmOpen}
        onClose={() => {
          if (!checkoutBusy) setCheckoutConfirmOpen(false);
        }}
        title={copy.checkoutModal.title}
        description={copy.checkoutModal.subtitle}
        footer={
          <>
            <Button
              variant="ghost"
              disabled={checkoutBusy}
              onClick={() => setCheckoutConfirmOpen(false)}
            >
              {copy.checkoutModal.backBtn}
            </Button>
            <Button
              variant="primary"
              disabled={!checkoutTermsAccepted || !isPaymentsConfigured}
              isLoading={checkoutBusy}
              onClick={() => void handleConfirmedCheckout()}
            >
              {isPaymentsConfigured
                ? copy.checkoutModal.confirmProceedBtn
                : copy.checkout.notConfiguredBtn}
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--vs-ink-muted)]">
                {copy.checkoutModal.selectedPlanLabel}
              </span>
              <span className="font-bold text-[var(--vs-ink)]">
                {copy.plans[selectedPlan].name}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--vs-ink-muted)]">
                {copy.checkoutModal.totalPriceLabel}
              </span>
              <span className="font-bold text-[#B8860B] dark:text-[#FFD700] tabular-nums">
                {selectedPlanMeta.priceFormattedPln}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--vs-ink-muted)]">
                {copy.checkoutModal.durationLabel}
              </span>
              <span className="font-semibold text-[var(--vs-ink)]">
                {copy.plans[selectedPlan].period}
              </span>
            </div>
            {isTrialEligibleForStripe && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-2">
                <span className="font-semibold text-[#B8860B] dark:text-[#FFD700]">
                  {language === 'pl' ? '7 dni próbnych (dzisiaj)' : '7-day free trial (today)'}
                </span>
                <span className="font-bold text-[#B8860B] dark:text-[#FFD700] tabular-nums">
                  0,00 zł · {language === 'pl' ? `potem ${selectedPlanMeta.priceFormattedPln}` : `then ${selectedPlanMeta.priceFormattedPln}`}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-[var(--vs-border)] space-y-1">
              <p className="font-semibold text-[var(--vs-ink)]">
                {copy.checkoutModal.renewalLabel}
              </p>
              <p className="text-[var(--vs-ink-secondary)]">
                {copy.checkoutModal.renewalValue}
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-[var(--vs-ink)]">
                {copy.checkoutModal.cancelTermsLabel}
              </p>
              <p className="text-[var(--vs-ink-secondary)]">
                {copy.checkoutModal.cancelTermsValue}
              </p>
            </div>
          </div>

          {!isPaymentsConfigured && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-200 space-y-1">
              <p className="font-bold">{copy.checkout.notConfiguredTitle}</p>
              <p>{copy.checkout.notConfiguredDesc}</p>
            </div>
          )}

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={checkoutTermsAccepted}
              onChange={(e) => setCheckoutTermsAccepted(e.target.checked)}
              className="mt-0.5 rounded border-[var(--vs-border-strong)]"
            />
            <span className="text-[var(--vs-ink-secondary)] leading-relaxed">
              {copy.checkoutModal.confirmCheckboxLabel}
            </span>
          </label>
        </div>
      </Modal>

      {/* Cancel Subscription Confirmation Modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => {
          if (!cancellingSub) setCancelModalOpen(false);
        }}
        title={copy.manage.cancelConfirmTitle}
        description={copy.manage.cancelConfirmDesc}
        footer={
          <>
            <Button
              variant="ghost"
              disabled={cancellingSub}
              onClick={() => setCancelModalOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              variant="danger"
              isLoading={cancellingSub}
              onClick={() => void handleConfirmCancelSubscription()}
            >
              {copy.manage.cancelConfirmBtn}
            </Button>
          </>
        }
      >
        <p className="text-xs text-[var(--vs-ink-secondary)]">
          {copy.expiresAtLabel}: {formatDateReadable(effectiveExpiresAt, locale)}
        </p>
      </Modal>
    </div>
  );
}

export function PremiumPage() {
  return <PremiumHubContent />;
}
