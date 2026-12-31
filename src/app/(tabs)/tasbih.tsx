import { BleStatusChip } from '@/components/BleStatusChip';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Platform, TextInput, View } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { approvedOnly } from '@/lib/content';
import { useData } from '@/lib/data';
import { bleCounter, useBleCounter } from '@/lib/ble/manager';
import { useSettings } from '@/lib/settings';
import { sanitizeLandscape } from '@/lib/landscapes';
import { LandscapeBackdrop, ReadingPlate } from '@/components/landscape-backdrop';
import { Button, Card, Chip, Eyebrow, H2, Muted, Row, Screen, Segmented, Spacer } from '@/ui/kit';
import { ProgressRing, useLayout, useReduceMotion } from '@/ui/ds';
import { Arabic } from '@/ui/light';
import { brand as b, currentFinish, glassHairline, isGlass, theme as t } from '@/ui/theme';
import { L } from '@/lib/l10n';
import { uid } from '@/lib/storage';
import { formatCount, formatSessionSpan } from '@/lib/locale-format';
import { closeSession, groupSessions, resetCount, switchDhikr } from '@/lib/tasbih-core';
import { isTasbihCountKey, tasbihRingSize } from '@/lib/ipad-layout';
import { AFTER_PRAYER_CHAIN, nextChainStep } from '@/lib/tasbih-feel';
import { useKeepAwake } from 'expo-keep-awake';

/** Compteur clavier : les touches comptent tant que l’écran du compteur est ouvert. */
function RingKeys({ onCount }: { onCount: () => void }) {
  const s = useBleCounter();
  const [v, setV] = useState('');
  const hid = s.prefs.hidEnabled;
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web' || typeof window === 'undefined' || hid) return;
      const onKey = (e: KeyboardEvent) => {
        const el = e.target as HTMLElement | null;
        const editable = !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
        if (!isTasbihCountKey({ key: e.key, repeat: e.repeat, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, targetIsEditable: editable })) return;
        e.preventDefault();
        onCount();
      };
      window.addEventListener('keydown', onKey, true);
      return () => window.removeEventListener('keydown', onKey, true);
    }, [hid, onCount]),
  );
  return (
    <View>
      {hid ? <Muted>{L('Clavier / télécommande actif')}</Muted> : null}
      {Platform.OS === 'web' && !hid ? null : <TextInput
        autoFocus
        value={v}
        onChangeText={(x) => {
          const ch = x.slice(-1);
          if (!ch) {
            setV('');
            return;
          }
          if (hid) bleCounter.nativeKey(ch === ' ' ? ' ' : ch);
          else if (ch === ' ') onCount();
          setV('');
        }}
        onKeyPress={(e) => {
          const k = e.nativeEvent.key;
          if (hid) {
            if (k && k.length > 1 && k !== 'Backspace' && k !== 'Enter') bleCounter.nativeKey(k);
            return;
          }
          if (isTasbihCountKey({ key: k })) onCount();
        }}
        onSubmitEditing={() => (hid ? bleCounter.nativeKey('Enter') : onCount())}
        submitBehavior="submit"
        showSoftInputOnFocus={false}
        autoCorrect={false}
        autoCapitalize="none"
        accessibilityLabel={L('Clavier / télécommande actif')}
        style={{ height: 1, opacity: 0 }}
      />}
    </View>
  );
}

export default function TasbihScreen() {
  const { s, t: tr } = useSettings();
  const landscape = sanitizeLandscape(s.landscape);
  const plated = landscape !== 'none';
  const { tasbih, setTasbih, increment, undoLast, saveSession, content, ready } = useData();
  useKeepAwake('zikru-tasbih');
  const router = useRouter();
  const approved = approvedOnly(content);
  const current = approved.find((c) => c.id === tasbih.dhikrId) ?? approved[0];
  const langKey = s.lang === 'de-CH' ? 'de' : s.lang;
  const presetMeaning = current?.translations?.[langKey as 'fr' | 'en' | 'de' | 'ar'];
  const goals = current?.targets?.length ? current.targets : [33, 99, 100];
  // Historique affiché : lignes consécutives du même dhikr et de la même source (< 5 min) regroupées.
  // Non destructif : les lignes enregistrées, le journal des appuis et le total ne changent pas.
  const history = useMemo(() => groupSessions(tasbih.sessions), [tasbih.sessions]);
  // Libellé « composition · étape » resté après un arrêt brutal pendant une pratique : à l'arrivée sur
  // l'onglet, la séance en cours est enregistrée sous ce libellé puis le tasbih revient sur un dhikr connu.
  const known = useRef({ ids: new Set<string>(), fallback: 'subhanallah' });
  useEffect(() => {
    known.current = { ids: new Set(content.map((c) => c.id)), fallback: approved[0]?.id ?? 'subhanallah' };
  }, [content, approved]);
  const onFocus = useCallback(() => {
    if (!ready) return;
    const k = known.current;
    if (k.ids.size === 0) return;
    setTasbih((x) => (k.ids.has(x.dhikrId) ? x : switchDhikr(closeSession(x, uid('s'), new Date().toISOString()), k.fallback, 33)));
  }, [ready, setTasbih]);
  useFocusEffect(onFocus);
  const ble = useBleCounter();
  const bleOn = ble.uiPhase === 'ready';
  const [scale] = useState(() => new Animated.Value(1));
  const reduceMotion = useReduceMotion();
  const glass = isGlass();
  const done = tasbih.target > 0 && tasbih.count > 0 && tasbih.count % tasbih.target === 0;

  const { width } = useLayout({ inTabs: true });
  const ring = tasbihRingSize(width);
  const progress = tasbih.target > 0 ? (tasbih.count % tasbih.target === 0 && tasbih.count > 0 ? 1 : (tasbih.count % tasbih.target) / tasbih.target) : 0;

  const tap = () => {
    // Le retour haptique et le cycle sont dans addClicks, le même chemin que le compteur Bluetooth.
    increment();
    if (reduceMotion) return; // passe 6 : pas d'effet de pression si « Réduire les animations »
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.96, duration: 60, useNativeDriver: Platform.OS !== 'web' }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: Platform.OS !== 'web', speed: 40 }),
    ]).start();
  };
  // Les appuis du compteur Bluetooth / clavier arrivent via DataProvider (aucun double comptage ici).

  return (
    <View style={{ flex: 1, backgroundColor: '#050807' }}>
      <LandscapeBackdrop id={landscape} />
      <Screen bg="transparent">
      <ReadingPlate on={plated}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Eyebrow>{tr.tasbih_title}</Eyebrow>
        <BleStatusChip showIdle />
        <RingKeys onCount={tap} />
      </Row>
      {current ? (
        <View style={{ alignItems: 'center', marginVertical: 8 }}>
          <Arabic size={(current.arabic?.length ?? 0) > 80 ? 26 : 34} quran style={{ color: t.text, textAlign: 'center' }}>
            {current.arabic}
          </Arabic>
          {current.transliteration ? <Muted style={{ textAlign: 'center', marginTop: 6 }}>{current.transliteration}</Muted> : null}
          {presetMeaning ? <Muted style={{ textAlign: 'center', marginTop: 4 }}>{presetMeaning}</Muted> : null}
        </View>
      ) : null}
      </ReadingPlate>
      <Pressable
        onPress={tap}
        accessibilityRole="button"
        accessibilityLabel={`${tr.tap_to_count}. ${tasbih.count} / ${tasbih.target || '∞'}`}
        style={{ flexGrow: 1, minHeight: 280, alignItems: 'center', justifyContent: 'center', marginVertical: 12 }}
      >
        <Animated.View style={{ transform: [{ scale }] }}>
          <View style={{ width: ring, height: ring, borderRadius: ring / 2, alignItems: 'center', justifyContent: 'center' }}>
            <ProgressRing size={ring} stroke={10} progress={progress} color={done ? b.gold : t.primary}>
              <View style={{ width: ring - 36, height: ring - 36, borderRadius: (ring - 36) / 2, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: glass ? glassHairline() : t.border, overflow: 'hidden' }}>
                {glass ? <View pointerEvents="none" style={{ position: 'absolute', top: 8, left: 28, right: 28, height: 14, borderRadius: 8, backgroundColor: currentFinish() === 'nuits' ? 'rgba(240,212,138,0.35)' : 'rgba(255,255,255,0.35)' }} /> : null}
                <Text maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit style={{ color: t.text, fontSize: ring / 3.6, fontWeight: '200', fontVariant: ['tabular-nums'], maxWidth: ring - 72 }}>{tasbih.count}</Text>
                <Muted>{tasbih.target ? `/ ${tasbih.target}` : '∞'}</Muted>
                <Muted style={{ marginTop: 6, color: done ? t.accent : t.muted, fontWeight: done ? '700' : '400' }}>{done ? tr.cycle_done : tr.tap_to_count}</Muted>
              </View>
            </ProgressRing>
          </View>
        </Animated.View>
      </Pressable>
      <ReadingPlate on={plated}>
      {current?.targets?.length ? (
        <Row wrap>
          {goals.map((n) => (
            <Chip key={n} label={String(n)} active={tasbih.target === n} onPress={() => setTasbih((x) => ({ ...x, target: n }))} />
          ))}
          <Chip label="∞" active={tasbih.target === 0} onPress={() => setTasbih((x) => ({ ...x, target: 0 }))} />
        </Row>
      ) : (
        <Segmented
          label={tr.target}
          options={[{ label: '33', value: 33 }, { label: '99', value: 99 }, { label: '100', value: 100 }, { label: '∞', value: 0 }]}
          value={tasbih.target}
          onChange={(v) => setTasbih((x) => ({ ...x, target: v }))}
        />
      )}
      <Spacer />
      <Row wrap>
        {approved.map((c) => (
          <Chip key={c.id} label={c.transliteration ?? c.arabic} active={c.id === current?.id} onPress={() => setTasbih((x) => switchDhikr(x, c.id, c.defaultCount && c.defaultCount > 1 ? c.defaultCount : x.target))} />
        ))}
      </Row>
      <Spacer />
      <Button
        title={L('Après la prière : 33, 33, 34')}
        variant="secondary"
        onPress={() => {
          const step = AFTER_PRAYER_CHAIN[0];
          setTasbih((x) => ({ ...switchDhikr(resetCount(x), step.dhikrId, step.target), target: step.target }));
        }}
      />
      {nextChainStep(tasbih.dhikrId, tasbih.count, tasbih.target) ? (
        <Button
          title={L('Continuer l’enchaînement')}
          onPress={() => {
            const step = nextChainStep(tasbih.dhikrId, tasbih.count, tasbih.target);
            if (!step) return;
            setTasbih((x) => ({ ...switchDhikr(resetCount(x), step.dhikrId, step.target), target: step.target }));
          }}
        />
      ) : null}
      <Spacer h={8} />
      <Button title={tr.my_zikrs} icon="albums-outline" variant="secondary" onPress={() => router.push('/zikrs')} />
      <Spacer h={8} />
      <Row>
        <Button title={tr.save_session} icon="bookmark-outline" onPress={saveSession} disabled={tasbih.count === 0} style={{ flex: 1 }} />
        <Button title={L('Annuler')} icon="arrow-undo" variant="ghost" onPress={undoLast} disabled={tasbih.count === 0} />
        <Button
          title={tr.reset}
          icon="refresh"
          variant="ghost"
          onPress={() =>
            Alert.alert(L('Remettre le compteur à zéro ?'), L('Le total et l’historique restent enregistrés.'), [
              { text: L('Annuler'), style: 'cancel' },
              { text: tr.reset, style: 'destructive', onPress: () => setTasbih(resetCount) },
            ])
          }
          disabled={tasbih.count === 0}
        />
      </Row>
      </ReadingPlate>
      <Spacer h={12} />
      <ReadingPlate on={plated}>
      <H2>{tr.history}</H2>
      <Muted>Total : {formatCount(tasbih.total + (tasbih.externalTotal ?? 0), s.lang)}</Muted>
      {history.length === 0 ? <Muted>{tr.no_history}</Muted> : null}
      </ReadingPlate>
      {history.length === 0 ? null : (
        history.slice(0, 20).map((session) => {
          const c = content.find((x) => x.id === session.dhikrId);
          const when = formatSessionSpan(session.start, session.at, s.lang);
          return (
            <Card key={session.id} style={{ marginBottom: 8, paddingVertical: 12 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ color: t.text, fontWeight: '600' }}>{c?.transliteration ?? session.dhikrId}</Text>
                <Text style={{ color: t.primary, fontWeight: '700' }}>{formatCount(session.count, s.lang)}</Text>
              </Row>
              <Muted>
                {when}
                {session.source && session.source !== 'manuel' ? ` · ${session.source === 'bluetooth' ? L('compteur Bluetooth') : session.source === 'watch' ? 'Apple Watch' : L('mixte ({n} via compteur)', { n: session.deviceCount ?? 0 })}` : ''}
                {(session.parts ?? 1) > 1 ? ` · ${L('{n} enregistrements regroupés', { n: session.parts ?? 1 })}` : ''}
              </Muted>
            </Card>
          );
        })
      )}
      <Spacer />
      <ReadingPlate on={plated}>
      <Button title={bleOn ? `${tr.ring} : ${L('connecté')}` : tr.ring} variant="ghost" icon="bluetooth-outline" onPress={() => router.push('/ring')} />
      </ReadingPlate>
    </Screen>
    </View>
  );
}
