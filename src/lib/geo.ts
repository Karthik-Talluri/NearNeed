export interface Coordinates {
  lat: number;
  lng: number;
}

/**
 * Parses and validates latitude/longitude query parameters.
 * Returns null if either coordinate is missing, non-numeric, or out of bounds.
 */
export function parseValidCoordinates(
  latInput: string | number | null | undefined,
  lngInput: string | number | null | undefined
): Coordinates | null {
  if (latInput === null || latInput === undefined || latInput === '') return null;
  if (lngInput === null || lngInput === undefined || lngInput === '') return null;

  const lat = typeof latInput === 'number' ? latInput : Number(latInput);
  const lng = typeof lngInput === 'number' ? lngInput : Number(lngInput);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (lat === 0 && lng === 0) return null;

  return { lat, lng };
}

/**
 * Computes geographic distance in kilometers using the Haversine formula,
 * rounded to 1 decimal place.
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

