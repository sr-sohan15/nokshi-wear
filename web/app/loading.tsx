'use client';

import { usePathname } from 'next/navigation';
import { useI18n } from '@/lib/i18n';

export default function Loading() {
  const pathname = usePathname() || '/';
  const { lang } = useI18n();
  const bn = lang === 'bn';

  const isProductDetail = pathname.startsWith('/product/');
  const isOrdersOrWish =
    pathname.startsWith('/orders') ||
    pathname.startsWith('/wishlist') ||
    pathname.startsWith('/checkout');

  if (isProductDetail) {
    return (
      <main
        aria-busy="true"
        aria-label={bn ? 'পণ্য লোড হচ্ছে' : 'Loading product'}
        className="mx-auto max-w-[1360px] px-3.5 py-6 sm:px-[5%] sm:py-12"
      >
        <div className="mb-4 h-3 w-44 animate-pulse bg-stone-200 dark:bg-stone-800" />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <div className="aspect-[3/4] w-full animate-pulse border border-stone-200/80 bg-stone-200 dark:border-stone-800/80 dark:bg-stone-800" />
          </div>

          <div className="space-y-4 lg:col-span-6">
            <div className="flex items-center justify-between">
              <div className="h-3 w-32 animate-pulse bg-amber-500/30" />
              <div className="h-6 w-24 animate-pulse bg-stone-200 dark:bg-stone-800" />
            </div>
            <div className="h-8 w-3/4 animate-pulse bg-stone-200 dark:bg-stone-800" />
            <div className="h-7 w-36 animate-pulse bg-stone-200 dark:bg-stone-800" />
            <div className="h-4 w-full animate-pulse bg-stone-200/80 dark:bg-stone-800/80" />

            <div className="flex gap-2 pt-2">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-10 w-12 animate-pulse border border-stone-200 bg-stone-100 dark:border-stone-800 dark:bg-stone-900"
                />
              ))}
            </div>

            <div className="space-y-2.5 pt-3">
              <div className="h-12 w-full animate-pulse bg-amber-500/30" />
              <div className="h-12 w-full animate-pulse bg-stone-200 dark:bg-stone-800" />
              <div className="h-11 w-full animate-pulse bg-stone-100 dark:bg-stone-900" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (isOrdersOrWish) {
    return (
      <main
        aria-busy="true"
        aria-label={bn ? 'তথ্য লোড হচ্ছে' : 'Loading page'}
        className="mx-auto max-w-4xl px-3.5 py-8 sm:px-[5%] sm:py-12"
      >
        <div className="mb-6 space-y-2">
          <div className="h-3 w-28 animate-pulse bg-amber-500/30" />
          <div className="h-7 w-48 animate-pulse bg-stone-200 dark:bg-stone-800" />
        </div>

        <div className="space-y-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="flex items-center gap-3.5 border border-stone-200/80 bg-white p-3.5 dark:border-stone-800/80 dark:bg-stone-950"
            >
              <div className="h-16 w-14 shrink-0 animate-pulse bg-stone-200 dark:bg-stone-800" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-2/5 animate-pulse bg-stone-200 dark:bg-stone-800" />
                <div className="h-3 w-3/5 animate-pulse bg-stone-200/80 dark:bg-stone-800/80" />
              </div>
              <div className="h-8 w-20 shrink-0 animate-pulse bg-stone-200 dark:bg-stone-800" />
            </div>
          ))}
        </div>
      </main>
    );
  }

  return (
    <main
      aria-busy="true"
      aria-label={bn ? 'কালেকশন লোড হচ্ছে' : 'Loading collection'}
      className="mx-auto max-w-[1440px] px-3.5 py-8 sm:px-[5%] sm:py-14"
    >
      {/* ডাইনামিক ব্র্যান্ড লোডিং হেডার */}
      <div className="mb-7 flex flex-col items-center gap-2 text-center">
        <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-600 dark:text-amber-400">
          {bn ? 'নকশি · ওয়্যার লোড হচ্ছে...' : 'NOKSHI WEAR · LOADING...'}
        </span>
        <div className="h-7 w-52 animate-pulse bg-stone-200 dark:bg-stone-800 sm:w-64" />
      </div>

      {/* প্রোডাক্ট কার্ড স্কেলেটন গ্রিড (মোবাইলে ৪টি, পিসিতে ৮টি) */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-9">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div
            key={i}
            className={`flex flex-col overflow-hidden rounded-none border border-stone-200/80 bg-white dark:border-stone-800/80 dark:bg-stone-950 ${
              i > 4 ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="aspect-[3/4] w-full animate-pulse bg-stone-200 dark:bg-stone-800" />
            <div className="space-y-2.5 p-2.5 sm:p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="h-4 w-3/5 animate-pulse bg-stone-200 dark:bg-stone-800" />
                <div className="h-4 w-14 animate-pulse bg-stone-200 dark:bg-stone-800" />
              </div>
              <div className="h-3 w-4/5 animate-pulse bg-stone-200/80 dark:bg-stone-800/80" />
              <div className="h-9 w-full animate-pulse bg-stone-200 dark:bg-stone-800 sm:h-10" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}