/**
 * Retour du tasbih : palier, silence, enchaînement après la prière, boutons de volume.
 * Les boutons de volume ne sont pas interceptables sans module natif dédié : l’option reste masquée.
 */
export type TasbihHaptic = 'off' | 'light' | 'normal';

export const TASBIH_MARKS = [33, 66, 99, 100] as const;

/** Force du retour pour le compte atteint après l’appui. */
export function tasbihHapticLevel(count: number, mode: TasbihHaptic, silent: boolean): 'none' | 'tap' | 'mark' {
  if (silent || mode === 'off') return 'none';
  if ((TASBIH_MARKS as readonly number[]).includes(count)) return 'mark';
  return mode === 'light' ? 'tap' : 'tap';
}

export function isTasbihMark(count: number): boolean {
  return (TASBIH_MARKS as readonly number[]).includes(count);
}

/** Enchaînement après la prière : 33, puis 33, puis 34. Les textes restent ceux déjà sourcés. */
export const AFTER_PRAYER_CHAIN = [
  { dhikrId: 'subhanallah', target: 33 },
  { dhikrId: 'alhamdulillah', target: 33 },
  { dhikrId: 'allahuakbar', target: 34 },
] as const;

export function nextChainStep(dhikrId: string, count: number, target: number): (typeof AFTER_PRAYER_CHAIN)[number] | null {
  const i = AFTER_PRAYER_CHAIN.findIndex((s) => s.dhikrId === dhikrId && s.target === target);
  if (i < 0 || count < target) return null;
  return AFTER_PRAYER_CHAIN[i + 1] ?? null;
}

/** Aucune plateforme de ce projet n’expose les boutons de volume à l’app sans module natif. */
export function volumeCountSupported(): boolean {
  return false;
}
