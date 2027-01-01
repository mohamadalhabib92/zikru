import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

type AlertModule = {
  markRootReady?: () => void;
  noteJsError?: (message: string) => void;
};

function nativeAlert(): AlertModule | null {
  if (Platform.OS !== 'ios') return null;
  try {
    return requireOptionalNativeModule<AlertModule>('ZikruLaunchAlert');
  } catch {
    return null;
  }
}

/** Le premier écran React est monté : le chien de garde natif de 15 s peut se taire. */
export function markLaunchRootReady() {
  try {
    nativeAlert()?.markRootReady?.();
  } catch {
    /* l’alerte native est un filet : son absence ne doit pas bloquer l’écran */
  }
}

/** Une erreur JS fatale est aussi écrite pour l’alerte native, même si React ne peint rien. */
export function noteLaunchAlert(message: string) {
  try {
    nativeAlert()?.noteJsError?.(message);
  } catch {
    /* idem */
  }
}
