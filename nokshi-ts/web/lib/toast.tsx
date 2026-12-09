'use client';
import { useEffect, useState } from 'react';

export const toast = (msg: string) => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('toast', { detail: msg }));
};

export function ToastHost() {
  const [list, setList] = useState<{ id: number; msg: string }[]>([]);

  useEffect(() => {
    const h = (e: Event) => {
      const id = Date.now() + Math.random();
      const msg = (e as CustomEvent<string>).detail ?? '';
      if (!msg) return;
      setList((l) => [...l, { id, msg }]);
      setTimeout(() => {
        setList((l) => l.filter((x) => x.id !== id));
      }, 4000);
    };

    window.addEventListener('toast', h);
    return () => window.removeEventListener('toast', h);
  }, []);

  if (!list.length) {
    return <div aria-live="polite" className="sr-only" />;
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-4 z-50 grid w-[min(92vw,420px)] -translate-x-1/2 gap-2 sm:top-6"
    >
      {list.map((x) => (
        <div
          key={x.id}
          style={{ animation: 'modalPop 0.35s cubic-bezier(0.22, 1, 0.36, 1) both' }}
          className="flex items-center gap-2.5 rounded-none border border-stone-800 border-l-4 border-l-gold bg-stone-950/95 px-4 py-3 text-xs font-semibold tracking-wide text-white shadow-2xl backdrop-blur-xs dark:border-stone-200 dark:border-l-gold dark:bg-white/95 dark:text-stone-950 sm:px-5 sm:text-sm"
        >
          <span className="shrink-0 text-gold">✦</span>
          <span className="break-words">{x.msg}</span>
        </div>
      ))}
    </div>
  );
}