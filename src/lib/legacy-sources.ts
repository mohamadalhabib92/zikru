/**
 * Sources retirées du build App Store (EveryAyah, Islamic Network, mp3quran, alquran.cloud, api.quran.com).
 * Metro remplace ce module par src/lib/stubs/legacy-sources.ts quand EXPO_PUBLIC_STORE_RELEASE=1.
 * Le développement peut encore les joindre. Le wolof n’y est pas inventé.
 */
import { OFFSETS } from './quran-nav';

const p3 = (n: number) => String(n).padStart(3, '0');

const FOLDERS: Record<string, string> = {
  alafasy: 'Alafasy_128kbps',
  husary: 'Husary_128kbps',
  'husary-muallim': 'Husary_Muallim_128kbps',
  minshawi: 'Minshawy_Murattal_128kbps',
  abdulbasit: 'Abdul_Basit_Murattal_192kbps',
  'warsh-dosary': 'warsh/warsh_ibrahim_aldosary_128kbps',
  'warsh-jazaery': 'warsh/warsh_yassin_al_jazaery_64kbps',
};

const FALLBACK: Record<string, string> = {
  alafasy: '128/ar.alafasy',
  husary: '128/ar.husary',
  minshawi: '128/ar.minshawi',
  abdulbasit: '192/ar.abdulbasitmurattal',
};

export function legacyAyahUrl(id: string, s: number, a: number): string | null {
  const folder = FOLDERS[id];
  if (!folder) return null;
  return `https://everyayah.com/data/${folder}/${p3(s)}${p3(a)}.mp3`;
}

export function legacyFallbackUrl(id: string, s: number, a: number): string | null {
  const fb = FALLBACK[id];
  if (!fb) return null;
  return `https://cdn.islamic.network/quran/audio/${fb}/${OFFSETS[s - 1] + a}.mp3`;
}

export const LEGACY_KAHF_AUDIO = ['https://cdn.mp3quran.net/audio/mishary-alafasy/r1/018.mp3', 'https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/18.mp3'];

type CloudAyah = { numberInSurah?: number; text: string };

export async function fetchAlquranSurahEditions(surah: number, editions: string): Promise<CloudAyah[][]> {
  const r = await fetch(`https://api.alquran.cloud/v1/surah/${surah}/editions/${editions}`);
  if (!r.ok) throw new Error(`alquran.cloud ${r.status}`);
  const j = (await r.json()) as { data: { ayahs: CloudAyah[] }[] };
  return j.data.map((d) => d.ayahs);
}

export async function fetchAlquranEdition(surah: number, edition: string): Promise<string[] | null> {
  const r = await fetch(`https://api.alquran.cloud/v1/surah/${surah}/${edition}`);
  if (!r.ok) return null;
  const j = (await r.json()) as { data: { ayahs: { text: string }[] } };
  return j.data.ayahs.map((a) => a.text);
}

export async function fetchAlquranQuran(edition: string): Promise<string[]> {
  const r = await fetch(`https://api.alquran.cloud/v1/quran/${edition}`);
  if (!r.ok) throw new Error(`alquran.cloud ${r.status}`);
  const j = (await r.json()) as { data: { surahs: { ayahs: { text: string }[] }[] } };
  return j.data.surahs.flatMap((s) => s.ayahs.map((a) => a.text.replace(/\s*\n\s*/g, ' ')));
}

export async function fetchAlquranAyah(s: number, a: number, edition: string): Promise<string> {
  const r = await fetch(`https://api.alquran.cloud/v1/ayah/${s}:${a}/${edition}`);
  if (!r.ok) throw new Error(String(r.status));
  return ((await r.json()) as { data: { text: string } }).data.text;
}

export async function fetchQuranComTafsir(id: number, s: number, a: number): Promise<string> {
  const r = await fetch(`https://api.quran.com/api/v4/tafsirs/${id}/by_ayah/${s}:${a}`);
  if (!r.ok) throw new Error(String(r.status));
  return ((await r.json()) as { tafsir: { text: string } }).tafsir.text;
}

export async function fetchTajweedSurah(n: number): Promise<string[] | null> {
  const r = await fetch(`https://api.alquran.cloud/v1/surah/${n}/quran-tajweed`);
  if (!r.ok) return null;
  const j = (await r.json()) as { data?: { ayahs?: { text: string }[] } };
  return j.data?.ayahs?.map((a) => a.text) ?? null;
}

export async function searchAlquran(q: string, edition: string): Promise<{ n: number; ref: string; text: string }[]> {
  const r = await fetch(`https://api.alquran.cloud/v1/search/${encodeURIComponent(q)}/all/${edition}`);
  const j = await r.json();
  const m = (j?.data?.matches ?? []) as { text: string; surah: { number: number; englishName: string }; numberInSurah: number }[];
  return m.slice(0, 30).map((x) => ({ n: x.surah.number, ref: `${x.surah.englishName} ${x.surah.number}:${x.numberInSurah}`, text: x.text }));
}
