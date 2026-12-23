'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { formatCurrency } from '@/lib/formatters';
import { Loader2, AlertCircle, RefreshCw } from 'lucide-react';

export type AdminSection = 'customers' | 'store-owners' | 'products' | 'orders' | 'settings';

interface AdminOverviewData {
  users: Array<{
    id: string;
    email: string;
    name: string;
    role: string;
    phone?: string | null;
    city?: string | null;
    createdAt: string;
    _count: { stores: number; orders: number; reservations: number };
  }>;
  stores: Array<{
    id: string;
    name: string;
    city: string;
    state?: string | null;
    owner: { id: string; name: string; email: string };
    isActive: boolean;
    _count: { products: number; orders: number; reservations: number };
  }>;
  products: Array<{
    id: string;
    name: string;
    category: string;
    price: number;
    stock: number;
    isActive: boolean;
    store: { id: string; name: string; city: string; state?: string | null };
  }>;
  orders: Array<{
    id: string;
    orderNumber: string;
    amount: number;
    orderType: string;
    paymentStatus: string;
    fulfillmentStatus: string;
    createdAt: string;
    user: { name: string; email: string };
    store?: { name: string } | null;
    product?: { name: string } | null;
  }>;
  reservations: Array<{
    id: string;
    reservationNumber: string;
    totalPrice: number;
    advancePaid: number;
    remainingBalance: number;
    status: string;
    expiresAt?: string | null;
    user: { name: string; email: string };
    store: { name: string };
    product: { name: string };
  }>;
  settings: {
    advancePaymentPercentage: number;
    expiredReservationPolicy: string;
    durationOptionsDays: number[];
    razorpayConfigured: boolean;
  };
}

export const AdminDataView: React.FC<{ section: AdminSection; title: string; subtitle: string }> = ({
  section,
  title,
  subtitle,
}) => {
  const router = useRouter();
  const { currentUser, isAuthenticated, isAuthLoaded } = useNearNeed();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/overview');
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      if (res.status === 403) {
        router.push('/');
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to load admin data.');
      }
      const json = (await res.json()) as AdminOverviewData;
      setData(json);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (isAuthLoaded) {
      if (!isAuthenticated) {
        router.push('/login');
      } else if (currentUser.role !== 'ADMIN') {
        router.push('/');
      } else {
        fetchOverview();
      }
    }
  }, [isAuthLoaded, isAuthenticated, currentUser, router, fetchOverview]);

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
              Admin Portal
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-0.5">{title}</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin"
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
            >
              Overview
            </Link>
            <button
              onClick={fetchOverview}
              disabled={loading}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading && (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-3">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
            <p className="text-xs text-slate-500">Loading platform records from PostgreSQL...</p>
          </div>
        )}

        {!loading && error && (
          <div className="bg-rose-50 rounded-3xl p-8 border border-rose-200 text-center space-y-3">
            <AlertCircle className="w-7 h-7 text-rose-600 mx-auto" />
            <p className="text-xs text-rose-700">{error}</p>
            <button
              onClick={fetchOverview}
              className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && data && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs overflow-x-auto text-xs">
            {(section === 'customers' || section === 'store-owners') && (
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">City</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Activity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.users
                    .filter((u) =>
                      section === 'customers' ? u.role === 'CUSTOMER' : u.role === 'STORE_OWNER'
                    )
                    .map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 px-4 font-bold text-slate-900">{u.name}</td>
                        <td className="py-3 px-4 text-slate-600">{u.email}</td>
                        <td className="py-3 px-4 text-slate-600">{u.city || 'N/A'}</td>
                        <td className="py-3 px-4">
                          <span className="bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-full">
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-500">
                          {u._count.stores} stores • {u._count.orders} orders • {u._count.reservations} reservations
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}

            {section === 'products' && (
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Store</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Stock</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.products.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-bold text-slate-900">{p.name}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {p.store.name} ({p.store.city})
                      </td>
                      <td className="py-3 px-4 text-slate-600">{p.category}</td>
                      <td className="py-3 px-4 font-bold">{formatCurrency(p.price)}</td>
                      <td className="py-3 px-4">{p.stock}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-bold px-2 py-0.5 rounded-full ${
                            p.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {p.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {section === 'orders' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-extrabold text-sm text-slate-900 mb-3">
                    Paid Orders ({data.orders.length})
                  </h2>
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Order #</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Product / Store</th>
                        <th className="py-3 px-4">Amount</th>
                        <th className="py-3 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.orders.map((o) => (
                        <tr key={o.id}>
                          <td className="py-3 px-4 font-mono font-bold">{o.orderNumber}</td>
                          <td className="py-3 px-4">{o.user.name}</td>
                          <td className="py-3 px-4">
                            {o.product?.name || 'Product'} ({o.store?.name || 'Store'})
                          </td>
                          <td className="py-3 px-4 font-bold">{formatCurrency(o.amount)}</td>
                          <td className="py-3 px-4">
                            {o.paymentStatus} / {o.fulfillmentStatus}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {section === 'settings' && (
              <div className="space-y-4">
                <h2 className="font-extrabold text-sm text-slate-900">
                  Platform Commerce & Payment Configuration
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Advance Payment Percentage</span>
                    <strong className="text-lg text-slate-900">
                      {data.settings.advancePaymentPercentage}%
                    </strong>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Expired Reservation Policy</span>
                    <strong className="text-lg text-slate-900">
                      {data.settings.expiredReservationPolicy}
                    </strong>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Reservation Duration Options</span>
                    <strong className="text-lg text-slate-900">
                      {data.settings.durationOptionsDays.join(', ')} days
                    </strong>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Razorpay Gateway</span>
                    <strong
                      className={`text-lg ${
                        data.settings.razorpayConfigured ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {data.settings.razorpayConfigured ? 'Configured' : 'Requires Env Keys'}
                    </strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

