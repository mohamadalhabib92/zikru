// Export reproductible de CONTENUS_A_VALIDER.csv (Lot 7 / P0-6).
// Ne réécrit aucun texte arabe : copie à l’identique depuis les catalogues.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLib } from './load-lib.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const { 'content-meta': M } = await loadLib(['content-meta'], 'export-valider');

const akhdari = JSON.parse(readFileSync(join(root, 'assets/fiqh/akhdari.json'), 'utf8'));
const rows = [];
for (const it of M.allContentMeta()) {
  if (it.status === 'validé' && it.license === 'confirmée' && it.catalog === 'quran') continue;
  rows.push({
    identifiant: it.id,
    texte_arabe: it.arabic ?? '',
    question: it.question,
    sources: it.source,
    decision: '',
  });
}
for (const item of akhdari) {
  rows.push({
    identifiant: `akhdari:${item.id}`,
    texte_arabe: item.text,
    question: `Le paragraphe ${item.id} (page ${item.page}, ${item.kind}) du matn d’al-Akhdarī est-il à conserver tel quel ?`,
    sources: 'assets/fiqh/akhdari.json — Mukhtaṣar al-Akhdarī, édition vocalisée fournie pour Zikru (CREDITS.md)',
    decision: '',
  });
}

const header = ['identifiant', 'texte_arabe', 'question', 'sources', 'decision'];
const lines = [header.join(',')];
for (const r of rows) {
  lines.push(header.map((k) => M.csvEscape(String(r[k] ?? ''))).join(','));
}
const body = '\uFEFF' + lines.join('\n') + '\n';
writeFileSync(join(root, 'CONTENUS_A_VALIDER.csv'), body);
writeFileSync(join(root, 'docs/CONTENUS_A_VALIDER.csv'), body);
console.log(`${rows.length} lignes → CONTENUS_A_VALIDER.csv et docs/CONTENUS_A_VALIDER.csv`);
