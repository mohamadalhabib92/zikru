import { scheduleAfterInteractive } from './startup-timing';

/**
 * Après la première peinture.
 * React Native 0.88 a retiré InteractionManager (« use requestIdleCallback »).
 * On attend deux images, puis requestIdleCallback s’il existe, sinon un délai 0.
 */
export function afterInteractive(task: () => void): () => void {
  const g = globalThis as {
    requestIdleCallback?: (cb: () => void) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  return scheduleAfterInteractive(task, {
    runAfterInteractions: g.requestIdleCallback
      ? (fn) => {
          const id = g.requestIdleCallback!(() => fn());
          return { cancel: () => g.cancelIdleCallback?.(id) };
        }
      : undefined,
    requestAnimationFrame: (cb) => {
      requestAnimationFrame(() => cb());
    },
    setTimeout: (cb, ms) => setTimeout(cb, ms),
    clearTimeout: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
  });
}
