'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/lib/toast';
import { Product, User } from '@/lib/types';

type ReviewItem = {
  _id?: string;
  id?: string;
  name: string;
  rating: number;
  comment: string;
  size?: string;
  verified?: boolean;
  createdAt?: string;
};

type SizeRow = {
  size: string;
  chest: string;
  length: string;
  shoulder?: string;
};

const SIZE_CHARTS: Record<Product['category'], SizeRow[]> = {
  women: [
    { size: 'XS', chest: '34"', length: '40"', shoulder: '13.5"' },
    { size: 'S', chest: '36"', length: '41"', shoulder: '14"' },
    { size: 'M', chest: '38"', length: '42"', shoulder: '14.5"' },
    { size: 'L', chest: '40"', length: '43"', shoulder: '15"' },
    { size: 'XL', chest: '42"', length: '44"', shoulder: '15.5"' },
    { size: 'XXL', chest: '44"', length: '44.5"', shoulder: '16"' },
  ],
  men: [
    { size: 'S', chest: '38"', length: '40"', shoulder: '16.5"' },
    { size: 'M', chest: '40"', length: '41"', shoulder: '17"' },
    { size: 'L', chest: '42"', length: '42"', shoulder: '17.5"' },
    { size: 'XL', chest: '44"', length: '43"', shoulder: '18"' },
    { size: 'XXL', chest: '46"', length: '44"', shoulder: '18.5"' },
  ],
  kids: [
    { size: '2-3Y', chest: '24"', length: '21"', shoulder: '10"' },
    { size: '4-5Y', chest: '26"', length: '24"', shoulder: '11"' },
    { size: '6-7Y', chest: '28"', length: '27"', shoulder: '12"' },
    { size: '8-9Y', chest: '30"', length: '30"', shoulder: '13"' },
    { size: '10-12Y', chest: '32"', length: '33"', shoulder: '14"' },
  ],
};

const QUICK_TAGS_BN = ['কাপড়ের মান অসাধারণ', 'একদম পারফেক্ট ফিট', 'রঙ ছবির মতোই সুন্দর', 'দ্রুত ডেলিভারি'];
const QUICK_TAGS_EN = ['Premium fabric quality', 'True to size fit', 'Color matches photos', 'Fast delivery'];

export default function ReviewDialog({
  p,
  onClose,
}: {
  p: Product;
  onClose: () => void;
}) {
  const { lang } = useI18n();
  const bn = lang === 'bn';

  const [tab, setTab] = useState<'reviews' | 'size'>('reviews');
  const [unit, setUnit] = useState<'in' | 'cm'>('in');
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [starFilter, setStarFilter] = useState<number>(0);

  // রিভিউ সাবমিশন ফর্ম স্টেট
  const [name, setName] = useState('');
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [pickedSize, setPickedSize] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Escape চাপলে মডাল বন্ধ এবং ব্যাকগ্রাউন্ড স্ক্রল লক
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  // রিভিউ তালিকা ও লগইন করা ইউজারের নাম লোড
  useEffect(() => {
    let alive = true;
    setLoading(true);

    Promise.all([
      api<ReviewItem[] | { reviews?: ReviewItem[] }>(`/reviews/${p._id}`)
        .catch(() => api<ReviewItem[] | { reviews?: ReviewItem[] }>(`/reviews?product=${p._id}`))
        .catch(() => []),
      api<{ user: User | null }>('/auth/me').catch(() => null),
    ]).then(([revRes, authRes]) => {
      if (!alive) return;
      const list = Array.isArray(revRes) ? revRes : revRes?.reviews ?? [];
      setReviews(list);
      if (authRes?.user?.name) {
        setName((prev) => prev || authRes.user!.name);
      }
      setLoading(false);
    });

    return () => {
      alive = false;
    };
  }, [p._id]);

  const stats = useMemo(() => {
    const total = reviews.length;
    const dist = [5, 4, 3, 2, 1].map((star) => {
      const count = reviews.filter((r) => Math.round(r.rating) === star).length;
      return { star, count, pct: total ? Math.round((count / total) * 100) : 0 };
    });
    const avg = total
      ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / total).toFixed(1)
      : '0.0';
    return { total, dist, avg };
  }, [reviews]);

  const visibleReviews = useMemo(
    () => (starFilter ? reviews.filter((r) => Math.round(r.rating) === starFilter) : reviews),
    [reviews, starFilter]
  );

  // প্রোডাক্টে যেসব সাইজ আছে সেগুলো অনুযায়ী সাইজ চার্ট ফিল্টার/হাইলাইট
  const availableSizes = useMemo(
    () => (p.sizes ?? []).map((s) => s.s.toUpperCase()),
    [p.sizes]
  );

  const chartRows = useMemo(() => {
    const base = SIZE_CHARTS[p.category] || SIZE_CHARTS.women;
    if (!availableSizes.length) return base;
    const matched = base.filter((row) => availableSizes.includes(row.size.toUpperCase()));
    return matched.length > 0 ? matched : base;
  }, [p.category, availableSizes]);

  function formatMeasure(val?: string) {
    if (!val) return '—';
    if (unit === 'in') return val;
    const num = parseFloat(val);
    if (Number.isNaN(num)) return val;
    return `${Math.round(num * 2.54)} cm`;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    const cleanName = name.trim();
    const cleanComment = comment.trim();

    if (cleanName.length < 2) {
      toast(bn ? 'আপনার নাম লিখুন' : 'Please enter your name');
      return;
    }
    if (cleanComment.length < 4) {
      toast(bn ? 'সংক্ষেপে আপনার মতামত লিখুন' : 'Please write a short review');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        productId: p._id,
        product: p._id,
        name: cleanName,
        rating,
        comment: cleanComment,
        size: pickedSize || undefined,
      };
      const created = await api<ReviewItem | { review?: ReviewItem }>('/reviews', {
        method: 'POST',
        body: payload,
      });
      const newItem: ReviewItem =
        created && 'rating' in created
          ? created
          : (created as { review?: ReviewItem })?.review ?? {
              id: String(Date.now()),
              name: cleanName,
              rating,
              comment: cleanComment,
              size: pickedSize || undefined,
              createdAt: new Date().toISOString(),
            };

      setReviews((prev) => [newItem, ...prev]);
      setComment('');
      setPickedSize('');
      setRating(5);
      toast(bn ? 'আপনার রিভিউ যুক্ত হয়েছে ✓' : 'Thank you for your review ✓');
    } catch (err) {
      toast(err instanceof Error ? err.message : bn ? 'রিভিউ পাঠানো যায়নি' : 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs sm:items-center sm:p-4"
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={bn ? 'রিভিউ ও সাইজ গাইড' : 'Reviews & Size Guide'}
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.98 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden border border-stone-200 bg-white text-stone-900 shadow-2xl dark:border-stone-800 dark:bg-stone-950 dark:text-stone-100 sm:max-h-[86dvh]"
        >
          {/* হেডার */}
          <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-4 py-3.5 dark:border-stone-800 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-gold">
                {bn ? 'নকশি এটেলিয়ার' : 'NOKSHI ATELIER'}
              </p>
              <h2 className="mt-0.5 truncate text-base font-bold sm:text-lg">
                {bn ? p.nameBn : p.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={bn ? 'বন্ধ করুন' : 'Close'}
              className="grid h-9 w-9 shrink-0 place-items-center border border-stone-300 text-sm transition hover:border-gold hover:text-gold active:scale-95 dark:border-stone-700"
            >
              ✕
            </button>
          </div>

          {/* ট্যাব সুইচার */}
          <div className="flex border-b border-stone-200 bg-stone-50/70 px-4 dark:border-stone-800 dark:bg-stone-900/50 sm:px-6">
            <button
              type="button"
              onClick={() => setTab('reviews')}
              className={`relative min-h-11 px-3 py-2.5 text-xs font-bold uppercase tracking-[0.16em] transition sm:px-4 ${
                tab === 'reviews'
                  ? 'text-gold'
                  : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              {bn
                ? `⭐ কাস্টমার রিভিউ (${stats.total.toLocaleString('bn-BD')})`
                : `⭐ REVIEWS (${stats.total})`}
              {tab === 'reviews' && (
                <motion.span
                  layoutId="nokshi-review-dialog-tab"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-gold"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => setTab('size')}
              className={`relative min-h-11 px-3 py-2.5 text-xs font-bold uppercase tracking-[0.16em] transition sm:px-4 ${
                tab === 'size'
                  ? 'text-gold'
                  : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              {bn ? '📏 সাইজ গাইড' : '📏 SIZE GUIDE'}
              {tab === 'size' && (
                <motion.span
                  layoutId="nokshi-review-dialog-tab"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-gold"
                />
              )}
            </button>
          </div>

          {/* বডি */}
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
            {tab === 'reviews' ? (
              <div className="space-y-6">
                {/* রেটিং সামারি ও ডিস্ট্রিবিউশন */}
                <div className="grid gap-4 border border-stone-200 bg-stone-50/70 p-4 dark:border-stone-800 dark:bg-stone-900/50 sm:grid-cols-12 sm:items-center">
                  <div className="text-center sm:col-span-4 sm:border-r sm:border-stone-200 sm:pr-4 dark:sm:border-stone-800">
                    <p className="text-3xl font-extrabold text-stone-950 dark:text-white sm:text-4xl">
                      {stats.avg}
                    </p>
                    <p className="mt-1 text-sm tracking-widest text-amber-500">★★★★★</p>
                    <p className="mt-1 text-[11px] text-stone-500">
                      {bn
                        ? `মোট ${stats.total.toLocaleString('bn-BD')}টি রিভিউ`
                        : `Based on ${stats.total} reviews`}
                    </p>
                  </div>

                  <div className="space-y-1.5 sm:col-span-8">
                    {stats.dist.map((row) => {
                      const active = starFilter === row.star;
                      return (
                        <button
                          key={row.star}
                          type="button"
                          onClick={() => setStarFilter((prev) => (prev === row.star ? 0 : row.star))}
                          className={`flex w-full items-center gap-2 text-left text-xs transition ${
                            active ? 'font-bold text-gold' : 'text-stone-600 dark:text-stone-300'
                          }`}
                        >
                          <span className="w-8 shrink-0">{row.star}★</span>
                          <div className="h-2 flex-1 overflow-hidden bg-stone-200 dark:bg-stone-800">
                            <div
                              style={{ width: `${row.pct}%` }}
                              className="h-full bg-gold transition-all duration-300"
                            />
                          </div>
                          <span className="w-8 shrink-0 text-right text-[11px] text-stone-400">
                            {row.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* নতুন রিভিউ লেখার ফর্ম */}
                <form
                  onSubmit={handleSubmit}
                  className="space-y-3 border border-stone-200 p-3.5 dark:border-stone-800 sm:p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-stone-800 dark:text-stone-200">
                      {bn ? 'আপনার অভিজ্ঞতা শেয়ার করুন' : 'WRITE A REVIEW'}
                    </p>

                    {/* ইন্টারেক্টিভ স্টার পিকার */}
                    <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const filled = (hoverRating || rating) >= star;
                        return (
                          <button
                            key={star}
                            type="button"
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(0)}
                            onClick={() => setRating(star)}
                            aria-label={`${star} star`}
                            className={`text-xl leading-none transition active:scale-90 ${
                              filled ? 'text-amber-500' : 'text-stone-300 dark:text-stone-700'
                            }`}
                          >
                            ★
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={bn ? 'আপনার নাম *' : 'Your Name *'}
                      className="min-h-10 w-full border border-stone-300 bg-transparent px-3 py-2 text-xs outline-none focus:border-gold dark:border-stone-700 sm:text-sm"
                    />
                    {availableSizes.length > 0 && (
                      <select
                        value={pickedSize}
                        onChange={(e) => setPickedSize(e.target.value)}
                        aria-label="Size purchased"
                        className="min-h-10 w-full border border-stone-300 bg-white px-3 py-2 text-xs outline-none focus:border-gold dark:border-stone-700 dark:bg-stone-950 sm:text-sm"
                      >
                        <option value="">
                          {bn ? 'কেনা সাইজ (ঐচ্ছিক)' : 'Size Purchased (Optional)'}
                        </option>
                        {availableSizes.map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* কুইক ফিডব্যাক ট্যাগ */}
                  <div className="flex flex-wrap gap-1.5">
                    {(bn ? QUICK_TAGS_BN : QUICK_TAGS_EN).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setComment((prev) => (prev ? `${prev} · ${tag}` : tag))
                        }
                        className="border border-stone-200 px-2.5 py-1 text-[11px] text-stone-600 transition hover:border-gold hover:text-gold active:scale-95 dark:border-stone-800 dark:text-stone-300"
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>

                  <textarea
                    required
                    rows={2}
                    maxLength={400}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={
                      bn
                        ? 'কাপড়ের মান, সাইজ ও ফিট কেমন লেগেছে লিখুন...'
                        : 'Share details on fabric quality, fit, and comfort...'
                    }
                    className="w-full border border-stone-300 bg-transparent px-3 py-2 text-xs outline-none focus:border-gold dark:border-stone-700 sm:text-sm"
                  />

                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-10 w-full bg-stone-950 px-4 py-2.5 text-xs font-bold uppercase tracking-[0.18em] text-white transition hover:bg-gold hover:text-stone-950 active:scale-[0.99] disabled:opacity-50 dark:bg-white dark:text-stone-950 dark:hover:bg-gold sm:w-auto"
                  >
                    {submitting
                      ? bn
                        ? 'জমা হচ্ছে...'
                        : 'SUBMITTING...'
                      : bn
                        ? 'রিভিউ জমা দিন'
                        : 'SUBMIT REVIEW'}
                  </button>
                </form>

                {/* রিভিউ তালিকা */}
                <div className="space-y-3">
                  {starFilter > 0 && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-stone-500">
                        {bn ? `${starFilter}★ রিভিউ দেখানো হচ্ছে` : `Showing ${starFilter}★ reviews`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setStarFilter(0)}
                        className="font-bold text-gold hover:underline"
                      >
                        {bn ? 'সব দেখুন' : 'Show all'}
                      </button>
                    </div>
                  )}

                  {loading ? (
                    <div className="space-y-2.5">
                      {[1, 2].map((n) => (
                        <div
                          key={n}
                          className="h-20 animate-pulse border border-stone-200 bg-stone-100/70 dark:border-stone-800 dark:bg-stone-900/50"
                        />
                      ))}
                    </div>
                  ) : visibleReviews.length > 0 ? (
                    visibleReviews.map((rev, idx) => (
                      <div
                        key={rev._id || rev.id || idx}
                        className="border border-stone-200 p-3.5 dark:border-stone-800"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-stone-900 dark:text-stone-100 sm:text-sm">
                              {rev.name}
                            </span>
                            {rev.size && (
                              <span className="border border-stone-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-stone-500 dark:border-stone-800">
                                {bn ? `সাইজ: ${rev.size}` : `Size: ${rev.size}`}
                              </span>
                            )}
                          </div>
                          <span className="text-xs tracking-wider text-amber-500">
                            {'★'.repeat(Math.max(1, Math.min(5, Math.round(rev.rating))))}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-stone-600 dark:text-stone-300 sm:text-sm">
                          {rev.comment}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="border border-dashed border-stone-200 py-8 text-center text-xs text-stone-500 dark:border-stone-800">
                      {bn
                        ? 'এখনো কোনো রিভিউ নেই। আপনিই প্রথম রিভিউ দিন!'
                        : 'No reviews yet. Be the first to review this piece!'}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              /* ডাইনামিক সাইজ গাইড ট্যাব */
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                      {bn ? 'বডি মেজারমেন্ট চার্ট' : 'Body Measurement Chart'}
                    </h3>
                    <p className="text-xs text-stone-500">
                      {bn
                        ? 'হাতে তৈরি পোশাক হওয়ায় ±০.৫ ইঞ্চি পার্থক্য হতে পারে।'
                        : 'Handcrafted garments may vary by ±0.5 inch.'}
                    </p>
                  </div>

                  {/* Inches / CM ডাইনামিক ইউনিট সুইচার */}
                  <div className="flex border border-stone-300 dark:border-stone-700">
                    {(['in', 'cm'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setUnit(u)}
                        className={`px-3 py-1 text-[11px] font-bold uppercase transition ${
                          unit === u
                            ? 'bg-stone-950 text-white dark:bg-white dark:text-stone-950'
                            : 'text-stone-500 hover:text-stone-900 dark:text-stone-400'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto border border-stone-200 dark:border-stone-800">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-stone-200 bg-stone-50 text-[11px] uppercase tracking-wider text-stone-500 dark:border-stone-800 dark:bg-stone-900">
                      <tr>
                        <th className="px-3.5 py-2.5">{bn ? 'সাইজ' : 'Size'}</th>
                        <th className="px-3.5 py-2.5">{bn ? 'বুক (Chest)' : 'Chest'}</th>
                        <th className="px-3.5 py-2.5">{bn ? 'লম্বা (Length)' : 'Length'}</th>
                        <th className="px-3.5 py-2.5">{bn ? 'কাঁধ (Shoulder)' : 'Shoulder'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                      {chartRows.map((row) => (
                        <tr
                          key={row.size}
                          className="transition hover:bg-stone-50/80 dark:hover:bg-stone-900/40"
                        >
                          <td className="px-3.5 py-2.5 font-bold text-gold">{row.size}</td>
                          <td className="px-3.5 py-2.5">{formatMeasure(row.chest)}</td>
                          <td className="px-3.5 py-2.5">{formatMeasure(row.length)}</td>
                          <td className="px-3.5 py-2.5">{formatMeasure(row.shoulder)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="border border-amber-200/70 bg-amber-50/60 p-3 text-xs leading-relaxed text-stone-700 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-stone-300">
                  {bn
                    ? '💡 পরামর্শ: দুই সাইজের মাঝামাঝি হলে আরামদায়ক ফিটের জন্য এক সাইজ বড় বেছে নেওয়ার পরামর্শ দেওয়া হলো।'
                    : '💡 Fit Tip: If you are between two sizes, we recommend sizing up for a relaxed atelier drape.'}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}