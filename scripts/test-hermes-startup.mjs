#!/usr/bin/env node
/**
 * Hermes de React Native 0.88 (hermes-compiler 260318099) : le message
 * « undefined is not a function » est celui d’un appel dont la cible est undefined.
 * Ce contrôle compile une sonde avec hermesc, et si HERMES_BIN (ou le binaire
 * construit pour cette enquête) est là, il l’exécute.
 *
 * Constat sur ce moteur : Array.prototype.toSorted est absent. Le bundle iOS
 * de Zikru ne l’appelle pas. structuredClone est absent aussi, et les appels
 * du bundle sont derrière un typeof.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const hermesc = join(root, 'node_modules/hermes-compiler/hermesc/linux64-bin/hermesc');
if (!existsSync(hermesc)) {
  console.error('hermesc introuvable');
  process.exit(1);
}

const dir = mkdtempSync(join(tmpdir(), 'zikru-hermes-'));
const probe = join(dir, 'probe.js');
writeFileSync(
  probe,
  `function fail(label, fn) {
  try { fn(); print(label + ' ok'); }
  catch (e) { print(label + ' ' + e.name + ': ' + e.message); }
}
print('toSorted=' + typeof [].toSorted);
print('findLast=' + typeof [].findLast);
print('toSpliced=' + typeof [].toSpliced);
print('structuredClone=' + typeof structuredClone);
print('fromAsync=' + typeof Array.fromAsync);
fail('missing', function () { var f; f(); });
`,
);

const compiled = spawnSync(hermesc, ['-emit-binary', '-out', join(dir, 'probe.hbc'), probe], { encoding: 'utf8' });
if (compiled.status !== 0) {
  console.error(compiled.stderr || compiled.stdout);
  process.exit(1);
}

const hermesBin = process.env.HERMES_BIN || '/tmp/hermes-build/bin/hermes';
if (existsSync(hermesBin)) {
  const ran = spawnSync(hermesBin, [probe], { encoding: 'utf8' });
  const out = `${ran.stdout || ''}${ran.stderr || ''}`;
  if (ran.status !== 0 || !out.includes('missing TypeError: undefined is not a function')) {
    console.error(out);
    process.exit(1);
  }
  if (!out.includes('findLast=function') || !out.includes('toSpliced=function')) {
    console.error(out);
    process.exit(1);
  }
  console.log(out.trim());
} else {
  console.log('hermesc a compilé la sonde. HERMES_BIN absent : exécution Hermes non lancée.');
}

const bundleHint = readFileSync(join(root, 'src/lib/launch-guard.ts'), 'utf8');
if (!bundleHint.includes('formatLaunchAlert')) {
  console.error('formatLaunchAlert manquant');
  process.exit(1);
}

const { readdirSync, statSync } = await import('node:fs');
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(ts|tsx|js)$/.test(name)) out.push(path);
  }
  return out;
}
const hits = [];
const nodeOnly = [];
for (const file of walk(join(root, 'src'))) {
  const src = readFileSync(file, 'utf8');
  if (src.includes('.toSorted(')) hits.push(file);
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  if (/\bBuffer\s*[.(]|\bprocess\.binding\b|\b__dirname\b|\b__filename\b|\bsetImmediate\b|require\(\s*['"](?:fs|path|crypto|os)['"]\s*\)/.test(code)) {
    nodeOnly.push(file);
  }
}
if (hits.length) {
  console.error('toSorted appelé alors que Hermes RN 0.88 ne l’a pas :\n' + hits.join('\n'));
  process.exit(1);
}
if (nodeOnly.length) {
  console.error('API Node absente de Hermes dans :\n' + nodeOnly.join('\n'));
  process.exit(1);
}

if (existsSync(hermesBin)) {
  const nodeProbe = join(dir, 'node-only.js');
  writeFileSync(
    nodeProbe,
    `print('Buffer=' + typeof Buffer);
print('setImmediate=' + typeof setImmediate);
print('dirname=' + typeof __dirname);
`,
  );
  const ran = spawnSync(hermesBin, [nodeProbe], { encoding: 'utf8' });
  const out = `${ran.stdout || ''}${ran.stderr || ''}`;
  if (ran.status !== 0 || !out.includes('Buffer=undefined') || !out.includes('dirname=undefined')) {
    console.error(out);
    process.exit(1);
  }
  console.log(out.trim());
}
