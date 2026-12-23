'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Product, Reservation, OrderRecord } from '@/types';
import { useNearNeed } from '@/context/NearNeedContext';
import { formatCurrency } from '@/lib/formatters';
import {
  calculateAdvanceAndRemaining,
  calculateExpiryDate,
  DEFAULT_RESERVATION_DURATION_DAYS,
  getExpiryPolicySummary,
  RESERVATION_DURATION_OPTIONS,
} from '@/lib/commerceConfig';
import {
  X,
  CreditCard,
  ShieldCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShoppingBag,
  Calendar,
} from 'lucide-react';

export type CheckoutMode = 'BUY_NOW' | 'RESERVE_ADVANCE' | 'COMPLETE_RESERVATION';

interface CheckoutModalProps {
  mode: CheckoutMode;
  product?: Product;
  reservation?: Reservation;
  onClose: () => void;
  onSuccess?: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (resp: unknown) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  mode,
  product,
  reservation,
  onClose,
  onSuccess,
}) => {
  const router = useRouter();
  const { currentUser, isAuthenticated } = useNearNeed();

  const maxStock = product ? Math.max(1, product.stock) : 1;
  const [quantity, setQuantity] = useState<number>(reservation?.quantity || 1);
  const [durationDays, setDurationDays] = useState<number>(DEFAULT_RESERVATION_DURATION_DAYS);
  const [notes, setNotes] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [confirmedReservation, setConfirmedReservation] = useState<Reservation | null>(null);

  const itemName = product?.name || reservation?.productName || 'Product';
  const itemImage = product?.imageUrl || reservation?.productImage || '';
  const storeName = product?.storeName || reservation?.storeName || 'Local Store';
  const unitPrice = product?.price ?? reservation?.unitPrice ?? 0;
  const totalPrice =
    mode === 'COMPLETE_RESERVATION' && reservation
      ? reservation.totalPrice
      : Math.round(unitPrice * quantity * 100) / 100;

  const { advanceAmount, remainingAmount, advancePercentage } =
    calculateAdvanceAndRemaining(totalPrice);
  const expiryDate = calculateExpiryDate(durationDays);
  const policySummary = getExpiryPolicySummary();

  const payableNow =
    mode === 'BUY_NOW'
      ? totalPrice
      : mode === 'RESERVE_ADVANCE'
      ? advanceAmount
      : reservation?.remainingBalance ?? Math.max(0, totalPrice - (reservation?.advancePaid || 0));

  const handleCheckout = async () => {
    if (!isAuthenticated) {
      onClose();
      router.push('/login');
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const createRes = await fetch('/api/checkout/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: mode,
          productId: product?.id,
          quantity,
          durationDays,
          reservationId: reservation?.id,
          notes,
        }),
      });

      const createData = await createRes.json().catch(() => ({}));
      if (createRes.status === 401) {
        onClose();
        router.push('/login');
        return;
      }
      if (!createRes.ok) {
        throw new Error(createData.error || 'Unable to initialize payment.');
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Failed to load Razorpay Checkout SDK. Please check your internet connection.');
      }

      const rzp = new window.Razorpay({
        key: createData.keyId,
        amount: createData.amountInPaise,
        currency: createData.currency || 'INR',
        name: 'NearNeed',
        description:
          mode === 'BUY_NOW'
            ? `Buy Now: ${itemName}`
            : mode === 'RESERVE_ADVANCE'
            ? `Advance Reservation (${durationDays}d): ${itemName}`
            : `Complete Purchase: ${itemName}`,
        order_id: createData.razorpayOrderId,
        prefill: {
          name: currentUser.name,
          email: currentUser.email,
          contact: currentUser.phone || '',
        },
        theme: { color: '#059669' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch('/api/checkout/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
            });
            const verifyData = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok) {
              throw new Error(verifyData.error || 'Payment verification failed.');
            }
            if (verifyData.order) setConfirmedOrder(verifyData.order);
            if (verifyData.reservation) setConfirmedReservation(verifyData.reservation);
            if (onSuccess) onSuccess();
          } catch (err: unknown) {
            setErrorMsg(
              err instanceof Error ? err.message : 'Payment verification failed on server.'
            );
          } finally {
            setIsProcessing(false);
          }
        },
        modal: {
          ondismiss: () => {
            setIsProcessing(false);
          },
        },
      });

      rzp.on('payment.failed', (resp: unknown) => {
        const errDesc =
          (resp as { error?: { description?: string } })?.error?.description ||
          'Payment failed or was cancelled.';
        setErrorMsg(errDesc);
        setIsProcessing(false);
      });

      rzp.open();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout error occurred.');
      setIsProcessing(false);
    }
  };

  if (confirmedOrder || confirmedReservation) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
        <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-100 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-700 font-extrabold text-lg">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              <span>
                {confirmedOrder ? 'Purchase Confirmed!' : 'Advance Reservation Confirmed!'}
              </span>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2 text-xs">
            {confirmedOrder && (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-500">Order Number</span>
                  <strong className="font-mono text-slate-900">{confirmedOrder.orderNumber}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount Paid</span>
                  <strong className="text-emerald-700">{formatCurrency(confirmedOrder.amount)}</strong>
                </div>
                {confirmedOrder.razorpayPaymentId && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Transaction ID</span>
                    <span className="font-mono text-slate-700">{confirmedOrder.razorpayPaymentId}</span>
                  </div>
                )}
              </>
            )}

            {confirmedReservation && (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-500">Reservation Pass</span>
                  <strong className="font-mono text-slate-900">
                    {confirmedReservation.reservationNumber}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Advance Paid</span>
                  <strong className="text-emerald-700">
                    {formatCurrency(confirmedReservation.advancePaid || 0)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Remaining Balance</span>
                  <strong className="text-slate-900">
                    {formatCurrency(confirmedReservation.remainingBalance || 0)}
                  </strong>
                </div>
                {confirmedReservation.expiresAt && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Expires On</span>
                    <strong className="text-amber-700">
                      {new Date(confirmedReservation.expiresAt).toLocaleString('en-IN')}
                    </strong>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex gap-3">
            <Link
              href="/reservations"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs text-center transition-colors"
            >
              View My Orders & Reservations
            </Link>
            <button
              onClick={onClose}
              className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 my-8">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {mode === 'RESERVE_ADVANCE' ? (
              <Clock className="w-5 h-5 text-teal-600" />
            ) : (
              <ShoppingBag className="w-5 h-5 text-emerald-600" />
            )}
            <h3 className="font-extrabold text-slate-900 text-base">
              {mode === 'BUY_NOW'
                ? 'Buy Now — Instant Checkout'
                : mode === 'RESERVE_ADVANCE'
                ? 'Reserve for Later — Advance Payment'
                : 'Complete Reservation Purchase'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 text-xs">
          {/* Item Summary */}
          <div className="flex items-center gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
            {itemImage && (
              <img
                src={itemImage}
                alt={itemName}
                className="w-14 h-14 rounded-xl object-cover border border-slate-200 flex-shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <h4 className="font-bold text-slate-900 text-sm truncate">{itemName}</h4>
              <p className="text-slate-500 truncate">{storeName}</p>
              <p className="font-extrabold text-slate-900 mt-0.5">
                {formatCurrency(unitPrice)} × {quantity}
              </p>
            </div>
          </div>

          {/* Quantity selector (only for new Buy Now / Reserve) */}
          {mode !== 'COMPLETE_RESERVATION' && product && (
            <div className="flex items-center justify-between bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200">
              <span className="font-semibold text-slate-700">
                Quantity ({product.stock} available)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-7 h-7 rounded-lg bg-white border border-slate-300 font-bold hover:bg-slate-100"
                >
                  -
                </button>
                <span className="font-bold text-sm w-6 text-center">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                  className="w-7 h-7 rounded-lg bg-white border border-slate-300 font-bold hover:bg-slate-100"
                >
                  +
                </button>
              </div>
            </div>
          )}

          {/* Duration selector for Reserve for Later */}
          {mode === 'RESERVE_ADVANCE' && (
            <div className="space-y-2">
              <label className="block font-bold text-slate-700 uppercase tracking-wider">
                Select Reservation Duration
              </label>
              <div className="grid grid-cols-4 gap-2">
                {RESERVATION_DURATION_OPTIONS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setDurationDays(days)}
                    className={`py-2 rounded-xl font-bold border transition-colors ${
                      durationDays === days
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {days} {days === 1 ? 'Day' : 'Days'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Price Breakdown */}
          <div className="bg-emerald-50/60 rounded-2xl p-4 border border-emerald-200/80 space-y-2">
            <div className="flex justify-between text-slate-600">
              <span>Total Product Price</span>
              <strong className="text-slate-900">{formatCurrency(totalPrice)}</strong>
            </div>

            {mode === 'RESERVE_ADVANCE' && (
              <>
                <div className="flex justify-between text-teal-800">
                  <span>Required Advance ({advancePercentage}%)</span>
                  <strong className="text-base">{formatCurrency(advanceAmount)}</strong>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Remaining Balance (Payable at Purchase)</span>
                  <strong className="text-slate-900">{formatCurrency(remainingAmount)}</strong>
                </div>
                <div className="flex justify-between text-amber-800 pt-1 border-t border-emerald-200/70">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> Expiry Deadline
                  </span>
                  <strong>{expiryDate.toLocaleDateString('en-IN', { dateStyle: 'medium' })}</strong>
                </div>
              </>
            )}

            {mode === 'COMPLETE_RESERVATION' && reservation && (
              <>
                <div className="flex justify-between text-slate-600">
                  <span>Advance Already Paid</span>
                  <strong className="text-emerald-700">
                    -{formatCurrency(reservation.advancePaid || 0)}
                  </strong>
                </div>
                <div className="flex justify-between text-slate-900 pt-1 border-t border-emerald-200/70">
                  <span className="font-bold">Remaining Payable Now</span>
                  <strong className="text-base text-emerald-700">
                    {formatCurrency(payableNow)}
                  </strong>
                </div>
              </>
            )}
          </div>

          {/* Disclosed Expiry / Refund Policy */}
          {mode === 'RESERVE_ADVANCE' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-900 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <span>{policySummary}</span>
            </div>
          )}

          {/* Notes */}
          {mode !== 'COMPLETE_RESERVATION' && (
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Order / Pickup Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any special instructions for the store..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          )}

          {/* Error Alert */}
          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleCheckout}
            disabled={isProcessing}
            className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-colors disabled:opacity-50"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Processing Payment...</span>
              </>
            ) : (
              <>
                <CreditCard className="w-4 h-4" />
                <span>Pay {formatCurrency(payableNow)} with Razorpay</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

