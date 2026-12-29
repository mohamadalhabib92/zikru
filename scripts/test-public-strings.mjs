// Échoue si un texte d’interface public contient une note de travail.
// Les métadonnées savantes (tijani.ts, review-sheet, commentaires) restent hors scan.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

const RULES = [
  { id: 'TODO', re: /\bTODO\b/ },
  { id: 'FIXME', re: /\bFIXME\b/ },
  { id: '(todo)', re: /\(todo\)/i },
  { id: 'Phase 0', re: /phase\s*0/i },
  { id: 'non tranché', re: /non tranché/i },
  { id: 'open decision', re: /open decision/i },
  { id: 'décision ouverte', re: /décision ouverte/i },
  { id: 'à confirmer', re: /à confirmer/i },
];

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
}

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function hitsIn(text, file) {
  const found = [];
  for (const rule of RULES) {
    if (rule.re.test(text)) found.push(`${file}: ${rule.id}`);
  }
  return found;
}

const catalogFiles = [
  'src/lib/ui-strings.ts',
  'src/lib/ui-strings-call.ts',
  'src/lib/ui-strings-ramadan.ts',
  'src/lib/ui-strings-bien-etre.ts',
  'src/lib/ui-strings-chat.ts',
  'src/lib/ui-strings-premium.ts',
  'src/lib/ui-strings-web.ts',
  'src/lib/ui-strings-about.ts',
  'src/lib/i18n.ts',
  ...readdirSync(join(root, 'src/lib/ui-cat')).filter((f) => f.endsWith('.ts')).map((f) => `src/lib/ui-cat/${f}`),
];

const uiFiles = [
  ...walk(join(root, 'src/app')),
  ...walk(join(root, 'src/components')),
].filter((p) => /\.(tsx|ts)$/.test(p));

const bad = [];
for (const rel of catalogFiles) {
  bad.push(...hitsIn(readFileSync(join(root, rel), 'utf8'), rel));
}
for (const abs of uiFiles) {
  const rel = abs.slice(root.length);
  bad.push(...hitsIn(stripComments(readFileSync(abs, 'utf8')), rel));
}

assert.equal(bad.length, 0, 'notes de travail dans un texte public :\n' + bad.join('\n'));
console.log(`public-strings : ${catalogFiles.length} catalogues · ${uiFiles.length} écrans/composants · aucun jeton interdit.`);
