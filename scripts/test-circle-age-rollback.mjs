// Vérifie que la migration d’âge des cercles s’applique puis s’annule sur PGlite, sans base hébergée.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const migDir = join(root, 'supabase/migrations');
const migrations = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(readFileSync(join(root, 'supabase/tests/00_supabase_stubs.sql'), 'utf8'));
for (const f of migrations) await db.exec(readFileSync(join(migDir, f), 'utf8'));

const col = await db.query(`select count(*)::int as n from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'birth_date'`);
assert.equal(col.rows[0].n, 1, 'birth_date présente après migration');

await db.exec(readFileSync(join(root, 'supabase/rollbacks/20261228120000_circle_age_16.sql'), 'utf8'));
const gone = await db.query(`select count(*)::int as n from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'birth_date'`);
assert.equal(gone.rows[0].n, 0, 'birth_date retirée après annulation');

await db.exec(readFileSync(join(migDir, '20261228120000_circle_age_16.sql'), 'utf8'));
const again = await db.query(`select count(*)::int as n from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'birth_date'`);
assert.equal(again.rows[0].n, 1, 'la migration se réapplique après annulation');
await db.close();
console.log('test-circle-age-rollback OK');
