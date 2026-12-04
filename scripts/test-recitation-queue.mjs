// Tests de la file de récitation : avance verset → verset, répétitions, boucle, préchargement, saut, reprise réseau,
// jeton anti-double-avance (fin en double / en retard), détection de blocage — et simulation d’une sourate entière.
import ts from 'typescript';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const base = join(root, 'node_modules', '.cache');
mkdirSync(base, { recursive: true });
const dir = mkdtempSync(join(base, 'zikru-recq-'));
for (const rel of ['recitation-queue', 'recitation', 'quran-nav', 'quran-meta', 'surahs', 'quran-playback', 'hifz-repeat']) {
  let src = readFileSync(join(root, 'src/lib', rel + '.ts'), 'utf8').replace(/from '(\.\.?\/[\w/-]+)'/g, "from '$1.mjs'");
  writeFileSync(join(dir, rel + '.mjs'), ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
}
const Q = await import(join(dir, 'recitation-queue.mjs'));
const B = await import(join(dir, 'quran-playback.mjs'));
const H = await import(join(dir, 'hifz-repeat.mjs'));
const { buildQueue } = await import(join(dir, 'recitation.mjs'));

let n = 0;
const t = (name, f) => {
  f();
  n++;
};
const fat = buildQueue([1, 2, 3, 4, 5, 6, 7].map((a) => [1, a]));

t('avance simple', () => {
  assert.deepEqual(Q.advance(fat, 0, false), { next: 1, same: false });
  assert.deepEqual(Q.advance(fat, 5, false), { next: 6, same: false });
  assert.equal(Q.advance(fat, 6, false), null);
  assert.deepEqual(Q.advance(fat, 6, true), { next: 0, same: false });
  assert.equal(Q.advance([], 0, true), null);
  assert.equal(Q.advance(fat, -1, false), null);
  assert.equal(Q.advance(fat, 99, true), null);
});
t('préchargement : 3 versets distincts, répétition ignorée, échange si le fichier est prêt', () => {
  assert.equal(Q.PREFETCH_AHEAD, 3);
  assert.deepEqual(Q.prefetchWindow(fat, 0, false), [1, 2, 3]);
  assert.deepEqual(Q.prefetchWindow(fat, 5, false), [6]);
  assert.deepEqual(Q.prefetchWindow(fat, 6, false), []);
  assert.deepEqual(Q.prefetchWindow(fat, 6, true), [0, 1, 2]);
  const reps = buildQueue([[2, 1], [2, 2], [2, 3]], 3, 1);
  assert.deepEqual(Q.prefetchWindow(reps, 0, false).map((i) => reps[i].a), [2, 3]);
  assert.equal(Q.handoff('file://2.mp3', 'file://2.mp3'), 'swap');
  assert.equal(Q.handoff(null, 'https://everyayah.com/a.mp3'), 'load');
  assert.equal(Q.handoff('file://1.mp3', 'file://2.mp3'), 'load');
});
t('répétitions : même verset sans rechargement', () => {
  const q = buildQueue([[2, 1], [2, 2]], 3, 1);
  assert.equal(q.length, 6);
  assert.deepEqual(Q.advance(q, 0, false), { next: 1, same: true });
  assert.deepEqual(Q.advance(q, 2, false), { next: 3, same: false });
  const one = buildQueue([[1, 1]], 1, 1);
  assert.deepEqual(Q.advance(one, 0, true), { next: 0, same: true });
});
t('préchargement : prochain verset différent', () => {
  const q = buildQueue([[2, 1], [2, 2]], 3, 1);
  assert.equal(Q.nextDistinct(q, 0, false), 3);
  assert.equal(Q.nextDistinct(q, 4, false), -1);
  assert.equal(Q.nextDistinct(q, 4, true), 0);
  assert.equal(Q.nextDistinct(fat, 6, false), -1);
  assert.equal(Q.nextDistinct(buildQueue([[1, 1]], 2, 1), 0, true), -1);
});
t('saut verset suivant / précédent', () => {
  const q = buildQueue([[2, 1], [2, 2], [2, 3]], 2, 1);
  assert.equal(Q.skipTarget(q, 0, 1), 2);
  assert.equal(Q.skipTarget(q, 3, 1), 4);
  assert.equal(Q.skipTarget(q, 3, -1), 0);
  assert.equal(Q.skipTarget(q, 1, -1), -1);
  assert.equal(Q.skipTarget(q, 5, 1), -1);
  assert.equal(Q.skipTarget([], 0, 1), -1);
});
t('plan de reprise réseau', () => {
  assert.deepEqual(Q.retryPlan(1, true), { useFallback: true, delayMs: 0 });
  assert.deepEqual(Q.retryPlan(2, true), { useFallback: false, delayMs: 1500 });
  assert.deepEqual(Q.retryPlan(3, true), { useFallback: true, delayMs: 3000 });
  assert.equal(Q.retryPlan(4, true), null);
  assert.deepEqual(Q.retryPlan(1, false), { useFallback: false, delayMs: 1500 });
  assert.equal(Q.retryPlan(3, false), null);
  assert.equal(Q.retryPlan(0, true), null);
});
t('jeton : une seule avance par chargement, fins périmées ignorées', () => {
  const g = Q.createTokenGate();
  const a = g.begin();
  assert.equal(g.finish(a), true);
  assert.equal(g.finish(a), false, 'fin en double ignorée');
  const b = g.begin();
  assert.equal(g.finish(a), false, 'fin du verset précédent ignorée');
  assert.equal(g.isCurrent(b), true);
  assert.equal(g.finish(), true);
  g.begin();
  assert.equal(g.isCurrent(b), false);
});
t('blocage', () => {
  assert.equal(Q.isStalled({ playing: true, waitingGap: false, now: 20000, lastProgressAt: 5000 }), true);
  assert.equal(Q.isStalled({ playing: true, waitingGap: true, now: 20000, lastProgressAt: 5000 }), false);
  assert.equal(Q.isStalled({ playing: false, waitingGap: false, now: 20000, lastProgressAt: 5000 }), false);
  assert.equal(Q.isStalled({ playing: true, waitingGap: false, now: 10000, lastProgressAt: 5000 }), false);
  assert.equal(Q.isStalled({ playing: true, waitingGap: false, now: 20000, lastProgressAt: 5000, buffering: true }), false);
  assert.equal(Q.isStalled({ playing: true, waitingGap: false, now: 20000, lastProgressAt: 5000, interrupted: true }), false);
  assert.equal(Q.isStalled({ playing: true, waitingGap: false, now: 20000, lastProgressAt: 5000, userPaused: true }), false);
});
t('pause native : interruption ou démarrage figé', () => {
  const base = { intentPlaying: true, userPaused: false, didJustFinish: false, isBuffering: false, nativePlaying: false, currentTime: 4, loading: false, waitingGap: false };
  assert.equal(Q.nativePauseKind(base), 'interruption');
  assert.equal(Q.nativePauseKind({ ...base, userPaused: true }), 'none');
  assert.equal(Q.nativePauseKind({ ...base, waitingGap: true }), 'none');
  assert.equal(Q.nativePauseKind({ ...base, isBuffering: true }), 'buffering');
  assert.equal(Q.nativePauseKind({ ...base, currentTime: 0, loading: true }), 'buffering');
  assert.equal(Q.nativePauseKind({ ...base, currentTime: 0 }), 'startup-stall');
  assert.equal(Q.nativePauseKind({ ...base, currentTime: 12, duration: 12.1 }), 'none');
});
t('fin périmée : ne marque pas le nouveau chargement et n’avance pas', () => {
  const g = Q.createTokenGate();
  const a = g.begin();
  let loaded = -1;
  let r = Q.nextLoadedToken({ didJustFinish: false, isLoaded: true, playingIntent: true, loadedToken: loaded, token: a });
  loaded = r;
  assert.equal(loaded, a);
  assert.equal(Q.canAcceptFinish({ didJustFinish: true, playingIntent: true, loadedToken: loaded, token: a, sawProgress: true }), true);
  assert.equal(g.finish(a), true);
  const b = g.begin();
  r = Q.nextLoadedToken({ didJustFinish: true, isLoaded: true, playingIntent: true, loadedToken: loaded, token: b });
  assert.equal(r, a, 'une fin tardive ne devient pas le chargement courant');
  assert.equal(Q.canAcceptFinish({ didJustFinish: true, playingIntent: true, loadedToken: r, token: b, sawProgress: false }), false);
  assert.equal(g.finish(a), false, 'le jeton précédent reste périmé');
  assert.equal(g.isCurrent(b), true);
  r = Q.nextLoadedToken({ didJustFinish: false, isLoaded: true, playingIntent: true, loadedToken: r, token: b });
  assert.equal(r, b);
  assert.equal(Q.canAcceptFinish({ didJustFinish: true, playingIntent: true, loadedToken: r, token: b, sawProgress: false }), false, 'sans progression réelle');
  assert.equal(Q.canAcceptFinish({ didJustFinish: true, playingIntent: false, loadedToken: r, token: b, sawProgress: true }), false, 'pause utilisateur');
});
const three = buildQueue([[18, 1], [18, 2], [18, 3]]);
t('lecture normale : enchaîne, dernier verset sans recommencer', () => {
  assert.equal(Q.MEDITATIVE_GAP_MS, 5000);
  assert.deepEqual(Q.planVerseEnd({ queue: three, pos: 0, loop: false, mode: 'normal', normalDelayMs: 0 }), { type: 'now', next: 1, same: false });
  assert.deepEqual(Q.planVerseEnd({ queue: three, pos: 1, loop: false, mode: 'normal', normalDelayMs: 2000 }), { type: 'wait', delayMs: 2000, next: 2, same: false });
  assert.deepEqual(Q.planVerseEnd({ queue: three, pos: 2, loop: false, mode: 'normal', normalDelayMs: 0 }), { type: 'end' });
});
t('lecture méditative : 5 s exactement une fois, puis le suivant', () => {
  const plan = Q.planVerseEnd({ queue: three, pos: 0, loop: false, mode: 'meditative', normalDelayMs: 0 });
  assert.deepEqual(plan, { type: 'wait', delayMs: 5000, next: 1, same: false });
  let s = B.mountQuranOwner(B.createQuranSession(), 'mushaf', 'meditative');
  s = B.requestQuranPlay(s, 'mushaf').session;
  const first = B.onQuranVerseFinished(s, 'mushaf', plan);
  assert.equal(first.decision.effect, 'wait');
  assert.equal(first.decision.delayMs, 5000);
  const again = B.onQuranVerseFinished(first.session, 'mushaf', plan);
  assert.equal(again.decision.effect, 'ignore', 'une seule pause par fin de verset');
  const late = B.fireQuranPending(first.session, 'mushaf', first.decision.epoch + 99);
  assert.equal(late.play, false);
  const go = B.fireQuranPending(first.session, 'mushaf', first.decision.epoch);
  assert.equal(go.play, true);
  assert.equal(go.next, 1);
  const twice = B.fireQuranPending(go.session, 'mushaf', first.decision.epoch);
  assert.equal(twice.play, false, 'le minuteur ne part pas deux fois');
  assert.equal(B.audibleOwner(go.session), 'mushaf');
});
t('pause, arrêt, prise de main, démontage : le minuteur ne relance rien', () => {
  const plan = Q.planVerseEnd({ queue: three, pos: 0, loop: false, mode: 'meditative', normalDelayMs: 0 });
  const start = () => {
    let s = B.requestQuranPlay(B.mountQuranOwner(B.createQuranSession(), 'sourate'), 'sourate').session;
    const w = B.onQuranVerseFinished(s, 'sourate', plan);
    return { s: w.session, epoch: w.decision.epoch };
  };
  {
    const { s, epoch } = start();
    const paused = B.userPauseQuran(s, 'sourate');
    assert.equal(B.fireQuranPending(paused, 'sourate', epoch).play, false);
    assert.equal(B.audibleOwner(paused), null);
    const back = B.resumeQuranPlay(paused, 'sourate');
    assert.deepEqual(back.resumeNext, { next: 1, same: false });
    assert.equal(B.audibleOwner(back.session), 'sourate');
  }
  {
    const { s, epoch } = start();
    const stopped = B.userStopQuran(s, 'sourate');
    assert.equal(B.fireQuranPending(stopped, 'sourate', epoch).play, false);
    assert.equal(B.resumeQuranPlay(stopped, 'sourate').resumeNext, null);
  }
  {
    const { s, epoch } = start();
    const taken = B.requestQuranPlay(B.mountQuranOwner(s, 'mushaf'), 'mushaf');
    assert.deepEqual(taken.preempted, ['sourate']);
    assert.equal(B.audibleOwner(taken.session), 'mushaf');
    assert.equal(B.fireQuranPending(taken.session, 'sourate', epoch).play, false);
    assert.equal(B.fireQuranPending(taken.session, 'mushaf', epoch).play, false);
  }
  {
    const { s, epoch } = start();
    const switched = B.requestQuranPlay(s, 'sourate');
    assert.equal(switched.session.owners.sourate.pending, null);
    assert.equal(B.fireQuranPending(switched.session, 'sourate', epoch).play, false, 'changer de source annule l’attente');
    assert.equal(B.audibleOwner(switched.session), 'sourate');
  }
  {
    const { s, epoch } = start();
    const left = B.unmountQuranOwner(s, 'sourate');
    assert.equal(B.audibleOwner(left), null);
    assert.equal(B.fireQuranPending(left, 'sourate', epoch).play, false);
  }
});
t('changement de mode : réconcilie l’attente, sans second départ', () => {
  let s = B.requestQuranPlay(B.mountQuranOwner(B.createQuranSession(), 'mushaf', 'meditative'), 'mushaf').session;
  const plan = Q.planVerseEnd({ queue: three, pos: 1, loop: false, mode: 'meditative', normalDelayMs: 0 });
  const w = B.onQuranVerseFinished(s, 'mushaf', plan);
  const epoch = w.decision.epoch;
  const normal = B.applyQuranMode(w.session, 'mushaf', 'normal');
  assert.equal(normal.decision.effect, 'advance-now');
  assert.equal(normal.decision.next, 2);
  assert.equal(B.fireQuranPending(normal.session, 'mushaf', epoch).play, false, 'l’ancien délai de 5 s est annulé');
  const idle = B.applyQuranMode(normal.session, 'mushaf', 'meditative');
  assert.equal(idle.decision.effect, 'ignore', 'sans attente, on ne relance pas le verset');
  let s2 = B.requestQuranPlay(B.createQuranSession(), 'hifz').session;
  s2 = B.applyQuranMode(s2, 'hifz', 'normal').session;
  const gap = B.onQuranVerseFinished(s2, 'hifz', Q.planVerseEnd({ queue: three, pos: 0, loop: false, mode: 'normal', normalDelayMs: 2000 }));
  assert.equal(gap.decision.delayMs, 2000);
  const med = B.applyQuranMode(gap.session, 'hifz', 'meditative');
  assert.equal(med.decision.effect, 'wait');
  assert.equal(med.decision.delayMs, 5000);
  assert.notEqual(med.decision.epoch, gap.decision.epoch);
  assert.equal(B.fireQuranPending(med.session, 'hifz', gap.decision.epoch).play, false);
  const once = B.fireQuranPending(med.session, 'hifz', med.decision.epoch);
  assert.equal(once.play, true);
  assert.equal(B.fireQuranPending(once.session, 'hifz', med.decision.epoch).play, false);
});
t('un seul lecteur : ouvrir le mushaf ne lance rien, un départ explicite coupe le précédent', () => {
  let s = B.mountQuranOwner(B.createQuranSession(), 'kahf');
  s = B.requestQuranPlay(s, 'kahf').session;
  s = B.mountQuranOwner(s, 'mushaf');
  assert.equal(B.audibleOwner(s), 'kahf', 'ouvrir le mushaf ne démarre pas une seconde récitation');
  assert.equal(s.owners.mushaf.intent, 'idle');
  const play = B.requestQuranPlay(s, 'mushaf');
  assert.deepEqual(play.preempted, ['kahf']);
  assert.equal(B.audibleOwner(play.session), 'mushaf');
  assert.equal(play.session.owners.kahf.intent, 'yielded');
  assert.equal(play.session.owners.kahf.pending, null);
  const gen = play.generation;
  const again = B.requestQuranPlay(play.session, 'mushaf');
  assert.notEqual(again.generation, gen);
  assert.equal(B.isCurrentGeneration(again.session, 'mushaf', gen), false, 'un départ périmé ne rejoue pas');
  assert.equal(B.isCurrentGeneration(again.session, 'mushaf', again.generation), true);
  assert.equal(B.audibleOwner(again.session), 'mushaf');
});
t('dernier verset méditatif : fin sans boucle', () => {
  let s = B.requestQuranPlay(B.mountQuranOwner(B.createQuranSession(), 'sourate', 'meditative'), 'sourate').session;
  const end = B.onQuranVerseFinished(s, 'sourate', Q.planVerseEnd({ queue: three, pos: 2, loop: false, mode: 'meditative', normalDelayMs: 0 }));
  assert.equal(end.decision.effect, 'end');
  assert.equal(end.session.owners.sourate.pending, null);
  assert.equal(B.audibleOwner(end.session), null);
  assert.equal(B.onQuranVerseFinished(end.session, 'sourate', { type: 'end' }).decision.effect, 'ignore');
});
t('simulation : Al-Baqara entière avec fins en double et en retard', () => {
  const q = buildQueue(Array.from({ length: 286 }, (_, i) => [2, i + 1]));
  const g = Q.createTokenGate();
  let pos = 0;
  let loads = 1;
  let tok = g.begin();
  const played = [q[0].a];
  for (let guard = 0; guard < 2000; guard++) {
    const stale = tok;
    // natif : fin émise, parfois deux fois ; un événement périmé arrive aussi après le chargement suivant
    const fire = () => {
      if (!g.finish(g.current)) return false;
      const nx = Q.advance(q, pos, false);
      if (!nx) return 'end';
      pos = nx.next;
      tok = g.begin();
      loads++;
      played.push(q[pos].a);
      return true;
    };
    const r = fire();
    if (r === 'end') break;
    if (guard % 3 === 0) assert.equal(g.finish(stale), false, 'fin périmée ignorée');
    if (guard % 5 === 0) assert.equal(g.finish(stale), false, 'fin en double ignorée');
  }
  assert.equal(pos, 285);
  assert.equal(loads, 286);
  assert.deepEqual(played, Array.from({ length: 286 }, (_, i) => i + 1));
});
const endSample = (age, extra = {}) => ({
  didJustFinish: true,
  isLoaded: true,
  playingIntent: true,
  nativePlaying: false,
  currentTime: 1.7,
  duration: 1.7,
  waitingGap: false,
  loadAgeMs: age,
  isBuffering: false,
  ...extra,
});

t('verset court : la garde historique refuse, l’observation accepte la vraie fin', () => {
  assert.equal(Q.HANDOFF_GUARD_MS, 400);
  assert.equal(Q.canAcceptFinish({ didJustFinish: true, playingIntent: true, loadedToken: -1, token: 1, sawProgress: false }), false);
  assert.equal(Q.canAcceptFinish({ didJustFinish: true, playingIntent: true, loadedToken: 1, token: 1, sawProgress: false }), false, 'isLoaded à 0 puis didJustFinish, sans tic');
  const w = Q.beginLoadWatch(null);
  assert.equal(Q.observePlayback(w, endSample(30)).kind, 'ignore', 'fin collée au chargement');
  assert.equal(Q.observePlayback(w, endSample(1700)).kind, 'finish', 'طه joué jusqu’au bout sans tic');
  const parked = Q.observePlayback(w, { didJustFinish: false, isLoaded: true, playingIntent: true, nativePlaying: false, currentTime: 0, duration: 1.7, waitingGap: false, loadAgeMs: 40 });
  assert.equal(parked.watch.live, false, 'prêt à 0 n’arme pas encore');
  assert.equal(Q.observePlayback(parked.watch, endSample(50)).kind, 'ignore', 'fin trop tôt après le départ');
  const moved = Q.observePlayback(w, { didJustFinish: false, isLoaded: true, playingIntent: true, nativePlaying: true, currentTime: 0.2, duration: 1.7, waitingGap: false, loadAgeMs: 200 });
  assert.equal(moved.watch.progressed, true);
  assert.equal(Q.observePlayback(moved.watch, endSample(350)).kind, 'finish');
});

t('fin périmée après le passage au verset suivant, puis une seule fin', () => {
  let w = Q.beginLoadWatch(null);
  const first = Q.observePlayback(w, endSample(1700));
  assert.equal(first.kind, 'finish');
  assert.equal(Q.observePlayback(first.watch, endSample(1800)).kind, 'ignore', 'déjà livrée');
  w = Q.beginLoadWatch(first.watch);
  assert.equal(Q.observePlayback(w, endSample(15)).kind, 'ignore');
  const started = Q.observePlayback(w, { didJustFinish: false, isLoaded: true, playingIntent: true, nativePlaying: true, currentTime: 0.2, duration: 8, waitingGap: false, loadAgeMs: 200 });
  assert.equal(started.watch.progressed, true);
  const mid = Q.observePlayback(started.watch, { didJustFinish: true, isLoaded: true, playingIntent: true, nativePlaying: false, currentTime: 3, duration: 8, waitingGap: false, loadAgeMs: 3000 });
  assert.equal(mid.kind, 'ignore', 'un drapeau au milieu du verset n’avance pas');
  assert.equal(Q.observePlayback(started.watch, { didJustFinish: false, isLoaded: true, playingIntent: false, nativePlaying: false, currentTime: 3, duration: 8, waitingGap: false, loadAgeMs: 3000 }).kind, 'ignore', 'pause');
  assert.equal(Q.observePlayback(started.watch, { ...endSample(8000, { currentTime: 8, duration: 8 }), waitingGap: true }).kind, 'ignore', 'silence méditatif');
  assert.equal(Q.observePlayback(started.watch, endSample(8000, { currentTime: 8, duration: 8 })).kind, 'finish');
});

function playThrough(queue, loop, pattern) {
  let session = B.requestQuranPlay(B.mountQuranOwner(B.createQuranSession(), 'listen', 'normal'), 'listen').session;
  let pos = 0;
  let w = Q.beginLoadWatch(null);
  const heard = [];
  for (let guard = 0; guard < queue.length + 3; guard++) {
    heard.push(queue[pos].a);
    const age = pattern === 'ticks' ? 8000 : 1700;
    const sample = endSample(age, pattern === 'reset' ? { currentTime: 0 } : pattern === 'short' ? {} : { currentTime: 8, duration: 8 });
    if (pattern === 'ticks') {
      const tick = Q.observePlayback(w, { didJustFinish: false, isLoaded: true, playingIntent: true, nativePlaying: true, currentTime: 0.4, duration: 8, waitingGap: false, loadAgeMs: 400 });
      assert.equal(tick.kind, 'ignore');
      w = tick.watch;
    }
    const fin = Q.observePlayback(w, sample);
    assert.equal(fin.kind, 'finish', `fin du verset ${queue[pos].a}`);
    const plan = Q.planVerseEnd({ queue, pos, loop, mode: 'normal', normalDelayMs: 0 });
    const done = B.onQuranVerseFinished(session, 'listen', plan);
    session = done.session;
    if (plan.type === 'end') {
      assert.equal(done.decision.effect, 'end');
      return { heard, session };
    }
    assert.equal(done.decision.effect, 'advance-now');
    assert.equal(done.decision.next, pos + 1);
    w = Q.beginLoadWatch(fin.watch);
    assert.equal(Q.observePlayback(w, { ...sample, loadAgeMs: 20 }).kind, 'ignore', 'le replace ne saute pas le verset');
    session = B.armQuranVerse(session, 'listen');
    pos = done.decision.next;
  }
  throw new Error('la file ne s’est pas arrêtée');
}

t('Écouter : sourate 20, verset 1 court puis toute la sourate, arrêt au dernier', () => {
  const q = buildQueue(Array.from({ length: 135 }, (_, i) => [20, i + 1]));
  assert.equal(q.length, 135);
  const short = playThrough(q.slice(0, 3), false, 'short');
  assert.deepEqual(short.heard, [1, 2, 3]);
  const full = playThrough(q, false, 'ticks');
  assert.equal(full.heard[0], 1);
  assert.equal(full.heard[1], 2);
  assert.equal(full.heard.at(-1), 135);
  assert.equal(full.heard.length, 135);
  assert.equal(B.audibleOwner(full.session), null);
});

t('pause au milieu reprend le verset ; Lecture après la fin enchaîne', () => {
  const q = buildQueue([[20, 1], [20, 2], [20, 3]]);
  assert.deepEqual(Q.resumeAt({ queue: q, pos: 0, loop: false, atEnd: false }), { kind: 'replay' });
  assert.deepEqual(Q.resumeAt({ queue: q, pos: 0, loop: false, atEnd: true }), { kind: 'advance', next: 1, same: false });
  assert.deepEqual(Q.resumeAt({ queue: q, pos: 2, loop: false, atEnd: true }), { kind: 'end' });
  let s = B.requestQuranPlay(B.mountQuranOwner(B.createQuranSession(), 'listen'), 'listen').session;
  const paused = B.userPauseQuran(s, 'listen');
  const back = B.resumeQuranPlay(paused, 'listen');
  assert.equal(back.resumeNext, null, 'pause au milieu : pas de verset suivant en attente');
  assert.equal(Q.resumeAt({ queue: q, pos: 0, loop: false, atEnd: true }).kind, 'advance');
});

t('répétition hifz : verset, plage, sourate, puis Écouter n’en hérite pas', () => {
  const verse = H.materialize(H.openCursor({ scope: 'verse', each: 3, times: 1, pauseSec: 0, rate: 1 }, 20, 1, 135));
  assert.equal(verse.loop, false);
  assert.equal(verse.queue.length, 3);
  const once = playThrough(verse.queue, verse.loop, 'ticks');
  assert.deepEqual(once.heard, [1, 1, 1]);
  const range = H.materialize(H.openCursor({ scope: 'range', each: 1, times: 2, pauseSec: 0, rate: 1 }, 20, 1, 2));
  assert.deepEqual(playThrough(range.queue, range.loop, 'short').heard, [1, 2, 1, 2]);
  const sura = H.materialize(H.openCursor({ scope: 'sura', each: 1, times: 1, pauseSec: 0, rate: 1 }, 112, 1, 1));
  assert.deepEqual(playThrough(sura.queue, sura.loop, 'ticks').heard, [1, 2, 3, 4]);
  const forever = H.materialize(H.openCursor({ scope: 'verse', each: 0, times: 1, pauseSec: 0, rate: 1 }, 20, 1, 1));
  assert.equal(forever.loop, true);
  assert.equal(Q.planVerseEnd({ queue: forever.queue, pos: 0, loop: true, mode: 'normal', normalDelayMs: 0 }).same, true);
  let s = B.mountQuranOwner(B.createQuranSession(), 'hifz');
  s = B.mountQuranOwner(s, 'listen');
  s = B.requestQuranPlay(s, 'hifz').session;
  const stopped = B.onQuranVerseFinished(s, 'hifz', { type: 'end' });
  assert.equal(stopped.decision.effect, 'end');
  s = B.requestQuranPlay(stopped.session, 'listen').session;
  const next = B.onQuranVerseFinished(s, 'listen', Q.planVerseEnd({ queue: buildQueue([[20, 1], [20, 2]]), pos: 0, loop: false, mode: 'normal', normalDelayMs: 0 }));
  assert.equal(next.decision.effect, 'advance-now');
  assert.equal(next.decision.next, 1);
  const armed = B.armQuranVerse(next.session, 'listen');
  assert.equal(armed.owners.listen.finishConsumed, false, 'le verset suivant peut encore signaler sa fin');
  assert.equal(armed.owners.hifz.intent, 'ended');
  assert.notEqual(armed.activeId, 'hifz');
});

const stopped = (age, extra = {}) => ({
  didJustFinish: false,
  isLoaded: true,
  playingIntent: true,
  nativePlaying: false,
  currentTime: 0,
  duration: 0,
  waitingGap: false,
  loadAgeMs: age,
  isBuffering: false,
  ...extra,
});

t('verset court : didJustFinish remet la tête à 0, sans tic, une fois la durée écoulée', () => {
  const w = Q.beginLoadWatch(null);
  assert.equal(Q.observePlayback(w, endSample(50, { currentTime: 0 })).kind, 'ignore', 'trop tôt pour être طه');
  const fin = Q.observePlayback(w, endSample(1700, { currentTime: 0 }));
  assert.equal(fin.kind, 'finish', 'طه fini, tête remise à 0, aucun tic');
  assert.equal(Q.observePlayback(fin.watch, endSample(1900, { currentTime: 0 })).kind, 'ignore', 'pas de second passage');
  assert.equal(Q.observeHold(fin.watch, stopped(2000, { currentTime: 1.7, duration: 1.7 })).kind, 'ignore', 'le sondage ne redéclenche pas');
});

t('course de statuts : le drapeau puis la position, une seule fin', () => {
  const w = Q.beginLoadWatch(null);
  const flag = Q.observePlayback(w, endSample(1600, { currentTime: 0, duration: 0 }));
  assert.equal(flag.kind, 'ignore', 'drapeau seul, durée encore inconnue');
  assert.equal(flag.watch.sawFinishFlag, true);
  const pos = Q.observePlayback(flag.watch, stopped(1650, { currentTime: 1.7, duration: 1.7 }));
  assert.equal(pos.kind, 'finish', 'la position rattrape le drapeau');
  assert.equal(Q.observePlayback(pos.watch, stopped(1700, { currentTime: 1.7, duration: 1.7 })).kind, 'ignore');
});

t('verset très court : le seul tic est déjà en fin de piste, puis silence', () => {
  const w = Q.beginLoadWatch(null);
  const tick = Q.observePlayback(w, {
    didJustFinish: false,
    isLoaded: true,
    playingIntent: true,
    nativePlaying: true,
    currentTime: 0.35,
    duration: 0.5,
    waitingGap: false,
    loadAgeMs: 350,
    isBuffering: false,
  });
  assert.equal(tick.kind, 'ignore', 'encore en lecture');
  assert.equal(tick.watch.live, true, 'la marge de fin arme quand même le verset');
  assert.equal(tick.watch.sawNearEnd, true);
  const held = Q.observeHold(tick.watch, stopped(700));
  assert.equal(held.kind, 'finish', 'le lecteur s’est tu sans didJustFinish');
  assert.equal(Q.observeHold(held.watch, stopped(900)).kind, 'ignore');
  assert.equal(Q.observeHold(tick.watch, { ...stopped(500), waitingGap: true }).kind, 'ignore', 'silence méditatif');
  assert.equal(Q.observeHold(tick.watch, { ...stopped(500), playingIntent: false }).kind, 'ignore', 'pause');
});

t('le sondage n’avance pas un appel au milieu, ni le replace tout neuf', () => {
  let w = Q.beginLoadWatch(null);
  w = Q.observePlayback(w, {
    didJustFinish: false,
    isLoaded: true,
    playingIntent: true,
    nativePlaying: true,
    currentTime: 0.4,
    duration: 8,
    waitingGap: false,
    loadAgeMs: 400,
  }).watch;
  assert.equal(Q.observeHold(w, stopped(2500, { currentTime: 3, duration: 8 })).kind, 'ignore', 'interruption au milieu');
  const fresh = Q.beginLoadWatch(w);
  assert.equal(Q.observeHold(fresh, stopped(20, { currentTime: 1.7, duration: 1.7 })).kind, 'ignore', 'position de l’ancien fichier');
  assert.equal(Q.observeHold(fresh, stopped(500, { currentTime: 1.7, duration: 1.7 })).kind, 'ignore', 'toujours pas de lecture sur ce chargement');
});

t('web : lecture annoncée à 0, puis la tête est en fin sans didJustFinish', () => {
  const w = Q.beginLoadWatch(null);
  const play = Q.observePlayback(w, {
    didJustFinish: false,
    isLoaded: true,
    playingIntent: true,
    nativePlaying: true,
    currentTime: 0,
    duration: 1.7,
    waitingGap: false,
    loadAgeMs: 20,
  });
  assert.equal(play.kind, 'ignore');
  assert.equal(play.watch.live, true);
  assert.equal(play.watch.progressed, false, 'la position 0 n’est pas une progression');
  const held = Q.observeHold(play.watch, stopped(1700, { currentTime: 1.7, duration: 1.7 }));
  assert.equal(held.kind, 'finish');
});

t('Écouter : sourate 20, verset 1 tête à 0, puis silence au dernier verset', () => {
  const q = buildQueue(Array.from({ length: 135 }, (_, i) => [20, i + 1]));
  const head = playThrough(q.slice(0, 3), false, 'reset');
  assert.deepEqual(head.heard, [1, 2, 3]);
  let session = B.requestQuranPlay(B.mountQuranOwner(B.createQuranSession(), 'listen', 'normal'), 'listen').session;
  let w = Q.beginLoadWatch(null);
  const tick = Q.observePlayback(w, {
    didJustFinish: false,
    isLoaded: true,
    playingIntent: true,
    nativePlaying: true,
    currentTime: 1.2,
    duration: 1.7,
    waitingGap: false,
    loadAgeMs: 1200,
  });
  assert.equal(tick.kind, 'ignore');
  const held = Q.observeHold(tick.watch, stopped(1800, { currentTime: 1.7, duration: 1.7 }));
  assert.equal(held.kind, 'finish', 'verset 135 tu, sans drapeau');
  assert.equal(Q.observeHold(held.watch, stopped(2000, { currentTime: 1.7, duration: 1.7 })).kind, 'ignore');
  const plan = Q.planVerseEnd({ queue: q, pos: 134, loop: false, mode: 'normal', normalDelayMs: 0 });
  assert.equal(plan.type, 'end');
  const done = B.onQuranVerseFinished(session, 'listen', plan);
  assert.equal(done.decision.effect, 'end');
  assert.equal(B.audibleOwner(done.session), null);
});

t('secours durée + statut : clip court arrêté, tête à 0, sans drapeau', () => {
  assert.equal(Q.SHORT_CLIP_S, 2.5);
  const tick = Q.observePlayback(Q.beginLoadWatch(null), {
    didJustFinish: false,
    isLoaded: true,
    playingIntent: true,
    nativePlaying: true,
    currentTime: 0.4,
    duration: 1.7,
    waitingGap: false,
    loadAgeMs: 400,
  });
  assert.equal(tick.kind, 'ignore');
  assert.equal(tick.watch.progressed, true);
  assert.equal(tick.watch.sawNearEnd, false, '0,4 s n’est pas encore la fin de طه');
  const sample = stopped(1700, { currentTime: 0, duration: 1.7 });
  assert.equal(Q.stoppedForDuration(tick.watch, sample), true);
  const held = Q.observeHold(tick.watch, sample);
  assert.equal(held.kind, 'finish');
  assert.equal(Q.stoppedForDuration(held.watch, sample), false, 'déjà livré');
  assert.equal(Q.observeHold(held.watch, sample).kind, 'ignore');
  assert.equal(Q.observePlayback(held.watch, endSample(1900, { currentTime: 0 })).kind, 'ignore');
  const long = Q.observePlayback(Q.beginLoadWatch(null), {
    didJustFinish: false,
    isLoaded: true,
    playingIntent: true,
    nativePlaying: true,
    currentTime: 1,
    duration: 8,
    waitingGap: false,
    loadAgeMs: 1000,
  }).watch;
  assert.equal(Q.stoppedForDuration(long, stopped(9000, { currentTime: 0, duration: 8 })), false, 'verset long, tête remise à 0');
  assert.equal(Q.observeHold(long, stopped(9000, { currentTime: 3, duration: 8 })).kind, 'ignore', 'tête encore au milieu');
  const announced = Q.observePlayback(Q.beginLoadWatch(null), {
    didJustFinish: false,
    isLoaded: true,
    playingIntent: true,
    nativePlaying: true,
    currentTime: 0,
    duration: 1.7,
    waitingGap: false,
    loadAgeMs: 20,
  }).watch;
  assert.equal(Q.stoppedForDuration(announced, stopped(1700, { currentTime: 0, duration: 1.7 })), false, 'play à 0 sans audio entendu');
});

t('Écouter : trempage طه 1–5 et chaînes de versets courts', () => {
  const taha = Array.from({ length: 5 }, (_, i) => [20, i + 1]);
  for (const pattern of ['short', 'ticks', 'reset']) {
    const run = playThrough(buildQueue(taha), false, pattern);
    assert.deepEqual(run.heard, [1, 2, 3, 4, 5], pattern);
    assert.equal(B.audibleOwner(run.session), null, pattern);
  }
  const chains = [
    [103, 3],
    [108, 3],
    [110, 3],
    [112, 4],
    [113, 5],
    [114, 6],
  ];
  const all = [];
  for (const [s, nAyah] of chains) {
    const pairs = Array.from({ length: nAyah }, (_, i) => [s, i + 1]);
    const alone = playThrough(buildQueue(pairs), false, 'short');
    assert.deepEqual(alone.heard, pairs.map(([, a]) => a), `sourate ${s}`);
    assert.equal(B.audibleOwner(alone.session), null);
    all.push(...pairs);
  }
  for (let pass = 0; pass < 12; pass++) {
    const pattern = pass % 3 === 0 ? 'short' : pass % 3 === 1 ? 'reset' : 'ticks';
    const run = playThrough(buildQueue(all), false, pattern);
    assert.deepEqual(run.heard, all.map(([, a]) => a), `passe ${pass}`);
    assert.equal(run.heard.length, 3 + 3 + 3 + 4 + 5 + 6);
    assert.equal(B.audibleOwner(run.session), null);
  }
});

t('un seul passage au verset suivant, même si drapeau, durée et position arrivent tous', () => {
  const q = buildQueue([[20, 1], [20, 2], [20, 135]]);
  let w = Q.observePlayback(Q.beginLoadWatch(null), {
    didJustFinish: false,
    isLoaded: true,
    playingIntent: true,
    nativePlaying: true,
    currentTime: 0.4,
    duration: 1.7,
    waitingGap: false,
    loadAgeMs: 400,
  }).watch;
  const signals = [
    stopped(1700, { currentTime: 0, duration: 1.7 }),
    endSample(1750, { currentTime: 0 }),
    stopped(1800, { currentTime: 1.7, duration: 1.7 }),
  ];
  let finishes = 0;
  for (const s of signals) {
    const byStatus = Q.observePlayback(w, s);
    w = byStatus.watch;
    if (byStatus.kind === 'finish') finishes += 1;
    const byHold = Q.observeHold(w, s);
    w = byHold.watch;
    if (byHold.kind === 'finish') finishes += 1;
  }
  assert.equal(finishes, 1);
  const plan = Q.planVerseEnd({ queue: q, pos: 0, loop: false, mode: 'normal', normalDelayMs: 0 });
  assert.deepEqual(plan, { type: 'now', next: 1, same: false });
  const end = Q.planVerseEnd({ queue: q, pos: 2, loop: false, mode: 'normal', normalDelayMs: 0 });
  assert.equal(end.type, 'end');
});

t('Écouter : trempage طه 1–5 et chaînes de versets courts', () => {
  const taha = Array.from({ length: 5 }, (_, i) => [20, i + 1]);
  for (const pattern of ['short', 'ticks', 'reset']) {
    const run = playThrough(buildQueue(taha), false, pattern);
    assert.deepEqual(run.heard, [1, 2, 3, 4, 5], pattern);
    assert.equal(B.audibleOwner(run.session), null, pattern);
  }
  const chains = [
    [103, 3],
    [108, 3],
    [110, 3],
    [112, 4],
    [113, 5],
    [114, 6],
  ];
  const all = [];
  for (const [s, nAyah] of chains) {
    const pairs = Array.from({ length: nAyah }, (_, i) => [s, i + 1]);
    const alone = playThrough(buildQueue(pairs), false, 'short');
    assert.deepEqual(alone.heard, pairs.map(([, a]) => a), `sourate ${s}`);
    assert.equal(B.audibleOwner(alone.session), null);
    all.push(...pairs);
  }
  for (let pass = 0; pass < 12; pass++) {
    const pattern = pass % 3 === 0 ? 'short' : pass % 3 === 1 ? 'reset' : 'ticks';
    const run = playThrough(buildQueue(all), false, pattern);
    assert.deepEqual(run.heard, all.map(([, a]) => a), `passe ${pass}`);
    assert.equal(run.heard.length, 3 + 3 + 3 + 4 + 5 + 6);
    assert.equal(B.audibleOwner(run.session), null);
  }
});

console.log(`test-recitation-queue : ${n} groupes OK`);
