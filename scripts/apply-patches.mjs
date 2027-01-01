#!/usr/bin/env node
/**
 * postinstall. Le téléphone installe react-native 0.88 et garde son patch.
 * Un build Apple TV installe react-native-tvos 0.87.1-1 : le patch 0.88 ne
 * s’applique pas, et patch-package ferait échouer npm ci sur EAS (CI=1).
 * Ici le patch TV équivalent est appliqué. S’il ne s’applique pas, l’install
 * continue : le filet natif manque, le build TV ne doit pas s’arrêter pour ça.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = process.env.ZIKRU_PATCH_ROOT || scriptRoot;
const patchesDir = join(root, 'patches');
const PATCH_STAGE = '.zikru-patches';

export function installedReactNative(appRoot = root) {
  const file = join(appRoot, 'node_modules/react-native/package.json');
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function isTvReactNative(pkg) {
  if (!pkg) return false;
  const name = String(pkg.name ?? '');
  const version = String(pkg.version ?? '');
  return name.includes('tvos') || version.startsWith('0.87');
}

function patchNames() {
  if (!existsSync(patchesDir)) return [];
  return readdirSync(patchesDir).filter((name) => name.endsWith('.patch'));
}

function runPatchPackage() {
  const bin = join(scriptRoot, 'node_modules/patch-package/index.js');
  return spawnSync(process.execPath, [bin, '--patch-dir', PATCH_STAGE], {
    cwd: root,
    encoding: 'utf8',
    env: process.env,
  });
}

function stage(names) {
  const dir = join(root, PATCH_STAGE);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const name of names) cpSync(join(patchesDir, name), join(dir, name));
  return dir;
}

export function patchesForInstall(pkg, names = patchNames()) {
  const tv = isTvReactNative(pkg);
  return names.filter((name) => {
    if (!name.startsWith('react-native+')) return true;
    if (tv) return name === 'react-native+0.87.1-1.patch';
    return name === 'react-native+0.88.0.patch';
  });
}

function main() {
  const pkg = installedReactNative(root);
  const selected = patchesForInstall(pkg);
  const dir = stage(selected);
  try {
    const result = runPatchPackage();
    const output = `${result.stdout || ''}${result.stderr || ''}`;
    if (result.status === 0) {
      if (output.trim()) process.stdout.write(output);
      return;
    }
    // Sur TV, un patch React Native qui ne s’applique pas ne doit pas faire échouer l’install.
    if (isTvReactNative(pkg)) {
      console.warn('apply-patches: le patch react-native-tvos ne s’est pas appliqué ; installation TV poursuivie.');
      if (output.trim()) console.warn(output);
      const others = selected.filter((name) => !name.startsWith('react-native+'));
      if (others.length) {
        const retryDir = stage(others);
        try {
          const retry = runPatchPackage();
          if (retry.status !== 0) {
            console.warn(`${retry.stdout || ''}${retry.stderr || ''}`);
          }
        } finally {
          rmSync(retryDir, { recursive: true, force: true });
        }
      }
      return;
    }
    process.stderr.write(output);
    process.exit(result.status ?? 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const invoked = Boolean(process.argv[1]) && fileURLToPath(import.meta.url) === join(process.cwd(), process.argv[1]) || process.argv[1] === fileURLToPath(import.meta.url);
if (invoked) main();
