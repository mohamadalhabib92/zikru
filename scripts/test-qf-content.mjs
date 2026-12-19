// Build App Store : aucune source bloquée n’est joignable, les identifiants enregistrés migrent, le cache expire à 7 jours.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLib } from './load-lib.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const { 'qf-policy': P, 'qf-catalog': C, 'qf-audio': A, 'release-content': G, 'quran-licenses': L, recitation: Rec } = await loadLib(
  ['qf-policy', 'qf-catalog', 'qf-audio', 'release-content', 'quran-licenses', 'recitation'],
  'qf',
);

const blocked = ['https://everyayah.com', 'https://cdn.islamic.network', 'https://cdn.mp3quran.net', 'https://mp3quran.net', 'https://api.alquran.cloud', 'https://api.quran.com', 'https://quranenc.com', 'https://quranicaudio.com', 'http://quranicaudio.com'];
const stubbed = new Set(P.STORE_STUBBED_MODULES);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'stubs') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

const leaks = [];
for (const file of walk(join(root, 'src'))) {
  const rel = file.slice(root.length + 1);
  const base = rel.split('/').pop().replace(/\.tsx?$/, '');
  if (stubbed.has(base)) continue;
  const text = readFileSync(file, 'utf8');
  for (const host of blocked) if (text.includes(host)) leaks.push(`${rel} → ${host}`);
}
assert.deepEqual(leaks, [], 'hôte bloqué hors module remplacé dans le build store');

const relay = readFileSync(join(root, 'supabase/functions/qf-relay/index.ts'), 'utf8');
const policy = readFileSync(join(root, 'src/lib/qf-policy.ts'), 'utf8');
const rules = (s) => [...s.slice(s.indexOf('// QF_RULES_START'), s.indexOf('// QF_RULES_END')).matchAll(/'([^']+)'/g)].map((m) => m[1]);
assert.deepEqual(rules(relay), rules(policy));
assert.equal(rules(policy).length, P.RELAY_RULES.length);
assert.equal(relay.includes('QF_CLIENT_SECRET'), true);
assert.equal(/client_secret\s*[:=]\s*['"][^'"]+['"]/.test(relay), false);
assert.equal(relay.includes('x-auth-token'), true);
assert.equal(relay.includes('429'), true);
assert.equal(relay.includes("'https://mohamadalhabib92.github.io'"), true);
assert.equal(relay.includes("'https://app.zikru.app'"), true);
assert.equal(relay.includes("'http://localhost:8081'"), true);
assert.equal(relay.includes("'http://localhost:19006'"), true);
assert.match(relay, /ALLOW_ORIGINS\.includes\(origin\)/);
for (const file of walk(join(root, 'src'))) {
  const text = readFileSync(file, 'utf8');
  assert.equal(/QF_CLIENT_SECRET/.test(text), false, file);
}

const metro = readFileSync(join(root, 'metro.config.js'), 'utf8');
for (const name of stubbed) assert.match(metro, new RegExp(name));
assert.match(metro, /EXPO_PUBLIC_STORE_RELEASE/);

assert.equal(P.relayPathAllowed('/content/api/v4/chapters'), true);
assert.equal(P.relayPathAllowed('/content/api/v4/verses/by_chapter/18'), true);
assert.equal(P.relayPathAllowed('/content/api/v4/recitations/7/by_chapter/1'), true);
assert.equal(P.relayPathAllowed('/content/api/v4/resources/translations'), true);
assert.equal(P.relayPathAllowed('/content/api/v4/tafsirs/91/by_ayah/2:255'), true);
assert.equal(P.relayPathAllowed('/content/api/v4/search'), false);
assert.equal(P.relayPathAllowed('/oauth2/token'), false);
assert.equal(P.relayQueryAllowed({ translations: '20,19', per_page: '50' }), true);
assert.equal(P.relayQueryAllowed({ per_page: '500' }), false);
assert.equal(P.relayQueryAllowed({ client_secret: 'x' }), false);

assert.equal(P.contentStale(null, 1_000, true), 'refresh');
assert.equal(P.contentStale(null, 1_000, false), 'keep');
const week = 7 * 24 * 60 * 60 * 1000;
assert.equal(P.contentStale(1_000, 1_000 + week - 1, true), 'fresh');
assert.equal(P.contentStale(1_000, 1_000 + week, true), 'refresh');
assert.equal(P.contentStale(1_000, 1_000 + week + 5, false), 'keep');

const audio = P.resolveQfAudioUrl('Alafasy/mp3/001001.mp3');
assert.equal(audio, 'https://verses.quran.foundation/Alafasy/mp3/001001.mp3');
assert.equal(P.resolveQfAudioUrl('https://everyayah.com/data/x.mp3'), null);
assert.equal(P.resolveQfAudioUrl('https://cdn.mp3quran.net/audio/x.mp3'), null);
assert.equal(P.playbackUrlAllowed('file:///cache/quran-audio/alafasy/001001.mp3', true), true);
assert.equal(P.playbackUrlAllowed('https://cdn.islamic.network/quran/audio/1.mp3', true), false);

const warsh = C.migrateReciterChoice('warsh-dosary', true);
assert.deepEqual(warsh, { id: 'alafasy', notice: true });
assert.deepEqual(C.migrateReciterChoice('warsh-jazaery', false), { id: 'warsh-jazaery', notice: false });
assert.deepEqual(C.migrateReciterChoice('alafasy', true), { id: 'alafasy', notice: false });
assert.equal(C.migrateEditionId('fr.hamidullah'), 'qf:779');
assert.equal(C.migrateEditionId('en.pickthall'), 'qf:19');
assert.equal(C.migrateEditionId('qe:urdu_junagarhi'), 'qf:54');
assert.equal(C.migrateEditionId('qf:20'), 'qf:20');

const reader = readFileSync(join(root, 'src/lib/reader-prefs.ts'), 'utf8');
const hifz = readFileSync(join(root, 'src/lib/quran-store.ts'), 'utf8');
assert.match(reader, /migrateReciterChoice/);
assert.match(reader, /migrateEditionId/);
assert.match(reader, /warshNotice/);
assert.match(hifz, /migrateReciterChoice\(v\.reciter\)/);
assert.match(hifz, /'hifz-prefs'/);
assert.match(reader, /'qr-prefs'/);

assert.equal(L.editionFor('fr', true).id, 'qf:779');
assert.equal(L.editionFor('en', true).id, 'qf:20');
assert.equal(L.editionFor('ur', true).id, 'qf:54');
assert.equal(L.editionFor('tr', true).id, 'qf:77');
assert.equal(L.editionFor('ff', true).id, 'qf:none');
assert.equal(L.editionFor('ff', false).id, 'qe:fulani_rwwad');
assert.equal(L.editionFor('wo', true).id, 'qf:none');
assert.equal(L.editionFor('wo', false).id, 'qf:none');
assert.equal(G.editionFetchAllowed('qf:none', true), false);
for (const lang of ['ms', 'kk', 'sd', 'ru', 'it', 'ko']) {
  const row = C.QF_LANGUAGE_DEFAULTS.find((x) => x.lang === lang);
  assert.equal(row.pending, true, lang);
  assert.equal(G.editionFetchAllowed(`qf:${row.id}`, true), false, lang);
  assert.equal(G.editionFetchAllowed(`qf:${row.id}`, false), true, lang);
  assert.equal(L.editionFor(lang, true).id, 'qf:none', lang);
  assert.equal(L.editionFor(lang, false).id, `qf:${row.id}`, lang);
}
assert.equal(C.seededFor('ckb').id, null);
assert.equal(C.QF_RECITERS.find((r) => r.id === 'alafasy').qfId, 7);
assert.equal(C.QF_RECITERS.find((r) => r.id === 'minshawi-mujawwad').qfId, 8);
assert.equal(C.QF_RECITERS.find((r) => r.id === 'abdulbasit-mujawwad').qfId, 1);
assert.equal(Rec.listedReciters(true).some((r) => r.riwaya === 'Warsh'), false);
assert.equal(Rec.listedReciters(false).some((r) => r.id === 'warsh-dosary'), true);
assert.equal(Rec.ayahUrl(Rec.reciterById('alafasy'), 2, 5, true), '');
const urls = ['', '', '', '', 'https://verses.quran.foundation/Alafasy/mp3/002005.mp3'];
A.rememberChapterAudio('alafasy', 2, urls, 10);
assert.equal(Rec.ayahUrl(Rec.reciterById('alafasy'), 2, 5, true), 'https://verses.quran.foundation/Alafasy/mp3/002005.mp3');
assert.equal(Rec.ayahFallbackUrl(Rec.reciterById('alafasy'), 2, 5, true), null);
const duas = readFileSync(join(root, 'src/lib/quran-duas.ts'), 'utf8');
assert.equal(duas.includes('Hamidullah'), false);
assert.equal(duas.includes('comblés de faveurs'), false);
assert.equal(duas.includes('Ihdinas'), false);

console.log('qf : relais, migration, 7 jours, aucun hôte bloqué dans le graphe store.');
