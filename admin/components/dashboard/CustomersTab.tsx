'use client';

import { useMemo, useState } from 'react';
import { money } from '@/lib/types';
import { AdminTab, CustomerProfile, btnOutline, inp } from './types';

interface CustomersTabProps {
  customers: CustomerProfile[];
  onViewCustomerOrders: (searchQuery: string) => void;
  switchTab: (tab: AdminTab) => void;
}

type SegmentFilter = 'all' | 'vip' | 'repeat' | 'new' | 'dhaka' | 'outside';
type SortOption = 'spent_desc' | 'orders_desc' | 'recent_desc' | 'name_asc';

function getCustomerTier(c: CustomerProfile): 'vip' | 'repeat' | 'new' {
  if (c.totalSpent >= 10000 || c.validOrders >= 3) return 'vip';
  if (c.validOrders >= 2) return 'repeat';
  return 'new';
}

function formatWhatsAppUrl(phone: string, name: string): string {
  const digits = phone.replace(/\D/g, '');
  const intl = digits.startsWith('880')
    ? digits
    : digits.startsWith('0')
      ? `88${digits}`
      : `880${digits}`;
  const text = encodeURIComponent(
    `আসসালামু আলাইকুম ${name}, NOKSHI WEAR থেকে বলছি। আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ!`
  );
  return `https://wa.me/${intl}?text=${text}`;
}

export default function CustomersTab({
  customers,
  onViewCustomerOrders,
  switchTab,
}: CustomersTabProps) {
  const [custSearch, setCustSearch] = useState('');
  const [segment, setSegment] = useState<SegmentFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('spent_desc');

  const stats = useMemo(() => {
    let vipCount = 0;
    let repeatCount = 0;
    let totalLtv = 0;
    let totalOrders = 0;

    for (const c of customers) {
      const tier = getCustomerTier(c);
      if (tier === 'vip') vipCount += 1;
      if (tier === 'repeat' || tier === 'vip') repeatCount += 1;
      totalLtv += c.totalSpent || 0;
      totalOrders += c.validOrders || 0;
    }

    const avgOrderValue = totalOrders > 0 ? Math.round(totalLtv / totalOrders) : 0;
    return { vipCount, repeatCount, totalLtv, avgOrderValue };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = custSearch.trim().toLowerCase();

    const list = customers.filter((c) => {
      const tier = getCustomerTier(c);
      const isDhaka = /dhaka|ঢাকা|mirpur|uttara|dhanmondi|gulshan|banani|badda|mohammadpur/i.test(
        c.address || ''
      );

      if (segment === 'vip' && tier !== 'vip') return false;
      if (segment === 'repeat' && tier === 'new') return false;
      if (segment === 'new' && tier !== 'new') return false;
      if (segment === 'dhaka' && !isDhaka) return false;
      if (segment === 'outside' && isDhaka) return false;

      if (!q) return true;
      return `${c.name} ${c.phone} ${c.address}`.toLowerCase().includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'orders_desc') return b.validOrders - a.validOrders;
      if (sortBy === 'name_asc') return (a.name || '').localeCompare(b.name || '');
      if (sortBy === 'recent_desc') {
        const ta = a.lastOrderAt ? new Date(a.lastOrderAt).getTime() : 0;
        const tb = b.lastOrderAt ? new Date(b.lastOrderAt).getTime() : 0;
        return tb - ta;
      }
      return b.totalSpent - a.totalSpent;
    });
  }, [customers, custSearch, segment, sortBy]);

  function exportCustomersCSV() {
    const headers = ['Name', 'Phone', 'Tier', 'Valid Orders', 'Total Spent (BDT)', 'Address'];
    const rows = filteredCustomers.map((c) => [
      `"${(c.name || '').replace(/"/g, '""')}"`,
      `"${c.phone || ''}"`,
      getCustomerTier(c).toUpperCase(),
      c.validOrders,
      c.totalSpent,
      `"${(c.address || '').replace(/"/g, '""')}"`,
    ]);

    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nokshi-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-4 sm:gap-5">
      {/* KPI সামারি কার্ডসমূহ */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
          <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
            Total Buyers
          </p>
          <p className="mt-1 text-xl font-black">{customers.length}</p>
        </div>
        <div className="border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
          <p className="text-[10px] font-bold uppercase tracking-widest text-amber-500">
            ★ VIP & Repeat
          </p>
          <p className="mt-1 text-xl font-black">
            {stats.vipCount}{' '}
            <span className="text-xs font-semibold text-stone-400">
              VIP / {stats.repeatCount} Repeat
            </span>
          </p>
        </div>
        <div className="border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
          <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
            Cumulative LTV
          </p>
          <p className="mt-1 text-xl font-black text-amber-600 dark:text-amber-400">
            {money(stats.totalLtv)}
          </p>
        </div>
        <div className="border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
          <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
            Avg. Order Value
          </p>
          <p className="mt-1 text-xl font-black text-emerald-600 dark:text-emerald-400">
            {money(stats.avgOrderValue)}
          </p>
        </div>
      </div>

      {/* হেডার ও সার্চ-ফিল্টার কন্ট্রোল */}
      <div className="grid gap-3 border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.2em]">
              Customer Directory & LTV ({filteredCustomers.length} / {customers.length})
            </h2>
            <p className="text-[11px] text-stone-400">
              রিপিট বায়ার, VIP সেগমেন্ট, ১-ক্লিক WhatsApp এবং অর্ডার হিস্ট্রি
            </p>
          </div>
          <button type="button" onClick={exportCustomersCSV} className={btnOutline}>
            ↓ Export Buyers CSV
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            value={custSearch}
            onChange={(e) => setCustSearch(e.target.value)}
            placeholder="কাস্টমারের নাম, ফোন বা ঠিকানা..."
            className={inp}
          />
          <select
            value={segment}
            onChange={(e) => setSegment(e.target.value as SegmentFilter)}
            className={inp}
          >
            <option value="all">সব সেগমেন্ট ({customers.length})</option>
            <option value="vip">★ VIP কাস্টমার (৳১০,০০০+ বা ৩+ অর্ডার)</option>
            <option value="repeat">↻ Repeat বায়ার (২+ অর্ডার)</option>
            <option value="new">✦ First-Time বায়ার (১ অর্ডার)</option>
            <option value="dhaka">📍 ঢাকার ভেতরে</option>
            <option value="outside">🚚 ঢাকার বাইরে</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className={inp}
          >
            <option value="spent_desc">সর্বোচ্চ খরচ (Highest LTV)</option>
            <option value="orders_desc">সর্বোচ্চ অর্ডার সংখ্যা</option>
            <option value="recent_desc">সাম্প্রতিক অর্ডার</option>
            <option value="name_asc">নাম (A → Z)</option>
          </select>
        </div>
      </div>

      {/* কাস্টমার টেবিল */}
      <div className="overflow-x-auto border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-stone-200 text-[10px] font-bold uppercase tracking-widest text-stone-400 dark:border-stone-800">
              <th className="p-4">Customer & Tier</th>
              <th className="p-4">Phone & Direct</th>
              <th className="p-4">Address</th>
              <th className="p-4">Orders</th>
              <th className="p-4">Lifetime Spent</th>
              <th className="p-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
            {filteredCustomers.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-stone-400">
                  কোনো কাস্টমার খুঁজে পাওয়া যায়নি
                </td>
              </tr>
            ) : (
              filteredCustomers.map((c) => {
                const tier = getCustomerTier(c);
                const validPhone = /^01[3-9]\d{8}$/.test((c.phone || '').trim());

                return (
                  <tr
                    key={c.phone + c.name}
                    className="hover:bg-stone-50 dark:hover:bg-stone-950/60"
                  >
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{c.name}</span>
                        {tier === 'vip' && (
                          <span className="bg-amber-500 px-1.5 py-0.5 text-[9px] font-black uppercase text-stone-950">
                            ★ VIP
                          </span>
                        )}
                        {tier === 'repeat' && (
                          <span className="bg-emerald-600/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                            REPEAT
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-amber-600 dark:text-amber-400">
                          {c.phone}
                        </span>
                        {validPhone && (
                          <div className="flex gap-1">
                            <a
                              href={`tel:${c.phone}`}
                              title="Direct Call"
                              className="border border-stone-300 px-1.5 py-0.5 text-[9px] font-bold hover:border-amber-500 dark:border-stone-700"
                            >
                              Call
                            </a>
                            <a
                              href={formatWhatsAppUrl(c.phone, c.name)}
                              target="_blank"
                              rel="noreferrer"
                              title="Message on WhatsApp"
                              className="border border-emerald-600/40 px-1.5 py-0.5 text-[9px] font-bold text-emerald-600 hover:bg-emerald-600 hover:text-white dark:text-emerald-400"
                            >
                              WA
                            </a>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="max-w-xs truncate p-4 text-stone-500" title={c.address}>
                      {c.address}
                    </td>
                    <td className="p-4 font-semibold">{c.validOrders} valid</td>
                    <td className="p-4 font-extrabold text-amber-600 dark:text-amber-400">
                      {money(c.totalSpent)}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          onViewCustomerOrders(c.phone !== '—' ? c.phone : c.name);
                          switchTab('orders');
                        }}
                        className="border border-stone-300 px-2.5 py-1 text-[10px] font-bold uppercase hover:border-amber-500 dark:border-stone-700"
                      >
                        View Orders
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}