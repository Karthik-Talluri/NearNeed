import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { parseValidCoordinates } from '@/lib/geo';
import { isValidIndianPinCode } from '@/lib/locationData';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (session.role !== 'STORE_OWNER') {
      return NextResponse.json({ error: 'Forbidden. Store Owner role required.' }, { status: 403 });
    }

    const stores = await prisma.store.findMany({
      where: { ownerId: session.userId },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ stores }, { status: 200 });
  } catch (error) {
    console.error('Fetch store-owner store error:', error);
    return NextResponse.json(
      { error: getSafeDatabaseErrorMessage(error, 'Failed to fetch store profile.') },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (session.role !== 'STORE_OWNER') {
      return NextResponse.json({ error: 'Forbidden. Store Owner role required.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const ownerStores = await prisma.store.findMany({
      where: { ownerId: session.userId },
      orderBy: { createdAt: 'desc' },
    });

    if (ownerStores.length === 0) {
      return NextResponse.json(
        { error: 'No store registered for this account.' },
        { status: 404 }
      );
    }

    const targetStore = body.storeId
      ? ownerStores.find((s) => s.id === body.storeId)
      : ownerStores[0];

    if (!targetStore) {
      return NextResponse.json(
        { error: 'Store not found or does not belong to your account.' },
        { status: 403 }
      );
    }

    const updateData: Record<string, unknown> = {};
    if (typeof body.name === 'string' && body.name.trim()) updateData.name = body.name.trim();
    if (typeof body.description === 'string') updateData.description = body.description.trim();
    if (typeof body.address === 'string' && body.address.trim()) updateData.address = body.address.trim();
    if (typeof body.city === 'string' && body.city.trim()) updateData.city = body.city.trim();
    if (typeof body.district === 'string') updateData.district = body.district.trim() || null;
    if (typeof body.state === 'string') updateData.state = body.state.trim() || null;
    if (typeof body.phone === 'string' && body.phone.trim()) updateData.phone = body.phone.trim();
    if (typeof body.category === 'string' && body.category.trim()) updateData.category = body.category.trim();

    if (typeof body.zipCode === 'string' && body.zipCode.trim()) {
      const pin = body.zipCode.trim();
      if (!isValidIndianPinCode(pin)) {
        return NextResponse.json(
          { error: 'Please enter a valid 6-digit Indian PIN code.' },
          { status: 400 }
        );
      }
      updateData.zipCode = pin;
    }

    if (body.lat !== undefined || body.lng !== undefined) {
      const coords = parseValidCoordinates(body.lat, body.lng);
      if (!coords) {
        return NextResponse.json(
          { error: 'Invalid latitude or longitude coordinates.' },
          { status: 400 }
        );
      }
      updateData.lat = coords.lat;
      updateData.lng = coords.lng;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: 'No valid fields provided to update.' }, { status: 400 });
    }

    const updatedStore = await prisma.store.update({
      where: { id: targetStore.id },
      data: updateData,
    });

    return NextResponse.json({ store: updatedStore }, { status: 200 });
  } catch (error) {
    console.error('Update store profile error:', error);
    return NextResponse.json(
      { error: getSafeDatabaseErrorMessage(error, 'Failed to update store profile.') },
      { status: 500 }
    );
  }
}

