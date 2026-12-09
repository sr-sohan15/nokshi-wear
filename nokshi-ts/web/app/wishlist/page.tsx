'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import ProductCard from '@/components/ProductCard';
import { api } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useWish } from '@/lib/wish';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/lib/toast';
import { Product, money } from '@/lib/types';

type WishSettings = {
  brandName?: string;
  whatsappNumber?: string;
  supportPhone?: string;
  freeDeliveryAbove?: number;
};

type SortMode = 'recent' | 'price-asc' | 'price-desc';

const DEFAULTS = {
  brand: 'NOKSHI WEAR',
  phone: '01724247815',
  freeAbove: 3500,
};

function toIntlDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('0')) return `880${digits.slice(1)}`;
  return digits;
}

export default function Wishlist() {
  const { w, toggle } = useWish();
  const { add } = useCart();
  const { lang } = useI18n();
  const bn = lang === 'bn';

  const [allProducts, setAllProducts] = useState<Product[] | null>(null);
  const [info, setInfo] = useState<WishSettings>({});
  const [catFilter, setCatFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortMode>('recent');

  useEffect(() => {
    let alive = true;

    Promise.all([
      api<Product[] | { products?: Product[] }>('/products').catch(() => []),
      api<WishSettings>('/settings').catch(() => ({})),
    ]).then(([prodRes, settingsRes]) => {
      if (!alive) return;
      const items = Array.isArray(prodRes)
        ? prodRes
        : Array.isArray(prodRes?.products)
          ? prodRes.products
          : [];
      setAllProducts(items);
      if (settingsRes) setInfo(settingsRes);
    });

    return () => {
      alive = false;
    };
  }, []);

  const brandLabel = (info.brandName || DEFAULTS.brand).trim().toUpperCase();
  const rawPhone = (info.whatsappNumber || info.supportPhone || DEFAULTS.phone).trim();
  const intlPhone = toIntlDigits(rawPhone);
  const freeAbove = info.freeDeliveryAbove ?? DEFAULTS.freeAbove;

  const savedProducts = useMemo(() => {
    if (!allProducts) return null;
    const byId = new Map(allProducts.map((item) => [item._id, item]));
    return w.map((id) => byId.get(id)).filter((item): item is Product => Boolean(item));
  }, [allProducts, w]);

  const categories = useMemo(() => {
    if (!savedProducts) return [];
    const set = new Set<string>();
    for (const p of savedProducts) {
      if (p.category) set.add(p.category.toLowerCase());
    }
    return Array.from(set);
  }, [savedProducts]);

  const filteredList = useMemo(() => {
    if (!savedProducts) return null;
    const byCat =
      catFilter === 'all'
        ? savedProducts
        : savedProducts.filter((p) => p.category?.toLowerCase() === catFilter);

    if (sortBy === 'price-asc') {
      return [...byCat].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...byCat].sort((a, b) => b.price - a.price);
    }
    return byCat;
  }, [savedProducts, catFilter, sortBy]);

  const totalValue = useMemo(() => {
    if (!filteredList) return 0;
    return filteredList.reduce((sum, item) => sum + (item.price || 0), 0);
  }, [filteredList]);

  const eligibleForFreeShipping = totalValue >= freeAbove && totalValue > 0;

  function handleMoveAllToBag() {
    if (!filteredList || filteredList.length === 0) return;
    let addedCount = 0;

    for (const item of filteredList) {
      if (!item.stock) continue;
      const defaultSize = item.sizes?.find((s) => s.stock > 0)?.s;
      add(item._id, defaultSize);
      addedCount += 1;
    }

    if (addedCount > 0) {
      toast(
        bn
          ? `${addedCount.toLocaleString('bn-BD')}টি পোশাক ব্যাগে যোগ হয়েছে ✓`
          : `${addedCount} item(s) added to bag ✓`
      );
    } else {
      toast(bn ? 'এই মুহূর্তে কোনোটি স্টকে নেই' : 'No in-stock items available');
    }
  }

  function handleClearAll() {
    if (!savedProducts || savedProducts.length === 0) return;
    for (const item of savedProducts) {
      toggle(item._id);
    }
    setCatFilter('all');
    toast(bn ? 'উইশলিস্ট খালি করা হয়েছে' : 'Wishlist cleared');
  }

  const waShareText = useMemo(() => {
    if (!filteredList || filteredList.length === 0) return '';
    const names = filteredList
      .slice(0, 5)
      .map((p, idx) => `${idx + 1}. ${bn ? p.nameBn : p.name} (${money(p.price)})`)
      .join('\n');
    return encodeURIComponent(
      bn
        ? `আসসালামু আলাইকুম ${brandLabel}, আমার পছন্দের তালিকা সম্পর্কে জানতে চাচ্ছি:\n${names}`
        : `Hello ${brandLabel}, I'd like to ask about my saved wishlist items:\n${names}`
    );
  }, [filteredList, brandLabel, bn]);

  return (
    <section className="mx-auto my-6 max-w-[1440px] px-3.5 sm:my-12 sm:px-[5%]">
      {/* পেজ হেডার */}
      <div className="mb-6 flex flex-col justify-between gap-3 border-b border-stone-200/80 pb-4 dark:border-stone-800/80 sm:mb-8 sm:flex-row sm:items-end sm:pb-5">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-600 dark:text-amber-400 sm:text-[11px]">
            {brandLabel} · {bn ? 'ব্যক্তিগত সংগ্রহ' : 'SAVED CURATION'}
          </span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-wide text-stone-950 dark:text-white sm:text-3xl">
            {bn ? 'আমার পছন্দের তালিকা' : 'MY WISHLIST'}
          </h1>
        </div>

        {savedProducts && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-stone-600 dark:text-stone-400">
            <span>
              {bn
                ? `মোট ${savedProducts.length.toLocaleString('bn-BD')}টি সংরক্ষিত পোশাক`
                : `${savedProducts.length} saved piece(s)`}
            </span>
            {totalValue > 0 && (
              <>
                <span className="text-stone-300 dark:text-stone-700">·</span>
                <span className="font-bold text-stone-900 dark:text-amber-300">
                  {bn ? 'মোট মূল্য:' : 'Est. Total:'} {money(totalValue)}
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* ডাইনামিক কন্ট্রোল ও অ্যাকশন বার */}
      {savedProducts && savedProducts.length > 0 && (
        <div className="mb-6 flex flex-col gap-3 rounded-none border border-stone-200/80 bg-white p-3 dark:border-stone-800/80 dark:bg-stone-950 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          {/* ক্যাটাগরি ফিল্টার পিল */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              data-compact="true"
              onClick={() => setCatFilter('all')}
              className={`shrink-0 border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
                catFilter === 'all'
                  ? 'border-stone-950 bg-stone-950 text-amber-300 dark:border-amber-400 dark:bg-amber-400 dark:text-stone-950'
                  : 'border-stone-200 text-stone-600 hover:border-amber-500 dark:border-stone-800 dark:text-stone-300'
              }`}
            >
              {bn ? 'সবগুলো' : 'ALL'} ({savedProducts.length})
            </button>

            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                data-compact="true"
                onClick={() => setCatFilter(cat)}
                className={`shrink-0 border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
                  catFilter === cat
                    ? 'border-stone-950 bg-stone-950 text-amber-300 dark:border-amber-400 dark:bg-amber-400 dark:text-stone-950'
                    : 'border-stone-200 text-stone-600 hover:border-amber-500 dark:border-stone-800 dark:text-stone-300'
                }`}
              >
                {cat === 'women'
                  ? bn
                    ? 'নারী'
                    : 'WOMEN'
                  : cat === 'men'
                    ? bn
                      ? 'পুরুষ'
                      : 'MEN'
                    : cat === 'kids'
                      ? bn
                        ? 'কিডস'
                        : 'KIDS'
                      : cat}
              </button>
            ))}
          </div>

          {/* সর্ট ও বাল্ক অ্যাকশন */}
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="wishlist-sort" className="sr-only">
              {bn ? 'সাজান' : 'Sort by'}
            </label>
            <select
              id="wishlist-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="min-h-9 border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-800 outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
            >
              <option value="recent">{bn ? 'সর্বশেষ যোগ করা' : 'Recently Saved'}</option>
              <option value="price-asc">{bn ? 'কম দাম → বেশি' : 'Price: Low to High'}</option>
              <option value="price-desc">{bn ? 'বেশি দাম → কম' : 'Price: High to Low'}</option>
            </select>

            <button
              type="button"
              data-compact="true"
              onClick={handleMoveAllToBag}
              className="min-h-9 bg-stone-950 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300 transition hover:brightness-125 active:scale-95 dark:bg-amber-400 dark:text-stone-950"
            >
              {bn ? 'সব ব্যাগে নিন' : 'ADD ALL TO BAG'}
            </button>

            <a
              href={`https://wa.me/${intlPhone}?text=${waShareText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center border border-emerald-600/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 transition hover:bg-emerald-600 hover:text-white dark:text-emerald-300"
            >
              {bn ? 'WhatsApp-এ জিজ্ঞাসা ↗' : 'Ask on WhatsApp ↗'}
            </a>

            <button
              type="button"
              data-compact="true"
              onClick={handleClearAll}
              className="min-h-9 border border-stone-200 px-2.5 py-1.5 text-[11px] font-semibold text-stone-500 transition hover:border-red-400 hover:text-red-600 dark:border-stone-800 dark:text-stone-400"
            >
              {bn ? 'মুছুন' : 'CLEAR'}
            </button>
          </div>
        </div>
      )}

      {/* ফ্রি ডেলিভারি প্রগ্রেস ব্যানার */}
      {savedProducts && savedProducts.length > 0 && (
        <div className="mb-5 border border-amber-500/25 bg-amber-50/50 px-3.5 py-2 text-xs text-stone-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-stone-300">
          {eligibleForFreeShipping ? (
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
              ✦{' '}
              {bn
                ? 'অভিনন্দন! আপনার পছন্দের তালিকার সবগুলো একসাথে নিলে ফ্রি ডেলিভারি পাবেন।'
                : 'Your saved collection qualifies for complimentary free shipping!'}
            </span>
          ) : (
            <span>
              {bn
                ? `আরও ${money(Math.max(0, freeAbove - totalValue))} যোগ করলে ফ্রি ডেলিভারি আনলক হবে।`
                : `Add ${money(Math.max(0, freeAbove - totalValue))} more to unlock free delivery.`}
            </span>
          )}
        </div>
      )}

      {/* লোডিং স্কেলেটন */}
      {!filteredList && (
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-9">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="flex flex-col overflow-hidden rounded-none border border-stone-200/80 bg-white dark:border-stone-800/80 dark:bg-stone-950"
            >
              <div className="aspect-[3/4] w-full animate-pulse bg-stone-200 dark:bg-stone-800" />
              <div className="space-y-2 p-3">
                <div className="h-4 w-3/5 animate-pulse bg-stone-200 dark:bg-stone-800" />
                <div className="h-3 w-4/5 animate-pulse bg-stone-200/80 dark:bg-stone-800/80" />
                <div className="h-9 w-full animate-pulse bg-stone-200 dark:bg-stone-800" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* এম্পটি স্টেট */}
      {filteredList && !filteredList.length && (
        <div className="rounded-none border border-stone-200 bg-white px-4 py-14 text-center dark:border-stone-800 dark:bg-stone-950 sm:py-20">
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {catFilter !== 'all'
              ? bn
                ? 'এই ক্যাটাগরিতে কোনো সংরক্ষিত পোশাক নেই।'
                : 'No saved pieces in this category.'
              : bn
                ? 'এখনো কিছু যোগ করা হয়নি। পছন্দের পোশাকের কোণায় 🤍 চাপুন।'
                : 'Your wishlist is currently empty. Tap 🤍 on any piece to save it here.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {catFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setCatFilter('all')}
                className="inline-flex min-h-11 items-center justify-center rounded-none border border-stone-300 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.18em] text-stone-800 transition hover:border-amber-500 dark:border-stone-700 dark:text-stone-200"
              >
                {bn ? 'সব দেখুন' : 'SHOW ALL'}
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

      {/* উইশলিস্ট প্রোডাক্ট গ্রিড */}
      {filteredList && filteredList.length > 0 && (
        <div className="grid grid-cols-2 items-stretch gap-x-3 gap-y-5 pb-10 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-9">
          {filteredList.map((p) => (
            <div key={p._id} className="min-w-0">
              <ProductCard p={p} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}