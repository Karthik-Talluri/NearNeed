import { NextResponse } from 'next/server';
import { parseValidCoordinates } from '@/lib/geo';

export const dynamic = 'force-dynamic';

interface NominatimReverseResponse {
  display_name?: string;
  address?: {
    suburb?: string;
    neighbourhood?: string;
    road?: string;
    city?: string;
    town?: string;
    village?: string;
    state_district?: string;
    county?: string;
    state?: string;
    postcode?: string;
    country_code?: string;
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const coords = parseValidCoordinates(searchParams.get('lat'), searchParams.get('lng'));

  if (!coords) {
    return NextResponse.json(
      { error: 'Valid latitude and longitude are required for reverse geocoding.' },
      { status: 400 }
    );
  }

  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.searchParams.set('lat', String(coords.lat));
    url.searchParams.set('lon', String(coords.lng));
    url.searchParams.set('format', 'json');
    url.searchParams.set('addressdetails', '1');

    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'NearNeed/1.0 (https://near-need.vercel.app)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      throw new Error(`Reverse geocoding failed (${res.status})`);
    }

    const data = (await res.json()) as NominatimReverseResponse;
    const addr = data.address || {};
    const area = addr.suburb || addr.neighbourhood || addr.road || '';
    const city = addr.city || addr.town || addr.village || addr.state_district || '';
    const district = addr.state_district || addr.county || '';
    const state = addr.state || '';
    const zipCode = addr.postcode || '';

    const readable = [area, city, state].filter(Boolean).join(', ') || data.display_name || `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`;

    return NextResponse.json(
      {
        location: {
          label: readable,
          area,
          city,
          district,
          state,
          zipCode,
          address: readable,
          lat: coords.lat,
          lng: coords.lng,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Reverse geocode error:', error);
    return NextResponse.json(
      {
        location: {
          label: `Detected Location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
          area: '',
          city: '',
          district: '',
          state: '',
          zipCode: '',
          address: `Detected Location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
          lat: coords.lat,
          lng: coords.lng,
        },
      },
      { status: 200 }
    );
  }
}

