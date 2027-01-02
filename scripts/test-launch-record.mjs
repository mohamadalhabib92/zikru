// Un enregistrement d’un autre build ne doit pas réapparaître.
// Après Copier ou Fermer, et après un lancement sain, il est effacé.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HEALTHY_CLEAR_SECONDS, createLaunchStore, encodeLaunchRecord, readLaunchRecord } from './launch-record.mjs';

const current = { build: '119', version: '1.0.30' };
const stale = 'JS fatal: RCTErrorDomain: Unhandled JS Exception: TypeError: Cannot read property \'ErrorBoundary\' of undefined';

assert.equal(readLaunchRecord(stale, current), null, 'un texte brut du build 118 est ignoré');
assert.equal(readLaunchRecord(encodeLaunchRecord(stale, { build: '118', version: '1.0.30' }), current), null);
assert.equal(readLaunchRecord(encodeLaunchRecord(stale, { build: '119', version: '1.0.29' }), current), null);
assert.equal(readLaunchRecord(encodeLaunchRecord(stale, current), current), stale);

const other = createLaunchStore(current);
other.seed(stale);
assert.equal(other.launch(), null);
assert.equal(other.snapshot().raw, null);

const once = createLaunchStore(current);
once.record(stale);
assert.equal(once.launch(), stale);
once.dismiss();
assert.equal(once.launch(), null);
assert.equal(once.snapshot().raw, null);

const healthy = createLaunchStore(current);
healthy.record(stale);
assert.equal(healthy.launch(), stale);
healthy.healthyClear();
assert.equal(healthy.snapshot().raw, null);
assert.equal(HEALTHY_CLEAR_SECONDS, 5);

const swift = readFileSync(new URL('../modules/zikru-launch-alert/ios/ZikruLaunchAlertModule.swift', import.meta.url), 'utf8');
assert.match(swift, /CFBundleVersion/);
assert.match(swift, /CFBundleShortVersionString/);
assert.match(swift, /healthyClearSeconds: TimeInterval = 5/);
assert.match(swift, /clearStored\(\)/);
assert.match(swift, /build == currentBuild\(\)/);
assert.match(swift, /version == currentVersion\(\)/);
assert.match(swift, /UIAlertAction\(title: "Copier"[\s\S]*clearStored\(\)/);
assert.match(swift, /UIAlertAction\(title: "Fermer"[\s\S]*clearStored\(\)/);
assert.match(swift, /if rootReady \{ clearStored\(\) \}/);
assert.match(swift, /Première erreur/);
assert.match(swift, /15/);

console.log('test-launch-record OK');
