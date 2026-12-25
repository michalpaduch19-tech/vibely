import { UserProfile } from '../../types/vibe';
import {
  clearWorkspaceAccessToken,
  getWorkspaceAccessToken,
} from './workspaceAuth';

export interface WorkspaceContact {
  resourceName: string;
  displayName: string;
  emails: string[];
  phones: string[];
  photoUrl?: string;
  source: 'connections' | 'other';
}

export interface GmailMessageSummary {
  id: string;
  subject: string;
  to: string;
  from: string;
  date: string;
  snippet: string;
  labels: string[];
}

export class WorkspaceAuthExpiredError extends Error {
  constructor(message?: string) {
    super(message || 'Sesja Google wygasła. Połącz konto ponownie.');
    this.name = 'WorkspaceAuthExpiredError';
  }
}

function getRequiredHeaders(): Record<string, string> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new WorkspaceAuthExpiredError(
      'Połącz konto Google, aby skorzystać z Gmail i Kontaktów Google.'
    );
  }
  return {
    'Content-Type': 'application/json',
    'X-Google-Access-Token': token,
  };
}

export async function fetchGoogleContacts(): Promise<WorkspaceContact[]> {
  const res = await fetch('/api/workspace/contacts', {
    method: 'GET',
    headers: getRequiredHeaders(),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    contacts?: WorkspaceContact[];
    error?: string;
    code?: string;
  };
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    throw new WorkspaceAuthExpiredError(payload.error);
  }
  if (!res.ok) {
    throw new Error(payload.error || 'Nie udało się pobrać Kontaktów Google.');
  }
  return Array.isArray(payload.contacts) ? payload.contacts : [];
}

export async function sendEmailViaGmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<{ ok: true; id: string | null; threadId: string | null }> {
  const res = await fetch('/api/workspace/gmail/send', {
    method: 'POST',
    headers: getRequiredHeaders(),
    body: JSON.stringify(params),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    id?: string | null;
    threadId?: string | null;
    error?: string;
  };
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    throw new WorkspaceAuthExpiredError(payload.error);
  }
  if (!res.ok) {
    throw new Error(payload.error || 'Nie udało się wysłać e-maila przez Gmail.');
  }
  return {
    ok: true,
    id: payload.id ?? null,
    threadId: payload.threadId ?? null,
  };
}

export async function sendPremiumEmailViaGmail(params: {
  toEmail: string;
  recipientName?: string;
  eventType: 'purchase_confirmed' | 'trial_started' | 'trial_ending' | 'test_notification';
  planId?: 'monthly' | 'quarterly' | 'yearly';
  amountGrosze?: number;
  currency?: string;
  trialEndsAt?: string;
  expiresAt?: string;
  language?: string;
}): Promise<{ ok: true; id: string | null; subject: string }> {
  const res = await fetch('/api/workspace/gmail/send-premium-template', {
    method: 'POST',
    headers: getRequiredHeaders(),
    body: JSON.stringify(params),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    id?: string | null;
    subject?: string;
    error?: string;
  };
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    throw new WorkspaceAuthExpiredError(payload.error);
  }
  if (!res.ok) {
    throw new Error(payload.error || 'Nie udało się wysłać potwierdzenia przez Gmail.');
  }
  return {
    ok: true,
    id: payload.id ?? null,
    subject: payload.subject || 'Vibely Premium',
  };
}

export async function fetchRecentGmailMessages(
  query = 'Vibely',
  limit = 8
): Promise<GmailMessageSummary[]> {
  const url = `/api/workspace/gmail/recent?q=${encodeURIComponent(query)}&limit=${limit}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: getRequiredHeaders(),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    messages?: GmailMessageSummary[];
    error?: string;
  };
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    throw new WorkspaceAuthExpiredError(payload.error);
  }
  if (!res.ok) {
    throw new Error(payload.error || 'Nie udało się pobrać listy wiadomości Gmail.');
  }
  return Array.isArray(payload.messages) ? payload.messages : [];
}

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export interface ContactProfileMatch {
  profile: UserProfile;
  contact: WorkspaceContact;
  reason: 'email_handle' | 'display_name';
}

/**
 * Matches real Google Contacts against public, discoverable Vibely profiles
 * without exposing or querying private email/phone fields in Firestore.
 */
export function matchContactsToProfiles(
  contacts: WorkspaceContact[],
  profiles: UserProfile[],
  currentUid?: string
): {
  matches: ContactProfileMatch[];
  unmatchedWithEmail: WorkspaceContact[];
} {
  const discoverable = profiles.filter(
    (p) => p.uid !== currentUid && p.discoverable !== false
  );

  const byHandle = new Map<string, UserProfile>();
  const byDisplayName = new Map<string, UserProfile>();

  for (const p of discoverable) {
    const cleanHandle = normalizeToken(p.handle || '');
    const cleanName = normalizeToken(p.displayName || '');
    if (cleanHandle.length >= 3 && !byHandle.has(cleanHandle)) {
      byHandle.set(cleanHandle, p);
    }
    if (cleanName.length >= 4 && !byDisplayName.has(cleanName)) {
      byDisplayName.set(cleanName, p);
    }
  }

  const matchedUids = new Set<string>();
  const matches: ContactProfileMatch[] = [];
  const unmatchedWithEmail: WorkspaceContact[] = [];

  for (const contact of contacts) {
    let matchedProfile: UserProfile | undefined;
    let reason: 'email_handle' | 'display_name' = 'email_handle';

    for (const email of contact.emails) {
      const localPart = email.split('@')[0] || '';
      const cleanLocal = normalizeToken(localPart);
      if (cleanLocal.length >= 3 && byHandle.has(cleanLocal)) {
        matchedProfile = byHandle.get(cleanLocal);
        reason = 'email_handle';
        break;
      }
      if (cleanLocal.length >= 4 && byDisplayName.has(cleanLocal)) {
        matchedProfile = byDisplayName.get(cleanLocal);
        reason = 'display_name';
        break;
      }
    }

    if (!matchedProfile && contact.displayName) {
      const cleanContactName = normalizeToken(contact.displayName);
      if (cleanContactName.length >= 4) {
        if (byDisplayName.has(cleanContactName)) {
          matchedProfile = byDisplayName.get(cleanContactName);
          reason = 'display_name';
        } else if (byHandle.has(cleanContactName)) {
          matchedProfile = byHandle.get(cleanContactName);
          reason = 'email_handle';
        }
      }
    }

    if (matchedProfile && !matchedUids.has(matchedProfile.uid)) {
      matchedUids.add(matchedProfile.uid);
      matches.push({ profile: matchedProfile, contact, reason });
    } else if (contact.emails.length > 0) {
      unmatchedWithEmail.push(contact);
    }
  }

  return { matches, unmatchedWithEmail };
}
