// Phase 2 lot 1 : accueil en 4 blocs, tijani masqué, tasbih (reprise, annulation, 33/33/34, paliers).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLib } from './load-lib.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const { 'home-layout': H, 'tijani-visibility': T, 'tasbih-feel': F, 'tasbih-log': L, 'tasbih-store': S } = await loadLib(
  ['home-layout', 'tijani-visibility', 'tasbih-feel', 'tasbih-log', 'tasbih-store', 'tasbih-core', 'durable', 'preserve', 'watch-sync'],
  'phase2',
);

assert.deepEqual(H.visibleHomeBlocks(H.DEFAULT_HOME_LAYOUT), ['prayer', 'dhikr', 'adhkar', 'circle']);
const moved = H.moveHomeBlock(H.DEFAULT_HOME_LAYOUT, 'circle', -1);
assert.deepEqual(moved.order, ['prayer', 'dhikr', 'circle', 'adhkar']);
const hidden = H.toggleHomeBlock(moved, 'adhkar');
assert.deepEqual(H.visibleHomeBlocks(hidden), ['prayer', 'dhikr', 'circle']);
assert.deepEqual(H.normalizeHomeLayout({ order: ['circle', 'nope'], hidden: ['dhikr'] }).order, ['circle', 'prayer', 'dhikr', 'adhkar']);
assert.equal(H.visibleHomeBlocks(H.normalizeHomeLayout(null)).length, 4);

assert.equal(T.resolveTijaniVisible(undefined, {}), false, 'défaut : tijani masqué');
assert.equal(T.resolveTijaniVisible(false, { '2026-12-29-wird-f': [0] }), false, 'choix explicite de masquer');
assert.equal(T.resolveTijaniVisible(undefined, { '2026-12-29-wird-f': [0, 1] }), true, 'usage existant conservé');
assert.equal(T.resolveTijaniVisible(true, {}), true);

assert.equal(F.tasbihHapticLevel(1, 'normal', false), 'tap');
assert.equal(F.tasbihHapticLevel(33, 'normal', false), 'mark');
assert.equal(F.tasbihHapticLevel(66, 'light', false), 'mark');
assert.equal(F.tasbihHapticLevel(99, 'normal', false), 'mark');
assert.equal(F.tasbihHapticLevel(100, 'normal', false), 'mark');
assert.equal(F.tasbihHapticLevel(33, 'normal', true), 'none');
assert.equal(F.volumeCountSupported(), false);
assert.deepEqual(F.AFTER_PRAYER_CHAIN.map((s) => s.target), [33, 33, 34]);
assert.equal(F.nextChainStep('subhanallah', 33, 33)?.dhikrId, 'alhamdulillah');
assert.equal(F.nextChainStep('alhamdulillah', 33, 33)?.target, 34);
assert.equal(F.nextChainStep('allahuakbar', 34, 34), null);
assert.equal(F.nextChainStep('subhanallah', 10, 33), null);

let doc = L.newDoc('dev');
doc = L.recordClicks(doc, 1, 'manuel', 1).doc;
doc = L.recordClicks(doc, 1, 'manuel', 2).doc;
assert.equal(doc.t.count, 2);
doc = L.undoLastClick(doc);
assert.equal(doc.t.count, 1);
assert.equal(doc.t.total, 1);

const mem = new Map();
const durable = {
  async read(key, fallback) {
    return { value: mem.has(key) ? JSON.parse(mem.get(key)) : fallback, status: mem.has(key) ? 'ok' : 'missing' };
  },
  write(key, value) {
    mem.set(key, JSON.stringify(value));
    return Promise.resolve(true);
  },
  async flush() {
    return true;
  },
};
const store = S.createTasbihStore({ durable, key: 'tasbih', makeDev: () => 'dev-test' });
await store.load();
store.addClicks(4, 'manuel');
await store.flush();
const again = S.createTasbihStore({ durable, key: 'tasbih', makeDev: () => 'dev-test' });
await again.load();
assert.equal(again.get().count, 4, 'reprise du compteur après fermeture simulée');

const home = read('src/components/home/HomeDeferred.tsx');
assert.match(home, /Reprendre mon dhikr/);
assert.match(home, /Adhkar du moment/);
assert.match(home, /Inviter un proche/);
assert.doesNotMatch(home, /PRACTICES/);
assert.doesNotMatch(read('src/app/(tabs)/index.tsx'), /RamadanBanner/);
assert.match(read('src/app/(tabs)/more.tsx'), /resolveTijaniVisible/);
assert.match(read('src/app/(tabs)/read.tsx'), /resolveTijaniVisible/);
assert.match(read('src/app/(tabs)/tasbih.tsx'), /useKeepAwake/);
assert.match(read('src/app/(tabs)/tasbih.tsx'), /undoLast/);
assert.match(read('src/app/(tabs)/tasbih.tsx'), /Alert\.alert/);
assert.match(read('src/app/(tabs)/tasbih.tsx'), /Clavier \/ télécommande actif/);
assert.match(read('src/app/(tabs)/tasbih.tsx'), /isTasbihCountKey/);
assert.doesNotMatch(read('src/app/(tabs)/tasbih.tsx'), /Clavier externe : Espace ou Entrée compte ici/);
assert.doesNotMatch(read('src/app/(tabs)/index.tsx') + home + read('src/app/(tabs)/tasbih.tsx'), /bague/i);

console.log('phase2 lot1 OK');
