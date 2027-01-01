import { requireOptionalNativeModule } from 'expo';
import '@/lib/mac-native';
import { isIosAppOnMac } from '@/lib/mac';
import type { LiveActivity, LiveActivityFactory, Widget } from 'expo-widgets';
import type { RamadanActivityProps, RamadanTimelineEntry, RamadanWidgetProps } from './ramadan-widget';
import type { DhikrProps, NextPrayerProps, PrayerActivityProps, TasbihProps } from './widget-data';
import type { WidgetPayload } from './widget-bridge';

/**
 * iOS : widgets (accueil + écran verrouillé) et activité en direct via expo-widgets.
 * Chargement paresseux et protégé : un binaire sans l’extension (ancienne version, ZIKRU_NO_WIDGETS=1)
 * ne plante pas — tout devient sans effet.
 */
const native = requireOptionalNativeModule('ExpoWidgets');
/** Les mises en page widget importent @expo/ui, qui appelle requireNativeModule('ExpoUI'). */
const expoUi = requireOptionalNativeModule('ExpoUI');
const widgetLayoutsReady = !!native && !!expoUi;
type Mods = { next: Widget<NextPrayerProps>; tasbih: Widget<TasbihProps>; dhikr: Widget<DhikrProps>; live: LiveActivityFactory<PrayerActivityProps> };
let mods: Mods | null | undefined;
function load(): Mods | null {
  if (mods !== undefined) return mods;
  // Ne pas require() les mises en page si ExpoUI manque : Metro signale l’erreur
  // comme fatale avant le catch, et expo-updates abort le lancement.
  if (!widgetLayoutsReady) return (mods = null);
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    mods = {
      next: require('../../widgets/ios/NextPrayer').default,
      tasbih: require('../../widgets/ios/Tasbih').default,
      dhikr: require('../../widgets/ios/DailyDhikr').default,
      live: require('../../widgets/ios/PrayerActivity').default,
    };
    /* eslint-enable @typescript-eslint/no-require-imports */
  } catch {
    mods = null;
  }
  return mods;
}

/** Chargé à part : un échec ici ne retire pas les widgets déjà en place (prière, tasbih, dhikr). */
type RamadanMods = { widget: Widget<RamadanWidgetProps>; live: LiveActivityFactory<RamadanActivityProps> };
let ramadanMods: RamadanMods | null | undefined;
function loadRamadan(): RamadanMods | null {
  if (ramadanMods !== undefined) return ramadanMods;
  if (!widgetLayoutsReady || isIosAppOnMac()) return (ramadanMods = null);
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    ramadanMods = {
      widget: require('../../widgets/ios/Ramadan').default,
      live: require('../../widgets/ios/RamadanActivity').default,
    };
    /* eslint-enable @typescript-eslint/no-require-imports */
  } catch {
    ramadanMods = null;
  }
  return ramadanMods;
}

export const widgetsAvailable = widgetLayoutsReady && !isIosAppOnMac();
export const liveActivityAvailable = widgetsAvailable;

export function pushWidgets(p: Partial<WidgetPayload>): void {
  if (isIosAppOnMac()) return;
  const m = load();
  if (!m) return;
  try {
    if (p.timeline) {
      if (p.timeline.length) m.next.updateTimeline(p.timeline);
    }
    if (p.tasbih) m.tasbih.updateSnapshot(p.tasbih);
    if (p.dhikr) m.dhikr.updateSnapshot(p.dhikr);
  } catch {
    /* widget non installé ou extension absente : sans effet */
  }
}

/** Démarre, met à jour ou termine l’unique activité « prochaine prière ». `null` = aucune activité. */
export async function syncLiveActivity(p: PrayerActivityProps | null): Promise<void> {
  if (isIosAppOnMac()) return;
  const m = load();
  if (!m) return;
  try {
    const list: LiveActivity<PrayerActivityProps>[] = m.live.getInstances();
    if (!p) {
      await Promise.all(list.map((a) => a.end('immediate')));
      return;
    }
    if (Date.now() >= p.at) {
      await Promise.all(list.map((a) => a.end('immediate')));
      return;
    }
    // staleDate = heure de la prière : le minuteur s’arrête à 0 et iOS grise l’activité.
    // L’app la termine ou la remplace dès qu’elle est ouverte, ou au minuteur de widget-sync.
    const stale = new Date(p.at);
    const [first, ...rest] = list;
    await Promise.all(rest.map((a) => a.end('immediate')));
    if (first) await first.update(p, stale);
    else m.live.start(p, 'zikru:///prayers', stale);
  } catch {
    /* activités désactivées par l’utilisateur dans Réglages iOS : sans effet */
  }
}

/** Écrit la chronologie Ramadan dans le groupe d’apps de l’extension (aucun autre groupe). */
export function pushRamadanWidget(timeline: RamadanTimelineEntry[]): void {
  if (isIosAppOnMac()) return;
  const m = loadRamadan();
  if (!m || !timeline.length) return;
  try {
    m.widget.updateTimeline(timeline);
  } catch {
    /* extension absente de ce binaire : sans effet */
  }
}

/**
 * Démarre, met à jour ou termine l’unique activité Ramadan.
 * `null` (hors Ramadan, interrupteur coupé, ActivityKit absent) termine l’activité tout de suite.
 */
export async function syncRamadanLiveActivity(p: RamadanActivityProps | null): Promise<void> {
  if (isIosAppOnMac()) return;
  const m = loadRamadan();
  if (!m) return;
  try {
    const list: LiveActivity<RamadanActivityProps>[] = m.live.getInstances();
    if (!p) {
      await Promise.all(list.map((a) => a.end('immediate')));
      return;
    }
    if (Date.now() >= p.at) {
      await Promise.all(list.map((a) => a.end('immediate')));
      return;
    }
    const stale = new Date(p.at);
    const [first, ...rest] = list;
    await Promise.all(rest.map((a) => a.end('immediate')));
    if (first) await first.update(p, stale);
    else m.live.start(p, 'zikru:///ramadan', stale);
  } catch {
    /* activités désactivées dans Réglages iOS, ou ActivityKit indisponible : sans effet */
  }
}
