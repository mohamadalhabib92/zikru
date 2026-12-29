import { Platform } from 'react-native';

/** Définit la tâche au chargement du bundle natif, y compris si l’app est réveillée sans écran. */
export function installReminderRenewal(): void {
  if (Platform.OS === 'web' || Platform.isTV) return;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('./reminder-renewal.native');
}
