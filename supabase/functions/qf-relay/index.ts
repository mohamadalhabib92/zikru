// Relais Quran Foundation pour Zikru. CODE SEULEMENT : ne pas déployer depuis cet agent.
// Le client_secret reste dans les secrets Supabase (QF_CLIENT_ID, QF_CLIENT_SECRET, QF_ENV).
// Déploiement : docs/qf-relay.md
//
// QF_RULES_START
const RELAY_RULES = [
  '^/content/api/v4/chapters$',
  '^/content/api/v4/chapters/(?:[1-9]|[1-9]\\d|10\\d|11[0-4])$',
  '^/content/api/v4/verses/by_chapter/(?:[1-9]|[1-9]\\d|10\\d|11[0-4])$',
  '^/content/api/v4/verses/by_key/(?:[1-9]|[1-9]\\d|10\\d|11[0-4]):(?:[1-9]\\d{0,2})$',
  '^/content/api/v4/recitations/[1-9]\\d{0,3}/by_chapter/(?:[1-9]|[1-9]\\d|10\\d|11[0-4])$',
  '^/content/api/v4/resources/(?:translations|recitations|languages|tafsirs)$',
  '^/content/api/v4/tafsirs/[1-9]\\d{0,3}/by_ayah/(?:[1-9]|[1-9]\\d|10\\d|11[0-4]):(?:[1-9]\\d{0,2})$',
  '^/content/api/v4/tafsirs/[1-9]\\d{0,3}/by_chapter/(?:[1-9]|[1-9]\\d|10\\d|11[0-4])$',
];
// QF_RULES_END

const QUERY_KEYS = new Set(['translations', 'tafsirs', 'audio', 'per_page', 'page', 'words', 'fields', 'language', 'translation_fields', 'tafsir_fields', 'word_fields', 'foot_notes']);
const RULES = RELAY_RULES.map((s) => new RegExp(s));
const GRANULAR = 'content.quran.read content.translations.read content.tafsirs.read content.audio.read content.metadata.read';
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 90;

const ALLOW_ORIGINS = ['https://mohamadalhabib92.github.io', 'https://app.zikru.app', 'http://localhost:8081', 'http://localhost:19006'];

type Token = { access: string; exp: number; scope: string };

let tokenCache: Token | null = null;
const hits = new Map<string, { n: number; reset: number }>();

function envName(): 'prelive' | 'production' {
  return (Deno.env.get('QF_ENV') ?? 'prelive').trim() === 'production' ? 'production' : 'prelive';
}

function endpoints() {
  return envName() === 'production'
    ? { auth: 'https://oauth2.quran.foundation/oauth2/token', api: 'https://apis.quran.foundation' }
    : { auth: 'https://prelive-oauth2.quran.foundation/oauth2/token', api: 'https://apis-prelive.quran.foundation' };
}

function cors(origin: string | null): Record<string, string> {
  const local = !!origin && /^http:\/\/localhost:\d+$/.test(origin);
  const ok = !origin || local || ALLOW_ORIGINS.includes(origin);
  const allow = !origin ? '*' : ok ? origin : 'null';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    Vary: 'Origin',
  };
}

function json(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(origin), 'Content-Type': 'application/json' } });
}

function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for') ?? '';
  return fwd.split(',')[0].trim() || 'local';
}

function limited(ip: string, now: number): boolean {
  const row = hits.get(ip);
  if (!row || now >= row.reset) {
    hits.set(ip, { n: 1, reset: now + WINDOW_MS });
    return false;
  }
  row.n += 1;
  return row.n > MAX_PER_WINDOW;
}

function pathAllowed(path: string): boolean {
  const clean = (path.startsWith('/') ? path : `/${path}`).split('?')[0].replace(/\/+$/, '') || '/';
  return RULES.some((r) => r.test(clean));
}

function queryAllowed(query: Record<string, string>): boolean {
  for (const [k, v] of Object.entries(query)) {
    if (!QUERY_KEYS.has(k) || typeof v !== 'string' || v.length > 200) return false;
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

async function requestToken(scope: string): Promise<{ access: string; expiresIn: number } | { error: string; status: number }> {
  const id = (Deno.env.get('QF_CLIENT_ID') ?? '').trim();
  const secret = (Deno.env.get('QF_CLIENT_SECRET') ?? '').trim();
  if (!id || !secret) return { error: 'not_configured', status: 503 };
  const { auth } = endpoints();
  const r = await fetch(auth, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${id}:${secret}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials', scope }),
  });
  if (!r.ok) return { error: 'token', status: r.status };
  const j = await r.json();
  const access = typeof j.access_token === 'string' ? j.access_token : '';
  const expiresIn = Number(j.expires_in) || 3600;
  if (!access) return { error: 'token', status: 502 };
  return { access, expiresIn };
}

async function accessToken(force = false): Promise<{ access: string } | { error: string; status: number }> {
  const now = Date.now();
  if (!force && tokenCache && tokenCache.exp > now + 60_000) return { access: tokenCache.access };
  let scope = tokenCache?.scope || GRANULAR;
  let got = await requestToken(scope);
  if ('error' in got && got.status === 400 && scope !== 'content') {
    got = await requestToken('content');
    scope = 'content';
  }
  if ('error' in got) return got;
  tokenCache = { access: got.access, exp: now + got.expiresIn * 1000, scope };
  return { access: got.access };
}

async function upstream(path: string, query: Record<string, string>, retry: boolean): Promise<Response> {
  const tok = await accessToken(retry);
  if ('error' in tok) return new Response(JSON.stringify({ error: tok.error }), { status: tok.status });
  const id = (Deno.env.get('QF_CLIENT_ID') ?? '').trim();
  const u = new URL(`${endpoints().api}${path}`);
  for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { 'x-auth-token': tok.access, 'x-client-id': id, Accept: 'application/json' } });
  if (r.status === 401 && !retry) {
    tokenCache = null;
    return upstream(path, query, true);
  }
  return r;
}

async function readCall(req: Request): Promise<{ path: string; query: Record<string, string> } | null> {
  const url = new URL(req.url);
  if (req.method === 'GET') {
    const path = url.searchParams.get('path') ?? '';
    const query: Record<string, string> = {};
    url.searchParams.forEach((v, k) => {
      if (k !== 'path') query[k] = v;
    });
    return { path, query };
  }
  if (req.method === 'POST') {
    const body = await req.json().catch(() => null);
    if (!body || typeof body.path !== 'string') return null;
    const query: Record<string, string> = {};
    if (body.query && typeof body.query === 'object') {
      for (const [k, v] of Object.entries(body.query as Record<string, unknown>)) if (typeof v === 'string') query[k] = v;
    }
    return { path: body.path, query };
  }
  return null;
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(origin) });
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'method' }, 405, origin);
  if (limited(clientIp(req), Date.now())) return json({ error: 'rate' }, 429, origin);
  const call = await readCall(req);
  if (!call || !pathAllowed(call.path) || !queryAllowed(call.query)) return json({ error: 'forbidden_path' }, 403, origin);
  try {
    const r = await upstream(call.path, call.query, false);
    const text = await r.text();
    return new Response(text, { status: r.status, headers: { ...cors(origin), 'Content-Type': r.headers.get('Content-Type') ?? 'application/json' } });
  } catch {
    return json({ error: 'upstream' }, 502, origin);
  }
});
