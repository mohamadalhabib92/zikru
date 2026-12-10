// Cartes 9:16 : langues FR/EN/AR, sens RTL, ratio, filigrane, troncature d’un verset long.
import assert from 'node:assert/strict';
import { loadLib } from './load-lib.mjs';

const { 'share-card': S } = await loadLib(['share-card'], 'share-card');

let ok = 0;
const test = (n, f) => {
  f();
  ok++;
  console.log('✓', n);
};

const BISMILLAH = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
const verse = {
  kind: 'verse',
  arabic: BISMILLAH,
  surahName: 'Al-Faatiha',
  surahNameAr: 'سُورَةُ ٱلْفَاتِحَةِ',
  surah: 1,
  ayah: 1,
  meaning: { fr: 'Au nom d’Allah, le Tout Miséricordieux, le Très Miséricordieux.', en: 'In the name of Allah, the Beneficent, the Merciful.', ar: 'بسم الله الرحمن الرحيم' },
  textCredit: 'Tanzil (CC BY 3.0)',
  translationCredit: { en: 'Marmaduke Pickthall — domaine public' },
};

test('ratio 9:16 exact, 1080×1920, sur les trois langues', () => {
  for (const lang of ['fr', 'en', 'ar']) {
    const m = S.buildShareCard(verse, lang, false);
    assert.equal(m.width, 1080);
    assert.equal(m.height, 1920);
    assert.equal(m.width * 16, m.height * 9);
    assert.equal(m.aspect, 9 / 16);
    assert.deepEqual(S.shareCardIssues(m), []);
  }
});

test('FR : verset, sens français, arabe RTL, carte LTR', () => {
  const m = S.buildShareCard(verse, 'fr');
  assert.equal(m.lang, 'fr');
  assert.equal(m.rtl, false);
  assert.equal(m.kicker, 'Verset');
  assert.equal(m.title, 'Al-Faatiha · 1:1');
  assert.equal(m.arabic.includes('بِسْمِ'), true);
  assert.equal(m.arabic.includes('ٱلرَّحْمَٰنِ'), true);
  assert.equal(m.latin.includes('Au nom d’Allah'), true);
  assert.equal(m.latin.includes('In the name'), false);
  assert.equal(m.blocks.find((b) => b.role === 'arabic').rtl, true);
  assert.equal(m.blocks.find((b) => b.role === 'latin').rtl, false);
  assert.equal(m.truncated, false);
  assert.equal(m.source.includes('Tanzil'), true);
  assert.equal(m.source.includes('Pickthall'), false);
});

test('EN : verset, sens anglais, crédit de traduction seulement si le sens est affiché', () => {
  const m = S.buildShareCard(verse, 'en');
  assert.equal(m.rtl, false);
  assert.equal(m.kicker, 'Verse');
  assert.equal(m.title, 'Al-Faatiha · 1:1');
  assert.equal(m.latin.includes('In the name of Allah'), true);
  assert.equal(m.latin.includes('Au nom'), false);
  assert.equal(m.source.includes('Pickthall'), true);
  assert.equal(m.source.includes('Text:'), true);
});

test('AR : carte RTL, nom de sourate arabe, pas de traduction (mise en page arabe seule)', () => {
  const m = S.buildShareCard(verse, 'ar');
  assert.equal(m.rtl, true);
  assert.equal(m.kicker, 'آية');
  assert.equal(m.title.includes('ٱلْفَاتِحَةِ'), true);
  assert.equal(m.title.includes('1:1'), true);
  assert.equal(m.latin, '');
  assert.equal(m.blocks.some((b) => b.role === 'latin'), false);
  assert.equal(m.blocks.find((b) => b.role === 'kicker').rtl, true);
  assert.equal(m.blocks.find((b) => b.role === 'title').rtl, true);
  assert.equal(m.source.includes('النص:'), true);
  assert.equal(m.source.includes('الترجمة'), false);
});

test('filigrane Zikru présent, sous le texte, une seule fois', () => {
  for (const lang of ['fr', 'en', 'ar']) {
    const m = S.buildShareCard(verse, lang, true);
    const marks = m.blocks.filter((b) => b.role === 'watermark');
    assert.equal(marks.length, 1);
    assert.equal(marks[0].text, 'Zikru');
    assert.equal(marks[0].opacity < 1, true);
    assert.equal(m.watermark, 'Zikru');
    assert.ok(marks[0].top >= m.contentBottom);
    assert.ok(marks[0].top >= S.SHARE_CONTENT_LIMIT);
    const svg = S.shareCardSvg(m);
    assert.match(svg, /width="1080"/);
    assert.match(svg, /height="1920"/);
    assert.match(svg, /viewBox="0 0 1080 1920"/);
    assert.match(svg, />Zikru</);
    assert.match(svg, /direction="rtl"/);
    assert.equal((svg.match(/>Zikru</g) ?? []).length, 1);
  }
});

test('verset long : taille bornée, ellipse, rien ne touche le filigrane', () => {
  const word = 'ٱلرَّحْمَٰنِ';
  const arabic = Array.from({ length: 140 }, () => word).join(' ');
  const m = S.buildShareCard({ kind: 'verse', arabic, surahName: 'Al-Baqara', surahNameAr: 'سُورَةُ البَقَرَةِ', surah: 2, ayah: 255, meaning: { fr: 'Un sens court.' } }, 'fr');
  assert.deepEqual(S.shareCardIssues(m), []);
  assert.equal(m.truncated, true);
  assert.ok(m.arabic.includes('…'));
  assert.ok(m.arabic.length < arabic.length);
  assert.ok(m.arabicFontSize >= S.SHARE_MIN_ARABIC);
  assert.ok(m.arabicFontSize <= S.SHARE_MAX_ARABIC);
  const svg = S.shareCardSvg(m);
  assert.match(svg, />Zikru</);
  assert.ok(!svg.includes(arabic));
});

test('mot sans espace : chaque ligne reste dans la largeur utile', () => {
  const arabic = 'ب'.repeat(2000);
  const m = S.buildShareCard({ kind: 'verse', arabic, surahName: 'Test', surah: 1, ayah: 1 }, 'en');
  assert.deepEqual(S.shareCardIssues(m), []);
  assert.equal(m.truncated, true);
  assert.ok(m.arabic.includes('…'));
});

test('dhikr FR/EN/AR : translittération, sens, mention à vérifier, pas de copie FR→EN', () => {
  const draft = S.dhikrCardDraft('Wird du matin', [
    { ar: 'سُبْحَانَ ٱللَّهِ', tr: 'Subḥāna-llāh', fr: 'Gloire à Allah.', en: 'Glory be to Allah.', unverified: true },
    { ar: 'ٱلْحَمْدُ لِلَّهِ', tr: 'Al-ḥamdu li-llāh', fr: 'Louange à Allah.' },
  ]);
  assert.equal(draft.meaning.en.includes('Gloire'), false);
  assert.equal(draft.meaning.en.includes('Glory'), true);
  assert.equal(draft.meaning.fr.includes('Louange'), true);
  assert.equal(draft.toReview, true);
  const fr = S.buildShareCard(draft, 'fr');
  const en = S.buildShareCard(draft, 'en');
  const ar = S.buildShareCard(draft, 'ar');
  assert.equal(fr.kicker, 'Dhikr');
  assert.equal(fr.rtl, false);
  assert.equal(fr.latin.includes('Subḥāna-llāh'), true);
  assert.equal(fr.latin.includes('Gloire à Allah'), true);
  assert.equal(fr.review, 'à vérifier');
  assert.equal(en.review, 'To be checked');
  assert.equal(en.latin.includes('Glory be to Allah'), true);
  assert.equal(en.latin.includes('Louange'), false);
  assert.equal(ar.rtl, true);
  assert.equal(ar.kicker, 'ذكر');
  assert.equal(ar.review, 'للمراجعة');
  assert.equal(ar.latin.includes('Subḥāna'), false);
  assert.equal(ar.blocks.find((b) => b.role === 'arabic').rtl, true);
  for (const m of [fr, en, ar]) assert.deepEqual(S.shareCardIssues(m), []);
});

test('iftar : jour, horaires, du‘a, style saisonnier, revue seulement en anglais', () => {
  const draft = {
    kind: 'iftar',
    arabic: 'ذَهَبَ الظَّمَأُ، وَابْتَلَّتِ الْعُرُوقُ',
    transliteration: 'Dhahaba-ẓ-ẓama’',
    meaning: { fr: 'La soif est partie.', en: 'The thirst has gone.' },
    source: 'Sunan Abi Dawud 2357',
    ramadanYear: 1448,
    ramadanDay: 15,
    iftarTime: '18:42',
    suhurTime: '05:12',
    personal: 'Qu’Allah accepte.',
    toReview: { en: true },
  };
  const fr = S.buildShareCard(draft, 'fr');
  const en = S.buildShareCard(draft, 'en');
  const ar = S.buildShareCard(draft, 'ar');
  assert.equal(fr.kicker, 'Iftar');
  assert.equal(fr.blocks.some((b) => b.text.includes('رمضان مبارك')), true);
  assert.equal(fr.title, 'Ramadan 1448 · jour 15');
  assert.equal(fr.times.includes('Iftar · 18:42'), true);
  assert.equal(fr.times.includes('Suhur · 05:12'), true);
  assert.equal(fr.personal, 'Qu’Allah accepte.');
  assert.equal(fr.latin.includes('La soif est partie'), true);
  assert.equal(fr.review, '');
  assert.equal(en.title, 'Ramadan 1448 · day 15');
  assert.equal(en.review, 'To be checked');
  assert.equal(en.latin.includes('The thirst has gone'), true);
  assert.equal(ar.title, 'رمضان 1448 · اليوم 15');
  assert.equal(ar.rtl, true);
  assert.equal(ar.times.includes('الإفطار · 18:42'), true);
  assert.equal(ar.times.includes('السحور · 05:12'), true);
  assert.equal(ar.latin.includes('La soif'), false);
  assert.equal(ar.latin.includes('Dhahaba'), false);
  assert.match(S.shareCardSvg(fr), /rotate\(45\)/);
  assert.doesNotMatch(S.shareCardSvg(S.buildShareCard(verse, 'fr')), /rotate\(45\)/);
  for (const m of [fr, en, ar]) {
    assert.deepEqual(S.shareCardIssues(m), []);
    assert.equal(m.watermark, 'Zikru');
  }
});

test('licence non vérifiée : le sens du verset n’entre pas dans la carte', () => {
  assert.deepEqual(S.verseMeaning('sens', 'fr.hamidullah', false), {});
  assert.deepEqual(S.verseMeaning('In the name', 'en.pickthall', true), {});
  assert.deepEqual(S.verseMeaning('In the name', 'qf:20', true), {});
  assert.deepEqual(S.verseMeaning('  ', 'qf:19', true), {});
  const bare = S.buildShareCard({ ...verse, meaning: S.verseMeaning('Au nom', 'fr.hamidullah', false) }, 'fr');
  assert.equal(bare.latin, '');
  assert.equal(S.cardLangOf('de'), 'fr');
  assert.equal(S.cardLangOf('en'), 'en');
  assert.equal(S.cardLangOf('ar'), 'ar');
});

test('texte de repli (tv, Android) reprend le filigrane sans inventer de sens', () => {
  const m = S.buildShareCard(verse, 'ar');
  const plain = S.shareCardPlainText(m);
  assert.equal(plain.includes('Zikru'), true);
  assert.equal(plain.includes('Au nom'), false);
  assert.equal(plain.includes('بِسْمِ'), true);
  assert.equal(plain.includes('ٱلرَّحِيمِ'), true);
});

console.log(`share-card : ${ok} tests`);
