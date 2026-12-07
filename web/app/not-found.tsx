'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

type NotFoundSettings = {
  brandName?: string;
  whatsappNumber?: string;
  supportPhone?: string;
  notFoundTitleBn?: string;
  notFoundTitleEn?: string;
  notFoundDescBn?: string;
  notFoundDescEn?: string;
};

const DEFAULTS = {
  brand: 'NOKSHI WEAR',
  phone: '01724247815',
};

function toIntlDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('0')) return `880${digits.slice(1)}`;
  return digits;
}

export default function NotFound() {
  const { lang } = useI18n();
  const bn = lang === 'bn';
  const pathname = usePathname();
  const router = useRouter();

  const [info, setInfo] = useState<NotFoundSettings>({});
  const [query, setQuery] = useState('');

  useEffect(() => {
    let alive = true;
    api<NotFoundSettings>('/settings')
      .then((res) => {
        if (alive && res) setInfo(res);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const brandName = (info.brandName || DEFAULTS.brand).trim().toUpperCase();
  const rawPhone = (info.whatsappNumber || info.supportPhone || DEFAULTS.phone).trim();
  const intlPhone = toIntlDigits(rawPhone);

  const title = bn
    ? info.notFoundTitleBn || 'পেজটি খুঁজে পাওয়া যায়নি'
    : info.notFoundTitleEn || 'Page Not Found';

  const description = bn
    ? info.notFoundDescBn ||
      'আপনি যে ঠিকানাটি খুঁজছেন সেটি হয়তো সরানো হয়েছে বা আর নেই। নিচে সার্চ করে অথবা আমাদের কালেকশন থেকে পছন্দের পোশাক খুঁজে নিন।'
    : info.notFoundDescEn ||
      'The page you are looking for may have been moved or no longer exists. Search below or explore our collections.';

  const quickCategories = [
    { href: '/?cat=women#collection', label: bn ? 'নারীদের পোশাক' : 'Women' },
    { href: '/?cat=men#collection', label: bn ? 'পুরুষদের পোশাক' : 'Men' },
    { href: '/?cat=kids#collection', label: bn ? 'কিডস পোশাক' : 'Kids' },
    { href: '/orders', label: bn ? 'অর্ডার ট্র্যাক' : 'Track Order' },
  ];

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) {
      router.push('/#collection');
      return;
    }
    router.push(`/?q=${encodeURIComponent(clean)}#collection`);
  }

  const waMessage = encodeURIComponent(
    bn
      ? `আসসালামু আলাইকুম ${brandName}, আমি সাইটে একটি পণ্য/পেজ খুঁজছি (${pathname || '/'})।`
      : `Hello ${brandName}, I need help finding a product/page (${pathname || '/'}).`
  );

  return (
    <section className="mx-auto my-8 w-full max-w-[580px] px-3.5 sm:my-20 sm:px-4">
      <div className="rounded-none border border-amber-500/25 bg-white p-6 text-center shadow-xl dark:border-amber-500/20 dark:bg-stone-950 sm:p-11">
        <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-600 dark:text-amber-400 sm:text-[11px]">
          {brandName} · {bn ? 'পেজ পাওয়া যায়নি' : 'PAGE NOT FOUND'}
        </span>

        <h1 className="mt-2 bg-gradient-to-r from-stone-950 via-amber-700 to-stone-950 bg-clip-text text-5xl font-extrabold tracking-wider text-transparent dark:from-amber-200 dark:via-amber-400 dark:to-amber-200 sm:text-6xl">
          {bn ? '৪০৪' : '404'}
        </h1>

        <h2 className="mt-2 text-lg font-bold tracking-wide text-stone-950 dark:text-white sm:text-xl">
          {title}
        </h2>

        {pathname && (
          <p className="mx-auto mt-2 inline-block max-w-full truncate rounded-xs border border-stone-200 bg-stone-50 px-2.5 py-1 font-mono text-[11px] text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
            {pathname}
          </p>
        )}

        <p className="mx-auto mt-2.5 max-w-md text-xs leading-relaxed text-stone-600 dark:text-stone-400 sm:text-sm">
          {description}
        </p>

        {/* ডাইনামিক প্রোডাক্ট সার্চ বার */}
        <form onSubmit={handleSearch} className="mx-auto mt-5 flex max-w-md gap-0">
          <label htmlFor="notfound-search" className="sr-only">
            {bn ? 'পোশাক খুঁজুন' : 'Search products'}
          </label>
          <input
            id="notfound-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              bn ? 'পাঞ্জাবি, কুর্তি বা শার্ট খুঁজুন...' : 'Search panjabi, kurti, shirt...'
            }
            className="min-h-10 min-w-0 flex-1 rounded-none border border-r-0 border-stone-300 bg-stone-50 px-3 text-xs text-stone-900 outline-none transition focus:border-amber-500 focus:bg-white dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 sm:min-h-11 sm:text-sm"
          />
          <button
            type="submit"
            className="min-h-10 shrink-0 rounded-none bg-stone-950 px-4 text-xs font-bold uppercase tracking-[0.16em] text-amber-300 transition hover:brightness-125 active:scale-95 dark:bg-amber-400 dark:text-stone-950 sm:min-h-11 sm:px-5"
          >
            {bn ? 'খুঁজুন' : 'SEARCH'}
          </button>
        </form>

        {/* কুইক ক্যাটাগরি শর্টকাট */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
          {quickCategories.map((cat) => (
            <Link
              key={cat.href}
              href={cat.href}
              className="rounded-xs border border-stone-200 bg-stone-50/80 px-2.5 py-1 text-[11px] font-semibold text-stone-700 transition hover:border-amber-500 hover:text-amber-700 dark:border-stone-800 dark:bg-stone-900/70 dark:text-stone-300 dark:hover:text-amber-300"
            >
              {cat.label}
            </Link>
          ))}
        </div>

        {/* প্রাইমারি অ্যাকশন বাটন */}
        <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row sm:gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-none bg-stone-950 px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] text-white transition hover:bg-amber-500 hover:text-stone-950 active:scale-[0.98] dark:bg-white dark:text-stone-950 dark:hover:bg-amber-400"
          >
            {bn ? 'হোমে ফিরুন' : 'BACK TO HOME'}
          </Link>

          <Link
            href="/#collection"
            className="inline-flex min-h-11 items-center justify-center rounded-none border border-stone-300 px-6 py-3 text-xs font-bold uppercase tracking-[0.18em] text-stone-800 transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-700 dark:text-stone-200 dark:hover:text-amber-300"
          >
            {bn ? 'কালেকশন দেখুন' : 'VIEW COLLECTION'}
          </Link>
        </div>

        {/* ডিরেক্ট WhatsApp সাপোর্ট লিংক */}
        <div className="mt-5 border-t border-stone-200/80 pt-4 text-xs text-stone-500 dark:border-stone-800/80 dark:text-stone-400">
          <span>{bn ? 'সাহায্য প্রয়োজন? ' : 'Need assistance? '}</span>
          <a
            href={`https://wa.me/${intlPhone}?text=${waMessage}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
          >
            {bn ? 'WhatsApp-এ মেসেজ দিন ↗' : 'Chat on WhatsApp ↗'}
          </a>
        </div>
      </div>
    </section>
  );
}