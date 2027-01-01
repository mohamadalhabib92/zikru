import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/** Modules exigés par reminder-renewal.native et reminder-sync.native, tous en requireNativeModule. */
const REMINDER_NATIVE = ['ExpoTaskManager', 'ExpoBackgroundTask', 'FileSystem', 'ExpoNotificationScheduler'] as const;

/** Définit la tâche au chargement du bundle natif, y compris si l’app est réveillée sans écran. */
export function installReminderRenewal(): void {
  if (Platform.OS === 'web' || Platform.isTV) return;
  if (REMINDER_NATIVE.some((name) => !requireOptionalNativeModule(name))) return;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('./reminder-renewal.native');
}
