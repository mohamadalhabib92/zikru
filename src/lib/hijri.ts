/**
 * CALENDRIER HÉGIRIEN — SOURCE DE VÉRITÉ UNIQUE (Phase 1, point 1).
 *
 * Tous les écrans affichent la date hégirienne via `toHijri()` / `formatHijri()` de ce module,
 * jamais via un autre calcul. Option (Pass 4) : calendrier Umm al-Qura, lu hors ligne dans les données
 * ICU du système (Intl « islamic-umalqura ») UNIQUEMENT si un auto-contrôle sur des dates publiées
 * réussit au démarrage ; sinon repli automatique et signalé sur le calendrier tabulaire
 * (Intl « islamic » n'est pas fiable partout, notamment sous Hermes).
 *
 * Méthode : calendrier hégirien tabulaire (arithmétique, époque « civile » du vendredi
 * 16 juillet 622 julien = JDN 1948440), cycle de 30 ans avec 11 années abondantes
 * (années où (14 + 11·a) mod 30 < 11). Mois impairs = 30 j, mois pairs = 29 j,
 * Dhou al-Hijja = 30 j les années abondantes.
 *
 * Limite assumée : le calendrier tabulaire peut différer de ±1–2 jours de l'observation
 * du croissant ou d'Umm al-Qura. L'utilisateur peut appliquer un décalage (−2…+2 j)
 * dans Réglages ; le décalage est pris en compte partout (une seule fonction).
 * Le jour hégirien est ici le jour civil (minuit → minuit), pas le coucher du soleil.
 */

export type HijriDate = { year: number; month: number; day: number };

const EPOCH = 1948440; // JDN du 1 Muharram 1 AH (civil)

/** JDN (jour julien à midi) d'une date grégorienne proléptique. */
export function gregorianToJdn(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

export function jdnToGregorian(jdn: number): { year: number; month: number; day: number } {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  return { day: e - Math.floor((153 * m + 2) / 5) + 1, month: m + 3 - 12 * Math.floor(m / 10), year: 100 * b + d - 4800 + Math.floor(m / 10) };
}

export function isHijriLeapYear(year: number): boolean {
  return (((14 + 11 * year) % 30) + 30) % 30 < 11;
}

export function daysInHijriMonth(year: number, month: number): number {
  if (month === 12) return isHijriLeapYear(year) ? 30 : 29;
  return month % 2 === 1 ? 30 : 29;
}

export function hijriToJdn(year: number, month: number, day: number): number {
  return day + Math.ceil(29.5 * (month - 1)) + (year - 1) * 354 + Math.floor((3 + 11 * year) / 30) + EPOCH - 1;
}

export function jdnToHijri(jdn: number): HijriDate {
  const year = Math.floor((30 * (jdn - EPOCH) + 10646) / 10631);
  const month = Math.min(12, Math.ceil((jdn - (29 + hijriToJdn(year, 1, 1))) / 29.5) + 1);
  const day = jdn - hijriToJdn(year, month, 1) + 1;
  return { year, month, day };
}

// ——— Calendrier choisi : tabulaire (défaut) ou Umm al-Qura (si l’appareil le fournit correctement) ———
export type HijriCalendar = 'tabular' | 'umalqura';
let CAL: HijriCalendar = 'tabular';
let uqFmt: Intl.DateTimeFormat | null | undefined;
const uqCache = new Map<number, HijriDate | null>();

function uqAt(f: Intl.DateTimeFormat, jdn: number): HijriDate | null {
  const g = jdnToGregorian(jdn);
  const p = f.formatToParts(new Date(Date.UTC(g.year, g.month - 1, g.day, 12)));
  const n = (t: string) => Number(p.find((x) => x.type === t)?.value);
  const h = { year: n('year'), month: n('month'), day: n('day') };
  return Number.isInteger(h.year) && h.month >= 1 && h.month <= 12 && h.day >= 1 && h.day <= 30 ? h : null;
}
/**
 * Umm al-Qura via Intl (données ICU de l’appareil, hors ligne) — null si indisponible ou faux.
 * Auto-contrôle sur des dates publiées du calendrier Umm al-Qura : 1 Ramadan 1444 = 23.03.2023,
 * 1 Chawwal 1445 = 10.04.2024, 1 Ramadan 1446 = 01.03.2025, 1 Chawwal 1446 = 30.03.2025, 1 Ramadan 1447 = 18.02.2026.
 */
function uq(): Intl.DateTimeFormat | null {
  if (uqFmt !== undefined) return uqFmt;
  uqFmt = null;
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
    if (f.resolvedOptions().calendar !== 'islamic-umalqura' || typeof f.formatToParts !== 'function') return null;
    const refs: [number, number, number, number, number][] = [
      [2023, 3, 23, 1444, 9],
      [2024, 4, 10, 1445, 10],
      [2025, 3, 1, 1446, 9],
      [2025, 3, 30, 1446, 10],
      [2026, 2, 18, 1447, 9],
    ];
    for (const [y, m, d, hy, hm] of refs) {
      const h = uqAt(f, gregorianToJdn(y, m, d));
      const prev = uqAt(f, gregorianToJdn(y, m, d) - 1);
      if (!h || h.year !== hy || h.month !== hm || h.day !== 1 || !prev || prev.month !== hm - 1 || prev.day < 29) return null;
    }
    uqFmt = f;
  } catch {
    uqFmt = null;
  }
  return uqFmt;
}
/** true si l’appareil fournit un calendrier Umm al-Qura conforme (auto-contrôle réussi). */
export const umalquraAvailable = () => uq() !== null;
/** Calendrier demandé dans Réglages (appelé par SettingsProvider). */
export function setHijriCalendar(c: HijriCalendar | undefined) {
  CAL = c === 'umalqura' ? 'umalqura' : 'tabular';
}
/** Calendrier réellement utilisé (Umm al-Qura demandé mais indisponible → tabulaire). */
export function hijriCalendar(): HijriCalendar {
  return CAL === 'umalqura' && uq() ? 'umalqura' : 'tabular';
}
function jdnToHijriCal(jdn: number, cal: HijriCalendar): HijriDate {
  const f = cal === 'umalqura' ? uq() : null;
  if (!f) return jdnToHijri(jdn);
  let h = uqCache.get(jdn);
  if (h === undefined) {
    h = uqAt(f, jdn);
    if (uqCache.size > 800) uqCache.clear();
    uqCache.set(jdn, h);
  }
  return h ?? jdnToHijri(jdn);
}
function hijriToJdnCal(h: HijriDate, cal: HijriCalendar): number {
  const est = hijriToJdn(h.year, h.month, h.day);
  if (cal !== 'umalqura' || !uq()) return est;
  for (const k of [0, -1, 1, -2, 2, -3, 3]) {
    const x = jdnToHijriCal(est + k, cal);
    if (x.year === h.year && x.month === h.month && x.day === h.day) return est + k;
  }
  return est;
}

/** Décalage des Réglages : entier dans −2…+2. Une valeur illisible retombe sur 0 sans effacer le reste des réglages. */
export function clampHijriOffset(v: unknown): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 0;
  return Math.max(-2, Math.min(2, n));
}

/** Date JS (jour civil local) → date hégirienne, avec décalage utilisateur en jours (calendrier choisi). */
export function toHijri(date: Date, offsetDays = 0, cal: HijriCalendar = hijriCalendar()): HijriDate {
  return jdnToHijriCal(gregorianToJdn(date.getFullYear(), date.getMonth() + 1, date.getDate()) + offsetDays, cal);
}

export function hijriToDate(h: HijriDate, offsetDays = 0, cal: HijriCalendar = hijriCalendar()): Date {
  const g = jdnToGregorian(hijriToJdnCal(h, cal) - offsetDays);
  return new Date(g.year, g.month - 1, g.day, 12);
}

/** Longueur d’un mois dans le calendrier choisi (tabulaire : règle fixe ; Umm al-Qura : 29 ou 30 selon la table). */
export function monthLength(year: number, month: number, cal: HijriCalendar = hijriCalendar()): number {
  if (cal !== 'umalqura' || !uq()) return daysInHijriMonth(year, month);
  const a = hijriToJdnCal({ year, month, day: 1 }, cal);
  const b = hijriToJdnCal(month === 12 ? { year: year + 1, month: 1, day: 1 } : { year, month: month + 1, day: 1 }, cal);
  const n = b - a;
  return n === 29 || n === 30 ? n : daysInHijriMonth(year, month);
}

export const HIJRI_MONTHS: Record<'ar' | 'translit', string[]> = {
  ar: ['مُحَرَّم', 'صَفَر', 'رَبِيع ٱلْأَوَّل', 'رَبِيع ٱلْآخِر', 'جُمَادَىٰ ٱلْأُولَىٰ', 'جُمَادَىٰ ٱلْآخِرَة', 'رَجَب', 'شَعْبَان', 'رَمَضَان', 'شَوَّال', 'ذُو ٱلْقَعْدَة', 'ذُو ٱلْحِجَّة'],
  translit: ['Muharram', 'Safar', 'Rabi‘ al-awwal', 'Rabi‘ al-akhir', 'Joumada al-oula', 'Joumada al-akhira', 'Rajab', 'Cha‘ban', 'Ramadan', 'Chawwal', 'Dhou al-Qi‘da', 'Dhou al-Hijja'],
};

/** Affichage unique de la date hégirienne (utilisé par tous les écrans). */
export function formatHijri(date: Date, lang: string, offsetDays = 0): string {
  const h = toHijri(date, offsetDays);
  if (lang === 'ar' || lang === 'ur' || lang === 'fa') return `${h.day} ${HIJRI_MONTHS.ar[h.month - 1]} ${h.year} هـ`;
  return `${h.day} ${HIJRI_MONTHS.translit[h.month - 1]} ${h.year} AH`;
}

/** Auto-tests (dates limites). Exécutés par `npm test` et affichés dans Sources & Méthodologie. */
export function runHijriSelfTests(): { name: string; ok: boolean }[] {
  const out: { name: string; ok: boolean }[] = [];
  const t = (name: string, ok: boolean) => out.push({ name, ok });
  t('Époque : 1 Muharram 1 AH = 19 juillet 622 (grégorien proléptique)', (() => { const g = jdnToGregorian(EPOCH); return g.year === 622 && g.month === 7 && g.day === 19; })());
  t('Cycle de 30 ans = 10 631 jours', hijriToJdn(31, 1, 1) - hijriToJdn(1, 1, 1) === 10631);
  t('11 années abondantes par cycle', Array.from({ length: 30 }, (_, i) => i + 1).filter(isHijriLeapYear).length === 11);
  t('Mois impairs 30 j / pairs 29 j', [1, 3, 5, 7, 9, 11].every((m) => daysInHijriMonth(1446, m) === 30) && [2, 4, 6, 8, 10].every((m) => daysInHijriMonth(1446, m) === 29));
  t('Dhou al-Hijja = 30 j les années abondantes, 29 j sinon', daysInHijriMonth(1445, 12) === (isHijriLeapYear(1445) ? 30 : 29) && hijriToJdn(1446, 1, 1) - hijriToJdn(1445, 12, 1) === daysInHijriMonth(1445, 12));
  t('Passage 29 → 1 (mois de 29 jours)', (() => { const j = hijriToJdn(1446, 2, 29); const n = jdnToHijri(j + 1); return n.month === 3 && n.day === 1; })());
  t('Passage 30 → 1 (mois de 30 jours)', (() => { const j = hijriToJdn(1446, 1, 30); const n = jdnToHijri(j + 1); return n.month === 2 && n.day === 1; })());
  t('Passage d’année (Dhou al-Hijja → Muharram)', (() => { const j = hijriToJdn(1445, 12, daysInHijriMonth(1445, 12)); const n = jdnToHijri(j + 1); return n.year === 1446 && n.month === 1 && n.day === 1; })());
  t('Aller-retour grégorien ↔ hégirien sur 1300–1600 AH', (() => {
    for (let j = hijriToJdn(1300, 1, 1); j < hijriToJdn(1600, 1, 1); j += 7) {
      const h = jdnToHijri(j);
      if (hijriToJdn(h.year, h.month, h.day) !== j || h.day < 1 || h.day > daysInHijriMonth(h.year, h.month)) return false;
    }
    return true;
  })());
  t('Continuité jour par jour (aucun saut ni doublon) sur 1440–1460 AH', (() => {
    let prev = jdnToHijri(hijriToJdn(1440, 1, 1));
    for (let j = hijriToJdn(1440, 1, 1) + 1; j < hijriToJdn(1460, 1, 1); j++) {
      const h = jdnToHijri(j);
      const expected = prev.day < daysInHijriMonth(prev.year, prev.month) ? { ...prev, day: prev.day + 1 } : prev.month < 12 ? { year: prev.year, month: prev.month + 1, day: 1 } : { year: prev.year + 1, month: 1, day: 1 };
      if (h.year !== expected.year || h.month !== expected.month || h.day !== expected.day) return false;
      prev = h;
    }
    return true;
  })());
  t('Décalage utilisateur appliqué de façon cohérente', (() => { const d = new Date(2026, 9, 27, 12); const a = toHijri(d, 1); const b = toHijri(new Date(2026, 9, 28, 12), 0); return a.year === b.year && a.month === b.month && a.day === b.day; })());
  return out;
}
