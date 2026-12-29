const { AndroidConfig, withAndroidManifest, withDangerousMod, withInfoPlist, withMainActivity } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * Orientation Zikru (P0-1).
 *
 * Un seul binaire téléphone / tablette / pliable : le manifeste ne peut pas
 * porter deux screenOrientation. On laisse donc « unspecified » dans le
 * manifeste téléphone, et MainActivity verrouille le portrait seulement sur
 * un téléphone. Tablette (sw >= 600), pliable (charnière) et TV restent libres
 * ou paysage. Deux activités dans le même APK casseraient le lien profond et
 * le multi-fenêtre sans rien apporter de plus.
 *
 * Android TV est un profil EAS distinct (ZIKRU_ANDROID_TV=1). EXPO_TV reste
 * réservé à Apple TV : ce drapeau réécrit le projet en tvOS.
 */
const PHONE_ORIENTATION = 'unspecified';
const TV_ORIENTATION = 'sensorLandscape';
const LEANBACK = 'android.intent.category.LEANBACK_LAUNCHER';
const LAUNCHER = 'android.intent.category.LAUNCHER';
const MAIN = 'android.intent.action.MAIN';
const BANNER = '@drawable/tv_banner';
const MARKER = 'zikruApplyOrientation';
const TABLET_SW_DP = 600;
const IPHONE_ORIENTATIONS = ['UIInterfaceOrientationPortrait', 'UIInterfaceOrientationPortraitUpsideDown'];
const IPAD_ORIENTATIONS = [
  'UIInterfaceOrientationPortrait',
  'UIInterfaceOrientationPortraitUpsideDown',
  'UIInterfaceOrientationLandscapeLeft',
  'UIInterfaceOrientationLandscapeRight',
];
const TV_FEATURES = [
  ['android.software.leanback', 'true'],
  ['android.hardware.touchscreen', 'false'],
  ['android.hardware.faketouch', 'false'],
];

function androidTvEnabled(env = process.env) {
  return env.ZIKRU_ANDROID_TV === '1';
}

function appleTvEnabled(env = process.env) {
  return env.EXPO_TV === '1';
}

function ensureUsesFeature(manifest, name, required) {
  if (!Array.isArray(manifest['uses-feature'])) manifest['uses-feature'] = [];
  const existing = manifest['uses-feature'].find((item) => item?.$?.['android:name'] === name);
  if (existing) {
    existing.$['android:required'] = required;
    return;
  }
  manifest['uses-feature'].push({
    $: {
      'android:name': name,
      'android:required': required,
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

function stripLeanbackLauncher(activity) {
  if (!Array.isArray(activity['intent-filter'])) return;
  for (const filter of activity['intent-filter']) {
    if (!Array.isArray(filter.category)) continue;
    filter.category = filter.category.filter((category) => category?.$?.['android:name'] !== LEANBACK);
  }
}

function applyPhoneManifest(androidManifest) {
  const activity = AndroidConfig.Manifest.getMainActivityOrThrow(androidManifest);
  activity.$['android:screenOrientation'] = PHONE_ORIENTATION;
  activity.$['android:resizeableActivity'] = 'true';
  stripLeanbackLauncher(activity);
  const application = AndroidConfig.Manifest.getMainApplicationOrThrow(androidManifest);
  if (application.$['android:banner'] === BANNER) delete application.$['android:banner'];
  return androidManifest;
}

function applyTvManifest(androidManifest) {
  const manifest = androidManifest.manifest;
  for (const [name, required] of TV_FEATURES) ensureUsesFeature(manifest, name, required);
  const application = AndroidConfig.Manifest.getMainApplicationOrThrow(androidManifest);
  application.$['android:banner'] = BANNER;
  const activity = AndroidConfig.Manifest.getMainActivityOrThrow(androidManifest);
  activity.$['android:screenOrientation'] = TV_ORIENTATION;
  activity.$['android:resizeableActivity'] = 'false';
  addLeanbackLauncher(activity);
  return androidManifest;
}

function applyAndroidManifest(androidManifest, env = process.env) {
  return androidTvEnabled(env) ? applyTvManifest(androidManifest) : applyPhoneManifest(androidManifest);
}

function applyIosOrientations(infoPlist, env = process.env) {
  if (appleTvEnabled(env)) return infoPlist;
  return {
    ...infoPlist,
    UISupportedInterfaceOrientations: [...IPHONE_ORIENTATIONS],
    'UISupportedInterfaceOrientations~ipad': [...IPAD_ORIENTATIONS],
    UIRequiresFullScreen: false,
  };
}

function kotlinOrientationBlock(tv) {
  if (tv) {
    return `
  /** ${MARKER}: Android TV, paysage seulement. */
  private fun ${MARKER}() {
    requestedOrientation = android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
  }
`;
  }
  return `
  /** ${MARKER}: téléphone portrait ; tablette, pliable et TV libres ou paysage. */
  private fun ${MARKER}() {
    val uiMode = resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_TYPE_MASK
    val television = uiMode == android.content.res.Configuration.UI_MODE_TYPE_TELEVISION ||
      packageManager.hasSystemFeature(android.content.pm.PackageManager.FEATURE_LEANBACK)
    if (television) {
      requestedOrientation = android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
      return
    }
    val foldable = packageManager.hasSystemFeature("android.hardware.sensor.hinge_angle")
    val tablet = resources.configuration.smallestScreenWidthDp >= ${TABLET_SW_DP}
    requestedOrientation = if (foldable || tablet) {
      android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    } else {
      android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
    }
  }
`;
}

function patchMainActivity(contents, tv = false) {
  const wantsTv = tv === true;
  if (contents.includes(MARKER)) {
    const hasTvBlock = contents.includes('Android TV, paysage seulement');
    const hasPhoneBlock = contents.includes('téléphone portrait');
    if ((wantsTv && hasTvBlock && !hasPhoneBlock) || (!wantsTv && hasPhoneBlock && !hasTvBlock)) {
      return contents;
    }
    const stripped = contents
      .replace(/\n  \/\*\* zikruApplyOrientation:[\s\S]*?\n  \}\n/, '\n')
      .replace(/\n    zikruApplyOrientation\(\)\n/, '\n');
    return patchMainActivity(stripped, tv);
  }
  if (!contents.includes('class MainActivity')) {
    throw new Error('MainActivity introuvable : impossible de poser l’orientation Zikru');
  }
  let next = contents;
  if (!next.includes(`${MARKER}()`)) {
    if (next.includes('super.onCreate(null)')) {
      next = next.replace('super.onCreate(null)', `${MARKER}()\n    super.onCreate(null)`);
    } else if (next.includes('super.onCreate(savedInstanceState)')) {
      next = next.replace('super.onCreate(savedInstanceState)', `${MARKER}()\n    super.onCreate(savedInstanceState)`);
    } else {
      throw new Error('MainActivity.onCreate introuvable : impossible de poser l’orientation Zikru');
    }
  }
  const insertAt = next.lastIndexOf('}');
  next = `${next.slice(0, insertAt)}${kotlinOrientationBlock(tv)}${next.slice(insertAt)}`;
  return next;
}

function copyBanner(projectRoot, platformProjectRoot) {
  const source = path.join(projectRoot, 'assets', 'tv', 'android-tv-banner-320x180.png');
  if (!fs.existsSync(source)) {
    throw new Error(`Bannière Android TV manquante : ${source}`);
  }
  const resRoot = path.join(platformProjectRoot, 'app', 'src', 'main', 'res');
  for (const folder of ['drawable', 'drawable-xhdpi']) {
    const destDir = path.join(resRoot, folder);
    fs.mkdirSync(destDir, { recursive: true });
    fs.copyFileSync(source, path.join(destDir, 'tv_banner.png'));
  }
}

function withOrientation(config) {
  config = withInfoPlist(config, (cfg) => {
    cfg.modResults = applyIosOrientations(cfg.modResults);
    return cfg;
  });
  config = withAndroidManifest(config, (cfg) => {
    applyAndroidManifest(cfg.modResults);
    return cfg;
  });
  config = withMainActivity(config, (cfg) => {
    cfg.modResults.contents = patchMainActivity(cfg.modResults.contents, androidTvEnabled());
    return cfg;
  });
  if (!androidTvEnabled()) return config;
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      if (cfg.modRequest.introspect) return cfg;
      copyBanner(cfg.modRequest.projectRoot, cfg.modRequest.platformProjectRoot);
      return cfg;
    },
  ]);
}

module.exports = withOrientation;
module.exports.PHONE_ORIENTATION = PHONE_ORIENTATION;
module.exports.TV_ORIENTATION = TV_ORIENTATION;
module.exports.TABLET_SW_DP = TABLET_SW_DP;
module.exports.IPHONE_ORIENTATIONS = IPHONE_ORIENTATIONS;
module.exports.IPAD_ORIENTATIONS = IPAD_ORIENTATIONS;
module.exports.androidTvEnabled = androidTvEnabled;
module.exports.applyAndroidManifest = applyAndroidManifest;
module.exports.applyPhoneManifest = applyPhoneManifest;
module.exports.applyTvManifest = applyTvManifest;
module.exports.applyIosOrientations = applyIosOrientations;
module.exports.patchMainActivity = patchMainActivity;
module.exports.MARKER = MARKER;
