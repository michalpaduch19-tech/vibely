import { auth } from '../firebase/client';
import type {
  CircleAccentColor,
  CircleCategory,
  CircleEventRsvp,
  CirclePrivacy,
  CircleRole,
} from '../../types/circles';

async function circleFetch<T>(
  path: string,
  options: { method?: 'POST' | 'DELETE'; body?: Record<string, unknown> } = {}
): Promise<T> {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error('Zaloguj się, aby wykonać tę akcję.');
  }
  const token = await currentUser.getIdToken();
  const res = await fetch(`/api/circles${path}`, {
    method: options.method || 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(String(payload.error || `Błąd serwera (${res.status})`));
  }
  return payload as T;
}

export interface CreateCirclePayload {
  name: string;
  username?: string;
  description: string;
  category: CircleCategory;
  hashtags?: string[];
  privacy: CirclePrivacy;
  accentColor: CircleAccentColor;
  iconName?: string;
  themeStyle?: 'glass' | 'minimal' | 'gradient' | 'classic';
  requireApproval?: boolean;
  rules?: string;
  selectedChannels?: string[];
  defaultRole?: 'member' | 'guest';
  welcomeMessageEnabled?: boolean;
  welcomeMessageText?: string;
  notifyNewMember?: boolean;
  autoPinAnnouncements?: boolean;
  memberLimit?: number;
  showOnMemberProfiles?: boolean;
  avatarUrl?: string;
  bannerUrl?: string;
}

export const circleApi = {
  createCircle(payload: CreateCirclePayload) {
    return circleFetch<{ circleId: string; ok: boolean }>('/create', {
      body: payload as unknown as Record<string, unknown>,
    });
  },
  joinCircle(circleId: string, message?: string) {
    return circleFetch<{ status: 'joined' | 'requested' | 'already_member'; ok: boolean }>(
      `/${encodeURIComponent(circleId)}/join`,
      { body: { message: message || '' } }
    );
  },
  redeemInvite(code: string) {
    return circleFetch<{ circleId: string; circleName?: string; status: string; ok: boolean }>('/invite/redeem', {
      body: { code },
    });
  },
  decideJoinRequest(circleId: string, uid: string, decision: 'approve' | 'decline') {
    return circleFetch<{ ok: boolean; decision: string }>(
      `/${encodeURIComponent(circleId)}/requests/${encodeURIComponent(uid)}/decide`,
      { body: { decision } }
    );
  },
  updateMemberRole(
    circleId: string,
    uid: string,
    params: { role?: CircleRole; transferOwnership?: boolean }
  ) {
    return circleFetch<{ ok: boolean }>(
      `/${encodeURIComponent(circleId)}/members/${encodeURIComponent(uid)}/role`,
      { body: params as Record<string, unknown> }
    );
  },
  moderateMember(
    circleId: string,
    uid: string,
    action: 'warn' | 'mute' | 'unmute' | 'ban' | 'remove',
    reason?: string
  ) {
    return circleFetch<{ ok: boolean }>(
      `/${encodeURIComponent(circleId)}/members/${encodeURIComponent(uid)}/moderate`,
      { body: { action, reason: reason || '' } }
    );
  },
  deleteCircle(circleId: string) {
    return circleFetch<{ ok: boolean }>(`/${encodeURIComponent(circleId)}`, {
      method: 'DELETE',
    });
  },
  votePoll(circleId: string, pollId: string, optionIds: string[]) {
    return circleFetch<{ ok: boolean; counts: Record<string, number>; totalVotes: number }>(
      `/${encodeURIComponent(circleId)}/polls/${encodeURIComponent(pollId)}/vote`,
      { body: { optionIds } }
    );
  },
  rsvpEvent(circleId: string, eventId: string, status: CircleEventRsvp) {
    return circleFetch<{
      ok: boolean;
      goingCount: number;
      maybeCount: number;
      rsvps: Record<string, CircleEventRsvp>;
    }>(`/${encodeURIComponent(circleId)}/events/${encodeURIComponent(eventId)}/rsvp`, {
      body: { status },
    });
  },
  async getAnalytics(circleId: string, rangeDays: 7 | 30 | 90) {
    const currentUser = auth?.currentUser;
    if (!currentUser) throw new Error('Zaloguj się.');
    const token = await currentUser.getIdToken();
    const res = await fetch(`/api/circles/${encodeURIComponent(circleId)}/analytics?range=${rangeDays}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) throw new Error(String(payload.error || `Błąd serwera (${res.status})`));
    return payload as unknown as import('../../types/circles').CircleAnalyticsResponse;
  },
  async exportData(circleId: string) {
    const currentUser = auth?.currentUser;
    if (!currentUser) throw new Error('Zaloguj się.');
    const token = await currentUser.getIdToken();
    const res = await fetch(`/api/circles/${encodeURIComponent(circleId)}/export`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) throw new Error(String(payload.error || `Błąd serwera (${res.status})`));
    return payload;
  },
  appealReport(circleId: string, reportId: string, appealText: string) {
    return circleFetch<{ ok: boolean }>(
      `/${encodeURIComponent(circleId)}/reports/${encodeURIComponent(reportId)}/appeal`,
      { body: { appealText } }
    );
  },
  runAutomationsCheck(circleId: string) {
    return circleFetch<{ ok: boolean; archivedCount: number; message?: string }>(
      `/${encodeURIComponent(circleId)}/automations/check`
    );
  },
};
