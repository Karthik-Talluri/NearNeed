'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { formatCurrency } from '@/lib/formatters';
import { Product } from '@/types';
import {
  Boxes,
  Plus,
  Minus,
  Loader2,
  AlertCircle,
  RefreshCw,
  Save,
  CheckCircle2,
} from 'lucide-react';

interface StockState {
  [productId: string]: {
    local: number;       // the locally-adjusted value (not yet saved)
    saving: boolean;     // request in-flight
    saved: boolean;      // briefly shown after save
    error: string | null;
  };
}

export default function StoreInventoryPage() {
  const router = useRouter();
  const { currentUser, isAuthenticated, isAuthLoaded } = useNearNeed();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stockState, setStockState] = useState<StockState>({});

  // ── Auth Guard ────────────────────────────────────────────────
  useEffect(() => {
    if (isAuthLoaded) {
      if (!isAuthenticated) router.push('/portal-login?redirect=/store-owner/inventory');
      else if (currentUser.role !== 'STORE_OWNER') router.push('/');
    }
  }, [isAuthLoaded, isAuthenticated, currentUser, router]);

  // ── Fetch from DB ─────────────────────────────────────────────
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/store-owner/products');
      if (!res.ok) {
        if (res.status === 401) { router.push('/portal-login?redirect=/store-owner/inventory'); return; }
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to load products (${res.status})`);
      }
      const data = await res.json();
      const loaded: Product[] = data.products || [];
      setProducts(loaded);
      // Initialise local stock state from DB values
      const initial: StockState = {};
      loaded.forEach((p) => {
        initial[p.id] = { local: p.stock, saving: false, saved: false, error: null };
      });
      setStockState(initial);
    } catch (err: any) {
      console.error('Fetch products for inventory error:', err);
      setError(err.message || 'Unable to load inventory from server.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (isAuthLoaded && isAuthenticated && currentUser.role === 'STORE_OWNER') {
      fetchProducts();
    }
  }, [isAuthLoaded, isAuthenticated, currentUser, fetchProducts]);

  // ── Local stock adjustment (before saving) ────────────────────
  const adjustLocal = (productId: string, delta: number) => {
    setStockState((prev) => {
      const cur = prev[productId];
      if (!cur) return prev;
      return {
        ...prev,
        [productId]: {
          ...cur,
          local: Math.max(0, cur.local + delta),
          saved: false,
          error: null,
        },
      };
    });
  };

  // ── Save stock to DB via PATCH ────────────────────────────────
  const saveStock = async (productId: string) => {
    const cur = stockState[productId];
    if (!cur) return;

    setStockState((prev) => ({
      ...prev,
      [productId]: { ...cur, saving: true, saved: false, error: null },
    }));

    try {
      const res = await fetch(`/api/store-owner/products/${productId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stock: cur.local }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to save stock.');
      }

      const data = await res.json();
      const updated = data.product;

      // Sync saved value back from DB
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, stock: updated.stock } : p))
      );
      setStockState((prev) => ({
        ...prev,
        [productId]: { local: updated.stock, saving: false, saved: true, error: null },
      }));

      // Clear the "saved" indicator after 2 seconds
      setTimeout(() => {
        setStockState((prev) => ({
          ...prev,
          [productId]: { ...prev[productId], saved: false },
        }));
      }, 2000);
    } catch (err: any) {
      console.error('Save stock error:', err);
      setStockState((prev) => ({
        ...prev,
        [productId]: {
          ...prev[productId],
          saving: false,
          saved: false,
          error: err.message || 'Error saving stock.',
        },
      }));
    }
  };

  // ── Guards ────────────────────────────────────────────────────
  if (!isAuthLoaded || !isAuthenticated || currentUser.role !== 'STORE_OWNER') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
          <p className="text-xs text-slate-500 font-medium">Verifying store owner session…</p>
        </div>
      </div>
    );
  }

  const outOfStockCount = products.filter((p) => p.stock <= 0).length;
  const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= 3).length;

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* ── Header ─────────────────────────────────────────────── */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
              Inventory Management
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              Live Stock Inventory Manager
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Adjust quantities and click <strong>Save</strong>. Changes persist to the database and update customer search results.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Summary badges */}
            {outOfStockCount > 0 && (
              <span className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg">
                {outOfStockCount} out of stock
              </span>
            )}
            {lowStockCount > 0 && (
              <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                {lowStockCount} low stock
              </span>
            )}
            <div className="flex items-center gap-2 bg-slate-100 p-2 rounded-2xl border border-slate-200 text-xs font-semibold">
              <Boxes className="w-4 h-4 text-emerald-600" />
              <span>{products.length} Items</span>
            </div>
            <button
              onClick={fetchProducts}
              disabled={loading}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors disabled:opacity-50"
              title="Refresh inventory"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* ── Loading ───────────────────────────────────────────── */}
        {loading && (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-4 shadow-xs">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
            <p className="text-xs text-slate-500 font-medium">Loading inventory from database…</p>
          </div>
        )}

        {/* ── Error ─────────────────────────────────────────────── */}
        {!loading && error && (
          <div className="bg-rose-50 rounded-3xl p-8 border border-rose-200 text-center space-y-4 shadow-xs">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <p className="text-xs text-rose-700 font-medium">{error}</p>
            <button
              onClick={fetchProducts}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl"
            >
              Retry
            </button>
          </div>
        )}

        {/* ── Inventory Cards Grid ──────────────────────────────── */}
        {!loading && !error && (
          <>
            {products.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-3 shadow-xs">
                <Boxes className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-xs text-slate-400 font-semibold">
                  No products found in your store.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {products.map((p) => {
                  const st = stockState[p.id] ?? {
                    local: p.stock,
                    saving: false,
                    saved: false,
                    error: null,
                  };
                  const isOut = st.local <= 0;
                  const isLow = st.local > 0 && st.local <= 3;
                  const isDirty = st.local !== p.stock;

                  return (
                    <div
                      key={p.id}
                      className={`bg-white rounded-2xl p-4 border shadow-xs transition-all ${
                        isDirty ? 'border-amber-300 ring-1 ring-amber-200' : 'border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="w-16 h-16 rounded-xl object-cover border border-slate-200 flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-slate-900 text-sm line-clamp-1">{p.name}</h3>
                          <p className="text-xs text-slate-400 font-mono">SKU: {p.sku || 'N/A'}</p>
                          <p className="text-xs font-bold text-slate-900 mt-0.5">
                            {formatCurrency(p.price)}
                          </p>

                          {/* Stock status badge */}
                          {isOut ? (
                            <span className="text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full mt-1 inline-block">
                              Out of Stock
                            </span>
                          ) : isLow ? (
                            <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full mt-1 inline-block">
                              Low Stock ({st.local})
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full mt-1 inline-block">
                              In Stock ({st.local})
                            </span>
                          )}
                        </div>

                        {/* Stock controls */}
                        <div className="flex flex-col items-end gap-2 flex-shrink-0">
                          <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden bg-slate-50">
                            <button
                              id={`stock-dec-${p.id}`}
                              onClick={() => adjustLocal(p.id, -1)}
                              disabled={st.local <= 0 || st.saving}
                              className="p-1.5 hover:bg-slate-200 text-slate-700 transition-colors disabled:opacity-40"
                              title="Decrease stock"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-3 text-xs font-bold text-slate-900 min-w-[32px] text-center">
                              {st.local}
                            </span>
                            <button
                              id={`stock-inc-${p.id}`}
                              onClick={() => adjustLocal(p.id, 1)}
                              disabled={st.saving}
                              className="p-1.5 hover:bg-slate-200 text-slate-700 transition-colors disabled:opacity-40"
                              title="Increase stock"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Save / feedback */}
                          {st.saved ? (
                            <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Saved
                            </span>
                          ) : st.error ? (
                            <span className="text-[11px] text-rose-600 font-bold max-w-[120px] text-right">
                              {st.error}
                            </span>
                          ) : (
                            <button
                              id={`save-stock-${p.id}`}
                              onClick={() => saveStock(p.id)}
                              disabled={st.saving || !isDirty}
                              className="text-[11px] font-bold px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors disabled:opacity-40 flex items-center gap-1"
                              title={isDirty ? 'Save stock change to database' : 'No changes to save'}
                            >
                              {st.saving ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Save className="w-3 h-3" />
                              )}
                              Save
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Unsaved indicator */}
                      {isDirty && !st.saving && !st.saved && (
                        <p className="text-[11px] text-amber-700 mt-2 font-medium">
                          Unsaved — click Save to persist to database.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

      </div>
    </div>
  );
}
