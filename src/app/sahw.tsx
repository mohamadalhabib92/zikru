import { useState } from 'react';
import { Linking, View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { APP_VERSION } from '@/components/zikru/Provenance';
import { SCHOOLS, SCHOOL_LABEL, citation, type FiqhSource } from '@/lib/fiqh-rulings';
import { useMadhab } from '@/lib/madhab';
import { reportUrl } from '@/lib/provenance-lite';
import { REVIEW_LABEL, reviewFor } from '@/lib/reviews';
import { SAHW_CASES_AR, SAHW_CASES_EN, SAHW_HOW_AR, SAHW_HOW_EN } from '@/lib/i18n-content/sahw';
import { schoolLabel } from '@/lib/i18n-content';
import { L, useUiLang } from '@/lib/l10n';
import { CASES, HOW, REFERENCE, SAHW_SOURCES, sahwUid, type SahwAnswer, type When } from '@/lib/sahw';
import { useSettings } from '@/lib/settings';
import { Badge, Card, Eyebrow, H1, H2, Ionicons, Muted, Notice, Row, Screen, Segmented, Spacer } from '@/ui/kit';
import { theme as t } from '@/ui/theme';

const WHEN: Record<When, { label: string; tone: 'success' | 'info' | 'warning' | 'neutral' }> = {
  avant: { label: 'Avant le salam', tone: 'success' },
  après: { label: 'Après le salam', tone: 'info' },
  aucun: { label: 'Pas de prosternation', tone: 'neutral' },
  refaire: { label: 'Accomplir l’acte manqué', tone: 'warning' },
  selon: { label: 'Selon le cas', tone: 'warning' },
};

function SourceLine({ s, label = 'Source' }: { s: FiqhSource; label?: string }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${label} : ${s.book}`} accessibilityHint={L('Ouvrir')} onPress={() => s.url && Linking.openURL(s.url)} style={{ minHeight: 44, justifyContent: 'center', paddingVertical: 3 }}>
      <Text style={{ color: t.muted, fontSize: 12, lineHeight: 17 }}>
        {label} : {s.book}, {s.chapter}, {s.page} <Text style={{ textDecorationLine: 'underline' }}>(ouvrir)</Text>
      </Text>
    </Pressable>
  );
}

function Answer({ a, uid, q, caseId, madhab }: { a: SahwAnswer; uid: string; q: string; caseId: string; madhab: keyof typeof SAHW_HOW_EN }) {
  const lang = useUiLang();
  const isAr = lang === 'ar';
  const en = lang === 'en' ? SAHW_CASES_EN[caseId]?.by[madhab] : undefined;
  const text = en?.text ?? a.text;
  const note = en ? en.note : a.note;
  const [ar, setAr] = useState(false);
  const w = WHEN[a.when];
  const st = reviewFor(uid).status;
  return (
    <View style={{ marginTop: 10 }}>
      <Row gap={6} style={{ flexWrap: 'wrap' }}>
        <Badge label={w.label} tone={w.tone} />
        <Badge label={REVIEW_LABEL[st]} tone={st === 'valide' ? 'success' : 'warning'} />
      </Row>
      {isAr ? (
        // Arabe : l’extrait classique cité, tel quel (pas de paraphrase inventée).
        <Text style={{ color: t.text, marginTop: 8, fontSize: 17, lineHeight: 30, writingDirection: 'rtl', textAlign: 'right' }}>{a.textAr}</Text>
      ) : (
        <Text style={{ color: t.text, marginTop: 8, lineHeight: 22 }}>{text}</Text>
      )}
      {en ? <Text style={{ alignSelf: 'flex-start', marginTop: 4, fontSize: 11, fontWeight: '700', color: t.muted }}>{L('Traduction Zikru — à relire')}</Text> : null}
      {note && !isAr ? <Text style={{ color: t.muted, marginTop: 6, fontSize: 12, lineHeight: 17 }}>{L('Remarque : {n}', { n: note })}</Text> : null}
      <SourceLine s={a.source} />
      {a.also?.map((s, i) => <SourceLine key={i} s={s} label="Voir aussi" />)}
      {isAr ? <Text style={{ color: t.muted, fontSize: 12 }}>{citation(a.source)}</Text> : null}
      {isAr ? null : <Pressable accessibilityRole="button" accessibilityLabel={ar ? L('Masquer le texte arabe') : L('Voir le texte arabe et l’édition')} accessibilityHint={ar ? L('Masquer le texte arabe') : L('Voir le texte arabe et l’édition')} onPress={() => setAr(!ar)} style={{ minHeight: 44, justifyContent: 'center', paddingVertical: 4 }}>
        <Text style={{ color: t.primary, fontWeight: '700', fontSize: 12 }}>{ar ? L('Masquer le texte arabe') : L('Voir le texte arabe et l’édition')}</Text>
      </Pressable>}
      {ar && !isAr ? (
        <View>
          <Text style={{ color: t.text, fontSize: 17, lineHeight: 30, writingDirection: 'rtl', textAlign: 'right' }}>{a.textAr}</Text>
          <Text style={{ color: t.muted, fontSize: 12 }}>{citation(a.source)}</Text>
        </View>
      ) : null}
      <Pressable accessibilityRole="link" accessibilityLabel={L('Signaler une erreur')} accessibilityHint={L('Signaler une erreur')} onPress={() => Linking.openURL(reportUrl(uid, q, APP_VERSION))} style={{ minHeight: 44, justifyContent: 'center', paddingVertical: 6 }}>
        <Text style={{ color: t.primary, fontWeight: '700', fontSize: 12, textDecorationLine: 'underline' }}>{L('Signaler une erreur')}</Text>
      </Pressable>
    </View>
  );
}

export default function Sahw() {
  const { t: tr } = useSettings();
  const [madhab, setMadhab] = useMadhab();
  const [tab, setTab] = useState<'help' | 'how' | 'ref'>('help');
  const [sel, setSel] = useState<string | null>(null);
  const lang = useUiLang();
  const qOf = (c: { id: string; q: string }) => (lang === 'en' ? SAHW_CASES_EN[c.id]?.q : lang === 'ar' ? SAHW_CASES_AR[c.id] : undefined) ?? c.q;
  const gapOf = (c: (typeof CASES)[number]) => lang === 'ar' ? undefined : ((lang === 'en' ? SAHW_CASES_EN[c.id]?.gap?.[madhab] : undefined) ?? c.gap?.[madhab]);
  const how = lang === 'en' ? SAHW_HOW_EN[madhab] : lang === 'ar' ? { title: SAHW_HOW_AR[madhab], steps: [] as string[] } : HOW[madhab];
  const cases = CASES.filter((c) => c.by[madhab]);
  const gaps = CASES.filter((c) => !c.by[madhab]);
  return (
    <Screen>
      <Eyebrow>Sujud al-Sahw</Eyebrow>
      <H1>{tr.sahw}</H1>
      <Spacer />
      <Segmented label="École (réglage partagé avec le Fiqh et les Réglages)" options={SCHOOLS.map((s) => ({ label: schoolLabel(SCHOOL_LABEL[s], lang), value: s }))} value={madhab} onChange={setMadhab} />
      <Segmented options={[{ label: 'Que s’est-il passé ?', value: 'help' }, { label: 'Comment', value: 'how' }, { label: 'Référence', value: 'ref' }]} value={tab} onChange={setTab} />

      {tab === 'help' ? (
        <View>
          <Muted>Choisissez la situation :</Muted>
          <Spacer h={8} />
          {cases.map((c) => {
            const open = sel === c.id;
            return (
              <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={qOf(c)} accessibilityHint={L('Ouvrir')} accessibilityState={{ expanded: open }} onPress={() => setSel(open ? null : c.id)} style={{ minHeight: 44 }}>
                <Card style={open ? { borderColor: t.primary } : undefined}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text style={{ color: t.text, fontWeight: '700', flex: 1, fontSize: 15 }}>{qOf(c)}</Text>
                    <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={t.muted} />
                  </Row>
                  {open ? <Answer a={c.by[madhab]!} uid={sahwUid(c.id, madhab)} q={`${c.q} (${madhab})`} caseId={c.id} madhab={madhab} /> : null}
                </Card>
              </Pressable>
            );
          })}
          {gaps.length ? (
            <Card>
              <H2>Cas non affichés pour cette école</H2>
              {gaps.map((c) => (
                <Muted key={c.id} style={{ marginTop: 4 }}>
                  • {qOf(c)} — {gapOf(c) ?? L('non couvert par la source citée.')}
                </Muted>
              ))}
            </Card>
          ) : null}
        </View>
      ) : null}

      {tab === 'how' ? (
        <Card>
          <H2>{how.title}</H2>
          {how.steps.map((x, i) => (
            <Row key={i} gap={10} style={{ alignItems: 'flex-start', marginTop: 8 }}>
              <Text style={{ color: t.primary, fontWeight: '800' }}>{i + 1}.</Text>
              <Text style={{ color: t.text, flex: 1, lineHeight: 22 }}>{x}</Text>
            </Row>
          ))}
          <Spacer h={6} />
          <Text style={{ color: t.text, fontSize: 16, lineHeight: 28, writingDirection: 'rtl', textAlign: 'right' }}>{HOW[madhab].textAr}</Text>
          <SourceLine s={HOW[madhab].source} />
        </Card>
      ) : null}

      {tab === 'ref' ? (
        <View>
          {REFERENCE[madhab].cats.map((c, ci) => (
            <Card key={c.name}>
              <Row style={{ justifyContent: 'space-between' }}>
                <H2>{c.name}</H2>
                {REFERENCE[madhab].items.some((x) => x.cat === c.name && x.sourceStatus === 'source_a_completer') ? (
                  <Badge label={REVIEW_LABEL.source_a_completer} tone="danger" />
                ) : (
                  <Badge label={ci === 0 ? 'Obligatoire' : ci === 1 ? 'Prosternation' : 'Aucune'} tone={ci === 0 ? 'warning' : ci === 1 ? 'success' : 'neutral'} />
                )}
              </Row>
              <Muted>{c.rule}</Muted>
              <Spacer h={6} />
              {REFERENCE[madhab].items
                .filter((x) => x.cat === c.name)
                .map((x) =>
                  x.sourceStatus === 'source_a_completer' ? (
                    <View key={x.act} style={{ marginTop: 6 }}>
                      <Row gap={6} style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                        <Text style={{ color: t.text, lineHeight: 21 }}>• {x.act}</Text>
                        <Badge label={REVIEW_LABEL.source_a_completer} tone="danger" />
                      </Row>
                      <Text style={{ color: t.muted, fontSize: 12, lineHeight: 17 }}>Non sourcé pour l’instant : {x.todo}</Text>
                    </View>
                  ) : (
                    <Text key={x.act} style={{ color: t.text, marginTop: 4, lineHeight: 21 }}>
                      • {x.act}
                    </Text>
                  ),
                )}
            </Card>
          ))}
          {REFERENCE[madhab].source.map((s, i) => (
            <SourceLine key={i} s={s} />
          ))}
        </View>
      ) : null}
      <Spacer />
      <Notice tone="info" icon="library-outline" title="Sources" text={SAHW_SOURCES} />
    </Screen>
  );
}
