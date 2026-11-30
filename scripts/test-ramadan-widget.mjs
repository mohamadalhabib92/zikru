// Instantané du widget Ramadan et de l’activité en direct (iPhone seulement).
// Jeûne / nuit, décalage hégirien ±1, Ramadan 1448 = 8 février 2027, repli hors Ramadan, garde iOS.
process.env.TZ = 'Europe/Zurich';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { loadLib } from './load-lib.mjs';

const { 'ramadan-widget': RW, ramadan: R } = await loadLib(['ramadan-widget', 'ramadan'], 'ramadan-widget');
let ok = 0;
const test = (n, f) => {
  f();
  ok++;
  console.log('✓', n);
};
const D = (y, m, d, h = 12, mi = 0) => new Date(y, m - 1, d, h, mi);
const P0 = R.DEFAULT_RAMADAN;
const NAMES = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
const rows = (d, f = [5, 30], m = [17, 30]) => [
  { key: 'fajr', time: new Date(d.getFullYear(), d.getMonth(), d.getDate(), f[0], f[1]) },
  { key: 'sunrise', time: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 7, 5) },
  { key: 'dhuhr', time: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 20) },
  { key: 'asr', time: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 15, 0) },
  { key: 'maghrib', time: new Date(d.getFullYear(), d.getMonth(), d.getDate(), m[0], m[1]) },
  { key: 'isha', time: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 19, 0) },
];
const input = (now, extra = {}) => ({
  now,
  today: rows(now),
  tomorrow: rows(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12)),
  offset: 0,
  calendar: 'tabular',
  prefs: P0,
  place: 'Genève',
  lang: 'fr',
  prayerNames: NAMES,
  liveEnabled: true,
  platform: 'ios',
  ...extra,
});

test('Ramadan 1448 : 8 février 2027, jour 1 / 30, jeûne vers l’iftar', () => {
  const s = RW.buildRamadanSurfaces(input(D(2027, 2, 8, 12, 0)));
  assert.equal(s.widget.year, 1448);
  assert.equal(s.widget.day, 1);
  assert.equal(s.widget.length, 30);
  assert.equal(s.widget.dayLabel, 'Jour 1 / 30');
  assert.equal(s.widget.phase, 'fasting');
  assert.equal(s.widget.status, 'Jeûne');
  assert.equal(s.widget.milestone, 'Iftar');
  assert.equal(s.widget.milestoneTime, '17:30');
  assert.equal(s.widget.suhurTime, '05:30');
  assert.equal(s.widget.iftarTime, '17:30');
  assert.equal(s.widget.nextName, 'Dhuhr');
  assert.ok(s.widget.nextAt > s.widget.nextFrom);
  assert.equal(s.live.phase, 'fasting');
  assert.equal(s.live.name, 'Iftar');
  assert.equal(s.live.dayLabel, 'Jour 1 / 30');
  assert.equal(s.live.at, s.widget.at);
});

test('la veille du 8 février 2027 n’est pas encore Ramadan', () => {
  const s = RW.buildRamadanSurfaces(input(D(2027, 2, 7, 12, 0)));
  assert.equal(s.widget.active, false);
  assert.equal(s.widget.day, 0);
  assert.equal(s.widget.status, 'Hors Ramadan');
  assert.equal(s.widget.suhurTime, '—');
  assert.equal(s.widget.iftarTime, '—');
  assert.equal(s.live, null);
});

test('heures de jeûne : iftar ; nuit : fin du suhur, y compris après le Maghrib', () => {
  const day = D(2027, 2, 10, 12, 0);
  const fast = RW.buildRamadanSurfaces(input(day));
  assert.equal(fast.widget.day, 3);
  assert.equal(fast.widget.dayLabel, 'Jour 3 / 30');
  assert.equal(fast.widget.phase, 'fasting');
  assert.equal(fast.live.phase, 'fasting');
  assert.equal(fast.widget.milestoneTime, '17:30');
  const night = RW.buildRamadanSurfaces(input(D(2027, 2, 10, 3, 0)));
  assert.equal(night.widget.phase, 'night');
  assert.equal(night.widget.status, 'Nuit');
  assert.equal(night.live.name, 'Fin du suhur');
  assert.equal(night.live.time, '05:30');
  assert.equal(night.widget.day, 3);
  const after = RW.buildRamadanSurfaces(input(D(2027, 2, 10, 18, 0)));
  assert.equal(after.widget.phase, 'night');
  assert.equal(after.live.time, '05:30');
  assert.equal(new Date(after.live.at).getDate(), 11);
  assert.equal(after.widget.day, 3, 'le jour civil reste le 3 au soir');
  assert.equal(after.widget.suhurTime, '05:30');
  assert.equal(after.widget.iftarTime, '17:30');
});

test('marge d’imsak choisie : la fin du suhur recule, 0 reste le Fajr', () => {
  const withMargin = RW.buildRamadanSurfaces(input(D(2027, 2, 10, 4, 0), { prefs: { ...P0, imsakMin: 10 } }));
  assert.equal(withMargin.widget.phase, 'night');
  assert.equal(withMargin.live.time, '05:20');
  assert.equal(withMargin.live.name, 'Fin du suhur · 10 min');
  assert.equal(withMargin.widget.suhurTime, '05:20');
  const noMargin = RW.buildRamadanSurfaces(input(D(2027, 2, 10, 4, 0)));
  assert.equal(noMargin.live.time, '05:30');
  assert.equal(P0.imsakMin, 0);
  assert.deepEqual(P0.log, {});
});

test('décalage hégirien ±1 : le jour de Ramadan suit les Réglages', () => {
  const plus = RW.buildRamadanSurfaces(input(D(2027, 2, 7, 12, 0), { offset: 1 }));
  assert.equal(plus.widget.active, true);
  assert.equal(plus.widget.day, 1);
  assert.equal(plus.widget.dayLabel, 'Jour 1 / 30');
  const minusEve = RW.buildRamadanSurfaces(input(D(2027, 2, 8, 12, 0), { offset: -1 }));
  assert.equal(minusEve.widget.active, false);
  assert.equal(minusEve.live, null);
  const minus = RW.buildRamadanSurfaces(input(D(2027, 2, 9, 12, 0), { offset: -1 }));
  assert.equal(minus.widget.day, 1);
  assert.equal(minus.widget.year, 1448);
  assert.equal(minus.live.dayLabel, 'Jour 1 / 30');
});

test('hors Ramadan : repli calme, prochaine prière gardée, activité terminée', () => {
  const s = RW.buildRamadanSurfaces(input(D(2027, 6, 1, 11, 0)));
  assert.equal(s.widget.active, false);
  assert.equal(s.widget.phase, 'off');
  assert.equal(s.widget.status, 'Hors Ramadan');
  assert.equal(s.widget.dayLabel, '');
  assert.equal(s.widget.suhurTime, '—');
  assert.equal(s.widget.iftarTime, '—');
  assert.equal(s.widget.nextName, 'Dhuhr');
  assert.equal(s.widget.nextTime, '12:20');
  assert.equal(s.live, null);
  assert.equal(s.timeline.length, 1);
  assert.equal(s.widget.inline.includes('Hors Ramadan'), true);
});

test('dernier soir : plus de repère, l’activité se termine, le jour 30 reste affiché', () => {
  const s = RW.buildRamadanSurfaces(input(D(2027, 3, 9, 19, 30)));
  assert.equal(s.widget.active, true);
  assert.equal(s.widget.day, 30);
  assert.equal(s.widget.length, 30);
  assert.equal(s.live, null);
  assert.equal(s.widget.at, 0);
});

test('chronologie : au Maghrib le widget passe du jeûne à la nuit', () => {
  const s = RW.buildRamadanSurfaces(input(D(2027, 2, 10, 12, 0)));
  assert.equal(s.timeline[0].props.phase, 'fasting');
  assert.equal(s.timeline[0].date.getTime(), D(2027, 2, 10, 12, 0).getTime());
  assert.equal(s.timeline[1].props.phase, 'night');
  assert.ok(s.timeline[1].props.milestone.startsWith('Fin du suhur'));
  assert.equal(new Date(s.timeline[1].props.at).getDate(), 11);
});

test('interrupteur coupé, mode dispense, mode Ramadan off : pas d’activité', () => {
  assert.equal(RW.buildRamadanSurfaces(input(D(2027, 2, 10, 12, 0), { liveEnabled: false })).live, null);
  assert.equal(RW.buildRamadanSurfaces(input(D(2027, 2, 10, 12, 0), { liveEnabled: false })).widget.phase, 'fasting');
  assert.equal(RW.buildRamadanSurfaces(input(D(2027, 2, 10, 12, 0), { paused: true })).live, null);
  const off = RW.buildRamadanSurfaces(input(D(2027, 2, 10, 12, 0), { prefs: { ...P0, mode: 'off' } }));
  assert.equal(off.widget.active, false);
  assert.equal(off.live, null);
});

test('ActivityKit ou WidgetKit absent : rien à démarrer, rien à écrire', () => {
  const noKit = RW.buildRamadanSurfaces(input(D(2027, 2, 10, 12, 0), { activityKit: false }));
  assert.equal(noKit.live, null);
  assert.equal(noKit.widget.phase, 'fasting');
  const noWidget = RW.buildRamadanSurfaces(input(D(2027, 2, 10, 12, 0), { widgets: false }));
  assert.equal(noWidget.widget, null);
  assert.equal(noWidget.timeline.length, 0);
  assert.equal(noWidget.live.phase, 'fasting');
  const bare = RW.buildRamadanSurfaces(input(D(2027, 2, 10, 12, 0), { today: [], tomorrow: [] }));
  assert.equal(bare.widget.suhurTime, '—');
  assert.equal(bare.live, null);
});

test('iOS seulement : Android, web, tv, Mac, montre ne produisent rien', () => {
  const now = D(2027, 2, 10, 12, 0);
  for (const platform of ['android', 'web', 'macos', 'tvos', 'watchos', 'other']) {
    const s = RW.buildRamadanSurfaces(input(now, { platform, activityKit: true, widgets: true, liveEnabled: true }));
    assert.equal(s.widget, null, platform);
    assert.equal(s.live, null, platform);
    assert.equal(s.timeline.length, 0, platform);
    assert.deepEqual(RW.ramadanSurfacesEnabled(platform), { widget: false, liveActivity: false });
  }
  assert.deepEqual(RW.ramadanSurfacesEnabled('ios'), { widget: true, liveActivity: true });
  assert.equal(RW.ramadanRuntimePlatform('ios', {}), 'ios');
  assert.equal(RW.ramadanRuntimePlatform('ios', { tv: true }), 'other');
  assert.equal(RW.ramadanRuntimePlatform('ios', { mac: true }), 'other');
  assert.equal(RW.ramadanRuntimePlatform('android', {}), 'android');
  assert.equal(RW.ramadanRuntimePlatform('web', {}), 'web');
});

test('libellés FR, EN, AR, DE, IT', () => {
  const now = D(2027, 2, 10, 12, 0);
  assert.equal(RW.buildRamadanSurfaces(input(now, { lang: 'en' })).widget.dayLabel, 'Day 3 / 30');
  assert.equal(RW.buildRamadanSurfaces(input(now, { lang: 'en' })).widget.status, 'Fasting');
  assert.equal(RW.buildRamadanSurfaces(input(now, { lang: 'ar' })).widget.dayLabel, 'اليوم 3 / 30');
  assert.equal(RW.buildRamadanSurfaces(input(now, { lang: 'ar' })).widget.status, 'صيام');
  assert.equal(RW.buildRamadanSurfaces(input(now, { lang: 'de' })).widget.dayLabel, 'Tag 3 / 30');
  assert.equal(RW.buildRamadanSurfaces(input(now, { lang: 'de-CH' })).widget.status, 'Fasten');
  assert.equal(RW.buildRamadanSurfaces(input(now, { lang: 'it' })).widget.dayLabel, 'Giorno 3 / 30');
  assert.equal(RW.buildRamadanSurfaces(input(now, { lang: 'it' })).live.status, 'Digiuno');
  assert.equal(RW.ramadanWidgetLang('wo'), 'fr');
  assert.equal(RW.COPY, undefined, 'le dictionnaire reste interne');
});

test('groupe d’apps et identifiants inchangés ; widget iOS seulement ; tv sans extension', () => {
  assert.equal(RW.RAMADAN_APP_GROUP, 'group.com.vibecode.zikru-76mpdv');
  const watch = readFileSync(new URL('../targets/watch/CounterModel.swift', import.meta.url), 'utf8');
  const complication = readFileSync(new URL('../targets/watch-widget/Complication.swift', import.meta.url), 'utf8');
  assert.match(watch, /group\.com\.vibecode\.zikru-76mpdv\.watch/);
  assert.match(complication, /group\.com\.vibecode\.zikru-76mpdv\.watch/);
  const require = createRequire(import.meta.url);
  const configure = require('../app.config.js');
  const app = require('../app.json').expo;
  const prevTv = process.env.EXPO_TV;
  const prevNo = process.env.ZIKRU_NO_WIDGETS;
  delete process.env.EXPO_TV;
  delete process.env.ZIKRU_NO_WIDGETS;
  try {
    const phone = configure({ config: structuredClone(app) });
    assert.equal(phone.ios.bundleIdentifier, 'com.vibecode.zikru-76mpdv');
    assert.equal(phone.ios.appleTeamId, 'Y9XF9RY2BU');
    const plugin = phone.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-widgets');
    assert.equal(plugin[1].groupIdentifier, 'group.com.vibecode.zikru-76mpdv');
    assert.equal(plugin[1].bundleIdentifier, 'com.vibecode.zikru-76mpdv.widgets');
    const ram = plugin[1].widgets.find((w) => w.name === 'Ramadan');
    assert.equal(ram.android, null);
    assert.deepEqual(ram.ios.supportedFamilies, ['systemSmall', 'systemMedium', 'accessoryCircular', 'accessoryRectangular', 'accessoryInline']);
    assert.equal(plugin[1].widgets.some((w) => w.name === 'RamadanActivity'), false);
    assert.equal(plugin[1].widgets.some((w) => w.name === 'NextPrayer'), true);
    process.env.EXPO_TV = '1';
    const tv = configure({ config: structuredClone(app) });
    assert.equal(tv.ios.bundleIdentifier, 'com.vibecode.zikru-76mpdv');
    assert.deepEqual(tv.ios.entitlements, {});
    assert.equal(tv.plugins.some((p) => (Array.isArray(p) ? p[0] : p) === 'expo-widgets'), false);
  } finally {
    if (prevTv === undefined) delete process.env.EXPO_TV;
    else process.env.EXPO_TV = prevTv;
    if (prevNo === undefined) delete process.env.ZIKRU_NO_WIDGETS;
    else process.env.ZIKRU_NO_WIDGETS = prevNo;
  }
});

console.log(`\n${ok} tests widget Ramadan OK`);
