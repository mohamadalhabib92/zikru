import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text } from '@/ui/Text';
import { ShareCardSheet } from '@/components/share/ShareCardSheet';
import { approvedOnly, type ContentItem } from '@/lib/content';
import { dhikrCardDraft } from '@/lib/share-card';
import { useData } from '@/lib/data';
import { resetCount, switchDhikr } from '@/lib/tasbih-core';
import { isPending } from '@/lib/i18n';
import { showExampleMarks } from '@/lib/release-content';
import { useSettings } from '@/lib/settings';
import { Badge, Button, Card, Empty, Eyebrow, Muted, Notice, Row, Screen, Spacer } from '@/ui/kit';
import { theme as t } from '@/ui/theme';

export default function Dhikr() {
  const { s, t: tr } = useSettings();
  const { content, setTasbih } = useData();
  const router = useRouter();
  const [card, setCard] = useState<ContentItem | null>(null);
  const items = approvedOnly(content); // ← l'UI n'affiche que le contenu approuvé
  // Les langues d'interface nouvelles n'ont pas de sens religieux : le français déjà sourcé reste affiché.
  const raw = s.lang === 'de-CH' ? 'de' : s.lang;
  const known = raw === 'fr' || raw === 'en' || raw === 'de' || raw === 'ff' || raw === 'wo' || raw === 'ar';
  const tl = (known ? raw : 'fr') as 'fr' | 'en' | 'de' | 'ff' | 'wo' | 'ar';
  return (
    <Screen reading>
      <Eyebrow>{tr.dhikr_title}</Eyebrow>
      {isPending(s.lang) ? <Notice tone="warning" title={tr.translation_pending} text="Interface affichée en français en attendant." /> : null}
      <Spacer h={8} />
      {showExampleMarks() && items.some((i) => i.seedExample) ? <Notice tone="info" title="Contenu d’exemple" text="Formules d’amorçage à faire valider par un référent avant publication." icon="flask-outline" /> : null}
      <Spacer h={8} />
      {items.length === 0 ? <Empty icon="book-outline" title={tr.no_content} /> : null}
      {items.map((i) => {
        const translation = i.translations[tl];
        return (
          <Card key={i.id} style={{ marginBottom: 12 }}>
            <Text style={{ color: t.text, fontSize: 32, lineHeight: 56, textAlign: 'center', writingDirection: 'rtl' }} accessibilityLanguage="ar">
              {i.arabic}
            </Text>
            {i.transliteration ? <Text style={{ color: t.primary, textAlign: 'center', fontSize: 16 }}>{i.transliteration}</Text> : null}
            <Spacer h={8} />
            {translation ? <Text style={{ color: t.text, textAlign: 'center' }}>{translation}</Text> : tl === 'ar' ? null : <Muted style={{ textAlign: 'center' }}>{tr.translation_pending}</Muted>}
            <Spacer h={8} />
            <Row style={{ justifyContent: 'space-between' }} wrap>
              <Muted style={{ flex: 1 }}>
                {tr.source} : {i.source}
              </Muted>
              {showExampleMarks() && i.seedExample ? <Badge label="Exemple" tone="info" /> : null}
            </Row>
            <Spacer h={8} />
            <Row style={{ gap: 8 }} wrap>
              <Button
                title={`${tr.tasbih_title}${i.defaultCount ? ` × ${i.defaultCount}` : ''}`}
                small
                variant="secondary"
                icon="ellipse-outline"
                onPress={() => {
                  setTasbih((x) => switchDhikr(resetCount(x), i.id, i.defaultCount && i.defaultCount > 1 ? i.defaultCount : x.target));
                  router.push('/tasbih');
                }}
              />
              <Button title="Partager en image" small variant="secondary" icon="image-outline" onPress={() => setCard(i)} />
            </Row>
          </Card>
        );
      })}
      <ShareCardSheet
        visible={!!card}
        draft={
          card
            ? dhikrCardDraft(card.source, [
                {
                  ar: card.arabic,
                  tr: card.transliteration,
                  fr: card.translations.fr,
                  en: card.translations.en,
                  arMeaning: card.translations.ar,
                  unverified: !!card.seedExample,
                },
              ])
            : null
        }
        onClose={() => setCard(null)}
      />
    </Screen>
  );
}
