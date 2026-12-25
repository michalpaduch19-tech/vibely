import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AccentColorId,
  AccessibilityPreferences,
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  FontScaleOption,
  ThemeMode,
} from '../types/vibe';
import {
  LowPowerPreference,
  getSavedLowPowerPreference,
  resolveLowPowerActive,
  saveLowPowerPreference,
} from '../utils/devicePerformance';

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  accentColor: AccentColorId;
  accessibility: AccessibilityPreferences;
  lowPowerMode: LowPowerPreference;
  isLowPower: boolean;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  setAccentColor: (accent: AccentColorId) => void;
  setAccessibility: (patch: Partial<AccessibilityPreferences>) => void;
  resetAccessibility: () => void;
  setLowPowerMode: (mode: LowPowerPreference) => void;
}

const THEME_STORAGE_KEY = 'vibely-theme';
const ACCENT_STORAGE_KEY = 'vibely-accent';
const A11Y_STORAGE_KEY = 'vibely-accessibility';

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Fallback
  }
  return 'dark';
}

function getInitialAccent(): AccentColorId {
  try {
    const saved =
      window.localStorage.getItem(ACCENT_STORAGE_KEY) ||
      window.localStorage.getItem('vibespace-accent');
    if (saved === 'violet' || saved === 'blue' || saved === 'mint' || saved === 'lavender') {
      return saved;
    }
  } catch {
    // Fallback
  }
  return 'violet';
}

function getSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getInitialAccessibility(): AccessibilityPreferences {
  try {
    const raw =
      window.localStorage.getItem(A11Y_STORAGE_KEY) ||
      window.localStorage.getItem('vibespace-accessibility');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AccessibilityPreferences>;
      const fontScale: FontScaleOption =
        parsed.fontScale === 'sm' || parsed.fontScale === 'lg' ? parsed.fontScale : 'md';
      return {
        reducedMotion:
          typeof parsed.reducedMotion === 'boolean'
            ? parsed.reducedMotion
            : getSystemReducedMotion(),
        highContrast: Boolean(parsed.highContrast),
        readableTypography: Boolean(parsed.readableTypography),
        fontScale,
      };
    }
  } catch {
    // Fallback
  }
  return {
    ...DEFAULT_ACCESSIBILITY_PREFERENCES,
    reducedMotion: getSystemReducedMotion(),
  };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);
  const [accentColor, setAccentColorState] = useState<AccentColorId>(getInitialAccent);
  const [accessibility, setAccessibilityState] =
    useState<AccessibilityPreferences>(getInitialAccessibility);
  const [lowPowerMode, setLowPowerModeState] =
    useState<LowPowerPreference>(getSavedLowPowerPreference);

  const isLowPower = resolveLowPowerActive(lowPowerMode);

  const applyDomPreferences = useCallback(
    (
      _mode: ThemeMode,
      accent: AccentColorId,
      a11y: AccessibilityPreferences,
      lowPowerActive: boolean
    ) => {
      const root = document.documentElement;
      root.classList.toggle('dark', _mode === 'dark');

      root.setAttribute('data-accent', accent);
      root.setAttribute('data-font-scale', a11y.fontScale);

      root.classList.toggle('vs-reduced-motion', a11y.reducedMotion);
      root.classList.toggle('vs-high-contrast', a11y.highContrast);
      root.classList.toggle('vs-readable', a11y.readableTypography);
      root.classList.toggle('vs-low-power', lowPowerActive);
    },
    []
  );

  useEffect(() => {
    applyDomPreferences(theme, accentColor, accessibility, isLowPower);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      window.localStorage.setItem(ACCENT_STORAGE_KEY, accentColor);
      window.localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(accessibility));
    } catch {
      // Ignore storage quota errors
    }
  }, [accessibility, accentColor, applyDomPreferences, isLowPower, theme]);

  // Follow system prefers-reduced-motion dynamically if user has not saved explicit override
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => {
      try {
        const hasSaved = Boolean(window.localStorage.getItem(A11Y_STORAGE_KEY));
        if (!hasSaved) {
          setAccessibilityState((prev) => ({ ...prev, reducedMotion: event.matches }));
        }
      } catch {
        // Ignore storage read errors
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setAccentColor = useCallback((accent: AccentColorId) => {
    setAccentColorState(accent);
  }, []);

  const setAccessibility = useCallback((patch: Partial<AccessibilityPreferences>) => {
    setAccessibilityState((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetAccessibility = useCallback(() => {
    setAccessibilityState({
      ...DEFAULT_ACCESSIBILITY_PREFERENCES,
      reducedMotion: getSystemReducedMotion(),
    });
  }, []);

  const setLowPowerMode = useCallback((mode: LowPowerPreference) => {
    setLowPowerModeState(mode);
    saveLowPowerPreference(mode);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        accentColor,
        accessibility,
        lowPowerMode,
        isLowPower,
        setTheme,
        toggleTheme,
        setAccentColor,
        setAccessibility,
        resetAccessibility,
        setLowPowerMode,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme musi być użyty wewnątrz ThemeProvider.');
  }
  return ctx;
}
