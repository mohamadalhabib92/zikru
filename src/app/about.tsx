import { L, registerUiIt, registerUiStrings } from '@/lib/l10n';
import { UI_STRINGS_ABOUT, UI_STRINGS_ABOUT_IT } from '@/lib/ui-strings-about';
import { useSettings } from '@/lib/settings';
import { Body, Card, H1, Screen, Spacer } from '@/ui/kit';

registerUiStrings(UI_STRINGS_ABOUT);
registerUiIt(UI_STRINGS_ABOUT_IT);

/** À propos : mission sociale, hors écran d’achat. Zikru ne collecte pas de dons. */
export default function AboutScreen() {
  const { t: tr } = useSettings();
  return (
    <Screen>
      <H1>{tr.about}</H1>
      <Card>
        <Body>
          {L(
            'Zikru est un projet indépendant, sans abonnement ni publicité. Notre ambition : dès que les revenus de l’app le permettront, financer la construction de puits et de salles de classe dignes en Mauritanie, avec un suivi transparent de chaque réalisation.',
          )}
        </Body>
        <Spacer />
        <Body>{L('Zikru ne collecte pas de dons : l’achat unique Premium paie l’application et son développement.')}</Body>
        <Spacer />
        <Body>{L('Éditeur : Mohamed El Habib Ba, Suisse.')}</Body>
        <Body>{L('Contact : contact@zikru.app')}</Body>
      </Card>
    </Screen>
  );
}
