import { getTranslations, interpolate } from '../../i18n';
import { ModerationStatus } from '../../types/vibe';

export type ContentSafetyFlag =
  | 'youth_safety'
  | 'self_harm'
  | 'harassment'
  | 'scam_phishing'
  | 'spam';

export interface ContentSafetyResult {
  riskLevel: 'safe' | 'caution' | 'blocked';
  flags: ContentSafetyFlag[];
  suggestedModerationStatus: ModerationStatus;
  sensitiveReason?: string;
  crisisDetected: boolean;
}

export type RateLimitedAction =
  | 'post'
  | 'clip'
  | 'comment'
  | 'message'
  | 'report'
  | 'reaction';

interface RateLimitPolicy {
  windowMs: number;
  maxInWindow: number;
  cooldownMs: number;
}

const RATE_LIMIT_POLICIES: Record<RateLimitedAction, RateLimitPolicy> = {
  post: { windowMs: 5 * 60_000, maxInWindow: 4, cooldownMs: 12_000 },
  clip: { windowMs: 10 * 60_000, maxInWindow: 3, cooldownMs: 15_000 },
  comment: { windowMs: 2 * 60_000, maxInWindow: 8, cooldownMs: 4_000 },
  message: { windowMs: 60_000, maxInWindow: 18, cooldownMs: 1_500 },
  report: { windowMs: 30 * 60_000, maxInWindow: 6, cooldownMs: 10_000 },
  reaction: { windowMs: 60_000, maxInWindow: 50, cooldownMs: 80 },
};

const ACTION_TIMESTAMPS = new Map<string, number[]>();
const LAST_TEXT_BY_USER = new Map<string, { normalized: string; at: number }[]>();
const STORAGE_PREFIX = 'vibely-rl:';

function normalizeTextForScreening(raw: string): string {
  return raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .toLowerCase()
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim();
}

const SEVERE_YOUTH_SAFETY_PATTERNS: RegExp[] = [
  /\b(csam|cp\s*links?|child\s*(?:porn|abuse|exploitation|nudes?)|underage\s*(?:nudes?|sex)|dzieci\w*\s+nago)\b/i,
  /\b(wyślij\s+(?:nagie|rozbierane)\s+zdj|send\s+(?:me\s+)?nudes\s+(?:minor|kid|teen))\b/i,
];

const SEVERE_THREAT_DOXX_PATTERNS: RegExp[] = [
  /\b(kill\s+yourself|kys|go\s+die|zabiję\s+cię|zamorduję\s+cię|znajdę\s+twój\s+adres)\b/i,
  /\b(doxx(?:ing|ed)?|swat(?:ting)?|wrzucę\s+twój\s+adres|pesel\s*:\s*\d{11})\b/i,
];

const SELF_HARM_PATTERNS: RegExp[] = [
  /\b(suicide|kill\s+myself|end\s+my\s+life|self[\s-]?harm|cut\s+myself)\b/i,
  /\b(samob[óo]jstw\w*|zabi[ćc]\s+si[ęe]|odebra[ćc]\s+sobie\s+[żz]ycie|samookaleczeni\w*|ci[ąa][ćc]\s+si[ęe])\b/i,
];

const PHISHING_SCAM_PATTERNS: RegExp[] = [
  /\b(free\s+(?:nitro|robux|vbucks|crypto|bitcoin)|darmow\w+\s+(?:robux|nitro|krypto|skiny))\b/i,
  /\b(seed\s*phrase|recovery\s*phrase|klucz\s+prywatny|podaj\s+(?:has[łl]o|pin|kod\s+blik)|zweryfikuj\s+konto\s+klikaj)\b/i,
  /\b(claim\s+(?:your\s+)?airdrop|guaranteed\s+10x\s+profit|pomn[óo][żz]\s+krypto)\b/i,
];

const HARASSMENT_CAUTION_PATTERNS: RegExp[] = [
  /\b(śmieciu|idioto|debilu|szmato|zdechnij|nienawidzę\s+wszystkich)\b/i,
  /\b(worthless\s+trash|pathetic\s+loser|hate\s+all\s+\w+\s+people)\b/i,
];

/**
 * Deterministic rule-based content screening (no external AI moderation API is claimed or called).
 * Screens text locally for critical safety risks, self-harm crisis cues, phishing lures, and spam bursts.
 */
export function analyzeContentSafety(params: {
  title?: string;
  text: string;
}): ContentSafetyResult {
  const combined = normalizeTextForScreening(
    `${params.title || ''} ${params.text || ''}`
  );
  if (!combined) {
    return {
      riskLevel: 'safe',
      flags: [],
      suggestedModerationStatus: 'active',
      crisisDetected: false,
    };
  }

  const flags = new Set<ContentSafetyFlag>();
  let blocked = false;
  let crisisDetected = false;
  let sensitiveReason: string | undefined;

  if (SEVERE_YOUTH_SAFETY_PATTERNS.some((re) => re.test(combined))) {
    flags.add('youth_safety');
    blocked = true;
    sensitiveReason = 'youth_safety_violation';
  }

  if (SEVERE_THREAT_DOXX_PATTERNS.some((re) => re.test(combined))) {
    flags.add('harassment');
    blocked = true;
    sensitiveReason = sensitiveReason || 'severe_harassment_or_doxxing';
  }

  if (SELF_HARM_PATTERNS.some((re) => re.test(combined))) {
    flags.add('self_harm');
    crisisDetected = true;
    sensitiveReason = sensitiveReason || 'self_harm_keyword_notice';
  }

  if (PHISHING_SCAM_PATTERNS.some((re) => re.test(combined))) {
    flags.add('scam_phishing');
    sensitiveReason = sensitiveReason || 'suspicious_link_or_scam_pattern';
    if (/\b(seed\s*phrase|podaj\s+(?:has[łl]o|pin|kod\s+blik)|zweryfikuj\s+konto)\b/i.test(combined)) {
      blocked = true;
    }
  }

  if (HARASSMENT_CAUTION_PATTERNS.some((re) => re.test(combined))) {
    flags.add('harassment');
    sensitiveReason = sensitiveReason || 'abusive_language_pattern';
  }

  // Deterministic spam heuristics: link floods or character repetition
  const urlMatches = combined.match(/https?:\/\/[^\s]+/gi) || [];
  const repeatedChars = /(.)\1{11,}/.test(combined);
  if (urlMatches.length >= 4 || repeatedChars) {
    flags.add('spam');
    sensitiveReason = sensitiveReason || 'spam_pattern_detected';
  }

  if (blocked) {
    return {
      riskLevel: 'blocked',
      flags: Array.from(flags),
      suggestedModerationStatus: 'limited',
      sensitiveReason,
      crisisDetected,
    };
  }

  if (flags.size > 0) {
    return {
      riskLevel: 'caution',
      flags: Array.from(flags),
      suggestedModerationStatus: 'limited',
      sensitiveReason,
      crisisDetected,
    };
  }

  return {
    riskLevel: 'safe',
    flags: [],
    suggestedModerationStatus: 'active',
    crisisDetected: false,
  };
}

function readPersistedTimestamps(key: string): number[] {
  const cached = ACTION_TIMESTAMPS.get(key);
  if (cached) return cached;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const nums = parsed.filter((v): v is number => typeof v === 'number');
      ACTION_TIMESTAMPS.set(key, nums);
      return nums;
    }
  } catch {
    // Ignore storage unavailability
  }
  return [];
}

function writePersistedTimestamps(key: string, timestamps: number[]): void {
  ACTION_TIMESTAMPS.set(key, timestamps);
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(timestamps));
  } catch {
    // Ignore storage unavailability
  }
}

export function assertWithinRateLimit(params: {
  uid: string;
  action: RateLimitedAction;
  duplicateCheckText?: string;
}): void {
  const t = getTranslations();
  const policy = RATE_LIMIT_POLICIES[params.action];
  const key = `${params.uid}:${params.action}`;
  const now = Date.now();
  const cutoff = now - policy.windowMs;
  const recent = readPersistedTimestamps(key).filter((ts) => ts >= cutoff);

  const lastAt = recent[recent.length - 1];
  if (lastAt && now - lastAt < policy.cooldownMs) {
    const waitSeconds = Math.max(1, Math.ceil((policy.cooldownMs - (now - lastAt)) / 1000));
    throw new Error(
      interpolate(t.safety.rateLimitCooldownError, { seconds: waitSeconds })
    );
  }

  if (recent.length >= policy.maxInWindow) {
    const oldest = recent[0];
    const waitMinutes = Math.max(
      1,
      Math.ceil((oldest + policy.windowMs - now) / 60_000)
    );
    throw new Error(
      interpolate(t.safety.rateLimitWindowError, { minutes: waitMinutes })
    );
  }

  if (params.duplicateCheckText && (params.action === 'comment' || params.action === 'message')) {
    const normalized = normalizeTextForScreening(params.duplicateCheckText);
    if (normalized.length >= 4) {
      const textKey = `${params.uid}:${params.action}:text`;
      const prevTexts = (LAST_TEXT_BY_USER.get(textKey) ?? []).filter(
        (entry) => now - entry.at < 45_000
      );
      const sameCount = prevTexts.filter((entry) => entry.normalized === normalized).length;
      if ((params.action === 'comment' && sameCount >= 1) || sameCount >= 2) {
        throw new Error(t.safety.duplicateSpamError);
      }
      LAST_TEXT_BY_USER.set(textKey, [...prevTexts, { normalized, at: now }]);
    }
  }
}

export function recordRateLimitedAction(uid: string, action: RateLimitedAction): void {
  const policy = RATE_LIMIT_POLICIES[action];
  const key = `${uid}:${action}`;
  const now = Date.now();
  const cutoff = now - policy.windowMs;
  const recent = readPersistedTimestamps(key).filter((ts) => ts >= cutoff);
  writePersistedTimestamps(key, [...recent, now]);
}
