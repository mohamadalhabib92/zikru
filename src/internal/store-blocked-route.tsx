import { Redirect } from 'expo-router';

/**
 * Stub Metro des routes internes dans un build store.
 * Aucun outil d’audit, d’admin ou de diagnostic n’est monté.
 */
export default function StoreBlockedRoute() {
  return <Redirect href="/settings" />;
}
