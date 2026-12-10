/**
 * Manifeste audio en mémoire (rempli par le client du relais). Pas de base embarquée.
 */
import { resolveQfAudioUrl } from './qf-policy';

const mem = new Map<string, { at: number; urls: string[] }>();

const key = (rid: string, s: number) => `${rid}:${s}`;

export function rememberChapterAudio(rid: string, surah: number, urls: string[], at: number) {
  const clean = urls.map((u) => resolveQfAudioUrl(u) ?? '');
  mem.set(key(rid, surah), { at, urls: clean });
}

export function peekQfAudio(rid: string, surah: number, ayah: number): string | null {
  const hit = mem.get(key(rid, surah));
  const url = hit?.urls[ayah - 1];
  return url || null;
}

export function peekChapterAudio(rid: string, surah: number): { at: number; urls: string[] } | null {
  return mem.get(key(rid, surah)) ?? null;
}

export function clearQfAudioMemory() {
  mem.clear();
}
