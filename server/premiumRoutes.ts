import crypto from 'node:crypto';
import process from 'node:process';
import type { Request, Response } from 'express';
import { Router } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import {
  commitFirestoreWrites,
  FirestoreRestError,
  getFirestoreDoc,
  getFullDocumentName,
  runFirestoreQuery,
  toFirestoreFields,
  type FirestoreConfig,
  type FirestoreWrite,
} from './firestoreRest.ts';
import {
  buildPremiumEmailLogWrite,
  getEmailProviderConfig,
  sendPremiumTransactionalEmail,
  type PremiumEmailEventType,
  type PremiumEmailSendResult,
} from './emailService.ts';
import {
  fetchStripeAccountSummary,
  getStripeServerConfig,
  resolveEffectivePayoutRouting,
} from './stripeService.ts';

type PremiumPlanId = 'monthly' | 'quarterly' | 'yearly';

interface PlanSpec {
  id: PremiumPlanId;
  durationDays: number;
  amountGrosze: number;
  priceFormattedPln: string;
  savingsPercent?: number;
  recommended?: boolean;
  labelPl: string;
  labelEn: string;
}

const PREMIUM_TRIAL_DAYS = 7;
const NEW_ACCOUNT_TRIAL_MAX_AGE_DAYS = 7;

const PREMIUM_PLAN_SPECS: Record<PremiumPlanId, PlanSpec> = {
  monthly: {
    id: 'monthly',
    durationDays: 30,
    amountGrosze: 50,
    priceFormattedPln: '0,50 zł',
    recommended: true,
    labelPl: 'Vibely Premium · Plan Miesięczny',
    labelEn: 'Vibely Premium · Monthly Plan',
  },
  quarterly: {
    id: 'quarterly',
    durationDays: 90,
    amountGrosze: 2099,
    priceFormattedPln: '20,99 zł',
    labelPl: 'Vibely Premium · Plan 3 Miesiące',
    labelEn: 'Vibely Premium · 3-Month Plan',
  },
  yearly: {
    id: 'yearly',
    durationDays: 365,
    amountGrosze: 8000,
    priceFormattedPln: '80,00 zł',
    labelPl: 'Vibely Premium · Plan Roczny',
    labelEn: 'Vibely Premium · Yearly Plan',
  },
};

const STRIPE_SESSION_ID_REGEX = /^cs_(test|live)_[a-zA-Z0-9]{16,128}$/;

const STRIPE_EUROPE_LOCALES = new Set([
  'bg', 'cs', 'da', 'de', 'el', 'en', 'es', 'et', 'fi', 'fr', 'hr', 'hu',
  'it', 'lt', 'lv', 'mt', 'nb', 'nl', 'pl', 'pt', 'ro', 'ru', 'sk', 'sl',
  'sv', 'tr',
]);

function resolveAppLanguageFromRequest(settingsLang: unknown, acceptLanguage: unknown): string {
  if (typeof settingsLang === 'string' && settingsLang.trim()) {
    return settingsLang.trim().toLowerCase().split(/[-_]/)[0];
  }
  if (typeof acceptLanguage === 'string' && acceptLanguage.trim()) {
    const first = acceptLanguage.split(',')[0]?.split(';')[0]?.trim().toLowerCase();
    if (first) return first.split(/[-_]/)[0];
  }
  return 'en';
}

function resolveStripeCheckoutLocale(appLang: string): string {
  const normalized = appLang === 'no' ? 'nb' : appLang;
  if (STRIPE_EUROPE_LOCALES.has(normalized)) return normalized;
  return 'auto';
}

function resolveEmailLanguage(appLang: string): 'pl' | 'en' {
  return appLang === 'pl' ? 'pl' : 'en';
}

const DEFAULT_CUSTOMIZATION = {
  themeId: 'royal-gold',
  frameId: 'golden-glow',
  backgroundId: 'golden-luxury',
  profileStyleId: 'obsidian-editorial',
  showBadge: true,
  accentColorId: 'gold',
  decorationId: 'gold-aura',
  badgeStyleId: 'diamond-gold',
};

function sanitizeNotificationId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `notif_${Date.now()}`;
}

function buildPremiumNotificationWrite(params: {
  config: FirestoreConfig;
  notifId: string;
  recipientId: string;
  title: string;
  previewText: string;
  entityId?: string;
}): FirestoreWrite {
  return {
    currentDocument: { exists: false },
    update: {
      name: getFullDocumentName(
        params.config,
        'notifications',
        sanitizeNotificationId(params.notifId)
      ),
      fields: toFirestoreFields({
        recipientId: params.recipientId,
        actorId: params.recipientId,
        actorName: 'Vibely Premium',
        actorHandle: 'premium',
        type: 'system',
        entityType: 'system',
        entityId: (params.entityId || 'premium').slice(0, 120),
        title: params.title.slice(0, 160),
        previewText: params.previewText.slice(0, 240),
        read: false,
      }),
    },
    updateTransforms: [
      { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
      { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
    ],
  };
}

const ALLOWED_THEMES = new Set([
  'default', 'royal-gold', 'golden-monarch', 'diamond-obsidian',
  'obsidian-amber', 'imperial-rose', 'emerald-sovereign',
  'sapphire-noir', 'amethyst-velvet', 'aurora-prism',
  'cyber-gold', 'crimson-velvet',
]);
const ALLOWED_FRAMES = new Set([
  'none', 'golden-glow', 'diamond', 'neon', 'rainbow', 'galaxy',
  'fire', 'ice', 'purple-light', 'royal-gold', 'minimal-silver',
  'gold-orbit', 'solar-pulse', 'prismatic-crown', 'obsidian-spark', 'emerald-luxe',
]);
const ALLOWED_BACKGROUNDS = new Set([
  'default', 'galaxy', 'golden-luxury', 'dark-mode', 'ocean',
  'sunset', 'purple-dream', 'neon-city', 'minimal-white', 'black-gold',
  'aurora', 'pink-clouds', 'blue-sky', 'diamond', 'abstract', 'custom',
  'obsidian-velvet', 'gilded-aurora', 'champagne-grid', 'starlight-onyx', 'imperial-silk',
]);
const ALLOWED_STYLES = new Set([
  'classic', 'obsidian-editorial', 'gilded-showcase', 'monarch-atelier',
]);
const ALLOWED_ACCENTS = new Set([
  'gold', 'blue', 'purple', 'pink', 'red', 'green', 'turquoise', 'black', 'custom',
]);
const ALLOWED_DECORATIONS = new Set([
  'none', 'gold-aura', 'corner-filigree', 'diamond-shimmer', 'crown-ribbon',
]);
const ALLOWED_BADGE_STYLES = new Set([
  'diamond-gold', 'royal-crown', 'obsidian-gem',
]);

function sanitizeServerCustomization(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_CUSTOMIZATION };
  }
  const src = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {
    themeId: typeof src.themeId === 'string' && ALLOWED_THEMES.has(src.themeId)
      ? src.themeId
      : DEFAULT_CUSTOMIZATION.themeId,
    frameId: typeof src.frameId === 'string' && ALLOWED_FRAMES.has(src.frameId)
      ? src.frameId
      : DEFAULT_CUSTOMIZATION.frameId,
    backgroundId: typeof src.backgroundId === 'string' && ALLOWED_BACKGROUNDS.has(src.backgroundId)
      ? src.backgroundId
      : DEFAULT_CUSTOMIZATION.backgroundId,
    profileStyleId: typeof src.profileStyleId === 'string' && ALLOWED_STYLES.has(src.profileStyleId)
      ? src.profileStyleId
      : DEFAULT_CUSTOMIZATION.profileStyleId,
    showBadge: src.showBadge !== false,
    accentColorId: typeof src.accentColorId === 'string' && ALLOWED_ACCENTS.has(src.accentColorId)
      ? src.accentColorId
      : DEFAULT_CUSTOMIZATION.accentColorId,
    decorationId: typeof src.decorationId === 'string' && ALLOWED_DECORATIONS.has(src.decorationId)
      ? src.decorationId
      : DEFAULT_CUSTOMIZATION.decorationId,
    badgeStyleId: typeof src.badgeStyleId === 'string' && ALLOWED_BADGE_STYLES.has(src.badgeStyleId)
      ? src.badgeStyleId
      : DEFAULT_CUSTOMIZATION.badgeStyleId,
  };
  if (typeof src.customAccentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(src.customAccentHex.trim())) {
    out.customAccentHex = src.customAccentHex.trim().toUpperCase();
  }
  if (
    typeof src.customBackgroundUrl === 'string' &&
    src.customBackgroundUrl.trim().length <= 450000 &&
    (src.customBackgroundUrl.trim().startsWith('https://') ||
      src.customBackgroundUrl.trim().startsWith('data:image/'))
  ) {
    out.customBackgroundUrl = src.customBackgroundUrl.trim();
  }
  if (typeof src.customCatalogFrameId === 'string' && src.customCatalogFrameId.trim()) {
    out.customCatalogFrameId = src.customCatalogFrameId.trim().slice(0, 80);
  }
  if (typeof src.customCatalogBgId === 'string' && src.customCatalogBgId.trim()) {
    out.customCatalogBgId = src.customCatalogBgId.trim().slice(0, 80);
  }
  return out;
}

function getStripeConfig() {
  return getStripeServerConfig();
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match?.[1]?.trim() || null;
}

function resolveSafeReturnOrigin(req: Request): string {
  const configuredAppUrl = (process.env.APP_URL || '').trim();
  if (configuredAppUrl) {
    try {
      const parsed = new URL(configuredAppUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fallback below
    }
  }
  const forwardedProto =
    typeof req.headers['x-forwarded-proto'] === 'string'
      ? req.headers['x-forwarded-proto'].split(',')[0].trim()
      : req.protocol;
  const rawHost =
    typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : req.get('host') || 'localhost:3000';
  const safeHost = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost) ? rawHost : 'localhost:3000';
  const proto =
    forwardedProto === 'https' || forwardedProto === 'http'
      ? forwardedProto
      : safeHost.startsWith('localhost') || safeHost.startsWith('127.0.0.1')
      ? 'http'
      : 'https';
  return `${proto}://${safeHost}`;
}

function parsePlanId(raw: unknown): PremiumPlanId | null {
  if (raw === 'monthly' || raw === 'quarterly' || raw === 'yearly') {
    return raw;
  }
  return null;
}

function computeReceiptSignature(
  uid: string,
  planId: PremiumPlanId,
  sessionId: string,
  amountGrosze: number,
  signingSecret: string
): string {
  return crypto
    .createHmac('sha256', signingSecret)
    .update(`${uid}:${planId}:${sessionId}:${amountGrosze}:PLN`)
    .digest('hex');
}

function verifyStripeWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string,
  webhookSecret: string
): boolean {
  const parts = signatureHeader.split(',').map((part) => part.trim());
  let timestamp = '';
  const signatures: string[] = [];
  for (const part of parts) {
    if (part.startsWith('t=')) {
      timestamp = part.slice(2);
    } else if (part.startsWith('v1=')) {
      signatures.push(part.slice(3));
    }
  }
  if (!timestamp || signatures.length === 0) return false;
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > 300) return false;

  const signedPayload = `${timestamp}.${rawBody.toString('utf8')}`;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(signedPayload)
    .digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');

  return signatures.some((sig) => {
    const sigBuf = Buffer.from(sig, 'utf8');
    return (
      sigBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(sigBuf, expectedBuf)
    );
  });
}

function handleApiError(res: Response, err: unknown) {
  if (err instanceof FirestoreRestError) {
    const status =
      err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
    res.status(status).json({ error: err.message, code: err.code });
    return;
  }
  const message = err instanceof Error ? err.message : 'Internal server error';
  res.status(500).json({ error: message, code: 'INTERNAL_ERROR' });
}

export function createPremiumWebhookHandler(config?: FirestoreConfig) {
  const hasFirebaseConfig = Boolean(
    config?.projectId && config.projectId !== 'remixed-project-id'
  );
  const webhookAdminApp = hasFirebaseConfig
    ? getApps().length
      ? getApp()
      : initializeApp({ projectId: config!.projectId })
    : null;
  const webhookDb =
    webhookAdminApp && config
      ? config.firestoreDatabaseId
        ? getFirestore(webhookAdminApp, config.firestoreDatabaseId)
        : getFirestore(webhookAdminApp)
      : null;

  return (req: Request, res: Response) => {
    const stripeCfg = getStripeConfig();
    if (!stripeCfg.configured || !stripeCfg.webhookConfigured) {
      res.status(503).json({
        error: 'Stripe webhook is not configured on the server.',
        code: 'WEBHOOK_NOT_CONFIGURED',
      });
      return;
    }

    const sigHeader = req.headers['stripe-signature'];
    if (typeof sigHeader !== 'string' || !Buffer.isBuffer(req.body)) {
      res.status(400).json({ error: 'Missing Stripe signature or raw payload.' });
      return;
    }

    const valid = verifyStripeWebhookSignature(
      req.body,
      sigHeader,
      stripeCfg.webhookSecret
    );
    if (!valid) {
      res.status(400).json({ error: 'Invalid Stripe webhook signature.' });
      return;
    }

    try {
      const event = JSON.parse(req.body.toString('utf8')) as {
        id?: string;
        type?: string;
        data?: {
          object?: {
            id?: string;
            customer?: string;
            subscription?: string;
            customer_email?: string;
            customer_details?: { email?: string; name?: string };
            payment_status?: string;
            status?: string;
            trial_end?: number;
            current_period_end?: number;
            cancel_at_period_end?: boolean;
            amount_paid?: number;
            amount_total?: number;
            metadata?: Record<string, string>;
          };
        };
      };
      const obj = event.data?.object;
      const targetUid =
        typeof obj?.metadata?.uid === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(obj.metadata.uid)
          ? obj.metadata.uid
          : '';
      const targetEmail =
        typeof obj?.customer_email === 'string' && obj.customer_email.includes('@')
          ? obj.customer_email
          : typeof obj?.customer_details?.email === 'string' &&
            obj.customer_details.email.includes('@')
          ? obj.customer_details.email
          : '';
      const planId = parsePlanId(obj?.metadata?.planId) || 'monthly';
      const plan = PREMIUM_PLAN_SPECS[planId];

      // Best-effort Firestore sync when IAM / ADC is available (gracefully skipped on Starter Tier)
      if (webhookDb && targetUid) {
        void (async () => {
          const now = new Date();
          if (
            event.type === 'customer.subscription.deleted' ||
            (event.type === 'customer.subscription.updated' && obj?.status === 'canceled')
          ) {
            await Promise.allSettled([
              webhookDb.collection('subscriptions').doc(targetUid).set(
                { status: 'expired', autoRenew: false, updatedAt: now },
                { merge: true }
              ),
              webhookDb.collection('users').doc(targetUid).set(
                { premiumStatus: 'expired', premiumAutoRenew: false, updatedAt: now },
                { merge: true }
              ),
            ]);
          } else if (
            event.type === 'customer.subscription.updated' &&
            (obj?.status === 'active' || obj?.status === 'trialing')
          ) {
            const periodEndSec =
              obj.status === 'trialing' && typeof obj.trial_end === 'number'
                ? obj.trial_end
                : obj.current_period_end;
            if (typeof periodEndSec === 'number' && periodEndSec > 0) {
              const nextExpires = new Date(periodEndSec * 1000);
              const nextStatus = obj.cancel_at_period_end ? 'cancelled' : 'active';
              const nextAutoRenew = !obj.cancel_at_period_end;
              const isTrial = obj.status === 'trialing';
              await Promise.allSettled([
                webhookDb.collection('subscriptions').doc(targetUid).set(
                  {
                    status: nextStatus,
                    autoRenew: nextAutoRenew,
                    paymentStatus: isTrial ? 'trial' : 'paid',
                    amountGrosze: isTrial ? 0 : plan.amountGrosze,
                    expiresAt: nextExpires,
                    updatedAt: now,
                  },
                  { merge: true }
                ),
                webhookDb.collection('users').doc(targetUid).set(
                  {
                    premiumStatus: nextStatus,
                    premiumAutoRenew: nextAutoRenew,
                    premiumExpiresAt: nextExpires,
                    updatedAt: now,
                  },
                  { merge: true }
                ),
              ]);
            }
          }
        })().catch(() => null);
      }

      const webhookLang: 'pl' | 'en' =
        obj?.metadata?.language === 'pl' ? 'pl' : 'en';
      const webhookPlanLabel = webhookLang === 'pl' ? plan.labelPl : plan.labelEn;

      if (targetEmail && event.type === 'customer.subscription.trial_will_end') {
        const trialEndIso =
          typeof obj?.trial_end === 'number'
            ? new Date(obj.trial_end * 1000).toISOString()
            : undefined;
        void sendPremiumTransactionalEmail({
          toEmail: targetEmail,
          recipientName: obj?.customer_details?.name,
          eventType: 'trial_ending_soon',
          planName: webhookPlanLabel,
          priceFormattedPln: plan.priceFormattedPln,
          expiresAtIso: trialEndIso,
          remainingDays: 3,
          transactionId: event.id,
          language: webhookLang,
        }).catch(() => null);
      } else if (targetEmail && event.type === 'invoice.payment_failed') {
        void sendPremiumTransactionalEmail({
          toEmail: targetEmail,
          recipientName: obj?.customer_details?.name,
          eventType: 'payment_failed',
          planName: webhookPlanLabel,
          priceFormattedPln: plan.priceFormattedPln,
          transactionId: event.id,
          language: webhookLang,
        }).catch(() => null);
      } else if (targetEmail && event.type === 'invoice.paid' && (obj?.amount_paid ?? 0) > 0) {
        const periodEndIso =
          typeof obj?.current_period_end === 'number'
            ? new Date(obj.current_period_end * 1000).toISOString()
            : undefined;
        void sendPremiumTransactionalEmail({
          toEmail: targetEmail,
          recipientName: obj?.customer_details?.name,
          eventType: 'subscription_renewed',
          planName: webhookPlanLabel,
          priceFormattedPln: plan.priceFormattedPln,
          expiresAtIso: periodEndIso,
          remainingDays: plan.durationDays,
          transactionId: event.id,
          language: webhookLang,
        }).catch(() => null);
      }

      res.json({ received: true, type: event.type || 'unknown' });
    } catch {
      res.status(400).json({ error: 'Malformed webhook payload.' });
    }
  };
}

export function createPremiumRouter(config: FirestoreConfig): Router {
  const router = Router();
  const isFirebaseConfigured = Boolean(
    config.projectId && config.projectId !== 'remixed-project-id'
  );
  const adminApp = isFirebaseConfigured
    ? getApps().length
      ? getApp()
      : initializeApp({ projectId: config.projectId })
    : null;
  const adminAuth = adminApp ? getAuth(adminApp) : null;

  async function verifyCaller(req: Request) {
    if (!adminAuth || !isFirebaseConfigured) {
      throw new FirestoreRestError(
        'Firebase project is not configured on backend',
        503,
        'FIREBASE_UNCONFIGURED'
      );
    }
    const idToken = extractBearerToken(req);
    if (!idToken) {
      throw new FirestoreRestError(
        'Missing Authorization Bearer token',
        401,
        'UNAUTHORIZED'
      );
    }
    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(idToken);
    } catch {
      throw new FirestoreRestError(
        'Invalid or expired Firebase ID token',
        401,
        'INVALID_TOKEN'
      );
    }
    const signInProvider = decoded.firebase?.sign_in_provider;
    const isVerified =
      Boolean(decoded.email_verified) ||
      Boolean(decoded.phone_number && decoded.phone_number.length >= 6) ||
      signInProvider === 'apple.com';
    if (!decoded.uid || !isVerified) {
      throw new FirestoreRestError(
        'Account verification required before managing Premium subscriptions.',
        403,
        'ACCOUNT_NOT_VERIFIED'
      );
    }
    return {
      uid: decoded.uid,
      email: (decoded.email || '').trim().toLowerCase(),
      idToken,
    };
  }

  async function dispatchUserPremiumEmail(params: {
    caller: { uid: string; email: string; idToken: string };
    req: Request;
    logId: string;
    eventType: PremiumEmailEventType;
    planId?: PremiumPlanId;
    planName: string;
    priceFormattedPln: string;
    expiresAtIso?: string;
    remainingDays?: number;
    transactionId?: string;
    recipientName?: string;
    forceEvenIfOptedOut?: boolean;
  }): Promise<{
    attempted: boolean;
    alreadySent?: boolean;
    skippedByPreference?: boolean;
    result?: PremiumEmailSendResult;
  }> {
    const safeLogId =
      params.logId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) ||
      `eml_${Date.now()}`;
    const existingLog = await getFirestoreDoc(
      config,
      params.caller.idToken,
      'premiumEmailLogs',
      safeLogId
    ).catch(() => null);
    if (existingLog) {
      return { attempted: false, alreadySent: true };
    }

    const [settingsDoc, privateInfoDoc] = await Promise.all([
      getFirestoreDoc(
        config,
        params.caller.idToken,
        'userSettings',
        params.caller.uid
      ).catch(() => null),
      params.caller.email
        ? Promise.resolve(null)
        : getFirestoreDoc(
            config,
            params.caller.idToken,
            `users/${params.caller.uid}/private`,
            'info'
          ).catch(() => null),
    ]);

    if (
      !params.forceEvenIfOptedOut &&
      settingsDoc?.data?.emailNotifications === false
    ) {
      return { attempted: false, skippedByPreference: true };
    }

    const toEmail =
      params.caller.email ||
      (typeof privateInfoDoc?.data?.email === 'string'
        ? privateInfoDoc.data.email.trim().toLowerCase()
        : '');

    const resolvedAppLang = resolveAppLanguageFromRequest(
      settingsDoc?.data?.language,
      params.req.headers['accept-language']
    );
    const lang = resolveEmailLanguage(resolvedAppLang);
    const result = await sendPremiumTransactionalEmail({
      toEmail,
      recipientName: params.recipientName,
      eventType: params.eventType,
      planName: params.planName,
      priceFormattedPln: params.priceFormattedPln,
      expiresAtIso: params.expiresAtIso,
      remainingDays: params.remainingDays,
      transactionId: params.transactionId,
      appOrigin: resolveSafeReturnOrigin(params.req),
      language: lang,
    });

    await commitFirestoreWrites(config, params.caller.idToken, [
      buildPremiumEmailLogWrite({
        config,
        logId: safeLogId,
        uid: params.caller.uid,
        eventType: params.eventType,
        planId: params.planId,
        result,
      }),
    ]).catch(() => null);

    return { attempted: true, result };
  }

  // ---------------------------------------------------------------------------
  // GET /api/premium/config - Honest server payment, payout & email status
  // ---------------------------------------------------------------------------
  router.get('/config', (_req, res) => {
    const stripeCfg = getStripeConfig();
    const emailCfg = getEmailProviderConfig();
    res.json({
      configured: stripeCfg.configured,
      webhookConfigured: stripeCfg.webhookConfigured,
      livemode: stripeCfg.livemode,
      payoutMode: stripeCfg.envDestinationAccountId ? 'connect' : 'direct',
      appUrlConfigured: Boolean((process.env.APP_URL || '').trim()),
      emailConfigured: emailCfg.configured,
      emailProvider: emailCfg.provider,
      missingEmailEnvVars: emailCfg.missingEnvVars,
      trialDays: PREMIUM_TRIAL_DAYS,
      provider: 'stripe',
      currency: 'PLN',
      missingEnvVars: stripeCfg.missingEnvVars,
      plans: Object.values(PREMIUM_PLAN_SPECS).map((plan) => ({
        id: plan.id,
        durationDays: plan.durationDays,
        amountGrosze: plan.amountGrosze,
        priceFormattedPln: plan.priceFormattedPln,
        ...(plan.savingsPercent ? { savingsPercent: plan.savingsPercent } : {}),
        ...(plan.recommended ? { recommended: true } : {}),
      })),
    });
  });

  async function evaluateTrialEligibility(params: {
    uid: string;
    userDoc: { data: Record<string, unknown> } | null;
    existingSub: { data: Record<string, unknown> } | null;
  }): Promise<{
    trialEligible: boolean;
    trialDays: number;
    reason: 'eligible' | 'already_used' | 'existing_subscription' | 'account_not_new';
    accountAgeDays: number | null;
  }> {
    if (params.userDoc?.data?.premiumTrialUsed === true) {
      return {
        trialEligible: false,
        trialDays: 0,
        reason: 'already_used',
        accountAgeDays: null,
      };
    }

    if (params.existingSub) {
      const prevStatus = String(params.existingSub.data?.status ?? '');
      const prevProvider = String(params.existingSub.data?.provider ?? '');
      const prevPayStatus = String(params.existingSub.data?.paymentStatus ?? '');
      if (
        prevProvider === 'trial' ||
        prevPayStatus === 'trial' ||
        prevStatus === 'active' ||
        prevStatus === 'cancelled' ||
        prevStatus === 'past_due' ||
        prevStatus === 'expired'
      ) {
        return {
          trialEligible: false,
          trialDays: 0,
          reason:
            prevProvider === 'trial' || prevPayStatus === 'trial'
              ? 'already_used'
              : 'existing_subscription',
          accountAgeDays: null,
        };
      }
    }

    let createdMs: number | null = null;
    if (adminAuth) {
      try {
        const authUser = await adminAuth.getUser(params.uid);
        if (authUser.metadata?.creationTime) {
          const parsed = new Date(authUser.metadata.creationTime).getTime();
          if (Number.isFinite(parsed)) createdMs = parsed;
        }
      } catch {
        // Starter-tier projects may not expose IAM getUser; fallback to Firestore createdAt
      }
    }
    if (createdMs === null && params.userDoc?.data?.createdAt) {
      const rawCreated = params.userDoc.data.createdAt;
      const parsed = new Date(String(rawCreated)).getTime();
      if (Number.isFinite(parsed)) createdMs = parsed;
    }

    if (createdMs === null) {
      return {
        trialEligible: false,
        trialDays: 0,
        reason: 'account_not_new',
        accountAgeDays: null,
      };
    }

    const ageDays = Math.max(0, (Date.now() - createdMs) / (24 * 60 * 60 * 1000));
    if (ageDays > NEW_ACCOUNT_TRIAL_MAX_AGE_DAYS) {
      return {
        trialEligible: false,
        trialDays: 0,
        reason: 'account_not_new',
        accountAgeDays: Number(ageDays.toFixed(1)),
      };
    }

    return {
      trialEligible: true,
      trialDays: PREMIUM_TRIAL_DAYS,
      reason: 'eligible',
      accountAgeDays: Number(ageDays.toFixed(1)),
    };
  }

  // ---------------------------------------------------------------------------
  // GET /api/premium/trial-eligibility - Check if account qualifies at checkout
  // ---------------------------------------------------------------------------
  router.get('/trial-eligibility', async (req, res) => {
    try {
      const caller = await verifyCaller(req);
      const [userDoc, existingSub] = await Promise.all([
        getFirestoreDoc(config, caller.idToken, 'users', caller.uid).catch(
          () => null
        ),
        getFirestoreDoc(config, caller.idToken, 'subscriptions', caller.uid).catch(
          () => null
        ),
      ]);
      const result = await evaluateTrialEligibility({
        uid: caller.uid,
        userDoc,
        existingSub,
      });
      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // POST /api/premium/start-trial - Disabled standalone; trial is checkout-only
  // ---------------------------------------------------------------------------
  router.post('/start-trial', async (_req, res) => {
    res.status(403).json({
      code: 'TRIAL_REQUIRES_CHECKOUT',
      error:
        '7-dniowy okres próbny jest dostępny wyłącznie podczas płatności Stripe i tylko dla nowych kont (utworzonych w ciągu ostatnich 7 dni).',
    });
  });

  // ---------------------------------------------------------------------------
  // POST /api/premium/create-checkout-session - Real Stripe Checkout (No Faking!)
  // ---------------------------------------------------------------------------
  router.post('/create-checkout-session', async (req, res) => {
    try {
      const caller = await verifyCaller(req);
      const stripeCfg = getStripeConfig();
      if (!stripeCfg.configured) {
        res.status(503).json({
          configured: false,
          code: 'PAYMENTS_NOT_CONFIGURED',
          error:
            'Płatności online nie zostały jeszcze skonfigurowane na serwerze (brak klucza STRIPE_SECRET_KEY).',
        });
        return;
      }

      const planId = parsePlanId(req.body?.planId);
      if (!planId) {
        res.status(400).json({ error: 'Invalid subscription plan ID.' });
        return;
      }

      const [userDoc, existingSub, settingsDoc, payoutRouting] = await Promise.all([
        getFirestoreDoc(config, caller.idToken, 'users', caller.uid).catch(
          () => null
        ),
        getFirestoreDoc(config, caller.idToken, 'subscriptions', caller.uid).catch(
          () => null
        ),
        getFirestoreDoc(config, caller.idToken, 'userSettings', caller.uid).catch(
          () => null
        ),
        resolveEffectivePayoutRouting(config, caller.idToken),
      ]);
      const eligibility = await evaluateTrialEligibility({
        uid: caller.uid,
        userDoc,
        existingSub,
      });
      const trialEligible = eligibility.trialEligible;

      const plan = PREMIUM_PLAN_SPECS[planId];
      const origin = resolveSafeReturnOrigin(req);
      const successUrl = `${origin}/settings?section=premium&checkout=success&session_id={CHECKOUT_SESSION_ID}`;
      const cancelUrl = `${origin}/settings?section=premium&checkout=cancelled`;
      const resolvedAppLang = resolveAppLanguageFromRequest(
        settingsDoc?.data?.language,
        req.headers['accept-language']
      );
      const checkoutLocale = resolveStripeCheckoutLocale(resolvedAppLang);
      const emailLang = resolveEmailLanguage(resolvedAppLang);

      const formBody = new URLSearchParams();
      formBody.set('mode', 'subscription');
      formBody.set('locale', checkoutLocale);
      formBody.set('allow_promotion_codes', 'true');
      formBody.set('billing_address_collection', 'auto');
      formBody.set('success_url', successUrl);
      formBody.set('cancel_url', cancelUrl);
      formBody.set('client_reference_id', caller.uid);
      if (caller.email) {
        formBody.set('customer_email', caller.email);
      }
      formBody.set('metadata[uid]', caller.uid);
      formBody.set('metadata[planId]', plan.id);
      formBody.set('metadata[durationDays]', String(plan.durationDays));
      formBody.set('metadata[trialEligible]', trialEligible ? 'true' : 'false');
      formBody.set('metadata[language]', emailLang);
      formBody.set('subscription_data[metadata][uid]', caller.uid);
      formBody.set('subscription_data[metadata][planId]', plan.id);
      formBody.set('subscription_data[metadata][language]', emailLang);
      if (trialEligible) {
        formBody.set(
          'subscription_data[trial_period_days]',
          String(PREMIUM_TRIAL_DAYS)
        );
      }

      // Optional Stripe Connect destination payout routing (when configured to route payouts to another acct_...)
      if (
        payoutRouting.mode === 'connect' &&
        payoutRouting.destinationAccountId
      ) {
        const platformAcct = await fetchStripeAccountSummary(stripeCfg.secretKey);
        if (
          platformAcct.account?.id &&
          platformAcct.account.id !== payoutRouting.destinationAccountId
        ) {
          formBody.set(
            'subscription_data[transfer_data][destination]',
            payoutRouting.destinationAccountId
          );
          if (payoutRouting.applicationFeePercent > 0) {
            formBody.set(
              'subscription_data[application_fee_percent]',
              String(payoutRouting.applicationFeePercent)
            );
          }
        }
      }

      formBody.set('line_items[0][price_data][currency]', 'pln');
      formBody.set(
        'line_items[0][price_data][unit_amount]',
        String(plan.amountGrosze)
      );
      if (plan.id === 'monthly') {
        formBody.set('line_items[0][price_data][recurring][interval]', 'month');
        formBody.set('line_items[0][price_data][recurring][interval_count]', '1');
      } else if (plan.id === 'quarterly') {
        formBody.set('line_items[0][price_data][recurring][interval]', 'month');
        formBody.set('line_items[0][price_data][recurring][interval_count]', '3');
      } else {
        formBody.set('line_items[0][price_data][recurring][interval]', 'year');
        formBody.set('line_items[0][price_data][recurring][interval_count]', '1');
      }
      formBody.set(
        'line_items[0][price_data][product_data][name]',
        emailLang === 'pl' ? plan.labelPl : plan.labelEn
      );
      formBody.set(
        'line_items[0][price_data][product_data][description]',
        emailLang === 'pl'
          ? `${plan.durationDays} dni dostępu do motywów profilu, animowanych ramek wokół zdjęcia, teł oraz ekskluzywnych stylów profilu.`
          : `${plan.durationDays} days of access to profile themes, animated avatar frames, backgrounds, and exclusive profile styles.`
      );
      formBody.set('line_items[0][quantity]', '1');

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeCfg.secretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formBody.toString(),
      });

      const stripeData = (await stripeRes.json()) as {
        id?: string;
        url?: string;
        error?: { message?: string };
      };

      if (!stripeRes.ok || !stripeData.url || !stripeData.id) {
        res.status(502).json({
          error:
            stripeData.error?.message ||
            'Nie udało się utworzyć sesji płatności Stripe.',
          code: 'STRIPE_SESSION_FAILED',
        });
        return;
      }

      res.json({
        configured: true,
        sessionId: stripeData.id,
        url: stripeData.url,
        trialDays: trialEligible ? PREMIUM_TRIAL_DAYS : 0,
        payoutMode: payoutRouting.mode,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // POST /api/premium/verify-session - Verify real Stripe payment & activate
  // ---------------------------------------------------------------------------
  router.post('/verify-session', async (req, res) => {
    try {
      const caller = await verifyCaller(req);
      const stripeCfg = getStripeConfig();
      if (!stripeCfg.configured) {
        res.status(503).json({
          configured: false,
          code: 'PAYMENTS_NOT_CONFIGURED',
          error:
            'Płatności online nie zostały jeszcze skonfigurowane na serwerze.',
        });
        return;
      }

      const rawSessionId =
        typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
      if (!STRIPE_SESSION_ID_REGEX.test(rawSessionId)) {
        res.status(400).json({ error: 'Invalid Stripe session identifier.' });
        return;
      }

      const stripeRes = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(rawSessionId)}?expand[]=subscription`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${stripeCfg.secretKey}`,
          },
        }
      );

      const session = (await stripeRes.json()) as {
        id?: string;
        mode?: string;
        payment_status?: string;
        payment_intent?: string;
        status?: string;
        amount_total?: number;
        currency?: string;
        customer?: string;
        subscription?:
          | string
          | {
              id?: string;
              status?: string;
              trial_end?: number | null;
              current_period_end?: number | null;
              cancel_at_period_end?: boolean;
            };
        client_reference_id?: string;
        metadata?: Record<string, string>;
        error?: { message?: string };
      };

      const expandedSub =
        session.subscription && typeof session.subscription === 'object'
          ? session.subscription
          : null;
      const stripeSubId = expandedSub?.id
        ? expandedSub.id
        : typeof session.subscription === 'string'
        ? session.subscription
        : '';

      const recordPaymentFailure = async (
        errorCode: string,
        errorMessage: string,
        planId?: PremiumPlanId
      ) => {
        const errId = `perr_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        const failNotifId = `prem_fail_${caller.uid.slice(0, 16)}_${Date.now()}`;
        const writes: FirestoreWrite[] = [
          {
            currentDocument: { exists: false },
            update: {
              name: getFullDocumentName(config, 'premiumPaymentErrors', errId),
              fields: toFirestoreFields({
                uid: caller.uid,
                ...(planId ? { planId } : {}),
                provider: 'stripe',
                stripeSessionId: rawSessionId,
                errorCode: errorCode.slice(0, 80),
                errorMessage: errorMessage.slice(0, 380),
              }),
            },
            updateTransforms: [
              { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            ],
          },
          buildPremiumNotificationWrite({
            config,
            notifId: failNotifId,
            recipientId: caller.uid,
            title: 'Nieudana płatność Vibely Premium',
            previewText: errorMessage,
            entityId: 'premium_payment_failed',
          }),
        ];
        await commitFirestoreWrites(config, caller.idToken, writes).catch(() => null);
      };

      if (!stripeRes.ok || !session.id) {
        const msg = session.error?.message || 'Unable to verify payment with Stripe.';
        await recordPaymentFailure('STRIPE_VERIFICATION_FAILED', msg);
        res.status(502).json({
          error: msg,
          code: 'STRIPE_VERIFICATION_FAILED',
        });
        return;
      }

      const isStripeTrialStart =
        expandedSub?.status === 'trialing' ||
        (session.status === 'complete' &&
          session.payment_status === 'no_payment_required' &&
          session.mode === 'subscription' &&
          stripeSubId.length > 0);

      if (session.payment_status !== 'paid' && !isStripeTrialStart) {
        const planIdMeta = parsePlanId(session.metadata?.planId) || undefined;
        await recordPaymentFailure(
          'PAYMENT_NOT_PAID',
          `Płatność nie została sfinalizowana (status: ${session.payment_status || 'unpaid'}).`,
          planIdMeta
        );
        res.status(402).json({
          error: 'Payment has not been completed yet.',
          code: 'PAYMENT_NOT_PAID',
          paymentStatus: session.payment_status || 'unpaid',
        });
        return;
      }

      const ownerUid = session.metadata?.uid || session.client_reference_id || '';
      if (ownerUid !== caller.uid) {
        res.status(403).json({
          error: 'Checkout session belongs to a different account.',
          code: 'SESSION_OWNER_MISMATCH',
        });
        return;
      }

      const planId = parsePlanId(session.metadata?.planId);
      if (!planId) {
        res.status(400).json({ error: 'Missing valid plan metadata on session.' });
        return;
      }
      const plan = PREMIUM_PLAN_SPECS[planId];

      if (
        String(session.currency || '').toLowerCase() !== 'pln' ||
        (!isStripeTrialStart && Number(session.amount_total || 0) < plan.amountGrosze)
      ) {
        await recordPaymentFailure(
          'PAYMENT_AMOUNT_MISMATCH',
          'Niezgodność kwoty lub waluty weryfikowanej transakcji Stripe.',
          planId
        );
        res.status(400).json({
          error: 'Payment amount or currency mismatch.',
          code: 'PAYMENT_AMOUNT_MISMATCH',
        });
        return;
      }

      const paymentDocId = `pay_${rawSessionId.slice(0, 96)}`;
      const existingPayment = await getFirestoreDoc(
        config,
        caller.idToken,
        `subscriptions/${caller.uid}/payments`,
        paymentDocId
      ).catch(() => null);

      const existingSub = await getFirestoreDoc(
        config,
        caller.idToken,
        'subscriptions',
        caller.uid
      ).catch(() => null);

      if (existingPayment && existingSub) {
        res.json({
          activated: true,
          alreadyProcessed: true,
          subscription: {
            uid: caller.uid,
            ...existingSub.data,
          },
        });
        return;
      }

      const userDoc = await getFirestoreDoc(
        config,
        caller.idToken,
        'users',
        caller.uid
      );
      if (!userDoc) {
        res.status(404).json({ error: 'User profile not found.' });
        return;
      }

      const nowDate = new Date();
      const effectiveDays = isStripeTrialStart ? PREMIUM_TRIAL_DAYS : plan.durationDays;
      const effectiveAmountGrosze = isStripeTrialStart ? 0 : plan.amountGrosze;
      const stripeUnixEnd = isStripeTrialStart
        ? expandedSub?.trial_end || expandedSub?.current_period_end
        : expandedSub?.current_period_end;
      const fallbackExpiresMs =
        nowDate.getTime() + effectiveDays * 24 * 60 * 60 * 1000;
      const maxAllowedExpiresMs = nowDate.getTime() + 365 * 24 * 60 * 60 * 1000;
      const resolvedExpiresMs =
        typeof stripeUnixEnd === 'number' &&
        stripeUnixEnd * 1000 > nowDate.getTime() + 60_000 &&
        stripeUnixEnd * 1000 <= maxAllowedExpiresMs
          ? stripeUnixEnd * 1000
          : fallbackExpiresMs;
      const expiresDate = new Date(resolvedExpiresMs);
      const signingSecret = stripeCfg.webhookSecret || stripeCfg.secretKey;
      const receiptSignature = computeReceiptSignature(
        caller.uid,
        plan.id,
        rawSessionId,
        effectiveAmountGrosze,
        signingSecret
      );

      const providerTransactionId =
        typeof session.payment_intent === 'string' && session.payment_intent
          ? session.payment_intent
          : rawSessionId;

      const subFields: Record<string, unknown> = {
        uid: caller.uid,
        planId: plan.id,
        status: 'active',
        provider: 'stripe',
        paymentStatus: isStripeTrialStart ? 'trial' : 'paid',
        providerTransactionId,
        currency: 'PLN',
        amountGrosze: effectiveAmountGrosze,
        autoRenew: !expandedSub?.cancel_at_period_end,
        stripeSessionId: rawSessionId,
        ...(typeof session.customer === 'string' && session.customer
          ? { stripeCustomerId: session.customer }
          : {}),
        ...(stripeSubId ? { stripeSubscriptionId: stripeSubId } : {}),
        receiptSignature,
        expiresAt: expiresDate,
      };

      const existingCustomization = sanitizeServerCustomization(
        userDoc.data.premiumCustomization
      );

      const userUpdateFields: Record<string, unknown> = {
        premiumPlan: plan.id,
        premiumStatus: 'active',
        premiumExpiresAt: expiresDate,
        premiumAutoRenew: !expandedSub?.cancel_at_period_end,
        premiumStripeSessionId: rawSessionId,
        ...(isStripeTrialStart ? { premiumTrialUsed: true } : {}),
        premiumCustomization: existingCustomization,
      };

      const isRenewal = Boolean(existingSub);
      const writes: FirestoreWrite[] = [
        {
          currentDocument: { exists: Boolean(existingSub) },
          update: {
            name: getFullDocumentName(config, 'subscriptions', caller.uid),
            fields: toFirestoreFields(subFields),
          },
          updateMask: existingSub
            ? {
                fieldPaths: [
                  'planId',
                  'status',
                  'provider',
                  'paymentStatus',
                  'providerTransactionId',
                  'amountGrosze',
                  'autoRenew',
                  'stripeSessionId',
                  ...(typeof session.customer === 'string' && session.customer
                    ? ['stripeCustomerId']
                    : []),
                  ...(stripeSubId ? ['stripeSubscriptionId'] : []),
                  'receiptSignature',
                  'startedAt',
                  'expiresAt',
                  'updatedAt',
                ],
              }
            : undefined,
          updateTransforms: [
            { fieldPath: 'startedAt', setToServerValue: 'REQUEST_TIME' },
            ...(!existingSub
              ? [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' as const }]
              : []),
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
        {
          currentDocument: { exists: false },
          update: {
            name: getFullDocumentName(
              config,
              `subscriptions/${caller.uid}/payments`,
              paymentDocId
            ),
            fields: toFirestoreFields({
              uid: caller.uid,
              planId: plan.id,
              amountGrosze: effectiveAmountGrosze,
              currency: 'PLN',
              provider: 'stripe',
              stripeSessionId: rawSessionId,
              providerTransactionId,
              status: 'paid',
              periodStart: nowDate,
              periodEnd: expiresDate,
            }),
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
        {
          currentDocument: { exists: true },
          update: {
            name: getFullDocumentName(config, 'users', caller.uid),
            fields: toFirestoreFields(userUpdateFields),
          },
          updateMask: {
            fieldPaths: [
              'premiumPlan',
              'premiumStatus',
              'premiumStartedAt',
              'premiumExpiresAt',
              'premiumAutoRenew',
              'premiumStripeSessionId',
              ...(isStripeTrialStart ? ['premiumTrialUsed'] : []),
              'premiumCustomization',
              'updatedAt',
            ],
          },
          updateTransforms: [
            { fieldPath: 'premiumStartedAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
        buildPremiumNotificationWrite({
          config,
          notifId: `prem_act_${rawSessionId.slice(-24)}`,
          recipientId: caller.uid,
          title: isStripeTrialStart
            ? 'Rozpoczęto 7-dniowy okres próbny Vibely Premium'
            : isRenewal
            ? 'Potwierdzenie odnowienia Vibely Premium'
            : 'Gratulacje! Vibely Premium jest aktywne',
          previewText: isStripeTrialStart
            ? `${plan.labelPl} rozpoczął się od 7 dni próbnych za 0,00 zł.`
            : `${plan.labelPl} (${plan.priceFormattedPln}) został aktywowany na ${plan.durationDays} dni.`,
          entityId: isStripeTrialStart
            ? 'premium_trial_started'
            : isRenewal
            ? 'premium_renewed'
            : 'premium_activated',
        }),
      ];

      await commitFirestoreWrites(config, caller.idToken, writes);

      const emailOutcome = await dispatchUserPremiumEmail({
        caller,
        req,
        logId: `eml_buy_${rawSessionId.slice(-32)}`,
        eventType: isStripeTrialStart
          ? 'trial_started'
          : isRenewal
          ? 'subscription_renewed'
          : 'purchase_success',
        planId: plan.id,
        planName: plan.labelPl,
        priceFormattedPln: isStripeTrialStart ? '0,00 zł' : plan.priceFormattedPln,
        expiresAtIso: expiresDate.toISOString(),
        remainingDays: effectiveDays,
        transactionId: providerTransactionId,
        recipientName:
          typeof userDoc.data.displayName === 'string'
            ? userDoc.data.displayName
            : undefined,
      }).catch(() => null);

      res.json({
        activated: true,
        alreadyProcessed: false,
        emailNotification: emailOutcome?.result ?? null,
        subscription: {
          uid: caller.uid,
          planId: plan.id,
          status: 'active',
          provider: 'stripe',
          paymentStatus: isStripeTrialStart ? 'trial' : 'paid',
          currency: 'PLN',
          amountGrosze: effectiveAmountGrosze,
          autoRenew: !expandedSub?.cancel_at_period_end,
          stripeSessionId: rawSessionId,
          startedAt: nowDate.toISOString(),
          expiresAt: expiresDate.toISOString(),
        },
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // POST /api/premium/cancel-subscription - Cancel auto-renewal safely
  // ---------------------------------------------------------------------------
  router.post('/cancel-subscription', async (req, res) => {
    try {
      const caller = await verifyCaller(req);
      const subDoc = await getFirestoreDoc(
        config,
        caller.idToken,
        'subscriptions',
        caller.uid
      );

      if (!subDoc) {
        res.status(404).json({ error: 'No active subscription found.' });
        return;
      }

      if (subDoc.data.status !== 'active') {
        res.status(409).json({
          error: 'Subscription is already cancelled or expired.',
          status: subDoc.data.status,
        });
        return;
      }

      const stripeCfg = getStripeConfig();
      const stripeSubId =
        typeof subDoc.data.stripeSubscriptionId === 'string'
          ? subDoc.data.stripeSubscriptionId.trim()
          : '';
      if (stripeCfg.configured && stripeSubId) {
        const form = new URLSearchParams();
        form.set('cancel_at_period_end', 'true');
        await fetch(
          `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(stripeSubId)}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${stripeCfg.secretKey}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: form.toString(),
          }
        ).catch(() => null);
      }

      const writes: FirestoreWrite[] = [
        {
          currentDocument: { exists: true },
          update: {
            name: getFullDocumentName(config, 'subscriptions', caller.uid),
            fields: toFirestoreFields({
              status: 'cancelled',
              autoRenew: false,
            }),
          },
          updateMask: {
            fieldPaths: ['status', 'autoRenew', 'cancelledAt', 'updatedAt'],
          },
          updateTransforms: [
            { fieldPath: 'cancelledAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
        {
          currentDocument: { exists: true },
          update: {
            name: getFullDocumentName(config, 'users', caller.uid),
            fields: toFirestoreFields({
              premiumStatus: 'cancelled',
              premiumAutoRenew: false,
            }),
          },
          updateMask: {
            fieldPaths: ['premiumStatus', 'premiumAutoRenew', 'updatedAt'],
          },
          updateTransforms: [
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
        buildPremiumNotificationWrite({
          config,
          notifId: `prem_cancel_${caller.uid.slice(0, 12)}_${Date.now()}`,
          recipientId: caller.uid,
          title: 'Potwierdzenie anulowania Vibely Premium',
          previewText:
            'Automatyczne odnawianie zostało wyłączone. Zachowujesz wszystkie funkcje Premium do końca opłaconego okresu.',
          entityId: 'premium_cancelled',
        }),
      ];

      await commitFirestoreWrites(config, caller.idToken, writes);

      const cancelPlanId = parsePlanId(subDoc.data.planId) || 'monthly';
      const cancelPlan = PREMIUM_PLAN_SPECS[cancelPlanId];
      await dispatchUserPremiumEmail({
        caller,
        req,
        logId: `eml_cancel_${caller.uid.slice(0, 16)}_${Date.now()}`,
        eventType: 'subscription_cancelled',
        planId: cancelPlanId,
        planName: cancelPlan.labelPl,
        priceFormattedPln: cancelPlan.priceFormattedPln,
        expiresAtIso: String(subDoc.data.expiresAt || ''),
        transactionId:
          typeof subDoc.data.providerTransactionId === 'string'
            ? subDoc.data.providerTransactionId
            : undefined,
      }).catch(() => null);

      res.json({
        cancelled: true,
        status: 'cancelled',
        expiresAt: subDoc.data.expiresAt,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // POST /api/premium/sync-status - Reconcile Stripe subscription renewals/errors
  // ---------------------------------------------------------------------------
  router.post('/sync-status', async (req, res) => {
    try {
      const caller = await verifyCaller(req);
      const stripeCfg = getStripeConfig();
      const subDoc = await getFirestoreDoc(
        config,
        caller.idToken,
        'subscriptions',
        caller.uid
      );
      if (!subDoc) {
        res.json({ synced: true, status: 'none' });
        return;
      }

      const stripeSubId =
        typeof subDoc.data.stripeSubscriptionId === 'string'
          ? subDoc.data.stripeSubscriptionId.trim()
          : '';
      if (!stripeCfg.configured || !stripeSubId) {
        res.json({
          synced: true,
          status: subDoc.data.status || 'none',
          expiresAt: subDoc.data.expiresAt,
        });
        return;
      }

      const stripeRes = await fetch(
        `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(stripeSubId)}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${stripeCfg.secretKey}` },
        }
      );
      if (!stripeRes.ok) {
        res.json({
          synced: false,
          status: subDoc.data.status || 'none',
          expiresAt: subDoc.data.expiresAt,
        });
        return;
      }

      const stripeSub = (await stripeRes.json()) as {
        status?: string;
        current_period_end?: number;
        trial_end?: number | null;
        cancel_at_period_end?: boolean;
      };
      const parsedCurrentExpires =
        subDoc.data.expiresAt instanceof Date
          ? subDoc.data.expiresAt.getTime()
          : typeof subDoc.data.expiresAt === 'string'
          ? Date.parse(subDoc.data.expiresAt)
          : NaN;
      const currentExpiresMs = Number.isFinite(parsedCurrentExpires) ? parsedCurrentExpires : 0;
      const rawEndSec =
        stripeSub.status === 'trialing' && typeof stripeSub.trial_end === 'number'
          ? stripeSub.trial_end
          : stripeSub.current_period_end;
      const stripeEndMs =
        typeof rawEndSec === 'number' ? rawEndSec * 1000 : 0;

      const wasTrialPayment = subDoc.data.paymentStatus === 'trial';
      const becamePaidFromTrial = wasTrialPayment && stripeSub.status === 'active';
      const periodExtended = stripeEndMs > currentExpiresMs + 60_000;
      const targetNextStatus = stripeSub.cancel_at_period_end ? 'cancelled' : 'active';
      const targetAutoRenew = !stripeSub.cancel_at_period_end;
      const statusChanged =
        (stripeSub.status === 'active' || stripeSub.status === 'trialing') &&
        (subDoc.data.status !== targetNextStatus ||
          Boolean(subDoc.data.autoRenew) !== targetAutoRenew);

      if (
        (stripeSub.status === 'active' || stripeSub.status === 'trialing') &&
        (periodExtended || becamePaidFromTrial || statusChanged)
      ) {
        const effectiveEndMs =
          stripeEndMs > Date.now() + 60_000 ? stripeEndMs : currentExpiresMs;
        const newExpires = new Date(effectiveEndMs);
        const planId = parsePlanId(subDoc.data.planId) || 'monthly';
        const plan = PREMIUM_PLAN_SPECS[planId];
        const isStillTrial = stripeSub.status === 'trialing';
        const nextAmount = isStillTrial ? 0 : plan.amountGrosze;
        const sessionId =
          typeof subDoc.data.stripeSessionId === 'string'
            ? subDoc.data.stripeSessionId
            : `cs_live_${crypto.randomBytes(12).toString('hex')}`;
        const payId = `pay_renew_${rawEndSec || Date.now()}`;

        const syncWrites: FirestoreWrite[] = [
          {
            currentDocument: { exists: true },
            update: {
              name: getFullDocumentName(config, 'subscriptions', caller.uid),
              fields: toFirestoreFields({
                status: targetNextStatus,
                autoRenew: targetAutoRenew,
                paymentStatus: isStillTrial ? 'trial' : 'paid',
                amountGrosze: nextAmount,
                expiresAt: newExpires,
              }),
            },
            updateMask: {
              fieldPaths: [
                'status',
                'autoRenew',
                'paymentStatus',
                'amountGrosze',
                'expiresAt',
                'updatedAt',
              ],
            },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
          },
          {
            currentDocument: { exists: true },
            update: {
              name: getFullDocumentName(config, 'users', caller.uid),
              fields: toFirestoreFields({
                premiumStatus: targetNextStatus,
                premiumAutoRenew: targetAutoRenew,
                premiumExpiresAt: newExpires,
              }),
            },
            updateMask: {
              fieldPaths: ['premiumStatus', 'premiumAutoRenew', 'premiumExpiresAt', 'updatedAt'],
            },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
          },
        ];

        if ((periodExtended || becamePaidFromTrial) && !isStillTrial) {
          const existingPay = await getFirestoreDoc(
            config,
            caller.idToken,
            `subscriptions/${caller.uid}/payments`,
            payId
          ).catch(() => null);
          if (!existingPay) {
            syncWrites.push({
              currentDocument: { exists: false },
              update: {
                name: getFullDocumentName(config, `subscriptions/${caller.uid}/payments`, payId),
                fields: toFirestoreFields({
                  uid: caller.uid,
                  planId: plan.id,
                  amountGrosze: plan.amountGrosze,
                  currency: 'PLN',
                  provider: 'stripe',
                  stripeSessionId: sessionId,
                  status: 'paid',
                  periodStart: new Date(currentExpiresMs || Date.now()),
                  periodEnd: newExpires,
                }),
              },
              updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
            });
          }
          syncWrites.push(
            buildPremiumNotificationWrite({
              config,
              notifId: `prem_renew_${rawEndSec || Date.now()}`,
              recipientId: caller.uid,
              title: 'Potwierdzenie odnowienia Vibely Premium',
              previewText: `Twoja subskrypcja (${plan.labelPl}) została aktywowana/odnowiona do ${newExpires.toLocaleDateString('pl-PL')}.`,
              entityId: 'premium_renewed',
            })
          );
        }

        await commitFirestoreWrites(config, caller.idToken, syncWrites);

        if ((periodExtended || becamePaidFromTrial) && !isStillTrial) {
          await dispatchUserPremiumEmail({
            caller,
            req,
            logId: `eml_renew_${rawEndSec || Date.now()}_${caller.uid.slice(0, 12)}`,
            eventType: 'subscription_renewed',
            planId: plan.id,
            planName: plan.labelPl,
            priceFormattedPln: plan.priceFormattedPln,
            expiresAtIso: newExpires.toISOString(),
            remainingDays: plan.durationDays,
            transactionId: sessionId,
          }).catch(() => null);
        }

        res.json({
          synced: true,
          renewed: periodExtended || becamePaidFromTrial,
          status: targetNextStatus,
          expiresAt: newExpires.toISOString(),
        });
        return;
      }

      if (stripeSub.status === 'past_due' || stripeSub.status === 'unpaid') {
        const errId = `perr_renew_${stripeSub.status}_${Date.now()}`;
        await commitFirestoreWrites(config, caller.idToken, [
          {
            currentDocument: { exists: false },
            update: {
              name: getFullDocumentName(config, 'premiumPaymentErrors', errId),
              fields: toFirestoreFields({
                uid: caller.uid,
                planId: parsePlanId(subDoc.data.planId) || 'monthly',
                provider: 'stripe',
                errorCode: `STRIPE_${stripeSub.status.toUpperCase()}`,
                errorMessage: 'Nieudana płatność odnowienia subskrypcji w Stripe.',
              }),
            },
            updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
          },
          buildPremiumNotificationWrite({
            config,
            notifId: `prem_fail_renew_${caller.uid.slice(0, 12)}_${Math.floor(Date.now() / 86400000)}`,
            recipientId: caller.uid,
            title: 'Nieudana płatność odnowienia Vibely Premium',
            previewText:
              'Nie udało się pobrać opłaty za kolejny okres. Zaktualizuj metodę płatności w Stripe, aby uniknąć blokady.',
            entityId: 'premium_payment_failed',
          }),
        ]).catch(() => null);

        const failPlanId = parsePlanId(subDoc.data.planId) || 'monthly';
        const failPlan = PREMIUM_PLAN_SPECS[failPlanId];
        await dispatchUserPremiumEmail({
          caller,
          req,
          logId: `eml_fail_${caller.uid.slice(0, 12)}_${Math.floor(Date.now() / 86400000)}`,
          eventType: 'payment_failed',
          planId: failPlanId,
          planName: failPlan.labelPl,
          priceFormattedPln: failPlan.priceFormattedPln,
          expiresAtIso: String(subDoc.data.expiresAt || ''),
        }).catch(() => null);
      }

      res.json({
        synced: true,
        status: subDoc.data.status || 'none',
        expiresAt: subDoc.data.expiresAt,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // POST /api/premium/customer-portal - Open Stripe Customer Billing Portal
  // ---------------------------------------------------------------------------
  router.post('/customer-portal', async (req, res) => {
    try {
      const caller = await verifyCaller(req);
      const stripeCfg = getStripeConfig();
      if (!stripeCfg.configured) {
        res.status(503).json({
          code: 'PAYMENTS_NOT_CONFIGURED',
          error: 'Stripe nie jest skonfigurowany na serwerze.',
        });
        return;
      }

      const subDoc = await getFirestoreDoc(
        config,
        caller.idToken,
        'subscriptions',
        caller.uid
      ).catch(() => null);
      const customerId =
        typeof subDoc?.data?.stripeCustomerId === 'string'
          ? subDoc.data.stripeCustomerId.trim()
          : '';
      if (!customerId) {
        res.status(400).json({
          code: 'NO_STRIPE_CUSTOMER',
          error:
            'Twoja subskrypcja nie posiada jeszcze powiązanego profilu klienta Stripe (aktywuj płatny plan w Stripe, aby zarządzać kartą i fakturami).',
        });
        return;
      }

      const origin = resolveSafeReturnOrigin(req);
      const form = new URLSearchParams();
      form.set('customer', customerId);
      form.set('return_url', `${origin}/settings?section=premium&tab=manage`);

      const portalRes = await fetch(
        'https://api.stripe.com/v1/billing_portal/sessions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeCfg.secretKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );
      const portalData = (await portalRes.json().catch(() => ({}))) as {
        url?: string;
        error?: { message?: string };
      };
      if (!portalRes.ok || !portalData.url) {
        res.status(502).json({
          code: 'STRIPE_PORTAL_FAILED',
          error:
            portalData.error?.message ||
            'Nie udało się otworzyć portalu rozliczeń Stripe (upewnij się, że Customer Portal jest włączony w Stripe Dashboard).',
        });
        return;
      }

      res.json({ url: portalData.url });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // POST /api/premium/check-trial-reminder - Idempotent trial-ending email & alert
  // ---------------------------------------------------------------------------
  router.post('/check-trial-reminder', async (req, res) => {
    try {
      const caller = await verifyCaller(req);
      const [subDoc, userDoc] = await Promise.all([
        getFirestoreDoc(config, caller.idToken, 'subscriptions', caller.uid).catch(
          () => null
        ),
        getFirestoreDoc(config, caller.idToken, 'users', caller.uid).catch(
          () => null
        ),
      ]);

      if (!subDoc) {
        res.json({ checked: true, eligible: false, reason: 'no_subscription' });
        return;
      }

      const isTrial =
        subDoc.data.provider === 'trial' || subDoc.data.paymentStatus === 'trial';
      const status = String(subDoc.data.status || 'none');
      const expiresIso = String(subDoc.data.expiresAt || '');
      const expiresMs = new Date(expiresIso).getTime();
      const msRemaining = expiresMs - Date.now();
      const daysRemaining = Math.ceil(msRemaining / (24 * 60 * 60 * 1000));

      if (
        !isTrial ||
        (status !== 'active' && status !== 'cancelled') ||
        !Number.isFinite(expiresMs) ||
        msRemaining <= 0 ||
        daysRemaining > 3
      ) {
        res.json({ checked: true, eligible: false, daysRemaining });
        return;
      }

      const expiryDayKey =
        expiresIso.slice(0, 10).replace(/[^0-9]/g, '') || 'soon';
      const notifId = `prem_exp_${caller.uid.slice(0, 24)}_${expiryDayKey}`;
      const existingNotif = await getFirestoreDoc(
        config,
        caller.idToken,
        'notifications',
        notifId
      ).catch(() => null);
      if (!existingNotif) {
        await commitFirestoreWrites(config, caller.idToken, [
          buildPremiumNotificationWrite({
            config,
            notifId,
            recipientId: caller.uid,
            title: `Okres próbny Vibely Premium kończy się za ${daysRemaining} dni`,
            previewText:
              'Wybierz plan Miesięczny (0,50 zł), 3 Miesiące (20,99 zł) lub Roczny (80,00 zł), aby zachować ramki i motywy.',
            entityId: 'premium_expiring_soon',
          }),
        ]).catch(() => null);
      }

      const emailOutcome = await dispatchUserPremiumEmail({
        caller,
        req,
        logId: `eml_trial_end_${caller.uid.slice(0, 20)}_${expiryDayKey}`,
        eventType: 'trial_ending_soon',
        planId: 'monthly',
        planName: 'Vibely Premium · 7 dni próbnych',
        priceFormattedPln: '0,00 zł',
        expiresAtIso: expiresIso,
        remainingDays: daysRemaining,
        transactionId:
          typeof subDoc.data.providerTransactionId === 'string'
            ? subDoc.data.providerTransactionId
            : undefined,
        recipientName:
          typeof userDoc?.data?.displayName === 'string'
            ? userDoc.data.displayName
            : undefined,
      });

      res.json({
        checked: true,
        eligible: true,
        daysRemaining,
        alreadySent: Boolean(emailOutcome.alreadySent),
        skippedByPreference: Boolean(emailOutcome.skippedByPreference),
        emailNotification: emailOutcome.result ?? null,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // POST /api/premium/test-email - Send test Premium email to caller's own email
  // ---------------------------------------------------------------------------
  router.post('/test-email', async (req, res) => {
    try {
      const caller = await verifyCaller(req);
      const userDoc = await getFirestoreDoc(
        config,
        caller.idToken,
        'users',
        caller.uid
      ).catch(() => null);
      const subDoc = await getFirestoreDoc(
        config,
        caller.idToken,
        'subscriptions',
        caller.uid
      ).catch(() => null);

      const planId = parsePlanId(subDoc?.data?.planId) || 'monthly';
      const plan = PREMIUM_PLAN_SPECS[planId];
      const expiresAtIso =
        typeof subDoc?.data?.expiresAt === 'string'
          ? subDoc.data.expiresAt
          : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const emailOutcome = await dispatchUserPremiumEmail({
        caller,
        req,
        logId: `eml_test_${caller.uid.slice(0, 14)}_${Date.now()}`,
        eventType: 'test_preview',
        planId,
        planName: plan.labelPl,
        priceFormattedPln: plan.priceFormattedPln,
        expiresAtIso,
        recipientName:
          typeof userDoc?.data?.displayName === 'string'
            ? userDoc.data.displayName
            : undefined,
        forceEvenIfOptedOut: true,
      });

      res.json({
        ok: emailOutcome.result?.status === 'sent',
        emailConfig: (() => {
          const cfg = getEmailProviderConfig();
          return {
            configured: cfg.configured,
            provider: cfg.provider,
            missingEnvVars: cfg.missingEnvVars,
          };
        })(),
        result: emailOutcome.result ?? null,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // GET /api/premium/email-logs - Caller's own Premium email delivery history
  // ---------------------------------------------------------------------------
  router.get('/email-logs', async (req, res) => {
    try {
      const caller = await verifyCaller(req);
      const docs = await runFirestoreQuery(config, caller.idToken, {
        from: [{ collectionId: 'premiumEmailLogs' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'uid' },
            op: 'EQUAL',
            value: { stringValue: caller.uid },
          },
        },
        limit: 25,
      }).catch(() => []);

      const logs = docs
        .map((docItem) => ({
          id: docItem.id,
          uid: String(docItem.data.uid || caller.uid),
          eventType: String(docItem.data.eventType || 'test_preview'),
          planId:
            typeof docItem.data.planId === 'string'
              ? docItem.data.planId
              : undefined,
          recipientMasked: String(docItem.data.recipientMasked || ''),
          subject: String(docItem.data.subject || ''),
          provider: String(docItem.data.provider || 'none'),
          status: String(docItem.data.status || 'skipped_unconfigured'),
          providerMessageId:
            typeof docItem.data.providerMessageId === 'string'
              ? docItem.data.providerMessageId
              : undefined,
          errorMessage:
            typeof docItem.data.errorMessage === 'string'
              ? docItem.data.errorMessage
              : undefined,
          createdAt: String(
            docItem.data.createdAt || new Date().toISOString()
          ),
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const cfg = getEmailProviderConfig();
      res.json({
        emailConfig: {
          configured: cfg.configured,
          provider: cfg.provider,
          missingEnvVars: cfg.missingEnvVars,
        },
        logs,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // GET /api/premium/catalog - List active admin-published gallery items
  // ---------------------------------------------------------------------------
  router.get('/catalog', async (req, res) => {
    try {
      const caller = await verifyCaller(req);
      const docs = await runFirestoreQuery(config, caller.idToken, {
        from: [{ collectionId: 'premiumCatalog' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'active' },
            op: 'EQUAL',
            value: { booleanValue: true },
          },
        },
        limit: 60,
      }).catch(() => []);

      const items = docs.map((docItem) => ({
        id: docItem.id,
        category: String(docItem.data.category || 'theme'),
        name: String(docItem.data.name || ''),
        description: String(docItem.data.description || ''),
        primaryHex: String(docItem.data.primaryHex || '#FFD700'),
        secondaryHex:
          typeof docItem.data.secondaryHex === 'string'
            ? docItem.data.secondaryHex
            : undefined,
        previewImageUrl:
          typeof docItem.data.previewImageUrl === 'string'
            ? docItem.data.previewImageUrl
            : undefined,
        active: Boolean(docItem.data.active),
        createdBy: String(docItem.data.createdBy || ''),
        createdAt: String(docItem.data.createdAt || new Date().toISOString()),
        updatedAt: String(docItem.data.updatedAt || new Date().toISOString()),
      }));

      res.json({ items });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  return router;
}
