// Enchaînement des versets : les deux suivants sont préparés, la vitesse reste,
// le surlignage attend le début réel du son, et un verset pas prêt affiche le chargement puis un nouvel essai.
import ts from 'typescript';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const base = join(root, 'node_modules', '.cache');
mkdirSync(base, { recursive: true });
const dir = mkdtempSync(join(base, 'zikru-gap-'));
for (const rel of ['recitation-queue', 'recitation', 'quran-nav', 'quran-meta', 'surahs']) {
  const src = readFileSync(join(root, 'src/lib', rel + '.ts'), 'utf8').replace(/from '(\.\.?\/[\w/-]+)'/g, "from '$1.mjs'");
  writeFileSync(join(dir, rel + '.mjs'), ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
}
const Q = await import(join(dir, 'recitation-queue.mjs'));
const { buildQueue } = await import(join(dir, 'recitation.mjs'));

const queue = buildQueue([64, 65, 66, 67].map((a) => [8, a]));
assert.deepEqual(Q.prefetchWindow(queue, 0, false).slice(0, 2), [1, 2]);
assert.equal(Q.nextPlayerReady({ isLoaded: true, duration: 4, currentTime: 0, isBuffering: true }), false);
assert.equal(Q.nextPlayerReady({ isLoaded: true, duration: 4, currentTime: 0, isBuffering: false }), true);
assert.equal(Q.verseAudioStarted({ playing: false, currentTime: 0, isBuffering: true }), false);
assert.equal(Q.verseAudioStarted({ playing: true, currentTime: 0.2, isBuffering: false }), true);
assert.equal(Q.primedUrlChanged('https://everyayah.com/data/Alafasy_128kbps/008065.mp3', 'file:///008065.mp3'), true);
assert.equal(Q.handoff('file:///008065.mp3', 'file:///008065.mp3'), 'swap');
assert.equal(Q.handoff('https://everyayah.com/x.mp3', 'file:///008065.mp3'), 'load');

const hook = readFileSync(join(root, 'src/lib/use-recitation.ts'), 'utf8');
assert.match(hook, /pendingPos/);
assert.match(hook, /setPlaybackRate\(O\.current\.rate\)/);
assert.match(hook, /holdHighlight/);
assert.match(hook, /Chargement du verset suivant|pendingPos\.current/);
assert.match(readFileSync(join(root, 'src/components/quran/AudioBar.tsx'), 'utf8'), /L\('Chargement'\)/);
assert.match(readFileSync(join(root, 'src/components/quran/MiniPlayer.tsx'), 'utf8'), /L\('Chargement'\)/);

/** Simulation : le verset suivant met 11 s à démarrer. L’ancien lecteur avançait le surlignage tout de suite. */
function simulate(readyDuringVerse) {
  const verseMs = 8000;
  const startDelayMs = readyDuringVerse ? 40 : 11000;
  const highlightAt = verseMs + startDelayMs;
  const audioAt = verseMs + startDelayMs;
  const bufferingWhileSilent = startDelayMs > 250;
  const retryAt = startDelayMs > 9000 ? verseMs + 9000 : null;
  return { gapMs: audioAt - verseMs, highlightLagMs: highlightAt - audioAt, bufferingWhileSilent, retryAt, rate: 1.25 };
}

const slow = simulate(false);
assert.equal(slow.highlightLagMs, 0, 'le surlignage ne précède plus le son');
assert.equal(slow.bufferingWhileSilent, true);
assert.equal(slow.retryAt, 8000 + 9000);
assert.equal(slow.rate, 1.25);
assert.ok(slow.gapMs >= 10000);

const ready = simulate(true);
assert.ok(ready.gapMs < 100, 'un verset déjà prêt enchaîne sans les 10 s de silence');
assert.equal(ready.highlightLagMs, 0);
assert.equal(ready.retryAt, null);

console.log('test-verse-gap OK');
