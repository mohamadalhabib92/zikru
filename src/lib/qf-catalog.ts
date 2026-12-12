/**
 * Identifiants Quran Foundation utilisés par Zikru.
 * La liste vivante des traductions vient du relais (`resources/translations`).
 * Les identifiants ci-dessous sont les défauts par langue, pas la liste fermée.
 */
import { storeRelease } from './release-content';

export type QfLang = {
  /** Code d’interface (ou `ber` pour l’amazigh). */
  lang: string;
  /** Défaut. `null` : l’identifiant vient seulement de la liste vivante (ckb). */
  id: number | null;
  label: string;
  translator: string;
  alternates?: number[];
  /** Disponible, droits de tiers encore à confirmer (voir docs/content-licences.md). */
  pending?: boolean;
};

export const QF_LANGUAGE_DEFAULTS: QfLang[] = [
  { lang: 'fr', id: 779, label: 'Français', translator: 'Rachid Maash' },
  { lang: 'en', id: 20, label: 'English', translator: 'Saheeh International', alternates: [19] },
  { lang: 'ur', id: 54, label: 'اردو', translator: 'Muhammad Junagarhi', alternates: [234, 819] },
  { lang: 'id', id: 33, label: 'Indonesia', translator: 'Quran Foundation 33' },
  { lang: 'bn', id: 161, label: 'বাংলা', translator: 'Quran Foundation 161' },
  { lang: 'tr', id: 77, label: 'Türkçe', translator: 'Diyanet' },
  { lang: 'fa', id: 135, label: 'فارسی', translator: 'Quran Foundation 135' },
  { lang: 'ha', id: 32, label: 'Hausa', translator: 'Quran Foundation 32' },
  { lang: 'sw', id: 49, label: 'Kiswahili', translator: 'Quran Foundation 49' },
  { lang: 'so', id: 46, label: 'Soomaali', translator: 'Quran Foundation 46' },
  { lang: 'ps', id: 118, label: 'پښتو', translator: 'Quran Foundation 118' },
  { lang: 'uz', id: 55, label: 'Oʻzbek', translator: 'Quran Foundation 55' },
  { lang: 'bs', id: 126, label: 'Bosanski', translator: 'Quran Foundation 126' },
  { lang: 'ta', id: 50, label: 'தமிழ்', translator: 'Quran Foundation 50' },
  { lang: 'ml', id: 80, label: 'മലയാളം', translator: 'Quran Foundation 80' },
  { lang: 'ms', id: 39, label: 'Melayu', translator: 'Quran Foundation 39', pending: true },
  { lang: 'kk', id: 222, label: 'Қазақ', translator: 'Quran Foundation 222', pending: true },
  { lang: 'sd', id: 238, label: 'سنڌي', translator: 'Quran Foundation 238', pending: true },
  { lang: 'ru', id: 79, label: 'Русский', translator: 'Quran Foundation 79', pending: true },
  { lang: 'it', id: 153, label: 'Italiano', translator: 'Quran Foundation 153', pending: true },
  { lang: 'ko', id: 219, label: '한국어', translator: 'Quran Foundation 219', pending: true },
  { lang: 'de', id: 27, label: 'Deutsch', translator: 'Quran Foundation 27' },
  { lang: 'es', id: 83, label: 'Español', translator: 'Quran Foundation 83' },
  { lang: 'pt', id: 103, label: 'Português', translator: 'Quran Foundation 103' },
  { lang: 'sq', id: 88, label: 'Shqip', translator: 'Quran Foundation 88' },
  { lang: 'az', id: 75, label: 'Azərbaycan', translator: 'Quran Foundation 75' },
  { lang: 'am', id: 87, label: 'አማርኛ', translator: 'Quran Foundation 87' },
  { lang: 'bm', id: 795, label: 'Bamanankan', translator: 'Quran Foundation 795' },
  { lang: 'zh', id: 56, label: '中文', translator: 'Quran Foundation 56' },
  { lang: 'prs', id: 785, label: 'دری', translator: 'Quran Foundation 785' },
  { lang: 'dv', id: 86, label: 'ދިވެހި', translator: 'Quran Foundation 86' },
  { lang: 'nl', id: 235, label: 'Nederlands', translator: 'Quran Foundation 235' },
  { lang: 'hi', id: 122, label: 'हिन्दी', translator: 'Quran Foundation 122' },
  { lang: 'ja', id: 218, label: '日本語', translator: 'Quran Foundation 218' },
  { lang: 'ku', id: 81, label: 'Kurdî', translator: 'Quran Foundation 81' },
  { lang: 'ne', id: 108, label: 'नेपाली', translator: 'Quran Foundation 108' },
  { lang: 'om', id: 111, label: 'Oromoo', translator: 'Quran Foundation 111' },
  { lang: 'sv', id: 48, label: 'Svenska', translator: 'Quran Foundation 48' },
  { lang: 'tg', id: 139, label: 'Тоҷикӣ', translator: 'Quran Foundation 139' },
  { lang: 'th', id: 230, label: 'ไทย', translator: 'Quran Foundation 230' },
  { lang: 'ug', id: 76, label: 'ئۇيغۇرچە', translator: 'Quran Foundation 76' },
  { lang: 'vi', id: 220, label: 'Tiếng Việt', translator: 'Quran Foundation 220' },
  { lang: 'yo', id: 125, label: 'Yorùbá', translator: 'Quran Foundation 125' },
  { lang: 'ber', id: 236, label: 'Tamazight', translator: 'Quran Foundation 236' },
  { lang: 'bg', id: 237, label: 'Български', translator: 'Quran Foundation 237' },
  { lang: 'ro', id: 782, label: 'Română', translator: 'Quran Foundation 782' },
  { lang: 'ckb', id: null, label: 'کوردیی ناوەندی', translator: 'Quran Foundation (ckb)' },
  { lang: 'ce', id: 106, label: 'Нохчийн', translator: 'Quran Foundation 106' },
  { lang: 'km', id: 128, label: 'ខ្មែរ', translator: 'Quran Foundation 128' },
  { lang: 'tl', id: 211, label: 'Filipino', translator: 'Quran Foundation 211' },
  { lang: 'si', id: 228, label: 'සිංහල', translator: 'Quran Foundation 228' },
  { lang: 'rw', id: 774, label: 'Kinyarwanda', translator: 'Quran Foundation 774' },
  { lang: 'lg', id: 232, label: 'Luganda', translator: 'Quran Foundation 232' },
  { lang: 'gu', id: 225, label: 'ગુજરાતી', translator: 'Quran Foundation 225' },
  { lang: 'mr', id: 226, label: 'मराठी', translator: 'Quran Foundation 226' },
  { lang: 'te', id: 227, label: 'తెలుగు', translator: 'Quran Foundation 227' },
  { lang: 'kn', id: 771, label: 'ಕನ್ನಡ', translator: 'Quran Foundation 771' },
  { lang: 'as', id: 120, label: 'অসমীয়া', translator: 'Quran Foundation 120' },
  { lang: 'uk', id: 217, label: 'Українська', translator: 'Quran Foundation 217' },
  { lang: 'pl', id: 42, label: 'Polski', translator: 'Quran Foundation 42' },
  { lang: 'he', id: 233, label: 'עברית', translator: 'Quran Foundation 233' },
];

export const PICKTHALL_QF_ID = 19;
export const SAHEEH_QF_ID = 20;
export const MAASH_QF_ID = 779;
export const SADI_TAFSIR_ID = 91;

export const PENDING_RIGHTS_LANGS = QF_LANGUAGE_DEFAULTS.filter((x) => x.pending).map((x) => x.lang);

const NAMED: Record<number, string> = {
  19: 'Marmaduke Pickthall',
  20: 'Saheeh International',
  54: 'Muhammad Junagarhi',
  77: 'Diyanet',
  779: 'Rachid Maash',
};

export type LiveTranslation = {
  id: number;
  name: string;
  author: string;
  language?: string;
};

let live: LiveTranslation[] = [];

export function setLiveTranslations(rows: LiveTranslation[]) {
  live = rows.filter((r) => Number.isInteger(r.id) && r.id > 0);
}

export function liveTranslations(): LiveTranslation[] {
  return live;
}

export function qfEditionId(id: number): string {
  return `qf:${id}`;
}

export function qfIdOf(edition: string): number | null {
  const m = /^qf:(\d+)$/.exec(edition);
  return m ? Number(m[1]) : null;
}

export function translatorName(id: number, fallback?: string): string {
  return NAMED[id] ?? live.find((r) => r.id === id)?.author ?? live.find((r) => r.id === id)?.name ?? fallback ?? `Quran Foundation ${id}`;
}

export function seededFor(lang: string): QfLang | null {
  return QF_LANGUAGE_DEFAULTS.find((x) => x.lang === lang) ?? null;
}

/** Choix proposés pour une langue : défaut, variantes, puis la liste vivante de la même langue. */
export function translationChoices(lang: string, release = storeRelease()): { id: string; label: string; pending: boolean }[] {
  const seed = seededFor(lang);
  if (release && seed?.pending) return [];
  const ids: number[] = [];
  if (seed?.id) ids.push(seed.id, ...(seed.alternates ?? []));
  for (const row of live) if (row.language === lang && !ids.includes(row.id)) ids.push(row.id);
  const pending = !!seed?.pending;
  return ids.map((id) => ({ id: qfEditionId(id), label: translatorName(id, seed?.id === id ? seed.translator : undefined), pending: pending && seed?.id === id }));
}

/** Anciens identifiants d’édition → Quran Foundation. Le cache des anciens textes n’est pas recopié. */
const EDITION_MAP: Record<string, string> = {
  'fr.hamidullah': qfEditionId(MAASH_QF_ID),
  'en.pickthall': qfEditionId(PICKTHALL_QF_ID),
  'de.bubenheim': qfEditionId(27),
  'qe:german_bubenheim': qfEditionId(27),
  'qe:turkish_shahin': qfEditionId(77),
  'qe:urdu_junagarhi': qfEditionId(54),
  'qe:indonesian_affairs': qfEditionId(33),
  'qe:persian_ih': qfEditionId(135),
  'qe:hausa_gummi': qfEditionId(32),
  'qe:swahili_barawani': qfEditionId(49),
  'qe:spanish_garcia': qfEditionId(83),
  'qe:italian_rwwad': qfEditionId(153),
  'qe:portuguese_nasr': qfEditionId(103),
};

export function migrateEditionId(id: string | null | undefined): string | null {
  if (!id) return null;
  if (id.startsWith('qf:')) return id;
  return EDITION_MAP[id] ?? null;
}

const WARSH = new Set(['warsh-dosary', 'warsh-jazaery']);

/**
 * Un récitateur Warsh enregistré devient Alafasy dans le build App Store.
 * `notice` est vrai une seule fois : l’appelant garde le drapeau jusqu’au message lu.
 */
export function migrateReciterChoice(id: string | null | undefined, release = storeRelease()): { id: string | null; notice: boolean } {
  if (!id) return { id: null, notice: false };
  if (WARSH.has(id)) return release ? { id: 'alafasy', notice: true } : { id, notice: false };
  return { id, notice: false };
}

export type QfReciter = {
  id: string;
  name: string;
  style: string;
  riwaya: 'Hafs' | 'Warsh';
  qfId: number | null;
};

export const QF_RECITERS: QfReciter[] = [
  { id: 'alafasy', name: 'Mishary Rashid Alafasy', style: 'Murattal', riwaya: 'Hafs', qfId: 7 },
  { id: 'husary', name: 'Mahmoud Khalil al-Husary', style: 'Murattal', riwaya: 'Hafs', qfId: 6 },
  { id: 'husary-muallim', name: 'Al-Husary (Mu‘allim)', style: 'Enseignement', riwaya: 'Hafs', qfId: 12 },
  { id: 'minshawi', name: 'Muhammad Siddiq al-Minshawi', style: 'Murattal', riwaya: 'Hafs', qfId: 9 },
  { id: 'minshawi-mujawwad', name: 'Muhammad Siddiq al-Minshawi', style: 'Mujawwad', riwaya: 'Hafs', qfId: 8 },
  { id: 'abdulbasit', name: 'Abdul Basit Abdus-Samad', style: 'Murattal', riwaya: 'Hafs', qfId: 2 },
  { id: 'abdulbasit-mujawwad', name: 'Abdul Basit Abdus-Samad', style: 'Mujawwad', riwaya: 'Hafs', qfId: 1 },
  { id: 'sudais', name: 'Abdul Rahman as-Sudais', style: 'Murattal', riwaya: 'Hafs', qfId: 3 },
  { id: 'shatri', name: 'Abu Bakr al-Shatri', style: 'Murattal', riwaya: 'Hafs', qfId: 4 },
  { id: 'rifai', name: 'Hani ar-Rifai', style: 'Murattal', riwaya: 'Hafs', qfId: 5 },
  { id: 'shuraym', name: 'Saud ash-Shuraym', style: 'Murattal', riwaya: 'Hafs', qfId: 10 },
  { id: 'tablawi', name: 'Mohamed al-Tablawi', style: 'Murattal', riwaya: 'Hafs', qfId: 11 },
];

/** Développement seulement : pas d’identifiant Quran Foundation. Le build store les retire. */
export const WARSH_RECITERS: QfReciter[] = [
  { id: 'warsh-dosary', name: 'Ibrahim al-Dosary', style: 'Warsh ‘an Nafi‘', riwaya: 'Warsh', qfId: null },
  { id: 'warsh-jazaery', name: 'Yassin al-Jaza’iri', style: 'Warsh ‘an Nafi‘', riwaya: 'Warsh', qfId: null },
];
