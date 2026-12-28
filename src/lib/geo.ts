import { INDIAN_CITIES_DIRECTORY } from '@/lib/locationData';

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

/**
 * Resolves coordinates for an Indian store address/city/state using Nominatim
 * and falls back to the built-in Indian cities directory.
 */
export async function geocodeIndianAddress(params: {
  address?: string;
  city?: string;
  district?: string;
  state?: string;
  zipCode?: string;
}): Promise<Coordinates | null> {
  const queries = [
    [params.address, params.city, params.district, params.state, params.zipCode, 'India']
      .filter(Boolean)
      .join(', '),
    [params.city, params.state, 'India'].filter(Boolean).join(', '),
  ].filter(Boolean);

  for (const queryText of queries) {
    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('q', queryText);
      url.searchParams.set('countrycodes', 'in');
      url.searchParams.set('format', 'json');
      url.searchParams.set('limit', '1');

      const res = await fetch(url.toString(), {
        headers: {
          'User-Agent': 'NearNeed/1.0 (https://near-need.vercel.app)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(4000),
      });

      if (res.ok) {
        const data = (await res.json()) as Array<{ lat?: string; lon?: string }>;
        if (data[0]) {
          const parsed = parseValidCoordinates(data[0].lat, data[0].lon);
          if (parsed) return parsed;
        }
      }
    } catch {
      // Fallback to local Indian cities directory below
    }
  }

  const cityLower = (params.city || '').trim().toLowerCase();
  const stateLower = (params.state || '').trim().toLowerCase();
  if (cityLower) {
    const cityMatch = INDIAN_CITIES_DIRECTORY.find(
      (loc) =>
        loc.city.toLowerCase() === cityLower ||
        loc.label.toLowerCase().includes(cityLower)
    );
    if (cityMatch) return { lat: cityMatch.lat, lng: cityMatch.lng };
  }
  if (stateLower) {
    const stateMatch = INDIAN_CITIES_DIRECTORY.find(
      (loc) => loc.state.toLowerCase() === stateLower
    );
    if (stateMatch) return { lat: stateMatch.lat, lng: stateMatch.lng };
  }

  return null;
}

