'use client';
import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { api } from './api';

type Cart = Record<string, number>;
const Ctx = createContext<{
  cart: Cart;
  add: (id: string, size?: string) => void;
  setQty: (key: string, qty: number) => void;
  remove: (id: string) => void;
  clear: () => void;
}>(null!);

export const useCart = () => useContext(Ctx);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>({});
  const hydrated = useRef(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('cart') ?? '{}');
      if (saved && typeof saved === 'object') {
        setCart(saved);
      }
    } catch {
      /* ignore */
    } finally {
      hydrated.current = true;
    }

    function onStorage(e: StorageEvent) {
      if (e.key === 'cart') {
        try {
          setCart(e.newValue ? JSON.parse(e.newValue) : {});
        } catch {
          /* ignore */
        }
      }
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    const h = setTimeout(() => {
      api('/auto/cart-save', {
        method: 'POST',
        body: {
          items: Object.entries(cart).map(([k, qty]) => {
            const [id, size] = k.split('|');
            return { id, qty, size };
          }),
        },
      }).catch(() => {});
    }, 3000);
    return () => clearTimeout(h);
  }, [cart]);

  const save = (c: Cart) => {
    setCart(c);
    try {
      localStorage.setItem('cart', JSON.stringify(c));
    } catch {
      /* ignore */
    }
  };

  return (
    <Ctx.Provider
      value={{
        cart,
        add: (id, size) => {
          const k = size ? `${id}|${size}` : id;
          save({ ...cart, [k]: Math.min((cart[k] ?? 0) + 1, 10) });
        },
        setQty: (k, qty) => {
          if (qty <= 0) {
            const { [k]: _, ...r } = cart;
            save(r);
          } else {
            save({ ...cart, [k]: Math.min(qty, 10) });
          }
        },
        remove: (id) => {
          const { [id]: _, ...r } = cart;
          save(r);
        },
        clear: () => save({}),
      }}
    >
      {children}
    </Ctx.Provider>
  );
}