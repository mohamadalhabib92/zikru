import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { approvedOnly, type ContentItem } from './content';
import { emitClicks } from './community/clicks';
import { tasbihStore, useData } from './data';
import { withFatiha } from './fatiha';
import { DICTS } from './i18n';
import { computeDay, hhmm, type Place } from './prayer';
import { useSettings } from './settings';
import { afterInteractive } from './startup-defer';
import { upcomingFard } from './widget-data';
import { useZikrs } from './zikrs';
import type { Zikr } from './zikr';
import { watchNative } from './watch-bridge';
import { buildCatalog, sessionsFromPayload, sessionsPayload, watchLang, type WatchMeta, type WatchPrayer } from './watch-sync';

/**
 * Envoie à la montre la liste du jour et la composition courante, et range les séances
 * qu’elle renvoie. Le compteur n’est pas Premium : aucun droit n’est consulté ici.
 * Hors iOS, `watchNative` est nul et ce hook ne fait rien.
 */
function pickComposition(zikrs: Zikr[], activeId: string): Zikr | null {
  const current = zikrs.find((z) => z.items.some((it) => it.id === activeId || `${z.name} · ${it.label}` === activeId));
  if (current?.items.length) return current;
  const filled = zikrs.filter((z) => z.items.some((it) => it.ar.trim()));
  filled.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  return filled[0] ?? null;
}

/** Mêmes heures que l’app : calcul partagé, fuseau de la ville, ajustements déjà dans computeDay. */
function prayersOf(s: { place: Place; method: Parameters<typeof computeDay>[2]; madhab: 'shafi' | 'hanafi'; prayer?: Parameters<typeof computeDay>[4]; lang: string }, now: Date): WatchPrayer[] {
  const dict = DICTS[watchLang(s.lang)];
  const today = computeDay(now, s.place, s.method, s.madhab, s.prayer);
  const tomorrow = computeDay(new Date(now.getTime() + 86400000), s.place, s.method, s.madhab, s.prayer);
  return upcomingFard(today, tomorrow, now).slice(0, 8).map((row) => ({
    name: dict[row.key],
    time: hhmm(row.time, s.place.tz),
    at: row.time.getTime(),
  }));
}

function todayOf(content: ContentItem[], activeId: string, target: number) {
  return approvedOnly(content)
    .filter((c) => c.arabic.trim())
    .map((c) => ({
      id: c.id,
      ar: c.arabic,
      label: c.transliteration?.trim() || c.arabic,
      goal: c.id === activeId ? Math.max(0, target) : c.defaultCount && c.defaultCount > 0 ? c.defaultCount : 33,
    }));
}

export function useWatchSync() {
  const native = watchNative;
  const { s, ready: settingsReady } = useSettings();
  const { content, tasbih, ready: dataReady } = useData();
  const { zikrs, ready: zikrReady } = useZikrs();
  const latest = useRef({ s, content, tasbih, zikrs });
  useEffect(() => {
    latest.current = { s, content, tasbih, zikrs };
  });

  useEffect(() => {
    try {
      if (!native?.supported()) return;
      return native.subscribe((json) => {
        try {
          const sessions = sessionsFromPayload(json);
          if (!sessions.length) return;
          const r = tasbihStore.mergeWatch(sessions);
          if (r.added > 0) emitClicks(r.added, 'watch');
        } catch {
          /* une séance montre illisible ne doit pas arrêter le téléphone */
        }
      });
    } catch {
      return;
    }
  }, [native]);

  useEffect(() => {
    try {
      if (!native?.supported() || !native.pushLive || !dataReady) return;
      const phone = tasbihStore.notePhone(Date.now());
      if (phone) native.pushLive(sessionsPayload([phone]));
    } catch {
      /* idem */
    }
  }, [native, dataReady, tasbih]);

  useEffect(() => {
    if (!native?.supported() || !settingsReady || !dataReady || !zikrReady) return;
    let dead = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let sub: { remove: () => void } | undefined;
    const send = () => {
      if (dead) return;
      try {
      const phone = tasbihStore.notePhone(Date.now());
      if (!phone) return;
      const cur = latest.current;
      const meta = (tasbihStore.doc().watch ?? null) as WatchMeta | null;
      const comp = pickComposition(cur.zikrs, cur.tasbih.dhikrId);
      const items = comp ? withFatiha(comp.items, cur.s.fatihaFirst !== false) : [];
      const catalog = buildCatalog({
        lang: cur.s.lang,
        today: todayOf(cur.content, cur.tasbih.dhikrId, cur.tasbih.target),
        composition: items.map((it) => ({ id: it.id, ar: it.ar, label: it.label, goal: it.reps, alias: comp ? `${comp.name} · ${it.label}` : undefined })),
        compositionTitle: comp?.name ?? '',
        activeId: cur.tasbih.dhikrId,
        phone,
        applied: meta?.applied ?? {},
        epochs: meta?.epochs ?? {},
        now: Date.now(),
        prayers: prayersOf(cur.s, new Date()),
      });
      native.pushContext(JSON.stringify(catalog));
      const live = sessionsPayload([phone]);
      if (native.pushLive) native.pushLive(live);
      else native.transferSessions(live);
      } catch {
        /* la montre peut manquer : l’accueil continue */
      }
    };
    // L’abonnement aux séances reçues reste immédiat (plus haut). L’envoi du catalogue attend la première peinture.
    const cancel = afterInteractive(() => {
      timer = setTimeout(send, 700);
      sub = AppState.addEventListener('change', (st) => {
        if (st !== 'active') send();
      });
    });
    return () => {
      dead = true;
      cancel();
      clearTimeout(timer);
      sub?.remove();
    };
  }, [native, settingsReady, dataReady, zikrReady, tasbih, content, zikrs, s.lang, s.fatihaFirst, s.place, s.method, s.madhab, s.prayer]);
}
