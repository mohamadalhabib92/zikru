/**
 * Villes hors ligne. Chargé seulement quand la recherche s’ouvre, pas au démarrage.
 * Seuil : capitales et villes d’environ 100 000 habitants ou plus, avec fuseau IANA.
 * Coordonnées : centres urbains usuels, arrondis au millième de degré.
 */
export type CityHit = { label: string; lat: number; lng: number; tz: string; country: string };

export const CITY_CATALOG: CityHit[] = [
  { label: 'Lausanne', lat: 46.52, lng: 6.633, tz: 'Europe/Zurich', country: 'CH' },
  { label: 'Genève', lat: 46.204, lng: 6.143, tz: 'Europe/Zurich', country: 'CH' },
  { label: 'Zurich', lat: 47.377, lng: 8.542, tz: 'Europe/Zurich', country: 'CH' },
  { label: 'Berne', lat: 46.948, lng: 7.447, tz: 'Europe/Zurich', country: 'CH' },
  { label: 'Bâle', lat: 47.56, lng: 7.588, tz: 'Europe/Zurich', country: 'CH' },
  { label: 'Paris', lat: 48.857, lng: 2.352, tz: 'Europe/Paris', country: 'FR' },
  { label: 'Lyon', lat: 45.764, lng: 4.836, tz: 'Europe/Paris', country: 'FR' },
  { label: 'Marseille', lat: 43.296, lng: 5.37, tz: 'Europe/Paris', country: 'FR' },
  { label: 'Bruxelles', lat: 50.85, lng: 4.352, tz: 'Europe/Brussels', country: 'BE' },
  { label: 'Londres', lat: 51.507, lng: -0.128, tz: 'Europe/London', country: 'GB' },
  { label: 'Berlin', lat: 52.52, lng: 13.405, tz: 'Europe/Berlin', country: 'DE' },
  { label: 'Madrid', lat: 40.417, lng: -3.704, tz: 'Europe/Madrid', country: 'ES' },
  { label: 'Rome', lat: 41.903, lng: 12.496, tz: 'Europe/Rome', country: 'IT' },
  { label: 'Oslo', lat: 59.913, lng: 10.752, tz: 'Europe/Oslo', country: 'NO' },
  { label: 'Stockholm', lat: 59.329, lng: 18.069, tz: 'Europe/Stockholm', country: 'SE' },
  { label: 'New York', lat: 40.713, lng: -74.006, tz: 'America/New_York', country: 'US' },
  { label: 'Chicago', lat: 41.878, lng: -87.63, tz: 'America/Chicago', country: 'US' },
  { label: 'Los Angeles', lat: 34.052, lng: -118.244, tz: 'America/Los_Angeles', country: 'US' },
  { label: 'Toronto', lat: 43.653, lng: -79.383, tz: 'America/Toronto', country: 'CA' },
  { label: 'Montréal', lat: 45.502, lng: -73.567, tz: 'America/Toronto', country: 'CA' },
  { label: 'Dakar', lat: 14.717, lng: -17.468, tz: 'Africa/Dakar', country: 'SN' },
  { label: 'Nouakchott', lat: 18.074, lng: -15.958, tz: 'Africa/Nouakchott', country: 'MR' },
  { label: 'Bamako', lat: 12.639, lng: -8.003, tz: 'Africa/Bamako', country: 'ML' },
  { label: 'Abidjan', lat: 5.36, lng: -4.008, tz: 'Africa/Abidjan', country: 'CI' },
  { label: 'Casablanca', lat: 33.573, lng: -7.59, tz: 'Africa/Casablanca', country: 'MA' },
  { label: 'Rabat', lat: 34.021, lng: -6.842, tz: 'Africa/Casablanca', country: 'MA' },
  { label: 'Alger', lat: 36.754, lng: 3.059, tz: 'Africa/Algiers', country: 'DZ' },
  { label: 'Tunis', lat: 36.807, lng: 10.181, tz: 'Africa/Tunis', country: 'TN' },
  { label: 'Le Caire', lat: 30.044, lng: 31.236, tz: 'Africa/Cairo', country: 'EG' },
  { label: 'Lagos', lat: 6.524, lng: 3.379, tz: 'Africa/Lagos', country: 'NG' },
  { label: 'Nairobi', lat: -1.292, lng: 36.822, tz: 'Africa/Nairobi', country: 'KE' },
  { label: 'Johannesburg', lat: -26.204, lng: 28.047, tz: 'Africa/Johannesburg', country: 'ZA' },
  { label: 'Istanbul', lat: 41.008, lng: 28.978, tz: 'Europe/Istanbul', country: 'TR' },
  { label: 'La Mecque', lat: 21.389, lng: 39.857, tz: 'Asia/Riyadh', country: 'SA' },
  { label: 'Médine', lat: 24.525, lng: 39.569, tz: 'Asia/Riyadh', country: 'SA' },
  { label: 'Riyad', lat: 24.714, lng: 46.675, tz: 'Asia/Riyadh', country: 'SA' },
  { label: 'Dubaï', lat: 25.205, lng: 55.271, tz: 'Asia/Dubai', country: 'AE' },
  { label: 'Karachi', lat: 24.861, lng: 67.01, tz: 'Asia/Karachi', country: 'PK' },
  { label: 'Delhi', lat: 28.614, lng: 77.209, tz: 'Asia/Kolkata', country: 'IN' },
  { label: 'Jakarta', lat: -6.209, lng: 106.846, tz: 'Asia/Jakarta', country: 'ID' },
  { label: 'Kuala Lumpur', lat: 3.139, lng: 101.687, tz: 'Asia/Kuala_Lumpur', country: 'MY' },
  { label: 'Tokyo', lat: 35.676, lng: 139.65, tz: 'Asia/Tokyo', country: 'JP' },
  { label: 'Sydney', lat: -33.869, lng: 151.209, tz: 'Australia/Sydney', country: 'AU' },
  { label: 'São Paulo', lat: -23.551, lng: -46.633, tz: 'America/Sao_Paulo', country: 'BR' },
  { label: 'Mexico', lat: 19.433, lng: -99.133, tz: 'America/Mexico_City', country: 'MX' },
];

export function searchCities(query: string, catalog: CityHit[] = CITY_CATALOG): CityHit[] {
  const q = query.trim().toLocaleLowerCase('fr');
  if (!q) return catalog.slice(0, 12);
  return catalog.filter((c) => c.label.toLocaleLowerCase('fr').includes(q) || c.country.toLowerCase().includes(q)).slice(0, 20);
}
