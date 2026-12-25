'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { CATEGORIES } from '@/lib/mockData';
import { ArrowLeft, Loader2, AlertCircle, Save } from 'lucide-react';

interface ProductForm {
  name: string;
  description: string;
  category: string;
  price: string;
  stock: string;
  sku: string;
  imageUrl: string;
  tagsInput: string;
  isActive: boolean;
}

const EMPTY_FORM: ProductForm = {
  name: '',
  description: '',
  category: CATEGORIES[0].name,
  price: '',
  stock: '10',
  sku: '',
  imageUrl:
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&q=80&w=800',
  tagsInput: '',
  isActive: true,
};

export default function EditProductPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const productId = params?.id;

  const { currentUser, isAuthenticated, isAuthLoaded } = useNearNeed();

  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // ── Auth Guard ────────────────────────────────────────────────
  useEffect(() => {
    if (isAuthLoaded) {
      if (!isAuthenticated) router.push('/portal-login');
      else if (currentUser.role !== 'STORE_OWNER') router.push('/');
    }
  }, [isAuthLoaded, isAuthenticated, currentUser, router]);

  // ── Load existing product from DB ─────────────────────────────
  // Uses the dedicated GET /api/store-owner/products/[id] endpoint which:
  //  a) only fetches the single product (efficient),
  //  b) verifies server-side that the product belongs to the session user's store.
  const loadProduct = useCallback(async () => {
    if (!productId) return;
    setLoadingProduct(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/store-owner/products/${productId}`);
      if (!res.ok) {
        if (res.status === 401) { router.push('/portal-login'); return; }
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to load product details.');
      }
      const data = await res.json();
      const found = data.product;
      if (!found) {
        throw new Error('Product not found or does not belong to your store.');
      }
      setForm({
        name: found.name || '',
        description: found.description || '',
        category: found.category || CATEGORIES[0].name,
        price: String(found.price ?? ''),
        stock: String(found.stock ?? 10),
        sku: found.sku || '',
        imageUrl: found.imageUrl || EMPTY_FORM.imageUrl,
        tagsInput: Array.isArray(found.tags) ? found.tags.join(', ') : '',
        isActive: found.isActive !== false,
      });
    } catch (err: any) {
      console.error('Load product for edit error:', err);
      setLoadError(err.message || 'Unable to load product.');
    } finally {
      setLoadingProduct(false);
    }
  }, [productId, router]);

  useEffect(() => {
    if (isAuthLoaded && isAuthenticated && currentUser.role === 'STORE_OWNER') {
      loadProduct();
    }
  }, [isAuthLoaded, isAuthenticated, currentUser, loadProduct]);

  // ── Validation helpers ────────────────────────────────────────
  const validate = (): string | null => {
    if (!form.name.trim()) return 'Product name is required.';
    if (form.name.trim().length < 2) return 'Product name must be at least 2 characters.';
    if (!form.category) return 'Please select a category.';
    const price = parseFloat(form.price);
    if (isNaN(price) || price < 0) return 'Price must be a valid non-negative number.';
    const stock = parseInt(form.stock, 10);
    if (isNaN(stock) || stock < 0) return 'Stock quantity must be a valid non-negative number.';
    if (form.imageUrl && !form.imageUrl.startsWith('http')) {
      return 'Image URL must start with http:// or https://';
    }
    return null;
  };

  // ── Save / PATCH ──────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSaveSuccess(false);

    const validationError = validate();
    if (validationError) {
      setSaveError(validationError);
      return;
    }

    setIsSaving(true);
    try {
      const tags = form.tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await fetch(`/api/store-owner/products/${productId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          description: form.description.trim(),
          category: form.category,
          price: parseFloat(form.price),
          stock: parseInt(form.stock, 10),
          sku: form.sku.trim() || undefined,
          imageUrl: form.imageUrl.trim(),
          tags,
          isActive: form.isActive,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Update failed (${res.status}).`);
      }

      setSaveSuccess(true);
      // Redirect back to the product list after a short delay
      setTimeout(() => router.push('/store-owner/products'), 1200);
    } catch (err: any) {
      console.error('Save product error:', err);
      setSaveError(err.message || 'Failed to save product. Please try again.');
    } finally {
      setIsSaving(false);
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

  if (loadingProduct) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
          <p className="text-xs text-slate-500 font-medium">Loading product details…</p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 border border-rose-200 text-center max-w-sm space-y-4 shadow-xs">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h2 className="text-base font-bold text-rose-900">Cannot Load Product</h2>
          <p className="text-xs text-rose-600">{loadError}</p>
          <button
            onClick={() => router.push('/store-owner/products')}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl"
          >
            Back to Products
          </button>
        </div>
      </div>
    );
  }

  // ── Render form ───────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">

        <button
          onClick={() => router.push('/store-owner/products')}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Products
        </button>

        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
          <div>
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
              Edit Product
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              {form.name || 'Product Details'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Ownership is verified on the server — only you can edit your store's products.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">

            {/* Success Banner */}
            {saveSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-medium flex items-center gap-2">
                <Save className="w-4 h-4 text-emerald-600" />
                Product updated successfully! Redirecting…
              </div>
            )}

            {/* Error Banner */}
            {saveError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
                {saveError}
              </div>
            )}

            {/* Product Name */}
            <div>
              <label htmlFor="edit-name" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Product Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="edit-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Classic Black Slim-Fit Formal Shirt"
                className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                required
                minLength={2}
                maxLength={200}
              />
            </div>

            {/* Category & SKU */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-category" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Category <span className="text-rose-500">*</span>
                </label>
                <select
                  id="edit-category"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="edit-sku" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  SKU (Optional)
                </label>
                <input
                  id="edit-sku"
                  type="text"
                  value={form.sku}
                  onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                  placeholder="e.g. UT-SHIRT-BLK"
                  maxLength={100}
                  className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Price & Stock */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-price" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Price (₹ INR) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="edit-price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.price}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                  placeholder="1299"
                  className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label htmlFor="edit-stock" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Stock Quantity <span className="text-rose-500">*</span>
                </label>
                <input
                  id="edit-stock"
                  type="number"
                  min="0"
                  step="1"
                  value={form.stock}
                  onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                  placeholder="10"
                  className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            {/* Image URL */}
            <div>
              <label htmlFor="edit-image-url" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Image URL
              </label>
              <input
                id="edit-image-url"
                type="url"
                value={form.imageUrl}
                onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                placeholder="https://images.unsplash.com/…"
                className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              {form.imageUrl && (
                <div className="mt-2 flex items-center gap-3">
                  <img
                    src={form.imageUrl}
                    alt="Preview"
                    className="w-16 h-16 rounded-xl object-cover border border-slate-200"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                  <span className="text-[11px] text-slate-400">Image preview</span>
                </div>
              )}
            </div>

            {/* Description */}
            <div>
              <label htmlFor="edit-description" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Description
              </label>
              <textarea
                id="edit-description"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Detailed description of the product — fabric, materials, sizes, etc."
                rows={4}
                maxLength={2000}
                className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            {/* Tags */}
            <div>
              <label htmlFor="edit-tags" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Search Tags <span className="text-slate-400 font-normal normal-case">(comma-separated)</span>
              </label>
              <input
                id="edit-tags"
                type="text"
                value={form.tagsInput}
                onChange={(e) => setForm((f) => ({ ...f, tagsInput: e.target.value }))}
                placeholder="black shirt, formal, cotton, dress shirt"
                className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            {/* Visibility toggle */}
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <div>
                <p className="font-semibold text-slate-800">Product Visibility</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {form.isActive
                    ? 'Visible to customers in search results.'
                    : 'Hidden from customers (draft mode).'}
                </p>
              </div>
              <button
                id="edit-toggle-active"
                type="button"
                onClick={() => setForm((f) => ({ ...f, isActive: !f.isActive }))}
                className={`px-4 py-2 rounded-xl font-bold text-xs transition-colors ${
                  form.isActive
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                }`}
              >
                {form.isActive ? 'Active (Visible)' : 'Hidden (Draft)'}
              </button>
            </div>

            {/* Form Buttons */}
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => router.push('/store-owner/products')}
                className="px-5 py-2.5 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                id="save-product-btn"
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md disabled:opacity-50 flex items-center gap-2 transition-colors"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Changes
                  </>
                )}
              </button>
            </div>

          </form>
        </div>
      </div>
    </div>
  );
}
