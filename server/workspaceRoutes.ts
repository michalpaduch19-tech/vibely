import express, { type Request, type Response } from 'express';
import {
  buildPremiumEmailTemplate,
  sanitizeEmailHtml,
  type PremiumEmailEventType,
} from './emailService.ts';

function sanitizeHeader(value: string): string {
  return String(value || '')
    .replace(/[\r\n\0]+/g, ' ')
    .trim()
    .slice(0, 240);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function encodeMimeHeaderUtf8(text: string): string {
  const clean = sanitizeHeader(text);
  if (/^[\x20-\x7E]*$/.test(clean)) return clean;
  return `=?UTF-8?B?${Buffer.from(clean, 'utf8').toString('base64')}?=`;
}

function toBase64Url(input: string): string {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function extractGoogleAccessToken(req: Request): string | null {
  const dedicated = req.header('X-Google-Access-Token')?.trim();
  if (dedicated) return dedicated;
  const authHeader = req.header('Authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  return null;
}

function buildRawMimeMessage(params: {
  to: string;
  subject: string;
  html?: string;
  text: string;
  from?: string;
}): string {
  const boundary = `vibely_bnd_${Date.now().toString(36)}`;
  const headers: string[] = [];
  if (params.from && isValidEmail(params.from)) {
    headers.push(`From: ${sanitizeHeader(params.from)}`);
  }
  headers.push(`To: ${sanitizeHeader(params.to)}`);
  headers.push(`Subject: ${encodeMimeHeaderUtf8(params.subject)}`);
  headers.push('MIME-Version: 1.0');

  if (params.html && params.html.trim()) {
    headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);
    return [
      ...headers,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: 8bit',
      '',
      params.text,
      '',
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: 8bit',
      '',
      params.html,
      '',
      `--${boundary}--`,
      '',
    ].join('\r\n');
  }

  headers.push('Content-Type: text/plain; charset="UTF-8"');
  headers.push('Content-Transfer-Encoding: 8bit');
  return [...headers, '', params.text, ''].join('\r\n');
}

export interface WorkspaceContactDto {
  resourceName: string;
  displayName: string;
  emails: string[];
  phones: string[];
  photoUrl?: string;
  source: 'connections' | 'other';
}

interface PeopleApiPerson {
  resourceName?: string;
  names?: Array<{ displayName?: string }>;
  emailAddresses?: Array<{ value?: string }>;
  phoneNumbers?: Array<{ value?: string }>;
  photos?: Array<{ url?: string }>;
}

function mapPerson(person: PeopleApiPerson, source: 'connections' | 'other'): WorkspaceContactDto | null {
  const displayName = (person.names?.[0]?.displayName || '').trim();
  const emails = (person.emailAddresses ?? [])
    .map((e) => (e.value || '').trim().toLowerCase())
    .filter(Boolean);
  const phones = (person.phoneNumbers ?? [])
    .map((p) => (p.value || '').trim())
    .filter(Boolean);
  if (!displayName && emails.length === 0 && phones.length === 0) {
    return null;
  }
  const rawPhoto = person.photos?.[0]?.url;
  const safePhoto =
    typeof rawPhoto === 'string' && rawPhoto.trim().startsWith('https://')
      ? rawPhoto.trim()
      : undefined;
  return {
    resourceName: person.resourceName || `${source}_${displayName}_${emails[0] || phones[0] || ''}`,
    displayName: displayName || emails[0] || phones[0] || 'Kontakt',
    emails,
    phones,
    photoUrl: safePhoto,
    source,
  };
}

export function createWorkspaceRouter() {
  const router = express.Router();

  // POST /api/workspace/gmail/send - Send an email through the user's connected Gmail account
  router.post('/gmail/send', async (req: Request, res: Response) => {
    const accessToken = extractGoogleAccessToken(req);
    if (!accessToken) {
      res.status(401).json({
        error: 'Brak aktywnego połączenia z kontem Google (Gmail). Połącz konto ponownie.',
        code: 'GOOGLE_AUTH_REQUIRED',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      to?: string;
      subject?: string;
      text?: string;
      html?: string;
    };
    const to = typeof body.to === 'string' ? body.to.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 200) : '';
    const text = typeof body.text === 'string' ? body.text.slice(0, 50000) : '';
    const rawHtml = typeof body.html === 'string' ? body.html.slice(0, 75000) : undefined;
    const html = rawHtml ? sanitizeEmailHtml(rawHtml) : undefined;

    if (!isValidEmail(to)) {
      res.status(400).json({ error: 'Podaj prawidłowy adres e-mail odbiorcy.' });
      return;
    }
    if (!subject) {
      res.status(400).json({ error: 'Temat wiadomości nie może być pusty.' });
      return;
    }
    if (!text.trim() && !(html || '').trim()) {
      res.status(400).json({ error: 'Treść wiadomości nie może być pusta.' });
      return;
    }

    const rawMime = buildRawMimeMessage({
      to,
      subject,
      text: text.trim() || 'Wiadomość z aplikacji Vibely.',
      html,
    });

    try {
      const gmailRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: toBase64Url(rawMime) }),
      });

      const payload = (await gmailRes.json().catch(() => ({}))) as {
        id?: string;
        threadId?: string;
        error?: { message?: string; code?: number };
      };

      if (!gmailRes.ok) {
        const status = gmailRes.status === 401 ? 401 : gmailRes.status === 403 ? 403 : 502;
        res.status(status).json({
          error:
            payload.error?.message ||
            (status === 401
              ? 'Sesja Google wygasła. Połącz konto Gmail ponownie.'
              : 'Nie udało się wysłać wiadomości przez Gmail API.'),
          code: status === 401 ? 'GOOGLE_AUTH_REQUIRED' : 'GMAIL_SEND_FAILED',
        });
        return;
      }

      res.json({
        ok: true,
        id: payload.id || null,
        threadId: payload.threadId || null,
        provider: 'gmail',
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Błąd sieci przy połączeniu z Gmail API.',
      });
    }
  });

  // POST /api/workspace/gmail/send-premium-template - Render Vibely Premium email template and send via Gmail
  router.post('/gmail/send-premium-template', async (req: Request, res: Response) => {
    const accessToken = extractGoogleAccessToken(req);
    if (!accessToken) {
      res.status(401).json({
        error: 'Połącz swoje konto Google (Gmail), aby wysyłać potwierdzenia.',
        code: 'GOOGLE_AUTH_REQUIRED',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      toEmail?: string;
      recipientName?: string;
      eventType?: PremiumEmailEventType;
      planId?: 'monthly' | 'quarterly' | 'yearly';
      amountGrosze?: number;
      currency?: string;
      trialEndsAt?: string;
      expiresAt?: string;
      language?: string;
    };

    const toEmail = typeof body.toEmail === 'string' ? body.toEmail.trim() : '';
    if (!isValidEmail(toEmail)) {
      res.status(400).json({ error: 'Brak prawidłowego adresu e-mail odbiorcy.' });
      return;
    }

    const allowedEvents: PremiumEmailEventType[] = [
      'purchase_success',
      'trial_started',
      'trial_ending_soon',
      'subscription_renewed',
      'subscription_cancelled',
      'payment_failed',
      'test_preview',
    ];
    const rawEvent = body.eventType as string | undefined;
    const eventType: PremiumEmailEventType = allowedEvents.includes(rawEvent as PremiumEmailEventType)
      ? (rawEvent as PremiumEmailEventType)
      : rawEvent === 'purchase_confirmed'
      ? 'purchase_success'
      : rawEvent === 'trial_ending'
      ? 'trial_ending_soon'
      : 'test_preview';

    const planNames: Record<'monthly' | 'quarterly' | 'yearly', string> = {
      monthly: 'Vibely Premium — 1 miesiąc',
      quarterly: 'Vibely Premium — 3 miesiące',
      yearly: 'Vibely Premium — 1 rok',
    };
    const defaultAmounts: Record<'monthly' | 'quarterly' | 'yearly', number> = {
      monthly: 50,
      quarterly: 2099,
      yearly: 8000,
    };
    const planKey: 'monthly' | 'quarterly' | 'yearly' =
      body.planId === 'quarterly' || body.planId === 'yearly' ? body.planId : 'monthly';
    const amountGrosze = defaultAmounts[planKey];
    const priceFormattedPln = `${(amountGrosze / 100).toFixed(2).replace('.', ',')} zł`;

    const configuredAppUrl = (process.env.APP_URL || '').trim();
    const safeAppOrigin = /^https?:\/\//i.test(configuredAppUrl) ? configuredAppUrl : undefined;

    const template = buildPremiumEmailTemplate({
      eventType,
      toEmail,
      recipientName: body.recipientName,
      planName: planNames[planKey],
      priceFormattedPln,
      expiresAtIso: body.expiresAt || body.trialEndsAt,
      language: body.language === 'pl' ? 'pl' : 'en',
      appOrigin: safeAppOrigin,
    });

    const rawMime = buildRawMimeMessage({
      to: toEmail,
      subject: template.subject,
      html: template.html,
      text: template.text,
    });

    try {
      const gmailRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: toBase64Url(rawMime) }),
      });

      const payload = (await gmailRes.json().catch(() => ({}))) as {
        id?: string;
        threadId?: string;
        error?: { message?: string };
      };

      if (!gmailRes.ok) {
        const status = gmailRes.status === 401 ? 401 : gmailRes.status === 403 ? 403 : 502;
        res.status(status).json({
          error:
            payload.error?.message ||
            (status === 401
              ? 'Sesja Google wygasła. Połącz konto Gmail ponownie.'
              : 'Nie udało się wysłać szablonu Premium przez Gmail API.'),
          code: status === 401 ? 'GOOGLE_AUTH_REQUIRED' : 'GMAIL_SEND_FAILED',
        });
        return;
      }

      res.json({
        ok: true,
        id: payload.id || null,
        threadId: payload.threadId || null,
        subject: template.subject,
        provider: 'gmail',
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Błąd sieci przy wysyłaniu przez Gmail API.',
      });
    }
  });

  // GET /api/workspace/gmail/recent - Fetch recent Vibely-related Gmail messages metadata
  router.get('/gmail/recent', async (req: Request, res: Response) => {
    const accessToken = extractGoogleAccessToken(req);
    if (!accessToken) {
      res.status(401).json({
        error: 'Połącz konto Google (Gmail), aby zobaczyć historię wiadomości.',
        code: 'GOOGLE_AUTH_REQUIRED',
      });
      return;
    }

    const q = typeof req.query.q === 'string' && req.query.q.trim()
      ? req.query.q.trim().slice(0, 120)
      : 'Vibely';
    const maxResults = Math.min(15, Math.max(1, Number(req.query.limit) || 8));

    try {
      const listUrl = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
      listUrl.searchParams.set('maxResults', String(maxResults));
      listUrl.searchParams.set('q', q);

      const listRes = await fetch(listUrl.toString(), {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const listPayload = (await listRes.json().catch(() => ({}))) as {
        messages?: Array<{ id: string; threadId?: string }>;
        error?: { message?: string };
      };

      if (!listRes.ok) {
        const status = listRes.status === 401 ? 401 : listRes.status === 403 ? 403 : 502;
        res.status(status).json({
          error: listPayload.error?.message || 'Nie udało się pobrać listy wiadomości Gmail.',
          code: status === 401 ? 'GOOGLE_AUTH_REQUIRED' : 'GMAIL_LIST_FAILED',
        });
        return;
      }

      const ids = (listPayload.messages ?? []).slice(0, maxResults);
      const details = await Promise.all(
        ids.map(async (item) => {
          try {
            const msgUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
              item.id
            )}?format=metadata&metadataHeaders=Subject&metadataHeaders=To&metadataHeaders=From&metadataHeaders=Date`;
            const msgRes = await fetch(msgUrl, {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            if (!msgRes.ok) return null;
            const data = (await msgRes.json()) as {
              id: string;
              snippet?: string;
              labelIds?: string[];
              payload?: { headers?: Array<{ name?: string; value?: string }> };
            };
            const headerMap = new Map<string, string>();
            for (const h of data.payload?.headers ?? []) {
              if (h.name && h.value) headerMap.set(h.name.toLowerCase(), h.value);
            }
            return {
              id: data.id,
              subject: headerMap.get('subject') || '(Brak tematu)',
              to: headerMap.get('to') || '',
              from: headerMap.get('from') || '',
              date: headerMap.get('date') || '',
              snippet: data.snippet || '',
              labels: data.labelIds ?? [],
            };
          } catch {
            return null;
          }
        })
      );

      res.json({
        messages: details.filter(Boolean),
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Błąd połączenia z Gmail API.',
      });
    }
  });

  // GET /api/workspace/contacts - Fetch Google Contacts via People API
  router.get('/contacts', async (req: Request, res: Response) => {
    const accessToken = extractGoogleAccessToken(req);
    if (!accessToken) {
      res.status(401).json({
        error: 'Połącz konto Google, aby pobrać Kontakty Google.',
        code: 'GOOGLE_AUTH_REQUIRED',
      });
      return;
    }

    try {
      const connectionsUrl =
        'https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses,phoneNumbers,photos&pageSize=100';
      const otherUrl =
        'https://people.googleapis.com/v1/otherContacts?readMask=names,emailAddresses,phoneNumbers,photos&pageSize=50';

      const [connRes, otherRes] = await Promise.all([
        fetch(connectionsUrl, { headers: { Authorization: `Bearer ${accessToken}` } }),
        fetch(otherUrl, { headers: { Authorization: `Bearer ${accessToken}` } }).catch(() => null),
      ]);

      const connPayload = (await connRes.json().catch(() => ({}))) as {
        connections?: PeopleApiPerson[];
        error?: { message?: string };
      };

      if (!connRes.ok) {
        const status = connRes.status === 401 ? 401 : connRes.status === 403 ? 403 : 502;
        res.status(status).json({
          error:
            connPayload.error?.message ||
            (status === 401
              ? 'Sesja Google wygasła. Połącz Kontakty Google ponownie.'
              : 'Nie udało się pobrać Kontaktów Google.'),
          code: status === 401 ? 'GOOGLE_AUTH_REQUIRED' : 'PEOPLE_FETCH_FAILED',
        });
        return;
      }

      const contacts: WorkspaceContactDto[] = [];
      const seenKeys = new Set<string>();

      const pushUnique = (dto: WorkspaceContactDto | null) => {
        if (!dto) return;
        const key = (dto.emails[0] || dto.displayName).toLowerCase();
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        contacts.push(dto);
      };

      for (const person of connPayload.connections ?? []) {
        pushUnique(mapPerson(person, 'connections'));
      }

      if (otherRes && otherRes.ok) {
        const otherPayload = (await otherRes.json().catch(() => ({}))) as {
          otherContacts?: PeopleApiPerson[];
        };
        for (const person of otherPayload.otherContacts ?? []) {
          pushUnique(mapPerson(person, 'other'));
        }
      }

      res.json({ contacts });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Błąd sieci podczas pobierania Kontaktów Google.',
      });
    }
  });

  return router;
}
