import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  BookOpen,
  CheckCircle2,
  Eye,
  HeartHandshake,
  History,
  Lock,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  ModerationActionRecord,
  ModerationActionType,
  ModeratorRoleRecord,
  ReportTargetType,
  UserReportRecord,
} from '../../types/vibe';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState, ErrorState, Skeleton } from '../ui/FeedbackStates';
import { Input, Select, Switch, Textarea } from '../ui/FormControls';
import { ReportModal } from '../vibe/ReportModal';

type SafetyTabId = 'overview' | 'guidelines' | 'blocked' | 'reports' | 'moderation';
type ModerationSubTabId = 'queue' | 'audit' | 'roles';

interface TargetPreviewData {
  exists: boolean;
  targetType: ReportTargetType;
  targetId: string;
  authorId?: string;
  authorHandle?: string;
  authorName?: string;
  title?: string;
  body?: string;
  visibility?: string;
  moderationStatus?: string;
  safetyStatus?: string;
}

function getTabFromSearch(search: string): SafetyTabId {
  try {
    const params = new URLSearchParams(search);
    const tab = params.get('tab');
    if (
      tab === 'overview' ||
      tab === 'guidelines' ||
      tab === 'blocked' ||
      tab === 'reports' ||
      tab === 'moderation'
    ) {
      return tab;
    }
  } catch {
    // Ignore URL parsing issues
  }
  return 'overview';
}

export function SafetyCenter() {
  const { t, format } = useLanguage();
  const { currentSearch, navigateToPath } = useRouter();
  const {
    profile,
    staffRole,
    youthSafeMode,
    blockedUsers,
    unblockUser,
    saveUserSettings,
    fetchMyReports,
    fetchModerationQueue,
    fetchModerationLogs,
    fetchTargetPreview,
    performModerationAction,
    updateReportStatus,
    fetchModeratorsList,
    grantModeratorRole,
    removeModeratorRole,
    refreshStaffRole,
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<SafetyTabId>(() =>
    getTabFromSearch(currentSearch || window.location.search)
  );
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [savingYouthMode, setSavingYouthMode] = useState(false);
  const [unblockingUid, setUnblockingUid] = useState<string | null>(null);

  // My reports state
  const [myReports, setMyReports] = useState<UserReportRecord[]>([]);
  const [myReportsLoading, setMyReportsLoading] = useState(false);
  const [myReportsError, setMyReportsError] = useState<string | null>(null);

  // Moderation panel state
  const [modSubTab, setModSubTab] = useState<ModerationSubTabId>('queue');
  const [queueStatusFilter, setQueueStatusFilter] = useState<'all' | UserReportRecord['status']>('open');
  const [queueTargetFilter, setQueueTargetFilter] = useState<'all' | ReportTargetType>('all');
  const [queueReports, setQueueReports] = useState<UserReportRecord[]>([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState<string | null>(null);

  const [auditLogs, setAuditLogs] = useState<ModerationActionRecord[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const [moderators, setModerators] = useState<ModeratorRoleRecord[]>([]);
  const [modsLoading, setModsLoading] = useState(false);
  const [grantIdentifier, setGrantIdentifier] = useState('');
  const [grantLoading, setGrantLoading] = useState(false);
  const [grantError, setGrantError] = useState<string | null>(null);

  // Target inspector + notes per report row
  const [inspectedReportId, setInspectedReportId] = useState<string | null>(null);
  const [previewByReportId, setPreviewByReportId] = useState<
    Record<string, { loading: boolean; data?: TargetPreviewData }>
  >({});
  const [notesByReportId, setNotesByReportId] = useState<Record<string, string>>({});
  const [actionBusyKey, setActionBusyKey] = useState<string | null>(null);

  useEffect(() => {
    void refreshStaffRole().catch(() => {});
  }, [refreshStaffRole]);

  useEffect(() => {
    const requested = getTabFromSearch(currentSearch || window.location.search);
    if (requested === 'moderation' && !staffRole.canModerate) {
      setActiveTab('overview');
    } else {
      setActiveTab(requested);
    }
  }, [currentSearch, staffRole.canModerate]);

  const handleSelectTab = (tab: SafetyTabId) => {
    if (tab === 'moderation' && !staffRole.canModerate) return;
    setActiveTab(tab);
    const nextUrl = tab === 'overview' ? '/safety' : `/safety?tab=${tab}`;
    navigateToPath(nextUrl);
  };

  const loadMyReports = useCallback(async () => {
    setMyReportsLoading(true);
    setMyReportsError(null);
    try {
      const list = await fetchMyReports();
      setMyReports(list);
    } catch (err) {
      setMyReportsError(
        err instanceof Error ? err.message : t.settings.myReportsError
      );
    } finally {
      setMyReportsLoading(false);
    }
  }, [fetchMyReports, t.settings.myReportsError]);

  const loadModerationQueue = useCallback(async () => {
    if (!staffRole.canModerate) return;
    setQueueLoading(true);
    setQueueError(null);
    try {
      const list = await fetchModerationQueue(queueStatusFilter);
      setQueueReports(list);
    } catch (err) {
      setQueueError(
        err instanceof Error ? err.message : t.safety.moderatorAccessRequired
      );
    } finally {
      setQueueLoading(false);
    }
  }, [fetchModerationQueue, queueStatusFilter, staffRole.canModerate, t.safety.moderatorAccessRequired]);

  const loadAuditLogs = useCallback(async () => {
    if (!staffRole.canModerate) return;
    setAuditLoading(true);
    try {
      const logs = await fetchModerationLogs();
      setAuditLogs(logs);
    } catch {
      setAuditLogs([]);
    } finally {
      setAuditLoading(false);
    }
  }, [fetchModerationLogs, staffRole.canModerate]);

  const loadModerators = useCallback(async () => {
    if (!staffRole.isAdmin) return;
    setModsLoading(true);
    try {
      const list = await fetchModeratorsList();
      setModerators(list);
    } catch {
      setModerators([]);
    } finally {
      setModsLoading(false);
    }
  }, [fetchModeratorsList, staffRole.isAdmin]);

  useEffect(() => {
    if (activeTab === 'reports') {
      void loadMyReports();
    } else if (activeTab === 'moderation' && staffRole.canModerate) {
      if (modSubTab === 'queue') {
        void loadModerationQueue();
      } else if (modSubTab === 'audit') {
        void loadAuditLogs();
      } else if (modSubTab === 'roles' && staffRole.isAdmin) {
        void loadModerators();
      }
    }
  }, [
    activeTab,
    loadAuditLogs,
    loadModerationQueue,
    loadModerators,
    loadMyReports,
    modSubTab,
    staffRole.canModerate,
    staffRole.isAdmin,
  ]);

  const handleToggleYouthSafeMode = async (next: boolean) => {
    setSavingYouthMode(true);
    try {
      await saveUserSettings({ youthSafeMode: next });
    } finally {
      setSavingYouthMode(false);
    }
  };

  const handleUnblock = async (blockedUserId: string) => {
    setUnblockingUid(blockedUserId);
    try {
      await unblockUser(blockedUserId);
    } finally {
      setUnblockingUid(null);
    }
  };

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
    const data = await fetchTargetPreview(report.targetType, report.targetId);
    setPreviewByReportId((prev) => ({
      ...prev,
      [report.id]: { loading: false, data },
    }));
  };

  const handleMarkReviewing = async (report: UserReportRecord) => {
    setActionBusyKey(`${report.id}:reviewing`);
    try {
      const note = notesByReportId[report.id] || '';
      await updateReportStatus(report.id, 'reviewing', note);
      await loadModerationQueue();
    } finally {
      setActionBusyKey(null);
    }
  };

  const handleDecision = async (
    report: UserReportRecord,
    action: ModerationActionType
  ) => {
    setActionBusyKey(`${report.id}:${action}`);
    try {
      const note = notesByReportId[report.id] || '';
      const inspected = previewByReportId[report.id]?.data;
      await performModerationAction({
        report,
        targetType: report.targetType,
        targetId: report.targetId,
        action,
        notes: note,
        targetAuthorId: report.targetAuthorId || inspected?.authorId,
      });
      await loadModerationQueue();
    } finally {
      setActionBusyKey(null);
    }
  };

  const handleGrantModerator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantIdentifier.trim()) return;
    setGrantLoading(true);
    setGrantError(null);
    try {
      const created = await grantModeratorRole(grantIdentifier.trim());
      setModerators((prev) => {
        const filtered = prev.filter((m) => m.uid !== created.uid);
        return [created, ...filtered];
      });
      setGrantIdentifier('');
    } catch (err) {
      setGrantError(err instanceof Error ? err.message : t.safety.modGrantNotFound);
    } finally {
      setGrantLoading(false);
    }
  };

  const handleRevokeModerator = async (uid: string) => {
    setActionBusyKey(`revoke:${uid}`);
    try {
      await removeModeratorRole(uid);
      setModerators((prev) => prev.filter((m) => m.uid !== uid));
    } finally {
      setActionBusyKey(null);
    }
  };

  const filteredQueue = useMemo(() => {
    if (queueTargetFilter === 'all') return queueReports;
    return queueReports.filter((r) => r.targetType === queueTargetFilter);
  }, [queueReports, queueTargetFilter]);

  const safetyStatus = profile?.safetyStatus || 'good';
  const warningCount = profile?.warningCount || 0;

  const formatDate = (iso: string) => {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleString(t.time.locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const tabs: { id: SafetyTabId; label: string }[] = [
    { id: 'overview', label: t.safety.tabs.overview },
    { id: 'guidelines', label: t.safety.tabs.guidelines },
    {
      id: 'blocked',
      label: `${t.safety.tabs.blocked} (${blockedUsers.length})`,
    },
    { id: 'reports', label: t.safety.tabs.reports },
    ...(staffRole.canModerate
      ? [{ id: 'moderation' as const, label: t.safety.tabs.moderation }]
      : []),
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[var(--vs-accent-ink)]" />
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0C1224] dark:text-[#F1F5FB] tracking-tight">
                {t.safety.pageTitle}
              </h1>
              {staffRole.canModerate && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[var(--vs-accent-soft)] text-[var(--vs-accent-ink)]">
                  <Shield className="w-3.5 h-3.5" />
                  {staffRole.isAdmin
                    ? t.safety.staffBadgeAdmin
                    : t.safety.staffBadgeModerator}
                </span>
              )}
            </div>
            <p className="text-sm text-[#465473] dark:text-[#9FB0CF]">
              {t.safety.pageSubtitle}
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={<ShieldAlert className="w-4 h-4" />}
            onClick={() => setSecurityModalOpen(true)}
          >
            {t.safety.reportSecurityIssueBtn}
          </Button>
        </div>

        {/* Navigation tabs */}
        <div
          role="tablist"
          aria-label={t.safety.pageTitle}
          className="flex flex-wrap gap-2 pt-2 border-t border-[var(--vs-border)]"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => handleSelectTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--vs-accent)] text-white shadow-sm'
                    : 'bg-[#F6F8FC] dark:bg-[#0B101E] text-[#465473] dark:text-[#9FB0CF] hover:text-[#0C1224] dark:hover:text-[#F1F5FB] border border-[var(--vs-border)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* TAB 1: Overview & Youth Safety */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Account safety status + Youth Safe Mode */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card padding="lg" className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                    {t.safety.accountStatusTitle}
                  </h2>
                  <p className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB] pt-1">
                    {t.safety.accountStatusLabels[safetyStatus]}
                  </p>
                </div>
                {warningCount > 0 && (
                  <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 tabular-nums">
                    {format(t.safety.warningCountLabel, { count: warningCount })}
                  </span>
                )}
              </div>

              <p className="text-xs sm:text-sm text-[#465473] dark:text-[#9FB0CF]">
                {safetyStatus === 'banned'
                  ? t.safety.accountStatusDescBanned
                  : safetyStatus === 'restricted'
                  ? t.safety.accountStatusDescRestricted
                  : safetyStatus === 'warned'
                  ? t.safety.accountStatusDescWarned
                  : t.safety.accountStatusDescGood}
              </p>

              {profile?.safetyReason && (
                <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-500/30 text-xs text-[#465473] dark:text-[#C5D1EA]">
                  {profile.safetyReason}
                </div>
              )}
            </Card>

            <Card padding="lg" className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                    {t.safety.youthSafeModeTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#465473] dark:text-[#9FB0CF]">
                    {t.safety.youthSafeModeDesc}
                  </p>
                </div>
                <Switch
                  id="safety-youth-mode-switch"
                  checked={youthSafeMode}
                  disabled={savingYouthMode}
                  onChange={(checked) => void handleToggleYouthSafeMode(checked)}
                  label=""
                  ariaLabel={t.safety.youthSafeModeTitle}
                />
              </div>

              {youthSafeMode && (
                <div className="p-3 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)] flex items-center gap-2 text-xs text-[#0F766E] dark:text-[#6EE7B7]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t.safety.youthSafeModeActiveBanner}</span>
                </div>
              )}
            </Card>
          </div>

          {/* Compact Crisis Helplines & Security Incident CTA */}
          <Card padding="md" className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
              <HeartHandshake className="w-4 h-4 text-[var(--vs-accent-ink)] shrink-0" />
              <span className="font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                {t.safety.youthCrisisTitle}:
              </span>
              <span className="text-[#465473] dark:text-[#9FB0CF] font-medium tabular-nums">
                {t.safety.youthCrisisHotlines.map((line) => line.number).join(' · ')}
              </span>
            </div>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<ShieldAlert className="w-3.5 h-3.5" />}
              onClick={() => setSecurityModalOpen(true)}
            >
              {t.safety.reportSecurityIssueBtn}
            </Button>
          </Card>
        </div>
      )}

      {/* TAB 2: Community Guidelines */}
      {activeTab === 'guidelines' && (
        <Card padding="lg" className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[var(--vs-accent-ink)]" />
                {t.safety.guidelinesTitle}
              </h2>
              <p className="text-sm text-[#465473] dark:text-[#9FB0CF]">
                {t.safety.guidelinesSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigateToPath('/guidelines')}
              >
                {t.legal.readFullDocBtn}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => navigateToPath('/privacy')}
              >
                {t.infoCenter.docTitles.privacy}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => navigateToPath('/copyright')}
              >
                {t.infoCenter.docTitles.copyright}
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {t.safety.guidelinesSections.map((sec) => (
              <div
                key={sec.title}
                className="p-4 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)] space-y-2.5"
              >
                <h3 className="font-display text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                  {sec.title}
                </h3>
                <p className="text-xs font-medium text-[var(--vs-accent-ink)]">
                  {sec.summary}
                </p>
                <ul className="space-y-1.5 text-xs text-[#465473] dark:text-[#9FB0CF]">
                  {sec.rules.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#0F766E] dark:text-[#6EE7B7] mt-0.5" />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* TAB 3: Blocked Users */}
      {activeTab === 'blocked' && (
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 max-w-xl">
              <h2 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                <Ban className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                {t.safety.blockedSectionTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#465473] dark:text-[#9FB0CF]">
                {t.safety.blockedSectionDesc}
              </p>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => navigateToPath('/settings#vs-settings-privacy')}
            >
              {t.safety.blockedManageInPrivacyBtn}
            </Button>
          </div>

          {blockedUsers.length === 0 ? (
            <EmptyState
              icon={<Ban className="w-5 h-5" />}
              title={t.settings.blockedUsersTitle}
              description={t.settings.blockedUsersEmpty}
            />
          ) : (
            <div className="divide-y divide-[var(--vs-border)] border border-[var(--vs-border)] rounded-xl overflow-hidden">
              {blockedUsers.map((blocked) => (
                <div
                  key={blocked.id}
                  className="p-3.5 bg-[#F6F8FC] dark:bg-[#0B101E] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB] truncate">
                      {blocked.blockedUserName || blocked.blockedUserHandle}
                    </p>
                    <p className="text-xs text-[#687696] dark:text-[#8E9EBE] truncate">
                      @{blocked.blockedUserHandle} · {formatDate(blocked.createdAt)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={unblockingUid === blocked.blockedUserId}
                    onClick={() => void handleUnblock(blocked.blockedUserId)}
                  >
                    {t.settings.unblockBtn}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 4: Private My Reports */}
      {activeTab === 'reports' && (
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-base font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[var(--vs-accent-ink)]" />
                {t.settings.myReportsTitle}
              </h2>
              <p className="text-xs text-[#465473] dark:text-[#9FB0CF]">
                {t.safety.reportsPrivacyBanner}
              </p>
            </div>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={
                <RefreshCw
                  className={`w-3.5 h-3.5 ${myReportsLoading ? 'animate-spin' : ''}`}
                />
              }
              onClick={() => void loadMyReports()}
            >
              {t.common.refresh}
            </Button>
          </div>

          {myReportsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-14 w-full rounded-xl" />
            </div>
          ) : myReportsError ? (
            <ErrorState
              title={t.settings.myReportsError}
              message={myReportsError}
              onRetry={() => void loadMyReports()}
            />
          ) : myReports.length === 0 ? (
            <EmptyState
              icon={<Shield className="w-5 h-5" />}
              title={t.settings.myReportsTitle}
              description={t.settings.myReportsEmpty}
            />
          ) : (
            <div className="divide-y divide-[var(--vs-border)] border border-[var(--vs-border)] rounded-xl overflow-hidden">
              {myReports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-3.5 bg-[#F6F8FC] dark:bg-[#0B101E] space-y-1.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                      {t.profile.reportReasons[rep.reason]} ·{' '}
                      {t.safety.reportsTargetLabels[rep.targetType]}
                    </p>
                    <span className="font-semibold text-[var(--vs-accent-ink)]">
                      {t.settings.reportStatusLabels[rep.status]}
                    </span>
                  </div>
                  {(rep.targetLabel || rep.targetSnippet) && (
                    <p className="text-[#465473] dark:text-[#9FB0CF] line-clamp-2">
                      {rep.targetLabel ? `${rep.targetLabel}: ` : ''}
                      {rep.targetSnippet}
                    </p>
                  )}
                  {rep.details && (
                    <p className="text-[#687696] dark:text-[#8E9EBE]">
                      {rep.details}
                    </p>
                  )}
                  {rep.resolutionNote && (
                    <p className="p-2 rounded-lg bg-[#FFFFFF] dark:bg-[#0E1424] border border-[var(--vs-border)] text-[#0C1224] dark:text-[#F1F5FB]">
                      <span className="font-semibold">
                        {t.safety.reportsResolutionNoteLabel}:{' '}
                      </span>
                      {rep.resolutionNote}
                    </p>
                  )}
                  <p className="text-[11px] text-[#687696] dark:text-[#7081A3] tabular-nums">
                    ID: {rep.id} · {formatDate(rep.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 5: Verified Moderation Panel */}
      {activeTab === 'moderation' && staffRole.canModerate && (
        <Card padding="lg" className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[var(--vs-accent-ink)]" />
                {t.safety.moderationTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#465473] dark:text-[#9FB0CF]">
                {t.safety.moderationSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<ShieldAlert className="w-3.5 h-3.5" />}
                onClick={() => navigateToPath('/admin')}
              >
                {t.adminPanel.navLabel}
              </Button>
              <Button
                size="sm"
                variant={modSubTab === 'queue' ? 'primary' : 'secondary'}
                onClick={() => setModSubTab('queue')}
              >
                {t.safety.moderationSubTabs.queue}
              </Button>
              <Button
                size="sm"
                variant={modSubTab === 'audit' ? 'primary' : 'secondary'}
                leftIcon={<History className="w-3.5 h-3.5" />}
                onClick={() => setModSubTab('audit')}
              >
                {t.safety.moderationSubTabs.audit}
              </Button>
              {staffRole.isAdmin && (
                <Button
                  size="sm"
                  variant={modSubTab === 'roles' ? 'primary' : 'secondary'}
                  leftIcon={<UserCheck className="w-3.5 h-3.5" />}
                  onClick={() => setModSubTab('roles')}
                >
                  {t.safety.moderationSubTabs.roles}
                </Button>
              )}
            </div>
          </div>

          {modSubTab === 'queue' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full sm:w-auto sm:min-w-[360px]">
                  <Select
                    id="mod-status-filter"
                    label=""
                    ariaLabel={t.safety.moderationFilterAllStatuses}
                    value={queueStatusFilter}
                    onChange={(e) =>
                      setQueueStatusFilter(
                        e.target.value as 'all' | UserReportRecord['status']
                      )
                    }
                    options={[
                      { value: 'all', label: t.safety.moderationFilterAllStatuses },
                      { value: 'open', label: t.settings.reportStatusLabels.open },
                      {
                        value: 'reviewing',
                        label: t.settings.reportStatusLabels.reviewing,
                      },
                      {
                        value: 'resolved',
                        label: t.settings.reportStatusLabels.resolved,
                      },
                      {
                        value: 'dismissed',
                        label: t.settings.reportStatusLabels.dismissed,
                      },
                    ]}
                  />
                  <Select
                    id="mod-target-filter"
                    label=""
                    ariaLabel={t.safety.moderationFilterAllTargets}
                    value={queueTargetFilter}
                    onChange={(e) =>
                      setQueueTargetFilter(
                        e.target.value as 'all' | ReportTargetType
                      )
                    }
                    options={[
                      { value: 'all', label: t.safety.moderationFilterAllTargets },
                      { value: 'post', label: t.safety.reportsTargetLabels.post },
                      { value: 'clip', label: t.safety.reportsTargetLabels.clip },
                      { value: 'moment', label: t.safety.reportsTargetLabels.moment },
                      { value: 'poll', label: t.safety.reportsTargetLabels.poll },
                      {
                        value: 'comment',
                        label: t.safety.reportsTargetLabels.comment,
                      },
                      { value: 'user', label: t.safety.reportsTargetLabels.user },
                      {
                        value: 'message',
                        label: t.safety.reportsTargetLabels.message,
                      },
                      {
                        value: 'security',
                        label: t.safety.reportsTargetLabels.security,
                      },
                    ]}
                  />
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${queueLoading ? 'animate-spin' : ''}`}
                    />
                  }
                  onClick={() => void loadModerationQueue()}
                >
                  {t.common.refresh}
                </Button>
              </div>

              {queueLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-28 w-full rounded-xl" />
                  <Skeleton className="h-28 w-full rounded-xl" />
                </div>
              ) : queueError ? (
                <ErrorState
                  title={t.safety.moderatorAccessRequired}
                  message={queueError}
                  onRetry={() => void loadModerationQueue()}
                />
              ) : filteredQueue.length === 0 ? (
                <EmptyState
                  icon={<ShieldCheck className="w-5 h-5" />}
                  title={t.safety.moderationSubTabs.queue}
                  description={t.safety.moderationQueueEmpty}
                />
              ) : (
                <div className="space-y-3">
                  {filteredQueue.map((report) => {
                    const isInspected = inspectedReportId === report.id;
                    const previewState = previewByReportId[report.id];
                    const noteValue = notesByReportId[report.id] ?? report.resolutionNote ?? '';
                    const isContentTarget =
                      report.targetType === 'post' ||
                      report.targetType === 'clip' ||
                      report.targetType === 'moment' ||
                      report.targetType === 'poll' ||
                      report.targetType === 'comment';

                    return (
                      <div
                        key={report.id}
                        className="p-4 rounded-xl bg-[#F6F8FC] dark:bg-[#0B101E] border border-[var(--vs-border)] space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                                {t.profile.reportReasons[report.reason]}
                              </span>
                              <span className="text-[#687696] dark:text-[#8E9EBE]">
                                · {t.safety.reportsTargetLabels[report.targetType]} ({report.targetId})
                              </span>
                              {report.screeningFlag && (
                                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                                  {report.screeningFlag}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#687696] dark:text-[#7081A3] tabular-nums">
                              {formatDate(report.createdAt)} · Reporter:{' '}
                              {report.reporterId || 'unknown'}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[var(--vs-accent-ink)]">
                              {t.settings.reportStatusLabels[report.status]}
                            </span>
                            {report.targetType !== 'security' && (
                              <Button
                                size="sm"
                                variant="ghost"
                                leftIcon={<Eye className="w-3.5 h-3.5" />}
                                onClick={() => void handleInspectTarget(report)}
                              >
                                {isInspected
                                  ? t.safety.moderationInspectHideBtn
                                  : t.safety.moderationInspectBtn}
                              </Button>
                            )}
                          </div>
                        </div>

                        {(report.targetLabel || report.targetSnippet || report.details) && (
                          <div className="p-3 rounded-lg bg-[#FFFFFF] dark:bg-[#0E1424] border border-[var(--vs-border)] space-y-1 text-xs">
                            {report.targetLabel && (
                              <p className="font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                                {report.targetLabel}
                              </p>
                            )}
                            {report.targetSnippet && (
                              <p className="text-[#465473] dark:text-[#9FB0CF]">
                                {report.targetSnippet}
                              </p>
                            )}
                            {report.details && (
                              <p className="text-[#687696] dark:text-[#8E9EBE]">
                                {report.details}
                              </p>
                            )}
                          </div>
                        )}

                        {isInspected && (
                          <div className="p-3 rounded-lg bg-[#FFFFFF] dark:bg-[#0E1424] border border-[var(--vs-border)] text-xs space-y-1">
                            {previewState?.loading ? (
                              <p className="text-[#687696] dark:text-[#8E9EBE]">
                                {t.safety.moderationInspectLoading}
                              </p>
                            ) : !previewState?.data?.exists ? (
                              <p className="text-[#687696] dark:text-[#8E9EBE]">
                                {t.safety.moderationInspectUnavailable}
                              </p>
                            ) : (
                              <>
                                <p className="font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                                  {previewState.data.title ||
                                    previewState.data.authorName ||
                                    previewState.data.targetId}{' '}
                                  {previewState.data.authorHandle
                                    ? `(@${previewState.data.authorHandle})`
                                    : ''}
                                </p>
                                {previewState.data.body && (
                                  <p className="text-[#465473] dark:text-[#9FB0CF] whitespace-pre-wrap">
                                    {previewState.data.body}
                                  </p>
                                )}
                                <p className="text-[11px] text-[#687696] dark:text-[#7081A3]">
                                  Status: {previewState.data.moderationStatus || previewState.data.safetyStatus || 'active'}
                                  {previewState.data.visibility
                                    ? ` · Visibility: ${previewState.data.visibility}`
                                    : ''}
                                </p>
                              </>
                            )}
                          </div>
                        )}

                        <Textarea
                          id={`mod-note-${report.id}`}
                          label={t.safety.moderationNotesLabel}
                          placeholder={t.safety.moderationNotesPlaceholder}
                          value={noteValue}
                          onChange={(e) =>
                            setNotesByReportId((prev) => ({
                              ...prev,
                              [report.id]: e.target.value,
                            }))
                          }
                          maxLength={1000}
                        />

                        <div className="flex flex-wrap gap-2">
                          {report.status === 'open' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              isLoading={actionBusyKey === `${report.id}:reviewing`}
                              onClick={() => void handleMarkReviewing(report)}
                            >
                              {t.safety.moderationMarkReviewingBtn}
                            </Button>
                          )}
                          {isContentTarget && (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                isLoading={actionBusyKey === `${report.id}:limit`}
                                onClick={() => void handleDecision(report, 'limit')}
                              >
                                {t.safety.moderationActions.limit}
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                isLoading={actionBusyKey === `${report.id}:hide`}
                                onClick={() => void handleDecision(report, 'hide')}
                              >
                                {t.safety.moderationActions.hide}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                isLoading={actionBusyKey === `${report.id}:restore`}
                                onClick={() => void handleDecision(report, 'restore')}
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
                                isLoading={actionBusyKey === `${report.id}:warn`}
                                onClick={() => void handleDecision(report, 'warn')}
                              >
                                {t.safety.moderationActions.warn}
                              </Button>
                              {staffRole.isAdmin && (
                                <Button
                                  size="sm"
                                  variant="danger"
                                  isLoading={actionBusyKey === `${report.id}:ban`}
                                  onClick={() => void handleDecision(report, 'ban')}
                                >
                                  {t.safety.moderationActions.ban}
                                </Button>
                              )}
                            </>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            isLoading={actionBusyKey === `${report.id}:dismiss`}
                            onClick={() => void handleDecision(report, 'dismiss')}
                          >
                            {t.safety.moderationActions.dismiss}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {modSubTab === 'audit' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                  {t.safety.moderationAuditTitle}
                </h3>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${auditLoading ? 'animate-spin' : ''}`}
                    />
                  }
                  onClick={() => void loadAuditLogs()}
                >
                  {t.common.refresh}
                </Button>
              </div>
              {auditLoading ? (
                <Skeleton className="h-24 w-full rounded-xl" />
              ) : auditLogs.length === 0 ? (
                <EmptyState
                  icon={<History className="w-5 h-5" />}
                  title={t.safety.moderationAuditTitle}
                  description={t.safety.moderationAuditEmpty}
                />
              ) : (
                <div className="divide-y divide-[var(--vs-border)] border border-[var(--vs-border)] rounded-xl overflow-hidden">
                  {auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 bg-[#F6F8FC] dark:bg-[#0B101E] space-y-1 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                          {t.safety.moderationActions[log.action]} ·{' '}
                          {t.safety.reportsTargetLabels[log.targetType]} ({log.targetId})
                        </span>
                        <span className="text-[11px] text-[#687696] dark:text-[#7081A3] tabular-nums">
                          {formatDate(log.createdAt)}
                        </span>
                      </div>
                      {log.notes && (
                        <p className="text-[#465473] dark:text-[#9FB0CF]">
                          {log.notes}
                        </p>
                      )}
                      <p className="text-[11px] text-[#687696] dark:text-[#7081A3]">
                        {format(t.safety.moderationAuditByLabel, {
                          uid: log.moderatorId,
                        })}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {modSubTab === 'roles' && (
            <div className="space-y-4">
              {!staffRole.isAdmin ? (
                <p className="text-xs text-[#687696] dark:text-[#8E9EBE]">
                  {t.safety.rolesAdminNotice}
                </p>
              ) : (
                <>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                      {t.safety.rolesTitle}
                    </h3>
                    <p className="text-xs text-[#465473] dark:text-[#9FB0CF]">
                      {t.safety.rolesDesc}
                    </p>
                  </div>

                  <form
                    onSubmit={handleGrantModerator}
                    className="flex flex-col sm:flex-row sm:items-end gap-3"
                  >
                    <div className="flex-1">
                      <Input
                        id="mod-role-grant-input"
                        label={t.safety.rolesHandleLabel}
                        placeholder={t.safety.rolesHandlePlaceholder}
                        value={grantIdentifier}
                        onChange={(e) => setGrantIdentifier(e.target.value)}
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="primary"
                      leftIcon={<UserPlus className="w-4 h-4" />}
                      isLoading={grantLoading}
                    >
                      {t.safety.rolesGrantBtn}
                    </Button>
                  </form>

                  {grantError && (
                    <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
                      {grantError}
                    </p>
                  )}

                  {modsLoading ? (
                    <Skeleton className="h-16 w-full rounded-xl" />
                  ) : moderators.length === 0 ? (
                    <EmptyState
                      icon={<UserCheck className="w-5 h-5" />}
                      title={t.safety.rolesTitle}
                      description={t.safety.rolesEmpty}
                    />
                  ) : (
                    <div className="divide-y divide-[var(--vs-border)] border border-[var(--vs-border)] rounded-xl overflow-hidden">
                      {moderators.map((mod) => (
                        <div
                          key={mod.uid}
                          className="p-3 bg-[#F6F8FC] dark:bg-[#0B101E] flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0C1224] dark:text-[#F1F5FB] truncate">
                              {mod.displayName || mod.handle} (@{mod.handle})
                            </p>
                            <p className="text-[11px] text-[#687696] dark:text-[#7081A3] truncate">
                              UID: {mod.uid} · {formatDate(mod.createdAt)}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="danger"
                            leftIcon={<UserMinus className="w-3.5 h-3.5" />}
                            isLoading={actionBusyKey === `revoke:${mod.uid}`}
                            onClick={() => void handleRevokeModerator(mod.uid)}
                          >
                            {t.safety.rolesRevokeBtn}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </Card>
      )}

      <ReportModal
        isOpen={securityModalOpen}
        onClose={() => setSecurityModalOpen(false)}
        targetType="security"
        targetId="platform_security"
        targetLabel="Vibely Security"
        defaultReason="security_issue"
      />
    </div>
  );
}
