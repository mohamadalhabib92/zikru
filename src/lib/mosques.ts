/**
 * Localisateur de mosquées : OpenStreetMap / Overpass, sans clé d’API.
 * Les coordonnées envoyées sont arrondies (~100 m). Aucun serveur Zikru ne les reçoit ni ne les journalise.
 * En cas d’échec réseau, on ne fabrique aucune mosquée.
 */

export const MOSQUE_RADII_M = [2000, 5000, 10000, 25000] as const;
export type MosqueRadiusM = (typeof MOSQUE_RADII_M)[number];
export const DEFAULT_MOSQUE_RADIUS_M: MosqueRadiusM = 5000;

export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.openstreetmap.fr/api/interpreter',
] as const;

export const OVERPASS_TIMEOUT_MS = 12_000;
export const MOSQUE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
export const MOSQUE_CACHE_KEY = 'mosque-locator-cache';

const EARTH_M = 6_371_000;
const DEDUP_M = 40;

export type OsmTags = Record<string, string>;
export type OsmElement = {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: OsmTags;
};

export type Mosque = {
  id: string;
  osmType: 'node' | 'way' | 'relation';
  osmId: number;
  name: string;
  lat: number;
  lng: number;
  distanceM: number;
  address: string | null;
};

export type MosqueCache = {
  at: number;
  lat: number;
  lng: number;
  radiusM: number;
  mosques: Mosque[];
};

export type DirectionsPlatform = 'ios' | 'android' | 'web' | 'macos';

/** Arrondi identique au GPS Zikru (~110 m) : assez précis pour un rayon de 2 km, sans envoyer la position brute. */
export function roundCoord(n: number): number {
  return Math.round(n * 1e3) / 1e3;
}

export function haversineM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function formatDistanceM(meters: number): string {
  const m = Math.max(0, Number.isFinite(meters) ? meters : 0);
  if (m < 1000) return `${Math.round(m)} m`;
  const km = m / 1000;
  const text = km < 10 ? (Math.round(km * 10) / 10).toFixed(1) : String(Math.round(km));
  return `${text} km`;
}

export function isMosqueRadius(n: unknown): n is MosqueRadiusM {
  return typeof n === 'number' && (MOSQUE_RADII_M as readonly number[]).includes(n);
}

/** Requête Overpass : lieux de culte musulmans (nœuds, chemins, relations) autour d’un point. */
export function buildOverpassQuery(lat: number, lng: number, radiusM: number, timeoutS = 20): string {
  const r = Math.max(200, Math.min(50_000, Math.round(radiusM)));
  const la = roundCoord(lat);
  const ln = roundCoord(lng);
  const t = Math.max(5, Math.min(40, Math.round(timeoutS)));
  return (
    `[out:json][timeout:${t}];\n` +
    `(\n` +
    `  node["amenity"="place_of_worship"]["religion"="muslim"](around:${r},${la},${ln});\n` +
    `  way["amenity"="place_of_worship"]["religion"="muslim"](around:${r},${la},${ln});\n` +
    `  relation["amenity"="place_of_worship"]["religion"="muslim"](around:${r},${la},${ln});\n` +
    `);\n` +
    `out center tags;`
  );
}

function tag(tags: OsmTags | undefined, key: string): string | null {
  const v = tags?.[key]?.trim();
  return v ? v : null;
}

export function mosqueName(tags: OsmTags | undefined, lang: string, fallback: string): string {
  const order =
    lang === 'ar'
      ? ['name:ar', 'name', 'name:fr', 'name:en', 'official_name', 'alt_name']
      : lang === 'en' || lang === 'de' || lang === 'de-CH'
        ? ['name:en', 'name', 'name:fr', 'name:ar', 'official_name', 'alt_name']
        : ['name:fr', 'name', 'name:en', 'name:ar', 'official_name', 'alt_name'];
  for (const k of order) {
    const v = tag(tags, k);
    if (v) return v;
  }
  return fallback;
}

export function mosqueAddress(tags: OsmTags | undefined): string | null {
  const full = tag(tags, 'addr:full');
  if (full) return full;
  const street = [tag(tags, 'addr:housenumber'), tag(tags, 'addr:street')].filter(Boolean).join(' ');
  const city = tag(tags, 'addr:city') ?? tag(tags, 'addr:town') ?? tag(tags, 'addr:village') ?? tag(tags, 'addr:suburb') ?? tag(tags, 'addr:place');
  const line = [street || null, city].filter(Boolean).join(', ');
  return line || null;
}

function elementPoint(el: OsmElement): { lat: number; lng: number } | null {
  const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
  const lng = typeof el.lon === 'number' ? el.lon : el.center?.lon;
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

function osmType(t: string | undefined): Mosque['osmType'] | null {
  return t === 'node' || t === 'way' || t === 'relation' ? t : null;
}

function namedBetter(a: Mosque, b: Mosque, fallback: string): Mosque {
  const aNamed = a.name !== fallback;
  const bNamed = b.name !== fallback;
  if (aNamed !== bNamed) return aNamed ? a : b;
  if ((a.address ? 1 : 0) !== (b.address ? 1 : 0)) return a.address ? a : b;
  if (a.osmType !== 'node' && b.osmType === 'node') return a;
  return a.distanceM <= b.distanceM ? a : b;
}

/** Parse les éléments OSM, ignore le hors-sujet, dédoublonne (même objet ou même lieu à ~40 m), trie par distance. */
export function parseOsmMosques(
  elements: unknown,
  origin: { lat: number; lng: number },
  lang: string,
  fallbackName: string,
): Mosque[] {
  if (!Array.isArray(elements)) return [];
  const seen = new Set<string>();
  const raw: Mosque[] = [];
  for (const item of elements) {
    const el = item as OsmElement;
    const type = osmType(el?.type);
    const id = typeof el?.id === 'number' && Number.isFinite(el.id) ? el.id : null;
    if (!type || id == null) continue;
    const religion = tag(el.tags, 'religion');
    const amenity = tag(el.tags, 'amenity');
    if (amenity && amenity !== 'place_of_worship') continue;
    if (religion && religion !== 'muslim' && religion !== 'islam') continue;
    const pt = elementPoint(el);
    if (!pt) continue;
    const key = `${type}/${id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    raw.push({
      id: key,
      osmType: type,
      osmId: id,
      name: mosqueName(el.tags, lang, fallbackName),
      lat: pt.lat,
      lng: pt.lng,
      distanceM: haversineM(origin.lat, origin.lng, pt.lat, pt.lng),
      address: mosqueAddress(el.tags),
    });
  }
  raw.sort((a, b) => a.distanceM - b.distanceM || a.name.localeCompare(b.name));
  const kept: Mosque[] = [];
  for (const m of raw) {
    const dupIdx = kept.findIndex((k) => haversineM(k.lat, k.lng, m.lat, m.lng) <= DEDUP_M);
    if (dupIdx === -1) kept.push(m);
    else kept[dupIdx] = namedBetter(kept[dupIdx], m, fallbackName);
  }
  return kept.sort((a, b) => a.distanceM - b.distanceM || a.name.localeCompare(b.name));
}

export function sortMosquesByDistance(list: Mosque[]): Mosque[] {
  return [...list].sort((a, b) => a.distanceM - b.distanceM || a.name.localeCompare(b.name));
}

export function directionsPlatform(os: string, iosAppOnMac = false): DirectionsPlatform {
  if (os === 'ios' || os === 'macos' || iosAppOnMac) return os === 'macos' || iosAppOnMac ? 'macos' : 'ios';
  if (os === 'android') return 'android';
  return 'web';
}

/** URL d’itinéraire : Apple Plans (iOS/macOS), geo Android, OpenStreetMap sur le web. */
export function directionsUrl(lat: number, lng: number, name: string, platform: DirectionsPlatform): string {
  const la = roundCoord(lat);
  const ln = roundCoord(lng);
  const label = encodeURIComponent(name.trim() || 'Mosque');
  if (platform === 'ios' || platform === 'macos') {
    return `https://maps.apple.com/?daddr=${la},${ln}&q=${label}&dirflg=d`;
  }
  if (platform === 'android') {
    return `geo:${la},${ln}?q=${la},${ln}(${label})`;
  }
  return `https://www.openstreetmap.org/directions?to=${la}%2C${ln}#map=16/${la}/${ln}`;
}

export function cacheMatches(cache: MosqueCache | null | undefined, lat: number, lng: number, radiusM: number): cache is MosqueCache {
  if (!cache || !Array.isArray(cache.mosques)) return false;
  return cache.radiusM === radiusM && Math.abs(cache.lat - roundCoord(lat)) < 0.002 && Math.abs(cache.lng - roundCoord(lng)) < 0.002;
}

export function cacheFresh(cache: MosqueCache, now = Date.now()): boolean {
  return now - cache.at < MOSQUE_CACHE_TTL_MS;
}

type FetchLike = (input: string, init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

async function postOverpass(url: string, query: string, fetchFn: FetchLike, timeoutMs: number): Promise<unknown> {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => ctrl?.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', Accept: 'application/json' },
      body: `data=${encodeURIComponent(query)}`,
      signal: ctrl?.signal,
    });
    if (!res.ok) throw new Error(`Overpass ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export type NearbyResult =
  | { ok: true; mosques: Mosque[]; source: 'network' | 'cache'; stale: boolean }
  | { ok: false; reason: 'offline' | 'error'; cached: Mosque[] | null };

/**
 * Interroge Overpass (miroirs de repli). En cas d’échec, renvoie le cache s’il correspond,
 * sinon un échec explicite — jamais une liste inventée.
 */
export async function fetchNearbyMosques(opts: {
  lat: number;
  lng: number;
  radiusM: number;
  lang: string;
  fallbackName: string;
  cache?: MosqueCache | null;
  force?: boolean;
  fetchFn?: FetchLike;
  endpoints?: readonly string[];
  timeoutMs?: number;
  now?: number;
}): Promise<NearbyResult> {
  const lat = roundCoord(opts.lat);
  const lng = roundCoord(opts.lng);
  const radiusM = isMosqueRadius(opts.radiusM) ? opts.radiusM : DEFAULT_MOSQUE_RADIUS_M;
  const cached = cacheMatches(opts.cache, lat, lng, radiusM) ? opts.cache : null;
  if (cached && !opts.force && cacheFresh(cached, opts.now)) {
    return { ok: true, mosques: cached.mosques, source: 'cache', stale: false };
  }
  const query = buildOverpassQuery(lat, lng, radiusM);
  const fetchFn = opts.fetchFn ?? (globalThis.fetch as FetchLike);
  const endpoints = opts.endpoints ?? OVERPASS_ENDPOINTS;
  const timeoutMs = opts.timeoutMs ?? OVERPASS_TIMEOUT_MS;
  let lastErr: unknown = null;
  for (const url of endpoints) {
    try {
      const json = (await postOverpass(url, query, fetchFn, timeoutMs)) as { elements?: unknown };
      const mosques = parseOsmMosques(json?.elements, { lat, lng }, opts.lang, opts.fallbackName);
      return { ok: true, mosques, source: 'network', stale: false };
    } catch (e) {
      lastErr = e;
    }
  }
  if (cached) return { ok: true, mosques: cached.mosques, source: 'cache', stale: true };
  const offline = lastErr instanceof Error && /abort|network|failed|fetch/i.test(lastErr.message);
  return { ok: false, reason: offline ? 'offline' : 'error', cached: null };
}
