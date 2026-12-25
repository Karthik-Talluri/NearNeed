'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { formatCurrency } from '@/lib/formatters';
import { Product } from '@/types';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Package,
  Loader2,
  AlertCircle,
  RefreshCw,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';

export default function StoreOwnerProductsPage() {
  const router = useRouter();
  const { currentUser, isAuthenticated, isAuthLoaded } = useNearNeed();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // ── Auth Guard ────────────────────────────────────────────────
  useEffect(() => {
    if (isAuthLoaded) {
      if (!isAuthenticated) {
        router.push('/portal-login?redirect=/store-owner/products');
      } else if (currentUser.role !== 'STORE_OWNER') {
        router.push('/');
      }
    }
  }, [isAuthLoaded, isAuthenticated, currentUser, router]);

  // ── Fetch products directly from DB endpoint ─────────────────
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/store-owner/products');
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/portal-login?redirect=/store-owner/products');
          return;
        }
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to load products (${res.status})`);
      }
      const data = await res.json();
      setProducts(data.products || []);
    } catch (err: any) {
      console.error('Fetch store products error:', err);
      setError(err.message || 'Unable to load products from server.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (isAuthLoaded && isAuthenticated && currentUser.role === 'STORE_OWNER') {
      fetchProducts();
    }
  }, [isAuthLoaded, isAuthenticated, currentUser, fetchProducts]);

  // ── Toggle Active/Draft ───────────────────────────────────────
  const handleToggleActive = async (product: Product) => {
    setActionError(null);
    setUpdatingId(product.id);
    try {
      const res = await fetch(`/api/store-owner/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !product.isActive }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to update product status.');
      }
      const data = await res.json();
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, ...data.product } : p))
      );
    } catch (err: any) {
      console.error('Toggle product error:', err);
      setActionError(err.message || 'Error updating product status.');
    } finally {
      setUpdatingId(null);
    }
  };

  // ── Soft-delete (deactivate) ──────────────────────────────────
  const handleDeactivate = async (product: Product) => {
    if (
      !confirm(
        `Deactivate "${product.name}"?\n\nThis will hide it from customers but preserve all existing reservations.`
      )
    )
      return;

    setActionError(null);
    setUpdatingId(product.id);
    try {
      const res = await fetch(`/api/store-owner/products/${product.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to deactivate product.');
      }
      const data = await res.json();
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, ...data.product } : p))
      );
    } catch (err: any) {
      console.error('Deactivate product error:', err);
      setActionError(err.message || 'Error deactivating product.');
    } finally {
      setUpdatingId(null);
    }
  };

  // ── Guard: show spinner while auth loads ─────────────────────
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

  // ── Local search filter ───────────────────────────────────────
  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.sku || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* ── Header ─────────────────────────────────────────────── */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
              Inventory Management
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              Store Product Catalog ({products.length})
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Manage the items listed in your store. Changes appear immediately in customer search.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start">
            <button
              onClick={fetchProducts}
              disabled={loading}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors disabled:opacity-50"
              title="Refresh products"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <Link
              href="/store-owner/products/new"
              className="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center gap-1.5 transition-colors shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Product</span>
            </Link>
          </div>
        </div>

        {/* ── Action Error Alert ────────────────────────────────── */}
        {actionError && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-rose-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{actionError}</span>
            </div>
            <button
              onClick={() => setActionError(null)}
              className="text-xs font-bold text-rose-600 hover:text-rose-800"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ── Search / Filter Bar ───────────────────────────────── */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="relative flex items-center bg-slate-50 rounded-xl border border-slate-300 px-3.5 py-2 w-full max-w-md">
            <Search className="w-4 h-4 text-emerald-600 mr-2 flex-shrink-0" />
            <input
              id="product-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by name, category, SKU…"
              className="w-full bg-transparent text-xs font-medium focus:outline-none"
            />
          </div>
          {searchQuery && (
            <span className="text-xs text-slate-500">
              Showing {filteredProducts.length} of {products.length}
            </span>
          )}
        </div>

        {/* ── Loading State ─────────────────────────────────────── */}
        {loading && (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Loading Products</h3>
              <p className="text-xs text-slate-500 mt-1">
                Fetching your store catalogue from the database…
              </p>
            </div>
          </div>
        )}

        {/* ── Error State ───────────────────────────────────────── */}
        {!loading && error && (
          <div className="bg-rose-50 rounded-3xl p-8 border border-rose-200 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 mx-auto flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-rose-900">Error Loading Products</h3>
              <p className="text-xs text-rose-600 mt-1">{error}</p>
            </div>
            <button
              onClick={fetchProducts}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {/* ── Catalog Table ─────────────────────────────────────── */}
        {!loading && !error && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
            {filteredProducts.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Item</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">SKU</th>
                      <th className="py-3 px-4">Price (₹)</th>
                      <th className="py-3 px-4">Stock</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {filteredProducts.map((product) => {
                      const isOut = product.stock <= 0;
                      const isLow = product.stock > 0 && product.stock <= 3;
                      const isBusy = updatingId === product.id;
                      return (
                        <tr
                          key={product.id}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          {/* Product name + image */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                className="w-10 h-10 rounded-xl object-cover border border-slate-200 flex-shrink-0"
                              />
                              <div>
                                <Link href={`/product/${product.id}`}>
                                  <h4 className="font-bold text-slate-900 text-sm hover:text-emerald-700 line-clamp-1">
                                    {product.name}
                                  </h4>
                                </Link>
                                {product.storeName && (
                                  <span className="text-[11px] text-slate-400">
                                    {product.storeName}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Category */}
                          <td className="py-3.5 px-4">
                            <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md text-[11px]">
                              {product.category}
                            </span>
                          </td>

                          {/* SKU */}
                          <td className="py-3.5 px-4 font-mono text-slate-400">
                            {product.sku || 'N/A'}
                          </td>

                          {/* Price */}
                          <td className="py-3.5 px-4 font-extrabold text-slate-900">
                            {formatCurrency(product.price)}
                          </td>

                          {/* Stock */}
                          <td className="py-3.5 px-4 font-bold">
                            {isOut ? (
                              <span className="text-rose-600">0 — Out of stock</span>
                            ) : isLow ? (
                              <span className="text-amber-600">{product.stock} left (low)</span>
                            ) : (
                              <span className="text-emerald-700">{product.stock} in stock</span>
                            )}
                          </td>

                          {/* Active toggle */}
                          <td className="py-3.5 px-4">
                            <button
                              id={`toggle-active-${product.id}`}
                              onClick={() => handleToggleActive(product)}
                              disabled={isBusy}
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 transition-colors disabled:opacity-50 ${
                                product.isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                              title={product.isActive ? 'Click to hide from customers' : 'Click to show to customers'}
                            >
                              {isBusy ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : product.isActive ? (
                                <ToggleRight className="w-3.5 h-3.5" />
                              ) : (
                                <ToggleLeft className="w-3.5 h-3.5" />
                              )}
                              {product.isActive ? 'Active' : 'Inactive'}
                            </button>
                          </td>

                          {/* Actions */}
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {/* Edit */}
                              <Link
                                href={`/store-owner/products/${product.id}/edit`}
                                id={`edit-product-${product.id}`}
                                className="p-1.5 text-slate-400 hover:text-emerald-700 rounded-lg hover:bg-emerald-50 transition-colors"
                                title="Edit product"
                              >
                                <Edit2 className="w-4 h-4" />
                              </Link>

                              {/* Deactivate */}
                              <button
                                id={`deactivate-product-${product.id}`}
                                onClick={() => handleDeactivate(product)}
                                disabled={isBusy}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors disabled:opacity-50"
                                title="Deactivate product (preserves reservations)"
                              >
                                {isBusy ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Trash2 className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-12 text-xs text-slate-400 space-y-3">
                <Package className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="font-semibold">
                  {searchQuery
                    ? 'No products match your search.'
                    : 'No products in your store catalogue yet.'}
                </p>
                {!searchQuery && (
                  <Link
                    href="/store-owner/products/new"
                    className="inline-flex items-center gap-1 text-emerald-700 font-bold hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add your first product
                  </Link>
                )}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
