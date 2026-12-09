'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type InstallSettings = {
  brandName?: string;
  appIconUrl?: string;
  installCooldownDays?: number;
  installTitleBn?: string;
  installTitleEn?: string;
  installSubBn?: string;
  installSubEn?: string;
};

const DISMISS_KEY = 'nokshi_install_dismissed_until';
const DEFAULT_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export default function InstallPrompt() {
  const { lang } = useI18n();
  const bn = lang === 'bn';

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [platformMode, setPlatformMode] = useState<'native' | 'ios-safari' | 'manual-only'>('native');
  const [visible, setVisible] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [iconSrc, setIconSrc] = useState('/icon-512.png');
  const [cooldownMs, setCooldownMs] = useState<number>(DEFAULT_COOLDOWN_MS);
  const [copy, setCopy] = useState<{
    brand?: string;
    titleBn?: string;
    titleEn?: string;
    subBn?: string;
    subEn?: string;
  }>({});

  useEffect(() => {
    let alive = true;
    api<InstallSettings>('/settings')
      .then((res) => {
        if (!alive || !res) return;
        if (res.appIconUrl) setIconSrc(res.appIconUrl);
        if (typeof res.installCooldownDays === 'number' && res.installCooldownDays > 0) {
          setCooldownMs(res.installCooldownDays * 24 * 60 * 60 * 1000);
        }
        setCopy({
          brand: res.brandName,
          titleBn: res.installTitleBn,
          titleEn: res.installTitleEn,
          subBn: res.installSubBn,
          subEn: res.installSubEn,
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    let dismissedUntil = 0;
    try {
      dismissedUntil = Number(localStorage.getItem(DISMISS_KEY) || '0');
    } catch {}

    const isCoolingDown = dismissedUntil > Date.now();
    let timerId: number | undefined;
    let shown = false;

    const reveal = (delay = 1200) => {
      if (shown) return;
      shown = true;
      timerId = window.setTimeout(() => setVisible(true), delay);
    };

    const onScroll = () => {
      if (window.scrollY > 180) {
        reveal(1200);
        window.removeEventListener('scroll', onScroll);
      }
    };

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setPlatformMode('native');
      if (!isCoolingDown) {
        reveal(1200);
        window.addEventListener('scroll', onScroll, { passive: true });
      }
    };

    const handleInstalled = () => {
      setVisible(false);
      setDeferredPrompt(null);
      try {
        localStorage.removeItem(DISMISS_KEY);
      } catch {}
    };

    const handleManualOpen = () => {
      setVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    window.addEventListener('nokshi:open-install-prompt', handleManualOpen);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);

    if (isIos && isSafari) {
      setPlatformMode('ios-safari');
      if (!isCoolingDown) {
        reveal(1200);
        window.addEventListener('scroll', onScroll, { passive: true });
      }
    } else {
      setPlatformMode('manual-only');
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
      window.removeEventListener('nokshi:open-install-prompt', handleManualOpen);
      window.removeEventListener('scroll', onScroll);
      if (timerId) window.clearTimeout(timerId);
    };
  }, []);

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setVisible(false);
      }
    } finally {
      setInstalling(false);
      setDeferredPrompt(null);
    }
  }

  function handleDismiss() {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + cooldownMs));
    } catch {}
  }

  const brandLabel = copy.brand || (bn ? 'নকশি এটেলিয়ার' : 'NOKSHI ATELIER');
  const titleText = bn
    ? copy.titleBn || 'অ্যাপ হিসেবে ইনস্টল করুন'
    : copy.titleEn || 'Install Nokshi App';

  const descText =
    platformMode === 'ios-safari'
      ? bn
        ? 'Safari-এর Share (↑) বাটনে ট্যাপ করে "Add to Home Screen" দিন।'
        : 'Tap Share (↑) in Safari, then choose "Add to Home Screen".'
      : deferredPrompt
        ? bn
          ? copy.subBn || 'দ্রুত অ্যাক্সেস, স্মুথ ব্রাউজিং ও ফুল-স্ক্রিন অভিজ্ঞতার জন্য।'
          : copy.subEn || 'Faster browsing, quick re-entry & full-screen app view.'
        : bn
          ? 'ব্রাউজার মেনু (⋮) থেকে "Add to Home Screen" বা "Install App" বেছে নিন।'
          : 'Open browser menu (⋮) and select "Install App" or "Add to Home Screen".';

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          aria-label={bn ? 'অ্যাপ ইনস্টল বার্তা' : 'Install app prompt'}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-20 inset-x-3 z-40 rounded-xl border border-stone-800/90 bg-stone-950/95 p-3.5 text-white shadow-2xl backdrop-blur-md sm:bottom-5 sm:left-5 sm:right-auto sm:w-[375px] sm:p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={iconSrc}
                alt={brandLabel}
                onError={() => {
                  if (iconSrc !== '/icon-192.png') setIconSrc('/icon-192.png');
                }}
                className="h-11 w-11 shrink-0 rounded-lg border border-gold/30 bg-stone-900 object-cover"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
                    {brandLabel}
                  </p>
                  <span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                    PWA
                  </span>
                </div>
                <h3 className="truncate text-sm font-semibold text-stone-50">{titleText}</h3>
                <p className="line-clamp-2 text-xs text-stone-400">{descText}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label={bn ? 'বন্ধ করুন' : 'Close'}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-xs text-stone-400 transition hover:bg-stone-800 hover:text-stone-100"
            >
              ✕
            </button>
          </div>

          <div className="mt-3 flex items-center justify-end gap-2 border-t border-stone-800/80 pt-2.5">
            <button
              type="button"
              onClick={handleDismiss}
              className="rounded-md px-3 py-1.5 text-xs font-medium text-stone-400 transition hover:bg-stone-900 hover:text-stone-200"
            >
              {bn ? 'পরে করব' : 'Not now'}
            </button>

            {deferredPrompt && (
              <button
                type="button"
                disabled={installing}
                onClick={handleInstallClick}
                className="rounded-md bg-gold px-3.5 py-1.5 text-xs font-semibold text-stone-950 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
              >
                {installing
                  ? bn
                    ? 'ইনস্টল হচ্ছে...'
                    : 'Installing...'
                  : bn
                    ? 'ইনস্টল'
                    : 'Install'}
              </button>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}