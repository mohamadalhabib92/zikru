/**
 * Zikru Premium — logique pure (aucun StoreKit, aucun réseau).
 * Deux produits : abonnement d’un an, ou achat unique à vie.
 * Le prix n’est jamais écrit ici : il vient du store.
 *
 * L’app n’a pas encore été vendue. On réutilise le même identifiant à vie :
 * un achat sandbox ou TestFlight de ce produit reste ouvert, sans migration.
 *
 * Antériorité : au premier passage de cette version, les zikrs et groupes
 * déjà créés débloquent Premium sur l’appareil. On n’efface ni ne
 * réécrit ces données. On ajoute seulement un enregistrement local.
 * Les zikrs déjà présents restent modifiables même sans cet enregistrement.
 */

/** Identifiants App Store et Play. Lettres, chiffres, underscores et points seulement. Le bundle iOS reste com.vibecode.zikru-76mpdv. */
export const PREMIUM_LIFETIME_ID = 'ch.mohamadba.zikru.premium.lifetime';
export const PREMIUM_ANNUAL_ID = 'ch.mohamadba.zikru.premium.annual';
/** Nom historique : le produit à vie. Les acheteurs déjà enregistrés s’y reconnaissent. */
export const PREMIUM_PRODUCT_ID = PREMIUM_LIFETIME_ID;
export const PREMIUM_PRODUCT_IDS = [PREMIUM_ANNUAL_ID, PREMIUM_LIFETIME_ID] as const;
/** Réglages d’abonnement Apple. N’ouvre pas un paiement. */
export const MANAGE_SUBSCRIPTION_URL = 'https://apps.apple.com/account/subscriptions';

export type PremiumKind = 'lifetime' | 'annual';

/** Groupe local livré avec l’app. Il ne compte pas comme une création de l’utilisateur. */
export const SEEDED_LOCAL_GROUP_ID = 'g-allahu-akbar';

export type StorePlatform = 'ios' | 'android';

export type PremiumStore = {
  productId: typeof PREMIUM_LIFETIME_ID | typeof PREMIUM_ANNUAL_ID;
  transactionId: string;
  platform: StorePlatform;
  verifiedAt: number;
  kind: PremiumKind;
  /** Fin de l’année payée (ms). Null pour un achat à vie. */
  expiresAt: number | null;
  /** Apple laisse l’accès ouvert pendant un problème de paiement. */
  inGrace: boolean;
  /** Apple retente le paiement. L’accès reste ouvert. */
  billingRetry: boolean;
};

export type PremiumRecord = {
  v: 1;
  /** Horodatage du premier constat local. Une fois posé, on ne recompte pas les créations suivantes. */
  decidedAt: string | null;
  /** L’utilisateur avait déjà créé un zikr ou un groupe avant ce constat (ou un groupe serveur plus tard). */
  grandfather: boolean;
  zikrIds: string[];
  localGroupIds: string[];
  store: PremiumStore | null;
};

export type StoreCheck = {
  online: boolean;
  /** true = détenu, false = le store a répondu et aucun produit actif n’y est, null = inconnu (hors ligne, attente, erreur). */
  owned: boolean | null;
  transactionId?: string | null;
  platform: StorePlatform;
  now: number;
  /** Absent : un achat confirmé est traité comme le produit à vie (anciens appels). */
  productId?: typeof PREMIUM_LIFETIME_ID | typeof PREMIUM_ANNUAL_ID | null;
  expiresAt?: number | null;
  inGrace?: boolean;
  billingRetry?: boolean;
};

export type PurchasePhase = 'idle' | 'pending' | 'cancelled' | 'failed' | 'offline' | 'success';

export type StoreListener = {
  onCheck: (check: StoreCheck) => void;
  onCode: (code: string | null) => void;
};

export function emptyPremiumRecord(): PremiumRecord {
  return { v: 1, decidedAt: null, grandfather: false, zikrIds: [], localGroupIds: [], store: null };
}

const idsOf = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 80) : [];

/** Cache illisible → enregistrement vide (pas de droit inventé). */
export function parsePremiumRecord(raw: unknown): PremiumRecord {
  if (!raw || typeof raw !== 'object') return emptyPremiumRecord();
  const r = raw as Record<string, unknown>;
  let store: PremiumStore | null = null;
  if (r.store && typeof r.store === 'object') {
    const s = r.store as Record<string, unknown>;
    const kind = productKind(typeof s.productId === 'string' ? s.productId : '');
    if (
      kind &&
      typeof s.transactionId === 'string' &&
      s.transactionId.length > 0 &&
      (s.platform === 'ios' || s.platform === 'android')
    ) {
      store = {
        productId: kind === 'lifetime' ? PREMIUM_LIFETIME_ID : PREMIUM_ANNUAL_ID,
        transactionId: s.transactionId,
        platform: s.platform,
        verifiedAt: typeof s.verifiedAt === 'number' && Number.isFinite(s.verifiedAt) ? s.verifiedAt : 0,
        kind: s.kind === 'annual' || s.kind === 'lifetime' ? s.kind : kind,
        expiresAt: kind === 'lifetime' ? null : typeof s.expiresAt === 'number' && Number.isFinite(s.expiresAt) ? s.expiresAt : null,
        inGrace: kind === 'annual' && s.inGrace === true,
        billingRetry: kind === 'annual' && s.billingRetry === true,
      };
    }
  }
  return {
    v: 1,
    decidedAt: typeof r.decidedAt === 'string' && r.decidedAt ? r.decidedAt : null,
    grandfather: r.grandfather === true,
    zikrIds: idsOf(r.zikrIds),
    localGroupIds: idsOf(r.localGroupIds),
    store,
  };
}

export function isUserCreatedLocalGroup(g: { id: string; createdAt?: number }): boolean {
  if (g.id === SEEDED_LOCAL_GROUP_ID && !(typeof g.createdAt === 'number' && g.createdAt > 0)) return false;
  return g.id !== SEEDED_LOCAL_GROUP_ID || (typeof g.createdAt === 'number' && g.createdAt > 0);
}

export function productKind(id: string): PremiumKind | null {
  if (id === PREMIUM_LIFETIME_ID) return 'lifetime';
  if (id === PREMIUM_ANNUAL_ID) return 'annual';
  return null;
}

/**
 * Année ouverte si la date de fin est dans le futur, si Apple est en grâce
 * ou retente le paiement, ou si l’achat est confirmé mais sans date encore
 * (reçu sandbox / TestFlight incomplet). Une date passée ferme l’accès.
 */
export function annualGrantsAccess(s: Pick<PremiumStore, 'expiresAt' | 'inGrace' | 'billingRetry'>, now: number): boolean {
  if (s.inGrace || s.billingRetry) return true;
  if (s.expiresAt == null) return true;
  return s.expiresAt > now;
}

/** À vie : toujours. Annuel : tant que la période, la grâce ou la nouvelle tentative tient. */
export function storeGrants(s: PremiumStore | null, now: number): boolean {
  if (!s || s.transactionId.length === 0) return false;
  if (s.kind === 'lifetime' || s.productId === PREMIUM_LIFETIME_ID) return true;
  if (s.kind === 'annual' || s.productId === PREMIUM_ANNUAL_ID) return annualGrantsAccess(s, now);
  return false;
}

export function hasStorePremium(r: PremiumRecord | null, now = Date.now()): boolean {
  return storeGrants(r?.store ?? null, now);
}

/** Premium si antériorité, achat à vie, ou abonnement encore ouvert. */
export function isPremiumActive(r: PremiumRecord | null, now = Date.now()): boolean {
  return !!r && (r.grandfather || storeGrants(r.store, now));
}

/** Appel, leçon partagée : chaque personne doit avoir ce même droit. */
export function callPremiumOk(r: PremiumRecord | null, now = Date.now()): boolean {
  return isPremiumActive(r, now);
}

/** Instantané pour la montre, la télé et le Mac. Le groupe d’apps n’est pas recréé ici. */
export function premiumShareFlag(r: PremiumRecord | null, now = Date.now()): boolean {
  return isPremiumActive(r, now);
}

/** Créer un zikr ou un groupe. Tant que le constat n’est pas fait, on refuse (on ne grand-père pas une création de cette session). */
export function canCreatePremiumContent(r: PremiumRecord | null, ready: boolean): boolean {
  return ready && isPremiumActive(r);
}

/**
 * Un zikr déjà dans la liste reste modifiable. Le verrou ne porte que sur la création.
 * On ne retire jamais une composition existante.
 */
export function canEditExistingZikr(existingIds: readonly string[], id: string): boolean {
  return existingIds.includes(id);
}

/**
 * Premier constat local. S’il est déjà fait, on ne relit pas la liste :
 * un zikr créé après ne devient pas une antériorité.
 */
export function observeLocalPremium(
  prev: PremiumRecord,
  obs: { now: string; zikrIds: string[]; localGroupIds: string[] },
): PremiumRecord {
  if (prev.decidedAt) return prev;
  const zikrIds = idsOf(obs.zikrIds);
  const localGroupIds = idsOf(obs.localGroupIds);
  const grant = zikrIds.length > 0 || localGroupIds.length > 0;
  return {
    ...prev,
    decidedAt: obs.now,
    grandfather: prev.grandfather || grant,
    zikrIds,
    localGroupIds,
  };
}

/** Un groupe déjà créé sur le serveur (famille, cercle ou programme) débloque aussi, sans retirer le constat local. */
export function grantServerGrandfather(prev: PremiumRecord, now: string): PremiumRecord {
  if (prev.grandfather) return prev;
  return { ...prev, grandfather: true, decidedAt: prev.decidedAt ?? now };
}

/**
 * Fenêtre après un achat confirmé pendant laquelle un « non détenu » du store
 * ne retire pas le droit. Juste après finishTransaction, getAvailablePurchases
 * peut encore répondre vide. Un remboursement plus tard (au-delà de cette fenêtre) retire l’achat.
 */
export const STORE_REVOKE_GRACE_MS = 60_000;

/**
 * Revérification au lancement.
 * Hors ligne ou inconnu : on garde le droit en cache.
 * Store en ligne sans le produit : on retire seulement l’achat (remboursement), jamais l’antériorité.
 */
export function applyStoreCheck(prev: PremiumRecord, check: StoreCheck): PremiumRecord {
  if (check.owned === true && check.transactionId) {
    const kind = check.productId ? productKind(check.productId) : 'lifetime';
    if (!kind) return prev;
    if (prev.store?.kind === 'lifetime' && kind === 'annual') return prev;
    return {
      ...prev,
      store: {
        productId: kind === 'lifetime' ? PREMIUM_LIFETIME_ID : PREMIUM_ANNUAL_ID,
        transactionId: check.transactionId,
        platform: check.platform,
        verifiedAt: check.now,
        kind,
        expiresAt: kind === 'lifetime' ? null : typeof check.expiresAt === 'number' ? check.expiresAt : null,
        inGrace: kind === 'annual' && check.inGrace === true,
        billingRetry: kind === 'annual' && check.billingRetry === true,
      },
    };
  }
  if (check.owned === false && check.online) {
    if (prev.store && check.now - prev.store.verifiedAt < STORE_REVOKE_GRACE_MS) return prev;
    return { ...prev, store: null };
  }
  return prev;
}

export function phaseFromStoreCode(code: string | null | undefined): Exclude<PurchasePhase, 'idle' | 'success'> {
  switch (code) {
    case 'user-cancelled':
      return 'cancelled';
    case 'deferred-payment':
    case 'pending':
    case 'already-owned':
      return 'pending';
    case 'network-error':
    case 'remote-error':
    case 'service-unavailable':
    case 'service-disconnected':
    case 'service-timeout':
    case 'billing-unavailable':
    case 'connection-closed':
    case 'init-connection':
    case 'not-prepared':
    case 'iap-not-available':
      return 'offline';
    default:
      return 'failed';
  }
}
