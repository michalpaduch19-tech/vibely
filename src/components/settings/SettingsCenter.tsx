import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Accessibility,
  ArrowLeft,
  Ban,
  Bell,
  CheckCircle2,
  ChevronRight,
  Clapperboard,
  Clock,
  Crown,
  Download,
  Edit3,
  Eye,
  FileText,
  Globe,
  HardDrive,
  Info,
  KeyRound,
  Lock,
  LogOut,
  MailCheck,
  MessageSquare,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  CirclesSettingsPanel,
  ClipsSettingsPanel,
  CreatorToolsSettingsPanel,
  MessagesSettingsPanel,
} from './SettingsV3Panels';
import { GmailNotificationsCard } from '../workspace/GmailNotificationsCard';
import { PushNotificationsCard } from './PushNotificationsCard';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { interpolate, TRANSLATIONS } from '../../i18n';
import { getPremiumCopy } from '../../i18n/premiumCopy';
import { PremiumHubContent } from '../../pages/PremiumPage';
import { formatUserFriendlyError } from '../../services/firebase/errors';
import {
  getAuthProviderType,
  getAuthSessionSummary,
  isAccountVerified,
  reloadCurrentUser,
} from '../../services/firebase/authService';
import {
  AccentColorId,
  AppLanguage,
  CommentPolicy,
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  DEFAULT_NOTIFICATION_PREFERENCES,
  DEFAULT_SETTINGS_V3,
  FontScaleOption,
  InteractionPolicy,
  LANGUAGE_NATIVE_LABELS,
  NotificationCategoryPreferences,
  SettingsV3Preferences,
  SUPPORTED_LANGUAGES,
  ThemeMode,
  UserReportRecord,
  VibeVisibility,
} from '../../types/vibe';
import { AccountDeletionModal } from '../auth/AccountDeletionModal';
import { LegalDocType, LegalModal } from '../legal/LegalModal';
import { INFO_DOC_IDS, INFO_DOC_PATHS } from '../../data/infoPagesContent';
import { EditProfileModal, FollowRequestsModal } from '../profile/ProfileModals';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState, ErrorState, Skeleton } from '../ui/FeedbackStates';
import {
  Input,
  SegmentedControl,
  Select,
  Switch,
  Textarea,
} from '../ui/FormControls';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { LowPowerPreference } from '../../utils/devicePerformance';

export type SettingsSectionId =
  | 'account'
  | 'appearance'
  | 'language_a11y'
  | 'privacy'
  | 'messages'
  | 'notifications'
  | 'clips'
  | 'circles'
  | 'creator'
  | 'security'
  | 'data'
  | 'safety'
  | 'premium'
  | 'legal'
  | 'danger';

const VALID_SECTIONS: ReadonlySet<SettingsSectionId> = new Set<SettingsSectionId>([
  'account',
  'appearance',
  'language_a11y',
  'privacy',
  'messages',
  'notifications',
  'clips',
  'circles',
  'creator',
  'security',
  'data',
  'safety',
  'premium',
  'legal',
  'danger',
]);

const LEGACY_SECTION_ALIASES: Record<string, SettingsSectionId> = {
  profile: 'account',
  language: 'language_a11y',
  accessibility: 'language_a11y',
  recommendations: 'clips',
  about: 'legal',
};

const LAST_SECTION_KEY = 'vs_settings_last_v3';
const RECENT_SECTIONS_KEY = 'vs_settings_recent_v3';

function normalizeSectionId(raw: string | null | undefined): SettingsSectionId | null {
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  if (VALID_SECTIONS.has(key as SettingsSectionId)) {
    return key as SettingsSectionId;
  }
  return LEGACY_SECTION_ALIASES[key] ?? null;
}

function parseSectionFromHash(hash: string): SettingsSectionId | null {
  if (!hash) return null;
  const clean = hash.replace(/^#/, '');
  const candidate = clean.startsWith('vs-settings-')
    ? clean.slice('vs-settings-'.length)
    : clean;
  return normalizeSectionId(candidate);
}

function readStoredRecentSections(): SettingsSectionId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SECTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const normalized = parsed
      .map((item) => (typeof item === 'string' ? normalizeSectionId(item) : null))
      .filter((item): item is SettingsSectionId => item !== null);
    return Array.from(new Set(normalized)).slice(0, 4);
  } catch {
    return [];
  }
}

function readStoredLastSection(): SettingsSectionId | null {
  if (typeof window === 'undefined') return null;
  try {
    return normalizeSectionId(window.localStorage.getItem(LAST_SECTION_KEY));
  } catch {
    return null;
  }
}

const SECTION_KEYWORDS: Record<SettingsSectionId, string> = {
  account:
    'konto profil email handle nick login logowanie edycja bio status lokalizacja creator twórca premium',
  appearance:
    'wygląd motyw ciemny jasny dark light accent kolor akcent karty ikony animacje gradient nawigacja podgląd personalizacja',
  language_a11y:
    'język language dostępność accessibility kontrast czcionka rozmiar tekst ruch motion energia oszczędzanie interlinia',
  privacy:
    'prywatność prywatne publiczne widoczność obserwujący obserwowani online aktywność komentowanie oznaczanie tagowanie udostępnianie zablokowani filtr rekomendacje',
  messages:
    'wiadomości czaty dm odczyt pisanie zaproszenia jakość zdjęcia multimedia auto usuwanie archiwizacja tapeta tło dymki motyw czatu grupy',
  notifications:
    'powiadomienia push email gmail dzwonek focus cisza godziny nocne grupowanie polubienia komentarze odpowiedzi obserwacje vibeclips vibecircle system',
  clips:
    'vibeclips rolki wideo video autoplay odtwarzanie dźwięk wyciszony napisy captions pobieranie remiks historia zapisane polubione rekomendacje algorytm',
  circles:
    'społeczność vibecircle grupy kręgi zaproszenia role admin moderator wydarzenia współtworzenie albumy kolekcje',
  creator:
    'twórca creator hub statystyki analityka szkice publikacja współpraca collab studio portfolio biznes email',
  security:
    'bezpieczeństwo hasło password reset sesja wyloguj alerty 2fa weryfikacja email passkeys urządzenia odzyskiwanie',
  data:
    'dane pamięć cache eksport json statystyki retencja przechowywanie powiadomienia kolekcje zablokowani',
  safety:
    'bezpieczeństwo safety zgłoszenia raporty moderacja pomoc ograniczenia tryb młodzieżowy youth',
  premium:
    'premium subskrypcja trial vip ramka złoty odznaka płatność',
  legal:
    'dokumenty regulamin prywatność polityka zgody wiek wersja informacje o aplikacji pwa instaluj kontakt pomoc',
  danger:
    'usuń usunięcie dezaktywacja dezaktywuj konto wyłącz niebezpieczne danger delete',
};

interface SettingsCenterProps {
  standalone?: boolean;
  onJumpToProfileTab?: (tab: 'posts') => void;
}

const ACCENT_OPTIONS: {
  id: AccentColorId;
  lightSwatch: string;
  darkSwatch: string;
}[] = [
  { id: 'violet', lightSwatch: '#5B37EB', darkSwatch: '#6D4AFF' },
  { id: 'blue', lightSwatch: '#2563EB', darkSwatch: '#3B82F6' },
  { id: 'mint', lightSwatch: '#0F766E', darkSwatch: '#10B981' },
  { id: 'lavender', lightSwatch: '#6D28D9', darkSwatch: '#7C3AED' },
];

export function SettingsCenter({
  standalone = false,
}: SettingsCenterProps) {
  const { currentSearch, navigateToPath } = useRouter();
  const {
    theme,
    setTheme,
    accentColor,
    setAccentColor,
    accessibility,
    setAccessibility,
    resetAccessibility,
    lowPowerMode,
    isLowPower,
    setLowPowerMode,
  } = useTheme();
  const {
    language,
    languageMode,
    browserLanguage,
    setLanguage,
    useBrowserLanguage,
    t,
    format,
  } = useLanguage();
  const { showToast } = useToast();
  const {
    firebaseUser,
    profile,
    userSettings,
    recommendationPreferences,
    items,
    activities,
    savedIds,
    collections,
    blockedUsers,
    incomingFollowRequests,
    updateProfile,
    saveUserSettings,
    acceptAllFollowRequests,
    unblockUser,
    staffRole,
    youthSafeMode,
    isMyPremiumActive,
    effectiveMyPremiumCustomization,
    sendResetPassword,
    changePassword,
    resendVerification,
    refreshEmailVerification,
    logout,
    exportMyData,
    fetchMyReports,
    clearLocalCache,
    clearActivities,
  } = useWorkspace();

  const initialQuerySection = useMemo<SettingsSectionId | null>(() => {
    const params = new URLSearchParams(currentSearch);
    const sec = normalizeSectionId(params.get('section'));
    if (sec) return sec;
    if (params.get('checkout')) return 'premium';
    return null;
  }, [currentSearch]);

  const initialHashSection =
    typeof window !== 'undefined' ? parseSectionFromHash(window.location.hash) : null;

  const isPl = language === 'pl';

  const [activeSection, setActiveSection] = useState<SettingsSectionId>(
    () => initialQuerySection ?? initialHashSection ?? readStoredLastSection() ?? 'account'
  );
  const [mobileDetailOpen, setMobileDetailOpen] = useState<boolean>(
    Boolean(initialQuerySection ?? initialHashSection)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [recentSections, setRecentSections] = useState<SettingsSectionId[]>(() =>
    readStoredRecentSections()
  );
  const [saveIndicator, setSaveIndicator] = useState<'idle' | 'saving' | 'saved'>('idle');

  // Modals
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [followRequestsOpen, setFollowRequestsOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [confirmDeactivateOpen, setConfirmDeactivateOpen] = useState(false);

  // Quick Profile inline editor state
  const [quickDisplayName, setQuickDisplayName] = useState(profile?.displayName ?? '');
  const [quickStatusText, setQuickStatusText] = useState(profile?.statusText ?? '');
  const [quickLocation, setQuickLocation] = useState(profile?.location ?? '');
  const [quickBio, setQuickBio] = useState(profile?.bio ?? '');
  const [quickProfileError, setQuickProfileError] = useState<string | null>(null);
  const [isSavingQuickProfile, setIsSavingQuickProfile] = useState(false);

  // Privacy & Follow requests action state
  const [isAcceptingAll, setIsAcceptingAll] = useState(false);

  // Security: sessions + change password + reset
  const [isRefreshingSession, setIsRefreshingSession] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Data export & clear notifications
  const [isExportingData, setIsExportingData] = useState(false);
  const [isClearingNotifs, setIsClearingNotifs] = useState(false);

  // Safety Center reports state
  const [reports, setReports] = useState<UserReportRecord[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState<string | null>(null);

  const hasQuickProfileChanges = useMemo(() => {
    if (!profile) return false;
    return (
      quickDisplayName !== (profile.displayName ?? '') ||
      quickStatusText !== (profile.statusText ?? '') ||
      quickLocation !== (profile.location ?? '') ||
      quickBio !== (profile.bio ?? '')
    );
  }, [profile, quickBio, quickDisplayName, quickLocation, quickStatusText]);

  const v3 = useMemo<Required<SettingsV3Preferences>>(
    () => ({
      ...DEFAULT_SETTINGS_V3,
      ...(userSettings?.settingsV3 ?? {}),
    }),
    [userSettings?.settingsV3]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(LAST_SECTION_KEY, activeSection);
    } catch {
      // Ignore storage quota issues
    }
  }, [activeSection]);

  useEffect(() => {
    const onHashChange = () => {
      const target = parseSectionFromHash(window.location.hash);
      if (target) {
        setActiveSection(target);
        setMobileDetailOpen(true);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (initialQuerySection) {
      setActiveSection(initialQuerySection);
      setMobileDetailOpen(true);
    }
  }, [initialQuerySection]);

  useEffect(() => {
    if (!profile) return;
    setQuickDisplayName(profile.displayName);
    setQuickStatusText(profile.statusText ?? '');
    setQuickLocation(profile.location ?? '');
    setQuickBio(profile.bio ?? '');
  }, [profile]);

  const loadReports = useCallback(async () => {
    if (!firebaseUser) return;
    setReportsLoading(true);
    setReportsError(null);
    try {
      const list = await fetchMyReports();
      setReports(list);
    } catch (err) {
      setReportsError(err instanceof Error ? err.message : t.settings.myReportsError);
    } finally {
      setReportsLoading(false);
    }
  }, [fetchMyReports, firebaseUser, t.settings.myReportsError]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const providerType = getAuthProviderType(firebaseUser);
  const sessionSummary = getAuthSessionSummary(firebaseUser);
  const notifPrefs = userSettings?.notificationPreferences ?? DEFAULT_NOTIFICATION_PREFERENCES;

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(t.time.locale || 'pl-PL', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    [t.time.locale]
  );

  const formatIsoOrRaw = useCallback(
    (value: string | null | undefined) => {
      if (!value) return '—';
      const parsed = new Date(value);
      if (Number.isNaN(parsed.getTime())) return value;
      return dateFormatter.format(parsed);
    },
    [dateFormatter]
  );

  const isPrivateAccount = Boolean(userSettings?.privateAccount ?? profile?.isPrivate);

  const premiumCopy = useMemo(() => getPremiumCopy(language), [language]);

  const sectionMetaMap = useMemo(() => {
    const map: Record<
      SettingsSectionId,
      {
        id: SettingsSectionId;
        label: string;
        icon: React.ReactNode;
        summary?: string;
        danger?: boolean;
      }
    > = {
      account: {
        id: 'account',
        label: isPl ? 'Konto i profil' : t.settings.navLabels.account,
        icon: <User className="w-4 h-4" />,
        summary: profile?.handle ? `@${profile.handle}` : undefined,
      },
      appearance: {
        id: 'appearance',
        label: isPl ? 'Wygląd i personalizacja' : t.settings.navLabels.appearance,
        icon: <Palette className="w-4 h-4" />,
        summary: `${theme === 'dark' ? (isPl ? 'Ciemny' : 'Dark') : isPl ? 'Jasny' : 'Light'} · ${t.settings.accents[accentColor]}`,
      },
      language_a11y: {
        id: 'language_a11y',
        label: isPl ? 'Język i dostępność' : `${t.settings.navLabels.language} & ${t.settings.navLabels.accessibility}`,
        icon: <Globe className="w-4 h-4" />,
        summary: t.languageNames[language],
      },
      privacy: {
        id: 'privacy',
        label: isPl ? 'Prywatność i kontrola' : t.settings.navLabels.privacy,
        icon: <Lock className="w-4 h-4" />,
        summary: isPrivateAccount
          ? t.profile.privateAccountBadge
          : t.profile.publicAccountBadge,
      },
      messages: {
        id: 'messages',
        label: isPl ? 'Wiadomości i czaty' : 'Messages & Chats',
        icon: <MessageSquare className="w-4 h-4" />,
        summary:
          v3.autoDeleteMessages !== 'off'
            ? v3.autoDeleteMessages
            : v3.readReceipts
            ? isPl
              ? 'Odczyt wł.'
              : 'Read on'
            : undefined,
      },
      notifications: {
        id: 'notifications',
        label: isPl ? 'Powiadomienia' : t.settings.navLabels.notifications,
        icon: <Bell className="w-4 h-4" />,
        summary: v3.focusMode ? (isPl ? 'Skupienie' : 'Focus') : undefined,
      },
      clips: {
        id: 'clips',
        label: 'VibeClips',
        icon: <Clapperboard className="w-4 h-4" />,
        summary:
          recommendationPreferences.mode === 'chronological' ||
          !recommendationPreferences.personalizedEnabled
            ? t.recommendations.feedModeChronological
            : v3.clipsVideoQuality.toUpperCase(),
      },
      circles: {
        id: 'circles',
        label: isPl ? 'Społeczność i VibeCircle' : 'Community & VibeCircle',
        icon: <Users className="w-4 h-4" />,
      },
      creator: {
        id: 'creator',
        label: isPl ? 'Narzędzia twórcy' : 'Creator Tools',
        icon: <Sparkles className="w-4 h-4" />,
        summary: v3.creatorModeEnabled ? (isPl ? 'Aktywny' : 'Active') : undefined,
      },
      security: {
        id: 'security',
        label: isPl ? 'Bezpieczeństwo' : t.settings.navLabels.security,
        icon: <ShieldCheck className="w-4 h-4" />,
      },
      data: {
        id: 'data',
        label: isPl ? 'Dane i pamięć' : t.settings.navLabels.data,
        icon: <HardDrive className="w-4 h-4" />,
      },
      safety: {
        id: 'safety',
        label: isPl ? 'Centrum bezpieczeństwa' : t.settings.navLabels.safety,
        icon: <Shield className="w-4 h-4" />,
      },
      premium: {
        id: 'premium',
        label: premiumCopy.profileCard.menuLabel,
        icon: <Crown className="w-4 h-4 text-[#D4AF37]" />,
        summary: isMyPremiumActive
          ? premiumCopy.statusActive
          : profile?.premiumTrialUsed
          ? '0,50 zł+'
          : '7 dni 0 zł',
      },
      legal: {
        id: 'legal',
        label: isPl ? 'Dokumenty i informacje' : t.settings.navLabels.legal,
        icon: <Scale className="w-4 h-4" />,
        summary: 'Vibely 3.0',
      },
      danger: {
        id: 'danger',
        label: isPl ? 'Usunięcie konta' : t.settings.navLabels.danger,
        icon: <ShieldAlert className="w-4 h-4" />,
        summary: v3.accountDeactivated ? (isPl ? 'Dezaktywowane' : 'Deactivated') : undefined,
        danger: true,
      },
    };
    return map;
  }, [
    accentColor,
    isMyPremiumActive,
    isPl,
    isPrivateAccount,
    language,
    premiumCopy.profileCard.menuLabel,
    premiumCopy.statusActive,
    profile?.handle,
    profile?.premiumTrialUsed,
    recommendationPreferences.mode,
    recommendationPreferences.personalizedEnabled,
    t.languageNames,
    t.profile.privateAccountBadge,
    t.profile.publicAccountBadge,
    t.recommendations.feedModeChronological,
    t.settings.accents,
    t.settings.navLabels,
    theme,
    v3.accountDeactivated,
    v3.autoDeleteMessages,
    v3.clipsVideoQuality,
    v3.creatorModeEnabled,
    v3.focusMode,
    v3.readReceipts,
  ]);

  const settingGroups = useMemo(
    () => [
      {
        id: 'accountAndLook',
        label: isPl ? 'Konto i wygląd' : 'Account & Appearance',
        items: [
          sectionMetaMap.account,
          sectionMetaMap.appearance,
          sectionMetaMap.language_a11y,
        ],
      },
      {
        id: 'privacyAndComms',
        label: isPl ? 'Prywatność i komunikacja' : 'Privacy & Communication',
        items: [
          sectionMetaMap.privacy,
          sectionMetaMap.messages,
          sectionMetaMap.notifications,
        ],
      },
      {
        id: 'contentAndCommunity',
        label: isPl ? 'Treści i społeczność' : 'Content & Community',
        items: [
          sectionMetaMap.clips,
          sectionMetaMap.circles,
          sectionMetaMap.creator,
        ],
      },
      {
        id: 'securityAndSystem',
        label: isPl ? 'Bezpieczeństwo i system' : 'Security & System',
        items: [
          sectionMetaMap.security,
          sectionMetaMap.data,
          sectionMetaMap.safety,
          sectionMetaMap.premium,
          sectionMetaMap.legal,
          sectionMetaMap.danger,
        ],
      },
    ],
    [isPl, sectionMetaMap]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!normalizedQuery) return settingGroups;
    return settingGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          const haystack = `${item.label} ${item.summary ?? ''} ${SECTION_KEYWORDS[item.id]}`.toLowerCase();
          return haystack.includes(normalizedQuery);
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [normalizedQuery, settingGroups]);

  const selectSection = (sectionId: SettingsSectionId, openMobileDetail = false) => {
    setActiveSection(sectionId);
    setRecentSections((prev) => {
      const next = [sectionId, ...prev.filter((id) => id !== sectionId)].slice(0, 4);
      try {
        window.localStorage.setItem(RECENT_SECTIONS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LAST_SECTION_KEY, sectionId);
      } catch {
        // Ignore storage errors
      }
    }
    if (openMobileDetail) {
      setMobileDetailOpen(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const persistSettingsPatch = async (
    patch: Parameters<typeof saveUserSettings>[0],
    feedbackTitle?: string,
    throwOnError = false
  ) => {
    setSaveIndicator('saving');
    try {
      await saveUserSettings(patch);
      setSaveIndicator('saved');
      if (feedbackTitle) {
        showToast({ variant: 'success', title: feedbackTitle });
      }
      window.setTimeout(() => {
        setSaveIndicator((prev) => (prev === 'saved' ? 'idle' : prev));
      }, 2200);
    } catch (err) {
      setSaveIndicator('idle');
      showToast({
        variant: 'error',
        title: t.settings.toastSettingError,
        description: formatUserFriendlyError(err),
      });
      if (throwOnError) throw err;
    }
  };

  const updateV3 = async (
    patch: Partial<SettingsV3Preferences>,
    toastText?: string
  ) => {
    await persistSettingsPatch(
      { settingsV3: patch },
      toastText ?? (isPl ? 'Ustawienie zapisane' : 'Setting saved')
    );
  };

  const updateCore = async (
    patch: Partial<Parameters<typeof saveUserSettings>[0]>,
    toastText?: string
  ) => {
    await persistSettingsPatch(
      patch,
      toastText ?? (isPl ? 'Ustawienie zapisane' : 'Setting saved')
    );
  };

  const handleLanguageSelect = async (nextLang: AppLanguage) => {
    setLanguage(nextLang);
    const nextDict = TRANSLATIONS[nextLang];
    await persistSettingsPatch(
      { language: nextLang },
      interpolate(nextDict.settings.toastLanguageUpdated, {
        lang: nextDict.languageNames[nextLang],
      })
    );
  };

  const handleBrowserLanguageDetect = async () => {
    const detected = useBrowserLanguage();
    const nextDict = TRANSLATIONS[detected];
    await persistSettingsPatch(
      { language: detected },
      interpolate(nextDict.settings.toastBrowserLanguageDetected, {
        lang: nextDict.languageNames[detected],
      })
    );
  };

  const handleSaveQuickProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!profile) return;
    if (quickDisplayName.trim().length < 2) {
      setQuickProfileError(t.profile.validationDisplayName);
      return;
    }
    setIsSavingQuickProfile(true);
    setQuickProfileError(null);
    try {
      await updateProfile({
        displayName: quickDisplayName,
        handle: profile.handle,
        bio: quickBio,
        statusText: quickStatusText,
        location: quickLocation,
        preferredMood: profile.preferredMood,
        profileAccent: profile.profileAccent,
        isPrivate: profile.isPrivate,
        avatarPreset: profile.avatarPreset,
      });
      setSaveIndicator('saved');
    } catch (err) {
      setQuickProfileError(err instanceof Error ? err.message : t.profile.saveError);
    } finally {
      setIsSavingQuickProfile(false);
    }
  };

  const handleNotificationCategoryToggle = async (
    key: keyof NotificationCategoryPreferences,
    checked: boolean
  ) => {
    await persistSettingsPatch(
      {
        notificationPreferences: {
          ...notifPrefs,
          [key]: checked,
        },
      },
      t.settings.notifPrefUpdated
    );
  };

  const handleAccessibilityChange = async (
    patch: Partial<typeof accessibility>,
    toastTitle = t.settings.a11ySavedToast
  ) => {
    const nextA11y = { ...accessibility, ...patch };
    setAccessibility(nextA11y);
    await persistSettingsPatch({ accessibility: nextA11y }, toastTitle);
  };

  const handleResetAccessibility = async () => {
    resetAccessibility();
    await persistSettingsPatch(
      { accessibility: { ...DEFAULT_ACCESSIBILITY_PREFERENCES } },
      t.settings.a11yResetToast
    );
  };

  const handleRefreshSession = async () => {
    setIsRefreshingSession(true);
    try {
      await reloadCurrentUser();
      showToast({ variant: 'success', title: t.settings.sessionRefreshed });
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.settings.toastSettingError,
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsRefreshingSession(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!firebaseUser?.email) return;
    setIsSendingReset(true);
    try {
      await sendResetPassword(firebaseUser.email);
      showToast({
        variant: 'success',
        title: t.settings.toastResetSentTitle,
        description: firebaseUser.email,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.settings.toastResetErrorTitle,
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleChangePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentPassword.trim()) {
      setPasswordError(t.settings.passwordRequiredError);
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError(t.settings.passwordTooShortError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t.settings.passwordMismatchError);
      return;
    }

    setIsChangingPassword(true);
    setPasswordError(null);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : t.settings.toastSettingError
      );
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleExportJsonData = async () => {
    setIsExportingData(true);
    try {
      const payload = await exportMyData();
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const handleSlug = profile?.handle || 'account';
      const dateSlug = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `vibely-export-${handleSlug}-${dateSlug}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      showToast({ variant: 'success', title: t.settings.exportDataSuccess });
    } catch (err) {
      showToast({
        variant: 'error',
        title: t.settings.exportDataError,
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setIsExportingData(false);
    }
  };

  const handleClearNotifications = async () => {
    setIsClearingNotifs(true);
    try {
      await clearActivities();
    } finally {
      setIsClearingNotifs(false);
    }
  };

  const ownPostsCount = useMemo(() => {
    const localCount = items.filter(
      (i) => i.format === 'post' && (!firebaseUser || i.authorId === firebaseUser.uid)
    ).length;
    return Math.max(localCount, profile?.postsCount ?? 0);
  }, [firebaseUser, items, profile?.postsCount]);

  const ownClipsCount = useMemo(
    () =>
      items.filter(
        (i) => i.format === 'clip' && (!firebaseUser || i.authorId === firebaseUser.uid)
      ).length,
    [firebaseUser, items]
  );

  const providerLabel =
    providerType === 'password'
      ? t.settings.providerPassword
      : providerType === 'google'
      ? t.settings.providerGoogle
      : providerType === 'apple'
      ? t.settings.providerApple
      : providerType === 'phone'
      ? t.settings.providerPhone
      : t.settings.providerOther;
  const accountVerified = isAccountVerified(firebaseUser);

  const renderActiveSection = () => {
    switch (activeSection) {
      case 'account':
        return (
          <div className="space-y-4">
            <Card padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                    <User className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                    {t.settings.accountTitle}
                  </h3>
                  <p className="text-xs text-[#465473] dark:text-[#9FB0CF] mt-1">
                    {t.settings.accountDesc}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigateToPath('/profile')}
                  >
                    {t.settings.openPublicProfileBtn}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<Crown className="w-3.5 h-3.5 text-[#D4AF37]" />}
                    onClick={() => selectSection('premium')}
                  >
                    Premium
                  </Button>
                </div>
              </div>

              <div className="divide-y divide-[var(--vs-border)] border-t border-[var(--vs-border)] text-xs">
                <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#687696] dark:text-[#7081A3]">
                    {t.settings.accountContactLabel}
                  </span>
                  <div className="text-right">
                    <p className="font-medium text-sm text-[#0C1224] dark:text-[#F1F5FB]">
                      {firebaseUser?.email ||
                        firebaseUser?.phoneNumber ||
                        t.settings.noEmailLabel}
                    </p>
                    <p
                      className={
                        accountVerified
                          ? 'text-[#0F766E] dark:text-[#6EE7B7] font-medium'
                          : 'text-amber-600 dark:text-amber-400 font-medium'
                      }
                    >
                      {firebaseUser?.emailVerified
                        ? t.settings.emailVerifiedStatus
                        : accountVerified
                        ? t.settings.phoneOrProviderVerifiedStatus
                        : t.settings.emailPendingStatus}
                    </p>
                  </div>
                </div>

                <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#687696] dark:text-[#7081A3]">
                    {t.settings.accountHandleLabel}
                  </span>
                  <span className="font-medium text-sm text-[#0C1224] dark:text-[#F1F5FB]">
                    @{profile?.handle || '—'}
                  </span>
                </div>

                <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#687696] dark:text-[#7081A3]">
                    {t.settings.accountProviderLabel}
                  </span>
                  <span className="font-medium text-sm text-[#0C1224] dark:text-[#F1F5FB]">
                    {providerLabel}
                  </span>
                </div>

                <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#687696] dark:text-[#7081A3]">
                    {t.settings.accountCreatedLabel}
                  </span>
                  <span className="font-medium text-xs sm:text-sm text-[#0C1224] dark:text-[#F1F5FB] tabular-nums">
                    {formatIsoOrRaw(sessionSummary?.creationTime)}
                  </span>
                </div>
              </div>

              {Boolean(firebaseUser?.email) && !firebaseUser?.emailVerified && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--vs-border)]">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void resendVerification()}
                  >
                    {t.settings.resendBtn}
                  </Button>
                  <Button
                    size="sm"
                    leftIcon={<MailCheck className="w-3.5 h-3.5" />}
                    onClick={() => void refreshEmailVerification()}
                  >
                    {t.settings.verifyCheckBtn}
                  </Button>
                </div>
              )}
            </Card>

            <Card padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {profile && (
                    <Avatar
                      name={profile.displayName}
                      src={profile.avatarUrl}
                      preset={profile.avatarPreset}
                      premiumFrame={effectiveMyPremiumCustomization?.frameId}
                      size="md"
                    />
                  )}
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                      {t.settings.profileTitle}
                      {hasQuickProfileChanges && (
                        <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          • {isPl ? 'Niezapisane zmiany' : 'Unsaved changes'}
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-[#465473] dark:text-[#9FB0CF] mt-0.5">
                      {t.settings.profileDesc}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                  onClick={() => setEditProfileOpen(true)}
                >
                  {t.settings.profileEditFullBtn}
                </Button>
              </div>

              <form onSubmit={handleSaveQuickProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    id="settings-profile-name"
                    label={t.settings.profileDisplayNameLabel}
                    value={quickDisplayName}
                    onChange={(e) => {
                      setQuickDisplayName(e.target.value);
                      if (quickProfileError) setQuickProfileError(null);
                    }}
                    maxLength={60}
                  />
                  <Input
                    id="settings-profile-status"
                    label={t.settings.profileStatusLabel}
                    placeholder={t.settings.profileStatusPlaceholder}
                    value={quickStatusText}
                    onChange={(e) => setQuickStatusText(e.target.value)}
                    maxLength={160}
                  />
                </div>

                <Input
                  id="settings-profile-location"
                  label={t.settings.profileLocationLabel}
                  value={quickLocation}
                  onChange={(e) => setQuickLocation(e.target.value)}
                  maxLength={80}
                />

                <Textarea
                  id="settings-profile-bio"
                  label={t.settings.profileBioLabel}
                  placeholder={t.settings.profileBioPlaceholder}
                  value={quickBio}
                  onChange={(e) => setQuickBio(e.target.value)}
                  maxLength={600}
                  rightMeta={`${quickBio.length}/600`}
                />

                {quickProfileError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
                    {quickProfileError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => selectSection('creator')}
                    >
                      {isPl ? 'Profil twórcy' : 'Creator tools'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => selectSection('privacy')}
                    >
                      {isPl ? 'Widoczność pól' : 'Field visibility'}
                    </Button>
                  </div>
                  <Button type="submit" size="sm" isLoading={isSavingQuickProfile}>
                    {t.settings.profileQuickSaveBtn}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        );

      case 'appearance':
        return (
          <div className="space-y-4">
            <Card padding="lg" className="space-y-6">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                  <Palette className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                  {isPl ? 'Wygląd i personalizacja' : t.settings.appearanceTitle}
                </h3>
                <p className="text-xs text-[#465473] dark:text-[#9FB0CF] mt-1">
                  {isPl
                    ? 'Wybierz motyw jasny lub ciemny, kolor akcentu, gęstość kart oraz animacje z podglądem na żywo.'
                    : t.settings.appearanceDesc}
                </p>
              </div>

              {/* Theme mode: Light / Dark */}
              <div className="space-y-2.5">
                <span className="block text-xs font-medium text-[#465473] dark:text-[#9FB0CF]">
                  {isPl ? 'Motyw aplikacji' : 'App theme'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(['light', 'dark'] as ThemeMode[]).map((mode) => {
                    const active = theme === mode;
                    const isDark = mode === 'dark';
                    return (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setTheme(mode);
                          void persistSettingsPatch(
                            { theme: mode },
                            isPl
                              ? isDark
                                ? 'Włączono motyw ciemny'
                                : 'Włączono motyw jasny'
                              : isDark
                              ? 'Dark theme enabled'
                              : 'Light theme enabled'
                          );
                        }}
                        className={`min-h-[52px] p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                          active
                            ? 'bg-[var(--vs-accent-soft)] border-[var(--vs-accent)] text-[#0C1224] dark:text-[#F1F5FB]'
                            : 'bg-[#F6F8FC] dark:bg-[#0B101E] border-[var(--vs-border)] text-[#465473] dark:text-[#9FB0CF] hover:border-[var(--vs-border-strong)]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          {isDark ? (
                            <Moon className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                          ) : (
                            <Sun className="w-4 h-4 text-amber-500" />
                          )}
                          <span className="text-sm font-semibold">
                            {isDark
                              ? isPl
                                ? 'Motyw ciemny'
                                : 'Dark mode'
                              : isPl
                              ? 'Motyw jasny'
                              : 'Light mode'}
                          </span>
                        </span>
                        {active && (
                          <CheckCircle2 className="w-4 h-4 text-[var(--vs-accent-ink)] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Accent color */}
              <div className="space-y-2.5 pt-4 border-t border-[var(--vs-border)]">
                <div>
                  <span className="block text-xs font-medium text-[#465473] dark:text-[#9FB0CF]">
                    {t.settings.accentColorLabel}
                  </span>
                  <p className="text-xs text-[#687696] dark:text-[#7081A3] mt-0.5">
                    {t.settings.accentColorDesc}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {ACCENT_OPTIONS.map((swatch) => {
                    const active = accentColor === swatch.id;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setAccentColor(swatch.id);
                          void persistSettingsPatch(
                            { accentColor: swatch.id },
                            t.settings.toastAccentSaved
                          );
                        }}
                        className={`min-h-[44px] p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                          active
                            ? 'bg-[var(--vs-accent-soft)] border-[var(--vs-accent)] text-[#0C1224] dark:text-[#F1F5FB]'
                            : 'bg-[#F6F8FC] dark:bg-[#0B101E] border-[var(--vs-border)] text-[#465473] dark:text-[#9FB0CF] hover:border-[var(--vs-border-strong)]'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-full shrink-0 border border-white/25"
                          style={{
                            backgroundColor:
                              theme === 'dark' ? swatch.darkSwatch : swatch.lightSwatch,
                          }}
                        />
                        <span className="text-xs font-medium truncate">
                          {t.settings.accents[swatch.id]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cards & icons style */}
              <div className="pt-4 border-t border-[var(--vs-border)] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[#465473] dark:text-[#9FB0CF]">
                    {isPl ? 'Styl i gęstość kart' : 'Card density'}
                  </span>
                  <SegmentedControl<'comfortable' | 'compact'>
                    ariaLabel={isPl ? 'Styl i gęstość kart' : 'Card density'}
                    value={v3.cardDensity}
                    onChange={(next) => void updateV3({ cardDensity: next })}
                    options={[
                      { value: 'comfortable', label: isPl ? 'Komfortowy' : 'Comfortable' },
                      { value: 'compact', label: isPl ? 'Kompaktowy' : 'Compact' },
                    ]}
                  />
                </div>
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[#465473] dark:text-[#9FB0CF]">
                    {isPl ? 'Styl ikon' : 'Icon style'}
                  </span>
                  <SegmentedControl<'outline' | 'bold'>
                    ariaLabel={isPl ? 'Styl ikon' : 'Icon style'}
                    value={v3.iconStyle}
                    onChange={(next) => void updateV3({ iconStyle: next })}
                    options={[
                      { value: 'outline', label: isPl ? 'Lekki' : 'Outline' },
                      { value: 'bold', label: isPl ? 'Wyrazisty' : 'Bold' },
                    ]}
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--vs-border)] divide-y divide-[var(--vs-border)]">
                <div className="py-3">
                  <Switch
                    id="v3-nav-labels"
                    checked={v3.navLabelsVisible}
                    onChange={(checked) => void updateV3({ navLabelsVisible: checked })}
                    label={isPl ? 'Etykiety w nawigacji' : 'Show navigation labels'}
                    description={
                      isPl
                        ? 'Wyświetlaj krótkie nazwy obok ikon w pasku nawigacji.'
                        : 'Display text labels alongside navigation icons.'
                    }
                  />
                </div>
                <div className="py-3">
                  <Switch
                    id="v3-subtle-animations"
                    checked={v3.subtleAnimations}
                    onChange={(checked) => void updateV3({ subtleAnimations: checked })}
                    label={isPl ? 'Płynne animacje przejść' : 'Subtle UI animations'}
                    description={
                      isPl
                        ? 'Włącz delikatne animacje kart i paneli w aplikacji.'
                        : 'Enable soft transitions across cards and panels.'
                    }
                  />
                </div>
                <div className="py-3">
                  <Switch
                    id="v3-gradient-surface"
                    checked={v3.gradientSurface}
                    onChange={(checked) => void updateV3({ gradientSurface: checked })}
                    label={isPl ? 'Tła i subtelne gradienty' : 'Subtle gradients & backdrops'}
                    description={
                      isPl
                        ? 'Dodaje delikatną poświatę akcentu na powierzchniach i nagłówkach.'
                        : 'Adds gentle accent gradient surfaces across headers.'
                    }
                  />
                </div>
              </div>

              {/* Live preview */}
              <div
                className={`rounded-2xl border border-[var(--vs-border)] transition-all ${
                  v3.cardDensity === 'compact' ? 'p-3' : 'p-5'
                } ${
                  v3.gradientSurface
                    ? 'bg-gradient-to-br from-[var(--vs-accent-soft)] via-[var(--vs-surface)] to-[var(--vs-surface-subtle)]'
                    : 'bg-[var(--vs-surface-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[var(--vs-accent)] text-white flex items-center justify-center shrink-0">
                      <Sparkles className={v3.iconStyle === 'bold' ? 'w-4 h-4 stroke-[2.5]' : 'w-4 h-4'} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
                        {isPl ? 'Podgląd na żywo' : 'Live preview'}
                      </p>
                      <p className="text-xs text-[var(--vs-ink-muted)] truncate">
                        {theme === 'dark' ? (isPl ? 'Ciemny' : 'Dark') : isPl ? 'Jasny' : 'Light'} ·{' '}
                        {t.settings.accents[accentColor]} ·{' '}
                        {v3.cardDensity === 'compact'
                          ? isPl
                            ? 'Kompakt'
                            : 'Compact'
                          : isPl
                          ? 'Komfort'
                          : 'Comfortable'}
                      </p>
                    </div>
                  </div>
                  <Button size="sm" variant="primary" onClick={() => selectSection('messages')}>
                    {isPl ? 'Motywy czatu' : 'Chat themes'}
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigateToPath('/profile')}
                >
                  {isPl ? 'Personalizacja profilu 2.0' : 'Profile 2.0 customizer'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => selectSection('messages')}
                >
                  {isPl ? 'Tapety i kolory rozmów' : 'Chat wallpapers & themes'}
                </Button>
              </div>
            </Card>
          </div>
        );

      case 'language_a11y':
        return (
          <div className="space-y-4">
            <Card padding="lg" className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                    {t.settings.languageTitle}
                  </h3>
                  <p className="text-xs text-[#465473] dark:text-[#9FB0CF] mt-1">
                    {t.settings.languageDesc}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={languageMode === 'auto' ? 'mint' : 'secondary'}
                  leftIcon={<Globe className="w-3.5 h-3.5" />}
                  onClick={() => void handleBrowserLanguageDetect()}
                >
                  {t.settings.browserLanguageBtn}
                </Button>
              </div>

              <div className="space-y-2.5">
                <span className="block text-xs font-medium text-[#465473] dark:text-[#9FB0CF]">
                  {t.settings.interfaceLanguageLabel}
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {SUPPORTED_LANGUAGES.map((code) => {
                    const active = language === code;
                    const nativeLabel = LANGUAGE_NATIVE_LABELS[code];
                    const localizedName = t.languageNames[code];
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => void handleLanguageSelect(code)}
                        aria-pressed={active}
                        className={`min-h-[56px] p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2.5 cursor-pointer ${
                          active
                            ? 'bg-[var(--vs-accent-soft)] border-[var(--vs-accent)] text-[#0C1224] dark:text-[#F1F5FB] shadow-2xs'
                            : 'bg-[#F6F8FC] dark:bg-[#0B101E] border-[var(--vs-border)] text-[#465473] dark:text-[#9FB0CF] hover:border-[var(--vs-border-strong)] hover:text-[#0C1224] dark:hover:text-[#F1F5FB]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-lg text-[11px] font-mono-tabular font-bold uppercase flex items-center justify-center shrink-0 ${
                              active
                                ? 'bg-[var(--vs-accent)] text-white'
                                : 'bg-[var(--vs-surface)] border border-[var(--vs-border)] text-[var(--vs-ink-secondary)]'
                            }`}
                          >
                            {code}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
                              {nativeLabel}
                            </p>
                            <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                              {localizedName}
                              {code === 'ar' || code === 'he' || code === 'fa' || code === 'ur' ? ' · RTL' : ''}
                            </p>
                          </div>
                        </div>
                        {active && (
                          <CheckCircle2 className="w-4 h-4 text-[var(--vs-accent-ink)] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {languageMode === 'auto' && (
                  <p className="text-xs text-[#0F766E] dark:text-[#6EE7B7] pt-1">
                    {format(t.settings.browserAutoActive, {
                      lang: t.languageNames[browserLanguage],
                    })}
                  </p>
                )}
              </div>
            </Card>

            <Card padding="lg" className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                    <Accessibility className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                    {t.settings.accessibilityTitle}
                  </h3>
                  <p className="text-xs text-[#465473] dark:text-[#9FB0CF] mt-1">
                    {t.settings.accessibilityDesc}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={() => void handleResetAccessibility()}
                >
                  {t.settings.resetA11yBtn}
                </Button>
              </div>

              <div className="space-y-4">
                <Switch
                  id="setting-a11y-motion"
                  checked={accessibility.reducedMotion}
                  onChange={(checked) =>
                    void handleAccessibilityChange({ reducedMotion: checked })
                  }
                  label={t.settings.reducedMotionLabel}
                  description={t.settings.reducedMotionDesc}
                />

                <Switch
                  id="setting-a11y-contrast"
                  checked={accessibility.highContrast}
                  onChange={(checked) =>
                    void handleAccessibilityChange({ highContrast: checked })
                  }
                  label={t.settings.highContrastLabel}
                  description={t.settings.highContrastDesc}
                />

                <Switch
                  id="setting-a11y-readable"
                  checked={accessibility.readableTypography}
                  onChange={(checked) =>
                    void handleAccessibilityChange({ readableTypography: checked })
                  }
                  label={t.settings.readableTypographyLabel}
                  description={t.settings.readableTypographyDesc}
                />
              </div>

              <div className="pt-3 border-t border-[var(--vs-border)] space-y-2">
                <div>
                  <span className="block text-sm font-medium text-[#0C1224] dark:text-[#F1F5FB]">
                    {t.settings.fontScaleLabel}
                  </span>
                  <p className="text-xs text-[#687696] dark:text-[#7081A3] mt-0.5">
                    {t.settings.fontScaleDesc}
                  </p>
                </div>
                <SegmentedControl<FontScaleOption>
                  ariaLabel={t.settings.fontScaleLabel}
                  value={accessibility.fontScale}
                  onChange={(nextScale) =>
                    void handleAccessibilityChange({ fontScale: nextScale })
                  }
                  options={[
                    { value: 'sm', label: t.settings.fontScaleOptions.sm },
                    { value: 'md', label: t.settings.fontScaleOptions.md },
                    { value: 'lg', label: t.settings.fontScaleOptions.lg },
                  ]}
                />
              </div>

              <div className="pt-3 border-t border-[var(--vs-border)] space-y-2.5">
                <div>
                  <span className="block text-sm font-medium text-[#0C1224] dark:text-[#F1F5FB]">
                    {t.a11y.lowPowerLabel}
                  </span>
                  <p className="text-xs text-[#687696] dark:text-[#7081A3] mt-0.5">
                    {t.a11y.lowPowerDesc}
                  </p>
                </div>
                <SegmentedControl<LowPowerPreference>
                  ariaLabel={t.a11y.lowPowerLabel}
                  value={lowPowerMode}
                  onChange={setLowPowerMode}
                  options={[
                    { value: 'auto', label: t.a11y.lowPowerOptions.auto },
                    { value: 'on', label: t.a11y.lowPowerOptions.on },
                    { value: 'off', label: t.a11y.lowPowerOptions.off },
                  ]}
                />
                {isLowPower && (
                  <p className="text-xs text-[#0F766E] dark:text-[#6EE7B7] font-medium">
                    {t.a11y.lowPowerActiveNotice}
                  </p>
                )}
              </div>
            </Card>
          </div>
        );

      case 'privacy':
        return (
          <Card padding="lg" className="space-y-6">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                {t.settings.privacyTitle}
              </h3>
              <p className="text-xs text-[#465473] dark:text-[#9FB0CF] mt-1">
                {t.settings.privacyDesc}
              </p>
            </div>

            <div className="space-y-4">
              <Switch
                id="setting-private-account"
                checked={isPrivateAccount}
                onChange={(checked) =>
                  void persistSettingsPatch(
                    { privateAccount: checked },
                    t.settings.toastPrivacyUpdated
                  )
                }
                label={t.settings.privateAccountLabel}
                description={t.settings.privateAccountDesc}
              />

              <Switch
                id="setting-allow-dms"
                checked={userSettings?.allowDirectMessages ?? true}
                onChange={(checked) =>
                  void persistSettingsPatch(
                    { allowDirectMessages: checked },
                    t.settings.toastDmsUpdated
                  )
                }
                label={t.settings.allowDmsLabel}
                description={t.settings.allowDmsDesc}
              />
            </div>

            <div className="pt-4 border-t border-[var(--vs-border)] grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                id="setting-comment-policy"
                label={t.settings.commentPolicyLabel}
                hint={t.settings.commentPolicyDesc}
                value={userSettings?.commentPolicy ?? 'everyone'}
                onChange={(e) =>
                  void persistSettingsPatch(
                    { commentPolicy: e.target.value as CommentPolicy },
                    t.settings.toastPrivacyUpdated
                  )
                }
                options={[
                  { value: 'everyone', label: t.settings.commentPolicyOptions.everyone },
                  { value: 'followers', label: t.settings.commentPolicyOptions.followers },
                  { value: 'nobody', label: t.settings.commentPolicyOptions.nobody },
                ]}
              />

              <Select
                id="setting-interaction-policy"
                label={t.settings.interactionPolicyLabel}
                hint={t.settings.interactionPolicyDesc}
                value={userSettings?.interactionPolicy ?? 'everyone'}
                onChange={(e) =>
                  void persistSettingsPatch(
                    { interactionPolicy: e.target.value as InteractionPolicy },
                    t.settings.toastPrivacyUpdated
                  )
                }
                options={[
                  { value: 'everyone', label: t.settings.interactionPolicyOptions.everyone },
                  { value: 'followers', label: t.settings.interactionPolicyOptions.followers },
                ]}
              />
            </div>

            <div className="pt-4 border-t border-[var(--vs-border)] space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                    {t.settings.followRequestsControlTitle}
                  </h4>
                  <p className="text-xs text-[#687696] dark:text-[#8E9EBE] mt-0.5">
                    {t.settings.followRequestsControlDesc}
                  </p>
                </div>
                <span className="text-xs font-medium text-[#0C1224] dark:text-[#F1F5FB] tabular-nums">
                  {format(t.settings.pendingFollowRequestsCount, {
                    count: incomingFollowRequests.length,
                  })}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setFollowRequestsOpen(true)}
                >
                  {t.settings.manageFollowRequestsBtn}
                </Button>
                {incomingFollowRequests.length > 0 && (
                  <Button
                    size="sm"
                    leftIcon={<UserCheck className="w-3.5 h-3.5" />}
                    isLoading={isAcceptingAll}
                    onClick={() => {
                      setIsAcceptingAll(true);
                      void acceptAllFollowRequests().finally(() =>
                        setIsAcceptingAll(false)
                      );
                    }}
                  >
                    {t.settings.acceptAllRequestsBtn}
                  </Button>
                )}
              </div>

              <Switch
                id="setting-auto-approve-follows"
                checked={Boolean(userSettings?.autoApproveFollowRequests)}
                onChange={(checked) =>
                  void persistSettingsPatch(
                    { autoApproveFollowRequests: checked },
                    t.settings.toastPrivacyUpdated
                  )
                }
                label={t.settings.autoApproveFollowLabel}
                description={t.settings.autoApproveFollowDesc}
              />
            </div>

            <div className="pt-4 border-t border-[var(--vs-border)] space-y-4">
              <h4 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                <Eye className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                {t.settings.visibilityControlTitle}
              </h4>

              <Select
                id="setting-default-visibility"
                label={t.settings.defaultPostVisibilityLabel}
                hint={t.settings.defaultPostVisibilityDesc}
                value={userSettings?.defaultPostVisibility ?? 'space'}
                onChange={(e) =>
                  void persistSettingsPatch(
                    { defaultPostVisibility: e.target.value as VibeVisibility },
                    t.settings.toastPrivacyUpdated
                  )
                }
                options={[
                  { value: 'space', label: t.settings.defaultVisibilityOptions.space },
                  { value: 'followers', label: t.settings.defaultVisibilityOptions.followers },
                  { value: 'draft', label: t.settings.defaultVisibilityOptions.draft },
                ]}
              />

              <Switch
                id="setting-discoverable"
                checked={userSettings?.discoverable !== false}
                onChange={(checked) =>
                  void persistSettingsPatch(
                    { discoverable: checked },
                    t.settings.toastPrivacyUpdated
                  )
                }
                label={t.settings.discoverableLabel}
                description={t.settings.discoverableDesc}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <Select
                  id="v3-profile-visibility"
                  label={isPl ? 'Widoczność profilu' : 'Profile visibility'}
                  value={v3.profileVisibility}
                  onChange={(e) =>
                    void updateV3({
                      profileVisibility: e.target.value as SettingsV3Preferences['profileVisibility'],
                    })
                  }
                  options={[
                    { value: 'public', label: isPl ? 'Publiczny' : 'Public' },
                    { value: 'followers', label: isPl ? 'Obserwujący' : 'Followers' },
                    { value: 'private', label: isPl ? 'Tylko ja' : 'Only me' },
                  ]}
                />
                <Select
                  id="v3-content-filter"
                  label={isPl ? 'Poziom filtrowania treści' : 'Content filter level'}
                  value={v3.contentFilterLevel}
                  onChange={(e) =>
                    void updateV3({
                      contentFilterLevel: e.target.value as SettingsV3Preferences['contentFilterLevel'],
                    })
                  }
                  options={[
                    { value: 'standard', label: isPl ? 'Standardowy' : 'Standard' },
                    { value: 'strict', label: isPl ? 'Ścisły' : 'Strict' },
                    { value: 'minimal', label: isPl ? 'Minimalny' : 'Minimal' },
                  ]}
                />
                <Select
                  id="v3-tag-policy"
                  label={isPl ? 'Kto może oznaczać' : 'Who can tag me'}
                  value={v3.tagPolicy}
                  onChange={(e) =>
                    void updateV3({
                      tagPolicy: e.target.value as SettingsV3Preferences['tagPolicy'],
                    })
                  }
                  options={[
                    { value: 'everyone', label: isPl ? 'Wszyscy' : 'Everyone' },
                    { value: 'followers', label: isPl ? 'Obserwujący' : 'Followers' },
                    { value: 'nobody', label: isPl ? 'Nikt' : 'Nobody' },
                  ]}
                />
                <Select
                  id="v3-share-policy"
                  label={isPl ? 'Kto może udostępniać' : 'Who can share my posts'}
                  value={v3.sharePolicy}
                  onChange={(e) =>
                    void updateV3({
                      sharePolicy: e.target.value as SettingsV3Preferences['sharePolicy'],
                    })
                  }
                  options={[
                    { value: 'everyone', label: isPl ? 'Wszyscy' : 'Everyone' },
                    { value: 'followers', label: isPl ? 'Obserwujący' : 'Followers' },
                    { value: 'nobody', label: isPl ? 'Nikt' : 'Nobody' },
                  ]}
                />
              </div>

              <div className="space-y-3 pt-2">
                <Switch
                  id="v3-show-online"
                  checked={v3.showOnlineStatus}
                  onChange={(checked) => void updateV3({ showOnlineStatus: checked })}
                  label={isPl ? 'Pokazuj status online' : 'Show online status'}
                  description={
                    isPl
                      ? 'Pozwalaj znajomym widzieć, kiedy jesteś aktywny.'
                      : 'Let others see when you are active.'
                  }
                />
                <Switch
                  id="v3-show-last-active"
                  checked={v3.showLastActive}
                  onChange={(checked) => void updateV3({ showLastActive: checked })}
                  label={isPl ? 'Pokazuj ostatnią aktywność' : 'Show last active time'}
                />
                <Switch
                  id="v3-privacy-read-receipts"
                  checked={v3.readReceipts}
                  onChange={(checked) => void updateV3({ readReceipts: checked })}
                  label={isPl ? 'Potwierdzenia odczytu w czatach' : 'Chat read receipts'}
                />
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--vs-ink)]">
                    {isPl ? 'Preferencje rekomendacji' : 'Recommendation preferences'}
                  </p>
                  <p className="text-xs text-[var(--vs-ink-muted)]">
                    {recommendationPreferences.mode === 'chronological' ||
                    !recommendationPreferences.personalizedEnabled
                      ? t.recommendations.feedModeChronological
                      : t.recommendations.feedModeRecommended}
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => selectSection('clips')}>
                  {isPl ? 'Zarządzaj w VibeClips' : 'Manage in VibeClips'}
                </Button>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--vs-border)] space-y-3">
              <div className="flex items-center gap-2">
                <Ban className="w-4 h-4 text-rose-500" />
                <h4 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                  {t.settings.blockedUsersTitle} ({blockedUsers.length})
                </h4>
              </div>
              <p className="text-xs text-[#465473] dark:text-[#9FB0CF]">
                {t.settings.blockedUsersDesc}
              </p>

              {blockedUsers.length === 0 ? (
                <p className="text-xs text-[#687696] dark:text-[#8E9EBE] py-1">
                  {t.settings.blockedUsersEmpty}
                </p>
              ) : (
                <div className="divide-y divide-[var(--vs-border)] border-t border-[var(--vs-border)]">
                  {blockedUsers.map((entry) => (
                    <div
                      key={entry.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          navigateToPath(
                            `/profile?uid=${encodeURIComponent(entry.blockedUserId)}`
                          )
                        }
                        className="min-w-0 text-left cursor-pointer"
                      >
                        <p className="text-sm font-medium text-[#0C1224] dark:text-[#F1F5FB] truncate hover:underline">
                          {entry.blockedUserName}
                        </p>
                        <p className="text-xs text-[#687696] dark:text-[#7081A3]">
                          @{entry.blockedUserHandle}
                        </p>
                      </button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          void unblockUser(entry.blockedUserId, entry.blockedUserHandle)
                        }
                      >
                        {t.settings.unblockBtn}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        );

      case 'messages':
        return (
          <MessagesSettingsPanel
            isPl={isPl}
            v3={v3}
            userSettings={userSettings}
            saving={saveIndicator === 'saving'}
            wallpaperSavedToast={t.messages.chatWallpaperSavedToast}
            updateV3={updateV3}
            updateCore={updateCore}
            navigateToPath={navigateToPath}
          />
        );

      case 'clips':
        return (
          <ClipsSettingsPanel
            isPl={isPl}
            v3={v3}
            userSettings={userSettings}
            updateV3={updateV3}
            updateCore={updateCore}
            navigateToPath={navigateToPath}
          />
        );

      case 'circles':
        return (
          <CirclesSettingsPanel
            isPl={isPl}
            v3={v3}
            userSettings={userSettings}
            updateV3={updateV3}
            updateCore={updateCore}
            navigateToPath={navigateToPath}
          />
        );

      case 'creator':
        return (
          <CreatorToolsSettingsPanel
            isPl={isPl}
            v3={v3}
            userSettings={userSettings}
            updateV3={updateV3}
            updateCore={updateCore}
            navigateToPath={navigateToPath}
          />
        );

      case 'notifications':
        return (
          <Card padding="lg" className="space-y-5">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                <Bell className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                {t.settings.notificationsTitle}
              </h3>
              <p className="text-xs text-[#465473] dark:text-[#9FB0CF] mt-1">
                {t.settings.notificationsDesc}
              </p>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-[#687696] dark:text-[#8E9EBE]">
                {t.settings.notifChannelsTitle}
              </h4>
              <Switch
                id="setting-push-notifs"
                checked={userSettings?.pushNotifications ?? true}
                onChange={(checked) =>
                  void persistSettingsPatch(
                    { pushNotifications: checked },
                    t.settings.toastInAppNotifsUpdated
                  )
                }
                label={t.settings.inAppNotifsLabel}
                description={t.settings.inAppNotifsDesc}
              />

              <Switch
                id="setting-email-notifs"
                checked={userSettings?.emailNotifications ?? true}
                onChange={(checked) =>
                  void persistSettingsPatch(
                    { emailNotifications: checked },
                    premiumCopy.emailNotifications.toggleLabel
                  )
                }
                label={premiumCopy.emailNotifications.toggleLabel}
                description={premiumCopy.emailNotifications.toggleDesc}
              />

              <GmailNotificationsCard
                recipientEmail={firebaseUser?.email}
                recipientName={profile?.displayName}
              />

              {/* Real W3C Web Push (Android & iOS 16.4+ PWA) + 8 Category Toggles */}
              <PushNotificationsCard />
            </div>

            <div className="pt-4 border-t border-[var(--vs-border)] space-y-3">
              <div>
                <h4 className="text-xs font-semibold text-[#687696] dark:text-[#8E9EBE]">
                  {t.settings.notifCategoriesTitle}
                </h4>
                <p className="text-xs text-[#687696] dark:text-[#8E9EBE] mt-0.5">
                  {t.settings.notifCategoriesDesc}
                </p>
              </div>

              <Switch
                id="setting-notif-likes"
                checked={notifPrefs.likes}
                onChange={(checked) =>
                  void handleNotificationCategoryToggle('likes', checked)
                }
                label={t.settings.notifPrefLikes}
                description={t.settings.notifPrefLikesDesc}
              />
              <Switch
                id="setting-notif-comments"
                checked={notifPrefs.comments}
                onChange={(checked) =>
                  void handleNotificationCategoryToggle('comments', checked)
                }
                label={t.settings.notifPrefComments}
                description={t.settings.notifPrefCommentsDesc}
              />
              <Switch
                id="setting-notif-replies"
                checked={notifPrefs.replies}
                onChange={(checked) =>
                  void handleNotificationCategoryToggle('replies', checked)
                }
                label={t.settings.notifPrefReplies}
                description={t.settings.notifPrefRepliesDesc}
              />
              <Switch
                id="setting-notif-follows"
                checked={notifPrefs.follows}
                onChange={(checked) =>
                  void handleNotificationCategoryToggle('follows', checked)
                }
                label={t.settings.notifPrefFollows}
                description={t.settings.notifPrefFollowsDesc}
              />
              <Switch
                id="setting-notif-clipvotes"
                checked={notifPrefs.clipVotes}
                onChange={(checked) =>
                  void handleNotificationCategoryToggle('clipVotes', checked)
                }
                label={t.settings.notifPrefClipVotes}
                description={t.settings.notifPrefClipVotesDesc}
              />
              <Switch
                id="setting-notif-system"
                checked={notifPrefs.system}
                onChange={(checked) =>
                  void handleNotificationCategoryToggle('system', checked)
                }
                label={t.settings.notifPrefSystem}
                description={t.settings.notifPrefSystemDesc}
              />
              <Switch
                id="v3-notif-circles"
                checked={v3.vibeCircleNotifications}
                onChange={(checked) => void updateV3({ vibeCircleNotifications: checked })}
                label={isPl ? 'Powiadomienia z VibeCircle' : 'VibeCircle notifications'}
                description={
                  isPl
                    ? 'Nowe posty, wzmianki i ogłoszenia w Twoich społecznościach.'
                    : 'New posts, mentions, and announcements in your circles.'
                }
              />
              <Switch
                id="v3-notif-clips"
                checked={v3.vibeClipsNotifications}
                onChange={(checked) => void updateV3({ vibeClipsNotifications: checked })}
                label={isPl ? 'Powiadomienia z VibeClips' : 'VibeClips notifications'}
                description={
                  isPl
                    ? 'Nowe rolki od obserwowanych twórców i odpowiedzi.'
                    : 'New clips from creators you follow and replies.'
                }
              />
            </div>

            <div className="pt-4 border-t border-[var(--vs-border)] space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                <h4 className="text-xs font-semibold text-[#687696] dark:text-[#8E9EBE]">
                  {isPl ? 'Tryb skupienia i godziny ciszy' : 'Focus mode & quiet hours'}
                </h4>
              </div>
              <Switch
                id="v3-focus-mode"
                checked={v3.focusMode}
                onChange={(checked) => void updateV3({ focusMode: checked })}
                label={isPl ? 'Tryb skupienia' : 'Focus mode'}
                description={
                  isPl
                    ? 'Wycisza mniej pilne powiadomienia podczas pracy lub nauki.'
                    : 'Mute non-urgent alerts while you focus.'
                }
              />
              <Switch
                id="v3-smart-grouping"
                checked={v3.smartGrouping}
                onChange={(checked) => void updateV3({ smartGrouping: checked })}
                label={isPl ? 'Inteligentne grupowanie' : 'Smart notification grouping'}
                description={
                  isPl
                    ? 'Łączy podobne powiadomienia w jedno czytelne podsumowanie.'
                    : 'Bundle similar alerts into one clean summary.'
                }
              />
              <Switch
                id="v3-quiet-hours"
                checked={v3.quietHoursEnabled}
                onChange={(checked) => void updateV3({ quietHoursEnabled: checked })}
                label={isPl ? 'Harmonogram godzin ciszy' : 'Quiet hours schedule'}
                description={
                  isPl
                    ? 'Wycisz powiadomienia w wybranych godzinach nocnych.'
                    : 'Silence notifications during selected hours.'
                }
              />
              {v3.quietHoursEnabled && (
                <div className="grid grid-cols-2 gap-3 max-w-sm">
                  <Input
                    id="v3-quiet-start"
                    type="time"
                    label={isPl ? 'Od godziny' : 'From'}
                    value={v3.quietHoursStart}
                    onChange={(e) => void updateV3({ quietHoursStart: e.target.value })}
                  />
                  <Input
                    id="v3-quiet-end"
                    type="time"
                    label={isPl ? 'Do godziny' : 'Until'}
                    value={v3.quietHoursEnd}
                    onChange={(e) => void updateV3({ quietHoursEnd: e.target.value })}
                  />
                </div>
              )}
            </div>
          </Card>
        );

      case 'security':
        return (
          <Card padding="lg" className="space-y-6">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-[#6EE7B7]" />
                {t.settings.securityTitle}
              </h3>
              <p className="text-xs text-[#465473] dark:text-[#9FB0CF] mt-1">
                {t.settings.securityDesc}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                    {t.settings.sessionsTitle}
                  </h4>
                  <p className="text-xs text-[#687696] dark:text-[#8E9EBE]">
                    {t.settings.sessionsDesc}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#0F766E] dark:text-[#6EE7B7]">
                  {t.settings.sessionActiveBadge}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[#687696] dark:text-[#7081A3]">
                    {t.settings.sessionLastSignInLabel}
                  </span>
                  <p className="font-medium text-[#0C1224] dark:text-[#F1F5FB] tabular-nums mt-0.5">
                    {formatIsoOrRaw(sessionSummary?.lastSignInTime)}
                  </p>
                </div>
                <div>
                  <span className="text-[#687696] dark:text-[#7081A3]">
                    {t.settings.sessionCreatedLabel}
                  </span>
                  <p className="font-medium text-[#0C1224] dark:text-[#F1F5FB] tabular-nums mt-0.5">
                    {formatIsoOrRaw(sessionSummary?.creationTime)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  size="sm"
                  variant="secondary"
                  isLoading={isRefreshingSession}
                  leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  onClick={() => void handleRefreshSession()}
                >
                  {t.settings.sessionRefreshBtn}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<LogOut className="w-3.5 h-3.5" />}
                  onClick={() => void logout()}
                >
                  {t.settings.logoutCurrentBtn}
                </Button>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--vs-border)] space-y-3">
              <div>
                <h4 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                  {t.settings.changePasswordTitle}
                </h4>
                <p className="text-xs text-[#687696] dark:text-[#8E9EBE] mt-0.5">
                  {t.settings.changePasswordDesc}
                </p>
              </div>

              {providerType === 'password' ? (
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Input
                      id="settings-current-password"
                      type="password"
                      autoComplete="current-password"
                      label={t.settings.currentPasswordLabel}
                      value={currentPassword}
                      onChange={(e) => {
                        setCurrentPassword(e.target.value);
                        if (passwordError) setPasswordError(null);
                      }}
                    />
                    <Input
                      id="settings-new-password"
                      type="password"
                      autoComplete="new-password"
                      label={t.settings.newPasswordLabel}
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (passwordError) setPasswordError(null);
                      }}
                    />
                    <Input
                      id="settings-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      label={t.settings.confirmPasswordLabel}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (passwordError) setPasswordError(null);
                      }}
                    />
                  </div>

                  {passwordError && (
                    <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
                      {passwordError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    {firebaseUser?.email && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        isLoading={isSendingReset}
                        onClick={() => void handleSendPasswordReset()}
                      >
                        {t.settings.sendResetBtn}
                      </Button>
                    )}
                    <Button type="submit" size="sm" isLoading={isChangingPassword}>
                      {t.settings.changePasswordBtn}
                    </Button>
                  </div>
                </form>
              ) : (
                <p className="text-xs text-[#465473] dark:text-[#9FB0CF] p-3 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)]">
                  {providerType === 'google'
                    ? t.settings.changePasswordGoogleNotice
                    : interpolate(t.settings.changePasswordExternalNotice, {
                        provider: providerLabel,
                      })}
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-[var(--vs-border)] space-y-4">
              <Switch
                id="v3-security-alerts"
                checked={v3.securityAlertsEnabled}
                onChange={(checked) => void updateV3({ securityAlertsEnabled: checked })}
                label={isPl ? 'Alerty bezpieczeństwa' : 'Security alerts'}
                description={
                  isPl
                    ? 'Informuj mnie o zmianach hasła i ważnych zdarzeniach na koncie.'
                    : 'Notify me about password changes and key account events.'
                }
              />
              <div className="p-4 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)] space-y-1.5 text-xs">
                <p className="font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                  {isPl ? '2FA, Passkeys i zaufane urządzenia' : '2FA, Passkeys & recovery'}
                </p>
                <p className="text-[#465473] dark:text-[#9FB0CF] leading-relaxed">
                  {providerType === 'google'
                    ? isPl
                      ? 'Twoje konto jest chronione przez logowanie Google. Zarządzaj 2FA, kluczami Passkey i zaufanymi urządzeniami bezpośrednio w ustawieniach konta Google.'
                      : 'Your account uses Google Sign-In. Manage 2FA, passkeys, and trusted devices in your Google Account settings.'
                    : isPl
                    ? 'Twoje konto korzysta z uwierzytelniania e-mail i hasło (Firebase Auth). Weryfikuj adres e-mail i korzystaj z resetu hasła do odzyskiwania dostępu.'
                    : 'Your account uses Firebase Auth email & password. Keep your email verified for secure recovery.'}
                </p>
              </div>
            </div>
          </Card>
        );

      case 'data':
        return (
          <Card padding="lg" className="space-y-5">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                {t.settings.dataTitle}
              </h3>
              <p className="text-xs text-[#465473] dark:text-[#9FB0CF] mt-1">
                {t.settings.dataDesc}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { label: t.settings.dataSummaryPosts, count: ownPostsCount },
                { label: t.settings.dataSummaryClips, count: ownClipsCount },
                { label: t.settings.dataSummarySaved, count: savedIds.size },
                { label: t.settings.dataSummaryCollections, count: collections.length },
                { label: t.settings.dataSummaryBlocked, count: blockedUsers.length },
                { label: t.settings.dataSummaryNotifications, count: activities.length },
              ].map((metric) => (
                <div
                  key={metric.label}
                  className="p-3 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)]"
                >
                  <p className="text-lg font-display font-bold text-[#0C1224] dark:text-[#F1F5FB] tabular-nums">
                    {metric.count}
                  </p>
                  <p className="text-xs text-[#687696] dark:text-[#8E9EBE]">
                    {metric.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[var(--vs-border)] grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)] flex flex-col justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                    {t.settings.exportDataTitle}
                  </h4>
                  <p className="text-xs text-[#687696] dark:text-[#8E9EBE] mt-1">
                    {t.settings.exportDataDesc}
                  </p>
                </div>
                <div>
                  <Button
                    size="sm"
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                    isLoading={isExportingData}
                    onClick={() => void handleExportJsonData()}
                  >
                    {t.settings.exportDataBtn}
                  </Button>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)] flex flex-col justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                    {t.settings.clearCacheTitle}
                  </h4>
                  <p className="text-xs text-[#687696] dark:text-[#8E9EBE] mt-1">
                    {t.settings.clearCacheDesc}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={clearLocalCache}
                  >
                    {t.settings.clearCacheBtn}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    isLoading={isClearingNotifs}
                    onClick={() => void handleClearNotifications()}
                  >
                    {t.settings.clearNotificationsBtn}
                  </Button>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--vs-border)] space-y-4">
              <div className="max-w-xs">
                <Select
                  id="v3-data-retention"
                  label={isPl ? 'Okres przechowywania historii' : 'Activity retention period'}
                  value={String(v3.dataRetentionDays)}
                  onChange={(e) =>
                    void updateV3({
                      dataRetentionDays: Number(e.target.value) as SettingsV3Preferences['dataRetentionDays'],
                    })
                  }
                  options={[
                    { value: '90', label: isPl ? '90 dni' : '90 days' },
                    { value: '180', label: isPl ? '180 dni' : '180 days' },
                    { value: '365', label: isPl ? '12 miesięcy' : '12 months' },
                    { value: '730', label: isPl ? '24 miesiące' : '24 months' },
                  ]}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigateToPath('/profile?tab=collections')}
                >
                  {isPl ? 'Zapisane kolekcje' : 'Saved collections'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => selectSection('privacy')}
                >
                  {isPl ? 'Zablokowani użytkownicy' : 'Blocked users'}
                </Button>
              </div>
            </div>
          </Card>
        );

      case 'safety':
        return (
          <Card padding="lg" className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                  {t.settings.safetyTitle}
                </h3>
                <p className="text-xs text-[#465473] dark:text-[#9FB0CF] mt-1">
                  {t.settings.safetyDesc}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
                  onClick={() => navigateToPath('/safety')}
                >
                  {t.safety.openSafetyCenterBtn}
                </Button>
                {staffRole.canModerate && (
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<ShieldAlert className="w-3.5 h-3.5" />}
                    onClick={() => navigateToPath('/safety?tab=moderation')}
                  >
                    {t.safety.openModerationPanelBtn}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => selectSection('privacy')}
                >
                  {t.settings.openPrivacyBtn}
                </Button>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)] flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                  {t.safety.youthSafeModeTitle}
                </h4>
                <p className="text-xs text-[#465473] dark:text-[#9FB0CF]">
                  {t.safety.youthSafeModeDesc}
                </p>
              </div>
              <Switch
                id="settings-youth-safe-mode"
                checked={youthSafeMode}
                onChange={(checked) =>
                  void persistSettingsPatch(
                    { youthSafeMode: checked },
                    t.settings.toastPrivacyUpdated
                  )
                }
                label=""
                ariaLabel={t.safety.youthSafeModeTitle}
              />
            </div>

            <div className="space-y-3 pt-2 border-t border-[var(--vs-border)]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                    {t.settings.myReportsTitle}
                  </h4>
                  <p className="text-xs text-[#687696] dark:text-[#8E9EBE]">
                    {t.settings.myReportsDesc}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${reportsLoading ? 'animate-spin' : ''}`}
                    />
                  }
                  onClick={() => void loadReports()}
                >
                  {t.common.refresh}
                </Button>
              </div>

              {reportsLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full rounded-xl" />
                  <Skeleton className="h-12 w-full rounded-xl" />
                </div>
              ) : reportsError ? (
                <ErrorState
                  title={t.settings.myReportsError}
                  message={reportsError}
                  onRetry={() => void loadReports()}
                />
              ) : reports.length === 0 ? (
                <EmptyState
                  icon={<Shield className="w-5 h-5" />}
                  title={t.settings.myReportsTitle}
                  description={t.settings.myReportsEmpty}
                />
              ) : (
                <div className="divide-y divide-[var(--vs-border)] border border-[var(--vs-border)] rounded-xl overflow-hidden">
                  {reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-3 bg-[#F6F8FC] dark:bg-[#0B101E] flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                          {t.profile.reportReasons[rep.reason]} · {rep.targetType}
                        </p>
                        {rep.details && (
                          <p className="text-[#465473] dark:text-[#9FB0CF] truncate max-w-md">
                            {rep.details}
                          </p>
                        )}
                      </div>
                      <div className="text-right shrink-0 space-y-0.5">
                        <span className="font-semibold text-[var(--vs-accent-ink)]">
                          {t.settings.reportStatusLabels[rep.status]}
                        </span>
                        <p className="text-[11px] text-[#687696] dark:text-[#7081A3] tabular-nums">
                          {formatIsoOrRaw(rep.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        );

      case 'legal':
        return (
          <div className="space-y-4">
            <Card padding="lg" className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                  <Scale className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                  {t.settings.legalTitle}
                </h3>
                <p className="text-xs text-[#465473] dark:text-[#9FB0CF] mt-1">
                  {t.settings.legalDesc}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)] flex flex-col justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                      {t.settings.legalTermsCardTitle}
                    </h4>
                    <p className="text-xs text-[#687696] dark:text-[#8E9EBE] mt-1">
                      {t.settings.legalTermsCardDesc}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-[11px] text-[#687696] dark:text-[#7081A3] tabular-nums">
                      {format(t.settings.legalAcceptedAtLabel, {
                        date: formatIsoOrRaw(profile?.termsAcceptedAt),
                      })}
                    </p>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setLegalDoc('terms')}
                    >
                      {t.settings.legalOpenDocBtn}
                    </Button>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)] flex flex-col justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                      {t.settings.legalPrivacyCardTitle}
                    </h4>
                    <p className="text-xs text-[#687696] dark:text-[#8E9EBE] mt-1">
                      {t.settings.legalPrivacyCardDesc}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-[11px] text-[#687696] dark:text-[#7081A3] tabular-nums">
                      {format(t.settings.legalAcceptedAtLabel, {
                        date: formatIsoOrRaw(profile?.privacyAcceptedAt),
                      })}
                    </p>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setLegalDoc('privacy')}
                    >
                      {t.settings.legalOpenDocBtn}
                    </Button>
                  </div>
                </div>
              </div>

              {profile?.ageConfirmed && (
                <p className="text-xs text-[#0F766E] dark:text-[#6EE7B7] inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  {t.settings.legalAgeConfirmedLabel}
                </p>
              )}

              <div className="pt-3 border-t border-[var(--vs-border)] space-y-2.5">
                <p className="text-xs font-semibold text-[#687696] dark:text-[#8E9EBE]">
                  {t.infoCenter.documentsListTitle}
                </p>
                <div className="flex flex-wrap gap-2">
                  {INFO_DOC_IDS.map((docId) => (
                    <Button
                      key={docId}
                      size="sm"
                      variant="ghost"
                      onClick={() => navigateToPath(INFO_DOC_PATHS[docId])}
                    >
                      {t.infoCenter.docTitles[docId]}
                    </Button>
                  ))}
                </div>
              </div>
            </Card>

            <Card padding="lg" className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                  <Info className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                  {t.settings.aboutTitle}
                </h3>
                <p className="text-xs text-[#465473] dark:text-[#9FB0CF] mt-1">
                  {t.settings.aboutDesc}
                </p>
              </div>

              <div className="divide-y divide-[var(--vs-border)] border-t border-[var(--vs-border)] text-xs">
                <div className="py-3 flex items-center justify-between gap-2">
                  <span className="text-[#687696] dark:text-[#7081A3]">
                    {t.settings.aboutVersionLabel}
                  </span>
                  <span className="font-semibold text-[#0C1224] dark:text-[#F1F5FB] tabular-nums">
                    Vibely 3.0
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between gap-2">
                  <span className="text-[#687696] dark:text-[#7081A3]">
                    {t.settings.accountHandleLabel}
                  </span>
                  <span className="font-mono-tabular font-semibold text-[#0C1224] dark:text-[#F1F5FB] truncate">
                    @{profile?.handle || 'vibely'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <Button
                  size="sm"
                  variant="primary"
                  leftIcon={<Info className="w-3.5 h-3.5" />}
                  onClick={() => navigateToPath('/about')}
                >
                  {t.infoCenter.docTitles.about}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigateToPath('/safety')}
                >
                  {isPl ? 'Pomoc i kontakt' : 'Help & contact'}
                </Button>
              </div>

              <div className="pt-2 border-t border-[var(--vs-border)]">
                <PWAInstallButton variant="card" />
              </div>
            </Card>
          </div>
        );

      case 'premium':
        return <PremiumHubContent embedded />;

      case 'danger':
        return (
          <div className="space-y-4">
            <Card padding="lg" className="space-y-4">
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                  {isPl ? 'Tymczasowa dezaktywacja konta' : 'Temporary account deactivation'}
                </h3>
                <p className="text-xs sm:text-sm text-[#465473] dark:text-[#9FB0CF] leading-relaxed">
                  {isPl
                    ? 'Gdy konto jest dezaktywowane, Twój profil i treści pozostają zachowane, ale możesz wstrzymać aktywność do momentu ponownego włączenia.'
                    : 'Deactivating pauses your account while keeping all your data intact until you reactivate.'}
                </p>
              </div>

              {v3.accountDeactivated ? (
                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                    {isPl ? 'Konto jest obecnie oznaczone jako dezaktywowane.' : 'Account is currently marked as deactivated.'}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      void updateV3(
                        { accountDeactivated: false },
                        isPl ? 'Konto ponownie aktywowane' : 'Account reactivated'
                      )
                    }
                  >
                    {isPl ? 'Reaktywuj konto' : 'Reactivate account'}
                  </Button>
                </div>
              ) : confirmDeactivateOpen ? (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                  <p className="text-xs font-medium text-[#0C1224] dark:text-[#F1F5FB]">
                    {isPl
                      ? 'Czy na pewno chcesz tymczasowo dezaktywować swoje konto?'
                      : 'Are you sure you want to temporarily deactivate your account?'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setConfirmDeactivateOpen(false);
                        void updateV3(
                          { accountDeactivated: true },
                          isPl ? 'Konto zostało dezaktywowane' : 'Account deactivated'
                        );
                      }}
                    >
                      {isPl ? 'Potwierdź dezaktywację' : 'Confirm deactivation'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setConfirmDeactivateOpen(false)}
                    >
                      {isPl ? 'Anuluj' : 'Cancel'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setConfirmDeactivateOpen(true)}
                  >
                    {isPl ? 'Dezaktywuj konto tymczasowo' : 'Temporarily deactivate account'}
                  </Button>
                </div>
              )}
            </Card>

            <Card
              padding="lg"
              className="space-y-4 border-rose-500/30 dark:border-rose-500/25"
            >
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                <ShieldAlert className="w-4 h-4" />
                <h3 className="font-display text-base font-semibold">
                  {t.settings.deleteZoneTitle}
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-[#465473] dark:text-[#9FB0CF] leading-relaxed">
                {t.settings.deleteZoneDesc}
              </p>
              <div>
                <Button
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 className="w-4 h-4" />}
                  onClick={() => setDeleteAccountOpen(true)}
                >
                  {t.settings.deleteZoneCta}
                </Button>
              </div>
            </Card>
          </div>
        );
    }
  };

  const activeMeta = sectionMetaMap[activeSection];

  return (
    <div className="space-y-6">
      {/* Standalone Page Header (shown on desktop or on mobile root settings list) */}
      {standalone && (
        <div
          className={`${
            mobileDetailOpen ? 'hidden lg:flex' : 'flex'
          } flex-wrap items-center justify-between gap-4 pb-2 border-b border-[var(--vs-border)]`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => navigateToPath('/profile')}
            >
              {t.settings.backToProfile}
            </Button>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-[#0C1224] dark:text-[#F1F5FB] truncate">
                {t.settings.pageTitle}
              </h2>
              <p className="text-xs text-[#687696] dark:text-[#8E9EBE] truncate">
                {t.settings.pageSubtitle}
              </p>
            </div>
          </div>

          {saveIndicator !== 'idle' && (
            <span className="text-xs font-medium text-[#0F766E] dark:text-[#6EE7B7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
              {saveIndicator === 'saving' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  {t.settings.savingStatus}
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t.settings.savedStatus}
                </>
              )}
            </span>
          )}
        </div>
      )}

      {/* Mobile List & Detail Flow */}
      <div className="lg:hidden">
        {!mobileDetailOpen ? (
          <div className="space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--vs-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isPl ? 'Szukaj ustawień...' : 'Search settings...'}
                className="w-full min-h-[44px] pl-10 pr-9 rounded-2xl bg-[var(--vs-surface)] border border-[var(--vs-border)] text-sm text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label={isPl ? 'Wyczyść wyszukiwanie' : 'Clear search'}
                  onClick={() => setSearchQuery('')}
                  className="w-7 h-7 flex items-center justify-center rounded-full text-[var(--vs-ink-muted)] hover:bg-[var(--vs-surface-subtle)] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {!normalizedQuery && recentSections.length > 0 && (
              <div className="space-y-2">
                <p className="px-1 text-[11px] font-semibold text-[var(--vs-ink-muted)]">
                  {isPl ? 'Ostatnio używane' : 'Recently used'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {recentSections.map((id) => {
                    const meta = sectionMetaMap[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => selectSection(id, true)}
                        className="px-3 py-1.5 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)] text-xs font-medium text-[var(--vs-ink)] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="text-[var(--vs-accent-ink)]">{meta.icon}</span>
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {filteredGroups.length === 0 ? (
              <EmptyState
                icon={<Search className="w-5 h-5" />}
                title={isPl ? 'Brak wyników' : 'No matching settings'}
                description={
                  isPl
                    ? 'Spróbuj wpisać inne słowo, np. motyw, hasło, rolki lub prywatność.'
                    : 'Try searching for theme, password, clips, or privacy.'
                }
              />
            ) : (
              filteredGroups.map((group) => (
                <div key={group.id} className="space-y-2">
                  <h3 className="px-1 text-xs font-semibold text-[#687696] dark:text-[#8E9EBE]">
                    {group.label}
                  </h3>
                  <Card padding="none" className="overflow-hidden">
                    <div className="divide-y divide-[var(--vs-border)]">
                      {group.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectSection(item.id, true)}
                          className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#EEF2FA] dark:hover:bg-[#151D33] active:bg-[#E5ECF8] dark:active:bg-[#1A243E] transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <span
                              className={`shrink-0 ${
                                item.danger
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-[#465473] dark:text-[#9FB0CF]'
                              }`}
                            >
                              {item.icon}
                            </span>
                            <span
                              className={`text-sm font-medium truncate ${
                                item.danger
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-[#0C1224] dark:text-[#F1F5FB]'
                              }`}
                            >
                              {item.label}
                            </span>
                          </span>

                          <span className="flex items-center gap-2 shrink-0 max-w-[45%]">
                            {item.summary && (
                              <span className="text-xs text-[#687696] dark:text-[#8E9EBE] truncate">
                                {item.summary}
                              </span>
                            )}
                            <ChevronRight className="w-4 h-4 text-[#687696] dark:text-[#8E9EBE] shrink-0" />
                          </span>
                        </button>
                      ))}
                    </div>
                  </Card>
                </div>
              ))
            )}

            <Card padding="none" className="overflow-hidden">
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full min-h-[54px] px-4 py-3 flex items-center gap-3 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="text-sm font-semibold">{t.profile.logout}</span>
              </button>
            </Card>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="sticky top-0 z-20 -mx-1 px-1 py-2 bg-[var(--vs-bg)]/95 backdrop-blur-md border-b border-[var(--vs-border)] flex items-center justify-between gap-3 min-h-[52px]">
              <button
                type="button"
                onClick={() => setMobileDetailOpen(false)}
                className="min-h-[44px] pr-3 inline-flex items-center gap-2 text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB] cursor-pointer min-w-0"
              >
                <span className="w-9 h-9 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex items-center justify-center shrink-0">
                  <ArrowLeft className="w-4 h-4" />
                </span>
                <span className="flex flex-col items-start min-w-0">
                  <span className="text-[11px] font-normal text-[var(--vs-ink-muted)] leading-none">
                    {isPl ? 'Ustawienia' : 'Settings'}
                  </span>
                  <span className="truncate">{activeMeta.label}</span>
                </span>
              </button>

              {saveIndicator !== 'idle' && (
                <span className="text-xs font-medium text-[#0F766E] dark:text-[#6EE7B7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  {saveIndicator === 'saving' ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      {t.settings.savingStatus}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {t.settings.savedStatus}
                    </>
                  )}
                </span>
              )}
            </div>

            {renderActiveSection()}
          </div>
        )}
      </div>

      {/* Desktop Sidebar + Single Active Section */}
      <div className="hidden lg:grid lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-20">
          <Card padding="sm" className="space-y-4">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--vs-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isPl ? 'Szukaj ustawień...' : 'Search settings...'}
                className="w-full min-h-[38px] pl-9 pr-8 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-xs text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label={isPl ? 'Wyczyść wyszukiwanie' : 'Clear search'}
                  onClick={() => setSearchQuery('')}
                  className="w-6 h-6 flex items-center justify-center rounded-full text-[var(--vs-ink-muted)] hover:bg-[var(--vs-surface)] absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {!standalone && saveIndicator !== 'idle' && (
              <div className="px-3 pt-0.5 text-xs font-medium text-[#0F766E] dark:text-[#6EE7B7] inline-flex items-center gap-1.5">
                {saveIndicator === 'saving' ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    {t.settings.savingStatus}
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t.settings.savedStatus}
                  </>
                )}
              </div>
            )}

            <nav aria-label={t.settings.pageTitle} className="space-y-4">
              {filteredGroups.length === 0 ? (
                <p className="px-3 py-4 text-xs text-[var(--vs-ink-muted)] text-center">
                  {isPl ? 'Brak wyników dla zapytania.' : 'No matching settings.'}
                </p>
              ) : (
                filteredGroups.map((group) => (
                  <div key={group.id} className="space-y-1">
                    <p className="px-3 text-[11px] font-semibold text-[#687696] dark:text-[#8E9EBE]">
                      {group.label}
                    </p>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const active = activeSection === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => selectSection(item.id)}
                            className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                              item.danger
                                ? active
                                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 font-semibold'
                                  : 'text-rose-600 dark:text-rose-400 hover:bg-rose-500/10'
                                : active
                                ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] font-semibold'
                                : 'text-[#465473] dark:text-[#9FB0CF] hover:bg-[#EEF2FA] dark:hover:bg-[#151D33] hover:text-[#0C1224] dark:hover:text-[#F1F5FB]'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span className="shrink-0">{item.icon}</span>
                              <span className="truncate">{item.label}</span>
                            </span>
                            {active && (
                              <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-75" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </nav>

            <div className="pt-2 border-t border-[var(--vs-border)]">
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.profile.logout}</span>
              </button>
            </div>
          </Card>
        </aside>

        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[var(--vs-ink-muted)]">
              <button
                type="button"
                onClick={() => selectSection('account')}
                className="hover:text-[var(--vs-ink)] transition-colors cursor-pointer"
              >
                {isPl ? 'Ustawienia' : 'Settings'}
              </button>
              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
              <span className="font-semibold text-[var(--vs-ink)]">
                {activeMeta.label}
              </span>
            </div>

            {recentSections.filter((id) => id !== activeSection).length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {recentSections
                  .filter((id) => id !== activeSection)
                  .slice(0, 3)
                  .map((id) => {
                    const meta = sectionMetaMap[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => selectSection(id)}
                        className="px-2.5 py-1 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface)] text-[11px] font-medium text-[var(--vs-ink-secondary)] hover:border-[var(--vs-border-strong)] hover:text-[var(--vs-ink)] transition-colors cursor-pointer"
                      >
                        {meta.label}
                      </button>
                    );
                  })}
              </div>
            )}
          </div>

          {renderActiveSection()}
        </div>
      </div>

      {/* Modals owned by SettingsCenter */}
      {profile && (
        <EditProfileModal
          isOpen={editProfileOpen}
          onClose={() => setEditProfileOpen(false)}
          profile={profile}
          emailVerified={isAccountVerified(firebaseUser)}
        />
      )}
      <FollowRequestsModal
        isOpen={followRequestsOpen}
        onClose={() => setFollowRequestsOpen(false)}
        requests={incomingFollowRequests}
      />
      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
      <AccountDeletionModal
        isOpen={deleteAccountOpen}
        onClose={() => setDeleteAccountOpen(false)}
      />
    </div>
  );
}
