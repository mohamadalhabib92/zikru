/**
 * Règles pures du relais Quran Foundation et du cache local.
 * Le même bloc QF_RULES est recopié dans supabase/functions/qf-relay/index.ts.
 * Aucun client_secret ici.
 */

export const QF_SYNC_MS = 7 * 24 * 60 * 60 * 1000;

export const QF_TERMS_URL = 'https://api-docs.quran.foundation/legal/developer-terms/';
export const QF_TERMS_UPDATED = '2026-11-20';
export const QF_ATTRIBUTION = 'Quran Foundation';

/** Hôtes audio renvoyés par l’API (URL absolue ou chemin relatif). */
export const QF_AUDIO_HOSTS = ['verses.quran.foundation', 'audio.qurancdn.com', 'verses.quran.com'] as const;

/** Hôtes que le build App Store ne doit plus joindre. */
export const BLOCKED_HOSTS = [
  'everyayah.com',
  'cdn.islamic.network',
  'mp3quran.net',
  'quranicaudio.com',
  'api.alquran.cloud',
  'api.quran.com',
  'quranenc.com',
] as const;

/**
 * Fichiers dont Metro remplace le module quand EXPO_PUBLIC_STORE_RELEASE=1
 * (voir metro.config.js). Les URL bloquées n’y sont pas « joignables » dans le binaire store.
 */
export const STORE_STUBBED_MODULES = ['legacy-sources', 'quran-enc', 'quran-dua-enc'] as const;

// QF_RULES_START
export const RELAY_RULES = [
  '^/content/api/v4/chapters$',
  '^/content/api/v4/chapters/(?:[1-9]|[1-9]\\d|10\\d|11[0-4])$',
  '^/content/api/v4/verses/by_chapter/(?:[1-9]|[1-9]\\d|10\\d|11[0-4])$',
  '^/content/api/v4/verses/by_key/(?:[1-9]|[1-9]\\d|10\\d|11[0-4]):(?:[1-9]\\d{0,2})$',
  '^/content/api/v4/recitations/[1-9]\\d{0,3}/by_chapter/(?:[1-9]|[1-9]\\d|10\\d|11[0-4])$',
  '^/content/api/v4/resources/(?:translations|recitations|languages|tafsirs)$',
  '^/content/api/v4/tafsirs/[1-9]\\d{0,3}/by_ayah/(?:[1-9]|[1-9]\\d|10\\d|11[0-4]):(?:[1-9]\\d{0,2})$',
  '^/content/api/v4/tafsirs/[1-9]\\d{0,3}/by_chapter/(?:[1-9]|[1-9]\\d|10\\d|11[0-4])$',
] as const;
// QF_RULES_END

export const RELAY_QUERY_KEYS = ['translations', 'tafsirs', 'audio', 'per_page', 'page', 'words', 'fields', 'language', 'translation_fields', 'tafsir_fields', 'word_fields', 'foot_notes'] as const;

const RULES = RELAY_RULES.map((s) => new RegExp(s));

export function relayPathAllowed(path: string): boolean {
  const p = path.startsWith('/') ? path : `/${path}`;
  const clean = p.split('?')[0].replace(/\/+$/, '') || '/';
  return RULES.some((r) => r.test(clean));
}

export function relayQueryAllowed(query: Record<string, string>): boolean {
  for (const [k, v] of Object.entries(query)) {
    if (!RELAY_QUERY_KEYS.includes(k as (typeof RELAY_QUERY_KEYS)[number])) return false;
    if (typeof v !== 'string' || v.length > 200) return false;
    if (k === 'per_page') {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1 || n > 50) return false;
    }
    if (k === 'page') {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1 || n > 400) return false;
    }
    if ((k === 'words' || k === 'foot_notes') && v !== 'true' && v !== 'false' && v !== '0' && v !== '1') return false;
    if ((k === 'translations' || k === 'tafsirs' || k === 'audio') && !/^[0-9]+(,[0-9]+)*$/.test(v)) return false;
  }
  return true;
}

export type SyncDecision = 'fresh' | 'refresh' | 'keep';

/** Cache plus vieux que 7 jours : rafraîchir si le réseau répond, sinon garder l’exemplaire. */
export function contentStale(cachedAt: number | null, now: number, online: boolean): SyncDecision {
  if (cachedAt == null || !Number.isFinite(cachedAt)) return online ? 'refresh' : 'keep';
  if (now - cachedAt < QF_SYNC_MS) return 'fresh';
  return online ? 'refresh' : 'keep';
}

export function blockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return BLOCKED_HOSTS.some((b) => h === b || h.endsWith(`.${b}`));
}

/** URL absolue servie par un hôte audio Quran Foundation, ou null. */
export function resolveQfAudioUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('..')) return null;
  const abs = /^https:\/\//i.test(trimmed) ? trimmed : `https://verses.quran.foundation/${trimmed.replace(/^\/+/, '')}`;
  let u: URL;
  try {
    u = new URL(abs);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:') return null;
  if (blockedHost(u.hostname)) return null;
  if (!QF_AUDIO_HOSTS.includes(u.hostname as (typeof QF_AUDIO_HOSTS)[number])) return null;
  return u.toString();
}

/** Lecture locale (fichier déjà téléchargé) ou flux QF. En store, aucun hôte bloqué. */
/** Texte Quran Foundation : les balises de note sont retirées, le sens n’est pas réécrit. */
export function plainQfText(s: string): string {
  return s
    .replace(/<sup[\s\S]*?<\/sup>/gi, '')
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
}

export function playbackUrlAllowed(url: string, release: boolean): boolean {
  if (!url) return false;
  if (url.startsWith('file:') || url.startsWith('content:') || url.startsWith('blob:') || url.startsWith('data:')) return true;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== 'https:') return false;
  if (release) return resolveQfAudioUrl(url) === url || QF_AUDIO_HOSTS.includes(u.hostname as (typeof QF_AUDIO_HOSTS)[number]);
  return true;
}
