'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/lib/toast';

type StoreContactSettings = {
  brandName?: string;
  supportPhone?: string;
  whatsappNumber?: string;
  supportEmail?: string;
  address?: string;
  addressBn?: string;
  addressEn?: string;
  careOpenHour?: number;
  careCloseHour?: number;
  contactNoteBn?: string;
  contactNoteEn?: string;
};

const DEFAULTS = {
  brand: 'NOKSHI WEAR',
  phone: '01724247815',
  email: 'sr.sohan7815@gmail.com',
  addressBn: 'মিরপুর ৬, ব্লক ডি, রোড ২৩, হাউজ ১৫/১৬, ঢাকা',
  addressEn: 'Mirpur 6, Block D, Road 23, House 15/16, Dhaka',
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

function getDhakaCareState(openHour: number, closeHour: number): boolean {
  const dhakaHour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Dhaka',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(new Date())
  );
  return openHour < closeHour
    ? dhakaHour >= openHour && dhakaHour < closeHour
    : dhakaHour >= openHour || dhakaHour < closeHour;
}

export default function DynamicContactBlock() {
  const { lang } = useI18n();
  const bn = lang === 'bn';

  const [info, setInfo] = useState<StoreContactSettings>({});
  const [isOnline, setIsOnline] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    api<StoreContactSettings>('/settings')
      .then((res) => {
        if (alive && res) setInfo(res);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const rawPhone = (info.supportPhone || info.whatsappNumber || DEFAULTS.phone).trim();
  const displayPhone = formatLocalBdPhone(rawPhone);
  const intlPhone = toIntlDigits(rawPhone);
  const email = (info.supportEmail || DEFAULTS.email).trim();
  const address = bn
    ? info.addressBn || info.address || DEFAULTS.addressBn
    : info.addressEn || info.address || DEFAULTS.addressEn;
  const openHour = info.careOpenHour ?? DEFAULTS.openHour;
  const closeHour = info.careCloseHour ?? DEFAULTS.closeHour;
  const brandLabel = (info.brandName || DEFAULTS.brand).trim();

  useEffect(() => {
    const update = () => {
      try {
        setIsOnline(getDhakaCareState(openHour, closeHour));
      } catch {
        setIsOnline(true);
      }
    };
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [openHour, closeHour]);

  const waMessage = encodeURIComponent(
    bn
      ? `আসসালামু আলাইকুম ${brandLabel}, আমি অর্ডার/সাপোর্ট বিষয়ে জানতে চাচ্ছি।`
      : `Hello ${brandLabel}, I would like to inquire about an order/support.`
  );

  const noteText = bn ? info.contactNoteBn : info.contactNoteEn;

  async function handleCopy(value: string, labelBn: string, labelEn: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast(bn ? `${labelBn} কপি হয়েছে ✓` : `${labelEn} copied ✓`);
    } catch {
      toast(value);
    }
  }

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="rounded-sm border border-stone-200/80 bg-white p-4 text-stone-800 shadow-2xs dark:border-stone-800/80 dark:bg-stone-950 dark:text-stone-200 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2
            id="contact-heading"
            className="text-lg font-bold tracking-tight text-stone-950 dark:text-stone-50 sm:text-xl"
          >
            {bn ? 'যোগাযোগ' : 'Contact'}
          </h2>
          {isOnline !== null && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                isOnline
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isOnline ? 'animate-pulse bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {isOnline ? (bn ? 'সচল' : 'ONLINE') : bn ? 'অফলাইন' : 'AWAY'}
            </span>
          )}
        </div>

        <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
          {bn
            ? `সাপোর্ট সময়: ${formatHour(openHour, true)} – ${formatHour(closeHour, true)}`
            : `Support: ${formatHour(openHour, false)} – ${formatHour(closeHour, false)}`}
        </span>
      </div>

      {noteText && (
        <p className="mt-2 text-xs text-stone-600 dark:text-stone-400 sm:text-sm">{noteText}</p>
      )}

      <div className="mt-3 space-y-3 text-sm leading-relaxed">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5 dark:border-stone-900">
          <div className="min-w-0">
            <span className="font-semibold text-stone-900 dark:text-stone-100">
              {bn ? 'ফোন: ' : 'Phone: '}
            </span>
            <a
              href={`tel:+${intlPhone}`}
              className="font-bold text-amber-700 underline-offset-2 hover:underline dark:text-amber-400"
            >
              {displayPhone}
            </a>
            <span className="mx-2 text-stone-400">·</span>
            <a
              href={`https://wa.me/${intlPhone}?text=${waMessage}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              <span>WhatsApp</span>
              <span aria-hidden="true">↗</span>
            </a>
          </div>

          <button
            type="button"
            onClick={() => handleCopy(displayPhone, 'ফোন নম্বর', 'Phone number')}
            className="min-h-8 rounded-xs border border-stone-200 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-600 transition hover:border-amber-500 hover:text-amber-600 active:scale-95 dark:border-stone-800 dark:text-stone-300"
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
              className="break-all font-semibold text-amber-700 underline-offset-2 hover:underline dark:text-amber-400"
            >
              {email}
            </a>
          </div>

          <button
            type="button"
            onClick={() => handleCopy(email, 'ইমেইল ঠিকানা', 'Email address')}
            className="min-h-8 rounded-xs border border-stone-200 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-600 transition hover:border-amber-500 hover:text-amber-600 active:scale-95 dark:border-stone-800 dark:text-stone-300"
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
            onClick={() => handleCopy(address, 'ঠিকানা', 'Address')}
            className="min-h-8 rounded-xs border border-stone-200 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-600 transition hover:border-amber-500 hover:text-amber-600 active:scale-95 dark:border-stone-800 dark:text-stone-300"
          >
            {bn ? 'কপি' : 'COPY'}
          </button>
        </div>
      </div>
    </section>
  );
}