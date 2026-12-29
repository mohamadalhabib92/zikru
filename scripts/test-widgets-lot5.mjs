// Widgets : une action, accessibilité, hors ligne, groupe d’apps inchangé, pas de nouvel entitlement.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLib } from './load-lib.mjs';

const { 'widget-data': W } = await loadLib(['widget-data', 'content'], 'widgets5');
const read = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

const names = { title: 'Prochaine prière', place: 'Lausanne', rtl: true, names: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }, namesAr: { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' } };
const day = (h) => [{ key: 'fajr', time: new Date(2026, 5, 1, 4, 0) }, { key: 'dhuhr', time: new Date(2026, 5, 1, h, 0) }, { key: 'asr', time: new Date(2026, 5, 1, 17, 0) }, { key: 'maghrib', time: new Date(2026, 5, 1, 21, 0) }, { key: 'isha', time: new Date(2026, 5, 1, 22, 30) }];
const tl = W.prayerTimeline(day(13), day(13), new Date(2026, 5, 1, 10, 0), names, 2);
assert.equal(tl[0].props.url, 'zikru:///prayers');
assert.equal(tl[0].props.rtl, true);
assert.match(tl[0].props.a11y, /Dhuhr/);
assert.equal(tl[0].props.nameAr, 'الظهر');

const tasbih = W.tasbihProps({ count: 12, target: 33, dhikrId: 'x' }, 'SubhanAllah', 'Tasbih', true);
assert.equal(tasbih.url, 'zikru:///tasbih');
assert.equal(tasbih.rtl, true);
assert.match(tasbih.a11y, /12/);

for (const f of ['widgets/ios/NextPrayer.tsx', 'widgets/ios/Tasbih.tsx', 'widgets/ios/DailyDhikr.tsx']) {
  assert.match(read(f), /widgetURL/);
  assert.match(read(f), /accessibilityLabel/);
}
for (const f of ['widgets/android/NextPrayer.tsx', 'widgets/android/Tasbih.tsx', 'widgets/android/DailyDhikr.tsx']) {
  assert.match(read(f), /semantics/);
  assert.match(read(f), /contentDescription/);
}
assert.match(read('src/lib/ramadan-widget.ts'), /group\.com\.vibecode\.zikru-76mpdv/);
assert.equal(read('app.json').includes('associatedDomains'), false);
assert.match(read('app.config.js'), /group\.\$\{bundle\}/);
assert.equal(/fetch\(|https?:\/\//.test(read('src/lib/widget-sync.ts')), false);
assert.equal(/bague/.test(read('src/components/WidgetSettings.tsx')), false);

console.log('widgets lot 5 ok');
