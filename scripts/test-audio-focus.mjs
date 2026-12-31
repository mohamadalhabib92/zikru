// Un seul audio à la fois : lecteur Coran puis mémorisation, et l’inverse.
import ts from 'typescript';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const base = join(root, 'node_modules', '.cache');
mkdirSync(base, { recursive: true });
const dir = mkdtempSync(join(base, 'zikru-audio-'));
for (const rel of ['audio-focus', 'quran-playback', 'recitation-queue']) {
  const src = readFileSync(join(root, 'src/lib', rel + '.ts'), 'utf8').replace(/from '(\.\.?\/[\w/-]+)'/g, "from '$1.mjs'");
  writeFileSync(join(dir, rel + '.mjs'), ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
}
const A = await import(join(dir, 'audio-focus.mjs'));
const B = await import(join(dir, 'quran-playback.mjs'));

function player(id) {
  const state = { playing: false, released: 0 };
  const release = () => {
    state.playing = false;
    state.released += 1;
  };
  return {
    id,
    state,
    start() {
      if (!A.beginAudioStart(id)) return false;
      try {
        B.quranRequestPlay(id);
        A.claimAudio(id, release);
        state.playing = true;
        return true;
      } finally {
        A.endAudioStart(id);
      }
    },
    release,
  };
}

A.resetAudioFocus();
const reader = player('lecteur-coran');
const hifz = player('memorisation');
B.quranMount(reader.id);
B.quranMount(hifz.id);

assert.equal(reader.start(), true);
assert.equal(A.audioOwner(), 'lecteur-coran');
assert.equal(reader.state.playing, true);
assert.equal(hifz.state.playing, false);

assert.equal(hifz.start(), true);
assert.equal(A.audioOwner(), 'memorisation');
assert.equal(hifz.state.playing, true);
assert.equal(reader.state.playing, false, 'le lecteur Coran s’arrête quand la mémorisation démarre');
assert.equal(reader.state.released, 1);
assert.equal([reader, hifz].filter((p) => p.state.playing).length, 1);

assert.equal(reader.start(), true);
assert.equal(A.audioOwner(), 'lecteur-coran');
assert.equal(reader.state.playing, true);
assert.equal(hifz.state.playing, false, 'la mémorisation s’arrête quand le lecteur Coran reprend');
assert.equal(hifz.state.released, 1);
assert.equal([reader, hifz].filter((p) => p.state.playing).length, 1);

assert.equal(A.beginAudioStart('lecteur-coran'), true);
assert.equal(A.beginAudioStart('lecteur-coran'), false, 'un double appui ne relance pas le démarrage');
A.endAudioStart('lecteur-coran');
assert.equal(A.beginAudioStart('lecteur-coran'), true);
A.endAudioStart('lecteur-coran');

const session = B.requestQuranPlay(B.mountQuranOwner(B.createQuranSession(), 'lecteur-coran'), 'lecteur-coran').session;
const taken = B.requestQuranPlay(B.mountQuranOwner(session, 'memorisation'), 'memorisation');
assert.deepEqual(taken.preempted, ['lecteur-coran']);
assert.equal(B.audibleOwner(taken.session), 'memorisation');

console.log('test-audio-focus OK');
