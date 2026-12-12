/**
 * Logique pure (sans React / React Native) du compteur Bluetooth de tasbih.
 * Testée par scripts/test-ble.mjs. Aucune UUID inventée : chaque profil cite sa source,
 * et les appareils dont le protocole n'est pas publié passent par le mode générique
 * ou le mode apprentissage.
 */

export type Bytes = Uint8Array;

// ---------------------------------------------------------------- UUID / octets
const BASE_SUFFIX = '-0000-1000-8000-00805f9b34fb';

/** Normalise une UUID (16 bits « ae30 », 0xae30 ou 128 bits) en forme longue minuscule. */
export function normUuid(u: string | number): string {
  if (typeof u === 'number') return u.toString(16).padStart(8, '0') + BASE_SUFFIX;
  const s = u.trim().toLowerCase().replace(/^0x/, '');
  if (/^[0-9a-f]{4}$/.test(s)) return '0000' + s + BASE_SUFFIX;
  if (/^[0-9a-f]{8}$/.test(s)) return s + BASE_SUFFIX;
  return s;
}
/** Forme courte lisible (« ae30 ») si l'UUID est dans la base Bluetooth SIG. */
export function shortUuid(u: string): string {
  const n = normUuid(u);
  return n.endsWith(BASE_SUFFIX) && n.startsWith('0000') ? n.slice(4, 8) : n;
}
export function sameUuid(a: string, b: string): boolean {
  return normUuid(a) === normUuid(b);
}
export function isValidUuid(u: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(normUuid(u));
}

export function toHex(b: Bytes): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(' ');
}
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Décodage base64 (valeurs renvoyées par react-native-ble-plx), sans dépendance à Buffer/atob. */
export function b64ToBytes(s: string | null | undefined): Bytes {
  if (!s) return new Uint8Array(0);
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  const out: number[] = [];
  let buf = 0;
  let bits = 0;
  for (const ch of clean) {
    buf = (buf << 6) | B64.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
    }
  }
  return new Uint8Array(out);
}
export function ascii(b: Bytes): string {
  return Array.from(b, (x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : '\u0000')).join('');
}

// ---------------------------------------------------------------- UUID standard
export const STD = {
  battery: normUuid('180f'),
  batteryLevel: normUuid('2a19'),
  deviceInfo: normUuid('180a'),
  genericAccess: normUuid('1800'),
  genericAttribute: normUuid('1801'),
  hid: normUuid('1812'), // bloqué par Web Bluetooth (liste de blocage officielle)
};
/** Caractéristiques standard à ne jamais traiter comme « bouton » en mode générique. */
const IGNORED_CHARS = new Set(['2a19', '2a05', '2a00', '2a01', '2a04', '2a29', '2a24', '2a26', '2a27', '2a28', '2a37', '2a4d'].map(normUuid));
export function isIgnoredChar(uuid: string): boolean {
  return IGNORED_CHARS.has(normUuid(uuid));
}

// ---------------------------------------------------------------- Profils d'appareils
/** Résultat d'un décodeur : compteur absolu porté par la trame, ou simple impulsion (1 appui). */
export type Parsed = { kind: 'absolute'; value: number } | { kind: 'pulse' } | null;

export type DeviceProfile = {
  id: 'auto' | 'bstwsh' | 'iqibla' | 'generic';
  label: string;
  /** documenté = UUID + format publiés ; partiel = format publié mais pas toutes les UUID ; aucun = mode générique. */
  doc: 'documenté' | 'partiel' | 'aucun';
  namePrefixes: string[];
  /** Services à demander (Web Bluetooth : optionalServices). */
  services: string[];
  /** Caractéristique de notification connue, sinon découverte automatique / apprentissage. */
  notify?: { service: string; characteristic: string };
  parse: (b: Bytes) => Parsed;
  note: string;
  sources: string[];
};

/**
 * BSTWSH / anneaux « BW… » (app Android com.awesome.bstwsh).
 * Source : rétro-ingénierie publique de N. Enggaliano (2025) — service 0xAE30, notification 0xAE02,
 * écriture 0xAE03, batterie standard 0x180F/0x2A19, trame d'appui `AA 03 00 <compteur>`.
 * L'octet 2 vaut toujours 00 dans les captures publiées ; on le lit comme octet de poids fort (hypothèse).
 */
export function parseBstwsh(b: Bytes): Parsed {
  if (b.length >= 4 && b[0] === 0xaa && b[1] === 0x03) return { kind: 'absolute', value: (b[2] << 8) | b[3] };
  return null;
}

/**
 * iQibla Zikr Ring : trames texte ASCII publiées (même source), ex. « Q07,0012,59759507,0,0 »
 * pour un compteur à 12. Le 2e champ est le compteur (déduit des 3 trames publiées 12/13/14).
 * Les UUID de service/notification ne sont PAS publiées (seule l'écriture 0xD004 l'est) :
 * découverte automatique sur natif, mode apprentissage sinon.
 */
export function parseIqibla(b: Bytes): Parsed {
  const m = /^Q\d{1,3},(\d{1,6}),/.exec(ascii(b));
  return m ? { kind: 'absolute', value: parseInt(m[1], 10) } : null;
}

/** Décodeur générique : formats connus d'abord, sinon chaque notification = 1 appui. */
export function parseGeneric(b: Bytes): Parsed {
  return parseBstwsh(b) ?? parseIqibla(b) ?? { kind: 'pulse' };
}

export const NUS_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e'; // Nordic UART Service (spécification Nordic publique)
/** Canal TX (notify) du Nordic UART Service — nRF5 SDK, ble_nus.h, base 6e400000-b5a3-f393-e0a9-e50e24dcca9e. */
export const NUS_TX = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
/**
 * Module série HM-10 (Jinan Huamao, fiche publique) : service 0xFFE0, caractéristique 0xFFE1 (notify/write).
 * Beaucoup de compteurs bon marché passent par ce canal, mais le format des octets n'est pas publié :
 * on s'y abonne de préférence, puis impulsion ou apprentissage. Le service seul n'ouvre PAS la liste du scan
 * (un module HM-10 peut être une lampe).
 */
export const HM10_SERVICE = normUuid('ffe0');
export const HM10_SERIAL = normUuid('ffe1');
/** Écriture iQibla publiée (N. Enggaliano, 2025). Le service et la notification ne le sont pas. */
export const IQIBLA_WRITE = normUuid('d004');
/** Services fréquents sur les accessoires BLE bon marché, demandés en mode générique (Web Bluetooth exige une liste). */
export const GENERIC_SERVICES = [NUS_SERVICE, normUuid('fff0'), HM10_SERVICE, normUuid('ff00'), normUuid('ae30'), normUuid('fee7')];

export const PROFILES: DeviceProfile[] = [
  {
    id: 'auto',
    label: 'Détection automatique',
    doc: 'aucun',
    namePrefixes: [],
    services: [],
    parse: parseGeneric,
    note: 'Reconnaît le profil d’après le nom et les services de l’appareil, sinon passe en mode générique.',
    sources: [],
  },
  {
    id: 'bstwsh',
    label: 'Compteur tasbih BSTWSH (« BW… »)',
    doc: 'documenté',
    namePrefixes: ['BW'],
    services: [normUuid('ae30'), STD.battery],
    notify: { service: normUuid('ae30'), characteristic: normUuid('ae02') },
    parse: parseBstwsh,
    note: 'Compteur absolu transmis à chaque appui ; batterie via le service standard 0x180F.',
    sources: ['https://nikkoenggaliano.my.id/read.php?id=51'],
  },
  {
    id: 'iqibla',
    label: 'Compteur iQibla (E01, Noor N01…)',
    doc: 'partiel',
    namePrefixes: [],
    services: [],
    parse: parseIqibla,
    note:
      'Format des trames publié, mais pas les UUID de service : utilisez la détection automatique (natif) ou le mode apprentissage. Le manuel iQibla indique que le compteur ne synchronise ses comptes avec l’app qu’après remise à zéro : le comptage en direct peut ne pas fonctionner selon le firmware.',
    sources: ['https://nikkoenggaliano.my.id/read.php?id=51'],
  },
  {
    id: 'generic',
    label: 'Compteur BLE générique',
    doc: 'aucun',
    namePrefixes: [],
    services: GENERIC_SERVICES,
    parse: parseGeneric,
    note: 'S’abonne aux caractéristiques « notify » et compte les changements. Utilisez le mode apprentissage si plusieurs caractéristiques bougent.',
    sources: [],
  },
];
export function profileById(id: string): DeviceProfile {
  return PROFILES.find((p) => p.id === id) ?? PROFILES[0];
}

export type GattChar = { service: string; uuid: string; notify: boolean; read: boolean };

/** Choix du profil réel une fois l'appareil connecté (mode « auto »). */
export function detectProfile(name: string | null | undefined, chars: GattChar[]): DeviceProfile {
  const n = (name ?? '').trim();
  for (const p of PROFILES) {
    if (p.id === 'auto' || p.id === 'generic') continue;
    if (p.namePrefixes.some((x) => n.toUpperCase().startsWith(x.toUpperCase()))) return p;
    if (p.notify && chars.some((c) => sameUuid(c.service, p.notify!.service) && sameUuid(c.uuid, p.notify!.characteristic))) return p;
  }
  if (/iqibla|zikr/i.test(n) || chars.some((c) => sameUuid(c.uuid, IQIBLA_WRITE))) return profileById('iqibla');
  return profileById('generic');
}

/** Tous les services à autoriser dans Web Bluetooth (optionalServices) pour un profil donné. */
export function servicesToRequest(profile: DeviceProfile, extra: string[] = []): string[] {
  const all = profile.id === 'auto' ? PROFILES.flatMap((p) => p.services).concat(GENERIC_SERVICES) : profile.services.concat(profile.id === 'generic' ? [] : GENERIC_SERVICES);
  const set = new Set([...all, STD.battery, STD.deviceInfo, ...extra].map(normUuid).filter((u) => isValidUuid(u) && u !== STD.hid));
  return [...set];
}

// ---------------------------------------------------------------- Correspondance apprise
export type Mapping = {
  service: string;
  characteristic: string;
  mode: 'absolute' | 'pulse';
  /** absolu : position de l'octet compteur (ou -1 = décodeur du profil). */
  byteIndex?: number;
  /** absolu : champ compteur détecté automatiquement (entier 1–4 octets LE/BE, ou nombre en ASCII). */
  field?: CounterField;
  /** true = détecté automatiquement, pas encore confirmé par l'apprentissage. */
  auto?: boolean;
  /** impulsion : ne compter que les trames égales à cette signature (appui) — ignore les relâchements. */
  pressSignature?: string;
  /** impulsion sans signature : nombre de notifications par appui. */
  notifsPerClick?: number;
  learnedAt?: string;
};

/** Caractéristiques candidates au comptage (notify, non standard). */
export function candidateChars(chars: GattChar[]): GattChar[] {
  return chars.filter((c) => c.notify && !isIgnoredChar(c.uuid) && !isDraftCounterService(c.service));
}

/** Caractéristique de notification documentée (HM-10 FFE1, Nordic UART TX), s'il y en a une parmi les candidates. */
export function preferDocumentedNotify(chars: GattChar[]): GattChar | null {
  const cands = candidateChars(chars);
  for (const u of [HM10_SERIAL, NUS_TX]) {
    const hit = cands.find((c) => sameUuid(c.uuid, u));
    if (hit) return hit;
  }
  return null;
}

/** Correspondance par défaut sans apprentissage, ou null s'il faut apprendre (ambigu). */
export function defaultMapping(profile: DeviceProfile, chars: GattChar[]): Mapping | null {
  if (profile.notify) {
    const ok = chars.some((c) => sameUuid(c.service, profile.notify!.service) && sameUuid(c.uuid, profile.notify!.characteristic));
    if (ok) return { service: normUuid(profile.notify.service), characteristic: normUuid(profile.notify.characteristic), mode: 'absolute', byteIndex: -1 };
  }
  const cands = candidateChars(chars);
  // Le canal UART documenté ne sert que le profil générique : un iQibla n'annonce pas FFE1.
  const chosen = (profile.doc === 'aucun' ? preferDocumentedNotify(chars) : null) ?? (cands.length === 1 ? cands[0] : null);
  if (!chosen) return null;
  // Profil dont le format de trame est publié : compteur absolu (rattrapage hors connexion). Sinon une impulsion.
  const absolute = profile.doc === 'documenté' || profile.doc === 'partiel';
  return { service: normUuid(chosen.service), characteristic: normUuid(chosen.uuid), mode: absolute ? 'absolute' : 'pulse', byteIndex: -1 };
}

/**
 * Première trame d'un format publié (BSTWSH ou iQibla) alors que la correspondance est encore une impulsion
 * non apprise : on passe en absolu avant d'avoir compté, pour rattraper le hors-connexion sans doublon.
 * Retourne null s'il ne faut rien changer.
 */
export function adoptAbsoluteFrame(mapping: Mapping | null, service: string, characteristic: string, frame: Bytes, parse: (b: Bytes) => Parsed, clicksSoFar: number): Mapping | null {
  if (!mapping || mapping.mode !== 'pulse' || mapping.learnedAt || mapping.pressSignature || clicksSoFar > 0) return null;
  const p = parse(frame);
  if (!p || p.kind !== 'absolute') return null;
  return { service: normUuid(service), characteristic: normUuid(characteristic), mode: 'absolute', byteIndex: -1, auto: true };
}

// ---------------------------------------------------------------- Décodage des appuis
export const MAX_JUMP = 10;
/** Cadence maximale plausible d'un doigt sur un compteur (≈ 16 appuis/s). Conservé pour l'historique du tasbih. */
export const MIN_TAP_MS = 60;
/** Plafond historique d'un saut « plausible » (historique du tasbih). Le décodeur BLE ne s'en sert plus pour rogner un total. */
export const JUMP_PLAUSIBLE_MAX = 100;
/**
 * Écart de compteur absolu compté tout de suite, quel que soit le temps écoulé.
 * Au-delà : une seule trame aberrante (souvent 65535) est mise en attente ; si la suivante la confirme, l'écart entier est ajouté.
 */
export const ABSOLUTE_ACCEPT = 2000;
/**
 * Appuis retenus pour un saut d de la valeur absolue en cours de connexion.
 * Avant : tout saut > MAX_JUMP comptait 1 (trames perdues = appuis perdus). Maintenant le saut est accepté
 * s'il est physiquement possible vu le temps écoulé depuis la trame précédente ; sinon il est plafonné.
 */
export function plausibleJump(d: number, elapsedMs: number): number {
  if (d <= MAX_JUMP) return d;
  if (d > JUMP_PLAUSIBLE_MAX) return 1;
  const allowed = MAX_JUMP + Math.floor(Math.max(0, elapsedMs) / MIN_TAP_MS);
  return Math.min(d, allowed);
}
export const BASELINE_GRACE_MS = 1500;
/**
 * Deux notifications identiques à moins de 150 ms sont la même pression
 * (double livraison GATT, appui puis relâchement). Ce n’est pas un deuxième zikr.
 */
export const TAP_DEBOUNCE_MS = 150;
/** Ancien nom, conservé pour les tests qui parlaient de la fenêtre courte. */
export const DUP_WINDOW_MS = TAP_DEBOUNCE_MS;
/**
 * Même trame revenue 1,0 à 2,8 s après un appui déjà compté : paquet de suivi
 * (battement, accusé, seconde notification). Trop régulier pour un doigt,
 * trop tard pour le filtre de 150 ms. La récitation suivante (~9 s) reste comptée.
 */
export const FOLLOWUP_MIN_MS = 1000;
export const FOLLOWUP_MAX_MS = 2800;
/**
 * Saut immédiatement acceptable : tout écart positif jusqu'à ABSOLUTE_ACCEPT.
 * Le temps d'arrivée ne compte pas : une notification en retard porte déjà le total de la bague.
 */
export function jumpAcceptable(d: number, _elapsedMs = 0): boolean {
  return d > 0 && d <= ABSOLUTE_ACCEPT;
}
/** Plafond physique d'appuis possibles en elapsedMs (au moins MAX_JUMP). */
export function physicalCap(elapsedMs: number): number {
  return MAX_JUMP + Math.floor(Math.max(0, elapsedMs) / MIN_TAP_MS);
}

/**
 * Transforme les notifications d'une caractéristique en nombre d'appuis à ajouter.
 * - absolu : différence avec la valeur précédente (robuste aux notifications perdues).
 *   Une valeur inattendue (grand saut, retour en arrière hors débordement) n'est PAS adoptée tout de suite :
 *   elle est mise « en attente » et ne devient la nouvelle référence que si la trame suivante la confirme
 *   (même valeur + 0…MAX_JUMP). Sinon c'était une trame parasite : elle est ignorée et la référence est conservée
 *   (avant : la valeur parasite devenait la référence et la trame normale suivante était recomptée comme une remise à zéro).
 * - impulsion : 1 par trame (filtrée par signature ou divisée par notifsPerClick), doubles livraisons ignorées.
 */
export class ClickDecoder {
  private last: number | null = null;
  private lastAt = 0;
  private pending: { v: number; at: number } | null = null;
  private pulses = 0;
  private lastPulse: { hex: string; at: number } | null = null;
  /** true si le dernier appel à feed() a rattrapé des appuis faits hors connexion. */
  lastWasSync = false;
  /**
   * Vrai dès qu’un total absolu a vraiment changé (pas la simple référence de connexion).
   * Tant que la valeur ne bouge jamais, chaque notification est un appui, comme un doigt.
   */
  private sawDelta = false;
  /** Dernier appui vraiment compté (pas la référence de connexion). */
  private lastTapAt = 0;
  /** Diagnostic : dernière décision du décodeur pour une valeur inattendue. */
  lastEvent: 'attente' | 'confirmé' | 'parasite' | 'doublon' | 'impulsion' | null = null;
  constructor(
    private mapping: Mapping,
    private parse: (b: Bytes) => Parsed,
    private subscribedAt = 0,
    /** Dernier total connu de l'appareil (mémorisé localement) : sert à la synchronisation à la reconnexion. */
    private stored: number | null = null,
  ) {}
  /** Dernière valeur absolue CONFIRMÉE (jamais une valeur en attente) : c'est elle qui sert de curseur durable. */
  get lastValue(): number | null {
    return this.last;
  }
  get hasPending(): boolean {
    return this.pending != null;
  }
  /** Valeur absolue lue dans la trame selon la correspondance. */
  absoluteValue(b: Bytes): number | null {
    if (this.mapping.field) return readField(b, this.mapping.field);
    if (this.mapping.byteIndex != null && this.mapping.byteIndex >= 0) return b.length > this.mapping.byteIndex ? b[this.mapping.byteIndex] : null;
    const p = this.parse(b);
    return p && p.kind === 'absolute' ? p.value : null;
  }
  private maxValue(): number {
    if (this.mapping.field && 'len' in this.mapping.field) return 2 ** (8 * this.mapping.field.len) - 1;
    if (this.mapping.byteIndex != null && this.mapping.byteIndex >= 0) return 255;
    return Number.MAX_SAFE_INTEGER;
  }
  /** Appuis entre prev et v si la transition est immédiatement plausible, sinon null (valeur à confirmer). */
  private step(prev: number, v: number, elapsed: number): number | null {
    const d = v - prev;
    if (d === 0) return 0;
    if (d > 0) return jumpAcceptable(d, elapsed) ? d : null;
    // compteur revenu en arrière : débordement du champ (immédiat) ; remise à zéro ou trame parasite (à confirmer)
    const max = this.maxValue();
    if (max < Number.MAX_SAFE_INTEGER && prev >= max - 5 && v <= 5) return v + max + 1 - prev;
    return null;
  }
  /** Même trame trop proche, ou paquet de suivi ~2 s après : pas un nouvel appui. */
  private repeatOfLastTap(now: number): boolean {
    if (!(this.lastTapAt > 0)) return false;
    const gap = now - this.lastTapAt;
    if (gap > 0 && gap < TAP_DEBOUNCE_MS) {
      this.lastEvent = 'doublon';
      return true;
    }
    if (gap >= FOLLOWUP_MIN_MS && gap <= FOLLOWUP_MAX_MS) {
      this.lastEvent = 'parasite';
      return true;
    }
    return false;
  }
  private accept(v: number, now: number, n: number): number {
    this.last = v;
    this.lastAt = now;
    this.pending = null;
    return n;
  }
  feed(b: Bytes, now = Date.now()): number {
    this.lastWasSync = false;
    this.lastEvent = null;
    if (this.mapping.mode === 'absolute') {
      const v = this.absoluteValue(b);
      if (v == null) {
        // Caractéristique du compteur, mais aucun total dans la trame (bague à impulsions
        // classée à tort comme compteur absolu, souvent parce que son nom contient « zikr »).
        // Une trame illisible au milieu d’un vrai compteur reste ignorée.
        if (this.last != null) return 0;
        if (this.repeatOfLastTap(now)) return 0;
        this.lastEvent = 'impulsion';
        this.lastTapAt = now;
        return 1;
      }
      const prev = this.last;
      if (prev == null) {
        // Première valeur de la connexion : synchronisation avec le total mémorisé (sans double comptage).
        if (this.stored != null) {
          const d = syncDelta(this.stored, v);
          this.stored = null;
          this.lastWasSync = d > 0;
          if (d > 0) this.sawDelta = true;
          return this.accept(v, now, d);
        }
        return this.accept(v, now, now - this.subscribedAt < BASELINE_GRACE_MS ? 0 : v === 0 ? 0 : 1);
      }
      // Valeur figée depuis la connexion : la bague notifie à chaque appui sans faire avancer
      // un compteur. Après la référence (lecture GATT à la connexion), chaque notification
      // est un appui. Dès que le total a bougé une fois, une répétition redevient un doublon.
      if (v === prev && !this.sawDelta && this.pending == null) {
        if (now - this.subscribedAt < BASELINE_GRACE_MS) return 0;
        if (this.repeatOfLastTap(now)) return 0;
        this.lastEvent = 'impulsion';
        this.lastAt = now;
        this.lastTapAt = now;
        return 1;
      }
      const p = this.pending;
      if (p) {
        // La trame suivante confirme-t-elle la valeur en attente ?
        const dp = v - p.v;
        if (dp >= 0 && dp <= MAX_JUMP) {
          this.lastEvent = 'confirmé';
          // Écart entier jusqu'à la valeur confirmée (pas de plafond « un doigt ne peut pas » : la bague a déjà compté).
          const jump = p.v > prev ? p.v - prev : 0;
          if (jump + dp > 0) this.sawDelta = true;
          return this.accept(v, now, jump + dp);
        }
        const n = this.step(prev, v, now - this.lastAt);
        if (n != null) {
          this.lastEvent = 'parasite';
          if (n > 0) this.sawDelta = true;
          return this.accept(v, now, n);
        }
        this.pending = { v, at: now };
        this.lastEvent = 'attente';
        return 0;
      }
      const n = this.step(prev, v, now - this.lastAt);
      if (n != null) {
        if (n > 0) this.sawDelta = true;
        return this.accept(v, now, n);
      }
      this.pending = { v, at: now };
      this.lastEvent = 'attente';
      return 0;
    }
    // Une bague « delta » renvoie la même trame à chaque appui. Chaque notification compte.
    // (Une double inscription GATT est évitée à l'abonnement, pas en jetant des appuis.)
    const hex = toHex(b);
    if (this.lastPulse && hex === this.lastPulse.hex && this.repeatOfLastTap(now)) return 0;
    this.lastPulse = { hex, at: now };
    this.lastTapAt = now;
    if (this.mapping.pressSignature) return hex === this.mapping.pressSignature ? 1 : 0;
    const per = Math.max(1, this.mapping.notifsPerClick ?? 1);
    this.pulses++;
    if (this.pulses >= per) {
      this.pulses = 0;
      return 1;
    }
    return 0;
  }
  private pendingBytes: Bytes = new Uint8Array(0);
  /**
   * Une notification peut contenir plusieurs trames, ou la fin d'une trame coupée en deux.
   * Chaque trame est comptée. Le morceau incomplet attend la notification suivante (32 octets max).
   */
  feedPacket(chunk: Bytes, now = Date.now()): number {
    const buf = concatBytes(this.pendingBytes, chunk);
    const { frames, rest } = splitNotifyPayload(buf, this.mapping.mode);
    this.pendingBytes = rest.length > 32 ? copyBytes(rest.subarray(rest.length - 32)) : rest;
    let n = 0;
    for (const f of frames) n += this.feed(f, now);
    return n;
  }
}

function concatBytes(a: Bytes, b: Bytes): Bytes {
  if (!a.length) return b;
  if (!b.length) return a;
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

/**
 * Découpe une notification : trames BSTWSH `AA 03 xx xx`, textes iQibla « Q07,0012,… »,
 * ou octets identiques répétés (bague delta). Un préfixe incomplet est rendu dans `rest`.
 */
const copyBytes = (b: Uint8Array): Bytes => new Uint8Array(b);

export function splitNotifyPayload(buf: Bytes, mode: 'absolute' | 'pulse'): { frames: Bytes[]; rest: Bytes } {
  const frames: Bytes[] = [];
  const empty = new Uint8Array(0);
  let i = 0;
  let structured = false;
  let rest: Bytes = empty;
  while (i < buf.length) {
    if (buf[i] === 0xaa && i + 1 < buf.length && buf[i + 1] === 0x03) {
      if (i + 4 > buf.length) {
        rest = copyBytes(buf.subarray(i));
        break;
      }
      if (buf[i + 2] === 0xaa && i + 3 < buf.length && buf[i + 3] === 0x03) {
        i++;
        continue;
      }
      frames.push(copyBytes(buf.subarray(i, i + 4)));
      i += 4;
      structured = true;
      continue;
    }
    if (buf[i] === 0xaa && i + 1 >= buf.length) {
      rest = copyBytes(buf.subarray(i));
      break;
    }
    if (buf[i] === 0x51) {
      const s = ascii(buf.subarray(i));
      if (/^Q\d{1,3},\d{1,6},/.test(s)) {
        const nxt = s.slice(1).search(/Q\d/);
        const len = nxt === -1 ? s.length : nxt + 1;
        frames.push(copyBytes(buf.subarray(i, i + len)));
        i += len;
        structured = true;
        continue;
      }
      if (/^Q[\d,]{0,8}$/.test(s)) {
        rest = copyBytes(buf.subarray(i));
        break;
      }
    }
    if (structured) {
      i++;
      continue;
    }
    break;
  }
  if (!structured) {
    if (rest.length) return { frames: [], rest };
    if (mode === 'pulse' && buf.length > 1 && buf.every((x) => x === buf[0])) {
      return { frames: Array.from(buf, (x) => Uint8Array.of(x)), rest: empty };
    }
    return { frames: buf.length ? [copyBytes(buf)] : [], rest: empty };
  }
  return { frames, rest };
}

/** Plafond de rattrapage (appuis hors connexion) : au-delà, on considère la valeur aberrante. */
export const SYNC_MAX = 100000;
/**
 * Appuis faits hors connexion : total actuel de l'appareil − dernier total mémorisé.
 * Si l'appareil a été remis à zéro entre-temps (valeur plus petite), seuls les appuis
 * depuis la remise à zéro sont ajoutés. Jamais de double comptage : delta 0 si identique.
 */
export function syncDelta(stored: number, current: number): number {
  const d = current >= stored ? current - stored : current;
  return d > SYNC_MAX ? 0 : d;
}

// ---------------------------------------------------------------- Détection automatique du champ compteur
export type CounterField = { offset: number; len: 1 | 2 | 3 | 4; endian: 'le' | 'be' } | { ascii: number };

/** Lit un champ compteur dans une trame. ascii = index du n-ième groupe de chiffres. */
export function readField(b: Bytes, f: CounterField): number | null {
  if ('ascii' in f) {
    const runs = ascii(b).match(/\d+/g);
    return runs && runs.length > f.ascii && runs[f.ascii].length <= 9 ? parseInt(runs[f.ascii], 10) : null;
  }
  if (b.length < f.offset + f.len) return null;
  let v = 0;
  for (let i = 0; i < f.len; i++) {
    const byte = f.endian === 'le' ? b[f.offset + f.len - 1 - i] : b[f.offset + i];
    v = v * 256 + byte;
  }
  return v;
}

/** Les valeurs augmentent-elles de 1 à chaque trame (une trame par appui) ? */
function stepsByOne(vals: (number | null)[]): boolean {
  if (vals.length < 2 || vals.some((v) => v == null)) return false;
  for (let k = 1; k < vals.length; k++) if ((vals[k] as number) - (vals[k - 1] as number) !== 1) return false;
  return true;
}

/**
 * Cherche dans une suite de trames (une par appui) le champ qui s'incrémente de 1 :
 * nombre ASCII d'abord (format texte), puis entier binaire de 1 à 4 octets, little puis big endian.
 * Ignore les champs constants ; préfère le champ le plus large qui contient la séquence.
 */
export function detectCounterField(frames: Bytes[]): CounterField | null {
  if (frames.length < 2) return null;
  const nAscii = Math.min(...frames.map((f) => (ascii(f).match(/\d+/g) ?? []).length));
  const printable = frames.every((f) => f.length > 0 && Array.from(f).every((x) => (x >= 32 && x < 127) || x === 10 || x === 13 || x === 0));
  if (printable) for (let i = 0; i < nAscii; i++) if (stepsByOne(frames.map((f) => readField(f, { ascii: i })))) return { ascii: i };
  const len = Math.min(...frames.map((f) => f.length));
  const zeroAt = (i: number) => i >= 0 && i < len && frames.every((f) => f[i] === 0);
  // 1) octet de poids faible qui s'incrémente de 1 ; on l'élargit aux octets voisins nuls (compteur 16/24/32 bits)
  for (let o = len - 1; o >= 0; o--) {
    if (!stepsByOne(frames.map((f) => f[o]))) continue;
    let be = 1;
    while (be < 4 && zeroAt(o - be)) be++;
    let le = 1;
    while (le < 4 && zeroAt(o + le)) le++;
    if (be >= le && be > 1) return { offset: o - be + 1, len: be as 1 | 2 | 3 | 4, endian: 'be' };
    if (le > 1) return { offset: o, len: le as 1 | 2 | 3 | 4, endian: 'le' };
    return { offset: o, len: 1, endian: 'le' };
  }
  // 2) la séquence franchit une frontière d'octet (ex. 255 → 256) : champ multi-octets
  for (const L of [2, 3, 4] as const) {
    for (const endian of ['le', 'be'] as const) {
      for (let o = 0; o + L <= len; o++) {
        const f: CounterField = { offset: o, len: L, endian };
        const vals = frames.map((x) => readField(x, f));
        if (stepsByOne(vals) && (vals[0] as number) < 2 ** 24) return f;
      }
    }
  }
  return null;
}
export function fieldLabel(f: CounterField | undefined): string {
  if (!f) return '';
  return 'ascii' in f ? `nombre texte n° ${f.ascii + 1}` : `${f.len} octet${f.len > 1 ? 's' : ''} à la position ${f.offset}${f.len > 1 ? (f.endian === 'le' ? ' (little-endian)' : ' (big-endian)') : ''}`;
}

// ---------------------------------------------------------------- Reconnaissance au scan
/** Motifs de nom fréquents des compteurs de dhikr, anneaux et tasbih électroniques (indice, pas une garantie). */
/**
 * Noms de compteurs de dhikr. Resserré en P4 : « ring » et « clicker » seuls retirés (bagues connectées, sonnettes,
 * télécommandes quelconques) — une bague de dhikr porte presque toujours zikr/tasbih/zkr/BW… dans son nom.
 */
export const COUNTER_NAME_RE = /tasbi|tasbe|tesbi|tesbe|zikr|zkr|dhikr|thikr|zekr|subha|misbaha|masbaha|iqibla|qibla|bstwsh|counter|compteur|tally|noor|jood|^bw[-_ ]?\w|سبحة|مسبحة|تسبيح/i;
/** Services de profils connus (documentés) et services génériques fréquents sur ces accessoires. */
export function likelyCounter(name: string | null | undefined, services: string[] = []): { likely: boolean; reason: string | null } {
  const n = (name ?? '').trim();
  if (n && COUNTER_NAME_RE.test(n)) return { likely: true, reason: 'nom' };
  const svc = services.map(normUuid);
  if (svc.some((u) => u === normUuid('ae30'))) return { likely: true, reason: 'service BSTWSH (0xAE30)' };
  if (svc.some((u) => u === ZKR_R1_SERVICE)) return { likely: true, reason: 'service non publié' };
  if (svc.some((u) => u === STD.hid)) return { likely: true, reason: 'télécommande / clavier (HID)' };
  return { likely: false, reason: null };
}

// ---------------------------------------------------------------- Mode apprentissage
export type LearnSample = { service: string; characteristic: string; bytes: Bytes };
export type LearnResult = { ok: true; mapping: Mapping; confidence: 'haute' | 'moyenne'; detail: string } | { ok: false; reason: string };

/**
 * Analyse les trames reçues pendant que l'utilisateur appuyait `presses` fois.
 * Choisit la caractéristique dont le nombre de trames vaut N (1/appui) ou 2N (appui + relâchement).
 */
export function analyzeLearn(samples: LearnSample[], presses: number, parse: (b: Bytes) => Parsed = parseGeneric): LearnResult {
  if (presses < 2) return { ok: false, reason: 'Appuyez au moins 2 fois.' };
  const groups = new Map<string, LearnSample[]>();
  for (const s of samples) {
    if (isIgnoredChar(s.characteristic)) continue;
    const k = normUuid(s.service) + '|' + normUuid(s.characteristic);
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  if (groups.size === 0) return { ok: false, reason: 'Aucun signal reçu : l’appareil n’envoie rien par notification BLE (essayez le mode clavier).' };
  type Cand = { key: string; frames: Bytes[]; score: number };
  const cands: Cand[] = [];
  for (const [key, list] of groups) {
    const frames = list.map((l) => l.bytes);
    const c = frames.length;
    const decoded = frames.map(parse).filter((p): p is { kind: 'absolute'; value: number } => !!p && p.kind === 'absolute');
    let score = 0;
    if (decoded.length === c && c > 0) {
      const span = decoded[c - 1].value - decoded[0].value;
      if (span === presses - 1 || span === presses) score = 100;
    }
    if (!score && c === presses) score = detectCounterField(frames) ? 90 : 80;
    if (!score && c === presses * 2) score = 70;
    if (!score && Math.abs(c - presses) <= 1) score = 40;
    if (score) cands.push({ key, frames, score });
  }
  cands.sort((a, b) => b.score - a.score);
  const best = cands[0];
  if (!best) {
    const counts = [...groups.entries()].map(([k, v]) => `${shortUuid(k.split('|')[1])}: ${v.length}`).join(', ');
    return { ok: false, reason: `Aucune caractéristique ne correspond à ${presses} appuis (${counts}). Réessayez en appuyant lentement.` };
  }
  const [service, characteristic] = best.key.split('|');
  const tie = cands.length > 1 && cands[1].score === best.score;
  const confidence = best.score >= 80 && !tie ? 'haute' : 'moyenne';
  const base = { service, characteristic, learnedAt: new Date().toISOString() };
  if (best.score === 100) return { ok: true, confidence, mapping: { ...base, mode: 'absolute', byteIndex: -1 }, detail: 'Compteur absolu reconnu (format connu).' };
  if (best.score === 90) {
    const field = detectCounterField(best.frames)!;
    return { ok: true, confidence, mapping: { ...base, mode: 'absolute', field }, detail: `Compteur absolu détecté (${fieldLabel(field)}).` };
  }
  if (best.score === 70) {
    const hex = best.frames.map(toHex);
    const even = hex.filter((_, i) => i % 2 === 0);
    const odd = hex.filter((_, i) => i % 2 === 1);
    const alt = even.every((h) => h === even[0]) && odd.every((h) => h === odd[0]) && even[0] !== odd[0];
    return alt
      ? { ok: true, confidence, mapping: { ...base, mode: 'pulse', pressSignature: even[0] }, detail: 'Appui + relâchement détectés : seul l’appui est compté.' }
      : { ok: true, confidence: 'moyenne', mapping: { ...base, mode: 'pulse', notifsPerClick: 2 }, detail: '2 signaux par appui.' };
  }
  return { ok: true, confidence, mapping: { ...base, mode: 'pulse', notifsPerClick: 1 }, detail: '1 signal par appui.' };
}

// ---------------------------------------------------------------- Clavier HID (anneaux télécommande)
/** Touches envoyées par les anneaux-télécommandes / cliqueurs Bluetooth appairés comme clavier. */
export const DEFAULT_HID_KEYS = ['Enter', ' ', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'PageDown', 'PageUp', 'AudioVolumeUp', 'AudioVolumeDown', 'VolumeUp', 'VolumeDown', 'MediaPlayPause', 'MediaTrackNext'];
/**
 * Le clavier ne compte pas tout seul. Sur le web, Espace et les flèches sinon bloquent
 * le défilement et les boutons. L’utilisateur l’active dans l’écran du compteur.
 */
export const HID_ON_BY_DEFAULT = false;
export function keyLabel(k: string): string {
  const m: Record<string, string> = { ' ': 'Espace', Enter: 'Entrée', ArrowRight: 'Flèche droite', ArrowLeft: 'Flèche gauche', ArrowUp: 'Flèche haut', ArrowDown: 'Flèche bas', PageDown: 'Page suivante', PageUp: 'Page précédente', AudioVolumeUp: 'Volume +', AudioVolumeDown: 'Volume −', VolumeUp: 'Volume +', VolumeDown: 'Volume −', MediaPlayPause: 'Lecture/Pause', MediaTrackNext: 'Piste suivante' };
  return m[k] ?? k;
}
export type KeyLike = { key: string; repeat?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; targetIsEditable?: boolean };
export function isCounterKey(e: KeyLike, keys: string[]): boolean {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.targetIsEditable) return false;
  return keys.includes(e.key);
}

// ---------------------------------------------------------------- Reconnexion
export const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 15000, 30000];
export function reconnectDelay(attempt: number): number | null {
  return attempt < RECONNECT_DELAYS_MS.length ? RECONNECT_DELAYS_MS[attempt] : null;
}

// ---------------------------------------------------------------- Reconnexion automatique (appareils mémorisés)
/** Délais entre deux cycles de recherche : croissants puis plafonnés à 60 s, sans jamais abandonner. */
export const KEEPER_DELAYS_MS = [2000, 5000, 10000, 20000, 30000, 60000];
export function keeperDelay(attempt: number): number {
  return KEEPER_DELAYS_MS[Math.max(0, Math.min(attempt, KEEPER_DELAYS_MS.length - 1))];
}
/** Après ce nombre de cycles infructueux au premier plan (≈ 30 min), la cadence ralentit (batterie). */
export const KEEPER_SLOW_AFTER = 33;
export const KEEPER_SLOW_MS = 120000;
/**
 * Plan d'un cycle de reconnexion automatique (pur, testé) — économe en batterie (audit M1) :
 * - delay : attente avant ce cycle (60 s max pendant ≈ 30 min, puis 2 min) ;
 * - scan : recherche active (scan radio de 8 s) par nom/service seulement aux cycles 0, 2, puis 1 sur 10 —
 *   les autres cycles ne font qu'une connexion directe par identifiant (iOS : sans scan) ;
 * - wait : iOS, un seul appareil mémorisé, après un premier cycle raté → demande de connexion « en attente »
 *   CoreBluetooth (aucun scan, aucune minuterie : connexion dès le retour à portée).
 */
export type ReconnectEvent = 'launch' | 'foreground' | 'background' | 'link-loss' | 'bluetooth-on' | 'bluetooth-off' | 'ios-restore';
export type ReconnectAction = 'search-now' | 'wait-system' | 'pause' | 'idle';
/**
 * Décision de reconnexion pour un appareil mémorisé (pur, testé).
 * - search-now : cycle immédiat au premier plan (connexion par identifiant, scan radio seulement selon keeperPlan).
 * - wait-system : app en arrière-plan ou Bluetooth revenu pendant que l'app est suspendue. Pas de scan.
 *   iOS : demande en attente CoreBluetooth, qui exige le mode d'arrière-plan bluetooth-central
 *   (plugin react-native-ble-plx, modes: ['central']) et restoreStateIdentifier. Android : autoConnect.
 * - pause : radio éteinte ; on reprend sur bluetooth-on.
 * - idle : rien à faire (déjà lié, ou aucun appareil mémorisé).
 * ios-restore réveille l'app : on reprend tout de suite, y compris si iOS a déjà rouvert le lien.
 */
/**
 * Réarmer les notifications alors que le lien semble encore là.
 * iOS garde souvent la connexion GATT au verrouillage ou au retour au premier plan,
 * mais l’abonnement « notify » (react-native-ble-plx) ne délivre plus rien.
 * Une perte d’abonnement ou une restauration iOS réarme tout de suite.
 * Un simple retour au premier plan attend REARM_MIN_MS pour ne pas couper un abonnement tout neuf.
 */
export const REARM_MIN_MS = 800;
export function shouldRearmNotify(event: 'foreground' | 'subscription-lost' | 'ios-restore', opts: { linked: boolean; armedAgoMs: number }): boolean {
  if (!opts.linked) return false;
  if (event === 'subscription-lost' || event === 'ios-restore') return true;
  return opts.armedAgoMs >= REARM_MIN_MS;
}

/**
 * Curseur absolu à enregistrer avec l’appui, ou rien.
 * Une impulsion (valeur fixe ou trame sans total) ne doit pas porter la valeur déjà mémorisée :
 * le journal la rejetterait comme doublon, et le chiffre affiché ne bougerait pas.
 */
export function clickCursor(
  mode: 'absolute' | 'pulse' | undefined,
  lastEvent: 'attente' | 'confirmé' | 'parasite' | 'doublon' | 'impulsion' | null,
  deviceId: string | null | undefined,
  lastValue: number | null,
): { id: string; value: number } | undefined {
  if (lastEvent === 'impulsion') return undefined;
  if (mode !== 'absolute' || lastValue == null || !deviceId) return undefined;
  return { id: deviceId, value: lastValue };
}

/** Où un appui a été écrit : le zikr ouvert à l’écran, et le compte avant / après. */
export type FrameDest = { zikrId: string; session: string; before: number; after: number };

/** Ligne du journal de la bague : chaque trame est soit appliquée au compteur, soit écartée avec la raison. */
export function frameOutcome(char: string, hex: string, applied: number, reason: string, dest?: FrameDest | null): string {
  const base = applied > 0 ? `${char} ${hex} → appliqué +${applied} (${reason})` : `${char} ${hex} → écarté (${reason})`;
  if (!dest) return base;
  return `${base} · zikr ${dest.zikrId} · séance ${dest.session} · ${dest.before} → ${dest.after}`;
}

export function reconnectDecision(event: ReconnectEvent, opts: { remembered: boolean; linked: boolean; background: boolean }): ReconnectAction {
  if (event === 'bluetooth-off') return opts.linked ? 'idle' : 'pause';
  if (!opts.remembered) return 'idle';
  if (event === 'ios-restore') return opts.linked ? 'idle' : 'search-now';
  if (opts.linked && event !== 'link-loss') return 'idle';
  if (event === 'background' || opts.background) return 'wait-system';
  return 'search-now';
}

export function keeperPlan(attempt: number, opts: { ios?: boolean; devices?: number; scanBlocked?: boolean } = {}): { delay: number; scan: boolean; wait: boolean } {
  const a = Math.max(0, Math.floor(attempt));
  const delay = a >= KEEPER_SLOW_AFTER ? KEEPER_SLOW_MS : keeperDelay(a);
  const scan = !opts.scanBlocked && (a === 0 || a === 2 || a % 10 === 0);
  const wait = !!opts.ios && (opts.devices ?? 1) === 1 && a >= 1;
  return { delay, scan, wait };
}

/** Délais des nouvelles tentatives d'une connexion manuelle (1re connexion fiable malgré les erreurs passagères). */
export const CONNECT_RETRY_DELAYS_MS = [600, 1500];
/**
 * Erreur de connexion passagère (à retenter aussitôt) : délai dépassé, échec de connexion, déconnexion pendant
 * la découverte, GATT 133/8/22/62 d'Android… Jamais : annulation, Bluetooth éteint, autorisation, localisation.
 */
export function isRetryableConnectError(e: unknown): boolean {
  const o = (e && typeof e === 'object' ? e : {}) as { errorCode?: number; androidErrorCode?: number | null; message?: string; reason?: string | null };
  const code = o.errorCode;
  if (code === 2 || code === 101 || code === 102 || (code != null && code >= 600)) return false;
  if (code === 3 || code === 200 || code === 201 || code === 205 || code === 300) return true;
  if (o.androidErrorCode != null && [8, 19, 22, 62, 133, 147].includes(o.androidErrorCode)) return true;
  const msg = `${o.message ?? ''} ${o.reason ?? ''}`.toLowerCase();
  return /\b133\b|gatt|timed out|timeout|délai dépassé|connection failed|was disconnected/.test(msg);
}
/** Prochain délai de nouvelle tentative (null = abandon et message à l'utilisateur). */
export function connectRetryDelay(e: unknown, attempt: number): number | null {
  if (!isRetryableConnectError(e)) return null;
  return attempt < CONNECT_RETRY_DELAYS_MS.length ? CONNECT_RETRY_DELAYS_MS[attempt] : null;
}

/** Services trop génériques pour identifier un appareil (GAP, GATT, infos appareil, batterie, HID). */
const IDENTITY_NEUTRAL_SERVICES = ['1800', '1801', '180a', '180f', '1812'].map((s) => normUuid(s));
export type KnownLike = { id: string; name: string | null; services?: string[] };
/**
 * Associe un appareil vu en scan à un appareil mémorisé : d'abord par identifiant, sinon par nom exact
 * (l'identifiant peut changer après une réinitialisation), sinon — appareil sans nom uniquement — par service spécifique.
 */
export function matchKnown(
  r: { id: string; name: string | null; services?: string[] },
  known: KnownLike[],
  /** Identifiants refusés par l'utilisateur (« ce n'est pas mon compteur ») : jamais proposés à nouveau. */
  ignored: readonly string[] = [],
): { device: KnownLike; by: 'id' | 'nom' | 'service' } | null {
  const byId = known.find((k) => k.id === r.id);
  if (byId) return { device: byId, by: 'id' };
  if (ignored.includes(r.id)) return null;
  const name = r.name?.trim();
  if (name) {
    const byName = known.find((k) => k.name && k.name.trim() === name);
    if (byName) return { device: byName, by: 'nom' };
  }
  const rs = (r.services ?? []).map((s) => normUuid(s)).filter((s) => !IDENTITY_NEUTRAL_SERVICES.includes(s));
  if (rs.length) {
    const bySvc = known.find((k) => !k.name && (k.services ?? []).some((s) => rs.includes(normUuid(s))));
    if (bySvc) return { device: bySvc, by: 'service' };
  }
  return null;
}

/**
 * Connexion automatique autorisée sans demander ? Uniquement par identifiant (audit H8) : un nom comme « BW-Ring »
 * ou un service est partagé par tous les exemplaires du même modèle — la bague d'un voisin à la mosquée ne doit
 * jamais être adoptée en silence (ses appuis s'ajouteraient à votre compte). Nom/service → confirmation de l'utilisateur.
 */
export function autoConnectAllowed(m: { by: 'id' | 'nom' | 'service' } | null): boolean {
  return m?.by === 'id';
}

// ---------------------------------------------------------------- Liste autorisée (P4) : compteurs de dhikr et écouteurs uniquement
/**
 * Service brouillon (docs/architecture.md §3.1). Aucune caractéristique n’est publiée :
 * ne pas en inventer. La lecture de ce service échoue avec un message, sans bloquer le compteur.
 */
export const ZKR_R1_SERVICE = 'a5480100-5630-4ce8-b243-aab253eadd56';
/** Caractéristiques notify réellement publiées pour ce service. Vide tant que le firmware ne les donne pas. */
export const PUBLISHED_ZKR_NOTIFY_UUIDS: readonly string[] = [];

export function isDraftCounterService(service: string): boolean {
  return normUuid(service) === ZKR_R1_SERVICE;
}

/**
 * Lecture impossible ? `hid` : clavier système, pas de notification utile.
 * `draft` : seul le service brouillon est là, sans caractéristique publiée.
 * `null` : une autre caractéristique notify peut être lue (BSTWSH, générique…).
 */
export function counterReadBlock(chars: { service: string; uuid: string; notify?: boolean }[]): 'hid' | 'draft' | null {
  const readable = chars.filter((c) => c.notify && !isIgnoredChar(c.uuid) && normUuid(c.service) !== STD.hid && !isDraftCounterService(c.service));
  if (readable.length) return null;
  if (gattIsHidOnly(chars.filter((c) => !isDraftCounterService(c.service)))) return 'hid';
  if (chars.some((c) => isDraftCounterService(c.service)) && PUBLISHED_ZKR_NOTIFY_UUIDS.length === 0) return 'draft';
  return null;
}
/** Services qui identifient un compteur de dhikr pris en charge. */
export const COUNTER_SERVICES = [normUuid('ae30'), ZKR_R1_SERVICE];
/** Préfixes de nom pour le sélecteur Web Bluetooth (sensible à la casse, pas d'expression régulière possible). */
export const COUNTER_NAME_PREFIXES = ['BW', 'ZKR', 'Zkr', 'zkr', 'Tasbih', 'TASBIH', 'tasbih', 'Tesbih', 'Subha', 'Smart Tasbih', 'Digital Tasbih', 'Zikr', 'ZIKR', 'zikr', 'Dhikr', 'iQIBLA', 'IQIBLA', 'iQibla', 'Noor', 'NOOR', 'Jood', 'Misbaha', 'BSTWSH', 'سبحة', 'مسبحة', 'تسبيح'];
/**
 * Services audio Bluetooth LE (LE Audio, Bluetooth SIG) : Volume Control 0x1844, Microphone Control 0x184D,
 * Audio Stream Control 0x184E, Broadcast Audio Scan 0x184F, Published Audio Capabilities 0x1850,
 * Common Audio 0x1853, Hearing Access 0x1854 (appareils auditifs) ; Google Fast Pair 0xFE2C (écouteurs Android).
 */
export const AUDIO_SERVICES = ['1844', '184d', '184e', '184f', '1850', '1853', '1854', 'fe2c'].map((x) => normUuid(x));
/**
 * Catégories d'apparence GAP (Bluetooth SIG Assigned Numbers, apparence >> 6) : 0x021 Audio Sink (0x0840–0x087F),
 * 0x025 Wearable Audio Device (0x0940–0x097F : 0x0941 écouteur, 0x0942 casque-micro, 0x0943 casque, 0x0944 tour de cou),
 * 0x029 Hearing Aid (0x0A40–0x0A7F).
 */
export const AUDIO_APPEARANCE_CATEGORIES = [0x021, 0x025, 0x029];
/** Nom typique d'écouteurs (repli quand l'apparence n'est pas exposée, ex. iOS). */
export const AUDIO_NAME_RE = /airpods|earbuds?|\bbuds\b|galaxy buds|pixel buds|headphones?|headset|écouteurs?|casque|\bbeats\b|wh-1000|wf-1000|jabra|bose (qc|quietcomfort)|soundcore|freebuds|nothing ear/i;
export const APPLE_COMPANY_ID = 0x004c;

export type AdvInfo = { appearance: number | null; services16: string[]; manufacturer: { id: number; data: Bytes } | null };
/**
 * Décode un enregistrement d'annonce BLE brut (structures AD longueur/type/valeur — Android rawScanRecord) :
 * apparence (0x19), UUID 16 bits (0x02/0x03, service data 0x16) et données fabricant (0xFF). Tolère les trames tronquées.
 */
export function parseAdvertising(raw: Bytes): AdvInfo {
  const out: AdvInfo = { appearance: null, services16: [], manufacturer: null };
  let i = 0;
  while (i < raw.length) {
    const len = raw[i];
    if (!len || i + 1 + len > raw.length) break;
    const type = raw[i + 1];
    const v = raw.subarray(i + 2, i + 1 + len);
    if (type === 0x19 && v.length >= 2) out.appearance = v[0] | (v[1] << 8);
    else if ((type === 0x02 || type === 0x03) && v.length >= 2) for (let k = 0; k + 1 < v.length; k += 2) out.services16.push(normUuid((v[k] | (v[k + 1] << 8)).toString(16).padStart(4, '0')));
    else if (type === 0x16 && v.length >= 2) out.services16.push(normUuid((v[0] | (v[1] << 8)).toString(16).padStart(4, '0')));
    else if (type === 0xff && v.length >= 2 && !out.manufacturer) out.manufacturer = { id: v[0] | (v[1] << 8), data: v.subarray(2) };
    i += 1 + len;
  }
  return out;
}

export type DeviceKind = 'counter' | 'maybe' | 'audio' | 'other';
export type AdvLike = { name: string | null; services?: string[]; appearance?: number | null; manufacturerId?: number | null; manufacturerData?: Bytes | null };
/**
 * Noms trop vagues pour affirmer « compteur », mais trop fréquents sur une bague pour la cacher :
 * pas de nom, « BLE », « Ring », « iRing », « Smart », un code modèle.
 */
export const GENERIC_RING_RE = /^(ble|ring|iring|smart|smart ring|ble ring)$/i;
export const MODEL_CODE_RE = /^[A-Za-z]{1,4}[-_ ]?\d{1,4}[A-Za-z]?$/;
/** Montre, bande, enceinte, téléphone : ne pas les proposer comme bague. */
export const NON_RING_RE = /iphone|ipad|macbook|apple ?watch|\bgalaxy\b(?! buds)|\bpixel\b(?! buds)|android|television|\btv\b|speaker|printer|fitbit|garmin|laptop|\bpc\b|windows|xbox|playstation|nintendo|carplay|mi band|smart band|flip \d|jbl /i;
/** Services à demander à iOS pour les périphériques déjà connectés au système (absents du scan). */
export const RECALL_SERVICES = [STD.hid, STD.battery, normUuid('ffe0'), normUuid('fff0'), normUuid('ae30'), ZKR_R1_SERVICE];

/**
 * Classe un appareil vu en scan.
 * « counter » : compteur de dhikr reconnu. « maybe » : bague possible, montrée pour un essai, jamais connectée toute seule.
 * « audio » : écouteurs. « other » : masqué, avec la raison dans `reason` (journal).
 * Le compteur l'emporte sur l'audio.
 */
export function classifyDevice(a: AdvLike): { kind: DeviceKind; reason: string } {
  const name = (a.name ?? '').trim();
  const svc = (a.services ?? []).map((u) => normUuid(u));
  const has = (u: string) => svc.includes(normUuid(u));
  if (svc.includes(ZKR_R1_SERVICE)) return { kind: 'counter', reason: 'compteur : service non publié' };
  if (has('ae30')) return { kind: 'counter', reason: 'service BSTWSH (0xAE30)' };
  if (name && COUNTER_NAME_RE.test(name) && !AUDIO_NAME_RE.test(name)) return { kind: 'counter', reason: 'nom de compteur de dhikr' };
  if (a.appearance != null && AUDIO_APPEARANCE_CATEGORIES.includes(a.appearance >> 6)) return { kind: 'audio', reason: `apparence audio 0x${a.appearance.toString(16).padStart(4, '0')}` };
  if (svc.some((u) => AUDIO_SERVICES.includes(u))) return { kind: 'audio', reason: 'service audio Bluetooth LE' };
  // AirPods / Beats : annonce Apple « proximity pairing » (type 0x07) dans les données fabricant
  if (a.manufacturerId === APPLE_COMPANY_ID && a.manufacturerData && a.manufacturerData[0] === 0x07) return { kind: 'audio', reason: 'écouteurs Apple (AirPods / Beats)' };
  if (name && AUDIO_NAME_RE.test(name)) return { kind: 'audio', reason: 'nom d’écouteurs' };
  if (a.manufacturerId === APPLE_COMPANY_ID) return { kind: 'other', reason: 'écarté : annonce Apple (pas un compteur)' };
  if (name && NON_RING_RE.test(name)) return { kind: 'other', reason: 'écarté : nom d’un autre appareil' };
  if (has('1812') || (a.appearance != null && (a.appearance >> 6) === 0x0f)) return { kind: 'maybe', reason: 'peut-être un compteur : HID (0x1812) ou clavier' };
  if (has('ffe0') || has('fff0')) return { kind: 'maybe', reason: 'peut-être un compteur : service fabricant FFE0/FFF0' };
  if (name && (GENERIC_RING_RE.test(name) || /\bring\b/i.test(name) || MODEL_CODE_RE.test(name))) return { kind: 'maybe', reason: 'peut-être un compteur : nom générique' };
  if (a.appearance != null && (a.appearance >> 6) === 0x03) return { kind: 'other', reason: 'écarté : apparence montre' };
  if (!name) return { kind: 'maybe', reason: has('180f') || a.manufacturerId != null ? 'peut-être un compteur : sans nom, batterie ou données fabricant' : 'peut-être un compteur : sans nom' };
  return { kind: 'other', reason: 'écarté : aucune marque de compteur' };
}
/**
 * Visible dans la liste ? Compteurs, bagues possibles et écouteurs, plus les appareils déjà associés.
 * showAll : uniquement depuis l'écran Diagnostic (dépannage).
 */
export function isDeviceVisible(kind: DeviceKind, opts: { known?: boolean; showAll?: boolean } = {}): boolean {
  return !!opts.showAll || !!opts.known || kind !== 'other';
}
/** Connexion de comptage possible ? Jamais pour des écouteurs. Une bague « possible » s’essaie à la main, pas toute seule. */
export function isCounterConnectable(kind: DeviceKind, opts: { known?: boolean; showAll?: boolean } = {}): boolean {
  if (kind === 'audio') return false;
  return kind === 'counter' || kind === 'maybe' || !!opts.known || !!opts.showAll;
}

/** GATT sans notification utilisable, mais avec le service HID : clavier système, pas un compteur lisible. */
export function gattIsHidOnly(chars: { service: string; uuid: string; notify?: boolean }[]): boolean {
  const useful = chars.filter((c) => c.notify && !isIgnoredChar(c.uuid) && normUuid(c.service) !== STD.hid);
  if (useful.length) return false;
  return chars.some((c) => normUuid(c.service) === STD.hid);
}

/** Une ligne de journal : tout appareil vu, y compris ceux qui restent masqués, avec la raison. */
export function discoveryLine(a: { id: string; name: string | null; rssi: number | null; services?: string[]; manufacturerId?: number | null; manufacturerData?: Bytes | null }, cl: { kind: DeviceKind; reason: string }): string {
  const svc = (a.services ?? []).map((u) => shortUuid(u)).join(',') || '—';
  const mfr = a.manufacturerId != null ? ` mfr 0x${a.manufacturerId.toString(16).padStart(4, '0')}` : '';
  const bytes = a.manufacturerData && a.manufacturerData.length ? ` [${[...a.manufacturerData].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join(' ')}]` : '';
  const shown = cl.kind === 'other' ? 'masqué' : 'affiché';
  return `${a.name ?? '(sans nom)'} · ${a.id} · RSSI ${a.rssi ?? '?'} · services ${svc}${mfr}${bytes} · ${cl.kind} · ${shown} · ${cl.reason}`;
}
