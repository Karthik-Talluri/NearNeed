import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { verifyRazorpayPaymentSignature } from '@/lib/razorpay';
import { getExpiryPolicySummary } from '@/lib/commerceConfig';

export async function POST(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || !session.userId) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const razorpayOrderId =
      typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
    const razorpayPaymentId =
      typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
    const razorpaySignature =
      typeof body.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json(
        { error: 'Missing Razorpay payment verification parameters.' },
        { status: 400 }
      );
    }

    const txRecord = await prisma.paymentTransaction.findUnique({
      where: { razorpayOrderId },
    });

    if (!txRecord || txRecord.userId !== session.userId) {
      return NextResponse.json(
        { error: 'Payment transaction not found or unauthorized.' },
        { status: 404 }
      );
    }

    // Idempotency: return existing result if this order was already verified & processed
    if (txRecord.status === 'PAID') {
      const existingOrder = txRecord.orderId
        ? await prisma.order.findUnique({ where: { id: txRecord.orderId } })
        : null;
      const existingReservation = txRecord.reservationId
        ? await prisma.reservation.findUnique({ where: { id: txRecord.reservationId } })
        : null;
      return NextResponse.json(
        {
          verified: true,
          idempotent: true,
          purpose: txRecord.purpose,
          order: existingOrder,
          reservation: existingReservation,
        },
        { status: 200 }
      );
    }

    // Verify cryptographic signature on the server
    const isSignatureValid = verifyRazorpayPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    if (!isSignatureValid) {
      await prisma.paymentTransaction.update({
        where: { id: txRecord.id },
        data: { status: 'FAILED', razorpayPaymentId, razorpaySignature },
      });
      return NextResponse.json(
        { error: 'Payment signature verification failed. Order was not created.' },
        { status: 400 }
      );
    }

    const meta = txRecord.metadata ? JSON.parse(txRecord.metadata) : {};

    const result = await prisma.$transaction(async (tx) => {
      // Atomic conditional claim on PaymentTransaction to prevent race conditions / duplicate orders
      const claimed = await tx.paymentTransaction.updateMany({
        where: { id: txRecord.id, status: 'PENDING' },
        data: {
          status: 'PAID',
          razorpayPaymentId,
          razorpaySignature,
        },
      });

      if (claimed.count === 0) {
        // Another concurrent callback already processed this transaction
        const refreshed = await tx.paymentTransaction.findUnique({ where: { id: txRecord.id } });
        const existingOrder = refreshed?.orderId
          ? await tx.order.findUnique({ where: { id: refreshed.orderId } })
          : null;
        const existingReservation = refreshed?.reservationId
          ? await tx.reservation.findUnique({ where: { id: refreshed.reservationId } })
          : null;
        return {
          idempotent: true,
          order: existingOrder,
          reservation: existingReservation,
        };
      }

      if (txRecord.purpose === 'BUY_NOW') {
        const qty = Math.max(1, Number(meta.quantity) || 1);
        const stockUpdate = await tx.product.updateMany({
          where: {
            id: txRecord.productId!,
            isActive: true,
            stock: { gte: qty },
          },
          data: {
            stock: { decrement: qty },
          },
        });

        if (stockUpdate.count === 0) {
          throw new Error('Insufficient stock to fulfill this purchase.');
        }

        const orderNumber = `NN-ORD-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const createdOrder = await tx.order.create({
          data: {
            orderNumber,
            userId: session.userId,
            storeId: txRecord.storeId,
            productId: txRecord.productId,
            quantity: qty,
            unitPrice: Number(meta.unitPrice) || txRecord.amount / qty,
            amount: txRecord.amount,
            orderType: 'BUY_NOW',
            paymentStatus: 'PAID',
            paymentProvider: 'RAZORPAY',
            razorpayOrderId,
            razorpayPaymentId,
            fulfillmentStatus: 'CONFIRMED',
            status: 'COMPLETED',
          },
        });

        await tx.paymentTransaction.update({
          where: { id: txRecord.id },
          data: { orderId: createdOrder.id },
        });

        return { idempotent: false, order: createdOrder, reservation: null };
      }

      if (txRecord.purpose === 'RESERVE_ADVANCE') {
        const qty = Math.max(1, Number(meta.quantity) || 1);
        const stockUpdate = await tx.product.updateMany({
          where: {
            id: txRecord.productId!,
            isActive: true,
            stock: { gte: qty },
          },
          data: {
            stock: { decrement: qty },
          },
        });

        if (stockUpdate.count === 0) {
          throw new Error('Insufficient stock to reserve this item.');
        }

        const reservationNumber = `NN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const expiresAt = meta.expiresAt ? new Date(meta.expiresAt) : new Date(Date.now() + 3 * 86400000);

        const createdReservation = await tx.reservation.create({
          data: {
            reservationNumber,
            userId: session.userId,
            storeId: txRecord.storeId!,
            productId: txRecord.productId!,
            quantity: qty,
            unitPrice: Number(meta.unitPrice) || 0,
            totalPrice: Number(meta.totalPrice) || txRecord.amount,
            advancePaid: txRecord.amount,
            remainingBalance: Number(meta.remainingAmount) || 0,
            durationDays: Number(meta.durationDays) || 3,
            expiresAt,
            paymentStatus: 'PAID',
            razorpayOrderId,
            razorpayPaymentId,
            refundPolicy: meta.refundPolicy || getExpiryPolicySummary(),
            status: 'PENDING',
            pickupDate: meta.pickupDate || expiresAt.toISOString().split('T')[0],
            pickupTime: meta.pickupTime || '06:00 PM',
            notes: meta.notes || null,
          },
        });

        await tx.paymentTransaction.update({
          where: { id: txRecord.id },
          data: { reservationId: createdReservation.id },
        });

        return { idempotent: false, order: null, reservation: createdReservation };
      }

      // COMPLETE_RESERVATION
      const reservation = await tx.reservation.findUnique({
        where: { id: txRecord.reservationId! },
      });

      if (!reservation || reservation.userId !== session.userId) {
        throw new Error('Reservation not found or unauthorized.');
      }

      if (reservation.status === 'COMPLETED' && reservation.convertedOrderId) {
        const existingOrder = await tx.order.findUnique({
          where: { id: reservation.convertedOrderId },
        });
        return { idempotent: true, order: existingOrder, reservation };
      }

      if (reservation.status === 'EXPIRED' || reservation.status === 'CANCELLED') {
        throw new Error(`Cannot complete reservation with status ${reservation.status}.`);
      }

      const orderNumber = `NN-ORD-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const createdOrder = await tx.order.create({
        data: {
          orderNumber,
          reservationId: reservation.id,
          userId: session.userId,
          storeId: reservation.storeId,
          productId: reservation.productId,
          quantity: reservation.quantity,
          unitPrice: reservation.unitPrice,
          amount: reservation.totalPrice,
          orderType: 'RESERVATION_COMPLETION',
          paymentStatus: 'PAID',
          paymentProvider: 'RAZORPAY',
          razorpayOrderId,
          razorpayPaymentId,
          fulfillmentStatus: 'CONFIRMED',
          status: 'COMPLETED',
        },
      });

      const updatedReservation = await tx.reservation.update({
        where: { id: reservation.id },
        data: {
          status: 'COMPLETED',
          remainingBalance: 0,
          convertedOrderId: createdOrder.id,
        },
      });

      await tx.paymentTransaction.update({
        where: { id: txRecord.id },
        data: { orderId: createdOrder.id },
      });

      return { idempotent: false, order: createdOrder, reservation: updatedReservation };
    });

    return NextResponse.json(
      {
        verified: true,
        idempotent: result.idempotent,
        purpose: txRecord.purpose,
        order: result.order,
        reservation: result.reservation,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Verify checkout error:', error);
    return NextResponse.json(
      {
        error: getSafeDatabaseErrorMessage(
          error,
          error instanceof Error ? error.message : 'Payment verification failed.'
        ),
      },
      { status: 500 }
    );
  }
}

