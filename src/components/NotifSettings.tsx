import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { BEFORE_OPTIONS, DEFAULT_QUIET, FARD_KEYS, remindersStored, type NotifPrefs } from '@/lib/notify-plan';
import { exactAlarmPermission, openAppSettings, openExactAlarmSettings, reminderPermission, remindersNative, remindersSupported, requestReminderPermission, scheduledCount, sendTestNotification } from '@/lib/reminders';
import { useSettings } from '@/lib/settings';
import { Button, Card, Chip, Divider, H2, ListItem, Muted, Notice, Row, Segmented, Spacer, Toggle } from '@/ui/kit';
import { L } from '@/lib/l10n';

const QUIET_FROM = ['21:00', '22:00', '22:30', '23:00', '00:00'];
const QUIET_TO = ['05:00', '06:00', '06:30', '07:00', '08:00'];

/** Centre de notifications : interrupteur général, prière par prière, avant l’adhan, un interrupteur par type, heures calmes, bilan. */
export function NotifSettings() {
  const { s, set, t: tr } = useSettings();
  const router = useRouter();
  const [perm, setPerm] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const [exact, setExact] = useState<'granted' | 'denied' | 'unsupported'>('unsupported');
  const [count, setCount] = useState<number | null>(null);
  const n = s.notif;
  const patch = (p: Partial<NotifPrefs>) => set({ notif: { ...n, ...p } });
  useEffect(() => {
    let alive = true;
    reminderPermission().then((p) => alive && setPerm(p));
    exactAlarmPermission().then((p) => alive && setExact(p));
    // laisse le temps à la reprogrammation (déclenchée par le changement de réglage)
    const id = setTimeout(() => scheduledCount().then((c) => alive && setCount(c)), 1500);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [s.reminders, s.notif, s.place, s.method, s.madhab, s.prayer]);
  if (!remindersSupported()) return null;
  return (
    <>
      <H2>{tr.notif_title}</H2>
      <Muted>{L('Les notifications servent à vous prévenir à l’heure de la prière, sur cet appareil, sans serveur.')}</Muted>
      <Spacer h={8} />
      <Card>
        <Toggle
          label={tr.reminders}
          hint={tr.reminders_hint}
          value={s.reminders}
          onChange={async (v) => {
            if (!v) {
              set({ reminders: false });
              return;
            }
            const ok = await requestReminderPermission();
            const next = await reminderPermission();
            setPerm(next);
            set({ reminders: remindersStored(true, ok && next === 'granted') });
          }}
        />
        {perm === 'denied' ? (
          <>
            <Notice tone="warning" title={tr.notif_denied} />
            <Button title={L('Ouvrir les Réglages')} variant="secondary" onPress={() => void openAppSettings()} />
          </>
        ) : null}
        {Platform.OS === 'ios' ? <Muted>{L('Sur iPhone, un mode Concentration ou le résumé programmé peut retarder l’adhan. Autorisez les notifications immédiates pour Zikru.')}</Muted> : null}
        {Platform.OS === 'android' && s.reminders && exact === 'denied' ? (
          <>
            <Notice tone="warning" title={L('Sans l’alarme exacte, l’adhan peut arriver en retard.')} />
            <Button title={L('Autoriser l’alarme exacte')} variant="secondary" onPress={() => void openExactAlarmSettings().then(() => exactAlarmPermission().then(setExact))} />
          </>
        ) : null}
        {s.reminders && perm !== 'denied' ? (
          <>
            <Divider />
            <Toggle
              label="Adhan à l’heure de la prière"
              hint="À l’heure des prières cochées, Zikru joue la voix choisie si l’application est ouverte, et quand vous ouvrez la notification. L’écran verrouillé ne lance pas l’enregistrement complet : iOS n’accepte qu’un son embarqué de moins de 30 secondes, et une notification Android ne lit pas une adresse distante. Sur le téléphone, ce son court est une lecture publiée (Jarih, CC BY-SA 3.0), pas la voix choisie. Le mode silencieux peut le couper. Dans le navigateur, la notification garde le son du système et la voix choisie ne part que si la page est ouverte. Si ce réglage est coupé, la notification de prière reste, sans cet appel."
              value={n.adhan !== false}
              onChange={(v) => patch({ adhan: v })}
            />
            <Muted style={{ marginBottom: 6 }}>{tr.notif_prayers}</Muted>
            <Row wrap>
              {FARD_KEYS.map((k) => (
                <Chip key={k} label={(n.prayers[k] ? '✓ ' : '') + tr[k]} active={n.prayers[k]} onPress={() => patch({ prayers: { ...n.prayers, [k]: !n.prayers[k] } })} />
              ))}
            </Row>
            <Spacer h={10} />
            <Segmented
              label={tr.notif_before}
              options={BEFORE_OPTIONS.map((m) => ({ label: m === 0 ? L('Désactivé') : L('{n} min', { n: m }), value: m }))}
              value={BEFORE_OPTIONS.includes(n.before) ? n.before : 0}
              onChange={(v) => patch({ before: v })}
            />
            <Muted style={{ marginTop: 6, marginBottom: 2 }}>{tr.notif_types}</Muted>
            <Toggle label={tr.notif_friday} value={n.friday} onChange={(v) => patch({ friday: v })} />
            <Toggle label={tr.notif_adhkar} value={n.adhkar} onChange={(v) => patch({ adhkar: v })} />
            <Toggle label={tr.notif_wird} value={n.wird} onChange={(v) => patch({ wird: v })} />
            <Toggle
              label="Rappel de la Hailala, vendredi après l’Asr"
              hint="Une notification le vendredi, un quart d’heure après l’Asr calculé sur cet appareil. Coupé par défaut. Si le rappel du wird est déjà actif, il couvre déjà ce vendredi."
              value={n.haylala === true}
              onChange={(v) => patch({ haylala: v })}
            />
            <Segmented
              label={tr.notif_quran}
              options={[{ label: tr.notif_off, value: 'off' as const }, { label: tr.notif_quran_fajr, value: 'fajr' as const }, { label: tr.notif_quran_isha, value: 'isha' as const }]}
              value={n.quran ?? 'off'}
              onChange={(v) => patch({ quran: v })}
            />
            <Toggle label={tr.notif_recap} value={!!n.recap} onChange={(v) => patch({ recap: v })} />
            <Divider />
            <Toggle label={tr.notif_quiet} hint={tr.notif_quiet_hint} value={!!n.quiet?.on} onChange={(v) => patch({ quiet: { ...DEFAULT_QUIET, ...n.quiet, on: v } })} />
            {n.quiet?.on ? (
              <>
                <Segmented label={tr.notif_quiet_from} options={QUIET_FROM.map((x) => ({ label: x, value: x }))} value={QUIET_FROM.includes(n.quiet.from) ? n.quiet.from : DEFAULT_QUIET.from} onChange={(v) => patch({ quiet: { ...n.quiet!, from: v } })} />
                <Segmented label={tr.notif_quiet_to} options={QUIET_TO.map((x) => ({ label: x, value: x }))} value={QUIET_TO.includes(n.quiet.to) ? n.quiet.to : DEFAULT_QUIET.to} onChange={(v) => patch({ quiet: { ...n.quiet!, to: v } })} />
              </>
            ) : null}
            <Divider />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {remindersNative && count != null ? <Muted style={{ flex: 1 }}>{tr.notif_scheduled.replace('{n}', String(count))}</Muted> : <View style={{ flex: 1 }} />}
              <Button title={tr.notif_test} icon="notifications-outline" variant="secondary" onPress={() => sendTestNotification('Zikru', tr.notif_test_b)} />
            </View>
          </>
        ) : null}
      </Card>
      <ListItem title={L('Vérifier mes rappels')} subtitle={L('Mes rappels fonctionnent-ils ?')} icon="notifications-outline" onPress={() => router.push('/reminder-health')} />
      <Spacer h={20} />
    </>
  );
}
