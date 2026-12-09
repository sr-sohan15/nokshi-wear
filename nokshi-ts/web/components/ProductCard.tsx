'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useCart } from '@/lib/cart';
import { useWish } from '@/lib/wish';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/lib/toast';
import { Product, money } from '@/lib/types';
import HeartIcon from './HeartIcon';

export const track = (c: string) => {
  const v: string[] = JSON.parse(localStorage.getItem('seen') ?? '[]').filter(
    (x: string) => x !== c
  );
  v.unshift(c);
  localStorage.setItem('seen', JSON.stringify(v.slice(0, 3)));
};

type DynamicProduct = Product & {
  oldPrice?: number;
  compareAtPrice?: number;
  discount?: number;
};

const PRODUCT_PHOTO_MAP: Record<string, string> = {
  // Women
  'Kashmiri Embroidered Winter Shawl':
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=85',
  'Velvet Border Pashmina Shawl':
    'https://images.unsplash.com/photo-1583391733956-6c78276477e2?auto=format&fit=crop&w=800&q=85',
  'Handloom Khadi Winter Kurti':
    'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=800&q=85',
  'Wool Blend Mock-Neck Top':
    'https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=800&q=85',
  'Artisanal Cardigan Sweater':
    'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=800&q=85',
  'Nokshi Kantha Winter Stole':
    'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=800&q=85',
  'Cozy Fleece Pullover Tunic':
    'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=85',
  'Maroon Jacquard Winter Shawl':
    'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=800&q=85',
  'Ribbed Turtleneck Knitwear':
    'https://images.unsplash.com/photo-1525507119028-ed4c629a60a3?auto=format&fit=crop&w=800&q=85',
  'Gold Zari Winter Wrap':
    'https://images.unsplash.com/photo-1551488831-00ddcb6c6bd3?auto=format&fit=crop&w=800&q=85',
  'Handloom Cotton Winter Co-ord':
    'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=800&q=85',
  'Plush Sherpa Winter Jacket':
    'https://images.unsplash.com/photo-1548624313-0396c75e4b1a?auto=format&fit=crop&w=800&q=85',
  'Embroidered Wool Poncho':
    'https://images.unsplash.com/photo-1512436991641-6745cdb1723f?auto=format&fit=crop&w=800&q=85',
  'Brushed Flannel Winter Shirt':
    'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=800&q=85',
  'Heritage Cable Knit Sweater':
    'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=800&q=85',
  'Silk-Wool Blend Winter Shawl':
    'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=800&q=85',
  'Quilted Winter Vest Women':
    'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=800&q=85',

  // Men
  'Heavy Khadi Winter Panjabi':
    'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=800&q=85',
  'Charcoal Wool Blend Panjabi':
    'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=85',
  'Plaid Flannel Overshirt':
    'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=85',
  'Olive Quilted Bomber Jacket':
    'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=800&q=85',
  'Crewneck Merino Blend Sweater':
    'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=85',
  'Heavy Fleece Hoodie Men':
    'https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?auto=format&fit=crop&w=800&q=85',
  'Embroidered Winter Kabli Set':
    'https://images.unsplash.com/photo-1516257984-b1b4d707412e?auto=format&fit=crop&w=800&q=85',
  'Puffer Hooded Winter Jacket':
    'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=800&q=85',
  'Corduroy Winter Overshirt':
    'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=800&q=85',
  "Men's Heritage Wool Shawl":
    'https://images.unsplash.com/photo-1520975954732-35dd22299614?auto=format&fit=crop&w=800&q=85',
  'Quarter-Zip Thermal Sweatshirt':
    'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?auto=format&fit=crop&w=800&q=85',
  'Brushed Twill Winter Chinos':
    'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=800&q=85',
  'Camel Wool Blend Overcoat':
    'https://images.unsplash.com/photo-1539533113208-f6df8cc8b543?auto=format&fit=crop&w=800&q=85',
  'Fleece Lined Denim Jacket':
    'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=85',
  'Artisanal Khadi Waistcoat':
    'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=85',
  'Waffle Knit Thermal Tee':
    'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=85',
  'Winter Fleece Jogger Pants':
    'https://images.unsplash.com/photo-1552902865-b72c031ac5ea?auto=format&fit=crop&w=800&q=85',
  'V-Neck Knit Pullover Men':
    'https://images.unsplash.com/photo-1614975059251-992f11792b9f?auto=format&fit=crop&w=800&q=85',

  // Kids
  'Kids Cozy Knit Sweater':
    'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=800&q=85',
  'Kids Hooded Fleece Jacket':
    'https://images.unsplash.com/photo-1503919545889-aef636e10ad4?auto=format&fit=crop&w=800&q=85',
  'Kids Button Cardigan Set':
    'https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=800&q=85',
  'Kids Winter Puffer Coat':
    'https://images.unsplash.com/photo-1514090458221-65bb69cf63e6?auto=format&fit=crop&w=800&q=85',
  'Kids Fleece Sweatshirt Set':
    'https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?auto=format&fit=crop&w=800&q=85',
  'Kids Wool Muffler & Beanie Set':
    'https://images.unsplash.com/photo-1522771930-78848d9293e8?auto=format&fit=crop&w=800&q=85',
  'Kids Festive Winter Panjabi':
    'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=800&q=85',
  'Kids Sherpa Zip Hoodie':
    'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=800&q=85',
  'Kids Cable Knit Pullover':
    'https://images.unsplash.com/photo-1471286174890-9c112ffca5b4?auto=format&fit=crop&w=800&q=85',
  'Kids Thermal Lounge Set':
    'https://images.unsplash.com/photo-1519457431-44ccd64a579b?auto=format&fit=crop&w=800&q=85',
};

const CATEGORY_FALLBACK_PHOTOS: Record<string, string[]> = {
  women: [
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=85',
    'https://images.unsplash.com/photo-1583391733956-6c78276477e2?auto=format&fit=crop&w=800&q=85',
    'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=800&q=85',
  ],
  men: [
    'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=800&q=85',
    'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=85',
    'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=85',
  ],
  kids: [
    'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=800&q=85',
    'https://images.unsplash.com/photo-1503919545889-aef636e10ad4?auto=format&fit=crop&w=800&q=85',
    'https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=800&q=85',
  ],
};

function isUsableCustomImage(url?: string): boolean {
  if (!url) return false;
  if (url.includes('res.cloudinary.com/demo/')) return false;
  return url.startsWith('http') || url.startsWith('/');
}

function getRealProductPhoto(p: Product): string {
  if (isUsableCustomImage(p.img)) return p.img!;
  if (PRODUCT_PHOTO_MAP[p.name]) return PRODUCT_PHOTO_MAP[p.name];
  const pool = CATEGORY_FALLBACK_PHOTOS[p.category] || CATEGORY_FALLBACK_PHOTOS.women;
  return pool[0];
}

function hexToRgba(hex: string | undefined, alpha: number): string {
  const clean = (hex || '#b45309').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(180, 83, 9, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function ProductCard({
  p,
  r,
}: {
  p: DynamicProduct;
  r?: { avg: number; n: number };
}) {
  const { add } = useCart();
  const { w, toggle } = useWish();
  const { t, lang } = useI18n();
  const [fallbackIdx, setFallbackIdx] = useState(0);
  const [heartPop, setHeartPop] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const bn = lang === 'bn';
  const sized = !!p.sizes?.length;
  const wished = w.includes(p._id);
  const isWinter = (p.tags ?? []).map((x) => x.toLowerCase()).includes('winter');
  const lowStock = p.stock > 0 && p.stock <= 4;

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

  const fallbackPool = CATEGORY_FALLBACK_PHOTOS[p.category] || CATEGORY_FALLBACK_PHOTOS.women;
  const primaryPhoto =
    fallbackIdx === 0
      ? getRealProductPhoto(p)
      : fallbackPool[(fallbackIdx - 1) % fallbackPool.length];

  const ambientShadow = hovered
    ? `0 18px 36px -14px ${hexToRgba(p.color, 0.34)}, 0 6px 16px -6px rgba(0, 0, 0, 0.14)`
    : '0 2px 10px -4px rgba(0, 0, 0, 0.06)';

  const btn =
    'relative overflow-hidden rounded-none border border-stone-900 bg-stone-900 px-2.5 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-all duration-300 hover:bg-gold hover:border-gold hover:text-stone-950 active:scale-[0.97] disabled:opacity-40 dark:border-stone-100 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-gold dark:hover:text-stone-950 dark:hover:border-gold sm:px-3.5 sm:py-2.5 sm:text-xs sm:tracking-[0.16em]';

  function triggerAddedFeedback() {
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1100);
  }

  function handleWish() {
    setHeartPop(true);
    toggle(p._id);
    setTimeout(() => setHeartPop(false), 320);
  }

  function handleQuickSizeAdd(sizeCode: string) {
    track(p.category);
    add(p._id, sizeCode);
    triggerAddedFeedback();
    toast(bn ? `${sizeCode} সাইজ ব্যাগে যোগ হয়েছে ✓` : `Size ${sizeCode} added to bag ✓`);
  }

  const visibleSizes = p.sizes?.slice(0, 3) ?? [];
  const extraSizeCount = Math.max(0, (p.sizes?.length ?? 0) - visibleSizes.length);

  return (
    <article
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ boxShadow: ambientShadow }}
      className="group relative flex h-full min-w-0 flex-col overflow-hidden border border-stone-200/80 bg-white transition-all duration-500 ease-out hover:-translate-y-1 hover:border-gold/60 dark:border-stone-800/80 dark:bg-stone-950 dark:hover:border-gold/50"
    >
      {/* টপ ব্যাজসমূহ */}
      <div className="absolute left-2 top-2 z-20 flex flex-col items-start gap-1 sm:left-3 sm:top-3">
        <span className="flex items-center gap-1.5 bg-white/95 px-2 py-0.5 text-[8.5px] font-bold uppercase tracking-[0.16em] text-stone-900 backdrop-blur-xs transition-colors duration-300 group-hover:bg-stone-950 group-hover:text-gold dark:bg-stone-900/95 dark:text-stone-100 sm:px-2.5 sm:py-1 sm:text-[10px] sm:tracking-[0.2em]">
          <span
            className="h-1.5 w-1.5 rounded-full transition-transform duration-300 group-hover:scale-125"
            style={{ backgroundColor: p.color || '#78350f' }}
          />
          {!p.stock
            ? bn
              ? 'স্টক শেষ'
              : 'SOLD OUT'
            : isWinter
              ? bn
                ? 'উইন্টার এডিট'
                : 'WINTER EDIT'
              : bn
                ? 'নকশি এডিট'
                : 'NOKSHI EDIT'}
        </span>

        {discountPct > 0 && (
          <span className="bg-amber-600 px-2 py-0.5 text-[8.5px] font-extrabold uppercase tracking-[0.16em] text-white sm:px-2.5 sm:text-[9.5px]">
            -{bn ? discountPct.toLocaleString('bn-BD') : discountPct}%
          </span>
        )}

        {lowStock && (
          <span className="bg-stone-950/90 px-2 py-0.5 text-[8.5px] font-bold uppercase tracking-[0.14em] text-amber-300 backdrop-blur-xs sm:px-2.5 sm:text-[9.5px]">
            {bn
              ? `মাত্র ${p.stock.toLocaleString('bn-BD')}টি বাকি`
              : `ONLY ${p.stock} LEFT`}
          </span>
        )}
      </div>

      {/* উইশলিস্ট বাটন */}
      <button
        type="button"
        onClick={handleWish}
        aria-label={bn ? 'উইশলিস্ট' : 'Wishlist'}
        aria-pressed={wished}
        className={`absolute right-2 top-2 z-20 grid h-8 w-8 place-items-center rounded-full bg-white/95 shadow-xs backdrop-blur-xs transition-all duration-300 hover:scale-105 hover:ring-2 hover:ring-gold/50 active:scale-95 dark:bg-stone-900/95 sm:right-3 sm:top-3 sm:h-9 sm:w-9 ${
          heartPop ? 'scale-110 ring-2 ring-gold' : 'scale-100'
        }`}
      >
        <HeartIcon
          filled={wished}
          className={`h-4 w-4 transition-colors duration-300 sm:h-[18px] sm:w-[18px] ${
            wished ? 'text-red-600' : 'text-stone-800 dark:text-stone-200'
          }`}
        />
      </button>

      {/* ফটোগ্রাফ কন্টেইনার */}
      <div
        className="relative aspect-[3/4] w-full shrink-0 overflow-hidden bg-stone-100 dark:bg-stone-900"
        style={{
          background: `linear-gradient(155deg,${hexToRgba(p.color, 0.16)},rgba(28,25,23,0.08))`,
        }}
      >
        {!loaded && <div className="skeleton absolute inset-0 z-10" />}

        <Link
          href={`/product/${p._id}`}
          onClick={() => track(p.category)}
          className="block h-full w-full"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={(el) => {
              if (el?.complete && el.naturalWidth > 0) setLoaded(true);
            }}
            src={primaryPhoto}
            alt={bn ? p.nameBn : p.name}
            loading="lazy"
            onLoad={() => setLoaded(true)}
            onError={() => {
              if (fallbackIdx < fallbackPool.length) setFallbackIdx((n) => n + 1);
            }}
            className={`h-full w-full object-cover object-top transition-all duration-700 ease-out group-hover:scale-[1.04] ${
              loaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </Link>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/30 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

        {!!p.stock && (
          <div className="absolute inset-x-0 bottom-0 z-20 hidden translate-y-full border-t border-stone-200/70 bg-white/95 p-3 backdrop-blur-md transition-transform duration-300 ease-out focus-within:translate-y-0 group-hover:translate-y-0 dark:border-stone-800/70 dark:bg-stone-950/95 sm:block">
            {sized ? (
              <div>
                <p className="mb-1.5 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-stone-500">
                  {bn ? 'কুইক সাইজ সিলেক্ট' : 'QUICK ADD SIZE'}
                </p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {p.sizes!.map((s) => (
                    <button
                      key={s.s}
                      type="button"
                      disabled={!s.stock}
                      onClick={() => handleQuickSizeAdd(s.s)}
                      className="min-h-8 min-w-8 border border-stone-300 px-2 py-1 text-[11px] font-bold uppercase transition hover:border-gold hover:bg-gold hover:text-stone-950 active:scale-95 disabled:line-through disabled:opacity-35 dark:border-stone-700"
                    >
                      {s.s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <Link
                href={`/product/${p._id}`}
                onClick={() => track(p.category)}
                className="block py-1 text-center text-[11px] font-bold uppercase tracking-[0.2em] text-stone-900 transition hover:text-gold dark:text-stone-100"
              >
                {bn ? 'বিস্তারিত দেখুন →' : 'VIEW DETAILS →'}
              </Link>
            )}
          </div>
        )}
      </div>

      {/* প্রোডাক্ট ইনফো ও বাটন (সমান উচ্চতা নিশ্চিত করতে flex-1 + mt-auto) */}
      <div className="relative flex min-w-0 flex-1 flex-col justify-between gap-2 px-2.5 pb-2.5 pt-2.5 dark:bg-stone-950 sm:gap-2.5 sm:px-3.5 sm:pb-3.5 sm:pt-3.5">
        <div className="min-w-0">
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
            <Link
              href={`/product/${p._id}`}
              onClick={() => track(p.category)}
              className="line-clamp-1 text-[13px] font-semibold leading-snug tracking-wide text-stone-900 transition-colors duration-300 hover:text-gold dark:text-stone-100 sm:text-sm"
            >
              {bn ? p.nameBn : p.name}
            </Link>
            <div className="flex flex-wrap items-baseline gap-1.5 sm:shrink-0 sm:flex-col sm:items-end sm:gap-0">
              <span className="text-[13px] font-bold text-stone-950 dark:text-gold sm:text-sm">
                {money(p.price)}
              </span>
              {originalPrice && (
                <span className="text-[10px] text-stone-400 line-through">
                  {money(originalPrice)}
                </span>
              )}
            </div>
          </div>

          <p className="mt-0.5 line-clamp-1 text-[11px] text-stone-500 dark:text-stone-400 sm:mt-1 sm:text-xs">
            {r ? `★ ${r.avg} (${r.n}) · ` : ''}
            {bn ? p.info : p.infoEn || p.info}
          </p>

          {sized && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {visibleSizes.map((s) => (
                <span
                  key={s.s}
                  className={`border px-1.5 py-[1px] text-[9px] font-bold uppercase tracking-wider ${
                    s.stock > 0
                      ? 'border-stone-200 text-stone-600 dark:border-stone-800 dark:text-stone-300'
                      : 'border-stone-100 text-stone-300 line-through dark:border-stone-900 dark:text-stone-600'
                  }`}
                >
                  {s.s}
                </span>
              ))}
              {extraSizeCount > 0 && (
                <span className="px-1 text-[9px] font-semibold text-stone-400">
                  +{extraSizeCount}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="mt-auto pt-1">
          {!p.stock ? (
            <button disabled className={`${btn} w-full`}>
              {t('out')}
            </button>
          ) : sized ? (
            <Link
              href={`/product/${p._id}`}
              onClick={() => track(p.category)}
              className={`${btn} block w-full text-center`}
            >
              {justAdded
                ? bn
                  ? 'ব্যাগে যোগ হয়েছে ✓'
                  : 'ADDED TO BAG ✓'
                : bn
                  ? 'সাইজ বেছে নিন'
                  : 'CHOOSE SIZE'}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                track(p.category);
                add(p._id);
                triggerAddedFeedback();
                toast(bn ? 'ব্যাগে যোগ হয়েছে ✓' : 'Added to bag ✓');
              }}
              className={`${btn} w-full`}
            >
              {justAdded ? (bn ? 'যোগ হয়েছে ✓' : 'ADDED ✓') : t('add')}
            </button>
          )}
        </div>

        <span className="absolute inset-x-0 bottom-0 h-0.5 origin-center scale-x-0 bg-gold transition-transform duration-500 ease-out group-hover:scale-x-100" />
      </div>
    </article>
  );
}