// Build 113 : BlePlx.createClient est une méthode void. RN 0.88 relance
// l’NSException sur la file du module et abort. Le lancement ne doit pas créer le BleManager.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const turbo = read('node_modules/react-native/ReactCommon/react/nativemodule/core/platform/ios/ReactCommon/RCTTurboModule.mm');
assert.match(turbo, /performVoidMethodInvocation/);
assert.match(turbo, /Void methods are always async, re-throw/);

const ble = read('node_modules/react-native-ble-plx/ios/BlePlx.m');
assert.match(ble, /RCT_EXPORT_METHOD\(createClient:/);
assert.match(ble, /methodQueue/);

const managerJs = read('node_modules/react-native-ble-plx/src/BleManager.js');
assert.match(managerJs, /BleModule\.createClient\(options\.restoreStateIdentifier/);

const transport = read('src/lib/ble/transport.native.ts');
assert.match(transport, /restoreStateIdentifier: RESTORE_ID/);
assert.match(transport, /function getManager/);

const data = read('src/lib/data.tsx');
assert.equal(data.includes('bleCounter.init('), false, 'DataProvider ne doit pas démarrer le Bluetooth au lancement');
assert.match(data, /bleCounter\.onClicks/);

const chip = read('src/components/BleStatusChip.tsx');
assert.match(chip, /bleCounter\.init\(\)/);

const ring = read('src/app/ring.tsx');
assert.match(ring, /bleCounter\.init\(\)/);

const diag = read('src/app/ble-diag.tsx');
assert.match(diag, /bleCounter\.refreshAvailability\(\)/);
assert.match(read('src/lib/ble/manager.ts'), /await this\.init\(\)/);

const home = read('src/app/(tabs)/index.tsx');
assert.equal(home.includes('BleStatusChip'), false);
assert.equal(home.includes('bleCounter.init'), false);

const layout = read('src/app/_layout.tsx');
assert.equal(layout.includes('bleCounter.init'), false);
assert.equal(/I18nManager|forceRTL|DevSettings/.test(layout), false);

console.log('test-launch-ble OK');
