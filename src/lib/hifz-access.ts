/**
 * Mémorisation : Al-Fatiha (1) et le juz’ ‘Amma (78–114) sont gratuits.
 * Les sourates 2 à 77 demandent Premium. La lecture et l’écoute du Coran
 * ne passent pas par ici.
 */
export const HIFZ_AMMA_FROM = 78;

export function isMemorizationFree(surah: number): boolean {
  const s = Math.round(surah);
  return s === 1 || (s >= HIFZ_AMMA_FROM && s <= 114);
}

/** Premium ouvre toutes les sourates. Sans Premium, seules les sourates gratuites. */
export function canMemorizeSurah(surah: number, premium: boolean): boolean {
  return premium || isMemorizationFree(surah);
}
