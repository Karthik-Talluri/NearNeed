'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { UserRole } from '@/types';
import { MapPin, Mail, Lock, LogIn, Sparkles, Info, Store, ShieldAlert } from 'lucide-react';

function getDestinationForRole(role: string, requestedRedirect: string | null): string {
  if (requestedRedirect) {
    if (role === 'STORE_OWNER' && (requestedRedirect.startsWith('/store') || requestedRedirect.startsWith('/store-owner'))) {
      return requestedRedirect;
    }
    if (role === 'ADMIN' && requestedRedirect.startsWith('/admin')) {
      return requestedRedirect;
    }
  }
  if (role === 'STORE_OWNER') return '/store';
  if (role === 'ADMIN') return '/admin';
  return '/customer';
}

function PortalLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedRedirect = searchParams.get('redirect');
  const { loginUser, demoModeEnabled } = useNearNeed();

  const initialDemoRole: UserRole = requestedRedirect?.startsWith('/admin') ? 'ADMIN' : 'STORE_OWNER';
  const [demoRole, setDemoRole] = useState<UserRole>(initialDemoRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);
    try {
      const user = await loginUser(
        email,
        password,
        demoModeEnabled ? { demoMode: true, demoRole } : undefined
      );
      if (user) {
        router.push(getDestinationForRole(user.role, requestedRedirect));
      } else {
        setErrorMsg('Invalid email address or password. Please try again.');
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <Link href="/customer" className="inline-flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-md">
              <MapPin className="w-5 h-5 fill-white/20 stroke-[2.5]" />
            </div>
            <span className="font-extrabold text-2xl tracking-tight text-slate-900">
              Near<span className="text-emerald-600">Need</span>
            </span>
          </Link>
          <h2 className="text-xl font-bold text-slate-900">Store Owner &amp; Admin Portal</h2>
          <p className="text-xs text-slate-500">Sign in to manage your store inventory, orders, or platform settings</p>
        </div>

        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xl space-y-6">
          {demoModeEnabled ? (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="block">Development Demo Mode Enabled</strong>
                <span className="text-emerald-800">
                  Select Store Owner or Admin and sign in with any valid email and password.
                </span>
              </div>
            </div>
          ) : requestedRedirect ? (
            <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-xs text-teal-900 flex items-start gap-2">
              <Info className="w-4 h-4 text-teal-600 flex-shrink-0 mt-0.5" />
              <span>
                {requestedRedirect.startsWith('/admin')
                  ? 'Please sign in with an Admin account to open the Admin Portal.'
                  : 'Please sign in with a Store Owner account to open the Store Owner View.'}
              </span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                {errorMsg}
              </div>
            )}

            {demoModeEnabled && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Management Role
                </label>
                <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
                  {[
                    { role: 'STORE_OWNER' as UserRole, label: 'Store Owner', icon: <Store className="w-3.5 h-3.5" /> },
                    { role: 'ADMIN' as UserRole, label: 'Admin', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
                  ].map((item) => (
                    <button
                      key={item.role}
                      type="button"
                      onClick={() => setDemoRole(item.role)}
                      className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                        demoRole === item.role
                          ? 'bg-white text-teal-800 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Email Address
              </label>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Password
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-md transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              <span>{isLoading ? 'Signing In...' : 'Sign In to Portal'}</span>
            </button>
          </form>

          <div className="text-center text-xs text-slate-500 pt-2">
            <Link href="/customer" className="font-bold text-emerald-700 hover:underline">
              &larr; Back to Customer View
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PortalLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50/50 flex items-center justify-center p-4 text-xs text-slate-500">
          Loading portal sign-in...
        </div>
      }
    >
      <PortalLoginContent />
    </Suspense>
  );
}

