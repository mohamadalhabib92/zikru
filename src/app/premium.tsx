import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Text } from '@/ui/Text';
import { MANAGE_SUBSCRIPTION_URL } from '@/lib/premium-logic';
import { usePremium } from '@/lib/premium';
import { L } from '@/lib/l10n';
import { webCheckoutStatus } from '@/lib/web-checkout';
import { Button, Card, H1, Muted, Notice, Screen, Spacer } from '@/ui/kit';

const EULA = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

export default function PremiumScreen() {
  const p = usePremium();
  const [restored, setRestored] = useState<boolean | null>(null);
  const phaseText =
    p.phase === 'pending'
      ? L('Achat en attente d’approbation.')
      : p.phase === 'cancelled'
        ? L('Achat annulé. Aucun changement.')
        : p.phase === 'failed'
          ? L('L’achat n’a pas abouti. Réessayez quand la connexion sera revenue. Votre droit déjà vérifié reste en place hors ligne.')
          : p.phase === 'offline'
            ? L('L’achat n’a pas abouti. Réessayez quand la connexion sera revenue. Votre droit déjà vérifié reste en place hors ligne.')
            : null;
  const grace = p.record.store?.inGrace || p.record.store?.billingRetry;
  const annualTitle = p.prices.annual ? `${L('S’abonner pour un an')} · ${p.prices.annual}` : L('S’abonner pour un an');
  const lifeTitle = p.prices.lifetime ? `${L('Acheter à vie')} · ${p.prices.lifetime}` : L('Acheter à vie');
  return (
    <Screen>
      <H1>{L('Zikru Premium')}</H1>
      <Muted>{L('Un abonnement d’un an, ou un achat unique à vie. Le prix affiché vient de l’App Store.')}</Muted>
      <Spacer />
      {p.canCreate ? <Notice tone="success" title={L('Zikru Premium')} text={L('Premium est actif sur cet appareil.')} /> : null}
      {grace ? <Muted>{p.record.store?.billingRetry ? L('Facturation en cours. L’accès reste ouvert le temps qu’Apple termine.') : L('Période de grâce. L’accès reste ouvert.')}</Muted> : null}
      <Card>
        <Text style={{ fontWeight: '800' }}>{L('Ce qui est inclus')}</Text>
        <Muted>{L('Créer vos propres zikrs, avec vos objectifs et vos répétitions.')}</Muted>
        <Muted>{L('Créer des groupes : familles, cercles et programmes de groupe. Vous en êtes l’administrateur.')}</Muted>
        <Muted>{L('Les appels, l’enseignement, le texte de leçon partagé et l’import par reconnaissance de texte, pour chaque participant.')}</Muted>
      </Card>
      <Spacer />
      <Card>
        <Text style={{ fontWeight: '800' }}>{L('Ce qui reste gratuit')}</Text>
        <Muted>{L('Le téléchargement de Zikru reste gratuit.')}</Muted>
        <Muted>{L('Al-Fatiha et le juz’ ‘Amma restent gratuits, avec tous les outils de mémorisation.')}</Muted>
        <Muted>{L('Rejoindre avec une invitation ou une demande acceptée reste gratuit, comme les horaires, la qibla, le Coran, l’adhan, le tasbih et les zikrs déjà inclus.')}</Muted>
      </Card>
      <Spacer />
      {Platform.OS === 'web' ? (
        <Notice
          tone="info"
          title={L('Paiement sur le web')}
          text={
            webCheckoutStatus().enabled
              ? L('Le paiement web est préparé, mais aucune clé n’est branchée. Aucun montant ne peut être débité depuis le navigateur.')
              : L('Sur le web, l’achat Premium n’est pas activé. Il s’achète dans l’application iPhone. La discussion, rejoindre un groupe et le compteur restent gratuits.')
          }
        />
      ) : p.payments ? (
        <Muted>{L('Le prix s’affiche quand l’App Store répond. Aucun montant n’est écrit dans l’application.')}</Muted>
      ) : (
        <Notice tone="info" title={L('Zikru Premium')} text={L('Premium s’achète dans l’application iOS. Aucun paiement n’est proposé sur le web.')} />
      )}
      {phaseText ? <Muted>{phaseText}</Muted> : null}
      {restored === true ? <Muted>{L('Restauration terminée.')}</Muted> : null}
      {restored === false && p.phase !== 'offline' ? <Muted>{L('Aucun achat Premium à restaurer pour ce compte Apple.')}</Muted> : null}
      <Spacer />
      {p.payments && !p.canCreate ? (
        <>
          <Button title={annualTitle} icon="card-outline" loading={p.phase === 'pending'} onPress={() => void p.buy('annual')} />
          <Button variant="secondary" title={lifeTitle} icon="infinite-outline" loading={p.phase === 'pending'} onPress={() => void p.buy('lifetime')} />
        </>
      ) : null}
      {p.payments ? (
        <Button
          variant="secondary"
          title={L('Restaurer les achats')}
          icon="refresh-outline"
          onPress={() => void p.restore().then(setRestored)}
        />
      ) : null}
      {p.payments && Platform.OS === 'ios' ? (
        <Button variant="ghost" title={L('Gérer l’abonnement')} icon="settings-outline" onPress={() => void Linking.openURL(MANAGE_SUBSCRIPTION_URL)} />
      ) : null}
      <Spacer />
      <Muted>
        {L('Le paiement est débité sur votre compte Apple à la confirmation. L’abonnement se renouvelle tout seul, sauf si vous l’annulez au moins 24 heures avant la fin de la période. Le renouvellement est débité dans les 24 heures qui précèdent la fin. Vous pouvez gérer ou annuler dans les réglages de votre compte App Store. Un achat à vie déjà fait reste valable, sans renouvellement.')}
      </Muted>
      <Spacer />
      <View style={{ gap: 8 }}>
        <Button variant="ghost" title={L('Politique de confidentialité')} icon="shield-checkmark-outline" onPress={() => router.push('/privacy')} />
        <Button variant="ghost" title={L('Conditions d’utilisation')} icon="document-text-outline" onPress={() => router.push('/terms')} />
        <Button variant="ghost" title={L('Contrat Apple (EULA)')} icon="open-outline" onPress={() => void Linking.openURL(EULA)} />
      </View>
    </Screen>
  );
}
