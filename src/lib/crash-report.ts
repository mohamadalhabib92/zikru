/**
 * Rapports de plantage — préparés, jamais envoyés dans cette version.
 *
 * Aucun prestataire n’est choisi. Le drapeau reste faux tant que Mohamed n’a pas tranché.
 * Même avec l’accord de l’utilisateur, rien ne part.
 */

export const CRASH_REPORTS_ENABLED = false;
export const CRASH_REPORT_VENDOR: string | null = null;

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const COORD = /-?\d{1,3}\.\d{3,}/g;
const ARABIC = /[\u0600-\u06FF][\u0600-\u06FF\s\u064B-\u065F\u0670]*/g;

/** Retire e-mail, coordonnées et texte arabe avant tout envoi éventuel. */
export function scrubCrashText(input: string): string {
  return input.replace(EMAIL, '[email]').replace(COORD, '[coord]').replace(ARABIC, '[texte]').slice(0, 500);
}

export function crashReportAllowed(optIn: boolean): boolean {
  return CRASH_REPORTS_ENABLED && CRASH_REPORT_VENDOR !== null && optIn === true;
}

/** Point d’entrée unique. Sans prestataire, il ne fait rien. */
export function recordCrash(_message: string, optIn: boolean): boolean {
  if (!crashReportAllowed(optIn)) return false;
  return false;
}
