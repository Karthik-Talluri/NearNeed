'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { CATEGORIES } from '@/lib/mockData';
import { ArrowLeft, Loader2, AlertCircle, Save } from 'lucide-react';

export default function AddProductPage() {
  const router = useRouter();
  const { currentUser, isAuthenticated, isAuthLoaded } = useNearNeed();

  // ── Auth Guard ────────────────────────────────────────────────
  useEffect(() => {
    if (isAuthLoaded) {
      if (!isAuthenticated) router.push('/portal-login?redirect=/store-owner/products/new');
      else if (currentUser.role !== 'STORE_OWNER') router.push('/');
    }
  }, [isAuthLoaded, isAuthenticated, currentUser, router]);

  // ── Store(s) (fetched from DB) ────────────────────────────────
  const [ownerStores, setOwnerStores] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const storeName = ownerStores.find((s) => s.id === selectedStoreId)?.name || ownerStores[0]?.name || '';

  const loadStoreName = useCallback(async () => {
    try {
      const res = await fetch('/api/stores?mine=true');
      if (res.ok) {
        const data = await res.json();
        if (data.stores && data.stores.length > 0) {
          setOwnerStores(data.stores);
          setSelectedStoreId((prev) => prev || data.stores[0].id);
        }
      }
    } catch {
      // non-critical, just for the label
    }
  }, []);

  useEffect(() => {
    if (isAuthLoaded && isAuthenticated && currentUser.role === 'STORE_OWNER') {
      loadStoreName();
    }
  }, [isAuthLoaded, isAuthenticated, currentUser, loadStoreName]);

  // ── Form State ────────────────────────────────────────────────
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0].name);
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [sku, setSku] = useState('');
  const [imageUrl, setImageUrl] = useState(
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&q=80&w=800'
  );
  const [tagsInput, setTagsInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // ── Validation ────────────────────────────────────────────────
  const validate = (): string | null => {
    if (!name.trim() || name.trim().length < 2)
      return 'Product name must be at least 2 characters.';
    if (!category) return 'Please select a category.';
    const numPrice = parseFloat(price);
    if (isNaN(numPrice) || numPrice < 0) return 'Price must be a valid non-negative number.';
    const numStock = parseInt(stock, 10);
    if (isNaN(numStock) || numStock < 0) return 'Stock quantity must be a valid non-negative number.';
    if (imageUrl && !imageUrl.startsWith('http'))
      return 'Image URL must start with http:// or https://';
    return null;
  };

  // ── Submit ────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const validationError = validate();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setIsLoading(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await fetch('/api/store-owner/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: selectedStoreId || undefined,
          name: name.trim(),
          description: description.trim(),
          category,
          price: parseFloat(price),
          sku: sku.trim() || undefined,
          stock: parseInt(stock, 10),
          imageUrl: imageUrl.trim(),
          tags,
          isActive: true,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to create product (${res.status}).`);
      }

      router.push('/store-owner/products');
    } catch (err: any) {
      console.error('Add product error:', err);
      setErrorMsg(err.message || 'An error occurred while creating the product.');
    } finally {
      setIsLoading(false);
    }
  };

  // ── Guard ─────────────────────────────────────────────────────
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

  // ── Render ────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">

        <button
          onClick={() => router.back()}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Products
        </button>

        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
          <div>
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
              {storeName || 'Store Setup'}
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              Add New Product to Store Catalog
            </h1>
            {ownerStores.length > 1 && (
              <div className="mt-3">
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Target Store
                </label>
                <select
                  value={selectedStoreId}
                  onChange={(e) => setSelectedStoreId(e.target.value)}
                  className="w-full sm:w-auto px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-800"
                >
                  {ownerStores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <p className="text-xs text-slate-500 mt-1">
              This product will be linked to your store server-side and appear immediately in nearby customer search results.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">

            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {errorMsg}
              </div>
            )}

            {/* Product Name */}
            <div>
              <label htmlFor="new-name" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Product Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="new-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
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
                <label htmlFor="new-category" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Category <span className="text-rose-500">*</span>
                </label>
                <select
                  id="new-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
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
                <label htmlFor="new-sku" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  SKU (Optional)
                </label>
                <input
                  id="new-sku"
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="e.g. UT-SHIRT-BLK"
                  maxLength={100}
                  className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Price & Stock */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="new-price" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Price (₹ INR) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="new-price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="1299"
                  className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label htmlFor="new-stock" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Initial Stock Quantity <span className="text-rose-500">*</span>
                </label>
                <input
                  id="new-stock"
                  type="number"
                  min="0"
                  step="1"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  placeholder="10"
                  className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            {/* Image URL */}
            <div>
              <label htmlFor="new-image-url" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Image URL
              </label>
              <input
                id="new-image-url"
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://images.unsplash.com/…"
                className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              {imageUrl && (
                <div className="mt-2 flex items-center gap-3">
                  <img
                    src={imageUrl}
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
              <label htmlFor="new-description" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Description
              </label>
              <textarea
                id="new-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed description of the product, fabric, materials, sizes available…"
                rows={4}
                maxLength={2000}
                className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            {/* Tags */}
            <div>
              <label htmlFor="new-tags" className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Search Tags <span className="text-slate-400 font-normal normal-case">(comma-separated)</span>
              </label>
              <input
                id="new-tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="black shirt, formal, cotton, dress shirt"
                className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            {/* Form Buttons */}
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => router.back()}
                className="px-5 py-2.5 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                id="submit-new-product-btn"
                type="submit"
                disabled={isLoading}
                className="px-6 py-2.5 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md disabled:opacity-50 flex items-center gap-2 transition-colors"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving Product…
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save &amp; Publish Item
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
