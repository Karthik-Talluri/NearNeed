'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, Store, Product, Reservation, UserRole, SearchFilters, ReservationStatus } from '@/types';
import { INITIAL_USERS, INITIAL_STORES, INITIAL_PRODUCTS, INITIAL_RESERVATIONS } from '@/lib/mockData';

interface NearNeedContextType {
  currentUser: User;
  isAuthenticated: boolean;
  isAuthLoaded: boolean;
  demoModeEnabled: boolean;
  users: User[];
  switchRole: (role: UserRole) => void;
  loginUser: (
    email: string,
    password?: string,
    options?: { demoMode?: boolean; demoRole?: UserRole }
  ) => Promise<User | null>;
  registerUser: (userData: Partial<User> & { password?: string }) => Promise<User | null>;
  refreshSession: () => Promise<User | null>;
  logoutUser: () => Promise<void>;
  
  // Stores
  stores: Store[];
  addStore: (storeData: Omit<Store, 'id' | 'rating' | 'reviewCount' | 'isVerified' | 'isActive'>) => Promise<Store | null>;
  updateStore: (id: string, storeData: Partial<Store>) => void;
  deleteStore: (id: string) => void;
  
  // Products
  products: Product[];
  addProduct: (productData: Omit<Product, 'id' | 'storeName' | 'storeDistanceKm' | 'storeAddress' | 'storePhone'>) => Promise<Product | null>;
  updateProduct: (id: string, productData: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  
  // Reservations
  reservations: Reservation[];
  createReservation: (reservationData: {
    productId: string;
    quantity: number;
    pickupDate: string;
    pickupTime: string;
    notes?: string;
  }) => Reservation;
  updateReservationStatus: (id: string, status: ReservationStatus) => Promise<void>;
  cancelReservation: (id: string) => void;
  
  // Location & Search
  userLocation: {
    address: string;
    area?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    lat: number;
    lng: number;
    isDetected?: boolean;
  };
  setUserLocation: (loc: {
    address: string;
    area?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    lat: number;
    lng: number;
    isDetected?: boolean;
  }) => void;
  searchFilters: SearchFilters;
  setSearchFilters: React.Dispatch<React.SetStateAction<SearchFilters>>;
  resetSearchFilters: () => void;
  
  // Saved Stores
  toggleSaveStore: (storeId: string) => void;
}

const defaultSearchFilters: SearchFilters = {
  query: '',
  category: 'all',
  location: 'Chennai, Tamil Nadu',
  maxDistanceKm: 25,
  inStockOnly: false,
  sortBy: 'distance',
};

const NearNeedContext = createContext<NearNeedContextType | undefined>(undefined);

export const NearNeedProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [currentUser, setCurrentUser] = useState<User>(INITIAL_USERS[0]); // Customer by default
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthLoaded, setIsAuthLoaded] = useState<boolean>(false);
  const [demoModeEnabled, setDemoModeEnabled] = useState<boolean>(
    process.env.NODE_ENV === 'development'
  );
  const [stores, setStores] = useState<Store[]>(INITIAL_STORES);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [reservations, setReservations] = useState<Reservation[]>(INITIAL_RESERVATIONS);
  
  const [userLocation, setUserLocationState] = useState<{
    address: string;
    area?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    lat: number;
    lng: number;
    isDetected?: boolean;
  }>({
    address: 'Chennai, Tamil Nadu',
    city: 'Chennai',
    state: 'Tamil Nadu',
    lat: 13.0827,
    lng: 80.2707,
  });

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('nearneed_user_location');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.address === 'string' && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
          setUserLocationState(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setUserLocation = (loc: {
    address: string;
    area?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    lat: number;
    lng: number;
    isDetected?: boolean;
  }) => {
    setUserLocationState(loc);
    try {
      window.localStorage.setItem('nearneed_user_location', JSON.stringify(loc));
    } catch {
      // ignore storage errors
    }
  };

  const [searchFilters, setSearchFilters] = useState<SearchFilters>(defaultSearchFilters);

  // Function to load stores from PostgreSQL database via /api/stores
  const loadDatabaseStores = async (isStoreOwner = false) => {
    try {
      const url = isStoreOwner ? '/api/stores?mine=true' : '/api/stores';
      const storesRes = await fetch(url);
      if (storesRes.ok) {
        const storesData = await storesRes.json();
        if (Array.isArray(storesData.stores)) {
          setStores(storesData.stores);
        }
      }
    } catch (err) {
      console.error('Error fetching stores from DB:', err);
    }
  };

  // Function to load products from PostgreSQL database
  const loadDatabaseProducts = async (isStoreOwner = false) => {
    try {
      const url = isStoreOwner ? '/api/store-owner/products' : '/api/products/search?limit=100';
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.products)) {
          setProducts(data.products);
        }
      }
    } catch (err) {
      console.error('Error fetching products from DB:', err);
    }
  };

  // Function to load reservations from PostgreSQL database
  const loadDatabaseReservations = async (isStoreOwner = false) => {
    try {
      const url = isStoreOwner ? '/api/store-owner/reservations' : '/api/reservations';
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.reservations && Array.isArray(data.reservations)) {
          setReservations(data.reservations);
        }
      }
    } catch (err) {
      console.error('Error fetching reservations from DB:', err);
    }
  };

  const refreshSession = async (): Promise<User | null> => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setDemoModeEnabled(Boolean(data.demoModeEnabled));
        if (data.user) {
          setCurrentUser(data.user);
          setIsAuthenticated(true);
          setIsAuthLoaded(true);
          return data.user as User;
        }
      }
    } catch (err) {
      console.error('Error refreshing session:', err);
    }
    setIsAuthenticated(false);
    setIsAuthLoaded(true);
    return null;
  };

  // Restore authenticated session from /api/auth/me on mount
  useEffect(() => {
    async function checkAuthSession() {
      let isOwner = false;
      let hasSession = false;
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          setDemoModeEnabled(Boolean(data.demoModeEnabled));
          if (data.user) {
            setCurrentUser(data.user);
            setIsAuthenticated(true);
            hasSession = true;
            isOwner = data.user.role === 'STORE_OWNER';
          } else {
            setIsAuthenticated(false);
          }
        }
      } catch (err) {
        console.error('Error checking auth session:', err);
        setIsAuthenticated(false);
      } finally {
        setIsAuthLoaded(true);
      }

      // Always load all active public stores & products for Customer View browsing
      await Promise.all([
        loadDatabaseStores(false),
        loadDatabaseProducts(false),
        hasSession ? loadDatabaseReservations(isOwner) : Promise.resolve(),
      ]);
    }
    checkAuthSession();
  }, []);

  // Sync products with stores information whenever stores update
  useEffect(() => {
    setProducts((prevProducts) =>
      prevProducts.map((prod) => {
        const matchingStore = stores.find((s) => s.id === prod.storeId);
        if (matchingStore) {
          return {
            ...prod,
            storeName: matchingStore.name,
            storeDistanceKm: matchingStore.distanceKm ?? prod.storeDistanceKm ?? null,
            storeAddress: matchingStore.address,
            storePhone: matchingStore.phone,
          };
        }
        return prod;
      })
    );
  }, [stores]);

  const switchRole = (role: UserRole) => {
    // Role is determined by the authenticated server-side session; never spoof auth client-side.
    if (isAuthenticated) return;
    setCurrentUser((prev) => ({
      ...prev,
      role,
    }));
  };

  const loginUser = async (
    email: string,
    password?: string,
    options?: { demoMode?: boolean; demoRole?: UserRole }
  ): Promise<User | null> => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password: password || '',
        ...(options?.demoMode ? { demoMode: true, demoRole: options.demoRole } : {}),
      }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Invalid email address or password.');
    }
    const data = await res.json();
    if (data.user) {
      setCurrentUser(data.user);
      setIsAuthenticated(true);
      setIsAuthLoaded(true);
      const isOwner = data.user.role === 'STORE_OWNER';
      void Promise.all([
        loadDatabaseStores(isOwner),
        loadDatabaseProducts(isOwner),
        loadDatabaseReservations(isOwner),
      ]);
      return data.user;
    }
    return null;
  };

  const registerUser = async (userData: Partial<User> & { password?: string }): Promise<User | null> => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Registration failed.');
    }
    const data = await res.json();
    if (data.user) {
      setCurrentUser(data.user);
      setIsAuthenticated(true);
      setIsAuthLoaded(true);
      const isOwner = data.user.role === 'STORE_OWNER';
      void Promise.all([
        loadDatabaseStores(isOwner),
        loadDatabaseProducts(isOwner),
        loadDatabaseReservations(isOwner),
      ]);
      return data.user;
    }
    return null;
  };

  const logoutUser = async (): Promise<void> => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      setCurrentUser(INITIAL_USERS[0]);
      setIsAuthenticated(false);
      setReservations([]);
      await loadDatabaseStores(false);
      await loadDatabaseProducts(false);
    }
  };

  // Store Management
  const addStore = async (storeData: Omit<Store, 'id' | 'rating' | 'reviewCount' | 'isVerified' | 'isActive'>): Promise<Store | null> => {
    const res = await fetch('/api/stores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(storeData),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to create store.');
    }

    const data = await res.json();
    if (data.store) {
      const createdStore: Store = data.store;
      setStores((prev) => [createdStore, ...prev.filter((s) => s.id !== createdStore.id)]);
      return createdStore;
    }

    return null;
  };

  const updateStore = (id: string, storeData: Partial<Store>) => {
    setStores((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...storeData } : s))
    );
  };

  const deleteStore = (id: string) => {
    setStores((prev) => prev.filter((s) => s.id !== id));
  };

  // Product Management
  const addProduct = async (productData: Omit<Product, 'id' | 'storeName' | 'storeDistanceKm' | 'storeAddress' | 'storePhone'>): Promise<Product | null> => {
    try {
      const res = await fetch('/api/store-owner/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(productData),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.product) {
          const createdProduct: Product = data.product;
          setProducts((prev) => [createdProduct, ...prev.filter((p) => p.id !== createdProduct.id)]);
          return createdProduct;
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        console.error('Failed to create product via API:', errData.error);
      }
    } catch (err) {
      console.error('API Error adding product:', err);
    }

    // Fallback if API fails
    const matchingStore = stores.find((s) => s.id === productData.storeId);
    const fallbackProduct: Product = {
      ...productData,
      id: `prod-${Date.now()}`,
      storeName: matchingStore?.name || 'Local Store',
      storeDistanceKm: matchingStore?.distanceKm || 1.0,
      storeAddress: matchingStore?.address || 'Main St',
      storePhone: matchingStore?.phone || '',
    };
    setProducts((prev) => [fallbackProduct, ...prev]);
    return fallbackProduct;
  };

  const updateProduct = async (id: string, productData: Partial<Product>): Promise<void> => {
    try {
      const res = await fetch(`/api/store-owner/products/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(productData),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.product) {
          setProducts((prev) =>
            prev.map((p) => (p.id === id ? { ...p, ...data.product } : p))
          );
          return;
        }
      }
    } catch (err) {
      console.error('API Error updating product:', err);
    }

    // Fallback in-memory update
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...productData } : p))
    );
  };

  const deleteProduct = async (id: string): Promise<void> => {
    try {
      const res = await fetch(`/api/store-owner/products/${id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        const data = await res.json();
        if (data.product) {
          setProducts((prev) =>
            prev.map((p) => (p.id === id ? { ...p, isActive: false } : p))
          );
          return;
        }
      }
    } catch (err) {
      console.error('API Error deleting product:', err);
    }

    // Fallback soft delete
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, isActive: false } : p)));
  };

  // Reservations
  const createReservation = (data: {
    productId: string;
    quantity: number;
    pickupDate: string;
    pickupTime: string;
    notes?: string;
  }) => {
    const targetProduct = products.find((p) => p.id === data.productId);
    if (!targetProduct) throw new Error('Product not found');
    const targetStore = stores.find((s) => s.id === targetProduct.storeId);

    const newRes: Reservation = {
      id: `res-${Date.now()}`,
      reservationNumber: `NN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userEmail: currentUser.email,
      userPhone: currentUser.phone || '+91 98765 43210',
      storeId: targetProduct.storeId,
      storeName: targetStore?.name || targetProduct.storeName || 'Store',
      storeAddress: targetStore?.address || targetProduct.storeAddress || '',
      productId: targetProduct.id,
      productName: targetProduct.name,
      productImage: targetProduct.imageUrl,
      quantity: data.quantity,
      unitPrice: targetProduct.price,
      totalPrice: targetProduct.price * data.quantity,
      status: 'PENDING',
      pickupDate: data.pickupDate,
      pickupTime: data.pickupTime,
      notes: data.notes,
      createdAt: new Date().toISOString(),
    };

    setProducts((prev) =>
      prev.map((p) =>
        p.id === data.productId
          ? { ...p, stock: Math.max(0, p.stock - data.quantity) }
          : p
      )
    );

    setReservations((prev) => [newRes, ...prev]);
    return newRes;
  };

  const updateReservationStatus = async (id: string, status: ReservationStatus) => {
    const isOwner = currentUser?.role === 'STORE_OWNER';
    const url = isOwner ? `/api/store-owner/reservations/${id}` : `/api/reservations/${id}`;
    const body = isOwner ? { status } : { action: status === 'CANCELLED' ? 'CANCEL' : status };

    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.reservation) {
          setReservations((prev) =>
            prev.map((r) => (r.id === id ? data.reservation : r))
          );
          await loadDatabaseProducts(isOwner);
          return;
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to update status to ${status}`);
      }
    } catch (err) {
      console.error('API error updating reservation status:', err);
      // Fallback in-memory update
      setReservations((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status } : r))
      );
      throw err;
    }
  };

  const cancelReservation = (id: string) => {
    updateReservationStatus(id, 'CANCELLED');
  };

  const resetSearchFilters = () => {
    setSearchFilters(defaultSearchFilters);
  };

  const toggleSaveStore = (storeId: string) => {
    setCurrentUser((prev) => {
      const saved = prev.savedStores || [];
      const updated = saved.includes(storeId)
        ? saved.filter((id) => id !== storeId)
        : [...saved, storeId];
      return { ...prev, savedStores: updated };
    });
  };

  return (
    <NearNeedContext.Provider
      value={{
        currentUser,
        isAuthenticated,
        isAuthLoaded,
        demoModeEnabled,
        users,
        switchRole,
        loginUser,
        registerUser,
        refreshSession,
        logoutUser,
        stores,
        addStore,
        updateStore,
        deleteStore,
        products,
        addProduct,
        updateProduct,
        deleteProduct,
        reservations,
        createReservation,
        updateReservationStatus,
        cancelReservation,
        userLocation,
        setUserLocation,
        searchFilters,
        setSearchFilters,
        resetSearchFilters,
        toggleSaveStore,
      }}
    >
      {children}
    </NearNeedContext.Provider>
  );
};

export const useNearNeed = () => {
  const context = useContext(NearNeedContext);
  if (!context) {
    throw new Error('useNearNeed must be used within a NearNeedProvider');
  }
  return context;
};
