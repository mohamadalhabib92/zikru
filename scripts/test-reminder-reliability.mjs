// Lot 2 : priorité des 5 prières, plafond 64, créneau de renouvellement,
// repli alarme exacte Android, déclencheurs de reprogrammation.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'rel-'));
const load = (name) => {
  const src = readFileSync(new URL(`../src/lib/${name}.ts`, import.meta.url), 'utf8');
  const out = join(dir, `${name}.mjs`);
  writeFileSync(out, ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
  return out;
};
const R = await import(load('reminder-reliability'));
const P = await import(load('notify-plan'));

let ok = 0;
const t = (name, fn) => { fn(); ok++; console.log('✓', name); };

const H = { fajr: [5, 30], sunrise: [7, 5], dhuhr: [12, 20], asr: [15, 0], maghrib: [17, 30], isha: [19, 0] };
const compute = (d) => Object.entries(H).map(([key, [h, m]]) => ({ key, time: new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m) }));
const L = {
  prayer: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' },
  place: 'Martigny', atTime: 'Heure', inMin: (n) => `dans ${n} min`,
  kahfTitle: 'Kahf', kahfBody: '', jumuaTitle: 'Jumua', jumuaBody: '',
  morningTitle: 'AM', eveningTitle: 'PM', adhkarBody: '', wirdMorning: 'WA', wirdEvening: 'WP',
  wazifa: 'Waz', hailala: 'Hail', wirdBody: '', quranTitle: 'Coran', quranBody: '',
  pausedTitle: R.RENEWAL_FR, pausedBody: R.RENEWAL_FR,
};
const now = new Date(2026, 9, 28, 10, 0);
const all = { ...P.DEFAULT_NOTIF, before: 10, adhkar: true, wird: true, friday: true, quran: 'isha' };

t('plafond 64 : le dernier créneau est le renouvellement, après toutes les autres', () => {
  const p = P.buildPlan(now, compute, all, L);
  assert.ok(p.length <= 64 && p.length > 40, String(p.length));
  assert.equal(p[p.length - 1].kind, 'paused');
  assert.equal(p[p.length - 1].body, R.RENEWAL_FR);
  const rest = p.filter((e) => e.kind !== 'paused');
  assert.ok(rest.every((e) => e.date < p[p.length - 1].date));
  assert.equal(p.filter((e) => e.kind === 'paused').length, 1);
});

t('budget serré : les 5 prières passent avant tout rappel secondaire', () => {
  const p = P.buildPlan(now, compute, all, L, 8);
  const body = p.filter((e) => e.kind !== 'paused');
  assert.ok(body.length > 0 && body.length <= 8);
  assert.ok(body.every((e) => e.kind === 'prayer'), body.map((e) => e.kind).join(','));
  assert.equal(p[p.length - 1].kind, 'paused');
  assert.ok(p.length <= 64);
});

t('alarme exacte : Android sans permission → inexact et avertissement ; accordée → exact', () => {
  assert.deepEqual(R.schedulePrecision({ platform: 'android', canScheduleExactAlarms: false }), { precision: 'inexact', warnInexact: true });
  assert.deepEqual(R.schedulePrecision({ platform: 'android', canScheduleExactAlarms: null }), { precision: 'inexact', warnInexact: true });
  assert.deepEqual(R.schedulePrecision({ platform: 'android', canScheduleExactAlarms: true }), { precision: 'exact', warnInexact: false });
  assert.deepEqual(R.schedulePrecision({ platform: 'ios', canScheduleExactAlarms: false }), { precision: 'exact', warnInexact: false });
  assert.equal(R.androidDelivery('exact', 'priority'), 'alarmClock');
  assert.equal(R.androidDelivery('exact', 'other'), 'bestEffort');
  assert.equal(R.androidDelivery('inexact', 'priority'), 'bestEffort');
});

t('déclencheurs : redémarrage, mise à jour, heure, fuseau, ville, méthode', () => {
  for (const name of ['launch', 'foreground', 'midnight', 'background', 'reboot', 'package_replaced', 'time_changed', 'timezone_changed', 'city', 'method']) {
    assert.equal(R.shouldReschedule(name), true, name);
  }
  assert.equal(R.shouldReschedule('noop'), false);
  assert.equal(R.triggerForAndroidAction('android.intent.action.BOOT_COMPLETED'), 'reboot');
  assert.equal(R.triggerForAndroidAction('android.intent.action.MY_PACKAGE_REPLACED'), 'package_replaced');
  assert.equal(R.triggerForAndroidAction('android.intent.action.TIME_SET'), 'time_changed');
  assert.equal(R.triggerForAndroidAction('android.intent.action.TIMEZONE_CHANGED'), 'timezone_changed');
  assert.equal(R.triggerForAndroidAction('android.intent.action.BOOT_COMPLETED'.replace('BOOT_COMPLETED', 'MEDIA_MOUNTED')), null);
  assert.deepEqual(R.settingsRescheduleTriggers({ city: 'A', method: 'mwl' }, { city: 'B', method: 'mwl' }), ['city']);
  assert.deepEqual(R.settingsRescheduleTriggers({ city: 'A', method: 'mwl' }, { city: 'A', method: 'isna' }), ['method']);
  assert.deepEqual(R.settingsRescheduleTriggers({ city: 'A', method: 'mwl' }, { city: 'A', method: 'mwl' }), []);
});

t('empreinte : la précision et la version forcent une reprogrammation', () => {
  const base = R.scheduleStamp('plan', { precision: 'exact', version: '1.0.30:86' });
  assert.notEqual(base, R.scheduleStamp('plan', { precision: 'inexact', version: '1.0.30:86' }));
  assert.notEqual(base, R.scheduleStamp('plan', { precision: 'exact', version: '1.0.31:87' }));
  assert.equal(base, R.scheduleStamp('plan', { precision: 'exact', version: '1.0.30:86' }));
});

t('texte de renouvellement : français exact, sinon catalogue, sinon dictionnaire', () => {
  assert.equal(R.renewalMessage({ lang: 'fr', catalog: null, dictBody: 'autre' }), R.RENEWAL_FR);
  assert.equal(R.RENEWAL_FR, 'Ouvrez Zikru pour continuer à recevoir l’adhan');
  assert.equal(R.renewalMessage({ lang: 'en', catalog: 'Open Zikru to keep receiving the adhan', dictBody: 'dict' }), 'Open Zikru to keep receiving the adhan');
  assert.equal(R.renewalMessage({ lang: 'tr', catalog: null, dictBody: 'Ezan için Zikru’yu açın.' }), 'Ezan için Zikru’yu açın.');
});

t('configuration : SCHEDULE_EXACT_ALARM seulement, pas USE_EXACT_ALARM', () => {
  const app = readFileSync(new URL('../app.json', import.meta.url), 'utf8');
  assert.match(app, /android\.permission\.SCHEDULE_EXACT_ALARM/);
  assert.match(app, /android\.permission\.RECEIVE_BOOT_COMPLETED/);
  assert.doesNotMatch(app, /android\.permission\.USE_EXACT_ALARM/);
  const plugin = readFileSync(new URL('../plugins/with-reminder-receivers.js', import.meta.url), 'utf8');
  for (const action of R.ANDROID_RESCHEDULE_ACTIONS) assert.ok(plugin.includes(action), action);
  assert.doesNotMatch(plugin, /android\.permission\.USE_EXACT_ALARM/);
});

t('son de notification : wav PCM embarqué, 30 secondes au plus', () => {
  const b = readFileSync(new URL('../assets/audio/adhan_cue.wav', import.meta.url));
  assert.equal(b.toString('ascii', 0, 4), 'RIFF');
  let o = 12;
  let channels = 0, rate = 0, bits = 0, data = 0;
  while (o + 8 <= b.length) {
    const id = b.toString('ascii', o, o + 4);
    const size = b.readUInt32LE(o + 4);
    if (id === 'fmt ') {
      channels = b.readUInt16LE(o + 10);
      rate = b.readUInt32LE(o + 12);
      bits = b.readUInt16LE(o + 22);
    } else if (id === 'data') {
      data = size;
      break;
    }
    o += 8 + size + (size % 2);
  }
  const seconds = data / (rate * channels * (bits / 8));
  assert.equal(channels, 1);
  assert.equal(bits, 16);
  assert.ok(seconds > 1 && seconds <= 30, String(seconds));
  assert.ok(readFileSync(new URL('../assets/audio/adhan-makkah.mp3', import.meta.url)).length > 100000);
  assert.ok(readFileSync(new URL('../assets/audio/adhan-konya.mp3', import.meta.url)).length > 100000);
});

console.log(`Fiabilité des rappels : ${ok} tests passent.`);
