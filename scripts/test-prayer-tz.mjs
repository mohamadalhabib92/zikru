// Horaires : fuseau de la ville, DST, haute latitude, 10 villes × 4 saisons × 3 méthodes.
// Les valeurs de référence viennent de la bibliothèque adhan déjà utilisée, pas d’un calcul inventé.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { loadLib } from './load-lib.mjs';

const require = createRequire(import.meta.url);
const adhan = require('adhan');
const { prayer: P } = await loadLib(['prayer'], 'prayer-tz');

const lausanne = { label: 'Lausanne', lat: 46.5197, lng: 6.6323, source: 'manual', tz: 'Europe/Zurich' };
const fajr = P.computeDay(new Date('2026-06-15T12:00:00Z'), lausanne, 'MuslimWorldLeague', 'shafi').find((r) => r.key === 'fajr').time;
const zurich = P.hhmm(fajr, 'Europe/Zurich');
const newYork = P.hhmm(fajr, 'America/New_York');
assert.notEqual(zurich, newYork, 'Lausanne consultée depuis un autre fuseau ne doit pas reprendre l’heure de New York');
assert.equal(zurich, P.hhmm(fajr, lausanne.tz));

function offsetHours(tz, iso) {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, timeZoneName: 'shortOffset', hour: '2-digit' }).formatToParts(d);
  return parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
}
assert.notEqual(offsetHours('Europe/Zurich', '2026-01-15T12:00:00Z'), offsetHours('Europe/Zurich', '2026-07-15T12:00:00Z'), 'DST Europe');
assert.notEqual(offsetHours('America/New_York', '2026-01-15T12:00:00Z'), offsetHours('America/New_York', '2026-07-15T12:00:00Z'), 'DST US');

const oslo = { label: 'Oslo', lat: 59.913, lng: 10.752, source: 'manual', tz: 'Europe/Oslo' };
const summer = new Date('2026-06-21T12:00:00Z');
const rows = P.computeDay(summer, oslo, 'MuslimWorldLeague', 'shafi');
const coords = new adhan.Coordinates(oslo.lat, oslo.lng);
const params = adhan.CalculationMethod.MuslimWorldLeague();
params.madhab = adhan.Madhab.Shafi;
params.highLatitudeRule = adhan.HighLatitudeRule.recommended(coords);
const ref = new adhan.PrayerTimes(coords, P.cityCalendarDate(summer, oslo.tz), params);
assert.equal(rows.find((r) => r.key === 'fajr').time.getTime(), ref.fajr.getTime(), 'Oslo été : Fajr = adhan');
assert.equal(rows.find((r) => r.key === 'isha').time.getTime(), ref.isha.getTime(), 'Oslo été : Isha = adhan');
assert.ok(Number.isFinite(ref.fajr.getTime()) && Number.isFinite(ref.isha.getTime()), 'haute latitude : heures finies');

const cities = [
  ['Lausanne', 46.5197, 6.6323, 'Europe/Zurich'],
  ['Paris', 48.8566, 2.3522, 'Europe/Paris'],
  ['Dakar', 14.7167, -17.4677, 'Africa/Dakar'],
  ['New York', 40.7128, -74.006, 'America/New_York'],
  ['Oslo', 59.913, 10.752, 'Europe/Oslo'],
  ['Le Caire', 30.0444, 31.2357, 'Africa/Cairo'],
  ['Jakarta', -6.2088, 106.8456, 'Asia/Jakarta'],
  ['Sydney', -33.8688, 151.2093, 'Australia/Sydney'],
  ['São Paulo', -23.5505, -46.6333, 'America/Sao_Paulo'],
  ['Tokyo', 35.6762, 139.6503, 'Asia/Tokyo'],
];
const seasons = ['2026-03-21T12:00:00Z', '2026-06-21T12:00:00Z', '2026-09-21T12:00:00Z', '2026-12-21T12:00:00Z'];
const methods = ['MuslimWorldLeague', 'Egyptian', 'NorthAmerica'];
let n = 0;
for (const [label, lat, lng, tz] of cities) {
  for (const iso of seasons) {
    for (const method of methods) {
      const place = { label, lat, lng, source: 'manual', tz };
      const got = P.computeDay(new Date(iso), place, method, 'shafi');
      const c = new adhan.Coordinates(lat, lng);
      const p = adhan.CalculationMethod[method]();
      p.madhab = adhan.Madhab.Shafi;
      p.highLatitudeRule = adhan.HighLatitudeRule.recommended(c);
      const want = new adhan.PrayerTimes(c, P.cityCalendarDate(new Date(iso), tz), p);
      for (const key of P.PRAYER_KEYS) {
        assert.equal(got.find((r) => r.key === key).time.getTime(), want[key].getTime(), `${label} ${iso} ${method} ${key}`);
      }
      n++;
    }
  }
}
assert.equal(n, 10 * 4 * 3);

const saved = { label: 'Lausanne', lat: 46.5197, lng: 6.6323, source: 'manual' };
const migrated = P.migratePlaceTz(saved);
assert.equal(migrated.label, 'Lausanne');
assert.equal(migrated.lat, saved.lat);
assert.equal(migrated.lng, saved.lng);
assert.equal(migrated.tz, 'Europe/Zurich');
assert.equal(saved.tz, undefined, 'la migration ne réécrit pas l’objet d’origine');

const { 'cities-catalog': C } = await loadLib(['cities-catalog'], 'cities');
assert.ok(C.searchCities('oslo').some((c) => c.label === 'Oslo' && c.tz === 'Europe/Oslo'));
assert.ok(C.CITY_CATALOG.length >= 40);

console.log('prayer tz OK', n, 'calculs');
