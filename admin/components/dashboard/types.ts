export type ReviewItem = {
  _id: string;
  uname: string;
  rating: number;
  body: string;
  ok: boolean;
  productId?: string;
  productName?: string;
  adminReply?: string;
  createdAt?: string;
};

export type CouponItem = {
  _id: string;
  code: string;
  type: 'percent' | 'flat' | string;
  value: number;
  minOrder?: number;
  maxDiscount?: number;
  maxUses?: number;
  uses: number;
  expires?: string;
  active?: boolean;
};

export type ActivityEntry = {
  id: string;
  time: string;
  action: string;
  detail: string;
  level: 'info' | 'warn' | 'security';
};

export type StoreSettings = {
  brandName?: string;
  insideDhakaFee: number;
  outsideDhakaFee: number;
  freeDeliveryAbove: number;
  bkashNumber: string;
  nagadNumber: string;
  supportPhone: string;
  whatsappNumber?: string;
  supportEmail: string;
  addressBn?: string;
  addressEn?: string;
  exchangeDays?: number;
  bannerText: string;
  bannerTextBn?: string;
  bannerActive: boolean;
};

export type OrderMetaMap = Record<
  string,
  {
    courier: string;
    trackingId: string;
    note: string;
  }
>;

export type CustomerProfile = {
  phone: string;
  name: string;
  address: string;
  totalOrders: number;
  validOrders: number;
  cancelledOrders: number;
  totalSpent: number;
  maxRisk: number;
  lastOrderAt?: string;
};

export type AdminTab =
  | 'dashboard'
  | 'orders'
  | 'catalog'
  | 'customers'
  | 'coupons'
  | 'reviews'
  | 'settings'
  | 'security';

export const DEFAULT_SETTINGS: StoreSettings = {
  brandName: 'NOKSHI WEAR',
  insideDhakaFee: 70,
  outsideDhakaFee: 130,
  freeDeliveryAbove: 3500,
  bkashNumber: '017XXXXXXXX',
  nagadNumber: '017XXXXXXXX',
  supportPhone: '+880 17XXXXXXXX',
  whatsappNumber: '+880 17XXXXXXXX',
  supportEmail: 'sr.sohan7815@gmail.com',
  addressBn: 'মিরপুর, ঢাকা, বাংলাদেশ',
  addressEn: 'Mirpur, Dhaka, Bangladesh',
  exchangeDays: 7,
  bannerText: 'ATELIER LAUNCH EDITION · COMPLIMENTARY SHIPPING ON ORDERS ABOVE ৳3,500',
  bannerTextBn: 'অ্যাটিলিয়ার লঞ্চ এডিশন · ৳৩,৫০০+ অর্ডারে ফ্রি ডেলিভারি',
  bannerActive: true,
};

export const inp =
  'min-h-[44px] sm:min-h-0 sm:h-10 w-full rounded-none border border-stone-300 bg-white px-3 text-base sm:text-xs text-stone-950 outline-none transition-all duration-200 placeholder:text-stone-400 focus:border-amber-600 focus:ring-1 focus:ring-amber-600/30 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-100';

export const btnPrimary =
  'inline-flex min-h-[44px] sm:min-h-0 sm:h-10 items-center justify-center gap-2 rounded-none bg-stone-950 px-4 sm:px-5 text-[11px] font-bold uppercase tracking-[0.2em] text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber-600 hover:text-stone-950 active:translate-y-0 disabled:opacity-50 dark:bg-white dark:text-stone-950 dark:hover:bg-amber-500';

export const btnOutline =
  'inline-flex min-h-[44px] sm:min-h-0 sm:h-10 items-center justify-center gap-2 rounded-none border border-stone-300 bg-transparent px-3.5 sm:px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-stone-800 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-600 hover:text-amber-600 active:translate-y-0 disabled:opacity-50 dark:border-stone-700 dark:text-stone-200 dark:hover:border-amber-500 dark:hover:text-amber-400';

export const btnGold =
  'inline-flex min-h-[44px] sm:min-h-0 sm:h-10 items-center justify-center gap-2 rounded-none border border-amber-500/80 bg-amber-500/10 px-3.5 sm:px-4 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-700 transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber-500 hover:text-stone-950 active:translate-y-0 disabled:opacity-50 dark:text-amber-400 dark:hover:text-stone-950';

export const ORDER_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'] as const;

export const STATUS_BADGE: Record<string, string> = {
  pending: 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400',
  confirmed: 'border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-400',
  shipped: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
  delivered: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  cancelled: 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400',
};

export function downloadCSV(filename: string, rows: string[][]): void {
  const csv = rows
    .map((r) =>
      r
        .map((cell) => {
          const clean = String(cell ?? '').replace(/\r?\n/g, ' ').trim();
          return `"${clean.replace(/"/g, '""')}"`;
        })
        .join(',')
    )
    .join('\r\n');

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}