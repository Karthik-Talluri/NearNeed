'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { formatCurrency } from '@/lib/formatters';
import { OrderRecord } from '@/types';
import { ShoppingBag, Loader2, AlertCircle, RefreshCw } from 'lucide-react';

export default function StoreOwnerOrdersPage() {
  const router = useRouter();
  const { currentUser, isAuthenticated, isAuthLoaded } = useNearNeed();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/store-owner/orders');
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to fetch store orders.');
      }
      const data = await res.json();
      setOrders(data.orders || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (isAuthLoaded) {
      if (!isAuthenticated) {
        router.push('/login');
      } else if (currentUser.role !== 'STORE_OWNER') {
        router.push('/customer');
      } else {
        fetchOrders();
      }
    }
  }, [isAuthLoaded, isAuthenticated, currentUser, router, fetchOrders]);

  const handleFulfillment = async (orderId: string, nextStatus: string) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`/api/store-owner/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fulfillmentStatus: nextStatus }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || 'Failed to update order status.');
        return;
      }
      const data = await res.json();
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, fulfillmentStatus: data.order.fulfillmentStatus } : o
        )
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
              Store Fulfillment
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              Store Orders ({orders.length})
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Manage Buy Now orders and completed reservation purchases for your stores.
            </p>
          </div>
          <button
            onClick={fetchOrders}
            disabled={loading}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {loading && (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-3">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
            <p className="text-xs text-slate-500">Loading store orders...</p>
          </div>
        )}

        {!loading && error && (
          <div className="bg-rose-50 rounded-3xl p-8 border border-rose-200 text-center space-y-3">
            <AlertCircle className="w-7 h-7 text-rose-600 mx-auto" />
            <p className="text-xs text-rose-700">{error}</p>
          </div>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-3">
            <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-900">No Paid Orders Yet</h3>
            <p className="text-xs text-slate-500">
              Customer Buy Now and completed reservation orders for your stores will appear here.
            </p>
          </div>
        )}

        {!loading && !error && orders.length > 0 && (
          <div className="space-y-3">
            {orders.map((ord) => (
              <div
                key={ord.id}
                className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900">{ord.orderNumber}</span>
                    <span className="bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full text-[10px]">
                      {ord.orderType === 'RESERVATION_COMPLETION' ? 'Reservation Purchase' : 'Buy Now'}
                    </span>
                    <span className="bg-slate-200 text-slate-700 font-bold px-2 py-0.5 rounded-full text-[10px]">
                      {ord.fulfillmentStatus.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="font-bold text-slate-900 text-sm">
                    {ord.productName} × {ord.quantity} — {formatCurrency(ord.amount)}
                  </p>
                  <p className="text-slate-500">
                    Customer: <strong className="text-slate-700">{ord.userName}</strong> ({ord.userEmail}) • Store: {ord.storeName}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {ord.fulfillmentStatus === 'CONFIRMED' && (
                    <button
                      onClick={() => handleFulfillment(ord.id, 'READY_FOR_PICKUP')}
                      disabled={updatingId === ord.id}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50"
                    >
                      Mark Ready for Pickup
                    </button>
                  )}
                  {(ord.fulfillmentStatus === 'CONFIRMED' || ord.fulfillmentStatus === 'READY_FOR_PICKUP') && (
                    <button
                      onClick={() => handleFulfillment(ord.id, 'PICKED_UP')}
                      disabled={updatingId === ord.id}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold disabled:opacity-50"
                    >
                      Confirm Pickup
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

