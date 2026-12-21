// Localisateur de mosquées : requête Overpass, parse/dédoublonnage OSM, Haversine, URLs d’itinéraire.
import assert from 'node:assert/strict';
import { loadLib } from './load-lib.mjs';

const { mosques: M } = await loadLib(['mosques'], 'mosques');

const q = M.buildOverpassQuery(46.5197, 6.6323, 5000);
assert.match(q, /\[out:json\]\[timeout:20\]/);
assert.match(q, /node\["amenity"="place_of_worship"\]\["religion"="muslim"\]\(around:5000,46\.52,6\.632\)/);
assert.match(q, /way\["amenity"="place_of_worship"\]\["religion"="muslim"\]/);
assert.match(q, /relation\["amenity"="place_of_worship"\]\["religion"="muslim"\]/);
assert.match(q, /out center tags;/);
assert.equal(M.roundCoord(46.5197), 46.52);
assert.equal(M.buildOverpassQuery(46.5197, 6.6323, 5000).includes('46.5197'), false);

const lausanne = { lat: 46.5197, lng: 6.6323 };
const geneve = { lat: 46.2044, lng: 6.1432 };
assert.equal(M.haversineM(lausanne.lat, lausanne.lng, lausanne.lat, lausanne.lng), 0);
const lg = M.haversineM(lausanne.lat, lausanne.lng, geneve.lat, geneve.lng);
assert.ok(lg > 50_000 && lg < 53_000, `Lausanne–Genève ${lg}`);
assert.equal(M.formatDistanceM(240), '240 m');
assert.equal(M.formatDistanceM(1500), '1.5 km');
assert.equal(M.formatDistanceM(12400), '12 km');

const elements = [
  { type: 'node', id: 1, lat: 46.521, lon: 6.633, tags: { amenity: 'place_of_worship', religion: 'muslim', name: 'Mosquée A', 'name:en': 'Mosque A', 'addr:street': 'Rue du Midi', 'addr:city': 'Lausanne' } },
  { type: 'way', id: 2, center: { lat: 46.52105, lon: 6.63302 }, tags: { amenity: 'place_of_worship', religion: 'muslim', name: 'Mosquée A', 'addr:housenumber': '4', 'addr:street': 'Rue du Midi', 'addr:city': 'Lausanne' } },
  { type: 'relation', id: 3, center: { lat: 46.53, lon: 6.64 }, tags: { amenity: 'place_of_worship', religion: 'muslim', 'name:ar': 'مسجد النور' } },
  { type: 'node', id: 4, lat: 46.54, lon: 6.65, tags: { amenity: 'place_of_worship', religion: 'christian', name: 'Église' } },
  { type: 'node', id: 5, tags: { amenity: 'place_of_worship', religion: 'muslim', name: 'Sans point' } },
  { type: 'node', id: 1, lat: 46.521, lon: 6.633, tags: { amenity: 'place_of_worship', religion: 'muslim', name: 'Doublon id' } },
  { type: 'node', id: 6, lat: 46.51, lon: 6.62, tags: { amenity: 'place_of_worship', religion: 'muslim' } },
];

const parsedFr = M.parseOsmMosques(elements, lausanne, 'fr', 'Mosquée');
assert.equal(parsedFr.length, 3, 'église, sans point et doublon d’id écartés ; nœud+chemin fusionnés');
assert.equal(parsedFr[0].name, 'Mosquée A');
assert.ok(parsedFr[0].address?.includes('Rue du Midi'));
assert.ok(parsedFr[0].distanceM < parsedFr[1].distanceM);
assert.equal(parsedFr[1].name, 'مسجد النور');
assert.equal(parsedFr[2].name, 'Mosquée');
const parsedEn = M.parseOsmMosques(elements, lausanne, 'en', 'Mosque');
assert.equal(parsedEn[0].name, 'Mosque A');
const parsedAr = M.parseOsmMosques(
  [{ type: 'node', id: 9, lat: 46.52, lon: 6.63, tags: { name: 'Mosquée B', 'name:ar': 'مسجد ب' } }],
  lausanne,
  'ar',
  'مسجد',
);
assert.equal(parsedAr[0].name, 'مسجد ب');

const sorted = M.sortMosquesByDistance([
  { id: 'b', distanceM: 900, name: 'B' },
  { id: 'a', distanceM: 100, name: 'A' },
]);
assert.deepEqual(
  sorted.map((x) => x.id),
  ['a', 'b'],
);

assert.equal(M.directionsPlatform('ios'), 'ios');
assert.equal(M.directionsPlatform('ios', true), 'macos');
assert.equal(M.directionsPlatform('android'), 'android');
assert.equal(M.directionsPlatform('web'), 'web');
assert.match(M.directionsUrl(46.52, 6.632, 'Mosquée A', 'ios'), /^https:\/\/maps\.apple\.com\/\?daddr=46\.52,6\.632&q=Mosqu%C3%A9e%20A&dirflg=d$/);
assert.match(M.directionsUrl(46.52, 6.632, 'Mosquée A', 'macos'), /maps\.apple\.com/);
assert.match(M.directionsUrl(46.52, 6.632, 'Mosquée A', 'android'), /^geo:46\.52,6\.632\?q=46\.52,6\.632\(Mosqu%C3%A9e%20A\)$/);
assert.match(M.directionsUrl(46.52, 6.632, 'Mosquée A', 'web'), /^https:\/\/www\.openstreetmap\.org\/directions\?to=46\.52%2C6\.632/);

const calls = [];
const fetchFail = async (url) => {
  calls.push(url);
  throw new Error('network failed');
};
const fail = await M.fetchNearbyMosques({
  lat: 46.52,
  lng: 6.632,
  radiusM: 5000,
  lang: 'fr',
  fallbackName: 'Mosquée',
  fetchFn: fetchFail,
  endpoints: ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'],
  timeoutMs: 50,
});
assert.equal(fail.ok, false);
assert.equal(fail.cached, null);
assert.equal(calls.length, 2, 'repli miroir');

let n = 0;
const fetchOk = async (url, init) => {
  n++;
  if (n === 1) return { ok: false, status: 504, json: async () => ({}) };
  assert.match(String(init.body), /place_of_worship/);
  return {
    ok: true,
    status: 200,
    json: async () => ({
      elements: [{ type: 'node', id: 11, lat: 46.521, lon: 6.633, tags: { amenity: 'place_of_worship', religion: 'muslim', name: 'Test' } }],
    }),
  };
};
const ok = await M.fetchNearbyMosques({
  lat: 46.52,
  lng: 6.632,
  radiusM: 5000,
  lang: 'fr',
  fallbackName: 'Mosquée',
  fetchFn: fetchOk,
  endpoints: ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'],
});
assert.equal(ok.ok, true);
assert.equal(ok.mosques.length, 1);
assert.equal(ok.source, 'network');

const cached = await M.fetchNearbyMosques({
  lat: 46.52,
  lng: 6.632,
  radiusM: 5000,
  lang: 'fr',
  fallbackName: 'Mosquée',
  cache: { at: Date.now(), lat: 46.52, lng: 6.632, radiusM: 5000, mosques: ok.mosques },
  fetchFn: async () => {
    throw new Error('should not fetch');
  },
});
assert.equal(cached.ok, true);
assert.equal(cached.source, 'cache');

const stale = await M.fetchNearbyMosques({
  lat: 46.52,
  lng: 6.632,
  radiusM: 5000,
  lang: 'fr',
  fallbackName: 'Mosquée',
  cache: { at: Date.now() - M.MOSQUE_CACHE_TTL_MS - 10, lat: 46.52, lng: 6.632, radiusM: 5000, mosques: ok.mosques },
  fetchFn: fetchFail,
  endpoints: ['https://overpass-api.de/api/interpreter'],
});
assert.equal(stale.ok, true);
assert.equal(stale.stale, true);
assert.equal(stale.mosques[0].name, 'Test');

console.log('✓ localisateur de mosquées');
