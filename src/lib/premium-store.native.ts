/**
 * StoreKit / Play Billing via expo-iap (SDK Expo 58).
 * Le reçu n’est pas envoyé à un serveur : StoreKit confirme l’achat sur l’appareil.
 * Aucune clé secrète ici.
 */
import { Platform } from 'react-native';
import {
  PREMIUM_ANNUAL_ID,
  PREMIUM_LIFETIME_ID,
  annualGrantsAccess,
  productKind,
  type PremiumKind,
  type StoreCheck,
  type StoreListener,
  type StorePlatform,
} from './premium-logic';

/**
 * expo-iap déclare tvOS (pod 16.0) et reste lié au salon. S’il est absent du binaire
 * ou si l’import échoue, `payments` est faux : on ne verrouille aucune fonction gratuite,
 * et une restauration ne retire pas un droit déjà en cache.
 */
type Iap = typeof import('expo-iap');
type Purchase = import('expo-iap').Purchase;

function loadIap(): Iap | null {
  try {
    return require('expo-iap') as Iap;
  } catch {
    return null;
  }
}

const iap = loadIap();

const platform = (): StorePlatform => (Platform.OS === 'android' ? 'android' : 'ios');

let connected = false;
let listener: StoreListener | null = null;
let purchaseWait: { resolve: () => void; reject: (error: unknown) => void } | null = null;

async function connect(): Promise<boolean> {
  if (!iap) return false;
  if (connected) return true;
  try {
    await iap.initConnection();
    connected = true;
    return true;
  } catch {
    connected = false;
    return false;
  }
}

function kindOf(p: Purchase): PremiumKind | null {
  return productKind(p.productId) ?? (p.ids ?? []).map((id) => productKind(id)).find((k) => k != null) ?? null;
}

function matches(p: Purchase): boolean {
  return kindOf(p) != null;
}

function expiresOf(p: Purchase): number | null {
  return 'expirationDateIOS' in p && typeof p.expirationDateIOS === 'number' ? p.expirationDateIOS : null;
}

function annualFromSub(sub: import('expo-iap').ActiveSubscription, now: number): StoreCheck | null {
  if (sub.productId !== PREMIUM_ANNUAL_ID && sub.currentPlanId !== PREMIUM_ANNUAL_ID) return null;
  const graceUntil = sub.renewalInfoIOS?.gracePeriodExpirationDate ?? null;
  const inGrace = typeof graceUntil === 'number' && graceUntil > now;
  const billingRetry = sub.renewalInfoIOS?.isInBillingRetry === true;
  const expiresAt = sub.expirationDateIOS ?? null;
  const open = sub.isActive || annualGrantsAccess({ expiresAt, inGrace, billingRetry }, now);
  if (!open) return null;
  return {
    online: true,
    owned: true,
    transactionId: sub.transactionId,
    platform: platform(),
    now,
    productId: PREMIUM_ANNUAL_ID,
    expiresAt,
    inGrace,
    billingRetry,
  };
}

async function checkFromList(list: Purchase[], online: boolean): Promise<StoreCheck> {
  const now = Date.now();
  const known = list.filter(matches);
  const pending = known.find((p) => p.purchaseState === 'pending');
  const life = known.find((p) => kindOf(p) === 'lifetime' && p.purchaseState !== 'pending');
  if (life) {
    if (iap) await iap.finishTransaction({ purchase: life, isConsumable: false }).catch(() => {});
    return { online: true, owned: true, transactionId: life.id, platform: platform(), now, productId: PREMIUM_LIFETIME_ID };
  }
  let annual: StoreCheck | null = null;
  if (iap) {
    try {
      const subs = await iap.getActiveSubscriptions([PREMIUM_ANNUAL_ID]);
      annual = subs.map((s) => annualFromSub(s, now)).find((s) => s != null) ?? null;
    } catch {
      annual = null;
    }
  }
  if (!annual) {
    const bought = known.find((p) => kindOf(p) === 'annual' && p.purchaseState !== 'pending');
    if (bought) {
      const expiresAt = expiresOf(bought);
      const open = annualGrantsAccess({ expiresAt, inGrace: false, billingRetry: false }, now);
      if (open) {
        if (iap) await iap.finishTransaction({ purchase: bought, isConsumable: false }).catch(() => {});
        annual = { online: true, owned: true, transactionId: bought.id, platform: platform(), now, productId: PREMIUM_ANNUAL_ID, expiresAt, inGrace: false, billingRetry: false };
      }
    }
  }
  if (annual) return annual;
  if (pending) return { online, owned: null, platform: platform(), now };
  return { online, owned: online ? false : null, platform: platform(), now };
}

async function readOwned(): Promise<StoreCheck> {
  if (!(await connect())) return { online: false, owned: null, platform: platform(), now: Date.now() };
  try {
    const list = await iap?.getAvailablePurchases();
    return checkFromList(list ?? [], true);
  } catch {
    return { online: false, owned: null, platform: platform(), now: Date.now() };
  }
}

function codeOf(error: unknown): string | null {
  if (!error || typeof error !== 'object') return null;
  const c = (error as { code?: string }).code;
  return typeof c === 'string' ? c : null;
}

async function displayPrice(sku: string, type: 'in-app' | 'subs'): Promise<string | null> {
  try {
    const products = await iap?.fetchProducts({ skus: [sku], type });
    const hit = (products ?? []).find((p) => p.id === sku);
    const price = hit?.displayPrice?.trim();
    return price || null;
  } catch {
    return null;
  }
}

export const premiumStore = {
  /** Faux si expo-iap n’a pas pu être chargé (binaire tvOS sans le module, par exemple). */
  payments: iap != null,
  loadPrices: async (): Promise<{ annual: string | null; lifetime: string | null }> => {
    if (!(await connect())) return { annual: null, lifetime: null };
    const [annual, lifetime] = await Promise.all([displayPrice(PREMIUM_ANNUAL_ID, 'subs'), displayPrice(PREMIUM_LIFETIME_ID, 'in-app')]);
    return { annual, lifetime };
  },
  reverify: readOwned,
  restore: async (): Promise<StoreCheck> => {
    if (!(await connect())) return { online: false, owned: null, platform: platform(), now: Date.now() };
    try {
      await iap?.restorePurchases();
    } catch (error) {
      listener?.onCode(codeOf(error));
      return { online: false, owned: null, platform: platform(), now: Date.now() };
    }
    return readOwned();
  },
  purchase: async (kind: PremiumKind = 'annual'): Promise<void> => {
    if (!(await connect())) {
      listener?.onCode(iap?.ErrorCode.NetworkError ?? 'network-error');
      throw new Error(iap?.ErrorCode.NetworkError ?? 'network-error');
    }
    const api = iap;
    if (!api) throw new Error('iap-not-available');
    const sku = kind === 'lifetime' ? PREMIUM_LIFETIME_ID : PREMIUM_ANNUAL_ID;
    await new Promise<void>((resolve, reject) => {
      purchaseWait = {
        resolve: () => {
          purchaseWait = null;
          resolve();
        },
        reject: (error) => {
          purchaseWait = null;
          reject(error);
        },
      };
      const request =
        kind === 'lifetime'
          ? api.requestPurchase({ type: 'in-app', request: { apple: { sku }, google: { skus: [sku] } } })
          : api.requestPurchase({ type: 'subs', request: { apple: { sku }, google: { skus: [sku] } } });
      void request.catch((error: unknown) => {
        if (codeOf(error) === api.ErrorCode.AlreadyOwned) {
          void readOwned().then((check) => {
            listener?.onCheck(check);
            purchaseWait?.resolve();
          });
          return;
        }
        listener?.onCode(codeOf(error));
        purchaseWait?.reject(error);
      });
    });
  },
  subscribe: (next: StoreListener): (() => void) => {
    listener = next;
    if (!iap) return () => {
      listener = null;
    };
    const updated = iap.purchaseUpdatedListener((purchase) => {
      if (!matches(purchase)) return;
      if (purchase.purchaseState === 'pending') {
        listener?.onCode(iap.ErrorCode.Pending);
        // Ask to Buy : on ne bloque pas l’attente. Le droit reste inconnu jusqu’à l’approbation.
        purchaseWait?.resolve();
        purchaseWait = null;
        return;
      }
      void iap.finishTransaction({ purchase, isConsumable: false })
        .catch(() => {})
        .finally(() => {
          const kind = kindOf(purchase);
          listener?.onCheck({
            online: true,
            owned: true,
            transactionId: purchase.id,
            platform: platform(),
            now: Date.now(),
            productId: kind === 'annual' ? PREMIUM_ANNUAL_ID : PREMIUM_LIFETIME_ID,
            expiresAt: kind === 'annual' ? expiresOf(purchase) : null,
          });
          purchaseWait?.resolve();
        });
    });
    const failed = iap.purchaseErrorListener((error) => {
      listener?.onCode(error.code ?? null);
      if (error.code === iap.ErrorCode.AlreadyOwned) {
        void readOwned().then((check) => {
          listener?.onCheck(check);
          purchaseWait?.resolve();
        });
        return;
      }
      purchaseWait?.reject(error);
    });
    return () => {
      updated.remove();
      failed.remove();
      listener = null;
      void iap.endConnection().catch(() => {
        connected = false;
      });
      connected = false;
    };
  },
};
