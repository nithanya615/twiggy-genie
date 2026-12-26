import { CITY_COORDINATES, MINUTES_PER_KM, PICKUP_BUFFER_MINUTES, type City } from './constants.js';

export interface Coordinates {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

/**
 * Calculates delivery ETA in minutes using maximum dish prep time plus
 * Haversine travel time (~2.5 min/km) plus 3 minutes pickup buffer.
 */
export function calculateEtaMinutes(
  prepMinutes: number | readonly number[],
  restaurantCoords: Coordinates,
  userCoords: Coordinates,
): number {
  const maxPrep =
    typeof prepMinutes === 'number'
      ? Number.isFinite(prepMinutes)
        ? Math.max(5, prepMinutes)
        : 15
      : Math.max(10, ...prepMinutes.map((p) => (Number.isFinite(p) ? p : 15)));

  const distanceKm = haversineDistanceKm(restaurantCoords, userCoords);
  const travelMinutes = distanceKm * MINUTES_PER_KM;
  return Math.max(12, Math.ceil(maxPrep + travelMinutes + PICKUP_BUFFER_MINUTES));
}

export function getCityCoordinates(city: string): Coordinates {
  const match = Object.keys(CITY_COORDINATES).find(
    (c) => c.toLowerCase() === city.trim().toLowerCase(),
  ) as City | undefined;
  if (match) {
    const { lat, lng } = CITY_COORDINATES[match];
    return { lat, lng };
  }
  return { lat: CITY_COORDINATES.Bengaluru.lat, lng: CITY_COORDINATES.Bengaluru.lng };
}

export function normalizeCityName(city: string): City | null {
  const match = Object.keys(CITY_COORDINATES).find(
    (c) => c.toLowerCase() === city.trim().toLowerCase(),
  ) as City | undefined;
  return match ?? null;
}
