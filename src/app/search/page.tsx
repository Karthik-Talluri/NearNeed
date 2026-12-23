'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useNearNeed } from '@/context/NearNeedContext';
import { ProductCard } from '@/components/ProductCard';
import { ReservationModal } from '@/components/ReservationModal';
import { LocationSelectorModal } from '@/components/LocationSelectorModal';
import { CATEGORIES } from '@/lib/mockData';
import { formatCurrency } from '@/lib/formatters';
import { Product, Store } from '@/types';
import {
  Search as SearchIcon,
  MapPin,
  RotateCcw,
  ArrowUpDown,
  PackageX,
  Loader2,
  AlertCircle,
  Store as StoreIcon,
  ArrowRight,
  ChevronDown,
  Navigation,
} from 'lucide-react';

const PAGE_SIZE = 24;

export default function SearchPage() {
  const { searchFilters, setSearchFilters, resetSearchFilters, userLocation, setUserLocation } = useNearNeed();
  const [selectedProductToReserve, setSelectedProductToReserve] = useState<Product | null>(null);
  const [locationModalOpen, setLocationModalOpen] = useState<boolean>(false);

  // API Search State
  const [dbProducts, setDbProducts] = useState<Product[]>([]);
  const [nearbyStores, setNearbyStores] = useState<Store[]>([]);
  const [page, setPage] = useState<number>(1);
  const [totalProducts, setTotalProducts] = useState<number>(0);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const query = searchFilters.query;
  const category = searchFilters.category;
  const maxDistanceKm = searchFilters.maxDistanceKm;
  const inStockOnly = searchFilters.inStockOnly;
  const sortBy = searchFilters.sortBy;

  const buildSearchParams = useCallback(
    (targetPage: number) => {
      const params = new URLSearchParams();
      if (query.trim()) params.append('q', query.trim());
      if (category && category !== 'all') params.append('category', category);
      if (inStockOnly) params.append('inStock', 'true');
      if (userLocation.lat && userLocation.lng) {
        params.append('lat', userLocation.lat.toString());
        params.append('lng', userLocation.lng.toString());
      }
      params.append('maxDistance', maxDistanceKm.toString());
      params.append('sortBy', sortBy);
      params.append('page', targetPage.toString());
      params.append('limit', PAGE_SIZE.toString());
      return params;
    },
    [query, category, inStockOnly, maxDistanceKm, sortBy, userLocation.lat, userLocation.lng]
  );

  // Fetch page 1 of products and matching nearby stores whenever filters change
  useEffect(() => {
    let isMounted = true;

    async function fetchSearchResults() {
      setLoading(true);
      setError(null);
      setPage(1);

      try {
        const productParams = buildSearchParams(1);
        const storeParams = new URLSearchParams();
        if (query.trim()) storeParams.append('q', query.trim());
        if (category && category !== 'all') storeParams.append('category', category);
        if (inStockOnly) storeParams.append('inStock', 'true');
        if (userLocation.lat && userLocation.lng) {
          storeParams.append('lat', userLocation.lat.toString());
          storeParams.append('lng', userLocation.lng.toString());
        }
        storeParams.append('radius', maxDistanceKm.toString());

        const [prodRes, storeRes] = await Promise.all([
          fetch(`/api/products/search?${productParams.toString()}`),
          fetch(`/api/stores/nearby?${storeParams.toString()}`),
        ]);

        if (!prodRes.ok) {
          const errorData = await prodRes.json().catch(() => ({}));
          throw new Error(errorData.error || `Search request failed (${prodRes.status})`);
        }

        const prodData = await prodRes.json();
        const storeData = storeRes.ok ? await storeRes.json() : { stores: [] };

        if (isMounted) {
          const loaded: Product[] = prodData.products || [];
          setDbProducts(loaded);
          setTotalProducts(prodData.pagination?.total ?? loaded.length);
          setHasMore(Boolean(prodData.pagination?.hasMore));
          setNearbyStores(storeData.stores || []);
        }
      } catch (err: unknown) {
        if (isMounted) {
          console.error('Failed to fetch search results from API:', err);
          setError(err instanceof Error ? err.message : 'An error occurred while connecting to the database search service.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchSearchResults();

    return () => {
      isMounted = false;
    };
  }, [buildSearchParams, query, category, inStockOnly, maxDistanceKm, userLocation.lat, userLocation.lng]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const params = buildSearchParams(nextPage);
      const res = await fetch(`/api/products/search?${params.toString()}`);
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to load more products (${res.status})`);
      }
      const data = await res.json();
      const moreProducts: Product[] = data.products || [];
      setDbProducts((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const uniqueNew = moreProducts.filter((p) => !existingIds.has(p.id));
        return [...prev, ...uniqueNew];
      });
      setPage(nextPage);
      setTotalProducts(data.pagination?.total ?? totalProducts);
      setHasMore(Boolean(data.pagination?.hasMore));
    } catch (err: unknown) {
      console.error('Load more products error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load additional products.');
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Page Header */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
                Product Finder
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Search Local Products & Inventory
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Showing physical stores around <strong className="text-slate-800">{userLocation.address}</strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start">
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 rounded-xl transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Use My Current / Change Location</span>
              </button>
              <button
                onClick={resetSearchFilters}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3.5 py-2 rounded-xl transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset All Filters</span>
              </button>
            </div>
          </div>

          {/* Search Inputs Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2">

            {/* Query */}
            <div className="sm:col-span-6 relative flex items-center bg-slate-50 rounded-2xl border border-slate-300 px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-emerald-500">
              <SearchIcon className="w-4 h-4 text-emerald-600 mr-2 flex-shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setSearchFilters({ ...searchFilters, query: e.target.value })}
                placeholder="Search product name, keyword, or store..."
                className="w-full bg-transparent text-xs sm:text-sm font-medium focus:outline-none placeholder-slate-400"
              />
            </div>

            {/* Category */}
            <div className="sm:col-span-3 bg-slate-50 rounded-2xl border border-slate-300 px-3 py-2.5">
              <select
                value={category}
                onChange={(e) => setSearchFilters({ ...searchFilters, category: e.target.value })}
                className="w-full bg-transparent text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="all">All Categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Dropdown */}
            <div className="sm:col-span-3 bg-slate-50 rounded-2xl border border-slate-300 px-3 py-2.5 flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSearchFilters({ ...searchFilters, sortBy: e.target.value as 'distance' | 'price_asc' | 'price_desc' | 'rating' })}
                className="w-full bg-transparent text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="distance">Sort by: Nearest Distance</option>
                <option value="price_asc">Sort by: Price (Low to High)</option>
                <option value="price_desc">Sort by: Price (High to Low)</option>
              </select>
            </div>

          </div>

          {/* Secondary Filter Bar */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs">

            {/* Radius Slider */}
            <div className="flex items-center gap-3 bg-slate-100/70 px-3 py-1.5 rounded-xl border border-slate-200">
              <MapPin className="w-4 h-4 text-emerald-600" />
              <span className="font-semibold text-slate-700">Max Distance:</span>
              <input
                type="range"
                min={1}
                max={50}
                value={maxDistanceKm}
                onChange={(e) => setSearchFilters({ ...searchFilters, maxDistanceKm: Number(e.target.value) })}
                className="w-24 accent-emerald-600 cursor-pointer"
              />
              <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                {maxDistanceKm} km
              </span>
            </div>

            {/* In Stock Checkbox */}
            <label className="flex items-center gap-2 cursor-pointer bg-slate-100/70 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 transition-colors">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setSearchFilters({ ...searchFilters, inStockOnly: e.target.checked })}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4"
              />
              <span className="font-semibold text-slate-700">Show In Stock Only</span>
            </label>

            {/* Results Count */}
            <div className="text-slate-500 font-medium">
              {loading ? (
                <span className="flex items-center gap-1.5 text-emerald-600">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Searching database...</span>
                </span>
              ) : (
                <>
                  Showing <strong className="text-slate-900">{dbProducts.length}</strong> of{' '}
                  <strong className="text-slate-900">{totalProducts}</strong> matching products
                </>
              )}
            </div>

          </div>

        </div>

        {/* LOADING STATE */}
        {loading && (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center max-w-lg mx-auto space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Searching Database</h3>
              <p className="text-xs text-slate-500 mt-1">
                Fetching live products from PostgreSQL Prisma inventory...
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
              <h3 className="text-base font-bold text-red-900">Search Error</h3>
              <p className="text-xs text-red-600 mt-1">{error}</p>
            </div>
            <button
              onClick={resetSearchFilters}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl transition-colors"
            >
              Try Again
            </button>
          </div>
        )}

        {/* NEARBY STORES OFFERING MATCHING PRODUCTS */}
        {!loading && !error && nearbyStores.length > 0 && (
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <StoreIcon className="w-4 h-4 text-emerald-600" />
                <h2 className="text-sm font-extrabold text-slate-900">
                  Nearby Stores with Matching Products ({nearbyStores.length})
                </h2>
              </div>
              <Link
                href="/stores"
                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
              >
                <span>View All Stores</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {nearbyStores.slice(0, 6).map((store) => (
                <Link
                  key={store.id}
                  href={`/store/${store.id}`}
                  className="p-3.5 rounded-2xl border border-slate-200 hover:border-emerald-300 bg-slate-50/70 hover:bg-emerald-50/40 transition-all flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-sm text-slate-900 truncate">{store.name}</h3>
                      {typeof store.distanceKm === 'number' && (
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full flex-shrink-0">
                          {store.distanceKm} km
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {store.address}, {store.city}
                    </p>
                  </div>
                  {store.matchingProducts && store.matchingProducts.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/70 space-y-1">
                      {store.matchingProducts.slice(0, 2).map((mp) => (
                        <div key={mp.id} className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-700 font-medium truncate">{mp.name}</span>
                          <span className="font-bold text-slate-900 flex-shrink-0 ml-2">
                            {formatCurrency(mp.price)} ({mp.stock} in stock)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* PRODUCT PRICE COMPARISON ACROSS STORES */}
        {!loading && !error && dbProducts.length > 1 && (
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900">
                Product Price Comparison Across Nearby Stores
              </h2>
              <span className="text-[11px] text-slate-500">
                Comparing {Math.min(dbProducts.length, 6)} results
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Product</th>
                    <th className="py-2.5 px-3">Store</th>
                    <th className="py-2.5 px-3">Distance</th>
                    <th className="py-2.5 px-3">Price</th>
                    <th className="py-2.5 px-3">Stock</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...dbProducts]
                    .sort((a, b) => a.price - b.price)
                    .slice(0, 6)
                    .map((p) => (
                      <tr key={`cmp-${p.id}`} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{p.name}</td>
                        <td className="py-2.5 px-3 text-slate-600">{p.storeName}</td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {typeof p.storeDistanceKm === 'number' ? `${p.storeDistanceKm} km` : '—'}
                        </td>
                        <td className="py-2.5 px-3 font-extrabold text-emerald-700">
                          {formatCurrency(p.price)}
                        </td>
                        <td className="py-2.5 px-3">{p.stock} available</td>
                        <td className="py-2.5 px-3 text-right">
                          <Link
                            href={`/product/${p.id}`}
                            className="font-bold text-emerald-700 hover:underline"
                          >
                            View Details
                          </Link>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* RESULTS GRID */}
        {!loading && !error && dbProducts.length > 0 && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {dbProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onReserve={(prod) => setSelectedProductToReserve(prod)}
                />
              ))}
            </div>

            {hasMore && (
              <div className="flex justify-center pt-2">
                <button
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="px-6 py-3 rounded-2xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-xs flex items-center gap-2 transition-colors shadow-xs disabled:opacity-50"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                      <span>Loading more products...</span>
                    </>
                  ) : (
                    <>
                      <span>Load More Products ({totalProducts - dbProducts.length} remaining)</span>
                      <ChevronDown className="w-4 h-4 text-emerald-600" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {/* NO PRODUCTS FOUND STATE */}
        {!loading && !error && dbProducts.length === 0 && (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center max-w-lg mx-auto space-y-4 shadow-xs">
            <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
              <PackageX className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">No Products Found</h3>
              <p className="text-xs text-slate-500 mt-1">
                We couldn&apos;t find any products matching your search criteria in the PostgreSQL database around {userLocation.address}.
              </p>
            </div>
            <button
              onClick={resetSearchFilters}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-colors"
            >
              Reset Search & Filters
            </button>
          </div>
        )}

      </div>

      {/* Reservation Modal */}
      {selectedProductToReserve && (
        <ReservationModal
          product={selectedProductToReserve}
          onClose={() => setSelectedProductToReserve(null)}
        />
      )}

      {locationModalOpen && (
        <LocationSelectorModal
          currentLocation={userLocation}
          onSelect={(loc) => setUserLocation(loc)}
          onClose={() => setLocationModalOpen(false)}
        />
      )}
    </div>
  );
}
