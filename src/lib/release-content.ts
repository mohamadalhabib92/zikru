/**
 * Porte de la version App Store (profils EAS `production` et `production-tv`).
 * `EXPO_PUBLIC_STORE_RELEASE=1` masque les sources sans licence confirmée.
 * Le texte reste dans le dépôt : on ne l’efface pas, on ne le demande plus.
 * Sans ce drapeau (développement, tests), tout reste proposé.
 */
export function storeRelease(flag: string | undefined = process.env.EXPO_PUBLIC_STORE_RELEASE): boolean {
  return flag === '1';
}

/** Les cinq sources à ne pas montrer tant que la licence n’est pas confirmée. */
export const GATED_LICENCE_SOURCES = [
  { id: 'quranenc', label: 'Traductions QuranEnc' },
  { id: 'kfgqpc-text-font', label: 'Textes et polices du Complexe du Roi Fahd (KFGQPC), dont At-Tafsir al-Muyassar' },
  { id: 'tanzil-transliteration', label: 'Translittération Tanzil (licence non commerciale)' },
  { id: 'ibn-kathir-en', label: 'Ibn Kathir abrégé en anglais' },
  { id: 'kfgqpc-tajwid', label: 'Tajwid KFGQPC (QPC Hafs, QUL)' },
] as const;

export type GatedSourceId = (typeof GATED_LICENCE_SOURCES)[number]['id'];

export function sourceAllowed(id: GatedSourceId, release = storeRelease()): boolean {
  return release ? false : true;
}

const KFGQPC_FONT = /kfgqpc|qpc|uthmanic|qurancomplex|king\s*fahd/i;

/** Amiri reste. Une police du Complexe du Roi Fahd ne s’affiche pas dans la version App Store. */
export function fontFamilyAllowed(family: string | null | undefined, release = storeRelease()): boolean {
  if (!family || !release) return true;
  return !KFGQPC_FONT.test(family);
}

/**
 * Traductions Quran Foundation sans permission écrite (malais, kazakh, sindhi, russe, italien, coréen).
 * Présentes en développement. Le build App Store ne les demande pas.
 */
export const STORE_HIDDEN_QF_IDS = [39, 222, 238, 79, 153, 219] as const;

const STORE_BLOCKED_EDITIONS = new Set([
  'fr.hamidullah',
  'en.pickthall',
  'en.transliteration',
  'ar.muyassar',
  'ar.jalalayn',
  'de.bubenheim',
  'qf:none',
]);

/**
 * Édition de sens que le réseau peut encore demander.
 * Build App Store : uniquement un identifiant Quran Foundation `qf:<nombre>`.
 * Pulaar (`qe:`) et Hamidullah restent possibles hors de ce drapeau.
 */
export function editionFetchAllowed(edition: string, release = storeRelease()): boolean {
  if (edition === 'en.transliteration' || edition === 'ar.muyassar' || edition === 'qf:none') return false;
  if (!release) return true;
  const qf = /^qf:(\d+)$/.exec(edition);
  if (qf && (STORE_HIDDEN_QF_IDS as readonly number[]).includes(Number(qf[1]))) return false;
  if (edition.startsWith('qe:') || STORE_BLOCKED_EDITIONS.has(edition)) return false;
  return /^qf:\d+$/.test(edition);
}

/** Tafsir encore proposé. Store : as-Sa‘di (Quran Foundation 91) seulement. */
export function tafsirAllowed(id: string, release = storeRelease()): boolean {
  if (release) return id === 'saadi';
  return id !== 'muyassar' && id !== 'ibnkathir';
}

/** Récitateur Warsh : audio de développement seulement. */
export function reciterListed(riwaya: string, qfId: number | null, release = storeRelease()): boolean {
  if (!release) return true;
  return riwaya === 'Hafs' && qfId != null;
}

/** La source QUL / QPC Hafs ne s’affiche pas dans la version App Store. */
export function tajwidSourceVisible(id: string, release = storeRelease()): boolean {
  if (id === 'qul-qpc' && !sourceAllowed('kfgqpc-tajwid', release)) return false;
  return true;
}

/** Pastilles « Exemple » et le mot « (exemple) » sur un lieu de démonstration. */
export function showExampleMarks(release = storeRelease()): boolean {
  return !release;
}

export function examplePlaceMark(source: string | undefined, release = storeRelease()): string {
  return source === 'example' && showExampleMarks(release) ? ' (exemple)' : '';
}
