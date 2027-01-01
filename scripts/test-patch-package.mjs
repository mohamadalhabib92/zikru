// Le postinstall de npm ci doit pouvoir lire et appliquer chaque patch.
// Un en-tête de hunk faux fait échouer patch-package avant les tests.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const patches = readdirSync(new URL('../patches', import.meta.url)).filter((name) => name.endsWith('.patch'));
assert.ok(patches.length > 0, 'aucun patch');

for (const name of patches) {
  const text = readFileSync(new URL('../patches/' + name, import.meta.url), 'utf8');
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const header = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(lines[i]);
    if (!header) continue;
    const oldCount = header[2] == null ? 1 : Number(header[2]);
    const newCount = header[4] == null ? 1 : Number(header[4]);
    let oldSeen = 0;
    let newSeen = 0;
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j];
      if (line.startsWith('@@ ') || line.startsWith('diff --git ')) break;
      if (line.startsWith('\\')) continue;
      if (line.startsWith('-')) oldSeen++;
      else if (line.startsWith('+')) newSeen++;
      else if (line.startsWith(' ') || line === '') {
        // Une ligne de contexte vide en fin de fichier n’est pas du contexte.
        if (line === '' && j === lines.length - 1) break;
        oldSeen++;
        newSeen++;
      } else break;
    }
    assert.equal(oldSeen, oldCount, `${name} ligne ${i + 1}: ancien compte ${oldSeen} ≠ ${oldCount}`);
    assert.equal(newSeen, newCount, `${name} ligne ${i + 1}: nouveau compte ${newSeen} ≠ ${newCount}`);
  }
}

const applied = spawnSync(process.execPath, [fileURLToPath(new URL('./apply-patches.mjs', import.meta.url))], {
  cwd: new URL('..', import.meta.url),
  encoding: 'utf8',
});
assert.equal(applied.status, 0, applied.stdout + applied.stderr);

console.log('test-patch-package OK');
