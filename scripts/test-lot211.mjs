// Lot 2.11 : lancement fr / en / ar, 13 langues sous bêta, un seul langage par écran,
// aucun contenu religieux traduit automatiquement.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLib } from './load-lib.mjs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const { i18n, 'i18n-content/index': C } = await loadLib(['i18n', 'i18n-content/index'], 'lot211');

assert.deepEqual([...i18n.LAUNCH_LANGS], ['fr', 'en', 'ar']);
assert.deepEqual(i18n.launchLangs().map((l) => l.code), ['fr', 'en', 'ar']);
const beta = i18n.betaLangs().map((l) => l.code);
assert.equal(beta.length, 13);
assert.equal(beta.includes('fr') || beta.includes('en') || beta.includes('ar'), false);
assert.deepEqual(beta, ['de', 'de-CH', 'tr', 'ur', 'id', 'fa', 'ha', 'sw', 'es', 'it', 'pt', 'ff', 'wo']);

assert.equal(i18n.uiLangOf('fr'), 'fr');
assert.equal(i18n.uiLangOf('en'), 'en');
assert.equal(i18n.uiLangOf('ar'), 'ar');
assert.equal(i18n.uiLangOf('de'), 'de');
assert.equal(i18n.uiLangOf('tr'), 'fr');
assert.equal(i18n.uiLangOf('ur'), 'fr');
assert.equal(i18n.isRTL(i18n.uiLangOf('ur')), false);
assert.equal(i18n.isRTL('ar'), true);

for (const lang of ['tr', 'ur', 'id', 'fa', 'ha', 'sw', 'es', 'it', 'pt', 'ff', 'wo', 'de']) {
  assert.equal(C.contentLang(lang), lang === 'en' ? 'en' : 'fr');
}
assert.equal(C.contentLang('ar'), 'ar');
assert.equal(C.contentLang('en'), 'en');

const settings = read('src/app/settings.tsx');
const onboarding = read('src/app/onboarding.tsx');
assert.match(settings, /launchLangs/);
assert.match(settings, /betaLangs/);
assert.match(settings, /Bêta — aidez-nous à relire/);
assert.match(onboarding, /Bêta — aidez-nous à relire/);
assert.equal(settings.includes("School used for Fiqh"), false);
assert.match(read('src/lib/settings.tsx'), /uiLangOf/);
assert.match(read('src/lib/i18n-content/index.ts'), /l === 'en' \? 'en' : l === 'ar' \? 'ar' : 'fr'/);

console.log('test-lot211 OK');
