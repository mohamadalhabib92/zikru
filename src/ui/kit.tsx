import { useMiniPlayerInset } from '@/lib/recitation-context';
import { Ionicons } from '@expo/vector-icons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, I18nManager, Platform, ScrollView, StyleSheet, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { TVPressable as Pressable } from '@/ui/tv-pressable';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSettings } from '@/lib/settings';
import { sanitizeLandscape } from '@/lib/landscapes';
import { useVisualEffects } from './effects';
import { GlassLayers, raisedShadow, useGlassLook } from './glass';
import { currentFinish, currentScheme, elevation, isDark, isGlass, space, theme as t, type as typo, type Scheme } from './theme';
import { isRTL } from '@/lib/i18n';
import { L, useUiLang } from "@/lib/l10n";
import { BUTTON_LABEL_LINES, BUTTON_MIN_HEIGHT } from '@/lib/button-metrics';
import { isIosAppOnMac } from '@/lib/mac';
import { KbInput } from './keyboard-done';

type HapticModule = typeof import('expo-haptics');
// Apple TV n’a pas ce module. Sur iPhone, Platform.isTV est faux.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Haptics: HapticModule | null = Platform.isTV ? null : (require('expo-haptics') as HapticModule);

const S = () => getStyles();

export type IconName = ComponentProps<typeof Ionicons>['name'];
export { Ionicons };

/** Conteneur d'écran défilant, largeur max sur desktop (PWA). */
export function Screen({ children, scroll = true, padded = true, bg }: { children: ReactNode; scroll?: boolean; padded?: boolean; bg?: string }) {
  const insets = useSafeAreaInsets();
  const mini = useMiniPlayerInset();
  const { s } = useSettings();
  const openLandscape = !bg && sanitizeLandscape(s.landscape) !== 'none';
  const fx = useVisualEffects();
  const glass = useGlassLook();
  const wash = currentFinish() === 'verre-or' ? 'rgba(227,190,90,0.28)' : currentFinish() === 'nuits' ? (isDark() ? 'rgba(120,150,220,0.18)' : 'rgba(40,60,120,0.12)') : 'rgba(14,107,79,0.16)';
  const inner = (
    <View style={[S().inner, padded && { padding: space.xl }, { paddingBottom: space.xxxl + insets.bottom + mini }]}>{children}</View>
  );
  return (
    <View style={[S().screen, bg ? { backgroundColor: bg } : openLandscape ? { backgroundColor: 'transparent' } : null]}>
      {glass && fx.blur && !openLandscape ? <View pointerEvents="none" style={{ position: 'absolute', width: 240, height: 240, borderRadius: 120, backgroundColor: wash, top: -60, right: -70 }} /> : null}
      {scroll ? (
        <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets>
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </View>
  );
}

export function H1({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <Text accessibilityRole="header" style={[S().h1, style]}>
      {children}
    </Text>
  );
}
export function H2({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <Text accessibilityRole="header" style={[S().h2, style]}>
      {children}
    </Text>
  );
}
export function Body({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return (
    <Text style={[S().body, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}
export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[S().muted, style]}>{children}</Text>;
}
export function Eyebrow({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[S().eyebrow, style]}>{children}</Text>;
}

export function Card({ children, style, onPress, accessibilityLabel }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string }) {
  const glass = useGlassLook();
  if (glass) {
    const inner = <View style={[{ padding: 16 }, style]}>{children}</View>;
    if (onPress)
      return (
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={typeof accessibilityLabel === "string" ? L(accessibilityLabel) : accessibilityLabel} accessibilityHint={typeof accessibilityLabel === "string" ? L(accessibilityLabel) : accessibilityLabel} style={({ pressed }) => [{ marginBottom: 12, borderRadius: 18, minHeight: 44 }, pressed && { opacity: 0.92 }]}>
          <GlassLayers radius={18}>{inner}</GlassLayers>
        </Pressable>
      );
    return <GlassLayers radius={18} style={[{ marginBottom: 12 }, style]}>{inner}</GlassLayers>;
  }
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={typeof accessibilityLabel === "string" ? L(accessibilityLabel) : accessibilityLabel} accessibilityHint={typeof accessibilityLabel === "string" ? L(accessibilityLabel) : accessibilityLabel}
        style={(state) => {
          const { pressed, hovered, focused } = state as { pressed: boolean; hovered?: boolean; focused?: boolean };
          return [S().card, { minHeight: 44 }, pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] }, (hovered || focused) && { borderColor: t.primary }, style];
        }}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[S().card, style]}>{children}</View>;
}

export function Row({ children, style, gap = 8, wrap }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, wrap && { flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Spacer({ h = 12 }: { h?: number }) {
  return <View style={{ height: h }} />;
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
/** Bouton accessible : cible tactile ≥ 44×44, retour visuel, états disabled/loading. */
export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  style,
  small,
  accessibilityLabel,
}: {
  title: string;
  onPress?: () => void;
  variant?: BtnVariant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  accessibilityLabel?: string;
}) {
  const bg = { primary: t.primary, secondary: t.surfaceAlt, ghost: 'transparent', danger: t.danger }[variant];
  const fg = { primary: t.onPrimary, secondary: t.text, ghost: t.primary, danger: t.surface }[variant];
  const off = disabled || loading;
  const raised = isGlass() && variant !== 'ghost';
  const fx = useVisualEffects();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      onPress={off ? undefined : onPress}
      onPressIn={
        off
          ? undefined
          : () => {
              if (Platform.OS === 'web' || fx.tv || !Haptics || isIosAppOnMac()) return;
              try {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              } catch {}
            }
      }
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={L(accessibilityLabel ?? title)}
      accessibilityHint={L(accessibilityLabel ?? title)}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      hitSlop={6}
      style={(state) => {
        const { pressed, hovered, focused: tvFocused } = state as { pressed: boolean; hovered?: boolean; focused?: boolean };
        return [
          S().btn,
          small && S().btnSmall,
          { backgroundColor: bg },
          !raised && { overflow: 'hidden' },
          variant === 'ghost' && { borderWidth: 1, borderColor: t.border },
          raised && !fx.tv && raisedShadow(pressed && !off, fx.motion),
          !raised && pressed && !off && fx.motion && { opacity: 0.85, transform: [{ scale: 0.98 }] },
          !raised && pressed && !off && !fx.motion && { opacity: 0.85 },
          (hovered || tvFocused) && !off && !fx.tv && { opacity: 0.92 },
          (focused || tvFocused) && fx.tv && { borderWidth: 3, borderColor: isDark() ? '#E3BE5A' : '#9C7A22' },
          off && { opacity: 0.45 },
          style,
        ];
      }}
    >
      {raised ? <View pointerEvents="none" style={{ position: 'absolute', top: 1, left: 12, right: 12, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.28)' }} /> : null}
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={fg} /> : null}
          <Text
            maxFontSizeMultiplier={2}
            numberOfLines={BUTTON_LABEL_LINES}
            adjustsFontSizeToFit={false}
            style={[S().btnText, small && { fontSize: 14 }, { color: fg, writingDirection: I18nManager.isRTL ? 'rtl' : 'ltr' }]}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, onPress, label, color = t.text, size = 22 }: { icon: IconName; onPress: () => void; label: string; color?: string; size?: number }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={typeof label === "string" ? L(label) : label}
      accessibilityHint={typeof label === "string" ? L(label) : label}
      hitSlop={4}
      // La boîte suit la taille de l’icône (≥ 44 pt) : une icône de 64 pt dans une boîte fixe de 44 pt était rognée sur iOS.
      style={(state) => {
        const { pressed, hovered, focused } = state as { pressed: boolean; hovered?: boolean; focused?: boolean };
        return [S().iconBtn, size > 36 && { width: size + 8, height: size + 8, borderRadius: (size + 8) / 2 }, (pressed || hovered || focused) && { backgroundColor: t.surfaceAlt }];
      }}
    >
      <Ionicons name={icon} size={size} color={color} allowFontScaling={false} style={{ width: size, height: size, lineHeight: size, textAlign: 'center' }} />
    </Pressable>
  );
}

export function Chip({ label, active, onPress, color, suggested }: { label: string; active?: boolean; onPress?: () => void; color?: string; suggested?: boolean }) {
  const c = color ?? t.primary;
  const glass = isGlass();
  const fx = useVisualEffects();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={L(label)}
      accessibilityHint={L(label)}
      accessibilityState={{ selected: !!active }}
      style={(state) => {
        const { pressed, hovered, focused } = state as { pressed: boolean; hovered?: boolean; focused?: boolean };
        return [
          S().chip,
          { borderColor: active ? c : suggested ? t.accent : t.border, backgroundColor: active ? c : 'transparent' },
          suggested && !active && { borderWidth: 2 },
          glass && active && !fx.tv && raisedShadow(!!pressed, fx.motion),
          pressed && { opacity: 0.8 },
          (hovered || focused) && !active && { borderColor: c },
        ];
      }}
    >
      <Text maxFontSizeMultiplier={1.35} style={{ color: active ? (color ? '#fff' : t.onPrimary) : t.text, fontWeight: '600', fontSize: 14, flexShrink: 1, textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' }) {
  const map = {
    neutral: [t.surfaceAlt, t.muted],
    success: [t.successBg, t.success],
    warning: [t.warningBg, t.warning],
    danger: [t.dangerBg, t.danger],
    info: [t.infoBg, t.info],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[S().badge, { backgroundColor: bg }]}>
      <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={{ color: fg, fontSize: 12, fontWeight: '700', letterSpacing: 0.3 }}>{label}</Text>
    </View>
  );
}

export function Field({ label, hint, error, style, ...props }: TextInputProps & { label: string; hint?: string; error?: string | null }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={S().label}>{label}</Text>
      <KbInput
        placeholderTextColor={t.muted}
        accessibilityLabel={typeof label === "string" ? L(label) : label}
        style={[S().input, props.multiline && { minHeight: 88, textAlignVertical: 'top', paddingTop: 12 }, error ? { borderColor: t.danger } : null, style]}
        {...props}
      />
      {error ? <Text style={{ color: t.danger, marginTop: 4, fontSize: 13 }}>{error}</Text> : hint ? <Muted style={{ marginTop: 4, fontSize: 13 }}>{hint}</Muted> : null}
    </View>
  );
}

/** Sélecteur segmenté (ex. TVA Oui / Non). */
export function Segmented<T extends string | number>({ options, value, onChange, label }: { options: { label: string; value: T }[]; value: T; onChange: (v: T) => void; label?: string }) {
  const glass = isGlass();
  const fx = useVisualEffects();
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={S().label}>{label}</Text> : null}
      <View style={S().segment} accessibilityRole="radiogroup">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityLabel={L(o.label)}
              accessibilityHint={L(o.label)}
              accessibilityState={{ checked: on }} aria-checked={on}
              style={[S().segItem, on && { backgroundColor: t.surface, ...(glass && !fx.tv ? raisedShadow(false, fx.motion) : shadow(1)) }]}
            >
              <Text maxFontSizeMultiplier={1.3} numberOfLines={2} style={{ color: on ? t.text : t.muted, fontWeight: on ? '700' : '500', fontSize: 14, textAlign: 'center' }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }} aria-checked={value}
      accessibilityLabel={typeof label === "string" ? L(label) : label}
      accessibilityHint={typeof label === "string" ? L(label) : label}
      style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 12 }}
    >
      <View style={{ flex: 1 }}>
        <Body>{label}</Body>
        {hint ? <Muted style={{ fontSize: 13 }}>{hint}</Muted> : null}
      </View>
      <View style={[S().track, { backgroundColor: value ? t.primary : t.border }]}>
        <View style={[S().thumb, { alignSelf: value ? 'flex-end' : 'flex-start' }]} />
      </View>
    </Pressable>
  );
}

export function Empty({ icon = 'sparkles-outline', title, text, action }: { icon?: IconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <View style={S().empty}>
      <View style={S().emptyIcon}>
        <Ionicons name={icon} size={28} color={t.accent} />
      </View>
      <Text style={[S().h2, { textAlign: 'center', marginBottom: 6 }]}>{title}</Text>
      {text ? <Muted style={{ textAlign: 'center', marginBottom: 14 }}>{text}</Muted> : null}
      {action}
    </View>
  );
}

export function Notice({ tone = 'info', title, text, icon }: { tone?: 'info' | 'warning' | 'danger' | 'success'; title: string; text?: string; icon?: IconName }) {
  const map = { info: [t.infoBg, t.info], warning: [t.warningBg, t.warning], danger: [t.dangerBg, t.danger], success: [t.successBg, t.success] } as const;
  const [bg, fg] = map[tone];
  const ic: IconName = icon ?? ({ info: 'information-circle', warning: 'warning', danger: 'alert-circle', success: 'checkmark-circle' } as const)[tone];
  return (
    <View style={[S().notice, { backgroundColor: bg }]} accessibilityRole="alert">
      <Ionicons name={ic} size={20} color={fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: fg, fontWeight: '700', fontSize: 14 }}>{title}</Text>
        {text ? <Text style={{ color: t.text, fontSize: 13, marginTop: 2, lineHeight: 19 }}>{text}</Text> : null}
      </View>
    </View>
  );
}

export function ListItem({ title, subtitle, right, icon, onPress }: { title: string; subtitle?: string; right?: ReactNode; icon?: IconName; onPress?: () => void }) {
  const rtl = isRTL(useUiLang());
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? (subtitle ? `${L(title)}. ${L(subtitle)}` : L(title)) : undefined}
      accessibilityHint={onPress ? L('Ouvrir') : undefined}
      style={({ pressed }) => [S().li, pressed && { backgroundColor: t.surfaceAlt }]}
    >
      {icon ? (
        <View style={S().liIcon}>
          <Ionicons name={icon} size={18} color={t.primary} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={[S().body, { fontWeight: '600' }]} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Muted style={{ fontSize: 13 }} >
            {subtitle}
          </Muted>
        ) : null}
      </View>
      {right}
      {onPress ? <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={18} color={t.muted} /> : null}
    </Pressable>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.border, marginVertical: 10 }} />;
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  const glass = useGlassLook();
  const inner = (
    <>
      <Muted style={{ fontSize: typo.caption.fontSize, textTransform: 'uppercase', letterSpacing: 0.8 }}>{label}</Muted>
      <Text style={{ color: t.text, fontSize: typo.title.fontSize, fontWeight: '700', marginTop: 4 }}>{value}</Text>
      {sub ? <Muted style={{ fontSize: typo.caption.fontSize, marginTop: 2 }}>{sub}</Muted> : null}
    </>
  );
  if (glass) {
    return (
      <GlassLayers radius={18} style={{ flex: 1, minWidth: 140, marginBottom: 0 }}>
        <View style={{ padding: space.lg }}>{inner}</View>
      </GlassLayers>
    );
  }
  return <View style={[S().card, { flex: 1, minWidth: 140, marginBottom: 0 }]}>{inner}</View>;
}

/** Bannière « Données d'exemple » pour toute donnée seed. */
export function DemoBanner({ text }: { text: string }) {
  return (
    <View style={S().demo} accessibilityRole="text">
      <Ionicons name="flask-outline" size={14} color={t.warning} />
      <Text style={{ color: t.warning, fontSize: 12, fontWeight: '600', flex: 1 }}>{text}</Text>
    </View>
  );
}

export function shadow(level = 1): ViewStyle {
  return elevation(Math.min(3, Math.max(0, level)) as 0 | 1 | 2 | 3);
}

const makeStyles = () => StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.bg },
  inner: { width: '100%', maxWidth: 1040, alignSelf: 'center' },
  h1: { color: t.text, ...typo.display, fontSize: isIosAppOnMac() ? 34 : typo.display.fontSize, marginBottom: space.xs, fontFamily: t.displayFont },
  h2: { color: t.text, ...typo.headline, fontSize: isIosAppOnMac() ? 20 : typo.headline.fontSize, marginBottom: space.sm },
  body: { color: t.text, ...typo.body, fontSize: isIosAppOnMac() ? 17 : typo.body.fontSize, lineHeight: isIosAppOnMac() ? 25 : typo.body.lineHeight },
  muted: { color: t.muted, ...typo.sub },
  eyebrow: { color: t.accent, ...typo.overline, textTransform: 'uppercase', marginBottom: 6 },
  card: {
    backgroundColor: t.surface,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: t.border,
    ...shadow(1),
  },
  btn: {
    minHeight: Math.max(48, BUTTON_MIN_HEIGHT),
    minWidth: BUTTON_MIN_HEIGHT,
    paddingHorizontal: 18,
    borderRadius: t.radius - 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    maxWidth: '100%',
    paddingVertical: 8,
    flexShrink: 1,
  },
  btnSmall: { minHeight: BUTTON_MIN_HEIGHT, paddingHorizontal: 14 },
  // Le libellé passe sur deux lignes. La police ne rétrécit pas.
  btnText: { fontSize: 16, fontWeight: '700', letterSpacing: 0.2, flexGrow: 1, flexShrink: 1, textAlign: 'center' },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  label: { color: t.muted, fontSize: 13, fontWeight: '600', marginBottom: 6, letterSpacing: 0.3 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: t.radius - 4,
    paddingHorizontal: 14,
    color: t.text,
    backgroundColor: t.surface,
    fontSize: 16,
  },
  segment: { flexDirection: 'row', backgroundColor: t.surfaceAlt, borderRadius: t.radius - 2, padding: 4, gap: 4 },
  segItem: { flex: 1, minHeight: 44, borderRadius: t.radius - 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  track: { width: 50, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center' },
  thumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', ...shadow(1) },
  empty: { alignItems: 'center', padding: 28, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: t.border, backgroundColor: t.surface, marginBottom: 12 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: t.surfaceAlt, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  notice: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: t.radius - 4, marginBottom: 12 },
  li: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, paddingHorizontal: 4, borderRadius: 10 },
  liIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: t.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  demo: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: t.warningBg, marginBottom: 12 },
});

const cache: Partial<Record<Scheme, ReturnType<typeof makeStyles>>> = {};
/** Feuilles de style par schéma (clair/sombre), calculées à la demande. */
export const getStyles = () => (cache[currentScheme()] ??= makeStyles());
