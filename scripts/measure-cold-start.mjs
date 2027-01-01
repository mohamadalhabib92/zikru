#!/usr/bin/env node
/**
 * Budget de démarrage (L6) — graphe statique parsé au lancement, sans téléphone.
 *
 * Mesure le code évalué avant la première peinture :
 *   src/app/_layout.tsx, src/app/(tabs)/_layout.tsx, src/app/(tabs)/index.tsx, src/app/onboarding.tsx
 * et leurs imports statiques. Les import() dynamiques (accueil différé, effets, catalogues)
 * ne comptent pas : ils partent après la première peinture.
 *
 * Avant L6 (branche sprint, même marcheur) : 160 fichiers, 1 691 435 octets.
 * Le plafond est le graphe d’après + une marge. Un retour des catalogues lourds échoue aussi.
 *
 * Mesure réelle sur iPhone (Xcode ou TestFlight), à faire par Mohamed :
 *   1. Build de développement ou TestFlight, téléphone éteint puis rallumé (cold start).
 *   2. Xcode → Window → Devices and Simulators → Open Console, filtre « zikru-startup ».
 *      Le premier écran pose la marque interactive. Le journal est local (aucun serveur) :
 *      [zikru-startup] {"bootToRootMs":…,"bootToInteractiveMs":…,"budgetMs":1500}
 *      La même valeur est dans globalThis.__ZIKRU_STARTUP__ si un débogueur est attaché.
 *   3. Product → Profile → App Launch (Instruments) : le temps « launch » jusqu’au premier
 *      frame utile doit viser < 1,5 s sur iPhone récent, build release, pas le simulateur.
 *   4. os_log / Console.app sur un build TestFlight : même filtre « zikru-startup »
 *      (les marques __DEV__ sont aussi écrites tant que la console n’est pas muette).
 *
 * Usage : node scripts/measure-cold-start.mjs
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const BEFORE_FILES = 160;
const BEFORE_BYTES = 1691435;
/**
 * Plafond du graphe critique (octets de sources locales).
 * Mesure L6 : 827 268 octets. La marge laisse passer un petit correctif,
 * pas le retour des catalogues (du‘as ~75 Ko, ui-strings ~243 Ko).
 */
const MAX_CRITICAL_BYTES = 900_000;
const ENTRIES = ['src/app/_layout.tsx', 'src/app/(tabs)/_layout.tsx', 'src/app/(tabs)/index.tsx', 'src/app/onboarding.tsx'];
/** Ces modules ne doivent plus être sur le chemin statique (ils sont différés ou hors accueil). */
const FORBIDDEN = [
  'src/lib/duas.ts',
  'src/lib/quran-duas.ts',
  'src/lib/ui-strings.ts',
  'src/lib/reflections.ts',
  'src/lib/srs.ts',
  'src/lib/quran-tr/',
  'src/lib/tafsir',
  'src/lib/lexicon',
];

const exts = ['.tsx', '.ts', '.js', '.mjs'];

function resolveImport(from, spec) {
  let base;
  if (spec.startsWith('@/')) base = join(root, 'src', spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else return null;
  if (existsSync(base) && statSync(base).isFile()) return base;
  for (const e of exts) if (existsSync(base + e)) return base + e;
  for (const e of exts) {
    const idx = join(base, 'index' + e);
    if (existsSync(idx)) return idx;
  }
  return null;
}

function specsOf(src) {
  // `import type` est effacé : il n’est pas évalué au démarrage.
  const code = src.replace(/import\s+type\s+[\s\S]*?from\s+['"][^'"]+['"];?/g, '').replace(/export\s+type\s+[\s\S]*?from\s+['"][^'"]+['"];?/g, '');
  const dyn = new Set();
  for (const m of code.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)) dyn.add(m[1]);
  const out = [];
  for (const m of code.matchAll(/from\s+['"]([^'"]+)['"]/g)) if (!dyn.has(m[1])) out.push(m[1]);
  for (const m of code.matchAll(/import\s+['"]([^'"]+)['"]/g)) if (!dyn.has(m[1])) out.push(m[1]);
  return out;
}

function graph() {
  const seen = new Set();
  const external = new Set();
  const deferred = [];
  const walk = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)) deferred.push(`${file.slice(root.length + 1)} → ${m[1]}`);
    for (const spec of specsOf(src)) {
      const abs = resolveImport(file, spec);
      if (!abs) {
        if (!spec.startsWith('.') && !spec.startsWith('@/')) external.add(spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);
        continue;
      }
      walk(abs);
    }
  };
  for (const e of ENTRIES) walk(join(root, e));
  let bytes = 0;
  const files = [];
  for (const f of seen) {
    const rel = f.slice(root.length + 1);
    const size = statSync(f).size;
    bytes += size;
    files.push({ rel, size });
  }
  files.sort((a, b) => b.size - a.size);
  return { files, bytes, external: [...external].sort(), deferred };
}

const t0 = performance.now();
const g = graph();
const parseMs = Math.round(performance.now() - t0);
const forbidden = g.files.map((f) => f.rel).filter((rel) => FORBIDDEN.some((p) => rel === p || rel.startsWith(p)));
const data = readFileSync(join(root, 'src/lib/data.tsx'), 'utf8');
// Le Bluetooth ne doit pas démarrer sur le chemin de lancement : ni tout de suite,
// ni après la première peinture. Il attend l’écran compteur.
const bleDeferred = !data.includes('bleCounter.init(');

const report = {
  before: { files: BEFORE_FILES, bytes: BEFORE_BYTES },
  after: { files: g.files.length, bytes: g.bytes, top: g.files.slice(0, 8).map((f) => `${f.rel} ${f.size}`) },
  savedBytes: BEFORE_BYTES - g.bytes,
  parseProxyMs: parseMs,
  budgetBytes: MAX_CRITICAL_BYTES,
  withinBudget: g.bytes <= MAX_CRITICAL_BYTES && forbidden.length === 0 && bleDeferred,
  forbidden,
  bleInitDeferred: bleDeferred,
  deferredImports: g.deferred,
  external: g.external,
};

console.log(JSON.stringify(report, null, 2));
console.log('\nMesure iPhone : filtre Console « zikru-startup », ou Instruments → App Launch. Cible < 1,5 s (release, appareil).');

if (!report.withinBudget) {
  console.error('Budget de démarrage dépassé.');
  process.exit(1);
}
