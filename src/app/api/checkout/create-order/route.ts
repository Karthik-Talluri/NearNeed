import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import {
  calculateAdvanceAndRemaining,
  calculateExpiryDate,
  DEFAULT_RESERVATION_DURATION_DAYS,
  getExpiryPolicySummary,
  RESERVATION_DURATION_OPTIONS,
} from '@/lib/commerceConfig';
import { createRazorpayOrder, getRazorpayConfig } from '@/lib/razorpay';
import { expireOverdueReservations } from '@/lib/reservationExpiry';

export async function POST(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || !session.userId) {
      return NextResponse.json(
        { error: 'Authentication required. Please sign in to continue.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const purpose = String(body.purpose || '').toUpperCase();

    if (!['BUY_NOW', 'RESERVE_ADVANCE', 'COMPLETE_RESERVATION'].includes(purpose)) {
      return NextResponse.json(
        { error: 'Invalid checkout purpose.' },
        { status: 400 }
      );
    }

    const { isConfigured, keyId } = getRazorpayConfig();
    if (!isConfigured) {
      return NextResponse.json(
        {
          configured: false,
          error:
            'Payment gateway (Razorpay) is not configured on this server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in environment variables to enable live/test payments.',
        },
        { status: 503 }
      );
    }

    let payableAmount = 0;
    let productId: string | null = null;
    let storeId: string | null = null;
    let reservationId: string | null = null;
    let metadataObj: Record<string, unknown> = {};

    if (purpose === 'BUY_NOW' || purpose === 'RESERVE_ADVANCE') {
      const reqProductId = typeof body.productId === 'string' ? body.productId : '';
      const quantity = Math.max(1, parseInt(String(body.quantity ?? 1), 10) || 1);

      if (!reqProductId) {
        return NextResponse.json({ error: 'Product ID is required.' }, { status: 400 });
      }

      const product = await prisma.product.findUnique({
        where: { id: reqProductId },
        include: { store: true },
      });

      if (!product || !product.isActive || !product.store?.isActive) {
        return NextResponse.json(
          { error: 'Product not found or currently unavailable.' },
          { status: 404 }
        );
      }

      if (product.stock < quantity) {
        return NextResponse.json(
          { error: `Only ${product.stock} unit(s) available in stock.` },
          { status: 400 }
        );
      }

      const totalPrice = Math.round(product.price * quantity * 100) / 100;
      productId = product.id;
      storeId = product.storeId;

      if (purpose === 'BUY_NOW') {
        payableAmount = totalPrice;
        metadataObj = {
          quantity,
          unitPrice: product.price,
          totalPrice,
          productName: product.name,
          storeName: product.store.name,
          notes: typeof body.notes === 'string' ? body.notes.slice(0, 500) : '',
        };
      } else {
        const requestedDuration = Number(body.durationDays) || DEFAULT_RESERVATION_DURATION_DAYS;
        const durationDays = RESERVATION_DURATION_OPTIONS.includes(
          requestedDuration as 1 | 3 | 5 | 7
        )
          ? requestedDuration
          : DEFAULT_RESERVATION_DURATION_DAYS;

        const { advanceAmount, remainingAmount, advancePercentage } =
          calculateAdvanceAndRemaining(totalPrice);
        const expiresAt = calculateExpiryDate(durationDays);

        payableAmount = advanceAmount;
        metadataObj = {
          quantity,
          unitPrice: product.price,
          totalPrice,
          advanceAmount,
          remainingAmount,
          advancePercentage,
          durationDays,
          expiresAt: expiresAt.toISOString(),
          refundPolicy: getExpiryPolicySummary(),
          pickupDate:
            typeof body.pickupDate === 'string' && body.pickupDate
              ? body.pickupDate
              : expiresAt.toISOString().split('T')[0],
          pickupTime:
            typeof body.pickupTime === 'string' && body.pickupTime
              ? body.pickupTime
              : '06:00 PM',
          notes: typeof body.notes === 'string' ? body.notes.slice(0, 500) : '',
          productName: product.name,
          storeName: product.store.name,
        };
      }
    } else {
      // COMPLETE_RESERVATION
      const reqResId = typeof body.reservationId === 'string' ? body.reservationId : '';
      if (!reqResId) {
        return NextResponse.json({ error: 'Reservation ID is required.' }, { status: 400 });
      }

      // Ensure overdue reservations are expired before checking validity
      await expireOverdueReservations({ userId: session.userId });

      const reservation = await prisma.reservation.findUnique({
        where: { id: reqResId },
        include: { product: true, store: true },
      });

      if (!reservation || reservation.userId !== session.userId) {
        return NextResponse.json(
          { error: 'Reservation not found or unauthorized.' },
          { status: 404 }
        );
      }

      if (reservation.status === 'EXPIRED' || (reservation.expiresAt && reservation.expiresAt < new Date())) {
        return NextResponse.json(
          { error: 'This reservation has expired and can no longer be completed.' },
          { status: 400 }
        );
      }

      if (reservation.status === 'COMPLETED' || reservation.convertedOrderId) {
        return NextResponse.json(
          { error: 'This reservation has already been completed into an order.' },
          { status: 400 }
        );
      }

      if (reservation.status === 'CANCELLED') {
        return NextResponse.json(
          { error: 'Cancelled reservations cannot be completed.' },
          { status: 400 }
        );
      }

      const remaining =
        reservation.remainingBalance > 0
          ? reservation.remainingBalance
          : Math.max(0, reservation.totalPrice - reservation.advancePaid);

      if (remaining <= 0) {
        return NextResponse.json(
          { error: 'No remaining balance due for this reservation.' },
          { status: 400 }
        );
      }

      payableAmount = Math.round(remaining * 100) / 100;
      reservationId = reservation.id;
      productId = reservation.productId;
      storeId = reservation.storeId;
      metadataObj = {
        reservationId: reservation.id,
        reservationNumber: reservation.reservationNumber,
        quantity: reservation.quantity,
        unitPrice: reservation.unitPrice,
        totalPrice: reservation.totalPrice,
        advancePaid: reservation.advancePaid,
        remainingAmount: payableAmount,
        productName: reservation.product.name,
        storeName: reservation.store.name,
      };
    }

    const amountInPaise = Math.round(payableAmount * 100);
    if (amountInPaise < 100) {
      return NextResponse.json(
        { error: 'Payable amount must be at least ₹1.00.' },
        { status: 400 }
      );
    }

    const receipt = `nn_${purpose.toLowerCase().slice(0, 8)}_${Date.now()}`;
    const razorpayOrder = await createRazorpayOrder({
      amountInPaise,
      currency: 'INR',
      receipt,
      notes: {
        userId: session.userId,
        purpose,
        productId: productId || '',
        reservationId: reservationId || '',
      },
    });

    const txRecord = await prisma.paymentTransaction.create({
      data: {
        userId: session.userId,
        purpose,
        amount: payableAmount,
        currency: 'INR',
        status: 'PENDING',
        razorpayOrderId: razorpayOrder.id,
        productId,
        storeId,
        reservationId,
        metadata: JSON.stringify(metadataObj),
      },
    });

    return NextResponse.json(
      {
        configured: true,
        keyId,
        transactionId: txRecord.id,
        razorpayOrderId: razorpayOrder.id,
        amount: payableAmount,
        amountInPaise,
        currency: 'INR',
        purpose,
        summary: metadataObj,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create checkout order error:', error);
    return NextResponse.json(
      {
        error: getSafeDatabaseErrorMessage(
          error,
          error instanceof Error ? error.message : 'Failed to initialize checkout.'
        ),
      },
      { status: 500 }
    );
  }
}

