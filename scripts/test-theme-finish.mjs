// Thème « Nuits de Ramadan » : enregistrement, compatibilité des réglages, suggestion sans écrasement, repli accessibilité.
import assert from 'node:assert/strict';
import { loadLib } from './load-lib.mjs';

const { 'theme-finish': T, 'ui-cat/en': EN, 'ui-cat/ar': AR, 'ui-cat/de': DE } = await loadLib(
  ['theme-finish', 'ui-cat/en', 'ui-cat/ar', 'ui-cat/de'],
  'theme-finish',
);

assert.deepEqual([...T.THEME_FINISHES], ['classic', 'verre', 'verre-or', 'nuits']);
assert.equal(T.NUIT_FINISH, 'nuits');
assert.equal(T.THEME_FINISHES.includes('nuits'), true);
assert.deepEqual([...T.PREMIUM_FINISHES], ['verre', 'verre-or']);
assert.equal(T.finishNeedsPremium('nuits'), false);
assert.equal(T.finishNeedsPremium('verre'), true);
assert.equal(T.finishNeedsPremium('verre-or'), true);
assert.equal(T.finishNeedsPremium('classic'), false);

// Anciens réglages : absent, nul, inconnu → classique. verre / verre-or / nuits restent.
assert.equal(T.coerceThemeFinish(undefined), 'classic');
assert.equal(T.coerceThemeFinish(null), 'classic');
assert.equal(T.coerceThemeFinish(''), 'classic');
assert.equal(T.coerceThemeFinish('inconnu'), 'classic');
assert.equal(T.coerceThemeFinish('legacy-finish'), 'classic');
assert.equal(T.readStoredFinish(undefined), 'classic');
assert.equal(T.readStoredFinish({}), 'classic');
assert.equal(T.readStoredFinish({ themeFinish: 'verre' }), 'verre');
assert.equal(T.readStoredFinish({ themeFinish: 'verre-or' }), 'verre-or');
assert.equal(T.readStoredFinish({ themeFinish: 'nuits' }), 'nuits');
assert.equal(T.readStoredFinish({ themeFinish: 'classic', lang: 'ar' }), 'classic');

// Le droit Premium manque : Verre s’affiche en classique, la valeur enregistrée ne change pas.
const savedVerre = { themeFinish: 'verre', lang: 'fr' };
assert.equal(T.paintFinish(T.readStoredFinish(savedVerre), false), 'classic');
assert.equal(savedVerre.themeFinish, 'verre');
assert.equal(T.paintFinish('verre', true), 'verre');
assert.equal(T.paintFinish('verre-or', false), 'classic');
assert.equal(T.paintFinish('nuits', false), 'nuits');
assert.equal(T.paintFinish('nuits', true), 'nuits');
assert.equal(T.paintFinish('classic', false), 'classic');

// Suggestion pendant le Ramadan : surlignage seulement. Le choix explicite reste.
const explicit = { themeFinish: 'classic', landscape: 'none' };
assert.equal(T.seasonalHighlight(true, explicit.themeFinish), true);
assert.equal(explicit.themeFinish, 'classic');
assert.equal(T.seasonalHighlight(true, 'verre'), true);
assert.equal(T.seasonalHighlight(true, 'verre-or'), true);
assert.equal(T.seasonalHighlight(true, 'nuits'), false);
assert.equal(T.seasonalHighlight(false, undefined), false);
assert.equal(T.seasonalHighlight(false, 'classic'), false);
assert.equal(T.seasonalHighlight(true, undefined), true);
assert.equal(T.readStoredFinish(explicit), 'classic');

// Réduire la transparence / montre : pas de flou, intensité 0. Réduire les animations : pas de mouvement.
const solid = T.resolveVisualTier(true, false, { watch: false, tv: false });
assert.equal(solid.blur, false);
assert.equal(solid.motion, true);
assert.equal(solid.tier, 'solid');
assert.equal(solid.intensity, 0);
const watch = T.resolveVisualTier(false, false, { watch: true, tv: false });
assert.equal(watch.blur, false);
assert.equal(watch.intensity, 0);
const still = T.resolveVisualTier(false, true, { watch: false, tv: false });
assert.equal(still.blur, true);
assert.equal(still.motion, false);
assert.equal(still.tier, 'full');
const tv = T.resolveVisualTier(false, false, { watch: false, tv: true });
assert.equal(tv.tier, 'lite');
assert.equal(tv.intensity, 18);
assert.equal(tv.blur, true);

for (const finish of T.THEME_FINISHES) {
  for (const scheme of ['light', 'dark']) {
    const wash = T.washOf(finish, scheme);
    assert.ok(T.washAlpha(wash) >= 0.88, `${finish} ${scheme} voile ${wash}`);
  }
}

const banned = /bague|smart ring/i;
for (const [fr, row] of Object.entries(T.SEASONAL_UI)) {
  assert.equal(banned.test(fr), false, fr);
  for (const lang of ['en', 'ar', 'de', 'it']) {
    assert.ok(row[lang] && row[lang].trim(), `${lang} vide pour ${fr}`);
    assert.equal(banned.test(row[lang]), false, row[lang]);
    assert.equal(T.seasonalUi(fr, lang), row[lang]);
  }
  assert.equal(EN.CAT[fr], row.en, 'catalogue en ' + fr);
  assert.equal(AR.CAT[fr], row.ar, 'catalogue ar ' + fr);
  assert.equal(DE.CAT[fr], row.de, 'catalogue de ' + fr);
  assert.ok(/[\u0600-\u06FF]/.test(row.ar), 'arabe ' + fr);
}
assert.equal(T.seasonalUi('Nuits de Ramadan', 'en'), 'Ramadan Nights');
assert.equal(T.seasonalUi('Nuits de Ramadan', 'ar'), 'ليالي رمضان');
assert.equal(T.seasonalUi('Nuits de Ramadan', 'it'), 'Notti di Ramadan');
assert.equal(T.seasonalUi('Nuits de Ramadan', 'de'), 'Ramadan-Nächte');
assert.equal(T.seasonalUi('Nuits de Ramadan', 'fr'), null);

// Le chrome du lecteur ne passe au verre que si l’encre tient AA sur le fond plein.
const contrast = (a, b) => {
  const lum = (hex) => {
    const h = hex.replace('#', '');
    const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
assert.equal(T.readerChromeGlass('#F6F1E6', '#C3CEDF', '#10182B', true, contrast), true);
assert.equal(T.readerChromeGlass('#3A2E1C', '#76664A', '#10182B', true, contrast), false);
assert.equal(T.readerChromeGlass('#F6F1E6', '#C3CEDF', '#10182B', false, contrast), false);

console.log('test-theme-finish OK : nuits enregistré, réglages anciens intacts, suggestion sans écrasement, repli plein AA.');
