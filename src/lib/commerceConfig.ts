export type ExpiryRefundPolicy = 'FULL_REFUND' | 'PARTIAL_REFUND' | 'FORFEIT';

const rawAdvancePct = Number(process.env.NEARNEED_ADVANCE_PERCENTAGE ?? 10);
export const ADVANCE_PAYMENT_PERCENTAGE =
  Number.isFinite(rawAdvancePct) && rawAdvancePct > 0 && rawAdvancePct < 100
    ? rawAdvancePct
    : 10;

export const RESERVATION_DURATION_OPTIONS = [1, 3, 5, 7] as const;
export const DEFAULT_RESERVATION_DURATION_DAYS = 3;

const rawPolicy = (process.env.NEARNEED_EXPIRY_POLICY || 'FULL_REFUND').toUpperCase();
export const EXPIRED_RESERVATION_POLICY: ExpiryRefundPolicy =
  rawPolicy === 'PARTIAL_REFUND' || rawPolicy === 'FORFEIT' ? rawPolicy : 'FULL_REFUND';

const rawPartialPct = Number(process.env.NEARNEED_PARTIAL_REFUND_PERCENTAGE ?? 50);
export const PARTIAL_REFUND_PERCENTAGE =
  Number.isFinite(rawPartialPct) && rawPartialPct > 0 && rawPartialPct < 100
    ? rawPartialPct
    : 50;

export function calculateAdvanceAndRemaining(totalPrice: number): {
  advanceAmount: number;
  remainingAmount: number;
  advancePercentage: number;
} {
  const safeTotal = Math.max(0, Math.round(totalPrice * 100) / 100);
  const rawAdvance = Math.round((safeTotal * ADVANCE_PAYMENT_PERCENTAGE) / 100);
  const advanceAmount = safeTotal > 0 ? Math.max(1, Math.min(safeTotal, rawAdvance)) : 0;
  const remainingAmount = Math.max(0, Math.round((safeTotal - advanceAmount) * 100) / 100);
  return {
    advanceAmount,
    remainingAmount,
    advancePercentage: ADVANCE_PAYMENT_PERCENTAGE,
  };
}

export function calculateExpiryDate(durationDays: number, fromDate: Date = new Date()): Date {
  const safeDays = RESERVATION_DURATION_OPTIONS.includes(durationDays as 1 | 3 | 5 | 7)
    ? durationDays
    : DEFAULT_RESERVATION_DURATION_DAYS;
  return new Date(fromDate.getTime() + safeDays * 24 * 60 * 60 * 1000);
}

export function getExpiryPolicySummary(): string {
  if (EXPIRED_RESERVATION_POLICY === 'FULL_REFUND') {
    return '100% Refundable on Expiry: If you do not complete the purchase before the expiry deadline, your reservation is automatically cancelled, reserved stock is released, and 100% of your advance payment is marked for refund.';
  }
  if (EXPIRED_RESERVATION_POLICY === 'PARTIAL_REFUND') {
    return `${PARTIAL_REFUND_PERCENTAGE}% Refundable on Expiry: If the reservation expires without purchase, ${PARTIAL_REFUND_PERCENTAGE}% of your advance payment is refunded and reserved stock is released.`;
  }
  return 'Non-Refundable Holding Fee: If the reservation expires without purchase, the advance holding fee is forfeited and reserved stock is released.';
}

export function computeExpiryRefund(advancePaid: number): {
  refundStatus: string;
  refundAmount: number;
} {
  if (advancePaid <= 0) {
    return { refundStatus: 'NOT_APPLICABLE', refundAmount: 0 };
  }
  if (EXPIRED_RESERVATION_POLICY === 'FULL_REFUND') {
    return { refundStatus: 'REFUNDED', refundAmount: advancePaid };
  }
  if (EXPIRED_RESERVATION_POLICY === 'PARTIAL_REFUND') {
    const amount = Math.round(((advancePaid * PARTIAL_REFUND_PERCENTAGE) / 100) * 100) / 100;
    return { refundStatus: 'REFUNDED', refundAmount: amount };
  }
  return { refundStatus: 'FORFEITED', refundAmount: 0 };
}

