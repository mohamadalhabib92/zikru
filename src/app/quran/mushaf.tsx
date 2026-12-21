import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, useWindowDimensions, View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ABSheet } from '@/components/quran/ABSheet';
import { AudioBar } from '@/components/quran/AudioBar';
import { useAyahFlow } from '@/components/quran/AyahFlow';
import { useSurahSpan } from '@/components/quran/data';
import { useReaderKeepAwake } from '@/components/quran/keep-awake';
import { readerPalette, type Pal } from '@/components/quran/palette';
import { ReaderSettings } from '@/components/quran/ReaderSettings';
import { QBtn } from '@/components/quran/Sheet';
import { dayKey } from '@/lib/dates';
import { khatmaStatus, markPage } from '@/lib/khatma';
import { arNum, fromIndex, gIndex, hizbOfIndex, juzOfIndex, juzRange, pageOf, pageRange, rubStartAt, TOTAL_PAGES } from '@/lib/quran-nav';
import { BASMALA_UTHMANI, preloadSurahUthmani, uthmaniAt } from '@/lib/quran-reader-data';
import { keyOf, khatma as khatmaStore, logPageRead, marks, readerPrefs, recordRead, type Marks } from '@/lib/quran-store';
import { MUSHAF_SPREAD_STARTS, mushafBodySize, mushafFrame, mushafSpreadAvailable, mushafSpreadIndex, mushafSpreadPages, type MushafFrame } from '@/lib/reader-scale';
import { buildQueue } from '@/lib/recitation';
import { useShared } from '@/lib/shared-state';
import { SURAHS } from '@/lib/surahs';
import { useGlobalRecitation } from '@/lib/recitation-context';
import { Ionicons } from '@/ui/kit';
import { alpha, fonts } from '@/ui/theme';
import { NuraniText } from '@/components/quran/NuraniText';
import { L } from '@/lib/l10n';
import { arLang } from '@/ui/ar-lang';

const PAGES = Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1);

type PageProps = {
  page: number;
  width: number;
  height: number;
  pal: Pal;
  size: number;
  lineH: number;
  padX: number;
  padBottom: number;
  chrome: number;
  fillCard: boolean;
  nurani?: boolean;
  muqattaat?: boolean;
  hl: Marks['hl'];
  playing: string;
  onAyah: (s: number, a: number) => void;
};
const MushafPage = memo(function MushafPage({ page, width, height, pal, size, lineH, padX, padBottom, chrome, fillCard, hl, playing, onAyah, nurani, muqattaat }: PageProps) {
  const [start, end] = pageRange(page);
  // segments : un bloc par sourate présente sur la page
  const blocks: { s: number; from: number; idx: number[] }[] = [];
  for (let i = start; i < end; i++) {
    const [s, a] = fromIndex(i);
    const last = blocks[blocks.length - 1];
    if (!last || last.s !== s) blocks.push({ s, from: a, idx: [i] });
    else last.idx.push(i);
  }
  const gi = start;
  const meta = Math.max(12, Math.round(12 * chrome));
  const title = Math.max(22, Math.round(22 * chrome));
  const folio = Math.max(16, Math.round(16 * chrome));
  return (
    <View style={{ width, height }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: padX, paddingTop: 6, paddingBottom: padBottom, width: '100%' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
          <Text style={{ color: pal.muted, fontSize: meta, fontWeight: '700' }}>{L('Juz’ {j} · Hizb {h}', { j: juzOfIndex(gi), h: hizbOfIndex(gi) })}</Text>
          <Text style={{ color: pal.muted, fontSize: meta, fontWeight: '700' }}>{SURAHS[fromIndex(gi)[0] - 1][2]}</Text>
        </View>
        <View style={{ backgroundColor: pal.card, borderRadius: 18, borderWidth: 1, borderColor: alpha(pal.gold, 0.45), paddingHorizontal: 14, paddingVertical: 12, minHeight: fillCard ? Math.max(240, height - 72) : undefined }}>
          {blocks.map((bk) => (
            <View key={`${bk.s}-${bk.from}`}>
              {bk.from === 1 ? (
                <View style={{ alignItems: 'center', marginTop: 4, marginBottom: 4 }}>
                  <View style={{ alignSelf: 'stretch', borderRadius: 12, borderWidth: 1, borderColor: alpha(pal.gold, 0.6), backgroundColor: alpha(pal.gold, 0.08), paddingVertical: 2, alignItems: 'center' }}>
                    <Text {...arLang} style={{ color: pal.gold, fontFamily: fonts.quran, fontSize: title, lineHeight: Math.round(title * 2.15) }}>{SURAHS[bk.s - 1][1]}</Text>
                  </View>
                  {bk.s !== 1 && bk.s !== 9 ? <Text {...arLang} style={{ color: pal.ink, fontFamily: fonts.quran, fontSize: size * 0.9, lineHeight: Math.round(size * 0.9 * 2.1) }}>{BASMALA_UTHMANI}</Text> : null}
                </View>
              ) : null}
              <Text {...arLang} style={{ color: pal.ink, fontFamily: fonts.quran, fontSize: size, lineHeight: Math.round(size * lineH), textAlign: 'justify', writingDirection: 'rtl' }}>
                {bk.idx.map((i) => {
                  const [s, a] = fromIndex(i);
                  const k = keyOf(s, a);
                  const h = hl[k];
                  const on = playing === k;
                  return (
                    <Text key={i} onPress={() => onAyah(s, a)} accessibilityRole="button" accessibilityLabel={L('Verset {s}:{a}', { s, a })} style={on ? { backgroundColor: alpha(pal.accent, 0.22), color: pal.ink } : h ? { backgroundColor: alpha(h, pal.dark ? 0.25 : 0.35) } : undefined}>
                      {rubStartAt(i) ? <Text style={{ color: pal.gold }}>{'۞ '}</Text> : null}
                      <NuraniText text={uthmaniAt(i)} surah={s} ayah={a} nurani={!!nurani} muqattaat={!!muqattaat} gold={pal.gold} ink={pal.ink} />
                      <Text style={{ color: pal.gold }}>{` \u06DD${arNum(a)} `}</Text>
                    </Text>
                  );
                })}
              </Text>
            </View>
          ))}
        </View>
        <Text style={{ color: pal.muted, textAlign: 'center', marginTop: 10, fontSize: folio, fontWeight: '700' }} accessibilityLabel={L('Page {p}', { p: page })}>
          {`${arNum(page)}`}
        </Text>
      </ScrollView>
    </View>
  );
});

function SpreadSlot({ page, frame, pal, size, lineH, chrome, hl, playing, nurani, muqattaat, onAyah }: { page: number | null; frame: MushafFrame; pal: Pal; size: number; lineH: number; chrome: number; hl: Marks['hl']; playing: string; nurani?: boolean; muqattaat?: boolean; onAyah: (s: number, a: number) => void }) {
  if (page == null) return <View style={{ width: frame.pageWidth, height: frame.pageHeight }} />;
  return <MushafPage page={page} width={frame.pageWidth} height={frame.pageHeight} pal={pal} size={size} lineH={lineH} padX={frame.padX} padBottom={16} chrome={chrome} fillCard nurani={nurani} muqattaat={muqattaat} hl={hl} playing={playing} onAyah={onAyah} />;
}

/** Mode page : les 604 pages du Mushaf de Médine (pagination Tanzil), feuilletées de droite à gauche. */
export default function Mushaf() {
  const { p: raw } = useLocalSearchParams<{ p?: string }>();
  const p0 = Math.min(TOTAL_PAGES, Math.max(1, parseInt(raw ?? '1', 10) || 1));
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height: winH } = useWindowDimensions();
  const [pr] = useShared(readerPrefs);
  const pal = readerPalette(pr.theme);
  const [m] = useShared(marks);
  const [k, setK] = useShared(khatmaStore);
  const [page, setPage] = useState(p0);
  const [h, setH] = useState(0);
  const [settings, setSettings] = useState(false);
  const list = useRef<FlatList<number>>(null);
  useReaderKeepAwake(pr.keepAwake);
  const rec = useGlobalRecitation();
  const [ab, setAb] = useState<{ s: number; a: number } | null>(null);
  const playing = rec.step ? keyOf(rec.step.s, rec.step.a) : '';
  const spreadOn = pr.mushafSpread && mushafSpreadAvailable(width, winH);
  const frame = useMemo(() => mushafFrame({ width, height: h || winH, spread: spreadOn }), [width, h, winH, spreadOn]);
  const size = mushafBodySize(pr.arSize, width, h || winH, frame);
  const chrome = frame.phone ? 1 : Math.max(1, frame.fontScale);
  const [pageStart, pageEnd] = pageRange(page);
  const ready = useSurahSpan(fromIndex(pageStart)[0], fromIndex(pageEnd - 1)[0]);
  useEffect(() => {
    const near = spreadOn ? [page - 2, page - 1, page + 1, page + 2] : [page - 1, page + 1];
    for (const q of near) {
      if (q < 1 || q > TOTAL_PAGES) continue;
      const [a, b] = pageRange(q);
      for (let s = fromIndex(a)[0]; s <= fromIndex(b - 1)[0]; s++) preloadSurahUthmani(s);
    }
  }, [page, spreadOn]);
  const today = dayKey();
  const kst = k && !k.finished ? khatmaStatus(k, today) : null;

  // lecture continue (réglage « Lecture continue ») : enchaîne le juz’ suivant
  const nextJuz = (q: { s: number; a: number }[]) => {
    const last = q[q.length - 1];
    if (!last || !readerPrefs.get().autoNext) return null;
    const i = gIndex(last.s, last.a) + 1;
    if (i >= 6236) return null;
    const end = juzRange(juzOfIndex(i))[1];
    const v: [number, number][] = [];
    for (let x = i; x < end; x++) v.push(fromIndex(x));
    return v.length ? buildQueue(v) : null;
  };
  // lecture : de ce verset jusqu’à la fin du juz’ (la page suit)
  const playFrom = (i: number) => {
    const end = juzRange(juzOfIndex(i))[1];
    const v: [number, number][] = [];
    for (let x = i; x < end; x++) v.push(fromIndex(x));
    rec.start(buildQueue(v), 0, false, { next: nextJuz });
  };
  const flow = useAyahFlow(pal, (t) => playFrom(gIndex(t.s, t.a)), (t) => setAb({ s: t.s, a: t.a }));
  const listIndexOf = useCallback((q: number) => (spreadOn ? mushafSpreadIndex(q) : q - 1), [spreadOn]);
  const goPage = useCallback(
    (q: number, animated = true) => {
      const t = Math.min(TOTAL_PAGES, Math.max(1, q));
      try {
        list.current?.scrollToIndex({ index: listIndexOf(t), animated });
      } catch {}
      setPage(t);
    },
    [listIndexOf],
  );
  // suivi de la récitation d’une page à l’autre
  const followPage = rec.step && pr.follow ? pageOf(rec.step.s, rec.step.a) : null;
  useEffect(() => {
    if (followPage == null || followPage === page) return;
    const t = Math.min(TOTAL_PAGES, Math.max(1, followPage));
    try {
      list.current?.scrollToIndex({ index: listIndexOf(t), animated: true });
    } catch {}
    const id = setTimeout(() => setPage(t), 0);
    return () => clearTimeout(id);
  }, [followPage, page, listIndexOf]);
  // dernière lecture + progression : arriver sur la page p = pages < p lues
  useEffect(() => {
    const t = setTimeout(() => {
      const [s, a] = fromIndex(pageRange(page)[0]);
      recordRead(s, a, 'page', { page, pageDone: page - 1 });
    }, 900);
    return () => clearTimeout(t);
  }, [page]);

  const onViewable = useCallback(
    ({ viewableItems }: { viewableItems: { item: unknown; isViewable: boolean }[] }) => {
      const v = viewableItems.find((x) => x.isViewable);
      if (!v || typeof v.item !== 'number') return;
      if (!spreadOn) {
        setPage(v.item);
        return;
      }
      const pair = mushafSpreadPages(v.item);
      setPage(pair.right ?? pair.left ?? v.item);
    },
    [spreadOn],
  );

  const [s0] = fromIndex(pageRange(page)[0]);
  const pageDoneInKhatma = kst ? page - k!.from + 1 <= k!.done : false;
  const openAyah = useCallback((s: number, a: number) => flow.open({ s, a, ar: uthmaniAt(gIndex(s, a)) }), [flow]);
  const renderItem = useCallback(
    ({ item }: { item: number }) => {
      if (!frame.spread) {
        return (
          <View style={{ width, height: h, alignItems: 'center', justifyContent: frame.phone ? 'flex-start' : 'center', paddingBottom: frame.phone ? 0 : frame.bottomReserve }}>
            <MushafPage page={item} width={frame.pageWidth} height={frame.pageHeight} pal={pal} size={size} lineH={pr.lineH} padX={frame.padX} padBottom={frame.phone ? 140 : 16} chrome={chrome} fillCard={!frame.phone} nurani={pr.nurani} muqattaat={pr.muqattaat} hl={m.hl} playing={playing} onAyah={openAyah} />
          </View>
        );
      }
      const pair = mushafSpreadPages(item === 1 ? 1 : item);
      return (
        <View style={{ width, height: h, alignItems: 'center', justifyContent: 'center', paddingBottom: frame.bottomReserve }}>
          <View style={{ flexDirection: 'row', gap: frame.gap }}>
            <SpreadSlot page={pair.left} frame={frame} pal={pal} size={size} lineH={pr.lineH} chrome={chrome} hl={m.hl} playing={playing} nurani={pr.nurani} muqattaat={pr.muqattaat} onAyah={openAyah} />
            <SpreadSlot page={pair.right} frame={frame} pal={pal} size={size} lineH={pr.lineH} chrome={chrome} hl={m.hl} playing={playing} nurani={pr.nurani} muqattaat={pr.muqattaat} onAyah={openAyah} />
          </View>
        </View>
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, h, pal.bg, size, pr.lineH, pr.nurani, pr.muqattaat, m.hl, playing, frame, chrome, openAyah],
  );

  const data = spreadOn ? MUSHAF_SPREAD_STARTS : PAGES;
  const step = spreadOn ? 2 : 1;

  return (
    <View style={{ flex: 1, backgroundColor: pal.bg }}>
      <Stack.Screen
        options={{
          title: L('{s} · p. {p}', { s: SURAHS[s0 - 1][2], p: page }),
          headerStyle: { backgroundColor: pal.bg },
          headerTintColor: pal.ink,
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 4 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={L("Mode verset par verset")} accessibilityHint={L("Mode verset par verset")} hitSlop={8} onPress={() => router.push({ pathname: '/quran/[n]', params: { n: String(s0), a: String(fromIndex(pageRange(page)[0])[1]) } })} style={{ minHeight: 44, padding: 8 }}>
                <Ionicons name="list-outline" size={22} color={pal.ink} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={L("Réglages d’affichage")} accessibilityHint={L("Réglages d’affichage")} hitSlop={8} onPress={() => setSettings(true)} style={{ minHeight: 44, padding: 8 }}>
                <Ionicons name="text-outline" size={22} color={pal.ink} />
              </Pressable>
            </View>
          ),
        }}
      />
      <View style={{ flex: 1 }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      {!ready || !h ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={pal.accent} />
        </View>
      ) : (
        <FlatList
          key={spreadOn ? 'spread' : 'single'}
          ref={list}
          data={data}
          horizontal
          inverted
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(x) => String(x)}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          initialScrollIndex={spreadOn ? mushafSpreadIndex(page) : page - 1}
          initialNumToRender={1}
          maxToRenderPerBatch={1}
          windowSize={3}
          removeClippedSubviews
          updateCellsBatchingPeriod={50}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          onViewableItemsChanged={onViewable}
          renderItem={renderItem}
          extraData={renderItem}
        />
      )}
      </View>
      {rec.pos < 0 ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 10), alignItems: 'center' }} pointerEvents="box-none">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: pal.card, borderRadius: 24, borderWidth: 1, borderColor: pal.line, padding: 6 }}>
            <QBtn icon="chevron-back" a11y="Page suivante" onPress={() => goPage(page + step)} pal={pal} disabled={page >= TOTAL_PAGES} />
            <QBtn solid icon="play" label="Écouter la page" onPress={() => playFrom(pageRange(page)[0])} pal={pal} />
            {kst ? (
              <QBtn
                icon={pageDoneInKhatma ? 'checkmark-done' : 'checkmark'}
                label={pageDoneInKhatma ? 'Lue' : 'Page lue'}
                active={pageDoneInKhatma}
                onPress={() => {
                  if (!k) return;
                  setK(markPage(k, page, today));
                  logPageRead(page);
                }}
                pal={pal}
              />
            ) : null}
            <QBtn icon="chevron-forward" a11y="Page précédente" onPress={() => goPage(page - step)} pal={pal} disabled={page <= 1} />
          </View>
          {kst?.today ? <Text style={{ color: pal.muted, fontSize: 11, marginTop: 6, backgroundColor: alpha(pal.bg, 0.8), paddingHorizontal: 8, borderRadius: 8 }}>{L('Wird du jour : p. {a}–{b} · khatma {p} %', { a: kst.today.from, b: kst.today.to, p: Math.round(kst.progress * 100) })}</Text> : null}
        </View>
      ) : null}
      <AudioBar rec={rec} pal={pal} extra={L('Page {p}', { p: page })} onAB={() => setAb(rec.step ? { s: rec.step.s, a: rec.step.a } : null)} />
      {ab ? <ABSheet visible onClose={() => setAb(null)} s={ab.s} a={ab.a} pal={pal} start={(q, pos, loop) => rec.start(q, pos, loop)} /> : null}
      <ReaderSettings visible={settings} onClose={() => setSettings(false)} pal={pal} />
      {flow.sheets}
    </View>
  );
}
