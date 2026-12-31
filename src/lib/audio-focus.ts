/**
 * Un seul audio à la fois dans l’application.
 *
 * Démarrer une lecture retire la main à la précédente : elle s’arrête et libère sa source.
 * L’adhan lancé par une notification de prière ne passe pas par ici.
 */

export type AudioRelease = () => void;

type Slot = { id: string; release: AudioRelease; generation: number };

let active: Slot | null = null;
let seq = 0;
const starting = new Set<string>();

/** Prend la main. La lecture précédente est arrêtée avant que la nouvelle ne commence. */
export function claimAudio(id: string, release: AudioRelease): number {
  if (active && active.id !== id) {
    const prev = active;
    active = null;
    try {
      prev.release();
    } catch {
      // un lecteur déjà démonté ne doit pas bloquer le suivant
    }
  }
  seq += 1;
  active = { id, release, generation: seq };
  return seq;
}

export function releaseAudio(id: string) {
  if (active?.id === id) active = null;
}

export function audioOwner(): string | null {
  return active?.id ?? null;
}

export function audioIsCurrent(id: string, generation: number): boolean {
  return !!active && active.id === id && active.generation === generation;
}

/** Un second appui pendant le démarrage est ignoré. */
export function beginAudioStart(id: string): boolean {
  if (starting.has(id)) return false;
  starting.add(id);
  return true;
}

export function endAudioStart(id: string) {
  starting.delete(id);
}

/** Réservé aux tests. */
export function resetAudioFocus() {
  active = null;
  starting.clear();
  seq = 0;
}
