import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useLatest } from '@/ui/use-latest';
import { AppState, Linking, Platform } from 'react-native';
import { maybePlayScheduledAdhan, useBindAdhanPlayback } from './adhan-call';
import { ADHAN_CHANNEL_ID, ADHAN_CUE_SOUND, adhanResponseIsFresh, payloadPlaysAdhan } from './adhan-voices';
import { planFor } from './reminders-common';
import { useDispense } from './dispense-context';
import { useRamadan } from './ramadan-store';
import { settingsRescheduleTriggers } from './reminder-reliability';
import { exactAlarmPermission, openExactAlarmSettings, scheduleBuiltPlan, takeRescheduleFlag } from './reminder-sync.native';
import { registerReminderRenewal, unregisterReminderRenewal } from './reminder-renewal.native';
import { useSettings } from './settings';

/**
 * Rappels natifs (iOS/Android) : notifications LOCALES programmées à l’avance (aucun serveur, aucun push distant).
 * iOS garde au plus 64 notifications : le plan glissant (notify-plan.ts) en programme ≤ 64 et se renouvelle
 * à chaque ouverture de l’app, à minuit, et dès que le lieu, la méthode, l’école ou les préférences changent.
 *
 * L’adhan complet (voix choisie, souvent plusieurs minutes, fichier distant) ne peut pas être le son
 * de la notification : iOS n’accepte qu’un son embarqué de moins de 30 secondes, et Android ne lit pas
 * une adresse distante dans la notification. Le son embarqué est la lecture courte de Jarih
 * (`adhan_cue.wav`, CC BY-SA 3.0). La voix choisie démarre si l’app est ouverte, ou à l’ouverture
 * de la notification. Un démarrage ordinaire ne relance pas un ancien adhan.
 */
type Notes = typeof import('expo-notifications');
// iPhone : chargé à l’évaluation. Apple TV : le pod est iOS seulement.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Notifications: Notes | null = Platform.isTV ? null : (require('expo-notifications') as Notes);

export const remindersSupported = () => !Platform.isTV;
export const remindersNative = !Platform.isTV;

if (Notifications) Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const adhan = payloadPlaysAdhan(notification.request.content.data);
    // Android : shouldPlaySound false masque aussi la bannière. iOS : on coupe le son court
    // pour ne pas le superposer à la voix choisie, que l’app lance elle-même au premier plan.
    return {
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: Platform.OS === 'android' || !adhan,
      shouldSetBadge: false,
    };
  },
});

const CHANNEL = 'prayers';
/** Android : canal séparé pour les rappels secondaires (adhkar, wird, Coran, bilal…), réglable à part dans le système. */
const CHANNEL_OTHER = 'reminders';
async function ensureChannel() {
  if (!Notifications || Platform.OS !== 'android') return;
  const imp = Notifications.AndroidImportance;
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Prières', importance: imp.HIGH, sound: 'default' });
  await Notifications.setNotificationChannelAsync(CHANNEL_OTHER, { name: 'Rappels (adhkar, wird, Coran, bilan)', importance: imp.DEFAULT, sound: 'default' });
  // Le son court n’est dans le binaire qu’après un prebuild. S’il manque, on garde le canal par défaut.
  await Notifications.setNotificationChannelAsync(ADHAN_CHANNEL_ID, { name: 'Adhan', importance: imp.HIGH, sound: ADHAN_CUE_SOUND }).catch(() => {});
}

export async function reminderPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  if (!Notifications) return 'undetermined';
  try {
    const p = await Notifications.getPermissionsAsync();
    if (p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return 'granted';
    return p.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function requestReminderPermission(): Promise<boolean> {
  if (!Notifications) return false;
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    const r = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    return r.granted || r.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  } catch {
    return false;
  }
}

export async function scheduledCount(): Promise<number> {
  if (!Notifications) return 0;
  try {
    return (await Notifications.getAllScheduledNotificationsAsync()).length;
  } catch {
    return 0;
  }
}

export { exactAlarmPermission, openExactAlarmSettings };

export async function openAppSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // réglages inaccessibles
  }
}

/** Notification d’essai. 60 secondes sur l’écran de diagnostic, 3 secondes depuis les réglages. */
export async function sendTestNotification(title: string, body: string, seconds = 3) {
  if (!Notifications) return;
  if (!(await requestReminderPermission())) return;
  await ensureChannel();
  const delay = Math.max(1, Math.round(seconds));
  await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: ADHAN_CUE_SOUND, data: { url: '/reminder-health', kind: 'test' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: delay, channelId: ADHAN_CHANNEL_ID },
  }).catch(async () => {
    await Notifications?.scheduleNotificationAsync({
      content: { title, body, sound: 'default', data: { url: '/reminder-health', kind: 'test' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: delay, channelId: CHANNEL },
    }).catch(() => {});
  });
}


export function usePrayerReminders() {
  const { s, t: tr, ready } = useSettings();
  const router = useRouter();
  const { pause } = useDispense();
  const { fast } = useRamadan();
  const latest = useLatest({ s, tr, pause, fast });
  useBindAdhanPlayback();

  // Ouverture depuis une notification → écran concerné, et adhan si c’est l’heure d’une prière.
  useEffect(() => {
    if (!Notifications) return;
    const go = (r: import('expo-notifications').NotificationResponse | null, cold: boolean) => {
      const url = r?.notification.request.content.data?.url;
      if (typeof url === 'string' && url.startsWith('/')) setTimeout(() => router.push(url as never), 300);
      if (!r) return;
      if (cold && !adhanResponseIsFresh(r.notification.date)) return;
      void maybePlayScheduledAdhan(r.notification.request.identifier, r.notification.request.content.data);
    };
    Notifications.getLastNotificationResponseAsync().then((r) => go(r, true)).catch(() => {});
    const opened = Notifications.addNotificationResponseReceivedListener((r) => go(r, false));
    const received = Notifications.addNotificationReceivedListener((n) => {
      void maybePlayScheduledAdhan(n.request.identifier, n.request.content.data);
    });
    return () => {
      opened.remove();
      received.remove();
    };
  }, [router]);

  const seen = useRef<{ city: string; method: string } | null>(null);
  useEffect(() => {
    if (!ready) return;
    const run = (trigger: 'launch' | 'foreground' | 'midnight') => {
      const { s: cur, tr: t } = latest.current;
      const next = { city: cur.place.label, method: cur.method };
      const reasons = seen.current ? settingsRescheduleTriggers(seen.current, next) : [];
      seen.current = next;
      const changed = reasons.includes('city') || reasons.includes('method');
      void takeRescheduleFlag().then((flag) =>
        scheduleBuiltPlan(
          cur.reminders,
          () => planFor(new Date(), cur, t, latest.current.pause, latest.current.fast, cur.lang),
          cur.lang,
          changed || flag != null || trigger === 'midnight',
        ),
      );
    };
    run('launch');
    if (s.reminders) void registerReminderRenewal();
    else void unregisterReminderRenewal();
    // Premier plan, minuit, et signal du receveur (heure, fuseau, redémarrage, mise à jour).
    const sub = AppState.addEventListener('change', (st) => st === 'active' && run('foreground'));
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      const n = new Date();
      const mid = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 1).getTime() - n.getTime();
      timer = setTimeout(() => {
        run('midnight');
        arm();
      }, mid);
    };
    arm();
    const pulse = setInterval(() => {
      void takeRescheduleFlag().then((flag) => flag && run('foreground'));
    }, 15000);
    return () => {
      sub.remove();
      clearTimeout(timer);
      clearInterval(pulse);
    };
  }, [ready, s.reminders, s.place, s.method, s.madhab, s.prayer, s.notif, s.lang, pause, fast, latest]);
}
