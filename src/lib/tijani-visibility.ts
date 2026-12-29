/**
 * La voie Tijaniyya reste masquée tant que la personne ne l’a pas choisie.
 * Un usage déjà enregistré (cases du wird) la laisse visible, sans rien effacer.
 */
export function tijaniUsageDetected(done: unknown): boolean {
  if (!done || typeof done !== 'object') return false;
  for (const v of Object.values(done as Record<string, unknown>)) {
    if (Array.isArray(v) && v.length > 0) return true;
  }
  return false;
}

export function resolveTijaniVisible(explicit: unknown, done: unknown): boolean {
  if (explicit === true) return true;
  if (explicit === false) return false;
  return tijaniUsageDetected(done);
}
