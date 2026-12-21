// Échelle lecteur : Mushaf grand écran, Aa proportionnel, réglages persistés inchangés.
import assert from 'node:assert/strict';
import { loadLib } from './load-lib.mjs';

const { 'reader-scale': S, 'reader-prefs': P } = await loadLib(['reader-scale', 'reader-prefs'], 'reader-scale');

let ok = 0;
const test = (n, f) => {
  f();
  ok++;
  console.log('✓', n);
};

test('iPhone 390×844 : échelle 1, tailles Aa inchangées', () => {
  assert.equal(S.readerViewportScale(390, 844), 1);
  assert.equal(S.scaledReaderPx(28, 390, 844), 28);
  assert.equal(S.scaledReaderPx(15, 390, 844), 15);
  assert.equal(S.mushafBodySize(28, 390, 844), Math.max(20, Math.round(28 * 0.86)));
});

test('iPhone paysage 844×390 : pas d’agrandissement téléphone', () => {
  assert.equal(S.readerViewportScale(844, 390), 1);
  const frame = S.mushafFrame({ width: 844, height: 390, spread: false });
  assert.equal(frame.phone, true);
  assert.equal(frame.pageWidth, 844);
});

test('petit téléphone 320×568 reste à l’échelle 1', () => {
  assert.equal(S.readerViewportScale(320, 568), 1);
});

test('bureau 1920×1080 et 1440×900 : Aa plus grand que le téléphone', () => {
  const d1920 = S.readerViewportScale(1920, 1080);
  const d1440 = S.readerViewportScale(1440, 900);
  assert.ok(d1920 > 1.4, `1920 scale ${d1920}`);
  assert.ok(d1440 > 1.25, `1440 scale ${d1440}`);
  assert.ok(S.scaledReaderPx(28, 1920, 1080) > 28);
  assert.ok(S.scaledReaderPx(15, 1920, 1080) > 15);
});

test('chaque cran Aa reste proportionnel à l’écran', () => {
  for (const [w, h] of [
    [390, 844],
    [768, 1024],
    [1440, 900],
    [1920, 1080],
    [3840, 2160],
  ]) {
    const a = S.scaledReaderPx(28, w, h);
    const b = S.scaledReaderPx(32, w, h);
    const c = S.scaledReaderPx(20, w, h);
    assert.ok(b > a, `${w}x${h} 32>28`);
    assert.ok(a > c, `${w}x${h} 28>20`);
    assert.ok(Math.abs(b / a - 32 / 28) < 0.08, `${w}x${h} ratio ${b / a}`);
  }
});

test('TV 3840×2160 : échelle plafonnée', () => {
  const tv = S.readerViewportScale(3840, 2160);
  assert.ok(tv <= S.READER_SCALE_MAX);
  assert.ok(tv >= 2);
});

test('Mushaf téléphone : pleine largeur, pas de carte 760 px', () => {
  const frame = S.mushafFrame({ width: 390, height: 700, spread: false });
  assert.equal(frame.phone, true);
  assert.equal(frame.spread, false);
  assert.equal(frame.pageWidth, 390);
  assert.equal(frame.pageHeight, 700);
});

test('Mushaf 1920×1080 : la page remplit ~80–90 % de la hauteur utile', () => {
  const height = 980;
  const frame = S.mushafFrame({ width: 1920, height, spread: false });
  assert.equal(frame.phone, false);
  assert.equal(frame.spread, false);
  assert.ok(frame.pageWidth > 480, `largeur ${frame.pageWidth} trop étroite pour un grand écran`);
  const usable = height - frame.bottomReserve;
  const ratio = frame.pageHeight / usable;
  assert.ok(ratio >= 0.8 && ratio <= 0.92, `hauteur relative ${ratio}`);
  assert.ok(frame.pageHeight + frame.bottomReserve <= height + 1, 'pas de chevauchement avec la barre audio');
  assert.ok(frame.pageHeight > 700, `hauteur ${frame.pageHeight} doit remplir l’écran`);
  assert.ok(frame.pageWidth / frame.pageHeight > 0.55 && frame.pageWidth / frame.pageHeight < 0.82, 'proportions Mushaf');
  assert.ok(S.mushafBodySize(28, 1920, height, frame) > S.mushafBodySize(28, 390, 700));
  const spread = S.mushafFrame({ width: 1920, height, spread: true });
  assert.equal(spread.spread, true);
  assert.ok(spread.pageWidth * 2 + spread.gap > 1000, 'la double page utilise la largeur');
});

test('Mushaf 1440×900 : même logique de remplissage', () => {
  const frame = S.mushafFrame({ width: 1440, height: 820, spread: false });
  assert.ok(frame.pageWidth > 420);
  assert.ok(frame.pageHeight > 560);
  const usable = 820 - frame.bottomReserve;
  const ratio = frame.pageHeight / usable;
  assert.ok(ratio >= 0.8 && ratio <= 0.92, `hauteur relative ${ratio}`);
});

test('double page seulement si la largeur le permet', () => {
  assert.equal(S.mushafSpreadAvailable(390, 844), false);
  assert.equal(S.mushafSpreadAvailable(1024, 768), false);
  assert.equal(S.mushafSpreadAvailable(1440, 900), true);
  assert.equal(S.mushafSpreadAvailable(1920, 1080), true);
  const off = S.mushafFrame({ width: 1920, height: 980, spread: false });
  const on = S.mushafFrame({ width: 1920, height: 980, spread: true });
  assert.equal(off.spread, false);
  assert.equal(on.spread, true);
  assert.ok(on.pageWidth * 2 + on.gap <= 1920);
  const forced = S.mushafFrame({ width: 800, height: 900, spread: true });
  assert.equal(forced.spread, false, 'pas de double page trop étroite');
});

test('pages de double Mushaf : impair à droite', () => {
  assert.deepEqual(S.mushafSpreadPages(1), { left: null, right: 1 });
  assert.deepEqual(S.mushafSpreadPages(2), { left: 2, right: 3 });
  assert.deepEqual(S.mushafSpreadPages(359), { left: 358, right: 359 });
  assert.deepEqual(S.mushafSpreadPages(604), { left: 604, right: null });
});

test('colonne sourate grandit avec l’écran, téléphone inchangé', () => {
  assert.equal(S.readerColumnMax(390, 844), 390);
  assert.ok(S.readerColumnMax(1920, 1080) > 820);
  assert.ok(S.readerColumnMax(1920, 1080) <= 1920);
});

test('réglages persistés : arSize / trSize / thème / last conservés', () => {
  const stored = {
    arSize: 32,
    trSize: 18,
    lineH: 2.5,
    theme: 'night',
    showTr: false,
    reciter: 'alafasy',
    nurani: true,
  };
  const merged = P.mergeReaderPrefs(stored);
  assert.equal(merged.arSize, 32);
  assert.equal(merged.trSize, 18);
  assert.equal(merged.lineH, 2.5);
  assert.equal(merged.theme, 'night');
  assert.equal(merged.showTr, false);
  assert.equal(merged.nurani, true);
  assert.equal(merged.mushafSpread, false, 'ancien fichier sans mushafSpread');
  const again = P.mergeReaderPrefs({ ...merged, mushafSpread: true, arSize: 32 });
  assert.equal(again.arSize, 32);
  assert.equal(again.mushafSpread, true);
  const empty = P.mergeReaderPrefs(null);
  assert.equal(empty.arSize, 28);
  assert.equal(empty.trSize, 15);
  assert.equal(empty.mushafSpread, false);
});

test('valeurs d’écran invalides : repli téléphone, pas de NaN', () => {
  assert.equal(S.readerViewportScale(0, 0), 1);
  assert.equal(S.readerViewportScale(NaN, 900), 1);
  const frame = S.mushafFrame({ width: -10, height: NaN, spread: true });
  assert.ok(frame.pageWidth > 0 && frame.pageHeight > 0);
  assert.equal(Number.isFinite(S.scaledReaderPx(28, NaN, NaN)), true);
});

console.log(`test-reader-scale OK (${ok})`);
