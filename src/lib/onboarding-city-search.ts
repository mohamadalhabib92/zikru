/**
 * Recherche de ville pour l’introduction, hors ligne.
 * Fichier distinct du catalogue du Lot 2 (`cities-catalog.ts`) pour limiter le conflit
 * tant que la PR #58 n’est pas fusionnée. Après #58, l’intro pourra appeler ce catalogue.
 */
import type { MethodKey, Place } from './prayer';

export type OnboardingCity = { label: string; lat: number; lng: number; region: string };

export const ONBOARDING_CITIES: OnboardingCity[] = [
  { label: 'Lausanne', lat: 46.5197, lng: 6.6323, region: 'CH' },
  { label: 'Genève', lat: 46.2044, lng: 6.1432, region: 'CH' },
  { label: 'Zurich', lat: 47.3769, lng: 8.5417, region: 'CH' },
  { label: 'Berne', lat: 46.948, lng: 7.4474, region: 'CH' },
  { label: 'Paris', lat: 48.8566, lng: 2.3522, region: 'FR' },
  { label: 'Lyon', lat: 45.764, lng: 4.8357, region: 'FR' },
  { label: 'Marseille', lat: 43.2965, lng: 5.3698, region: 'FR' },
  { label: 'Bruxelles', lat: 50.8503, lng: 4.3517, region: 'BE' },
  { label: 'Dakar', lat: 14.7167, lng: -17.4677, region: 'SN' },
  { label: 'Nouakchott', lat: 18.0735, lng: -15.9582, region: 'MR' },
  { label: 'Bamako', lat: 12.6392, lng: -8.0029, region: 'ML' },
  { label: 'Casablanca', lat: 33.5731, lng: -7.5898, region: 'MA' },
  { label: 'Alger', lat: 36.7538, lng: 3.0588, region: 'DZ' },
  { label: 'Tunis', lat: 36.8065, lng: 10.1815, region: 'TN' },
  { label: 'Le Caire', lat: 30.0444, lng: 31.2357, region: 'EG' },
  { label: 'Istanbul', lat: 41.0082, lng: 28.9784, region: 'TR' },
  { label: 'La Mecque', lat: 21.3891, lng: 39.8579, region: 'SA' },
  { label: 'New York', lat: 40.7128, lng: -74.006, region: 'US' },
  { label: 'Montréal', lat: 45.5017, lng: -73.5673, region: 'CA' },
  { label: 'Karachi', lat: 24.8607, lng: 67.0011, region: 'PK' },
  { label: 'Jakarta', lat: -6.2088, lng: 106.8456, region: 'ID' },
  { label: 'Londres', lat: 51.5074, lng: -0.1278, region: 'GB' },
];

export function searchOnboardingCities(query: string, cities: OnboardingCity[] = ONBOARDING_CITIES): OnboardingCity[] {
  const q = query.trim().toLocaleLowerCase('fr');
  if (!q) return cities.slice(0, 8);
  return cities.filter((c) => c.label.toLocaleLowerCase('fr').includes(q) || c.region.toLowerCase() === q).slice(0, 12);
}

/** Défaut de méthode selon la région. Modifiable ensuite. */
export function methodForRegion(region: string): MethodKey {
  if (region === 'US' || region === 'CA') return 'NorthAmerica';
  if (region === 'SA') return 'UmmAlQura';
  if (region === 'TR') return 'Turkey';
  if (region === 'EG') return 'Egyptian';
  if (region === 'PK') return 'Karachi';
  if (region === 'FR' || region === 'BE' || region === 'CH') return 'UOIF';
  return 'MuslimWorldLeague';
}

export function placeFromCity(city: OnboardingCity): Place {
  return { label: city.label, lat: city.lat, lng: city.lng, source: 'manual', updatedAt: new Date().toISOString() };
}
