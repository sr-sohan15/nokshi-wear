'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/lib/toast';

type ErrorSettings = {
  brandName?: string;
  whatsappNumber?: string;
  supportPhone?: string;
  supportEmail?: string;
};

const DEFAULTS = {
  brand: 'NOKSHI WEAR',
  phone: '01724247815',
  email: 'sr.sohan7815@gmail.com',
};

function toIntlDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('0')) return `880${digits.slice(1)}`;
  return digits;
}

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { lang } = useI18n();
  const bn = lang === 'bn';
  const pathname = usePathname() || '/';

  const [info, setInfo] = useState<ErrorSettings>({});
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    console.error('Application boundary error:', error);
  }, [error]);

  useEffect(() => {
    const syncNetwork = () => setIsOffline(!navigator.onLine);
    syncNetwork();
    window.addEventListener('online', syncNetwork);
    window.addEventListener('offline', syncNetwork);
    return () => {
      window.removeEventListener('online', syncNetwork);
      window.removeEventListener('offline', syncNetwork);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    api<ErrorSettings>('/settings')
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

  const errorDetails = [
    `Page: ${pathname}`,
    error?.digest ? `Ref: ${error.digest}` : '',
    error?.message ? `Error: ${error.message}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const waReportUrl = `https://wa.me/${intlPhone}?text=${encodeURIComponent(
    bn
      ? `আসসালামু আলাইকুম ${brandName}, সাইটে একটি এরর দেখাচ্ছে (${errorDetails || pathname})।`
      : `Hello ${brandName}, I encountered a page error (${errorDetails || pathname}).`
  )}`;

  async function handleCopyError() {
    if (!errorDetails) return;
    try {
      await navigator.clipboard.writeText(errorDetails);
      toast(bn ? 'এরর তথ্য কপি হয়েছে ✓' : 'Error details copied ✓');
    } catch {
      toast(errorDetails);
    }
  }

  return (
    <section
      role="alert"
      className="mx-auto my-8 w-full max-w-[560px] px-3.5 sm:my-20 sm:px-4"
    >
      <div className="rounded-none border border-amber-500/25 bg-white p-6 text-center shadow-xl dark:border-amber-500/20 dark:bg-stone-950 sm:p-11">
        <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-600 dark:text-amber-400 sm:text-[11px]">
          {brandName} · {bn ? 'সিস্টেম নোটিশ' : 'SYSTEM NOTICE'}
        </span>

        <h1 className="mt-2 text-2xl font-extrabold tracking-wide text-stone-950 dark:text-white sm:text-3xl">
          {isOffline
            ? bn
              ? 'ইন্টারনেট সংযোগ বিচ্ছিন্ন'
              : 'YOU ARE OFFLINE'
            : bn
              ? 'কিছু একটা সমস্যা হয়েছে'
              : 'SOMETHING WENT WRONG'}
        </h1>

        <p className="mx-auto mt-2.5 max-w-md text-xs leading-relaxed text-stone-600 dark:text-stone-400 sm:text-sm">
          {isOffline
            ? bn
              ? 'আপনার মোবাইল ডাটা বা ওয়াই-ফাই সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'
              : 'Please check your internet connection and try reloading the page.'
            : bn
              ? 'পেজটি লোড করার সময় সাময়িক ত্রুটি দেখা দিয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন অথবা হোম পেজে ফিরে যান।'
              : 'An unexpected error occurred while loading this page. Please try again or return to the homepage.'}
        </p>

        {(error?.message || error?.digest) && (
          <div className="mt-4 border border-stone-200 bg-stone-50 p-3 text-left dark:border-stone-800 dark:bg-stone-900">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                {error?.digest ? `REF: ${error.digest}` : 'DIAGNOSTIC'}
              </span>
              <button
                type="button"
                data-compact="true"
                onClick={handleCopyError}
                className="rounded-xs border border-stone-300 px-2 py-0.5 text-[10px] font-bold text-stone-600 transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-700 dark:text-stone-300"
              >
                {bn ? 'কপি' : 'COPY'}
              </button>
            </div>
            {error?.message && (
              <p className="mt-1.5 break-words font-mono text-[11px] text-stone-600 dark:text-stone-300">
                {error.message}
              </p>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row sm:gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="min-h-11 rounded-none bg-stone-950 px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] text-amber-300 transition hover:brightness-125 active:scale-[0.98] dark:bg-amber-400 dark:text-stone-950"
          >
            {bn ? 'আবার চেষ্টা করুন' : 'TRY AGAIN'}
          </button>

          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-none border border-stone-300 px-6 py-3 text-xs font-bold uppercase tracking-[0.18em] text-stone-800 transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-700 dark:text-stone-200 dark:hover:text-amber-300"
          >
            {bn ? 'হোম পেজে যান' : 'BACK TO HOME'}
          </Link>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-stone-200/80 pt-4 text-xs text-stone-500 dark:border-stone-800/80 dark:text-stone-400">
          <button
            type="button"
            data-compact="true"
            onClick={() => window.location.reload()}
            className="font-semibold underline underline-offset-2 hover:text-amber-600 dark:hover:text-amber-300"
          >
            {bn ? 'পেজ রিলোড করুন' : 'Reload page'}
          </button>
          <span>·</span>
          <a
            href={waReportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
          >
            {bn ? 'WhatsApp-এ রিপোর্ট করুন ↗' : 'Report on WhatsApp ↗'}
          </a>
        </div>
      </div>
    </section>
  );
}