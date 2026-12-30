'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { MapPin, Mail, Lock, LogIn, Info, Eye, EyeOff } from 'lucide-react';

function PortalLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedRedirect = searchParams.get('redirect');
  const reason = searchParams.get('reason');
  const { loginUser } = useNearNeed();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const isAdminRedirect = Boolean(requestedRedirect?.startsWith('/admin'));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);
    try {
      const user = await loginUser(email.trim().toLowerCase(), password);
      if (user) {
        if (user.role === 'ADMIN') {
          const target =
            requestedRedirect && requestedRedirect.startsWith('/admin')
              ? requestedRedirect
              : '/admin';
          router.push(target);
        } else if (user.role === 'STORE_OWNER') {
          const target =
            requestedRedirect &&
            (requestedRedirect.startsWith('/store') || requestedRedirect.startsWith('/store-owner'))
              ? requestedRedirect
              : '/store';
          router.push(target);
        } else {
          setErrorMsg(
            'This account is registered as a Customer. Please sign in with a Store Owner account to access the Store Owner Dashboard.'
          );
        }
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
          <h2 className="text-xl font-bold text-slate-900">
            {isAdminRedirect ? 'Admin Portal Sign In' : 'Store Owner Portal'}
          </h2>
          <p className="text-xs text-slate-500">
            {isAdminRedirect
              ? 'Sign in with an authorized platform administrator account'
              : 'Sign in to manage your store inventory, products, and reservations'}
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xl space-y-6">
          <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-xs text-teal-900 flex items-start gap-2">
            <Info className="w-4 h-4 text-teal-600 flex-shrink-0 mt-0.5" />
            <span>
              {reason === 'role_required'
                ? 'Store Owner access requires a STORE_OWNER account. Sign in with your Store Owner credentials below.'
                : isAdminRedirect
                  ? 'Please sign in with an authorized Administrator account.'
                  : 'Please sign in with your Store Owner account to open the Store Owner Dashboard.'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                {errorMsg}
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
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Password
                </label>
                <Link
                  href={`/forgot-password?redirect=${encodeURIComponent(requestedRedirect ? `/portal-login?redirect=${requestedRedirect}` : '/portal-login')}`}
                  className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-md transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              <span>{isLoading ? 'Signing In...' : 'Sign In to Store Portal'}</span>
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
            <Link href="/register" className="font-bold text-teal-700 hover:underline">
              Register Store Owner Account
            </Link>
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
          Loading store portal...
        </div>
      }
    >
      <PortalLoginContent />
    </Suspense>
  );
}
