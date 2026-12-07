'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

type Msg = { role: 'user' | 'assistant'; content: string };

type WidgetSettings = {
  whatsappNumber?: string;
  whatsapp?: string;
  brandNameBn?: string;
  brandNameEn?: string;
  assistantGreetingBn?: string;
  assistantGreetingEn?: string;
  freeDeliveryAbove?: number;
};

const SL_BN: Record<string, { label: string; tone: string }> = {
  pending: {
    label: 'অপেক্ষমাণ',
    tone: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  },
  confirmed: {
    label: 'কনফার্মড',
    tone: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
  },
  shipped: {
    label: 'পাঠানো হয়েছে',
    tone: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
  },
  delivered: {
    label: 'পৌঁছে গেছে',
    tone: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  cancelled: {
    label: 'বাতিল',
    tone: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
  },
};

const SL_EN: Record<string, { label: string; tone: string }> = {
  pending: {
    label: 'Pending',
    tone: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  },
  confirmed: {
    label: 'Confirmed',
    tone: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
  },
  shipped: {
    label: 'Shipped',
    tone: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
  },
  delivered: {
    label: 'Delivered',
    tone: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  cancelled: {
    label: 'Cancelled',
    tone: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
  },
};

const inp =
  'min-h-10 w-full rounded-xl border border-stone-300 bg-white/80 px-3 py-2 text-xs text-stone-900 outline-none transition focus:border-gold dark:border-stone-700 dark:bg-stone-950/70 dark:text-stone-100 sm:min-h-11 sm:px-3.5 sm:py-2.5 sm:text-sm';

const DEFAULT_WHATSAPP_NUMBER = '8801724247815';
const STORAGE_KEY = 'nokshi_ai_widget_v2';

type TrackResult = {
  status: string;
  items: string[];
  total: number;
} | null;

export default function ChatWidget() {
  const { t, lang } = useI18n();
  const bn = lang === 'bn';

  const aiLabel = bn ? 'নকশি AI' : 'Nokshi AI';

  const defaultGreeting = useMemo(
    () =>
      bn
        ? 'আসসালামু আলাইকুম! আমি নকশি AI—আপনার স্টাইল, সাইজ বা শীতের কালেকশন নিয়ে কীভাবে সাহায্য করতে পারি?'
        : 'Assalamu Alaikum! I am Nokshi AI—how can I help you with outfits, sizing, or winter edits?',
    [bn]
  );

  const quickPrompts = useMemo(
    () => [
      {
        bn: 'শীতের সেরা কালেকশন কোনগুলো?',
        en: 'Top winter pieces?',
      },
      {
        bn: 'সাইজ গাইড ও ফিট কেমন?',
        en: 'Size guide & fit?',
      },
      {
        bn: 'ডেলিভারি ও পেমেন্ট নিয়ম?',
        en: 'Delivery & payment?',
      },
    ],
    []
  );

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'chat' | 'track'>('chat');
  const [trackData, setTrackData] = useState<TrackResult>(null);
  const [trackError, setTrackError] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);
  const [waNumber, setWaNumber] = useState(DEFAULT_WHATSAPP_NUMBER);

  const [msgs, setMsgs] = useState<Msg[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = sessionStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Msg[];
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return [
      {
        role: 'assistant',
        content:
          'আসসালামু আলাইকুম! আমি নকশি AI—আপনার স্টাইল, সাইজ বা শীতের কালেকশন নিয়ে কীভাবে সাহায্য করতে পারি?',
      },
    ];
  });

  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    api<WidgetSettings>('/settings')
      .then((res) => {
        if (!alive || !res) return;
        const rawNum = (res.whatsappNumber || res.whatsapp || '').replace(/\D/g, '');
        if (rawNum.length >= 10) {
          setWaNumber(rawNum);
        }
        const customGreet = bn ? res.assistantGreetingBn : res.assistantGreetingEn;
        if (customGreet) {
          setMsgs((prev) =>
            prev.length === 1 && prev[0].role === 'assistant'
              ? [{ role: 'assistant', content: customGreet }]
              : prev
          );
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [bn]);

  useEffect(() => {
    setMsgs((prev) => {
      if (
        prev.length === 1 &&
        prev[0].role === 'assistant' &&
        (prev[0].content.includes('নকশি AI') || prev[0].content.includes('Nokshi AI'))
      ) {
        return [{ role: 'assistant', content: defaultGreeting }];
      }
      return prev;
    });
  }, [defaultGreeting]);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(msgs.slice(-24)));
    } catch {}
  }, [msgs]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs, busy, open]);

  useEffect(() => {
    if (open && tab === 'chat') {
      const timer = window.setTimeout(() => chatInputRef.current?.focus(), 140);
      return () => window.clearTimeout(timer);
    }
  }, [open, tab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const lastUserMsg = [...msgs].reverse().find((m) => m.role === 'user')?.content;
  const wpText = lastUserMsg
    ? bn
      ? `আসসালামু আলাইকুম নকশি! নকশি AI-এ এই বিষয়ে কথা বলেছিলাম: "${lastUserMsg}"`
      : `Assalamu Alaikum Nokshi! Discussed with Nokshi AI about: "${lastUserMsg}"`
    : bn
      ? 'আসসালামু আলাইকুম নকশি! আপনাদের কালেকশন সম্পর্কে জানতে চাচ্ছি।'
      : 'Assalamu Alaikum Nokshi! I would like to know about your collection.';
  const whatsappUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(wpText)}`;

  async function sendMessageText(v: string) {
    const clean = v.trim();
    if (!clean || busy) return;

    const next = [...msgs, { role: 'user' as const, content: clean }];
    setMsgs(next);
    setBusy(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: next.slice(1).slice(-8), lang }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || (bn ? 'সমস্যা হয়েছে' : 'Something went wrong'));
      }
      setMsgs([
        ...next,
        {
          role: 'assistant',
          content:
            data.reply ||
            (bn ? 'দুঃখিত, এই মুহূর্তে উত্তর পাওয়া যায়নি।' : 'Sorry, no response received.'),
        },
      ]);
    } catch (x) {
      setMsgs([...next, { role: 'assistant', content: (x as Error).message }]);
    } finally {
      setBusy(false);
    }
  }

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const v = String(new FormData(form).get('m') ?? '').trim();
    if (!v || busy) return;
    form.reset();
    await sendMessageText(v);
  }

  function resetChat() {
    const fresh: Msg[] = [{ role: 'assistant', content: defaultGreeting }];
    setMsgs(fresh);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {}
  }

  async function lookup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (trackBusy) return;
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setTrackBusy(true);
    setTrackData(null);
    setTrackError('');

    try {
      const d = await api<{ status: string; items: string[]; total: number }>('/auto/track', {
        method: 'POST',
        body: { phone: f.phone, ref: f.ref.replace('#', '').trim() },
      });
      setTrackData(d);
    } catch (x) {
      setTrackError((x as Error).message);
    } finally {
      setTrackBusy(false);
    }
  }

  const tb = (k: 'chat' | 'track') =>
    `relative flex min-h-11 flex-1 items-center justify-center gap-1.5 px-2 py-2.5 text-xs font-medium transition sm:text-sm ${
      tab === k
        ? 'font-semibold text-gold'
        : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
    }`;

  const statusMeta = trackData
    ? (bn ? SL_BN[trackData.status] : SL_EN[trackData.status]) || {
        label: trackData.status,
        tone: 'bg-stone-200 text-stone-800 dark:bg-stone-800 dark:text-stone-200',
      }
    : null;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="nokshi-ai-panel"
            role="dialog"
            aria-label={aiLabel}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: 'bottom right' }}
            className="fixed bottom-[7.25rem] right-2.5 z-40 flex h-[min(460px,64dvh)] w-[calc(100vw-1.25rem)] max-w-[380px] flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-white/95 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.28)] backdrop-blur-md dark:border-stone-800 dark:bg-stone-900/95 sm:bottom-[8.75rem] sm:right-5"
          >
            {/* হেডার ট্যাব বার */}
            <div className="flex items-center border-b border-stone-200/80 bg-stone-50/80 pr-1.5 dark:border-stone-800 dark:bg-stone-950/60 sm:pr-2">
              <button type="button" className={tb('chat')} onClick={() => setTab('chat')}>
                <span className="text-amber-500">✦</span>
                <span className="truncate">{aiLabel}</span>
                {tab === 'chat' && (
                  <motion.span
                    layoutId="nokshi-ai-tab-indicator"
                    className="absolute inset-x-3 bottom-0 h-0.5 bg-gold sm:inset-x-4"
                  />
                )}
              </button>

              <button type="button" className={tb('track')} onClick={() => setTab('track')}>
                <span>📦</span>
                <span className="truncate">{t('track')}</span>
                {tab === 'track' && (
                  <motion.span
                    layoutId="nokshi-ai-tab-indicator"
                    className="absolute inset-x-3 bottom-0 h-0.5 bg-gold sm:inset-x-4"
                  />
                )}
              </button>

              {tab === 'chat' && msgs.length > 1 && (
                <button
                  type="button"
                  onClick={resetChat}
                  title={bn ? 'নতুন চ্যাট শুরু করুন' : 'Reset conversation'}
                  aria-label={bn ? 'নতুন চ্যাট' : 'Reset chat'}
                  className="ml-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs text-stone-500 transition hover:bg-stone-200/70 hover:text-stone-900 active:scale-95 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                >
                  ↺
                </button>
              )}

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={bn ? 'বন্ধ করুন' : 'Close'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-500 transition hover:bg-stone-200/70 hover:text-stone-900 active:scale-95 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
              >
                ✕
              </button>
            </div>

            {tab === 'chat' ? (
              <>
                <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain p-3 sm:p-4">
                  {msgs.map((m, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 7, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className={`max-w-[88%] break-words rounded-2xl px-3 py-2 text-[13px] leading-relaxed sm:max-w-[85%] sm:px-3.5 sm:py-2.5 sm:text-sm ${
                        m.role === 'user'
                          ? 'self-end rounded-br-sm bg-gold text-white shadow-sm'
                          : 'self-start rounded-bl-sm bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-100'
                      }`}
                    >
                      {m.content}
                    </motion.div>
                  ))}

                  {/* ডাইনামিক কুইক প্রম্পট চিপস */}
                  {!busy && msgs.length === 1 && (
                    <div className="mt-0.5 flex flex-wrap gap-1.5">
                      {quickPrompts.map((item) => {
                        const label = bn ? item.bn : item.en;
                        return (
                          <button
                            key={item.en}
                            type="button"
                            onClick={() => sendMessageText(label)}
                            className="min-h-8 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 transition hover:border-gold hover:bg-gold/10 hover:text-gold active:scale-95 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 sm:px-3 sm:text-xs"
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {busy && (
                    <div className="flex w-fit items-center gap-1.5 self-start rounded-2xl rounded-bl-sm bg-stone-100 px-3.5 py-2.5 dark:bg-stone-800">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold [animation-delay:-0.3s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold [animation-delay:-0.15s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold" />
                    </div>
                  )}
                  <div ref={endRef} />
                </div>

                <form
                  onSubmit={send}
                  className="flex items-center gap-1.5 border-t border-stone-200/80 bg-white/60 p-2 dark:border-stone-800 dark:bg-stone-950/40 sm:gap-2 sm:p-3"
                >
                  <input
                    ref={chatInputRef}
                    name="m"
                    maxLength={500}
                    autoComplete="off"
                    placeholder={
                      bn ? 'নকশি AI-কে প্রশ্ন করুন...' : 'Ask Nokshi AI anything...'
                    }
                    className={`${inp} min-w-0 flex-1`}
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    aria-label={bn ? 'পাঠান' : 'Send'}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-sm text-white transition hover:opacity-90 active:scale-95 disabled:opacity-50 dark:bg-stone-100 dark:text-stone-900 sm:h-11 sm:w-11"
                  >
                    ➤
                  </button>
                </form>
              </>
            ) : (
              <form
                onSubmit={lookup}
                className="flex flex-1 flex-col justify-start gap-2.5 overflow-y-auto p-3.5 sm:gap-3 sm:p-4"
              >
                <input
                  name="phone"
                  required
                  pattern="01[3-9][0-9]{8}"
                  placeholder={t('phone')}
                  className={inp}
                />
                <input
                  name="ref"
                  required
                  pattern="#?[A-Fa-f0-9]{6}"
                  placeholder={t('ref')}
                  className={inp}
                />
                <button
                  type="submit"
                  disabled={trackBusy}
                  className="min-h-10 rounded-xl bg-stone-900 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition hover:opacity-90 active:scale-[0.98] disabled:opacity-50 dark:bg-stone-100 dark:text-stone-900 sm:min-h-11 sm:text-sm"
                >
                  {trackBusy ? (bn ? 'খুঁজছে...' : 'Checking...') : t('check')}
                </button>

                {trackError && (
                  <motion.p
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl border border-rose-200 bg-rose-50/80 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300 sm:text-sm"
                  >
                    {trackError}
                  </motion.p>
                )}

                {trackData && statusMeta && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs dark:border-stone-800 dark:bg-stone-800/70 sm:text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.tone}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="font-bold text-stone-900 dark:text-gold">
                        ৳{Number(trackData.total || 0).toLocaleString(bn ? 'bn-BD' : 'en-US')}
                      </span>
                    </div>
                    <p className="leading-relaxed text-stone-700 dark:text-stone-200">
                      {trackData.items.join(', ')}
                    </p>
                  </motion.div>
                )}
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ডান কোণায় মোবাইল-রেসপন্সিভ ফ্লোটিং অ্যাকশন ডক */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.65, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="fixed bottom-3 right-2.5 z-30 flex flex-col items-end gap-2 sm:bottom-5 sm:right-5 sm:gap-3"
      >
        <motion.a
          whileTap={{ scale: 0.92 }}
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={bn ? 'WhatsApp-এ মেসেজ দিন' : 'Message on WhatsApp'}
          className="group relative flex h-10 w-10 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-[#25D366]/25 ring-2 ring-white transition-all duration-300 hover:w-auto hover:px-3.5 dark:ring-stone-900 sm:h-12 sm:w-auto sm:px-3.5"
        >
          <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5 sm:h-3 sm:w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-stone-900 sm:h-3 sm:w-3" />
          </span>

          <svg
            viewBox="0 0 32 32"
            className="h-4 w-4 shrink-0 fill-current sm:h-5 sm:w-5"
            aria-hidden="true"
          >
            <path d="M16.004 3.2c-7.06 0-12.8 5.74-12.8 12.8 0 2.256.59 4.46 1.71 6.404L3.09 29.06l6.826-1.79a12.74 12.74 0 0 0 6.088 1.55h.006c7.058 0 12.798-5.74 12.798-12.8 0-3.42-1.332-6.636-3.75-9.054A12.716 12.716 0 0 0 16.004 3.2zm0 23.456h-.004a10.6 10.6 0 0 1-5.404-1.48l-.388-.23-4.05 1.062 1.08-3.948-.252-.402a10.583 10.583 0 0 1-1.626-5.658c0-5.862 4.77-10.632 10.638-10.632 2.84 0 5.51 1.106 7.518 3.116a10.563 10.563 0 0 1 3.114 7.52c0 5.864-4.77 10.652-10.626 10.652zm5.834-7.966c-.32-.16-1.892-.934-2.186-1.04-.292-.108-.506-.16-.72.16-.212.32-.824 1.04-1.01 1.254-.186.212-.372.24-.692.08-.32-.16-1.35-.498-2.572-1.588-.95-.848-1.592-1.894-1.778-2.214-.186-.32-.02-.492.14-.652.144-.144.32-.374.48-.56.16-.186.212-.32.32-.534.106-.212.054-.4-.026-.56-.08-.16-.72-1.734-.986-2.374-.26-.624-.524-.54-.72-.55l-.614-.01c-.212 0-.558.08-.85.4-.292.32-1.118 1.092-1.118 2.664s1.144 3.09 1.304 3.304c.16.212 2.252 3.438 5.456 4.822.762.33 1.358.526 1.822.674.766.244 1.462.21 2.012.128.614-.092 1.892-.774 2.158-1.52.266-.746.266-1.386.186-1.52-.08-.134-.292-.214-.612-.374z" />
          </svg>

          <span className="hidden max-w-0 overflow-hidden whitespace-nowrap text-xs font-medium opacity-0 transition-all duration-300 sm:inline sm:text-sm sm:group-hover:ml-2 sm:group-hover:max-w-[170px] sm:group-hover:opacity-100">
            {bn ? 'সরাসরি মেসেজ দিন' : 'Message on WhatsApp'}
          </span>
        </motion.a>

        <motion.button
          whileTap={{ scale: 0.92 }}
          type="button"
          onClick={() => setOpen(!open)}
          aria-label={aiLabel}
          className="flex h-10 w-10 items-center justify-center gap-1.5 rounded-full bg-gold font-medium text-white shadow-lg shadow-gold/30 ring-2 ring-white transition-all hover:scale-105 active:scale-95 dark:ring-stone-900 sm:h-12 sm:w-auto sm:gap-2 sm:px-4"
        >
          <span className="text-sm leading-none sm:text-base">{open ? '✕' : '✦'}</span>
          <span className="hidden text-xs font-bold tracking-wide sm:inline sm:text-sm">
            {open ? (bn ? 'বন্ধ করুন' : 'Close') : aiLabel}
          </span>
        </motion.button>
      </motion.div>
    </>
  );
}