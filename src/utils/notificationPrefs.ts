import type { ActivityEntry, NotificationType } from '../types/vibe';

export type MentionPolicy = 'everyone' | 'followers' | 'nobody';

export interface QuietHoursConfig {
  enabled: boolean;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  days: number[]; // 0 (Sun) - 6 (Sat)
  allowSystem: boolean;
  allowMessages: boolean;
  allowFollows: boolean;
}

export interface LocalNotificationSettings {
  quietHours: QuietHoursConfig;
  hideLockScreenPreview: boolean;
  mentionPolicy: MentionPolicy;
  showGroupingByDefault: boolean;
}

export const DEFAULT_LOCAL_NOTIFICATION_SETTINGS: LocalNotificationSettings = {
  quietHours: {
    enabled: false,
    startTime: '22:00',
    endTime: '07:00',
    days: [0, 1, 2, 3, 4, 5, 6],
    allowSystem: true,
    allowMessages: true,
    allowFollows: false,
  },
  hideLockScreenPreview: false,
  mentionPolicy: 'everyone',
  showGroupingByDefault: true,
};

const STORAGE_PREFIX = 'vibely_notif_settings_v1:';

function getKey(uid: string): string {
  return `${STORAGE_PREFIX}${uid || 'anon'}`;
}

export function loadLocalNotificationSettings(uid: string): LocalNotificationSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_LOCAL_NOTIFICATION_SETTINGS;
  }
  try {
    const raw = window.localStorage.getItem(getKey(uid));
    if (!raw) return DEFAULT_LOCAL_NOTIFICATION_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<LocalNotificationSettings>;
    const qh = parsed.quietHours;
    return {
      quietHours: {
        enabled: typeof qh?.enabled === 'boolean' ? qh.enabled : false,
        startTime:
          typeof qh?.startTime === 'string' && /^\d{2}:\d{2}$/.test(qh.startTime)
            ? qh.startTime
            : '22:00',
        endTime:
          typeof qh?.endTime === 'string' && /^\d{2}:\d{2}$/.test(qh.endTime)
            ? qh.endTime
            : '07:00',
        days: Array.isArray(qh?.days)
          ? qh.days.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6)
          : [0, 1, 2, 3, 4, 5, 6],
        allowSystem: typeof qh?.allowSystem === 'boolean' ? qh.allowSystem : true,
        allowMessages: typeof qh?.allowMessages === 'boolean' ? qh.allowMessages : true,
        allowFollows: typeof qh?.allowFollows === 'boolean' ? qh.allowFollows : false,
      },
      hideLockScreenPreview:
        typeof parsed.hideLockScreenPreview === 'boolean'
          ? parsed.hideLockScreenPreview
          : false,
      mentionPolicy:
        parsed.mentionPolicy === 'everyone' ||
        parsed.mentionPolicy === 'followers' ||
        parsed.mentionPolicy === 'nobody'
          ? parsed.mentionPolicy
          : 'everyone',
      showGroupingByDefault:
        typeof parsed.showGroupingByDefault === 'boolean'
          ? parsed.showGroupingByDefault
          : true,
    };
  } catch {
    return DEFAULT_LOCAL_NOTIFICATION_SETTINGS;
  }
}

export function saveLocalNotificationSettings(
  uid: string,
  settings: LocalNotificationSettings
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(getKey(uid), JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

function parseMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function isQuietHoursActive(
  config: QuietHoursConfig,
  now: Date = new Date()
): boolean {
  if (!config.enabled) return false;
  if (config.days.length === 0) return false;
  if (!config.days.includes(now.getDay())) return false;

  const currentMins = now.getHours() * 60 + now.getMinutes();
  const startMins = parseMinutes(config.startTime);
  const endMins = parseMinutes(config.endTime);

  if (startMins === endMins) return false;
  if (startMins < endMins) {
    return currentMins >= startMins && currentMins < endMins;
  }
  // Overnight range e.g. 22:00 -> 07:00
  return currentMins >= startMins || currentMins < endMins;
}

export function shouldAllowToastDuringQuietHours(
  uid: string,
  type: NotificationType | 'dm'
): boolean {
  const settings = loadLocalNotificationSettings(uid);
  if (!isQuietHoursActive(settings.quietHours)) return true;
  if (type === 'system') return settings.quietHours.allowSystem;
  if (type === 'dm') return settings.quietHours.allowMessages;
  if (type === 'follow' || type === 'follow_request' || type === 'follow_accepted') {
    return settings.quietHours.allowFollows;
  }
  return false;
}

export function formatBadgeCount(count: number): string {
  if (count <= 0) return '';
  if (count > 99) return '99+';
  return String(count);
}

export function isMentionNotification(entry: ActivityEntry, ownHandle?: string | null): boolean {
  const hay = `${entry.title || ''} ${entry.description || ''} ${entry.previewText || ''}`.toLowerCase();
  if (ownHandle && hay.includes(`@${ownHandle.toLowerCase()}`)) return true;
  return (
    hay.includes('oznaczon') ||
    hay.includes('oznaczył') ||
    hay.includes('wspomniał') ||
    hay.includes('mentioned') ||
    hay.includes('tagged you')
  );
}

export function buildDeduplicatedNotifications(entries: ActivityEntry[]): ActivityEntry[] {
  const seen = new Set<string>();
  const result: ActivityEntry[] = [];
  for (const entry of entries) {
    // Deduplicate identical actor + type + entity within same minute bucket
    const tsMin = Number.isNaN(new Date(entry.createdAt).getTime())
      ? entry.id
      : Math.floor(new Date(entry.createdAt).getTime() / 60_000);
    const dedupeKey =
      entry.type === 'system'
        ? `id:${entry.id}`
        : `${entry.type}:${entry.actorId || ''}:${entry.entityId || ''}:${tsMin}`;
    if (seen.has(entry.id) || seen.has(dedupeKey)) continue;
    seen.add(entry.id);
    seen.add(dedupeKey);
    result.push(entry);
  }
  return result;
}
