import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const FILE = 'zikru.lastNativeException.txt';

/** Dernière NSException d’une méthode void, écrite par le filet React Native. Rien n’est envoyé. */
export async function readLastNativeException(): Promise<string | null> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;
  try {
    const file = new File(Paths.document, FILE);
    if (!file.exists) return null;
    const text = (await file.text()).trim();
    return text || null;
  } catch {
    return null;
  }
}
