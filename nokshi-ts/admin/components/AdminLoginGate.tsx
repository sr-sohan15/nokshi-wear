'use client';

import { FormEvent, KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { User } from '@/lib/types';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (opts: {
            client_id: string;
            auto_select?: boolean;
            ux_mode?: 'popup' | 'redirect';
            callback: (res: { credential: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            opts: {
              theme?: string;
              size?: string;
              width?: number;
              shape?: string;
              locale?: string;
            }
          ) => void;
        };
      };
    };
  }
}

interface AdminLoginGateProps {
  initialError?: string;
  onAuthenticated: (user: User) => void;
}

const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 60;
const LOCK_STORAGE_KEY = 'nokshi_admin_lock_until';
const LAST_EMAIL_KEY = 'nokshi_last_admin_email';

export default function AdminLoginGate({
  initialError = '',
  onAuthenticated,
}: AdminLoginGateProps) {
  const [authErr, setAuthErr] = useState(initialError);
  const [authInfo, setAuthInfo] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [resetMode, setResetMode] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockRemaining, setLockRemaining] = useState(0);

  const googleRef = useRef<HTMLDivElement>(null);
  const storeUrl = process.env.NEXT_PUBLIC_STORE_URL || 'http://localhost:3000';
  const hasGoogleClient = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

  useEffect(() => {
    if (initialError) setAuthErr(initialError);
  }, [initialError]);

  // ১. শেষ ব্যবহৃত ইমেইল, URL-এ থাকা রিসেট টোকেন এবং চলমান লকআউট টাইমার রিস্টোর
  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      const savedEmail = localStorage.getItem(LAST_EMAIL_KEY);
      if (savedEmail) setEmail(savedEmail);

      const lockUntil = Number(sessionStorage.getItem(LOCK_STORAGE_KEY) || '0');
      if (lockUntil > Date.now()) {
        const secsLeft = Math.ceil((lockUntil - Date.now()) / 1000);
        setLockRemaining(secsLeft);
        setAuthErr(
          `নিরাপত্তার স্বার্থে লগইন সাময়িকভাবে লক করা হয়েছে। ${secsLeft} সেকেন্ড পর আবার চেষ্টা করুন।`
        );
      }

      const params = new URLSearchParams(window.location.search);
      const urlToken = params.get('token');
      const urlEmail = params.get('email');
      if (urlEmail) setEmail(urlEmail);
      if (urlToken) {
        setResetToken(urlToken);
        setResetMode(true);
        setAuthInfo('ইমেইল থেকে প্রাপ্ত সিকিউরিটি টোকেন স্বয়ংক্রিয়ভাবে যুক্ত হয়েছে। এখন নতুন পাসওয়ার্ড সেট করুন।');
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // ২. লকআউট কাউন্টডাউন টাইমার
  useEffect(() => {
    if (lockRemaining <= 0) return;
    const timer = window.setInterval(() => {
      setLockRemaining((prev) => {
        if (prev <= 1) {
          try {
            sessionStorage.removeItem(LOCK_STORAGE_KEY);
          } catch {
            // ignore
          }
          setFailedAttempts(0);
          setAuthErr('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockRemaining]);

  // ৩. লোকাল ডেভেলপমেন্টে প্রাইভেট LAN IP থেকে localhost-এ রিডাইরেক্ট
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const host = window.location.hostname;
    if (/^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(host)) {
      const port = window.location.port ? `:${window.location.port}` : '';
      window.location.replace(
        `http://localhost${port}${window.location.pathname}${window.location.search}`
      );
    }
  }, []);

  const registerFailure = useCallback((message: string) => {
    setFailedAttempts((prev) => {
      const next = prev + 1;
      if (next >= MAX_ATTEMPTS) {
        const lockUntil = Date.now() + LOCKOUT_SECONDS * 1000;
        try {
          sessionStorage.setItem(LOCK_STORAGE_KEY, String(lockUntil));
        } catch {
          // ignore
        }
        setLockRemaining(LOCKOUT_SECONDS);
        setAuthErr(
          `নিরাপত্তার স্বার্থে লগইন সাময়িকভাবে লক করা হয়েছে। ${LOCKOUT_SECONDS} সেকেন্ড পর আবার চেষ্টা করুন।`
        );
      } else {
        setAuthErr(`${message} (${MAX_ATTEMPTS - next}টি চেষ্টা বাকি)`);
      }
      return next;
    });
  }, []);

  // ৪. রেসপন্সিভ Google Sign-In Initialization
  useEffect(() => {
    if (resetMode) return;
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) return;

    const mountBtn = () => {
      const g = window.google;
      const el = googleRef.current;
      if (!g || !el) return false;

      el.innerHTML = '';
      const btnWidth = Math.min(358, Math.max(240, (el.parentElement?.clientWidth || 358) - 2));
      g.accounts.id.initialize({
        client_id: clientId,
        auto_select: false,
        ux_mode: 'popup',
        callback: async ({ credential }) => {
          if (lockRemaining > 0) return;
          setAuthErr('');
          setAuthInfo('');
          setGoogleBusy(true);
          try {
            const { user } = await api<{ user: User }>('/auth/google', {
              method: 'POST',
              body: { credential },
            });
            if (user.role !== 'admin') {
              await api('/auth/logout', { method: 'POST' }).catch(() => {});
              registerFailure('প্রবেশ নিষিদ্ধ: এই অ্যাকাউন্টটি Admin হিসেবে অনুমোদিত নয়');
              return;
            }
            try {
              localStorage.setItem(LAST_EMAIL_KEY, user.email ?? '');
              sessionStorage.removeItem(LOCK_STORAGE_KEY);
            } catch {
              // ignore
            }
            setFailedAttempts(0);
            onAuthenticated(user);
          } catch (e) {
            registerFailure((e as Error).message || 'Google authentication ব্যর্থ হয়েছে');
          } finally {
            setGoogleBusy(false);
          }
        },
      });

      g.accounts.id.renderButton(el, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        width: btnWidth,
        locale: 'en',
      });
      return true;
    };

    mountBtn();

    const observer =
      typeof ResizeObserver !== 'undefined' && googleRef.current?.parentElement
        ? new ResizeObserver(() => mountBtn())
        : null;
    if (observer && googleRef.current?.parentElement) {
      observer.observe(googleRef.current.parentElement);
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existingScript) {
      existingScript.addEventListener('load', mountBtn);
      return () => {
        existingScript.removeEventListener('load', mountBtn);
        observer?.disconnect();
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      mountBtn();
    };
    document.head.appendChild(script);

    return () => {
      observer?.disconnect();
    };
  }, [resetMode, onAuthenticated, lockRemaining, registerFailure]);

  function handleKeyEvent(e: KeyboardEvent<HTMLInputElement>) {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  }

  async function handleEmailLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lockRemaining > 0) return;
    setAuthErr('');
    setAuthInfo('');
    setAuthBusy(true);
    const cleanEmail = email.trim().toLowerCase();
    try {
      const { user } = await api<{ user: User }>('/auth/login', {
        method: 'POST',
        body: { email: cleanEmail, password },
      });
      if (user.role !== 'admin') {
        await api('/auth/logout', { method: 'POST' }).catch(() => {});
        registerFailure('প্রবেশ নিষিদ্ধ: শুধুমাত্র অনুমোদিত Admin অ্যাকাউন্ট গ্রহণযোগ্য');
        return;
      }
      try {
        localStorage.setItem(LAST_EMAIL_KEY, cleanEmail);
        sessionStorage.removeItem(LOCK_STORAGE_KEY);
      } catch {
        // ignore
      }
      setFailedAttempts(0);
      setPassword('');
      onAuthenticated(user);
    } catch (err) {
      registerFailure((err as Error).message || 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleRequestResetLink() {
    setAuthErr('');
    setAuthInfo('');
    if (!email.trim()) {
      setAuthErr('আগে আপনার অনুমোদিত Admin Email লিখুন।');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await api<{ message?: string; token?: string }>('/auth/forgot', {
        method: 'POST',
        headers: { 'x-portal': 'admin' },
        body: { email: email.trim().toLowerCase() },
      });
      if (res.token) setResetToken(res.token);
      setAuthInfo(
        res.message ||
          'অনুমোদিত ইমেইল হলে রিসেট টোকেন পাঠানো হয়েছে। নিচে টোকেন ও নতুন পাসওয়ার্ড দিন।'
      );
    } catch (err) {
      setAuthErr((err as Error).message);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleCompletePasswordReset(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAuthErr('');
    setAuthInfo('');
    if (newPassword.length < 8) {
      setAuthErr('নিরাপত্তার জন্য কমপক্ষে ৮ অক্ষরের শক্তিশালী পাসওয়ার্ড দিন।');
      return;
    }
    setAuthBusy(true);
    try {
      await api('/auth/reset', {
        method: 'POST',
        headers: { 'x-portal': 'admin' },
        body: { token: resetToken.trim(), password: newPassword },
      });
      try {
        sessionStorage.removeItem(LOCK_STORAGE_KEY);
      } catch {
        // ignore
      }
      setPassword(newPassword);
      setNewPassword('');
      setResetToken('');
      setResetMode(false);
      setFailedAttempts(0);
      setLockRemaining(0);
      setAuthInfo('নতুন পাসওয়ার্ড সফলভাবে সেট হয়েছে ✓ এখন লগইন করুন।');
    } catch (err) {
      setAuthErr((err as Error).message);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handlePasteToken() {
    try {
      const text = await navigator.clipboard.readText();
      if (text?.trim()) {
        setResetToken(text.trim());
      }
    } catch {
      setAuthErr('ক্লিপবোর্ড অ্যাক্সেস ব্লক করা আছে—অনুগ্রহ করে ম্যানুয়ালি পেস্ট করুন।');
    }
  }

  const passwordScore =
    newPassword.length === 0
      ? 0
      : [
          newPassword.length >= 8,
          /[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword),
          /\d/.test(newPassword),
          /[^A-Za-z0-9]/.test(newPassword),
        ].filter(Boolean).length;

  const isLocked = lockRemaining > 0;
  const isBusy = authBusy || googleBusy;

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-stone-950 px-4 py-8 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(245,158,11,0.12),transparent_55%)]"
      />

      <style>{`
        @keyframes nokshiScaleIn {
          from { opacity: 0; transform: translateY(8px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .animate-nokshi-scale {
          animation: nokshiScaleIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
        }
      `}</style>

      <div className="animate-nokshi-scale relative z-10 w-full max-w-[430px] border border-white/15 bg-stone-900/95 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-sm sm:p-9">
        <div className="text-center">
          <span className="inline-block bg-amber-500 px-3 py-1 text-[10px] font-black tracking-[0.32em] text-stone-950">
            NOKSHI ATELIER
          </span>
          <h1 className="mt-4 text-xl font-bold tracking-tight sm:text-2xl">
            Executive Retail &amp; ERP Console
          </h1>
          <p className="mt-1.5 text-xs text-stone-400">
            Restricted Flagship Portal · Authorized Personnel Only
          </p>
        </div>

        {authErr && (
          <div
            role="alert"
            className="mt-5 border border-red-500/50 bg-red-950/75 px-3.5 py-2.5 text-center text-xs leading-relaxed text-red-200"
          >
            {authErr}
            {isLocked && (
              <div className="mt-1 font-mono text-[11px] font-bold text-amber-300">
                Retry available in {lockRemaining}s
              </div>
            )}
          </div>
        )}

        {authInfo && (
          <div
            role="status"
            className="mt-5 border border-emerald-500/50 bg-emerald-950/75 px-3.5 py-2.5 text-center text-xs leading-relaxed text-emerald-200"
          >
            {authInfo}
          </div>
        )}

        {!resetMode ? (
          <>
            {hasGoogleClient && (
              <>
                <div
                  className={`mt-6 transition-opacity ${
                    isLocked || isBusy ? 'pointer-events-none opacity-50' : ''
                  }`}
                >
                  <div
                    ref={googleRef}
                    className="flex min-h-[44px] justify-center overflow-hidden"
                  />
                </div>

                {googleBusy && (
                  <p className="mt-2 text-center text-[11px] font-medium text-amber-400">
                    Verifying Google Workspace clearance...
                  </p>
                )}

                <div className="my-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.26em] text-stone-500">
                  <span className="h-px flex-1 bg-white/15" />
                  <span>or credentials</span>
                  <span className="h-px flex-1 bg-white/15" />
                </div>
              </>
            )}

            <form
              onSubmit={handleEmailLogin}
              className={`grid gap-3 ${!hasGoogleClient ? 'mt-6' : ''}`}
            >
              <div className="relative">
                <label htmlFor="admin-email" className="sr-only">
                  Admin Email Address
                </label>
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={isLocked || isBusy}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Authorized Admin Email*"
                  className="min-h-[44px] w-full rounded-none border border-white/20 bg-white px-3.5 pr-12 text-base text-stone-950 placeholder:text-stone-400 outline-none transition focus:border-amber-500 disabled:opacity-60 sm:text-xs"
                />
                {email && !isLocked && !isBusy && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => {
                      setEmail('');
                      try {
                        localStorage.removeItem(LAST_EMAIL_KEY);
                      } catch {
                        // ignore
                      }
                    }}
                    title="Clear saved email"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1 py-0.5 text-[10px] font-bold text-stone-400 hover:text-stone-950"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="admin-password" className="sr-only">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    name="password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    disabled={isLocked || isBusy}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyUp={handleKeyEvent}
                    onKeyDown={handleKeyEvent}
                    placeholder="Security Password*"
                    className="min-h-[44px] w-full rounded-none border border-white/20 bg-white px-3.5 pr-16 text-base text-stone-950 placeholder:text-stone-400 outline-none transition focus:border-amber-500 disabled:opacity-60 sm:text-xs"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1 py-0.5 text-[10px] font-bold uppercase tracking-wider text-stone-600 hover:text-stone-950"
                  >
                    {showPass ? 'Hide' : 'Show'}
                  </button>
                </div>
                {capsLockOn && (
                  <p className="mt-1.5 text-[11px] font-medium text-amber-400">
                    ⚠ Caps Lock is currently ON
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-0.5 text-[11px]">
                <span className="flex items-center gap-1.5 text-stone-400">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Admin Shield Active
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAuthErr('');
                    setAuthInfo('');
                    setResetMode(true);
                  }}
                  className="font-semibold text-amber-400 hover:underline"
                >
                  Forgot / Set Password?
                </button>
              </div>

              <button
                type="submit"
                disabled={isLocked || isBusy}
                className="mt-1.5 min-h-[46px] w-full bg-amber-500 text-xs font-bold uppercase tracking-[0.24em] text-stone-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLocked
                  ? `LOCKED (${lockRemaining}S)`
                  : authBusy
                    ? 'AUTHENTICATING...'
                    : 'ENTER COMMAND CONSOLE'}
              </button>
            </form>
          </>
        ) : (
          <div className="mt-6 grid gap-3">
            <div className="border border-white/10 bg-stone-950/90 p-3 text-[11px] leading-relaxed text-stone-300">
              প্রথমে আপনার অনুমোদিত Admin ইমেইলে রিসেট টোকেন পাঠান, এরপর ইমেইলের টোকেন ও কমপক্ষে ৮ অক্ষরের নতুন পাসওয়ার্ড সেট করুন।
            </div>

            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Authorized Admin Email*"
              className="min-h-[44px] w-full rounded-none border border-white/20 bg-white px-3.5 text-base text-stone-950 placeholder:text-stone-400 outline-none focus:border-amber-500 sm:text-xs"
            />

            <button
              type="button"
              disabled={isBusy}
              onClick={handleRequestResetLink}
              className="min-h-[42px] w-full border border-amber-500 bg-amber-500/15 text-xs font-bold uppercase tracking-[0.18em] text-amber-400 transition hover:bg-amber-500 hover:text-stone-950 disabled:opacity-50"
            >
              {authBusy ? 'DISPATCHING TOKEN...' : '1. Send Reset Token to Email'}
            </button>

            <form
              onSubmit={handleCompletePasswordReset}
              className="mt-2 grid gap-3 border-t border-white/10 pt-3"
            >
              <div className="relative">
                <input
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="2. Paste Security Token*"
                  className="min-h-[44px] w-full rounded-none border border-white/20 bg-white px-3.5 pr-16 font-mono text-base text-stone-950 placeholder:font-sans placeholder:text-stone-400 outline-none focus:border-amber-500 sm:text-xs"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={handlePasteToken}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-600 hover:text-stone-950"
                >
                  Paste
                </button>
              </div>

              <div>
                <div className="relative">
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="3. New Password (min 8 characters)*"
                    className="min-h-[44px] w-full rounded-none border border-white/20 bg-white px-3.5 pr-16 text-base text-stone-950 placeholder:text-stone-400 outline-none focus:border-amber-500 sm:text-xs"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowNewPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1 py-0.5 text-[10px] font-bold uppercase tracking-wider text-stone-600 hover:text-stone-950"
                  >
                    {showNewPass ? 'Hide' : 'Show'}
                  </button>
                </div>

                {newPassword.length > 0 && (
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {[1, 2, 3, 4].map((level) => (
                      <span
                        key={level}
                        className={`h-1 flex-1 transition-colors ${
                          passwordScore >= level
                            ? passwordScore <= 2
                              ? 'bg-red-400'
                              : passwordScore === 3
                                ? 'bg-amber-400'
                                : 'bg-emerald-400'
                            : 'bg-white/15'
                        }`}
                      />
                    ))}
                    <span className="ml-1 text-[10px] uppercase tracking-wider text-stone-400">
                      {passwordScore <= 2 ? 'Weak' : passwordScore === 3 ? 'Good' : 'Strong'}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isBusy}
                className="min-h-[46px] w-full bg-amber-500 text-xs font-bold uppercase tracking-[0.2em] text-stone-950 transition hover:bg-amber-400 disabled:opacity-50"
              >
                {authBusy ? 'UPDATING CREDENTIALS...' : 'Save New Password'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setResetMode(false);
                setAuthErr('');
                setAuthInfo('');
              }}
              className="mt-1 text-center text-[11px] font-semibold text-stone-400 hover:text-white"
            >
              ← Back to Admin Sign In
            </button>
          </div>
        )}

        <div className="mt-6 border-t border-white/10 pt-4 text-center">
          <a
            href={storeUrl}
            className="text-[11px] uppercase tracking-widest text-stone-400 transition hover:text-amber-400"
          >
            ← Return to Nokshi Storefront
          </a>
          <p className="mt-2 text-[10px] tracking-wider text-stone-600">
            HTTP-Only Encrypted Session · Audit Monitored
          </p>
        </div>
      </div>
    </main>
  );
}