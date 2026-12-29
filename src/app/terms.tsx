import { Linking, Platform } from 'react-native';
import { L } from '@/lib/l10n';
import { APPLE_EULA_URL, PREMIUM_COPY, storeFamily } from '@/lib/premium-billing';
import { Button, Card, H1, Muted, Screen, Spacer } from '@/ui/kit';

export default function TermsScreen() {
  const family = storeFamily(Platform.OS);
  return (
    <Screen>
      <H1>{L('Conditions d’utilisation de Zikru Premium')}</H1>
      <Card>
        <Muted>{L(PREMIUM_COPY.shared.description)}</Muted>
        <Spacer />
        {family === 'apple' ? (
          <>
            <Muted>{L(PREMIUM_COPY.apple.termsLead)}</Muted>
            <Muted>{L(PREMIUM_COPY.shared.renewal)}</Muted>
            <Muted>{L(PREMIUM_COPY.shared.lifetime)}</Muted>
            <Spacer />
            <Muted>{L('Il débloque seulement la création de zikrs personnels et la création de groupes. Le reste de l’application reste gratuit.')}</Muted>
            <Muted>{L('La mémorisation du Coran reste entièrement gratuite.')}</Muted>
            <Spacer />
            <Muted>{L(PREMIUM_COPY.apple.restoreHelp)}</Muted>
            <Muted>{L(PREMIUM_COPY.apple.share)}</Muted>
            <Spacer />
            <Muted>{L(PREMIUM_COPY.apple.eula)}</Muted>
          </>
        ) : family === 'google' ? (
          <>
            <Muted>{L(PREMIUM_COPY.google.termsLead)}</Muted>
            <Muted>{L(PREMIUM_COPY.google.gated)}</Muted>
            <Muted>{L(PREMIUM_COPY.shared.renewal)}</Muted>
            <Muted>{L(PREMIUM_COPY.shared.lifetime)}</Muted>
            <Spacer />
            <Muted>{L('Il débloque seulement la création de zikrs personnels et la création de groupes. Le reste de l’application reste gratuit.')}</Muted>
            <Muted>{L('La mémorisation du Coran reste entièrement gratuite.')}</Muted>
            <Spacer />
            <Muted>{L(PREMIUM_COPY.google.restoreHelp)}</Muted>
            <Muted>{L(PREMIUM_COPY.google.share)}</Muted>
            <Spacer />
            <Muted>{L(PREMIUM_COPY.google.termsStore)}</Muted>
          </>
        ) : (
          <>
            <Muted>{L(PREMIUM_COPY.apple.termsLead)}</Muted>
            <Muted>{L(PREMIUM_COPY.google.termsLead)}</Muted>
            <Muted>{L(PREMIUM_COPY.shared.renewal)}</Muted>
            <Muted>{L(PREMIUM_COPY.shared.lifetime)}</Muted>
            <Spacer />
            <Muted>{L('Il débloque seulement la création de zikrs personnels et la création de groupes. Le reste de l’application reste gratuit.')}</Muted>
            <Muted>{L('La mémorisation du Coran reste entièrement gratuite.')}</Muted>
            <Spacer />
            <Muted>{L(PREMIUM_COPY.apple.restoreHelp)}</Muted>
            <Muted>{L(PREMIUM_COPY.google.restoreHelp)}</Muted>
            <Muted>{L(PREMIUM_COPY.web.off)}</Muted>
          </>
        )}
        <Spacer />
        <Muted>{L('Éditeur : Mohamed El Habib Ba, Suisse.')}</Muted>
        <Muted>{L('Contact : contact@zikru.app')}</Muted>
      </Card>
      <Spacer />
      {family === 'apple' ? (
        <Button title={L(PREMIUM_COPY.apple.eulaButton)} icon="open-outline" variant="secondary" onPress={() => void Linking.openURL(APPLE_EULA_URL)} />
      ) : null}
    </Screen>
  );
}
