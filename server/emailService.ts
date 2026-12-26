import process from 'node:process';
import nodemailer from 'nodemailer';
import {
  getFullDocumentName,
  toFirestoreFields,
  type FirestoreConfig,
  type FirestoreWrite,
} from './firestoreRest.ts';

export type PremiumEmailEventType =
  | 'purchase_success'
  | 'trial_started'
  | 'trial_ending_soon'
  | 'subscription_renewed'
  | 'subscription_cancelled'
  | 'payment_failed'
  | 'test_preview';

export type EmailDeliveryStatus =
  | 'sent'
  | 'skipped_unconfigured'
  | 'failed';

export type EmailProviderType = 'resend' | 'smtp' | 'none';

export interface EmailProviderStatus {
  configured: boolean;
  provider: EmailProviderType;
  fromAddress: string;
  missingEnvVars: string[];
}

export interface PremiumEmailSendInput {
  toEmail: string;
  recipientName?: string;
  eventType: PremiumEmailEventType;
  planName: string;
  priceFormattedPln: string;
  expiresAtIso?: string;
  remainingDays?: number;
  transactionId?: string;
  appOrigin?: string;
  language?: 'pl' | 'en';
}

export interface PremiumEmailSendResult {
  status: EmailDeliveryStatus;
  provider: EmailProviderType;
  subject: string;
  recipientMasked: string;
  providerMessageId?: string;
  errorMessage?: string;
}

function sanitizeHeaderValue(raw: string): string {
  return raw.replace(/[\r\n]+/g, ' ').trim();
}

export function isValidEmailAddress(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254 || /[\r\n]/.test(trimmed)) {
    return false;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function maskEmailAddress(email: string): string {
  const clean = email.trim().toLowerCase();
  const atIdx = clean.indexOf('@');
  if (atIdx <= 0) return '***';
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx + 1);
  const prefix = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSafeManageUrl(appOrigin?: string): string {
  const fallback = 'https://vibely.app/settings?section=premium';
  const raw = (appOrigin || process.env.APP_URL || '').trim();
  if (!raw) return fallback;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return fallback;
    }
    return `${parsed.origin}/settings?section=premium`;
  } catch {
    return fallback;
  }
}

export function getEmailProviderConfig(): EmailProviderStatus & {
  resendApiKey: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
} {
  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const smtpHost = (process.env.SMTP_HOST || '').trim();
  const smtpPortRaw = Number((process.env.SMTP_PORT || '587').trim());
  const smtpPort = Number.isFinite(smtpPortRaw) && smtpPortRaw > 0 ? smtpPortRaw : 587;
  const smtpSecure =
    (process.env.SMTP_SECURE || '').trim().toLowerCase() === 'true' || smtpPort === 465;
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = (process.env.SMTP_PASS || '').trim();
  const fromAddress =
    sanitizeHeaderValue(process.env.EMAIL_FROM || '') || 'Vibely Premium <no-reply@vibely.app>';

  const hasResend = Boolean(resendApiKey);
  const hasSmtp = Boolean(smtpHost && smtpUser && smtpPass);

  const missingEnvVars: string[] = [];
  if (!hasResend && !hasSmtp) {
    missingEnvVars.push('RESEND_API_KEY (or SMTP_HOST, SMTP_USER, SMTP_PASS)');
  }
  if (!(process.env.EMAIL_FROM || '').trim()) {
    missingEnvVars.push('EMAIL_FROM');
  }

  return {
    configured: hasResend || hasSmtp,
    provider: hasResend ? 'resend' : hasSmtp ? 'smtp' : 'none',
    fromAddress,
    missingEnvVars,
    resendApiKey,
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
  };
}

function formatDateForEmail(iso: string | undefined, isEn: boolean): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString(isEn ? 'en-GB' : 'pl-PL', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function buildPremiumEmailTemplate(input: PremiumEmailSendInput): {
  subject: string;
  html: string;
  text: string;
} {
  const isEn = input.language === 'en';
  const safeName = (input.recipientName || (isEn ? 'Creator' : 'Twórco')).trim().slice(0, 64);
  const safePlan = input.planName.trim().slice(0, 80);
  const safePrice = input.priceFormattedPln.trim().slice(0, 40);
  const formattedExpiry = formatDateForEmail(input.expiresAtIso, isEn);
  const manageUrl = sanitizeSafeManageUrl(input.appOrigin);
  const safeTxId = (input.transactionId || '—').trim().slice(0, 96);
  const daysLeft = Math.max(0, Math.round(input.remainingDays ?? 0));

  let subject = '';
  let eyebrow = 'VIBELY PREMIUM';
  let heading = '';
  let lead = '';
  let ctaLabel = isEn ? 'Manage Vibely Premium' : 'Zarządzaj Vibely Premium';
  let highlightNote = '';

  switch (input.eventType) {
    case 'purchase_success':
      subject = isEn
        ? `Vibely Premium confirmed — ${safePlan}`
        : `Potwierdzenie zakupu Vibely Premium — ${safePlan}`;
      eyebrow = isEn ? 'PURCHASE CONFIRMED' : 'POTWIERDZENIE ZAKUPU';
      heading = isEn ? 'Welcome to Vibely Premium' : 'Witaj w Vibely Premium';
      lead = isEn
        ? `Hi ${safeName}, thank you for activating ${safePlan}. All animated avatar frames, 15+ backgrounds, custom HEX accents, and exclusive themes are now unlocked on your account.`
        : `Cześć ${safeName}! Dziękujemy za aktywację planu ${safePlan}. Wszystkie animowane ramki awatara, ponad 15 teł, własne kolory HEX oraz ekskluzywne motywy są już odblokowane na Twoim koncie.`;
      highlightNote = isEn
        ? 'Your Premium frame is immediately ready in Settings → Vibely Premium.'
        : 'Twoja ramka i motywy są gotowe do użycia w Ustawieniach → Vibely Premium.';
      break;

    case 'trial_started':
      subject = isEn
        ? 'Your 7-day Vibely Premium free trial is active'
        : 'Twój 7-dniowy okres próbny Vibely Premium jest aktywny';
      eyebrow = isEn ? '7-DAY FREE TRIAL' : '7 DNI PRÓBNYCH';
      heading = isEn ? 'Your 7-day trial has begun' : 'Rozpoczęto 7-dniowy okres próbny';
      lead = isEn
        ? `Hi ${safeName}, you now have 7 days of full Vibely Premium access for 0,00 zł. No automatic charge will happen when the trial ends.`
        : `Cześć ${safeName}! Przez najbliższe 7 dni korzystasz z pełnego dostępu Vibely Premium za 0,00 zł. Po zakończeniu okresu próbnego nie pobierzemy automatycznej opłaty.`;
      highlightNote = isEn
        ? 'Plans start at 0,50 zł / month (20,99 zł / 3 months or 80,00 zł / year) if you choose to continue.'
        : 'Jeśli zechcesz przedłużyć dostęp po okresie próbnym, ceny zaczynają się od 0,50 zł / mies. (20,99 zł / 3 mies. lub 80,00 zł / rok).';
      break;

    case 'trial_ending_soon':
      subject = isEn
        ? `Reminder: Your Vibely Premium trial ends in ${daysLeft || 1} day(s)`
        : `Przypomnienie: Twój okres próbny Vibely Premium kończy się za ${daysLeft || 1} dni`;
      eyebrow = isEn ? 'TRIAL ENDING SOON' : 'KONIEC OKRESU PRÓBNEGO';
      heading = isEn
        ? `Only ${daysLeft || 1} day(s) left in your free trial`
        : `Zostało tylko ${daysLeft || 1} dni okresu próbnego`;
      lead = isEn
        ? `Hi ${safeName}, your 7-day Vibely Premium free trial expires on ${formattedExpiry}. Your saved frames, background, and theme settings will be preserved safely so you can reactivate them anytime.`
        : `Cześć ${safeName}! Twój 7-dniowy okres próbny Vibely Premium wygasa ${formattedExpiry}. Twoje zapisane ustawienia ramek, tła i motywu zostaną zachowane na koncie, abyś mógł wrócić do nich w dowolnym momencie.`;
      ctaLabel = isEn ? 'Choose a Premium Plan' : 'Wybierz plan Premium';
      highlightNote = isEn
        ? 'Choose Monthly (0,50 zł), 3 Months (20,99 zł), or Yearly (80,00 zł).'
        : 'Wybierz plan Miesięczny (0,50 zł), 3 Miesiące (20,99 zł) lub Roczny (80,00 zł).';
      break;

    case 'subscription_renewed':
      subject = isEn
        ? `Vibely Premium renewed — ${safePlan}`
        : `Potwierdzenie odnowienia Vibely Premium — ${safePlan}`;
      eyebrow = isEn ? 'RENEWAL CONFIRMED' : 'ODNOWIENIE SUBSKRYPCJI';
      heading = isEn ? 'Your Premium access was renewed' : 'Twoja subskrypcja została odnowiona';
      lead = isEn
        ? `Hi ${safeName}, your ${safePlan} subscription has been renewed successfully and remains active until ${formattedExpiry}.`
        : `Cześć ${safeName}! Twoja subskrypcja (${safePlan}) została pomyślnie odnowiona i pozostaje aktywna do ${formattedExpiry}.`;
      break;

    case 'subscription_cancelled':
      subject = isEn
        ? 'Vibely Premium auto-renewal cancelled'
        : 'Potwierdzenie anulowania automatycznego odnawiania Vibely Premium';
      eyebrow = isEn ? 'RENEWAL CANCELLED' : 'ANULOWANO ODNAWIANIE';
      heading = isEn ? 'Auto-renewal has been turned off' : 'Automatyczne odnawianie zostało wyłączone';
      lead = isEn
        ? `Hi ${safeName}, automatic renewal for ${safePlan} is off. You keep full Premium access until ${formattedExpiry}.`
        : `Cześć ${safeName}! Automatyczne odnawianie planu ${safePlan} zostało wyłączone. Zachowujesz pełny dostęp do funkcji Premium aż do ${formattedExpiry}.`;
      break;

    case 'payment_failed':
      subject = isEn
        ? 'Action required: Vibely Premium payment failed'
        : 'Nieudana płatność Vibely Premium — wymagana uwaga';
      eyebrow = isEn ? 'PAYMENT ALERT' : 'PROBLEM Z PŁATNOŚCIĄ';
      heading = isEn ? 'We could not process your payment' : 'Nie udało się zrealizować płatności';
      lead = isEn
        ? `Hi ${safeName}, your recent payment attempt for ${safePlan} was not completed. Please review your payment method in Settings → Vibely Premium.`
        : `Cześć ${safeName}! Ostatnia próba płatności za plan ${safePlan} nie została ukończona. Sprawdź metodę płatności w zakładce Ustawienia → Vibely Premium.`;
      ctaLabel = isEn ? 'Review Billing Status' : 'Sprawdź status płatności';
      break;

    case 'test_preview':
    default:
      subject = isEn
        ? 'Vibely Premium — Email notifications test'
        : 'Vibely Premium — test powiadomień e-mail';
      eyebrow = isEn ? 'DELIVERY TEST' : 'TEST POWIADOMIEŃ';
      heading = isEn ? 'Email notifications are ready' : 'Powiadomienia e-mail są aktywne';
      lead = isEn
        ? `Hi ${safeName}, this is a test email from Vibely Premium confirming that purchase receipts and trial-ending reminders can reach your inbox.`
        : `Cześć ${safeName}! To wiadomość testowa z Vibely Premium potwierdzająca poprawną konfigurację powiadomień o zakupach i kończącym się okresie próbnym.`;
      break;
  }

  const text = [
    eyebrow,
    heading,
    '',
    lead,
    '',
    `${isEn ? 'Plan' : 'Pakiet'}: ${safePlan}`,
    `${isEn ? 'Amount' : 'Kwota'}: ${safePrice}`,
    `${isEn ? 'Active until' : 'Aktywny do'}: ${formattedExpiry}`,
    `${isEn ? 'Reference' : 'Numer referencyjny'}: ${safeTxId}`,
    highlightNote ? `\n${highlightNote}` : '',
    '',
    `${ctaLabel}: ${manageUrl}`,
    '',
    isEn
      ? 'You received this email because Premium email notifications are enabled in Vibely Settings.'
      : 'Otrzymujesz tę wiadomość, ponieważ powiadomienia e-mail są włączone w Twoich Ustawieniach Vibely.',
  ]
    .filter(Boolean)
    .join('\n');

  const html = `<!doctype html>
<html lang="${isEn ? 'en' : 'pl'}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#070709;color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#070709;padding:28px 14px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:linear-gradient(160deg,#15120A 0%,#0B0B0F 55%,#09090C 100%);border:1px solid rgba(212,175,55,0.38);border-radius:20px;overflow:hidden;">
            <tr>
              <td style="padding:26px 28px 18px;border-bottom:1px solid rgba(212,175,55,0.2);">
                <div style="font-size:11px;font-weight:700;letter-spacing:0.18em;color:#F5D061;text-transform:uppercase;">
                  ${escapeHtml(eyebrow)}
                </div>
                <h1 style="margin:10px 0 0;font-size:22px;line-height:1.25;font-weight:700;color:#FFF7D6;">
                  ${escapeHtml(heading)}
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 28px;">
                <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#E2E8F0;">
                  ${escapeHtml(lead)}
                </p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#111015;border:1px solid rgba(255,255,255,0.1);border-radius:14px;padding:14px 16px;margin-bottom:18px;">
                  <tr>
                    <td style="padding:5px 0;font-size:12px;color:#94A3B8;">${escapeHtml(isEn ? 'Plan' : 'Pakiet')}</td>
                    <td align="right" style="padding:5px 0;font-size:13px;font-weight:700;color:#FFFFFF;">${escapeHtml(safePlan)}</td>
                  </tr>
                  <tr>
                    <td style="padding:5px 0;font-size:12px;color:#94A3B8;">${escapeHtml(isEn ? 'Amount' : 'Kwota')}</td>
                    <td align="right" style="padding:5px 0;font-size:13px;font-weight:700;color:#F5D061;">${escapeHtml(safePrice)}</td>
                  </tr>
                  <tr>
                    <td style="padding:5px 0;font-size:12px;color:#94A3B8;">${escapeHtml(isEn ? 'Active until' : 'Aktywny do')}</td>
                    <td align="right" style="padding:5px 0;font-size:13px;font-weight:600;color:#FFFFFF;">${escapeHtml(formattedExpiry)}</td>
                  </tr>
                  <tr>
                    <td style="padding:5px 0;font-size:12px;color:#94A3B8;">${escapeHtml(isEn ? 'Reference' : 'Nr referencyjny')}</td>
                    <td align="right" style="padding:5px 0;font-size:11px;font-family:monospace;color:#CBD5E1;">${escapeHtml(safeTxId)}</td>
                  </tr>
                </table>

                ${
                  highlightNote
                    ? `<p style="margin:0 0 18px;font-size:12px;line-height:1.5;color:#FDE68A;background:rgba(212,175,55,0.1);border:1px solid rgba(212,175,55,0.25);border-radius:10px;padding:10px 12px;">${escapeHtml(highlightNote)}</p>`
                    : ''
                }

                <table role="presentation" cellspacing="0" cellpadding="0">
                  <tr>
                    <td style="border-radius:12px;background:linear-gradient(90deg,#B8860B,#FFD700);">
                      <a href="${escapeHtml(manageUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;font-size:13px;font-weight:700;color:#101010;text-decoration:none;border-radius:12px;">
                        ${escapeHtml(ctaLabel)}
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px 22px;border-top:1px solid rgba(255,255,255,0.08);font-size:11px;line-height:1.5;color:#94A3B8;">
                ${escapeHtml(
                  isEn
                    ? 'You received this transactional email because email notifications are enabled in your Vibely Settings.'
                    : 'Otrzymujesz tę wiadomość transakcyjną, ponieważ powiadomienia e-mail są włączone w Ustawieniach konta Vibely.'
                )}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}

export async function sendPremiumTransactionalEmail(
  input: PremiumEmailSendInput
): Promise<PremiumEmailSendResult> {
  const cleanEmail = input.toEmail.trim().toLowerCase();
  const recipientMasked = maskEmailAddress(cleanEmail);
  const { subject, html, text } = buildPremiumEmailTemplate(input);

  if (!isValidEmailAddress(cleanEmail)) {
    return {
      status: 'failed',
      provider: 'none',
      subject,
      recipientMasked,
      errorMessage: 'Brak prawidłowego adresu e-mail odbiorcy.',
    };
  }

  const cfg = getEmailProviderConfig();
  if (!cfg.configured) {
    return {
      status: 'skipped_unconfigured',
      provider: 'none',
      subject,
      recipientMasked,
      errorMessage:
        'Dostawca poczty e-mail nie został jeszcze skonfigurowany na serwerze (RESEND_API_KEY lub SMTP_HOST/SMTP_USER/SMTP_PASS).',
    };
  }

  if (cfg.provider === 'resend') {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: cfg.fromAddress,
          to: [cleanEmail],
          subject: sanitizeHeaderValue(subject),
          html,
          text,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        id?: string;
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok || !payload.id) {
        return {
          status: 'failed',
          provider: 'resend',
          subject,
          recipientMasked,
          errorMessage:
            payload.error?.message || payload.message || `Resend error (${res.status})`,
        };
      }
      return {
        status: 'sent',
        provider: 'resend',
        subject,
        recipientMasked,
        providerMessageId: payload.id,
      };
    } catch (err) {
      return {
        status: 'failed',
        provider: 'resend',
        subject,
        recipientMasked,
        errorMessage: err instanceof Error ? err.message : 'Resend network error',
      };
    }
  }

  // SMTP via Nodemailer
  try {
    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: cfg.smtpPort,
      secure: cfg.smtpSecure,
      auth: {
        user: cfg.smtpUser,
        pass: cfg.smtpPass,
      },
    });
    const info = await transporter.sendMail({
      from: cfg.fromAddress,
      to: cleanEmail,
      subject: sanitizeHeaderValue(subject),
      text,
      html,
    });
    return {
      status: 'sent',
      provider: 'smtp',
      subject,
      recipientMasked,
      providerMessageId: info.messageId ? String(info.messageId).slice(0, 160) : undefined,
    };
  } catch (err) {
    return {
      status: 'failed',
      provider: 'smtp',
      subject,
      recipientMasked,
      errorMessage: err instanceof Error ? err.message : 'SMTP delivery error',
    };
  }
}

export function buildPremiumEmailLogWrite(params: {
  config: FirestoreConfig;
  logId: string;
  uid: string;
  eventType: PremiumEmailEventType;
  result: PremiumEmailSendResult;
  planId?: 'monthly' | 'quarterly' | 'yearly';
}): FirestoreWrite {
  const safeId =
    params.logId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) ||
    `eml_${Date.now()}`;
  return {
    currentDocument: { exists: false },
    update: {
      name: getFullDocumentName(params.config, 'premiumEmailLogs', safeId),
      fields: toFirestoreFields({
        uid: params.uid,
        eventType: params.eventType,
        ...(params.planId ? { planId: params.planId } : {}),
        recipientMasked: params.result.recipientMasked.slice(0, 120),
        subject: params.result.subject.slice(0, 180),
        provider: params.result.provider,
        status: params.result.status,
        ...(params.result.providerMessageId
          ? { providerMessageId: params.result.providerMessageId.slice(0, 160) }
          : {}),
        ...(params.result.errorMessage
          ? { errorMessage: params.result.errorMessage.slice(0, 320) }
          : {}),
      }),
    },
    updateTransforms: [
      { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
    ],
  };
}

export interface CustomEmailSendInput {
  to: string[];
  cc?: string[];
  bcc?: string[];
  replyTo?: string;
  fromOverride?: string;
  subject: string;
  text: string;
  customHtml?: string;
  useBrandedTemplate?: boolean;
  appOrigin?: string;
}

export interface CustomEmailSendResult {
  status: EmailDeliveryStatus;
  provider: EmailProviderType;
  subject: string;
  to: string[];
  html: string;
  text: string;
  providerMessageId?: string;
  errorMessage?: string;
}

export function parseEmailRecipientList(raw: unknown, maxCount = 20): string[] {
  const candidates: string[] = [];
  if (typeof raw === 'string') {
    candidates.push(...raw.split(/[,;\n]+/));
  } else if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string') {
        candidates.push(...item.split(/[,;\n]+/));
      }
    }
  }
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const entry of candidates) {
    const clean = entry.trim().toLowerCase();
    if (!clean || seen.has(clean)) continue;
    if (!isValidEmailAddress(clean)) continue;
    seen.add(clean);
    valid.push(clean);
    if (valid.length >= maxCount) break;
  }
  return valid;
}

export function sanitizeEmailHtml(rawHtml: string): string {
  const withoutDangerousBlocks = rawHtml
    .replace(
      /<(script|style|iframe|object|embed|svg|math|form|textarea|select|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      ''
    )
    .replace(
      /<\/?(script|style|iframe|object|embed|svg|math|form|input|button|textarea|select|meta|link|base|noscript|frame|frameset)\b[^>]*>/gi,
      ''
    );

  const withoutDangerousAttrs = withoutDangerousBlocks
    .replace(/\s(?:on[a-z]+|srcdoc|formaction|xlink:href)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\b(href|src|action|background|poster)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi, (match, attr, _quoted, dq, sq, bare) => {
      const rawVal = String(dq ?? sq ?? bare ?? '').trim();
      const decoded = rawVal
        .replace(/&#(\d+);?/g, (_, dec) => String.fromCharCode(Number(dec) || 0))
        .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16) || 0))
        .replace(/[\u0000-\u0020\s]+/g, '')
        .toLowerCase();
      if (
        decoded.startsWith('javascript:') ||
        decoded.startsWith('vbscript:') ||
        decoded.startsWith('data:text/html') ||
        decoded.startsWith('data:image/svg')
      ) {
        return `${attr}=""`;
      }
      return match;
    });

  return withoutDangerousAttrs
    .replace(/(?:javascript|vbscript)\s*:/gi, '')
    .trim()
    .slice(0, 75000);
}

export function buildCustomEmailHtml(params: {
  subject: string;
  text: string;
  appOrigin?: string;
}): string {
  const safeSubject = escapeHtml(params.subject.trim().slice(0, 200));
  const safeParagraphs = params.text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#E2E8F0;white-space:pre-line;">${escapeHtml(
          block
        )}</p>`
    )
    .join('\n');
  const appUrl = sanitizeSafeManageUrl(params.appOrigin).replace(
    /\/settings\?section=premium$/,
    ''
  );

  return `<!doctype html>
<html lang="pl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${safeSubject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#070709;color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#070709;padding:28px 14px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#0D0E14;border:1px solid rgba(139,92,246,0.32);border-radius:20px;overflow:hidden;">
            <tr>
              <td style="padding:24px 28px 18px;border-bottom:1px solid rgba(255,255,255,0.08);">
                <div style="font-size:11px;font-weight:700;letter-spacing:0.18em;color:#A78BFA;text-transform:uppercase;">
                  VIBELY
                </div>
                <h1 style="margin:10px 0 0;font-size:21px;line-height:1.3;font-weight:700;color:#FFFFFF;">
                  ${safeSubject}
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px;">
                ${safeParagraphs || `<p style="margin:0;font-size:15px;line-height:1.65;color:#E2E8F0;">${escapeHtml(params.text)}</p>`}
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px 22px;border-top:1px solid rgba(255,255,255,0.08);font-size:11px;line-height:1.5;color:#94A3B8;">
                Wiadomość wysłana z panelu administracyjnego <a href="${escapeHtml(appUrl)}" style="color:#C4B5FD;text-decoration:none;">Vibely</a>.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendCustomOutboundEmail(
  input: CustomEmailSendInput
): Promise<CustomEmailSendResult> {
  const to = parseEmailRecipientList(input.to, 20);
  const cc = parseEmailRecipientList(input.cc, 20);
  const bcc = parseEmailRecipientList(input.bcc, 20);
  const replyToClean = input.replyTo ? sanitizeHeaderValue(input.replyTo) : '';
  const replyTo = replyToClean && isValidEmailAddress(replyToClean) ? replyToClean : undefined;
  const subject = sanitizeHeaderValue(input.subject || '').slice(0, 200);
  const text = (input.text || '').trim().slice(0, 38000);
  const html =
    input.customHtml && input.customHtml.trim() && !input.useBrandedTemplate
      ? sanitizeEmailHtml(input.customHtml)
      : buildCustomEmailHtml({
          subject: subject || 'Wiadomość z Vibely',
          text: text || input.customHtml || '',
          appOrigin: input.appOrigin,
        });

  if (to.length === 0) {
    return {
      status: 'failed',
      provider: 'none',
      subject,
      to,
      html,
      text,
      errorMessage: 'Brak prawidłowego adresu e-mail odbiorcy.',
    };
  }
  if (!subject) {
    return {
      status: 'failed',
      provider: 'none',
      subject,
      to,
      html,
      text,
      errorMessage: 'Temat wiadomości jest wymagany.',
    };
  }

  const cfg = getEmailProviderConfig();
  if (!cfg.configured) {
    return {
      status: 'skipped_unconfigured',
      provider: 'none',
      subject,
      to,
      html,
      text,
      errorMessage:
        'Dostawca poczty e-mail nie został jeszcze skonfigurowany na serwerze (RESEND_API_KEY lub SMTP_HOST/SMTP_USER/SMTP_PASS + EMAIL_FROM).',
    };
  }

  const rawOverride = input.fromOverride ? sanitizeHeaderValue(input.fromOverride) : '';
  const angleMatch = rawOverride ? /^[^<>"]{1,100}<([^<>\s]+@[^<>\s]+)>$/.exec(rawOverride) : null;
  const isSafeOverride = Boolean(
    rawOverride &&
      (isValidEmailAddress(rawOverride) || (angleMatch && isValidEmailAddress(angleMatch[1])))
  );
  const fromAddress = isSafeOverride ? rawOverride.slice(0, 200) : cfg.fromAddress;

  if (cfg.provider === 'resend') {
    try {
      const resendBody: Record<string, unknown> = {
        from: fromAddress,
        to,
        subject,
        html,
        text: text || undefined,
      };
      if (cc.length > 0) resendBody.cc = cc;
      if (bcc.length > 0) resendBody.bcc = bcc;
      if (replyTo) resendBody.reply_to = replyTo;

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(resendBody),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        id?: string;
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok || !payload.id) {
        return {
          status: 'failed',
          provider: 'resend',
          subject,
          to,
          html,
          text,
          errorMessage: (
            payload.error?.message ||
            payload.message ||
            `Resend error (${res.status})`
          ).slice(0, 380),
        };
      }
      return {
        status: 'sent',
        provider: 'resend',
        subject,
        to,
        html,
        text,
        providerMessageId: String(payload.id).slice(0, 160),
      };
    } catch (err) {
      return {
        status: 'failed',
        provider: 'resend',
        subject,
        to,
        html,
        text,
        errorMessage: (err instanceof Error ? err.message : 'Resend network error').slice(0, 380),
      };
    }
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: cfg.smtpPort,
      secure: cfg.smtpSecure,
      auth: {
        user: cfg.smtpUser,
        pass: cfg.smtpPass,
      },
    });
    const info = await transporter.sendMail({
      from: fromAddress,
      to: to.join(', '),
      ...(cc.length > 0 ? { cc: cc.join(', ') } : {}),
      ...(bcc.length > 0 ? { bcc: bcc.join(', ') } : {}),
      ...(replyTo ? { replyTo } : {}),
      subject,
      text: text || undefined,
      html,
    });
    return {
      status: 'sent',
      provider: 'smtp',
      subject,
      to,
      html,
      text,
      providerMessageId: info.messageId ? String(info.messageId).slice(0, 160) : undefined,
    };
  } catch (err) {
    return {
      status: 'failed',
      provider: 'smtp',
      subject,
      to,
      html,
      text,
      errorMessage: (err instanceof Error ? err.message : 'SMTP delivery error').slice(0, 380),
    };
  }
}

