import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  detectBrowserLanguage,
  getInitialLanguagePreference,
  interpolate,
  LANG_MODE_STORAGE_KEY,
  LANG_STORAGE_KEY,
  LanguagePreferenceMode,
  resolveTranslationKey,
  setActiveLanguageSnapshot,
  TRANSLATIONS,
  TranslationDictionary,
  TranslationKey,
} from '../i18n';
import { AppLanguage } from '../types/vibe';

export type { AppLanguage, LanguagePreferenceMode, TranslationDictionary, TranslationKey };

interface LanguageContextValue {
  language: AppLanguage;
  languageMode: LanguagePreferenceMode;
  browserLanguage: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  useBrowserLanguage: () => AppLanguage;
  t: TranslationDictionary;
  tk: (key: TranslationKey, params?: Record<string, string | number>) => string;
  format: (template: string, params?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const initial = getInitialLanguagePreference();
  const [language, setLanguageState] = useState<AppLanguage>(initial.language);
  const [languageMode, setLanguageMode] = useState<LanguagePreferenceMode>(initial.mode);
  const browserLanguage = detectBrowserLanguage();

  useEffect(() => {
    setActiveLanguageSnapshot(language);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
      document.documentElement.dir =
        language === 'ar' || language === 'he' || language === 'fa' || language === 'ur'
          ? 'rtl'
          : 'ltr';
      const dict = TRANSLATIONS[language] ?? TRANSLATIONS.en;
      document.title = dict.meta.appTitle;
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) {
        metaDesc.setAttribute('content', dict.meta.appDescription);
      }
    }
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
      window.localStorage.setItem(LANG_MODE_STORAGE_KEY, languageMode);
    } catch {
      // Ignore storage write errors
    }
  }, [language, languageMode]);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setActiveLanguageSnapshot(lang);
    setLanguageMode('manual');
    setLanguageState(lang);
  }, []);

  const useBrowserLanguage = useCallback((): AppLanguage => {
    const detected = detectBrowserLanguage();
    setActiveLanguageSnapshot(detected);
    setLanguageMode('auto');
    setLanguageState(detected);
    return detected;
  }, []);

  const t = TRANSLATIONS[language];

  const tk = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) => {
      const raw = resolveTranslationKey(t, key);
      return interpolate(raw, params);
    },
    [t]
  );

  const format = useCallback(
    (template: string, params?: Record<string, string | number>) => {
      return interpolate(template, params);
    },
    []
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        languageMode,
        browserLanguage,
        setLanguage,
        useBrowserLanguage,
        t,
        tk,
        format,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider.');
  }
  return ctx;
}
