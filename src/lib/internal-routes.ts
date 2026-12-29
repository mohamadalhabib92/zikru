import { storeRelease } from './release-content';

/** Noms Expo Router des écrans internes (hors modération, qui reste serveur). */
export const INTERNAL_ROUTE_NAMES = ['audit', 'content-admin', 'validation', 'ble-diag', 'config'] as const;

export type InternalRouteName = (typeof INTERNAL_ROUTE_NAMES)[number];

/** Outils internes visibles seulement hors version store. */
export function internalToolsVisible(release = storeRelease()): boolean {
  return !release;
}

export function isInternalRoute(name: string): name is InternalRouteName {
  return (INTERNAL_ROUTE_NAMES as readonly string[]).includes(name);
}

/**
 * Boutique zikru.app : fermée. Le drapeau reste à 0 tant que Mohamed ne l’ouvre pas.
 * Aucun onglet ni lien Boutique n’est rendu si cette fonction est fausse.
 */
export function boutiqueEnabled(flag: string | undefined = process.env.EXPO_PUBLIC_BOUTIQUE_ENABLED): boolean {
  return flag === '1';
}
