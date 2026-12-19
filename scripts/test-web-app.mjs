// Web app officielle : À propos, téléchargement, PWA, pas de lien cassé ni de mention interdite.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLib } from './load-lib.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const app = JSON.parse(read('app.json'));
assert.equal(app.expo.experiments.baseUrl, '/zikru');
assert.equal(JSON.parse(read('public/manifest.json')).start_url, '/zikru/');
assert.match(read('desktop/src/shell-path.js'), /APP_BASE_PATH = '\/zikru'/);

const publicCopy = [
  read('app.json'),
  read('public/index.html'),
  read('public/manifest.json'),
  read('src/app/about.tsx'),
  read('src/app/download.tsx'),
  read('src/components/DownloadApp.tsx'),
  read('src/lib/ui-strings-about.ts'),
  read('src/lib/ui-strings-download.ts'),
].join('\n');
assert.doesNotMatch(publicCopy, /\bbague\b/i);
assert.doesNotMatch(publicCopy, /testflight/i);
assert.doesNotMatch(publicCopy, /\.dmg\b/i);
assert.doesNotMatch(read('src/app/about.tsx'), /tariqa|tasawwuf|tijani|wird/i);
assert.doesNotMatch(read('src/app/about.tsx'), /sans abonnement/);
assert.match(read('src/app/about.tsx'), /Mauritanie/);
assert.match(read('src/app/(tabs)/boutique.tsx'), /Mauritanie/);
assert.match(read('src/app/(tabs)/boutique.tsx'), /articles physiques/);
assert.match(read('src/lib/ui-strings-shop.ts'), /https:\/\/zikru\.app/);
assert.match(read('src/app/(tabs)/_layout.tsx'), /name="boutique"/);
assert.doesNotMatch(read('src/app/(tabs)/boutique.tsx'), /bague/i);
assert.doesNotMatch(read('src/app/premium.tsx') + read('src/components/premium/paywall.tsx'), /Mauritanie/);

const download = read('src/components/DownloadApp.tsx');
assert.match(download, /Bientôt disponible/);
assert.match(download, /Installer la web app/);
assert.match(download, /iPhone et iPad/);
assert.match(download, /Apple Watch/);
assert.match(download, /Apple TV/);
assert.match(download, /macOS/);
assert.doesNotMatch(download, /https?:\/\//);
assert.match(read('src/app/(tabs)/more.tsx'), /href: '\/download'/);
assert.match(read('src/app/settings.tsx'), /router\.push\('\/download'\)/);
assert.match(read('src/app/about.tsx'), /DownloadApp/);
assert.match(read('src/app/about.tsx'), /router\.push\('\/terms'\)/);
assert.doesNotMatch(read('src/app/about.tsx'), /openURL\(TERMS_URL\)/);
assert.match(read('public/index.html'), /beforeinstallprompt/);
assert.match(read('public/index.html'), /__zikruInstall/);
assert.match(read('src/lib/legal-links.ts'), /https:\/\/zikru\.app/);
assert.match(read('src/lib/legal-links.ts'), /https:\/\/www\.tiktok\.com\/@zikru\.app/);
assert.match(read('src/lib/legal-links.ts'), /export const ZIKRU_YOUTUBE_URL: string \| null = 'https:\/\/www\.youtube\.com\/@habib92habib'/);
assert.match(read('src/components/OfficialLinks.tsx'), /ZIKRU_YOUTUBE_URL/);
assert.match(read('src/lib/legal-links.ts'), /https:\/\/www\.youtube\.com\/@habib92habib/);
assert.match(read('src/app/about.tsx'), /OfficialLinks/);
assert.match(read('src/app/community.tsx'), /OfficialLinks/);
assert.match(read('src/app/(tabs)/boutique.tsx'), /OfficialLinks/);
assert.match(read('src/app/settings.tsx'), /OfficialLinks/);
const { 'legal-links': Links } = await loadLib(['legal-links'], 'links');
assert.equal(Links.SHOP_URL, 'https://zikru.app');
assert.equal(Links.TIKTOK_URL, 'https://www.tiktok.com/@zikru.app');
assert.equal(Links.ZIKRU_YOUTUBE_URL, 'https://www.youtube.com/@habib92habib');

const { 'pwa-install': P } = await loadLib(['pwa-install'], 'pwa');
assert.equal(typeof P.initPwaInstall, 'function');
assert.equal(typeof P.promptInstall, 'function');
assert.equal(P.canPromptInstall(), false);
assert.equal(await P.promptInstall(), 'unavailable');

console.log('test-web-app OK');
