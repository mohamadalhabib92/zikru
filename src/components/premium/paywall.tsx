/**
 * Mur d’achat pour une fonction Premium. Restaurer interroge le compte du magasin, sans quitter l’écran.
 * Sur Android, les achats restent masqués tant que Google Play Billing n’est pas ouvert.
 */
import { useState } from 'react';
import { router } from 'expo-router';
import { usePremium } from '@/lib/premium';
import { L } from '@/lib/l10n';
import { PREMIUM_COPY } from '@/lib/premium-billing';
import { Button, Card, Muted, Spacer } from '@/ui/kit';
import { Text } from '@/ui/Text';
import { theme as t } from '@/ui/theme';

export function PremiumPaywall({ title, text }: { title: string; text: string }) {
  const p = usePremium();
  const [restored, setRestored] = useState<boolean | null>(null);
  const copy = p.family === 'google' ? PREMIUM_COPY.google : p.family === 'apple' ? PREMIUM_COPY.apple : null;
  return (
    <Card>
      <Text style={{ color: t.text, fontWeight: '700', fontSize: 18 }}>{title}</Text>
      <Muted>{text}</Muted>
      <Spacer h={8} />
      {p.payments ? (
        <>
          <Button title={L('Zikru Premium')} icon="star-outline" onPress={() => router.push('/premium')} />
          <Button
            title={L(PREMIUM_COPY.shared.restore)}
            variant="secondary"
            icon="refresh-outline"
            loading={p.phase === 'pending'}
            onPress={() => void p.restore().then(setRestored)}
          />
          {restored === true ? <Muted>{L(PREMIUM_COPY.shared.restored)}</Muted> : null}
          {restored === false && p.phase !== 'offline' && copy ? <Muted>{L(copy.none)}</Muted> : null}
        </>
      ) : p.family === 'google' ? (
        <Muted>{L(PREMIUM_COPY.google.gated)}</Muted>
      ) : (
        <Button title={L('Zikru Premium')} icon="star-outline" onPress={() => router.push('/premium')} />
      )}
    </Card>
  );
}
