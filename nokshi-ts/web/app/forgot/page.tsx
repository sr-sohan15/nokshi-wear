'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/lib/toast';

type ForgotSettings = {
  brandName?: string;
  whatsappNumber?: string;
  supportPhone?: string;
  supportEmail?: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

export default function Forgot() {
  const { lang } = useI18n();
  const bn = lang === 'bn';

  const [info, setInfo] = useState<ForgotSettings>({});
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api<ForgotSettings>('/settings')
      .then((res) => {
        if (alive && res) setInfo(res);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const brandName = (info.brandName || DEFAULTS.brand).trim().toUpperCase();
  const rawPhone = (info.whatsappNumber || info.supportPhone || DEFAULTS.phone).trim();
  const intlPhone = toIntlDigits(rawPhone);

  const isGmail = email.trim().toLowerCase().endsWith('@gmail.com');

  const waHelpUrl = `https://wa.me/${intlPhone}?text=${encodeURIComponent(
    bn
      ? `আসসালামু আলাইকুম ${brandName}, আমি আমার অ্যাকাউন্টের পাসওয়ার্ড রিসেট করতে পারছি না${email ? ` (${email.trim()})` : ''}।`
      : `Hello ${brandName}, I need help recovering access to my account${email ? ` (${email.trim()})` : ''}.`
  )}`;

  async function requestResetLink() {
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setErr(bn ? 'সঠিক ইমেইল ঠিকানা দিন' : 'Please enter a valid email address');
      return;
    }

    setErr('');
    setBusy(true);
    try {
      await api('/auth/forgot', {
        method: 'POST',
        body: { email: cleanEmail },
      });
      setEmail(cleanEmail);
      setDone(true);
      setCooldown(60);
      toast(
        bn
          ? 'রিসেট লিংক পাঠানো হয়েছে, ইনবক্স চেক করুন ✓'
          : 'Reset link sent, please check your inbox ✓'
      );
    } catch (x) {
      setErr(
        x instanceof Error && x.message
          ? x.message
          : bn
            ? 'রিসেট লিংক পাঠানো যায়নি, কিছুক্ষণ পর আবার চেষ্টা করুন'
            : 'Unable to send reset link right now. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    await requestResetLink();
  }

  return (
    <section className="mx-auto my-6 w-full max-w-[460px] px-3.5 sm:my-14 sm:px-4">
      <div className="rounded-none border border-amber-500/25 bg-white p-5 shadow-xl dark:border-amber-500/20 dark:bg-stone-950 sm:p-9">
        <div className="mb-5 text-center sm:mb-6">
          <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-600 dark:text-amber-400 sm:text-[11px]">
            {brandName} · {bn ? 'অ্যাকাউন্ট রিকভারি' : 'ACCOUNT RECOVERY'}
          </span>
          <h1 className="mt-1.5 text-xl font-extrabold tracking-wide text-stone-950 dark:text-stone-50 sm:text-2xl">
            {bn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'FORGOT PASSWORD?'}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
            {bn
              ? 'আপনার নিবন্ধিত ইমেইল ঠিকানা দিন, আমরা পাসওয়ার্ড রিসেট করার লিংক পাঠিয়ে দেব।'
              : 'Enter your registered email address and we will send you a password reset link.'}
          </p>
        </div>

        {err && (
          <div
            role="alert"
            className="mb-4 border border-red-300 bg-red-50 px-3.5 py-2.5 text-center text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            {err}
          </div>
        )}

        {done ? (
          <div className="border border-amber-500/40 bg-amber-500/10 p-5 text-center">
            <div className="mx-auto mb-3 grid h-11 w-11 place-items-center border border-amber-500 text-lg font-bold text-amber-600 dark:text-amber-400">
              ✓
            </div>
            <p className="text-xs font-semibold leading-relaxed text-stone-900 dark:text-stone-100 sm:text-sm">
              {bn
                ? `${email} ঠিকানাটি আমাদের কাছে থাকলে একটি রিসেট লিংক পাঠানো হয়েছে (৩০ মিনিট বৈধ)। অনুগ্রহ করে ইনবক্স ও স্প্যাম ফোল্ডার চেক করুন।`
                : `If ${email} exists in our system, a reset link has been sent (valid for 30 minutes). Please check your inbox and spam folder.`}
            </p>

            {/* ইনবক্স ওপেন ও রিসেন্ড অ্যাকশন */}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
              {isGmail && (
                <a
                  href="https://mail.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center justify-center bg-stone-950 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300 transition hover:brightness-125 dark:bg-amber-400 dark:text-stone-950"
                >
                  {bn ? 'Gmail খুলুন ↗' : 'OPEN GMAIL ↗'}
                </a>
              )}

              <button
                type="button"
                data-compact="true"
                disabled={busy || cooldown > 0}
                onClick={requestResetLink}
                className="min-h-10 border border-stone-300 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-stone-800 transition hover:border-amber-500 hover:text-amber-600 disabled:opacity-50 dark:border-stone-700 dark:text-stone-200"
              >
                {busy
                  ? bn
                    ? 'পাঠানো হচ্ছে...'
                    : 'SENDING...'
                  : cooldown > 0
                    ? bn
                      ? `পুনরায় পাঠান (${cooldown.toLocaleString('bn-BD')}সে)`
                      : `RESEND (${cooldown}s)`
                    : bn
                      ? 'আবার লিংক পাঠান'
                      : 'RESEND LINK'}
              </button>
            </div>

            <button
              type="button"
              data-compact="true"
              onClick={() => {
                setDone(false);
                setErr('');
              }}
              className="mt-3 text-[11px] font-semibold text-stone-500 underline underline-offset-2 hover:text-amber-600 dark:text-stone-400"
            >
              {bn ? 'অন্য ইমেইল ব্যবহার করুন' : 'Use a different email'}
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            <div>
              <label
                htmlFor="forgot-email"
                className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400"
              >
                {bn ? 'ইমেইল ঠিকানা *' : 'EMAIL ADDRESS *'}
              </label>
              <input
                id="forgot-email"
                name="email"
                type="email"
                inputMode="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (err) setErr('');
                }}
                placeholder="you@gmail.com"
                className="min-h-11 w-full rounded-none border border-stone-300 bg-transparent px-3.5 py-2.5 text-sm outline-none transition focus:border-amber-500 dark:border-stone-700"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mt-1 min-h-12 w-full rounded-none bg-stone-950 py-3.5 text-xs font-bold uppercase tracking-[0.2em] text-amber-300 transition hover:brightness-125 active:scale-[0.98] disabled:opacity-50 dark:bg-amber-400 dark:text-stone-950"
            >
              {busy
                ? bn
                  ? 'পাঠানো হচ্ছে...'
                  : 'SENDING LINK...'
                : bn
                  ? 'রিসেট লিংক পাঠান'
                  : 'SEND RESET LINK'}
            </button>
          </form>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-4 text-xs dark:border-stone-800">
          <Link
            href="/login"
            className="font-semibold text-stone-700 transition hover:text-amber-600 dark:text-stone-300 dark:hover:text-amber-300"
          >
            {bn ? '← লগইন পেজে ফিরে যান' : '← Back to Sign In'}
          </Link>

          <a
            href={waHelpUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
          >
            {bn ? 'সহায়তা: WhatsApp ↗' : 'Help: WhatsApp ↗'}
          </a>
        </div>
      </div>
    </section>
  );
}