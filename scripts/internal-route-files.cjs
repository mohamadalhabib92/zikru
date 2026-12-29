/**
 * Routes internes retirées du bundle public (EXPO_PUBLIC_STORE_RELEASE=1).
 * Metro substitue chaque fichier par le stub : le code d’audit / admin / diagnostic
 * n’entre pas dans le binaire store. Les builds internes (drapeau absent) gardent les écrans.
 */
const INTERNAL_ROUTE_FILES = [
  'src/app/audit.tsx',
  'src/app/content-admin.tsx',
  'src/app/validation.tsx',
  'src/app/ble-diag.tsx',
  'src/app/config.tsx',
];

const STORE_BLOCKED_STUB = 'src/internal/store-blocked-route.tsx';

const INTERNAL_ROUTE_NAMES = ['audit', 'content-admin', 'validation', 'ble-diag', 'config'];

module.exports = { INTERNAL_ROUTE_FILES, STORE_BLOCKED_STUB, INTERNAL_ROUTE_NAMES };
