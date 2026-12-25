import process from 'node:process';
import {
  getFirestoreDoc,
  type FirestoreConfig,
} from './firestoreRest.ts';

export type StripePayoutMode = 'direct' | 'connect';

export interface StripeServerConfig {
  secretKey: string;
  webhookSecret: string;
  configured: boolean;
  webhookConfigured: boolean;
  livemode: boolean;
  envDestinationAccountId: string;
  envPlatformFeePercent: number;
  missingEnvVars: string[];
}

export interface EffectiveStripePayoutRouting {
  mode: StripePayoutMode;
  source: 'env' | 'admin_config' | 'default';
  destinationAccountId?: string;
  applicationFeePercent: number;
  updatedAt?: string;
}

export interface StripeExternalBankSummary {
  id: string;
  object: 'bank_account' | 'card';
  bankName?: string;
  currency: string;
  country?: string;
  last4: string;
  defaultForCurrency: boolean;
  status?: string;
}

export interface StripeConnectAccountSummary {
  id: string;
  type?: string;
  email?: string;
  displayName?: string;
  country?: string;
  defaultCurrency?: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  externalAccounts: StripeExternalBankSummary[];
}

export interface StripeWebhookEndpointSummary {
  id: string;
  url: string;
  status: string;
  enabledEvents: string[];
}

export interface StripeLiveDiagnostics {
  configured: boolean;
  webhookConfigured: boolean;
  livemode: boolean;
  expectedWebhookUrl: string;
  webhookRegistered: boolean;
  webhookEndpoints: StripeWebhookEndpointSummary[];
  platformAccount: StripeConnectAccountSummary | null;
  balance: {
    available: Array<{ amount: number; currency: string }>;
    pending: Array<{ amount: number; currency: string }>;
  } | null;
  recentPayouts: Array<{
    id: string;
    amount: number;
    currency: string;
    status: string;
    arrivalDate: string;
    method?: string;
  }>;
  routing: EffectiveStripePayoutRouting;
  connectedDestinationAccount: StripeConnectAccountSummary | null;
  diagnosticsError?: string;
}

export const STRIPE_ACCOUNT_ID_REGEX = /^acct_[a-zA-Z0-9]{8,64}$/;

export const REQUIRED_STRIPE_WEBHOOK_EVENTS = [
  'checkout.session.completed',
  'invoice.paid',
  'invoice.payment_failed',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.trial_will_end',
] as const;

export function getStripeServerConfig(): StripeServerConfig {
  const secretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
  const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  const rawDest = (process.env.STRIPE_DESTINATION_ACCOUNT_ID || '').trim();
  const envDestinationAccountId = STRIPE_ACCOUNT_ID_REGEX.test(rawDest) ? rawDest : '';
  const rawFee = Number(process.env.STRIPE_PLATFORM_FEE_PERCENT || 0);
  const envPlatformFeePercent =
    Number.isFinite(rawFee) && rawFee >= 0 && rawFee <= 50 ? Math.round(rawFee) : 0;

  const missingEnvVars: string[] = [];
  if (!secretKey) missingEnvVars.push('STRIPE_SECRET_KEY');
  if (!webhookSecret) missingEnvVars.push('STRIPE_WEBHOOK_SECRET');

  return {
    secretKey,
    webhookSecret,
    configured: Boolean(secretKey),
    webhookConfigured: Boolean(webhookSecret),
    livemode: secretKey.startsWith('sk_live_') || secretKey.startsWith('rk_live_'),
    envDestinationAccountId,
    envPlatformFeePercent,
    missingEnvVars,
  };
}

export async function stripeApiRequest<T = Record<string, unknown>>(params: {
  secretKey: string;
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  formParams?: URLSearchParams;
}): Promise<{ ok: boolean; status: number; data: T & { error?: { message?: string; code?: string; type?: string } } }> {
  const url = `https://api.stripe.com/v1${params.path.startsWith('/') ? params.path : `/${params.path}`}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${params.secretKey}`,
  };
  const init: RequestInit = {
    method: params.method,
    headers,
  };
  if (params.formParams && params.method === 'POST') {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    init.body = params.formParams.toString();
  }

  const res = await fetch(url, init);
  const data = (await res.json().catch(() => ({}))) as T & {
    error?: { message?: string; code?: string; type?: string };
  };
  return { ok: res.ok, status: res.status, data };
}

export async function resolveEffectivePayoutRouting(
  config: FirestoreConfig,
  idToken: string
): Promise<EffectiveStripePayoutRouting> {
  const stripeCfg = getStripeServerConfig();
  if (stripeCfg.envDestinationAccountId) {
    return {
      mode: 'connect',
      source: 'env',
      destinationAccountId: stripeCfg.envDestinationAccountId,
      applicationFeePercent: stripeCfg.envPlatformFeePercent,
    };
  }

  const doc = await getFirestoreDoc(config, idToken, 'premiumConfig', 'stripe').catch(() => null);
  if (doc?.data) {
    const mode = doc.data.mode === 'connect' ? 'connect' : 'direct';
    const rawDest =
      typeof doc.data.destinationAccountId === 'string'
        ? doc.data.destinationAccountId.trim()
        : '';
    const rawFee = Number(doc.data.applicationFeePercent || 0);
    const fee =
      Number.isFinite(rawFee) && rawFee >= 0 && rawFee <= 50 ? Math.round(rawFee) : 0;
    if (mode === 'connect' && STRIPE_ACCOUNT_ID_REGEX.test(rawDest)) {
      return {
        mode: 'connect',
        source: 'admin_config',
        destinationAccountId: rawDest,
        applicationFeePercent: fee,
        updatedAt: typeof doc.data.updatedAt === 'string' ? doc.data.updatedAt : undefined,
      };
    }
    return {
      mode: 'direct',
      source: 'admin_config',
      applicationFeePercent: 0,
      updatedAt: typeof doc.data.updatedAt === 'string' ? doc.data.updatedAt : undefined,
    };
  }

  return {
    mode: 'direct',
    source: 'default',
    applicationFeePercent: 0,
  };
}

interface RawStripeAccount {
  id?: string;
  type?: string;
  email?: string;
  country?: string;
  default_currency?: string;
  charges_enabled?: boolean;
  payouts_enabled?: boolean;
  details_submitted?: boolean;
  business_profile?: { name?: string };
  settings?: { dashboard?: { display_name?: string } };
  external_accounts?: {
    data?: Array<{
      id?: string;
      object?: string;
      bank_name?: string;
      brand?: string;
      currency?: string;
      country?: string;
      last4?: string;
      default_for_currency?: boolean;
      status?: string;
    }>;
  };
}

function mapStripeAccount(raw: RawStripeAccount | undefined | null): StripeConnectAccountSummary | null {
  if (!raw?.id) return null;
  const externalRaw = Array.isArray(raw.external_accounts?.data)
    ? raw.external_accounts!.data!
    : [];
  const externalAccounts: StripeExternalBankSummary[] = externalRaw
    .filter((item) => Boolean(item?.id && item?.last4))
    .map((item) => ({
      id: String(item.id),
      object: item.object === 'card' ? 'card' : 'bank_account',
      bankName: item.bank_name || item.brand || undefined,
      currency: String(item.currency || 'pln').toUpperCase(),
      country: item.country || undefined,
      last4: String(item.last4 || '0000'),
      defaultForCurrency: Boolean(item.default_for_currency),
      status: item.status || undefined,
    }));

  return {
    id: raw.id,
    type: raw.type,
    email: raw.email || undefined,
    displayName:
      raw.business_profile?.name ||
      raw.settings?.dashboard?.display_name ||
      undefined,
    country: raw.country || undefined,
    defaultCurrency: raw.default_currency
      ? raw.default_currency.toUpperCase()
      : undefined,
    chargesEnabled: Boolean(raw.charges_enabled),
    payoutsEnabled: Boolean(raw.payouts_enabled),
    detailsSubmitted: Boolean(raw.details_submitted),
    externalAccounts,
  };
}

export async function fetchStripeAccountSummary(
  secretKey: string,
  accountId?: string
): Promise<{ account: StripeConnectAccountSummary | null; error?: string }> {
  const path = accountId
    ? `/accounts/${encodeURIComponent(accountId)}`
    : '/account';
  const res = await stripeApiRequest<RawStripeAccount>({
    secretKey,
    method: 'GET',
    path,
  });
  if (!res.ok) {
    return {
      account: null,
      error: res.data.error?.message || `Stripe account lookup failed (${res.status})`,
    };
  }
  return { account: mapStripeAccount(res.data) };
}

export async function getStripeLiveDiagnostics(params: {
  config: FirestoreConfig;
  idToken: string;
  expectedWebhookUrl: string;
}): Promise<StripeLiveDiagnostics> {
  const stripeCfg = getStripeServerConfig();
  const routing = await resolveEffectivePayoutRouting(params.config, params.idToken);

  if (!stripeCfg.configured) {
    return {
      configured: false,
      webhookConfigured: stripeCfg.webhookConfigured,
      livemode: false,
      expectedWebhookUrl: params.expectedWebhookUrl,
      webhookRegistered: false,
      webhookEndpoints: [],
      platformAccount: null,
      balance: null,
      recentPayouts: [],
      routing,
      connectedDestinationAccount: null,
    };
  }

  const [accountRes, balanceRes, payoutsRes, webhooksRes, destRes] = await Promise.all([
    fetchStripeAccountSummary(stripeCfg.secretKey),
    stripeApiRequest<{
      available?: Array<{ amount: number; currency: string }>;
      pending?: Array<{ amount: number; currency: string }>;
    }>({
      secretKey: stripeCfg.secretKey,
      method: 'GET',
      path: '/balance',
    }).catch(() => null),
    stripeApiRequest<{
      data?: Array<{
        id: string;
        amount: number;
        currency: string;
        status: string;
        arrival_date: number;
        method?: string;
      }>;
    }>({
      secretKey: stripeCfg.secretKey,
      method: 'GET',
      path: '/payouts?limit=5',
    }).catch(() => null),
    stripeApiRequest<{
      data?: Array<{
        id: string;
        url: string;
        status: string;
        enabled_events?: string[];
      }>;
    }>({
      secretKey: stripeCfg.secretKey,
      method: 'GET',
      path: '/webhook_endpoints?limit=20',
    }).catch(() => null),
    routing.mode === 'connect' && routing.destinationAccountId
      ? fetchStripeAccountSummary(stripeCfg.secretKey, routing.destinationAccountId)
      : Promise.resolve(null),
  ]);

  const webhookEndpoints: StripeWebhookEndpointSummary[] = (
    webhooksRes?.ok && Array.isArray(webhooksRes.data.data) ? webhooksRes.data.data : []
  ).map((w) => ({
    id: String(w.id || ''),
    url: String(w.url || ''),
    status: String(w.status || 'enabled'),
    enabledEvents: Array.isArray(w.enabled_events) ? w.enabled_events : [],
  }));

  const normalizedExpected = params.expectedWebhookUrl.replace(/\/+$/, '');
  const webhookRegistered = webhookEndpoints.some(
    (w) => w.url.replace(/\/+$/, '') === normalizedExpected && w.status === 'enabled'
  );

  const balance =
    balanceRes?.ok
      ? {
          available: (balanceRes.data.available ?? []).map((b) => ({
            amount: Number(b.amount || 0),
            currency: String(b.currency || 'pln').toUpperCase(),
          })),
          pending: (balanceRes.data.pending ?? []).map((b) => ({
            amount: Number(b.amount || 0),
            currency: String(b.currency || 'pln').toUpperCase(),
          })),
        }
      : null;

  const recentPayouts =
    payoutsRes?.ok && Array.isArray(payoutsRes.data.data)
      ? payoutsRes.data.data.map((p) => ({
          id: String(p.id),
          amount: Number(p.amount || 0),
          currency: String(p.currency || 'pln').toUpperCase(),
          status: String(p.status || 'pending'),
          arrivalDate: p.arrival_date
            ? new Date(p.arrival_date * 1000).toISOString()
            : new Date().toISOString(),
          method: p.method,
        }))
      : [];

  return {
    configured: true,
    webhookConfigured: stripeCfg.webhookConfigured,
    livemode: stripeCfg.livemode,
    expectedWebhookUrl: params.expectedWebhookUrl,
    webhookRegistered,
    webhookEndpoints,
    platformAccount: accountRes.account,
    balance,
    recentPayouts,
    routing,
    connectedDestinationAccount: destRes?.account ?? null,
    diagnosticsError: accountRes.error || destRes?.error || undefined,
  };
}
