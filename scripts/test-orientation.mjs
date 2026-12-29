// P0-1 : téléphone portrait, tablette / pliable / iPad libres, TV paysage.
// Preuve : config Expo, transformation withAndroidManifest en mémoire,
// et manifeste Android généré par prebuild (téléphone puis TV).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('..', import.meta.url));
const orientation = require('../plugins/with-orientation.js');
const configure = require('../app.config.js');
const app = require('../app.json').expo;
const eas = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url), 'utf8'));

function sampleManifest(screenOrientation) {
  return {
    manifest: {
      $: {
        'xmlns:android': 'http://schemas.android.com/apk/res/android',
      },
      application: [
        {
          $: {
            'android:name': '.MainApplication',
            'android:enableOnBackInvokedCallback': 'false',
          },
          activity: [
            {
              $: {
                'android:name': '.MainActivity',
                'android:exported': 'true',
                'android:screenOrientation': screenOrientation,
              },
              'intent-filter': [
                {
                  action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
                  category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
                },
              ],
            },
          ],
        },
      ],
    },
  };
}

function activityOf(manifest) {
  return manifest.manifest.application[0].activity[0];
}

function categoriesOf(manifest) {
  return (activityOf(manifest)['intent-filter'][0].category || []).map((item) => item.$['android:name']);
}

function featureRequired(manifest, name) {
  const hit = (manifest.manifest['uses-feature'] || []).find((item) => item?.$?.['android:name'] === name);
  return hit ? hit.$['android:required'] : undefined;
}

function manifestXml(dir) {
  return readFileSync(path.join(dir, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
}

function mainActivity(dir) {
  const found = [];
  const walk = (folder) => {
    for (const entry of require('fs').readdirSync(folder, { withFileTypes: true })) {
      const next = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(next);
      else if (entry.name === 'MainActivity.kt' || entry.name === 'MainActivity.java') found.push(next);
    }
  };
  walk(path.join(dir, 'android'));
  assert.equal(found.length, 1, 'une seule MainActivity');
  return readFileSync(found[0], 'utf8');
}

function expoConfig(envPatch) {
  const env = { ...process.env, ...envPatch };
  for (const [key, value] of Object.entries(envPatch)) {
    if (value == null) delete env[key];
  }
  const out = execFileSync('npx', ['expo', 'config', '--json', '--type', 'introspect'], {
    cwd: root,
    env,
    encoding: 'utf8',
  });
  return JSON.parse(out);
}

function prebuildAndroid(envPatch) {
  const dir = mkdtempSync(path.join(tmpdir(), 'zikru-orient-'));
  execFileSync('bash', ['-lc', `tar -C ${JSON.stringify(root)} --exclude=node_modules --exclude=.git --exclude=dist --exclude=android --exclude=ios -cf - . | tar -C ${JSON.stringify(dir)} -xf -`]);
  execFileSync('ln', ['-s', path.join(root, 'node_modules'), path.join(dir, 'node_modules')]);
  const env = { ...process.env, EXPO_NO_TELEMETRY: '1', ...envPatch };
  for (const [key, value] of Object.entries(envPatch)) {
    if (value == null) delete env[key];
  }
  execFileSync('npx', ['expo', 'prebuild', '--platform', 'android', '--no-install', '--clean'], {
    cwd: dir,
    env,
    stdio: 'pipe',
  });
  return dir;
}

// --- Config source ---
assert.equal(app.orientation, 'portrait');
assert.equal(app.ios.supportsTablet, true);
assert.equal(app.ios.requireFullScreen, false);
assert.equal(app.ios.bundleIdentifier, 'com.vibecode.zikru-76mpdv');
assert.deepEqual(app.ios.infoPlist['UISupportedInterfaceOrientations~ipad'], orientation.IPAD_ORIENTATIONS);
assert.equal(app.android.predictiveBackGestureEnabled, false);
assert.equal(app.android.package, 'ch.mohamadba.zikru');

const phoneCfg = configure({ config: structuredClone(app) });
assert.equal(phoneCfg.orientation, 'portrait');
assert.ok(phoneCfg.plugins.map((p) => (Array.isArray(p) ? p[0] : p)).includes('./plugins/with-orientation.js'));
assert.equal(phoneCfg.plugins.map((p) => (Array.isArray(p) ? p[0] : p)).includes('@react-native-tvos/config-tv'), false);

process.env.EXPO_TV = '1';
const appleTvCfg = configure({ config: structuredClone(app) });
delete process.env.EXPO_TV;
assert.equal(appleTvCfg.orientation, 'landscape');
assert.equal(appleTvCfg.slug, 'zikru-tv');
assert.equal(appleTvCfg.ios.bundleIdentifier, 'com.vibecode.zikru-76mpdv');

assert.equal(eas.build.preview.env?.ZIKRU_ANDROID_TV, undefined);
assert.equal(eas.build.production.env?.ZIKRU_ANDROID_TV, undefined);
assert.equal(eas.build.production.env.EXPO_PUBLIC_STORE_RELEASE, '1');
assert.equal(eas.build['preview-tv-android'].env.ZIKRU_ANDROID_TV, '1');
assert.equal(eas.build['production-tv-android'].env.ZIKRU_ANDROID_TV, '1');
assert.equal(eas.build['production-tv-android'].android.buildType, 'app-bundle');
assert.equal(eas.build['production-tv'].env.EXPO_TV, '1');
assert.equal(eas.build['production-tv'].env.ZIKRU_ANDROID_TV, undefined);
assert.equal(JSON.stringify(eas).includes('sensorLandscape'), false);

// --- iOS Info.plist ---
const phonePlist = orientation.applyIosOrientations({ CFBundleIdentifier: 'keep' }, {});
assert.deepEqual(phonePlist.UISupportedInterfaceOrientations, orientation.IPHONE_ORIENTATIONS);
assert.deepEqual(phonePlist['UISupportedInterfaceOrientations~ipad'], orientation.IPAD_ORIENTATIONS);
assert.equal(phonePlist.UIRequiresFullScreen, false);
assert.equal(phonePlist.UISupportedInterfaceOrientations.includes('UIInterfaceOrientationLandscapeLeft'), false);
const applePlist = orientation.applyIosOrientations({ UISupportedInterfaceOrientations: ['UIInterfaceOrientationLandscapeLeft'] }, { EXPO_TV: '1' });
assert.deepEqual(applePlist.UISupportedInterfaceOrientations, ['UIInterfaceOrientationLandscapeLeft']);

const livePhone = expoConfig({ EXPO_TV: null, ZIKRU_ANDROID_TV: null });
assert.equal(livePhone.orientation, 'portrait');
assert.deepEqual(livePhone.ios.infoPlist.UISupportedInterfaceOrientations, orientation.IPHONE_ORIENTATIONS);
assert.deepEqual(livePhone.ios.infoPlist['UISupportedInterfaceOrientations~ipad'], orientation.IPAD_ORIENTATIONS);
assert.equal(livePhone.ios.infoPlist.UIRequiresFullScreen, false);
assert.equal(livePhone.ios.bundleIdentifier, 'com.vibecode.zikru-76mpdv');
assert.equal(livePhone.android.predictiveBackGestureEnabled, false);

const liveAppleTv = expoConfig({ EXPO_TV: '1', ZIKRU_ANDROID_TV: null });
assert.equal(liveAppleTv.orientation, 'landscape');
assert.deepEqual(liveAppleTv.ios.infoPlist.UISupportedInterfaceOrientations, [
  'UIInterfaceOrientationLandscapeLeft',
  'UIInterfaceOrientationLandscapeRight',
]);

// --- Manifeste en mémoire ---
const phoneMem = orientation.applyAndroidManifest(sampleManifest('portrait'), {});
assert.equal(activityOf(phoneMem).$['android:screenOrientation'], 'unspecified');
assert.equal(activityOf(phoneMem).$['android:resizeableActivity'], 'true');
assert.equal(JSON.stringify(phoneMem).includes('sensorLandscape'), false);
assert.equal(JSON.stringify(phoneMem).includes('landscape'), false);
assert.equal(categoriesOf(phoneMem).includes('android.intent.category.LEANBACK_LAUNCHER'), false);
assert.equal(phoneMem.manifest.application[0].$['android:enableOnBackInvokedCallback'], 'false');
assert.equal(phoneMem.manifest.application[0].$['android:banner'], undefined);

const lockedLandscape = orientation.applyAndroidManifest(sampleManifest('landscape'), {});
assert.equal(activityOf(lockedLandscape).$['android:screenOrientation'], 'unspecified');
assert.notEqual(activityOf(lockedLandscape).$['android:screenOrientation'], 'landscape');
assert.notEqual(activityOf(lockedLandscape).$['android:screenOrientation'], 'sensorLandscape');

const tvMem = orientation.applyAndroidManifest(sampleManifest('portrait'), { ZIKRU_ANDROID_TV: '1' });
assert.equal(activityOf(tvMem).$['android:screenOrientation'], 'sensorLandscape');
assert.equal(activityOf(tvMem).$['android:resizeableActivity'], 'false');
assert.equal(categoriesOf(tvMem).includes('android.intent.category.LEANBACK_LAUNCHER'), true);
assert.equal(tvMem.manifest.application[0].$['android:banner'], '@drawable/tv_banner');
assert.equal(featureRequired(tvMem, 'android.software.leanback'), 'true');
assert.equal(featureRequired(tvMem, 'android.hardware.touchscreen'), 'false');
assert.equal(tvMem.manifest.application[0].$['android:enableOnBackInvokedCallback'], 'false');

const twice = orientation.applyAndroidManifest(orientation.applyAndroidManifest(sampleManifest('portrait'), { ZIKRU_ANDROID_TV: '1' }), {});
assert.equal(activityOf(twice).$['android:screenOrientation'], 'unspecified');
assert.equal(categoriesOf(twice).includes('android.intent.category.LEANBACK_LAUNCHER'), false);

// --- MainActivity ---
const sampleKt = `class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    setTheme(R.style.AppTheme);
    super.onCreate(null)
  }
}
`;
const phoneKt = orientation.patchMainActivity(sampleKt, false);
assert.match(phoneKt, /zikruApplyOrientation\(\)/);
assert.match(phoneKt, /SCREEN_ORIENTATION_PORTRAIT/);
assert.match(phoneKt, /smallestScreenWidthDp >= 600/);
assert.match(phoneKt, /android.hardware.sensor.hinge_angle/);
assert.match(phoneKt, /SCREEN_ORIENTATION_UNSPECIFIED/);
assert.equal(phoneKt.includes('sensorLandscape'), false);
assert.equal(orientation.patchMainActivity(phoneKt, false), phoneKt);
const tvKt = orientation.patchMainActivity(phoneKt, true);
assert.match(tvKt, /SCREEN_ORIENTATION_SENSOR_LANDSCAPE/);
assert.equal(tvKt.includes('SCREEN_ORIENTATION_PORTRAIT'), false);
assert.equal((tvKt.match(/zikruApplyOrientation/g) || []).length >= 2, true);

assert.equal(existsSync(path.join(root, 'assets/tv/android-tv-banner-320x180.png')), true);

// --- Manifeste généré ---
let phoneDir;
let tvDir;
try {
  phoneDir = prebuildAndroid({ EXPO_TV: null, ZIKRU_ANDROID_TV: null });
  const phoneXml = manifestXml(phoneDir);
  assert.equal(phoneXml.includes('sensorLandscape'), false, 'build téléphone sans sensorLandscape');
  assert.match(phoneXml, /android:screenOrientation="unspecified"/);
  assert.equal(phoneXml.includes('android:screenOrientation="landscape"'), false);
  assert.equal(phoneXml.includes('android:screenOrientation="portrait"'), false);
  assert.match(phoneXml, /android:enableOnBackInvokedCallback="false"/);
  assert.equal(phoneXml.includes('LEANBACK_LAUNCHER'), false);
  assert.equal(phoneXml.includes('android:banner='), false);
  assert.match(phoneXml, /android:resizeableActivity="true"/);
  const phoneMain = mainActivity(phoneDir);
  assert.match(phoneMain, /SCREEN_ORIENTATION_PORTRAIT/);
  assert.match(phoneMain, /smallestScreenWidthDp >= 600/);
  assert.match(phoneMain, /hinge_angle/);
  assert.equal(existsSync(path.join(phoneDir, 'android/app/src/main/res/drawable/tv_banner.png')), false);

  tvDir = prebuildAndroid({ EXPO_TV: null, ZIKRU_ANDROID_TV: '1' });
  const tvXml = manifestXml(tvDir);
  assert.match(tvXml, /android:screenOrientation="sensorLandscape"/);
  assert.match(tvXml, /LEANBACK_LAUNCHER/);
  assert.match(tvXml, /android:banner="@drawable\/tv_banner"/);
  assert.match(tvXml, /android.software.leanback/);
  assert.match(tvXml, /android:required="true"/);
  assert.match(tvXml, /android:enableOnBackInvokedCallback="false"/);
  const tvMain = mainActivity(tvDir);
  assert.match(tvMain, /SCREEN_ORIENTATION_SENSOR_LANDSCAPE/);
  assert.equal(tvMain.includes('SCREEN_ORIENTATION_PORTRAIT'), false);
  assert.equal(existsSync(path.join(tvDir, 'android/app/src/main/res/drawable/tv_banner.png')), true);
  assert.equal(existsSync(path.join(tvDir, 'android/app/src/main/res/drawable-xhdpi/tv_banner.png')), true);
} finally {
  if (phoneDir) rmSync(phoneDir, { recursive: true, force: true });
  if (tvDir) rmSync(tvDir, { recursive: true, force: true });
}

assert.equal(existsSync(path.join(root, 'android')), false, 'le dépôt reste en génération native continue');
assert.equal(existsSync(path.join(root, 'ios')), false);

console.log('test-orientation OK');
