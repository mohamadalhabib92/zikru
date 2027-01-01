import { CalculationMethod, CalculationParameters, Coordinates, HighLatitudeRule, Madhab, PrayerTimes, Qibla } from 'adhan';

/** Horaires calculés 100 % hors-ligne (bibliothèque open-source « adhan », MIT). Aucun appel réseau. */
export const METHODS = {
  MuslimWorldLeague: 'Muslim World League (Fajr 18°, Isha 17°)',
  Egyptian: 'Egyptian General Authority of Survey (19,5° / 17,5°)',
  Karachi: 'University of Islamic Sciences, Karachi (18° / 18°)',
  UmmAlQura: 'Umm al-Qura, La Mecque (18,5° / 90 min)',
  Dubai: 'Dubaï (18,2° / 18,2°)',
  MoonsightingCommittee: 'Moonsighting Committee Worldwide',
  NorthAmerica: 'ISNA — Amérique du Nord (15° / 15°)',
  Kuwait: 'Koweït (18° / 17,5°)',
  Qatar: 'Qatar (18° / 90 min)',
  Singapore: 'Singapour (20° / 18°)',
  Turkey: 'Diyanet — Turquie',
  Tehran: 'Institut de géophysique, Téhéran',
  UOIF: 'UOIF / Musulmans de France (12° / 12°)',
} as const;
export type MethodKey = keyof typeof METHODS;

/** Méthodes sans fabrique « adhan » : angles publiés (UOIF = 12°/12°, méthode 12 d’AlAdhan / PrayTimes). */
const CUSTOM: Partial<Record<MethodKey, { fajr: number; isha: number }>> = { UOIF: { fajr: 12, isha: 12 } };

export const isMethodKey = (k: unknown): k is MethodKey => typeof k === 'string' && Object.prototype.hasOwnProperty.call(METHODS, k);

/** Règle hautes latitudes (Fajr/Isha quand le crépuscule ne finit pas) : « auto » = recommandée par adhan selon la latitude. */
export const HIGH_LAT_RULES = ['auto', 'middleofthenight', 'seventhofthenight', 'twilightangle'] as const;
export type HighLatChoice = (typeof HIGH_LAT_RULES)[number];

/** Options locales de calcul : ajustements ±minutes et horaires fixes de la mosquée (prioritaires sur le calcul). */
export type PrayerOpts = {
  highLat?: HighLatChoice;
  /** Minutes ajoutées à l’heure calculée (−30…+30), par prière. Sans effet sur un horaire de mosquée. */
  adjust?: Partial<Record<PrayerKey, number>>;
  mosque?: { enabled: boolean; name?: string; times: Partial<Record<PrayerKey, string>> };
};
export const DEFAULT_PRAYER_OPTS: PrayerOpts = { highLat: 'auto', adjust: {}, mosque: { enabled: false, times: {} } };
export const ADJUST_LIMIT = 30;

/** « HH:MM » valide → minutes depuis minuit, sinon null. */
export function parseHHMM(v: string | undefined | null): number | null {
  const m = /^\s*(\d{1,2})[:h.](\d{2})\s*$/.exec(v ?? '');
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  return h < 24 && mi < 60 ? h * 60 + mi : null;
}
export const clampAdj = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(-ADJUST_LIMIT, Math.min(ADJUST_LIMIT, Math.round(n))) : 0);

export type PrayerRow = { key: PrayerKey; time: Date; source: 'calc' | 'mosque' };

export const PRAYER_KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type PrayerKey = (typeof PRAYER_KEYS)[number];
export type PrayerState = 'past' | 'current' | 'next' | 'upcoming';

export type Place = { lat: number; lng: number; label: string; source: 'gps' | 'manual' | 'example'; updatedAt?: string; tz?: string };

export const CITIES: Place[] = [
  { label: 'Lausanne', lat: 46.5197, lng: 6.6323, source: 'manual', tz: 'Europe/Zurich' },
  { label: 'Genève', lat: 46.2044, lng: 6.1432, source: 'manual', tz: 'Europe/Zurich' },
  { label: 'Prilly', lat: 46.5363, lng: 6.6031, source: 'manual', tz: 'Europe/Zurich' },
  { label: 'Fribourg', lat: 46.8065, lng: 7.1619, source: 'manual', tz: 'Europe/Zurich' },
  { label: 'Neuchâtel', lat: 46.99, lng: 6.9293, source: 'manual', tz: 'Europe/Zurich' },
  { label: 'Sion', lat: 46.2331, lng: 7.3606, source: 'manual', tz: 'Europe/Zurich' },
  { label: 'Berne', lat: 46.948, lng: 7.4474, source: 'manual', tz: 'Europe/Zurich' },
  { label: 'Bâle', lat: 47.5596, lng: 7.5886, source: 'manual', tz: 'Europe/Zurich' },
  { label: 'Zurich', lat: 47.3769, lng: 8.5417, source: 'manual', tz: 'Europe/Zurich' },
  { label: 'Lugano', lat: 46.0037, lng: 8.9511, source: 'manual', tz: 'Europe/Zurich' },
  { label: 'Dakar', lat: 14.7167, lng: -17.4677, source: 'manual', tz: 'Africa/Dakar' },
  { label: 'Nouakchott', lat: 18.0735, lng: -15.9582, source: 'manual', tz: 'Africa/Nouakchott' },
  { label: 'Bamako', lat: 12.6392, lng: -8.0029, source: 'manual', tz: 'Africa/Bamako' },
  { label: 'Paris', lat: 48.8566, lng: 2.3522, source: 'manual', tz: 'Europe/Paris' },
];
export const DEFAULT_PLACE: Place = { ...CITIES[0], source: 'example' };

/** Ajoute le fuseau d’une ville déjà connue, sans changer le lieu choisi. */
export function migratePlaceTz(place: Place): Place {
  if (place.tz) return place;
  const hit = CITIES.find((c) => c.label === place.label && Math.abs(c.lat - place.lat) < 0.05 && Math.abs(c.lng - place.lng) < 0.05);
  return hit?.tz ? { ...place, tz: hit.tz } : place;
}

/** Intl peut lever (fuseau inconnu, moteur sans hourCycle). Le démarrage ne doit pas en dépendre. */
function zonedParts(date: Date, tz: string, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormatPart[] | null {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: tz, ...opts }).formatToParts(date);
  } catch {
    return null;
  }
}

/** Jour civil de la ville, lu ensuite par adhan via getFullYear/getMonth/getDate. */
export function cityCalendarDate(now: Date, tz: string | undefined): Date {
  if (!tz) return now;
  const parts = zonedParts(now, tz, { year: 'numeric', month: '2-digit', day: '2-digit' });
  if (!parts) return now;
  const num = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const year = num('year');
  const month = num('month');
  const day = num('day');
  if (![year, month, day].every((n) => Number.isFinite(n) && n > 0)) return now;
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

/** Instant dont l’heure murale dans `tz` est hour:minute le jour civil de `day`. */
export function zonedWallTime(day: Date, hour: number, minute: number, tz: string | undefined): Date {
  if (!tz) return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute, 0, 0);
  const y = day.getFullYear();
  const m = day.getMonth();
  const d = day.getDate();
  let utc = Date.UTC(y, m, d, hour, minute, 0);
  for (let i = 0; i < 3; i++) {
    const shown = zonedParts(new Date(utc), tz, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    if (!shown) return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute, 0, 0);
    const get = (t: string) => Number(shown.find((p) => p.type === t)?.value);
    const wanted = Date.UTC(y, m, d, hour, minute);
    const got = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
    utc += wanted - got;
  }
  return new Date(utc);
}

/** Coordonnées utilisables. Un lieu illisible (stockage abîmé) ne doit pas faire planter les horaires. */
export function isUsablePlace(place: { lat?: unknown; lng?: unknown } | null | undefined): place is Place {
  const lat = place?.lat;
  const lng = place?.lng;
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

function placeOrDefault(place: Place): Place {
  return isUsablePlace(place) ? place : DEFAULT_PLACE;
}

export function computeDay(date: Date, place: Place, method: MethodKey, madhab: 'shafi' | 'hanafi', opts?: PrayerOpts): PrayerRow[] {
  const here = migratePlaceTz(placeOrDefault(place));
  const day = cityCalendarDate(date, here.tz);
  const coords = new Coordinates(here.lat, here.lng);
  const key = isMethodKey(method) ? method : 'MuslimWorldLeague';
  const custom = CUSTOM[key];
  const params = custom ? new CalculationParameters('Other', custom.fajr, custom.isha) : CalculationMethod[key as Exclude<MethodKey, 'UOIF'>]();
  params.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  const hl = opts?.highLat;
  params.highLatitudeRule = hl && hl !== 'auto' && HIGH_LAT_RULES.includes(hl) ? hl : HighLatitudeRule.recommended(coords);
  for (const k of PRAYER_KEYS) params.adjustments[k] = clampAdj(opts?.adjust?.[k]);
  const pt = new PrayerTimes(coords, day, params);
  const rows: PrayerRow[] = PRAYER_KEYS.map((k) => ({ key: k, time: pt[k] as Date, source: 'calc' }));
  const mosque = opts?.mosque;
  if (!mosque?.enabled) return rows;
  // Horaires de ma mosquée : prioritaires, sauf s’ils cassent l’ordre de la journée (saisie erronée → calcul conservé).
  const out = rows.map((r) => {
    const min = parseHHMM(mosque.times?.[r.key]);
    if (min == null) return r;
    return { key: r.key, time: zonedWallTime(day, Math.floor(min / 60), min % 60, here.tz), source: 'mosque' as const };
  });
  for (let guard = 0; guard < out.length; guard++) {
    const bad = out.findIndex((r, i) => i > 0 && r.time.getTime() <= out[i - 1].time.getTime());
    if (bad === -1) break;
    const j = out[bad].source === 'mosque' ? bad : bad - 1;
    out[j] = rows[j];
  }
  return out;
}

/** États passé / actuel / prochain — un seul calcul pour tous les écrans. */
export function withStates<T extends { key: PrayerKey; time: Date }>(list: T[], now: Date, tomorrowFajr: Date) {
  let nextIdx = list.findIndex((p) => p.time.getTime() > now.getTime());
  const currentIdx = nextIdx === -1 ? list.length - 1 : nextIdx - 1;
  const rows = list.map((p, i) => ({
    ...p,
    state: (i === currentIdx && p.key !== 'sunrise' ? 'current' : i === nextIdx ? 'next' : i < (nextIdx === -1 ? list.length : nextIdx) ? 'past' : 'upcoming') as PrayerState,
  }));
  const next = nextIdx === -1 ? { key: 'fajr' as PrayerKey, time: tomorrowFajr } : list[nextIdx];
  return { rows, next };
}

export function qiblaBearing(place: Place): number {
  const here = placeOrDefault(place);
  return Qibla(new Coordinates(here.lat, here.lng));
}

export function distanceToKaabaKm(place: Place): number {
  const here = placeOrDefault(place);
  const R = 6371;
  const [la1, lo1, la2, lo2] = [here.lat, here.lng, 21.4225, 39.8262].map((d) => (d * Math.PI) / 180);
  const a = Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin((lo2 - lo1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function hhmm(d: Date, tz?: string) {
  const local = () => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (!tz) return local();
  const parts = zonedParts(d, tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  if (!parts) return local();
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
}
export function countdown(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(m / 60);
  return h > 0 ? `${h} h ${String(m % 60).padStart(2, '0')}` : `${m} min`;
}

/** Sous deux minutes, l’accueil iPhone rafraîchit chaque seconde. Au-delà, toutes les 30 s. */
export function prayerClockTick(ms: number): number {
  return ms <= 120_000 ? 1000 : 30_000;
}

/**
 * Temps restant avant la prochaine prière, avec l’unité.
 * Sous une minute : les secondes (le compte arrondi en minutes affichait « 0 min »).
 */
export function countdownClock(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  if (sec >= 3600) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h} h ${String(m).padStart(2, '0')} min`;
  }
  if (sec >= 60) return `${Math.floor(sec / 60)} min`;
  return `${sec} s`;
}

export const AR_NAMES: Record<PrayerKey, string> = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
