import { peekQfAudio } from './qf-audio';
import { storeRelease } from './release-content';
import { loadJSON, saveCacheJSON } from './storage';

const MAASH = 'qf:779';
const SAHEEH = 'qf:20';

/** Récitation d’al-Kahf : versets Quran Foundation (Alafasy, id 7). Hors store, anciens miroirs en secours. */
export async function kahfAudioUrls(): Promise<string[]> {
  const { ensureQfChapterAudio } = await import('./qf-client');
  const urls = await ensureQfChapterAudio('alafasy', 7, 18).catch(() => null);
  const qf = (urls ?? []).map((_, i) => peekQfAudio('alafasy', 18, i + 1)).filter((u): u is string => !!u);
  if (qf.length) return qf;
  if (storeRelease()) return [];
  const { LEGACY_KAHF_AUDIO } = await import('./legacy-sources');
  return LEGACY_KAHF_AUDIO;
}

export type Ayah = { n: number; ar: string; fr: string; en: string };
const KEY = 'kahf-text-qf';

/** Arabe Tanzil déjà dans l’app. Sens français (Maash) et anglais (Saheeh) via le relais, puis le cache. */
export async function getKahfText(force = false): Promise<{ ayahs: Ayah[]; cached: boolean }> {
  const cached = await loadJSON<Ayah[] | null>(KEY, null);
  if (cached?.length && !force) return { ayahs: cached, cached: true };
  const { loadSurahUthmani } = await import('./quran-reader-data');
  const ar = await loadSurahUthmani(18);
  let fr: string[] = [];
  let en: string[] = [];
  try {
    const { fetchQfSurahLines } = await import('./qf-client');
    fr = (await fetchQfSurahLines(18, MAASH)) ?? [];
    en = (await fetchQfSurahLines(18, SAHEEH)) ?? [];
  } catch {
    fr = [];
    en = [];
  }
  const ayahs = ar.map((text, i) => ({ n: i + 1, ar: text, fr: fr[i] ?? cached?.[i]?.fr ?? '', en: en[i] ?? cached?.[i]?.en ?? '' }));
  if (ayahs.length && (fr.length || en.length || cached?.length)) await saveCacheJSON(KEY, ayahs);
  if (ayahs.length) return { ayahs, cached: !fr.length && !en.length };
  if (cached?.length) return { ayahs: cached, cached: true };
  throw new Error('texte indisponible');
}

/** Vendredi « islamique » : du coucher du soleil le jeudi au coucher du soleil le vendredi (approx. 18 h si inconnu). */
export function isKahfTime(now: Date, maghrib?: Date) {
  const d = now.getDay();
  const cut = maghrib ? maghrib.getHours() * 60 + maghrib.getMinutes() : 18 * 60;
  const m = now.getHours() * 60 + now.getMinutes();
  return (d === 4 && m >= cut) || (d === 5 && m < cut);
}

/** Identifiant de la semaine (vendredi concerné) pour mémoriser « lu cette semaine ». */
export function fridayKey(now: Date) {
  const d = new Date(now);
  const diff = (5 - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + (diff === 6 ? -1 : diff));
  return d.toISOString().slice(0, 10);
}
