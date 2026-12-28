// Lot 7 (P0-6 / P0-7) : métadonnées de chaque contenu religieux, filtre store, arabe inchangé.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLib } from './load-lib.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const META_FIELDS = ['source', 'status', 'reviewer', 'license'];
const STATUSES = new Set(['validé', 'en relecture']);
const LICENSES = new Set(['confirmée', 'non confirmée', 'accord écrit requis']);

const { 'content-meta': M, 'release-content': G, 'quran-licenses': L } = await loadLib(
  ['content-meta', 'release-content', 'quran-licenses'],
  'licensing',
);

const items = M.allContentMeta();
assert.ok(items.length > 50, 'le registre doit couvrir les catalogues religieux');

const ids = new Set();
for (const it of items) {
  assert.ok(it.id, 'identifiant manquant');
  assert.equal(ids.has(it.id), false, `identifiant en double : ${it.id}`);
  ids.add(it.id);
  for (const f of META_FIELDS) assert.equal(typeof it[f], 'string', `${it.id} : champ ${f} manquant`);
  assert.ok(it.source.trim(), `${it.id} : source vide`);
  assert.ok(STATUSES.has(it.status), `${it.id} : status invalide « ${it.status} »`);
  assert.ok(LICENSES.has(it.license), `${it.id} : license invalide « ${it.license} »`);
  if (it.reviewer) assert.equal(it.reviewer, it.reviewer.trim());
}

const catalogs = [
  'duas',
  'hadiths',
  'salawat',
  'names',
  'quran-duas',
  'tijani',
  'fiqh',
  'akhdari',
  'aqida',
  'quran',
  'translation',
  'tafsir',
  'reciter',
  'ramadan',
  'tasbih',
];
for (const c of catalogs) {
  assert.ok(
    items.some((it) => it.id.startsWith(c + ':') || it.catalog === c),
    `catalogue absent du registre : ${c}`,
  );
}

// Hors store : tout reste visible.
assert.equal(G.storeRelease(undefined), false);
for (const it of items) assert.equal(M.contentVisible(it, false), true, `${it.id} masqué hors store`);

// Store : uniquement validé ET licence confirmée.
const storeShown = items.filter((it) => M.contentVisible(it, true));
assert.ok(storeShown.length >= 2, 'le store doit encore montrer le texte arabe et Pickthall');
for (const it of storeShown) {
  assert.equal(it.status, 'validé', `${it.id} visible en store sans être validé`);
  assert.equal(it.license, 'confirmée', `${it.id} visible en store sans licence confirmée`);
}
for (const it of items) {
  if (it.status === 'en relecture' || it.license !== 'confirmée') {
    assert.equal(M.contentVisible(it, true), false, `${it.id} ne doit pas passer en store`);
  }
}

// Traductions store : arabe + Pickthall uniquement.
assert.equal(G.editionFetchAllowed('en.pickthall', true), true);
assert.equal(G.editionFetchAllowed('fr.hamidullah', true), false);
assert.equal(G.editionFetchAllowed('de.bubenheim', true), false);
assert.equal(G.editionFetchAllowed('qe:german_bubenheim', true), false);
assert.equal(G.editionFetchAllowed('ar.muyassar', true), false);
assert.equal(G.editionFetchAllowed('en.transliteration', true), false);
assert.equal(G.editionFetchAllowed('fr.hamidullah', false), true);
assert.equal(L.editionFor('fr', true).id, 'en.pickthall');
assert.equal(L.editionFor('de', true).id, 'en.pickthall');
assert.equal(L.editionFor('en', true).id, 'en.pickthall');
assert.equal(L.editionFor('fr', false).id, 'fr.hamidullah');
assert.deepEqual(M.storeTranslationIds(), ['en.pickthall']);
assert.equal(G.tafsirAllowed('jalalayn', true), false);
assert.equal(G.tafsirAllowed('saadi', true), false);
assert.equal(G.tafsirAllowed('jalalayn', false), true);

// Récitateurs : licence non confirmée → masqués en store, catalogue intact.
const reciters = items.filter((it) => it.catalog === 'reciter');
assert.ok(reciters.length >= 7);
for (const r of reciters) assert.equal(M.contentVisible(r, true), false, r.id);
assert.match(read('src/lib/recitation.ts'), /RECITERS/);

// CSV d’export.
const csvPath = join(root, 'CONTENUS_A_VALIDER.csv');
const csvDocs = join(root, 'docs/CONTENUS_A_VALIDER.csv');
assert.equal(existsSync(csvPath), true, 'CONTENUS_A_VALIDER.csv manquant à la racine');
assert.equal(existsSync(csvDocs), true, 'docs/CONTENUS_A_VALIDER.csv manquant');
const csv = read('CONTENUS_A_VALIDER.csv');
const table = M.parseCsv(csv);
assert.deepEqual(table[0], ['identifiant', 'texte_arabe', 'question', 'sources', 'decision']);
assert.equal(read('CONTENUS_A_VALIDER.csv'), read('docs/CONTENUS_A_VALIDER.csv'));
const rows = table.slice(1);
assert.ok(rows.length > 20, 'CSV trop court');
for (const cols of rows) {
  assert.equal(cols.length, 5, cols[0]);
  assert.equal(cols[4], '', 'decision doit rester vide');
}

// Aucun texte arabe altéré par rapport à release/next.
const arabicFiles = [
  'src/lib/duas.ts',
  'src/lib/knowledge.ts',
  'src/lib/names.ts',
  'src/lib/salawat.ts',
  'src/lib/quran-duas.ts',
  'src/lib/tijani.ts',
  'src/lib/fatiha.ts',
  'src/lib/fiqh-rulings.ts',
  'src/lib/aqida-murshid.ts',
  'src/lib/tasbih-preset-ar.ts',
  'assets/fiqh/akhdari.json',
  'src/lib/quran-text.ts',
  'src/lib/quran-uthmani.ts',
];
function showBase(rel) {
  const refs = ['origin/release/next', 'release/next'];
  if (process.env.GITHUB_BASE_REF) refs.push(`origin/${process.env.GITHUB_BASE_REF}`);
  const tryShow = (ref) => {
    try {
      return execFileSync('git', ['show', `${ref}:${rel}`], { cwd: root, encoding: 'utf8', maxBuffer: 20_000_000 });
    } catch {
      return null;
    }
  };
  for (const ref of refs) {
    const hit = tryShow(ref);
    if (hit != null) return hit;
  }
  // Checkout CI superficiel : la branche de base n’est pas toujours présente.
  execFileSync('git', ['fetch', '--no-tags', 'origin', 'release/next'], { cwd: root, stdio: 'pipe' });
  const fetched = tryShow('origin/release/next') ?? tryShow('FETCH_HEAD');
  if (fetched == null) throw new Error(`release/next introuvable pour comparer ${rel}`);
  return fetched;
}
for (const f of arabicFiles) {
  assert.equal(read(f), showBase(f), `${f} a divergé de release/next`);
}

console.log(`content-licensing : ${items.length} contenus, ${storeShown.length} visibles en store, CSV ${rows.length} lignes.`);

