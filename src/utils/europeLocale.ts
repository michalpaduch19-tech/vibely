/**
 * Pan-European country & locale detection helpers.
 * Covers EU, EEA, UK, Switzerland, Western Balkans, Eastern Europe, and microstates.
 */
export const EUROPE_COUNTRY_CODES: readonly string[] = [
  'AD', 'AL', 'AT', 'BA', 'BE', 'BG', 'BY', 'CH', 'CY', 'CZ',
  'DE', 'DK', 'EE', 'ES', 'FI', 'FO', 'FR', 'GB', 'GE', 'GR',
  'HR', 'HU', 'IE', 'IS', 'IT', 'LI', 'LT', 'LU', 'LV', 'MC',
  'MD', 'ME', 'MK', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'RS',
  'SE', 'SI', 'SK', 'SM', 'TR', 'UA', 'VA', 'XK',
];

const EUROPE_COUNTRY_SET = new Set<string>(EUROPE_COUNTRY_CODES);

const LANGUAGE_TO_EUROPE_COUNTRY: Record<string, string> = {
  pl: 'PL',
  en: 'GB',
  de: 'DE',
  fr: 'FR',
  es: 'ES',
  it: 'IT',
  pt: 'PT',
  nl: 'NL',
  sv: 'SE',
  no: 'NO',
  nb: 'NO',
  nn: 'NO',
  da: 'DK',
  fi: 'FI',
  is: 'IS',
  fo: 'FO',
  ga: 'IE',
  cy: 'GB',
  gd: 'GB',
  cs: 'CZ',
  sk: 'SK',
  hu: 'HU',
  ro: 'RO',
  mo: 'MD',
  bg: 'BG',
  hr: 'HR',
  sl: 'SI',
  sr: 'RS',
  sh: 'RS',
  bs: 'BA',
  mk: 'MK',
  sq: 'AL',
  el: 'GR',
  mt: 'MT',
  et: 'EE',
  lv: 'LV',
  lt: 'LT',
  uk: 'UA',
  be: 'BY',
  tr: 'TR',
  ca: 'ES',
  eu: 'ES',
  gl: 'ES',
  lb: 'LU',
  rm: 'CH',
  gsw: 'CH',
  fy: 'NL',
  ka: 'GE',
};

const TIMEZONE_TO_EUROPE_COUNTRY: Record<string, string> = {
  'Europe/Warsaw': 'PL',
  'Europe/Berlin': 'DE',
  'Europe/Busingen': 'DE',
  'Europe/Paris': 'FR',
  'Europe/Madrid': 'ES',
  'Atlantic/Canary': 'ES',
  'Europe/Rome': 'IT',
  'Europe/London': 'GB',
  'Europe/Dublin': 'IE',
  'Europe/Lisbon': 'PT',
  'Atlantic/Madeira': 'PT',
  'Atlantic/Azores': 'PT',
  'Europe/Amsterdam': 'NL',
  'Europe/Brussels': 'BE',
  'Europe/Luxembourg': 'LU',
  'Europe/Vienna': 'AT',
  'Europe/Zurich': 'CH',
  'Europe/Stockholm': 'SE',
  'Europe/Oslo': 'NO',
  'Europe/Copenhagen': 'DK',
  'Europe/Helsinki': 'FI',
  'Europe/Mariehamn': 'FI',
  'Atlantic/Reykjavik': 'IS',
  'Atlantic/Faroe': 'FO',
  'Europe/Tallinn': 'EE',
  'Europe/Riga': 'LV',
  'Europe/Vilnius': 'LT',
  'Europe/Prague': 'CZ',
  'Europe/Bratislava': 'SK',
  'Europe/Budapest': 'HU',
  'Europe/Bucharest': 'RO',
  'Europe/Chisinau': 'MD',
  'Europe/Sofia': 'BG',
  'Europe/Zagreb': 'HR',
  'Europe/Ljubljana': 'SI',
  'Europe/Belgrade': 'RS',
  'Europe/Sarajevo': 'BA',
  'Europe/Podgorica': 'ME',
  'Europe/Skopje': 'MK',
  'Europe/Tirane': 'AL',
  'Europe/Athens': 'GR',
  'Asia/Nicosia': 'CY',
  'Europe/Nicosia': 'CY',
  'Europe/Malta': 'MT',
  'Europe/Kyiv': 'UA',
  'Europe/Kiev': 'UA',
  'Europe/Minsk': 'BY',
  'Europe/Istanbul': 'TR',
  'Europe/Andorra': 'AD',
  'Europe/Monaco': 'MC',
  'Europe/San_Marino': 'SM',
  'Europe/Vatican': 'VA',
  'Europe/Vaduz': 'LI',
  'Europe/Gibraltar': 'GB',
  'Asia/Tbilisi': 'GE',
};

export function detectEuropeanCountryCode(fallback = 'DE'): string {
  if (typeof navigator !== 'undefined') {
    const candidates =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language];

    // 1. Prefer explicit region subtag (e.g. de-AT -> AT, fr-BE -> BE, en-IE -> IE)
    for (const raw of candidates) {
      if (!raw) continue;
      const parts = raw.trim().replace('_', '-').split('-');
      if (parts.length >= 2) {
        const region = parts[parts.length - 1].toUpperCase();
        if (EUROPE_COUNTRY_SET.has(region)) {
          return region;
        }
      }
    }
  }

  // 2. Check IANA timezone (accurately identifies countries even when browser uses en-US)
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_TO_EUROPE_COUNTRY[tz]) {
      return TIMEZONE_TO_EUROPE_COUNTRY[tz];
    }
  } catch {
    // Ignore Intl errors
  }

  // 3. Map language subtag to its primary European country
  if (typeof navigator !== 'undefined') {
    const candidates =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language];
    for (const raw of candidates) {
      if (!raw) continue;
      const base = raw.toLowerCase().trim().split(/[-_]/)[0];
      const mapped = LANGUAGE_TO_EUROPE_COUNTRY[base];
      if (mapped) return mapped;
    }
  }

  return EUROPE_COUNTRY_SET.has(fallback) ? fallback : 'DE';
}
