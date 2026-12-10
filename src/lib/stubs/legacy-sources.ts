/** Remplace legacy-sources.ts dans le build App Store. Aucune URL externe. */
export function legacyAyahUrl(): null {
  return null;
}
export function legacyFallbackUrl(): null {
  return null;
}
export const LEGACY_KAHF_AUDIO: string[] = [];
export async function fetchAlquranSurahEditions(): Promise<never> {
  throw new Error('source retirée du build App Store');
}
export async function fetchAlquranEdition(): Promise<null> {
  return null;
}
export async function fetchAlquranQuran(): Promise<never> {
  throw new Error('source retirée du build App Store');
}
export async function fetchAlquranAyah(): Promise<never> {
  throw new Error('source retirée du build App Store');
}
export async function fetchQuranComTafsir(): Promise<never> {
  throw new Error('source retirée du build App Store');
}
export async function fetchTajweedSurah(): Promise<null> {
  return null;
}
export async function searchAlquran(): Promise<never[]> {
  return [];
}
