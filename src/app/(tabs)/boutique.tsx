import { Linking } from 'react-native';
import { L, registerUiIt, registerUiStrings } from '@/lib/l10n';
import { SHOP_URL, UI_STRINGS_SHOP, UI_STRINGS_SHOP_IT } from '@/lib/ui-strings-shop';
import { useSettings } from '@/lib/settings';
import { OfficialLinks } from '@/components/OfficialLinks';
import { Body, Button, Card, H1, Screen, Spacer } from '@/ui/kit';

registerUiStrings(UI_STRINGS_SHOP);
registerUiIt(UI_STRINGS_SHOP_IT);

const PHYSICAL =
  'La boutique propose uniquement des articles physiques Zikru. Elle ne vend pas l’abonnement Premium ni aucun contenu numérique.';
const MISSION = 'Une partie des revenus sert à créer des forages d’eau et des centres d’éducation islamique en Mauritanie.';

/** Onglet Boutique : articles physiques sur zikru.app, jamais l’abonnement Premium. */
export default function BoutiqueScreen() {
  const { t: tr } = useSettings();
  return (
    <Screen>
      <H1>{tr.tab_shop}</H1>
      <Card>
        <Body>{L('Articles physiques Zikru')}</Body>
        <Spacer />
        <Body>{L(PHYSICAL)}</Body>
        <Spacer />
        <Button title={L('Ouvrir la boutique')} icon="storefront-outline" onPress={() => void Linking.openURL(SHOP_URL)} />
      </Card>
      <Card>
        <Body>{L(MISSION)}</Body>
      </Card>
      <OfficialLinks />
    </Screen>
  );
}
