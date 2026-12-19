// CI i18n : échoue si l'anglais ou l'arabe manque une clé du français, ou si un écran couvert
// contient une chaîne française codée en dur absente du catalogue (i18n/*.tsv → src/lib/ui-strings.ts).
// Usage : node scripts/test-i18n.mjs [--list]   (--list : affiche les chaînes manquantes)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLib } from './load-lib.mjs';
import { extractDeep, walk } from './i18n-scan.mjs';

const { i18n, 'ui-cat/en': UEN, 'ui-cat/ar': UAR, 'ui-cat/de': UDE, 'ui-strings-bien-etre': UBE, 'ui-strings-ramadan': URA, 'ui-strings-chat': UCH, 'ui-strings-call': UCA, 'ui-strings-premium': UPR, 'ui-strings-web': UWEB, 'ui-strings-about': UAB, 'ui-strings-download': UDL, 'ui-strings-shop': USH, 'ui-strings-official': UOF } = await loadLib(
  ['i18n', 'ui-cat/en', 'ui-cat/ar', 'ui-cat/de', 'ui-strings-bien-etre', 'ui-strings-ramadan', 'ui-strings-chat', 'ui-strings-call', 'ui-strings-premium', 'ui-strings-web', 'ui-strings-about', 'ui-strings-download', 'ui-strings-shop', 'ui-strings-official'],
  'i18n',
);
// Catalogue principal reconstitué [en, ar, de] (un fichier par langue depuis la passe 6).
const U = { UI_STRINGS: Object.fromEntries(Object.keys(UEN.CAT).map((k) => [k, [UEN.CAT[k], UAR.CAT[k], UDE.CAT[k] ?? '']])) };
for (const k of Object.keys(UAR.CAT)) assert.ok(k in UEN.CAT, 'catalogue ar : clé absente en anglais « ' + k + ' »');
const AR = /[\u0600-\u06FF]/;
const norm = (s) => s.replace(/\s+/g, ' ').trim();

// 1) Dictionnaires typés : parité en/ar vs fr, valeurs non vides, arabe en écriture arabe.
const fr = i18n.DICTS.fr;
const miss = { en: [], ar: [] };
for (const l of ['en', 'ar']) {
  const d = i18n.DICTS[l];
  for (const k of Object.keys(fr)) {
    const v = d[k];
    if (typeof fr[k] !== 'string') continue;
    if (typeof v !== 'string' || !v.trim()) miss[l].push(k);
    else if (l === 'ar' && fr[k].trim() && /[A-Za-zÀ-ÿ]{3}/.test(fr[k]) && !AR.test(v)) miss[l].push(k + ' (pas d’arabe)');
  }
  for (const k of Object.keys(d)) if (!(k in fr)) miss[l].push(k + ' (clé inconnue en fr)');
}
assert.deepEqual(miss.en, [], 'clés en manquantes : ' + miss.en.join(', '));
assert.deepEqual(miss.ar, [], 'clés ar manquantes : ' + miss.ar.join(', '));
// Libellé visible de la bibliothèque audio. Les clés songs / sec_songs et le stockage « songs » ne bougent pas.
assert.equal(fr.songs, 'Musique spirituelle');
assert.equal(fr.sec_songs, 'MUSIQUE SPIRITUELLE');
assert.equal(i18n.DICTS.en.songs, 'Spiritual music');
assert.equal(i18n.DICTS.en.sec_songs, 'SPIRITUAL MUSIC');
assert.equal(i18n.DICTS.ar.songs, 'موسيقى روحية');
assert.equal(i18n.DICTS.ar.sec_songs, 'موسيقى روحية');
assert.equal(i18n.DICTS.de.songs, 'Geistliche Musik');
assert.equal(i18n.DICTS['de-CH'].songs, 'Geistliche Musik');
const banned = /soufi|sufi|صوف|tasaufi|suuf/i;
for (const code of Object.keys(i18n.DICTS)) {
  const d = i18n.DICTS[code];
  assert.equal(banned.test(d.songs), false, code + ' songs');
  assert.equal(banned.test(d.sec_songs), false, code + ' sec_songs');
}
assert.equal('songs' in fr && 'sec_songs' in fr, true);

// 2) Catalogue : chaque entrée a en + ar (arabe en écriture arabe), mêmes variables {…}.
const CAT = { ...UBE.UI_STRINGS_BIEN_ETRE, ...URA.UI_STRINGS_RAMADAN, ...UCH.UI_STRINGS_CHAT, ...UCA.UI_STRINGS_CALL, ...U.UI_STRINGS, ...UPR.UI_STRINGS_PREMIUM, ...UWEB.UI_STRINGS_WEB, ...UAB.UI_STRINGS_ABOUT, ...UDL.UI_STRINGS_DOWNLOAD, ...USH.UI_STRINGS_SHOP, ...UOF.UI_STRINGS_OFFICIAL };
let deN = 0;
const vars = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
for (const [k, [en, ar, de]] of Object.entries(CAT)) {
  assert.ok(en && en.trim(), 'catalogue : en vide pour « ' + k + ' »');
  assert.ok(ar && AR.test(ar), 'catalogue : ar sans arabe pour « ' + k + ' »');
  if (de) {
    deN++;
    assert.equal(vars(de), vars(k), 'catalogue de : variables {…} différentes pour « ' + k + ' »');
    assert.ok(AR.test(k) || !AR.test(de), 'catalogue de : écriture arabe (absente du français) dans la traduction allemande de « ' + k + ' »');
  }
}
// Allemand : couverture rapportée (non bloquante sauf régression sous le seuil), toujours signalée « non relue ».
const deCov = Math.round((deN / Object.keys(CAT).length) * 1000) / 10;
const DE_MIN = Number(process.env.ZIKRU_DE_MIN ?? 99);
assert.ok(deCov >= DE_MIN, `allemand : couverture ${deCov} % < seuil ${DE_MIN} %`);
const deLang = i18n.LANGS.find((l) => l.code === 'de');
const deChLang = i18n.LANGS.find((l) => l.code === 'de-CH');
assert.ok(deLang?.review && deChLang?.review, 'de / de-CH doivent rester signalés « traduction non relue » (LANGS.review)');

// 3) Écrans couverts (P5) : toute chaîne française doit être au catalogue (ou dans i18n/keep.txt).
const KEEP = new Set(readFileSync(new URL('../i18n/keep.txt', import.meta.url), 'utf8').split('\n').map(norm).filter((x) => x && !x.startsWith('#')));
const REQUIRED = readFileSync(new URL('../i18n/required.txt', import.meta.url), 'utf8').split('\n').map((x) => x.trim()).filter((x) => x && !x.startsWith('#'));
const known = (s) => KEEP.has(s) || s in CAT;
const all = [...walk('src/app'), ...walk('src/components'), ...walk('src/ui')];
const bad = [];
let tot = 0, ok = 0;
for (const f of all) {
  for (const x of extractDeep(f)) {
    const s = norm(x.s);
    const good = x.tpl ? KEEP.has(s) : known(s);
    tot++;
    if (good) ok++;
    if (REQUIRED.includes(f) && !good && !(x.tpl && x.wrapped)) bad.push(`${f}:${x.line}  ${x.tpl ? '[gabarit → L()] ' : ''}${s}`);
  }
}
const dictN = Object.keys(fr).length;
console.log(`i18n : dictionnaires en/ar ${dictN}/${dictN} clés · catalogue ${Object.keys(CAT).length} chaînes · chaînes d’interface traduites ${ok}/${tot} (${Math.round((ok / tot) * 100)} %) · écrans couverts ${REQUIRED.length} · allemand (non relu) ${deN}/${Object.keys(CAT).length} (${deCov} %)`);
if (process.argv.includes('--list')) console.log(bad.join('\n'));
assert.equal(bad.length, 0, `${bad.length} chaîne(s) française(s) non traduite(s) dans les écrans couverts :\n` + bad.slice(0, 40).join('\n'));

// Mission Mauritanie : À propos, descriptions et Boutique seulement, jamais l’écran d’achat.
const aboutSrc = readFileSync(new URL('../src/app/about.tsx', import.meta.url), 'utf8');
const aboutKeys = Object.keys(UAB.UI_STRINGS_ABOUT);
assert.ok(aboutKeys.length >= 7);
for (const k of aboutKeys) {
  assert.equal(typeof UAB.UI_STRINGS_ABOUT_IT[k], 'string');
  assert.ok(UAB.UI_STRINGS_ABOUT_IT[k].trim(), 'italien vide');
}
const missionFr = aboutKeys.find((k) => k.includes('Mauritanie'));
const donationFr = aboutKeys.find((k) => k.includes('ne collecte pas de dons'));
assert.ok(missionFr && donationFr);
assert.ok(aboutSrc.includes(missionFr), 'À propos : mission absente de l’écran');
assert.ok(aboutSrc.includes(donationFr), 'À propos : dons absents de l’écran');
assert.match(aboutSrc, /12 CHF par an/);
assert.match(aboutSrc, /29 CHF à vie/);
assert.doesNotMatch(aboutSrc, /sans abonnement/);
assert.doesNotMatch(JSON.stringify(UAB.UI_STRINGS_ABOUT), /sans abonnement|no subscriptions|بلا اشتراكات/);
assert.equal(
  UAB.UI_STRINGS_ABOUT[missionFr][0],
  'Zikru is an independent project, with no ads. A portion of the revenues goes toward creating water boreholes and Islamic education centers in Mauritania.',
);
assert.equal(
  UAB.UI_STRINGS_ABOUT[missionFr][1],
  'زِكرو مشروع مستقل، بلا إعلانات. يُخصَّص جزء من العائدات لإنشاء آبار مياه ومراكز للتعليم الإسلامي في موريتانيا.',
);
assert.match(readFileSync(new URL('../src/app/(tabs)/boutique.tsx', import.meta.url), 'utf8'), /Une partie des revenus sert à créer des forages d’eau et des centres d’éducation islamique en Mauritanie/);
assert.match(readFileSync(new URL('../src/app/(tabs)/boutique.tsx', import.meta.url), 'utf8'), /SHOP_URL/);
assert.equal(USH.SHOP_URL, 'https://zikru.app');
assert.doesNotMatch(readFileSync(new URL('../src/app/(tabs)/boutique.tsx', import.meta.url), 'utf8'), /bague/i);
assert.equal(
  UAB.UI_STRINGS_ABOUT[donationFr][0],
  'Zikru does not collect donations: the annual Premium subscription or the lifetime purchase pays for the app and its development.',
);
assert.equal(
  UAB.UI_STRINGS_ABOUT[donationFr][1],
  'زِكرو لا يجمع التبرعات: الاشتراك السنوي أو الشراء مدى الحياة لبريميوم يغطي التطبيق وتطويره.',
);
assert.match(aboutSrc, /https:\/\/mohamadalhabib92\.github\.io\/zikru\/privacy\/|PRIVACY_URL/);
assert.match(readFileSync(new URL('../src/lib/legal-links.ts', import.meta.url), 'utf8'), /https:\/\/mohamadalhabib92\.github\.io\/zikru\/privacy\//);
assert.match(readFileSync(new URL('../src/lib/legal-links.ts', import.meta.url), 'utf8'), /https:\/\/mohamadalhabib92\.github\.io\/zikru\/support\//);
assert.match(readFileSync(new URL('../src/lib/legal-links.ts', import.meta.url), 'utf8'), /https:\/\/mohamadalhabib92\.github\.io\/zikru\/terms\//);
assert.match(readFileSync(new URL('../src/app/about.tsx', import.meta.url), 'utf8'), /router\.push\('\/terms'\)/);
const paywall = readFileSync(new URL('../src/app/premium.tsx', import.meta.url), 'utf8') + readFileSync(new URL('../src/components/premium/paywall.tsx', import.meta.url), 'utf8');
assert.doesNotMatch(paywall, /Mauritanie|Mauritania|موريتانيا|Mauretanien|Mauritania/);
assert.match(readFileSync(new URL('../src/app/(tabs)/more.tsx', import.meta.url), 'utf8'), /href: '\/about'/);
const STORE_LINE = {
  'fr-FR': 'Une partie des revenus sert à créer des forages d’eau et des centres d’éducation islamique en Mauritanie.',
  'en-GB': 'A portion of the revenues goes toward creating water boreholes and Islamic education centers in Mauritania.',
  'ar-SA': 'يُخصَّص جزء من العائدات لإنشاء آبار مياه ومراكز للتعليم الإسلامي في موريتانيا.',
  'de-DE': 'Ein Teil der Einnahmen dient dazu, Wasserbohrungen und islamische Bildungszentren in Mauretanien zu schaffen.',
  it: 'Una parte dei ricavi serve a creare pozzi d’acqua e centri di educazione islamica in Mauritania.',
};
for (const [loc, line] of Object.entries(STORE_LINE)) {
  const t = readFileSync(new URL(`../fastlane/metadata/${loc}/description.txt`, import.meta.url), 'utf8');
  assert.ok(t.length <= 4000, `${loc} description ${t.length} > 4000`);
  assert.equal(t.trim().split('\n').at(-1), line, loc);
  assert.doesNotMatch(t, /bague|smart ring|تبرعات|donations|Spenden|donazioni/i);
}
const { l10n } = await loadLib(['l10n'], 'about-mission');
l10n.registerUiStrings(UAB.UI_STRINGS_ABOUT);
l10n.registerUiIt(UAB.UI_STRINGS_ABOUT_IT);
for (const k of aboutKeys) {
  const [en, ar, de] = UAB.UI_STRINGS_ABOUT[k];
  assert.equal(l10n.L(k, undefined, 'fr'), k);
  assert.equal(l10n.L(k, undefined, 'en'), en);
  assert.equal(l10n.L(k, undefined, 'ar'), ar);
  assert.equal(l10n.L(k, undefined, 'de'), de);
  assert.equal(l10n.L(k, undefined, 'de-CH'), de.replace(/ß/g, 'ss'));
  assert.equal(l10n.L(k, undefined, 'it'), UAB.UI_STRINGS_ABOUT_IT[k]);
}
console.log('test-i18n OK');
