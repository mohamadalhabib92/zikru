/**
 * Texte du lecteur : arabe uthmani Tanzil embarqué, traduction Quran Foundation en cache,
 * tafsir as-Sa‘di (Quran Foundation 91) dans le build store.
 */
import { stripBasmala } from './quran';
import { fetchQuranEncSurah } from './quran-enc';
import { isQuranEncId, quranEncKeyOf } from './quran-licenses';
import { editionFetchAllowed, storeRelease, tafsirAllowed } from './release-content';
import { cachedTranslation } from './quran-offline';
import { fromIndex, OFFSETS, TOTAL_AYAHS } from './quran-nav';
import { loadSurahRaw, peekSurahRaw, preloadSurahRaw } from './quran-sura/load';
import { loadJSON, saveCacheJSON } from './storage';
import { SURAHS } from './surahs';

let uthP: Promise<string[]> | null = null;
/** Les 6236 versets en écriture uthmani (index global), basmala d’ouverture retirée (affichée à part). */
export function loadUthmani(): Promise<string[]> {
  if (!uthP)
    uthP = import('./quran-uthmani').then(({ QURAN_UTHMANI }) => {
      const out: string[] = new Array(TOTAL_AYAHS);
      for (const line of QURAN_UTHMANI.split('\n')) {
        if (!line || line[0] === '#') continue;
        const i = line.indexOf('|'), j = line.indexOf('|', i + 1);
        const s = +line.slice(0, i), a = +line.slice(i + 1, j);
        const t = line.slice(j + 1);
        out[OFFSETS[s - 1] + a - 1] = s !== 1 && a === 1 ? stripBasmala(t) : t;
      }
      return out;
    });
  return uthP;
}

const shown = new Map<number, string[]>();
function presentSurah(n: number, raw: readonly string[]): string[] {
  const hit = shown.get(n);
  if (hit) return hit;
  const lines = raw.map((t, i) => (n !== 1 && i === 0 ? stripBasmala(t) : t));
  shown.set(n, lines);
  return lines;
}

/** Versets affichables de la sourate, si ce module est déjà en mémoire. */
export function peekSurahUthmani(n: number): string[] | null {
  const raw = peekSurahRaw(n);
  return raw ? presentSurah(n, raw) : null;
}

/** Une sourate seulement : le fichier complet (~1,4 Mo) n’est pas chargé. */
export function loadSurahUthmani(n: number): Promise<string[]> {
  const ready = peekSurahUthmani(n);
  if (ready) return Promise.resolve(ready);
  return loadSurahRaw(n).then((raw) => presentSurah(n, raw));
}

export function preloadSurahUthmani(n: number) {
  if (n >= 1 && n <= 114) preloadSurahRaw(n);
}

/** Verset déjà chargé (index global). */
export function uthmaniAt(i: number): string {
  const [s, a] = fromIndex(i);
  return peekSurahUthmani(s)?.[a - 1] ?? '';
}
/** Basmala en écriture uthmani (verset 1:1 du texte Tanzil). */
export const BASMALA_UTHMANI = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

const mem = new Map<string, Promise<string[] | null>>();
/** Traduction (ou translittération « en.transliteration ») d’une sourate, depuis le cache puis le réseau. */
export function surahEdition(n: number, ed: string): Promise<string[] | null> {
  const k = `${n}-${ed}`;
  if (!mem.has(k)) {
    const p = (async () => {
      if (!editionFetchAllowed(ed)) return null;
      const own = await loadJSON<string[] | { at: number; lines: string[] } | null>(`qtr-${n}-${ed}`, null);
      if (Array.isArray(own) && own.length) return own;
      if (own && !Array.isArray(own) && own.lines?.length) return own.lines;
      if (ed.startsWith('qf:')) {
        const { fetchQfSurahLines } = await import('./qf-client');
        const lines = await fetchQfSurahLines(n, ed);
        if (lines?.length) {
          await saveCacheJSON(`qtr-${n}-${ed}`, lines);
          return lines;
        }
        return null;
      }
      if (storeRelease()) return null;
      const full = await cachedTranslation(ed).catch(() => null);
      if (full?.length) return full.slice(OFFSETS[n - 1], OFFSETS[n - 1] + SURAHS[n - 1][4]);
      const old = await loadJSON<{ ayahs?: { tr: string }[] } | null>(`quran3-${n}-${ed}`, null);
      if (old?.ayahs?.length) return old.ayahs.map((a) => a.tr);
      try {
        const out = isQuranEncId(ed)
          ? await fetchQuranEncSurah(quranEncKeyOf(ed), n)
          : await (async () => {
              const { fetchAlquranEdition } = await import('./legacy-sources');
              return fetchAlquranEdition(n, ed);
            })();
        if (!out?.length) return null;
        await saveCacheJSON(`qtr-${n}-${ed}`, out);
        return out;
      } catch {
        return null;
      }
    })();
    p.then((v) => v || mem.delete(k));
    mem.set(k, p);
  }
  return mem.get(k)!;
}

export type Tafsir = { id: string; name: string; lang: 'ar' | 'en' | 'fr'; src: string };
export const TAFSIRS: Tafsir[] = [
  { id: 'saadi', name: 'Tafsir as-Sa‘di', lang: 'ar', src: 'Quran Foundation (tafsir 91)' },
  { id: 'muyassar', name: 'At-Tafsir al-Muyassar', lang: 'ar', src: 'développement seulement' },
  { id: 'jalalayn', name: 'Tafsir al-Jalalayn', lang: 'ar', src: 'développement seulement' },
  { id: 'ibnkathir', name: 'Ibn Kathir (abrégé, anglais)', lang: 'en', src: 'développement seulement' },
];
const QCOM: Record<string, number> = { saadi: 91, ibnkathir: 169 };
const CLOUD: Record<string, string> = { muyassar: 'ar.muyassar', jalalayn: 'ar.jalalayn' };

const decode = (s: string) =>
  s
    .replace(/<\/(p|h\d|div|li)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, '’')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** Tafsir d’un verset (mis en cache après la première lecture). */
export async function getTafsir(id: string, s: number, a: number): Promise<string> {
  if (!tafsirAllowed(id)) throw new Error('licence non confirmée');
  const key = `tafsir-${id}-${s}-${a}`;
  const c = await loadJSON<string | null>(key, null);
  if (c) return c;
  let text = '';
  if (id === 'saadi') {
    const { fetchQfTafsir } = await import('./qf-client');
    text = await fetchQfTafsir(s, a);
  } else if (!storeRelease() && CLOUD[id]) {
    const { fetchAlquranAyah } = await import('./legacy-sources');
    text = await fetchAlquranAyah(s, a, CLOUD[id]);
  } else if (!storeRelease() && QCOM[id]) {
    const { fetchQuranComTafsir } = await import('./legacy-sources');
    text = decode(await fetchQuranComTafsir(QCOM[id], s, a));
  }
  if (!text) throw new Error('vide');
  await saveCacheJSON(key, text);
  return text;
}
