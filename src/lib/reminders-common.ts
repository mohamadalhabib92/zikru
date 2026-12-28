import type { Dict, Lang } from './i18n';
import { L, lookup } from './l10n';
import { computeDay, type MethodKey, type Place, type PrayerOpts } from './prayer';
import { buildPlan, type FastPlan, type NotifPrefs, type PauseFn, type PlanLabels } from './notify-plan';
import { RENEWAL_FR, renewalMessage } from './reminder-reliability';

export function planLabels(tr: Dict, place: string): PlanLabels {
  return {
    prayer: { fajr: tr.fajr, dhuhr: tr.dhuhr, asr: tr.asr, maghrib: tr.maghrib, isha: tr.isha },
    place,
    atTime: tr.notif_at,
    inMin: (n) => tr.notif_in.replace('{n}', String(n)),
    kahfTitle: tr.kahf_t,
    kahfBody: tr.kahf_b,
    jumuaTitle: tr.jumua_t,
    jumuaBody: tr.jumua_b,
    morningTitle: tr.am_t,
    eveningTitle: tr.pm_t,
    adhkarBody: tr.adhkar_b,
    wirdMorning: tr.wird_am,
    wirdEvening: tr.wird_pm,
    wazifa: tr.wazifa_t,
    hailala: tr.hailala_t,
    wirdBody: tr.wird_b,
    quranTitle: tr.quran_rem_t,
    quranBody: tr.quran_rem_b,
    pausedTitle: tr.paused_t,
    pausedBody: tr.paused_b,
    recapTitle: tr.recap_t,
    recapBody: tr.recap_b,
    suhurTitle: (end) => tr.ram_suhur_t.replace('{t}', end),
    suhurBody: (fajr) => tr.ram_suhur_b.replace('{f}', fajr).replace('{p}', place),
    iftarTitle: tr.ram_iftar,
    iftarBody: tr.ram_iftar_b,
    zakatTitle: tr.ram_zakat_t,
    zakatBody: tr.ram_zakat_b,
    gratTitle: tr.grat_t,
    gratBody: tr.grat_b,
  };
}

/**
 * Dernière notification de la fenêtre. `L()` fournit en / ar / de quand le catalogue est chargé ;
 * les autres langues gardent leur dictionnaire.
 */
export function localizedRenewal(tr: Dict, lang: Lang): string {
  const via = L(RENEWAL_FR, undefined, lang);
  return renewalMessage({ lang, catalog: via === RENEWAL_FR ? lookup(RENEWAL_FR, lang) : via, dictBody: tr.paused_b });
}

export type PlanInput = { place: Place; method: MethodKey; madhab: 'shafi' | 'hanafi'; notif: NotifPrefs; prayer?: PrayerOpts };
/** `pause` : mode dispense (local) — retire les rappels liés à la prière les jours concernés. `fast` : rappels du Ramadan (facultatifs). */
export function planFor(now: Date, s: PlanInput, tr: Dict, pause?: PauseFn, fast?: FastPlan, lang: Lang = 'fr') {
  const labels: PlanLabels = { ...planLabels(tr, s.place.label) };
  const renewal = localizedRenewal(tr, lang);
  labels.pausedTitle = renewal;
  labels.pausedBody = renewal;
  return buildPlan(now, (d) => computeDay(d, s.place, s.method, s.madhab, s.prayer), s.notif, labels, 63, 30, pause, fast);
}
