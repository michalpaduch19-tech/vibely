export function sanitizeSafeHref(raw: string | undefined | null): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function sanitizeSafeMediaHref(raw: string | undefined | null): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const safeExternal = sanitizeSafeHref(trimmed);
  if (safeExternal) return safeExternal;
  if (/^(blob:|data:(image|audio|video|application\/pdf)[;,])/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}
