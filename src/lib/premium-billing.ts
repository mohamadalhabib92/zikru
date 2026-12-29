/**
 * Achats Premium par plateforme — logique pure (aucun store, aucun réseau).
 * Le prix affiché est uniquement celui renvoyé par le magasin.
 * Google Play Billing reste fermé tant que PLAY_BILLING_ENABLED est faux.
 */
import { PREMIUM_ANNUAL_PRODUCT_ID, PREMIUM_PRODUCT_ID, isPremiumProductId } from './premium-logic';

/**
 * Google Play Billing n’est pas prêt ni testé.
 * Les boutons d’achat Android restent masqués tant que ce drapeau est faux.
 */
export const PLAY_BILLING_ENABLED = false;

export const APPLE_SUBSCRIPTION_MANAGE_URL = 'https://apps.apple.com/account/subscriptions';
export const GOOGLE_SUBSCRIPTION_MANAGE_URL = 'https://play.google.com/store/account/subscriptions';
export const APPLE_EULA_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

/** Même compte Apple : iPhone, iPad et Apple Watch. StoreKit partage l’achat. Le groupe d’app n’est pas modifié ici. */
export const APPLE_SHARED_DEVICES = ['iphone', 'ipad', 'watch'] as const;

export type StoreFamily = 'apple' | 'google' | 'none';
export type OfferKind = 'annual' | 'lifetime';

export type StoreProductInput = {
  id?: string | null;
  productId?: string | null;
  displayPrice?: string | null;
  currency?: string | null;
  type?: string | null;
  subscriptionPeriodUnitIOS?: string | null;
  subscriptionPeriodNumberIOS?: string | null;
  subscriptionPeriod?: string | null;
};

export type StoreOffer = {
  productId: string;
  kind: OfferKind;
  /** Prix localisé tel que le magasin l’a renvoyé, devise comprise. */
  displayPrice: string;
  currency: string;
  /** Période ISO 8601 du magasin (P1Y). Null pour l’achat à vie. */
  period: string | null;
};

export type PriceView =
  | { status: 'hidden' }
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'ready'; offers: StoreOffer[] };

/** Mots interdits sur un écran Android d’achat ou de conditions, hors note volontaire. */
export const ANDROID_STORE_LEAK = /apple|app store|iphone/i;

/** Montant écrit en dur : chiffres collés à une devise. */
export const HARDCODED_PRICE =
  /(?:\d+(?:[.,]\d+)?\s*(?:CHF|EUR|USD|GBP)\b)|(?:\b(?:CHF|EUR|USD|GBP)\s*\d+)|(?:\d+(?:[.,]\d+)?\s*[€$£])|(?:[€$£]\s*\d+)/i;

const CURRENCY = /(?:CHF|EUR|USD|GBP|CAD|AUD|JPY|CNY|SAR|AED|MAD|XOF|DZD|TND|EGP|QAR|KWD|BHD|OMR|TRY|INR|€|\$|£|¥)/i;

export function storeFamily(os: string): StoreFamily {
  if (os === 'ios' || os === 'macos') return 'apple';
  if (os === 'android') return 'google';
  return 'none';
}

export function purchasesEnabled(os: string, playBillingEnabled: boolean = PLAY_BILLING_ENABLED): boolean {
  const family = storeFamily(os);
  if (family === 'apple') return true;
  if (family === 'google') return playBillingEnabled === true;
  return false;
}

/** Un achat ne suit que dans la même famille de magasin. Apple ne s’ouvre pas sur Android, et l’inverse. */
export function purchaseCarries(from: StoreFamily, to: StoreFamily): boolean {
  return from !== 'none' && from === to;
}

export function lineLeaksApple(text: string): boolean {
  return ANDROID_STORE_LEAK.test(text);
}

/** Sur Android, retire toute ligne qui nomme Apple, l’App Store ou l’iPhone. */
export function linesVisibleOn(lines: readonly string[], family: StoreFamily): string[] {
  if (family !== 'google') return [...lines];
  return lines.filter((line) => !lineLeaksApple(line));
}

/**
 * Prix utilisable : le magasin a renvoyé un montant ET une devise.
 * Un nombre seul, ou une phrase, n’est pas un prix de magasin.
 */
export function isStoreDisplayPrice(value: string | null | undefined): boolean {
  const s = (value ?? '').trim();
  if (s.length < 2 || s.length > 48) return false;
  if (!/\d/.test(s)) return false;
  if (!CURRENCY.test(s)) return false;
  if (/achat|abonnement|subscription|lifetime|prix/i.test(s)) return false;
  return true;
}

function productIdOf(p: StoreProductInput): string {
  return (p.id ?? p.productId ?? '').trim();
}

function periodFromIos(unit: string | null | undefined, count: string | null | undefined): string | null {
  const n = Number(count);
  if (!unit || !Number.isFinite(n) || n <= 0) return null;
  const u = unit.toLowerCase();
  if (u === 'year' || u === 'years') return `P${n}Y`;
  if (u === 'month' || u === 'months') return n === 12 ? 'P1Y' : `P${n}M`;
  if (u === 'week' || u === 'weeks') return `P${n}W`;
  if (u === 'day' || u === 'days') return `P${n}D`;
  return null;
}

export function offerKind(p: StoreProductInput): OfferKind | null {
  const id = productIdOf(p);
  if (id === PREMIUM_ANNUAL_PRODUCT_ID) return 'annual';
  if (id === PREMIUM_PRODUCT_ID) return 'lifetime';
  if (!isPremiumProductId(id) && p.type === 'subs' && id.length > 0) return null;
  return null;
}

export function offersFromStoreProducts(products: readonly StoreProductInput[] | null | undefined): StoreOffer[] {
  const out: StoreOffer[] = [];
  const seen = new Set<string>();
  for (const p of products ?? []) {
    const id = productIdOf(p);
    const kind = offerKind(p);
    if (!kind || seen.has(id)) continue;
    const displayPrice = (p.displayPrice ?? '').trim();
    if (!isStoreDisplayPrice(displayPrice)) continue;
    const period =
      kind === 'annual'
        ? (typeof p.subscriptionPeriod === 'string' && p.subscriptionPeriod.trim()) ||
          periodFromIos(p.subscriptionPeriodUnitIOS, p.subscriptionPeriodNumberIOS) ||
          'P1Y'
        : null;
    seen.add(id);
    out.push({
      productId: id,
      kind,
      displayPrice,
      currency: (p.currency ?? '').trim(),
      period,
    });
  }
  return out;
}

export function presentStorePrices(input: {
  enabled: boolean;
  loading: boolean;
  products: readonly StoreProductInput[] | null;
}): PriceView {
  if (!input.enabled) return { status: 'hidden' };
  if (input.loading) return { status: 'loading' };
  if (input.products == null) return { status: 'unavailable' };
  const offers = offersFromStoreProducts(input.products);
  if (offers.length === 0) return { status: 'unavailable' };
  return { status: 'ready', offers };
}

/** Clé de période. La durée annuelle vient du produit ; une autre période est celle du magasin. */
export function periodLabelKey(offer: Pick<StoreOffer, 'kind' | 'period'>): string {
  if (offer.kind === 'lifetime') return 'Achat à vie, sans renouvellement';
  if (offer.period === 'P1Y' || offer.period == null) return 'Abonnement d’un an';
  if (offer.period === 'P1M') return 'Abonnement d’un mois';
  return 'Période confirmée par le magasin : {period}';
}

export const PREMIUM_COPY = {
  shared: {
    description:
      'Zikru Premium : abonnement annuel ou achat à vie. Le prix, la devise et la durée sont ceux du magasin, affichés avant le paiement.',
    renewal:
      'L’abonnement annuel se renouvelle automatiquement, sauf résiliation au moins 24 heures avant la fin de la période. Vous pouvez le résilier dans les abonnements du magasin.',
    lifetime: 'L’achat à vie est un seul paiement, sans renouvellement.',
    loading: 'Chargement du prix…',
    unavailable: 'Le prix n’est pas disponible. Aucun montant n’est affiché tant que le magasin ne l’a pas confirmé.',
    listedOnly: 'Seules les offres confirmées par le magasin sont proposées.',
    buy: 'Acheter Premium',
    buyWithPrice: 'Acheter Premium · {price}',
    restore: 'Restaurer les achats',
    restored: 'Restauration terminée.',
    settings: 'Abonnement annuel ou achat à vie',
    periodAnnual: 'Abonnement d’un an',
    periodMonth: 'Abonnement d’un mois',
    periodLifetime: 'Achat à vie, sans renouvellement',
    periodOther: 'Période confirmée par le magasin : {period}',
  },
  apple: {
    none: 'Aucun achat Premium à restaurer pour ce compte Apple.',
    share:
      'Le même compte Apple ouvre Premium sur iPhone, iPad et Apple Watch. Cet achat ne s’ouvre pas sur Android, et un achat Android ne s’ouvre pas ici.',
    manage: 'Gérer l’abonnement',
    termsLead: 'Zikru Premium est un abonnement annuel ou un achat à vie, traité par Apple. Zikru ne reçoit pas votre carte bancaire.',
    restoreHelp:
      'Vous pouvez restaurer cet achat sur iPhone, iPad et Apple Watch avec le même compte Apple, depuis l’écran Premium.',
    eula: 'Le contrat de licence standard d’Apple s’applique à l’application.',
    eulaButton: 'Contrat Apple (EULA)',
    tvHint: 'Même identifiant Apple que sur iPhone',
  },
  google: {
    gated:
      'Les achats ne sont pas encore proposés sur ce magasin. Le téléchargement et le reste de l’application restent gratuits.',
    none: 'Aucun achat Premium à restaurer pour ce compte du magasin.',
    share:
      'Un achat sur ce magasin reste sur vos appareils Android avec le même compte. Il ne s’ouvre pas sur un autre magasin, et un achat passé ailleurs ne s’ouvre pas ici.',
    manage: 'Gérer l’abonnement sur Google Play',
    termsLead:
      'Zikru Premium est un abonnement annuel ou un achat à vie, traité par Google Play lorsque les achats sont ouverts. Zikru ne reçoit pas votre carte bancaire.',
    restoreHelp:
      'Lorsque les achats sont ouverts, vous pouvez restaurer cet achat sur vos appareils Android avec le même compte, depuis l’écran Premium.',
    termsStore: 'Les conditions de Google Play s’appliquent à l’achat.',
  },
  web: {
    off: 'Sur le web, l’achat Premium n’est pas activé. Aucun paiement n’est proposé dans le navigateur. La discussion, rejoindre un groupe et le compteur restent gratuits.',
  },
} as const;

export function copyFor(family: StoreFamily): typeof PREMIUM_COPY.apple | typeof PREMIUM_COPY.google | null {
  if (family === 'apple') return PREMIUM_COPY.apple;
  if (family === 'google') return PREMIUM_COPY.google;
  return null;
}

export function manageUrl(family: StoreFamily): string | null {
  if (family === 'apple') return APPLE_SUBSCRIPTION_MANAGE_URL;
  if (family === 'google') return GOOGLE_SUBSCRIPTION_MANAGE_URL;
  return null;
}

/** Toutes les chaînes Google, pour le contrôle des fuites Apple. */
export function googleFacingStrings(): string[] {
  return Object.values(PREMIUM_COPY.google);
}
