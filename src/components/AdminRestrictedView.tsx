'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, ArrowLeft, LogIn, UserPlus } from 'lucide-react';

export function AdminRestrictedView() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl p-8 border border-slate-200 max-w-md w-full text-center space-y-4 shadow-sm">
        <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
        <h1 className="text-xl font-extrabold text-slate-900">Admin Access Restricted</h1>
        <p className="text-xs text-slate-500">
          This portal is restricted to authorized platform administrators. Please sign in with an Admin account or register using an authorized invitation code.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In</span>
          </Link>
          <Link
            href="/admin/register"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
          >
            <UserPlus className="w-4 h-4" />
            <span>Register</span>
          </Link>
          <Link
            href="/customer"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

