export interface City {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

/** CABA and the 23 Argentine provincial capitals: manual fallback when geolocation is denied. */
export const CITIES: readonly City[] = [
  { id: 'caba', name: 'Ciudad Autónoma de Buenos Aires', lat: -34.6, lng: -58.38 },
  { id: 'la-plata', name: 'La Plata', lat: -34.92, lng: -57.95 },
  { id: 'catamarca', name: 'San Fernando del Valle de Catamarca', lat: -28.47, lng: -65.78 },
  { id: 'resistencia', name: 'Resistencia', lat: -27.46, lng: -58.98 },
  { id: 'rawson', name: 'Rawson', lat: -43.3, lng: -65.1 },
  { id: 'cordoba', name: 'Córdoba', lat: -31.42, lng: -64.18 },
  { id: 'corrientes', name: 'Corrientes', lat: -27.47, lng: -58.83 },
  { id: 'parana', name: 'Paraná', lat: -31.73, lng: -60.53 },
  { id: 'formosa', name: 'Formosa', lat: -26.18, lng: -58.17 },
  { id: 'jujuy', name: 'San Salvador de Jujuy', lat: -24.19, lng: -65.3 },
  { id: 'santa-rosa', name: 'Santa Rosa', lat: -36.62, lng: -64.29 },
  { id: 'la-rioja', name: 'La Rioja', lat: -29.41, lng: -66.86 },
  { id: 'mendoza', name: 'Mendoza', lat: -32.89, lng: -68.83 },
  { id: 'posadas', name: 'Posadas', lat: -27.37, lng: -55.9 },
  { id: 'neuquen', name: 'Neuquén', lat: -38.95, lng: -68.06 },
  { id: 'viedma', name: 'Viedma', lat: -40.81, lng: -62.99 },
  { id: 'salta', name: 'Salta', lat: -24.79, lng: -65.41 },
  { id: 'san-juan', name: 'San Juan', lat: -31.54, lng: -68.54 },
  { id: 'san-luis', name: 'San Luis', lat: -33.3, lng: -66.34 },
  { id: 'rio-gallegos', name: 'Río Gallegos', lat: -51.62, lng: -69.22 },
  { id: 'santa-fe', name: 'Santa Fe', lat: -31.63, lng: -60.7 },
  { id: 'santiago-del-estero', name: 'Santiago del Estero', lat: -27.79, lng: -64.26 },
  { id: 'ushuaia', name: 'Ushuaia', lat: -54.8, lng: -68.3 },
  { id: 'tucuman', name: 'San Miguel de Tucumán', lat: -26.82, lng: -65.22 },
];

export function findCity(id: string): City | undefined {
  return CITIES.find((c) => c.id === id);
}

const EARTH_RADIUS_KM = 6371;

/** Great-circle distance in km. */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

export function nearestCity(lat: number, lng: number): City {
  return CITIES.reduce((best, c) =>
    distanceKm(lat, lng, c.lat, c.lng) < distanceKm(lat, lng, best.lat, best.lng) ? c : best,
  );
}
