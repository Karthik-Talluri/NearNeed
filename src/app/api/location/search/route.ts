import { NextResponse } from 'next/server';
import { INDIAN_CITIES_DIRECTORY, IndianLocationOption } from '@/lib/locationData';

export const dynamic = 'force-dynamic';

interface NominatimSearchResult {
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    suburb?: string;
    neighbourhood?: string;
    city?: string;
    town?: string;
    village?: string;
    state_district?: string;
    county?: string;
    state?: string;
    postcode?: string;
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q')?.trim() || '';
  const state = searchParams.get('state')?.trim() || '';

  if (!q && !state) {
    return NextResponse.json(
      { locations: INDIAN_CITIES_DIRECTORY.slice(0, 12), source: 'directory' },
      { status: 200 }
    );
  }

  const queryText = [q, state, 'India'].filter(Boolean).join(', ');

  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', queryText);
    url.searchParams.set('countrycodes', 'in');
    url.searchParams.set('format', 'json');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('limit', '8');

    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'NearNeed/1.0 (https://near-need.vercel.app)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(5000),
    });

    if (res.ok) {
      const data = (await res.json()) as NominatimSearchResult[];
      const mapped: IndianLocationOption[] = data
        .map((item) => {
          const addr = item.address || {};
          const city =
            addr.city || addr.town || addr.village || addr.state_district || addr.county || q || '';
          const area = addr.suburb || addr.neighbourhood || '';
          const resolvedState = addr.state || state || '';
          const lat = Number(item.lat);
          const lng = Number(item.lon);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

          const labelParts = [area, city, resolvedState].filter(Boolean);
          return {
            label: labelParts.join(', ') || item.display_name,
            area,
            city,
            district: addr.state_district || addr.county || '',
            state: resolvedState,
            zipCode: addr.postcode || '',
            address: item.display_name,
            lat,
            lng,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (mapped.length > 0) {
        return NextResponse.json({ locations: mapped, source: 'nominatim' }, { status: 200 });
      }
    }
  } catch (err) {
    console.warn('Nominatim location search fallback:', err);
  }

  // Fallback to India-wide directory filtering
  const qLower = q.toLowerCase();
  const stateLower = state.toLowerCase();
  const filtered = INDIAN_CITIES_DIRECTORY.filter((loc) => {
    const matchesState = !stateLower || loc.state.toLowerCase() === stateLower;
    const matchesQuery =
      !qLower ||
      loc.city.toLowerCase().includes(qLower) ||
      loc.state.toLowerCase().includes(qLower) ||
      loc.label.toLowerCase().includes(qLower);
    return matchesState && matchesQuery;
  });

  return NextResponse.json({ locations: filtered, source: 'directory' }, { status: 200 });
}

