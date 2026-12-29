/**
 * Stockage de session compatible Supabase (getItem / setItem / removeItem).
 * Les valeurs longues sont découpées : SecureStore refuse parfois au-delà de ~2048 octets.
 * Au premier accès, une valeur encore en clair dans l’ancien stockage est recopiée,
 * relue, puis seulement ensuite effacée de l’ancien emplacement.
 */

export const SECURE_CHUNK_BYTES = 1800;
const META_PREFIX = 'v1:';

export type KeyValueStore = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

export type SecureSessionStore = KeyValueStore;

const KEY_OK = /^[\w.-]+$/;

export function assertStoreKey(key: string): void {
  if (!KEY_OK.test(key)) throw new Error('clé de stockage invalide');
}

export function utf8Bytes(value: string): number {
  return new TextEncoder().encode(value).length;
}

/** Découpe sans couper un caractère UTF-8. */
export function chunkUtf8(value: string, maxBytes = SECURE_CHUNK_BYTES): string[] {
  if (maxBytes < 4) throw new Error('taille de morceau trop petite');
  const encoder = new TextEncoder();
  const chunks: string[] = [];
  let current = '';
  let size = 0;
  for (const char of value) {
    const n = encoder.encode(char).length;
    if (size + n > maxBytes && current) {
      chunks.push(current);
      current = '';
      size = 0;
    }
    current += char;
    size += n;
  }
  if (current || chunks.length === 0) chunks.push(current);
  return chunks;
}

function metaKey(key: string): string {
  return `${key}.meta`;
}

function chunkKey(key: string, index: number): string {
  return `${key}.${index}`;
}

async function readSecure(secure: KeyValueStore, key: string): Promise<string | null> {
  const meta = await secure.getItem(metaKey(key));
  if (meta == null) {
    // Ancien format éventuel : une seule entrée, sans découpage.
    return secure.getItem(key);
  }
  if (!meta.startsWith(META_PREFIX)) throw new Error('métadonnée de session illisible');
  const count = Number(meta.slice(META_PREFIX.length));
  if (!Number.isInteger(count) || count < 1 || count > 64) throw new Error('nombre de morceaux invalide');
  let out = '';
  for (let i = 0; i < count; i++) {
    const part = await secure.getItem(chunkKey(key, i));
    if (part == null) throw new Error('morceau de session manquant');
    out += part;
  }
  return out;
}

async function writeSecure(secure: KeyValueStore, key: string, value: string): Promise<void> {
  const previous = await secure.getItem(metaKey(key));
  const previousCount = previous?.startsWith(META_PREFIX) ? Number(previous.slice(META_PREFIX.length)) : 0;
  const chunks = chunkUtf8(value);
  for (let i = 0; i < chunks.length; i++) {
    if (utf8Bytes(chunks[i]) > SECURE_CHUNK_BYTES) throw new Error('morceau trop grand pour le stockage sécurisé');
    await secure.setItem(chunkKey(key, i), chunks[i]);
  }
  await secure.setItem(metaKey(key), `${META_PREFIX}${chunks.length}`);
  await secure.removeItem(key);
  if (Number.isInteger(previousCount)) {
    for (let i = chunks.length; i < previousCount; i++) await secure.removeItem(chunkKey(key, i));
  }
  const back = await readSecure(secure, key);
  if (back !== value) throw new Error('relecture du stockage sécurisé différente');
}

async function deleteSecure(secure: KeyValueStore, key: string): Promise<void> {
  const meta = await secure.getItem(metaKey(key));
  const count = meta?.startsWith(META_PREFIX) ? Number(meta.slice(META_PREFIX.length)) : 0;
  if (Number.isInteger(count)) {
    for (let i = 0; i < count; i++) await secure.removeItem(chunkKey(key, i));
  }
  await secure.removeItem(metaKey(key));
  await secure.removeItem(key);
}

/**
 * `legacy` est l’ancien AsyncStorage en clair. Il n’est lu que si le stockage
 * sécurisé n’a encore rien pour cette clé.
 */
export function createSecureSessionStore(secure: KeyValueStore, legacy: KeyValueStore): SecureSessionStore {
  return {
    async getItem(key) {
      assertStoreKey(key);
      const current = await readSecure(secure, key);
      if (current != null) return current;
      const plain = await legacy.getItem(key);
      if (plain == null) return null;
      await writeSecure(secure, key, plain);
      const verified = await readSecure(secure, key);
      if (verified !== plain) throw new Error('migration de session non vérifiée');
      await legacy.removeItem(key);
      return plain;
    },
    async setItem(key, value) {
      assertStoreKey(key);
      await writeSecure(secure, key, value);
      await legacy.removeItem(key);
    },
    async removeItem(key) {
      assertStoreKey(key);
      await deleteSecure(secure, key);
      await legacy.removeItem(key);
    },
  };
}
