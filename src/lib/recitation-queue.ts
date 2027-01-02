/**
 * Logique pure de la file de récitation (sans React ni expo-audio) — testée par scripts/test-recitation-queue.mjs.
 * Le hook use-recitation.ts s’appuie dessus pour passer d’un verset au suivant sans course ni double avance.
 */
import type { Step } from './recitation';

const sameVerse = (x?: Step, y?: Step) => !!x && !!y && x.s === y.s && x.a === y.a;

/** Étape suivante après la fin de `pos` : null = fin de file (sans boucle). `same` = même verset (répétition, sans recharger). */
export function advance(queue: Step[], pos: number, loop: boolean): { next: number; same: boolean } | null {
  if (!queue.length || pos < 0 || pos >= queue.length) return null;
  let next = pos + 1;
  if (next >= queue.length) {
    if (!loop) return null;
    next = 0;
  }
  return { next, same: sameVerse(queue[next], queue[pos]) };
}

/** Nombre de versets distincts à tenir prêts pendant que le verset courant joue. */
export const PREFETCH_AHEAD = 3;

/**
 * Indices des prochains versets distincts (les répétitions du verset courant sont sautées :
 * elles rejouent le fichier déjà chargé). Au plus `ahead` versets, sans dépasser la file hors boucle.
 */
export function prefetchWindow(queue: Step[], pos: number, loop: boolean, ahead = PREFETCH_AHEAD): number[] {
  const out: number[] = [];
  const n = queue.length;
  if (!n || pos < 0 || pos >= n || ahead <= 0) return out;
  for (let k = 1; k < n && out.length < ahead; k++) {
    const i = pos + k;
    if (i >= n && !loop) break;
    const j = i % n;
    if (sameVerse(queue[j], queue[pos])) continue;
    if (out.some((x) => sameVerse(queue[x], queue[j]))) continue;
    out.push(j);
  }
  return out;
}

/**
 * Le second lecteur a déjà le fichier du verset suivant : on le démarre.
 * Sinon il faut charger (blanc le temps du réseau).
 */
export function handoff(readyUrl: string | null, nextUrl: string): 'swap' | 'load' {
  return readyUrl != null && readyUrl === nextUrl ? 'swap' : 'load';
}

/**
 * Le lecteur au repos n’est prêt que si le son peut partir.
 * `isLoaded` et une durée connue ne suffisent pas : iOS connaît la durée avant d’avoir le son.
 */
export function nextPlayerReady(s: { isLoaded?: boolean; duration?: number; currentTime?: number; isBuffering?: boolean }): boolean {
  return !!s.isLoaded && !s.isBuffering && (s.duration ?? 0) > 0.3 && (s.currentTime ?? 0) < 0.25;
}

/** Le verset suivant a vraiment commencé : le surlignage peut avancer. */
export function verseAudioStarted(s: { playing?: boolean; currentTime?: number; isBuffering?: boolean; didJustFinish?: boolean }): boolean {
  if (s.didJustFinish || s.isBuffering) return false;
  return !!s.playing || (typeof s.currentTime === 'number' && s.currentTime > 0.05);
}

/** Si le fichier est arrivé sur le disque pendant la lecture, l’URL locale remplace l’URL distante. */
export function primedUrlChanged(primed: string | null, current: string): boolean {
  return !!current && primed !== current;
}

/** Prochain verset *différent* à précharger (−1 si aucun). */
export function nextDistinct(queue: Step[], pos: number, loop: boolean): number {
  const n = queue.length;
  if (!n || pos < 0 || pos >= n) return -1;
  for (let k = 1; k < n; k++) {
    const i = pos + k;
    if (i >= n && !loop) return -1;
    const j = i % n;
    if (!sameVerse(queue[j], queue[pos])) return j;
  }
  return -1;
}

/** Verset suivant / précédent (et non la répétition suivante) ; −1 si hors file. Au recul, on revient au début des répétitions. */
export function skipTarget(queue: Step[], pos: number, d: number): number {
  if (!queue.length) return -1;
  const cur = queue[pos] ?? queue[0];
  let i = pos;
  do i += d;
  while (i >= 0 && i < queue.length && sameVerse(queue[i], cur));
  if (d < 0) while (i > 0 && sameVerse(queue[i - 1], queue[i])) i--;
  return i >= 0 && i < queue.length ? i : -1;
}

/**
 * Plan de reprise après l’échec n°`failures` (1 = premier échec) d’un même verset :
 * secours immédiat, puis principal à 1,5 s, puis secours à 3 s, puis abandon (null).
 * Sans CDN de secours : principal à 1,5 s puis 3 s, puis abandon.
 */
export function retryPlan(failures: number, hasFallback: boolean): { useFallback: boolean; delayMs: number } | null {
  const plan = hasFallback
    ? [
        { useFallback: true, delayMs: 0 },
        { useFallback: false, delayMs: 1500 },
        { useFallback: true, delayMs: 3000 },
      ]
    : [
        { useFallback: false, delayMs: 1500 },
        { useFallback: false, delayMs: 3000 },
      ];
  return failures >= 1 && failures <= plan.length ? plan[failures - 1] : null;
}

/**
 * Jeton par chargement : chaque lecture (verset chargé ou répétition relancée) reçoit un numéro ;
 * une fin (didJustFinish) n’est traitée qu’une fois et seulement pour le jeton courant,
 * ce qui neutralise les événements en double ou en retard d’un verset précédent.
 */
export function createTokenGate() {
  let cur = 0;
  let done = -1;
  return {
    begin() {
      cur += 1;
      return cur;
    },
    get current() {
      return cur;
    },
    /** true une seule fois pour le jeton courant. */
    finish(token = cur) {
      if (token !== cur || done === token) return false;
      done = token;
      return true;
    },
    isCurrent: (token: number) => token === cur,
  };
}

/** Lecture bloquée ? (lecture demandée, pas d’attente programmée, position figée trop longtemps).
 * Une mise en mémoire, une interruption du système ou une pause utilisateur ne sont pas un blocage :
 * les relancer couperait la récitation ou reprendrait malgré l’utilisateur / iOS. */
export function isStalled(p: {
  playing: boolean;
  waitingGap: boolean;
  now: number;
  lastProgressAt: number;
  limitMs?: number;
  buffering?: boolean;
  interrupted?: boolean;
  userPaused?: boolean;
}): boolean {
  if (!p.playing || p.waitingGap || p.buffering || p.interrupted || p.userPaused) return false;
  return p.now - p.lastProgressAt > (p.limitMs ?? 12000);
}

/**
 * Pause native alors que l’app croit encore lire.
 * - interruption : le verset avait commencé (appel, Siri…) — ne pas rappeler play().
 * - startup-stall : play() n’a jamais démarré (session iOS coupée) — la reprise réseau peut réessayer.
 * - buffering : le flux charge — ne pas remplacer le verset.
 */
export function nativePauseKind(p: {
  intentPlaying: boolean;
  userPaused: boolean;
  didJustFinish: boolean;
  isBuffering: boolean;
  nativePlaying: boolean;
  currentTime: number;
  duration?: number;
  loading: boolean;
  waitingGap: boolean;
}): 'none' | 'buffering' | 'interruption' | 'startup-stall' {
  if (!p.intentPlaying || p.userPaused || p.didJustFinish || p.nativePlaying || p.waitingGap) return 'none';
  if (p.isBuffering || p.loading) return 'buffering';
  // Fin de piste : ce n’est pas un appel téléphonique. La file décide d’enchaîner ou de s’arrêter.
  if ((p.duration ?? 0) > 0 && p.currentTime + 0.4 >= (p.duration ?? 0)) return 'none';
  if (p.currentTime > 0.25) return 'interruption';
  return 'startup-stall';
}

/** Ne pas attribuer une fin (souvent périmée) au chargement qui vient de commencer. */
export function nextLoadedToken(p: { didJustFinish: boolean; isLoaded: boolean; playingIntent: boolean; loadedToken: number; token: number }): number {
  if (p.didJustFinish) return p.loadedToken;
  if (p.isLoaded && p.playingIntent && p.loadedToken !== p.token) return p.token;
  return p.loadedToken;
}

/** Une fin n’avance la file que si ce chargement a vraiment joué, une seule fois (voir le jeton). */
export function canAcceptFinish(p: { didJustFinish: boolean; playingIntent: boolean; loadedToken: number; token: number; sawProgress: boolean }): boolean {
  return p.didJustFinish && p.playingIntent && p.loadedToken === p.token && p.sawProgress;
}

/**
 * Garde historique trop stricte pour un verset court (طه, sourate 20:1, ~1,5 s) :
 * iOS envoie souvent `isLoaded` à la position 0 (pas encore « en lecture »), puis
 * `didJustFinish` sans qu’un tic de progression ait mis `sawProgress` à vrai.
 * `nextLoadedToken` refuse aussi d’adopter le jeton sur cet événement de fin.
 * La fin réelle est alors jetée : le lecteur natif s’arrête, le verset suivant ne part pas,
 * et Lecture rejoue le même verset.
 *
 * Le drapeau et la position n’arrivent pas toujours ensemble. Sur un verset très court,
 * le seul tic peut déjà être dans la marge de fin (il n’armait pas `live`), expo-audio
 * peut remettre la tête à 0 en même temps que `didJustFinish`, et la fin peut ne plus
 * produire aucun statut (le lecteur s’est juste arrêté). `observePlayback` retient ces
 * signaux d’un échantillon à l’autre et n’avance qu’une fois. `observeHold` couvre le
 * silence qui suit, sans prendre la fin périmée collée au `replace()` du verset suivant.
 */
export const HANDOFF_GUARD_MS = 400;

export type PlaybackWatch = {
  token: number;
  /** Un statut de ce chargement est arrivé avant la fin (fichier prêt ou lecture commencée). */
  live: boolean;
  /** La tête de lecture a quitté 0 : une fin restée à 0 n’est pas la fin du verset, sauf drapeau après la durée du clip. */
  progressed: boolean;
  /** `didJustFinish` vu sur ce chargement, même si la position n’était pas encore la fin. */
  sawFinishFlag: boolean;
  /** La tête est entrée dans la marge de fin pendant que ce chargement jouait. */
  sawNearEnd: boolean;
  /** Plus loin où la tête a été vue sur ce chargement. */
  maxTime: number;
  /** Dernière durée connue (> 0,3 s). Un statut de fin peut arriver avec `duration` à 0. */
  knownDuration: number;
  /** Cette fin a déjà été livrée. */
  used: boolean;
};

export function beginLoadWatch(prev: PlaybackWatch | null): PlaybackWatch {
  return {
    token: (prev?.token ?? 0) + 1,
    live: false,
    progressed: false,
    sawFinishFlag: false,
    sawNearEnd: false,
    maxTime: 0,
    knownDuration: 0,
    used: false,
  };
}

/** Fin de piste (même marge que la pause native, qui ne doit pas la confondre avec un appel). */
export function reachedTrackEnd(currentTime: number, duration: number): boolean {
  return duration > 0.3 && currentTime + 0.4 >= duration;
}

export type PlaybackSample = {
  didJustFinish: boolean;
  isLoaded: boolean;
  playingIntent: boolean;
  nativePlaying: boolean;
  currentTime: number;
  duration: number;
  waitingGap: boolean;
  /** Temps écoulé depuis play() de ce chargement. */
  loadAgeMs: number;
  isBuffering?: boolean;
};

function durationOf(w: PlaybackWatch, s: PlaybackSample): number {
  return s.duration > 0.3 ? s.duration : w.knownDuration;
}

/** Le clip a eu le temps d’aller au bout (marge pour un statut un peu en avance sur l’horloge). */
function clipHadTime(loadAgeMs: number, duration: number): boolean {
  return duration > 0.3 && loadAgeMs + 200 >= duration * 1000;
}

/**
 * Au-delà, une tête revenue à 0 n’est plus traitée comme « le clip est fini » :
 * un appel peut remettre la position à 0 sur un verset long.
 */
export const SHORT_CLIP_S = 2.5;

function remember(w: PlaybackWatch, s: PlaybackSample): PlaybackWatch {
  return {
    ...w,
    maxTime: Math.max(w.maxTime, Number.isFinite(s.currentTime) ? s.currentTime : 0),
    knownDuration: s.duration > 0.3 ? s.duration : w.knownDuration,
  };
}

/**
 * Décide si cet échantillon termine le verset en cours.
 * - pause, trou méditatif, mise en mémoire : on n’avance pas ;
 * - fin dans les 400 ms après un nouveau chargement, sans vie propre et avant la durée du clip : c’est l’ancien fichier ;
 * - `didJustFinish` et la position peuvent se suivre sur deux statuts : on retient le drapeau, puis la tête ;
 * - un tic déjà dans la marge de fin compte comme une vraie lecture (verset plus court que l’intervalle) ;
 * - `didJustFinish` en fin de piste, tête remise à 0 après la durée du clip, ou piste arrêtée en fin : on avance une fois.
 */
export function observePlayback(w: PlaybackWatch, s: PlaybackSample): { kind: 'ignore' | 'finish'; watch: PlaybackWatch } {
  if (!s.playingIntent || s.waitingGap) return { kind: 'ignore', watch: w };
  let watch = remember(w, s);
  const duration = durationOf(w, s);
  const end = reachedTrackEnd(s.currentTime, duration);
  const blind = !watch.live && s.loadAgeMs < HANDOFF_GUARD_MS;
  if (s.didJustFinish && !blind) watch = { ...watch, sawFinishFlag: true };
  if (!end && s.currentTime > 0.05 && duration > 0.3) watch = { ...watch, sawNearEnd: false };
  // « prêt » à la position 0 ne compte pas : c’est souvent encore l’instant du replace().
  // Un tic déjà dans la marge de fin compte : sinon un verset très court n’arme jamais `live`.
  const parkedAtZero = s.currentTime <= 0.05 && !s.nativePlaying;
  if (!s.didJustFinish && s.isLoaded && !s.isBuffering && !parkedAtZero && (s.nativePlaying || s.currentTime > 0.05)) {
    watch = { ...watch, live: true, progressed: watch.progressed || s.currentTime > 0.05, sawNearEnd: watch.sawNearEnd || end };
  } else if (end && s.currentTime > 0.05 && !blind) {
    watch = { ...watch, sawNearEnd: true };
  }
  if (watch.used) return { kind: 'ignore', watch };
  // iOS remet parfois la tête à 0 en même temps que didJustFinish, après une vraie lecture
  // ou, sans aucun tic, une fois que la durée du clip s’est écoulée.
  const resetAfterPlay = s.didJustFinish && watch.progressed && !s.nativePlaying && !s.isBuffering && s.currentTime <= 0.05;
  const resetAfterShort =
    s.didJustFinish && !s.nativePlaying && !s.isBuffering && s.currentTime <= 0.05 && clipHadTime(s.loadAgeMs, duration) && s.loadAgeMs >= HANDOFF_GUARD_MS;
  const finishLike =
    (s.didJustFinish && (end || resetAfterPlay || resetAfterShort)) || (!s.nativePlaying && end && (watch.live || watch.sawFinishFlag) && !s.isBuffering);
  if (!finishLike) return { kind: 'ignore', watch };
  const timedOut = s.didJustFinish && !s.nativePlaying && !s.isBuffering && (end || s.currentTime <= 0.05) && clipHadTime(s.loadAgeMs, duration);
  if (!watch.live && s.loadAgeMs < HANDOFF_GUARD_MS && !timedOut) return { kind: 'ignore', watch };
  return { kind: 'finish', watch: { ...watch, used: true, sawNearEnd: true } };
}

/**
 * Secours durée + statut du lecteur, quand ni `didJustFinish` ni une position de fin ne sont arrivés.
 * Le lecteur est arrêté, ce chargement a joué, et le temps écoulé couvre la durée du clip.
 * - tête en fin de piste, ou déjà vue là : on avance ;
 * - tête revenue à 0 sur un clip court (≤ 2,5 s) : le verset a fini et iOS a remis la position à 0 ;
 * - tête encore au milieu : appel ou pause native, on ne saute pas.
 * `used` rend l’appel idempotent : un second sondage ne réavance pas.
 */
export function stoppedForDuration(w: PlaybackWatch, s: PlaybackSample): boolean {
  if (!s.playingIntent || s.waitingGap || s.isBuffering || s.nativePlaying || w.used) return false;
  const duration = durationOf(w, s);
  if (!clipHadTime(s.loadAgeMs, duration) || s.loadAgeMs < HANDOFF_GUARD_MS) return false;
  // « play » à la position 0 ne prouve pas que le clip a été entendu.
  if (!w.progressed && w.maxTime <= 0.05 && !w.sawNearEnd && !w.sawFinishFlag) return false;
  if (reachedTrackEnd(s.currentTime, duration) || w.sawNearEnd || reachedTrackEnd(w.maxTime, w.knownDuration)) return true;
  // Tête revenue à 0 : seulement pour un clip court, sinon un appel qui remet la tête à 0 sauterait un long verset.
  return duration <= SHORT_CLIP_S && s.currentTime <= 0.05 && (w.progressed || w.maxTime > 0.05);
}

/**
 * Le lecteur s’est tu sans nouvel événement (fin iOS/tvOS sans `didJustFinish`, ou `ended` web non émis).
 * On n’avance que si CE chargement a vraiment joué et que la tête est en fin de piste (ou l’a été),
 * ou que le secours durée + statut s’applique. La position encore affichée juste après un `replace()` ne compte pas.
 * Une seule fois par chargement.
 */
export function observeHold(w: PlaybackWatch, s: PlaybackSample): { kind: 'ignore' | 'finish'; watch: PlaybackWatch } {
  if (!s.playingIntent || s.waitingGap || s.isBuffering || s.nativePlaying || w.used) return { kind: 'ignore', watch: w };
  if (!w.live && !w.sawNearEnd && !w.sawFinishFlag && w.maxTime <= 0.05) return { kind: 'ignore', watch: w };
  const duration = durationOf(w, s);
  const endNow = reachedTrackEnd(s.currentTime, duration);
  const endLatched = w.sawNearEnd || reachedTrackEnd(w.maxTime, w.knownDuration);
  const resetHead = s.currentTime <= 0.05;
  const proven =
    endNow ||
    endLatched ||
    (w.sawFinishFlag && resetHead && clipHadTime(s.loadAgeMs, duration) && s.loadAgeMs >= HANDOFF_GUARD_MS) ||
    stoppedForDuration(w, s);
  if (!proven) return { kind: 'ignore', watch: w };
  if (!w.live && !w.sawFinishFlag && s.loadAgeMs < HANDOFF_GUARD_MS) return { kind: 'ignore', watch: w };
  return { kind: 'finish', watch: { ...w, used: true, sawNearEnd: true } };
}

/**
 * Reprise manuelle alors que le verset courant est déjà fini :
 * on enchaîne (ou on s’arrête au dernier), on ne le rejoue pas.
 * Au milieu d’un verset, on reprend là où l’utilisateur a mis en pause.
 */
export function resumeAt(p: { queue: Step[]; pos: number; loop: boolean; atEnd: boolean }): { kind: 'replay' } | { kind: 'advance'; next: number; same: boolean } | { kind: 'end' } {
  if (!p.atEnd) return { kind: 'replay' };
  const plan = planVerseEnd({ queue: p.queue, pos: p.pos, loop: p.loop, mode: 'normal', normalDelayMs: 0 });
  if (plan.type === 'end') return { kind: 'end' };
  return { kind: 'advance', next: plan.next, same: plan.same };
}

export type ReadingMode = 'normal' | 'meditative';
/** Silence après chaque verset en lecture méditative, puis enchaînement automatique. */
export const MEDITATIVE_GAP_MS = 5000;

export type VersePlan =
  | { type: 'end' }
  | { type: 'now'; next: number; same: boolean }
  | { type: 'wait'; delayMs: number; next: number; same: boolean };

/**
 * À la fin d’un verset.
 * - normale : enchaîne tout de suite (ou après la pause de mémorisation déjà réglée).
 * - méditative : 5 s fixes, quel que soit le débit, puis le verset suivant.
 * Dernier verset sans boucle : fin, sans recommencer.
 */
export function planVerseEnd(p: { queue: Step[]; pos: number; loop: boolean; mode: ReadingMode; normalDelayMs: number }): VersePlan {
  const nx = advance(p.queue, p.pos, p.loop);
  if (!nx) return { type: 'end' };
  if (p.mode === 'meditative') return { type: 'wait', delayMs: MEDITATIVE_GAP_MS, next: nx.next, same: nx.same };
  if (p.normalDelayMs > 0) return { type: 'wait', delayMs: p.normalDelayMs, next: nx.next, same: nx.same };
  return { type: 'now', next: nx.next, same: nx.same };
}
