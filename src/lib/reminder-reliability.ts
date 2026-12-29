/**
 * Fiabilité des rappels (P0-2, IOS-4) — module pur, sans plateforme.
 *
 * Google Play, « Exact alarm permission » (Play Console Help, Permissions and APIs
 * that Access Sensitive Information) : `USE_EXACT_ALARM` est réservé aux applications
 * dont la fonction principale est un réveil, un minuteur ou un calendrier.
 * Zikru est une application de prière et de dhikr : elle ne déclare que
 * `SCHEDULE_EXACT_ALARM`, que la personne accorde elle-même. Sans cet accord,
 * les rappels partent en alarme inexacte.
 */

/** Phrase du dernier créneau iOS. Apostrophe typographique, comme le reste de l’interface. */
export const RENEWAL_FR = 'Ouvrez Zikru pour continuer à recevoir l’adhan';

export type SchedulePrecision = 'exact' | 'inexact';
export type SchedulePlatform = 'android' | 'ios' | 'web' | 'other';

/**
 * Android 12+ : sans `SCHEDULE_EXACT_ALARM`, on n’appelle pas l’alarme exacte.
 * Une réponse inconnue est traitée comme un refus. iOS et le web n’ont pas cette permission.
 */
export function schedulePrecision(input: { platform: SchedulePlatform; canScheduleExactAlarms: boolean | null }): { precision: SchedulePrecision; warnInexact: boolean } {
  if (input.platform !== 'android') return { precision: 'exact', warnInexact: false };
  if (input.canScheduleExactAlarms === true) return { precision: 'exact', warnInexact: false };
  return { precision: 'inexact', warnInexact: true };
}

/** `alarmClock` seulement pour l’adhan, et seulement si l’alarme exacte est accordée. */
export function androidDelivery(precision: SchedulePrecision, tier: 'priority' | 'other'): 'alarmClock' | 'bestEffort' {
  return precision === 'exact' && tier === 'priority' ? 'alarmClock' : 'bestEffort';
}

export const RESCHEDULE_TRIGGERS = [
  'launch',
  'foreground',
  'midnight',
  'background',
  'reboot',
  'package_replaced',
  'time_changed',
  'timezone_changed',
  'city',
  'method',
] as const;
export type RescheduleTrigger = (typeof RESCHEDULE_TRIGGERS)[number];

export function shouldReschedule(trigger: string): trigger is RescheduleTrigger {
  return (RESCHEDULE_TRIGGERS as readonly string[]).includes(trigger);
}

/** Actions Android qui doivent refaire le plan. `TIME_SET` est le nom système de ACTION_TIME_CHANGED. */
export const ANDROID_RESCHEDULE_ACTIONS = [
  'android.intent.action.BOOT_COMPLETED',
  'android.intent.action.MY_PACKAGE_REPLACED',
  'android.intent.action.TIME_SET',
  'android.intent.action.TIMEZONE_CHANGED',
] as const;

export function triggerForAndroidAction(action: string): RescheduleTrigger | null {
  switch (action) {
    case 'android.intent.action.BOOT_COMPLETED':
      return 'reboot';
    case 'android.intent.action.MY_PACKAGE_REPLACED':
      return 'package_replaced';
    case 'android.intent.action.TIME_SET':
      return 'time_changed';
    case 'android.intent.action.TIMEZONE_CHANGED':
      return 'timezone_changed';
    default:
      return null;
  }
}

/** Ville ou méthode de calcul : le plan doit être refait. */
export function settingsRescheduleTriggers(prev: { city: string; method: string }, next: { city: string; method: string }): RescheduleTrigger[] {
  const out: RescheduleTrigger[] = [];
  if (prev.city !== next.city) out.push('city');
  if (prev.method !== next.method) out.push('method');
  return out;
}

/** Empreinte enregistrée : un changement de précision ou de version reprogramme, même si les heures sont identiques. */
export function scheduleStamp(planHash: string, extras: { precision: SchedulePrecision; version: string }): string {
  return `${planHash}|${extras.precision}|${extras.version}`;
}

export function appVersionStamp(version: string | null | undefined, build: string | null | undefined): string {
  return `${version || '0'}:${build || '0'}`;
}

/**
 * Français : la phrase fixe. Autre langue : la traduction du catalogue `L()` si elle est là,
 * sinon le dictionnaire (langues d’interface encore en relecture).
 */
export function renewalMessage(input: { lang: string; catalog: string | null; dictBody: string }): string {
  if (input.lang === 'fr') return RENEWAL_FR;
  if (input.catalog && input.catalog !== RENEWAL_FR) return input.catalog;
  return input.dictBody || RENEWAL_FR;
}

/** Fichier écrit par le receveur Android, lu au prochain passage JavaScript. */
export const RESCHEDULE_FLAG = 'zikru-reschedule-reason.txt';
