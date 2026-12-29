// Liens de cercle, 3 gestes, gratuité, fichiers d’association, pas d’associatedDomains par défaut.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLib } from './load-lib.mjs';

const { 'circle-link': L } = await loadLib(['circle-link'], 'circle-link');
const read = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

assert.equal(L.parseCircleLink('https://go.zikru.app/c/ABCD2345EF'), 'ABCD2345EF');
assert.equal(L.parseCircleLink('zikru://join?code=ABCD2345EF'), 'ABCD2345EF');
assert.equal(L.parseCircleLink('zikru://c/ABCD2345EF'), 'ABCD2345EF');
assert.equal(L.parseCircleLink('https://zikru.app/c/ABCD2345EF'), null);
assert.equal(L.circleInviteUrl('abcd2345ef'), 'https://go.zikru.app/c/ABCD2345EF');
assert.equal(L.CIRCLE_INVITE_GESTURES.length, 3);

const community = read('src/app/community.tsx');
const circleCreate = community.slice(community.indexOf('function MyCircles'), community.indexOf('function JoinWithCode'));
assert.equal(circleCreate.includes('/premium'), false, 'créer un cercle sans paywall');
assert.match(circleCreate, /createInvitation/);
assert.match(read('src/app/join.tsx'), /Rejoindre ne demande pas Premium/);

const app = JSON.parse(read('app.json'));
assert.equal(app.expo.ios.associatedDomains, undefined);
assert.equal(app.expo.ios.bundleIdentifier, 'com.vibecode.zikru-76mpdv');
assert.equal(app.expo.android.package, 'ch.mohamadba.zikru');
assert.equal(app.expo.android.intentFilters[0].autoVerify, true);
assert.equal(app.expo.android.intentFilters[0].data[0].host, 'go.zikru.app');
assert.equal(read('app.config.js').includes("ZIKRU_ASSOCIATED_DOMAINS === '1'"), true);
assert.equal(/associatedDomains/.test(read('app.json')), false);

const aasa = JSON.parse(read('web/go/.well-known/apple-app-site-association'));
assert.equal(aasa.applinks.details[0].appID, 'Y9XF9RY2BU.com.vibecode.zikru-76mpdv');
assert.deepEqual(aasa.applinks.details[0].paths, ['/c/*']);
const links = JSON.parse(read('web/go/.well-known/assetlinks.json'));
assert.equal(links[0].target.package_name, 'ch.mohamadba.zikru');
assert.equal(links[0].target.sha256_cert_fingerprints[0], 'REPLACE_WITH_PLAY_APP_SIGNING_SHA256');

const page = read('web/go/index.html');
assert.match(page, /zikru:\/\/join\?code=/);
assert.match(page, /6773032754/);
assert.match(page, /ch\.mohamadba\.zikru/);
assert.match(page, /contact@zikru\.app/);
assert.match(page, /dir = lang === 'ar'/);
assert.equal(/cookie|analytics|bague|Bissabi/i.test(page), false);

console.log('circle invite ok');
