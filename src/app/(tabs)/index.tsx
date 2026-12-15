import { useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RamadanBanner } from '@/components/ramadan-banner';
import { SkyArc } from '@/components/zikru/SkyArc';
import { dayKey, useGrowth } from '@/lib/growth';
import { formatHijri } from '@/lib/hijri';
import { AR_NAMES, computeDay, countdownClock, hhmm, prayerClockTick, withStates, type PrayerKey } from '@/lib/prayer';
import { useSettings } from '@/lib/settings';
import { afterInteractive } from '@/lib/startup-defer';
import { logStartupOnce, markStartup } from '@/lib/startup-timing';
import { Container, FadeIn, tapHaptic, useLayout } from '@/ui/ds';
import { Ionicons, type IconName } from '@/ui/kit';
import { Arabic } from '@/ui/light';
import { alpha, brand as b, glassHairline, glassSolidColor, isGlass } from '@/ui/theme';
import { UI_LOCALE } from '@/lib/i18n';
import { L } from '@/lib/l10n';

const FARD: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

type RestProps = { hero: ReactNode; wide: boolean };
type RestModule = { HomeDeferred: ComponentType<RestProps> };

/** Accueil : la carte de prière et le Ramadan d’abord. Le reste arrive après la première peinture. */
export default function Home() {
  const { s, t: tr } = useSettings();
  const g = useGrowth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { tablet, wide } = useLayout({ inTabs: true });
  const [now, setNow] = useState(() => new Date());
  const [rest, setRest] = useState<RestModule | null>(null);

  useEffect(() => {
    markStartup('interactive');
    logStartupOnce();
  }, []);
  useEffect(() => {
    let cancel = false;
    const stop = afterInteractive(() => {
      void import('@/components/home/HomeDeferred').then((m) => {
        if (!cancel) setRest(m);
      });
    });
    return () => {
      cancel = true;
      stop();
    };
  }, []);

  const { next, list } = useMemo(() => {
    const today = computeDay(now, s.place, s.method, s.madhab, s.prayer);
    const tomorrow = computeDay(new Date(now.getTime() + 86400000), s.place, s.method, s.madhab, s.prayer);
    return { next: withStates(today, now, tomorrow[0].time).next, list: today };
  }, [now, s.place, s.method, s.madhab, s.prayer]);
  const leftMs = next.time.getTime() - now.getTime();
  const tickMs = prayerClockTick(leftMs);
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), tickMs);
    return () => clearInterval(id);
  }, [tickMs]);

  let greg = now.toDateString();
  try {
    greg = now.toLocaleDateString(UI_LOCALE[s.lang], { weekday: 'long', day: 'numeric', month: 'long' });
  } catch {
    /* locale inconnue : la date brute suffit */
  }
  const hijri = formatHijri(now, s.lang, s.hijriOffset);
  const prayedToday = g.prayed[dayKey(now)] ?? [];
  const names = Object.fromEntries(list.map((p) => [p.key, tr[p.key]])) as Record<PrayerKey, string>;
  const greet = now.getHours() < 17 ? tr.greet_morning : tr.greet_evening;
  const go = (h: Href) => () => {
    tapHaptic('select');
    router.push(h);
  };

  const hero = (
    <FadeIn>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tr.next_prayer} : ${tr[next.key]} ${hhmm(next.time)}, ${tr.in} ${countdownClock(leftMs)}`} accessibilityHint={`${tr.next_prayer} : ${tr[next.key]} ${hhmm(next.time)}, ${tr.in} ${countdownClock(leftMs)}`}
        onPress={go('/prayers')}
        style={({ pressed }) => ({ backgroundColor: b.hero, borderRadius: 24, overflow: 'hidden', transform: [{ scale: pressed ? 0.99 : 1 }] })}
      >
        <View style={{ padding: 18, paddingBottom: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: b.gold, fontSize: 11, fontWeight: '800', letterSpacing: 1.4 }}>{tr.next_prayer.toUpperCase()}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 2, flexWrap: 'wrap' }}>
                <Text maxFontSizeMultiplier={2} style={{ color: b.heroText, fontSize: 30, fontWeight: '800', letterSpacing: -0.5, flexShrink: 1 }}>{tr[next.key]}</Text>
                <Arabic size={22} style={{ color: b.gold, textAlign: 'left', lineHeight: 34 }}>
                  {AR_NAMES[next.key]}
                </Arabic>
              </View>
              <Text style={{ color: b.heroMuted, fontSize: 14 }}>
                <Ionicons name="location-outline" size={13} color={b.heroMuted} /> {s.place.label}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
              <Text maxFontSizeMultiplier={1.8} style={{ color: b.heroText, fontSize: 34, fontWeight: '300', fontVariant: ['tabular-nums'] }}>{hhmm(next.time)}</Text>
              <View style={{ backgroundColor: alpha(b.gold, 0.18), borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Text style={{ color: '#E2C171', fontWeight: '800', fontSize: 16, fontVariant: ['tabular-nums'] }}>
                  {tr.in} {"\u2066" + countdownClock(leftMs) + "\u2069"}
                </Text>
              </View>
            </View>
          </View>
        </View>
        <View style={{ paddingHorizontal: 12 }}>
          <SkyArc list={list} now={now} names={names} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 14 }}>
          {FARD.map((k) => {
            const done = prayedToday.includes(k);
            const isNext = next.key === k;
            return (
              <View key={k} accessible accessibilityLabel={`${tr[k]}, ${done ? L('priée') : isNext ? tr.next_prayer : ''}`} style={{ alignItems: 'center', gap: 4, minWidth: 48 }}>
                <View
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 13,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: done ? b.gold : 'transparent',
                    borderWidth: 1.5,
                    borderColor: done ? b.gold : isNext ? b.gold : alpha('#FFFFFF', 0.35),
                  }}
                >
                  {done ? <Ionicons name="checkmark" size={15} color={b.greenDeep} /> : null}
                </View>
                <Text style={{ color: isNext ? b.gold : b.heroMuted, fontSize: 12, fontWeight: isNext ? '800' : '600' }}>{tr[k]}</Text>
              </View>
            );
          })}
        </View>
      </Pressable>
    </FadeIn>
  );

  const Rest = rest?.HomeDeferred;

  return (
    <View style={{ flex: 1, backgroundColor: b.cream }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 40 + insets.bottom }}>
        <Container max={wide ? 1180 : 760} style={{ paddingHorizontal: tablet ? 28 : 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: b.inkMuted, fontSize: 13, fontWeight: '600' }} numberOfLines={2} maxFontSizeMultiplier={1.4}>
                {greg} · {hijri}
              </Text>
              <Text accessibilityRole="header" style={{ color: b.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.5 }}>
                {greet} <Text style={{ color: b.goldDeep }}>·</Text> <Text style={{ fontFamily: 'Amiri_400Regular', fontWeight: '400', color: b.green }}>السلام عليكم</Text>
              </Text>
            </View>
            <RoundBtn icon="search" label={tr.search} onPress={go('/search')} />
            <RoundBtn icon="settings-outline" label={tr.settings_title} onPress={go('/settings')} />
          </View>
          <RamadanBanner />
          {Rest ? <Rest hero={hero} wide={wide} /> : hero}
        </Container>
      </ScrollView>
    </View>
  );
}

function RoundBtn({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }): ReactNode {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label} accessibilityHint={label}
      onPress={onPress}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: isGlass() ? glassSolidColor() : b.paper, borderWidth: StyleSheet.hairlineWidth, borderColor: isGlass() ? glassHairline() : b.line, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}
    >
      <Ionicons name={icon} size={20} color={b.ink} />
    </Pressable>
  );
}
