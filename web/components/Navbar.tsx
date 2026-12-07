'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useWish } from '@/lib/wish';
import { useI18n } from '@/lib/i18n';
import { User } from '@/lib/types';

type CustomNavItem = {
  cat?: string;
  href: string;
  labelBn?: string;
  labelEn?: string;
  badgeBn?: string;
  badgeEn?: string;
};

type NavSettings = {
  brandName?: string;
  brandTaglineBn?: string;
  brandTaglineEn?: string;
  freeDeliveryAbove?: number;
  heroPromoCode?: string;
  heroPromoPercent?: number;
  tickerIntervalMs?: number;
  bannerActive?: boolean;
  bannerText?: string;
  bannerTextBn?: string;
  announcementsBn?: string[];
  announcementsEn?: string[];
  navLinks?: CustomNavItem[];
};

type SearchProductItem = {
  _id?: string;
  id?: string;
  slug?: string;
  name?: string;
  nameBn?: string;
  title?: string;
  price?: number;
  image?: string;
  img?: string;
  photo?: string;
  thumbnail?: string;
  coverImage?: string;
  images?: string[];
  imgs?: string[];
  category?: string;
  tags?: string[];
  isActive?: boolean;
};

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  ''
)
  .replace(/\/api\/?$/i, '')
  .replace(/\/+$/, '');

const RECENT_SEARCH_KEY = 'nokshi_recent_searches_v1';

const CATEGORY_LABELS: Record<string, { bn: string; en: string }> = {
  women: { bn: 'নারী', en: 'WOMEN' },
  men: { bn: 'পুরুষ', en: 'MEN' },
  kids: { bn: 'কিডস', en: 'KIDS' },
  winter: { bn: 'উইন্টার', en: 'WINTER' },
  accessories: { bn: 'অ্যাক্সেসরিজ', en: 'ACCESSORIES' },
};

function resolveProductImage(item: SearchProductItem): string {
  const raw =
    item.image ||
    item.img ||
    item.photo ||
    item.thumbnail ||
    item.coverImage ||
    item.images?.[0] ||
    item.imgs?.[0] ||
    '';

  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) return trimmed;

  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return API_BASE ? `${API_BASE}${cleanPath}` : cleanPath;
}

function SuggestionThumb({
  src,
  alt,
  fallbackLabel,
}: {
  src: string;
  alt: string;
  fallbackLabel: string;
}) {
  const [failed, setFailed] = useState(!src);

  useEffect(() => {
    setFailed(!src);
  }, [src]);

  if (failed || !src) {
    return (
      <span
        aria-hidden="true"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-2xs border border-amber-500/25 bg-gradient-to-br from-[#23160d] to-stone-950 text-xs font-extrabold uppercase text-amber-300"
      >
        {fallbackLabel.slice(0, 1) || '✦'}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-10 w-10 shrink-0 rounded-2xs border border-stone-200/80 bg-stone-100 object-cover dark:border-stone-800 dark:bg-stone-900"
    />
  );
}

function NavbarInner() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { cart } = useCart();
  const { w } = useWish();
  const { lang, toggle: toggleLang } = useI18n();

  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<NavSettings>({});
  const [allProducts, setAllProducts] = useState<SearchProductItem[]>([]);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [dark, setDark] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [activeSuggestIdx, setActiveSuggestIdx] = useState(-1);
  const [tickerIndex, setTickerIndex] = useState(0);
  const [tickerVisible, setTickerVisible] = useState(true);
  const [activeCat, setActiveCat] = useState<string>('all');

  const headerRef = useRef<HTMLElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const searchAreaRef = useRef<HTMLDivElement>(null);
  const searchToggleBtnRef = useRef<HTMLButtonElement>(null);
  const quickInputRef = useRef<HTMLInputElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const bn = lang === 'bn';
  const cartEntries = useMemo(() => Object.entries(cart || {}), [cart]);
  const cartCount = useMemo(
    () => cartEntries.reduce((sum, [, qty]) => sum + Number(qty || 0), 0),
    [cartEntries]
  );

  const cartSubtotal = useMemo(() => {
    if (cartEntries.length === 0 || allProducts.length === 0) return 0;
    const priceById = new Map<string, number>();
    for (const p of allProducts) {
      const id = p._id || p.id;
      if (id && typeof p.price === 'number') {
        priceById.set(String(id), p.price);
      }
    }
    return cartEntries.reduce((sum, [key, qty]) => {
      const baseId = key.split(':')[0];
      const unitPrice = priceById.get(baseId) ?? 0;
      return sum + unitPrice * Number(qty || 0);
    }, 0);
  }, [cartEntries, allProducts]);

  const freeAbove = settings.freeDeliveryAbove ?? 3000;
  const remainingForFree = Math.max(0, freeAbove - cartSubtotal);
  const freeShippingPct =
    freeAbove > 0 ? Math.min(100, Math.round((cartSubtotal / freeAbove) * 100)) : 100;
  const tickerInterval = Math.max(2400, settings.tickerIntervalMs ?? 3800);

  const fetchSettings = useCallback(() => {
    api<NavSettings>('/settings')
      .then((res) => {
        if (res) setSettings(res);
      })
      .catch(() => {});
  }, []);

  const fetchProducts = useCallback(() => {
    api<
      | SearchProductItem[]
      | { products?: SearchProductItem[]; items?: SearchProductItem[]; data?: SearchProductItem[] }
    >('/products')
      .then((res) => {
        const rawList = Array.isArray(res) ? res : res?.products || res?.items || res?.data || [];
        const activeOnly = rawList.filter((item) => item.isActive !== false);
        setAllProducts(activeOnly);
        setProductsLoaded(true);
      })
      .catch(() => {
        setProductsLoaded(true);
      });
  }, []);

  const fetchMe = useCallback(() => {
    api<{ user: User | null }>('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setUser(null));
  }, []);

  useEffect(() => {
    const paramCat = searchParams?.get('cat') || 'all';
    setActiveCat(paramCat);
    const paramQ = searchParams?.get('q');
    if (typeof paramQ === 'string') {
      setQuickQuery(paramQ);
    }
  }, [searchParams, pathname]);

  useEffect(() => {
    fetchSettings();
    fetchProducts();
  }, [fetchSettings, fetchProducts]);

  useEffect(() => {
    fetchMe();
  }, [pathname, fetchMe]);

  useEffect(() => {
    const onCatEvent = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) setActiveCat(detail);
    };
    const onSettingsUpdated = () => fetchSettings();
    const onProductsUpdated = () => fetchProducts();
    const onAuthChanged = () => fetchMe();

    window.addEventListener('nokshi:category-change', onCatEvent);
    window.addEventListener('nokshi:settings-updated', onSettingsUpdated);
    window.addEventListener('nokshi:products-updated', onProductsUpdated);
    window.addEventListener('nokshi:auth-changed', onAuthChanged);

    return () => {
      window.removeEventListener('nokshi:category-change', onCatEvent);
      window.removeEventListener('nokshi:settings-updated', onSettingsUpdated);
      window.removeEventListener('nokshi:products-updated', onProductsUpdated);
      window.removeEventListener('nokshi:auth-changed', onAuthChanged);
    };
  }, [fetchSettings, fetchProducts, fetchMe]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_SEARCH_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setRecentSearches(parsed.slice(0, 5));
      }
    } catch {}
  }, []);

  const saveRecentSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(
        0,
        5
      );
      try {
        localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const discoveredCategories = useMemo(() => {
    const set = new Set<string>();
    for (const p of allProducts) {
      const key = (p.category || '').trim().toLowerCase();
      if (key) set.add(key);
    }
    return Array.from(set);
  }, [allProducts]);

  const suggestions = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];

    const matched = allProducts.filter((item) => {
      const haystack = [
        item.name,
        item.nameBn,
        item.title,
        item.category,
        ...(Array.isArray(item.tags) ? item.tags : []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    return matched.slice(0, 6);
  }, [quickQuery, allProducts]);

  const announcements = useMemo(() => {
    const dynamicFreeLineBn =
      cartSubtotal > 0
        ? remainingForFree === 0
          ? '🎉 অভিনন্দন! আপনার অর্ডারে ফ্রি ডেলিভারি আনলক হয়েছে'
          : `আর মাত্র ৳${remainingForFree.toLocaleString('bn-BD')} যোগ করলেই পাচ্ছেন ফ্রি ডেলিভারি`
        : `নকশি ওয়্যার · ৳${freeAbove.toLocaleString('bn-BD')}+ অর্ডারে ফ্রি ডেলিভারি`;

    const dynamicFreeLineEn =
      cartSubtotal > 0
        ? remainingForFree === 0
          ? '🎉 CONGRATS! COMPLIMENTARY SHIPPING UNLOCKED FOR YOUR BAG'
          : `ADD ৳${remainingForFree.toLocaleString('en-US')} MORE TO UNLOCK FREE SHIPPING`
        : `NOKSHI WEAR · COMPLIMENTARY SHIPPING ABOVE ৳${freeAbove.toLocaleString('en-US')}`;

    const baseBn = settings.announcementsBn?.length
      ? settings.announcementsBn
      : [
          ...(settings.bannerActive !== false && settings.bannerTextBn ? [settings.bannerTextBn] : []),
          settings.heroPromoCode
            ? `বিশেষ অফার: ${settings.heroPromoCode} কোডে সর্বোচ্চ ${
                settings.heroPromoPercent?.toLocaleString('bn-BD') ?? '৪০'
              }% ছাড়`
            : 'উইন্টার কালেকশন লাইভ · সারাদেশে এক্সপ্রেস কুরিয়ার',
          'বিকাশ, নগদ, রকেট ও ক্যাশ অন ডেলিভারি সুবিধা',
        ];

    const baseEn = settings.announcementsEn?.length
      ? settings.announcementsEn
      : [
          ...(settings.bannerActive !== false && settings.bannerText ? [settings.bannerText] : []),
          settings.heroPromoCode
            ? `EXCLUSIVE: USE CODE ${settings.heroPromoCode} FOR UP TO ${
                settings.heroPromoPercent ?? 40
              }% OFF`
            : 'WINTER EDITION LIVE · EXPRESS DISPATCH ACROSS BANGLADESH',
          'BKASH · NAGAD · ROCKET & CASH ON DELIVERY AVAILABLE',
        ];

    return bn ? [dynamicFreeLineBn, ...baseBn] : [dynamicFreeLineEn, ...baseEn];
  }, [
    bn,
    cartSubtotal,
    remainingForFree,
    freeAbove,
    settings.announcementsBn,
    settings.announcementsEn,
    settings.bannerActive,
    settings.bannerTextBn,
    settings.bannerText,
    settings.heroPromoCode,
    settings.heroPromoPercent,
  ]);

  useEffect(() => {
    if (announcements.length <= 1) return;
    let fadeTimeout: ReturnType<typeof setTimeout> | undefined;
    const interval = setInterval(() => {
      setTickerVisible(false);
      fadeTimeout = setTimeout(() => {
        setTickerIndex((prev) => (prev + 1) % announcements.length);
        setTickerVisible(true);
      }, 220);
    }, tickerInterval);

    return () => {
      clearInterval(interval);
      if (fadeTimeout) clearTimeout(fadeTimeout);
    };
  }, [announcements.length, tickerInterval]);

  useEffect(() => {
    setTickerIndex(0);
    setTickerVisible(true);
  }, [bn, cartSubtotal > 0, remainingForFree === 0]);

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = saved ? saved === 'dark' : prefersDark;
    setDark(isDark);
    document.documentElement.classList.toggle('dark', isDark);
  }, []);

  useEffect(() => {
    let rafId = 0;

    const syncScrollUI = () => {
      rafId = 0;
      const y = window.scrollY;
      if (headerRef.current) {
        headerRef.current.classList.toggle('shadow-md', y > 16);
      }
      if (progressBarRef.current) {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const pct = docHeight > 0 ? Math.min(100, Math.max(0, (y / docHeight) * 100)) : 0;
        progressBarRef.current.style.transform = `scaleX(${pct / 100})`;
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(syncScrollUI);
      }
    };

    syncScrollUI();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
    setSearchOpen(false);
    setActiveSuggestIdx(-1);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
        setActiveSuggestIdx(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      const target = e.target as Node;
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountOpen(false);
      }
      if (
        searchOpen &&
        searchAreaRef.current &&
        !searchAreaRef.current.contains(target) &&
        !searchToggleBtnRef.current?.contains(target)
      ) {
        setSearchOpen(false);
        setActiveSuggestIdx(-1);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [searchOpen]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
  }

  async function handleLogout() {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {}
    setUser(null);
    setAccountOpen(false);
    setMenuOpen(false);
    window.dispatchEvent(new CustomEvent('nokshi:auth-changed'));
    router.push('/');
    router.refresh();
  }

  function handleSearchClick() {
    setMenuOpen(false);
    setAccountOpen(false);
    setSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        if (!productsLoaded) fetchProducts();
        window.setTimeout(() => quickInputRef.current?.focus(), 80);
      } else {
        setActiveSuggestIdx(-1);
      }
      return next;
    });
  }

  function executeSearch(term: string) {
    const cleanTerm = term.trim();
    setQuickQuery(cleanTerm);
    setSearchOpen(false);
    setActiveSuggestIdx(-1);

    if (cleanTerm) {
      saveRecentSearch(cleanTerm);
    }

    if (pathname === '/') {
      if (cleanTerm) {
        setActiveCat('all');
        window.dispatchEvent(new CustomEvent('nokshi:search-submit', { detail: cleanTerm }));
        document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.dispatchEvent(new CustomEvent('nokshi:search-clear'));
      }
    } else if (cleanTerm) {
      router.push(`/?cat=all&q=${encodeURIComponent(cleanTerm)}#collection`);
    } else {
      router.push('/#collection');
    }
  }

  function handleQuickSearchSubmit(e: FormEvent) {
    e.preventDefault();
    if (searchOpen && activeSuggestIdx >= 0 && suggestions[activeSuggestIdx]) {
      const chosen = suggestions[activeSuggestIdx];
      executeSearch(chosen.name || chosen.title || chosen.nameBn || quickQuery);
      return;
    }
    executeSearch(quickQuery);
  }

  const navLinks = useMemo(() => {
    if (Array.isArray(settings.navLinks) && settings.navLinks.length > 0) {
      return settings.navLinks
        .filter((x) => x.href)
        .map((x, i) => {
          const catKey = (x.cat || (x.href.includes('/orders') ? 'orders' : `custom-${i}`)).toLowerCase();
          return {
            cat: catKey,
            href: x.href,
            labelBn: x.labelBn || x.labelEn || x.href,
            labelEn: x.labelEn || x.labelBn || x.href,
            badge: (bn ? x.badgeBn : x.badgeEn) || '',
          };
        });
    }

    const baseCats = ['women', 'men', 'kids'];
    const extraCats = discoveredCategories.filter((c) => c !== 'all' && !baseCats.includes(c));
    const orderedCats = [...baseCats, ...extraCats].slice(0, 5);

    return [
      {
        cat: 'all',
        href: '/?cat=all#collection',
        labelBn: 'সব কালেকশন',
        labelEn: 'ALL',
        badge: '',
      },
      ...orderedCats.map((cat) => {
        const meta = CATEGORY_LABELS[cat] || {
          bn: cat.charAt(0).toUpperCase() + cat.slice(1),
          en: cat.toUpperCase(),
        };
        return {
          cat,
          href: `/?cat=${encodeURIComponent(cat)}#collection`,
          labelBn: meta.bn,
          labelEn: meta.en,
          badge: cat === 'kids' ? (bn ? 'শীত' : 'NEW') : '',
        };
      }),
      {
        cat: 'orders',
        href: '/orders',
        labelBn: 'অর্ডার ট্র্যাক',
        labelEn: 'TRACK ORDER',
        badge: '',
      },
    ];
  }, [settings.navLinks, bn, discoveredCategories]);

  const rawBrand = (settings.brandName || 'NOKSHI').trim();
  const brandParts = rawBrand.split(/\s+/).filter(Boolean);
  const hasTwoWords = brandParts.length >= 2;
  const brandMain = hasTwoWords ? brandParts[0] : rawBrand;
  const brandSub = bn
    ? settings.brandTaglineBn || 'ওয়্যার'
    : settings.brandTaglineEn || (hasTwoWords ? brandParts.slice(1).join(' ') : 'WEAR');

  return (
    <>
      <header
        ref={headerRef}
        style={{ transform: 'translateZ(0)' }}
        className="sticky top-0 z-40 w-full bg-white dark:bg-stone-950"
      >
        {/* Top Announcement Ticker */}
        <div className="border-b border-amber-500/20 bg-gradient-to-r from-[#0e0b09] via-[#24160c] to-[#0e0b09] text-stone-100">
          <div className="px-3 py-1.5 sm:px-[5%] sm:py-2">
            <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden sm:gap-2">
                <span className="shrink-0 text-[11px] text-amber-400 sm:text-xs">✦</span>
                <p
                  className={`truncate font-medium transition-opacity duration-200 ${
                    bn
                      ? 'text-[11px] tracking-normal sm:text-[13px]'
                      : 'text-[10px] uppercase tracking-[0.1em] sm:text-xs sm:tracking-[0.14em]'
                  } ${tickerVisible ? 'opacity-100' : 'opacity-0'}`}
                >
                  {announcements[tickerIndex % announcements.length]}
                </p>
              </div>

              <div className="hidden shrink-0 items-center gap-2 sm:flex">
                <button
                  type="button"
                  onClick={toggleLang}
                  className="rounded-sm border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold tracking-normal text-amber-300 transition hover:border-amber-300 hover:bg-amber-500/20 active:scale-95"
                >
                  {bn ? 'ENGLISH' : 'বাংলা'}
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle Theme"
                  className="rounded-sm border border-stone-700/90 bg-stone-900/90 px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.1em] text-stone-200 transition hover:border-amber-400/40 hover:text-amber-200 active:scale-95"
                >
                  {dark ? (bn ? 'লাইট' : 'LIGHT') : bn ? 'ডার্ক' : 'DARK'}
                </button>
              </div>
            </div>
          </div>

          {cartSubtotal > 0 && (
            <div className="h-[2px] w-full bg-stone-800/80">
              <div
                style={{ width: `${freeShippingPct}%` }}
                className={`h-full transition-[width] duration-300 ${
                  remainingForFree === 0 ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
            </div>
          )}
        </div>

        {/* Main Navigation Bar */}
        <div className="relative border-b border-stone-200/80 px-2.5 dark:border-stone-800/80 sm:px-[5%]">
          <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-1.5 sm:h-[74px] sm:gap-4">
            {/* Left: Mobile Menu + Brand Logo */}
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-3.5">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label={bn ? 'মেনু খুলুন' : 'Open Menu'}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xs text-stone-900 transition hover:bg-stone-100 hover:text-amber-600 active:scale-95 dark:text-stone-100 dark:hover:bg-stone-900 sm:h-10 sm:w-10 lg:hidden"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  aria-hidden="true"
                >
                  <path d="M3 7h18M3 12h18M3 17h12" strokeLinecap="round" />
                </svg>
              </button>

              <Link
                href="/"
                onClick={() => {
                  setActiveCat('all');
                  setQuickQuery('');
                  setSearchOpen(false);
                  setActiveSuggestIdx(-1);
                  window.dispatchEvent(new CustomEvent('nokshi:search-clear'));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-label={`${brandMain} ${brandSub}`}
                className="group flex h-10 shrink-0 flex-col items-center justify-center whitespace-nowrap rounded-xs border border-amber-500/30 bg-gradient-to-br from-[#1f140c] via-[#120e0b] to-stone-950 px-2.5 text-center leading-none shadow-xs transition hover:border-amber-400/60 sm:h-14 sm:px-5"
              >
                <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-white transition group-hover:text-amber-100 sm:text-sm sm:tracking-[0.26em]">
                  {brandMain}
                </span>
                <span className="mt-1 text-[8px] font-black italic uppercase tracking-[0.22em] text-amber-300 transition group-hover:text-amber-200 sm:text-[10px] sm:tracking-[0.34em]">
                  {brandSub}
                </span>
              </Link>
            </div>

            {/* Center: Clean Category & Route Links */}
            <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex xl:gap-9">
              {navLinks.map((item) => {
                const isActive =
                  item.cat === 'orders'
                    ? pathname === '/orders'
                    : pathname === '/' && activeCat === item.cat;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => {
                      if (item.cat !== 'orders') setActiveCat(item.cat);
                    }}
                    className={`relative inline-flex items-center gap-1.5 whitespace-nowrap py-2 font-semibold transition-colors hover:text-amber-600 dark:hover:text-amber-300 ${
                      bn ? 'text-[13px] tracking-normal' : 'text-xs uppercase tracking-[0.16em]'
                    } ${
                      isActive
                        ? 'text-amber-600 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-amber-500 dark:text-amber-300'
                        : 'text-stone-800 dark:text-stone-200'
                    }`}
                  >
                    <span>{bn ? item.labelBn : item.labelEn}</span>
                    {item.badge && (
                      <span className="rounded-xs bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-amber-700 dark:text-amber-300">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right: Search + Account + Wishlist + Bag */}
            <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
              <button
                ref={searchToggleBtnRef}
                type="button"
                onClick={handleSearchClick}
                aria-expanded={searchOpen}
                aria-label={bn ? 'সার্চ' : 'Search'}
                className={`grid h-9 w-9 place-items-center rounded-xs transition active:scale-95 sm:h-10 sm:w-10 ${
                  searchOpen
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                    : 'text-stone-800 hover:text-amber-600 dark:text-stone-200 dark:hover:text-amber-300'
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-[18px] w-[18px] sm:h-5 sm:w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                </svg>
              </button>

              <div ref={accountRef} className="relative">
                {user ? (
                  <button
                    type="button"
                    onClick={() => setAccountOpen((o) => !o)}
                    aria-label={bn ? 'অ্যাকাউন্ট' : 'Account'}
                    className="relative grid h-9 w-9 place-items-center text-stone-800 transition hover:text-amber-600 active:scale-95 dark:text-stone-200 dark:hover:text-amber-300 sm:h-10 sm:w-10"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-[18px] w-[18px] sm:h-5 sm:w-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.65"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="8" r="4" />
                      <path d="M4 20c1.8-4 14.2-4 16 0" strokeLinecap="round" />
                    </svg>
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-stone-950 sm:right-2 sm:top-2" />
                  </button>
                ) : (
                  <Link
                    href="/login"
                    aria-label={bn ? 'লগইন' : 'Login'}
                    className="grid h-9 w-9 place-items-center text-stone-800 transition hover:text-amber-600 active:scale-95 dark:text-stone-200 dark:hover:text-amber-300 sm:h-10 sm:w-10"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-[18px] w-[18px] sm:h-5 sm:w-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.65"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="8" r="4" />
                      <path d="M4 20c1.8-4 14.2-4 16 0" strokeLinecap="round" />
                    </svg>
                  </Link>
                )}

                <AnimatePresence>
                  {user && accountOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.18 }}
                      className="absolute right-0 top-full z-50 mt-2 w-56 border border-stone-200 bg-white p-2 shadow-xl dark:border-stone-800 dark:bg-stone-950"
                    >
                      <div className="border-b border-stone-100 px-3 py-2 dark:border-stone-900">
                        <p className="truncate text-xs font-bold text-stone-900 dark:text-stone-100">
                          {user.name}
                        </p>
                        <p className="truncate text-[11px] text-stone-400">{user.email}</p>
                      </div>
                      <Link
                        href="/orders"
                        onClick={() => setAccountOpen(false)}
                        className="mt-1 block px-3 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-50 hover:text-amber-600 dark:text-stone-300 dark:hover:bg-stone-900"
                      >
                        {bn ? 'আমার অর্ডারসমূহ' : 'My Orders'}
                      </Link>
                      <Link
                        href="/wishlist"
                        onClick={() => setAccountOpen(false)}
                        className="block px-3 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-50 hover:text-amber-600 dark:text-stone-300 dark:hover:bg-stone-900"
                      >
                        {bn ? `উইশলিস্ট (${w.length})` : `Wishlist (${w.length})`}
                      </Link>
                      <Link
                        href="/cart"
                        onClick={() => setAccountOpen(false)}
                        className="block px-3 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-50 hover:text-amber-600 dark:text-stone-300 dark:hover:bg-stone-900"
                      >
                        {bn ? `শপিং ব্যাগ (${cartCount})` : `Shopping Bag (${cartCount})`}
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-1 w-full border-t border-stone-100 px-3 py-2 text-left text-xs font-semibold text-red-600 transition hover:bg-red-50/60 dark:border-stone-900 dark:hover:bg-red-950/30"
                      >
                        {bn ? 'লগআউট' : 'Sign Out'}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Link
                href="/wishlist"
                aria-label={bn ? 'উইশলিস্ট' : 'Wishlist'}
                className="relative grid h-9 w-9 place-items-center text-stone-800 transition hover:text-amber-600 active:scale-95 dark:text-stone-200 dark:hover:text-amber-300 sm:h-10 sm:w-10"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-[18px] w-[18px] sm:h-5 sm:w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  aria-hidden="true"
                >
                  <path d="M12 20.5s-7-4.35-9.33-9.02C1.27 8.67 2.86 5 6.5 5c2.04 0 3.75 1.07 4.72 2.66a.9.9 0 0 0 1.56 0C13.75 6.07 15.46 5 17.5 5c3.64 0 5.23 3.67 3.83 6.48C19 16.15 12 20.5 12 20.5z" />
                </svg>
                {w.length > 0 && (
                  <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-stone-900 px-1 text-[9px] font-bold text-white dark:bg-stone-100 dark:text-stone-950 sm:top-1.5">
                    {w.length}
                  </span>
                )}
              </Link>

              <Link
                href="/cart"
                aria-label={bn ? 'শপিং ব্যাগ' : 'Shopping Bag'}
                className="relative grid h-9 w-9 place-items-center text-stone-800 transition hover:text-amber-600 active:scale-95 dark:text-stone-200 dark:hover:text-amber-300 sm:h-10 sm:w-10"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-[18px] w-[18px] sm:h-5 sm:w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  aria-hidden="true"
                >
                  <path d="M6 8h12l1 12H5L6 8Z" strokeLinejoin="round" />
                  <path d="M9 8V6a3 3 0 0 1 6 0v2" strokeLinecap="round" />
                </svg>
                {cartCount > 0 && (
                  <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-stone-950 sm:top-1.5">
                    {cartCount}
                  </span>
                )}
              </Link>
            </div>
          </div>

          {/* Scroll Progress Line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-transparent"
          >
            <div
              ref={progressBarRef}
              style={{ transform: 'scaleX(0)' }}
              className="h-full w-full origin-left bg-gradient-to-r from-amber-400 via-amber-500 to-amber-300"
            />
          </div>
        </div>

        {/* Expandable Live Search & Recent Queries */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              ref={searchAreaRef}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden border-b border-amber-500/25 bg-stone-50 px-3.5 dark:bg-stone-900 sm:px-[5%]"
            >
              <div className="mx-auto max-w-[1440px] py-2.5">
                <form onSubmit={handleQuickSearchSubmit} className="flex items-center gap-2">
                  <div className="relative flex min-w-0 flex-1 items-center">
                    <input
                      ref={quickInputRef}
                      type="text"
                      value={quickQuery}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown' && suggestions.length > 0) {
                          e.preventDefault();
                          setActiveSuggestIdx((prev) => (prev + 1) % suggestions.length);
                        } else if (e.key === 'ArrowUp' && suggestions.length > 0) {
                          e.preventDefault();
                          setActiveSuggestIdx(
                            (prev) => (prev - 1 + suggestions.length) % suggestions.length
                          );
                        }
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuickQuery(val);
                        setActiveSuggestIdx(-1);
                        window.dispatchEvent(new CustomEvent('nokshi:search-change', { detail: val }));
                      }}
                      placeholder={
                        bn
                          ? 'পাঞ্জাবি, শাড়ি, শার্ট বা কালেকশন খুঁজুন...'
                          : 'Search Panjabi, Saree, Shirt or collections...'
                      }
                      className="min-h-10 w-full rounded-xs border border-stone-300 bg-white pl-3.5 pr-8 text-sm outline-none transition focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
                    />
                    {quickQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickQuery('');
                          setActiveSuggestIdx(-1);
                          window.dispatchEvent(new CustomEvent('nokshi:search-clear'));
                        }}
                        aria-label={bn ? 'সার্চ ক্লিয়ার করুন' : 'Clear search'}
                        className="absolute right-2.5 text-xs text-stone-400 hover:text-stone-900 dark:hover:text-white"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="min-h-10 shrink-0 rounded-xs bg-stone-950 px-4 text-xs font-bold uppercase tracking-[0.14em] text-amber-300 transition hover:bg-amber-500 hover:text-stone-950 dark:bg-amber-400 dark:text-stone-950"
                  >
                    {bn ? 'খুঁজুন' : 'FIND'}
                  </button>
                </form>

                {quickQuery.trim().length === 0 && recentSearches.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-stone-400">
                      {bn ? 'সাম্প্রতিক:' : 'Recent:'}
                    </span>
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => executeSearch(term)}
                        className="rounded-xs border border-stone-200 bg-white px-2 py-0.5 text-[11px] text-stone-700 transition hover:border-amber-500 hover:text-amber-600 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-300"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                )}

                {quickQuery.trim().length > 0 && suggestions.length > 0 && (
                  <div className="mt-2 border-t border-stone-200/80 pt-2 dark:border-stone-800">
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                      {suggestions.map((item, idx) => {
                        const pId = item._id || item.id || item.slug || '';
                        const pName =
                          (bn && item.nameBn ? item.nameBn : item.name || item.title) || 'Item';
                        const rawName = item.name || item.title || pName;
                        const pImg = resolveProductImage(item);
                        const isPicked = idx === activeSuggestIdx;
                        return (
                          <button
                            key={pId || `${rawName}-${idx}`}
                            type="button"
                            onMouseEnter={() => setActiveSuggestIdx(idx)}
                            onClick={() => executeSearch(rawName)}
                            className={`flex items-center gap-2.5 rounded-xs border p-1.5 text-left transition ${
                              isPicked
                                ? 'border-amber-500 bg-amber-500/10 dark:bg-stone-900'
                                : 'border-stone-200/80 bg-white hover:border-amber-400 dark:border-stone-800 dark:bg-stone-950'
                            }`}
                          >
                            <SuggestionThumb
                              src={pImg}
                              alt={pName}
                              fallbackLabel={item.category || pName}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-stone-900 dark:text-stone-100">
                                {pName}
                              </p>
                              <div className="flex items-center gap-2">
                                {typeof item.price === 'number' && (
                                  <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                    ৳{item.price.toLocaleString(bn ? 'bn-BD' : 'en-US')}
                                  </span>
                                )}
                                {item.category && (
                                  <span className="text-[10px] uppercase tracking-wider text-stone-400">
                                    {item.category}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            key="mobile-nav-drawer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-50 flex justify-start bg-black/60 lg:hidden"
            onClick={() => setMenuOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 320 }}
              className="flex h-[100dvh] w-full max-w-xs flex-col justify-between overflow-y-auto bg-white p-5 text-stone-900 shadow-2xl dark:bg-stone-950 dark:text-stone-100 sm:border-r sm:border-stone-200 dark:sm:border-stone-800"
            >
              <div>
                <div className="flex items-center justify-between border-b border-stone-200 pb-4 dark:border-stone-800">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-amber-500">
                      {brandMain} <span className="italic">{brandSub}</span>
                    </p>
                    <h2 className="mt-0.5 text-base font-bold tracking-wider">
                      {bn ? 'কালেকশন মেনু' : 'EXPLORE COLLECTION'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label={bn ? 'বন্ধ করুন' : 'Close'}
                    className="grid h-9 w-9 place-items-center border border-stone-300 text-sm transition hover:border-amber-500 hover:text-amber-500 active:scale-95 dark:border-stone-700"
                  >
                    ✕
                  </button>
                </div>

                <nav className="mt-4 divide-y divide-stone-100 dark:divide-stone-900">
                  {navLinks.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => {
                        if (item.cat !== 'orders') setActiveCat(item.cat);
                        setMenuOpen(false);
                      }}
                      className={`flex items-center justify-between py-3.5 text-xs font-bold uppercase tracking-[0.18em] transition hover:text-amber-500 ${
                        activeCat === item.cat ? 'text-amber-600 dark:text-amber-300' : ''
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <span>{bn ? item.labelBn : item.labelEn}</span>
                        {item.badge && (
                          <span className="rounded-xs bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-600 dark:text-amber-300">
                            {item.badge}
                          </span>
                        )}
                      </span>
                      <span className="text-amber-500">→</span>
                    </Link>
                  ))}

                  <Link
                    href="/wishlist"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-between py-3.5 text-xs font-bold uppercase tracking-[0.18em] transition hover:text-amber-500"
                  >
                    <span>
                      {bn ? `উইশলিস্ট (${w.length})` : `WISHLIST (${w.length})`}
                    </span>
                    <span className="text-amber-500">→</span>
                  </Link>

                  <Link
                    href="/cart"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-between py-3.5 text-xs font-bold uppercase tracking-[0.18em] transition hover:text-amber-500"
                  >
                    <span>
                      {bn ? `শপিং ব্যাগ (${cartCount})` : `SHOPPING BAG (${cartCount})`}
                    </span>
                    <span className="text-amber-500">→</span>
                  </Link>
                </nav>
              </div>

              <div className="mt-6 border-t border-stone-200 pt-4 dark:border-stone-800">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={toggleLang}
                    className="min-h-10 border border-stone-300 px-3 py-2 text-xs font-bold uppercase tracking-wider transition hover:border-amber-500 hover:text-amber-500 active:scale-95 dark:border-stone-700"
                  >
                    {bn ? 'ENGLISH' : 'বাংলা'}
                  </button>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="min-h-10 border border-stone-300 px-3 py-2 text-xs font-bold uppercase tracking-wider transition hover:border-amber-500 hover:text-amber-500 active:scale-95 dark:border-stone-700"
                  >
                    {dark ? (bn ? '☀️ লাইট' : '☀️ LIGHT') : bn ? '🌙 ডার্ক' : '🌙 DARK'}
                  </button>
                </div>

                {user ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-3 min-h-11 w-full border border-red-200 px-3 py-2.5 text-[11px] font-bold uppercase tracking-wider text-red-600 transition hover:bg-red-50 active:scale-[0.98] dark:border-red-900/50 dark:hover:bg-red-950/30"
                  >
                    {bn ? `লগআউট (${user.name})` : `SIGN OUT (${user.name})`}
                  </button>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className="mt-3 flex min-h-11 w-full items-center justify-center bg-stone-950 px-3 py-2.5 text-xs font-bold uppercase tracking-[0.2em] text-white transition hover:bg-amber-500 hover:text-stone-950 dark:bg-white dark:text-stone-950"
                  >
                    {bn ? 'লগইন / অ্যাকাউন্ট' : 'SIGN IN / REGISTER'}
                  </Link>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default function Navbar() {
  return (
    <Suspense fallback={<div className="h-24 w-full bg-white dark:bg-stone-950" />}>
      <NavbarInner />
    </Suspense>
  );
}