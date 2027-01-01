import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { useData } from './data';
import { useDispense } from './dispense-context';
import { toHijri } from './hijri';
import { isIosAppOnMac } from './mac';
import { useRamadan } from './ramadan-store';
import { buildRamadanSurfaces, ramadanRuntimePlatform } from './ramadan-widget';
import { AR_NAMES, computeDay } from './prayer';
import { useSettings } from './settings';
import { useShared } from './shared-state';
import { liveActivityAvailable, pushRamadanWidget, pushWidgets, syncLiveActivity, syncRamadanLiveActivity, widgetsAvailable } from './widget-bridge';
import { dhikrProps, liveActivityFor, prayerTimeline, tasbihProps, type WidgetLang } from './widget-data';
import { widgetPrefs } from './widget-store';

/**
 * Tient les widgets à jour depuis l’app (aucun réseau, aucun serveur) :
 * horaires recalculés sur l’appareil, tasbih (avec un délai pour ne pas écrire à chaque appui),
 * dhikr du jour approuvé et sourcé, et l’activité en direct si l’utilisateur l’a activée.
 */
export function useWidgetSync() {
  const { s, t: tr, ready } = useSettings();
  const { content, tasbih, ready: dataReady } = useData();
  const { pausedToday } = useDispense();
  const [prefs, , prefsReady] = useShared(widgetPrefs);
  const { st: rst, prefs: rp } = useRamadan();
  const ram = { active: rst.active, imsakMin: rp.imsakMin, prefs: rp };
  const lang: WidgetLang = s.lang === 'ar' || s.lang === 'en' ? s.lang : s.lang === 'de' || s.lang === 'de-CH' ? 'de' : 'fr';
  const latest = useRef({ s, tr, content, prefs, pausedToday, lang, ram });
  useEffect(() => {
    latest.current = { s, tr, content, prefs, pausedToday, lang, ram };
  });

  // Prières + dhikr du jour + activité en direct : au démarrage, au retour au premier plan, à minuit.
  useEffect(() => {
    if (!widgetsAvailable || !ready || !dataReady || !prefsReady) return;
    let endTimer: ReturnType<typeof setTimeout> | undefined;
    const run = () => {
      try {
      const { s: cur, tr: t, content: c, prefs: p, pausedToday: paused, lang: lg, ram: rm } = latest.current;
      const now = new Date();
      const today = computeDay(now, cur.place, cur.method, cur.madhab, cur.prayer);
      const tomorrow = computeDay(new Date(now.getTime() + 86400000), cur.place, cur.method, cur.madhab, cur.prayer);
      const names = { title: t.w_next, place: cur.place.label, rtl: cur.lang === 'ar', names: { fajr: t.fajr, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha }, namesAr: { fajr: AR_NAMES.fajr, dhuhr: AR_NAMES.dhuhr, asr: AR_NAMES.asr, maghrib: AR_NAMES.maghrib, isha: AR_NAMES.isha } };
      pushWidgets({ timeline: prayerTimeline(today, tomorrow, now, names), dhikr: dhikrProps(c, now, lg, t.w_dhikr, t.w_none) });
      const live = p.live && !paused ? liveActivityFor(today, tomorrow, now, { ...names, suhur: t.w_suhur, iftar: t.w_iftar, suhurMargin: t.w_suhur_m.replace('{n}', String(rm.imsakMin)) }, { on: p.ramadan, hijriMonth: toHijri(now, cur.hijriOffset).month, active: rm.active, imsakMin: rm.imsakMin }) : null;
      void syncLiveActivity(live);
      const platform = ramadanRuntimePlatform(Platform.OS, { tv: Platform.isTV === true, mac: isIosAppOnMac() });
      const surfaces = buildRamadanSurfaces({
        now,
        today,
        tomorrow,
        offset: cur.hijriOffset,
        calendar: cur.hijriCalendar,
        prefs: rm.prefs,
        place: cur.place.label,
        lang: cur.lang,
        prayerNames: names.names,
        liveEnabled: p.ramadanLive === true,
        paused,
        platform,
        activityKit: liveActivityAvailable,
        widgets: widgetsAvailable,
      });
      if (surfaces.timeline.length) pushRamadanWidget(surfaces.timeline);
      void syncRamadanLiveActivity(surfaces.live);
      clearTimeout(endTimer);
      const ends = [live?.at, surfaces.live?.at].filter((at): at is number => typeof at === 'number' && at > now.getTime());
      if (ends.length) {
        const wait = Math.max(250, Math.min(...ends) - now.getTime() + 400);
        endTimer = setTimeout(run, wait);
      }
      } catch {
        /* un horaire ou un widget ne doit pas fermer l’app */
      }
    };
    run();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && run());
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      const n = new Date();
      timer = setTimeout(
        () => {
          run();
          arm();
        },
        new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 1).getTime() - n.getTime(),
      );
    };
    arm();
    return () => {
      sub.remove();
      clearTimeout(timer);
      clearTimeout(endTimer);
    };
  }, [ready, dataReady, prefsReady, s.place, s.method, s.madhab, s.prayer, s.lang, s.hijriOffset, s.hijriCalendar, prefs.live, prefs.ramadan, prefs.ramadanLive, pausedToday, content, ram.active, ram.imsakMin, rp]);

  // Tasbih : écriture différée (1,5 s après le dernier appui).
  useEffect(() => {
    if (!widgetsAvailable || !dataReady) return;
    const id = setTimeout(() => {
      const c = latest.current.content.find((x) => x.id === tasbih.dhikrId);
      pushWidgets({ tasbih: tasbihProps(tasbih, c?.transliteration ?? '', latest.current.tr.w_tasbih, latest.current.lang === 'ar') });
    }, 1500);
    return () => clearTimeout(id);
  }, [tasbih, dataReady, s.lang]);
}
