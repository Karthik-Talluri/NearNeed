import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  READY_FOR_PICKUP: ['CONFIRMED'],
  PICKED_UP: ['CONFIRMED', 'READY_FOR_PICKUP'],
};

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session || !session.userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (session.role !== 'STORE_OWNER') {
      return NextResponse.json({ error: 'Forbidden. Store Owner role required.' }, { status: 403 });
    }

    const { id: orderId } = await params;
    const body = await request.json().catch(() => ({}));
    const targetStatus = String(body.fulfillmentStatus || '').toUpperCase();

    const allowedPrev = ALLOWED_TRANSITIONS[targetStatus];
    if (!allowedPrev) {
      return NextResponse.json({ error: 'Invalid target fulfillment status.' }, { status: 400 });
    }

    const stores = await prisma.store.findMany({
      where: { ownerId: session.userId },
      select: { id: true },
    });
    const storeIds = stores.map((s) => s.id);

    const existing = await prisma.order.findUnique({ where: { id: orderId } });
    if (!existing || !existing.storeId || !storeIds.includes(existing.storeId)) {
      return NextResponse.json({ error: 'Order not found or unauthorized.' }, { status: 404 });
    }

    if (!allowedPrev.includes(existing.fulfillmentStatus)) {
      return NextResponse.json(
        { error: `Cannot transition order from ${existing.fulfillmentStatus} to ${targetStatus}.` },
        { status: 400 }
      );
    }

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: { fulfillmentStatus: targetStatus },
    });

    return NextResponse.json({ order: updated }, { status: 200 });
  } catch (error) {
    console.error('Update store owner order error:', error);
    return NextResponse.json({ error: 'Failed to update order status.' }, { status: 500 });
  }
}

