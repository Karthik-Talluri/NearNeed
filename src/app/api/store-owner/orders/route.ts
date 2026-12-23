import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session || !session.userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (session.role !== 'STORE_OWNER') {
      return NextResponse.json({ error: 'Forbidden. Store Owner role required.' }, { status: 403 });
    }

    const stores = await prisma.store.findMany({
      where: { ownerId: session.userId },
      select: { id: true },
    });

    if (stores.length === 0) {
      return NextResponse.json({ orders: [] }, { status: 200 });
    }

    const storeIds = stores.map((s) => s.id);

    const orders = await prisma.order.findMany({
      where: { storeId: { in: storeIds } },
      include: {
        product: { select: { id: true, name: true, imageUrl: true } },
        store: { select: { id: true, name: true, address: true } },
        user: { select: { id: true, name: true, email: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      reservationId: o.reservationId,
      userId: o.userId,
      userName: o.user.name,
      userEmail: o.user.email,
      userPhone: o.user.phone || '',
      storeId: o.storeId,
      storeName: o.store?.name || 'My Store',
      storeAddress: o.store?.address || '',
      productId: o.productId,
      productName: o.product?.name || 'Product',
      productImage: o.product?.imageUrl || '',
      quantity: o.quantity,
      unitPrice: o.unitPrice,
      amount: o.amount,
      orderType: o.orderType,
      paymentStatus: o.paymentStatus,
      paymentProvider: o.paymentProvider,
      razorpayOrderId: o.razorpayOrderId,
      razorpayPaymentId: o.razorpayPaymentId,
      fulfillmentStatus: o.fulfillmentStatus,
      status: o.status,
      createdAt: o.createdAt.toISOString(),
    }));

    return NextResponse.json({ orders: formatted }, { status: 200 });
  } catch (error) {
    console.error('Fetch store owner orders error:', error);
    return NextResponse.json(
      { error: getSafeDatabaseErrorMessage(error, 'Failed to fetch store orders.') },
      { status: 500 }
    );
  }
}

