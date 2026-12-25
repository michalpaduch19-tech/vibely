export type LowPowerPreference = 'auto' | 'on' | 'off';

const LOW_POWER_STORAGE_KEY = 'vibely-low-power';

interface NetworkInfoLike {
  saveData?: boolean;
  effectiveType?: string;
}

export function detectHardwareLowPower(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: NetworkInfoLike;
  };
  const saveData = Boolean(nav.connection?.saveData);
  const slowNet =
    nav.connection?.effectiveType === '2g' || nav.connection?.effectiveType === 'slow-2g';
  const lowMem = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2;
  const lowCores =
    typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 2;
  return saveData || slowNet || lowMem || lowCores;
}

export function getSavedLowPowerPreference(): LowPowerPreference {
  try {
    const val = window.localStorage.getItem(LOW_POWER_STORAGE_KEY);
    if (val === 'auto' || val === 'on' || val === 'off') {
      return val;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'auto';
}

export function saveLowPowerPreference(pref: LowPowerPreference): void {
  try {
    window.localStorage.setItem(LOW_POWER_STORAGE_KEY, pref);
  } catch {
    // Ignore storage write errors
  }
}

export function resolveLowPowerActive(pref: LowPowerPreference): boolean {
  if (pref === 'on') return true;
  if (pref === 'off') return false;
  return detectHardwareLowPower();
}
