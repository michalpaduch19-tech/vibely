import { auth } from '../firebase/client';
import type {
  AdminAccountDossier,
  AdminAccountSummary,
  AdminContentItem,
  AdminDashboardSummary,
  AdminGrantPremiumInput,
  AdminLogRecord,
  AdminPremiumOverview,
  AdminSessionInfo,
  AdminTargetPreview,
  ModerationActionRecord,
  ModerationActionType,
  ModerationStatus,
  ModeratorRoleRecord,
  PremiumCatalogItem,
  ReportReason,
  ReportTargetType,
  StripeLiveDiagnostics,
  UserReportRecord,
  UserSafetyStatus,
} from '../../types/vibe';

export class AdminApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'ADMIN_API_ERROR') {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.code = code;
  }
}

async function getVerifiedToken(): Promise<string> {
  if (!auth?.currentUser) {
    throw new AdminApiError('Authentication required.', 401, 'UNAUTHENTICATED');
  }
  return auth.currentUser.getIdToken();
}

async function adminRequest<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'DELETE';
    body?: Record<string, unknown>;
  }
): Promise<T> {
  const token = await getVerifiedToken();
  const res = await fetch(`/api/admin${path}`, {
    method: options?.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options?.body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(options?.body ? { body: JSON.stringify(options.body) } : {}),
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = { error: text };
    }
  }

  if (!res.ok) {
    throw new AdminApiError(
      String(parsed.error || `Request failed (${res.status})`),
      res.status,
      String(parsed.code || 'ADMIN_API_ERROR')
    );
  }

  return parsed as unknown as T;
}

export async function fetchAdminSession(): Promise<AdminSessionInfo> {
  return adminRequest<AdminSessionInfo>('/session');
}

export async function fetchAdminDashboard(): Promise<AdminDashboardSummary> {
  return adminRequest<AdminDashboardSummary>('/dashboard');
}

export interface AdminReportsFilter {
  status?: 'all' | UserReportRecord['status'];
  targetType?: 'all' | ReportTargetType;
  reason?: 'all' | ReportReason;
  search?: string;
  sort?: 'newest' | 'oldest' | 'open_first';
}

export async function fetchAdminReports(
  filters: AdminReportsFilter = {}
): Promise<{ reports: UserReportRecord[]; totalCount: number }> {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.targetType) params.set('targetType', filters.targetType);
  if (filters.reason) params.set('reason', filters.reason);
  if (filters.search) params.set('search', filters.search);
  if (filters.sort) params.set('sort', filters.sort);
  const qs = params.toString();
  return adminRequest<{ reports: UserReportRecord[]; totalCount: number }>(
    `/reports${qs ? `?${qs}` : ''}`
  );
}

export async function fetchAdminTargetPreview(
  targetType: ReportTargetType,
  targetId: string,
  reportId?: string
): Promise<AdminTargetPreview> {
  const params = new URLSearchParams({
    targetType,
    targetId,
  });
  if (reportId) params.set('reportId', reportId);
  return adminRequest<AdminTargetPreview>(`/target-preview?${params.toString()}`);
}

export async function updateAdminReportStatus(
  reportId: string,
  status: UserReportRecord['status'],
  note?: string
): Promise<void> {
  await adminRequest(`/reports/${encodeURIComponent(reportId)}/status`, {
    method: 'POST',
    body: { status, note },
  });
}

export async function executeAdminModeration(params: {
  reportId?: string;
  targetType: ReportTargetType;
  targetId: string;
  action: ModerationActionType;
  notes: string;
  targetAuthorId?: string;
}): Promise<ModerationActionRecord> {
  const data = await adminRequest<{ record: ModerationActionRecord }>(
    '/moderate',
    {
      method: 'POST',
      body: params,
    }
  );
  return data.record;
}

export async function deleteReportedContentByPolicy(params: {
  reportId?: string;
  targetType: Exclude<ReportTargetType, 'user' | 'security'>;
  targetId: string;
  reason: string;
  targetAuthorId?: string;
}): Promise<{ ok: boolean; deletedCollection: string; targetId: string }> {
  return adminRequest('/content/delete', {
    method: 'POST',
    body: params,
  });
}

export async function fetchAdminAccounts(filters?: {
  search?: string;
  safetyStatus?: 'all' | UserSafetyStatus;
}): Promise<AdminAccountSummary[]> {
  const params = new URLSearchParams();
  if (filters?.search) params.set('search', filters.search);
  if (filters?.safetyStatus) params.set('safetyStatus', filters.safetyStatus);
  const qs = params.toString();
  const data = await adminRequest<{ accounts: AdminAccountSummary[] }>(
    `/accounts${qs ? `?${qs}` : ''}`
  );
  return data.accounts;
}

export async function applyAccountRestriction(params: {
  targetUserId: string;
  action: 'warn' | 'restrict' | 'ban' | 'unban' | 'restore';
  reason: string;
  reportId?: string;
}): Promise<{ ok: boolean; targetUserId: string; safetyStatus: UserSafetyStatus }> {
  return adminRequest('/accounts/restrict', {
    method: 'POST',
    body: params,
  });
}

export async function fetchAdminAuditLogs(): Promise<{
  moderationLogs: ModerationActionRecord[];
  adminLogs: AdminLogRecord[];
  adminLogsRestricted: boolean;
}> {
  return adminRequest('/logs');
}

export async function fetchAdminRoles(): Promise<{
  moderators: ModeratorRoleRecord[];
  admins: ModeratorRoleRecord[];
}> {
  return adminRequest('/roles');
}

export async function grantStaffRole(
  role: 'moderator' | 'admin',
  identifier: string
): Promise<ModeratorRoleRecord> {
  const endpoint = role === 'admin' ? '/roles/admins' : '/roles/moderators';
  const data = await adminRequest<{ role: ModeratorRoleRecord }>(endpoint, {
    method: 'POST',
    body: { identifier },
  });
  return data.role;
}

export async function revokeStaffRole(
  role: 'moderator' | 'admin',
  uid: string
): Promise<void> {
  const endpoint =
    role === 'admin'
      ? `/roles/admins/${encodeURIComponent(uid)}`
      : `/roles/moderators/${encodeURIComponent(uid)}`;
  await adminRequest(endpoint, { method: 'DELETE' });
}

export async function bulkUpdateAdminReportStatus(
  reportIds: string[],
  status: UserReportRecord['status'],
  note?: string
): Promise<{ ok: boolean; updatedCount: number; reportIds: string[] }> {
  return adminRequest('/reports/bulk-status', {
    method: 'POST',
    body: { reportIds, status, note },
  });
}

export async function fetchAdminContent(filters?: {
  type?: 'all' | 'post' | 'clip' | 'moment' | 'comment';
  status?: 'all' | ModerationStatus;
  search?: string;
}): Promise<AdminContentItem[]> {
  const params = new URLSearchParams();
  if (filters?.type) params.set('type', filters.type);
  if (filters?.status) params.set('status', filters.status);
  if (filters?.search) params.set('search', filters.search);
  const qs = params.toString();
  const data = await adminRequest<{ items: AdminContentItem[] }>(
    `/content${qs ? `?${qs}` : ''}`
  );
  return data.items;
}

export async function fetchAdminAccountDossier(
  uid: string
): Promise<AdminAccountDossier> {
  return adminRequest<AdminAccountDossier>(
    `/accounts/${encodeURIComponent(uid)}/dossier`
  );
}

export async function bulkModerateAdminContent(params: {
  items: Array<{
    targetType: 'post' | 'clip' | 'moment' | 'comment';
    targetId: string;
  }>;
  action: 'limit' | 'hide' | 'restore';
  reason?: string;
}): Promise<{
  ok: boolean;
  updatedCount: number;
  keys: string[];
  action: 'limit' | 'hide' | 'restore';
}> {
  return adminRequest('/content/bulk', {
    method: 'POST',
    body: params,
  });
}

export async function fetchAdminPremiumOverview(): Promise<AdminPremiumOverview> {
  return adminRequest<AdminPremiumOverview>('/premium/overview');
}

export async function grantAdminTestPremium(
  input: AdminGrantPremiumInput
): Promise<{
  ok: boolean;
  targetUid: string;
  handle: string;
  durationDays: number;
}> {
  return adminRequest('/premium/grant-test', {
    method: 'POST',
    body: {
      targetIdentifier: input.targetIdentifier,
      durationDays: input.durationDays,
      ...(input.planId ? { planId: input.planId } : {}),
      reason: input.reason,
    },
  });
}

export async function saveAdminPremiumCatalogItem(input: {
  id?: string;
  category: PremiumCatalogItem['category'];
  name: string;
  description: string;
  primaryHex: string;
  secondaryHex?: string;
  previewImageUrl?: string;
  active: boolean;
}): Promise<{ ok: boolean; item: PremiumCatalogItem }> {
  return adminRequest('/premium/catalog', {
    method: 'POST',
    body: input,
  });
}

export async function sendAdminTrialEndingReminders(): Promise<{
  ok: boolean;
  scannedCount: number;
  eligibleCount: number;
  sentCount: number;
  skippedCount: number;
  alreadySentCount: number;
}> {
  return adminRequest('/premium/send-trial-reminders', {
    method: 'POST',
  });
}

export async function fetchAdminStripeDiagnostics(): Promise<StripeLiveDiagnostics> {
  return adminRequest<StripeLiveDiagnostics>('/premium/stripe-connect/status');
}

export async function startAdminStripeConnectOnboarding(input: {
  accountId?: string;
  email?: string;
  country?: string;
  applicationFeePercent?: number;
}): Promise<{ ok: boolean; accountId: string; onboardingUrl: string }> {
  return adminRequest('/premium/stripe-connect/onboard', {
    method: 'POST',
    body: input,
  });
}

export async function updateAdminStripePayoutRouting(input: {
  mode: 'direct' | 'connect';
  destinationAccountId?: string;
  applicationFeePercent?: number;
}): Promise<{ ok: boolean; diagnostics: StripeLiveDiagnostics }> {
  return adminRequest('/premium/stripe-connect/routing', {
    method: 'POST',
    body: input,
  });
}

export async function setupAdminStripeWebhook(): Promise<{
  ok: boolean;
  alreadyExists: boolean;
  endpointId: string;
  url: string;
  createdSecret?: string;
}> {
  return adminRequest('/premium/stripe-connect/webhook-setup', {
    method: 'POST',
  });
}

export interface AdminMailRecord {
  id: string;
  to: string[];
  cc: string[];
  bcc: string[];
  replyTo?: string;
  from?: string;
  subject: string;
  text: string;
  hasHtml: boolean;
  status: 'queued' | 'sent' | 'skipped_unconfigured' | 'failed';
  provider: string;
  providerMessageId?: string;
  errorMessage?: string;
  source: 'admin_panel' | 'console';
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminMailOverview {
  providerStatus: {
    configured: boolean;
    provider: 'resend' | 'smtp' | 'none';
    fromAddress: string;
    missingEnvVars: string[];
  };
  counts: {
    total: number;
    queued: number;
    sent: number;
    failed: number;
    skipped: number;
    fromConsole: number;
  };
  items: AdminMailRecord[];
}

export async function fetchAdminMailOverview(): Promise<AdminMailOverview> {
  return adminRequest<AdminMailOverview>('/mail');
}

export async function sendAdminCustomEmail(input: {
  to: string;
  cc?: string;
  bcc?: string;
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
  useBrandedTemplate: boolean;
  queueOnly?: boolean;
}): Promise<{
  ok: boolean;
  id: string;
  status: 'queued' | 'sent' | 'skipped_unconfigured' | 'failed';
  provider: string;
  providerMessageId?: string;
  errorMessage?: string;
  to: string[];
  subject: string;
}> {
  return adminRequest('/mail/send', {
    method: 'POST',
    body: input,
  });
}

export async function processAdminMailQueue(): Promise<{
  ok: boolean;
  scanned: number;
  sent: number;
  failed: number;
  skipped: number;
}> {
  return adminRequest('/mail/process-queue', {
    method: 'POST',
  });
}

export async function deleteAdminMailRecord(mailId: string): Promise<{ ok: boolean; id: string }> {
  return adminRequest(`/mail/${encodeURIComponent(mailId)}`, {
    method: 'DELETE',
  });
}

