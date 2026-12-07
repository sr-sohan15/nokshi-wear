'use client';

import Script from 'next/script';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { toast } from '@/lib/toast';
import { User } from '@/lib/types';

type GIS = {
  accounts: {
    id: {
      initialize: (o: {
        client_id: string;
        auto_select?: boolean;
        ux_mode?: 'popup' | 'redirect';
        callback: (r: { credential: string }) => void;
      }) => void;
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
    };
  };
};

const ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:3001';

export default function GoogleButton({
  redirectTo,
  text = 'continue_with',
}: {
  redirectTo?: string;
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
}) {
  const ref = useRef<HTMLDivElement>(null);
  const lastWidthRef = useRef<number>(0);
  const r = useRouter();
  const searchParams = useSearchParams();
  const { lang } = useI18n();
  const bn = lang === 'bn';

  const [err, setErr] = useState('');
  const [ready, setReady] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [isDark, setIsDark] = useState(false);

  // ডার্ক/লাইট মোড পরিবর্তন লাইভ ট্র্যাক করা
  useEffect(() => {
    const checkTheme = () => {
      setIsDark(document.documentElement.classList.contains('dark'));
    };
    checkTheme();

    const observer = new MutationObserver(checkTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  const targetPath =
    redirectTo ||
    searchParams?.get('next') ||
    searchParams?.get('redirect') ||
    '/';

  const renderGoogleBtn = useCallback(() => {
    const g = (window as unknown as { google?: GIS }).google;
    const el = ref.current;
    if (!g || !el || !ID) return;

    const parentWidth = el.parentElement?.clientWidth || 320;
    const btnWidth = Math.min(360, Math.max(220, parentWidth - 2));
    lastWidthRef.current = btnWidth;

    g.accounts.id.initialize({
      client_id: ID,
      auto_select: false,
      ux_mode: 'popup',
      callback: async ({ credential }) => {
        setErr('');
        setVerifying(true);
        try {
          const { user } = await api<{ user: User }>('/auth/google', {
            method: 'POST',
            body: { credential },
          });
          toast(
            bn
              ? `স্বাগতম, ${user.name || 'নকশি সদস্য'} ✓`
              : `Welcome back, ${user.name || 'Member'} ✓`
          );
          if (user.role === 'admin') {
            window.location.assign(ADMIN_URL);
          } else {
            const safeNext = targetPath.startsWith('/') ? targetPath : '/';
            r.push(safeNext);
            r.refresh();
          }
        } catch (x) {
          setErr(
            (x as Error).message ||
              (bn ? 'Google লগইন ব্যর্থ হয়েছে' : 'Google sign-in failed')
          );
        } finally {
          setVerifying(false);
        }
      },
    });

    el.innerHTML = '';
    g.accounts.id.renderButton(el, {
      theme: isDark ? 'filled_black' : 'outline',
      size: 'large',
      shape: 'rectangular',
      width: btnWidth,
      text,
      locale: bn ? 'bn' : 'en',
    });
    setReady(true);
  }, [bn, isDark, r, targetPath, text]);

  useEffect(() => {
    if (ID) renderGoogleBtn();
  }, [renderGoogleBtn]);

  // মোবাইল রোটেশন বা স্ক্রিন রিসাইজে বাটন উইডথ অটো-অ্যাডজাস্ট
  useEffect(() => {
    const parent = ref.current?.parentElement;
    if (!ID || !parent || typeof ResizeObserver === 'undefined') return;

    const ro = new ResizeObserver(() => {
      const nextWidth = Math.min(360, Math.max(220, parent.clientWidth - 2));
      if (Math.abs(nextWidth - lastWidthRef.current) >= 8) {
        renderGoogleBtn();
      }
    });
    ro.observe(parent);
    return () => ro.disconnect();
  }, [renderGoogleBtn]);

  return (
    <div className="mt-4 w-full">
      <div className="relative my-4 flex items-center justify-center">
        <div className="h-px w-full bg-stone-200 dark:bg-stone-800" />
        <span className="bg-white px-3 text-[11px] font-medium uppercase tracking-widest text-stone-400 dark:bg-stone-900">
          {bn ? 'অথবা' : 'OR'}
        </span>
        <div className="h-px w-full bg-stone-200 dark:bg-stone-800" />
      </div>

      {ID ? (
        <div className="relative w-full">
          <Script
            src="https://accounts.google.com/gsi/client"
            strategy="afterInteractive"
            onLoad={renderGoogleBtn}
          />
          <div
            ref={ref}
            className={`grid min-h-[44px] w-full justify-center overflow-hidden transition-opacity duration-200 ${
              verifying ? 'pointer-events-none opacity-50' : 'opacity-100'
            }`}
          />
          {!ready && (
            <div className="mx-auto h-[42px] w-full max-w-[360px] animate-pulse border border-stone-200 bg-stone-100 dark:border-stone-800 dark:bg-stone-800/60" />
          )}
          {verifying && (
            <div className="mt-2 flex items-center justify-center gap-2 text-xs font-medium text-gold">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-gold/30 border-t-gold" />
              <span>
                {bn ? 'অ্যাকাউন্ট যাচাই করা হচ্ছে...' : 'Verifying your Nokshi account...'}
              </span>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() =>
            setErr(
              bn
                ? 'Google লগইন চালু করতে .env ফাইলে GOOGLE_CLIENT_ID ও NEXT_PUBLIC_GOOGLE_CLIENT_ID বসাও।'
                : 'Add GOOGLE_CLIENT_ID & NEXT_PUBLIC_GOOGLE_CLIENT_ID in .env to enable Google login.'
            )
          }
          className="flex min-h-[44px] w-full items-center justify-center gap-3 border border-stone-300 bg-white px-3 py-2.5 text-xs font-semibold tracking-wide text-stone-800 transition hover:border-gold active:scale-[0.99] dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
        >
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
            />
            <path
              fill="#4285F4"
              d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
            />
            <path
              fill="#FBBC05"
              d="M5.3 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.6 7.4C.6 9.4 0 11.6 0 14s.6 4.6 1.6 6.6l3.7-2.8z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 21.4 7.4 24 12 24z"
            />
          </svg>
          <span>{bn ? 'Google দিয়ে লগইন করুন' : 'Continue with Google'}</span>
        </button>
      )}

      {err && (
        <p role="alert" className="mt-2 text-center text-xs font-medium text-red-500">
          {err}
        </p>
      )}
    </div>
  );
}