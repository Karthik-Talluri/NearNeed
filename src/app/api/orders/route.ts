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

    const orders = await prisma.order.findMany({
      where: { userId: session.userId },
      include: {
        product: { select: { id: true, name: true, imageUrl: true } },
        store: { select: { id: true, name: true, address: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      reservationId: o.reservationId,
      userId: o.userId,
      storeId: o.storeId,
      storeName: o.store?.name || 'Local Store',
      storeAddress: o.store?.address || '',
      productId: o.productId,
      productName: o.product?.name || 'Purchased Item',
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
    console.error('Fetch customer orders error:', error);
    return NextResponse.json(
      { error: getSafeDatabaseErrorMessage(error, 'Failed to fetch orders.') },
      { status: 500 }
    );
  }
}

