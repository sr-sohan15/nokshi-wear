'use client';

import { useCallback, useEffect, useState } from 'react';
import AdminDashboard from '@/components/AdminDashboard';
import AdminLoginGate from '@/components/AdminLoginGate';
import { api } from '@/lib/api';
import { User } from '@/lib/types';

export default function AdminRootPage() {
  const [adminUser, setAdminUser] = useState<User | null | undefined>(undefined);
  const [initialAuthError, setInitialAuthError] = useState('');

  useEffect(() => {
    let active = true;
    api<{ user: User | null }>('/auth/me')
      .then(async (d) => {
        if (!active) return;
        if (d.user?.role === 'admin') {
          setAdminUser(d.user);
        } else {
          if (d.user) {
            await api('/auth/logout', { method: 'POST' }).catch(() => {});
            if (active) {
              setInitialAuthError('অননুমোদিত অ্যাকাউন্ট! শুধুমাত্র অনুমোদিত Admin Gmail দিয়ে প্রবেশ করা যাবে।');
            }
          }
          if (active) setAdminUser(null);
        }
      })
      .catch(() => {
        if (active) setAdminUser(null);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSignOut = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    setAdminUser(null);
  }, []);

  if (adminUser === undefined) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-stone-950 px-4 text-center text-white">
        <span className="animate-pulse bg-amber-500 px-3.5 py-1 text-xs font-black tracking-[0.34em] text-stone-950">
          NOKSHI
        </span>
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-stone-400">
          AUTHENTICATING ATELIER CLEARANCE...
        </p>
      </div>
    );
  }

  if (!adminUser) {
    return (
      <AdminLoginGate
        initialError={initialAuthError}
        onAuthenticated={(user) => setAdminUser(user)}
      />
    );
  }

  return <AdminDashboard adminUser={adminUser} onSignOut={handleSignOut} />;
}