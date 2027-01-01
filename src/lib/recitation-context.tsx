import { createContext, useContext, type ReactNode } from 'react';
import { audioNativeReady } from './audio-native';
import type { Step } from './recitation';
import { SLEEP_OFF, type Sleep } from './sleep-timer';
import type { useRecitation } from './use-recitation';

/**
 * Lecteur de récitation global (un seul pour toute l’app) : la lecture continue quand on quitte la sourate
 * (mini-lecteur persistant), enchaîne la sourate suivante si « Lecture continue » est activée, et porte la
 * minuterie de sommeil. Les lecteurs Kahf et Nasheed restent séparés ; la séance Hifz garde son propre lecteur.
 *
 * use-recitation n’est chargé que si ExpoAudio est dans le binaire. Sinon le fournisseur reste inerte
 * et l’ouverture de l’app continue.
 */
export type Next = 'surah' | ((queue: Step[]) => Step[] | null);
type Rec = ReturnType<typeof useRecitation>;
export type GlobalRec = Omit<Rec, 'start'> & {
  start: (queue: Step[], pos?: number, loop?: boolean, o?: { next?: Next }) => Promise<void>;
  sleep: Sleep;
  setSleep: (choice: number | 'surah' | 'off') => void;
};

export const RecitationCtx = createContext<GlobalRec | null>(null);

const SILENT: GlobalRec = {
  queue: [],
  pos: -1,
  playing: false,
  loading: false,
  holding: false,
  error: null,
  loop: false,
  step: null,
  player: null,
  start: async () => {},
  pause: () => {},
  resume: () => {},
  stop: () => {},
  skip: () => {},
  setLoop: () => {},
  sleep: SLEEP_OFF,
  setSleep: () => {},
} as unknown as GlobalRec;

export function RecitationProvider({ children }: { children: ReactNode }) {
  if (!audioNativeReady()) return <RecitationCtx.Provider value={SILENT}>{children}</RecitationCtx.Provider>;
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { RecitationProviderLive } = require('./recitation-provider-live') as typeof import('./recitation-provider-live');
  /* eslint-enable @typescript-eslint/no-require-imports */
  return <RecitationProviderLive>{children}</RecitationProviderLive>;
}

export function useGlobalRecitation(): GlobalRec {
  const c = useContext(RecitationCtx);
  if (!c) throw new Error('RecitationProvider manquant');
  return c;
}
/** Variante tolérante (mini-lecteur, séance hifz) : null hors fournisseur. */
export const useMaybeGlobalRecitation = () => useContext(RecitationCtx);
/** Espace à réserver en bas des listes quand le mini-lecteur est affiché (pour ne rien masquer). */
export const useMiniPlayerInset = () => {
  const rec = useContext(RecitationCtx);
  return rec && (rec.pos >= 0 || rec.error) ? 72 : 0;
};
