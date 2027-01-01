#!/usr/bin/env node
/**
 * Le postinstall doit réussir sur le téléphone (react-native 0.88) et sur
 * Apple TV (react-native-tvos 0.87.1-1). L’ancien `patch-package` seul échoue
 * dès que le patch 0.88 rencontre la version TV.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isTvReactNative, patchesForInstall } from './apply-patches.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');

assert.equal(JSON.parse(read('package.json')).scripts.postinstall, 'node scripts/apply-patches.mjs');
assert.match(read('patches/react-native+0.88.0.patch'), /zikru\.lastNativeException/);
assert.match(read('patches/react-native+0.87.1-1.patch'), /zikru\.lastNativeException/);
assert.match(read('patches/react-native+0.87.1-1.patch'), /@throw exception;/);

assert.equal(isTvReactNative({ name: 'react-native', version: '0.88.0' }), false);
assert.equal(isTvReactNative({ name: 'react-native-tvos', version: '0.87.1-1' }), true);
assert.deepEqual(
  patchesForInstall({ name: 'react-native', version: '0.88.0' }, ['react-native+0.88.0.patch', 'react-native+0.87.1-1.patch']),
  ['react-native+0.88.0.patch'],
);
assert.deepEqual(
  patchesForInstall({ name: 'react-native-tvos', version: '0.87.1-1' }, ['react-native+0.88.0.patch', 'react-native+0.87.1-1.patch']),
  ['react-native+0.87.1-1.patch'],
);

function fixture(pkg) {
  const dir = mkdtempSync(join(tmpdir(), 'zikru-tv-patch-'));
  const rn = join(dir, 'node_modules/react-native/ReactCommon/react/nativemodule/core/platform/ios/ReactCommon');
  mkdirSync(rn, { recursive: true });
  mkdirSync(join(dir, 'patches'), { recursive: true });
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'fixture', private: true }));
  writeFileSync(join(dir, 'package-lock.json'), JSON.stringify({ name: 'fixture', lockfileVersion: 3, requires: true, packages: {} }));
  writeFileSync(join(dir, 'node_modules/react-native/package.json'), JSON.stringify(pkg));
  cpSync(join(root, 'scripts/fixtures/tvos-RCTTurboModule.mm'), join(rn, 'RCTTurboModule.mm'));
  cpSync(join(root, 'patches/react-native+0.88.0.patch'), join(dir, 'patches/react-native+0.88.0.patch'));
  cpSync(join(root, 'patches/react-native+0.87.1-1.patch'), join(dir, 'patches/react-native+0.87.1-1.patch'));
  return dir;
}

// Téléphone : le patch 0.88 reste celui qui s’applique. On ne réécrit pas node_modules ici,
// on vérifie seulement que le fichier déjà patché contient le filet.
const phone = read('node_modules/react-native/ReactCommon/react/nativemodule/core/platform/ios/ReactCommon/RCTTurboModule.mm');
assert.match(phone, /zikru\.lastNativeException/);
const phoneVoid = phone.slice(phone.indexOf('void ObjCTurboModule::performVoidMethodInvocation'));
const phoneCatch = phoneVoid.slice(phoneVoid.indexOf('@catch (NSException *exception)'), phoneVoid.indexOf('@finally'));
assert.equal(phoneCatch.includes('@throw'), false);

const tv = fixture({ name: 'react-native-tvos', version: '0.87.1-1' });
try {
  const raw = spawnSync(process.execPath, [join(root, 'node_modules/patch-package/index.js'), '--error-on-fail'], {
    cwd: tv,
    encoding: 'utf8',
    env: { ...process.env, CI: '1' },
  });
  assert.notEqual(raw.status, 0, 'patch-package seul doit encore refuser le patch 0.88 sur react-native-tvos');

  const applied = spawnSync(process.execPath, [join(root, 'scripts/apply-patches.mjs')], {
    cwd: tv,
    encoding: 'utf8',
    env: { ...process.env, CI: '1', EXPO_TV: '1', ZIKRU_PATCH_ROOT: tv },
  });
  assert.equal(applied.status, 0, applied.stdout + applied.stderr);
  const mm = readFileSync(join(tv, 'node_modules/react-native/ReactCommon/react/nativemodule/core/platform/ios/ReactCommon/RCTTurboModule.mm'), 'utf8');
  assert.match(mm, /zikru\.lastNativeException/);
  assert.match(mm, /ZikruNativeException/);
  const tvVoid = mm.slice(mm.indexOf('void ObjCTurboModule::performVoidMethodInvocation'));
  const tvCatch = tvVoid.slice(tvVoid.indexOf('@catch (NSException *exception)'), tvVoid.indexOf('@finally'));
  assert.equal(tvCatch.includes('@throw'), false);
} finally {
  rmSync(tv, { recursive: true, force: true });
}

// Un fichier TV inattendu ne doit pas faire échouer l’install.
const broken = fixture({ name: 'react-native-tvos', version: '0.87.1-1' });
try {
  writeFileSync(
    join(broken, 'node_modules/react-native/ReactCommon/react/nativemodule/core/platform/ios/ReactCommon/RCTTurboModule.mm'),
    '// source tvOS inattendue\n',
  );
  const applied = spawnSync(process.execPath, [join(root, 'scripts/apply-patches.mjs')], {
    cwd: broken,
    encoding: 'utf8',
    env: { ...process.env, CI: '1', EXPO_TV: '1', ZIKRU_PATCH_ROOT: broken },
  });
  assert.equal(applied.status, 0, applied.stdout + applied.stderr);
} finally {
  rmSync(broken, { recursive: true, force: true });
}

console.log('test-tv-patches OK');
