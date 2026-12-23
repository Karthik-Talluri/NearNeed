import { prisma } from '@/lib/prisma';
import { computeExpiryRefund, getExpiryPolicySummary } from '@/lib/commerceConfig';

/**
 * Finds and expires overdue active reservations atomically:
 * - Marks status = EXPIRED
 * - Releases reserved inventory back to Product.stock exactly once (inventoryReleased = false guard)
 * - Records refund status/amount according to the configured expiry policy
 */
export async function expireOverdueReservations(scope?: {
  userId?: string;
  storeIds?: string[];
}): Promise<number> {
  const now = new Date();

  const whereClause: Record<string, unknown> = {
    status: { in: ['PENDING', 'APPROVED', 'READY_FOR_PICKUP'] },
    expiresAt: { lt: now },
    inventoryReleased: false,
  };

  if (scope?.userId) {
    whereClause.userId = scope.userId;
  }
  if (scope?.storeIds && scope.storeIds.length > 0) {
    whereClause.storeId = { in: scope.storeIds };
  }

  const overdue = await prisma.reservation.findMany({
    where: whereClause,
    select: {
      id: true,
      productId: true,
      quantity: true,
      advancePaid: true,
    },
  });

  let expiredCount = 0;

  for (const res of overdue) {
    const { refundStatus, refundAmount } = computeExpiryRefund(res.advancePaid);

    const updated = await prisma.$transaction(async (tx) => {
      // Atomic conditional update prevents double stock restoration or double refunds
      const result = await tx.reservation.updateMany({
        where: {
          id: res.id,
          inventoryReleased: false,
          status: { in: ['PENDING', 'APPROVED', 'READY_FOR_PICKUP'] },
        },
        data: {
          status: 'EXPIRED',
          inventoryReleased: true,
          refundStatus,
          refundAmount,
          refundedAt: refundAmount > 0 ? now : null,
          refundPolicy: getExpiryPolicySummary(),
        },
      });

      if (result.count === 1) {
        await tx.product.update({
          where: { id: res.productId },
          data: { stock: { increment: res.quantity } },
        });
        return true;
      }
      return false;
    });

    if (updated) expiredCount += 1;
  }

  return expiredCount;
}

