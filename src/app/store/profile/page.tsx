'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { INDIAN_STATES_AND_UTS, isValidIndianPinCode } from '@/lib/locationData';
import { Store } from '@/types';
import { MapPin, Navigation, Save, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function StoreProfileLocationPage() {
  const router = useRouter();
  const { currentUser, isAuthenticated, isAuthLoaded } = useNearNeed();

  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [state, setState] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const populateForm = (store: Store) => {
    setSelectedStoreId(store.id);
    setName(store.name || '');
    setPhone(store.phone || '');
    setAddress(store.address || '');
    setCity(store.city || '');
    setDistrict(store.district || '');
    setState(store.state || '');
    setZipCode(store.zipCode || '');
    setLat(String(store.lat ?? ''));
    setLng(String(store.lng ?? ''));
  };

  const fetchStores = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/store-owner/store');
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to load store profile.');
      }
      const data = await res.json();
      const loaded: Store[] = data.stores || [];
      setStores(loaded);
      if (loaded.length > 0) {
        populateForm(loaded[0]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load store profile.');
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
        fetchStores();
      }
    }
  }, [isAuthLoaded, isAuthenticated, currentUser, router, fetchStores]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser.');
      return;
    }
    setDetecting(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setLat(latitude.toFixed(6));
        setLng(longitude.toFixed(6));
        try {
          const res = await fetch(`/api/location/reverse?lat=${latitude}&lng=${longitude}`);
          if (res.ok) {
            const data = await res.json();
            const loc = data.location;
            if (loc.city) setCity(loc.city);
            if (loc.district) setDistrict(loc.district);
            if (loc.state) setState(loc.state);
            if (loc.zipCode) setZipCode(loc.zipCode);
          }
        } finally {
          setDetecting(false);
        }
      },
      (err) => {
        setDetecting(false);
        setError(err.message || 'Unable to detect current location.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (zipCode && !isValidIndianPinCode(zipCode)) {
      setError('Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/store-owner/store', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: selectedStoreId,
          name,
          phone,
          address,
          city,
          district,
          state,
          zipCode,
          lat: Number(lat),
          lng: Number(lng),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update store location.');
      }
      setSuccessMsg('Store location and profile saved to PostgreSQL.');
      setStores((prev) => prev.map((s) => (s.id === data.store.id ? data.store : s)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save store.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
                Store Location & Profile
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                India-Wide Store Address & Coordinates
              </h1>
            </div>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={detecting}
              className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 self-start disabled:opacity-50"
            >
              {detecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Navigation className="w-4 h-4" />}
              <span>Use Current Location</span>
            </button>
          </div>

          {loading ? (
            <div className="py-12 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
            </div>
          ) : stores.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No store registered yet. Please register your store first.
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4 text-xs">
              {stores.length > 1 && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Select Store</label>
                  <select
                    value={selectedStoreId}
                    onChange={(e) => {
                      const st = stores.find((s) => s.id === e.target.value);
                      if (st) populateForm(st);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 font-semibold"
                  >
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.city})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Store Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">State / Union Territory</label>
                  <select
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50"
                  >
                    <option value="">Select State / UT</option>
                    {INDIAN_STATES_AND_UTS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">District</label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="e.g. Bengaluru Urban"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">City / Town</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Bengaluru"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Complete Store Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">6-Digit PIN Code</label>
                  <input
                    type="text"
                    value={zipCode}
                    onChange={(e) => setZipCode(e.target.value)}
                    maxLength={6}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    <MapPin className="w-3.5 h-3.5 inline mr-1 text-emerald-600" />
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono"
                    required
                  />
                </div>
              </div>

              {error && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{successMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-2 disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Save Store Location</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

