/**
 * Marques de démarrage locales (aucun envoi, aucun réseau).
 * boot : évaluation de ce module (importé en tête de la racine).
 * root-mount : premier rendu du layout.
 * interactive : premier effet après peinture de l’accueil ou de l’accueil guidé.
 */
export const STARTUP_BUDGET_MS = 1500;

export type StartupMark = { name: string; at: number };

type DeferHandle = { cancel?: () => void };

export type DeferHost = {
  runAfterInteractions?: (task: () => void) => DeferHandle;
  requestAnimationFrame?: (cb: () => void) => void;
  setTimeout: (cb: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
};

const marks: StartupMark[] = [];
let origin = 0;
let booted = false;
let logged = false;

export function startupNow(): number {
  const p = globalThis.performance;
  if (p && typeof p.now === 'function') return p.now();
  return Date.now();
}

/** Enregistre une marque une seule fois (les rendus suivants ne la déplacent pas). */
export function markStartup(name: string, at = startupNow()): number {
  const prev = marks.find((m) => m.name === name);
  if (prev) return prev.at;
  if (!booted) {
    origin = at;
    booted = true;
  }
  const rel = name === 'boot' ? 0 : Math.max(0, at - origin);
  marks.push({ name, at: rel });
  return rel;
}

export function startupTimeline() {
  const byName: Record<string, number> = {};
  for (const m of marks) byName[m.name] = m.at;
  const interactive = byName.interactive;
  return {
    marks: marks.map((m) => ({ ...m })),
    bootToRootMs: byName['root-mount'] ?? null,
    bootToInteractiveMs: interactive ?? null,
    budgetMs: STARTUP_BUDGET_MS,
    withinBudget: interactive == null ? null : interactive <= STARTUP_BUDGET_MS,
  };
}

/** Expose la chronologie sur globalThis pour les journaux Xcode / TestFlight. N’envoie rien. */
export function publishStartup() {
  const tl = startupTimeline();
  (globalThis as { __ZIKRU_STARTUP__?: unknown }).__ZIKRU_STARTUP__ = tl;
  return tl;
}

/** Journal local unique, une fois la marque interactive posée. */
export function logStartupOnce() {
  const tl = publishStartup();
  if (logged || tl.bootToInteractiveMs == null) return tl;
  logged = true;
  const dev = (globalThis as { __DEV__?: boolean }).__DEV__;
  if (dev !== false && typeof console !== 'undefined') console.log('[zikru-startup]', JSON.stringify(tl));
  return tl;
}

export function resetStartupMarks() {
  marks.length = 0;
  origin = 0;
  booted = false;
  logged = false;
}

/**
 * Lance `task` après la première peinture interactive.
 * Deux images, puis InteractionManager si l’hôte le fournit, sinon un délai 0.
 * L’annulation empêche l’exécution.
 */
export function scheduleAfterInteractive(task: () => void, host: DeferHost): () => void {
  let cancelled = false;
  let interaction: DeferHandle | undefined;
  let timeout: unknown;
  const run = () => {
    if (!cancelled) task();
  };
  const kick = () => {
    if (cancelled) return;
    if (host.runAfterInteractions) interaction = host.runAfterInteractions(run);
    else timeout = host.setTimeout(run, 0);
  };
  if (host.requestAnimationFrame) {
    host.requestAnimationFrame(() => {
      if (cancelled) return;
      if (host.requestAnimationFrame) host.requestAnimationFrame(kick);
      else kick();
    });
  } else kick();
  return () => {
    cancelled = true;
    interaction?.cancel?.();
    if (timeout != null) host.clearTimeout(timeout);
  };
}

markStartup('boot');
