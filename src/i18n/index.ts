import { AppLanguage, SUPPORTED_LANGUAGES } from '../types/vibe';
import { AR_TRANSLATIONS } from './ar';
import { DE_TRANSLATIONS } from './de';
import { EN_TRANSLATIONS } from './en';
import { ES_TRANSLATIONS } from './es';
import { FR_TRANSLATIONS } from './fr';
import { IT_TRANSLATIONS } from './it';
import { CS_TRANSLATIONS } from './locales/cs';
import { DA_TRANSLATIONS } from './locales/da';
import { EL_TRANSLATIONS } from './locales/el';
import { FI_TRANSLATIONS } from './locales/fi';
import { HI_TRANSLATIONS } from './locales/hi';
import { HU_TRANSLATIONS } from './locales/hu';
import { JA_TRANSLATIONS } from './locales/ja';
import { KO_TRANSLATIONS } from './locales/ko';
import { NL_TRANSLATIONS } from './locales/nl';
import { NO_TRANSLATIONS } from './locales/no';
import { PT_TRANSLATIONS } from './locales/pt';
import { RO_TRANSLATIONS } from './locales/ro';
import { SK_TRANSLATIONS } from './locales/sk';
import { BG_TRANSLATIONS } from './locales/bg';
import { HR_TRANSLATIONS } from './locales/hr';
import { ID_TRANSLATIONS } from './locales/id';
import { TH_TRANSLATIONS } from './locales/th';
import { SV_TRANSLATIONS } from './locales/sv';
import { TR_TRANSLATIONS } from './locales/tr';
import { UK_TRANSLATIONS } from './locales/uk';
import { VI_TRANSLATIONS } from './locales/vi';
import {
  BS_TRANSLATIONS,
  CA_TRANSLATIONS,
  deepMergeLocale,
  ET_TRANSLATIONS,
  FA_TRANSLATIONS,
  GA_TRANSLATIONS,
  HE_TRANSLATIONS,
  IS_TRANSLATIONS,
  LT_TRANSLATIONS,
  LV_TRANSLATIONS,
  MK_TRANSLATIONS,
  MS_TRANSLATIONS,
  SL_TRANSLATIONS,
  SQ_TRANSLATIONS,
  SR_TRANSLATIONS,
  TL_TRANSLATIONS,
} from './locales/extra15';
import {
  BN_TRANSLATIONS,
  KA_TRANSLATIONS,
  SW_TRANSLATIONS,
  TA_TRANSLATIONS,
  UR_TRANSLATIONS,
} from './locales/extra5';
import { PL_TRANSLATIONS } from './pl';
import { RU_TRANSLATIONS } from './ru';
import { LanguagePreferenceMode, TranslationDictionary } from './types';
import { ZH_TRANSLATIONS } from './zh';

export type { LanguagePreferenceMode, TranslationDictionary };

const withFallback = (dict: TranslationDictionary): TranslationDictionary =>
  deepMergeLocale(EN_TRANSLATIONS, dict);

export const TRANSLATIONS: Record<AppLanguage, TranslationDictionary> = {
  pl: PL_TRANSLATIONS,
  en: EN_TRANSLATIONS,
  de: withFallback(DE_TRANSLATIONS),
  es: withFallback(ES_TRANSLATIONS),
  it: withFallback(IT_TRANSLATIONS),
  uk: withFallback(UK_TRANSLATIONS),
  pt: withFallback(PT_TRANSLATIONS),
  nl: withFallback(NL_TRANSLATIONS),
  cs: withFallback(CS_TRANSLATIONS),
  tr: withFallback(TR_TRANSLATIONS),
  sv: withFallback(SV_TRANSLATIONS),
  no: withFallback(NO_TRANSLATIONS),
  da: withFallback(DA_TRANSLATIONS),
  fi: withFallback(FI_TRANSLATIONS),
  el: withFallback(EL_TRANSLATIONS),
  ro: withFallback(RO_TRANSLATIONS),
  hu: withFallback(HU_TRANSLATIONS),
  zh: withFallback(ZH_TRANSLATIONS),
  ja: withFallback(JA_TRANSLATIONS),
  ko: withFallback(KO_TRANSLATIONS),
  hi: withFallback(HI_TRANSLATIONS),
  vi: withFallback(VI_TRANSLATIONS),
  ar: withFallback(AR_TRANSLATIONS),
  ru: withFallback(RU_TRANSLATIONS),
  fr: withFallback(FR_TRANSLATIONS),
  sk: withFallback(SK_TRANSLATIONS),
  bg: withFallback(BG_TRANSLATIONS),
  hr: withFallback(HR_TRANSLATIONS),
  id: withFallback(ID_TRANSLATIONS),
  th: withFallback(TH_TRANSLATIONS),
  ca: CA_TRANSLATIONS,
  et: ET_TRANSLATIONS,
  lt: LT_TRANSLATIONS,
  lv: LV_TRANSLATIONS,
  sl: SL_TRANSLATIONS,
  sr: SR_TRANSLATIONS,
  bs: BS_TRANSLATIONS,
  mk: MK_TRANSLATIONS,
  sq: SQ_TRANSLATIONS,
  is: IS_TRANSLATIONS,
  ga: GA_TRANSLATIONS,
  ms: MS_TRANSLATIONS,
  tl: TL_TRANSLATIONS,
  he: HE_TRANSLATIONS,
  fa: FA_TRANSLATIONS,
  bn: BN_TRANSLATIONS,
  ur: UR_TRANSLATIONS,
  sw: SW_TRANSLATIONS,
  ta: TA_TRANSLATIONS,
  ka: KA_TRANSLATIONS,
};

export const LANG_STORAGE_KEY = 'vibely-lang';
export const LANG_MODE_STORAGE_KEY = 'vibely-lang-mode';

/**
 * Detects the best supported AppLanguage from the user's browser settings.
 */
export function detectBrowserLanguage(): AppLanguage {
  if (typeof navigator === 'undefined') return 'pl';
  const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language];

  for (const raw of candidates) {
    if (!raw) continue;
    const normalized = raw.toLowerCase().trim();
    const base = normalized.split(/[-_]/)[0];
    const mapped =
      base === 'nb' || base === 'nn'
        ? 'no'
        : base === 'in'
        ? 'id'
        : base === 'iw'
        ? 'he'
        : base === 'fil'
        ? 'tl'
        : base === 'sh'
        ? 'sr'
        : base === 'mo'
        ? 'ro'
        : base === 'lb' || base === 'rm' || base === 'gsw'
        ? 'de'
        : base === 'fo'
        ? 'da'
        : base === 'cy' || base === 'gd' || base === 'mt'
        ? 'en'
        : base === 'be'
        ? 'uk'
        : base === 'eu' || base === 'gl'
        ? 'es'
        : base === 'fy'
        ? 'nl'
        : base;
    if (SUPPORTED_LANGUAGES.includes(mapped as AppLanguage)) {
      return mapped as AppLanguage;
    }
  }
  return 'en';
}

export function getInitialLanguagePreference(): {
  language: AppLanguage;
  mode: LanguagePreferenceMode;
} {
  try {
    const savedMode =
      window.localStorage.getItem(LANG_MODE_STORAGE_KEY) ||
      window.localStorage.getItem('vibespace-lang-mode');
    const savedLang =
      window.localStorage.getItem(LANG_STORAGE_KEY) ||
      window.localStorage.getItem('vibespace-lang');
    if (savedMode === 'auto') {
      return { language: detectBrowserLanguage(), mode: 'auto' };
    }
    if (savedLang && SUPPORTED_LANGUAGES.includes(savedLang as AppLanguage)) {
      return { language: savedLang as AppLanguage, mode: 'manual' };
    }
  } catch {
    // Ignore storage read errors
  }
  return { language: detectBrowserLanguage(), mode: 'auto' };
}

let activeLanguageSnapshot: AppLanguage = getInitialLanguagePreference().language;

export function setActiveLanguageSnapshot(lang: AppLanguage): void {
  activeLanguageSnapshot = lang;
}

export function getActiveLanguage(): AppLanguage {
  return activeLanguageSnapshot;
}

export function getTranslations(lang: AppLanguage = activeLanguageSnapshot): TranslationDictionary {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}

/**
 * Interpolates {{variable}} placeholders inside a translated template string.
 * Proper nouns and @usernames passed as variables are preserved verbatim.
 */
export function interpolate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = params[key];
    return value !== undefined && value !== null ? String(value) : '';
  });
}

type DotNestedKeys<T> = T extends string
  ? never
  : {
      [K in keyof T & string]: T[K] extends string
        ? K
        : T[K] extends readonly string[]
        ? never
        : `${K}.${DotNestedKeys<T[K]>}`;
    }[keyof T & string];

export type TranslationKey = DotNestedKeys<TranslationDictionary>;

export function resolveTranslationKey(
  dictionary: TranslationDictionary,
  key: TranslationKey
): string {
  const segments = key.split('.');
  let current: unknown = dictionary;
  for (const segment of segments) {
    if (current && typeof current === 'object' && segment in current) {
      current = (current as Record<string, unknown>)[segment];
    } else {
      return key;
    }
  }
  return typeof current === 'string' ? current : key;
}

export function translateKey(
  key: TranslationKey,
  params?: Record<string, string | number>,
  lang: AppLanguage = activeLanguageSnapshot
): string {
  const dict = TRANSLATIONS[lang] ?? TRANSLATIONS.en;
  const raw = resolveTranslationKey(dict, key);
  return interpolate(raw, params);
}
