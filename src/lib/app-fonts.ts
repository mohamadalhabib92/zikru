import { requireOptionalNativeModule } from 'expo';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/** expo-font appelle requireNativeModule('ExpoFontLoader') à l’import, sauf hors fenêtre. */
export function fontNativeReady(): boolean {
  if (Platform.OS === 'web') return true;
  return !!requireOptionalNativeModule('ExpoFontLoader');
}

/**
 * Charge les polices seulement si le module natif est là.
 * Absent : l’app s’ouvre avec la police système.
 */
export function useAppFonts(map: Record<string, number>): boolean {
  const ready = fontNativeReady();
  const [loaded, setLoaded] = useState(!ready);
  useEffect(() => {
    if (!ready) return;
    let cancel = false;
    /* eslint-disable @typescript-eslint/no-require-imports */
    const Font = require('expo-font') as typeof import('expo-font');
    /* eslint-enable @typescript-eslint/no-require-imports */
    const timer = setTimeout(() => {
      if (!cancel) setLoaded(true);
    }, 2500);
    if (typeof Font.loadAsync !== 'function') {
      return () => {
        cancel = true;
        clearTimeout(timer);
      };
    }
    void Font.loadAsync(map)
      .then(() => {
        if (!cancel) setLoaded(true);
      })
      .catch(() => {
        if (!cancel) setLoaded(true);
      });
    return () => {
      cancel = true;
      clearTimeout(timer);
    };
  }, [ready, map]);
  return loaded;
}
