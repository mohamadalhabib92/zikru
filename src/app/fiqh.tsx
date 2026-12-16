import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { PatternBg } from '@/components/zikru/Pattern';
import { RulingSource } from '@/components/zikru/RulingSource';
import { FIQH, FIQH_GAPS, SCHOOLS, SCHOOL_LABEL } from '@/lib/fiqh';
import { useMadhab } from '@/lib/madhab';
import { fiqhTopicTitle, rulingView, schoolLabel } from '@/lib/i18n-content';
import { rulingLocales } from '@/lib/fiqh-locales';
import { CONTENT_LOCALES, resolveSlot, type ContentLocale } from '@/lib/religious-locale';
import { L, useUiLang } from '@/lib/l10n';
import { Ionicons, Screen, type IconName } from '@/ui/kit';
import { LCard, LMuted, LText, Pill } from '@/ui/light';
import { brand as b } from '@/ui/theme';

const COLOR = '#A0522D';
const asLocale = (l: string): ContentLocale => ((CONTENT_LOCALES as readonly string[]).includes(l) ? (l as ContentLocale) : 'fr');
export default function Fiqh() {
  const router = useRouter();
  const [m, setM] = useMadhab();
  const lang = useUiLang();
  const [open, setOpen] = useState<string | null>('wudu');
  const gaps = FIQH_GAPS.filter((g) => g.school === m);
  return (
    <Screen padded={false} bg={b.cream}>
      <PatternBg color={COLOR} style={{ padding: 20, alignItems: 'center' }}>
        <Ionicons name="scale" size={28} color="#fff" />
        <Text style={{ color: '#fff', fontSize: 26, marginTop: 4 }}>الفقه</Text>
        <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900' }}>Fiqh pratique</Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)' }}>Les quatre écoles · sources citées</Text>
      </PatternBg>
      <View style={{ padding: 16 }}>
        <LCard onPress={() => router.push('/fiqh-aqida')} label={L('Aqida (Ibn ʿĀshir)')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Ionicons name="book" size={22} color={COLOR} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: b.ink, fontWeight: '800' }}>{L('Aqida (Ibn ʿĀshir)')}</Text>
              <LMuted>{L('Ce que l’on doit croire d’Allah')}</LMuted>
              <LMuted>{L('ʿAqīda ashʿarite, selon le matn d’Ibn ʿĀshir')}</LMuted>
            </View>
            <Ionicons name="chevron-forward" size={18} color={b.inkMuted} />
          </View>
        </LCard>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {SCHOOLS.map((s) => (
            <Pill key={s} label={schoolLabel(SCHOOL_LABEL[s], lang)} active={m === s} onPress={() => setM(s)} color={COLOR} />
          ))}
        </View>
        <LMuted style={{ marginBottom: 10 }}>
          Chaque liste indique son école, son livre, son chapitre et sa page. Tout est « à valider » par une personne de savoir. Ce réglage est partagé avec les Réglages et le Sujud as-sahw.
        </LMuted>
        {FIQH[m].map((sec) => {
          const isOpen = open === sec.id;
          return (
            <LCard key={sec.id}>
              <Pressable accessibilityRole="button" accessibilityLabel={fiqhTopicTitle(sec.id, sec.title, lang)} accessibilityHint={L('Ouvrir')} accessibilityState={{ expanded: isOpen }} onPress={() => setOpen(isOpen ? null : sec.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: COLOR + '1F', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={sec.icon as IconName} size={20} color={COLOR} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: b.ink, fontWeight: '800', fontSize: 16 }}>{fiqhTopicTitle(sec.id, sec.title, lang)}</Text>
                  <Text style={{ color: b.brownSoft }}>
                    {lang === 'ar' ? schoolLabel(SCHOOL_LABEL[m], lang) : `${sec.ar} · ${schoolLabel(SCHOOL_LABEL[m], lang)}`}
                  </Text>
                </View>
                <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={b.inkMuted} />
              </Pressable>
              {isOpen ? (
                <View style={{ marginTop: 10 }}>
                  {sec.intro ? (
                    <View style={{ marginBottom: 8 }}>
                      {(() => {
                        const v = rulingView(sec.intro, lang);
                        return v.items ? <LText>{v.items[0]}</LText> : <Text style={{ color: b.ink, fontSize: 17, lineHeight: 30, writingDirection: 'rtl', textAlign: 'right' }}>{sec.intro.textAr}</Text>;
                      })()}
                      <RulingSource r={sec.intro} />
                    </View>
                  ) : null}
                  {sec.lists.map((l) => {
                    const v = rulingView(l, lang);
                    return (
                      <View key={l.id} style={{ marginTop: 10 }}>
                        <Text style={{ color: b.rust, fontWeight: '800', marginBottom: 4 }}>{v.title}</Text>
                        {v.items ? (
                          v.items.map((it, i) => (
                            <View key={i} style={{ flexDirection: 'row', gap: 8, marginBottom: 4 }}>
                              <Text style={{ color: b.rust, fontWeight: '800', width: 22 }}>{i + 1}.</Text>
                              <LText style={{ flex: 1 }}>{it}</LText>
                            </View>
                          ))
                        ) : (
                          // Arabe : l’extrait classique de l’édition citée, tel quel (pas de paraphrase inventée).
                          <Text style={{ color: b.ink, fontSize: 17, lineHeight: 30, writingDirection: 'rtl', textAlign: 'right' }}>{l.textAr}</Text>
                        )}
                        {v.toReview ? <Text style={{ alignSelf: 'flex-start', marginTop: 2, fontSize: 11, fontWeight: '700', color: b.brown, backgroundColor: b.gold + '22', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>{L('Traduction Zikru — à relire')}</Text> : null}
                        <Text style={{ alignSelf: 'flex-start', marginTop: 2, fontSize: 11, fontWeight: '700', color: b.brown, backgroundColor: b.gold + '22', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
                          {L(resolveSlot(lang === 'ar' ? rulingLocales(l).matn : rulingLocales(l).explanation, lang === 'ar' ? 'ar' : asLocale(lang)).flag)}
                        </Text>
                        <RulingSource r={l} />
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </LCard>
          );
        })}
        {m === 'maliki' ? (
          <>
            <LCard onPress={() => router.push('/fiqh-akhdari')} label={L('Matn d’al-Akhdarī')}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Ionicons name="book" size={22} color={COLOR} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: b.ink, fontWeight: '800' }}>{L('Matn d’al-Akhdarī')}</Text>
                  <LMuted>{L('Abū Zayd ʿAbd al-Raḥmān al-Akhdarī')}</LMuted>
                </View>
                <Ionicons name="chevron-forward" size={18} color={b.inkMuted} />
              </View>
            </LCard>
            <LCard>
              <Text style={{ color: b.ink, fontWeight: '800' }}>{L('Mukhtaṣar Khalīl — bientôt')}</Text>
              <LMuted>{L('Aucun texte de Khalīl n’est inclus.')}</LMuted>
            </LCard>
          </>
        ) : null}
        <LCard onPress={() => router.push('/sahw')} label="Sujud as-sahw">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Ionicons name="construct" size={22} color={COLOR} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: b.ink, fontWeight: '800' }}>Sujud as-sahw (prosternation de l’oubli)</Text>
              <LMuted>Que faire en cas d’oubli, d’ajout ou de doute dans la prière</LMuted>
            </View>
            <Ionicons name="chevron-forward" size={18} color={b.inkMuted} />
          </View>
        </LCard>
        {gaps.length ? (
          <LCard>
            <Text style={{ color: b.ink, fontWeight: '800', marginBottom: 4 }}>Non couvert pour cette école (faute de source citée)</Text>
            {gaps.map((g, i) => (
              <LMuted key={i} style={{ marginTop: 2 }}>
                • {g.what}
              </LMuted>
            ))}
          </LCard>
        ) : null}
        <LMuted>
          Résumés pratiques traduits depuis les manuels de base de chaque école (Ibn ‘Ashir via Mayyara, ar-Risala ; Safinat an-Naja, Matn Abi Shuja‘, Minhaj ; Nur al-Idah ; ‘Umdat al-Fiqh). Pour les cas particuliers, consultez un imam ou un savant de confiance.
        </LMuted>
      </View>
    </Screen>
  );
}
