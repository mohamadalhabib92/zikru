// Routes internes, Metro store, Boutique fermée, modération serveur.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLib } from './load-lib.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const require = createRequire(import.meta.url);
const { INTERNAL_ROUTE_FILES, INTERNAL_ROUTE_NAMES, STORE_BLOCKED_STUB } = require('./internal-route-files.cjs');

assert.deepEqual(INTERNAL_ROUTE_NAMES, ['audit', 'content-admin', 'validation', 'ble-diag', 'config']);
assert.equal(INTERNAL_ROUTE_FILES.length, 5);
assert.equal(STORE_BLOCKED_STUB, 'src/internal/store-blocked-route.tsx');

const metro = read('metro.config.js');
assert.match(metro, /EXPO_PUBLIC_STORE_RELEASE/);
assert.match(metro, /STORE_BLOCKED_STUB/);
assert.match(metro, /resolveRequest/);
assert.match(read('src/internal/store-blocked-route.tsx'), /Redirect/);
assert.match(read('src/internal/store-blocked-route.tsx'), /\/settings/);

for (const file of INTERNAL_ROUTE_FILES) {
  const src = read(file);
  assert.match(src, /internalToolsVisible\(\)/, file + ' : garde runtime');
  assert.match(src, /Redirect/, file + ' : redirection store');
}

const settings = read('src/app/settings.tsx');
assert.match(settings, /internalToolsVisible\(\)/);
assert.match(settings, /\/audit/);
assert.match(settings, /\/content-admin/);
assert.match(settings, /\/validation/);
assert.match(settings, /\/config/);
assert.doesNotMatch(settings, /Boutique|boutique/);

const layout = read('src/app/_layout.tsx');
assert.match(layout, /Stack\.Protected/);
assert.match(layout, /internalToolsVisible\(\)/);
assert.match(layout, /redirectTo="settings"/);
for (const name of INTERNAL_ROUTE_NAMES) {
  assert.match(layout, new RegExp(`name="${name}"`));
}

const tabs = read('src/app/(tabs)/_layout.tsx');
const more = read('src/app/(tabs)/more.tsx');
assert.doesNotMatch(tabs, /boutique|Boutique|shop/i);
assert.doesNotMatch(more, /boutique|Boutique|shop/i);
assert.doesNotMatch(read('src/app/(tabs)/index.tsx'), /boutique|Boutique/i);

const ring = read('src/app/ring.tsx');
assert.match(ring, /internalToolsVisible\(\)/);
assert.match(ring, /\/ble-diag/);

assert.match(read('src/app/tijani.tsx'), /jamais à l’écran public/);
assert.doesNotMatch(read('src/app/tijani.tsx'), /todos \?\? f\.todos/);
assert.doesNotMatch(read('src/app/tijani-guide.tsx'), /practice\.todos\?\.map/);

const moderationApi = read('src/lib/community/moderation-api.ts');
assert.match(moderationApi, /rpc\('my_app_roles'\)/);
assert.match(moderationApi, /rpc\('moderation_queue_list'/);
assert.match(read('src/app/moderation.tsx'), /isPlatformModerator/);
assert.match(read('src/components/AccountExtras.tsx'), /be\.roles\(\)/);
const sql = read('supabase/migrations/20261101200000_passe6_moderation_push.sql');
assert.match(sql, /private\.is_platform_mod\(\)/);
assert.match(sql, /has_role\('moderator'\)/);
assert.match(sql, /errcode = '42501'/);

const eas = JSON.parse(read('eas.json'));
assert.equal(eas.build.production.env.EXPO_PUBLIC_STORE_RELEASE, '1');
assert.equal(eas.build.production.env.EXPO_PUBLIC_BOUTIQUE_ENABLED, undefined);
assert.equal(eas.build['production-tv'].env.EXPO_PUBLIC_STORE_RELEASE, '1');

const { 'internal-routes': R, 'release-content': G } = await loadLib(['internal-routes', 'release-content'], 'internal-routes');
assert.equal(G.storeRelease('1'), true);
assert.equal(R.internalToolsVisible(true), false);
assert.equal(R.internalToolsVisible(false), true);
assert.equal(R.boutiqueEnabled(undefined), false);
assert.equal(R.boutiqueEnabled(''), false);
assert.equal(R.boutiqueEnabled('0'), false);
assert.equal(R.boutiqueEnabled('1'), true);
assert.equal(R.isInternalRoute('audit'), true);
assert.equal(R.isInternalRoute('moderation'), false);

function loadMetro(flag) {
  const prev = process.env.EXPO_PUBLIC_STORE_RELEASE;
  if (flag == null) delete process.env.EXPO_PUBLIC_STORE_RELEASE;
  else process.env.EXPO_PUBLIC_STORE_RELEASE = flag;
  const resolved = require.resolve('../metro.config.js');
  delete require.cache[resolved];
  const config = require('../metro.config.js');
  if (prev == null) delete process.env.EXPO_PUBLIC_STORE_RELEASE;
  else process.env.EXPO_PUBLIC_STORE_RELEASE = prev;
  return config;
}

const auditPath = join(root, 'src/app/audit.tsx');
const stubPath = join(root, STORE_BLOCKED_STUB);
const fake = (filePath) => ({
  resolveRequest: () => ({ type: 'sourceFile', filePath }),
});

const storeMetro = loadMetro('1');
const blocked = storeMetro.resolver.resolveRequest(fake(auditPath), './audit', 'ios');
assert.equal(blocked.filePath, stubPath, 'Metro store : audit.tsx → stub');

const devMetro = loadMetro(undefined);
const kept = devMetro.resolver.resolveRequest(fake(auditPath), './audit', 'ios');
assert.equal(kept.filePath, auditPath, 'Metro interne : audit.tsx conservé');

console.log('internal-routes : Metro substitue les 5 écrans internes en store, Boutique fermée, modération serveur.');
