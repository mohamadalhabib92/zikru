// Accueil guidé < 60 s et démarrage différé. Ne touche aucune donnée réelle.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLib } from './load-lib.mjs';

const { 'onboarding-gate': G, 'startup-timing': S } = await loadLib(['onboarding-gate', 'startup-timing'], 'onboard');

const read = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

const fresh = { settingsStatus: 'missing', settings: null, blobs: {} };
assert.equal(G.shouldSkipOnboarding(fresh), false, 'nouveau compte : accueil guidé');

assert.equal(
  G.shouldSkipOnboarding({ settingsStatus: 'ok', settings: { onboarded: true, lang: 'ar', place: { source: 'gps', label: 'Dakar' } }, blobs: {} }),
  true,
  'déjà terminé',
);

assert.equal(
  G.shouldSkipOnboarding({ settingsStatus: 'ok', settings: { lang: 'ar', place: { label: 'Dakar', source: 'manual' } }, blobs: {} }),
  true,
  'réglages anciens sans drapeau onboarded',
);

assert.equal(
  G.shouldSkipOnboarding({
    settingsStatus: 'ok',
    settings: { onboarded: false, lang: 'fr', reminders: false, place: { label: 'Lausanne', source: 'example' } },
    blobs: {},
  }),
  false,
  'drapeau false et lieu d’exemple : nouveau ou après effacement',
);

assert.equal(
  G.shouldSkipOnboarding({
    settingsStatus: 'ok',
    settings: { onboarded: false, reminders: false, place: { label: 'Genève', source: 'manual' } },
    blobs: {},
  }),
  true,
  'lieu déjà choisi',
);

assert.equal(
  G.shouldSkipOnboarding({
    settingsStatus: 'ok',
    settings: { onboarded: false, reminders: true, place: { source: 'example', label: 'Lausanne' } },
    blobs: {},
  }),
  true,
  'rappels déjà enregistrés',
);

const withCount = {
  settingsStatus: 'ok',
  settings: { onboarded: false, lang: 'fr', place: { source: 'example', label: 'Lausanne' }, method: 'MuslimWorldLeague' },
  blobs: { tasbih: { count: 12, total: 40, sessions: [{ id: 's', count: 40 }] } },
};
assert.equal(G.shouldSkipOnboarding(withCount), true, 'compteur existant : ne pas renvoyer dans l’accueil');
assert.equal(
  G.shouldSkipOnboarding({
    settingsStatus: 'ok',
    settings: { onboarded: false, place: { source: 'example' } },
    blobs: { tasbih: { count: 0, total: 0, sessions: [] } },
  }),
  false,
  'compteur vide : pas un usage',
);

const kept = G.withOnboardingComplete({ ...withCount.settings, hijriOffset: 1 });
assert.equal(kept.onboarded, true);
assert.equal(kept.lang, 'fr');
assert.equal(kept.method, 'MuslimWorldLeague');
assert.equal(kept.hijriOffset, 1);
assert.deepEqual(kept.place, withCount.settings.place);

assert.equal(G.shouldSkipOnboarding({ settingsStatus: 'corrupt', settings: null, blobs: {} }), true);
assert.equal(G.shouldSkipOnboarding({ settingsStatus: 'error', settings: null, blobs: {} }), true);
assert.equal(G.shouldSkipOnboarding({ settingsStatus: 'missing', settings: null, blobs: { tasbih: { unreadable: true } } }), true, 'illisible : on ne force pas');

assert.equal(
  G.shouldSkipOnboarding({
    settingsStatus: 'missing',
    settings: null,
    blobs: { ramadan: { mode: 'auto', notif: { suhur: false, iftar: false }, log: {} } },
  }),
  false,
  'ramadan par défaut : pas un usage',
);
assert.equal(
  G.shouldSkipOnboarding({
    settingsStatus: 'missing',
    settings: null,
    blobs: { ramadan: { mode: 'auto', notif: { suhur: true, iftar: true }, log: {} } },
  }),
  true,
);
assert.equal(G.shouldSkipOnboarding({ settingsStatus: 'missing', settings: null, blobs: { 'quran-last': { n: 2, ayah: 5 } } }), true);
assert.equal(G.shouldSkipOnboarding({ settingsStatus: 'missing', settings: null, blobs: { zikrs: [{ id: 'z' }] } }), true);
assert.equal(G.shouldSkipOnboarding({ settingsStatus: 'missing', settings: null, blobs: { 'hifz-cards': { '2:255': { n: 1 } } } }), true);

assert.deepEqual(G.resolveOnboardingGate(true, { ready: false, skip: false }), { ready: true, skip: true });
assert.deepEqual(G.resolveOnboardingGate(false, { ready: true, skip: false }), { ready: true, skip: false });
assert.deepEqual(G.resolveOnboardingGate(false, { ready: false, skip: true }), { ready: false, skip: true });

assert.deepEqual([...G.ONBOARDING_STEPS], ['lang', 'place', 'reminders']);
assert.ok(G.ONBOARDING_STEPS.length <= G.ONBOARDING_MAX_STEPS);
assert.equal(G.ONBOARDING_MAX_STEPS, 4);
assert.equal(G.ONBOARDING_MAX_SECONDS, 60);
assert.equal(G.onboardingWithinBudget(), true);
assert.equal(G.onboardingWithinBudget(['a', 'b', 'c', 'd', 'e']), false);
assert.ok(G.ONBOARDING_STEP_SECONDS * G.ONBOARDING_STEPS.length <= 60);
for (const code of ['fr', 'en', 'ar']) assert.ok(G.ONBOARDING_PRIMARY_LANGS.includes(code), code);
assert.equal(G.ONBOARDING_PRIMARY_LANGS.includes('de'), false);

S.resetStartupMarks();
S.markStartup('boot', 5000);
S.markStartup('root-mount', 5012);
S.markStartup('interactive', 5080);
S.markStartup('interactive', 9999);
const tl = S.startupTimeline();
assert.equal(tl.bootToRootMs, 12);
assert.equal(tl.bootToInteractiveMs, 80);
assert.equal(tl.withinBudget, true);
assert.equal(tl.budgetMs, 1500);
const published = S.publishStartup();
assert.equal(published.bootToInteractiveMs, 80);
assert.equal(globalThis.__ZIKRU_STARTUP__.bootToInteractiveMs, 80);

const queue = [];
let ran = 0;
const cancel = S.scheduleAfterInteractive(() => {
  ran += 1;
}, {
  requestAnimationFrame: (cb) => queue.push(cb),
  setTimeout: (cb) => cb(),
  clearTimeout: () => {},
});
assert.equal(ran, 0, 'pas avant la peinture');
queue.shift()();
assert.equal(ran, 0);
queue.shift()();
assert.equal(ran, 1);
assert.equal(typeof cancel, 'function');

let ran2 = 0;
const q2 = [];
const stop = S.scheduleAfterInteractive(() => {
  ran2 += 1;
}, {
  requestAnimationFrame: (cb) => q2.push(cb),
  runAfterInteractions: (fn) => {
    q2.push(fn);
    return { cancel() {} };
  },
  setTimeout: () => {
    throw new Error('setTimeout ne doit pas servir si InteractionManager est là');
  },
  clearTimeout: () => {},
});
stop();
while (q2.length) q2.shift()();
assert.equal(ran2, 0, 'annulé : le travail différé ne part pas');

const timingSrc = read('src/lib/startup-timing.ts');
assert.equal(/fetch\s*\(/.test(timingSrc), false);
assert.equal(/https?:\/\//.test(timingSrc), false);

const onboarding = read('src/app/onboarding.tsx');
assert.match(onboarding, /if \(Platform\.isTV\) return <Redirect href="\/tv" \/>/);
assert.match(onboarding, /set\(\{ onboarded: true \}\)/);
assert.equal(/bague|smart ring|onb_ble|\/ring/.test(onboarding), false);
assert.match(onboarding, /ONBOARDING_STEPS/);
assert.match(onboarding, /gate\.skip/);

const home = read('src/app/(tabs)/index.tsx');
assert.match(home, /import\('@\/components\/home\/HomeDeferred'\)/);
assert.match(home, /afterInteractive/);
assert.match(home, /markStartup\('interactive'\)/);
assert.equal(/from '@\/lib\/duas'/.test(home), false);
assert.equal(/from '@\/lib\/quran-duas'/.test(home), false);
assert.equal(/from '@\/lib\/srs'/.test(home), false);

const layout = read('src/app/_layout.tsx');
assert.equal(/if \(!catReady\)/.test(layout), false);
assert.match(layout, /markStartup\('root-mount'\)/);
assert.match(layout, /import\('@\/components\/startup\/DeferredRoot'\)/);

const data = read('src/lib/data.tsx');
assert.match(data, /afterInteractive\(\(\) => \{\s*void bleCounter\.init\(\)/);

const tabs = read('src/app/(tabs)/_layout.tsx');
assert.match(tabs, /lazy: true/);
assert.match(tabs, /!gate\.skip/);
assert.match(tabs, /import\('@\/components\/startup\/DeferredTabs'\)/);

console.log('onboarding + startup ok');
