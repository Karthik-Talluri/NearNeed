'use client';

import React, { useState, useEffect } from 'react';
import {
  INDIAN_STATES_AND_UTS,
  INDIAN_CITIES_DIRECTORY,
  IndianLocationOption,
} from '@/lib/locationData';
import { MapPin, Navigation, Search, X, Loader2, AlertCircle } from 'lucide-react';

export interface SelectedLocationValue {
  address: string;
  area?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  lat: number;
  lng: number;
  isDetected?: boolean;
}

interface LocationSelectorModalProps {
  currentLocation: SelectedLocationValue;
  onSelect: (loc: SelectedLocationValue) => void;
  onClose: () => void;
}

export const LocationSelectorModal: React.FC<LocationSelectorModalProps> = ({
  currentLocation,
  onSelect,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedState, setSelectedState] = useState('');
  const [results, setResults] = useState<IndianLocationOption[]>(
    INDIAN_CITIES_DIRECTORY.slice(0, 8)
  );
  const [searching, setSearching] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        if (selectedState) params.set('state', selectedState);
        const res = await fetch(`/api/location/search?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data.locations || []);
        }
      } catch (err) {
        console.error('Location search failed:', err);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, selectedState]);

  const handleUseCurrentLocation = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser. Please search or select your city manually.');
      return;
    }

    setDetecting(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const res = await fetch(
            `/api/location/reverse?lat=${encodeURIComponent(latitude)}&lng=${encodeURIComponent(longitude)}`
          );
          if (res.ok) {
            const data = await res.json();
            const loc = data.location;
            onSelect({
              address: loc.address || loc.label,
              area: loc.area,
              city: loc.city,
              state: loc.state,
              zipCode: loc.zipCode,
              lat: latitude,
              lng: longitude,
              isDetected: true,
            });
            onClose();
            return;
          }
          onSelect({
            address: `Current Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
            lat: latitude,
            lng: longitude,
            isDetected: true,
          });
          onClose();
        } catch {
          onSelect({
            address: `Current Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
            lat: latitude,
            lng: longitude,
            isDetected: true,
          });
          onClose();
        } finally {
          setDetecting(false);
        }
      },
      (err) => {
        setDetecting(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Location permission denied. Please allow location access or search for your city manually.');
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGeoError('Location information is currently unavailable. Please select your city manually.');
        } else if (err.code === err.TIMEOUT) {
          setGeoError('Location request timed out. Please try again or select your city manually.');
        } else {
          setGeoError('Unable to detect your location. Please select your city manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2 text-slate-900 font-extrabold text-base">
            <MapPin className="w-5 h-5 text-emerald-600" />
            <span>Select Your Location Across India</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="text-xs bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
          <span className="text-slate-500">Current:</span>
          <strong className="text-slate-900 truncate">{currentLocation.address}</strong>
        </div>

        {/* Use My Current Location */}
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={detecting}
          className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-60"
        >
          {detecting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Detecting your location...</span>
            </>
          ) : (
            <>
              <Navigation className="w-4 h-4" />
              <span>Use My Current Location</span>
            </>
          )}
        </button>

        {geoError && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
            <span>{geoError}</span>
          </div>
        )}

        {/* State Filter + Search Input */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
          <div className="sm:col-span-5">
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">All 28 States & 8 UTs</option>
              {INDIAN_STATES_AND_UTS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-7 relative flex items-center bg-slate-50 rounded-xl border border-slate-300 px-3 py-2">
            <Search className="w-4 h-4 text-emerald-600 mr-2 flex-shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search city, town, area, or PIN..."
              className="w-full bg-transparent font-medium focus:outline-none"
            />
            {searching && <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 ml-1" />}
          </div>
        </div>

        {/* Results List */}
        <div className="overflow-y-auto flex-1 space-y-1.5 pr-1 max-h-60">
          {results.length > 0 ? (
            results.map((loc, idx) => (
              <button
                key={`${loc.label}-${loc.lat}-${idx}`}
                type="button"
                onClick={() => {
                  onSelect({
                    address: loc.label,
                    area: loc.area,
                    city: loc.city,
                    state: loc.state,
                    zipCode: loc.zipCode,
                    lat: loc.lat,
                    lng: loc.lng,
                    isDetected: false,
                  });
                  onClose();
                }}
                className="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200/80 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 truncate">{loc.label}</p>
                  {loc.address && loc.address !== loc.label && (
                    <p className="text-[11px] text-slate-500 truncate">{loc.address}</p>
                  )}
                </div>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full flex-shrink-0">
                  Select
                </span>
              </button>
            ))
          ) : (
            <p className="text-center text-xs text-slate-400 py-6">
              No matching Indian locations found. Try a city name or PIN code.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

