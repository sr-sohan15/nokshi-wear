'use client';

import { useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { Order, Product, User, money } from '@/lib/types';
import {
  ActivityEntry,
  AdminTab,
  CustomerProfile,
  STATUS_BADGE,
  StoreSettings,
  btnGold,
  btnOutline,
  btnPrimary,
} from './types';

interface AnalyticsSummary {
  netRevenue: number;
  cancelledLoss: number;
  deliveredRevenue: number;
  pipelineRevenue: number;
  aov: number;
  pendingOrders: number;
  highRiskOrders: number;
  lowStockProducts: Product[];
  totalInventoryUnits: number;
  totalInventoryValue: number;
  pendingReviews: number;
  categories: [string, { count: number; stock: number; value: number }][];
  payments: [string, { count: number; amount: number }][];
  topProducts: { name: string; qty: number; revenue: number }[];
}

interface OverviewTabProps {
  adminUser: User;
  products: Product[];
  orders: Order[];
  customerProfiles: CustomerProfile[];
  storeSettings: StoreSettings;
  analytics: AnalyticsSummary;
  switchTab: (next: AdminTab) => void;
  onQuickAddProduct: () => void;
  onSelectOrder: (o: Order) => void;
  onQuickConfirmOrder?: (orderId: string) => Promise<void>;
  exportOrdersCSV: () => void;
  exportInventoryCSV: () => void;
  logAction: (action: string, detail: string, level?: ActivityEntry['level']) => void;
  notify: (text: string, type?: 'info' | 'error') => void;
}

type TimeRange = 'all' | 'today' | '7d' | '30d';

export default function OverviewTab({
  adminUser,
  products,
  orders,
  customerProfiles,
  storeSettings,
  analytics,
  switchTab,
  onQuickAddProduct,
  onSelectOrder,
  onQuickConfirmOrder,
  exportOrdersCSV,
  exportInventoryCSV,
  logAction,
  notify,
}: OverviewTabProps) {
  const [aiBrief, setAiBrief] = useState('');
  const [aiBriefLoading, setAiBriefLoading] = useState(false);
  const [timeRange, setTimeRange] = useState<TimeRange>('all');

  const periodStats = useMemo(() => {
    if (timeRange === 'all') {
      return {
        netRevenue: analytics.netRevenue,
        deliveredRevenue: analytics.deliveredRevenue,
        pipelineRevenue: analytics.pipelineRevenue,
        aov: analytics.aov,
        orderCount: orders.length,
        cancelledLoss: analytics.cancelledLoss,
      };
    }

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const cutoff =
      timeRange === 'today'
        ? startOfToday
        : timeRange === '7d'
          ? now.getTime() - 7 * 24 * 60 * 60 * 1000
          : now.getTime() - 30 * 24 * 60 * 60 * 1000;

    const scoped = orders.filter((o) => {
      const ts = o.createdAt ? new Date(o.createdAt).getTime() : 0;
      return ts >= cutoff;
    });

    let netRevenue = 0;
    let deliveredRevenue = 0;
    let pipelineRevenue = 0;
    let cancelledLoss = 0;
    let validCount = 0;

    for (const o of scoped) {
      const amt = Number(o.total || 0);
      if (o.status === 'cancelled') {
        cancelledLoss += amt;
        continue;
      }
      validCount += 1;
      netRevenue += amt;
      if (o.status === 'delivered') deliveredRevenue += amt;
      else pipelineRevenue += amt;
    }

    return {
      netRevenue,
      deliveredRevenue,
      pipelineRevenue,
      aov: validCount > 0 ? Math.round(netRevenue / validCount) : 0,
      orderCount: scoped.length,
      cancelledLoss,
    };
  }, [orders, analytics, timeRange]);

  const launchChecklist = useMemo(() => {
    const hasProducts = products.length > 0;
    const withPhotos = products.filter(
      (p) => Boolean(p.img) || (Array.isArray(p.images) && p.images.length > 0)
    ).length;
    const allHavePhotos = hasProducts && withPhotos === products.length;

    const hasShipping =
      Number(storeSettings.insideDhakaFee) > 0 && Number(storeSettings.outsideDhakaFee) > 0;

    const cleanBkash = (storeSettings.bkashNumber || '').replace(/\D/g, '');
    const cleanNagad = (storeSettings.nagadNumber || '').replace(/\D/g, '');
    const hasPaymentNumbers =
      /^01[3-9]\d{8}$/.test(cleanBkash) || /^01[3-9]\d{8}$/.test(cleanNagad);

    const hasAdminLock = Boolean(adminUser?.email);

    const items = [
      {
        key: 'catalog',
        title: 'Live Catalog Ready',
        detail: `${products.length} real piece(s) live`,
        done: hasProducts,
        actionTab: 'catalog' as AdminTab,
      },
      {
        key: 'photos',
        title: 'Editorial Lookbook Photos',
        detail: `${withPhotos}/${products.length} items have photos`,
        done: allHavePhotos,
        actionTab: 'catalog' as AdminTab,
      },
      {
        key: 'shipping',
        title: 'Shipping Zones Set',
        detail: `Dhaka ৳${storeSettings.insideDhakaFee} · Outside ৳${storeSettings.outsideDhakaFee}`,
        done: hasShipping,
        actionTab: 'settings' as AdminTab,
      },
      {
        key: 'payment',
        title: 'bKash / Nagad Active',
        detail: hasPaymentNumbers
          ? `bKash: ${storeSettings.bkashNumber || '—'}`
          : 'Set number in Store & Launch',
        done: hasPaymentNumbers,
        actionTab: 'settings' as AdminTab,
      },
      {
        key: 'security',
        title: 'Executive Shield Locked',
        detail: `Verified: ${adminUser.email}`,
        done: hasAdminLock,
        actionTab: 'security' as AdminTab,
      },
    ];

    const completedCount = items.filter((i) => i.done).length;
    const score = Math.round((completedCount / items.length) * 100);

    return { items, score, completedCount, totalCount: items.length };
  }, [products, storeSettings, adminUser]);

  async function generateExecutiveBrief() {
    setAiBriefLoading(true);
    try {
      const res = await api<{ brief?: string; summary?: string }>('/auto/executive-brief', {
        method: 'POST',
        body: {
          timeRange,
          netRevenue: periodStats.netRevenue,
          deliveredRevenue: periodStats.deliveredRevenue,
          pipelineRevenue: periodStats.pipelineRevenue,
          aov: periodStats.aov,
          totalOrders: periodStats.orderCount,
          pendingOrders: analytics.pendingOrders,
          lowStockCount: analytics.lowStockProducts.length,
          lowStockNames: analytics.lowStockProducts.slice(0, 5).map((p) => `${p.name} (${p.stock})`),
          topProducts: analytics.topProducts.slice(0, 5),
          totalInventoryValue: analytics.totalInventoryValue,
          launchScore: launchChecklist.score,
        },
      });
      setAiBrief(
        res.brief ||
          res.summary ||
          `নেট রেভিনিউ ${money(periodStats.netRevenue)}, স্টক ভ্যালু ${money(
            analytics.totalInventoryValue
          )} এবং লঞ্চ রেডিনেস ${launchChecklist.score}%।`
      );
      logAction('AI EXECUTIVE BRIEF', `Generated ${timeRange} sales & accounting summary`);
      notify('AI Executive Brief প্রস্তুত হয়েছে ✦');
    } catch {
      const topItem = analytics.topProducts[0];
      const fallback = [
        `• নেট মার্চেন্ডাইজ রেভিনিউ (${timeRange.toUpperCase()}): ${money(
          periodStats.netRevenue
        )} (ডেলিভার্ড: ${money(periodStats.deliveredRevenue)}, পাইপলাইন: ${money(
          periodStats.pipelineRevenue
        )})`,
        `• গড় অর্ডার ভ্যালু (AOV): ${money(periodStats.aov)} · মোট কাস্টমার: ${
          customerProfiles.length
        } জন`,
        topItem
          ? `• বেস্টসেলিং পণ্য: ${topItem.name} (${topItem.qty} পিস · ${money(topItem.revenue)})`
          : `• বেস্টসেলিং পণ্য: এখনো বিক্রয় রেকর্ড হয়নি`,
        `• ওয়্যারহাউস ভ্যালুয়েশন: ${money(analytics.totalInventoryValue)} (${
          analytics.totalInventoryUnits
        } পিস) · লো-স্টক: ${analytics.lowStockProducts.length}টি`,
        `• Store Launch Readiness: ${launchChecklist.score}% (${launchChecklist.completedCount}/${launchChecklist.totalCount} ধাপ সম্পন্ন)`,
      ].join('\n');
      setAiBrief(fallback);
      logAction('LOCAL EXECUTIVE BRIEF', 'Generated offline accounting snapshot');
      notify('Sales & Accounting Snapshot প্রস্তুত হয়েছে ✓');
    } finally {
      setAiBriefLoading(false);
    }
  }

  return (
    <div className="grid gap-5 sm:gap-6">
      {/* TIMEFRAME SWITCHER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-stone-200 bg-white px-4 py-3 dark:border-stone-800 dark:bg-stone-900">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
            Executive Command Overview
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'All Time' },
              { id: 'today', label: 'Today' },
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTimeRange(t.id)}
              className={`px-3 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                timeRange === t.id
                  ? 'bg-amber-500 text-stone-950'
                  : 'border border-stone-300 text-stone-500 hover:border-amber-500 dark:border-stone-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TOP KPI ROW */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="border border-stone-200 bg-white p-5 shadow-sm transition hover:border-amber-500/50 dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">
            <span>Net Merchandise Revenue</span>
            <span className="text-amber-500">GMV</span>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold tracking-tight text-amber-600 dark:text-amber-400">
            {money(periodStats.netRevenue)}
          </p>
          <p className="mt-1.5 text-[11px] text-stone-500">
            ডেলিভার্ড: {money(periodStats.deliveredRevenue)} · পাইপলাইন:{' '}
            {money(periodStats.pipelineRevenue)}
          </p>
        </div>

        <div className="border border-stone-200 bg-white p-5 shadow-sm transition hover:border-amber-500/50 dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">
            <span>Avg. Order Value (AOV)</span>
            <span className="text-emerald-500">BASKET</span>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold tracking-tight">{money(periodStats.aov)}</p>
          <p className="mt-1.5 text-[11px] text-stone-500">
            কাস্টমার বেস: {customerProfiles.length} জন · ক্যানসেল:{' '}
            {money(periodStats.cancelledLoss)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => switchTab('orders')}
          className="border border-stone-200 bg-white p-5 text-left shadow-sm transition hover:border-sky-500/60 dark:border-stone-800 dark:bg-stone-900"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">
            <span>Fulfillment Queue</span>
            <span className="text-sky-500">DISPATCH →</span>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold tracking-tight">
            {analytics.pendingOrders}{' '}
            <span className="text-sm font-semibold text-stone-400">
              / {periodStats.orderCount}
            </span>
          </p>
          <p className="mt-1.5 text-[11px] text-stone-500">
            ঝুঁকিপূর্ণ/সতর্ক অর্ডার: {analytics.highRiskOrders}টি
          </p>
        </button>

        <button
          type="button"
          onClick={() => switchTab('catalog')}
          className="border border-stone-200 bg-white p-5 text-left shadow-sm transition hover:border-amber-500/60 dark:border-stone-800 dark:bg-stone-900"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">
            <span>Warehouse Valuation</span>
            <span className="text-amber-500">STOCK →</span>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold tracking-tight">
            {money(analytics.totalInventoryValue)}
          </p>
          <p className="mt-1.5 text-[11px] text-stone-500">
            {products.length} SKUs ({analytics.totalInventoryUnits} units) · লো-স্টক:{' '}
            {analytics.lowStockProducts.length}
          </p>
        </button>
      </div>

      {/* ACTIONABLE ALERTS: LOW STOCK & PENDING REVIEWS */}
      {(analytics.lowStockProducts.length > 0 || analytics.pendingReviews > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {analytics.lowStockProducts.length > 0 && (
            <div className="border border-amber-500/40 bg-amber-500/5 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-600 dark:text-amber-400">
                  ⚠ Low Stock & Out-of-Stock Alert ({analytics.lowStockProducts.length})
                </span>
                <button
                  type="button"
                  onClick={() => switchTab('catalog')}
                  className="text-[10px] font-bold uppercase text-amber-600 hover:underline dark:text-amber-400"
                >
                  Restock →
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {analytics.lowStockProducts.slice(0, 6).map((p) => (
                  <span
                    key={p._id}
                    className={`px-2 py-0.5 text-[11px] font-semibold ${
                      p.stock <= 0
                        ? 'bg-red-600 text-white'
                        : 'border border-amber-500/40 bg-white text-stone-800 dark:bg-stone-900 dark:text-stone-200'
                    }`}
                  >
                    {p.nameBn || p.name} ({p.stock} left)
                  </span>
                ))}
              </div>
            </div>
          )}

          {analytics.pendingReviews > 0 && (
            <div className="flex items-center justify-between border border-sky-500/40 bg-sky-500/5 p-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-500">
                  ★ Customer Feedback Queue
                </span>
                <p className="mt-1 text-xs font-bold">
                  {analytics.pendingReviews}টি কাস্টমার রিভিউ অ্যাপ্রুভালের অপেক্ষায় আছে
                </p>
              </div>
              <button type="button" onClick={() => switchTab('reviews')} className={btnOutline}>
                Moderate Reviews →
              </button>
            </div>
          )}
        </div>
      )}

      {/* STORE LAUNCH READINESS CHECKLIST */}
      <section className="border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-amber-500">
              DOMAIN & PRODUCT LAUNCH CHECKLIST
            </span>
            <h2 className="mt-0.5 text-base font-bold">
              Store Launch Readiness: {launchChecklist.score}%
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onQuickAddProduct} className={btnPrimary}>
              + Add New Piece
            </button>
            <button type="button" onClick={() => switchTab('settings')} className={btnOutline}>
              Store & Fees →
            </button>
          </div>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden bg-stone-200 dark:bg-stone-800">
          <div
            className="h-full bg-amber-500 transition-all duration-500"
            style={{ width: `${launchChecklist.score}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {launchChecklist.items.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => switchTab(item.actionTab)}
              className={`flex flex-col justify-between border p-3.5 text-left transition hover:border-amber-500 ${
                item.done
                  ? 'border-emerald-500/30 bg-emerald-500/5'
                  : 'border-amber-500/40 bg-amber-500/5'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">{item.title}</span>
                <span
                  className={`font-mono text-xs font-black ${
                    item.done ? 'text-emerald-500' : 'text-amber-500'
                  }`}
                >
                  {item.done ? '✓' : '!'}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-stone-500 dark:text-stone-400">
                {item.detail}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* EXECUTIVE INTELLIGENCE & EXPORTS */}
      <section className="border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-amber-500">
              GEMINI EXECUTIVE INTELLIGENCE & REPORTS
            </span>
            <h2 className="mt-0.5 text-base font-bold">
              দৈনিক সেলস অ্যানালাইসিস ও অ্যাকাউন্টিং এক্সপোর্ট
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={exportOrdersCSV} className={btnOutline}>
              ↓ Orders CSV
            </button>
            <button type="button" onClick={exportInventoryCSV} className={btnOutline}>
              ↓ Stock CSV
            </button>
            <button
              type="button"
              disabled={aiBriefLoading}
              onClick={generateExecutiveBrief}
              className={btnGold}
            >
              {aiBriefLoading ? 'Generating...' : '+ Generate AI Brief'}
            </button>
          </div>
        </div>

        {aiBrief && (
          <pre className="mt-4 whitespace-pre-wrap border border-amber-500/30 bg-stone-50 p-4 font-sans text-xs leading-relaxed text-stone-800 dark:bg-stone-950 dark:text-stone-200">
            {aiBrief}
          </pre>
        )}
      </section>

      {/* CATEGORY VALUE, PAYMENT MIX & TOP SELLING */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.22em] text-stone-400">
            Category Inventory Value
          </h3>
          <div className="mt-3.5 grid gap-3">
            {analytics.categories.map(([cat, info]) => {
              const pct =
                analytics.totalInventoryValue > 0
                  ? Math.round((info.value / analytics.totalInventoryValue) * 100)
                  : 0;
              return (
                <div key={cat}>
                  <div className="flex justify-between text-xs font-bold">
                    <span className="uppercase">{cat}</span>
                    <span className="font-mono text-amber-600 dark:text-amber-400">
                      {info.stock} PCS · {money(info.value)} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full bg-stone-200 dark:bg-stone-800">
                    <div className="h-full bg-amber-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.22em] text-stone-400">
            Payment Channel Mix
          </h3>
          <div className="mt-3.5 grid gap-3">
            {analytics.payments.length > 0 ? (
              analytics.payments.map(([pay, info]) => {
                const pct =
                  analytics.netRevenue > 0
                    ? Math.round((info.amount / analytics.netRevenue) * 100)
                    : 0;
                return (
                  <div key={pay}>
                    <div className="flex justify-between text-xs font-bold">
                      <span>{pay}</span>
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">
                        {money(info.amount)} ({info.count} · {pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full bg-emerald-500/20">
                      <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-stone-400">এখনো কোনো ভ্যালিড পেমেন্ট ডাটা নেই।</p>
            )}
          </div>
        </div>

        <div className="border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.22em] text-stone-400">
            Top Selling Pieces
          </h3>
          <div className="mt-3.5 grid gap-2.5">
            {analytics.topProducts.length > 0 ? (
              analytics.topProducts.map((item, idx) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between border-b border-stone-100 pb-2 text-xs last:border-none dark:border-stone-800"
                >
                  <div>
                    <span className="mr-2 font-mono text-[11px] font-bold text-amber-500">
                      #{idx + 1}
                    </span>
                    <span className="font-bold">{item.name}</span>
                  </div>
                  <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400">
                    {item.qty} sold · {money(item.revenue)}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-xs text-stone-400">এখনো কোনো বিক্রয় ডাটা নেই।</p>
            )}
          </div>
        </div>
      </div>

      {/* RECENT DISPATCH QUEUE */}
      <section className="border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.22em] text-stone-400">
            Recent Dispatch Queue
          </h3>
          <button
            type="button"
            onClick={() => switchTab('orders')}
            className="text-[10px] font-bold uppercase tracking-widest text-amber-600 hover:underline dark:text-amber-400"
          >
            All Orders →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:border-stone-800">
                <th className="py-2.5 pr-4">Order ID</th>
                <th className="py-2.5 px-4">Customer</th>
                <th className="py-2.5 px-4">Items</th>
                <th className="py-2.5 px-4">Total</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 pl-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {orders.slice(0, 6).map((o) => {
                const itemCount = (o.items || []).reduce((s, i) => s + (i.qty || 1), 0);
                return (
                  <tr key={o._id} className="hover:bg-stone-50 dark:hover:bg-stone-950/60">
                    <td className="py-3 pr-4 font-mono text-[11px] text-stone-400">
                      #{o._id.slice(-8)}
                    </td>
                    <td className="py-3 px-4 font-bold">
                      {o.name}{' '}
                      <span className="font-mono text-[11px] font-normal text-stone-400">
                        ({o.phone})
                      </span>
                    </td>
                    <td className="py-3 px-4">{itemCount} item(s)</td>
                    <td className="py-3 px-4 font-mono font-bold text-amber-600 dark:text-amber-400">
                      {money(o.total)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          STATUS_BADGE[o.status] ?? ''
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="py-3 pl-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {o.status === 'pending' && onQuickConfirmOrder && (
                          <button
                            type="button"
                            onClick={() => onQuickConfirmOrder(o._id)}
                            className="border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-sky-600 transition hover:bg-sky-500 hover:text-white dark:text-sky-400"
                          >
                            ✓ Confirm
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectOrder(o)}
                          className={btnOutline}
                        >
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}