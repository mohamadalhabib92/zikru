/**
 * Pont widgets — version web / par défaut : rien à faire (pas de widgets ni d’activité en direct).
 * Les versions `.ios.ts` et `.android.ts` écrivent dans le groupe d’apps via expo-widgets.
 */
import type { RamadanActivityProps, RamadanWidgetProps } from './ramadan-widget';
import type { DhikrProps, NextPrayerProps, PrayerActivityProps, TasbihProps } from './widget-data';

export type WidgetPayload = { timeline: { date: Date; props: NextPrayerProps }[]; tasbih: TasbihProps; dhikr: DhikrProps };
export type RamadanWidgetTimeline = { date: Date; props: RamadanWidgetProps }[];

export const widgetsAvailable = false;
export const liveActivityAvailable = false;
export function pushWidgets(_p: Partial<WidgetPayload>): void {}
export async function syncLiveActivity(_p: PrayerActivityProps | null): Promise<void> {}
/** Web et toute plateforme sans extension : rien à écrire, rien à démarrer. */
export function pushRamadanWidget(_timeline: RamadanWidgetTimeline): void {}
export async function syncRamadanLiveActivity(_p: RamadanActivityProps | null): Promise<void> {}
