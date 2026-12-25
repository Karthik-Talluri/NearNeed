'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { CATEGORIES } from '@/lib/mockData';
import { INDIAN_STATES_AND_UTS, isValidIndianPinCode } from '@/lib/locationData';
import { Navigation, ArrowLeft, Loader2 } from 'lucide-react';

export default function StoreRegistrationPage() {
  const router = useRouter();
  const { addStore, currentUser, isAuthenticated, isAuthLoaded } = useNearNeed();

  useEffect(() => {
    if (isAuthLoaded) {
      if (!isAuthenticated) {
        router.push('/portal-login?redirect=/store-owner/register');
      } else if (currentUser.role !== 'STORE_OWNER') {
        router.push(currentUser.role === 'ADMIN' ? '/admin' : '/customer');
      }
    }
  }, [isAuthLoaded, isAuthenticated, currentUser, router]);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0].name);
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [state, setState] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [lat, setLat] = useState('13.0418');
  const [lng, setLng] = useState('80.2341');
  const [detecting, setDetecting] = useState(false);
  const [phone, setPhone] = useState('');
  const [hours, setHours] = useState('Mon-Sat: 10:00 AM - 8:00 PM');
  const [bannerUrl, setBannerUrl] = useState('https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1200');
  const [logoUrl, setLogoUrl] = useState('https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?auto=format&fit=crop&q=80&w=200');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Geolocation is not supported by your browser.');
      return;
    }
    setDetecting(true);
    setErrorMsg('');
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
        setErrorMsg(err.message || 'Unable to detect current location.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidIndianPinCode(zipCode)) {
      setErrorMsg('Please enter a valid 6-digit Indian PIN code.');
      return;
    }
    setIsLoading(true);
    setErrorMsg('');

    try {
      const newStore = await addStore({
        ownerId: currentUser.id,
        name,
        description,
        address,
        city,
        district: district || undefined,
        state: state || undefined,
        zipCode,
        lat: Number(lat) || 13.0418,
        lng: Number(lng) || 80.2341,
        phone,
        category,
        logoUrl,
        bannerUrl,
        hours,
      });

      if (newStore) {
        router.push('/store');
      } else {
        setErrorMsg('Failed to create store. Please check the fields and try again.');
      }
    } catch (err: unknown) {
      console.error(err);
      setErrorMsg(err instanceof Error ? err.message : 'An error occurred while creating your store.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isAuthLoaded || !isAuthenticated || currentUser.role !== 'STORE_OWNER') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin mx-auto" />
          <p className="text-xs text-slate-500 font-medium">
            {!isAuthLoaded ? 'Verifying store owner session...' : 'Redirecting...'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        
        <button
          onClick={() => router.back()}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>

        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
          <div>
            <span className="text-xs font-bold text-teal-700 uppercase tracking-wider">
              Merchant Onboarding
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              Register Your Physical Retail Store
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Connect your local retail inventory with nearby shoppers. Registered under{' '}
              <strong className="text-slate-700">{currentUser.name}</strong> ({currentUser.email}).
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
                {errorMsg}
              </div>
            )}
            
            <div>
              <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Store Business Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Chennai Fashion Hub"
                className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-teal-500 focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Primary Store Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-teal-500 focus:outline-none bg-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Store Counter Phone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Physical Street Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. No. 45, Usman Road, T Nagar"
                className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-teal-500 focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  State / Union Territory
                </label>
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 font-medium bg-white"
                  required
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
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  City / Town
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Bengaluru"
                  className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  6-Digit PIN Code
                </label>
                <input
                  type="text"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                  maxLength={6}
                  placeholder="e.g. 560001"
                  className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Latitude
                </label>
                <input
                  type="number"
                  step="any"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 font-mono"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Longitude
                </label>
                <input
                  type="number"
                  step="any"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 font-mono"
                  required
                />
              </div>
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={detecting}
                className="p-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {detecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Navigation className="w-4 h-4" />}
                <span>Use Current Location</span>
              </button>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Operating Hours
              </label>
              <input
                type="text"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="Mon-Sat: 10:00 AM - 8:00 PM"
                className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-teal-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Store Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your retail boutique, products offered, specialization..."
                rows={3}
                className="w-full p-3 rounded-xl border border-slate-300 font-medium focus:ring-2 focus:ring-teal-500 focus:outline-none"
                required
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 rounded-xl font-extrabold text-white bg-teal-700 hover:bg-teal-800 shadow-md text-sm transition-colors disabled:opacity-50"
              >
                {isLoading ? 'Creating Store...' : 'Complete Store Registration →'}
              </button>
            </div>

          </form>
        </div>

      </div>
    </div>
  );
}
