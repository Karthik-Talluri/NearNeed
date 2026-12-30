'use client';

import React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { UserRole } from '@/types';
import { UserCheck, Store, ShieldAlert, Sparkles } from 'lucide-react';

const ROLE_PANEL_PATH: Record<UserRole, string> = {
  CUSTOMER: '/customer',
  STORE_OWNER: '/store',
  ADMIN: '/admin',
};

export const RoleSwitcher: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const { currentUser, isAuthenticated, demoModeEnabled } = useNearNeed();

  const roles: { role: UserRole; label: string; icon: React.ReactNode; color: string }[] = [
    {
      role: 'CUSTOMER',
      label: 'Customer View',
      icon: <UserCheck className="w-4 h-4" />,
      color: 'bg-emerald-600 text-white shadow-sm',
    },
    {
      role: 'STORE_OWNER',
      label: 'Store Owner View',
      icon: <Store className="w-4 h-4" />,
      color: 'bg-teal-700 text-white shadow-sm',
    },
    {
      role: 'ADMIN',
      label: 'Admin Portal',
      icon: <ShieldAlert className="w-4 h-4" />,
      color: 'bg-slate-900 text-white shadow-sm',
    },
  ];

  const handlePanelSwitch = (targetRole: UserRole) => {
    const targetPath = ROLE_PANEL_PATH[targetRole];

    if (targetRole === 'CUSTOMER' || targetRole === 'ADMIN') {
      router.push(targetPath);
      return;
    }

    if (isAuthenticated && currentUser.role === 'STORE_OWNER') {
      router.push('/store');
      return;
    }

    router.push(`/portal-login?redirect=${encodeURIComponent('/store')}`);
  };

  const activePanelByPath: UserRole = pathname.startsWith('/admin')
    ? 'ADMIN'
    : pathname === '/store' || pathname.startsWith('/store-owner')
      ? 'STORE_OWNER'
      : 'CUSTOMER';

  return (
    <div className="bg-emerald-950 text-emerald-100 text-xs py-2 px-4 border-b border-emerald-900">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-medium">
          <span className="flex items-center gap-1.5 bg-emerald-800/60 text-emerald-200 px-2 py-0.5 rounded-full text-[11px]">
            <Sparkles className="w-3 h-3 text-emerald-400" />
            {demoModeEnabled ? 'Demo Mode' : 'NearNeed'}
          </span>
          <span className="hidden md:inline text-emerald-300/80">
            {activePanelByPath === 'STORE_OWNER' && isAuthenticated && currentUser.role === 'STORE_OWNER' ? (
              <>
                Signed in as: <strong className="text-white">{currentUser.name}</strong> (STORE OWNER)
              </>
            ) : activePanelByPath === 'ADMIN' ? (
              'Admin Portal'
            ) : (
              'Browsing Local Stores & Products'
            )}
          </span>
        </div>

        <div className="flex items-center gap-1.5 bg-emerald-900/60 p-1 rounded-lg border border-emerald-800">
          {roles.map((r) => {
            const isActive = activePanelByPath === r.role;
            return (
              <button
                key={r.role}
                type="button"
                onClick={() => handlePanelSwitch(r.role)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-all font-medium ${isActive
                    ? r.color
                    : 'text-emerald-300 hover:text-white hover:bg-emerald-800/50'
                  }`}
              >
                {r.icon}
                <span>{r.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
