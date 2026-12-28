/**
 * StoreKit / Play Billing via expo-iap (SDK Expo 58).
 * Le reçu n’est pas envoyé à un serveur : StoreKit confirme l’achat sur l’appareil.
 * Aucune clé secrète ici.
 */
import { Platform } from 'react-native';
import { offersFromStoreProducts, PLAY_BILLING_ENABLED, purchasesEnabled, type StoreOffer, type StoreProductInput } from './premium-billing';
import { PREMIUM_ANNUAL_PRODUCT_ID, PREMIUM_PRODUCT_ID, isPremiumProductId, type StoreCheck, type StoreListener, type StorePlatform } from './premium-logic';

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

function matches(p: Purchase): boolean {
  return isPremiumProductId(p.productId) || (p.ids ?? []).some((id) => isPremiumProductId(id));
}

function ownedId(p: Purchase): string {
  if (isPremiumProductId(p.productId)) return p.productId;
  return (p.ids ?? []).find((id) => isPremiumProductId(id)) ?? PREMIUM_PRODUCT_ID;
}

async function checkFromList(list: Purchase[], online: boolean): Promise<StoreCheck> {
  const hit = list.find(matches);
  if (!hit) return { online, owned: online ? false : null, platform: platform(), now: Date.now() };
  if (hit.purchaseState === 'pending') return { online, owned: null, platform: platform(), now: Date.now() };
  if (iap) await iap.finishTransaction({ purchase: hit, isConsumable: false }).catch(() => {});
  return { online: true, owned: true, transactionId: hit.id, productId: ownedId(hit), platform: platform(), now: Date.now() };
}

async function readOwned(): Promise<StoreCheck> {
  if (!storeOpen || !(await connect())) return { online: false, owned: null, platform: platform(), now: Date.now() };
  try {
    const list = await iap?.getAvailablePurchases();
    const fromList = await checkFromList(list ?? [], true);
    if (fromList.owned === true) return fromList;
    // Un abonnement annuel actif peut manquer dans getAvailablePurchases selon la plateforme.
    try {
      const subs = await iap?.getActiveSubscriptions?.();
      const hit = (subs ?? []).find((s) => isPremiumProductId(s.productId) && s.isActive);
      if (hit?.transactionId) {
        return { online: true, owned: true, transactionId: hit.transactionId, productId: hit.productId, platform: platform(), now: Date.now() };
      }
    } catch {
      /* la liste des achats a déjà répondu */
    }
    return fromList;
  } catch {
    return { online: false, owned: null, platform: platform(), now: Date.now() };
  }
}

function codeOf(error: unknown): string | null {
  if (!error || typeof error !== 'object') return null;
  const c = (error as { code?: string }).code;
  return typeof c === 'string' ? c : null;
}

const storeOpen = iap != null && purchasesEnabled(Platform.OS, PLAY_BILLING_ENABLED);

function asProduct(p: unknown): StoreProductInput {
  const row = (p ?? {}) as StoreProductInput;
  return row;
}

export const premiumStore = {
  /** Faux si expo-iap manque, ou si les achats Android sont encore fermés. */
  payments: storeOpen,
  /** null = le magasin n’a pas répondu. Liste vide = réponse sans prix utilisable. */
  loadOffers: async (): Promise<StoreOffer[] | null> => {
    if (!storeOpen || !(await connect())) return null;
    try {
      const lifetime = await iap?.fetchProducts({ skus: [PREMIUM_PRODUCT_ID], type: 'in-app' });
      let annual: unknown[] = [];
      try {
        annual = (await iap?.fetchProducts({ skus: [PREMIUM_ANNUAL_PRODUCT_ID], type: 'subs' })) ?? [];
      } catch {
        annual = [];
      }
      const products = [...(lifetime ?? []), ...annual].map(asProduct);
      return offersFromStoreProducts(products);
    } catch {
      return null;
    }
  },
  loadPrice: async (): Promise<string | null> => {
    const offers = await premiumStore.loadOffers();
    return offers?.[0]?.displayPrice ?? null;
  },
  reverify: readOwned,
  restore: async (): Promise<StoreCheck> => {
    if (!storeOpen || !(await connect())) return { online: false, owned: null, platform: platform(), now: Date.now() };
    try {
      await iap?.restorePurchases();
    } catch (error) {
      listener?.onCode(codeOf(error));
      return { online: false, owned: null, platform: platform(), now: Date.now() };
    }
    return readOwned();
  },
  purchase: async (productId: string = PREMIUM_PRODUCT_ID): Promise<void> => {
    if (!storeOpen || !isPremiumProductId(productId)) {
      listener?.onCode('iap-not-available');
      throw new Error('iap-not-available');
    }
    if (!(await connect())) {
      listener?.onCode(iap?.ErrorCode.NetworkError ?? 'network-error');
      throw new Error(iap?.ErrorCode.NetworkError ?? 'network-error');
    }
    const api = iap;
    if (!api) throw new Error('iap-not-available');
    const annual = productId === PREMIUM_ANNUAL_PRODUCT_ID;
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
      const request = annual
        ? api.requestPurchase({
            type: 'subs',
            request: {
              apple: { sku: productId },
              google: { skus: [productId] },
            },
          })
        : api.requestPurchase({
            type: 'in-app',
            request: {
              apple: { sku: productId },
              google: { skus: [productId] },
            },
          });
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
          listener?.onCheck({
            online: true,
            owned: true,
            transactionId: purchase.id,
            productId: ownedId(purchase),
            platform: platform(),
            now: Date.now(),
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
