// Achats par plateforme : prix du magasin seulement, textes Android sans Apple, porte Play Billing.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLib } from './load-lib.mjs';

const { 'premium-billing': B, 'ui-strings-premium': U, 'privacy-policy': P } = await loadLib(
  ['premium-billing', 'ui-strings-premium', 'privacy-policy'],
  'premium-billing',
);

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const PRICE = B.HARDCODED_PRICE;
const LEAK = B.ANDROID_STORE_LEAK;

const uiFiles = [
  'src/app/premium.tsx',
  'src/app/terms.tsx',
  'src/components/premium/paywall.tsx',
  'src/components/tv/ui.tsx',
  'src/app/tv/index.tsx',
  'src/lib/ui-strings-premium.ts',
  'src/lib/ui-strings-web.ts',
  'src/lib/privacy-policy.ts',
  'src/app/settings.tsx',
  'public/terms/index.html',
  'public/privacy/index.html',
];

for (const file of uiFiles) {
  assert.equal(PRICE.test(read(file)), false, `prix écrit en dur dans ${file}`);
}
for (const [key, triple] of Object.entries(U.UI_STRINGS_PREMIUM)) {
  assert.equal(PRICE.test(key), false, `prix dans la clé « ${key} »`);
  for (const text of triple) assert.equal(PRICE.test(text), false, `prix dans une traduction de « ${key} »`);
}

assert.equal(B.PLAY_BILLING_ENABLED, false, 'Play Billing reste fermé par défaut');
assert.equal(B.purchasesEnabled('android'), false, 'Android : achats masqués');
assert.equal(B.purchasesEnabled('android', true), true, 'Android : ouvert seulement si le drapeau est vrai');
assert.equal(B.purchasesEnabled('ios'), true, 'iOS : StoreKit reste ouvert');
assert.equal(B.purchasesEnabled('web'), false);
assert.equal(B.storeFamily('ios'), 'apple');
assert.equal(B.storeFamily('android'), 'google');
assert.equal(B.purchaseCarries('apple', 'apple'), true);
assert.equal(B.purchaseCarries('apple', 'google'), false, 'un achat Apple ne suit pas sur Android');
assert.equal(B.purchaseCarries('google', 'apple'), false, 'un achat Google ne suit pas sur Apple');
assert.deepEqual([...B.APPLE_SHARED_DEVICES], ['iphone', 'ipad', 'watch']);

assert.equal(B.presentStorePrices({ enabled: false, loading: false, products: null }).status, 'hidden');
assert.equal(B.presentStorePrices({ enabled: true, loading: true, products: null }).status, 'loading');
assert.equal(B.presentStorePrices({ enabled: true, loading: false, products: null }).status, 'unavailable');
assert.equal(B.presentStorePrices({ enabled: true, loading: false, products: [] }).status, 'unavailable');
assert.equal(
  B.presentStorePrices({
    enabled: true,
    loading: false,
    products: [{ id: 'ch.mohamadba.zikru.premium.lifetime', displayPrice: '15', currency: 'CHF' }],
  }).status,
  'unavailable',
  'un nombre sans devise n’est pas un prix de magasin',
);

const ready = B.presentStorePrices({
  enabled: true,
  loading: false,
  products: [
    { id: 'ch.mohamadba.zikru.premium.lifetime', displayPrice: 'CHF 15.00', currency: 'CHF', type: 'in-app' },
    {
      id: 'ch.mohamadba.zikru.premium.annual',
      displayPrice: '€12.99',
      currency: 'EUR',
      type: 'subs',
      subscriptionPeriodUnitIOS: 'year',
      subscriptionPeriodNumberIOS: '1',
    },
  ],
});
assert.equal(ready.status, 'ready');
assert.equal(ready.offers.length, 2);
assert.equal(ready.offers[0].displayPrice, 'CHF 15.00', 'le prix affiché est exactement celui du magasin');
assert.equal(ready.offers[0].kind, 'lifetime');
assert.equal(ready.offers[1].displayPrice, '€12.99');
assert.equal(ready.offers[1].kind, 'annual');
assert.equal(ready.offers[1].period, 'P1Y');
assert.equal(B.periodLabelKey(ready.offers[1]), 'Abonnement d’un an');
assert.equal(B.isStoreDisplayPrice('CHF 15.00'), true);
assert.equal(B.isStoreDisplayPrice('15 CHF'), true);
assert.equal(B.isStoreDisplayPrice('15'), false);
assert.equal(B.isStoreDisplayPrice(''), false);

const googleStrings = [
  ...B.googleFacingStrings(),
  ...Object.values(B.PREMIUM_COPY.shared),
];
for (const text of googleStrings) {
  assert.equal(LEAK.test(text), false, `fuite Apple dans une chaîne Android : ${text}`);
  const triple = U.UI_STRINGS_PREMIUM[text];
  assert.ok(triple, `chaîne Android absente du catalogue : ${text}`);
  for (const translated of triple) assert.equal(LEAK.test(translated), false, `fuite Apple dans une traduction : ${translated}`);
}

for (const lang of ['fr', 'en', 'ar']) {
  const purchases = P.POLICY[lang].sections.find((s) => s.id === 'purchases');
  const visible = B.linesVisibleOn(purchases.li, 'google');
  assert.ok(visible.length >= 3, `${lang} : la politique Android garde les achats`);
  for (const line of visible) assert.equal(LEAK.test(line), false, `${lang} Android : ${line}`);
  const apple = B.linesVisibleOn(purchases.li, 'apple');
  assert.ok(apple.some((line) => /iPhone|آيفون/.test(line)), `${lang} : la note Apple reste sur les appareils Apple`);
  assert.ok(apple.some((line) => /abonnement annuel|annual subscription|اشتراك سنوي/.test(line)), `${lang} : description unifiée`);
  assert.ok(apple.some((line) => /achat à vie|lifetime purchase|شراء مدى الحياة/.test(line)), `${lang} : achat à vie nommé`);
}

assert.match(B.PREMIUM_COPY.shared.restore, /Restaurer/);
assert.match(B.PREMIUM_COPY.apple.manage, /abonnement/);
assert.equal(B.manageUrl('apple'), 'https://apps.apple.com/account/subscriptions');
assert.match(B.PREMIUM_COPY.shared.renewal, /renouvelle automatiquement/);
assert.match(B.PREMIUM_COPY.shared.description, /abonnement annuel ou achat à vie/);
assert.doesNotMatch(B.PREMIUM_COPY.shared.description, /Mauritanie|puits|bague/i);

const premiumScreen = read('src/app/premium.tsx');
assert.match(premiumScreen, /Restaurer|PREMIUM_COPY\.shared\.restore/);
assert.match(premiumScreen, /Politique de confidentialité/);
assert.match(premiumScreen, /Conditions d’utilisation/);
assert.match(premiumScreen, /manageUrl/);
assert.doesNotMatch(premiumScreen, /Mauritanie|puits|bague/i);
assert.doesNotMatch(read('src/components/premium/paywall.tsx'), /Mauritanie|puits|bague/i);
assert.match(read('src/lib/premium-store.native.ts'), /PLAY_BILLING_ENABLED/);
assert.match(read('src/app/terms.tsx'), /storeFamily/);

console.log('test-premium-billing OK');
