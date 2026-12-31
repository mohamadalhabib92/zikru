import { useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { useData } from '@/lib/data';
import { adhkarFor, MOMENT_LABEL, momentAt } from '@/lib/adhkar';
import { computeDay } from '@/lib/prayer';
import { useSettings } from '@/lib/settings';
import { loadJSON, usePersistentState } from '@/lib/storage';
import { DEFAULT_HOME_LAYOUT, moveHomeBlock, normalizeHomeLayout, toggleHomeBlock, visibleHomeBlocks, type HomeBlockId, type HomeLayout } from '@/lib/home-layout';
import { resolveTijaniVisible } from '@/lib/tijani-visibility';
import { FadeIn, tapHaptic } from '@/ui/ds';
import { Ionicons } from '@/ui/kit';
import { brand as b } from '@/ui/theme';
import { L } from '@/lib/l10n';

const BLOCK_TITLE: Record<HomeBlockId, string> = {
  prayer: 'Prochaine prière',
  dhikr: 'Reprendre mon dhikr',
  adhkar: 'Adhkar du moment',
  circle: 'Mon cercle',
};

/**
 * Suite de l’accueil : quatre blocs au plus, après la première peinture.
 * Le reste des anciens raccourcis est dans Lire et Plus.
 */
export function HomeDeferred({ hero }: { hero: ReactNode; wide: boolean }) {
  const { s, set } = useSettings();
  const { tasbih, content } = useData();
  const router = useRouter();
  const [layoutRaw, setLayout] = usePersistentState<HomeLayout>('home-blocks-v1', DEFAULT_HOME_LAYOUT);
  const layout = normalizeHomeLayout(layoutRaw);
  const [editing, setEditing] = useState(false);
  const [tijaniDone, setTijaniDone] = useState<unknown>(null);

  useEffect(() => {
    let alive = true;
    void loadJSON('tijani-done', {}).then((done) => {
      if (!alive) return;
      setTijaniDone(done);
      if (s.tijaniVisible == null && resolveTijaniVisible(undefined, done)) set({ tijaniVisible: true });
    });
    return () => {
      alive = false;
    };
  }, [s.tijaniVisible, set]);

  const now = useMemo(() => new Date(), []);
  const times = useMemo(() => {
    const day = computeDay(now, s.place, s.method, s.madhab, s.prayer);
    return Object.fromEntries(day.map((p) => [p.key, p.time])) as { fajr?: Date; asr?: Date; isha?: Date };
  }, [now, s.place, s.method, s.madhab, s.prayer]);
  const moment = momentAt(now, times);
  const adhkar = adhkarFor(moment === 'soir' || moment === 'matin' ? moment : moment === 'sommeil' ? 'soir' : 'matin');
  const adhkarMoment = moment === 'soir' || moment === 'sommeil' ? 'soir' : 'matin';
  const current = content.find((c) => c.id === tasbih.dhikrId);
  const go = (h: Href) => () => {
    tapHaptic('select');
    router.push(h);
  };

  const blocks: Record<HomeBlockId, ReactNode> = {
    prayer: hero,
    dhikr: (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${L('Reprendre mon dhikr')}. ${current?.transliteration ?? ''} ${tasbih.count}`}
        onPress={go('/tasbih')}
        style={({ pressed }) => ({ backgroundColor: b.paper, borderRadius: 20, padding: 16, minHeight: 72, opacity: pressed ? 0.9 : 1 })}
      >
        <Text style={{ color: b.inkMuted, fontWeight: '700', fontSize: 13 }}>{L('Reprendre mon dhikr')}</Text>
        <Text style={{ color: b.ink, fontWeight: '800', fontSize: 22, marginTop: 4 }}>{current?.transliteration ?? L('Tasbih')}</Text>
        <Text style={{ color: b.green, fontWeight: '800', fontSize: 28, marginTop: 4 }}>{tasbih.count}{tasbih.target ? ` / ${tasbih.target}` : ''}</Text>
      </Pressable>
    ),
    adhkar: (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={L(MOMENT_LABEL[adhkarMoment])}
        onPress={go({ pathname: '/adhkar', params: { m: adhkarMoment } })}
        style={({ pressed }) => ({ backgroundColor: b.paper, borderRadius: 20, padding: 16, minHeight: 72, opacity: pressed ? 0.9 : 1 })}
      >
        <Text style={{ color: b.inkMuted, fontWeight: '700', fontSize: 13 }}>{L('Adhkar du moment')}</Text>
        <Text style={{ color: b.ink, fontWeight: '800', fontSize: 20, marginTop: 4 }}>{L(MOMENT_LABEL[adhkarMoment])}</Text>
        <Text style={{ color: b.inkMuted, marginTop: 4 }}>{L('{n} invocations', { n: adhkar.length })}</Text>
      </Pressable>
    ),
    circle: (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={L('Mon cercle')}
        onPress={go('/community')}
        style={({ pressed }) => ({ backgroundColor: b.paper, borderRadius: 20, padding: 16, minHeight: 72, opacity: pressed ? 0.9 : 1 })}
      >
        <Text style={{ color: b.inkMuted, fontWeight: '700', fontSize: 13 }}>{L('Mon cercle')}</Text>
        <Text style={{ color: b.ink, fontWeight: '800', fontSize: 20, marginTop: 4 }}>{L('Inviter un proche')}</Text>
      </Pressable>
    ),
  };

  const shown = visibleHomeBlocks(layout);

  return (
    <View style={{ gap: 12 }}>
      {shown.map((id) => (
        <FadeIn key={id}>{blocks[id]}</FadeIn>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={L('Organiser l’accueil')}
        onPress={() => setEditing((v) => !v)}
        style={{ minHeight: 48, justifyContent: 'center' }}
      >
        <Text style={{ color: b.teal, fontWeight: '800' }}>{editing ? L('Terminer') : L('Organiser l’accueil')}</Text>
      </Pressable>
      {editing
        ? layout.order.map((id) => (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 }}>
              <Text style={{ flex: 1, color: b.ink, fontWeight: '700' }}>{L(BLOCK_TITLE[id])}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={L('Monter')} onPress={() => setLayout(moveHomeBlock(layout, id, -1))} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="chevron-up" size={22} color={b.ink} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={L('Descendre')} onPress={() => setLayout(moveHomeBlock(layout, id, 1))} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="chevron-down" size={22} color={b.ink} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={layout.hidden.includes(id) ? L('Afficher') : L('Masquer')}
                onPress={() => setLayout(toggleHomeBlock(layout, id))}
                style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 }}
              >
                <Text style={{ color: b.green, fontWeight: '800' }}>{layout.hidden.includes(id) ? L('Afficher') : L('Masquer')}</Text>
              </Pressable>
            </View>
          ))
        : null}
      {resolveTijaniVisible(s.tijaniVisible, tijaniDone) ? (
        <Pressable accessibilityRole="button" accessibilityLabel={L('Tariqa Tijaniyya')} onPress={go('/tijani')} style={{ minHeight: 48, justifyContent: 'center' }}>
          <Text style={{ color: b.inkMuted }}>{L('Tariqa Tijaniyya')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
