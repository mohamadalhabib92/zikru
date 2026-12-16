/**
 * Libellé de bouton : deux lignes au plus, sans réduction de police.
 * La hauteur minimale reste une cible tactile de 44 pt, y compris en grand Dynamic Type et en arabe.
 */
export const BUTTON_MIN_HEIGHT = 44;
export const BUTTON_LABEL_LINES = 2;

export function buttonLabelProps(): { numberOfLines: 2; adjustsFontSizeToFit: false } {
  return { numberOfLines: BUTTON_LABEL_LINES, adjustsFontSizeToFit: false };
}
