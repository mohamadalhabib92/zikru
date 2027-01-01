// Build 114 : une NSException dans une méthode TurboModule void ne doit plus abortir,
// et le module, la méthode, le nom et la raison doivent être persistés.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const patch = read('patches/react-native+0.88.0.patch');
assert.match(patch, /zikru\.lastNativeException/);
assert.match(patch, /Zikru native void exception/);
assert.match(patch, /ZikruNativeException/);
assert.match(patch, /@@ -539,9 \+540,19 @@/);

const mm = read('node_modules/react-native/ReactCommon/react/nativemodule/core/platform/ios/ReactCommon/RCTTurboModule.mm');
const voidFn = mm.slice(mm.indexOf('void ObjCTurboModule::performVoidMethodInvocation'));
const catchBlock = voidFn.slice(voidFn.indexOf('@catch (NSException *exception)'), voidFn.indexOf('@finally'));
assert.match(catchBlock, /zikru\.lastNativeException/);
assert.match(catchBlock, /RCTLogError/);
assert.equal(catchBlock.includes('@throw'), false, 'le filet ne doit pas relancer l’exception void');

const pkg = JSON.parse(read('package.json'));
assert.equal(pkg.scripts.postinstall, 'node scripts/apply-patches.mjs');
assert.ok(pkg.devDependencies['patch-package']);

assert.match(read('src/lib/native-exception.ts'), /zikru\.lastNativeException\.txt/);
assert.match(read('src/app/settings.tsx'), /Dernière exception native/);
assert.match(read('src/app/settings.tsx'), /readLastNativeException/);

// Inventaire : les méthodes void legacy encore joignables, pour le prochain journal.
assert.match(read('node_modules/react-native/React/CoreModules/RCTStatusBarManager.mm'), /setStyle:/);
assert.match(read('node_modules/react-native/React/Modules/RCTEventEmitter.m'), /addListener/);
assert.match(read('node_modules/react-native-ble-plx/ios/BlePlx.m'), /createClient:/);
assert.equal(read('src/lib/data.tsx').includes('bleCounter.init('), false);

console.log('test-native-exception OK');
