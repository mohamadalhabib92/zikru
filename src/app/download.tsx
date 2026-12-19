import { DownloadApp } from '@/components/DownloadApp';
import { L } from '@/lib/l10n';
import { H1, Screen } from '@/ui/kit';

/** Télécharger Zikru : stores bientôt disponibles, installation de la web app. */
export default function DownloadScreen() {
  return (
    <Screen>
      <H1>{L('Télécharger l’application')}</H1>
      <DownloadApp heading={false} />
    </Screen>
  );
}
