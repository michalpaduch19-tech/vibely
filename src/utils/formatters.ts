import { getActiveLanguage, getTranslations, interpolate } from '../i18n';
import { AppLanguage } from '../types/vibe';

export function formatRelativeTime(
  isoDate: string,
  language: AppLanguage = getActiveLanguage()
): string {
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) return '';

  const t = getTranslations(language);
  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return t.time.justNow;

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return interpolate(t.time.minutesAgo, { count: diffMinutes });
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return interpolate(t.time.hoursAgo, { count: diffHours });
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return interpolate(t.time.daysAgo, { count: diffDays });
  }

  return new Intl.DateTimeFormat(t.time.locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export function formatShortDateTime(
  isoDate: string,
  language: AppLanguage = getActiveLanguage()
): string {
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) return '';

  const t = getTranslations(language);
  return new Intl.DateTimeFormat(t.time.locale, {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function formatFullDateTime(
  isoDate: string,
  language: AppLanguage = getActiveLanguage()
): string {
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) return '';

  const t = getTranslations(language);
  return new Intl.DateTimeFormat(t.time.locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(timestamp));
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'VS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function formatDisplayNameOnly(
  name?: string | null,
  fallback = ''
): string {
  const stripEmail = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return trimmed.split('@')[0]?.trim() || '';
    }
    return trimmed;
  };

  const primary = stripEmail(name ?? '');
  if (primary) return primary;
  const secondary = stripEmail(fallback);
  return secondary;
}

