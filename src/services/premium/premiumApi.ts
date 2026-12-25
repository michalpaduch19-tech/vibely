import { auth } from '../firebase/client';
import {
  PremiumCatalogItem,
  PremiumEmailLogRecord,
  PremiumPaymentConfig,
  PremiumPlanId,
  PremiumSubscriptionRecord,
} from '../../types/vibe';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required');
  }
  const token = await currentUser.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function fetchPremiumPaymentConfig(): Promise<PremiumPaymentConfig> {
  const res = await fetch('/api/premium/config', {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    throw new Error('Unable to load payment configuration');
  }
  return (await res.json()) as PremiumPaymentConfig;
}

export async function createPremiumCheckoutSession(planId: PremiumPlanId): Promise<{
  configured: boolean;
  sessionId?: string;
  url?: string;
  trialDays?: number;
  payoutMode?: 'direct' | 'connect';
  error?: string;
  code?: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/premium/create-checkout-session', {
    method: 'POST',
    headers,
    body: JSON.stringify({ planId }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    configured?: boolean;
    sessionId?: string;
    url?: string;
    trialDays?: number;
    payoutMode?: 'direct' | 'connect';
    error?: string;
    code?: string;
  };
  if (!res.ok) {
    return {
      configured: payload.configured !== false && res.status !== 503,
      error: payload.error || `Checkout error (${res.status})`,
      code: payload.code,
    };
  }
  return {
    configured: true,
    sessionId: payload.sessionId,
    url: payload.url,
    trialDays: typeof payload.trialDays === 'number' ? payload.trialDays : undefined,
    payoutMode:
      payload.payoutMode === 'connect' || payload.payoutMode === 'direct'
        ? payload.payoutMode
        : undefined,
  };
}

export async function openStripeBillingPortalApi(): Promise<{ url: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/premium/customer-portal', {
    method: 'POST',
    headers,
  });
  const payload = (await res.json().catch(() => ({}))) as {
    url?: string;
    error?: string;
  };
  if (!res.ok || !payload.url) {
    throw new Error(
      payload.error || 'Nie udało się otworzyć portalu rozliczeń Stripe.'
    );
  }
  return { url: payload.url };
}

export async function verifyPremiumCheckoutSession(sessionId: string): Promise<{
  activated: boolean;
  alreadyProcessed?: boolean;
  subscription?: PremiumSubscriptionRecord;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/premium/verify-session', {
    method: 'POST',
    headers,
    body: JSON.stringify({ sessionId }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    activated?: boolean;
    alreadyProcessed?: boolean;
    subscription?: PremiumSubscriptionRecord;
    error?: string;
  };
  if (!res.ok || !payload.activated) {
    throw new Error(payload.error || 'Failed to verify checkout payment');
  }
  return {
    activated: true,
    alreadyProcessed: payload.alreadyProcessed,
    subscription: payload.subscription,
  };
}

export async function cancelPremiumSubscriptionApi(): Promise<{
  cancelled: boolean;
  status: 'cancelled';
  expiresAt?: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/premium/cancel-subscription', {
    method: 'POST',
    headers,
  });
  const payload = (await res.json().catch(() => ({}))) as {
    cancelled?: boolean;
    status?: 'cancelled';
    expiresAt?: string;
    error?: string;
  };
  if (!res.ok || !payload.cancelled) {
    throw new Error(payload.error || 'Failed to cancel subscription');
  }
  return {
    cancelled: true,
    status: 'cancelled',
    expiresAt: payload.expiresAt,
  };
}

export async function syncPremiumStripeStatus(): Promise<{
  synced: boolean;
  renewed?: boolean;
  status?: string;
  expiresAt?: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/premium/sync-status', {
    method: 'POST',
    headers,
  });
  const payload = (await res.json().catch(() => ({}))) as {
    synced?: boolean;
    renewed?: boolean;
    status?: string;
    expiresAt?: string;
  };
  if (!res.ok) {
    return { synced: false };
  }
  return {
    synced: payload.synced !== false,
    renewed: payload.renewed,
    status: payload.status,
    expiresAt: payload.expiresAt,
  };
}

export async function fetchPremiumCatalogApi(): Promise<PremiumCatalogItem[]> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/premium/catalog', {
    method: 'GET',
    headers,
  });
  if (!res.ok) {
    return [];
  }
  const payload = (await res.json().catch(() => ({}))) as {
    items?: PremiumCatalogItem[];
  };
  return Array.isArray(payload.items) ? payload.items : [];
}

export async function startPremiumTrialApi(): Promise<{
  activated: boolean;
  trialDays: number;
  subscription?: PremiumSubscriptionRecord;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/premium/start-trial', {
    method: 'POST',
    headers,
  });
  const payload = (await res.json().catch(() => ({}))) as {
    activated?: boolean;
    trialDays?: number;
    subscription?: PremiumSubscriptionRecord;
    error?: string;
    code?: string;
  };
  if (!res.ok || !payload.activated) {
    throw new Error(payload.error || 'Nie udało się uruchomić 7-dniowego okresu próbnego.');
  }
  return {
    activated: true,
    trialDays: typeof payload.trialDays === 'number' ? payload.trialDays : 7,
    subscription: payload.subscription,
  };
}

export interface PremiumTrialEligibility {
  trialEligible: boolean;
  trialDays: number;
  reason: 'eligible' | 'already_used' | 'existing_subscription' | 'account_not_new';
  accountAgeDays: number | null;
}

export async function fetchPremiumTrialEligibilityApi(): Promise<PremiumTrialEligibility> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/premium/trial-eligibility', {
    method: 'GET',
    headers,
  });
  if (!res.ok) {
    return {
      trialEligible: false,
      trialDays: 0,
      reason: 'account_not_new',
      accountAgeDays: null,
    };
  }
  const payload = (await res.json().catch(() => ({}))) as Partial<PremiumTrialEligibility>;
  return {
    trialEligible: payload.trialEligible === true,
    trialDays: typeof payload.trialDays === 'number' ? payload.trialDays : 0,
    reason: payload.reason ?? 'account_not_new',
    accountAgeDays:
      typeof payload.accountAgeDays === 'number' ? payload.accountAgeDays : null,
  };
}

export async function checkPremiumTrialEmailReminderApi(): Promise<{
  checked: boolean;
  eligible?: boolean;
  alreadySent?: boolean;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/premium/check-trial-reminder', {
    method: 'POST',
    headers,
  });
  if (!res.ok) {
    return { checked: false };
  }
  return (await res.json().catch(() => ({ checked: true }))) as {
    checked: boolean;
    eligible?: boolean;
    alreadySent?: boolean;
  };
}

export async function sendPremiumTestEmailApi(): Promise<{
  ok: boolean;
  emailConfig?: {
    configured: boolean;
    provider: 'resend' | 'smtp' | 'none';
    missingEnvVars: string[];
  };
  result?: {
    status: 'sent' | 'skipped_unconfigured' | 'failed';
    provider: 'resend' | 'smtp' | 'none';
    subject: string;
    recipientMasked: string;
    errorMessage?: string;
  } | null;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/premium/test-email', {
    method: 'POST',
    headers,
  });
  const payload = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    emailConfig?: {
      configured: boolean;
      provider: 'resend' | 'smtp' | 'none';
      missingEnvVars: string[];
    };
    result?: {
      status: 'sent' | 'skipped_unconfigured' | 'failed';
      provider: 'resend' | 'smtp' | 'none';
      subject: string;
      recipientMasked: string;
      errorMessage?: string;
    } | null;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(payload.error || 'Nie udało się wysłać testowego e-maila.');
  }
  return {
    ok: Boolean(payload.ok),
    emailConfig: payload.emailConfig,
    result: payload.result,
  };
}

export async function fetchPremiumEmailLogsApi(): Promise<{
  emailConfig?: {
    configured: boolean;
    provider: 'resend' | 'smtp' | 'none';
    missingEnvVars: string[];
  };
  logs: PremiumEmailLogRecord[];
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/premium/email-logs', {
    method: 'GET',
    headers,
  });
  if (!res.ok) {
    return { logs: [] };
  }
  const payload = (await res.json().catch(() => ({}))) as {
    emailConfig?: {
      configured: boolean;
      provider: 'resend' | 'smtp' | 'none';
      missingEnvVars: string[];
    };
    logs?: PremiumEmailLogRecord[];
  };
  return {
    emailConfig: payload.emailConfig,
    logs: Array.isArray(payload.logs) ? payload.logs : [],
  };
}
