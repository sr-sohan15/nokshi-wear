'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/lib/toast';

const SUB_KEY = 'nokshi_club_email';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type FooterLink = { href: string; labelBn?: string; labelEn?: string; label?: string };

type StoreInfo = {
  brandName?: string;
  brandTaglineBn?: string;
  brandTaglineEn?: string;
  brandDescriptionBn?: string;
  brandDescriptionEn?: string;
  whatsappNumber?: string;
  supportPhone?: string;
  supportEmail?: string;
  address?: string;
  cityLabelBn?: string;
  cityLabelEn?: string;
  freeDeliveryAbove?: number;
  careOpenHour?: number;
  careCloseHour?: number;
  heroPromoCode?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  collectionLinks?: FooterLink[];
  serviceLinks?: FooterLink[];
  paymentMethods?: Array<{
    key: 'bkash' | 'nagad' | 'rocket' | 'cod';
    label?: string;
    noteBn?: string;
    noteEn?: string;
  }>;
};

const DEFAULTS = {
  whatsapp: '01724247815',
  email: 'sr.sohan7815@gmail.com',
  freeAbove: 3500,
  openHour: 10,
  closeHour: 22,
};

function toIntlDigits(raw: string): string {
  const d = raw.replace(/\D/g, '');
  if (d.startsWith('880')) return d;
  if (d.startsWith('0')) return '880' + d.slice(1);
  return d;
}

function prettyPhone(raw: string): string {
  const d = toIntlDigits(raw);
  if (/^8801\d{9}$/.test(d)) return `+880 ${d.slice(3, 7)}-${d.slice(7)}`;
  return raw;
}

function isSafeUrl(u?: string): u is string {
  return !!u && /^https?:\/\//i.test(u.trim());
}

function fmtHour(h: number, bn: boolean): string {
  const safeH = ((h % 24) + 24) % 24;
  const h12 = safeH % 12 === 0 ? 12 : safeH % 12;
  const suffix = safeH < 12 ? 'AM' : 'PM';
  const num = bn ? h12.toLocaleString('bn-BD') : String(h12);
  return `${num}:00 ${suffix}`;
}

function fmtMoney(n: number, bn: boolean): string {
  return '৳' + n.toLocaleString(bn ? 'bn-BD' : 'en-US');
}

function getCareStatus(open: number, close: number): { online: boolean; dhakaTime: string } {
  const now = new Date();
  const dhakaHour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Dhaka',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(now)
  );
  const dhakaTime = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  const online =
    open < close ? dhakaHour >= open && dhakaHour < close : dhakaHour >= open || dhakaHour < close;
  return { online, dhakaTime };
}

const iconProps = {
  viewBox: '0 0 24 24',
  className: 'h-4 w-4 sm:h-5 sm:w-5',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  'aria-hidden': true,
} as const;

function SocialIcon({ kind }: { kind: 'facebook' | 'instagram' | 'youtube' }) {
  if (kind === 'facebook') {
    return (
      <svg {...iconProps} className="h-4 w-4">
        <path d="M14 9h3V6h-3a3 3 0 0 0-3 3v2H9v3h2v6h3v-6h2.2l.8-3H14V9z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === 'instagram') {
    return (
      <svg {...iconProps} className="h-4 w-4">
        <rect x="4" y="4" width="16" height="16" rx="4" />
        <circle cx="12" cy="12" r="3.5" />
        <circle cx="17" cy="7" r="0.8" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg {...iconProps} className="h-4 w-4">
      <rect x="3" y="6" width="18" height="12" rx="3" />
      <path d="M10.5 9.5v5l4-2.5-4-2.5z" fill="currentColor" strokeLinejoin="round" />
    </svg>
  );
}

function PaymentBadge({
  kind,
  label,
  onSelect,
}: {
  kind: 'bkash' | 'nagad' | 'rocket' | 'cod';
  label?: string;
  onSelect: () => void;
}) {
  if (kind === 'bkash') {
    return (
      <button
        type="button"
        onClick={onSelect}
        className="inline-flex min-h-8 items-center gap-1.5 rounded-xs border border-[#e2136e]/30 bg-white px-2.5 py-1 text-xs font-extrabold tracking-tight text-[#e2136e] shadow-2xs transition hover:-translate-y-0.5 hover:border-[#e2136e] active:scale-95 dark:border-[#e2136e]/40 dark:bg-stone-900 dark:text-[#ff3b8d]"
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" aria-hidden="true">
          <path d="M2.5 3.5l8.8 2.4-2.6 6.7L2.5 3.5z" fill="currentColor" />
          <path d="M11.8 6.4l5.7 1.7-3.8 5.2-1.9-6.9z" fill="currentColor" fillOpacity="0.72" />
          <path d="M8.9 13.1l4.4.8-2.9 3.6-1.5-4.4z" fill="currentColor" fillOpacity="0.5" />
        </svg>
        <span>{label || 'bKash'}</span>
      </button>
    );
  }

  if (kind === 'nagad') {
    return (
      <button
        type="button"
        onClick={onSelect}
        className="inline-flex min-h-8 items-center gap-1.5 rounded-xs border border-[#f65c1b]/30 bg-white px-2.5 py-1 text-xs font-extrabold tracking-tight text-[#f65c1b] shadow-2xs transition hover:-translate-y-0.5 hover:border-[#f65c1b] active:scale-95 dark:border-[#f65c1b]/40 dark:bg-stone-900 dark:text-[#ff783d]"
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.9" />
          <path
            d="M6.3 12.2L10 6.5l3.7 5.7"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="10" cy="12.5" r="1.4" fill="currentColor" />
        </svg>
        <span>{label || 'Nagad'}</span>
      </button>
    );
  }

  if (kind === 'rocket') {
    return (
      <button
        type="button"
        onClick={onSelect}
        className="inline-flex min-h-8 items-center gap-1.5 rounded-xs border border-[#8c3494]/30 bg-white px-2.5 py-1 text-xs font-extrabold tracking-tight text-[#8c3494] shadow-2xs transition hover:-translate-y-0.5 hover:border-[#8c3494] active:scale-95 dark:border-[#a855f7]/40 dark:bg-stone-900 dark:text-[#c084fc]"
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" aria-hidden="true">
          <path
            d="M10 2.5c3.1 2.2 4.4 5.3 3.7 8.8L10 15.5l-3.7-4.2C5.6 7.8 6.9 4.7 10 2.5z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <circle cx="10" cy="8.5" r="1.7" fill="currentColor" />
          <path d="M7.5 16.5h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
        <span>{label || 'Rocket'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      className="inline-flex min-h-8 items-center gap-1.5 rounded-xs border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-800 shadow-2xs transition hover:-translate-y-0.5 hover:border-amber-500 active:scale-95 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
    >
      <svg
        viewBox="0 0 16 16"
        className="h-3.5 w-3.5 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <rect x="2" y="3.5" width="12" height="9" rx="1.5" />
        <path d="M2 6.5h12" />
      </svg>
      <span>{label || 'COD'}</span>
    </button>
  );
}

type ResolvedFooterLink = { href: string; label: string };

function LinkColumn({ title, links }: { title: string; links: ResolvedFooterLink[] }) {
  return (
    <nav aria-label={title}>
      <h3 className="bg-gradient-to-r from-stone-900 via-amber-800 to-stone-900 bg-clip-text text-xs font-extrabold uppercase tracking-[0.14em] text-transparent dark:from-amber-200 dark:via-amber-400 dark:to-stone-200 sm:text-[13px] sm:tracking-[0.16em]">
        {title}
      </h3>
      <ul className="mt-2 space-y-1.5 text-[13px] leading-snug sm:mt-2.5 sm:space-y-2 sm:text-sm">
        {links.map((item) => (
          <li key={`${item.href}-${item.label}`}>
            <Link
              href={item.href}
              className="group inline-flex min-h-7 items-center py-0.5 transition-all duration-200 hover:translate-x-1 hover:text-amber-600 focus-visible:text-amber-600 dark:hover:text-amber-300"
            >
              <span
                aria-hidden="true"
                className="w-0 overflow-hidden text-amber-500 opacity-0 transition-all duration-200 group-hover:w-3.5 group-hover:opacity-100"
              >
                —
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

export default function Footer() {
  const { lang } = useI18n();
  const bn = lang === 'bn';

  const [info, setInfo] = useState<StoreInfo>({});
  const [email, setEmail] = useState('');
  const [subscribedEmail, setSubscribedEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [year, setYear] = useState<number | null>(null);
  const [careState, setCareState] = useState<{ online: boolean; dhakaTime: string } | null>(null);

  const whatsapp = info.whatsappNumber || info.supportPhone || DEFAULTS.whatsapp;
  const supportEmail = info.supportEmail || DEFAULTS.email;
  const freeAbove = info.freeDeliveryAbove ?? DEFAULTS.freeAbove;
  const openHour = info.careOpenHour ?? DEFAULTS.openHour;
  const closeHour = info.careCloseHour ?? DEFAULTS.closeHour;
  const isValidEmail = EMAIL_RE.test(email.trim());

  useEffect(() => {
    let alive = true;
    api<StoreInfo>('/settings')
      .then((s) => {
        if (alive && s) setInfo(s);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    setYear(new Date().getFullYear());
    try {
      const saved = localStorage.getItem(SUB_KEY);
      if (saved) setSubscribedEmail(saved);
    } catch {}
  }, []);

  useEffect(() => {
    const check = () => {
      try {
        setCareState(getCareStatus(openHour, closeHour));
      } catch {
        setCareState({ online: true, dhakaTime: '' });
      }
    };
    check();
    const timer = setInterval(check, 60_000);
    return () => clearInterval(timer);
  }, [openHour, closeHour]);

  async function handleCopy(text: string, msgBn: string, msgEn: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(bn ? msgBn : msgEn);
    } catch {
      toast(text);
    }
  }

  async function handleSubscribe(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const clean = email.trim().toLowerCase();

    if (!EMAIL_RE.test(clean)) {
      setFormErr(bn ? 'সঠিক ইমেইল ঠিকানা দিন' : 'Please enter a valid email address');
      return;
    }

    setBusy(true);
    setFormErr('');
    try {
      await api('/newsletter', { method: 'POST', body: JSON.stringify({ email: clean }) });
      try {
        localStorage.setItem(SUB_KEY, clean);
      } catch {}
      setSubscribedEmail(clean);
      setEmail('');
      toast(
        bn
          ? 'নকশি প্রিভিলেজ ক্লাবে স্বাগতম! এক্সক্লুসিভ অফার আনলক হয়েছে ✦'
          : 'Welcome to Nokshi Privilege Club! Member perks unlocked ✦'
      );
    } catch (e: unknown) {
      setFormErr(
        e instanceof Error && e.message
          ? e.message
          : bn
            ? 'এই মুহূর্তে যুক্ত করা যায়নি, একটু পরে আবার চেষ্টা করুন'
            : 'Could not subscribe right now. Please try again shortly.'
      );
    } finally {
      setBusy(false);
    }
  }

  const assuranceItems: { title: string; desc: string; icon: ReactNode }[] = [
    {
      title: bn ? 'সারা দেশে ডেলিভারি' : 'FAST DELIVERY',
      desc: bn
        ? `${fmtMoney(freeAbove, true)}+ অর্ডারে ফ্রি শিপিং`
        : `Free above ${fmtMoney(freeAbove, false)}`,
      icon: (
        <svg {...iconProps}>
          <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7v-6z" strokeLinejoin="round" />
          <circle cx="7.5" cy="17.5" r="1.5" />
          <circle cx="17.5" cy="17.5" r="1.5" />
        </svg>
      ),
    },
    {
      title: bn ? 'সহজ পেমেন্ট' : 'EASY PAYMENTS',
      desc: bn ? 'bKash · Nagad · Rocket' : 'bKash · Nagad · Rocket',
      icon: (
        <svg {...iconProps}>
          <rect x="3" y="5" width="18" height="14" />
          <path d="M3 10h18M7 15h4" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      title: bn ? '৭ দিনে এক্সচেঞ্জ' : '7-DAY SWAP',
      desc: bn ? 'সাইজ বা পছন্দে সহজ বদল' : 'Easy size exchange',
      icon: (
        <svg {...iconProps}>
          <path d="M4 9h14l-3-3M20 15H6l3 3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
    {
      title: bn ? 'প্রিমিয়াম ফেব্রিক' : 'QUALITY WEAR',
      desc: bn ? 'দৈনন্দিন ও উৎসবের পোশাক' : 'Daily & festive wear',
      icon: (
        <svg {...iconProps}>
          <path
            d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3z"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
  ];

  const collectionLinks: ResolvedFooterLink[] = useMemo(() => {
    if (Array.isArray(info.collectionLinks) && info.collectionLinks.length > 0) {
      return info.collectionLinks
        .filter((x) => x.href)
        .map((x) => ({
          href: x.href,
          label: (bn ? x.labelBn : x.labelEn) || x.label || x.href,
        }));
    }
    return [
      { href: '/#collection', label: bn ? 'সব কালেকশন' : 'All Collections' },
      { href: '/?cat=women#collection', label: bn ? 'নারীদের পোশাক' : 'Women Wear' },
      { href: '/?cat=men#collection', label: bn ? 'পুরুষদের পোশাক' : 'Men Wear' },
      { href: '/?cat=kids#collection', label: bn ? 'কিডস পোশাক' : 'Kids Wear' },
      { href: '/wishlist', label: bn ? 'পছন্দের তালিকা' : 'Saved Wishlist' },
    ];
  }, [info.collectionLinks, bn]);

  const serviceLinks: ResolvedFooterLink[] = useMemo(() => {
    if (Array.isArray(info.serviceLinks) && info.serviceLinks.length > 0) {
      return info.serviceLinks
        .filter((x) => x.href)
        .map((x) => ({
          href: x.href,
          label: (bn ? x.labelBn : x.labelEn) || x.label || x.href,
        }));
    }
    return [
      { href: '/orders', label: bn ? 'অর্ডার ট্র্যাক করুন' : 'Track Your Order' },
      { href: '/policy#return', label: bn ? 'রিটার্ন ও এক্সচেঞ্জ' : 'Return & Exchange' },
      { href: '/policy#privacy', label: bn ? 'প্রাইভেসি পলিসি' : 'Privacy Policy' },
      { href: '/policy#contact', label: bn ? 'যোগাযোগ ও স্টোর' : 'Contact & Store' },
    ];
  }, [info.serviceLinks, bn]);

  const paymentItems = useMemo(() => {
    if (Array.isArray(info.paymentMethods) && info.paymentMethods.length > 0) {
      return info.paymentMethods;
    }
    return [
      {
        key: 'bkash' as const,
        noteBn: 'bKash পেমেন্ট সাপোর্টেড — দ্রুত ও নিরাপদ চেকআউট',
        noteEn: 'bKash supported — fast & secure mobile checkout',
      },
      {
        key: 'nagad' as const,
        noteBn: 'Nagad পেমেন্ট সাপোর্টেড — ইনস্ট্যান্ট অর্ডার কনফার্মেশন',
        noteEn: 'Nagad supported — instant order confirmation',
      },
      {
        key: 'rocket' as const,
        noteBn: 'Rocket মোবাইল ব্যাংকিং সাপোর্টেড',
        noteEn: 'Rocket mobile banking supported at checkout',
      },
      {
        key: 'cod' as const,
        noteBn: 'সারাদেশে ক্যাশ অন ডেলিভারি (COD) সুবিধা রয়েছে',
        noteEn: 'Cash on Delivery available across Bangladesh',
      },
    ];
  }, [info.paymentMethods]);

  const socials = (
    [
      { kind: 'facebook', url: info.facebookUrl, label: 'Facebook' },
      { kind: 'instagram', url: info.instagramUrl, label: 'Instagram' },
      { kind: 'youtube', url: info.youtubeUrl, label: 'YouTube' },
    ] as const
  ).filter((s) => isSafeUrl(s.url));

  const brandMain = (info.brandName || 'NOKSHI').trim();
  const brandSub = bn
    ? info.brandTaglineBn || 'নকশি · ওয়্যার'
    : info.brandTaglineEn || 'নকশি · WEAR';
  const brandDesc = bn
    ? info.brandDescriptionBn ||
      'প্রতিদিনের স্বাচ্ছন্দ্য ও উৎসবের আভিজাত্যে আধুনিক পোশাক। শার্ট, পাঞ্জাবি, কুর্তি ও উইন্টার কালেকশনের বিশ্বস্ত ঠিকানা।'
    : info.brandDescriptionEn ||
      'Modern everyday & festive clothing crafted for comfort and confidence. Shirts, panjabis, kurtis & seasonal wear.';
  const cityText = bn
    ? info.cityLabelBn || 'ঢাকা। সর্বস্বত্ব সংরক্ষিত।'
    : info.cityLabelEn || 'Dhaka. All rights reserved.';

  const statusText =
    careState === null
      ? ''
      : careState.online
        ? bn
          ? `এখন সচল · ${fmtHour(closeHour, true)} পর্যন্ত`
          : `LIVE NOW · TILL ${fmtHour(closeHour, false)}`
        : bn
          ? `খুলবে ${fmtHour(openHour, true)}-এ`
          : `OPENS ${fmtHour(openHour, false)}`;

  return (
    <footer className="mt-4 border-t border-amber-500/20 bg-gradient-to-b from-stone-50 via-amber-50/20 to-stone-100 text-stone-700 dark:border-amber-500/20 dark:from-[#140e09] dark:via-[#0e0b09] dark:to-stone-950 dark:text-stone-300 sm:mt-10">
      <div className="border-b border-amber-500/15 bg-gradient-to-r from-white via-amber-50/40 to-white dark:border-amber-500/15 dark:from-[#17100b] dark:via-[#21150c] dark:to-[#17100b]">
        <div className="mx-auto grid max-w-[1360px] grid-cols-2 gap-2 px-3 py-3 sm:gap-3 sm:px-[5%] sm:py-5 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-amber-500/15">
          {assuranceItems.map((item, idx) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.38, delay: idx * 0.05, ease: EASE_EDITORIAL }}
              className="group flex h-full min-w-0 items-center gap-2 rounded-xs border border-stone-200/80 bg-white/85 p-2 transition-all duration-300 hover:border-amber-400/50 hover:shadow-xs dark:border-stone-800/80 dark:bg-stone-900/55 sm:gap-3.5 sm:p-3 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:px-5 first:lg:pl-0 last:lg:pr-0"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xs border border-amber-500/30 bg-gradient-to-br from-[#1d130c] to-stone-950 text-amber-300 transition-transform duration-300 group-hover:scale-105 sm:h-10 sm:w-10">
                {item.icon}
              </span>
              <div className="min-w-0">
                <h4 className="truncate text-[11px] font-bold tracking-[0.04em] text-stone-950 transition-colors group-hover:text-amber-600 dark:text-stone-100 dark:group-hover:text-amber-300 sm:text-[13px] sm:tracking-[0.06em]">
                  {item.title}
                </h4>
                <p className="mt-0.5 truncate text-[11px] text-stone-600 dark:text-stone-400 sm:text-xs">
                  {item.desc}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
        className="mx-auto grid max-w-[1360px] grid-cols-2 gap-x-3.5 gap-y-4 px-3.5 py-5 sm:gap-x-4 sm:gap-y-5 sm:px-[5%] sm:py-10 lg:grid-cols-12 lg:gap-8"
      >
        <div className="col-span-2 min-w-0 lg:col-span-4">
          <Link href="/" aria-label={brandMain} className="group inline-flex items-center gap-2.5 sm:gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xs border border-amber-500/30 bg-gradient-to-br from-[#23160d] to-stone-950 text-amber-300 shadow-xs transition-transform duration-300 group-hover:scale-105 sm:h-10 sm:w-10">
              <svg
                viewBox="0 0 36 22"
                className="h-4 w-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <circle cx="18" cy="14" r="3.2" fill="currentColor" />
                <circle cx="18" cy="5" r="1.5" fill="currentColor" />
                <circle cx="11" cy="7" r="1.5" fill="currentColor" />
                <circle cx="25" cy="7" r="1.5" fill="currentColor" />
                <path d="M12 18c2-2.5 10-2.5 12 0" strokeLinecap="round" />
              </svg>
            </span>
            <div>
              <span className="block bg-gradient-to-r from-stone-950 via-amber-800 to-stone-950 bg-clip-text text-lg font-extrabold tracking-[0.2em] text-transparent dark:from-amber-200 dark:via-amber-400 dark:to-amber-200 sm:text-xl">
                {brandMain}
              </span>
              <span className="block text-[10px] font-black italic uppercase tracking-[0.28em] text-amber-600 dark:text-amber-400 sm:text-[11px] sm:tracking-[0.32em]">
                {brandSub}
              </span>
            </div>
          </Link>

          <p className="mt-2 max-w-sm text-xs leading-relaxed text-stone-600 dark:text-stone-400 sm:mt-2.5 sm:text-sm">
            {brandDesc}
          </p>

          <div className="mt-3 rounded-xs border border-amber-500/20 bg-gradient-to-br from-white to-amber-50/40 px-3 py-2.5 transition-all hover:border-amber-400/50 dark:from-stone-900/80 dark:to-[#1a120b] sm:mt-3.5 sm:px-3.5 sm:py-3">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-stone-600 dark:text-stone-400 sm:text-xs">
                {bn ? 'কাস্টমার সাপোর্ট' : 'CLIENT SUPPORT'}
              </span>
              <span
                className="inline-flex min-h-4 items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider sm:text-[11px]"
                aria-live="polite"
              >
                {careState !== null && (
                  <>
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full ${
                        careState.online ? 'animate-pulse bg-emerald-500' : 'bg-amber-500'
                      }`}
                    />
                    <span
                      className={
                        careState.online
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600'
                      }
                    >
                      {statusText}
                    </span>
                  </>
                )}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <a
                  href={`https://wa.me/${toIntlDigits(whatsapp)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-7 items-center gap-1 text-xs font-bold text-stone-900 transition hover:text-amber-600 dark:text-stone-100 dark:hover:text-amber-300 sm:text-sm"
                >
                  <span>{prettyPhone(whatsapp)}</span>
                  <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 sm:text-xs">
                    (WhatsApp) ↗
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      prettyPhone(whatsapp),
                      'হেল্পলাইন নম্বর কপি হয়েছে',
                      'Support number copied'
                    )
                  }
                  className="min-h-7 rounded-xs border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-600 transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-800 dark:text-stone-400"
                >
                  {bn ? 'কপি' : 'COPY'}
                </button>
              </div>
              <span className="text-[11px] text-stone-500 dark:text-stone-400 sm:text-xs">
                {careState?.dhakaTime
                  ? `${careState.dhakaTime} BST`
                  : `${fmtHour(openHour, bn)} – ${fmtHour(closeHour, bn)}`}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              <a
                href={`mailto:${supportEmail}`}
                className="inline-flex min-h-7 items-center truncate text-xs font-medium text-stone-700 transition hover:text-amber-600 dark:text-stone-300 dark:hover:text-amber-300 sm:text-[13px]"
              >
                {supportEmail}
              </a>
              <button
                type="button"
                onClick={() =>
                  handleCopy(supportEmail, 'ইমেইল কপি হয়েছে', 'Email copied')
                }
                className="min-h-7 rounded-xs border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-600 transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-800 dark:text-stone-400"
              >
                {bn ? 'ইমেইল কপি' : 'COPY MAIL'}
              </button>
            </div>

            {info.address && (
              <p className="mt-1 text-xs leading-snug text-stone-500 dark:text-stone-400 sm:text-[13px]">
                {info.address}
              </p>
            )}
          </div>

          {socials.length > 0 && (
            <div className="mt-2.5 flex items-center gap-2 sm:mt-3">
              {socials.map((s) => (
                <a
                  key={s.kind}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="grid h-9 w-9 place-items-center rounded-xs border border-stone-300 bg-white/80 text-stone-700 transition hover:-translate-y-0.5 hover:border-amber-500 hover:text-amber-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
                >
                  <SocialIcon kind={s.kind} />
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="col-span-1 min-w-0 border-t border-stone-200/80 pt-3 dark:border-stone-800/80 sm:pt-3.5 lg:col-span-2 lg:border-none lg:pt-0">
          <LinkColumn title={bn ? 'কালেকশন' : 'COLLECTIONS'} links={collectionLinks} />
        </div>
        <div className="col-span-1 min-w-0 border-t border-stone-200/80 pt-3 dark:border-stone-800/80 sm:pt-3.5 lg:col-span-2 lg:border-none lg:pt-0">
          <LinkColumn title={bn ? 'সহায়তা ও নীতিমালা' : 'CLIENT SERVICE'} links={serviceLinks} />
        </div>

        <div className="col-span-2 min-w-0 border-t border-stone-200/80 pt-3 dark:border-stone-800/80 sm:pt-3.5 lg:col-span-4 lg:border-none lg:pt-0">
          <h3 className="bg-gradient-to-r from-stone-900 via-amber-800 to-stone-900 bg-clip-text text-xs font-extrabold uppercase tracking-[0.14em] text-transparent dark:from-amber-200 dark:via-amber-400 dark:to-stone-200 sm:text-[13px] sm:tracking-[0.16em]">
            {bn ? 'নকশি প্রিভিলেজ ক্লাব' : 'THE NOKSHI PRIVILEGE LIST'}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400 sm:mt-1.5 sm:text-sm">
            {bn
              ? 'নতুন পোশাক ও এক্সক্লুসিভ ডিসকাউন্টের খবর সবার আগে পেতে যুক্ত হোন।'
              : 'Receive early access to new clothing drops, restocks, and member-only offers.'}
          </p>

          {subscribedEmail ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mt-2.5 rounded-xs border border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-amber-400/10 to-transparent px-3 py-2 text-xs sm:px-3.5 sm:py-2.5 sm:text-[13px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-stone-900 dark:text-amber-200">
                  ✦ {bn ? 'প্রিভিলেজ মেম্বার অ্যাক্টিভ' : 'PRIVILEGE ACCESS ACTIVE'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSubscribedEmail(null);
                    setFormErr('');
                    try {
                      localStorage.removeItem(SUB_KEY);
                    } catch {}
                  }}
                  className="text-[11px] font-semibold uppercase tracking-wider text-stone-600 underline hover:text-amber-600 dark:text-stone-400 sm:text-xs"
                >
                  {bn ? 'অন্য ইমেইল' : 'USE ANOTHER'}
                </button>
              </div>
              <p className="mt-0.5 truncate text-xs text-stone-600 dark:text-stone-400">
                {subscribedEmail}
              </p>
              {info.heroPromoCode && (
                <div className="mt-1 flex items-center gap-2">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                    {bn ? 'মেম্বার কুপন:' : 'Member Code:'}{' '}
                    <span className="font-mono">{info.heroPromoCode}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        info.heroPromoCode!,
                        'কুপন কোড কপি হয়েছে',
                        'Promo code copied'
                      )
                    }
                    className="rounded-xs border border-amber-500/40 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 transition hover:bg-amber-500/15 dark:text-amber-300"
                  >
                    {bn ? 'কপি' : 'COPY'}
                  </button>
                </div>
              )}
            </motion.div>
          ) : (
            <form onSubmit={handleSubscribe} noValidate className="mt-2 sm:mt-2.5">
              <div className="flex flex-row gap-0">
                <label htmlFor="footer-email" className="sr-only">
                  {bn ? 'ইমেইল ঠিকানা' : 'Email address'}
                </label>
                <input
                  id="footer-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (formErr) setFormErr('');
                  }}
                  aria-invalid={!!formErr}
                  aria-describedby={formErr ? 'footer-email-err' : undefined}
                  placeholder={bn ? 'আপনার ইমেইল ঠিকানা...' : 'Enter your email address...'}
                  className={`min-h-10 min-w-0 flex-1 rounded-l-xs border border-r-0 bg-white px-3 py-2 text-xs outline-none transition focus:border-amber-500 dark:bg-stone-900 sm:min-h-11 sm:px-3.5 sm:text-sm ${
                    formErr
                      ? 'border-red-400 dark:border-red-500'
                      : isValidEmail
                        ? 'border-emerald-500/70'
                        : 'border-stone-300 dark:border-stone-700'
                  }`}
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-10 shrink-0 rounded-r-xs bg-gradient-to-r from-[#26170c] via-stone-950 to-[#26170c] px-3.5 py-2 text-xs font-bold uppercase tracking-[0.14em] text-amber-300 transition-all duration-300 hover:brightness-125 active:scale-95 disabled:opacity-50 dark:from-amber-300 dark:via-amber-400 dark:to-amber-300 dark:text-stone-950 sm:min-h-11 sm:px-5"
                >
                  {busy ? '...' : bn ? 'যুক্ত হন' : 'JOIN'}
                </button>
              </div>
              {formErr && (
                <p
                  id="footer-email-err"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-red-500"
                >
                  {formErr}
                </p>
              )}
            </form>
          )}

          <div className="mt-3 flex flex-col gap-1.5 sm:mt-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-stone-500 dark:text-stone-400 sm:text-xs">
              {bn ? 'পেমেন্ট মাধ্যম:' : 'PAYMENTS:'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {paymentItems.map((pm) => (
                <PaymentBadge
                  key={pm.key}
                  kind={pm.key}
                  label={pm.label}
                  onSelect={() =>
                    toast(
                      (bn ? pm.noteBn : pm.noteEn) ||
                        (bn ? 'নিরাপদ পেমেন্ট সুবিধা রয়েছে' : 'Secure payment supported')
                    )
                  }
                />
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      <div className="border-t border-amber-500/15 bg-gradient-to-r from-[#140e09] via-[#1f140c] to-[#140e09] text-stone-300">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-2 py-3 pl-3.5 pr-16 text-xs sm:gap-3 sm:px-[5%] sm:py-4 sm:text-[13px]">
          <p className="truncate text-stone-300">
            © <span suppressHydrationWarning>{year ?? ''}</span>{' '}
            <span className="font-bold text-white">{brandMain}</span>{' '}
            <span className="font-extrabold italic text-amber-300">WEAR</span>
            <span className="hidden sm:inline">{` · ${cityText}`}</span>
          </p>

          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="group inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-xs border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300 transition hover:border-amber-300 hover:bg-amber-400 hover:text-stone-950 active:scale-95 sm:px-3 sm:text-xs"
          >
            <span>{bn ? 'উপরে' : 'TOP'}</span>
            <span
              aria-hidden="true"
              className="transition-transform duration-300 group-hover:-translate-y-0.5"
            >
              ↑
            </span>
          </button>
        </div>
      </div>
    </footer>
  );
}