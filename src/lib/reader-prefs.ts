import { migrateEditionId, migrateReciterChoice } from './qf-catalog';
import type { ReadingMode } from './recitation-queue';
import { shared } from './shared-state';

/** Réglages du lecteur, séparés du magasin Coran (cartes, khatma) pour ne pas les charger au démarrage. */
export type ReaderTheme = 'auto' | 'light' | 'sepia' | 'night';
export type ReaderPrefs = {
  arSize: number;
  trSize: number;
  lineH: number;
  theme: ReaderTheme;
  showTr: boolean;
  showTl: boolean;
  keepAwake: boolean;
  reciter: string;
  rate: number;
  follow: boolean;
  /** Lettres lumineuses (14 lettres des ouvertures) en doré — désactivé par défaut. */
  nurani: boolean;
  /** Souligner les lettres isolées ouvrant 29 sourates — désactivé par défaut. */
  muqattaat: boolean;
  /** Normale : enchaîne. Méditative : 5 s entre les versets déjà découpés, puis la suite. */
  readingMode: ReadingMode;
  /** Enchaîner la sourate suivante à la fin d’une sourate (lecture continue) — activé par défaut. */
  autoNext: boolean;
  /** Identifiant d’édition `qf:`. Vide : le défaut de la langue. */
  translationId: string | null;
  /** Message unique après le repli d’un récitateur Warsh vers Alafasy. */
  warshNotice: boolean;
};
export const DEFAULT_READER: ReaderPrefs = { arSize: 28, trSize: 15, lineH: 2.1, theme: 'auto', showTr: true, showTl: false, keepAwake: true, reciter: 'alafasy', rate: 1, follow: true, nurani: false, muqattaat: false, readingMode: 'normal', autoNext: true, translationId: null, warshNotice: false };

export function mergeReaderPrefs(v: Partial<ReaderPrefs> | null | undefined): ReaderPrefs {
  const stored = v ?? {};
  const moved = migrateReciterChoice(stored.reciter);
  const notice = moved.notice ? stored.warshNotice !== false : false;
  return {
    ...DEFAULT_READER,
    ...stored,
    reciter: moved.id || DEFAULT_READER.reciter,
    translationId: migrateEditionId(stored.translationId),
    warshNotice: notice,
    readingMode: stored.readingMode === 'meditative' ? 'meditative' : 'normal',
  };
}

export const readerPrefs = shared<ReaderPrefs>('qr-prefs', DEFAULT_READER, mergeReaderPrefs);
