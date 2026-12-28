import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Text } from '@/ui/Text';
import { usePremium } from '@/lib/premium';
import { L } from '@/lib/l10n';
import { webCheckoutStatus } from '@/lib/web-checkout';
import { APPLE_EULA_URL, PREMIUM_COPY, manageUrl, periodLabelKey } from '@/lib/premium-billing';
import { Button, Card, H1, Muted, Notice, Screen, Spacer } from '@/ui/kit';

export default function PremiumScreen() {
  const p = usePremium();
  const [restored, setRestored] = useState<boolean | null>(null);
  const family = p.family;
  const copy = family === 'google' ? PREMIUM_COPY.google : family === 'apple' ? PREMIUM_COPY.apple : null;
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
  const manage = manageUrl(family);
  return (
    <Screen>
      <H1>{L('Zikru Premium')}</H1>
      <Muted>{L(PREMIUM_COPY.shared.description)}</Muted>
      <Spacer />
      {p.canCreate ? <Notice tone="success" title={L('Zikru Premium')} text={L('Premium est actif sur cet appareil.')} /> : null}
      <Card>
        <Text style={{ fontWeight: '800' }}>{L('Ce qui est inclus')}</Text>
        <Muted>{L('Créer vos propres zikrs, avec vos objectifs et vos répétitions.')}</Muted>
        <Muted>{L('Créer des groupes : familles, cercles et programmes de groupe. Vous en êtes l’administrateur.')}</Muted>
      </Card>
      <Spacer />
      <Card>
        <Text style={{ fontWeight: '800' }}>{L('Ce qui reste gratuit')}</Text>
        <Muted>{L('Le téléchargement de Zikru reste gratuit.')}</Muted>
        <Muted>{L('La mémorisation du Coran reste entièrement gratuite.')}</Muted>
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
              : L(PREMIUM_COPY.web.off)
          }
        />
      ) : p.payments ? (
        <>
          {p.priceView.status === 'loading' ? <Muted>{L(PREMIUM_COPY.shared.loading)}</Muted> : null}
          {p.priceView.status === 'unavailable' ? <Muted>{L(PREMIUM_COPY.shared.unavailable)}</Muted> : null}
          {p.priceView.status === 'ready' ? (
            <>
              <Muted>{L(PREMIUM_COPY.shared.listedOnly)}</Muted>
              {p.priceView.offers.map((offer) => {
                const periodKey = periodLabelKey(offer);
                const period =
                  periodKey === PREMIUM_COPY.shared.periodOther
                    ? L(periodKey, { period: offer.period ?? '' })
                    : L(periodKey);
                return (
                  <View key={offer.productId} style={{ gap: 6, marginTop: 8 }}>
                    <Text style={{ fontWeight: '700' }}>{offer.displayPrice}</Text>
                    <Muted>{period}</Muted>
                    {offer.kind === 'annual' ? <Muted>{L(PREMIUM_COPY.shared.renewal)}</Muted> : <Muted>{L(PREMIUM_COPY.shared.lifetime)}</Muted>}
                    {!p.canCreate ? (
                      <Button
                        title={L(PREMIUM_COPY.shared.buyWithPrice, { price: offer.displayPrice })}
                        icon="card-outline"
                        loading={p.phase === 'pending'}
                        onPress={() => void p.buy(offer.productId)}
                      />
                    ) : null}
                  </View>
                );
              })}
            </>
          ) : null}
        </>
      ) : family === 'google' ? (
        <Notice tone="info" title={L('Zikru Premium')} text={L(PREMIUM_COPY.google.gated)} />
      ) : (
        <Notice tone="info" title={L('Zikru Premium')} text={L(PREMIUM_COPY.web.off)} />
      )}
      {copy ? <Muted>{L(copy.share)}</Muted> : null}
      {phaseText ? <Muted>{phaseText}</Muted> : null}
      {restored === true ? <Muted>{L(PREMIUM_COPY.shared.restored)}</Muted> : null}
      {restored === false && p.phase !== 'offline' && copy ? <Muted>{L(copy.none)}</Muted> : null}
      <Spacer />
      {p.payments ? (
        <Button
          variant="secondary"
          title={L(PREMIUM_COPY.shared.restore)}
          icon="refresh-outline"
          onPress={() => void p.restore().then(setRestored)}
        />
      ) : null}
      <Spacer />
      <View style={{ gap: 8 }}>
        <Button variant="ghost" title={L('Politique de confidentialité')} icon="shield-checkmark-outline" onPress={() => router.push('/privacy')} />
        <Button variant="ghost" title={L('Conditions d’utilisation')} icon="document-text-outline" onPress={() => router.push('/terms')} />
        {p.payments && manage && copy ? (
          <Button variant="ghost" title={L(copy.manage)} icon="open-outline" onPress={() => void Linking.openURL(manage)} />
        ) : null}
        {family === 'apple' ? (
          <Button variant="ghost" title={L(PREMIUM_COPY.apple.eulaButton)} icon="open-outline" onPress={() => void Linking.openURL(APPLE_EULA_URL)} />
        ) : null}
      </View>
    </Screen>
  );
}
