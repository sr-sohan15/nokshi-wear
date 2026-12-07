'use client';
import { ReactNode, createContext, useContext, useEffect, useState } from 'react';

const D = {
  bn: {
    login: 'লগইন',
    logout: 'লগআউট',
    admin: 'অ্যাডমিন',
    add: 'ব্যাগে নিন',
    out: 'স্টক নেই',
    all: 'সব',
    men: 'পুরুষ',
    women: 'নারী',
    kids: 'শিশু',
    search: 'পোশাক খুঁজুন...',
    hero: 'আপনার স্টাইল, আপনার',
    heroSub: 'সেরা ফ্যাশন · ক্যাশ অন ডেলিভারি · সারা বাংলাদেশে',
    recs: 'আপনার জন্য বাছাই',
    review: 'আপনার রিভিউ লিখুন',
    send: 'পাঠান',
    rvOk: 'ধন্যবাদ! যাচাইয়ের পর রিভিউ দেখাবে।',
    loginRv: 'রিভিউ দিতে লগইন করুন',
    noRev: 'এখনো কোনো রিভিউ নেই',
    none: 'মিল পাওয়া যায়নি',
    ai: 'AI স্টাইলিস্ট',
    chatPh: 'কী খুঁজছেন? বলুন...',
    clear: 'সব দেখুন',
    track: 'অর্ডার ট্র্যাক',
    orders: 'আমার অর্ডার',
    phone: 'মোবাইল নম্বর',
    ref: 'অর্ডার নম্বর (৬ অক্ষর)',
    check: 'দেখুন',
  },
  en: {
    login: 'Login',
    logout: 'Logout',
    admin: 'Admin',
    add: 'Add to bag',
    out: 'Out of stock',
    all: 'All',
    men: 'Men',
    women: 'Women',
    kids: 'Kids',
    search: 'Search clothes...',
    hero: 'Your style, your',
    heroSub: 'Premium fashion · Cash on delivery · All over Bangladesh',
    recs: 'Picked for you',
    review: 'Write your review',
    send: 'Send',
    rvOk: 'Thanks! Your review shows after approval.',
    loginRv: 'Login to review',
    noRev: 'No reviews yet',
    none: 'No match found',
    ai: 'AI Stylist',
    chatPh: 'What are you looking for?',
    clear: 'Show all',
    track: 'Track order',
    orders: 'My orders',
    phone: 'Mobile number',
    ref: 'Order no. (6 chars)',
    check: 'Check',
  },
} as const;

type K = keyof typeof D.bn;
type Lang = 'bn' | 'en';

const Ctx = createContext<{ lang: Lang; t: (k: K) => string; toggle: () => void }>(null!);

export const useI18n = () => useContext(Ctx);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>('en');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('lang');
      if (saved === 'en' || saved === 'bn') {
        setLang(saved);
        document.documentElement.lang = saved;
      } else {
        document.documentElement.lang = 'en';
      }
    } catch {
      /* ignore storage access errors */
    }
  }, []);

  const toggle = () => {
    setLang((prev) => {
      const next: Lang = prev === 'bn' ? 'en' : 'bn';
      try {
        localStorage.setItem('lang', next);
      } catch {
        /* ignore storage access errors */
      }
      document.documentElement.lang = next;
      return next;
    });
  };

  return (
    <Ctx.Provider value={{ lang, t: (k) => D[lang][k], toggle }}>
      {children}
    </Ctx.Provider>
  );
}