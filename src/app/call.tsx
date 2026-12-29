import { Stack } from 'expo-router';
import { Text } from '@/ui/Text';
import { Screen } from '@/ui/kit';
import { L } from '@/lib/l10n';

/** Les appels ne sont pas ouverts : cet écran ne charge ni LiveKit ni WebRTC. */
export default function CallRoute() {
  return (
    <Screen>
      <Stack.Screen options={{ title: L('Les appels de groupe ne sont pas encore ouverts.') }} />
      <Text>{L('Les appels de groupe ne sont pas encore ouverts.')}</Text>
    </Screen>
  );
}
