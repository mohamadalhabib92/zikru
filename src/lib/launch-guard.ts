/**
 * Filet de démarrage. Metro signale comme fatale toute erreur levée pendant
 * l’évaluation d’un module, même si l’appelant est dans un try/catch
 * (`guardedLoadModule` → `ErrorUtils.reportFatalError`). expo-updates transforme
 * ensuite cette erreur en abort. Ce garde enregistre l’erreur pour l’écran de
 * secours et n’appelle pas le gestionnaire fatal précédent.
 */
export type LaunchError = { message: string; stack: string };

let last: LaunchError | null = null;
const listeners = new Set<(error: LaunchError) => void>();
let installed = false;

function asLaunchError(error: unknown): LaunchError {
  if (error instanceof Error) return { message: error.message || error.name, stack: error.stack ?? '' };
  return { message: String(error), stack: '' };
}

export function noteLaunchError(error: unknown): LaunchError {
  last = asLaunchError(error);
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

export function subscribeLaunchError(listener: (error: LaunchError) => void): () => void {
  listeners.add(listener);
  if (last) listener(last);
  return () => listeners.delete(listener);
}

export function clearLaunchError() {
  last = null;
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

installLaunchGuard();
