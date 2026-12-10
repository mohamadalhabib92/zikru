// PWA installable et enveloppe macOS universelle. Ne lance pas Electron et ne signe rien.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isShellAsset, renderServiceWorker } from './pwa-postbuild.mjs';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const shell = require('../desktop/src/shell-path.js');
const audioCache = require('../desktop/src/audio-cache.js');
const windowState = require('../desktop/src/window-state.js');
const menu = require('../desktop/src/menu.js');
const signing = require('../desktop/scripts/build-mac.js');

const app = JSON.parse(read('app.json'));
const pkg = JSON.parse(read('package.json'));
const desktopPkg = JSON.parse(read('desktop/package.json'));
const manifest = JSON.parse(read('public/manifest.json'));
const eas = JSON.parse(read('eas.json'));

assert.equal(app.expo.experiments.baseUrl, '/zikru');
assert.equal(app.expo.ios.bundleIdentifier, 'com.vibecode.zikru-76mpdv');
assert.equal(app.expo.android.package, 'ch.mohamadba.zikru');
assert.equal(app.expo.ios.supportsTablet, true);
assert.equal(app.expo.version, '1.0.30');
assert.equal(pkg.version, '1.0.0');
assert.notEqual(pkg.version, app.expo.version);
assert.equal(desktopPkg.version, app.expo.version);
assert.equal(manifest.id, '/zikru/');
assert.equal(manifest.start_url, '/zikru/');
assert.equal(manifest.scope, '/zikru/');
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.orientation, 'any');
for (const size of ['192x192', '512x512', '1024x1024']) {
  assert.ok(manifest.icons.some((icon) => icon.sizes === size && icon.purpose === 'any' && icon.src.includes(size.slice(0, size.indexOf('x')))));
}
assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable'));

const html = read('public/index.html');
assert.match(html, /apple-mobile-web-app-capable" content="yes"/);
assert.match(html, /rel="manifest" href="\/zikru\/manifest.json"/);
assert.match(html, /apple-touch-icon" sizes="1024x1024"/);
assert.match(html, /location\.protocol === 'https:'/);
assert.doesNotMatch(html, /protocol === 'zikru:'/);
assert.match(html, /hostname !== 'localhost'/);
assert.match(read('src/lib/storage.ts'), /const PREFIX = '@zikru\/';/);
assert.match(read('src/lib/ramadan-widget.ts'), /group\.com\.vibecode\.zikru-76mpdv/);
assert.match(read('src/lib/ui-strings-premium.ts'), /Un abonnement d’un an, ou un achat unique à vie\. Le prix affiché vient de l’App Store\./);
assert.doesNotMatch(read('src/lib/ui-strings-premium.ts'), /15 CHF/);
assert.doesNotMatch(read('src/app/premium.tsx'), /15 CHF|Mauritanie/);
assert.match(read('src/lib/ui-strings-premium.ts'), /Al-Fatiha et le juz’ ‘Amma restent gratuits, avec tous les outils de mémorisation\./);
assert.match(read('src/lib/mac.ts'), /export function isIosAppOnMac/);
assert.match(read('src/lib/mac.ts'), /export function nktubAvailable/);

assert.equal(isShellAsset('_expo/static/js/web/entry.js'), true);
assert.equal(isShellAsset('assets/fonts/Amiri-Regular.ttf'), true);
assert.equal(isShellAsset('icons/icon-1024.png'), true);
assert.equal(isShellAsset('sw.js'), false);
assert.equal(isShellAsset('404.html'), false);
assert.equal(isShellAsset('metadata.json'), false);
assert.equal(isShellAsset('bundle.js.map'), false);
assert.equal(isShellAsset('pdfjs/pdf.min.mjs'), false);
assert.equal(isShellAsset('assets/landscapes/lagoon.webp'), false);
assert.match(read('scripts/pwa-postbuild.mjs'), /\\\/landscapes\\\/\[\^\/\]\+\\\.webp/);

const sw = renderServiceWorker({
  slug: 'zikru',
  base: '/zikru',
  version: 'abc123def456',
  urls: ['/zikru/', '/zikru/index.html'],
});
assert.match(sw, /if \(req\.method !== 'GET'\) return;/);
assert.match(sw, /url\.origin !== self\.location\.origin/);
assert.match(sw, /k\.startsWith\(PREFIX\) \|\| isLegacyShell\(k\)/);
assert.match(sw, /!k\.startsWith\('zikru-audio'\)/);
assert.match(sw, /cache\.put\(BASE \+ '\/index\.html'/);
assert.match(sw, /zikru-audio-v1/);
assert.match(sw, /everyayah\.com/);
assert.match(sw, /cdn\.islamic\.network/);
assert.match(sw, /status: 206/);
assert.match(sw, /bytes=/);
assert.doesNotMatch(sw, /localStorage|sessionStorage|indexedDB|clearStorage|@zikru/);
assert.doesNotMatch(sw, /cache\.put\(req/);
assert.match(sw, /zikru-shell-abc123def456/);

assert.equal(shell.APP_BASE_PATH, '/zikru');
assert.equal(shell.DESKTOP_PARTITION, 'persist:zikru');
assert.equal(shell.START_URL, 'zikru://app/zikru/');
assert.equal(shell.isAppNavigation(shell.START_URL), true);
assert.equal(shell.isAppNavigation('zikru://app/zikru/quran'), true);
assert.equal(shell.isAppNavigation('https://example.com/'), false);
const rootHtml = shell.classifyShellPath('/tmp/dist', '/zikru/');
assert.equal(rootHtml.status, 200);
assert.equal(rootHtml.spa, false);
assert.ok(rootHtml.file.endsWith('index.html'));
const route = shell.classifyShellPath('/tmp/dist', '/zikru/quran/2');
assert.equal(route.spa, true);
const asset = shell.classifyShellPath('/tmp/dist', '/zikru/_expo/app.js');
assert.equal(asset.spa, false);
assert.equal(shell.classifyShellPath('/tmp/dist', '/etc/passwd').status, 404);
assert.equal(shell.classifyShellPath('/tmp/dist', '/zikru/../../etc/passwd').status, 403);
assert.equal(shell.classifyShellPath('/tmp/dist', '/zikru/%2e%2e/%2e%2e/etc/passwd').status, 403);
assert.equal(shell.classifyShellPath('/tmp/dist', '/zikru/%').status, 400);

const main = read('desktop/src/main.js');
assert.doesNotMatch(main, /clearStorageData|localStorage\.clear|localStorage\.removeItem|webSecurity:\s*false|disableHardwareAcceleration/);
assert.match(main, /contextIsolation:\s*true/);
assert.match(main, /nodeIntegration:\s*false/);
assert.match(main, /sandbox:\s*true/);
assert.match(main, /enable-gpu-rasterization/);
assert.match(main, /backgroundThrottling:\s*false/);
assert.match(main, /protocol\.handle\('https', handleHttps\)/);
assert.match(main, /bypassCustomProtocolHandlers:\s*true/);
assert.match(main, /quran-audio/);
assert.equal(audioCache.isRecitationUrl('https://everyayah.com/data/Alafasy_128kbps/001001.mp3'), true);
assert.equal(audioCache.isRecitationUrl('https://cdn.islamic.network/quran/audio/128/ar.alafasy/1.mp3'), true);
assert.equal(audioCache.isRecitationUrl('https://example.com/data/001001.mp3'), false);
assert.equal(audioCache.isRecitationUrl('https://everyayah.com/data/note.txt'), false);
assert.equal(audioCache.isRecitationUrl('http://everyayah.com/data/001001.mp3'), false);
const cached = audioCache.cacheFile('/tmp/zikru-audio', 'https://everyayah.com/data/Alafasy_128kbps/001001.mp3');
assert.equal(cached.startsWith('/tmp/zikru-audio/'), true);
assert.equal(cached.endsWith('.mp3'), true);
assert.equal(audioCache.cacheFile('/tmp/zikru-audio', 'https://everyayah.com/data/Alafasy_128kbps/001001.mp3'), cached);
assert.equal(cached.includes('..'), false);
assert.equal(audioCache.parseByteRange(null, 1000), null);
assert.deepEqual(audioCache.parseByteRange('bytes=0-99', 1000), { start: 0, end: 99 });
assert.deepEqual(audioCache.parseByteRange('bytes=500-', 1000), { start: 500, end: 999 });
assert.deepEqual(audioCache.parseByteRange('bytes=-20', 1000), { start: 980, end: 999 });
assert.equal(audioCache.parseByteRange('bytes=1000-1001', 1000), 'unsatisfiable');
const partial = audioCache.audioHeaders(1000, { start: 0, end: 99 });
assert.equal(partial.status, 206);
assert.equal(partial.headers['Content-Range'], 'bytes 0-99/1000');
assert.equal(partial.headers['Content-Type'], 'audio/mpeg');
assert.equal(partial.headers['Access-Control-Allow-Origin'], '*');
const roles = menu.menuTemplate().map((item) => item.role);
assert.deepEqual(roles, ['appMenu', 'fileMenu', 'editMenu', 'viewMenu', 'windowMenu']);

assert.equal(windowState.parseWindowState('{'), null);
assert.equal(windowState.parseWindowState('[]'), null);
const kept = windowState.sanitizeWindowState({ x: 40, y: 50, width: 1100, height: 700 }, { x: 0, y: 0, width: 1440, height: 900 });
assert.equal(kept.x, 40);
assert.equal(kept.y, 50);
assert.equal(kept.width, 1100);
const lost = windowState.sanitizeWindowState({ x: 4000, y: 50, width: 1100, height: 700, isMaximized: true, isFullScreen: true }, { x: 0, y: 0, width: 1440, height: 900 });
assert.equal(lost.x, undefined);
assert.equal(lost.isMaximized, false);
assert.equal(lost.isFullScreen, false);
const clamped = windowState.sanitizeWindowState({ width: 5000, height: 5000 }, { x: 0, y: 0, width: 1200, height: 800 });
assert.equal(clamped.width, 1200);
assert.equal(clamped.height, 800);

const absent = signing.signingPlan({});
assert.equal(absent.sign, false);
assert.equal(absent.notarize, false);
assert.equal(absent.notes.certificateMissing, true);
assert.equal(signing.overlayFor(absent).mac.identity, null);
assert.equal(signing.overlayFor(absent).mac.hardenedRuntime, false);
assert.equal(signing.overlayFor(absent).mac.notarize, false);
const blocked = signing.signingPlan({
  APPLE_ID: 'person@example.com',
  APPLE_APP_SPECIFIC_PASSWORD: 'app-password',
  APPLE_TEAM_ID: 'TEAMID',
});
assert.equal(blocked.sign, false);
assert.equal(blocked.notarize, false);
assert.equal(blocked.notes.notarizeBlockedWithoutCert, true);
const ready = signing.signingPlan({
  CSC_LINK: 'file:///tmp/dev-id.p12',
  CSC_KEY_PASSWORD: 'secret',
  APPLE_API_KEY: 'key',
  APPLE_API_KEY_ID: 'KEYID',
  APPLE_API_ISSUER: 'issuer',
});
assert.equal(ready.sign, true);
assert.equal(ready.notarize, true);
assert.equal(signing.overlayFor(ready).mac.identity, undefined);
assert.equal(signing.overlayFor(ready).mac.hardenedRuntime, true);
const linkOnly = signing.signingPlan({ CSC_LINK: 'file:///tmp/dev-id.p12' });
assert.equal(linkOnly.sign, true);
assert.equal(linkOnly.notes.passwordMissing, true);
assert.doesNotMatch(read('desktop/scripts/build-mac.js'), /BEGIN CERTIFICATE|APPLE_APP_SPECIFIC_PASSWORD\s*=\s*['"][^'"]+['"]/);
const builder = read('desktop/electron-builder.yml');
assert.match(builder, /appId: ch\.mohamadba\.zikru\.desktop/);
assert.doesNotMatch(builder, /com\.vibecode\.zikru-76mpdv/);
assert.doesNotMatch(builder, /group\.com\.vibecode/);
assert.match(builder, /arch: universal/);
assert.match(builder, /target: dmg/);
assert.match(builder, /target: zip/);
assert.match(read('desktop/scripts/build-mac.js'), /--universal/);
assert.match(read('desktop/scripts/build-mac.js'), /-c\.mac\.identity=null/);
assert.doesNotMatch(read('desktop/scripts/build-mac.js'), /['"]--config['"]/);
assert.doesNotMatch(read('desktop/build/entitlements.mac.plist'), /group\.com\.vibecode/);

const pages = read('.github/workflows/pages.yml');
assert.match(pages, /branches:\s*\[main\]/);
assert.doesNotMatch(pages, /release\/next/);
const mac = read('.github/workflows/build-macos-universal.yml');
assert.match(mac, /workflow_dispatch/);
assert.doesNotMatch(mac, /^\s*push:/m);
assert.doesNotMatch(mac, /pull_request:/);
assert.doesNotMatch(mac, /deploy-pages|github-pages|eas build|supabase/);
assert.match(mac, /runs-on: macos-latest/);
assert.match(mac, /electron-builder|--universal|npm run build:mac/);
assert.match(mac, /lipo -archs/);
assert.match(mac, /x86_64/);
assert.match(mac, /arm64/);
assert.match(mac, /secrets\.CSC_LINK/);
assert.match(mac, /secrets\.APPLE_ID/);
assert.equal(eas.submit.production.ios.ascAppId, '6773032754');
assert.equal(eas.submit.production.ios.appleTeamId, 'Y9XF9RY2BU');
assert.equal(eas.submit['production-tv'].ios.ascAppId, '6773032754');

for (const file of [
  'desktop/src/audio-cache.js',
  'desktop/src/main.js',
  'desktop/src/menu.js',
  'desktop/src/shell-path.js',
  'desktop/src/window-state.js',
  'desktop/scripts/build-mac.js',
  'scripts/pwa-postbuild.mjs',
]) {
  const checked = spawnSync(process.execPath, ['--check', join(root, file)], { encoding: 'utf8' });
  assert.equal(checked.status, 0, checked.stderr);
}

console.log('test-pwa-desktop OK');
