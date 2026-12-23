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
      { store: { name: { contains: token, mode: 'insensitive' as const } } },
    ],
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q')?.trim() || '';
    const category = searchParams.get('category')?.trim() || '';
    const inStockOnly = searchParams.get('inStock') !== 'false';
    const userCoords = parseValidCoordinates(
      searchParams.get('lat'),
      searchParams.get('lng')
    );

    const maxDistanceRaw = searchParams.get('maxDistance') ?? searchParams.get('radius');
    const parsedMaxDist = maxDistanceRaw !== null && maxDistanceRaw !== '' ? Number(maxDistanceRaw) : null;
    const maxDistanceKm = parsedMaxDist !== null && Number.isFinite(parsedMaxDist) && parsedMaxDist > 0
      ? parsedMaxDist
      : null;

    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(Math.max(1, parseInt(searchParams.get('limit') || '24', 10) || 24), 100);
    const sortBy = searchParams.get('sortBy') || (userCoords ? 'distance' : 'newest');

    const whereClause: Record<string, unknown> = {
      isActive: true,
      store: {
        isActive: true,
      },
    };

    if (inStockOnly) {
      whereClause.stock = { gt: 0 };
    }

    if (category && category.toLowerCase() !== 'all') {
      whereClause.category = {
        equals: category,
        mode: 'insensitive',
      };
    }

    if (q) {
      const tokens = q.split(/\s+/).filter(Boolean);
      if (tokens.length === 1) {
        Object.assign(whereClause, buildProductTokenFilter(tokens[0]));
      } else if (tokens.length > 1) {
        whereClause.AND = tokens.map(buildProductTokenFilter);
      }
    }

    const products = await prisma.product.findMany({
      where: whereClause,
      include: {
        store: {
          select: {
            id: true,
            name: true,
            address: true,
            city: true,
            phone: true,
            rating: true,
            lat: true,
            lng: true,
            isActive: true,
          },
        },
      },
      take: 500,
      orderBy: {
        createdAt: 'desc',
      },
    });

    let formattedProducts = products.map((p) => {
      const storeCoords = p.store ? parseValidCoordinates(p.store.lat, p.store.lng) : null;
      const storeDist =
        userCoords && storeCoords
          ? calculateHaversineDistanceKm(
              userCoords.lat,
              userCoords.lng,
              storeCoords.lat,
              storeCoords.lng
            )
          : null;

      return {
        id: p.id,
        storeId: p.storeId,
        storeName: p.store?.name || 'Local Store',
        storeAddress: p.store?.address || '',
        storeCity: p.store?.city || '',
        storePhone: p.store?.phone || '',
        storeDistanceKm: storeDist,
        name: p.name || '',
        description: p.description || '',
        category: p.category || '',
        price: p.price ?? 0,
        sku: p.sku || '',
        stock: p.stock ?? 0,
        imageUrl: p.imageUrl || '',
        tags: Array.isArray(p.tags) ? p.tags : [],
        isActive: p.isActive ?? true,
        createdAt: p.createdAt,
      };
    });

    // Apply distance filter only when reliable user & store coordinates exist
    if (userCoords && maxDistanceKm !== null) {
      formattedProducts = formattedProducts.filter(
        (p) => p.storeDistanceKm !== null && p.storeDistanceKm <= maxDistanceKm
      );
    }

    // Sort results consistently before pagination
    formattedProducts.sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'distance' && userCoords) {
        if (a.storeDistanceKm === null && b.storeDistanceKm === null) return 0;
        if (a.storeDistanceKm === null) return 1;
        if (b.storeDistanceKm === null) return -1;
        if (a.storeDistanceKm !== b.storeDistanceKm) {
          return a.storeDistanceKm - b.storeDistanceKm;
        }
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const total = formattedProducts.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;
    const paginatedProducts = formattedProducts.slice(offset, offset + limit).map(({ createdAt: _createdAt, ...rest }) => rest);

    return NextResponse.json(
      {
        products: paginatedProducts,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasMore: offset + paginatedProducts.length < total,
        },
        locationAvailable: Boolean(userCoords),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Product search error:', error);
    return NextResponse.json(
      {
        error: getSafeDatabaseErrorMessage(
          error,
          'An unexpected error occurred while searching products in the database.'
        ),
      },
      { status: 500 }
    );
  }
}
