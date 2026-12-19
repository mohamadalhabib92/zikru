// Correctifs de lancement : copies sans bague, boutons, traductions store, accès gratuit / Premium.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLib } from './load-lib.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const product = /ZKR-R1|bague|anneau de dhikr|\banello\b|smart ring|Zikr Ring|anillo|cincin|yüzük|انگوٹھی|انگشتر|zikr-ring|anel de dhikr/i;

function stringLiterals(src) {
  const out = [];
  const re = /'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g;
  for (const m of src.matchAll(re)) out.push(m[0].slice(1, -1));
  return out;
}

const copyFiles = ['app.json', 'locales/fr.json', 'locales/en.json', 'locales/ar.json', 'src/lib/ble/messages.ts'];
for (const name of readdirSync(join(root, 'src/lib/ui-cat'))) {
  if (name.endsWith('.ts')) copyFiles.push(`src/lib/ui-cat/${name}`);
}
for (const rel of copyFiles) {
  for (const lit of stringLiterals(read(rel))) {
    assert.equal(product.test(lit), false, `${rel}: ${lit.slice(0, 120)}`);
  }
}
const foreignBrand = /Bissabi|بيسّابي/i;
const brandFiles = [...copyFiles, 'src/lib/community/api.ts', 'src/components/community/classes.tsx', 'src/components/lesson/shared-reading.tsx'];
for (const name of readdirSync(join(root, 'i18n')).filter((x) => x.endsWith('.tsv'))) brandFiles.push(`i18n/${name}`);
for (const name of readdirSync(join(root, 'i18n/de')).filter((x) => x.endsWith('.tsv'))) brandFiles.push(`i18n/de/${name}`);
for (const rel of brandFiles) {
  assert.equal(foreignBrand.test(read(rel)), false, `${rel}: mention Bissabi visible`);
}

const app = read('app.json');
assert.match(app, /Zikru utilise le Bluetooth pour se connecter à des compteurs de dhikr compatibles\./);
assert.doesNotMatch(app, /anneau|bague|Ring|ZKR-R1/);
assert.match(read('locales/en.json'), /Zikru uses Bluetooth to connect to compatible dhikr counters\./);

const core = read('src/lib/ble/core.ts');
assert.match(core, /label: 'Compteur tasbih BSTWSH/);
assert.match(core, /label: 'Compteur iQibla/);
assert.doesNotMatch(core, /label: 'Anneau|label: 'iQibla Zikr Ring|zikr-ring/);

const { 'button-metrics': Btn } = await loadLib(['button-metrics'], 'btn');
assert.equal(Btn.BUTTON_MIN_HEIGHT, 44);
assert.equal(Btn.BUTTON_LABEL_LINES, 2);
assert.deepEqual(Btn.buttonLabelProps(), { numberOfLines: 2, adjustsFontSizeToFit: false });
const kit = read('src/ui/kit.tsx');
assert.match(kit, /numberOfLines=\{BUTTON_LABEL_LINES\}/);
assert.match(kit, /adjustsFontSizeToFit=\{false\}/);
assert.match(kit, /BUTTON_MIN_HEIGHT/);
assert.doesNotMatch(kit, /adjustsFontSizeToFit=\{true\}/);

const { 'release-content': G, 'qf-catalog': C, 'quran-licenses': Lic, 'hifz-access': H, 'premium-logic': P, 'ble/core': Ble } = await loadLib(
  ['release-content', 'qf-catalog', 'quran-licenses', 'hifz-access', 'premium-logic', 'ble/core'],
  'launch',
);

for (const lang of ['it', 'ru', 'ms', 'kk', 'sd', 'ko']) {
  const row = C.QF_LANGUAGE_DEFAULTS.find((x) => x.lang === lang);
  assert.equal(row.pending, true, lang);
  assert.equal(G.editionFetchAllowed(`qf:${row.id}`, true), false, `store ${lang}`);
  assert.equal(G.editionFetchAllowed(`qf:${row.id}`, false), true, `dev ${lang}`);
  assert.equal(C.translationChoices(lang, true).length, 0, lang);
  assert.ok(C.translationChoices(lang, false).length > 0, lang);
  assert.equal(Lic.editionFor(lang, true).id, 'qf:none', lang);
  assert.equal(Lic.editionFor(lang, false).id, `qf:${row.id}`, lang);
}
assert.equal(G.editionFetchAllowed('qf:20', true), true, 'anglais autorisé');
assert.equal(G.editionFetchAllowed('qf:779', true), true, 'français autorisé');
assert.equal(Lic.editionFor('fr', true).id, 'qf:779');
assert.equal(Lic.editionFor('en', true).id, 'qf:20');

assert.equal(P.PREMIUM_ANNUAL_ID, 'ch.mohamadba.zikru.premium.annual');
assert.equal(P.PREMIUM_LIFETIME_ID, 'ch.mohamadba.zikru.premium.lifetime');
const pay = read('src/app/premium.tsx') + read('src/components/premium/paywall.tsx') + read('src/lib/premium-logic.ts');
assert.doesNotMatch(pay, /CHF\s*12|CHF\s*29|12\s*CHF|29\s*CHF/);
assert.doesNotMatch(read('src/app/premium.tsx') + read('src/components/premium/paywall.tsx'), /Mauritanie|Mauritania|موريتانيا/);
assert.match(read('src/app/premium.tsx'), /prices\.annual/);
assert.match(read('src/app/premium.tsx'), /prices\.lifetime/);
for (let s = 1; s <= 114; s++) {
  assert.equal(H.canMemorizeSurah(s, false), s === 1 || s >= 78, `sourate ${s}`);
  assert.equal(H.canMemorizeSurah(s, true), true, `premium ${s}`);
}
assert.match(read('src/lib/tv.ts'), /quran: \{ premium: false \}/);

const hid = [{ service: Ble.normUuid('1812'), uuid: '2a4d', notify: true }];
assert.equal(Ble.counterReadBlock(hid), 'hid');
assert.equal(Ble.PUBLISHED_ZKR_NOTIFY_UUIDS.length, 0);
const draft = [{ service: Ble.ZKR_R1_SERVICE, uuid: 'a5480101-5630-4ce8-b243-aab253eadd56', notify: true }];
assert.equal(Ble.counterReadBlock(draft), 'draft');
const bstwsh = [{ service: Ble.normUuid('ae30'), uuid: Ble.normUuid('ae02'), notify: true }];
assert.equal(Ble.counterReadBlock(bstwsh), null);
assert.equal(Ble.candidateChars(draft).length, 0, 'aucune caractéristique inventée n’est abonnée');

console.log('test-launch-fixes OK');
