/** QuranEnc n’est pas dans le build App Store (pulaar compris). */
export const AYAH_NOTE = '\u2028\u2028';
export function packAyah(translation: string): string {
  return translation;
}
export function splitAyah(stored: string): { text: string; notes?: string } {
  return { text: stored };
}
export async function fetchQuranEncSurah(): Promise<string[]> {
  throw new Error('quranenc retiré du build App Store');
}
export async function fetchQuranEncQuran(): Promise<string[]> {
  throw new Error('quranenc retiré du build App Store');
}
