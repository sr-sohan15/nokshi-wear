'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/lib/toast';
import { Order, money } from '@/lib/types';

type OrderSettings = {
  brandName?: string;
  whatsappNumber?: string;
  supportPhone?: string;
  supportEmail?: string;
};

type ExtendedOrder = Order & {
  phone?: string;
  address?: string;
  paymentMethod?: string;
  items?: Array<{
    productId?: string;
    _id?: string;
    name: string;
    nameBn?: string;
    size?: string;
    qty: number;
    price?: number;
  }>;
};

const DEFAULTS = {
  brand: 'NOKSHI WEAR',
  phone: '01724247815',
  email: 'sr.sohan7815@gmail.com',
};

const PROGRESS_STEPS = ['pending', 'confirmed', 'shipped', 'delivered'] as const;

const STATUS_MAP: Record<string, { bn: string; en: string; badgeClass: string }> = {
  pending: {
    bn: 'অপেক্ষমাণ',
    en: 'PENDING',
    badgeClass:
      'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300',
  },
  confirmed: {
    bn: 'কনফার্মড',
    en: 'CONFIRMED',
    badgeClass:
      'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800/70 dark:bg-sky-950/40 dark:text-sky-300',
  },
  shipped: {
    bn: 'পাঠানো হয়েছে',
    en: 'SHIPPED',
    badgeClass:
      'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-800/70 dark:bg-indigo-950/40 dark:text-indigo-300',
  },
  delivered: {
    bn: 'পৌঁছে গেছে',
    en: 'DELIVERED',
    badgeClass:
      'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  cancelled: {
    bn: 'বাতিল',
    en: 'CANCELLED',
    badgeClass:
      'border-red-300 bg-red-50 text-red-800 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300',
  },
};

function toIntlDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('0')) return `880${digits.slice(1)}`;
  return digits;
}

export default function Orders() {
  const { lang } = useI18n();
  const { add } = useCart();
  const bn = lang === 'bn';

  const [orders, setOrders] = useState<ExtendedOrder[] | null>(null);
  const [info, setInfo] = useState<OrderSettings>({});
  const [filter, setFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadOrders = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const [ordersRes, settingsRes] = await Promise.all([
        api<ExtendedOrder[] | { orders?: ExtendedOrder[] }>('/orders/mine'),
        api<OrderSettings>('/settings').catch(() => ({})),
      ]);
      const list = Array.isArray(ordersRes)
        ? ordersRes
        : Array.isArray(ordersRes?.orders)
          ? ordersRes.orders
          : [];
      setOrders(list);
      setInfo(settingsRes || {});
      setErr('');
      if (isManual) {
        toast(bn ? 'অর্ডার তালিকা আপডেট হয়েছে ✓' : 'Orders refreshed ✓');
      }
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      if (isManual) setRefreshing(false);
    }
  }, [bn]);

  useEffect(() => {
    loadOrders(false);
  }, [loadOrders]);

  const brandName = (info.brandName || DEFAULTS.brand).trim().toUpperCase();
  const rawPhone = (info.whatsappNumber || info.supportPhone || DEFAULTS.phone).trim();
  const intlPhone = toIntlDigits(rawPhone);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: orders?.length ?? 0,
      pending: 0,
      confirmed: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    if (!orders) return counts;
    for (const o of orders) {
      const st = (o.status || 'pending').toLowerCase();
      counts[st] = (counts[st] ?? 0) + 1;
    }
    return counts;
  }, [orders]);

  const visibleOrders = useMemo(() => {
    if (!orders) return [];
    const q = searchQuery.trim().toLowerCase();

    return orders.filter((o) => {
      const st = (o.status || 'pending').toLowerCase();
      if (filter !== 'all' && st !== filter) return false;
      if (!q) return true;

      const shortId = o._id.slice(-6).toLowerCase();
      const fullId = o._id.toLowerCase();
      const itemNames = (o.items ?? [])
        .map((i) => `${i.name} ${i.nameBn ?? ''}`.toLowerCase())
        .join(' ');
      return shortId.includes(q) || fullId.includes(q) || itemNames.includes(q);
    });
  }, [orders, filter, searchQuery]);

  const totalSpent = useMemo(() => {
    if (!orders) return 0;
    return orders
      .filter((o) => (o.status || '').toLowerCase() !== 'cancelled')
      .reduce((sum, o) => sum + (o.total || 0), 0);
  }, [orders]);

  async function handleCopyOrderId(shortCode: string) {
    try {
      await navigator.clipboard.writeText(shortCode);
      toast(bn ? `অর্ডার আইডি #${shortCode} কপি হয়েছে ✓` : `Order #${shortCode} copied ✓`);
    } catch {
      toast(`#${shortCode}`);
    }
  }

  function handleReorder(order: ExtendedOrder) {
    if (!order.items || order.items.length === 0) return;
    let added = 0;
    for (const item of order.items) {
      const pid = item.productId || item._id;
      if (!pid) continue;
      for (let c = 0; c < Math.max(1, item.qty || 1); c += 1) {
        add(pid, item.size);
      }
      added += item.qty || 1;
    }
    if (added > 0) {
      toast(
        bn
          ? `${added.toLocaleString('bn-BD')}টি পণ্য আবার ব্যাগে যোগ হয়েছে ✓`
          : `${added} item(s) added back to bag ✓`
      );
    } else {
      toast(bn ? 'পুনরায় যোগ করার জন্য পণ্য পাওয়া যায়নি' : 'Unable to re-add items');
    }
  }

  if (err) {
    return (
      <section className="mx-auto my-8 w-full max-w-[720px] px-3.5 sm:my-16 sm:px-4">
        <div className="rounded-none border border-amber-500/25 bg-white p-6 text-center shadow-sm dark:border-amber-500/20 dark:bg-stone-950 sm:p-10">
          <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-amber-600 dark:text-amber-400">
            {brandName} · {bn ? 'অর্ডার হিস্ট্রি' : 'ORDER ACCESS'}
          </span>
          <h1 className="mt-1.5 text-xl font-extrabold text-stone-950 dark:text-stone-50">
            {bn ? 'অর্ডার দেখতে লগইন প্রয়োজন' : 'SIGN IN TO VIEW ORDERS'}
          </h1>
          <p className="mt-2 text-xs text-red-500 sm:text-sm">{err}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-none bg-stone-950 px-6 py-2.5 text-xs font-bold uppercase tracking-[0.2em] text-amber-300 transition hover:brightness-125 dark:bg-amber-400 dark:text-stone-950"
            >
              {bn ? 'লগইন করুন' : 'SIGN IN'}
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center justify-center rounded-none border border-stone-300 px-6 py-2.5 text-xs font-bold uppercase tracking-[0.18em] transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-700"
            >
              {bn ? 'হোমে ফিরুন' : 'BACK TO SHOP'}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (!orders) {
    return (
      <section className="mx-auto my-8 w-full max-w-[820px] px-3.5 sm:my-14 sm:px-[5%]">
        <div className="mb-5 space-y-2">
          <div className="h-3 w-28 animate-pulse bg-amber-500/30" />
          <div className="h-7 w-48 animate-pulse bg-stone-200 dark:bg-stone-800" />
        </div>
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-none border border-stone-200 bg-stone-100 dark:border-stone-800 dark:bg-stone-900"
            />
          ))}
        </div>
      </section>
    );
  }

  const filterTabs = [
    { key: 'all', label: bn ? 'সব' : 'ALL' },
    { key: 'pending', label: STATUS_MAP.pending[bn ? 'bn' : 'en'] },
    { key: 'confirmed', label: STATUS_MAP.confirmed[bn ? 'bn' : 'en'] },
    { key: 'shipped', label: STATUS_MAP.shipped[bn ? 'bn' : 'en'] },
    { key: 'delivered', label: STATUS_MAP.delivered[bn ? 'bn' : 'en'] },
    ...(statusCounts.cancelled > 0
      ? [{ key: 'cancelled', label: STATUS_MAP.cancelled[bn ? 'bn' : 'en'] }]
      : []),
  ];

  return (
    <section className="mx-auto my-6 w-full max-w-[860px] px-3.5 sm:my-12 sm:px-[5%]">
      {/* পেজ হেডার */}
      <div className="mb-6 flex flex-col justify-between gap-3 border-b border-stone-200/80 pb-4 dark:border-stone-800/80 sm:flex-row sm:items-end sm:pb-5">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-600 dark:text-amber-400 sm:text-[11px]">
            {brandName} · {bn ? 'অর্ডার ট্র্যাকিং' : 'CLIENT ORDERS'}
          </span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-wide text-stone-950 dark:text-white sm:text-3xl">
            {bn ? 'আমার অর্ডার' : 'MY ORDERS'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-stone-600 dark:text-stone-400">
          <span>
            {bn
              ? `মোট ${orders.length.toLocaleString('bn-BD')}টি অর্ডার`
              : `${orders.length} total order(s)`}
          </span>
          {totalSpent > 0 && (
            <>
              <span className="text-stone-300 dark:text-stone-700">·</span>
              <span className="font-bold text-stone-900 dark:text-amber-300">
                {bn ? 'মোট কেনাকাটা:' : 'Total Spent:'} {money(totalSpent)}
              </span>
            </>
          )}
          <button
            type="button"
            data-compact="true"
            disabled={refreshing}
            onClick={() => loadOrders(true)}
            className="rounded-xs border border-stone-200 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-700 transition hover:border-amber-500 hover:text-amber-600 disabled:opacity-50 dark:border-stone-800 dark:text-stone-300"
          >
            {refreshing ? '...' : bn ? 'রিফ্রেশ ↻' : 'REFRESH ↻'}
          </button>
        </div>
      </div>

      {/* স্ট্যাটাস ফিল্টার ট্যাব ও সার্চ বার */}
      {orders.length > 0 && (
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {filterTabs.map((tab) => {
              const active = filter === tab.key;
              const count = statusCounts[tab.key] ?? 0;
              return (
                <button
                  key={tab.key}
                  type="button"
                  data-compact="true"
                  onClick={() => setFilter(tab.key)}
                  className={`shrink-0 rounded-none border px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] transition ${
                    active
                      ? 'border-stone-950 bg-stone-950 text-amber-300 dark:border-amber-400 dark:bg-amber-400 dark:text-stone-950'
                      : 'border-stone-300 text-stone-600 hover:border-amber-500 hover:text-amber-600 dark:border-stone-700 dark:text-stone-400'
                  }`}
                >
                  {tab.label} ({bn ? count.toLocaleString('bn-BD') : count})
                </button>
              );
            })}
          </div>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={bn ? 'অর্ডার ID বা পোশাক খুঁজুন...' : 'Search order ID or item...'}
            className="min-h-9 w-full rounded-none border border-stone-300 bg-white px-3 py-1.5 text-xs outline-none transition focus:border-amber-500 dark:border-stone-700 dark:bg-stone-900 sm:w-56"
          />
        </div>
      )}

      {/* এম্পটি স্টেট */}
      {!visibleOrders.length && (
        <div className="rounded-none border border-stone-200 bg-white px-4 py-14 text-center dark:border-stone-800 dark:bg-stone-950">
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {filter === 'all' && !searchQuery.trim()
              ? bn
                ? 'এখনো কোনো অর্ডার নেই।'
                : 'You have not placed any orders yet.'
              : bn
                ? 'এই ফিল্টার বা সার্চে কোনো অর্ডার পাওয়া যায়নি।'
                : 'No orders match your current filter or search.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {(filter !== 'all' || searchQuery.trim()) && (
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSearchQuery('');
                }}
                className="inline-flex min-h-11 items-center justify-center rounded-none border border-stone-300 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.18em] text-stone-800 transition hover:border-amber-500 dark:border-stone-700 dark:text-stone-200"
              >
                {bn ? 'সব অর্ডার দেখুন' : 'RESET FILTERS'}
              </button>
            )}
            <Link
              href="/#collection"
              className="inline-flex min-h-11 items-center justify-center rounded-none bg-stone-950 px-6 py-2.5 text-xs font-bold uppercase tracking-[0.2em] text-amber-300 transition hover:brightness-125 dark:bg-amber-400 dark:text-stone-950"
            >
              {bn ? 'কালেকশন দেখুন' : 'EXPLORE COLLECTION'}
            </Link>
          </div>
        </div>
      )}

      {/* অর্ডার কার্ড লিস্ট */}
      <div className="grid gap-4">
        {visibleOrders.map((o) => {
          const stKey = (o.status || 'pending').toLowerCase();
          const stInfo = STATUS_MAP[stKey];
          const statusText = stInfo ? (bn ? stInfo.bn : stInfo.en) : stKey.toUpperCase();
          const badgeCls =
            stInfo?.badgeClass || 'border-amber-500/50 bg-amber-500/10 text-amber-600';
          const shortId = o._id.slice(-6).toUpperCase();
          const activeStepIdx = PROGRESS_STEPS.indexOf(
            stKey as (typeof PROGRESS_STEPS)[number]
          );

          const waTrackUrl = `https://wa.me/${intlPhone}?text=${encodeURIComponent(
            bn
              ? `আসসালামু আলাইকুম ${brandName}, আমার অর্ডার #${shortId} এর আপডেট জানতে চাচ্ছি।`
              : `Hello ${brandName}, I'd like an update on my order #${shortId}.`
          )}`;

          return (
            <article
              key={o._id}
              className="grid gap-3 rounded-none border border-stone-200/90 bg-white p-4 shadow-2xs transition hover:border-amber-500/40 dark:border-stone-800 dark:bg-stone-950 sm:p-5"
            >
              {/* কার্ড টপ রো */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5 dark:border-stone-900">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-compact="true"
                    onClick={() => handleCopyOrderId(shortId)}
                    title={bn ? 'অর্ডার আইডি কপি করুন' : 'Copy order ID'}
                    className="font-mono text-sm font-extrabold text-stone-950 transition hover:text-amber-600 dark:text-white dark:hover:text-amber-300"
                  >
                    #{shortId}
                  </button>
                  {o.createdAt && (
                    <span className="text-xs text-stone-500 dark:text-stone-400">
                      ·{' '}
                      {new Date(o.createdAt).toLocaleDateString(bn ? 'bn-BD' : 'en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  )}
                </div>

                <span
                  className={`rounded-none border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] ${badgeCls}`}
                >
                  {statusText}
                </span>
              </div>

              {/* লাইভ ডেলিভারি প্রগ্রেস বার (বাতিল না হলে) */}
              {stKey !== 'cancelled' && activeStepIdx >= 0 && (
                <div className="grid grid-cols-4 gap-1.5 py-0.5">
                  {PROGRESS_STEPS.map((step, idx) => {
                    const done = idx <= activeStepIdx;
                    const label = STATUS_MAP[step][bn ? 'bn' : 'en'];
                    return (
                      <div key={step} className="space-y-1">
                        <div
                          className={`h-1.5 w-full transition-colors ${
                            done
                              ? 'bg-emerald-500 dark:bg-emerald-400'
                              : 'bg-stone-200 dark:bg-stone-800'
                          }`}
                        />
                        <p
                          className={`truncate text-[10px] font-bold ${
                            done
                              ? 'text-stone-900 dark:text-stone-100'
                              : 'text-stone-400 dark:text-stone-600'
                          }`}
                        >
                          {label}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* আইটেম লিস্ট */}
              <p className="break-words text-xs leading-relaxed text-stone-700 dark:text-stone-300 sm:text-sm">
                {o.items
                  ?.map(
                    (i) =>
                      `${bn && i.nameBn ? i.nameBn : i.name}${i.size ? ` (${i.size})` : ''} × ${i.qty}`
                  )
                  .join(', ')}
              </p>

              {/* ডেলিভারি ও পেমেন্ট মেটা (যদি থাকে) */}
              {(o.address || o.paymentMethod) && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-500 dark:text-stone-400">
                  {o.paymentMethod && (
                    <span>
                      {bn ? 'পেমেন্ট:' : 'Payment:'}{' '}
                      <strong className="uppercase text-stone-700 dark:text-stone-300">
                        {o.paymentMethod}
                      </strong>
                    </span>
                  )}
                  {o.address && (
                    <span className="truncate">
                      {bn ? 'ঠিকানা:' : 'Address:'} {o.address}
                    </span>
                  )}
                </div>
              )}

              {/* কার্ড বটম রো: মোট মূল্য + কুইক অ্যাকশন */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5 dark:border-stone-900">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-stone-400">
                    {bn ? 'মোট পরিশোধযোগ্য' : 'TOTAL AMOUNT'}
                  </span>
                  <b className="text-sm font-extrabold text-stone-950 dark:text-white sm:text-base">
                    {money(o.total)}
                    {o.delivery ? (
                      <span className="ml-1 text-xs font-normal text-stone-500 dark:text-stone-400">
                        {bn
                          ? `(ডেলিভারি ${money(o.delivery)} সহ)`
                          : `(incl. ${money(o.delivery)} delivery)`}
                      </span>
                    ) : null}
                  </b>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-compact="true"
                    onClick={() => handleReorder(o)}
                    className="rounded-xs border border-stone-300 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-800 transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-700 dark:text-stone-200"
                  >
                    {bn ? 'আবার অর্ডার করুন' : 'REORDER'}
                  </button>

                  <a
                    href={waTrackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center rounded-xs border border-emerald-600/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 transition hover:bg-emerald-600 hover:text-white dark:text-emerald-300"
                  >
                    {bn ? 'WhatsApp সহায়তা ↗' : 'Support ↗'}
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}