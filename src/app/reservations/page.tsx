'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { formatCurrency } from '@/lib/formatters';
import { CheckoutModal } from '@/components/CheckoutModal';
import { OrderRecord, Reservation, ReservationStatus } from '@/types';
import {
  CalendarCheck,
  MapPin,
  Store,
  Clock,
  ArrowRight,
  ShieldCheck,
  Loader2,
  AlertCircle,
  ShoppingBag,
  CreditCard,
} from 'lucide-react';

type DashboardTab = 'ACTIVE' | 'ORDERS' | 'EXPIRED' | 'COMPLETED' | 'ALL';

export default function CustomerReservationsPage() {
  const router = useRouter();
  const { isAuthenticated, isAuthLoaded } = useNearNeed();
  const [activeTab, setActiveTab] = useState<DashboardTab>('ACTIVE');

  const [dbReservations, setDbReservations] = useState<Reservation[]>([]);
  const [dbOrders, setDbOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [reservationToComplete, setReservationToComplete] = useState<Reservation | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [resResp, ordResp] = await Promise.all([
        fetch('/api/reservations'),
        fetch('/api/orders'),
      ]);

      if (resResp.status === 401 || ordResp.status === 401) {
        setDbReservations([]);
        setDbOrders([]);
        setLoading(false);
        return;
      }

      if (!resResp.ok) {
        const errData = await resResp.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to fetch reservations (${resResp.status})`);
      }

      const resData = await resResp.json();
      const ordData = ordResp.ok ? await ordResp.json() : { orders: [] };
      setDbReservations(resData.reservations || []);
      setDbOrders(ordData.orders || []);
    } catch (err: unknown) {
      console.error('Error fetching orders and reservations:', err);
      setError(err instanceof Error ? err.message : 'Unable to load reservations from database.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (isAuthLoaded) {
      if (!isAuthenticated) {
        setLoading(false);
      } else {
        fetchData();
      }
    }
  }, [isAuthLoaded, isAuthenticated, fetchData]);

  const handleCancelReservation = async (reservationId: string) => {
    if (!confirm('Are you sure you want to cancel this reservation?')) return;

    setCancellingId(reservationId);
    try {
      const res = await fetch(`/api/reservations/${reservationId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CANCEL' }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || 'Failed to cancel reservation.');
        return;
      }

      const data = await res.json();
      setDbReservations((prev) =>
        prev.map((r) => (r.id === reservationId ? data.reservation : r))
      );
    } catch (err: unknown) {
      console.error('Cancellation error:', err);
      alert(err instanceof Error ? err.message : 'Error cancelling reservation.');
    } finally {
      setCancellingId(null);
    }
  };

  const filteredReservations = dbReservations.filter((r) => {
    if (activeTab === 'ACTIVE') {
      return r.status === 'PENDING' || r.status === 'APPROVED' || r.status === 'READY_FOR_PICKUP';
    }
    if (activeTab === 'EXPIRED') {
      return r.status === 'EXPIRED';
    }
    if (activeTab === 'COMPLETED') {
      return r.status === 'COMPLETED';
    }
    if (activeTab === 'ALL') {
      return true;
    }
    return false;
  });

  const getStatusBadge = (status: ReservationStatus) => {
    switch (status) {
      case 'PENDING':
        return (
          <span className="bg-amber-100 text-amber-800 text-xs font-bold px-3 py-1 rounded-full border border-amber-200">
            Active / Pending
          </span>
        );
      case 'APPROVED':
        return (
          <span className="bg-blue-100 text-blue-800 text-xs font-bold px-3 py-1 rounded-full border border-blue-200">
            Store Approved
          </span>
        );
      case 'READY_FOR_PICKUP':
        return (
          <span className="bg-emerald-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow-xs">
            Ready for Pickup
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full">
            Completed Purchase
          </span>
        );
      case 'EXPIRED':
        return (
          <span className="bg-slate-200 text-slate-700 text-xs font-bold px-3 py-1 rounded-full">
            Expired
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="bg-rose-100 text-rose-700 text-xs font-bold px-3 py-1 rounded-full">
            Cancelled
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
              Customer Dashboard
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              My Orders & Reservations
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Track your Buy Now purchases, advance-payment reservations, expiry deadlines, and completed orders.
            </p>
          </div>

          <Link
            href="/search"
            className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors self-start shadow-xs"
          >
            <span>Explore Products</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap items-center gap-2 bg-slate-200/60 p-1.5 rounded-2xl border border-slate-200 w-fit text-xs font-semibold">
          {[
            { id: 'ACTIVE', label: 'Active Reservations' },
            { id: 'ORDERS', label: `My Orders (${dbOrders.length})` },
            { id: 'EXPIRED', label: 'Expired Reservations' },
            { id: 'COMPLETED', label: 'Completed Purchases' },
            { id: 'ALL', label: 'All History' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as DashboardTab)}
              className={`px-4 py-2 rounded-xl transition-all ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-sm font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* LOADING STATE */}
        {loading && (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center max-w-lg mx-auto space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Loading Orders & Reservations</h3>
              <p className="text-xs text-slate-500 mt-1">
                Fetching live records from PostgreSQL database...
              </p>
            </div>
          </div>
        )}

        {/* ERROR STATE */}
        {!loading && error && (
          <div className="bg-red-50 rounded-3xl p-8 border border-red-200 text-center max-w-lg mx-auto space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 mx-auto flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-red-900">Error Loading Data</h3>
              <p className="text-xs text-red-600 mt-1">{error}</p>
            </div>
            <button
              onClick={fetchData}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {/* MY ORDERS TAB */}
        {!loading && !error && activeTab === 'ORDERS' && (
          <div className="space-y-4">
            {dbOrders.length > 0 ? (
              dbOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
                    <div>
                      <span className="text-[11px] font-mono font-bold text-slate-400">
                        {ord.orderType === 'RESERVATION_COMPLETION'
                          ? 'RESERVATION PURCHASE'
                          : 'BUY NOW ORDER'}
                      </span>
                      <h3 className="font-mono font-bold text-slate-900 text-lg">
                        {ord.orderNumber}
                      </h3>
                      <span className="text-[11px] text-slate-500 block font-medium mt-0.5">
                        Purchased on {new Date(ord.createdAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full">
                        {ord.paymentStatus}
                      </span>
                      <span className="bg-slate-100 text-slate-700 text-xs font-bold px-3 py-1 rounded-full">
                        {ord.fulfillmentStatus.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      {ord.productImage && (
                        <img
                          src={ord.productImage}
                          alt={ord.productName || 'Order'}
                          className="w-16 h-16 rounded-2xl object-cover border border-slate-200"
                        />
                      )}
                      <div>
                        <h4 className="font-bold text-slate-900 text-base">
                          {ord.productName || 'Product'}
                        </h4>
                        <p className="text-xs text-slate-500">
                          {ord.storeName} • Qty: {ord.quantity}
                        </p>
                        <p className="text-sm font-extrabold text-emerald-800 mt-0.5">
                          Total Paid: {formatCurrency(ord.amount)}
                        </p>
                      </div>
                    </div>

                    {ord.razorpayPaymentId && (
                      <div className="text-xs text-slate-500 font-mono">
                        Txn: {ord.razorpayPaymentId}
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center max-w-md mx-auto space-y-4">
                <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
                <h3 className="text-lg font-bold text-slate-900">No Orders Yet</h3>
                <p className="text-xs text-slate-500">
                  Purchase any product with Buy Now or complete an active reservation.
                </p>
              </div>
            )}
          </div>
        )}

        {/* RESERVATIONS LIST */}
        {!loading && !error && activeTab !== 'ORDERS' && filteredReservations.length > 0 && (
          <div className="space-y-4">
            {filteredReservations.map((res) => {
              const advancePaid = res.advancePaid ?? 0;
              const remainingBalance = res.remainingBalance ?? 0;
              const isEligibleToComplete =
                (res.status === 'PENDING' ||
                  res.status === 'APPROVED' ||
                  res.status === 'READY_FOR_PICKUP') &&
                remainingBalance > 0 &&
                (!res.expiresAt || new Date(res.expiresAt) > new Date());

              return (
                <div
                  key={res.id}
                  className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs hover:shadow-md transition-all space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
                    <div>
                      <span className="text-[11px] font-mono font-bold text-slate-400">
                        RESERVATION PASS
                      </span>
                      <h3 className="font-mono font-bold text-slate-900 text-lg">
                        {res.reservationNumber}
                      </h3>
                      <span className="text-[11px] text-slate-500 block font-medium mt-0.5">
                        Reserved on {new Date(res.createdAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>{getStatusBadge(res.status)}</div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                    <div className="md:col-span-6 flex items-center gap-4">
                      <img
                        src={res.productImage}
                        alt={res.productName}
                        className="w-20 h-20 rounded-2xl object-cover border border-slate-200 flex-shrink-0"
                      />
                      <div className="space-y-1 min-w-0">
                        <h4 className="font-bold text-slate-900 text-base line-clamp-1">
                          {res.productName}
                        </h4>
                        <p className="text-xs text-slate-500 font-medium">
                          Product Price: <strong className="text-slate-900">{formatCurrency(res.totalPrice)}</strong> (Qty: {res.quantity})
                        </p>
                        <p className="text-xs font-bold text-emerald-700">
                          Advance Paid: {formatCurrency(advancePaid)}
                        </p>
                        <p className="text-xs font-bold text-slate-800">
                          Remaining Amount: {formatCurrency(remainingBalance)}
                        </p>
                      </div>
                    </div>

                    <div className="md:col-span-6 bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-2 text-xs">
                      <div className="flex items-center gap-2">
                        <Store className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        <strong className="text-slate-900 font-bold">{res.storeName}</strong>
                      </div>
                      <div className="flex items-center gap-2 text-slate-500">
                        <MapPin className="w-4 h-4 text-slate-400 flex-shrink-0" />
                        <span className="truncate">{res.storeAddress}</span>
                      </div>
                      {res.expiresAt ? (
                        <div className="flex items-center gap-2 text-amber-800 font-semibold">
                          <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
                          <span>
                            Expires: {new Date(res.expiresAt).toLocaleString('en-IN')}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-slate-800 font-medium">
                          <Clock className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                          <span>
                            Scheduled Pickup: <strong>{res.pickupDate}</strong> at{' '}
                            <strong>{res.pickupTime}</strong>
                          </span>
                        </div>
                      )}
                      {res.status === 'EXPIRED' && res.refundStatus && (
                        <div className="text-[11px] font-semibold text-slate-600 pt-1 border-t border-slate-200">
                          Refund Policy Status: {res.refundStatus}
                          {(res.refundAmount || 0) > 0
                            ? ` (${formatCurrency(res.refundAmount || 0)})`
                            : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 text-slate-500">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      <span>
                        {isEligibleToComplete
                          ? 'Complete your purchase before the expiry deadline'
                          : 'Reservation pass'}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      {isEligibleToComplete && (
                        <button
                          onClick={() => setReservationToComplete(res)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 transition-colors shadow-xs"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Complete Purchase ({formatCurrency(remainingBalance)})</span>
                        </button>
                      )}

                      {res.status === 'PENDING' && advancePaid === 0 && (
                        <button
                          onClick={() => handleCancelReservation(res.id)}
                          disabled={cancellingId === res.id}
                          className="px-3.5 py-2 rounded-xl text-rose-600 hover:bg-rose-50 font-semibold transition-colors disabled:opacity-50"
                        >
                          {cancellingId === res.id ? 'Cancelling...' : 'Cancel Hold'}
                        </button>
                      )}

                      <Link
                        href={`/store/${res.storeId}`}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold transition-colors"
                      >
                        Store Details
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* EMPTY STATE */}
        {!loading && !error && activeTab !== 'ORDERS' && filteredReservations.length === 0 && (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center max-w-md mx-auto space-y-4">
            <CalendarCheck className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-lg font-bold text-slate-900">No Reservations Found</h3>
            <p className="text-xs text-slate-500">
              You don&apos;t have any reservations in this tab. Explore products in nearby stores to buy or reserve them.
            </p>
            <Link
              href="/search"
              className="inline-block px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-colors"
            >
              Search Nearby Products
            </Link>
          </div>
        )}
      </div>

      {reservationToComplete && (
        <CheckoutModal
          mode="COMPLETE_RESERVATION"
          reservation={reservationToComplete}
          onClose={() => setReservationToComplete(null)}
          onSuccess={() => {
            setReservationToComplete(null);
            fetchData();
          }}
        />
      )}
    </div>
  );
}
