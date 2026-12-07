'use client';
import { useEffect, useState } from 'react';

const WISH_KEY = 'wish';
const WISH_EVENT = 'nokshi-wish-sync';

function readWish(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(WISH_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function useWish() {
  const [w, setW] = useState<string[]>([]);

  useEffect(() => {
    setW(readWish());

    const sync = () => setW(readWish());
    const onStorage = (e: StorageEvent) => {
      if (e.key === WISH_KEY) sync();
    };

    window.addEventListener(WISH_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(WISH_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const toggle = (id: string) => {
    setW((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(WISH_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event(WISH_EVENT));
      } catch {
        /* ignore storage errors */
      }
      return next;
    });
  };

  return { w, toggle };
}