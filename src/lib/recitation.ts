/**
 * Récitations verset par verset. Le build App Store ne lit que les URL renvoyées par Quran Foundation
 * (mises en mémoire par le client du relais). Le développement peut encore joindre les anciens miroirs.
 */
import { QF_RECITERS, WARSH_RECITERS, migrateReciterChoice } from './qf-catalog';
import { peekQfAudio } from './qf-audio';
import { QF_TERMS_URL } from './qf-policy';
import { legacyAyahUrl, legacyFallbackUrl } from './legacy-sources';
import { reciterListed, storeRelease } from './release-content';
import { SURAHS } from './surahs';

export type ReciterLicense = 'open' | 'doubt';
export type Reciter = {
  id: string;
  name: string;
  style: string;
  riwaya: 'Hafs' | 'Warsh';
  qfId: number | null;
  /** Ancien champ, conservé pour les appels qui le lisent encore. Vide : pas de dossier embarqué. */
  folder: string;
  licenseStatus: ReciterLicense;
  license: string;
  licenseUrl: string;
  pageUrl: string;
};

const QF_LIC = {
  licenseStatus: 'open' as const,
  license: 'Quran Foundation — contenu non revendu, récitateur nommé',
  licenseUrl: QF_TERMS_URL,
  pageUrl: 'https://quran.com',
  folder: '',
};

export const RECITERS: Reciter[] = [
  ...QF_RECITERS.map((r) => ({ ...r, style: r.id === 'husary-muallim' ? 'Enseignement · idéal pour mémoriser' : r.style, ...QF_LIC })),
  ...WARSH_RECITERS.map((r) => ({
    ...r,
    ...QF_LIC,
    licenseStatus: 'doubt' as const,
    license: 'Développement seulement — pas d’audio Quran Foundation',
  })),
];

export function listedReciters(release = storeRelease()): Reciter[] {
  return RECITERS.filter((r) => reciterListed(r.riwaya, r.qfId, release));
}

export const reciterById = (id: string) => listedReciters().find((r) => r.id === id) ?? RECITERS.find((r) => r.id === id) ?? RECITERS[0];

/**
 * Change le récitateur choisi. Un identifiant inconnu ne change rien.
 * Le manifeste des fichiers déjà téléchargés est renvoyé tel quel : aucun récitateur n’est effacé.
 * Warsh, dans le build store, devient Alafasy.
 */
export function applyReciterChoice<T>(manifest: T, current: string, next: string, release = storeRelease()): { selected: string; manifest: T } {
  const migrated = migrateReciterChoice(next, release).id ?? next;
  const known = listedReciters(release).some((r) => r.id === migrated);
  return { selected: known ? migrated : current, manifest };
}

/** URL à jouer : fichier QF déjà résolu, sinon (hors store) l’ancien miroir. */
export function ayahUrl(r: Reciter, s: number, a: number, release = storeRelease()): string {
  const qf = peekQfAudio(r.id, s, a);
  if (qf) return qf;
  if (release) return '';
  return legacyAyahUrl(r.id, s, a) ?? '';
}

/** Secours hors build store. Le build store n’a pas de second hôte. */
export function ayahFallbackUrl(r: Reciter, s: number, a: number, release = storeRelease()): string | null {
  if (release) return null;
  return legacyFallbackUrl(r.id, s, a);
}

export type Step = { s: number; a: number; /** répétition du verset (1..n) */ rep: number; /** passage de la plage (1..m) */ pass: number };
/**
 * File de lecture : chaque verset répété `each` fois, la plage entière `times` fois (0 = en boucle, la file est alors
 * reconstruite à la fin). `verses` est la liste ordonnée [sourate, verset].
 */
export function buildQueue(verses: [number, number][], each = 1, times = 1): Step[] {
  const out: Step[] = [];
  const n = Math.max(1, each), m = Math.max(1, times);
  for (let pass = 1; pass <= m; pass++) for (const [s, a] of verses) for (let rep = 1; rep <= n; rep++) out.push({ s, a, rep, pass });
  return out;
}

/** Pause après le récitateur : secondes fixes, ou multiple de la durée du verset (pour répéter à voix haute). */
/** Secondes fixes (0–10 pour la répétition de mémorisation, et les pauses déjà proposées) ou multiple de la durée du verset. */
export type Gap = number | 'x1' | 'x1.5';
export const gapMs = (g: Gap, durationSec: number) => (g === 'x1' ? durationSec * 1000 : g === 'x1.5' ? durationSec * 1500 : g * 1000);

/** Nombre de versets de la sourate s (0 si hors limites). */
export const ayahCount = (s: number) => SURAHS[s - 1]?.[4] ?? 0;

/** Bornes A-B remises dans l’ordre et dans la sourate (A ≤ B, 1 ≤ A, B ≤ nombre de versets). */
export function abRange(s: number, a: number, b: number): { s: number; a: number; b: number } {
  const n = ayahCount(s);
  if (!n) return { s: 1, a: 1, b: 1 };
  const c = (x: number) => Math.min(n, Math.max(1, Math.round(x) || 1));
  const x = c(a), y = c(b);
  return { s, a: Math.min(x, y), b: Math.max(x, y) };
}

/**
 * Répétition A-B : versets A..B de la sourate s, chacun `each` fois, la plage `times` fois.
 * `times` = 0 → en boucle (une seule passe dans la file, `loop` vrai : la file reprend au début à la fin).
 */
export function abQueue(s: number, a: number, b: number, times: number, each = 1): { queue: Step[]; loop: boolean; range: { s: number; a: number; b: number } } {
  const range = abRange(s, a, b);
  const verses: [number, number][] = [];
  for (let k = range.a; k <= range.b; k++) verses.push([range.s, k]);
  const loop = times <= 0;
  const m = loop ? 1 : Math.min(99, Math.round(times));
  return { queue: buildQueue(verses, Math.min(20, Math.max(1, Math.round(each))), m), loop, range };
}
export const AB_TIMES = [1, 3, 5, 7, 10, 0] as const;

/**
 * Lecture continue d’une sourate à l’autre : si la file vient de finir sur le dernier verset d’une sourate,
 * renvoie la file de la sourate suivante (versets 1..n) ; sinon null (fin de lecture normale).
 */
export function nextSurahQueue(last: Step | undefined): Step[] | null {
  if (!last || last.s >= 114 || last.a !== ayahCount(last.s)) return null;
  const s = last.s + 1;
  return buildQueue(Array.from({ length: ayahCount(s) }, (_, i) => [s, i + 1] as [number, number]));
}
