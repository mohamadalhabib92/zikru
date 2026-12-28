// Identité publique et confidentialité : pas d’adresse postale ni d’e-mail personnel
// dans les fichiers publics ; contact unique ; politique app = page web.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLib, policyHtml, PRIVACY_HTML_PATH } from './privacy-html.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const PUBLISHER = 'Mohamed El Habib Ba';
const CONTACT = 'contact@zikru.app';
const POSTAL = [/Chemin de la Suettaz/i, /1008\s*Prilly/i, /Suettaz\s*17/i];
const PERSONAL_MAIL = [
  /mohamadalhabib@live\.com/i,
  /@live\.com\b/i,
  /@gmail\.com\b/i,
  /@bluewin\.ch\b/i,
  /@bissabi\.ch\b/i,
  /info@bissabi\.ch/i,
  /bissabi_drinks/i,
];

const PUBLIC_ROOTS = ['src', 'public', 'store', 'fastlane'];
const PUBLIC_FILES = ['app.json', 'README.md', 'docs/store-privacy-alignment.md'];
const SKIP_DIR = new Set(['node_modules', '.git', 'dist', 'quran-sura', 'quran-tr', 'pdfjs']);
const TEXT_EXT = /\.(ts|tsx|js|mjs|json|html|md|txt)$/i;

/** L’ancienne adresse n’est tolérée que comme valeur à remplacer, jamais comme contact affiché. */
const DENYLIST_ALLOW = new Set(['src/lib/community/api.ts']);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIR.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (TEXT_EXT.test(name)) out.push(p);
  }
  return out;
}

const files = [
  ...PUBLIC_ROOTS.flatMap((d) => walk(join(root, d))),
  ...PUBLIC_FILES.map((f) => join(root, f)),
];

let ok = 0;
const test = async (n, f) => {
  await f();
  ok++;
  console.log('✓', n);
};

await test('aucune adresse postale privée ni e-mail personnel / Bissabi dans les fichiers publics', () => {
  for (const p of files) {
    const rel = relative(root, p);
    const s = readFileSync(p, 'utf8');
    for (const re of POSTAL) assert.equal(re.test(s), false, `${rel} : adresse postale (${re})`);
    for (const re of PERSONAL_MAIL) {
      if (!re.test(s)) continue;
      if (DENYLIST_ALLOW.has(rel) && /LEGACY_PERSONAL_CONTACT/.test(s) && s.includes(CONTACT)) continue;
      assert.fail(`${rel} : e-mail personnel ou mention Bissabi (${re})`);
    }
  }
});

await test('éditeur et contact public dans les fichiers légaux, confidentialité et assistance', () => {
  const must = [
    'src/lib/privacy-policy.ts',
    'src/app/about.tsx',
    'src/app/terms.tsx',
    'public/privacy/index.html',
    'public/support/index.html',
    'public/terms/index.html',
    'store/app-privacy-checklist.md',
    'store/ios-metadata.md',
    'README.md',
    'docs/store-privacy-alignment.md',
  ];
  for (const rel of must) {
    const s = read(rel);
    assert.ok(s.includes(PUBLISHER), `${rel} : nom de l’éditeur manquant`);
    assert.ok(s.includes(CONTACT), `${rel} : ${CONTACT} manquant`);
  }
  const policy = read('src/lib/privacy-policy.ts');
  assert.match(policy, /Mohamed El Habib Ba, Suisse/);
  assert.match(policy, /Mohamed El Habib Ba, Switzerland/);
  assert.match(policy, /Mohamed El Habib Ba، سويسرا/);
});

await test('politique app et page web identiques (source unique)', async () => {
  const html = readFileSync(PRIVACY_HTML_PATH, 'utf8');
  assert.equal(html, await policyHtml(), 'régénérer avec npm run privacy:html');
  const dir = await loadLib(['privacy', 'privacy-policy']);
  const { POLICY, CONTROLLER, PUBLIC_CONTACT, PUBLISHER_NAME } = await import(join(dir, 'privacy-policy.mjs'));
  assert.equal(PUBLISHER_NAME, PUBLISHER);
  assert.equal(PUBLIC_CONTACT, CONTACT);
  for (const lang of ['fr', 'en', 'ar']) {
    const blob = JSON.stringify(POLICY[lang]);
    assert.ok(blob.includes(CONTROLLER[lang]), `${lang} : responsable`);
    assert.ok(blob.includes(CONTACT), `${lang} : contact`);
    assert.ok(html.includes(CONTROLLER[lang]), `html ${lang} : responsable`);
    assert.ok(html.includes(CONTACT), `html ${lang} : contact`);
    for (const must of ['Open-Meteo', 'Anthropic', 'Supabase', 'LiveKit', 'api.alquran.cloud', 'everyayah.com', 'cdn.mp3quran.net', 'upload.wikimedia.org']) {
      assert.ok(blob.includes(must), `${lang} : ${must}`);
      assert.ok(html.includes(must), `html ${lang} : ${must}`);
    }
  }
});

await test('PrivacyInfo / manifeste Apple : suivi désactivé, types collectés déclarés', () => {
  const app = JSON.parse(read('app.json')).expo;
  assert.equal(app.ios.bundleIdentifier, 'com.vibecode.zikru-76mpdv');
  const m = app.ios.privacyManifests;
  assert.equal(m.NSPrivacyTracking, false);
  const types = m.NSPrivacyCollectedDataTypes.map((d) => d.NSPrivacyCollectedDataType);
  for (const t of [
    'NSPrivacyCollectedDataTypeEmailAddress',
    'NSPrivacyCollectedDataTypeName',
    'NSPrivacyCollectedDataTypeUserID',
    'NSPrivacyCollectedDataTypeCoarseLocation',
    'NSPrivacyCollectedDataTypeEmailsOrTextMessages',
    'NSPrivacyCollectedDataTypeOtherUserContent',
    'NSPrivacyCollectedDataTypeAudioData',
    'NSPrivacyCollectedDataTypePhotosorVideos',
    'NSPrivacyCollectedDataTypeSensitiveInfo',
  ]) {
    assert.ok(types.includes(t), `manifeste : ${t}`);
  }
  assert.ok(m.NSPrivacyCollectedDataTypes.every((d) => d.NSPrivacyCollectedDataTypeTracking === false));
});

console.log(`\n${ok} tests identité / confidentialité OK`);
