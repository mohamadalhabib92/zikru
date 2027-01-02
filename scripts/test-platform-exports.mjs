#!/usr/bin/env node
/**
 * Metro, sur iOS, résout `./mod` vers `mod.ios`, puis `mod.native`, puis `mod`.
 * Un import nommé doit exister dans le fichier réellement chargé.
 * Node ignore ces suffixes : `reminder-renewal.ts` exportait `installReminderRenewal`,
 * mais le bundle iOS chargeait `reminder-renewal.native.ts`, et l’appel plantait.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const src = join(root, 'src');
const exts = ['.tsx', '.ts', '.jsx', '.js'];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (exts.some((ext) => path.endsWith(ext))) out.push(path);
  }
  return out;
}

function resolveBase(base, platform) {
  const order = platform === 'ios' ? ['.ios', '.native', ''] : platform === 'android' ? ['.android', '.native', ''] : platform === 'web' ? ['.web', ''] : [''];
  const stem = exts.some((ext) => base.endsWith(ext)) ? base.slice(0, base.lastIndexOf('.')) : base;
  for (const plat of order) {
    for (const ext of exts) {
      const file = stem + plat + ext;
      if (existsSync(file) && statSync(file).isFile()) return file;
    }
    for (const ext of exts) {
      const file = join(stem, 'index' + plat + ext);
      if (existsSync(file) && statSync(file).isFile()) return file;
    }
  }
  return null;
}

function resolveImport(from, spec, platform) {
  let base;
  if (spec.startsWith('@/')) base = join(src, spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else return null;
  return resolveBase(base, platform);
}

const exportCache = new Map();

function exportedNames(file, platform, seen = new Set()) {
  const cacheKey = platform + ':' + file;
  if (exportCache.has(cacheKey)) return exportCache.get(cacheKey);
  if (seen.has(file)) return exportCache.get(cacheKey) ?? new Set();
  seen.add(file);
  exportCache.set(cacheKey, new Set());
  const text = readFileSync(file, 'utf8');
  const names = new Set();
  for (const match of text.matchAll(/^export\s+(?:async\s+)?(?:function|const|let|var|class|enum)\s+([A-Za-z0-9_$]+)/gm)) names.add(match[1]);
  for (const match of text.matchAll(/^export\s+(?:type|interface)\s+([A-Za-z0-9_$]+)/gm)) names.add(match[1]);
  // `export { a } from './b'` ne compte que si `./b` exporte vraiment `a`, y compris `default as`.
  for (const match of text.matchAll(/^export\s+(?:type\s+)?\{([^}]+)\}(?:\s+from\s+['"]([^'"]+)['"])?/gm)) {
    const from = match[2];
    const source = from ? resolveImport(file, from, platform) : null;
    const sourceNames = source ? exportedNames(source, platform, seen) : null;
    for (const part of match[1].split(',')) {
      const bit = part.trim().replace(/^type\s+/, '');
      if (!bit) continue;
      const local = bit.includes(' as ') ? bit.split(/\s+as\s+/)[0].trim() : bit;
      const exported = bit.includes(' as ') ? bit.split(/\s+as\s+/).pop().trim() : bit;
      if (sourceNames && !sourceNames.has(local)) continue;
      names.add(exported);
    }
  }
  if (/^export\s+default\b/m.test(text)) names.add('default');
  for (const match of text.matchAll(/^export\s+\*\s+(?:as\s+([A-Za-z0-9_$]+)\s+)?from\s+['"]([^'"]+)['"]/gm)) {
    if (match[1]) {
      names.add(match[1]);
      continue;
    }
    const next = resolveImport(file, match[2], platform);
    if (next) for (const name of exportedNames(next, platform, seen)) {
      if (name !== 'default') names.add(name);
    }
  }
  exportCache.set(cacheKey, names);
  return names;
}

function importedNames(text) {
  const found = [];
  // Un import sans `from` (`import './x'`) ne doit pas avaler l’import suivant.
  const re = /^import\s+(type\s+)?((?:(?!\bimport\b)[\s\S])*?)\s+from\s+['"]([^'"]+)['"]/gm;
  for (const match of text.matchAll(re)) {
    if (match[1]) continue;
    const clause = match[2].trim();
    const spec = match[3];
    if (clause.startsWith('* as ')) continue;
    const names = [];
    const brace = clause.match(/\{([^}]*)\}/);
    if (brace) {
      for (const part of brace[1].split(',')) {
        const bit = part.trim();
        if (!bit || bit.startsWith('type ')) continue;
        names.push(bit.split(/\s+as\s+/)[0].trim());
      }
    }
    const head = clause.replace(/\{[^}]*\}/, '').replace(/,/g, '').trim();
    if (head) names.push('default');
    found.push({ spec, names });
  }
  for (const match of text.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    found.push({ spec: match[1], names: [], requireOnly: true });
  }
  return found;
}

const files = [...walk(src), ...walk(join(root, 'widgets'))];
const failures = [];
for (const platform of ['ios', 'android', 'web']) {
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const imp of importedNames(text)) {
      const resolved = resolveImport(file, imp.spec, platform);
      if (!resolved) continue;
      if (imp.requireOnly) continue;
      const names = exportedNames(resolved, platform);
      for (const name of imp.names) {
        if (!names.has(name)) {
          failures.push(`${platform}: ${relative(root, file)} importe ${name} depuis ${imp.spec}, résolu en ${relative(root, resolved)}`);
        }
      }
    }
  }
}

assert.equal(failures.length, 0, failures.join('\n'));

// Le cas qui a planté le lancement : l’installateur ne doit plus passer par un module à variante native.
const layout = readFileSync(join(src, 'app/_layout.tsx'), 'utf8');
assert.match(layout, /from '@\/lib\/reminder-renewal-install'/);
assert.equal(existsSync(join(src, 'lib/reminder-renewal-install.native.ts')), false);
assert.equal(existsSync(join(src, 'lib/reminder-renewal-install.ios.ts')), false);
assert.equal(existsSync(join(src, 'lib/reminder-renewal-install.android.ts')), false);
for (const platform of ['ios', 'android']) {
  const resolved = resolveImport(join(src, 'app/_layout.tsx'), '@/lib/reminder-renewal-install', platform);
  assert.equal(relative(root, resolved), 'src/lib/reminder-renewal-install.ts', platform);
  assert.ok(exportedNames(resolved, platform).has('installReminderRenewal'), platform);
  // Même résolution `.native` que sur iOS : l’ancien chemin ne doit plus être celui du démarrage.
  const legacy = resolveImport(join(src, 'app/_layout.tsx'), '@/lib/reminder-renewal', platform);
  assert.equal(relative(root, legacy), 'src/lib/reminder-renewal.native.ts', platform);
  assert.equal(exportedNames(legacy, platform).has('installReminderRenewal'), false, platform);
}
console.log('platform exports OK');
