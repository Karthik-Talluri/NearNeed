import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { isValidIndianPinCode } from '@/lib/locationData';
import { parseValidCoordinates, geocodeIndianAddress } from '@/lib/geo';

export async function GET(request: Request) {
  try {
    const session = await getSessionUser();
    const { searchParams } = new URL(request.url);
    const mineOnly = searchParams.get('mine') === 'true';

    // If a store owner asks for their own stores, filter by their authenticated session userId
    if (session && session.role === 'STORE_OWNER' && mineOnly) {
      const stores = await prisma.store.findMany({
        where: { ownerId: session.userId },
        orderBy: { createdAt: 'desc' },
      });
      return NextResponse.json({ stores }, { status: 200 });
    }

    // Otherwise return all active stores for public catalog/search
    const stores = await prisma.store.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ stores }, { status: 200 });
  } catch (error) {
    console.error('Fetch stores error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch stores.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSessionUser();

    // 1. Security & Role Check: Only authenticated STORE_OWNER can create a store
    if (!session) {
      return NextResponse.json(
        { error: 'Authentication required to create a store.' },
        { status: 401 }
      );
    }

    if (session.role !== 'STORE_OWNER') {
      return NextResponse.json(
        { error: 'Forbidden. Only users with STORE_OWNER role can create a store.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      name,
      description,
      address,
      city,
      district,
      state,
      zipCode,
      phone,
      category,
      logoUrl,
      bannerUrl,
      lat,
      lng,
    } = body;

    // 2. Validate required store fields
    if (!name || !address || !zipCode || !phone || !category) {
      return NextResponse.json(
        { error: 'Store name, address, PIN code, phone number, and category are required.' },
        { status: 400 }
      );
    }

    if (!isValidIndianPinCode(String(zipCode))) {
      return NextResponse.json(
        { error: 'Please enter a valid 6-digit Indian PIN code.' },
        { status: 400 }
      );
    }

    let resolvedCoords = parseValidCoordinates(lat, lng);
    const isLegacyChennaiDefault =
      resolvedCoords &&
      Math.abs(resolvedCoords.lat - 13.0418) < 0.0001 &&
      Math.abs(resolvedCoords.lng - 80.2341) < 0.0001 &&
      city &&
      !String(city).toLowerCase().includes('chennai');

    if (!resolvedCoords || isLegacyChennaiDefault) {
      const geocoded = await geocodeIndianAddress({
        address: String(address).trim(),
        city: city ? String(city).trim() : undefined,
        district: district ? String(district).trim() : undefined,
        state: state ? String(state).trim() : undefined,
        zipCode: String(zipCode).trim(),
      });
      if (geocoded) {
        resolvedCoords = geocoded;
      }
    }

    // Prevent duplicate store registration for the same owner with same name & PIN code
    const duplicate = await prisma.store.findFirst({
      where: {
        ownerId: session.userId,
        name: { equals: String(name).trim(), mode: 'insensitive' },
        zipCode: String(zipCode).trim(),
      },
      select: { id: true },
    });

    if (duplicate) {
      return NextResponse.json(
        { error: 'A store with this name and PIN code is already registered under your account.' },
        { status: 409 }
      );
    }

    // 3. Security: ownerId is ALWAYS derived from session.userId, never from body input
    const newStore = await prisma.store.create({
      data: {
        ownerId: session.userId,
        name: String(name).trim(),
        description: description ? String(description).trim() : null,
        address: String(address).trim(),
        city: city ? String(city).trim() : 'Chennai, Tamil Nadu',
        district: district ? String(district).trim() : null,
        state: state ? String(state).trim() : null,
        zipCode: String(zipCode).trim(),
        lat: resolvedCoords ? resolvedCoords.lat : 13.0418,
        lng: resolvedCoords ? resolvedCoords.lng : 80.2341,
        phone: String(phone).trim(),
        rating: 5.0,
        reviewCount: 1,
        category: String(category).trim(),
        logoUrl: logoUrl || 'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?auto=format&fit=crop&q=80&w=200',
        bannerUrl: bannerUrl || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1200',
        isVerified: true,
        isActive: true,
      },
    });

    return NextResponse.json({ store: newStore }, { status: 201 });
  } catch (error) {
    console.error('Create store error:', error);
    return NextResponse.json(
      {
        error: getSafeDatabaseErrorMessage(
          error,
          'Failed to create store. Please check the fields and try again.'
        ),
      },
      { status: 500 }
    );
  }
}
