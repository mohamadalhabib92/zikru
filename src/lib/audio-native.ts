import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/** expo-audio appelle requireNativeModule('ExpoAudio') dès l’import. Le web n’a pas ce module natif. */
export function audioNativeReady(): boolean {
  if (Platform.OS === 'web') return true;
  return !!requireOptionalNativeModule('ExpoAudio');
}
