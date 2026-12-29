import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Image, Platform, ScrollView, View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pickableLangs, type Lang } from '@/lib/i18n';
import { privacyText } from '@/lib/privacy-text';
import { GpsHint } from '@/components/GpsHint';
import { readGpsPlace } from '@/lib/location';
import type { GpsFailure } from '@/lib/gps-hint';
import { CITIES, METHODS, type MethodKey } from '@/lib/prayer';
import { openAppSettings, remindersSupported, requestReminderPermission } from '@/lib/reminders';
import { useSettings } from '@/lib/settings';
import { useRamadan } from '@/lib/ramadan-store';
import { ONBOARDING_PRIMARY_LANGS, ONBOARDING_STEPS } from '@/lib/onboarding-gate';
import { useOnboardingGate } from '@/lib/use-onboarding-gate';
import { logStartupOnce, markStartup } from '@/lib/startup-timing';
import { Container, FadeIn, IconBadge, tapHaptic } from '@/ui/ds';
import { Button, Ionicons, Toggle, type IconName } from '@/ui/kit';
import { PatternBg } from '@/components/zikru/Pattern';
import { brand as b } from '@/ui/theme';
import { L } from '@/lib/l10n';

const PRIMARY = new Set<string>(ONBOARDING_PRIMARY_LANGS);

function Option({ active, title, sub, onPress }: { active: boolean; title: string; sub?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      aria-checked={active}
      onPress={() => {
        tapHaptic('select');
        onPress();
      }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 1.5, borderColor: active ? b.green : b.line, backgroundColor: active ? b.greenTint : b.paper, opacity: pressed ? 0.9 : 1 })}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: b.ink, fontWeight: '700', fontSize: 16 }}>{title}</Text>
        {sub ? <Text style={{ color: b.inkMuted, fontSize: 13 }}>{sub}</Text> : null}
      </View>
      <Ionicons name={active ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={active ? b.green : b.line} />
    </Pressable>
  );
}

function Title({ icon, title, sub }: { icon: IconName; title: string; sub?: string }) {
  return (
    <View style={{ alignItems: 'center', marginBottom: 16, gap: 8 }}>
      <IconBadge icon={icon} color={b.goldDeep} size={52} />
      <Text accessibilityRole="header" style={{ color: b.ink, fontSize: 24, fontWeight: '800', textAlign: 'center', letterSpacing: -0.4 }}>
        {title}
      </Text>
      {sub ? <Text style={{ color: b.inkMuted, fontSize: 15, textAlign: 'center', lineHeight: 21 }}>{sub}</Text> : null}
    </View>
  );
}

/**
 * Accueil guidé en 3 étapes (langue + lieu + méthode, rappels, entrée).
 * Tout est passable. Un compte déjà en place n’arrive pas ici (voir onboarding-gate).
 */
export default function Onboarding() {
  const { s, set, t: tr } = useSettings();
  const gate = useOnboardingGate();
  const { prefs, setPrefs } = useRamadan();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [gpsErr, setGpsErr] = useState<GpsFailure | null>(null);
  const [moreLangs, setMoreLangs] = useState(false);
  const [denied, setDenied] = useState(false);
  const steps = ONBOARDING_STEPS;
  const step = steps[i] ?? 'locale';
  const fastOn = prefs.notif.suhur && prefs.notif.iftar;
  const adhanOn = s.reminders && s.notif.adhan !== false;

  useEffect(() => {
    markStartup('interactive');
    logStartupOnce();
  }, []);

  const finish = (to: '/' | '/quran' | '/dhikr') => {
    tapHaptic('success');
    // Fusion : seul le drapeau change. Lieu, langue, méthode et compteurs restent.
    set({ onboarded: true });
    router.replace('/');
    if (to !== '/') setTimeout(() => router.push(to), 50);
  };
  const next = () => {
    tapHaptic('select');
    setI((x) => Math.min(x + 1, steps.length - 1));
  };

  const langs = pickableLangs(s.lang);
  const primary = langs.filter((l) => PRIMARY.has(l.code) || l.code === s.lang);
  const shown = moreLangs ? langs : primary;

  const setAdhan = async (on: boolean) => {
    if (!on) {
      set({ notif: { ...s.notif, adhan: false }, reminders: fastOn ? s.reminders : false });
      return;
    }
    if (!remindersSupported()) return;
    const ok = await requestReminderPermission();
    setDenied(!ok);
    if (!ok) return;
    set({ reminders: true, notif: { ...s.notif, adhan: true } });
  };
  const setFast = async (on: boolean) => {
    if (on && remindersSupported()) {
      const ok = await requestReminderPermission();
      setDenied(!ok);
      if (!ok) return;
      set({ reminders: true });
    }
    setPrefs((p) => ({ ...p, notif: { ...p.notif, suhur: on, iftar: on } }));
  };

  let body: ReactNode = null;
  if (step === 'locale')
    body = (
      <>
        <Title icon="language" title={tr.onb_locale_title} sub={tr.onb_locale_sub} />
        <View style={{ gap: 8 }}>
          {shown.map((l) => (
            <Option key={l.code} active={s.lang === l.code} title={l.label} sub={l.review ? tr.translation_review : undefined} onPress={() => set({ lang: l.code as Lang })} />
          ))}
        </View>
        {!moreLangs && langs.length > primary.length ? (
          <Pressable accessibilityRole="button" onPress={() => setMoreLangs(true)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: b.green, fontWeight: '700' }}>{tr.onb_more_langs}</Text>
          </Pressable>
        ) : null}
        <View style={{ height: 18 }} />
        <Button
          title={tr.use_gps}
          icon="locate-outline"
          loading={busy}
          onPress={async () => {
            setBusy(true);
            setGpsErr(null);
            const p = await readGpsPlace();
            setBusy(false);
            if (p.ok) set({ place: p.place });
            else setGpsErr(p.reason);
          }}
        />
        <GpsHint reason={gpsErr} />
        <Text style={{ color: b.inkMuted, marginTop: 8, textAlign: 'center', fontSize: 13 }}>{privacyText(s.lang).location_note}</Text>
        <Text style={{ color: b.inkMuted, marginTop: 14, marginBottom: 8, fontWeight: '600' }}>{tr.choose_city}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {CITIES.map((c) => {
            const on = s.place.label === c.label && s.place.source !== 'example';
            return (
              <Pressable
                key={c.label}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                aria-checked={on}
                onPress={() => set({ place: { ...c, source: 'manual' } })}
                style={{ paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 20, borderWidth: 1, borderColor: on ? b.green : b.line, backgroundColor: on ? b.green : b.paper }}
              >
                <Text style={{ color: on ? '#fff' : b.ink, fontWeight: '600' }}>{c.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={{ color: b.ink, marginTop: 18, marginBottom: 8, fontWeight: '700' }}>{tr.onb_method_hint}</Text>
        <View style={{ gap: 8 }}>
          {(Object.keys(METHODS) as MethodKey[]).map((k) => (
            <Option key={k} active={s.method === k} title={METHODS[k]} onPress={() => set({ method: k })} />
          ))}
        </View>
      </>
    );
  else if (step === 'notify')
    body = (
      <>
        <Title icon="notifications" title={tr.onb_notif_title} sub={tr.onb_notif_sub} />
        <Text style={{ color: b.inkMuted, fontSize: 14, lineHeight: 20, marginBottom: 10, textAlign: 'center' }}>{L('Les notifications servent à vous prévenir à l’heure de la prière, sur cet appareil, sans serveur.')}</Text>
        <View style={{ backgroundColor: b.paper, borderRadius: 16, borderWidth: 1, borderColor: b.line, paddingHorizontal: 14, paddingVertical: 8 }}>
          <Toggle label={tr.onb_adhan} value={adhanOn} onChange={(v) => void setAdhan(v)} />
          <Text style={{ color: b.inkMuted, fontSize: 13, lineHeight: 18, marginBottom: 8 }}>{tr.onb_adhan_value}</Text>
          <Toggle label={tr.onb_fast} value={fastOn} onChange={(v) => void setFast(v)} />
          <Text style={{ color: b.inkMuted, fontSize: 13, lineHeight: 18, marginBottom: 4 }}>{tr.onb_fast_value}</Text>
        </View>
        {denied ? <Text style={{ color: b.inkMuted, marginTop: 12, textAlign: 'center' }}>{tr.notif_denied}</Text> : null}
        {denied ? <Button title={L('Ouvrir les Réglages')} variant="secondary" onPress={() => void openAppSettings()} /> : null}
        {Platform.OS === 'ios' ? <Text style={{ color: b.inkMuted, fontSize: 13, lineHeight: 18, marginTop: 10, textAlign: 'center' }}>{L('Sur iPhone, un mode Concentration ou le résumé programmé peut retarder l’adhan. Autorisez les notifications immédiates pour Zikru.')}</Text> : null}
      </>
    );
  else
    body = (
      <>
        <Title icon="sunny" title={tr.onb_enter_title} sub={tr.onb_enter_sub} />
        <View style={{ gap: 10 }}>
          <Button title={tr.onb_home} icon="home-outline" onPress={() => finish('/')} />
          <Button title={tr.onb_quran} icon="book-outline" variant="secondary" onPress={() => finish('/quran')} />
          <Button title={tr.onb_dhikr} icon="ellipse-outline" variant="secondary" onPress={() => finish('/dhikr')} />
          <Toggle label={L('Afficher la voie Tijaniyya')} value={s.tijaniVisible === true} onChange={(v) => set({ tijaniVisible: v })} />
          <Text style={{ color: b.inkMuted, fontSize: 13, lineHeight: 18 }}>{L('Facultatif. Sans ce choix, rien de cette voie n’apparaît.')}</Text>
        </View>
      </>
    );

  if (Platform.isTV) return <Redirect href="/tv" />;
  if (!gate.ready) {
    return (
      <View accessibilityRole="progressbar" accessibilityLabel={L('Chargement')} style={{ flex: 1, backgroundColor: b.cream, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: b.ink, fontSize: 28, fontWeight: '800' }}>Zikru</Text>
      </View>
    );
  }
  if (gate.skip) return <Redirect href="/" />;

  const last = step === 'enter';
  return (
    <View style={{ flex: 1, backgroundColor: b.cream }}>
      <PatternBg style={{ paddingTop: insets.top + 16, paddingBottom: 22, alignItems: 'center' }}>
        <Image source={require('../../assets/icon.png')} accessibilityLabel="Zikru" style={{ width: 72, height: 72, borderRadius: 18 }} />
        <Text style={{ color: b.heroText, fontSize: 20, fontWeight: '800', marginTop: 8 }}>{tr.onboarding_welcome}</Text>
        <Text style={{ color: b.heroMuted, fontSize: 14, marginTop: 2, textAlign: 'center', paddingHorizontal: 24 }}>{tr.onboarding_sub}</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 14 }} accessibilityLabel={L('Étape {a} sur {b}', { a: i + 1, b: steps.length })}>
          {steps.map((x, k) => (
            <View key={x} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: k <= i ? b.gold : 'rgba(255,255,255,0.25)' }} />
          ))}
        </View>
      </PatternBg>
      <ScrollView contentContainerStyle={{ paddingTop: 20, paddingBottom: 24 }}>
        <Container max={520} style={{ paddingHorizontal: 20 }}>
          <FadeIn key={step}>{body}</FadeIn>
        </Container>
      </ScrollView>
      <Container max={520} style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 12, gap: 8 }}>
        {last ? null : <Button title={tr.continue} icon="arrow-forward" onPress={next} />}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" disabled={i === 0} onPress={() => setI((x) => Math.max(0, x - 1))} style={{ minHeight: 44, justifyContent: 'center', opacity: i === 0 ? 0 : 1 }}>
            <Text style={{ color: b.inkMuted, fontWeight: '700' }}>{tr.back}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => finish('/')} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: b.inkMuted, fontWeight: '700' }}>{tr.skip}</Text>
          </Pressable>
        </View>
      </Container>
    </View>
  );
}
