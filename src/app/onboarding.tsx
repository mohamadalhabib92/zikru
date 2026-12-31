import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Image, Platform, ScrollView, View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pickableLangs, type Lang } from '@/lib/i18n';
import { GpsHint } from '@/components/GpsHint';
import { readGpsPlace } from '@/lib/location';
import type { GpsFailure } from '@/lib/gps-hint';
import { METHODS, type MethodKey } from '@/lib/prayer';
import { methodForRegion, placeFromCity, searchOnboardingCities } from '@/lib/onboarding-city-search';
import { openAppSettings, remindersSupported, requestReminderPermission } from '@/lib/reminders';
import { useSettings } from '@/lib/settings';
import { ONBOARDING_PRIMARY_LANGS, ONBOARDING_STEPS, permissionRequestAllowed, skipOnboardingStep } from '@/lib/onboarding-gate';
import { useOnboardingGate } from '@/lib/use-onboarding-gate';
import { logStartupOnce, markStartup } from '@/lib/startup-timing';
import { Container, FadeIn, IconBadge, tapHaptic } from '@/ui/ds';
import { Button, Field, Ionicons, type IconName } from '@/ui/kit';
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
        <Text maxFontSizeMultiplier={2} style={{ color: b.ink, fontWeight: '700', fontSize: 16 }}>{title}</Text>
        {sub ? <Text maxFontSizeMultiplier={2} style={{ color: b.inkMuted, fontSize: 13 }}>{sub}</Text> : null}
      </View>
      <Ionicons name={active ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={active ? b.green : b.line} />
    </Pressable>
  );
}

function Title({ icon, title, sub }: { icon: IconName; title: string; sub?: string }) {
  return (
    <View style={{ alignItems: 'center', marginBottom: 16, gap: 8 }}>
      <IconBadge icon={icon} color={b.goldDeep} size={52} />
      <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={{ color: b.ink, fontSize: 24, fontWeight: '800', textAlign: 'center', letterSpacing: -0.4 }}>
        {title}
      </Text>
      {sub ? <Text maxFontSizeMultiplier={2} style={{ color: b.inkMuted, fontSize: 15, textAlign: 'center', lineHeight: 21 }}>{sub}</Text> : null}
    </View>
  );
}

/**
 * Introduction en 3 étapes : langue, ville et méthode, rappels.
 * Chaque étape se passe. Aucune autorisation au lancement : seulement après un toucher.
 */
export default function Onboarding() {
  const { s, set, t: tr } = useSettings();
  const gate = useOnboardingGate();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [gpsErr, setGpsErr] = useState<GpsFailure | null>(null);
  const [moreLangs, setMoreLangs] = useState(false);
  const [query, setQuery] = useState('');
  const [methodTouched, setMethodTouched] = useState(false);
  const [denied, setDenied] = useState(false);
  const steps = ONBOARDING_STEPS;
  const step = steps[i] ?? 'lang';

  useEffect(() => {
    markStartup('interactive');
    logStartupOnce();
  }, []);

  const finish = () => {
    tapHaptic('success');
    set({ onboarded: true });
    router.replace('/');
  };
  const next = () => {
    tapHaptic('select');
    const moved = skipOnboardingStep(i);
    if (moved.done) finish();
    else setI(moved.index);
  };
  const skip = () => {
    tapHaptic('select');
    const moved = skipOnboardingStep(i);
    if (moved.done) finish();
    else setI(moved.index);
  };

  const langs = pickableLangs(s.lang);
  const primary = langs.filter((l) => PRIMARY.has(l.code));
  const beta = langs.filter((l) => !PRIMARY.has(l.code));
  const cities = searchOnboardingCities(query);

  const askGps = async () => {
    if (!permissionRequestAllowed(true)) return;
    setBusy(true);
    setGpsErr(null);
    const p = await readGpsPlace();
    setBusy(false);
    if (p.ok) set({ place: p.place });
    else setGpsErr(p.reason);
  };

  const askReminders = async () => {
    if (!permissionRequestAllowed(true)) return;
    if (!remindersSupported()) return;
    const ok = await requestReminderPermission();
    setDenied(!ok);
    if (!ok) return;
    set({ reminders: true, notif: { ...s.notif, adhan: true } });
  };

  let body: ReactNode = null;
  if (step === 'lang')
    body = (
      <>
        <Title icon="language" title={L('Votre langue')} sub={L('Le français, l’anglais et l’arabe sont prêts. Les autres langues sont en bêta.')} />
        <View style={{ gap: 8 }}>
          {primary.map((l) => (
            <Option key={l.code} active={s.lang === l.code} title={l.label} onPress={() => set({ lang: l.code as Lang })} />
          ))}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={L('Bêta — aidez-nous à relire')} onPress={() => setMoreLangs((v) => !v)} style={{ minHeight: 48, justifyContent: 'center', marginTop: 8 }}>
          <Text style={{ color: b.green, fontWeight: '700' }}>{L('Bêta — aidez-nous à relire')}</Text>
        </Pressable>
        {moreLangs ? (
          <View style={{ gap: 8 }}>
            {beta.map((l) => (
              <Option key={l.code} active={s.lang === l.code} title={l.label} sub={tr.translation_review} onPress={() => set({ lang: l.code as Lang })} />
            ))}
          </View>
        ) : null}
      </>
    );
  else if (step === 'place')
    body = (
      <>
        <Title icon="location-outline" title={L('Votre ville')} sub={L('Les horaires se calculent sur cet appareil. Vous pouvez passer et garder la ville d’exemple.')} />
        <Field label={L('Rechercher une ville')} value={query} onChangeText={setQuery} placeholder={L('Ville')} />
        <View style={{ gap: 8 }}>
          {cities.map((c) => (
            <Option
              key={c.label}
              active={s.place.label === c.label && s.place.source !== 'example'}
              title={c.label}
              onPress={() => {
                set({ place: placeFromCity(c), method: methodTouched ? s.method : methodForRegion(c.region) });
              }}
            />
          ))}
        </View>
        <Text maxFontSizeMultiplier={2} style={{ color: b.inkMuted, fontSize: 14, lineHeight: 20, marginTop: 14 }}>
          {L('La position sert seulement à calculer les horaires et la qibla, sur cet appareil. Elle n’est pas envoyée.')}
        </Text>
        <Button title={tr.use_gps} icon="locate-outline" loading={busy} onPress={() => void askGps()} />
        <GpsHint reason={gpsErr} />
        {gpsErr === 'denied' ? <Button title={L('Ouvrir les Réglages')} variant="secondary" onPress={() => void openAppSettings()} /> : null}
        <Text style={{ color: b.ink, marginTop: 18, marginBottom: 8, fontWeight: '700' }}>{tr.onb_method_hint}</Text>
        <Text maxFontSizeMultiplier={2} style={{ color: b.inkMuted, fontSize: 13, marginBottom: 8 }}>{L('Une méthode est proposée selon la région. Vous pouvez en choisir une autre.')}</Text>
        <View style={{ gap: 8 }}>
          {(Object.keys(METHODS) as MethodKey[]).map((k) => (
            <Option
              key={k}
              active={s.method === k}
              title={METHODS[k]}
              onPress={() => {
                setMethodTouched(true);
                set({ method: k });
              }}
            />
          ))}
        </View>
      </>
    );
  else
    body = (
      <>
        <Title icon="notifications" title={L('Rappels de prière')} sub={L('Facultatif. Une notification à l’heure de la prière, calculée ici, sans serveur.')} />
        <Text maxFontSizeMultiplier={2} style={{ color: b.inkMuted, fontSize: 14, lineHeight: 20, marginBottom: 12 }}>
          {L('Les notifications servent à vous prévenir à l’heure de la prière, sur cet appareil, sans serveur.')}
        </Text>
        <Button title={L('Autoriser les rappels')} icon="notifications-outline" onPress={() => void askReminders()} />
        {denied ? <Text style={{ color: b.inkMuted, marginTop: 12, textAlign: 'center' }}>{tr.notif_denied}</Text> : null}
        {denied ? <Button title={L('Ouvrir les Réglages')} variant="secondary" onPress={() => void openAppSettings()} /> : null}
        <Pressable accessibilityRole="link" onPress={() => router.push('/reminder-health')} style={{ minHeight: 48, justifyContent: 'center', marginTop: 8 }}>
          <Text style={{ color: b.green, fontWeight: '700' }}>{L('Mes rappels fonctionnent-ils ?')}</Text>
        </Pressable>
        <Text maxFontSizeMultiplier={2} style={{ color: b.inkMuted, fontSize: 13, lineHeight: 18, marginTop: 4 }}>
          {L('Sur Android, l’alarme exacte aide l’adhan à partir à l’heure. L’écran de vérification l’explique.')}
        </Text>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: s.tijaniVisible === true }}
          aria-checked={s.tijaniVisible === true}
          onPress={() => set({ tijaniVisible: s.tijaniVisible !== true })}
          style={{ minHeight: 48, justifyContent: 'center', marginTop: 12 }}
        >
          <Text style={{ color: b.inkMuted, fontWeight: '600' }}>{s.tijaniVisible === true ? L('Voie Tijaniyya affichée') : L('Afficher la voie Tijaniyya')}</Text>
        </Pressable>
        <Text style={{ color: b.inkMuted, fontSize: 13, lineHeight: 18 }}>{L('Facultatif. Sans ce choix, rien de cette voie n’apparaît.')}</Text>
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

  const last = i === steps.length - 1;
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
        <Button title={last ? tr.start : tr.continue} icon="arrow-forward" onPress={next} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" disabled={i === 0} onPress={() => setI((x) => Math.max(0, x - 1))} style={{ minHeight: 48, justifyContent: 'center', opacity: i === 0 ? 0 : 1 }}>
            <Text style={{ color: b.inkMuted, fontWeight: '700' }}>{tr.back}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={tr.skip} onPress={skip} style={{ minHeight: 48, justifyContent: 'center' }}>
            <Text style={{ color: b.inkMuted, fontWeight: '700' }}>{tr.skip}</Text>
          </Pressable>
        </View>
      </Container>
    </View>
  );
}
