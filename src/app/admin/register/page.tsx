'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import {
  ShieldCheck,
  User as UserIcon,
  Mail,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
  LogIn,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export default function AdminRegisterPage() {
  const router = useRouter();
  const { currentUser, isAuthenticated, isAuthLoaded, refreshSession } = useNearNeed();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [bootstrapSecret, setBootstrapSecret] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [allowlistStatus, setAllowlistStatus] = useState<{
    validEmail: boolean;
    configured: boolean;
    allowlisted: boolean;
    hasActiveAdminSession: boolean;
    adminExists: boolean;
    bootstrapConfigured: boolean;
    existingAccount?: boolean;
    alreadyAdmin?: boolean;
  } | null>(null);

  useEffect(() => {
    if (isAuthLoaded && isAuthenticated && currentUser.role === 'ADMIN') {
      router.replace('/admin');
    }
  }, [isAuthLoaded, isAuthenticated, currentUser.role, router]);

  useEffect(() => {
    const trimmed = email.trim().toLowerCase();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/admin/auth/check-email?email=${encodeURIComponent(trimmed)}`
        );
        if (res.ok) {
          const data = await res.json();
          setAllowlistStatus(data);
        }
      } catch {
        // Ignore transient check errors; server enforces on submit
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName || !trimmedEmail || !password || !confirmPassword) {
      setErrorMsg('Please fill in all required fields.');
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Password and Confirm Password do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          password,
          confirmPassword,
          ...(bootstrapSecret.trim() ? { bootstrapSecret: bootstrapSecret.trim() } : {}),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorMsg(data.error || 'Administrator registration failed.');
        return;
      }

      await refreshSession();
      router.push('/admin');
    } catch {
      setErrorMsg('Unable to connect to the authentication server. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-emerald-400 flex items-center justify-center shadow-lg mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Register Admin Account
          </h1>
          <p className="text-xs text-slate-500">
            Restricted to authorized administrators (allowlisted in <code>ADMIN_EMAILS</code> or created by an active Admin session).
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xl space-y-5">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Full Name
              </label>
              <div className="relative flex items-center">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Platform Administrator"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>
              {allowlistStatus && !allowlistStatus.hasActiveAdminSession && !allowlistStatus.adminExists && allowlistStatus.bootstrapConfigured && (
                <div className="mt-3">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    First-Admin Bootstrap Secret
                  </label>
                  <input
                    type="password"
                    value={bootstrapSecret}
                    onChange={(e) => setBootstrapSecret(e.target.value)}
                    placeholder="Enter server ADMIN_BOOTSTRAP_SECRET"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    One-time setup secret. Automatically disabled after the first administrator is created.
                  </p>
                </div>
              )}
              {allowlistStatus && !allowlistStatus.hasActiveAdminSession && !( !allowlistStatus.adminExists && allowlistStatus.bootstrapConfigured ) && (
                <div className="mt-2">
                  {!allowlistStatus.configured ? (
                    <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>
                        <code>ADMIN_EMAILS</code> is not configured on this server yet. Add your email to <code>ADMIN_EMAILS</code> in <code>.env</code> or Vercel Environment Variables.
                      </span>
                    </p>
                  ) : allowlistStatus.validEmail && allowlistStatus.allowlisted && allowlistStatus.existingAccount && !allowlistStatus.alreadyAdmin ? (
                    <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-2 space-y-1">
                      <p className="flex items-start gap-1.5 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 mt-0.5 text-emerald-600" />
                        <span>
                          This allowlisted email already has a NearNeed account. Enter your existing account password below to verify ownership and upgrade it to Admin (preserving your store and data).
                        </span>
                      </p>
                      <Link
                        href="/forgot-password?redirect=/admin/register"
                        className="inline-block font-bold text-emerald-700 underline ml-5"
                      >
                        Forgot your existing password? Reset it here →
                      </Link>
                    </div>
                  ) : allowlistStatus.validEmail && allowlistStatus.allowlisted ? (
                    <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>This email is allowlisted in ADMIN_EMAILS for Administrator registration.</span>
                    </p>
                  ) : allowlistStatus.validEmail ? (
                    <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>This email is not in ADMIN_EMAILS. Only allowlisted emails can register as Admin.</span>
                    </p>
                  ) : null}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Email Address
              </label>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@nearneed.com"
                  autoComplete="email"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>
              {allowlistStatus && !allowlistStatus.hasActiveAdminSession && !allowlistStatus.adminExists && allowlistStatus.bootstrapConfigured && (
                <div className="mt-3">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    First-Admin Bootstrap Secret
                  </label>
                  <input
                    type="password"
                    value={bootstrapSecret}
                    onChange={(e) => setBootstrapSecret(e.target.value)}
                    placeholder="Enter server ADMIN_BOOTSTRAP_SECRET"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    One-time setup secret. Automatically disabled after the first administrator is created.
                  </p>
                </div>
              )}
              {allowlistStatus && !allowlistStatus.hasActiveAdminSession && !( !allowlistStatus.adminExists && allowlistStatus.bootstrapConfigured ) && (
                <div className="mt-2">
                  {!allowlistStatus.configured ? (
                    <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>
                        <code>ADMIN_EMAILS</code> is not configured on this server yet. Add your email to <code>ADMIN_EMAILS</code> in <code>.env</code> or Vercel Environment Variables.
                      </span>
                    </p>
                  ) : allowlistStatus.validEmail && allowlistStatus.allowlisted && allowlistStatus.existingAccount && !allowlistStatus.alreadyAdmin ? (
                    <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-2 space-y-1">
                      <p className="flex items-start gap-1.5 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 mt-0.5 text-emerald-600" />
                        <span>
                          This allowlisted email already has a NearNeed account. Enter your existing account password below to verify ownership and upgrade it to Admin (preserving your store and data).
                        </span>
                      </p>
                      <Link
                        href="/forgot-password?redirect=/admin/register"
                        className="inline-block font-bold text-emerald-700 underline ml-5"
                      >
                        Forgot your existing password? Reset it here →
                      </Link>
                    </div>
                  ) : allowlistStatus.validEmail && allowlistStatus.allowlisted ? (
                    <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>This email is allowlisted in ADMIN_EMAILS for Administrator registration.</span>
                    </p>
                  ) : allowlistStatus.validEmail ? (
                    <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>This email is not in ADMIN_EMAILS. Only allowlisted emails can register as Admin.</span>
                    </p>
                  ) : null}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Password
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  autoComplete="new-password"
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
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

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Confirm Password
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 text-slate-400 hover:text-slate-700"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-md cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>
                {isLoading
                  ? 'Processing...'
                  : allowlistStatus?.existingAccount && allowlistStatus?.allowlisted && !allowlistStatus?.alreadyAdmin
                    ? 'Verify & Upgrade Existing Account to Admin'
                    : 'Register Admin Account'}
              </span>
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <Link
              href="/admin/login"
              className="inline-flex items-center gap-1.5 font-bold text-slate-800 hover:text-emerald-700"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Already have an account? Sign In</span>
            </Link>
            <Link
              href="/customer"
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 font-medium"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to NearNeed</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

