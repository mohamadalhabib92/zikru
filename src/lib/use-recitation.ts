/**
 * Récitation verset par verset (EveryAyah, secours Islamic Network) avec une seule instance expo-audio et une file JS :
 * répétitions, pause entre les versets, boucle A-B, vitesse, suivi du verset en cours.
 *
 * Robustesse — la lecture s’arrêtait après 1 ou 2 versets sur iPhone :
 * à la fin de chaque verset, expo-audio (keepAudioSessionActive=false par défaut) programme la désactivation
 * de la session audio iOS 100 ms plus tard si aucun lecteur « joue ». Le verset suivant, encore en
 * téléchargement, ne « joue » pas encore → la session est coupée et la lecture se fige.
 * D’où : session gardée active, deux lecteurs (le suivant est déjà chargé), jeton par chargement,
 * et reprise si le démarrage n’a jamais eu lieu. Une interruption du système (appel) ou une pause
 * utilisateur ne relance pas play().
 *
 * Une seule récitation du Coran à la fois : démarrer ici met en pause al-Kahf ou un autre lecteur.
 * Lecture méditative : 5 s après chaque verset, puis le suivant. Pause, arrêt, changement de source,
 * prise de main ou démontage annulent cette attente.
 * En arrière-plan (écran verrouillé), iOS peut retarder les pauses programmées : la lecture continue, l’écart peut varier.
 */
import { clearPreloadedSource, preload, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { enableBackgroundAudio } from '@/components/PlayerBar';
import { playableUrl, prefetchPlayback } from './audio-dl';
import { ayahFallbackUrl, gapMs, reciterById, type Gap, type Step } from './recitation';
import { beginLoadWatch, canAcceptFinish, createTokenGate, handoff, isStalled, nativePauseKind, nextLoadedToken, nextPlayerReady, observeHold, observePlayback, planVerseEnd, prefetchWindow, primedUrlChanged, reachedTrackEnd, resumeAt, retryPlan, skipTarget, verseAudioStarted, type PlaybackWatch, type ReadingMode } from './recitation-queue';
import { audioIsCurrent, beginAudioStart, claimAudio, endAudioStart, releaseAudio } from './audio-focus';
import { onQuranPreempted, quranApplyMode, quranArmVerse, quranFirePending, quranIsCurrent, quranMount, quranOnVerseFinished, quranOwnsPlayback, quranRequestPlay, quranResume, quranResumeNext, quranUnmount, quranUserPause, quranUserStop } from './quran-playback';
import { SURAHS } from './surahs';

export type RecState = { queue: Step[]; pos: number; playing: boolean; loading: boolean; holding: boolean; error: string | null; loop: boolean };
const IDLE: RecState = { queue: [], pos: -1, playing: false, loading: false, holding: false, error: null, loop: false };
const native = Platform.OS !== 'web';
/** Écran verrouillé, Now Playing et session gardée active : iOS/Android seulement. tvOS n’a pas ces API. */
const lockScreen = native && !Platform.isTV;

let ownerSeq = 0;

export function useRecitation(opts: { reciter: string; rate: number; gap?: Gap; mode?: ReadingMode; onEnd?: (queue: Step[]) => Step[] | null }) {
  // keepAudioSessionActive : la session iOS reste active entre deux versets (cause racine de l’arrêt).
  // Deux lecteurs : pendant que l’un joue, l’autre a déjà le fichier du verset suivant.
  // Sur Apple TV, pas de session lock-screen ni de lecture externe.
  const playerOpts = { updateInterval: 300, keepAudioSessionActive: !Platform.isTV, allowsExternalPlayback: !Platform.isTV };
  const playerA = useAudioPlayer(null, playerOpts);
  const playerB = useAudioPlayer(null, playerOpts);
  const active = useRef(0);
  const primedUrl = useRef<string | null>(null);
  const readyUrl = useRef<string | null>(null);
  const live = () => (active.current === 0 ? playerA : playerB);
  const idle = () => (active.current === 0 ? playerB : playerA);
  const [st, setSt] = useState<RecState>(IDLE);
  // S est la vérité synchrone (les rappels natifs la lisent) ; l’état React n’en est que le reflet pour l’affichage.
  const S = useRef<RecState>(IDLE);
  const O = useRef(opts);
  const [ownerId] = useState(() => `quran-${++ownerSeq}`);
  const gate = useRef(createTokenGate()).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadWatch = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedToken = useRef(-1);
  const failures = useRef(0);
  const lastProgress = useRef({ t: -1, at: 0 });
  const preloaded = useRef<string[]>([]);
  const sawProgress = useRef(false);
  const watch = useRef<PlaybackWatch>(beginLoadWatch(null));
  const loadedAt = useRef(0);
  /** Jeton du chargement en cours : le sondage de silence ne doit pas valider le jeton suivant. */
  const loadToken = useRef(0);
  /** Le verset courant est déjà allé au bout : Lecture doit enchaîner, pas le rejouer. */
  const atEnd = useRef(false);
  const interrupted = useRef(false);
  const buffering = useRef(false);
  /** Position à afficher seulement quand le son du verset suivant a commencé. */
  const pendingPos = useRef<number | null>(null);
  const alive = useRef(true);
  const api = useRef({ go: (_next: number, _same: boolean) => {}, arm: (_delay: number, _epoch: number) => {} });

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    if (loadWatch.current) clearTimeout(loadWatch.current);
    timer.current = loadWatch.current = null;
  };
  const update = (p: Partial<RecState>) => {
    S.current = { ...S.current, ...p };
    if (alive.current) setSt(S.current);
  };
  const dropPreload = () => {
    const urls = preloaded.current;
    preloaded.current = [];
    if (lockScreen) for (const u of urls) clearPreloadedSource({ uri: u }).catch(() => {});
  };
  /** Tient prêts les 3 versets suivants : le premier dans le lecteur au repos, les autres en mémoire et sur disque. */
  const primeNext = (queue: Step[], pos: number) => {
    const window = prefetchWindow(queue, pos, S.current.loop);
    const steps = window.map((i) => queue[i]).filter((s): s is Step => !!s);
    prefetchPlayback(O.current.reciter, steps.map((s) => ({ s: s.s, a: s.a })));
    const first = steps[0];
    if (!first) {
      primedUrl.current = null;
      readyUrl.current = null;
      return;
    }
    const url = playableUrl(O.current.reciter, first.s, first.a);
    const ahead = steps.slice(0, 2).map((s) => playableUrl(O.current.reciter, s.s, s.a)).filter(Boolean);
    if (lockScreen) {
      for (const u of preloaded.current) if (!ahead.includes(u)) clearPreloadedSource({ uri: u }).catch(() => {});
      preloaded.current = ahead;
      // Le préchargement commence le tampon avant replace() : la lecture du verset suivant part plus tôt.
      for (const u of ahead) preload({ uri: u }, { preferredForwardBufferDuration: 12 }).catch(() => {});
    }
    if (primedUrlChanged(primedUrl.current, url)) {
      primedUrl.current = url;
      readyUrl.current = null;
      try {
        idle().replace({ uri: url });
      } catch {
        primedUrl.current = null;
      }
    }
  };

  const loadRef = useRef<(pos: number, queue?: Step[], useFallback?: boolean, holdHighlight?: boolean) => void>(() => {});
  /** Nouveau chargement : la fin de l’ancien fichier, dans les 400 ms, ne compte pas. */
  const armWatch = () => {
    watch.current = beginLoadWatch(watch.current);
    loadedAt.current = Date.now();
    atEnd.current = false;
    loadToken.current = gate.current;
  };
  /** Échec (chargement trop long ou lecture figée au démarrage) : plan de reprise, puis message visible. */
  const fail = (pos: number) => {
    if (interrupted.current || !S.current.playing) return;
    clear();
    const step = S.current.queue[pos];
    if (!step) return;
    failures.current += 1;
    const plan = retryPlan(failures.current, !!ayahFallbackUrl(reciterById(O.current.reciter), step.s, step.a));
    if (!plan) {
      gate.begin();
      quranUserPause(ownerId);
      try {
        live().pause();
      } catch {}
      pendingPos.current = null;
      update({ playing: false, loading: false, holding: false, error: 'Récitation indisponible (connexion ?) — touchez Lecture pour réessayer' });
      return;
    }
    update({ loading: true });
    const again = () => {
      if (S.current.playing && (S.current.pos === pos || pendingPos.current === pos) && !interrupted.current) loadRef.current(pos, S.current.queue, plan.useFallback, pendingPos.current === pos);
    };
    if (plan.delayMs > 0) timer.current = setTimeout(again, plan.delayMs);
    else again();
  };

  const load = useCallback(
    (pos: number, queue = S.current.queue, useFallback = false, holdHighlight = false) => {
      clear();
      const step = queue[pos];
      if (!step || !quranOwnsPlayback(ownerId)) return;
      quranArmVerse(ownerId);
      const r = reciterById(O.current.reciter);
      const fallback = useFallback ? ayahFallbackUrl(r, step.s, step.a) : null;
      const url = fallback ?? playableUrl(O.current.reciter, step.s, step.a);
      const token = gate.begin();
      armWatch();
      loadedToken.current = -1;
      sawProgress.current = false;
      interrupted.current = false;
      lastProgress.current = { t: -1, at: Date.now() };
      pendingPos.current = holdHighlight ? pos : null;
      update({ queue, pos: holdHighlight ? S.current.pos : pos, playing: true, loading: true, holding: false, error: null });
      const p = live();
      try {
        p.replace({ uri: url });
        p.play();
        try {
          p.setPlaybackRate(O.current.rate);
        } catch {}
        if (lockScreen) p.setActiveForLockScreen(true, { title: `${SURAHS[step.s - 1][2]} ${step.s}:${step.a}`, artist: `${r.name} · Zikru` });
      } catch {}
      primeNext(queue, pos);
      loadWatch.current = setTimeout(() => {
        if (gate.isCurrent(token) && S.current.playing && !interrupted.current && (loadedToken.current !== token || pendingPos.current != null)) fail(pos);
      }, 9000);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [playerA, playerB, ownerId],
  );
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  const go = (next: number, same: boolean) => {
    if (!alive.current || !S.current.playing || !quranOwnsPlayback(ownerId)) return;
    update({ holding: false });
    const step = S.current.queue[next];
    const nextUrl = step ? playableUrl(O.current.reciter, step.s, step.a) : '';
    if (!same && step && handoff(readyUrl.current, nextUrl) === 'swap') {
      active.current = 1 - active.current;
      readyUrl.current = null;
      primedUrl.current = null;
      quranArmVerse(ownerId);
      const t = gate.begin();
      armWatch();
      loadedToken.current = t;
      sawProgress.current = false;
      lastProgress.current = { t: -1, at: Date.now() };
      pendingPos.current = next;
      update({ playing: true, loading: true, holding: false, error: null });
      const p = live();
      const r = reciterById(O.current.reciter);
      try {
        p.play();
        try {
          p.setPlaybackRate(O.current.rate);
        } catch {}
        loadWatch.current = setTimeout(() => {
          if (pendingPos.current === next && S.current.playing && !interrupted.current) fail(next);
        }, 9000);
        if (native) p.setActiveForLockScreen(true, { title: `${SURAHS[step.s - 1][2]} ${step.s}:${step.a}`, artist: `${r.name} · Zikru` });
      } catch {
        load(next, S.current.queue, false, true);
        return;
      }
      primeNext(S.current.queue, next);
      return;
    }
    if (same && live().isLoaded) {
      quranArmVerse(ownerId);
      const t = gate.begin();
      armWatch();
      loadedToken.current = t;
      sawProgress.current = false;
      lastProgress.current = { t: -1, at: Date.now() };
      update({ pos: next, playing: true, loading: false, holding: false });
      const p = live();
      p.seekTo(0)
        .then(() => {
          if (gate.isCurrent(t) && S.current.playing) p.play();
        })
        .catch(() => load(next));
      return;
    }
    load(next, S.current.queue, false, true);
  };

  const arm = (delay: number, epoch: number) => {
    if (timer.current) clearTimeout(timer.current);
    update({ holding: true, playing: true, loading: false });
    timer.current = setTimeout(() => {
      timer.current = null;
      const fired = quranFirePending(ownerId, epoch);
      if (!fired.play || !alive.current || !S.current.playing || interrupted.current) {
        if (S.current.holding) update({ holding: false });
        return;
      }
      go(fired.next ?? 0, !!fired.same);
    }, delay);
  };
  const finishVerse = (duration: number) => {
    failures.current = 0;
    sawProgress.current = false;
    const cur = S.current;
    const mode = O.current.mode ?? 'normal';
    const normalDelay = gapMs(O.current.gap ?? 0, duration || 0) / (O.current.rate || 1);
    const plan = planVerseEnd({ queue: cur.queue, pos: cur.pos, loop: cur.loop, mode, normalDelayMs: normalDelay });
    const decision = quranOnVerseFinished(ownerId, plan);
    if (decision.effect === 'ignore') return;
    if (decision.effect === 'end') {
      const more = O.current.onEnd?.(cur.queue) ?? null;
      if (more && more.length) {
        load(0, more);
        return;
      }
      update({ playing: false, holding: false, loading: false, pos: -1 });
      try {
        if (lockScreen) live().clearLockScreenControls();
      } catch {}
      return;
    }
    if (decision.effect === 'advance-now') {
      go(decision.next, decision.same);
      return;
    }
    arm(decision.delayMs, decision.epoch);
  };
  const finishRef = useRef(finishVerse);

  useEffect(() => {
    const onStatus = (idx: number, s: { currentTime?: number; didJustFinish?: boolean; isLoaded?: boolean; playing?: boolean; isBuffering?: boolean; duration?: number }) => {
      if (idx !== active.current) {
        // Fichier suivant prêt : position encore à 0 (un verset déjà joué est en fin de piste).
        if (primedUrl.current && nextPlayerReady(s)) readyUrl.current = primedUrl.current;
        return;
      }
      if (pendingPos.current != null && verseAudioStarted(s)) {
        const shown = pendingPos.current;
        pendingPos.current = null;
        if (loadWatch.current) clearTimeout(loadWatch.current);
        loadWatch.current = null;
        update({ pos: shown, loading: false, playing: true });
        try {
          live().setPlaybackRate(O.current.rate);
        } catch {}
      }
      const token = gate.current;
      if (typeof s.currentTime === 'number' && s.currentTime !== lastProgress.current.t) lastProgress.current = { t: s.currentTime, at: Date.now() };
      buffering.current = !!s.isBuffering;
      if (s.playing) interrupted.current = false;
      const end = reachedTrackEnd(s.currentTime || 0, s.duration || 0);
      // Un échantillon déjà en fin de piste n’est pas une progression du verset qui vient de partir.
      if (!s.didJustFinish && S.current.playing && !end && (s.playing || (typeof s.currentTime === 'number' && s.currentTime > 0.05))) sawProgress.current = true;
      if (end && S.current.playing && !s.playing) atEnd.current = true;
      else if (!end && (s.playing || (typeof s.currentTime === 'number' && s.currentTime > 0.05))) atEnd.current = false;
      const kind = nativePauseKind({
        intentPlaying: S.current.playing,
        userPaused: false,
        didJustFinish: !!s.didJustFinish,
        isBuffering: !!s.isBuffering,
        nativePlaying: !!s.playing,
        currentTime: s.currentTime || 0,
        duration: s.duration || 0,
        loading: S.current.loading,
        waitingGap: !!timer.current,
      });
      if (kind === 'interruption') interrupted.current = true;
      const loaded = nextLoadedToken({ didJustFinish: !!s.didJustFinish, isLoaded: !!s.isLoaded, playingIntent: S.current.playing, loadedToken: loadedToken.current, token });
      if (loaded !== loadedToken.current) {
        loadedToken.current = loaded;
        if (loadWatch.current) clearTimeout(loadWatch.current);
        loadWatch.current = null;
        if (S.current.loading && pendingPos.current == null) update({ loading: false });
        primeNext(S.current.queue, pendingPos.current ?? S.current.pos);
      }
      const observed = observePlayback(watch.current, {
        didJustFinish: !!s.didJustFinish,
        isLoaded: !!s.isLoaded,
        playingIntent: S.current.playing,
        nativePlaying: !!s.playing,
        currentTime: s.currentTime || 0,
        duration: s.duration || 0,
        waitingGap: !!timer.current,
        loadAgeMs: Date.now() - loadedAt.current,
        isBuffering: !!s.isBuffering,
      });
      watch.current = observed.watch;
      const classic = canAcceptFinish({ didJustFinish: !!s.didJustFinish, playingIntent: S.current.playing, loadedToken: loadedToken.current, token, sawProgress: sawProgress.current });
      // La garde historique rate le verset court (pas de tic avant didJustFinish). L’observation rattrape cette fin, sans la fin périmée.
      if (!classic && observed.kind !== 'finish') return;
      if (!gate.finish(token)) return;
      finishRef.current(s.duration || 0);
    };
    const subA = playerA.addListener('playbackStatusUpdate', (s) => onStatus(0, s));
    const subB = playerB.addListener('playbackStatusUpdate', (s) => onStatus(1, s));
    return () => {
      subA.remove();
      subB.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerA, playerB, load]);

  useEffect(() => {
    const iv = setInterval(() => {
      const cur = S.current;
      if (!cur.playing || timer.current || watch.current.used || loadToken.current <= 0) return;
      let nativePlaying = false;
      let currentTime = 0;
      let duration = 0;
      let isBuffering = false;
      try {
        const p = live();
        nativePlaying = !!p.playing;
        currentTime = p.currentTime || 0;
        duration = p.duration || 0;
        isBuffering = !!p.isBuffering;
      } catch {
        return;
      }
      const held = observeHold(watch.current, {
        didJustFinish: false,
        isLoaded: true,
        playingIntent: true,
        nativePlaying,
        currentTime,
        duration,
        waitingGap: false,
        loadAgeMs: Date.now() - loadedAt.current,
        isBuffering,
      });
      watch.current = held.watch;
      if (held.kind !== 'finish') return;
      atEnd.current = true;
      if (!gate.finish(loadToken.current)) return;
      finishRef.current(duration || watch.current.knownDuration || 0);
    }, 400);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const iv = setInterval(() => {
      const cur = S.current;
      if (cur.pos < 0 || loadWatch.current) return;
      if (
        isStalled({
          playing: cur.playing,
          waitingGap: !!timer.current,
          now: Date.now(),
          lastProgressAt: lastProgress.current.at,
          buffering: buffering.current,
          interrupted: interrupted.current,
        })
      ) {
        lastProgress.current = { t: -1, at: Date.now() };
        fail(cur.pos);
      }
    }, 3000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      if (S.current.playing) {
        playerA.setPlaybackRate(opts.rate);
        playerB.setPlaybackRate(opts.rate);
      }
    } catch {}
  }, [opts.rate, playerA, playerB]);

  const yieldToOther = () => {
    clear();
    gate.begin();
    loadedToken.current = gate.current;
    sawProgress.current = false;
    releaseAudio(ownerId);
    try {
      playerA.pause();
      playerB.pause();
      playerA.replace(null);
      playerB.replace(null);
      if (lockScreen) {
        playerA.clearLockScreenControls();
        playerB.clearLockScreenControls();
      }
    } catch {}
    primedUrl.current = null;
    readyUrl.current = null;
    update({ playing: false, holding: false, loading: false });
  };
  const yieldRef = useRef(yieldToOther);

  useEffect(() => {
    O.current = opts;
    api.current.go = go;
    api.current.arm = arm;
    finishRef.current = finishVerse;
    yieldRef.current = yieldToOther;
  });

  useEffect(() => {
    const decision = quranApplyMode(ownerId, opts.mode ?? 'normal');
    if (decision.effect === 'advance-now') {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      if (!S.current.playing) return;
      api.current.go(decision.next, decision.same);
    } else if (decision.effect === 'wait') api.current.arm(decision.delayMs, decision.epoch);
  }, [opts.mode, ownerId]);

  useEffect(() => {
    alive.current = true;
    quranMount(ownerId, O.current.mode ?? 'normal');
    const off = onQuranPreempted(ownerId, () => yieldRef.current());
    return () => {
      alive.current = false;
      off();
      clear();
      dropPreload();
      quranUnmount(ownerId);
      releaseAudio(ownerId);
      try {
        playerA.pause();
        playerB.pause();
        playerA.replace(null);
        playerB.replace(null);
        if (lockScreen) {
          playerA.clearLockScreenControls();
          playerB.clearLockScreenControls();
        }
      } catch {}
    };
  }, [playerA, playerB, ownerId]);

  const start = useCallback(
    async (queue: Step[], pos = 0, loop = false) => {
      if (!beginAudioStart(ownerId)) return;
      try {
        const gen = quranRequestPlay(ownerId);
        const audioGen = claimAudio(ownerId, () => yieldRef.current());
        failures.current = 0;
        interrupted.current = false;
        update({ loop, holding: false });
        if (native) await enableBackgroundAudio().catch(() => {});
        if (!alive.current || !quranIsCurrent(ownerId, gen) || !audioIsCurrent(ownerId, audioGen)) return;
        load(pos, queue);
      } finally {
        endAudioStart(ownerId);
      }
    },
    [load, ownerId],
  );
  const pause = () => {
    clear();
    quranUserPause(ownerId);
    gate.begin();
    loadedToken.current = loadToken.current = gate.current;
    sawProgress.current = false;
    try {
      live().pause();
    } catch {}
    update({ playing: false, holding: false });
  };
  const resume = () => {
    if (S.current.pos < 0 && !quranResumeNext(ownerId)) return;
    if (!beginAudioStart(ownerId)) return;
    const resumed = quranResume(ownerId);
    const audioGen = claimAudio(ownerId, () => yieldRef.current());
    endAudioStart(ownerId);
    if (!quranIsCurrent(ownerId, resumed.generation) || !audioIsCurrent(ownerId, audioGen)) return;
    failures.current = 0;
    interrupted.current = false;
    if (native) void enableBackgroundAudio();
    if (resumed.resumeNext) {
      update({ playing: true, holding: false, error: null });
      go(resumed.resumeNext.next, resumed.resumeNext.same);
      return;
    }
    let sittingAtEnd = false;
    try {
      const p = live();
      sittingAtEnd = reachedTrackEnd(p.currentTime || 0, p.duration || 0) || (watch.current.sawNearEnd && !p.playing);
    } catch {
      sittingAtEnd = false;
    }
    if ((atEnd.current || sittingAtEnd) && S.current.pos >= 0) {
      const cur = S.current;
      const again = resumeAt({ queue: cur.queue, pos: cur.pos, loop: cur.loop, atEnd: true });
      atEnd.current = false;
      if (again.kind === 'end') {
        update({ playing: false, holding: false, loading: false, pos: -1 });
        try {
          if (lockScreen) live().clearLockScreenControls();
        } catch {}
        return;
      }
      if (again.kind !== 'advance') return;
      update({ playing: true, holding: false, error: null });
      go(again.next, again.same);
      return;
    }
    if (S.current.pos < 0) return;
    if (live().isLoaded && !S.current.error) {
      gate.begin();
      loadedToken.current = loadToken.current = gate.current;
      sawProgress.current = false;
      lastProgress.current = { t: -1, at: Date.now() };
      quranArmVerse(ownerId);
      live().play();
      update({ playing: true, holding: false });
    } else load(S.current.pos);
  };
  const stop = () => {
    clear();
    quranUserStop(ownerId);
    releaseAudio(ownerId);
    gate.begin();
    sawProgress.current = false;
    dropPreload();
    try {
      playerA.pause();
      playerB.pause();
      playerA.replace(null);
      playerB.replace(null);
      if (lockScreen) {
        playerA.clearLockScreenControls();
        playerB.clearLockScreenControls();
      }
    } catch {}
    primedUrl.current = null;
    readyUrl.current = null;
    S.current = IDLE;
    setSt(IDLE);
  };
  const skip = (d: number) => {
    const i = skipTarget(S.current.queue, S.current.pos, d);
    if (i >= 0) {
      quranRequestPlay(ownerId);
      claimAudio(ownerId, () => yieldRef.current());
      failures.current = 0;
      interrupted.current = false;
      load(i);
    }
  };
  const setLoop = (loop: boolean) => update({ loop });
  const step = st.pos >= 0 ? st.queue[st.pos] : null;
  return { ...st, step, start, pause, resume, stop, skip, setLoop, player: playerA };
}
