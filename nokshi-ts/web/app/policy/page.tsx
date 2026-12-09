'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/lib/toast';

type PolicySettings = {
  brandName?: string;
  supportPhone?: string;
  whatsappNumber?: string;
  supportEmail?: string;
  address?: string;
  addressBn?: string;
  addressEn?: string;
  exchangeDays?: number;
  careOpenHour?: number;
  careCloseHour?: number;
  returnPolicyBn?: string;
  returnPolicyEn?: string;
  privacyPolicyBn?: string;
  privacyPolicyEn?: string;
};

const DEFAULTS = {
  brand: 'NOKSHI WEAR',
  phone: '01724247815',
  email: 'sr.sohan7815@gmail.com',
  addressBn: 'মিরপুর ৬, ব্লক ডি, রোড ২৩, হাউজ ১৫/১৬, ঢাকা',
  addressEn: 'Mirpur 6, Block D, Road 23, House 15/16, Dhaka',
  exchangeDays: 7,
  openHour: 10,
  closeHour: 22,
};

function toIntlDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('0')) return `880${digits.slice(1)}`;
  return digits;
}

function formatLocalBdPhone(raw: string): string {
  const digits = toIntlDigits(raw);
  if (/^8801\d{9}$/.test(digits)) {
    return `0${digits.slice(3)}`;
  }
  return raw;
}

function formatHour(hour: number, bn: boolean): string {
  const safeHour = ((hour % 24) + 24) % 24;
  const h12 = safeHour % 12 === 0 ? 12 : safeHour % 12;
  const suffix = safeHour < 12 ? 'AM' : 'PM';
  const num = bn ? h12.toLocaleString('bn-BD') : String(h12);
  return `${num}:00 ${suffix}`;
}

export default function PolicyClient() {
  const { lang } = useI18n();
  const bn = lang === 'bn';

  const [info, setInfo] = useState<PolicySettings>({});

  useEffect(() => {
    let alive = true;
    api<PolicySettings>('/settings')
      .then((res) => {
        if (alive && res) setInfo(res);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const brand = (info.brandName || DEFAULTS.brand).trim().toUpperCase();
  const rawPhone = (info.supportPhone || info.whatsappNumber || DEFAULTS.phone).trim();
  const phone = formatLocalBdPhone(rawPhone);
  const intlPhone = toIntlDigits(rawPhone);
  const email = (info.supportEmail || DEFAULTS.email).trim();
  const address = bn
    ? info.addressBn || info.address || DEFAULTS.addressBn
    : info.addressEn || info.address || DEFAULTS.addressEn;
  const exchangeDays = info.exchangeDays ?? DEFAULTS.exchangeDays;
  const openHour = info.careOpenHour ?? DEFAULTS.openHour;
  const closeHour = info.careCloseHour ?? DEFAULTS.closeHour;

  const returnText = bn
    ? info.returnPolicyBn ||
      `পণ্য হাতে পাওয়ার ${exchangeDays.toLocaleString('bn-BD')} দিনের মধ্যে সাইজ বা ত্রুটির কারণে এক্সচেঞ্জ করা যাবে। পণ্য অব্যবহৃত ও ট্যাগসহ থাকতে হবে। ডেলিভারি চার্জ ফেরতযোগ্য নয়।`
    : info.returnPolicyEn ||
      `Items can be exchanged within ${exchangeDays} days of delivery for size or manufacturing issues. Products must remain unused with original tags intact. Delivery charges are non-refundable.`;

  const privacyText = bn
    ? info.privacyPolicyBn ||
      'আমরা শুধু অর্ডার সম্পন্ন করতে নাম, ফোন, ঠিকানা ও ইমেইল সংগ্রহ করি এবং তা তৃতীয় পক্ষের কাছে বিক্রি করি না। পাসওয়ার্ড এনক্রিপ্টেড অবস্থায় সংরক্ষিত থাকে।'
    : info.privacyPolicyEn ||
      'We collect your name, phone number, shipping address, and email solely to process and deliver your orders, and never sell your information to third parties. Passwords are stored securely in encrypted form.';

  const waMessage = encodeURIComponent(
    bn
      ? `আসসালামু আলাইকুম ${brand}, আমি রিটার্ন/অর্ডার সাপোর্ট বিষয়ে জানতে চাচ্ছি।`
      : `Hello ${brand}, I have a question regarding return/order support.`
  );

  async function handleCopy(val: string, labelBn: string, labelEn: string) {
    try {
      await navigator.clipboard.writeText(val);
      toast(bn ? `${labelBn} কপি হয়েছে ✓` : `${labelEn} copied ✓`);
    } catch {
      toast(val);
    }
  }

  return (
    <main className="mx-auto my-6 w-full max-w-3xl px-3.5 sm:my-12 sm:px-6">
      {/* হেডার ও সেকশন জাম্প লিংক */}
      <div className="mb-6 border-b border-stone-200/80 pb-4 dark:border-stone-800/80 sm:mb-8 sm:pb-5">
        <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-600 dark:text-amber-400 sm:text-[11px]">
          {brand} · {bn ? 'নীতিমালা ও সহায়তা' : 'POLICIES & SUPPORT'}
        </span>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-stone-950 dark:text-stone-50 sm:text-3xl">
          {bn ? 'কাস্টমার সেবা ও নীতিমালা' : 'Customer Policies & Contact'}
        </h1>

        <nav
          aria-label={bn ? 'পলিসি সেকশন' : 'Policy sections'}
          className="mt-3.5 flex flex-wrap gap-2"
        >
          <a
            href="#return"
            className="border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
          >
            {bn ? 'রিটার্ন ও এক্সচেঞ্জ' : 'Return & Exchange'}
          </a>
          <a
            href="#privacy"
            className="border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
          >
            {bn ? 'প্রাইভেসি' : 'Privacy'}
          </a>
          <a
            href="#contact"
            className="border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
          >
            {bn ? 'যোগাযোগ' : 'Contact'}
          </a>
        </nav>
      </div>

      <div className="space-y-5">
        {/* রিটার্ন ও এক্সচেঞ্জ */}
        <section
          id="return"
          className="scroll-mt-24 border border-stone-200/80 bg-white p-4 shadow-2xs dark:border-stone-800/80 dark:bg-stone-950 sm:p-6"
        >
          <h2 className="text-lg font-bold text-stone-950 dark:text-stone-50 sm:text-xl">
            {bn ? 'রিটার্ন ও এক্সচেঞ্জ' : 'Return & Exchange'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
            {returnText}
          </p>
        </section>

        {/* প্রাইভেসি */}
        <section
          id="privacy"
          className="scroll-mt-24 border border-stone-200/80 bg-white p-4 shadow-2xs dark:border-stone-800/80 dark:bg-stone-950 sm:p-6"
        >
          <h2 className="text-lg font-bold text-stone-950 dark:text-stone-50 sm:text-xl">
            {bn ? 'প্রাইভেসি' : 'Privacy Policy'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
            {privacyText}
          </p>
        </section>

        {/* যোগাযোগ */}
        <section
          id="contact"
          className="scroll-mt-24 border border-amber-500/25 bg-white p-4 shadow-2xs dark:border-amber-500/20 dark:bg-stone-950 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-stone-950 dark:text-stone-50 sm:text-xl">
              {bn ? 'যোগাযোগ' : 'Contact'}
            </h2>
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
              {bn
                ? `সাপোর্ট সময়: ${formatHour(openHour, true)} – ${formatHour(closeHour, true)}`
                : `Support Hours: ${formatHour(openHour, false)} – ${formatHour(closeHour, false)}`}
            </span>
          </div>

          <div className="mt-3.5 space-y-3 text-sm leading-relaxed">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5 dark:border-stone-900">
              <div className="min-w-0">
                <span className="font-semibold text-stone-900 dark:text-stone-100">
                  {bn ? 'ফোন: ' : 'Phone: '}
                </span>
                <a
                  href={`tel:+${intlPhone}`}
                  className="font-bold text-amber-700 hover:underline dark:text-amber-400"
                >
                  {phone}
                </a>
                <span className="mx-2 text-stone-400">·</span>
                <a
                  href={`https://wa.me/${intlPhone}?text=${waMessage}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  WhatsApp ↗
                </a>
              </div>

              <button
                type="button"
                data-compact="true"
                onClick={() => handleCopy(phone, 'ফোন নম্বর', 'Phone number')}
                className="rounded-xs border border-stone-200 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-600 transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-800 dark:text-stone-300"
              >
                {bn ? 'কপি' : 'COPY'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5 dark:border-stone-900">
              <div className="min-w-0">
                <span className="font-semibold text-stone-900 dark:text-stone-100">
                  {bn ? 'ইমেইল: ' : 'Email: '}
                </span>
                <a
                  href={`mailto:${email}`}
                  className="break-all font-semibold text-amber-700 hover:underline dark:text-amber-400"
                >
                  {email}
                </a>
              </div>

              <button
                type="button"
                data-compact="true"
                onClick={() => handleCopy(email, 'ইমেইল', 'Email')}
                className="rounded-xs border border-stone-200 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-600 transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-800 dark:text-stone-300"
              >
                {bn ? 'কপি' : 'COPY'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-semibold text-stone-900 dark:text-stone-100">
                  {bn ? 'ঠিকানা: ' : 'Address: '}
                </span>
                <span className="text-stone-700 dark:text-stone-300">{address}</span>
              </div>

              <button
                type="button"
                data-compact="true"
                onClick={() => handleCopy(address, 'ঠিকানা', 'Address')}
                className="rounded-xs border border-stone-200 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-600 transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-800 dark:text-stone-300"
              >
                {bn ? 'কপি' : 'COPY'}
              </button>
            </div>
          </div>
        </section>
      </div>

      <div className="mt-6 text-center">
        <Link
          href="/#collection"
          className="inline-flex min-h-11 items-center justify-center bg-stone-950 px-6 py-2.5 text-xs font-bold uppercase tracking-[0.18em] text-amber-300 transition hover:brightness-125 dark:bg-amber-400 dark:text-stone-950"
        >
          {bn ? 'কালেকশন দেখুন' : 'EXPLORE COLLECTION'}
        </Link>
      </div>
    </main>
  );
}