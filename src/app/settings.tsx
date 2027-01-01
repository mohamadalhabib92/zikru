import { useRouter } from 'expo-router';
import { umalquraAvailable } from '@/lib/hijri';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { backendConfigured } from '@/lib/backend';
import { examplePlaceMark } from '@/lib/release-content';
import { internalToolsVisible } from '@/lib/internal-routes';
import { betaLangs, launchLangs, needsReview, pickableLangs } from '@/lib/i18n';
import { GpsHint } from '@/components/GpsHint';
import type { GpsFailure } from '@/lib/gps-hint';
import { readGpsPlace } from '@/lib/location';
import { CITIES, METHODS, type MethodKey } from '@/lib/prayer';
import Constants from 'expo-constants';
import { SCHOOLS, SCHOOL_LABEL, type School } from '@/lib/fiqh-rulings';
import { asrForSchool, useMadhab } from '@/lib/madhab';
import { NotifSettings } from '@/components/NotifSettings';
import { AudioOfflineCard } from '@/components/AudioOffline';
import { DataExportItem, GroupPushToggle, ModerationLink } from '@/components/AccountExtras';
import { WidgetSettings } from '@/components/WidgetSettings';
import { DispenseSettings } from '@/components/DispenseSettings';
import { PrayerOptions } from '@/components/PrayerOptions';
import { CitySearch } from '@/components/CitySearch';
import { useSettings } from '@/lib/settings';
import { LANDSCAPE_THEMES_REQUIRE_PREMIUM, sanitizeLandscape, type LandscapeChoice } from '@/lib/landscapes';
import { useFeatureFlags } from '@/lib/use-premium';
import { setPendingRoute, takePendingRoute } from '@/ui/appearance';
import { clearAll, saveJSON, usePersistentState } from '@/lib/storage';
import { consentStore, useConsent } from '@/lib/consent';
import { DEFAULT_CONSENT } from '@/lib/privacy';
import { privacyText } from '@/lib/privacy-text';
import { Badge, Button, Card, Chip, Divider, Eyebrow, H2, ListItem, Muted, Notice, Row, Screen, Segmented, Spacer } from '@/ui/kit';
import { isIosAppOnMac } from '@/lib/mac';
import { L } from '@/lib/l10n';
import { usePremium } from '@/lib/premium';
import { isPremiumActive } from '@/lib/premium-logic';
import { readerPrefs } from '@/lib/quran-store';
import { shownReciters } from '@/lib/content-meta';
import { applyReciterChoice } from '@/lib/recitation';
import { useShared } from '@/lib/shared-state';
import { setTasbihFeel } from '@/lib/data';
import { readLastNativeException } from '@/lib/native-exception';
import type { TasbihHaptic } from '@/lib/tasbih-feel';
import { hijriCalendar } from '@/lib/hijri';
import { ramadanStatus } from '@/lib/ramadan';
import { ramadanStore } from '@/lib/ramadan-store';
import { coerceThemeFinish, seasonalHighlight, type ThemeFinish } from '@/lib/theme-finish';

export default function SettingsScreen() {
  const { s, set, t: tr } = useSettings();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [gpsErr, setGpsErr] = useState<GpsFailure | null>(null);
  const [fiqh, setFiqhRaw] = useMadhab();
  const setFiqh = (m: School) => {
    setFiqhRaw(m);
    if (!s.asrManual) set({ madhab: asrForSchool(m) });
  };
  const [consent, choose] = useConsent();
  const pt = privacyText(s.lang);
  const premium = usePremium();
  const [rp, setRp] = useShared(readerPrefs);
  const landscape = sanitizeLandscape(s.landscape);
  const pickLandscape = (id: LandscapeChoice) => {
    if (id !== 'none' && LANDSCAPE_THEMES_REQUIRE_PREMIUM) {
      if (!premium.ready) return;
      if (!premium.canCreate) return router.push('/premium');
    }
    set({ landscape: id });
  };
  return (
    <Screen>
      <Eyebrow>{tr.settings_title}</Eyebrow>
      <Segmented
        label={tr.appearance}
        options={[
          { label: tr.app_system, value: 'system' as const },
          { label: tr.app_light, value: 'light' as const },
          { label: tr.app_dark, value: 'dark' as const },
        ]}
        value={s.appearance}
        onChange={(v) => {
          if (v === s.appearance) return;
          setPendingRoute('/settings');
          set({ appearance: v });
          setTimeout(() => takePendingRoute(), 2000); // si le thème effectif ne change pas, on oublie la route
        }}
      />
      {isIosAppOnMac() ? (
        <>
          <Notice tone="info" title={L('Sur Mac')} text={L('Sur Mac, la montre, les widgets, l’appareil photo et les vibrations ne sont pas disponibles. Le Coran, l’adhan, le tasbih et le reste de Zikru restent ici.')} />
          <Spacer />
        </>
      ) : null}
      {Platform.OS === 'web' ? (
        <>
          <Notice
            tone="info"
            title={L('Dans le navigateur')}
            text={L('L’Apple Watch, l’app Santé (HealthKit) et les vibrations du téléphone ne sont pas disponibles dans le navigateur. Le compteur de la montre reste gratuit sur l’iPhone. Ici, le tasbih se compte au clic ou au clavier.')}
          />
          <Spacer />
        </>
      ) : null}
      <H2>Paysages</H2>
      <Muted>Fond calme pour toute l’application. Le choix reste enregistré sur cet appareil.</Muted>
      <Spacer h={8} />
      <Row wrap>
        <Chip label="Aucun" active={landscape === 'none'} onPress={() => pickLandscape('none')} />
        <Chip label="Lagon clair" active={landscape === 'lagoon'} onPress={() => pickLandscape('lagoon')} />
        <Chip label="Dunes à l’aube" active={landscape === 'dunes'} onPress={() => pickLandscape('dunes')} />
        <Chip label="Forêt dans la brume" active={landscape === 'mist'} onPress={() => pickLandscape('mist')} />
        <Chip label="Désert sous les étoiles" active={landscape === 'stars'} onPress={() => pickLandscape('stars')} />
        <Chip label="Oasis" active={landscape === 'oasis'} onPress={() => pickLandscape('oasis')} />
        <Chip label="Couché de soleil sur la mer" active={landscape === 'sunset'} onPress={() => pickLandscape('sunset')} />
        <Chip label="Jardin andalou" active={landscape === 'garden'} onPress={() => pickLandscape('garden')} />
        <Chip label="Brume sur les montagnes" active={landscape === 'peaks'} onPress={() => pickLandscape('peaks')} />
        <Chip label="Crème et or" active={landscape === 'cream'} onPress={() => pickLandscape('cream')} />
        <Chip label="Émeraude et or" active={landscape === 'emerald'} onPress={() => pickLandscape('emerald')} />
      </Row>
      <Muted>Images créées pour Zikru, libres d’usage dans l’application. Pas de photo tierce.</Muted>
      <H2>{L('Thème')}</H2>
      <Muted>{L('Le thème classique reste celui qui est déjà le vôtre. Verre et Verre or sont translucides.')}</Muted>
      <Muted>{L('Nuits de Ramadan : indigo de minuit, émeraude et or du croissant. Le verre devient un fond plein si vous réduisez la transparence.')}</Muted>
      <ThemeFinishPicker />
      <Spacer h={8} />
      <H2>{tr.language}</H2>
      <Row wrap>
        {launchLangs(s.lang).map((l) => (
          <Chip key={l.code} label={l.label} active={s.lang === l.code} onPress={() => set({ lang: l.code })} />
        ))}
      </Row>
      <Muted>{L('Bêta — aidez-nous à relire')}</Muted>
      <Row wrap>
        {betaLangs(s.lang).map((l) => (
          <Chip key={l.code} label={l.pending ? `${l.label} · ⏳` : l.label} active={s.lang === l.code} onPress={() => set({ lang: l.code })} />
        ))}
      </Row>
      {needsReview(s.lang) ? <Muted>{tr.translation_review}</Muted> : null}
      {pickableLangs(s.lang).some((l) => l.pending) ? <Muted>⏳ = {tr.translation_pending} (repli : français).</Muted> : null}
      <Spacer h={20} />

      <H2>{L('Voie Tijaniyya')}</H2>
      <Muted>{L('Masquée tant que vous ne l’avez pas choisie. Rien n’est effacé si vous la masquez ensuite.')}</Muted>
      <Row>
        <Button title={s.tijaniVisible ? L('Masquer la voie Tijaniyya') : L('Afficher la voie Tijaniyya')} variant="secondary" onPress={() => set({ tijaniVisible: !s.tijaniVisible })} />
      </Row>
      <Spacer h={12} />
      <H2>{L('Tasbih')}</H2>
      <Muted>{L('Vibration à chaque dhikr, plus marquée à 33, 66, 99 et 100.')}</Muted>
      <TasbihFeelSettings />
      <Muted>{L('Les boutons de volume ne peuvent pas compter le dhikr sur cette version : iPhone, Android et le navigateur ne laissent pas l’application les intercepter sans un module natif dédié. L’option reste masquée.')}</Muted>
      <Spacer h={12} />

      <NotifSettings />
      <AudioOfflineCard />
      <GroupPushToggle lang={s.lang} />
      <WidgetSettings />
      <DispenseSettings />
      <H2>{tr.location}</H2>
      <Muted>
        {s.place.label}
        {examplePlaceMark(s.place.source)} · {s.place.lat.toFixed(3)}, {s.place.lng.toFixed(3)}
      </Muted>
      <Muted>{pt.location_note}</Muted>
      <Spacer h={8} />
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
      <Spacer h={8} />
      <CitySearch onPick={(c) => set({ place: { label: c.label, lat: c.lat, lng: c.lng, tz: c.tz, source: 'manual', updatedAt: new Date().toISOString() } })} />
      <Spacer h={8} />
      <Row wrap>
        {CITIES.map((c) => (
          <Chip key={c.label} label={c.label} active={s.place.label === c.label && s.place.source !== 'example'} onPress={() => set({ place: { ...c, updatedAt: new Date().toISOString() } })} />
        ))}
      </Row>
      <Spacer h={20} />

      <H2>{tr.method}</H2>
      <Card>
        {(Object.keys(METHODS) as MethodKey[]).map((k, i) => (
          <ListItem key={k} title={METHODS[k]} icon={s.method === k ? 'radio-button-on' : 'radio-button-off'} onPress={() => set({ method: k })} />
        ))}
      </Card>
      <PrayerOptions />
      <Spacer />
      <Segmented
        label={tr.onb_madhab}
        options={SCHOOLS.map((m) => ({ label: s.lang === 'ar' ? SCHOOL_LABEL[m].ar : s.lang === 'fr' ? SCHOOL_LABEL[m].fr : SCHOOL_LABEL[m].en, value: m }))}
        value={fiqh}
        onChange={setFiqh}
      />
      <Muted>{L('École utilisée pour le Fiqh et le Sujud as-sahw.')}</Muted>
      <Spacer h={10} />
      <Segmented
        label={tr.madhab}
        options={[{ label: tr.shafi, value: 'shafi' as const }, { label: tr.hanafi, value: 'hanafi' as const }]}
        value={s.madhab}
        onChange={(v) => set({ madhab: v, asrManual: v !== asrForSchool(fiqh) })}
      />
      <Muted>
        {`${L('Réglage distinct de l’école : ombre ×1 (majorité) ou ×2 (hanafite).')} ${L(s.asrManual ? 'Choisi manuellement.' : 'Suit l’école choisie ci-dessus.')}`}
      </Muted>
      <Spacer />
      <Segmented label={tr.hijri_offset} options={[-2, -1, 0, 1, 2].map((n) => ({ label: n > 0 ? `+${n}` : String(n), value: n }))} value={s.hijriOffset} onChange={(v) => set({ hijriOffset: v })} />
      <Segmented
        label={L('Calendrier hégirien')}
        options={[
          { label: L('Tabulaire (hors ligne)'), value: 'tabular' as const },
          ...(umalquraAvailable() ? [{ label: L('Umm al-Qura'), value: 'umalqura' as const }] : []),
        ]}
        value={umalquraAvailable() ? (s.hijriCalendar ?? 'tabular') : 'tabular'}
        onChange={(v) => set({ hijriCalendar: v })}
      />
      <Muted>
        {umalquraAvailable()
          ? L('Umm al-Qura : tables officielles saoudiennes intégrées à l’appareil (hors ligne). Les deux restent des estimations : la mosquée ou l’observation locale font foi (mode Ramadan : confirmation du 1er jour).')
          : L('Umm al-Qura indisponible sur cet appareil : calendrier tabulaire utilisé. La mosquée ou l’observation locale font foi (mode Ramadan : confirmation du 1er jour).')}
      </Muted>
      <ListItem title={L('Mode Ramadan')} subtitle={L('Suhur et iftar, jeûne, tarawih, dix dernières nuits')} icon="moon-outline" onPress={() => router.push('/ramadan')} />
      <Spacer h={20} />

      <H2>{L('Récitateur du Coran')}</H2>
      <Muted>{L('Le téléchargement automatique ne concerne que ce récitateur, en Wi-Fi, en laissant au moins 200 Mo libres. Les fichiers déjà téléchargés restent.')}</Muted>
      <Spacer h={8} />
      <Row wrap>
        {shownReciters().map((r) => (
          <Chip key={r.id} label={r.name} active={rp.reciter === r.id} onPress={() => setRp((p) => ({ ...p, reciter: applyReciterChoice(null, p.reciter, r.id).selected }))} />
        ))}
      </Row>
      <Spacer h={8} />
      <ListItem title={L('Crédits et licences des sons')} icon="document-text-outline" onPress={() => router.push('/sound-credits')} />
      <Spacer h={20} />

      <H2>{L('Zikru Premium')}</H2>
      <Card>
        <ListItem
          title={L('Zikru Premium')}
          subtitle={premium.canCreate ? L('Premium est actif sur cet appareil.') : L('Abonnement annuel ou achat à vie')}
          icon="star-outline"
          onPress={() => router.push('/premium')}
        />
      </Card>
      <Spacer h={20} />
      <H2>Mes zikrs</H2>
      <Segmented
        label="Commencer par Al-Fatiha"
        options={[
          { label: 'Oui', value: 'on' as const },
          { label: 'Non', value: 'off' as const },
        ]}
        value={s.fatihaFirst === false ? 'off' : 'on'}
        onChange={(v) => set({ fatihaFirst: v === 'on' })}
      />
      <Muted>Ajoute la sourate Al-Fatiha (1×) comme première étape de chaque composition, sans modifier la composition enregistrée.</Muted>
      <Spacer h={20} />

      <H2>{pt.section}</H2>
      <Segmented
        label={pt.ai_toggle}
        options={[
          { label: pt.on, value: 'on' as const },
          { label: pt.off, value: 'off' as const },
        ]}
        value={consent.ai === true ? 'on' : 'off'}
        onChange={(v) => choose('ai', v === 'on')}
      />
      {consent.ai !== true ? <Muted>{pt.ai_off_note}</Muted> : null}
      <Segmented
        label={pt.weather_toggle}
        options={[
          { label: pt.on, value: 'on' as const },
          { label: pt.off, value: 'off' as const },
        ]}
        value={consent.weather === true ? 'on' : 'off'}
        onChange={(v) => choose('weather', v === 'on')}
      />
      <CrashReportToggle />
      <NativeExceptionNote />
      <Card>
        <ListItem title={pt.policy_link} icon="shield-checkmark-outline" onPress={() => router.push('/privacy')} />
        <Divider />
        <DataExportItem />
        <Divider />
        <ListItem title={pt.delete_account} subtitle={pt.delete_account_hint} icon="person-remove-outline" onPress={() => router.push('/community')} />
        <Divider />
        <ListItem
          title={pt.clear_bilal}
          icon="chatbubble-ellipses-outline"
          onPress={() => {
            void saveJSON('bilal-chat', []);
            void saveJSON('bilal-reflection', null);
            if (Platform.OS !== 'web') Alert.alert(pt.clear_bilal, '✓');
          }}
        />
      </Card>
      <Spacer h={20} />

      <Card>
        <ListItem title={tr.sources_title} icon="library-outline" onPress={() => router.push('/sources')} />
        <Divider />
        <ListItem title={tr.ring} subtitle={L('Compteur, journal des trames')} icon="bluetooth-outline" onPress={() => router.push('/ring')} />
        <Divider />
        {internalToolsVisible() ? (
          <>
            <ListItem title={L('Synchronisation (Supabase)')} icon="cloud-outline" right={<Badge label={backendConfigured ? L('Configuré') : tr.config_missing} tone={backendConfigured ? 'success' : 'warning'} />} onPress={() => router.push('/config')} />
            <Divider />
            <ListItem title={tr.content_admin} icon="git-pull-request-outline" onPress={() => router.push('/content-admin')} />
            <Divider />
            <ListItem title={tr.audit} icon="clipboard-outline" onPress={() => router.push('/audit')} />
            <Divider />
            <ListItem title={L('Validation savante')} subtitle={L('Pour les relecteurs : contenus par statut, fiche exportable')} icon="ribbon-outline" onPress={() => router.push('/validation')} />
            <Divider />
          </>
        ) : null}
        <ModerationLink />
      </Card>
      <Spacer h={20} />
      <Button
        title={tr.reset_data}
        variant="danger"
        icon="trash-outline"
        onPress={() => {
          const go = async () => {
            await clearAll();
            consentStore.set(DEFAULT_CONSENT);
            if (Platform.OS === 'web' && typeof location !== 'undefined') location.reload();
            else set({ onboarded: false });
          };
          if (Platform.OS === 'web') {
            if (typeof confirm === 'undefined' || confirm(L('Effacer toutes les données locales de Zikru ?'))) void go();
          } else Alert.alert(tr.reset_data, L('Compteurs, réglages et contenu local seront effacés.'), [{ text: tr.cancel, style: 'cancel' }, { text: 'OK', style: 'destructive', onPress: () => void go() }]);
        }}
      />
      <Spacer />
      <Muted>Zikru {Constants.expoConfig?.version ?? '1.0.19'} · {pt.local_footer}</Muted>
    </Screen>
  );
}

function ThemeFinishPicker() {
  const { s, set } = useSettings();
  const flags = useFeatureFlags();
  const premium = usePremium();
  const themesOn = flags.themes || isPremiumActive(premium.record);
  const [locked, setLocked] = useState(false);
  const [ramPrefs] = useShared(ramadanStore);
  const during = useMemo(() => ramadanStatus(new Date(), s.hijriOffset, ramPrefs, hijriCalendar()).active, [s.hijriOffset, s.hijriCalendar, ramPrefs]);
  // Suggestion visuelle seulement : on n’écrit jamais themeFinish ici.
  const suggested = seasonalHighlight(during, s.themeFinish);
  const current = coerceThemeFinish(s.themeFinish);
  const options: { id: ThemeFinish; label: string; swatch: string; premiumOnly: boolean }[] = [
    { id: 'classic', label: L('Classique'), swatch: '#0E6B4F', premiumOnly: false },
    { id: 'verre', label: L('Verre'), swatch: 'rgba(14,107,79,0.45)', premiumOnly: true },
    { id: 'verre-or', label: L('Verre or'), swatch: 'rgba(217,182,92,0.7)', premiumOnly: true },
    { id: 'nuits', label: suggested && current !== 'nuits' ? L('Nuits de Ramadan · Suggéré') : L('Nuits de Ramadan'), swatch: '#10182B', premiumOnly: false },
  ];
  return (
    <>
      <Row wrap>
        {options.map((o) => {
          const on = current === o.id;
          return (
            <Chip
              key={o.id}
              label={o.premiumOnly && !themesOn ? `${o.label} · ${L('Premium')}` : o.label}
              active={on}
              suggested={o.id === 'nuits' && suggested && !on}
              onPress={() => {
                if (o.premiumOnly && !themesOn) {
                  setLocked(true);
                  return;
                }
                setLocked(false);
                if (o.id === current) return;
                setPendingRoute('/settings');
                set({ themeFinish: o.id });
                setTimeout(() => takePendingRoute(), 2000);
              }}
            />
          );
        })}
      </Row>
      <Row wrap>
        {options.map((o) => (
          <View key={o.id} style={{ width: 36, height: 28, borderRadius: 8, backgroundColor: o.swatch, borderWidth: 1, borderColor: '#E5DFD3' }} />
        ))}
      </Row>
      {locked ? <Muted>{L('Thème Premium. Votre thème actuel est conservé.')}</Muted> : null}
      {suggested && current !== 'nuits' ? <Muted>{L('Proposé pendant le Ramadan. Votre choix de thème n’est pas modifié.')}</Muted> : null}
      {current !== 'classic' && (current === 'nuits' || themesOn) ? <Muted>{L('Fond dépoli et boutons en relief. Réduire la transparence du système revient à un fond plein.')}</Muted> : null}
    </>
  );
}

function NativeExceptionNote() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    void readLastNativeException().then(setMessage);
  }, []);
  if (!message) return null;
  return (
    <>
      <Muted>{L('Dernière exception native')}</Muted>
      <Muted>{message}</Muted>
    </>
  );
}

function CrashReportToggle() {
  const [crashOptIn, setCrashOptIn] = usePersistentState('crash-opt-in', false);
  const { t: tr } = useSettings();
  return (
    <>
      <Segmented
        label={L('Rapports de plantage')}
        options={[
          { label: L('Oui'), value: 'on' as const },
          { label: L('Non'), value: 'off' as const },
        ]}
        value={crashOptIn ? 'on' : 'off'}
        onChange={(v) => setCrashOptIn(v === 'on')}
      />
      <Muted>{L('Désactivés par défaut. Aucun rapport n’est envoyé dans cette version, même si vous acceptez.')}</Muted>
    </>
  );
}

function TasbihFeelSettings() {
  const [feel, setFeel] = usePersistentState<{ haptic: TasbihHaptic; silent: boolean }>('tasbih-feel', { haptic: 'normal', silent: false });
  const apply = (next: { haptic: TasbihHaptic; silent: boolean }) => {
    setFeel(next);
    setTasbihFeel(next);
  };
  return (
    <View style={{ gap: 8, marginTop: 8 }}>
      <Row wrap>
        <Chip label={L('Vibration normale')} active={!feel.silent && feel.haptic === 'normal'} onPress={() => apply({ haptic: 'normal', silent: false })} />
        <Chip label={L('Vibration légère')} active={!feel.silent && feel.haptic === 'light'} onPress={() => apply({ haptic: 'light', silent: false })} />
        <Chip label={L('Mode silencieux')} active={feel.silent || feel.haptic === 'off'} onPress={() => apply({ haptic: 'off', silent: true })} />
      </Row>
    </View>
  );
}
