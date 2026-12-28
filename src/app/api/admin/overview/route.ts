import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import { getSessionUser, isAuthorizedAdminEmail } from '@/lib/auth';
import {
  ADVANCE_PAYMENT_PERCENTAGE,
  EXPIRED_RESERVATION_POLICY,
  RESERVATION_DURATION_OPTIONS,
} from '@/lib/commerceConfig';
import { getRazorpayConfig } from '@/lib/razorpay';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (session.role !== 'ADMIN' && !isAuthorizedAdminEmail(session.email)) {
      return NextResponse.json({ error: 'Forbidden. Admin role required.' }, { status: 403 });
    }

    const [users, stores, products, orders, reservations] = await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          phone: true,
          city: true,
          createdAt: true,
          _count: { select: { stores: true, orders: true, reservations: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.store.findMany({
        include: {
          owner: { select: { id: true, name: true, email: true } },
          _count: { select: { products: true, orders: true, reservations: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.product.findMany({
        include: {
          store: { select: { id: true, name: true, city: true, state: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      prisma.order.findMany({
        include: {
          user: { select: { id: true, name: true, email: true } },
          store: { select: { id: true, name: true } },
          product: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      prisma.reservation.findMany({
        include: {
          user: { select: { id: true, name: true, email: true } },
          store: { select: { id: true, name: true } },
          product: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
    ]);

    const { isConfigured: razorpayConfigured } = getRazorpayConfig();

    return NextResponse.json(
      {
        users,
        stores,
        products,
        orders,
        reservations,
        settings: {
          advancePaymentPercentage: ADVANCE_PAYMENT_PERCENTAGE,
          expiredReservationPolicy: EXPIRED_RESERVATION_POLICY,
          durationOptionsDays: RESERVATION_DURATION_OPTIONS,
          razorpayConfigured,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Admin overview API error:', error);
    return NextResponse.json(
      { error: getSafeDatabaseErrorMessage(error, 'Failed to fetch admin overview.') },
      { status: 500 }
    );
  }
}

