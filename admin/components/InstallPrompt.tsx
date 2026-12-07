'use client';

import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'nokshi_admin_install_dismissed_until';
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const ICON_FALLBACKS = ['/icon-512.png', '/icon-192.png', '/favicon.ico'];

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIosDevice, setIsIosDevice] = useState(false);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [visible, setVisible] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [iconIndex, setIconIndex] = useState(0);
  const [brandName, setBrandName] = useState('Nokshi Admin');
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  const syncBrandFromStorage = useCallback(() => {
    try {
      const raw = localStorage.getItem('nokshi_store_settings_v1');
      if (!raw) return;
      const parsed = JSON.parse(raw) as { brandName?: string };
      if (parsed?.brandName?.trim()) {
        setBrandName(`${parsed.brandName.trim()} Admin`);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    syncBrandFromStorage();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'nokshi_store_settings_v1') {
        syncBrandFromStorage();
      }
    };
    window.addEventListener('storage', handleStorage);

    let refreshing = false;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          if (reg.waiting) {
            setWaitingWorker(reg.waiting);
          }
          reg.addEventListener('updatefound', () => {
            const incoming = reg.installing;
            if (!incoming) return;
            incoming.addEventListener('statechange', () => {
              if (incoming.state === 'installed' && navigator.serviceWorker.controller) {
                setWaitingWorker(incoming);
              }
            });
          });
        })
        .catch(() => {});

      const onControllerChange = () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      };
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

      return () => {
        window.removeEventListener('storage', handleStorage);
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      };
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, [syncBrandFromStorage]);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    let dismissedUntil = 0;
    try {
      dismissedUntil = Number(localStorage.getItem(DISMISS_KEY) || '0');
    } catch {
      // ignore
    }

    const isCoolingDown = dismissedUntil > Date.now();
    let timerId: number | undefined;

    const reveal = () => {
      if (timerId) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => setVisible(true), 800);
    };

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!isStandalone && !isCoolingDown) {
        reveal();
      }
    };

    const handleInstalled = () => {
      setVisible(false);
      setDeferredPrompt(null);
      try {
        localStorage.removeItem(DISMISS_KEY);
      } catch {
        // ignore
      }
    };

    const handleManualOpen = () => {
      syncBrandFromStorage();
      setVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    window.addEventListener('nokshi-admin:open-install-prompt', handleManualOpen);

    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua);
    const safari = ios && /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);
    setIsIosDevice(ios);
    setIsIosSafari(safari);

    if (!isStandalone && ios && !isCoolingDown) {
      reveal();
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
      window.removeEventListener('nokshi-admin:open-install-prompt', handleManualOpen);
      if (timerId) {
        window.clearTimeout(timerId);
      }
    };
  }, [syncBrandFromStorage]);

  // নতুন Service Worker আপডেট পেলে প্রম্পট দেখানো
  useEffect(() => {
    if (waitingWorker) {
      setVisible(true);
    }
  }, [waitingWorker]);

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

  function handleUpdateApp() {
    if (!waitingWorker) {
      window.location.reload();
      return;
    }
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  }

  function handleDismiss() {
    setVisible(false);
    setWaitingWorker(null);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + COOLDOWN_MS));
    } catch {
      // ignore
    }
  }

  function handleIconError() {
    setIconIndex((prev) => (prev + 1 < ICON_FALLBACKS.length ? prev + 1 : prev));
  }

  if (!visible) return null;

  const currentIcon = ICON_FALLBACKS[iconIndex];
  const isUpdateMode = Boolean(waitingWorker);

  return (
    <aside
      aria-label={isUpdateMode ? 'App Update Available' : 'Install Admin Console'}
      className="fixed bottom-4 inset-x-3 z-50 rounded-xl border border-amber-500/30 bg-stone-950/95 p-3.5 text-stone-100 shadow-2xl backdrop-blur-md sm:bottom-5 sm:right-5 sm:left-auto sm:w-[375px] sm:p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={currentIcon}
            alt={brandName}
            onError={handleIconError}
            className="h-11 w-11 shrink-0 rounded-lg border border-amber-500/40 bg-stone-900 object-cover"
          />
          <div className="min-w-0">
            <p className="truncate text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-400">
              {isUpdateMode ? 'SYSTEM UPDATE READY' : 'EXECUTIVE ERP CONSOLE'}
            </p>
            <h3 className="truncate text-sm font-semibold text-stone-50">
              {isUpdateMode ? `Update ${brandName}` : `Install ${brandName}`}
            </h3>
            <p className="line-clamp-2 text-xs text-stone-400">
              {isUpdateMode
                ? 'নতুন ভার্সন প্রস্তুত। সর্বশেষ ফিচার পেতে এখনই রিলোড করুন।'
                : isIosDevice
                  ? isIosSafari
                    ? 'Safari-তে Share (↑) ট্যাপ করে "Add to Home Screen" সিলেক্ট করুন।'
                    : 'ব্রাউজার মেনু থেকে Share / Add to Home Screen সিলেক্ট করে অ্যাপ হিসেবে সেভ করুন।'
                  : 'Quick dashboard access & standalone desktop/mobile app.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Close"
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
          {isUpdateMode ? 'Later' : 'Not now'}
        </button>

        {isUpdateMode ? (
          <button
            type="button"
            onClick={handleUpdateApp}
            className="rounded-md bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-stone-950 transition hover:bg-emerald-400 active:scale-[0.98]"
          >
            Reload &amp; Update
          </button>
        ) : (
          !isIosDevice &&
          deferredPrompt && (
            <button
              type="button"
              disabled={installing}
              onClick={handleInstallClick}
              className="rounded-md bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-stone-950 transition hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60"
            >
              {installing ? 'Installing...' : 'Install Console'}
            </button>
          )
        )}
      </div>
    </aside>
  );
}