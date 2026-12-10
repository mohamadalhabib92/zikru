// Règles du téléchargement audio. Pickthall n’est plus un fichier Tanzil : il passe par Quran Foundation 19.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
assert.equal(existsSync(path.join(root, 'src/lib/quran-tr/pickthall')), false);
const { downloadHold, autoOrder, AUDIO_FREE_FLOOR } = await import(pathToFileURL(path.join(root, 'src/lib/audio-auto.ts')).href);

assert.equal(downloadHold({ wifiOnly: true, net: 'wifi', free: AUDIO_FREE_FLOOR }), 'ok');
assert.equal(downloadHold({ wifiOnly: true, net: 'cellular', free: null }), 'wifi');
assert.equal(downloadHold({ wifiOnly: false, net: 'cellular', free: null }), 'ok');
assert.equal(downloadHold({ wifiOnly: true, net: 'none', free: null }), 'offline');
assert.equal(downloadHold({ wifiOnly: false, net: 'wifi', free: AUDIO_FREE_FLOOR - 1 }), 'disk');
assert.equal(downloadHold({ wifiOnly: true, net: 'unknown', free: null }), 'wifi');

const done = (s) => s < 3;
assert.deepEqual(autoOrder(done, null).slice(0, 3), [3, 4, 5]);
assert.equal(autoOrder(done, 18)[0], 18);
assert.equal(autoOrder(() => true, 2).length, 0);
assert.equal(autoOrder((s) => s !== 2, 2)[0], 2);

const screen = (await import('node:fs')).readFileSync(path.join(root, 'src/lib/audio-store.native.ts'), 'utf8');
assert.ok(screen.includes('Paths.cache'), 'les mp3 ne vont pas dans Documents (sauvegarde iCloud)');
assert.ok(screen.includes('quran-audio'));

console.log('hors ligne : Pickthall non embarqué, audio en Wi-Fi, 200 Mo libres, Cache hors iCloud');
