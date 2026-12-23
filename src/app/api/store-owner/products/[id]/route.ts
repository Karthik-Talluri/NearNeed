import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

// Shared ownership-verification helper supporting owners with one or multiple stores.
async function resolveOwnerStoreIds(
  session: { userId: string; role: string } | null
): Promise<{ storeIds: string[] } | NextResponse> {
  if (!session) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 }
    );
  }
  if (session.role !== 'STORE_OWNER') {
    return NextResponse.json(
      { error: 'Forbidden. Store Owner role required.' },
      { status: 403 }
    );
  }
  const stores = await prisma.store.findMany({
    where: { ownerId: session.userId },
    select: { id: true },
  });
  if (stores.length === 0) {
    return NextResponse.json(
      { error: 'No store registered for this store owner.' },
      { status: 403 }
    );
  }
  return { storeIds: stores.map((s) => s.id) };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getSessionUser();
    const ownerResult = await resolveOwnerStoreIds(session);
    if (ownerResult instanceof NextResponse) return ownerResult;
    const { storeIds } = ownerResult;

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        store: {
          select: { id: true, name: true },
        },
      },
    });

    if (!product || !storeIds.includes(product.storeId)) {
      return NextResponse.json(
        { error: 'Product not found or does not belong to your store.' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { product: { ...product, storeName: product.store?.name || 'My Store' } },
      { status: 200 }
    );
  } catch (error) {
    console.error('Fetch single product error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch product.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getSessionUser();
    const ownerResult = await resolveOwnerStoreIds(session);
    if (ownerResult instanceof NextResponse) return ownerResult;
    const { storeIds } = ownerResult;

    const existingProduct = await prisma.product.findUnique({ where: { id } });
    if (!existingProduct || !storeIds.includes(existingProduct.storeId)) {
      return NextResponse.json(
        { error: 'Product not found or does not belong to your store.' },
        { status: 404 }
      );
    }

    const body = await request.json();
    const updateData: Record<string, unknown> = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length < 2 || name.length > 200)
        return NextResponse.json(
          { error: 'Product name must be between 2 and 200 characters.' },
          { status: 400 }
        );
      updateData.name = name;
    }
    if (body.description !== undefined)
      updateData.description = String(body.description).slice(0, 2000);
    if (body.category !== undefined) updateData.category = String(body.category);
    if (body.price !== undefined) {
      const price = Number(body.price);
      if (isNaN(price) || price < 0)
        return NextResponse.json(
          { error: 'Price must be a valid non-negative number.' },
          { status: 400 }
        );
      updateData.price = price;
    }
    if (body.sku !== undefined) updateData.sku = String(body.sku).slice(0, 100);
    if (body.stock !== undefined) {
      const stock = parseInt(String(body.stock), 10);
      if (isNaN(stock) || stock < 0)
        return NextResponse.json(
          { error: 'Stock quantity must be a valid non-negative integer.' },
          { status: 400 }
        );
      updateData.stock = stock;
    }
    if (body.imageUrl !== undefined) {
      const url = String(body.imageUrl).trim();
      if (url && !url.startsWith('http'))
        return NextResponse.json(
          { error: 'Image URL must start with http:// or https://' },
          { status: 400 }
        );
      updateData.imageUrl = url;
    }
    if (body.tags !== undefined && Array.isArray(body.tags)) updateData.tags = body.tags;
    if (body.isActive !== undefined) updateData.isActive = Boolean(body.isActive);

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: 'No valid fields provided to update.' },
        { status: 400 }
      );
    }

    const updatedProduct = await prisma.product.update({
      where: { id },
      data: updateData,
      include: {
        store: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json(
      {
        product: {
          ...updatedProduct,
          storeName: updatedProduct.store?.name || 'My Store',
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Update product error:', error);
    return NextResponse.json(
      { error: 'Failed to update product.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getSessionUser();
    const ownerResult = await resolveOwnerStoreIds(session);
    if (ownerResult instanceof NextResponse) return ownerResult;
    const { storeIds } = ownerResult;

    const existingProduct = await prisma.product.findUnique({ where: { id } });
    if (!existingProduct || !storeIds.includes(existingProduct.storeId)) {
      return NextResponse.json(
        { error: 'Product not found or does not belong to your store.' },
        { status: 404 }
      );
    }

    const deactivatedProduct = await prisma.product.update({
      where: { id },
      data: { isActive: false },
      include: {
        store: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json(
      {
        product: {
          ...deactivatedProduct,
          storeName: deactivatedProduct.store?.name || 'My Store',
        },
        message: 'Product deactivated successfully.',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Deactivate product error:', error);
    return NextResponse.json(
      { error: 'Failed to deactivate product.' },
      { status: 500 }
    );
  }
}
