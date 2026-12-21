/**
 * Échelle d’affichage du lecteur et du Mushaf.
 * Les préférences restent en pixels « téléphone » (arSize 20–52, trSize 12–24) :
 * l’écran ne fait que multiplier à l’affichage, sans réécrire le stockage.
 */

export const READER_PHONE_W = 390;
export const READER_PHONE_H = 844;
export const READER_SCALE_MIN = 1;
export const READER_SCALE_MAX = 2.4;
export const MUSHAF_ASPECT = 0.7;
export const MUSHAF_FILL = 0.88;
export const MUSHAF_BOTTOM_RESERVE = 96;
export const MUSHAF_SPREAD_MIN_W = 1280;
export const MUSHAF_SPREAD_MIN_H = 640;
const PHONE_SHORT_MAX = 500;
const PHONE_LONG_MAX = 1000;
const PHONE_INNER = 330;

export type MushafFrameInput = {
  width: number;
  height: number;
  spread?: boolean;
};

export type MushafFrame = {
  phone: boolean;
  spread: boolean;
  pageWidth: number;
  pageHeight: number;
  frameWidth: number;
  gap: number;
  bottomReserve: number;
  padX: number;
  fontScale: number;
};

function finitePos(n: number, fallback: number): number {
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Téléphone, y compris paysage : on ne change pas l’échelle historique. */
export function isPhoneViewport(width: number, height: number): boolean {
  const w = finitePos(width, READER_PHONE_W);
  const h = finitePos(height, READER_PHONE_H);
  const short = Math.min(w, h);
  const long = Math.max(w, h);
  return short <= PHONE_SHORT_MAX && long <= PHONE_LONG_MAX;
}

/** Facteur d’écran pour les crans Aa. Téléphone = 1. */
export function readerViewportScale(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return 1;
  if (isPhoneViewport(width, height)) return 1;
  const geo = Math.sqrt((width / READER_PHONE_W) * (height / READER_PHONE_H));
  return clamp(geo, READER_SCALE_MIN, READER_SCALE_MAX);
}

/** Taille affichée d’un cran persisté (arabe, traduction, interligne déjà un ratio). */
export function scaledReaderPx(stored: number, width: number, height: number): number {
  const base = Number.isFinite(stored) ? stored : 0;
  return Math.max(1, Math.round(base * readerViewportScale(width, height)));
}

export function readerColumnMax(width: number, height: number): number {
  const w = finitePos(width, READER_PHONE_W);
  if (w < 700 || isPhoneViewport(width, height)) return w;
  const grown = Math.round(820 * readerViewportScale(width, height));
  return Math.min(w, Math.max(820, grown));
}

export function mushafSpreadAvailable(width: number, height: number): boolean {
  const w = finitePos(width, 0);
  const h = finitePos(height, 0);
  if (w < MUSHAF_SPREAD_MIN_W || h < MUSHAF_SPREAD_MIN_H) return false;
  return !isPhoneViewport(w, h);
}

/** Impair à droite, comme un Mushaf ouvert. Page 1 seule ; 604 seule à gauche. */
export function mushafSpreadPages(page: number): { left: number | null; right: number | null } {
  const p = Math.min(604, Math.max(1, Math.round(page) || 1));
  if (p <= 1) return { left: null, right: 1 };
  if (p >= 604) return { left: 604, right: null };
  if (p % 2 === 0) return { left: p, right: p + 1 };
  return { left: p - 1, right: p };
}

export function mushafSpreadIndex(page: number): number {
  const p = Math.min(604, Math.max(1, Math.round(page) || 1));
  if (p <= 1) return 0;
  return Math.floor(p / 2);
}

export function mushafSpreadAnchor(index: number): number {
  if (index <= 0) return 1;
  return Math.min(604, index * 2);
}

export const MUSHAF_SPREAD_STARTS: number[] = (() => {
  const starts = [1];
  for (let p = 2; p <= 604; p += 2) starts.push(p);
  return starts;
})();

export function mushafFrame({ width, height, spread = false }: MushafFrameInput): MushafFrame {
  const w = finitePos(width, READER_PHONE_W);
  const h = finitePos(height, READER_PHONE_H);
  if (isPhoneViewport(w, h) || w < 700) {
    return {
      phone: true,
      spread: false,
      pageWidth: w,
      pageHeight: h,
      frameWidth: w,
      gap: 0,
      bottomReserve: 0,
      padX: 16,
      fontScale: w >= 700 ? 1 : 0.86,
    };
  }

  const bottomReserve = MUSHAF_BOTTOM_RESERVE;
  const usable = Math.max(280, h - bottomReserve);
  const gap = 18;
  const side = w >= 1400 ? 36 : 24;
  const wantSpread = !!spread && mushafSpreadAvailable(w, h);
  const maxPageW = wantSpread ? Math.floor((w - side * 2 - gap) / 2) : w - side * 2;
  let pageHeight = Math.round(usable * MUSHAF_FILL);
  let pageWidth = Math.round(pageHeight * MUSHAF_ASPECT);
  if (pageWidth > maxPageW) {
    pageWidth = Math.max(280, maxPageW);
    pageHeight = Math.min(pageHeight, Math.round(pageWidth / MUSHAF_ASPECT));
  }
  pageWidth = Math.max(280, pageWidth);
  pageHeight = Math.max(320, Math.min(pageHeight, usable));
  const inner = Math.max(240, pageWidth - 16 * 2 - 28);
  return {
    phone: false,
    spread: wantSpread,
    pageWidth,
    pageHeight,
    frameWidth: wantSpread ? pageWidth * 2 + gap : pageWidth,
    gap,
    bottomReserve,
    padX: 16,
    fontScale: inner / PHONE_INNER,
  };
}

/** Corps arabe du Mushaf : formule téléphone inchangée, sinon proportionnelle à la page. */
export function mushafBodySize(arSize: number, width: number, height: number, frame?: MushafFrame): number {
  const stored = Number.isFinite(arSize) ? arSize : 28;
  const box = frame ?? mushafFrame({ width, height });
  if (box.phone) return Math.max(20, Math.round(stored * (finitePos(width, READER_PHONE_W) >= 700 ? 1 : 0.86)));
  return Math.max(22, Math.round(stored * box.fontScale));
}
