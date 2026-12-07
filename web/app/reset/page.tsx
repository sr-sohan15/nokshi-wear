'use client';

import { FormEvent, Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { toast } from '@/lib/toast';
import { useI18n } from '@/lib/i18n';

type ResetSettings = {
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

function getPasswordStrength(pw: string): { score: number; hasLength: boolean; hasMix: boolean } {
  const hasLength = pw.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(pw);
  const hasNumberOrSymbol = /[\d\W_]/.test(pw);
  const hasMix = hasLetter && hasNumberOrSymbol;
  let score = 0;
  if (pw.length > 0) score = 1;
  if (hasLength) score = 2;
  if (hasLength && hasMix && pw.length >= 10) score = 3;
  return { score, hasLength, hasMix };
}

function ResetForm() {
  const { lang } = useI18n();
  const bn = lang === 'bn';

  const token = useSearchParams().get('token') ?? '';
  const r = useRouter();

  const [info, setInfo] = useState<ResetSettings>({});
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api<ResetSettings>('/settings')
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

  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;
  const canSubmit = !busy && strength.hasLength && password === confirmPassword;

  const waHelpUrl = `https://wa.me/${intlPhone}?text=${encodeURIComponent(
    bn
      ? `আসসালামু আলাইকুম ${brandName}, আমার অ্যাকাউন্টের পাসওয়ার্ড রিসেট করতে সাহায্য প্রয়োজন।`
      : `Hello ${brandName}, I need help resetting my account password.`
  )}`;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;

    if (!strength.hasLength) {
      setErr(bn ? 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে' : 'Password must be at least 8 characters');
      return;
    }

    if (password !== confirmPassword) {
      setErr(bn ? 'দুটি পাসওয়ার্ড একরকম হয়নি' : 'Passwords do not match');
      return;
    }

    setErr('');
    setBusy(true);
    try {
      await api('/auth/reset', {
        method: 'POST',
        body: { token, password },
      });
      toast(bn ? 'পাসওয়ার্ড বদলেছে, এবার লগইন করুন ✓' : 'Password updated, please sign in ✓');
      r.push('/login');
    } catch (x) {
      setErr(
        x instanceof Error && x.message
          ? x.message
          : bn
            ? 'পাসওয়ার্ড আপডেট করা যায়নি, নতুন লিংক নিয়ে চেষ্টা করুন'
            : 'Could not reset password. Please request a new link.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto my-6 w-full max-w-[460px] px-3.5 sm:my-14 sm:px-4">
      <div className="rounded-none border border-amber-500/25 bg-white p-5 shadow-xl dark:border-amber-500/20 dark:bg-stone-950 sm:p-9">
        <div className="mb-5 text-center sm:mb-6">
          <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-600 dark:text-amber-400 sm:text-[11px]">
            {brandName} · {bn ? 'অ্যাকাউন্ট সিকিউরিটি' : 'ACCOUNT SECURITY'}
          </span>
          <h1 className="mt-1.5 text-xl font-extrabold tracking-wide text-stone-950 dark:text-stone-50 sm:text-2xl">
            {bn ? 'নতুন পাসওয়ার্ড সেট করুন' : 'SET NEW PASSWORD'}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
            {bn
              ? 'আপনার অ্যাকাউন্টের জন্য কমপক্ষে ৮ অক্ষরের একটি নতুন পাসওয়ার্ড দিন।'
              : 'Choose a strong password of at least 8 characters for your account.'}
          </p>
        </div>

        {!token ? (
          <div className="border border-amber-400/50 bg-amber-50/80 p-5 text-center dark:border-amber-700/60 dark:bg-amber-950/30">
            <p className="text-xs font-medium leading-relaxed text-amber-950 dark:text-amber-200">
              {bn
                ? 'রিসেট লিংকটি অসম্পূর্ণ বা মেয়াদোত্তীর্ণ। অনুগ্রহ করে আবার রিসেট লিংক পাঠান।'
                : 'This reset link is missing or expired. Please request a new password reset link.'}
            </p>
            <Link
              href="/forgot"
              className="mt-4 inline-flex min-h-11 items-center justify-center rounded-none bg-stone-950 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.18em] text-amber-300 transition hover:brightness-125 dark:bg-amber-400 dark:text-stone-950"
            >
              {bn ? 'নতুন লিংক পাঠান' : 'REQUEST NEW LINK'}
            </Link>
          </div>
        ) : (
          <>
            {err && (
              <div
                role="alert"
                className="mb-4 border border-red-300 bg-red-50 px-3.5 py-2.5 text-center text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              >
                {err}
              </div>
            )}

            <form onSubmit={submit} className="grid gap-4">
              <div>
                <label
                  htmlFor="reset-password"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400"
                >
                  {bn ? 'নতুন পাসওয়ার্ড *' : 'NEW PASSWORD *'}
                </label>
                <div className="relative flex items-center">
                  <input
                    id="reset-password"
                    name="password"
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (err) setErr('');
                    }}
                    autoComplete="new-password"
                    placeholder={bn ? 'নতুন পাসওয়ার্ড (৮+ অক্ষর)' : 'New password (min 8 chars)'}
                    className="min-h-11 w-full rounded-none border border-stone-300 bg-transparent px-3.5 py-2.5 pr-16 text-sm outline-none transition focus:border-amber-500 dark:border-stone-700"
                  />
                  <button
                    type="button"
                    data-compact="true"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-500 transition hover:text-amber-600 dark:hover:text-amber-300"
                  >
                    {showPass ? (bn ? 'লুকান' : 'HIDE') : bn ? 'দেখুন' : 'SHOW'}
                  </button>
                </div>

                {/* ডাইনামিক পাসওয়ার্ড স্ট্রেন্থ বার */}
                {password.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <div className="grid grid-cols-3 gap-1">
                      {[1, 2, 3].map((step) => (
                        <span
                          key={step}
                          className={`h-1 transition-colors ${
                            strength.score >= step
                              ? strength.score === 1
                                ? 'bg-red-500'
                                : strength.score === 2
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              : 'bg-stone-200 dark:bg-stone-800'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                      <span>
                        {strength.hasLength
                          ? bn
                            ? '✓ কমপক্ষে ৮ অক্ষর পূর্ণ হয়েছে'
                            : '✓ 8+ characters met'
                          : bn
                            ? `আরও ${8 - password.length} অক্ষর দিন`
                            : `${8 - password.length} more char(s) needed`}
                      </span>
                      <span className="font-semibold">
                        {strength.score === 1
                          ? bn
                            ? 'দুর্বল'
                            : 'Weak'
                          : strength.score === 2
                            ? bn
                              ? 'ভালো'
                              : 'Good'
                            : bn
                              ? 'শক্তিশালী'
                              : 'Strong'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="reset-confirm"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400"
                >
                  {bn ? 'পাসওয়ার্ড নিশ্চিত করুন *' : 'CONFIRM PASSWORD *'}
                </label>
                <input
                  id="reset-confirm"
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (err) setErr('');
                  }}
                  autoComplete="new-password"
                  placeholder={bn ? 'পুনরায় পাসওয়ার্ড লিখুন' : 'Re-enter new password'}
                  className={`min-h-11 w-full rounded-none border bg-transparent px-3.5 py-2.5 text-sm outline-none transition ${
                    passwordsMismatch
                      ? 'border-red-400 focus:border-red-500'
                      : confirmPassword.length > 0 && !passwordsMismatch
                        ? 'border-emerald-500/70 focus:border-emerald-500'
                        : 'border-stone-300 focus:border-amber-500 dark:border-stone-700'
                  }`}
                />
                {passwordsMismatch && (
                  <p className="mt-1 text-[11px] font-medium text-red-500">
                    {bn ? 'পাসওয়ার্ড দুটি মিলছে না' : 'Passwords do not match'}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={!canSubmit}
                className="mt-1 min-h-12 w-full rounded-none bg-stone-950 py-3.5 text-xs font-bold uppercase tracking-[0.2em] text-amber-300 transition hover:brightness-125 active:scale-[0.98] disabled:opacity-45 dark:bg-amber-400 dark:text-stone-950"
              >
                {busy
                  ? bn
                    ? 'আপডেট হচ্ছে...'
                    : 'UPDATING...'
                  : bn
                    ? 'পাসওয়ার্ড বদলান'
                    : 'UPDATE PASSWORD'}
              </button>
            </form>
          </>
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
            {bn ? 'সাহায্য প্রয়োজন? WhatsApp ↗' : 'Need help? WhatsApp ↗'}
          </a>
        </div>
      </div>
    </section>
  );
}

export default function Reset() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-12 h-80 w-[min(460px,92vw)] animate-pulse border border-stone-200 bg-stone-100 dark:border-stone-800 dark:bg-stone-900" />
      }
    >
      <ResetForm />
    </Suspense>
  );
}