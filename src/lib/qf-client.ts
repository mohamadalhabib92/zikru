/**
 * Client du relais Quran Foundation. Le client_secret n’est pas ici.
 * Cache appareil (clés qf-*), effaçable avec les autres caches, rafraîchi au plus tous les 7 jours.
 */
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './backend';
import { rememberChapterAudio, peekChapterAudio, peekQfAudio } from './qf-audio';
import { setLiveTranslations, type LiveTranslation, qfIdOf } from './qf-catalog';
import { contentStale, plainQfText, resolveQfAudioUrl } from './qf-policy';
import { loadJSON, saveCacheJSON } from './storage';

const SYNC_KEY = 'qf-sync-at';
const CATALOG_KEY = 'qf-catalog';

export function qfRelayUrl(): string | null {
  const override = (process.env.EXPO_PUBLIC_QF_RELAY_URL ?? '').trim();
  if (override && !override.startsWith('YOUR_')) return override.replace(/\/$/, '');
  if (!SUPABASE_URL.value) return null;
  return `${SUPABASE_URL.value.replace(/\/$/, '')}/functions/v1/qf-relay`;
}

export async function qfRelay(path: string, query: Record<string, string> = {}): Promise<unknown> {
  const base = qfRelayUrl();
  if (!base) throw new Error('relais Quran Foundation non configuré');
  const u = new URL(base);
  u.searchParams.set('path', path);
  for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (SUPABASE_ANON_KEY.value) {
    headers.apikey = SUPABASE_ANON_KEY.value;
    headers.Authorization = `Bearer ${SUPABASE_ANON_KEY.value}`;
  }
  const r = await fetch(u.toString(), { headers });
  if (!r.ok) throw new Error(`qf ${r.status}`);
  return r.json();
}

type Page<T> = { rows: T[]; next: number | null };

async function pages<T>(path: string, query: Record<string, string>, pick: (body: unknown) => Page<T>): Promise<T[]> {
  const out: T[] = [];
  let page = 1;
  for (let guard = 0; guard < 40; guard++) {
    const body = await qfRelay(path, { ...query, per_page: '50', page: String(page), words: 'false' });
    const got = pick(body);
    out.push(...got.rows);
    if (!got.next || got.next === page) break;
    page = got.next;
  }
  return out;
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
}

export async function fetchQfSurahLines(surah: number, edition: string, now = Date.now()): Promise<string[] | null> {
  const id = qfIdOf(edition);
  if (!id) return null;
  const key = `qf-tr-${id}-${surah}`;
  const cached = await loadJSON<{ at: number; lines: string[] } | null>(key, null);
  const decision = contentStale(cached?.at ?? null, now, true);
  if (cached?.lines?.length && decision !== 'refresh') return cached.lines;
  try {
    const rows = await pages<{ n: number; text: string }>(`/content/api/v4/verses/by_chapter/${surah}`, { translations: String(id) }, (body) => {
      const o = asRecord(body);
      const verses = Array.isArray(o?.verses) ? o.verses : [];
      const pagination = asRecord(o?.pagination);
      const next = typeof pagination?.next_page === 'number' ? pagination.next_page : null;
      return {
        next,
        rows: verses.map((v) => {
          const row = asRecord(v);
          const tr = Array.isArray(row?.translations) ? row.translations : [];
          const hit = tr.map(asRecord).find((t) => t && Number(t.resource_id) === id);
          return { n: Number(row?.verse_number) || 0, text: plainQfText(String(hit?.text ?? '')) };
        }),
      };
    });
    const lines = rows.filter((r) => r.n > 0).sort((a, b) => a.n - b.n).map((r) => r.text);
    if (!lines.length) return cached?.lines ?? null;
    await saveCacheJSON(key, { at: now, lines });
    return lines;
  } catch {
    return cached?.lines ?? null;
  }
}

export async function ensureQfChapterAudio(rid: string, qfId: number, surah: number, now = Date.now()): Promise<string[] | null> {
  const key = `qf-audio-${rid}-${surah}`;
  const mem = peekChapterAudio(rid, surah);
  const cached = mem ?? (await loadJSON<{ at: number; urls: string[] } | null>(key, null));
  if (cached?.urls?.length && contentStale(cached.at, now, true) !== 'refresh') {
    if (!mem) rememberChapterAudio(rid, surah, cached.urls, cached.at);
    return peekChapterAudio(rid, surah)?.urls ?? cached.urls;
  }
  try {
    const rows = await pages<{ key: string; url: string }>(`/content/api/v4/recitations/${qfId}/by_chapter/${surah}`, {}, (body) => {
      const o = asRecord(body);
      const files = Array.isArray(o?.audio_files) ? o.audio_files : [];
      const pagination = asRecord(o?.pagination);
      const next = typeof pagination?.next_page === 'number' ? pagination.next_page : null;
      return {
        next,
        rows: files.map((f) => {
          const row = asRecord(f);
          return { key: String(row?.verse_key ?? ''), url: String(row?.url ?? '') };
        }),
      };
    });
    const urls = rows
      .map((r) => ({ n: Number(r.key.split(':')[1]) || 0, url: resolveQfAudioUrl(r.url) ?? '' }))
      .filter((r) => r.n > 0)
      .sort((a, b) => a.n - b.n)
      .map((r) => r.url);
    if (!urls.some(Boolean)) return cached?.urls ?? null;
    rememberChapterAudio(rid, surah, urls, now);
    await saveCacheJSON(key, { at: now, urls });
    return urls;
  } catch {
    if (cached?.urls?.length) {
      rememberChapterAudio(rid, surah, cached.urls, cached.at);
      return cached.urls;
    }
    return null;
  }
}

export function cachedAyahUrl(rid: string, surah: number, ayah: number): string | null {
  return peekQfAudio(rid, surah, ayah);
}

export async function fetchQfTafsir(surah: number, ayah: number, now = Date.now()): Promise<string> {
  const key = `qf-tafsir-91-${surah}-${ayah}`;
  const cached = await loadJSON<{ at: number; text: string } | null>(key, null);
  if (cached?.text && contentStale(cached.at, now, true) !== 'refresh') return cached.text;
  try {
    const body = await qfRelay(`/content/api/v4/tafsirs/91/by_ayah/${surah}:${ayah}`);
    const o = asRecord(body);
    const tafsir = asRecord(o?.tafsir) ?? o;
    const text = plainQfText(String(tafsir?.text ?? ''));
    if (!text) throw new Error('vide');
    await saveCacheJSON(key, { at: now, text });
    return text;
  } catch (e) {
    if (cached?.text) return cached.text;
    throw e;
  }
}

function readTranslations(body: unknown): LiveTranslation[] {
  const o = asRecord(body);
  const rows = Array.isArray(o?.translations) ? o.translations : Array.isArray(body) ? body : [];
  const out: LiveTranslation[] = [];
  for (const row of rows) {
    const r = asRecord(row);
    if (!r) continue;
    const id = Number(r.id);
    if (!Number.isInteger(id) || id <= 0) continue;
    const language = typeof r.language_code === 'string' ? r.language_code : typeof r.language === 'string' && r.language.length <= 8 ? r.language : undefined;
    out.push({
      id,
      name: String(r.name ?? r.translated_name ?? `Quran Foundation ${id}`),
      author: String(r.author_name ?? r.author ?? r.name ?? ''),
      language,
    });
  }
  return out;
}

/** Au lancement : si le dernier succès a plus de 7 jours, recharge le catalogue. Hors ligne : on garde le cache. */
export async function refreshQfCatalogIfDue(now = Date.now()): Promise<void> {
  const cached = await loadJSON<{ at: number; rows: LiveTranslation[] } | null>(CATALOG_KEY, null);
  if (cached?.rows?.length) setLiveTranslations(cached.rows);
  const at = await loadJSON<number | null>(SYNC_KEY, null);
  if (contentStale(at, now, true) !== 'refresh' && cached?.rows?.length) return;
  try {
    const body = await qfRelay('/content/api/v4/resources/translations');
    const rows = readTranslations(body);
    if (!rows.length) return;
    setLiveTranslations(rows);
    await saveCacheJSON(CATALOG_KEY, { at: now, rows });
    await saveCacheJSON(SYNC_KEY, now);
  } catch {
    // hors ligne ou relais pas encore déployé : le cache reste affiché
  }
}

export async function duaRangeText(ref: string, edition: string): Promise<string> {
  const m = /^(\d+):(\d+)(?:-(\d+))?$/.exec(ref);
  if (!m) return '';
  const s = Number(m[1]);
  const a = Number(m[2]);
  const b = Number(m[3] ?? m[2]);
  const lines = await fetchQfSurahLines(s, edition);
  if (!lines?.length) return '';
  return lines.slice(a - 1, b).filter(Boolean).join(' ');
}
