'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { toast } from '@/lib/toast';
import { useCart } from '@/lib/cart';
import { useI18n } from '@/lib/i18n';
import { Product, money } from '@/lib/types';

const inp =
  'w-full border border-stone-300 bg-transparent px-3.5 py-2.5 text-sm outline-none transition focus:border-amber-500 dark:border-stone-700';

const DRAFT_STORAGE_KEY = 'nokshi_checkout_draft_v1';

type CartLine = { k: string; p: Product; size?: string; qty: number };

type CheckoutConfig = {
  brandName?: string;
  dhaka?: number;
  outside?: number;
  freeAbove?: number;
  exchangeDays?: number;
  bkash?: string;
  nagad?: string;
  rocket?: string;
  supportPhone?: string;
  whatsappNumber?: string;
};

type UserProfile = {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
};

type ConfirmedOrderInfo = {
  id: string;
  shortCode: string;
  total: number;
  pay: 'cod' | 'bkash' | 'nagad';
  customerName: string;
  phone: string;
  address: string;
};

function toIntlDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('0')) return `880${digits.slice(1)}`;
  return digits;
}

function CartItemThumb({ p, bn, small = false }: { p: Product; bn: boolean; small?: boolean }) {
  const [failed, setFailed] = useState(false);
  const hasValidImg = !!p.img && !failed;
  const boxClass = small ? 'h-20 w-16' : 'h-24 w-20 sm:h-28 sm:w-22';

  return (
    <Link
      href={`/product/${p._id}`}
      className={`relative grid ${boxClass} shrink-0 place-items-center overflow-hidden bg-stone-100 dark:bg-stone-900`}
      style={{
        background: !hasValidImg
          ? `linear-gradient(145deg, ${p.color || '#78350f'}, #1c1917)`
          : undefined,
      }}
    >
      {hasValidImg ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={p.img}
          alt={bn ? p.nameBn : p.name}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition duration-500 hover:scale-105"
        />
      ) : (
        <div className="flex flex-col items-center justify-center px-2 text-center text-white">
          <span className="text-lg text-amber-400">✦</span>
          <span className="mt-1 text-[8px] font-bold uppercase tracking-[0.2em] opacity-80">
            NOKSHI
          </span>
        </div>
      )}
    </Link>
  );
}

export default function CartPage() {
  const { cart, setQty, remove, clear } = useCart();
  const { lang } = useI18n();
  const bn = lang === 'bn';
  const formRef = useRef<HTMLFormElement>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [cfg, setCfg] = useState<CheckoutConfig>({});

  // কন্ট্রোলড চেকআউট স্টেট (অটো-ফিল ও ড্রাফট সেভের জন্য)
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [zone, setZone] = useState<'dhaka' | 'outside'>('dhaka');
  const [pay, setPay] = useState<'cod' | 'bkash' | 'nagad'>('cod');
  const [trx, setTrx] = useState('');

  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrderInfo | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const [code, setCode] = useState('');
  const [appliedCode, setAppliedCode] = useState('');
  const [disc, setDisc] = useState(0);
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  const [confirmLine, setConfirmLine] = useState<CartLine | null>(null);
  const [vanishingKeys, setVanishingKeys] = useState<Record<string, boolean>>({});

  // ১. প্রোডাক্ট, কনফিগ ও ইউজার প্রোফাইল/ড্রাফট লোড
  useEffect(() => {
    let alive = true;

    try {
      const savedRaw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (savedRaw) {
        const draft = JSON.parse(savedRaw) as Partial<{
          customerName: string;
          phone: string;
          email: string;
          address: string;
          zone: 'dhaka' | 'outside';
        }>;
        if (draft.customerName) setCustomerName(draft.customerName);
        if (draft.phone) setPhone(draft.phone);
        if (draft.email) setEmail(draft.email);
        if (draft.address) setAddress(draft.address);
        if (draft.zone === 'dhaka' || draft.zone === 'outside') setZone(draft.zone);
      }
    } catch {
      /* লোকাল স্টোরেজ না থাকলে ইগনোর */
    }

    Promise.all([
      api<Product[] | { products?: Product[] }>('/products').catch(() => []),
      api<CheckoutConfig>('/orders/config').catch(() => ({})),
      api<CheckoutConfig>('/settings').catch(() => ({})),
      api<{ user?: UserProfile } & UserProfile>('/auth/me').catch(() => null),
    ])
      .then(([prodRes, orderCfg, storeSettings, meRes]) => {
        if (!alive) return;

        const prodList = Array.isArray(prodRes)
          ? prodRes
          : Array.isArray(prodRes?.products)
            ? prodRes.products
            : [];
        setProducts(prodList);

        setCfg({
          ...storeSettings,
          ...orderCfg,
        });

        const profile = meRes?.user || meRes;
        if (profile) {
          if (profile.name) setCustomerName((prev) => prev || profile.name || '');
          if (profile.phone) setPhone((prev) => prev || profile.phone || '');
          if (profile.email) setEmail((prev) => prev || profile.email || '');
          if (profile.address) setAddress((prev) => prev || profile.address || '');
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, []);

  // ২. ঠিকানা ও কন্ট্যাক্ট ড্রাফট অটো-সেভ
  useEffect(() => {
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ customerName, phone, email, address, zone })
      );
    } catch {
      /* ইগনোর */
    }
  }, [customerName, phone, email, address, zone]);

  // ঠিকানায় মিরপুর/উত্তরা/ধানমন্ডি/গুলশান/ঢাকা লিখলে অটো জোন ডিটেক্ট
  function handleAddressChange(val: string) {
    setAddress(val);
    const lower = val.toLowerCase();
    if (
      lower.includes('dhaka') ||
      lower.includes('ঢাকা') ||
      lower.includes('mirpur') ||
      lower.includes('মিরপুর') ||
      lower.includes('uttara') ||
      lower.includes('dhanmondi') ||
      lower.includes('gulshan') ||
      lower.includes('banani') ||
      lower.includes('badda')
    ) {
      setZone('dhaka');
    }
  }

  const lines: CartLine[] = useMemo(
    () =>
      Object.entries(cart).flatMap(([k, qty]) => {
        const [id, size] = k.split('|');
        const p = products.find((x) => x._id === id);
        return p ? [{ k, p, size, qty }] : [];
      }),
    [cart, products]
  );

  const totalItems = useMemo(() => lines.reduce((a, l) => a + l.qty, 0), [lines]);
  const sub = useMemo(() => lines.reduce((a, l) => a + l.p.price * l.qty, 0), [lines]);

  const brandName = (cfg.brandName || 'NOKSHI WEAR').trim().toUpperCase();
  const dhakaFee = Number(cfg.dhaka ?? 80);
  const outsideFee = Number(cfg.outside ?? 130);
  const freeTarget = Number(cfg.freeAbove ?? 3000);
  const exchangeDays = Number(cfg.exchangeDays ?? 7);

  const remainingForFree = Math.max(0, freeTarget - sub);
  const progressPct = freeTarget > 0 ? Math.min(100, Math.round((sub / freeTarget) * 100)) : 100;

  const delivery =
    !lines.length || sub >= freeTarget ? 0 : zone === 'dhaka' ? dhakaFee : outsideFee;
  const grandTotal = Math.max(0, sub + delivery - disc);

  const merchantNo = String(
    (pay === 'bkash' ? cfg.bkash : pay === 'nagad' ? cfg.nagad : '') ||
      cfg.supportPhone ||
      cfg.whatsappNumber ||
      '01724247815'
  );
  const supportIntl = toIntlDigits(
    String(cfg.whatsappNumber || cfg.supportPhone || '01724247815')
  );

  // ৩. সাব-টোটাল বদলালে সক্রিয় কুপন অটো রি-ভ্যালিডেট
  const revalidateCoupon = useCallback(
    async (couponStr: string, currentSub: number) => {
      if (!couponStr || currentSub <= 0) {
        setDisc(0);
        setAppliedCode('');
        return;
      }
      try {
        const res = await api<{ discount: number }>('/coupons/check', {
          method: 'POST',
          body: { code: couponStr, subtotal: currentSub },
        });
        setDisc(res.discount);
      } catch {
        setDisc(0);
        setAppliedCode('');
      }
    },
    []
  );

  useEffect(() => {
    if (appliedCode) {
      revalidateCoupon(appliedCode, sub);
    }
  }, [sub, appliedCode, revalidateCoupon]);

  async function applyCoupon() {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      toast(bn ? 'কুপন কোড লিখুন' : 'Enter a coupon code');
      return;
    }
    setCheckingCoupon(true);
    try {
      const res = await api<{ discount: number }>('/coupons/check', {
        method: 'POST',
        body: { code: clean, subtotal: sub },
      });
      setDisc(res.discount);
      setAppliedCode(clean);
      setCode(clean);
      toast(bn ? `কুপন "${clean}" প্রয়োগ হয়েছে ✓` : `Coupon "${clean}" applied ✓`);
    } catch (x) {
      toast((x as Error).message);
      setDisc(0);
      setAppliedCode('');
    } finally {
      setCheckingCoupon(false);
    }
  }

  function vanishAndRemove(line: CartLine) {
    setConfirmLine(null);
    setVanishingKeys((prev) => ({ ...prev, [line.k]: true }));
    setTimeout(() => {
      remove(line.k);
      setVanishingKeys((prev) => {
        const next = { ...prev };
        delete next[line.k];
        return next;
      });
      toast(
        bn
          ? `"${line.p.nameBn}" ব্যাগ থেকে সরানো হয়েছে`
          : `"${line.p.name}" removed from bag`
      );
    }, 360);
  }

  function changeItemQty(line: CartLine, delta: number) {
    const next = line.qty + delta;
    if (next <= 0) {
      setConfirmLine(line);
      return;
    }

    const stockCap = line.size
      ? line.p.sizes?.find((s) => s.s === line.size)?.stock ?? line.p.stock
      : line.p.stock;

    if (delta > 0 && next > stockCap) {
      toast(bn ? `সর্বোচ্চ ${stockCap}টি স্টকে আছে` : `Only ${stockCap} left in stock`);
      return;
    }

    setQty(line.k, next);
  }

  function copyText(val: string, labelBn: string, labelEn: string) {
    navigator.clipboard.writeText(val);
    toast(bn ? `${labelBn} কপি হয়েছে ✓` : `${labelEn} copied ✓`);
  }

  async function order(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !lines.length) return;
    setBusy(true);
    setErr('');

    try {
      const { id } = await api<{ id: string }>('/orders', {
        method: 'POST',
        body: {
          name: customerName.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          address: note.trim() ? `${address.trim()} (Note: ${note.trim()})` : address.trim(),
          zone,
          pay,
          trx: pay !== 'cod' ? trx.trim().toUpperCase() : undefined,
          coupon: disc && appliedCode ? appliedCode : undefined,
          items: lines.map((l) => ({ id: l.p._id, qty: l.qty, size: l.size })),
        },
      });

      const shortCode = id.slice(-6).toUpperCase();
      setConfirmedOrder({
        id,
        shortCode,
        total: grandTotal,
        pay,
        customerName: customerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
      });
      clear();
      setTrx('');
      setDisc(0);
      setAppliedCode('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (x) {
      setErr(
        x instanceof Error && x.message
          ? x.message
          : bn
            ? 'অর্ডার সম্পন্ন করা যায়নি, তথ্য যাচাই করে আবার চেষ্টা করুন'
            : 'Could not place order. Please check details and try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  const waOrderConfirmUrl = confirmedOrder
    ? `https://wa.me/${supportIntl}?text=${encodeURIComponent(
        bn
          ? `আসসালামু আলাইকুম ${brandName}, আমি একটি অর্ডার করেছি।\nঅর্ডার আইডি: #${confirmedOrder.shortCode}\nনাম: ${confirmedOrder.customerName}\nমোট: ${money(confirmedOrder.total)} (${confirmedOrder.pay.toUpperCase()})`
          : `Hello ${brandName}, I just placed an order.\nOrder ID: #${confirmedOrder.shortCode}\nName: ${confirmedOrder.customerName}\nTotal: ${money(confirmedOrder.total)} (${confirmedOrder.pay.toUpperCase()})`
      )}`
    : '';

  return (
    <div
      className={`mx-auto my-6 max-w-[1280px] px-3.5 sm:my-10 sm:px-[5%] ${
        lines.length > 0 ? 'pb-28 lg:pb-10' : 'pb-10'
      }`}
    >
      {/* হেডার ও স্টেপ ইন্ডিকেটর */}
      <div className="mb-6 flex flex-col justify-between gap-3 border-b border-stone-200 pb-5 dark:border-stone-800 sm:mb-8 sm:flex-row sm:items-end sm:pb-6">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.28em] text-amber-600 dark:text-amber-400 sm:text-[11px]">
            {brandName} · {bn ? 'চেকআউট' : 'CHECKOUT'}
          </span>
          <h1 className="mt-1 text-xl font-extrabold tracking-wide text-stone-950 dark:text-stone-50 sm:text-3xl">
            {bn
              ? `আপনার শপিং ব্যাগ (${totalItems.toLocaleString('bn-BD')}টি পণ্য)`
              : `YOUR SHOPPING BAG (${totalItems} ${totalItems === 1 ? 'ITEM' : 'ITEMS'})`}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-widest text-stone-500 sm:gap-3 sm:text-[11px]">
          <span className="text-amber-600 dark:text-amber-400">
            {bn ? '০১. পণ্য যাচাই' : '01. REVIEW BAG'}
          </span>
          <span>—</span>
          <span className="text-stone-900 dark:text-stone-200">
            {bn ? '০২. ডেলিভারি ও পেমেন্ট' : '02. DELIVERY & PAYMENT'}
          </span>
        </div>
      </div>

      {/* অর্ডার সফল হলে প্রিমিয়াম কনফার্মেশন কার্ড */}
      {confirmedOrder && (
        <div className="mb-10 border border-amber-500/50 bg-stone-50 p-6 text-center dark:bg-stone-900/70 sm:p-8">
          <div className="mx-auto grid h-14 w-14 place-items-center border border-amber-500 text-2xl font-bold text-amber-600 dark:text-amber-400">
            ✓
          </div>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.25em] text-amber-600 dark:text-amber-400">
            {bn ? 'অর্ডার কনফার্মড' : 'ORDER CONFIRMED'}
          </p>
          <h2 className="mt-2 text-lg font-extrabold text-stone-950 dark:text-stone-50 sm:text-xl">
            {bn
              ? `অর্ডার সফলভাবে গৃহীত হয়েছে! অর্ডার নম্বর: #${confirmedOrder.shortCode}`
              : `Order placed successfully! Order ID: #${confirmedOrder.shortCode}`}
          </h2>

          <div className="mt-3 flex justify-center">
            <button
              type="button"
              data-compact="true"
              onClick={() =>
                copyText(confirmedOrder.shortCode, 'অর্ডার নম্বর', 'Order ID')
              }
              className="border border-stone-300 bg-white px-3 py-1 font-mono text-xs font-bold text-stone-800 transition hover:border-amber-500 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200"
            >
              #{confirmedOrder.shortCode} · {bn ? 'কপি করুন' : 'COPY ID'}
            </button>
          </div>

          <p className="mx-auto mt-3 max-w-md text-xs text-stone-500 dark:text-stone-400">
            {bn
              ? 'আপনি "আমার অর্ডার" পেজ থেকে লাইভ ডেলিভারি স্ট্যাটাস ট্র্যাক করতে পারবেন অথবা WhatsApp-এ সরাসরি কনফার্মেশন পাঠাতে পারেন।'
              : 'You can track live delivery status from "My Orders" or send quick confirmation via WhatsApp.'}
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-2.5 sm:gap-3">
            <Link
              href="/orders"
              className="inline-flex min-h-11 items-center justify-center bg-stone-950 px-5 py-3 text-xs font-bold uppercase tracking-widest text-amber-300 transition hover:brightness-125 dark:bg-amber-400 dark:text-stone-950"
            >
              {bn ? 'আমার অর্ডার ট্র্যাক করুন' : 'TRACK MY ORDERS'}
            </Link>
            <a
              href={waOrderConfirmUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center border border-emerald-600/50 bg-emerald-500/10 px-5 py-3 text-xs font-bold uppercase tracking-widest text-emerald-700 transition hover:bg-emerald-600 hover:text-white dark:text-emerald-300"
            >
              {bn ? 'WhatsApp-এ জানান ↗' : 'Confirm on WhatsApp ↗'}
            </a>
            <Link
              href="/#collection"
              className="inline-flex min-h-11 items-center justify-center border border-stone-400 px-5 py-3 text-xs font-bold uppercase tracking-widest transition hover:border-amber-500 hover:text-amber-600"
            >
              {bn ? 'আরও কেনাকাটা করুন' : 'CONTINUE SHOPPING'}
            </Link>
          </div>
        </div>
      )}

      {/* লোডিং স্কেলেটন */}
      {loading && !lines.length && (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse border border-stone-200 bg-stone-100 dark:border-stone-800 dark:bg-stone-900"
              />
            ))}
          </div>
          <div className="h-72 animate-pulse border border-stone-200 bg-stone-100 dark:border-stone-800 dark:bg-stone-900 lg:col-span-5" />
        </div>
      )}

      {/* খালি ব্যাগ */}
      {!loading && !lines.length && !confirmedOrder && (
        <div className="border border-stone-200 py-16 text-center dark:border-stone-800 sm:py-20">
          <p className="text-3xl">🛍️</p>
          <h2 className="mt-3 text-lg font-bold">
            {bn ? 'আপনার শপিং ব্যাগটি খালি' : 'YOUR SHOPPING BAG IS EMPTY'}
          </h2>
          <p className="mt-1 px-4 text-xs text-stone-500">
            {bn
              ? 'আমাদের সিগনেচার কালেকশন থেকে আপনার পছন্দের পোশাক বেছে নিন।'
              : 'Discover timeless silhouettes and curated pieces from our latest collection.'}
          </p>
          <Link
            href="/#collection"
            className="mt-6 inline-flex min-h-11 items-center justify-center bg-stone-950 px-8 py-3.5 text-xs font-bold uppercase tracking-[0.2em] text-amber-300 transition hover:brightness-125 dark:bg-amber-400 dark:text-stone-950"
          >
            {bn ? 'কালেকশন দেখুন' : 'EXPLORE COLLECTION'}
          </Link>
        </div>
      )}

      {!!lines.length && (
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
          {/* বাম কলাম (৭ কলাম): ১. ব্যাগের সব পণ্যের তালিকা + ২. ডেলিভারি ও পেমেন্ট */}
          <div className="space-y-8 lg:col-span-7 lg:space-y-10">
            {/* ধাপ ১: ব্যাগের সব পণ্যের ভিজ্যুয়াল কার্ড */}
            <section>
              <div className="mb-3.5 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-stone-800 dark:text-stone-200">
                  {bn ? '১. নির্বাচিত পোশাকসমূহ যাচাই করুন' : '1. REVIEW YOUR SELECTED ITEMS'}
                </h2>
                <button
                  type="button"
                  data-compact="true"
                  onClick={() => {
                    clear();
                    setDisc(0);
                    setAppliedCode('');
                    toast(bn ? 'ব্যাগ খালি করা হয়েছে' : 'Bag cleared');
                  }}
                  className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 transition hover:text-red-500"
                >
                  {bn ? 'সব মুছুন' : 'CLEAR ALL'}
                </button>
              </div>

              {/* ফ্রি ডেলিভারি প্রোগ্রেস বার */}
              <div className="mb-4 border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-800 dark:bg-stone-900/50">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium">
                    {remainingForFree === 0
                      ? bn
                        ? '🎉 অভিনন্দন! আপনি ফ্রি ডেলিভারি সুবিধা পেয়েছেন।'
                        : '🎉 Congratulations! You have unlocked FREE Express Delivery.'
                      : bn
                        ? `আর মাত্র ${money(remainingForFree)} যোগ করলেই পাবেন ফ্রি ডেলিভারি!`
                        : `Add ${money(remainingForFree)} more to unlock FREE Delivery!`}
                  </span>
                  <span className="shrink-0 font-bold text-amber-600 dark:text-amber-400">
                    {progressPct}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden bg-stone-200 dark:bg-stone-800">
                  <div
                    className="h-full bg-amber-500 transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* প্রতিটি পণ্যের কার্ড */}
              <div className="divide-y divide-stone-200 border border-stone-200 dark:divide-stone-800 dark:border-stone-800">
                {lines.map((l) => {
                  const isVanishing = !!vanishingKeys[l.k];
                  return (
                    <div
                      key={l.k}
                      className={`overflow-hidden transition-all duration-500 ease-out ${
                        isVanishing
                          ? 'pointer-events-none max-h-0 -translate-x-8 scale-95 opacity-0'
                          : 'max-h-72 translate-x-0 scale-100 opacity-100'
                      }`}
                    >
                      <div className="flex gap-3.5 bg-white p-3.5 transition hover:bg-stone-50/70 dark:bg-stone-950 dark:hover:bg-stone-900/40 sm:gap-5 sm:p-4">
                        <CartItemThumb p={l.p} bn={bn} />

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
                                {l.p.category}
                              </span>
                              <Link
                                href={`/product/${l.p._id}`}
                                className="block truncate text-sm font-bold text-stone-900 transition hover:text-amber-600 dark:text-stone-100 sm:text-base"
                              >
                                {bn ? l.p.nameBn : l.p.name}
                              </Link>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                                {l.size && (
                                  <span className="border border-stone-300 px-2 py-0.5 text-[11px] font-semibold uppercase dark:border-stone-700">
                                    {bn ? `সাইজ: ${l.size}` : `Size: ${l.size}`}
                                  </span>
                                )}
                                <span>
                                  {bn ? 'একক:' : 'Unit:'} {money(l.p.price)}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              data-compact="true"
                              onClick={() => setConfirmLine(l)}
                              aria-label={bn ? 'মুছুন' : 'Remove'}
                              className="p-1 text-xs text-stone-400 transition hover:text-red-500"
                            >
                              ✕
                            </button>
                          </div>

                          <div className="mt-3 flex items-center justify-between pt-1.5">
                            <div className="flex items-center border border-stone-300 dark:border-stone-700">
                              <button
                                type="button"
                                data-compact="true"
                                onClick={() => changeItemQty(l, -1)}
                                aria-label={bn ? 'কমান' : 'Decrease'}
                                className="grid h-8 w-8 place-items-center text-sm font-bold transition hover:bg-stone-100 hover:text-amber-600 dark:hover:bg-stone-800"
                              >
                                −
                              </button>
                              <span className="min-w-8 text-center text-xs font-bold">
                                {bn ? l.qty.toLocaleString('bn-BD') : l.qty}
                              </span>
                              <button
                                type="button"
                                data-compact="true"
                                onClick={() => changeItemQty(l, 1)}
                                aria-label={bn ? 'বাড়ান' : 'Increase'}
                                className="grid h-8 w-8 place-items-center text-sm font-bold transition hover:bg-stone-100 hover:text-amber-600 dark:hover:bg-stone-800"
                              >
                                +
                              </button>
                            </div>

                            <span className="text-sm font-extrabold text-stone-950 dark:text-white">
                              {money(l.p.price * l.qty)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* ধাপ ২: ডেলিভারি ও পেমেন্ট ফর্ম */}
            <form
              ref={formRef}
              id="checkout-form"
              onSubmit={order}
              className="grid content-start gap-3.5 sm:gap-4"
            >
              <h2 className="border-t border-stone-200 pt-6 text-xs font-bold uppercase tracking-[0.2em] text-stone-800 dark:border-stone-800 dark:text-stone-200">
                {bn ? '২. ডেলিভারি ঠিকানা ও তথ্য' : '2. DELIVERY INFORMATION'}
              </h2>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <input
                  name="name"
                  required
                  maxLength={60}
                  autoComplete="name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={bn ? 'আপনার পূর্ণ নাম *' : 'Full Name *'}
                  className={inp}
                />
                <input
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  required
                  autoComplete="tel"
                  pattern="01[3-9][0-9]{8}"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={bn ? 'মোবাইল নম্বর (01XXXXXXXXX) *' : 'Phone (01XXXXXXXXX) *'}
                  className={inp}
                />
              </div>

              <input
                name="email"
                type="email"
                inputMode="email"
                maxLength={100}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  bn ? 'ইমেইল ঠিকানা (ঐচ্ছিক, ইনভয়েসের জন্য)' : 'Email Address (Optional)'
                }
                className={inp}
              />

              <textarea
                name="address"
                required
                minLength={5}
                maxLength={300}
                rows={2}
                autoComplete="street-address"
                value={address}
                onChange={(e) => handleAddressChange(e.target.value)}
                placeholder={bn ? 'বাসা/রোড নং, এলাকা ও জেলার নাম *' : 'Full Delivery Address *'}
                className={inp}
              />

              <div className="grid gap-3.5 sm:grid-cols-2">
                <select
                  name="zone"
                  value={zone}
                  onChange={(e) => setZone(e.target.value as 'dhaka' | 'outside')}
                  className={`${inp} bg-white dark:bg-stone-950`}
                >
                  <option value="dhaka">
                    {bn
                      ? `ডেলিভারি এলাকা: ঢাকার ভেতরে (${money(dhakaFee)})`
                      : `Delivery Zone: Inside Dhaka (${money(dhakaFee)})`}
                  </option>
                  <option value="outside">
                    {bn
                      ? `ডেলিভারি এলাকা: ঢাকার বাইরে (${money(outsideFee)})`
                      : `Delivery Zone: Outside Dhaka (${money(outsideFee)})`}
                  </option>
                </select>

                <input
                  name="note"
                  maxLength={140}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    bn ? 'ডেলিভারি নোট (ঐচ্ছিক, যেমন: বিকাল ৫টার পর)' : 'Delivery Note (Optional)'
                  }
                  className={inp}
                />
              </div>

              {/* ধাপ ৩: পেমেন্ট মেথড সিলেকশন */}
              <h2 className="mt-3 text-xs font-bold uppercase tracking-[0.2em] text-stone-800 dark:text-stone-200">
                {bn ? '৩. পেমেন্ট মাধ্যম নির্বাচন করুন' : '3. SELECT PAYMENT METHOD'}
              </h2>

              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                <button
                  type="button"
                  onClick={() => setPay('cod')}
                  className={`border p-3 text-center transition sm:p-3.5 ${
                    pay === 'cod'
                      ? 'border-stone-950 bg-stone-950 text-amber-300 dark:border-amber-400 dark:bg-amber-400 dark:text-stone-950'
                      : 'border-stone-300 hover:border-amber-500 dark:border-stone-700'
                  }`}
                >
                  <span className="block text-base">💵</span>
                  <span className="mt-1 block text-[11px] font-bold sm:text-xs">
                    {bn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPay('bkash')}
                  className={`border p-3 text-center transition sm:p-3.5 ${
                    pay === 'bkash'
                      ? 'border-[#e2136e] bg-[#e2136e] text-white'
                      : 'border-stone-300 hover:border-[#e2136e] dark:border-stone-700'
                  }`}
                >
                  <span className="block text-sm font-black sm:text-base">bKash</span>
                  <span className="mt-1 block text-[10px] opacity-90 sm:text-[11px]">
                    {bn ? 'বিকাশ সেন্ড মানি' : 'Send Money'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPay('nagad')}
                  className={`border p-3 text-center transition sm:p-3.5 ${
                    pay === 'nagad'
                      ? 'border-[#f6921e] bg-[#f6921e] text-white'
                      : 'border-stone-300 hover:border-[#f6921e] dark:border-stone-700'
                  }`}
                >
                  <span className="block text-sm font-black sm:text-base">Nagad</span>
                  <span className="mt-1 block text-[10px] opacity-90 sm:text-[11px]">
                    {bn ? 'নগদ সেন্ড মানি' : 'Send Money'}
                  </span>
                </button>
              </div>

              {/* bKash / Nagad পেমেন্ট নির্দেশনা ও TrxID বক্স */}
              {pay !== 'cod' && (
                <div
                  className={`border p-4 text-xs ${
                    pay === 'bkash'
                      ? 'border-[#e2136e]/40 bg-[#e2136e]/5'
                      : 'border-[#f6921e]/40 bg-[#f6921e]/5'
                  }`}
                >
                  <p className="font-semibold text-stone-900 dark:text-stone-100">
                    {bn
                      ? `নিচের ${pay === 'bkash' ? 'বিকাশ (bKash)' : 'নগদ (Nagad)'} পার্সোনাল নম্বরে মোট ${money(grandTotal)} টাকা "Send Money" করুন:`
                      : `Please "Send Money" ${money(grandTotal)} to this ${pay === 'bkash' ? 'bKash' : 'Nagad'} Personal number:`}
                  </p>

                  <div className="my-3 flex items-center justify-between border border-stone-300 bg-white px-3.5 py-2.5 dark:border-stone-700 dark:bg-stone-900">
                    <span className="text-base font-bold tracking-wider text-stone-950 dark:text-white">
                      {merchantNo}
                    </span>
                    <button
                      type="button"
                      data-compact="true"
                      onClick={() => copyText(merchantNo, 'পেমেন্ট নম্বর', 'Payment number')}
                      className="bg-stone-900 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white transition hover:bg-amber-500 dark:bg-stone-100 dark:text-stone-900"
                    >
                      {bn ? 'কপি নম্বর' : 'COPY'}
                    </button>
                  </div>

                  <label className="mb-1.5 block font-semibold text-stone-700 dark:text-stone-300">
                    {bn
                      ? 'টাকা পাঠানোর পর Transaction ID (TrxID) লিখুন *'
                      : 'Enter Transaction ID (TrxID) after sending *'}
                  </label>
                  <input
                    name="trx"
                    required
                    pattern="[A-Za-z0-9]{8,12}"
                    value={trx}
                    onChange={(e) => setTrx(e.target.value.toUpperCase())}
                    placeholder={bn ? 'যেমন: BGH7X92K1P' : 'e.g. BGH7X92K1P'}
                    className={`${inp} bg-white uppercase dark:bg-stone-900`}
                  />
                </div>
              )}

              {err && (
                <p role="alert" className="text-xs font-medium text-red-500">
                  {err}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="mt-2 hidden min-h-12 w-full bg-stone-950 py-4 text-xs font-bold uppercase tracking-[0.22em] text-amber-300 transition hover:brightness-125 disabled:opacity-50 dark:bg-amber-400 dark:text-stone-950 lg:block"
              >
                {busy
                  ? bn
                    ? 'অর্ডার প্রসেস হচ্ছে...'
                    : 'PROCESSING ORDER...'
                  : bn
                    ? `অর্ডার কনফার্ম করুন (${money(grandTotal)})`
                    : `CONFIRM ORDER (${money(grandTotal)})`}
              </button>
            </form>
          </div>

          {/* ডান কলাম (৫ কলাম): স্টিকি বিলিং সামারি ও কুপন */}
          <div className="lg:col-span-5">
            <div className="border border-stone-200 bg-stone-50 p-5 dark:border-stone-800 dark:bg-stone-900/60 sm:p-6 lg:sticky lg:top-24">
              <h2 className="border-b border-stone-200 pb-3 text-xs font-bold uppercase tracking-[0.2em] text-stone-900 dark:border-stone-800 dark:text-stone-100">
                {bn ? 'বিলিং সামারি' : 'ORDER SUMMARY'}
              </h2>

              <div className="my-4 space-y-2.5 text-xs">
                {lines.map((l) => (
                  <div
                    key={l.k}
                    className="flex justify-between gap-2 text-stone-600 dark:text-stone-400"
                  >
                    <span className="truncate">
                      {bn ? l.p.nameBn : l.p.name} {l.size ? `(${l.size})` : ''} × {l.qty}
                    </span>
                    <span className="shrink-0 font-semibold text-stone-900 dark:text-stone-200">
                      {money(l.p.price * l.qty)}
                    </span>
                  </div>
                ))}
              </div>

              {/* কুপন কোড */}
              <div className="my-4 flex gap-2 border-t border-stone-200 pt-4 dark:border-stone-800">
                <input
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    if (!e.target.value.trim()) {
                      setDisc(0);
                      setAppliedCode('');
                    }
                  }}
                  placeholder={bn ? 'প্রোমো / কুপন কোড' : 'Promo / Coupon Code'}
                  className="min-h-10 w-full border border-stone-300 bg-white px-3 py-2 text-xs uppercase outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
                />
                <button
                  type="button"
                  data-compact="true"
                  disabled={checkingCoupon}
                  onClick={applyCoupon}
                  className="min-h-10 shrink-0 border border-stone-900 px-4 py-2 text-xs font-bold uppercase tracking-wider transition hover:bg-stone-900 hover:text-white disabled:opacity-50 dark:border-stone-100 dark:hover:bg-stone-100 dark:hover:text-stone-900"
                >
                  {checkingCoupon ? '...' : bn ? 'প্রয়োগ' : 'APPLY'}
                </button>
              </div>

              {/* হিসাবের সারসংক্ষেপ */}
              <div className="space-y-2.5 border-t border-stone-200 pt-4 text-xs dark:border-stone-800">
                <div className="flex justify-between text-stone-600 dark:text-stone-400">
                  <span>
                    {bn
                      ? `মোট পণ্য (${totalItems.toLocaleString('bn-BD')}টি)`
                      : `Subtotal (${totalItems} items)`}
                  </span>
                  <span>{money(sub)}</span>
                </div>
                <div className="flex justify-between text-stone-600 dark:text-stone-400">
                  <span>{bn ? 'ডেলিভারি চার্জ' : 'Shipping'}</span>
                  <span
                    className={
                      delivery === 0 ? 'font-bold text-emerald-600 dark:text-emerald-400' : ''
                    }
                  >
                    {delivery ? money(delivery) : bn ? 'ফ্রি' : 'FREE'}
                  </span>
                </div>
                {!!disc && (
                  <div className="flex justify-between font-medium text-emerald-600 dark:text-emerald-400">
                    <span>
                      {bn ? `কুপন ছাড় (${appliedCode})` : `Discount (${appliedCode})`}
                    </span>
                    <span>−{money(disc)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-stone-200 pt-3 text-base font-extrabold text-stone-950 dark:border-stone-800 dark:text-white">
                  <span>{bn ? 'সর্বমোট পরিশোধযোগ্য' : 'Total Payable'}</span>
                  <span className="text-amber-600 dark:text-amber-400">{money(grandTotal)}</span>
                </div>
              </div>

              <div className="mt-5 border-t border-stone-200 pt-4 text-[11px] text-stone-500 dark:border-stone-800">
                <p>
                  🔒{' '}
                  {bn
                    ? '১০০% নিরাপদ পেমেন্ট ও ভেরিফাইড ট্রানজ্যাকশন'
                    : '100% Secure Checkout & Verified Payment'}
                </p>
                <p className="mt-1">
                  🔄{' '}
                  {bn
                    ? `${exchangeDays.toLocaleString('bn-BD')} দিনের মধ্যে সহজ সাইজ/পণ্য এক্সচেঞ্জ`
                    : `${exchangeDays}-Day Hassle-Free Size & Product Exchange`}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* মোবাইল স্টিকি বটম চেকআউট বার */}
      {lines.length > 0 && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 px-3.5 py-2.5 shadow-2xl backdrop-blur-md dark:border-stone-800 dark:bg-stone-950/95 lg:hidden">
          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                {bn ? 'সর্বমোট' : 'TOTAL'} ·{' '}
                {delivery === 0 ? (bn ? 'ফ্রি ডেলিভারি' : 'FREE SHIP') : money(delivery)}
              </span>
              <span className="text-base font-extrabold text-stone-950 dark:text-amber-300">
                {money(grandTotal)}
              </span>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => formRef.current?.requestSubmit()}
              className="min-h-11 shrink-0 bg-stone-950 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-amber-300 transition hover:brightness-125 active:scale-95 disabled:opacity-50 dark:bg-amber-400 dark:text-stone-950"
            >
              {busy
                ? bn
                  ? 'প্রসেস হচ্ছে...'
                  : 'PROCESSING...'
                : bn
                  ? 'অর্ডার কনফার্ম →'
                  : 'CONFIRM ORDER →'}
            </button>
          </div>
        </div>
      )}

      {/* প্রিমিয়াম রিমুভ কনফার্মেশন মডাল */}
      {confirmLine && (
        <div
          onClick={() => setConfirmLine(null)}
          className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-4 backdrop-blur-xs transition-opacity"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal w-full max-w-md border border-stone-200 bg-white p-5 shadow-2xl dark:border-stone-800 dark:bg-stone-950 sm:p-6"
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3 dark:border-stone-800">
              <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-600 dark:text-amber-400">
                {brandName}
              </span>
              <button
                type="button"
                data-compact="true"
                onClick={() => setConfirmLine(null)}
                className="text-xs text-stone-400 transition hover:text-stone-900 dark:hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 flex items-center gap-4">
              <CartItemThumb p={confirmLine.p} bn={bn} small />
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  {bn ? 'পোশাকটি কি ব্যাগ থেকে সরাবেন?' : 'Remove this piece from your bag?'}
                </h3>
                <p className="mt-1 text-xs font-medium text-stone-700 dark:text-stone-300">
                  {bn ? confirmLine.p.nameBn : confirmLine.p.name}
                  {confirmLine.size ? ` (${confirmLine.size})` : ''}
                </p>
                <p className="mt-1 text-[11px] text-stone-500">
                  {bn
                    ? 'পরিমাণ ০ করলে এই আইটেমটি আপনার অর্ডার তালিকা থেকে বাদ পড়ে যাবে।'
                    : 'Reducing quantity to 0 will remove this item from your shopping bag.'}
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfirmLine(null)}
                className="border border-stone-300 py-2.5 text-xs font-bold uppercase tracking-widest transition hover:border-stone-950 dark:border-stone-700 dark:hover:border-white"
              >
                {bn ? 'না, রাখুন' : 'KEEP ITEM'}
              </button>
              <button
                type="button"
                onClick={() => vanishAndRemove(confirmLine)}
                className="bg-stone-950 py-2.5 text-xs font-bold uppercase tracking-widest text-white transition hover:bg-red-600 dark:bg-white dark:text-stone-950 dark:hover:bg-red-600 dark:hover:text-white"
              >
                {bn ? 'হ্যাঁ, সরিয়ে দিন' : 'YES, REMOVE'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}