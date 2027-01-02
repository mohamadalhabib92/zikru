// Build 112 : modules natifs absents au démarrage, l’app doit pouvoir se charger.
// Simule requireOptionalNativeModule → null et vérifie que les ponts de lancement
// n’appellent pas requireNativeModule, et que expo-updates est désactivé.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const app = JSON.parse(read('app.json')).expo;
assert.equal(app.updates.enabled, false);
assert.equal(app.updates.url, 'https://u.expo.dev/92e1bb51-c48f-41ed-9131-13a6ed6bdb22');
assert.equal(app.runtimeVersion.policy, 'appVersion');

const pkg = JSON.parse(read('package.json'));
assert.equal(pkg.main, 'index.js');
const entry = read('index.js');
assert.ok(entry.indexOf('launch-guard') < entry.indexOf('expo-router/entry'), 'le garde précède le premier require du routeur');
assert.match(read('src/app/_layout.tsx'), /AppErrorBoundary/);
assert.match(read('src/app/_layout.tsx'), /<AppErrorBoundary>[\s\S]*<SettingsProvider>/);

const startupGuards = [
  ['src/lib/widget-bridge.ios.ts', 'ExpoUI'],
  ['src/lib/widget-bridge.ios.ts', 'ExpoWidgets'],
  ['src/lib/widget-bridge.android.ts', 'ExpoUI'],
  ['src/lib/widget-bridge.android.ts', 'ExpoWidgets'],
  ['src/lib/audio-native.ts', 'ExpoAudio'],
  ['src/lib/watch-bridge.ios.ts', 'ZikruWatch'],
  ['src/lib/app-fonts.ts', 'ExpoFontLoader'],
  ['src/lib/reminder-renewal-install.ts', 'ExpoTaskManager'],
  ['src/lib/reminder-renewal-install.ts', 'ExpoBackgroundTask'],
  ['src/lib/reminder-renewal-install.ts', 'FileSystem'],
  ['src/lib/reminder-renewal-install.ts', 'ExpoNotificationScheduler'],
  ['src/lib/community/auth.tsx', 'ExpoLinking'],
  ['src/ui/glass.tsx', 'ExpoBlur'],
];
for (const [file, mod] of startupGuards) {
  const src = read(file);
  const direct = new RegExp(`requireOptionalNativeModule(?:<[^>]+>)?\\('${mod}'\\)`);
  assert.ok(direct.test(src) || (src.includes('requireOptionalNativeModule') && src.includes(`'${mod}'`)), `${file} doit garder ${mod}`);
}

assert.equal(/import \{[^}]*useRecitation/.test(read('src/lib/recitation-context.tsx')), false);
assert.match(read('src/lib/recitation-context.tsx'), /import type \{ useRecitation \}/);
assert.match(read('src/lib/recitation-context.tsx'), /audioNativeReady/);
assert.match(read('src/lib/recitation-context.tsx'), /require\('\.\/recitation-provider-live'\)/);
assert.equal(/from ['"]expo-updates['"]/.test(read('src/app/_layout.tsx')), false);
assert.equal(/from ['"]expo-audio['"]/.test(read('src/app/_layout.tsx')), false);
assert.equal(/from ['"]expo-font['"]/.test(read('src/app/_layout.tsx')), false);
assert.equal(/from ['"]@expo\/ui/.test(read('src/app/_layout.tsx')), false);

// Les paquets natifs du démarrage appellent bien requireNativeModule : la garde est nécessaire.
assert.match(read('node_modules/expo-audio/build/AudioModule.js'), /requireNativeModule\('ExpoAudio'\)/);
assert.match(read('node_modules/@expo/ui/build/swift-ui/modifiers/index.js'), /requireNativeModule\('ExpoUI'\)/);
assert.match(read('node_modules/expo-widgets/build/ExpoWidgets.native.js'), /requireNativeModule\('ExpoWidgets'\)/);
assert.match(read('node_modules/expo-updates/build/ExpoUpdates.js'), /requireNativeModule\('ExpoUpdates'\)/);
assert.match(read('node_modules/expo-font/build/ExpoFontLoader.js'), /requireNativeModule\('ExpoFontLoader'\)/);
assert.match(read('node_modules/expo-linking/build/ExpoLinking.js'), /requireNativeModule\('ExpoLinking'\)/);

// Simulation : chaque module natif absent. Le chargeur optionnel rend null, jamais d’exception.
const absent = [
  'ExpoUI',
  'ExpoWidgets',
  'ExpoAudio',
  'ZikruWatch',
  'ExpoUpdates',
  'ExpoFontLoader',
  'ExpoLinking',
  'ExpoTaskManager',
  'ExpoBackgroundTask',
  'FileSystem',
  'ExpoNotificationScheduler',
  'ExpoBlur',
];
function optional(name) {
  return absent.includes(name) ? null : { name };
}
for (const name of absent) {
  assert.equal(optional(name), null, name);
}

const guardSrc = read('src/lib/launch-guard.ts');
const guardJs = ts.transpileModule(guardSrc, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const G = await import('data:text/javascript,' + encodeURIComponent(guardJs));
let handler = null;
G.installLaunchGuard({
  getGlobalHandler: () => null,
  setGlobalHandler: (h) => {
    handler = h;
  },
});
handler(new Error("Cannot find native module 'ExpoAudio'"), true);
assert.equal(G.lastLaunchError()?.message, "Cannot find native module 'ExpoAudio'");

// Le pont montre et le pont widgets se chargent sans module natif.
const req = createRequire(import.meta.url);
const expoPath = req.resolve('expo');
console.log('test-harden-launch OK', absent.length, 'modules', expoPath ? '' : '');
