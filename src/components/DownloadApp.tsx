import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { L, registerUiIt, registerUiStrings } from '@/lib/l10n';
import { UI_STRINGS_DOWNLOAD, UI_STRINGS_DOWNLOAD_IT } from '@/lib/ui-strings-download';
import { canPromptInstall, initPwaInstall, installGuide, promptInstall, subscribeInstall, type InstallGuide } from '@/lib/pwa-install';
import { Badge, Body, Button, Card, H2, ListItem, Muted, Spacer } from '@/ui/kit';

registerUiStrings(UI_STRINGS_DOWNLOAD);
registerUiIt(UI_STRINGS_DOWNLOAD_IT);

const COMING_SOON: { title: string; subtitle: string; icon: 'phone-portrait-outline' | 'watch-outline' | 'tv-outline' | 'laptop-outline' }[] = [
  { title: 'iPhone et iPad', subtitle: 'App Store', icon: 'phone-portrait-outline' },
  { title: 'Apple Watch', subtitle: 'Inclus avec l’app iPhone', icon: 'watch-outline' },
  { title: 'Apple TV', subtitle: 'En préparation', icon: 'tv-outline' },
  { title: 'macOS', subtitle: 'Bientôt disponible', icon: 'laptop-outline' },
];

function guideText(guide: InstallGuide): string | null {
  if (guide === 'installed') return 'Cette web app est déjà installée.';
  if (guide === 'desktop-shell') return 'Vous utilisez l’application de bureau Zikru.';
  if (guide === 'ios') return 'Sur iPhone ou iPad, ouvrez Safari, touchez Partager, puis « Ajouter à l’écran d’accueil ».';
  if (guide === 'safari-mac') return 'Sur Safari pour Mac, choisissez Fichier, puis « Ajouter au Dock ».';
  if (guide === 'browser') return 'Dans le menu du navigateur, choisissez Installer l’application, ou ajoutez Zikru à l’écran d’accueil.';
  return null;
}

/** Section « Télécharger l’application » : stores en attente, PWA installable sur le web. */
export function DownloadApp({ heading = true }: { heading?: boolean }) {
  const [guide, setGuide] = useState<InstallGuide>(() => (Platform.OS === 'web' ? installGuide() : 'browser'));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    initPwaInstall();
    const sync = () => setGuide(installGuide());
    sync();
    return subscribeInstall(sync);
  }, []);
  const hint = Platform.OS === 'web' ? guideText(guide) : null;
  const showInstall = Platform.OS === 'web' && guide === 'prompt' && canPromptInstall();
  return (
    <View>
      {heading ? <H2>{L('Télécharger l’application')}</H2> : null}
      <Muted>{L('Les apps natives seront proposées ici dès leur publication. Aucun lien d’essai public n’est ouvert pour le moment.')}</Muted>
      <Spacer h={8} />
      <Card>
        {COMING_SOON.map((row) => (
          <ListItem
            key={row.title}
            title={L(row.title)}
            subtitle={L(row.subtitle)}
            icon={row.icon}
            right={<Badge label={L('Bientôt disponible')} tone="neutral" />}
          />
        ))}
      </Card>
      {Platform.OS === 'web' ? (
        <Card>
          <ListItem title={L('Web')} subtitle={L('Disponible maintenant')} icon="globe-outline" right={<Badge label={L('Disponible maintenant')} tone="success" />} />
          <Spacer h={8} />
          {showInstall ? (
            <Button
              title={L('Installer la web app')}
              icon="download-outline"
              loading={busy}
              onPress={() => {
                setBusy(true);
                void promptInstall().finally(() => setBusy(false));
              }}
            />
          ) : hint ? (
            <Body>{L(hint)}</Body>
          ) : null}
        </Card>
      ) : null}
    </View>
  );
}
