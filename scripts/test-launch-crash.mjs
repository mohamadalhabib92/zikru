// Non-régression du plantage au lancement (build 110) :
// Metro signale comme fatale une erreur de chargement de module, même dans un try/catch.
// Les widgets ne doivent pas évaluer @expo/ui si ExpoUI est absent.
// Un fuseau illisible ne doit pas faire lever le calcul d’horaires.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLib } from './load-lib.mjs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const metro = read('node_modules/metro-runtime/src/polyfills/require.js');
assert.match(metro, /global\.ErrorUtils\.reportFatalError\(e\)/);
assert.match(metro, /function guardedLoadModule/);

// Même mécanique que le bundle iOS de production : le catch de l’appelant ne voit pas l’erreur.
function guardedLoad(factory, reportFatal) {
  let inGuard = false;
  if (!inGuard) {
    inGuard = true;
    let value;
    try {
      value = factory();
    } catch (e) {
      reportFatal(e);
    }
    inGuard = false;
    return value;
  }
  return factory();
}
let caught = false;
let fatal = null;
try {
  guardedLoad(() => {
    throw new Error("Cannot find native module 'ExpoUI'");
  }, (e) => {
    fatal = e;
  });
} catch {
  caught = true;
}
assert.equal(caught, false, 'le try/catch de widget-bridge ne reçoit pas l’erreur');
assert.equal(fatal?.message, "Cannot find native module 'ExpoUI'");

const ios = read('src/lib/widget-bridge.ios.ts');
const android = read('src/lib/widget-bridge.android.ts');
assert.match(ios, /requireOptionalNativeModule\('ExpoUI'\)/);
assert.match(ios, /widgetLayoutsReady/);
assert.match(android, /requireOptionalNativeModule\('ExpoUI'\)/);
assert.equal(read('widgets/ios/NextPrayer.tsx').includes("@expo/ui/swift-ui/modifiers"), true);
assert.match(read('node_modules/@expo/ui/build/swift-ui/modifiers/index.js'), /requireNativeModule\('ExpoUI'\)/);
assert.match(read('node_modules/expo-widgets/build/ExpoWidgets.native.js'), /requireNativeModule\('ExpoWidgets'\)/);

const { prayer: P, 'launch-guard': G } = await loadLib(['prayer', 'launch-guard'], 'launch-crash');
const place = { label: 'Lausanne', lat: 46.5197, lng: 6.6323, source: 'manual', tz: 'Not/AZone' };
assert.doesNotThrow(() => P.computeDay(new Date('2026-06-15T12:00:00Z'), place, 'MuslimWorldLeague', 'shafi'));
assert.match(P.hhmm(new Date('2026-06-15T12:00:00Z'), 'Not/AZone'), /^\d{2}:\d{2}$/);
assert.match(P.hhmm(new Date('2026-06-15T12:00:00Z'), 'Europe/Zurich'), /^\d{2}:\d{2}$/);

const seen = [];
const stop = G.subscribeLaunchError((e) => seen.push(e.message));
let handler = null;
G.installLaunchGuard({
  getGlobalHandler: () => null,
  setGlobalHandler: (h) => {
    handler = h;
  },
});
assert.equal(typeof handler, 'function');
handler(new Error("Cannot find native module 'ExpoUI'"), true);
assert.equal(G.lastLaunchError()?.message, "Cannot find native module 'ExpoUI'");
assert.deepEqual(seen, ["Cannot find native module 'ExpoUI'"]);
stop();

const boundary = read('src/components/AppErrorBoundary.tsx') + read('src/lib/launch-copy.ts');
assert.match(boundary, /Réessayer/);
assert.match(boundary, /Retry/);
assert.match(boundary, /إعادة المحاولة/);
assert.match(read('src/app/_layout.tsx'), /launch-guard/);
assert.match(read('src/lib/widget-sync.ts'), /catch \{/);

console.log('test-launch-crash OK');
