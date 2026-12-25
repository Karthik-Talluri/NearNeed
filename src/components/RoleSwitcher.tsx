'use client';

import React, { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useNearNeed } from '@/context/NearNeedContext';
import { UserRole } from '@/types';
import { UserCheck, Store, ShieldAlert, Sparkles, Loader2 } from 'lucide-react';

const ROLE_PANEL_PATH: Record<UserRole, string> = {
  CUSTOMER: '/customer',
  STORE_OWNER: '/store',
  ADMIN: '/admin',
};

const DEMO_ROLE_EMAILS: Record<UserRole, string> = {
  CUSTOMER: 'alex.customer@nearneed.com',
  STORE_OWNER: 'marcus.owner@nearneed.com',
  ADMIN: 'admin@nearneed.com',
};

export const RoleSwitcher: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const { currentUser, isAuthenticated, demoModeEnabled, loginUser } = useNearNeed();
  const [switchingRole, setSwitchingRole] = useState<UserRole | null>(null);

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

  const handlePanelSwitch = async (targetRole: UserRole) => {
    const targetPath = ROLE_PANEL_PATH[targetRole];
    if (isAuthenticated && currentUser.role === targetRole) {
      router.push(targetPath);
      return;
    }

    if (demoModeEnabled) {
      setSwitchingRole(targetRole);
      try {
        const user = await loginUser(DEMO_ROLE_EMAILS[targetRole], 'demo-password', {
          demoMode: true,
          demoRole: targetRole,
        });
        if (user) {
          router.push(targetPath);
          return;
        }
      } catch (err) {
        console.error('Demo panel switch failed:', err);
      } finally {
        setSwitchingRole(null);
      }
    }

    router.push(`/login?redirect=${encodeURIComponent(targetPath)}`);
  };

  const activePanelByPath: UserRole | null = pathname.startsWith('/admin')
    ? 'ADMIN'
    : pathname === '/store' || pathname.startsWith('/store-owner')
    ? 'STORE_OWNER'
    : pathname === '/customer' || pathname === '/search' || pathname === '/stores'
    ? 'CUSTOMER'
    : null;

  return (
    <div className="bg-emerald-950 text-emerald-100 text-xs py-2 px-4 border-b border-emerald-900">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-medium">
          <span className="flex items-center gap-1.5 bg-emerald-800/60 text-emerald-200 px-2 py-0.5 rounded-full text-[11px]">
            <Sparkles className="w-3 h-3 text-emerald-400" />
            {demoModeEnabled ? 'Demo Mode' : 'Panel Switcher'}
          </span>
          <span className="hidden md:inline text-emerald-300/80">
            {isAuthenticated ? (
              <>
                Signed in as: <strong className="text-white">{currentUser.name}</strong> ({currentUser.role})
              </>
            ) : (
              'Select a panel to view'
            )}
          </span>
        </div>

        <div className="flex items-center gap-1.5 bg-emerald-900/60 p-1 rounded-lg border border-emerald-800">
          {roles.map((r) => {
            const isActive =
              (isAuthenticated && currentUser.role === r.role) || activePanelByPath === r.role;
            const isBusy = switchingRole === r.role;
            return (
              <button
                key={r.role}
                type="button"
                disabled={switchingRole !== null}
                onClick={() => handlePanelSwitch(r.role)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-all font-medium disabled:opacity-60 ${
                  isActive
                    ? r.color
                    : 'text-emerald-300 hover:text-white hover:bg-emerald-800/50'
                }`}
              >
                {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : r.icon}
                <span>{r.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
