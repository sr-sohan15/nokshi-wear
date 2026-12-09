'use client';

import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import ProductCard from './ProductCard';
import Reveal from './Reveal';
import { api } from '@/lib/api';
import { toast } from '@/lib/toast';
import { useI18n } from '@/lib/i18n';
import { money, Product } from '@/lib/types';

type Ratings = Record<string, { avg: number; n: number }>;

type ProductSizeEntry = string | { s: string; stock?: number };

type ExtendedProduct = Omit<Product, 'sizes'> & {
  sizes?: ProductSizeEntry[];
  description?: string;
  descriptionBn?: string;
  discount?: number;
  compareAtPrice?: number;
  oldPrice?: number;
};

type ShopSettingsOverride = {
  winterTiles?: Array<{
    key: 'women' | 'men' | 'kids';
    titleBn?: string;
    titleEn?: string;
    subBn?: string;
    subEn?: string;
    img?: string;
  }>;
};

const PER_PAGE = 8;
const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const POPULAR_QUERIES = [
  { bn: 'শাল', en: 'Shawl' },
  { bn: 'পাঞ্জাবি', en: 'Panjabi' },
  { bn: 'সোয়েটার', en: 'Sweater' },
  { bn: 'হুডি', en: 'Hoodie' },
  { bn: 'জ্যাকেট', en: 'Jacket' },
];

const TILE_FALLBACKS: Record<string, string> = {
  women:
    'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=900&q=85',
  men:
    'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85',
  kids:
    'https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=900&q=85',
};

const EDITORIAL_TILES = [
  {
    key: 'women' as const,
    titleBn: 'নকশি নারী উইন্টার',
    titleEn: 'NOKSHI WOMEN WINTER',
    subBn: 'শাল, উলেন কুর্তি ও কার্ডিগান কালেকশন',
    subEn: 'Shawls, Wool Kurtis & Cozy Knitwear',
    img: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85',
    bg: 'from-amber-950 to-stone-900',
  },
  {
    key: 'men' as const,
    titleBn: 'নকশি ম্যান উইন্টার',
    titleEn: 'NOKSHI MAN WINTER',
    subBn: 'উইন্টার পাঞ্জাবি, জ্যাকেট ও সোয়েটার',
    subEn: 'Winter Panjabis, Quilted Jackets & Sweaters',
    img: 'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=900&q=85',
    bg: 'from-stone-900 to-neutral-950',
  },
  {
    key: 'kids' as const,
    titleBn: 'নকশি কিডস উইন্টার',
    titleEn: 'NOKSHI KIDS WINTER',
    subBn: 'নরম সোয়েটার, হুডি ও পাফার সেট',
    subEn: 'Soft Sweaters, Hoodies & Thermal Sets',
    img: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=900&q=85',
    bg: 'from-amber-900 to-stone-950',
  },
];

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', 'XXL', '3XL', 'FREE'];

function hasDiscount(p: ExtendedProduct): boolean {
  if (typeof p.discount === 'number' && p.discount > 0) return true;
  if (typeof p.compareAtPrice === 'number' && p.compareAtPrice > p.price) return true;
  if (typeof p.oldPrice === 'number' && p.oldPrice > p.price) return true;
  return false;
}

function getProductSizes(p: ExtendedProduct): string[] {
  if (!Array.isArray(p.sizes)) return [];
  return p.sizes
    .filter((entry) => (typeof entry === 'object' && entry !== null ? (entry.stock ?? 1) > 0 : true))
    .map((entry) =>
      String(typeof entry === 'object' && entry !== null ? entry.s : entry)
        .trim()
        .toUpperCase()
    )
    .filter(Boolean);
}

async function toJpegBase64(f: File): Promise<string> {
  const bmp = await createImageBitmap(f);
  const s = Math.min(1, 768 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8).split(',')[1];
}

function buildPageItems(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);

  const result: Array<number | 'ellipsis'> = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push('ellipsis');
    }
    result.push(sorted[i]);
  }
  return result;
}

export default function Shop({ products }: { products: ExtendedProduct[] }) {
  const { t, lang } = useI18n();
  const bn = lang === 'bn';
  const searchParams = useSearchParams();

  const [cat, setCat] = useState('all');
  const [winterOnly, setWinterOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [discountOnly, setDiscountOnly] = useState(false);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [q, setQ] = useState('');
  const [showSuggest, setShowSuggest] = useState(false);
  const [activeSuggestIdx, setActiveSuggestIdx] = useState(-1);
  const [only, setOnly] = useState<string[] | null>(null);
  const [sort, setSort] = useState('new');
  const [page, setPage] = useState(1);
  const [R, setR] = useState<Ratings>({});
  const [recs, setRecs] = useState<ExtendedProduct[]>([]);
  const [recsLoading, setRecsLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tileOverrides, setTileOverrides] = useState<ShopSettingsOverride['winterTiles']>([]);

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const cardsGridRef = useRef<HTMLDivElement>(null);

  function scrollToCardsSection() {
    const target = cardsGridRef.current || document.getElementById('catalog-bar');
    if (!target) return;
    const headerHeight = document.querySelector('header')?.getBoundingClientRect().height ?? 92;
    const top = window.scrollY + target.getBoundingClientRect().top - headerHeight - 16;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  useEffect(() => {
    const paramCat = searchParams.get('cat');
    const paramWinter = searchParams.get('winter');
    const paramQ = searchParams.get('q');

    if (paramWinter === '1' || paramWinter === 'true') {
      setWinterOnly(true);
      setPage(1);
    } else if (paramWinter === '0' || paramWinter === 'false') {
      setWinterOnly(false);
    }

    if (paramCat && ['all', 'women', 'men', 'kids'].includes(paramCat)) {
      setCat(paramCat);
      setOnly(null);
      setPage(1);
    }

    if (paramQ && paramQ.trim()) {
      setQ(paramQ.trim());
      setOnly(null);
      setPage(1);
    }
  }, [searchParams]);

  useEffect(() => {
    const onNavbarSearchChange = (e: Event) => {
      const val = (e as CustomEvent<string>).detail ?? '';
      setQ(val);
      setOnly(null);
      setPage(1);
    };

    const onNavbarSearchSubmit = (e: Event) => {
      const term = ((e as CustomEvent<string>).detail ?? '').trim();
      setQ(term);
      setOnly(null);
      setCat('all');
      setPage(1);
      setShowSuggest(false);
      setActiveSuggestIdx(-1);

      if (term) {
        window.setTimeout(() => scrollToCardsSection(), 80);
      }
    };

    const onNavbarSearchClear = () => {
      setQ('');
      setOnly(null);
      setPage(1);
    };

    window.addEventListener('nokshi:search-change', onNavbarSearchChange);
    window.addEventListener('nokshi:search-submit', onNavbarSearchSubmit);
    window.addEventListener('nokshi:search-clear', onNavbarSearchClear);

    return () => {
      window.removeEventListener('nokshi:search-change', onNavbarSearchChange);
      window.removeEventListener('nokshi:search-submit', onNavbarSearchSubmit);
      window.removeEventListener('nokshi:search-clear', onNavbarSearchClear);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    api<Ratings>('/reviews/ratings')
      .then((res) => alive && setR(res))
      .catch(() => {});

    api<ShopSettingsOverride>('/settings')
      .then((res) => {
        if (alive && Array.isArray(res?.winterTiles)) {
          setTileOverrides(res.winterTiles);
        }
      })
      .catch(() => {});

    let seenCats = '';
    try {
      const raw = localStorage.getItem('seen') ?? '[]';
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) seenCats = parsed.join(',');
    } catch {}

    api<ExtendedProduct[]>('/products/recommend?cats=' + seenCats)
      .then((res) => alive && setRecs(Array.isArray(res) ? res : []))
      .catch(() => {})
      .finally(() => alive && setRecsLoading(false));

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSuggest(false);
        setActiveSuggestIdx(-1);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const tiles = useMemo(() => {
    if (!tileOverrides?.length) return EDITORIAL_TILES;
    return EDITORIAL_TILES.map((base) => {
      const ov = tileOverrides.find((x) => x.key === base.key);
      if (!ov) return base;
      return {
        ...base,
        titleBn: ov.titleBn || base.titleBn,
        titleEn: ov.titleEn || base.titleEn,
        subBn: ov.subBn || base.subBn,
        subEn: ov.subEn || base.subEn,
        img: ov.img || base.img,
      };
    });
  }, [tileOverrides]);

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      getProductSizes(p).forEach((sz) => set.add(sz));
    });
    return Array.from(set).sort((a, b) => {
      const ia = SIZE_ORDER.indexOf(a);
      const ib = SIZE_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [products]);

  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => {
      (p.tags ?? []).forEach((rawTag) => {
        const clean = String(rawTag).trim();
        if (!clean) return;
        const key = clean.toLowerCase();
        if (key === 'winter') return;
        counts.set(clean, (counts.get(clean) ?? 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([tag]) => tag);
  }, [products]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { all: products.length, women: 0, men: 0, kids: 0 };
    products.forEach((p) => {
      if (p.category && map[p.category] !== undefined) {
        map[p.category] += 1;
      }
    });
    return map;
  }, [products]);

  const cats = [
    ['all', t('all')],
    ['women', t('women')],
    ['men', t('men')],
    ['kids', t('kids')],
  ];

  const trimmedQ = q.trim().toLowerCase();

  const suggestions = trimmedQ
    ? products
        .filter((p) => {
          const hay = `${p.name} ${p.nameBn} ${p.category} ${p.description ?? ''} ${
            p.descriptionBn ?? ''
          } ${(p.tags ?? []).join(' ')}`.toLowerCase();
          return hay.includes(trimmedQ);
        })
        .slice(0, 6)
    : [];

  const filtered = products.filter((p) => {
    if (only) return only.includes(p._id);
    if (inStockOnly && p.stock <= 0) return false;
    if (discountOnly && !hasDiscount(p)) return false;
    if (winterOnly && !(p.tags ?? []).map((x) => x.toLowerCase()).includes('winter')) {
      return false;
    }
    if (selectedSize) {
      const pSizes = getProductSizes(p);
      if (pSizes.length > 0 && !pSizes.includes(selectedSize)) return false;
    }
    if (selectedTag) {
      const pTags = (p.tags ?? []).map((x) => x.toLowerCase());
      if (!pTags.includes(selectedTag.toLowerCase())) return false;
    }
    const catMatch = cat === 'all' || p.category === cat;
    const textMatch =
      !trimmedQ ||
      `${p.name} ${p.nameBn} ${p.category} ${p.description ?? ''} ${p.descriptionBn ?? ''} ${(
        p.tags ?? []
      ).join(' ')}`
        .toLowerCase()
        .includes(trimmedQ);
    return catMatch && textMatch;
  });

  const sorted = useMemo(() => {
    if (sort === 'low') return [...filtered].sort((a, b) => a.price - b.price);
    if (sort === 'high') return [...filtered].sort((a, b) => b.price - a.price);
    if (sort === 'rating') {
      return [...filtered].sort((a, b) => (R[b._id]?.avg ?? 0) - (R[a._id]?.avg ?? 0));
    }
    return filtered;
  }, [filtered, sort, R]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PER_PAGE;
  const list = sorted.slice(startIdx, startIdx + PER_PAGE);

  const hasActiveFilters =
    cat !== 'all' ||
    winterOnly ||
    inStockOnly ||
    discountOnly ||
    Boolean(selectedSize) ||
    Boolean(selectedTag) ||
    Boolean(trimmedQ) ||
    Boolean(only);

  function resetAllFilters() {
    setCat('all');
    setWinterOnly(false);
    setInStockOnly(false);
    setDiscountOnly(false);
    setSelectedSize('');
    setSelectedTag('');
    setQ('');
    setOnly(null);
    setSort('new');
    setPage(1);
    setActiveSuggestIdx(-1);
    const url = new URL(window.location.href);
    url.searchParams.delete('q');
    window.history.replaceState({}, '', url.toString());
  }

  function goToPage(nextPage: number) {
    const target = Math.max(1, Math.min(totalPages, nextPage));
    setPage(target);
    document.getElementById('catalog-bar')?.scrollIntoView({ behavior: 'auto', block: 'start' });
  }

  function applySuggestion(value: string) {
    const clean = value.trim();
    setQ(clean);
    setOnly(null);
    setCat('all');
    setPage(1);
    setShowSuggest(false);
    setActiveSuggestIdx(-1);
    if (clean) {
      window.setTimeout(() => scrollToCardsSection(), 80);
    }
  }

  async function imgSearch(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    try {
      const { ids } = await api<{ ids: string[] }>('/ai/imgsearch', {
        method: 'POST',
        body: { data: await toJpegBase64(f) },
      });
      if (!ids.length) toast(t('none'));
      setOnly(ids);
      setPage(1);
    } catch (x) {
      toast((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function selectDepartment(deptKey: string) {
    setOnly(null);
    setCat(deptKey);
    setPage(1);
    document.getElementById('catalog-bar')?.scrollIntoView({ behavior: 'auto', block: 'start' });
  }

  const pageItems = buildPageItems(safePage, totalPages);

  return (
    <section
      id="collection"
      className="mx-auto max-w-[1440px] scroll-mt-24 overflow-x-clip px-3.5 pt-10 sm:px-[5%] sm:pt-14"
    >
      {/* ডিপার্টমেন্ট শোকেস টাইলস */}
      <div className="mb-12 sm:mb-16">
        <Reveal className="mb-6 flex flex-col items-center text-center sm:mb-8">
          <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-gold sm:text-[11px] sm:tracking-[0.3em]">
            {bn ? 'নকশি উইন্টার এটেলিয়ার' : 'WINTER DEPARTMENTS'}
          </span>
          <h2 className="mt-1.5 text-xl font-bold tracking-wide text-stone-900 dark:text-stone-100 sm:text-3xl">
            {bn ? 'ক্যাটাগরি অনুযায়ী বেছে নিন' : 'SHOP BY EDIT'}
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 md:grid-cols-3">
          {tiles.map((tile, i) => {
            const isSelected = cat === tile.key && !only;
            const deptCount = categoryCounts[tile.key] ?? 0;
            return (
              <Reveal key={tile.key} delay={i * 0.05}>
                <button
                  type="button"
                  onClick={() => selectDepartment(tile.key)}
                  className={`group relative h-60 w-full overflow-hidden rounded-none bg-gradient-to-br ${tile.bg} text-left transition-all duration-500 hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.99] sm:h-80 md:h-96 ${
                    isSelected ? 'ring-2 ring-gold ring-offset-2 dark:ring-offset-stone-950' : ''
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={tile.img}
                    alt={bn ? tile.titleBn : tile.titleEn}
                    loading="lazy"
                    onError={(e) => {
                      const fb = TILE_FALLBACKS[tile.key];
                      if (fb && e.currentTarget.src !== fb) {
                        e.currentTarget.src = fb;
                      } else {
                        e.currentTarget.style.display = 'none';
                      }
                    }}
                    className="h-full w-full object-cover object-top opacity-90 transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                  <div className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-6">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9px] font-bold uppercase tracking-[0.22em] text-gold sm:text-[10px] sm:tracking-[0.26em]">
                        {bn ? 'কালেকশন দেখুন →' : 'EXPLORE EDIT →'}
                      </span>
                      <span className="bg-black/55 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-amber-200 backdrop-blur-xs">
                        {bn
                          ? `${deptCount.toLocaleString('bn-BD')}টি পণ্য`
                          : `${deptCount} PIECES`}
                      </span>
                    </div>
                    <h3 className="mt-1 text-lg font-bold tracking-wider sm:text-xl">
                      {bn ? tile.titleBn : tile.titleEn}
                    </h3>
                    <p className="mt-1 line-clamp-1 text-xs text-stone-300">
                      {bn ? tile.subBn : tile.subEn}
                    </p>
                  </div>

                  <span className="absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 bg-gold transition-transform duration-500 group-hover:scale-x-100" />
                </button>
              </Reveal>
            );
          })}
        </div>
      </div>

      {/* এডিটোরিয়াল কালেকশন হেডার */}
      <Reveal className="mb-6 flex scroll-mt-24 flex-col items-center text-center sm:mb-8">
        <div id="catalog-bar" className="flex scroll-mt-24 flex-col items-center">
          <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-gold sm:text-[11px] sm:tracking-[0.28em]">
            {winterOnly
              ? bn
                ? 'উইন্টার এডিশন কালেকশন'
                : 'WINTER EDITION'
              : bn
                ? 'নকশি কিউরেটেড কালেকশন'
                : 'CURATED COLLECTION'}
          </span>
          <h2 className="mt-1.5 text-xl font-bold tracking-wide text-stone-900 dark:text-stone-100 sm:text-3xl">
            {winterOnly
              ? bn
                ? 'উইন্টার কালেকশন'
                : 'WINTER COLLECTION'
              : bn
                ? 'আমাদের বিশেষ সম্ভার'
                : 'FEATURED PIECES'}
          </h2>
        </div>
      </Reveal>

      {/* ফিল্টার, ডাইনামিক সাইজ/ট্যাগ, লাইভ সাজেশন ও ভিজ্যুয়াল সার্চ */}
      <div className="mb-8 space-y-3 border-y border-stone-200 py-3.5 dark:border-stone-800 sm:mb-10 sm:py-4">
        <div className="flex flex-col justify-between gap-3.5 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:gap-6">
            {cats.map(([k, l]) => {
              const active = cat === k && !only;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setCat(k);
                    setOnly(null);
                    setPage(1);
                  }}
                  className={`relative min-h-8 pb-1 text-[11px] font-bold uppercase tracking-[0.14em] transition-colors duration-300 active:scale-95 sm:pb-1.5 sm:text-xs sm:tracking-[0.18em] ${
                    active
                      ? 'text-stone-950 dark:text-white'
                      : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                  }`}
                >
                  <span>{l}</span>
                  {active && (
                    <motion.span
                      layoutId="nokshi-shop-cat"
                      transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-gold"
                    />
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setWinterOnly((v) => !v);
                setOnly(null);
                setPage(1);
              }}
              className={`min-h-8 border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] transition-colors duration-300 active:scale-95 sm:text-[11px] ${
                winterOnly
                  ? 'border-gold bg-gold text-stone-950'
                  : 'border-stone-300 text-stone-600 hover:border-gold hover:text-gold dark:border-stone-700 dark:text-stone-300'
              }`}
            >
              ❄ {bn ? 'উইন্টার' : 'WINTER'}
            </button>

            <button
              type="button"
              onClick={() => {
                setInStockOnly((v) => !v);
                setPage(1);
              }}
              className={`min-h-8 border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] transition-colors duration-300 active:scale-95 sm:text-[11px] ${
                inStockOnly
                  ? 'border-stone-950 bg-stone-950 text-gold dark:border-stone-100 dark:bg-stone-100 dark:text-stone-950'
                  : 'border-stone-300 text-stone-600 hover:border-gold hover:text-gold dark:border-stone-700 dark:text-stone-300'
              }`}
            >
              {bn ? 'স্টকে আছে' : 'IN STOCK'}
            </button>

            <button
              type="button"
              onClick={() => {
                setDiscountOnly((v) => !v);
                setPage(1);
              }}
              className={`min-h-8 border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] transition-colors duration-300 active:scale-95 sm:text-[11px] ${
                discountOnly
                  ? 'border-amber-600 bg-amber-600 text-white'
                  : 'border-stone-300 text-stone-600 hover:border-gold hover:text-gold dark:border-stone-700 dark:text-stone-300'
              }`}
            >
              {bn ? 'অফার' : 'SALE'}
            </button>

            <span className="text-[11px] text-stone-400 sm:text-xs">
              ({filtered.length} {bn ? 'টি পণ্য' : 'items'})
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500 underline-offset-4 transition hover:text-gold hover:underline dark:text-stone-400 sm:text-[11px]"
              >
                {bn ? 'রিসেট' : 'RESET'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <div ref={searchBoxRef} className="relative min-w-[160px] flex-1 sm:w-72 sm:flex-initial">
              <div className="relative flex items-center">
                <input
                  value={q}
                  onFocus={() => setShowSuggest(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setShowSuggest(false);
                      setActiveSuggestIdx(-1);
                    } else if (e.key === 'ArrowDown' && showSuggest && suggestions.length > 0) {
                      e.preventDefault();
                      setActiveSuggestIdx((prev) => (prev + 1) % suggestions.length);
                    } else if (e.key === 'ArrowUp' && showSuggest && suggestions.length > 0) {
                      e.preventDefault();
                      setActiveSuggestIdx(
                        (prev) => (prev - 1 + suggestions.length) % suggestions.length
                      );
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      if (showSuggest && activeSuggestIdx >= 0 && suggestions[activeSuggestIdx]) {
                        const chosen = suggestions[activeSuggestIdx];
                        applySuggestion(bn ? chosen.nameBn : chosen.name);
                        return;
                      }
                      setShowSuggest(false);
                      setActiveSuggestIdx(-1);
                      if (q.trim()) {
                        window.setTimeout(() => scrollToCardsSection(), 80);
                      }
                    }
                  }}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setOnly(null);
                    setPage(1);
                    setShowSuggest(true);
                    setActiveSuggestIdx(-1);
                  }}
                  placeholder={t('search')}
                  className="min-h-10 w-full rounded-none border border-stone-300 bg-transparent py-2 pl-3 pr-8 text-xs tracking-wide outline-none transition focus:border-gold dark:border-stone-700 sm:pl-3.5"
                />
                {q && (
                  <button
                    type="button"
                    onClick={() => {
                      setQ('');
                      setPage(1);
                      setActiveSuggestIdx(-1);
                      const url = new URL(window.location.href);
                      url.searchParams.delete('q');
                      window.history.replaceState({}, '', url.toString());
                    }}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-900 dark:hover:text-white"
                  >
                    ✕
                  </button>
                )}
              </div>

              <AnimatePresence>
                {showSuggest && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
                    className="absolute left-0 right-0 top-full z-30 mt-1 border border-stone-200 bg-white shadow-2xl dark:border-stone-800 dark:bg-stone-950"
                  >
                    {!trimmedQ ? (
                      <div className="p-3">
                        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">
                          {bn ? 'জনপ্রিয় উইন্টার সার্চ' : 'TRENDING WINTER SEARCHES'}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {POPULAR_QUERIES.map((item) => (
                            <button
                              key={item.en}
                              type="button"
                              onClick={() => applySuggestion(bn ? item.bn : item.en)}
                              className="border border-stone-200 px-2.5 py-1 text-[11px] font-medium text-stone-700 transition hover:border-gold hover:bg-gold/10 hover:text-gold active:scale-95 dark:border-stone-800 dark:text-stone-300"
                            >
                              {bn ? item.bn : item.en}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : suggestions.length > 0 ? (
                      <div>
                        <div className="flex items-center justify-between border-b border-stone-100 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400 dark:border-stone-900">
                          <span>{bn ? 'সাজেশন' : 'SUGGESTIONS'}</span>
                          <span>{suggestions.length}</span>
                        </div>
                        <ul className="max-h-72 divide-y divide-stone-100 overflow-y-auto dark:divide-stone-900">
                          {suggestions.map((item, sIdx) => {
                            const title = bn ? item.nameBn : item.name;
                            const isHighlighted = sIdx === activeSuggestIdx;
                            const hasValidImg =
                              item.img &&
                              !item.img.includes('res.cloudinary.com/demo/') &&
                              (item.img.startsWith('http') || item.img.startsWith('/'));
                            return (
                              <li key={item._id}>
                                <button
                                  type="button"
                                  onMouseEnter={() => setActiveSuggestIdx(sIdx)}
                                  onClick={() => applySuggestion(title)}
                                  className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition ${
                                    isHighlighted
                                      ? 'bg-gold/10 dark:bg-stone-900'
                                      : 'hover:bg-stone-50 dark:hover:bg-stone-900/70'
                                  }`}
                                >
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    {hasValidImg && (
                                      /* eslint-disable-next-line @next/next/no-img-element */
                                      <img
                                        src={item.img!}
                                        alt=""
                                        className="h-10 w-8 shrink-0 bg-stone-100 object-cover object-top dark:bg-stone-900"
                                      />
                                    )}
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-semibold text-stone-900 dark:text-stone-100">
                                        {title}
                                      </p>
                                      <p className="text-[10px] uppercase tracking-wider text-stone-400">
                                        {item.category}
                                      </p>
                                    </div>
                                  </div>
                                  <span className="shrink-0 text-xs font-bold text-gold">
                                    {money(item.price)}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ) : (
                      <div className="px-3.5 py-4 text-center text-xs text-stone-500">
                        {bn
                          ? `"${q}" নামে কোনো সাজেশন পাওয়া যায়নি`
                          : `No suggestions for "${q}"`}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <label
              title={bn ? 'ছবি দিয়ে পোশাক খুঁজুন' : 'Search by Image'}
              className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-none border border-stone-300 px-3 py-2 text-xs font-medium tracking-wide transition hover:border-gold hover:text-gold active:scale-95 dark:border-stone-700 sm:px-3.5"
            >
              {busy ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-stone-300 border-t-gold" />
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  className="h-[18px] w-[18px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <path d="M4 8h3l1.5-2h7L17 8h3v11H4V8Z" strokeLinejoin="round" />
                  <circle cx="12" cy="13" r="3.5" />
                </svg>
              )}
              <span className="hidden sm:inline">
                {busy
                  ? bn
                    ? 'খুঁজছে...'
                    : 'Scanning...'
                  : bn
                    ? 'ছবি সার্চ'
                    : 'Visual Search'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={imgSearch}
              />
            </label>

            <div className="relative">
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                aria-label="সাজান"
                className="min-h-10 appearance-none rounded-none border border-stone-300 bg-white py-2 pl-2.5 pr-8 text-xs font-medium tracking-wide outline-none transition focus:border-gold dark:border-stone-700 dark:bg-stone-950 sm:pl-3.5 sm:pr-9"
              >
                <option value="new">{bn ? 'নতুন আগে' : 'NEWEST FIRST'}</option>
                <option value="low">{bn ? 'দাম: কম → বেশি' : 'PRICE: LOW → HIGH'}</option>
                <option value="high">{bn ? 'দাম: বেশি → কম' : 'PRICE: HIGH → LOW'}</option>
                <option value="rating">{bn ? 'সেরা রেটিং' : 'TOP RATED'}</option>
              </select>
              <svg
                viewBox="0 0 12 12"
                className="pointer-events-none absolute right-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-stone-500 sm:right-3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <path d="m2 4 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            {only && (
              <button
                type="button"
                onClick={() => {
                  setOnly(null);
                  setPage(1);
                }}
                className="min-h-10 rounded-none border border-gold bg-gold/10 px-3 py-2 text-xs font-bold text-gold transition hover:bg-gold hover:text-stone-950 active:scale-95"
              >
                ✕ {t('clear')}
              </button>
            )}
          </div>
        </div>

        {/* ডাইনামিক সাইজ ও ট্যাগ বার */}
        {(availableSizes.length > 0 || availableTags.length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-2.5 dark:border-stone-900">
            {availableSizes.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">
                  {bn ? 'সাইজ:' : 'SIZE:'}
                </span>
                {availableSizes.map((sz) => {
                  const active = selectedSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        setSelectedSize((prev) => (prev === sz ? '' : sz));
                        setPage(1);
                      }}
                      className={`min-h-7 min-w-8 border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider transition active:scale-95 ${
                        active
                          ? 'border-gold bg-gold text-stone-950'
                          : 'border-stone-200 text-stone-600 hover:border-gold hover:text-gold dark:border-stone-800 dark:text-stone-300'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            )}

            {availableTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">
                  {bn ? 'ট্যাগ:' : 'TAGS:'}
                </span>
                {availableTags.map((tag) => {
                  const active = selectedTag.toLowerCase() === tag.toLowerCase();
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setSelectedTag((prev) =>
                          prev.toLowerCase() === tag.toLowerCase() ? '' : tag
                        );
                        setPage(1);
                      }}
                      className={`min-h-7 border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide transition active:scale-95 ${
                        active
                          ? 'border-stone-950 bg-stone-950 text-gold dark:border-gold dark:bg-gold dark:text-stone-950'
                          : 'border-stone-200 text-stone-600 hover:border-gold hover:text-gold dark:border-stone-800 dark:text-stone-300'
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* এডিটোরিয়াল প্রোডাক্ট কার্ড সেকশন */}
      <div ref={cardsGridRef} className="scroll-mt-24">
        {list.length > 0 ? (
          <motion.div
            key={`${cat}-${winterOnly ? 'w' : 'all'}-${inStockOnly ? 's' : 'a'}-${
              discountOnly ? 'd' : 'nd'
            }-${selectedSize}-${selectedTag}-${sort}-${safePage}-${only ? 'img' : 'txt'}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.32, ease: EDITORIAL_EASE }}
            className="grid grid-cols-2 gap-x-3 gap-y-7 pb-8 sm:gap-x-5 sm:gap-y-9 sm:pb-10 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10"
          >
            {list.map((p, idx) => (
              <motion.div
                key={p._id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{
                  duration: 0.34,
                  delay: Math.min(idx * 0.025, 0.16),
                  ease: EDITORIAL_EASE,
                }}
                className="min-w-0"
              >
                <ProductCard p={p as unknown as Product} r={R[p._id]} />
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
            className="rounded-none border border-stone-200 px-4 py-16 text-center text-sm text-stone-500 dark:border-stone-800 sm:py-20"
          >
            <p>{bn ? 'কোনো পোশাক পাওয়া যায়নি।' : 'No matching pieces found.'}</p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-4 min-h-10 rounded-none border border-stone-900 px-5 py-2 text-xs font-bold uppercase tracking-widest text-stone-900 transition hover:border-gold hover:bg-gold active:scale-95 dark:border-stone-100 dark:text-stone-100"
            >
              {bn ? 'সব কালেকশন দেখুন' : 'SHOW ALL PIECES'}
            </button>
          </motion.div>
        )}
      </div>

      {/* পেজিনেশন বার */}
      {totalPages > 1 && (
        <div className="flex flex-col items-center justify-between gap-3.5 border-t border-stone-200/70 pb-14 pt-6 dark:border-stone-800/70 sm:flex-row sm:gap-4 sm:pb-16 sm:pt-8">
          <p className="text-center text-[11px] tracking-wider text-stone-500 sm:text-left sm:text-xs">
            {bn
              ? `দেখানো হচ্ছে ${startIdx + 1}–${Math.min(
                  startIdx + PER_PAGE,
                  sorted.length
                )} (মোট ${sorted.length}টি পোশাক · পেজ ${safePage}/${totalPages})`
              : `Showing ${startIdx + 1}–${Math.min(
                  startIdx + PER_PAGE,
                  sorted.length
                )} of ${sorted.length} pieces · Page ${safePage} of ${totalPages}`}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              disabled={safePage === 1}
              onClick={() => goToPage(safePage - 1)}
              className="min-h-9 rounded-none border border-stone-300 px-3 py-2 text-[11px] font-bold uppercase tracking-wider transition hover:border-gold hover:text-gold active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 dark:border-stone-700 sm:min-h-10 sm:px-3.5 sm:text-xs sm:tracking-widest"
            >
              {bn ? '← আগের' : '← PREV'}
            </button>

            {pageItems.map((item, idx) => {
              if (item === 'ellipsis') {
                return (
                  <span
                    key={`dots-${idx}`}
                    className="grid h-9 w-7 place-items-center text-xs text-stone-400 sm:h-10"
                  >
                    …
                  </span>
                );
              }
              const isCurrent = item === safePage;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => goToPage(item)}
                  className={`grid h-9 w-9 place-items-center rounded-none border text-xs font-bold transition-colors duration-200 active:scale-95 sm:h-10 sm:w-10 ${
                    isCurrent
                      ? 'border-stone-950 bg-stone-950 text-gold dark:border-gold dark:bg-gold dark:text-stone-950'
                      : 'border-stone-300 text-stone-700 hover:border-gold hover:text-gold dark:border-stone-700 dark:text-stone-300'
                  }`}
                >
                  {item}
                </button>
              );
            })}

            <button
              type="button"
              disabled={safePage === totalPages}
              onClick={() => goToPage(safePage + 1)}
              className="min-h-9 rounded-none border border-stone-300 px-3 py-2 text-[11px] font-bold uppercase tracking-wider transition hover:border-gold hover:text-gold active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 dark:border-stone-700 sm:min-h-10 sm:px-3.5 sm:text-xs sm:tracking-widest"
            >
              {bn ? 'পরের →' : 'NEXT →'}
            </button>
          </div>
        </div>
      )}

      {/* আপনার জন্য বাছাই */}
      {recsLoading && (
        <div className="border-t border-stone-200 pb-16 pt-12 dark:border-stone-800 sm:pb-24 sm:pt-14">
          <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i}>
                <div className="skeleton aspect-[3/4] w-full" />
                <div className="skeleton mt-3 h-3 w-3/4" />
                <div className="skeleton mt-2 h-3 w-1/3" />
              </div>
            ))}
          </div>
        </div>
      )}

      {!recsLoading && !!recs.length && (
        <div className="border-t border-stone-200 pb-16 pt-12 dark:border-stone-800 sm:pb-24 sm:pt-14">
          <Reveal className="mb-6 text-center sm:mb-8">
            <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-gold sm:text-[11px] sm:tracking-[0.28em]">
              {bn ? 'ব্যক্তিগত পছন্দ' : 'PERSONALIZED EDIT'}
            </span>
            <h2 className="mt-1.5 text-xl font-bold tracking-wide text-stone-900 dark:text-stone-100 sm:text-2xl">
              {t('recs')}
            </h2>
          </Reveal>
          <section className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10">
            {recs.map((p, idx) => (
              <Reveal key={p._id} delay={(idx % 4) * 0.05} className="min-w-0">
                <ProductCard p={p as unknown as Product} r={R[p._id]} />
              </Reveal>
            ))}
          </section>
        </div>
      )}
    </section>
  );
}