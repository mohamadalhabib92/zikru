/**
 * Export web / PWA : canvas 1080×1920, puis Web Share (fichier PNG) ou téléchargement.
 * Rien n’est envoyé à un serveur. tvOS et le natif passent par share-card-export.native.ts.
 */
import { fonts } from '@/ui/theme';
import { cardPalette, cornerStars, shareCardPlainText, SHARE_CARD_H, SHARE_CARD_W, type CardRole, type ShareCardModel } from './share-card';

export type ShareImageResult = 'shared' | 'downloaded' | 'cancelled' | 'text' | 'unsupported';

export const shareCardImageSupported = typeof document !== 'undefined';

function fillOf(role: CardRole, pal: ReturnType<typeof cardPalette>): string {
  if (role === 'kicker' || role === 'watermark' || role === 'review') return pal.gold;
  if (role === 'source' || role === 'times') return pal.muted;
  return pal.ink;
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  for (const rot of [0, Math.PI / 4]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
}

export async function drawShareCard(model: ShareCardModel): Promise<HTMLCanvasElement> {
  const cv = document.createElement('canvas');
  cv.width = SHARE_CARD_W;
  cv.height = SHARE_CARD_H;
  const ctx = cv.getContext('2d');
  if (!ctx) return cv;
  const arFont = (px: number, weight = '400') => `${weight} ${px}px "${fonts.quran}", "Amiri Quran", "Amiri", serif`;
  try {
    if (model.arabic) await document.fonts?.load(arFont(model.arabicFontSize), model.arabic);
  } catch {
    /* police système si Amiri n’est pas encore prête */
  }
  const pal = cardPalette(model.dark);
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, SHARE_CARD_W, SHARE_CARD_H);
  ctx.strokeStyle = pal.gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, SHARE_CARD_W - 72, SHARE_CARD_H - 72);
  if (model.kind === 'iftar') {
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.7;
    ctx.strokeRect(52, 52, SHARE_CARD_W - 104, SHARE_CARD_H - 104);
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    for (const s of cornerStars()) star(ctx, s.cx, s.cy, s.r);
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'center';
  for (const b of model.blocks) {
    ctx.globalAlpha = b.opacity;
    ctx.fillStyle = fillOf(b.role, pal);
    const weight = b.role === 'kicker' || b.role === 'title' || b.role === 'watermark' ? '700' : '400';
    ctx.font = b.role === 'arabic' ? arFont(b.fontSize, weight) : `${weight} ${b.fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.direction = b.rtl ? 'rtl' : 'ltr';
    b.lines.forEach((line, i) => {
      ctx.fillText(line, SHARE_CARD_W / 2, b.top + (i + 0.78) * b.lineHeight);
    });
    ctx.direction = 'ltr';
    ctx.globalAlpha = 1;
  }
  return cv;
}

export async function shareShareCard(model: ShareCardModel, _pngBase64?: string | null): Promise<ShareImageResult> {
  if (!shareCardImageSupported) return 'unsupported';
  const cv = await drawShareCard(model);
  const blob: Blob | null = await new Promise((r) => cv.toBlob(r, 'image/png'));
  if (!blob) return 'unsupported';
  const name = `zikru-${model.kind}.png`;
  const file = new File([blob], name, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: shareCardPlainText(model).split('\n')[0] || 'Zikru' });
      return 'shared';
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
