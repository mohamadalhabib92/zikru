import { Text } from '@/ui/Text';
import { Screen } from '@/ui/kit';
import { L } from '@/lib/l10n';

/** Appels fermés : aucun SDK d’appel dans ce binaire. */
export function CallScreen() {
  return (
    <Screen>
      <Text>{L('Les appels de groupe ne sont pas encore ouverts.')}</Text>
    </Screen>
  );
}
