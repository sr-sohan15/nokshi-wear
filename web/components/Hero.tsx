'use client';

import { TouchEvent, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/lib/toast';

type HeroSlideItem = {
  cat?: 'all' | 'women' | 'men' | 'kids';
  img: string;
  posClass?: string;
  fallbackBg?: string;
  tagBn: string;
  tagEn: string;
  titleBn: string;
  titleEn: string;
  subBn: string;
  subEn: string;
  ctaBn?: string;
  ctaEn?: string;
};

type HeroSettingsPayload = {
  heroPromoPercent?: number;
  heroPromoCode?: string;
  heroPromoTitleBn?: string;
  heroPromoTitleEn?: string;
  heroPromoSubBn?: string;
  heroPromoSubEn?: string;
  heroSlideIntervalMs?: number;
  heroSlides?: HeroSlideItem[];
};

type SlideModel = Required<Omit<HeroSlideItem, 'ctaBn' | 'ctaEn'>> & {
  ctaBn?: string;
  ctaEn?: string;
};

const DEFAULT_SLIDES: SlideModel[] = [
  {
    cat: 'women',
    img: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1600&q=85',
    posClass: 'object-[50%_14%]',
    fallbackBg: 'from-amber-950 via-stone-900 to-black',
    tagBn: 'নকশি নারী ক্লোথিং',
    tagEn: 'NOKSHI WOMEN WEAR',
    titleBn: 'প্রতিদিন ও উৎসবের স্টাইলিশ পোশাক',
    titleEn: 'STYLISH DAILY & FESTIVE WEAR',
    subBn: 'কুর্তি, টপস, কো-অর্ড সেট ও আরামদায়ক রেডি-টু-ওয়্যার কালেকশন',
    subEn: 'Kurtis, tops, co-ord sets & comfortable ready-to-wear outfits',
  },
  {
    cat: 'men',
    img: 'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=1600&q=85',
    posClass: 'object-[50%_12%]',
    fallbackBg: 'from-stone-900 via-amber-900/60 to-stone-950',
    tagBn: 'নকশি পুরুষ ক্লোথিং',
    tagEn: 'NOKSHI MEN WEAR',
    titleBn: 'আপনার স্টাইল, আপনার নকশি ওয়্যার',
    titleEn: 'YOUR STYLE, YOUR NOKSHI WEAR',
    subBn: 'পাঞ্জাবি, শার্ট, পোলো, ট্রাউজার ও ক্যাজুয়াল পোশাকের সম্ভার',
    subEn: 'Panjabi, shirts, polos, trousers & everyday menswear',
  },
  {
    cat: 'kids',
    img: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=1600&q=85',
    posClass: 'object-[50%_16%]',
    fallbackBg: 'from-neutral-900 via-stone-800 to-black',
    tagBn: 'নকশি কিডস উইন্টার',
    tagEn: 'NOKSHI KIDS WINTER WEAR',
    titleBn: 'শীতের উষ্ণতায় কিডস পোশাক',
    titleEn: 'COZY WINTER KIDS WEAR',
    subBn: 'নরম ফ্লিস হুডি, সোয়েটার, জগার ও আরামদায়ক কিডস কালেকশন',
    subEn: 'Soft fleece hoodies, knit sweaters, joggers & comfy kids outfits',
  },
];

function formatPercent(num: number, bn: boolean): string {
  return bn ? `${num.toLocaleString('bn-BD')}%` : `${num}%`;
}

function splitGraphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter('bn', { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

function TypewriterTitle({ text }: { text: string }) {
  const [shown, setShown] = useState('');

  useEffect(() => {
    const chars = splitGraphemes(text);
    let count = 0;
    let intervalId: ReturnType<typeof setInterval> | undefined;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(text);
      return;
    }

    setShown('');

    const startDelay = setTimeout(() => {
      intervalId = setInterval(() => {
        count += 1;
        setShown(chars.slice(0, count).join(''));
        if (count >= chars.length && intervalId) {
          clearInterval(intervalId);
        }
      }, 30);
    }, 100);

    return () => {
      clearTimeout(startDelay);
      if (intervalId) clearInterval(intervalId);
    };
  }, [text]);

  return (
    <h1 className="max-w-2xl break-words text-[26px] font-bold leading-[1.18] tracking-wide drop-shadow-md sm:text-5xl md:text-6xl">
      <span>{shown}</span>
      <span
        aria-hidden="true"
        className="ml-1.5 inline-block h-[0.8em] w-[2.5px] animate-pulse bg-amber-400 align-middle sm:w-[3px]"
      />
    </h1>
  );
}

export default function Hero() {
  const { lang } = useI18n();
  const bn = lang === 'bn';

  const [slides, setSlides] = useState<SlideModel[]>(DEFAULT_SLIDES);
  const [promoPercent, setPromoPercent] = useState<number>(40);
  const [promoCode, setPromoCode] = useState<string>('NOKSHI40');
  const [promoCopy, setPromoCopy] = useState<{
    titleBn?: string;
    titleEn?: string;
    subBn?: string;
    subEn?: string;
  }>({});
  const [slideIntervalMs, setSlideIntervalMs] = useState<number>(8000);
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [showPromo, setShowPromo] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const safeIdx = idx % slides.length;
  const current = slides[safeIdx];

  const prevSlide = () => setIdx((prev) => (prev - 1 + slides.length) % slides.length);
  const nextSlide = () => setIdx((prev) => (prev + 1) % slides.length);

  useEffect(() => {
    let alive = true;
    api<HeroSettingsPayload>('/settings')
      .then((res) => {
        if (!alive || !res) return;
        if (typeof res.heroPromoPercent === 'number' && res.heroPromoPercent > 0) {
          setPromoPercent(res.heroPromoPercent);
        }
        if (res.heroPromoCode) {
          setPromoCode(res.heroPromoCode.toUpperCase());
        }
        if (typeof res.heroSlideIntervalMs === 'number' && res.heroSlideIntervalMs >= 3000) {
          setSlideIntervalMs(res.heroSlideIntervalMs);
        }
        setPromoCopy({
          titleBn: res.heroPromoTitleBn,
          titleEn: res.heroPromoTitleEn,
          subBn: res.heroPromoSubBn,
          subEn: res.heroPromoSubEn,
        });
        if (Array.isArray(res.heroSlides) && res.heroSlides.length > 0) {
          const normalized: SlideModel[] = res.heroSlides.map((s, i) => ({
            cat: s.cat ?? DEFAULT_SLIDES[i % DEFAULT_SLIDES.length].cat,
            img: s.img || DEFAULT_SLIDES[i % DEFAULT_SLIDES.length].img,
            posClass: s.posClass || DEFAULT_SLIDES[i % DEFAULT_SLIDES.length].posClass,
            fallbackBg: s.fallbackBg || DEFAULT_SLIDES[i % DEFAULT_SLIDES.length].fallbackBg,
            tagBn: s.tagBn || DEFAULT_SLIDES[i % DEFAULT_SLIDES.length].tagBn,
            tagEn: s.tagEn || DEFAULT_SLIDES[i % DEFAULT_SLIDES.length].tagEn,
            titleBn: s.titleBn || DEFAULT_SLIDES[i % DEFAULT_SLIDES.length].titleBn,
            titleEn: s.titleEn || DEFAULT_SLIDES[i % DEFAULT_SLIDES.length].titleEn,
            subBn: s.subBn || DEFAULT_SLIDES[i % DEFAULT_SLIDES.length].subBn,
            subEn: s.subEn || DEFAULT_SLIDES[i % DEFAULT_SLIDES.length].subEn,
            ctaBn: s.ctaBn,
            ctaEn: s.ctaEn,
          }));
          setSlides(normalized);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (paused || showPromo || slides.length <= 1) return;
    const timer = setInterval(() => {
      setIdx((prev) => (prev + 1) % slides.length);
    }, slideIntervalMs);
    return () => clearInterval(timer);
  }, [safeIdx, paused, showPromo, slides.length, slideIntervalMs]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showPromo) {
        if (e.key === 'Escape') setShowPromo(false);
        return;
      }
      if (e.key === 'ArrowLeft') prevSlide();
      if (e.key === 'ArrowRight') nextSlide();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    try {
      if (!sessionStorage.getItem('nokshi_promo_seen')) {
        const t = setTimeout(() => {
          setShowPromo(true);
          sessionStorage.setItem('nokshi_promo_seen', '1');
        }, 1600);
        return () => clearTimeout(t);
      }
    } catch {}
  }, []);

  function onTouchStart(e: TouchEvent<HTMLElement>) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function onTouchEnd(e: TouchEvent<HTMLElement>) {
    if (touchStartX.current === null) return;
    const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 45) return;
    if (delta > 0) prevSlide();
    else nextSlide();
  }

  const activeTitle = bn ? current.titleBn : current.titleEn;

  const ctaLabel = bn
    ? current.ctaBn ||
      (current.cat === 'women'
        ? 'নারী কালেকশন দেখুন'
        : current.cat === 'men'
          ? 'পুরুষ কালেকশন দেখুন'
          : current.cat === 'kids'
            ? 'কিডস কালেকশন দেখুন'
            : 'কালেকশন দেখুন')
    : current.ctaEn || 'SHOP NOW';

  const promoHeading = bn
    ? promoCopy.titleBn || 'ছাড়'
    : promoCopy.titleEn || 'SALE';

  const promoSubtitle = bn
    ? promoCopy.subBn || 'নির্বাচিত শার্ট, পাঞ্জাবি, কুর্তি ও উইন্টার কালেকশনে'
    : promoCopy.subEn || 'ON SELECTED SHIRTS, PANJABI, KURTIS & WINTER WEAR';

  const scrollToShop = (targetCat?: string) => {
    setShowPromo(false);
    if (targetCat && targetCat !== 'all') {
      const url = new URL(window.location.href);
      url.searchParams.set('cat', targetCat);
      url.hash = 'collection';
      window.history.replaceState({}, '', url.toString());
      window.dispatchEvent(new CustomEvent('nokshi:category-change', { detail: targetCat }));
    }
    document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
  };

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(promoCode);
      toast(
        bn
          ? `কুপন কোড ${promoCode} কপি হয়েছে!`
          : `Promo code ${promoCode} copied to clipboard!`
      );
    } catch {
      toast(promoCode);
    }
  }

  return (
    <>
      <style>{`
        @keyframes editorialReveal {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideProgress {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
        @keyframes modalPop {
          from { opacity: 0; transform: translateY(12px) scale(0.95); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      <section
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="group/hero relative h-[76svh] min-h-[490px] max-h-[840px] w-full overflow-hidden bg-stone-950 sm:h-[78vh] lg:h-[84vh]"
      >
        {slides.map((s, i) => (
          <div
            key={`${s.img}-${i}`}
            className={`absolute inset-0 bg-gradient-to-br ${s.fallbackBg} transition-opacity duration-1000 ease-out ${
              i === safeIdx ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={s.img}
              alt={bn ? s.titleBn : s.titleEn}
              loading={i === 0 ? 'eager' : 'lazy'}
              fetchPriority={i === 0 ? 'high' : 'auto'}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className={`h-full w-full object-cover ${s.posClass} transition-transform duration-[8500ms] ease-out ${
                i === safeIdx ? 'scale-[1.06]' : 'scale-100'
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/20" />
          </div>
        ))}

        <button
          type="button"
          aria-label="Previous slide"
          onClick={prevSlide}
          className="absolute left-4 top-1/2 z-20 hidden h-12 w-10 -translate-y-1/2 place-items-center text-3xl font-light text-white/80 transition hover:scale-110 hover:text-amber-400 md:grid lg:left-7"
        >
          ‹
        </button>
        <button
          type="button"
          aria-label="Next slide"
          onClick={nextSlide}
          className="absolute right-4 top-1/2 z-20 hidden h-12 w-10 -translate-y-1/2 place-items-center text-3xl font-light text-white/80 transition hover:scale-110 hover:text-amber-400 md:grid lg:right-7"
        >
          ›
        </button>

        <div className="relative z-10 mx-auto flex h-full max-w-[1440px] flex-col justify-end px-4 pb-6 text-white sm:px-[7%] sm:pb-14 md:pb-18">
          <div className="min-w-0">
            <div
              key={`tag-${safeIdx}`}
              style={{ animation: 'editorialReveal 0.55s cubic-bezier(0.22, 1, 0.36, 1) both' }}
              className="mb-2.5 flex flex-wrap items-center gap-1.5 sm:mb-3 sm:gap-2.5"
            >
              <span className="border border-white/40 bg-stone-950/65 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white backdrop-blur-sm sm:px-3.5 sm:text-[11px] sm:tracking-[0.25em]">
                {bn ? current.tagBn : current.tagEn}
              </span>
              <span className="border border-amber-400/80 bg-stone-950/80 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-amber-300 backdrop-blur-sm sm:px-3 sm:text-[10px] sm:tracking-[0.22em]">
                ✦ NOKSHI <span className="italic text-amber-200">{bn ? 'ওয়্যার' : 'WEAR'}</span>
              </span>
            </div>

            <TypewriterTitle key={`${safeIdx}-${lang}`} text={activeTitle} />

            <p
              key={`sub-${safeIdx}`}
              style={{ animation: 'editorialReveal 0.75s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both' }}
              className="mt-2 max-w-xl text-xs leading-relaxed text-stone-200 drop-shadow-xs sm:mt-3 sm:text-base"
            >
              {bn ? current.subBn : current.subEn}
            </p>

            <div
              key={`cta-${safeIdx}`}
              style={{ animation: 'editorialReveal 0.75s cubic-bezier(0.22, 1, 0.36, 1) 0.35s both' }}
              className="mt-4 flex flex-wrap items-center gap-2.5 sm:mt-7 sm:gap-4"
            >
              <button
                type="button"
                onClick={() => scrollToShop(current.cat)}
                className="group relative min-h-10 overflow-hidden bg-white px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-stone-950 transition-all duration-300 hover:bg-amber-400 hover:text-stone-950 active:scale-[0.97] sm:min-h-11 sm:px-7 sm:py-3.5 sm:text-xs sm:tracking-[0.2em]"
              >
                <span className="relative z-10">{ctaLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPromo(true)}
                className="min-h-10 border border-white/70 bg-stone-950/45 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-sm transition-all duration-300 hover:border-amber-400 hover:bg-white/15 active:scale-[0.97] sm:min-h-11 sm:px-6 sm:py-3.5 sm:text-xs sm:tracking-[0.2em]"
              >
                {bn ? 'বিশেষ অফার' : 'SPECIAL OFFERS'}
              </button>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 sm:mt-8">
            <div className="flex items-center gap-2 sm:gap-2.5">
              {slides.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Slide ${i + 1}`}
                  onClick={() => setIdx(i)}
                  className={`relative h-1.5 overflow-hidden bg-white/30 transition-all duration-500 ${
                    i === safeIdx ? 'w-9 sm:w-12' : 'w-3.5 hover:bg-white/60 sm:w-4'
                  }`}
                >
                  {i === safeIdx && !paused && (
                    <span
                      key={safeIdx}
                      style={{
                        animation: `slideProgress ${slideIntervalMs}ms linear forwards`,
                      }}
                      className="absolute inset-0 origin-left bg-amber-400"
                    />
                  )}
                  {i === safeIdx && paused && <span className="absolute inset-0 bg-amber-400" />}
                </button>
              ))}

              <span className="ml-3 hidden font-mono text-[11px] tracking-[0.25em] text-white/70 sm:block">
                {String(safeIdx + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
              </span>
            </div>

            <div className="flex items-center gap-1.5 md:hidden">
              <button
                type="button"
                aria-label="Previous"
                onClick={prevSlide}
                className="grid h-9 w-9 place-items-center border border-white/30 bg-black/35 text-sm text-white backdrop-blur-sm transition-all duration-300 hover:bg-white hover:text-stone-950 active:scale-95"
              >
                ←
              </button>
              <button
                type="button"
                aria-label="Next"
                onClick={nextSlide}
                className="grid h-9 w-9 place-items-center border border-white/30 bg-black/35 text-sm text-white backdrop-blur-sm transition-all duration-300 hover:bg-white hover:text-stone-950 active:scale-95"
              >
                →
              </button>
            </div>
          </div>
        </div>
      </section>

      {showPromo && (
        <div
          onClick={() => setShowPromo(false)}
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-3 backdrop-blur-xs transition-opacity duration-300 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ animation: 'modalPop 0.4s cubic-bezier(0.22, 1, 0.36, 1) both' }}
            className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto bg-[#d94e1f] p-6 text-center text-white shadow-2xl sm:p-10"
          >
            <button
              type="button"
              onClick={() => setShowPromo(false)}
              aria-label="Close"
              className="absolute right-3 top-3 grid h-9 w-9 place-items-center text-xl text-white/80 transition hover:rotate-90 hover:text-white"
            >
              ✕
            </button>

            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-amber-200 sm:text-xs sm:tracking-[0.3em]">
              {bn ? 'নকশি ওয়্যার এক্সক্লুসিভ' : 'NOKSHI WEAR EXCLUSIVE'}
            </p>

            <div className="my-3.5 flex items-center justify-center gap-2.5 sm:my-4 sm:gap-3">
              <span className="text-3xl font-extrabold tracking-tight sm:text-5xl">
                {promoHeading}
              </span>
              <div className="text-left leading-none">
                <span className="block text-[10px] font-bold uppercase tracking-widest">
                  {bn ? 'সর্বোচ্চ' : 'UP TO'}
                </span>
                <span className="text-4xl font-black sm:text-6xl">
                  {formatPercent(promoPercent, bn)}
                </span>
              </div>
            </div>

            <p className="text-[11px] uppercase tracking-[0.16em] text-white/90 sm:text-xs sm:tracking-[0.2em]">
              {promoSubtitle}
            </p>

            {promoCode && (
              <div className="mt-5 inline-flex items-center gap-2.5 border border-white/35 bg-black/20 px-4 py-2 text-xs">
                <span className="uppercase tracking-[0.18em] text-white/80">
                  {bn ? 'কুপন:' : 'CODE:'}
                </span>
                <strong className="font-mono text-sm tracking-[0.2em] text-amber-200">
                  {promoCode}
                </strong>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="ml-1 border-l border-white/25 pl-2.5 text-[11px] font-bold uppercase tracking-wider text-white underline hover:text-amber-200"
                >
                  {bn ? 'কপি' : 'COPY'}
                </button>
              </div>
            )}

            <div>
              <button
                type="button"
                onClick={() => scrollToShop('all')}
                className="mt-6 min-h-11 bg-white px-7 py-3 text-xs font-bold uppercase tracking-[0.2em] text-stone-950 transition-all duration-300 hover:bg-stone-950 hover:text-white active:scale-[0.98] sm:mt-7 sm:px-8"
              >
                {bn ? 'এখনই কিনুন' : 'SHOP NOW'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}