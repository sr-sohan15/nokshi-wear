'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, MouseEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useWish } from '@/lib/wish';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/lib/toast';
import { Product, User, money } from '@/lib/types';
import { resolveProductPhoto } from '@/lib/winterDemo';
import ReviewDialog from './ReviewDialog';
import ProductCard from './ProductCard';
import HeartIcon from './HeartIcon';

function isUsableImageUrl(url?: string): boolean {
  if (!url) return false;
  if (url.includes('res.cloudinary.com/demo/')) return false;
  return url.startsWith('http') || url.startsWith('/');
}

type PayMethod = 'cod' | 'bkash' | 'nagad';
type Zone = 'dhaka' | 'outside';
type DrawerView = 'bag' | 'checkout';

type DynamicProduct = Product & {
  oldPrice?: number;
  compareAtPrice?: number;
  discount?: number;
  fabric?: string;
  fabricBn?: string;
  fit?: string;
  fitBn?: string;
};

type PayCfg = {
  bkash: string;
  nagad: string;
  dhaka: number;
  outside: number;
  freeAbove: number;
  exchangeDays: number;
};

type LiveStoreSettings = {
  insideDhakaFee?: number;
  outsideDhakaFee?: number;
  freeDeliveryAbove?: number;
  bkashNumber?: string;
  nagadNumber?: string;
  exchangeDays?: number;
};

type RatingsMap = Record<string, { avg: number; n: number }>;

const CATEGORY_LABELS: Record<Product['category'], { bn: string; en: string }> = {
  women: { bn: 'নারী কালেকশন', en: 'WOMEN' },
  men: { bn: 'পুরুষ কালেকশন', en: 'MEN' },
  kids: { bn: 'কিডস কালেকশন', en: 'KIDS' },
};

const MAX_QTY = 10;
const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;
const SAVED_CUSTOMER_KEY = 'nokshi_express_customer_v1';

export default function ProductView({
  p,
  related = [],
}: {
  p: DynamicProduct;
  related?: Product[];
}) {
  const { add } = useCart();
  const { w, toggle } = useWish();
  const { lang } = useI18n();
  const bn = lang === 'bn';

  const sized = !!p.sizes?.length;
  const inStockSizes = useMemo(
    () => (p.sizes ?? []).filter((s) => s.stock > 0),
    [p.sizes]
  );

  // একটিমাত্র সাইজ স্টকে থাকলে অটো-সিলেক্ট হবে
  const [size, setSize] = useState(() =>
    inStockSizes.length === 1 ? inStockSizes[0].s : ''
  );
  const [open, setOpen] = useState(false);
  const [main, setMain] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const [specTab, setSpecTab] = useState<'desc' | 'specs'>('desc');
  const [ratingInfo, setRatingInfo] = useState<{ avg: number; n: number } | null>(null);

  // স্লাইড-ওভার ড্রয়ার স্টেট ('bag' | 'checkout' | null)
  const [drawer, setDrawer] = useState<DrawerView | null>(null);
  const [qty, setQty] = useState(1);

  const lastDrawer = useRef<DrawerView>('bag');
  if (drawer) lastDrawer.current = drawer;
  const view: DrawerView = drawer ?? lastDrawer.current;

  // মোবাইলে স্টিকি বাই-বার
  const ctaRef = useRef<HTMLDivElement>(null);
  const [showSticky, setShowSticky] = useState(false);

  // এক্সপ্রেস চেকআউট স্টেট
  const [cfg, setCfg] = useState<PayCfg>({
    bkash: '01724247815',
    nagad: '01724247815',
    dhaka: 70,
    outside: 130,
    freeAbove: 3500,
    exchangeDays: 7,
  });
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [zone, setZone] = useState<Zone>('dhaka');
  const [pay, setPay] = useState<PayMethod>('cod');
  const [trx, setTrx] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [discountAmt, setDiscountAmt] = useState(0);
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [doneOrder, setDoneOrder] = useState<{ id: string; total: number } | null>(null);

  const wished = w.includes(p._id);
  const resolvedPrimary = resolveProductPhoto(p);
  const activeImg = isUsableImageUrl(main) ? main : resolvedPrimary;

  const gallery = useMemo(
    () =>
      Array.from(new Set([resolvedPrimary, ...(p.images ?? [])])).filter((u) =>
        isUsableImageUrl(u)
      ),
    [resolvedPrimary, p.images]
  );

  // ডিসকাউন্ট ও মূল দাম হিসাব
  const originalPrice =
    typeof p.compareAtPrice === 'number' && p.compareAtPrice > p.price
      ? p.compareAtPrice
      : typeof p.oldPrice === 'number' && p.oldPrice > p.price
        ? p.oldPrice
        : null;

  const discountPct =
    typeof p.discount === 'number' && p.discount > 0
      ? Math.round(p.discount)
      : originalPrice
        ? Math.round(((originalPrice - p.price) / originalPrice) * 100)
        : 0;

  const selectedSizeObj = sized ? p.sizes?.find((s) => s.s === size) : undefined;
  const maxStock = sized ? selectedSizeObj?.stock ?? p.stock : p.stock;
  const qtyLimit = Math.max(1, Math.min(MAX_QTY, maxStock));
  const lowStock = maxStock > 0 && maxStock <= 4;

  const productCode = p._id ? p._id.slice(-8).toUpperCase() : 'NK-EDIT';
  const categoryLabel = CATEGORY_LABELS[p.category]
    ? bn
      ? CATEGORY_LABELS[p.category].bn
      : CATEGORY_LABELS[p.category].en
    : String(p.category).toUpperCase();

  // প্রোডাক্ট পরিবর্তন হলে রিসেট
  useEffect(() => {
    const validSizes = (p.sizes ?? []).filter((s) => s.stock > 0);
    setSize(validSizes.length === 1 ? validSizes[0].s : '');
    setMain('');
    setImgFailed(false);
    setQty(1);
    setDrawer(null);
    setDoneOrder(null);
    setErr('');
    setAppliedCoupon('');
    setDiscountAmt(0);
    setCouponCode('');
  }, [p._id, p.sizes]);

  // লাইভ সেটিংস, রেটিং এবং সেভ করা কাস্টমার তথ্য লোড
  useEffect(() => {
    let alive = true;
    Promise.all([
      api<PayCfg>('/orders/config').catch(() => null),
      api<LiveStoreSettings>('/settings').catch(() => null),
      api<RatingsMap>('/reviews/ratings').catch(() => null),
      api<{ user: User | null }>('/auth/me').catch(() => null),
    ]).then(([orderCfg, liveSettings, ratings, authRes]) => {
      if (!alive) return;
      setCfg((prev) => ({
        bkash: liveSettings?.bkashNumber || orderCfg?.bkash || prev.bkash,
        nagad: liveSettings?.nagadNumber || orderCfg?.nagad || prev.nagad,
        dhaka: liveSettings?.insideDhakaFee ?? orderCfg?.dhaka ?? prev.dhaka,
        outside: liveSettings?.outsideDhakaFee ?? orderCfg?.outside ?? prev.outside,
        freeAbove: liveSettings?.freeDeliveryAbove ?? orderCfg?.freeAbove ?? prev.freeAbove,
        exchangeDays: liveSettings?.exchangeDays ?? prev.exchangeDays,
      }));

      if (ratings && ratings[p._id]) {
        setRatingInfo(ratings[p._id]);
      }

      // সেভ করা কাস্টমার তথ্য ও লগইন ইউজার অটো-ফিল
      try {
        const rawSaved = localStorage.getItem(SAVED_CUSTOMER_KEY);
        const saved = rawSaved
          ? (JSON.parse(rawSaved) as {
              name?: string;
              phone?: string;
              address?: string;
              zone?: Zone;
            })
          : {};
        setName((prev) => prev || authRes?.user?.name || saved.name || '');
        setPhone((prev) => prev || saved.phone || '');
        setAddress((prev) => prev || saved.address || '');
        if (saved.zone === 'dhaka' || saved.zone === 'outside') {
          setZone(saved.zone);
        }
      } catch {
        if (authRes?.user?.name) setName((prev) => prev || authRes.user!.name);
      }
    });

    return () => {
      alive = false;
    };
  }, [p._id]);

  useEffect(() => {
    setQty((q) => Math.min(q, qtyLimit));
  }, [qtyLimit]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawer(null);
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [drawer]);

  useEffect(() => {
    const el = ctaRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setShowSticky(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function onZoomMove(e: MouseEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--zx', `${((e.clientX - r.left) / r.width) * 100}%`);
    e.currentTarget.style.setProperty('--zy', `${((e.clientY - r.top) / r.height) * 100}%`);
  }

  function resetCoupon() {
    setAppliedCoupon('');
    setDiscountAmt(0);
  }

  function ensureSize(): boolean {
    if (sized && !size) {
      toast(bn ? 'আগে সাইজ বেছে নিন' : 'Please choose a size');
      return false;
    }
    return true;
  }

  function handleAddToBag() {
    if (!ensureSize()) return;
    add(p._id, size || undefined);
    setDrawer('bag');
  }

  function handleExpressBuy() {
    if (!ensureSize()) return;
    setQty(1);
    setErr('');
    setDoneOrder(null);
    resetCoupon();
    setCouponCode('');
    setDrawer('checkout');
  }

  async function handleShareProduct() {
    const shareUrl = window.location.href;
    const shareTitle = bn ? p.nameBn : p.name;
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        toast(bn ? 'প্রোডাক্ট লিংক কপি হয়েছে ✓' : 'Product link copied ✓');
      }
    } catch {}
  }

  const subtotal = p.price * qty;
  const delivery = subtotal >= cfg.freeAbove ? 0 : zone === 'dhaka' ? cfg.dhaka : cfg.outside;
  const grandTotal = Math.max(0, subtotal - discountAmt + delivery);
  const merchantNo = pay === 'bkash' ? cfg.bkash : cfg.nagad;

  // ফ্রি ডেলিভারি প্রোগ্রেস ক্যালকুলেশন
  const remainingForFreeDelivery = Math.max(0, cfg.freeAbove - subtotal);
  const freeDeliveryPct = Math.min(100, Math.round((subtotal / Math.max(1, cfg.freeAbove)) * 100));

  async function handleApplyCoupon() {
    const code = couponCode.trim().toUpperCase();
    if (!code) return;
    setCouponBusy(true);
    setErr('');
    try {
      const res = await api<{ discount: number; code?: string }>('/coupons/apply', {
        method: 'POST',
        body: JSON.stringify({ code, total: subtotal }),
      });
      setDiscountAmt(res.discount || 0);
      setAppliedCoupon(res.code || code);
      toast(bn ? `কুপন "${code}" যুক্ত হয়েছে ✓` : `Coupon "${code}" applied ✓`);
    } catch (e: unknown) {
      resetCoupon();
      setErr(e instanceof Error ? e.message : bn ? 'অকার্যকর কুপন কোড' : 'Invalid coupon code');
    } finally {
      setCouponBusy(false);
    }
  }

  async function submitExpressOrder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setErr('');
    if (name.trim().length < 2) {
      setErr(bn ? 'আপনার নাম লিখুন' : 'Enter your name');
      return;
    }
    if (!/^01[3-9]\d{8}$/.test(phone.trim())) {
      setErr(bn ? 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (01...)' : 'Enter a valid 11-digit phone number');
      return;
    }
    if (address.trim().length < 5) {
      setErr(bn ? 'সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন' : 'Enter full delivery address');
      return;
    }
    if (pay !== 'cod' && !/^[A-Za-z0-9]{8,12}$/.test(trx.trim())) {
      setErr(
        bn
          ? 'সঠিক ৮-১২ অক্ষরের Transaction ID (TrxID) দিন'
          : 'Enter valid 8-12 character Transaction ID'
      );
      return;
    }

    setBusy(true);
    try {
      const res = await api<{ id: string; total: number }>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: [
            {
              id: p._id,
              name: p.name,
              nameBn: p.nameBn,
              price: p.price,
              img: activeImg,
              qty,
              size: size || undefined,
            },
          ],
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          zone,
          pay,
          trx: pay === 'cod' ? undefined : trx.trim().toUpperCase(),
          coupon: appliedCoupon || undefined,
        }),
      });

      // পরবর্তী অর্ডারের জন্য কাস্টমার তথ্য সেভ রাখা
      try {
        localStorage.setItem(
          SAVED_CUSTOMER_KEY,
          JSON.stringify({
            name: name.trim(),
            phone: phone.trim(),
            address: address.trim(),
            zone,
          })
        );
      } catch {}

      setDoneOrder(res);
      toast(bn ? 'অর্ডার সফলভাবে সম্পন্ন হয়েছে ✓' : 'Order placed successfully ✓');
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : bn ? 'অর্ডার ব্যর্থ হয়েছে' : 'Order failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-[5%] sm:py-10">
      {/* মিনিমাল ব্রেডক্রাম্ব */}
      <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-[11px] uppercase tracking-wider text-stone-500 sm:mb-6 sm:gap-2 sm:text-xs sm:tracking-widest">
        <Link href="/" className="shrink-0 transition hover:text-gold">
          {bn ? 'হোম' : 'HOME'}
        </Link>
        <span>/</span>
        <Link href={`/?cat=${p.category}#collection`} className="shrink-0 transition hover:text-gold">
          {categoryLabel}
        </Link>
        <span>/</span>
        <span className="truncate text-stone-900 dark:text-stone-200">{bn ? p.nameBn : p.name}</span>
      </nav>

      <div className="grid gap-7 sm:gap-10 lg:grid-cols-12">
        {/* বামপাশের এডিটোরিয়াল ইমেজ গ্যালারি */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_EDITORIAL }}
          className="flex min-w-0 flex-col-reverse gap-3 sm:flex-row sm:gap-4 lg:col-span-7"
        >
          {gallery.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1 sm:flex-col sm:overflow-visible sm:pb-0">
              {gallery.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setMain(u);
                    setImgFailed(false);
                  }}
                  aria-label={bn ? 'ছবি' : 'Image'}
                  className={`h-16 w-14 shrink-0 overflow-hidden rounded-none border transition active:scale-95 sm:h-20 sm:w-16 ${
                    activeImg === u
                      ? 'border-gold ring-1 ring-gold'
                      : 'border-stone-200 opacity-70 hover:opacity-100 dark:border-stone-800'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt="" className="h-full w-full object-cover object-top" />
                </button>
              ))}
            </div>
          )}

          <div
            onMouseMove={onZoomMove}
            className="group/zoom relative aspect-[3/4] w-full overflow-hidden rounded-none bg-stone-100 dark:bg-stone-900 md:cursor-zoom-in"
            style={{
              background: imgFailed
                ? `linear-gradient(135deg,${p.color || '#78350f'},#1c1917)`
                : undefined,
            }}
          >
            <div className="absolute left-3 top-3 z-10 flex flex-col items-start gap-1.5 sm:left-4 sm:top-4">
              <span className="bg-white/90 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.2em] text-stone-950 backdrop-blur-xs dark:bg-stone-900/90 dark:text-stone-100 sm:px-3 sm:text-[10px] sm:tracking-[0.25em]">
                {bn ? 'নকশি এক্সক্লুসিভ' : 'NOKSHI ATELIER'}
              </span>
              {discountPct > 0 && (
                <span className="bg-amber-600 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                  -{bn ? discountPct.toLocaleString('bn-BD') : discountPct}% OFF
                </span>
              )}
            </div>

            {!imgFailed ? (
              <motion.img
                key={activeImg}
                initial={{ opacity: 0.5 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
                src={activeImg}
                alt={bn ? p.nameBn : p.name}
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover object-top transition-transform duration-300 ease-out [transform-origin:var(--zx,50%)_var(--zy,50%)] md:group-hover/zoom:scale-[1.8]"
              />
            ) : (
              <div className="grid h-full w-full place-items-center text-6xl text-white/50">✦</div>
            )}
          </div>
        </motion.div>

        {/* ডানপাশের প্রোডাক্ট ডিটেইলস ও অ্যাকশন */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.06, ease: EASE_EDITORIAL }}
          className="flex min-w-0 flex-col justify-start lg:col-span-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold sm:text-xs sm:tracking-[0.25em]">
              {bn ? 'সিগনেচার কালেকশন' : 'SIGNATURE COLLECTION'}
            </p>
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-stone-400">
                {bn ? 'কোড' : 'CODE'}: #{productCode}
              </span>
              <button
                type="button"
                onClick={handleShareProduct}
                title={bn ? 'লিংক শেয়ার করুন' : 'Share link'}
                aria-label={bn ? 'শেয়ার' : 'Share'}
                className="border border-stone-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-stone-600 transition hover:border-gold hover:text-gold active:scale-95 dark:border-stone-800 dark:text-stone-300"
              >
                {bn ? 'শেয়ার ↗' : 'SHARE ↗'}
              </button>
            </div>
          </div>

          <h1 className="mt-1.5 break-words text-2xl font-bold leading-snug tracking-wide text-stone-900 dark:text-stone-100 sm:mt-2 sm:text-4xl">
            {bn ? p.nameBn : p.name}
          </h1>

          {/* রেটিং সামারি ব্যাজ */}
          {ratingInfo && ratingInfo.n > 0 && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="mt-2 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-amber-600 transition hover:underline dark:text-amber-400"
            >
              <span>★ {ratingInfo.avg}</span>
              <span className="text-stone-500 dark:text-stone-400">
                ({bn ? `${ratingInfo.n.toLocaleString('bn-BD')}টি রিভিউ` : `${ratingInfo.n} reviews`})
              </span>
            </button>
          )}

          <div className="mt-3.5 flex flex-wrap items-baseline gap-2.5 border-b border-stone-200 pb-4 dark:border-stone-800 sm:mt-4 sm:gap-3 sm:pb-5">
            <span className="text-xl font-bold text-stone-950 dark:text-white sm:text-2xl">
              {money(p.price)}
            </span>
            {originalPrice && (
              <span className="text-sm text-stone-400 line-through">{money(originalPrice)}</span>
            )}
            <span className="text-xs text-stone-500">
              {bn ? '(ভ্যাট অন্তর্ভুক্ত)' : '(Incl. VAT)'}
            </span>
            {lowStock && (
              <span className="ml-auto bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                {bn
                  ? `⚡ মাত্র ${maxStock.toLocaleString('bn-BD')}টি স্টকে আছে`
                  : `⚡ Only ${maxStock} left in stock`}
              </span>
            )}
          </div>

          <p className="mt-4 text-xs leading-relaxed text-stone-600 dark:text-stone-400 sm:mt-5 sm:text-sm">
            {bn ? p.info : p.infoEn || p.info}
          </p>

          {/* সাইজ সিলেকশন */}
          {sized && (
            <div className="mt-6 sm:mt-7">
              <div className="mb-2.5 flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider sm:text-xs sm:tracking-widest">
                <span className="font-semibold text-stone-800 dark:text-stone-200">
                  {bn ? 'সাইজ নির্বাচন করুন' : 'SELECT SIZE'}
                  {selectedSizeObj && (
                    <span className="ml-2 font-normal normal-case text-stone-400">
                      ({bn
                        ? `${selectedSizeObj.stock.toLocaleString('bn-BD')}টি স্টকে`
                        : `${selectedSizeObj.stock} available`})
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  className="shrink-0 text-gold underline-offset-4 hover:underline"
                >
                  {bn ? 'সাইজ গাইড' : 'SIZE GUIDE'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2 sm:gap-2.5">
                {p.sizes?.map((s) => (
                  <button
                    key={s.s}
                    type="button"
                    disabled={!s.stock}
                    onClick={() => setSize(s.s)}
                    aria-pressed={size === s.s}
                    className={`min-h-11 min-w-12 rounded-none border px-3.5 py-2 text-xs font-bold tracking-wider transition active:scale-95 disabled:line-through disabled:opacity-35 sm:min-w-14 sm:px-4 sm:py-2.5 ${
                      size === s.s
                        ? 'border-stone-950 bg-stone-950 text-white dark:border-white dark:bg-white dark:text-stone-950'
                        : 'border-stone-300 hover:border-gold dark:border-stone-700'
                    }`}
                  >
                    {s.s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ডুয়াল অ্যাকশন বাটন: এখনই কিনুন (Express) + ব্যাগে যোগ করুন */}
          <div ref={ctaRef} className="mt-6 grid gap-2.5 sm:mt-8 sm:gap-3">
            <button
              type="button"
              disabled={!p.stock}
              onClick={handleExpressBuy}
              className="min-h-12 w-full rounded-none bg-gold px-4 py-3.5 text-[11px] font-bold uppercase tracking-[0.18em] text-stone-950 shadow-xs transition hover:bg-stone-950 hover:text-white active:scale-[0.97] disabled:opacity-40 dark:hover:bg-white dark:hover:text-stone-950 sm:py-4 sm:text-xs sm:tracking-[0.22em]"
            >
              {p.stock
                ? bn
                  ? '⚡ এখনই কিনুন (১ ক্লিকে অর্ডার)'
                  : '⚡ BUY NOW — EXPRESS ORDER'
                : bn
                  ? 'স্টক নেই'
                  : 'OUT OF STOCK'}
            </button>

            <div className="flex gap-2.5 sm:gap-3">
              <button
                type="button"
                disabled={!p.stock}
                onClick={handleAddToBag}
                className="min-h-11 flex-1 rounded-none border border-stone-950 bg-stone-950 px-3 py-3 text-[11px] font-bold uppercase tracking-[0.16em] text-white transition hover:border-gold hover:bg-transparent hover:text-stone-950 active:scale-[0.97] disabled:opacity-40 dark:border-white dark:bg-white dark:text-stone-950 dark:hover:border-gold dark:hover:bg-transparent dark:hover:text-white sm:py-3.5 sm:text-xs sm:tracking-[0.2em]"
              >
                {bn ? 'ব্যাগে যোগ করুন' : 'ADD TO BAG'}
              </button>

              <button
                type="button"
                onClick={() => toggle(p._id)}
                aria-label={bn ? 'উইশলিস্ট' : 'Wishlist'}
                aria-pressed={wished}
                className="grid min-h-11 w-12 shrink-0 place-items-center rounded-none border border-stone-300 transition hover:border-gold active:scale-90 dark:border-stone-700 sm:w-13"
              >
                <HeartIcon
                  filled={wished}
                  className={`h-5 w-5 transition-colors duration-300 ${
                    wished ? 'text-red-600' : 'text-stone-800 dark:text-stone-200'
                  }`}
                />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-2.5 min-h-11 rounded-none border border-stone-300 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition hover:border-gold hover:text-gold active:scale-[0.98] dark:border-stone-700 sm:mt-3 sm:py-3 sm:text-xs sm:tracking-[0.18em]"
          >
            {bn ? '⭐ কাস্টমার রিভিউ ও সাইজ গাইড' : '⭐ REVIEWS & SIZE GUIDE'}
          </button>

          {/* ব্র্যান্ড অ্যাসিউরেন্স বক্স */}
          <div className="mt-6 grid gap-2.5 border-t border-stone-200 pt-4 text-xs text-stone-600 dark:border-stone-800 dark:text-stone-400 sm:mt-7 sm:pt-5">
            <div className="flex items-start gap-2.5">
              <span className="shrink-0">🚚</span>
              <span>
                {bn
                  ? `ঢাকায় ৳${cfg.dhaka} · ঢাকার বাইরে ৳${cfg.outside} (৳${cfg.freeAbove.toLocaleString('bn-BD')}+ অর্ডারে ফ্রি ডেলিভারি)`
                  : `Dhaka ৳${cfg.dhaka} · Outside ৳${cfg.outside} (Free delivery over ৳${cfg.freeAbove.toLocaleString('en-US')})`}
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="shrink-0">🔄</span>
              <span>
                {bn
                  ? `${cfg.exchangeDays.toLocaleString('bn-BD')} দিনের মধ্যে সহজ এক্সচেঞ্জ সুবিধা`
                  : `${cfg.exchangeDays}-day easy exchange policy`}
              </span>
            </div>
          </div>

          {!!p.tags?.length && (
            <div className="mt-5 flex flex-wrap gap-2">
              {p.tags.map((tag) => (
                <Link
                  key={tag}
                  href={`/?q=${encodeURIComponent(tag)}#collection`}
                  className="rounded-none border border-stone-200 px-3 py-1 text-xs text-stone-600 transition hover:border-gold hover:text-gold dark:border-stone-800 dark:text-stone-400"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}
        </motion.div>
      </div>

      {/* Product Description & Specifications সেকশন */}
      <div className="mt-12 border-t border-stone-200 pt-8 dark:border-stone-800 sm:mt-16 sm:pt-10">
        <div className="flex flex-wrap gap-6 border-b border-stone-200 dark:border-stone-800">
          <button
            type="button"
            onClick={() => setSpecTab('desc')}
            className={`relative min-h-10 pb-2.5 text-xs font-bold uppercase tracking-[0.18em] transition ${
              specTab === 'desc'
                ? 'text-stone-950 dark:text-white'
                : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            {bn ? 'পণ্যের বিবরণ' : 'PRODUCT DESCRIPTION'}
            {specTab === 'desc' && (
              <motion.span
                layoutId="nokshi-spec-tab"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-gold"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSpecTab('specs')}
            className={`relative min-h-10 pb-2.5 text-xs font-bold uppercase tracking-[0.18em] transition ${
              specTab === 'specs'
                ? 'text-stone-950 dark:text-white'
                : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            {bn ? 'স্পেসিফিকেশন' : 'SPECIFICATIONS'}
            {specTab === 'specs' && (
              <motion.span
                layoutId="nokshi-spec-tab"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-gold"
              />
            )}
          </button>
        </div>

        <AnimatePresence mode="wait">
          {specTab === 'desc' ? (
            <motion.div
              key="desc"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="py-5 text-xs leading-relaxed text-stone-600 dark:text-stone-400 sm:py-6 sm:text-sm"
            >
              <p className="max-w-3xl">{bn ? p.info : p.infoEn || p.info}</p>
            </motion.div>
          ) : (
            <motion.div
              key="specs"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="max-w-2xl py-5 sm:py-6"
            >
              <dl className="divide-y divide-stone-200 border border-stone-200 text-xs dark:divide-stone-800 dark:border-stone-800 sm:text-sm">
                <div className="grid grid-cols-3 gap-2 px-4 py-2.5">
                  <dt className="font-semibold text-stone-500 dark:text-stone-400">
                    {bn ? 'প্রোডাক্ট কোড' : 'Product Code'}
                  </dt>
                  <dd className="col-span-2 font-mono font-semibold text-stone-900 dark:text-stone-100">
                    #{productCode}
                  </dd>
                </div>
                <div className="grid grid-cols-3 gap-2 px-4 py-2.5">
                  <dt className="font-semibold text-stone-500 dark:text-stone-400">
                    {bn ? 'ক্যাটাগরি' : 'Category'}
                  </dt>
                  <dd className="col-span-2 font-medium text-stone-900 dark:text-stone-100">
                    {categoryLabel}
                  </dd>
                </div>
                <div className="grid grid-cols-3 gap-2 px-4 py-2.5">
                  <dt className="font-semibold text-stone-500 dark:text-stone-400">
                    {bn ? 'স্টক অবস্থা' : 'Availability'}
                  </dt>
                  <dd className="col-span-2 font-medium text-stone-900 dark:text-stone-100">
                    {p.stock > 0
                      ? bn
                        ? `স্টকে আছে (${p.stock.toLocaleString('bn-BD')}টি)`
                        : `In Stock (${p.stock})`
                      : bn
                        ? 'স্টক শেষ'
                        : 'Sold Out'}
                  </dd>
                </div>
                {(p.fabric || p.fabricBn) && (
                  <div className="grid grid-cols-3 gap-2 px-4 py-2.5">
                    <dt className="font-semibold text-stone-500 dark:text-stone-400">
                      {bn ? 'ফ্যাব্রিক' : 'Fabric'}
                    </dt>
                    <dd className="col-span-2 font-medium text-stone-900 dark:text-stone-100">
                      {bn ? p.fabricBn || p.fabric : p.fabric || p.fabricBn}
                    </dd>
                  </div>
                )}
                {sized && (
                  <div className="grid grid-cols-3 gap-2 px-4 py-2.5">
                    <dt className="font-semibold text-stone-500 dark:text-stone-400">
                      {bn ? 'উপলব্ধ সাইজ' : 'Available Sizes'}
                    </dt>
                    <dd className="col-span-2 font-medium text-stone-900 dark:text-stone-100">
                      {p.sizes?.map((s) => s.s).join(', ')}
                    </dd>
                  </div>
                )}
                <div className="grid grid-cols-3 gap-2 px-4 py-2.5">
                  <dt className="font-semibold text-stone-500 dark:text-stone-400">
                    {bn ? 'কেয়ার নির্দেশনা' : 'Care'}
                  </dt>
                  <dd className="col-span-2 text-stone-700 dark:text-stone-300">
                    {bn
                      ? 'হালকা ডিটারজেন্টে আলাদাভাবে ধুয়ে ছায়ায় শুকান'
                      : 'Gentle wash separately, dry in shade'}
                  </dd>
                </div>
              </dl>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* SIMILAR PRODUCTS সেকশন */}
      {related.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.5, ease: EASE_EDITORIAL }}
          className="mt-12 border-t border-stone-200 pt-10 dark:border-stone-800 sm:mt-16 sm:pt-12"
        >
          <div className="mb-6 flex items-end justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-gold">
                {bn ? 'আরও পছন্দ হতে পারে' : 'YOU MAY ALSO LIKE'}
              </span>
              <h2 className="mt-1 text-xl font-bold tracking-wide text-stone-950 dark:text-white sm:text-2xl">
                {bn ? 'একই ধরনের পোশাক' : 'SIMILAR PRODUCTS'}
              </h2>
            </div>
            <Link
              href={`/?cat=${p.category}#collection`}
              className="text-xs font-bold uppercase tracking-widest text-stone-600 transition hover:text-gold dark:text-stone-400"
            >
              {bn ? 'সব দেখুন →' : 'VIEW ALL →'}
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-4 lg:gap-x-6">
            {related.map((item) => (
              <div key={item._id} className="min-w-0">
                <ProductCard p={item} />
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* মোবাইল স্টিকি বাই-বার */}
      <AnimatePresence>
        {showSticky && !drawer && p.stock > 0 && (
          <motion.div
            key="sticky-buy"
            initial={{ y: 90 }}
            animate={{ y: 0 }}
            exit={{ y: 90 }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-stone-200 bg-white/95 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] pl-3.5 pr-16 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] backdrop-blur-md dark:border-stone-800 dark:bg-stone-950/95 lg:hidden"
          >
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-stone-500 dark:text-stone-400">
                {bn ? p.nameBn : p.name}
              </p>
              <span className="text-sm font-bold text-stone-950 dark:text-gold">{money(p.price)}</span>
            </div>
            <button
              type="button"
              onClick={handleExpressBuy}
              className="ml-auto min-h-10 shrink-0 bg-gold px-4 text-[11px] font-bold uppercase tracking-[0.14em] text-stone-950 active:scale-[0.96]"
            >
              {bn ? '⚡ এখনই কিনুন' : '⚡ BUY NOW'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* স্লাইড-ওভার ড্রয়ার (Mini Bag Confirmation অথবা Express Checkout) */}
      <AnimatePresence>
        {drawer && (
          <motion.div
            key="product-drawer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
            onClick={() => setDrawer(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 320 }}
              className="flex h-[100dvh] w-full max-w-full flex-col overflow-y-auto rounded-none bg-white p-4 text-stone-900 shadow-2xl dark:bg-stone-950 dark:text-stone-100 sm:max-w-md sm:border-l sm:border-stone-200 sm:p-6 dark:sm:border-stone-800"
            >
              {/* ড্রয়ার হেডার */}
              <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-3.5 dark:border-stone-800 sm:pb-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-gold sm:tracking-[0.25em]">
                    {bn ? 'নকশি এটেলিয়ার' : 'NOKSHI ATELIER'}
                  </p>
                  <h2 className="mt-0.5 truncate text-base font-bold tracking-wide sm:text-lg">
                    {view === 'bag'
                      ? bn
                        ? 'ব্যাগে যোগ হয়েছে ✓'
                        : 'ADDED TO YOUR BAG ✓'
                      : bn
                        ? 'এক্সপ্রেস চেকআউট'
                        : 'EXPRESS CHECKOUT'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawer(null)}
                  aria-label={bn ? 'বন্ধ করুন' : 'Close'}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-none border border-stone-300 text-sm transition hover:border-gold hover:text-gold active:scale-95 dark:border-stone-700"
                >
                  ✕
                </button>
              </div>

              {/* ভিউ ১: মিনি-ব্যাগ কনফার্মেশন ড্রয়ার */}
              {view === 'bag' && (
                <motion.div
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25 }}
                  className="flex flex-1 flex-col justify-between pt-5 sm:pt-6"
                >
                  <div>
                    <div className="flex gap-3.5 rounded-none border border-stone-200 p-3.5 dark:border-stone-800 sm:gap-4 sm:p-4">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={activeImg}
                        alt={bn ? p.nameBn : p.name}
                        className="h-24 w-20 shrink-0 object-cover object-top"
                      />
                      <div className="flex min-w-0 flex-col justify-center">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gold">
                          {bn ? 'নির্বাচিত পণ্য' : 'SELECTED ITEM'}
                        </p>
                        <h3 className="mt-1 truncate text-sm font-semibold sm:text-base">
                          {bn ? p.nameBn : p.name}
                        </h3>
                        {size && (
                          <p className="mt-0.5 text-xs text-stone-500">
                            {bn ? `সাইজ: ${size}` : `Size: ${size}`}
                          </p>
                        )}
                        <p className="mt-1.5 text-sm font-bold">{money(p.price)}</p>
                      </div>
                    </div>

                    <p className="mt-4 text-xs leading-relaxed text-stone-500">
                      {bn
                        ? 'আপনি চাইলে এখনই এখান থেকে সরাসরি অর্ডার কনফার্ম করতে পারেন অথবা শপিং চালিয়ে যেতে পারেন।'
                        : 'Complete your order right here in seconds, or continue exploring our collection.'}
                    </p>
                  </div>

                  <div className="mt-6 grid gap-2.5 border-t border-stone-200 pt-4 dark:border-stone-800 sm:mt-8 sm:gap-3 sm:pt-5">
                    <button
                      type="button"
                      onClick={() => {
                        setQty(1);
                        setDoneOrder(null);
                        setErr('');
                        setDrawer('checkout');
                      }}
                      className="min-h-11 w-full rounded-none bg-gold py-3.5 text-xs font-bold uppercase tracking-[0.18em] text-stone-950 transition hover:bg-stone-950 hover:text-white active:scale-[0.98] dark:hover:bg-white dark:hover:text-stone-950 sm:tracking-[0.2em]"
                    >
                      {bn ? '⚡ এখনই অর্ডার কনফার্ম করুন' : '⚡ EXPRESS CHECKOUT NOW'}
                    </button>

                    <Link
                      href="/cart"
                      onClick={() => setDrawer(null)}
                      className="flex min-h-11 w-full items-center justify-center rounded-none border border-stone-950 py-3 text-center text-xs font-bold uppercase tracking-[0.16em] transition hover:border-gold hover:text-gold active:scale-[0.98] dark:border-white sm:tracking-[0.18em]"
                    >
                      {bn ? 'সম্পূর্ণ শপিং ব্যাগ দেখুন' : 'VIEW FULL BAG'}
                    </Link>

                    <button
                      type="button"
                      onClick={() => setDrawer(null)}
                      className="min-h-10 py-2 text-xs uppercase tracking-widest text-stone-500 transition hover:text-gold"
                    >
                      {bn ? '← কেনাকাটা চালিয়ে যান' : '← CONTINUE SHOPPING'}
                    </button>
                  </div>
                </motion.div>
              )}

              {/* ভিউ ২: স্লাইড-ওভার এক্সপ্রেস চেকআউট ফর্ম */}
              {view === 'checkout' && !doneOrder && (
                <motion.form
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25 }}
                  onSubmit={submitExpressOrder}
                  className="mt-4 flex flex-1 flex-col gap-3.5 sm:mt-5 sm:gap-4"
                >
                  {/* ফ্রি ডেলিভারি প্রোগ্রেস বার */}
                  <div className="border border-stone-200 bg-stone-50/70 px-3 py-2 text-[11px] dark:border-stone-800 dark:bg-stone-900/50">
                    <div className="flex items-center justify-between gap-2 font-medium">
                      <span>
                        {remainingForFreeDelivery === 0
                          ? bn
                            ? '🎉 অভিনন্দন! আপনি ফ্রি ডেলিভারি পেয়েছেন'
                            : '🎉 Congrats! You unlocked FREE delivery'
                          : bn
                            ? `ফ্রি ডেলিভারির জন্য আরও ${money(remainingForFreeDelivery)} যোগ করুন`
                            : `Add ${money(remainingForFreeDelivery)} more for FREE delivery`}
                      </span>
                      <span className="font-bold text-gold">{freeDeliveryPct}%</span>
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden bg-stone-200 dark:bg-stone-800">
                      <div
                        style={{ width: `${freeDeliveryPct}%` }}
                        className="h-full bg-gold transition-all duration-300"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2.5 rounded-none border border-stone-200 bg-stone-50 p-3 dark:border-stone-800 dark:bg-stone-900/60 sm:gap-3 sm:p-3.5">
                    <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={activeImg}
                        alt=""
                        className="h-16 w-14 shrink-0 object-cover object-top"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold sm:text-sm">
                          {bn ? p.nameBn : p.name}
                        </p>
                        <p className="text-[11px] text-stone-500 sm:text-xs">
                          {size ? `${bn ? 'সাইজ' : 'Size'}: ${size} · ` : ''}
                          {money(p.price)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center rounded-none border border-stone-300 dark:border-stone-700">
                      <button
                        type="button"
                        aria-label={bn ? 'কমান' : 'Decrease'}
                        disabled={qty <= 1}
                        onClick={() => {
                          setQty((q) => Math.max(1, q - 1));
                          resetCoupon();
                        }}
                        className="grid h-8 w-8 place-items-center text-sm font-bold hover:text-gold disabled:opacity-40"
                      >
                        −
                      </button>
                      <span className="px-2 text-xs font-bold">{qty}</span>
                      <button
                        type="button"
                        aria-label={bn ? 'বাড়ান' : 'Increase'}
                        disabled={qty >= qtyLimit}
                        onClick={() => {
                          setQty((q) => Math.min(qtyLimit, q + 1));
                          resetCoupon();
                        }}
                        className="grid h-8 w-8 place-items-center text-sm font-bold hover:text-gold disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* কাস্টমার তথ্য */}
                  <div className="grid gap-2.5 sm:gap-3">
                    <input
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={bn ? 'আপনার পূর্ণ নাম *' : 'Full Name *'}
                      className="min-h-11 w-full rounded-none border border-stone-300 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-gold dark:border-stone-700"
                    />
                    <input
                      required
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      maxLength={11}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                      placeholder={
                        bn ? 'মোবাইল নম্বর (017XXXXXXXX) *' : 'Mobile Number (017XXXXXXXX) *'
                      }
                      className="min-h-11 w-full rounded-none border border-stone-300 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-gold dark:border-stone-700"
                    />
                    <textarea
                      required
                      rows={2}
                      autoComplete="street-address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder={
                        bn ? 'বাসা নং, রোড, এলাকা ও জেলা *' : 'House, Road, Area & District *'
                      }
                      className="w-full rounded-none border border-stone-300 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-gold dark:border-stone-700"
                    />
                  </div>

                  {/* ডেলিভারি জোন */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setZone('dhaka')}
                      className={`min-h-10 rounded-none border px-2 py-2 text-[11px] font-semibold transition active:scale-[0.98] sm:text-xs ${
                        zone === 'dhaka'
                          ? 'border-stone-950 bg-stone-950 text-white dark:border-white dark:bg-white dark:text-stone-950'
                          : 'border-stone-300 dark:border-stone-700'
                      }`}
                    >
                      {bn ? `ঢাকার ভেতরে (৳${cfg.dhaka})` : `Inside Dhaka (৳${cfg.dhaka})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setZone('outside')}
                      className={`min-h-10 rounded-none border px-2 py-2 text-[11px] font-semibold transition active:scale-[0.98] sm:text-xs ${
                        zone === 'outside'
                          ? 'border-stone-950 bg-stone-950 text-white dark:border-white dark:bg-white dark:text-stone-950'
                          : 'border-stone-300 dark:border-stone-700'
                      }`}
                    >
                      {bn ? `ঢাকার বাইরে (৳${cfg.outside})` : `Outside Dhaka (৳${cfg.outside})`}
                    </button>
                  </div>

                  {/* প্রোমো / কুপন কোড */}
                  <div className="flex gap-2">
                    <input
                      value={couponCode}
                      onChange={(e) => {
                        setCouponCode(e.target.value);
                        if (appliedCoupon) resetCoupon();
                      }}
                      placeholder={bn ? 'প্রোমো কোড (যদি থাকে)' : 'Promo / Coupon Code'}
                      className="min-h-10 flex-1 rounded-none border border-stone-300 bg-transparent px-3 text-xs uppercase outline-none focus:border-gold dark:border-stone-700"
                    />
                    <button
                      type="button"
                      disabled={couponBusy || !couponCode.trim()}
                      onClick={handleApplyCoupon}
                      className="min-h-10 rounded-none border border-stone-950 px-3.5 text-[11px] font-bold uppercase tracking-wider transition hover:border-gold hover:text-gold active:scale-95 disabled:opacity-40 dark:border-white"
                    >
                      {couponBusy ? '...' : bn ? 'প্রয়োগ' : 'APPLY'}
                    </button>
                  </div>

                  {/* পেমেন্ট মেথড: COD / bKash / Nagad */}
                  <div>
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-stone-500">
                      {bn ? 'পেমেন্ট মাধ্যম নির্বাচন করুন' : 'PAYMENT METHOD'}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { k: 'cod', label: bn ? 'ক্যাশ অন' : 'COD' },
                          { k: 'bkash', label: 'bKash' },
                          { k: 'nagad', label: 'Nagad' },
                        ] as { k: PayMethod; label: string }[]
                      ).map((m) => (
                        <button
                          key={m.k}
                          type="button"
                          onClick={() => setPay(m.k)}
                          className={`min-h-10 rounded-none border py-2.5 text-xs font-bold uppercase tracking-wider transition active:scale-[0.97] ${
                            pay === m.k
                              ? 'border-gold bg-gold text-stone-950'
                              : 'border-stone-300 hover:border-gold dark:border-stone-700'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    {pay !== 'cod' && (
                      <div className="mt-3 rounded-none border border-gold/40 bg-gold/5 p-3 text-xs sm:p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>
                            {pay === 'bkash' ? 'bKash Personal:' : 'Nagad Personal:'}{' '}
                            <strong className="font-mono text-sm">{merchantNo}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(merchantNo);
                              toast(bn ? 'নম্বর কপি হয়েছে ✓' : 'Number copied ✓');
                            }}
                            className="rounded-none border border-gold px-2.5 py-1 text-[10px] font-bold uppercase text-gold active:scale-95"
                          >
                            {bn ? 'কপি' : 'COPY'}
                          </button>
                        </div>
                        <p className="mt-1.5 text-[11px] text-stone-500">
                          {bn
                            ? `উপরের নম্বরে ${money(grandTotal)} Send Money করে নিচে TrxID দিন:`
                            : `Send Money ${money(grandTotal)} to the number above & enter TrxID:`}
                        </p>
                        <input
                          required
                          value={trx}
                          onChange={(e) => setTrx(e.target.value)}
                          placeholder={
                            bn ? 'Transaction ID (যেমন: 9H7A6B5C4D)' : 'Transaction ID (TrxID)'
                          }
                          className="mt-2 min-h-10 w-full rounded-none border border-stone-300 bg-white px-3 py-2 font-mono text-xs uppercase outline-none focus:border-gold dark:border-stone-700 dark:bg-stone-900"
                        />
                      </div>
                    )}
                  </div>

                  {/* মোট হিসাব */}
                  <div className="border-t border-stone-200 pt-3 text-xs dark:border-stone-800">
                    <div className="flex justify-between text-stone-500">
                      <span>{bn ? 'পণ্যের মূল্য' : 'Subtotal'}</span>
                      <span>{money(subtotal)}</span>
                    </div>
                    {discountAmt > 0 && (
                      <div className="mt-1 flex justify-between text-emerald-600 dark:text-emerald-400">
                        <span>{bn ? `ছাড় (${appliedCoupon})` : `Discount (${appliedCoupon})`}</span>
                        <span>−{money(discountAmt)}</span>
                      </div>
                    )}
                    <div className="mt-1 flex justify-between text-stone-500">
                      <span>{bn ? 'ডেলিভারি চার্জ' : 'Delivery'}</span>
                      <span>{delivery === 0 ? (bn ? 'ফ্রি' : 'FREE') : money(delivery)}</span>
                    </div>
                    <div className="mt-2 flex justify-between border-t border-stone-200 pt-2 text-base font-bold dark:border-stone-800">
                      <span>{bn ? 'সর্বমোট' : 'Total'}</span>
                      <span className="text-gold">{money(grandTotal)}</span>
                    </div>
                  </div>

                  {err && (
                    <p role="alert" className="text-xs font-medium text-red-500">
                      {err}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="mt-auto min-h-12 w-full rounded-none bg-stone-950 py-3.5 text-xs font-bold uppercase tracking-[0.18em] text-white transition hover:bg-gold hover:text-stone-950 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-stone-950 dark:hover:bg-gold sm:tracking-[0.2em]"
                  >
                    {busy
                      ? bn
                        ? 'অর্ডার প্রসেস হচ্ছে...'
                        : 'PLACING ORDER...'
                      : bn
                        ? `অর্ডার কনফার্ম করুন (${money(grandTotal)})`
                        : `CONFIRM ORDER (${money(grandTotal)})`}
                  </button>
                </motion.form>
              )}

              {/* ভিউ ৩: ইনস্ট্যান্ট অর্ডার কনফার্মেশন */}
              {view === 'checkout' && doneOrder && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.35, ease: EASE_EDITORIAL }}
                  className="my-auto py-8 text-center sm:py-10"
                >
                  <div className="mx-auto grid h-16 w-16 place-items-center rounded-none border border-gold text-2xl text-gold">
                    ✓
                  </div>
                  <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.25em] text-gold">
                    {bn ? 'অর্ডার গৃহীত হয়েছে' : 'ORDER CONFIRMED'}
                  </p>
                  <h3 className="mt-2 text-xl font-bold sm:text-2xl">
                    {bn ? 'ধন্যবাদ আপনার অর্ডারের জন্য!' : 'Thank You For Your Order!'}
                  </h3>
                  <p className="mt-2 text-xs text-stone-500">
                    Order ID:{' '}
                    <span className="font-mono font-bold text-stone-800 dark:text-stone-200">
                      #{doneOrder.id.slice(-8).toUpperCase()}
                    </span>
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {bn ? 'মোট বিল:' : 'Total Amount:'} {money(doneOrder.total)}
                  </p>

                  <div className="mt-7 grid gap-2.5 sm:mt-8 sm:gap-3">
                    <Link
                      href="/orders"
                      onClick={() => setDrawer(null)}
                      className="flex min-h-11 w-full items-center justify-center rounded-none bg-stone-950 py-3.5 text-xs font-bold uppercase tracking-[0.18em] text-white transition hover:bg-gold hover:text-stone-950 dark:bg-white dark:text-stone-950 sm:tracking-[0.2em]"
                    >
                      {bn ? 'আমার অর্ডার ট্র্যাক করুন' : 'TRACK MY ORDER'}
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDrawer(null)}
                      className="min-h-11 rounded-none border border-stone-300 py-3 text-xs font-semibold uppercase tracking-widest transition hover:border-gold dark:border-stone-700"
                    >
                      {bn ? 'আরও কেনাকাটা করুন' : 'CONTINUE SHOPPING'}
                    </button>
                  </div>
                </motion.div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {open && <ReviewDialog p={p} onClose={() => setOpen(false)} />}
    </div>
  );
}