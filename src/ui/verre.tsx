import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { readerChromeGlass } from '@/lib/theme-finish';
import type { Pal } from '@/components/quran/palette';
import { useVisualEffects } from './effects';
import { GlassLayers, useGlassLook } from './glass';
import { brand as b, contrast, elevation, glassSolidColor, isGlass } from './theme';

/**
 * Carte Verre : flou et liseré quand le fini translucide est actif,
 * fond plein (papier ou glassSolidColor) sinon, et aussi quand « Réduire la transparence » coupe le flou.
 * Le texte reste sur les jetons déjà mesurés (encre / fond plein).
 */
export function VerrePanel({
  children,
  style,
  containerStyle,
  onPress,
  radius = 20,
  padding = 16,
  borderColor,
  accessibilityLabel,
  disabled,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  onPress?: () => void;
  radius?: number;
  padding?: number;
  borderColor?: string;
  accessibilityLabel?: string;
  disabled?: boolean;
}) {
  const glass = useGlassLook();
  const fx = useVisualEffects();
  const body = <View style={[{ padding, gap: 10 }, style]}>{children}</View>;
  if (glass) {
    const layers = (
      <GlassLayers radius={radius} borderColor={borderColor}>
        {body}
      </GlassLayers>
    );
    if (!onPress) return <View style={containerStyle}>{layers}</View>;
    return (
      <Pressable
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityLabel}
        onPress={disabled ? undefined : onPress}
        style={({ pressed }) => [containerStyle, { borderRadius: radius, opacity: pressed ? 0.92 : 1 }, pressed && fx.motion && { transform: [{ scale: 0.985 }] }]}
      >
        {layers}
      </Pressable>
    );
  }
  const solid: ViewStyle = {
    backgroundColor: b.paper,
    borderRadius: radius,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: borderColor ?? b.line,
    overflow: 'hidden',
    ...elevation(1),
  };
  if (!onPress) return <View style={[solid, containerStyle]}>{body}</View>;
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityLabel}
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [solid, containerStyle, { opacity: pressed ? 0.92 : 1 }, pressed && fx.motion && { transform: [{ scale: 0.985 }] }]}
    >
      {body}
    </Pressable>
  );
}

/** Vrai seulement si le verre ne fait pas descendre l’encre du lecteur sous AA sur le fond plein. */
export function useReaderGlass(ink: string, muted: string): boolean {
  return readerChromeGlass(ink, muted, glassSolidColor(), isGlass(), contrast);
}

/**
 * Chrome du lecteur (barres, feuilles, réglages). Le texte des versets reste sur la palette du mushaf.
 * Repli : carte pleine `pal.card` si le verre n’atteint pas 4,5:1, ou si le flou est coupé (fond plein du thème).
 */
export function ReaderChrome({
  pal,
  children,
  radius = 20,
  style,
  float,
}: {
  pal: Pal;
  children: ReactNode;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  float?: boolean;
}) {
  const ok = useReaderGlass(pal.ink, pal.muted);
  if (!ok) {
    return (
      <View style={[{ backgroundColor: pal.card, borderRadius: radius, borderWidth: StyleSheet.hairlineWidth, borderColor: pal.line, overflow: 'hidden' }, float && elevation(3), style]}>
        {children}
      </View>
    );
  }
  return (
    <GlassLayers radius={radius} style={style}>
      {children}
    </GlassLayers>
  );
}
