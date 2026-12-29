// Conformité iOS Lot 6 : autorisations, locales, arrière-plan, EAS, mentions publiques.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLib } from './load-lib.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const json = (rel) => JSON.parse(read(rel));

const app = json('app.json').expo;
const eas = json('eas.json');
const locales = { fr: json('locales/fr.json'), en: json('locales/en.json'), ar: json('locales/ar.json') };
const keys = Object.keys(locales.fr.ios).sort();

assert.equal(app.ios.bundleIdentifier, 'com.vibecode.zikru-76mpdv');
assert.equal(read('app.config.js').includes('group.${bundle}'), true);

assert.equal(app.ios.infoPlist.NSMotionUsageDescription, undefined, 'NSMotionUsageDescription doit disparaître');
assert.equal(JSON.stringify(app).includes('NSMotionUsageDescription'), false);
assert.equal(read('app.json').includes('NSMotionUsageDescription'), false);
const locationPlugin = app.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-location');
assert.equal(locationPlugin[1].motionUsagePermission, false);
assert.equal(locationPlugin[1].locationAlwaysPermission, false);
assert.equal(locationPlugin[1].locationAlwaysAndWhenInUsePermission, false);
assert.equal(locationPlugin[1].isIosBackgroundLocationEnabled, false);

for (const lang of ['en', 'ar']) {
  assert.deepEqual(Object.keys(locales[lang].ios).sort(), keys, `clés locales ${lang}`);
  for (const k of keys) assert.ok(String(locales[lang].ios[k] || '').trim(), `${lang} ${k} vide`);
}
for (const k of keys) {
  assert.equal(locales.fr.ios[k], app.ios.infoPlist[k], `fr ${k} aligné sur app.json`);
}

const permBlob = JSON.stringify({ info: app.ios.infoPlist, plugins: app.plugins, locales });
assert.doesNotMatch(permBlob, /bague|smart ring|anneau de dhikr/i);
assert.doesNotMatch(permBlob, /Bissabi|bissabi|bluewin\.ch/i);

assert.deepEqual(app.ios.infoPlist.UIBackgroundModes, ['audio', 'bluetooth-central']);
const audio = app.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-audio');
assert.equal(audio[1].enableBackgroundPlayback, true);
const ble = app.plugins.find((p) => Array.isArray(p) && p[0] === 'react-native-ble-plx');
assert.equal(ble[1].isBackgroundEnabled, true);
assert.deepEqual(ble[1].modes, ['central']);
assert.match(read('src/lib/ble/transport.native.ts'), /restoreStateIdentifier/);
assert.match(read('src/lib/ble/core.ts'), /bluetooth-central/);
assert.match(read('src/components/PlayerBar.tsx'), /UIBackgroundModes audio/);
assert.match(read('src/lib/adhan-playback.ts'), /adhan/);

for (const profile of ['development', 'preview', 'production', 'production-tv']) {
  assert.equal(eas.build[profile].ios.image, 'sdk-58', profile);
}

const manifestTypes = app.ios.privacyManifests.NSPrivacyCollectedDataTypes.map((d) => d.NSPrivacyCollectedDataType);
assert.equal(manifestTypes.includes('NSPrivacyCollectedDataTypePurchaseHistory'), false);
assert.equal(app.ios.privacyManifests.NSPrivacyTracking, false);
assert.match(read('src/lib/premium-store.native.ts'), /getAvailablePurchases/);
assert.match(read('src/lib/privacy-policy.ts'), /ce reçu n’est pas envoyé aux serveurs de Zikru/);
assert.match(read('store/app-privacy-checklist.md'), /Purchase History \| \*\*Non\*\*/);

const notes = read('docs/app-store-review-notes.md');
for (const must of ['démonstration', 'Signalement', 'blocage', 'Supprimer mon compte', 'Bilal', 'Bluetooth', 'Restaurer', '1.2', '2.1', '2.3', '3.1.1', '3.1.2', '5.1.1']) {
  assert.ok(notes.includes(must), `notes : ${must}`);
}
assert.doesNotMatch(notes, /YOUR_PASSWORD|mot de passe\s*[:=]\s*\S+/i);
assert.equal(read('src/lib/review-demo.ts').includes('password'), false);
assert.match(read('src/lib/community/auth.tsx'), /signInWithPassword/);
assert.match(read('src/lib/community/auth.tsx'), /isReviewDemoEmail/);
assert.match(read('src/app/auth.tsx'), /isReviewDemoEmail/);
assert.match(read('supabase/migrations/20261228180000_review_demo.sql'), /unseed_review_demo/);
assert.doesNotMatch(read('supabase/migrations/20261228180000_review_demo.sql'), /password|mot de passe\s*=/i);

const publicFiles = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) {
      if (f === 'tv' || f === 'node_modules') continue;
      walk(p);
    } else publicFiles.push(p);
  }
};
walk(join(root, 'src/app'));
walk(join(root, 'src/components'));
walk(join(root, 'fastlane'));
walk(join(root, 'public'));
walk(join(root, 'locales'));
publicFiles.push(join(root, 'store/ios-metadata.md'), join(root, 'app.json'));
const bannedRing = /bague|smart ring/i;
const appleTvAvailable = /Apple TV.{0,40}(?<!pas )(disponible|available|déjà en vente)|(?<!pas )disponible[s]? sur Apple TV|available on Apple TV/i;
for (const f of publicFiles) {
  if (!/\.(tsx?|json|txt|md|html)$/.test(f)) continue;
  const s = readFileSync(f, 'utf8');
  assert.equal(bannedRing.test(s), false, `mention publique « bague » dans ${f.replace(root, '')}`);
  assert.equal(appleTvAvailable.test(s), false, `Apple TV présenté comme disponible dans ${f.replace(root, '')}`);
}

const { 'review-demo': R } = await loadLib(['review-demo', 'config'], 'review-demo');
assert.equal(R.reviewDemoEmail(''), null);
assert.equal(R.reviewDemoEmail('YOUR_DEMO_EMAIL'), null);
assert.equal(R.isReviewDemoEmail('Review@Example.Test', 'review@example.test'), true);
assert.equal(R.isReviewDemoEmail('autre@example.test', 'review@example.test'), false);

assert.match(read('package.json'), /test-ios-compliance\.mjs/);
console.log('test-ios-compliance OK');
