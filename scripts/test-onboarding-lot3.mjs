// Introduction en 3 étapes : ordre, tout passable, autorisations seulement après un geste, migration, persistance.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLib } from './load-lib.mjs';

const { 'onboarding-gate': G, 'onboarding-city-search': C } = await loadLib(['onboarding-gate', 'onboarding-city-search'], 'intro3');
const onboarding = readFileSync(new URL('../src/app/onboarding.tsx', import.meta.url), 'utf8');

assert.deepEqual([...G.ONBOARDING_STEPS], ['lang', 'place', 'reminders']);
assert.deepEqual([...G.ONBOARDING_PRIMARY_LANGS], ['fr', 'en', 'ar']);

let index = 0;
const seen = [];
for (let n = 0; n < 3; n++) {
  seen.push(G.ONBOARDING_STEPS[index]);
  const moved = G.skipOnboardingStep(index);
  if (moved.done) {
    assert.equal(n, 2);
    break;
  }
  index = moved.index;
}
assert.deepEqual(seen, ['lang', 'place', 'reminders']);
assert.equal(G.skipOnboardingStep(2).done, true);
assert.equal(G.permissionRequestAllowed(false), false);
assert.equal(G.permissionRequestAllowed(true), true);

assert.equal(G.shouldSkipOnboarding({ settingsStatus: 'ok', settings: { onboarded: true, lang: 'ar', method: 'UOIF', place: { label: 'Paris', source: 'manual' } }, blobs: {} }), true);
assert.equal(G.shouldSkipOnboarding({ settingsStatus: 'ok', settings: { lang: 'en', place: { label: 'Dakar', source: 'manual' }, method: 'MuslimWorldLeague' }, blobs: {} }), true);
const kept = G.withOnboardingComplete({ onboarded: false, lang: 'ar', method: 'UOIF', place: { label: 'Paris', lat: 48.8, lng: 2.3, source: 'manual' }, reminders: false });
assert.equal(kept.onboarded, true);
assert.equal(kept.lang, 'ar');
assert.equal(kept.method, 'UOIF');
assert.equal(kept.place.label, 'Paris');
assert.equal(kept.reminders, false);

assert.ok(C.searchOnboardingCities('dakar').some((c) => c.label === 'Dakar'));
assert.equal(C.methodForRegion('US'), 'NorthAmerica');
assert.equal(C.methodForRegion('SA'), 'UmmAlQura');
assert.equal(C.methodForRegion('CH'), 'UOIF');
assert.equal(C.methodForRegion('SN'), 'MuslimWorldLeague');

assert.match(onboarding, /skipOnboardingStep/);
assert.match(onboarding, /permissionRequestAllowed\(true\)/);
const mountEffect = onboarding.slice(onboarding.indexOf('useEffect(() => {'), onboarding.indexOf('const finish'));
assert.equal(mountEffect.includes('requestReminderPermission'), false);
assert.equal(mountEffect.includes('readGpsPlace'), false);
assert.match(onboarding, /reminder-health/);
assert.match(onboarding, /Bêta — aidez-nous à relire/);
assert.equal(/bague/.test(onboarding), false);

console.log('onboarding lot 3 ok');
