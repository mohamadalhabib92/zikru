// Session native : lecture, écriture, suppression, charge > 2048 octets, migration AsyncStorage sans déconnexion.
import assert from 'node:assert/strict';
import { loadLib } from './load-lib.mjs';

const { 'secure-session-store': S } = await loadLib(['secure-session-store'], 'secure-session');

function memory() {
  const data = new Map();
  return {
    data,
    async getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    async setItem(key, value) {
      data.set(key, value);
    },
    async removeItem(key) {
      data.delete(key);
    },
  };
}

const secure = memory();
const legacy = memory();
const store = S.createSecureSessionStore(secure, legacy);

assert.equal(await store.getItem('sb-test-auth-token'), null);

await store.setItem('sb-test-auth-token', '{"access_token":"abc"}');
assert.equal(await store.getItem('sb-test-auth-token'), '{"access_token":"abc"}');
assert.equal(await legacy.getItem('sb-test-auth-token'), null);
assert.ok(S.utf8Bytes('{"access_token":"abc"}') < 2048);

const big = `{"access_token":"${'a'.repeat(3000)}","refresh_token":"${'b'.repeat(800)}"}`;
assert.ok(S.utf8Bytes(big) > 2048, 'la charge de test dépasse 2048 octets');
await store.setItem('sb-test-auth-token', big);
assert.equal(await store.getItem('sb-test-auth-token'), big);
for (const value of secure.data.values()) {
  assert.ok(S.utf8Bytes(value) <= S.SECURE_CHUNK_BYTES, 'aucun morceau ne dépasse la limite');
}

await store.removeItem('sb-test-auth-token');
assert.equal(await store.getItem('sb-test-auth-token'), null);
assert.equal(secure.data.size, 0);

const session = '{"access_token":"legacy-token","user":{"id":"u1"}}';
await legacy.setItem('sb-wzcrghubbxelyxcspldk-auth-token', session);
const migrated = S.createSecureSessionStore(secure, legacy);
assert.equal(await migrated.getItem('sb-wzcrghubbxelyxcspldk-auth-token'), session, 'la session héritée est relue');
assert.equal(await legacy.getItem('sb-wzcrghubbxelyxcspldk-auth-token'), null, 'la clé en clair est effacée après relecture');
assert.equal(await migrated.getItem('sb-wzcrghubbxelyxcspldk-auth-token'), session, 'la session reste disponible ensuite');

const brokenSecure = memory();
const kept = memory();
await kept.setItem('sb-test-auth-token', session);
const failing = {
  ...brokenSecure,
  async setItem() {
    throw new Error('trousseau indisponible');
  },
};
const guarded = S.createSecureSessionStore(failing, kept);
await assert.rejects(() => guarded.getItem('sb-test-auth-token'), /trousseau indisponible/);
assert.equal(await kept.getItem('sb-test-auth-token'), session, 'échec de migration : la session en clair reste, pas de déconnexion');

const arabic = 'جلسة-' + 'ذ'.repeat(1200);
assert.ok(S.utf8Bytes(arabic) > 2048);
await store.setItem('sb-test-auth-token', arabic);
assert.equal(await store.getItem('sb-test-auth-token'), arabic);

console.log('test-secure-session OK');
