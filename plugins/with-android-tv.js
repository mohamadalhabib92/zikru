const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * Android TV uniquement. EXPO_TV reste réservé à Apple TV / react-native-tvos.
 * Sans ZIKRU_ANDROID_TV=1, ce plugin ne touche à rien.
 */
const LEANBACK = 'android.intent.category.LEANBACK_LAUNCHER';
const LAUNCHER = 'android.intent.category.LAUNCHER';
const MAIN = 'android.intent.action.MAIN';
const BANNER = '@drawable/tv_banner';
const ORIENTATION = 'sensorLandscape';
const FEATURES = [
  'android.hardware.touchscreen',
  'android.hardware.faketouch',
  'android.hardware.camera',
  'android.hardware.camera.autofocus',
  'android.hardware.bluetooth',
  'android.hardware.bluetooth_le',
  'android.hardware.location',
  'android.hardware.location.gps',
  'android.hardware.microphone',
  'android.software.leanback',
];

function androidTvEnabled() {
  return process.env.ZIKRU_ANDROID_TV === '1';
}

function ensureUsesFeature(manifest, name) {
  if (!Array.isArray(manifest['uses-feature'])) manifest['uses-feature'] = [];
  const existing = manifest['uses-feature'].find((item) => item?.$?.['android:name'] === name);
  if (existing) {
    existing.$['android:required'] = 'false';
    return;
  }
  manifest['uses-feature'].push({
    $: {
      'android:name': name,
      'android:required': 'false',
    },
  });
}

function addLeanbackLauncher(activity) {
  if (!Array.isArray(activity['intent-filter'])) return;
  for (const filter of activity['intent-filter']) {
    const actions = filter.action || [];
    const categories = filter.category || [];
    const isMain = actions.some((action) => action?.$?.['android:name'] === MAIN);
    const isLauncher = categories.some((category) => category?.$?.['android:name'] === LAUNCHER);
    if (!isMain || !isLauncher) continue;
    if (!categories.some((category) => category?.$?.['android:name'] === LEANBACK)) {
      filter.category = [...categories, { $: { 'android:name': LEANBACK } }];
    }
  }
}

function applyTvManifest(androidManifest) {
  const manifest = androidManifest.manifest;
  for (const name of FEATURES) ensureUsesFeature(manifest, name);
  const application = AndroidConfig.Manifest.getMainApplicationOrThrow(androidManifest);
  application.$['android:banner'] = BANNER;
  const activity = AndroidConfig.Manifest.getMainActivityOrThrow(androidManifest);
  activity.$['android:screenOrientation'] = ORIENTATION;
  addLeanbackLauncher(activity);
  return androidManifest;
}

function copyBanner(projectRoot, platformProjectRoot) {
  const source = path.join(projectRoot, 'assets', 'tv', 'android-tv-banner-320x180.png');
  if (!fs.existsSync(source)) {
    throw new Error(`Android TV banner missing: ${source}`);
  }
  const resRoot = path.join(platformProjectRoot, 'app', 'src', 'main', 'res');
  for (const folder of ['drawable', 'drawable-xhdpi']) {
    const destDir = path.join(resRoot, folder);
    fs.mkdirSync(destDir, { recursive: true });
    fs.copyFileSync(source, path.join(destDir, 'tv_banner.png'));
  }
}

function withAndroidTv(config) {
  if (!androidTvEnabled()) return config;
  config = withAndroidManifest(config, (cfg) => {
    applyTvManifest(cfg.modResults);
    return cfg;
  });
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      if (cfg.modRequest.introspect) return cfg;
      copyBanner(cfg.modRequest.projectRoot, cfg.modRequest.platformProjectRoot);
      return cfg;
    },
  ]);
}

module.exports = withAndroidTv;
module.exports.FEATURES = FEATURES;
module.exports.applyTvManifest = applyTvManifest;
module.exports.androidTvEnabled = androidTvEnabled;
