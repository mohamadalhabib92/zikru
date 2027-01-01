/**
 * Programmation native des rappels. Partagée par l’écran (lancement, premier plan,
 * minuit, ville, méthode) et par la tâche d’arrière-plan.
 */
import Constants from 'expo-constants';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { ADHAN_CHANNEL_ID, ADHAN_CUE_SOUND } from './adhan-voices';
import { pauseLevel, DISPENSE_KEY, DEFAULT_DISPENSE, normalize as normalizeDispense } from './dispense';
import { hijriCalendar, setHijriCalendar } from './hijri';
import { DICTS, uiLangOf, type Lang } from './i18n';
import { loadUiCatalog, loadUiStrings, setUiLang } from './l10n';
import { DEFAULT_QUIET, isPriority, planHash, type PlannedNotif } from './notify-plan';
import { DEFAULT_PLACE, isUsablePlace } from './prayer';
import { planFor } from './reminders-common';
import { normalizeRamadan, ramadanStatus, DEFAULT_RAMADAN } from './ramadan';
import { fastPlanOf } from './ramadan-store';
import {
  androidDelivery,
  appVersionStamp,
  schedulePrecision,
  scheduleStamp,
  triggerForAndroidAction,
  RESCHEDULE_FLAG,
  type RescheduleTrigger,
  type SchedulePrecision,
} from './reminder-reliability';
import { DEFAULTS, type Settings } from './settings';
import { readJSON, saveJSON } from './storage';

type Notes = typeof import('expo-notifications');
const fileSystemReady = Platform.OS === 'web' || !!requireOptionalNativeModule('FileSystem');
const notificationsReady = Platform.OS !== 'web' && !Platform.isTV && !!requireOptionalNativeModule('ExpoNotificationScheduler');
/* eslint-disable @typescript-eslint/no-require-imports */
const FileSystem = fileSystemReady ? (require('expo-file-system') as typeof import('expo-file-system')) : null;
const Notifications: Notes | null = notificationsReady ? (require('expo-notifications') as Notes) : null;
/* eslint-enable @typescript-eslint/no-require-imports */
const File = FileSystem?.File;
const Paths = FileSystem?.Paths;

const CHANNEL = 'prayers';
const CHANNEL_OTHER = 'reminders';
const HASH_KEY = 'notif-hash';

export async function exactAlarmPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (!Notifications || Platform.OS !== 'android') return 'unsupported';
  try {
    const p = await Notifications.getExactAlarmPermissionsAsync();
    return p.granted ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function openExactAlarmSettings(): Promise<void> {
  if (!Notifications || Platform.OS !== 'android') return;
  try {
    await Notifications.requestExactAlarmPermissionsAsync();
  } catch {
    // Permission absente du manifeste, ou l’écran système a redémarré l’app.
  }
}

/** Raison laissée par le receveur Android (redémarrage, mise à jour, heure, fuseau). */
export async function takeRescheduleFlag(): Promise<RescheduleTrigger | null> {
  if (Platform.OS !== 'android') return null;
  try {
    if (!File || !Paths) return null;
    const f = new File(Paths.document, RESCHEDULE_FLAG);
    if (!f.exists) return null;
    const text = (await f.text()).trim();
    try {
      f.write('');
    } catch {
      // un second passage relira la même raison : la reprogrammation est idempotente
    }
    return text ? triggerForAndroidAction(text) : null;
  } catch {
    return null;
  }
}

export function currentAppVersionStamp(): string {
  const version = Constants.expoConfig?.version ?? null;
  const build = Platform.OS === 'ios' ? Constants.expoConfig?.ios?.buildNumber ?? null : Constants.expoConfig?.android?.versionCode != null ? String(Constants.expoConfig.android.versionCode) : null;
  return appVersionStamp(version, build);
}

async function ensureChannel() {
  if (!Notifications || Platform.OS !== 'android') return;
  const imp = Notifications.AndroidImportance;
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Prières', importance: imp.HIGH, sound: 'default' });
  await Notifications.setNotificationChannelAsync(CHANNEL_OTHER, { name: 'Rappels (adhkar, wird, Coran, bilan)', importance: imp.DEFAULT, sound: 'default' });
  await Notifications.setNotificationChannelAsync(ADHAN_CHANNEL_ID, { name: 'Adhan', importance: imp.HIGH, sound: ADHAN_CUE_SOUND }).catch(() => {});
}

let running: Promise<void> | null = null;

async function reminderGranted(): Promise<boolean> {
  if (!Notifications) return false;
  try {
    const p = await Notifications.getPermissionsAsync();
    return p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  } catch {
    return false;
  }
}

/** Programme `build()` si les rappels sont actifs. `force` ignore l’empreinte (signal système). */
export async function scheduleBuiltPlan(enabled: boolean, build: () => PlannedNotif[], lang: Lang, force = false): Promise<void> {
  if (!Notifications) return;
  const job = (running ?? Promise.resolve()).then(() => writePlan(enabled, build, lang, force));
  running = job;
  try {
    await job;
  } finally {
    if (running === job) running = null;
  }
}

async function writePlan(enabled: boolean, build: () => PlannedNotif[], lang: Lang, force: boolean) {
  if (!Notifications) return;
  if (!enabled || !(await reminderGranted())) {
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
    await saveJSON(HASH_KEY, '');
    return;
  }
  const ui = uiLangOf(lang);
  await loadUiCatalog(ui);
  await loadUiStrings();
  setUiLang(ui);
  const exact = await exactAlarmPermission();
  const decision = schedulePrecision({
    platform: Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'other',
    canScheduleExactAlarms: exact === 'granted' ? true : exact === 'unsupported' ? null : false,
  });
  const plan = build().slice(0, 64);
  const hash = scheduleStamp(planHash(plan), { precision: decision.precision, version: currentAppVersionStamp() });
  const [prev, current] = await Promise.all([
    readJSON<string>(HASH_KEY, '').then((r) => (r.status === 'ok' ? r.value : '')),
    Notifications.getAllScheduledNotificationsAsync().catch(() => []),
  ]);
  const stillThere = plan.filter((e) => e.date.getTime() > Date.now() + 60000).length;
  if (!force && prev === hash && current.length >= stillThere && current.length > 0) return;
  await ensureChannel();
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const e of plan) {
    if (e.date.getTime() <= Date.now() + 2000) continue;
    await scheduleOne(e, decision.precision);
  }
  await saveJSON(HASH_KEY, hash);
}

async function scheduleOne(e: PlannedNotif, precision: SchedulePrecision) {
  if (!Notifications) return;
  const cue = !!e.playsAdhan;
  const channelId = cue ? ADHAN_CHANNEL_ID : e.kind === 'prayer' || e.kind === 'before' || e.kind === 'paused' || e.kind === 'suhur' || e.kind === 'iftar' ? CHANNEL : CHANNEL_OTHER;
  const content = {
    title: e.title,
    body: e.body,
    sound: cue ? ADHAN_CUE_SOUND : 'default',
    data: { url: e.url, kind: e.kind, playsAdhan: cue ? '1' : '0' },
  };
  const delivery = Platform.OS === 'android' ? androidDelivery(precision, isPriority(e) ? 'priority' : 'other') : undefined;
  const when = { type: Notifications.SchedulableTriggerInputTypes.DATE, date: e.date, ...(delivery ? { delivery } : {}) };
  try {
    await Notifications.scheduleNotificationAsync({ identifier: e.id, content, trigger: { ...when, channelId } });
  } catch {
    await Notifications.scheduleNotificationAsync({
      identifier: e.id,
      content: { ...content, sound: 'default' },
      trigger: { ...when, channelId: channelId === ADHAN_CHANNEL_ID ? CHANNEL : channelId },
    }).catch(() => {});
  }
}

/** Relit le stockage (tâche d’arrière-plan, réveil par le receveur). N’efface rien si la lecture échoue. */
export async function syncStoredReminders(trigger: RescheduleTrigger): Promise<void> {
  const read = await readJSON<Settings>('settings', DEFAULTS);
  if (read.status === 'error' || read.status === 'corrupt') return;
  const raw = read.value;
  const lang: Lang = raw?.lang && raw.lang in DICTS ? uiLangOf(raw.lang) : 'fr';
  const notif = {
    ...DEFAULTS.notif,
    ...raw?.notif,
    prayers: { ...DEFAULTS.notif.prayers, ...raw?.notif?.prayers },
    quiet: { ...DEFAULT_QUIET, ...raw?.notif?.quiet },
  };
  const place = isUsablePlace(raw?.place) ? raw.place : DEFAULT_PLACE;
  const s = { ...DEFAULTS, ...raw, lang, place, notif, madhab: raw?.madhab === 'hanafi' ? 'hanafi' as const : 'shafi' as const };
  const flag = await takeRescheduleFlag();
  setUiLang(lang);
  setHijriCalendar(s.hijriCalendar);
  const dispenseRead = await readJSON(DISPENSE_KEY, DEFAULT_DISPENSE);
  const dispense = normalizeDispense(dispenseRead.status === 'ok' ? dispenseRead.value : DEFAULT_DISPENSE);
  const ramRead = await readJSON('ramadan', DEFAULT_RAMADAN);
  const prefs = normalizeRamadan(ramRead.status === 'ok' ? ramRead.value : DEFAULT_RAMADAN);
  const fast = fastPlanOf(prefs, ramadanStatus(new Date(), s.hijriOffset ?? 0, prefs, hijriCalendar()));
  const tr = DICTS[lang];
  await scheduleBuiltPlan(
    !!s.reminders,
    () => planFor(new Date(), s, tr, (day) => pauseLevel(dispense, day), fast, lang),
    lang,
    flag != null || trigger === 'reboot' || trigger === 'package_replaced' || trigger === 'time_changed' || trigger === 'timezone_changed' || trigger === 'background',
  );
}
