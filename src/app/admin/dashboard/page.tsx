'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { useAdminOverview } from '@/hooks/useAdminOverview';
import {
  Users,
  Store as StoreIcon,
  Package,
  CalendarCheck,
  BarChart3,
  ArrowLeft,
  LogOut,
} from 'lucide-react';
import { AdminRestrictedView } from '@/components/AdminRestrictedView';

export default function AdminDashboardPage() {
  const router = useRouter();
  const { logoutUser } = useNearNeed();
  const {
    isAuthorizedAdmin,
    isAccessRestricted,
    loading,
    error,
    reload,
    users,
    stores,
    products,
    reservations,
  } = useAdminOverview();

  // In production, never expose admin data or demo view without ADMIN authorization
  if (isAccessRestricted) {
    return <AdminRestrictedView />;
  }

  const customerCount = users.filter((u) => u.role === 'CUSTOMER').length;
  const storeOwnerCount = users.filter((u) => u.role === 'STORE_OWNER').length;
  const verifiedStoresCount = stores.filter((s) => s.isVerified).length;
  const activeProductsCount = products.filter((p) => p.isActive).length;

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {error && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-rose-800">
            <span>{error}</span>
            <button
              onClick={reload}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold"
            >
              Retry
            </button>
          </div>
        )}

        {/* Admin Header */}
        <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="bg-emerald-500 text-slate-950 font-extrabold text-[11px] px-2.5 py-0.5 rounded-md uppercase tracking-wider">
                {isAuthorizedAdmin ? 'System Administrator' : 'Demo Admin View (Development Only)'}
              </span>
              <span className="text-xs text-slate-400">Platform Control Hub</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              NearNeed Platform Governance
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Monitor network health, approve store listings, manage users, and review reservation telemetry.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/customer"
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Home</span>
            </Link>
            <Link
              href="/admin/reports"
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-md"
            >
              <BarChart3 className="w-4 h-4" />
              <span>Full Analytics</span>
            </Link>
            {isAuthorizedAdmin && (
              <button
                onClick={async () => {
                  await logoutUser();
                  router.push('/admin/login');
                }}
                className="px-4 py-2.5 bg-rose-600/90 hover:bg-rose-600 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            )}
          </div>
        </div>

        {/* Global Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <Link
            href="/admin/users"
            className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex items-center justify-between"
          >
            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Users</span>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{users.length}</h3>
              <span className="text-[11px] text-slate-400 font-medium block mt-1">
                {customerCount} Customers • {storeOwnerCount} Owners
              </span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
          </Link>

          <Link
            href="/admin/stores"
            className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex items-center justify-between"
          >
            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Stores</span>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{stores.length}</h3>
              <span className="text-[11px] text-slate-400 font-medium block mt-1">
                {verifiedStoresCount} Verified
              </span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <StoreIcon className="w-6 h-6" />
            </div>
          </Link>

          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Products</span>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{activeProductsCount}</h3>
              <span className="text-[11px] text-slate-400 font-medium block mt-1">
                {products.length} total listings
              </span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Package className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Reservations</span>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{reservations.length}</h3>
              <span className="text-[11px] text-slate-400 font-medium block mt-1">
                Platform-wide holds
              </span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <CalendarCheck className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Quick Admin Links */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Link
            href="/admin/users"
            className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs hover:border-emerald-300 transition-all space-y-2"
          >
            <h3 className="font-bold text-slate-900 text-base">Manage Users</h3>
            <p className="text-xs text-slate-500">
              View Customer, Store Owner, and Admin accounts.
            </p>
          </Link>

          <Link
            href="/admin/stores"
            className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs hover:border-emerald-300 transition-all space-y-2"
          >
            <h3 className="font-bold text-slate-900 text-base">Manage Stores</h3>
            <p className="text-xs text-slate-500">
              Review registered storefronts, verification, and active status.
            </p>
          </Link>

          <Link
            href="/admin/reports"
            className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs hover:border-emerald-300 transition-all space-y-2"
          >
            <h3 className="font-bold text-slate-900 text-base">Analytics &amp; Reports</h3>
            <p className="text-xs text-slate-500">
              Inspect platform inventory, reservations, and store coverage.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
}
