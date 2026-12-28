/**
 * Calculs de layout iPad / Split View / Stage Manager.
 * Module pur (sans React) : testé par scripts/test-ipad-layout.mjs.
 * Les largeurs sont celles de useWindowDimensions(), en points.
 */

/** Barre latérale : iPad paysage, grand iPad portrait, ordinateur. */
export const SIDEBAR_MIN_WINDOW = 1024;
export const SIDEBAR_MIN_MAC = 900;
export const SIDEBAR_WIDTH = 232;
/** En dessous, Split View étroit : onglets en bas, libellés plus serrés. */
export const SPLIT_NARROW_MAX = 507;
export const SPLIT_NARROW_MIN = 320;
/** Colonne de lecture : lignes lisibles, centrées, sans étirement sur 11" / 13". */
export const READING_COLUMN_MAX = 720;
/** Contenu général (listes, réglages) : plafond déjà utilisé par Screen. */
export const CONTENT_COLUMN_MAX = 1040;
export const TAP_MIN = 44;

export const IPAD_SIZES = {
  miniPortrait: { w: 744, h: 1133 },
  miniLandscape: { w: 1133, h: 744 },
  elevenPortrait: { w: 834, h: 1194 },
  elevenLandscape: { w: 1194, h: 834 },
  thirteenPortrait: { w: 1032, h: 1376 },
  thirteenLandscape: { w: 1376, h: 1032 },
  splitNarrow: { w: 320, h: 1133 },
  splitHalf: { w: 507, h: 1133 },
} as const;

export function sidebarMin(mac: boolean): number {
  return mac ? SIDEBAR_MIN_MAC : SIDEBAR_MIN_WINDOW;
}

export function hasSidebar(windowWidth: number, mac = false): boolean {
  return windowWidth >= sidebarMin(mac);
}

export function isSplitNarrow(windowWidth: number, windowHeight = 0): boolean {
  if (!(windowWidth > 0) || windowWidth > SPLIT_NARROW_MAX) return false;
  // iPhone portrait fait aussi ≤ 507 pt de large : le Split View iPad est une colonne haute (≥ 1000 pt).
  return windowHeight >= 1000;
}

export function isLandscape(width: number, height: number): boolean {
  return width > height;
}

/** Largeur encore disponible à côté de la barre latérale. */
export function contentWidth(windowWidth: number, mac = false): number {
  const side = hasSidebar(windowWidth, mac) ? SIDEBAR_WIDTH : 0;
  return Math.max(0, windowWidth - side);
}

/** La barre latérale tient sans manger la zone de lecture (contenu ≥ 320 pt). */
export function sidebarFits(windowWidth: number, mac = false): boolean {
  if (!hasSidebar(windowWidth, mac)) return true;
  return contentWidth(windowWidth, mac) >= SPLIT_NARROW_MIN;
}

export function readingColumnMax(windowWidth: number): number {
  if (!(windowWidth > 0)) return READING_COLUMN_MAX;
  return Math.min(READING_COLUMN_MAX, windowWidth);
}

export function contentColumnMax(windowWidth: number): number {
  if (!(windowWidth > 0)) return CONTENT_COLUMN_MAX;
  return Math.min(CONTENT_COLUMN_MAX, windowWidth);
}

export type LayoutKind = 'split' | 'phone' | 'tabletPortrait' | 'tabletLandscape' | 'desktop';

export function layoutKind(width: number, height: number, mac = false): LayoutKind {
  if (isSplitNarrow(width, height)) return 'split';
  if (width >= 1200) return 'desktop';
  if (width >= 744) return isLandscape(width, height) || hasSidebar(width, mac) ? 'tabletLandscape' : 'tabletPortrait';
  return 'phone';
}

export function tabLabelSize(windowWidth: number, sidebar: boolean): number {
  if (sidebar) return 14;
  return windowWidth < 360 ? 10 : 11;
}

/** Diamètre du cercle Tasbih : tient dans Split View 320 pt et ne dépasse pas 300. */
export function tasbihRingSize(availableWidth: number): number {
  const inner = Math.max(0, availableWidth - 80);
  return Math.min(300, Math.max(180, inner));
}

export function layoutSnapshot(width: number, height: number, mac = false) {
  const sidebar = hasSidebar(width, mac);
  const content = contentWidth(width, mac);
  return {
    width,
    height,
    kind: layoutKind(width, height, mac),
    sidebar,
    sidebarFits: sidebarFits(width, mac),
    contentWidth: content,
    readingMax: readingColumnMax(content),
    contentMax: contentColumnMax(content),
    splitNarrow: isSplitNarrow(width, height),
    landscape: isLandscape(width, height),
    tabLabelSize: tabLabelSize(width, sidebar),
    tasbihRing: tasbihRingSize(content),
  };
}

/** Espace / Entrée comptent sur le Tasbih, jamais pendant une saisie de texte. */
export function isTasbihCountKey(e: { key: string; repeat?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; targetIsEditable?: boolean }): boolean {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.targetIsEditable) return false;
  return e.key === ' ' || e.key === 'Enter';
}
