import { Stack, useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, TextInput, View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { DUAS_LIST } from '@/lib/duas';
import { NAMES } from '@/lib/names';
import { QURAN_DUAS } from '@/lib/quran-duas';
import { SALAWAT } from '@/lib/salawat';
import { duaView, quranDuaView } from '@/lib/i18n-content';
import { SALAWAT_EN } from '@/lib/i18n-content/knowledge';
import { L, useUiLang } from '@/lib/l10n';
import { useSettings } from '@/lib/settings';
import { quranEditionLang } from '@/lib/i18n';
import { translationFor } from '@/lib/quran';
import { splitAyah } from '@/lib/quran-enc';
import { cachedTranslation, downloadTranslation, hasArabic, searchVerses, type VerseHit } from '@/lib/quran-offline';
import { SURAHS } from '@/lib/surahs';
import { useZikrs } from '@/lib/zikrs';
import { Container, IconBadge, SectionHeader, tapHaptic } from '@/ui/ds';
import { Ionicons, type IconName } from '@/ui/kit';
import { Arabic, LMuted } from '@/ui/light';
import { brand as b } from '@/ui/theme';

/** Normalise : sans accents, sans diacritiques arabes, sans apostrophes. */
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[‘’ʿʾ'`\-·]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .toLowerCase();

type Hit = { key: string; icon: IconName; color: string; title: string; sub?: string; ar?: string; href?: Href; expand?: string };

const SECTIONS: { title: string; kw: string; href: Href; icon: IconName }[] = [
  { title: 'Horaires de prière', kw: 'priere salat horaires adhan', href: '/prayers', icon: 'time' },
  { title: 'Tasbih', kw: 'tasbih compteur chapelet misbaha', href: '/tasbih', icon: 'radio-button-on' },
  { title: 'Qibla', kw: 'qibla boussole kaaba direction', href: '/qibla', icon: 'compass' },
  { title: 'Localisateur de mosquées', kw: 'mosquee mosquees localisateur masjid itineraire', href: '/mosques', icon: 'business' },
  { title: 'Istikhraj', kw: 'abjad calcul mashriqi maghribi', href: '/abjad', icon: 'calculator' },
  { title: 'Tariqa Tijaniyya', kw: 'tijani tijaniyya wird wazifa haylala hailala', href: '/tijani', icon: 'leaf' },
  { title: 'Communauté', kw: 'communaute cercle famille live', href: '/community', icon: 'people' },
  { title: 'Sourate al-Kahf', kw: 'kahf vendredi jumua', href: '/kahf', icon: 'headset' },
  { title: 'Hadiths', kw: 'hadith sunna', href: '/hadiths', icon: 'library' },
  { title: 'Fiqh', kw: 'fiqh maliki shafii jurisprudence', href: '/fiqh', icon: 'scale' },
  { title: 'Aqida (Ibn ʿĀshir)', kw: 'aqida ashari asharite ibn ashir murshid croire allah', href: '/fiqh-aqida', icon: 'book' },
  { title: 'Réglages', kw: 'reglages parametres langue theme sombre clair', href: '/settings', icon: 'settings' },
  { title: 'Compteurs Bluetooth compatibles', kw: 'bluetooth compteur', href: '/ring', icon: 'bluetooth' },
  { title: 'Mes zikrs', kw: 'mes zikrs composer', href: '/zikrs', icon: 'albums' },
];

/** Recherche globale : Noms, du‘as, versets-du‘as, salawat, sourates, zikrs, sections ; + tous les versets (hors-ligne). */
export default function Search() {
  const sl = useUiLang();
  const router = useRouter();
  const { s: st, t: tr } = useSettings();
  const ed = translationFor(quranEditionLang(st.lang));
  const { zikrs } = useZikrs();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [online, setOnline] = useState<{ ref: string; text: string; n: number }[] | null>(null);
  const [onlineFor, setOnlineFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const nq = norm(q.trim());
  const groups = useMemo(() => {
    if (nq.length < 2) return [] as { title: string; hits: Hit[] }[];
    const has = (...xs: (string | undefined)[]) => norm(xs.filter(Boolean).join(' ')).includes(nq);
    const out: { title: string; hits: Hit[] }[] = [];
    const push = (title: string, hits: Hit[]) => hits.length && out.push({ title, hits: hits.slice(0, 8) });
    push('Sections', SECTIONS.filter((x) => has(x.title, x.kw)).map((x) => ({ key: `s${x.title}`, icon: x.icon, color: b.inkMuted, title: x.title, href: x.href })));
    push(
      tr.my_zikrs,
      zikrs.filter((z) => has(z.name, z.niyya)).map((z) => ({ key: z.id, icon: 'albums', color: b.violet, title: z.name, sub: `${z.items.length} formule(s)`, href: { pathname: '/zikrs/practice', params: { id: z.id } } })),
    );
    push(
      'Noms d’Allah',
      NAMES.filter((x) => has(x.tr, x.fr, x.ar) || String(x.n) === nq).map((x) => ({ key: `n${x.n}`, icon: 'sparkles', color: b.goldDeep, title: `${x.n}. ${x.tr}`, sub: x.fr, ar: x.ar, href: { pathname: '/names', params: { q: x.tr } } })),
    );
    push(
      'Sourates',
      SURAHS.filter((x) => has(x[2], x[3], x[1]) || String(x[0]) === nq).map((x) => ({ key: `q${x[0]}`, icon: 'book', color: b.green, title: `${x[0]}. ${x[2]}`, sub: L('{m} · {n} versets', { m: x[3], n: x[4] }), ar: x[1], href: `/quran/${x[0]}` })),
    );
    push(
      'Du‘as prophétiques',
      DUAS_LIST.filter((d) => has(d.title, d.fr, d.tr, d.ar, d.when, d.ref, duaView(d, sl).title, duaView(d, sl).meaning)).map((d) => ({ key: d.id, icon: 'hand-left', color: b.blue, title: duaView(d, sl).title, sub: d.ref, ar: d.ar, href: { pathname: '/duas', params: { q: d.title } } })),
    );
    push(
      'Du‘as du Coran',
      QURAN_DUAS.filter((d) => has(d.title, d.fr, d.tr, d.ar, d.ref, d.who, quranDuaView(d, sl).title, d.en)).map((d) => ({ key: d.id, icon: 'book', color: b.wirdGreen, title: quranDuaView(d, sl).title, sub: sl === 'ar' ? d.ref : `${d.ref} · ${quranDuaView(d, sl).translation ?? ''}`, ar: d.ar, href: `/quran/${d.surah}` })),
    );
    push(
      'Salawat',
      SALAWAT.filter((d) => has(d.title, d.fr, d.tr, d.ar, d.ref, SALAWAT_EN[d.id]?.en)).map((d) => ({ key: d.id, icon: 'heart', color: b.rust, title: (sl === 'en' ? SALAWAT_EN[d.id]?.title[0] : sl === 'ar' ? SALAWAT_EN[d.id]?.title[1] : undefined) ?? d.title, sub: d.ref, ar: d.ar, expand: sl === 'ar' ? (d.tr ?? '') : `${d.tr}\n\n${(sl === 'en' ? SALAWAT_EN[d.id]?.en : undefined) ?? d.fr}` })),
    );
    return out;
  }, [nq, zikrs, tr.my_zikrs, sl]);

  // Versets : recherche hors-ligne (arabe embarqué + traduction en cache), avec léger anti-rebond.
  const [vr, setVr] = useState<{ q: string; hits: VerseHit[]; total: number; translated: boolean } | null>(null);
  const [hasTr, setHasTr] = useState<boolean | null>(null);
  const [dl, setDl] = useState<'idle' | 'busy' | 'err'>('idle');
  useEffect(() => {
    cachedTranslation(ed.id).then((x) => setHasTr(!!x));
  }, [ed.id]);
  useEffect(() => {
    const qq = q.trim();
    if (qq.length < 2) return;
    let alive = true;
    const h = setTimeout(() => {
      searchVerses(qq, ed.id, 30)
        .then((r) => alive && setVr({ q: qq, ...r }))
        .catch(() => alive && setVr({ q: qq, hits: [], total: 0, translated: false }));
    }, 180);
    return () => {
      alive = false;
      clearTimeout(h);
    };
  }, [q, ed.id, hasTr]);
  const getTranslation = async () => {
    setDl('busy');
    try {
      await downloadTranslation(ed.id);
      setHasTr(true);
      setDl('idle');
    } catch {
      setDl('err');
    }
  };
  const latin = !hasArabic(q) && !/^\d/.test(q.trim());
  const verseView = q.trim().length >= 2 && vr?.q === q.trim() ? vr : null;
  const onlineView = onlineFor === nq ? online : null;
  const searchOnline = async () => {
    setBusy(true);
    try {
      if (ed.channel !== 'alquran') {
        setOnlineFor(nq);
        setOnline([]);
        return;
      }
      const { searchAlquran } = await import('@/lib/legacy-sources');
      setOnlineFor(nq);
      setOnline(await searchAlquran(q.trim(), ed.id));
    } catch {
      setOnlineFor(nq);
      setOnline([]);
    } finally {
      setBusy(false);
    }
  };

  const total = groups.reduce((a, g) => a + g.hits.length, 0);
  return (
    <View style={{ flex: 1, backgroundColor: b.cream }}>
      <Stack.Screen options={{ title: tr.search }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
        <Container max={820} style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 14, borderRadius: 14, backgroundColor: b.paper, borderWidth: 1.5, borderColor: b.green }}>
            <Ionicons name="search" size={18} color={b.green} />
            <TextInput
              autoFocus
              value={q}
              onChangeText={setQ}
              placeholder={tr.search_ph}
              placeholderTextColor={b.inkMuted}
              accessibilityLabel={tr.search}
              returnKeyType="search"
              autoCorrect={false}
              style={{ flex: 1, color: b.ink, fontSize: 16, paddingVertical: 10 }}
            />
            {q ? (
              <Pressable accessibilityRole="button" accessibilityLabel={L("Effacer")} accessibilityHint={L("Effacer")} onPress={() => setQ('')} hitSlop={12} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Ionicons name="close-circle" size={20} color={b.inkMuted} />
              </Pressable>
            ) : null}
          </View>

          {nq.length < 2 ? (
            <View style={{ marginTop: 18 }}>
              <SectionHeader title="Suggestions" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {['Ar-Rahman', 'matin', 'voyage', 'Yasin', 'istighfar', 'Ibrahimiyya', 'pardon', 'Kahf', 'الحي القيوم', '2:255'].map((x) => (
                  <Pressable key={x} accessibilityRole="button" accessibilityLabel={x} accessibilityHint={x} onPress={() => setQ(x)} style={{ paddingHorizontal: 14, minHeight: 44, justifyContent: 'center', borderRadius: 20, backgroundColor: b.paper, borderWidth: 1, borderColor: b.line }}>
                    <Text style={{ color: b.ink, fontWeight: '600' }}>{x}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            <>
              {total === 0 && !verseView?.total ? (
                <View style={{ alignItems: 'center', paddingVertical: 28, gap: 8 }}>
                  <Ionicons name="search-outline" size={34} color={b.inkMuted} />
                  <Text style={{ color: b.ink, fontWeight: '700' }}>{tr.no_results}</Text>
                </View>
              ) : null}
              {groups.map((g) => (
                <View key={g.title}>
                  <SectionHeader title={g.title} />
                  <View style={{ backgroundColor: b.paper, borderRadius: 16, borderWidth: 1, borderColor: b.line, overflow: 'hidden' }}>
                    {g.hits.map((h, i) => (
                      <View key={h.key} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: b.line }}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={h.sub ? `${h.title}. ${h.sub}` : h.title} accessibilityHint={h.sub ? `${h.title}. ${h.sub}` : h.title}
                          onPress={() => {
                            tapHaptic('select');
                            if (h.href) router.push(h.href);
                            else setOpen((o) => (o === h.key ? null : h.key));
                          }}
                          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: 56, backgroundColor: pressed ? b.cream : 'transparent' })}
                        >
                          <IconBadge icon={h.icon} color={h.color} size={36} />
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: b.ink, fontWeight: '700' }} numberOfLines={1}>
                              {h.title}
                            </Text>
                            {h.sub ? <LMuted numberOfLines={1}>{h.sub}</LMuted> : null}
                          </View>
                          {h.ar ? (
                            <Arabic size={18} numberOfLines={1} style={{ maxWidth: '40%', color: b.goldDeep }}>
                              {h.ar}
                            </Arabic>
                          ) : null}
                          <Ionicons name={h.href ? 'chevron-forward' : open === h.key ? 'chevron-up' : 'chevron-down'} size={16} color={b.inkMuted} />
                        </Pressable>
                        {open === h.key && h.expand ? (
                          <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
                            {h.ar ? <Arabic size={22}>{h.ar}</Arabic> : null}
                            <Text style={{ color: b.ink, lineHeight: 21, marginTop: 6 }}>{h.expand}</Text>
                          </View>
                        ) : null}
                      </View>
                    ))}
                  </View>
                </View>
              ))}
              {verseView?.hits.length ? (
                <View>
                  <SectionHeader title={`${tr.verses} · ${verseView.total > verseView.hits.length ? `${verseView.hits.length} / ${verseView.total}` : verseView.total}`} />
                  <View style={{ backgroundColor: b.paper, borderRadius: 16, borderWidth: 1, borderColor: b.line, overflow: 'hidden' }}>
                    {verseView.hits.map((v, i) => (
                      <Pressable
                        key={`${v.s}:${v.a}`}
                        accessibilityRole="button"
                        accessibilityLabel={`${SURAHS[v.s - 1][2]} ${v.s}:${v.a}`} accessibilityHint={`${SURAHS[v.s - 1][2]} ${v.s}:${v.a}`}
                        onPress={() => {
                          tapHaptic();
                          router.push({ pathname: '/quran/[n]', params: { n: String(v.s), a: String(v.a) } });
                        }}
                        style={({ pressed }) => ({ padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: b.line, backgroundColor: pressed ? b.greenTint : 'transparent' })}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: b.goldSoft }}>
                            <Text style={{ color: b.goldDeep, fontWeight: '800', fontSize: 12 }}>{`${v.s}:${v.a}`}</Text>
                          </View>
                          <Text style={{ color: b.inkMuted, fontWeight: '700', fontSize: 12, flex: 1 }}>{SURAHS[v.s - 1][2]}</Text>
                        </View>
                        <Arabic size={20} style={{ marginTop: 6 }}>
                          {v.ar}
                        </Arabic>
                        {v.tl ? <Text style={{ color: b.inkMuted, fontSize: 13, fontStyle: 'italic', marginTop: 4 }} numberOfLines={2}>{L('Phonétique : {t}', { t: v.tl })}</Text> : null}
                        {v.tr ? (
                          <Text style={{ color: b.ink, lineHeight: 21, marginTop: 4 }} numberOfLines={4}>
                            {splitAyah(v.tr).text}
                          </Text>
                        ) : null}
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
              {latin && hasTr === false ? (
                <View style={{ marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: b.paper, borderWidth: 1, borderColor: b.line, gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <IconBadge icon="cloud-download-outline" color={b.green} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: b.ink, fontWeight: '800' }}>{tr.offline_q}</Text>
                      <LMuted style={{ fontSize: 12 }}>{tr.offline_q_ar}</LMuted>
                    </View>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={tr.offline_q_dl} accessibilityHint={tr.offline_q_dl}
                    onPress={getTranslation}
                    disabled={dl === 'busy'}
                    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46, borderRadius: 12, backgroundColor: b.green, opacity: pressed ? 0.85 : 1 })}
                  >
                    {dl === 'busy' ? <ActivityIndicator color={b.onGreen} /> : <Ionicons name="download-outline" size={18} color={b.onGreen} />}
                    <Text style={{ color: b.onGreen, fontWeight: '800' }}>{`${tr.offline_q_dl} · ${ed.label}`}</Text>
                  </Pressable>
                  {dl === 'err' ? <LMuted style={{ fontSize: 12 }}>{tr.no_results} (hors ligne).</LMuted> : null}
                </View>
              ) : null}
              {latin && hasTr === false && ed.channel === 'alquran' ? <SectionHeader title="Versets du Coran (en ligne)" /> : null}
              {!(latin && hasTr === false && ed.channel === 'alquran') ? null : onlineView === null ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={ed.label} accessibilityHint={ed.label}
                  onPress={searchOnline}
                  disabled={busy}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 14, backgroundColor: b.greenTint, opacity: pressed ? 0.8 : 1 })}
                >
                  {busy ? <ActivityIndicator color={b.green} /> : <Ionicons name="globe-outline" size={18} color={b.green} />}
                  <Text style={{ color: b.green, fontWeight: '700' }}>Chercher « {q.trim()} » en ligne · {ed.label}</Text>
                </Pressable>
              ) : onlineView.length === 0 ? (
                <LMuted>{tr.no_results} (ou hors ligne).</LMuted>
              ) : (
                <View style={{ backgroundColor: b.paper, borderRadius: 16, borderWidth: 1, borderColor: b.line }}>
                  {onlineView.map((v, i) => (
                    <Pressable key={v.ref + i} accessibilityRole="button" accessibilityLabel={v.ref} accessibilityHint={v.ref} onPress={() => router.push(`/quran/${v.n}`)} style={{ minHeight: 44, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: b.line }}>
                      <Text style={{ color: b.goldDeep, fontWeight: '800', fontSize: 12 }}>{v.ref}</Text>
                      <Text style={{ color: b.ink, lineHeight: 21 }} numberOfLines={4}>
                        {v.text}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </>
          )}
        </Container>
      </ScrollView>
    </View>
  );
}
