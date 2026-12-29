// Layout iPad / Split View / colonne de lecture : calculs purs, sans simulateur.
import assert from 'node:assert/strict';
import { loadLib } from './load-lib.mjs';

const { 'ipad-layout': L } = await loadLib(['ipad-layout'], 'ipad');

const S = L.IPAD_SIZES;

assert.equal(L.hasSidebar(S.miniPortrait.w), false, 'iPad mini portrait : onglets en bas');
assert.equal(L.hasSidebar(S.miniLandscape.w), true, 'iPad mini paysage : barre latérale');
assert.equal(L.hasSidebar(S.elevenPortrait.w), false, 'iPad 11" portrait : onglets en bas');
assert.equal(L.hasSidebar(S.elevenLandscape.w), true, 'iPad 11" paysage : barre latérale');
assert.equal(L.hasSidebar(S.thirteenPortrait.w), true, 'iPad 13" portrait ≥ 1024 : barre latérale');
assert.equal(L.hasSidebar(S.thirteenLandscape.w), true, 'iPad 13" paysage : barre latérale');
assert.equal(L.hasSidebar(S.splitNarrow.w), false, 'Split View 320 : pas de barre latérale');
assert.equal(L.hasSidebar(S.splitHalf.w), false, 'Split View 507 : pas de barre latérale');
assert.equal(L.hasSidebar(1023), false);
assert.equal(L.hasSidebar(1024), true);
assert.equal(L.hasSidebar(899, true), false, 'Mac étroit');
assert.equal(L.hasSidebar(900, true), true, 'Mac ≥ 900');

assert.equal(L.isSplitNarrow(320, 1133), true);
assert.equal(L.isSplitNarrow(507, 1133), true);
assert.equal(L.isSplitNarrow(508, 1133), false);
assert.equal(L.isSplitNarrow(390, 844), false, 'iPhone : pas un Split View');
assert.equal(L.layoutKind(S.miniPortrait.w, S.miniPortrait.h), 'tabletPortrait');
assert.equal(L.layoutKind(S.miniLandscape.w, S.miniLandscape.h), 'tabletLandscape');
assert.equal(L.layoutKind(S.elevenPortrait.w, S.elevenPortrait.h), 'tabletPortrait');
assert.equal(L.layoutKind(S.elevenLandscape.w, S.elevenLandscape.h), 'tabletLandscape');
assert.equal(L.layoutKind(S.thirteenPortrait.w, S.thirteenPortrait.h), 'tabletLandscape', '13" portrait large : barre latérale');
assert.equal(L.layoutKind(S.thirteenLandscape.w, S.thirteenLandscape.h), 'desktop');
assert.equal(L.layoutKind(320, 1133), 'split');
assert.equal(L.layoutKind(390, 844), 'phone');

for (const key of Object.keys(S)) {
  const { w, h } = S[key];
  const snap = L.layoutSnapshot(w, h);
  assert.equal(snap.sidebarFits, true, `${key} : la barre latérale ne déborde pas`);
  assert.ok(snap.contentWidth >= 320 || snap.splitNarrow, `${key} : contenu utilisable`);
  assert.ok(snap.readingMax <= L.READING_COLUMN_MAX, `${key} : colonne de lecture plafonnée`);
  assert.ok(snap.readingMax <= snap.contentWidth, `${key} : colonne de lecture ≤ largeur utile`);
  assert.ok(snap.tasbihRing >= 180 && snap.tasbihRing <= 300, `${key} : cercle Tasbih dans les bornes`);
  if (snap.sidebar) assert.equal(snap.contentWidth, w - L.SIDEBAR_WIDTH);
}

assert.equal(L.readingColumnMax(1376), 720);
assert.equal(L.readingColumnMax(1194), 720);
assert.equal(L.readingColumnMax(744), 720);
assert.equal(L.readingColumnMax(320), 320);
assert.equal(L.contentColumnMax(1376), 1040);
assert.equal(L.tasbihRingSize(320), 240);
assert.equal(L.tasbihRingSize(200), 180);
assert.equal(L.tabLabelSize(320, false), 10);
assert.equal(L.tabLabelSize(744, false), 11);
assert.equal(L.tabLabelSize(1194, true), 14);

assert.equal(L.isTasbihCountKey({ key: ' ' }), true);
assert.equal(L.isTasbihCountKey({ key: 'Enter' }), true);
assert.equal(L.isTasbihCountKey({ key: ' ', targetIsEditable: true }), false, 'saisie de texte : Espace ne compte pas');
assert.equal(L.isTasbihCountKey({ key: 'Enter', repeat: true }), false);
assert.equal(L.isTasbihCountKey({ key: 'a' }), false);
assert.equal(L.isTasbihCountKey({ key: ' ', metaKey: true }), false);

const stage = L.layoutSnapshot(680, 900);
assert.equal(stage.sidebar, false, 'Stage Manager 680 : onglets en bas');
assert.equal(stage.readingMax, 680);

console.log('test-ipad-layout OK');
