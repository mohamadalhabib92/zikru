import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { resolveOnboardingGate, shouldSkipOnboarding, type OnboardingProbe, type SettingsReadStatus } from './onboarding-gate';
import { useSettings } from './settings';
import { readJSON, storageKey } from './storage';

/** Clés qui prouvent un usage déjà là, sans compter les caches rechargeables. */
const PROOF_KEYS = ['tasbih', 'zikrs', 'growth-days', 'growth-prayed', 'growth-habits', 'growth-tasks', 'ramadan', 'quran-last', 'qr-khatma', 'qr-days', 'hifz-cards', 'qr-marks'];

async function loadProbe(): Promise<OnboardingProbe> {
  const settings = await readJSON<unknown>('settings', null);
  const pairs = await AsyncStorage.multiGet(PROOF_KEYS.map((k) => storageKey(k)));
  const blobs: Record<string, unknown> = {};
  for (const [full, raw] of pairs) {
    if (raw == null) continue;
    const short = full.startsWith('@zikru/') ? full.slice('@zikru/'.length) : full;
    try {
      blobs[short] = JSON.parse(raw) as unknown;
    } catch {
      blobs[short] = { unreadable: true };
    }
  }
  const status: SettingsReadStatus = settings.status;
  return { settingsStatus: status, settings: status === 'ok' ? settings.value : null, blobs };
}

/**
 * Décide sans écrire. Tant que la lecture n’est pas finie, `skip` reste vrai
 * pour ne jamais afficher l’accueil guidé à un compte déjà en place.
 */
export function useOnboardingGate() {
  const { s, ready: settingsReady } = useSettings();
  const [state, setState] = useState<{ ready: boolean; skip: boolean }>({ ready: false, skip: true });
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      if (alive) setState({ ready: true, skip: true });
    }, 4000);
    void loadProbe()
      .then((probe) => {
        if (alive) setState({ ready: true, skip: shouldSkipOnboarding(probe) });
      })
      .catch(() => {
        if (alive) setState({ ready: true, skip: true });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);
  return resolveOnboardingGate(settingsReady && s.onboarded, state);
}
