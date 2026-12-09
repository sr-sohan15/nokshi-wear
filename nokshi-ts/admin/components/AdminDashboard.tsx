'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { Order, Product, User, money } from '@/lib/types';
import CatalogTab from './dashboard/CatalogTab';
import CustomersTab from './dashboard/CustomersTab';
import OperationsTab from './dashboard/OperationsTab';
import OrdersTab from './dashboard/OrdersTab';
import OverviewTab from './dashboard/OverviewTab';
import {
  ActivityEntry,
  AdminTab,
  CouponItem,
  CustomerProfile,
  DEFAULT_SETTINGS,
  OrderMetaMap,
  ReviewItem,
  StoreSettings,
  btnGold,
  btnOutline,
  btnPrimary,
  downloadCSV,
  inp,
} from './dashboard/types';

interface AdminDashboardProps {
  adminUser: User;
  onSignOut: () => void;
}

type ExtendedOrder = Order & {
  delivery?: number;
  discount?: number;
  coupon?: string;
};

type OrderItemWithMeta = {
  product?: unknown;
  id?: string;
  name: string;
  nameBn?: string;
  size?: string;
  qty: number;
  price?: number;
  img?: string;
};

const VALID_TABS: AdminTab[] = [
  'dashboard',
  'orders',
  'catalog',
  'customers',
  'coupons',
  'reviews',
  'settings',
  'security',
];

function resolveAdminImage(url: string | undefined, storeUrl: string): string | undefined {
  if (!url) return undefined;
  if (url.includes('res.cloudinary.com/demo/')) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/')) return `${storeUrl}${url}`;
  return undefined;
}

export default function AdminDashboard({ adminUser, onSignOut }: AdminDashboardProps) {
  const [notice, setNotice] = useState<{ text: string; type: 'info' | 'error' } | null>(null);
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [tabHistory, setTabHistory] = useState<AdminTab[]>([]);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [lastSynced, setLastSynced] = useState('');
  const [autoOpenCatalogForm, setAutoOpenCatalogForm] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [coupons, setCoupons] = useState<CouponItem[]>([]);

  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [orderMeta, setOrderMeta] = useState<OrderMetaMap>({});
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<ExtendedOrder | null>(null);
  const [dispatchCourier, setDispatchCourier] = useState('Steadfast');
  const [dispatchTracking, setDispatchTracking] = useState('');
  const [dispatchNote, setDispatchNote] = useState('');

  const [activityLog, setActivityLog] = useState<ActivityEntry[]>([
    {
      id: 'init',
      time: new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      action: 'SESSION VERIFIED',
      detail: `Executive login confirmed for ${adminUser.email}`,
      level: 'security',
    },
  ]);

  const storeUrl = process.env.NEXT_PUBLIC_STORE_URL || 'http://localhost:3000';

  const logAction = useCallback(
    (action: string, detail: string, level: ActivityEntry['level'] = 'info') => {
      setActivityLog((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          time: new Date().toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          action,
          detail,
          level,
        },
        ...prev.slice(0, 49),
      ]);
    },
    []
  );

  const notify = useCallback((text: string, type: 'info' | 'error' = 'info') => {
    setNotice({ text, type });
    setTimeout(() => setNotice(null), 5000);
  }, []);

  // URL hash থেকে প্রাথমিক ট্যাব ও localStorage থেকে orderMeta লোড
  useEffect(() => {
    try {
      const hash = window.location.hash.replace('#', '') as AdminTab;
      if (VALID_TABS.includes(hash)) {
        setTab(hash);
      }
      const savedMeta = localStorage.getItem('nokshi_order_meta_v1');
      if (savedMeta) setOrderMeta(JSON.parse(savedMeta));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setSelectedOrder(null);
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!selectedOrder) return;
    const m = orderMeta[selectedOrder._id];
    setDispatchCourier(m?.courier || 'Steadfast');
    setDispatchTracking(m?.trackingId || '');
    setDispatchNote(m?.note || '');
  }, [selectedOrder, orderMeta]);

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setSyncing(true);
      try {
        const [p, o, rv, cp, st] = await Promise.all([
          api<Product[]>('/products'),
          api<Order[]>('/orders'),
          api<ReviewItem[]>('/reviews/admin'),
          api<CouponItem[]>('/coupons'),
          api<StoreSettings>('/settings'),
        ]);
        setProducts(Array.isArray(p) ? p : []);
        setOrders(Array.isArray(o) ? o : []);
        setReviews(Array.isArray(rv) ? rv : []);
        setCoupons(Array.isArray(cp) ? cp : []);
        if (st && typeof st === 'object') {
          setStoreSettings((prev) => ({ ...prev, ...st }));
        }
        setLastSynced(
          new Date().toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      } catch (err) {
        if (!silent) notify((err as Error).message, 'error');
      } finally {
        if (!silent) setSyncing(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!autoSync) return;
    const timer = setInterval(() => loadData(true), 60_000);
    return () => clearInterval(timer);
  }, [autoSync, loadData]);

  function switchTab(next: AdminTab) {
    if (next !== tab) {
      setTabHistory((prev) => [...prev.slice(-9), tab]);
    }
    setTab(next);
    try {
      window.history.replaceState(null, '', `#${next}`);
    } catch {
      // ignore
    }
    setMobileDrawerOpen(false);
    setCmdOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goBack() {
    const nextTab =
      tabHistory.length > 0 ? tabHistory[tabHistory.length - 1] : ('dashboard' as AdminTab);
    if (tabHistory.length > 0) {
      setTabHistory((prev) => prev.slice(0, -1));
    }
    setTab(nextTab);
    try {
      window.history.replaceState(null, '', `#${nextTab}`);
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const analytics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const cancelledOrders = orders.filter((o) => o.status === 'cancelled');
    const netRevenue = validOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    const cancelledLoss = cancelledOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    const deliveredRevenue = orders
      .filter((o) => o.status === 'delivered')
      .reduce((sum, o) => sum + (o.total || 0), 0);
    const pipelineRevenue = netRevenue - deliveredRevenue;
    const aov = validOrders.length ? Math.round(netRevenue / validOrders.length) : 0;
    const pendingOrders = orders.filter((o) => o.status === 'pending').length;
    const highRiskOrders = orders.filter(
      (o) => (o.risk?.score ?? 0) >= 25 && o.status !== 'cancelled'
    ).length;
    const lowStockProducts = products.filter((p) => p.stock <= 3);
    const totalInventoryUnits = products.reduce((sum, p) => sum + (p.stock || 0), 0);
    const totalInventoryValue = products.reduce(
      (sum, p) => sum + (p.stock || 0) * (p.price || 0),
      0
    );
    const pendingReviews = reviews.filter((r) => !r.ok).length;

    const categoryMap = new Map<string, { count: number; stock: number; value: number }>();
    for (const p of products) {
      const cat = (p.category || 'uncategorized').toLowerCase();
      const prev = categoryMap.get(cat) || { count: 0, stock: 0, value: 0 };
      categoryMap.set(cat, {
        count: prev.count + 1,
        stock: prev.stock + (p.stock || 0),
        value: prev.value + (p.stock || 0) * (p.price || 0),
      });
    }

    const paymentMap = new Map<string, { count: number; amount: number }>();
    for (const o of validOrders) {
      const pay = (o.pay || 'cod').toUpperCase();
      const prev = paymentMap.get(pay) || { count: 0, amount: 0 };
      paymentMap.set(pay, { count: prev.count + 1, amount: prev.amount + (o.total || 0) });
    }

    const productSales = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const o of validOrders) {
      for (const item of o.items || []) {
        const key = item.name || 'Unknown';
        const prev = productSales.get(key) || { name: key, qty: 0, revenue: 0 };
        productSales.set(key, {
          name: key,
          qty: prev.qty + (item.qty || 1),
          revenue: prev.revenue + (item.price || 0) * (item.qty || 1),
        });
      }
    }
    const topProducts = Array.from(productSales.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    return {
      netRevenue,
      cancelledLoss,
      deliveredRevenue,
      pipelineRevenue,
      aov,
      pendingOrders,
      highRiskOrders,
      lowStockProducts,
      totalInventoryUnits,
      totalInventoryValue,
      pendingReviews,
      categories: Array.from(categoryMap.entries()),
      payments: Array.from(paymentMap.entries()),
      topProducts,
    };
  }, [orders, products, reviews]);

  const customerProfiles = useMemo<CustomerProfile[]>(() => {
    const map = new Map<string, CustomerProfile>();
    for (const o of orders) {
      const key = (o.phone || o.name || o._id).trim();
      const prev = map.get(key) || {
        phone: o.phone || '—',
        name: o.name || 'Guest',
        address: o.address || '—',
        totalOrders: 0,
        validOrders: 0,
        cancelledOrders: 0,
        totalSpent: 0,
        maxRisk: 0,
        lastOrderAt: o.createdAt,
      };
      const isCancelled = o.status === 'cancelled';
      const newerDate =
        o.createdAt && (!prev.lastOrderAt || new Date(o.createdAt) > new Date(prev.lastOrderAt))
          ? o.createdAt
          : prev.lastOrderAt;

      map.set(key, {
        ...prev,
        name: o.name || prev.name,
        address: o.address || prev.address,
        totalOrders: prev.totalOrders + 1,
        validOrders: prev.validOrders + (isCancelled ? 0 : 1),
        cancelledOrders: prev.cancelledOrders + (isCancelled ? 1 : 0),
        totalSpent: prev.totalSpent + (isCancelled ? 0 : o.total || 0),
        maxRisk: Math.max(prev.maxRisk, o.risk?.score ?? 0),
        lastOrderAt: newerDate,
      });
    }
    return Array.from(map.values()).sort((a, b) => b.totalSpent - a.totalSpent);
  }, [orders]);

  async function updateOrderStatus(orderId: string, status: string) {
    try {
      await api(`/orders/${orderId}`, { method: 'PATCH', body: { status } });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? { ...o, status } : o)));
      setSelectedOrder((prev) => (prev && prev._id === orderId ? { ...prev, status } : prev));
      logAction('ORDER STATUS', `Order #${orderId.slice(-6)} → ${status.toUpperCase()}`);
      notify(`অর্ডার #${orderId.slice(-6)} → ${status.toUpperCase()}`);
    } catch (x) {
      notify((x as Error).message, 'error');
    }
  }

  const updateOrderMetaInline = useCallback(
    (orderId: string, patch: { courier?: string; trackingId?: string; note?: string }) => {
      setOrderMeta((prev) => {
        const existing = prev[orderId] || { courier: '', trackingId: '', note: '' };
        const nextMap: OrderMetaMap = {
          ...prev,
          [orderId]: {
            courier: patch.courier !== undefined ? patch.courier : existing.courier,
            trackingId: patch.trackingId !== undefined ? patch.trackingId : existing.trackingId,
            note: patch.note !== undefined ? patch.note : existing.note,
          },
        };
        try {
          localStorage.setItem('nokshi_order_meta_v1', JSON.stringify(nextMap));
        } catch {
          // ignore
        }
        return nextMap;
      });
    },
    []
  );

  function saveOrderDispatchMeta(orderId: string) {
    updateOrderMetaInline(orderId, {
      courier: dispatchCourier.trim() || 'Steadfast',
      trackingId: dispatchTracking.trim(),
      note: dispatchNote.trim(),
    });
    logAction(
      'DISPATCH UPDATED',
      `#${orderId.slice(-6)} · ${dispatchCourier}${dispatchTracking ? ` (${dispatchTracking})` : ''}`
    );
    notify('কুরিয়ার ট্র্যাকিং ও নোট সেভ হয়েছে ✓');
  }

  function exportOrdersCSV() {
    const rows: string[][] = [
      ['Invoice ID', 'Customer', 'Phone', 'Address', 'Total', 'Payment', 'Courier', 'Tracking', 'Status'],
      ...orders.map((o) => {
        const meta = orderMeta[o._id];
        return [
          o._id.slice(-8).toUpperCase(),
          o.name,
          o.phone,
          o.address,
          String(o.total),
          o.pay?.toUpperCase() || 'COD',
          meta?.courier || '',
          meta?.trackingId || '',
          o.status.toUpperCase(),
        ];
      }),
    ];
    downloadCSV(`nokshi-orders-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    notify('Orders CSV ডাউনলোড হয়েছে ✓');
  }

  function exportInventoryCSV() {
    const rows: string[][] = [
      ['SKU ID', 'Name (EN)', 'Name (BN)', 'Category', 'Price', 'Stock', 'Total Value'],
      ...products.map((p) => [
        p._id.slice(-8).toUpperCase(),
        p.name,
        p.nameBn || '',
        p.category,
        String(p.price),
        String(p.stock),
        String((p.price || 0) * (p.stock || 0)),
      ]),
    ];
    downloadCSV(`nokshi-inventory-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    notify('Inventory CSV ডাউনলোড হয়েছে ✓');
  }

  const navItems: {
    id: AdminTab;
    label: string;
    shortLabel: string;
    icon: string;
    sub: string;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Command Overview', shortLabel: 'Home', icon: '◈', sub: 'Finance & Launch' },
    { id: 'orders', label: 'Orders & Dispatch', shortLabel: 'Orders', icon: '▤', sub: 'Courier & Invoices', badge: analytics.pendingOrders },
    { id: 'catalog', label: 'Catalog & AI Studio', shortLabel: 'Catalog', icon: '❖', sub: 'Inventory & Lookbook', badge: products.length },
    { id: 'customers', label: 'Customers CRM', shortLabel: 'Clients', icon: '◉', sub: 'Buyers & LTV', badge: customerProfiles.length },
    { id: 'coupons', label: 'Promotions', shortLabel: 'Promo', icon: '✦', sub: 'Campaign Codes', badge: coupons.length },
    { id: 'reviews', label: 'Moderation', shortLabel: 'Reviews', icon: '★', sub: 'Customer Reviews', badge: analytics.pendingReviews },
    { id: 'settings', label: 'Store & Launch', shortLabel: 'Settings', icon: '⚙', sub: 'Fees, bKash & Launch' },
    { id: 'security', label: 'Security & Audit', shortLabel: 'Security', icon: '⛨', sub: 'Access & Audit Log' },
  ];

  const mobilePrimaryTabs: AdminTab[] = ['dashboard', 'orders', 'catalog', 'customers'];

  const selectedItemsSubtotal = useMemo(() => {
    if (!selectedOrder?.items?.length) return 0;
    return selectedOrder.items.reduce(
      (sum, item) => sum + (item.price || 0) * (item.qty || 1),
      0
    );
  }, [selectedOrder]);

  // Command Palette ডাইনামিক সার্চ রেজাল্ট (ট্যাব + কুইক অ্যাকশন + অর্ডার + প্রোডাক্ট)
  const cmdResults = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    const matchedNav = navItems.filter((n) =>
      `${n.label} ${n.sub}`.toLowerCase().includes(q)
    );
    const matchedOrders = q
      ? orders
          .filter((o) =>
            `${o._id} ${o.name} ${o.phone}`.toLowerCase().includes(q)
          )
          .slice(0, 4)
      : [];
    const matchedProducts = q
      ? products
          .filter((p) =>
            `${p.name} ${p.nameBn || ''} ${p.category}`.toLowerCase().includes(q)
          )
          .slice(0, 4)
      : [];

    return { matchedNav, matchedOrders, matchedProducts };
  }, [cmdQuery, orders, products]);

  const brandHeader = (storeSettings.brandName || 'NOKSHI WEAR').split(' ')[0] || 'NOKSHI';

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-stone-100 pb-20 text-stone-900 dark:bg-stone-950 dark:text-stone-100 lg:flex-row lg:pb-0">
      <style>{`
        @keyframes nokshiFadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes nokshiScaleIn {
          from { opacity: 0; transform: scale(0.97); }
          to { opacity: 1; transform: scale(1); }
        }
        .animate-nokshi-up { animation: nokshiFadeUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-nokshi-scale { animation: nokshiScaleIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) both; }
        @media print {
          body * { visibility: hidden; }
          #printable-invoice, #printable-invoice * { visibility: visible; }
          #printable-invoice { position: fixed; inset: 0; background: #fff !important; color: #000 !important; padding: 24px; }
        }
      `}</style>

      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-stone-800 lg:bg-stone-950 lg:text-white">
        <div className="overflow-y-auto">
          <div className="border-b border-white/10 p-5">
            <div className="flex items-center gap-2.5">
              <span className="bg-amber-500 px-2.5 py-0.5 text-xs font-black tracking-[0.28em] text-stone-950">
                {brandHeader.toUpperCase()}
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.24em] text-stone-400">
                ATELIER ERP
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-1.5 font-mono text-[10px] text-emerald-400">
              <span className="inline-block h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400" />
              <span className="truncate">{adminUser.email}</span>
            </div>
          </div>

          <div className="p-3 pb-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex h-9 w-full items-center justify-between border border-white/15 bg-white/5 px-3 text-[11px] text-stone-400 transition hover:border-amber-500/60 hover:text-white"
            >
              <span>Quick Command...</span>
              <kbd className="border border-white/20 px-1.5 py-0.5 font-mono text-[9px] text-amber-400">
                Ctrl K
              </kbd>
            </button>
          </div>

          <nav className="grid gap-1 p-3">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-all duration-200 ${
                    active
                      ? 'translate-x-1 bg-amber-500 text-stone-950 shadow-lg'
                      : 'text-stone-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold uppercase tracking-[0.15em]">
                      {item.label}
                    </div>
                    <div className={`text-[10px] ${active ? 'text-stone-900/80' : 'text-stone-500'}`}>
                      {item.sub}
                    </div>
                  </div>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`px-2 py-0.5 font-mono text-[10px] font-bold ${
                        active ? 'bg-stone-950 text-amber-400' : 'bg-white/10 text-amber-400'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="grid gap-2 border-t border-white/10 p-4">
          <a
            href={storeUrl}
            target="_blank"
            rel="noreferrer"
            className="flex h-9 items-center justify-center border border-white/15 text-[11px] font-bold uppercase tracking-widest text-stone-300 transition hover:border-amber-500 hover:text-amber-400"
          >
            Live Storefront ↗
          </a>
          <button
            type="button"
            onClick={onSignOut}
            className="flex h-9 items-center justify-center border border-red-500/40 bg-red-950/30 text-[11px] font-bold uppercase tracking-widest text-red-300 transition hover:bg-red-600 hover:text-white"
          >
            Lock & Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}
      <div className="flex min-w-0 flex-1 flex-col">
        {storeSettings.bannerActive && storeSettings.bannerText && (
          <div className="bg-amber-500 px-4 py-1.5 text-center text-[10px] font-black uppercase tracking-[0.22em] text-stone-950">
            {storeSettings.bannerText}
          </div>
        )}

        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-stone-800 dark:bg-stone-900/95 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {tab !== 'dashboard' && (
              <button
                type="button"
                onClick={goBack}
                title="আগের পেজে ফিরে যান"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 border border-stone-300 bg-stone-50 px-3 text-[11px] font-bold uppercase tracking-wider text-stone-700 transition hover:border-amber-500 hover:text-amber-500 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200"
              >
                <span>←</span>
                <span>Back</span>
              </button>
            )}
            <div className="min-w-0">
              <span className="hidden text-[10px] font-bold uppercase tracking-[0.28em] text-amber-600 lg:block">
                FLAGSHIP MERCHANDISING & RETAIL OPERATIONS
              </span>
              <h1 className="truncate text-sm font-bold tracking-tight sm:text-lg">
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {lastSynced && (
              <span className="hidden font-mono text-[10px] text-stone-400 md:inline">
                SYNCED {lastSynced}
              </span>
            )}
            <button
              type="button"
              onClick={() => setAutoSync((v) => !v)}
              className={`h-9 border px-2.5 text-[10px] font-bold uppercase tracking-wider transition sm:px-3 ${
                autoSync
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'border-stone-300 text-stone-500 dark:border-stone-700'
              }`}
            >
              {autoSync ? '● Auto' : '○ Off'}
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={() => loadData()}
              className="inline-flex h-9 items-center justify-center border border-stone-300 px-2.5 text-[10px] font-bold uppercase tracking-wider transition hover:border-amber-500 dark:border-stone-700 sm:px-3.5"
            >
              {syncing ? '...' : '↻ Sync'}
            </button>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="inline-flex h-9 items-center justify-center border border-stone-300 px-2.5 text-xs font-bold uppercase lg:hidden dark:border-stone-700"
            >
              ☰
            </button>
          </div>
        </header>

        {notice && (
          <div className="animate-nokshi-up px-4 pt-3 sm:px-6 sm:pt-4">
            <div
              className={`border px-4 py-2.5 text-xs font-semibold shadow-md ${
                notice.type === 'error'
                  ? 'border-red-500/50 bg-red-500/10 text-red-500'
                  : 'border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              {notice.text}
            </div>
          </div>
        )}

        <main key={tab} className="animate-nokshi-up mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-7">
          {tab === 'dashboard' && (
            <OverviewTab
              adminUser={adminUser}
              products={products}
              orders={orders}
              customerProfiles={customerProfiles}
              storeSettings={storeSettings}
              analytics={analytics}
              switchTab={switchTab}
              onQuickAddProduct={() => {
                setAutoOpenCatalogForm(true);
                switchTab('catalog');
              }}
              onSelectOrder={setSelectedOrder}
              onQuickConfirmOrder={(orderId) => updateOrderStatus(orderId, 'confirmed')}
              exportOrdersCSV={exportOrdersCSV}
              exportInventoryCSV={exportInventoryCSV}
              logAction={logAction}
              notify={notify}
            />
          )}

          {tab === 'orders' && (
            <OrdersTab
              orders={orders}
              setOrders={setOrders}
              products={products}
              orderMeta={orderMeta}
              onUpdateOrderMeta={updateOrderMetaInline}
              orderSearch={orderSearch}
              setOrderSearch={setOrderSearch}
              onSelectOrder={setSelectedOrder}
              updateOrderStatus={updateOrderStatus}
              logAction={logAction}
              notify={notify}
            />
          )}

          {tab === 'catalog' && (
            <CatalogTab
              products={products}
              setProducts={setProducts}
              autoOpenForm={autoOpenCatalogForm}
              onFormOpened={() => setAutoOpenCatalogForm(false)}
              reloadData={loadData}
              exportInventoryCSV={exportInventoryCSV}
              logAction={logAction}
              notify={notify}
            />
          )}

          {tab === 'customers' && (
            <CustomersTab
              customers={customerProfiles}
              onViewCustomerOrders={setOrderSearch}
              switchTab={switchTab}
            />
          )}

          {(tab === 'coupons' || tab === 'reviews' || tab === 'settings' || tab === 'security') && (
            <OperationsTab
              tab={tab}
              adminUser={adminUser}
              coupons={coupons}
              reviews={reviews}
              storeSettings={storeSettings}
              setStoreSettings={setStoreSettings}
              activityLog={activityLog}
              reloadData={loadData}
              onSignOut={onSignOut}
              logAction={logAction}
              notify={notify}
            />
          )}
        </main>
      </div>

      {/* COMMAND PALETTE MODAL */}
      {cmdOpen && (
        <div
          onClick={() => setCmdOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-20 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-nokshi-scale w-full max-w-lg border border-amber-500/40 bg-stone-900 text-white shadow-2xl"
          >
            <div className="flex items-center border-b border-white/10 px-4">
              <span className="text-amber-400">⌘</span>
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="ট্যাব, অর্ডার (#ID / ফোন), পণ্য বা কুইক অ্যাকশন খুঁজুন..."
                className="h-12 w-full bg-transparent px-3 text-xs text-white outline-none placeholder:text-stone-500"
              />
              <button type="button" onClick={() => setCmdOpen(false)} className="text-xs text-stone-400">
                ESC
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {cmdResults.matchedNav.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    switchTab(n.id);
                    setCmdQuery('');
                  }}
                  className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs transition hover:bg-amber-500 hover:text-stone-950"
                >
                  <span className="font-bold uppercase tracking-wider">
                    {n.icon} {n.label}
                  </span>
                  <span className="text-[10px] opacity-75">{n.sub}</span>
                </button>
              ))}

              {cmdResults.matchedOrders.length > 0 && (
                <div className="mt-2 border-t border-white/10 pt-2">
                  <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-400">
                    Matching Orders
                  </p>
                  {cmdResults.matchedOrders.map((o) => (
                    <button
                      key={o._id}
                      type="button"
                      onClick={() => {
                        setSelectedOrder(o);
                        setCmdOpen(false);
                        setCmdQuery('');
                      }}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs transition hover:bg-amber-500 hover:text-stone-950"
                    >
                      <span className="font-bold">
                        #{o._id.slice(-6).toUpperCase()} · {o.name} ({o.phone})
                      </span>
                      <span className="font-mono text-[11px]">{money(o.total)}</span>
                    </button>
                  ))}
                </div>
              )}

              {cmdResults.matchedProducts.length > 0 && (
                <div className="mt-2 border-t border-white/10 pt-2">
                  <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                    Matching Catalog Items
                  </p>
                  {cmdResults.matchedProducts.map((p) => (
                    <button
                      key={p._id}
                      type="button"
                      onClick={() => {
                        switchTab('catalog');
                        setCmdQuery('');
                      }}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs transition hover:bg-amber-500 hover:text-stone-950"
                    >
                      <span className="font-bold">{p.nameBn || p.name}</span>
                      <span className="font-mono text-[11px]">
                        {money(p.price)} · Stock {p.stock}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM BAR */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-stone-800 bg-stone-950/95 text-white backdrop-blur lg:hidden">
        {mobilePrimaryTabs.map((id) => {
          const item = navItems.find((n) => n.id === id)!;
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => switchTab(id)}
              className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-bold uppercase ${
                active ? 'bg-amber-500 text-stone-950' : 'text-stone-400'
              }`}
            >
              <span className="text-sm leading-none">{item.icon}</span>
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex min-h-[58px] flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-bold uppercase text-stone-400"
        >
          <span className="text-sm leading-none">☰</span>
          <span>More</span>
        </button>
      </nav>

      {/* MOBILE SLIDE DRAWER */}
      {mobileDrawerOpen && (
        <div
          onClick={() => setMobileDrawerOpen(false)}
          className="fixed inset-0 z-50 flex justify-end bg-black/75 lg:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-[82%] max-w-xs flex-col justify-between border-l border-stone-800 bg-stone-950 p-5 text-white"
          >
            <div className="grid gap-1.5">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`flex min-h-[44px] items-center justify-between px-3.5 py-2 text-left text-xs font-bold uppercase ${
                    tab === item.id ? 'bg-amber-500 text-stone-950' : 'text-stone-300'
                  }`}
                >
                  <span>
                    {item.icon} {item.label}
                  </span>
                </button>
              ))}
            </div>
            <div className="grid gap-2">
              <a
                href={storeUrl}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[42px] items-center justify-center border border-white/15 text-[11px] font-bold uppercase tracking-widest text-stone-300"
              >
                Live Storefront ↗
              </a>
              <button
                type="button"
                onClick={onSignOut}
                className="flex min-h-[42px] items-center justify-center border border-red-500/40 bg-red-950/40 text-[11px] font-bold uppercase tracking-widest text-red-300"
              >
                Lock & Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INVOICE & DISPATCH MODAL */}
      {selectedOrder && (
        <div
          onClick={() => setSelectedOrder(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-nokshi-scale max-h-[92dvh] w-full max-w-2xl overflow-y-auto border border-stone-700 bg-white p-5 text-stone-950 shadow-2xl sm:p-6 dark:bg-stone-900 dark:text-stone-100"
          >
            <div className="mb-4 flex items-center justify-between gap-2 border-b border-stone-200 pb-3 dark:border-stone-800">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-amber-500">
                Dispatch, Courier Tracking & Invoice
              </span>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.print()} className={btnPrimary}>
                  🖨 Print
                </button>
                <button type="button" onClick={() => setSelectedOrder(null)} className={btnOutline}>
                  ← Back
                </button>
              </div>
            </div>

            <div className="mb-5 grid gap-2.5 border border-stone-200 bg-stone-50 p-3.5 text-xs dark:border-stone-800 dark:bg-stone-950 sm:grid-cols-3">
              <select
                value={dispatchCourier}
                onChange={(e) => setDispatchCourier(e.target.value)}
                className={inp}
              >
                <option value="Steadfast">Steadfast Courier</option>
                <option value="Pathao">Pathao Parcel</option>
                <option value="RedX">RedX</option>
                <option value="Sundarban">Sundarban Courier</option>
              </select>
              <input
                value={dispatchTracking}
                onChange={(e) => setDispatchTracking(e.target.value)}
                placeholder="Tracking / Consignment ID"
                className={inp}
              />
              <button
                type="button"
                onClick={() => saveOrderDispatchMeta(selectedOrder._id)}
                className={btnGold}
              >
                Save Tracking
              </button>
              <div className="sm:col-span-3">
                <input
                  value={dispatchNote}
                  onChange={(e) => setDispatchNote(e.target.value)}
                  placeholder="Internal dispatch or delivery rider note (optional)..."
                  className={inp}
                />
              </div>
            </div>

            <div id="printable-invoice" className="grid gap-4 text-xs">
              <div className="flex justify-between border-b border-stone-200 pb-3 dark:border-stone-800">
                <div>
                  <h2 className="text-lg font-black tracking-[0.24em]">
                    {(storeSettings.brandName || 'NOKSHI ATELIER').toUpperCase()}
                  </h2>
                  <p className="text-[11px] text-stone-500">
                    {storeSettings.supportPhone} · {storeSettings.supportEmail}
                  </p>
                </div>
                <div className="text-right font-mono">
                  <p className="font-bold">INVOICE #{selectedOrder._id.slice(-8).toUpperCase()}</p>
                  <p className="text-[11px] text-stone-500">
                    {selectedOrder.status.toUpperCase()} · {selectedOrder.pay?.toUpperCase()}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <span className="text-[10px] font-bold uppercase text-stone-400">
                    BILL & SHIP TO
                  </span>
                  <p className="mt-0.5 font-bold">{selectedOrder.name}</p>
                  <p className="font-mono">{selectedOrder.phone}</p>
                  <p className="text-stone-500">{selectedOrder.address}</p>
                </div>
                <div className="sm:text-right">
                  <span className="text-[10px] font-bold uppercase text-stone-400">
                    DISPATCH INFO
                  </span>
                  <p className="mt-0.5 font-bold">{dispatchCourier}</p>
                  {dispatchTracking && <p className="font-mono">CN: {dispatchTracking}</p>}
                  {selectedOrder.trx && <p className="font-mono">TRX: {selectedOrder.trx}</p>}
                  {dispatchNote && <p className="text-[11px] text-stone-500">{dispatchNote}</p>}
                </div>
              </div>

              <table className="w-full border-collapse border-y border-stone-200 text-left dark:border-stone-800">
                <thead>
                  <tr className="border-b border-stone-200 text-[10px] font-bold uppercase text-stone-400 dark:border-stone-800">
                    <th className="py-2">Item</th>
                    <th className="py-2">Size</th>
                    <th className="py-2 text-center">Qty</th>
                    <th className="py-2 text-right">Unit Price</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {(selectedOrder.items || []).map((rawItem, idx) => {
                    const item = rawItem as OrderItemWithMeta;
                    const matchedProd = products.find(
                      (p) =>
                        String(p._id) === String(item.product) ||
                        String(p._id) === String(item.id) ||
                        p.nameBn === item.name ||
                        p.name === item.name
                    );
                    const rawThumb =
                      item.img || matchedProd?.img || matchedProd?.images?.[0];
                    const itemThumb = resolveAdminImage(rawThumb, storeUrl);

                    return (
                      <tr key={idx}>
                        <td className="py-2 font-semibold">
                          <div className="flex items-center gap-2.5">
                            {itemThumb ? (
                              <img
                                src={itemThumb}
                                alt={item.name}
                                className="h-10 w-8 shrink-0 border border-stone-200 object-cover object-top dark:border-stone-700"
                              />
                            ) : (
                              <span className="grid h-10 w-8 shrink-0 place-items-center border border-stone-200 bg-stone-100 text-[8px] font-bold text-stone-400 dark:border-stone-700 dark:bg-stone-800">
                                IMG
                              </span>
                            )}
                            <span>{item.nameBn || item.name}</span>
                          </div>
                        </td>
                        <td className="py-2 font-mono">{item.size || 'FREE'}</td>
                        <td className="py-2 text-center">{item.qty}</td>
                        <td className="py-2 text-right font-mono">{money(item.price || 0)}</td>
                        <td className="py-2 text-right font-mono font-bold">
                          {money((item.price || 0) * (item.qty || 1))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="grid gap-1 pt-1 text-xs">
                {selectedItemsSubtotal > 0 && (
                  <div className="flex justify-between text-stone-500">
                    <span>Items Subtotal</span>
                    <span className="font-mono">{money(selectedItemsSubtotal)}</span>
                  </div>
                )}
                {typeof selectedOrder.delivery === 'number' && (
                  <div className="flex justify-between text-stone-500">
                    <span>Delivery Charge</span>
                    <span className="font-mono">{money(selectedOrder.delivery)}</span>
                  </div>
                )}
                {typeof selectedOrder.discount === 'number' && selectedOrder.discount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>
                      Discount{selectedOrder.coupon ? ` (${selectedOrder.coupon})` : ''}
                    </span>
                    <span className="font-mono">−{money(selectedOrder.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-stone-200 pt-2 text-sm font-black dark:border-stone-800">
                  <span>TOTAL PAYABLE ({selectedOrder.pay?.toUpperCase()})</span>
                  <span className="text-amber-600 dark:text-amber-400">
                    {money(selectedOrder.total)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}