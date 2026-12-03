import { Platform, type ViewStyle } from 'react-native';
import { fontFamilyAllowed } from '../lib/release-content';
import { NUIT_FINISH, washOf, type ThemeFinish } from '../lib/theme-finish';

export type { ThemeFinish } from '../lib/theme-finish';
export { NUIT_FINISH, coerceThemeFinish, paintFinish, seasonalHighlight, washOf } from '../lib/theme-finish';

/**
 * Système de design Zikru — clair ou sombre, plus le fini (classique, Verre, Verre or,
 * Nuits de Ramadan).
 *
 * `theme` (anciens écrans) et `brand` (écrans « cartes claires ») sont deux vues des MÊMES
 * jetons : `applyVisual()` les réécrit en place, puis la racine remonte l'arbre
 * (clé = schéma + fini) pour que tous les écrans se redessinent. Toujours lire les valeurs
 * au rendu, jamais les copier dans une constante de module.
 */
export type Scheme = 'light' | 'dark';

const LIGHT = {
  bg: '#F7F4EE',
  surface: '#FFFFFF',
  surfaceAlt: '#F0ECE3',
  text: '#15211C',
  muted: '#5C6A63',
  primary: '#0E6B4F',
  onPrimary: '#FFFFFF',
  // Or foncé pour le TEXTE sur fond clair (≥ 4,5:1 ; l’or #D9B65C ne sert qu’aux bordures/icônes/fonds sombres).
  accent: '#7A5C12',
  border: '#E5DFD3',
  danger: '#B42318',
  dangerBg: '#FDECEA',
  success: '#177245',
  successBg: '#E3F3E9',
  warning: '#8A5A00',
  warningBg: '#FBF0D5',
  info: '#1F5FA8',
  infoBg: '#E7EFF9',
};
const DARK: typeof LIGHT = {
  bg: '#0A1210',
  surface: '#121D19',
  surfaceAlt: '#1A2823',
  text: '#ECE7DC',
  muted: '#A0AEA7',
  primary: '#3DBE8B',
  onPrimary: '#03140D',
  accent: '#D9B65C',
  border: '#24352E',
  danger: '#F0806E',
  dangerBg: '#3A1D19',
  success: '#6FD09A',
  successBg: '#15301F',
  warning: '#E8BE62',
  warningBg: '#352A12',
  info: '#8DB9E6',
  infoBg: '#142536',
};

/** Nuits de Ramadan, clair : aube indigo, émeraude profonde, or du croissant lisible en texte. */
const NUIT_LIGHT: typeof LIGHT = {
  bg: '#F4F6FB',
  surface: '#FFFFFF',
  surfaceAlt: '#E7ECF6',
  text: '#141A2E',
  muted: '#3E4C6B',
  primary: '#0C6A4A',
  onPrimary: '#FFFFFF',
  accent: '#7A5410',
  border: '#D5DCEC',
  danger: '#B42318',
  dangerBg: '#FDECEA',
  success: '#0E6B45',
  successBg: '#E3F3E9',
  warning: '#7A5410',
  warningBg: '#FBF0D5',
  info: '#1A4F96',
  infoBg: '#E7EFF9',
};
/** Nuits de Ramadan, sombre : ciel indigo de minuit, émeraude, or chaud du croissant. */
const NUIT_DARK: typeof LIGHT = {
  bg: '#070B16',
  surface: '#10182B',
  surfaceAlt: '#18243C',
  text: '#F6F1E6',
  muted: '#C3CEDF',
  primary: '#5EE0A8',
  onPrimary: '#04140E',
  accent: '#F0D48A',
  border: '#2C3A58',
  danger: '#FFB4A8',
  dangerBg: '#3A1C24',
  success: '#8AE0B4',
  successBg: '#10281C',
  warning: '#F0D48A',
  warningBg: '#2C2412',
  info: '#C5DCFF',
  infoBg: '#15243C',
};

export const theme = {
  ...LIGHT,
  radius: 16,
  displayFont: undefined as string | undefined,
};
export type Theme = typeof theme;

/** Palette de marque : émeraude profonde + or discret (les clés historiques sont conservées). */
const BRAND_LIGHT = {
  // « brown* » = couleur d'en-tête historique → désormais émeraude profonde
  brown: '#0F3D30',
  brownDark: '#0A2B22',
  brownSoft: '#4F7466',
  cream: LIGHT.bg,
  paper: LIGHT.surface,
  ink: LIGHT.text,
  inkMuted: LIGHT.muted,
  line: LIGHT.border,
  /** Or d’identité #D9B65C : bordures, icônes, et texte UNIQUEMENT sur fond sombre (hero ≥ 6:1). Interdit en texte sur fond clair (≈ 1,8:1). */
  gold: '#D9B65C',
  /** Or « texte » : sur fond clair (≥ 5:1 sur cream/paper/goldSoft) ; en sombre = or d’identité. */
  goldDeep: '#7A5C12',
  goldSoft: '#FBF3DC',
  green: '#0E6B4F',
  greenDeep: '#0A3F30',
  greenSoft: '#2E8466',
  greenTint: '#E6F2EC',
  purple: '#4B3FA8',
  purpleDeep: '#3A2F8C',
  indigo: '#4338CA',
  blue: '#2A6FB8',
  blueSoft: '#EAF2FB',
  teal: '#2F8F76',
  violet: '#7A4FC8',
  rust: '#A3501E',
  wazifa: '#B88A22',
  hailala: '#6B3FB5',
  wirdGreen: '#287048', // passe 6 : 5,2:1 sur greenTint (était 4,4)
  hero: '#0F3D30',
  heroText: '#FBF7EE',
  heroMuted: '#BFD3C9',
  /** Texte/icône posé sur un fond `green` (blanc en clair, encre sombre en sombre : ≥ 4,5:1 dans les deux). */
  onGreen: '#FFFFFF',
};
const BRAND_DARK: typeof BRAND_LIGHT = {
  ...BRAND_LIGHT,
  // « brown » sert de couleur de TEXTE/icône (références, liens) : clair en sombre (≥ 8:1).
  brown: '#9CC2B2',
  brownDark: '#0B241C',
  brownSoft: '#8DB0A2',
  cream: DARK.bg,
  paper: DARK.surface,
  ink: DARK.text,
  inkMuted: DARK.muted,
  line: DARK.border,
  goldDeep: '#D9B65C',
  goldSoft: '#2A2414',
  green: '#2EAC7E', // passe 6 : texte vert ≥ 5:1 sur fonds sombres (était 4,4)
  greenDeep: '#0F3A2C',
  greenSoft: '#3E9A78',
  greenTint: '#13291F',
  purple: '#A49BF5',
  indigo: '#8B83F0',
  blue: '#4D8FD6',
  blueSoft: '#13243A',
  teal: '#3FA88B',
  violet: '#9B7BE0',
  rust: '#D07A45',
  wirdGreen: '#45A86C', // passe 6 : 5,2:1 sur greenTint sombre (était 4,4)
  hero: '#103428',
  heroText: '#F4EFE4',
  heroMuted: '#A9C3B7',
  onGreen: '#03140D',
};
const NUIT_BRAND_LIGHT: typeof BRAND_LIGHT = {
  brown: '#1A2A4A',
  brownDark: '#10182B',
  brownSoft: '#3E4C6B',
  cream: NUIT_LIGHT.bg,
  paper: NUIT_LIGHT.surface,
  ink: NUIT_LIGHT.text,
  inkMuted: NUIT_LIGHT.muted,
  line: NUIT_LIGHT.border,
  gold: '#C4A15A',
  goldDeep: '#7A5410',
  goldSoft: '#FBF3DC',
  green: '#0C6A4A',
  greenDeep: '#083D2C',
  greenSoft: '#1F7A58',
  greenTint: '#E5F3EC',
  purple: '#3C348C',
  purpleDeep: '#2E2770',
  indigo: '#2E3A8C',
  blue: '#1A4F96',
  blueSoft: '#E7EFF9',
  teal: '#0E6B5A',
  violet: '#5C3AA0',
  rust: '#8C3E14',
  wazifa: '#8A6A18',
  hailala: '#4E2E90',
  wirdGreen: '#1E6840',
  hero: '#101C38',
  heroText: '#F6F1E6',
  heroMuted: '#C5D0E4',
  onGreen: '#FFFFFF',
};
const NUIT_BRAND_DARK: typeof BRAND_LIGHT = {
  ...NUIT_BRAND_LIGHT,
  brown: '#C5D4EE',
  brownDark: '#0C1428',
  brownSoft: '#B7C6E0',
  cream: NUIT_DARK.bg,
  paper: NUIT_DARK.surface,
  ink: NUIT_DARK.text,
  inkMuted: NUIT_DARK.muted,
  line: NUIT_DARK.border,
  gold: '#F0D48A',
  goldDeep: '#F0D48A',
  goldSoft: '#2A2414',
  green: '#5EE0A8',
  greenDeep: '#0C2820',
  greenSoft: '#3EBE8C',
  greenTint: '#12261E',
  purple: '#C4B8FF',
  indigo: '#B7C0FF',
  blue: '#9EC4F5',
  blueSoft: '#15243C',
  teal: '#7DDECC',
  violet: '#D0B8FF',
  rust: '#F0B48A',
  wirdGreen: '#7DDBA0',
  hero: '#121C38',
  heroText: '#F6F1E6',
  heroMuted: '#C5D0E4',
  onGreen: '#04140E',
};
export const brand = { ...BRAND_LIGHT };

let current: Scheme = 'light';
let finish: ThemeFinish = 'classic';
let paletteKey = 'light:base';
export const currentScheme = () => current;
export const currentFinish = () => finish;
export const isDark = () => current === 'dark';
/** Thème translucide demandé (Verre, Verre or, Nuits de Ramadan). Le rendu peut retomber sur du plein. */
export const isGlass = () => finish !== 'classic';

function assignPalettes(s: Scheme, next: ThemeFinish) {
  const key = `${s}:${next === NUIT_FINISH ? 'nuits' : 'base'}`;
  finish = next;
  if (key === paletteKey) {
    current = s;
    return;
  }
  paletteKey = key;
  current = s;
  const nuit = next === NUIT_FINISH;
  Object.assign(theme, s === 'dark' ? (nuit ? NUIT_DARK : DARK) : nuit ? NUIT_LIGHT : LIGHT);
  Object.assign(brand, s === 'dark' ? (nuit ? NUIT_BRAND_DARK : BRAND_DARK) : nuit ? NUIT_BRAND_LIGHT : BRAND_LIGHT);
}

/** Réécrit les jetons du schéma en conservant le fini déjà choisi. */
export function applyScheme(s: Scheme) {
  assignPalettes(s, finish);
}

/** Schéma clair/sombre et fini (classique, verre, ou Nuits de Ramadan). */
export function applyVisual(s: Scheme, next: ThemeFinish = 'classic') {
  assignPalettes(s, next);
}

/** Espacements (grille de 4). */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;
/** Rayons. */
export const radius = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 } as const;
/** Typographie : police système (SF Pro sur iOS, toutes graisses + Dynamic Type) ; Amiri pour l'arabe. Une police KFGQPC ne passe pas la porte App Store. */
export const fonts = {
  arabic: 'Amiri_400Regular',
  arabicBold: 'Amiri_700Bold',
  quran: fontFamilyAllowed('AmiriQuran_400Regular') ? 'AmiriQuran_400Regular' : 'Amiri_400Regular',
} as const;
/** Cible tactile minimale (44 pt). */
export const hit = 44;
export const type = {
  display: { fontSize: 30, fontWeight: '800' as const, letterSpacing: -0.6, lineHeight: 36 },
  title: { fontSize: 22, fontWeight: '800' as const, letterSpacing: -0.3, lineHeight: 28 },
  headline: { fontSize: 18, fontWeight: '700' as const, letterSpacing: -0.2, lineHeight: 24 },
  body: { fontSize: 16, lineHeight: 23 },
  sub: { fontSize: 15, lineHeight: 21 },
  caption: { fontSize: 13, lineHeight: 18 },
  overline: { fontSize: 12, fontWeight: '800' as const, letterSpacing: 1.4 },
};
/**
 * Fonds pleins du thème Verre. Le flou est un effet ; le texte se pose sur ces couleurs
 * (ou sur un voile ≥ 0,88 qui s’en rapproche) pour rester AA. Montre et « Réduire la transparence » : ces fonds, sans flou.
 */
export const GLASS_SOLID = {
  light: '#F4F7F5',
  lightGold: '#FBF6E8',
  dark: '#121D19',
  darkGold: '#1A1710',
  /** Repli plein de Nuits de Ramadan (Réduire la transparence, montre, tvOS sans flou). */
  nuitLight: '#F4F6FB',
  nuitDark: '#10182B',
} as const;
export function glassSolidColor(): string {
  if (finish === NUIT_FINISH) return current === 'dark' ? GLASS_SOLID.nuitDark : GLASS_SOLID.nuitLight;
  const gold = finish === 'verre-or';
  if (current === 'dark') return gold ? GLASS_SOLID.darkGold : GLASS_SOLID.dark;
  return gold ? GLASS_SOLID.lightGold : GLASS_SOLID.light;
}
/** Voile ≥ 0,88 posé sur le flou. Le texte se mesure sur `glassSolidColor()`, pas sur le flou. */
export function glassWash(): string {
  return washOf(finish, current);
}
/** Liseré fin : or du croissant pour Verre or et Nuits de Ramadan. */
export function glassHairline(): string {
  if (finish === 'verre-or' || finish === NUIT_FINISH) return current === 'dark' ? 'rgba(240,212,138,0.72)' : 'rgba(122,84,16,0.45)';
  return current === 'dark' ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.85)';
}
/** Ombres douces (aucune en mode sombre : on s'appuie sur les surfaces). */
export function elevation(level: 0 | 1 | 2 | 3 = 1): ViewStyle {
  if (!level || current === 'dark') return {};
  if (Platform.OS === 'android') return { elevation: level * 2 };
  return { shadowColor: '#1F3A2E', shadowOpacity: 0.05 + 0.025 * level, shadowRadius: 6 + 6 * level, shadowOffset: { width: 0, height: 2 + level * 2 } };
}
/** Couleur + alpha (hex 6 chiffres). */
export const alpha = (hex: string, a: number) => hex + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');

/** Identité Zikru (référence) : splash, primaire clair, primaire sombre, or. */
export const identity = { splash: '#0F3D30', primaryLight: '#0E6B4F', primaryDark: '#3DBE8B', gold: '#D9B65C' } as const;
/** Palettes brutes, exposées pour les tests de contraste (scripts/test-contrast.mjs). */
export const palettes = { LIGHT, DARK, BRAND_LIGHT, BRAND_DARK, NUIT_LIGHT, NUIT_DARK, NUIT_BRAND_LIGHT, NUIT_BRAND_DARK };
const lum = (hex: string) => {
  const h = hex.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
/** Rapport de contraste WCAG 2.x entre deux couleurs hex à 6 chiffres. */
export function contrast(a: string, b: string): number {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** Couleur de texte lisible sur un fond donné (blanc ou encre sombre, le meilleur contraste). */
export function onColor(bg: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(bg)) return '#FFFFFF';
  return contrast('#FFFFFF', bg) >= contrast('#03140D', bg) ? '#FFFFFF' : '#03140D';
}
