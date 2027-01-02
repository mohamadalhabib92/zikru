// Build 116 : alerte native, chien de garde, et premier écran qui ne reste pas bloqué.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const plugin = read('plugins/with-launch-alert.js');
assert.match(plugin, /withAppDelegate/);
assert.match(plugin, /ZikruLaunchAlert\.start\(\)/);

const swift = read('modules/zikru-launch-alert/ios/ZikruLaunchAlertModule.swift');
assert.match(swift, /zikru\.lastNativeException/);
assert.match(swift, /UIPasteboard/);
assert.match(swift, /Copier/);
assert.match(swift, /Fermer/);
assert.match(swift, /Zikru ne démarre pas/);
assert.match(swift, /aucune erreur enregistrée/);
assert.match(read('modules/zikru-launch-alert/ios/ZikruLaunchFatal.m'), /RCTSetFatalHandler/);
assert.match(swift, /ZikruInstallFatalHandler/);
assert.match(swift, /15/);
assert.match(read('modules/zikru-launch-alert/expo-module.config.json'), /ZikruLaunchAlertSubscriber/);

assert.match(read('app.config.js'), /with-launch-alert/);
assert.match(read('src/lib/launch-guard.ts'), /noteLaunchAlert/);
assert.match(read('src/lib/launch-guard.ts'), /formatLaunchAlert/);
assert.match(read('src/lib/launch-guard.ts'), /formatLaunchReport/);
assert.match(read('src/lib/launch-guard.ts'), /Première erreur/);
assert.match(read('src/lib/launch-guard.ts'), /MAX_LAUNCH_ERRORS = 10/);
assert.match(read('src/lib/launch-guard.ts'), /slice\(0, 15\)/);
assert.match(read('modules/zikru-launch-alert/ios/ZikruLaunchAlertModule.swift'), /Première erreur/);
assert.match(read('src/app/_layout.tsx'), /installReminderRenewal\(\)/);
assert.match(read('src/lib/reminder-renewal-install.ts'), /catch/);
assert.match(read('modules/zikru-launch-alert/ios/ZikruLaunchFatal.m'), /RCTJSStackTraceKey/);
assert.match(read('modules/zikru-launch-alert/ios/ZikruLaunchFatal.m'), /15/);
assert.match(read('src/lib/launch-alert.ts'), /markRootReady/);
assert.match(read('src/app/_layout.tsx'), /markLaunchRootReady/);
assert.match(read('src/components/AppErrorBoundary.tsx'), /lastLaunchError\(\)/);
assert.match(read('src/lib/storage.ts'), /4000/);
assert.match(read('src/lib/use-onboarding-gate.ts'), /4000/);
assert.match(read('src/lib/app-fonts.ts'), /2500/);
assert.match(read('src/app/(tabs)/_layout.tsx'), /Chargement/);
assert.match(read('patches/react-native+0.88.0.patch'), /ZikruNativeException/);

const eas = JSON.parse(read('eas.json'));
assert.equal(eas.build.production.env.RCT_USE_PREBUILT_RNCORE, '0');

// Le premier écran des onglets attend le stockage : sans délai, un appel natif muet laisse le fond clair.
const tabs = read('src/app/(tabs)/_layout.tsx');
assert.match(tabs, /if \(!ready \|\| !gate\.ready\)/);

console.log('test-launch-alert OK');
