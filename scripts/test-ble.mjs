// Tests du compteur Bluetooth (logique pure) : transpile src/lib/ble/core.ts et src/lib/tasbih-core.ts puis teste avec node:assert.
import ts from 'typescript';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'ble-'));
async function load(rel, name) {
  const src = readFileSync(new URL(rel, import.meta.url), 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  const f = join(dir, name);
  writeFileSync(f, js);
  return import(f);
}
const c = await load('../src/lib/ble/core.ts', 'core.mjs');
const msgs = await load('../src/lib/ble/messages.ts', 'messages.mjs');
const phase = await load('../src/lib/ble/phase.ts', 'phase.mjs');
const tc = await load('../src/lib/tasbih-core.ts', 'tasbih-core.mjs');

let fail = 0;
const test = (name, fn) => {
  try {
    fn();
    console.log('✓', name);
  } catch (e) {
    fail++;
    console.log('✗', name, '\n ', e.message);
  }
};
const B = (...a) => new Uint8Array(a);
const A = (s) => new Uint8Array([...s].map((x) => x.charCodeAt(0)));

test('normUuid / shortUuid', () => {
  assert.equal(c.normUuid('AE30'), '0000ae30-0000-1000-8000-00805f9b34fb');
  assert.equal(c.normUuid(0x180f), '0000180f-0000-1000-8000-00805f9b34fb');
  assert.equal(c.shortUuid('0000ae02-0000-1000-8000-00805f9b34fb'), 'ae02');
  assert.equal(c.shortUuid(c.NUS_SERVICE), c.NUS_SERVICE);
  assert.ok(c.sameUuid('2A19', '00002a19-0000-1000-8000-00805F9B34FB'));
  assert.ok(c.isValidUuid('fff0') && !c.isValidUuid('xyz'));
});
test('base64 (valeurs ble-plx)', () => {
  assert.deepEqual([...c.b64ToBytes('qgMADA==')], [0xaa, 0x03, 0x00, 0x0c]);
  assert.deepEqual([...c.b64ToBytes('')], []);
  assert.equal(c.toHex(B(0xaa, 3, 0, 12)), 'aa 03 00 0c');
});
test('décodeur BSTWSH (AA 03 00 n)', () => {
  assert.deepEqual(c.parseBstwsh(B(0xaa, 0x03, 0x00, 0x2a)), { kind: 'absolute', value: 42 });
  assert.deepEqual(c.parseBstwsh(B(0xaa, 0x03, 0x01, 0x00)), { kind: 'absolute', value: 256 });
  assert.equal(c.parseBstwsh(B(0xaa, 0x05, 0x01)), null);
});
test('décodeur iQibla (ASCII « Q07,0012,… »)', () => {
  assert.deepEqual(c.parseIqibla(A('Q07,0012,59759507,0,0')), { kind: 'absolute', value: 12 });
  assert.equal(c.parseIqibla(A('hello')), null);
  assert.deepEqual(c.parseGeneric(B(1, 2)), { kind: 'pulse' });
});
test('détection de profil', () => {
  const chars = [{ service: c.normUuid('ae30'), uuid: c.normUuid('ae02'), notify: true, read: false }];
  assert.equal(c.detectProfile('BW-1234', []).id, 'bstwsh');
  assert.equal(c.detectProfile(null, chars).id, 'bstwsh');
  assert.equal(c.detectProfile('iQIBLA Zikr', []).id, 'iqibla');
  assert.equal(c.detectProfile('Inconnu', []).id, 'generic');
});
test('services demandés au navigateur (sans HID bloqué)', () => {
  const s = c.servicesToRequest(c.profileById('auto'), ['1812', 'abcd']);
  assert.ok(s.includes(c.normUuid('ae30')) && s.includes(c.NUS_SERVICE) && s.includes(c.STD.battery) && s.includes(c.normUuid('abcd')));
  assert.ok(!s.includes(c.STD.hid));
  assert.equal(new Set(s).size, s.length);
});
test('correspondance par défaut', () => {
  const bst = [
    { service: c.normUuid('ae30'), uuid: c.normUuid('ae02'), notify: true, read: false },
    { service: c.STD.battery, uuid: c.STD.batteryLevel, notify: true, read: true },
  ];
  assert.equal(c.defaultMapping(c.profileById('bstwsh'), bst).mode, 'absolute');
  const one = [{ service: c.normUuid('fff0'), uuid: c.normUuid('fff1'), notify: true, read: false }, bst[1]];
  assert.equal(c.defaultMapping(c.profileById('generic'), one).characteristic, c.normUuid('fff1'));
  const two = [...one, { service: c.normUuid('fff0'), uuid: c.normUuid('fff2'), notify: true, read: false }];
  assert.equal(c.defaultMapping(c.profileById('generic'), two), null);
});
test('ClickDecoder absolu : base, deltas, perte, remise à zéro', () => {
  const m = { service: 'x', characteristic: 'y', mode: 'absolute', byteIndex: -1 };
  const d = new c.ClickDecoder(m, c.parseBstwsh, 1000);
  const f = (n, now = 10_000) => d.feed(B(0xaa, 3, 0, n), now);
  assert.equal(d.feed(B(0xaa, 3, 0, 40), 1200), 0, 'valeur initiale = base');
  assert.equal(f(41), 1);
  assert.equal(f(41), 0, 'même total : pas un nouvel appui');
  assert.equal(f(44), 3, 'notifications perdues rattrapées');
  assert.equal(f(200), 156, 'écart entier, pas +1');
  assert.equal(f(0), 0, 'remise à zéro : en attente');
  assert.equal(f(1), 1, 'remise à zéro confirmée par la trame suivante : +1');
  assert.equal(f(0xff), 254, '1 → 255 : écart entier');
  assert.equal(d.feed(B(1, 2), 10_000), 0, 'trame non reconnue ignorée');
  const late = new c.ClickDecoder(m, c.parseBstwsh, 0);
  assert.equal(late.feed(B(0xaa, 3, 0, 7), 5000), 1, 'premier appui après la période de base');
});
test('valeur figée ou trame sans total : chaque notification est un appui, y compris en rafale', () => {
  const m = { service: 'x', characteristic: 'y', mode: 'absolute', byteIndex: -1 };
  const stuck = new c.ClickDecoder(m, c.parseBstwsh, 0);
  const fr = (n) => B(0xaa, 3, 0, n);
  assert.equal(stuck.feed(fr(1), 100), 0, 'lecture de connexion : référence, pas un appui');
  assert.equal(stuck.feed(fr(1), 400), 0, 'même total pendant la fenêtre de référence');
  const tap = c.BASELINE_GRACE_MS + 50;
  assert.equal(stuck.feed(fr(1), tap), 1, 'la valeur ne bouge jamais : l’appui compte');
  assert.equal(stuck.lastEvent, 'impulsion');
  assert.equal(stuck.feed(fr(1), tap + 80), 0, 'moins de 150 ms : même pression');
  assert.equal(stuck.lastEvent, 'doublon');
  assert.equal(stuck.feed(fr(1), tap + 2000), 0, 'paquet de suivi à ~2 s : pas un nouvel appui');
  assert.equal(stuck.lastEvent, 'parasite');
  assert.equal(stuck.feed(fr(1), tap + 9000), 1, 'après la récitation, l’appui suivant compte');
  let n = 0;
  const burst = tap + 9000;
  for (let i = 0; i < 20; i++) n += stuck.feed(fr(1), burst + (i + 1) * 200);
  assert.equal(n, 20, 'appuis espacés : +1 par notification, même octet');
  assert.equal(c.clickCursor('absolute', stuck.lastEvent, 'ring-1', stuck.lastValue), undefined, 'pas de curseur : il rejetterait l’appui');
  const at = burst + 20 * 200 + 1000;
  assert.equal(stuck.feed(fr(2), at), 1, 'le compteur se met à avancer : +1');
  assert.equal(stuck.feed(fr(2), at + 30), 0, 'répétition d’un vrai total : doublon');
  const blind = new c.ClickDecoder(m, c.parseIqibla, 0);
  assert.equal(blind.feed(B(1), 50), 1, 'profil absolu, trame sans total : un appui');
  assert.equal(blind.feed(B(1), 60), 0, '10 ms plus tard : même pression');
  assert.equal(blind.feed(B(1), 250), 1, 'après le filtre, un autre appui');
  assert.equal(blind.lastEvent, 'impulsion');
  assert.equal(c.clickCursor('absolute', 'impulsion', 'ring-1', 1), undefined);
  assert.deepEqual(c.clickCursor('absolute', null, 'ring-1', 12), { id: 'ring-1', value: 12 });
});
test('ClickDecoder octet compteur + débordement', () => {
  const d = new c.ClickDecoder({ service: 'x', characteristic: 'y', mode: 'absolute', byteIndex: 1 }, c.parseGeneric, 0);
  assert.equal(d.feed(B(9, 254), 10_000), 1);
  assert.equal(d.feed(B(9, 255), 10_000), 1);
  assert.equal(d.feed(B(9, 0), 10_000), 1, '255 → 0 = +1');
  assert.equal(d.feed(B(9, 2), 10_000), 2);
});
test('ClickDecoder impulsions (signature / 2 par appui)', () => {
  const sig = new c.ClickDecoder({ service: 'x', characteristic: 'y', mode: 'pulse', pressSignature: '01' }, c.parseGeneric, 0);
  assert.equal([B(1), B(0), B(1), B(0)].reduce((a, b) => a + sig.feed(b), 0), 2);
  const two = new c.ClickDecoder({ service: 'x', characteristic: 'y', mode: 'pulse', notifsPerClick: 2 }, c.parseGeneric, 0);
  assert.equal([B(5), B(6), B(7), B(8)].reduce((a, b) => a + two.feed(b), 0), 2);
});
const S = (ch, bytes) => ({ service: c.normUuid('fff0'), characteristic: c.normUuid(ch), bytes });
test('apprentissage : 1 signal par appui, bruit ignoré', () => {
  const samples = [];
  for (let i = 0; i < 5; i++) samples.push(S('fff1', B(0x55)));
  for (let i = 0; i < 2; i++) samples.push(S('fff4', B(i)));
  samples.push({ service: c.STD.battery, characteristic: c.STD.batteryLevel, bytes: B(80) });
  const r = c.analyzeLearn(samples, 5);
  assert.ok(r.ok);
  assert.equal(r.mapping.characteristic, c.normUuid('fff1'));
  assert.equal(r.mapping.mode, 'pulse');
});
test('apprentissage : octet compteur détecté', () => {
  const samples = [10, 11, 12, 13, 14].map((n) => S('fff1', B(0x10, n, 0x77)));
  const r = c.analyzeLearn(samples, 5);
  assert.ok(r.ok);
  assert.equal(r.mapping.mode, 'absolute');
  assert.deepEqual(r.mapping.field, { offset: 1, len: 1, endian: 'le' });
});
test('détection auto : entier 16 bits little-endian', () => {
  const f = c.detectCounterField([0x1fe, 0x1ff, 0x200].map((n) => B(0x55, n & 0xff, n >> 8, 0x00, 0x09)));
  assert.equal(f.len >= 2, true);
  assert.equal(f.endian, 'le');
  assert.equal(c.readField(B(0x55, 0x2c, 0x01, 0, 9), f), 300);
});
test('détection auto : entier 32 bits big-endian (octets de poids fort nuls)', () => {
  const f = c.detectCounterField([5, 6, 7].map((n) => B(0xaa, 0, 0, 0, n)));
  assert.deepEqual(f, { offset: 1, len: 4, endian: 'be' });
  assert.equal(c.readField(B(0xaa, 0, 1, 0, 0), f), 65536);
});
test('détection auto : nombre en ASCII (format iQibla Q07,0012,…)', () => {
  const f = c.detectCounterField(['Q07,0012,59759507,0,0', 'Q07,0013,59759507,0,0', 'Q07,0014,59759507,0,0'].map(A));
  assert.deepEqual(f, { ascii: 1 });
  assert.equal(c.readField(A('Q07,0120,1,0,0'), f), 120);
});
test('détection auto : 3 appuis suffisent (apprentissage court)', () => {
  const r = c.analyzeLearn([3, 4, 5].map((n) => S('fff1', B(0, 0, n))), 3);
  assert.ok(r.ok);
  assert.equal(r.mapping.mode, 'absolute');
});
test('synchronisation : seul le delta hors connexion est ajouté', () => {
  assert.equal(c.syncDelta(100, 130), 30);
  assert.equal(c.syncDelta(100, 100), 0);
  assert.equal(c.syncDelta(100, 7), 7); // remis à zéro puis 7 appuis
  const m = { service: 'x', characteristic: 'y', mode: 'absolute', field: { offset: 0, len: 2, endian: 'be' } };
  const d = new c.ClickDecoder(m, () => null, 0, 100);
  assert.equal(d.feed(B(0, 130), 10_000), 30);
  assert.equal(d.lastWasSync, true);
  assert.equal(d.feed(B(0, 130), 10_001), 0); // même valeur relue : pas de double comptage
  assert.equal(d.feed(B(0, 131), 10_002), 1);
  assert.equal(d.lastWasSync, false);
});
test('scan : compteurs probables reconnus par nom ou service', () => {
  assert.equal(c.likelyCounter('iQIBLA Zikr Ring').likely, true);
  assert.equal(c.likelyCounter('BW-1234').likely, true);
  assert.equal(c.likelyCounter('Smart Tasbih').likely, true);
  assert.equal(c.likelyCounter('JBL Flip 5').likely, false);
  assert.equal(c.likelyCounter(null, ['0000ae30-0000-1000-8000-00805f9b34fb']).likely, true);
});
test('apprentissage : appui + relâchement → signature', () => {
  const samples = [];
  for (let i = 0; i < 5; i++) samples.push(S('fff1', B(1)), S('fff1', B(0)));
  const r = c.analyzeLearn(samples, 5);
  assert.ok(r.ok);
  assert.equal(r.mapping.pressSignature, '01');
});
test('apprentissage : format connu (BSTWSH)', () => {
  const samples = [1, 2, 3, 4, 5].map((n) => ({ service: c.normUuid('ae30'), characteristic: c.normUuid('ae02'), bytes: B(0xaa, 3, 0, n) }));
  const r = c.analyzeLearn(samples, 5);
  assert.ok(r.ok && r.mapping.mode === 'absolute' && r.mapping.byteIndex === -1 && r.confidence === 'haute');
});
test('apprentissage : échecs explicites', () => {
  assert.equal(c.analyzeLearn([], 5).ok, false);
  assert.equal(c.analyzeLearn([S('fff1', B(1))], 5).ok, false);
  assert.equal(c.analyzeLearn([], 1).ok, false);
});
test('touches HID', () => {
  assert.equal(c.HID_ON_BY_DEFAULT, false, 'le clavier ne compte pas tout seul : Espace ne doit pas bloquer la page');
  const k = c.DEFAULT_HID_KEYS;
  assert.ok(c.isCounterKey({ key: 'Enter' }, k));
  assert.ok(c.isCounterKey({ key: 'AudioVolumeUp' }, k));
  assert.ok(!c.isCounterKey({ key: 'Enter', repeat: true }, k));
  assert.ok(!c.isCounterKey({ key: ' ', targetIsEditable: true }, k));
  assert.ok(!c.isCounterKey({ key: 'a' }, k));
  assert.ok(!c.isCounterKey({ key: 'Enter', ctrlKey: true }, k));
  assert.equal(c.keyLabel('AudioVolumeUp'), 'Volume +');
});
test('reconnexion : délais croissants puis abandon', () => {
  assert.equal(c.reconnectDelay(0), 1000);
  assert.ok(c.reconnectDelay(3) > c.reconnectDelay(2));
  assert.equal(c.reconnectDelay(99), null);
});
test('reconnexion automatique : délais plafonnés, jamais d’abandon', () => {
  assert.equal(c.keeperDelay(0), 2000);
  assert.ok(c.keeperDelay(2) > c.keeperDelay(1));
  assert.equal(c.keeperDelay(99), 60000);
  assert.equal(c.keeperDelay(1e6), 60000);
  assert.equal(c.keeperDelay(-1), 2000);
});
test('appareils mémorisés : correspondance id, nom, service', () => {
  const known = [
    { id: 'AA', name: 'BSTWSH-01', services: ['ae30'] },
    { id: 'BB', name: null, services: [c.normUuid('fff0'), c.normUuid('180f')] },
  ];
  assert.equal(c.matchKnown({ id: 'AA', name: null }, known).by, 'id');
  const byName = c.matchKnown({ id: 'ZZ', name: ' BSTWSH-01 ' }, known);
  assert.equal(byName.by, 'nom');
  assert.equal(byName.device.id, 'AA');
  const bySvc = c.matchKnown({ id: 'YY', name: null, services: ['0000fff0-0000-1000-8000-00805f9b34fb'] }, known);
  assert.equal(bySvc.by, 'service');
  assert.equal(bySvc.device.id, 'BB');
  // services génériques (batterie…) : aucune correspondance
  assert.equal(c.matchKnown({ id: 'XX', name: null, services: ['180f', '1800'] }, known), null);
  // nom différent : aucune correspondance, même service (seuls les appareils sans nom sont associés par service)
  assert.equal(c.matchKnown({ id: 'WW', name: 'Autre', services: ['ae30'] }, known), null);
});
// ------------------------------------------------------------------ P4 : fiabilité BLE
const ABS = { service: 'x', characteristic: 'y', mode: 'absolute', byteIndex: -1 };
const fr = (n) => B(0xaa, 3, n >> 8, n & 255);
test('P4 trame parasite (ex. 65535) : ignorée, la référence est conservée (plus de recomptage)', () => {
  const d = new c.ClickDecoder({ ...ABS, field: { offset: 2, len: 2, endian: 'be' } }, c.parseGeneric, 0);
  d.feed(fr(40), 10_000);
  assert.equal(d.feed(fr(41), 10_100), 1);
  assert.equal(d.feed(fr(65535), 10_200), 0, 'valeur aberrante : rien compté');
  assert.equal(d.hasPending, true);
  assert.equal(d.lastValue, 41, 'curseur durable inchangé');
  assert.equal(d.feed(fr(42), 10_300), 1, 'trame normale : +1 seulement (avant : recomptée comme remise à zéro)');
  assert.equal(d.lastEvent, 'parasite');
  assert.equal(d.hasPending, false);
  assert.equal(d.feed(fr(43), 10_400), 1);
});
test('P4 écart de total : ajouté en entier, y compris s’il dépasse 10', () => {
  const d = new c.ClickDecoder({ ...ABS, field: { offset: 2, len: 2, endian: 'be' } }, c.parseGeneric, 0);
  d.feed(fr(100), 0);
  assert.equal(d.feed(fr(250), 20_000), 150, '150 appuis manqués : le total entier');
  assert.equal(d.feed(fr(251), 20_500), 1);
  assert.equal(d.lastValue, 251);
  const e = new c.ClickDecoder({ ...ABS, field: { offset: 2, len: 2, endian: 'be' } }, c.parseGeneric, 0);
  e.feed(fr(10), 0);
  assert.equal(e.feed(fr(510), 1000), 500, '500 d’un coup : pas plafonné à +1');
  assert.equal(e.feed(fr(511), 1100), 1);
});
test('P4 sauts plausibles comptés tout de suite ; deux parasites de suite : aucun compte', () => {
  const d = new c.ClickDecoder({ ...ABS, field: { offset: 2, len: 2, endian: 'be' } }, c.parseGeneric, 0);
  d.feed(fr(5), 0);
  assert.equal(d.feed(fr(30), 5000), 25, '25 en 5 s : immédiat');
  assert.equal(d.feed(fr(9000), 5100), 0);
  assert.equal(d.feed(fr(3000), 5200), 0, 'autre parasite : remplace l’attente');
  assert.equal(d.feed(fr(31), 5300), 1, 'retour à la normale : +1');
  assert.ok(c.jumpAcceptable(10, 0) && c.jumpAcceptable(11, 0) && c.jumpAcceptable(150, 0) && !c.jumpAcceptable(c.ABSOLUTE_ACCEPT + 1, 0));
});
test('P4 débordement du champ toujours immédiat', () => {
  const d = new c.ClickDecoder({ service: 'x', characteristic: 'y', mode: 'absolute', byteIndex: 1 }, c.parseGeneric, 0);
  d.feed(B(0, 254), 10_000);
  assert.equal(d.feed(B(0, 1), 10_100), 3);
});
test('P4 impulsions : trames identiques comptées (bague delta), 20 appuis en 1 s', () => {
  const d = new c.ClickDecoder({ service: 'x', characteristic: 'y', mode: 'pulse' }, c.parseGeneric, 0);
  let n = 0;
  for (let i = 0; i < 20; i++) n += d.feed(B(1), 1000 + i * 200);
  assert.equal(n, 20, '20 trames identiques, espacées de plus de 150 ms');
  assert.equal(d.feed(B(1), 1000 + 19 * 200 + 80), 0, '80 ms après : doublon');
  assert.equal(d.feed(B(1), 1000 + 19 * 200 + 2000), 0, 'suivi à 2 s : pas un appui');
  assert.equal(d.feed(B(1), 1000 + 19 * 200 + 9000), 1);
  assert.equal(d.feedPacket(B(1, 1, 1), 20000), 3, 'trois octets identiques dans une notification');
});
test('P4 appairage par nom (H8) : jamais de connexion automatique sans identifiant', () => {
  const known = [{ id: 'AA', name: 'BW-Ring' }];
  const m = c.matchKnown({ id: 'ZZ', name: 'BW-Ring' }, known);
  assert.equal(m.by, 'nom');
  assert.equal(c.autoConnectAllowed(m), false, 'bague d’un tiers du même modèle : confirmation requise');
  assert.equal(c.autoConnectAllowed(c.matchKnown({ id: 'AA', name: 'x' }, known)), true);
  assert.equal(c.autoConnectAllowed(null), false);
  assert.equal(c.matchKnown({ id: 'ZZ', name: 'BW-Ring' }, known, ['ZZ']), null, 'refusé par l’utilisateur : plus proposé');
  assert.equal(c.matchKnown({ id: 'AA', name: 'BW-Ring' }, known, ['AA']).by, 'id', 'l’identifiant mémorisé reste prioritaire');
});
test('P4 reconnexion : plan économe (scan limité, cadence lente après 30 min, attente iOS)', () => {
  const p = (a, o) => c.keeperPlan(a, o);
  assert.deepEqual(p(0), { delay: 2000, scan: true, wait: false });
  assert.equal(p(1).scan, false);
  assert.equal(p(2).scan, true);
  const scans = Array.from({ length: 60 }, (_, a) => p(a).scan).filter(Boolean).length;
  assert.ok(scans <= 8, `scans radio sur 60 cycles : ${scans}`);
  assert.equal(p(10).delay, 60000);
  assert.equal(p(c.KEEPER_SLOW_AFTER).delay, c.KEEPER_SLOW_MS);
  assert.equal(p(1e6).delay, c.KEEPER_SLOW_MS, 'jamais d’abandon');
  assert.equal(p(0, { scanBlocked: true }).scan, false, 'arrière-plan / confirmation en cours : pas de scan');
  assert.equal(p(0, { ios: true, devices: 1 }).wait, false, '1er cycle : tentative directe');
  assert.equal(p(1, { ios: true, devices: 1 }).wait, true, 'iOS : connexion en attente CoreBluetooth');
  assert.equal(p(1, { ios: true, devices: 2 }).wait, false);
  assert.equal(p(1, { ios: false, devices: 1 }).wait, false);
  // total sur 2 h au premier plan : nombre de cycles borné
  let t = 0, n = 0;
  while (t < 2 * 3600_000) t += p(n++).delay;
  assert.ok(n < 110, `cycles en 2 h : ${n}`);
});
test('P4 1re connexion : erreurs passagères retentées, jamais les refus', () => {
  assert.equal(c.connectRetryDelay({ errorCode: 3 }, 0), 600, 'délai dépassé');
  assert.equal(c.connectRetryDelay({ errorCode: 201 }, 1), 1500, 'déconnecté pendant la découverte');
  assert.equal(c.connectRetryDelay({ errorCode: 201 }, 2), null, 'au plus 2 nouvelles tentatives');
  assert.equal(c.connectRetryDelay({ errorCode: 200, androidErrorCode: 133 }, 0), 600);
  assert.equal(c.connectRetryDelay(new Error('GATT_ERROR 133'), 0), 600);
  assert.equal(c.connectRetryDelay(new Error('Découverte des services : délai dépassé (15000 ms)'), 0), 600);
  assert.equal(c.connectRetryDelay({ errorCode: 2 }, 0), null, 'annulé par l’utilisateur');
  assert.equal(c.connectRetryDelay({ errorCode: 102 }, 0), null, 'Bluetooth éteint');
  assert.equal(c.connectRetryDelay({ errorCode: 101 }, 0), null, 'autorisation');
  assert.equal(c.connectRetryDelay({ errorCode: 601 }, 0), null, 'localisation');
  assert.equal(c.connectRetryDelay(null, 0), null);
});
test('tasbih : appuis, cycles 33/99/100, sessions', () => {
  let t = { count: 0, target: 33, dhikrId: 'subhanallah', total: 5, sessions: [] };
  let r = tc.applyClicks(t, 32, 'manuel');
  assert.equal(r.cycleCompleted, false);
  r = tc.applyClicks(r.next, 1, 'bluetooth');
  assert.equal(r.cycleCompleted, true);
  assert.equal(r.next.count, 33);
  assert.equal(r.next.total, 38);
  assert.equal(r.next.deviceCount, 1);
  r = tc.applyClicks({ ...r.next, target: 99 }, 70, 'bluetooth');
  assert.equal(r.cycles, 1);
  assert.equal(tc.applyClicks({ ...t, target: 0 }, 500, 'manuel').cycleCompleted, false, '∞');
  assert.equal(tc.applyClicks({ ...t, target: 100, count: 95 }, 10, 'clavier').cycles, 1);
  assert.equal(tc.applyClicks(t, 0, 'manuel').next, t);
  const closed = tc.closeSession(r.next, 's1', '2026-10-27T12:00:00Z');
  assert.equal(closed.count, 0);
  assert.equal(closed.deviceCount, 0);
  assert.equal(closed.sessions[0].count, 103);
  assert.equal(closed.sessions[0].source, 'mixte');
  const bt = tc.closeSession(tc.applyClicks(t, 3, 'bluetooth').next, 's2', 'x');
  assert.equal(bt.sessions[0].source, 'bluetooth');
  assert.equal(tc.closeSession(t, 's3', 'x'), t);
});

test('anneau ZKR-R1 reconnu par son nom', () => {
  assert.equal(c.likelyCounter('ZKR-R1').likely, true);
  assert.equal(c.likelyCounter('zkr r1 ring').likely, true);
});

test('messages BLE : erreurs ble-plx traduites (fr / en / ar)', () => {
  msgs.setBleLang('fr');
  assert.match(msgs.friendlyBleError(Object.assign(new Error('Operation timed out'), { errorCode: 3 })), /délai dépassé/);
  assert.match(msgs.friendlyBleError(Object.assign(new Error('BluetoothLE is in unknown state'), { errorCode: 103 })), /autorisation/);
  assert.match(msgs.friendlyBleError(Object.assign(new Error('Device X not found'), { errorCode: 204 })), /introuvable/);
  assert.match(msgs.friendlyBleError(Object.assign(new Error('Device X was disconnected'), { errorCode: 201 })), /interrompue/);
  assert.equal(msgs.friendlyBleError(new Error('quelque chose')), 'quelque chose');
  msgs.setBleLang('en');
  assert.match(msgs.bleMsg('off'), /Bluetooth is off/);
  assert.equal(msgs.bleMsg('connectFailed', { m: 'x' }), 'Could not connect: x');
  msgs.setBleLang('ar');
  assert.match(msgs.bleMsg('off'), /البلوتوث/);
  msgs.setBleLang('de');
  assert.match(msgs.bleMsg('off'), /désactivé/, 'repli français');
});

test('P4 liste autorisée : compteurs de dhikr reconnus (nom, service, ZKR-R1)', () => {
  const k = (name, services, extra = {}) => c.classifyDevice({ name, services, ...extra }).kind;
  assert.equal(k('iQIBLA Zikr Ring'), 'counter');
  assert.equal(k('BW-1234'), 'counter');
  assert.equal(k('Smart Tasbih'), 'counter');
  assert.equal(k('ZKR-R1'), 'counter');
  assert.equal(k('Digital Tally Counter'), 'counter');
  assert.equal(k(null, ['0000ae30-0000-1000-8000-00805f9b34fb']), 'counter');
  assert.equal(k(null, [c.ZKR_R1_SERVICE]), 'counter', 'bague ZKR-R1 sans nom, par son service');
  assert.equal(k('Mi Band', [c.ZKR_R1_SERVICE.toUpperCase()]), 'counter', 'UUID insensible à la casse');
  // le service ZKR-R1 l'emporte sur un service audio éventuel
  assert.equal(k(null, [c.ZKR_R1_SERVICE, '1844']), 'counter');
});
test('P4 liste autorisée : écouteurs par apparence, service LE Audio, AirPods, nom', () => {
  const k = (name, services, extra = {}) => c.classifyDevice({ name, services, ...extra }).kind;
  for (const a of [0x0941, 0x0942, 0x0943, 0x0944, 0x0940, 0x0841, 0x0a41]) assert.equal(k(null, [], { appearance: a }), 'audio', `apparence 0x${a.toString(16)}`);
  assert.equal(k(null, [], { appearance: 0x03c1 }), 'maybe', 'clavier HID : bague possible, pas masqué');
  assert.equal(k(null, [], { appearance: 0x00c1 }), 'other', 'montre');
  for (const u of ['184e', '1850', '1844', 'fe2c']) assert.equal(k(null, [c.normUuid(u)]), 'audio', u);
  assert.equal(k(null, [], { manufacturerId: 0x004c, manufacturerData: new Uint8Array([0x07, 0x19, 0x01]) }), 'audio', 'AirPods');
  assert.equal(k(null, [], { manufacturerId: 0x004c, manufacturerData: new Uint8Array([0x10, 0x05]) }), 'other', 'iPhone voisin (Continuity) ignoré');
  assert.equal(k('Galaxy Buds2 Pro'), 'audio');
  assert.equal(k('WH-1000XM5'), 'audio');
  assert.equal(k('AirPods Pro'), 'audio');
});
test('P4 : une bague incertaine est montrée, pas jetée ; le reste reste masqué', () => {
  const k = (name, services, extra = {}) => c.classifyDevice({ name, services, ...extra }).kind;
  const why = (name, services, extra = {}) => c.classifyDevice({ name, services, ...extra }).reason;
  assert.equal(k(null, []), 'maybe', 'sans nom : peut-être une bague');
  assert.equal(k(''), 'maybe');
  assert.equal(k('Ring'), 'maybe');
  assert.equal(k('iRing'), 'maybe');
  assert.equal(k('BLE'), 'maybe');
  assert.equal(k('Smart'), 'maybe');
  assert.equal(k('HM-10'), 'maybe', 'code modèle');
  assert.equal(k('Oura Ring'), 'maybe', 'nom « ring » : essai, pas un compteur certain');
  assert.equal(k(null, [c.HM10_SERVICE]), 'maybe', 'service FFE0 sans nom');
  assert.equal(k(null, [], { manufacturerId: 0x1234, manufacturerData: new Uint8Array([1, 2]) }), 'maybe', 'données fabricant seules');
  assert.equal(k('BLE Remote', ['00001812-0000-1000-8000-00805f9b34fb']), 'maybe', 'HID montré pour essai');
  assert.match(why('JBL Flip 5'), /écarté/);
  assert.equal(k('JBL Flip 5'), 'other', 'enceinte sans apparence annoncée : non reconnue');
  assert.equal(k('Presenter Clicker'), 'other');
  assert.equal(k('[TV] Samsung'), 'other');
  assert.equal(k('Mi Smart Band 8', ['0000fee0-0000-1000-8000-00805f9b34fb']), 'other');
  assert.equal(k('Bowers Speaker'), 'other', '« Bo… » ne ressemble pas à BW-xxxx');
  assert.equal(c.likelyCounter('Oura Ring').likely, false);
  assert.equal(c.isDeviceVisible('maybe'), true);
  assert.equal(c.isCounterConnectable('maybe'), true);
  assert.equal(c.isCounterConnectable('audio'), false);
  const line = c.discoveryLine({ id: 'abc', name: null, rssi: -40, services: ['1812'], manufacturerId: 0x1234, manufacturerData: new Uint8Array([1]) }, { kind: 'maybe', reason: 'HID' });
  assert.match(line, /sans nom/);
  assert.match(line, /abc/);
  assert.match(line, /-40/);
  assert.match(line, /affiché/);
  assert.match(line, /HID/);
  assert.match(line, /1234/);
  assert.equal(c.gattIsHidOnly([{ service: c.STD.hid, uuid: '2a4d', notify: true }]), true);
  assert.equal(c.gattIsHidOnly([{ service: c.STD.hid, uuid: '2a4d', notify: true }, { service: c.HM10_SERVICE, uuid: c.HM10_SERIAL, notify: true }]), false);
});
test('P4 liste autorisée : visibilité et connexion', () => {
  assert.equal(c.isDeviceVisible('counter'), true);
  assert.equal(c.isDeviceVisible('audio'), true);
  assert.equal(c.isDeviceVisible('other'), false, 'masqué par défaut');
  assert.equal(c.isDeviceVisible('other', { known: true }), true, 'appareil déjà associé par l’utilisateur');
  assert.equal(c.isDeviceVisible('other', { showAll: true }), true, 'bascule du Diagnostic');
  assert.equal(c.isCounterConnectable('counter'), true);
  assert.equal(c.isCounterConnectable('audio'), false);
  assert.equal(c.isCounterConnectable('audio', { showAll: true }), false, 'jamais des écouteurs comme compteur');
  assert.equal(c.isCounterConnectable('other'), false);
  assert.equal(c.isCounterConnectable('other', { showAll: true }), true);
});
test('P4 annonce brute : apparence, services 16 bits, fabricant', () => {
  // flags · apparence 0x0941 · liste UUID16 [0x184E, 0x180F] · nom « Buds » · fabricant 0x004C [07 19]
  const raw = new Uint8Array([2, 0x01, 0x06, 3, 0x19, 0x41, 0x09, 5, 0x03, 0x4e, 0x18, 0x0f, 0x18, 5, 0x09, 0x42, 0x75, 0x64, 0x73, 5, 0xff, 0x4c, 0x00, 0x07, 0x19, 0, 0, 0]);
  const a = c.parseAdvertising(raw);
  assert.equal(a.appearance, 0x0941);
  assert.deepEqual(a.services16, [c.normUuid('184e'), c.normUuid('180f')]);
  assert.equal(a.manufacturer.id, 0x004c);
  assert.deepEqual([...a.manufacturer.data], [0x07, 0x19]);
  // service data 0x16 (Fast Pair 0xFE2C)
  assert.deepEqual(c.parseAdvertising(new Uint8Array([4, 0x16, 0x2c, 0xfe, 0x01])).services16, [c.normUuid('fe2c')]);
  // trame tronquée / vide : pas d'exception
  assert.equal(c.parseAdvertising(new Uint8Array([9, 0x19, 0x41])).appearance, null);
  assert.equal(c.parseAdvertising(new Uint8Array(0)).manufacturer, null);
});

test('profils documentés : iQibla par écriture 0xD004, UART publiée, noms arabes', () => {
  const k = (name, services, extra = {}) => c.classifyDevice({ name, services, ...extra }).kind;
  assert.equal(k('سبحة ذكية'), 'counter');
  assert.equal(k('تسبيح'), 'counter');
  assert.equal(k('Noor N01'), 'counter');
  assert.equal(k(null, [c.HM10_SERVICE]), 'maybe', 'HM-10 sans nom : bague possible, pas un compteur certain');
  assert.equal(k(null, [], { manufacturerId: 0x1234, manufacturerData: new Uint8Array([1, 2]) }), 'maybe', 'données fabricant seules : essai, pas une certitude');
  const d004 = [{ service: c.normUuid('fff0'), uuid: c.IQIBLA_WRITE, notify: false, read: false }];
  assert.equal(c.detectProfile('Noor', d004).id, 'iqibla');
  assert.equal(c.detectProfile('Noor', []).id, 'generic', 'Noor sans 0xD004 : pas le parseur iQibla');
  const one = [{ service: c.normUuid('fff0'), uuid: c.normUuid('fff1'), notify: true, read: false }];
  assert.equal(c.defaultMapping(c.profileById('iqibla'), one).mode, 'absolute');
  const uart = [
    { service: c.HM10_SERVICE, uuid: c.HM10_SERIAL, notify: true, read: false },
    { service: c.normUuid('fff0'), uuid: c.normUuid('fff2'), notify: true, read: false },
  ];
  const g = c.defaultMapping(c.profileById('generic'), uart);
  assert.equal(g.characteristic, c.HM10_SERIAL);
  assert.equal(g.mode, 'pulse', 'format HM-10 non publié : impulsion, puis apprentissage');
  const nus = [{ service: c.NUS_SERVICE, uuid: c.NUS_TX, notify: true, read: false }, uart[1]];
  assert.equal(c.defaultMapping(c.profileById('generic'), nus).characteristic, c.NUS_TX);
  assert.equal(c.defaultMapping(c.profileById('iqibla'), uart), null, 'deux canaux et le profil iQibla n’utilise pas FFE1 : apprentissage');
});

test('simulation iQibla : hors connexion rattrapé, même total ignoré, impulsion sans rattrapage', () => {
  const frame = (n) => A(`Q07,${String(n).padStart(4, '0')},0,0,0`);
  const abs = { service: 's', characteristic: 'c', mode: 'absolute', byteIndex: -1 };
  const live = new c.ClickDecoder(abs, c.parseIqibla, 0, null);
  assert.equal(live.feed(frame(12), 200), 0, 'première trame = référence');
  assert.equal(live.feed(frame(13), 400), 1);
  const back = new c.ClickDecoder(abs, c.parseIqibla, 0, live.lastValue);
  assert.equal(back.feed(frame(16), 100), 3, '13 → 16 pendant la coupure');
  assert.equal(back.lastWasSync, true);
  assert.equal(back.feed(frame(16), 200), 0, 'même total : pas de doublon');
  assert.equal(back.feed(frame(17), 400), 1);
  const pulse = { ...abs, mode: 'pulse' };
  assert.equal(c.adoptAbsoluteFrame(pulse, 'fff0', 'fff1', frame(16), c.parseGeneric, 0).mode, 'absolute');
  assert.equal(c.adoptAbsoluteFrame(pulse, 'fff0', 'fff1', frame(16), c.parseGeneric, 2), null, 'déjà des appuis comptés : on ne recommence pas');
  assert.equal(c.adoptAbsoluteFrame({ ...pulse, learnedAt: 'x' }, 'fff0', 'fff1', frame(16), c.parseGeneric, 0), null);
  const blind = new c.ClickDecoder(pulse, c.parseGeneric, 0, 10);
  assert.equal(blind.feed(new Uint8Array([1]), 100), 1, 'trame sans total : un appui, rien à rattraper');
});

test('reconnexion : lancement, premier plan, perte, Bluetooth, restauration iOS', () => {
  const d = (event, opts) => c.reconnectDecision(event, opts);
  const on = { remembered: true, linked: false, background: false };
  assert.equal(d('launch', on), 'search-now');
  assert.equal(d('foreground', on), 'search-now');
  assert.equal(d('link-loss', on), 'search-now');
  assert.equal(d('bluetooth-on', on), 'search-now');
  assert.equal(d('foreground', { ...on, linked: true }), 'idle');
  assert.equal(d('launch', { ...on, remembered: false }), 'idle');
  assert.equal(d('bluetooth-off', on), 'pause');
  assert.equal(d('bluetooth-off', { ...on, linked: true }), 'idle');
  assert.equal(d('link-loss', { ...on, background: true }), 'wait-system');
  assert.equal(d('bluetooth-on', { ...on, background: true }), 'wait-system', 'radio revenue en arrière-plan : pas de scan');
  assert.equal(d('background', on), 'wait-system');
  assert.equal(d('ios-restore', { ...on, background: true }), 'search-now', 'iOS réveille l’app : reprise immédiate');
  assert.equal(d('ios-restore', { ...on, linked: true }), 'idle');
  assert.equal(c.shouldRearmNotify('foreground', { linked: false, armedAgoMs: 5000 }), false);
  assert.equal(c.shouldRearmNotify('foreground', { linked: true, armedAgoMs: 100 }), false, 'abonnement tout neuf : on ne le coupe pas');
  assert.equal(c.shouldRearmNotify('foreground', { linked: true, armedAgoMs: c.REARM_MIN_MS }), true, 'retour au premier plan : on réarme');
  assert.equal(c.shouldRearmNotify('subscription-lost', { linked: true, armedAgoMs: 50 }), true);
  assert.equal(c.shouldRearmNotify('ios-restore', { linked: true, armedAgoMs: 0 }), true);
  assert.equal(c.frameOutcome('ae02', 'aa 03 00 0c', 1, 'compté'), 'ae02 aa 03 00 0c → appliqué +1 (compté)');
  assert.equal(c.frameOutcome('ae02', 'aa 03 00 0c', 0, 'autre caractéristique'), 'ae02 aa 03 00 0c → écarté (autre caractéristique)');
  assert.equal(
    c.frameOutcome('fff1', '01', 1, 'valeur fixe, comptée comme un appui', { zikrId: 'subhanallah', session: 'ouverte:subhanallah', before: 4, after: 5 }),
    'fff1 01 → appliqué +1 (valeur fixe, comptée comme un appui) · zikr subhanallah · séance ouverte:subhanallah · 4 → 5',
  );
});

test('trames collées, coupées, écart énorme confirmé, reconnexion', () => {
  const m = { service: 'x', characteristic: 'y', mode: 'absolute', byteIndex: -1 };
  const d = new c.ClickDecoder(m, c.parseBstwsh, 0);
  const packet = new Uint8Array([0xaa, 3, 0, 1, 0xaa, 3, 0, 2, 0xaa, 3, 0, 4]);
  assert.equal(d.feedPacket(packet, 5000), 4, 'trois trames dans une notification : 0→1→2→4');
  assert.equal(d.lastValue, 4);
  const split = new c.ClickDecoder(m, c.parseBstwsh, 0);
  assert.equal(split.feedPacket(new Uint8Array([0xaa, 3]), 5000), 0, 'moitié de trame : rien encore');
  assert.equal(split.feedPacket(new Uint8Array([0, 9]), 5100), 1, 'l’autre moitié complète le premier total');
  assert.equal(split.lastValue, 9);
  const iq = new Uint8Array([...A('Q07,0012,0,0,0'), ...A('Q07,0015,0,0,0')]);
  const iqD = new c.ClickDecoder(m, c.parseIqibla, 0);
  assert.equal(iqD.feedPacket(iq, 100), 3, 'deux textes iQibla : base 12 puis +3');
  assert.equal(iqD.lastValue, 15);
  const huge = new c.ClickDecoder({ ...m, field: { offset: 2, len: 2, endian: 'be' } }, c.parseGeneric, 0);
  const fr = (n) => B(0xaa, 3, n >> 8, n & 255);
  huge.feed(fr(10), 0);
  assert.equal(huge.feed(fr(20000), 100), 0, 'écart au-delà du seuil : en attente');
  assert.equal(huge.feed(fr(20001), 200), 19991, 'confirmé : écart entier, pas +1');
  const back = new c.ClickDecoder(m, c.parseBstwsh, 0, 4);
  assert.equal(back.feed(B(0xaa, 3, 0, 9), 100), 5, 'reconnexion : 4 → 9');
  assert.equal(back.feed(B(0xaa, 3, 0, 9), 120), 0, 'même total relu : pas de doublon');
});

test('IOS-7 : 200 appuis rapides → exactement 200, 0 perdu, 0 doublon', () => {
  const m = { service: 'x', characteristic: 'y', mode: 'absolute', byteIndex: -1 };
  const d = new c.ClickDecoder(m, c.parseBstwsh, 0);
  const fr = (n) => B(0xaa, 3, n >> 8, n & 255);
  assert.equal(d.feed(fr(0), 100), 0, 'référence de connexion');
  let n = 0;
  for (let i = 1; i <= 200; i++) {
    const t = 100 + i * 20;
    n += d.feed(fr(i), t);
    n += d.feed(fr(i), t + 5);
  }
  assert.equal(n, 200, '200 incréments rapides, chaque trame doublée');
  assert.equal(d.lastValue, 200);
  let dup = 0;
  for (let i = 0; i < 20; i++) dup += d.feed(fr(200), 100 + 200 * 20 + 10 + i);
  dup += d.feed(fr(199), 100 + 200 * 20 + 40);
  assert.equal(dup, 0, 'ré-émission GATT du total courant / hors-ordre proche : 0 doublon');
});

test('IOS-7 : paquets dupliqués, hors-ordre, reconnexion au milieu d’une série', () => {
  const m = { service: 'x', characteristic: 'y', mode: 'absolute', byteIndex: -1 };
  const d = new c.ClickDecoder(m, c.parseBstwsh, 0);
  const fr = (n) => B(0xaa, 3, 0, n);
  assert.equal(d.feed(fr(10), 50), 0);
  assert.equal(d.feed(fr(11), 100), 1);
  assert.equal(d.feed(fr(11), 110), 0, 'doublon immédiat');
  assert.equal(d.feed(fr(13), 200), 2, '12 manqué : le total 13 rattrape');
  assert.equal(d.feed(fr(12), 210), 0, 'hors-ordre 12 après 13 : ignoré');
  assert.equal(d.lastValue, 13);
  assert.equal(d.feed(fr(14), 300), 1);
  const stored = d.lastValue;
  const back = new c.ClickDecoder(m, c.parseBstwsh, 0, stored);
  assert.equal(back.feed(fr(14), 10), 0, 'même total à la reconnexion');
  assert.equal(back.feed(fr(14), 20), 0, 'relecture GATT');
  assert.equal(back.feed(fr(17), 40), 3, 'appuis pendant la coupure');
  assert.equal(back.feed(fr(17), 50), 0);
  assert.equal(back.feed(fr(18), 80), 1);
  const wrap = new c.ClickDecoder(m, c.parseBstwsh, 10_000);
  wrap.feed(B(0xaa, 3, 0xff, 0xfe), 10_050);
  assert.equal(wrap.feed(B(0xaa, 3, 0xff, 0xff), 10_100), 1);
  assert.equal(wrap.feed(B(0xaa, 3, 0x00, 0x00), 10_200), 1, 'wrap 65535 → 0');
  assert.equal(wrap.feed(B(0xaa, 3, 0x00, 0x01), 10_300), 1);
});

test('IOS-7 : machine à états recherche → connexion → prêt → perdu → reconnexion → prêt', () => {
  const seq = [];
  let p = 'idle';
  const step = (ev) => {
    p = phase.nextBleUiPhase(p, ev);
    seq.push(p);
  };
  step('scan');
  step('connect');
  step('ready');
  step('drop');
  step('reconnect');
  step('ready');
  assert.deepEqual(seq, ['scanning', 'connecting', 'ready', 'lost', 'reconnecting', 'ready']);
  assert.equal(phase.bleUiPhase({ status: 'déconnecté', scanning: false, auto: 'inactif' }), 'idle');
  assert.equal(phase.bleUiPhase({ status: 'déconnecté', scanning: true, auto: 'inactif' }), 'scanning');
  assert.equal(phase.bleUiPhase({ status: 'connexion', scanning: false, auto: 'inactif' }), 'connecting');
  assert.equal(phase.bleUiPhase({ status: 'connecté', scanning: false, auto: 'connecté' }), 'ready');
  assert.equal(phase.bleUiPhase({ status: 'déconnecté', scanning: false, auto: 'inactif', linkLost: true }), 'lost');
  assert.equal(phase.bleUiPhase({ status: 'reconnexion', scanning: false, auto: 'recherche', linkLost: true }), 'reconnecting');
  assert.equal(phase.BLE_UI_PHASE_LABEL.scanning, 'recherche');
  assert.equal(phase.BLE_UI_PHASE_LABEL.connecting, 'connexion');
  assert.equal(phase.BLE_UI_PHASE_LABEL.ready, 'prêt');
  assert.equal(phase.BLE_UI_PHASE_LABEL.lost, 'perdu');
  assert.equal(phase.BLE_UI_PHASE_LABEL.reconnecting, 'reconnexion');
  assert.equal(phase.BLE_UI_PHASE_LABEL.idle, 'déconnecté');
  for (const lab of Object.values(phase.BLE_UI_PHASE_LABEL)) assert.equal(/bague/i.test(lab), false);
  for (const lab of Object.values(phase.BLE_UI_PHASE_HELP)) assert.equal(/bague/i.test(lab), false);
});

if (fail) {
  console.log(`\n${fail} test(s) en échec`);
  process.exit(1);
}
console.log('\nTous les tests BLE / tasbih passent.');
