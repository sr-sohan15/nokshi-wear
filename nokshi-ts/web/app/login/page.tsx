'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import GoogleButton from '@/components/GoogleButton';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/lib/toast';
import { User } from '@/lib/types';

type LoginSettings = {
  brandName?: string;
  loginBgUrl?: string;
  whatsappNumber?: string;
  supportPhone?: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const DEFAULTS = {
  brand: 'NOKSHI WEAR',
  bgUrl:
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1800&q=85',
  phone: '01724247815',
};

function sanitizeRedirect(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return null;
}

function LoginContent() {
  const { lang } = useI18n();
  const bn = lang === 'bn';
  const r = useRouter();
  const searchParams = useSearchParams();

  const initialMode = searchParams.get('mode') === 'register';
  const redirectTarget = sanitizeRedirect(
    searchParams.get('redirect') || searchParams.get('next')
  );

  const [info, setInfo] = useState<LoginSettings>({});
  const [reg, setReg] = useState(initialMode);
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api<LoginSettings>('/settings')
      .then((res) => {
        if (alive && res) setInfo(res);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const brandName = (info.brandName || DEFAULTS.brand).trim().toUpperCase();
  const bgUrl = (info.loginBgUrl || DEFAULTS.bgUrl).trim();

  function switchMode(nextReg: boolean) {
    setReg(nextReg);
    setStep(1);
    setErr('');
    setPassword('');
  }

  function handleNextStep(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr('');
    const cleanEmail = email.trim().toLowerCase();

    if (reg && name.trim().length < 2) {
      setErr(bn ? 'আপনার পূর্ণ নাম লিখুন' : 'Please enter your full name');
      return;
    }

    if (!EMAIL_RE.test(cleanEmail)) {
      setErr(bn ? 'সঠিক ইমেইল ঠিকানা দিন' : 'Please enter a valid email address');
      return;
    }

    setEmail(cleanEmail);
    setStep(2);
  }

  async function submitAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;

    if (password.length < 8) {
      setErr(
        bn
          ? 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে'
          : 'Password must be at least 8 characters'
      );
      return;
    }

    setErr('');
    setBusy(true);
    try {
      const payload = reg
        ? { name: name.trim(), email: email.trim().toLowerCase(), password }
        : { email: email.trim().toLowerCase(), password };

      const { user } = await api<{ user: User }>(
        reg ? '/auth/register' : '/auth/login',
        { method: 'POST', body: payload }
      );

      toast(
        reg
          ? bn
            ? `স্বাগতম ${user.name || ''}! অ্যাকাউন্ট তৈরি হয়েছে ✓`
            : `Welcome ${user.name || ''}! Account created ✓`
          : bn
            ? 'সফলভাবে লগইন হয়েছে ✓'
            : 'Signed in successfully ✓'
      );

      const destination =
        user.role === 'admin' ? '/admin' : redirectTarget || '/';
      r.push(destination);
      r.refresh();
    } catch (x) {
      setErr(
        x instanceof Error && x.message
          ? x.message
          : bn
            ? 'লগইন সম্পন্ন করা যায়নি, তথ্য যাচাই করে আবার চেষ্টা করুন'
            : 'Authentication failed. Please check your details and try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="relative flex min-h-[calc(100dvh-104px)] w-full items-center justify-center overflow-hidden bg-stone-950 px-3.5 py-8 sm:px-4 sm:py-14">
      {/* ফুল-স্ক্রিন কারুশিল্পের ব্যাকগ্রাউন্ড ছবি */}
      <div
        aria-hidden="true"
        className="absolute inset-0 scale-105 bg-cover bg-center bg-no-repeat transition-all duration-700"
        style={{ backgroundImage: `url('${bgUrl}')` }}
      />
      {/* উষ্ণ ডার্ক ওভারলে */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/45 to-black/75"
      />

      {/* সেন্টার ফ্রস্টেড ডার্ক গ্লাস কার্ড */}
      <div className="relative z-10 w-full max-w-[430px] overflow-hidden border border-white/15 bg-stone-950/70 text-white shadow-2xl backdrop-blur-md">
        <div className="px-5 pb-7 pt-6 sm:px-9 sm:pb-8 sm:pt-7">
          {/* ব্র্যান্ড ও ১/২ স্টেপ ইন্ডিকেটর */}
          <div className="text-center">
            <span className="block text-[10px] font-bold uppercase tracking-[0.28em] text-amber-400">
              {brandName} · {bn ? `${step === 1 ? '১' : '২'}/২` : `${step}/2`}
            </span>

            {/* ডাইনামিক লগইন / সাইন আপ ট্যাব সুইচার */}
            <div className="mx-auto mt-3 grid max-w-[240px] grid-cols-2 border border-white/20 bg-black/40 p-0.5 text-xs font-bold uppercase tracking-wider">
              <button
                type="button"
                data-compact="true"
                onClick={() => switchMode(false)}
                className={`py-1.5 transition ${
                  !reg
                    ? 'bg-amber-400 text-stone-950'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                {bn ? 'লগইন' : 'Login'}
              </button>
              <button
                type="button"
                data-compact="true"
                onClick={() => switchMode(true)}
                className={`py-1.5 transition ${
                  reg
                    ? 'bg-amber-400 text-stone-950'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                {bn ? 'সাইন আপ' : 'Sign Up'}
              </button>
            </div>

            <h1 className="mt-3 text-xl font-semibold tracking-wide text-white sm:text-2xl">
              {reg ? (bn ? 'নতুন অ্যাকাউন্ট খুলুন' : 'Create Account') : bn ? 'স্বাগতম' : 'Welcome Back'}
            </h1>
          </div>

          {err && (
            <div
              role="alert"
              className="mt-4 border border-red-400/50 bg-red-950/75 px-3 py-2 text-center text-xs text-red-200"
            >
              {err}
            </div>
          )}

          {/* ধাপ ১: ইমেইল (এবং সাইন আপ হলে নাম) */}
          {step === 1 ? (
            <form onSubmit={handleNextStep} className="mt-5 grid gap-3">
              {reg && (
                <div>
                  <label htmlFor="auth-name" className="sr-only">
                    {bn ? 'পূর্ণ নাম' : 'Full Name'}
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    maxLength={60}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (err) setErr('');
                    }}
                    placeholder={bn ? 'আপনার পূর্ণ নাম*' : 'Full Name*'}
                    className="h-11 w-full rounded-none border border-white/80 bg-white px-3.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-amber-400"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="sr-only">
                  {bn ? 'ইমেইল ঠিকানা' : 'Email Address'}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  inputMode="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (err) setErr('');
                  }}
                  placeholder={bn ? 'ইমেইল ঠিকানা*' : 'Email Address*'}
                  className="h-11 w-full rounded-none border border-white/80 bg-white px-3.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-amber-400"
                />
              </div>

              <button
                type="submit"
                className="mt-1 h-11 w-full rounded-none bg-black text-xs font-bold uppercase tracking-[0.22em] text-amber-300 transition hover:bg-amber-400 hover:text-stone-950 active:scale-[0.99]"
              >
                {bn ? 'পরবর্তী ধাপ →' : 'CONTINUE →'}
              </button>
            </form>
          ) : (
            /* ধাপ ২: পাসওয়ার্ড দিয়ে লগইন বা রেজিস্ট্রেশন সম্পন্ন */
            <form onSubmit={submitAuth} className="mt-5 grid gap-3">
              <div className="flex items-center justify-between border border-white/20 bg-white/10 px-3 py-2 text-xs text-stone-200">
                <span className="truncate">{email}</span>
                <button
                  type="button"
                  data-compact="true"
                  onClick={() => {
                    setStep(1);
                    setErr('');
                  }}
                  className="ml-2 shrink-0 font-semibold text-amber-400 hover:underline"
                >
                  {bn ? 'পরিবর্তন' : 'Change'}
                </button>
              </div>

              <div className="relative flex items-center">
                <label htmlFor="auth-password" className="sr-only">
                  {bn ? 'পাসওয়ার্ড' : 'Password'}
                </label>
                <input
                  id="auth-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoFocus
                  autoComplete={reg ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (err) setErr('');
                  }}
                  placeholder={
                    bn
                      ? 'পাসওয়ার্ড দিন (কমপক্ষে ৮ অক্ষর)*'
                      : 'Password (min 8 characters)*'
                  }
                  className="h-11 w-full rounded-none border border-white/80 bg-white px-3.5 pr-16 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-amber-400"
                />
                <button
                  type="button"
                  data-compact="true"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-600 hover:text-black"
                >
                  {showPass ? (bn ? 'লুকান' : 'HIDE') : bn ? 'দেখুন' : 'SHOW'}
                </button>
              </div>

              {reg && password.length > 0 && (
                <p
                  className={`text-[11px] ${
                    password.length >= 8 ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {password.length >= 8
                    ? bn
                      ? '✓ পাসওয়ার্ডের দৈর্ঘ্য ঠিক আছে'
                      : '✓ Password length looks good'
                    : bn
                      ? `আরও ${8 - password.length} অক্ষর দিন`
                      : `${8 - password.length} more character(s) needed`}
                </p>
              )}

              {!reg && (
                <div className="text-right">
                  <Link
                    href="/forgot"
                    className="text-[11px] text-amber-400 transition hover:underline"
                  >
                    {bn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
                  </Link>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="mt-1 h-11 w-full rounded-none bg-black text-xs font-bold uppercase tracking-[0.22em] text-amber-300 transition hover:bg-amber-400 hover:text-stone-950 active:scale-[0.99] disabled:opacity-50"
              >
                {busy
                  ? bn
                    ? 'অপেক্ষা করুন...'
                    : 'PLEASE WAIT...'
                  : reg
                    ? bn
                      ? 'অ্যাকাউন্ট খুলুন'
                      : 'CREATE ACCOUNT'
                    : bn
                      ? 'লগইন করুন'
                      : 'SIGN IN'}
              </button>
            </form>
          )}

          {/* একক OR ডিভাইডার */}
          <div className="my-4 flex items-center gap-3 text-xs text-stone-200 sm:my-5">
            <span className="h-px flex-1 bg-white/35" />
            <span className="lowercase tracking-wider">{bn ? 'অথবা' : 'or'}</span>
            <span className="h-px flex-1 bg-white/35" />
          </div>

          {/* Google বাটন */}
          <GoogleButton />
        </div>

        {/* বটম সলিড ব্ল্যাক ফুটার বার */}
        <div className="bg-black py-3.5 text-center text-xs text-white">
          {reg ? (
            <>
              <span>{bn ? 'আগে থেকেই অ্যাকাউন্ট আছে? ' : 'Already registered? '}</span>
              <button
                type="button"
                data-compact="true"
                onClick={() => switchMode(false)}
                className="font-semibold text-amber-400 transition hover:underline"
              >
                {bn ? 'লগইন করুন' : 'Sign In Now'}
              </button>
            </>
          ) : (
            <>
              <span>{bn ? 'এখনও নিবন্ধিত নন? ' : 'Not registered? '}</span>
              <button
                type="button"
                data-compact="true"
                onClick={() => switchMode(true)}
                className="font-semibold text-amber-400 transition hover:underline"
              >
                {bn ? 'এখনই সাইন আপ করুন' : 'Sign Up Now'}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default function Login() {
  return (
    <Suspense
      fallback={
        <section className="flex min-h-[calc(100dvh-104px)] items-center justify-center bg-stone-950 px-4">
          <div className="h-96 w-full max-w-[430px] animate-pulse border border-white/15 bg-stone-900" />
        </section>
      }
    >
      <LoginContent />
    </Suspense>
  );
}