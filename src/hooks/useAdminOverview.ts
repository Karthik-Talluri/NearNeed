'use client';

import { useState, useEffect, useCallback } from 'react';
import { useNearNeed } from '@/context/NearNeedContext';
import {
  INITIAL_USERS,
  INITIAL_STORES,
  INITIAL_PRODUCTS,
  INITIAL_RESERVATIONS,
} from '@/lib/mockData';

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  phone?: string | null;
  city?: string | null;
  avatarUrl?: string | null;
}

export interface AdminStoreItem {
  id: string;
  name: string;
  category: string;
  address: string;
  city: string;
  phone?: string | null;
  logoUrl?: string | null;
  rating: number;
  isVerified: boolean;
  isActive: boolean;
}

export interface AdminProductItem {
  id: string;
  isActive: boolean;
}

export interface AdminReservationItem {
  id: string;
  status: string;
  totalPrice: number;
}

export interface AdminOverviewData {
  users: AdminUserItem[];
  stores: AdminStoreItem[];
  products: AdminProductItem[];
  reservations: AdminReservationItem[];
}

export function useAdminOverview() {
  const { currentUser, isAuthenticated, isAuthLoaded, demoModeEnabled } = useNearNeed();
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAuthorizedAdmin = isAuthenticated && currentUser.role === 'ADMIN';
  const isAccessRestricted = isAuthLoaded && !isAuthorizedAdmin && !demoModeEnabled;

  const loadAdminOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/overview');
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to load admin overview.');
      }
      const data = await res.json();
      setOverview(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthLoaded || !isAuthorizedAdmin) return;
    let cancelled = false;
    fetch('/api/admin/overview')
      .then(async (res) => {
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || 'Failed to load admin overview.');
        }
        return res.json();
      })
      .then((data) => {
        if (!cancelled) {
          setOverview(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load admin overview.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthLoaded, isAuthorizedAdmin]);

  return {
    isAuthLoaded,
    isAuthorizedAdmin,
    demoModeEnabled,
    isAccessRestricted,
    loading,
    error,
    reload: loadAdminOverview,
    users: (overview?.users ?? (demoModeEnabled ? INITIAL_USERS : [])) as AdminUserItem[],
    stores: (overview?.stores ?? (demoModeEnabled ? INITIAL_STORES : [])) as AdminStoreItem[],
    products: (overview?.products ?? (demoModeEnabled ? INITIAL_PRODUCTS : [])) as AdminProductItem[],
    reservations: (overview?.reservations ?? (demoModeEnabled ? INITIAL_RESERVATIONS : [])) as AdminReservationItem[],
  };
}

