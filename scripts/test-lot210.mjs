// Lot 2.10 : montre (paliers, prochaine prière, complication) et fin de l’activité en direct.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLib } from './load-lib.mjs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const { 'watch-sync': W, 'widget-data': D } = await loadLib(['watch-sync', 'widget-data', 'prayer'], 'lot210');

assert.deepEqual([...W.WATCH_HAPTIC_MARKS], [33, 66, 99, 100]);
assert.equal(W.hapticFor(32, 33, 99, 99), 'round');
assert.equal(W.hapticFor(65, 66, 100, 100), 'round');
assert.equal(W.hapticFor(98, 99, 99, 99), 'goal');
assert.equal(W.hapticFor(99, 100, 100, 100), 'goal');

const prayers = [
  { name: 'Asr', time: '15:40', at: 1000 },
  { name: 'Maghrib', time: '18:04', at: 2000 },
];
assert.equal(W.nextWatchPrayer(prayers, 999)?.name, 'Asr');
assert.equal(W.nextWatchPrayer(prayers, 1000)?.name, 'Maghrib');
assert.equal(W.nextWatchPrayer(prayers, 2000), null);
assert.equal(W.nextWatchPrayer([], 0), null);

const day = (h, m) => new Date(2026, 11, 31, h, m, 0, 0);
const rows = (base) => [
  { key: 'fajr', time: new Date(base.getFullYear(), base.getMonth(), base.getDate(), 6, 10) },
  { key: 'dhuhr', time: new Date(base.getFullYear(), base.getMonth(), base.getDate(), 12, 30) },
  { key: 'asr', time: new Date(base.getFullYear(), base.getMonth(), base.getDate(), 15, 10) },
  { key: 'maghrib', time: new Date(base.getFullYear(), base.getMonth(), base.getDate(), 17, 5) },
  { key: 'isha', time: new Date(base.getFullYear(), base.getMonth(), base.getDate(), 18, 30) },
];
const names = {
  title: 'Prochaine prière',
  place: 'Lausanne',
  names: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' },
  namesAr: { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' },
  suhur: 'Suhur',
  iftar: 'Iftar',
};
const before = D.liveActivityFor(rows(day(16, 0)), rows(day(16, 0)), day(16, 0), names, { on: false, hijriMonth: 1 });
assert.equal(before?.name, 'Maghrib');
const after = D.liveActivityFor(rows(day(17, 5)), rows(new Date(2027, 0, 1)), day(17, 5), names, { on: false, hijriMonth: 1 });
assert.equal(after?.name, 'Isha');
const late = D.liveActivityFor(rows(day(18, 30)), rows(new Date(2027, 0, 1, 6, 10)), day(18, 30), names, { on: false, hijriMonth: 1 });
assert.equal(late, null);

const bridge = read('src/lib/widget-bridge.ios.ts');
assert.equal(bridge.includes('p.at + 10 * 60000'), false);
assert.equal(bridge.includes('p.at + 60 * 1000'), false);
assert.match(bridge, /Date\.now\(\) >= p\.at/);
assert.match(bridge, /const stale = new Date\(p\.at\)/);

const sync = read('src/lib/widget-sync.ts');
assert.match(sync, /endTimer/);
assert.match(sync, /syncLiveActivity\(live\)/);

const settings = read('src/components/WidgetSettings.tsx');
assert.match(settings, /Elle démarre quand vous ouvrez l’app/);
assert.match(settings, /Elle se termine à l’heure de la prière/);
assert.match(settings, /liveActivityAvailable/);

const watch = read('targets/watch/CounterModel.swift') + read('targets/watch/CounterView.swift');
const complication = read('targets/watch-widget/Complication.swift');
assert.match(watch, /nextPrayer/);
assert.match(watch, /33, 66, 99, 100/);
assert.match(watch, /digitalCrownRotation/);
assert.match(complication, /nextPrayer/);
assert.match(complication, /group\.com\.vibecode\.zikru-76mpdv\.watch/);
assert.equal(read('targets/watch/expo-target.config.js').includes('group.${config.ios.bundleIdentifier}.watch'), true);
assert.equal(read('app.json').includes('A8Y38MDSJZ'), false);

console.log('test-lot210 OK');
