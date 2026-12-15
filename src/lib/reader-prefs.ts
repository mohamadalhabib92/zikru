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
};
export const DEFAULT_READER: ReaderPrefs = { arSize: 28, trSize: 15, lineH: 2.1, theme: 'auto', showTr: true, showTl: false, keepAwake: true, reciter: 'alafasy', rate: 1, follow: true, nurani: false, muqattaat: false, readingMode: 'normal', autoNext: true };
export const readerPrefs = shared<ReaderPrefs>('qr-prefs', DEFAULT_READER, (v) => ({ ...DEFAULT_READER, ...v, readingMode: v.readingMode === 'meditative' ? 'meditative' : 'normal' }));
