/**
 * Machine à états Bluetooth exposée à l’interface.
 * Cinq états actifs + repos : idle, scanning, connecting, ready, lost, reconnecting.
 * Libellés français (clés L()) : déconnecté, recherche, connexion, prêt, perdu, reconnexion.
 */

export type BleUiPhase = 'idle' | 'scanning' | 'connecting' | 'ready' | 'lost' | 'reconnecting';

export const BLE_UI_PHASES: readonly BleUiPhase[] = ['idle', 'scanning', 'connecting', 'ready', 'lost', 'reconnecting'];

/** Clé française passée à L() — jamais « bague ». */
export const BLE_UI_PHASE_LABEL: Record<BleUiPhase, string> = {
  idle: 'déconnecté',
  scanning: 'recherche',
  connecting: 'connexion',
  ready: 'prêt',
  lost: 'perdu',
  reconnecting: 'reconnexion',
};

export const BLE_UI_PHASE_HELP: Record<BleUiPhase, string> = {
  idle: 'Aucun appareil connecté.',
  scanning: 'Recherche d’un compteur Bluetooth à proximité…',
  connecting: 'Connexion en cours…',
  ready: 'Prêt : chaque appui compte.',
  lost: 'Lien perdu avec le compteur Bluetooth.',
  reconnecting: 'Reconnexion au compteur Bluetooth…',
};

export type BlePhaseInput = {
  status: string;
  scanning: boolean;
  auto: string;
  linkLost?: boolean;
};

export function bleUiPhase(s: BlePhaseInput): BleUiPhase {
  if (s.status === 'connecté') return 'ready';
  if (s.status === 'connexion') return 'connecting';
  if (s.linkLost && s.status !== 'reconnexion' && s.auto !== 'recherche') return 'lost';
  if (s.status === 'reconnexion' || s.auto === 'recherche') return 'reconnecting';
  if (s.scanning) return 'scanning';
  if (s.status === 'erreur' || s.linkLost) return 'lost';
  return 'idle';
}

export type BlePhaseEvent = 'scan' | 'connect' | 'ready' | 'drop' | 'reconnect' | 'idle' | 'fail';

/** Transitions pures pour les tests : recherche → connexion → prêt → perdu → reconnexion → prêt. */
export function nextBleUiPhase(phase: BleUiPhase, event: BlePhaseEvent): BleUiPhase {
  if (event === 'idle') return 'idle';
  if (event === 'fail') return 'lost';
  if (event === 'scan') return phase === 'ready' ? 'ready' : 'scanning';
  if (event === 'connect') return 'connecting';
  if (event === 'ready') return 'ready';
  if (event === 'drop') return phase === 'ready' || phase === 'connecting' ? 'lost' : phase;
  if (event === 'reconnect') return phase === 'lost' || phase === 'idle' || phase === 'reconnecting' ? 'reconnecting' : phase;
  return phase;
}

export function bleUiPhaseTone(phase: BleUiPhase): 'neutral' | 'success' | 'warning' | 'danger' | 'info' {
  if (phase === 'ready') return 'success';
  if (phase === 'connecting') return 'info';
  if (phase === 'scanning' || phase === 'reconnecting') return 'warning';
  if (phase === 'lost') return 'danger';
  return 'neutral';
}
