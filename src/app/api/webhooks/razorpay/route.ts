import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyRazorpayWebhookSignature } from '@/lib/razorpay';

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-razorpay-signature') || '';

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
    }

    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            status?: string;
          };
        };
      };
    };

    const paymentEntity = event?.payload?.payment?.entity;
    const razorpayOrderId = paymentEntity?.order_id;
    const razorpayPaymentId = paymentEntity?.id;

    if (!razorpayOrderId) {
      return NextResponse.json({ received: true }, { status: 200 });
    }

    if (event.event === 'payment.failed') {
      await prisma.paymentTransaction.updateMany({
        where: { razorpayOrderId, status: 'PENDING' },
        data: {
          status: 'FAILED',
          ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
        },
      });
    } else if (event.event === 'payment.captured' && razorpayPaymentId) {
      // Idempotently record payment id if not yet verified; client /verify handles fulfillment
      await prisma.paymentTransaction.updateMany({
        where: { razorpayOrderId, status: 'PENDING' },
        data: {
          razorpayPaymentId,
        },
      });
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error('Razorpay webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}

