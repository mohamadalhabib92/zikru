import { router } from 'expo-router';
import { Linking } from 'react-native';
import { DownloadApp } from '@/components/DownloadApp';
import { OfficialLinks } from '@/components/OfficialLinks';
import { L, registerUiIt, registerUiStrings } from '@/lib/l10n';
import { PRIVACY_URL, SUPPORT_URL } from '@/lib/legal-links';
import { UI_STRINGS_ABOUT, UI_STRINGS_ABOUT_IT } from '@/lib/ui-strings-about';
import { useSettings } from '@/lib/settings';
import { Body, Button, Card, H1, H2, Screen, Spacer } from '@/ui/kit';

registerUiStrings(UI_STRINGS_ABOUT);
registerUiIt(UI_STRINGS_ABOUT_IT);

const OVERVIEW =
  'Zikru aide à lire et écouter le Coran, à mémoriser, à suivre les horaires de prière et la qibla, et à pratiquer les adhkar, les duas, le tasbih et les 99 Noms d’Allah.';
const LANGS = 'Langues principales de l’interface : français, anglais et arabe.';
const PLATFORMS = 'Plateformes : iPhone, iPad, Apple Watch, Apple TV (en préparation), macOS et le web.';
const FREE =
  'La lecture et l’écoute des 114 sourates, la mémorisation d’Al-Fatiha et du juz’ ‘Amma, les horaires de prière, la qibla, les rappels d’adhan, le tasbih, le compteur de la montre, et rejoindre un groupe ou la discussion restent gratuits.';
const PREMIUM =
  'Zikru Premium coûte 12 CHF par an (abonnement annuel) ou 29 CHF à vie. Premium débloque la mémorisation des sourates 2 à 77, les zikrs personnels, la création de groupes, les appels et l’enseignement.';
const MISSION =
  'Zikru est un projet indépendant, sans publicité. Une partie des revenus sert à créer des forages d’eau et des centres d’éducation islamique en Mauritanie.';
const DONATIONS = 'Zikru ne collecte pas de dons : l’abonnement annuel ou l’achat à vie Premium paie l’application et son développement.';

/** À propos : présentation publique, Premium, plateformes, mission sociale hors écran d’achat. */
export default function AboutScreen() {
  const { t: tr } = useSettings();
  return (
    <Screen>
      <H1>{tr.about}</H1>
      <Card>
        <Body>{L(OVERVIEW)}</Body>
        <Spacer />
        <Body>{L(LANGS)}</Body>
        <Spacer />
        <Body>{L(PLATFORMS)}</Body>
      </Card>
      <H2>{L('Ce qui reste gratuit')}</H2>
      <Card>
        <Body>{L(FREE)}</Body>
      </Card>
      <H2>{L('Zikru Premium')}</H2>
      <Card>
        <Body>{L(PREMIUM)}</Body>
      </Card>
      <DownloadApp />
      <Spacer />
      <Card>
        <Body>{L(MISSION)}</Body>
        <Spacer />
        <Body>{L(DONATIONS)}</Body>
      </Card>
      <H2>{L('Pages publiques')}</H2>
      <Card>
        <Button title={L('Confidentialité')} icon="shield-checkmark-outline" variant="secondary" onPress={() => void Linking.openURL(PRIVACY_URL)} />
        <Button title={L('Assistance')} icon="help-circle-outline" variant="secondary" onPress={() => void Linking.openURL(SUPPORT_URL)} />
        <Button title={L('Conditions d’utilisation')} icon="document-text-outline" variant="secondary" onPress={() => router.push('/terms')} />
      </Card>
      <OfficialLinks />
    </Screen>
  );
}
