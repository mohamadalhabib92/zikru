/**
 * Accueil guidé court (3 étapes, plafond 4, budget 60 s) et conservation des données déjà là.
 * Logique pure : ne lit pas le stockage, n’écrit rien, n’efface aucun compteur.
 */
export const ONBOARDING_STEPS = ['lang', 'place', 'reminders'] as const;
export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number];

/** Plafond d’étapes affichées. Le parcours livré en a 3. */
export const ONBOARDING_MAX_STEPS = 4;
/** Temps visé pour un nouveau compte, étapes comprises. */
export const ONBOARDING_MAX_SECONDS = 60;
/** Budget par étape (langue+lieu déjà choisis par défaut : un tap suffit). */
export const ONBOARDING_STEP_SECONDS = 15;

/** Langues mises en avant à la première étape. Les autres restent disponibles. */
export const ONBOARDING_PRIMARY_LANGS = ['fr', 'en', 'ar'] as const;

/** Passer une étape : la suivante, ou la fin si c’était la dernière. Aucune autorisation ici. */
export function skipOnboardingStep(index: number, steps: readonly string[] = ONBOARDING_STEPS): { index: number; done: boolean } {
  if (index >= steps.length - 1) return { index: steps.length - 1, done: true };
  return { index: index + 1, done: false };
}

/** Une autorisation ne part que si la personne a touché le bouton prévu. */
export function permissionRequestAllowed(userTapped: boolean): boolean {
  return userTapped === true;
}

export type SettingsReadStatus = 'missing' | 'ok' | 'corrupt' | 'error';

export type OnboardingProbe = {
  settingsStatus: SettingsReadStatus;
  /** Document brut de la clé `settings`, ou null s’il manque. */
  settings: unknown;
  /**
   * Autres clés locales déjà présentes (tasbih, zikrs, ramadan, lecture…).
   * Une valeur illisible est `{ unreadable: true }` : on ne force pas l’accueil guidé.
   */
  blobs: Record<string, unknown>;
};

export function onboardingWithinBudget(steps: readonly string[] = ONBOARDING_STEPS): boolean {
  return steps.length >= 1 && steps.length <= ONBOARDING_MAX_STEPS && steps.length * ONBOARDING_STEP_SECONDS <= ONBOARDING_MAX_SECONDS;
}

/** Achève l’accueil sans retirer aucun champ déjà enregistré. */
export function withOnboardingComplete<T extends Record<string, unknown>>(prev: T): T & { onboarded: true } {
  return { ...prev, onboarded: true };
}

function asRecord(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  return v as Record<string, unknown>;
}

function placeChosen(place: unknown): boolean {
  const p = asRecord(place);
  return p?.source === 'gps' || p?.source === 'manual';
}

function nonEmptyObject(v: unknown): boolean {
  return !!asRecord(v) && Object.keys(v as object).length > 0;
}

/** true si un autre document prouve un usage déjà commencé (compteurs, lecture, suivi). */
export function blobsProveUse(blobs: Record<string, unknown>): boolean {
  for (const v of Object.values(blobs)) {
    if (asRecord(v)?.unreadable === true) return true;
  }
  const t = asRecord(blobs.tasbih);
  if (t) {
    const n = (k: string) => (typeof t[k] === 'number' && (t[k] as number) > 0);
    if (n('count') || n('total') || n('deviceCount') || n('watchCount') || n('externalTotal')) return true;
    if (Array.isArray(t.sessions) && t.sessions.length > 0) return true;
  }
  if (Array.isArray(blobs.zikrs) && blobs.zikrs.length > 0) return true;
  if (nonEmptyObject(blobs['growth-days']) || nonEmptyObject(blobs['growth-prayed']) || nonEmptyObject(blobs['growth-tasks'])) return true;
  if (Array.isArray(blobs['growth-habits']) && blobs['growth-habits'].length > 0) return true;
  const ram = asRecord(blobs.ramadan);
  if (ram) {
    if (ram.mode === 'off' || ram.override || ram.confirmed || ram.makeup === true) return true;
    const zakat = asRecord(ram.zakat);
    if (zakat?.on === true) return true;
    const notif = asRecord(ram.notif);
    if (notif?.suhur === true || notif?.iftar === true) return true;
    if (nonEmptyObject(ram.log)) return true;
  }
  if (blobs['quran-last']) return true;
  if (blobs['qr-khatma']) return true;
  if (Array.isArray(blobs['qr-days']) && blobs['qr-days'].length > 0) return true;
  if (nonEmptyObject(blobs['hifz-cards'])) return true;
  const marks = asRecord(blobs['qr-marks']);
  if (marks) {
    if (Array.isArray(marks.bookmarks) && marks.bookmarks.length > 0) return true;
    if (nonEmptyObject(marks.notes) || nonEmptyObject(marks.hl)) return true;
  }
  return false;
}

/**
 * true : ne pas afficher l’accueil guidé.
 * Un compte déjà terminé, un réglage ancien sans le drapeau, un lieu choisi,
 * des compteurs ou une lecture enregistrée passent directement à l’app.
 * Un stockage illisible n’est pas réinitialisé.
 * `onboarded: false` explicite et rien d’autre (nouveau compte, ou après effacement) : on affiche.
 */
/**
 * Le drapeau en mémoire gagne tout de suite (fin d’accueil, écriture disque encore en cours).
 * Sinon on attend la lecture disque, qui couvre les comptes anciens.
 */
export function resolveOnboardingGate(memoryOnboarded: boolean, probe: { ready: boolean; skip: boolean }): { ready: boolean; skip: boolean } {
  if (memoryOnboarded) return { ready: true, skip: true };
  return probe;
}

export function shouldSkipOnboarding(probe: OnboardingProbe): boolean {
  if (probe.settingsStatus === 'corrupt' || probe.settingsStatus === 'error') return true;
  if (blobsProveUse(probe.blobs)) return true;
  if (probe.settingsStatus === 'missing') return false;
  const s = asRecord(probe.settings);
  if (!s) return true;
  if (s.onboarded === true) return true;
  if (!Object.prototype.hasOwnProperty.call(s, 'onboarded')) return true;
  if (s.reminders === true) return true;
  if (placeChosen(s.place)) return true;
  return false;
}
