import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Award,
  Ban,
  BarChart3,
  CheckCircle2,
  CheckSquare,
  CreditCard,
  Crown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FileWarning,
  Film,
  History,
  Landmark,
  Layers,
  Link2,
  Lock,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Server,
  Shield,
  ShieldCheck,
  Square,
  Trash2,
  UserCheck,
  UserCog,
  UserX,
  Users,
  Webhook,
} from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState, ErrorState, Skeleton, VibeLoader } from '../components/ui/FeedbackStates';
import { Input, Select } from '../components/ui/FormControls';
import { Modal } from '../components/ui/Modal';
import { AdminBadgesPanel } from '../components/admin/AdminBadgesPanel';
import { AdminMailComposer } from '../components/admin/AdminMailComposer';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  AdminApiError,
  applyAccountRestriction,
  bulkModerateAdminContent,
  bulkUpdateAdminReportStatus,
  deleteReportedContentByPolicy,
  executeAdminModeration,
  fetchAdminAccountDossier,
  fetchAdminAccounts,
  fetchAdminAuditLogs,
  fetchAdminContent,
  fetchAdminDashboard,
  fetchAdminPremiumOverview,
  fetchAdminReports,
  fetchAdminRoles,
  fetchAdminSession,
  fetchAdminStripeDiagnostics,
  fetchAdminTargetPreview,
  grantAdminTestPremium,
  grantStaffRole,
  revokeStaffRole,
  saveAdminPremiumCatalogItem,
  sendAdminTrialEndingReminders,
  setupAdminStripeWebhook,
  startAdminStripeConnectOnboarding,
  updateAdminReportStatus,
  updateAdminStripePayoutRouting,
} from '../services/admin/adminApi';
import {
  FIREBASE_CONSOLE_URLS,
  getFirebaseReadiness,
} from '../services/firebase/config';
import { formatPlnFromGrosze, isValidHexColor } from '../utils/premium';
import type {
  AdminAccountDossier,
  AdminAccountSummary,
  AdminContentItem,
  AdminDashboardSummary,
  AdminLogRecord,
  AdminPremiumOverview,
  AdminSessionInfo,
  AdminTargetPreview,
  ModerationActionRecord,
  ModerationActionType,
  ModerationStatus,
  ModeratorRoleRecord,
  PremiumCatalogCategory,
  PremiumCatalogItem,
  PremiumPlanId,
  ReportReason,
  ReportTargetType,
  StripeLiveDiagnostics,
  UserReportRecord,
  UserSafetyStatus,
} from '../types/vibe';

type AdminTab =
  | 'dashboard'
  | 'queue'
  | 'content'
  | 'accounts'
  | 'premium'
  | 'badges'
  | 'mail'
  | 'roles'
  | 'logs'
  | 'security';
type LogsSubTab = 'moderation' | 'audit';
type SortOrder = 'newest' | 'oldest' | 'open_first';
type ContentTypeFilter = 'all' | 'post' | 'clip' | 'moment' | 'comment';
type ContentStatusFilter = 'all' | ModerationStatus;

const TARGET_CATEGORIES: Array<'all' | ReportTargetType> = [
  'all',
  'post',
  'comment',
  'user',
  'clip',
  'moment',
  'poll',
  'message',
  'security',
];

const REPORT_REASONS: ReportReason[] = [
  'spam',
  'harassment',
  'inappropriate',
  'youth_safety',
  'self_harm',
  'scam_phishing',
  'hate_speech',
  'copyright',
  'security_issue',
  'other',
];

function getInitialAdminTab(): AdminTab {
  if (typeof window === 'undefined') return 'dashboard';
  const param = new URLSearchParams(window.location.search).get('tab');
  if (
    param === 'dashboard' ||
    param === 'queue' ||
    param === 'content' ||
    param === 'accounts' ||
    param === 'premium' ||
    param === 'mail' ||
    param === 'roles' ||
    param === 'logs' ||
    param === 'security'
  ) {
    return param;
  }
  return 'dashboard';
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function StatusBadge({
  status,
  label,
}: {
  status: UserReportRecord['status'];
  label: string;
}) {
  const cls =
    status === 'open'
      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
      : status === 'reviewing'
      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
      : status === 'resolved'
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
      : 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/25';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${cls}`}
    >
      {label}
    </span>
  );
}

function ContentModerationBadge({
  status,
  label,
}: {
  status: ModerationStatus;
  label: string;
}) {
  const cls =
    status === 'hidden'
      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
      : status === 'limited'
      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${cls}`}
    >
      {label}
    </span>
  );
}

function AccountSafetyBadge({
  status,
  label,
}: {
  status: UserSafetyStatus;
  label: string;
}) {
  const cls =
    status === 'banned'
      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
      : status === 'restricted'
      ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30'
      : status === 'warned'
      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${cls}`}
    >
      {label}
    </span>
  );
}

export function AdminPanelPage() {
  const { language, t, format } = useLanguage();
  const { navigate, navigateToPath } = useRouter();
  const { showToast } = useToast();
  const { firebaseUser, profile: currentUserProfile, refreshStaffRole } = useWorkspace();

  const [sessionState, setSessionState] = useState<{
    verifying: boolean;
    session: AdminSessionInfo | null;
    deniedReason: string | null;
  }>({
    verifying: true,
    session: null,
    deniedReason: null,
  });

  const [activeTab, setActiveTab] = useState<AdminTab>(getInitialAdminTab);

  // Dashboard state
  const [dashboard, setDashboard] = useState<AdminDashboardSummary | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  // Queue state
  const [reports, setReports] = useState<UserReportRecord[]>([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | ReportTargetType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | UserReportRecord['status']>('all');
  const [reasonFilter, setReasonFilter] = useState<'all' | ReportReason>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('open_first');
  const [queueSearchInput, setQueueSearchInput] = useState('');
  const [debouncedQueueSearch, setDebouncedQueueSearch] = useState('');
  const [selectedReportIds, setSelectedReportIds] = useState<string[]>([]);
  const [bulkBusyAction, setBulkBusyAction] = useState<UserReportRecord['status'] | null>(null);

  const [notesByReportId, setNotesByReportId] = useState<Record<string, string>>({});
  const [statusDraftByReportId, setStatusDraftByReportId] = useState<
    Record<string, UserReportRecord['status']>
  >({});
  const [previewByReportId, setPreviewByReportId] = useState<
    Record<string, { loading: boolean; data?: AdminTargetPreview; error?: string }>
  >({});
  const [inspectedReportId, setInspectedReportId] = useState<string | null>(null);
  const [confirmDeleteReportId, setConfirmDeleteReportId] = useState<string | null>(null);
  const [busyReportKey, setBusyReportKey] = useState<string | null>(null);

  // Content Explorer state
  const [contentItems, setContentItems] = useState<AdminContentItem[]>([]);
  const [contentLoading, setContentLoading] = useState(false);
  const [contentError, setContentError] = useState<string | null>(null);
  const [contentTypeFilter, setContentTypeFilter] = useState<ContentTypeFilter>('all');
  const [contentStatusFilter, setContentStatusFilter] = useState<ContentStatusFilter>('all');
  const [contentSearchInput, setContentSearchInput] = useState('');
  const [debouncedContentSearch, setDebouncedContentSearch] = useState('');
  const [contentNoteByKey, setContentNoteByKey] = useState<Record<string, string>>({});
  const [confirmDeleteContentKey, setConfirmDeleteContentKey] = useState<string | null>(null);
  const [busyContentKey, setBusyContentKey] = useState<string | null>(null);
  const [selectedContentKeys, setSelectedContentKeys] = useState<string[]>([]);
  const [bulkContentReason, setBulkContentReason] = useState('');
  const [bulkContentBusy, setBulkContentBusy] = useState<'limit' | 'hide' | 'restore' | null>(null);

  // Accounts state
  const [accounts, setAccounts] = useState<AdminAccountSummary[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [accountSearchInput, setAccountSearchInput] = useState('');
  const [debouncedAccountSearch, setDebouncedAccountSearch] = useState('');
  const [accountStatusFilter, setAccountStatusFilter] = useState<'all' | UserSafetyStatus>('all');
  const [accountReasonByUid, setAccountReasonByUid] = useState<Record<string, string>>({});
  const [busyAccountKey, setBusyAccountKey] = useState<string | null>(null);
  const [dossierUid, setDossierUid] = useState<string | null>(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierError, setDossierError] = useState<string | null>(null);
  const [dossierData, setDossierData] = useState<AdminAccountDossier | null>(null);

  // Roles state
  const [adminsList, setAdminsList] = useState<ModeratorRoleRecord[]>([]);
  const [moderatorsList, setModeratorsList] = useState<ModeratorRoleRecord[]>([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [rolesError, setRolesError] = useState<string | null>(null);
  const [roleIdentifierInput, setRoleIdentifierInput] = useState('');
  const [roleGrantBusy, setRoleGrantBusy] = useState<'admin' | 'moderator' | null>(null);
  const [roleRevokeBusyKey, setRoleRevokeBusyKey] = useState<string | null>(null);

  // Logs state
  const [logsSubTab, setLogsSubTab] = useState<LogsSubTab>('moderation');
  const [moderationLogs, setModerationLogs] = useState<ModerationActionRecord[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminLogRecord[]>([]);
  const [adminLogsRestricted, setAdminLogsRestricted] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [logsSearchQuery, setLogsSearchQuery] = useState('');
  const [logsEventFilter, setLogsEventFilter] = useState<string>('all');

  // Premium Admin state
  const [premiumOverview, setPremiumOverview] = useState<AdminPremiumOverview | null>(null);
  const [premiumLoading, setPremiumLoading] = useState(false);
  const [premiumError, setPremiumError] = useState<string | null>(null);
  const [grantIdentifier, setGrantIdentifier] = useState('');
  const [grantDurationDays, setGrantDurationDays] = useState<7 | 14 | 30 | 0>(7);
  const [grantPlanId, setGrantPlanId] = useState<PremiumPlanId>('monthly');
  const [grantReason, setGrantReason] = useState('');
  const [grantBusy, setGrantBusy] = useState(false);
  const [catalogCategory, setCatalogCategory] = useState<PremiumCatalogCategory>('frame');
  const [catalogName, setCatalogName] = useState('');
  const [catalogDescription, setCatalogDescription] = useState('');
  const [catalogPrimaryHex, setCatalogPrimaryHex] = useState('#FFD700');
  const [catalogSecondaryHex, setCatalogSecondaryHex] = useState('#101010');
  const [catalogPreviewUrl, setCatalogPreviewUrl] = useState('');
  const [catalogBusy, setCatalogBusy] = useState(false);
  const [catalogToggleBusyId, setCatalogToggleBusyId] = useState<string | null>(null);
  const [emailReminderBusy, setEmailReminderBusy] = useState(false);

  // Stripe Connect & Payout Routing state
  const [stripeDiag, setStripeDiag] = useState<StripeLiveDiagnostics | null>(null);
  const [stripeDiagLoading, setStripeDiagLoading] = useState(false);
  const [stripePayoutModeDraft, setStripePayoutModeDraft] = useState<'direct' | 'connect'>('direct');
  const [stripeDestAccountDraft, setStripeDestAccountDraft] = useState('');
  const [stripeFeePercentDraft, setStripeFeePercentDraft] = useState('0');
  const [stripeConnectEmailDraft, setStripeConnectEmailDraft] = useState('');
  const [stripeConnectCountryDraft, setStripeConnectCountryDraft] = useState('PL');
  const [stripeRoutingBusy, setStripeRoutingBusy] = useState(false);
  const [stripeOnboardBusy, setStripeOnboardBusy] = useState(false);
  const [stripeWebhookBusy, setStripeWebhookBusy] = useState(false);
  const [createdWebhookSecretBanner, setCreatedWebhookSecretBanner] = useState<{
    url: string;
    secret: string;
  } | null>(null);

  const firebaseReadiness = useMemo(() => getFirebaseReadiness(language), [language]);

  const locale = t.time.locale || 'pl-PL';
  const formatDateTime = useCallback(
    (iso?: string) => {
      if (!iso) return '—';
      const parsed = new Date(iso);
      if (Number.isNaN(parsed.getTime())) return iso;
      return parsed.toLocaleString(locale, {
        dateStyle: 'short',
        timeStyle: 'short',
      });
    },
    [locale]
  );

  const selectTab = useCallback((nextTab: AdminTab) => {
    setActiveTab(nextTab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', nextTab);
      window.history.replaceState({}, '', `${url.pathname}${url.search}`);
    }
  }, []);

  const verifyBackendAccess = useCallback(async () => {
    if (!firebaseUser) {
      setSessionState({
        verifying: false,
        session: null,
        deniedReason: t.adminPanel.accessDeniedDesc,
      });
      return;
    }

    setSessionState((prev) => ({ ...prev, verifying: true, deniedReason: null }));
    try {
      const session = await fetchAdminSession();
      if (!session.authenticated || !session.canModerate) {
        setSessionState({
          verifying: false,
          session: null,
          deniedReason: !session.emailVerified
            ? t.adminPanel.verifyEmailRequiredDesc
            : t.adminPanel.accessDeniedDesc,
        });
        return;
      }
      setSessionState({
        verifying: false,
        session,
        deniedReason: null,
      });
      void refreshStaffRole().catch(() => undefined);
    } catch (err) {
      const msg =
        err instanceof AdminApiError && err.status === 403
          ? err.code === 'EMAIL_NOT_VERIFIED'
            ? t.adminPanel.verifyEmailRequiredDesc
            : t.adminPanel.accessDeniedDesc
          : err instanceof Error
          ? err.message
          : t.adminPanel.accessDeniedDesc;
      setSessionState({
        verifying: false,
        session: null,
        deniedReason: msg,
      });
    }
  }, [
    firebaseUser,
    refreshStaffRole,
    t.adminPanel.accessDeniedDesc,
    t.adminPanel.verifyEmailRequiredDesc,
  ]);

  useEffect(() => {
    void verifyBackendAccess();
  }, [verifyBackendAccess]);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedQueueSearch(queueSearchInput.trim()), 260);
    return () => window.clearTimeout(id);
  }, [queueSearchInput]);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedContentSearch(contentSearchInput.trim()), 260);
    return () => window.clearTimeout(id);
  }, [contentSearchInput]);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedAccountSearch(accountSearchInput.trim()), 260);
    return () => window.clearTimeout(id);
  }, [accountSearchInput]);

  const loadDashboard = useCallback(async () => {
    if (!sessionState.session?.canModerate) return;
    setDashboardLoading(true);
    setDashboardError(null);
    try {
      const data = await fetchAdminDashboard();
      setDashboard(data);
    } catch (err) {
      setDashboardError(err instanceof Error ? err.message : t.adminPanel.toasts.actionError);
    } finally {
      setDashboardLoading(false);
    }
  }, [sessionState.session?.canModerate, t.adminPanel.toasts.actionError]);

  const loadQueue = useCallback(async () => {
    if (!sessionState.session?.canModerate) return;
    setQueueLoading(true);
    setQueueError(null);
    try {
      const res = await fetchAdminReports({
        status: statusFilter,
        targetType: categoryFilter,
        reason: reasonFilter,
        search: debouncedQueueSearch || undefined,
        sort: sortOrder,
      });
      setReports(res.reports);
      setSelectedReportIds((prev) =>
        prev.filter((id) => res.reports.some((r) => r.id === id))
      );
    } catch (err) {
      setQueueError(err instanceof Error ? err.message : t.adminPanel.toasts.actionError);
    } finally {
      setQueueLoading(false);
    }
  }, [
    categoryFilter,
    debouncedQueueSearch,
    reasonFilter,
    sessionState.session?.canModerate,
    sortOrder,
    statusFilter,
    t.adminPanel.toasts.actionError,
  ]);

  const loadContent = useCallback(async () => {
    if (!sessionState.session?.canModerate) return;
    setContentLoading(true);
    setContentError(null);
    try {
      const list = await fetchAdminContent({
        type: contentTypeFilter,
        status: contentStatusFilter,
        search: debouncedContentSearch || undefined,
      });
      setContentItems(list);
    } catch (err) {
      setContentError(err instanceof Error ? err.message : t.adminPanel.toasts.actionError);
    } finally {
      setContentLoading(false);
    }
  }, [
    contentStatusFilter,
    contentTypeFilter,
    debouncedContentSearch,
    sessionState.session?.canModerate,
    t.adminPanel.toasts.actionError,
  ]);

  const loadAccounts = useCallback(async () => {
    if (!sessionState.session?.canModerate) return;
    setAccountsLoading(true);
    setAccountsError(null);
    try {
      const list = await fetchAdminAccounts({
        search: debouncedAccountSearch || undefined,
        safetyStatus: accountStatusFilter,
      });
      setAccounts(list);
    } catch (err) {
      setAccountsError(err instanceof Error ? err.message : t.adminPanel.toasts.actionError);
    } finally {
      setAccountsLoading(false);
    }
  }, [
    accountStatusFilter,
    debouncedAccountSearch,
    sessionState.session?.canModerate,
    t.adminPanel.toasts.actionError,
  ]);

  const loadRoles = useCallback(async () => {
    if (!sessionState.session?.isAdmin) return;
    setRolesLoading(true);
    setRolesError(null);
    try {
      const res = await fetchAdminRoles();
      setAdminsList(res.admins);
      setModeratorsList(res.moderators);
    } catch (err) {
      setRolesError(err instanceof Error ? err.message : t.adminPanel.toasts.actionError);
    } finally {
      setRolesLoading(false);
    }
  }, [sessionState.session?.isAdmin, t.adminPanel.toasts.actionError]);

  const loadLogs = useCallback(async () => {
    if (!sessionState.session?.canModerate) return;
    setLogsLoading(true);
    setLogsError(null);
    try {
      const res = await fetchAdminAuditLogs();
      setModerationLogs(res.moderationLogs);
      setAdminLogs(res.adminLogs);
      setAdminLogsRestricted(res.adminLogsRestricted);
    } catch (err) {
      setLogsError(err instanceof Error ? err.message : t.adminPanel.toasts.actionError);
    } finally {
      setLogsLoading(false);
    }
  }, [sessionState.session?.canModerate, t.adminPanel.toasts.actionError]);

  const loadPremiumOverview = useCallback(async () => {
    if (!sessionState.session?.isAdmin) return;
    setPremiumLoading(true);
    setStripeDiagLoading(true);
    setPremiumError(null);
    try {
      const [res, diag] = await Promise.all([
        fetchAdminPremiumOverview(),
        fetchAdminStripeDiagnostics().catch(() => null),
      ]);
      setPremiumOverview(res);
      if (diag) {
        setStripeDiag(diag);
        setStripePayoutModeDraft(diag.routing.mode);
        setStripeDestAccountDraft(diag.routing.destinationAccountId || '');
        setStripeFeePercentDraft(String(diag.routing.applicationFeePercent ?? 0));
      }
    } catch (err) {
      setPremiumError(err instanceof Error ? err.message : t.adminPanel.toasts.actionError);
    } finally {
      setPremiumLoading(false);
      setStripeDiagLoading(false);
    }
  }, [sessionState.session?.isAdmin, t.adminPanel.toasts.actionError]);

  useEffect(() => {
    if (typeof window === 'undefined' || !sessionState.session?.isAdmin) return;
    const params = new URLSearchParams(window.location.search);
    const connectReturn = params.get('stripe_connect');
    if (connectReturn === 'return' || connectReturn === 'refresh') {
      params.delete('stripe_connect');
      const qs = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
      showToast({
        variant: connectReturn === 'return' ? 'success' : 'info',
        title:
          connectReturn === 'return'
            ? language === 'pl'
              ? 'Zakończono krok konfiguracji Stripe Connect — odświeżam status wypłat.'
              : 'Stripe Connect step completed — refreshing payout status.'
            : language === 'pl'
            ? 'Sesja onboardingu Stripe Connect wymaga dokończenia.'
            : 'Stripe Connect onboarding session needs completion.',
      });
      void loadPremiumOverview();
    }
  }, [language, loadPremiumOverview, sessionState.session?.isAdmin, showToast]);

  // Always keep dashboard summary warm so header badge shows live open report count
  useEffect(() => {
    if (!sessionState.session?.canModerate) return;
    if (!dashboard && activeTab !== 'dashboard') {
      void loadDashboard();
    }
  }, [activeTab, dashboard, loadDashboard, sessionState.session?.canModerate]);

  useEffect(() => {
    if (!sessionState.session?.canModerate) return;
    if (activeTab === 'dashboard') {
      void loadDashboard();
    } else if (activeTab === 'queue') {
      void loadQueue();
    } else if (activeTab === 'content') {
      void loadContent();
    } else if (activeTab === 'accounts') {
      void loadAccounts();
    } else if (activeTab === 'premium' && sessionState.session.isAdmin) {
      void loadPremiumOverview();
    } else if (activeTab === 'roles' && sessionState.session.isAdmin) {
      void loadRoles();
    } else if (activeTab === 'logs') {
      void loadLogs();
    }
  }, [
    activeTab,
    loadAccounts,
    loadContent,
    loadDashboard,
    loadLogs,
    loadPremiumOverview,
    loadQueue,
    loadRoles,
    sessionState.session?.canModerate,
    sessionState.session?.isAdmin,
  ]);

  const handleInspectTarget = async (report: UserReportRecord) => {
    if (inspectedReportId === report.id) {
      setInspectedReportId(null);
      return;
    }
    setInspectedReportId(report.id);
    if (previewByReportId[report.id]?.data) return;

    setPreviewByReportId((prev) => ({
      ...prev,
      [report.id]: { loading: true },
    }));
    try {
      const data = await fetchAdminTargetPreview(
        report.targetType,
        report.targetId,
        report.id
      );
      setPreviewByReportId((prev) => ({
        ...prev,
        [report.id]: { loading: false, data },
      }));
    } catch (err) {
      setPreviewByReportId((prev) => ({
        ...prev,
        [report.id]: {
          loading: false,
          error: err instanceof Error ? err.message : t.safety.moderationInspectUnavailable,
        },
      }));
    }
  };

  const handleStatusSave = async (report: UserReportRecord) => {
    const nextStatus = statusDraftByReportId[report.id] ?? report.status;
    const note = (notesByReportId[report.id] ?? '').trim();
    const busyKey = `${report.id}:status`;
    setBusyReportKey(busyKey);
    try {
      await updateAdminReportStatus(report.id, nextStatus, note || undefined);
      setReports((prev) =>
        prev.map((item) =>
          item.id === report.id
            ? {
                ...item,
                status: nextStatus,
                resolutionNote: note || item.resolutionNote,
                updatedAt: new Date().toISOString(),
              }
            : item
        )
      );
      showToast({
        title: t.adminPanel.toasts.statusUpdated,
        variant: 'success',
      });
      void loadDashboard();
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setBusyReportKey(null);
    }
  };

  const handleBulkStatus = async (status: UserReportRecord['status']) => {
    if (selectedReportIds.length === 0) return;
    setBulkBusyAction(status);
    try {
      const res = await bulkUpdateAdminReportStatus(selectedReportIds, status);
      const updatedSet = new Set(res.reportIds);
      setReports((prev) =>
        prev.map((item) =>
          updatedSet.has(item.id)
            ? { ...item, status, updatedAt: new Date().toISOString() }
            : item
        )
      );
      setSelectedReportIds([]);
      showToast({
        title: format(t.adminPanel.queue.bulkUpdatedToast, { count: res.updatedCount }),
        variant: 'success',
      });
      void loadDashboard();
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setBulkBusyAction(null);
    }
  };

  const handleModerationDecision = async (
    report: UserReportRecord,
    action: ModerationActionType
  ) => {
    const note = (notesByReportId[report.id] ?? '').trim();
    if ((action === 'restrict' || action === 'ban') && note.length < 3) {
      showToast({
        title: t.adminPanel.queue.policyNoteRequiredError,
        variant: 'error',
      });
      return;
    }

    const busyKey = `${report.id}:${action}`;
    setBusyReportKey(busyKey);
    try {
      await executeAdminModeration({
        reportId: report.id,
        targetType: report.targetType,
        targetId: report.targetId,
        action,
        notes: note,
        targetAuthorId: report.targetAuthorId,
      });

      const resolvedStatus: UserReportRecord['status'] =
        action === 'dismiss' ? 'dismissed' : 'resolved';
      setReports((prev) =>
        prev.map((item) =>
          item.id === report.id
            ? {
                ...item,
                status: resolvedStatus,
                resolutionNote: note || item.resolutionNote,
                updatedAt: new Date().toISOString(),
              }
            : item
        )
      );
      setPreviewByReportId((prev) => {
        const next = { ...prev };
        delete next[report.id];
        return next;
      });
      showToast({
        title: t.safety.moderationActionApplied,
        variant: 'success',
      });
      void loadDashboard();
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setBusyReportKey(null);
    }
  };

  const handleConfirmDeleteContent = async (report: UserReportRecord) => {
    if (report.targetType === 'user' || report.targetType === 'security') return;
    const note = (notesByReportId[report.id] ?? '').trim();
    if (note.length < 3) {
      showToast({
        title: t.adminPanel.queue.policyNoteRequiredError,
        variant: 'error',
      });
      return;
    }

    const busyKey = `${report.id}:delete_content`;
    setBusyReportKey(busyKey);
    try {
      await deleteReportedContentByPolicy({
        reportId: report.id,
        targetType: report.targetType,
        targetId: report.targetId,
        reason: note,
        targetAuthorId: report.targetAuthorId,
      });
      setConfirmDeleteReportId(null);
      setReports((prev) =>
        prev.map((item) =>
          item.id === report.id
            ? {
                ...item,
                status: 'resolved',
                resolutionNote: note,
                updatedAt: new Date().toISOString(),
              }
            : item
        )
      );
      setPreviewByReportId((prev) => ({
        ...prev,
        [report.id]: {
          loading: false,
          data: {
            exists: false,
            targetType: report.targetType,
            targetId: report.targetId,
          },
        },
      }));
      showToast({
        title: t.adminPanel.toasts.contentDeleted,
        variant: 'success',
      });
      void loadDashboard();
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setBusyReportKey(null);
    }
  };

  const handleContentModerate = async (
    item: AdminContentItem,
    action: 'limit' | 'hide' | 'restore'
  ) => {
    const key = `${item.targetType}:${item.id}`;
    const note = (contentNoteByKey[key] ?? '').trim() || `admin_${action}`;
    setBusyContentKey(`${key}:${action}`);
    try {
      await executeAdminModeration({
        targetType: item.targetType,
        targetId: item.id,
        action,
        notes: note,
        targetAuthorId: item.authorId,
      });
      const nextModStatus: ModerationStatus =
        action === 'hide' ? 'hidden' : action === 'limit' ? 'limited' : 'active';
      setContentItems((prev) =>
        prev.map((row) =>
          row.id === item.id && row.targetType === item.targetType
            ? {
                ...row,
                moderationStatus: nextModStatus,
                sensitiveReason: action === 'restore' ? undefined : note,
              }
            : row
        )
      );
      showToast({
        title: t.safety.moderationActionApplied,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setBusyContentKey(null);
    }
  };

  const handleContentDelete = async (item: AdminContentItem) => {
    const key = `${item.targetType}:${item.id}`;
    const reason = (contentNoteByKey[key] ?? '').trim();
    if (reason.length < 3) {
      showToast({
        title: t.adminPanel.queue.policyNoteRequiredError,
        variant: 'error',
      });
      return;
    }

    setBusyContentKey(`${key}:delete`);
    try {
      await deleteReportedContentByPolicy({
        targetType: item.targetType,
        targetId: item.id,
        reason,
        targetAuthorId: item.authorId,
      });
      setConfirmDeleteContentKey(null);
      setContentItems((prev) =>
        prev.filter((row) => !(row.id === item.id && row.targetType === item.targetType))
      );
      showToast({
        title: t.adminPanel.toasts.contentDeleted,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setBusyContentKey(null);
    }
  };

  const handleAccountAction = async (
    account: AdminAccountSummary,
    action: 'warn' | 'restrict' | 'ban' | 'unban' | 'restore'
  ) => {
    const reason = (accountReasonByUid[account.uid] ?? '').trim();
    if ((action === 'warn' || action === 'restrict' || action === 'ban') && reason.length < 3) {
      showToast({
        title: t.adminPanel.queue.policyNoteRequiredError,
        variant: 'error',
      });
      return;
    }

    const busyKey = `${account.uid}:${action}`;
    setBusyAccountKey(busyKey);
    try {
      const result = await applyAccountRestriction({
        targetUserId: account.uid,
        action,
        reason: reason || action,
      });
      setAccounts((prev) =>
        prev.map((item) =>
          item.uid === account.uid
            ? {
                ...item,
                safetyStatus: result.safetyStatus,
                warningCount:
                  action === 'warn' ? item.warningCount + 1 : item.warningCount,
                safetyReason:
                  action === 'restore' || action === 'unban' ? undefined : reason,
                safetyUpdatedAt: new Date().toISOString(),
              }
            : item
        )
      );
      showToast({
        title: t.adminPanel.accounts.actionAppliedToast,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setBusyAccountKey(null);
    }
  };

  const handleGrantRole = async (role: 'admin' | 'moderator') => {
    const identifier = roleIdentifierInput.trim();
    if (!identifier) return;
    setRoleGrantBusy(role);
    try {
      const granted = await grantStaffRole(role, identifier);
      setRoleIdentifierInput('');
      if (role === 'admin') {
        setAdminsList((prev) => [granted, ...prev.filter((x) => x.uid !== granted.uid)]);
        showToast({
          title: format(t.adminPanel.roles.adminGrantedToast, { handle: granted.handle }),
          variant: 'success',
        });
      } else {
        setModeratorsList((prev) => [granted, ...prev.filter((x) => x.uid !== granted.uid)]);
        showToast({
          title: format(t.safety.modGrantSuccess, { handle: granted.handle }),
          variant: 'success',
        });
      }
      void loadDashboard();
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setRoleGrantBusy(null);
    }
  };

  const handleGrantTestPremium = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = grantIdentifier.trim();
    const reason = grantReason.trim();
    if (!target || reason.length < 3) {
      showToast({
        title:
          language === 'pl'
            ? 'Podaj identyfikator użytkownika oraz powód do dziennika audytowego.'
            : 'Provide user handle/UID and an audit reason.',
        variant: 'error',
      });
      return;
    }
    setGrantBusy(true);
    try {
      const res = await grantAdminTestPremium({
        targetIdentifier: target,
        durationDays: grantDurationDays,
        planId: grantPlanId,
        reason,
      });
      setGrantIdentifier('');
      setGrantReason('');
      showToast({
        title:
          res.durationDays === 0
            ? `Cofnięto testowy dostęp Premium dla @${res.handle}`
            : `Przyznano dostęp Premium (${res.durationDays} dni) dla @${res.handle}`,
        variant: 'success',
      });
      void loadPremiumOverview();
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setGrantBusy(false);
    }
  };

  const handleSendTrialEndingReminders = async () => {
    setEmailReminderBusy(true);
    try {
      const res = await sendAdminTrialEndingReminders();
      showToast({
        title:
          language === 'pl'
            ? `Sprawdzono ${res.eligibleCount} kończących się triali (wysłano: ${res.sentCount}, pominięto: ${res.skippedCount})`
            : `Checked ${res.eligibleCount} ending trials (sent: ${res.sentCount}, skipped: ${res.skippedCount})`,
        variant: res.sentCount > 0 ? 'success' : 'info',
      });
      void loadPremiumOverview();
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setEmailReminderBusy(false);
    }
  };

  const handleSaveStripeRouting = async (e: React.FormEvent) => {
    e.preventDefault();
    const feeVal = Math.max(0, Math.min(50, Math.round(Number(stripeFeePercentDraft || 0))));
    if (stripePayoutModeDraft === 'connect' && !/^acct_[a-zA-Z0-9]{8,64}$/.test(stripeDestAccountDraft.trim())) {
      showToast({
        title:
          language === 'pl'
            ? 'Podaj poprawny identyfikator konta Stripe Connect (acct_...).'
            : 'Enter a valid Stripe Connect account ID (acct_...).',
        variant: 'error',
      });
      return;
    }
    setStripeRoutingBusy(true);
    try {
      const res = await updateAdminStripePayoutRouting({
        mode: stripePayoutModeDraft,
        destinationAccountId:
          stripePayoutModeDraft === 'connect' ? stripeDestAccountDraft.trim() : undefined,
        applicationFeePercent: stripePayoutModeDraft === 'connect' ? feeVal : 0,
      });
      setStripeDiag(res.diagnostics);
      setStripePayoutModeDraft(res.diagnostics.routing.mode);
      setStripeDestAccountDraft(res.diagnostics.routing.destinationAccountId || '');
      setStripeFeePercentDraft(String(res.diagnostics.routing.applicationFeePercent ?? 0));
      showToast({
        title:
          stripePayoutModeDraft === 'connect'
            ? language === 'pl'
              ? 'Przekierowano wypłaty Stripe na konto Connect.'
              : 'Switched Stripe payouts to connected account.'
            : language === 'pl'
            ? 'Ustawiono bezpośrednie wpływy na Twoje główne konto Stripe.'
            : 'Switched payouts to direct platform Stripe account.',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setStripeRoutingBusy(false);
    }
  };

  const handleStartStripeConnectOnboarding = async () => {
    setStripeOnboardBusy(true);
    try {
      const feeVal = Math.max(0, Math.min(50, Math.round(Number(stripeFeePercentDraft || 0))));
      const existingDest = /^acct_[a-zA-Z0-9]{8,64}$/.test(stripeDestAccountDraft.trim())
        ? stripeDestAccountDraft.trim()
        : undefined;
      const res = await startAdminStripeConnectOnboarding({
        accountId: existingDest,
        email: stripeConnectEmailDraft.trim() || undefined,
        country: stripeConnectCountryDraft.trim().toUpperCase() || 'PL',
        applicationFeePercent: feeVal,
      });
      window.location.assign(res.onboardingUrl);
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
      setStripeOnboardBusy(false);
    }
  };

  const handleSetupStripeWebhook = async () => {
    setStripeWebhookBusy(true);
    try {
      const res = await setupAdminStripeWebhook();
      if (res.createdSecret) {
        setCreatedWebhookSecretBanner({
          url: res.url,
          secret: res.createdSecret,
        });
      }
      showToast({
        title: res.alreadyExists
          ? language === 'pl'
            ? 'Endpoint webhook jest już aktywny w Twoim Stripe.'
            : 'Webhook endpoint is already active in Stripe.'
          : language === 'pl'
          ? 'Zarejestrowano nowy webhook w Stripe — skopiuj podpis whsec_...'
          : 'Registered new Stripe webhook — copy the whsec_... signing secret.',
        variant: 'success',
      });
      void loadPremiumOverview();
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setStripeWebhookBusy(false);
    }
  };

  const handleCreateCatalogItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = catalogName.trim();
    const description = catalogDescription.trim();
    const primaryHex = catalogPrimaryHex.trim().toUpperCase();
    if (name.length < 2 || description.length < 3 || !isValidHexColor(primaryHex)) {
      showToast({
        title:
          language === 'pl'
            ? 'Wpisz nazwę, opis oraz prawidłowy kolor HEX (#RRGGBB).'
            : 'Provide name, description, and a valid #RRGGBB HEX color.',
        variant: 'error',
      });
      return;
    }
    setCatalogBusy(true);
    try {
      await saveAdminPremiumCatalogItem({
        category: catalogCategory,
        name,
        description,
        primaryHex,
        secondaryHex: isValidHexColor(catalogSecondaryHex)
          ? catalogSecondaryHex.trim().toUpperCase()
          : undefined,
        previewImageUrl: catalogPreviewUrl.trim() || undefined,
        active: true,
      });
      setCatalogName('');
      setCatalogDescription('');
      setCatalogPreviewUrl('');
      showToast({
        title:
          language === 'pl'
            ? 'Dodano nowy element do Galerii Premium.'
            : 'Added new Premium Gallery catalog item.',
        variant: 'success',
      });
      void loadPremiumOverview();
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setCatalogBusy(false);
    }
  };

  const handleToggleCatalogItem = async (item: PremiumCatalogItem) => {
    setCatalogToggleBusyId(item.id);
    try {
      const res = await saveAdminPremiumCatalogItem({
        id: item.id,
        category: item.category,
        name: item.name,
        description: item.description,
        primaryHex: item.primaryHex,
        secondaryHex: item.secondaryHex,
        previewImageUrl: item.previewImageUrl,
        active: !item.active,
      });
      setPremiumOverview((prev) =>
        prev
          ? {
              ...prev,
              catalogItems: prev.catalogItems.map((c) =>
                c.id === res.item.id ? res.item : c
              ),
            }
          : prev
      );
      showToast({
        title: res.item.active
          ? language === 'pl'
            ? 'Element aktywowany w Galerii.'
            : 'Catalog item activated.'
          : language === 'pl'
          ? 'Element ukryty z Galerii.'
          : 'Catalog item deactivated.',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setCatalogToggleBusyId(null);
    }
  };

  const handleRevokeRole = async (role: 'admin' | 'moderator', uid: string) => {
    const key = `${role}:${uid}`;
    setRoleRevokeBusyKey(key);
    try {
      await revokeStaffRole(role, uid);
      if (role === 'admin') {
        setAdminsList((prev) => prev.filter((item) => item.uid !== uid));
        showToast({
          title: t.adminPanel.roles.adminRevokedToast,
          variant: 'success',
        });
      } else {
        setModeratorsList((prev) => prev.filter((item) => item.uid !== uid));
        showToast({
          title: t.safety.modRevokeSuccess,
          variant: 'success',
        });
      }
      void loadDashboard();
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setRoleRevokeBusyKey(null);
    }
  };

  const exportQueueData = (formatType: 'csv' | 'json') => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (formatType === 'json') {
      triggerFileDownload(
        `vibely-reports-${stamp}.json`,
        JSON.stringify(reports, null, 2),
        'application/json;charset=utf-8'
      );
    } else {
      const headers = [
        'id',
        'status',
        'targetType',
        'targetId',
        'reason',
        'reporterId',
        'targetAuthorId',
        'resolutionNote',
        'createdAt',
      ];
      const rows = reports.map((r) =>
        [
          r.id,
          r.status,
          r.targetType,
          r.targetId,
          r.reason,
          r.reporterId || '',
          r.targetAuthorId || '',
          r.resolutionNote || '',
          r.createdAt,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
      triggerFileDownload(
        `vibely-reports-${stamp}.csv`,
        `\uFEFF${headers.join(',')}\n${rows.join('\n')}`,
        'text/csv;charset=utf-8'
      );
    }
    showToast({
      title: t.adminPanel.queue.exportSuccessToast,
      variant: 'success',
    });
  };

  const openAccountDossier = useCallback(
    async (uid: string) => {
      const clean = uid.trim();
      if (!clean) return;
      setDossierUid(clean);
      setDossierLoading(true);
      setDossierError(null);
      setDossierData(null);
      try {
        const res = await fetchAdminAccountDossier(clean);
        setDossierData(res);
      } catch (err) {
        setDossierError(
          err instanceof Error ? err.message : t.adminPanel.toasts.actionError
        );
      } finally {
        setDossierLoading(false);
      }
    },
    [t.adminPanel.toasts.actionError]
  );

  const handleBulkContentModerate = async (action: 'limit' | 'hide' | 'restore') => {
    if (selectedContentKeys.length === 0) return;
    const items = selectedContentKeys
      .map((key) => {
        const sep = key.indexOf(':');
        if (sep <= 0) return null;
        return {
          targetType: key.slice(0, sep) as 'post' | 'clip' | 'moment' | 'comment',
          targetId: key.slice(sep + 1),
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    if (items.length === 0) return;
    setBulkContentBusy(action);
    try {
      const reason = bulkContentReason.trim() || `admin_bulk_${action}`;
      const res = await bulkModerateAdminContent({ items, action, reason });
      const updatedSet = new Set(res.keys);
      const nextStatus: ModerationStatus =
        action === 'hide' ? 'hidden' : action === 'limit' ? 'limited' : 'active';
      setContentItems((prev) =>
        prev.map((row) =>
          updatedSet.has(`${row.targetType}:${row.id}`)
            ? {
                ...row,
                moderationStatus: nextStatus,
                sensitiveReason: action === 'restore' ? undefined : reason,
              }
            : row
        )
      );
      setSelectedContentKeys([]);
      setBulkContentReason('');
      showToast({
        title: format(
          t.adminPanel.content.bulkUpdatedToast || 'Moderated {{count}} items',
          { count: res.updatedCount }
        ),
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: t.adminPanel.toasts.actionError,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setBulkContentBusy(null);
    }
  };

  const exportAccountsData = (formatType: 'csv' | 'json') => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (formatType === 'json') {
      triggerFileDownload(
        `vibely-accounts-${stamp}.json`,
        JSON.stringify(accounts, null, 2),
        'application/json;charset=utf-8'
      );
    } else {
      const headers = [
        'uid',
        'handle',
        'displayName',
        'safetyStatus',
        'warningCount',
        'followersCount',
        'postsCount',
        'safetyReason',
        'createdAt',
      ];
      const rows = accounts.map((a) =>
        [
          a.uid,
          a.handle,
          a.displayName,
          a.safetyStatus,
          a.warningCount,
          a.followersCount,
          a.postsCount,
          a.safetyReason || '',
          a.createdAt,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
      triggerFileDownload(
        `vibely-accounts-${stamp}.csv`,
        `\uFEFF${headers.join(',')}\n${rows.join('\n')}`,
        'text/csv;charset=utf-8'
      );
    }
    showToast({
      title: t.adminPanel.queue.exportSuccessToast,
      variant: 'success',
    });
  };

  const toggleContentSelect = (key: string) => {
    setSelectedContentKeys((prev) =>
      prev.includes(key)
        ? prev.filter((k) => k !== key)
        : prev.length >= 15
        ? prev
        : [...prev, key]
    );
  };

  const allVisibleContentSelected =
    contentItems.length > 0 &&
    contentItems.slice(0, 15).every((it) => selectedContentKeys.includes(`${it.targetType}:${it.id}`));

  const toggleSelectAllContent = () => {
    if (allVisibleContentSelected) {
      setSelectedContentKeys([]);
    } else {
      setSelectedContentKeys(
        contentItems.slice(0, 15).map((it) => `${it.targetType}:${it.id}`)
      );
    }
  };

  const filteredModerationLogs = useMemo(() => {
    const q = logsSearchQuery.trim().toLowerCase();
    return moderationLogs.filter((row) => {
      if (logsEventFilter !== 'all' && row.action !== logsEventFilter) return false;
      if (!q) return true;
      return [row.id, row.action, row.targetType, row.targetId, row.moderatorId, row.notes || '']
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [logsEventFilter, logsSearchQuery, moderationLogs]);

  const filteredAdminLogs = useMemo(() => {
    const q = logsSearchQuery.trim().toLowerCase();
    return adminLogs.filter((row) => {
      if (logsEventFilter !== 'all' && row.eventType !== logsEventFilter) return false;
      if (!q) return true;
      return [
        row.id,
        row.eventType,
        row.actorId,
        row.targetType,
        row.targetId,
        row.summary,
        row.details || '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [adminLogs, logsEventFilter, logsSearchQuery]);

  const quickPolicyPresets = useMemo(
    () => [
      { key: 'spam', label: t.profile.reportReasons.spam, text: `${t.profile.reportReasons.spam} — unsolicited promotion / repetitive links.` },
      { key: 'harassment', label: t.profile.reportReasons.harassment, text: `${t.profile.reportReasons.harassment} — abusive behavior violating community policy.` },
      { key: 'youth', label: t.profile.reportReasons.youth_safety, text: `${t.profile.reportReasons.youth_safety} — precautionary protection policy action.` },
      { key: 'scam', label: t.profile.reportReasons.scam_phishing, text: `${t.profile.reportReasons.scam_phishing} — deceptive link or phishing attempt.` },
      { key: 'copyright', label: t.profile.reportReasons.copyright, text: `${t.profile.reportReasons.copyright} — unauthorized media reproduction.` },
    ],
    [t.profile.reportReasons]
  );

  const exportLogsData = (formatType: 'csv' | 'json') => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (logsSubTab === 'moderation') {
      if (formatType === 'json') {
        triggerFileDownload(
          `vibely-moderation-logs-${stamp}.json`,
          JSON.stringify(filteredModerationLogs, null, 2),
          'application/json;charset=utf-8'
        );
      } else {
        const headers = ['id', 'action', 'targetType', 'targetId', 'moderatorId', 'notes', 'createdAt'];
        const rows = filteredModerationLogs.map((row) =>
          [row.id, row.action, row.targetType, row.targetId, row.moderatorId, row.notes, row.createdAt]
            .map(escapeCsvCell)
            .join(',')
        );
        triggerFileDownload(
          `vibely-moderation-logs-${stamp}.csv`,
          `\uFEFF${headers.join(',')}\n${rows.join('\n')}`,
          'text/csv;charset=utf-8'
        );
      }
    } else {
      if (formatType === 'json') {
        triggerFileDownload(
          `vibely-admin-audit-${stamp}.json`,
          JSON.stringify(filteredAdminLogs, null, 2),
          'application/json;charset=utf-8'
        );
      } else {
        const headers = ['id', 'eventType', 'actorRole', 'actorId', 'targetType', 'targetId', 'summary', 'createdAt'];
        const rows = filteredAdminLogs.map((row) =>
          [row.id, row.eventType, row.actorRole, row.actorId, row.targetType, row.targetId, row.summary, row.createdAt]
            .map(escapeCsvCell)
            .join(',')
        );
        triggerFileDownload(
          `vibely-admin-audit-${stamp}.csv`,
          `\uFEFF${headers.join(',')}\n${rows.join('\n')}`,
          'text/csv;charset=utf-8'
        );
      }
    }
    showToast({
      title: t.adminPanel.queue.exportSuccessToast,
      variant: 'success',
    });
  };

  const maxDailyCount = useMemo(() => {
    if (!dashboard?.dailySeries.length) return 1;
    return Math.max(
      1,
      ...dashboard.dailySeries.map((d) => Math.max(d.reports, d.actions))
    );
  }, [dashboard]);

  const reasonEntries = useMemo(() => {
    if (!dashboard) return [];
    return Object.entries(dashboard.byReason).sort((a, b) => b[1] - a[1]);
  }, [dashboard]);

  const allVisibleSelected =
    reports.length > 0 && reports.every((r) => selectedReportIds.includes(r.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedReportIds([]);
    } else {
      setSelectedReportIds(reports.slice(0, 25).map((r) => r.id));
    }
  };

  const toggleReportSelect = (reportId: string) => {
    setSelectedReportIds((prev) =>
      prev.includes(reportId)
        ? prev.filter((id) => id !== reportId)
        : prev.length >= 25
        ? prev
        : [...prev, reportId]
    );
  };

  if (sessionState.verifying) {
    return (
      <div className="max-w-3xl mx-auto py-12">
        <Card padding="lg" className="text-center space-y-4">
          <VibeLoader size="lg" />
          <div className="space-y-1">
            <h1 className="font-display text-lg font-bold text-[var(--vs-ink)]">
              {t.adminPanel.verifyingSessionTitle}
            </h1>
            <p className="text-sm text-[var(--vs-ink-secondary)]">
              {t.adminPanel.verifyingSessionDesc}
            </p>
          </div>
        </Card>
      </div>
    );
  }

  if (!sessionState.session || !sessionState.session.canModerate) {
    return (
      <div className="max-w-2xl mx-auto py-10">
        <Card padding="lg" className="border-rose-500/30 space-y-5 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-500/25 flex items-center justify-center text-rose-600 dark:text-rose-300">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-mono-tabular font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20">
              {t.adminPanel.accessDeniedCode}
            </span>
            <h1 className="font-display text-xl font-bold text-[var(--vs-ink)]">
              {t.adminPanel.accessDeniedTitle}
            </h1>
            <p className="text-sm text-[var(--vs-ink-secondary)] max-w-lg mx-auto leading-relaxed">
              {sessionState.deniedReason || t.adminPanel.accessDeniedDesc}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              variant="secondary"
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={() => void verifyBackendAccess()}
            >
              {t.adminPanel.retryVerificationBtn}
            </Button>
            <Button
              variant="primary"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => navigate('home')}
            >
              {t.adminPanel.backToAppBtn}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const session = sessionState.session;
  const openQueueCount = dashboard?.totals.openReports ?? 0;

  const navTabs: Array<{
    id: AdminTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'dashboard', label: t.adminPanel.tabs.dashboard, icon: <BarChart3 className="w-4 h-4" /> },
    {
      id: 'queue',
      label: t.adminPanel.tabs.queue,
      icon: <FileWarning className="w-4 h-4" />,
      badge: openQueueCount > 0 ? openQueueCount : undefined,
    },
    { id: 'content', label: t.adminPanel.tabs.content, icon: <Layers className="w-4 h-4" /> },
    { id: 'accounts', label: t.adminPanel.tabs.accounts, icon: <Users className="w-4 h-4" /> },
    ...(session.isAdmin
      ? [
          {
            id: 'premium' as const,
            label: 'Premium',
            icon: <Crown className="w-4 h-4 text-[#D4AF37]" />,
          },
          {
            id: 'badges' as const,
            label: language === 'pl' ? 'Odznaki' : 'Badges',
            icon: <Award className="w-4 h-4 text-violet-400" />,
          },
          {
            id: 'mail' as const,
            label: language === 'pl' ? 'E-maile' : 'Mail',
            icon: <Mail className="w-4 h-4 text-violet-400" />,
          },
          {
            id: 'roles' as const,
            label: t.adminPanel.tabs.roles,
            icon: <UserCog className="w-4 h-4" />,
          },
        ]
      : []),
    { id: 'logs', label: t.adminPanel.tabs.logs, icon: <History className="w-4 h-4" /> },
    { id: 'security', label: t.adminPanel.tabs.security, icon: <Server className="w-4 h-4" /> },
  ];

  const handleRefreshActive = () => {
    if (activeTab === 'dashboard') void loadDashboard();
    else if (activeTab === 'queue') void loadQueue();
    else if (activeTab === 'content') void loadContent();
    else if (activeTab === 'accounts') void loadAccounts();
    else if (activeTab === 'premium') void loadPremiumOverview();
    else if (activeTab === 'roles') void loadRoles();
    else if (activeTab === 'logs') void loadLogs();
    else void verifyBackendAccess();
  };

  const staffDisplayName =
    session.displayName || currentUserProfile?.displayName || session.email.split('@')[0] || 'Staff';
  const staffHandle = session.handle || currentUserProfile?.handle || '';

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-20">
      {/* Personalized Staff Header */}
      <Card tone="ambient" padding="md" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <Avatar
              name={staffDisplayName}
              src={currentUserProfile?.avatarUrl || session.avatarUrl}
              preset={currentUserProfile?.avatarPreset || session.avatarPreset}
              size="lg"
            />
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] border border-[var(--vs-accent)]/25 whitespace-nowrap">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {session.isBootstrapAdmin
                    ? t.adminPanel.founderBadge || 'Founder & Main Admin'
                    : session.isAdmin
                    ? t.adminPanel.roleAdminBadge
                    : t.adminPanel.roleModeratorBadge}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-medium bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 whitespace-nowrap">
                  <Lock className="w-3 h-3" />
                  {t.adminPanel.backendVerifiedBadge}
                </span>
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--vs-ink)] truncate">
                {format(
                  t.adminPanel.personalGreeting || 'Welcome back, {{name}}',
                  { name: staffDisplayName }
                )}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--vs-ink-secondary)] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {staffHandle && <span className="font-semibold text-[var(--vs-ink)]">@{staffHandle}</span>}
                {staffHandle && <span>·</span>}
                <span className="font-mono-tabular">{session.email}</span>
                <span>·</span>
                <span className="text-[var(--vs-ink-muted)]">
                  {t.adminPanel.pageTitle}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={handleRefreshActive}
            >
              {t.common.refresh}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<Shield className="w-3.5 h-3.5" />}
              onClick={() => navigateToPath('/safety')}
            >
              {t.safety.navLabel}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={() => navigate('home')}
            >
              {t.adminPanel.backToAppBtn}
            </Button>
          </div>
        </div>

        {/* Single-line Scrollable Navigation Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2.5 border-t border-[var(--vs-border)] [scrollbar-width:none]">
          {navTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[var(--vs-accent)] text-white border-[var(--vs-accent)] shadow-sm'
                    : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {typeof tab.badge === 'number' && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-tabular font-bold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Card>

      {/* TAB 1: DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {dashboardLoading && !dashboard ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-24 rounded-2xl" />
              ))}
            </div>
          ) : dashboardError ? (
            <ErrorState
              message={dashboardError}
              onRetry={() => void loadDashboard()}
              isRetrying={dashboardLoading}
            />
          ) : dashboard ? (
            <>
              {/* Live KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                {[
                  {
                    label: t.adminPanel.dashboard.totalReports,
                    value: dashboard.totals.totalReports,
                    accent: 'text-[var(--vs-ink)]',
                    onClick: () => {
                      setStatusFilter('all');
                      selectTab('queue');
                    },
                  },
                  {
                    label: t.adminPanel.dashboard.openReports,
                    value: dashboard.totals.openReports,
                    accent: 'text-rose-600 dark:text-rose-300',
                    onClick: () => {
                      setStatusFilter('open');
                      selectTab('queue');
                    },
                  },
                  {
                    label: t.adminPanel.dashboard.reviewingReports,
                    value: dashboard.totals.reviewingReports,
                    accent: 'text-amber-600 dark:text-amber-300',
                    onClick: () => {
                      setStatusFilter('reviewing');
                      selectTab('queue');
                    },
                  },
                  {
                    label: t.adminPanel.dashboard.resolvedReports,
                    value: dashboard.totals.resolvedReports,
                    accent: 'text-emerald-600 dark:text-emerald-300',
                    onClick: () => {
                      setStatusFilter('resolved');
                      selectTab('queue');
                    },
                  },
                  {
                    label: t.adminPanel.dashboard.modActionsCount,
                    value: dashboard.totals.totalModerationActions,
                    accent: 'text-[var(--vs-accent-ink)]',
                    onClick: () => selectTab('logs'),
                  },
                  {
                    label: t.adminPanel.dashboard.staffCount,
                    value: `${dashboard.totals.adminsCount} / ${dashboard.totals.moderatorsCount}`,
                    accent: 'text-[var(--vs-ink)]',
                    onClick: () => selectTab(session.isAdmin ? 'roles' : 'security'),
                  },
                ].map((kpi) => (
                  <button
                    key={kpi.label}
                    type="button"
                    onClick={kpi.onClick}
                    className="text-left p-3.5 rounded-2xl bg-[var(--vs-surface)] border border-[var(--vs-border)] hover:border-[var(--vs-accent)]/40 transition-colors space-y-1 cursor-pointer"
                  >
                    <p className="text-xs text-[var(--vs-ink-muted)] font-medium truncate">
                      {kpi.label}
                    </p>
                    <p className={`text-2xl font-display font-bold font-mono-tabular ${kpi.accent}`}>
                      {kpi.value}
                    </p>
                  </button>
                ))}
              </div>

              {/* Platform Pulse & Account Safety Health */}
              {dashboard.platformStats && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <Card padding="md" className="lg:col-span-6 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm font-semibold text-[var(--vs-ink)] flex items-center gap-2">
                        <Activity className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                        {t.adminPanel.dashboard.platformPulseTitle || 'Platform Pulse'}
                      </h2>
                      <Button size="sm" variant="ghost" onClick={() => selectTab('content')}>
                        {t.adminPanel.tabs.content}
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {[
                        {
                          label: t.adminPanel.tabs.accounts,
                          val: dashboard.platformStats.totalUsers,
                          onClick: () => selectTab('accounts'),
                        },
                        {
                          label: t.adminPanel.queue.categoryChips.post,
                          val: dashboard.platformStats.totalPosts,
                          onClick: () => {
                            setContentTypeFilter('post');
                            selectTab('content');
                          },
                        },
                        {
                          label: t.adminPanel.queue.categoryChips.clip,
                          val: dashboard.platformStats.totalClips,
                          onClick: () => {
                            setContentTypeFilter('clip');
                            selectTab('content');
                          },
                        },
                        {
                          label: t.adminPanel.queue.categoryChips.moment,
                          val: dashboard.platformStats.totalMoments,
                          onClick: () => {
                            setContentTypeFilter('moment');
                            selectTab('content');
                          },
                        },
                      ].map((metric) => (
                        <button
                          key={metric.label}
                          type="button"
                          onClick={metric.onClick}
                          className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)] border border-[var(--vs-border)] text-left transition-colors cursor-pointer space-y-0.5"
                        >
                          <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                            {metric.label}
                          </p>
                          <p className="text-lg font-display font-bold font-mono-tabular text-[var(--vs-ink)]">
                            {metric.val}
                          </p>
                        </button>
                      ))}
                    </div>
                  </Card>

                  <Card padding="md" className="lg:col-span-6 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm font-semibold text-[var(--vs-ink)] flex items-center gap-2">
                        <Users className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                        {t.adminPanel.dashboard.accountHealthTitle || 'Account Safety Breakdown'}
                      </h2>
                      <span className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)]">
                        {t.adminPanel.dashboard.resolutionRateLabel || 'Resolution'}:{' '}
                        {dashboard.totals.totalReports > 0
                          ? Math.round(
                              ((dashboard.totals.resolvedReports +
                                dashboard.totals.dismissedReports) /
                                dashboard.totals.totalReports) *
                                100
                            )
                          : 100}
                        %
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {(
                        [
                          { status: 'good', cls: 'text-emerald-400' },
                          { status: 'warned', cls: 'text-amber-400' },
                          { status: 'restricted', cls: 'text-orange-400' },
                          { status: 'banned', cls: 'text-rose-400' },
                        ] as const
                      ).map((entry) => (
                        <button
                          key={entry.status}
                          type="button"
                          onClick={() => {
                            setAccountStatusFilter(entry.status);
                            selectTab('accounts');
                          }}
                          className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)] border border-[var(--vs-border)] text-left transition-colors cursor-pointer space-y-0.5"
                        >
                          <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                            {t.safety.accountStatusLabels[entry.status]}
                          </p>
                          <p className={`text-lg font-display font-bold font-mono-tabular ${entry.cls}`}>
                            {dashboard.platformStats?.safetyBreakdown[entry.status] ?? 0}
                          </p>
                        </button>
                      ))}
                    </div>
                  </Card>
                </div>
              )}

              {/* Firebase 5-Services Live Health Strip */}
              <Card padding="md" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-semibold text-[var(--vs-ink)] flex items-center gap-2">
                    <Server className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                    {t.adminPanel.dashboard.firebaseHealthTitle}
                  </h2>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => selectTab('security')}
                  >
                    {t.adminPanel.dashboard.firebaseHealthCta}
                  </Button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  {firebaseReadiness.items.map((item) => (
                    <div
                      key={item.key}
                      className="p-2.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-medium text-[var(--vs-ink)] truncate">
                        {item.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border whitespace-nowrap ${
                          item.configured
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                            : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
                        }`}
                      >
                        {item.configured
                          ? t.adminPanel.security.configuredBadge
                          : t.adminPanel.security.optionalMissingBadge}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Category Breakdown + Reason Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <Card padding="md" className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                      {t.adminPanel.dashboard.byCategoryTitle}
                    </h2>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => selectTab('queue')}
                    >
                      {t.adminPanel.dashboard.openQueueCta}
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        'post',
                        'comment',
                        'user',
                        'clip',
                        'moment',
                        'poll',
                        'message',
                        'security',
                      ] as ReportTargetType[]
                    ).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setCategoryFilter(cat);
                          selectTab('queue');
                        }}
                        className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)] border border-[var(--vs-border)] text-left transition-colors cursor-pointer space-y-1"
                      >
                        <p className="text-xs text-[var(--vs-ink-muted)] truncate">
                          {t.adminPanel.queue.categoryChips[cat]}
                        </p>
                        <p className="text-lg font-display font-bold font-mono-tabular text-[var(--vs-ink)]">
                          {dashboard.byTargetType[cat] ?? 0}
                        </p>
                      </button>
                    ))}
                  </div>
                </Card>

                <Card padding="md" className="lg:col-span-5 space-y-4">
                  <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                    {t.adminPanel.dashboard.byReasonTitle}
                  </h2>
                  {reasonEntries.length === 0 ? (
                    <p className="text-xs text-[var(--vs-ink-muted)]">
                      {t.adminPanel.queue.emptyDesc}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {reasonEntries.slice(0, 6).map(([reasonKey, count]) => {
                        const total = Math.max(1, dashboard.totals.totalReports);
                        const pct = Math.round((count / total) * 100);
                        const label =
                          t.profile.reportReasons[reasonKey as ReportReason] || reasonKey;
                        return (
                          <div key={reasonKey} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-[var(--vs-ink)] truncate">
                                {label}
                              </span>
                              <span className="font-mono-tabular text-[var(--vs-ink-muted)]">
                                {count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-[var(--vs-surface-subtle)] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[var(--vs-accent)]"
                                style={{ width: `${Math.max(4, pct)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              </div>

              {/* 7-Day Real Activity Chart */}
              <Card padding="md" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-base font-semibold text-[var(--vs-ink)] flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                    {t.adminPanel.dashboard.activity7DaysTitle}
                  </h2>
                  <div className="flex items-center gap-4 text-xs text-[var(--vs-ink-secondary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[var(--vs-accent)]" />
                      {t.adminPanel.dashboard.activityReportsLegend}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#6EE7B7]" />
                      {t.adminPanel.dashboard.activityActionsLegend}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-2 items-end h-36 pt-3">
                  {dashboard.dailySeries.map((day) => {
                    const repH = Math.round((day.reports / maxDailyCount) * 100);
                    const actH = Math.round((day.actions / maxDailyCount) * 100);
                    return (
                      <div
                        key={day.date}
                        className="flex flex-col items-center gap-1.5 h-full justify-end"
                      >
                        <div className="flex items-end gap-1 h-24 w-full justify-center">
                          <div
                            title={`${t.adminPanel.dashboard.activityReportsLegend}: ${day.reports}`}
                            className="w-3 sm:w-4 rounded-t bg-[var(--vs-accent)] transition-all"
                            style={{ height: `${Math.max(day.reports > 0 ? 12 : 4, repH)}%` }}
                          />
                          <div
                            title={`${t.adminPanel.dashboard.activityActionsLegend}: ${day.actions}`}
                            className="w-3 sm:w-4 rounded-t bg-[#6EE7B7] transition-all"
                            style={{ height: `${Math.max(day.actions > 0 ? 12 : 4, actH)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono-tabular text-[var(--vs-ink-muted)]">
                          {day.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Card>

              {/* Recent Reports & Recent Decisions */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Card padding="md" className="space-y-3">
                  <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                    {t.adminPanel.dashboard.recentReportsTitle}
                  </h2>
                  {dashboard.recentReports.length === 0 ? (
                    <p className="text-xs text-[var(--vs-ink-muted)]">
                      {t.adminPanel.queue.emptyDesc}
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--vs-border)] border border-[var(--vs-border)] rounded-xl overflow-hidden">
                      {dashboard.recentReports.slice(0, 6).map((rep) => (
                        <button
                          key={rep.id}
                          type="button"
                          onClick={() => {
                            setCategoryFilter(rep.targetType);
                            setQueueSearchInput(rep.id);
                            selectTab('queue');
                          }}
                          className="w-full p-3 text-left bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
                              {t.profile.reportReasons[rep.reason] || rep.reason} ·{' '}
                              {t.safety.reportsTargetLabels[rep.targetType]}
                            </p>
                            <p className="text-[11px] text-[var(--vs-ink-muted)] font-mono-tabular truncate">
                              {rep.targetId} · {formatDateTime(rep.createdAt)}
                            </p>
                          </div>
                          <StatusBadge
                            status={rep.status}
                            label={t.settings.reportStatusLabels[rep.status]}
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </Card>

                <Card padding="md" className="space-y-3">
                  <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                    {t.adminPanel.dashboard.recentActionsTitle}
                  </h2>
                  {dashboard.recentActions.length === 0 ? (
                    <p className="text-xs text-[var(--vs-ink-muted)]">
                      {t.adminPanel.logs.emptyModHistory}
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--vs-border)] border border-[var(--vs-border)] rounded-xl overflow-hidden">
                      {dashboard.recentActions.slice(0, 6).map((act) => (
                        <div
                          key={act.id}
                          className="p-3 bg-[var(--vs-surface-subtle)] space-y-1 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--vs-ink)]">
                              {t.safety.moderationActions[act.action] || act.action} ·{' '}
                              {t.safety.reportsTargetLabels[act.targetType]}
                            </span>
                            <span className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)]">
                              {formatDateTime(act.createdAt)}
                            </span>
                          </div>
                          {act.notes && (
                            <p className="text-[11px] text-[var(--vs-ink-secondary)] line-clamp-2">
                              {act.notes}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* TAB 2: MODERATION QUEUE */}
      {activeTab === 'queue' && (
        <Card padding="lg" className="space-y-4">
          {/* Category Filter Chips */}
          <div className="flex flex-wrap gap-1.5">
            {TARGET_CATEGORIES.map((cat) => {
              const active = categoryFilter === cat;
              const count =
                cat === 'all'
                  ? dashboard?.totals.totalReports
                  : dashboard?.byTargetType[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                    active
                      ? 'bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] border-[var(--vs-accent)]/35 font-semibold'
                      : 'bg-[var(--vs-surface-subtle)] text-[var(--vs-ink-secondary)] border-[var(--vs-border)] hover:text-[var(--vs-ink)]'
                  }`}
                >
                  <span>{t.adminPanel.queue.categoryChips[cat]}</span>
                  {typeof count === 'number' && (
                    <span className="font-mono-tabular text-[11px] opacity-80">
                      ({count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Search & Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <Input
              id="admin-queue-search"
              label=""
              aria-label={t.adminPanel.queue.searchPlaceholder}
              placeholder={t.adminPanel.queue.searchPlaceholder}
              leftIcon={<Search className="w-4 h-4" />}
              value={queueSearchInput}
              onChange={(e) => setQueueSearchInput(e.target.value)}
            />
            <Select
              id="admin-queue-status"
              label=""
              ariaLabel={t.adminPanel.queue.statusFilterLabel}
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | UserReportRecord['status'])
              }
              options={[
                { value: 'all', label: t.safety.moderationFilterAllStatuses },
                { value: 'open', label: t.settings.reportStatusLabels.open },
                { value: 'reviewing', label: t.settings.reportStatusLabels.reviewing },
                { value: 'resolved', label: t.settings.reportStatusLabels.resolved },
                { value: 'dismissed', label: t.settings.reportStatusLabels.dismissed },
              ]}
            />
            <Select
              id="admin-queue-reason"
              label=""
              ariaLabel={t.adminPanel.queue.reasonFilterLabel}
              value={reasonFilter}
              onChange={(e) => setReasonFilter(e.target.value as 'all' | ReportReason)}
              options={[
                { value: 'all', label: t.adminPanel.queue.allReasonsLabel },
                ...REPORT_REASONS.map((r) => ({
                  value: r,
                  label: t.profile.reportReasons[r],
                })),
              ]}
            />
            <Select
              id="admin-queue-sort"
              label=""
              ariaLabel={t.adminPanel.queue.sortLabel}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              options={[
                { value: 'open_first', label: t.adminPanel.queue.sortOpenFirst },
                { value: 'newest', label: t.adminPanel.queue.sortNewest },
                { value: 'oldest', label: t.adminPanel.queue.sortOldest },
              ]}
            />
          </div>

          {/* Bulk Action Bar + Export Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-2 border-b border-[var(--vs-border)] text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {reports.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAllVisible}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] cursor-pointer whitespace-nowrap"
                >
                  {allVisibleSelected ? (
                    <CheckSquare className="w-3.5 h-3.5 text-[var(--vs-accent-ink)]" />
                  ) : (
                    <Square className="w-3.5 h-3.5" />
                  )}
                  <span>{t.adminPanel.queue.selectAllVisible}</span>
                </button>
              )}
              <span className="font-mono-tabular text-[var(--vs-ink-muted)]">
                {format(t.adminPanel.queue.resultsCount, { count: reports.length })}
              </span>
              {selectedReportIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pl-2 border-l border-[var(--vs-border)]">
                  <span className="font-semibold text-[var(--vs-accent-ink)] whitespace-nowrap">
                    {format(t.adminPanel.queue.selectedCount, {
                      count: selectedReportIds.length,
                    })}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={bulkBusyAction === 'reviewing'}
                    onClick={() => void handleBulkStatus('reviewing')}
                  >
                    {t.adminPanel.queue.bulkReviewingBtn}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={bulkBusyAction === 'resolved'}
                    onClick={() => void handleBulkStatus('resolved')}
                  >
                    {t.adminPanel.queue.bulkResolveBtn}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    isLoading={bulkBusyAction === 'dismissed'}
                    onClick={() => void handleBulkStatus('dismissed')}
                  >
                    {t.adminPanel.queue.bulkDismissBtn}
                  </Button>
                </div>
              )}
            </div>

            {reports.length > 0 && (
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => exportQueueData('csv')}
                >
                  {t.adminPanel.queue.exportCsvBtn}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => exportQueueData('json')}
                >
                  {t.adminPanel.queue.exportJsonBtn}
                </Button>
              </div>
            )}
          </div>

          {queueLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
          ) : queueError ? (
            <ErrorState
              message={queueError}
              onRetry={() => void loadQueue()}
              isRetrying={queueLoading}
            />
          ) : reports.length === 0 ? (
            <EmptyState
              icon={<ShieldCheck className="w-5 h-5" />}
              title={t.adminPanel.queue.emptyTitle}
              description={t.adminPanel.queue.emptyDesc}
            />
          ) : (
            <div className="space-y-3.5">
              {reports.map((report) => {
                const isInspected = inspectedReportId === report.id;
                const isSelected = selectedReportIds.includes(report.id);
                const previewState = previewByReportId[report.id];
                const noteValue =
                  notesByReportId[report.id] ?? report.resolutionNote ?? '';
                const draftStatus = statusDraftByReportId[report.id] ?? report.status;
                const isContentTarget =
                  report.targetType === 'post' ||
                  report.targetType === 'clip' ||
                  report.targetType === 'moment' ||
                  report.targetType === 'poll' ||
                  report.targetType === 'comment';
                const canDeleteTarget =
                  isContentTarget ||
                  (report.targetType === 'message' && session.isAdmin);
                const canDeleteTargetShow =
                  isContentTarget || report.targetType === 'message';

                return (
                  <div
                    key={report.id}
                    className={`p-4 rounded-2xl border space-y-3 transition-colors ${
                      isSelected
                        ? 'bg-[var(--vs-accent-soft)]/30 border-[var(--vs-accent)]/40'
                        : 'bg-[var(--vs-surface-subtle)] border-[var(--vs-border)]'
                    }`}
                  >
                    {/* Header Row */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleReportSelect(report.id)}
                          aria-label={report.id}
                          className="mt-0.5 text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] cursor-pointer shrink-0"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <StatusBadge
                              status={report.status}
                              label={t.settings.reportStatusLabels[report.status]}
                            />
                            <span className="font-semibold text-[var(--vs-ink)]">
                              {t.profile.reportReasons[report.reason] || report.reason}
                            </span>
                            <span className="text-[var(--vs-ink-secondary)]">
                              · {t.safety.reportsTargetLabels[report.targetType]}
                            </span>
                            {report.screeningFlag && (
                              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                                {report.screeningFlag}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)] truncate">
                            {formatDateTime(report.createdAt)} · #{report.targetId}
                          </p>
                        </div>
                      </div>

                      {report.targetType !== 'security' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={
                            isInspected ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )
                          }
                          onClick={() => void handleInspectTarget(report)}
                        >
                          {isInspected
                            ? t.adminPanel.queue.hidePreviewBtn
                            : report.targetType === 'message'
                            ? t.adminPanel.queue.revealMessageBtn
                            : t.adminPanel.queue.inspectTargetBtn}
                        </Button>
                      )}
                    </div>

                    {report.targetType === 'message' && (
                      <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-start gap-2 text-xs text-sky-800 dark:text-sky-200">
                        <MessageSquare className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{t.adminPanel.queue.privacyMessageBanner}</span>
                      </div>
                    )}

                    {(report.targetLabel || report.targetSnippet || report.details) && (
                      <div className="p-3 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)] space-y-1 text-xs">
                        {report.targetLabel && (
                          <p className="font-semibold text-[var(--vs-ink)]">
                            {report.targetLabel}
                          </p>
                        )}
                        {report.targetSnippet && (
                          <p className="text-[var(--vs-ink-secondary)] line-clamp-3">
                            {report.targetSnippet}
                          </p>
                        )}
                        {report.details && (
                          <p className="text-[var(--vs-ink-muted)]">{report.details}</p>
                        )}
                      </div>
                    )}

                    {isInspected && (
                      <div className="p-3 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-accent)]/25 text-xs flex flex-col sm:flex-row gap-3">
                        {previewState?.loading ? (
                          <p className="text-[var(--vs-ink-muted)]">
                            {t.safety.moderationInspectLoading}
                          </p>
                        ) : previewState?.error ? (
                          <p className="text-rose-600 dark:text-rose-400">
                            {previewState.error}
                          </p>
                        ) : !previewState?.data?.exists ? (
                          <p className="text-[var(--vs-ink-muted)]">
                            {t.safety.moderationInspectUnavailable}
                          </p>
                        ) : (
                          <>
                            {previewState.data.mediaUrl && (
                              <img
                                src={previewState.data.mediaUrl}
                                alt=""
                                className="w-20 h-20 rounded-xl object-cover border border-[var(--vs-border)] shrink-0"
                              />
                            )}
                            <div className="space-y-1 min-w-0">
                              <p className="font-semibold text-[var(--vs-ink)]">
                                {previewState.data.title ||
                                  previewState.data.authorName ||
                                  previewState.data.targetId}{' '}
                                {previewState.data.authorHandle
                                  ? `(@${previewState.data.authorHandle})`
                                  : ''}
                              </p>
                              {previewState.data.body && (
                                <p className="text-[var(--vs-ink-secondary)] whitespace-pre-wrap">
                                  {previewState.data.body}
                                </p>
                              )}
                              <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)]">
                                Status:{' '}
                                {previewState.data.moderationStatus ||
                                  previewState.data.safetyStatus ||
                                  'active'}
                                {previewState.data.visibility
                                  ? ` · ${previewState.data.visibility}`
                                  : ''}
                              </p>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* Quick Policy Presets + Author Dossier Shortcut */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {quickPolicyPresets.map((preset) => (
                          <button
                            key={preset.key}
                            type="button"
                            onClick={() =>
                              setNotesByReportId((prev) => ({
                                ...prev,
                                [report.id]: preset.text,
                              }))
                            }
                            className="px-2 py-0.5 rounded-lg text-[11px] font-medium bg-[var(--vs-surface)] border border-[var(--vs-border)] text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] hover:border-[var(--vs-accent)]/40 transition-colors cursor-pointer"
                          >
                            + {preset.label}
                          </button>
                        ))}
                      </div>
                      {(report.targetAuthorId || report.targetType === 'user') && (
                        <Button
                          size="sm"
                          variant="ghost"
                          leftIcon={<FileText className="w-3.5 h-3.5" />}
                          onClick={() =>
                            void openAccountDossier(
                              report.targetType === 'user'
                                ? report.targetId
                                : report.targetAuthorId!
                            )
                          }
                        >
                          {t.adminPanel.accounts.dossierBtn || 'Dossier'}
                        </Button>
                      )}
                    </div>

                    {/* Streamlined 1-line Policy Note + Status Controls */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-end">
                      <div className="lg:col-span-7">
                        <Input
                          id={`admin-note-${report.id}`}
                          label=""
                          aria-label={t.adminPanel.queue.policyNoteLabel}
                          placeholder={t.adminPanel.queue.policyNotePlaceholder}
                          value={noteValue}
                          onChange={(e) =>
                            setNotesByReportId((prev) => ({
                              ...prev,
                              [report.id]: e.target.value,
                            }))
                          }
                          maxLength={400}
                        />
                      </div>
                      <div className="lg:col-span-3">
                        <Select
                          id={`admin-status-${report.id}`}
                          label=""
                          ariaLabel={t.adminPanel.queue.statusSelectLabel}
                          value={draftStatus}
                          onChange={(e) =>
                            setStatusDraftByReportId((prev) => ({
                              ...prev,
                              [report.id]: e.target.value as UserReportRecord['status'],
                            }))
                          }
                          options={[
                            { value: 'open', label: t.settings.reportStatusLabels.open },
                            { value: 'reviewing', label: t.settings.reportStatusLabels.reviewing },
                            { value: 'resolved', label: t.settings.reportStatusLabels.resolved },
                            { value: 'dismissed', label: t.settings.reportStatusLabels.dismissed },
                          ]}
                        />
                      </div>
                      <div className="lg:col-span-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="w-full"
                          isLoading={busyReportKey === `${report.id}:status`}
                          onClick={() => void handleStatusSave(report)}
                        >
                          {t.adminPanel.queue.updateStatusBtn}
                        </Button>
                      </div>
                    </div>

                    {/* Action Strip */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--vs-border)]">
                      {isContentTarget && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            isLoading={busyReportKey === `${report.id}:limit`}
                            onClick={() => void handleModerationDecision(report, 'limit')}
                          >
                            {t.safety.moderationActions.limit}
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            isLoading={busyReportKey === `${report.id}:hide`}
                            onClick={() => void handleModerationDecision(report, 'hide')}
                          >
                            {t.safety.moderationActions.hide}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            isLoading={busyReportKey === `${report.id}:restore`}
                            onClick={() => void handleModerationDecision(report, 'restore')}
                          >
                            {t.safety.moderationActions.restore}
                          </Button>
                        </>
                      )}

                      {report.targetType !== 'security' && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            isLoading={busyReportKey === `${report.id}:warn`}
                            onClick={() => void handleModerationDecision(report, 'warn')}
                          >
                            {t.safety.moderationActions.warn}
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            isLoading={busyReportKey === `${report.id}:restrict`}
                            onClick={() => void handleModerationDecision(report, 'restrict')}
                          >
                            {t.safety.moderationActions.restrict}
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={!session.isAdmin}
                            title={!session.isAdmin ? t.adminPanel.queue.adminOnlyHint : undefined}
                            isLoading={busyReportKey === `${report.id}:ban`}
                            onClick={() => void handleModerationDecision(report, 'ban')}
                          >
                            {t.safety.moderationActions.ban}
                          </Button>
                        </>
                      )}

                      {canDeleteTargetShow &&
                        (confirmDeleteReportId === report.id ? (
                          <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-500/10 border border-rose-500/30">
                            <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                              {t.adminPanel.queue.deleteContentConfirm}
                            </span>
                            <Button
                              size="sm"
                              variant="danger"
                              isLoading={busyReportKey === `${report.id}:delete_content`}
                              onClick={() => void handleConfirmDeleteContent(report)}
                            >
                              {t.adminPanel.queue.confirmActionBtn}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmDeleteReportId(null)}
                            >
                              {t.adminPanel.queue.cancelActionBtn}
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="danger"
                            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                            disabled={!canDeleteTarget}
                            title={!canDeleteTarget ? t.adminPanel.queue.adminOnlyHint : undefined}
                            onClick={() => setConfirmDeleteReportId(report.id)}
                          >
                            {t.adminPanel.queue.deleteContentBtn}
                          </Button>
                        ))}

                      <Button
                        size="sm"
                        variant="ghost"
                        isLoading={busyReportKey === `${report.id}:dismiss`}
                        onClick={() => void handleModerationDecision(report, 'dismiss')}
                      >
                        {t.safety.moderationActions.dismiss}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: DIRECT CONTENT EXPLORER & MODERATION */}
      {activeTab === 'content' && (
        <Card padding="lg" className="space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[var(--vs-ink)]">
              {t.adminPanel.content.title}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--vs-ink-secondary)]">
              {t.adminPanel.content.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-6">
              <Input
                id="admin-content-search"
                label=""
                aria-label={t.adminPanel.content.searchPlaceholder}
                placeholder={t.adminPanel.content.searchPlaceholder}
                leftIcon={<Search className="w-4 h-4" />}
                value={contentSearchInput}
                onChange={(e) => setContentSearchInput(e.target.value)}
              />
            </div>
            <div className="sm:col-span-3">
              <Select
                id="admin-content-type"
                label=""
                ariaLabel={t.adminPanel.content.typeAll}
                value={contentTypeFilter}
                onChange={(e) => setContentTypeFilter(e.target.value as ContentTypeFilter)}
                options={[
                  { value: 'all', label: t.adminPanel.content.typeAll },
                  { value: 'post', label: t.adminPanel.queue.categoryChips.post },
                  { value: 'clip', label: t.adminPanel.queue.categoryChips.clip },
                  { value: 'moment', label: t.adminPanel.queue.categoryChips.moment },
                  { value: 'comment', label: t.adminPanel.queue.categoryChips.comment },
                ]}
              />
            </div>
            <div className="sm:col-span-3">
              <Select
                id="admin-content-status"
                label=""
                ariaLabel={t.adminPanel.content.statusAll}
                value={contentStatusFilter}
                onChange={(e) => setContentStatusFilter(e.target.value as ContentStatusFilter)}
                options={[
                  { value: 'all', label: t.adminPanel.content.statusAll },
                  { value: 'active', label: t.adminPanel.content.statusActive },
                  { value: 'limited', label: t.adminPanel.content.statusLimited },
                  { value: 'hidden', label: t.adminPanel.content.statusHidden },
                ]}
              />
            </div>
          </div>

          {/* Bulk Content Moderation Strip */}
          {contentItems.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 pb-2.5 border-b border-[var(--vs-border)] text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSelectAllContent}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-[var(--vs-ink-secondary)] hover:text-[var(--vs-ink)] cursor-pointer whitespace-nowrap"
                >
                  {allVisibleContentSelected ? (
                    <CheckSquare className="w-3.5 h-3.5 text-[var(--vs-accent-ink)]" />
                  ) : (
                    <Square className="w-3.5 h-3.5" />
                  )}
                  <span>{t.adminPanel.queue.selectAllVisible}</span>
                </button>
                <span className="font-mono-tabular text-[var(--vs-ink-muted)]">
                  {contentItems.length}
                </span>
              </div>

              {selectedContentKeys.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
                  <span className="font-semibold text-[var(--vs-accent-ink)] whitespace-nowrap">
                    {format(t.adminPanel.queue.selectedCount, {
                      count: selectedContentKeys.length,
                    })}
                  </span>
                  <div className="w-48">
                    <Input
                      id="admin-bulk-content-reason"
                      label=""
                      aria-label={t.adminPanel.content.reasonPlaceholder}
                      placeholder={t.adminPanel.content.reasonPlaceholder}
                      value={bulkContentReason}
                      onChange={(e) => setBulkContentReason(e.target.value)}
                      maxLength={200}
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={bulkContentBusy === 'limit'}
                    onClick={() => void handleBulkContentModerate('limit')}
                  >
                    {t.safety.moderationActions.limit}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    isLoading={bulkContentBusy === 'hide'}
                    onClick={() => void handleBulkContentModerate('hide')}
                  >
                    {t.safety.moderationActions.hide}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    isLoading={bulkContentBusy === 'restore'}
                    onClick={() => void handleBulkContentModerate('restore')}
                  >
                    {t.safety.moderationActions.restore}
                  </Button>
                </div>
              )}
            </div>
          )}

          {contentLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-28 w-full rounded-xl" />
              <Skeleton className="h-28 w-full rounded-xl" />
            </div>
          ) : contentError ? (
            <ErrorState
              message={contentError}
              onRetry={() => void loadContent()}
              isRetrying={contentLoading}
            />
          ) : contentItems.length === 0 ? (
            <EmptyState
              icon={<Film className="w-5 h-5" />}
              title={t.adminPanel.content.emptyTitle}
              description={t.adminPanel.content.emptyDesc}
            />
          ) : (
            <div className="space-y-3">
              {contentItems.map((item) => {
                const key = `${item.targetType}:${item.id}`;
                const isSelected = selectedContentKeys.includes(key);
                const noteVal = contentNoteByKey[key] ?? '';
                const modBadgeLabel =
                  item.moderationStatus === 'hidden'
                    ? t.adminPanel.content.statusHidden
                    : item.moderationStatus === 'limited'
                    ? t.adminPanel.content.statusLimited
                    : t.adminPanel.content.statusActive;

                return (
                  <div
                    key={key}
                    className={`p-4 rounded-2xl border space-y-3 transition-colors ${
                      isSelected
                        ? 'bg-[var(--vs-accent-soft)]/25 border-[var(--vs-accent)]/40'
                        : 'bg-[var(--vs-surface-subtle)] border-[var(--vs-border)]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => toggleContentSelect(key)}
                          aria-label={key}
                          className="mt-1 text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] cursor-pointer shrink-0"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                        {item.mediaUrl && (
                          <img
                            src={item.mediaUrl}
                            alt=""
                            className="w-16 h-16 rounded-xl object-cover border border-[var(--vs-border)] shrink-0"
                          />
                        )}
                        <div className="min-w-0 space-y-1 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="px-2 py-0.5 rounded-md bg-[var(--vs-surface)] border border-[var(--vs-border)] font-semibold text-[var(--vs-ink)] whitespace-nowrap">
                              {t.safety.reportsTargetLabels[item.targetType]}
                            </span>
                            <ContentModerationBadge
                              status={item.moderationStatus}
                              label={modBadgeLabel}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (item.authorId) void openAccountDossier(item.authorId);
                              }}
                              className="font-medium text-[var(--vs-ink)] hover:text-[var(--vs-accent-ink)] truncate cursor-pointer"
                            >
                              {item.authorName} (@{item.authorHandle || item.authorId.slice(0, 8)})
                            </button>
                            <span className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)]">
                              {formatDateTime(item.createdAt)}
                            </span>
                          </div>
                          {item.title && (
                            <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
                              {item.title}
                            </p>
                          )}
                          <p className="text-xs text-[var(--vs-ink-secondary)] line-clamp-2">
                            {item.body || '—'}
                          </p>
                          {item.sensitiveReason && (
                            <p className="text-[11px] text-amber-700 dark:text-amber-300">
                              {item.sensitiveReason}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center pt-1 border-t border-[var(--vs-border)]">
                      <div className="lg:col-span-5">
                        <Input
                          id={`content-note-${key}`}
                          label=""
                          aria-label={t.adminPanel.content.reasonPlaceholder}
                          placeholder={t.adminPanel.content.reasonPlaceholder}
                          value={noteVal}
                          onChange={(e) =>
                            setContentNoteByKey((prev) => ({
                              ...prev,
                              [key]: e.target.value,
                            }))
                          }
                          maxLength={300}
                        />
                      </div>
                      <div className="lg:col-span-7 flex flex-wrap items-center gap-1.5">
                        {item.moderationStatus !== 'limited' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            isLoading={busyContentKey === `${key}:limit`}
                            onClick={() => void handleContentModerate(item, 'limit')}
                          >
                            {t.safety.moderationActions.limit}
                          </Button>
                        )}
                        {item.moderationStatus !== 'hidden' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            isLoading={busyContentKey === `${key}:hide`}
                            onClick={() => void handleContentModerate(item, 'hide')}
                          >
                            {t.safety.moderationActions.hide}
                          </Button>
                        )}
                        {item.moderationStatus !== 'active' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            isLoading={busyContentKey === `${key}:restore`}
                            onClick={() => void handleContentModerate(item, 'restore')}
                          >
                            {t.safety.moderationActions.restore}
                          </Button>
                        )}
                        {confirmDeleteContentKey === key ? (
                          <div className="flex flex-wrap items-center gap-1.5 px-2 py-1 rounded-xl bg-rose-500/10 border border-rose-500/30">
                            <Button
                              size="sm"
                              variant="danger"
                              isLoading={busyContentKey === `${key}:delete`}
                              onClick={() => void handleContentDelete(item)}
                            >
                              {t.adminPanel.queue.confirmActionBtn}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmDeleteContentKey(null)}
                            >
                              {t.adminPanel.queue.cancelActionBtn}
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="danger"
                            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                            onClick={() => setConfirmDeleteContentKey(key)}
                          >
                            {t.adminPanel.content.deleteBtn}
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* TAB 4: ACCOUNT GOVERNANCE */}
      {activeTab === 'accounts' && (
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[var(--vs-ink)]">
                {t.adminPanel.accounts.title}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--vs-ink-secondary)]">
                {t.adminPanel.accounts.subtitle}
              </p>
            </div>
            {accounts.length > 0 && (
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => exportAccountsData('csv')}
                >
                  {t.adminPanel.queue.exportCsvBtn}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => exportAccountsData('json')}
                >
                  {t.adminPanel.queue.exportJsonBtn}
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-8">
              <Input
                id="admin-accounts-search"
                label=""
                aria-label={t.adminPanel.accounts.searchPlaceholder}
                placeholder={t.adminPanel.accounts.searchPlaceholder}
                leftIcon={<Search className="w-4 h-4" />}
                value={accountSearchInput}
                onChange={(e) => setAccountSearchInput(e.target.value)}
              />
            </div>
            <div className="sm:col-span-4">
              <Select
                id="admin-accounts-status"
                label=""
                ariaLabel={t.adminPanel.accounts.statusAll}
                value={accountStatusFilter}
                onChange={(e) =>
                  setAccountStatusFilter(e.target.value as 'all' | UserSafetyStatus)
                }
                options={[
                  { value: 'all', label: t.adminPanel.accounts.statusAll },
                  { value: 'good', label: t.safety.accountStatusLabels.good },
                  { value: 'warned', label: t.safety.accountStatusLabels.warned },
                  { value: 'restricted', label: t.safety.accountStatusLabels.restricted },
                  { value: 'banned', label: t.safety.accountStatusLabels.banned },
                ]}
              />
            </div>
          </div>

          {accountsLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-28 w-full rounded-xl" />
              <Skeleton className="h-28 w-full rounded-xl" />
            </div>
          ) : accountsError ? (
            <ErrorState
              message={accountsError}
              onRetry={() => void loadAccounts()}
              isRetrying={accountsLoading}
            />
          ) : accounts.length === 0 ? (
            <EmptyState
              icon={<Users className="w-5 h-5" />}
              title={t.adminPanel.accounts.emptyTitle}
              description={t.adminPanel.accounts.emptyDesc}
            />
          ) : (
            <div className="space-y-3">
              {accounts.map((acc) => {
                const isSelf = acc.uid === session.uid;
                const reasonVal = accountReasonByUid[acc.uid] ?? '';
                return (
                  <div
                    key={acc.uid}
                    className="p-4 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          name={acc.displayName}
                          src={acc.avatarUrl}
                          preset={acc.avatarPreset}
                          size="md"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-[var(--vs-ink)] truncate">
                              {acc.displayName}
                            </p>
                            <span className="text-xs text-[var(--vs-ink-muted)]">
                              @{acc.handle}
                            </span>
                            <AccountSafetyBadge
                              status={acc.safetyStatus}
                              label={t.safety.accountStatusLabels[acc.safetyStatus]}
                            />
                            <span className="text-[11px] font-mono-tabular px-2 py-0.5 rounded bg-[var(--vs-surface)] border border-[var(--vs-border)] text-[var(--vs-ink-secondary)]">
                              {format(t.adminPanel.accounts.warningsBadge, {
                                count: acc.warningCount,
                              })}
                            </span>
                          </div>
                          <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)] truncate">
                            Followers: {acc.followersCount} · Posts: {acc.postsCount} · UID: {acc.uid}
                          </p>
                          {acc.safetyReason && (
                            <p className="text-xs text-amber-700 dark:text-amber-300">
                              {acc.safetyReason}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={<FileText className="w-3.5 h-3.5" />}
                          onClick={() => void openAccountDossier(acc.uid)}
                        >
                          {t.adminPanel.accounts.dossierBtn || 'Dossier'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                          onClick={() => navigateToPath(`/u/${encodeURIComponent(acc.handle)}`)}
                        >
                          {t.adminPanel.accounts.viewProfileBtn}
                        </Button>
                      </div>
                    </div>

                    {!isSelf && (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-end">
                        <div className="lg:col-span-5">
                          <Input
                            id={`acc-reason-${acc.uid}`}
                            label=""
                            aria-label={t.adminPanel.accounts.reasonPlaceholder}
                            placeholder={t.adminPanel.accounts.reasonPlaceholder}
                            value={reasonVal}
                            onChange={(e) =>
                              setAccountReasonByUid((prev) => ({
                                ...prev,
                                [acc.uid]: e.target.value,
                              }))
                            }
                            maxLength={300}
                          />
                        </div>
                        <div className="lg:col-span-7 flex flex-wrap gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            leftIcon={<AlertTriangle className="w-3.5 h-3.5" />}
                            isLoading={busyAccountKey === `${acc.uid}:warn`}
                            onClick={() => void handleAccountAction(acc, 'warn')}
                          >
                            {t.adminPanel.accounts.warnBtn}
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            leftIcon={<UserX className="w-3.5 h-3.5" />}
                            isLoading={busyAccountKey === `${acc.uid}:restrict`}
                            onClick={() => void handleAccountAction(acc, 'restrict')}
                          >
                            {t.adminPanel.accounts.restrictBtn}
                          </Button>
                          {acc.safetyStatus !== 'banned' ? (
                            <Button
                              size="sm"
                              variant="danger"
                              leftIcon={<Ban className="w-3.5 h-3.5" />}
                              disabled={!session.isAdmin}
                              isLoading={busyAccountKey === `${acc.uid}:ban`}
                              onClick={() => void handleAccountAction(acc, 'ban')}
                            >
                              {t.adminPanel.accounts.banBtn}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={!session.isAdmin}
                              isLoading={busyAccountKey === `${acc.uid}:unban`}
                              onClick={() => void handleAccountAction(acc, 'unban')}
                            >
                              {t.adminPanel.accounts.unbanBtn}
                            </Button>
                          )}
                          {acc.safetyStatus !== 'good' && acc.safetyStatus !== 'banned' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                              isLoading={busyAccountKey === `${acc.uid}:restore`}
                              onClick={() => void handleAccountAction(acc, 'restore')}
                            >
                              {t.adminPanel.accounts.restoreBtn}
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* TAB 5: ROLES (ADMIN ONLY) */}
      {activeTab === 'roles' && (
        <Card padding="lg" className="space-y-6">
          {!session.isAdmin ? (
            <ErrorState
              title={t.adminPanel.accessDeniedTitle}
              message={t.safety.rolesAdminNotice}
            />
          ) : (
            <>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[var(--vs-ink)]">
                  {t.adminPanel.roles.title}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--vs-ink-secondary)]">
                  {t.adminPanel.roles.subtitle}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end p-4 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)]">
                <div className="flex-1">
                  <Input
                    id="admin-role-identifier"
                    label={t.safety.rolesHandleLabel}
                    placeholder={t.safety.rolesHandlePlaceholder}
                    value={roleIdentifierInput}
                    onChange={(e) => setRoleIdentifierInput(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<UserCheck className="w-3.5 h-3.5" />}
                    isLoading={roleGrantBusy === 'moderator'}
                    disabled={!roleIdentifierInput.trim()}
                    onClick={() => void handleGrantRole('moderator')}
                  >
                    {t.adminPanel.roles.grantModBtn}
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
                    isLoading={roleGrantBusy === 'admin'}
                    disabled={!roleIdentifierInput.trim()}
                    onClick={() => void handleGrantRole('admin')}
                  >
                    {t.adminPanel.roles.grantAdminBtn}
                  </Button>
                </div>
              </div>

              {rolesLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-24 w-full rounded-xl" />
                  <Skeleton className="h-24 w-full rounded-xl" />
                </div>
              ) : rolesError ? (
                <ErrorState message={rolesError} onRetry={() => void loadRoles()} />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="space-y-3">
                    <div className="space-y-0.5">
                      <h3 className="text-sm font-semibold text-[var(--vs-ink)]">
                        {t.adminPanel.roles.adminsSectionTitle}
                      </h3>
                      <p className="text-xs text-[var(--vs-ink-muted)]">
                        {t.adminPanel.roles.adminsSectionDesc}
                      </p>
                    </div>
                    {adminsList.length === 0 ? (
                      <p className="text-xs text-[var(--vs-ink-muted)] p-4 rounded-xl border border-[var(--vs-border)]">
                        {t.adminPanel.roles.emptyAdmins}
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--vs-border)] border border-[var(--vs-border)] rounded-xl overflow-hidden">
                        {adminsList.map((adm) => {
                          const isSelf = adm.uid === session.uid;
                          return (
                            <div
                              key={adm.uid}
                              className="p-3 bg-[var(--vs-surface-subtle)] flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
                                  {adm.displayName} (@{adm.handle})
                                </p>
                                <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)] truncate">
                                  {adm.uid} · {formatDateTime(adm.createdAt)}
                                </p>
                              </div>
                              {isSelf ? (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]">
                                  {t.adminPanel.roles.selfProtectedBadge}
                                </span>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="danger"
                                  isLoading={roleRevokeBusyKey === `admin:${adm.uid}`}
                                  onClick={() => void handleRevokeRole('admin', adm.uid)}
                                >
                                  {t.adminPanel.roles.revokeBtn}
                                </Button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-0.5">
                      <h3 className="text-sm font-semibold text-[var(--vs-ink)]">
                        {t.adminPanel.roles.modsSectionTitle}
                      </h3>
                      <p className="text-xs text-[var(--vs-ink-muted)]">
                        {t.adminPanel.roles.modsSectionDesc}
                      </p>
                    </div>
                    {moderatorsList.length === 0 ? (
                      <p className="text-xs text-[var(--vs-ink-muted)] p-4 rounded-xl border border-[var(--vs-border)]">
                        {t.adminPanel.roles.emptyMods}
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--vs-border)] border border-[var(--vs-border)] rounded-xl overflow-hidden">
                        {moderatorsList.map((mod) => (
                          <div
                            key={mod.uid}
                            className="p-3 bg-[var(--vs-surface-subtle)] flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[var(--vs-ink)] truncate">
                                {mod.displayName} (@{mod.handle})
                              </p>
                              <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)] truncate">
                                {mod.uid} · {formatDateTime(mod.createdAt)}
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="danger"
                              isLoading={roleRevokeBusyKey === `moderator:${mod.uid}`}
                              onClick={() => void handleRevokeRole('moderator', mod.uid)}
                            >
                              {t.adminPanel.roles.revokeBtn}
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      )}

      {/* TAB 6: LOGS & HISTORY */}
      {activeTab === 'logs' && (
        <Card padding="lg" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={logsSubTab === 'moderation' ? 'primary' : 'secondary'}
                leftIcon={<History className="w-3.5 h-3.5" />}
                onClick={() => {
                  setLogsSubTab('moderation');
                  setLogsEventFilter('all');
                }}
              >
                {t.adminPanel.logs.modHistoryTab}
              </Button>
              <Button
                size="sm"
                variant={logsSubTab === 'audit' ? 'primary' : 'secondary'}
                leftIcon={<Lock className="w-3.5 h-3.5" />}
                onClick={() => {
                  setLogsSubTab('audit');
                  setLogsEventFilter('all');
                }}
              >
                {t.adminPanel.logs.adminAuditTab}
              </Button>
            </div>

            {((logsSubTab === 'moderation' && filteredModerationLogs.length > 0) ||
              (logsSubTab === 'audit' && session.isAdmin && filteredAdminLogs.length > 0)) && (
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => exportLogsData('csv')}
                >
                  {t.adminPanel.queue.exportCsvBtn}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => exportLogsData('json')}
                >
                  {t.adminPanel.queue.exportJsonBtn}
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-8">
              <Input
                id="admin-logs-search"
                label=""
                aria-label={t.adminPanel.logs.searchPlaceholder || 'Search logs by actor, target, or summary...'}
                placeholder={t.adminPanel.logs.searchPlaceholder || 'Search logs by actor, target, or summary...'}
                leftIcon={<Search className="w-4 h-4" />}
                value={logsSearchQuery}
                onChange={(e) => setLogsSearchQuery(e.target.value)}
              />
            </div>
            <div className="sm:col-span-4">
              <Select
                id="admin-logs-event-filter"
                label=""
                ariaLabel={t.adminPanel.logs.allEventsLabel || 'All events'}
                value={logsEventFilter}
                onChange={(e) => setLogsEventFilter(e.target.value)}
                options={
                  logsSubTab === 'moderation'
                    ? [
                        { value: 'all', label: t.adminPanel.logs.allEventsLabel || 'All actions' },
                        { value: 'warn', label: t.safety.moderationActions.warn },
                        { value: 'restrict', label: t.safety.moderationActions.restrict },
                        { value: 'hide', label: t.safety.moderationActions.hide },
                        { value: 'limit', label: t.safety.moderationActions.limit },
                        { value: 'restore', label: t.safety.moderationActions.restore },
                        { value: 'ban', label: t.safety.moderationActions.ban },
                        { value: 'unban', label: t.safety.moderationActions.unban },
                        { value: 'delete_content', label: t.safety.moderationActions.delete_content },
                        { value: 'dismiss', label: t.safety.moderationActions.dismiss },
                      ]
                    : [
                        { value: 'all', label: t.adminPanel.logs.allEventsLabel || 'All events' },
                        { value: 'grant_admin', label: 'grant_admin' },
                        { value: 'revoke_admin', label: 'revoke_admin' },
                        { value: 'grant_moderator', label: 'grant_moderator' },
                        { value: 'revoke_moderator', label: 'revoke_moderator' },
                        { value: 'hide_content', label: 'hide_content' },
                        { value: 'limit_content', label: 'limit_content' },
                        { value: 'restore_content', label: 'restore_content' },
                        { value: 'delete_content', label: 'delete_content' },
                        { value: 'restrict_account', label: 'restrict_account' },
                        { value: 'ban_account', label: 'ban_account' },
                        { value: 'unban_account', label: 'unban_account' },
                        { value: 'report_status_change', label: 'report_status_change' },
                        { value: 'premium_test_grant', label: 'premium_test_grant' },
                        { value: 'premium_test_revoke', label: 'premium_test_revoke' },
                        { value: 'premium_catalog_update', label: 'premium_catalog_update' },
                        { value: 'premium_trial_reminders_run', label: 'premium_trial_reminders_run' },
                        { value: 'stripe_connect_update', label: 'stripe_connect_update' },
                      ]
                }
              />
            </div>
          </div>

          {logsLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
          ) : logsError ? (
            <ErrorState message={logsError} onRetry={() => void loadLogs()} />
          ) : logsSubTab === 'moderation' ? (
            <div className="space-y-3">
              <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                {t.adminPanel.logs.modHistoryTitle}
              </h2>
              {filteredModerationLogs.length === 0 ? (
                <EmptyState
                  icon={<History className="w-5 h-5" />}
                  title={t.adminPanel.logs.modHistoryTitle}
                  description={t.adminPanel.logs.emptyModHistory}
                />
              ) : (
                <div className="divide-y divide-[var(--vs-border)] border border-[var(--vs-border)] rounded-xl overflow-hidden">
                  {filteredModerationLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3.5 bg-[var(--vs-surface-subtle)] space-y-1 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--vs-ink)]">
                          {t.safety.moderationActions[log.action] || log.action} ·{' '}
                          {t.safety.reportsTargetLabels[log.targetType]} ({log.targetId})
                        </span>
                        <span className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)]">
                          {formatDateTime(log.createdAt)}
                        </span>
                      </div>
                      {log.notes && (
                        <p className="text-[var(--vs-ink-secondary)]">{log.notes}</p>
                      )}
                      <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)]">
                        {format(t.safety.moderationAuditByLabel, { uid: log.moderatorId })}
                        {log.actorRole ? ` (${log.actorRole})` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1">
                <h2 className="font-display text-base font-semibold text-[var(--vs-ink)]">
                  {t.adminPanel.logs.adminAuditTitle}
                </h2>
                <p className="text-xs text-[var(--vs-ink-secondary)]">
                  {t.adminPanel.logs.adminAuditDesc}
                </p>
              </div>
              {adminLogsRestricted || !session.isAdmin ? (
                <EmptyState
                  icon={<Lock className="w-5 h-5" />}
                  title={t.adminPanel.logs.adminAuditTitle}
                  description={t.adminPanel.logs.adminOnlyNotice}
                />
              ) : filteredAdminLogs.length === 0 ? (
                <EmptyState
                  icon={<Lock className="w-5 h-5" />}
                  title={t.adminPanel.logs.adminAuditTitle}
                  description={t.adminPanel.logs.emptyAdminAudit}
                />
              ) : (
                <div className="divide-y divide-[var(--vs-border)] border border-[var(--vs-border)] rounded-xl overflow-hidden">
                  {filteredAdminLogs.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3.5 bg-[var(--vs-surface-subtle)] space-y-1.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] font-mono-tabular font-semibold text-[11px]">
                            {entry.eventType}
                          </span>
                          <span className="font-semibold text-[var(--vs-ink)]">
                            {entry.summary}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)]">
                          {formatDateTime(entry.createdAt)}
                        </span>
                      </div>
                      {entry.details && (
                        <p className="text-[var(--vs-ink-secondary)]">{entry.details}</p>
                      )}
                      <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)]">
                        {entry.actorRole} · {entry.actorId} ·{' '}
                        {entry.targetType}/{entry.targetId}
                        {entry.verifiedBackend
                          ? ` · ${t.adminPanel.logs.verifiedBackendTag}`
                          : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* TAB 6B: PREMIUM SUBSCRIPTIONS, PAYMENTS & CATALOG (ADMIN ONLY) */}
      {activeTab === 'premium' && session.isAdmin && (
        <div className="space-y-5">
          {premiumLoading && !premiumOverview ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-24 rounded-2xl" />
              ))}
            </div>
          ) : premiumError ? (
            <ErrorState
              message={premiumError}
              onRetry={() => void loadPremiumOverview()}
              isRetrying={premiumLoading}
            />
          ) : premiumOverview ? (
            <>
              {/* Premium KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                {[
                  {
                    label: language === 'pl' ? 'Aktywne Premium' : 'Active Premium',
                    value: premiumOverview.stats.activeCount,
                    accent: 'text-[#D4AF37]',
                  },
                  {
                    label: language === 'pl' ? 'Anulowane' : 'Cancelled',
                    value: premiumOverview.stats.cancelledCount,
                    accent: 'text-amber-500',
                  },
                  {
                    label: language === 'pl' ? 'Wygasłe' : 'Expired',
                    value: premiumOverview.stats.expiredCount,
                    accent: 'text-[var(--vs-ink-muted)]',
                  },
                  {
                    label: language === 'pl' ? 'Dostępy testowe' : 'Test Grants',
                    value: premiumOverview.stats.testGrantsCount,
                    accent: 'text-[var(--vs-accent-ink)]',
                  },
                  {
                    label: language === 'pl' ? 'Przychód brutto' : 'Gross Revenue',
                    value: formatPlnFromGrosze(
                      premiumOverview.stats.totalRevenueGrosze,
                      locale
                    ),
                    accent: 'text-emerald-600 dark:text-emerald-300',
                  },
                  {
                    label: language === 'pl' ? 'Błędy płatności' : 'Payment Errors',
                    value: premiumOverview.stats.paymentErrorsCount,
                    accent:
                      premiumOverview.stats.paymentErrorsCount > 0
                        ? 'text-rose-600 dark:text-rose-300'
                        : 'text-[var(--vs-ink)]',
                  },
                ].map((stat) => (
                  <Card key={stat.label} padding="md" className="space-y-1">
                    <p className="text-xs text-[var(--vs-ink-muted)] truncate">
                      {stat.label}
                    </p>
                    <p className={`text-xl font-display font-bold font-mono-tabular ${stat.accent}`}>
                      {stat.value}
                    </p>
                  </Card>
                ))}
              </div>

              {/* Stripe Account, Payout Routing (Direct vs Connect) & Live Webhook Diagnostics */}
              <Card padding="lg" className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-bold text-[var(--vs-ink)] flex items-center gap-2">
                      <Landmark className="w-4 h-4 text-[#D4AF37]" />
                      <span>
                        {language === 'pl'
                          ? 'Stripe — konto, wypłaty na rachunek bankowy i routing płatności'
                          : 'Stripe — Account, Bank Payouts & Payment Routing'}
                      </span>
                    </h2>
                    <p className="text-xs text-[var(--vs-ink-secondary)]">
                      {language === 'pl'
                        ? 'Sprawdź na żywo swoje połączone konto Stripe, podpięty rachunek bankowy, saldo oraz przekierowuj wpływy bezpośrednio na swoje konto lub na inne konto docelowe (Stripe Connect).'
                        : 'Inspect your live Stripe account, linked bank payout account, balance, and route funds directly to your account or to a Stripe Connect destination.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
                        stripeDiag?.configured
                          ? stripeDiag.livemode
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                            : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {stripeDiag?.configured
                        ? stripeDiag.livemode
                          ? 'LIVE Stripe'
                          : 'TEST Stripe'
                        : language === 'pl'
                        ? 'Brak klucza STRIPE_SECRET_KEY'
                        : 'Missing STRIPE_SECRET_KEY'}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                      isLoading={stripeDiagLoading}
                      onClick={() => void loadPremiumOverview()}
                    >
                      {t.common.refresh}
                    </Button>
                  </div>
                </div>

                {!stripeDiag?.configured ? (
                  <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-2 text-xs">
                    <p className="font-bold text-amber-800 dark:text-amber-200">
                      {language === 'pl'
                        ? 'Aby pieniądze wpływały na Twoje konto Stripe i bankowe, dodaj klucze w Secrets:'
                        : 'To receive live funds into your Stripe & bank account, add your keys in Secrets:'}
                    </p>
                    <ol className="list-decimal list-inside space-y-1 text-[var(--vs-ink-secondary)]">
                      <li>
                        {language === 'pl'
                          ? 'Zaloguj się w Stripe Dashboard i podepnij swój rachunek bankowy (Settings → Bank accounts and scheduling).'
                          : 'Log in to Stripe Dashboard and connect your bank account (Settings → Bank accounts and scheduling).'}
                      </li>
                      <li>
                        {language === 'pl'
                          ? 'Skopiuj Secret Key (sk_live_... lub sk_test_...) z Developers → API keys i zapisz jako zmienną środowiskową STRIPE_SECRET_KEY.'
                          : 'Copy your Secret Key (sk_live_... or sk_test_...) from Developers → API keys into STRIPE_SECRET_KEY.'}
                      </li>
                      <li>
                        {language === 'pl'
                          ? 'Po dodaniu STRIPE_SECRET_KEY wróć tutaj i kliknij „Zarejestruj Webhook w Stripe”, a otrzymany klucz wklej jako STRIPE_WEBHOOK_SECRET.'
                          : 'After setting STRIPE_SECRET_KEY, click Register Webhook below and save the signing secret as STRIPE_WEBHOOK_SECRET.'}
                      </li>
                    </ol>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Platform Account, Bank & Balance */}
                    <div className="lg:col-span-6 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4 space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--vs-ink)] flex items-center gap-1.5">
                          <CreditCard className="w-3.5 h-3.5 text-[#D4AF37]" />
                          {language === 'pl' ? 'Twoje główne konto Stripe' : 'Platform Stripe Account'}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--vs-ink-muted)]">
                          {stripeDiag.platformAccount?.id || '—'}
                        </span>
                      </div>

                      {stripeDiag.diagnosticsError && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-300">
                          {stripeDiag.diagnosticsError}
                        </p>
                      )}

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-2.5 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)]">
                          <p className="text-[10px] text-[var(--vs-ink-muted)]">
                            {language === 'pl' ? 'Płatności kartą' : 'Charges Enabled'}
                          </p>
                          <p
                            className={`font-bold mt-0.5 ${
                              stripeDiag.platformAccount?.chargesEnabled
                                ? 'text-emerald-600 dark:text-emerald-300'
                                : 'text-amber-600 dark:text-amber-300'
                            }`}
                          >
                            {stripeDiag.platformAccount?.chargesEnabled
                              ? language === 'pl'
                                ? 'Aktywne'
                                : 'Enabled'
                              : language === 'pl'
                              ? 'Wymaga weryfikacji'
                              : 'Pending KYC'}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)]">
                          <p className="text-[10px] text-[var(--vs-ink-muted)]">
                            {language === 'pl' ? 'Wypłaty na bank' : 'Bank Payouts'}
                          </p>
                          <p
                            className={`font-bold mt-0.5 ${
                              stripeDiag.platformAccount?.payoutsEnabled
                                ? 'text-emerald-600 dark:text-emerald-300'
                                : 'text-amber-600 dark:text-amber-300'
                            }`}
                          >
                            {stripeDiag.platformAccount?.payoutsEnabled
                              ? language === 'pl'
                                ? 'Aktywne'
                                : 'Enabled'
                              : language === 'pl'
                              ? 'Podepnij konto w Stripe'
                              : 'Setup bank in Stripe'}
                          </p>
                        </div>
                      </div>

                      {stripeDiag.platformAccount && (
                        <div className="space-y-1.5 pt-1 border-t border-[var(--vs-border)]">
                          <p className="font-semibold text-[var(--vs-ink)]">
                            {language === 'pl'
                              ? 'Podpięte rachunki do wypłat:'
                              : 'Linked Payout Bank Accounts:'}
                          </p>
                          {stripeDiag.platformAccount.externalAccounts.length === 0 ? (
                            <p className="text-[11px] text-[var(--vs-ink-muted)]">
                              {language === 'pl'
                                ? 'Brak widocznego rachunku bankowego — dodaj numer konta (IBAN) w Stripe Dashboard → Settings → Bank accounts.'
                                : 'No bank account visible yet — add your IBAN in Stripe Dashboard → Settings → Bank accounts.'}
                            </p>
                          ) : (
                            <div className="space-y-1">
                              {stripeDiag.platformAccount.externalAccounts.map((ext) => (
                                <div
                                  key={ext.id}
                                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--vs-surface)] border border-[var(--vs-border)]"
                                >
                                  <span className="font-medium text-[var(--vs-ink)] truncate">
                                    {ext.bankName || 'Bank'} · •••• {ext.last4} ({ext.currency})
                                  </span>
                                  {ext.defaultForCurrency && (
                                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                                      Default
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {stripeDiag.balance && (
                        <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-[var(--vs-border)]">
                          <div>
                            <p className="text-[10px] text-[var(--vs-ink-muted)]">
                              {language === 'pl' ? 'Dostępne saldo' : 'Available Balance'}
                            </p>
                            <p className="font-bold text-[var(--vs-ink)] font-mono-tabular">
                              {stripeDiag.balance.available
                                .map((b) => `${(b.amount / 100).toFixed(2)} ${b.currency}`)
                                .join(' · ') || '0.00 PLN'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-[var(--vs-ink-muted)]">
                              {language === 'pl' ? 'W drodze (Pending)' : 'Pending Balance'}
                            </p>
                            <p className="font-bold text-[var(--vs-ink)] font-mono-tabular">
                              {stripeDiag.balance.pending
                                .map((b) => `${(b.amount / 100).toFixed(2)} ${b.currency}`)
                                .join(' · ') || '0.00 PLN'}
                            </p>
                          </div>
                        </div>
                      )}

                      {stripeDiag.recentPayouts.length > 0 && (
                        <div className="space-y-1 pt-1 border-t border-[var(--vs-border)]">
                          <p className="font-semibold text-[var(--vs-ink)]">
                            {language === 'pl' ? 'Ostatnie przelewy na bank:' : 'Recent Bank Payouts:'}
                          </p>
                          {stripeDiag.recentPayouts.slice(0, 3).map((po) => (
                            <div
                              key={po.id}
                              className="flex items-center justify-between text-[11px] text-[var(--vs-ink-secondary)]"
                            >
                              <span className="font-mono-tabular">
                                {(po.amount / 100).toFixed(2)} {po.currency} · {po.status}
                              </span>
                              <span>{formatDateTime(po.arrivalDate)}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Webhook Endpoint Status + 1-click Registration */}
                      <div className="space-y-2 pt-2 border-t border-[var(--vs-border)]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--vs-ink)] flex items-center gap-1.5">
                            <Webhook className="w-3.5 h-3.5 text-[#D4AF37]" />
                            Webhook Stripe
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                              stripeDiag.webhookRegistered && stripeDiag.webhookConfigured
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {stripeDiag.webhookRegistered && stripeDiag.webhookConfigured
                              ? language === 'pl'
                                ? 'Aktywny i podpisany'
                                : 'Active & signed'
                              : !stripeDiag.webhookRegistered
                              ? language === 'pl'
                                ? 'Nie zarejestrowany w Stripe'
                                : 'Not registered in Stripe'
                              : language === 'pl'
                              ? 'Brak STRIPE_WEBHOOK_SECRET'
                              : 'Missing STRIPE_WEBHOOK_SECRET'}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)] break-all">
                          {stripeDiag.expectedWebhookUrl}
                        </p>
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={<Webhook className="w-3.5 h-3.5" />}
                          isLoading={stripeWebhookBusy}
                          onClick={() => void handleSetupStripeWebhook()}
                        >
                          {language === 'pl'
                            ? 'Zarejestruj / Sprawdź Webhook w Stripe'
                            : 'Register / Verify Stripe Webhook'}
                        </Button>

                        {createdWebhookSecretBanner && (
                          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] space-y-1">
                            <p className="font-bold text-emerald-700 dark:text-emerald-300">
                              {language === 'pl'
                                ? 'Zapisz ten klucz jako STRIPE_WEBHOOK_SECRET (widoczny jednorazowo):'
                                : 'Save this key as STRIPE_WEBHOOK_SECRET (shown once):'}
                            </p>
                            <p className="font-mono-tabular break-all select-all text-[var(--vs-ink)]">
                              {createdWebhookSecretBanner.secret}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Payout Destination Routing: Direct vs Connect */}
                    <div className="lg:col-span-6 rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)] p-4 space-y-3 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-bold text-[var(--vs-ink)] flex items-center gap-1.5">
                          <Link2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                          {language === 'pl'
                            ? 'Kierunek wpływu środków (Direct vs inne konto)'
                            : 'Payout Destination Routing (Direct vs Connect)'}
                        </p>
                        <p className="text-[11px] text-[var(--vs-ink-secondary)]">
                          {stripeDiag.routing.source === 'env'
                            ? language === 'pl'
                              ? 'Nadpisane zmienną środowiskową STRIPE_DESTINATION_ACCOUNT_ID.'
                              : 'Overridden by STRIPE_DESTINATION_ACCOUNT_ID env var.'
                            : stripeDiag.routing.mode === 'connect'
                            ? language === 'pl'
                              ? `Aktywne przekierowanie na konto ${stripeDiag.routing.destinationAccountId} (prowizja platformy: ${stripeDiag.routing.applicationFeePercent}%).`
                              : `Routing funds to ${stripeDiag.routing.destinationAccountId} (platform fee: ${stripeDiag.routing.applicationFeePercent}%).`
                            : language === 'pl'
                            ? '100% płatności wpływa bezpośrednio na Twoje główne konto Stripe i podpięty bank.'
                            : '100% of subscription revenue settles directly to your main Stripe & bank account.'}
                        </p>
                      </div>

                      <form onSubmit={(e) => void handleSaveStripeRouting(e)} className="space-y-3">
                        <Select
                          id="admin-stripe-payout-mode"
                          label={language === 'pl' ? 'Tryb rozliczeń wypłat' : 'Payout Mode'}
                          value={stripePayoutModeDraft}
                          onChange={(e) =>
                            setStripePayoutModeDraft(
                              e.target.value === 'connect' ? 'connect' : 'direct'
                            )
                          }
                          options={[
                            {
                              value: 'direct',
                              label:
                                language === 'pl'
                                  ? 'Bezpośrednio na moje główne konto Stripe (100%)'
                                  : 'Direct to my main Stripe account (100%)',
                            },
                            {
                              value: 'connect',
                              label:
                                language === 'pl'
                                  ? 'Na inne konto odbiorcy (Stripe Connect acct_...)'
                                  : 'Route to another recipient (Stripe Connect acct_...)',
                            },
                          ]}
                        />

                        {stripePayoutModeDraft === 'connect' && (
                          <div className="space-y-2.5 p-3 rounded-xl bg-[var(--vs-surface)] border border-[var(--vs-border)]">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <div className="sm:col-span-2">
                                <Input
                                  id="admin-stripe-dest-acct"
                                  label={
                                    language === 'pl'
                                      ? 'Docelowe konto Stripe (acct_...)'
                                      : 'Destination Stripe Account (acct_...)'
                                  }
                                  placeholder="acct_1..."
                                  value={stripeDestAccountDraft}
                                  onChange={(e) => setStripeDestAccountDraft(e.target.value)}
                                />
                              </div>
                              <Input
                                id="admin-stripe-fee-pct"
                                label={language === 'pl' ? 'Prowizja % (0-50)' : 'Fee % (0-50)'}
                                type="number"
                                min={0}
                                max={50}
                                value={stripeFeePercentDraft}
                                onChange={(e) => setStripeFeePercentDraft(e.target.value)}
                              />
                            </div>

                            {stripeDiag.connectedDestinationAccount && (
                              <div className="p-2.5 rounded-lg bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-1 text-[11px]">
                                <p className="font-semibold text-[var(--vs-ink)]">
                                  {stripeDiag.connectedDestinationAccount.displayName ||
                                    stripeDiag.connectedDestinationAccount.email ||
                                    stripeDiag.connectedDestinationAccount.id}
                                </p>
                                <p className="text-[var(--vs-ink-muted)]">
                                  Charges:{' '}
                                  {stripeDiag.connectedDestinationAccount.chargesEnabled
                                    ? 'OK'
                                    : 'Pending'}{' '}
                                  · Payouts:{' '}
                                  {stripeDiag.connectedDestinationAccount.payoutsEnabled
                                    ? 'OK'
                                    : 'Pending'}
                                  {stripeDiag.connectedDestinationAccount.externalAccounts[0]
                                    ? ` · Bank •••• ${stripeDiag.connectedDestinationAccount.externalAccounts[0].last4}`
                                    : ''}
                                </p>
                              </div>
                            )}

                            <div className="pt-2 border-t border-[var(--vs-border)] space-y-2">
                              <p className="font-semibold text-[var(--vs-ink)]">
                                {language === 'pl'
                                  ? 'Lub utwórz / podepnij nowe konto bankowe odbiorcy przez Stripe Connect Express:'
                                  : 'Or create / onboard another bank recipient via Stripe Connect Express:'}
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <div className="sm:col-span-2">
                                  <Input
                                    id="admin-stripe-connect-email"
                                    label={language === 'pl' ? 'E-mail odbiorcy (opcjonalnie)' : 'Recipient Email (optional)'}
                                    placeholder="odbiorca@domena.pl"
                                    value={stripeConnectEmailDraft}
                                    onChange={(e) => setStripeConnectEmailDraft(e.target.value)}
                                  />
                                </div>
                                <Input
                                  id="admin-stripe-connect-country"
                                  label={language === 'pl' ? 'Kraj (ISO)' : 'Country'}
                                  maxLength={2}
                                  value={stripeConnectCountryDraft}
                                  onChange={(e) =>
                                    setStripeConnectCountryDraft(e.target.value.toUpperCase())
                                  }
                                />
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                                isLoading={stripeOnboardBusy}
                                onClick={() => void handleStartStripeConnectOnboarding()}
                              >
                                {stripeDestAccountDraft.trim().startsWith('acct_')
                                  ? language === 'pl'
                                    ? 'Dokończ weryfikację i bank odbiorcy w Stripe'
                                    : 'Continue Stripe Connect Onboarding'
                                  : language === 'pl'
                                  ? 'Utwórz konto Connect i podepnij bank'
                                  : 'Create Connect Account & Link Bank'}
                              </Button>
                            </div>
                          </div>
                        )}

                        <div className="flex justify-end">
                          <Button
                            type="submit"
                            size="sm"
                            isLoading={stripeRoutingBusy}
                            disabled={stripeDiag.routing.source === 'env'}
                          >
                            {language === 'pl'
                              ? 'Zapisz tryb kierowania środków'
                              : 'Save Payout Routing'}
                          </Button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}
              </Card>

              {/* Audited Test Access Grant / Revoke + Catalog Builder */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <Card padding="lg" className="lg:col-span-6 space-y-4">
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-bold text-[var(--vs-ink)] flex items-center gap-2">
                      <Crown className="w-4 h-4 text-[#D4AF37]" />
                      <span>
                        {language === 'pl'
                          ? 'Przyznaj lub cofnij testowy dostęp Premium'
                          : 'Grant or Revoke Test Premium Access'}
                      </span>
                    </h2>
                    <p className="text-xs text-[var(--vs-ink-secondary)]">
                      {language === 'pl'
                        ? 'Każda zmiana statusu Premium przez administratora jest zapisywana w dzienniku audytowym.'
                        : 'Every administrator Premium grant or revocation is permanently recorded in the audit log.'}
                    </p>
                  </div>

                  <form onSubmit={(e) => void handleGrantTestPremium(e)} className="space-y-3">
                    <Input
                      id="admin-premium-target"
                      label={language === 'pl' ? '@nazwa lub UID konta' : '@handle or UID'}
                      placeholder="@uzytkownik"
                      value={grantIdentifier}
                      onChange={(e) => setGrantIdentifier(e.target.value)}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Select
                        id="admin-premium-duration"
                        label={language === 'pl' ? 'Okres dostępu' : 'Access Duration'}
                        value={String(grantDurationDays)}
                        onChange={(e) =>
                          setGrantDurationDays(Number(e.target.value) as 7 | 14 | 30 | 0)
                        }
                        options={[
                          {
                            value: '7',
                            label: language === 'pl' ? '7 dni (testowy)' : '7 days (test)',
                          },
                          {
                            value: '14',
                            label: language === 'pl' ? '14 dni (testowy)' : '14 days (test)',
                          },
                          {
                            value: '30',
                            label: language === 'pl' ? '30 dni (testowy)' : '30 days (test)',
                          },
                          {
                            value: '0',
                            label:
                              language === 'pl'
                                ? 'Cofnij dostęp testowy (0 dni)'
                                : 'Revoke test access (0 days)',
                          },
                        ]}
                      />

                      <Select
                        id="admin-premium-plan"
                        label={language === 'pl' ? 'Wariant pakietu' : 'Plan Tier'}
                        value={grantPlanId}
                        onChange={(e) => setGrantPlanId(e.target.value as PremiumPlanId)}
                        options={[
                          { value: 'monthly', label: 'Monthly (0,50 zł)' },
                          { value: 'quarterly', label: 'Quarterly (20,99 zł)' },
                          { value: 'yearly', label: 'Yearly (80,00 zł)' },
                        ]}
                      />
                    </div>

                    <Input
                      id="admin-premium-reason"
                      label={language === 'pl' ? 'Powód do audytu (wymagany)' : 'Audit Reason (Required)'}
                      placeholder={
                        language === 'pl'
                          ? 'np. Testy QA / nagroda dla twórcy'
                          : 'e.g. QA testing / creator reward'
                      }
                      value={grantReason}
                      onChange={(e) => setGrantReason(e.target.value)}
                    />

                    <div className="flex justify-end">
                      <Button type="submit" size="sm" isLoading={grantBusy}>
                        {grantDurationDays === 0
                          ? language === 'pl'
                            ? 'Cofnij dostęp testowy'
                            : 'Revoke Test Access'
                          : language === 'pl'
                          ? 'Zapisz uprawnienia Premium'
                          : 'Apply Premium Grant'}
                      </Button>
                    </div>
                  </form>
                </Card>

                <Card padding="lg" className="lg:col-span-6 space-y-4">
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-bold text-[var(--vs-ink)] flex items-center gap-2">
                      <Plus className="w-4 h-4 text-[#D4AF37]" />
                      <span>
                        {language === 'pl'
                          ? 'Dodaj element do katalogu Galerii Premium'
                          : 'Add Item to Premium Gallery Catalog'}
                      </span>
                    </h2>
                    <p className="text-xs text-[var(--vs-ink-secondary)]">
                      {language === 'pl'
                        ? 'Nowe ramki, tła i motywy pojawiają się automatycznie w Galerii Premium.'
                        : 'New frames, backgrounds, and themes appear immediately in the Premium Gallery.'}
                    </p>
                  </div>

                  <form onSubmit={(e) => void handleCreateCatalogItem(e)} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Select
                        id="admin-catalog-category"
                        label={language === 'pl' ? 'Kategoria' : 'Category'}
                        value={catalogCategory}
                        onChange={(e) =>
                          setCatalogCategory(e.target.value as PremiumCatalogCategory)
                        }
                        options={[
                          {
                            value: 'frame',
                            label: language === 'pl' ? 'Ramka profilowa' : 'Avatar Frame',
                          },
                          {
                            value: 'background',
                            label: language === 'pl' ? 'Tło profilu' : 'Profile Background',
                          },
                          {
                            value: 'theme',
                            label: language === 'pl' ? 'Motyw' : 'Theme',
                          },
                        ]}
                      />
                      <Input
                        id="admin-catalog-name"
                        label={language === 'pl' ? 'Nazwa elementu' : 'Item Name'}
                        placeholder="Imperial Onyx"
                        value={catalogName}
                        onChange={(e) => setCatalogName(e.target.value)}
                      />
                    </div>

                    <Input
                      id="admin-catalog-desc"
                      label={language === 'pl' ? 'Opis' : 'Description'}
                      placeholder={
                        language === 'pl'
                          ? 'Ekskluzywny złoto-czarny styl...'
                          : 'Exclusive gold-and-black finish...'
                      }
                      value={catalogDescription}
                      onChange={(e) => setCatalogDescription(e.target.value)}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Input
                        id="admin-catalog-hex1"
                        label="Primary HEX"
                        value={catalogPrimaryHex}
                        onChange={(e) => setCatalogPrimaryHex(e.target.value)}
                      />
                      <Input
                        id="admin-catalog-hex2"
                        label="Secondary HEX"
                        value={catalogSecondaryHex}
                        onChange={(e) => setCatalogSecondaryHex(e.target.value)}
                      />
                      <Input
                        id="admin-catalog-preview"
                        label="Image URL (opcjonalnie)"
                        placeholder="https://..."
                        value={catalogPreviewUrl}
                        onChange={(e) => setCatalogPreviewUrl(e.target.value)}
                      />
                    </div>

                    <div className="flex justify-end">
                      <Button type="submit" size="sm" isLoading={catalogBusy}>
                        {language === 'pl' ? 'Dodaj do katalogu' : 'Save Catalog Item'}
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>

              {/* Catalog Items Management List */}
              {premiumOverview.catalogItems.length > 0 && (
                <Card padding="lg" className="space-y-3">
                  <h3 className="font-display text-sm font-bold text-[var(--vs-ink)]">
                    {language === 'pl' ? 'Katalog motywów, ramek i teł' : 'Premium Catalog'} (
                    {premiumOverview.catalogItems.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {premiumOverview.catalogItems.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-7 h-7 rounded-lg border border-white/20 shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${item.primaryHex}, ${item.secondaryHex || '#101010'})`,
                            }}
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-[var(--vs-ink)] truncate">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-[var(--vs-ink-muted)] truncate">
                              {item.category} · {item.description}
                            </p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant={item.active ? 'secondary' : 'ghost'}
                          isLoading={catalogToggleBusyId === item.id}
                          onClick={() => void handleToggleCatalogItem(item)}
                        >
                          {item.active
                            ? language === 'pl'
                              ? 'Aktywny'
                              : 'Active'
                            : language === 'pl'
                            ? 'Ukryty'
                            : 'Hidden'}
                        </Button>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Subscriptions + Payments + Errors */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <Card padding="lg" className="lg:col-span-6 space-y-3">
                  <h3 className="font-display text-sm font-bold text-[var(--vs-ink)]">
                    {language === 'pl' ? 'Subskrypcje użytkowników' : 'User Subscriptions'} (
                    {premiumOverview.subscriptions.length})
                  </h3>
                  {premiumOverview.subscriptions.length === 0 ? (
                    <p className="text-xs text-[var(--vs-ink-muted)]">
                      {language === 'pl'
                        ? 'Brak zapisanych subskrypcji.'
                        : 'No recorded subscriptions yet.'}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                      {premiumOverview.subscriptions.map((sub) => (
                        <div
                          key={sub.uid}
                          className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="font-semibold text-[var(--vs-ink)] truncate">
                              {sub.userDisplayName || sub.uid}
                              {sub.userHandle ? ` (@${sub.userHandle})` : ''}
                            </p>
                            <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)]">
                              {sub.planId} · {sub.provider} · {sub.status}
                            </p>
                          </div>
                          <div className="text-right space-y-0.5 shrink-0">
                            <p className="font-bold text-[#B8860B] dark:text-[#FFD700] tabular-nums">
                              {formatPlnFromGrosze(sub.amountGrosze, locale)}
                            </p>
                            <p className="text-[11px] text-[var(--vs-ink-muted)] tabular-nums">
                              → {formatDateTime(sub.expiresAt)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card padding="lg" className="lg:col-span-6 space-y-4">
                  <div className="space-y-2">
                    <h3 className="font-display text-sm font-bold text-[var(--vs-ink)]">
                      {language === 'pl' ? 'Historia transakcji' : 'Recent Payments'} (
                      {premiumOverview.recentPayments.length})
                    </h3>
                    {premiumOverview.recentPayments.length === 0 ? (
                      <p className="text-xs text-[var(--vs-ink-muted)]">
                        {language === 'pl'
                          ? 'Brak zarejestrowanych płatności.'
                          : 'No payments recorded yet.'}
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                        {premiumOverview.recentPayments.map((pay) => (
                          <div
                            key={pay.id}
                            className="p-2.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[var(--vs-ink)] truncate">
                                {pay.planId} · {pay.provider}
                              </p>
                              <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)] truncate">
                                UID: {pay.uid} · {formatDateTime(pay.createdAt)}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-bold text-[#B8860B] dark:text-[#FFD700] tabular-nums">
                                {formatPlnFromGrosze(pay.amountGrosze, locale)}
                              </p>
                              <p className="text-[11px] text-[var(--vs-ink-muted)]">
                                {pay.status}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[var(--vs-border)] space-y-2">
                    <h3 className="font-display text-sm font-bold text-[var(--vs-ink)]">
                      {language === 'pl' ? 'Błędy płatności Stripe' : 'Stripe Payment Errors'} (
                      {premiumOverview.paymentErrors.length})
                    </h3>
                    {premiumOverview.paymentErrors.length === 0 ? (
                      <p className="text-xs text-[var(--vs-ink-muted)]">
                        {language === 'pl'
                          ? 'Brak zarejestrowanych błędów płatności.'
                          : 'No payment errors logged.'}
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                        {premiumOverview.paymentErrors.map((errRow) => (
                          <div
                            key={errRow.id}
                            className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs space-y-0.5"
                          >
                            <div className="flex items-center justify-between gap-2 font-semibold text-rose-700 dark:text-rose-300">
                              <span>{errRow.errorCode}</span>
                              <span className="text-[10px] font-mono-tabular">
                                {formatDateTime(errRow.createdAt)}
                              </span>
                            </div>
                            <p className="text-[var(--vs-ink-secondary)]">
                              {errRow.errorMessage}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </Card>
              </div>

              {/* Premium Transactional Email Notifications & Trial Reminder Sweep */}
              <Card padding="lg" className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="font-display text-sm font-bold text-[var(--vs-ink)] flex items-center gap-2">
                      <Mail className="w-4 h-4 text-[#D4AF37]" />
                      <span>
                        {language === 'pl'
                          ? 'Powiadomienia e-mail Premium (zakupy i koniec okresu próbnego)'
                          : 'Premium Email Notifications (Purchases & Trial Reminders)'}
                      </span>
                    </h3>
                    <p className="text-xs text-[var(--vs-ink-secondary)]">
                      {premiumOverview.emailStats?.configured
                        ? language === 'pl'
                          ? `Bramka e-mail aktywna (${premiumOverview.emailStats.provider.toUpperCase()}) · wysłane: ${premiumOverview.emailStats.sentCount}, oczekujące: ${premiumOverview.emailStats.skippedCount}, błędy: ${premiumOverview.emailStats.failedCount}.`
                          : `Email gateway active (${premiumOverview.emailStats.provider.toUpperCase()}) · sent: ${premiumOverview.emailStats.sentCount}, skipped: ${premiumOverview.emailStats.skippedCount}, failed: ${premiumOverview.emailStats.failedCount}.`
                        : language === 'pl'
                        ? 'Bramka e-mail nie została jeszcze skonfigurowana (dodaj RESEND_API_KEY lub SMTP_HOST/SMTP_USER/SMTP_PASS + EMAIL_FROM).'
                        : 'Email gateway not configured yet (set RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS + EMAIL_FROM).'}
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Send className="w-3.5 h-3.5" />}
                    isLoading={emailReminderBusy}
                    onClick={() => void handleSendTrialEndingReminders()}
                  >
                    {language === 'pl'
                      ? 'Sprawdź i wyślij przypomnienia o końcu triala'
                      : 'Send Ending-Trial Reminders'}
                  </Button>
                </div>

                {!premiumOverview.emailLogs || premiumOverview.emailLogs.length === 0 ? (
                  <p className="text-xs text-[var(--vs-ink-muted)]">
                    {language === 'pl'
                      ? 'Brak zarejestrowanych powiadomień e-mail Premium.'
                      : 'No Premium email logs recorded yet.'}
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {premiumOverview.emailLogs.map((logItem) => (
                      <div
                        key={logItem.id}
                        className="p-2.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-semibold text-[var(--vs-ink)] truncate">
                            {logItem.subject}
                          </p>
                          <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)] truncate">
                            {logItem.eventType} · {logItem.recipientMasked} · UID:{' '}
                            {logItem.uid} · {formatDateTime(logItem.createdAt)}
                          </p>
                          {logItem.errorMessage && (
                            <p className="text-[11px] text-amber-600 dark:text-amber-300 truncate">
                              {logItem.errorMessage}
                            </p>
                          )}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 ${
                            logItem.status === 'sent'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : logItem.status === 'failed'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {logItem.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </>
          ) : null}
        </div>
      )}

      {activeTab === 'badges' && session.isAdmin && <AdminBadgesPanel />}

      {activeTab === 'mail' && session.isAdmin && (
        <AdminMailComposer
          language={language}
          projectId={session.projectId}
          databaseId={session.databaseId}
          formatDateTime={formatDateTime}
        />
      )}

      {/* TAB 7: SECURITY & FIREBASE DIAGNOSTICS */}
      {activeTab === 'security' && (
        <div className="space-y-5">
          {/* Live Firebase 5-Services Diagnostics */}
          <Card padding="lg" className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-display text-base font-bold text-[var(--vs-ink)] flex items-center gap-2">
                  <Server className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                  {t.adminPanel.security.firebaseServicesTitle}
                </h2>
                <p className="text-xs text-[var(--vs-ink-secondary)]">
                  {t.adminPanel.security.firebaseServicesDesc}
                </p>
              </div>
              <a
                href={FIREBASE_CONSOLE_URLS.overview}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--vs-surface-subtle)] hover:bg-[var(--vs-surface-hover)] border border-[var(--vs-border)] text-[var(--vs-ink)]"
              >
                <span>{t.adminPanel.security.consoleOpenBtn}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {firebaseReadiness.items.map((svc) => {
                const consoleHref =
                  svc.key === 'auth'
                    ? FIREBASE_CONSOLE_URLS.authProviders
                    : svc.key === 'firestore'
                    ? FIREBASE_CONSOLE_URLS.firestoreRules
                    : svc.key === 'storage'
                    ? FIREBASE_CONSOLE_URLS.storage
                    : svc.key === 'fcm'
                    ? FIREBASE_CONSOLE_URLS.fcmMessaging
                    : FIREBASE_CONSOLE_URLS.appCheck;

                return (
                  <div
                    key={svc.key}
                    className="p-3.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-2 flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--vs-ink)]">
                          {svc.label}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border whitespace-nowrap ${
                            svc.configured
                              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                              : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
                          }`}
                        >
                          {svc.statusText}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--vs-ink-secondary)] leading-relaxed">
                        {svc.description}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--vs-border)]">
                      <span className="text-[10px] font-mono-tabular text-[var(--vs-ink-muted)] truncate">
                        {svc.targetModule}
                      </span>
                      <a
                        href={consoleHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--vs-accent-ink)] hover:underline shrink-0"
                      >
                        Console
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card padding="lg" className="lg:col-span-5 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-base font-bold text-[var(--vs-ink)]">
                  {t.adminPanel.security.sessionCardTitle}
                </h2>
                <p className="text-xs text-[var(--vs-ink-secondary)]">
                  {t.adminPanel.security.subtitle}
                </p>
              </div>
              <dl className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-0.5">
                  <dt className="text-[var(--vs-ink-muted)]">
                    {t.adminPanel.security.uidLabel}
                  </dt>
                  <dd className="font-mono-tabular font-semibold text-[var(--vs-ink)] break-all">
                    {session.uid}
                  </dd>
                </div>
                <div className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-0.5">
                  <dt className="text-[var(--vs-ink-muted)]">
                    {t.adminPanel.security.emailLabel}
                  </dt>
                  <dd className="font-mono-tabular font-semibold text-[var(--vs-ink)] break-all">
                    {session.email || '—'}
                  </dd>
                </div>
                <div className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-0.5">
                  <dt className="text-[var(--vs-ink-muted)]">
                    {t.adminPanel.security.verifiedAtLabel}
                  </dt>
                  <dd className="font-mono-tabular font-semibold text-[var(--vs-ink)]">
                    {formatDateTime(session.verifiedAt)}
                  </dd>
                </div>
                <div className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-0.5">
                  <dt className="text-[var(--vs-ink-muted)]">
                    {t.adminPanel.security.projectLabel}
                  </dt>
                  <dd className="font-mono-tabular font-semibold text-[var(--vs-ink)] break-all">
                    {session.projectId} / {session.databaseId}
                  </dd>
                </div>
              </dl>
            </Card>

            <Card padding="lg" className="lg:col-span-7 space-y-4">
              <h2 className="font-display text-base font-bold text-[var(--vs-ink)] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[var(--vs-accent-ink)]" />
                {t.adminPanel.security.rulesSummaryTitle}
              </h2>
              <ul className="space-y-2.5">
                {t.adminPanel.security.rulesItems.map((ruleText) => (
                  <li
                    key={ruleText}
                    className="p-3 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex items-start gap-2.5 text-xs text-[var(--vs-ink-secondary)] leading-relaxed"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{ruleText}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}

      {/* ACCOUNT DOSSIER MODAL */}
      <Modal
        isOpen={Boolean(dossierUid)}
        onClose={() => setDossierUid(null)}
        title={
          dossierData
            ? `${dossierData.account.displayName} (@${dossierData.account.handle})`
            : t.adminPanel.accounts.dossierTitle || 'Account Governance Dossier'
        }
        description={dossierUid ? `UID: ${dossierUid}` : undefined}
        maxWidthClass="md:max-w-3xl"
        footer={
          <div className="flex items-center justify-between w-full gap-2">
            {dossierData && (
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                onClick={() => {
                  setDossierUid(null);
                  navigateToPath(`/u/${encodeURIComponent(dossierData.account.handle)}`);
                }}
              >
                {t.adminPanel.accounts.viewProfileBtn}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setDossierUid(null)}>
              {t.common.close}
            </Button>
          </div>
        }
      >
        {dossierLoading ? (
          <div className="py-8 flex justify-center">
            <VibeLoader size="md" />
          </div>
        ) : dossierError ? (
          <ErrorState
            message={dossierError}
            onRetry={() => {
              if (dossierUid) void openAccountDossier(dossierUid);
            }}
          />
        ) : dossierData ? (
          <div className="space-y-4 text-xs">
            {/* Summary Strip */}
            <div className="p-3.5 rounded-2xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  name={dossierData.account.displayName}
                  src={dossierData.account.avatarUrl}
                  preset={dossierData.account.avatarPreset}
                  size="md"
                />
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[var(--vs-ink)]">
                      {dossierData.account.displayName}
                    </span>
                    <AccountSafetyBadge
                      status={dossierData.account.safetyStatus}
                      label={t.safety.accountStatusLabels[dossierData.account.safetyStatus]}
                    />
                    {dossierData.staffRole !== 'member' && (
                      <span className="px-2 py-0.5 rounded bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)] font-semibold">
                        {dossierData.staffRole}
                      </span>
                    )}
                  </div>
                  <p className="text-[var(--vs-ink-secondary)] line-clamp-2">
                    {dossierData.account.bio || '—'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 font-mono-tabular text-[11px] text-[var(--vs-ink-muted)]">
                <span>Followers: {dossierData.account.followersCount}</span>
                <span>Posts: {dossierData.account.postsCount}</span>
                <span>Warnings: {dossierData.account.warningCount}</span>
                <span>Reports Filed: {dossierData.reportsFiledCount}</span>
              </div>
            </div>

            {/* Recent Content */}
            <div className="space-y-2">
              <h3 className="font-display text-sm font-bold text-[var(--vs-ink)]">
                {t.adminPanel.accounts.dossierRecentContentTitle || 'Recent Content'} (
                {dossierData.recentContent.length})
              </h3>
              {dossierData.recentContent.length === 0 ? (
                <p className="text-[var(--vs-ink-muted)]">
                  {t.adminPanel.content.emptyTitle}
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {dossierData.recentContent.map((item) => (
                    <div
                      key={`${item.targetType}:${item.id}`}
                      className="p-2.5 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[var(--vs-ink)]">
                            {t.safety.reportsTargetLabels[item.targetType]}
                          </span>
                          <ContentModerationBadge
                            status={item.moderationStatus}
                            label={
                              item.moderationStatus === 'hidden'
                                ? t.adminPanel.content.statusHidden
                                : item.moderationStatus === 'limited'
                                ? t.adminPanel.content.statusLimited
                                : t.adminPanel.content.statusActive
                            }
                          />
                          <span className="text-[10px] font-mono-tabular text-[var(--vs-ink-muted)]">
                            {formatDateTime(item.createdAt)}
                          </span>
                        </div>
                        <p className="text-[var(--vs-ink-secondary)] truncate">
                          {item.title || item.body || item.id}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {item.moderationStatus !== 'hidden' ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            isLoading={busyContentKey === `${item.targetType}:${item.id}:hide`}
                            onClick={async () => {
                              await handleContentModerate(item, 'hide');
                              if (dossierUid) void openAccountDossier(dossierUid);
                            }}
                          >
                            {t.safety.moderationActions.hide}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            isLoading={busyContentKey === `${item.targetType}:${item.id}:restore`}
                            onClick={async () => {
                              await handleContentModerate(item, 'restore');
                              if (dossierUid) void openAccountDossier(dossierUid);
                            }}
                          >
                            {t.safety.moderationActions.restore}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Reports & Sanctions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <h3 className="font-display text-sm font-bold text-[var(--vs-ink)]">
                  {t.adminPanel.accounts.dossierReportsTitle || 'Reports'} (
                  {dossierData.reportsAgainst.length})
                </h3>
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {dossierData.reportsAgainst.length === 0 ? (
                    <p className="text-[var(--vs-ink-muted)]">
                      {t.adminPanel.queue.emptyTitle}
                    </p>
                  ) : (
                    dossierData.reportsAgainst.map((rep) => (
                      <div
                        key={rep.id}
                        className="p-2 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--vs-ink)]">
                            {t.profile.reportReasons[rep.reason] || rep.reason}
                          </span>
                          <StatusBadge
                            status={rep.status}
                            label={t.settings.reportStatusLabels[rep.status]}
                          />
                        </div>
                        <p className="text-[11px] font-mono-tabular text-[var(--vs-ink-muted)]">
                          {formatDateTime(rep.createdAt)} · {rep.targetType}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-sm font-bold text-[var(--vs-ink)]">
                  {t.adminPanel.accounts.dossierHistoryTitle || 'Moderation History'} (
                  {dossierData.moderationHistory.length})
                </h3>
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {dossierData.moderationHistory.length === 0 ? (
                    <p className="text-[var(--vs-ink-muted)]">
                      {t.adminPanel.logs.emptyModHistory}
                    </p>
                  ) : (
                    dossierData.moderationHistory.map((act) => (
                      <div
                        key={act.id}
                        className="p-2 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--vs-ink)]">
                            {t.safety.moderationActions[act.action] || act.action}
                          </span>
                          <span className="text-[10px] font-mono-tabular text-[var(--vs-ink-muted)]">
                            {formatDateTime(act.createdAt)}
                          </span>
                        </div>
                        {act.notes && (
                          <p className="text-[var(--vs-ink-secondary)] line-clamp-2">
                            {act.notes}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
