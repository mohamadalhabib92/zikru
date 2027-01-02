import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * Pas de fichier `.native` à côté : Metro résoudrait sinon `reminder-renewal.native`,
 * qui définit la tâche mais n’exporte pas `installReminderRenewal`.
 * L’appel depuis `_layout` devenait `undefined()` → « undefined is not a function ».
 */
const REMINDER_NATIVE = ['ExpoTaskManager', 'ExpoBackgroundTask', 'FileSystem', 'ExpoNotificationScheduler'] as const;

/** Définit la tâche au chargement du bundle natif, y compris si l’app est réveillée sans écran. */
export function installReminderRenewal(): void {
  try {
    if (Platform.OS === 'web' || Platform.isTV) return;
    if (REMINDER_NATIVE.some((name) => !requireOptionalNativeModule(name))) return;
    // Chemin explicite : ce module n’a pas de variante plateforme.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./reminder-renewal.native');
  } catch {
    /* une tâche de rappel ne doit pas rendre la route de démarrage undefined */
  }
}
