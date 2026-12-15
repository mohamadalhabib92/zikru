import { forwardRef } from 'react';
import Svg, { G, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { cardPalette, cornerStars, SHARE_CARD_H, SHARE_CARD_W, type CardRole, type ShareCardModel } from '@/lib/share-card';
import { fonts } from '@/ui/theme';

export type CaptureSvg = {
  toDataURL: (callback: (base64: string) => void, options?: { width: number; height: number }) => void;
};

function fillOf(role: CardRole, pal: ReturnType<typeof cardPalette>): string {
  if (role === 'kicker' || role === 'watermark' || role === 'review') return pal.gold;
  if (role === 'source' || role === 'times') return pal.muted;
  return pal.ink;
}

function square(cx: number, cy: number, r: number, rot: number): string {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return [
    [-r, -r],
    [r, -r],
    [r, r],
    [-r, r],
  ]
    .map(([x, y]) => `${cx + x * c - y * s},${cy + x * s + y * c}`)
    .join(' ');
}

/** Carte 1080×1920. Le même dessin sert à l’aperçu (réduit) et à la capture PNG. */
export const ShareCardSvg = forwardRef<CaptureSvg, { model: ShareCardModel }>(function ShareCardSvg({ model }, ref) {
  const pal = cardPalette(model.dark);
  return (
    <Svg ref={ref as never} width={SHARE_CARD_W} height={SHARE_CARD_H} viewBox={`0 0 ${SHARE_CARD_W} ${SHARE_CARD_H}`}>
      <Rect width={SHARE_CARD_W} height={SHARE_CARD_H} fill={pal.bg} />
      <Rect x={36} y={36} width={SHARE_CARD_W - 72} height={SHARE_CARD_H - 72} fill="none" stroke={pal.gold} strokeWidth={3} />
      {model.kind === 'iftar' ? (
        <G>
          <Rect x={52} y={52} width={SHARE_CARD_W - 104} height={SHARE_CARD_H - 104} fill="none" stroke={pal.gold} strokeWidth={1.5} opacity={0.7} />
          {cornerStars().map((s) => (
            <G key={`${s.cx}-${s.cy}`} opacity={0.55}>
              <Polygon points={square(s.cx, s.cy, s.r, 0)} fill="none" stroke={pal.gold} strokeWidth={2} />
              <Polygon points={square(s.cx, s.cy, s.r, Math.PI / 4)} fill="none" stroke={pal.gold} strokeWidth={2} />
            </G>
          ))}
        </G>
      ) : null}
      {model.blocks.map((b) =>
        b.lines.map((line, i) => (
          <SvgText
            key={`${b.id}-${i}`}
            x={SHARE_CARD_W / 2}
            y={b.top + (i + 0.78) * b.lineHeight}
            fill={fillOf(b.role, pal)}
            fillOpacity={b.opacity}
            fontSize={b.fontSize}
            fontFamily={b.role === 'arabic' ? fonts.quran : undefined}
            fontWeight={b.role === 'kicker' || b.role === 'title' || b.role === 'watermark' ? '700' : '400'}
            textAnchor="middle"
          >
            {line}
          </SvgText>
        )),
      )}
    </Svg>
  );
});
