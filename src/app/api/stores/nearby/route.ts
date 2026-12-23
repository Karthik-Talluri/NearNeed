import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import { calculateHaversineDistanceKm, parseValidCoordinates } from '@/lib/geo';

export const dynamic = 'force-dynamic';

function buildProductTokenFilter(token: string) {
  return {
    OR: [
      { name: { contains: token, mode: 'insensitive' as const } },
      { description: { contains: token, mode: 'insensitive' as const } },
      { category: { contains: token, mode: 'insensitive' as const } },
      { tags: { hasSome: [token, token.toLowerCase(), token.toUpperCase()] } },
    ],
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const userCoords = parseValidCoordinates(
      searchParams.get('lat'),
      searchParams.get('lng')
    );
    const radiusRaw = searchParams.get('radius') ?? searchParams.get('maxDistance');
    const parsedRadius = radiusRaw !== null && radiusRaw !== '' ? Number(radiusRaw) : null;
    const radius =
      parsedRadius !== null && Number.isFinite(parsedRadius) && parsedRadius > 0
        ? parsedRadius
        : null;

    const category = searchParams.get('category')?.trim() || '';
    const q = searchParams.get('q')?.trim() || searchParams.get('query')?.trim() || '';
    const inStockOnly = searchParams.get('inStock') === 'true';

    const productWhere: Record<string, unknown> = {
      isActive: true,
    };

    if (inStockOnly) {
      productWhere.stock = { gt: 0 };
    }

    if (category && category.toLowerCase() !== 'all') {
      productWhere.category = {
        equals: category,
        mode: 'insensitive',
      };
    }

    if (q) {
      const tokens = q.split(/\s+/).filter(Boolean);
      if (tokens.length === 1) {
        Object.assign(productWhere, buildProductTokenFilter(tokens[0]));
      } else if (tokens.length > 1) {
        productWhere.AND = tokens.map(buildProductTokenFilter);
      }
    }

    const whereClause: Record<string, unknown> = {
      isActive: true,
    };

    if (q) {
      whereClause.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { address: { contains: q, mode: 'insensitive' } },
        { city: { contains: q, mode: 'insensitive' } },
        { products: { some: productWhere } },
      ];
      if (category && category.toLowerCase() !== 'all') {
        whereClause.AND = [
          {
            OR: [
              { category: { equals: category, mode: 'insensitive' } },
              { products: { some: productWhere } },
            ],
          },
        ];
      }
    } else if (category && category.toLowerCase() !== 'all') {
      whereClause.OR = [
        { category: { equals: category, mode: 'insensitive' } },
        { products: { some: productWhere } },
      ];
    }

    const stores = await prisma.store.findMany({
      where: whereClause,
      include: {
        products: {
          where: productWhere,
          select: {
            id: true,
            name: true,
            price: true,
            stock: true,
            category: true,
            imageUrl: true,
          },
          orderBy: [{ stock: 'desc' }, { createdAt: 'desc' }],
          take: 6,
        },
        _count: {
          select: { products: { where: { isActive: true } } },
        },
      },
    });

    // Deduplicate by store ID defensively and compute distance only with valid coordinates
    const seenStoreIds = new Set<string>();
    const formattedStores = [];

    for (const store of stores) {
      if (seenStoreIds.has(store.id)) continue;
      seenStoreIds.add(store.id);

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

      if (userCoords && radius !== null) {
        if (distanceKm === null || distanceKm > radius) {
          continue;
        }
      }

      formattedStores.push({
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
        locationFallback: distanceKm === null,
        activeProductsCount: store._count.products,
        matchingProducts: store.products,
      });
    }

    // Sort by distance when reliable coordinates are available; otherwise sort by matching products, active count, rating
    formattedStores.sort((a, b) => {
      if (userCoords) {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
      }
      if (b.matchingProducts.length !== a.matchingProducts.length) {
        return b.matchingProducts.length - a.matchingProducts.length;
      }
      if (b.activeProductsCount !== a.activeProductsCount) {
        return b.activeProductsCount - a.activeProductsCount;
      }
      if (b.rating !== a.rating) return b.rating - a.rating;
      return a.name.localeCompare(b.name);
    });

    return NextResponse.json(
      {
        stores: formattedStores,
        locationAvailable: Boolean(userCoords),
        total: formattedStores.length,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Nearby stores API error:', error);
    return NextResponse.json(
      {
        error: getSafeDatabaseErrorMessage(
          error,
          'An unexpected error occurred while fetching nearby stores.'
        ),
      },
      { status: 500 }
    );
  }
}
