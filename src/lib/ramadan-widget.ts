/**
 * Instantané Ramadan pour le widget iOS (accueil + écran verrouillé) et l’activité en direct
 * (Dynamic Island + écran verrouillé). Pur : aucun module natif, testé par scripts/test-ramadan-widget.mjs.
 *
 * Le pont (`widget-bridge.ios.ts`) écrit cet instantané via expo-widgets dans le groupe d’apps
 * DÉJÀ configuré (`group.com.vibecode.zikru-76mpdv`). Ce module ne crée pas de groupe, ne change
 * aucun identifiant, et ne fait rien sur Android, le web, la tv, la montre ou le Mac.
 *
 * Repère : iftar (Maghrib) pendant les heures de jeûne, fin du suhur (Fajr − marge choisie, 0 par défaut)
 * pendant la nuit. Le jour (Jour X / N) suit `ramadanStatus`, donc le décalage hégirien des Réglages.
 */
import type { HijriCalendar } from './hijri';
import { dayKey, nextFastEvent, ramadanStatus, suhurEnd, type RamadanPrefs } from './ramadan';
import { hm, upcomingFard, type FardKey } from './widget-data';

/** Groupe d’apps iPhone déjà utilisé par l’extension WidgetKit. Ne pas le renommer. */
export const RAMADAN_APP_GROUP = 'group.com.vibecode.zikru-76mpdv';
export const RAMADAN_WIDGET_URL = 'zikru:///ramadan';

export type RamadanPhase = 'fasting' | 'night' | 'off';
export type RamadanWidgetLang = 'fr' | 'en' | 'ar' | 'de' | 'it';

export type RamadanCopy = {
  title: string;
  day: (d: number, n: number) => string;
  fasting: string;
  night: string;
  off: string;
  suhur: string;
  suhurShort: string;
  suhurMargin: (n: number) => string;
  iftar: string;
  iftarShort: string;
  next: string;
};

const COPY: Record<RamadanWidgetLang, RamadanCopy> = {
  fr: {
    title: 'Ramadan',
    day: (d, n) => `Jour ${d} / ${n}`,
    fasting: 'Jeûne',
    night: 'Nuit',
    off: 'Hors Ramadan',
    suhur: 'Fin du suhur',
    suhurShort: 'Suhur',
    suhurMargin: (n) => `Fin du suhur · ${n} min`,
    iftar: 'Iftar',
    iftarShort: 'Iftar',
    next: 'Prochaine prière',
  },
  en: {
    title: 'Ramadan',
    day: (d, n) => `Day ${d} / ${n}`,
    fasting: 'Fasting',
    night: 'Night',
    off: 'Outside Ramadan',
    suhur: 'Suhur ends',
    suhurShort: 'Suhur',
    suhurMargin: (n) => `Suhur ends · ${n} min`,
    iftar: 'Iftar',
    iftarShort: 'Iftar',
    next: 'Next prayer',
  },
  ar: {
    title: 'رمضان',
    day: (d, n) => `اليوم ${d} / ${n}`,
    fasting: 'صيام',
    night: 'ليل',
    off: 'خارج رمضان',
    suhur: 'نهاية السحور',
    suhurShort: 'السحور',
    suhurMargin: (n) => `نهاية السحور · ${n} د`,
    iftar: 'الإفطار',
    iftarShort: 'الإفطار',
    next: 'الصلاة التالية',
  },
  de: {
    title: 'Ramadan',
    day: (d, n) => `Tag ${d} / ${n}`,
    fasting: 'Fasten',
    night: 'Nacht',
    off: 'Außerhalb des Ramadan',
    suhur: 'Suhur-Ende',
    suhurShort: 'Suhur',
    suhurMargin: (n) => `Suhur-Ende · ${n} Min.`,
    iftar: 'Iftar',
    iftarShort: 'Iftar',
    next: 'Nächstes Gebet',
  },
  it: {
    title: 'Ramadan',
    day: (d, n) => `Giorno ${d} / ${n}`,
    fasting: 'Digiuno',
    night: 'Notte',
    off: 'Fuori dal Ramadan',
    suhur: 'Fine del suhur',
    suhurShort: 'Suhur',
    suhurMargin: (n) => `Fine del suhur · ${n} min`,
    iftar: 'Iftar',
    iftarShort: 'Iftar',
    next: 'Prossima preghiera',
  },
};

/** FR, EN, AR, et DE / IT (catalogues d’interface présents). Les autres langues restent en français. */
export function ramadanWidgetLang(lang: string): RamadanWidgetLang {
  if (lang === 'en') return 'en';
  if (lang === 'ar') return 'ar';
  if (lang === 'de' || lang === 'de-CH') return 'de';
  if (lang === 'it') return 'it';
  return 'fr';
}
export const ramadanCopy = (lang: string): RamadanCopy => COPY[ramadanWidgetLang(lang)];

/**
 * Plateforme qui a le droit d’écrire le widget ou l’activité.
 * iOS iPhone / iPad seulement. tvOS, Mac « Designed for iPad », Android, web et montre : non.
 */
export function ramadanRuntimePlatform(os: string, flags?: { tv?: boolean; mac?: boolean }): string {
  if (flags?.tv || flags?.mac) return 'other';
  return os === 'ios' ? 'ios' : os || 'other';
}
export function ramadanSurfacesEnabled(platform: string): { widget: boolean; liveActivity: boolean } {
  const ios = platform === 'ios';
  return { widget: ios, liveActivity: ios };
}

type Row = { key: string; time: Date };
export type RamadanWidgetProps = {
  active: boolean;
  title: string;
  dayLabel: string;
  day: number;
  length: number;
  year: number;
  status: string;
  phase: RamadanPhase;
  suhurLabel: string;
  suhurTime: string;
  iftarLabel: string;
  iftarTime: string;
  milestone: string;
  milestoneTime: string;
  at: number;
  from: number;
  nextLabel: string;
  nextName: string;
  nextTime: string;
  nextAt: number;
  nextFrom: number;
  place: string;
  inline: string;
  url: string;
};
export type RamadanActivityProps = {
  title: string;
  dayLabel: string;
  status: string;
  name: string;
  time: string;
  at: number;
  from: number;
  place: string;
  phase: 'fasting' | 'night';
};
export type RamadanTimelineEntry = { date: Date; props: RamadanWidgetProps };
export type RamadanSurfaces = { widget: RamadanWidgetProps | null; timeline: RamadanTimelineEntry[]; live: RamadanActivityProps | null };

export type RamadanSurfaceInput = {
  now: Date;
  today: Row[];
  tomorrow: Row[];
  offset: number;
  calendar?: HijriCalendar;
  prefs: RamadanPrefs;
  place: string;
  lang: string;
  prayerNames: Record<FardKey, string>;
  /** Interrupteur Réglages. Défaut sûr : false. */
  liveEnabled: boolean;
  /** Mode dispense : l’activité se termine ; le widget reste informatif. */
  paused?: boolean;
  platform: string;
  /** false : ActivityKit absent (ancien binaire, réglage système, hors iPhone). */
  activityKit?: boolean;
  /** false : extension WidgetKit absente. */
  widgets?: boolean;
};

const rowTime = (rows: Row[], key: string): Date | null => {
  const t = rows.find((r) => r.key === key)?.time;
  return t && Number.isFinite(t.getTime()) ? t : null;
};
const clock = (d: Date | null) => (d ? hm(d) : '—');

type Frame = { widget: RamadanWidgetProps; live: RamadanActivityProps | null };

function frameAt(input: RamadanSurfaceInput, now: Date): Frame {
  const copy = ramadanCopy(input.lang);
  const imsak = Math.max(0, input.prefs.imsakMin || 0);
  const st = ramadanStatus(now, input.offset, input.prefs, input.calendar);
  const inMonth = (k: string) => st.active && k >= st.start && k <= st.end;
  let ev = st.active ? nextFastEvent(now, input.today, input.tomorrow, imsak, inMonth) : null;
  let suppressed = false;
  // Sans Maghrib calculé, on n’invente pas l’iftar et on ne saute pas à la nuit suivante.
  if (st.active && ev?.kind === 'suhur' && ev.day !== dayKey(now)) {
    const fT = rowTime(input.today, 'fajr');
    const mT = rowTime(input.today, 'maghrib');
    if (fT && now.getTime() >= suhurEnd(fT, imsak).getTime() && !mT) {
      ev = null;
      suppressed = true;
    }
  }
  const phase: RamadanPhase = !st.active ? 'off' : ev?.kind === 'iftar' || suppressed ? 'fasting' : 'night';
  const from = now.getTime();
  const at = ev && ev.at.getTime() > from ? ev.at.getTime() : 0;
  const milestone = !ev ? '' : ev.kind === 'iftar' ? copy.iftar : imsak > 0 ? copy.suhurMargin(imsak) : copy.suhur;
  const milestoneTime = ev ? hm(ev.at) : '';
  const nxt = upcomingFard(input.today, input.tomorrow, now)[0];
  const nextAt = nxt && nxt.time.getTime() > from ? nxt.time.getTime() : 0;
  const nextName = nxt ? input.prayerNames[nxt.key] || nxt.key : '';
  const nextTime = nxt ? hm(nxt.time) : '';
  const active = st.active;
  const dayLabel = active && st.day > 0 ? copy.day(st.day, st.length) : '';
  const status = !active ? copy.off : phase === 'fasting' ? copy.fasting : copy.night;
  const fajr = rowTime(input.today, 'fajr');
  const maghrib = rowTime(input.today, 'maghrib');
  const inline = !active
    ? nextName
      ? `${status} · ${nextName} ${nextTime}`
      : status
    : milestone
      ? `${dayLabel} · ${milestone} ${milestoneTime}`
      : dayLabel || status;
  const widget: RamadanWidgetProps = {
    active,
    title: copy.title,
    dayLabel,
    day: active ? st.day : 0,
    length: active ? st.length : 0,
    year: st.year,
    status,
    phase,
    suhurLabel: copy.suhurShort,
    suhurTime: active ? clock(fajr ? suhurEnd(fajr, imsak) : null) : '—',
    iftarLabel: copy.iftarShort,
    iftarTime: active ? clock(maghrib) : '—',
    milestone,
    milestoneTime,
    at,
    from,
    nextLabel: copy.next,
    nextName,
    nextTime,
    nextAt,
    nextFrom: nextAt ? from : 0,
    place: input.place,
    inline,
    url: RAMADAN_WIDGET_URL,
  };
  const live: RamadanActivityProps | null =
    input.liveEnabled && !input.paused && active && ev && at > from && (phase === 'fasting' || phase === 'night')
      ? {
          title: copy.title,
          dayLabel,
          status,
          name: milestone,
          time: milestoneTime,
          at,
          from,
          place: input.place,
          phase,
        }
      : null;
  return { widget, live };
}

/**
 * Instantané courant, chronologie (le widget bascule au repère sans rouvrir l’app)
 * et activité en direct (null = ne pas démarrer, ou terminer celle qui tourne).
 */
export function buildRamadanSurfaces(input: RamadanSurfaceInput): RamadanSurfaces {
  const gates = ramadanSurfacesEnabled(input.platform);
  if (!gates.widget && !gates.liveActivity) return { widget: null, timeline: [], live: null };
  const first = frameAt(input, input.now);
  const publishWidget = gates.widget && input.widgets !== false;
  const allowLive = gates.liveActivity && input.activityKit !== false;
  const timeline: RamadanTimelineEntry[] = [];
  if (publishWidget) {
    let cursor = input.now;
    for (let i = 0; i < 6; i++) {
      const snap = i === 0 ? first : frameAt(input, cursor);
      timeline.push({ date: new Date(snap.widget.from), props: snap.widget });
      if (!snap.widget.active || snap.widget.at <= cursor.getTime()) break;
      const next = snap.widget.at + 1;
      if (next <= cursor.getTime()) break;
      cursor = new Date(next);
    }
  }
  return { widget: publishWidget ? first.widget : null, timeline, live: allowLive ? first.live : null };
}
