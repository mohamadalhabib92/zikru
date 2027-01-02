/**
 * Filet de démarrage. Metro signale comme fatale toute erreur levée pendant
 * l’évaluation d’un module, même si l’appelant est dans un try/catch
 * (`guardedLoadModule` → `ErrorUtils.reportFatalError`). expo-updates transforme
 * ensuite cette erreur en abort. Ce garde enregistre l’erreur pour l’écran de
 * secours et n’appelle pas le gestionnaire fatal précédent.
 */
export type LaunchError = { message: string; stack: string; name: string };

const MAX_LAUNCH_ERRORS = 10;
const errors: LaunchError[] = [];
let last: LaunchError | null = null;
const listeners = new Set<(error: LaunchError) => void>();
let installed = false;

function asLaunchError(error: unknown): LaunchError {
  if (error instanceof Error) return { name: error.name || 'Error', message: error.message || error.name, stack: error.stack ?? '' };
  return { name: 'Error', message: String(error), stack: '' };
}

/** Nom, message et les 15 premières frames : l’alerte native n’avait que le message. */
export function formatLaunchAlert(error: LaunchError, name = error.name || 'Error'): string {
  const frames = (error.stack || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 15);
  return [`${name}: ${error.message}`, ...frames].join('\n');
}

/** La première erreur reste en tête. Metro peut en signaler une autre ensuite, qui masquait la cause. */
export function formatLaunchReport(list: LaunchError[] = errors): string {
  if (!list.length) return '';
  const [first, ...rest] = list;
  const parts = ['Première erreur', formatLaunchAlert(first)];
  if (rest.length) {
    parts.push('', `Ensuite (${rest.length})`);
    rest.forEach((error, index) => {
      parts.push('', `${index + 2}. ${formatLaunchAlert(error)}`);
    });
  }
  return parts.join('\n');
}

export function noteLaunchError(error: unknown): LaunchError {
  last = asLaunchError(error);
  if (errors.length < MAX_LAUNCH_ERRORS) errors.push(last);
  // L’alerte native reste joignable même si React ne monte pas l’écran de secours.
  try {
    // Import tardif : le garde est chargé avant Expo Router.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const alert = require('./launch-alert') as typeof import('./launch-alert');
    alert.noteLaunchAlert(formatLaunchReport());
  } catch {
    /* pas de module natif : l’écran de secours suffit s’il monte */
  }
  for (const listener of listeners) {
    try {
      listener(last);
    } catch {
      /* l’écran de secours ne doit pas relancer l’erreur */
    }
  }
  return last;
}

export function lastLaunchError(): LaunchError | null {
  return last;
}

export function launchErrors(): LaunchError[] {
  return errors.slice();
}

export function firstLaunchError(): LaunchError | null {
  return errors[0] ?? null;
}

export function subscribeLaunchError(listener: (error: LaunchError) => void): () => void {
  listeners.add(listener);
  if (last) listener(last);
  return () => listeners.delete(listener);
}

export function clearLaunchError() {
  last = null;
  errors.length = 0;
}

type ErrorUtilsLike = {
  getGlobalHandler?: () => ((error: unknown, isFatal?: boolean) => void) | undefined;
  setGlobalHandler?: (handler: (error: unknown, isFatal?: boolean) => void) => void;
};

export function installLaunchGuard(utils: ErrorUtilsLike | undefined = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils) {
  if (installed || !utils?.setGlobalHandler) return;
  installed = true;
  const previous = utils.getGlobalHandler?.();
  utils.setGlobalHandler((error, isFatal) => {
    noteLaunchError(error);
    // Une erreur non fatale garde le comportement précédent (journal).
    // Une erreur fatale reste dans l’app : pas d’abort expo-updates.
    if (!isFatal) previous?.(error, isFatal);
  });
}

try {
  installLaunchGuard();
} catch {
  /* le garde ne doit pas empêcher le chargement de la route */
}
