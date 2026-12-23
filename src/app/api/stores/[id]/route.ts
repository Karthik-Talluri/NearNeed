import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { calculateHaversineDistanceKm, parseValidCoordinates } from '@/lib/geo';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: storeId } = await params;
    const { searchParams } = new URL(request.url);
    const userCoords = parseValidCoordinates(
      searchParams.get('lat'),
      searchParams.get('lng')
    );

    if (!storeId) {
      return NextResponse.json(
        { error: 'Store ID is required' },
        { status: 400 }
      );
    }

    const store = await prisma.store.findUnique({
      where: { id: storeId },
      include: {
        products: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!store || !store.isActive) {
      return NextResponse.json(
        { error: 'Store not found or inactive' },
        { status: 404 }
      );
    }

    const storeCoords = parseValidCoordinates(store.lat, store.lng);
    const distanceKm =
      userCoords && storeCoords
        ? calculateHaversineDistanceKm(
            userCoords.lat,
            userCoords.lng,
            storeCoords.lat,
            storeCoords.lng
          )
        : null;

    const formattedStore = {
      id: store.id,
      ownerId: store.ownerId,
      name: store.name,
      description: store.description || '',
      address: store.address,
      city: store.city,
      zipCode: store.zipCode,
      phone: store.phone,
      lat: store.lat,
      lng: store.lng,
      rating: store.rating,
      reviewCount: store.reviewCount,
      category: store.category,
      logoUrl: store.logoUrl || '',
      bannerUrl: store.bannerUrl || '',
      isVerified: store.isVerified,
      isActive: store.isActive,
      hours: 'Mon-Sun: 9:00 AM - 9:00 PM',
      distanceKm,
    };

    const formattedProducts = store.products.map((p) => ({
      id: p.id,
      storeId: p.storeId,
      storeName: store.name,
      storeAddress: store.address,
      storeCity: store.city,
      storePhone: store.phone,
      storeDistanceKm: distanceKm,
      name: p.name,
      description: p.description,
      category: p.category,
      price: p.price,
      sku: p.sku || '',
      stock: p.stock,
      imageUrl: p.imageUrl,
      tags: p.tags || [],
      isActive: p.isActive,
    }));

    return NextResponse.json(
      { store: formattedStore, products: formattedProducts },
      { status: 200 }
    );
  } catch (error) {
    console.error('Fetch store details error:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred while fetching store details.' },
      { status: 500 }
    );
  }
}
