import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { AudioPlayer } from '@/components/AudioPlayer';
import { PatternBg } from '@/components/zikru/Pattern';
import { SkyArc } from '@/components/zikru/SkyArc';
import { dayKey as dk, useGrowth } from '@/lib/growth';
import { formatHijri } from '@/lib/hijri';
import { AR_NAMES, computeDay, countdownClock, hhmm, METHODS, prayerClockTick, withStates, type PrayerKey, type PrayerState } from '@/lib/prayer';
import { examplePlaceMark } from '@/lib/release-content';
import { useSettings } from '@/lib/settings';
import { Button, Ionicons, Screen, Spacer } from '@/ui/kit';
import { Arabic, LCard, LMuted, LTitle } from '@/ui/light';
import { tapHaptic, useLayout } from '@/ui/ds';
import { alpha, brand as b } from '@/ui/theme';
import { UI_LOCALE, uiLangOf } from '@/lib/i18n';
import { L } from '@/lib/l10n';
const ICONS: Record<PrayerKey, string> = { fajr: 'partly-sunny', sunrise: 'sunny', dhuhr: 'sunny', asr: 'partly-sunny', maghrib: 'cloudy-night', isha: 'moon' };

export default function Prayers() {
  const { s, t: tr } = useSettings();
  const g = useGrowth();
  const router = useRouter();
  const { tablet } = useLayout({ inTabs: true });
  const [now, setNow] = useState(() => new Date());
  const [showGrid, setShowGrid] = useState(false);
  const { rows, next, list } = useMemo(() => {
    const today = computeDay(now, s.place, s.method, s.madhab, s.prayer);
    const tomorrow = computeDay(new Date(now.getTime() + 86400000), s.place, s.method, s.madhab, s.prayer);
    return { ...withStates(today, now, tomorrow[0].time), list: today };
  }, [now, s.place, s.method, s.madhab, s.prayer]);
  const leftMs = next.time.getTime() - now.getTime();
  const tickMs = prayerClockTick(leftMs);
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), tickMs);
    return () => clearInterval(id);
  }, [tickMs]);

  let greg = now.toDateString();
  try {
    greg = now.toLocaleDateString(UI_LOCALE[uiLangOf(s.lang)], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  } catch {}
  const prayedToday = g.prayed[dk(now)] ?? [];
  const names = Object.fromEntries(list.map((p) => [p.key, tr[p.key]])) as Record<PrayerKey, string>;
  const stateLabel: Record<PrayerState, string> = { past: tr.past, current: tr.current, next: tr.next_prayer, upcoming: tr.upcoming };
  const fard = rows.filter((r) => r.key !== 'sunrise');
  const doneCount = fard.filter((r) => prayedToday.includes(r.key)).length;

  return (
    <Screen padded={false} bg={b.cream}>
      <PatternBg style={{ padding: 20, paddingBottom: 26 }}>
        <Text style={{ color: b.gold, fontSize: 12, fontWeight: '800', letterSpacing: 1.4 }}>{tr.next_prayer.toUpperCase()}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View>
            <Text maxFontSizeMultiplier={2} style={{ color: b.heroText, fontSize: 34, fontWeight: '800', letterSpacing: -0.5 }}>{tr[next.key]}</Text>
            <Arabic size={24} style={{ color: b.gold, textAlign: 'left', lineHeight: 38 }}>
              {AR_NAMES[next.key]}
            </Arabic>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text maxFontSizeMultiplier={1.8} style={{ color: b.heroText, fontSize: 34, fontWeight: '300', fontVariant: ['tabular-nums'] }}>{hhmm(next.time, s.place.tz)}</Text>
            <Text style={{ color: '#E2C171', fontWeight: '800', fontSize: 16, fontVariant: ['tabular-nums'] }}>
              {tr.in} {countdownClock(leftMs)}
            </Text>
          </View>
        </View>
        <Text style={{ color: b.heroMuted, marginTop: 10, fontSize: 13 }}>
          {greg} · <Text style={{ color: b.gold }}>{formatHijri(now, uiLangOf(s.lang), s.hijriOffset)}</Text> · {s.place.label}
          {examplePlaceMark(s.place.source)}
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {[
            { icon: 'compass-outline' as const, label: tr.tab_qibla, href: '/qibla' as const },
            { icon: 'location-outline' as const, label: tr.location, href: '/settings' as const },
          ].map((x) => (
            <Pressable
              key={x.href}
              accessibilityRole="button"
              accessibilityLabel={x.label}
              onPress={() => {
                tapHaptic('select');
                router.push(x.href);
              }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: alpha('#FFFFFF', pressed ? 0.2 : 0.12) })}
            >
              <Ionicons name={x.icon} size={16} color={b.gold} />
              <Text style={{ color: b.heroText, fontWeight: '700' }}>{x.label}</Text>
            </Pressable>
          ))}
        </View>
      </PatternBg>

      <View style={{ padding: 16, width: '100%', maxWidth: tablet ? 820 : undefined, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: !showGrid }} onPress={() => setShowGrid(false)} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 16, backgroundColor: !showGrid ? b.greenTint : b.paper }}>
            <Text style={{ color: b.ink, fontWeight: '800' }}>{L('Arc')}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: showGrid }} onPress={() => setShowGrid(true)} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 16, backgroundColor: showGrid ? b.greenTint : b.paper }}>
            <Text style={{ color: b.ink, fontWeight: '800' }}>{L('Grille')}</Text>
          </Pressable>
        </View>
        {showGrid ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {rows.map((p) => {
              const hi = p.state === 'current' || p.state === 'next';
              return (
                <View
                  key={p.key}
                  accessible
                  accessibilityLabel={`${tr[p.key]}, ${hhmm(p.time, s.place.tz)}, ${stateLabel[p.state]}`}
                  style={{ width: '31%', flexGrow: 1, minHeight: 72, borderRadius: 14, padding: 10, alignItems: 'center', backgroundColor: hi ? b.gold : b.paper, borderWidth: 1, borderColor: hi ? b.goldDeep : b.line }}
                >
                  <Ionicons name={ICONS[p.key] as 'sunny'} size={18} color={hi ? '#13261F' : b.goldDeep} />
                  <Text maxFontSizeMultiplier={2} numberOfLines={2} style={{ color: hi ? '#13261F' : b.ink, fontWeight: '800', marginTop: 4, textAlign: 'center' }}>{tr[p.key]}</Text>
                  <Text maxFontSizeMultiplier={2} style={{ color: hi ? '#13261F' : b.ink, fontVariant: ['tabular-nums'] }}>{hhmm(p.time, s.place.tz)}</Text>
                </View>
              );
            })}
          </View>
        ) : (
          <SkyArc list={list} now={now} names={names} tz={s.place.tz} />
        )}
        {Platform.OS === 'web' ? (
          <Text style={{ color: b.inkMuted, fontSize: 13, marginTop: 12, lineHeight: 19 }}>
            {L('L’adhan automatique dépend du navigateur : il peut être bloqué tant que la page n’a pas été ouverte par un geste. Le bouton d’écoute, lui, joue la voix choisie.')}
          </Text>
        ) : null}
        <Spacer h={16} />
        <LCard>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <LTitle>Horaires du jour</LTitle>
            <Text style={{ color: b.green, fontWeight: '800' }}>{doneCount}/5 priées</Text>
          </View>
          {rows.map((p, i) => {
            const isSun = p.key === 'sunrise';
            const done = prayedToday.includes(p.key);
            const hi = p.state === 'current' || p.state === 'next';
            return (
              <View
                key={p.key}
                accessible={isSun}
                accessibilityLabel={`${tr[p.key]}, ${hhmm(p.time, s.place.tz)}, ${stateLabel[p.state]}`}
                style={{ flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: 10, borderRadius: 12, marginTop: i ? 4 : 0, backgroundColor: isSun ? b.goldSoft : hi ? b.greenTint : 'transparent' }}
              >
                {isSun ? (
                  <View style={{ width: 44, alignItems: 'center' }}>
                    <Ionicons name="sunny" size={22} color={b.goldDeep} />
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: done }} aria-checked={done}
                    accessibilityLabel={`${tr[p.key]} ${hhmm(p.time, s.place.tz)} — ${done ? L('priée') : L('marquer comme priée')}`}
                    onPress={() => {
                      tapHaptic(done ? 'light' : 'success');
                      g.togglePrayed(p.key);
                    }}
                    style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={done ? b.wirdGreen : b.inkMuted} />
                  </Pressable>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={{ color: b.ink, fontSize: 16, fontWeight: hi ? '800' : '600' }}>{tr[p.key]}</Text>
                  {'source' in p && p.source === 'mosque' ? <Text style={{ color: b.inkMuted, fontSize: 12, fontWeight: '600' }}>{L('Horaire de ma mosquée')}</Text> : null}
                  {p.state === 'current' ? <Text style={{ color: b.wirdGreen, fontSize: 12, fontWeight: '700' }}>{tr.current}</Text> : p.state === 'next' ? <Text style={{ color: b.goldDeep, fontSize: 12, fontWeight: '700' }}>{tr.next_prayer}</Text> : null}
                </View>
                <Arabic size={18} style={{ color: b.goldDeep, marginRight: 12, lineHeight: 30 }}>
                  {AR_NAMES[p.key]}
                </Arabic>
                <Text style={{ color: b.ink, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{hhmm(p.time, s.place.tz)}</Text>
              </View>
            );
          })}
          <LMuted style={{ marginTop: 8 }}>Touchez le cercle pour cocher une prière accomplie (enregistré sur cet appareil).</LMuted>
        </LCard>
        <LMuted>
          {s.prayer?.mosque?.enabled ? `${L('Horaires de ma mosquée')}${s.prayer.mosque.name ? ` (${s.prayer.mosque.name})` : ''} · ` : ''}
          {METHODS[s.method]} · {s.madhab === 'hanafi' ? tr.hanafi : tr.shafi} · {tr.offline_ready}
        </LMuted>
        <LMuted style={{ marginTop: 4 }}>{L('Horaires calculés : vérifie avec ta mosquée locale.')}</LMuted>
        <LMuted style={{ marginTop: 4 }}>{L('Les heures sont affichées dans le fuseau de la ville choisie.')}</LMuted>
        <Button title={L('Ajuster les horaires')} variant="secondary" icon="options-outline" onPress={() => router.push('/settings')} />
        <Spacer h={16} />
        <AudioPlayer />
        <Spacer />
        <Button title={tr.sources_title} variant="secondary" icon="library-outline" onPress={() => router.push('/sources')} />
      </View>
    </Screen>
  );
}
