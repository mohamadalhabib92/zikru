/**
 * Habillage enregistré (classique, Verre, Verre or, Nuits de Ramadan).
 * Module pur : aucun import React Native. Les jetons de couleur vivent dans `src/ui/theme.ts`.
 *
 * Une suggestion saisonnière ne réécrit jamais le choix enregistré.
 * « Réduire la transparence » et la montre coupent le flou : le texte se pose sur un fond plein.
 */

export const THEME_FINISHES = ['classic', 'verre', 'verre-or', 'nuits'] as const;
export type ThemeFinish = (typeof THEME_FINISHES)[number];

/** Identifiant stocké du thème saisonnier « Nuits de Ramadan ». */
export const NUIT_FINISH: ThemeFinish = 'nuits';

export const PREMIUM_FINISHES = ['verre', 'verre-or'] as const;

/** Clés obligatoires des palettes `theme` (clair, sombre, et les deux variantes saisonnières). */
export const REQUIRED_THEME_KEYS = [
  'bg', 'surface', 'surfaceAlt', 'text', 'muted', 'primary', 'onPrimary', 'accent', 'border',
  'danger', 'dangerBg', 'success', 'successBg', 'warning', 'warningBg', 'info', 'infoBg',
] as const;

/** Clés obligatoires des palettes `brand`. */
export const REQUIRED_BRAND_KEYS = [
  'brown', 'brownDark', 'brownSoft', 'cream', 'paper', 'ink', 'inkMuted', 'line',
  'gold', 'goldDeep', 'goldSoft', 'green', 'greenDeep', 'greenSoft', 'greenTint',
  'purple', 'purpleDeep', 'indigo', 'blue', 'blueSoft', 'teal', 'violet', 'rust',
  'wazifa', 'hailala', 'wirdGreen', 'hero', 'heroText', 'heroMuted', 'onGreen',
] as const;

/**
 * Voile du verre (le texte ne se pose pas sur le flou). Alpha ≥ 0,88 pour se rapprocher du fond plein mesuré.
 * `classic` couvre aussi Verre (même voile que le thème émeraude). Verre or et Nuits ont le leur.
 */
export const GLASS_WASH = {
  classic: { light: 'rgba(255,252,247,0.88)', dark: 'rgba(18,29,25,0.88)' },
  'verre-or': { light: 'rgba(251,246,232,0.88)', dark: 'rgba(26,23,16,0.88)' },
  nuits: { light: 'rgba(244,246,251,0.90)', dark: 'rgba(7,11,22,0.90)' },
} as const;

export function washOf(finish: ThemeFinish, scheme: 'light' | 'dark'): string {
  const key = finish === 'nuits' ? 'nuits' : finish === 'verre-or' ? 'verre-or' : 'classic';
  return GLASS_WASH[key][scheme];
}

/** Alpha final d’un `rgba(r,g,b,a)`. 0 si la chaîne n’est pas un voile. */
export function washAlpha(rgba: string): number {
  const m = /rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([0-9.]+)\s*\)/.exec(rgba);
  return m ? Number(m[1]) : 0;
}

const KNOWN = new Set<string>(THEME_FINISHES);

/** Valeur enregistrée. Absente, nulle ou inconnue → classique. Ne remplace jamais un choix connu. */
export function coerceThemeFinish(raw: unknown): ThemeFinish {
  return typeof raw === 'string' && KNOWN.has(raw) ? (raw as ThemeFinish) : 'classic';
}

export type StoredThemePrefs = { themeFinish?: unknown };

/** Relit un réglage sauvegardé sans y injecter Nuits de Ramadan. */
export function readStoredFinish(saved: StoredThemePrefs | null | undefined): ThemeFinish {
  return coerceThemeFinish(saved?.themeFinish);
}

/** Verre et Verre or sont Premium. Nuits de Ramadan reste disponible sans abonnement. */
export function finishNeedsPremium(finish: ThemeFinish): boolean {
  return finish === 'verre' || finish === 'verre-or';
}

/**
 * Fini peint. Si le droit Premium manque, Verre retombe sur classique à l’écran
 * sans effacer la valeur enregistrée.
 */
export function paintFinish(stored: ThemeFinish, themesOn: boolean): ThemeFinish {
  if (finishNeedsPremium(stored) && !themesOn) return 'classic';
  return stored;
}

/**
 * Mettre en avant Nuits de Ramadan pendant le mois, sans le sélectionner.
 * Faux si le mois n’est pas en cours, ou si ce thème est déjà le choix enregistré.
 */
export function seasonalHighlight(duringRamadan: boolean, stored: unknown): boolean {
  if (!duringRamadan) return false;
  return coerceThemeFinish(stored) !== NUIT_FINISH;
}

export type VisualKind = { watch: boolean; tv: boolean };
export type VisualTierName = 'full' | 'lite' | 'solid';
export type VisualTierResult = {
  blur: boolean;
  motion: boolean;
  tier: VisualTierName;
  intensity: number;
  tv: boolean;
};

/**
 * Plein (pas de flou) si « Réduire la transparence » est actif ou si l’écran est une montre.
 * tvOS : flou léger. « Réduire les animations » coupe le mouvement, pas le flou.
 */
export function resolveVisualTier(reduceTransparency: boolean, reduceMotion: boolean, kind: VisualKind): VisualTierResult {
  const { watch, tv } = kind;
  if (reduceTransparency || watch) return { blur: false, motion: !reduceMotion, tier: 'solid', intensity: 0, tv };
  if (tv) return { blur: true, motion: !reduceMotion, tier: 'lite', intensity: 18, tv: true };
  return { blur: true, motion: !reduceMotion, tier: 'full', intensity: 48, tv: false };
}

/** Chrome du lecteur : verre seulement si l’encre et le texte secondaire passent AA sur le fond plein de repli. */
export function readerChromeGlass(ink: string, muted: string, solid: string, glassOn: boolean, contrastOf: (fg: string, bg: string) => number): boolean {
  if (!glassOn) return false;
  return contrastOf(ink, solid) >= 4.5 && contrastOf(muted, solid) >= 4.5;
}

/**
 * Libellés du thème saisonnier. en / ar / de sont aussi dans les catalogues générés.
 * L’italien (langue « à relire ») n’a pas de catalogue chargé au démarrage : ces chaînes servent à l’affichage.
 */
export const SEASONAL_UI: Record<string, { en: string; ar: string; de: string; it: string }> = {
  'Nuits de Ramadan': {
    en: 'Ramadan Nights',
    ar: 'ليالي رمضان',
    de: 'Ramadan-Nächte',
    it: 'Notti di Ramadan',
  },
  'Nuits de Ramadan · Suggéré': {
    en: 'Ramadan Nights · Suggested',
    ar: 'ليالي رمضان · مقترح',
    de: 'Ramadan-Nächte · Vorschlag',
    it: 'Notti di Ramadan · Suggerito',
  },
  'Nuits de Ramadan : indigo de minuit, émeraude et or du croissant. Le verre devient un fond plein si vous réduisez la transparence.': {
    en: 'Ramadan Nights: midnight indigo, emerald and crescent gold. Glass becomes a solid background if you turn on Reduce Transparency.',
    ar: 'ليالي رمضان: نيلي منتصف الليل، وزمرد، وذهب الهلال. يصبح الزجاج خلفية صلبة إذا قلّلت الشفافية.',
    de: 'Ramadan-Nächte: mitternachtsblaues Indigo, Smaragd und Sichelgold. Glas wird zu einem deckenden Hintergrund, wenn Sie die Transparenz reduzieren.',
    it: 'Notti di Ramadan: indaco di mezzanotte, smeraldo e oro della mezzaluna. Il vetro diventa un fondo pieno se riduci la trasparenza.',
  },
  'Proposé pendant le Ramadan. Votre choix de thème n’est pas modifié.': {
    en: 'Suggested during Ramadan. Your theme choice is not changed.',
    ar: 'يُقترح خلال رمضان. اختيارك للنسق لا يتغيّر.',
    de: 'Während des Ramadan vorgeschlagen. Ihre Themenwahl bleibt unverändert.',
    it: 'Proposto durante il Ramadan. La tua scelta del tema non viene modificata.',
  },
};

export function seasonalUi(fr: string, lang: string): string | null {
  const row = SEASONAL_UI[fr.replace(/\s+/g, ' ').trim()];
  if (!row) return null;
  if (lang === 'en') return row.en;
  if (lang === 'ar') return row.ar;
  if (lang === 'de') return row.de;
  if (lang === 'de-CH') return row.de.replace(/ß/g, 'ss');
  if (lang === 'it') return row.it;
  return null;
}
