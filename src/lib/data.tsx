import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { emitClicks } from './community/clicks';
import { bleCounter, type BleCursor } from './ble/manager';
import { mergePresets, SEED_CONTENT, type ContentItem } from './content';
import { feedback } from './feedback';
import { tapHaptic } from '@/ui/ds';
import { afterInteractive } from './startup-defer';
import { durable, flushStorage, loadJSON, onStorageCleared, storageKey, uid, usePersistentState } from './storage';
import { tasbihHapticLevel, type TasbihHaptic } from './tasbih-feel';
import { closeSession, type ClickSource, type Tasbih } from './tasbih-core';
import { createTasbihStore } from './tasbih-store';

/**
 * Données locales partagées.
 * Le compteur de dhikr passe par un magasin durable (tasbih-store.ts) : chaque appui est en mémoire
 * immédiatement, écrit sans attendre (écritures sérialisées, atomiques, réessayées et signalées),
 * forcé sur disque au passage en arrière-plan, et rejoué s'il a eu lieu pendant le chargement.
 * MMKV / SQLite ne fonctionnent pas dans la PWA (GitHub Pages) : AsyncStorage/localStorage partout.
 */
export type { Tasbih, TasbihSession } from './tasbih-core';

/** Magasin unique du compteur (hors React : le Bluetooth et l'arrière-plan y accèdent aussi). */
export const tasbihStore = createTasbihStore({ durable, key: storageKey('tasbih'), makeDev: () => uid('d-') });
onStorageCleared(() => tasbihStore.reset());

/** Force l'écriture du compteur et des autres données (arrière-plan, fermeture de l'onglet). */
function flushAll() {
  void tasbihStore.flush();
  void flushStorage();
}

type Ctx = {
  content: ContentItem[];
  setContent: (f: (c: ContentItem[]) => ContentItem[]) => void;
  tasbih: Tasbih;
  setTasbih: (f: (t: Tasbih) => Tasbih) => void;
  /** Ajoute n appuis (bouton à l'écran, compteur Bluetooth ou clavier) avec retour haptique/sonore. */
  addClicks: (n: number, source: ClickSource, cursor?: BleCursor) => void;
  increment: () => void;
  undoLast: () => void;
  saveSession: () => void;
  ready: boolean;
};
const C = createContext<Ctx | null>(null);
const ReadyC = createContext(false);

const addClicks = (n: number, source: ClickSource, cursor?: BleCursor) => {
  const r = tasbihStore.addClicks(n, source, cursor);
  if (!r.added) return; // rafale Bluetooth déjà comptée
  const p = bleCounter.state.prefs;
  const feel = tasbihFeel;
  const level = tasbihHapticLevel(tasbihStore.get().count, feel.haptic, feel.silent);
  if (level !== 'none' && p.haptics) {
    tapHaptic(level === 'mark' ? 'success' : 'light');
    feedback(level === 'mark' ? 'mark' : r.cycleCompleted ? 'cycle' : 'tap', { sound: p.sound && !feel.silent, haptics: true });
  } else if (p.sound && !feel.silent) {
    feedback(r.cycleCompleted ? 'cycle' : 'tap', { sound: true, haptics: false });
  }
  if (r.cycleCompleted && source !== 'manuel') void bleCounter.vibrate();
  emitClicks(r.added, source);
};
const undoLast = () => tasbihStore.undoLast();
const setTasbih = (f: (t: Tasbih) => Tasbih) => tasbihStore.set(f);
const increment = () => addClicks(1, 'manuel');
let tasbihFeel: { haptic: TasbihHaptic; silent: boolean } = { haptic: 'normal', silent: false };
export function setTasbihFeel(next: { haptic: TasbihHaptic; silent: boolean }) {
  tasbihFeel = next;
}
void loadJSON<{ haptic?: TasbihHaptic; silent?: boolean }>('tasbih-feel', {}).then((v) => {
  tasbihFeel = { haptic: v.haptic === 'off' || v.haptic === 'light' ? v.haptic : 'normal', silent: v.silent === true };
});
/** Bouton « Enregistrer la session » : ligne séparée et close (les fins d'étape automatiques, elles, se regroupent). */
const saveSession = () => tasbihStore.set((t) => closeSession(t, uid('s'), new Date().toISOString(), { explicit: true }));

export function DataProvider({ children }: { children: ReactNode }) {
  const [content, setContent, r1] = usePersistentState<ContentItem[]>('content', SEED_CONTENT);
  useEffect(() => {
    if (!r1) return;
    const next = mergePresets(content);
    if (next !== content) setContent(next);
    // Une fois le stockage lu : on ajoute seulement les présets dont l’identifiant manque.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r1]);
  const tasbih = useSyncExternalStore(tasbihStore.subscribe, tasbihStore.get, tasbihStore.get);
  const r2 = useSyncExternalStore(tasbihStore.subscribe, tasbihStore.ready, tasbihStore.ready);

  useEffect(() => {
    void tasbihStore.load();
    // Curseurs Bluetooth enregistrés avec le compte (aucun double comptage après un arrêt brutal).
    bleCounter.setCursorStore({ get: tasbihStore.cursor, set: (c) => tasbihStore.setCursor(c), drop: (id) => tasbihStore.dropCursor(id) });
    bleCounter.setCounterSnap(() => {
      const t = tasbihStore.get();
      return { zikrId: t.dhikrId, count: t.count, session: t.firstAt != null ? `ouverte:${t.dhikrId}:${t.firstAt}` : `ouverte:${t.dhikrId}` };
    });
    // Pont compteur Bluetooth / clavier → compteur de session (actif sur tous les écrans).
    const off = bleCounter.onClicks((n, src, cursor) => addClicks(n, src === 'clavier' ? 'clavier' : src === 'simulation' ? 'manuel' : 'bluetooth', src === 'bluetooth' ? cursor : undefined));
    // Écriture forcée au passage en arrière-plan (iOS/Android) et à la fermeture/masquage de l'onglet (web).
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') flushAll();
    });
    const hide = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'hidden') flushAll();
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('pagehide', hide);
      document.addEventListener('visibilitychange', hide);
    }
    return () => {
      off();
      sub.remove();
      bleCounter.setCursorStore(null);
      bleCounter.setCounterSnap(null);
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('pagehide', hide);
        document.removeEventListener('visibilitychange', hide);
      }
    };
  }, []);
  // Reconnexion Bluetooth seulement après la première peinture, et une fois le compteur chargé
  // (aucun appui rattrapé ne peut être perdu ; le scan ne bloque pas l’accueil).
  useEffect(() => {
    if (!r2) return;
    return afterInteractive(() => {
      void bleCounter.init();
    });
  }, [r2]);

  const ready = r1 && r2;
  return (
    <ReadyC.Provider value={ready}>
      <C.Provider value={{ content, setContent, tasbih, setTasbih, addClicks, increment, undoLast, saveSession, ready }}>{children}</C.Provider>
    </ReadyC.Provider>
  );
}

export function useData() {
  const v = useContext(C);
  if (!v) throw new Error('DataProvider manquant');
  return v;
}
/** Prêt ou non, sans se redessiner à chaque appui du compteur. */
export function useDataReady() {
  return useContext(ReadyC);
}
