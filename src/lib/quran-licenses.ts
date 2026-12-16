import { MAASH_QF_ID, PICKTHALL_QF_ID, SAHEEH_QF_ID, qfEditionId, seededFor, translatorName, translationChoices } from './qf-catalog';
import { sourceAllowed, storeRelease } from './release-content';

/**
 * Éditions du sens du Coran. Le texte n’est jamais réécrit ici.
 * Statut `verified` seulement pour Pickthall (domaine public). Tout QuranEnc reste `todo`
 * tant que la republication n’est pas confirmée par écrit — ne pas remplir YOUR_*.
 *
 * Versions lues sur l’API QuranEnc `GET /api/v1/translations/list` le 2026-11-05,
 * sauf `italian_rwwad` : absent de cette liste, présent sur le catalogue public
 * (V1.0.2, 29/08/2022) et sur `GET /api/v1/translation/sura/italian_rwwad/1`.
 */
export type LicenseStatus = 'verified' | 'todo';
export type EditionChannel = 'alquran' | 'quranenc' | 'qf';

export type QuranEdition = {
  /** Identifiant de cache / requête. `qe:` = QuranEnc, sinon alquran.cloud. */
  id: string;
  /** Libellé court (bouton, puce). */
  label: string;
  /** Citation affichée sous le verset : traducteur + ouvrage + identifiant + version. */
  citation: string;
  channel: EditionChannel;
  /** Clé QuranEnc, sans le préfixe `qe:`. */
  quranEncKey?: string;
  version?: string;
  status: LicenseStatus;
  /** Note d’édition (dialecte, etc.). Pas un sens religieux. */
  note?: string;
};

const qe = (key: string, version: string, label: string, work: string, note?: string): QuranEdition => ({
  id: `qe:${key}`,
  label,
  citation: `trad. ${label} · ${work} · QuranEnc ${key} v${version}`,
  channel: 'quranenc',
  quranEncKey: key,
  version,
  status: 'todo',
  note,
});

export const HAMIDULLAH: QuranEdition = {
  id: 'fr.hamidullah',
  label: 'Muhammad Hamidullah (FR)',
  citation: 'trad. Muhammad Hamidullah · alquran.cloud fr.hamidullah',
  channel: 'alquran',
  status: 'todo',
};

export const PICKTHALL: QuranEdition = {
  id: 'en.pickthall',
  label: 'M. Pickthall (ancien identifiant)',
  citation: 'transl. M. Pickthall · ancien miroir, retiré du build App Store',
  channel: 'alquran',
  status: 'todo',
};

export const SAHEEH: QuranEdition = {
  id: qfEditionId(SAHEEH_QF_ID),
  label: 'Saheeh International (EN)',
  citation: 'transl. Saheeh International · Quran Foundation 20',
  channel: 'qf',
  status: 'verified',
};

export const PICKTHALL_QF: QuranEdition = {
  id: qfEditionId(PICKTHALL_QF_ID),
  label: 'M. Pickthall (EN)',
  citation: 'transl. M. Pickthall · Quran Foundation 19',
  channel: 'qf',
  status: 'verified',
};

export const MAASH: QuranEdition = {
  id: qfEditionId(MAASH_QF_ID),
  label: 'Rachid Maash (FR)',
  citation: 'trad. Rachid Maash · Quran Foundation 779',
  channel: 'qf',
  status: 'verified',
};

export const NO_TRANSLATION: QuranEdition = {
  id: 'qf:none',
  label: '—',
  citation: '',
  channel: 'qf',
  status: 'verified',
};

export const MUYASSAR: QuranEdition = {
  id: 'ar.muyassar',
  label: 'التفسير الميسر (مجمع الملك فهد)',
  citation: 'التفسير الميسر (مجمع الملك فهد) · alquran.cloud ar.muyassar',
  channel: 'alquran',
  status: 'todo',
};

/** Éditions QuranEnc câblées. Le wolof n’en a pas : ne pas inventer, ne pas utiliser Al-Islam. */
export const QURANENC: Record<string, QuranEdition> = {
  de: qe('german_bubenheim', '1.1.5', 'Bubenheim & Elyas', 'Der edle Qur’an'),
  'de-CH': qe('german_bubenheim', '1.1.5', 'Bubenheim & Elyas', 'Der edle Qur’an'),
  ff: qe(
    'fulani_rwwad',
    '1.0.2',
    'Rowwad (Fulani)',
    'Fulani Translation — Rowwad Translation Center',
    'QuranEnc dit « Fulani » (fulani_rwwad), pas « pulaar » au sens étroit. À faire confirmer par Mohamed pour son pulaar. Le texte n’est pas réécrit.',
  ),
  tr: qe('turkish_shahin', '1.0.0', 'Ali Özek et al.', 'Turkish Translation — Dr. Ali Ozek and others'),
  ur: qe('urdu_junagarhi', '1.1.3', 'Muhammad Junagarhi', 'Urdu Translation — Muhammad Junagarhi'),
  id: qe('indonesian_affairs', '1.0.1', 'Kemenag', 'Indonesian Ministry of Religious Affairs'),
  fa: qe('persian_ih', '1.1.3', 'Rowwad (persan)', 'Persian Translation — Rowwad Translation Center'),
  ha: qe(
    'hausa_gummi',
    '1.2.2',
    'Abu Bakr Mahmoud Jumi',
    'Hausa Translation — Abu Bakr Jumi',
    'Slug QuranEnc vérifié : hausa_gummi (deux m), v1.2.2. Pas hausa_gumi.',
  ),
  sw: qe('swahili_barawani', '1.0.1', 'Ali Muhsin Al-Barwani', 'Swahili Translation — Ali Mohsin Al-Barwani'),
  es: qe('spanish_garcia', '1.0.2', 'Muhammad Isa García', 'Spanish Translation — Isa Garcia'),
  it: qe(
    'italian_rwwad',
    '1.0.2',
    'Rowwad (italien)',
    'Italian Translation — Rowwad Translation Center',
    'Version 1.0.2 lue sur le catalogue public QuranEnc (29/08/2022). Absente de /translations/list ce jour-là ; l’endpoint sourate répond.',
  ),
  pt: qe('portuguese_nasr', '1.4.1', 'Helmi Nasr', 'Portuguese Translation — Helmi Nasr'),
};

function fromQf(id: number, lang: string): QuranEdition {
  const seed = seededFor(lang);
  const who = translatorName(id, seed?.id === id ? seed.translator : undefined);
  return {
    id: qfEditionId(id),
    label: who,
    citation: `${who} · Quran Foundation ${id}`,
    channel: 'qf',
    status: 'verified',
  };
}

/**
 * Sens affiché. Français : Rachid Maash. Anglais : Saheeh International (Pickthall reste un choix `qf:19`).
 * Pulaar : QuranEnc seulement hors build store. Wolof : aucune traduction acceptable.
 */
export function editionFor(lang: string, release = storeRelease()): QuranEdition {
  if (lang === 'wo' || lang === 'ar') {
    if (lang === 'ar' && sourceAllowed('kfgqpc-text-font', release)) return MUYASSAR;
    return NO_TRANSLATION;
  }
  if (lang === 'ff') return sourceAllowed('quranenc', release) ? QURANENC.ff : NO_TRANSLATION;
  if (lang === 'en') return SAHEEH;
  if (lang === 'fr') return MAASH;
  const seed = seededFor(lang);
  if (seed?.pending && release) return NO_TRANSLATION;
  if (seed?.id) return fromQf(seed.id, lang);
  const live = translationChoices(lang)[0];
  if (live) return fromQf(Number(live.id.slice(3)), lang);
  if (!release && sourceAllowed('quranenc', release) && QURANENC[lang]) return QURANENC[lang];
  return NO_TRANSLATION;
}

export function editionById(id: string, lang: string): QuranEdition {
  if (id === PICKTHALL_QF.id) return PICKTHALL_QF;
  if (id === SAHEEH.id) return SAHEEH;
  if (id === MAASH.id) return MAASH;
  const n = Number(id.slice(3));
  if (id.startsWith('qf:') && n > 0) return fromQf(n, lang);
  return editionFor(lang);
}

export function isQuranEncId(id: string): boolean {
  return id.startsWith('qe:');
}

export function quranEncKeyOf(id: string): string {
  return id.slice(3);
}

/** Sources affichées (écran Sources, images partagées). Hamidullah / Bubenheim / Muyassar restent `todo` : pas une preuve de domaine public. */
export type SourceInfo = { id: string; name: string; by: string; licence: string; status: LicenseStatus; url: string };

export const QURAN_TEXT_SOURCE: SourceInfo = {
  id: 'tanzil-uthmani',
  name: 'Tanzil Quran Text (Uthmani / Simple)',
  by: 'Tanzil Project',
  licence: 'CC BY 3.0 — texte non modifié, source citée',
  status: 'verified',
  url: 'https://tanzil.net/docs/text_license',
};

export const TRANSLATION_SOURCES: Record<string, SourceInfo> = {
  'qf:20': { id: 'qf:20', name: 'Saheeh International', by: 'Saheeh International', licence: 'Quran Foundation — affichée dans l’app, non revendue', status: 'verified', url: 'https://api-docs.quran.foundation/legal/developer-terms/' },
  'qf:19': { id: 'qf:19', name: 'The Meaning of the Glorious Koran', by: 'Marmaduke Pickthall', licence: 'Quran Foundation — affichée dans l’app, non revendue', status: 'verified', url: 'https://api-docs.quran.foundation/legal/developer-terms/' },
  'qf:779': { id: 'qf:779', name: 'Le sens des versets', by: 'Rachid Maash', licence: 'Quran Foundation — affichée dans l’app, non revendue', status: 'verified', url: 'https://api-docs.quran.foundation/legal/developer-terms/' },
  'en.pickthall': { id: 'en.pickthall', name: 'The Meaning of the Glorious Koran', by: 'Marmaduke Pickthall (1930)', licence: 'YOUR_QURAN_TRANSLATIONS_LICENSES', status: 'todo', url: 'https://quran.com' },
  'fr.hamidullah': { id: 'fr.hamidullah', name: 'Le Saint Coran', by: 'Muhammad Hamidullah', licence: 'YOUR_QURAN_TRANSLATIONS_LICENSES', status: 'todo', url: 'https://quran.com' },
  'de.bubenheim': { id: 'de.bubenheim', name: 'Der edle Qur’an', by: 'A. S. F. Bubenheim & N. Elyas', licence: 'YOUR_QURAN_TRANSLATIONS_LICENSES', status: 'todo', url: 'https://quran.com' },
  'ar.muyassar': { id: 'ar.muyassar', name: 'التفسير الميسر', by: 'Complexe du Roi Fahd', licence: 'YOUR_QURAN_TRANSLATIONS_LICENSES', status: 'todo', url: 'https://quran.com' },
  'en.transliteration': { id: 'en.transliteration', name: 'English Transliteration', by: 'Tanzil', licence: 'YOUR_QURAN_TRANSLATIONS_LICENSES', status: 'todo', url: 'https://tanzil.net/download/' },
};

export const RECITATION_SOURCE: SourceInfo = {
  id: 'quran-foundation-audio',
  name: 'Récitation Quran Foundation (verset par verset)',
  by: 'Récitateurs nommés dans le lecteur',
  licence: 'Quran Foundation — flux et copie privée, contenu non revendu',
  status: 'verified',
  url: 'https://api-docs.quran.foundation/legal/developer-terms/',
};

export const translationSource = (id: string): SourceInfo | null => TRANSLATION_SOURCES[id] ?? null;
/** Une traduction peut-elle être incrustée dans une image partagée ? Licence `verified` uniquement. QuranEnc (`todo`) : non. */
/**
 * Image partagée : le texte arabe Tanzil (CC BY) peut être dessiné à part.
 * Une traduction Quran Foundation n’est pas recopiée dans une image (pas de redistribution du contenu API).
 */
export const canEmbedTranslation = (id: string) => {
  if (id.startsWith('qf:')) return false;
  return TRANSLATION_SOURCES[id]?.status === 'verified';
};
