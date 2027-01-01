import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { readerPrefs } from './reader-prefs';
import { nextSurahQueue, type Step } from './recitation';
import { RecitationCtx, type GlobalRec, type Next } from './recitation-context';
import { useShared } from './shared-state';
import { armSleep, sleepDue, SLEEP_OFF, type Sleep } from './sleep-timer';
import { useRecitation } from './use-recitation';

/** Chargé seulement si ExpoAudio est présent : use-recitation importe expo-audio. */
export function RecitationProviderLive({ children }: { children: ReactNode }) {
  const [p] = useShared(readerPrefs);
  const next = useRef<Next | null>(null);
  const [sleep, setSl] = useState<Sleep>(SLEEP_OFF);
  const sleepRef = useRef(sleep);
  useEffect(() => {
    sleepRef.current = sleep;
  }, [sleep]);
  const onEnd = useCallback((q: Step[]) => {
    if (sleepRef.current.kind === 'surah') {
      setSl(SLEEP_OFF);
      return null;
    }
    const n = next.current;
    if (!n) return null;
    if (n === 'surah') return readerPrefs.get().autoNext ? nextSurahQueue(q[q.length - 1]) : null;
    return n(q);
  }, []);
  const rec = useRecitation({ reciter: p.reciter, rate: p.rate, gap: 0, mode: p.readingMode, onEnd });
  const recRef = useRef(rec);
  useEffect(() => {
    recRef.current = rec;
  });

  useEffect(() => {
    if (sleep.kind === 'off') return;
    const id = setInterval(() => {
      const r = recRef.current;
      if (sleepDue(sleepRef.current, Date.now(), r.step)) {
        r.pause();
        setSl(SLEEP_OFF);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [sleep]);

  const start = useCallback<GlobalRec['start']>((queue, pos = 0, loop = false, o) => {
    next.current = o?.next ?? null;
    return recRef.current.start(queue, pos, loop);
  }, []);
  const setSleep = useCallback((choice: number | 'surah' | 'off') => setSl(armSleep(choice, Date.now(), recRef.current.step?.s ?? null)), []);
  const stop = rec.stop;
  const wrappedStop = useCallback(() => {
    next.current = null;
    setSl(SLEEP_OFF);
    stop();
  }, [stop]);

  const value = useMemo<GlobalRec>(() => ({ ...rec, start, stop: wrappedStop, sleep, setSleep }), [rec, start, wrappedStop, sleep, setSleep]);
  return <RecitationCtx.Provider value={value}>{children}</RecitationCtx.Provider>;
}
