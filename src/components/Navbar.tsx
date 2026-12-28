'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { LocationSelectorModal } from '@/components/LocationSelectorModal';
import { 
  MapPin, 
  Search, 
  ShoppingBag, 
  Store, 
  User as UserIcon, 
  Menu, 
  X, 
  ChevronDown,
  LayoutDashboard,
  Package,
  Boxes,
  Users,
  BarChart3,
  LogOut,
  CalendarCheck
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, isAuthenticated, userLocation, setUserLocation, reservations, logoutUser } = useNearNeed();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [tempLocation, setTempLocation] = useState(userLocation.address);

  const handleLogout = async () => {
    await logoutUser();
    setMobileMenuOpen(false);
    router.push('/customer');
  };

  // Active customer reservations
  const activeReservationsCount = reservations.filter(
    (r) => r.userId === currentUser.id && r.status !== 'CANCELLED' && r.status !== 'COMPLETED'
  ).length;

  const handleLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setUserLocation({
      ...userLocation,
      address: tempLocation,
    });
    setLocationModalOpen(false);
  };

  const isAdmin = pathname.startsWith('/admin');
  const isStoreOwner =
    !isAdmin && (pathname === '/store' || pathname.startsWith('/store-owner'));
  const isCustomer = !isAdmin && !isStoreOwner;

  const showSessionProfile =
    isAuthenticated &&
    currentUser &&
    ((isCustomer && currentUser.role === 'CUSTOMER') ||
      (isStoreOwner && currentUser.role === 'STORE_OWNER') ||
      (isAdmin && currentUser.role === 'ADMIN'));

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            
            {/* Logo */}
            <div className="flex items-center gap-6">
              <Link href="/" className="flex items-center gap-2 group">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-md shadow-emerald-600/20 group-hover:scale-105 transition-transform">
                  <MapPin className="w-5 h-5 fill-white/20 stroke-[2.5]" />
                </div>
                <div className="flex flex-col">
                  <span className="font-extrabold text-xl tracking-tight text-slate-900 leading-tight">
                    Near<span className="text-emerald-600">Need</span>
                  </span>
                  <span className="text-[10px] font-semibold text-emerald-700 tracking-wider uppercase -mt-0.5">
                    Nearby Product Finder
                  </span>
                </div>
              </Link>

              {/* Location Selector Pill */}
              <button
                onClick={() => setLocationModalOpen(true)}
                className="hidden md:flex items-center gap-2 bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 text-xs px-3 py-1.5 rounded-full border border-slate-200 transition-colors"
                title="Change Location"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                <span className="max-w-[160px] truncate font-medium">{userLocation.address}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
            </div>

            {/* Desktop Navigation Links */}
            <nav className="hidden md:flex items-center gap-1 font-medium text-sm">
              {isCustomer && (
                <>
                  <Link
                    href="/customer"
                    className={`px-3 py-2 rounded-lg transition-colors ${
                      pathname === '/' || pathname === '/customer' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    Home
                  </Link>
                  <Link
                    href="/search"
                    className={`px-3 py-2 rounded-lg transition-colors ${
                      pathname === '/search' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    Find Products
                  </Link>
                  <Link
                    href="/stores"
                    className={`px-3 py-2 rounded-lg transition-colors ${
                      pathname === '/stores' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    Nearby Stores
                  </Link>
                  <Link
                    href="/reservations"
                    className={`relative px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 ${
                      pathname === '/reservations' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    <CalendarCheck className="w-4 h-4" />
                    <span>Reservations &amp; Orders</span>
                    {activeReservationsCount > 0 && (
                      <span className="bg-emerald-600 text-white text-[11px] font-bold px-1.5 py-0.2 rounded-full">
                        {activeReservationsCount}
                      </span>
                    )}
                  </Link>
                  <Link
                    href="/profile"
                    className={`px-3 py-2 rounded-lg transition-colors ${
                      pathname === '/profile' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    Profile
                  </Link>
                </>
              )}

              {isStoreOwner && (
                <>
                  <Link
                    href="/store"
                    className={`px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 ${
                      pathname === '/store' || pathname === '/store-owner/dashboard' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Dashboard</span>
                  </Link>
                  <Link
                    href="/store-owner/register"
                    className={`px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 ${
                      pathname === '/store-owner/register' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    <Store className="w-4 h-4" />
                    <span>Register Store</span>
                  </Link>
                  <Link
                    href="/store-owner/products"
                    className={`px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 ${
                      pathname.startsWith('/store-owner/products') ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    <Package className="w-4 h-4" />
                    <span>My Products</span>
                  </Link>
                  <Link
                    href="/store-owner/inventory"
                    className={`px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 ${
                      pathname === '/store-owner/inventory' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    <Boxes className="w-4 h-4" />
                    <span>Inventory</span>
                  </Link>
                  <Link
                    href="/store-owner/reservations"
                    className={`px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 ${
                      pathname === '/store-owner/reservations' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    <CalendarCheck className="w-4 h-4" />
                    <span>Reservations &amp; Orders</span>
                  </Link>
                  <Link
                    href="/store-owner/profile"
                    className={`px-3 py-2 rounded-lg transition-colors ${
                      pathname === '/store-owner/profile' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    Profile
                  </Link>
                </>
              )}

              {isAdmin && (
                <>
                  <Link
                    href="/admin"
                    className={`px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 ${
                      pathname === '/admin' || pathname === '/admin/dashboard' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Admin Hub</span>
                  </Link>
                  <Link
                    href="/admin/users"
                    className={`px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 ${
                      pathname === '/admin/users' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>Users</span>
                  </Link>
                  <Link
                    href="/admin/stores"
                    className={`px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 ${
                      pathname === '/admin/stores' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    <Store className="w-4 h-4" />
                    <span>Stores</span>
                  </Link>
                  <Link
                    href="/admin/reports"
                    className={`px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 ${
                      pathname === '/admin/reports' ? 'text-emerald-700 bg-emerald-50 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    <BarChart3 className="w-4 h-4" />
                    <span>Analytics</span>
                  </Link>
                  <Link
                    href="/customer"
                    className="px-3 py-2 rounded-lg transition-colors text-slate-600 hover:text-slate-900 hover:bg-slate-100/60"
                  >
                    Back to Home
                  </Link>
                </>
              )}
            </nav>

            {/* User Profile & Auth Actions (strictly scoped to the active panel's role) */}
            <div className="hidden md:flex items-center gap-3">
              {showSessionProfile && (
                <div className="flex items-center gap-3">
                  <Link
                    href={isStoreOwner ? '/store-owner/profile' : isCustomer ? '/profile' : '/admin'}
                    className="flex items-center gap-2.5 px-3 py-1.5 rounded-full hover:bg-slate-100 transition-colors border border-slate-200/80"
                  >
                    {currentUser.avatarUrl ? (
                      <img
                        src={currentUser.avatarUrl}
                        alt={currentUser.name}
                        className="w-7 h-7 rounded-full object-cover ring-1 ring-emerald-500"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center">
                        {currentUser.name.charAt(0)}
                      </div>
                    )}
                    <div className="flex flex-col text-left">
                      <span className="text-xs font-semibold text-slate-800 leading-tight">
                        {currentUser.name}
                      </span>
                      <span className="text-[10px] text-slate-500 font-medium">
                        {currentUser.role.replace('_', ' ')}
                      </span>
                    </div>
                  </Link>

                  <button
                    onClick={handleLogout}
                    className="text-slate-400 hover:text-slate-600 p-2 rounded-lg hover:bg-slate-100 transition-colors"
                    title="Logout"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Mobile menu button */}
            <div className="md:hidden flex items-center gap-2">
              <button
                onClick={() => setLocationModalOpen(true)}
                className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                title="Location"
              >
                <MapPin className="w-5 h-5 text-emerald-600" />
              </button>

              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg text-slate-700 hover:bg-slate-100"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile menu drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-2">
              Navigation ({currentUser.role.replace('_', ' ')})
            </div>

            {isCustomer && (
              <>
                <Link
                  href={isAuthenticated ? '/customer' : '/'}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                >
                  Home
                </Link>
                <Link
                  href="/search"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                >
                  Search Products
                </Link>
                <Link
                  href="/stores"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                >
                  Nearby Stores
                </Link>
                {isAuthenticated && (
                  <>
                    <Link
                      href="/reservations"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                    >
                      My Reservations ({activeReservationsCount})
                    </Link>
                    <Link
                      href="/profile"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                    >
                      Profile & Settings
                    </Link>
                  </>
                )}
              </>
            )}

            {isStoreOwner && (
              <>
                <Link
                  href="/store"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                >
                  Store Dashboard
                </Link>
                <Link
                  href="/store-owner/products"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                >
                  Manage Products
                </Link>
                <Link
                  href="/store-owner/inventory"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                >
                  Stock Inventory
                </Link>
                <Link
                  href="/store-owner/reservations"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                >
                  Store Reservations
                </Link>
                <Link
                  href="/store-owner/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                >
                  Store Settings
                </Link>
              </>
            )}

            {isAdmin && (
              <>
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                >
                  Admin Dashboard
                </Link>
                <Link
                  href="/admin/users"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                >
                  Manage Users
                </Link>
                <Link
                  href="/admin/stores"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                >
                  Manage Stores
                </Link>
                <Link
                  href="/admin/reports"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-slate-700 font-medium hover:bg-slate-100"
                >
                  Analytics & Reports
                </Link>
              </>
            )}

            {showSessionProfile && (
              <div className="pt-2 border-t border-slate-200">
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 text-rose-600 font-medium rounded-lg hover:bg-rose-50 flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log Out ({currentUser.name})</span>
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* India-Wide Location Selector Modal */}
      {locationModalOpen && (
        <LocationSelectorModal
          currentLocation={userLocation}
          onSelect={(loc) => {
            setUserLocation(loc);
            setTempLocation(loc.address);
          }}
          onClose={() => setLocationModalOpen(false)}
        />
      )}
    </>
  );
};
